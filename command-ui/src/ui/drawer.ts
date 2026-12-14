/**
 * Bảng trượt bên trái (LỚP / CẢNH BÁO): cùng vị trí, chỉ mở một bảng mỗi lúc.
 * Nút mở tương ứng sáng (`.on`) khi bảng của nó đang mở. Sự kiện bus `drawer` (id | null).
 */
import { bus } from '../core';

interface Entry { root: HTMLElement; btn: HTMLElement | null; onOpen?: () => void }
const panels = new Map<string, Entry>();
let current: string | null = null;

export function registerDrawer(id: string, root: HTMLElement, btn: HTMLElement | null, onOpen?: () => void) {
  root.hidden = true;
  root.classList.add('lp', 'box');
  panels.set(id, { root, btn, onOpen });
  if (btn) btn.onclick = () => openDrawer(current === id ? null : id);
}

export function openDrawer(id: string | null) {
  if (id && !panels.has(id)) return;
  current = id;
  for (const [k, p] of panels) {
    const on = k === id;
    p.root.hidden = !on;
    p.btn?.classList.toggle('on', on);
    if (on) p.onOpen?.();
  }
  bus.emit('drawer', id);
}

export const drawerOpen = (id: string) => current === id;

/** Tạo phần tử bảng mới trong #hud. */
export function newDrawerRoot(): HTMLElement {
  const root = document.createElement('div');
  (document.getElementById('hud') ?? document.body).append(root);
  return root;
}
