import { describe, expect, it } from 'vitest';
import type { Drone } from '../data/types';
import { createFleet } from './droneSim';
import { DroneStore, HISTORY_MS } from './store';

const noop = { start() {}, stop() {} };
const T0 = 1_700_000_000_000;

function feed(st: DroneStore, n: number, step = 1000) {
  const fleet = createFleet(3, 7, undefined, T0);
  for (let i = 0; i < n; i++) {
    // mỗi khung dịch drone lên Bắc 0,001° để kiểm tra nội suy / vệt bay
    const list: Drone[] = fleet.map((s) => ({ ...s.d, status: 'airborne', lat: s.d.lat + i * 0.001, lastSeen: T0 + i * step }));
    st.ingest(list, i * step, T0 + i * step);
  }
  return fleet;
}

describe('DroneStore · lịch sử & REPLAY', () => {
  it('LIVE mặc định; setTime vào REPLAY, trả dữ liệu đúng khung', () => {
    const st = new DroneStore(noop);
    const fleet = feed(st, 10);
    expect(st.live).toBe(true);
    st.setTime(T0 + 3_500);
    expect(st.live).toBe(false);
    expect(st.get('D01')!.lat).toBeCloseTo(fleet[0].d.lat + 0.003, 9);
    expect(st.now()).toBe(T0 + 3_500);
  });

  it('nội suy giữa 2 khung khi REPLAY', () => {
    const st = new DroneStore(noop);
    const fleet = feed(st, 10);
    st.setTime(T0 + 4_250);
    expect(st.interp('D01')!.lat).toBeCloseTo(fleet[0].d.lat + 0.00425, 9);
  });

  it('setTime vượt cuối lịch sử hoặc null → về LIVE; trước đầu → kẹp về khung đầu', () => {
    const st = new DroneStore(noop);
    feed(st, 5);
    st.setTime(T0 + 999_999);
    expect(st.live).toBe(true);
    st.setTime(T0 - 50_000);
    expect(st.now()).toBe(T0);
    st.setTime(null);
    expect(st.live).toBe(true);
  });

  it('vệt bay REPLAY lấy từ lịch sử tới thời điểm xem', () => {
    const st = new DroneStore(noop);
    feed(st, 20);
    st.setTime(T0 + 5_000);
    expect(st.trail('D01')).toHaveLength(6);
  });

  it('lịch sử cắt theo HISTORY_MS', () => {
    const st = new DroneStore(noop);
    feed(st, 5, HISTORY_MS / 2);
    expect(st.history.length).toBe(3);
  });

  it('scanSamples: mỗi drone đang quét trong cửa sổ → 3 số [lat, lon, bán kính]', () => {
    const st = new DroneStore(noop);
    feed(st, 10);
    // xem tại thời điểm trong lịch sử (≥ khung cuối thì đã là LIVE): cửa sổ [4,5 s; 8,5 s] chứa khung 5…8 + khung 4 (≤ 4,5 s)
    st.setTime(T0 + 8_500);
    expect(st.scanSamples(4_000).length).toBe(5 * 3 * 3);
  });
});
