/**
 * Lệnh điều khiển gửi tới drone + luật kiểm tra (dùng chung cho UI — làm mờ nút — và giả lập — từ chối lệnh).
 * Drone mất liên lạc KHÔNG bị `validate` chặn: lệnh vẫn gửi được nhưng không tới nơi → hết thời gian.
 */
import { onGround, type Drone } from './types';
import { zoneById } from './zones';

export type CommandKind = 'rtb' | 'hold' | 'resume' | 'goto' | 'alt' | 'reassign' | 'launch' | 'land';

export interface Command {
  kind: CommandKind;
  lat?: number;
  lon?: number;
  altM?: number;
  zoneId?: string;
}

export interface CmdResult {
  ok: boolean;
  code: 'ack' | 'rejected' | 'timeout';
  reason?: string;
}

/** pin dưới mức này drone buộc quay về (lệnh khác ngoài HẠ CÁNH bị từ chối) */
export const RTB_PCT = 20;
/** pin tối thiểu để cất cánh */
export const LAUNCH_PCT = 30;
/** hết thời gian chờ ACK (ms) */
export const CMD_TIMEOUT_MS = 5000;

export const CMD_LABEL: Record<CommandKind, string> = {
  rtb: 'QUAY VỀ (RTB)',
  hold: 'GIỮ VỊ TRÍ',
  resume: 'TIẾP TỤC TUẦN TRA',
  goto: 'BAY TỚI ĐIỂM',
  alt: 'ĐỔI ĐỘ CAO',
  reassign: 'CHUYỂN KHU VỰC',
  launch: 'CẤT CÁNH',
  land: 'HẠ CÁNH KHẨN',
};

/** Giới hạn độ cao bay (m, AGL) theo loại máy. */
export const ALT_LIMITS: Record<string, [number, number]> = {
  'Quadcopter X8': [30, 400],
  'VTOL Fixed-wing': [80, 1200],
  'Fixed-wing MALE': [500, 6000],
};
export function altLimits(type: string): [number, number] {
  return ALT_LIMITS[type] ?? [30, 6000];
}

/** Mô tả ngắn một lệnh (cho log). */
export function cmdText(c: Command): string {
  const base = CMD_LABEL[c.kind];
  if (c.kind === 'alt' && c.altM !== undefined) return `${base} → ${Math.round(c.altM)} m`;
  if (c.kind === 'reassign' && c.zoneId) return `${base} → ${c.zoneId}`;
  if (c.kind === 'goto' && c.lat !== undefined && c.lon !== undefined) return `${base} ${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}`;
  return base;
}

/** Lý do từ chối lệnh (tiếng Việt) hoặc null nếu hợp lệ. */
export function validate(d: Drone, c: Command): string | null {
  const ground = onGround(d);
  const forcedRtb = !ground && d.batteryPct < RTB_PCT;
  switch (c.kind) {
    case 'rtb':
      if (d.status === 'standby') return 'Đang ở căn cứ';
      if (d.status === 'landed') return 'Đang ở mặt đất — cần CẤT CÁNH trước';
      if (d.mode === 'rtb') return 'Đang quay về';
      return null;
    case 'hold':
    case 'goto':
    case 'resume':
      if (ground) return 'Đang ở mặt đất — cần CẤT CÁNH trước';
      if (d.mode === 'land') return 'Đang hạ cánh';
      if (forcedRtb) return `Pin dưới ${RTB_PCT}% — buộc quay về`;
      if (c.kind === 'resume' && d.mode === 'patrol') return 'Đang tuần tra';
      if (c.kind === 'goto' && (c.lat === undefined || c.lon === undefined)) return 'Thiếu toạ độ đích';
      return null;
    case 'alt': {
      if (c.altM === undefined || !Number.isFinite(c.altM)) return 'Thiếu độ cao';
      const [lo, hi] = altLimits(d.type);
      if (c.altM < lo || c.altM > hi) return `Độ cao ngoài giới hạn ${lo}–${hi} m`;
      if (d.mode === 'land') return 'Đang hạ cánh';
      return null;
    }
    case 'reassign':
      if (!c.zoneId || !zoneById(c.zoneId)) return 'Khu vực không tồn tại';
      if (c.zoneId === d.zoneId) return 'Đã thuộc khu vực này';
      if (d.status === 'landed') return 'Đang hạ cánh ngoài căn cứ';
      if (forcedRtb) return `Pin dưới ${RTB_PCT}% — buộc quay về`;
      return null;
    case 'launch':
      if (!ground) return 'Đang bay';
      if (d.batteryPct < LAUNCH_PCT) return `Pin dưới ${LAUNCH_PCT}%`;
      return null;
    case 'land':
      if (ground) return 'Đang ở mặt đất';
      if (d.mode === 'land') return 'Đang hạ cánh';
      return null;
  }
}
