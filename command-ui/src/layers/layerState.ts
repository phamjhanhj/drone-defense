/**
 * Trạng thái lớp bản đồ (bật/tắt + độ mờ) và nền bản đồ / địa hình — nguồn duy nhất cho bảng LỚP và các layer.
 * Ý tưởng theo rassvet-tracker `eovi-demo/src/layers/manager.ts` (nhóm lớp, nhóm exclusive cho nền, opacity) nhưng rút gọn:
 * layer tự đọc `layers.on(id)` / `layers.alpha(id)` (CallbackProperty) hoặc nghe sự kiện `layers` trên bus.
 * Lưu vào localStorage để giữ lựa chọn giữa các lần mở.
 */
import { bus } from '../core';

export type LayerId = 'ua' | 'oblasts' | 'cities' | 'zones' | 'domes' | 'coverage' | 'trails' | 'links' | 'footprints' | 'conflicts' | 'weather';
export type BaseMode = 'auto' | 'dark' | 'imagery' | 'night';

export interface LayerDef { id: LayerId; name: string; group: string; color: string; on: boolean; opacity: number; hint?: string }

export const LAYER_DEFS: LayerDef[] = [
  { id: 'ua', name: 'Ranh giới Ukraine', group: 'ĐỊA LÝ', color: '#8fb2c8', on: true, opacity: 1 },
  { id: 'oblasts', name: 'Ranh giới tỉnh (oblast)', group: 'ĐỊA LÝ', color: '#7f97a8', on: true, opacity: 0.8 },
  { id: 'cities', name: 'Thành phố', group: 'ĐỊA LÝ', color: '#e8f6ff', on: true, opacity: 1 },
  { id: 'zones', name: 'Khu vực giám sát', group: 'GIÁM SÁT', color: '#ff6a1f', on: true, opacity: 1 },
  { id: 'domes', name: 'Vòm phạm vi sóng', group: 'GIÁM SÁT', color: '#5fe0c0', on: true, opacity: 0.8, hint: 'Bán kính liên lạc của từng căn cứ' },
  { id: 'coverage', name: 'Độ phủ cảm biến (15 phút)', group: 'GIÁM SÁT', color: '#8bd450', on: false, opacity: 0.8, hint: 'Xanh = đã quét, đỏ = chỗ trống' },
  { id: 'weather', name: 'Thời tiết / gió', group: 'GIÁM SÁT', color: '#ff6a1f', on: true, opacity: 1 },
  { id: 'trails', name: 'Vệt bay', group: 'DRONE', color: '#3ee58f', on: true, opacity: 1 },
  { id: 'links', name: 'Đường truyền', group: 'DRONE', color: '#ffffff', on: true, opacity: 1, hint: 'Drone đang chọn / khu vực đang lọc' },
  { id: 'footprints', name: 'Vùng quét', group: 'DRONE', color: '#3ee58f', on: true, opacity: 1 },
  { id: 'conflicts', name: 'Xung đột bay', group: 'DRONE', color: '#ff4b4b', on: true, opacity: 1, hint: 'Nối hai drone quá gần nhau' },
];

export const BASE_LABEL: Record<BaseMode, string> = {
  auto: 'Tự động (tối → ảnh vệ tinh khi zoom gần)',
  dark: 'Bản đồ tối · Esri Dark Gray',
  imagery: 'Ảnh vệ tinh · Esri World Imagery',
  night: 'Ban đêm · NASA Black Marble',
};

const KEY = 'swarm.layers.v1';

interface Saved { layers: Partial<Record<LayerId, { on: boolean; opacity: number }>>; base: BaseMode; baseAlpha: number; terrain: boolean }

function load(): Saved | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}

const st = new Map<LayerId, { on: boolean; opacity: number }>();
const saved = typeof localStorage !== 'undefined' ? load() : null;
for (const d of LAYER_DEFS) st.set(d.id, { on: saved?.layers?.[d.id]?.on ?? d.on, opacity: saved?.layers?.[d.id]?.opacity ?? d.opacity });

export const view = {
  base: (saved?.base ?? 'auto') as BaseMode,
  baseAlpha: saved?.baseAlpha ?? 1,
  terrain: saved?.terrain ?? false,
};

function save() {
  try {
    const out: Saved = { layers: Object.fromEntries(st), base: view.base, baseAlpha: view.baseAlpha, terrain: view.terrain };
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch { /* chế độ riêng tư / hết quota: bỏ qua */ }
}

export const layers = {
  on: (id: LayerId) => st.get(id)!.on,
  /** độ mờ hiệu dụng (0 khi tắt) */
  alpha: (id: LayerId) => { const s = st.get(id)!; return s.on ? s.opacity : 0; },
  opacity: (id: LayerId) => st.get(id)!.opacity,
  set(id: LayerId, patch: Partial<{ on: boolean; opacity: number }>) {
    Object.assign(st.get(id)!, patch);
    save();
    bus.emit('layers', id);
  },
  setBase(mode: BaseMode) { view.base = mode; save(); bus.emit('basemap'); },
  setBaseAlpha(a: number) { view.baseAlpha = a; save(); bus.emit('basemap'); },
  setTerrain(on: boolean) { view.terrain = on; save(); bus.emit('terrain', on); },
  reset() {
    for (const d of LAYER_DEFS) st.set(d.id, { on: d.on, opacity: d.opacity });
    view.base = 'auto'; view.baseAlpha = 1; view.terrain = false;
    save();
    bus.emit('layers', null); bus.emit('basemap'); bus.emit('terrain', false);
  },
};
