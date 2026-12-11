/**
 * Lớp drone trên bản đồ — theo mẫu `satBillboards` của rassvet-tracker (`eovi-demo/src/layers/defs/space.ts`):
 * billboard SVG + nhãn callsign, màu theo trạng thái (chọn = cyan), mọi giá trị động qua CallbackProperty.
 * Thêm: xoay theo heading, vị trí nội suy giữa 2 tick (store.interp), vệt bay ngắn, vết cảm biến dưới drone.
 */
import {
  Cartesian2,
  Cartesian3,
  CallbackProperty,
  Color,
  ColorMaterialProperty,
  CustomDataSource,
  DistanceDisplayCondition,
  Entity,
  HorizontalOrigin,
  LabelStyle,
  Math as CMath,
  NearFarScalar,
  PolylineGlowMaterialProperty,
  VerticalOrigin,
  type Viewer,
} from 'cesium';
import { bus, state } from '../core';
import { SELECT_HEX, STATUS_HEX, type Drone } from '../data/types';
import type { DroneStore } from '../sim/store';
import { droneIconUrl } from './icon';

export const DRONE_PREFIX = 'drone:';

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

  constructor(viewer: Viewer, private store: DroneStore) {
    void viewer.dataSources.add(this.ds);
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
    const cur = () => store.get(id)!;
    const pos = (altScale = 1) => new CallbackProperty(() => {
      const p = store.interp(id);
      return p ? Cartesian3.fromDegrees(p.lon, p.lat, p.altM * altScale) : undefined;
    }, false);

    const e = this.ds.entities.add({
      id: DRONE_PREFIX + id,
      name: cur().callsign,
      position: pos() as any,
      viewFrom: new Cartesian3(0, -9_000, 7_000) as any,
      billboard: {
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
        distanceDisplayCondition: new DistanceDisplayCondition(0, 4e6),
        show: new CallbackProperty(() => !this.dimmed(cur()), false) as any,
        disableDepthTestDistance: 2e6,
      },
      polyline: {
        positions: new CallbackProperty(() => {
          const tr = store.tracks.get(id);
          if (!tr) return [];
          const pts = tr.trail.map((p) => Cartesian3.fromDegrees(p.lon, p.lat, p.altM));
          const p = store.interp(id);
          if (p && tr.cur.status !== 'standby') pts.push(Cartesian3.fromDegrees(p.lon, p.lat, p.altM));
          return pts;
        }, false) as any,
        width: 4,
        material: new PolylineGlowMaterialProperty({
          glowPower: 0.25,
          color: new CallbackProperty(() => col(this.hex(id), this.dimmed(cur()) ? 0.15 : 0.7), false) as any,
        }),
        distanceDisplayCondition: new DistanceDisplayCondition(0, 3e6),
      },
    });
    this.entities.set(id, e);

    // Vết cảm biến: bán kính tỉ lệ độ cao (≈ FOV 60°), chỉ khi đang bay và nhìn đủ gần.
    this.ds.entities.add({
      id: `fp:${id}`,
      position: pos(0) as any,
      ellipse: {
        semiMajorAxis: new CallbackProperty(() => Math.max(300, cur().altM * 1.15), false) as any,
        semiMinorAxis: new CallbackProperty(() => Math.max(300, cur().altM * 1.15), false) as any,
        material: new ColorMaterialProperty(new CallbackProperty(() => col(this.hex(id), 0.18), false) as any),
        height: 0,
        show: new CallbackProperty(() => cur().status === 'airborne' && !this.dimmed(cur()), false) as any,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 6e5),
      },
    });
  }
}
