import { distanceM } from '../sim/geo';
import type { Zone } from './types';

/**
 * Base radio range: enough to cover most of the zone (up to 0.85 radius from the centre, on the side away from the base), rounded to km.
 * Patrol waypoints can reach ~1.0 radius → occasionally a drone reaches the edge of coverage (weak signal) — intended for the demo.
 */
const zone = (z: Omit<Zone, 'radioRangeM'>): Zone => ({
  ...z,
  radioRangeM: Math.round((distanceM(z.base, z.center) + 0.85 * z.radiusM) / 1000) * 1000,
});

/**
 * Sample surveillance zones centred on Ukraine (DEMO data, illustrative positions — not operational data).
 * Tasks are protection / monitoring oriented: infrastructure, borders, coastline, radiation safety.
 */
export const ZONES: Zone[] = [
  zone({
    id: 'Z1', name: 'KYIV', task: 'Energy infrastructure protection',
    center: { lat: 50.45, lon: 30.52 }, radiusM: 35_000, color: '#ff6a1f',
    base: { lat: 50.33, lon: 30.2 },
  }),
  zone({
    id: 'Z2', name: 'KHARKIV', task: 'Northern border surveillance',
    center: { lat: 50.12, lon: 36.4 }, radiusM: 45_000, color: '#3ee58f',
    base: { lat: 49.9, lon: 36.05 },
  }),
  zone({
    id: 'Z3', name: 'DNIPRO', task: 'Bridge & transport infrastructure surveillance',
    center: { lat: 48.46, lon: 35.05 }, radiusM: 35_000, color: '#ffb547',
    base: { lat: 48.38, lon: 34.75 },
  }),
  zone({
    id: 'Z4', name: 'ZAPORIZHZHIA', task: 'Radiation safety monitoring',
    center: { lat: 47.62, lon: 34.95 }, radiusM: 35_000, color: '#c792ff',
    base: { lat: 47.84, lon: 35.14 },
  }),
  zone({
    id: 'Z5', name: 'ODESA', task: 'Coast & port surveillance',
    center: { lat: 46.35, lon: 30.85 }, radiusM: 45_000, color: '#ff9a9a',
    base: { lat: 46.55, lon: 30.62 },
  }),
  zone({
    id: 'Z6', name: 'LVIV', task: 'Western border surveillance',
    center: { lat: 49.9, lon: 23.65 }, radiusM: 40_000, color: '#f2f8ff',
    base: { lat: 49.84, lon: 24.03 },
  }),
];

export const zoneById = (id: string) => ZONES.find((z) => z.id === id);
