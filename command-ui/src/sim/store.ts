/**
 * Store telemetry: giữ bản mới nhất + bản trước của mỗi drone (để bản đồ nội suy mượt giữa 2 tick)
 * và vệt bay ngắn. Phát `bus.emit('update', drones)` mỗi lần có dữ liệu.
 */
import { bus } from '../core';
import type { Drone, DroneSource, DroneStatus } from '../data/types';

/** số mẫu vệt bay (1 mẫu/s → ~3 phút) */
const TRAIL_LEN = 180;

export interface Track {
  prev: Drone;
  cur: Drone;
  /** performance.now() lúc nhận `cur` */
  t: number;
  trail: { lat: number; lon: number; altM: number }[];
}

export class DroneStore {
  readonly tracks = new Map<string, Track>();
  /** chu kỳ cập nhật dự kiến (ms) — dùng cho nội suy */
  period = 1000;

  constructor(private source: DroneSource) {}

  start() {
    this.source.start((list) => this.ingest(list));
  }

  ingest(list: Drone[], t = performance.now()) {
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
      if (d.status !== 'standby' && (last.lat !== d.lat || last.lon !== d.lon)) {
        tr.trail.push({ lat: d.lat, lon: d.lon, altM: d.altM });
        if (tr.trail.length > TRAIL_LEN) tr.trail.shift();
      }
    }
    bus.emit('update', this.list());
  }

  list(): Drone[] {
    return [...this.tracks.values()].map((t) => t.cur);
  }

  get(id: string): Drone | undefined {
    return this.tracks.get(id)?.cur;
  }

  counts(): Record<DroneStatus, number> & { total: number } {
    const c = { airborne: 0, rtb: 0, standby: 0, lost: 0, total: 0 };
    for (const d of this.list()) { c[d.status]++; c.total++; }
    return c;
  }

  /** Vị trí nội suy tuyến tính giữa prev và cur theo thời gian kể từ tick (lat/lon/alt). */
  interp(id: string, now = performance.now()): { lat: number; lon: number; altM: number } | null {
    const tr = this.tracks.get(id);
    if (!tr) return null;
    const k = Math.max(0, Math.min(1, (now - tr.t) / this.period));
    const a = tr.prev, b = tr.cur;
    let dLon = b.lon - a.lon;
    if (dLon > 180) dLon -= 360; else if (dLon < -180) dLon += 360;
    return { lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + dLon * k, altM: a.altM + (b.altM - a.altM) * k };
  }
}

/** Cảnh báo theo telemetry (dùng cho top bar và thẻ drone). */
export interface Alert { id: string; level: 'warn' | 'crit'; text: string }

export function alertsOf(d: Drone): Alert[] {
  const out: Alert[] = [];
  if (d.status === 'lost') out.push({ id: d.id, level: 'crit', text: 'Mất liên kết' });
  else if (d.link === 'degraded') out.push({ id: d.id, level: 'warn', text: 'Tín hiệu yếu' });
  if (d.batteryPct < 15) out.push({ id: d.id, level: 'crit', text: `Pin ${d.batteryPct.toFixed(0)}%` });
  else if (d.batteryPct < 25 && d.status !== 'standby') out.push({ id: d.id, level: 'warn', text: `Pin thấp ${d.batteryPct.toFixed(0)}%` });
  if (d.gpsSats < 7) out.push({ id: d.id, level: 'warn', text: `GPS ${d.gpsSats} vệ tinh` });
  return out;
}
