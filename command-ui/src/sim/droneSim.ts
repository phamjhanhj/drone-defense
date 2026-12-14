/**
 * Giả lập telemetry drone trong trình duyệt (không backend).
 * Mỗi drone tuần tra theo vòng waypoint trong khu vực của nó:
 *  airborne → (pin < RTB_PCT) → rtb: bay về căn cứ → standby: sạc → (pin ≥ 95 %) → airborne.
 *  Ngẫu nhiên mất liên lạc (lost) một lúc: vị trí đứng yên, lastSeen không đổi, rồi tự hồi phục;
 *  mất quá `failsafeSec` thì khi kết nối lại drone tự RTB (failsafe).
 * Lệnh điều khiển (`data/commands.ts`): `DroneSim.send` giả độ trễ đường truyền, hết thời gian khi mất liên lạc,
 * từ chối theo `validate`, còn lại áp lệnh bằng `applyCommand` (chế độ bay `mode`: patrol / hold / goto / rtb / land / idle).
 * `stepDrone`, `applyCommand` là hàm thuần (nhận rng) để test được.
 */
import { CMD_TIMEOUT_MS, RTB_PCT, validate, type CmdResult, type Command } from '../data/commands';
import type { Drone, DroneSource, Zone } from '../data/types';
import { onGround } from '../data/types';
import { ZONES, zoneById } from '../data/zones';
import { angleDiff, bearingDeg, destination, distanceM, rng as makeRng, type LL } from './geo';
import { linkOf, rssiAt } from './sensor';
import { conflicts } from './conflict';
import { windAt, type Wind } from './weather';

export { linkOf };

export const SIM = {
  /** pin tiêu hao khi bay (%/s) — nhanh hơn thực tế để demo thấy chu kỳ */
  drainPerSec: 0.05,
  chargePerSec: 0.6,
  rtbPct: RTB_PCT,
  resumePct: 95,
  /** tốc độ quay tối đa (độ/s) */
  turnRate: 12,
  /** xác suất mất liên lạc mỗi giây khi đang bay */
  lostProb: 0.0015,
  lostSec: [20, 60] as [number, number],
  reachM: 400,
  /** mất liên lạc lâu hơn (s) → kết nối lại thì tự RTB */
  failsafeSec: 30,
  /** tốc độ hạ cánh (m/s) */
  landRate: 3,
  /** bán kính bay vòng khi giữ vị trí (máy cánh bằng) */
  orbitM: 600,
  /** độ trễ ACK giả lập (ms) */
  latencyMs: [300, 1200] as [number, number],
};

export const TYPES = [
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
  /** đã mất liên lạc liên tục bao lâu (s) */
  lostFor: number;
  missionWps?: (LL & { altM: number })[];
  missionLoop?: boolean;
  missionName?: string;
  sepUntil?: number;
  sepAltM?: number;
  originalAltM?: number;
}

function patrol(z: Zone, r: () => number): LL[] {
  const n = 5 + Math.floor(r() * 3), rot = r() * 360, k = 0.35 + r() * 0.5;
  return Array.from({ length: n }, (_, i) => destination(z.center, rot + (i * 360) / n, z.radiusM * k * (0.8 + r() * 0.4)));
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
      mode: 'patrol',
      cmdAltM: 0,
    };
    d.cmdAltM = d.altM;
    out.push({ d, cruise: t.speed, cruiseAlt: d.altM, wps, wp: Math.floor(r() * wps.length), lostLeft: 0, lostFor: 0 });
  }
  // Demo: có sẵn mỗi trạng thái ít nhất một drone.
  if (out.length >= 4) {
    out[1].d.batteryPct = SIM.rtbPct - 1; // sẽ RTB ngay tick đầu
    out[2].d.status = 'standby'; out[2].d.mode = 'idle'; out[2].d.batteryPct = 60;
    const zb = zoneById(out[2].d.zoneId)!.base; out[2].d.lat = zb.lat; out[2].d.lon = zb.lon;
    out[3].lostLeft = 45; out[3].d.status = 'lost';
  }
  return out;
}

/** Bay một bước về phía `to`, quay tối đa `turnRate`·dt; trả khoảng cách còn lại tới đích. */
function fly(s: SimDrone, to: LL, dt: number, env: import('../data/commands').CommandEnv & { wind?: Wind } = {}): number {
  const d = s.d;
  let want = bearingDeg(d, to);
  const diff = angleDiff(d.headingDeg, want);
  const maxTurn = SIM.turnRate * dt;
  d.headingDeg = (d.headingDeg + Math.max(-maxTurn, Math.min(maxTurn, diff)) + 360) % 360;
  let p = destination(d, d.headingDeg, d.speedMs * dt);
  if (env.wind) p = destination(p, env.wind.dirDeg, env.wind.speedMs * dt * 0.35);
  d.lat = p.lat; d.lon = p.lon;
  return distanceM(d, to);
}

/** máy bay lơ lửnh được (quad) — giữ vị trí bằng cách đứng yên thay vì bay vòng */
const canHover = (s: SimDrone) => s.d.type.startsWith('Quad');

function startRtb(d: Drone) {
  d.status = 'rtb'; d.mode = 'rtb'; d.target = undefined;
}

export function stepDrone(s: SimDrone, dt: number, r: () => number, now: number, env: import('../data/commands').CommandEnv & { wind?: Wind } = {}): void {
  const d = s.d;
  const z = zoneById(d.zoneId)!;

  if (d.status === 'lost') {
    // không nhận telemetry: giữ nguyên vị trí cuối, lastSeen không đổi
    s.lostLeft -= dt;
    s.lostFor += dt;
    if (s.lostLeft <= 0) {
      d.status = 'airborne'; d.lastSeen = now;
      // failsafe: mất liên lạc quá lâu → tự quay về (trừ khi đang hạ cánh)
      if (s.lostFor > SIM.failsafeSec && d.mode !== 'land') startRtb(d);
      s.lostFor = 0;
    }
    return;
  }

  if (d.status === 'airborne' && d.mode === 'land') {
    // hạ cánh tại chỗ
    d.batteryPct = Math.max(0, d.batteryPct - SIM.drainPerSec * dt);
    d.speedMs = 0;
    d.altM = Math.max(0, d.altM - SIM.landRate * dt);
    if (d.altM <= 0) { d.status = 'landed'; d.mode = 'idle'; d.target = undefined; }
  } else if (d.status === 'airborne') {
    const headwind = env.wind ? Math.max(0, -Math.cos(((d.headingDeg - env.wind.dirDeg) * Math.PI) / 180) * env.wind.speedMs) : 0;
    d.batteryPct = Math.max(0, d.batteryPct - SIM.drainPerSec * dt * (1 + 0.6 * headwind / Math.max(1, s.cruise)));
    d.speedMs = s.cruise * (0.95 + r() * 0.1);
    d.altM += (d.cmdAltM - d.altM) * Math.min(1, 0.1 * dt) + (r() - 0.5) * 2;
    if (d.mode === 'goto' && d.target) {
      if (fly(s, d.target, dt, env) < SIM.reachM + d.speedMs * dt) d.mode = 'hold';
    } else if (d.mode === 'mission' && s.missionWps?.length) {
      const wp = s.missionWps[s.wp % s.missionWps.length];
      if (!s.sepUntil || s.sepUntil <= now) d.cmdAltM = wp.altM;
      d.missionWps = s.missionWps;
      d.missionWP = s.wp;
      if (fly(s, wp, dt, env) < SIM.reachM + d.speedMs * dt) {
        s.wp++;
        if (s.wp >= s.missionWps.length) {
          if (s.missionLoop) s.wp = 0;
          else { s.wp = s.missionWps.length - 1; d.mode = 'hold'; d.target = { lat: wp.lat, lon: wp.lon }; }
        }
      }
    } else if (d.mode === 'hold' && d.target) {
      if (canHover(s) && distanceM(d, d.target) < SIM.reachM) d.speedMs = 0;
      else if (canHover(s)) fly(s, d.target, dt, env);
      else {
        // bay vòng: nhắm điểm trên vòng tròn quanh tâm, lệch 40° theo chiều kim đồng hồ
        const b = distanceM(d.target, d) < 1 ? d.headingDeg : bearingDeg(d.target, d);
        fly(s, destination(d.target, b + 40, SIM.orbitM), dt, env);
      }
    } else {
      if (d.mode !== 'patrol') { d.mode = 'patrol'; d.target = undefined; }
      if (fly(s, s.wps[s.wp], dt, env) < SIM.reachM + d.speedMs * dt) s.wp = (s.wp + 1) % s.wps.length;
    }
    if (d.batteryPct < SIM.rtbPct) startRtb(d);
    else if (r() < SIM.lostProb * dt) {
      d.status = 'lost';
      s.lostLeft = SIM.lostSec[0] + r() * (SIM.lostSec[1] - SIM.lostSec[0]);
      s.lostFor = 0;
      d.rssiDbm = -115; d.link = 'lost';
      return;
    }
  } else if (d.status === 'rtb') {
    d.batteryPct = Math.max(0, d.batteryPct - SIM.drainPerSec * dt);
    d.speedMs = s.cruise * 1.1;
    d.mode = 'rtb';
    if (fly(s, z.base, dt, env) < SIM.reachM + d.speedMs * dt) {
      d.status = 'standby'; d.mode = 'idle'; d.lat = z.base.lat; d.lon = z.base.lon; d.speedMs = 0;
    }
  } else if (d.status === 'standby') {
    d.speedMs = 0;
    d.mode = 'idle';
    d.altM += (0 - d.altM) * Math.min(1, 0.5 * dt);
    d.batteryPct = Math.min(100, d.batteryPct + SIM.chargePerSec * dt);
    if (d.batteryPct >= SIM.resumePct) { d.status = 'airborne'; d.mode = 'patrol'; d.cmdAltM = s.cruiseAlt; }
  } else if (d.status === 'landed') {
    // hạ cánh ngoài căn cứ: không sạc, không tự cất cánh — chờ lệnh CẤT CÁNH
    d.speedMs = 0; d.altM = 0; d.mode = 'idle';
  }

  // tín hiệu yếu dần theo khoảng cách tới căn cứ so với phạm vi sóng của căn cứ (vòm sóng trên bản đồ) + nhiễu
  d.rssiDbm = rssiAt(distanceM(d, z.base), z.radioRangeM, r());
  d.link = linkOf(d.rssiDbm);
  d.gpsSats = Math.max(6, Math.min(20, d.gpsSats + (r() < 0.1 ? (r() < 0.5 ? -1 : 1) : 0)));
  d.tempC += ((onGround(d) ? 28 : 38) - d.tempC) * 0.05 * dt + (r() - 0.5) * 0.2;
  d.lastSeen = now;
}

/** Áp một lệnh đã qua `validate` vào drone giả lập. */
export function applyCommand(s: SimDrone, c: Command, r: () => number): void {
  const d = s.d;
  switch (c.kind) {
    case 'rtb':
      startRtb(d);
      break;
    case 'hold':
      d.status = 'airborne'; d.mode = 'hold'; d.target = { lat: d.lat, lon: d.lon };
      break;
    case 'goto':
      d.status = 'airborne'; d.mode = 'goto'; d.target = { lat: c.lat!, lon: c.lon! };
      break;
    case 'mission': {
      const wps = c.wps ?? [];
      if (!wps.length) break;
      s.missionWps = wps;
      s.missionLoop = !!c.loop;
      s.missionName = c.missionName;
      s.wp = Math.max(0, c.startWp ?? 0) % wps.length;
      d.missionWps = wps;
      d.missionWP = s.wp;
      d.status = 'airborne'; d.mode = 'mission'; d.missionId = c.missionName ?? 'mission';
      d.target = undefined; d.cmdAltM = wps[s.wp].altM;
      break;
    }
    case 'resume':
      d.status = 'airborne'; d.mode = 'patrol'; d.target = undefined;
      break;
    case 'alt':
      d.cmdAltM = c.altM!;
      break;
    case 'reassign': {
      const z = zoneById(c.zoneId!)!;
      d.zoneId = z.id;
      d.missionId = `M-${z.id}-${d.missionId.split('-').pop()}`;
      s.wps = patrol(z, r);
      s.wp = 0;
      // đang bay theo lệnh riêng (giữ / bay tới điểm) → chuyển sang tuần tra khu vực mới
      if (d.status === 'airborne') { d.mode = 'patrol'; d.target = undefined; }
      break;
    }
    case 'launch':
      d.status = 'airborne'; d.mode = 'patrol'; d.target = undefined;
      d.cmdAltM = s.cruiseAlt;
      break;
    case 'land':
      d.status = 'airborne'; d.mode = 'land'; d.target = { lat: d.lat, lon: d.lon };
      break;
  }
}

const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));

/** Nguồn giả lập 1 Hz. */
export class DroneSim implements DroneSource {
  readonly fleet: SimDrone[];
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
      for (const s of this.fleet) stepDrone(s, dt, this.r, now, { wind: windAt(s.d.zoneId, now) });
      for (const c of conflicts(this.fleet.map((s) => s.d))) {
        const highId = c.a > c.b ? c.a : c.b;
        const s = this.fleet.find((x) => x.d.id === highId);
        if (s && (!s.sepUntil || s.sepUntil < now)) {
          s.originalAltM = s.d.cmdAltM; s.sepAltM = s.d.cmdAltM + 80; s.sepUntil = now + 60_000; s.d.sep = true;
        }
      }
      for (const s of this.fleet) if (s.sepUntil && s.sepUntil <= now) { s.d.cmdAltM = s.originalAltM ?? s.cruiseAlt; s.d.sep = false; s.sepUntil = undefined; s.sepAltM = undefined; s.originalAltM = undefined; }
      for (const s of this.fleet) if (s.sepAltM !== undefined) s.d.cmdAltM = s.sepAltM;
      onUpdate(this.fleet.map((s) => ({ ...s.d })));
    };
    onUpdate(this.fleet.map((s) => ({ ...s.d })));
    this.timer = setInterval(tick, 1000 / this.hz);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * Gửi lệnh: chờ độ trễ đường truyền; drone mất liên lạc (lúc gửi hoặc lúc tới nơi) → hết thời gian sau
   * `CMD_TIMEOUT_MS`; không hợp lệ → từ chối; còn lại áp lệnh và trả ACK.
   */
  async send(id: string, cmd: Command): Promise<CmdResult> {
    const s = this.fleet.find((x) => x.d.id === id);
    if (!s) return { ok: false, code: 'rejected', reason: 'Không tìm thấy drone' };
    const [lo, hi] = SIM.latencyMs;
    const lat = lo + Math.random() * (hi - lo);
    await wait(lat);
    if (s.d.status === 'lost') {
      await wait(CMD_TIMEOUT_MS - lat);
      return { ok: false, code: 'timeout', reason: 'Drone mất liên lạc — lệnh không tới nơi' };
    }
    const why = validate(s.d, cmd, { windMs: windAt(s.d.zoneId).speedMs });
    if (why) return { ok: false, code: 'rejected', reason: why };
    applyCommand(s, cmd, this.r);
    return { ok: true, code: 'ack' };
  }
}
