/** Thẻ chi tiết drone đang chọn (theo mẫu `satCard.ts`): thông số đầy đủ + Follow / Zoom, cập nhật 2 Hz. */
import { bus, el, state, ui } from '../core';
import { STATUS_HEX, STATUS_LABEL } from '../data/types';
import { zoneById } from '../data/zones';
import { distanceM } from '../sim/geo';
import { alertsOf, type DroneStore } from '../sim/store';
import { ago, batteryHex, fmtHdg, fmtLat, fmtLon, linkHex } from './fmt';

const FIELDS = [
  ['lat', 'VĨ ĐỘ'], ['lon', 'KINH ĐỘ'],
  ['alt', 'ĐỘ CAO'], ['spd', 'TỐC ĐỘ'],
  ['hdg', 'HƯỚNG'], ['gps', 'GPS'],
  ['rssi', 'TÍN HIỆU'], ['base', 'CÁCH CĂN CỨ / TẦM SÓNG'],
  ['temp', 'NHIỆT ĐỘ'], ['mission', 'NHIỆM VỤ'],
  ['seen', 'CẬP NHẬT'],
] as const;

export function mountDroneCard(root: HTMLElement, store: DroneStore) {
  root.className = 'card';
  const head = el('div', 'card-head');
  const title = el('div', 'title');
  const cs = el('b'), type = el('small');
  title.append(cs, type);
  const status = el('span', 'badge');
  const close = el('button', 'icon-btn', '✕');
  close.title = 'Bỏ chọn';
  close.onclick = () => { ui.follow(null); ui.select(null); };
  head.append(title, status, close);

  const zone = el('div', 'zone-line');

  const bat = el('div', 'bat');
  const batBar = el('i');
  const batTxt = el('span');
  bat.append(el('label', '', 'PIN'), el('div', 'bar', ''), batTxt);
  bat.querySelector('.bar')!.append(batBar);

  const grid = el('div', 'kv');
  const v: Record<string, HTMLElement> = {};
  for (const [k, label] of FIELDS) {
    const cell = el('div');
    cell.append(el('label', '', label), (v[k] = el('span')));
    grid.append(cell);
  }

  const alerts = el('div', 'card-alerts');

  const actions = el('div', 'actions');
  const follow = el('button', 'btn', 'FOLLOW');
  const zoom = el('button', 'btn', 'ZOOM');
  follow.onclick = () => { if (!state.selected) return; ui.follow(state.followed === state.selected ? null : state.selected); };
  zoom.onclick = () => { if (state.selected) bus.emit('zoom', state.selected); };
  actions.append(follow, zoom);

  root.append(head, zone, bat, grid, alerts, actions);

  const render = () => {
    const d = state.selected ? store.get(state.selected) : undefined;
    root.hidden = !d;
    if (!d) return;
    cs.textContent = `${d.callsign}`;
    type.textContent = `${d.id} · ${d.type}`;
    status.textContent = STATUS_LABEL[d.status];
    status.style.setProperty('--c', STATUS_HEX[d.status]);
    const z = zoneById(d.zoneId);
    zone.textContent = z ? `◎ ${z.name} — ${z.task}` : '';
    zone.style.color = z?.color ?? '';
    batBar.style.width = `${d.batteryPct}%`;
    batBar.style.background = batteryHex(d.batteryPct);
    batTxt.textContent = `${d.batteryPct.toFixed(1)}%`;
    v.lat.textContent = fmtLat(d.lat);
    v.lon.textContent = fmtLon(d.lon);
    v.alt.textContent = `${Math.round(d.altM)} m`;
    v.spd.textContent = `${d.speedMs.toFixed(1)} m/s · ${(d.speedMs * 3.6).toFixed(0)} km/h`;
    v.hdg.textContent = fmtHdg(d.headingDeg);
    v.gps.textContent = `${d.gpsSats} vệ tinh`;
    v.rssi.textContent = `${d.rssiDbm} dBm · ${d.link.toUpperCase()}`;
    v.rssi.style.color = linkHex(d);
    v.temp.textContent = `${d.tempC.toFixed(1)} °C`;
    v.mission.textContent = d.missionId;
    if (z) {
      const dist = distanceM(d, z.base);
      v.base.textContent = `${(dist / 1000).toFixed(1)} / ${Math.round(z.radioRangeM / 1000)} km · ${Math.round((100 * dist) / z.radioRangeM)}%`;
      v.base.style.color = linkHex(d);
    }
    v.seen.textContent = ago(store.now() - d.lastSeen);
    v.seen.style.color = d.status === 'lost' ? '#ff4b4b' : '';
    const al = alertsOf(d);
    alerts.replaceChildren(...al.map((a) => el('div', `alert ${a.level}`, `▲ ${a.text}`)));
    follow.classList.toggle('on', state.followed === d.id);
    follow.textContent = state.followed === d.id ? 'ĐANG FOLLOW' : 'FOLLOW';
  };
  bus.on('select', render);
  bus.on('follow', render);
  bus.on('unfollow', render);
  setInterval(render, 500);
  render();
}
