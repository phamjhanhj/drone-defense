# swarm-control

Nghiên cứu nguồn mở về **swarm control** (điều khiển bầy), tập trung vào **quốc phòng và an ninh**. Tài liệu gốc: [`research/swarm-control/02-quoc-phong-va-an-ninh.md`](research/swarm-control/02-quoc-phong-va-an-ninh.md).

---

# Swarm Control trong quốc phòng và an ninh (2): công nghệ, chương trình, chống bầy, pháp lý

> Cập nhật: 2026-12-07. Phạm vi: khảo sát nguồn mở về (A) chương trình nhiều UAV/UGV trong quốc phòng, (B) chống bầy và chống UAV cỡ nhỏ, (C) khung pháp lý. Không mô tả thủ tục tác chiến, tần số, cách chế áp một hệ thống cụ thể, hay cách chế tạo vũ khí.
>
> Quy ước giống file 04 và 05: **[CT]** = do đơn vị thực hiện tự công bố; **[ĐL]** = cơ quan nhà nước, báo cáo điều tra, hoặc báo chí dẫn được thông cáo; **(chưa kiểm chứng)** = chưa mở lại được văn bản gốc trong phiên này, hoặc các nguồn lệch nhau.
>
> Thang mức độ dùng chung với file 05: **(L1)** một người điều khiển N máy, kế hoạch tập trung; **(L2)** đội dị chủng, có C2, tự trị cục bộ; **(L3)** swarm phi tập trung, hành vi nổi lên. Trong quốc phòng, chữ "swarm" trên brochure thường chỉ L1 (bắn hàng loạt) hoặc L2 (máy bay có người chỉ huy vài UAV), không phải L3.

---

## Tóm tắt

- **Ba thứ khác nhau đang bị gọi chung là swarm.** (1) **Loạt lớn có kịch bản** (Shahed/Geran, một số vụ tấn công UAV cỡ nhỏ): nhiều máy, đường bay gần như lập sẵn, ít hoặc không có thương lượng giữa các máy. (2) **MUM-T / loyal wingman** (CCA của Mỹ, MQ-28, Kızılelma): ít máy, đắt hơn, người ra lệnh mức nhiệm vụ. (3) **Vi swarm phân tán** (Perdix, 2016): gần L3 nhất trong số demo công khai của Mỹ, nhưng chỉ bay khoảng 20 phút và là demo trinh sát, không phải vũ khí trang bị.
- **Demo L3 sớm nhất được Bộ Quốc phòng Mỹ công bố rộng rãi là Perdix.** Tháng 10/2016, ba F/A-18 thả 103 vi drone tại China Lake; công bố 9/1/2017. Giám đốc Strategic Capabilities Office William Roper nói các máy chia sẻ một "bộ não phân tán", không có chỉ huy, và thích nghi khi có máy vào hoặc ra đội [D1][D2][ĐL].
- **Chương trình mua sắm đang chạy là Replicator, không phải một thuật toán bầy.** Kathleen Hicks công bố 28/8/2023. Đợt hợp đồng đầu 6/5/2024 gồm tàu không người lái, UAV và một phần chống UAV; một phần hợp đồng mật. Switchblade 600 nằm trong Replicator 1 [D3][D4][ĐL]. **Replicator 2** (ghi nhớ của Lloyd Austin, 27/9/2024) chuyển trọng tâm sang **phòng thủ chống UAV nhỏ** cho căn cứ và chỗ tập trung lực lượng [D4][ĐL].
- **Loyal wingman là L2, và đang vào giai đoạn hợp đồng.** Không quân Mỹ chọn Anduril (YFQ-44) và General Atomics (YFQ-42). Anduril thông báo hợp đồng sản xuất CCA ngày 17/6/2026 [CT, dẫn qua Wikipedia]. GA-ASI đặt tên YFQ-42A Dark Merlin ngày 23/2/2026 [CT]. Bộ trưởng Không quân Frank Kendall từng nói "affordable mass" **không** có nghĩa là máy dùng một lần cho rẻ [D5][D6].
- **Chiến trường 2022–2026 chứng minh bão hòa và tỷ lệ đổi chi phí, chưa chứng minh L3.** Defense One dẫn Shahed-136: khoảng 114 dặm/giờ, đầu đạn khoảng 110 lb, tầm >600 dặm, giá **dưới 50.000 USD**. Coyote (Raytheon), một lớp đánh chặn, được ghi khoảng **125.000 USD/hệ** trong danh sách ưu tiên chưa có kinh phí của Lục quân Mỹ [D4][ĐL]. FPV trên bộ ở Ukraine phần lớn vẫn là một người lái một máy.
- **Trung Quốc: học thuyết có, biên chế swarm thì các nguồn Mỹ nói chưa kiểm chứng.** CASI (2023, 2025) đánh giá PLA công bố không đều và việc áp dụng "chưa được kiểm chứng". FPRI (9/2026) dẫn tuyên bố của CETC: một người điều khiển 96 drone [CT, xem file 04]. Show ánh sáng hàng chục nghìn drone là năng lực công nghiệp lưỡng dụng, không phải bằng chứng đã có vũ khí swarm [file 04].
- **Pháp lý chưa có hiệp ước cấm vũ khí tự động.** ICRC (12/5/2021) đề nghị cấm hệ không dự đoán được hiệu ứng, cấm dùng để nhằm vào người, và giới hạn loại mục tiêu, thời gian, địa bàn, quy mô với phần còn lại [L1][ĐL]. Chỉ thị Mỹ DoDD 3000.09 (ban hành lại 25/1/2023) không cấm; yêu cầu người chỉ huy và người vận hành giữ "mức phán đoán phù hợp" đối với việc dùng vũ lực [L2].
- **Với Việt Nam, móc pháp lý công khai vẫn là dân sự.** Nghị định 288/2025/NĐ-CP yêu cầu người điều khiển từ hai phương tiện trở lên phải chứng minh hệ thống bảo đảm an toàn [file 05]. Không tìm thấy văn bản công khai về một chương trình swarm của lực lượng vũ trang.

---

## PHẦN A — CÔNG NGHỆ VÀ CHƯƠNG TRÌNH

### A.1 Vì sao bài toán quốc phòng khác kho và show drone

File 04 đã đối chiếu logistics với quân sự: kho có lưới định vị và không có đối phương; chiến trường thì GNSS/RF bị gây nhiễu, chấp nhận mất máy, và có người chủ động tấn công đội bay. Từ các chương trình bên dưới, có thêm bốn động lực:

1. **Bão hòa phòng không.** Tên lửa đánh chặn đắt hơn nhiều so với UAV một chiều. Khi số mục tiêu vượt quá số đạn và số kíp vận hành, phòng không tầm thấp thất bại dù từng phát bắn vẫn chính xác. Đây là lý do Replicator 2 chọn chống UAV làm trọng tâm [D4].
2. **Khối lượng có thể mất (attritable mass) đối đầu với máy quý.** Không quân Mỹ muốn CCA đủ rẻ để có số lượng, nhưng Kendall nói máy vẫn phải sống sót được trên chiến trường, không phải đồ disposable [D6]. Đó là một dải, không phải hai cực.
3. **Môi trường bị từ chối liên lạc và GNSS.** Show drone rơi hàng loạt khi mất GNSS hoặc nhiễu RF (Hồng Kông 2018, TP.HCM 30/4/2025; file 04). Swarm quân sự nếu chỉ phát lại quỹ đạo sẽ gãy theo cách đó. Thiết kế công khai vì thế đẩy tự trị về từng máy (L2) hoặc quy tắc cục bộ (hướng L3) khi mất C2.
4. **Một người không lái được hàng trăm máy.** Nghiên cứu giao diện người–bầy cho thấy tải chú ý tăng khi người phải nhảy giữa từng máy [D7][D8]. Các chương trình thực tế né bài toán này bằng cách đổi đơn vị điều khiển: người ra lệnh cho cả đội hoặc cho một máy cao cấp, không điều khiển từng thân máy.

### A.2 Ba lớp dễ bị gọi nhầm là "swarm"

| Lớp | Kiến trúc thực | Ví dụ công khai | Mức | Hệ quả cho người đọc tuyên bố |
|---|---|---|---|---|
| Loạt có kịch bản | Đường bay lập sẵn hoặc cập nhật thưa; các máy không thương lượng với nhau | Shahed/Geran; một phần UAV cỡ nhỏ đánh căn cứ | Dưới L1 đến L1 | "Hàng trăm chiếc" là sản lượng và nhịp phóng, không phải trí tuệ bầy |
| MUM-T / loyal wingman | Người (trên máy bay hoặc mặt đất) ra vài lệnh mức nhiệm vụ; máy tự bay đoạn còn lại | CCA, MQ-28, cặp M-346 và Kızılelma | L2 | Số máy trong đội thường là đơn vị đến vài chiếc, không phải hàng nghìn |
| Vi swarm phân tán | Mỗi máy nói chuyện với máy khác, không có trưởng nhóm, trên demo ngắn | Perdix 2016 | Gần L3 trong demo | Chưa thấy trang bị chiến đấu; thời gian bay và tải trọng rất nhỏ |

Ranh giới này là kết luận chính của cả thư mục nghiên cứu: file 04 (show drone là phát lại quỹ đạo), file 05 (nông nghiệp và chữa cháy ở L1–L2), và các chương trình bên dưới.

### A.3 Bảng chương trình tiêu biểu

| Tên | Tổ chức | Năm | Mục đích công khai | Kiến trúc | Mức độ đã kiểm được | Nguồn |
|---|---|---|---|---|---|---|
| **Perdix** | Strategic Capabilities Office, thân máy từ MIT Lincoln Lab | Sửa cho quân sự từ 2013; demo lớn 10/2016 | Vi drone trinh sát, thả từ máy bay chiến đấu | Roper: không lập trình đồng bộ từng chiếc; một "bộ não phân tán"; không trưởng nhóm; thích nghi khi mất máy (L3 trên demo) | 103 máy, 3 F/A-18, China Lake; công bố 9/1/2017. Sải cánh ~300 mm, nặng 290 g, tầm tốc ~70 mph, sức bền ~20 phút. BBC dẫn chuyên gia RUSI: dùng gần nhất cho giám sát | [D1][D2][ĐL] |
| **Replicator 1** | Bộ Quốc phòng Mỹ; Hicks công bố | 28/8/2023; hợp đồng đợt 1: 6/5/2024 | Sản xuất nhanh hệ tự hành giá rẻ để đối trọng Trung Quốc | Mua nhiều loại (tàu, UAV, cả gói chống UAV). Không phải một kiến trúc swarm duy nhất | Switchblade 600 được nêu tên; hợp đồng khác còn mật. Bài 30/9/2024 nói đang đúng hướng để đưa hệ thống vào mùa hè năm sau | [D3][D4][ĐL] |
| **CCA** (Collaborative Combat Aircraft) | Không quân Mỹ; Anduril YFQ-44; GA-ASI YFQ-42 | Công bố hướng đi 2022–2023; hợp đồng sản xuất Anduril 17/6/2026 | Máy bay cộng tác cho máy có người lái; "affordable mass" | Người giữ vai trò chỉ huy nhiệm vụ; gói tự trị trên máy (L2). Increment 1 nghiêng về cảm biến và mang thêm vũ khí | Kendall (3/2023): không đồng nghĩa máy dùng một lần. Ngân sách CCA FY2025–2029 được Wikipedia dẫn >8,9 tỷ USD (chưa mở báo cáo ngân sách gốc). Tuần 6/10/2026: một F-22 điều khiển YFQ-44 đang bay; 26/10/2026: hai FQ-44 cơ động ngoài tầm nhìn bằng tự trị trên máy, người mặt đất chỉ ra lệnh mức cao [theo Wikipedia, chưa mở nguồn gốc] | [D5][D6][D9] |
| **MQ-28 Ghost Bat** | Boeing; Không quân Australia | Bay thử từ 2021; bắn thật 8/12/2025 | Loyal wingman | Người trên E-7 ra lệnh; dữ liệu chia với F/A-18F. Trong lần bắn, người vận hành ra bốn lệnh lớn: cất cánh, tuần tra, vào chặn, cho phép bắn (L2) | Wikipedia dẫn The War Zone và thông cáo quốc phòng Australia: MQ-28 bắn AIM-120, dẫn đường giữa đường. Chưa mở hai trang gốc trong phiên này | [D9] |
| **CCA Thủy quân lục chiến** | USMC; Northrop Grumman và Kratos (XQ-58 Valkyrie) | Chọn tổ hợp 8–9/1/2026 | Đưa XQ-58 từ máy thí nghiệm thành loyal wingman | L2, đang phát triển | Breaking Defense 9/1/2026, dẫn qua Wikipedia | [D9] |
| **K-SWARM** | Leonardo (Ý) và Baykar (Thổ Nhĩ Kỳ) | Bay thử công bố 22/6/2026 | Máy có người lái chỉ huy UCAV | **Tên có chữ swarm; buổi bay mô tả là một M-346 và một Kızılelma:** cất cánh, vào đội hình, tách, nhập lại theo lệnh tổ lái (L2, N=1 UAV) | Thông cáo Baykar và The Aviationist, dẫn qua Wikipedia | [D9] |
| **S-70 Okhotnik** | Sukhoi, Nga | Bay kèm Su-57 từ 2019 | UCAV hộ tống | Dự kiến do phi công Su-57 kiểm soát (L2) | 10/2024: một S-70 mất kiểm soát bị Su-57 của Nga bắn hạ trên bầu trời Ukraine [theo Wikipedia] | [D9] |
| **Khái niệm swarm của PLA** | CASI (Không quân Mỹ) tổng hợp công khai | Báo cáo 2023 và 4/2025 | Học thuyết UAV swarm và MUM-T | Không đủ nguồn mở để gán L1/L2/L3 cho một hệ đã biên chế | CASI: áp dụng "không đồng đều, thậm chí chưa được kiểm chứng". FPRI 9/2026: CETC tuyên bố một người điều khiển 96 drone [CT] | File 04; [D10][D11] |
| **Năng lực công nghiệp show drone** | DAMODA, EHang, High Great và các hãng khác | 2018–2026 | Giải trí | Phát lại quỹ đạo, RTK, **không** phải swarm tự trị | Kỷ lục 33.615 (5/2026). Là chỉ báo sản xuất và phóng hàng loạt, không phải vũ khí | File 04 |

**Các chương trình hay được nhắc nhưng không mở lại được trang gốc trong phiên này** (giữ trong danh sách vì chúng là mốc công khai; số liệu chi tiết cần đối chiếu lại trước khi trích ra ngoài file này):

- **DARPA OFFSET** (OFFensive Swarm-Enabled Tactics), khoảng 2017–2021: mục tiêu công khai là chiến thuật bầy trên không và mặt đất trong đô thị, người chỉ huy cả bầy thay vì lái từng robot. Trang DARPA không phân giải DNS được khi viết file.
- **AFRL Golden Horde**: đạn cộng tác (collaborative weapons), thử bay khoảng 2020–2021. Điểm thường được AFRL nhấn mạnh trên báo chí là các quả đạn trao đổi dữ liệu trong một **tập mục tiêu người đã duyệt**, không tự chọn mục tiêu ngoài tập đó. Chưa mở lại được thông cáo AFRL.
- **DARPA Gremlins**: UAV phóng và thu hồi trên không từ C-130 (Dynetics). Là demo phóng–thu, số lượng nhỏ, không phải bầy lớn.
- **ONR LOCUST**: UAV giá rẻ phóng từ ống (họ Coyote). BBC, trong bài Perdix, dẫn hai tin 2015 và 2016 về drone "swarming" của Hải quân Mỹ [D1]. Chưa mở lại hai bài đó.
- **CARACaS** (xuồng không người lái của Hải quân Mỹ): CNN có bài 6/10/2014; trang chuyển hướng sang edition.cnn.com, chưa đọc lại toàn văn.

### A.4 Ukraine và Trung Đông: số lượng lớn chưa phải L3

Defense One (30/9/2024), khi giải thích vì sao Replicator 2 nhắm UAV nhỏ, mô tả Shahed-136 như UAV một chiều: chậm hơn tên lửa hành trình, rẻ hơn nhiều lần, tầm xa trên 600 dặm [D4]. Các đợt tập kích đêm mà báo chí đưa tin giai đoạn 2024–2025 là **nhiều máy theo lộ trình**, có chỉnh hướng ở một số đoạn, không phải đàn máy tự thương lượng mục tiêu. FPV trên mặt trận bộ binh vẫn là mô hình một phi công một máy, nhân lên bằng sản xuất và đào tạo.

Hệ quả cho thư mục này:

- Mối đe dọa đã có thật là **bão hòa + giá rẻ + lẫn nhiều loại trong cùng một đợt** (UAV nhỏ, UAV một chiều cỡ Shahed, đôi khi cả tên lửa).
- Mối đe dọa chưa được chứng minh bằng nguồn mở là một bầy L3 tự phân công, chịu nhiễu, và chọn mục tiêu ngoài một tập người đã giao.
- Gộp hai thứ này làm một sẽ ước lượng sai cả bên tấn công lẫn bên phòng thủ.

Vụ thường được gọi là "swarm" sớm ở Syria (căn cứ Hmeimim, tháng 1/2018, Nga thông báo chặn một nhóm UAV nhỏ) thuộc lớp loạt có phối hợp thời gian. Chưa mở lại thông cáo Bộ Quốc phòng Nga trong phiên này.

Trường hợp **STM Kargu-2** ở Libya nằm ở giữa kỹ thuật và luật, xem mục C.2.

### A.5 Vấn đề kỹ thuật đặc thù

Chỉ nêu tên vấn đề và hệ quả đã thấy trong nguồn mở. Không nêu tham số để làm một hệ thống hoạt động.

| Vấn đề | Hệ quả đã thấy | Nguồn |
|---|---|---|
| Liên lạc không tỷ lệ với số máy | Perdix công bố kiểu "mỗi máy nói với mọi máy" ở quy mô 103 và sức bền 20 phút, trong điều kiện thử [D1][D2]. Ở chiến trường bị nhiễu, kiểu nối đủ mọi cặp không giữ được. Các thiết kế L2 vì thế để người chỉ ra lệnh thưa, máy tự bay đoạn giữa (MQ-28: bốn lệnh lớn cho cả lần bắn) [D9] | [D1][D9] |
| Mất GNSS / RF | Show hàng nghìn drone rơi khi mất tín hiệu (file 04). UAV quân sự giá rẻ nếu không có dẫn đường dự phòng sẽ gãy cùng cách. Thêm quán tính, thị giác hoặc bản đồ địa hình thì hết "rẻ" | File 04 |
| Tải trọng và sức bền | Perdix 290 g, ~20 phút [D2]. Đủ để chứng minh hợp tác. Không đủ để mang hiệu ứng lớn. Đánh đổi "nhiều nhỏ / ít lớn" giống Seneca so với trực thăng trong file 05 | [D2]; file 05 |
| Người và bầy | Siêu phân tích 2017: giao diện nhiều UAV làm tăng nhu cầu chú ý vì người phải đổi tiêu điểm giữa từng máy [D7]. Khảo sát 2016: kênh người–bầy là nút thắt, không phải thuật toán cục bộ [D8] | [D7][D8] |
| Kiểm chứng hành vi nổi | L3 khó giải thích trước một tình huống mới. ICRC coi hệ "không hiểu, không dự đoán, không giải thích được hiệu ứng" là đối tượng cần cấm [L1]. Đó là lý do các chương trình đang mua (CCA, Golden Horde theo mô tả báo chí) giữ người ở biên: tập mục tiêu, lệnh bắn, vùng địa lý | [L1] |
| Mô phỏng sang thật | AlphaDogfight (DARPA, 20/8/2020) là không chiến mô phỏng, AI thắng người 5-0 [D9]. X-62 VISTA là F-16 có phi công an toàn, thử gói tự trị, không phải bầy. Không suy ra từ các thử này rằng swarm đã sẵn sàng tác chiến | [D9] |
| Bắn nhầm quân mình | File 05: một drone dân sự làm dừng không quân chữa cháy; PAMS là bài toán tách máy mình và máy người. Phòng không tầm thấp gặp đúng bài đó khi phe ta cũng bay UAV | File 05 |
| Mất kiểm soát một máy lớn | S-70 bị chính Su-57 bắn hạ (10/2024) là ca công khai về UAV hộ tống mất kiểm soát [D9] | [D9] |

Khảo sát học thuật thường được trích cho swarm trên không là Chung, Paranjape, Dames, Shen, Kumar, "A survey on aerial swarm robotics", IEEE Transactions on Robotics 34(4), 2018 [D12]. Bản PDF không mở được trong phiên này; chỉ dùng như la bàn tài liệu, không trích số liệu thí nghiệm từ trí nhớ.

### A.6 Việt Nam (những gì công khai)

- **Không tìm thấy** chương trình swarm của lực lượng vũ trang trong nguồn mở đã đọc (văn bản pháp luật dẫn ở file 05, báo chí show drone ở file 04).
- **Nền dân sự có thật, và là lưỡng dụng về người và linh kiện, không phải về vũ khí:** hàng nghìn drone nông nghiệp (file 05, số >6.000 cuối 2024 chưa có cơ quan thống kê gốc), phi công và thợ máy, phụ thuộc lớn vào DJI/XAG. Show 10.518 drone ở TP.HCM (4/2025) do nhà cung cấp nước ngoài thực hiện (file 04).
- **Pháp lý dân sự đã chạm tới "nhiều hơn một máy":** Nghị định 288/2025/NĐ-CP, hiệu lực 5/11/2025, yêu cầu người điều khiển từ hai phương tiện trở lên chứng minh hệ thống bảo đảm an toàn bay [file 05]. Đây là điều kiện khai thác dân sự, không phải giấy phép tác chiến.
- **Kiểm soát không phận sự kiện** (thu flycam dịp lễ lớn, file 04) là quản lý hành chính, chưa phải một hệ chống bầy.

---

## PHẦN B — CHỐNG BẦY

### B.1 Chống một máy và chống một loạt không cùng bài toán

Chống một UAV quan sát thì radar hoặc máy bay vô tuyến bắt tín hiệu điều khiển, rồi một kíp xử lý một mục tiêu. Chống loạt, theo đúng các ca Defense One dùng để biện minh Replicator 2, vỡ ở chỗ khác [D4]:

- **Hết đạn trước khi hết mục tiêu.** Coyote khoảng 125.000 USD so với Shahed dưới 50.000 USD trong cùng bài [D4]. Bắn tên lửa đắt vào mọi mục tiêu rẻ là thua về kho đạn dù thắng từng phát.
- **Nhiều lớp mục tiêu trong một đêm:** UAV bốn cánh quạt tầm ngắn, UAV một chiều tầm xa, và tên lửa không dùng chung một kiểu đánh chặn. Lục quân Mỹ nói công khai rằng cần nhiều lớp cảm biến và nhiều lớp vũ khí [D4].
- **Mảnh văng.** Cách rẻ của Ukraine (cảm biến rẻ và súng máy) bị Defense One ghi là drone tới quá gần, mảnh rơi vào lực lượng mình [D4].
- **Chế áp điện làm hại chính mình.** Cùng bài báo nêu tác chiến điện tử và lưới bắt là những hướng đã thử ở Ukraine, không nêu tham số. Hàm ý kiến trúc: chế áp trên khu mình đóng quân có thể cắt luôn điều khiển UAV phe ta và vô tuyến mặt đất.
- **Phân biệt mồi.** File 05: XPRIZE Wildfire chấm cả đám cháy giả. Với phòng không tầm thấp, mục tiêu giả và UAV trinh sát nhỏ làm cạn kíp và đạn trước khi cái đáng bắn tới.

Vì vậy "chống bầy" trong nguồn mở hiện nay chủ yếu là **chống bão hòa của nhiều UAV rẻ**, chưa phải chống một L3 đã được chứng minh ngoài thao trường.

### B.2 Bảng hệ thống và chương trình phòng thủ công khai

| Tên | Tổ chức | Năm | Việc nó làm, ở mức công khai | Giới hạn đã nêu | Nguồn |
|---|---|---|---|---|---|
| **Replicator 2** | Bộ Quốc phòng Mỹ; DIU thực hiện cùng mua sắm; các quân chủng sản xuất | Ghi nhớ 27/9/2024; xin tiền trong ngân sách FY2026; giao trong 24 tháng sau khi ngân sách được thông qua | Chống UAV nhỏ cho căn cứ và chỗ tập trung quân. Austin đã lập nhóm làm việc chống UAV từ tháng 3/2024. Lục quân và Thủy quân lục chiến vốn đã có đầu mối (Joint C-sUAS Office) | Không công bố một vũ khí duy nhất. Mục tiêu là gỡ vướng thẩm quyền, nhất là bắn/chế áp UAV trên lãnh thổ Mỹ | [D4][ĐL] |
| **Coyote** | RTX/Raytheon; Lục quân Mỹ khen trong lớp đánh chặn | Đưa vào danh sách ưu tiên chưa cấp kinh phí FY2024 | Đánh chặn UAV bằng một UAV/đạn tuần kích khác | ~125.000 USD/hệ trong danh sách đó; bài báo nói giá cần giảm mới theo kịp UAV kiểu Shahed | [D4][ĐL] |
| **Cảm biến rẻ + súng** | Lực lượng Ukraine, được Defense One mô tả | 2024 | Phát hiện sớm, bắn bằng súng máy | Drone tới gần; mảnh nguy hiểm cho quân mình | [D4][ĐL] |
| **Lattice (Anduril)** | Anduril | Dùng trong quốc phòng; thắng XPRIZE Wildfire 2026 ở bài dân sự | Hợp nhất cảm biến rồi giao việc cho máy thực thi. Ở cháy rừng: tháp hồng ngoại → UAV xác minh → máy thả chất chữa cháy | Chi tiết hiệu năng quân sự không công bố. Bằng chứng mở là bên dân sự dùng cùng phần mềm C2 | File 05 |
| **Lớp laser và vi sóng công suất cao** | Nhiều nước thử (Mỹ, Israel là các chương trình hay được báo chí nêu) | Thập niên 2020 | Một phát hoặc một xung hướng vào một vùng, nhằm hạ chi phí mỗi mục tiêu khi mục tiêu đến dày | Chưa mở thông cáo nghiệm thu 2025–2026 trong phiên này. Không đưa thông số | (chưa kiểm chứng phiên này) |

File 05, mục B.6, đã rút kiến trúc trúng với chống UAV: cảm biến cố định phát hiện → máy bay xác minh → hiệu ứng khác thực hiện. Cháy rừng và phòng không tầm thấp dùng chung chuỗi đó. Anduril thắng XPRIZE bằng Lattice là bằng chứng lưỡng dụng theo chiều quốc phòng sang dân sự; chiều ngược lại cũng đúng với cảm biến rẻ và kíp súng của Ukraine.

### B.3 Kiến trúc nhiều lớp (chỉ các lớp, không phải quy trình bắn)

Với một khu bảo vệ cố định, file 04 kết luận planner tập trung là hợp lý: bản đồ biết trước, liên lạc của phe phòng thủ còn, giống bài toán kho hơn là bài toán tiến công. Các lớp nguồn mở đang xoay quanh là:

1. **Phát hiện:** radar mục tiêu nhỏ và chậm, thu tín hiệu điều khiển, camera ảnh nhiệt, micro mạng (acoustic). Không lớp nào đủ một mình với UAV sát đất.
2. **Hợp nhất và nhận dạng:** một bức tranh trên không, gắn với quản lý drone dân sự quanh mục tiêu (bài học UTM ở file 04 và PAMS ở file 05). Nhận nhầm drone phe ta hoặc drone cấp cứu là lỗi hệ thống, không phải lỗi từng khẩu súng.
3. **Xử lý mềm:** tác chiến điện tử đối với đường điều khiển và dẫn đường vệ tinh, như một **lớp** đã được dùng công khai. Hiệu quả phụ thuộc việc mục tiêu có tự trị sau khi mất liên lạc hay không. Perdix-kiểu và UAV một chiều lập trình sẵn không chết theo cùng một cách.
4. **Xử lý cứng:** súng, tên lửa, drone đánh chặn, laser, vi sóng công suất cao. Chọn lớp theo giá mỗi mục tiêu và theo khoảng cách an toàn (mảnh văng).
5. **Độ sâu kho:** số phát bắn, số kíp, số drone đánh chặn nạp lại được trong một đêm. Đây là chỉ số tương đương "sortie generation" mà file 05 rút từ trạm nạp của XAG.

### B.4 Bài học cho một hệ chống UAV

1. **Đặt chỉ tiêu theo đêm bão hòa, không theo một mục tiêu đẹp.** Số mục tiêu, hỗn hợp loại, và giá đạn còn trong kho.
2. **Giữ tên lửa đắt cho mục tiêu mà lớp rẻ không xử lý được.** Con số Defense One (dưới 50.000 USD so với 125.000 USD) là minh họa chênh giá, không phải bảng giá mua sắm.
3. **Khu cố định được phép điều khiển tập trung** (file 04). Tiến công trong môi trường bị nhiễu thì không.
4. **Tách không phận phe ta trước khi trao quyền bắn tự động.** Một drone lạ đã làm mất một thủy phi cơ chữa cháy ở Palisades (file 05).
5. **Chấm cả báo động giả.** Decoy của XPRIZE áp dụng trực tiếp.
6. **Người vẫn là nút, dù đạn tự bay.** Coyote, drone đánh chặn, và kíp súng đều cần ai đó giao vùng và cho phép. Tỷ lệ người:máy ở file 05 (1:3 đến 1:5) là cùng họ vấn đề HMI.

---

## PHẦN C — PHÁP LÝ

### C.1 Luật nhân đạo vẫn đánh vào cuộc tấn công, không vào từng thuật toán

Các nguyên tắc phân biệt mục tiêu quân sự với thường dân, tương xứng, và thận trọng khi tấn công áp vào người quyết định cuộc tấn công. ICRC mô tả vũ khí tự động như sau: sau khi người kích hoạt, hệ tự khởi phát đòn đánh theo hồ sơ mục tiêu khái quát từ cảm biến. Người dùng **không chọn, thậm chí không biết** mục tiêu cụ thể, thời điểm, hoặc địa điểm lực tác động [L1].

Swarm làm vấn đề đó sắc hơn vũ khí tự động đơn: số mục tiêu và diện địa bàn có thể nở ra sau lúc người nhấn nút. Phần ICRC muốn giới hạn — thời lượng, phạm vi địa lý, quy mô — chính là các biến của một nhiệm vụ bầy.

### C.2 Khuyến nghị ICRC (12/5/2021) và vụ Kargu-2

ICRC khuyến nghị quy tắc ràng buộc mới, ba lớp [L1][ĐL]:

1. **Cấm** hệ tự động mà hiệu ứng không hiểu, không dự đoán và không giải thích được. Lý do họ nêu: hiệu ứng không phân biệt.
2. **Cấm** hệ được thiết kế hoặc dùng để nhằm vào con người. Lý do họ nêu: đạo đức và quy tắc bảo vệ thường dân cùng người đã ra khỏi vòng chiến.
3. **Với phần không bị cấm,** giới hạn loại mục tiêu (ví dụ chỉ vật vốn là mục tiêu quân sự), giới hạn thời lượng, địa bàn và quy mô, giới hạn tình huống (nơi không có thường dân), và yêu cầu tương tác người–máy để giám sát, can thiệp, tắt kịp lúc.

Vụ hay được đem ra làm ví dụ là **STM Kargu-2** trong báo cáo Nhóm chuyên gia Hội đồng Bảo an về Libya, **S/2021/229** (3/2021). Đoạn thường được trích nói các hệ vũ khí tự động gây chết được lập trình để tấn công mục tiêu mà không cần đường truyền giữa người vận hành và đạn, kiểu "bắn, quên, và tìm". Phiên này **không mở lại được PDF của Liên Hợp Quốc**. Cần đọc đúng đoạn 63 trước khi khẳng định có một vụ giết người hoàn toàn không có người trong vòng lặp. Các bên sau đó tranh luận: báo cáo mô tả một **khả năng** và một **nguồn tin**, không phải phán quyết. STM nói hệ có chế độ tự động và vẫn có thể để người trong vòng. Cách dùng đúng của vụ này trong thư mục nghiên cứu là: nó đã kéo swarm/đạn tuần kích vào tranh luận LAWS (lethal autonomous weapon systems), và nó cho thấy một câu chữ "tự động" trên báo cáo chưa bằng kiến trúc đã kiểm toán.

Đối chiếu với thang L1–L3: khuyến nghị (1) của ICRC đánh trúng L3 nhiều hơn L2. CCA và mô hình "tập mục tiêu do người duyệt" (cách báo chí mô tả Golden Horde) được thiết kế để còn giải thích được hiệu ứng. Đó là quan sát về kiến trúc, không phải kết luận rằng các hệ này đã hợp pháp trong mọi cách dùng.

### C.3 Chính sách Mỹ: DoDD 3000.09

Chỉ thị Bộ Quốc phòng Mỹ **3000.09**, ban hành lại ngày **25/1/2023**, là văn bản chính sách công khai về vũ khí tự động và bán tự động. PDF trên esd.whs.mil bị chặn khi viết file; nội dung dưới đây là phần chính sách đã được công bố rộng, cần đối chiếu lại bản PDF trước khi trích điều khoản:

- Không cấm vũ khí tự động.
- Hệ phải được thiết kế để người chỉ huy và người vận hành giữ mức phán đoán phù hợp đối với việc dùng vũ lực.
- Hệ tự chọn và tự đánh mục tiêu phải qua xét duyệt cấp cao trước khi phát triển và trước khi trang bị.
- Không có điều cấm nhằm vào người như khuyến nghị ICRC.

Khoảng cách giữa DoDD 3000.09 và lập trường ICRC là khoảng cách chính sách thật: Mỹ giữ người ở vị trí phán đoán và trách nhiệm; ICRC muốn cấm thêm hai lớp (không dự đoán được, và nhằm vào người).

Tuyên bố chính trị của Mỹ về sử dụng có trách nhiệm AI và tự chủ trong quân sự (2023, không ràng buộc) và tiến trình Nhóm chuyên gia chính phủ của Công ước một số vũ khí thông thường (CCW) về LAWS chưa tạo ra hiệp ước mới. Trang ICRC mở ngày 7/12/2026 vẫn giữ khuyến nghị 2021, và các tin cùng ngày là về một hội nghị nhân đạo ở Jordan, không phải về một hiệp ước swarm [L1].

### C.4 Kiểm soát xuất khẩu và trừng phạt

- UAV lớn từ lâu đã nằm trong các danh mục như MTCR và Wassenaar. Ngưỡng cụ thể đổi theo từng lần sửa danh mục; không trích số trong file này vì chưa mở văn bản năm 2026.
- Trung Quốc siết xuất khẩu một số UAV dân sự từ 2023, với các đợt bổ sung sau đó nhằm linh kiện. Cần đối chiếu từng thông cáo MOFCOM trước khi nêu ngày hiệu lực của từng đợt (chưa kiểm chứng phiên này).
- Trường hợp rõ trong thư mục: **Geoscan** (Nga), hãng làm show drone, bị Mỹ đưa vào danh sách trừng phạt từ 6/2024 [file 04]. Đó là lưỡng dụng bị xử lý bằng trừng phạt, không phải bằng một quy tắc swarm riêng.

### C.5 Việt Nam

- **Nghị định 288/2025/NĐ-CP** (dân sự): đăng ký phương tiện, độ tuổi, giấy phép theo kiểu bay, và nghĩa vụ chứng minh an toàn khi một người điều khiển từ hai phương tiện [file 05]. Một số mốc hiệu lực chi tiết trong file 05 vẫn ghi là chưa đối chiếu văn bản gốc.
- Khai thác của lực lượng vũ trang không đi qua giấy phép dân sự đó. File này không tìm thấy học thuyết công khai, quy tắc bắn UAV, hay tiêu chí giao cho máy được tự chọn mục tiêu.
- Khoảng trống thực tế, nếu làm thí điểm nhiều drone dân sự (nông nghiệp, chữa cháy, show): hồ sơ an toàn mà nghị định yêu cầu, và quy tắc ai được phép chế áp một drone lạ trên khu dân cư. File 05 và 04 chưa trả lời câu thứ hai; file này cũng không thấy văn bản công khai trả lời.

### C.6 Hệ quả thiết kế, ở mức luật và kiến trúc

1. **Quy mô, thời lượng và vùng địa lý nên là tham số của nhiệm vụ, có người đặt trước.** Đó vừa là khuyến nghị ICRC, vừa khớp cách CCA và (theo báo chí) Golden Horde đang được mô tả.
2. **L3 thuần — hành vi nổi, không giải thích được trước — là lớp khó biện hộ nhất** trước tiêu chí "hiểu, dự đoán, giải thích" của ICRC. Các chương trình đang chi tiền thật thì ở L1 (mua số lượng) và L2 (người chỉ huy đội).
3. **Trách nhiệm không biến mất khi máy chọn chiếc mục tiêu cuối.** Người duyệt tập mục tiêu, vùng, và điều kiện bắn vẫn là chỗ luật tìm đến. Thiết kế nhật ký (ai giao vùng, máy thấy gì, lúc nào được phép) là việc của hồ sơ an toàn, cùng họ với safety case mà Nghị định 288 đòi ở mức dân sự.

---

## Các điểm không chắc chắn / cần kiểm chứng thêm

1. **DoDD 3000.09:** trang PDF bị từ chối truy cập. Các ý "không cấm", "phán đoán phù hợp", "xét duyệt cấp cao" cần đọc lại đúng bản 25/1/2023 trước khi trích điều.
2. **S/2021/229:** không mở được. Mọi câu về Kargu-2 trong mục C.2 là mô tả tranh luận công khai, không phải trích dẫn đã đối chiếu từng chữ.
3. **OFFSET, Golden Horde, Gremlins, LOCUST, CARACaS:** giữ như mốc lịch sử vì chúng xuất hiện đều trong tài liệu mở nhiều năm; số lượng robot, ngày thí nghiệm cuối và nhà thầu thắng **không** được xác nhận lại trong phiên này. Không trích các con số đó ra slide khi chưa mở trang DARPA/AFRL/ONR.
4. **CCA năm 2026** (hợp đồng Anduril 17/6, tên Dark Merlin 23/2, F-22 điều khiển YFQ-44 tháng 10, hai FQ-44 ngày 26/10, MQ-28 bắn ngày 8/12/2025, USMC tháng 1/2026, K-SWARM 22/6/2026): lấy từ bài Wikipedia "Aerial manned-unmanned teaming" đã mở, bài này dẫn ra thông cáo và báo. Chưa mở từng trang gốc, trừ việc xác nhận bài Air & Space Forces Magazine về lịch CCA tồn tại (trang trả về đúng tiêu đề).
5. **Giá:** "dưới 50.000 USD" và "125.000 USD" là câu của Defense One trong một ngữ cảnh, không phải hợp đồng. Giá Shahed các năm sau dao động mạnh theo nơi sản xuất; không cập nhật được bảng 2025–2026.
6. **Laser / vi sóng:** chỉ nêu như một lớp. Không xác nhận hệ nào đã trực chiến thường xuyên tới tháng 12/2026.
7. **Việt Nam:** không có thêm văn bản quân sự công khai ngoài những gì file 04 và 05 đã ghi. Sự vắng mặt trong nguồn mở không chứng minh sự vắng mặt của chương trình.

---

## Danh sách nguồn

### Chương trình và kỹ thuật
- [D1] BBC – "US military tests swarm of mini-drones launched from jets" (10/1/2017) – https://www.bbc.com/news/technology-38569027 – *báo; có lời Roper và liên kết video Bộ Quốc phòng*
- [D2] Wikipedia – Perdix (drone), dẫn thông cáo Bộ Quốc phòng 9/1/2017 và fact sheet – https://en.wikipedia.org/wiki/Perdix_(drone) – thông cáo: https://www.war.gov/News/Releases/Release/Article/1044811/department-of-defense-announces-successful-micro-drone-demonstration/ – *bách khoa + thông cáo (trang defense.gov bị chặn; war.gov là đường dẫn Wikipedia ghi)*
- [D3] Wikipedia – Replicator (United States military), dẫn Politico 28/8/2023 và thông cáo 6/5/2024 – https://en.wikipedia.org/wiki/Replicator_(United_States_military) – thông cáo: https://www.war.gov/News/Releases/Release/Article/3765644/deputy-secretary-of-defense-hicks-announces-first-tranche-of-replicator-capabil/ – *bách khoa + đường dẫn thông cáo*
- [D4] Sam Skove, Defense One – "Replicator 2 effort aims to produce anti-drone defenses" (30/9/2024) – https://www.defenseone.com/defense-systems/2024/09/replicator-2-effort-aims-produce-anti-drone-defenses/399923/ – *báo; đã đọc. Dẫn ghi nhớ Austin 27/9/2024, Switchblade 600, Coyote, Shahed*
- [D5] John Tirpak, Air & Space Forces Magazine – "Collaborative Combat Aircraft Will Join the Air Force Before NGAD" (30/3/2023) – https://www.airandspaceforces.com/collaborative-combat-aircraft-ngad-timeline/ – *báo; phiên này chỉ xác nhận trang tồn tại và đúng tiêu đề*
- [D6] Wikipedia – Aerial manned-unmanned teaming, mục Mỹ, dẫn Breaking Defense 9/3/2023 về phát biểu Kendall ("affordable mass" không có nghĩa attritable) – https://en.wikipedia.org/wiki/Aerial_manned-unmanned_teaming – *bách khoa; đã đọc phần lịch sử chương trình*
- [D7] Hocraffer, A.; Nam, C. S. – "A meta-analysis of human-system interfaces in unmanned aerial vehicle (UAV) swarm management", Applied Ergonomics 58:66–80, 2017 – *bài báo; thư mục lấy từ trang Swarm robotics của Wikipedia đã mở*
- [D8] Kolling, A. et al. – "Human interaction with robot swarms: A survey", IEEE Transactions on Human-Machine Systems 46(1):9–26, 2016 – https://doi.org/10.1109/THMS.2015.2480801 – *bài báo*
- [D9] Cùng bài Wikipedia [D6], các đoạn Australia (MQ-28, 8/12/2025), USMC (1/2026), Leonardo–Baykar (22/6/2026), S-70 (10/2024), AlphaDogfight (20/8/2020), và các thử CCA tháng 10/2026. Trang dẫn ra: Anduril (https://www.anduril.com/news/anduril-wins-production-contract-for-u-s-air-force-cca-program), GA-ASI (https://www.ga-asi.com/ga-asi-announces-yfq-42a-dark-merlin), Breaking Defense (https://breakingdefense.com/2026/01/northrop-kratos-team-picked-for-marine-corps-drone-wingmen/), Baykar (https://baykartech.com/en/press/leonardo-and-baykar-set-major-milestone-for-advanced-creweduncrewed-capability-development-with-successful-first-k-swarm-live-trials/), The Aviationist (https://theaviationist.com/2026/06/22/leonardos-m-346-controls-baykars-kizilelma/) – *chưa mở từng trang gốc*
- [D10] CASI – "Survey of PRC Drone Swarm Inventions" (2023) và "PLA Concepts of UAV Swarms and Manned-Unmanned Teaming" (4/2025) – đường dẫn trong file 04. Trang 2025 bị chặn khi viết file 02 – *báo cáo Không quân Mỹ*
- [D11] FPRI – "China's Civil-Military Drone Fusion" (9/2026) – đường dẫn trong file 04 – *viện nghiên cứu*
- [D12] Chung, S.-J. et al. – IEEE Transactions on Robotics 34(4):837–855, 2018 – *khảo sát; chưa mở PDF*

### Pháp lý
- [L1] ICRC – "ICRC position on autonomous weapon systems" (Geneva, 12/5/2021) – https://www.icrc.org/en/document/icrc-position-autonomous-weapon-systems – *đã đọc trang. Khuyến nghị ba lớp*
- [L2] DoD Directive 3000.09, ban hành lại 25/1/2023 – https://www.esd.whs.mil/portals/54/documents/dd/issuances/dodd/300009p.pdf – *PDF bị chặn trong phiên này*

### Trong thư mục này
- File 04: logistics so với quân sự, show drone, GNSS, Geoscan, CASI, FPRI, container phóng hàng loạt.
- File 05: thang L1–L3, Nghị định 288/2025, Lattice ở XPRIZE, chuỗi cảm biến → xác minh → hiệu ứng, tỷ lệ người:máy.
