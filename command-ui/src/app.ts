/**
 * Khởi tạo giao diện chỉ huy: bản đồ địa cầu (Cesium) + các lớp (khu vực, drone, nhiệm vụ, thời tiết…) + top bar + hai cột bên.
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
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  defined,
  type Viewer,
} from 'cesium';
import { bus, state, ui } from './core';
import { windLimit } from './data/commands';
import { zoneById } from './data/zones';
import { ConflictLayer } from './layers/conflictLayer';
import { CoverageLayer } from './layers/coverageLayer';
import { DomeLayer } from './layers/domeLayer';
import { DRONE_PREFIX, DroneLayer } from './layers/droneLayer';
import { GeoLayer } from './layers/geoLayer';
import { MissionLayer } from './layers/missionLayer';
import { WeatherLayer } from './layers/weatherLayer';
import { ZONE_PREFIX, ZoneLayer } from './layers/zoneLayer';
import { createViewer } from './map/viewer';
import { alertCenter } from './sim/alertCenter';
import { conflicts } from './sim/conflict';
import { DroneSim } from './sim/droneSim';
import { DroneStore, type CmdEntry } from './sim/store';
import { windAt } from './sim/weather';
import { mountAlertPanel } from './ui/alertPanel';
import { mountBorderWatch } from './ui/borderWatch';
import { newDrawerRoot } from './ui/drawer';
import { mountLayerPanel } from './ui/layerPanel';
import { loader } from './ui/loader';
import { mountCallouts } from './ui/mapCallouts';
import { mountPanel } from './ui/dronePanel';
import { mountTimeline } from './ui/timeline';
import { mountTopBar } from './ui/topBar';

export function fleetSize(search = location.search): number {
  const n = Number.parseInt(new URLSearchParams(search).get('drones') ?? '', 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(200, n)) : 18;
}

const byId = (id: string) => document.getElementById(id)!;

/** Telemetry mỗi tick → xung đột bay, gió vượt giới hạn, tự tách độ cao → Trung tâm cảnh báo; lệnh bị từ chối / hết hạn cũng ghi vào đó. */
function wireAlerts(store: DroneStore) {
  bus.on('update', () => {
    const live = [...store.tracks.values()].map((t) => t.cur);
    const pair = conflicts(live);
    bus.emit('conflicts', pair);
    const extra: { key: string; level: 'warn' | 'crit'; text: string; droneId: string }[] = [];
    for (const d of live) {
      const w = windAt(d.zoneId);
      if (w.speedMs > windLimit(d.type)) extra.push({ key: `wind|${d.id}`, level: 'warn', text: `Wind exceeds limit · ${w.speedMs.toFixed(1)} m/s`, droneId: d.id });
      if (d.sep) extra.push({ key: `separation|${d.id}`, level: 'warn', text: 'Altitude separation · climbing 80 m for 60 s', droneId: d.id });
    }
    alertCenter.update(live, pair, extra);
  });
  bus.on('cmd', (e: CmdEntry) => {
    if (e.state === 'rejected') alertCenter.record('warn', 'command', `Command rejected: ${e.reason ?? e.text}`, e.id);
    else if (e.state === 'timeout') alertCenter.record('crit', 'command', `Command timed out: ${e.text}`, e.id);
  });
}

/** Camera theo sự kiện: bay tới vùng / drone, chọn drone → bám gần (chase) để thấy máy bay 3D, chùm quét và tuyến bay. */
function wireCamera(viewer: Viewer, store: DroneStore, drones: DroneLayer) {
  const flyTo = (lon: number, lat: number, h: number, radius: number, pitchDeg: number, range: number, duration: number, complete?: () => void) =>
    viewer.camera.flyToBoundingSphere(new BoundingSphere(Cartesian3.fromDegrees(lon, lat, h), radius), {
      offset: new HeadingPitchRange(0, CMath.toRadians(pitchDeg), range),
      duration,
      complete,
    });

  const flyToDrone = (id: string) => {
    const p = store.interp(id);
    if (!p) return;
    if (state.followed && state.followed !== id) ui.follow(null);
    flyTo(p.lon, p.lat, p.altM, 500, -55, 25_000, 1.6);
  };

  bus.on('flyto', (p: { lat: number; lon: number; range?: number }) => {
    if (state.followed) ui.follow(null);
    flyTo(p.lon, p.lat, 0, 50, -60, p.range ?? 5000, 1.5);
  });
  bus.on('zoom', (id: string) => { if (state.followed !== id) flyToDrone(id); });
  bus.on('zone', (id: string | null) => {
    const z = id ? zoneById(id) : null;
    if (!z) return;
    if (state.followed) ui.follow(null);
    flyTo(z.center.lon, z.center.lat, 0, z.radiusM, -60, z.radiusM * 4.2, 1.8);
  });

  // chọn drone → bám; bỏ chọn → thôi bám
  bus.on('select', (id: string | null) => {
    if (id) { if (state.followed !== id) ui.follow(id); }
    else if (state.followed) ui.follow(null);
  });
  let quiet = false;
  bus.on('follow', (id: string) => {
    // entity của drone được tạo ở tick `update` đầu tiên → khi mở trang với ?select= có thể chưa có, thử lại vài lần
    let tries = 0;
    const attach = () => {
      if (state.followed !== id) return;
      const e = drones.entity(id);
      if (!e) { if (++tries < 20) setTimeout(attach, 300); return; }
      // Lần chọn đầu: bounding sphere của entity chưa sẵn sàng nên trackedEntity không tự bay tới được.
      // Bay tới drone bằng tọa độ trước, bay xong mới bám (không phụ thuộc trạng thái render của entity).
      const p = store.interp(id);
      quiet = true; viewer.trackedEntity = undefined; quiet = false; // thôi bám drone cũ (không đồng bộ ngược state)
      viewer.camera.cancelFlight();
      if (!p) { viewer.trackedEntity = e; return; }
      flyTo(p.lon, p.lat, p.altM, 500, -55, 25_000, 1.6, () => {
        if (state.followed === id) viewer.trackedEntity = e;
      });
    };
    attach();
  });
  bus.on('unfollow', () => { viewer.trackedEntity = undefined; });
  // Cesium tự bỏ bám (vd. entity bị xoá) → đồng bộ lại trạng thái
  viewer.trackedEntityChanged.addEventListener(() => {
    if (!quiet && !viewer.trackedEntity && state.followed) ui.follow(null);
  });
  return flyToDrone;
}

/** Click chọn drone / khu vực, double-click bám, hover, Esc bỏ chọn. */
function wireMapInput(viewer: Viewer, drones: DroneLayer) {
  const idOf = (pos: Cartesian2, prefix: string): string | null => {
    for (const p of viewer.scene.drillPick(pos, 6)) {
      const id = defined(p?.id) && typeof p.id.id === 'string' ? (p.id.id as string) : null;
      if (id?.startsWith(prefix)) return id;
    }
    return null;
  };
  /** drone được ưu tiên hơn khu vực */
  const pickId = (pos: Cartesian2) => idOf(pos, DRONE_PREFIX) ?? idOf(pos, ZONE_PREFIX);

  const h = new ScreenSpaceEventHandler(viewer.scene.canvas);
  h.setInputAction((e: { position: Cartesian2 }) => {
    const id = pickId(e.position);
    if (id?.startsWith(DRONE_PREFIX)) ui.select(id.slice(DRONE_PREFIX.length));
    else if (id?.startsWith(ZONE_PREFIX)) ui.zone(id.split(':')[1]);
  }, ScreenSpaceEventType.LEFT_CLICK);
  h.setInputAction((e: { position: Cartesian2 }) => {
    const id = pickId(e.position);
    if (id?.startsWith(DRONE_PREFIX)) ui.follow(id.slice(DRONE_PREFIX.length));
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
    viewer.scene.canvas.style.cursor = id ? 'pointer' : '';
  }, ScreenSpaceEventType.MOUSE_MOVE);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { ui.follow(null); ui.select(null); }
  });
}

export async function boot() {
  const q = new URLSearchParams(location.search);
  const seed = Number.parseInt(q.get('seed') ?? '', 10);
  // Nhãn Cesium vẽ vào canvas một lần: chờ font tải xong (tối đa 3 s) để không ra font dự phòng.
  loader.set('LOADING FONTS', 0.1);
  await Promise.race([
    Promise.all(['600 12px "Rajdhani"', '600 11px "JetBrains Mono"'].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => {});
  loader.set('INITIALIZING MAP', 0.2);
  const map = await createViewer(byId('cz'));
  const { viewer } = map;

  loader.set('BUILDING LAYERS', 0.3);
  const sim = new DroneSim(fleetSize(), Number.isFinite(seed) ? seed : 7);
  const store = new DroneStore(sim);
  wireAlerts(store);

  new GeoLayer(viewer);
  const coverage = new CoverageLayer(viewer, store);
  const coverPct = (id: string) => coverage.pct(id);
  new ZoneLayer(viewer, store, { coverPct, ground: map.ground });
  new DomeLayer(viewer, store, map.ground);
  const drones = new DroneLayer(viewer, store, { ground: map.ground, groundEpoch: map.groundEpoch });
  new MissionLayer(viewer, store, map.ground);
  new WeatherLayer(viewer);
  new ConflictLayer(viewer, store);

  const top = mountTopBar(byId('topbar'), store, { home: () => map.home(1.6), theater: () => map.theater(1.8) });
  mountLayerPanel(byId('layers'), top.layersBtn, map);
  mountPanel(byId('panel'), store, { coverPct }, byId('left'));
  mountCallouts(byId('callouts'), viewer, store, { coverPct });
  mountAlertPanel(newDrawerRoot(), top.alertTile, store);
  mountTimeline(byId('timeline'), store);
  mountBorderWatch();

  const flyToDrone = wireCamera(viewer, store, drones);
  wireMapInput(viewer, drones);

  store.start();
  const z0 = q.get('zone'), s0 = q.get('select');
  const intro = q.get('intro') !== '0' && !z0 && !s0;
  if (z0 && zoneById(z0)) ui.zone(z0);
  if (s0 && store.get(s0)) { ui.select(s0); if (!z0 && state.followed !== s0) flyToDrone(s0); }
  if (!intro && !z0 && !s0) map.theater(0);

  // Màn hình loading che tới khi tile nền của view đầu đã vẽ (có hạn chờ), rồi mới chạy cảnh mở đầu:
  // thấy toàn địa cầu → bay về toàn cảnh Ukraine (bỏ nếu người dùng đã thao tác).
  await loader.waitTiles(viewer);
  loader.done();
  if (intro) setTimeout(() => { if (!state.selected && !state.zoneFilter && !state.followed) map.theater(3.2); }, 900);
  (window as unknown as { __cmd: unknown }).__cmd = { viewer, store, state, ui, sim };
}
