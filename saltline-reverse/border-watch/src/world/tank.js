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

// M1.5: vết nứt — decal trong suốt: quầng gỉ nâu mờ + vết nứt gấp khúc sẫm kèm nhánh nhỏ
function crackTexture(seed) {
  const r = rng(seed);
  const W = 1024, H = 432;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // main path: trái → phải, lệch dọc ngẫu nhiên
  const pts = []; let y = H * 0.5;
  for (let x = 70; x <= W - 70; x += r.range(26, 50)) { y += r.range(-34, 34); y = Math.max(H * 0.28, Math.min(H * 0.72, y)); pts.push([x, y]); }
  const branches = [];
  for (let i = 2; i < pts.length - 1; i += 2) {
    const [bx, by] = pts[i]; const dir = r() < 0.5 ? -1 : 1; const seg = [[bx, by]];
    let x = bx, yy = by;
    for (let k = 0; k < 3; k++) { x += r.range(14, 34); yy += dir * r.range(14, 30); seg.push([x, yy]); }
    branches.push(seg);
  }
  const stroke = (list, w, style, blur) => {
    g.save(); g.strokeStyle = style; g.lineWidth = w; if (blur) { g.shadowColor = style; g.shadowBlur = blur; }
    g.beginPath(); list.forEach(([x, yy], i) => (i ? g.lineTo(x, yy) : g.moveTo(x, yy))); g.stroke(); g.restore();
  };
  // mảng kim loại trần / bụi sáng để vết nứt tương phản với giáp tối
  g.save(); g.translate(W / 2, H / 2); g.scale(1, 0.62);
  const rg = g.createRadialGradient(0, 0, 20, 0, 0, W * 0.48);
  rg.addColorStop(0, 'rgba(150,128,96,0.5)'); rg.addColorStop(1, 'rgba(176,150,112,0)');
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, W * 0.48, 0, 6.2832); g.fill(); g.restore();
  // halo gỉ
  for (const l of [pts, ...branches]) stroke(l, 64, 'rgba(110,60,25,0.16)', 24);
  for (const l of [pts, ...branches]) stroke(l, 34, 'rgba(120,64,26,0.3)', 10);
  // vết nứt tối (nét đậm để còn thấy ở ảnh chụp xa ~70 m)
  stroke(pts, 24, 'rgba(6,5,4,1)');
  for (const b of branches) stroke(b, 13, 'rgba(6,5,4,1)');
  stroke(pts, 7, 'rgba(0,0,0,1)');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  // đường nứt (chuẩn hoá u = x/W, v = y/H từ góc trên-trái canvas) — flow.js đổi sang toạ độ thế giới để HUD vẽ đường highlight
  t.userData.lines = [pts, ...branches].map((l) => l.map(([x, yy]) => [x / W, yy / H]));
  return t;
}

/**
 * M2.2: hero asset. Nếu registry có `abrams` thì dùng GLB làm xe hiển thị; các bộ phận (parts) là proxy box/cylinder ẩn
 * đặt theo hình học thật của GLB (dùng cho bbox ảnh chụp). Proxy `irOnly` chỉ hiện khi bật IR (ir.js bật/tắt visible)
 * để GLB (mesh gộp) vẫn có nhiệt theo bộ phận. Không có asset → quay về xe procedural.
 */
export function buildTank(seed = 91, assets = null) {
  const gltf = assets && assets.models && assets.models.abrams;
  if (gltf && gltf.scene) {
    try { return buildHeroTank(seed, gltf); } catch (e) { console.warn('[tank] hero build failed, procedural fallback:', e); }
  }
  return buildProceduralTank(seed);
}

// Toạ độ GLB: mũi +Z (nòng pháo), y=0 là mặt đất, thân xe dài z∈[-4.97, 3.05] → dịch +Z_OFF để tâm thân ≈ gốc (xe cũ).
const Z_OFF = 0.96;
const TURRET_OBJ = new Set(['Object_14', 'Object_15', 'Object_6']);
const GEAR_OBJ = new Set(['Object_11', 'Object_12']);
const MG_OBJ = new Set(['Object_5', 'Object_2', 'Object_16']);

function buildHeroTank(seed, gltf) {
  const root = new THREE.Group();
  root.name = 'target';
  const g = new THREE.Group(); g.name = 'abrams'; g.position.z = Z_OFF; root.add(g);
  const parts = { engine_deck: [], exhaust: [], running_gear: [], hull: [], turret: [], hatch: [], mg: [], barrel: [], net: [], crack: [] };
  const meshes = [];

  const model = gltf.scene.clone(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    // decal sheet misc_a.4 (Object_10, 114 tris) = số hiệu/biệt danh chiến thuật ("83", "A/4", "LIME CRUNCH", nhãn cảnh báo, tấm trắng có ngoặc)
    // → ẩn; không có cờ/ký hiệu quốc gia, nhưng gỡ để xe không mang nhận diện đơn vị thật.
    if (mats.some((m) => m && m.name === 'misc_a.4')) { o.visible = false; return; }
    o.castShadow = o.receiveShadow = true;
    const t = THERMAL.TANK;
    o.userData.tempC = GEAR_OBJ.has(o.name) ? t.running_gear : TURRET_OBJ.has(o.name) ? t.turret : MG_OBJ.has(o.name) ? t.mg : t.hull;
    o.userData.part = GEAR_OBJ.has(o.name) ? 'running_gear' : TURRET_OBJ.has(o.name) ? 'turret' : 'hull';
    for (const m of mats) if (m && m.map) m.map.anisotropy = 8;
    meshes.push(o);
  });
  g.add(model);

  // proxy: hidden=true → không bao giờ vẽ (chỉ bbox); irOnly → vẽ khi IR
  const proxyMat = new THREE.MeshBasicMaterial({ color: 0x808080 });
  const proxy = (part, geo, x, y, z, { irOnly = false, rot, tempC, side } = {}) => {
    const m = new THREE.Mesh(geo, proxyMat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(...rot);
    m.visible = false;
    m.castShadow = m.receiveShadow = false;
    m.userData.tempC = tempC ?? THERMAL.TANK[part];
    if (side) m.userData.side = side;
    m.userData.part = part;
    m.userData.proxy = true;
    if (irOnly) m.userData.irOnly = true;
    parts[part].push(m); g.add(m);
    return m;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const CY = (r, h) => new THREE.CylinderGeometry(r, r, h, 12);

  // bộ phận (toạ độ GLB)
  proxy('turret', B(3.4, 1.0, 5.0), 0, 2.5, -1.2);                                 // tháp pháo (kể cả bustle)
  proxy('barrel', B(0.27, 0.27, 3.75), 0, 2.1, 3.2);                               // nòng pháo
  proxy('hatch', CY(0.36, 0.3), -0.56, 2.45, -1.4, { irOnly: true });              // IR hatch well (lỗ tối, ấm hơn)
  // EO-visible open commander hatch at the same cupola: dark hole + lid hinged ~75°.
  // East photo stand looks almost horizontally, so a roof-plane hole reads as a closed disc.
  // Plug the GLB cupola with a black well and hinge the lid around Z so its face points +X.
  {
    const voidMat = new THREE.MeshBasicMaterial({
      color: 0x020201, side: THREE.DoubleSide, depthWrite: true,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    const olive = new THREE.MeshStandardMaterial({
      color: 0x4a5540, roughness: 0.82, metalness: 0.22, side: THREE.DoubleSide,
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x2a2e28, roughness: 0.7, metalness: 0.35 });
    const addHatch = (mesh) => {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.renderOrder = 3;
      mesh.userData.tempC = THERMAL.TANK.hatch;
      mesh.userData.part = 'hatch';
      parts.hatch.push(mesh); meshes.push(mesh); g.add(mesh);
    };
    const hx = -0.56, hy = 2.70, hz = -1.4, hr = 0.48;
    // Open-ended well (no caps — a capped cylinder reads as a closed lid from 7°).
    const well = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr * 0.78, 0.32, 22, 1, true), voidMat);
    well.position.set(hx, hy, hz);
    addHatch(well);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(hr * 0.78, 22), voidMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(hx, hy - 0.16, hz);
    addHatch(floor);
    // Mouth facing the east camera so the opening is a black disc, not a roof-plane ellipse.
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(hr * 0.82, 22), voidMat);
    mouth.rotation.y = Math.PI / 2;
    mouth.position.set(hx + 0.18, hy + 0.02, hz);
    addHatch(mouth);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.045, 8, 22), rimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(hx, hy + 0.16, hz);
    addHatch(ring);
    // Lid: box billboard facing +X, hinged ~75° (almost vertical).
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.95), olive);
    lid.position.set(hx + 0.22, hy + 0.52, hz);
    lid.rotation.z = -15 * Math.PI / 180;
    addHatch(lid);
  }
  proxy('mg', B(0.39, 0.24, 1.63), -0.45, 3.01, -0.2);                             // súng máy trên nóc (Object_5)
  proxy('engine_deck', B(2.6, 0.08, 1.2), 0, 1.915, -4.35, { irOnly: true });      // lưới tản nhiệt sau tháp
  proxy('engine_deck', B(2.8, 0.55, 0.1), 0, 1.55, -5.1, { irOnly: true });       // lưới tản nhiệt dọc tấm đuôi
  // Road wheels (measured by raycast on the GLB, +X side): 7 wheels, centres z ≈ -3.25 … 1.4 (pitch ≈ 0.775), hub height ≈ 0.42, r ≈ 0.38;
  // wheel faces at |x| ≈ 1.58, track outer face ≈ 1.70, side skirt plane |x| = 1.98 (covers y ≈ 0.8–1.5).
  const WHEEL_Z = [-3.25, -2.5, -1.72, -0.95, -0.2, 0.58, 1.38];
  const WHEEL_GEO = new THREE.CylinderGeometry(0.33, 0.33, 0.06, 20);
  const TRACK_GEO = B(0.07, 0.12, 5.7);
  const HUB_GEO = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12);
  for (const s of [-1, 1]) {
    proxy('exhaust', B(0.4, 0.28, 0.1), s * 0.9, 1.35, -5.1, { irOnly: true });
    // IR running gear: row of warm wheel discs (+ hotter hubs) and a thin warm track band along the ground run
    for (const z of WHEEL_Z) {
      proxy('running_gear', WHEEL_GEO, s * 1.73, 0.42, z, { irOnly: true, rot: [0, 0, Math.PI / 2], tempC: 30, side: s });
      proxy('running_gear', HUB_GEO, s * 1.76, 0.42, z, { irOnly: true, rot: [0, 0, Math.PI / 2], tempC: 38, side: s });
    }
    proxy('running_gear', TRACK_GEO, s * 1.74, 0.075, -0.95, { irOnly: true, tempC: 25, side: s });
  }

  // M1.5: crack decal on the vehicle's LEFT side (+X: the hull faces +Z, Y up => left = +X). The skirt is flat at x = +1.98
  // (checked by raycast over y 0.8–1.4, z -4.5…2.5) → decal at x = +2.005 + polygonOffset.
  {
    const mat = new THREE.MeshBasicMaterial({ color: 0xb4b4b4, map: crackTexture(seed + 33), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.76), mat);
    crack.position.set(2.005, 1.12, -0.5);
    crack.rotation.y = Math.PI / 2; // plane faces +X
    crack.renderOrder = 2;
    crack.userData.tempC = THERMAL.TANK.crack; crack.userData.part = 'crack';
    parts.crack.push(crack); g.add(crack);
  }

  // lưới ngụy trang phủ phần trước (đặt thấp hơn bản procedural vì GLB thấp hơn ở mũi)
  const W = 3.9, D = 3.0, seg = 10;
  const ng = new THREE.PlaneGeometry(W, D, seg, seg);
  ng.rotateX(-Math.PI / 2);
  const p = ng.attributes.position;
  const r = rng(seed + 5);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const edge = Math.max(Math.abs(x) / (W / 2), Math.abs(z) / (D / 2));
    p.setY(i, 1.85 - Math.pow(edge, 3) * .9 - (z > 0 ? z * .15 : 0) + r.range(-.05, .05));
  }
  ng.computeVertexNormals();
  const tex = netTexture(seed + 9); tex.repeat.set(2, 2);
  const net = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, transparent: false, side: THREE.DoubleSide, roughness: 1 }));
  net.position.set(0, 0, 1.9);
  net.castShadow = net.receiveShadow = true;
  net.userData.tempC = THERMAL.TANK.net; net.userData.part = 'net';
  parts.net.push(net); g.add(net);

  return { root, parts, meshes, size: new THREE.Vector3(4.2, 3.4, 8.4), restRear: new THREE.Vector3(0, 1.9, -4.35 + Z_OFF), hero: true };
}

function buildProceduralTank(seed = 91) {
  const root = new THREE.Group();
  root.name = 'target';
  const parts = { engine_deck: [], exhaust: [], running_gear: [], hull: [], turret: [], hatch: [], mg: [], barrel: [], net: [], crack: [] };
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
  add('turret', new THREE.CylinderGeometry(1.05, 1.2, .62, 12), olive, 0, 2.08, .55); // turret
  add('turret', B(.6, .35, .5), olive, .3, 2.45, .3);                    // cupola
  // Open commander hatch: dark well + lid hinged ~75° toward +X (east photo stand).
  add('hatch', new THREE.CylinderGeometry(.17, .17, .04, 14, 1, true), soot, .3, 2.62, .3);
  add('hatch', new THREE.CircleGeometry(.16, 14), soot, .3, 2.58, .3, [-Math.PI / 2, 0, 0]);
  add('hatch', new THREE.CircleGeometry(.15, 14), soot, .42, 2.64, .3, [0, Math.PI / 2, 0]);
  add('hatch', B(.05, .42, .42), olive, .52, 2.84, .3, [0, 0, -15 * Math.PI / 180]);
  // M1.4: súng máy trên nóc (giá + hộp khóa nòng + nòng hướng +Z)
  add('mg', B(.06, .22, .06), steel, -.2, 2.5, .55);
  add('mg', B(.12, .12, .42), steel, -.2, 2.66, .6);
  add('mg', new THREE.CylinderGeometry(.025, .03, .8, 8), steel, -.2, 2.67, 1.2, [Math.PI / 2, 0, 0]);
  add('mg', B(.1, .14, .1), dark, -.13, 2.6, .42);
  // running gear
  for (const s of [-1, 1]) {
    add('running_gear', B(.7, .62, 5.7), dark, s * 1.92, .52, 0);
    for (let i = -4; i <= 4; i++)
      add('running_gear', new THREE.CylinderGeometry(.32, .32, .16, 10), steel, s * 2.3, .5, i * .62, [0, 0, Math.PI / 2]);
  }
  // M1.5: crack decal on the outer face of the LEFT side (+X; nose = +Z), outside the wheel faces (x=2.4) to avoid z-fighting
  {
    const mat = new THREE.MeshBasicMaterial({ color: 0xb4b4b4, map: crackTexture(seed + 33), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.76), mat);
    crack.position.set(2.4, 0.6, -0.6);
    crack.rotation.y = Math.PI / 2; // plane faces +X
    crack.renderOrder = 2;
    crack.userData.tempC = THERMAL.TANK.crack; crack.userData.part = 'crack';
    parts.crack.push(crack); root.add(crack); // không đưa vào meshes (scan 3D/lidar)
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
