/**
 * Lớp khu vực giám sát: vùng tròn mờ + viền phát sáng + nhãn (tên, số drone đang bay, % độ phủ) + căn cứ có xung lan toả.
 * - Vùng và viền bám mặt đất (ground primitive / clampToGround) → đúng cả khi bật địa hình 3D.
 * - Nhãn ở mép Bắc vòng (không đè nhãn thành phố): gần = 2 dòng, toàn cảnh = gọn; tầm địa cầu = một nhãn tổng UKRAINE.
 * - Bật/tắt + độ mờ: lớp `zones` (layerState).
 * Id entity: `zone:<id>` / `zone:<id>:label` (pick lấy phần thứ 2).
 */
import {
  Cartesian2,
  Cartesian3,
  CallbackProperty,
  Color,
  ColorMaterialProperty,
  CustomDataSource,
  DistanceDisplayCondition,
  HeightReference,
  LabelStyle,
  NearFarScalar,
  PolylineGlowMaterialProperty,
  VerticalOrigin,
  type Viewer,
} from 'cesium';
import { bus, state } from '../core';
import type { Zone } from '../data/types';
import { ZONES } from '../data/zones';
import { destination } from '../sim/geo';
import type { DroneStore } from '../sim/store';
import { pulse } from './fx';
import { layers } from './layerState';

/** Xa hơn ngưỡng này (m): ẩn nhãn từng khu vực, chỉ hiện nhãn tổng "UKRAINE". */
const LABEL_SWITCH = 3.2e6;
/** Camera thấp hơn (m): nhãn khu vực đầy đủ 2 dòng. */
const DETAIL_H = 9e5;

export const ZONE_PREFIX = 'zone:';

export function zoneRing(z: Zone, n = 96, radiusM = z.radiusM, center = z.center): Cartesian3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = destination(center, (i * 360) / n, radiusM);
    return Cartesian3.fromDegrees(p.lon, p.lat, 0);
  });
}

export interface ZoneLayerDeps {
  /** % độ phủ cảm biến của khu vực (null khi chưa tính) */
  coverPct(id: string): number | null;
  ground(lon: number, lat: number): number;
}

export class ZoneLayer {
  readonly ds = new CustomDataSource('zones');

  constructor(viewer: Viewer, store: DroneStore, deps: ZoneLayerDeps) {
    void viewer.dataSources.add(this.ds);
    const camH = () => viewer.camera.positionCartographic.height;
    const A = () => layers.opacity('zones');
    const sync = () => { this.ds.show = layers.on('zones'); };
    bus.on('layers', sync);
    sync();

    // Tầm địa cầu: một nhãn tổng cho cả vùng thay vì 6 nhãn khu vực chồng lên nhau.
    const CY = Color.fromCssColorString('#ff6a1f');
    this.ds.entities.add({
      position: Cartesian3.fromDegrees(31.2, 49.2, 5_000),
      label: {
        text: new CallbackProperty(() => {
          const n = store.list().filter((d) => d.status === 'airborne').length;
          return `UKRAINE\n${n} UAV ĐANG BAY · ${ZONES.length} KHU VỰC`;
        }, false) as any,
        font: '700 15px "Rajdhani"',
        fillColor: new CallbackProperty(() => CY.withAlpha(A()), false) as any,
        outlineColor: Color.BLACK, outlineWidth: 4, style: LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: VerticalOrigin.BOTTOM,
        pixelOffset: new Cartesian2(0, -12),
        scaleByDistance: new NearFarScalar(4e6, 1.1, 2e7, 0.85),
        distanceDisplayCondition: new DistanceDisplayCondition(LABEL_SWITCH, Number.POSITIVE_INFINITY),
      },
    });

    for (const z of ZONES) {
      const c = Color.fromCssColorString(z.color);
      const active = () => !state.zoneFilter || state.zoneFilter === z.id;
      const airborne = () => store.list().filter((d) => d.zoneId === z.id && d.status === 'airborne').length;
      const cov = () => { const p = deps.coverPct(z.id); return p === null ? '' : ` · PHỦ ${Math.round(p)}%`; };
      const north = destination(z.center, 0, z.radiusM);
      this.ds.entities.add({
        id: `${ZONE_PREFIX}${z.id}:label`,
        position: Cartesian3.fromDegrees(north.lon, north.lat, 3_000),
        label: {
          // gần: 2 dòng (tên + nhiệm vụ); toàn cảnh Ukraine: 1 dòng gọn để các khu vực gần nhau không đè nhau
          text: new CallbackProperty(() => (camH() < DETAIL_H
            ? `${z.id} · ${z.name} · ${airborne()} UAV${cov()}\n${z.task.toUpperCase()}`
            : `${z.name} · ${airborne()}`), false) as any,
          font: '600 13px "Rajdhani"',
          fillColor: new CallbackProperty(() => c.withAlpha(A()), false) as any,
          outlineColor: Color.BLACK, outlineWidth: 4, style: LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: VerticalOrigin.BOTTOM,
          pixelOffset: new Cartesian2(0, -8),
          distanceDisplayCondition: new DistanceDisplayCondition(0, LABEL_SWITCH),
        },
      });
      this.ds.entities.add({
        id: ZONE_PREFIX + z.id,
        name: z.name,
        position: Cartesian3.fromDegrees(z.center.lon, z.center.lat, 3_000),
        // không đặt `height` → Cesium vẽ bằng ground primitive, phủ đúng lên địa hình
        ellipse: {
          semiMajorAxis: z.radiusM,
          semiMinorAxis: z.radiusM,
          material: new ColorMaterialProperty(new CallbackProperty(() => c.withAlpha(A() * (state.zoneFilter === z.id ? 0.1 : active() ? 0.07 : 0.03)), false) as any),
        },
        point: {
          pixelSize: 9,
          color: new CallbackProperty(() => c.withAlpha(0.9 * A()), false) as any,
          outlineColor: Color.BLACK,
          outlineWidth: 2,
          distanceDisplayCondition: new DistanceDisplayCondition(1.5e6, Number.POSITIVE_INFINITY),
        },
      });
      this.ds.entities.add({
        id: `ring:${z.id}`,
        polyline: {
          positions: zoneRing(z),
          width: 5,
          clampToGround: true,
          material: new PolylineGlowMaterialProperty({
            glowPower: 0.3,
            color: new CallbackProperty(() => c.withAlpha(A() * (active() ? 0.85 : 0.25)), false) as any,
          }),
        },
      });
      this.ds.entities.add({
        id: `base:${z.id}`,
        position: Cartesian3.fromDegrees(z.base.lon, z.base.lat),
        point: { pixelSize: 6, color: Color.WHITE, outlineColor: c, outlineWidth: 2, heightReference: HeightReference.CLAMP_TO_GROUND,
          distanceDisplayCondition: new DistanceDisplayCondition(0, 1.5e6), disableDepthTestDistance: 5e5 },
        label: {
          text: 'BASE', font: '600 9px "JetBrains Mono"', fillColor: Color.WHITE, heightReference: HeightReference.CLAMP_TO_GROUND,
          outlineColor: Color.BLACK, outlineWidth: 3, style: LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cartesian2(0, 12), distanceDisplayCondition: new DistanceDisplayCondition(0, 6e5), disableDepthTestDistance: 5e5,
        },
      });
      pulse(this.ds.entities, z.base.lon, z.base.lat, 9_000, c, () => deps.ground(z.base.lon, z.base.lat) + 20, 2600, undefined, A);
    }
  }
}
