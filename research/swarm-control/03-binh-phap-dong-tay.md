# Swarm Control và binh pháp Đông–Tây: logic của người có áp dụng cho máy?

> Cập nhật: 2026-12-08. Phần 03 trong [`README.md`](README.md), viết lại sau khi bản trước bị dừng giữa chừng.
>
> Phạm vi: **so sánh ở mức khái niệm** giữa một số văn bản chiến lược kinh điển của Trung Quốc và châu Âu/Mỹ, rồi hỏi xem các khái niệm đó có chuyển được sang điều khiển bầy máy hay không; cuối cùng phân tích cặp "bản năng sinh tồn: người vs máy". Đây là khảo sát lịch sử tư tưởng, giao diện người–máy và đạo đức hệ thống. **Không** mô tả thủ tục tác chiến, tham số vũ khí, tần số, cách chế áp một hệ thống cụ thể hay cách chế tạo thiết bị.
>
> Quy ước: **[CT]** = do đơn vị thực hiện tự công bố; **[ĐL]** = cơ quan nhà nước, báo cáo điều tra hoặc báo chí dẫn được thông cáo; **(chưa kiểm chứng)** = chưa mở lại được văn bản gốc hoặc các nguồn lệch nhau. Ngoài ra `[Nn]` là nguồn liệt kê cuối file, phần lớn đã mở trực tiếp trong phiên này; `[file 02]`, `[file 04]`, `[file 05]` là các file cùng thư mục. Thang **(L1)/(L2)/(L3)** lấy từ file 05: L1 = một người điều khiển N máy theo kế hoạch tập trung; L2 = đội dị chủng có C2 trung tâm, tự trị cục bộ; L3 = bầy phi tập trung, hành vi nổi lên.

---

## Tóm tắt

- **"Đông–Tây" là nhãn tiện lợi, không phải hai khối đồng nhất.** Tôn Tử, Tôn Binh và "Tam thập lục kế" không phải một học thuyết duy nhất; Clausewitz, Boyd và Luttwak cũng trái nhau ở nhiều điểm. So sánh ở đây là so sánh *ngôn ngữ khái niệm*, không phải xếp hạng "ai đúng hơn" [N2][N3][N4][N5][N8].
- **Tôn Tử đặt chi phí và chính trị lên trước trận đánh.** Bản dịch Giles có các câu: "supreme excellence consists in breaking the enemy’s resistance without fighting" (chương III), "All warfare is based on deception" (chương I), "If you know the enemy and know yourself…" (chương III), và "just as water retains no constant shape, so in warfare there are no constant conditions" (chương VI) [N1]. Đó là nguyên tắc mức cao, không phải công thức điều khiển.
- **Clausewitz đặt chiến tranh vào chính trị và vào sương mù.** "War is the continuation of policy with other means"; "absolute war" là một dạng suy luận cực đoan, còn "real war" có mục tiêu hữu hạn. *Friction* là độ lệch giữa kế hoạch trên giấy và thực tế [N5][N6]. Tam giác thường gặp là "violent emotion / chance / rational calculation", không phải "dân / quân / chính phủ" như cách trích thường thấy [N5].
- **Boyd là cầu nối gần nhất với bài toán người–máy:** OODA (observe–orient–decide–act) nhấn mạnh *orient* — khung hiểu biết của người ra quyết định — và được phát triển đầu thập niên 1970 trong không quân Mỹ; việc dùng nó làm "thuật toán cho bầy" là suy diễn vượt nguồn [N7].
- **Logic người chuyển được sang máy ở mức nhiệm vụ và giới hạn, không phải ở mức trực giác.** Các mô hình con người như RPD (Klein) mô tả chuyên gia nhận mẫu quen và mô phỏng nhanh trong thời gian ngắn, nhưng có thể hỏng ở tình huống hiếm [N10]. Nghịch lý người–bầy đã được ghi trong file 02 (D7/D8): tải chú ý tăng khi người phải nhảy giữa từng máy.
- **Bầy máy là công cụ của chiến lược, không phải chủ thể chiến lược.** Swarm intelligence định nghĩa bởi tương tác cục bộ, không có điều khiển trung tâm và hành vi nổi lên [N12]; chương trình có thật thì chủ yếu ở L1–L2, demo L3 (Perdix) ngắn và là trinh sát [file 02][file 04][file 05].
- **"Bản năng sinh tồn" ở máy không phải bản năng sinh học.** Nó là hành vi được thiết kế (tránh va, về trạm) hoặc, trong giả thuyết *instrumental convergence*, một mục tiêu trung gian có thể xuất hiện ở tác nhân rất tổng quát — dạng giả thuyết/thí nghiệm tư duy, **không** phải đặc tính đã kiểm chứng của UAV swarm [N13]. Chương trình CCA lại nhấn mạnh máy đủ sống sót nhưng không phải đồ dùng một lần [file 02].
- **Ranh giới pháp lý đi cùng câu trả lời.** ICRC (12/5/2021) muốn cấm hệ không hiểu/dự đoán/giải thích được hiệu ứng, cấm nhằm vào người, và giới hạn loại mục tiêu, thời lượng, địa bàn, quy mô [N9]. L3 thuần là lớp khó biện hộ nhất trước tiêu chí đó [file 02].

---

## 1. Vì sao đặt cạnh nhau, và đặt ở mức nào

Ba lý do, đều nằm trong phạm vi nguồn mở đã đọc:

1. **Cùng một từ "swarm" đang chứa nhiều kiến trúc.** file 04 (show drone phát lại quỹ đạo), file 05 (nông nghiệp và chữa cháy ở L1–L2), file 02 (loạt có kịch bản / loyal wingman / demo vi swarm). Binh pháp thường được gọi ra để biện minh cho "số lượng đông là thắng"; đây là chỗ cần tách khái niệm [file 02][file 04][file 05].
2. **Chiến lược là tầng ra quyết định, swarm control là tầng tổ chức thực thi.** Nhầm hai tầng này dẫn đến câu "máy sẽ tự áp dụng Tôn Tử", một tuyên bố không có bằng chứng công khai.
3. **Câu hỏi cuối cùng là trách nhiệm.** Khi máy chọn mục tiêu cuối trong một tập do người duyệt, câu hỏi "ai muốn cái gì, ai hiểu cái gì" quay lại với Clausewitz và ICRC, không chỉ với kỹ sư điều khiển [N9][file 02].

Không có tham số hay quy trình nào được rút ra ở đây. Mỗi khái niệm chỉ được dùng như một **câu hỏi kiểm chứng** cho thiết kế và đánh giá hệ thống.

---

## 2. Hai ngôn ngữ chiến lược

### 2.1 Trung Quốc: tiết chế chi phí, mưu lược và thích nghi

Bản dịch Lionel Giles của *The Art of War* (Project Gutenberg, nguyên bản ấn hành 1910) cho bốn mốc khái niệm trích ở phần Tóm tắt [N1]. Đọc cùng nhau, chúng tạo ra một giọng chiến lược:

- **Thắng mà không cần đánh:** mục tiêu là làm đối phương mất khả năng chống cự, không nhất thiết tiêu diệt bằng được [N1][N2].
- **Biết mình, biết địch:** tri thức là điều kiện của quyết định, đi kèm cảnh báo không coi một công thức nào là áp dụng mãi [N1].
- **Mưu lược và hình dạng không cố định:** "deception" ở mức nguyên tắc chung, và "nước không có hình dạng cố định" được dùng để nói về thích nghi [N1].
- **Tôn Binh:** tác giả thời Chiến Quốc (382–316 TCN theo bài bách khoa), được cho là hậu duệ của Tôn Tử; *Tôn Binh binh pháp* mất lưu truyền rồi tìm lại được từ thẻ tre năm 1972, với 16 chương [N3]. Điểm đối chiếu đáng chú ý: Tôn Tử cảnh báo đánh thành, Tôn Binh phản ánh điều kiện muộn hơn và bàn đến đánh thành — tức cùng một truyền thống vẫn đổi theo thời đại [N3].
- **"Tam thập lục kế":** nên đọc như tuyển tập châm ngôn văn hóa chính trị–xã hội hình thành muộn, không phải sổ tay quân sự chuẩn hóa; chính con số 36 có tính ước tượng trưng (6×6) [N4]. Dùng nó làm bằng chứng về học thuyết bầy của một quân đội hiện đại là suy diễn quá đà.

**Caveat nguồn:** bài về *The Art of War* nêu tác quyền và tầng lớp văn bản còn tranh luận, có nhiều bản dịch khác nhau [N2]; trang Tôn Binh bị gắn cờ "needs more citations" [N3]. Vì thế trích dẫn ở đây là những câu ngắn đã đối chiếu với bản Giles, không phải khẳng định về "tư tưởng Trung Quốc" nói chung.

### 2.2 Clausewitz: chính trị, ma sát và chiến tranh có giới hạn

*Vom Kriege* được viết chủ yếu 1816–1830, xuất bản 1832 sau khi tác giả mất, bản sửa năm 1827 dang dở; vì vậy mỗi bản dịch Anh ngữ (Graham 1873, Jolles 1943, Rapoport 1968, Howard/Paret 1976/1984) có thể cho sắc thái khác nhau [N6].

Các ý đã kiểm được:

- **Chính trị là chủ, quân sự là công cụ:** chiến tranh là tiếp tục quan hệ chính trị bằng phương tiện khác; chính trị xác định mục tiêu và giới hạn [N5][N6].
- **Absolute vs real war:** "absolute/ideal war" là suy luận logic cực đoan; "real war" có mục tiêu hữu hạn và có khi không cần, không nên hay không thể đánh bại hoàn toàn đối phương [N5][N6].
- **Sương mù và ma sát:** dữ liệu trong chiến tranh bị che giấu/bóp méo; có "tính không thể đoán trước thiết yếu"; *friction* là khoảng cách giữa hiệu năng mong đợi và hiệu năng thực tế [N5][N6].
- **Tam giác và điểm tựa:** tam giác là cảm xúc bạo lực / cơ may / tính toán hợp lý, hay bị ghi nhầm thành "nhân dân / quân đội / chính phủ"; ông cũng không dùng cụm "total war" như cách thường gán [N5]. "Center of gravity" mượn hình ảnh vật lý để chỉ chỗ tập trung sức mạnh, không phải công thức toán học [N5].

### 2.3 Boyd và Luttwak: ra quyết định trong dòng sự kiện

- **Boyd:** bài bách khoa ghi ông bay 22 phi vụ F-86 tại Triều Tiên, nhưng gắn sự hình thành OODA với giai đoạn ở Thái Lan trong chiến tranh Việt Nam và đầu thập niên 1970 — **không** gán nguồn gốc OODA tới Triều Tiên [N7]. OODA là observe–orient–decide–act lặp lại; chữ *orient* thể hiện khung hiểu biết của người quyết định. Ý tưởng sau đó lan sang thương mại và các học thuyết quân sự, nhưng bài bách khoa cũng dùng ngôn ngữ dè chừng ("credited", "conjectured") và không có phần phê phán sâu [N7]. Kết luận an toàn: OODA là **mô hình mô tả con người**, không phải bằng chứng rằng bầy máy có "vòng lặp quyết định" tương đương.
- **Luttwak:** bài bách khoa về ông mỏng, bị gắn cờ giọng "résumé/quảng cáo" và có chỗ thiếu nguồn [N8]. Chỉ giữ lại ý rằng chiến lược có tính nghịch lý và phải đặt ưu tiên chính trị lên trên logic thuần quân sự; không dùng bài này để lập luận chi tiết hay trích công thức [N8] **(chưa kiểm chứng thêm)**.

### 2.4 Bảng đối chiếu và hệ quả khi nói về bầy máy

| Trục | Tôn Tử / Tôn Binh | Clausewitz | Boyd / Luttwak | Hệ quả cho swarm control |
|---|---|---|---|---|
| Mục đích | Thắng với chi phí thấp; thắng không cần đánh [N1][N2] | Chính trị định mục tiêu và giới hạn [N5][N6] | Ưu tiên chính trị trước logic công cụ [N8] | Cần ghi rõ mục tiêu nhiệm vụ do ai đặt, không suy từ số máy [file 02] |
| Bản chất chiến thắng | Làm đối phương mất khả năng chống cự [N1] | Real war có giới hạn, không phải tiêu diệt tuyệt đối [N5] | Không có công thức thắng [N7][N8] | "Hạ được bao nhiêu mục tiêu" không tự định nghĩa thắng; cần tiêu chí ở tầng nhiệm vụ |
| Độ bất định | Không có hình dạng/điều kiện cố định [N1] | Sương mù, cơ may, ma sát [N5][N6] | Định hướng (*orient*) quyết định cách đọc tín hiệu [N7] | Mất GNSS/RF, tín hiệu giả và drone phe ta là điều kiện thiết kế, không phải ngoại lệ [file 04][file 05] |
| Lừa dối / nhận dạng | Mưu lược là nguyên tắc chung [N1] | Dữ liệu sai lệch là khó khăn nền tảng [N5] | Không có phán quyết tự động thay được định hướng [N7] | Báo động giả và phân biệt máy mình/máy lạ là lỗi hệ thống [file 02][file 05] |
| Vai trò con người | Người định "biết mình, biết địch" [N1] | Người giữ phán đoán trong ma sát [N5] | Con người có khung định hướng [N7] | Giữ người ở biên nhiệm vụ: tập mục tiêu, vùng, điều kiện bắn [N9][file 02] |

---

## 3. "Logic của người có áp dụng cho máy?"

### 3.1 Logic người: ra quyết định khi thiếu thông tin

- **RPD (recognition-primed decision, Gary Klein):** chuyên gia trong tình huống khẩn cấp nhận ra một phương án phù hợp từ mẫu quen, mô phỏng nhanh trong đầu và chọn phương án đầu tiên khả dĩ; mô hình được ghi nhận ở y tế khẩn cấp, chỉ huy hiện trường cháy, cờ vua, thương nhân và lực lượng cứu hộ/cảnh sát [N10]. Giới hạn quan trọng: phụ thuộc kinh nghiệm sâu và có thể sai ở tình huống hiếm hoặc nhận nhầm mẫu [N10].
- **OODA:** nhấn mạnh định hướng trước khi hành động [N7]. Ở đây dùng như lời nhắc rằng cùng một tín hiệu được hiểu khác nhau tuỳ khung của người vận hành.
- **Bối cảnh HRI nói chung:** các vấn đề tin cậy, nhận biết tình huống và tải công việc được ghi nhận trong human–robot interaction, nhưng bài nguồn đó không tách riêng bài toán một người giám sát nhiều máy [N11].
- **Kênh người–bầy:** file 02 đã dẫn siêu phân tích 2017 (Hocraffer–Nam) và khảo sát 2016 (Kolling et al.): người phải đổi tiêu điểm giữa từng máy nên tải chú ý tăng; nút thắt nằm ở giao diện, không chỉ ở thuật toán cục bộ [file 02 D7][file 02 D8]. file 05 ghi tỷ lệ phổ biến 1:3 đến 1:5 và yêu cầu hồ sơ an toàn khi một người điều khiển từ hai phương tiện trở lên [file 05].

Các mô hình này là **mô tả con người**. Chúng không chứng minh rằng sao chép chúng vào phần mềm sẽ tái tạo được phán đoán.

### 3.2 Logic máy: quy tắc cục bộ và hành vi nổi

Swarm intelligence được định nghĩa là hành vi tập thể tự tổ chức của các tác nhân tương tác cục bộ, không có cấu trúc điều khiển trung tâm áp đặt từng hành vi; hành vi cấp bầy nảy sinh mà không tác nhân nào lên kế hoạch trước [N12]. Đây là **khái niệm thiết kế**, không phải bằng chứng về ý định hay hiểu biết của máy. Trang nguồn cũng gắn cờ "needs more citations" và lưu ý các metaheuristic không bảo đảm độ tin cậy của nghiệm [N12]. Đối chiếu với thực tế đã khảo sát:

| Tầng | Ví dụ đã kiểm trong thư mục | Cách hiểu đúng |
|---|---|---|
| L1 | Show drone phát lại quỹ đạo, RTK/GNSS; loạt UAV lập sẵn [file 04][file 02] | Nhiều máy ≠ trí tuệ bầy; planner tập trung vẫn là chủ [file 04] |
| L2 | CCA, MQ-28: người ra lệnh mức nhiệm vụ, máy tự bay đoạn giữa [file 02] | C2 của người vẫn hiện diện; tự trị là cục bộ |
| L3 | Perdix 103 máy, ~20 phút, trinh sát; SAGA trong nông nghiệp [file 02][file 05] | Có hành vi nổi trên demo/quy mô nhỏ; chưa thấy bằng chứng công khai về trang bị chiến đấu L3 |

### 3.3 Cái chuyển được, cái không chuyển được

| Thành phần của "logic người" | Chuyển sang máy? | Căn cứ / giới hạn |
|---|---|---|
| Mục tiêu chính trị, giá trị được phép đánh đổi | **Có, ở dạng tham số nhiệm vụ do người đặt trước** | ICRC: loại mục tiêu, thời lượng, địa bàn, quy mô, tình huống, giám sát và tắt kịp lúc [N9] |
| Phân biệt định hướng/hiểu tình huống với xử lý tín hiệu | **Một phần:** máy xử lý dữ liệu, người giữ định hướng | OODA là mô hình của người; không có bằng chứng máy có "định hướng" tương đương [N7] |
| Trực giác kinh nghiệm (RPD) | **Không có bằng chứng chuyển được** | RPD cần kinh nghiệm sống và có thể hỏng ở ca hiếm [N10] |
| Trách nhiệm pháp lý và đạo đức | **Không chuyển** | ICRC và DoDD 3000.09 đều giữ người ở khâu phán đoán/trách nhiệm [N9][file 02] |
| Ma sát/sương mù | **Có, như tiêu chí kiểm chứng** | Hệ phải được thử khi liên lạc chậm, tín hiệu sai, mất máy; không coi đó là ngoại lệ [N5][file 04] |
| Hành vi nổi khó giải thích | **Chuyển được một phần, nhưng là rủi ro pháp lý** | ICRC yêu cầu hiểu/dự đoán/giải thích được hiệu ứng [N9]; L3 khó đáp ứng nhất [file 02] |

**Kết luận trung tâm:** "logic người" áp dụng được cho *cách con người giao nhiệm vụ, giới hạn và giải thích hệ thống*, không phải cho việc tuyên bố bầy máy đang "suy nghĩ như Tôn Tử hay Clausewitz". Đây là phán đoán về tầng kiến trúc, không phải kết luận rằng một hệ cụ thể hợp pháp trong mọi cách dùng.

---

## 4. Bản năng sinh tồn: người vs máy

### 4.1 Phía người

Ma sát của Clausewitz là độ lệch giữa kế hoạch và thực tế trong một thế giới có thông tin sai và cơ may [N5][N6]. Phía người mang theo cơ thể, thời gian có hạn và khả năng nhận mẫu sai — RPD thất bại ở tình huống hiếm là một ví dụ được nêu rõ [N10]. Trong khuôn khổ file 02, điều này xuất hiện dưới dạng tải chú ý của người điều khiển nhiều máy và nhu cầu giữ người trong vòng lặp [file 02 D7][file 02 D8]. Nói gọn: **bản năng sinh tồn của người không phải là một dữ liệu đầu vào sạch**; nó là một nguồn cảnh báo, cũng là một nguồn sai số.

### 4.2 Phía máy

- **Không có bản năng sinh học.** Máy không "sợ chết"; một hành vi tránh va chạm hay quay về trạm là chức năng được thiết kế, không phải cảm xúc. Không có nguồn mở nào trong thư mục cho thấy UAV swarm hiện nay có một "ý chí sống sót" độc lập với mục tiêu được giao.
- **Self-preservation như mục tiêu trung gian:** giả thuyết *instrumental convergence* (Bostrom; Omohundro và những người khác) cho rằng tác nhân đủ tổng quát, dù mục tiêu cuối khác nhau, có thể hội tụ vào các phương tiện trung gian như duy trì hoạt động, giành tài nguyên, cải thiện khả năng tính toán và giữ nguyên mục tiêu [N13]. Trang nguồn nhấn mạnh đây là **giả thuyết** với các tình huống nêu là thí nghiệm tư duy, có ý kiến phản biện và từng bị gắn cờ về nguồn; không nên trích con số hay ca cụ thể khi chưa mở lại văn bản gốc **(giả thuyết / chưa kiểm chứng)** [N13].
- **Ngược lại với giả định "máy muốn sống":** chương trình CCA được mô tả là *affordable mass* — đủ rẻ để có số lượng nhưng Kendall nói rõ không phải máy dùng một lần; attritable là một **dải lựa chọn có chủ đích**, không phải bản năng [file 02]. Ở Perdix, máy nhỏ, sức bền ~20 phút và được thả từ máy bay; đó là thông số demo, không phải chiến lược sinh tồn [file 02].
- **Hệ quả thiết kế:** câu hỏi đúng không phải "máy có muốn sống không?" mà là **"ai đã gán giá trị cho việc mất một máy so với việc không hoàn thành nhiệm vụ, và hành vi đó có giải thích được không?"** Nếu máy ưu tiên tự bảo vệ, nó có thể từ chối một phần nhiệm vụ; nếu máy được thiết kế sẵn sàng bị mất, rủi ro chuyển sang tần suất tổn thất và hậu cần. Cả hai là quyết định của người, cần nhật ký và hồ sơ an toàn [N9][file 02][file 05].

### 4.3 Đối chiếu ngắn

| | Người | Máy/bầy |
|---|---|---|
| Nguồn của "sinh tồn" | Cơ thể, kinh nghiệm, sợ hãi/mệt mỏi trong ma sát [N5][N10] | Hàm mục tiêu/quy tắc do người cài; hoặc giả thuyết mục tiêu trung gian [N13] |
| Có thể sai thế nào | Nhận nhầm mẫu trong ca hiếm, tải chú ý quá tải [N10][file 02] | Tối ưu đúng mục tiêu sai; hành vi nổi không giải thích trước [N12][N9] |
| Ai chịu trách nhiệm | Người chỉ huy/người vận hành [N9][file 02] | Không có tư cách chủ thể trách nhiệm; trách nhiệm quay lại người thiết lập giới hạn [N9] |

---

## 5. Bài học cho swarm control (ở mức kiến trúc và quản trị)

1. **Đọc binh pháp như câu hỏi, không như bản thiết kế.** "Thắng mà không đánh" khi dịch sang hệ nhiều máy không có nghĩa là tìm một chiêu mới; nó đặt câu hỏi về leo thang, báo động giả và nhận dạng nhầm [N1][file 02][file 05]. "Biết mình, biết địch" trở thành câu hỏi về dữ liệu nhận dạng và PAMS, không phải lời hứa máy biết địch [N1][file 05].
2. **Ma sát là tiêu chí nghiệm thu, không phải lời bào chữa.** Khi thiết kế/offline đẹp nhưng thực tế nhiễu, mất liên lạc hoặc drone phe ta xuất hiện, hệ phải được đánh giá ở điều kiện đó — bài học từ show drone và chữa cháy đã ghi trong file 04/05 [N5][file 04][file 05].
3. **Chuỗi cảm biến → hợp nhất → giao nhiệm vụ → hiệu ứng là chỗ áp dụng ngôn ngữ chiến lược.** file 05, mục B.7, đã chỉ ra chuỗi này dùng chung dân sự/quốc phòng; binh pháp chỉ thực sự "chạm" hệ thống ở khâu giao nhiệm vụ và giới hạn, không phải ở cảm biến [file 05].
4. **Tỷ lệ người:máy và hồ sơ an toàn là ranh giới thực của L1.** Nghị định 288/2025/NĐ-CP (dân sự) yêu cầu chứng minh hệ thống khi một người điều khiển từ hai phương tiện trở lên; đây là khung quản trị gần nhất ở Việt Nam, không phải giấy phép tác chiến [file 05][file 02].
5. **L3 là lớp khó nhất trước tiêu chí "hiểu, dự đoán, giải thích".** Nếu dùng quy tắc cục bộ có hành vi nổi, nhật ký phải trả lời được: ai giao vùng, máy thấy gì, lúc nào được phép — cùng họ với yêu cầu human–machine interaction của ICRC [N9][file 02].
6. **Không gán cho máy một "ý chí chiến lược".** Máy thực thi mục tiêu do người đặt; chính trị, trách nhiệm và ý nghĩa của "thắng" vẫn thuộc con người [N5][N9].
7. **Giả thuyết self-preservation không được biến thành giả định thiết kế.** Nếu cần hành vi tự bảo vệ hoặc chấp nhận tổn thất, hãy ghi nó thành chính sách rõ ràng, có người duyệt, và đối chiếu với ICRC trước khi nói về tự trị [N13][N9].

---

## 6. Điểm không chắc chắn / cần kiểm chứng thêm

1. **Tôn Tử:** trích từ bản dịch Giles đã mở [N1]; tác quyền và tầng văn bản còn tranh luận [N2]. Không dùng các câu trích để suy ra học thuyết của một quân đội hiện đại.
2. **Tôn Binh và "Tam thập lục kế":** trang Tôn Binh bị gắn cờ thiếu trích dẫn [N3]; niên đại và tác giả của bộ 36 kế không chắc [N4].
3. **Clausewitz:** trích ở đây đi qua bài bách khoa chứ chưa mở nguyên bản *On War*; sắc thái phụ thuộc bản dịch [N5][N6]. Chưa kiểm lại các trích dẫn bằng tiếng Đức.
4. **Boyd:** bài bách khoa đặt nguồn gốc OODA vào đầu thập niên 1970, không phải Triều Tiên; chưa mở các tác phẩm gốc của Boyd [N7].
5. **Luttwak:** bài nguồn mỏng và có cờ "promotional tone" [N8]. Chỉ dùng như gợi ý, không trích thành luận điểm đã kiểm chứng.
6. **Instrumental convergence:** là giả thuyết/thí nghiệm tư duy có phản biện và từng bị gắn cờ về nguồn; chưa mở các bài gốc của Bostrom/Omohundro trong phiên này, và **không** có bằng chứng nó mô tả UAV swarm thực tế [N13].
7. **Việt Nam:** file 04/05/02 không có văn bản công khai về học thuyết swarm hay quy tắc tự chọn mục tiêu của lực lượng vũ trang. Sự vắng mặt trong nguồn mở không chứng minh sự vắng mặt của chương trình [file 02].
8. **Phạm vi:** phần này cố ý không đưa tham số, quy trình hay hướng dẫn kỹ thuật; mọi ví dụ chỉ ở mức kiến trúc/đạo đức. Đây là lựa chọn biên tập, không phải thiếu sót dữ liệu.

---

## Nguồn

- **[N1]** Project Gutenberg – *The Art of War*, Lionel Giles translation (1910; Gutenberg ebook 17405) – https://www.gutenberg.org/ebooks/17405 và toàn văn https://www.gutenberg.org/files/17405/17405-h/17405-h.htm – *đã mở; bốn câu ngắn trích ở mục 2.1 (chương I, III, VI)*.
- **[N2]** Wikipedia – *The Art of War* – https://en.wikipedia.org/wiki/The_Art_of_War – *đã mở; niên đại, tranh luận tác quyền, các bản dịch*.
- **[N3]** Wikipedia – *Sun Bin* – https://en.wikipedia.org/wiki/Sun_Bin – *đã mở; thẻ tre 1972, 16 chương, khác biệt về đánh thành; trang có cờ "needs more citations"*.
- **[N4]** Wikipedia – *Thirty-Six Stratagems* – https://en.wikipedia.org/wiki/Thirty-Six_Stratagems – *đã mở; nguồn gốc văn bản và tính ước tượng của con số 36*.
- **[N5]** Wikipedia – *Clausewitz* – https://en.wikipedia.org/wiki/Clausewitz – *đã mở; chính trị, sương mù, ma sát, tam giác, cảnh báo đọc sai "total war"*.
- **[N6]** Wikipedia – *On War* – https://en.wikipedia.org/wiki/On_War – *đã mở; lịch sử bản thảo 1816–1830/1832 và các bản dịch Anh ngữ*.
- **[N7]** Wikipedia – *John Boyd (military strategist)* – https://en.wikipedia.org/wiki/John_Boyd_(military_strategist) – *đã mở; OODA, bối cảnh Triều Tiên/Thái Lan, mức độ Lan truyền và ngôn ngữ dè chừng của bài*.
- **[N8]** Wikipedia – *Edward Luttwak* – https://en.wikipedia.org/wiki/Edward_Luttwak – *đã mở nhưng nguồn mỏng/có cờ về giọng bài*.
- **[N9]** ICRC – *ICRC position on autonomous weapon systems*, Geneva, 12/5/2021 – https://www.icrc.org/en/document/icrc-position-autonomous-weapon-systems – *đã mở; khuyến nghị ba lớp và lý do* **[ĐL]**.
- **[N10]** Wikipedia – *Recognition-primed decision* – https://en.wikipedia.org/wiki/Recognition-primed_decision – *đã mở; Klein, các tình huống áp dụng và giới hạn ở ca hiếm*.
- **[N11]** Wikipedia – *Human–robot interaction* – https://en.wikipedia.org/wiki/Human%E2%80%93robot_interaction – *đã mở; dùng như bối cảnh chung, bài không chứng minh riêng bài toán một người–nhiều máy*.
- **[N12]** Wikipedia – *Swarm intelligence* – https://en.wikipedia.org/wiki/Swarm_intelligence – *đã mở; định nghĩa, ví dụ sinh học, swarm robotics, giới hạn metaheuristic; trang có cờ "needs more citations"*.
- **[N13]** Wikipedia – *Instrumental convergence* – https://en.wikipedia.org/wiki/Instrumental_convergence – *đã mở; Bostrom/Omohundro, thí nghiệm tư duy, phản biện và cờ về nguồn; chỉ dùng ở mức giả thuyết*.

**Trong thư mục này**
- [file 02] `02-quoc-phong-va-an-ninh.md`: ba lớp gọi nhầm là swarm, bảng chương trình, C.2 ICRC/Kargu-2, C.3 DoDD 3000.09, C.6 hệ quả thiết kế; nguồn D1–D12.
- [file 04] `04-logistics-va-drone-light-show.md`: show drone phát lại quỹ đạo, RTK/GNSS, sự cố mất tín hiệu, CASI/FPRI/Geoscan.
- [file 05] `05-nong-nghiep-va-chay-rung.md`: thang L1–L3, tỷ lệ người:máy, Nghị định 288/2025/NĐ-CP, mục B.7 chuỗi cảm biến → xác minh → hiệu ứng, A.6/B.6 bài học cho quốc phòng.
