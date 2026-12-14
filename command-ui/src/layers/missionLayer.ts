/**
 * Lớp "nhiệm vụ" của drone đang chọn, vẽ thẳng trên bản đồ chính (thay cho khung camera nhỏ ở cột phải):
 *  - chùm nón quét từ drone xuống đất (bán kính = `sensorRadiusM`, cùng mô hình với độ phủ);
 *  - dải đã quét (corridor ép xuống mặt đất) dọc vệt bay gần đây = độ phủ theo thời gian;
 *  - đường bay nét đứt LAUNCH → WP… → RTB (hoặc → đích / tâm khu vực) kèm nhãn dạng pill.
 * Đĩa quét dưới drone, vệt bay và model 3D đã có ở `droneLayer.ts`.
 */
import {
  CallbackProperty,
  Cartesian2,
  Cartesian3,
  Color,
  ColorMaterialProperty,
  ConstantProperty,
  CornerType,
  CustomDataSource,
  HeightReference,
  LabelStyle,
  PolylineDashMaterialProperty,
  VerticalOrigin,
  type Entity,
  type Viewer,
} from 'cesium';
import { bus, state } from '../core';
import { zoneById } from '../data/zones';
import type { Drone } from '../data/types';
import type { LL } from '../sim/geo';
import { isScanning, sensorRadiusM } from '../sim/sensor';
import type { DroneStore } from '../sim/store';
import { layers } from './layerState';

export interface Stop { ll: LL; label: string; kind: 'launch' | 'wp' | 'rtb' | 'tgt' }

/** Chuỗi điểm của tuyến: LAUNCH → WP… → RTB (nhiệm vụ) / LAUNCH → đích (goto, hold) / LAUNCH → tâm khu vực (tuần tra). */
export function routeOf(d: Drone): Stop[] {
  const z = zoneById(d.zoneId);
  const out: Stop[] = [];
  if (z) out.push({ ll: z.base, label: 'LAUNCH', kind: 'launch' });
  if (d.missionWps?.length) {
    d.missionWps.forEach((w, i) => out.push({ ll: w, label: `WP${i + 1}`, kind: 'wp' }));
    if (z) out.push({ ll: z.base, label: 'RTB', kind: 'rtb' });
  } else if (d.target) out.push({ ll: d.target, label: d.mode === 'hold' ? 'HOLD' : 'TGT', kind: 'tgt' });
  else if (z) out.push({ ll: z.center, label: 'PATROL', kind: 'tgt' });
  return out;
}

const ORANGE = Color.fromCssColorString('#ff6a1f');
const KIND_COLOR: Record<Stop['kind'], Color> = {
  launch: Color.fromCssColorString('#8bd450'),
  wp: Color.fromCssColorString('#9a9da3'),
  rtb: Color.fromCssColorString('#ffb547'),
  tgt: Color.fromCssColorString('#9a9da3'),
};

export class MissionLayer {
  readonly ds = new CustomDataSource('mission');
  private labels: Entity[] = [];
  private sig = '';

  constructor(viewer: Viewer, store: DroneStore, private ground: (lon: number, lat: number) => number) {
    void viewer.dataSources.add(this.ds);
    const cur = () => (state.selected ? store.get(state.selected) : undefined);
    const on = () => layers.on('footprints') || layers.on('trails');

    // --- chùm nón quét ---
    const pose = () => {
      const d = cur();
      const p = d ? store.interp(d.id) : null;
      return d && p ? { d, p } : null;
    };
    this.ds.entities.add({
      id: 'mission:cone',
      position: new CallbackProperty(() => {
        const s = pose();
        return s ? Cartesian3.fromDegrees(s.p.lon, s.p.lat, ground(s.p.lon, s.p.lat) + s.p.altM / 2) : undefined;
      }, false) as any,
      cylinder: {
        length: new CallbackProperty(() => Math.max(1, pose()?.p.altM ?? 1), false) as any,
        topRadius: 0,
        bottomRadius: new CallbackProperty(() => sensorRadiusM(pose()?.p.altM ?? 0), false) as any,
        material: ORANGE.withAlpha(0.14),
        outline: true,
        outlineColor: ORANGE.withAlpha(0.5),
        numberOfVerticalLines: 12,
        slices: 48,
        show: new CallbackProperty(() => { const s = pose(); return !!s && on() && isScanning(s.d); }, false) as any,
      },
    });

    // --- dải đã quét (độ phủ theo vệt bay) ---
    const swath = this.ds.entities.add({
      id: 'mission:swath',
      show: false,
      corridor: { positions: [], width: 800, material: new ColorMaterialProperty(ORANGE.withAlpha(0.13)), cornerType: CornerType.ROUNDED },
    });

    // --- đường bay kế hoạch ---
    const route = this.ds.entities.add({
      id: 'mission:route',
      show: false,
      polyline: {
        positions: [],
        width: 2,
        clampToGround: true,
        material: new PolylineDashMaterialProperty({ color: Color.WHITE.withAlpha(0.75), dashLength: 14 }),
      },
    });

    const refresh = () => {
      const d = cur();
      const show = !!d && on();
      swath.show = show && !!d && isScanning(d);
      route.show = show;
      if (!d || !show) { this.clearLabels(); return; }
      const tr = store.trail(d.id).slice(-150);
      const flat: number[] = [];
      for (const t of tr) flat.push(t.lon, t.lat);
      swath.corridor!.positions = new ConstantProperty(flat.length >= 4 ? Cartesian3.fromDegreesArray(flat) : []) as any;
      swath.corridor!.width = new ConstantProperty(sensorRadiusM(d.altM) * 2) as any;
      if (flat.length < 4) swath.show = false;

      const stops = routeOf(d);
      route.polyline!.positions = new ConstantProperty(stops.length > 1 ? Cartesian3.fromDegreesArray(stops.flatMap((s) => [s.ll.lon, s.ll.lat])) : []) as any;
      const sig = `${d.id}|${stops.map((s) => `${s.label}${s.ll.lat.toFixed(4)}${s.ll.lon.toFixed(4)}`).join(',')}`;
      if (sig !== this.sig) {
        this.sig = sig;
        this.clearLabels();
        for (const s of stops) this.labels.push(this.addLabel(s));
      }
    };
    bus.on('select', refresh);
    bus.on('update', refresh);
    bus.on('time', refresh);
    bus.on('layers', refresh);
    refresh();
  }

  private clearLabels() {
    for (const e of this.labels) this.ds.entities.remove(e);
    this.labels = [];
    this.sig = '';
  }

  private addLabel(s: Stop): Entity {
    const col = KIND_COLOR[s.kind];
    return this.ds.entities.add({
      position: Cartesian3.fromDegrees(s.ll.lon, s.ll.lat, this.ground(s.ll.lon, s.ll.lat)),
      point: { pixelSize: 8, color: col, outlineColor: Color.WHITE.withAlpha(0.8), outlineWidth: 1, heightReference: HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance: Number.POSITIVE_INFINITY },
      label: {
        text: s.label,
        font: '600 11px "JetBrains Mono", monospace',
        fillColor: Color.fromCssColorString('#f2f2f0'),
        style: LabelStyle.FILL,
        showBackground: true,
        backgroundColor: Color.fromCssColorString('#0e0f11').withAlpha(0.85),
        backgroundPadding: new Cartesian2(8, 5),
        verticalOrigin: VerticalOrigin.BOTTOM,
        pixelOffset: new Cartesian2(0, -12),
        heightReference: HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });
  }
}
