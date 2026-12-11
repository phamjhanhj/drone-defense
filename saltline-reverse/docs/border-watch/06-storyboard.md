# 06 — Storyboard: BORDER WATCH

> Trạng thái: **bản nháp chờ duyệt (Gate 2)**. Căn cứ: `05-gdd.md` §5–§9 và `03-narrative.md` (đã cập nhật theo kịch bản mới Q16–Q18).
> Mockup HUD: [`mockups/hud-mockups.html`](mockups/hud-mockups.html) — đã dựng 5 khung: **B0, B2 (LIDAR), B3, B6 (hot spot), B7**. Các state còn lại chỉ có phác ASCII bên dưới.
> Mọi chữ hiển thị trong game là tiếng Anh; tài liệu này tiếng Việt.

## Tóm tắt thay đổi kịch bản (Q16–Q18, đã áp vào GDD)

- Bỏ BASTION/TOC: **không radio, không VO, không phụ đề**. Chỉ WARDEN (người chơi) và KESTREL-3 + ATR tương tác qua HUD.
- B3 là lựa chọn có giờ (QTE): `[ APPROACH ]` / `[ HOLD ]` + thanh `AUTO-APPROACH IN 10s`. HOLD → orbit ~12 s, log `OPERATOR HOLD — OBSERVING`, rồi hỏi lại. Hết giờ → coi như APPROACH, log `NO OPERATOR INPUT — AUTO-APPROACH`. `B3_RADIO` → `B3_HOLD`.
- B7 là lựa chọn không giờ: `[ RAISE ALERT ]` (đỏ, lớn) / `[ CONTINUE MONITORING ]`. CONTINUE → `B7_HOLD` (giữ overwatch ~15 s rồi hỏi lại). RAISE → `B7_ALERT` (viền HUD đỏ nhấp nháy, banner `ALERT RAISED`, mục tiêu đánh dấu đỏ, thẻ SPOT REPORT có thêm dòng `ALERT    RAISED BY WARDEN 13:22:30`) → `DEBRIEF`. `B7_RADIO` → `B7_ALERT`.
- B0 không có radio check, chỉ log tuần tra.
- **M1.2 (Q23–Q25)**: bỏ gimbal — chỉ còn view `THIRD` (mặc định, camera bám sau ~11 m / 6 m, thấy drone) và `FPV` (`V`); zoom nấc 1×/3×/10× chỉ ở FPV (`Z`/wheel), không pan, không auto-zoom; reticle chỉ ở FPV. Detect 350 m, far orbit 350 m. Các số `4.0×`/`2.5×`/`6.0×` và `648 m`/`602 m` trong ASCII bên dưới đã bỏ/đổi theo đó; mockup HTML chưa cập nhật.

Quy ước thời lượng: thời gian thường (`?fast=1` chia 4). Chuyển cảnh mặc định là cắt thẳng trừ khi ghi khác. Âm: chỉ UI beep, tick, ambient, rotor, alarm trạm (không squelch/VO).

---

## Các panel

### 1. TITLE
- **Shot**: màn hình tĩnh, nền đen, đường ngắm mờ + hạt nhiễu; chữ `BORDER WATCH` lớn giữa khung.
- **Màn hình**: `[ START MISSION ]`, gợi ý `Headphones recommended`.
- **Vào/ra**: vào bằng fade từ đen; click → INTRO (resume AudioContext).
- **Âm**: hum điện rất khẽ. **Thời lượng**: chờ input.

### 2. INTRO  *(có thumbnail)*
- **Shot**: camera 3rd-person, KESTREL-3 bay ngang khung từ trái sang phải, nắng ban ngày trời trong, bám đuôi; sau cùng cắt sang feed với hiệu ứng "link established" (nhiễu → rõ).
- **Màn hình**: chữ `BORDER WATCH` mờ dần; không HUD cho tới lúc cắt.
- **Vào/ra**: vào bằng cut từ TITLE; ra bằng cut + glitch nhiễu sang B0. Space để bỏ qua.
- **Âm**: rotor đi ngang (doppler nhẹ), gió, ambient `calm`; tiếng "link up" beep ngắn ở lúc cắt. **Thời lượng**: 3 s.

```
+--------------------------------------+
|        ~ sky xanh, nang ~            |
|   BORDER WATCH                       |
|            __                        |
|        ---(KE)---->   drone          |
|  ______________________________      |
+--------------------------------------+
```

### 3. B0 — Patrol  *(mockup: khung B0; có thumbnail)*
- **Shot**: camera 3rd-person bám sau drone (~11 m sau / 6 m trên, thấy model drone, HFOV 70°), ALT 55 m, drone bay 38 m/s lướt qua một phần tiền tuyến phía nhà rồi dọc biên; chiến hào, lô cốt, đồi, cụm cây, đường đất, cột mốc, nắng ban ngày.
- **Màn hình**: top bar đủ telemetry, ATR log (`PATROL ROUTE 3 — WP 2/6`, `ATR SCAN ACTIVE — NO CONTACTS`), panel ACTIONS (gợi ý phím `1`/`2`), `MODE EO`, badge `VIEW 3RD`, nút `[ FPV ]` (không reticle ở 3RD).
- **Vào/ra**: vào từ INTRO; ra khi tới P_detect (350 m) → B1 (không cắt; bbox hiện ngay).
- **Âm**: rotor, gió, ambient `calm`; beep đổi mode khi bấm 1/2. **Thời lượng**: ~15 s.

```
+--------------------------------------+
|KESTREL-3 LINK ALT SPD HDG     13:20  |
|BAT 84%  GRID K74  VIEW 3RD [ FPV ]   |
|   ~~~ hills ~~~~  ||'trees'||        |
|          \   +   /   posts: | | | |  |
| ATR LOG   \road/          [ACTIONS]  |
+--------------------------------------+
```

### 4. B1 — Anomaly  *(có thumbnail)*
- **Shot**: drone giảm tốc về hover trong 2.5 s; ~4 s sau detect camera re-frame về phía mục tiêu (3rd-person dời lên đường mục tiêu→drone, nhìn qua drone), không zoom; mục tiêu ở rìa một cụm cây nhỏ, dưới tán che.
- **Màn hình**: box vàng nhấp nháy `OBJ-01 UNKNOWN // CONF 0.15 // RNG 350 m` hiện ngay lúc detect; log `ATR: ANOMALY DETECTED`, rồi `ATR TRACKING OBJ-01 RNG ~312M`; nút `[ 3D SCAN ]` chỉ hiện sau dòng TRACKING.
- **Vào/ra**: vào từ B0 liên tục (không cắt); ra khi bấm → B2_3D.
- **Âm**: beep cảnh báo nhẹ, ambient chuyển lớp `tension`. **Thời lượng**: 15–20 s (chờ bấm).

```
+--------------------------------------+
|  ...telemetry...          EO         |
|          +- -+                        |
|                 OBJ-01 UNKNOWN 0.15   |
|          +- -+   350m (box nhay vang) |
|  ATR: ANOMALY DETECTED   [ 3D SCAN ] |
+--------------------------------------+
```

### 5. B2_3D
- **Shot**: orbit R=350 m, 3°/s; camera bám mục tiêu; người chơi chỉ đổi view (`V`) và zoom nấc ở FPV (không pan).
- **Màn hình**: mặt phẳng quét chạy dọc mục tiêu, mesh wireframe cyan dựng dần (blob méo, thấp-dài); thanh tiến trình `3D SCAN`; nút bị khoá khi đang chạy.
- **Vào/ra**: vào từ B1 khi bấm; ra khi xong → hiện `[ LIDAR SWEEP ]` (chờ bấm) → B2_LIDAR.
- **Âm**: tiếng quét tăng dần, tick dữ liệu. **Thời lượng**: 5 s (+ chờ bấm).

### 6. B2_LIDAR  *(mockup: khung B2; có thumbnail)*
- **Shot**: như B2_3D; nền tối đi (EO giảm 70%).
- **Màn hình**: quạt quét quay, point cloud thưa (đa số điểm trên tán cây, một khối thấp dài), box vàng `OBJ-01 UNKNOWN 0.25 350m`, thanh `LIDAR SWEEP`, log 3D/LDR, action `[ THERMAL ]` khi xong. Mockup vẽ thời điểm vừa xong 100%.
- **Vào/ra**: vào từ B2_3D khi bấm; ra khi xong và bấm `[ THERMAL ]` → B2_IR.
- **Âm**: sweep, tiếng "ping" khi điểm xuất hiện. **Thời lượng**: 6 s (+ chờ bấm).

```
+--------------------------------------+
|  ...telemetry...     LIDAR           |
|    . : .:.  ..:.:  .:.  (tan cay)    |
|   .:.:.:..\  |  /..:.:.              |
|        +-.:.:.:-+ OBJ-01 UNKNOWN     |
|        |  ....  | 0.25 350m          |
|  [LIDAR SWEEP =========] 100%        |
|  ATR LOG                  [THERMAL]  |
+--------------------------------------+
```

### 7. B2_IR
- **Shot**: như trước; chuyển sang IR white-hot; 4 s phân tích.
- **Màn hình**: `MODE IR WHT`, vệt ấm nhòe (đỉnh ~43 °C), thanh tiến trình `THERMAL`.
- **Vào/ra**: vào từ bấm `[ THERMAL ]`, có hiệu ứng đổi mode (flash trắng 0.2 s); ra → B2_RESULT.
- **Âm**: beep đổi mode, tiếng sensor hum. **Thời lượng**: 4 s.

### 8. B2_RESULT
- **Shot**: giữ khung.
- **Màn hình**: panel kết quả trượt từ phải: `CLASS: INCONCLUSIVE`, ứng viên `TRUCK 0.34 / TRACKED VEH 0.29 / DEBRIS 0.22`.
- **Vào/ra**: từ B2_IR; sau 3 s → B3 (panel vẫn giữ).
- **Âm**: tông "không kết luận" thấp. **Thời lượng**: 3 s.

### 9. B3 — Prompt (QTE)  *(mockup: khung B3; có thumbnail)*
- **Shot**: orbit R=350 m; nền mờ 30%.
- **Màn hình**: modal `SIGNATURE WEAK — CLOSE IN TO VERIFY?`, dòng `BAT 71% · EST. RANGE AFTER APPROACH 100 m`, hai nút `[ APPROACH ]`, `[ HOLD ]`, thanh đếm ngược `AUTO-APPROACH IN 10s`; panel `CLASS: INCONCLUSIVE` còn ở bên phải.
- **Vào/ra**: từ B2_RESULT; APPROACH hoặc hết 10 s (log `NO OPERATOR INPUT — AUTO-APPROACH`) → B4; HOLD → B3_HOLD.
- **Âm**: tick mỗi giây, nhanh hơn ở 3 s cuối; beep xác nhận. **Thời lượng**: tối đa 10 s.

```
+--------------------------------------+
|  ...telemetry...          EO         |
|     +--------------------------+     |  [RESULT]
|     | SIGNATURE WEAK - CLOSE IN|     |  INCONCL.
|     | BAT 71% EST RANGE 100 m  |     |  TRUCK .34
|     | [APPROACH]    [HOLD]     |     |  TRACKED .29
|     | ======== AUTO-APPROACH 7s|     |  DEBRIS .22
+--------------------------------------+
```

### 10. B3_HOLD
- **Shot**: orbit R=350 m tiếp tục; người chơi vẫn đổi view/zoom FPV được.
- **Màn hình**: modal ẩn, log `OPERATOR HOLD — OBSERVING`, HUD bình thường.
- **Vào/ra**: từ B3 khi bấm HOLD; sau ~12 s → quay lại B3 (đếm ngược 10 s mới).
- **Âm**: ambient `tension`, rotor; beep khi modal quay lại. **Thời lượng**: ~12 s.

### 11. B4 — Approach  *(có thumbnail)*
- **Shot**: rail hạ ALT 55→40 m, vòng sang phía sau-bên mục tiêu, dừng ở R=100 m; rung ×2; camera tự bám.
- **Màn hình**: RNG giảm, BAT giảm, `EST` confidence nhích 0.29 → ~0.63, không có nút.
- **Vào/ra**: từ B3 (APPROACH hoặc auto) bằng cut mềm sang camera rail; ra cuối rail → B5_3D.
- **Âm**: rotor to dần, gió, nhạc dồn nhịp. **Thời lượng**: ~18 s.

```
+--------------------------------------+
| ALT 48m SPD 20 ...        EO         |
|                                      |
|      ###trees###                     |
|        +-[ ]-+  OBJ-01 EST 0.48      |
|        '     '  RNG 310m             |
|  (rung nhe)                          |
+--------------------------------------+
```

### 12. B5_3D
- **Shot**: orbit R=100 m, 5°/s; `V` và zoom nấc ở FPV mở.
- **Màn hình**: tự quét 3D ~0.8 s sau khi tới nơi (không có nút), 5 s, kèm x-ray (tán cây mờ ~12 %, ghost cyan của xe xuyên cây); mesh rõ thân, tháp pháo, nòng; thanh tiến trình.
- **Vào/ra**: từ B4; xong → tự động B5_LIDAR.
- **Âm**: sweep, tick. **Thời lượng**: ~0.8 s + 5 s.

### 13. B5_LIDAR
- **Shot**: như B5_3D.
- **Màn hình**: beam LIDAR từ drone quét 6 s (điểm xe cyan lấp ló qua kẽ lá), x-ray còn bật, rồi overlay đường viền template MBT khớp lên (hiệu ứng match); `CONF` đếm lên.
- **Vào/ra**: từ B5_3D; xong → B5_CLASSIFIED.
- **Âm**: sweep, "match" chime. **Thời lượng**: 6 s.

### 14. B5_CLASSIFIED  *(có thumbnail)*
- **Shot**: orbit tiếp, mục tiêu nằm giữa khung.
- **Màn hình**: banner cam đỏ `CLASSIFIED: MAIN BATTLE TANK — CONF 0.91`, box chuyển cam đỏ, viền template; sau 3 s hiện `[ THERMAL ]`.
- **Vào/ra**: từ B5_LIDAR; ra khi bấm → B6_IR.
- **Âm**: lock tone, nhạc dừng một nhịp, stinger `reveal`. **Thời lượng**: 3 s (+ chờ bấm).

```
+--------------------------------------+
| CLASSIFIED: MAIN BATTLE TANK  0.91   |
|                                      |
|   +--------------------+             |
|   |  ___[=====___      | MBT 0.91    |
|   | /__O_O_O_O_O_\     | 100m        |
|   +--------------------+             |
|  ATR LOG                  [THERMAL]  |
+--------------------------------------+
```

### 15. B6_IR
- **Shot**: camera re-frame vào nửa sau xe, góc sau-bên (không auto-zoom; người chơi tự zoom ở FPV).
- **Màn hình**: `MODE IR WHT`, hot spot sáng dần 3 s, reticle sáng-xám.
- **Vào/ra**: từ bấm `[ THERMAL ]`, flash đổi mode; xong phân tích → B6_HOTSPOT.
- **Âm**: beep đổi mode, hum tăng dần. **Thời lượng**: ~3–4 s.

### 16. B6_HOTSPOT  *(mockup: khung B6; có thumbnail)*
- **Shot**: giữ khung B6_IR; xe tăng mid-grey, khoang động cơ + ống xả trắng chói.
- **Màn hình**: box cam đỏ `MBT 0.91 102m`; marker `HOT SPOT 1: ENGINE DECK 78°C`, `HOT SPOT 2: EXHAUST 64°C`; kết luận `ENGINE ACTIVE — LIKELY CREWED (0.86)`; log ATR.
- **Vào/ra**: từ B6_IR; sau 2 s → B7.
- **Âm**: âm cảnh báo hai nốt, stinger `LIKELY CREWED`. **Thời lượng**: 2 s.

```
+--------------------------------------+
| ...ALT 40m...          IR WHT        |
|  +-----------------------------+     |
|  |====barrel==[turret]##(O)====|  HOT SPOT 1
|  | o o o o o o o   (O)exhaust  |  ENGINE DECK 78C
|  +-----------------------------+  HOT SPOT 2
|   ENGINE ACTIVE - LIKELY CREWED (0.86)
+--------------------------------------+
```

### 17. B7 — Alert prompt  *(mockup: khung B7, nửa nút)*
- **Shot**: giữ khung B6; không timeout.
- **Màn hình**: `[ RAISE ALERT ]` (đỏ, lớn gấp đôi, nhấp nháy 1 Hz) và `[ CONTINUE MONITORING ]` (nhỏ, trung tính).
- **Vào/ra**: từ B6_HOTSPOT; RAISE → B7_ALERT; CONTINUE → B7_HOLD.
- **Âm**: nhạc `reveal` giữ; beep mỗi lần nhấp nháy rất nhỏ. **Thời lượng**: chờ input.

### 18. B7_HOLD
- **Shot**: giữ khung, drone hover overwatch; `V`/zoom FPV mở như B6.
- **Màn hình**: log `OPERATOR: CONTINUE MONITORING`, ATR tiếp tục cập nhật hot spot.
- **Vào/ra**: từ B7 khi CONTINUE; sau ~15 s → B7 (hỏi lại).
- **Âm**: ambient, rotor. **Thời lượng**: ~15 s.

### 19. B7_ALERT  *(mockup: nửa thẻ SPOT REPORT, viền đỏ, banner)*
- **Shot**: giữ khung; mục tiêu đánh dấu đỏ.
- **Màn hình**: viền HUD đỏ nhấp nháy, banner `ALERT RAISED`, thẻ SPOT REPORT (GDD §9.4) + dòng `ALERT    RAISED BY WARDEN 13:22:30`; mockup gộp B7 và B7_ALERT vào một khung để duyệt.
- **Vào/ra**: từ B7 khi RAISE; sau 8 s → DEBRIEF (fade đen).
- **Âm**: báo động trạm (klaxon ngắn lặp), data burst, stinger kết. **Thời lượng**: 8 s.

### 20. DEBRIEF
- **Shot**: fade đen, nền tối phẳng.
- **Màn hình**: `MISSION COMPLETE`, `MISSION TIME mm:ss`, `SCANS RUN 6`, `CLOSEST RANGE 102 m`, `FINAL CLASS MBT 0.91`, `CREW ASSESSMENT LIKELY 0.86`, `APPROACH OPERATOR | AUTO (TIMEOUT)`, `HOLDS n`, `MONITOR EXTENSIONS n`, `ALERT RAISED 13:22:30 (+mm:ss AFTER CREW ASSESSMENT)`, `[ REPLAY ]`.
- **Vào/ra**: fade 1 s từ B7_ALERT; click `[ REPLAY ]` → TITLE.
- **Âm**: nhạc kết, tắt rotor dần. **Thời lượng**: chờ input.

---

## Ghi chú mockup
- 5 khung trong `mockups/hud-mockups.html`: B0, B2 (B2_LIDAR), B3, B6 (B6_HOTSPOT), B7 (B7 + B7_ALERT gộp).
- Khung B6/B7 dùng cùng một cảnh nhiệt (xe tăng hình bóng chung, không phù hiệu).
