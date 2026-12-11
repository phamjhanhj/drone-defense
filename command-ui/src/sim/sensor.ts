/** Mô hình cảm biến / liên lạc dùng chung cho giả lập, bản đồ và tính độ phủ. */
import type { Drone, LinkQuality } from '../data/types';

/** Bán kính vết quét mặt đất (m): camera nghiêng ~60° → tỉ lệ độ cao, tối thiểu 400 m. */
export const sensorRadiusM = (altM: number) => Math.max(400, altM * 1.15);

export const isScanning = (d: Pick<Drone, 'status'>) => d.status === 'airborne';

/**
 * RSSI theo tỉ lệ khoảng cách tới căn cứ / phạm vi sóng của căn cứ (`Zone.radioRangeM`):
 *  d ≤ ~0,8 R → tốt (> −85 dBm); 0,8…1,09 R → yếu; > ~1,09 R → mất (< −100 dBm). `noise` ∈ [0, 1).
 */
export const rssiAt = (distM: number, rangeM: number, noise = 0) => Math.round(-40 - 55 * (distM / rangeM) - noise * 4);

export function linkOf(rssi: number): LinkQuality {
  return rssi > -85 ? 'good' : rssi > -100 ? 'degraded' : 'lost';
}
