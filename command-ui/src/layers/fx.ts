/**
 * Hiệu ứng bản đồ — port rút gọn từ rassvet-tracker `eovi-demo/src/map/fx.ts`
 * (line, lbl, pulse, packets, outline, perFrame) + `sceneModels.ts` (orientHeading cho model GLB).
 */
import {
  ArcType,
  CallbackProperty,
  Cartesian2,
  Cartesian3,
  Color,
  ColorMaterialProperty,
  DistanceDisplayCondition,
  HorizontalOrigin,
  LabelStyle,
  Matrix3,
  PolylineGlowMaterialProperty,
  Quaternion,
  Transforms,
  type Entity,
  type EntityCollection,
} from 'cesium';

export const P = (lon: number, lat: number, h = 0) => Cartesian3.fromDegrees(lon, lat, h);

/** Giá trị cố định trong một frame (các CallbackProperty liên quan luôn nhất quán, vd hai bán trục ellipse). */
export function perFrame<T>(fn: () => T): (time?: { dayNumber: number; secondsOfDay: number }) => T {
  let k1 = NaN, k2 = NaN, v: T;
  return (time) => {
    if (!time) return fn();
    if (time.dayNumber !== k1 || time.secondsOfDay !== k2) { k1 = time.dayNumber; k2 = time.secondsOfDay; v = fn(); }
    return v!;
  };
}

export function line(ec: EntityCollection, pos: Cartesian3[], col: Color, width = 2, glow = 0, far?: number): Entity {
  return ec.add({
    polyline: {
      positions: pos,
      width,
      material: glow ? new PolylineGlowMaterialProperty({ glowPower: glow, color: col }) : new ColorMaterialProperty(col),
      arcType: ArcType.NONE,
      distanceDisplayCondition: far ? new DistanceDisplayCondition(0, far) : undefined,
    },
  });
}

export function lbl(ec: EntityCollection, pos: Cartesian3, text: string, col: Color, o: { dx?: number; dy?: number; size?: number; font?: 'mono' | 'head'; center?: boolean; far?: number; near?: number } = {}): Entity {
  const family = o.font === 'head' ? '"Rajdhani"' : '"JetBrains Mono"';
  return ec.add({
    position: pos,
    label: {
      text, font: `600 ${o.size ?? 12}px ${family}`, fillColor: col, outlineColor: Color.BLACK, outlineWidth: 4,
      style: LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cartesian2(o.dx ?? 0, o.dy ?? 0),
      horizontalOrigin: o.center ? HorizontalOrigin.CENTER : HorizontalOrigin.LEFT,
      distanceDisplayCondition: new DistanceDisplayCondition(o.near ?? 0, o.far ?? Number.POSITIVE_INFINITY),
    },
  });
}

/**
 * 3 vòng xung lan toả lệch pha, mờ dần. `h`: độ cao cố định hoặc hàm (vd mặt đất khi bật địa hình — ellipse động không
 * clamp được xuống địa hình nên đặt ở độ cao). `alpha`: hệ số độ mờ của lớp.
 */
export function pulse(ec: EntityCollection, lon: number, lat: number, r: number, col: Color, h: number | (() => number) = 0, period = 2400, show?: () => boolean, alpha: () => number = () => 1): Entity[] {
  const out: Entity[] = [];
  const hF = typeof h === 'function' ? h : () => h;
  for (let i = 0; i < 3; i++) {
    const t = perFrame(() => ((performance.now() / period) + i / 3) % 1);
    const rad = new CallbackProperty((time) => Math.max(1, r * t(time as any)), false);
    out.push(ec.add({
      position: P(lon, lat, hF()),
      ellipse: {
        semiMajorAxis: rad as any, semiMinorAxis: rad as any, height: new CallbackProperty(hF, false) as any,
        material: new ColorMaterialProperty(new CallbackProperty((time) => col.withAlpha(0.22 * (1 - t(time as any)) * alpha()), false) as any),
        show: show ? (new CallbackProperty(() => show(), false) as any) : true,
        distanceDisplayCondition: new DistanceDisplayCondition(0, 2.5e6),
      },
    }));
  }
  return out;
}

/** Chấm sáng chạy dọc đoạn a→b (a, b động) — minh hoạ đường truyền dữ liệu. */
export function packets(
  ec: EntityCollection,
  aF: () => Cartesian3 | undefined,
  bF: () => Cartesian3 | undefined,
  n: number,
  col: Color = Color.WHITE,
  size = 5,
  period = 1500,
  show?: () => boolean,
): Entity[] {
  const out: Entity[] = [];
  for (let i = 0; i < n; i++) {
    const scratch = new Cartesian3();
    const phase = () => ((performance.now() / period) + i / n) % 1;
    out.push(ec.add({
      position: new CallbackProperty(() => {
        const a = aF(), b = bF();
        return a && b ? Cartesian3.lerp(a, b, phase(), scratch) : undefined;
      }, false) as any,
      point: {
        pixelSize: size,
        color: new CallbackProperty(() => { const t = phase(); return col.withAlpha(Math.min(1, t * 6, (1 - t) * 6)); }, false) as any,
        show: new CallbackProperty(() => !show || show(), false) as any,
      },
    }));
  }
  return out;
}

/** Viền một feature GeoJSON (Polygon/MultiPolygon) ở độ cao cố định. */
export function outline(ec: EntityCollection, geom: { type: string; coordinates: any }, col: Color, h = 3000, w = 3, glow = 0, minLen = 30) {
  const polys = geom.type === 'MultiPolygon' ? geom.coordinates : [geom.coordinates];
  for (const p of polys) {
    if (p[0].length < minLen) continue;
    line(ec, p[0].map((c: number[]) => P(c[0], c[1], h)), col, w, glow);
  }
}

/**
 * Quaternion cho model GLB (eovi-demo `sceneModels.orientHeading`): mũi theo hướng la bàn, thân thẳng theo pháp tuyến.
 * ModelGraphics đổi trục glTF → Cesium: glTF +X (mũi) → +Y cục bộ, +Y (lên) → +Z, +Z (phải) → +X.
 */
export function orientHeading(pos: Cartesian3, headingDeg: number, result = new Quaternion()): Quaternion {
  const enu = Transforms.eastNorthUpToFixedFrame(pos);
  const h = (headingDeg * Math.PI) / 180;
  const east = new Cartesian3(enu[0], enu[1], enu[2]), north = new Cartesian3(enu[4], enu[5], enu[6]);
  const up = new Cartesian3(enu[8], enu[9], enu[10]);
  const fwd = Cartesian3.add(Cartesian3.multiplyByScalar(north, Math.cos(h), new Cartesian3()), Cartesian3.multiplyByScalar(east, Math.sin(h), new Cartesian3()), new Cartesian3());
  const right = Cartesian3.cross(fwd, up, new Cartesian3());
  const m = new Matrix3(right.x, fwd.x, up.x, right.y, fwd.y, up.y, right.z, fwd.z, up.z);
  return Quaternion.fromRotationMatrix(m, result);
}
