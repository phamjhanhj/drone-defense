export type DroneStatus = 'airborne' | 'rtb' | 'standby' | 'landed' | 'lost';
export type LinkQuality = 'good' | 'degraded' | 'lost';
/** Chế độ bay (do lệnh điều khiển đặt): tuần tra / giữ vị trí / bay tới điểm / quay về / hạ cánh / ở mặt đất. */
export type FlightMode = 'patrol' | 'hold' | 'goto' | 'mission' | 'rtb' | 'land' | 'idle';

export interface Drone {
  id: string;
  callsign: string;
  type: string;
  status: DroneStatus;
  lat: number;
  lon: number;
  /** độ cao trên mặt đất (m) */
  altM: number;
  /** tốc độ mặt đất (m/s) */
  speedMs: number;
  /** hướng bay, độ, 0 = Bắc, theo chiều kim đồng hồ */
  headingDeg: number;
  batteryPct: number;
  rssiDbm: number;
  gpsSats: number;
  link: LinkQuality;
  missionId: string;
  zoneId: string;
  tempC: number;
  /** thời điểm nhận telemetry gần nhất (ms epoch) */
  lastSeen: number;
  mode: FlightMode;
  /** đích của `goto` / tâm của `hold` */
  target?: { lat: number; lon: number };
  /** độ cao bay được lệnh (m, AGL) */
  cmdAltM: number;
  missionWps?: ({ lat: number; lon: number; altM: number })[];
  missionWP?: number;
  sep?: boolean;
}

/** Drone đang ở mặt đất (chờ ở căn cứ hoặc đã hạ cánh ngoài thực địa). */
export function onGround(d: { status: DroneStatus }): boolean {
  return d.status === 'standby' || d.status === 'landed';
}

export const MODE_LABEL: Record<FlightMode, string> = {
  patrol: 'TUẦN TRA',
  hold: 'GIỮ VỊ TRÍ',
  goto: 'BAY TỚI ĐIỂM',
  rtb: 'QUAY VỀ',
  land: 'HẠ CÁNH',
  idle: 'Ở MẶT ĐẤT',
  mission: 'NHIỆM VỤ',
};

export interface Zone {
  id: string;
  name: string;
  /** khu vực tròn: tâm + bán kính (m). */
  center: { lat: number; lon: number };
  radiusM: number;
  color: string;
  /** mô tả nhiệm vụ giám sát */
  task: string;
  /** vị trí căn cứ (drone RTB về đây) */
  base: { lat: number; lon: number };
  /** bán kính liên lạc của căn cứ (m) — vòm phạm vi sóng; ra ngoài → mất liên kết */
  radioRangeM: number;
}

/** Nguồn telemetry. Giả lập (`DroneSim`) hôm nay; adapter WebSocket/MAVLink sau này dùng cùng interface. */
export interface DroneSource {
  start(onUpdate: (drones: Drone[]) => void): void;
  stop(): void;
  /** gửi lệnh tới một drone; resolve khi có ACK / từ chối / hết thời gian */
  send(id: string, cmd: import('./commands').Command): Promise<import('./commands').CmdResult>;
}

export const STATUS_LABEL: Record<DroneStatus, string> = {
  airborne: 'ĐANG BAY',
  rtb: 'QUAY VỀ',
  standby: 'CHỜ',
  landed: 'ĐÃ HẠ CÁNH',
  lost: 'MẤT LIÊN LẠC',
};

export const STATUS_HEX: Record<DroneStatus, string> = {
  airborne: '#8bd450',
  rtb: '#ffb547',
  standby: '#9a9da3',
  landed: '#c084fc',
  lost: '#ff4b4b',
};

export const SELECT_HEX = '#ff6a1f';
