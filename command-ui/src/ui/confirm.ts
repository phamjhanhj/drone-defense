/**
 * Hộp xác nhận lệnh (modal). `hold: true` → phải GIỮ nút xác nhận 1 giây mới gửi (lệnh HẠ CÁNH KHẨN).
 * Enter = xác nhận (không áp dụng cho kiểu giữ), Esc / click nền = huỷ.
 */
import { el } from '../core';

export interface ConfirmOpts {
  title: string;
  /** các dòng mô tả hậu quả */
  lines: string[];
  okText?: string;
  danger?: boolean;
  hold?: boolean;
}

const HOLD_MS = 1000;

export function confirmCmd(o: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => {
    const back = el('div', 'modal-back');
    const box = el('div', `modal${o.danger ? ' danger' : ''}`);
    box.append(el('h4', '', o.title));
    for (const l of o.lines) box.append(el('p', '', l));
    const row = el('div', 'modal-actions');
    const cancel = el('button', 'btn', 'HUỶ');
    const ok = el('button', `btn ${o.danger ? 'danger' : 'on'}${o.hold ? ' hold' : ''}`);
    const fill = el('i');
    const label = el('span', '', o.hold ? `GIỮ ĐỂ ${o.okText ?? 'XÁC NHẬN'}` : (o.okText ?? 'XÁC NHẬN'));
    ok.append(fill, label);
    row.append(cancel, ok);
    box.append(row);
    back.append(box);
    document.body.append(back);

    let done = false;
    const close = (v: boolean) => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey, true);
      back.remove();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      // không để phím tắt khác (Esc bỏ chọn, Space, ←/→) chạy khi modal mở
      e.stopImmediatePropagation();
      if (e.key === 'Escape') close(false);
      else if (e.key === 'Enter' && !o.hold) { e.preventDefault(); close(true); }
    };
    window.addEventListener('keydown', onKey, true);
    back.onclick = (e) => { if (e.target === back) close(false); };
    cancel.onclick = () => close(false);

    if (!o.hold) {
      ok.onclick = () => close(true);
      ok.focus();
      return;
    }
    // giữ 1 giây: thanh chạy trong nút, thả sớm thì huỷ
    let t0 = 0, raf = 0;
    const stop = () => { cancelAnimationFrame(raf); t0 = 0; fill.style.width = '0'; };
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / HOLD_MS);
      fill.style.width = `${k * 100}%`;
      if (k >= 1) close(true); else raf = requestAnimationFrame(tick);
    };
    ok.onpointerdown = (e) => { e.preventDefault(); try { ok.setPointerCapture(e.pointerId); } catch { /* con trỏ giả lập */ } t0 = performance.now(); raf = requestAnimationFrame(tick); };
    ok.onpointerup = stop;
    ok.onpointercancel = stop;
    cancel.focus();
  });
}
