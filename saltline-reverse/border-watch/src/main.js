import * as THREE from 'three';
import { CAMERA } from './config.js';
import { buildWorld } from './world/index.js';
import * as Sensors from './sensors/index.js';
const { createPost, createIR, createScan3D } = Sensors; // M1.3: LIDAR + x-ray đã bỏ khỏi game (module vẫn giữ cho sensors-test)
import { createHud } from './ui/hud.js';
import { createSfx } from './audio/sfx.js';
import { createRig } from './game/rig.js';
import { createFlow } from './game/flow.js';
import { loadAssets, fetchManifest } from './world/assets.js';
import { createLoading } from './ui/loading.js';

const params = Object.fromEntries(new URLSearchParams(location.search));
const fatal = document.getElementById('fatal');
const showFatal = (e) => { console.error(e); fatal.textContent = `FATAL: ${e?.stack || e}`; };
addEventListener('error', (e) => showFatal(e.error || e.message));
addEventListener('unhandledrejection', (e) => showFatal(e.reason));

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!params.sim });
renderer.setPixelRatio(Math.min(devicePixelRatio, params.q === 'low' ? 1 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = params.q !== 'low';
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05; // M2 Phase 2b: tuned for the HDRI-lit scene (physical sun + IBL)
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;

const camera = new THREE.PerspectiveCamera(CAMERA.FOV_1X, innerWidth / innerHeight, CAMERA.NEAR, CAMERA.FAR);

try {
  // M2.1: nạp asset trước (thanh loading), lỗi chỉ cảnh báo — game vẫn chạy với đồ procedural
  const loading = createLoading();
  let assets;
  try {
    assets = await loadAssets(await fetchManifest(), (p) => loading.set(p));
  } catch (e) {
    console.warn('[assets] loader crashed, continuing without assets:', e);
    assets = { models: {}, textures: {}, hdri: null, failed: [], stats: { loaded: 0, failed: 0, total: 0 } };
  }
  loading.done(!!params.sim);
  window.__assets = assets;
  const asum = `assets loaded ${assets.stats.loaded}/${assets.stats.total} failed ${assets.stats.failed} (models ${Object.keys(assets.models).length}, textures ${Object.keys(assets.textures).length}, hdri ${assets.hdri ? 1 : 0})`;
  console.log(`[assets] ${asum}`);
  document.documentElement.dataset.assets = `${assets.stats.loaded}/${assets.stats.total}`;
  document.documentElement.dataset.assetsInfo = asum;
  window.__renderer = renderer; // env.js bakes the far-tree impostors with it
  const world = await buildWorld({ seed: +(params.seed || 4207), quality: params.q === 'low' ? 'low' : 'high' });
  // Static casters (trees / tank / props): re-render the sun shadow map only when world.setFocus() moves it, not every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = world.scene;
  const post = createPost({ renderer, scene, camera, quality: params.q === 'low' ? 'low' : 'high' });
  if (world.lighting) post.setSun(world.sunDir, world.sunColor); // god rays need the HDRI sun direction
  const sensors = {
    ir: createIR({ scene, camera }),
    scan3d: createScan3D({ scene, world }),
  };
  const hud = createHud(document.getElementById('hud'));
  const sfx = createSfx();
  const rig = createRig(camera, canvas, { scene, drone: world.drone });
  rig.camera = camera; rig.scene = scene;
  const flow = createFlow({ world, rig, hud, sfx, sensors, params });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
  });

  // âm thanh chỉ được bật sau thao tác của người dùng (cần khi vào thẳng bằng ?beat=)
  const unlock = () => { if (flow.g.state !== 'TITLE' && !flow.g.paused) sfx.start(); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);

  // M1.4: ảnh chụp bộ phận — render scene bằng camera tele riêng ngay trước frame chính, cắt vào thumbnail.
  // Frame chính vẽ đè ngay sau nên người chơi không thấy frame chụp.
  const photoCam = new THREE.PerspectiveCamera(10, 16 / 9, 0.3, 2000);
  function takePhoto(req) {
    const t0 = performance.now();
    const from = req.pos || rig.pos; // req.pos: debug warp chụp từ vị trí orbit giả lập
    const dist = from.distanceTo(req.center);
    photoCam.position.copy(from);
    photoCam.aspect = canvas.width / canvas.height;
    // FOV dọc vừa để bộ phận chiếm ~60% chiều cao ảnh (khung 16:9 cắt giữa)
    photoCam.fov = THREE.MathUtils.clamp(2 * Math.atan(req.size * 0.85 / dist) * 180 / Math.PI, 2.5, 25);
    photoCam.updateProjectionMatrix();
    photoCam.lookAt(req.center);
    const dv = world.drone.visible, cv = camera.visible;
    world.drone.visible = false; camera.visible = false; // ẩn drone + cánh quạt FPV
    renderer.setRenderTarget(null);
    world.updateLOD?.(photoCam); // LOD sets are camera-relative; debug-warp photos are taken from the simulated orbit position
    renderer.render(scene, photoCam);
    world.drone.visible = dv; camera.visible = cv;
    const W = canvas.width, H = canvas.height, cw = Math.min(W, H * 16 / 9), ch = cw * 9 / 16;
    // M1.5: chiếu các mark (điểm 3D / {center, corners}) sang toạ độ chuẩn hoá 0..1 của khung 16:9 cắt giữa
    photoCam.updateMatrixWorld();
    const pv = new THREE.Vector3();
    const proj = (p) => {
      pv.copy(p).project(photoCam);
      return { x: (((pv.x * 0.5 + 0.5) * W) - (W - cw) / 2) / cw, y: (((-pv.y * 0.5 + 0.5) * H) - (H - ch) / 2) / ch };
    };
    const marks = (req.marks || []).map((m) => {
      if (m.isVector3) { const c = proj(m); return { center: c, bbox: { x0: c.x, y0: c.y, x1: c.x, y1: c.y } }; }
      const pts = (m.corners || []).map(proj);
      const c = m.center ? proj(m.center) : null;
      const bbox = pts.length ? { x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)) } : { x0: c.x, y0: c.y, x1: c.x, y1: c.y };
      return { center: c || { x: (bbox.x0 + bbox.x1) / 2, y: (bbox.y0 + bbox.y1) / 2 }, bbox, lines: (m.lines || []).map((l) => l.map(proj)) };
    });
    const OW = 960, OH = 540;
    const out = document.createElement('canvas'); out.width = OW; out.height = OH;
    const c2 = out.getContext('2d');
    c2.drawImage(canvas, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, OW, OH);
    // tâm nhỏ kiểu ảnh trinh sát
    c2.strokeStyle = 'rgba(255,106,31,.8)'; c2.lineWidth = 1;
    c2.beginPath(); c2.moveTo(OW / 2 - 10, OH / 2); c2.lineTo(OW / 2 + 10, OH / 2); c2.moveTo(OW / 2, OH / 2 - 10); c2.lineTo(OW / 2, OH / 2 + 10); c2.stroke();
    hud.addPhoto(out, req.label, { marks });
    if (params.debug) console.log(`[photo] ${req.label} ${(performance.now() - t0).toFixed(0)} ms`);
  }
  // Ảnh chụp render thẳng ra canvas (target = null → tone-mapping + sRGB trong shader), khác với RT HDR của post → lần chụp đầu
  // three phải biên dịch lại MỌI chương trình shader (khựng 2–3 s giữa chuyến bay). Làm nóng ở đây, lúc còn ở màn loading:
  // biên dịch cả các pool InstancedMesh đang ẩn (LOD chưa tới lượt hiện) rồi vẽ thử một ảnh từ vị trí orbit.
  if (!params.nowarm) {
    const t0 = performance.now();
    try {
      const T = world.target.center;
      const from = new THREE.Vector3(T.x + 60, T.y + 35, T.z);
      photoCam.position.copy(from); photoCam.lookAt(T); photoCam.updateMatrixWorld();
      const hidden = [];
      scene.traverse((o) => { if (o.isInstancedMesh && !o.visible) { o.visible = true; hidden.push(o); } });
      renderer.setRenderTarget(null);
      renderer.compile(scene, photoCam);
      hidden.forEach((o) => { o.visible = false; });
      world.updateLOD?.(photoCam, true);
      renderer.render(scene, photoCam);
      world.updateLOD?.(camera, true);
    } catch (e) { console.warn('[photo] warm-up failed:', e); }
    if (params.debug) console.log(`[photo] warm-up ${(performance.now() - t0).toFixed(0)} ms`);
  }
  const frameRender = () => {
    const fg = flow.g;
    if (!fg.snapReq && fg.snapQueue && fg.snapQueue.length) fg.snapReq = fg.snapQueue.shift(); // debug warp: 1 ảnh / frame
    if (fg.snapReq) { const r = fg.snapReq; fg.snapReq = null; takePhoto(r); }
    world.updateLOD?.(camera);
    sensors.ir.update();
    const pp = flow.postParams();
    world.setIR?.(pp.mode === 'IR'); // HDRI background only in EO; IR shows the cold-sky dome
    if (params.debug) renderer.info.reset();
    post.render(pp);
    if (params.debug) { const i = renderer.info; document.documentElement.dataset.rinfo = JSON.stringify({ state: flow.g.state, calls: i.render.calls, tris: i.render.triangles, geoms: i.memory.geometries, tex: i.memory.textures, env: world.envStats?.(), light: world.lighting, water: world.waterStats?.(), pbr: world.terrainPBR, post: post.stats }); }
  };
  if (params.debug) renderer.info.autoReset = false;

  const timeScale = params.fast ? 4 : 1;
  let last = performance.now();
  flow.start();
  let frames = 0;
  if (params.sim) {
    // headless virtual-time không chạy CSS transition → tắt để ảnh chụp phản ánh trạng thái cuối
    document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important;animation:none!important}</style>');
    // Kiểm thử headless: bước thời gian cố định 1/30 s, render thưa (rAF headless bị giới hạn).
    const stopAt = params.stopAt && String(params.stopAt).toUpperCase(), stopT = +(params.stopT ?? 1);
    const halt = () => (flow.g.state === 'DEBRIEF' && flow.g.st > 2) || (stopAt && flow.g.state === stopAt && flow.g.st >= stopT);
    const step = () => {
      for (let i = 0; i < 30; i++) {
        flow.update(1 / 30 * timeScale);
        world.update(1 / 30, flow.g.time);
        sensors.scanP = sensors.scan3d.update(1 / 30 * timeScale);
        if (flow.g.snapReq || (flow.g.snapQueue && flow.g.snapQueue.length) || halt()) break; // chụp đúng frame có yêu cầu
      }
      frameRender();
      if (!halt()) setTimeout(step, 0);
      else {
        window.__done = true;
        if (params.cam) { // debug: ?cam=x,alt,z,tx,talt,tz[,vfov]  (alt = metres above terrain) free-look after the scripted stop
          const c = params.cam.split(',').map(Number);
          camera.position.set(c[0], world.heightAt(c[0], c[2]) + c[1], c[2]);
          camera.lookAt(c[3], world.heightAt(c[3], c[5]) + c[4], c[5]);
          if (c[6]) { camera.fov = c[6]; camera.updateProjectionMatrix(); }
          camera.updateMatrixWorld(); camera.visible = false; world.drone.visible = false;
          world.updateLOD?.(camera, true);
        }
        renderer.setAnimationLoop(() => { sensors.ir.update(); const pp = flow.postParams(); world.setIR?.(pp.mode === 'IR'); if (params.debug) renderer.info.reset(); post.render(pp); if (params.debug) { const i = renderer.info; document.documentElement.dataset.rinfo = JSON.stringify({ state: flow.g.state, calls: i.render.calls, tris: i.render.triangles, env: world.envStats?.(), light: world.lighting, water: world.waterStats?.(), pbr: world.terrainPBR, post: post.stats }); } });
      }
    };
    step();
  } else renderer.setAnimationLoop((now) => {
    let dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) * timeScale; last = now;
    if (flow.g.paused) dt = 0; // pause: đóng băng logic + cảm biến, vẫn render
    flow.update(dt);
    world.update(dt, flow.g.time);
    sensors.scanP = sensors.scan3d.update(dt);
    frameRender();
    if (++frames === 3) window.__ready = true;
  });
  window.__game = { flow, world, rig, hud, sensors, renderer };
} catch (e) {
  showFatal(e);
}
