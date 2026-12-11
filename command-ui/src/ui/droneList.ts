/**
 * Danh sách khu vực giám sát + danh sách drone (theo mẫu `panels/satList.ts`).
 * Hàng DOM tạo một lần mỗi drone, cập nhật text 2 Hz; lọc bằng `hidden`.
 */
import { bus, el, state, ui } from '../core';
import { STATUS_HEX, STATUS_LABEL, type Drone, type DroneStatus } from '../data/types';
import { ZONES } from '../data/zones';
import { alertsOf, type DroneStore } from '../sim/store';
import { batteryHex } from './fmt';

export const matches = (d: Drone) =>
  (!state.zoneFilter || d.zoneId === state.zoneFilter) && (!state.statusFilter || d.status === state.statusFilter);

export function mountZoneList(root: HTMLElement, store: DroneStore, coverPct: (id: string) => number | null) {
  root.className = 'zones';
  const rows = ZONES.map((z) => {
    const r = el('button', 'zrow');
    r.style.setProperty('--c', z.color);
    const n = el('b');
    n.title = 'Đang bay / tổng';
    const cov = el('span', 'cov');
    cov.title = 'Độ phủ cảm biến 15 phút gần nhất';
    const covBar = el('i');
    cov.append(covBar, el('small'));
    const name = el('div', 'zname');
    name.append(el('span', '', z.name), el('small', '', z.task));
    r.append(el('i'), name, cov, n);
    r.onclick = () => ui.zone(state.zoneFilter === z.id ? null : z.id);
    root.append(r);
    return { z, r, n, covBar, covTxt: cov.querySelector('small')! };
  });
  const render = () => {
    for (const { z, r, n, covBar, covTxt } of rows) {
      const ds = store.list().filter((d) => d.zoneId === z.id);
      n.textContent = `${ds.filter((d) => d.status === 'airborne').length}/${ds.length}`;
      const p = coverPct(z.id);
      covBar.style.width = `${p ?? 0}%`;
      covTxt.textContent = p === null ? 'PHỦ …' : `PHỦ ${Math.round(p)}%`;
      r.classList.toggle('on', state.zoneFilter === z.id);
      r.classList.toggle('off', !!state.zoneFilter && state.zoneFilter !== z.id);
    }
  };
  bus.on('update', render);
  bus.on('zone', render);
  bus.on('coverage', render);
  render();
}

export function mountDroneList(root: HTMLElement, store: DroneStore, countEl: HTMLElement) {
  root.className = 'dlist';
  const rows = new Map<string, { r: HTMLElement; dot: HTMLElement; st: HTMLElement; alt: HTMLElement; spd: HTMLElement; bar: HTMLElement; batTxt: HTMLElement; warn: HTMLElement }>();

  const ensure = (d: Drone) => {
    if (rows.has(d.id)) return;
    const r = el('button', 'drow');
    const dot = el('i', 'dot');
    const name = el('div', 'dname');
    const z = ZONES.find((x) => x.id === d.zoneId);
    name.append(el('b', '', d.callsign), el('small', '', `${d.id} · ${z?.id ?? ''} · ${d.type}`));
    const st = el('span', 'st');
    const alt = el('span', 'num');
    const spd = el('span', 'num');
    const bat = el('div', 'mbat');
    const bar = el('i');
    const batTxt = el('small');
    bat.append(el('div', 'bar'), batTxt);
    bat.querySelector('.bar')!.append(bar);
    const warn = el('span', 'warn');
    r.append(dot, name, st, alt, spd, bat, warn);
    r.onclick = () => { ui.select(d.id); bus.emit('zoom', d.id); };
    rows.set(d.id, { r, dot, st, alt, spd, bar, batTxt, warn });
    root.append(r);
  };

  const render = () => {
    const list = store.list().sort((a, b) => a.zoneId.localeCompare(b.zoneId) || a.id.localeCompare(b.id));
    let shown = 0;
    for (const d of list) {
      ensure(d);
      const x = rows.get(d.id)!;
      const ok = matches(d);
      x.r.hidden = !ok;
      if (ok) shown++;
      x.r.classList.toggle('sel', state.selected === d.id);
      x.dot.style.background = STATUS_HEX[d.status as DroneStatus];
      x.st.textContent = STATUS_LABEL[d.status];
      x.st.style.color = STATUS_HEX[d.status];
      x.alt.textContent = `${Math.round(d.altM)} m`;
      x.spd.textContent = `${Math.round(d.speedMs * 3.6)} km/h`;
      x.bar.style.width = `${d.batteryPct}%`;
      x.bar.style.background = batteryHex(d.batteryPct);
      x.batTxt.textContent = `${Math.round(d.batteryPct)}%`;
      const al = alertsOf(d);
      x.warn.textContent = al.length ? '▲' : '';
      x.warn.className = 'warn ' + (al.some((a) => a.level === 'crit') ? 'crit' : al.length ? 'warn' : '');
      x.warn.title = al.map((a) => a.text).join(' · ');
    }
    countEl.textContent = `${shown}/${list.length}`;
  };
  bus.on('select', (id: string | null) => {
    render();
    if (id) rows.get(id)?.r.scrollIntoView({ block: 'nearest' });
  });
  bus.on('zone', render);
  bus.on('filter', render);
  setInterval(render, 500);
  bus.on('update', (l: Drone[]) => { if (rows.size < l.length) render(); });
  render();
}
