/**
 * Bảng lệnh điều khiển — dùng chung cho thẻ drone (1 drone) và thẻ nhóm (nhiều drone).
 * Nút không hợp với trạng thái hiện tại bị mờ (tooltip = lý do từ `validate`); lệnh nguy hiểm qua hộp xác nhận
 * (HẠ CÁNH KHẨN phải giữ 1 giây). REPLAY → khoá cả bảng.
 * Dưới bảng: thẻ đơn = 4 lệnh gần nhất của drone; thẻ nhóm = kết quả gộp của lần gửi gần nhất.
 */
import { bus, el, state } from '../core';
import { altLimits, CMD_LABEL, validate, type Command, type CommandKind } from '../data/commands';
import type { Drone } from '../data/types';
import { ZONES, zoneById } from '../data/zones';
import { pickPoint } from '../map/pickPoint';
import { distanceM } from '../sim/geo';
import type { CmdEntry, CmdState, DroneStore } from '../sim/store';
import { confirmCmd } from './confirm';
import { fmtUtc } from './fmt';

const STATE_TXT: Record<CmdState, string> = {
  pending: 'ĐANG GỬI…',
  ack: 'ĐÃ NHẬN',
  rejected: 'TỪ CHỐI',
  timeout: 'HẾT THỜI GIAN',
};

const BTN: { kind: CommandKind; text: string; cls?: string }[] = [
  { kind: 'rtb', text: 'QUAY VỀ (RTB)' },
  { kind: 'hold', text: 'GIỮ VỊ TRÍ' },
  { kind: 'resume', text: 'TIẾP TỤC TUẦN TRA' },
  { kind: 'goto', text: 'BAY TỚI ĐIỂM…' },
  { kind: 'launch', text: 'CẤT CÁNH' },
  { kind: 'land', text: 'HẠ CÁNH KHẨN', cls: 'danger' },
];

const km = (m: number) => `${(m / 1000).toFixed(1)} km`;
const baseDist = (d: Drone) => { const z = zoneById(d.zoneId); return z ? distanceM(d, z.base) : 0; };

export function mountCommandPanel(root: HTMLElement, store: DroneStore, getIds: () => string[], mode: 'single' | 'group') {
  root.className = 'cmd';
  const head = el('div', 'cmd-head');
  head.append(el('label', '', mode === 'group' ? 'LỆNH NHÓM' : 'ĐIỀU KHIỂN'));
  const lock = el('div', 'cmd-lock', 'ĐANG XEM LẠI — KHÔNG GỬI LỆNH');
  const lostNote = el('div', 'cmd-lost', 'Drone mất liên lạc — lệnh không tới được drone, đang chờ failsafe (tự RTB khi kết nối lại)');

  const grid = el('div', 'cmd-grid');
  const btns = new Map<CommandKind, HTMLButtonElement>();
  for (const b of BTN) {
    const x = el('button', `btn cmd-btn${b.cls ? ' ' + b.cls : ''}`, b.text);
    x.onclick = () => void run(b.kind);
    btns.set(b.kind, x);
    grid.append(x);
  }

  const altRow = el('div', 'cmd-row');
  const altIn = el('input');
  altIn.type = 'number'; altIn.step = '10';
  const altBtn = el('button', 'btn sm', 'ĐẶT');
  const altHint = el('small');
  altRow.append(el('label', '', 'ĐỘ CAO (m)'), altIn, altBtn, altHint);
  altBtn.onclick = () => void run('alt');
  altIn.onkeydown = (e) => { if (e.key === 'Enter') void run('alt'); e.stopPropagation(); };

  const zRow = el('div', 'cmd-row');
  const zSel = el('select');
  zSel.append(...ZONES.map((z) => new Option(`${z.id} · ${z.name}`, z.id)));
  const zBtn = el('button', 'btn sm', 'CHUYỂN');
  zRow.append(el('label', '', 'KHU VỰC'), zSel, zBtn);
  zBtn.onclick = () => void run('reassign');

  const log = el('div', 'cmd-log');
  root.append(head, lock, lostNote, grid, altRow, zRow, log);

  let lastBatch: CmdEntry[] = [];
  let shownFor = '';

  const drones = () => getIds().map((id) => store.get(id)).filter((d): d is Drone => !!d);
  const cmdFor = (kind: CommandKind): Command => {
    if (kind === 'alt') return { kind, altM: Number(altIn.value) };
    if (kind === 'reassign') return { kind, zoneId: zSel.value };
    if (kind === 'goto') return { kind, lat: 0, lon: 0 };
    return { kind };
  };
  /** lý do không gửi được cho cả danh sách (null = có ít nhất 1 drone nhận được) */
  const blocked = (kind: CommandKind): string | null => {
    if (!store.live) return 'Đang xem lại — không gửi lệnh';
    const ds = drones();
    if (!ds.length) return 'Chưa chọn drone';
    let first: string | null = null;
    for (const d of ds) {
      const why = validate(d, cmdFor(kind));
      if (!why) return null;
      first ??= ds.length > 1 ? `${d.callsign}: ${why}` : why;
    }
    return first;
  };

  const names = (ds: Drone[]) => (ds.length <= 4 ? ds.map((d) => d.callsign).join(', ') : `${ds.slice(0, 3).map((d) => d.callsign).join(', ')} và ${ds.length - 3} drone khác`);

  async function run(kind: CommandKind) {
    if (blocked(kind)) return;
    const ds = drones();
    const ids = ds.map((d) => d.id);
    const who = names(ds);
    const group = ds.length > 1;
    let cmd = cmdFor(kind);

    if (kind === 'goto') {
      const p = await pickPoint(ids);
      if (!p) return;
      cmd = { kind, lat: p.lat, lon: p.lon };
      const out = ds.filter((d) => { const z = zoneById(d.zoneId); return z && distanceM(p, z.base) > z.radioRangeM; });
      if (group || out.length) {
        const lines = [`${who} bay tới ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)} rồi giữ vị trí tại đó${group ? ' (xếp vòng ~400 m quanh điểm)' : ''}.`];
        if (out.length) lines.push(`⚠ Điểm nằm NGOÀI vùng phủ sóng của căn cứ (${names(out)}) — có thể mất liên kết.`);
        if (!(await confirmCmd({ title: CMD_LABEL.goto, lines, okText: 'GỬI LỆNH', danger: out.length > 0 }))) return;
      }
    } else if (kind === 'land') {
      const lines = group
        ? [`${ds.length} drone (${who}) sẽ hạ cánh tại chỗ.`]
        : [`${who} sẽ hạ cánh tại chỗ, cách căn cứ ${km(baseDist(ds[0]))}.`];
      lines.push('Drone ở lại thực địa (không sạc) tới khi có lệnh CẤT CÁNH.');
      if (!(await confirmCmd({ title: CMD_LABEL.land, lines, okText: 'HẠ CÁNH', danger: true, hold: true }))) return;
    } else if (kind === 'reassign') {
      const z = zoneById(cmd.zoneId!)!;
      if (!(await confirmCmd({
        title: CMD_LABEL.reassign,
        lines: [`${who} chuyển sang ${z.id} · ${z.name} — ${z.task}.`, `Căn cứ mới: phạm vi sóng ${Math.round(z.radioRangeM / 1000)} km; drone bỏ nhiệm vụ hiện tại.`],
        okText: 'CHUYỂN',
      }))) return;
    } else if (kind === 'rtb' && (group || ds[0].batteryPct > 50)) {
      const lines = group
        ? [`${ds.length} drone (${who}) bỏ nhiệm vụ và quay về căn cứ.`]
        : [`${who} còn ${ds[0].batteryPct.toFixed(0)}% pin, cách căn cứ ${km(baseDist(ds[0]))}.`, 'Bỏ nhiệm vụ hiện tại và quay về?'];
      if (!(await confirmCmd({ title: CMD_LABEL.rtb, lines, okText: 'QUAY VỀ' }))) return;
    } else if (group) {
      const extra = kind === 'alt' ? ` → ${cmd.altM} m` : '';
      if (!(await confirmCmd({ title: `${CMD_LABEL[kind]}${extra}`, lines: [`Gửi cho ${ds.length} drone: ${who}.`], okText: 'GỬI LỆNH' }))) return;
    }

    lastBatch = [];
    const p = store.send(ids, cmd);
    render();
    lastBatch = await p;
    render();
  }

  const renderLog = () => {
    const ds = drones();
    if (mode === 'single') {
      const d = ds[0];
      const items = d ? (store.cmdLog.get(d.id) ?? []).slice(0, 4) : [];
      log.replaceChildren(...items.map((e) => {
        const r = el('div', `cl ${e.state}`);
        r.append(el('time', '', fmtUtc(new Date(e.t)).slice(0, 8)), el('span', '', e.text), el('b', '', e.state === 'rejected' && e.reason ? `${STATE_TXT[e.state]}: ${e.reason}` : STATE_TXT[e.state]));
        if (e.reason) r.title = e.reason;
        return r;
      }));
      return;
    }
    // nhóm: kết quả gộp của lần gửi gần nhất (lấy từ log của từng drone cho tới khi gửi xong)
    const batch = lastBatch.length ? lastBatch : (() => {
      const latest = ds.map((d) => store.cmdLog.get(d.id)?.[0]).filter((e): e is CmdEntry => !!e);
      const maxT = Math.max(0, ...latest.map((e) => e.t));
      return latest.filter((e) => maxT - e.t < 2000);
    })();
    if (!batch.length) { log.replaceChildren(); return; }
    const n = (s: CmdState) => batch.filter((e) => e.state === s);
    const cs = (es: CmdEntry[]) => es.map((e) => store.get(e.id)?.callsign ?? e.id).join(', ');
    const parts: HTMLElement[] = [];
    const head = el('div', 'cl-sum');
    head.append(el('span', '', batch[0].text));
    parts.push(head);
    if (n('pending').length) parts.push(el('div', 'cl pending', `${STATE_TXT.pending} ${batch.length - n('pending').length}/${batch.length}`));
    if (n('ack').length) parts.push(el('div', 'cl ack', `${n('ack').length}/${batch.length} ${STATE_TXT.ack}`));
    if (n('rejected').length) parts.push(el('div', 'cl rejected', `${n('rejected').length} ${STATE_TXT.rejected} (${n('rejected').map((e) => `${store.get(e.id)?.callsign ?? e.id}: ${e.reason ?? ''}`).join('; ')})`));
    if (n('timeout').length) parts.push(el('div', 'cl timeout', `${n('timeout').length} ${STATE_TXT.timeout} (${cs(n('timeout'))})`));
    log.replaceChildren(...parts);
  };

  const render = () => {
    const ds = drones();
    root.hidden = !ds.length;
    if (!ds.length) return;
    const live = store.live;
    root.classList.toggle('locked', !live);
    lock.hidden = live;
    lostNote.hidden = !(mode === 'single' && ds[0].status === 'lost');
    for (const [kind, b] of btns) {
      const why = blocked(kind);
      b.disabled = !!why;
      b.title = why ?? (kind === 'land' ? 'Giữ nút xác nhận 1 giây để gửi' : '');
    }
    // độ cao: điền độ cao đang lệnh khi đổi drone; giới hạn theo loại máy (nhóm: giao các giới hạn)
    const key = ds.map((d) => d.id).join(',');
    const lo = Math.max(...ds.map((d) => altLimits(d.type)[0])), hi = Math.min(...ds.map((d) => altLimits(d.type)[1]));
    if (shownFor !== key) {
      shownFor = key;
      lastBatch = [];
      altIn.value = String(Math.round(ds[0].cmdAltM / 10) * 10);
      const other = ZONES.find((z) => z.id !== ds[0].zoneId);
      if (other) zSel.value = other.id;
    }
    altIn.min = String(lo); altIn.max = String(hi);
    altHint.textContent = lo <= hi ? `${lo}–${hi}` : 'loại máy khác nhau';
    const altWhy = blocked('alt');
    altBtn.disabled = !!altWhy; altBtn.title = altWhy ?? '';
    altIn.disabled = !live;
    const zWhy = blocked('reassign');
    zBtn.disabled = !!zWhy; zBtn.title = zWhy ?? '';
    zSel.disabled = !live;
    renderLog();
  };

  altIn.oninput = render;
  zSel.onchange = render;
  bus.on('cmd', render);
  bus.on('select', render);
  bus.on('group', render);
  bus.on('time', render);
  setInterval(() => { if (!root.hidden && !state.picking) render(); }, 500);
  render();
  return { render };
}
