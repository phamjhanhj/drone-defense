/**
 * Danh sách khu vực giám sát + danh sách drone / FLEET LIST (theo mẫu `panels/satList.ts`).
 * Hàng DOM tạo một lần mỗi drone, cập nhật text 2 Hz; lọc bằng `hidden`.
 */
import { bus, el, state, ui } from '../core';
import { STATUS_HEX, STATUS_LABEL, type Drone, type DroneStatus } from '../data/types';
import { ZONES } from '../data/zones';
import { alertsOf, type DroneStore } from '../sim/store';
import { windAt } from '../sim/weather';

export const matches = (d: Drone) =>
  (!state.zoneFilter || d.zoneId === state.zoneFilter) && (!state.statusFilter || d.status === state.statusFilter);

export function mountZoneList(root: HTMLElement, store: DroneStore, coverPct: (id: string) => number | null) {
  root.className = 'zones';
  const rows = ZONES.map((z) => {
    // div (không phải button) vì chứa nút ⊕ NHÓM bên trong
    const r = el('div', 'zrow');
    r.tabIndex = 0;
    r.style.setProperty('--c', z.color);
    const n = el('b');
    n.title = 'Airborne / total';
    const cov = el('span', 'cov');
    cov.title = 'Sensor coverage over the last 15 minutes';
    const covBar = el('i');
    cov.append(covBar, el('small'));
    const name = el('div', 'zname');
    const wind = el('small', 'zwind');
    name.append(el('span', '', z.name), el('small', '', z.task), wind);
    r.append(el('i'), name, cov, n);
    r.onclick = () => ui.zone(state.zoneFilter === z.id ? null : z.id);
    root.append(r);
    return { z, r, n, covBar, covTxt: cov.querySelector('small')!, wind };
  });
  const render = () => {
    for (const { z, r, n, covBar, covTxt, wind } of rows) {
      const ds = store.list().filter((d) => d.zoneId === z.id);
      n.textContent = `${ds.filter((d) => d.status === 'airborne').length}/${ds.length}`;
      const p = coverPct(z.id);
      covBar.style.width = `${p ?? 0}%`;
      covTxt.textContent = p === null ? 'COV …' : `COV ${Math.round(p)}%`;
      const wx = windAt(z.id); wind.textContent = `WIND ${Math.round(wx.speedMs)} m/s · ${Math.round(wx.dirDeg)}°`;
      r.classList.toggle('on', state.zoneFilter === z.id);
      r.classList.toggle('off', !!state.zoneFilter && state.zoneFilter !== z.id);
    }
  };
  bus.on('update', render);
  bus.on('zone', render);
  bus.on('coverage', render);
  render();
}

/** Hàng: ● callsign (id · khu vực) · km/h · trạng thái ▲ — kiểu FLEET LIST của mẫu. */
export function mountDroneList(root: HTMLElement, store: DroneStore, countEl: HTMLElement) {
  root.className = 'dlist';
  const rows = new Map<string, { r: HTMLElement; sub: HTMLElement; dot: HTMLElement; st: HTMLElement; spd: HTMLElement; warn: HTMLElement }>();

  const ensure = (d: Drone) => {
    if (rows.has(d.id)) return;
    const r = el('button', 'drow');
    const dot = el('i', 'dot');
    const name = el('div', 'dname');
    const sub = el('small');
    name.append(el('b', '', d.callsign), sub);
    const spd = el('span', 'num');
    const st = el('span', 'st');
    const warn = el('span', 'warn');
    r.append(name, spd, dot, st, warn);
    r.title = 'Click: xem drone';
    r.onclick = () => {
      ui.select(d.id); bus.emit('zoom', d.id);
    };
    rows.set(d.id, { r, sub, dot, st, spd, warn });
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
      x.sub.textContent = `${d.id} · ${d.zoneId} · ${d.type}`;
      x.dot.style.background = STATUS_HEX[d.status as DroneStatus];
      x.st.textContent = STATUS_LABEL[d.status];
      x.spd.textContent = d.status === 'airborne' || d.status === 'rtb' ? `${(d.speedMs * 3.6).toFixed(1)} km/h` : '–';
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
