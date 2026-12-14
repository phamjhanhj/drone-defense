import { describe, expect, it } from 'vitest';
import uaAdmin from './ua-admin.json';
import { ZONES } from './zones';

/** Ray casting on the lon/lat plane (like `inUaPlanar` in eovi-demo `geo/borders.ts`). */
function inUa(lon: number, lat: number): boolean {
  let inside = false;
  for (const poly of uaAdmin.ua.coordinates as number[][][][]) for (const r of poly) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

describe('ZONES', () => {
  it('zone centres and bases lie within Ukraine', () => {
    for (const z of ZONES) {
      expect(inUa(z.center.lon, z.center.lat), `${z.id} center`).toBe(true);
      expect(inUa(z.base.lon, z.base.lat), `${z.id} base`).toBe(true);
    }
  });
  it('zone ids are unique', () => {
    expect(new Set(ZONES.map((z) => z.id)).size).toBe(ZONES.length);
  });
});
