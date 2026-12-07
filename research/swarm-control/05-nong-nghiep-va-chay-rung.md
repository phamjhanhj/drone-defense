# Swarm Control trong lĩnh vực dân sự: Nông nghiệp chính xác & Phòng chữa cháy rừng

> Phạm vi: tổng quan sáng kiến, dự án, nghiên cứu và quy định liên quan đến điều khiển bầy/đội hình nhiều UAV/UGV (swarm / multi-robot / multi-UAV) trong (A) nông nghiệp chính xác và (B) phòng chữa cháy rừng, cập nhật tới tháng 12/2026. Mục tiêu: rút bài học chéo sang quốc phòng.
>
> Quy ước:
> - **[CT]** = tuyên bố của công ty/đơn vị thực hiện (chưa có kiểm chứng độc lập).
> - **[ĐL]** = có nguồn độc lập (cơ quan nhà nước, báo chí điều tra, ban giám khảo, peer-review).
> - **(chưa kiểm chứng)** = chỉ có nguồn thứ cấp hoặc các nguồn mâu thuẫn nhau.
> - Mã nguồn [A#]/[B#] tra ở cuối file (URL đầy đủ).
>
> Lưu ý thuật ngữ: trong thương mại, chữ "swarm" thường chỉ **multi-aircraft control** (1 người điều khiển N máy, lập kế hoạch tập trung), *không phải* swarm intelligence phi tập trung kiểu học thuật. Báo cáo dùng 3 mức:
> **(L1)** 1 phi công : N máy, kế hoạch tập trung; **(L2)** đội dị chủng (heterogeneous team) có bộ lập kế hoạch/C2 trung tâm và tự trị cục bộ; **(L3)** swarm phi tập trung, hành vi nổi lên (emergent behavior).

---

## Tóm tắt

- **Nông nghiệp là nơi "swarm" dân sự được thương mại hóa lớn nhất, nhưng gần như toàn bộ ở mức L1.** DJI cho phép 1 remote điều khiển tới 3–5 drone Agras [A15][A16]; Hylio (Mỹ) là công ty đầu tiên được FAA miễn trừ cho 1 phi công điều khiển tới 3 drone >55 lb, không cần visual observer, bay cả ban đêm (27/02/2024) [A11][A12][ĐL].
- **Quy mô đội drone nông nghiệp rất lớn:** Bộ Nông nghiệp Trung Quốc báo cáo >300.000 drone đang hoạt động năm 2025 [A23]; DJI tự công bố >600.000 drone nông nghiệp của hãng đang dùng trên toàn cầu cuối 2025 [A19][CT]; Việt Nam ước tính >6.000 drone cuối 2024, tập trung ở Tây Nam Bộ [A45] (chưa kiểm chứng nguồn thống kê gốc).
- **Swarm "thật" (L3) trong nông nghiệp vẫn chủ yếu ở mức nghiên cứu/mô phỏng:** SAGA (EU ECHORD++, ISTC-CNR + Wageningen + Avular, ~2016–2018) dùng bầy drone lập bản đồ cỏ dại theo cơ chế kiểu ong tìm hoa [A1][A3].
- **Robot mặt đất theo bầy gặp khó về thương mại:** Small Robot Company (UK) bị thanh lý tháng 02/2024 vì "đi trước thị trường" [A7]; Fendt Xaver (từ dự án MARS) vẫn chỉ là concept/prototype tại Agritechnica 2025 [A6]. SwarmFarm (Úc) là ngoại lệ: ~200 robot đã triển khai, gọi vốn Series B 30 triệu AUD (10/2025) [A9][A10].
- **Thụ phấn bằng drone vẫn ở giai đoạn thử nghiệm:** Harvard RoboBee vẫn phải nối dây (tethered) [A33]; nhóm Miyako (Nhật) mới thử nghiệm quy mô nhỏ [A31][A32]; số liệu tăng năng suất của Dropcopter phần lớn do công ty tự công bố [A29][A30].
- **Cháy rừng: XPRIZE Wildfire (11 triệu USD, 2023–2026) là "benchmark" quan trọng nhất.** Chung kết hạng mục Autonomous Wildfire Response diễn ra ở Nenana, Alaska (06/2026): yêu cầu phát hiện và dập hoàn toàn đám cháy trong 10 phút trên ~1.000 km², không được động vào đám cháy mồi (decoy) [B1][B2].
- **Kết quả (23/09/2026):** Anduril hạng nhất (1,2 triệu USD, cộng thêm 1 triệu USD bonus phát hiện của Lockheed Martin), Dryad Networks hạng nhì (0,8 triệu), AURA Foresight hạng ba (0,5 triệu) [B1]. Các nguồn chỉ khẳng định đạt "cổng phát hiện 10 phút"; có nguồn thứ cấp cho rằng chưa đội nào đạt yêu cầu dập lửa của giải lớn (chưa kiểm chứng) [B8][B9].
- **Một công ty quốc phòng (Anduril) thắng một cuộc thi dân sự bằng chính nền tảng C2 quốc phòng (Lattice).** Đây là bằng chứng trực tiếp rằng chuỗi "sensor → fusion → tasking → effector" dùng chung được giữa hai lĩnh vực [B2].
- **Nút thắt cháy rừng là phần "effector" và không phận, không phải phần phát hiện:** drone chỉ mang được 10–100 lít so với gầu trực thăng nhỏ nhất là 270 lít [B4][B7][B27]. Một drone dân sự va vào máy bay Super Scooper ở cháy Palisades (09/01/2025) đã làm mất 1 trong 2 chiếc của lực lượng [B46]. NASA ACERO đang phát triển PAMS (quản lý không phận cho drone và máy bay có người lái trong khói/ban đêm) [B14].
- **Bầy drone dập lửa bắt đầu bước vào vận hành thực tế:** Seneca (Mỹ, gọi vốn 60 triệu USD) dùng nhóm 5 drone, mỗi chiếc ~20 gallon; Cal Fire thử nghiệm ngày 15/07/2026; Aspen Fire được FAA cấp waiver 10/2026 [B24][B25][B26]. Trước đó, Windracers + ĐH Bristol + ĐH Sheffield đã thử bầy 4 drone tại UK (2024) [B12].
- **Việt Nam:** drone phun thuốc rất phổ biến nhưng vận hành chủ yếu "1 người/tổ – 1 drone". Nghị định 288/2025/NĐ-CP (hiệu lực 05/11/2025) đã có điều khoản yêu cầu người điều khiển **từ 2 phương tiện trở lên** phải chứng minh hệ thống bảo đảm an toàn [A49][A52]. Đây là "móc pháp lý" cho swarm. Về cháy rừng, mới chỉ thấy flycam tầm nhiệt đơn lẻ (U Minh Hạ, Cà Mau) [B47]; **không tìm thấy** thử nghiệm bầy drone chữa cháy nào.

---

## PHẦN A — NÔNG NGHIỆP CHÍNH XÁC

### A.1 Vì sao swarm xuất hiện trong nông nghiệp

1. **Thiếu lao động, nông dân già hóa:** đây là động lực chính ở Nhật, Hàn, Trung Quốc và cả Việt Nam. Năm 1983, chính phủ Nhật đặt hàng Yamaha phát triển trực thăng không người lái phun thuốc; R-50 ra đời năm 1987 và RMAX năm 1997 [A25][A27].
2. **Giới hạn của máy to:** máy kéo lớn gây nén đất, đắt và là "single point of failure". Ý tưởng thay một máy kéo lớn bằng nhiều robot nhỏ là nền tảng của MARS/Xaver, SwarmFarm và tổng quan của Albiero et al. 2022 [A5][A36].
3. **Cửa sổ thời vụ ngắn:** phun thuốc/gieo hạt phải xong trong vài ngày. Muốn tăng năng suất thì phải tăng số máy trên mỗi người vận hành (L1), chứ không chỉ tăng kích thước máy.
4. **Thông tin không gian chi tiết:** cỏ dại và sâu bệnh phân bố loang lổ. Swarm cho phép "quét thô diện rộng, sau đó tập trung soi kỹ chỗ có vấn đề", đúng ý tưởng của SAGA [A1].

### A.2 Bảng sáng kiến/dự án tiêu biểu

| Tên | Tổ chức / Quốc gia | Năm | Mục đích | Vấn đề technical | Vấn đề business/xã hội | Mức độ & quy mô | Nguồn |
|---|---|---|---|---|---|---|---|
| **Yamaha R-50 / RMAX** (tiền thân, không phải swarm) | Yamaha Motor, Nhật | 1987 / 1997 | Phun thuốc lúa bằng trực thăng không người lái | Bay ổn định ở độ cao thấp, phun đều | Thiếu lao động; Bộ Nông nghiệp Nhật chính thức khuyến khích từ 1991 | Thương mại: ~2.800 máy đăng ký (03/2016) [CT]; phun ~36% [CT] đến ~40% [chính phủ Nhật] diện tích lúa | [A25][A26][A27] |
| **SAGA** – Swarm Robotics for Agricultural Applications | ISTC-CNR (điều phối, Ý), Wageningen UR, Avular (Hà Lan); EU ECHORD++ | ~2016–2018 | Lập bản đồ cỏ dại bằng bầy drone | Swarm intelligence kiểu ong tìm hoa: drone "hút" nhau về vùng nhiều cỏ; machine vision trên drone; đánh đổi số drone – thời gian phủ (L3) | Giảm thuốc diệt cỏ, phù hợp canh tác hữu cơ, mở rộng theo quy mô trang trại | Mô phỏng + prototype thử ngoài đồng quy mô nhỏ (paper AVSS 2017); không có sản phẩm | [A1][A2][A3] |
| **Flourish** | ETH Zurich (điều phối) + đối tác EU; H2020 GA 644227 | 2015–2018 | Ghép UAV khảo sát với UGV (BoniRob) can thiệp | UAV lập bản đồ thích ứng có ràng buộc pin, sau đó giao điểm cần xử lý cho UGV (L2) | Giảm phân bón/thuốc nhờ xử lý từng cây | Thử nghiệm ngoài đồng, 1 UAV + 1 UGV | [A34][A35] |
| **MARS → Fendt Xaver** | AGCO/Fendt, HS Ulm (Đức); vốn EU | MARS ~2014–2016 (chưa kiểm chứng năm); Xaver từ ~2017 | Gieo ngô bằng bầy robot nhỏ chạy điện | Lập kế hoạch trên cloud, lưu tọa độ từng hạt; robot hỏng thì tự tối ưu lại đường đi cho cả bầy (L2) | Giảm nén đất; Fendt nói tiết kiệm ~70% năng lượng so với máy kéo [CT]; chạy 24/7 | Prototype: 6–12 robot ≈ 1 ha/h (có nguồn nói 3 ha/h với 6 robot); pin 2,6 kWh ≈ 1,5 h. Năm 2025 vẫn là concept (Xaver GT) | [A4][A5][A6] |
| **Small Robot Company** (Tom/Dick/Harry/Wilma) | SRC, Anh | ~2017–2024 | "Robots-as-a-service": giám sát, diệt cỏ từng cây, gieo hạt | Tom quét cỏ; Wilma là AI nhận diện; Dick diệt cỏ (chỉ dừng ở thử sớm); Harry gieo hạt | Giảm hóa chất, có mô hình dịch vụ cho nông dân | Tom có bản thương mại hạn chế (dịch vụ phát hiện cỏ từ 09/2023); **thanh lý 02/2024** sau khi nhà đầu tư chính rút vốn | [A7][A8] |
| **SwarmFarm Robotics** (SwarmBot) | SwarmFarm, Queensland, Úc | ~2015– (chưa kiểm chứng năm) | Nền tảng robot tự hành chạy nhiều ứng dụng (phun điểm, cắt cỏ) | Đội robot nhỏ tự hành trên ruộng lớn; nền tảng mở cho bên thứ ba (L1/L2) | Giảm thuốc, giảm phát thải; được Clean Energy Finance Corporation (CEFC) đầu tư 7 triệu AUD | **Thương mại:** ~200 robot ở Úc (10/2025; 02/2025 là >135); Series B 30 triệu AUD, mở rộng sang Bắc Mỹ | [A9][A10] |
| **DJI Agras** – Multi-Aircraft Control | DJI, Trung Quốc | MG-1P ~2018; T10/T30/T16… | 1 phi công điều khiển nhiều drone phun | Đồng bộ nhiều drone trên 1 remote, RTK, tránh vật cản (L1) | Tăng năng suất trên mỗi phi công, giảm chi phí nhân công | Thương mại: 1 remote tối đa 5 máy (MG-1P/T16) hoặc 3 máy (T10/T30); toàn cầu 400.000 máy (cuối 2024) → >600.000 (cuối 2025) [CT] | [A15][A16][A18][A19] |
| **XAG** (P-series, X-series) | XAG, Quảng Châu, Trung Quốc | 2019 (Tân Cương) – 2026 | Phun/rải quy mô cực lớn; tự động hóa trạm mặt đất | 2026: trạm XA1 tự sạc, LM1 tự pha và nạp thuốc, quay vòng ~3 phút; 1 phi công điều khiển nhiều máy (L1+) | Thiếu lao động; thu nhập từ drone nông nghiệp 1,02 tỷ NDT (2025) | Thương mại: >4.500 drone rải thuốc rụng lá trên 866.666 ha bông ở Tân Cương (2019) [ĐL: China Daily]; X150 mang 85 L | [A20][A21][A22] |
| **Hylio** (AG-230/AG-272) | Hylio, Texas, Mỹ | Miễn trừ FAA 27/02/2024 | Phun thuốc bằng bầy drone hạng nặng | Phần mềm điều khiển nhiều drone >55 lb, BVLOS hạn chế, bay đêm (L1) | Trước đây mỗi drone >55 lb cần phi công + quan sát viên nên không kinh tế | **Thương mại**, 1:3 drone; AG-272 ≈ 50 acre/h/máy [CT]; ban đầu miễn trừ chỉ áp dụng cho phi công Hylio | [A11][A12][A13][A14] |
| **Dropcopter** | Dropcopter, Mỹ | ~2018– | Thụ phấn bổ sung (hạnh nhân, táo, anh đào) | Rải phấn hoa khô từ drone khi thời tiết xấu khiến ong ít bay | Bù đắp sự suy giảm của ong, nhắm vào "king bloom" có giá trị cao | Dịch vụ quy mô nhỏ; công ty nói tăng đậu quả 25–60% [CT]; New Atlas ghi với hạnh nhân chỉ ~10%; có phản biện về thiết kế thử nghiệm | [A29][A30] |
| **Thụ phấn nhân tạo – nhóm Eijiro Miyako** | AIST rồi JAIST, Nhật | 2017; 2020 | Thụ phấn không cần côn trùng | 2017: micro-drone phủ gel ion (Chem); 2020: bong bóng xà phòng mang phấn, ~90% trúng hoa giả khi thả từ drone (iScience) | Ứng phó suy giảm thụ phấn tự nhiên | Lab + thử ở vườn lê quy mô nhỏ; 1 drone | [A31][A32] |
| **Harvard RoboBee** | Harvard SEAS (Wood Lab), Mỹ | 2013– ; 2025 | Vi robot cánh vỗ (hướng tới thụ phấn, bầy vi robot) | 2025: chân mô phỏng ruồi hạc để hạ cánh an toàn (Science Robotics) | Thụ phấn mới là ứng dụng *tầm nhìn* | Lab, vẫn **tethered**; chưa có thụ phấn thực tế | [A33] |

**Quy mô thị trường làm bối cảnh:**
- Trung Quốc có >300.000 drone nông nghiệp, diện tích tác nghiệp hằng năm >460 triệu mẫu (~30,7 triệu ha) năm 2025 [A23][ĐL: số liệu bộ].
- Một số nguồn khác dùng chỉ số "ha-lượt" (một ruộng phun 3 lần tính 3 ha), như 251.000 drone với 178 triệu ha-lượt [A24]. Không nên so trực tiếp hai loại số liệu này.
- Năm 2024, Trung Quốc áp dụng quy định mới: drone nông nghiệp có MTOW >150 kg phải có chứng nhận khai thác. Vì vậy cả DJI và XAG đều có mẫu nặng đúng 149,9 kg [A21]. Đây là ví dụ điển hình về việc quy định định hình thiết kế.

### A.3 Nghiên cứu học thuật chính

- **Multi-UAV coverage path planning (CPP):**
  - Barrientos et al. (J. Field Robotics, 2011) là công trình kinh điển: một đội mini-UAV chụp ảnh ruộng; bộ quản lý phân chia nhiệm vụ một pha để các UAV "thương lượng" vùng việc theo trạng thái/năng lực, rồi tối ưu đường bay cho từng máy [A38].
  - Tổng quan CPP trong nông nghiệp (arXiv 2412.19813, 2024): chia ruộng thành đa giác lồi để phân bổ cho từng robot, sau đó sinh đường phủ [A40].
  - Agronomy 13(10) 2023 so sánh các chế độ điều khiển bầy UAV cho trang trại không người theo 4 khía cạnh: task assignment, trajectory planning, communication navigation và visual navigation [A39].
  - Một preprint 2025 (chưa peer review) dùng swarm intelligence để phun trên ruộng méo, báo cáo tăng 17,6% hiệu quả phủ và giảm 12,3% năng lượng [A41] (chưa kiểm chứng).
- **Swarm intelligence thuần (L3):** SAGA, gồm paper AVSS 2017 và các nghiên cứu mô phỏng của Albani–Nardi–Trianni về ảnh hưởng của số robot tới thời gian lập bản đồ [A3]. Bài học rút ra: thêm robot không cải thiện tuyến tính, vì có điểm bão hòa do nhiễu tương tác.
- **Phát hiện sâu bệnh bằng ảnh UAV đa phổ + học sâu:**
  - Các tổng quan gần đây: Zhu et al. 2024 (Frontiers in Plant Science, phân tích thư mục 2018–2024) [A42], Bouguettaya et al. 2022 (Cluster Computing) [A43], Remote Sensing 2023 [A44].
  - Kết luận chung: độ chính xác dao động mạnh giữa các nghiên cứu; thiếu bộ dữ liệu chuẩn chụp từ UAV; mô hình khó tổng quát hóa giữa giống cây, mùa vụ và cảm biến.
  - Phần lớn công trình xử lý dữ liệu từ một UAV. Phối hợp nhiều UAV (chia vùng, gộp bản đồ, xác minh chéo) hầu như mới dừng ở mức kiến trúc (chưa thấy triển khai thực tế đáng kể).
- **Hợp tác UAV–UGV:**
  - Flourish (UAV lập bản đồ, UGV xử lý) [A35] là mô hình "trinh sát trên không → tác động dưới đất" điển hình.
  - Tổng quan Lytridis et al. 2021 (Agronomy) nhận định các đội robot hợp tác trong nông nghiệp "chưa phổ biến, nhưng là xu hướng đang nổi" [A37].
- **Bầy robot mặt đất thay máy kéo:**
  - Albiero et al. 2022 ("Swarm robots in mechanized agricultural operations: A review about challenges for research", Computers and Electronics in Agriculture 193) tổng quan hệ thống 32 bài, đánh giá theo TRL, khả năng cấu hình, thích ứng và độ tin cậy [A36] (đã kiểm chứng tên, tạp chí, năm và DOI).
  - Preprint của cùng nhóm so sánh chi phí: 10 robot × 24 kW có lợi thế rõ so với 1 máy kéo 270 kW [A36].
- **Thụ phấn:** xem Miyako [A31][A32], RoboBee [A33] trong bảng trên.
- **Tưới tiêu chính xác:** **không tìm thấy** dự án swarm tưới tiêu đáng kể. Thực tế, UAV (thường là một máy) chụp ảnh nhiệt/đa phổ để lập bản đồ stress nước, còn việc tưới do hệ thống mặt đất (pivot, nhỏ giọt) thực hiện. Ở Việt Nam, Cục Trồng trọt và BVTV có nhắc drone dùng cho "tưới nước chính xác" nhưng không có số liệu [A45].

### A.4 Vấn đề chung & đặc thù nông nghiệp

| Vấn đề | Mô tả / bằng chứng |
|---|---|
| Diện tích lớn, cửa sổ thời vụ ngắn | Muốn tăng năng suất phải tăng tỷ lệ máy/người (1:3 của Hylio, 1:3–5 của DJI) và rút ngắn thời gian quay vòng (XAG ~3 phút nhờ trạm tự động) [A11][A15][A22] |
| Tải trọng / pin | Robot gieo Xaver: pin 2,6 kWh, chạy ~1,5 h [A4]. Drone phun mang 30–85 L, nên năng suất bị giới hạn bởi hậu cần nạp thuốc/đổi pin chứ không phải tốc độ bay |
| Thời tiết, phun trôi (drift) | Phun từ trên không bị siết vì drift. Thuốc phải được đăng ký riêng cho phun bằng drone: Nhật đặt mục tiêu thêm 200 hoạt chất cho drone giai đoạn 2019–2022 [A28]; Việt Nam yêu cầu thuốc được Cục Trồng trọt và BVTV chứng nhận dùng cho drone [A45][A48] |
| Quy định không phận/hóa chất | Mỹ: Part 107 (≤55 lb), Part 137 (phun hóa chất), miễn trừ theo §44807 cho swarm [A14]. Quy tắc BVLOS (Part 108) đã gửi OIRA ngày 10/07/2026 nhưng tới đầu 12/2026 chưa ban hành [A54]. Còn câu hỏi mở: giấy phép phun thuốc cấp bang có chấp nhận 1 người vận hành cả bầy không [A14]. Trung Quốc: ngưỡng 150 kg [A21]. Việt Nam: NĐ 288/2025 [A49] |
| Chi phí cho nông dân nhỏ | Mô hình dịch vụ thuê phun lấn át mô hình nông dân tự mua máy. Ở ĐBSCL giá 120.000–140.000 đ/ha; drone giá 500–600 triệu đ/chiếc; cạnh tranh đã đẩy giá từ 180.000 xuống 120.000 đ/ha [A47][A48] |
| Kết nối vùng nông thôn | Cần RTK/GNSS chính xác và liên kết dữ liệu. Robot mặt đất phụ thuộc cloud (Xaver) nên dễ tổn thương khi mất sóng [A5] |
| Dữ liệu & mô hình AI | Thiếu dữ liệu gán nhãn, mô hình kém tổng quát giữa giống, mùa vụ và cảm biến [A42][A44] |
| Mô hình kinh doanh | SRC thất bại vì "quá sớm với thị trường" [A7]; Xaver sau gần 10 năm vẫn chưa sản xuất loạt [A6]. Các mô hình thành công đều tạo giá trị ngay (phun nhanh hơn, ít người hơn), chứ không bán "trí tuệ bầy" |
| An toàn | Đã có tai nạn chết người do drone nông nghiệp ở Hòn Đất, Kiên Giang (đang điều tra, 12/2024) [A47]; rủi ro phơi nhiễm thuốc với người xung quanh |

### A.5 Việt Nam

- **Quy mô:**
  - Khoảng **>6.000 drone nông nghiệp cuối 2024**, chủ yếu ở Tây Nam Bộ [A45][A46]. Các bài báo ghi "theo thống kê"/"ước tính" mà không nêu cơ quan thống kê (chưa kiểm chứng nguồn gốc).
  - Riêng Cà Mau có >690 drone phục vụ nông nghiệp (Tuổi Trẻ, 12/2024) [A47].
  - IMARC ước tính thị trường drone nông nghiệp Việt Nam 2024 khoảng 13,5 triệu USD [A53] (báo cáo thương mại, chưa kiểm chứng).
- **Kinh tế vận hành:**
  - Một drone phủ ~1 ha lúa trong 10–15 phút, tối đa ~500 ha/ngày. Một máy có thể mang về doanh thu tới 90 triệu đ/tháng (lời khai của chủ dịch vụ) [A47].
  - Mỗi đội drone tạo việc cho 5–7 lao động; Nhân Dân ghi nhận có đội phun 400–500 ha/vụ, cá biệt tới 2.200 ha [A48].
  - Các tuyên bố về hiệu quả (giảm ~20–30% thuốc, tiết kiệm tới 90% nhân công) đến từ lãnh đạo Cục Trồng trọt và BVTV và các nghiên cứu được trích dẫn [A45][A48], nhưng chưa có công bố kiểm chứng độc lập.
- **Khung pháp lý:**
  - **Nghị định 288/2025/NĐ-CP** (ban hành và hiệu lực 05/11/2025; 8 chương 35 điều) [A49][A50] quy định:
    - đăng ký phương tiện;
    - người điều khiển ≥18 tuổi;
    - giấy phép điều khiển bay quan sát trực quan với phương tiện ≥0,25 kg; giấy phép bay quan sát bằng thiết bị với phương tiện ≥2 kg bay BVLOS hoặc theo chương trình;
    - người điều khiển **từ hai phương tiện trở lên** phải chứng minh hệ thống công nghệ bảo đảm an toàn bay và vận hành ổn định [A49][A52];
    - trình diễn bay xếp hình phải được phê duyệt.
  - Một số khoản của Điều 19 (giấy phép điều khiển) có hiệu lực từ 01/07/2026 theo nguồn thứ cấp (chưa kiểm chứng với văn bản gốc).
  - Chính phủ đã đăng dự thảo sửa đổi NĐ 288 (29/09/2026) [A51]; chưa rõ đã ban hành hay chưa.
  - Trước NĐ 288, Tuổi Trẻ ghi nhận nhà nhập khẩu drone phải xin phép bay 6 tháng/lần từ Bộ Quốc phòng [A47].
- **Thực tế vận hành:** mô hình phổ biến là chủ máy thuê 1–2 người điều khiển cho mỗi drone [A47]. **Không tìm thấy** tài liệu công khai về việc khai thác chế độ 1 phi công nhiều drone (L1) ở quy mô đáng kể tại Việt Nam.
- **Vấn đề nổi bật:** ruộng manh mún; sửa chữa/linh kiện chậm vào cao điểm; nhận thức về thuốc BVTV còn hạn chế; giám sát an toàn còn lỏng [A47][A48]. Thiết bị phụ thuộc lớn vào DJI/XAG (Trung Quốc) theo đánh giá chung của báo chí (chưa có thống kê thị phần chính thức).

### A.6 Bài học cho quốc phòng (từ nông nghiệp)

1. **Giá trị thương mại đến từ L1/L2, không phải từ L3.** Toàn bộ các triển khai lớn (DJI, XAG, Hylio, SwarmFarm) đều dùng kế hoạch tập trung và tự trị cục bộ. Dự án drone defense nên đi theo lộ trình: C2 tập trung + phân nhiệm tự động → mới đến tự tổ chức phi tập trung khi mất liên lạc.
2. **Nút thắt là tốc độ quay vòng (sortie generation), không phải số khung máy.** Trạm XAG tự sạc, tự nạp và quay vòng ~3 phút [A22] tương ứng với khái niệm "tổ/nest" tự động cho drone đánh chặn/trinh sát. Hậu cần pin/đạn/nhiên liệu quyết định số lượt bay mỗi giờ.
3. **Tỷ lệ người:máy là chỉ số pháp lý và HMI then chốt.** FAA chấp thuận 1:3 sau khi xét riêng từng trường hợp [A11]; NĐ 288 của Việt Nam yêu cầu chứng minh công nghệ khi điều khiển ≥2 phương tiện [A49]. Dự án quốc phòng nên chuẩn bị sẵn hồ sơ an toàn (safety case) và chỉ số workload của người vận hành ngay từ đầu.
4. **Chịu được tổn thất (attrition-tolerant tasking):** Xaver tự tối ưu lại đường đi khi một robot hỏng [A5]. Đây chính là bài toán tái phân nhiệm khi mất drone trong tác chiến.
5. **Bài toán phủ và chia vùng** (CPP, task partitioning [A38][A40]) áp dụng gần như nguyên vẹn cho tuần tra ISR diện rộng, phân ô trách nhiệm counter-UAS, tìm kiếm cứu nạn.
6. **Phát hiện mục tiêu nhỏ từ ảnh trên không** (sâu bệnh/cỏ dại ↔ drone nhỏ, mục tiêu ngụy trang) gặp cùng vấn đề: thiếu dữ liệu gán nhãn, domain shift theo mùa và cảm biến [A42].
7. **Nguồn lực lưỡng dụng ở Việt Nam:** hàng nghìn drone và người điều khiển drone nông nghiệp là "lực lượng dự bị" về kỹ năng bay, bảo dưỡng và chuỗi linh kiện. Ngược lại, việc phụ thuộc vào thiết bị và firmware nước ngoài là rủi ro an ninh dữ liệu cần đánh giá.
8. **Rủi ro kinh doanh/chương trình:** SRC phá sản và Xaver kéo dài cho thấy dự án phần cứng swarm cần khách hàng neo (anchor customer) và các mốc giá trị sớm.

---

## PHẦN B — PHÒNG CHỮA CHÁY RỪNG

### B.1 Vì sao swarm xuất hiện trong chữa cháy rừng

- **Thời gian vàng của initial attack:**
  - Cháy được phát hiện và dập khi còn nhỏ thì chi phí thấp hơn nhiều bậc so với khi đã lan rộng.
  - Ở Hàn Quốc, cháy rừng mùa xuân 2025 lan 51 km theo đường chim bay (Uiseong → cảng Ganggu, Yeongdeok) trong nửa ngày [B39].
  - UK ghi nhận >44.000 vụ cháy hoang dã năm 2022 (+72%); một đám cháy năm 2018 ở Lancashire kéo dài 41 ngày [B12].
- **Diện tích giám sát khổng lồ, sự kiện hiếm và không đoán trước.** Tháp canh và vệ tinh có độ trễ hoặc điểm mù. Mô phỏng của ANU cho thấy cần 100 drone để kiểm tra ~4.000 điểm sét đánh trên 100.000 km² trong <15 phút [B30].
- **Giới hạn của máy bay có người lái:** chỉ hoạt động khi tầm nhìn đủ tốt để "air boss" điều phối; rủi ro va chạm trong khói và ban đêm [B14].

### B.2 Bảng sáng kiến/dự án tiêu biểu

| Tên | Tổ chức / Quốc gia | Năm | Mục đích | Vấn đề technical | Vấn đề business/xã hội | Mức độ & quy mô | Nguồn |
|---|---|---|---|---|---|---|---|
| **COMETS** | GMV (điều phối), ĐH Seville…; EU FP5 | 2002–2005 | Phát hiện và giám sát cháy bằng nhiều UAV dị chủng | Điều phối thời gian thực trực thăng không người lái, khí cầu; hợp nhất nhiều góc nhìn (L2) | Tiền đề cho các dự án EU sau này | Thử nghiệm thực địa nhỏ; EU tài trợ ~1,74 triệu € | [B34] |
| **XPRIZE Wildfire** – Autonomous Wildfire Response | XPRIZE; tài trợ: Moore Foundation, PG&E, Minderoo, Lockheed Martin… | 2023–2026 | Phát hiện và **dập hoàn toàn** cháy trong 10 phút trên ~1.000 km², không phản ứng với decoy | Chuỗi khép kín sensor → xác minh → phản ứng, không có người can thiệp; giám sát 8 giờ, tối đa 3 đám cháy | Kích thích thị trường; hạng mục này có 5 triệu USD, trong đó giải lớn 3,5 triệu | >300 đội đăng ký → 5 finalist dự kiến → 3 đội thi chung kết (Alaska, 06/2026). Trao giải 23/09/2026 | [B1][B2][B3] |
| **Anduril – Lattice Fire** | Anduril, Mỹ | 2026 | Thắng XPRIZE Track B | Sentry Tower (MWIR) + VTOL trinh sát (Trident) → hợp nhất dữ liệu trên Lattice → máy bay Ghost-X tự quyết định cất cánh và thả bóng chất chống cháy (L2) | Chuyển giao trực tiếp năng lực C2 quốc phòng sang dân sự | Hạng 1 (1,2 triệu) + bonus phát hiện 1 triệu USD [ĐL: XPRIZE]; chi tiết hiệu năng chưa công bố | [B1][B2] |
| **Dryad Networks – Silvanet + Silvaguard** | Dryad, Eberswalde, Đức (thành lập 2020) | 2020–2026 | Phát hiện cháy âm ỉ bằng cảm biến khí, rồi drone xác minh và dập | Mạng IoT mesh cảm biến khí chạy năng lượng mặt trời; drone quan sát (IR) + drone dập lửa mang ≤100 L (L2) | Phát hiện sớm nhất có thể (giai đoạn âm ỉ); có hợp đồng với châu Âu | >40.000 cảm biến đã sản xuất (10.000 cho Pháp, >7.000 cho Ý) [CT]; demo 10/2025: phát hiện → dập <12 phút [CT]; XPRIZE hạng 2, mạng 170 cảm biến, phát hiện và xác minh ≤12 phút | [B7][B10][B11] |
| **AURA Foresight** | ĐH Bristol, ĐH Sheffield, Lancashire FRS, Fire Foresight (Úc), ĐH Nam Đan Mạch, ĐH Manchester… (UK–Úc) | 2024–2026 | Phát hiện bền bỉ, rồi bầy drone xác minh và dập | Camera AI đặt trên boom lift (định vị bằng ray casting/tam giác hóa); Mavic xác minh; DJI M300/M350/M400 phối hợp theo bầy; thả bóng nước (L2) | Đưa nghiên cứu swarm học thuật vào thực địa | XPRIZE hạng 3 (0,5 triệu USD); đạt cổng phát hiện 10 phút; phủ ~700 km² (khác con số 1.000 km² của luật thi) | [B2][B5][B6] |
| **Windracers ULTRA + bầy drone** ("Protecting environments with UAV swarms") | Windracers, ĐH Bristol (swarm), ĐH Sheffield (AI), Lancashire FRS; UKRI Future Flight | ~2020–2024 | Bầy drone làm "first responder" | Tự phối hợp: tìm kiếm tự động, AI nhiệt/quang phát hiện, ULTRA thả 100 kg chất chống cháy (L2) | Giải pháp rẻ cho giảm nhẹ sớm; chờ cơ quan quản lý chấp thuận | Thử nghiệm 1 tuần ở Predannack (Cornwall), công bố 08/2024: 1 ULTRA + 3 drone nhỏ tiếp cận vài đám cháy có kiểm soát. **Imperial College không xuất hiện trong nguồn** | [B12][B13] |
| **NASA ACERO – PAMS** | NASA Ames, Mỹ | ~2023– ; TCL-1 03/2025 | Quản lý không phận cho drone và máy bay có người lái trong khói và ban đêm | PAMS cỡ vali, kế thừa UTM; liên lạc không–đất số; relay vô tuyến trên máy bay Overwatch khi địa hình chặn sóng | Mở rộng giờ hoạt động không quân chữa cháy, giảm rủi ro va chạm | Demo ở Salinas, CA (nhiều UAV mô phỏng mồi lửa + máy bay Joby); vẫn đang phát triển | [B14][B15] |
| **NASA FireSense** | NASA Earth Science + USFS, DoD SERDP | 2023–2028 | Khoa học và dữ liệu cho mô hình cháy | Chiến dịch bay đo (MASTER, UAVSAR, AVIRIS-3) | Chuyển giao dữ liệu cho cơ quan chữa cháy | Bay hằng năm từ 2023; chiến dịch lớn dự kiến năm thứ 5 (2027–2028). Không phải swarm | [B16] |
| **Rain + Sikorsky (MATRIX)** | Rain Industries, Sikorsky/Lockheed Martin, Mỹ | 2023–2025 | Trực thăng tự hành tấn công ban đầu | Black Hawk tự hành tìm cháy và thả gầu Bambi; liên lạc tương thích với trực thăng có người lái trong cùng Fire Traffic Area | Lấp khoảng trống tấn công ban đầu ban đêm/vùng xa | Demo 10/2024 (Connecticut, có phi công an toàn trên máy); 04/2025 đốt thật ở Hesperia, CA có Cal Fire chứng kiến [CT] | [B17][B18] |
| **Lockheed Martin + NVIDIA** | LM, NVIDIA, USFS, Colorado DFPC | 2021– | Phòng thí nghiệm AI và digital twin dự báo cháy | Omniverse digital twin; Cognitive Mission Manager hợp nhất cảm biến, nhiên liệu, địa hình, gió để đề xuất COA; dùng FARSITE/Rothermel | Hỗ trợ ra quyết định cho chỉ huy sự cố | Lab/thí điểm; không thấy cập nhật công khai sau 2021 | [B19] |
| **Drone Amplified – IGNIS** | Drone Amplified, Nebraska, Mỹ | 2017/2018– | Đốt có kiểm soát (prescribed burn) bằng drone thả cầu lửa | Waypoint tự động, geofence giới hạn vùng thả; NSF hỗ trợ nghiên cứu nhiều drone hoạt động song song | Một ước tính của USDA (DJI trích lại): ~1.800 USD/ngày so với 16.000 USD/ngày nếu dùng trực thăng | **Thương mại** ở mức đơn máy; USFS dùng rộng rãi (ví dụ Pisgah 290 acre). Chưa thấy triển khai swarm thực tế | [B20][B21][B22][B23] |
| **Seneca** | Seneca, California, Mỹ | 2025– | Bầy drone dập lửa giai đoạn đầu | Nhóm 5 drone (~20 gallon/chiếc, tương đương 500–1.000 gallon foam sau pha trộn); cảm biến AI tính khoảng cách và gió; 1 phi công điều khiển nhiều drone; bay đêm (L1/L2) | "Nhân lực" cho đội chữa cháy mặt đất; công ty nói rẻ hơn trực thăng 2 bậc [CT] | Series A 60 triệu USD (10/2025); Cal Fire thử nghiệm 15/07/2026; Aspen Fire có waiver FAA ≤200 ft (10/2026), ngân sách ~2,5 triệu USD/5 năm; mới dùng trên đốt có kiểm soát | [B24][B25][B26] |
| **ANU-Optus Bushfire Research Centre of Excellence** | ANU, ACT RFS, Carbonix, Úc | 2021– | Phát hiện cháy do sét ở vùng sâu | Scout drone tầm xa; mô phỏng bầy drone; tích hợp vệ tinh, tháp canh, cảm biến mặt đất | Hậu quả mùa cháy 2019–2020 | Mô phỏng: 100 drone kiểm tra ~4.000 điểm sét/24 h trên 100.000 km² trong <15 phút, 500 drone ~5 phút; thực địa: Scout Drone phát hiện đám cháy nhỏ từ >800 m (2025) | [B29][B30][B31] |
| **SILVANUS** / **TREEADS** | Consortium EU (H2020 Green Deal) | 2021–2025 | Nền tảng quản lý cháy toàn chu trình | SILVANUS: điều phối đội UAV tự hành (D4.4), drone làm router di động (D5.2); TREEADS: "swarm of small drones" giám sát rừng | Chuyển giao cho cơ quan quản lý rừng | SILVANUS: 12 pilot ở 11 nước, "tiền thương mại"; TREEADS: 48 đối tác, 8 pilot. Không tìm thấy số liệu hiệu năng swarm | [B32][B33] |

**Các quốc gia khác:**
- **Hy Lạp:** mạng drone giám sát cháy cấp quốc gia, quy mô 40–47 drone (2024) → 80–82 (2025) → >100 drone ở cả 13 vùng (2026), có thêm 3 đơn vị cơ động. Các nguồn lệch nhau về số liệu từng năm [B35][B36][B37].
- **Thổ Nhĩ Kỳ:** ~14 UAV Bayraktar TB2 giám sát rừng. Baykar tuyên bố TB2 phát hiện sớm 4.091 đám cháy giai đoạn 2020–2024 [CT]. Chính phủ đang lên kế hoạch dùng drone thả nước [B38].
- **Hàn Quốc:** năm 2025 công bố phát triển drone hạng nặng chữa cháy ban đêm (16,5 tỷ won). Dự án "AI drone swarm" trong cùng thông báo là để xua chim ở sân bay, không phải chữa cháy [B39].
- **Mỹ (khác):** San Bernardino County thí điểm drone FireSparrow Mk10 (~10 gallon/lượt; swarm chỉ mới là tầm nhìn) [B27]; FireSwarm (Canada) hợp tác dùng drone hạng nặng Thunder Wasp mang tới 880 lb [B28].

### B.3 Nghiên cứu học thuật

- **Theo dõi chu vi đám cháy bằng nhiều UAV:**
  - Casbeer, Kingston, Beard, McLain (Int. J. Systems Science, 2006): giải thuật phi tập trung theo dõi chu vi đám cháy bằng cảm biến IR, giả định liên lạc và tầm cảm biến hạn chế. Kiểm chứng bằng mô phỏng (UAV 6-DOF + mô hình lan cháy) [B40].
  - **Pham, La, Feil-Seifer, Deans** ("A Distributed Control Framework for a Team of UAVs for Dynamic Wildfire Tracking", IROS 2017, tr. 6648–6653; bản mở rộng trên IEEE Trans. SMC: Systems, DOI 10.1109/TSMC.2018.2815988): điều khiển phân tán bám biên cháy *không cần mô hình lan cháy*, tăng độ phân giải ảnh dọc biên lửa, giữ độ cao an toàn. Kiểm chứng bằng mô phỏng MATLAB [B41] (đã kiểm chứng tên và venue).
- **Cảm biến chủ động lấy con người làm trung tâm:** Seraj & Gombolay (arXiv 2006.07969, 2020). Kết hợp lan truyền bất định Kalman với consensus có trọng số để vừa phủ toàn đám cháy, vừa giảm bất định ở vùng có lính cứu hỏa. Có thử trên robot thật trong bài tập giả lập [B42].
- **Hợp tác UAV–UGV:** "Cooperative forest monitoring and fire detection using a team of UAVs-UGVs" (ICUAS 2016; tác giả thường được ghi là Ghamry, Kamel, Zhang, chưa kiểm chứng đầy đủ). UGV chở UAV tới gần vùng tìm kiếm; UAV báo tọa độ về UGV leader [B43].
- **Tổng quan:** Akhloufi, Couturier, Castro (Drones 5(1):15, 2021) tổng hợp kiến trúc, cảm biến, nhận thức và chiến lược phối hợp UAV trong cháy rừng [B44].
- **Mô hình lan cháy:** FARSITE (Finney, USDA RMRS-RP-4, 1998) gồm các mô hình cháy bề mặt, cháy tán và phát tán tàn lửa. Đây là nền tảng cho mô phỏng swarm và digital twin (LM/NVIDIA dùng FARSITE/Rothermel) [B45][B19]. FARSITE hiện được tích hợp vào FlamMap6 (chưa kiểm chứng).
- **Relay liên lạc trong rừng/khói:** ACERO dùng relay vô tuyến trên máy bay Overwatch khi núi chặn sóng di động [B14]; SILVANUS lên kế hoạch dùng drone làm router di động [B32]. Chưa tìm thấy kết quả định lượng công khai.
- **Định cỡ đội bay bằng mô phỏng:** ANU/AJEM 2022 lấy dữ liệu một cơn bão thực (2019–2020) để tính số drone cần cho từng mức thời gian phản ứng [B30]. Đây là phương pháp định cỡ lực lượng (force sizing) nên học.

### B.4 Vấn đề chung & đặc thù cháy rừng

| Vấn đề | Mô tả / bằng chứng |
|---|---|
| Thời gian phản ứng | Chuyên gia ĐH Maryland: vào ngày "red-flag" gió mạnh, cháy lớn lên trong vài chục giây, nên ngay cả mức 10 phút của XPRIZE có thể là quá chậm [B4] |
| Tải trọng chất dập nhỏ | Gầu trực thăng nhỏ nhất ~270 L [B4]. Drone hiện có: ~10 gallon (FireSparrow) [B27], ~20 gallon (Seneca) [B25], ≤100 L (Dryad) [B7], 100 kg (Windracers ULTRA) [B12]. Hệ quả: hoặc dùng nhiều máy nhỏ (swarm), hoặc dùng máy hạng nặng (cần phê duyệt FAA vì >55 lb) [B4] |
| Khói, nhiệt, gió, tầm nhìn kém, ban đêm | Máy bay có người lái bị giới hạn bởi tầm nhìn. PAMS được thiết kế để thấy vị trí và ý định bay của tàu bay khác cả trong khói dày và ban đêm [B14] |
| Phối hợp không phận | 09/01/2025: drone dân sự vi phạm TFR đâm thủng cánh Super Scooper (lỗ 3×6 inch), làm mất 1 trong 2 chiếc. FAA lưu ý cơ quan chữa cháy thường phải cho máy bay dừng khi có drone lạ [B46]. Rain/Sikorsky đã thử liên lạc tương thích với trực thăng có người lái trong Fire Traffic Area [B18] |
| Mất liên lạc | Địa hình núi và sóng di động yếu buộc phải có relay [B14] |
| Phân biệt mục tiêu thật/giả | XPRIZE đặt đám cháy mồi (decoy) và chấm điểm false positive [B1][B2] |
| Sự kiện hiếm nhưng khẩn cấp; chi phí trực sẵn sàng | Aspen Fire ~2,5 triệu USD/5 năm [B24]; FireSparrow tuyên bố chi phí vận hành <10.000 USD/năm [CT][B27]. Cảm biến cố định (Dryad, tháp Anduril/AURA) rẻ hơn duy trì drone bay liên tục |
| Chính trị, thể chế | Western Fire Chiefs Association: có "yếu tố chính trị" quanh đội máy bay có người lái hiện hữu; dự kiến cấp liên bang/bang áp dụng trước cấp địa phương [B4]. Hoài nghi từ người trong nghề: "chưa thấy kết quả" [B24] |
| Khả năng thương mại | Nhóm Crossfire (ĐH Maryland) đã chi ~300.000 USD, trao đổi với ~40 khách hàng tiềm năng, nhận xét là "uphill battle" [B4] |

### B.5 Việt Nam

- **Cà Mau – VQG U Minh Hạ:**
  - Có **1 flycam tích hợp camera nhiệt** và cụm camera trên tháp cao ~26 m; mỗi camera giám sát ~2.500 ha, tầm nhìn ~5 km; đề xuất thêm 3 cụm (~7,2 tỷ đồng) (Tuổi Trẻ, 14/05/2026) [B47].
  - Flycam dùng để phát hiện điểm cháy khi có dông sét (lúc nhân viên không thể ở trên tháp thép), xác định tọa độ và gợi ý đường tiếp cận ngắn nhất [B47].
  - Có bài ghi nhận Cà Mau lần đầu dùng flycam tầm nhiệt hỗ trợ chữa cháy, cụ thể là xác định mũi cháy vào ban đêm (năm xảy ra chưa rõ) [B48].
  - Mùa khô 2026: diện tích rừng có nguy cơ cháy ở Cà Mau >50.500 ha (theo báo Sài Gòn, chưa kiểm chứng trực tiếp) [B51].
- **Địa phương khác:** Quảng Trị đề xuất dùng flycam giám sát cháy rừng [B49]; Kiểm lâm TP.HCM dùng flycam giám sát các khu vực có nguy cơ cháy [B50].
- **Tây Nguyên/Lâm Đồng: không tìm thấy** bản tin xác nhận thử nghiệm drone phun nước chữa cháy rừng hay bầy drone. Diễn tập có UAV ở Lâm Đồng là diễn tập ứng phó thiên tai chung.
- **Đánh giá:** Việt Nam đang ở mức "1 drone giám sát hỗ trợ con người", chưa có L1/L2 cho chữa cháy rừng. NĐ 288 đã có điều khoản cho phép điều khiển ≥2 phương tiện nếu chứng minh được công nghệ [A49]. Đây là lối mở pháp lý cho thí điểm.

### B.6 Bài học cho quốc phòng (từ chữa cháy rừng)

1. **XPRIZE chính là một bài kiểm tra kill chain:** "phát hiện → xác minh → tác động trong 10 phút trên 1.000 km², bỏ qua mồi nhử". Kết quả cho thấy khâu *phát hiện* đạt yêu cầu, còn khâu *tác động* (effector) mới là phần khó [B1][B8]. Dự án drone defense nên đặt mục tiêu end-to-end theo thời gian (time-to-effect) thay vì chỉ đo độ chính xác phát hiện.
2. **Kiến trúc cueing nhiều lớp thắng thế:** cảm biến mặt đất bền bỉ (tháp MWIR của Anduril, 170 cảm biến khí của Dryad, tháp camera của AURA) phát hiện, sau đó drone đi xác minh, rồi phương tiện khác thực hiện tác động [B2]. Cấu trúc này giống hệt counter-UAS: radar/RF cueing → EO/IR xác minh → interceptor.
3. **Lưỡng dụng đã được chứng minh:** Anduril thắng bằng nền tảng C2 quốc phòng Lattice [B2]. Chiều ngược lại cũng đúng: các bài toán chữa cháy (không phận, decoy, relay) là "sân tập" hợp pháp, ít nhạy cảm để phát triển và thử nghiệm năng lực swarm.
4. **Phân biệt mồi nhử:** decoy của XPRIZE tương ứng với mục tiêu giả và nhiễu nhiệt trên chiến trường. Cần chấm điểm cả false positive, không chỉ recall.
5. **Phân luồng không phận (deconfliction) là điều kiện tiên quyết:** một drone lạ có thể làm tê liệt cả lực lượng không quân chữa cháy [B46]. Bên cạnh đó, PAMS (UTM thu gọn trong vali, hoạt động trong khói và ban đêm, có relay) [B14] là mô hình tham khảo cho việc phân luồng drone phe ta với trực thăng/máy bay có người lái và hệ thống phòng không (tránh bắn nhầm quân mình).
6. **Liên lạc suy giảm:** relay trên không và drone làm router di động [B14][B32] tương ứng với relay trong môi trường tác chiến điện tử. Thuật toán phi tập trung (Casbeer, Pham et al.) được thiết kế sẵn cho liên lạc hạn chế [B40][B41].
7. **Đánh đổi tải trọng giữa "nhiều nhỏ" và "ít lớn":** 5 drone Seneca tương đương "một xe cứu hỏa nhỏ" [B24], so với một Black Hawk tự hành [B18]. Đây là cuộc tranh luận mass vs. quality giống trong quốc phòng.
8. **Chi phí sẵn sàng cho sự kiện hiếm:** cảm biến cố định cộng drone đặt sẵn ở trạm tự động rẻ hơn tuần tra bay liên tục. Đây là bài học cho tư thế trực chiến phòng không tầm thấp.
9. **Dùng mô phỏng để định cỡ lực lượng:** cách ANU tính "bao nhiêu drone cho X phút phản ứng" [B30] áp dụng trực tiếp được để tính số drone đánh chặn/trinh sát cho mỗi khu vực bảo vệ.
10. **Ưu tiên thông tin cho lực lượng mặt đất:** Seraj & Gombolay ưu tiên giảm bất định ở vùng có người [B42]. Tương tự, ISR bằng swarm nên ưu tiên khu vực có đơn vị mặt đất thay vì phủ đều.

### B.7 Đối chiếu chéo nhanh: dân sự ↔ quốc phòng

| Năng lực swarm | Nông nghiệp | Cháy rừng | Tương đương quốc phòng |
|---|---|---|---|
| Phủ diện rộng / chia vùng | CPP đa UAV [A38][A40] | Tuần tra 1.000 km² [B2] | ISR khu vực, phân ô counter-UAS |
| Phát hiện mục tiêu nhỏ | Sâu bệnh/cỏ dại đa phổ [A42] | Điểm cháy, khói mảnh [B2] | Drone nhỏ, mục tiêu ngụy trang |
| Cueing dị chủng | UAV → UGV (Flourish) [A35] | Cảm biến → drone xác minh → drone dập [B7] | Radar → EO/IR → interceptor |
| Tỷ lệ người:máy | 1:3 (Hylio), 1:3–5 (DJI) [A11][A15] | 1 phi công : 5 drone (Seneca) [B25] | HMI, workload khi điều khiển swarm |
| Hậu cần quay vòng | Trạm tự sạc/nạp ~3 phút (XAG) [A22] | Drone đặt sẵn ở trạm [B27] | Tổ/nest tự động, sortie rate |
| Không phận | Part 137/§44807, NĐ 288 [A14][A49] | TFR, PAMS [B14][B46] | Deconfliction với phòng không |
| Môi trường khắc nghiệt | Gió, drift, bụi | Nhiệt, khói, ban đêm | EW, thời tiết, tác chiến đêm |

---

## Các điểm không chắc chắn / cần kiểm chứng thêm

1. **XPRIZE:** chưa xác nhận được từ nguồn chính thức rằng giải lớn 3,5 triệu USD "không được trao" vì chưa đội nào dập lửa trọn vẹn. Nguồn thứ cấp nói vậy [B9]; trang của XPRIZE chỉ liệt kê giải theo hạng. Không tìm thấy bài Ars Technica gốc. Tổng tiền thưởng bị báo khác nhau (3,5 triệu vs 4,55 triệu USD) tùy cách tính.
2. **Imperial College:** không thấy trong tài liệu dự án Windracers/Bristol [B12][B13].
3. **MARS:** năm bắt đầu/kết thúc và việc thuộc ECHORD++ hay chương trình EU khác chưa kiểm chứng.
4. **Việt Nam:** con số 6.000 drone không có cơ quan thống kê gốc; con số ~70% diện tích lúa Đồng Tháp Mười phun bằng drone xuất hiện trong kết quả tìm kiếm nhưng chưa truy được bài gốc nên **không đưa vào**; ngày hiệu lực khoản giấy phép (01/07/2026) chưa đối chiếu văn bản gốc.
5. **Nhật/Hàn:** diện tích phun bằng drone ở Nhật mâu thuẫn giữa các nguồn (~110.000–120.000 ha/năm, chưa kiểm chứng); không tìm thấy số liệu quốc gia của Hàn Quốc.
6. **FAA:** không xác nhận được việc FAA đã ban hành "summary grant" mở rộng miễn trừ swarm cho các hãng khác ngoài Hylio; Part 108 chưa ban hành tại thời điểm viết.

---

## Danh sách nguồn

### Phần A – Nông nghiệp
- [A1] CORDIS – "Will precision agriculture bring you food grown by a swarm of robots?" (SAGA) – https://cordis.europa.eu/article/id/129935-will-precision-agriculture-bring-you-food-grown-by-a-swarm-of-robots – *tin dự án EU*
- [A2] CNR press release (SAGA) – https://www.cnr.it/en/press-release/7077 – *thông cáo viện nghiên cứu*
- [A3] WUR – "Monitoring and mapping with robot swarms for agricultural applications" (AVSS 2017) – https://research.wur.nl/en/publications/monitoring-and-mapping-with-robot-swarms-for-agricultural-applica/ – *conference paper*
- [A4] Fendt Xaver – https://fendt.com/us/fendt-xaver – *trang công ty*
- [A5] Farmers Weekly – "Fendt proposes swarm robots for corn planting" – https://www.fwi.co.uk/machinery/technology/fendt-proposes-swarm-robots-corn-planting – *báo*
- [A6] Farmers Guardian – Agritechnica 2025: Fendt Xaver 104GT concept – https://www.farmersguardian.com/news/4521623/agritechnica-2025-fendt-demonstrates-autonomous-xaver-104gt-tool-carrier-concept – *báo*
- [A7] FarmingUK – "Small Robot Company put into liquidation" (02/02/2024) – https://www.farminguk.com/news/great-sadness-small-robot-company-put-into-liquidation_64099.html – *báo*
- [A8] Future Farming – "Small Robot Company in danger of entering administration" (2023) – https://futurefarming.com/tech-in-focus/small-robot-company-in-danger-of-entering-administration – *báo*
- [A9] CEFC – SwarmFarm media release (10/2025) – https://www.cefc.com.au/media/media-release/queensland-farm-bots-backed-by-cefc-to-boost-australian-agtech-reduce-emissions/ – *thông cáo cơ quan chính phủ Úc*
- [A10] Robotics & Automation News – SwarmFarm raises $30M – https://roboticsandautomationnews.com/2025/10/02/swarmfarm-robotics-raises-30-million-to-scale-farm-bot-fleet-and-expand-into-north-america/ – *báo*
- [A11] Flying Magazine – FAA approves Hylio drone swarm exemption – https://www.flyingmag.com/faa-approves-hylio-commercial-agricultural-drone-swarm-exemption/ – *báo*
- [A12] Agriculture Dive – Hylio federal approval – https://www.agriculturedive.com/news/hylio-scores-federal-approval-for-crop-spraying-drones-in-large-scale-farms/711392/ – *báo*
- [A13] Farm Progress – "Ag drone swarms cleared for take-off" (04/2024) – https://farmprogress.com/technology/ag-drone-swarms-cleared-for-take-off – *báo*
- [A14] NAAA – Precedent-setting Part 137 UAS exemption granted to Hylio – https://www.agaviation.org/enews-article/precedent-setting-part-137-uas-exemption-granted-to-hylio/ – *hiệp hội ngành*
- [A15] DJI Agras MG-1P (Multi-Aircraft Control Mode) – https://www.dji.com/mg-1p – *trang sản phẩm*
- [A16] Heliguy – Agras T10 one remote multiple drones – https://www.heliguy.com/blogs/knowledge-base/does-agras-t10-allow-you-to-use-one-remote-control-for-multiple-drones/ – *đại lý/blog*
- [A17] DJI Agricultural Drone Industry Insight Report 2023/2024 – https://www.dji.com/global/media-center/announcements/agricultural-drone-industry-insight-report-2023-2024-en – *báo cáo công ty*
- [A18] DJI Agricultural Annual Report 2025 – https://www.dji.com/media-center/announcements/dji-agricultural-annual-report-2025 – *báo cáo công ty*
- [A19] AAP/Cision – DJI annual report tại Agrishow 2026 – https://www.aap.com.au/aapreleases/cision20260429ae46633/ – *thông cáo công ty*
- [A20] China Daily – XAG cotton defoliation Xinjiang (11/2019) – https://www.chinadaily.com.cn/a/201911/12/WS5dca0725a310cf3e35576c0b.html – *báo*
- [A21] Caixin – XAG unveils farming drones (07/2026) – https://www.caixinglobal.com/2026-07-08/xag-unveils-farming-drones-that-dont-always-need-piloting-102461967.html – *báo*
- [A22] TechNode – "Beyond the drone: bet on the autonomous farm" (10/2026) – https://technode.com/2026/10/02/beyond-the-drone-bet-on-the-autonomous-farm/ – *báo*
- [A23] ECNS – China leads world with over 300,000 agricultural drones (10/2026) – https://www.ecns.cn/cns-wire/2026-10-28/detail-ihfmqavp9413657.shtml – *báo (dẫn Bộ NN&NT Trung Quốc)*
- [A24] SCMP – China's farming drones – https://www.scmp.com/economy/china-economy/article/3292917/nowhere-go-chinas-farming-drones-take-root-industry-grows – *báo*
- [A25] Yamaha Motor – Unmanned helicopters – https://global.yamaha-motor.com/about/business/unmanned-helicopters/ – *trang công ty*
- [A26] Highlighting Japan (03/2024) – Unmanned helicopters – https://www.gov-online.go.jp/eng/publicity/book/hlj/html/202403/202403_09_en.html – *ấn phẩm chính phủ Nhật*
- [A27] Wikipedia – Yamaha R-MAX – https://en.wikipedia.org/wiki/Yamaha_R-MAX – *wiki*
- [A28] MAFF – Drone pesticide registration page – https://www.maff.go.jp/j/kanbo/smart/nouyaku.html – *chính phủ Nhật*
- [A29] New Atlas – Dropcopter pollination – https://newatlas.com/dropcopter-pollination-drones-bees/55323 – *báo*
- [A30] The Bee Report (Medium) – "Drone pollinates apples… maybe" – https://medium.com/the-bee-report/drone-pollinates-apples-maybe-e66376e340e7 – *blog phản biện*
- [A31] Chechetka, Yu, Tange, Miyako – "Materially Engineered Artificial Pollinators", Chem 2(2):224–239, 2017 – https://doi.org/10.1016/j.chempr.2017.01.008 – *paper*
- [A32] Yang & Miyako – "Soap Bubble Pollination", iScience 23(6):101188, 2020 – https://pmc.ncbi.nlm.nih.gov/articles/PMC7327714 – *paper*
- [A33] Harvard SEAS – "RoboBee comes in for a landing" (04/2025) – https://seas.harvard.edu/news/2025/04/robobee-comes-landing – *thông cáo đại học*
- [A34] CORDIS – Flourish (GA 644227) – https://cordis.europa.eu/project/id/644227/reporting – *dự án EU*
- [A35] "Building an Aerial-Ground Robotics System for Precision Farming: An Adaptable Solution" (Flourish) – https://arxiv.org/abs/1911.03098 – *paper*
- [A36] Albiero et al. – "Swarm robots in mechanized agricultural operations: A review about challenges for research", Comput. Electron. Agric. 193, 2022 – https://doi.org/10.1016/j.compag.2021.106608 ; preprint "Swarm Robots in Agriculture" – https://arxiv.org/abs/2103.06732 – *paper*
- [A37] Lytridis et al. – "An Overview of Cooperative Robotics in Agriculture", Agronomy 11(9):1818, 2021 – https://www.mdpi.com/2073-4395/11/9/1818 – *paper*
- [A38] Barrientos et al. – "Aerial remote sensing in agriculture: A practical approach to area coverage and path planning for fleets of mini aerial robots", J. Field Robotics 28(5):667–689, 2011 – https://researchr.org/publication/BarrientosCCMRSV11/bibtex – *paper (bản ghi thư mục)*
- [A39] Agronomy 13(10):2499, 2023 – UAV swarm control trong trang trại không người – https://www.mdpi.com/2073-4395/13/10/2499 – *paper*
- [A40] "Coverage Path Planning in Precision Agriculture: Algorithms, Applications, and Key Benefits" (2024) – https://arxiv.org/abs/2412.19813 – *paper (preprint)*
- [A41] Preprints.org 202508.0382 – swarm-intelligence multi-UAV spraying – https://www.preprints.org/manuscript/202508.0382/v1 – *preprint, chưa peer review*
- [A42] Zhu et al. – "Intelligent agriculture: deep learning in UAV-based remote sensing imagery for crop diseases and pests detection", Front. Plant Sci. 2024 – https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11540708/ – *paper*
- [A43] Bouguettaya et al. – Cluster Computing 2022 – https://link.springer.com/doi/10.1007/s10586-022-03627-x – *paper*
- [A44] "Recent Advances in Crop Disease Detection Using UAV and Deep Learning Techniques", Remote Sensing 15(9):2450, 2023 – https://doi.org/10.3390/rs15092450 – *paper*
- [A45] Thương hiệu & Công luận (theo chinhphu.vn, 20/09/2025) – https://thuonghieucongluan.com.vn/drone-tro-thu-moi-cua-nha-nong-a281274.html – *báo*
- [A46] VnBusiness – HTX và drone – https://vnbusiness.vn/loi-giai-cho-nong-nghiep-manh-mun-htx-va-drone-hop-suc-vuot-thach-thuc.html – *báo*
- [A47] Tuổi Trẻ News – "Use of drones in agriculture booming in Vietnam's Mekong Delta" (04/12/2024) – https://news.tuoitre.vn/use-of-drones-in-agriculture-booming-in-vietnams-mekong-delta-10383219.htm – *báo*
- [A48] Nhân Dân – "Cần chuẩn hóa quản lý và đào tạo khi sử dụng máy bay không người lái trong nông nghiệp" (14/04/2026) – https://nhandan.vn/ocop/can-chuan-hoa-quan-ly-va-dao-tao-khi-su-dung-may-bay-khong-nguoi-lai-trong-nong-nghiep-post955553.html – *báo*
- [A49] VnEconomy – Ban hành quy định quản lý tàu bay không người lái (08/11/2025) – https://vneconomy.vn/ban-hanh-quy-dinh-quan-ly-tau-bay-khong-nguoi-lai-va-phuong-tien-bay-khac.htm – *báo*
- [A50] Nghị định 288/2025/NĐ-CP (văn bản) – https://vbpl.vn/TW/Lists/vbpq/Attachments/183413/288.2025.ND-CP.doc – *văn bản pháp luật*
- [A51] Cổng TTĐT Chính phủ – Dự thảo sửa đổi NĐ 288 – https://chinhphu.vn/du-thao-vbqppl/du-thao-nghi-dinh-sua-doi-bo-sung-mot-so-dieu-nghi-dinh-so-288-2025-nd-cp-quy-dinh-quan-ly-tau-b-7934 – *cổng chính phủ*
- [A52] Bộ Xây dựng – Quy định mới về điều kiện đăng ký, khai thác phương tiện bay không người lái – https://moc.gov.vn/vn/tin-tuc/1196/89524/quy-dinh-moi-ve-dieu-kien-dang-ky-khai-thac-su-dung-phuong-tien-bay-khong-nguoi-lai.aspx – *cổng bộ*
- [A53] IMARC – Vietnam agriculture drones market – https://www.imarcgroup.com/report/vi/vietnam-agriculture-drones-market – *báo cáo thị trường thương mại*
- [A54] UAV Coach – "Part 108 is on the 10-yard line…" – https://uavcoach.com/part-108-stuck/ – *báo chuyên ngành*

### Phần B – Cháy rừng
- [B1] XPRIZE – Awardees named in XPRIZE Wildfire (23/09/2026) – https://www.xprize.org/news/xprize-wildfire-awardees – *thông cáo ban tổ chức*
- [B2] XPRIZE – Finals testing: Autonomous Wildfire Response – https://go.xprize.org/news/finals-testing-autonomous-wildfire-response – *thông cáo ban tổ chức*
- [B3] XPRIZE – Meet the finalists (29/01/2026) – https://xprize.org/news/fighting-fire-with-innovation-meet-the-finalists-advancing-in-the-11-million-xprize-wildfire-competition – *thông cáo ban tổ chức*
- [B4] IEEE Spectrum – "Drones Compete to Spot and Extinguish Brushfires" (24/12/2025) – https://spectrum.ieee.org/wildfire-drones – *báo chuyên ngành*
- [B5] University of Bristol – Bristol robotics team awarded XPRIZE (09/2026) – https://www.bristol.ac.uk/news/2026/september/bristol-robotics-team.html – *thông cáo đại học*
- [B6] University of Sheffield – 3rd place XPRIZE Wildfire – https://sheffield.ac.uk/eee/news/university-sheffield-team-achieves-3rd-place-and-500000-xprize-wildfire-competition – *thông cáo đại học*
- [B7] DroneLife – Dryad Networks wins XPRIZE Wildfire award (02/10/2026) – https://dronelife.com/2026/10/02/dryad-networks-wins-xprize-wildfire-award-for-drones-sensor-networks/ – *báo*
- [B8] Renewable Energy World – XPRIZE awards – https://www.renewableenergyworld.com/power-grid/outage-management/wildfire-detection-from-space-xprize-competition-awards-promising-emerging-resilience-tech/ – *báo*
- [B9] Let's Data Science – Anduril receives $2.2M in XPRIZE Wildfire awards – https://letsdatascience.com/news/anduril-wins-xprize-wildfire-response-awards-bef7832c – *báo thứ cấp (chưa kiểm chứng)*
- [B10] Business Wire – Dryad demonstrates detection & suppression under 12 minutes (30/10/2025) – https://www.businesswire.com/news/home/20251030436236/en – *thông cáo công ty*
- [B11] The Drone Girl – Silvaguard (27/03/2025) – https://www.thedronegirl.com/2025/03/27/silvaguard-dryad-networks/ – *báo*
- [B12] University of Bristol – AI-powered drones to prevent wildfires (21/08/2024) – https://www.bristol.ac.uk/news/2024/august/researchers-help-test-drones.html – *thông cáo đại học*
- [B13] Lancashire Fire & Rescue – tests drones with Windracers – https://lancsfirerescue.org.uk/news-and-events/lancashire-fire-and-rescue-service-tests-drones-with-windracers-for-wildfire-prevention – *thông cáo cơ quan*
- [B14] NASA – NASA demonstrates new wildland fire airspace management system – https://www.nasa.gov/general/nasa-demonstrates-new-wildland-fire-airspace-management-system – *thông cáo cơ quan*
- [B15] NASA NTRS – ACERO TCL-1 field evaluation – https://ntrs.nasa.gov/citations/20250010293 – *báo cáo kỹ thuật*
- [B16] NASA FireSense – https://cce.nasa.gov/firesense/airborne_campaigns.html ; https://science.nasa.gov/science-research/earth-science/the-firesense-project/ – *trang cơ quan*
- [B17] Lockheed Martin – Sikorsky & Rain demonstrate wildfire mission autonomy (11/11/2024) – https://news.lockheedmartin.com/2024-11-11-Sikorsky-and-Rain-Successfully-Demonstrate-Autonomous-Flight-with-Wildfire-Mission-Autonomy-to-Rapidly-Find-and-Suppress-Test-Fires – *thông cáo công ty*
- [B18] Lockheed Martin – Rain & Sikorsky test autonomous Black Hawk (01/05/2025) – https://news.lockheedmartin.com/2025-05-01-Rain-and-Sikorsky-Test-Advanced-Aerial-Firefighting-Technologies-Using-Autonomous-Black-Hawk-Helicopter – *thông cáo công ty*
- [B19] NVIDIA Blog – NVIDIA, Lockheed Martin team up to fight wildfires with AI (2021) – https://blogs.nvidia.com/blog/lockheed-martin-wildfires-ai – *blog công ty*
- [B20] USDA Forest Service – Igniting future technology for prescribed fire – https://www.fs.usda.gov/about-agency/features/igniting-future-technology-prescribed-fire – *cơ quan chính phủ*
- [B21] DroneXL – Drones light fire in Pisgah National Forest (03/2026) – https://dronexl.co/2026/03/18/drones-light-fire-pisgah-national-forest – *báo*
- [B22] NSF SEED Fund – Drone Amplified – https://seedfund.nsf.gov/news/drone-amplified – *cơ quan tài trợ*
- [B23] DJI Enterprise Insights – Firefighting drones & controlled burns – https://enterprise-insights.dji.com/blog/firefighting-drones-controlled-burns – *blog công ty*
- [B24] OPB/NPR – Testing AI-enabled fire-extinguishing drones (10/11/2026) – https://www.opb.org/article/2026/11/10/testing-the-new-generation-of-ai-enabled-fire-extinguishing-drones/ – *báo*
- [B25] KMPH – Cal Fire tests autonomous drones (07/2026) – https://kmph.com/news/local/calfire-tests-autonomous-drones-to-bolster-wildfire-operations-in-california – *báo*
- [B26] Aviation Week – Seneca raises $60M – https://aviationweek.com/aerospace/advanced-air-mobility/autonomous-firefighting-drone-developer-seneca-raises-60m – *báo chuyên ngành*
- [B27] DroneXL – San Bernardino County FireSparrow drone (02/2026) – https://dronexl.co/2026/02/17/san-bernardino-county-firesparrow-drone/ – *báo*
- [B28] ASCE Civil Engineering Source – FireSwarm (07/2025) – https://www.asce.org/publications-and-news/civil-engineering-source/article/2025/07/24/automated-aerial-firefighting-drones-to-provide-faster-responses – *báo chuyên ngành*
- [B29] ANU ICEDS – "Can drones help prevent catastrophic bushfires?" – https://iceds.anu.edu.au/news-events/news/can-drones-help-prevent-catastrophic-bushfires – *thông cáo đại học*
- [B30] AJEM (10/2022) – "Towards an integrated hi-tech solution to detect small fires" – https://knowledge.aidr.org.au/resources/ajem-october-2022-towards-an-integrated-hi-tech-solution-to-detect-small-fires/ – *paper*
- [B31] ANU ICEDS – "High-tech drones may soon be fighting bushfires" (2025) – https://iceds.anu.edu.au/node/4796 – *bài viết đại học*
- [B32] CORDIS – SILVANUS (GA 101037247) – https://cordis.europa.eu/project/id/101037247/results – *dự án EU*
- [B33] CORDIS – TREEADS (GA 101036926) – https://cordis.europa.eu/project/id/101036926/reporting – *dự án EU*
- [B34] CORDIS – COMETS: Cooperative forest fire surveillance – https://cordis.europa.eu/article/id/84296-cooperative-forest-fire-surveillance – *dự án EU*
- [B35] Proto Thema – >100 drones on standby across Greece (05/2026) – https://en.protothema.gr/2026/05/17/more-than-100-drones-on-standby-for-wildfire-season-across-greece/ – *báo*
- [B36] International Fire & Safety Journal – Greece 80 drones 2025 – https://internationalfireandsafetyjournal.com/greece-to-operate-80-surveillance-drones-during-2025-wildfire-season/ – *báo chuyên ngành*
- [B37] DroneXL – Greece wildfire drone grid 2026 – https://dronexl.co/2026/06/26/greece-wildfire-drone-grid-2026/ – *báo*
- [B38] Baykar – Fighting forest fires – https://baykartech.com/en/fighting-forest-fires (*trang công ty*) ; Hürriyet Daily News – Türkiye plans water-dropping drones – https://www.hurriyetdailynews.com/turkiye-plans-water-dropping-drones-to-fight-forest-fires-229116 (*báo*)
- [B39] Asia Economy – K-Drone firefighting/airport (05/2025) – https://www.asiae.co.kr/en/article/2025052418271116502 ; Uiseong fire spread 51 km – https://cm.asiae.co.kr/en/article/2025032717542386874 – *báo*
- [B40] Casbeer, Kingston, Beard, McLain – "Cooperative forest fire surveillance using a team of small unmanned air vehicles", Int. J. Systems Science 37(6), 2006 – https://scholarsarchive.byu.edu/facpub/1228 – *paper*
- [B41] Pham, La, Feil-Seifer, Deans – IROS 2017 – https://arxiv.org/abs/1704.02630 ; IEEE TSMC – https://arxiv.org/abs/1803.07926 – *conference paper / journal*
- [B42] Seraj & Gombolay – "Coordinated Control of UAVs for Human-Centered Active Sensing of Wildfires" (2020) – https://arxiv.org/abs/2006.07969 – *paper*
- [B43] "Cooperative forest monitoring and fire detection using a team of UAVs-UGVs" (ICUAS 2016) – https://www.infona.pl/resource/bwmeta1.element.ieee-art-000007502585 – *conference paper*
- [B44] Akhloufi, Couturier, Castro – "Unmanned Aerial Vehicles for Wildland Fires: Sensing, Perception, Cooperation and Assistance", Drones 5(1):15, 2021 – https://www.mdpi.com/2504-446X/5/1/15 – *paper*
- [B45] Finney – FARSITE: Fire Area Simulator, USDA RMRS-RP-4, 1998 – https://www.fs.usda.gov/rm/pubs/rmrs_rp004.pdf – *báo cáo kỹ thuật*
- [B46] FBI – Palisades drone collision – https://fbi.gov/wanted/seeking-info/palisades-drone-collision/@@download.pdf (*cơ quan chính phủ*) ; ABC7 – https://abc7.com/post/los-angeles-fires-super-scooper-firefighting-aircraft-hit-drone-flying-palisades-fire-faa-investigating/15785774/ (*báo*)
- [B47] Tuổi Trẻ – Cà Mau dùng flycam tầm nhiệt và "mắt thần" canh lửa (14/05/2026) – https://tuoitre.vn/ca-mau-dung-flycam-tam-nhiet-va-mat-than-canh-lua-phong-chong-chay-rung-20260514161517718.htm – *báo*
- [B48] Tiền Phong – Cà Mau dùng flycam tầm nhiệt chữa cháy rừng – https://tienphong.vn/ca-mau-dung-flycam-tam-nhiet-chua-chay-rung-post1628071.tpo – *báo*
- [B49] VOV – Đề xuất dùng flycam giám sát cháy rừng tại Quảng Trị – https://vov.vn/xa-hoi/de-xuat-dung-flycam-de-giam-sat-phat-hien-chay-rung-tai-quang-tri-post1310391.vov – *báo*
- [B50] Lao Động – Kiểm lâm TP.HCM dùng flycam giám sát – https://news.laodong.vn/xa-hoi/kiem-lam-tphcm-dung-flycam-giam-sat-cac-khu-vuc-co-nguy-co-chay-rung-1679916.ldo – *báo*
- [B51] Sài Gòn Times – Cà Mau đưa camera "mắt thần" và flycam tầm nhiệt canh giữ hơn 50.000 ha rừng – https://thesaigontimes.vn/ca-mau-dua-camera-mat-than-va-flycam-tam-nhiet-vao-canh-giu-hon-50-000ha-rung/ – *báo*
