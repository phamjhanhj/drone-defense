import { describe, expect, it } from 'vitest';
import { CELL, computeCoverage } from './compute';

const zone = { id: 'Z', lat: 50, lon: 30, radiusM: 10_000 };

describe('computeCoverage', () => {
  it('không có mẫu → 0 %, mọi ô trong vòng là chỗ trống', () => {
    const [r] = computeCoverage({ zones: [zone], samples: new Float64Array(), cellM: 500 });
    expect(r.pct).toBe(0);
    expect(r.n).toBe(40);
    const gaps = r.mask.filter((v) => v === CELL.gap).length;
    // diện tích hình tròn / diện tích ô ≈ π·10² / 0,25 ≈ 1257
    expect(gaps).toBeGreaterThan(1200);
    expect(gaps).toBeLessThan(1320);
  });

  it('một vết quét ở tâm phủ đúng tỉ lệ diện tích', () => {
    const [r] = computeCoverage({ zones: [zone], samples: Float64Array.from([50, 30, 5_000]), cellM: 250 });
    // (5 km / 10 km)² = 25 %
    expect(r.pct).toBeGreaterThan(23);
    expect(r.pct).toBeLessThan(27);
  });

  it('mẫu ngoài khu vực không tính; nhiều mẫu chồng nhau không đếm hai lần', () => {
    const far = computeCoverage({ zones: [zone], samples: Float64Array.from([51, 31, 2_000]), cellM: 500 })[0];
    expect(far.pct).toBe(0);
    const dup = computeCoverage({ zones: [zone], samples: Float64Array.from([50, 30, 5_000, 50, 30, 5_000]), cellM: 250 })[0];
    const one = computeCoverage({ zones: [zone], samples: Float64Array.from([50, 30, 5_000]), cellM: 250 })[0];
    expect(dup.pct).toBeCloseTo(one.pct, 6);
  });

  it('hàng 0 của mặt nạ là phía Bắc', () => {
    // vết quét ở rìa Bắc khu vực
    const [r] = computeCoverage({ zones: [zone], samples: Float64Array.from([50 + 8_000 / 110_574, 30, 1_500]), cellM: 500 });
    const rowsCovered = [...Array(r.n).keys()].filter((row) => r.mask.slice(row * r.n, (row + 1) * r.n).includes(CELL.covered));
    expect(Math.max(...rowsCovered)).toBeLessThan(r.n / 2);
  });
});
