import * as THREE from 'three';
import { rng } from '../rng.js';
import { asphaltTexture, corrugatedTexture, metalTexture } from '../textures.js';
import { createAsset } from '../assets/registry.js';

/** Dựng bản đồ từ con số 0: chỉ là box + transform + texture sinh bằng canvas. */
export async function buildMap(opts = {}) {
  const r = rng(opts.seed ?? 4207);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6b7680);
  scene.fog = new THREE.Fog(0x6b7680, 45, 130);

  const colliders = [];
  const animated = [];
  const addCollider = (x, y, z, w, h, d) => colliders.push({
    min: new THREE.Vector3(x - w / 2, y, z - d / 2),
    max: new THREE.Vector3(x + w / 2, y + h, z + d / 2),
  });

  // ---- ground / water ----
  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTexture(1), color: 0xbfc4c2, roughness: .88 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 120), asphalt);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 120),
    new THREE.MeshStandardMaterial({ color: 0x243c48, roughness: .22, metalness: .55 }));
  water.rotation.x = -Math.PI / 2; water.position.set(72, -1.6, 0); scene.add(water);

  const concrete = new THREE.MeshStandardMaterial({ map: metalTexture(0x6e7370, 5, false), roughness: .9 });
  const quay = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 60), concrete);
  quay.position.set(30, -.6, 0); quay.receiveShadow = true; scene.add(quay);
  addCollider(30, -1.2, 0, 8, 1.2, 60);

  // ---- container stacks (tọa độ lấy từ bản gốc, nhưng dựng lại bằng primitive) ----
  const colors = [0x2f5d58, 0x6d5038, 0x8b3f32, 0x3b5470, 0x777c7a, 0x9a8b52];
  const containerMats = colors.map((c, i) => new THREE.MeshStandardMaterial({
    map: corrugatedTexture(c, 10 + i), roughness: .75, metalness: .3,
  }));
  const rows = [
    { z: -5.12, xs: [-19.45, -13.3, 3.7, 13.53], lengths: [6, 6, 12, 6], levels: [3, 1, 2, 2] },
    { z: 2.08, xs: [-19.45, -13.35, .8, 12.3], lengths: [6, 6, 12, 6], levels: [1, 1, 3, 2] },
    { z: 12.42, xs: [-13.6, 4.43, 13.53], lengths: [6, 6, 6], levels: [3, 1, 1] },
    { z: 20.12, xs: [-16.4, 3.85, 13.53], lengths: [12, 6, 6], levels: [2, 2, 3] },
  ];
  for (const row of rows) {
    row.xs.forEach((x, i) => {
      const L = row.lengths[i];
      for (let lv = 0; lv < row.levels[i]; lv++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(L, 2.4, 2.5), r.pick(containerMats));
        m.position.set(x, 1.2 + lv * 2.42, row.z);
        m.castShadow = m.receiveShadow = true;
        scene.add(m);
        addCollider(x, lv * 2.42, row.z, L, 2.4, 2.5);
      }
    });
  }

  // ---- shed: 4 tường + mái ----
  const wall = new THREE.MeshStandardMaterial({ color: 0x4a5052, roughness: .85, metalness: .2 });
  const shed = [
    [-5, 13, .3, 10], [10, 13, .3, 10], [2.5, 8, 15, .3], [2.5, 18, 15, .3],
  ];
  for (const [x, z, w, d] of shed) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 4, d), wall);
    m.position.set(x, 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    addCollider(x, 0, z, w, 4, d);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(16, .25, 11), wall);
  roof.position.set(2.5, 4.1, 13); scene.add(roof);

  // ---- lights ----
  scene.add(new THREE.HemisphereLight(0xbfd4e8, 0x4a4034, 1.5));
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.4);
  sun.position.set(40, 28, 16); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -45; sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
  scene.add(sun);

  // ---- assets ----
  const place = async (name, position, opts = {}, rotationY = 0) => {
    const a = await createAsset(name, { seed: Math.floor(r() * 9999), ...opts });
    a.position.set(...position);
    a.rotation.y = rotationY;
    scene.add(a);
    if (a.userData.update) animated.push(a);
    return a;
  };

  // Asset export từ bản gốc Saltline
  await place('barrel', [-28, 0, 8]);
  await place('forklift', [-14, 0, 4], {}, -.3);
  await place('crate_wood', [-12, 0, 6], {});
  await place('traffic_cone', [3, 0, 6]);

  // Asset procedural hoàn toàn mới — không có file model nào
  await place('tank', [9, 0, 6], {}, -.5);
  const drone = await place('drone', [2, 3.2, -6]);
  await place('grass', [-9, 0, 4], { count: 600, radius: 8 });

  // Collider đơn giản cho xe tăng
  addCollider(9, 0, 6, 3.6, 2.6, 5.4);

  return {
    scene,
    colliders,
    update(dt, t) {
      drone.position.y = 3.2 + Math.sin(t * 1.3) * .18;
      for (const a of animated) a.userData.update(dt, t);
    },
    spawn: new THREE.Vector3(-32, 0, 6),
  };
}
