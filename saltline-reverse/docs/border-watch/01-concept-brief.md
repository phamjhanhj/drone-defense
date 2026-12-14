# 01 — Concept Brief: BORDER WATCH (tên tạm)

> Trạng thái: **đã qua Gate 1, sửa 2026-12-10** (Q16–Q18). Kết luận ở `04-open-questions.md` mục "Đã chốt". Mọi chữ trong game là **tiếng Anh**; không thoại, không phụ đề; chỉ có người giám sát và drone; 2 điểm lựa chọn, một kết thúc.

## Logline

Một ca trực bình thường của drone trinh sát biên giới bị phá vỡ bởi một khối hình mờ trong rừng thưa — người vận hành phải dùng 3D scan, LIDAR và hồng ngoại để biến *"có thể là gì đó"* thành *"xe tăng, động cơ đang chạy, khả năng cao có kíp lái"*, rồi quyết định gửi cảnh báo.

## Thể loại & hình thức

- **Cinematic tương tác** (interactive surveillance film): drone bay theo quỹ đạo dựng sẵn; người chơi nhìn qua **feed camera gimbal** với HUD quân sự và ra quyết định ở các mốc.
- Không có bắn, không có điều khiển bay tự do. Tương tác chính: chọn chế độ cảm biến, chạy quét, chọn APPROACH/HOLD (có đếm ngược), chọn RAISE ALERT/CONTINUE MONITORING.
- Phạm vi: **demo nội bộ**, không phát hành.

## Design pillars

1. **Bất định → chắc chắn.** Cả trải nghiệm là đường cong độ tin cậy: mỗi lần quét / mỗi mét tiếp cận làm dữ liệu rõ hơn. Người chơi phải *cảm thấy* thông tin đang được tích lũy (con số confidence, point cloud dày dần, ảnh nhiệt nét dần).
2. **Cảm giác thiết bị thật.** Giao diện, độ trễ, nhiễu, âm báo, log hệ thống, ngôn ngữ báo cáo giống phần mềm điều khiển UAV thật — không màu mè kiểu game hành động.
3. **Con người quyết định.** Máy chỉ đề xuất và đặt câu hỏi (ATR), người giám sát quyết định tiếp cận và quyết định phát cảnh báo. Drone chỉ trinh sát; "cảnh báo" = báo động hệ thống tại trạm + SPOT REPORT.

## Người chơi & nền tảng

- Người xem demo: đồng nghiệp/đối tác quan tâm tới bài toán drone giám sát (liên quan research trong `drone-defense/`), người chơi phổ thông không cần biết quân sự.
- Nền tảng: desktop browser (Chrome/Safari), chuột + bàn phím; Three.js, chạy qua `python3 -m http.server`.
- Thời lượng mục tiêu: **5–8 phút** cho một lượt đầy đủ.

## Tone & tham chiếu hình ảnh

| Khía cạnh | Hướng |
|---|---|
| Khung hình | Feed camera gimbal 16:9, có letterbox nhẹ, crosshair + telemetry viền màn hình |
| Màu EO (camera thường) | Hơi bạc màu, contrast thấp, grain + compression artifact nhẹ |
| IR | Palette **white-hot** (đen = lạnh, trắng = nóng), tùy chọn black-hot / ironbow |
| LIDAR | Point cloud xanh lục/cyan trên nền tối, đường quét quạt |
| 3D scan | Wireframe/mesh dựng dần theo từng mảnh, kiểu photogrammetry |
| HUD | Font JetBrains Mono/Inter, palette đồng bộ `command-ui`: chữ trung tính, nhấn cam, hổ phách/xanh/đỏ cho trạng thái; panel kính bo góc |
| Âm thanh | Tiếng rotor đều, gió, beep UI ngắn, tick đếm ngược, báo động trạm, nhạc ambient drone tension; không thoại |

## Kịch bản lõi (tóm tắt — chi tiết ở `03-narrative.md`)

Tuần tra → dị thường → quét đa cảm biến từ xa (kết quả mờ) → **prompt: tiếp cận? (đếm ngược; HOLD để quan sát thêm, hết giờ tự tiếp cận)** → tiếp cận → quét lại → **phân loại: xe tăng** → **hot spot khoang động cơ phía sau** → "LIKELY CREWED" → **RAISE ALERT / CONTINUE MONITORING** → báo động trạm → debrief.

## Ngoài phạm vi

Tấn công/vũ khí, nhiều mục tiêu, multiplayer, mobile, lái drone tự do, bối cảnh/phe thực tế.
