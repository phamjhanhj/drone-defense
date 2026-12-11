# 07 — Asset List & Style Guide

> Trạng thái: **bản nháp chờ duyệt (Gate 2)**. Nguồn: GDD `05-gdd.md`. Demo nội bộ, không phát hành → chấp nhận license phi thương mại, nhưng **mọi file vẫn ghi vào `border-watch/assets/LICENSES.md`**.
>
> Ký hiệu nguồn: **AI** = Meshy/Tripo gói free (người dùng generate trên web, tải GLB) · **CC0** = Poly Haven / ambientCG / Kenney / Quaternius / Freesound CC0 · **PROC** = sinh bằng code (canvas/primitive/WebAudio) · **SL** = tái dùng asset Saltline (`saltline-reverse/assets/*.json`) · **FM** = tái dùng hàm trong `fresh-map/src/`.

## 1. Quy ước kỹ thuật chung

| Mục | Quy ước |
|---|---|
| Định dạng model | `.glb` (glTF 2.0 binary), texture nhúng, tối đa 2048² (hero) / 1024² (khác) |
| Đơn vị / trục | Mét, Y lên, mặt trước model nhìn về **−Z** (khớp `createTank` hiện có) |
| Pivot | Tâm đáy (điểm chạm đất) |
| Tri count | Xe tăng ≤ 60k, drone ≤ 15k, cây ≤ 3k (×LOD), đá ≤ 1k, tiền tuyến (M13–M18) ≤ 150k tổng |
| Material | PBR metallic-roughness; tên material rõ (`hull`, `track`, `engine_deck`…) |
| Đặt tên file | `snake_case`, vd. `tank_mbt_v1.glb`, `tex_dirt_road_albedo.jpg` |
| Thư mục | `border-watch/assets/models/`, `.../textures/`, `.../audio/sfx/`, `.../audio/music/` |
| Màu sắc hero | Xanh ô-liu bạc màu, bùn đất ở xích và gầm, **không phù hiệu, không số hiệu, không cờ** |

## 2. Model 3D

| ID | Asset | Beat dùng | Nguồn ưu tiên → dự phòng | Yêu cầu đặc biệt |
|---|---|---|---|---|
| M01 | **Xe tăng MBT** (hero) | B1–B7 | **AI** → CC0 (Sketchfab CC0 / Quaternius) → nâng cấp `createTank` (**FM**) | Tách được 5 vùng nhiệt (mục 5); không giống mẫu thật cụ thể; ≤ 60k tri |
| M02 | Lưới ngụy trang | B1–B7 | **PROC** (plane lưới + alpha texture lá, rủ theo hình xe) | Alpha-test, phủ ~40 % thân trước; có `tempC = 13` |
| M03 | Drone KESTREL-3 | INTRO | **FM** `createDrone` nâng cấp (thêm gimbal ball dưới thân, ăng-ten; model phải đẹp khi nhìn từ 3rd-person ~11 m và có hai cánh quạt trước tách riêng cho view-model FPV — Q23) → AI nếu muốn đẹp hơn | Rotor quay (`userData.update`), LED |
| M04 | Terrain | Toàn bộ | **PROC** heightmap (seed) 1600×1600 m | Vùng phẳng quanh TARGET, đường đất in vào heightmap |
| M05 | Cây lá rộng / thông (2–3 loại; rừng thưa ~480 cây, quanh mục tiêu ~50 — Q25) | Toàn bộ | **CC0** (Quaternius nature pack / Poly Haven) → PROC (thân trụ + tán icosphere noise) | InstancedMesh; LOD xa = billboard |
| M06 | Cỏ | Gần camera | **FM** `createGrass` (InstancedMesh) | Chỉ quanh TARGET và khu bay thấp B4 |
| M07 | Đá / tảng | Toàn bộ | **CC0** (Poly Haven rocks) → PROC | Instanced |
| M08 | Cột mốc biên giới | B0 | **PROC** (trụ bê tông + nắp, không chữ quốc gia, chỉ số hiệu hư cấu "B-117") | Mỗi 150 m |
| M09 | Hàng rào dây thép 2 lớp | B0 | **PROC** (cọc + dây line segments) | Phía z > 0 |
| M10 | Đồn/chốt biên (nhìn từ xa) | B0 | **SL** `jersey_barrier`, `light_mast`, `barrel`, `crate_wood` + 1 nhà container PROC | Chỉ là tiểu cảnh xa |
| M11 | Vệt xích trên đất | B4–B6 | **PROC** decal (texture canvas) trên terrain | Dẫn từ đường đất vào tán cây |
| M12 | Template MBT (đường viền) | B5_LIDAR | **PROC** từ edges của M01 (`EdgesGeometry`) | Overlay "match" |

### Tiền tuyến (procedural)

Phía nhà (z > 0), tuyến tuần tra B0 bay thấp qua (Q22). Toàn bộ **PROC** trong `src/world/frontline.js`; tổng tri ≤ 150k; `tempC` ≈ nhiệt đất (mục 5 / GDD 7.4), riêng ụ pháo cối +2 °C.

| ID | Asset | Beat dùng | Nguồn | Yêu cầu đặc biệt |
|---|---|---|---|---|
| M13 | Chiến hào + bao cát (2 tuyến zig-zag) | B0 | **PROC** (rãnh đào vào terrain + khối bao cát InstancedMesh) | `tempC ≈ ground` |
| M14 | Lô cốt mái gỗ (3–4 cái) | B0 | **PROC** (hộp + mái khúc gỗ xếp + đất phủ) | `tempC ≈ ground` |
| M15 | Ụ pháo cối (3 cái) | B0 | **PROC** (vòng bao cát + hố + ống/đế đơn giản) | `tempC = ground + 2 °C` |
| M16 | Rào kẽm gai concertina (hướng ra biên) | B0 | **PROC** (line segments/ống xoắn instanced) | `tempC ≈ ground` |
| M17 | Đường mòn (footpath) | B0 | **PROC** decal/canvas trên terrain, nối các vị trí | Dùng chung kỹ thuật M11 |
| M18 | Hố đạn pháo (shell craters) | B0 | **PROC** (đục heightmap cục bộ + decal cháy sém) | `tempC ≈ ground` |

## 3. Texture

| ID | Texture | Dùng cho | Nguồn |
|---|---|---|---|
| T01 | Cỏ khô / đất đồi (albedo + normal + roughness, tiling) | Terrain | **CC0** ambientCG (`Grass00x`, `Ground0xx`) |
| T02 | Đường đất | Terrain mask | **CC0** ambientCG → PROC canvas |
| T03 | Đá | M07 | **CC0** Poly Haven |
| T04 | Lá cây alpha | M05, M02 | **CC0** |
| T05 | Sơn ô-liu + bùn + gỉ cho xe tăng | M01 (nếu model AI texture kém) | **PROC** `metalTexture` (**FM** `textures.js`) |
| T06 | **Heat mask** xe tăng | IR | **PROC** — xem mục 5 |
| T07 | Vệt xích decal | M11 | **PROC** canvas |
| T08 | Sky ban ngày trời trong (xanh, mặt trời ~45°) | Nền | **PROC** gradient shader (hoặc HDRI CC0 Poly Haven "clear day" độ phân giải 2k) |
| T09 | Noise/grain rất nhẹ, vignette lens | Post FX | **PROC** (đã bỏ scanline — Q22) |

## 4. VFX / shader (code, không phải file)

| ID | Hiệu ứng | Beat |
|---|---|---|
| V01 | EO post: grain rất nhẹ + vignette (không chromatic/scanline/desaturate/blockiness — Q22); ánh nắng + bóng đổ + haze nhẹ | Toàn bộ |
| V02 | 3D scan: mesh tái dựng nhiễu theo `q`, mặt phẳng quét, wireframe cyan | B2_3D, B5_3D |
| V03 | LIDAR beam array: ~48 kênh từ drone, raycast thật lên tán/xe/đất (lọt kẽ lá), điểm màu tán xanh lục / xe cyan / đất hổ phách, beam là line mờ dần từ drone | B2_LIDAR, B5_LIDAR |
| V04 | IR white-hot: material override theo `tempC`/heat mask, attenuation, blur, NETD noise | B0 (tùy), B2_IR, B6_IR |
| V05 | "Link established" nhiễu → rõ | INTRO → B0 |
| V06 | Khói xả mỏng (chỉ thấy trong IR, nóng) | B6 |
| V07 | Rung camera, haze nhẹ (FogExp2 density thấp) | Toàn bộ |
| V08 | X-ray: tán cây trên xe mờ ~12 % + ghost cyan fresnel của xe tăng vẽ xuyên cây | B5_3D, B5_LIDAR, B5_CLASSIFIED (tắt từ B6) |
| V09 | View `THIRD` (HFOV 70°) và FPV mũi drone (HFOV 95°/zoom 1×/3×/10×; view-model hai cánh quạt trước với đĩa mờ ở góc trên; reticle chỉ FPV) + badge `VIEW 3RD`/`VIEW FPV` | Mọi state chơi được |
| V10 | Overlay `PAUSED` (làm mờ nền, nút RESUME/RESTART, bảng phím) | Mọi state chơi được |

## 5. Yêu cầu vùng nhiệt cho xe tăng (bắt buộc cho IR)

Model xe tăng phải có cách xác định 5 vùng sau. Thứ tự ưu tiên cách làm:

1. **Material riêng** cho từng vùng trong GLB (`engine_deck`, `exhaust`, `running_gear`, `barrel`, `hull`) — nếu tự tách được trong Blender.
2. **Heat mask texture** (T06) vẽ theo UV của model: R = vùng engine deck, G = exhaust, B = running gear; còn lại = hull. Vẽ bằng canvas từ bounding box nếu UV khó dùng.
3. **Proxy mesh**: hộp/khối mỏng đặt sát bề mặt khoang động cơ và ống xả, chỉ hiện ở chế độ IR — cách chắc chắn nhất với model AI (một khối mesh liền).

| Vùng | Vị trí trên model (trục: mũi = −Z) | °C |
|---|---|---|
| engine_deck | 1/3 sau của nóc thân (z dương), sau tháp pháo | 78 |
| exhaust | Tấm đuôi / hai bên đuôi | 64 |
| running_gear | Bánh + xích hai bên | 28 |
| hull + turret | Phần còn lại | 16 |
| barrel | Nòng | 13 |

## 6. Prompt soạn sẵn cho Meshy / Tripo (M01, M03)

**M01 — text-to-3D (Meshy 6 Lite / Tripo):**
```
Generic modern main battle tank, no insignia, no markings, no flags, no numbers.
Low flat hull, tracked running gear with 6 road wheels per side, rounded cast turret,
long smoothbore gun barrel, rear engine deck with grille louvers, exhaust outlets at the rear.
Faded olive drab paint with mud on lower hull and tracks. Realistic, game-ready, single object,
centered, front facing -Z. PBR textures.
```
Negative / lưu ý: tránh mọi biểu tượng; nếu output có chữ/số, chọn bản khác hoặc xoá bằng texture.

**M01 — image-to-3D (khuyến nghị, kiểm soát tốt hơn):** tôi sẽ vẽ lại 1 ảnh tham chiếu 3/4 góc trước-trái (render từ `createTank` nâng cấp + tô màu) ở Phase 2, bạn upload ảnh đó vào Meshy/Tripo.

**M03 — drone (tùy chọn):**
```
Compact military quadcopter surveillance drone, matte dark grey, four arms with rotors,
gimbal camera ball under the body, small antennas, no logos. Realistic, game-ready.
```

Quy trình nhận file: bạn tải 2–4 biến thể `.glb` vào `border-watch/assets/models/incoming/` → tôi kiểm tra scale/pivot/tri/hướng mũi, chọn 1, đổi tên `tank_mbt_v1.glb`, tạo vùng nhiệt (mục 5), ghi `LICENSES.md`.

## 7. Âm thanh — SFX

| ID | SFX | Beat | Nguồn | Ghi chú |
|---|---|---|---|---|
| S01 | Rotor drone loop | Toàn bộ | **PROC** WebAudio (noise + harmonic, tham khảo catalog Saltline) → CC0 | Pitch theo tốc độ, to hơn ở B4 |
| S02 | Gió loop | Toàn bộ | **PROC** (filtered noise) | Tăng ở B2, B4 |
| S03 | UI beep / click / hover | Mọi nút | **PROC** | 3 biến thể |
| S04 | Anomaly beep | B1 | **PROC** | 2 nốt, vàng |
| S05 | 3D scan sweep | B2_3D, B5_3D | **PROC** | Rising sweep 5 s + tick |
| S06 | LIDAR sweep + tick dữ liệu | B2_LIDAR, B5_LIDAR | **PROC** | Ping lặp theo quạt quét |
| S07 | IR switch (relay + hum) | Đổi EO/IR | **PROC** | |
| S08 | Servo zoom | Đổi nấc zoom FPV | **PROC** | Rất nhỏ (không còn pan gimbal) |
| S09 | Lock tone | B5_CLASSIFIED | **PROC** | |
| S10 | Hot spot alert (2 nốt) | B6_HOTSPOT | **PROC** | |
| S11 | Báo động trạm (klaxon ngắn lặp) | B7_ALERT | **PROC** → CC0 | Duck nhạc −6 dB |
| S12 | Tick đếm ngược (thường / nhanh 3 s cuối) + âm hết giờ | B3 | **PROC** | |
| S16 | Âm nhắc quyết định (lặp mỗi 5 s) | B7 | **PROC** | Rất nhỏ |
| S13 | Động cơ xe tăng idle (xa, low-pass) | B4–B7 khi < 200 m | **CC0** Freesound (diesel idle) → PROC | Rất nhỏ |
| S14 | Link established (nhiễu → sạch) | INTRO | **PROC** | |
| S15 | Lập SPOT REPORT (data burst) | B7_ALERT | **PROC** | |

## 8. Âm thanh — nhạc

| ID | Track | Beat | Nguồn |
|---|---|---|---|
| A01 | Ambient `calm` loop (pad + drone trầm) | B0 | **PROC** WebAudio hoặc CC0 |
| A02 | Lớp `tension` (pulse, tick) chồng lên A01 | B1–B4 | **PROC** |
| A03 | Lớp `reveal` (sub hit, low brass pad) | B5–B7 | **PROC** / CC0 |
| A04 | Stinger CLASSIFIED / LIKELY CREWED | B5, B6 | **PROC** |
| A05 | Debrief outro | DEBRIEF | **PROC** / CC0 |

## 9. Thoại

Không có (Q16) — không cần asset VO hay phụ đề.

## 10. Truy vết beat → asset (kiểm tra đủ)

| Beat | Model | VFX | SFX / nhạc |
|---|---|---|---|
| TITLE/INTRO | M03, M04, M05 | V05, V07 | S01, S14, A01 |
| B0 | M04–M10, M13–M18 | V01, V04 (tùy), V09 | S01, S02, S03 (beep waypoint), A01 |
| B1 | M01, M02, M05 | V01 | S04, A02 |
| B2 | M01, M02, M05 | V02, V03, V04, V09 | S05, S06, S07, S08 |
| B3 / B3_HOLD | M01, M02 | V01 | S03, S12, A02 |
| B4 | M01, M06, M11 | V01, V07 | S01, S02, S13, A02 |
| B5 | M01, M12 | V02, V03, V08, V09 | S05, S06, S09, A03, A04 |
| B6 | M01 (vùng nhiệt) | V04, V06 | S07, S10, A04 |
| B7 / B7_HOLD | M01 | V04 | S03, S16, S13, A03 |
| B7_ALERT | M01 | Alarm frame (UI) | S11, S15 |
| DEBRIEF | — | — | A05 |
