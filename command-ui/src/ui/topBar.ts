/**
 * Thanh trạng thái trên cùng (kiểu mission-control): logo, MISSION / AIRCRAFT / STATUS / PHASE / LINK / UAV BAY / MISSION TIME,
 * rồi cảnh báo, đồng hồ UTC và nút điều hướng (UA / địa cầu / LỚP). Các ô theo drone đang chọn (nếu có), không thì theo toàn đội.
 * Bộ lọc trạng thái nằm ở danh sách đội hình (`droneList.ts`).
 */
import { bus, el, state, ui } from '../core';
import { MODE_LABEL, STATUS_HEX, STATUS_LABEL } from '../data/types';
import { ZONES, zoneById } from '../data/zones';
import type { DroneStore } from '../sim/store';
import { alertCenter } from '../sim/alertCenter';
import { fmtUtc } from './fmt';

const SESSION_T0 = Date.now();
const hms = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
};

export function mountTopBar(root: HTMLElement, store: DroneStore, nav: { home: () => void; theater: () => void }) {
  root.innerHTML = '';
  const brand = el('div', 'brand');
  brand.append(el('b', '', 'SWARM'), el('span', '', 'COMMAND'));
  root.append(brand);

  const cell = (label: string, node: HTMLElement) => {
    const c = el('div', 'tcell');
    c.append(el('label', '', label), node);
    root.append(c);
    return c;
  };
  const missionV = el('b'), aircraftV = el('b'), phaseV = el('b'), linkV = el('b'), bayV = el('b'), timeV = el('b');
  const statusV = el('span', 'pill');
  cell('Mission', missionV);
  cell('Aircraft', aircraftV);
  cell('Status', statusV);
  cell('Phase', phaseV);
  cell('Link', linkV);
  cell('UAV đang bay', bayV);
  cell('Mission time', timeV);

  root.append(el('div', 'tspace'));

  const al = el('button', 'tile alerts');
  const alN = el('b', '', '0');
  const alTxt = el('small', '', '');
  al.append(el('label', '', 'CẢNH BÁO'), alN, alTxt);
  root.append(al);

  const clock = el('div', 'clock');
  root.append(clock);

  const views = el('div', 'views');
  const ua = el('button', 'icon-btn wide', 'UA');
  ua.title = 'Toàn cảnh Ukraine';
  ua.onclick = () => { ui.zone(null); ui.follow(null); nav.theater(); };
  const home = el('button', 'icon-btn', '◍');
  home.title = 'Toàn cảnh địa cầu';
  home.onclick = () => { ui.zone(null); ui.follow(null); nav.home(); };
  const layersBtn = el('button', 'icon-btn wide', 'LỚP');
  layersBtn.title = 'Lớp bản đồ, nền, địa hình';
  views.append(ua, home, layersBtn);
  /** thêm nút công cụ (mở bảng trái) vào cụm nút bên phải top bar */
  const addTool = (label: string, title: string) => {
    const b = el('button', 'icon-btn wide', label);
    b.title = title;
    views.append(b);
    return b;
  };
  root.append(views);

  let firstAlert: string | null = null;
  al.onclick = () => { if (firstAlert) { ui.select(firstAlert); bus.emit('zoom', firstAlert); } };

  const render = () => {
    const c = store.counts();
    const d = state.selected ? store.get(state.selected) : undefined;
    const z = d ? zoneById(d.zoneId) : state.zoneFilter ? zoneById(state.zoneFilter) : undefined;
    missionV.textContent = z ? z.name.toUpperCase() : 'TOÀN CẢNH';
    aircraftV.textContent = d ? d.callsign : '—';
    if (d) {
      statusV.textContent = STATUS_LABEL[d.status];
      statusV.style.setProperty('--c', STATUS_HEX[d.status]);
      statusV.className = 'pill';
      phaseV.textContent = MODE_LABEL[d.mode];
      linkV.textContent = d.link === 'good' ? 'TỐT' : d.link === 'degraded' ? 'YẾU' : 'MẤT';
    } else {
      statusV.textContent = c.lost ? 'CÓ UAV MẤT TIN' : 'SẴN SÀNG';
      statusV.style.setProperty('--c', c.lost ? '#ff4b4b' : '#8bd450');
      phaseV.textContent = '—';
      linkV.textContent = '—';
    }
    bayV.textContent = `${c.airborne} / ${c.total}`;
    const active = new Set(store.list().filter((x) => x.status === 'airborne').map((x) => x.zoneId));
    bayV.title = `${active.size}/${ZONES.length} khu vực có UAV đang bay`;
    const alerts = alertCenter.list().filter((a) => !a.acked);
    alN.textContent = String(alerts.length);
    al.classList.toggle('crit', alertCenter.unackedCrit().length > 0);
    firstAlert = alerts.find((a) => a.droneId)?.droneId ?? null;
    alTxt.textContent = alerts[0] ? `${alerts[0].droneId ? `${store.get(alerts[0].droneId)?.callsign} · ` : ''}${alerts[0].text}` : 'không có';
    clockTick();
  };
  const clockTick = () => {
    timeV.textContent = hms(store.now() - SESSION_T0);
    clock.textContent = `${store.live ? 'UTC' : 'REPLAY'} ${fmtUtc(new Date(store.now()))}`;
    clock.classList.toggle('replay', !store.live);
  };
  let tTimer: ReturnType<typeof setTimeout> | null = null;
  bus.on('update', render);
  bus.on('select', render);
  bus.on('zone', render);
  bus.on('time', () => { tTimer ??= setTimeout(() => { tTimer = null; render(); }, 200); });
  setInterval(clockTick, 500);
  render();
  return { layersBtn, alertTile: al, addTool };
}
