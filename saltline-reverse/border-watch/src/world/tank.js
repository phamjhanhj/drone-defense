// Xe tăng tách mesh theo bộ phận nhiệt. Local frame: mũi +Z, đuôi -Z, y=0 là mặt đất.
import * as THREE from 'three';
import { THERMAL } from '../config.js';
import { rng } from '../../../fresh-map/src/rng.js';
import { metalTexture } from '../../../fresh-map/src/textures.js';

function netTexture(seed) {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  const cols = ['#3d4a2c', '#4f5a33', '#2f3a24', '#5d5636', '#44502e'];
  for (let i = 0; i < 700; i++) {
    g.fillStyle = r.pick(cols);
    g.save();
    g.translate(r() * 256, r() * 256);
    g.rotate(r() * 6.28);
    g.beginPath();
    g.ellipse(0, 0, r.range(5, 14), r.range(2, 5), 0, 0, 6.28);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildTank(seed = 91) {
  const root = new THREE.Group();
  root.name = 'target';
  const parts = { engine_deck: [], exhaust: [], running_gear: [], hull: [], barrel: [], net: [] };
  const meshes = [];
  const olive = new THREE.MeshStandardMaterial({ map: metalTexture(0x4a5540, seed, false), color: 0xffffff, roughness: .85, metalness: .2, emissive: 0x2a3322, emissiveIntensity: .6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d201b, roughness: .95 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x4f5650, roughness: .5, metalness: .6 });
  const grille = new THREE.MeshStandardMaterial({ color: 0x2a2d28, roughness: .7, metalness: .5 });
  const soot = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .9 });

  const add = (part, geo, material, x, y, z, rot) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    m.userData.tempC = THERMAL.TANK[part];
    m.userData.part = part;
    parts[part].push(m); meshes.push(m); root.add(m);
    return m;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // hull
  add('hull', B(3.5, .85, 5.2), olive, 0, 1.02, 0);
  add('hull', B(3.5, .5, 1.5), olive, 0, 1.25, 2.6, [.38, 0, 0]);      // glacis (mũi)
  add('hull', B(3.1, .35, 3.3), olive, 0, 1.62, .7);                   // thượng tầng
  add('hull', new THREE.CylinderGeometry(1.05, 1.2, .62, 12), olive, 0, 2.08, .55); // turret
  add('hull', B(.6, .35, .5), olive, .3, 2.45, .3);                    // cupola
  // running gear
  for (const s of [-1, 1]) {
    add('running_gear', B(.7, .62, 5.7), dark, s * 1.92, .52, 0);
    for (let i = -4; i <= 4; i++)
      add('running_gear', new THREE.CylinderGeometry(.32, .32, .16, 10), steel, s * 2.3, .5, i * .62, [0, 0, Math.PI / 2]);
  }
  // barrel (hướng +Z)
  add('barrel', new THREE.CylinderGeometry(.12, .14, 3.4, 10), steel, 0, 2.1, 3.0, [Math.PI / 2, 0, 0]);
  // engine deck: lưới tản nhiệt phẳng ở 1/3 sau, sau tháp pháo
  add('engine_deck', B(2.7, .1, 1.7), grille, 0, 1.5, -1.7);
  for (let i = -3; i <= 3; i++) add('engine_deck', B(.08, .06, 1.6), steel, i * .38, 1.57, -1.7);
  // exhaust trên tấm đuôi
  for (const s of [-1, 1])
    add('exhaust', new THREE.CylinderGeometry(.14, .16, .5, 10), soot, s * 1.0, 1.15, -2.75, [Math.PI / 2, 0, 0]);

  // camo net phủ ~40% thân trước
  const W = 3.9, D = 3.0, seg = 10;
  const ng = new THREE.PlaneGeometry(W, D, seg, seg);
  ng.rotateX(-Math.PI / 2);
  const p = ng.attributes.position;
  const r = rng(seed + 5);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);          // z∈[-1.5,1.5], +z = mũi
    const edge = Math.max(Math.abs(x) / (W / 2), Math.abs(z) / (D / 2));
    p.setY(i, 2.0 - Math.pow(edge, 3) * .9 - (z > 0 ? z * .3 : 0) + r.range(-.05, .05));
  }
  ng.computeVertexNormals();
  const tex = netTexture(seed + 9); tex.repeat.set(2, 2);
  const netMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, transparent: false, side: THREE.DoubleSide, roughness: 1 });
  const net = new THREE.Mesh(ng, netMat);
  net.position.set(0, 0, 2.0);
  net.castShadow = net.receiveShadow = true;
  net.userData.tempC = THERMAL.TANK.net; net.userData.part = 'net';
  parts.net.push(net); root.add(net);

  return { root, parts, meshes, size: new THREE.Vector3(4.4, 2.9, 7.4), restRear: new THREE.Vector3(0, 1.6, -1.7) };
}
