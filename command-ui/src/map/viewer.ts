/**
 * Cesium viewer cho giao diện chỉ huy. Rút gọn từ rassvet-tracker `eovi-demo/src/map/viewer.ts`:
 *  - nền (viewer.ts dòng 94–112 của eovi-demo): Esri World Dark Gray, Esri World Imagery (ảnh vệ tinh), NASA GIBS
 *    VIIRS Black Marble (đèn đêm) — đều không cần token; chế độ `auto` = nền tối, tự chuyển sang ảnh vệ tinh khi camera
 *    xuống thấp (hoà trộn theo độ cao);
 *  - nền dự phòng Natural Earth II cục bộ (đi kèm Cesium) khi tile của nền đang chọn lỗi liên tục;
 *  - địa hình 3D: ArcGIS World Elevation 3D (online, như eovi-demo `ELEV`). GLO-30 của eovi-demo chỉ là một khung cắt sẵn
 *    cho cảnh Kharkiv nên không dùng cho toàn Ukraine;
 *  - `ground(lon, lat)`: độ cao mặt đất hiện tại (0 khi tắt địa hình) — layer cộng vào độ cao bay (AGL) của drone;
 *  - watchdog bật lại vòng render khi Cesium tắt nó vì lỗi.
 */
import {
  ArcGISTiledElevationTerrainProvider,
  buildModuleUrl,
  Cartesian3,
  Cartographic,
  Color,
  Credit,
  EllipsoidTerrainProvider,
  ImageryLayer,
  Rectangle,
  TileMapServiceImageryProvider,
  UrlTemplateImageryProvider,
  Viewer,
  type ImageryProvider,
} from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { bus } from '../core';
import { view, type BaseMode } from '../layers/layerState';

type Kind = 'dark' | 'imagery' | 'night';

const BASES: Record<Kind, { url: string; credit: string; grade: Partial<Record<'brightness' | 'contrast' | 'saturation' | 'gamma', number>>; maxLevel: number }> = {
  dark: {
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    credit: 'Esri, HERE, Garmin, © OpenStreetMap contributors, and the GIS user community · Powered by Esri',
    // tối hơn bản gốc (1.25): ở tầm toàn cầu khí quyển làm nền xám bệt, marker khó nổi
    grade: { brightness: 0.85, contrast: 1.15, saturation: 0.5 },
    maxLevel: 16,
  },
  imagery: {
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    credit: 'Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    // giảm sáng / bão hoà để overlay (vòng khu vực, đường truyền) vẫn nổi — gần NEAR_GRADE của eovi-demo, tối hơn một chút
    grade: { brightness: 0.8, contrast: 1.1, saturation: 0.6 },
    maxLevel: 19,
  },
  night: {
    url: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png',
    credit: 'NASA GIBS · VIIRS Black Marble',
    grade: { brightness: 1.2, contrast: 1.2 },
    maxLevel: 8,
  },
};
/** nền ảnh vệ tinh — dùng lại cho camera giả lập của drone (`ui/cameraFeed.ts`) */
export const IMAGERY = BASES.imagery;
const ELEV = 'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer';

/** `auto`: trên AUTO.far chỉ nền tối; dưới AUTO.near chỉ ảnh vệ tinh; ở giữa hoà trộn. */
export const AUTO = { far: 320_000, near: 110_000 };

/** Giới hạn khoảng cách camera (m): đủ gần để xem một khu vực, đủ xa để thấy cả địa cầu. */
export const NAV = { min: 1_000, max: 45_000_000 };

/** View mở đầu: toàn địa cầu, tâm lệch về châu Âu để thấy Ukraine. */
export const HOME = Cartesian3.fromDegrees(38, 40, 14_000_000);
/** View toàn cảnh Ukraine. Mép Đông nới rộng vì cột panel bên phải (~460 px) che một phần bản đồ. */
export const THEATER = Rectangle.fromDegrees(21.0, 43.6, 47.5, 53.0);

export type TerrainStatus = 'off' | 'loading' | 'on' | 'error';

export interface MapCtx {
  viewer: Viewer;
  /** nền đang thực sự hiện (sau fallback / auto) — cho bảng LỚP */
  baseShown(): string;
  terrainStatus(): TerrainStatus;
  /** độ cao mặt đất (m, trên ellipsoid) tại điểm; 0 khi tắt địa hình hoặc tile chưa tải */
  ground(lon: number, lat: number): number;
  /** tăng mỗi khi địa hình bật/tắt — khoá cache độ cao */
  groundEpoch(): number;
  home(duration?: number): void;
  /** Bay tới toàn cảnh Ukraine. */
  theater(duration?: number): void;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export async function createViewer(container: HTMLElement): Promise<MapCtx> {
  const providers = {} as Record<Kind, ImageryProvider>;
  const layers = {} as Record<Kind, ImageryLayer>;
  for (const k of Object.keys(BASES) as Kind[]) {
    const b = BASES[k];
    providers[k] = new UrlTemplateImageryProvider({ url: b.url, maximumLevel: b.maxLevel, credit: new Credit(b.credit) });
    layers[k] = new ImageryLayer(providers[k]);
    Object.assign(layers[k], b.grade);
  }

  const ellipsoid = new EllipsoidTerrainProvider();
  const viewer = new Viewer(container, {
    baseLayer: layers.dark,
    terrainProvider: ellipsoid,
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
  // thứ tự (dưới → trên): natural · dark · night · imagery (ảnh vệ tinh phủ lên nền tối khi hoà trộn ở chế độ auto)
  viewer.imageryLayers.add(layers.night);
  viewer.imageryLayers.add(layers.imagery);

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

  // Nền dự phòng cục bộ (không cần mạng), nằm dưới cùng.
  const natural = viewer.imageryLayers.addImageryProvider(
    await TileMapServiceImageryProvider.fromUrl(buildModuleUrl('Assets/Textures/NaturalEarthII'), {
      credit: new Credit('Natural Earth II (offline fallback)'),
    }),
  );
  viewer.imageryLayers.lowerToBottom(natural);
  natural.show = false;
  Object.assign(natural, { brightness: 0.55, saturation: 0.35, contrast: 1.2 });

  // ---------- nền: chọn + hoà trộn + fallback ----------
  const failed: Record<Kind, boolean> = { dark: false, imagery: false, night: false };
  for (const k of Object.keys(providers) as Kind[]) {
    let n = 0;
    providers[k].errorEvent.addEventListener(() => {
      if (++n >= 8 && !failed[k]) {
        failed[k] = true;
        console.warn(`[map] ${k} tiles failing → fallback`);
        apply();
      }
    });
  }
  let shown = 'dark';
  /** alpha của ảnh vệ tinh ở chế độ auto theo độ cao camera */
  const autoMix = () => {
    const h = viewer.camera.positionCartographic.height;
    return Math.max(0, Math.min(1, (AUTO.far - h) / (AUTO.far - AUTO.near)));
  };
  const apply = () => {
    const mode: BaseMode = view.base;
    const a = view.baseAlpha;
    const want: Record<Kind, number> = { dark: 0, imagery: 0, night: 0 };
    if (mode === 'auto') {
      const m = failed.imagery ? 0 : autoMix();
      want.dark = 1; want.imagery = m;
    } else want[mode] = 1;
    // nền đang chọn lỗi: ảnh vệ tinh → nền tối; nền tối / đêm → Natural Earth
    if (want.imagery && failed.imagery) { want.imagery = 0; want.dark = 1; }
    let needNatural = false;
    for (const k of ['dark', 'night'] as Kind[]) if (want[k] && failed[k]) { want[k] = 0; needNatural = true; }
    for (const k of Object.keys(layers) as Kind[]) {
      layers[k].show = want[k] > 0.001;
      layers[k].alpha = want[k] * a;
    }
    natural.show = needNatural;
    natural.alpha = a;
    shown = needNatural ? 'natural' : mode === 'auto' ? (want.imagery > 0.5 ? 'imagery' : 'dark') : mode;
  };
  let lastMix = -1;
  scene.preUpdate.addEventListener(() => {
    if (view.base !== 'auto') return;
    const m = Math.round(autoMix() * 50) / 50;
    if (m !== lastMix) { lastMix = m; apply(); }
  });
  bus.on('basemap', () => { lastMix = -1; apply(); });
  apply();

  // ---------- địa hình ----------
  let terrainProvider: ArcGISTiledElevationTerrainProvider | null = null;
  let tStatus: TerrainStatus = 'off';
  let epoch = 0;
  const heightCache = new Map<string, { h: number; t: number }>();
  const setStatus = (s: TerrainStatus) => { tStatus = s; bus.emit('terrain:status', s); };
  const setTerrain = async (on: boolean) => {
    if (!on) {
      viewer.terrainProvider = ellipsoid;
      setStatus('off');
    } else {
      setStatus('loading');
      try {
        terrainProvider ??= await withTimeout(ArcGISTiledElevationTerrainProvider.fromUrl(ELEV), 15_000);
        if (!view.terrain) return; // người dùng đã tắt trong lúc chờ
        viewer.terrainProvider = terrainProvider;
        setStatus('on');
      } catch (e) {
        console.warn('[map] terrain:', e);
        terrainProvider = null;
        setStatus('error');
      }
    }
    epoch++;
    heightCache.clear();
    bus.emit('ground');
  };
  bus.on('terrain', (on: boolean) => void setTerrain(on));
  if (view.terrain) void setTerrain(true);

  const ground = (lon: number, lat: number) => {
    if (tStatus !== 'on') return 0;
    const key = `${lon.toFixed(3)},${lat.toFixed(3)}`;
    const now = performance.now();
    const c = heightCache.get(key);
    // tile địa hình mịn dần khi tải: làm mới sau 3 s
    if (c && now - c.t < 3000) return c.h;
    const h = scene.globe.getHeight(Cartographic.fromDegrees(lon, lat)) ?? c?.h ?? 0;
    if (heightCache.size > 20_000) heightCache.clear();
    heightCache.set(key, { h, t: now });
    return h;
  };

  const home = (duration = 0) => {
    viewer.trackedEntity = undefined;
    viewer.camera.flyTo({ destination: HOME, duration });
  };
  const theater = (duration = 2.5) => {
    viewer.trackedEntity = undefined;
    viewer.camera.flyTo({ destination: THEATER, duration });
  };
  home(0);

  return {
    viewer,
    baseShown: () => shown,
    terrainStatus: () => tStatus,
    ground,
    groundEpoch: () => epoch,
    home,
    theater,
  };
}
