import * as THREE from 'three';
import { WORLD, THERMAL } from '../config.js';
import { rng } from '../../../fresh-map/src/rng.js';
import { createDrone, createGrass } from '../../../fresh-map/src/assets/procedural.js';
import { buildTank } from './tank.js';
import { buildFrontline, inFrontline } from './frontline.js';

// ---------- noise ----------
function makeNoise(seed) {
  const h = (ix, iz) => {
    let n = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const sm = (t) => t * t * (3 - 2 * t);
  const vn = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = sm(x - ix), fz = sm(z - iz);
    const a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
  const fbm = (x, z, oct = 4) => {
    let s = 0, a = .5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += a * vn(x * f, z * f); n += a; a *= .5; f *= 2.03; }
    return s / n;
  };
  return { vn, fbm };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function canvasTex(size, paint, repeat) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function tag(o, tempC) { o.userData.tempC = tempC; return o; }

export async function buildWorld({ seed = 4207, quality = 'high' } = {}) {
  const low = quality === 'low';
  const R = rng(seed);
  const N = makeNoise(seed);
  const N2 = makeNoise(seed + 77);
  const T = WORLD.TARGET;
  const HALF = WORLD.SIZE / 2;

  // ---------- height ----------
  const rawH = (x, z) => {
    const n = N.fbm(x / 340 + 3.1, z / 340 + 7.7, 5);
    return Math.pow(Math.min(1, Math.max(0, (n - .25) * 1.7)), 1.5) * WORLD.MAX_HEIGHT * .85;
  };
  const baseT = rawH(T.x, T.z) * .5;
  const heightAt = (x, z) => {
    let h = rawH(x, z);
    const d = Math.hypot(x - T.x, z - T.z);
    const k = smooth(WORLD.TARGET_FLAT_RADIUS * .6, WORLD.TARGET_FLAT_RADIUS * 1.8, d);
    return baseT + (h - baseT) * k;
  };

  // ---------- road polyline ----------
  const zf = (x) => -150 + 25 * Math.sin(x / 230) + 10 * Math.sin(x / 71);
  const road = [];
  for (let x = -HALF; x <= 360; x += 40) road.push([x, zf(x)]);
  road.push([392, zf(360) + 12], [408, -100], [417, -84], [420, -66]);
  const roadDist = (x, z) => {
    let best = 1e9;
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i], [bx, bz] = road[i + 1];
      const dx = bx - ax, dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
      if (d < best) best = d;
    }
    return best;
  };

  const scene = new THREE.Scene();
  const fogCol = new THREE.Color(0xb9cadb);
  scene.fog = new THREE.FogExp2(fogCol, WORLD.FOG_DENSITY);
  scene.background = fogCol.clone();

  // ---------- terrain ----------
  const SEG = low ? 192 : 256;
  const tg = new THREE.PlaneGeometry(WORLD.SIZE, WORLD.SIZE, SEG, SEG);
  tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassA = new THREE.Color(0x5f6b3a), grassB = new THREE.Color(0x7d7b46), dry = new THREE.Color(0x9a8d5c);
  const dirt = new THREE.Color(0x6f5a41), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const n = N2.fbm(x / 45, z / 45, 3);
    tmp.copy(grassA).lerp(grassB, n).lerp(dry, smooth(.55, .8, N2.fbm(x / 120 + 9, z / 120, 2)) * .6);
    tmp.multiplyScalar(.85 + .3 * (h / WORLD.MAX_HEIGHT));
    const rd = roadDist(x, z);
    const dTarget = Math.hypot(x - T.x, z - T.z);
    const rk = 1 - smooth(2.6, 4.2, rd);
    tmp.lerp(dirt, rk * .95);
    // đất trần quanh mục tiêu
    tmp.lerp(dirt, (1 - smooth(6, 22, dTarget)) * .4);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tg.computeVertexNormals();
  const detail = canvasTex(256, (g, s) => {
    const rr = rng(seed + 3);
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2500; i++) {
      const v = rr.int(150, 255);
      g.fillStyle = `rgba(${v},${v},${v},.35)`;
      g.fillRect(rr() * s, rr() * s, rr.range(1, 4), rr.range(1, 4));
    }
  }, 260);
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 1, metalness: 0 }));
  terrain.name = 'terrain';
  terrain.receiveShadow = true;
  tag(terrain, THERMAL.GROUND);
  scene.add(terrain);

  // ---------- track marks (ribbon theo địa hình) ----------
  const trackMat = new THREE.MeshLambertMaterial({ color: 0x2a2018, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const trackPts = (side) => {
    const out = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const z = -100 + t * 47;
      const x = 420 + side * 1.92 + (1 - t) * (-4 + 5 * Math.sin(t * 3)) * 1;
      out.push([x, z]);
    }
    return out;
  };
  for (const side of [-1, 1]) {
    const pts = trackPts(side), verts = [], idx = [];
    pts.forEach(([x, z], i) => {
      for (const o of [-.35, .35]) verts.push(x + o, heightAt(x + o, z) + .05, z);
      if (i < pts.length - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, trackMat);
    m.name = 'trackmarks'; m.receiveShadow = true; tag(m, THERMAL.GROUND);
    // đảm bảo normal hướng lên
    scene.add(m);
    m.frustumCulled = false;
  }

  // ---------- sky ----------
  const sunEl = THREE.MathUtils.degToRad(WORLD.SUN_ELEVATION_DEG);
  const sunAz = THREE.MathUtils.degToRad(WORLD.SUN_AZIMUTH_DEG);
  const sunDir = new THREE.Vector3(Math.sin(sunAz) * Math.cos(sunEl), Math.sin(sunEl), -Math.cos(sunAz) * Math.cos(sunEl)).normalize();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3200, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: sunDir } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; uniform vec3 sunDir;
        void main(){
          float h = clamp(vD.y, -.1, 1.);
          vec3 hor = vec3(.74,.81,.88), mid = vec3(.42,.62,.86), top = vec3(.16,.36,.74);
          vec3 c = mix(hor, mid, smoothstep(0., .25, h));
          c = mix(c, top, smoothstep(.2, .9, h));
          float s = max(dot(normalize(vD), sunDir), 0.);
          c += vec3(1.,.97,.9) * (pow(s, 12.) * .12 + pow(s, 200.) * .35 + smoothstep(.9994, .9998, s) * 2.);
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
  sky.name = 'sky'; sky.userData.isSky = true; tag(sky, THERMAL.SKY);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xb4d0f5, 0x6b5a45, 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 3);
  const ty = heightAt(T.x, T.z);
  const tpos = new THREE.Vector3(T.x, ty, T.z);
  sun.position.copy(tpos).addScaledVector(sunDir, 300);
  sun.target.position.copy(tpos);
  scene.add(sun, sun.target);
  if (!low) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -125; sc.right = sc.top = 125; sc.near = 50; sc.far = 650;
    sun.shadow.bias = -.0006; sun.shadow.normalBias = .3;
  }
  const setFocus = (p) => {
    const gx = Math.round(p.x / 10) * 10, gz = Math.round(p.z / 10) * 10, gy = Math.round(p.y / 10) * 10;
    sun.target.position.set(gx, gy, gz);
    sun.position.set(gx, gy, gz).addScaledVector(sunDir, 300);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  };

  // ---------- trees ----------
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const p = crownGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + .22 * (Math.sin(x * 5.3 + y * 3.1) * Math.cos(z * 4.7 - y * 2.3));
      p.setXYZ(i, x * k, y * k, z * k);
    }
    crownGeo.computeVertexNormals();
  }
  const trunkGeo = new THREE.CylinderGeometry(.22, .38, 1, 6); trunkGeo.translate(0, .5, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2e24, roughness: 1 });

  const trees = []; // {x,z,s}
  const target0 = new THREE.Vector2(T.x, T.z);
  const okSpot = (x, z) => {
    if (Math.abs(x) > HALF - 5 || Math.abs(z) > HALF - 5) return false;
    if (roadDist(x, z) < 7) return false;
    if (Math.abs(z) < 8 || Math.abs(z - WORLD.FENCE_Z) < 4) return false;
    if (Math.hypot(x - T.x, z - T.z) < 15) return false;
    if (inFrontline(x, z) && (Math.floor(x) * 7 + Math.floor(z) * 13) % 25 !== 0) return false;
    if (Math.abs(x - T.x) < 5 && z > T.z - 60 && z < T.z + 20) return false;
    return true;
  };
  // M1.2: rừng thưa (~1/5) — cụm cây quanh xe phải nổi bật để CV phát hiện hợp lý
  const wantForest = low ? 240 : 480;
  let tries = 0;
  while (trees.length < wantForest && tries++ < 200000) {
    const x = R.range(-HALF, HALF), z = R.range(-HALF, HALF);
    const n = N2.fbm(x / 160 + 20, z / 160 + 5, 3);
    if (n < .5 || R() > (n - .45) * 3.5) continue;
    if (!okSpot(x, z)) continue;
    trees.push({ x, z, s: R.range(.8, 1.5) });
  }
  const wood = low ? 30 : 50; // cụm nhỏ, xe nằm ở bìa phía nhà (z lớn hơn) của cụm
  let w = 0; tries = 0;
  while (w < wood && tries++ < 20000) {
    const a = R() * 6.283, d = 15 + Math.sqrt(R()) * 75;
    const x = T.x + Math.cos(a) * d, z = T.z + Math.sin(a) * d;
    if (!okSpot(x, z)) continue;
    if (z > T.z + 8) continue; // bìa cụm: phía biên/nhà để trống
    trees.push({ x, z, s: R.range(.9, 1.7) }); w++;
  }
  const nT = trees.length;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, nT);
  const cA = new THREE.InstancedMesh(crownGeo, crownMat, nT);
  const cB = new THREE.InstancedMesh(crownGeo, crownMat, nT);
  const dm = new THREE.Object3D(), col = new THREE.Color();
  trees.forEach((t, i) => {
    const y = heightAt(t.x, t.z) - .2, s = t.s, rot = R() * 6.28;
    dm.rotation.set(0, rot, 0);
    dm.position.set(t.x, y, t.z); dm.scale.set(s, 5.5 * s, s); dm.updateMatrix(); trunks.setMatrixAt(i, dm.matrix);
    dm.position.set(t.x, y + 5.2 * s, t.z); dm.scale.set(3.1 * s, 2.7 * s, 3.1 * s); dm.updateMatrix(); cA.setMatrixAt(i, dm.matrix);
    dm.position.set(t.x + R.range(-.4, .4), y + 7.6 * s, t.z + R.range(-.4, .4)); dm.scale.set(2.1 * s, 2 * s, 2.1 * s); dm.updateMatrix(); cB.setMatrixAt(i, dm.matrix);
    col.setHSL(R.range(.18, .27), R.range(.3, .5), R.range(.1, .19));
    cA.setColorAt(i, col); cB.setColorAt(i, col.offsetHSL(0, 0, .02));
  });
  for (const m of [trunks, cA, cB]) {
    m.castShadow = !low; m.receiveShadow = true; m.frustumCulled = false;
    tag(m, THERMAL.TREE); scene.add(m);
  }
  trunks.name = 'trunks'; cA.name = 'crownsA'; cB.name = 'crownsB';

  // cây trùm lên xe tăng
  const canopy = [];
  const over = [[-4.6, -1.2, 1.15], [4.8, -.5, 1.2], [-4.4, 3.2, 1.0], [4.7, 3.4, 1.05], [.6, -5.3, 1.2], [-5.2, -5.2, 1.0]];
  over.forEach(([ox, oz, s], i) => {
    const x = T.x + ox, z = T.z + oz;
    const trunkH = 5.4;
    const tr = new THREE.Mesh(trunkGeo, trunkMat);
    tr.position.set(x, ty - .2, z); tr.scale.set(1.2 * s, trunkH, 1.2 * s);
    const cr = new THREE.Mesh(crownGeo, crownMat.clone());
    cr.material.color.setHSL(.2 + R() * .05, .4, .13 + R() * .04);
    cr.position.set(x - ox * .35, ty + 6.3, z - oz * .35);
    cr.scale.set(4.8 * s, 2.9 * s, 4.8 * s); cr.rotation.y = R() * 6;
    const cr2 = new THREE.Mesh(crownGeo, cr.material);
    cr2.position.set(x - ox * .7, ty + 8.4, z - oz * .7);
    cr2.scale.set(3.2 * s, 2.3 * s, 3.2 * s);
    for (const m of [tr, cr, cr2]) { m.castShadow = m.receiveShadow = !low; tag(m, THERMAL.TREE); scene.add(m); canopy.push(m); }
  });

  // ---------- rocks ----------
  const rockN = low ? 120 : 260;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x77705f, roughness: 1, flatShading: true }), rockN);
  for (let i = 0; i < rockN; i++) {
    let x, z, k = 0;
    do { x = R.range(-HALF, HALF); z = R.range(-HALF, HALF); if (i < 60) { x = T.x + R.range(-60, 60); z = T.z + R.range(-60, 60); } }
    while (!okSpot(x, z) && k++ < 20);
    const s = R.range(.4, 1.8);
    dm.position.set(x, heightAt(x, z) + s * .2, z);
    dm.rotation.set(R() * 3, R() * 3, R() * 3); dm.scale.set(s * R.range(1, 1.6), s * .7, s); dm.updateMatrix();
    rocks.setMatrixAt(i, dm.matrix);
  }
  rocks.castShadow = !low; rocks.receiveShadow = true; rocks.frustumCulled = false; rocks.name = 'rocks';
  tag(rocks, THERMAL.ROCK); scene.add(rocks);

  // ---------- border posts + fence ----------
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a699, roughness: .9 });
  const bposts = [];
  for (let x = -HALF + 50; x <= HALF; x += WORLD.POST_SPACING) bposts.push(x);
  const bp = new THREE.InstancedMesh(new THREE.BoxGeometry(.4, 1.8, .4), concrete, bposts.length);
  bposts.forEach((x, i) => { dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.position.set(x, heightAt(x, WORLD.BORDER_Z) + .9, WORLD.BORDER_Z); dm.updateMatrix(); bp.setMatrixAt(i, dm.matrix); });
  bp.castShadow = bp.receiveShadow = true; bp.frustumCulled = false; bp.name = 'border_posts';
  tag(bp, THERMAL.POST); scene.add(bp);

  const fz = WORLD.FENCE_Z, step = 10, fx = [];
  for (let x = -HALF; x <= HALF; x += step) fx.push(x);
  const fp = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, 1.7, .12), new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 1 }), fx.length);
  fx.forEach((x, i) => { dm.position.set(x, heightAt(x, fz) + .85, fz); dm.updateMatrix(); fp.setMatrixAt(i, dm.matrix); });
  fp.frustumCulled = false; fp.castShadow = !low; fp.name = 'fence_posts'; tag(fp, THERMAL.POST); scene.add(fp);
  const lv = [];
  for (const hh of [.6, 1.4]) for (let i = 0; i < fx.length - 1; i++) {
    lv.push(fx[i], heightAt(fx[i], fz) + hh, fz, fx[i + 1], heightAt(fx[i + 1], fz) + hh, fz);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3));
  const wire = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3c3c38 }));
  wire.frustumCulled = false; wire.name = 'fence_wire'; tag(wire, THERMAL.POST); scene.add(wire);

  // ---------- tiền tuyến ----------
  const frontline = buildFrontline({ THREE, scene, heightAt, rng: rng(seed + 501), quality });

  // ---------- tank ----------
  const tk = buildTank(seed);
  tk.root.position.copy(tpos);
  tk.root.rotation.y = 0.0;
  scene.add(tk.root);
  tk.root.updateMatrixWorld(true);
  const rear = tk.root.localToWorld(tk.restRear.clone());
  const center = tpos.clone().add(new THREE.Vector3(0, 1.5, 0));

  // ---------- grass ----------
  const grass = createGrass(THREE, { count: low ? 500 : 1100, radius: 25, seed: seed + 1 });
  grass.position.set(T.x, ty, T.z);
  grass.castShadow = false;
  tag(grass, THERMAL.TREE); scene.add(grass);

  // ---------- drone ----------
  const drone = createDrone(THREE);
  drone.traverse((o) => { if (o.isMesh) o.userData.tempC = THERMAL.TANK.hull + 4; });
  drone.userData.tempC = THERMAL.TANK.hull + 4;

  scene.traverse((o) => { if (o.isMesh || o.isLine) if (typeof o.userData.tempC !== 'number') o.userData.tempC = THERMAL.GROUND; });

  setFocus(center);

  const update = (dt, t) => {
    grass.userData.update?.(dt, t);
    drone.userData.update?.(dt, t);
  };

  return {
    scene, heightAt, update, drone, setFocus, frontline,
    target: {
      root: tk.root, position: tpos, center, size: tk.size, parts: tk.parts, meshes: tk.meshes,
      canopy, rear,
    },
  };
}
