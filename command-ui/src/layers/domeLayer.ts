/**
 * Vòm phạm vi sóng quanh mỗi căn cứ — theo lớp `domes` của rassvet-tracker (`eovi-demo/src/layers/defs/battlefield.ts`):
 * nửa ellipsoid bán trong suốt có lưới viền nhấp nháy nhẹ, cộng vòng nét đứt trên mặt đất đúng bán kính liên lạc
 * (`Zone.radioRangeM`, cùng mô hình RSSI của giả lập — `sim/sensor.ts`).
 * Viền đất đổi màu khi có drone của khu vực ở rìa (vàng, tín hiệu yếu) hoặc ra ngoài vùng phủ sóng (đỏ).
 */
import {
  Cartesian2,
  Cartesian3,
  CallbackProperty,
  Color,
  ColorMaterialProperty,
  ConstantPositionProperty,
  CustomDataSource,
  DistanceDisplayCondition,
  LabelStyle,
  PolylineDashMaterialProperty,
  VerticalOrigin,
  type Viewer,
} from 'cesium';
import { bus } from '../core';
import { onGround } from '../data/types';
import { ZONES } from '../data/zones';
import { destination } from '../sim/geo';
import type { DroneStore } from '../sim/store';
import { layers } from './layerState';
import { zoneRing } from './zoneLayer';

const AMBER = Color.fromCssColorString('#ffb547');
const RED = Color.fromCssColorString('#ff4b4b');

export class DomeLayer {
  readonly ds = new CustomDataSource('domes');

  constructor(viewer: Viewer, store: DroneStore, ground: (lon: number, lat: number) => number) {
    void viewer.dataSources.add(this.ds);
    const A = () => layers.opacity('domes');
    const sync = () => { this.ds.show = layers.on('domes'); };
    bus.on('layers', sync);
    sync();

    const positions: { p: ConstantPositionProperty; lon: number; lat: number }[] = [];
    ZONES.forEach((z, i) => {
      const c = Color.fromCssColorString(z.color);
      const R = z.radioRangeM;
      /** tình trạng liên lạc xấu nhất của drone trong khu vực (bỏ drone đang chờ ở căn cứ) */
      const worst = () => {
        let w: Color | null = null;
        for (const d of store.list()) {
          if (d.zoneId !== z.id || onGround(d)) continue;
          if (d.link === 'lost' && d.status !== 'lost') return RED;
          if (d.link === 'degraded') w = AMBER;
        }
        return w;
      };
      const p = new ConstantPositionProperty(Cartesian3.fromDegrees(z.base.lon, z.base.lat, 0));
      positions.push({ p, lon: z.base.lon, lat: z.base.lat });
      this.ds.entities.add({
        id: `dome:${z.id}`,
        position: p,
        ellipsoid: {
          radii: new Cartesian3(R, R, R * 0.3),
          maximumCone: Math.PI / 2,
          material: new ColorMaterialProperty(new CallbackProperty(() => c.withAlpha(0.05 * A()), false) as any),
          outline: true,
          outlineColor: new CallbackProperty(() => c.withAlpha((0.22 + 0.1 * Math.sin(performance.now() / 450 + i)) * A()), false) as any,
          slicePartitions: 32,
          stackPartitions: 10,
          subdivisions: 64,
          distanceDisplayCondition: new DistanceDisplayCondition(0, 4e6),
        },
      });
      this.ds.entities.add({
        id: `range:${z.id}`,
        polyline: {
          positions: zoneRing(z, 128, R, z.base),
          width: 2,
          clampToGround: true,
          material: new PolylineDashMaterialProperty({
            color: new CallbackProperty(() => (worst() ?? c).withAlpha(0.8 * A()), false) as any,
            dashLength: 16,
          }),
          distanceDisplayCondition: new DistanceDisplayCondition(0, 4e6),
        },
      });
      const n = destination(z.base, 0, R);
      this.ds.entities.add({
        position: Cartesian3.fromDegrees(n.lon, n.lat, 2_000),
        label: {
          text: new CallbackProperty(() => {
            const w = worst();
            return `PHẠM VI SÓNG · ${Math.round(R / 1000)} KM${w === RED ? ' · CÓ UAV NGOÀI VÙNG' : w === AMBER ? ' · CÓ UAV Ở RÌA' : ''}`;
          }, false) as any,
          font: '600 10px "JetBrains Mono"',
          fillColor: new CallbackProperty(() => (worst() ?? c).withAlpha(A()), false) as any,
          outlineColor: Color.BLACK, outlineWidth: 3, style: LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: VerticalOrigin.TOP,
          pixelOffset: new Cartesian2(0, 6),
          distanceDisplayCondition: new DistanceDisplayCondition(0, 9e5),
        },
      });
    });

    // Chân vòm theo mặt đất khi bật địa hình (độ cao tile mịn dần → làm mới định kỳ, chỉ gán khi đổi > 5 m).
    const lift = () => {
      for (const x of positions) {
        const h = ground(x.lon, x.lat);
        const cur = x.p.getValue(undefined as any);
        const next = Cartesian3.fromDegrees(x.lon, x.lat, h);
        if (!cur || Cartesian3.distance(cur, next) > 5) x.p.setValue(next);
      }
    };
    bus.on('ground', lift);
    setInterval(lift, 4000);
  }
}
