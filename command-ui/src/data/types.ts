export type DroneStatus = 'airborne' | 'rtb' | 'standby' | 'landed' | 'lost';
export type LinkQuality = 'good' | 'degraded' | 'lost';
/** Flight mode (set by commands): patrol / hold / go to point / return / land / on ground. */
export type FlightMode = 'patrol' | 'hold' | 'goto' | 'mission' | 'rtb' | 'land' | 'idle';

export interface Drone {
  id: string;
  callsign: string;
  type: string;
  status: DroneStatus;
  lat: number;
  lon: number;
  /** altitude above ground (m) */
  altM: number;
  /** ground speed (m/s) */
  speedMs: number;
  /** heading, degrees, 0 = North, clockwise */
  headingDeg: number;
  batteryPct: number;
  rssiDbm: number;
  gpsSats: number;
  link: LinkQuality;
  missionId: string;
  zoneId: string;
  tempC: number;
  /** time of last telemetry received (ms epoch) */
  lastSeen: number;
  mode: FlightMode;
  /** `goto` destination / `hold` centre */
  target?: { lat: number; lon: number };
  /** commanded flight altitude (m, AGL) */
  cmdAltM: number;
  missionWps?: ({ lat: number; lon: number; altM: number })[];
  missionWP?: number;
  sep?: boolean;
}

/** Drone is on the ground (waiting at base or landed in the field). */
export function onGround(d: { status: DroneStatus }): boolean {
  return d.status === 'standby' || d.status === 'landed';
}

export const MODE_LABEL: Record<FlightMode, string> = {
  patrol: 'PATROL',
  hold: 'HOLD POSITION',
  goto: 'FLY TO POINT',
  rtb: 'RETURNING',
  land: 'LANDING',
  idle: 'ON GROUND',
  mission: 'MISSION',
};

export interface Zone {
  id: string;
  name: string;
  /** circular zone: centre + radius (m). */
  center: { lat: number; lon: number };
  radiusM: number;
  color: string;
  /** surveillance task description */
  task: string;
  /** base location (drones RTB here) */
  base: { lat: number; lon: number };
  /** base radio range (m) — coverage dome; outside it the link is lost */
  radioRangeM: number;
}

/** Telemetry source. Simulation (`DroneSim`) today; a WebSocket/MAVLink adapter will use the same interface later. */
export interface DroneSource {
  start(onUpdate: (drones: Drone[]) => void): void;
  stop(): void;
  /** send a command to a drone; resolves on ACK / rejection / timeout */
  send(id: string, cmd: import('./commands').Command): Promise<import('./commands').CmdResult>;
}

export const STATUS_LABEL: Record<DroneStatus, string> = {
  airborne: 'AIRBORNE',
  rtb: 'RETURNING',
  standby: 'STANDBY',
  landed: 'LANDED',
  lost: 'LINK LOST',
};

export const STATUS_HEX: Record<DroneStatus, string> = {
  airborne: '#8bd450',
  rtb: '#ffb547',
  standby: '#9a9da3',
  landed: '#c084fc',
  lost: '#ff4b4b',
};

export const SELECT_HEX = '#ff6a1f';
