# 02 — Nhân vật

> Trạng thái: **đã qua Gate 1, sửa 2026-12-10**: bỏ vai chỉ huy; không có thoại, không có phụ đề. Mọi chữ trong game bằng tiếng Anh (Q11).

Chỉ có **hai bên tương tác: người giám sát và drone**. Người chơi **chỉ nhìn qua camera drone**; drone "nói" bằng **dòng log ATR, giao diện và âm báo**; đối tượng hiện diện qua **dấu hiệu cảm biến**.

## 1. Người vận hành — người chơi

| Mục | Nội dung |
|---|---|
| Callsign | **WARDEN** |
| Vị trí | Trạm điều khiển mặt đất (GCS) của đồn biên phòng, cách khu tuần tra ~6 km |
| Vai trò | Giám sát feed, ra lệnh quét, **quyết định** tiếp cận hay giữ vị trí (B3, có đếm ngược), **quyết định** phát cảnh báo hay tiếp tục theo dõi (B7) |
| Động cơ | Đêm thứ N của ca trực đơn điệu; muốn chắc chắn trước khi báo động — báo sai làm mất uy tín, bỏ sót thì nguy hiểm |
| Người chơi thấy/nghe | Không thấy mặt, không có giọng nói. Dấu vết duy nhất là các dòng log ghi quyết định của họ, vd. `OPERATOR: APPROACH CONFIRMED`, `ALERT RAISED BY WARDEN` |
| Asset cần | Không có model. HUD + các nút lựa chọn |

## 2. Drone — KESTREL-3

| Mục | Nội dung |
|---|---|
| Loại | Quadcopter trinh sát cỡ trung (Q3 — tái dùng/nâng cấp `createDrone` trong `fresh-map/src/assets/procedural.js`) |
| Payload | Gimbal 3 trục: camera EO zoom quang, camera nhiệt LWIR, LIDAR quét; máy tính ATR on-board |
| Giới hạn | Pin (đồng hồ % trên HUD), trần bay/độ cao tối thiểu an toàn, tầm hiệu quả cảm biến: IR & LIDAR suy giảm mạnh ngoài ~400 m |
| "Tính cách" | Hệ **ATR** (Automated Target Recognition) nói qua dòng log ngắn, khô, có số: `ATR: OBJ-01 UNKNOWN // CONF 0.31`. Không bao giờ khẳng định quá dữ liệu. Là bên **đặt câu hỏi** cho người giám sát (prompt B3, B7). Nếu người giám sát không trả lời kịp ở B3, drone tự tiếp cận theo quy trình mặc định |
| Người chơi thấy/nghe | Góc nhìn camera; tiếng rotor; log ATR; 1 cảnh 3rd-person ngắn mở đầu (Q4) |
| Asset cần | Model drone (cho cutscene mở đầu), gimbal mount, LED; SFX rotor, servo gimbal, beep quét |

## 3. Đối tượng — xe tăng không phù hiệu và kíp lái

| Mục | Nội dung |
|---|---|
| Xe tăng | Xe tăng chiến đấu chủ lực chung chung, **không phù hiệu/cờ/số hiệu**, không giống mẫu thật cụ thể; đỗ dưới tán cây, phủ lưới ngụy trang một phần |
| Kíp lái | **Không bao giờ thấy mặt**. Chỉ hiện qua bằng chứng: khoang động cơ nóng, ống xả nóng, (tuỳ chọn) tháp pháo xoay nhẹ, vệt xích mới |
| Hành vi | Đứng yên, động cơ chạy không tải (idle) để giữ ấm/sẵn sàng. Không phản ứng với drone (không có fail state — Q7) |
| Lớp dấu hiệu theo khoảng cách | **Xa**: khối đen mờ dưới tán cây, EO không rõ, IR chỉ thấy một vùng ấm nhòe, LIDAR thưa (lưới ngụy trang làm nhiễu). **Gần**: đường viền thân/tháp/nòng rõ, LIDAR đủ dày để khớp hình học, IR thấy rõ khoang động cơ phía sau sáng trắng, ống xả, bánh xích ấm |
| Asset cần | Model xe tăng (hero, AI-gen) + **mask vùng nhiệt** (engine deck, exhaust, road wheels, phần còn lại), lưới ngụy trang, vệt xích trên đất; SFX tiếng động cơ idle (chỉ nghe được khi gần, rất nhỏ) |

## Quan hệ giữa các nhân vật

```
WARDEN (người chơi) ── lệnh quét / APPROACH–HOLD / RAISE ALERT–CONTINUE ──▶  KESTREL-3 (drone + ATR)
KESTREL-3           ── dữ liệu + đề xuất phân loại + prompt quyết định ──▶  WARDEN
KESTREL-3           ── cảm biến ──▶  Đối tượng (xe tăng + kíp lái ẩn)
WARDEN              ── RAISE ALERT ──▶  báo động tại trạm (hệ thống, không phải nhân vật)
```
