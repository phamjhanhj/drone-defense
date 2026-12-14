/**
 * Cột phải (kiểu mẫu Fuselab): MISSION STATUS (vòng tiến độ), FLIGHT MODE, LAUNCH & RETRIEVAL (la bàn + gió), NAVIGATION
 * (khoảng cách / hướng / ETA / tiến độ WP) cho drone đang chọn. Chỉ hiển thị trạng thái — lệnh nằm ở bảng điều khiển.
 */
import { bus, el, state } from '../core';
import { MODE_LABEL, STATUS_LABEL, type Drone } from '../data/types';
import { zoneById } from '../data/zones';
import { bearingDeg, distanceM, type LL } from '../sim/geo';
import type { DroneStore } from '../sim/store';
import { windAt } from '../sim/weather';

const NS = 'http://www.w3.org/2000/svg';
const R = 44, C = 2 * Math.PI * R;

/** Điểm đến hiện tại: WP kế tiếp / đích goto / căn cứ (khi RTB hoặc đang trên mặt đất). */
export function navTarget(d: Drone): LL | null {
  if (d.mode === 'mission' && d.missionWps?.length) return d.missionWps[(d.missionWP ?? 0) % d.missionWps.length];
  if (d.target && (d.mode === 'goto' || d.mode === 'hold')) return d.target;
  const z = zoneById(d.zoneId);
  return d.mode === 'rtb' || d.mode === 'land' ? z?.base ?? null : null;
}

const fmtKm = (m: number) => `${(m / 1000).toFixed(1)} km`;
const fmtEta = (s: number) => (Number.isFinite(s) ? [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60].map((n) => String(n).padStart(2, '0')).join(':') : '—');

function box(title: string) {
  const b = el('section', 'box');
  const h = el('h3'); h.append(el('span', '', title));
  b.append(h);
  return b;
}
const kvRows = (pairs: [string, string, string?][]) => {
  const kv = el('div', 'kv');
  for (const [k, v, cls] of pairs) kv.append(el('span', '', k), el('b', cls ?? '', v));
  return kv;
};

export function mountMissionWidgets(root: HTMLElement, store: DroneStore) {
  const wrap = el('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:10px';
  root.append(wrap);

  // --- MISSION STATUS ---
  const ms = box('◎ MISSION STATUS');
  const ringWrap = el('div', 'ring-wrap');
  const ring = el('div', 'ring');
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 104 104');
  const bg = document.createElementNS(NS, 'circle'), fg = document.createElementNS(NS, 'circle');
  for (const c of [bg, fg]) { c.setAttribute('cx', '52'); c.setAttribute('cy', '52'); c.setAttribute('r', String(R)); }
  bg.setAttribute('class', 'bg'); fg.setAttribute('class', 'fg');
  fg.setAttribute('stroke-dasharray', String(C));
  svg.append(bg, fg);
  const ringTxt = el('div'); const ringPct = el('b'); ringTxt.append(ringPct, el('small', '', 'COMPLETE'));
  ring.append(svg, ringTxt);
  const msKv = el('div');
  ringWrap.append(ring, msKv);
  ms.append(ringWrap);

  // --- FLIGHT MODE ---
  const fm = box('⚙ FLIGHT MODE');
  const fmBody = el('div');
  fm.append(fmBody);

  // --- LAUNCH & RETRIEVAL ---
  const lr = box('⇪ LAUNCH & RETRIEVAL');
  const lrWrap = el('div', 'lr-wrap');
  const lrKv = el('div');
  const compass = el('div', 'compass');
  const needle = el('div', 'needle');
  compass.append(el('span', 'n', 'N'), el('span', 'e', 'E'), el('span', 's', 'S'), el('span', 'w', 'W'), needle);
  lrWrap.append(lrKv, compass);
  lr.append(lrWrap);

  // --- NAVIGATION ---
  const nv = box('△ NAVIGATION');
  const nvBody = el('div');
  nv.append(nvBody);

  wrap.append(ms, fm, lr, nv);

  const render = () => {
    const d = state.selected ? store.get(state.selected) : undefined;
    wrap.hidden = !d;
    if (!d) return;
    const z = zoneById(d.zoneId);
    const tgt = navTarget(d);
    const dist = tgt ? distanceM(d, tgt) : null;
    const eta = dist !== null && d.speedMs > 0.5 ? dist / d.speedMs : NaN;
    const n = d.missionWps?.length ?? 0;
    const pct = n ? Math.min(100, ((d.missionWP ?? 0) / n) * 100) : null;

    // ẩn widget không có dữ liệu: không có nhiệm vụ → bỏ MISSION STATUS; không có điểm đến → bỏ NAVIGATION
    ms.hidden = pct === null;
    nv.hidden = tgt === null;

    // mission status
    ringPct.innerHTML = pct === null ? '—' : `${Math.round(pct)}<small style="font-size:11px">%</small>`;
    fg.setAttribute('stroke-dashoffset', String(C * (1 - (pct ?? 0) / 100)));
    msKv.replaceChildren(kvRows([
      ['State', STATUS_LABEL[d.status].toUpperCase()],
      ['Phase', MODE_LABEL[d.mode]],
      ['ETA', fmtEta(eta)],
      ['Distance', dist === null ? '—' : fmtKm(dist), 'big'],
    ]));

    // flight mode
    const auto = d.mode === 'patrol' || d.mode === 'mission' || d.mode === 'goto' || d.mode === 'rtb' || d.mode === 'land';
    const flying = d.status === 'airborne' || d.status === 'rtb';
    const toggle = (k: string, v: string, on: boolean) => {
      const t = el('div', 'toggle'); t.append(el('span', '', k), el('em', on ? 'on' : '', v)); return t;
    };
    const flags: [string, boolean][] = [
      ['NAV', d.mode === 'patrol' || d.mode === 'mission' || d.mode === 'goto'],
      ['ALT', flying && Math.abs(d.altM - d.cmdAltM) < Math.max(15, d.cmdAltM * 0.1)],
      ['SPD', d.speedMs > 1],
      ['HDG', flying],
      ['RTL', d.mode === 'rtb' || d.mode === 'land'],
    ];
    const modes = el('div', 'modes');
    for (const [k, on] of flags) { const c = el('div', on ? 'on' : '', k); c.prepend(el('i')); modes.append(c); }
    fmBody.replaceChildren(
      toggle('RC Override', 'INACTIVE', false),
      toggle('Control Mode', auto ? 'AUTO' : d.mode === 'hold' ? 'HOLD' : 'IDLE', auto),
      modes,
    );

    // launch & retrieval
    const wx = windAt(d.zoneId);
    lrKv.replaceChildren(kvRows([
      ['Retrieval Rig', z ? z.id : '—'],
      ['Wind Speed', `${wx.speedMs.toFixed(1)} m/s`, 'big'],
      ['Gust', `${wx.gustMs.toFixed(1)} m/s`, 'big'],
    ]));
    needle.style.transform = `rotate(${d.headingDeg}deg)`;

    // navigation
    const brg = tgt ? bearingDeg(d, tgt) : null;
    const grid = el('div', 'nav3');
    for (const [k, v] of [['Distance', dist === null ? '—' : fmtKm(dist)], ['Bearing', brg === null ? '—' : `${Math.round(brg)}°`], ['ETA', fmtEta(eta)]]) {
      const c = el('div'); c.append(el('label', '', k), el('b', '', v)); grid.append(c);
    }
    const route = el('div', 'route');
    route.append(el('label', '', 'Route progress'));
    const track = el('div', 'track');
    const fill = el('i'); fill.style.width = `${pct ?? 0}%`;
    track.append(fill);
    const labels = el('div', 'wps');
    const count = Math.min(Math.max(n, 2), 6);
    for (let i = 0; i < count; i++) {
      const frac = i / (count - 1);
      const s = el('s', pct !== null && frac * 100 <= pct ? 'done' : '');
      s.style.left = `${frac * 100}%`;
      track.append(s);
      labels.append(el('span', '', n ? `WP${Math.round(frac * (n - 1)) + 1}` : i === 0 ? 'BASE' : 'RTB'));
    }
    route.append(track, labels);
    nvBody.replaceChildren(grid, route);
  };
  bus.on('select', render);
  bus.on('time', render);
  setInterval(render, 500);
  render();
}
