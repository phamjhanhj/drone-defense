/**
 * Cesium viewer cho giao diện chỉ huy. Rút gọn từ rassvet-tracker `eovi-demo/src/map/viewer.ts`:
 *  - nền Esri World Dark Gray (không token) + grading như bản gốc;
 *  - nền dự phòng Natural Earth II cục bộ (đi kèm Cesium) khi tile Esri lỗi liên tục;
 *  - watchdog bật lại vòng render khi Cesium tắt nó vì lỗi.
 * Bỏ: địa hình thật / ArcGIS, ảnh vệ tinh Esri, Black Marble, baseDrawn.
 */
import {
  buildModuleUrl,
  Cartesian3,
  Color,
  Credit,
  EllipsoidTerrainProvider,
  ImageryLayer,
  TileMapServiceImageryProvider,
  UrlTemplateImageryProvider,
  Viewer,
} from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

const BASE = {
  url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
  credit: 'Esri, HERE, Garmin, © OpenStreetMap contributors, and the GIS user community · Powered by Esri',
  // tối hơn bản gốc (1.25): ở tầm toàn cầu khí quyển làm nền xám bệt, marker khó nổi
  grade: { brightness: 0.85, contrast: 1.15, saturation: 0.5 },
  maxLevel: 16,
};

/** Giới hạn khoảng cách camera (m): đủ gần để xem một khu vực, đủ xa để thấy cả địa cầu. */
export const NAV = { min: 2_000, max: 45_000_000 };

/** View mở đầu: toàn địa cầu. */
export const HOME = Cartesian3.fromDegrees(75, 22, 17_000_000);

export interface MapCtx {
  viewer: Viewer;
  /** Esri lỗi → đang dùng nền dự phòng cục bộ. */
  degraded(): boolean;
  home(duration?: number): void;
}

export async function createViewer(container: HTMLElement): Promise<MapCtx> {
  const provider = new UrlTemplateImageryProvider({ url: BASE.url, maximumLevel: BASE.maxLevel, credit: new Credit(BASE.credit) });
  const base = new ImageryLayer(provider);
  Object.assign(base, BASE.grade);

  const viewer = new Viewer(container, {
    baseLayer: base,
    terrainProvider: new EllipsoidTerrainProvider(),
    animation: false,
    timeline: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    scene3DOnly: true,
    navigationHelpButton: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,
    shouldAnimate: true,
    showRenderLoopErrors: false,
  });

  // Watchdog như bản gốc: Cesium tắt vòng render khi lỗi → log và bật lại (tối đa 5 lần / 10 s).
  viewer.scene.renderError.addEventListener((_s, err) => console.error('[render]', err));
  let restarts: number[] = [];
  setInterval(() => {
    if (viewer.isDestroyed() || viewer.useDefaultRenderLoop) return;
    const now = performance.now();
    restarts = restarts.filter((t) => now - t < 10_000);
    if (restarts.length >= 5) return;
    restarts.push(now);
    viewer.useDefaultRenderLoop = true;
  }, 300);

  const scene = viewer.scene;
  scene.globe.enableLighting = false;
  scene.fog.enabled = true;
  scene.globe.showGroundAtmosphere = true;
  scene.highDynamicRange = false;
  scene.globe.baseColor = Color.fromCssColorString('#0b1822');

  const ssc = scene.screenSpaceCameraController;
  ssc.minimumZoomDistance = NAV.min;
  ssc.maximumZoomDistance = NAV.max;
  ssc.enableLook = false;

  // Nền dự phòng cục bộ (không cần mạng).
  const natural = viewer.imageryLayers.addImageryProvider(
    await TileMapServiceImageryProvider.fromUrl(buildModuleUrl('Assets/Textures/NaturalEarthII'), {
      credit: new Credit('Natural Earth II (offline fallback)'),
    }),
  );
  natural.show = false;
  Object.assign(natural, { brightness: 0.55, saturation: 0.35, contrast: 1.2 });

  let failed = false;
  let errors = 0;
  provider.errorEvent.addEventListener(() => {
    if (++errors >= 8 && !failed) {
      failed = true;
      base.show = false;
      natural.show = true;
      console.warn('[map] Esri tiles failing → Natural Earth fallback');
    }
  });

  const home = (duration = 0) => {
    viewer.trackedEntity = undefined;
    viewer.camera.flyTo({ destination: HOME, duration });
  };
  home(0);

  return { viewer, degraded: () => failed, home };
}
