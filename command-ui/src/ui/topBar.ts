/**
 * Thanh trạng thái trên bản đồ: tổng drone đang bay, số theo trạng thái (bấm để lọc — cũng là chú giải màu),
 * số khu vực giám sát, cảnh báo, đồng hồ UTC.
 */
import { bus, el, state, ui } from '../core';
import { STATUS_HEX, STATUS_LABEL, type DroneStatus } from '../data/types';
import { ZONES } from '../data/zones';
import { alertsOf, type DroneStore } from '../sim/store';
import { fmtUtc } from './fmt';

const ORDER: DroneStatus[] = ['airborne', 'rtb', 'standby', 'landed', 'lost'];

export function mountTopBar(root: HTMLElement, store: DroneStore, nav: { home: () => void; theater: () => void }) {
  root.innerHTML = '';
  const brand = el('div', 'brand');
  brand.append(el('b', '', 'SWARM'), el('span', '', 'COMMAND'));
  root.append(brand);

  // Ô lớn = số drone đang bay (cũng là nút lọc trạng thái `airborne`).
  const hero = el('button', 'tile st hero');
  const heroN = el('b', '', '0');
  const heroSub = el('small', '', '/ 0');
  hero.append(el('label', '', 'UAV ĐANG BAY'), heroN, heroSub);
  hero.title = `Lọc: ${STATUS_LABEL.airborne}`;
  hero.onclick = () => ui.status(state.statusFilter === 'airborne' ? null : 'airborne');
  root.append(hero);

  const tiles = new Map<DroneStatus, HTMLElement>([['airborne', hero]]);
  for (const s of ORDER.filter((x) => x !== 'airborne')) {
    const t = el('button', 'tile st');
    t.style.setProperty('--c', STATUS_HEX[s]);
    t.title = `Lọc: ${STATUS_LABEL[s]}`;
    t.append(el('label', '', STATUS_LABEL[s]), el('b', '', '0'));
    t.onclick = () => ui.status(state.statusFilter === s ? null : s);
    tiles.set(s, t);
    root.append(t);
  }

  const zt = el('button', 'tile');
  const ztN = el('b', '', String(ZONES.length));
  zt.append(el('label', '', 'KHU VỰC GIÁM SÁT'), ztN);
  zt.title = 'Toàn cảnh Ukraine';
  zt.onclick = () => { ui.zone(null); ui.follow(null); nav.theater(); };
  root.append(zt);

  const al = el('button', 'tile alerts');
  const alN = el('b', '', '0');
  const alTxt = el('small', '', '');
  al.append(el('label', '', 'CẢNH BÁO'), alN, alTxt);
  root.append(al);

  const clock = el('div', 'clock');
  root.append(clock);

  const views = el('div', 'views');
  const ua = el('button', 'icon-btn wide', 'UA');
  ua.title = 'Toàn cảnh Ukraine';
  ua.onclick = zt.onclick;
  const home = el('button', 'icon-btn', '◍');
  home.title = 'Toàn cảnh địa cầu';
  home.onclick = () => { ui.zone(null); ui.follow(null); nav.home(); };
  const layersBtn = el('button', 'icon-btn wide', 'LỚP');
  layersBtn.title = 'Lớp bản đồ, nền, địa hình';
  views.append(ua, home, layersBtn);
  root.append(views);

  let firstAlert: string | null = null;
  al.onclick = () => { if (firstAlert) { ui.select(firstAlert); bus.emit('zoom', firstAlert); } };

  const render = () => {
    const c = store.counts();
    heroN.textContent = String(c.airborne);
    heroSub.textContent = `/ ${c.total} UAV`;
    for (const s of ORDER) {
      const t = tiles.get(s)!;
      t.querySelector('b')!.textContent = String(c[s]);
      t.classList.toggle('on', state.statusFilter === s);
    }
    const active = new Set(store.list().filter((d) => d.status === 'airborne').map((d) => d.zoneId));
    ztN.textContent = `${active.size}/${ZONES.length}`;
    const alerts = store.list().flatMap(alertsOf).sort((a, b) => (a.level === b.level ? 0 : a.level === 'crit' ? -1 : 1));
    alN.textContent = String(alerts.length);
    al.classList.toggle('crit', alerts.some((a) => a.level === 'crit'));
    firstAlert = alerts[0]?.id ?? null;
    alTxt.textContent = alerts[0] ? `${store.get(alerts[0].id)?.callsign} · ${alerts[0].text}` : 'không có';
    clockTick();
  };
  // REPLAY: đồng hồ hiện thời điểm đang xem
  const clockTick = () => {
    clock.textContent = `${store.live ? 'UTC' : 'REPLAY'} ${fmtUtc(new Date(store.now()))}`;
    clock.classList.toggle('replay', !store.live);
  };
  let tTimer: ReturnType<typeof setTimeout> | null = null;
  bus.on('update', render);
  bus.on('filter', render);
  bus.on('time', () => { tTimer ??= setTimeout(() => { tTimer = null; render(); }, 200); });
  setInterval(clockTick, 500);
  render();
  return { layersBtn };
}
