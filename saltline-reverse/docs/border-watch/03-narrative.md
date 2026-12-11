# 03 — Narrative & Beat Sheet

> Trạng thái: **đã qua Gate 1, sửa 2026-12-10** (bỏ vai chỉ huy, bỏ thoại/phụ đề, B3/B7 thành lựa chọn — xem Q16–Q18; sau playtest M1 cùng ngày: bay nhanh/thấp hơn, FPV, B5 tự quét, ban ngày — xem Q19–Q22 trong `04-open-questions.md`; sau playtest M1.2: bỏ gimbal, view 3RD/FPV, detect 350 m, rừng thưa — xem Q23–Q25; M1.3: bỏ x-ray và LIDAR toàn game, B5 tự quét nhiệt, IR ironbow + sóng nhiệt — xem Q26). Thời lượng là ước lượng; con số confidence là *giá trị kịch bản* (GDD đặt công thức ra đúng các mốc này).
> **Mọi chữ trong game là tiếng Anh** (Q11). **Không có thoại, không có phụ đề.** Tài liệu thiết kế vẫn viết tiếng Việt.

## Tóm tắt cốt truyện

Ban ngày trời trong (13:20), KESTREL-3 bay thấp, nhanh dọc dải biên giới hư cấu — lướt qua tiền tuyến phía nhà (chiến hào, lô cốt, ụ pháo cối, rào kẽm gai), rồi tới đồi cỏ, rừng rất thưa (chỉ vài cụm nhỏ), đường đất, hàng cột mốc. WARDEN điều khiển từ đồn biên phòng. Ở rìa một cụm cây nhỏ gần đường biên, cách ~350 m, ATR khoanh một vật thể lớn bất thường — bbox hiện ngay, vài giây sau camera mới chuyển khung về phía nó. Quét từ xa — 3D rồi hồng ngoại — đều cho kết quả mờ: có thể là xe tải hỏng, đống gỗ phủ bạt, hoặc thứ gì tệ hơn. Drone hỏi có tiếp cận không, kèm đồng hồ đếm ngược: WARDEN có thể ra lệnh tiếp cận, giữ vị trí quan sát thêm, hoặc chần chừ — hết giờ thì drone tự tiếp cận theo quy trình. Sau khi áp sát (~100 m), drone **tự động quét nhiệt** — ảnh nhiệt ironbow cận cảnh lộ ra hình dạng thân/tháp/nòng (silhouette) và dữ liệu hội tụ: **xe tăng chiến đấu chủ lực**. Cũng trên ảnh nhiệt đó, khoang động cơ phía sau đang nóng — động cơ đang chạy — **khả năng cao có kíp lái**. Drone đề nghị phát cảnh báo; WARDEN chọn phát cảnh báo (báo động tại trạm, mục tiêu đánh dấu đỏ, SPOT REPORT được lập) hoặc tiếp tục theo dõi rồi quyết sau. Debrief.

## Beat sheet

| Beat | Thời lượng | Camera | UI / HUD | Âm thanh | Quyết định người chơi |
|---|---|---|---|---|---|
| **B0 Tuần tra** | ~15 s (+ intro 3 s; tổng từ title tới B1 ~18 s) | Rail bay thấp (~55 m, 38 m/s) lướt qua một phần tiền tuyến phía nhà (chiến hào zig-zag, lô cốt, ụ pháo cối, rào kẽm gai) rồi hướng ra biên; camera 3rd-person bám sau drone (~11 m phía sau, 6 m phía trên, thấy model drone); trước đó là intro 3 s bám đuôi (Q4). Phím `V` đổi sang góc nhìn FPV (Q20, Q23) | Telemetry (ALT, SPD, HDG, BAT, toạ độ hư cấu), mode EO, badge `VIEW 3RD`/`VIEW FPV`, log "PATROL ROUTE 3 — WP 2/6" | Rotor, gió (tốc độ cao, rõ hơn), beep hệ thống khi qua waypoint | Không bắt buộc; có thể thử đổi EO/IR, 3RD/FPV (tutorial nhẹ) |
| **B1 Dị thường** | 15–20 s | Phát hiện ở 350 m: drone giảm tốc trong 2.5 s; ~4 s sau camera re-frame về phía mục tiêu (3rd-person dời lên đường mục tiêu→drone, nhìn qua drone); không zoom | Box vàng nhấp nháy quanh OBJ-01 **hiện ngay**: `UNKNOWN // CONF 0.15`, khoảng cách 350 m; log `ATR TRACKING OBJ-01 RNG ~312M` lúc re-frame | Beep cảnh báo nhẹ, nhạc ambient chuyển sang lớp căng | Nút **[3D SCAN]** chỉ xuất hiện sau khi re-frame xong (bấm để bắt đầu B2) |
| **B2 Quét đa cảm biến từ xa** | ~20–30 s | Drone hover/orbit chậm ở ~350 m (3°/s) | 2 bước **thứ tự cố định** (Q6, Q26), mỗi bước người chơi bấm nút của bước đó: **3D SCAN** (`B2_3D`, 5 s) wireframe dựng dần → hình khối thấp dài, mép không rõ, log `RECON COMPLETE … CONF 0.27`; **THERMAL** (`B2_IR`, 4 s) IR ironbow, một vùng ấm nhòe (đỉnh ~43 °C biểu kiến). Panel kết quả (`B2_RESULT`, 3 s): `CLASS: INCONCLUSIVE — CANDIDATES: TRUCK 0.34 / TRACKED VEH 0.29 / DEBRIS 0.22` (log `CLASS INCONCLUSIVE BEST 0.34`) | Sweep quét, tick dữ liệu, tiếng gió tăng | Chạy từng chế độ quét |
| **B3 Prompt tiếp cận (QTE)** | ≤ 10 s mỗi lượt | Giữ khung | Hộp thoại: **"SIGNATURE WEAK — CLOSE IN TO VERIFY?"** + **[APPROACH]** / **[HOLD]** + thanh đếm ngược `AUTO-APPROACH IN 10s` | Tick đếm ngược, nhanh dần 3 s cuối | **Quyết định 1**: APPROACH → B4. HOLD → B3-hold. Hết giờ → B4 như bình thường (log `NO OPERATOR INPUT — AUTO-APPROACH`) |
| B3-hold Giữ vị trí | ~12 s | Tiếp tục orbit xa | Log `OPERATOR HOLD — OBSERVING`; dữ liệu không rõ hơn (conf đứng yên), BAT giảm | Gió, rotor | Không; xong thì quay lại prompt B3 |
| **B4 Tiếp cận** | ~18 s | Rail hạ độ cao xuống ~40 m, áp sát còn ~100 m (slant range), đi vòng để có góc nhìn phía sau xe; rung nhẹ | Khoảng cách giảm dần, BAT giảm, confidence ước lượng (`EST`) nhích lên theo khoảng cách (0.29 → ~0.6) | Rotor to hơn, gió, tim đập/nhạc dồn | Không — camera tự bám mục tiêu (không pan; zoom nấc 1×/3×/10× chỉ ở FPV, Q23) |
| **B5 Quét nhiệt cận cảnh → phân loại** (`B5_IR` → `B5_CLASSIFIED`) | ~8–9 s (0.8 s chờ + 5 s phân tích + 3 s banner) | Orbit quanh mục tiêu ở ~100 m (nhanh hơn B2), nhìn vào phía sau xe | **Tự động**, không cần bấm: log `AUTO THERMAL SCAN AT 100M`; ~0.8 s sau khi tới nơi chuyển sang IR **ironbow** và phân tích nhiệt 5 s (`IR_NEAR_ANALYSIS`) — vạch quét cyan chạy từ trên xuống, sóng nhiệt gợn trên bề mặt nóng. Xong: silhouette nhiệt thân/tháp/nòng → banner **`CLASSIFIED: MAIN BATTLE TANK — CONF 0.91`** (log `THERMAL SILHOUETTE: HULL/TURRET/GUN — CLASSIFIED MBT CONF 0.91`), giữ 3 s | Tick radiometric ngẫu nhiên, sweep tăng dần; lock tone khi CLASSIFIED | Không — tự chạy thẳng sang B6 (không còn nút [THERMAL] thủ công) |
| **B6 Hot spot** (`B6_HOTSPOT`) | ~2 s | Giữ khung ở IR cận | IR ironbow: khoang động cơ phía sau sáng chói với các vòng nhiệt toả ra, ống xả nóng, bánh xích ấm; marker `HOT SPOT 1: ENGINE DECK 78°C`, `HOT SPOT 2: EXHAUST 64°C`. Kết luận ATR: **`ENGINE ACTIVE — LIKELY CREWED (0.87)`** | Âm cảnh báo hai nốt | Không — tự sang B7 |
| **B7 Quyết định cảnh báo** | tùy người chơi | Giữ khung mục tiêu | Prompt: **"CREWED ARMOR CONFIRMED — RAISE ALERT?"** + nút đỏ lớn **[RAISE ALERT]** / **[CONTINUE MONITORING]** (không đếm ngược) | Âm nhắc nhở lặp mỗi 5 s | **Quyết định 2**: RAISE ALERT → B7-alert. CONTINUE → B7-hold |
| B7-hold Tiếp tục theo dõi | ~15 s | Orbit cận | Log `OPERATOR: CONTINUE MONITORING`; hot spot vẫn sáng, không có gì thay đổi | Rotor, tiếng động cơ xe tăng rất nhỏ | Không; xong thì quay lại prompt B7 |
| B7-alert Phát cảnh báo | ~10 s | Giữ khung | Viền HUD nhấp nháy đỏ, banner `ALERT RAISED`, mục tiêu đánh dấu đỏ, thẻ **SPOT REPORT** (vị trí, loại, trạng thái, conf, thời gian, `RAISED BY WARDEN`) | Báo động trạm (klaxon ngắn), data burst | Không; xong → Debrief |
| **END Debrief** | — | Fade sang màn hình tối | MISSION TIME, SCANS, FINAL CONF, DECISIONS (APPROACH: OPERATOR / AUTO, HOLDS, ALERT TIME); [REPLAY] | Nhạc kết | Chơi lại |

## Luồng (có lựa chọn, một kết thúc)

```mermaid
flowchart TD
  B0[B0 Tuần tra] --> B1[B1 Dị thường]
  B1 --> B2[B2 Quét từ xa: 3D → IR → INCONCLUSIVE]
  B2 --> B3{B3 Close in? — đếm ngược 10 s}
  B3 -- APPROACH --> B4[B4 Tiếp cận]
  B3 -- hết giờ --> B4
  B3 -- HOLD --> B3h[B3-hold quan sát thêm ~12 s]
  B3h --> B3
  B4 --> B5[B5_IR tự quét nhiệt 5 s → CLASSIFIED MBT 0.91]
  B5 --> B6[B6 hot spot động cơ → LIKELY CREWED 0.87]
  B6 --> B7{B7 Raise alert?}
  B7 -- CONTINUE MONITORING --> B7h[B7-hold theo dõi ~15 s]
  B7h --> B7
  B7 -- RAISE ALERT --> B7a[B7-alert báo động trạm + SPOT REPORT]
  B7a --> END[Debrief]
```

**Thời lượng ước tính**: intro 3 s + B0 ~15 s + B1 ~10 s + B2 ~20–30 s (tuỳ tốc độ bấm; 3D 5 s + IR 4 s + kết quả 3 s) + B3 ≤ 10 s + B4 ~18 s + B5 ~9 s + B6 ~2 s + B7 tùy người chơi → khoảng **1.5–3 phút** nếu không HOLD/CONTINUE (mỗi vòng HOLD thêm ~12 s, CONTINUE ~15 s).

Lựa chọn ảnh hưởng nhịp độ và thống kê debrief (ai quyết định tiếp cận, bao nhiêu lần HOLD, lúc nào phát cảnh báo) nhưng chỉ có một kết thúc. Không có fail state (Q7). Để dành cho sau: biến thể replay **xe tăng không người** (động cơ nguội → `LIKELY UNCREWED`) (Q9).

## Đường cong confidence (mục tiêu cảm xúc)

```
CONF
0.9 |                                   ┌──── B5/B6
0.7 |                                  /
0.5 |                         ____----'   B4
0.3 |        ____----‾‾‾‾‾‾‾‾          B2–B3 (mắc kẹt: "inconclusive", 0.27 → 0.29)
0.1 |  ___--'  B1
    +-----------------------------------------------▶ thời gian
```

Điểm thấp cảm xúc là **B3**: dữ liệu không đủ, đồng hồ đếm ngược ép phải quyết định áp sát. Điểm cao là **B5→B6**: hai mảnh bằng chứng (silhouette nhiệt + hot spot động cơ) cùng đến từ một lần quét nhiệt cận cảnh và khớp nhau.
