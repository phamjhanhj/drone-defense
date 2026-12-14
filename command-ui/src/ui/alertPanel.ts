import { bus, el, ui } from '../core';
import { alertCenter, type AlertEvent } from '../sim/alertCenter';
import { drawerOpen, openDrawer, registerDrawer } from './drawer';
import type { DroneStore } from '../sim/store';

const LEVEL: Record<AlertEvent['level'], string> = { info: 'INFO', warn: 'CẢNH BÁO', crit: 'NGHIÊM TRỌNG' };
export function mountAlertPanel(root: HTMLElement, btn: HTMLElement, store: DroneStore) {
  root.classList.add('wide');
  const head = el('h3'); const close = el('button', 'icon-btn sm', '✕'); close.onclick = () => openDrawer(null);
  const tools = el('span', 'tools'); tools.append(close); head.append(el('span', '', 'TRUNG TÂM CẢNH BÁO'), tools);
  const filters = el('div', 'filters'); const level = el('select'); level.append(new Option('Mọi mức', ''), new Option('Nghiêm trọng', 'crit'), new Option('Cảnh báo', 'warn'), new Option('Thông tin', 'info'));
  filters.append(level);
  const list = el('div', 'alert-list'); root.append(head, filters, list);
  const render = () => {
    const events = alertCenter.list(); const pending = alertCenter.unackedCrit().length;
    btn.querySelector('b')!.textContent = String(events.filter((x) => !x.acked).length);
    btn.classList.toggle('crit', pending > 0); btn.classList.toggle('warn', events.some((x) => !x.acked && x.level === 'warn'));
    if (!drawerOpen('alerts')) return;
    const rows = events.filter((x) => (!level.value || x.level === level.value));
    list.replaceChildren(...rows.slice(0, 250).map((e) => {
      const row = el('div', `alert-row ${e.level}${e.acked ? ' acked' : ''}`);
      const msg = el('div', 'alert-msg'); msg.append(el('b', '', `${LEVEL[e.level]} · ${new Date(e.t).toLocaleTimeString('vi-VN')}`), el('small', '', `${e.droneId ? `${store.get(e.droneId)?.callsign ?? e.droneId} · ` : ''}${e.text}`));
      row.append(msg); row.onclick = () => { if (e.droneId) { openDrawer(null); ui.select(e.droneId); bus.emit('zoom', e.droneId); } };
      return row;
    }));
  };
  registerDrawer('alerts', root, btn, render);
  level.onchange = render;
  bus.on('alerts:list', render); render();
}
