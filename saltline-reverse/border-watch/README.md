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
| Click / `SPACE` | Nút chính (quét; **START ENGAGE** ở B7) |
| `X` | Nút phụ (CONTINUE MONITORING ở B7) |
| Kéo chuột | Xoay gimbal (chỉ khi đang quét / theo dõi) |
| Wheel | Zoom 1–12× |
| `1` / `2` | EO / IR (khi không đang quét) |
| `F1` | Ẩn/hiện HUD · `ESC` tạm dừng · `SPACE` bỏ qua intro |

## Tham số URL

| Tham số | Tác dụng |
|---|---|
| `?beat=TRACK_SPOT` | Nhảy thẳng vào beat (`TITLE INGRESS TRACK_SPOT TRACK_APPROACH TRACK_FOLLOW SCAN_3D SCAN_IR CLOSE PHOTO CLASSIFIED REVIEW B7 B7_HOLD B7_ALERT ENGAGE_APPROACH ENGAGE_SMOKE ENGAGE_HEAT ENGAGE_FRAME ENGAGE_MARK ENGAGE_DIVE DEBRIEF`); alias cũ `CONTACT/TURN/WEAVE` vẫn nhận |
| `?fast=1` | Thời gian ×4 |
| `?q=low` | Máy yếu: ít cây, không shadow, pixel ratio 1 |
| `?seed=4207` | Seed terrain/cây |
| `?autoplay=1\|2\|3&sim=1` | Kiểm thử headless: tự chơi (1 = CONTINUE→ALERT; 2 = ALERT ngay; **3 = START ENGAGE → tracking bug**); `&stopAt=TRACK_SPOT\|TRACK_FOLLOW\|PHOTO\|ENGAGE_MARK\|ENGAGE_DIVE&stopT=…` dừng để chụp |

## Cấu trúc

| File | Vai trò |
|---|---|
| `src/config.js` | **Mọi hằng số cân chỉnh** (GDD §4–§8): khoảng cách, thời gian, nhiệt độ, trọng số confidence, sương… |
| `src/game/flow.js` | State machine INGRESS→TRACK_SPOT/APPROACH/FOLLOW→…→DEBRIEF, ATR confidence, lựa chọn B7, nhánh ENGAGE, debug warp |
| `src/game/engage.js` | Hiệu ứng nhánh ENGAGE: đường mô phỏng cyan, khói, đường rơi theo gió, tracking bug (LED nhấp nháy, không vòng beacon) |
| `src/game/rig.js` | Drone + gimbal camera (slew, pan, zoom, rung) |
| `src/world/` | Terrain, cây, biên giới, xe tăng greybox, hai vệt bánh xích (`tracks.js`, đường tâm lấy từ `GAP.PTS`) |
| `src/sensors/` | Post EO/IR, IR white-hot, LIDAR point cloud, 3D scan |
| `src/ui/` | HUD DOM theo mockup |
| `src/audio/sfx.js` | Beep/rotor/báo động WebAudio tạm |

Trang thử riêng từng module: `world-test.html`, `sensors-test.html`, `hud-test.html`.
