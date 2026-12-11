import type { Drone } from '../data/types';

export const fmtLat = (v: number) => `${Math.abs(v).toFixed(4)}°${v >= 0 ? 'N' : 'S'}`;
export const fmtLon = (v: number) => `${Math.abs(v).toFixed(4)}°${v >= 0 ? 'E' : 'W'}`;
export const fmtHdg = (v: number) => `${String(Math.round(v) % 360).padStart(3, '0')}°`;
export const fmtUtc = (d = new Date()) => d.toISOString().slice(11, 19) + 'Z';

export function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 2 ? 'live' : s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`;
}

export const batteryHex = (p: number) => (p < 15 ? '#ff4b4b' : p < 30 ? '#ffb547' : '#3ee58f');
export const linkHex = (d: Drone) => (d.link === 'good' ? '#3ee58f' : d.link === 'degraded' ? '#ffb547' : '#ff4b4b');
