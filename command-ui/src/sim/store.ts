/**
 * Store telemetry.
 *  - LIVE: latest + previous sample of each drone (the map interpolates smoothly between 2 ticks) + short trail.
 *  - History: each tick stores a frame (whole fleet), up to `HISTORY_MS` → timeline scrubber (REPLAY).
 *  - REPLAY: `list()` / `get()` / `interp()` / `trail()` / `now()` return data at the viewed time (`replayT`);
 *    the simulation keeps running and recording history in the background.
 *  - Commands: `send(ids, cmd)` goes through `DroneSource.send`, logged in `cmdLog` (10 entries / drone); blocked during REPLAY.
 * Bus events: `update` (every live tick), `time` (viewed time changed / enter–exit replay),
 * `cmd` (CmdEntry — when sent and when the result arrives).
 */
import { bus } from '../core';
import { cmdText, type Command } from '../data/commands';
import { destination } from './geo';
import { onGround, type Drone, type DroneSource, type DroneStatus } from '../data/types';
import { isScanning, sensorRadiusM } from './sensor';

/** trail window (ms) */
export const TRAIL_MS = 180_000;
/** history length retained (ms) */
export const HISTORY_MS = 60 * 60_000;

export interface Track {
  prev: Drone;
  cur: Drone;
  /** performance.now() when `cur` was received */
  t: number;
  trail: { lat: number; lon: number; altM: number }[];
}

export interface Frame { t: number; drones: Drone[]; byId: Map<string, Drone> }

type Pt = { lat: number; lon: number; altM: number };

export type CmdState = 'pending' | 'ack' | 'rejected' | 'timeout';
export interface CmdEntry {
  seq: number;
  /** time sent (epoch ms) */
  t: number;
  id: string;
  cmd: Command;
  text: string;
  state: CmdState;
  reason?: string;
}

export const CMD_LOG_MAX = 10;
export const REPLAY_BLOCK = 'Replay mode — commands disabled';

/** Points arranged in a ring around `c` (radius `r` m) for group fly-to commands — a single drone gets the exact centre. */
export function spreadTargets(c: { lat: number; lon: number }, n: number, r = 400): { lat: number; lon: number }[] {
  if (n <= 1) return [{ lat: c.lat, lon: c.lon }];
  return Array.from({ length: n }, (_, i) => destination(c, (i * 360) / n, r));
}

export class DroneStore {
  readonly tracks = new Map<string, Track>();
  readonly history: Frame[] = [];
  /** expected update period (ms) — used for LIVE interpolation */
  period = 1000;
  /** viewed time (epoch ms) during REPLAY; null = LIVE */
  replayT: number | null = null;
  /** increments whenever the displayed data changes (live tick or replay frame change) — cache key for layers */
  version = 0;
  private lastFrameIdx = -1;
  /** latest commands of each drone (newest → oldest) */
  readonly cmdLog = new Map<string, CmdEntry[]>();
  private seq = 0;

  constructor(private source: DroneSource) {}

  // ---------- commands ----------

  /**
   * Send a command to one or more drones (in parallel). Group `goto`: each drone gets a point on a ring around the target.
   * During REPLAY → rejected immediately, nothing sent. Resolves when every drone has a result.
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

  /** drone has a command awaiting a result */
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
    else this.lastFrameIdx = -1; // frame index shifted by shift
    bus.emit('update', this.list());
  }

  // ---------- time ----------

  get live() { return this.replayT === null; }
  /** viewed time (epoch ms) */
  now() { return this.replayT ?? Date.now(); }
  range(): { start: number; end: number } {
    const end = this.history.length ? this.history[this.history.length - 1].t : Date.now();
    return { start: this.history.length ? this.history[0].t : end, end };
  }
  /** enter REPLAY at `t` (clamped to history); `t` ≥ last frame → back to LIVE */
  setTime(t: number | null) {
    const { start, end } = this.range();
    const next = t === null || t >= end ? null : Math.max(start, t);
    if (next === this.replayT) return;
    this.replayT = next;
    const idx = next === null ? -1 : this.frameIdx(next);
    if (next === null || idx !== this.lastFrameIdx) { this.lastFrameIdx = idx; this.version++; }
    bus.emit('time', next);
  }

  /** index of the last frame with t ≤ `t` (−1 if before the first frame) — binary search */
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

  // ---------- queries (at the viewed time) ----------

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

  /** Interpolated position: LIVE by time since the tick; REPLAY between the 2 history frames surrounding `replayT`. */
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

  /** Trail (old → new) up to the viewed time. */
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
   * Scan samples for coverage computation: every drone position scanning within [now − windowMs, now], as a flat array
   * [lat, lon, scanRadius, …] (can be sent to a worker without structured copying).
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

/** Telemetry-based alerts (used by the top bar and drone card). */
export interface Alert { id: string; level: 'warn' | 'crit'; text: string }

export function alertsOf(d: Drone): Alert[] {
  const out: Alert[] = [];
  if (d.status === 'lost') out.push({ id: d.id, level: 'crit', text: 'Link lost' });
  else if (!onGround(d) && d.link === 'lost') out.push({ id: d.id, level: 'crit', text: 'Out of coverage' });
  else if (!onGround(d) && d.link === 'degraded') out.push({ id: d.id, level: 'warn', text: 'Near coverage edge' });
  if (d.batteryPct < 15) out.push({ id: d.id, level: 'crit', text: `Battery ${d.batteryPct.toFixed(0)}%` });
  else if (d.batteryPct < 25 && !onGround(d)) out.push({ id: d.id, level: 'warn', text: `Battery low ${d.batteryPct.toFixed(0)}%` });
  if (d.gpsSats < 7) out.push({ id: d.id, level: 'warn', text: `GPS ${d.gpsSats} satellites` });
  return out;
}
