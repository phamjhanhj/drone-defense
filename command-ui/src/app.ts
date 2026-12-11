/**
 * Khởi tạo giao diện chỉ huy: bản đồ địa cầu (Cesium) + lớp khu vực + lớp drone + top bar + cột điều khiển phải.
 * Nguồn dữ liệu: DroneSim (giả lập). Thay bằng adapter thật: tạo lớp mới implements `DroneSource` và truyền vào DroneStore.
 * Query: `?drones=N` (1…200, mặc định 18), `?seed=S`, `?zone=Z1` (mở sẵn khu vực), `?select=D01` (chọn sẵn drone),
 * `?intro=0` (bỏ cảnh mở đầu: địa cầu → bay về Ukraine).
 */
import {
  BoundingSphere,
  Cartesian2,
  Cartesian3,
  HeadingPitchRange,
  Math as CMath,
  KeyboardEventModifier,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined,
} from 'cesium';
import { CommandLayer } from './layers/commandLayer';
import { initPickPoint } from './map/pickPoint';
import { bus, state, ui } from './core';
import { zoneById } from './data/zones';
import { DRONE_PREFIX, DroneLayer } from './layers/droneLayer';
import { CoverageLayer } from './layers/coverageLayer';
import { DomeLayer } from './layers/domeLayer';
import { GeoLayer } from './layers/geoLayer';
import { mountLayerPanel } from './ui/layerPanel';
import { loader } from './ui/loader';
import { mountTimeline } from './ui/timeline';
import { ZONE_PREFIX, ZoneLayer } from './layers/zoneLayer';
import { createViewer } from './map/viewer';
import { DroneSim } from './sim/droneSim';
import { DroneStore } from './sim/store';
import { mountPanel } from './ui/dronePanel';
import { mountTopBar } from './ui/topBar';

export function fleetSize(search = location.search): number {
  const n = Number.parseInt(new URLSearchParams(search).get('drones') ?? '', 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(200, n)) : 18;
}

export async function boot() {
  const q = new URLSearchParams(location.search);
  const seed = Number.parseInt(q.get('seed') ?? '', 10);
  // Nhãn Cesium vẽ vào canvas một lần: chờ font tải xong (tối đa 3 s) để không ra font dự phòng.
  loader.set('TẢI FONT', 0.1);
  await Promise.race([
    Promise.all(['600 12px "Rajdhani"', '600 11px "JetBrains Mono"'].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => {});
  loader.set('KHỞI TẠO BẢN ĐỒ', 0.2);
  const map = await createViewer(document.getElementById('cz')!);
  const { viewer } = map;

  loader.set('DỰNG LỚP', 0.3);
  const store = new DroneStore(new DroneSim(fleetSize(), Number.isFinite(seed) ? seed : 7));
  const ground = { ground: map.ground, groundEpoch: map.groundEpoch };
  new GeoLayer(viewer);
  const coverage = new CoverageLayer(viewer, store);
  new ZoneLayer(viewer, store, { coverPct: (id) => coverage.pct(id), ground: map.ground });
  new DomeLayer(viewer, store, map.ground);
  const drones = new DroneLayer(viewer, store, ground);
  new CommandLayer(viewer, store, map.ground);
  initPickPoint(viewer);

  const top = mountTopBar(document.getElementById('topbar')!, store, { home: () => map.home(1.6), theater: () => map.theater(1.8) });
  mountLayerPanel(document.getElementById('layers')!, top.layersBtn, map);
  mountPanel(document.getElementById('panel')!, store, { coverPct: (id) => coverage.pct(id) });
  mountTimeline(document.getElementById('timeline')!, store);

  // --- camera theo sự kiện ---
  const flyToDrone = (id: string) => {
    const p = store.interp(id);
    if (!p) return;
    if (state.followed && state.followed !== id) ui.follow(null);
    const target = Cartesian3.fromDegrees(p.lon, p.lat, p.altM);
    viewer.camera.flyToBoundingSphere(new BoundingSphere(target, 500), {
      offset: new HeadingPitchRange(0, CMath.toRadians(-55), 25_000),
      duration: 1.6,
    });
  };
  bus.on('zoom', flyToDrone);
  bus.on('follow', (id: string) => {
    const e = drones.entity(id);
    if (e) viewer.trackedEntity = e;
  });
  bus.on('unfollow', () => { viewer.trackedEntity = undefined; });
  viewer.trackedEntityChanged.addEventListener(() => {
    // Cesium tự bỏ bám (vd. entity bị xoá) → đồng bộ lại trạng thái
    if (!viewer.trackedEntity && state.followed) ui.follow(null);
  });
  bus.on('zone', (id: string | null) => {
    const z = id ? zoneById(id) : null;
    if (!z) return;
    if (state.followed) ui.follow(null);
    viewer.camera.flyToBoundingSphere(new BoundingSphere(Cartesian3.fromDegrees(z.center.lon, z.center.lat), z.radiusM), {
      offset: new HeadingPitchRange(0, CMath.toRadians(-60), z.radiusM * 4.2),
      duration: 1.8,
    });
  });

  // --- chọn / hover trên bản đồ ---
  const pickId = (pos: Cartesian2): string | null => {
    const picks = viewer.scene.drillPick(pos, 6);
    for (const p of picks) {
      const id = defined(p?.id) && typeof p.id.id === 'string' ? (p.id.id as string) : null;
      if (id?.startsWith(DRONE_PREFIX)) return id;
    }
    for (const p of picks) {
      const id = defined(p?.id) && typeof p.id.id === 'string' ? (p.id.id as string) : null;
      if (id?.startsWith(ZONE_PREFIX)) return id;
    }
    return null;
  };
  const h = new ScreenSpaceEventHandler(viewer.scene.canvas);
  // đang chọn điểm cho lệnh BAY TỚI ĐIỂM (`map/pickPoint.ts`) → click không chọn drone / zone
  h.setInputAction((e: { position: Cartesian2 }) => {
    if (state.picking) return;
    const id = pickId(e.position);
    if (id?.startsWith(DRONE_PREFIX)) ui.select(id.slice(DRONE_PREFIX.length));
    else if (id?.startsWith(ZONE_PREFIX)) ui.zone(id.split(':')[1]);
  }, ScreenSpaceEventType.LEFT_CLICK);
  // Shift+click drone → thêm / bớt khỏi nhóm ra lệnh
  h.setInputAction((e: { position: Cartesian2 }) => {
    if (state.picking) return;
    const id = pickId(e.position);
    if (id?.startsWith(DRONE_PREFIX)) ui.groupToggle(id.slice(DRONE_PREFIX.length));
  }, ScreenSpaceEventType.LEFT_CLICK, KeyboardEventModifier.SHIFT);
  h.setInputAction((e: { position: Cartesian2 }) => {
    if (state.picking) return;
    const id = pickId(e.position);
    if (id?.startsWith(DRONE_PREFIX)) { ui.select(id.slice(DRONE_PREFIX.length)); ui.follow(id.slice(DRONE_PREFIX.length)); }
  }, ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
  // bỏ hành vi double-click mặc định của Cesium (tự track entity)
  viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
  let lastMove = 0;
  h.setInputAction((e: { endPosition: Cartesian2 }) => {
    const t = performance.now();
    if (t - lastMove < 60) return;
    lastMove = t;
    const id = pickId(e.endPosition);
    drones.hovered = id?.startsWith(DRONE_PREFIX) ? id.slice(DRONE_PREFIX.length) : null;
    viewer.scene.canvas.style.cursor = state.picking ? '' : id ? 'pointer' : '';
  }, ScreenSpaceEventType.MOUSE_MOVE);

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || state.picking) return;
    if (state.group.size) ui.groupClear();
    else { ui.follow(null); ui.select(null); }
  });

  store.start();
  const z0 = q.get('zone'), s0 = q.get('select');
  const intro = q.get('intro') !== '0' && !z0 && !s0;
  if (z0 && zoneById(z0)) ui.zone(z0);
  if (s0 && store.get(s0)) { ui.select(s0); if (!z0) flyToDrone(s0); }
  if (!intro && !z0 && !s0) map.theater(0);

  // Màn hình loading che tới khi tile nền của view đầu đã vẽ (có hạn chờ), rồi mới chạy cảnh mở đầu:
  // thấy toàn địa cầu → bay về toàn cảnh Ukraine (bỏ nếu người dùng đã thao tác).
  await loader.waitTiles(viewer);
  loader.done();
  if (intro) setTimeout(() => { if (!state.selected && !state.zoneFilter && !state.followed) map.theater(3.2); }, 900);
  (window as unknown as { __cmd: unknown }).__cmd = { viewer, store, state, ui };
}
