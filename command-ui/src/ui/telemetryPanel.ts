/**
 * Cột trái dưới FLEET LIST: LIVE TELEMETRY (đường nhỏ + giá trị: tốc độ, độ cao, pin, RSSI) và POWER (pin, nhiệt độ, GPS)
 * của drone đang chọn. Dữ liệu lịch sử lấy từ `store.series` (REPLAY cũng đúng thời điểm đang xem). Cập nhật 1 Hz.
 */
import { bus, el, state } from '../core';
import { batteryHex } from './fmt';
import type { DroneStore } from '../sim/store';

const NS = 'http://www.w3.org/2000/svg';

/** SVG sparkline 74×22 từ danh sách giá trị; chấm cuối = giá trị hiện tại. */
export function sparkline(vals: number[]): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 74 22');
  if (vals.length < 2) return svg;
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * 70 + 2, 20 - ((v - lo) / span) * 17]);
  const line = document.createElementNS(NS, 'polyline');
  line.setAttribute('points', pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '));
  const last = pts[pts.length - 1];
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', String(last[0])); dot.setAttribute('cy', String(last[1])); dot.setAttribute('r', '2.2');
  svg.append(line, dot);
  return svg;
}

const ROWS = [
  { label: 'Airspeed', key: 'speedMs', k: 3.6, unit: 'km/h', dec: 1 },
  { label: 'Altitude', key: 'altM', k: 1, unit: 'm', dec: 0 },
  { label: 'Battery', key: 'batteryPct', k: 1, unit: '%', dec: 0 },
  { label: 'RSSI', key: 'rssiDbm', k: 1, unit: 'dBm', dec: 0 },
] as const;

export function mountTelemetry(root: HTMLElement, store: DroneStore) {
  const tel = el('section', 'box');
  const th = el('h3'); th.append(el('span', '', '◔ LIVE TELEMETRY'));
  const tbody = el('div');
  tel.append(th, tbody);

  const pow = el('section', 'box');
  const ph = el('h3'); ph.append(el('span', '', '⚡ POWER'));
  const kv = el('div', 'kv');
  const bigbat = el('div', 'bigbat');
  const bbFill = el('i'); const bbVal = el('b'); const bbLbl = el('small', '', 'BATTERY');
  bigbat.append(bbFill, bbVal, bbLbl);
  pow.append(ph, kv, bigbat);

  root.append(tel, pow);

  const render = () => {
    const d = state.selected ? store.get(state.selected) : undefined;
    pow.hidden = !d;
    if (!d) {
      tbody.replaceChildren(el('div', 'hint', 'Select a UAV in the FLEET LIST or on the map to view telemetry.'));
      return;
    }
    tbody.replaceChildren(...ROWS.map((r) => {
      const s = store.series(d.id, r.key, 5 * 60_000, 5000).map((p) => p.v * r.k);
      const row = el('div', 'trow');
      const cur = d[r.key] * r.k;
      row.append(el('span', '', r.label), sparkline(s), el('b', '', `${cur.toFixed(r.dec)} ${r.unit}`));
      return row;
    }));
    kv.replaceChildren(
      ...[
        ['Temperature', `${d.tempC.toFixed(0)} °C`],
        ['GPS', `${d.gpsSats} satellites`],
        ['Link', d.link === 'good' ? 'GOOD' : d.link === 'degraded' ? 'WEAK' : 'LOST'],
        ['Heading', `${String(Math.round(d.headingDeg) % 360).padStart(3, '0')}°`],
      ].flatMap(([k, v]) => [el('span', '', k), el('b', '', v)]),
    );
    bbFill.style.width = `${d.batteryPct}%`;
    bbFill.style.background = d.batteryPct < 30 ? batteryHex(d.batteryPct) : '';
    bbVal.textContent = `${d.batteryPct.toFixed(1)}%`;
  };
  bus.on('select', render);
  bus.on('time', render);
  setInterval(render, 1000);
  render();
}
