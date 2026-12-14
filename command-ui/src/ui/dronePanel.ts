/**
 * Hai cột bên: TRÁI = FLEET LIST (lọc khu vực / trạng thái) + LIVE TELEMETRY + POWER;
 * PHẢI = widget nhiệm vụ của drone đang chọn (`missionWidgets.ts`) + thẻ drone (camera, follow/zoom), hoặc khu vực giám sát khi chưa chọn.
 */
import { bus, el, state, ui } from '../core';
import { STATUS_HEX, STATUS_LABEL, type DroneStatus } from '../data/types';
import { ZONES } from '../data/zones';
import type { DroneStore } from '../sim/store';
import { mountDroneCard } from './droneCard';
import { mountDroneList, mountZoneList } from './droneList';
import { mountMissionWidgets } from './missionWidgets';
import { mountTelemetry } from './telemetryPanel';

export function mountPanel(root: HTMLElement, store: DroneStore, deps: { coverPct(id: string): number | null }, leftRoot: HTMLElement) {
  root.innerHTML = '';
  leftRoot.innerHTML = '';

  // ---------- cột phải ----------
  const widgets = el('div');
  mountMissionWidgets(widgets, store);
  const card = el('section');
  mountDroneCard(card, store);

  const zs = el('section', 'box');
  const zl = el('div');
  zs.append(el('h3', '', 'SURVEILLANCE ZONES'), zl);
  mountZoneList(zl, store, deps.coverPct);
  // chưa chọn drone → hiện khu vực; đã chọn → widget nhiệm vụ + thẻ drone
  const swap = () => { zs.hidden = !!state.selected; widgets.hidden = !state.selected; };
  bus.on('select', swap);
  root.append(widgets, card, zs);

  // ---------- cột trái ----------
  const ls = el('section', 'box grow');
  const lh = el('h3');
  const cnt = el('small', 'cnt');
  lh.append(el('span', '', '✈ FLEET LIST'), cnt);

  const zsel = el('select');
  zsel.append(new Option('All zones', ''), ...ZONES.map((z) => new Option(`${z.id} · ${z.name}`, z.id)));
  zsel.onchange = () => ui.zone(zsel.value || null);
  const filters = el('div', 'filters');
  filters.append(zsel);

  const stbar = el('div', 'stbar');
  const chips = (Object.keys(STATUS_LABEL) as DroneStatus[]).map((s) => {
    const b = el('button', '', STATUS_LABEL[s]);
    b.prepend(el('i'));
    b.style.setProperty('--c', STATUS_HEX[s]);
    b.onclick = () => ui.status(state.statusFilter === s ? null : s);
    stbar.append(b);
    return [s, b] as const;
  });

  const list = el('div');
  ls.append(lh, filters, stbar, list);
  mountDroneList(list, store, cnt);

  leftRoot.append(ls);
  mountTelemetry(leftRoot, store);
  swap();

  const sync = () => {
    zsel.value = state.zoneFilter ?? '';
    for (const [s, b] of chips) b.classList.toggle('on', state.statusFilter === s);
  };
  bus.on('zone', sync);
  bus.on('filter', sync);
  sync();
}
