import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { applyCommand, createFleet, DroneSim, SIM, stepDrone } from './droneSim';
import { validate } from '../data/commands';
import { destination, distanceM, rng } from './geo';
import { DroneStore, alertsOf } from './store';
import { zoneById } from '../data/zones';

describe('stepDrone', () => {
  it('airborne drone moves by speed·dt and drains battery', () => {
    const [s] = createFleet(1, 3);
    s.d.batteryPct = 80;
    const before = { lat: s.d.lat, lon: s.d.lon };
    stepDrone(s, 1, rng(1), 0);
    const moved = distanceM(before, s.d);
    expect(moved).toBeGreaterThan(s.d.speedMs * 0.95);
    expect(moved).toBeLessThan(s.d.speedMs * 1.05);
    expect(s.d.batteryPct).toBeCloseTo(80 - SIM.drainPerSec, 5);
  });

  it('low battery → RTB, reaching base → standby, fully charged → airborne', () => {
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

  it('drone with lost link keeps position and lastSeen, then recovers (too long → failsafe RTB)', () => {
    const fleet = createFleet(4, 7);
    const s = fleet[3];
    expect(s.d.status).toBe('lost');
    const pos = { lat: s.d.lat, lon: s.d.lon }, seen = s.d.lastSeen;
    stepDrone(s, 1, rng(1), seen + 1000);
    expect(s.d.lat).toBe(pos.lat);
    expect(s.d.lastSeen).toBe(seen);
    for (let i = 0; i < 100 && s.d.status === 'lost'; i++) stepDrone(s, 1, rng(i), seen + i);
    // lost 45 s > failsafeSec → returns automatically
    expect(s.d.status).toBe('rtb');
    expect(s.d.mode).toBe('rtb');
  });

  it('short link loss → recovers and keeps flying', () => {
    const s = createFleet(4, 7)[3];
    s.lostLeft = 5;
    for (let i = 0; i < 10 && s.d.status === 'lost'; i++) stepDrone(s, 1, rng(i), i);
    expect(s.d.status).toBe('airborne');
  });

  it('drone patrols within its own zone', () => {
    const [s] = createFleet(1, 11);
    s.d.batteryPct = 100;
    const z = zoneById(s.d.zoneId)!;
    const r = rng(9);
    for (let i = 0; i < 600; i++) { s.d.status = 'airborne'; stepDrone(s, 1, r, i); }
    expect(distanceM(s.d, z.center)).toBeLessThan(z.radiusM * 1.6);
  });
});

describe('commands', () => {
  // disable random link loss so results don't depend on the rng
  const lostProb = SIM.lostProb;
  beforeAll(() => { SIM.lostProb = 0; });
  afterAll(() => { SIM.lostProb = lostProb; });
  afterEach(() => { vi.useRealTimers(); });

  it('FLY TO POINT: on arrival switches to hold position', () => {
    const [s] = createFleet(1, 3);
    s.d.batteryPct = 100;
    const target = destination(s.d, 90, 3000);
    const cmd = { kind: 'goto' as const, ...target };
    expect(validate(s.d, cmd)).toBeNull();
    const r = rng(4);
    applyCommand(s, cmd, r);
    expect(s.d.mode).toBe('goto');
    for (let i = 0; i < 600 && s.d.mode === 'goto'; i++) stepDrone(s, 1, r, i);
    expect(s.d.mode).toBe('hold');
    expect(distanceM(s.d, target)).toBeLessThan(SIM.reachM + 50);
    // hold position: still near the target after 2 minutes
    for (let i = 0; i < 120; i++) stepDrone(s, 1, r, i);
    expect(distanceM(s.d, target)).toBeLessThan(SIM.orbitM * 2);
  });

  it('EMERGENCY LAND → LANDED, no auto launch; LAUNCH needs battery ≥ 30%', () => {
    const [s] = createFleet(1, 3);
    s.d.batteryPct = 80;
    const r = rng(5);
    applyCommand(s, { kind: 'land' }, r);
    for (let i = 0; i < 2000 && s.d.status !== 'landed'; i++) stepDrone(s, 1, r, i);
    expect(s.d.status).toBe('landed');
    const bat = s.d.batteryPct;
    for (let i = 0; i < 300; i++) stepDrone(s, 1, r, i);
    expect(s.d.status).toBe('landed');
    expect(s.d.batteryPct).toBe(bat);
    expect(validate({ ...s.d, batteryPct: 20 }, { kind: 'launch' })).toMatch(/Battery/);
    expect(validate(s.d, { kind: 'launch' })).toBeNull();
    applyCommand(s, { kind: 'launch' }, r);
    for (let i = 0; i < 30; i++) stepDrone(s, 1, r, i);
    expect(s.d.status).toBe('airborne');
    expect(s.d.altM).toBeGreaterThan(10);
  });

  it('REASSIGN ZONE changes zoneId and mission id; altitude outside limits is rejected', () => {
    const [s] = createFleet(1, 3);
    s.d.batteryPct = 80;
    const other = s.d.zoneId === 'Z2' ? 'Z3' : 'Z2';
    expect(validate(s.d, { kind: 'reassign', zoneId: s.d.zoneId })).toMatch(/Already assigned/);
    applyCommand(s, { kind: 'reassign', zoneId: other }, rng(1));
    expect(s.d.zoneId).toBe(other);
    expect(s.d.missionId.startsWith(`M-${other}-`)).toBe(true);
    expect(validate(s.d, { kind: 'alt', altM: 99_999 })).toMatch(/limits/);
  });

  it('DroneSim.send: ACK after latency; drone with lost link → timeout', async () => {
    vi.useFakeTimers();
    const sim = new DroneSim(4, 7);
    sim.fleet[0].d.batteryPct = 80;
    const ok = sim.send('D01', { kind: 'hold' });
    await vi.advanceTimersByTimeAsync(SIM.latencyMs[1]);
    expect(await ok).toEqual({ ok: true, code: 'ack' });
    expect(sim.fleet[0].d.mode).toBe('hold');

    expect(sim.fleet[3].d.status).toBe('lost');
    let res: unknown = null;
    void sim.send('D04', { kind: 'rtb' }).then((x) => { res = x; });
    await vi.advanceTimersByTimeAsync(SIM.latencyMs[1]);
    expect(res).toBeNull();
    await vi.advanceTimersByTimeAsync(5000);
    expect(res).toMatchObject({ ok: false, code: 'timeout' });
  });
});

describe('DroneStore', () => {
  it('counts by status and interpolates between 2 ticks', () => {
    const fleet = createFleet(8, 7);
    const st = new DroneStore({ start() {}, stop() {}, send: async () => ({ ok: true, code: 'ack' }) });
    st.ingest(fleet.map((s) => ({ ...s.d })), 0);
    const c = st.counts();
    expect(c.total).toBe(8);
    expect(c.lost).toBeGreaterThanOrEqual(1);
    expect(c.standby).toBeGreaterThanOrEqual(1);
    const a = st.get('D01')!;
    st.ingest([{ ...a, lat: a.lat + 0.01 }], 1000);
    expect(st.interp('D01', 1500)!.lat).toBeCloseTo(a.lat + 0.005, 6);
  });

  it('low battery and link lost alerts', () => {
    const [s] = createFleet(1, 1);
    expect(alertsOf({ ...s.d, batteryPct: 10 }).some((a) => a.level === 'crit')).toBe(true);
    expect(alertsOf({ ...s.d, status: 'lost' })[0].text).toMatch(/Link lost/);
  });
});
