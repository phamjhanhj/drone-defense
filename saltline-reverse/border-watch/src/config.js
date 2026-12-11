// BORDER WATCH — mọi hằng số cân chỉnh (GDD §4–§8). Chỉnh ở đây, không sửa logic.
// Đơn vị: mét, giây, °C. Trục: Y lên; biên giới chạy dọc trục X tại z = 0; phía "nhà" là z > 0.

export const WORLD = {
  SIZE: 1600,                 // terrain 1600 × 1600 m, tâm ở gốc toạ độ
  MAX_HEIGHT: 60,
  BORDER_Z: 0,
  POST_SPACING: 150,          // cột mốc
  FENCE_Z: 12,                // hàng rào dây thép phía nhà
  TARGET: { x: 420, z: -55 }, // vị trí xe tăng (y lấy từ heightAt); mũi xe hướng về +Z (về phía biên)
  TARGET_FLAT_RADIUS: 40,     // làm phẳng terrain quanh mục tiêu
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

// M1.4: orbit 75 m → q≈0.76: 3D ≈0.49 → +IR ≈0.80 → +template (ảnh TURRET+GUN) ≈0.91; q(220)=floor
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

// M1.4: vào thẳng lúc bay nhanh, thấp trên rừng → phát hiện → vòng lại → orbit gần quanh xe
export const FLIGHT = {
  INGRESS_SPEED: 60, INGRESS_ALT: 30,
  INGRESS_START: { dx: -480, dz: -35 }, // so với TARGET
  DETECT_RANGE: 220,
  CONTACT_PASS_DX: -60,       // CONTACT kéo dài tới khi drone tới x = TARGET.x + dx (lướt ngang qua xe) rồi mới vòng lại
  // TURN: tốc độ giảm dần 60 → tốc độ orbit dọc đường cong; thời lượng theo độ dài đường (~6 s)
  ORBIT_R: 75, ORBIT_ALT: 35, ORBIT_DEG_S: 16, // R là slant range
  SHOT_SETTLE: 0.5, SHOT_ANALYZE: 0.8,
};

export const TIMING = {
  B7_HOLD_TIME: 15, B7_REMIND: 5,
  B7_ALERT_TIME: 8,
  CLASSIFIED_HOLD: 2, HOTSPOT_HOLD: 2, IR_ANALYSIS: 3,
  CLOCK_START: 13 * 3600 + 20 * 60, // 13:20:00 (ban ngày, M1.1)
};

// M1.6 — nhánh ENGAGE: mô phỏng đường gắn tracking bug → xe tăng chạy + khói → re-lock → giải gió → bổ nhào ném bug.
// Vị trí bug/vết nứt lấy động từ part `crack`, nên tăng/giảm MOVE_DIST vẫn bám đúng điểm yếu.
export const ENGAGE = {
  PLAN_TIME: 3.0, PLAN_HOLD: 1.1,       // vẽ đường mô phỏng + giữ "ROUTE LOCKED"
  MOVE_TIME: 3.2, MOVE_DX: -12, MOVE_DZ: -34, MOVE_DIST: 26, // hướng rút lui theo đường đất
  SMOKE_INTERVAL: 0.18,                 // giây giữa 2 cụm khói
  LOST_AFTER: 1.2,                      // mất target sau khi khói phủ
  RELOCK_TIME: 2.6,
  WIND_TIME: 2.6,
  WIND_SPEED: 4.2, WIND_DIR_DEG: 318,   // gió thổi TỚI 318° (quy ước: 0° = +X, ngược chiều kim đồng hồ trên mặt phẳng XZ)
  DRIFT_M: 2.0,                         // độ trôi gió hiển thị trên đường rơi
  DIVE_TIME: 2.4,
  RELEASE_OUT: 14, RELEASE_UP: 12,      // điểm thả cách vết nứt 14 m ngang, 12 m cao
  BUG_FLIGHT: 0.9, BUG_HOLD: 2.4,
};

export const HUD_COLORS = { hud: '#9CFFB0', amber: '#FFB347', red: '#FF4A3D', cyan: '#5FE3FF' };
