// BORDER WATCH — mọi hằng số cân chỉnh (GDD §4–§8). Chỉnh ở đây, không sửa logic.
// Đơn vị: mét, giây, °C. Trục: Y lên; biên giới chạy dọc trục X tại z = 0; phía "nhà" là z > 0.

export const WORLD = {
  SIZE: 1600,                 // terrain 1600 × 1600 m, tâm ở gốc toạ độ
  MAX_HEIGHT: 60,
  BORDER_Z: 0,
  POST_SPACING: 150,          // cột mốc
  FENCE_Z: 12,                // hàng rào dây thép phía nhà
  TARGET: { x: 420, z: -55 }, // vị trí xe tăng (y lấy từ heightAt); mũi xe hướng về +Z (về phía biên)
  TARGET_FLAT_RADIUS: 16,     // hull sits level; no plateau clearing
  FOG_DENSITY: 0.0005,        // scene fog; the far-ground ring additionally fades to the sky-dome haze (atmosphere.js)
  SUN_ELEVATION_DEG: 45,
  SUN_AZIMUTH_DEG: 210,       // nắng từ phía sau-phải khi bay +X
};

export const THERMAL = {
  T_AMBIENT: 14,
  TAU: 450,                   // suy hao khí quyển: T_app = Ta + (T - Ta)·exp(-d/TAU)
  T_LO: 8, T_HI: 60, GAMMA: 0.8,
  NETD: 0.02,                 // noise
  TANK: { engine_deck: 78, exhaust: 64, running_gear: 28, crack: 28, hull: 16, turret: 17, hatch: 24, mg: 15, barrel: 13, net: 13 },
  // TREE: canopy 0.8 °C cooler than the ground (14) -> ~10 % dimmer in ironbow: mid-violet silhouettes that stay readable against the
  // ground (was 13 for trees = 13 % dimmer; 13.4 was tried: 5 % dimmer, trees vanish). Used for trees, ferns, shrubs, grass.
  TREE: 13.2, GROUND: 14, ROCK: 12.5, POST: 13, SKY: -20,
};

// Hold / photo stand ~33 m → q≈0.94: 3D+IR+template ≥ CLASSIFIED_AT 0.85.
export const QUALITY = { D_MIN: 20, D_MAX: 250, FLOOR: 0.15 };
export const q = (d) => Math.min(1, Math.max(QUALITY.FLOOR, (QUALITY.D_MAX - d) / (QUALITY.D_MAX - QUALITY.D_MIN)));

export const ATR = {
  BASE: 0.15, W3D: 0.45, WLD: 0, WIR: 0.40, // M1.3: không còn LIDAR, trọng số chia lại cho 3D + IR
  TEMPLATE_BONUS: 0.11,
  DEFECT_BASE: 0.55, DEFECT_W: 0.42, // M1.5: conf vết nứt = BASE + W·q(range lúc chụp)
  EST_FACTOR: 0.6,            // B4: BASE + EST_FACTOR·(W3D+WLD+WIR)·q(d)
  CREW_BASE: 0.5, CREW_W: 0.36, CREW_DT: 50, CREW_EXHAUST_BONUS: 0.05, CREW_HATCH_BONUS: 0.06,
  INCONCLUSIVE_BELOW: 0.6, CLASSIFIED_AT: 0.85,
  CANDIDATES_FAR: [['TRUCK', 0.34], ['TRACKED VEH', 0.29], ['DEBRIS', 0.22]],
};

export const LIDAR = {
  DURATION: 6, CHANNELS: 80, RAYS_TOTAL: 19200, MAX_POINTS: 60000, PASS: 0.75, NET_PASS: 0.5, CROWN_BASE: 1.05, CROWN_INFLATE: 1.6,
  SIGMA_MIN: 0.05, SIGMA_K: 0.6, SPAN_M: 14, MIN_HALF_DEG: 1.5, TREE_RADIUS: 140, BEAM_LIFE: 0.1,
};
export const XRAY = { FADE_S: 0.6, CANOPY_OPACITY: 0.12 };
export const SCAN3D = { NOISE_AMP: 0.35, DURATION: 3 }; // nhiễu nhỏ: mesh quét bám sát thân xe

export const CAMERA = {
  FOV_1X: 50, ZOOM_MIN: 1, ZOOM_MAX: 12, ZOOM_STEP: 1.25,
  PAN_YAW_DEG: 20, PAN_PITCH_DEG: 12, SLEW_TIME: 1.2,
  NEAR: 0.5, FAR: 4000,
  // View FPV (mặc định) / THIRD (phím V hoặc `?view=third`). Zoom theo nấc chỉ ở FPV.
  DRONE_SCALE: 1.6,
  THIRD_HFOV: 70, THIRD_FRAME_S: 1.5,
  THIRD: { back: 12, up: 5, lookAhead: 60, lookDown: 16, frameBack: 10, frameUp: 2.5 }, // M1.4: nhìn xa hơn khi bay nhanh
  FPV_HFOV: 95, FPV_PITCH_DEG: 10, FPV_NOSE: 0.6, FPV_ZOOMS: [1, 3, 10],
  FPV_PROP: { x: 0.7, y: 0.41, z: -0.9, r: 0.3, tilt: 0.35 }, // 2 cánh quạt trước (toạ độ camera)
};

// Ingress → bay cao tìm vết xích → áp sát → men theo vết → hold at the photo stand (SCAN + PHOTO).
export const FLIGHT = {
  INGRESS_SPEED: 60, INGRESS_ALT: 30,
  DISCOVERY_ALT: 110,         // m AGL: bay cao để nhìn thấy vệt bánh xích
  SPOT_DX: -250,              // bắt đầu nhận diện vết xích (x so với TARGET)
  SPOT_END_DX: -140,          // kết thúc rail tìm vết (x so với TARGET)
  INGRESS_START: { dx: -480, dz: -35 }, // so với TARGET; flight line z = TARGET.z - 35
  DETECT_RANGE: 220,
  INSPECT_SPEED: 20,          // m/s: tốc độ sau phát hiện, giữ qua các beat men theo vết xích
  CONTACT_PASS_DX: -100,      // CONTACT kéo dài tới x = TARGET.x + dx rồi divert vào miệng khe
  HIDE_R: 9,                  // no trunks inside 9 m of the hull; surrounding crowns overhang it
  CAMO_R: 120,                // full-height camo ring out to here
  HOLD_R: 33, HOLD_ALT: 6,    // slant ~33 m at the photo stand, AGL under the crowns
  PHOTO_STAND: { dx: 32, dz: -6 }, // same as GAP HOLD; scan / IR / four frames share this spot
  PHOTO_ALT: 6,
  CLOSE_TIME: 4,
  SHOT_SETTLE: 0.5, SHOT_ANALYZE: 0.8,
  SHOT_TIME: 0.55,            // sequential shutters from the frozen photo stand
  SHOT_TIME_FIRST: 1.0,       // ảnh TRACKS đầu tiên chậm hơn để người xem kịp đọc
};

// Hai vệt bánh xích trên mặt đất, đi theo GAP.PTS (một nguồn với ray bay + mask cây).
export const TRACK = {
  GAUGE: 1.8,                 // khoảng cách hai rãnh (m)
  RUT_W: 0.55,                // rộng mỗi rãnh (m)
  STEP: 2,                    // bước lấy mẫu polyline (m)
  Y: 0.05,                    // nhấc lên khỏi mặt đất để tránh z-fighting
  END_R: 5.5,                 // cắt vết xích trước thân xe
};

// Đường tâm vết bánh xích (offset từ TARGET). Dùng chung cho mesh vết, ray bay và mask cây.
// Điểm 0 nối ra đường đất; các điểm giữa uốn trong rừng; 6 = SIGHT, 7 = HOLD/photo stand.
export const GAP = {
  WIDTH: 8,                   // trunk-to-trunk along the polyline only. Half-width 4 m
  SLOT_HALF: 6.5,             // trunk exclusion along the HOLD→HIDE_R segment only
  SIGHT_F: 0.6,               // log "VEHICLE IN SIGHT" ở 60% chiều dài hành lang
  STOP_DIST: 18,              // m: hãm tốc về 0 trước điểm HOLD (không dừng đột ngột)
  AGL0: 12, AGL1: 10,         // AGL along the trail, descending to HOLD_ALT
  PTS: [
    { dx: -100, dz: -75 },    // 0 mouth: vết xích từ đường đất world ~(320,-130)
    { dx: -80, dz: -110 },    // 1 cú ngoặt đầu, nhìn rõ từ trên cao
    { dx: -30, dz: -125 },    // 2 vào sâu rừng
    { dx: 20, dz: -100 },     // 3
    { dx: 50, dz: -70 },      // 4
    { dx: 60, dz: -45 },      // 5 vẫn bị tán che
    { dx: 45, dz: -25 },      // 6 SIGHT, ngoặt cuối
    { dx: 32, dz: -6 },       // 7 HOLD = PHOTO_STAND, slant ~33 m
  ],
  SIGHT_I: 6,
  HOLD_I: 7,
};

function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, dd = dx * dx + dz * dz || 1;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / dd));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

function spokeInner(p, target) {
  const hr = Math.hypot(p.dx, p.dz) || 1;
  const s = FLIGHT.HIDE_R / hr;
  return { x: target.x + p.dx * s, z: target.z + p.dz * s };
}

/** World-space polyline for the weave corridor (mouth → hold). */
export function gapMaskPts(target = WORLD.TARGET) {
  return GAP.PTS.map((p) => ({ x: target.x + p.dx, z: target.z + p.dz }));
}

/** Horizontal distance from (x,z) to the weave polyline (not the east slot). */
export function gapDist(x, z, target = WORLD.TARGET) {
  const pts = gapMaskPts(target);
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, segDist(x, z, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z));
  return best;
}

/** Horizontal distance to the HOLD→HIDE_R segment (no long sight/hold spokes). */
export function slotDist(x, z, target = WORLD.TARGET) {
  const p = GAP.PTS[GAP.HOLD_I], inner = spokeInner(p, target);
  return segDist(x, z, target.x + p.dx, target.z + p.dz, inner.x, inner.z);
}

export const TIMING = {
  B7_HOLD_TIME: 15, B7_REMIND: 5,
  B7_ALERT_TIME: 8,
  CLASSIFIED_HOLD: 2, HOTSPOT_HOLD: 2, IR_ANALYSIS: 3,
  CLOCK_START: 13 * 3600 + 20 * 60, // 13:20:00 (ban ngày, M1.1)
};

// IMAGE REVIEW: negative SCAN+STAMP = 2.7 s; positive SCAN_DEFECT+ZOOM+TRACE+HOLD = 8.5 s.
export const REVIEW = {
  SCAN: 1.6, SCAN_DEFECT: 3.4, STAMP: 1.1, ZOOM: 1.1, TRACE: 1.5, HOLD: 2.5,
};

// M1.6 — nhánh ENGAGE: close in, smoke (tank holds), thermal, reconstructed frame, mark crack, throw tracking bug.
// Vị trí bug/vết nứt lấy động từ part `crack`. Xe không chạy; không mất bbox / không re-lock.
export const ENGAGE = {
  APPROACH_TIME: 4.0, APPROACH_RH: 26, APPROACH_ALT: 14, // 25–30 m from tank
  SMOKE_TIME: 2.5,
  SMOKE_INTERVAL: 0.1,                  // giây giữa 2 cụm khói
  HEAT_TIME: 2.5,
  FRAME_TIME: 2.0,
  MARK_TIME: 2.0,
  DIVE_TIME: 2.2,
  DIVE_HOLD: 1.1,                       // pause one beat at the release point
  RELEASE_OUT: 6, RELEASE_UP: 4,        // short approach: ~6 m out, 4 m up
  WIND_SPEED: 4.2, WIND_DIR_DEG: 318,   // gió thổi TỚI 318° (quy ước: 0° = +X, ngược chiều kim đồng hồ trên mặt phẳng XZ)
  DRIFT_M: 2.0,                         // độ trôi gió (throwBug); không hiện panel / đường rơi
  BUG_FLIGHT: 0.9, BUG_HOLD: 3.5, // đứng yên quan sát sau khi bọ dính (tính từ lúc chạm)
  // kept so beginTankMove still compiles if called; tank does not drive in the played sequence
  MOVE_TIME: 3.2, MOVE_DX: -12, MOVE_DZ: -34, MOVE_DIST: 26,
};

export const HUD_COLORS = { hud: '#9CFFB0', amber: '#FFB347', red: '#FF4A3D', cyan: '#5FE3FF' };
