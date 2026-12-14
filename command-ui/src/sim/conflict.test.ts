import { describe, expect, it } from 'vitest';
import type { Drone } from '../data/types';
import { conflicts } from './conflict';
import { DroneSim, SIM } from './droneSim';

const drone = (id: string, lon: number, headingDeg: number, altM = 100): Drone => ({ id, callsign: id, type: 'Quadcopter X8', status: 'airborne', lat: 50, lon, headingDeg, altM, speedMs: 15, batteryPct: 80, rssiDbm: -70, gpsSats: 12, link: 'good', missionId: '-', zoneId: 'Z1', tempC: 30, lastSeen: 0, mode: 'patrol', cmdAltM: 100 });

describe('flight conflicts', () => {
  it('predicts CPA for two head-on drones', () => {
    const a = drone('D01', 30, 90), b = drone('D02', 30.008, 270);
    expect(conflicts([a, b])[0]?.kind).toBe('predicted');
  });
  it('ignores drones flying parallel 1 km apart', () => {
    const a = drone('D01', 30, 90), b = drone('D02', 30.014, 90);
    expect(conflicts([a, b])).toEqual([]);
  });
  it('ignores drones on the ground or with lost link', () => {
    const a = drone('D01', 30, 90), b = { ...drone('D02', 30, 270), status: 'lost' as const };
    expect(conflicts([a, b])).toEqual([]);
  });
  it('auto-separates the higher-id drone by 80 m', async () => {
    const sim = new DroneSim(2, 4);
    const [a, b] = sim.fleet;
    for (const s of [a, b]) {
      s.d.status = 'airborne'; s.d.mode = 'patrol'; s.d.altM = s.d.cmdAltM = 100;
      s.d.batteryPct = 100; s.d.speedMs = 15; s.d.lat = 50; s.d.zoneId = 'Z1';
    }
    a.d.lon = 30; a.d.headingDeg = 90;
    b.d.lon = 30.008; b.d.headingDeg = 270;
    const lost = SIM.lostProb; SIM.lostProb = 0;
    try {
      sim.start(() => {});
      await new Promise((resolve) => setTimeout(resolve, 1100));
      expect(b.d.sep).toBe(true);
      expect(b.d.cmdAltM - a.d.cmdAltM).toBe(80);
    } finally { sim.stop(); SIM.lostProb = lost; }
  });
});
