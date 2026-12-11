# Nghiên cứu Swarm Control — mục lục & tổng hợp

> Cập nhật: 2026-12-07. Tổng hợp từ các file chi tiết trong thư mục này. Số liệu, nguồn URL và nhãn mức độ kiểm chứng ([CT] = công ty tự công bố, [ĐL] = có nguồn độc lập, "(chưa kiểm chứng)") nằm trong từng file.

## Tình trạng các phần

| # | Phần | File | Trạng thái |
|---|---|---|---|
| 01 | Nền tảng & các vấn đề chung khi giải bài toán swarm | — | **Chưa có.** Phiên nghiên cứu bị bộ lọc an toàn của model dừng giữa chừng |
| 02 | Quốc phòng & an ninh: công nghệ, chương trình, chống bầy, pháp lý | [02-quoc-phong-va-an-ninh.md](02-quoc-phong-va-an-ninh.md) | Xong |
| 03 | Binh pháp Đông–Tây & câu hỏi "logic của người có áp dụng cho máy?" | [03-binh-phap-dong-tay.md](03-binh-phap-dong-tay.md) | Xong (8/12/2026) |
| 04 | Logistics & kho vận; Drone light show | [04-logistics-va-drone-light-show.md](04-logistics-va-drone-light-show.md) | Xong |
| 05 | Nông nghiệp chính xác; Phòng chữa cháy rừng | [05-nong-nghiep-va-chay-rung.md](05-nong-nghiep-va-chay-rung.md) | Xong |

## Thang mức độ "swarm" dùng chung (theo file 05)

- **L1:** 1 người điều khiển N máy, kế hoạch lập tập trung. Đây là mức phổ biến nhất ngoài thương mại.
- **L2:** đội dị chủng có bộ lập kế hoạch hoặc C2 trung tâm, mỗi máy tự trị ở mức cục bộ.
- **L3:** swarm phi tập trung, hành vi nổi lên (emergent). Mức này chủ yếu vẫn ở nghiên cứu, mô phỏng và thử nghiệm nhỏ.

## Quốc phòng & an ninh (file 02) — tóm tắt nhanh

| Lớp | Kiến trúc thực | Ví dụ công khai | Mức |
|---|---|---|---|
| Loạt có kịch bản | Đường bay lập sẵn hoặc cập nhật thưa; các máy không thương lượng với nhau | Shahed/Geran; một phần UAV cỡ nhỏ đánh căn cứ | Dưới L1 đến L1 |
| MUM-T / loyal wingman | Người ra vài lệnh mức nhiệm vụ; máy tự bay đoạn còn lại | CCA, MQ-28, cặp M-346 và Kızılelma | L2 |
| Vi swarm phân tán | Mỗi máy nói chuyện với máy khác, không có trưởng nhóm, trên demo ngắn | Perdix 2016 | Gần L3 trong demo |

Kết luận chính: chương trình mua sắm đang chạy (Replicator, CCA) ở **L1–L2**; demo L3 sớm nhất được công bố rộng rãi là Perdix (103 máy, 10/2016) nhưng chỉ ~20 phút và là trinh sát. "Chống bầy" trong nguồn mở hiện là chống **bão hòa nhiều UAV rẻ**, chưa phải chống L3 đã kiểm chứng. Pháp lý chưa có hiệp ước cấm vũ khí tự động: ICRC (2021) khuyến nghị ba lớp, DoDD 3000.09 (2023) không cấm. Việt Nam mới có mốc dân sự: Nghị định 288/2025/NĐ-CP.

## So sánh nhanh 4 lĩnh vực dân sự đã khảo sát

| Lĩnh vực | Vì sao ra đời | Vấn đề business chính | Kiến trúc thực tế | Quy mô / mức trưởng thành | Ví dụ tiêu biểu |
|---|---|---|---|---|---|
| Logistics & kho | Thương mại điện tử tăng mạnh, đơn nhỏ, thiếu lao động, đỉnh mùa vụ | Thay chi phí lao động bằng capex robot; tăng mật độ lưu trữ và throughput | **Tập trung** (planner trung tâm, lưới có hạ tầng định vị); bài toán lõi là MAPF / lifelong MAPF | **Thương mại rất lớn:** Amazon công bố 1 triệu robot (6/2025) [CT]; benchmark học thuật ~10.000 agent | Kiva/Amazon Robotics, Ocado, AutoStore, Symbotic; League of Robot Runners |
| Drone light show | Thay pháo hoa, quảng cáo, sự kiện | Chi phí mỗi show, an toàn khán giả, giấy phép | **Không phải swarm tự trị:** phát lại quỹ đạo lập sẵn, RTK GNSS, các drone không liên lạc với nhau | **Thương mại:** kỷ lục 33.615 drone (5/2026); Việt Nam 10.518 drone (TP.HCM, 4/2025) | Intel, EHang, Damoda, Sky Elements, Skybrush (mã nguồn mở) |
| Nông nghiệp chính xác | Thiếu lao động, cửa sổ thời vụ ngắn, giảm hóa chất | Năng suất phun trên mỗi người vận hành; chi phí cho nông hộ nhỏ | **L1 là chính** (1 phi công : 3–5 drone); L3 chỉ có trong nghiên cứu (SAGA) | **Thương mại lớn ở L1:** Trung Quốc >300.000 drone (2025); Việt Nam ước tính >6.000 (chưa kiểm chứng); robot mặt đất theo bầy gặp khó (Small Robot Company phải thanh lý 2/2024) | DJI Agras, XAG, Hylio (miễn trừ FAA 2/2024), SwarmFarm, SAGA |
| Chữa cháy rừng | Cháy rừng lớn hơn, cần phát hiện và đánh lửa sớm | Chi phí duy trì sẵn sàng; thiệt hại khi phát hiện muộn | **L2:** cảm biến → drone xác minh → drone dập lửa, có C2 trung tâm | **Mới vào vận hành:** XPRIZE Wildfire 2026 (Anduril thắng bằng nền tảng C2 Lattice); Seneca dùng nhóm 5 drone, Cal Fire thử nghiệm 7/2026 | XPRIZE Wildfire, NASA ACERO, Seneca, Windracers + ĐH Bristol |

## Những điểm rút ra từ hai phần đã xong

1. **Chữ "swarm" trong thương mại hầu như luôn có nghĩa là điều khiển tập trung hoặc nhiều máy cho mỗi người vận hành (L1–L2), không phải swarm intelligence phi tập trung (L3).** Khi đọc tuyên bố của nhà cung cấp, cần hỏi rõ kiến trúc thực tế. Ví dụ, Guinness ghi show 33.615 drone là "distributed control", nhưng mức tự trị thật chưa được kiểm chứng.
2. **Planner tập trung chỉ mở rộng được khi có hạ tầng định vị và liên lạc tin cậy** (kho có lưới, show có RTK). Khi mất GNSS, gặp nhiễu RF hoặc gió vượt giới hạn, hệ thống tổn thương rõ rệt. Các sự cố Melbourne 2023, Orlando 2024, Hồng Kông 2018 và TP.HCM 30/4/2025 đều cho thấy điều này.
3. **Nút thắt thường nằm ở khâu "effector" và quản lý không phận chứ không phải khâu phát hiện.** Ở chữa cháy rừng, mỗi drone chỉ mang được 10–100 lít, trong khi gầu trực thăng nhỏ nhất là 270 lít. Ngoài ra, một drone dân sự từng va vào máy bay chữa cháy ở vụ Palisades (1/2025).
4. **Tỷ lệ người vận hành : máy là chỉ số chung của mọi lĩnh vực:** 1:3 (Hylio), 1:3–5 (DJI), 1:5 (Seneca). Ở L1, workload và giao diện điều khiển (HMI) là giới hạn thực tế.
5. **Chuỗi sensor → fusion → tasking → effector dùng chung được giữa dân sự và quốc phòng.** Việc Anduril thắng XPRIZE Wildfire bằng chính nền tảng Lattice là bằng chứng trực tiếp. Bảng đối chiếu chi tiết ở file 05, mục B.7.
6. **Ở Việt Nam,** Nghị định 288/2025/NĐ-CP (hiệu lực 05/11/2025) yêu cầu người điều khiển từ 2 phương tiện trở lên phải chứng minh hệ thống bảo đảm an toàn. Đây là căn cứ pháp lý đầu tiên liên quan tới vận hành nhiều drone (cần đối chiếu văn bản gốc).

## Phần còn thiếu so với yêu cầu ban đầu

- Các vấn đề chung khi giải bài toán swarm control: scalability, communication, localization, kiểm chứng hành vi nổi lên, sim-to-real, tương tác người–bầy, các survey, hội thảo và video (phần 01).
- ~~(Binh pháp Đông–Tây và phân tích "bản năng sinh tồn: người vs máy" — phần 03 đã viết xong, xem file 03.)~~

Phần 01 cần chạy lại ở một phiên khác hoặc với model khác. Phần 02 và 03 đã xong; file 04 và 05 đã có sẵn một phần bài học cho quốc phòng, xem các mục "Bài học cho quốc phòng".

- các kịch bản demo
1. scouting/do thám tầm xa
2. tấn công đa mục tiêu
3. Hỗ trợ binh lính lấy tình báo tầm gần
4. canh gác điểm đóng quân phe mình
5. drone đánh chặn một swarm drone khác

- các vấn đề cần quan tâm
1. hai use case riêng: 1 là 1 pilot lái nhiều drone; 2 là autonomous swarm cho các tác vụ routine - MAPF - Lifelong MAPF
2. Có thể áp dụng nghiên cứu của ngành chữa cháy rừng vào routine, có rất nhiều output ra đời trong năm 2026
3. autopilot khi mất kết nối tới node chỉ huy
4. cách thức đồng bộ giữa swarm drone: 1 drone master kết nối tới chỉ huy, hay dùng thêm một vài drone để fallback
5. thuật toán tự chỉnh sửa để tránh vật cản
6. thuật toán xếp đội hình bay
7. quy trình calibration để đảm bảo swarm chạy được tốt trên production giống môi trường giả lập
