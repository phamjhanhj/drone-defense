export type DroneStatus = 'airborne' | 'rtb' | 'standby' | 'lost';
export type LinkQuality = 'good' | 'degraded' | 'lost';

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
}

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
}

export const STATUS_LABEL: Record<DroneStatus, string> = {
  airborne: 'ĐANG BAY',
  rtb: 'QUAY VỀ',
  standby: 'CHỜ',
  lost: 'MẤT LIÊN LẠC',
};

export const STATUS_HEX: Record<DroneStatus, string> = {
  airborne: '#3ee58f',
  rtb: '#ffb547',
  standby: '#8fa3b1',
  lost: '#ff4b4b',
};

export const SELECT_HEX = '#5fd4ff';
