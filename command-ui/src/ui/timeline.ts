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
  const mode = el('span', 'mode');
  const back = el('button', 'cbtn', '⏪ 1′');
  back.title = 'Lùi 1 phút';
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
  const span = el('span', 'span');
  const at = el('span', 'at');
  const ago = el('span', 'ago');
  const live = el('button', 'cbtn live', 'LIVE ●');
  live.title = 'Về thời gian thực (L)';
  root.append(mode, back, play, speeds, span, slider, at, ago, live);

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
    play.title = isLive ? 'Tua lại 5 phút và phát' : playing ? 'Dừng (Space)' : 'Phát (Space)';
    speedBtns.forEach((b, i) => b.classList.toggle('on', SPEEDS[i] === speed));
    slider.min = String(start);
    slider.max = String(end);
    if (!dragging) slider.value = String(store.now());
    const t = store.now();
    at.textContent = hms(t);
    ago.textContent = isLive ? '' : delta(end - t);
    span.textContent = `${Math.max(1, Math.round((end - start) / 60_000))}′`;
    span.title = 'Độ dài lịch sử đã ghi';
    live.disabled = isLive;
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
