/**
 * Thẻ chi tiết drone đang chọn (theo mẫu `satCard.ts`): trạng thái + chế độ bay, camera giả lập, thông số đầy đủ,
 * Follow / Zoom, bảng lệnh điều khiển (`commandPanel.ts`). Cập nhật 2 Hz.
 */
import { bus, el, state, ui } from '../core';
import { MODE_LABEL, STATUS_HEX, STATUS_LABEL, type Drone } from '../data/types';
import { zoneById } from '../data/zones';
import { distanceM } from '../sim/geo';
import { alertsOf, type DroneStore } from '../sim/store';
import { mountCameraFeed } from './cameraFeed';
import { mountCommandPanel } from './commandPanel';
import { ago, batteryHex, fmtHdg, fmtLat, fmtLon, linkHex } from './fmt';

const eta = (m: number, v: number) => {
  if (v < 0.5) return '';
  const s = Math.round(m / v);
  return ` · ETA ${s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`}`;
};

/** "CHẾ ĐỘ / ĐÍCH": tên chế độ + khoảng cách / thời gian dự kiến tới đích (bay tới điểm, quay về) */
export function modeText(d: Drone): string {
  const z = zoneById(d.zoneId);
  if (d.mode === 'goto' && d.target) { const m = distanceM(d, d.target); return `ĐÍCH ${(m / 1000).toFixed(1)} km${eta(m, d.speedMs)}`; }
  if (d.mode === 'hold' && d.target) return `GIỮ · lệch ${Math.round(distanceM(d, d.target))} m`;
  if (d.mode === 'rtb' && z) { const m = distanceM(d, z.base); return `VỀ CĂN CỨ ${(m / 1000).toFixed(1)} km${eta(m, d.speedMs)}`; }
  if (d.mode === 'land') return `HẠ CÁNH · còn ${Math.round(d.altM)} m`;
  if (d.mode === 'patrol') return `TUẦN TRA ${d.zoneId}`;
  return MODE_LABEL[d.mode];
}

const FIELDS = [
  ['lat', 'VĨ ĐỘ'], ['lon', 'KINH ĐỘ'],
  ['alt', 'ĐỘ CAO'], ['spd', 'TỐC ĐỘ'],
  ['hdg', 'HƯỚNG'], ['gps', 'GPS'],
  ['rssi', 'TÍN HIỆU'], ['base', 'CÁCH CĂN CỨ / TẦM SÓNG'],
  ['temp', 'NHIỆT ĐỘ'], ['mission', 'NHIỆM VỤ'],
  ['seen', 'CẬP NHẬT'], ['mode', 'CHẾ ĐỘ / ĐÍCH'],
] as const;

export function mountDroneCard(root: HTMLElement, store: DroneStore) {
  root.className = 'card';
  const head = el('div', 'card-head');
  const title = el('div', 'title');
  const cs = el('b'), type = el('small');
  title.append(cs, type);
  const badges = el('div', 'badges');
  const status = el('span', 'badge');
  const modeB = el('span', 'badge mode');
  badges.append(status, modeB);
  const close = el('button', 'icon-btn', '✕');
  close.title = 'Bỏ chọn';
  close.onclick = () => { ui.follow(null); ui.select(null); };
  head.append(title, badges, close);

  const cam = el('div');
  mountCameraFeed(cam, store, () => state.selected);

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

  const cmd = el('div');
  mountCommandPanel(cmd, store, () => (state.selected ? [state.selected] : []), 'single');

  // bảng lệnh đặt ngay dưới camera / pin (việc chính của người giám sát), thông số chi tiết xuống cuối
  root.append(head, cam, zone, bat, alerts, cmd, actions, grid);

  const render = () => {
    const d = state.selected ? store.get(state.selected) : undefined;
    root.hidden = !d;
    if (!d) return;
    cs.textContent = `${d.callsign}`;
    type.textContent = `${d.id} · ${d.type}`;
    status.textContent = STATUS_LABEL[d.status];
    status.style.setProperty('--c', STATUS_HEX[d.status]);
    modeB.textContent = MODE_LABEL[d.mode];
    modeB.hidden = d.status === 'lost' || d.mode === 'idle';
    v.mode.textContent = modeText(d);
    v.mode.style.color = d.mode === 'patrol' || d.mode === 'idle' ? '' : '#c084fc';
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
