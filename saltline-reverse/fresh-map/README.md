# Fresh map — asset sinh bằng code

Map dựng lại từ số 0 bằng `three` npm. Không file `.glb/.obj/.png` nào được chuẩn bị thủ công:
texture vẽ bằng canvas lúc chạy, model mới sinh từ primitive.

## Chạy

Từ thư mục gốc `drone-defense`:

```bash
python3 -m http.server 8000
# http://localhost:8000/saltline-reverse/fresh-map/
```

`three` đã cài trong `node_modules` (import map trong `index.html`). Không cần bundler.
`?seed=4207` để map lặp lại, `?start=x,y,z` để đặt spawn (y = chiều cao chân, thường 0).

## Cấu trúc

| File | Vai trò |
|---|---|
| `src/world/map.js` | Dựng ground/container/shed/quay/lights, đặt asset, trả colliders + spawn |
| `src/controls.js` | FPS controller tự viết: WASD, mouse look, jump, crouch, AABB collision |
| `src/assets/procedural.js` | `createTank`, `createDrone`, `createGrass` — mỗi asset là một hàm |
| `src/assets/exported.js` | Đọc `../assets/*.json` (từ Saltline) → mesh/material/texture |
| `src/assets/registry.js` | Registry: thêm asset mới chỉ cần đăng ký ở đây |
| `src/textures.js` | Canvas texture: asphalt, corrugated, metal/rust, blade |
| `src/rng.js` | RNG deterministic |

## Thêm model mới (ví dụ xe tăng/drone/cỏ)

1. Viết hàm `createFoo(THREE, opts)` trong `src/assets/procedural.js`, trả `THREE.Group`/`Mesh`.
   Nếu có animation, gắn `obj.userData.update = (dt, t) => {...}`.
2. Thêm `foo: createFoo` vào `factories` trong `src/assets/registry.js`.
3. Gọi `await createAsset('foo', { seed, ... })` trong `map.js`, đặt position, thêm collider nếu cần.

Không cần export, không cần file model. Muốn dùng asset có sẵn của Saltline thì dùng tên trong `exported`
(`barrel`, `forklift`, `crate_wood`, ...) — các JSON đó nằm ở `saltline-reverse/assets/` và được tạo lại bằng:

```bash
cd ../ && node tools/export-assets.mjs
```

## Giới hạn đã biết

- Asset export chỉ giữ base material (color/roughness/metalness/map). Shader `onBeforeCompile`
  của Saltline (gỉ, ướt, nháy đèn) không serialize được — look sẽ đơn giản hơn bản gốc.
- Instanced mesh trong payload export chưa giữ ma trận từng instance (chỉ dùng cho asset dạng group).
- Map mới là bản dựng lại từ tọa độ trong `../docs/REVERSE-NOTES.md`, không phải bản đồ y hệt Saltline.
- Ánh sáng/post FX viết lại đơn giản; không dùng pipeline AgX/bloom của bản gốc.
