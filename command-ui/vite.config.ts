import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

// Theo mẫu cesium-vite-example: copy asset tĩnh của Cesium (Workers, Assets, Widgets, ThirdParty)
// vào thư mục `cesiumStatic/` và báo cho Cesium biết qua CESIUM_BASE_URL.
const cesiumSource = 'node_modules/cesium/Build/Cesium';
const cesiumBaseUrl = 'cesiumStatic';

export default defineConfig({
  base: './',
  define: {
    CESIUM_BASE_URL: JSON.stringify(`./${cesiumBaseUrl}/`),
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 6000,
  },
  worker: {
    format: 'es',
  },
  plugins: [
    viteStaticCopy({
      targets: [
        // stripBase: 4 bỏ tiền tố `node_modules/cesium/Build/Cesium/` (plugin v4 giữ nguyên cấu trúc thư mục).
        { src: `${cesiumSource}/ThirdParty`, dest: cesiumBaseUrl, rename: { stripBase: 4 } },
        { src: `${cesiumSource}/Workers`, dest: cesiumBaseUrl, rename: { stripBase: 4 } },
        { src: `${cesiumSource}/Assets`, dest: cesiumBaseUrl, rename: { stripBase: 4 } },
        { src: `${cesiumSource}/Widgets`, dest: cesiumBaseUrl, rename: { stripBase: 4 } },
      ],
    }),
  ],
});
