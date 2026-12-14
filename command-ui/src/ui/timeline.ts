/**
 * Thanh thời gian (đáy vùng bản đồ) — theo `#clockbar` của rassvet-tracker (`eovi-demo/src/ui/clockBar.ts`, `map/clock.ts`):
 * nhãn chế độ LIVE / REPLAY, phát / dừng, tốc độ, thanh kéo trên toàn bộ lịch sử telemetry đã ghi (tối đa 60 phút),
 * giờ UTC đang xem + độ lệch so với hiện tại, nút về LIVE. Phím tắt: Space = phát/dừng, ←/→ = lùi/tiến 10 s, L = LIVE.
 */
import { bus, el } from '../core';
import type { DroneStore } from '../sim/store';

const SPEEDS = [1, 4, 16, 60];

const hms = (t: number) => new Date(t).toISOString().slice(11, 19) + 'Z';
const delta = (ms: number) => {
  const s = Math.round(ms / 1000), m = Math.floor(s / 60);
  return `−${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export function mountTimeline(root: HTMLElement, store: DroneStore) {
  root.className = 'tl';
  const top = el('div', 'tl-top');
  const leg = el('span', 'leg');
  leg.append(el('i'), document.createTextNode('Fleet avg altitude (m)'));
  top.append(el('h3', '', '◔ MISSION TIMELINE'), leg);
  const chart = el('div', 'tl-chart');
  const canvas = el('canvas');
  const cursor = el('div', 'tl-cursor');
  const ctl = el('div', 'tl-ctl');
  const mode = el('span', 'mode');
  const back = el('button', 'cbtn', '⏪ 1′');
  back.title = 'Back 1 minute';
  const play = el('button', 'cbtn play');
  const speeds = el('span', 'seg');
  const speedBtns = SPEEDS.map((s) => {
    const b = el('button', 'cbtn', `${s}×`);
    b.onclick = () => { speed = s; render(); };
    speeds.append(b);
    return b;
  });
  const slider = el('input');
  slider.type = 'range'; slider.min = '0'; slider.max = '1'; slider.step = '1';
  chart.append(canvas, cursor, slider);
  const span = el('span', 'span');
  const at = el('span', 'at');
  const ago = el('span', 'ago');
  const live = el('button', 'cbtn live', 'LIVE ●');
  live.title = 'Return to real time (L)';
  ctl.append(mode, back, play, speeds, el('span', 'tspace'), span, at, ago, live);
  root.append(top, chart, ctl);

  let playing = false;
  let speed = 4;
  let dragging = false;

  const goLive = () => { playing = false; store.setTime(null); render(); };
  const seek = (t: number) => { store.setTime(t); render(); };

  back.onclick = () => seek(store.now() - 60_000);
  play.onclick = () => {
    if (store.live) { seek(store.range().end - 5 * 60_000); playing = true; } // từ LIVE: tua lại 5 phút rồi phát
    else playing = !playing;
    render();
  };
  live.onclick = goLive;
  slider.oninput = () => { dragging = true; playing = false; seek(Number(slider.value)); };
  slider.onchange = () => { dragging = false; };

  const render = () => {
    const { start, end } = store.range();
    const isLive = store.live;
    root.classList.toggle('replay', !isLive);
    document.body.classList.toggle('replay', !isLive);
    mode.textContent = isLive ? 'LIVE' : 'REPLAY';
    mode.className = `mode ${isLive ? 'is-live' : 'is-replay'}`;
    play.textContent = playing ? '❚❚' : '▶';
    play.title = isLive ? 'Rewind 5 minutes and play' : playing ? 'Pause (Space)' : 'Play (Space)';
    speedBtns.forEach((b, i) => b.classList.toggle('on', SPEEDS[i] === speed));
    slider.min = String(start);
    slider.max = String(end);
    if (!dragging) slider.value = String(store.now());
    const t = store.now();
    at.textContent = hms(t);
    ago.textContent = isLive ? '' : delta(end - t);
    span.textContent = `${Math.max(1, Math.round((end - start) / 60_000))}′`;
    span.title = 'Length of recorded history';
    live.disabled = isLive;
    // LIVE: giờ hiện tại có thể lớn hơn khung lịch sử cuối → kẹp trong [0, 100]% để con trỏ không tràn ra ngoài
    const frac = Math.min(1, Math.max(0, (t - start) / Math.max(1, end - start)));
    cursor.style.left = `calc(${frac * 100}% - ${frac * 2}px)`;
    drawChart(start, end);
  };

  // biểu đồ cột: độ cao trung bình của UAV đang bay theo thời gian (cam = đã qua mốc đang xem, xanh = chưa tới)
  let lastDraw = 0;
  const drawChart = (start: number, end: number) => {
    const nowMs = performance.now();
    if (nowMs - lastDraw < 250) return;
    lastDraw = nowMs;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const g = canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const N = Math.max(20, Math.floor(w / 9));
    const sum = new Float64Array(N), cnt = new Float64Array(N);
    const hist = store.history, dur = Math.max(1, end - start);
    for (const f of hist) {
      const b = Math.min(N - 1, Math.floor(((f.t - start) / dur) * N));
      for (const d of f.drones) if (d.status === 'airborne') { sum[b] += d.altM; cnt[b]++; }
    }
    const avg = Array.from(sum, (s, i) => (cnt[i] ? s / cnt[i] : 0));
    const max = Math.max(100, ...avg) * 1.1;
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const y = Math.round((h * i) / 4) + .5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const bw = w / N, cur = ((store.now() - start) / dur) * N;
    for (let i = 0; i < N; i++) {
      const bh = (avg[i] / max) * (h - 4);
      g.fillStyle = i <= cur ? (store.live ? '#8bd450' : '#ff6a1f') : 'rgba(139,212,80,.28)';
      g.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh);
    }
  };

  // phát lại theo thời gian thật × tốc độ; chạm tới cuối lịch sử → về LIVE
  let last = performance.now();
  const loop = () => {
    const now = performance.now();
    const dt = now - last;
    last = now;
    if (playing && !store.live) {
      const next = store.now() + dt * speed;
      if (next >= store.range().end) goLive();
      else { store.setTime(next); }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  setInterval(render, 250);

  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
    if (e.key === ' ') { e.preventDefault(); play.click(); }
    else if (e.key === 'ArrowLeft') seek(store.now() - 10_000);
    else if (e.key === 'ArrowRight' && !store.live) seek(store.now() + 10_000);
    else if (e.key === 'l' || e.key === 'L') goLive();
  });
  bus.on('time', render);
  render();
}
