# 05 — Game Design Document: BORDER WATCH

> Trạng thái: **bản nháp chờ duyệt (Gate 2); cập nhật 2026-12-10 sau playtest M1 (Q19–Q22) và M1.2 (Q23–Q25: bỏ gimbal, zoom nấc ở FPV, detect 350 m, rừng thưa)**. Đầu vào: `01-concept-brief.md`, `02-characters.md`, `03-narrative.md`, `04-open-questions.md` (mục "Đã chốt").
> Quy ước: tài liệu tiếng Việt; **mọi chuỗi hiển thị trong game là tiếng Anh** (Q11) và được viết nguyên văn trong `code`. **Không có chỉ huy, thoại, phụ đề hay radio** (Q16); B3 và B7 là lựa chọn (Q17, Q18). Mọi số liệu cân chỉnh nằm trong một file cấu hình (`border-watch/src/config.js`) để chỉnh mà không sửa logic.

## 1. Tổng quan

| Mục | Nội dung |
|---|---|
| Tên | BORDER WATCH |
| Thể loại | Cinematic tương tác, góc nhìn 3rd-person bám sau drone (mặc định `THIRD`), đổi sang FPV mũi drone bằng `V` (Q23) |
| Luồng | 8 beat B0–B7 + intro + debrief; 2 điểm lựa chọn (B3 có đếm ngược, B7) với vòng chờ HOLD/CONTINUE; một kết thúc, không fail state |
| Thời lượng | 3–6 phút (intro + B0 tới B1 chỉ ~18 s) |
| Nền tảng | Desktop browser, chuột + bàn phím, Three.js r187 (tái dùng `fresh-map/`) |
| Nhân vật | Chỉ hai bên: WARDEN (người giám sát, người chơi) và KESTREL-3 (drone + ATR) |

## 2. Pillars (tóm tắt — chi tiết ở 01)

1. **Bất định → chắc chắn**: mọi hệ thống phục vụ một con số — confidence — tăng dần và *đọc được*.
2. **Cảm giác thiết bị thật**: HUD, nhiễu, độ trễ, log hệ thống, âm báo.
3. **Con người quyết định, máy đề xuất**: ATR chỉ đưa xác suất và đặt câu hỏi; người chơi quyết định tiếp cận (nếu im lặng, drone theo quy trình mặc định) và **chỉ người chơi** phát được cảnh báo (B7 không có timeout).

## 3. Core loop

```
Quan sát feed ──▶ nhận lệnh/nút hành động ──▶ chạy cảm biến (xem dữ liệu dựng dần)
      ▲                                                   │
      └──── drone di chuyển theo rail tới vị trí mới ◀── ATR cập nhật confidence
```

Mỗi vòng đưa người chơi gần mục tiêu hơn (về khoảng cách lẫn độ chắc chắn). Có 2 vòng chính: **từ xa** (B1–B3, ~350 m) và **cận** (B4–B6, ~100 m).

## 4. Thế giới

| Mục | Thông số |
|---|---|
| Kích thước terrain | 1600 × 1600 m, heightmap procedural (seed), cao độ 0–60 m, đồi thoải |
| Đường biên | Chạy dọc trục X tại z = 0; cột mốc mỗi 150 m, hàng rào dây thép 2 lớp ở phía z > 0 (phía "nhà") |
| Thảm thực vật | Cỏ (instanced, quanh camera), rừng thưa thành cụm (Q25): toàn cảnh ~480 cây (giảm từ 2400, ~1/5); quanh mục tiêu chỉ ~50 cây (giảm từ 420), đặt ở phía xa (biên, −z) nên xe tăng nằm ở rìa một cụm nhỏ |
| Đường đất | Một đường chạy song song biên, rẽ vào khu rừng mục tiêu (có vệt xích mới đi vào) |
| Mục tiêu OBJ-01 | Xe tăng tại `TARGET = (420, h, -55)` (phía bên kia biên ~55 m), mũi quay về phía biên, dưới tán 6 cây phía trên, lưới ngụy trang phủ ~40 % thân trước |
| Tiền tuyến phía nhà (z > 0) | Tuyến tuần tra bay thấp qua đây trong B0 (`world/frontline.js`, toàn bộ procedural): 2 tuyến chiến hào zig-zag + bao cát, 3–4 lô cốt mái gỗ, 3 ụ pháo cối, rào kẽm gai concertina hướng ra biên, đường mòn, hố đạn pháo. Tri budget ≤ 150k tổng |
| Thời điểm | **Ban ngày trời trong**: mặt trời ~45°, sky xanh, có bóng đổ; đồng hồ game bắt đầu **13:20:00** |
| Khí quyển | Haze nhẹ theo khoảng cách (`FogExp2` density thấp, chỉnh trong config); IR dùng attenuation riêng (mục 7.4) |
| Nhiệt độ môi trường | `T_AMBIENT = 14 °C`; đất ấm hơn đá 1–2 °C; cây 12 °C |

Toạ độ hiển thị trên HUD là lưới hư cấu: mục tiêu ở **grid KILO-SEVEN-FOUR** (`GRID K74 / 4417 0855`).

## 5. Camera & drone

### 5.1 Rail
- Quỹ đạo drone là chuỗi spline `CatmullRomCurve3` theo từng beat, chạy theo thời gian (`u = t / duration`, easing in/out).
- Hover/orbit: drone di chuyển trên vòng tròn quanh `TARGET` với bán kính và tốc độ góc cố định.
- Rung: noise 2 tần số (0.6 Hz biên độ 0.15°, 7 Hz biên độ 0.03°), tăng ×2 ở B4 khi hạ độ cao.

### 5.2 Góc nhìn `THIRD` (mặc định, Q23)
Không còn camera gimbal. Không pan chuột, không zoom liên tục, không auto-zoom ở bất kỳ beat nào.

| Thông số | Giá trị |
|---|---|
| Camera | 3rd-person bám sau, ~11 m phía sau / 6 m phía trên drone; model drone hiện rõ |
| HFOV | 70°, không zoom |
| Khi đã bám mục tiêu (từ B1 sau re-frame) | Camera dời lên đường mục tiêu→drone, phía sau drone, nhìn qua drone về mục tiêu |
| Reticle | Không hiện (chỉ ở FPV) |
| Near / far | 0.5 m / 4000 m |

### 5.2b Góc nhìn FPV (Q20, sửa bởi Q23)
| Thông số | Giá trị |
|---|---|
| Phím | `V` và nút HUD `[ FPV ]` / `[ 3RD ]` đổi `THIRD` ↔ FPV; badge `VIEW 3RD` / `VIEW FPV` trên HUD |
| Camera | Camera mũi; khi đã bám mục tiêu, drone yaw mũi về phía mục tiêu và camera FPV chúc theo |
| View-model | Hai cánh quạt trước hiện ở hai góc trên màn hình, đĩa quạt mờ (blur) |
| HFOV | 95° / zoom |
| Zoom | **Chỉ ở FPV**, theo nấc 1× → 3× → 10×: `Z` xoay vòng, wheel chuột nhích một nấc; bị bỏ qua ở `THIRD` |
| Reticle | Chỉ hiện ở FPV |
| Khi nào | Chỉ ở các state chơi được (B0 trở đi, trừ `TITLE`, `INTRO`, `DEBRIEF`, `PAUSED`) |
| Cảm biến | Target box, hotspot, IR, LIDAR, x-ray hoạt động ở cả hai view; beam LIDAR ở `THIRD` vẽ từ emitter drone tới điểm hit (quạt nhìn thấy), ở FPV bắt đầu từ 55 % khoảng cách |

### 5.3 Cảnh intro (Q4)
3 s camera 3rd-person bám đuôi: KESTREL-3 bay thấp, nhanh trong nắng ban ngày, chữ `BORDER WATCH` → cắt sang feed camera với hiệu ứng "link established" (nhiễu → rõ).

## 6. Bảng beat chi tiết (state machine)

Mỗi state có `enter()`, `update(dt)`, `exit()`; chuyển state bằng điều kiện ở cột "Ra". `?beat=<id>` nhảy thẳng vào state (debug).

| State | Drone / camera | Hiển thị | Input cho phép | Ra (điều kiện → state kế) |
|---|---|---|---|---|
| `TITLE` | — | Màn hình tiêu đề, `[ START MISSION ]`, gợi ý "Headphones recommended" | Click | Click → `INTRO` (đồng thời resume AudioContext) |
| `INTRO` | 3rd-person bám đuôi 3 s (`INTRO_TIME`) | Tên game | Bỏ qua bằng Space | Hết thời gian → `B0` |
| `B0` Patrol | Rail bay thấp qua tiền tuyến phía nhà rồi dọc biên, ALT 55 m, 38 m/s (`PATROL_SPEED`), ~15 s (phát hiện ~18 s sau start, gồm intro 3 s); vẫn lướt qua một phần tiền tuyến (lô cốt/ụ pháo cối quanh x −450…−130) | Telemetry, `MODE EO`, log `PATROL ROUTE 3 — WP 2/6`, `WP 3/6 REACHED`… (beep mỗi waypoint) | Phím `1/2` đổi EO/IR (làm quen), `V` đổi 3RD/FPV, `Z`/wheel zoom (chỉ FPV) | Drone tới điểm P_detect (`DETECT_RANGE` = 350 m tới TARGET) → `B1` |
| `B1` Anomaly | Bbox hiện **ngay** khi detect (không zoom); drone giảm tốc về hover trong 2.5 s; ~4 s sau detect camera re-frame về TARGET (không auto-zoom) | Box vàng nhấp nháy `OBJ-01 UNKNOWN // CONF 0.15 // RNG 350 m`; log `ATR: ANOMALY DETECTED`, rồi `ATR TRACKING OBJ-01 RNG ~312M` lúc re-frame; nút `[ 3D SCAN ]` **chỉ hiện sau khi re-frame xong** | Click nút / Space (sau re-frame) | Bấm → `B2_3D` |
| `B2_3D` | Orbit R=350 m (`FAR_ORBIT_R`, slant range), 3°/s (`FAR_ORBIT_DEG_S`) | 3D scan (mục 7.2), progress bar 5 s | `V`, `Z`/wheel (FPV) | Xong → hiện `[ LIDAR SWEEP ]` → bấm → `B2_LIDAR` |
| `B2_LIDAR` | như trên | LIDAR (7.3), 6 s | `V`, `Z`/wheel (FPV) | Xong → `[ THERMAL ]` → bấm → `B2_IR` |
| `B2_IR` | như trên | Chuyển IR (7.4), 4 s phân tích | `V`, `Z`/wheel (FPV), `1/2` | Xong → `B2_RESULT` |
| `B2_RESULT` | như trên | Panel `CLASS: INCONCLUSIVE` + 3 ứng viên (mục 8.3) | — | Sau 3 s → `B3` |
| `B3` Prompt (QTE) | Orbit tiếp | Modal `SIGNATURE WEAK — CLOSE IN TO VERIFY?` + `[ APPROACH ]` `[ HOLD ]`; chi tiết `BAT 71% · EST. RANGE AFTER APPROACH 100 m`; thanh đếm ngược `AUTO-APPROACH IN 10s` (`B3_TIMEOUT = 10 s`) | Click; `A`/`SPACE` = APPROACH, `H`… xem mục 11 | APPROACH → log `OPERATOR: APPROACH CONFIRMED` → `B4`. HOLD → `B3_HOLD`. Hết giờ → log `NO OPERATOR INPUT — AUTO-APPROACH` → `B4` |
| `B3_HOLD` | Orbit R=350 m | Log `OPERATOR HOLD — OBSERVING`; conf không đổi; BAT −1 % | `V`, `Z`/wheel (FPV) | Sau `B3_HOLD_TIME = 12 s` → `B3` (đồng hồ reset 10 s) |
| `B4` Approach | Rail hạ ALT 55→40 m, vòng sang phía sau-bên mục tiêu, dừng ở R=100 m (slant range), 18 s (`APPROACH_TIME`) | RNG giảm, confidence cập nhật liên tục theo khoảng cách (chỉ từ dữ liệu cũ, không quét mới), rung tăng | Không | Tới cuối rail → `B5_3D` (tự bắt đầu, không có nút) |
| `B5_3D` | Orbit R=100 m, 5°/s (`NEAR_ORBIT_DEG_S`) | **Tự quét** ~0.8 s sau khi tới nơi: 3D scan lại (5 s) kèm **x-ray** (mục 7.5) | `V`, `Z`/wheel (FPV) | Xong → **tự động** `B5_LIDAR` (không có nút) |
| `B5_LIDAR` | như trên | LIDAR beam (mục 7.3), x-ray còn bật, khớp template (overlay đường viền) 6 s | `V`, `Z`/wheel (FPV) | Xong → `B5_CLASSIFIED` |
| `B5_CLASSIFIED` | như trên | Banner đỏ cam `CLASSIFIED: MAIN BATTLE TANK — CONF 0.91`; lock tone | — | 3 s → hiện `[ THERMAL ]` (nút thủ công) → bấm → `B6_IR` (x-ray tắt từ đây) |
| `B6_IR` | Camera re-frame vào nửa sau xe (không auto-zoom; người chơi tự zoom ở FPV) | IR white-hot cận, hot spot sáng dần trong 3 s | `V`, `Z`/wheel (FPV) | Phân tích xong → `B6_HOTSPOT` |
| `B6_HOTSPOT` | như trên | Marker `HOT SPOT 1: ENGINE DECK 78°C`, `HOT SPOT 2: EXHAUST 64°C`; kết luận `ENGINE ACTIVE — LIKELY CREWED (0.86)` | — | 2 s → `B7` |
| `B7` Decision | Giữ khung | Prompt `CREWED ARMOR CONFIRMED — RAISE ALERT?` + nút đỏ lớn nhấp nháy `[ RAISE ALERT ]` + nút thường `[ CONTINUE MONITORING ]`; **không đếm ngược**, âm nhắc mỗi 5 s | Click | RAISE ALERT → `B7_ALERT`. CONTINUE → `B7_HOLD` |
| `B7_HOLD` | Orbit R=100 m | Log `OPERATOR: CONTINUE MONITORING`; marker hot spot vẫn hiện | `V`, `Z`/wheel (FPV), `1/2` | Sau `B7_HOLD_TIME = 15 s` → `B7` |
| `B7_ALERT` | Giữ khung | Viền HUD nhấp nháy đỏ 2 Hz, banner `ALERT RAISED`, box mục tiêu đỏ đặc, thẻ SPOT REPORT (mục 9.4), log `ALERT RAISED BY WARDEN` | — | 8 s → `DEBRIEF` |
| `DEBRIEF` | Fade đen | Thống kê (mục 10), `[ REPLAY ]` | Click | → `TITLE` |
| `PAUSED` (overlay) | Logic game và âm thanh dừng; render vẫn chạy | Overlay `PAUSED`, `[ RESUME ]`, `[ RESTART ]`, bảng phím (mục 11) | `ESC` / `P`, click | Mở từ mọi state chơi được. RESUME (hoặc `ESC`/`P` lần nữa) → state trước đó. RESTART → chơi lại từ đầu |

### 6.1 Nhánh ENGAGE (M1.6 — cập nhật theo code hiện tại)

Sau `REVIEW`, prompt B7 có ba lựa chọn: `[ START ENGAGE ]` (`SPACE`), `[ RAISE ALERT ]` (`A`), `[ CONTINUE MONITORING ]` (`X`). Chọn START ENGAGE chạy chuỗi state sau (tất cả tự động, không fail state):

| State | Diễn biến | Ra |
|---|---|---|
| `ENGAGE_PLAN` (~4 s) | Vẽ đường mô phỏng cyan + waypoint từ drone tới part `crack`; banner `ENGAGEMENT PLAN — TRACKING BUG`, progress `ROUTE SIMULATION` | Hết `PLAN_TIME + PLAN_HOLD` → `ENGAGE_MOVE` |
| `ENGAGE_MOVE` (~3 s) | Xe rút `MOVE_DIST` theo `MOVE_DX/DZ`, thả khói; sau `LOST_AFTER` ẩn bbox, banner `TARGET LOST — OBSCURANT` | Hết `MOVE_TIME` → `ENGAGE_RELOCK` |
| `ENGAGE_RELOCK` (~3 s) | IR ironbow, progress `RE-ACQUISITION`; xong khoá lại MBT | Hết `RELOCK_TIME` → `ENGAGE_WIND` |
| `ENGAGE_WIND` (~3 s) | Panel `WIND SOLUTION` + đường rơi cam nét đứt từ điểm thả tới `crack`, lệch theo vector gió | Hết `WIND_TIME` → `ENGAGE_DIVE` |
| `ENGAGE_DIVE` (~6 s) | Drone bổ nhào tới điểm thả, ném tracking bug; chip rơi theo gió, gắn vào `crack`, beacon đỏ nhấp nháy; banner `TRACKING BUG DEPLOYED — SIGNAL LOCKED` | `BUG_FLIGHT + BUG_HOLD` → `DEBRIEF` |

Mọi hằng số ở `src/config.js` mục `ENGAGE`. Debug: `?beat=ENGAGE_*`, `?autoplay=3`.

## 7. Hệ cảm biến

Mọi cảm biến dùng chung hàm **chất lượng theo khoảng cách**:

```
q(d) = clamp((D_MAX - d) / (D_MAX - D_MIN), Q_FLOOR, 1)
D_MIN = 84 m, D_MAX = 400 m, Q_FLOOR = 0.15   (M1.2/Q24; trước là 70 / 700)
→ q(350) ≈ 0.16,   q(100) ≈ 0.95,   q(≤84) = 1.0   (far orbit 350 m và near orbit ~100 m giữ nguyên số kịch bản: B2 `TRACKED VEH 0.29`, B5 MBT 0.91; crewed ≈ 0.89 vì T_app ở 100 m cao hơn)
```

### 7.1 EO (camera thường) — mặc định
- Render scene bình thường dưới nắng ban ngày (bóng đổ, haze nhẹ) + post rất nhẹ: film grain (rất nhẹ, giảm từ 0.06) và vignette. **Đã bỏ filter "TV"** (Q22): không scanline, không chromatic aberration, không giảm bão hoà, không blockiness — nhìn thực tế, chưa dùng shader nâng cao. Look IR white-hot (7.4) không đổi.
- Ở xa, xe tăng gần như hoà vào bóng cây; không có highlight.

### 7.2 3D SCAN (dựng hình kiểu photogrammetry)
- Hình hiển thị là **mesh tái dựng**: lấy geometry của xe tăng, mỗi đỉnh lệch noise biên độ `A = (1 - q)·0.9 m` (xa → blob méo; gần → đúng hình), ghép thêm mảnh tán cây/lưới (ở xa).
- Hiệu ứng: mặt phẳng quét chạy dọc mục tiêu trong 5 s; phần đã quét vẽ wireframe cyan + mặt bán trong suốt; phần chưa quét ẩn.
- Kết quả đóng góp `p_3d = 1` khi chạy xong.

### 7.3 LIDAR
LIDAR là **dàn beam phát từ drone** (Q21), không còn là point cloud sinh sẵn từ bề mặt:
- Dàn dọc ~48 kênh (`LIDAR_CHANNELS`) quét ngang qua khu mục tiêu trong 6 s; mỗi kênh bắn tia (raycast) thật từ vị trí drone.
- Tia chạm tán cây, xe tăng, lưới ngụy trang, mặt đất; **tán có kẽ lá** — tia có thể lọt qua kẽ và chạm vật phía sau (xe/đất).
- Hiệu quả theo khoảng cách: ở ~350 m (far orbit) gần như chỉ trả về tán cây; ở ~100 m xe tăng lộ một phần qua kẽ lá ("lấp ló"). Không đặt số điểm theo công thức; số điểm là kết quả ray hit.
- **Canopy occlusion** = tỉ lệ beam hướng tới xe bị tán chặn (hiện ở log `CANOPY OCCL`).
- Mỗi điểm có jitter Gauss σ = `0.05 + 0.6·(1 - q)` m.
- Màu điểm: tán **xanh lục**, xe tăng **cyan**, mặt đất **hổ phách**. Beam vẽ bằng đường mờ dần từ drone tới điểm hit: ở `THIRD` vẽ từ emitter drone tới tận điểm hit (quạt nhìn thấy được); ở FPV bắt đầu từ 55 % khoảng cách.
- Hiển thị: nền tối dần (EO giảm 70 %), điểm xuất hiện khi beam quét qua.
- Ở B5: sau quét, overlay đường viền template MBT khớp lên điểm xe tăng (hiệu ứng "match").

### 7.4 IR (LWIR, white-hot)
- Mỗi object có nhiệt độ `tempC` (scalar) hoặc **heat mask** (texture/vertex-color) cho xe tăng.
- **Nhiệt độ biểu kiến** theo khí quyển: `T_app = T_AMBIENT + (T - T_AMBIENT)·exp(-d / TAU)`, `TAU = 450 m` (suy hao khí quyển; công thức không đổi sau Q22).
- Mapping white-hot: `v = clamp((T_app - T_LO) / (T_HI - T_LO))`, `T_LO = 8 °C`, `T_HI = 60 °C`; gamma 0.8.
- Blur theo khoảng cách (post pass): bán kính `r = BLUR_K · (1 - q) / zoomFactor` px; noise nhiệt (NETD) σ = 0.02; vignette "lens" tròn.
- Nhiệt độ thiết kế xe tăng (động cơ chạy không tải):

| Vùng | °C | Ghi chú |
|---|---|---|
| Engine deck (sau, trên) | 78 | Hot spot 1 — sáng trắng |
| Exhaust (đuôi) | 64 | Hot spot 2 |
| Road wheels / xích | 28 | Ấm nhẹ do vừa di chuyển |
| Thân / tháp pháo | 16 | Gần môi trường |
| Nòng | 13 | Nguội |
| Lưới ngụy trang | 13 | Che bớt thân trước |

- Ở 350 m: `T_app(engine) ≈ 14 + 64·e^{-0.78} ≈ 43 °C` → vệt ấm nhòe. Ở 100 m: `≈ 14 + 64·e^{-0.22} ≈ 65 °C` → trắng chói.
- **Số độ hiển thị**: ở xa (B2) log ghi nhiệt biểu kiến `PEAK 43°C` (chưa hiệu chỉnh, vì ở xa không tin cậy). Ở cận (B6) ATR hiệu chỉnh suy hao khí quyển theo khoảng cách đã biết → marker hiện **nhiệt nguồn ước tính** `ENGINE DECK 78°C` / `EXHAUST 64°C`; còn độ sáng ảnh vẫn theo `T_app`.
- Phím `2` đổi IR bất cứ lúc nào (từ B0); `1` về EO. Bắt buộc ở B2_IR/B6_IR.

### 7.5 X-ray (chỉ B5)
- Bật cùng `B5_3D`, giữ qua `B5_LIDAR`/`B5_CLASSIFIED`, **tắt từ B6**.
- Tán cây phủ xe mờ xuống ~12 % opacity; bóng "ghost" cyan của xe tăng (fresnel) được vẽ xuyên qua cây.
- Là hiệu ứng thị giác của 3D scan ở cự ly gần; không đổi công thức confidence.

### 7.6 FPV
Xem mục 5.2b. FPV chỉ là góc nhìn; mọi cảm biến (EO/IR, 3D, LIDAR, x-ray), target box và hotspot dùng chung pipeline với view `THIRD`.

## 8. ATR — phân loại & confidence

### 8.1 Confidence MBT
```
conf_mbt = BASE + W3D·q3d·p3d + WLD·qld·pld + WIR·qir·pir
BASE = 0.15, W3D = 0.30, WLD = 0.35, WIR = 0.20
q* = q(d) tại thời điểm quét xong của cảm biến đó; p* ∈ {0,1}
```
- B1 (chưa quét): `BASE = 0.15`.
- Sau 3D ở B2 (d ≈ 350, q ≈ 0.16): `0.15 + 0.30·0.16 ≈ 0.20`; sau LIDAR `0.15 + 0.65·0.16 ≈ 0.25`; sau IR `0.15 + 0.85·0.16 ≈ 0.29` (= `TRACKED VEH 0.29`).
- Trong B4: hiển thị `EST` = `BASE + 0.6·0.85·q(d_hiện_tại)` (ước lượng, chưa quét lại) → nhích từ 0.29 lên ~0.63.
- Sau B5 (d ≈ 100, q ≈ 0.95; IR từ B2 vẫn là q cũ): `0.15 + 0.30·0.95 + 0.35·0.95 + 0.20·0.16 ≈ 0.80`; sau đó **template match bonus +0.11** khi LIDAR B5 xong → **0.91**.
- Số hiển thị làm tròn 2 chữ số; có animation đếm lên 0.8 s.
- **Lưu ý (Q19 → Q24, đã chốt)**: `D_MIN`/`D_MAX` đổi sang 84/400 m để far orbit 350 m vẫn cho `q ≈ 0.16` và near orbit 100 m vẫn cho `q ≈ 0.95` → B2 giữ 0.29, MBT giữ 0.91.

### 8.2 Crewed (B6)
```
conf_crewed = 0.5 + 0.36 · clamp((T_app_engine - T_AMBIENT) / 50) · q(d)
→ ở 100 m (q ≈ 0.95; T_app ≈ 65 °C → clamp = 1): 0.5 + 0.36·1·0.95 ≈ 0.84  (+0.05 nếu có hot spot exhaust riêng) ≈ 0.89
```
Ngưỡng hiển thị (áp dụng cho `conf_crewed`): ≥ 0.80 `LIKELY CREWED`; 0.5–0.8 `POSSIBLY CREWED`; < 0.5 `LIKELY UNCREWED` (dành cho biến thể sau — Q9).

### 8.3 Ứng viên khi inconclusive (B2_RESULT)
Kịch bản hoá (không tính): `TRUCK 0.34 / TRACKED VEH 0.29 / DEBRIS 0.22`. Quy tắc: nếu `conf_mbt < 0.6` → `CLASS: INCONCLUSIVE`; ≥ 0.85 → `CLASSIFIED`.

### 8.4 Log ATR (mẫu, tiếng Anh)
```
13:20:18  ATR  ANOMALY DETECTED  OBJ-01  RNG 350m
13:20:22  ATR  TRACKING OBJ-01  RNG ~312M
13:20:39  3D   RECON COMPLETE    PTS 2.1k  SHAPE: LOW/ELONGATED  CONF 0.20
13:20:52  LDR  SWEEP COMPLETE    RETURNS 3.0k  CANOPY OCCL 59%
13:21:03  IR   THERMAL           PEAK 43°C  DIFFUSE
13:21:06  ATR  CLASS INCONCLUSIVE  BEST 0.34
13:21:14  OPR  APPROACH CONFIRMED            (hoặc: SYS NO OPERATOR INPUT — AUTO-APPROACH)
...
13:21:48  ATR  CLASSIFIED MBT    CONF 0.91
13:22:06  IR   HOT SPOT ENGINE DECK 78°C / EXHAUST 64°C
13:22:08  ATR  ENGINE ACTIVE — LIKELY CREWED 0.89
13:22:30  OPR  ALERT RAISED BY WARDEN
```
Giờ trong game bắt đầu **13:20:00** ở B0 và chạy theo thời gian thực; các mốc trên (và `13:22:30` ở mục 9.4, 10) là ví dụ cho một lượt chơi nhanh. Tiền tố nguồn: `ATR`, `3D`, `LDR`, `IR`, `OPR` (quyết định của người giám sát), `SYS`.

## 9. UI / HUD

### 9.1 Layout (1920×1080 tham chiếu, scale theo viewport)
```
┌──────────────────────────────────────────────────────────────┐
│ KESTREL-3  LINK ▮▮▮▮   ALT 55m   SPD 38m/s  HDG 087   13:20:22│  ← thanh trên
│ BAT 84%   GRID K74 4417 0855  VIEW 3RD [ FPV ]   MODE EO     │
│                                                              │
│                    ┌──      ──┐                              │
│                         ┼   ← reticle (chỉ FPV) + box mục tiêu │
│                    └──      ──┘   OBJ-01 UNKNOWN 0.15 350m   │
│                                                              │
│ ┌ATR LOG──────────────┐                ┌ACTIONS────────────┐ │
│ │ 13:20:15 ATR ANOMALY│                │ [ 3D SCAN ]       │ │
│ └─────────────────────┘                └───────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### 9.2 Widget
| Widget | Nội dung | Ghi chú |
|---|---|---|
| Top bar | Callsign, link, ALT, SPD, HDG, clock, BAT, GRID, MODE, ZOOM (chỉ FPV) | Cập nhật 10 Hz |
| View badge + nút view | Badge `VIEW 3RD` / `VIEW FPV` + nút `[ FPV ]` / `[ 3RD ]` đổi góc nhìn (mục 5.2b) | Chỉ ở state chơi được; ZOOM (1×/3×/10×) chỉ hiện ở FPV |
| Reticle | Crosshair + thang pitch/yaw nhỏ; **chỉ hiện ở FPV** | Đổi sang đen ở IR white-hot nếu cần tương phản |
| Target box | Góc vuông bám bounding box chiếu màn hình của OBJ-01; nhãn class/conf/range | Vàng (unknown) → cam đỏ (classified) |
| ATR log | 6 dòng gần nhất, cuộn | Monospace |
| Action panel | 1 nút chính (phím `SPACE`) khi quét; 2 nút khi có lựa chọn | Nút disable khi đang chạy cảm biến |
| Scan progress | Thanh % + tên cảm biến | Dưới reticle |
| Result panel | Class + ứng viên + conf | Trượt ra từ phải |
| Decision prompt | B3, B7: câu hỏi + 2 nút | Làm mờ nền 30 % (B3) / không làm mờ (B7, để thấy hot spot) |
| Countdown bar | B3: thanh co lại + số giây; 3 s cuối chuyển hổ phách, tick nhanh | Chỉ B3 |
| Alert button | B7, đỏ, nhấp nháy 1 Hz | To gấp đôi nút thường |
| Alarm frame | B7_ALERT: viền đỏ toàn màn hình nhấp nháy + banner `ALERT RAISED` | |
| Report card | B7_ALERT | Mục 9.4 |
| Pause overlay | `PAUSED` + `[ RESUME ]` `[ RESTART ]` + danh sách phím (mục 11) | Mở bằng `ESC`/`P`; làm mờ nền; HUD/logic/âm thanh dừng, render tiếp tục |

### 9.3 Phong cách
- Đồng bộ hệ thị giác của `command-ui`: `JetBrains Mono` cho số/telemetry, `Inter` cho tiêu đề; chữ hoa, letter-spacing 0.08–0.1em.
- Palette: nền `#0b0c0e`, nhấn cam `#ff6a1f` (trạng thái chủ động/quét/tiến trình), chữ `#ececea` / tiêu đề `#f4f4f2`, nhãn `#9a9da3` / mờ `#7b7e84`, hổ phách `#ffb547` (cảnh báo), xanh `#8bd450` (tốt), đỏ `#ff4b4b` (alert). Cyan `#5FE3FF` chỉ còn trong scene 3D/LIDAR, không dùng ở HUD.
- Panel kính: nền `rgba(22,24,27,.86)`, viền `1px rgba(255,255,255,.08)`, bo góc `10px`, `box-shadow 0 4px 18px rgba(0,0,0,.45)`, `backdrop-filter: blur(10px)`. Nút bo `8px`, viền/nền theo trạng thái cam / hổ phách / đỏ.

### 9.4 Report card (B7)
```
SPOT REPORT — FLASH
TIME     13:22:30
GRID     K74 4417 0855
TYPE     MAIN BATTLE TANK (CONF 0.91)
STATUS   ENGINE ACTIVE — LIKELY CREWED (0.86)
ACTIVITY STATIONARY, CONCEALED UNDER CANOPY
SOURCE   KESTREL-3  EO/3D/LIDAR/IR
ALERT    RAISED BY WARDEN 13:22:30
```

## 10. Debrief (Q15 — chỉ thống kê)
`MISSION COMPLETE` · `MISSION TIME mm:ss` · `SCANS RUN n` · `PHOTOS n` · `CLOSEST RANGE n M` · `FINAL CLASS MBT 0.9x` · `DEFECT CONF 0.8x` · **`TRACKING BUG DEPLOYED — L ROAD WHEEL ARM | —`** · `MONITOR EXTENSIONS n` · `ALERT RAISED mm:ss (…) | —` · `[ REPLAY ]`.

## 11. Điều khiển
| Input | Tác dụng |
|---|---|
| Click / `SPACE` | Nút chính hiện tại (quét ở B1/B2; APPROACH ở B3; **START ENGAGE** ở B7). B5 tự quét, không có nút RESCAN |
| `A` | `[ RAISE ALERT ]` ở B7 (tách khỏi `SPACE` để START ENGAGE là nút chính) |
| `X` | Nút phụ của lựa chọn (HOLD ở B3; CONTINUE MONITORING ở B7) |
| `Z` / Wheel | Zoom nấc 1× → 3× → 10× (`Z` xoay vòng, wheel nhích một nấc); chỉ ở FPV. Không còn kéo chuột để pan |
| `1` / `2` | EO / IR |
| `V` | Đổi view `THIRD` ↔ FPV (chỉ state chơi được) |
| `F1` | Ẩn/hiện HUD (chụp ảnh) |
| `ESC` / `P` | Tạm dừng / tiếp tục (overlay `PAUSED`: `[ RESUME ]`, `[ RESTART ]`) |

## 12. Thoại

Không có thoại, không có phụ đề (Q16). Mọi thông tin narrative đi qua HUD, log ATR, prompt quyết định và âm báo.

## 13. Âm thanh (định hướng — danh sách đủ ở `07-asset-list.md`)
- **Bus**: `world` (rotor, gió, động cơ xe tăng), `ui` (beep, scan, countdown, alarm), `music`. Ducking: alarm/stinger hạ `music` −6 dB.
- **Nhạc**: ambient drone, 3 lớp chồng theo trạng thái: `calm` (B0), `tension` (B1–B4, thêm pulse), `reveal` (B5–B7, thêm low brass/sub hit), stinger ở `CLASSIFIED` và `LIKELY CREWED`, kết thúc ở DEBRIEF.
- Rotor: lớp loop, pitch theo tốc độ, to hơn khi hạ độ cao (B4). Khi `PAUSED`, toàn bộ audio (suspend AudioContext) dừng cùng logic. Âm động cơ xe tăng chỉ nghe được khi < 200 m (rất nhỏ, low-pass) — tăng cảm giác "có người".

## 14. Yêu cầu kỹ thuật
| Mục | Mục tiêu |
|---|---|
| FPS | 60 FPS ở 1080p trên máy Apple Silicon / GPU rời tầm trung; `?q=low` giảm shadow, cỏ, điểm LIDAR |
| Tải | < 40 MB tổng, load < 10 s từ localhost |
| Kiến trúc | ES modules, không bundler, import map như `fresh-map/index.html` |
| Tái dùng | `fresh-map/src/rng.js`, `textures.js`, `assets/registry.js` (+ GLB loader mới), `createDrone`, `createGrass` |
| Debug | `?beat=B5_3D`, `?seed=`, `?fast=1` (×4 tốc độ rail), `?free=1` (free cam), `window.__game` |
| Cấu hình | Mọi hằng số ở mục 4, 5, 7, 8 nằm trong `border-watch/src/config.js` |

### Module dự kiến (`saltline-reverse/border-watch/src/`)
`main.js` (boot, loop) · `config.js` · `state/machine.js`, `state/beats.js` · `world/terrain.js`, `world/vegetation.js`, `world/border.js`, `world/frontline.js`, `world/target.js` · `camera/rail.js`, `camera/gimbal.js` (tên file cũ; nay là điều khiển view THIRD/FPV — đổi tên tuỳ code) · `sensors/eo.js`, `sensors/scan3d.js`, `sensors/lidar.js`, `sensors/ir.js`, `sensors/post.js` · `atr.js` · `ui/hud.js`, `ui/hud.css` · `audio/mixer.js`, `audio/sfx.js`, `audio/music.js`.

## 15. Ngoài phạm vi
Vũ khí/tấn công; điều khiển bay tự do; nhiều mục tiêu; fail state; nhiều kết thúc; chỉ huy/thoại/phụ đề/radio; biến thể xe tăng không người (để sau); mobile/touch; localisation tiếng Việt.

## 16. Tiêu chí chấp nhận cho bản demo
1. Chơi hết TITLE → DEBRIEF không lỗi console, 3–6 phút ở tốc độ thường; từ START tới B1 ~18 s.
2. Ở B2, người xem *không* tự nhận ra xe tăng trong EO/LIDAR/IR; ở B5–B6, nhận ra ngay.
3. Các con số confidence hiển thị khớp mục 8 (±0.02).
4. Hot spot khoang động cơ phía sau là vùng sáng nhất khung IR ở B6.
5. Mọi chuỗi hiển thị là tiếng Anh; không có thoại/phụ đề.
6. B3: cả 3 đường (APPROACH, HOLD → hỏi lại, hết giờ → tự tiếp cận) đều tới B4. B7: CONTINUE quay lại prompt; RAISE ALERT tới DEBRIEF; debrief ghi đúng các quyết định.
7. B4 → B5 → B5_CLASSIFIED chạy hoàn toàn tự động (không có nút RESCAN/LIDAR); x-ray bật ở B5, tắt từ B6; `[ THERMAL ]` là nút thủ công.
8. `V` đổi 3RD ↔ FPV ở mọi state chơi được; zoom 1×/3×/10× (`Z`/wheel) chỉ ở FPV, không auto-zoom/pan; target box/hotspot/IR/LIDAR vẫn hoạt động; `ESC`/`P` mở `PAUSED`, RESUME tiếp tục đúng chỗ, audio và logic dừng.
9. Cảnh ban ngày trời trong, đồng hồ bắt đầu 13:20:00, không còn scanline/chromatic/desaturation; tiền tuyến hiện ra trong B0.
