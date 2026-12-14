import { describe, expect, it } from 'vitest';
import type { Drone } from '../data/types';
import { createFleet } from './droneSim';
import { distanceM } from './geo';
import { DroneStore, HISTORY_MS, REPLAY_BLOCK, spreadTargets } from './store';
import type { CmdResult, Command } from '../data/commands';

const noop = { start() {}, stop() {}, send: async (): Promise<CmdResult> => ({ ok: true, code: 'ack' }) };
const T0 = 1_700_000_000_000;

function feed(st: DroneStore, n: number, step = 1000) {
  const fleet = createFleet(3, 7, undefined, T0);
  for (let i = 0; i < n; i++) {
    // each frame shifts the drone north by 0.001° to test interpolation / trail
    const list: Drone[] = fleet.map((s) => ({ ...s.d, status: 'airborne', lat: s.d.lat + i * 0.001, lastSeen: T0 + i * step }));
    st.ingest(list, i * step, T0 + i * step);
  }
  return fleet;
}

describe('DroneStore · history & REPLAY', () => {
  it('LIVE by default; setTime enters REPLAY and returns the right frame', () => {
    const st = new DroneStore(noop);
    const fleet = feed(st, 10);
    expect(st.live).toBe(true);
    st.setTime(T0 + 3_500);
    expect(st.live).toBe(false);
    expect(st.get('D01')!.lat).toBeCloseTo(fleet[0].d.lat + 0.003, 9);
    expect(st.now()).toBe(T0 + 3_500);
  });

  it('interpolates between 2 frames during REPLAY', () => {
    const st = new DroneStore(noop);
    const fleet = feed(st, 10);
    st.setTime(T0 + 4_250);
    expect(st.interp('D01')!.lat).toBeCloseTo(fleet[0].d.lat + 0.00425, 9);
  });

  it('setTime past end of history or null → back to LIVE; before start → clamped to first frame', () => {
    const st = new DroneStore(noop);
    feed(st, 5);
    st.setTime(T0 + 999_999);
    expect(st.live).toBe(true);
    st.setTime(T0 - 50_000);
    expect(st.now()).toBe(T0);
    st.setTime(null);
    expect(st.live).toBe(true);
  });

  it('REPLAY trail is taken from history up to the viewed time', () => {
    const st = new DroneStore(noop);
    feed(st, 20);
    st.setTime(T0 + 5_000);
    expect(st.trail('D01')).toHaveLength(6);
  });

  it('history is trimmed by HISTORY_MS', () => {
    const st = new DroneStore(noop);
    feed(st, 5, HISTORY_MS / 2);
    expect(st.history.length).toBe(3);
  });

  it('scanSamples: each drone scanning in the window → 3 numbers [lat, lon, radius]', () => {
    const st = new DroneStore(noop);
    feed(st, 10);
    // view at a time within history (≥ last frame is already LIVE): window [4.5 s; 8.5 s] contains frames 5…8 + frame 4 (≤ 4.5 s)
    st.setTime(T0 + 8_500);
    expect(st.scanSamples(4_000).length).toBe(5 * 3 * 3);
  });

  it('series returns 5-second telemetry samples and uses the viewed replay frame', () => {
    const st = new DroneStore(noop); const fleet = feed(st, 12, 1000);
    st.setTime(T0 + 10_500);
    const series = st.series('D01', 'batteryPct', 10_000, 5000);
    expect(series.length).toBe(3);
    expect(series[0].v).toBe(fleet[0].d.batteryPct);
    expect(series.at(-1)!.t).toBe(T0 + 10_500);
  });
});

describe('DroneStore · commands', () => {
  it('send logs pending → result; group goto spreads in a ring around the target', async () => {
    const sent: [string, Command][] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const st = new DroneStore({
      start() {}, stop() {},
      send: async (id, c) => { sent.push([id, c]); await gate; return id === 'D02' ? { ok: false, code: 'timeout' } : { ok: true, code: 'ack' }; },
    });
    feed(st, 2);
    const p = st.send(['D01', 'D02', 'D03'], { kind: 'goto', lat: 50, lon: 30 });
    expect(st.cmdLog.get('D01')![0].state).toBe('pending');
    expect(st.pending('D01')).toBe(true);
    release();
    const res = await p;
    expect(res.map((e) => e.state)).toEqual(['ack', 'timeout', 'ack']);
    expect(st.pending('D01')).toBe(false);
    for (const [, c] of sent) expect(distanceM({ lat: 50, lon: 30 }, { lat: c.lat!, lon: c.lon! })).toBeCloseTo(400, -1);
  });

  it('REPLAY → commands are not sent', async () => {
    let calls = 0;
    const st = new DroneStore({ ...noop, send: async () => { calls++; return { ok: true, code: 'ack' }; } });
    feed(st, 5);
    st.setTime(T0 + 1_000);
    const [e] = await st.send(['D01'], { kind: 'rtb' });
    expect(e.state).toBe('rejected');
    expect(e.reason).toBe(REPLAY_BLOCK);
    expect(calls).toBe(0);
  });

  it('spreadTargets: n points ~400 m from the centre, a single point is the exact centre', () => {
    const c = { lat: 48, lon: 35 };
    expect(spreadTargets(c, 1)).toEqual([c]);
    const pts = spreadTargets(c, 5);
    expect(pts).toHaveLength(5);
    for (const p of pts) expect(distanceM(c, p)).toBeCloseTo(400, -1);
  });
});
