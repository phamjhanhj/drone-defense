# Plan: "BORDER WATCH" (tên tạm) — game cinematic tương tác về drone trinh sát biên giới

## Context

Người dùng muốn làm một game ngắn mô phỏng "video" của drone đang tuần tra biên giới: phát hiện vật thể giống xe tăng → quét 3D / LIDAR / hồng ngoại → tín hiệu mờ → prompt "có tiếp cận không?" → tiếp cận, quét lại → phân loại **xe tăng** → phát hiện **hot spot ở đuôi xe** → cảnh báo "xe có người", hiện nút cảnh báo.

Người dùng muốn quy trình bài bản, output kiểm soát được, **duyệt theo từng phase** (gate). Thứ tự: làm rõ nhân vật & narrative → chốt điểm chưa rõ → GDD → 3D assets/textures (generate hoặc tìm CC0 rồi dựng/vẽ lại) → code gameplay trên engine → SFX & nhạc.

Plan này **chi tiết hoá Phase 0–1 (concept + GDD)**; Phase 2–5 chỉ ở mức khung + tiêu chí gate, vì nội dung chi tiết phụ thuộc GDD. Sau mỗi gate sẽ cập nhật plan này (thêm bước con) và trình lại.

### Quyết định đã chốt (với người dùng)
- **Thể loại**: cinematic tương tác — drone bay theo quỹ đạo dựng sẵn như video giám sát; người chơi ra quyết định ở các mốc (tiếp cận? chế độ quét? gửi cảnh báo?). Không làm mô phỏng bay tự do.
- **Engine**: **Three.js**, tái sử dụng `saltline-reverse/fresh-map/` (không bundler, import map, `three@0.187` trong `fresh-map/node_modules`).
- **Bối cảnh**: biên giới **hư cấu**, phe không xác định danh tính, không gắn quốc gia thực.
- **Asset**: **kết hợp** — hero asset (xe tăng, drone) generate bằng AI text/image-to-3D hoặc nguồn có sẵn; môi trường dùng procedural + CC0.
- **Phạm vi**: **chỉ là demo nội bộ, không phát hành** → chấp nhận asset license phi thương mại (Tripo free, CC BY-NC…). `LICENSES.md` vẫn ghi nguồn để truy vết, không cần lọc theo license thương mại.
- **AI 3D**: dùng **gói free** của Meshy (100 credit/tháng, tải tối đa 10 model Meshy 6 Lite) và/hoặc Tripo (200 credit/tháng), thao tác **thủ công trên web** rồi tải GLB — không dùng API (API tính phí riêng).

### Ràng buộc thiết kế (đề xuất, xác nhận ở Phase 0)
- Drone **chỉ trinh sát & báo cáo**; nút cảnh báo = gửi báo cáo lên chỉ huy (human-in-the-loop). Không có cơ chế tấn công — khớp với mục C.6 trong `drone-defense/README.md` (hệ quả thiết kế pháp lý).
- Ngôn ngữ phân loại thận trọng như hệ ATR thật: "hot spot khoang động cơ → động cơ đang/vừa hoạt động → **khả năng cao có kíp lái**", kèm độ tin cậy (%).

### Hiện trạng đã kiểm trong code
- `fresh-map/src/assets/procedural.js`: đã có `createTank` (~15 primitive, có đèn), `createDrone` (quad 4 rotor, cánh quay), `createGrass`. Đăng ký qua `fresh-map/src/assets/registry.js` (`factories`, `createAsset(name, opts)`), animation qua `obj.userData.update(dt,t)`.
- `fresh-map/src/textures.js`: `asphaltTexture`, `metalTexture`, `corrugatedTexture`, `bladeTexture` (canvas).
- `fresh-map/src/rng.js`: RNG deterministic (seed).
- `fresh-map/src/controls.js`: FPS controller (không dùng cho cinematic, chỉ giữ cho debug free-cam).
- `assets/*.json` (9 asset Saltline: barrel, jersey_barrier, light_mast, crate_wood…) nạp bằng `fresh-map/src/assets/exported.js` → dùng được cho đồn biên phòng/checkpoint.
- Bundle Saltline có catalog audio WebAudio procedural (`Go`, `u_`) — xem `docs/REVERSE-NOTES.md` mục Audio; là tham khảo cho cách tổng hợp SFX.
- Chưa có: terrain đồi/rừng, GLTFLoader pipeline, post-process, HUD, state machine.
- Chạy: `cd drone-defense && python3 -m http.server 8000` → `http://localhost:8000/saltline-reverse/fresh-map/`.

### Cấu trúc thư mục dự kiến
- Tài liệu: `saltline-reverse/docs/border-watch/` (01…07 *.md).
- Game: `saltline-reverse/border-watch/` (index.html riêng, import map trỏ `../fresh-map/node_modules/three/...`, import lại module của fresh-map thay vì copy).
- Asset mới: `saltline-reverse/border-watch/assets/{models,textures,audio}/` + `LICENSES.md` (nguồn, tác giả, license từng file).

### Cách dùng subagent
- Subagent **Sonnet** (`model: "sonnet"`, type `general-purpose`) cho việc dài/nhiều file: tìm & tải asset CC0, viết module code độc lập, tổng hợp SFX. Mỗi brief kèm: quyết định đã chốt ở trên, file GDD liên quan, đường dẫn đích, tiêu chí xong. Vòng chính chỉ review kết quả + cập nhật plan.
- Viết tài liệu concept/GDD do vòng chính làm (cần giữ mạch narrative, ít file).

## Các bước

### Phase 0 — Concept (gate 1: duyệt nhân vật + narrative + trả lời câu hỏi mở)
- [x] Viết Concept Brief
  - `docs/border-watch/01-concept-brief.md`: logline 1 câu, 3 design pillar (vd. *Bất định → chắc chắn*, *Cảm giác thiết bị thật*, *Con người quyết định*), đối tượng chơi, nền tảng (desktop browser), thời lượng mục tiêu (~5–8 phút), tone/reference hình ảnh (feed camera gimbal, MQ-9/Bayraktar-style HUD, FLIR white-hot).
- [x] Viết hồ sơ nhân vật
  - `docs/border-watch/02-characters.md`. Đề xuất:
    - **Người vận hành (người chơi)** — callsign, vị trí (trạm điều khiển mặt đất), động cơ, điều họ chịu trách nhiệm.
    - **Drone** — tên/callsign (vd. "KESTREL-3"), loại (quad hay cánh bằng VTOL), giới hạn (pin, độ cao, tầm cảm biến), "giọng" của hệ ATR on-board (text log + giọng TTS tuỳ chọn).
    - **Chỉ huy TOC** — giọng radio, yêu cầu xác nhận, phản hồi khi nhận cảnh báo.
    - **"Đối tượng"** — xe tăng không phù hiệu + kíp lái không thấy mặt, chỉ hiện qua dấu hiệu nhiệt; hành vi (đứng yên ngụy trang, nổ máy).
  - Mỗi nhân vật: vai trò trong narrative, thứ người chơi thấy/nghe, asset/âm thanh cần có.
- [x] Viết narrative + beat sheet
  - `docs/border-watch/03-narrative.md`: tóm tắt cốt truyện, rồi bảng beat (thời lượng, camera, UI, âm thanh, quyết định người chơi):
    - B0 Tuần tra (bay theo tuyến biên, telemetry, radio thường lệ)
    - B1 Dị thường (ATR khoanh box "UNKNOWN", conf thấp)
    - B2 Quét đa cảm biến từ xa: 3D scan (wireframe dựng dần) → LIDAR (point cloud lưa thưa) → IR (nhiệt mờ do khoảng cách/ngụy trang) → kết quả "inconclusive"
    - B3 **Prompt**: "Tiếp cận để xác minh?" — Có / Không (nhánh Không: báo cáo conf thấp, TOC yêu cầu xác minh → quay lại prompt hoặc kết thúc "bỏ lỡ")
    - B4 Tiếp cận (giảm độ cao, rủi ro bị phát hiện — tiếng gió, nhiễu)
    - B5 Quét lại → **CLASSIFIED: MAIN BATTLE TANK** (conf cao)
    - B6 IR cận: **hot spot khoang động cơ phía sau** → "ENGINE ACTIVE — LIKELY CREWED"
    - B7 **Nút cảnh báo** → gửi báo cáo → TOC xác nhận → kết thúc (debrief: thời gian, độ chính xác, quyết định)
  - Sơ đồ nhánh (mermaid) cho các quyết định.
- [x] Liệt kê câu hỏi mở kèm đề xuất mặc định
  - `docs/border-watch/04-open-questions.md`, mỗi câu có *đề xuất mặc định* để người dùng chỉ cần gật/sửa:
    - Thời điểm: ngày, hoàng hôn hay đêm? (đề xuất: chạng vạng — EO kém, IR có giá trị)
    - Thời tiết/địa hình: đồi cỏ + rừng thưa + đường đất + cột mốc/hàng rào biên?
    - Drone: quad (có sẵn `createDrone`) hay cánh bằng VTOL?
    - Góc nhìn: 100% feed camera gimbal + HUD, hay có cảnh 3rd-person drone (cutscene)?
    - Người chơi có điều khiển gimbal (pan/zoom) trong lúc quét hay chỉ bấm chọn chế độ?
    - Có fail state không (pin, bị phát hiện, timeout)? Có nhánh xe tăng **không người** (hot spot nguội) để replay?
    - Nút cảnh báo dẫn tới gì: chỉ gửi báo cáo (đề xuất) — xác nhận không có hành động tấn công.
    - Ngôn ngữ UI/thoại: EN-style quân sự, VN, hay song ngữ? Có voice-over không?
    - Mức độ thật của hiệu ứng cảm biến vs. tính điện ảnh.
- [x] **GATE 1**: người dùng duyệt 01–04 và trả lời câu hỏi mở; ghi kết luận vào `04-open-questions.md` (mục "Đã chốt").

### Phase 1 — Game Design Document (gate 2)
- [x] Viết GDD
  - `docs/border-watch/05-gdd.md`: tổng quan, pillars, core loop, beat-by-beat spec (trigger vào/ra, thời lượng, input cho phép), state machine (bảng state + transition), điều khiển, hệ cảm biến (EO/3D/LIDAR/IR: thông số giả lập, visual, cách tính "confidence" theo khoảng cách/góc/thời gian quét — có công thức), UI/HUD (layout + danh sách widget), nhánh & kết thúc, debrief/điểm, audio direction, yêu cầu kỹ thuật (FPS mục tiêu, kích thước tải), ngoài phạm vi.
- [x] Mockup HUD & storyboard
  - `docs/border-watch/06-storyboard.md` + ảnh mockup HUD (HTML/SVG tĩnh trong `docs/border-watch/mockups/`) cho các beat B0, B2, B3, B6, B7.
- [x] Viết asset list & style guide
  - `docs/border-watch/07-asset-list.md`: bảng mọi asset (model, texture, VFX, SFX, nhạc) — tên, beat dùng, nguồn dự kiến (AI-gen / CC0 / procedural / tái dùng Saltline), yêu cầu kỹ thuật (tri count, định dạng GLB, scale mét, pivot), **yêu cầu cho IR**: xe tăng phải có vùng nhiệt tách được (mesh/vertex-color/mask cho khoang động cơ, ống xả, xích).
- [ ] **GATE 2**: người dùng duyệt GDD + storyboard + asset list. Sau gate: cập nhật plan với bước con chi tiết cho Phase 2–5.

### Mốc M1 — Greybox chơi được (người dùng yêu cầu 2026-12-10; thay cho việc duyệt GDD trên giấy ở Gate 2)
- [x] Khung `border-watch/` + `src/config.js` (hằng số GDD §4–§8) + hợp đồng module
  - `index.html` import map trỏ `../fresh-map/node_modules/three/build/three.module.js` và `three/addons/` → `examples/jsm/`.
  - Quy ước: mọi mesh có `userData.tempC` (IR); xe tăng có các part `engine_deck`, `exhaust`, `running_gear`, `hull`, `barrel`, `net`.
- [x] World greybox (subagent Sonnet): terrain procedural, cây, cột mốc, hàng rào, đường đất, xe tăng primitive + lưới ngụy trang tại TARGET
- [x] Sensors (subagent Sonnet): EO post, IR white-hot theo `tempC` + attenuation, LIDAR point cloud, 3D scan wireframe
- [x] HUD DOM (subagent Sonnet): theo mockup, API `createHud()`
- [x] Vòng chính: `main.js`, state machine B0…DEBRIEF, rail/orbit/gimbal, ATR confidence, QTE B3, lựa chọn B7, debug `?beat=` `?fast=1`, beep WebAudio tối thiểu
- [x] Kiểm tra M1: chạy server, headless screenshot từng beat, playthrough 3 đường B3 + 2 đường B7; người dùng chơi thử → cập nhật GDD (Gate 2)

### Mốc M1.1 — Chỉnh sau lần chơi thử đầu (người dùng góp ý 2026-12-10)
Phản hồi gốc của người dùng: (1) drone bay quá chậm; (2) cần nút đổi sang góc nhìn FPV; (3) sau khi tiếp cận thì tự quét lại, dùng kiểu x-ray hoặc làm thưa cây cho dễ nhìn, không cần quá xịn; (4) LIDAR phải là chùm beam phát ra phía trước drone, ở khoảng 100 m chỉ thấy lấp ló một phần xe tăng; (5) chưa có menu dừng game; (6) đoạn đầu dài và nhạt: cần thêm tiền tuyến (lô cốt, chiến hào, pháo cối, dây kẽm gai, đường mòn), bay thấp hơn, bỏ filter TV, ánh sáng thực tế.

Các quyết định đã chốt với người dùng:
- **FPV**: phím `V`, kèm nút trên HUD. Đổi giữa camera gimbal (giữ nguyên như hiện tại) và camera mũi drone: nhìn theo hướng bay, chúc xuống ~10°, FOV ngang ~95°, không zoom, không pan. Chỉ bật trong các state chơi được. Hộp target, hotspot, IR và LIDAR vẫn chạy vì dùng chung `rig.camera`.
- **Ánh sáng**: ban ngày, trời trong. Mặt trời cao ~45°, trời xanh, sương xa rất nhẹ, có bóng đổ. Giờ game đổi 18:41 → **13:20**.
- **Intro**: khoảng **15 s** từ lúc vào game đến B1. Gồm cảnh chase 3 s, rồi bay qua tiền tuyến ~10–12 s.
- **Ngoài phạm vi**: chưa làm shader nâng cao. Bảng nhiệt và công thức confidence giữ nguyên (số liệu MBT 0.91 / crewed 0.86 không đổi).

Thông số mới, ghi vào `src/config.js`:

| Thông số | Cũ | Mới |
|---|---|---|
| `PATROL_ALT` | 120 | 55 |
| `PATROL_SPEED` | 14 | 32 |
| `INTRO_TIME` | 6 | 3 |
| `PATROL_X0` | −690 | ≈ −560 (tính để B0 → B1 ≈ 11 s) |
| `FAR_ORBIT_DEG_S` | 0.8 | 2 |
| `NEAR_ORBIT_DEG_S` | 2 | 5 |
| `APPROACH_TIME` | 45 | 18 |
| `NEAR_ORBIT_R` | 150 | 100 |
| `NEAR_ALT` | 60 | 40 |

B1 giảm tốc trong 1.5 s. `aimForward` chúc xuống khoảng −22°.

- [x] Cập nhật narrative/GDD theo góp ý M1.1
  - `03-narrative.md`: B0 bay thấp qua tiền tuyến phe nhà; B4 tiếp cận tới ~100 m; B5 tự quét (3D x-ray → LIDAR beam → classified), không còn nút [RESCAN]; LIDAR là chùm beam từ drone.
  - `05-gdd.md`: §6 bảng state, §7 cảm biến (LIDAR beam, x-ray, FPV), §11 phím (`V`, `ESC`/`P` pause), §8 thông số bay mới, giờ 13:20, ánh sáng ban ngày.
  - `07-asset-list.md`: thêm nhóm prop tiền tuyến (procedural).
  - Ghi Q19–Q22 vào `04-open-questions.md`.
- [x] World ban ngày + tiền tuyến (subagent Sonnet)
  - `src/world/index.js`:
    - Sky shader xanh.
    - `FogExp2` màu xám-xanh nhạt, density ~0.0005.
    - Hemi trời xanh / đất nâu; sun trắng ấm, elevation 45°.
    - Shadow camera bao quanh vị trí drone hiện tại: thêm `world.setFocus(p)` để shadow theo khu vực đang nhìn.
  - `src/world/frontline.js` (mới), procedural thuần, đều có `userData.tempC`. Nằm phía nhà (z ≈ 40–170, x ≈ −600…−100, dưới tuyến bay z = 200):
    - Hai tuyến chiến hào zigzag: mép đất đắp + hàng bao cát instanced + lòng hào sẫm màu.
    - 3–4 lô cốt: khối nửa chìm, mái gỗ tròn, lỗ châu mai, bao cát.
    - 3 ụ pháo cối: vòng bao cát, ống cối + chân + đế, thùng đạn.
    - Hàng dây kẽm gai concertina trên cọc, chạy dọc phía trước hào về hướng biên.
    - Đường mòn nối các vị trí (ribbon theo địa hình như vệt xích).
    - Vài hố đạn pháo.
  - Không đặt cây đè lên tiền tuyến (bổ sung vùng loại trừ vào `okSpot`). Ngân sách ≤150k tri cho cả cụm.
  - Xong khi: `world-test.html` chụp thấy rõ tiền tuyến từ độ cao 55 m; FPS không giảm quá 10%.
- [x] LIDAR beam array + x-ray + bỏ filter TV (subagent Sonnet)
  - `src/sensors/lidar.js` viết lại, giữ API `start(qv,dur)`, `update(dt)` trả p, `setTemplate`, `clear`, `stats{returns, canopyOcclusion}`. Thêm `setOrigin(fnGetDronePos, fnGetDir)`.
    - Mỗi frame bắn một mảng beam (vd. 48 kênh dọc × vài bước ngang) từ vị trí drone, phân bố trong một cone hướng theo hướng gimbal. Pattern quét ngang dần qua vùng mục tiêu trong `duration`.
    - Va chạm:
      - Xe tăng, lưới ngụy trang, `target.canopy`: dùng `Raycaster` (danh sách mesh nhỏ).
      - Cây instanced trong bán kính 120 m quanh xe tăng: dùng sphere tán giải tích, đọc một lần từ `getMatrixAt`.
      - Mặt đất: ray-march `heightAt` (bước 2 m, bắt đầu từ range−150 m, bisection 4 lần).
    - Mỗi hit thành 1 điểm, có nhiễu σ theo `q`. Màu theo loại: tán cây xanh lá, xe tăng cyan, đất vàng-nâu. Điểm cộng dồn vào buffer cố định 60k.
    - Beam vẽ thành tia line mảnh từ drone tới điểm hit, mờ dần nhanh.
    - `canopyOcclusion` = tỉ lệ tia trong cone xe tăng bị tán cây chặn. Ở 100 m sẽ chỉ thấy lấp ló một phần xe; ở 600 m hầu như chỉ thấy tán.
    - Đo thời gian `update` (`stats.ms`), mục tiêu < 3 ms/frame.
  - `src/sensors/xray.js` (mới):
    - `setXray(k)` (0..1): làm mờ dần `target.canopy` (transparent, opacity → 0.12).
    - Vẽ xe tăng dạng ghost fresnel cyan, `depthTest:false`, `irSkip`, renderOrder cao, để thấy xe xuyên tán cây instanced.
    - Không cần đẹp hoàn hảo.
  - `src/sensors/post.js` nhánh EO: bỏ scanline, chromatic aberration, desaturate; grain giảm còn ~0.012; vignette rất nhẹ. Giữ nguyên nhánh IR.
  - `src/ui/hud.css`: bỏ scanline của `.bw-fx`, chỉ giữ vignette nhẹ.
  - Xong khi: `sensors-test.html` hiện beam từ drone ở 100 m và 600 m, và x-ray bật/tắt được.
- [x] Vòng chính: tốc độ, intro 15 s, B5 tự quét x-ray, FPV, pause (vòng chính tự làm)
  - `src/config.js`: các thông số mới ở bảng trên; `CLOCK_START` 13:20; `CAMERA.FPV_HFOV 95`.
  - `src/game/rig.js`: `setView('GIMBAL'|'FPV')`, getter `view`. FPV: camera tại mũi drone, hướng theo vận tốc, nếu đứng yên thì theo hướng orbit; FOV cố định; tắt wheel zoom và pan.
  - `src/game/flow.js`:
    - Dùng thông số mới. Đổi `PATROL_X0`/`PATROL_Z` để tuyến bay đi ngang tiền tuyến. Intro 3 s; SPACE bỏ qua intro.
    - B5_3D tự `runScan('3d')` sau 0.8 s kèm `xray.setXray(1)`, rồi tự sang B5_LIDAR, rồi B5_CLASSIFIED. Tắt x-ray ở B6.
    - LIDAR gọi `lidar.setOrigin` theo `rig`.
    - Phím `V` đổi view; `ESC`/`P` mở pause.
    - Cập nhật `warp()`/autoplay cho luồng mới; thêm `?view=fpv` để test.
  - `src/ui/hud.js` + `hud.css`:
    - `showPause(on, {onResume, onRestart})`: overlay mờ, chữ PAUSED, nút [RESUME] [RESTART], bảng phím.
    - Badge view `GIMBAL`/`FPV` gắn vào telemetry; nút `[V] FPV` cạnh nhóm action.
  - `src/main.js`: tạo `xray`, truyền vào sensors. Khi pause: `flow.update` dừng nhưng vẫn render; suspend/resume AudioContext.
  - `src/audio/sfx.js`: thêm `suspend()`/`resume()`.
- [x] Kiểm tra M1.1 + build dist
  - `node border-watch/build.mjs` tạo `dist/index.html` mới.
  - Headless `?sim=1&autoplay=1` và `=2` trên bản dist: trace đủ, không có lỗi trong `#fatal`.
  - Thời gian từ TITLE→B1 ≈ 15 s.
  - Chụp ảnh: B0 (tiền tuyến, ban ngày), B2_LIDAR (beam từ drone, chỉ thấy tán), B5_3D (x-ray), B5_LIDAR (lấp ló xe), `?view=fpv`, pause overlay.
  - LIDAR `stats.ms` < 3 ms.
  - Server 8765 vẫn phục vụ `dist/`; tunnel trả 200.

### Mốc M1.2 — Đổi góc nhìn và nhịp phát hiện (người dùng góp ý 2026-12-10, lần 2)
Người dùng yêu cầu:
- FPV phải thấy 2 cánh quạt phía trước.
- Bỏ gimbal, thay bằng 3rd-person follow drone.
- Zoom theo nấc, không liên tục, và chỉ có ở FPV: 1× / 3× / 10×.
- B1 không tự zoom. Drone tới gần bụi cây khoảng **350 m** thì hiện bounding box vật thể lạ; khoảng 4 s sau mới "zoom vào".
- **Rừng thưa**: mật độ còn khoảng 1/5.

Quyết định đã chốt:
- **Hai view**: `THIRD` (mặc định) và `FPV`, phím `V`.
- **3rd-person**:
  - Camera sau lưng và trên drone (~14 m sau, ~5 m trên), nhìn theo hướng bay.
  - Khi đã khoá mục tiêu: camera nằm trên đường thẳng mục tiêu → drone, phía sau drone, nhìn qua drone về mục tiêu. Đây là "zoom vào" sau 4 s ở B1; chuyển khung mượt trong ~1.5 s.
  - Drone model luôn hiện ở view này.
  - Không zoom, không pan.
- **FPV**:
  - Camera ở mũi drone. Ẩn thân drone; 2 cánh quạt trước gắn vào camera (view-model), quay, hiện ở 2 góc trên.
  - Có gimbal tilt: khi đã khoá mục tiêu, drone quay mũi và camera nghiêng về mục tiêu; khi tuần tra thì nhìn thẳng, chúc 10°.
  - Zoom theo nấc 1× → 3× → 10× bằng phím `Z` hoặc wheel. FOV ngang 95° / 3 / 10.
- **LIDAR** phát theo hướng drone → điểm ngắm (không phụ thuộc camera).
- **Tham số** (giữ narrative B2 "inconclusive 0.29", B5 MBT 0.91):

  | Tham số | Cũ | Mới |
  |---|---|---|
  | `DETECT_RANGE` | 650 | 350 |
  | `FAR_ORBIT_R` | 600 | 350 |
  | `QUALITY.D_MIN` | 70 | 84 |
  | `QUALITY.D_MAX` | 700 | 400 |
  | `PATROL_SPEED` | 32 | 38 |
  | `B0_TIME` | 11 | 15 |

  Hệ quả: q(350) ≈ 0.16, q(100) ≈ 0.95. Tuyến B0 vẫn đi qua phần lớn tiền tuyến.

- [x] Rig: view THIRD/FPV, cánh quạt FPV, zoom nấc chỉ ở FPV, tilt về mục tiêu
  - `src/game/rig.js`: bỏ chế độ gimbal; `setView('THIRD'|'FPV')`; `aimAt` thành điểm ngắm dùng chung cho FPV tilt, framing 3rd-person và LIDAR; getter `aimDir`; `cycleZoom()`.
  - Prop view-model: 2 rotor (blade quay + đĩa mờ) gắn vào camera; camera được add vào scene.
  - Drone model `world.drone` theo `rig.pos` và yaw; ẩn ở FPV.
- [x] Flow + config: detect 350 m, B1 khung 4 s, tham số mới, HUD
  - B1: hiện bbox ngay khi detect, drone giảm tốc; sau 4 s mới `aimAt(C)` (camera chuyển khung), rồi hiện nút [3D SCAN].
  - Bỏ mọi `setZoom` tự động (B1/B4/B5/B6); `setPan` bỏ; telemetry hiện `VIEW 3RD`/`VIEW FPV` và zoom khi ở FPV.
  - LIDAR `setSource(rig.pos, rig.aimDir)`.
  - Pause: bảng phím có `Z` (zoom FPV).
- [x] World: rừng thưa (~1/5)
  - `src/world/index.js`: rừng 2400 → ~480, cây quanh xe 420 → ~60; giữ 6 cây `target.canopy` che xe.
- [x] Docs + kiểm tra + build dist
  - GDD/narrative: view, zoom nấc, detect 350 m, rừng thưa, bảng tham số. Ghi Q23 vào `04-open-questions.md`.
  - Headless autoplay 1/2 trên dist đủ trace; ảnh B0 3rd, B1 (bbox, chưa khung), B1 +5 s (đã khung), B5_LIDAR, B6, `?view=fpv` (thấy 2 cánh quạt).
  - Log B2 vẫn INCONCLUSIVE, MBT 0.91.

### Mốc M1.3 — Bỏ LIDAR/x-ray, quét nhiệt màu (người dùng góp ý 2026-12-10, lần 3)
Người dùng yêu cầu: bỏ x-ray (bước cuối đã cho thấy xe), bỏ LIDAR, quét nhiệt thêm màu kiểu bức xạ chuyển động.

Quyết định đã chốt: bỏ LIDAR toàn game (B2 = 3D → IR → kết quả); B5 sau tiếp cận tự quét nhiệt (`B5_IR`) rồi phân loại; IR dùng palette ironbow + sóng nhiệt động quanh khoang động cơ + vạch quét. Trọng số mới `W3D 0.45`, `WLD 0`, `WIR 0.40`; `QUALITY` 64/405; `IR_NEAR_ANALYSIS` 5 s. Kết quả: B2 INCONCLUSIVE (best 0.34), MBT 0.91, crewed 0.87.

- [x] Flow/config: bỏ LIDAR/x-ray, state `B5_IR` tự quét nhiệt
  - `flow.js` ORDER mới, `warp`; `main.js` không tạo lidar/xray (file module giữ lại cho `sensors-test`).
- [x] IR ironbow + sóng nhiệt
  - `post.js` hàm `ironbow`, uniform `uSweep`; `ir.js` `setRadiation(center, k)` (bề mặt nóng gợn sóng, vòng nhiệt lan ra).
- [x] Kiểm tra + build dist
  - Headless autoplay 1/2 trên dist 8765: trace đủ, MBT 0.91, crewed 0.87, `#fatal` rỗng; tunnel 200.
- [ ] Docs theo M1.3
  - 03/05/06/07 + Q26 trong `04-open-questions.md`: bỏ LIDAR/x-ray, B5_IR, ironbow, trọng số/bảng state mới.

### Phase 2 — Asset 3D & texture (gate 3)
- [ ] Hero asset: xe tăng
  - Tôi soạn sẵn prompt (text + ảnh tham chiếu vẽ lại) → người dùng generate trên web Meshy/Tripo gói free, chọn bản tốt nhất, tải GLB vào `border-watch/assets/models/` → tôi kiểm tra scale/pivot/tri count, tách vùng nhiệt; nếu chất lượng không đạt, dùng model CC0 (Sketchfab CC0/Quaternius) hoặc nâng cấp `createTank`. Thêm mesh/mask "heat zones" riêng (engine deck, exhaust, road wheels) cho IR. Không có phù hiệu quốc gia.
- [ ] Hero asset: drone
  - Mở rộng `createDrone` hoặc GLB; thêm gimbal camera (điểm gắn camera của game).
- [ ] Môi trường
  - Terrain heightmap procedural (đồi, đường đất), cây/cỏ (`createGrass` + instancing), đá, cột mốc + hàng rào biên, đồn biên (tái dùng `jersey_barrier`, `light_mast`, `barrel`…); texture CC0 từ ambientCG/Poly Haven.
- [ ] Pipeline nạp asset
  - Thêm loader GLB (GLTFLoader từ `three/examples/jsm`) vào registry; `LICENSES.md` đầy đủ.
- [ ] **GATE 3**: trang xem asset (turntable EO + IR preview) để người dùng duyệt.

### Phase 3 — Gameplay trên Three.js (gate 4)
- [ ] Khung game `border-watch/` (index.html, main loop, debug `?beat=B5`, `?seed=`)
- [ ] Camera rail cinematic (spline CatmullRom theo beat) + gimbal pan/zoom nếu GDD chốt
- [ ] Hệ cảm biến: EO, 3D scan (wireframe dựng dần), LIDAR (MeshSurfaceSampler → point cloud + sweep), IR (material override theo nhiệt độ, palette white-hot, noise/blur theo khoảng cách)
- [ ] ATR: bounding box, confidence theo công thức GDD, log phân loại
- [ ] Beat state machine + prompt tiếp cận + nút cảnh báo + debrief
- [ ] HUD DOM (reticle, telemetry, chế độ cảm biến, log, radio subtitle)
- [ ] **GATE 4**: playthrough đầy đủ mọi nhánh.

### Phase 4 — Âm thanh & nhạc (gate 5)
- [ ] Danh sách SFX/nhạc theo beat (từ GDD): rotor hum, gió, beep UI, sweep quét, lock tone, tick đếm ngược, báo động trạm, ambient tension score (không thoại)
- [ ] Nguồn: tổng hợp WebAudio (theo cách catalog `Go` của Saltline) + CC0 (Freesound CC0, Sonniss GDC bundle); nhạc CC0 hoặc tự sinh; ghi license
- [ ] Mixer: bus, ducking khi có báo động/stinger, gắn trigger theo beat
- [ ] **GATE 5**: duyệt mix trong playthrough.

### Phase 5 — Hoàn thiện & kiểm tra cuối
- [ ] Polish (transition, tối ưu FPS, loading), README chạy game
- [ ] Kiểm tra cuối: chạy server, playthrough mọi nhánh, đối chiếu checklist GDD

## Cách kiểm tra
- Phase 0–1: người dùng review tài liệu ở từng gate; mỗi beat trong `03-narrative.md` phải có hàng tương ứng trong GDD và asset list (không beat nào thiếu asset/âm thanh).
- Phase 2+: `cd /Users/quangnguyen/Projects/drone-defense && python3 -m http.server 8000` → mở `http://localhost:8000/saltline-reverse/border-watch/`; console không lỗi; `?beat=Bx` nhảy tới từng beat; đạt FPS mục tiêu trong GDD; mọi file asset có dòng trong `LICENSES.md`.

## Ghi chú thực hiện
- Phase 0: 01–04 viết xong trong `saltline-reverse/docs/border-watch/`; callsign đề xuất WARDEN / KESTREL-3 / BASTION; 15 câu hỏi mở (Q1–Q15) chờ người dùng trả lời ở Gate 1.
- Gate 1 xong: người dùng đổi Q6 (thứ tự quét cố định 3D→LIDAR→IR), Q8 (không rẽ nhánh: prompt chỉ [APPROACH], radio xin phép/cho phép tự chạy), Q11 (toàn bộ tiếng Anh trong game); còn lại theo mặc định. Luồng game giờ tuyến tính — GDD không cần sơ đồ nhánh.
- GDD: chỉnh BASE confidence = 0.15 để khớp narrative (B1 0.15, sau B2 0.29, sau B5 0.80 + template bonus 0.11 = 0.91; crewed 0.86). B1 hiển thị 0.15 (trước là 0.18).
- Asset list gồm prompt Meshy/Tripo + quy trình nhận file vào `border-watch/assets/models/incoming/`; vùng nhiệt ưu tiên proxy mesh nếu model AI là một khối liền.
- Mockup HUD + storyboard giao subagent Sonnet; đã chụp headless Chrome kiểm tra 5 khung hiển thị đúng.
- **Đổi kịch bản sau Gate 1 (Q16–Q18 trong `04-open-questions.md`)**: bỏ vai chỉ huy BASTION/TOC (mục "Chỉ huy TOC" ở bước hồ sơ nhân vật Phase 0 không còn hiệu lực); không thoại/phụ đề/radio; B3 = QTE [APPROACH]/[HOLD] 10 s, hết giờ tự tiếp cận, HOLD → `B3_HOLD` 12 s rồi hỏi lại; B7 = [RAISE ALERT]/[CONTINUE MONITORING] không timeout, CONTINUE → `B7_HOLD` 15 s, RAISE → `B7_ALERT` (báo động trạm + SPOT REPORT). Đã cập nhật 01–07 + mockup. Phase 4 bỏ VO/radio.
- M1: kiểm tự động xong bằng `?autoplay=1|2&sim=1` (headless Chrome, trace đủ 20 state, cả 5 đường lựa chọn) + ảnh chụp từng beat; số liệu khớp GDD (MBT 0.91, crewed 0.86, 148 m). Orbit dùng slant range (đổi ra bán kính ngang). Headless virtual-time không chạy CSS transition/rAF → chế độ `sim` tắt transition, bước thời gian cố định. Còn chờ người dùng chơi thử trên trình duyệt thật.
- Phục vụ bản chơi thử: `node border-watch/build.mjs` gom toàn bộ vào một file `border-watch/dist/index.html`; server 8765 chỉ bind `127.0.0.1` và chỉ phục vụ `dist/` để không lộ `.envrc`/`.git` qua devtunnel.
- M1.1: người dùng đã chơi thử bản M1 và góp ý 6 điểm, xem mục "Mốc M1.1". Bước "Kiểm tra M1" sẽ đánh dấu xong khi hoàn tất M1.1.
- M1.1: đặt `QUALITY.D_MIN` 120 → 70 m để near orbit 100 m vẫn cho q ≈ 0.95, nên MBT giữ 0.91. Crewed lên ≈ 0.89 vì T_app ở 100 m cao hơn; GDD §8 đã sửa theo. `mockups/hud-mockups.html` chưa cập nhật (vẫn là bản 18:41, scanline).
- M1.1 đã làm:
  - X-ray chỉ bật ở B5_3D. Sang B5_LIDAR thì tắt để LIDAR tự cho thấy xe lấp ló qua tán.
  - Point cloud LIDAR vẽ với `depthTest:false` (lớp phủ cảm biến), nếu không điểm trúng xe bị hình EO của tán cây che.
  - Tia beam vẽ từ 55% quãng đường trở đi, nếu không chúng thành màn trắng trước camera.
  - `LIDAR.PASS` 0.75. Occlusion đo được: ~69% ở 100 m, 100% ở 600 m.
  - `dim` khi LIDAR 0.62, khi 3D 0.2.
  - B6 gọi `xray.set(0, true)` trước khi bật IR. Nếu xray trả material sau khi IR đã swap thì cây giữ màu EO.
  - Intro tới B1 ≈ 14 s; tổng lượt chơi nhanh (APPROACH, ALERT) ≈ 84 s thời gian game.
  - Pause chưa kiểm được bằng headless (cần bấm phím), chờ người dùng thử.
- M1.2 đã làm:
  - FPV: cánh quạt chỉ gồm hub, blade bán trong suốt và đĩa mờ. Bản đầu có thanh tay đòn thì thành thanh đen che mép trên.
  - Cánh quạt đặt `irSkip`. Ở IR, mask ống kính làm tối góc nên gần như không thấy.
  - 3rd-person khung mục tiêu: `frameBack` 10, `frameUp` 2.5. Drone đôi khi lệch xuống góc dưới trái khi orbit vì camera bám trễ.
  - LIDAR `setBeamStart`: 0 ở 3rd-person (tia từ drone), 0.55 ở FPV.
  - Lượt chơi nhanh ≈ 91 s thời gian game; phát hiện ở giây ~18.
  - FPV 1× ở B6 thì xe rất nhỏ; người chơi dùng `Z` để zoom 3× hoặc 10×. Không còn auto-zoom.
- M1.3: B2 log sau 3D là "CONF 0.27", sau IR "INCONCLUSIVE BEST 0.34" (trước là 0.29, do trọng số đổi). Ironbow nhìn tím đậm ở nền lạnh, xe + vòng nhiệt đỏ-cam nổi rõ.
- GDD: marker B6 hiện nhiệt nguồn ước tính (78/64 °C) sau hiệu chỉnh khí quyển, độ sáng ảnh theo T_app; giờ game bắt đầu 18:41:00; phím `X` = nút phụ của lựa chọn, `F1` ẩn HUD.
