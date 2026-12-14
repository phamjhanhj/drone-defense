/**
 * Nút "XEM TRỰC TIẾP" mở BORDER WATCH trong overlay toàn màn hình (iframe).
 *
 * Border Watch là bản dist/ tự chứa (xem ../saltline-reverse/border-watch/build.mjs):
 * index.html inline toàn bộ JS/CSS, còn manifest + model/texture/HDRI nằm ở assets/.
 * Trình tự thực tế: host làm ấm shell (index.html + manifest) lúc hover → khi click
 * hiện loading nhẹ → gắn iframe → game tự nạp asset (thanh LOADING ASSETS của riêng nó)
 * rồi mới vào TITLE. Không phải fetch lại asset ở host: làm vậy chỉ nhân đôi logic
 * và làm chậm nút bấm.
 *
 * vite.config.ts chép ../saltline-reverse/border-watch/dist → <base>border-watch/
 * ở cả dev lẫn build, nên cùng một URL dùng được cho hai chế độ.
 */
import { bus, el } from '../core';

const base = (p: string) => new URL(`${import.meta.env.BASE_URL}border-watch/${p}`, document.baseURI).href;
const INDEX_URL = base('index.html');
// `beat=INGRESS` bỏ màn [ START MISSION ], vào thẳng cảnh bay đầu. Bỏ query nếu muốn giữ màn chờ.
const GAME_URL = `${INDEX_URL}?beat=INGRESS`;
const MANIFEST_URL = base('assets/manifest.json');

interface LiveOverlay {
  root: HTMLElement;
  label: HTMLElement;
  boot: HTMLElement;
  frame: HTMLIFrameElement;
  closeBtn: HTMLButtonElement;
}

let overlay: LiveOverlay | null = null;
let warmed: Promise<void> | null = null;
let shellOk = false;

/** Tải trước phần "vỏ" (~1.1 MB): đủ để iframe hiện ngay khi bấm. Gọi lúc hover/focus. */
function warm(): Promise<void> {
  if (warmed) return warmed;
  warmed = Promise.all(
    [GAME_URL, MANIFEST_URL].map(async (url) => {
      try {
        const r = await fetch(url, { credentials: 'same-origin' });
        if (!r.ok) return false;
        await r.arrayBuffer(); // tiêu thụ body để browser lưu vào HTTP cache
        return true;
      } catch { return false; }
    }),
  ).then(([html]) => { shellOk = html; });
  return warmed;
}

function build(): LiveOverlay {
  const root = el('div', 'bw-live');
  root.hidden = true;

  const bar = el('div', 'bw-live-bar');
  const brand = el('span', 'bw-live-brand', '◉ BORDER WATCH');
  const label = el('b', 'bw-live-id');
  const hint = el('span', 'bw-live-hint', 'LUỒNG TRỰC TIẾP');
  const closeBtn = el('button', 'bw-live-close', '✕ ĐÓNG');
  closeBtn.title = 'Đóng luồng trực tiếp (Esc)';
  bar.append(brand, label, hint, closeBtn);

  const boot = el('div', 'bw-live-boot');
  boot.append(
    el('i', 'bw-live-spin'),
    el('b', '', 'ĐANG KẾT NỐI LUỒNG TRỰC TIẾP'),
    el('small', '', 'Nạp asset · vào thẳng BORDER WATCH'),
  );

  const frame = el('iframe', 'bw-live-frame');
  frame.title = 'BORDER WATCH — luồng trực tiếp';
  frame.allow = 'autoplay; fullscreen';
  frame.hidden = true;

  const stage = el('div', 'bw-live-stage');
  stage.append(boot, frame);
  root.append(bar, stage);
  document.body.append(root);

  closeBtn.onclick = close;
  return { root, label, boot, frame, closeBtn };
}

function close() {
  if (!overlay || overlay.root.hidden) return;
  overlay.root.hidden = true;
  overlay.boot.hidden = false;
  overlay.frame.onload = null;
  overlay.frame.onerror = null;
  overlay.frame.src = 'about:blank'; // giải phóng WebGL context của game
}

async function open(id: string) {
  const o = overlay ?? (overlay = build());
  o.label.textContent = id;
  o.root.hidden = false;
  o.boot.hidden = false;
  // Hiện iframe TRƯỚC khi gán src: nếu iframe vẫn ẩn, game chạy trong viewport 0×0
  // → canvas 0×0 → HUD hiện nhưng cảnh 3D đen. Class boot phủ kín nên user không thấy.
  o.frame.hidden = false;
  if (!o.frame.src || o.frame.src === 'about:blank') {
    o.frame.onload = () => { o.boot.hidden = true; };
    o.frame.onerror = () => { o.boot.replaceChildren(el('b', '', 'KHÔNG TẢI ĐƯỢC BORDER WATCH')); };
    await warm();
    if (o.root.hidden) return; // đã đóng trong lúc chờ
    if (!shellOk) {
      warmed = null; // cho thử lại lần sau (thường là dist/ chưa được build)
      o.boot.replaceChildren(
        el('b', '', 'CHƯA CÓ BẢN BORDER WATCH'),
        el('small', '', 'Chạy npm run bw:build trong command-ui, rồi thử lại.'),
      );
      return;
    }
    o.frame.src = GAME_URL;
  }
}

/** Gắn một lần lúc boot. Nút trong droneCard phát `liveview` / `liveview:warm`. */
export function mountBorderWatch() {
  bus.on('liveview:warm', () => { void warm(); });
  bus.on('liveview', (id: string | null) => { if (id) void open(id); });
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!overlay || overlay.root.hidden || e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation(); // không để Esc của app bỏ chọn drone / timeline xử lý
    close();
  }, true);
}
