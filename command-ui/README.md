# Swarm Command — giao diện chỉ huy drone

Bản đồ địa cầu 3D (CesiumJS) hiển thị đội drone đang bay, các khu vực giám sát và thông số từng drone.
Phần bản đồ tái dùng từ rassvet-tracker (`eovi-demo`): viewer Cesium + nền Esri Dark Gray + nền dự phòng Natural Earth,
cấu hình Vite copy asset Cesium, design token CSS, mẫu billboard/label theo trạng thái.

Dữ liệu hiện là **giả lập trong trình duyệt** (`src/sim/droneSim.ts`), không cần backend hay API key.
Các khu vực giám sát mẫu tập trung ở **Ukraine** (`src/data/zones.ts`, vị trí minh hoạ): mở app thấy địa cầu rồi tự bay về toàn cảnh Ukraine.

Lấy thêm từ eovi-demo: ranh giới Ukraine + 27 oblast (`src/data/ua-admin.json`, geoBoundaries ADM1 — © OpenStreetMap
contributors, ODbL; credit hiện ở góc bản đồ), hiệu ứng `fx` (xung lan toả ở căn cứ, chấm dữ liệu chạy trên đường truyền),
model GLB `drone.glb` / `hexacopter.glb` (`public/models`) hiện khi camera gần (< 40 km).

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

## Thao tác

- Top bar: ô **UAV ĐANG BAY** (đang bay / tổng), số theo trạng thái (bấm để lọc, đồng thời là chú giải màu), khu vực có drone đang bay, cảnh báo (bấm để tới drone có cảnh báo nặng nhất), giờ UTC; nút **UA** = toàn cảnh Ukraine, nút ◍ = toàn địa cầu.
- Đường truyền căn cứ → drone (nét đứt, màu theo chất lượng link) hiện cho drone đang chọn hoặc mọi drone của khu vực đang lọc.
- Bản đồ: click drone = chọn; double-click = follow; click vùng khu vực = bay tới + lọc danh sách. `Esc` bỏ chọn.
- Nút **LỚP** (top bar): bảng bật/tắt + chỉnh độ mờ từng lớp (ranh giới, oblast, thành phố, khu vực, vòm sóng, độ phủ, vệt bay, đường truyền, vết quét); chọn nền **Tự động** (nền tối khi xa, hoà dần sang ảnh vệ tinh Esri World Imagery khi zoom gần) / Tối / Vệ tinh / **Ban đêm** (NASA Black Marble); độ sáng nền; **địa hình 3D** (ArcGIS World Elevation, mặc định tắt). Lưu ở localStorage (`swarm.layers.v1`), nút ĐẶT LẠI để về mặc định.
- **Vòm phạm vi sóng** quanh mỗi căn cứ (bán kính = `radioRangeM` của khu vực); vòng viền đổi vàng/đỏ khi có drone ở rìa/ngoài tầm. RSSI giả lập giảm theo khoảng cách tới căn cứ; cảnh báo "Gần rìa / Ngoài vùng phủ sóng".
- **Thanh thời gian** (đáy màn hình): tua lại lịch sử bay 60 phút gần nhất — ▶/❚❚, tốc độ 1/4/16/60×, ⏪ 1′, kéo slider, nút LIVE. Phím tắt: `Space` phát/dừng, `←/→` lùi/tiến 10 s, `L` về LIVE. Khi đang REPLAY giao diện chuyển viền vàng.
- **Độ phủ** (lớp "Độ phủ quét", mặc định tắt): Web Worker (`src/coverage/`) tính % diện tích khu vực đã được quét trong 15 phút gần nhất (lưới 500 m), tô xanh chỗ đã quét / đỏ nhạt chỗ trống; % hiện trên nhãn khu vực và danh sách khu vực. Đi theo thời điểm đang xem khi REPLAY.
- Màn hình loading khi khởi động (chờ tile nền đầu tiên).
- Cột phải: thẻ drone đang chọn (toạ độ, độ cao, tốc độ, hướng, pin, tín hiệu, GPS, nhiệt độ, nhiệm vụ, khu vực, cảnh báo; nút FOLLOW / ZOOM), danh sách khu vực giám sát, danh sách drone có lọc theo khu vực và trạng thái.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/map/viewer.ts` | Cesium viewer (rút gọn từ eovi-demo), view mở đầu, giới hạn zoom |
| `src/data/` | kiểu `Drone`, `Zone`, `DroneSource`; khu vực mẫu (`zones.ts`) |
| `src/sim/` | giả lập (`droneSim.ts`), store telemetry + nội suy + cảnh báo (`store.ts`), test |
| `src/layers/` | lớp drone (icon / model 3D, nhãn, vệt bay, vết cảm biến, đường truyền), lớp khu vực, lớp địa lý Ukraine (`geoLayer.ts`), hiệu ứng `fx.ts` |
| `src/ui/` | top bar, thẻ drone, danh sách khu vực/drone, bảng lớp (`layerPanel.ts`), thanh thời gian (`timeline.ts`), loading (`loader.ts`) |
| `src/layers/layerState.ts` | trạng thái bật/tắt + độ mờ lớp, nền, địa hình (localStorage) |
| `src/layers/domeLayer.ts`, `coverageLayer.ts` | vòm phạm vi sóng; lớp độ phủ (gọi worker) |
| `src/coverage/` | tính độ phủ (`compute.ts`, `worker.ts`) + test |
| `src/core.ts` | bus sự kiện + trạng thái chọn/lọc |

## Nối nguồn dữ liệu thật

Viết một lớp implements `DroneSource` (`src/data/types.ts`) — ví dụ đọc WebSocket/MQTT rồi gọi `onUpdate(drones)` mỗi lần có
telemetry — và thay `new DroneSim(...)` trong `src/app.ts`. Nếu tần số khác 1 Hz, đặt `store.period` (ms) cho nội suy.

## Lưu ý

Tile Esri không token có rủi ro bản quyền (như eovi-demo đã nêu); dùng thật thì đổi sang nguồn tile có giấy phép.
