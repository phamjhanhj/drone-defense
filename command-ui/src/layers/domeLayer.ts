/**
 * Radio range dome around each base — after the `domes` layer of rassvet-tracker (`eovi-demo/src/layers/defs/battlefield.ts`):
 * a translucent half-ellipsoid with a gently pulsing outline grid, plus a dashed ground ring at exactly the radio range
 * (`Zone.radioRangeM`, same RSSI model as the simulation — `sim/sensor.ts`).
 * The ground ring changes colour when a zone drone is at the edge (amber, weak signal) or out of coverage (red).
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
      /** worst link condition among the zone's drones (ignoring drones waiting at base) */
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
            return `RADIO RANGE · ${Math.round(R / 1000)} KM${w === RED ? ' · UAV OUT OF RANGE' : w === AMBER ? ' · UAV AT EDGE' : ''}`;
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

    // Dome base follows the ground when terrain is on (tile heights refine over time → refresh periodically, assign only on change > 5 m).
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
