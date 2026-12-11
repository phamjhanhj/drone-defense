/** Cột phải: thẻ drone đang chọn hoặc thẻ nhóm (≥ 2 drone) · khu vực giám sát · danh sách drone (có bộ lọc). */
import { bus, el, state, ui } from '../core';
import { STATUS_LABEL, type DroneStatus } from '../data/types';
import { ZONES } from '../data/zones';
import type { DroneStore } from '../sim/store';
import { mountDroneCard } from './droneCard';
import { mountDroneList, mountZoneList } from './droneList';
import { mountGroupCard } from './groupCard';

export function mountPanel(root: HTMLElement, store: DroneStore, deps: { coverPct(id: string): number | null }) {
  root.innerHTML = '';
  const card = el('section');
  mountDroneCard(card, store);
  const group = el('section');
  mountGroupCard(group, store);
  // nhóm ≥ 2 drone thì thẻ nhóm thay cho thẻ đơn
  // đang xem thẻ (đơn / nhóm) thì ẩn danh sách khu vực để bảng lệnh không bị đẩy xuống dưới màn hình
  const swap = () => {
    card.classList.toggle('behind', state.group.size >= 2);
    zs.hidden = !!state.selected || state.group.size >= 2;
  };
  bus.on('group', swap);
  bus.on('select', swap);

  const zs = el('section', 'box');
  const zh = el('h3', '', 'KHU VỰC GIÁM SÁT');
  const zl = el('div');
  zs.append(zh, zl);
  mountZoneList(zl, store, deps.coverPct);

  const ls = el('section', 'box grow');
  const lh = el('h3');
  const cnt = el('small', 'cnt');
  lh.append(el('span', '', 'ĐỘI HÌNH UAV'), cnt);

  const filters = el('div', 'filters');
  const zsel = el('select');
  zsel.append(new Option('Mọi khu vực', ''), ...ZONES.map((z) => new Option(`${z.id} · ${z.name}`, z.id)));
  zsel.onchange = () => ui.zone(zsel.value || null);
  const ssel = el('select');
  ssel.append(new Option('Mọi trạng thái', ''), ...(Object.keys(STATUS_LABEL) as DroneStatus[]).map((s) => new Option(STATUS_LABEL[s], s)));
  ssel.onchange = () => ui.status(ssel.value || null);
  const clear = el('button', 'btn sm', 'XOÁ LỌC');
  clear.onclick = () => { ui.zone(null); ui.status(null); };
  filters.append(zsel, ssel, clear);

  const head = el('div', 'dhead');
  for (const t of ['', 'UAV', 'TRẠNG THÁI', 'ĐỘ CAO', 'TỐC ĐỘ', 'PIN', '']) head.append(el('span', '', t));

  const list = el('div');
  ls.append(lh, filters, head, list);
  mountDroneList(list, store, cnt);

  root.append(card, group, zs, ls);
  swap();

  const syncFilters = () => { zsel.value = state.zoneFilter ?? ''; ssel.value = state.statusFilter ?? ''; };
  bus.on('zone', syncFilters);
  bus.on('filter', syncFilters);
}
