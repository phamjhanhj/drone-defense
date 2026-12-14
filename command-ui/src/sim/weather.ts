export interface Wind { speedMs: number; dirDeg: number; gustMs: number }
const seed = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export function windAt(zoneId: string, t = Date.now()): Wind {
  const z = seed(zoneId), h = t / 600_000;
  const wave = Math.sin(h * 0.7 + z) * 4 + Math.sin(h * 0.21 + z * 2) * 3;
  const gust = Math.max(0, Math.sin(h * 0.09 + z * 0.7) - 0.88) * 24;
  return { speedMs: Math.max(2, Math.min(16, 8 + wave + gust * 0.25)), dirDeg: (z % 360 + h * 5 + 360) % 360, gustMs: gust };
}
export const weather = { at: (zoneId: string) => windAt(zoneId) };
