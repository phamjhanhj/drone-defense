/**
 * Lớp khu vực giám sát: vùng tròn mờ + viền phát sáng + nhãn (tên, số drone đang bay) + điểm căn cứ.
 * Viền vẽ bằng polyline glow (outline của ellipse chỉ rộng 1 px trên WebGL Windows).
 */
import {
  Cartesian2,
  Cartesian3,
  CallbackProperty,
  Color,
  ColorMaterialProperty,
  CustomDataSource,
  DistanceDisplayCondition,
  LabelStyle,
  NearFarScalar,
  PolylineGlowMaterialProperty,
  VerticalOrigin,
  type Viewer,
} from 'cesium';
import { state } from '../core';
import type { Zone } from '../data/types';
import { ZONES } from '../data/zones';
import { destination } from '../sim/geo';
import type { DroneStore } from '../sim/store';

export const ZONE_PREFIX = 'zone:';

export function zoneRing(z: Zone, n = 96): Cartesian3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = destination(z.center, (i * 360) / n, z.radiusM);
    return Cartesian3.fromDegrees(p.lon, p.lat, 50);
  });
}

export class ZoneLayer {
  readonly ds = new CustomDataSource('zones');

  constructor(viewer: Viewer, store: DroneStore) {
    void viewer.dataSources.add(this.ds);
    for (const z of ZONES) {
      const c = Color.fromCssColorString(z.color);
      const active = () => !state.zoneFilter || state.zoneFilter === z.id;
      this.ds.entities.add({
        id: ZONE_PREFIX + z.id,
        name: z.name,
        position: Cartesian3.fromDegrees(z.center.lon, z.center.lat, 3_000),
        ellipse: {
          semiMajorAxis: z.radiusM,
          semiMinorAxis: z.radiusM,
          height: 0,
          material: new ColorMaterialProperty(new CallbackProperty(() => c.withAlpha(state.zoneFilter === z.id ? 0.1 : active() ? 0.07 : 0.03), false) as any),
        },
        label: {
          text: new CallbackProperty(() => {
            const n = store.list().filter((d) => d.zoneId === z.id && d.status === 'airborne').length;
            return `${z.name}\n${n} UAV · ${z.task.toUpperCase()}`;
          }, false) as any,
          font: '600 12px "Rajdhani"',
          fillColor: c,
          outlineColor: Color.BLACK, outlineWidth: 4, style: LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: VerticalOrigin.BOTTOM,
          pixelOffset: new Cartesian2(0, -14),
          scaleByDistance: new NearFarScalar(2e5, 1.15, 2e7, 0.85),
        },
        point: {
          pixelSize: 9,
          color: c.withAlpha(0.9),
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
          material: new PolylineGlowMaterialProperty({
            glowPower: 0.3,
            color: new CallbackProperty(() => c.withAlpha(active() ? 0.85 : 0.25), false) as any,
          }),
        },
      });
      this.ds.entities.add({
        id: `base:${z.id}`,
        position: Cartesian3.fromDegrees(z.base.lon, z.base.lat),
        point: { pixelSize: 6, color: Color.WHITE, outlineColor: c, outlineWidth: 2,
          distanceDisplayCondition: new DistanceDisplayCondition(0, 1.5e6) },
        label: {
          text: 'BASE', font: '600 9px "JetBrains Mono"', fillColor: Color.WHITE,
          outlineColor: Color.BLACK, outlineWidth: 3, style: LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cartesian2(0, 12), distanceDisplayCondition: new DistanceDisplayCondition(0, 6e5),
        },
      });
    }
  }
}
