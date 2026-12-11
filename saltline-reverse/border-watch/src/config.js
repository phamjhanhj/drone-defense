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
  FOG_DENSITY: 0.0005,
  SUN_ELEVATION_DEG: 45,
  SUN_AZIMUTH_DEG: 210,       // nắng từ phía sau-phải khi bay +X
};

export const THERMAL = {
  T_AMBIENT: 14,
  TAU: 450,                   // suy hao khí quyển: T_app = Ta + (T - Ta)·exp(-d/TAU)
  T_LO: 8, T_HI: 60, GAMMA: 0.8,
  NETD: 0.02,                 // noise
  TANK: { engine_deck: 78, exhaust: 64, running_gear: 28, hull: 16, barrel: 13, net: 13 },
  TREE: 12, GROUND: 14, ROCK: 12.5, POST: 13, SKY: -20,
};

// M1.3 (bỏ LIDAR): q(350)≈0.16 → B2 sau 3D+IR = 0.15+0.85·0.16 ≈ 0.29 (INCONCLUSIVE);
// q(100)≈0.89 → B5 quét nhiệt cận cảnh (silhouette + nhiệt) = 0.15+0.85·0.89 ≈ 0.91 (MBT); crewed ≈ 0.87
export const QUALITY = { D_MIN: 64, D_MAX: 405, FLOOR: 0.15 };
export const q = (d) => Math.min(1, Math.max(QUALITY.FLOOR, (QUALITY.D_MAX - d) / (QUALITY.D_MAX - QUALITY.D_MIN)));

export const ATR = {
  BASE: 0.15, W3D: 0.45, WLD: 0, WIR: 0.40, // M1.3: không còn LIDAR, trọng số chia lại cho 3D + IR
  TEMPLATE_BONUS: 0.11,
  EST_FACTOR: 0.6,            // B4: BASE + EST_FACTOR·(W3D+WLD+WIR)·q(d)
  CREW_BASE: 0.5, CREW_W: 0.36, CREW_DT: 50, CREW_EXHAUST_BONUS: 0.05,
  INCONCLUSIVE_BELOW: 0.6, CLASSIFIED_AT: 0.85,
  CANDIDATES_FAR: [['TRUCK', 0.34], ['TRACKED VEH', 0.29], ['DEBRIS', 0.22]],
};

export const LIDAR = {
  DURATION: 6, CHANNELS: 80, RAYS_TOTAL: 19200, MAX_POINTS: 60000, PASS: 0.75, NET_PASS: 0.5, CROWN_BASE: 1.05, CROWN_INFLATE: 1.6,
  SIGMA_MIN: 0.05, SIGMA_K: 0.6, SPAN_M: 14, MIN_HALF_DEG: 1.5, TREE_RADIUS: 140, BEAM_LIFE: 0.1,
};
export const XRAY = { FADE_S: 0.6, CANOPY_OPACITY: 0.12 };
export const SCAN3D = { NOISE_AMP: 0.9, DURATION: 5 };

export const CAMERA = {
  FOV_1X: 50, ZOOM_MIN: 1, ZOOM_MAX: 12, ZOOM_STEP: 1.25,
  PAN_YAW_DEG: 20, PAN_PITCH_DEG: 12, SLEW_TIME: 1.2,
  NEAR: 0.5, FAR: 4000,
  // M1.2: view THIRD (mặc định) / FPV (phím V). Zoom theo nấc chỉ ở FPV.
  DRONE_SCALE: 1.6,
  THIRD_HFOV: 70, THIRD_FRAME_S: 1.5,
  THIRD: { back: 11, up: 6, lookAhead: 30, lookDown: 20, frameBack: 10, frameUp: 2.5 },
  FPV_HFOV: 95, FPV_PITCH_DEG: 10, FPV_NOSE: 0.6, FPV_ZOOMS: [1, 3, 10],
  FPV_PROP: { x: 0.7, y: 0.41, z: -0.9, r: 0.3, tilt: 0.35 }, // 2 cánh quạt trước (toạ độ camera)
};

export const FLIGHT = {
  PATROL_ALT: 55, PATROL_SPEED: 38,
  PATROL_Z: 125,              // tuyến tuần tra chạy dọc X, bay ngang qua tiền tuyến phe nhà
  B0_TIME: 15,                // PATROL_X0 = detectX − PATROL_SPEED·B0_TIME (vẫn bay qua tiền tuyến)
  B1_DECEL: 2.5,
  B1_FRAME_DELAY: 4,          // bbox hiện ngay khi detect; ~4 s sau camera mới chuyển khung về mục tiêu
  DETECT_RANGE: 350,
  FAR_ORBIT_R: 350, FAR_ORBIT_DEG_S: 3,
  NEAR_ALT: 40, NEAR_ORBIT_R: 100, NEAR_ORBIT_DEG_S: 5,
  APPROACH_TIME: 18,
  INTRO_TIME: 3,
  B5_AUTOSCAN_DELAY: 0.8,
};

export const TIMING = {
  B3_TIMEOUT: 10, B3_HOLD_TIME: 12,
  B7_HOLD_TIME: 15, B7_REMIND: 5,
  B7_ALERT_TIME: 8,
  RESULT_HOLD: 3, CLASSIFIED_HOLD: 3, HOTSPOT_HOLD: 2, IR_ANALYSIS: 4, IR_NEAR_ANALYSIS: 5,
  CLOCK_START: 13 * 3600 + 20 * 60, // 13:20:00 (ban ngày, M1.1)
};

export const HUD_COLORS = { hud: '#9CFFB0', amber: '#FFB347', red: '#FF4A3D', cyan: '#5FE3FF' };
