# Swarm Control trong dân sự (4): Logistics & kho vận và Drone Light Show

> Cập nhật: 2026-12-07. Phạm vi: (A) robot/drone đội hình lớn trong logistics, kho vận, giao hàng, cảng; (B) drone light show.
> Quy ước: **[CT]** = số liệu do công ty tự công bố; **[ĐL]** = có nguồn độc lập (cơ quan điều tra, Guinness, báo chí kiểm chứng, bài báo khoa học); **(chưa kiểm chứng)** = chưa tìm được nguồn đáng tin hoặc các nguồn mâu thuẫn nhau.

---

## Tóm tắt

- **Logistics là nơi có "swarm" robot mặt đất lớn nhất thế giới, nhưng được điều khiển gần như hoàn toàn tập trung.** Amazon công bố robot thứ 1 triệu vào 30/6/2025, chạy trên hơn 300 cơ sở [CT]. Robot di chuyển trên lưới có hạ tầng định vị, và một planner trung tâm làm traffic management.
- **Kiva Systems** (Amazon mua giá ~775 triệu USD vào 19/3/2012, đổi tên thành Amazon Robotics năm 2015) là hệ thống robot tự hành quy mô lớn thương mại đầu tiên. Bài AI Magazine 2008 của Kiva cho biết một kho lớn cần từ 500 xe trở lên và năng suất lấy hàng tăng ít nhất 2 lần.
- **DeepFleet (2025)** là "foundation model" cho đội robot, được huấn luyện trên dữ liệu di chuyển của hàng trăm nghìn robot. Amazon tuyên bố DeepFleet giảm 10% thời gian di chuyển; con số này **[CT], chưa có kiểm chứng độc lập**.
- **Sửa một thông tin hay bị nhầm:** vụ cháy kho Ocado **Andover (2/2019)** do lỗi điện ở bộ sạc/pin. Vụ cháy do **3 bot va chạm** là ở **Erith (7/2021)**, ảnh hưởng dưới 1% diện tích lưới.
- **Học thuật:** bài toán lõi là **MAPF/lifelong MAPF**, gồm các thuật toán CBS, ECBS, PIBT, RHCR và LaCAM. Cuộc thi **League of Robot Runners** do Amazon Robotics tài trợ (từ 2023) đưa quy mô thử nghiệm lên khoảng 10.000 agent với mật độ tới 97,7%.
- **Drone giao hàng** (Zipline vượt 2 triệu đơn vào 1/2026, Wing với Walmart, Manna, Meituan) vẫn là các đội bay độc lập. Mỗi chuyến bay được người giám sát từ trung tâm, và các nhà khai thác dùng chung không phận thông qua **UTM**. Ở FAA, Dallas–Fort Worth năm 2024 là lần đầu tiên nhiều nhà khai thác BVLOS được bay chung một vùng trời.
- **Drone light show không phải swarm tự trị.** Mỗi drone phát lại quỹ đạo đã tính sẵn, định vị bằng RTK GNSS và đồng bộ theo đồng hồ GNSS. Các drone không liên lạc với nhau (theo tài liệu Skybrush).
- **Kỷ lục số drone tăng khoảng 27 lần trong 8 năm:** 1.218 (Intel, 2018) → 10.518 (TP.HCM, 4/2025) → 15.947 (Lưu Dương, 10/2025) → 22.580 (EHang, Hợp Phì, 2/2026, một máy tính) → **33.615** (Đô Giang Yển, 5/2026, Guinness ghi là "distributed control"). Guinness có nhiều hạng mục khác nhau, nên không được so sánh lẫn các hạng mục.
- **Sự cố cho thấy điểm yếu mang tính hệ thống:** gió (Melbourne 2023, theo báo cáo ATSB), cấu hình sai tâm show và geofence (Orlando 2024, theo NTSB), nhiễu GNSS/RF (Hồng Kông 2018; TP.HCM 30/4/2025 theo Sở VH-TT).
- **Liên hệ quân sự:** chưa tìm thấy bằng chứng công khai rằng các hãng show drone Trung Quốc cung cấp cho PLA. Các think-tank (CASI, FPRI) và TWZ coi đây là công nghệ lưỡng dụng. Trường hợp rõ nhất là **Geoscan** (Nga), hãng làm show drone bị Mỹ trừng phạt từ 6/2024.
- **Bài học chính cho drone defense:** (1) planner tập trung chỉ mở rộng được khi có hạ tầng định vị và liên lạc tin cậy; (2) swarm kiểu show rất dễ tổn thương trước GNSS denial và gió, đây là cơ hội cho phía phòng thủ; (3) năng lực phóng và điều khiển hàng chục nghìn drone từ container hoặc một máy tính đã có thật, nên phải đưa vào threat model.

---

## PHẦN A — LOGISTICS & KHO VẬN

### A1. Lý do ra đời

Thương mại điện tử làm số lượng đơn hàng tăng mạnh. Mỗi đơn lại nhỏ, nhiều mặt hàng, cần giao nhanh, trong khi lao động kho thiếu và nhu cầu dao động lớn theo mùa (peak season). Mô hình **goods-to-person** của Kiva đảo ngược quy trình cũ: thay vì công nhân đi tới kệ, robot nâng cả kệ mang tới công nhân. Theo các nhà sáng lập Kiva, cách này tăng năng suất "ít nhất 2 lần" và một kho lớn cần từ 500 robot trở lên ([AI Magazine 2008](https://ojs.aaai.org/index.php/aimagazine/article/view/2082)). Từ đó xuất hiện bài toán điều phối hàng trăm đến hàng nghìn agent trong không gian hẹp, chạy liên tục 24/7. Về bản chất, đây chính là MAPF cộng với task assignment.

Mô hình kinh doanh bắt nguồn từ đó: thay chi phí lao động biến đổi bằng capex robot, tăng mật độ lưu trữ, và mở rộng theo mùa bằng cách thêm robot thay vì thuê thêm người. Theo NYT (10/2025, dẫn tài liệu nội bộ), Amazon dự tính tự động hóa giúp tránh tuyển khoảng 600.000 người tới năm 2033. Amazon phản bác rằng tài liệu này chưa đầy đủ ([Entrepreneur](https://www.entrepreneur.com/business-news/amazon-aims-to-replace-600000-workers-with-robots/498636)).

### A2. Bảng sáng kiến/dự án

| Tên | Tổ chức | Năm | Mục đích | Technical | Business | Mức độ & quy mô | Nguồn |
|---|---|---|---|---|---|---|---|
| Kiva → Amazon Robotics | Kiva Systems (2003); Amazon mua 2012 | 2003/2012/2015 | Goods-to-person | Robot nâng kệ trên lưới mã fiducial, điều phối tập trung | Amazon mua ~775 tr USD (19/3/2012), sau đó ngừng bán cho bên ngoài | Thương mại; kho lớn ≥500 xe (2008) | [IEEE Spectrum](https://spectrum.ieee.org/amazon-acquires-kiva-systems-for-775-million), [Wikipedia](https://en.wikipedia.org/wiki/Amazon_Robotics), [AI Mag](https://ojs.aaai.org/index.php/aimagazine/article/view/2082) |
| Amazon 1 triệu robot + DeepFleet | Amazon Robotics | 6–7/2025 | Điều phối đội robot không đồng nhất (Proteus, Hercules, Pegasus…) | Foundation model dự báo chuyển động đa agent, phục vụ dự báo tắc nghẽn và định tuyến thích ứng; 4 kiến trúc (robot-centric, robot-floor, image-floor, graph-floor) | Tuyên bố giảm 10% thời gian di chuyển [CT]; WSJ: ~75% đơn giao có robot hỗ trợ | Triển khai thương mại; 1 triệu robot, >300 cơ sở [CT] | [About Amazon](https://www.aboutamazon.com/news/operations/amazon-million-robots-ai-foundation-model), [TechCrunch](https://techcrunch.com/2025/07/01/amazon-deploys-its-one-millionth-robot-releases-generative-ai-model), [arXiv 2508.08574](https://arxiv.org/abs/2508.08574) |
| Ocado Smart Platform ("Hive") | Ocado Group (UK) | ~2014– | Kho tạp hóa online mật độ cao | Bot chạy trên đỉnh lưới 3D. Ocado cho biết hệ "air traffic control" giao tiếp với mỗi bot 10 lần/giây. Bot đi rất sát nhau, tốc độ ~4 m/s (số liệu báo chí) | Bán nền tảng cho các nhà bán lẻ (Kroger…); nhận £200 tr từ AutoStore khi dàn xếp tranh chấp bằng sáng chế (7/2023) | Thương mại; tổng đội >17.000 bot (chưa kiểm chứng) | [Ocado tech](https://www.ocadogroup.com/osp/our-technology), [Ocado settlement](https://ocadogroup.com/media/news/autostore-and-ocado-settle-all-patent-litigation) |
| AutoStore | AutoStore (Na Uy) | 1996–; IPO 2021 | Cube storage + robot trên lưới | Robot lấy thùng xếp chồng trong khối lưới | Bán qua các nhà tích hợp (Swisslog, Kardex…) | 5/2025: >300 hệ thống ở Bắc Mỹ với >21.000 robot; >1.100 hệ thống ở EMEA với 34.301 robot [CT] | [Supply Chain Dive](https://www.supplychaindive.com/press-release/20250519-autostore-crosses-300-install-mark-in-north-america-names-mike-dickson-as/), [AutoStore EMEA](https://autostoresystem.com/news/autostore-enters-new-growth-phase-in-emea-after-1-100-installs) |
| Symbotic | Symbotic (Mỹ) | FY2025 | Tự động hóa kho phân phối pallet/case | Bot tự hành trong cấu trúc kho riêng, phần mềm điều phối tập trung | Doanh thu FY2025 2.247 tr USD (+26%), lỗ ròng 91 tr; mua mảng ASR của Walmart; phụ thuộc lớn vào Walmart | Thương mại; 48 hệ thống đang vận hành (cuối FY2025) [ĐL: báo cáo SEC] | [Symbotic IR](https://ir.symbotic.com/news-releases/news-release-details/symbotic-reports-fourth-quarter-and-fiscal-year-2025-results) |
| Geek+ | Geekplus (Bắc Kinh) | IPO HK 7/2025 | AMR goods-to-person, sorting | Fleet AMR nhiều loại | Doanh thu 2024 RMB 2,4 tỷ; 9% thị phần AMR fulfillment toàn cầu (CIC, trong prospectus) | ~46.000 robot đã giao tới >40 nước tính đến giữa 2024 [CT] | [KrASIA](https://kr-asia.com/geek-goes-public-in-hong-kong-with-a-global-robotics-agenda), [TMTPost](https://www.tmtpost.com/baidu/7620843.html) |
| Locus Robotics | Locus (Mỹ) | 2014– | AMR cộng tác với người lấy hàng (cobot) | LocusONE điều phối AMR và người | Mô hình RaaS | 6 tỷ lượt pick (10/2025), 200–300 pick/giây [CT] | [Business Wire](https://www.businesswire.com/news/home/20251022369047/en) |
| Exotec Skypod | Exotec (Pháp) | 2015– | AS/RS robot leo kệ | Robot vừa chạy sàn vừa leo kệ cao | Bán cho bán lẻ (Decathlon…) | >200 site (10/2025); >10.000 robot [CT] | [SC247](https://www.supplychain247.com/article/exotec_presents_one_million_containers_daily_across_the_globe), [Automation.com](https://www.automation.com/article/exotec-celebrates-10-years-innovation-driving-new-era-warehouse-technology) |
| Hai Robotics (HaiPick Climb) | Hai Robotics (TQ) | 2025 | ACR lấy thùng, leo kệ | Robot leo kệ | Một dự án châu Âu dự kiến >1.500 robot | >10.000 robot **đã ký hợp đồng**, chưa phải đã lắp [CT] | [A3/Automate](https://www.automate.org/robotics/industry-insights/the-most-important-number-in-hai-robotics-1-500-robot-deal-is-two) |
| Swisslog | Swisslog (thuộc KUKA) | — | Nhà tích hợp AutoStore và AMR | Tích hợp WMS/WCS | Ví dụ: Medline, khách hàng AutoStore lớn nhất với ~1.800–1.900 robot | Thương mại | [Swisslog](https://www.swisslog.com/da-dk/om-swisslog/newsroom/news/2025/05/autostore-medline-milestone) |
| Zipline | Zipline (Mỹ) | 2016 (Rwanda)– | Giao hàng bằng drone (y tế → bán lẻ) | Bay tự động BVLOS; Platform 2 thả hàng bằng dây | 2 triệu đơn (1/2026), 125 triệu dặm; gọi vốn 600 tr USD với định giá 7,6 tỷ | Thương mại, đa quốc gia [CT] | [DroneLife](https://dronelife.com/2026/01/21/zipline-surpasses-2-million-deliveries-with-expansion-to-houston-and-phoenix/), [TT News](https://www.ttnews.com/articles/drone-delivery-zipline-76b) |
| Wing | Alphabet | 2019–; Walmart 2023– | Giao hàng drone ngoại ô | Bay tự động, phi công giám sát tại trung tâm; tham gia UTM phân tán (thử nghiệm 2019) | Walmart: >150.000 đơn drone (mọi đối tác, 6/2025); thêm 150 cửa hàng (1/2026), mục tiêu 270 địa điểm vào 2027 | Thương mại | [Walmart](https://corporate.walmart.com/news/2025/06/05/walmart-takes-flight-with-drone-delivery-expansion-to-5-new-cities-redefining-fast-flexible-retail), [TechCrunch](https://techcrunch.com/2026/01/11/wing-to-expand-drone-delivery-to-another-150-walmart-stores/), [Wing UTM](https://wing.com/news/wing-demonstrates-decentralized-drone) |
| FAA DFW shared airspace | FAA, Wing, Zipline (Manna có tham gia bay thử) | 7/2024 | Nhiều nhà khai thác BVLOS bay chung không phận | Bên thứ ba (UTM) lo tách cách drone-drone dưới 400 ft | Mở đường cho mật độ cao | Lần đầu tại Mỹ [ĐL] | [DroneLife](https://dronelife.com/2024/07/31/faa-grants-historic-bvlos-approval-for-multiple-operators-in-dfw-area/) |
| Amazon Prime Air (MK30) | Amazon | 2013–; MK30 2024 | Giao hàng ≤60 phút | Phát hiện và tránh vật cản | Tạm dừng 1/2025 để cập nhật phần mềm cảm biến độ cao; 2 vụ rơi khi bay thử ở Pendleton (trong đó có 1 vụ va chạm giữa 2 drone do lỗi phi công); mục tiêu ~500 thành phố vào cuối 2026 [CT] | Thương mại quy mô nhỏ | [NBC](https://www.nbcdfw.com/news/business/money-report/amazon-resumes-drone-deliveries-after-two-month-pause/), [FreightWaves](https://www.freightwaves.com/news/amazon-drone-delivery-expansion-targets-500-cities-by-years-end) |
| Manna | Manna (Ireland) | 2019– | Giao đồ ăn/bán lẻ bằng drone ở ngoại ô | Hub cố định, bay tầm ngắn | Gọi vốn 30 tr USD (3/2025), 50 tr USD (4/2026) | >250.000 đơn tại châu Âu [CT] | [Irish Times 2025](https://www.irishtimes.com/business/2025/03/26/manna-raises-30m-in-funding-to-further-grow-drone-delivery-service), [Irish Times 2026](https://www.irishtimes.com/business/2026/04/01/manna-to-create-400-jobs-as-it-announces-50m-funding-round/) |
| Meituan (Keeta Drone) | Meituan (TQ) | 2017– | Giao đồ ăn đô thị dày đặc | Tuyến cố định, trạm cất/hạ cánh | Giấy phép toàn quốc (4/2025); mở rộng sang Hồng Kông, Dubai | >450.000 đơn/53 tuyến (cuối 2024); >900.000 đơn/70 tuyến (cuối 2025, AFP) | [China Daily](https://www.chinadaily.com.cn/a/202504/22/WS6807752fa3104d9fd3820e14.html), [AFPBB](https://www.afpbb.com/articles/-/3636970) |
| Yangshan giai đoạn IV | SIPG (Thượng Hải) | 2017– | Cảng container tự động | Hệ điều phối 29 cẩu bờ, 121 cẩu RMG, 155 AGV | Tuyên bố hiệu suất cao hơn ~30% | Thương mại; được mô tả là cảng tự động lớn nhất thế giới [nguồn chính phủ TQ] | [Shanghai gov](https://english.shanghai.gov.cn/en-Latest-WhatsNew/20260814/f4427a05be154fc4957a5f62d67d6f2e.html) |
| Rotterdam Maasvlakte II | APM Terminals, ECT (Euromax) | 2015– | Cảng tự động | Lift-AGV chạy pin, trạm đổi pin tự động | Đặt thêm 71 AGV (10/2024); Konecranes bàn giao AGV thứ 1.000 (9/2026) | MVII >140 lift-AGV; ECT đặt 42 AGV Li-ion (2025) | [APM](https://www.apmterminals.com/en/news/news-releases/2017/news/automation-and-safety-performance), [Forkliftaction](https://www.forkliftaction.com/news/newsdisplay.aspx?nwid=31440) |
| ENSEMBLE (truck platooning) | EU H2020, nhiều hãng xe tải | 2017–3/2022 | Platooning xe tải đa thương hiệu | Platooning Support Function (PSF) thử trên 7 xe tải | Kết quả: PSF **không** cải thiện rõ tiêu hao nhiên liệu; PAF chưa phù hợp luật | Thử nghiệm lớn [ĐL: CORDIS] | [CORDIS](https://cordis.europa.eu/project/id/769115/results) |

### A3. Nghiên cứu học thuật: MAPF và lifelong MAPF

| Công trình | Tác giả / tổ chức | Năm | Đóng góp | Quy mô | Nguồn |
|---|---|---|---|---|---|
| Kiva coordination | Wurman, D'Andrea, Mountz (Kiva) | 2007/2008 | Mô tả kiến trúc điều phối tập trung hàng trăm xe | ≥500 xe/kho | [AI Magazine](https://ojs.aaai.org/index.php/aimagazine/article/view/2082) |
| CBS (Conflict-Based Search) | Sharon, Stern, Felner, Sturtevant | AAAI 2012; AIJ 2015 | Tìm kiếm 2 tầng: cây xung đột ở tầng trên, A* cho từng agent ở tầng dưới; tối ưu | Hàng chục đến hàng trăm agent | [PDF (U. Alberta)](https://webdocs.cs.ualberta.ca/~nathanst/papers/sharon12cbs.pdf) |
| ECBS | Barer et al. | SoCS 2014 | Biến thể bounded-suboptimal của CBS | — | (chưa kèm URL kiểm chứng) |
| PIBT | Okumura et al. | IJCAI 2019 | Thừa kế ưu tiên kèm backtracking cho MAPF lặp, chạy real-time | Quy mô lớn, real-time | [arXiv 1901.11282](https://arxiv.org/abs/1901.11282) |
| Benchmark MAPF | Stern et al. | SoCS 2019 | Thống nhất định nghĩa, biến thể, bộ benchmark lưới (movingai) | — | [arXiv 1906.08291](https://arxiv.org/abs/1906.08291) |
| RHCR (lifelong MAPF trong kho) | Jiaoyang Li, …, Sven Koenig (USC) cùng **Amazon Robotics** | AAAI 2021 | Rolling-horizon: chỉ giải xung đột trong cửa sổ thời gian | 1.000 agent (38,9% số ô trống) | [AAAI](https://ojs.aaai.org/index.php/AAAI/article/view/17344) |
| LaCAM | Okumura | AAAI 2023 | Tìm kiếm 2 tầng với lazy constraints; đầy đủ (complete), rất nhanh | Quy mô lớn | [arXiv 2211.13432](https://arxiv.org/abs/2211.13432) |
| League of Robot Runners 2023 | Monash, USC, MIT, Rutgers; **Amazon Robotics tài trợ** | 2023 | Cuộc thi lifelong MAPF; 3 hạng mục | Quỹ giải 10.000 USD | [ICAPS 2024 paper](https://shchan13.github.io/publications/ChanICAPS24) |
| Giải pháp vô địch LoRR 2023 | He Jiang, Yulun Zhang, Rishi Veerapaneni, Jiaoyang Li (CMU) | 2024 | Hướng rule-based/anytime, song song hóa, giảm tắc nghẽn | ~10.000 agent, mật độ tới 97,7% | [arXiv 2404.16162](https://arxiv.org/abs/2404.16162) |
| LoRR 2024 | UC Irvine (Koenig), MIT, Monash, Rutgers, USC | 11/2024–2/2025 | Thêm task scheduling và hạng mục kết hợp | 1.513 bài nộp từ 50 đội; đội HSE (Nga) được báo cáo vô địch (chưa kiểm chứng trên trang chính thức) | [UCI](https://ics.uci.edu/2024/10/23/register-now-for-the-league-of-robot-runners-competition/), [www1.ru](https://www1.ru/en/news/2025/03/23/rossiiskie-ucenye-oderzali-pobedu-na-mezdunarodnom-konkurse-po-robototexnike.html) |
| DeepFleet | Agaskar et al. (Amazon) | 2025 | Pretraining bằng dự báo chuyển động đa agent | Dữ liệu từ hàng trăm nghìn robot | [arXiv 2508.08574](https://arxiv.org/abs/2508.08574) |

Ghi chú: Sven Koenig hiện là Chancellor's Professor tại UC Irvine, trước đó ở USC. Jiaoyang Li ở CMU Robotics Institute. Cả hai thuộc nhóm hợp tác chặt với Amazon Robotics.

### A4. Vấn đề chung và vấn đề đặc thù

**Vấn đề chung của swarm (áp dụng cho logistics):**
1. **Deadlock/livelock** ở mật độ cao, nhất là ở hành lang hẹp và khu vực trạm pick. PIBT, LaCAM và RHCR ra đời một phần để xử lý chuyện này ở thời gian thực.
2. **Throughput và tắc nghẽn:** mục tiêu là tối đa số tác vụ mỗi giờ chứ không phải đường đi ngắn nhất. Vì vậy DeepFleet hướng tới dự báo tắc nghẽn.
3. **Mở rộng quy mô:** từ hàng trăm robot (Kiva 2008) lên khoảng 10.000 agent trong benchmark (2024). Thời gian tính cho mỗi bước bị giới hạn chỉ vài giây.
4. **Lifelong task assignment:** đơn hàng đến liên tục, nên phải gán việc và lập đường đi đồng thời.
5. **Heterogeneity:** Amazon vận hành nhiều loại robot khác nhau. Cảng phối hợp cẩu, AGV và xe ngoài.

**Vấn đề đặc thù của logistics:**
- **An toàn với người (cobot):** Locus làm việc trực tiếp cùng nhân viên. Ocado/AutoStore tách người khỏi lưới.
- **Lỗi lan truyền về vật lý:** pin lithium cháy trên lưới dày đặc. Vụ Andover (2/2019) do lỗi điện ở bộ sạc pin, và báo cáo Sở cứu hỏa Hampshire gọi vụ cháy là "chưa từng có ở Anh" ([Euronews](https://www.euronews.com/2019/04/29/ocado-says-andover-fire-caused-by-electrical-fault)). Vụ Erith (7/2021) do 3 bot va chạm, khoảng 100 lính cứu hỏa xử lý trong 14 giờ, ảnh hưởng dưới 1% lưới nhờ các biện pháp ngăn cháy bổ sung sau năm 2019 ([Ocado statement](https://www.ocadogroup.com/newsroom/news/statement-regarding-incident-at-erith-customer-fulfilment-centre), [Euronews](https://www.euronews.com/next/2021/07/19/ocado-warehouse-fire-caused-by-robot-collision-delays-online-food-orders)).
- **Tích hợp WMS/WCS**, phụ thuộc vào nhà tích hợp, và rủi ro khóa chặt vào một nhà cung cấp (vendor lock-in). Tranh chấp bằng sáng chế Ocado–AutoStore kéo dài 2020–2023.
- **ROI và peak season:** Locus dùng mô hình RaaS. Symbotic phụ thuộc vào một khách hàng lớn là Walmart.
- **Không phận cho drone giao hàng:** cần UTM, BVLOS và quy định về tỷ lệ phi công/drone. Luật FAA §107.35 mặc định một người chỉ điều khiển một drone, trừ khi có waiver. Sunflower Labs được waiver cho 1 phi công điều khiển 6 drone ([Manufacturing.net](https://www.manufacturing.net/aerospace/news/22966087/startup-granted-faa-waiver-allowing-one-pilot-to-fly-up-to-six-drones-at-once)). Percepto được báo cáo có waiver tới 30 drone/1 phi công (chưa kiểm chứng nguồn gốc).

**Khác biệt so với swarm quân sự:**

| Khía cạnh | Logistics | Quân sự |
|---|---|---|
| Môi trường | Có cấu trúc (lưới, mã fiducial, bản đồ biết trước) | Không cấu trúc, thay đổi liên tục |
| Định vị và liên lạc | Hạ tầng sẵn có (Wi-Fi, 4G/5G, RTK), không bị phá | Bị gây nhiễu hoặc từ chối GNSS/RF |
| Kiến trúc điều khiển | Planner tập trung là khả thi và tối ưu | Cần phân tán, chịu được mất liên lạc |
| Đối phương | Không có | Có, chủ động tấn công swarm |
| Mục tiêu tối ưu | Throughput, chi phí, an toàn lao động | Hiệu quả nhiệm vụ, khả năng sống sót, tiêu hao chấp nhận được |
| Chấp nhận mất agent | Gần như bằng 0 | Chấp nhận tổn thất lớn (attritable) |

### A5. Bài học cho quốc phòng / drone defense

1. **Nắm vững các thuật toán MAPF và lifelong MAPF** (PIBT, LaCAM, RHCR) để giải quyết xung đột giữa các interceptor và drone quân mình gần khu vực bảo vệ. Khu vực phòng thủ cố định có tính chất giống "kho": cấu trúc đã biết, có hạ tầng, nên planner tập trung là khả thi ở tầng chiến thuật.
2. **Kiến trúc lai:** dùng planner tập trung khi liên lạc tốt, và có quy tắc cục bộ dự phòng (kiểu PIBT) khi mất liên lạc.
3. **Học từ dữ liệu đội bay (DeepFleet):** thu telemetry từ huấn luyện và diễn tập để xây mô hình dự báo, phục vụ dự báo nghẽn và tái phân nhiệm vụ.
4. **Áp dụng UTM cho phòng không tầm thấp:** mô hình chia sẻ ý định bay và tách cách ở DFW là tiền lệ để tích hợp nhận dạng bạn–thù với quản lý drone dân sự quanh mục tiêu cần bảo vệ.
5. **Cô lập lỗi vật lý:** vụ Ocado cho thấy ở mật độ cao, một lỗi pin hoặc va chạm có thể làm tê liệt cả hệ thống. Kho chứa và sạc swarm phòng thủ cần được phân khoang và chống cháy lan.
6. **Tổ chức cuộc thi kiểu LoRR:** đây là cách rẻ để huy động thuật toán từ giới học thuật (trong 1 mùa thi có 1.513 bài nộp).
7. **Tỷ lệ người/máy:** ngay cả Wing và Zipline vẫn để người giám sát. Muốn tăng tỷ lệ drone trên mỗi người vận hành thì phải có cảnh báo chủ động và tự động hóa ngoại lệ.

---

## PHẦN B — DRONE LIGHT SHOW

### B1. Lý do ra đời

Drone light show xuất hiện từ khoảng 2012–2015, với Ars Electronica Futurelab và sau đó là Intel. Mục đích là tạo ra loại hình giải trí thay pháo hoa: không khói, không tiếng nổ, ít nguy cơ cháy rừng, tái sử dụng được, và vẽ được logo hoặc hình động. Sau đó ngành này mở rộng sang quảng cáo (thương hiệu, QR code trên trời) và các sự kiện nhà nước.

### B2. Doanh nghiệp và dự án chính

| Tên | Tổ chức | Năm | Mục đích | Technical | Business | Mức độ & quy mô | Nguồn |
|---|---|---|---|---|---|---|---|
| Intel Shooting Star | Intel (Mỹ) | 2015–2022 | Chứng minh năng lực, marketing | Drone nhẹ (xốp/nhựa), một máy tính và một nhóm vận hành điều khiển toàn đội | Super Bowl LI 2017 (~300 drone, **ghi hình trước**); PyeongChang 2018 1.218 drone (đoạn kỷ lục cũng ghi hình trước); bán mảng này cho Nova Sky Stories năm 2022 | Kỷ lục 100 → 500 (2015–2016) → 1.218 | [Intel PR](https://www.intc.com/news-events/press-releases/detail/172/intel-drone-light-show-breaks-guinness-world-records-title), [The Drive](https://www.thedrive.com/watch-this/18424/watch-intels-shooting-star-mini-drones-at-the-2018-olympics), [The Register](https://www.theregister.com/2022/07/05/elon_musks_brother_buys_intels), [Wikipedia](https://en.wikipedia.org/wiki/Shooting_Star_(drone)) |
| EHang Egret | EHang (Quảng Châu) | 2017– | Show nhà nước, thương mại | 1.374 drone ở Tây An 2018 (bị lệch đồng bộ, hãng nghi do nhiễu); 22.580 drone ở Hợp Phì 2026 | Hãng mẹ chủ yếu làm eVTOL | Kỷ lục "single computer, outdoors" | [EHang](https://www.ehang.com/news/365.html), [SCMP](https://www.scmp.com/print/tech/enterprises/article/2144393/chinese-start-broke-world-drone-display-record-aerial-bots-werent), [Guinness](https://www.guinnessworldrecords.com/world-records/657119-most-multirotor-drones-airborne-simultaneously-from-a-single-computer-outdoors) |
| DAMODA | Shenzhen DAMODA (2016) | 2016– | Cung cấp phần cứng và phần mềm show | RTK + AI, sai số được nêu là 1–2 cm [CT]; container "drone-in-a-box" chứa 648 drone mỗi cấu hình (9/2025) | Cung cấp cho phần lớn show ở Việt Nam (VietNamNet); hợp tác với Sky Elements tại Mỹ | 10.197 (2024), 11.787 (6/2025) | [VietNamNet](https://vietnamnet.vn/cong-ty-nao-dung-sau-man-trinh-dien-10-500-drone-tai-tphcm-2397060.html), [TWZ](https://www.twz.com/air/chinas-new-drone-light-show-in-a-box-massive-swarm-launcher-speaks-to-evolving-threats) |
| High Great | Shenzhen High Great | — | Show quy mô lớn, drone bắn pháo hoa | 15.947 drone, "single computer" | Đồng thời lập kỷ lục 7.496 pháo hoa bắn từ UAV | Kỷ lục 10/2025 | [Shenzhen gov](https://www.sz.gov.cn/en_szgov/news/infocus/LowAltitudeEconomy/LowAltitudeEconomyinFocus/content/post_12515300.html) |
| Yufengzhe & đối tác | Yufengzhe Technology (Tô Châu), Wind's Shore (Nghi Tân), Chengdu Century Chengmei | 5/2026 | Kỷ lục quy mô | Guinness mô tả là "distributed control of 33,615 drones in a single swarm", có nhắc thuật toán SLAM (chi tiết kỹ thuật chưa kiểm chứng) | — | 33.615 drone | [Guinness](https://www.guinnessworldrecords.com/world-records/373319-most%c2%a0unmanned-aerial%c2%a0vehicles%c2%a0uavs-airborne%c2%a0simultaneously%c2%a05-kg-or-less), [CGTN](https://news.cgtn.com/news/2026-05-25/World-s-largest-drone-cluster-lights-up-Sichuan-sky-with-33-615-units-1Nrli2Ruj2o/share_amp.html) |
| Sky Elements | Sky Elements (Texas) | — | Show thương mại ở Mỹ | Dùng drone và công nghệ Damoda trong show 2026 | Show quảng cáo (QR code cho series Halo tại SXSW 3/2022, 400 drone) | 9/2026: 71.207 drone trong một tuần; 10.183 drone tạo hình rồng; show 11.000 drone | [Guinness](https://www.guinnessworldrecords.com/news/commercial/2026/10/texan-night-sky-lit-up-with-over-70000-drones-during-record-breaking-aerial-performance), [Sky Elements](https://skyelementsdrones.com/case-study/sxsw-halo-drone-show-202/) |
| UVify | UVify (Mỹ/Hàn) | — | Drone show IFO | Hợp tác với SPH Engineering | Bán drone show | 5.293 drone, Songdo (Hàn Quốc), 5/2024 | [DroneLife](https://dronelife.com/2024/05/06/uvify-sets-guinness-world-record-for-simultaneous-uav-flight/) |
| Verge Aero | Verge Aero (Mỹ) | — | Nền tảng show trọn gói | Drone X7; được FAA waiver cho 1 phi công điều khiển nhiều drone | Bán đội drone kèm phần mềm | Thương mại | [FAA Medium](https://medium.com/faa/hollywood-shines-a-spotlight-on-drone-shows-4057c7dc77f6), [Verge X7](https://www.verge.aero/x7) |
| Skybrush | CollMot Robotics (Hungary) | open source từ 4/2022 | Phần mềm show mã nguồn mở | Plugin Blender (Studio), Live, Server; giấy phép GPLv3 | Có bản community miễn phí, bản thương mại có hỗ trợ | Dùng rộng rãi với ArduPilot/PX4 | [Skybrush](https://skybrush.io), [GitHub](https://github.com/skybrush-io/studio-blender) |
| Geoscan | Geoscan (St. Petersburg, Nga) | 2020 (kỷ lục) | Show, bản đồ hóa, UAV nhà nước | 2.198 drone (9/2020, kỷ lục ghi nhận chưa rõ là Guinness hay Sách kỷ lục Nga) | **Bị Mỹ trừng phạt (SDN) 6/2024** | Thương mại; có dấu hiệu lưỡng dụng | [OpenSanctions](https://www.opensanctions.org/entities/NK-92vmaAyRvSFGWdDrJgVfAs), [www1.ru](https://www1.ru/en/news/2024/06/13/kmz-geoscan-roboavia-bespilotnye-sistemy-kakie-kompanii-popali-pod-sankcii-ssa.html) |

Chưa tìm được nguồn đáng tin về Pixis và Drone Show Software (Latvia) (chưa kiểm chứng).

### B3. Kỷ lục số lượng drone (chú ý hạng mục Guinness)

| Thời điểm | Số drone | Đơn vị / địa điểm | Hạng mục | Nguồn |
|---|---|---|---|---|
| 2015 → 11/2016 | 100 → 500 | Intel, Đức | Most UAVs airborne simultaneously | [Intel PR](https://www.intc.com/news-events/press-releases/detail/172/intel-drone-light-show-breaks-guinness-world-records-title) |
| 2/2018 | 1.218 | Intel, PyeongChang | như trên (đoạn phát sóng là ghi hình trước) | [The Drive](https://www.thedrive.com/watch-this/18424/watch-intels-shooting-star-mini-drones-at-the-2018-olympics) |
| 4/2018 | 1.374 | EHang, Tây An | như trên (có lỗi đội hình) | [Guinness](https://www.guinnessworldrecords.com/news/commercial/2018/5/video-dazzling-display-over-chinese-city-as-more-than-1-300-drones-take-to-the-s-524413) |
| 9/2020 | 3.051 | DAMODA, Chu Hải | như trên | [Guinness](https://www.google.com.au/amp/s/www.guinnessworldrecords.com/amp/news/commercial/2020/10/3051-drones-create-spectacular-record-breaking-light-show-in-china) |
| 5/2024 | 5.293 | UVify, Songdo | Most UAVs airborne simultaneously | [DroneLife](https://dronelife.com/2024/05/06/uvify-sets-guinness-world-record-for-simultaneous-uav-flight/) |
| 9/2024 | 10.197 | DAMODA, Thâm Quyến | (tháng 9 hay 10 tùy nguồn) | [DAMODA](https://en.dmduav.com/news/72.html) |
| 28/4/2025 | 10.518 (Guinness ghi 10.500) | TP.HCM; Guinness ghi tên Prowtech; DAMODA cung cấp | Most remote-controlled multirotors airborne simultaneously (công nhận từ **buổi tổng duyệt**) | [Guinness](https://www.guinnessworldrecords.com/news/commercial/2025/5/vietnam-marks-50th-reunification-day-by-lighting-sky-with-record-dispay-of-10500-drones), [Yahoo](https://tech.yahoo.com/cameras/articles/guinness-certifies-vietnam-drone-light-201516467.html) |
| 16/6/2025 | 11.787 | DAMODA, Trùng Khánh | Largest aerial image | [China Daily](https://www.chinadaily.com.cn/a/202506/18/WS68527e44a310a04af22c70fc.html) |
| 17/10/2025 | 15.947 (một số nguồn ghi 15.974) | Lưu Dương (Hồ Nam), công nghệ High Great | Most UAVs airborne simultaneously by a single computer | [Shenzhen gov](https://www.sz.gov.cn/en_szgov/news/infocus/LowAltitudeEconomy/LowAltitudeEconomyinFocus/content/post_12515300.html), [invidis](https://invidis.com/sixteen-nine/2025/10/24/china-sets-world-record-with-15974-drone-sky-show-in-liuyang/) |
| 3/2/2026 | 22.580 | EHang Egret, Hợp Phì | Single computer (outdoors) | [Guinness](https://www.guinnessworldrecords.com/world-records/657119-most-multirotor-drones-airborne-simultaneously-from-a-single-computer-outdoors) |
| 20/5/2026 | **33.615** (image: 33.605) | Yufengzhe và đối tác, Đô Giang Yển (Tứ Xuyên) | Most remote-controlled multirotors airborne simultaneously; largest aerial image; LED mesh | [Guinness](https://www.guinnessworldrecords.com/world-records/373319-most%c2%a0unmanned-aerial%c2%a0vehicles%c2%a0uavs-airborne%c2%a0simultaneously%c2%a05-kg-or-less), [Notebookcheck](https://www.notebookcheck.net/China-sets-three-world-records-with-33-615-drone-light-show.1311250.0.html) |
| 27–30/9/2026 | 71.207/tuần; 10.183 drone tạo hình rồng | Sky Elements + Damoda America, Texas | Most drones launched in a week; mythical creature | [Guinness](https://www.guinnessworldrecords.com/news/commercial/2026/10/texan-night-sky-lit-up-with-over-70000-drones-during-record-breaking-aerial-performance) |

Chuỗi số đề bài đưa ra "10.197 → 11.787 → 15.947" là đúng nhưng trộn các hạng mục khác nhau. Con số mới nhất tính đến 12/2026 là **33.615**. invidis có nhắc tới mốc trung gian 11.908 drone (Thâm Quyến, 7/2025), nhưng mốc này chưa kiểm chứng được.

### B4. Kỹ thuật: vì sao đây không phải swarm tự trị

**Quy trình chuẩn:**
1. **Thiết kế choreography offline**, ví dụ bằng Blender kèm Skybrush Studio. Phần mềm xuất một file `.skyc` chứa quỹ đạo và chương trình đèn của từng drone ([GitHub Skybrush](https://github.com/skybrush-io/studio-blender)).
2. **Gán drone vào vị trí và tính chuyển cảnh không va chạm.** Đây là bài toán assignment + trajectory planning dạng CAPT (Turpin, Michael, Kumar, IJRR 2014: bản tập trung tối ưu, độ phức tạp O(N³)) ([CMU RI](https://ri.cmu.edu/publications/capt-concurrent-assignment-and-planning-of-trajectories-for-multiple-robots)). Phần mềm kiểm tra khoảng cách tách tối thiểu và giới hạn động học của drone ngay từ lúc thiết kế ([Skybrush FAQ](https://docs.skybrush.io/public/faq/latest/overview.html)).
3. **Mô phỏng**, sau đó **nạp quỹ đạo vào từng drone**.
4. **Định vị RTK:** một trạm base trên mặt đất gửi tín hiệu hiệu chỉnh, đưa sai số từ cỡ mét xuống cỡ cm ([Skybrush FAQ](https://docs.skybrush.io/public/faq/latest/overview.html)).
5. **Đồng bộ thời gian theo đồng hồ GNSS.** Mọi sự kiện bay và hiệu ứng đèn bám theo đồng hồ chung.
6. **Giám sát và can thiệp:** trạm điều khiển mặt đất (GCS) theo dõi telemetry. Skybrush có 3 kênh C2 độc lập (Wi-Fi, radio riêng, RC). Hệ thống có thêm geofence và các chế độ failsafe như hạ cánh hoặc quay về điểm xuất phát.

**Kết luận về học thuật:** theo Skybrush, các drone "không được điều khiển thời gian thực qua radio" và "không liên lạc với nhau" ([FAQ](https://docs.skybrush.io/public/faq/latest/overview.html)). Như vậy show drone là **phát lại quỹ đạo vòng hở (open-loop) có giám sát tập trung**. Nó không có các yếu tố định nghĩa swarm theo nghĩa học thuật: tương tác cục bộ, tự tổ chức, và hành vi tập thể nảy sinh từ quy tắc cục bộ. Để so sánh, nhóm ELTE (Vásárhelyi et al., *Science Robotics* 2018) bay **30 drone** flocking phân tán thực sự, không có điều khiển trung tâm, với tốc độ 8 m/s ([ELTE](https://hal.elte.hu/drones/scirob2018.html)). Quy mô này nhỏ hơn show hàng nghìn lần. Ngoại lệ cần theo dõi là kỷ lục 33.615 drone (2026), được Guinness mô tả là "distributed control" có dùng SLAM; chưa kiểm chứng được mức độ tự trị thật.

### B5. Sự cố và bài học an toàn

| Sự cố | Thời gian | Nguyên nhân (chính thức nếu có) | Bài học | Nguồn |
|---|---|---|---|---|
| Hồng Kông, cảng Victoria | 27/10/2018 | ~40–46/100 drone rơi xuống biển. Ban tổ chức cho rằng nguồn bên ngoài gây nhiễu GPS; cảnh sát điều tra; thiệt hại ≥1 triệu HKD | Phụ thuộc vào GNSS là điểm yếu chí mạng | [SCMP](https://www.scmp.com/news/hong-kong/law-and-crime/article/2170669/hk13-million-damage-caused-gps-jamming-caused-46-drones) |
| Melbourne, Docklands | 14/7/2023 | 500 drone DAMODA Newton V2.2, mất 427 chiếc (ATSB ban đầu ghi 440). ATSB (báo cáo cuối 15/7/2025): gió vượt giới hạn; phi công không biết phần mềm hiển thị được gió; GCS **không cảnh báo chủ động**; quy trình chưa cập nhật bước dùng "weather drone". Giả thuyết ban đầu về nhiễu GPS **không được xác nhận** | Cần cảnh báo chủ động về các thông số sống còn và đào tạo kỹ về hệ thống | [ATSB report](https://www.atsb.gov.au/sites/default/files/2025-07/AO-2023-033%20-%20Final.pdf), [ATSB safety issue](https://www.atsb.gov.au/safety-issues/AO-2023-033-SI-01) |
| Orlando, Lake Eola (Sky Elements) | 21/12/2024 | Bé trai 7 tuổi bị thương nặng ở ngực. NTSB: đặt sai tâm show (lệch 59 ft) và sai hướng (~7°), không cập nhật geofence, không có bước kiểm tra chéo; mất kiểm soát 43 drone (báo cáo NTSB công bố 9/2026 theo Fox35). FAA đình chỉ waiver của công ty | Áp dụng quy tắc hai người, khóa cấu hình, nới rộng vùng đệm an toàn với khán giả | [Fox35](https://www.fox35orlando.com/news/orlando-drone-show-errors-led-lake-eola-crash-seriously-injured-7-year-old-ntsb), [NTSB PDF](https://data.ntsb.gov/carol-repgen/api/Aviation/ReportMain/GenerateNewestReport/199458/pdf), [ABC](https://abcnews.go.com/US/wireStory/faa-probes-holiday-drone-show-accident-injured-boy-117063609) |
| Hà Nội, Mỹ Đình (tổng duyệt) | 26/1/2025 | Một số drone pháo hoa rơi, gây cháy cỏ khô; show 2.120 drone đêm giao thừa bị hủy | Drone mang pháo hoa làm tăng rủi ro cháy | [VietNamNet](https://vietnamnet.vn/sau-su-co-tong-duyet-ha-noi-huy-trinh-dien-drone-hoa-thuat-dem-giao-thua-2367140.html) |
| TP.HCM, bờ sông Sài Gòn | 30/4/2025 | Nhiều drone mất kết nối và rơi vào khu khán giả; show dừng sau khoảng 5 phút. Sở VH-TT nêu nguyên nhân là "nhiễu sóng trên diện rộng"; hàng trăm drone thất lạc; show 1/5 bị hủy | Môi trường RF ở đô thị đông người khó lường; cần vùng đệm an toàn với khán giả | [VnExpress](https://vnexpress.net/tp-hcm-ngung-bieu-dien-10-500-drone-4880617.html), [Viettimes](https://viettimes.vn/dung-to-chuc-bieu-dien-10500-drone-anh-sang-tai-tphcm-post185145.html), [Wikipedia](https://en.wikipedia.org/wiki/Ho_Chi_Minh_City_Drone_Show_2025) |

Chưa xác nhận được các vụ rơi drone ở Bắc Kinh và Trùng Khánh mà đề bài nhắc tới (chưa kiểm chứng).

### B6. Business

- **Thay pháo hoa:** lý do là môi trường, tiếng ồn và nguy cơ cháy rừng. Theo Credence Research, Rose Bowl đã thay pháo hoa 4/7/2025 bằng show drone vì khu vực gần vết cháy Eaton ([Credence](https://www.credenceresearch.com/report/drone-light-show-market)) [nguồn nghiên cứu thị trường].
- **Chi phí:** ở Mỹ trung bình khoảng 50.000 USD/show, giá theo drone khoảng 200–400 USD/chiếc ([The Drone Girl](https://www.thedronegirl.com/2025/07/17/drone-light-show-cost/)). DAMODA báo giá show 300 drone 60–75 nghìn USD so với pháo hoa cỡ trung 35–60 nghìn USD [CT] ([DAMODA](https://en.dmduav.com/news/73.html)).
- **Quy mô thị trường:** các ước tính lệch nhau nhiều lần, từ 412 triệu USD (Credence, 2025) tới 1,56 tỷ USD (Grand View, 2024) ([Grand View](https://www.grandviewresearch.com/industry-analysis/drone-light-show-market-report)). Chỉ nên dùng làm tham khảo định tính.
- **Quảng cáo:** QR code có thể quét được trên trời (series Halo, SXSW 2022, 400 drone). Ngược lại, show TP.HCM bị phản ứng vì khoảng 5/7 phút tổng duyệt dành cho hình ảnh của nhà tài trợ VNPay ([Người Quan Sát](https://nguoiquansat.vn/vnpay-quang-cao-ram-ro-hai-lan-ket-qua-hai-nga-215215.html)).
- **Việt Nam:**
  - Show 10.500 drone dịp 30/4/2025, do DAMODA cung cấp theo VietNamNet; Guinness ghi tên Prowtech.
  - Lễ hội Ánh sáng Hà Nội đầu 2025 có 2.025 drone ([Nhà Đầu Tư](https://nhadautu.vn/ha-noi-2025-drone-trinh-dien-tai-chuong-trinh-hoa-nhac-anh-sang-d92558.html)).
  - T&T Group tổ chức show 1.000 drone tại Tây Ninh nhân dịp 2/9 ([Người Quan Sát](https://nguoiquansat.vn/t-t-group-khien-hang-chuc-nghin-khan-gia-tram-tro-voi-show-trinh-dien-drone-lon-nhat-lich-su-tay-ninh-237046.html)).
  - **Chưa tìm thấy nguồn** về một show drone lớn ở Hà Nội đúng ngày 2/9/2025. Ngược lại, Hà Nội cấm flycam và thu giữ hơn 100 thiết bị bay dịp A80 ([Tạp chí Công Thương](https://tapchicongthuong.vn/ha-noi-thu-giu-hon-100-thiet-bi-bay-dieu-khien-tu-xa-khong-ro-nguon-goc-205667.htm)).
  - Chưa xác nhận được doanh nghiệp Việt nào tự sản xuất drone show (chưa kiểm chứng). Theo VietNamNet, phần lớn show tại Việt Nam do DAMODA thực hiện.

### B7. Học hỏi chéo cho quốc phòng

**Bằng chứng về liên hệ quân sự:**
- **CASI (Không quân Mỹ), 2023:** khảo sát các bằng sáng chế về swarm của Trung Quốc. Báo cáo coi show 12/2018 ở Quảng Châu là một trong ba sự kiện khiến Lầu Năm Góc chú ý. Tuy nhiên, CASI cũng ghi nhận PLA gần như không công bố gì về học thuyết swarm ([CASI 2023](https://www.airuniversity.af.edu/CASI/Display/Article/3543399/survey-of-prc-drone-swarm-inventions/)). Báo cáo CASI 4/2025 đánh giá việc PLA áp dụng swarm "không đồng đều, thậm chí chưa được kiểm chứng" ([CASI 2025](https://www.airuniversity.af.edu/CASI/Articles/Article-Display/Article/4147751/pla-concepts-of-uav-swarms-and-mannedunmanned-teaming/)).
- **TWZ, 10/2025:** container chứa 648 drone của DAMODA được thiết kế cho giải trí. TWZ lưu ý show là quỹ đạo kịch bản sẵn và không có năng lực quân sự, nhưng chỉ ra rằng một xe tải cũng có thể phóng hàng trăm drone mang tải ISR, EW hoặc kinetic. Bài báo dẫn thêm các bệ phóng swarm dạng container của Trung Quốc và chiến dịch Spiderweb của Ukraine ([TWZ](https://www.twz.com/air/chinas-new-drone-light-show-in-a-box-massive-swarm-launcher-speaks-to-evolving-threats)).
- **FPRI, 9/2026:** phân tích dung hợp quân–dân trong lĩnh vực drone. CETC tuyên bố một người điều khiển được swarm 96 drone. Bài **không** nêu tên các hãng show drone ([FPRI](https://www.fpri.org/article/2026/09/chinas-civil-military-drone-fusion/)).
- **Geoscan (Nga)** là ví dụ rõ nhất: một hãng làm show drone bị Mỹ trừng phạt năm 2024, và theo cơ quan tình báo quân đội Ukraine, một công ty liên kết sản xuất UAV quân sự ([GUR registry](https://war-sanctions.gur.gov.ua/en/sanctions/companies/7225)). Thông tin về công ty liên kết chỉ từ phía Ukraine.
- **Kết luận:** chưa có nguồn công khai nào chứng minh các hãng show drone Trung Quốc (DAMODA, High Great, EHang) là nhà cung cấp cho PLA (chưa kiểm chứng). Điều chắc chắn là công nghệ lưỡng dụng và năng lực công nghiệp là có thật.

**Bài học cụ thể:**
1. **Threat model:** việc phóng và điều khiển trên 20.000 drone từ một máy tính, hoặc hàng trăm drone từ một container trong vài phút, đã thành hiện thực ở dân sự. Hệ thống phòng thủ cần được thiết kế để chống bão hòa (saturation) ở quy mô hàng trăm đến hàng nghìn mục tiêu.
2. **Điểm yếu của swarm kiểu show** là cơ hội cho phía phòng thủ: các swarm này phụ thuộc RTK/GNSS, có liên kết C2 tập trung và không tự cảm nhận lẫn nhau. Các vụ Hồng Kông 2018 và TP.HCM 2025 cho thấy nhiễu GNSS/RF có thể làm rơi hàng loạt drone. Cần lưu ý swarm quân sự sẽ bổ sung VIO/SLAM và khả năng tự trị cục bộ.
3. **Tận dụng công nghệ dân sự cho swarm phòng thủ:** công cụ choreography và assignment (Skybrush là mã nguồn mở, GPLv3), đồng bộ thời gian cỡ cm và ns (hữu ích cho time-on-target và đội hình đánh chặn), và hậu cần sạc, cất giữ, phóng hàng loạt.
4. **Quy trình và yếu tố con người:** vụ Orlando (cấu hình sai, không kiểm tra chéo) và vụ Melbourne (không có cảnh báo chủ động) cho thấy cần áp dụng quy tắc hai người, khóa cấu hình và cảnh báo vượt ngưỡng tự động cho GCS quân sự.
5. **Năng lực công nghiệp:** số drone trong kỷ lục tăng khoảng 27 lần trong 8 năm (2018–2026), phần lớn do Trung Quốc thực hiện. Đó là chỉ báo về năng lực sản xuất và vận hành drone giá rẻ ở quy mô lớn. Việt Nam hiện phụ thuộc vào nhà cung cấp nước ngoài cho show drone, đây là một rủi ro chuỗi cung ứng cần cân nhắc.

---

## Danh sách nguồn

**Paper / hội nghị**
- Wurman, D'Andrea, Mountz (2008), AI Magazine: https://ojs.aaai.org/index.php/aimagazine/article/view/2082 (paper)
- Sharon et al., CBS: https://webdocs.cs.ualberta.ca/~nathanst/papers/sharon12cbs.pdf (paper)
- Okumura et al., PIBT (IJCAI 2019): https://arxiv.org/abs/1901.11282 (paper)
- Stern et al., MAPF benchmarks (SoCS 2019): https://arxiv.org/abs/1906.08291 (paper)
- Li et al., RHCR (AAAI 2021): https://ojs.aaai.org/index.php/AAAI/article/view/17344 (paper)
- Okumura, LaCAM (AAAI 2023): https://arxiv.org/abs/2211.13432 (paper)
- Chan et al., League of Robot Runners (ICAPS 2024): https://shchan13.github.io/publications/ChanICAPS24 (conference)
- Jiang et al. 2024: https://arxiv.org/abs/2404.16162 (paper)
- Agaskar et al., DeepFleet: https://arxiv.org/abs/2508.08574 (paper)
- Turpin, Michael, Kumar, CAPT (IJRR 2014): https://ri.cmu.edu/publications/capt-concurrent-assignment-and-planning-of-trajectories-for-multiple-robots (paper)
- Vásárhelyi et al., Science Robotics 2018: https://hal.elte.hu/drones/scirob2018.html (paper)
- ENSEMBLE, CORDIS: https://cordis.europa.eu/project/id/769115/results (báo cáo dự án EU)

**Báo cáo điều tra / cơ quan nhà nước / think-tank**
- ATSB AO-2023-033 final: https://www.atsb.gov.au/sites/default/files/2025-07/AO-2023-033%20-%20Final.pdf (báo cáo điều tra)
- ATSB safety issue: https://www.atsb.gov.au/safety-issues/AO-2023-033-SI-01
- NTSB docket PDF: https://data.ntsb.gov/carol-repgen/api/Aviation/ReportMain/GenerateNewestReport/199458/pdf
- CASI 2023: https://www.airuniversity.af.edu/CASI/Display/Article/3543399/survey-of-prc-drone-swarm-inventions/ (think-tank)
- CASI 2025: https://www.airuniversity.af.edu/CASI/Articles/Article-Display/Article/4147751/pla-concepts-of-uav-swarms-and-mannedunmanned-teaming/ (think-tank)
- FPRI 2026: https://www.fpri.org/article/2026/09/chinas-civil-military-drone-fusion/ (think-tank)
- Shanghai gov, Yangshan: https://english.shanghai.gov.cn/en-Latest-WhatsNew/20260814/f4427a05be154fc4957a5f62d67d6f2e.html
- Shenzhen gov, High Great: https://www.sz.gov.cn/en_szgov/news/infocus/LowAltitudeEconomy/LowAltitudeEconomyinFocus/content/post_12515300.html
- OpenSanctions, Geoscan: https://www.opensanctions.org/entities/NK-92vmaAyRvSFGWdDrJgVfAs ; GUR: https://war-sanctions.gur.gov.ua/en/sanctions/companies/7225
- Symbotic FY2025 (SEC/IR): https://ir.symbotic.com/news-releases/news-release-details/symbotic-reports-fourth-quarter-and-fiscal-year-2025-results

**Guinness World Records**
- 22.580: https://www.guinnessworldrecords.com/world-records/657119-most-multirotor-drones-airborne-simultaneously-from-a-single-computer-outdoors
- 33.615: https://www.guinnessworldrecords.com/world-records/373319-most%c2%a0unmanned-aerial%c2%a0vehicles%c2%a0uavs-airborne%c2%a0simultaneously%c2%a05-kg-or-less
- Việt Nam 10.500: https://www.guinnessworldrecords.com/news/commercial/2025/5/vietnam-marks-50th-reunification-day-by-lighting-sky-with-record-dispay-of-10500-drones
- Texas 71.207: https://www.guinnessworldrecords.com/news/commercial/2026/10/texan-night-sky-lit-up-with-over-70000-drones-during-record-breaking-aerial-performance
- EHang 2018: https://www.guinnessworldrecords.com/news/commercial/2018/5/video-dazzling-display-over-chinese-city-as-more-than-1-300-drones-take-to-the-s-524413

**Công ty (số liệu tự công bố)**
- Amazon: https://www.aboutamazon.com/news/operations/amazon-million-robots-ai-foundation-model
- Ocado: https://www.ocadogroup.com/osp/our-technology ; https://www.ocadogroup.com/newsroom/news/statement-regarding-incident-at-erith-customer-fulfilment-centre ; https://ocadogroup.com/media/news/autostore-and-ocado-settle-all-patent-litigation
- AutoStore: https://autostoresystem.com/news/autostore-enters-new-growth-phase-in-emea-after-1-100-installs
- Locus: https://www.businesswire.com/news/home/20251022369047/en
- Swisslog: https://www.swisslog.com/da-dk/om-swisslog/newsroom/news/2025/05/autostore-medline-milestone
- Walmart: https://corporate.walmart.com/news/2025/06/05/walmart-takes-flight-with-drone-delivery-expansion-to-5-new-cities-redefining-fast-flexible-retail
- Wing: https://wing.com/news/wing-demonstrates-decentralized-drone
- Intel: https://www.intc.com/news-events/press-releases/detail/172/intel-drone-light-show-breaks-guinness-world-records-title
- EHang: https://www.ehang.com/news/365.html
- DAMODA: https://en.dmduav.com/news/72.html ; https://en.dmduav.com/news/73.html
- Skybrush: https://skybrush.io ; https://docs.skybrush.io/public/faq/latest/overview.html ; https://github.com/skybrush-io/studio-blender
- Verge Aero: https://www.verge.aero/x7 ; Sky Elements: https://skyelementsdrones.com/case-study/sxsw-halo-drone-show-202/

**Báo chí**
- IEEE Spectrum (Kiva): https://spectrum.ieee.org/amazon-acquires-kiva-systems-for-775-million
- TechCrunch (Amazon 1M): https://techcrunch.com/2025/07/01/amazon-deploys-its-one-millionth-robot-releases-generative-ai-model
- Entrepreneur (NYT 600k): https://www.entrepreneur.com/business-news/amazon-aims-to-replace-600000-workers-with-robots/498636
- Euronews (Ocado 2019/2021): https://www.euronews.com/2019/04/29/ocado-says-andover-fire-caused-by-electrical-fault ; https://www.euronews.com/next/2021/07/19/ocado-warehouse-fire-caused-by-robot-collision-delays-online-food-orders
- Supply Chain Dive (AutoStore): https://www.supplychaindive.com/press-release/20250519-autostore-crosses-300-install-mark-in-north-america-names-mike-dickson-as/
- KrASIA / TMTPost (Geek+): https://kr-asia.com/geek-goes-public-in-hong-kong-with-a-global-robotics-agenda ; https://www.tmtpost.com/baidu/7620843.html
- A3 (Hai Robotics): https://www.automate.org/robotics/industry-insights/the-most-important-number-in-hai-robotics-1-500-robot-deal-is-two
- SC247 / Automation.com (Exotec): https://www.supplychain247.com/article/exotec_presents_one_million_containers_daily_across_the_globe ; https://www.automation.com/article/exotec-celebrates-10-years-innovation-driving-new-era-warehouse-technology
- DroneLife (Zipline, DFW, UVify): https://dronelife.com/2026/01/21/zipline-surpasses-2-million-deliveries-with-expansion-to-houston-and-phoenix/ ; https://dronelife.com/2024/07/31/faa-grants-historic-bvlos-approval-for-multiple-operators-in-dfw-area/ ; https://dronelife.com/2024/05/06/uvify-sets-guinness-world-record-for-simultaneous-uav-flight/
- TT News (Zipline): https://www.ttnews.com/articles/drone-delivery-zipline-76b
- TechCrunch (Wing 2026): https://techcrunch.com/2026/01/11/wing-to-expand-drone-delivery-to-another-150-walmart-stores/
- NBC / FreightWaves (Prime Air): https://www.nbcdfw.com/news/business/money-report/amazon-resumes-drone-deliveries-after-two-month-pause/ ; https://www.freightwaves.com/news/amazon-drone-delivery-expansion-targets-500-cities-by-years-end
- Irish Times (Manna): https://www.irishtimes.com/business/2025/03/26/manna-raises-30m-in-funding-to-further-grow-drone-delivery-service ; https://www.irishtimes.com/business/2026/04/01/manna-to-create-400-jobs-as-it-announces-50m-funding-round/
- China Daily / AFPBB (Meituan): https://www.chinadaily.com.cn/a/202504/22/WS6807752fa3104d9fd3820e14.html ; https://www.afpbb.com/articles/-/3636970
- APM / Forkliftaction (Rotterdam): https://www.apmterminals.com/en/news/news-releases/2017/news/automation-and-safety-performance ; https://www.forkliftaction.com/news/newsdisplay.aspx?nwid=31440
- Manufacturing.net (FAA waiver): https://www.manufacturing.net/aerospace/news/22966087/startup-granted-faa-waiver-allowing-one-pilot-to-fly-up-to-six-drones-at-once
- The Drive (PyeongChang): https://www.thedrive.com/watch-this/18424/watch-intels-shooting-star-mini-drones-at-the-2018-olympics
- The Register (Nova Sky Stories): https://www.theregister.com/2022/07/05/elon_musks_brother_buys_intels
- SCMP (Tây An 2018, Hồng Kông 2018): https://www.scmp.com/print/tech/enterprises/article/2144393/chinese-start-broke-world-drone-display-record-aerial-bots-werent ; https://www.scmp.com/news/hong-kong/law-and-crime/article/2170669/hk13-million-damage-caused-gps-jamming-caused-46-drones
- China Daily (Trùng Khánh): https://www.chinadaily.com.cn/a/202506/18/WS68527e44a310a04af22c70fc.html
- invidis (Lưu Dương): https://invidis.com/sixteen-nine/2025/10/24/china-sets-world-record-with-15974-drone-sky-show-in-liuyang/
- CGTN / Notebookcheck (33.615): https://news.cgtn.com/news/2026-05-25/World-s-largest-drone-cluster-lights-up-Sichuan-sky-with-33-615-units-1Nrli2Ruj2o/share_amp.html ; https://www.notebookcheck.net/China-sets-three-world-records-with-33-615-drone-light-show.1311250.0.html
- Yahoo Tech (Việt Nam 10.518): https://tech.yahoo.com/cameras/articles/guinness-certifies-vietnam-drone-light-201516467.html
- TWZ: https://www.twz.com/air/chinas-new-drone-light-show-in-a-box-massive-swarm-launcher-speaks-to-evolving-threats
- Fox35 (NTSB Orlando): https://www.fox35orlando.com/news/orlando-drone-show-errors-led-lake-eola-crash-seriously-injured-7-year-old-ntsb ; ABC: https://abcnews.go.com/US/wireStory/faa-probes-holiday-drone-show-accident-injured-boy-117063609
- FAA Medium (Verge Aero): https://medium.com/faa/hollywood-shines-a-spotlight-on-drone-shows-4057c7dc77f6
- VietNamNet: https://vietnamnet.vn/cong-ty-nao-dung-sau-man-trinh-dien-10-500-drone-tai-tphcm-2397060.html ; https://vietnamnet.vn/sau-su-co-tong-duyet-ha-noi-huy-trinh-dien-drone-hoa-thuat-dem-giao-thua-2367140.html
- VnExpress: https://vnexpress.net/tp-hcm-ngung-bieu-dien-10-500-drone-4880617.html ; Viettimes: https://viettimes.vn/dung-to-chuc-bieu-dien-10500-drone-anh-sang-tai-tphcm-post185145.html
- Người Quan Sát: https://nguoiquansat.vn/vnpay-quang-cao-ram-ro-hai-lan-ket-qua-hai-nga-215215.html ; https://nguoiquansat.vn/t-t-group-khien-hang-chuc-nghin-khan-gia-tram-tro-voi-show-trinh-dien-drone-lon-nhat-lich-su-tay-ninh-237046.html
- Nhà Đầu Tư: https://nhadautu.vn/ha-noi-2025-drone-trinh-dien-tai-chuong-trinh-hoa-nhac-anh-sang-d92558.html ; Tạp chí Công Thương: https://tapchicongthuong.vn/ha-noi-thu-giu-hon-100-thiet-bi-bay-dieu-khien-tu-xa-khong-ro-nguon-goc-205667.htm
- www1.ru (LoRR 2024, Geoscan): https://www1.ru/en/news/2025/03/23/rossiiskie-ucenye-oderzali-pobedu-na-mezdunarodnom-konkurse-po-robototexnike.html ; https://www1.ru/en/news/2024/06/13/kmz-geoscan-roboavia-bespilotnye-sistemy-kakie-kompanii-popali-pod-sankcii-ssa.html
- UCI ICS (LoRR 2024): https://ics.uci.edu/2024/10/23/register-now-for-the-league-of-robot-runners-competition/
- The Drone Girl (chi phí): https://www.thedronegirl.com/2025/07/17/drone-light-show-cost/ ; Grand View: https://www.grandviewresearch.com/industry-analysis/drone-light-show-market-report ; Credence: https://www.credenceresearch.com/report/drone-light-show-market (nghiên cứu thị trường)

**Wiki**
- Amazon Robotics: https://en.wikipedia.org/wiki/Amazon_Robotics
- Shooting Star (drone): https://en.wikipedia.org/wiki/Shooting_Star_(drone)
- Ho Chi Minh City Drone Show 2025: https://en.wikipedia.org/wiki/Ho_Chi_Minh_City_Drone_Show_2025
