import { distanceM } from '../sim/geo';
import type { Zone } from './types';

/**
 * Phạm vi sóng của căn cứ: đủ phủ phần lớn khu vực (tới 0,85 bán kính tính từ tâm, về phía xa căn cứ), làm tròn km.
 * Waypoint tuần tra có thể ra tới ~1,0 bán kính → thỉnh thoảng có drone tới rìa vùng phủ sóng (tín hiệu yếu) — đúng ý demo.
 */
const zone = (z: Omit<Zone, 'radioRangeM'>): Zone => ({
  ...z,
  radioRangeM: Math.round((distanceM(z.base, z.center) + 0.85 * z.radiusM) / 1000) * 1000,
});

/**
 * Khu vực giám sát mẫu tập trung ở Ukraine (dữ liệu DEMO, vị trí minh hoạ — không phải dữ liệu tác chiến).
 * Nhiệm vụ đặt theo hướng bảo vệ / giám sát: hạ tầng, biên giới, bờ biển, an toàn bức xạ.
 */
export const ZONES: Zone[] = [
  zone({
    id: 'Z1', name: 'KYIV', task: 'Bảo vệ hạ tầng năng lượng',
    center: { lat: 50.45, lon: 30.52 }, radiusM: 35_000, color: '#5fd4ff',
    base: { lat: 50.33, lon: 30.2 },
  }),
  zone({
    id: 'Z2', name: 'KHARKIV', task: 'Giám sát biên giới phía Bắc',
    center: { lat: 50.12, lon: 36.4 }, radiusM: 45_000, color: '#3ee58f',
    base: { lat: 49.9, lon: 36.05 },
  }),
  zone({
    id: 'Z3', name: 'DNIPRO', task: 'Giám sát cầu & hạ tầng giao thông',
    center: { lat: 48.46, lon: 35.05 }, radiusM: 35_000, color: '#ffb547',
    base: { lat: 48.38, lon: 34.75 },
  }),
  zone({
    id: 'Z4', name: 'ZAPORIZHZHIA', task: 'Quan trắc an toàn bức xạ',
    center: { lat: 47.62, lon: 34.95 }, radiusM: 35_000, color: '#c792ff',
    base: { lat: 47.84, lon: 35.14 },
  }),
  zone({
    id: 'Z5', name: 'ODESA', task: 'Giám sát bờ biển & cảng',
    center: { lat: 46.35, lon: 30.85 }, radiusM: 45_000, color: '#ff9a9a',
    base: { lat: 46.55, lon: 30.62 },
  }),
  zone({
    id: 'Z6', name: 'LVIV', task: 'Giám sát biên giới phía Tây',
    center: { lat: 49.9, lon: 23.65 }, radiusM: 40_000, color: '#f2f8ff',
    base: { lat: 49.84, lon: 24.03 },
  }),
];

export const zoneById = (id: string) => ZONES.find((z) => z.id === id);
