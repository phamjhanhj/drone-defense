// LIDAR: a vertical array of beams shot FROM THE DRONE, swept horizontally across the target area (raster).
// Hits (tank / canopy / forest crowns / ground) accumulate into a ring-buffer point cloud.
// Also: optional template-match outline (setTemplate).
import * as THREE from 'three';
import { LIDAR } from '../config.js';

const TWO_PI = Math.PI * 2;
const DEG = Math.PI / 180;
const CLS_TANK = 0, CLS_CANOPY = 1, CLS_GROUND = 2;
// tank (cyan sáng, nổi bật) / canopy (xanh lá tối) / ground (hổ phách tối) — tank phải tách được khỏi tán khi lấp ló
const COLORS = [[0.6, 1.25, 1.35], [0.16, 0.5, 0.22], [0.6, 0.45, 0.2]];

function gauss() {
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TWO_PI * Math.random());
}
// deterministic hash -> [0,1)
function h2(a, b) {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const POINT_VERT = /* glsl */`
attribute vec3 color;
uniform float uPx; uniform float uSize;
varying vec3 vCol;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(-mv.z, 1.0);
  gl_PointSize = clamp(uSize * uPx / depth, 2.0, 7.0);
  vCol = color;
}
`;
const POINT_FRAG = /* glsl */`
varying vec3 vCol;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  gl_FragColor = vec4(vCol * 1.15, smoothstep(0.5, 0.25, r));
}
`;
const BEAM_VERT = /* glsl */`
attribute float aBirth; attribute float aU; attribute float aK;
uniform float uNow; uniform float uLife;
varying float vA;
void main(){
  float age = (uNow - aBirth) / uLife;
  vA = clamp(1.0 - age, 0.0, 1.0) * aK * mix(1.0, 0.45, aU);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const BEAM_FRAG = /* glsl */`
varying float vA;
void main(){ gl_FragColor = vec4(vec3(0.7, 1.0, 1.0) * vA * 0.8, vA); }
`;

export function createLidar({ scene, world, treeInstances } = {}) {
  const group = new THREE.Group();
  group.name = 'lidar';
  group.userData.irSkip = true;
  scene.add(group);

  const stats = { returns: 0, canopyOcclusion: 0, ms: 0 };
  const MAXP = LIDAR.MAX_POINTS, CH = LIDAR.CHANNELS;
  const BEAM_MAX = 1536;
  const beamStart = { frac: 0.55 };
  const tag = (o) => { o.userData.irSkip = true; o.userData.tempC = -20; o.frustumCulled = false; return o; };

  // ---- point cloud ring ----
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 3);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setDrawRange(0, 0);
  const pointMat = new THREE.ShaderMaterial({
    // depthTest false: point cloud là lớp phủ cảm biến — điểm trúng xe qua khe lá vẫn hiện dù trong ảnh EO bị tán cây che
    vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, transparent: true, depthWrite: false, depthTest: false,
    uniforms: { uPx: { value: 700 }, uSize: { value: 0.35 } },
  });
  pointMat.userData = { irSkip: true };
  const points = tag(new THREE.Points(pGeo, pointMat));
  points.renderOrder = 5;
  const _v2 = new THREE.Vector2();
  points.onBeforeRender = (renderer, _s, cam) => {
    renderer.getDrawingBufferSize(_v2);
    pointMat.uniforms.uPx.value = _v2.y / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
  };
  group.add(points);

  // ---- beams (ring of segments) ----
  const bPos = new Float32Array(BEAM_MAX * 6), bBirth = new Float32Array(BEAM_MAX * 2).fill(-1e3);
  const bU = new Float32Array(BEAM_MAX * 2), bK = new Float32Array(BEAM_MAX * 2);
  for (let i = 0; i < BEAM_MAX; i++) bU[i * 2 + 1] = 1;
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3).setUsage(THREE.DynamicDrawUsage));
  bGeo.setAttribute('aBirth', new THREE.BufferAttribute(bBirth, 1).setUsage(THREE.DynamicDrawUsage));
  bGeo.setAttribute('aU', new THREE.BufferAttribute(bU, 1));
  bGeo.setAttribute('aK', new THREE.BufferAttribute(bK, 1).setUsage(THREE.DynamicDrawUsage));
  const beamMat = new THREE.ShaderMaterial({
    vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending, uniforms: { uNow: { value: 0 }, uLife: { value: LIDAR.BEAM_LIFE } },
  });
  beamMat.userData = { irSkip: true };
  const beams = tag(new THREE.LineSegments(bGeo, beamMat));
  beams.renderOrder = 6;
  group.add(beams);

  // ---- scan-plane fan ----
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3).setUsage(THREE.DynamicDrawUsage));
  const fanMat = new THREE.MeshBasicMaterial({ color: 0x66e8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  fanMat.userData = { irSkip: true };
  const fan = tag(new THREE.Mesh(fGeo, fanMat));
  fan.renderOrder = 4; fan.visible = false;
  group.add(fan);

  // ---- state ----
  const S = {
    started: false, running: false, t: 0, duration: LIDAR.DURATION, qv: 1, sigma: 0.05,
    cols: 1, col: 0, half: 0.05, range: 100, farT: 180, head: 0, count: 0, bHead: 0,
    silhouette: 0, occluded: 0,
  };
  let clock = 0;
  let getOrigin = null, getDir = null;
  const msBuf = []; 
  const tpl = { obj: null, want: false, k: 0 };

  function setSource(o, d) { getOrigin = o; getDir = d; }

  const tgtCenter = new THREE.Vector3();
  function centerOf() {
    const t = world.target;
    return tgtCenter.copy(t.center || t.position);
  }

  // ---- intersection data ----
  const raycaster = new THREE.Raycaster();
  let list = [], meta = new Map();
  const nearSphere = new THREE.Sphere();
  let crowns = null; // {n, c: Float32Array(3n), wr, inv: Float32Array(12n), r0}
  let crownN = 0;

  function buildTargetList() {
    const t = world.target;
    list = []; meta = new Map();
    const add = (m, cls, pass) => { if (!m) return; m.updateWorldMatrix(true, false); list.push(m); meta.set(m, { cls, pass }); };
    for (const m of t.meshes || []) add(m, CLS_TANK, 0);
    for (const m of (t.parts && t.parts.net) || []) add(m, CLS_CANOPY, LIDAR.NET_PASS);
    for (const m of t.canopy || []) {
      const trunk = m.geometry && m.geometry.type === 'CylinderGeometry';
      if (trunk) add(m, CLS_CANOPY, 0); // crowns of the canopy are handled analytically (see buildCrowns)
    }
    const c = centerOf();
    nearSphere.set(c.clone(), 28);
  }

  function findTreeCrowns() {
    if (treeInstances && treeInstances.length) return treeInstances;
    const out = [];
    scene.traverse((o) => {
      if (o.isInstancedMesh && /^crowns/i.test(o.name)) out.push(o);
    });
    if (!out.length) scene.traverse((o) => {
      if (o.isInstancedMesh && o.geometry && o.geometry.type === 'IcosahedronGeometry' && !/rock/i.test(o.name)) out.push(o);
    });
    return out;
  }

  function buildCrowns() {
    const c = centerOf(), R = LIDAR.TREE_RADIUS;
    const inst = findTreeCrowns();
    const cs = [], ws = [], invs = [], r0s = [];
    const M = new THREE.Matrix4(), W = new THREE.Matrix4(), P = new THREE.Vector3(), S3 = new THREE.Vector3();
    // beam footprint / resolution loss: crowns look bigger and denser at low quality (long range)
    const infl = LIDAR.CROWN_BASE + LIDAR.CROWN_INFLATE * (1 - S.qv);
    const addCrown = (Wm, r0) => {
      P.setFromMatrixPosition(Wm);
      S3.setFromMatrixScale(Wm);
      cs.push(P.x, P.y, P.z);
      ws.push(r0 * infl * Math.max(S3.x, S3.y, S3.z));
      const e = Wm.clone().invert().elements; // column-major
      invs.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]);
      r0s.push(r0 * infl);
    };
    for (const m of (world.target.canopy || [])) {
      if (!m.isMesh || (m.geometry && m.geometry.type === 'CylinderGeometry')) continue;
      m.updateWorldMatrix(true, false);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      addCrown(m.matrixWorld, m.geometry.boundingSphere.radius * 0.85);
    }
    for (const m of inst) {
      m.updateWorldMatrix(true, false);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const r0 = m.geometry.boundingSphere.radius * 0.85;
      const n = m.count;
      for (let i = 0; i < n; i++) {
        m.getMatrixAt(i, M);
        W.multiplyMatrices(m.matrixWorld, M);
        P.setFromMatrixPosition(W);
        if (Math.hypot(P.x - c.x, P.z - c.z) > R) continue;
        addCrown(W, r0);
      }
    }
    crownN = ws.length;
    crowns = { c: Float32Array.from(cs), wr: Float32Array.from(ws), inv: Float32Array.from(invs), r0: Float32Array.from(r0s) };
  }

  // ---- ray casting ----
  const EV = 96;
  const evT = new Float32Array(EV), evPass = new Float32Array(EV), evCls = new Int8Array(EV), evId = new Int32Array(EV);
  let nEv = 0;
  const O = new THREE.Vector3(), Dv = new THREE.Vector3();
  let hitT = -1, hitCls = -1, tankSeen = false;

  function pushEv(t, cls, pass, id) {
    if (nEv >= EV) return;
    let j = nEv++;
    while (j > 0 && evT[j - 1] > t) {
      evT[j] = evT[j - 1]; evPass[j] = evPass[j - 1]; evCls[j] = evCls[j - 1]; evId[j] = evId[j - 1]; j--;
    }
    evT[j] = t; evPass[j] = pass; evCls[j] = cls; evId[j] = id;
  }

  function groundT(ox, oy, oz, dx, dy, dz, t0, t1) {
    if (t1 <= t0) return -1;
    let t = t0, f = oy + dy * t - world.heightAt(ox + dx * t, oz + dz * t);
    if (f <= 0) return -1;
    let pt = t, pf = f;
    while (t < t1) {
      t = Math.min(t1 + 0.01, t + Math.max(2, f * 0.5));
      f = oy + dy * t - world.heightAt(ox + dx * t, oz + dz * t);
      if (f <= 0) {
        let a = pt, b = t, fa = pf;
        for (let k = 0; k < 4; k++) {
          const m = (a + b) * 0.5;
          const fm = oy + dy * m - world.heightAt(ox + dx * m, oz + dz * m);
          if (fm > 0) { a = m; fa = fm; } else b = m;
        }
        const r = (a + b) * 0.5;
        return r <= t1 ? r : -1;
      }
      pt = t; pf = f;
    }
    return -1;
  }

  function castRay(id) {
    nEv = 0; tankSeen = false; hitT = -1; hitCls = -1;
    const ox = O.x, oy = O.y, oz = O.z, dx = Dv.x, dy = Dv.y, dz = Dv.z;
    // target meshes (only if the ray passes near the target)
    {
      const c = nearSphere.center;
      const lx = c.x - ox, ly = c.y - oy, lz = c.z - oz;
      const tc = lx * dx + ly * dy + lz * dz;
      const d2 = lx * lx + ly * ly + lz * lz - tc * tc;
      if (tc > 0 && d2 < nearSphere.radius * nearSphere.radius) {
        raycaster.set(O, Dv);
        raycaster.near = 0; raycaster.far = S.farT;
        const res = raycaster.intersectObjects(list, false);
        for (let i = 0; i < res.length; i++) {
          const mt = meta.get(res[i].object);
          if (!mt) continue;
          if (mt.cls === CLS_TANK) tankSeen = true;
          pushEv(res[i].distance, mt.cls, mt.pass, 1000 + i);
        }
      }
    }
    // forest crowns (analytic ellipsoids)
    if (crowns) {
      const { c, wr, inv, r0 } = crowns;
      for (let i = 0; i < crownN; i++) {
        const i3 = i * 3;
        const lx = c[i3] - ox, ly = c[i3 + 1] - oy, lz = c[i3 + 2] - oz;
        const tc = lx * dx + ly * dy + lz * dz;
        if (tc < -wr[i]) continue;
        const d2 = lx * lx + ly * ly + lz * lz - tc * tc;
        if (d2 > wr[i] * wr[i]) continue;
        const k = i * 12;
        const ox2 = inv[k] * ox + inv[k + 1] * oy + inv[k + 2] * oz + inv[k + 3];
        const oy2 = inv[k + 4] * ox + inv[k + 5] * oy + inv[k + 6] * oz + inv[k + 7];
        const oz2 = inv[k + 8] * ox + inv[k + 9] * oy + inv[k + 10] * oz + inv[k + 11];
        const dx2 = inv[k] * dx + inv[k + 1] * dy + inv[k + 2] * dz;
        const dy2 = inv[k + 4] * dx + inv[k + 5] * dy + inv[k + 6] * dz;
        const dz2 = inv[k + 8] * dx + inv[k + 9] * dy + inv[k + 10] * dz;
        const a = dx2 * dx2 + dy2 * dy2 + dz2 * dz2;
        const b = ox2 * dx2 + oy2 * dy2 + oz2 * dz2;
        const cc = ox2 * ox2 + oy2 * oy2 + oz2 * oz2 - r0[i] * r0[i];
        const disc = b * b - a * cc;
        if (disc < 0) continue;
        const sq = Math.sqrt(disc);
        let t = (-b - sq) / a;
        if (t < 0) t = (-b + sq) / a;
        if (t < 0 || t > S.farT) continue;
        pushEv(t, CLS_CANOPY, S.pass, i);
      }
    }
    for (let i = 0; i < nEv; i++) {
      if (evPass[i] > 0 && h2(id, evId[i]) < evPass[i]) continue;
      hitT = evT[i]; hitCls = evCls[i]; break;
    }
    const tmax = hitT >= 0 ? hitT : S.farT;
    const g = groundT(ox, oy, oz, dx, dy, dz, Math.max(0, S.range - 150), tmax);
    if (g >= 0) { hitT = g; hitCls = CLS_GROUND; }
  }

  // ---- column casting ----
  const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let rayId = 0;
  let lastFan = null;

  function emitterOrigin(out) {
    if (getOrigin) out.copy(getOrigin()); else out.copy(S.fallbackOrigin);
    out.y -= 1;
    return out;
  }
  function aimDir(out, origin) {
    if (getDir) out.copy(getDir()); else out.copy(centerOf()).sub(origin);
    return out.normalize();
  }

  function castColumn(k) {
    emitterOrigin(_o);
    aimDir(_d, _o);
    _r.crossVectors(_d, UP);
    if (_r.lengthSq() < 1e-6) _r.set(1, 0, 0);
    _r.normalize();
    _u.crossVectors(_r, _d).normalize();
    const h = S.half;
    const az = -h + 2 * h * (k + 0.5) / S.cols;
    const taz = Math.tan(az);
    const frac = h2(k, 77);
    const sig = S.sigma;
    O.copy(_o);
    for (let j = 0; j < CH; j++) {
      const el = -h + 2 * h * (j + frac) / CH;
      Dv.copy(_d).addScaledVector(_r, taz).addScaledVector(_u, Math.tan(el)).normalize();
      const id = rayId++;
      castRay(id);
      // occlusion statistics: rays that would hit the tank if there were no canopy
      if (tankSeen) { S.silhouette++; if (hitCls !== CLS_TANK) S.occluded++; }
      let t = hitT, cls = hitCls, vis = 1;
      if (cls < 0) { t = S.farT; vis = 0.35; }
      // beam segment: vẽ từ ~55% quãng đường (camera gần emitter → đoạn gần thành màn trắng che khung hình),
      // mỗi 2 kênh vẽ 1 tia
      if (j % 2 === 0) {
      const b = S.bHead; S.bHead = (b + 1) % BEAM_MAX;
      const t0 = beamStart.frac > 0 ? Math.max(6, t * beamStart.frac) : 1.2;
      bPos[b * 6] = O.x + Dv.x * t0; bPos[b * 6 + 1] = O.y + Dv.y * t0; bPos[b * 6 + 2] = O.z + Dv.z * t0;
      bPos[b * 6 + 3] = O.x + Dv.x * t; bPos[b * 6 + 4] = O.y + Dv.y * t; bPos[b * 6 + 5] = O.z + Dv.z * t;
      bBirth[b * 2] = bBirth[b * 2 + 1] = clock;
      bK[b * 2] = bK[b * 2 + 1] = vis;
      }
      if (cls < 0) continue;
      // point
      const p = S.head; S.head = (p + 1) % MAXP; S.count = Math.min(MAXP, S.count + 1);
      pPos[p * 3] = O.x + Dv.x * t + gauss() * sig;
      pPos[p * 3 + 1] = O.y + Dv.y * t + gauss() * sig;
      pPos[p * 3 + 2] = O.z + Dv.z * t + gauss() * sig;
      const fall = Math.min(1.1, Math.max(0.55, 1.15 - 0.5 * t / 800));
      const col = COLORS[cls];
      pCol[p * 3] = col[0] * fall; pCol[p * 3 + 1] = col[1] * fall; pCol[p * 3 + 2] = col[2] * fall;
      S.returnsTotal++;
    }
    // scan-plane fan
    const far = S.range + 30;
    const fp = fGeo.attributes.position.array;
    const dl = _d.clone().addScaledVector(_r, taz);
    const a = dl.clone().addScaledVector(_u, -Math.tan(h)).normalize().multiplyScalar(far).add(_o);
    const bb = dl.clone().addScaledVector(_u, Math.tan(h)).normalize().multiplyScalar(far).add(_o);
    fp[0] = _o.x; fp[1] = _o.y; fp[2] = _o.z;
    fp[3] = a.x; fp[4] = a.y; fp[5] = a.z; fp[6] = bb.x; fp[7] = bb.y; fp[8] = bb.z;
    fGeo.attributes.position.needsUpdate = true;
    lastFan = true;
  }

  // ---- public ----
  function clear() {
    S.started = false; S.running = false; S.t = 0; S.col = 0; S.head = 0; S.count = 0; S.bHead = 0;
    S.silhouette = 0; S.occluded = 0; S.returnsTotal = 0; rayId = 0;
    pGeo.setDrawRange(0, 0);
    bBirth.fill(-1e3);
    bGeo.attributes.aBirth.needsUpdate = true;
    fan.visible = false;
    stats.returns = 0; stats.canopyOcclusion = 0; stats.ms = 0; msBuf.length = 0;
    tpl.want = false; tpl.k = 0;
    if (tpl.obj) { group.remove(tpl.obj); tpl.obj.geometry.dispose(); tpl.obj.material.dispose(); tpl.obj = null; }
  }

  function start(qv, duration = LIDAR.DURATION) {
    clear();
    S.qv = Math.min(1, Math.max(0, qv));
    S.sigma = LIDAR.SIGMA_MIN + LIDAR.SIGMA_K * (1 - S.qv);
    const c = centerOf();
    // fallback source: 100 m from the target, 30 m up, on the border side
    S.fallbackOrigin = S.fallbackOrigin || new THREE.Vector3();
    S.fallbackOrigin.set(c.x, c.y + 30, c.z + 100);
    const o0 = emitterOrigin(new THREE.Vector3());
    S.range = Math.max(20, o0.distanceTo(c));
    S.half = Math.max(LIDAR.MIN_HALF_DEG * DEG, Math.atan(LIDAR.SPAN_M / S.range));
    S.farT = S.range + 80;
    S.pass = LIDAR.PASS * (0.4 + 0.6 * S.qv); // leaf gaps close up with range
    S.cols = Math.max(8, Math.round(LIDAR.RAYS_TOTAL / CH));
    S.duration = Math.max(0.01, duration);
    S.t = 0; S.col = 0; S.running = true; S.started = true; S.returnsTotal = 0;
    buildTargetList();
    buildCrowns();
    fan.visible = true;
  }

  function buildTemplate() {
    const tgt = world.target;
    const verts = [];
    for (const m of tgt.meshes) {
      m.updateWorldMatrix(true, false);
      const e = new THREE.EdgesGeometry(m.geometry, 25);
      e.applyMatrix4(m.matrixWorld);
      const p = e.attributes.position;
      for (let i = 0; i < p.count; i++) verts.push(p.getX(i), p.getY(i), p.getZ(i));
      e.dispose();
    }
    const arr = new Float32Array(verts);
    let minY = Infinity, maxY = -Infinity;
    for (let i = 1; i < arr.length; i += 3) { minY = Math.min(minY, arr[i]); maxY = Math.max(maxY, arr[i]); }
    const col = new Float32Array(arr.length);
    const a = new THREE.Color('#FFB347'), b = new THREE.Color('#FF4A3D'), c = new THREE.Color();
    for (let i = 0; i < arr.length; i += 3) {
      c.copy(a).lerp(b, (arr[i + 1] - minY) / Math.max(1e-3, maxY - minY));
      col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    const l = new THREE.LineSegments(g, mat);
    l.frustumCulled = false; l.renderOrder = 10;
    l.userData.tempC = -20; l.userData.irSkip = true;
    return l;
  }

  function setTemplate(on) {
    tpl.want = !!on;
    if (on && !tpl.obj) { tpl.obj = buildTemplate(); group.add(tpl.obj); tpl.k = 0; }
    if (!on && tpl.obj) tpl.obj.visible = false;
    if (on && tpl.obj) tpl.obj.visible = true;
  }

  function update(dt = 0) {
    clock += dt;
    beamMat.uniforms.uNow.value = clock;
    if (tpl.obj) {
      tpl.k = THREE.MathUtils.clamp(tpl.k + (tpl.want ? dt : 0) / 0.5, 0, 1);
      tpl.obj.material.opacity = tpl.want ? tpl.k : 0;
    }
    if (!S.started) return 0;
    const t0 = performance.now();
    if (S.running) {
      S.t = Math.min(S.duration, S.t + dt);
      const target = S.t >= S.duration ? S.cols : Math.floor(S.t / S.duration * S.cols);
      const had = S.col < target;
      while (S.col < target) castColumn(S.col++);
      if (had) {
        pGeo.attributes.position.needsUpdate = true;
        pGeo.attributes.color.needsUpdate = true;
        pGeo.setDrawRange(0, S.count);
        bGeo.attributes.position.needsUpdate = true;
        bGeo.attributes.aBirth.needsUpdate = true;
        bGeo.attributes.aK.needsUpdate = true;
        stats.returns = S.returnsTotal;
        stats.canopyOcclusion = S.silhouette ? S.occluded / S.silhouette : 0;
      }
      if (S.t >= S.duration) { S.running = false; fan.visible = false; }
    }
    const ms = performance.now() - t0;
    if (S.running || ms > 0.05) {
      msBuf.push(ms); if (msBuf.length > 30) msBuf.shift();
      stats.ms = msBuf.reduce((a, b) => a + b, 0) / msBuf.length;
    }
    return S.t / S.duration;
  }

  /** frac > 0: tia vẽ từ frac·quãng đường (FPV — camera sát emitter); 0: vẽ từ drone (3rd-person). */
  function setBeamStart(frac) { beamStart.frac = frac; }
  return { start, update, setTemplate, setSource, setBeamStart, clear, stats };
}
