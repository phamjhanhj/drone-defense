import * as THREE from 'three';
import { WORLD, THERMAL, FLIGHT, GAP, gapDist, slotDist } from '../config.js';
import { rng } from '../../../fresh-map/src/rng.js';
import { createDrone, createGrass } from '../../../fresh-map/src/assets/procedural.js';
import { buildTank } from './tank.js';
import { buildFrontline, inFrontline } from './frontline.js';
import { buildTracks } from './tracks.js';
import { buildEnvironment } from './env.js';
import { applyHdri } from './sky.js';
import { createTerrainMaterial, buildControlMap } from './terrainMat.js';
import { createPondWater } from './water.js';
import { installAtmosphereFog, createSkyDome, createFarGround, createDust, createTufts } from './atmosphere.js';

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

  // ---------- pond + fuel point layout (M2 env) ----------
  // Pond: ~38 m from the tank toward the border side (az 128 deg), clear of the 6 photo azimuths (30/80/180/245/295/340).
  // Fuel point: 50 m away on the opposite (road / rear) side, az ~304 deg.
  const PA = THREE.MathUtils.degToRad(128);
  const POND = { x: T.x + Math.cos(PA) * 38, z: T.z + Math.sin(PA) * 38, r: 18, depth: 2.0, y: 0 };
  const pf = (a) => 1 + .10 * Math.sin(2 * a + .7) + .06 * Math.sin(3 * a + 2.1) + .04 * Math.sin(5 * a + 4.0); // irregular shoreline
  const pondE = (x, z) => Math.hypot(x - POND.x, z - POND.z) * pf(Math.atan2(z - POND.z, x - POND.x)); // 'effective' distance
  POND.radiusAt = (a) => POND.r / pf(a);
  const FUEL = { x: T.x + 28, z: T.z - 42 };
  // irregular, thin mud rim: patchy width (grass reaches the waterline in places, mud flats up to ~5 m elsewhere)
  const pondMud = (x, z) => {
    const pe = pondE(x, z);
    if (pe > POND.r + 8) return 0;
    const n = N2.fbm(x / 5.5 + 40, z / 5.5 - 13, 3), n2 = N2.fbm(x / 21 + 5, z / 21 + 9, 2);
    const width = .6 + 4.6 * smooth(.32, .72, n2) * (.35 + 1.0 * n);
    return 1 - smooth(POND.r * .9, POND.r + width, pe);
  };

  // ---------- height ----------
  const rawH = (x, z) => {
    const n = N.fbm(x / 340 + 3.1, z / 340 + 7.7, 5);
    return Math.pow(Math.min(1, Math.max(0, (n - .25) * 1.7)), 1.5) * WORLD.MAX_HEIGHT * .85;
  };
  const baseT = rawH(T.x, T.z) * .5;
  POND.y = baseT - 0.4;
  const heightAt = (x, z) => {
    let h = rawH(x, z);
    const d = Math.hypot(x - T.x, z - T.z);
    const k = smooth(WORLD.TARGET_FLAT_RADIUS * .6, WORLD.TARGET_FLAT_RADIUS * 1.8, d);
    h = baseT + (h - baseT) * k;
    const pe = pondE(x, z);
    if (pe < POND.r * 2.7) {
      h = baseT + (h - baseT) * smooth(POND.r * 1.2, POND.r * 2.7, pe); // flat rim
      const t = Math.min(1, pe / (POND.r * 1.35));
      h -= POND.depth * (1 - t * t) * (1 - t * t);                      // shallow basin, water line at pe = r
    }
    return h;
  };

  // ---------- road polyline ----------
  const zf = (x) => -150 + 25 * Math.sin(x / 230) + 10 * Math.sin(x / 71);
  const road = [];
  for (let x = -HALF; x <= 360; x += 40) road.push([x, zf(x)]);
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
  const assets = typeof window !== 'undefined' ? window.__assets : null;
  const sunEl = THREE.MathUtils.degToRad(WORLD.SUN_ELEVATION_DEG);
  const sunAz = THREE.MathUtils.degToRad(WORLD.SUN_AZIMUTH_DEG);
  const sunDir = new THREE.Vector3(Math.sin(sunAz) * Math.cos(sunEl), Math.sin(sunEl), -Math.cos(sunAz) * Math.cos(sunEl)).normalize();
  // M2 Phase 2b: HDRI sky + IBL (sunDir is overwritten with the HDRI sun, rotated to the game's sun azimuth). Fallback: procedural sky.
  let hl = null;
  if (assets?.hdri && typeof window !== 'undefined' && window.__renderer) {
    try { hl = applyHdri({ renderer: window.__renderer, scene, hdri: assets.hdri, sunDir, sunAzDeg: WORLD.SUN_AZIMUTH_DEG, sunRatio: 3.0 }); }
    catch (e) { console.warn('[sky] HDRI setup failed, procedural sky:', e); hl = null; scene.environment = null; }
  }
  const fogCol = hl ? hl.horizon.clone().multiplyScalar(1.0) : new THREE.Color(0xb9cadb);
  scene.fog = new THREE.FogExp2(fogCol, WORLD.FOG_DENSITY);
  if (!hl) scene.background = fogCol.clone();
  installAtmosphereFog(sunDir); // height/distance haze + sun-warm tint shared with the sky dome horizon
  const sunIntensity = hl ? hl.sunIntensity : 3;
  const sunColor = new THREE.Color(1.0, .95, .86);

  // ---------- terrain ----------
  const SEG = low ? 192 : 256;
  const tg = new THREE.PlaneGeometry(WORLD.SIZE, WORLD.SIZE, SEG, SEG);
  tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassA = new THREE.Color(0x5f6b3a), grassB = new THREE.Color(0x7d7b46), dry = new THREE.Color(0x9a8d5c);
  const dirt = new THREE.Color(0x6f5a41), mudC = new THREE.Color(0x40362a), tmp = new THREE.Color();
  const paint = (x, z, h) => {
    const n = N2.fbm(x / 45, z / 45, 3);
    tmp.copy(grassA).lerp(grassB, n).lerp(dry, smooth(.55, .8, N2.fbm(x / 120 + 9, z / 120, 2)) * .6);
    tmp.multiplyScalar(.85 + .3 * (h / WORLD.MAX_HEIGHT));
    const rd = roadDist(x, z);
    const dTarget = Math.hypot(x - T.x, z - T.z);
    const rk = 1 - smooth(2.6, 4.2, rd);
    tmp.lerp(dirt, rk * .95);
    // đất trần quanh mục tiêu
    tmp.lerp(dirt, (1 - smooth(4, 9, dTarget)) * .4);
    // wet mud around / under the pond
    const pm = pondMud(x, z);
    if (pm > 0) tmp.lerp(mudC, pm * .8);
    return tmp;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    paint(x, z, h);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  // The pond needs finer geometry than the 6 m terrain grid: cut a grid-aligned window out of the coarse mesh
  // and fill it with a 1 m patch whose border vertices lie on the coarse mesh edges (no cracks).
  const CELL = WORLD.SIZE / SEG, SUB = 6;
  const wi0 = Math.floor((POND.x - 36 + HALF) / CELL), wi1 = Math.ceil((POND.x + 36 + HALF) / CELL);
  const wj0 = Math.floor((POND.z - 36 + HALF) / CELL), wj1 = Math.ceil((POND.z + 36 + HALF) / CELL);
  const wx0 = -HALF + wi0 * CELL, wx1 = -HALF + wi1 * CELL, wz0 = -HALF + wj0 * CELL, wz1 = -HALF + wj1 * CELL;
  {
    tg.computeVertexNormals(); // before cutting, so the window border keeps smooth normals
    const src = tg.index.array, keep = [];
    for (let i = 0; i < src.length; i += 3) {
      const a = src[i], b = src[i + 1], c = src[i + 2];
      const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      if (cx > wx0 && cx < wx1 && cz > wz0 && cz < wz1) continue;
      keep.push(a, b, c);
    }
    tg.setIndex(keep);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const buildPondPatch = () => {
    const nx = (wi1 - wi0) * SUB, nz = (wj1 - wj0) * SUB, sx = (wx1 - wx0) / nx, sz = (wz1 - wz0) / nz;
    const P = [], C = [], Nn = [], UV = [], IDX = [];
    const lerpEdge = (fixedX, a) => { // a = coordinate along the edge
      const f = (a + HALF) / CELL, i = Math.floor(f), t = f - i, A = -HALF + i * CELL, B2 = A + CELL;
      return fixedX ? [heightAt, A, B2, t] : [heightAt, A, B2, t];
    };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = wx0 + i * sx, z = wz0 + j * sz;
      const onX = i === 0 || i === nx, onZ = j === 0 || j === nz;
      let h;
      if (onX && !onZ) { const [, A, B2, t] = lerpEdge(true, z); h = heightAt(x, A) * (1 - t) + heightAt(x, B2) * t; }
      else if (onZ && !onX) { const [, A, B2, t] = lerpEdge(false, x); h = heightAt(A, z) * (1 - t) + heightAt(B2, z) * t; }
      else h = heightAt(x, z);
      P.push(x, h, z);
      const e = .6, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
      const l = Math.hypot(gx, 1, gz); Nn.push(-gx / l, 1 / l, -gz / l);
      paint(x, z, h); C.push(tmp.r, tmp.g, tmp.b);
      UV.push((x + HALF) / WORLD.SIZE, .5 - z / WORLD.SIZE);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      IDX.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setIndex(IDX);
    return g;
  };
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
  const pondTerrain = new THREE.Mesh(buildPondPatch(), terrain.material);
  pondTerrain.name = 'terrain_pond'; pondTerrain.receiveShadow = true; pondTerrain.frustumCulled = true;
  tag(pondTerrain, THERMAL.GROUND);
  scene.add(pondTerrain);

  // ---------- pond water: planar reflection + ripple normals + depth-based shore (water.js); IR: uniform cool (tempC 11) ----------
  const water = createPondWater({
    pond: POND, heightAt, renderer: window.__renderer, sunDir,
    sunColor: sunColor.clone().multiplyScalar(sunIntensity),
    body: new THREE.Color().setScalar(hl ? (hl.skyE + .3 * sunIntensity * sunDir.y) / Math.PI : 1.2),
    sky: hl ? hl.horizon.clone() : fogCol.clone(),
  });
  const pondWater = water.mesh;
  scene.add(pondWater);
  const pond = { x: POND.x, z: POND.z, r: POND.r, y: POND.y, depth: POND.depth, radiusAt: POND.radiusAt, mesh: pondWater };

  // ---------- sky ----------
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
  // with the HDRI the EO background is the HDRI itself; the (IR-tagged) sky dome is only shown in IR (setIR)
  // EO: our own dome (HDRI + horizon haze + ridges, see atmosphere.js) instead of scene.background
  const irBG = new THREE.Color(0x000000);
  const dome = hl ? createSkyDome({
    hdri: assets.hdri, fogColor: fogCol, sunDir,
    rot3: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, hl.rotY, 0))).transpose(),
  }) : null;
  if (dome) { scene.add(dome); scene.background = null; }
  sky.visible = !hl;
  const farGround = createFarGround({ heightAt, half: HALF, low, fogColor: fogCol, sunDir });
  tag(farGround, THERMAL.GROUND); scene.add(farGround);
  const dust = createDust({ sunDir, low });
  scene.add(dust);
  const setIR = (b) => { dust.visible = !b; if (!hl) return; sky.visible = !!b; dome.visible = !b; scene.background = b ? irBG : null; };

  // ---------- lights ----------
  if (!hl) scene.add(new THREE.HemisphereLight(0xb4d0f5, 0x6b5a45, 1.25)); // with the HDRI the ambient comes from IBL
  const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
  const ty = heightAt(T.x, T.z);
  const tpos = new THREE.Vector3(T.x, ty, T.z);
  sun.position.copy(tpos).addScaledVector(sunDir, 300);
  sun.target.position.copy(tpos);
  scene.add(sun, sun.target);
  if (!low) {
    sun.castShadow = true;
    // orbit area (tank +-100 m, pond / fuel point included): 230 m ortho box on a 4096 map = 5.6 cm/texel; PCF radius -> soft edges
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -115; sc.right = sc.top = 115; sc.near = 50; sc.far = 650;
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .2; sun.shadow.radius = 2.5;
  }
  // The shadow map is only re-rendered when the focus cell changes (main.js turns autoUpdate off): the scene casters are
  // static while the camera orbits the tank, so this saves the whole shadow pass on the PHOTO/REVIEW/DEBRIEF frames.
  let focusKey = '';
  const setFocus = (p) => {
    const gx = Math.round(p.x / 10) * 10, gz = Math.round(p.z / 10) * 10, gy = Math.round(p.y / 10) * 10;
    const key = `${gx},${gy},${gz}`;
    if (key === focusKey) return;
    focusKey = key;
    sun.target.position.set(gx, gy, gz);
    sun.position.set(gx, gy, gz).addScaledVector(sunDir, 300);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    if (window.__renderer?.shadowMap) window.__renderer.shadowMap.needsUpdate = true;
  };

  // ---------- trees ----------
  // M2 env: tree meshes (GLB LODs + procedural far tier / fallback) live in env.js; here only the placement.
  const dm = new THREE.Object3D(), col = new THREE.Color();
  const trees = []; // {x,z,s}
  // đoạn đầu của vết xích (trước khi vào rừng sâu) rộng hơn để đọc được từ 110 m AGL;
  // đoạn gần xe vẫn giữ 4 m để tán cây che kín thân xe.
  const trackClearR = (x) => x < T.x - 60 ? 6.5 : GAP.WIDTH * 0.5;
  const okSpot = (x, z) => {
    if (pondE(x, z) < POND.r + 7) return false;                       // pond + shore
    if (Math.hypot(x - FUEL.x, z - FUEL.z) < 13) return false;       // fuel point
    if (Math.abs(x) > HALF - 5 || Math.abs(z) > HALF - 5) return false;
    if (roadDist(x, z) < 7) return false;
    if (Math.abs(z) < 8 || Math.abs(z - WORLD.FENCE_Z) < 4) return false;
    if (Math.hypot(x - T.x, z - T.z) < FLIGHT.HIDE_R) return false; // hull fits; surrounding crowns overhang
    if (gapDist(x, z, T) < trackClearR(x)) return false; // polyline trunk-to-trunk
    if (slotDist(x, z, T) < GAP.SLOT_HALF) return false; // HOLD→HIDE_R window only
    if (inFrontline(x, z) && (Math.floor(x) * 7 + Math.floor(z) * 13) % 25 !== 0) return false;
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
  // Dense full-height camo from ~11 m out to CAMO_R on every side, including north and the ingress side.
  // Uniform radius (not sqrt) so the 11–25 m hide is packed and no grass ring opens a vista.
  const tight = low ? 70 : 180;
  let w = 0; tries = 0;
  while (w < tight && tries++ < 80000) {
    const a = R() * 6.283, d = 11 + R() * 14; // 11–25 m
    const x = T.x + Math.cos(a) * d, z = T.z + Math.sin(a) * d;
    if (!okSpot(x, z)) continue;
    trees.push({ x, z, s: R.range(1.05, 1.75) }); w++;
  }
  const inner = low ? 100 : 260;
  let wi = 0; tries = 0;
  while (wi < inner && tries++ < 80000) {
    const a = R() * 6.283, d = 25 + R() * 25; // 25–50 m
    const x = T.x + Math.cos(a) * d, z = T.z + Math.sin(a) * d;
    if (!okSpot(x, z)) continue;
    trees.push({ x, z, s: R.range(.95, 1.7) }); wi++;
  }
  const wood = low ? 140 : 380;
  let wo = 0; tries = 0;
  while (wo < wood && tries++ < 100000) {
    const a = R() * 6.283, d = 50 + R() * (FLIGHT.CAMO_R - 50);
    const x = T.x + Math.cos(a) * d, z = T.z + Math.sin(a) * d;
    if (!okSpot(x, z)) continue;
    trees.push({ x, z, s: R.range(.95, 1.7) }); wo++;
  }
  // M1.4: dải rừng tiếp cận phía địch — drone mở màn bay thấp, nhanh trên tán rừng này; chừa khoảng trống quanh xe
  const band = low ? 450 : 1100;
  let b = 0; tries = 0;
  while (b < band && tries++ < 60000) {
    const x = R.range(-200, 560), z = R.range(-230, -12);
    const n = N2.fbm(x / 90 + 7, z / 90 + 3, 3);
    if (n < .26 || R() > (n - .16) * 2.6) continue;
    if (!okSpot(x, z)) continue;
    trees.push({ x, z, s: R.range(.85, 1.6) }); b++;
  }
  // M2.4: "flying low over a forest" — dense canopy under the whole ingress flight line (z = TARGET.z + INGRESS_START.dz, x from
  // the start to the contact point) and ~60 m to either side, thinning out with distance from the line. A minimum spacing keeps
  // crowns from piling on top of each other; okSpot keeps the tank clearing / road / pond / front line free.
  {
    const lineZ = WORLD.TARGET.z + FLIGHT.INGRESS_START.dz, x0 = WORLD.TARGET.x + FLIGHT.INGRESS_START.dx - 40, x1 = WORLD.TARGET.x - 30;
    const cell = 6, minD = 5.2, grid = new Map();
    const key = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
    const addG = (x, z) => { const kk = key(x, z); (grid.get(kk) || grid.set(kk, []).get(kk)).push(x, z); };
    for (const t of trees) addG(t.x, t.z);
    const near = (x, z) => {
      const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = grid.get((cx + i) * 4096 + cz + j); if (!a) continue;
        for (let q = 0; q < a.length; q += 2) if (Math.hypot(a[q] - x, a[q + 1] - z) < minD) return true;
      }
      return false;
    };
    const dense = low ? 900 : 3600;
    let k = 0; tries = 0;
    while (k < dense && tries++ < 200000) {
      const x = R.range(x0, x1), z = lineZ + R.range(-1, 1) * 80;
      if (R() > Math.exp(-Math.abs(z - lineZ) / 75)) continue;               // thin out towards the edges of the strip
      const n = N2.fbm(x / 70 + 31, z / 70 + 17, 3);
      if (n < .2) continue;                                                   // leave natural glades
      if (!okSpot(x, z) || near(x, z)) continue;
      addG(x, z);
      trees.push({ x, z, s: R.range(.8, 1.55) }); k++;
    }
  }
  // Pack the former east avenue (40–110 m) and the west backstop so the hold view is a short
  // window with canopy behind the hull — not a grass boulevard. Slot-edge trunks crowd the frame.
  {
    const cell = 5.2, minD = 4.4, grid = new Map();
    const key = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
    const addG = (x, z) => { const kk = key(x, z); (grid.get(kk) || grid.set(kk, []).get(kk)).push(x, z); };
    for (const t of trees) addG(t.x, t.z);
    const near = (x, z) => {
      const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = grid.get((cx + i) * 4096 + cz + j); if (!a) continue;
        for (let q = 0; q < a.length; q += 2) if (Math.hypot(a[q] - x, a[q + 1] - z) < minD) return true;
      }
      return false;
    };
    const plant = (x, z, s) => { if (!okSpot(x, z) || near(x, z)) return false; addG(x, z); trees.push({ x, z, s }); return true; };
    const eastN = low ? 90 : 320;
    let ke = 0, te = 0;
    while (ke < eastN && te++ < 140000) {
      const x = T.x + 40 + R() * 70, z = T.z + R.range(-55, 55);
      if (plant(x, z, R.range(1.05, 1.8))) ke++;
    }
    const westN = low ? 60 : 180;
    let kw = 0, tw = 0;
    while (kw < westN && tw++ < 90000) {
      const x = T.x + R.range(-75, -10), z = T.z + R.range(-45, 45);
      if (plant(x, z, R.range(1.05, 1.8))) kw++;
    }
    const hold = GAP.PTS[GAP.HOLD_I];
    const hr = Math.hypot(hold.dx, hold.dz) || 1;
    const hx = T.x + hold.dx, hz = T.z + hold.dz;
    const ix = T.x + hold.dx * (FLIGHT.HIDE_R / hr), iz = T.z + hold.dz * (FLIGHT.HIDE_R / hr);
    const sdx = ix - hx, sdz = iz - hz, slen = Math.hypot(sdx, sdz) || 1;
    const nx = -sdz / slen, nz = sdx / slen;
    for (const side of [-1, 1]) {
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const d = GAP.SLOT_HALF + 1.1 + R.range(0, 2.2);
        plant(hx + sdx * t + nx * side * d, hz + sdz * t + nz * side * d, R.range(1.2, 1.85));
      }
    }
  }
  // No inner clearing. Camo-ring trees stay full height (env.js does not clamp).
  const canopy = [];

  // ---------- terrain PBR splat (needs the tree list for the forest-floor density) ----------
  const splat = (() => {
    if (!assets) return null;
    try {
      const ctrl = buildControlMap({ SIZE: WORLD.SIZE, roadDist, pondE, POND, FUEL, T, trees, N2, pondMud, res: low ? 768 : 1024 });
      return createTerrainMaterial(assets, ctrl, WORLD.SIZE, POND);
    } catch (e) { console.warn('[terrain] PBR splat failed, vertex-colour terrain:', e); return null; }
  })();
  if (splat) { terrain.material = splat.material; pondTerrain.material = splat.material; }

  // okProp: ground clutter (rocks, ferns, shrubs...) -- nothing within 9 m of the tank, on roads, tracks, pond water, front line.
  const okProp = (x, z) => {
    if (Math.abs(x) > HALF - 5 || Math.abs(z) > HALF - 5) return false;
    if (roadDist(x, z) < 5.5) return false;
    if (Math.abs(z) < 6 || Math.abs(z - WORLD.FENCE_Z) < 3) return false;
    if (Math.hypot(x - T.x, z - T.z) < FLIGHT.HIDE_R) return false;
    if (gapDist(x, z, T) < trackClearR(x)) return false; // keep the trail clear; shrubs go on the edges
    if (slotDist(x, z, T) < GAP.SLOT_HALF) return false;
    if (inFrontline(x, z, 8)) return false;
    if (pondE(x, z) < POND.r + 3) return false;
    if (Math.hypot(x - FUEL.x, z - FUEL.z) < 11) return false;
    return true;
  };
  const env = buildEnvironment({
    scene, assets: typeof window !== 'undefined' ? window.__assets : null, heightAt, R, N2, T, trees, okProp, roadDist,
    pond: { ...pond }, fuel: FUEL, low,
  });

  // reflection pass: only trees + reeds (+ terrain / tank / fences); props, ferns, shrubs, logs are skipped
  // + the camera-relative near tree LODs (L0 < 40 m, L1 < 100 m from the camera) when the camera is far from the pond: those trees are
  // behind the mirror camera, not in the reflection.
  // Also hidden: the front line (trenches, bunkers, craters), border posts / fence, grass tuft field.
  const reflHide = [];
  water.setReflectionHide((dist) => {
    if (!reflHide.length) reflHide.push(frontline.group, tracks, bp, fp, wire, grass, tufts.mesh, dust, farGround);
    return reflHide.concat(env.group.children.filter((m) => {
      if (!m.isMesh) return false;
      const t = /^trees\d+_L(\d)_/.exec(m.name);
      if (t) return (t[1] === '0' && dist > 70) || (t[1] === '1' && dist > 140);
      return !/^reeds/.test(m.name);
    }));
  });

  // ---------- rocks (procedural fallback only: used when the Poly Haven rock models are missing) ----------
  if (!env.hasProps) {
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
  }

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
  const tracks = buildTracks({ THREE, scene, heightAt, target: T, low });

  // ---------- tank ----------
  const tk = buildTank(seed, typeof window !== 'undefined' ? window.__assets : null);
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

  // ---------- near-camera grass tufts (LOD: camera-relative field, refilled with the env LOD) ----------
  const tufts = createTufts({ heightAt, ok: (x, z) => okProp(x, z) && roadDist(x, z) > 3.2 && pondE(x, z) > POND.r + 1.2, vn: N2.vn, low });
  tag(tufts.mesh, THERMAL.TREE); scene.add(tufts.mesh);
  const updateLOD = (cam, force) => { const r = env.updateLOD(cam, force); if (r) tufts.rebuild(cam); return r; };

  const update = (dt, t) => {
    grass.userData.update?.(dt, t);
    drone.userData.update?.(dt, t);
    env.update(dt, t);
  };

  return {
    scene, heightAt, update, drone, setFocus, frontline, setIR,
    lighting: hl ? { sun: hl.sunDir.toArray().map((v) => +v.toFixed(3)), sunEl: +(hl.sunEl * 57.2958).toFixed(1), skyE: +hl.skyE.toFixed(3), sunIntensity: +sunIntensity.toFixed(2), horizon: hl.horizon.getHexString(), rotY: +hl.rotY.toFixed(3) } : null,
    waterStats: water.stats, terrainPBR: !!splat,
    pond, fuelPoint: { ...FUEL, y: heightAt(FUEL.x, FUEL.z) },
    updateLOD, envStats: () => ({ ...env.stats(), ...tufts.stats() }), sunDir: sunDir.clone(), sunColor: sunColor.clone(),
    target: {
      root: tk.root, position: tpos, center, size: tk.size, parts: tk.parts, meshes: tk.meshes,
      canopy, rear,
    },
  };
}
