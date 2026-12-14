/**
 * Lớp drone trên bản đồ — theo mẫu `satBillboards` của rassvet-tracker (`eovi-demo/src/layers/defs/space.ts`):
 * billboard SVG + nhãn callsign, màu theo trạng thái (chọn = cyan), mọi giá trị động qua CallbackProperty.
 * Thêm: xoay theo heading, vị trí nội suy giữa 2 tick (store.interp), vệt bay ngắn, vết cảm biến dưới drone,
 * model GLB 3D khi camera gần (`public/models`, từ eovi-demo `public/models/scene`), đường truyền dữ liệu căn cứ → drone.
 */
import {
  Cartesian2,
  Cartesian3,
  CallbackProperty,
  Color,
  ColorBlendMode,
  ColorMaterialProperty,
  CustomDataSource,
  DistanceDisplayCondition,
  Entity,
  HorizontalOrigin,
  LabelStyle,
  Math as CMath,
  NearFarScalar,
  PolylineDashMaterialProperty,
  PolylineGlowMaterialProperty,
  Quaternion,
  ShadowMode,
  VerticalOrigin,
  type Viewer,
} from 'cesium';
import { bus, state } from '../core';
import { onGround, SELECT_HEX, STATUS_HEX, type Drone } from '../data/types';
import { zoneById } from '../data/zones';
import type { DroneStore } from '../sim/store';
import { linkHex } from '../ui/fmt';
import { isScanning, sensorRadiusM } from '../sim/sensor';
import { orientHeading, P, packets, perFrame } from './fx';
import { layers } from './layerState';
import { droneIconUrl } from './icon';

export const DRONE_PREFIX = 'drone:';
/** Dưới khoảng cách này (m) vẽ model 3D thay cho icon. */
export const MODEL_FAR = 40_000;
/** Mọi loại UAV dùng chung một model máy bay (đồng nhất như ảnh mẫu). */
const modelUrl = () => `${import.meta.env.BASE_URL}models/drone.glb`;

const colorCache = new Map<string, Color>();
const col = (hex: string, a = 1) => {
  const k = `${hex}/${a}`;
  let c = colorCache.get(k);
  if (!c) colorCache.set(k, (c = Color.fromCssColorString(hex).withAlpha(a)));
  return c;
};

export class DroneLayer {
  readonly ds = new CustomDataSource('drones');
  private entities = new Map<string, Entity>();
  hovered: string | null = null;

  /** độ cao camera (m) — dùng để ẩn nhãn khi nhìn xa */
  private camH: () => number;

  private ground: (lon: number, lat: number) => number;
  private groundEpoch: () => number;

  constructor(viewer: Viewer, private store: DroneStore, deps: { ground(lon: number, lat: number): number; groundEpoch(): number }) {
    void viewer.dataSources.add(this.ds);
    this.camH = () => viewer.camera.positionCartographic.height;
    this.ground = deps.ground;
    this.groundEpoch = deps.groundEpoch;
    bus.on('update', (list: Drone[]) => this.sync(list));
  }

  entity(id: string) { return this.entities.get(id); }

  private dimmed(d: Drone) {
    return !!state.zoneFilter && d.zoneId !== state.zoneFilter;
  }

  private hex(id: string) {
    if (state.selected === id) return SELECT_HEX;
    return STATUS_HEX[this.store.get(id)?.status ?? 'standby'];
  }

  private sync(list: Drone[]) {
    for (const d of list) if (!this.entities.has(d.id)) this.add(d.id);
  }

  private add(id: string) {
    const store = this.store;
    const ground = this.ground;
    // REPLAY trước khi drone xuất hiện trong lịch sử: dùng bản live cuối cùng
    const cur = () => store.get(id) ?? store.tracks.get(id)!.cur;
    /** độ cao tuyệt đối = mặt đất (khi bật địa hình) + độ cao bay AGL × altScale */
    const pos = (altScale = 1) => new CallbackProperty(() => {
      const p = store.interp(id);
      return p ? Cartesian3.fromDegrees(p.lon, p.lat, ground(p.lon, p.lat) + p.altM * altScale + (altScale ? 0 : 5)) : undefined;
    }, false);

    const position = pos();
    const q = new Quaternion();
    let trailKey = '';
    let trailPts: Cartesian3[] = [];
    const e = this.ds.entities.add({
      id: DRONE_PREFIX + id,
      name: cur().callsign,
      position: position as any,
      orientation: new CallbackProperty((t) => {
        const p = position.getValue(t as any) as Cartesian3 | undefined;
        return p ? orientHeading(p, cur().headingDeg, q) : undefined;
      }, false) as any,
      viewFrom: new Cartesian3(0, -2_600, 1_700) as any,
      model: {
        uri: modelUrl(),
        minimumPixelSize: 96,
        maximumScale: 400,
        shadows: ShadowMode.DISABLED,
        color: new CallbackProperty(() => col(this.hex(id)), false) as any,
        colorBlendMode: ColorBlendMode.MIX,
        colorBlendAmount: 0.12,
        silhouetteColor: new CallbackProperty(() => col(this.hex(id)), false) as any,
        silhouetteSize: new CallbackProperty(() => (state.selected === id ? 2.5 : 1.2), false) as any,
        distanceDisplayCondition: new DistanceDisplayCondition(0, MODEL_FAR),
      },
      billboard: {
        distanceDisplayCondition: new DistanceDisplayCondition(MODEL_FAR, Number.POSITIVE_INFINITY),
        image: new CallbackProperty(() => droneIconUrl(this.hex(id), cur().status === 'lost'), false) as any,
        rotation: new CallbackProperty(() => -CMath.toRadians(cur().headingDeg), false) as any,
        alignedAxis: Cartesian3.UNIT_Z,
        scale: new CallbackProperty(() => (state.selected === id ? 0.78 : this.hovered === id ? 0.66 : 0.55), false) as any,
        color: new CallbackProperty(() => (this.dimmed(cur()) ? col('#ffffff', 0.25) : Color.WHITE), false) as any,
        verticalOrigin: VerticalOrigin.CENTER,
        scaleByDistance: new NearFarScalar(5e4, 1.1, 2.5e7, 0.6),
        // bỏ depth test khi ở gần (drone bay thấp không bị mặt đất che), ở xa thì mặt sau địa cầu vẫn che
        disableDepthTestDistance: 2e6,
      },
      label: {
        text: new CallbackProperty(() => {
          const d = cur();
          return state.selected === id ? `${d.callsign} · ${Math.round(d.altM)} m` : d.callsign;
        }, false) as any,
        font: '600 11px "JetBrains Mono"',
        fillColor: new CallbackProperty(() => col(this.hex(id)), false) as any,
        outlineColor: Color.BLACK, outlineWidth: 4, style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(18, 0), horizontalOrigin: HorizontalOrigin.LEFT, verticalOrigin: VerticalOrigin.CENTER,
        // chỉ hiện khi đã zoom vào khu vực (toàn cảnh Ukraine: các drone cùng khu vực chụm lại, nhãn đè nhau);
        // drone đang chọn thì luôn hiện
        distanceDisplayCondition: new DistanceDisplayCondition(0, 4e6),
        show: new CallbackProperty(() => !this.dimmed(cur()) && (state.selected === id || this.camH() < 7e5), false) as any,
        disableDepthTestDistance: 2e6,
      },
      polyline: {
        // vệt bay (live hoặc từ lịch sử khi REPLAY); dựng lại khi dữ liệu/khung/địa hình đổi, nối thêm điểm nội suy mỗi frame
        positions: new CallbackProperty(() => {
          const key = `${store.version}:${this.groundEpoch()}`;
          if (trailKey !== key) {
            trailKey = key;
            trailPts = store.trail(id).map((p) => Cartesian3.fromDegrees(p.lon, p.lat, ground(p.lon, p.lat) + p.altM));
          }
          const p = store.interp(id);
          return p && !onGround(cur()) ? [...trailPts, Cartesian3.fromDegrees(p.lon, p.lat, ground(p.lon, p.lat) + p.altM)] : trailPts;
        }, false) as any,
        width: 4,
        material: new PolylineGlowMaterialProperty({
          glowPower: 0.25,
          color: new CallbackProperty(() => col(this.hex(id), (this.dimmed(cur()) ? 0.15 : 0.7) * layers.opacity('trails')), false) as any,
        }),
        show: new CallbackProperty(() => layers.on('trails'), false) as any,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 3e6),
      },
    });
    this.entities.set(id, e);

    // Vết quét cảm biến (cùng mô hình với tính độ phủ — `sim/sensor.ts`), chỉ khi đang quét và nhìn đủ gần.
    // Cùng giá trị cho hai bán trục trong một frame (lệch nhau Cesium báo lỗi).
    const radius = perFrame(() => sensorRadiusM(cur().altM));
    const fpH = perFrame(() => { const p = store.interp(id); return p ? ground(p.lon, p.lat) + 5 : 0; });
    this.ds.entities.add({
      id: `fp:${id}`,
      position: pos(0) as any,
      ellipse: {
        semiMajorAxis: new CallbackProperty((t) => radius(t as any), false) as any,
        semiMinorAxis: new CallbackProperty((t) => radius(t as any), false) as any,
        material: new ColorMaterialProperty(new CallbackProperty(() => col(this.hex(id), 0.18 * layers.opacity('footprints')), false) as any),
        height: new CallbackProperty((t) => fpH(t as any), false) as any,
        show: new CallbackProperty(() => layers.on('footprints') && isScanning(cur()) && !this.dimmed(cur()), false) as any,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 6e5),
      },
    });

    // Đường truyền căn cứ → drone (nét đứt màu theo chất lượng link + chấm dữ liệu chạy, kiểu `fx.packets` của eovi-demo):
    // hiện khi drone đang chọn hoặc khu vực của nó đang lọc; mất liên lạc thì không vẽ.
    // Căn cứ lấy theo khu vực hiện tại (lệnh CHUYỂN KHU VỰC đổi `zoneId`).
    const baseP = () => {
      const b = zoneById(cur().zoneId)?.base ?? cur();
      return P(b.lon, b.lat, ground(b.lon, b.lat) + 30);
    };
    const linkOn = () => {
      const d = cur();
      return layers.on('links') && !onGround(d) && d.status !== 'lost' && (state.selected === id || state.zoneFilter === d.zoneId);
    };
    const dronePos = () => position.getValue(undefined as any) as Cartesian3 | undefined;
    this.ds.entities.add({
      id: `link:${id}`,
      polyline: {
        positions: new CallbackProperty(() => { const p = dronePos(); return p ? [baseP(), p] : []; }, false) as any,
        width: 1.5,
        material: new PolylineDashMaterialProperty({
          color: new CallbackProperty(() => col(linkHex(cur()), 0.75 * layers.opacity('links')), false) as any,
          dashLength: 12,
        }),
        show: new CallbackProperty(linkOn, false) as any,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 1.5e6),
      },
    });
    packets(this.ds.entities, baseP, dronePos, 3, Color.WHITE, 4, 1400, linkOn);
  }
}
