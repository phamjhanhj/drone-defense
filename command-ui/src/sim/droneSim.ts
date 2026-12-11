/**
 * Giả lập telemetry drone trong trình duyệt (không backend).
 * Mỗi drone tuần tra theo vòng waypoint trong khu vực của nó:
 *  airborne → (pin < RTB_PCT) → rtb: bay về căn cứ → standby: sạc → (pin ≥ 95 %) → airborne.
 *  Ngẫu nhiên mất liên lạc (lost) một lúc: vị trí đứng yên, lastSeen không đổi, rồi tự hồi phục.
 * `stepDrone` là hàm thuần (nhận rng) để test được.
 */
import type { Drone, DroneSource, LinkQuality, Zone } from '../data/types';
import { ZONES, zoneById } from '../data/zones';
import { angleDiff, bearingDeg, destination, distanceM, rng as makeRng, type LL } from './geo';

export const SIM = {
  /** pin tiêu hao khi bay (%/s) — nhanh hơn thực tế để demo thấy chu kỳ */
  drainPerSec: 0.05,
  chargePerSec: 0.6,
  rtbPct: 20,
  resumePct: 95,
  /** tốc độ quay tối đa (độ/s) */
  turnRate: 12,
  /** xác suất mất liên lạc mỗi giây khi đang bay */
  lostProb: 0.0015,
  lostSec: [20, 60] as [number, number],
  reachM: 400,
};

const TYPES = [
  { type: 'Quadcopter X8', speed: 16, alt: 120 },
  { type: 'VTOL Fixed-wing', speed: 28, alt: 450 },
  { type: 'Fixed-wing MALE', speed: 45, alt: 2200 },
];

/** Trạng thái nội bộ (không lộ ra UI). */
export interface SimDrone {
  d: Drone;
  cruise: number;
  cruiseAlt: number;
  /** waypoint tuần tra quanh tâm zone */
  wps: LL[];
  wp: number;
  /** giây còn lại của lần mất liên lạc */
  lostLeft: number;
}

function patrol(z: Zone, r: () => number): LL[] {
  const n = 5 + Math.floor(r() * 3), rot = r() * 360, k = 0.35 + r() * 0.5;
  return Array.from({ length: n }, (_, i) => destination(z.center, rot + (i * 360) / n, z.radiusM * k * (0.8 + r() * 0.4)));
}

export function linkOf(rssi: number): LinkQuality {
  return rssi > -85 ? 'good' : rssi > -100 ? 'degraded' : 'lost';
}

/** Tạo `n` drone chia đều cho các zone. */
export function createFleet(n: number, seed = 7, zones: Zone[] = ZONES, now = Date.now()): SimDrone[] {
  const r = makeRng(seed);
  const out: SimDrone[] = [];
  for (let i = 0; i < n; i++) {
    const z = zones[i % zones.length];
    const t = TYPES[Math.floor(r() * TYPES.length)];
    const wps = patrol(z, r);
    const start = destination(z.center, r() * 360, z.radiusM * r() * 0.6);
    const d: Drone = {
      id: `D${String(i + 1).padStart(2, '0')}`,
      callsign: `${['FALCON', 'RAVEN', 'HAWK', 'OWL', 'KITE', 'SWIFT'][i % 6]}-${Math.floor(i / 6) + 1}`,
      type: t.type,
      status: 'airborne',
      lat: start.lat, lon: start.lon,
      altM: t.alt * (0.9 + r() * 0.2),
      speedMs: t.speed,
      headingDeg: r() * 360,
      batteryPct: 35 + r() * 60,
      rssiDbm: -70,
      gpsSats: 10 + Math.floor(r() * 8),
      link: 'good',
      missionId: `M-${z.id}-${String(100 + i)}`,
      zoneId: z.id,
      tempC: 30 + r() * 10,
      lastSeen: now,
    };
    out.push({ d, cruise: t.speed, cruiseAlt: d.altM, wps, wp: Math.floor(r() * wps.length), lostLeft: 0 });
  }
  // Demo: có sẵn mỗi trạng thái ít nhất một drone.
  if (out.length >= 4) {
    out[1].d.batteryPct = SIM.rtbPct - 1; // sẽ RTB ngay tick đầu
    out[2].d.status = 'standby'; out[2].d.batteryPct = 60;
    const zb = zoneById(out[2].d.zoneId)!.base; out[2].d.lat = zb.lat; out[2].d.lon = zb.lon;
    out[3].lostLeft = 45; out[3].d.status = 'lost';
  }
  return out;
}

/** Bay một bước về phía `to`, quay tối đa `turnRate`·dt; trả khoảng cách còn lại tới đích. */
function fly(s: SimDrone, to: LL, dt: number): number {
  const d = s.d;
  const want = bearingDeg(d, to);
  const diff = angleDiff(d.headingDeg, want);
  const maxTurn = SIM.turnRate * dt;
  d.headingDeg = (d.headingDeg + Math.max(-maxTurn, Math.min(maxTurn, diff)) + 360) % 360;
  const p = destination(d, d.headingDeg, d.speedMs * dt);
  d.lat = p.lat; d.lon = p.lon;
  return distanceM(d, to);
}

export function stepDrone(s: SimDrone, dt: number, r: () => number, now: number): void {
  const d = s.d;
  const z = zoneById(d.zoneId)!;

  if (d.status === 'lost') {
    // không nhận telemetry: giữ nguyên vị trí cuối, lastSeen không đổi
    s.lostLeft -= dt;
    if (s.lostLeft <= 0) { d.status = 'airborne'; d.lastSeen = now; }
    return;
  }

  if (d.status === 'airborne') {
    d.batteryPct = Math.max(0, d.batteryPct - SIM.drainPerSec * dt);
    d.speedMs = s.cruise * (0.95 + r() * 0.1);
    d.altM += (s.cruiseAlt - d.altM) * 0.1 * dt + (r() - 0.5) * 2;
    if (fly(s, s.wps[s.wp], dt) < SIM.reachM + d.speedMs * dt) s.wp = (s.wp + 1) % s.wps.length;
    if (d.batteryPct < SIM.rtbPct) d.status = 'rtb';
    else if (r() < SIM.lostProb * dt) {
      d.status = 'lost';
      s.lostLeft = SIM.lostSec[0] + r() * (SIM.lostSec[1] - SIM.lostSec[0]);
      d.rssiDbm = -115; d.link = 'lost';
      return;
    }
  } else if (d.status === 'rtb') {
    d.batteryPct = Math.max(0, d.batteryPct - SIM.drainPerSec * dt);
    d.speedMs = s.cruise * 1.1;
    if (fly(s, z.base, dt) < SIM.reachM + d.speedMs * dt) {
      d.status = 'standby'; d.lat = z.base.lat; d.lon = z.base.lon; d.speedMs = 0;
    }
  } else if (d.status === 'standby') {
    d.speedMs = 0;
    d.altM += (0 - d.altM) * Math.min(1, 0.5 * dt);
    d.batteryPct = Math.min(100, d.batteryPct + SIM.chargePerSec * dt);
    if (d.batteryPct >= SIM.resumePct) d.status = 'airborne';
  }

  // tín hiệu yếu dần theo khoảng cách tới căn cứ + nhiễu
  const km = distanceM(d, z.base) / 1000;
  d.rssiDbm = Math.round(-45 - 18 * Math.log10(1 + km) - r() * 6);
  d.link = linkOf(d.rssiDbm);
  d.gpsSats = Math.max(6, Math.min(20, d.gpsSats + (r() < 0.1 ? (r() < 0.5 ? -1 : 1) : 0)));
  d.tempC += ((d.status === 'standby' ? 28 : 38) - d.tempC) * 0.05 * dt + (r() - 0.5) * 0.2;
  d.lastSeen = now;
}

/** Nguồn giả lập 1 Hz. */
export class DroneSim implements DroneSource {
  private fleet: SimDrone[];
  private r: () => number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private last = 0;

  constructor(n: number, seed = 7, readonly hz = 1) {
    this.fleet = createFleet(n, seed);
    this.r = makeRng(seed * 31 + 1);
  }

  start(onUpdate: (drones: Drone[]) => void) {
    this.last = performance.now();
    const tick = () => {
      const t = performance.now();
      const dt = Math.min(5, (t - this.last) / 1000);
      this.last = t;
      const now = Date.now();
      for (const s of this.fleet) stepDrone(s, dt, this.r, now);
      onUpdate(this.fleet.map((s) => ({ ...s.d })));
    };
    onUpdate(this.fleet.map((s) => ({ ...s.d })));
    this.timer = setInterval(tick, 1000 / this.hz);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
