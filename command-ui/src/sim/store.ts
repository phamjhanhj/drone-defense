/**
 * Store telemetry.
 *  - LIVE: bản mới nhất + bản trước của mỗi drone (bản đồ nội suy mượt giữa 2 tick) + vệt bay ngắn.
 *  - Lịch sử: mỗi tick lưu một khung (toàn đội) tối đa `HISTORY_MS` → thanh thời gian tua lại (REPLAY).
 *  - REPLAY: `list()` / `get()` / `interp()` / `trail()` / `now()` trả dữ liệu tại thời điểm đang xem (`replayT`);
 *    giả lập vẫn chạy và vẫn ghi lịch sử ở nền.
 *  - Lệnh điều khiển: `send(ids, cmd)` gửi qua `DroneSource.send`, ghi `cmdLog` (10 mục / drone); chặn khi REPLAY.
 * Sự kiện bus: `update` (mỗi tick live), `time` (đổi thời điểm xem / vào–ra replay),
 * `cmd` (CmdEntry — khi gửi và khi có kết quả).
 */
import { bus } from '../core';
import { cmdText, type Command } from '../data/commands';
import { destination } from './geo';
import { onGround, type Drone, type DroneSource, type DroneStatus } from '../data/types';
import { isScanning, sensorRadiusM } from './sensor';

/** cửa sổ vệt bay (ms) */
export const TRAIL_MS = 180_000;
/** độ dài lịch sử giữ lại (ms) */
export const HISTORY_MS = 60 * 60_000;

export interface Track {
  prev: Drone;
  cur: Drone;
  /** performance.now() lúc nhận `cur` */
  t: number;
  trail: { lat: number; lon: number; altM: number }[];
}

export interface Frame { t: number; drones: Drone[]; byId: Map<string, Drone> }

type Pt = { lat: number; lon: number; altM: number };

export type CmdState = 'pending' | 'ack' | 'rejected' | 'timeout';
export interface CmdEntry {
  seq: number;
  /** thời điểm gửi (epoch ms) */
  t: number;
  id: string;
  cmd: Command;
  text: string;
  state: CmdState;
  reason?: string;
}

export const CMD_LOG_MAX = 10;
export const REPLAY_BLOCK = 'Đang xem lại — không gửi lệnh';

/** Điểm xếp vòng quanh `c` (bán kính `r` m) cho lệnh bay tới điểm theo nhóm — 1 drone thì đúng tâm. */
export function spreadTargets(c: { lat: number; lon: number }, n: number, r = 400): { lat: number; lon: number }[] {
  if (n <= 1) return [{ lat: c.lat, lon: c.lon }];
  return Array.from({ length: n }, (_, i) => destination(c, (i * 360) / n, r));
}

export class DroneStore {
  readonly tracks = new Map<string, Track>();
  readonly history: Frame[] = [];
  /** chu kỳ cập nhật dự kiến (ms) — dùng cho nội suy LIVE */
  period = 1000;
  /** thời điểm đang xem (epoch ms) khi REPLAY; null = LIVE */
  replayT: number | null = null;
  /** tăng mỗi lần dữ liệu đang hiển thị đổi (tick live hoặc đổi khung replay) — khoá cache cho layer */
  version = 0;
  private lastFrameIdx = -1;
  /** lệnh gần nhất của mỗi drone (mới → cũ) */
  readonly cmdLog = new Map<string, CmdEntry[]>();
  private seq = 0;

  constructor(private source: DroneSource) {}

  // ---------- lệnh điều khiển ----------

  /**
   * Gửi lệnh tới một hoặc nhiều drone (song song). `goto` cho nhóm: mỗi drone một điểm trên vòng quanh đích.
   * Đang REPLAY → từ chối ngay, không gửi. Resolve khi mọi drone đã có kết quả.
   */
  send(ids: string[], cmd: Command): Promise<CmdEntry[]> {
    if (!this.live) {
      return Promise.resolve(ids.map((id) => ({
        seq: ++this.seq, t: Date.now(), id, cmd, text: cmdText(cmd), state: 'rejected' as const, reason: REPLAY_BLOCK,
      })));
    }
    const pts = cmd.kind === 'goto' && cmd.lat !== undefined && cmd.lon !== undefined && ids.length > 1
      ? spreadTargets({ lat: cmd.lat, lon: cmd.lon }, ids.length) : null;
    return Promise.all(ids.map((id, i) => {
      const c: Command = pts ? { ...cmd, ...pts[i] }
        : cmd.kind === 'mission' && cmd.wps?.length && ids.length > 1 ? { ...cmd, startWp: i % cmd.wps.length } : cmd;
      const e: CmdEntry = { seq: ++this.seq, t: Date.now(), id, cmd: c, text: cmdText(c), state: 'pending' };
      const log = this.cmdLog.get(id) ?? [];
      log.unshift(e);
      if (log.length > CMD_LOG_MAX) log.length = CMD_LOG_MAX;
      this.cmdLog.set(id, log);
      bus.emit('cmd', e);
      const done = (state: CmdState, reason?: string) => {
        e.state = state; e.reason = reason;
        bus.emit('cmd', e);
        return e;
      };
      return this.source.send(id, c).then(
        (r) => done(r.code, r.reason),
        (err) => done('rejected', String(err?.message ?? err)),
      );
    }));
  }

  /** drone có lệnh đang chờ kết quả */
  pending(id: string): boolean {
    return (this.cmdLog.get(id) ?? []).some((e) => e.state === 'pending');
  }

  start() {
    this.source.start((list) => this.ingest(list));
  }

  ingest(list: Drone[], t = performance.now(), epoch = Date.now()) {
    for (const d of list) {
      const tr = this.tracks.get(d.id);
      if (!tr) {
        this.tracks.set(d.id, { prev: d, cur: d, t, trail: [{ lat: d.lat, lon: d.lon, altM: d.altM }] });
        continue;
      }
      tr.prev = tr.cur;
      tr.cur = d;
      tr.t = t;
      const last = tr.trail[tr.trail.length - 1];
      if (!onGround(d) && (last.lat !== d.lat || last.lon !== d.lon)) {
        tr.trail.push({ lat: d.lat, lon: d.lon, altM: d.altM });
        if (tr.trail.length > TRAIL_MS / this.period) tr.trail.shift();
      }
    }
    const drones = list.map((d) => ({ ...d }));
    this.history.push({ t: epoch, drones, byId: new Map(drones.map((d) => [d.id, d])) });
    while (this.history.length && this.history[0].t < epoch - HISTORY_MS) this.history.shift();
    if (this.replayT === null) this.version++;
    else this.lastFrameIdx = -1; // chỉ số khung dịch do shift
    bus.emit('update', this.list());
  }

  // ---------- thời gian ----------

  get live() { return this.replayT === null; }
  /** thời điểm đang xem (epoch ms) */
  now() { return this.replayT ?? Date.now(); }
  range(): { start: number; end: number } {
    const end = this.history.length ? this.history[this.history.length - 1].t : Date.now();
    return { start: this.history.length ? this.history[0].t : end, end };
  }
  /** vào REPLAY tại `t` (kẹp trong lịch sử); `t` ≥ khung cuối → về LIVE */
  setTime(t: number | null) {
    const { start, end } = this.range();
    const next = t === null || t >= end ? null : Math.max(start, t);
    if (next === this.replayT) return;
    this.replayT = next;
    const idx = next === null ? -1 : this.frameIdx(next);
    if (next === null || idx !== this.lastFrameIdx) { this.lastFrameIdx = idx; this.version++; }
    bus.emit('time', next);
  }

  /** chỉ số khung cuối có t ≤ `t` (−1 nếu trước khung đầu) — tìm nhị phân */
  frameIdx(t: number): number {
    const h = this.history;
    let lo = 0, hi = h.length - 1, ans = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (h[m].t <= t) { ans = m; lo = m + 1; } else hi = m - 1;
    }
    return ans;
  }

  private frame(): Frame | undefined {
    if (this.replayT === null) return undefined;
    return this.history[Math.max(0, this.frameIdx(this.replayT))];
  }

  // ---------- truy vấn (theo thời điểm đang xem) ----------

  list(): Drone[] {
    const f = this.frame();
    return f ? f.drones : [...this.tracks.values()].map((t) => t.cur);
  }

  get(id: string): Drone | undefined {
    const f = this.frame();
    return f ? f.byId.get(id) : this.tracks.get(id)?.cur;
  }

  counts(): Record<DroneStatus, number> & { total: number } {
    const c = { airborne: 0, rtb: 0, standby: 0, landed: 0, lost: 0, total: 0 };
    for (const d of this.list()) { c[d.status]++; c.total++; }
    return c;
  }

  /** Vị trí nội suy: LIVE theo thời gian kể từ tick; REPLAY giữa 2 khung lịch sử bao quanh `replayT`. */
  interp(id: string, now = performance.now()): Pt | null {
    let a: Drone | undefined, b: Drone | undefined, k: number;
    if (this.replayT === null) {
      const tr = this.tracks.get(id);
      if (!tr) return null;
      a = tr.prev; b = tr.cur;
      k = Math.max(0, Math.min(1, (now - tr.t) / this.period));
    } else {
      const i = Math.max(0, this.frameIdx(this.replayT));
      const f0 = this.history[i], f1 = this.history[i + 1];
      a = f0?.byId.get(id);
      b = f1?.byId.get(id) ?? a;
      if (!a || !b) return a ? { lat: a.lat, lon: a.lon, altM: a.altM } : null;
      k = f1 ? Math.max(0, Math.min(1, (this.replayT - f0.t) / (f1.t - f0.t))) : 0;
    }
    let dLon = b.lon - a.lon;
    if (dLon > 180) dLon -= 360; else if (dLon < -180) dLon += 360;
    return { lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + dLon * k, altM: a.altM + (b.altM - a.altM) * k };
  }

  /** Vệt bay (cũ → mới) tới thời điểm đang xem. */
  trail(id: string): Pt[] {
    if (this.replayT === null) return this.tracks.get(id)?.trail ?? [];
    const out: Pt[] = [];
    const i1 = this.frameIdx(this.replayT);
    const i0 = Math.max(0, this.frameIdx(this.replayT - TRAIL_MS));
    for (let i = i0; i <= i1; i++) {
      const d = this.history[i].byId.get(id);
      if (d && !onGround(d)) out.push({ lat: d.lat, lon: d.lon, altM: d.altM });
    }
    return out;
  }

  /**
   * Mẫu quét cho tính độ phủ: mọi vị trí drone đang quét trong cửa sổ [now − windowMs, now], dạng phẳng
   * [lat, lon, bánKínhQuét, …] (gửi sang worker không cần copy cấu trúc).
   */
  scanSamples(windowMs: number): Float64Array {
    const t1 = this.now();
    const i1 = this.frameIdx(t1);
    const i0 = Math.max(0, this.frameIdx(t1 - windowMs));
    const out: number[] = [];
    for (let i = i0; i <= i1; i++) {
      for (const d of this.history[i].drones) {
        if (isScanning(d)) out.push(d.lat, d.lon, sensorRadiusM(d.altM));
      }
    }
    return Float64Array.from(out);
  }

  series(id: string, key: 'batteryPct' | 'altM' | 'speedMs' | 'rssiDbm', windowMs = 10 * 60_000, stepMs = 5000): { t: number; v: number }[] {
    const end = this.now(), start = end - windowMs;
    const out: { t: number; v: number }[] = [];
    let last = -Infinity;
    for (const f of this.history) {
      if (f.t < start || f.t > end || f.t - last < stepMs) continue;
      const d = f.byId.get(id); if (!d) continue;
      out.push({ t: f.t, v: d[key] }); last = f.t;
    }
    const cur = this.get(id);
    if (cur && (!out.length || out[out.length - 1].t < end)) out.push({ t: end, v: cur[key] });
    return out;
  }
}

/** Cảnh báo theo telemetry (dùng cho top bar và thẻ drone). */
export interface Alert { id: string; level: 'warn' | 'crit'; text: string }

export function alertsOf(d: Drone): Alert[] {
  const out: Alert[] = [];
  if (d.status === 'lost') out.push({ id: d.id, level: 'crit', text: 'Mất liên kết' });
  else if (!onGround(d) && d.link === 'lost') out.push({ id: d.id, level: 'crit', text: 'Ngoài vùng phủ sóng' });
  else if (!onGround(d) && d.link === 'degraded') out.push({ id: d.id, level: 'warn', text: 'Gần rìa vùng phủ sóng' });
  if (d.batteryPct < 15) out.push({ id: d.id, level: 'crit', text: `Pin ${d.batteryPct.toFixed(0)}%` });
  else if (d.batteryPct < 25 && !onGround(d)) out.push({ id: d.id, level: 'warn', text: `Pin thấp ${d.batteryPct.toFixed(0)}%` });
  if (d.gpsSats < 7) out.push({ id: d.id, level: 'warn', text: `GPS ${d.gpsSats} vệ tinh` });
  return out;
}
