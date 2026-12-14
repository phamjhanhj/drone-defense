/**
 * Thẻ chi tiết drone đang chọn (theo mẫu `satCard.ts`): trạng thái + chế độ bay (cảnh quét 3D vẽ trực tiếp trên bản đồ: `layers/missionLayer.ts`),
 * Follow / Zoom, bảng lệnh điều khiển (`commandPanel.ts`). Cập nhật 2 Hz.
 */
import { bus, el, state, ui } from '../core';
import { cmdText, validate, type Command } from '../data/commands';
import { MODE_LABEL, STATUS_HEX, STATUS_LABEL, onGround } from '../data/types';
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
  close.title = 'Deselect';
  close.onclick = () => { ui.follow(null); ui.select(null); };
  head.append(title, badges, close);

  const zone = el('div', 'zone-line');

  const bat = el('div', 'bat');
  const batBar = el('i');
  const batTxt = el('span');
  bat.append(el('label', '', 'BATT'), el('div', 'bar', ''), batTxt);
  bat.querySelector('.bar')!.append(batBar);

  const alerts = el('div', 'card-alerts');
  const wind = el('div', 'wind-readout');

  const actions = el('div', 'actions');
  const follow = el('button', 'btn', 'FOLLOW');
  const hold = el('button', 'btn', 'HOLD');
  const rtb = el('button', 'btn danger', 'RTB');
  const note = el('div', 'cmd-note');
  follow.onclick = () => { if (!state.selected) return; ui.follow(state.followed === state.selected ? null : state.selected); };
  const report = (t: string, bad = false) => {
    note.textContent = t; note.classList.toggle('bad', bad);
    clearTimeout(noteT); noteT = window.setTimeout(() => { note.textContent = ''; }, 4000);
  };
  let noteT = 0;
  const run = async (cmd: Command) => {
    const d = state.selected ? store.get(state.selected) : undefined;
    if (!d) return;
    const why = validate(d, cmd);
    if (why) { report(why, true); return; }
    report(`${cmdText(cmd)} …`);
    const [e] = await store.send([d.id], cmd);
    report(e.state === 'ack' ? `✓ ${e.text}` : `✗ ${e.text}: ${e.reason ?? e.state}`, e.state !== 'ack');
  };
  hold.onclick = () => {
    const d = state.selected ? store.get(state.selected) : undefined;
    if (d) void run({ kind: d.mode === 'hold' ? 'resume' : 'hold' });
  };
  // RTB cần xác nhận (bấm lần 2 trong 3 giây) để tránh bấm nhầm
  let armT = 0;
  rtb.onclick = () => {
    if (!rtb.classList.contains('armed')) {
      rtb.classList.add('armed'); rtb.textContent = 'CONFIRM RTB?';
      armT = window.setTimeout(disarm, 3000);
      return;
    }
    disarm();
    void run({ kind: 'rtb' });
  };
  const disarm = () => { clearTimeout(armT); rtb.classList.remove('armed'); rtb.textContent = 'RTB'; };
  actions.append(follow, hold, rtb);

  // Hàng riêng: cột phải chỉ 330px, ba nút chung một hàng sẽ quá chật.
  const liveRow = el('div', 'actions live');
  const live = el('button', 'btn live', '▶ WATCH LIVE');
  live.title = 'Open BORDER WATCH for the selected UAV';
  live.onclick = () => { if (state.selected) bus.emit('liveview', state.selected); };
  // Làm ấm shell trên hover/focus để nút bấm gần như tức thì.
  live.onpointerenter = () => bus.emit('liveview:warm');
  live.onfocus = () => bus.emit('liveview:warm');
  liveRow.append(live);

  // Camera feed: ảnh vệ tinh Esri theo GPS (lat/lon/độ cao/hướng bay) của drone đang chọn, xoay theo heading.
  const feed = el('div', 'cam-feed');
  const camImg = el('img') as HTMLImageElement;
  camImg.alt = 'Drone camera feed';
  camImg.draggable = false;
  camImg.style.visibility = 'hidden'; // chưa có ảnh thì ẩn (tránh icon ảnh hỏng + alt)
  const camHud = el('div', 'cam-hud');
  const camTag = el('span', 'cam-tag', '● REC · GPS CAM');
  const camInfo = el('span', 'cam-info');
  camHud.append(camTag, camInfo, el('i', 'cam-cross'));
  feed.append(camImg, camHud);
  // Mượt: tải MỘT ảnh nền lớn (phủ rộng hơn vùng nhìn), rồi mỗi frame (rAF) trượt + xoay + zoom bằng transform,
  // vị trí/heading/độ cao được làm mượt (lerp) giữa các tick telemetry. Chỉ tải lại ảnh khi drone sắp ra khỏi vùng ảnh.
  const M_LAT = 111320;
  const base = { id: '', lat: 0, lon: 0, H: 0, pending: false, ready: false };
  const sm = { id: '', lat: 0, lon: 0, hdg: 0, half: 150 };
  let lastT = 0;
  const loadBase = (id: string, lat: number, lon: number, H: number) => {
    base.pending = true;
    const dLat = H / M_LAT, dLon = H / (M_LAT * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
    const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].join(',');
    const mk = (px: number) => `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${bbox}&bboxSR=4326&imageSR=4326&size=${px},${px}&format=jpg&f=image`;
    // Tải 2 bước cùng vùng ảnh: bản nhỏ 256px (vài chục KB) hiện gần như tức thì, bản 1280px tải xong thì thay vào (không bị nhảy cảnh).
    const tiny = new Image(), full = new Image();
    let shown = false;
    const show = (url: string) => {
      if (state.selected !== id) return;
      camImg.src = url;
      camImg.style.visibility = 'visible';
      Object.assign(base, { id, lat, lon, H, ready: true });
      feed.classList.remove('off');
      feed.classList.add('ready');
      shown = true;
    };
    tiny.onload = () => { if (!shown) show(tiny.src); };
    full.onload = () => { base.pending = false; show(full.src); };
    full.onerror = () => { base.pending = false; if (!shown && !base.ready) feed.classList.add('off'); };
    tiny.src = mk(256);
    full.src = mk(1280);
  };
  const frame = (t: number) => {
    requestAnimationFrame(frame);
    const d = state.selected ? store.get(state.selected) : undefined;
    if (!d || d.status === 'lost' || root.hidden) return;
    const dt = Math.min(0.1, (t - lastT) / 1000 || 0.016);
    lastT = t;
    if (sm.id !== d.id) Object.assign(sm, { id: d.id, lat: d.lat, lon: d.lon, hdg: d.headingDeg, half: Math.max(120, d.altM * 1.5) });
    const k = 1 - Math.exp(-dt * 4); // làm mượt theo thời gian thực
    sm.lat += (d.lat - sm.lat) * k;
    sm.lon += (d.lon - sm.lon) * k;
    sm.half += (Math.max(120, d.altM * 1.5) - sm.half) * k;
    const dh = ((d.headingDeg - sm.hdg + 540) % 360) - 180; // đường ngắn nhất qua 0°/360°
    sm.hdg += dh * k;

    const cosLat = Math.max(0.1, Math.cos((sm.lat * Math.PI) / 180));
    if (!base.pending && (base.id !== d.id || !base.ready)) { base.ready = false; camImg.style.visibility = 'hidden'; feed.classList.remove('ready'); loadBase(d.id, d.lat, d.lon, Math.max(300, sm.half * 3)); }
    if (!base.ready || base.id !== d.id) return;

    const eastM = (sm.lon - base.lon) * M_LAT * cosLat;
    const northM = (sm.lat - base.lat) * M_LAT;
    // sắp ra rìa ảnh / zoom lệch quá nhiều → tải ảnh nền mới quanh vị trí hiện tại (ảnh cũ vẫn hiển thị tới khi ảnh mới sẵn sàng)
    if (!base.pending && (Math.hypot(eastM, northM) > base.H * 0.4 || sm.half > base.H / 2.2 || base.H > sm.half * 6)) {
      loadBase(d.id, sm.lat, sm.lon, Math.max(300, sm.half * 3));
    }

    const w = feed.clientWidth || 300;
    const ppm = w / (sm.half * 1.6); // px / mét (vùng nhìn rộng = 0.8 × cạnh cũ)
    const side = 2 * base.H * ppm;
    camImg.style.width = camImg.style.height = `${side}px`;
    camImg.style.transform = `rotate(${-sm.hdg}deg) translate(${-eastM * ppm}px, ${northM * ppm}px)`;
    camInfo.textContent = `${d.lat.toFixed(5)}, ${d.lon.toFixed(5)} · ALT ${Math.round(d.altM)}m · HDG ${Math.round(d.headingDeg)}°`;
  };
  requestAnimationFrame(frame);

  root.append(head, zone, wind, bat, alerts, feed, actions, note, liveRow);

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
    if (d.sep) modeB.textContent = 'ALTITUDE SEPARATION';
    modeB.hidden = d.status === 'lost' || d.mode === 'idle';
    const z = zoneById(d.zoneId);
    zone.textContent = z ? `◎ ${z.name} — ${z.task}` : '';
    zone.style.color = z?.color ?? '';
    const wx = windAt(d.zoneId);
    wind.textContent = `WIND ${wx.speedMs.toFixed(1)} m/s · ${Math.round(wx.dirDeg)}°${wx.gustMs > 1 ? ` · GUST ${wx.gustMs.toFixed(0)}` : ''}`;
    batBar.style.width = `${d.batteryPct}%`;
    batBar.style.background = batteryHex(d.batteryPct);
    batTxt.textContent = `${d.batteryPct.toFixed(1)}%`;
    const al = alertsOf(d);
    alerts.replaceChildren(...al.map((a) => el('div', `alert ${a.level}`, `▲ ${a.text}`)));
    feed.hidden = d.status === 'lost';
    const gnd = onGround(d);
    hold.textContent = d.mode === 'hold' ? 'RESUME' : 'HOLD';
    hold.disabled = gnd || d.mode === 'land';
    rtb.disabled = !!validate(d, { kind: 'rtb' });
    if (rtb.disabled) disarm();
    follow.classList.toggle('on', state.followed === d.id);
    follow.textContent = state.followed === d.id ? 'FOLLOWING' : 'FOLLOW';
  };
  bus.on('select', render);
  bus.on('follow', render);
  bus.on('unfollow', render);
  setInterval(render, 500);
  render();
}
