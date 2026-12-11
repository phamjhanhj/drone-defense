import * as THREE from 'three';
import { buildMap } from './world/map.js';
import { createControls } from './controls.js';
import { listAssets } from './assets/registry.js';

const params = Object.fromEntries(new URLSearchParams(location.search));
const canvas = document.getElementById('view');
const hud = document.getElementById('hud');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, .08, 400);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

try {
  const world = await buildMap({ seed: +(params.seed || 4207) });
  const controls = createControls(canvas, camera, world.colliders, world.spawn);
  if (params.start) {
    const n = String(params.start).split(',').map(Number);
    if (n.length >= 3 && n.slice(0, 3).every(Number.isFinite)) {
      controls.teleport(new THREE.Vector3(n[0], n[1], n[2]));
    }
  }
  const assets = listAssets();
  const clock = new THREE.Clock();
  let lastHud = 0;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(.05, clock.getDelta());
    const t = clock.elapsedTime;
    const s = controls.update(dt);
    world.update(dt, t);
    renderer.render(world.scene, camera);

    if (t - lastHud > .12) {
      lastHud = t;
      const deg = ((s.yaw * 180 / Math.PI) % 360 + 360) % 360;
      hud.textContent =
        `FRESH MAP  ·  three ${THREE.REVISION}\n` +
        `pos  ${s.pos.x.toFixed(1)}  ${s.pos.y.toFixed(1)}  ${s.pos.z.toFixed(1)}\n` +
        `yaw  ${deg.toFixed(0)}°   speed ${s.speed.toFixed(1)}\n` +
        `colliders ${world.colliders.length}\n` +
        `procedural: ${assets.procedural.join(', ')}\n` +
        `exported:   ${assets.exported.length} assets`;
    }
  });
  window.__world = world;
  window.__controls = controls;
  window.__ready = true;
} catch (e) {
  console.error(e);
  hud.textContent = `FAILED: ${e.message}`;
}
