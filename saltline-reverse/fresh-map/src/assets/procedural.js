import * as THREE from 'three';
import { rng } from '../rng.js';
import { metalTexture, bladeTexture } from '../textures.js';

/* Mỗi asset là MỘT HÀM. Không có file .glb/.obj, không cần chuẩn bị gì.
   Muốn thêm xe tăng/drone/cỏ mới: viết thêm hàm rồi đăng ký ở registry.js. */

const mat = (texture, color, roughness = .8, metalness = .2) =>
  new THREE.MeshStandardMaterial({ map: texture || null, color, roughness, metalness });

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Xe tăng: hull + xích + bánh + tháp pháo + nòng. ~15 primitive, sinh trong ~1ms. */
export function createTank(THREE_, opts = {}) {
  const r = rng(opts.seed ?? 91);
  const T = THREE_;
  const g = new T.Group();
  g.name = 'tank';

  const olive = mat(metalTexture(0x4a5540, r.int(1, 9999)), 0xffffff, .82, .28);
  const dark = mat(null, 0x1b1e1a, .95, .1);
  const steel = mat(null, 0x59605c, .45, .7);

  g.add(box(3.5, .85, 5.2, olive, 0, 1.02, 0));
  const glacis = box(3.5, .5, 1.5, olive, 0, 1.28, -2.5);
  glacis.rotation.x = -.38; g.add(glacis);
  g.add(box(3.1, .35, 4.6, olive, 0, 1.58, .25));

  for (const side of [-1, 1]) {
    g.add(box(.7, .62, 5.7, dark, side * 1.92, .52, 0));
    for (let i = -4; i <= 4; i++) {
      const wheel = new T.Mesh(new T.CylinderGeometry(.32, .32, .16, 10), steel);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 2.3, .5, i * .62);
      wheel.castShadow = true; g.add(wheel);
    }
  }

  const turret = new T.Mesh(new T.CylinderGeometry(1.05, 1.2, .62, 12), olive);
  turret.position.set(0, 1.98, .35); turret.castShadow = true; g.add(turret);
  const barrel = new T.Mesh(new T.CylinderGeometry(.12, .14, 3.2, 10), steel);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 2.05, -1.9); g.add(barrel);
  const antenna = new T.Mesh(new T.CylinderGeometry(.015, .02, 1.7, 6), dark);
  antenna.position.set(.75, 2.85, .9); g.add(antenna);

  const lamp = new T.Mesh(new T.SphereGeometry(.09, 8, 8),
    new T.MeshStandardMaterial({ color: 0xff5a40, emissive: 0xff3a20, emissiveIntensity: 3 }));
  lamp.position.set(-1.1, 1.5, -2.55); g.add(lamp);

  g.userData.assetType = 'tank';
  g.userData.update = (dt, t) => { turret.rotation.y = Math.sin(t * .25) * .12; };
  return g;
}

/** Drone 4 rotor: thân + cần + cánh quạt quay + đèn. */
export function createDrone(THREE_, opts = {}) {
  const T = THREE_;
  const g = new T.Group();
  g.name = 'drone';
  const shell = mat(null, 0x343a3f, .5, .55);
  const arm = mat(null, 0x1f2428, .7, .4);
  const rotorMat = mat(null, 0x8d9aa3, .4, .65);

  g.add(box(.78, .2, .78, shell));
  const dome = new T.Mesh(new T.SphereGeometry(.28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  dome.position.y = .1; g.add(dome);
  g.add(box(.18, .26, .5, arm, 0, -.18, 0));

  const rotors = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const a = box(.11, .07, .95, arm, sx * .32, .06, sz * .32);
    a.rotation.y = sx === sz ? Math.PI / 4 : -Math.PI / 4;
    g.add(a);
    const hub = new T.Mesh(new T.CylinderGeometry(.07, .07, .12, 8), arm);
    hub.position.set(sx * .62, .14, sz * .62); g.add(hub);
    const blade = new T.Mesh(new T.BoxGeometry(1.0, .015, .075), rotorMat);
    blade.position.set(sx * .62, .21, sz * .62); g.add(blade);
    rotors.push(blade);
    const led = new T.Mesh(new T.SphereGeometry(.035, 6, 6),
      new T.MeshStandardMaterial({ color: sz < 0 ? 0x60ff9a : 0xff5a40,
        emissive: sz < 0 ? 0x30ff80 : 0xff3820, emissiveIntensity: 4 }));
    led.position.set(sx * .72, .1, sz * .72); g.add(led);
  }

  g.userData.assetType = 'drone';
  g.userData.update = (dt) => { for (const b of rotors) b.rotation.y += dt * 42; };
  return g;
}

/** Cỏ/bụi: InstancedMesh, hàng trăm cụm nhưng chỉ 1 draw call. */
export function createGrass(THREE_, opts = {}) {
  const T = THREE_;
  const count = opts.count ?? 700;
  const radius = opts.radius ?? 14;
  const r = rng(opts.seed ?? 12);
  const geo = new T.PlaneGeometry(.16, .55);
  geo.translate(0, .27, 0);
  const material = new T.MeshStandardMaterial({
    map: bladeTexture(opts.seed ?? 12), color: 0xb8c68b, transparent: true,
    alphaTest: .28, side: T.DoubleSide, roughness: 1, depthWrite: true,
  });
  const mesh = new T.InstancedMesh(geo, material, count);
  mesh.name = 'grass';
  mesh.userData.assetType = 'grass';
  const dummy = new T.Object3D();
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
    dummy.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    dummy.rotation.set(0, r() * Math.PI * 2, r.range(-.16, .16));
    const s = r.range(.6, 1.8);
    dummy.scale.set(s, s * r.range(.7, 1.4), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.update = (dt, t) => { mesh.rotation.z = Math.sin(t * 1.4) * .006; };
  return mesh;
}
