import type { Drone } from '../data/types';

export const fmtUtc = (d = new Date()) => d.toISOString().slice(11, 19) + 'Z';

export const batteryHex = (p: number) => (p < 15 ? '#ff4b4b' : p < 30 ? '#ffb547' : '#8bd450');
export const linkHex = (d: Drone) => (d.link === 'good' ? '#8bd450' : d.link === 'degraded' ? '#ffb547' : '#ff4b4b');
