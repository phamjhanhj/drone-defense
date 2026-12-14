# Swarm Command — giao diện chỉ huy drone

Bản đồ địa cầu 3D (CesiumJS) hiển thị đội drone đang bay, các khu vực giám sát và thông số từng drone, theo kiểu
"Mission Control" (nền xám than, panel kính, một màu nhấn cam).
Phần bản đồ tái dùng từ rassvet-tracker (`eovi-demo`): viewer Cesium + nền Esri Dark Gray + nền dự phòng Natural Earth,
cấu hình Vite copy asset Cesium, mẫu billboard/label theo trạng thái.

Dữ liệu hiện là **giả lập trong trình duyệt** (`src/sim/droneSim.ts`), không cần backend hay API key.
Các khu vực giám sát mẫu tập trung ở **Ukraine** (`src/data/zones.ts`, vị trí minh hoạ): mở app thấy địa cầu rồi tự bay về toàn cảnh Ukraine.

Lấy thêm từ eovi-demo: ranh giới Ukraine + 27 oblast (`src/data/ua-admin.json`, geoBoundaries ADM1 — © OpenStreetMap
contributors, ODbL; credit hiện ở góc bản đồ), hiệu ứng `fx` (xung lan toả ở căn cứ, chấm dữ liệu chạy trên đường truyền).
Mọi UAV dùng chung model máy bay `public/models/drone.glb`, hiện khi camera gần (< 40 km); xa hơn là icon.

## Chạy

```bash
npm install
npm run dev          # http://localhost:5173
npm run build && npm run preview   # http://localhost:4173
npm run typecheck
npm test
```

Query:
- `?drones=N` — số drone giả lập (1…200, mặc định 18)
- `?intro=0` — bỏ cảnh mở đầu, vào thẳng toàn cảnh Ukraine
- `?seed=S` — seed giả lập
- `?zone=Z1` — mở sẵn một khu vực
- `?select=D01` — chọn sẵn một drone

## Giao diện

- **Thanh trên cùng:** MISSION / AIRCRAFT / STATUS / PHASE / LINK / số UAV đang bay / MISSION TIME theo UAV đang chọn (hoặc toàn đội), cảnh báo (bấm để tới drone có cảnh báo), giờ UTC; nút **UA** = toàn cảnh Ukraine, ◍ = toàn địa cầu, **LỚP** = bảng lớp.
- **Cột trái:** FLEET LIST (lọc theo khu vực và trạng thái), LIVE TELEMETRY (tốc độ, độ cao, pin, RSSI kèm đường nhỏ), POWER.
- **Cột phải:** MISSION STATUS (vòng tiến độ), FLIGHT MODE, LAUNCH & RETRIEVAL (la bàn, gió), NAVIGATION, thẻ UAV (FOLLOW / ZOOM, **XEM TRỰC TIẾP**, cảnh báo). Chưa chọn UAV thì hiện danh sách khu vực giám sát + độ phủ.
- **Bản đồ:** click drone = chọn và camera tự bám gần (chase); double-click = bám; click khu vực = bay tới + lọc danh sách; `Esc` bỏ chọn.
  Với UAV đang chọn: model 3D, chùm nón quét + đĩa quét, dải đã quét theo vệt bay, đường bay LAUNCH → WP → RTB nét đứt kèm nhãn (`layers/missionLayer.ts`), thẻ callout nổi (UAV / khu vực / LAUNCH SITE / WEATHER MONITORING, `ui/mapCallouts.ts`).
- **Đường truyền** căn cứ → drone (nét đứt, màu theo chất lượng link) hiện cho drone đang chọn hoặc mọi drone của khu vực đang lọc.
- **Bảng LỚP:** bật/tắt + độ mờ từng lớp (ranh giới, oblast, thành phố, khu vực, vòm sóng, độ phủ, thời tiết, vệt bay, đường truyền, vùng quét, xung đột bay); nền **Tự động** / Tối / Vệ tinh / **Ban đêm**; **địa hình 3D** (ArcGIS World Elevation, mặc định tắt). Lưu ở localStorage (`swarm.layers.v1`).
- **Vòm phạm vi sóng** quanh mỗi căn cứ (`radioRangeM`); RSSI giả lập giảm theo khoảng cách; cảnh báo "Gần rìa / Ngoài vùng phủ sóng".
- **MISSION TIMELINE** (đáy): biểu đồ cột độ cao trung bình của đội + tua lại 60 phút gần nhất — ▶/❚❚, 1/4/16/60×, ⏪ 1′, kéo thanh, LIVE. Phím tắt: `Space`, `←/→` lùi/tiến 10 s, `L` về LIVE. REPLAY đổi viền sang vàng.
- **Độ phủ** (lớp "Độ phủ cảm biến", mặc định tắt): Web Worker (`src/coverage/`) tính % diện tích khu vực đã quét trong 15 phút gần nhất (lưới 500 m); % hiện ở danh sách khu vực và callout.
- **Cảnh báo:** nút CẢNH BÁO mở Trung tâm cảnh báo. CPA 30 giây, ngưỡng 300 m ngang / 60 m đứng; drone có ID lớn hơn tự tăng độ cao 80 m trong 60 giây. Gió thay đổi chậm theo khu vực, làm trôi quỹ đạo và tăng tiêu hao pin.

Lệnh điều khiển (RTB, giữ vị trí, bay tới điểm…) hiện **không có giao diện**; logic vẫn còn ở `src/data/commands.ts`
(`validate`, giới hạn) và `DroneStore.send` → `DroneSim.send`, có test. Nối hệ thật chỉ cần thay `DroneSource.send` (`src/data/types.ts`).

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `src/app.ts`, `src/main.ts` | khởi tạo: viewer, lớp, giao diện, camera, nhập liệu bản đồ |
| `src/core.ts` | bus sự kiện + trạng thái chọn / bám / lọc |
| `src/map/viewer.ts` | Cesium viewer, nền, địa hình, giới hạn zoom |
| `src/data/` | kiểu `Drone` / `Zone` / `DroneSource`, khu vực mẫu, lệnh + `validate`, thành phố, ranh giới UA |
| `src/sim/` | giả lập (`droneSim.ts`), store + nội suy (`store.ts`), cảm biến, xung đột, thời tiết, trung tâm cảnh báo, test |
| `src/layers/` | lớp Cesium: drone, nhiệm vụ, khu vực, vòm sóng, độ phủ, xung đột, thời tiết, địa lý; `layerState.ts` (bật/tắt, localStorage), `fx.ts` |
| `src/coverage/` | tính độ phủ (`compute.ts`, `worker.ts`) + test |
| `src/ui/` | top bar, cột trái/phải (`dronePanel.ts`, `droneList.ts`, `telemetryPanel.ts`, `missionWidgets.ts`, `droneCard.ts`), `borderWatch.ts` (overlay iframe), callout, timeline, bảng lớp / cảnh báo, loading |

## Xem trực tiếp Border Watch

Chọn một UAV → nút **▶ XEM TRỰC TIẾP** ở thẻ UAV (cột phải) mở BORDER WATCH trong overlay toàn màn hình.
Hover/focus nút = tải trước "vỏ" (`index.html?beat=INGRESS` + `manifest.json`, ~1.1 MB); khi bấm hiện loading ngắn rồi gắn iframe.
`beat=INGRESS` bỏ màn START MISSION để vào thẳng cảnh bay (bỏ query trong `ui/borderWatch.ts` nếu muốn giữ màn chờ).
Bản thân game tự nạp model/texture/HDRI (`assets/`, ~44 MB) với thanh `LOADING ASSETS` riêng trước khi chạy —
không fetch lại asset ở host. Đóng bằng nút **✕ ĐÓNG** (hoặc `Esc` khi focus không nằm trong iframe; trong game `Esc` là pause).
Âm thanh trong game chỉ bật sau lần click/phím đầu tiên trong iframe (chính sách autoplay của trình duyệt).

`vite.config.ts` dùng `vite-plugin-static-copy` để phục vụ nguyên `../saltline-reverse/border-watch/dist` tại
`<base>border-watch/` ở cả `dev` và `build` (cùng URL, không cần copy thủ công vào `public/`). Vì `dist/` được gitignore,
cần dựng trước khi chạy app lần đầu hoặc sau khi sửa game:

```bash
npm run bw:build   # bundle index.html (cần three ở ../fresh-map/node_modules)
# nếu chưa có dist/assets/: (cd ../saltline-reverse/border-watch && node tools/prep-assets.mjs && node tools/fetch-polyhaven.mjs)
```

Nếu thiếu bản dựng, overlay báo "CHƯA CÓ BẢN BORDER WATCH" thay vì hiện trang lỗi.

## Nối nguồn dữ liệu thật

Viết một lớp implements `DroneSource` (`src/data/types.ts`) — ví dụ đọc WebSocket/MQTT rồi gọi `onUpdate(drones)` mỗi lần có
telemetry — và thay `new DroneSim(...)` trong `src/app.ts`. Nếu tần số khác 1 Hz, đặt `store.period` (ms) cho nội suy.

## Lưu ý

Tile Esri không token có rủi ro bản quyền (như eovi-demo đã nêu); dùng thật thì đổi sang nguồn tile có giấy phép.
Cảnh báo và thời tiết là dữ liệu demo trong trình duyệt, không kết nối drone thật. Tile Esri/ArcGIS cần mạng; không dùng API key.

## Gợi ý phát triển tiếp

- Gắn lại giao diện lệnh điều khiển (logic đã có sẵn).
- Adapter MAVLink/WebSocket thay `DroneSim` sau khi có môi trường thiết bị kiểm thử.
- Phân quyền người vận hành, nhật ký kiểm toán; tích hợp ADS-B; bản đồ offline; báo cáo ca trực.
