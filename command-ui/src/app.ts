/**
 * Khởi tạo giao diện chỉ huy: bản đồ địa cầu (Cesium) + lớp khu vực + lớp drone + top bar + cột điều khiển phải.
 * Nguồn dữ liệu: DroneSim (giả lập). Thay bằng adapter thật: tạo lớp mới implements `DroneSource` và truyền vào DroneStore.
 * Query: `?drones=N` (1…200, mặc định 14), `?seed=S`, `?zone=Z1` (mở sẵn khu vực), `?select=D01` (chọn sẵn drone).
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
} from 'cesium';
import { bus, state, ui } from './core';
import { zoneById } from './data/zones';
import { DRONE_PREFIX, DroneLayer } from './layers/droneLayer';
import { ZONE_PREFIX, ZoneLayer } from './layers/zoneLayer';
import { createViewer } from './map/viewer';
import { DroneSim } from './sim/droneSim';
import { DroneStore } from './sim/store';
import { mountPanel } from './ui/dronePanel';
import { mountTopBar } from './ui/topBar';

export function fleetSize(search = location.search): number {
  const n = Number.parseInt(new URLSearchParams(search).get('drones') ?? '', 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(200, n)) : 14;
}

export async function boot() {
  const q = new URLSearchParams(location.search);
  const seed = Number.parseInt(q.get('seed') ?? '', 10);
  // Nhãn Cesium vẽ vào canvas một lần: chờ font tải xong (tối đa 3 s) để không ra font dự phòng.
  await Promise.race([
    Promise.all(['600 12px "Rajdhani"', '600 11px "JetBrains Mono"'].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => {});
  const map = await createViewer(document.getElementById('cz')!);
  const { viewer } = map;

  const store = new DroneStore(new DroneSim(fleetSize(), Number.isFinite(seed) ? seed : 7));
  new ZoneLayer(viewer, store);
  const drones = new DroneLayer(viewer, store);

  mountTopBar(document.getElementById('topbar')!, store, () => map.home(1.6));
  mountPanel(document.getElementById('panel')!, store);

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
  h.setInputAction((e: { position: Cartesian2 }) => {
    const id = pickId(e.position);
    if (id?.startsWith(DRONE_PREFIX)) ui.select(id.slice(DRONE_PREFIX.length));
    else if (id?.startsWith(ZONE_PREFIX)) ui.zone(id.slice(ZONE_PREFIX.length));
  }, ScreenSpaceEventType.LEFT_CLICK);
  h.setInputAction((e: { position: Cartesian2 }) => {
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
    viewer.scene.canvas.style.cursor = id ? 'pointer' : '';
  }, ScreenSpaceEventType.MOUSE_MOVE);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { ui.follow(null); ui.select(null); }
  });

  store.start();
  const z0 = q.get('zone'), s0 = q.get('select');
  if (z0 && zoneById(z0)) ui.zone(z0);
  if (s0 && store.get(s0)) { ui.select(s0); if (!z0) flyToDrone(s0); }
  (window as unknown as { __cmd: unknown }).__cmd = { viewer, store, state };
}
