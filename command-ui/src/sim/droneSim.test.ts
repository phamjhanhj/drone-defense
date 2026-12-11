import { describe, expect, it } from 'vitest';
import { createFleet, SIM, stepDrone } from './droneSim';
import { distanceM, rng } from './geo';
import { DroneStore, alertsOf } from './store';
import { zoneById } from '../data/zones';

describe('stepDrone', () => {
  it('drone đang bay di chuyển đúng khoảng speed·dt và tiêu hao pin', () => {
    const [s] = createFleet(1, 3);
    s.d.batteryPct = 80;
    const before = { lat: s.d.lat, lon: s.d.lon };
    stepDrone(s, 1, rng(1), 0);
    const moved = distanceM(before, s.d);
    expect(moved).toBeGreaterThan(s.d.speedMs * 0.95);
    expect(moved).toBeLessThan(s.d.speedMs * 1.05);
    expect(s.d.batteryPct).toBeCloseTo(80 - SIM.drainPerSec, 5);
  });

  it('pin thấp → RTB, về tới căn cứ → standby, sạc đầy → airborne', () => {
    const [s] = createFleet(1, 5);
    s.d.batteryPct = SIM.rtbPct + 0.01;
    const r = rng(2);
    stepDrone(s, 1, r, 0);
    expect(s.d.status).toBe('rtb');
    for (let i = 0; i < 20000 && s.d.status === 'rtb'; i++) stepDrone(s, 1, r, i);
    expect(s.d.status).toBe('standby');
    expect(distanceM(s.d, zoneById(s.d.zoneId)!.base)).toBeLessThan(1);
    for (let i = 0; i < 1000 && s.d.status === 'standby'; i++) stepDrone(s, 1, r, i);
    expect(s.d.status).toBe('airborne');
  });

  it('drone mất liên lạc giữ nguyên vị trí và lastSeen rồi tự hồi phục', () => {
    const fleet = createFleet(4, 7);
    const s = fleet[3];
    expect(s.d.status).toBe('lost');
    const pos = { lat: s.d.lat, lon: s.d.lon }, seen = s.d.lastSeen;
    stepDrone(s, 1, rng(1), seen + 1000);
    expect(s.d.lat).toBe(pos.lat);
    expect(s.d.lastSeen).toBe(seen);
    for (let i = 0; i < 100 && s.d.status === 'lost'; i++) stepDrone(s, 1, rng(i), seen + i);
    expect(s.d.status).toBe('airborne');
  });

  it('drone tuần tra ở trong khu vực của mình', () => {
    const [s] = createFleet(1, 11);
    s.d.batteryPct = 100;
    const z = zoneById(s.d.zoneId)!;
    const r = rng(9);
    for (let i = 0; i < 600; i++) { s.d.status = 'airborne'; stepDrone(s, 1, r, i); }
    expect(distanceM(s.d, z.center)).toBeLessThan(z.radiusM * 1.6);
  });
});

describe('DroneStore', () => {
  it('đếm theo trạng thái và nội suy giữa 2 tick', () => {
    const fleet = createFleet(8, 7);
    const st = new DroneStore({ start() {}, stop() {} });
    st.ingest(fleet.map((s) => ({ ...s.d })), 0);
    const c = st.counts();
    expect(c.total).toBe(8);
    expect(c.lost).toBeGreaterThanOrEqual(1);
    expect(c.standby).toBeGreaterThanOrEqual(1);
    const a = st.get('D01')!;
    st.ingest([{ ...a, lat: a.lat + 0.01 }], 1000);
    expect(st.interp('D01', 1500)!.lat).toBeCloseTo(a.lat + 0.005, 6);
  });

  it('cảnh báo pin thấp và mất liên kết', () => {
    const [s] = createFleet(1, 1);
    expect(alertsOf({ ...s.d, batteryPct: 10 }).some((a) => a.level === 'crit')).toBe(true);
    expect(alertsOf({ ...s.d, status: 'lost' })[0].text).toMatch(/Mất liên kết/);
  });
});
