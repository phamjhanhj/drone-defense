/**
 * Lớp hiển thị lệnh điều khiển:
 *  - dấu đích ◎ cho drone đang BAY TỚI ĐIỂM / GIỮ VỊ TRÍ / HẠ CÁNH + nét đứt drone → đích (khi bay tới điểm);
 *  - đường xem trước khi đang chọn điểm (`map/pickPoint.ts`): từ từng drone tới con trỏ, đỏ nếu điểm nằm ngoài
 *    vùng phủ sóng của căn cứ (`Zone.radioRangeM`); nhãn khoảng cách ở con trỏ;
 *  - vòng tím quanh drone thuộc nhóm (Shift+click / ⊕ NHÓM).
 * Bật/tắt + độ mờ: lớp `commands` trong bảng LỚP.
 */
import {
  Cartesian2,
  Cartesian3,
  CallbackProperty,
  Color,
  CustomDataSource,
  DistanceDisplayCondition,
  HorizontalOrigin,
  LabelStyle,
  PolylineDashMaterialProperty,
  VerticalOrigin,
  type Viewer,
} from 'cesium';
import { bus, state } from '../core';
import { MODE_LABEL, type Drone } from '../data/types';
import { zoneById } from '../data/zones';
import { pickState } from '../map/pickPoint';
import { distanceM } from '../sim/geo';
import type { DroneStore } from '../sim/store';
import { layers } from './layerState';

const VIOLET = Color.fromCssColorString('#c084fc');
const RED = Color.fromCssColorString('#ff4b4b');
const CYAN = Color.fromCssColorString('#5fd4ff');

export class CommandLayer {
  readonly ds = new CustomDataSource('commands');
  private ids = new Set<string>();

  constructor(viewer: Viewer, private store: DroneStore, private ground: (lon: number, lat: number) => number) {
    void viewer.dataSources.add(this.ds);
    const sync = () => { this.ds.show = layers.on('commands') || state.picking; };
    bus.on('layers', sync);
    bus.on('picking', sync);
    sync();
    bus.on('update', (list: Drone[]) => { for (const d of list) if (!this.ids.has(d.id)) this.add(d.id); });
    this.addCursor();
  }

  private A() { return layers.on('commands') ? layers.opacity('commands') : 0; }

  /** điểm (lon, lat) có nằm ngoài vùng sóng của căn cứ drone không */
  private outOfRange(id: string, p: { lat: number; lon: number }) {
    const z = zoneById(this.store.get(id)?.zoneId ?? '');
    return !!z && distanceM(p, z.base) > z.radioRangeM;
  }

  private add(id: string) {
    this.ids.add(id);
    const store = this.store, ground = this.ground;
    const cur = () => store.get(id) ?? store.tracks.get(id)?.cur;
    const droneP = () => {
      const p = store.interp(id);
      return p ? Cartesian3.fromDegrees(p.lon, p.lat, ground(p.lon, p.lat) + p.altM) : undefined;
    };
    const tgt = () => cur()?.target;
    const tgtP = () => { const t = tgt(); return t ? Cartesian3.fromDegrees(t.lon, t.lat, ground(t.lon, t.lat) + 5) : undefined; };
    const hasTarget = () => { const d = cur(); return !!d && !!d.target && (d.mode === 'goto' || d.mode === 'hold' || d.mode === 'land') && d.status !== 'lost'; };

    // dấu đích
    this.ds.entities.add({
      id: `tgt:${id}`,
      position: new CallbackProperty(tgtP, false) as any,
      point: {
        pixelSize: 14,
        color: Color.TRANSPARENT,
        outlineColor: new CallbackProperty(() => VIOLET.withAlpha(this.A()), false) as any,
        outlineWidth: 2,
        disableDepthTestDistance: 2e6,
        show: new CallbackProperty(hasTarget, false) as any,
      },
      label: {
        text: new CallbackProperty(() => { const d = cur(); return d ? `◎ ${d.callsign} · ${MODE_LABEL[d.mode]}` : ''; }, false) as any,
        font: '600 10px "JetBrains Mono"',
        fillColor: new CallbackProperty(() => VIOLET.withAlpha(this.A()), false) as any,
        outlineColor: Color.BLACK, outlineWidth: 3, style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(12, 12), horizontalOrigin: HorizontalOrigin.LEFT,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 6e5),
        disableDepthTestDistance: 2e6,
        show: new CallbackProperty(() => hasTarget() && (state.selected === id || state.group.has(id)), false) as any,
      },
    });
    // đường bay dự kiến drone → đích
    this.ds.entities.add({
      id: `tline:${id}`,
      polyline: {
        positions: new CallbackProperty(() => { const a = droneP(), b = tgtP(); return a && b ? [a, b] : []; }, false) as any,
        width: 2,
        material: new PolylineDashMaterialProperty({ color: new CallbackProperty(() => VIOLET.withAlpha(0.85 * this.A()), false) as any, dashLength: 14 }),
        show: new CallbackProperty(() => hasTarget() && cur()?.mode === 'goto', false) as any,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 3e6),
      },
    });
    // vòng nhóm
    this.ds.entities.add({
      id: `grp:${id}`,
      position: new CallbackProperty(droneP, false) as any,
      point: {
        pixelSize: 30,
        color: Color.TRANSPARENT,
        outlineColor: new CallbackProperty(() => VIOLET.withAlpha(Math.max(0.4, this.A())), false) as any,
        outlineWidth: 2,
        disableDepthTestDistance: 2e6,
        show: new CallbackProperty(() => state.group.has(id), false) as any,
      },
    });
    // xem trước khi chọn điểm
    this.ds.entities.add({
      id: `pv:${id}`,
      polyline: {
        positions: new CallbackProperty(() => {
          const a = droneP(), c = pickState.cursor;
          return a && c ? [a, Cartesian3.fromDegrees(c.lon, c.lat, ground(c.lon, c.lat) + 5)] : [];
        }, false) as any,
        width: 2,
        material: new PolylineDashMaterialProperty({
          color: new CallbackProperty(() => (pickState.cursor && this.outOfRange(id, pickState.cursor) ? RED : CYAN), false) as any,
          dashLength: 10,
        }),
        show: new CallbackProperty(() => !!pickState.cursor && pickState.ids.includes(id), false) as any,
      },
    });
  }

  /** dấu con trỏ khi chọn điểm + nhãn khoảng cách / cảnh báo ngoài vùng sóng */
  private addCursor() {
    const ground = this.ground;
    const pos = () => { const c = pickState.cursor; return c ? Cartesian3.fromDegrees(c.lon, c.lat, ground(c.lon, c.lat) + 5) : undefined; };
    const out = () => !!pickState.cursor && pickState.ids.some((id) => this.outOfRange(id, pickState.cursor!));
    this.ds.entities.add({
      id: 'pick:cursor',
      position: new CallbackProperty(pos, false) as any,
      point: {
        pixelSize: 16, color: Color.TRANSPARENT,
        outlineColor: new CallbackProperty(() => (out() ? RED : CYAN), false) as any, outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        show: new CallbackProperty(() => !!pickState.cursor, false) as any,
      },
      label: {
        text: new CallbackProperty(() => {
          const c = pickState.cursor;
          if (!c || !pickState.ids.length) return '';
          const d = this.store.get(pickState.ids[0]);
          const km = d ? (distanceM(d, c) / 1000).toFixed(1) : '?';
          const head = pickState.ids.length > 1 ? `${pickState.ids.length} DRONE` : `${km} km`;
          return out() ? `${head} · NGOÀI VÙNG SÓNG` : head;
        }, false) as any,
        font: '700 11px "JetBrains Mono"',
        fillColor: new CallbackProperty(() => (out() ? RED : CYAN), false) as any,
        outlineColor: Color.BLACK, outlineWidth: 4, style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(14, -14), horizontalOrigin: HorizontalOrigin.LEFT, verticalOrigin: VerticalOrigin.BOTTOM,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        show: new CallbackProperty(() => !!pickState.cursor, false) as any,
      },
    });
  }
}
