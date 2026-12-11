import * as THREE from 'three';
import { CAMERA } from './config.js';
import { buildWorld } from './world/index.js';
import * as Sensors from './sensors/index.js';
const { createPost, createIR, createScan3D } = Sensors; // M1.3: LIDAR + x-ray đã bỏ khỏi game (module vẫn giữ cho sensors-test)
import { createHud } from './ui/hud.js';
import { createSfx } from './audio/sfx.js';
import { createRig } from './game/rig.js';
import { createFlow } from './game/flow.js';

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
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;

const camera = new THREE.PerspectiveCamera(CAMERA.FOV_1X, innerWidth / innerHeight, CAMERA.NEAR, CAMERA.FAR);

try {
  const world = await buildWorld({ seed: +(params.seed || 4207), quality: params.q === 'low' ? 'low' : 'high' });
  const scene = world.scene;
  const post = createPost({ renderer, scene, camera });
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
        if (halt()) break;
      }
      sensors.ir.update();
      post.render(flow.postParams());
      if (!halt()) setTimeout(step, 0);
      else { window.__done = true; renderer.setAnimationLoop(() => { sensors.ir.update(); post.render(flow.postParams()); }); }
    };
    step();
  } else renderer.setAnimationLoop((now) => {
    let dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) * timeScale; last = now;
    if (flow.g.paused) dt = 0; // pause: đóng băng logic + cảm biến, vẫn render
    flow.update(dt);
    world.update(dt, flow.g.time);
    sensors.scanP = sensors.scan3d.update(dt);
    sensors.ir.update();
    post.render(flow.postParams());
    if (++frames === 3) window.__ready = true;
  });
  window.__game = { flow, world, rig, hud, sensors, renderer };
} catch (e) {
  showFatal(e);
}
