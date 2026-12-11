import type { Zone } from './types';

/** Khu vực giám sát mẫu (dữ liệu demo), rải trên nhiều châu lục. */
export const ZONES: Zone[] = [
  {
    id: 'Z1', name: 'BIỂN ĐÔNG · TRƯỜNG SA', task: 'Tuần tra hàng hải',
    center: { lat: 9.9, lon: 114.3 }, radiusM: 60_000, color: '#5fd4ff',
    base: { lat: 9.73, lon: 114.0 },
  },
  {
    id: 'Z2', name: 'BIÊN GIỚI TÂY BẮC', task: 'Giám sát biên giới',
    center: { lat: 22.4, lon: 103.6 }, radiusM: 35_000, color: '#3ee58f',
    base: { lat: 22.2, lon: 103.45 },
  },
  {
    id: 'Z3', name: 'SAHEL · NIGER', task: 'Hỗ trợ cứu trợ',
    center: { lat: 14.5, lon: 6.0 }, radiusM: 50_000, color: '#ffb547',
    base: { lat: 14.2, lon: 5.7 },
  },
  {
    id: 'Z4', name: 'BIỂN BALTIC', task: 'Bảo vệ cáp ngầm',
    center: { lat: 57.2, lon: 19.5 }, radiusM: 45_000, color: '#c792ff',
    base: { lat: 57.0, lon: 18.9 },
  },
  {
    id: 'Z5', name: 'AMAZON · MANAUS', task: 'Chống cháy rừng',
    center: { lat: -3.4, lon: -60.4 }, radiusM: 40_000, color: '#ff9a9a',
    base: { lat: -3.1, lon: -60.0 },
  },
];

export const zoneById = (id: string) => ZONES.find((z) => z.id === id);
