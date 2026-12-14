# Drone Defense

Dự án demo và nghiên cứu về **điều khiển bầy drone (swarm control)** trong quốc phòng và an ninh.

**Demo trực tuyến:** https://phamjhanhj.github.io/drone-defense/

## Thành phần

| Thư mục | Nội dung |
|---|---|
| [`command-ui/`](command-ui/README.md) | **Swarm Command**: giao diện chỉ huy bản đồ địa cầu 3D (CesiumJS + Vite + TypeScript), dữ liệu drone giả lập trong trình duyệt. Đây là trang chủ của GitHub Pages. |
| [`saltline-reverse/border-watch/`](saltline-reverse/border-watch/README.md) | **Border Watch**: game bay góc nhìn drone (three.js), được `command-ui` nhúng qua nút **▶ XEM TRỰC TIẾP**. |
| [`saltline-reverse/fresh-map/`](saltline-reverse/fresh-map) | Phụ thuộc `three` để bundle Border Watch. |
| [`research/swarm-control/`](research/swarm-control/README.md) | Nghiên cứu nguồn mở về swarm control (quốc phòng, logistics, nông nghiệp...). |
| [`PROPOSAL.md`](PROPOSAL.md) | Đề xuất dự án. |

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
# 1. Dựng Border Watch (command-ui nhúng bản dist/ của nó)
(cd saltline-reverse/fresh-map && npm ci)
cd saltline-reverse/border-watch
npm ci
node tools/prep-assets.mjs
node tools/fetch-polyhaven.mjs
node build.mjs
cd ../..

# 2. Chạy command-ui
cd command-ui
npm ci
npm run dev        # http://localhost:5173
```

Build bản production: `npm run build && npm run preview` (http://localhost:4173) trong `command-ui/`.
Kiểm tra: `npm run typecheck`, `npm test`. Tham số URL và chi tiết giao diện xem [`command-ui/README.md`](command-ui/README.md).

Nếu chưa dựng Border Watch, command-ui vẫn chạy, chỉ là nút xem trực tiếp báo "CHƯA CÓ BẢN BORDER WATCH".

## GitHub Pages

Trang được deploy tự động bằng [`.github/workflows/pages.yml`](.github/workflows/pages.yml) mỗi khi push lên `main`
(hoặc chạy tay ở tab **Actions → Deploy to GitHub Pages → Run workflow**).

Workflow làm theo thứ tự:

1. `npm ci` trong `saltline-reverse/fresh-map` (lấy `three`).
2. Dựng Border Watch (`prep-assets`, `fetch-polyhaven`, `build.mjs`) ra `saltline-reverse/border-watch/dist`.
3. Dựng `command-ui` bằng `npm run build`. `vite.config.ts` chép `border-watch/dist` vào `<base>border-watch/`.
4. Upload `command-ui/dist` và deploy lên Pages.

| URL | Nội dung |
|---|---|
| `https://phamjhanhj.github.io/drone-defense/` | command-ui |
| `https://phamjhanhj.github.io/drone-defense/border-watch/` | Border Watch (bản nhúng) |

**Thiết lập một lần:** vào **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Ghi chú:
- Vite dùng `base: './'` nên trang chạy được dưới đường dẫn con `/drone-defense/`.
- `dist/` bị gitignore; mọi thứ được dựng lại trong CI, không cần commit bản build.
- Đổi tên repo thì URL đổi theo, không cần sửa code.
- Repo cũng có `.gitlab-ci.yml` cho GitLab Pages (deploy trang chọn demo ở `index.html` gốc, không phải command-ui).

## Bí mật và biến môi trường

`.envrc` (direnv, chứa API key) **không được commit** và nằm trong `.gitignore`. Không đặt key vào repo; GitHub push protection sẽ chặn push nếu có.

## Tài liệu nghiên cứu

Khảo sát nguồn mở về swarm control, tập trung quốc phòng và an ninh: xem [`research/swarm-control/`](research/swarm-control/README.md),
bản chính là [`02-quoc-phong-va-an-ninh.md`](research/swarm-control/02-quoc-phong-va-an-ninh.md).
