/**
 * Thẻ chi tiết drone đang chọn (theo mẫu `satCard.ts`): trạng thái + chế độ bay (cảnh quét 3D vẽ trực tiếp trên bản đồ: `layers/missionLayer.ts`),
 * Follow / Zoom, bảng lệnh điều khiển (`commandPanel.ts`). Cập nhật 2 Hz.
 */
import { bus, el, state, ui } from '../core';
import { MODE_LABEL, STATUS_HEX, STATUS_LABEL } from '../data/types';
import { zoneById } from '../data/zones';
import { alertsOf, type DroneStore } from '../sim/store';
import { windAt } from '../sim/weather';
import { batteryHex } from './fmt';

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

  const zone = el('div', 'zone-line');

  const bat = el('div', 'bat');
  const batBar = el('i');
  const batTxt = el('span');
  bat.append(el('label', '', 'PIN'), el('div', 'bar', ''), batTxt);
  bat.querySelector('.bar')!.append(batBar);

  const alerts = el('div', 'card-alerts');
  const wind = el('div', 'wind-readout');

  const actions = el('div', 'actions');
  const follow = el('button', 'btn', 'FOLLOW');
  const zoom = el('button', 'btn', 'ZOOM');
  follow.onclick = () => { if (!state.selected) return; ui.follow(state.followed === state.selected ? null : state.selected); };
  zoom.onclick = () => { if (state.selected) bus.emit('zoom', state.selected); };
  actions.append(follow, zoom);

  // Hàng riêng: cột phải chỉ 330px, ba nút chung một hàng sẽ quá chật.
  const liveRow = el('div', 'actions live');
  const live = el('button', 'btn live', '▶ XEM TRỰC TIẾP');
  live.title = 'Mở BORDER WATCH cho UAV đang chọn';
  live.onclick = () => { if (state.selected) bus.emit('liveview', state.selected); };
  // Làm ấm shell trên hover/focus để nút bấm gần như tức thì.
  live.onpointerenter = () => bus.emit('liveview:warm');
  live.onfocus = () => bus.emit('liveview:warm');
  liveRow.append(live);

  root.append(head, zone, wind, bat, alerts, actions, liveRow);

  const render = () => {
    const d = state.selected ? store.get(state.selected) : undefined;
    root.hidden = !d;
    if (!d) return;
    cs.textContent = `${d.callsign}`;
    type.textContent = `${d.id} · ${d.type}`;
    status.textContent = STATUS_LABEL[d.status];
    status.style.setProperty('--c', STATUS_HEX[d.status]);
    modeB.textContent = MODE_LABEL[d.mode];
    modeB.classList.toggle('sep', !!d.sep);
    if (d.sep) modeB.textContent = 'TỰ TÁCH ĐỘ CAO';
    modeB.hidden = d.status === 'lost' || d.mode === 'idle';
    const z = zoneById(d.zoneId);
    zone.textContent = z ? `◎ ${z.name} — ${z.task}` : '';
    zone.style.color = z?.color ?? '';
    const wx = windAt(d.zoneId);
    wind.textContent = `GIÓ ${wx.speedMs.toFixed(1)} m/s · ${Math.round(wx.dirDeg)}°${wx.gustMs > 1 ? ` · GIẬT ${wx.gustMs.toFixed(0)}` : ''}`;
    batBar.style.width = `${d.batteryPct}%`;
    batBar.style.background = batteryHex(d.batteryPct);
    batTxt.textContent = `${d.batteryPct.toFixed(1)}%`;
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
