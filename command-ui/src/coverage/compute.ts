/**
 * Độ phủ cảm biến theo khu vực (code thuần — chạy trong Web Worker và trong test).
 * Mỗi khu vực tròn chia lưới ô vuông `cellM` (mặt phẳng địa phương quanh tâm). Một ô "đã quét" nếu tâm ô nằm trong vết quét
 * của ít nhất một mẫu (vị trí drone đang quét trong cửa sổ thời gian). Kết quả: % diện tích đã quét + mặt nạ ô để tô bản đồ.
 * Ý tưởng như `eovi-demo/src/coverage/` (lưới ô + worker), mô hình khác (vết quét drone thay vì tầm nhìn vệ tinh).
 */

export interface CoverZone { id: string; lat: number; lon: number; radiusM: number }
export interface CoverJob { zones: CoverZone[]; /** [lat, lon, bánKính, …] */ samples: Float64Array; cellM: number }

export const CELL = { outside: 0, gap: 1, covered: 2 } as const;

export interface CoverResult {
  id: string;
  /** % diện tích khu vực đã quét (0…100) */
  pct: number;
  /** số ô mỗi cạnh lưới (n × n) */
  n: number;
  /** khung lưới (độ) */
  west: number; south: number; east: number; north: number;
  /** mặt nạ n × n, hàng 0 = phía BẮC (đúng thứ tự vẽ canvas): CELL.* */
  mask: Uint8Array;
}

const M_PER_DEG_LAT = 110_574;
const mPerDegLon = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180);

export function computeCoverage(job: CoverJob): CoverResult[] {
  const { zones, samples, cellM } = job;
  return zones.map((z) => {
    const n = Math.max(2, Math.ceil((2 * z.radiusM) / cellM));
    const half = (n * cellM) / 2;
    const kx = mPerDegLon(z.lat);
    const mask = new Uint8Array(n * n);
    let inside = 0;
    // ô (r, c): tâm x = −half + (c + .5)·cell (Đông), y = half − (r + .5)·cell (Bắc)
    for (let r = 0; r < n; r++) {
      const y = half - (r + 0.5) * cellM;
      for (let c = 0; c < n; c++) {
        const x = -half + (c + 0.5) * cellM;
        if (x * x + y * y <= z.radiusM * z.radiusM) { mask[r * n + c] = CELL.gap; inside++; }
      }
    }
    let covered = 0;
    for (let i = 0; i + 2 < samples.length; i += 3) {
      const sx = (samples[i + 1] - z.lon) * kx, sy = (samples[i] - z.lat) * M_PER_DEG_LAT, sr = samples[i + 2];
      if (Math.hypot(sx, sy) > z.radiusM + sr) continue;
      const c0 = Math.max(0, Math.floor((sx - sr + half) / cellM)), c1 = Math.min(n - 1, Math.floor((sx + sr + half) / cellM));
      const r0 = Math.max(0, Math.floor((half - (sy + sr)) / cellM)), r1 = Math.min(n - 1, Math.floor((half - (sy - sr)) / cellM));
      for (let r = r0; r <= r1; r++) {
        const y = half - (r + 0.5) * cellM;
        for (let c = c0; c <= c1; c++) {
          const k = r * n + c;
          if (mask[k] !== CELL.gap) continue;
          const x = -half + (c + 0.5) * cellM;
          if ((x - sx) ** 2 + (y - sy) ** 2 <= sr * sr) { mask[k] = CELL.covered; covered++; }
        }
      }
    }
    return {
      id: z.id,
      pct: inside ? (100 * covered) / inside : 0,
      n,
      west: z.lon - half / kx, east: z.lon + half / kx,
      south: z.lat - half / M_PER_DEG_LAT, north: z.lat + half / M_PER_DEG_LAT,
      mask,
    };
  });
}
