/**
 * Chế độ chọn điểm trên bản đồ (lệnh BAY TỚI ĐIỂM): con trỏ dấu ngắm + dòng hướng dẫn;
 * rê chuột → `pickState.cursor` (lớp lệnh vẽ đường xem trước từ các drone tới con trỏ);
 * click trái → trả toạ độ; Esc / click phải → huỷ (null).
 * Trong lúc chọn, `state.picking = true` → app không chọn drone / zone khi click.
 */
import { Cartesian2, Cartographic, Math as CMath, ScreenSpaceEventHandler, ScreenSpaceEventType, type Viewer } from 'cesium';
import { bus, el, state } from '../core';

export interface LL { lat: number; lon: number }

/** trạng thái chọn điểm hiện tại (đọc bởi `commandLayer`) */
export const pickState = { ids: [] as string[], cursor: null as LL | null };

let viewer: Viewer | null = null;
let cancelCur: (() => void) | null = null;

export function initPickPoint(v: Viewer) { viewer = v; }

/** toạ độ mặt đất dưới vị trí màn hình (có địa hình thì lấy trên địa hình) */
export function groundAt(v: Viewer, pos: Cartesian2): LL | null {
  const ray = v.camera.getPickRay(pos);
  const c = (ray && v.scene.globe.pick(ray, v.scene)) ?? v.camera.pickEllipsoid(pos, v.scene.globe.ellipsoid);
  if (!c) return null;
  const g = Cartographic.fromCartesian(c);
  return { lat: CMath.toDegrees(g.latitude), lon: CMath.toDegrees(g.longitude) };
}

export function pickPoint(ids: string[]): Promise<LL | null> {
  cancelCur?.();
  const v = viewer;
  if (!v) return Promise.resolve(null);
  return new Promise((resolve) => {
    const h = new ScreenSpaceEventHandler(v.scene.canvas);
    const hint = el('div', 'pick-hint');
    hint.append(el('b', '', 'CHỌN ĐÍCH'), el('span', '', ` · click bản đồ để chọn điểm cho ${ids.length > 1 ? `${ids.length} drone` : 'drone'} · Esc / chuột phải để huỷ`));
    document.body.append(hint);
    document.body.classList.add('picking');
    pickState.ids = ids;
    pickState.cursor = null;
    state.picking = true;
    bus.emit('picking', true);

    const finish = (p: LL | null) => {
      h.destroy();
      hint.remove();
      document.body.classList.remove('picking');
      window.removeEventListener('keydown', onKey, true);
      pickState.ids = [];
      pickState.cursor = null;
      cancelCur = null;
      // nhả cờ sau sự kiện click hiện tại (handler chọn drone của app cũng nhận click này)
      setTimeout(() => { state.picking = false; bus.emit('picking', false); }, 0);
      resolve(p);
    };
    cancelCur = () => finish(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); finish(null); }
    };
    window.addEventListener('keydown', onKey, true);
    h.setInputAction((e: { endPosition: Cartesian2 }) => { pickState.cursor = groundAt(v, e.endPosition); }, ScreenSpaceEventType.MOUSE_MOVE);
    h.setInputAction((e: { position: Cartesian2 }) => { const p = groundAt(v, e.position); if (p) finish(p); }, ScreenSpaceEventType.LEFT_CLICK);
    h.setInputAction(() => finish(null), ScreenSpaceEventType.RIGHT_CLICK);
  });
}
