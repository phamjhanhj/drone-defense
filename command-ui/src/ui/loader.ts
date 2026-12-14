/**
 * Màn hình loading — theo `#load` của rassvet-tracker (`eovi-demo/index.html` + styles `#load`): tên app, dòng trạng thái,
 * thanh tiến độ. Che bản đồ tới khi globe đã vẽ xong tile nền (hàng đợi tile rỗng + `globe.tilesLoaded`), có hạn chờ.
 */
import type { Viewer } from 'cesium';

const $ = (id: string) => document.getElementById(id);

export const loader = {
  set(msg: string, frac?: number) {
    const m = $('load-msg'), b = $('load-bar');
    if (m) m.textContent = msg;
    if (b && frac !== undefined) b.style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
  },
  /** Chờ tile nền tải xong (tối đa `timeoutMs`); cập nhật thanh tiến độ theo hàng đợi tile. */
  waitTiles(viewer: Viewer, from = 0.4, timeoutMs = 9000): Promise<void> {
    return new Promise((resolve) => {
      const globe = viewer.scene.globe;
      let maxQ = 1, settled = 0, done = false;
      const finish = () => {
        if (done) return;
        done = true;
        off();
        clearTimeout(timer);
        loader.set('SẴN SÀNG', 1);
        resolve();
      };
      const off = globe.tileLoadProgressEvent.addEventListener((q: number) => {
        maxQ = Math.max(maxQ, q);
        loader.set(`TẢI BẢN ĐỒ NỀN · ${q} TILE`, from + (1 - from) * (1 - q / maxQ));
      });
      // cần vài frame liên tiếp đã tải xong (lúc khởi động hàng đợi có thể rỗng trước khi camera yêu cầu tile)
      const check = viewer.scene.postRender.addEventListener(() => {
        if (globe.tilesLoaded) { if (++settled > 8) { check(); finish(); } } else settled = 0;
      });
      const timer = setTimeout(() => { check(); finish(); }, timeoutMs);
    });
  },
  done() {
    const el = $('load');
    if (!el) return;
    el.classList.add('done');
    setTimeout(() => el.remove(), 800);
  },
  fail(msg: string) {
    loader.set(msg);
    $('load')?.classList.add('fail');
  },
};
