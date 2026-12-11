/**
 * Thẻ nhóm (≥ 2 drone, chọn bằng Shift+click hoặc ⊕ NHÓM ở khu vực): chip từng drone (bấm = xem thẻ đơn,
 * ✕ = bỏ khỏi nhóm), tổng hợp (theo trạng thái, pin thấp nhất, sắp ra khỏi vùng sóng), bảng lệnh nhóm.
 */
import { bus, el, state, ui } from '../core';
import { STATUS_HEX, STATUS_LABEL, type DroneStatus } from '../data/types';
import type { DroneStore } from '../sim/store';
import { mountCommandPanel } from './commandPanel';
import { batteryHex } from './fmt';

export function mountGroupCard(root: HTMLElement, store: DroneStore) {
  root.className = 'card group';
  const head = el('div', 'card-head');
  const title = el('div', 'title');
  const cs = el('b'), sub = el('small', '', 'Shift+click drone trên bản đồ / danh sách để thêm hoặc bớt · Esc bỏ nhóm');
  title.append(cs, sub);
  const close = el('button', 'icon-btn', '✕');
  close.title = 'Bỏ nhóm (Esc)';
  close.onclick = () => ui.groupClear();
  head.append(title, close);

  const chips = el('div', 'chips');
  const sum = el('div', 'gsum');
  const cmd = el('div');
  mountCommandPanel(cmd, store, () => [...state.group], 'group');
  root.append(head, chips, sum, cmd);

  let chipKey = '';
  const render = () => {
    const ds = [...state.group].map((id) => store.get(id)).filter((d) => !!d);
    root.hidden = ds.length < 2;
    if (root.hidden) return;
    cs.textContent = `NHÓM · ${ds.length} UAV`;
    const key = ds.map((d) => `${d.id}:${d.status}`).join(',');
    if (key !== chipKey) {
      chipKey = key;
      chips.replaceChildren(...ds.map((d) => {
        const c = el('span', 'chip');
        c.style.setProperty('--c', STATUS_HEX[d.status]);
        const n = el('button', '', d.callsign);
        n.title = `${d.id} · ${STATUS_LABEL[d.status]} — bấm để xem thẻ drone`;
        n.onclick = () => { ui.groupClear(); ui.select(d.id); bus.emit('zoom', d.id); };
        const x = el('button', 'x', '✕');
        x.title = 'Bỏ khỏi nhóm';
        x.onclick = () => ui.groupToggle(d.id);
        c.append(el('i'), n, x);
        return c;
      }));
    }
    const by = new Map<DroneStatus, number>();
    for (const d of ds) by.set(d.status, (by.get(d.status) ?? 0) + 1);
    const minBat = ds.reduce((a, d) => (d.batteryPct < a.batteryPct ? d : a));
    const edge = ds.filter((d) => d.link !== 'good' && d.status !== 'standby' && d.status !== 'landed');
    const parts: HTMLElement[] = [];
    for (const [s, n] of by) { const b = el('span', 'gs', `${n} ${STATUS_LABEL[s]}`); b.style.color = STATUS_HEX[s]; parts.push(b); }
    const bat = el('span', 'gs', `PIN THẤP NHẤT ${Math.round(minBat.batteryPct)}% (${minBat.callsign})`);
    bat.style.color = batteryHex(minBat.batteryPct);
    parts.push(bat);
    if (edge.length) { const e = el('span', 'gs', `▲ ${edge.length} RÌA / NGOÀI VÙNG SÓNG`); e.style.color = '#ffb547'; parts.push(e); }
    sum.replaceChildren(...parts);
  };
  bus.on('group', render);
  bus.on('update', render);
  bus.on('time', render);
  render();
}
