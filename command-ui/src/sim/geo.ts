/** Simple spherical geometry (good enough for distances of a few hundred km). */
const R = 6_371_000;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export interface LL { lat: number; lon: number }

export function distanceM(a: LL, b: LL): number {
  const dLat = (b.lat - a.lat) * D2R, dLon = (b.lon - a.lon) * D2R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Bearing from a to b (degrees, 0 = North). */
export function bearingDeg(a: LL, b: LL): number {
  const p1 = a.lat * D2R, p2 = b.lat * D2R, dl = (b.lon - a.lon) * D2R;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) * R2D + 360) % 360;
}

/** Point `dist` (m) from `p` along bearing `brg` (degrees). */
export function destination(p: LL, brg: number, dist: number): LL {
  const d = dist / R, t = brg * D2R, p1 = p.lat * D2R, l1 = p.lon * D2R;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: p2 * R2D, lon: ((l2 * R2D + 540) % 360) - 180 };
}

/** Smallest signed angle difference (−180..180). */
export const angleDiff = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/** Seeded RNG (mulberry32) so the simulation is repeatable in tests. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
