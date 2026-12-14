/**
 * Commands sent to drones + validation rules (shared by the UI — to dim buttons — and the simulation — to reject commands).
 * A drone that lost its link is NOT blocked by `validate`: the command can still be sent but never arrives → timeout.
 */
import { onGround, type Drone } from './types';
import { zoneById } from './zones';

export type CommandKind = 'rtb' | 'hold' | 'resume' | 'goto' | 'mission' | 'alt' | 'reassign' | 'launch' | 'land';

export interface Command {
  kind: CommandKind;
  lat?: number;
  lon?: number;
  altM?: number;
  zoneId?: string;
  wps?: ({ lat: number; lon: number; altM: number })[];
  loop?: boolean;
  missionName?: string;
  startWp?: number;
}

export interface CommandEnv { windMs?: number }

export interface CmdResult {
  ok: boolean;
  code: 'ack' | 'rejected' | 'timeout';
  reason?: string;
}

/** below this battery level the drone is forced to return (commands other than EMERGENCY LAND are rejected) */
export const RTB_PCT = 20;
/** minimum battery to launch */
export const LAUNCH_PCT = 30;
/** ACK wait timeout (ms) */
export const CMD_TIMEOUT_MS = 5000;

export const CMD_LABEL: Record<CommandKind, string> = {
  rtb: 'RETURN TO BASE (RTB)',
  hold: 'HOLD POSITION',
  resume: 'RESUME PATROL',
  goto: 'FLY TO POINT',
  mission: 'MISSION',
  alt: 'CHANGE ALTITUDE',
  reassign: 'REASSIGN ZONE',
  launch: 'LAUNCH',
  land: 'EMERGENCY LAND',
};

/** Flight altitude limits (m, AGL) by airframe type. */
export const ALT_LIMITS: Record<string, [number, number]> = {
  'Quadcopter X8': [30, 400],
  'VTOL Fixed-wing': [80, 1200],
  'Fixed-wing MALE': [500, 6000],
};
export function altLimits(type: string): [number, number] {
  return ALT_LIMITS[type] ?? [30, 6000];
}
export const WIND_LIMITS: Record<string, number> = { 'Quadcopter X8': 12, 'VTOL Fixed-wing': 18, 'Fixed-wing MALE': 25 };
export const windLimit = (type: string) => WIND_LIMITS[type] ?? 18;

/** Short description of a command (for the log). */
export function cmdText(c: Command): string {
  const base = CMD_LABEL[c.kind];
  if (c.kind === 'alt' && c.altM !== undefined) return `${base} → ${Math.round(c.altM)} m`;
  if (c.kind === 'reassign' && c.zoneId) return `${base} → ${c.zoneId}`;
  if (c.kind === 'goto' && c.lat !== undefined && c.lon !== undefined) return `${base} ${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}`;
  if (c.kind === 'mission') return `${base} → ${c.missionName ?? 'unnamed'}`;
  return base;
}

/** Reason the command is rejected, or null if valid. */
export function validate(d: Drone, c: Command, env: CommandEnv = {}): string | null {
  const ground = onGround(d);
  const forcedRtb = !ground && d.batteryPct < RTB_PCT;
  switch (c.kind) {
    case 'rtb':
      if (d.status === 'standby') return 'Already at base';
      if (d.status === 'landed') return 'On the ground — LAUNCH first';
      if (d.mode === 'rtb') return 'Already returning';
      return null;
    case 'hold':
    case 'goto':
    case 'resume':
      if (ground) return 'On the ground — LAUNCH first';
      if (d.mode === 'land') return 'Landing in progress';
      if (forcedRtb) return `Battery below ${RTB_PCT}% — forced return`;
      if (c.kind === 'resume' && d.mode === 'patrol') return 'Already on patrol';
      if (c.kind === 'goto' && (c.lat === undefined || c.lon === undefined)) return 'Missing target coordinates';
      return null;
    case 'mission': {
      if (d.mode === 'land' || d.status === 'landed') return 'Drone is landing or landed in the field';
      if (onGround(d) && env.windMs !== undefined && env.windMs > windLimit(d.type)) return `Wind ${env.windMs.toFixed(1)} m/s exceeds limit ${windLimit(d.type)}`;
      if (!c.wps?.length) return 'Mission needs at least one waypoint';
      const [lo, hi] = altLimits(d.type);
      if (c.wps.some((w) => !Number.isFinite(w.lat) || !Number.isFinite(w.lon) || w.altM < lo || w.altM > hi)) return `Waypoint outside altitude limits ${lo}–${hi} m`;
      return null;
    }
    case 'alt': {
      if (c.altM === undefined || !Number.isFinite(c.altM)) return 'Missing altitude';
      const [lo, hi] = altLimits(d.type);
      if (c.altM < lo || c.altM > hi) return `Altitude outside limits ${lo}–${hi} m`;
      if (d.mode === 'land') return 'Landing in progress';
      return null;
    }
    case 'reassign':
      if (!c.zoneId || !zoneById(c.zoneId)) return 'Zone does not exist';
      if (c.zoneId === d.zoneId) return 'Already assigned to this zone';
      if (d.status === 'landed') return 'Landed away from base';
      if (forcedRtb) return `Battery below ${RTB_PCT}% — forced return`;
      return null;
    case 'launch':
      if (!ground) return 'Already airborne';
      if (d.batteryPct < LAUNCH_PCT) return `Battery below ${LAUNCH_PCT}%`;
      if (env.windMs !== undefined && env.windMs > windLimit(d.type)) return `Wind ${env.windMs.toFixed(1)} m/s exceeds limit ${windLimit(d.type)}`;
      return null;
    case 'land':
      if (ground) return 'Already on the ground';
      if (d.mode === 'land') return 'Landing in progress';
      return null;
  }
}
