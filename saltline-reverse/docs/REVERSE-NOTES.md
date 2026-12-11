# Saltline reverse — ghi chú kỹ thuật

## Mục tiêu & phạm vi

Workspace này reverse phần **asset + nội dung** của `saltline/index.html` để có một bản đồ đi lại được:

- Có: renderer/post FX, materials + texture sinh procedural, level/container/shed/quay/backdrop/ground, collision + nav grid, input, player controller, audio (tùy chọn).
- Không có: AI gull/hound, combat, weapon viewmodel, HUD/mission/menu, tương tác relay/extraction.

Không copy 1.4 MB bundle vào workspace. `src/loader.js` fetch bản gốc, cắt `<style>` + `<script>`, thay câu lệnh boot cuối bằng đoạn expose, rồi inject lại. Mọi mã nội bộ đã minify vì thế được gọi qua `window.__SL` với tên gọi rõ nghĩa (`__SL.level`, `__SL.physics`, ...). `src/main.js` là boot/loop viết lại từ đầu.

## Chạy

```bash
cd /Users/quangnguyen/Projects/drone-defense
python3 -m http.server 8000
# mở http://localhost:8000/saltline-reverse/
```

Bắt buộc chạy qua HTTP (loader dùng `fetch('../saltline/index.html')`; `file://` sẽ bị chặn).

Query hữu ích:

| Tham số | Tác dụng |
|---|---|
| `?q=low` | preset chất lượng thấp (texture 512, shadow 2048, planar 0) |
| `?seed=4207` | seed RNG, map lặp lại được |
| `?start=x,y,z,yaw` | đặt lại vị trí spawn (mặc định `-32,0,6,-1.5708`) |
| `?audio=1` | bật audio tổng hợp WebAudio; cần click chuột để resume |
| `?nohud=1` | ẩn overlay debug góc trái |

Điều khiển: WASD đi, chuột nhìn, Shift chạy, Space nhảy, C crouch, click capture chuột, Esc thoát capture.

## Bản đồ module trong bundle gốc

| Tên minify | Chức năng | Dòng trong `saltline/index.html` |
|---|---|---|
| `lt` | namespace THREE (bundle ~1.1 MB) | 349–4180 |
| `dr` | stub factory cho mọi module | 4180 |
| `Dy`, `il`, `zy`, `Pr`, `Zn/bi/Fo/sl/kn` | event bus, seeded RNG, auto-quality, toán | 4180 |
| `Hg` | renderer + pipeline post/sky/AgX | 4733 (shader 4196, 4338) |
| `Gg` | materials & texture procedural | 5442 (generator ~5442–5680) |
| `d3` | physics: AABB, raycast, LOS, capsule, nav grid | 5442 |
| `ob`, `hR`, `ab`, `cb` | level builder, container rows, shed, quay | 5442 |
| `C1` | level assembly (trả `root/playerStart/objectives/...`) | 5442 |
| `pv`/`Eb` | backdrop: crane, tàu, thuyền, bầu trời | 5463 |
| `O1` | ground: asphalt ướt, vũng nước, reflection | 5814 |
| `Cf` | FX pool: tracer, khói, va chạm, mảnh vỡ | 5928 |
| `c_`/`u_`, `Go` | audio WebAudio + catalog âm | 5928 |
| `v_`, `x_` | input (kb/mouse/touch/gamepad), player movement | 5928 |
| `Em` | AI gull/hound (bỏ qua) | 6054 |
| `hM` | HUD DOM (bỏ qua) | 6076 |
| `pM` | menu + settings panel (bỏ qua) | 6099 |
| `mM`, `QC` | game flow, boot loader gốc (viết lại) | 6182 |

## Asset / nội dung đã giải mã

### Thế giới & nav

- `oi`: bounds `min(-40,0,-30)`, `max(40,30,30)`; `groundY=0`, `seaY=-1.6`, `quayX=30` (ranh giới bờ/nước).
- Nav grid: ô `0.5 m`, x `[−40, 31]`, z `[−32, 30]` → `142 × 124` ô.
- Spawn mặc định `(-32, 0, 6)`, yaw `−π/2` (nhìn về phía bến).
- Player: eye `1.68` (crouch `1.05`), radius `0.32`, height `1.8`, FOV `74`.
- Physics API: `addBox(min,max,opts)`, `raycast(origin,dir,maxDist)`, `lineOfSight(a,b)`, `groundHeight(x,z,cap)`, `moveCapsule(pos,vel,dt,radius,height)`, `nav.isWalkable/findPath/randomPoint`, `build()`.
- Collider được đăng ký bởi `ob()` (level), `cb()` (quay) và backdrop; `build()` chỉ nên gọi sau khi các module đó chạy xong.

### Bản đồ

- Khu yard có các dãy container stack tại `z = −5.12, 2.08, 9.92, 12.42, 20.12, 22.62`, với màu/loại được hard-code trong `hR()` (`green/grey/orange/blue/white/teal/red/yellow`, `reefer`, `hc`).
- Nhà kho (shed) dựng trong `ab()` với sàn epoxy, mái corrugated, cột thép; bounds nằm ở `no` (`X0/X1/Z0/Z1/EAVE/RIDGE/FLOOR`).
- Quay/cầu tàu dựng trong `cb()`, `lb = {X:30, LADDER_Z:20, RAILS:[18.5,28.5], Z0:-30, Z1:28}`; có collider `playerOnly` cho phần cầu.
- Backdrop (`Eb`) gồm cần cẩu, tàu, thuyền, cột đèn, dây cáp; phần lớn chỉ là visual.
- Relay A ở `(1.5, 0, 7.5)`; relay B/C lấy từ `ab()`/`cb()`; extraction gần `(29, 0, z)`. Trong workspace này chúng chỉ là object tĩnh — không có cắt relay hay kết thúc mission.
- Surface trả về `concrete | metal | wood | water | rubber` để audio bước chân/va chạm chọn sample.

### Texture / material

`Gg()` sinh mọi texture bằng canvas lúc boot (không file ảnh, không fetch mạng): concrete/asphalt, sơn cũ, steel galvanised/worn/dark, gỉ, ván gỗ, nhựa đường ướt, vũng nước, decal/label (chữ trên container). Có patch `onBeforeCompile` cho roughness/normal theo noise 3D + rain wetness; `mats.update(dt)` cập nhật uniform thời gian/ướt. Chạy `?q=low` nếu máy yếu — khác biệt nằm ở kích thước atlas và số bước volumetric.

### Audio

`Go` là catalog (~30 tên): `rifle_shot`, `rifle_tail_out/in`, `rifle_dry`, `reload_magout/magin/bolt`, `shell_bounce`, `step_concrete/water/metal`, `land`, `jump`, `hurt`, `ear_ring`, `impact_metal/concrete/wood/water/enemy/glass`, `gull_*`, `hound_*`, v.v. Mỗi âm có generator riêng (`KR`, `QR`, ...) chạy trên `AudioContext`, có bus `near/world/dry`, priority, rolloff. `u_` tạo buffer sẵn lúc boot, `setVolume/setPaused/setIntensity` và `debug()` để kiểm tra. Workspace dùng stub audio mặc định; thêm `?audio=1` để nạp module thật.

## Cố tình bỏ qua

- `dm()` — viewmodel súng PAC9 (~14 KB) và animation ADS/reload.
- `Em()` + `zv()` — AI, token perception, LOS, explosion damage.
- `Cf()` — FX pool; bỏ để giảm tải, stub lấy chỗ.
- `hM()/pM()/mM()` — HUD, menu, mission flow (relay/wave/extraction).
- CSS của HUD/menu vẫn được inject, nhưng không có DOM tương ứng trừ overlay `#probe`.

## Giới hạn cần biết

- Không có sourcemap: tên hàm/biến trong bundle là minify; bảng trên là kết quả đối chiếu qua boot loader + stub factory, không phải tên file gốc. Chỉ có một comment gốc còn lại: `game/ui.css` ở dòng 8.
- Loader thay đúng chuỗi `QC().catch(i=>bM(i&&i.stack||i));`. Nếu bản gốc đổi dòng cuối, loader sẽ ném lỗi có chủ đích thay vì chạy nhầm game gốc.
- Bundle gốc tự cài window.onerror + chặn console.error để ghi `window.__errors`; giữ nguyên hành vi này, xem lỗi qua `window.__errors` / `#fatal`.
- Lần load đầu có thể mất vài giây do sinh texture; đây là chi phí của việc không có asset file.
