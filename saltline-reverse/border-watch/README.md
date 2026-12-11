# BORDER WATCH — greybox M1

Bản chơi thử sớm để duyệt GDD (`../docs/border-watch/05-gdd.md`). Model là primitive, âm thanh là beep WebAudio tạm; chưa có asset AI/CC0.

## Chạy

```bash
cd /Users/quangnguyen/Projects/drone-defense
python3 -m http.server 8765
# mở http://localhost:8765/saltline-reverse/border-watch/
```

Cần chạy qua HTTP (ES modules + import map trỏ `../fresh-map/node_modules/three`).

## Điều khiển

| Phím | Tác dụng |
|---|---|
| Click / `SPACE` | Nút chính (quét; APPROACH ở B3; **START ENGAGE** ở B7) |
| `A` | RAISE ALERT ở B7 |
| `X` | Nút phụ (HOLD ở B3; CONTINUE MONITORING ở B7) |
| Kéo chuột | Xoay gimbal (chỉ khi đang quét / theo dõi) |
| Wheel | Zoom 1–12× |
| `1` / `2` | EO / IR (khi không đang quét) |
| `F1` | Ẩn/hiện HUD · `ESC` tạm dừng · `SPACE` bỏ qua intro |

## Tham số URL

| Tham số | Tác dụng |
|---|---|
| `?beat=REVIEW` | Nhảy thẳng vào beat (`TITLE INGRESS CONTACT TURN SCAN_3D SCAN_IR PHOTO CLASSIFIED REVIEW B7 B7_HOLD B7_ALERT ENGAGE_PLAN ENGAGE_MOVE ENGAGE_RELOCK ENGAGE_WIND ENGAGE_DIVE DEBRIEF`) |
| `?fast=1` | Thời gian ×4 |
| `?q=low` | Máy yếu: ít cây, không shadow, pixel ratio 1 |
| `?seed=4207` | Seed terrain/cây |
| `?autoplay=1\|2\|3&sim=1` | Kiểm thử headless: tự chơi (1 = CONTINUE→ALERT; 2 = ALERT ngay; **3 = START ENGAGE → tracking bug**); `&stopAt=ENGAGE_DIVE&stopT=4` dừng để chụp |

## Cấu trúc

| File | Vai trò |
|---|---|
| `src/config.js` | **Mọi hằng số cân chỉnh** (GDD §4–§8): khoảng cách, thời gian, nhiệt độ, trọng số confidence, sương… |
| `src/game/flow.js` | State machine B0…DEBRIEF, ATR confidence, QTE B3, lựa chọn B7, nhánh ENGAGE, debug warp |
| `src/game/engage.js` | Hiệu ứng nhánh ENGAGE: đường mô phỏng cyan, khói, đường rơi theo gió, tracking bug + beacon |
| `src/game/rig.js` | Drone + gimbal camera (slew, pan, zoom, rung) |
| `src/world/` | Terrain, cây, biên giới, xe tăng greybox (part có `userData.tempC`) |
| `src/sensors/` | Post EO/IR, IR white-hot, LIDAR point cloud, 3D scan |
| `src/ui/` | HUD DOM theo mockup |
| `src/audio/sfx.js` | Beep/rotor/báo động WebAudio tạm |

Trang thử riêng từng module: `world-test.html`, `sensors-test.html`, `hud-test.html`.
