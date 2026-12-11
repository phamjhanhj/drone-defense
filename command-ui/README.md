# Swarm Command — giao diện chỉ huy drone

Bản đồ địa cầu 3D (CesiumJS) hiển thị đội drone đang bay, các khu vực giám sát và thông số từng drone.
Phần bản đồ tái dùng từ rassvet-tracker (`eovi-demo`): viewer Cesium + nền Esri Dark Gray + nền dự phòng Natural Earth,
cấu hình Vite copy asset Cesium, design token CSS, mẫu billboard/label theo trạng thái.

Dữ liệu hiện là **giả lập trong trình duyệt** (`src/sim/droneSim.ts`), không cần backend hay API key.

## Chạy

```bash
npm install
npm run dev          # http://localhost:5173
npm run build && npm run preview   # http://localhost:4173
npm run typecheck
npm test
```

Query:
- `?drones=N` — số drone giả lập (1…200, mặc định 14)
- `?seed=S` — seed giả lập
- `?zone=Z1` — mở sẵn một khu vực
- `?select=D01` — chọn sẵn một drone

## Thao tác

- Top bar: ô **UAV ĐANG BAY** (đang bay / tổng), số theo trạng thái (bấm để lọc, đồng thời là chú giải màu), khu vực có drone đang bay, cảnh báo (bấm để tới drone có cảnh báo nặng nhất), giờ UTC, ⌂ về toàn cảnh.
- Bản đồ: click drone = chọn; double-click = follow; click vùng khu vực = bay tới + lọc danh sách. `Esc` bỏ chọn.
- Cột phải: thẻ drone đang chọn (toạ độ, độ cao, tốc độ, hướng, pin, tín hiệu, GPS, nhiệt độ, nhiệm vụ, khu vực, cảnh báo; nút FOLLOW / ZOOM), danh sách khu vực giám sát, danh sách drone có lọc theo khu vực và trạng thái.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/map/viewer.ts` | Cesium viewer (rút gọn từ eovi-demo), view mở đầu, giới hạn zoom |
| `src/data/` | kiểu `Drone`, `Zone`, `DroneSource`; khu vực mẫu (`zones.ts`) |
| `src/sim/` | giả lập (`droneSim.ts`), store telemetry + nội suy + cảnh báo (`store.ts`), test |
| `src/layers/` | lớp drone (icon, nhãn, vệt bay, vết cảm biến) và lớp khu vực |
| `src/ui/` | top bar, thẻ drone, danh sách khu vực/drone |
| `src/core.ts` | bus sự kiện + trạng thái chọn/lọc |

## Nối nguồn dữ liệu thật

Viết một lớp implements `DroneSource` (`src/data/types.ts`) — ví dụ đọc WebSocket/MQTT rồi gọi `onUpdate(drones)` mỗi lần có
telemetry — và thay `new DroneSim(...)` trong `src/app.ts`. Nếu tần số khác 1 Hz, đặt `store.period` (ms) cho nội suy.

## Lưu ý

Tile Esri không token có rủi ro bản quyền (như eovi-demo đã nêu); dùng thật thì đổi sang nguồn tile có giấy phép.
