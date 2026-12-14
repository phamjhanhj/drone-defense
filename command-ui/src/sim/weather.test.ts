import { describe, expect, it } from 'vitest';
import { windAt } from './weather';
import { createFleet, stepDrone } from './droneSim';
import { rng } from './geo';
import { validate } from '../data/commands';

describe('thời tiết giả lập', () => {
  it('ổn định theo cùng khu vực và thời điểm, thay đổi chậm theo thời gian', () => {
    expect(windAt('Z1', 1_000_000)).toEqual(windAt('Z1', 1_000_000));
    expect(windAt('Z1', 1_000_000).dirDeg).not.toBe(windAt('Z1', 1_600_000).dirDeg);
  });
  it('tốc độ gió trong miền hỗ trợ', () => {
    for (let t = 0; t < 100_000_000; t += 1_000_000) {
      const w = windAt('Z4', t); expect(w.speedMs).toBeGreaterThanOrEqual(2); expect(w.speedMs).toBeLessThanOrEqual(16);
    }
  });
  it('gió tạo trôi vị trí theo hướng gió', () => {
    const [a] = createFleet(1, 3), b = { ...a, d: { ...a.d } };
    a.d.batteryPct = b.d.batteryPct = 90; a.d.mode = b.d.mode = 'goto';
    a.d.target = b.d.target = { lat: a.d.lat + 1, lon: a.d.lon };
    a.d.headingDeg = b.d.headingDeg = 0;
    stepDrone(a, 1, rng(4), 0);
    stepDrone(b, 1, rng(4), 0, { wind: { speedMs: 10, dirDeg: 90, gustMs: 0 } });
    expect(b.d.lon).toBeGreaterThan(a.d.lon);
  });
  it('launch từ mặt đất bị từ chối khi gió vượt giới hạn quad', () => {
    const [s] = createFleet(1, 2); s.d.type = 'Quadcopter X8'; s.d.status = 'standby'; s.d.mode = 'idle'; s.d.batteryPct = 90;
    expect(validate(s.d, { kind: 'launch' }, { windMs: 13 })).toMatch(/Gió/);
  });
});
