# 04 — Câu hỏi mở (Gate 1)

Mỗi câu có **đề xuất mặc định**. Bạn chỉ cần trả lời "OK" hoặc ghi lựa chọn khác. Kết luận sẽ được ghi vào mục **Đã chốt** cuối file và dùng làm đầu vào cho GDD.

| # | Câu hỏi | Lựa chọn | Đề xuất mặc định | Ảnh hưởng |
|---|---|---|---|---|
| Q1 | Thời điểm trong ngày | Ngày / Chạng vạng / Đêm | **Chạng vạng** — EO bắt đầu kém, IR có giá trị rõ, ánh sáng đẹp | Ánh sáng, sky, độ tương phản IR |
| Q2 | Địa hình & thời tiết | Đồi cỏ + rừng thưa / núi đá / đồng bằng; trời quang / sương mỏng / mưa | **Đồi cỏ + rừng thưa + đường đất + hàng cột mốc & hàng rào biên; sương mỏng** (sương làm quét xa mờ hợp lý) | Asset môi trường, fog |
| Q3 | Loại drone | Quadcopter / cánh bằng VTOL | **Quadcopter** (đã có `createDrone`, hover/orbit tự nhiên) | Rail camera, model |
| Q4 | Góc nhìn | 100% feed camera / có cutscene 3rd-person | **Feed camera + 1 cảnh 3rd-person ngắn lúc mở đầu** (giới thiệu drone) | Có cần model drone chất lượng cao không |
| Q5 | Điều khiển gimbal | Không / pan+zoom bằng chuột | **Có pan + zoom giới hạn** trong B2/B5/B6 (khoá trong lúc bay rail) — tăng cảm giác "tự tay quét" | Input, độ phức tạp |
| Q6 | Thứ tự quét ở B2 | Cố định 3D→IR (ban đầu 3D→LIDAR→IR, LIDAR bỏ ở Q26) / người chơi tự chọn | **Người chơi tự chọn**, cần chạy đủ 3 thì mới hiện kết quả | State machine |
| Q7 | Fail state | Không / pin / bị phát hiện / timeout | **Không có fail state** (demo); chỉ có ending phụ "UNVERIFIED" | Nhánh, độ dài |
| Q8 | Nhánh "báo cáo sớm" | Quay lại prompt / kết thúc UNVERIFIED | **Lần 1: TOC từ chối và quay lại prompt; lần 2: ending UNVERIFIED** | Narrative |
| Q9 | Biến thể xe tăng không người | Có / Không | **Không trong bản đầu**, để mở cho sau (thiết kế dữ liệu nhiệt đã hỗ trợ) | Scope |
| Q10 | Nút cảnh báo dẫn tới | Chỉ gửi báo cáo / có hành động tiếp | **Chỉ gửi báo cáo lên TOC**, không có hành động tấn công | Xác nhận ràng buộc thiết kế |
| Q11 | Ngôn ngữ UI & thoại | EN quân sự / VN / song ngữ | **HUD & log EN quân sự** (ngắn, đúng chất thiết bị) + **phụ đề/prompt tiếng Việt** | Text, font |
| Q12 | Voice-over | Không / TTS / thu âm | **TTS** (giọng BASTION, xử lý filter radio) — nếu chất lượng kém thì chỉ phụ đề | Audio pipeline |
| Q13 | Độ thật vs điện ảnh của hiệu ứng cảm biến | Thật / cân bằng / điện ảnh | **Cân bằng**: giữ logic đúng (IR đo nhiệt, ~~LIDAR là point cloud~~ [LIDAR đã bỏ — Q26], xa thì mờ) nhưng phóng đại hình ảnh cho dễ đọc | Shader |
| Q14 | Tên game & callsign | — | **BORDER WATCH**, người chơi WARDEN, drone KESTREL-3, TOC BASTION | Text |
| Q15 | Debrief có chấm điểm không | Có / chỉ thống kê | **Chỉ thống kê** (thời gian, số lần quét, conf, quyết định) | UI cuối |

## Đã chốt

Chốt ngày 2026-12-10. Người dùng sửa Q6, Q8, Q11; các câu còn lại theo đề xuất mặc định.

| # | Kết luận |
|---|---|
| Q1 | ~~Chạng vạng~~ → **ban ngày trời trong 13:20 (Q22)** |
| Q2 | Đồi cỏ + rừng thưa + đường đất + cột mốc & hàng rào biên; ~~sương mỏng~~ → trời trong, haze nhẹ (Q22) |
| Q3 | Quadcopter (từ `createDrone`) |
| Q4 | Feed camera + 1 cảnh 3rd-person ngắn lúc mở đầu |
| Q5 | ~~Pan + zoom giới hạn ở B2/B5/B6; khoá khi đang bay rail~~ → **thay bởi Q23**: không pan, zoom nấc 1×/3×/10× chỉ ở FPV |
| Q6 | **Thứ tự quét cố định: 3D → ~~LIDAR →~~ IR** (người chơi bấm từng bước, không chọn thứ tự; LIDAR bỏ ở Q26) |
| Q7 | Không có fail state |
| Q8 | ~~Prompt chỉ có [APPROACH] + radio xin phép/cho phép~~ → **thay bởi Q17** |
| Q9 | Chưa làm biến thể xe tăng không người |
| Q10 | ~~Gửi báo cáo lên TOC~~ → **thay bởi Q18** |
| Q11 | **Toàn bộ tiếng Anh** (HUD, log, prompt). Không có chữ tiếng Việt trong game |
| Q12 | ~~TTS + filter radio~~ → **không có thoại, không có phụ đề** (Q16) |
| Q13 | Cân bằng thật/điện ảnh |
| Q14 | BORDER WATCH / WARDEN / KESTREL-3 (BASTION bỏ — Q16) |
| Q15 | Debrief chỉ thống kê (thêm thống kê quyết định: ai quyết định tiếp cận, số lần HOLD/CONTINUE, thời điểm phát cảnh báo) |

### Thay đổi kịch bản (2026-12-10, sau Gate 1)

| # | Kết luận |
|---|---|
| Q16 | **Bỏ vai chỉ huy BASTION/TOC.** Chỉ còn tương tác giữa người giám sát (WARDEN) và drone (KESTREL-3 + ATR). **Không thoại, không phụ đề, không radio** |
| Q17 | **B3 là lựa chọn có đếm ngược (QTE)**: [APPROACH] / [HOLD], 10 s. HOLD → quan sát thêm ~12 s rồi hỏi lại. Hết giờ → tự tiếp cận, game đi tiếp bình thường |
| Q18 | **B7 là lựa chọn**: [RAISE ALERT] / [CONTINUE MONITORING], không đếm ngược. RAISE ALERT = báo động hệ thống tại trạm (viền đỏ, banner `ALERT RAISED`, mục tiêu đánh dấu đỏ, SPOT REPORT) → debrief. CONTINUE → theo dõi ~15 s rồi hỏi lại |

### Thay đổi sau playtest M1 (chốt 2026-12-10)

Người dùng playtest bản M1 và duyệt các thay đổi sau (Q1 "chạng vạng" và Q2 "sương mỏng" bị Q22 thay thế).

| # | Kết luận |
|---|---|
| Q19 | **Bay nhanh và thấp hơn, intro 15 s.** `PATROL_ALT` 120→55 m, `PATROL_SPEED` 14→~~32~~ 38 m/s (Q24), `INTRO_TIME` 6→3 s (3rd-person bám đuôi), `FAR_ORBIT_DEG_S` 0.8→~~2~~ 3 (Q24), `NEAR_ORBIT_DEG_S` 2→5, `APPROACH_TIME` 45→18 s, `NEAR_ORBIT_R` 150→100 m (slant range), `NEAR_ALT` 60→40 m. B1 giảm tốc trong ~~1.5~~ 2.5 s (Q24). Từ title tới B1 ~15 s: chase 3 s + ~11 s bay thấp qua tiền tuyến phía nhà. Công thức thermal/ATR giữ nguyên (MBT 0.91, crewed 0.86); khoảng cách gần nhất giờ ~100 m |
| Q20 | **Thêm góc nhìn FPV, phím `V` (và nút HUD).** ~~Chuyển giữa camera gimbal (không đổi) và camera mũi FPV (nhìn theo hướng bay, chúc ~10°, FOV ngang ~95°, không zoom/pan)~~ → **thay bởi Q23** (bỏ gimbal; 3RD ↔ FPV, zoom nấc ở FPV); chỉ ở các state chơi được. Target box, hotspot, IR (~~LIDAR~~ bỏ ở Q26) vẫn hoạt động ở FPV. Kèm **menu tạm dừng**: `ESC` hoặc `P` mở overlay `PAUSED` với `[RESUME]`, `[RESTART]` và bảng phím; logic game và âm thanh dừng, render vẫn chạy |
| Q21 | **[Phần x-ray và LIDAR bị thay bởi Q26 — chỉ còn nghĩa lịch sử; B5 vẫn tự quét nhưng là quét nhiệt]** **B5 tự quét + x-ray; LIDAR phát beam từ drone.** Sau B4, B5 tự bắt đầu 3D scan (~0.8 s sau khi tới nơi) với x-ray (tán cây trên xe mờ ~12 %, bóng cyan fresnel của xe tăng vẽ xuyên cây), rồi tự chạy LIDAR, rồi CLASSIFIED; bỏ nút [RESCAN]; x-ray tắt từ B6; [THERMAL] ở `B5_CLASSIFIED` vẫn là nút thủ công. LIDAR thiết kế lại: dàn ~48 kênh dọc quét ngang qua khu mục tiêu, ray hit thật lên tán/xe/đất có lọt qua kẽ lá; ở xa (~350 m, sau Q24) gần như chỉ trả về tán cây, ở ~100 m xe tăng lấp ló qua kẽ hở. Canopy occlusion = tỉ lệ beam hướng tới xe bị tán chặn. Màu điểm: tán xanh lục, xe cyan, đất hổ phách; beam vẽ là đường mờ dần từ drone (cách vẽ theo view: xem Q23) |
| Q22 | **Ban ngày trời trong, bỏ filter TV, thêm tiền tuyến.** Ánh sáng CLEAR DAYTIME (mặt trời ~45°, trời xanh, haze nhẹ theo khoảng cách, có bóng đổ); đồng hồ game bắt đầu **13:20:00** (thay 18:41:00). EO bỏ filter "TV" (không scanline/chromatic/giảm bão hoà; chỉ grain rất nhẹ + vignette) — nhìn thực tế, chưa dùng shader nâng cao. Look IR white-hot giữ nguyên (~~white-hot~~ → thay bằng ironbow ở Q26). Tuyến tuần tra bay thấp qua **tiền tuyến phía nhà** (2 tuyến chiến hào zig-zag + bao cát, 3–4 lô cốt mái gỗ, 3 ụ pháo cối, rào kẽm gai concertina hướng ra biên, đường mòn, hố đạn pháo) — toàn bộ procedural |

### Thay đổi sau playtest M1.2 (chốt 2026-12-10)

Người dùng playtest lần 2 (M1.2) và duyệt các thay đổi sau. Q23 thay phần gimbal/FPV của Q20 và Q5; Q24 thay các thông số tốc độ/khoảng cách của Q19 và hàm `q(d)` của GDD (D_MIN 70→84, D_MAX 700→400).

| # | Kết luận |
|---|---|
| Q23 | **Bỏ góc nhìn GIMBAL; còn hai view: `THIRD` (mặc định) và `FPV`; zoom nấc chỉ ở FPV.** `THIRD`: camera 3rd-person bám sau ~11 m, cao 6 m, thấy model drone, HFOV 70°, không zoom; khi đã bám mục tiêu, camera dời lên đường mục tiêu→drone (sau drone) và nhìn qua drone về phía mục tiêu. `FPV`: camera mũi, HFOV 95° / zoom, hai cánh quạt trước hiện ở hai góc trên như view-model (đĩa mờ); khi đã bám mục tiêu, drone xoay mũi (yaw) về mục tiêu và camera FPV chúc theo. Phím `V` đổi view (HUD `VIEW 3RD` / `VIEW FPV`, nút `[ FPV ]` / `[ 3RD ]`). **Reticle chỉ hiện ở FPV.** **Zoom chỉ ở FPV, theo nấc 1× → 3× → 10×** (`Z` xoay vòng, wheel chuột nhích một nấc). **Không zoom liên tục, không auto-zoom ở bất kỳ beat nào, không pan chuột.** Menu tạm dừng liệt kê `Z / WHEEL` FPV zoom 1×/3×/10× và `V` 3RD-PERSON / FPV VIEW. ~~LIDAR: ở 3RD beam vẽ từ emitter drone tới điểm hit; ở FPV beam bắt đầu từ 55 % khoảng cách~~ (LIDAR bỏ — Q26) |
| Q24 | **Phát hiện ở 350 m; bbox hiện ngay; 4 s sau mới chuyển khung; quét xa ở ~350 m.** `DETECT_RANGE` 650→350 m. B1: bbox `OBJ-01 UNKNOWN` hiện ngay (không zoom), drone giảm tốc trong 2.5 s; ~4 s sau phát hiện camera re-frame về mục tiêu (log `ATR TRACKING OBJ-01 RNG ~312M`), **chỉ sau đó** nút `[ 3D SCAN ]` mới hiện. `FAR_ORBIT_R` 600→350 m (slant range), 3°/s. `PATROL_SPEED` 32→38 m/s; B0 ~15 s (phát hiện ~18 s sau start, gồm intro 3 s), vẫn lướt qua một phần tiền tuyến (lô cốt/ụ pháo cối quanh x −450…−130). **Hàm chất lượng mới**: `q(d) = clamp((400 − d)/(400 − 84), 0.15, 1)` (D_MIN 84, D_MAX 400, Q_FLOOR 0.15) → `q(350) ≈ 0.16` (B2 vẫn INCONCLUSIVE, `TRACKED VEH 0.29`), `q(100) ≈ 0.95` (B5 MBT 0.91); crewed vẫn 0.89 (các mốc này sau đó đổi ở Q26). IR peak ở B2: `T_app(350 m) ≈ 43 °C` (log `PEAK 43°C`) |
| Q25 | **Rừng thưa hơn, hợp lý với computer vision.** Mật độ rừng toàn cảnh giảm còn ~1/5 (2400 → 480 cây). Rừng quanh xe tăng giảm 420 → ~50 cây, chỉ đặt ở phía xa (phía biên, −z): xe tăng nằm ở rìa một cụm nhỏ, dưới 6 cây tán che phía trên. Giữ nguyên ý đồ "khó thấy từ xa, lộ ra khi áp sát" nhưng ATR có cơ sở để phát hiện được ở 350 m |
