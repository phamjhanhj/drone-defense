/** Sensor / link model shared by the simulation, the map and coverage computation. */
import type { Drone, LinkQuality } from '../data/types';

/** Ground scan swath radius (m): camera tilted ~60° → proportional to altitude, minimum 400 m. */
export const sensorRadiusM = (altM: number) => Math.max(400, altM * 1.15);

export const isScanning = (d: Pick<Drone, 'status'>) => d.status === 'airborne';

/**
 * RSSI by ratio of distance to base / base radio range (`Zone.radioRangeM`):
 *  d ≤ ~0.8 R → good (> −85 dBm); 0.8…1.09 R → weak; > ~1.09 R → lost (< −100 dBm). `noise` ∈ [0, 1).
 */
export const rssiAt = (distM: number, rangeM: number, noise = 0) => Math.round(-40 - 55 * (distM / rangeM) - noise * 4);

export function linkOf(rssi: number): LinkQuality {
  return rssi > -85 ? 'good' : rssi > -100 ? 'degraded' : 'lost';
}
