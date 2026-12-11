/**
 * Bus sự kiện nhỏ (theo rassvet-tracker `eovi-demo/src/core.ts`).
 * Sự kiện dùng trong app:
 *  - `update`  (drones: Drone[])      — store có telemetry mới (1 Hz);
 *  - `select`  (id: string | null)    — chọn drone (từ bản đồ hoặc danh sách);
 *  - `follow`  (id: string)           — camera bám drone;
 *  - `unfollow`()                     — thôi bám;
 *  - `zone`    (id: string | null)    — lọc theo khu vực (click zone hoặc bộ lọc);
 *  - `zoom`    (id: string)           — bay tới drone;
 *  - `group`   (ids: string[])        — nhóm drone để ra lệnh cùng lúc thay đổi;
 *  - `cmd`     (e: CmdEntry)          — lệnh vừa gửi / vừa có kết quả (store.send);
 *  - `picking` (on: boolean)          — đang chọn điểm trên bản đồ (bản đồ không chọn drone khi click).
 */
type Fn = (...a: any[]) => void;

export class Bus {
  private m = new Map<string, Set<Fn>>();
  on(ev: string, fn: Fn): () => void {
    if (!this.m.has(ev)) this.m.set(ev, new Set());
    this.m.get(ev)!.add(fn);
    return () => this.m.get(ev)?.delete(fn);
  }
  emit(ev: string, ...a: unknown[]) {
    this.m.get(ev)?.forEach((f) => {
      try { f(...a); } catch (e) { console.error(`[bus:${ev}]`, e); }
    });
  }
}

export const bus = new Bus();

/** Trạng thái UI dùng chung (chọn, bám, lọc). Chỉ đổi qua `ui.*` để luôn phát sự kiện. */
export const state = {
  selected: null as string | null,
  followed: null as string | null,
  zoneFilter: null as string | null,
  statusFilter: null as string | null,
  /** nhóm drone để ra lệnh cùng lúc (Shift+click / ⊕ NHÓM theo khu vực) */
  group: new Set<string>(),
  /** đang chọn điểm trên bản đồ */
  picking: false,
};

export const ui = {
  select(id: string | null) {
    if (state.selected === id) return;
    state.selected = id;
    bus.emit('select', id);
  },
  follow(id: string | null) {
    state.followed = id;
    if (id) { ui.select(id); bus.emit('follow', id); } else bus.emit('unfollow');
  },
  zone(id: string | null) {
    state.zoneFilter = id;
    bus.emit('zone', id);
  },
  status(s: string | null) {
    state.statusFilter = s;
    bus.emit('filter', s);
  },
  /** thêm / bớt drone khỏi nhóm; nhóm trống thì drone đang chọn được đưa vào trước */
  groupToggle(id: string) {
    const g = state.group;
    if (g.size === 0 && state.selected && state.selected !== id) g.add(state.selected);
    if (g.has(id)) g.delete(id); else g.add(id);
    bus.emit('group', [...g]);
  },
  groupSet(ids: string[]) {
    state.group = new Set(ids);
    bus.emit('group', ids);
  },
  groupClear() {
    if (!state.group.size) return;
    state.group = new Set();
    bus.emit('group', []);
  },
};

/** Tạo phần tử với textContent an toàn (từ `eovi-demo/src/ui/esc.ts`). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
