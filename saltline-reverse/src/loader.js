/**
 * loader.js — nạp runtime Saltline gốc mà không copy file 1.4 MB.
 *
 * saltline/index.html là một bản build: toàn bộ three.js + game nằm trong một IIFE,
 * tên biến đã bị minify. Thay vì "đánh giá lại" 1.4 MB đó, ta fetch chính file gốc,
 * cắt phần <style> và <script>, rồi thay câu lệnh boot cuối cùng bằng một đoạn
 * "expose" chạy ngay bên trong closure. Nhờ vậy mọi hàm nội bộ (đã minify) trở thành
 * window.__SL.<tên gọi>, còn mã ta viết ở main.js vẫn sạch và dễ đọc.
 */

const SOURCE = '../saltline/index.html';
// Câu lệnh duy nhất khởi động game gốc. Thay nó = game gốc KHÔNG tự chạy.
const BOOT_CALL = 'QC().catch(i=>bM(i&&i.stack||i));';

const EXPOSE = `
window.__SL = {
  THREE: lt, V3: W, V2: Ae, Euler: In, Color: Ve,
  constants: {
    world: oi, player: Pi, sun: Mn, env: en, tuning: Mt,
    grid: { cell: Ls, x0: Ya, x1: EA, z0: ol, z1: SA, nx: qt, nz: Qs },
    flow: Yi, halfPi: ts, pi: uR
  },
  presets: Pr, qualityFor: zy, events: Dy, rng: il, stubs: dr,
  math: { clamp: Zn, lerp: bi, sat: Fo, smooth: sl, damp: kn },
  mergeGeometries: sa,

  render: Hg, mats: Gg, physics: d3, props: Yg, level: C1,
  backdrop: pv, ground: O1, input: v_, player: x_,

  // Có sẵn nhưng workspace này KHÔNG dùng (không spawn AI, không combat, không menu):
  fx: Cf, audio: c_, silentAudio: iC, combat: zv,
  weapon: dm, enemies: Em, hud: hM, menus: pM, game: mM,
  showcase: gM, fatal: bM, progress: Nr
};
`;

let pending = null;

export function loadSaltlineRuntime() {
  if (pending) return pending;
  pending = (async () => {
    const res = await fetch(SOURCE);
    if (!res.ok) throw new Error(`Could not read ${SOURCE}: HTTP ${res.status}`);
    const html = await res.text();

    const style = html.match(/<style>([\s\S]*?)<\/style>/)?.[1];
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    if (!style) throw new Error('Could not find <style> in the original bundle');
    if (!script) throw new Error('Could not find <script> in the original bundle');
    if (!script.includes(BOOT_CALL)) {
      throw new Error('Could not find the final boot statement — the original may have changed');
    }

    const styleEl = document.createElement('style');
    styleEl.dataset.source = 'saltline/ui.css';
    styleEl.textContent = style;
    document.head.appendChild(styleEl);

    const patched = script.replace(BOOT_CALL, EXPOSE);
    const scriptEl = document.createElement('script');
    scriptEl.dataset.source = 'saltline/bundle.js';
    scriptEl.textContent = patched;
    document.head.appendChild(scriptEl);

    if (!window.__SL) throw new Error('Bundle ran but did not expose window.__SL');
    return window.__SL;
  })();
  return pending;
}
