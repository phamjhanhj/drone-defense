// M2 "Trees + environment": GLB-based instanced trees (3 GLB LODs + cheap procedural far tier), scatter props,
// pond rim vegetation and the abandoned fuel point. Every set is a pool of InstancedMeshes that is re-filled by
// distance to the camera (updateLOD) -> few draw calls, bounded triangle count, correct frustum culling.
import * as THREE from 'three';
import { THERMAL, FLIGHT, GAP } from '../config.js';

export const swayTime = { value: 0 };

// ---------- helpers ----------
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _b = new THREE.Box3();

/** Wind sway in the vertex shader: bend ∝ (height above tree base / ref height)^2, per-instance phase/amplitude in aSway. */
function swayPatch(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSwayT = swayTime;
    sh.vertexShader = 'attribute vec4 aSway;\nuniform float uSwayT;\n' + sh.vertexShader.replace('#include <project_vertex>', /* glsl */`
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      {
        float k = clamp((mvPosition.y - aSway.x) / max(aSway.z, 0.1), 0.0, 1.0);
        float w = sin(uSwayT * 1.2 + aSway.y) + 0.5 * sin(uSwayT * 2.9 + aSway.y * 2.3 + mvPosition.x * 0.2);
        float fl = sin(uSwayT * 6.0 + mvPosition.x * 1.7 + mvPosition.z * 1.3 + aSway.y);
        mvPosition.xz += vec2(0.85, 0.5) * (w * aSway.w * k * k + fl * aSway.w * 0.05 * k);
        mvPosition.y -= abs(w) * aSway.w * k * k * 0.12;
      }
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => 'envSway1';
  return mat;
}

/** GLTF material -> plain MeshStandardMaterial (cheaper than Physical), optional sway, metalness capped (no env map yet). */
function stdMat(src, { sway = false } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: src.map || null, normalMap: src.normalMap || null,
    roughnessMap: src.roughnessMap || null, metalnessMap: src.metalnessMap || null,
    roughness: src.roughnessMap ? 1 : Math.max(.75, src.roughness ?? 1), metalness: Math.min(src.metalness ?? 0, .35),
    alphaTest: src.alphaTest || 0, side: src.side ?? THREE.FrontSide,
  });
  if (src.normalScale) m.normalScale.copy(src.normalScale);
  m.name = src.name;
  return sway ? swayPatch(m) : m;
}

function shallowClone(g, extra) {
  const c = new THREE.BufferGeometry();
  if (g.index) c.setIndex(g.index);
  for (const k of Object.keys(g.attributes)) c.setAttribute(k, g.attributes[k]); // morph targets deliberately dropped
  c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox;
  if (extra) for (const [k, a] of Object.entries(extra)) c.setAttribute(k, a);
  return c;
}

/** Flatten a loaded glTF into [{geo, mat, m}] (m = node matrix relative to the scene root). */
function gltfParts(gltf, matCache, id, sway, subName = null) {
  const root = gltf.scene; root.updateMatrixWorld(true);
  const parts = [];
  (subName ? root.getObjectByName(subName) : root).traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const arr = Array.isArray(o.material) ? o.material[0] : o.material;
    const key = `${id}:${arr.name}`;
    let mat = matCache.get(key);
    if (!mat) {
      mat = stdMat(arr, { sway }); matCache.set(key, mat);
      if (id === 'tree' && mat.alphaTest > 0) mat.alphaTest = .3; // keeps foliage from thinning out in the mip chain at distance
    }
    parts.push({ geo: o.geometry, mat, m: o.matrixWorld.clone() });
  });
  return parts;
}
function partsBox(parts) {
  const box = new THREE.Box3();
  for (const p of parts) {
    if (!p.geo.boundingBox) p.geo.computeBoundingBox();
    box.union(_b.copy(p.geo.boundingBox).applyMatrix4(p.m));
  }
  return box;
}

/** Average colour of the opaque pixels of a texture (used to tint the far procedural tier like the GLB foliage). */
function avgTexColor(tex, fallback) {
  try {
    const img = tex.image || tex.source?.data;
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
    if (!n) return fallback;
    return new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
  } catch { return fallback; }
}

// ---------- pooled instanced set ----------
class InstSet {
  /** lods: [{parts:[{geo,mat,m,ck?}], maxDist, cast, ck}]  items: [{x,y,z,r,m,col,col2,sy,ph,refH,amp}] */
  constructor(name, group, lods, items, { tempC, sway = false } = {}) {
    this.name = name; this.lods = lods; this.items = items; this.meshes = [];
    const cap = Math.max(1, items.length);
    lods.forEach((L, li) => {
      this.meshes.push(L.parts.map((p, pi) => {
        const extra = sway ? { aSway: new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage) } : null;
        const mesh = new THREE.InstancedMesh(shallowClone(p.geo, extra), p.mat, cap);
        mesh.name = `${name}_L${li}_${pi}`;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        mesh.count = 0; mesh.visible = false;
        mesh.castShadow = !!L.cast; mesh.receiveShadow = true;
        mesh.boundingSphere = new THREE.Sphere();
        mesh.userData.tempC = tempC;
        group.add(mesh);
        return mesh;
      }));
    });
    this.cnt = new Int32Array(lods.length);
    this.bmin = lods.map(() => new THREE.Vector3()); this.bmax = lods.map(() => new THREE.Vector3()); this.rmax = new Float32Array(lods.length);
  }

  /** cull (optional): {fx,fy,fz,half} = camera forward + conservative half-angle (rad) of the view cone; items outside it (and > 40 m away) are skipped */
  rebuild(px, py, pz, bias, cull) {
    const L = this.lods, nl = L.length, cnt = this.cnt;
    cnt.fill(0); this.rmax.fill(0);
    for (let l = 0; l < nl; l++) { this.bmin[l].set(1e9, 1e9, 1e9); this.bmax[l].set(-1e9, -1e9, -1e9); }
    for (const it of this.items) {
      const dx = it.x - px, dy = it.y - py, dz = it.z - pz;
      const d0 = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (cull && d0 > 40) {
        const c = (dx * cull.fx + dy * cull.fy + dz * cull.fz) / d0;
        if (Math.acos(c > 1 ? 1 : c < -1 ? -1 : c) > cull.half + Math.asin(Math.min(1, it.r / d0))) continue;
      }
      const d = d0 * bias;
      let l = 0; while (l < nl && d >= L[l].maxDist) l++;
      if (l === nl || !L[l].parts.length) continue;
      const k = cnt[l]++;
      const parts = L[l].parts, ms = this.meshes[l];
      for (let pi = 0; pi < parts.length; pi++) {
        const mesh = ms[pi];
        _m.multiplyMatrices(it.m, parts[pi].m).toArray(mesh.instanceMatrix.array, k * 16);
        const c = it[parts[pi].ck || L[l].ck || 'col'];
        const ca = mesh.instanceColor.array; ca[k * 3] = c.r; ca[k * 3 + 1] = c.g; ca[k * 3 + 2] = c.b;
        const sa = mesh.geometry.attributes.aSway;
        if (sa) { const a = sa.array; a[k * 4] = it.sy; a[k * 4 + 1] = it.ph; a[k * 4 + 2] = it.refH; a[k * 4 + 3] = it.amp; }
      }
      const bn = this.bmin[l], bx = this.bmax[l];
      if (it.x < bn.x) bn.x = it.x; if (it.y < bn.y) bn.y = it.y; if (it.z < bn.z) bn.z = it.z;
      if (it.x > bx.x) bx.x = it.x; if (it.y > bx.y) bx.y = it.y; if (it.z > bx.z) bx.z = it.z;
      if (it.r > this.rmax[l]) this.rmax[l] = it.r;
    }
    for (let l = 0; l < nl; l++) {
      this.meshes[l].forEach((mesh) => {
        const n = cnt[l];
        mesh.count = n; mesh.visible = n > 0;
        if (!n) return;
        mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.addUpdateRange(0, n * 3); mesh.instanceColor.needsUpdate = true;
        const sa = mesh.geometry.attributes.aSway;
        if (sa) { sa.clearUpdateRanges(); sa.addUpdateRange(0, n * 4); sa.needsUpdate = true; }
        const bs = mesh.boundingSphere;
        bs.center.addVectors(this.bmin[l], this.bmax[l]).multiplyScalar(.5);
        bs.radius = this.bmin[l].distanceTo(this.bmax[l]) * .5 + this.rmax[l] * 1.1 + 1;
      });
    }
  }
  counts() { return Array.from(this.cnt); }
}

function reedGeometry(R) {
  const pos = [], col = [], idx = [];
  for (let b = 0; b < 12; b++) {
    const a = R() * 6.283, rad = R() * .4, bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    const h = R.range(.9, 1.8), la = R() * 6.283, lean = R.range(.05, .45), fa = R() * 6.283;
    const fx = Math.cos(fa), fz = Math.sin(fa), w0 = R.range(.035, .06), SEG = 4, bladeDry = R() < .4 ? R.range(.4, 1) : 0;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG, y = t * h, off = lean * t * t * h, w = w0 * (1 - t * .92);
      const cx = bx + Math.cos(la) * off, cz = bz + Math.sin(la) * off;
      pos.push(cx - fx * w, y, cz - fz * w, cx + fx * w, y, cz + fz * w);
      // dull natural colours: dark olive stems, a few blades dried to khaki / brown towards the tips
      const dry = bladeDry * t * t;
      const cr = (.035 + .05 * t) * (1 - dry) + (.14 + .06 * t) * dry, cg = (.055 + .07 * t) * (1 - dry) + (.11 + .05 * t) * dry, cb = (.02 + .012 * t) * (1 - dry) + (.05 + .02 * t) * dry;
      for (let k = 0; k < 2; k++) col.push(cr, cg, cb);
      if (s < SEG) { const i = (b * (SEG + 1) + s) * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- main ----------
/**
 * ctx: { scene, assets, heightAt, R, N2, T, trees:[{x,z,s}], okProp(x,z), roadDist, pond:{x,z,r,y,radiusAt,dist}, fuel:{x,z}, low }
 * returns { updateLOD(camera), update(dt,t), stats(), group, hasTreeModel }
 */
export function buildEnvironment(ctx) {
  const { scene, assets, heightAt, R, N2, T, trees, okProp, pond, fuel, low } = ctx;
  const group = new THREE.Group(); group.name = 'environment';
  scene.add(group);
  const sets = [];
  const matCache = new Map();
  const col = (r, g, b) => new THREE.Color(r, g, b);
  const has = (id) => !!assets?.models?.[id];
  const modelGroupFor = (id) => ['', '_lod1', '_lod2'].map((s) => assets.models[id + s]).filter(Boolean);

  // ============ TREES ============
  const treeOK = has('tree_animate');
  const H_PROC = 9.8; // reference height of the procedural tree at scale 1 (matches the ~9.6 m average GLB variant)
  const trunkGeo = new THREE.CylinderGeometry(.22, .38, 1, 6); trunkGeo.translate(0, .5, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  { // lumpy crown (as before)
    const p = crownGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + .22 * (Math.sin(x * 5.3 + y * 3.1) * Math.cos(z * 4.7 - y * 2.3));
      p.setXYZ(i, x * k, y * k, z * k);
    }
    crownGeo.computeVertexNormals();
  }
  const procK = 1;
  const mk = (sx, sy, sz, ty) => new THREE.Matrix4().compose(new THREE.Vector3(0, ty, 0), new THREE.Quaternion(), new THREE.Vector3(sx * procK, sy * procK, sz * procK));
  const procMats = {
    trunk: swayPatch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })),
    crown: swayPatch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true })),
  };
  const procParts = [
    { geo: trunkGeo, mat: procMats.trunk, m: mk(1, 5.5, 1, 0), ck: 'colT' },
    { geo: crownGeo, mat: procMats.crown, m: mk(4.6, 2.9, 4.6, 5.0), ck: 'col2' },
    { geo: crownGeo, mat: procMats.crown, m: mk(3.0, 2.2, 3.0, 7.4), ck: 'col2' },
  ];

  // tree_animate.glb holds 3 different trees as nodes tree0..tree2 (see tools/prep-assets.mjs): each is a variant with its
  // own 3 GLB LODs. Beyond FAR m a 4th "impostor" LOD takes over: the variant itself (GLB LOD0) is rendered ONCE at startup into a
  // texture (bakeImpostor) and drawn as 3 crossed alpha-tested quads (6 tris/tree, tinted per instance like the real trees).
  // If the bake is impossible (no renderer / failure) the cheap procedural blob tree is used as before (extra set `trees_far`).
  const FAR = 260, TREE_D = [40, 100, FAR];
  let leafAvg = new THREE.Color(0x3a5a22);
  const variants = []; // {lods:[{parts,...}], H, halfW}
  const renderer = typeof window !== 'undefined' ? window.__renderer : null;

  /** Render `parts` (tree at scale 1, base at y=0) from the side with an ortho camera into a RGBA half-float texture; return the 3-quad star part. */
  function bakeImpostor(parts, box, tile) {
    const sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const w = Math.max(sz.x, sz.z) * 1.06, h = sz.y * 1.04, cy = ctr.y;
    const rt = new THREE.WebGLRenderTarget(tile, Math.round(tile * h / w) || tile, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
    rt.texture.anisotropy = 4;
    const sc = new THREE.Scene();
    // lighting ≈ the game's (hemisphere 1.25 + a sun), the sun from the viewer's upper side at a lower intensity so the baked look is view-neutral
    sc.add(new THREE.HemisphereLight(0xb4d0f5, 0x6b5a45, 1.25));
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(.45, .8, .6); sc.add(sun);
    for (const p of parts) {
      const m = p.mat;
      const bm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: m.map, normalMap: m.normalMap, alphaTest: m.alphaTest, side: m.side, roughness: 1, metalness: 0 });
      if (m.normalScale) bm.normalScale.copy(m.normalScale);
      const mesh = new THREE.Mesh(p.geo, bm); mesh.matrixAutoUpdate = false; mesh.matrix.copy(p.m); sc.add(mesh);
    }
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, .1, 200);
    cam.position.set(ctr.x, cy, 80); cam.lookAt(ctr.x, cy, 0);
    const prevT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(leafAvg, 0); renderer.clear(); renderer.render(sc, cam);
    renderer.setRenderTarget(prevT); renderer.setClearColor(prevC, prevA);
    sc.traverse((o) => { if (o.isMesh) o.material.dispose(); });
    // star of 3 vertical quads (0°, 60°, 120°), centred on the box centre in x/z
    const pos = [], uv = [], nor = [], idx = [];
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3, ex = Math.cos(a) * w / 2, ez = Math.sin(a) * w / 2, y0 = cy - h / 2, y1 = cy + h / 2, b = k * 4;
      pos.push(ctr.x - ex, y0, ctr.z - ez, ctr.x + ex, y0, ctr.z + ez, ctr.x + ex, y1, ctr.z + ez, ctr.x - ex, y1, ctr.z - ez);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const mat = new THREE.MeshBasicMaterial({ map: rt.texture, alphaTest: .33, side: THREE.DoubleSide });
    mat.color.setScalar(1.3); // the mip-filtered billboards read darker than the lit real canopy at distance
    mat.name = 'tree_impostor';
    return { geo, mat, m: new THREE.Matrix4() };
  }

  let impostorCount = 0;
  if (treeOK) {
    const lodIds = ['tree_animate', 'tree_animate_lod1', 'tree_animate_lod2'].filter(has);
    for (let vi = 0; assets.models.tree_animate.scene.getObjectByName(`tree${vi}`); vi++) {
      const lods = lodIds.map((id, i) => ({
        parts: gltfParts(assets.models[id], matCache, 'tree', true, `tree${vi}`),
        maxDist: i === lodIds.length - 1 ? FAR : TREE_D[i], cast: i < 2 && !low, ck: 'col',
      }));
      const bx = partsBox(lods[0].parts), sz = bx.getSize(new THREE.Vector3());
      variants.push({ lods, H: sz.y, halfW: Math.max(sz.x, sz.z) / 2, lodIds, box: bx });
      if (vi === 0) {
        const leaf = lods[0].parts.find((p) => /leaf/i.test(p.mat.name));
        if (leaf?.mat.map) leafAvg = avgTexColor(leaf.mat.map, leafAvg);
      }
    }
    if (renderer) {
      try {
        for (const V of variants) { V.lods.push({ parts: [bakeImpostor(V.lods[0].parts, V.box, low ? 192 : 256)], maxDist: 1e9, cast: false, ck: 'col' }); impostorCount++; }
      } catch (e) { console.warn('[env] tree impostor bake failed, procedural far tier:', e); for (const V of variants) if (V.lods.length > 3) V.lods.length = 3; impostorCount = 0; }
    }
  }
  const treeOK2 = variants.length > 0;
  if (!treeOK2) variants.push({ lods: [], H: H_PROC, halfW: 4.6 }); // procedural-only fallback

  // Camo trees stay full height. No photo-orbit LOS clamp (that cut is what made the old clearing).
  const treeItems = [], byVar = variants.map(() => []);
  let dropped = 0, clamped = 0;
  for (const t of trees) {
    const vi = Math.min(variants.length - 1, Math.floor(R() * variants.length)), V = variants[vi];
    const s = .6 + (t.s - .8) / .9 * .65; // 0.6 .. 1.25 -> ~5.5 .. 13 m
    const y = heightAt(t.x, t.z), rot = R() * 6.283;
    const sx = s * R.range(.9, 1.1);
    const m = new THREE.Matrix4().compose(_v.set(t.x, y - .1, t.z), _q.setFromEuler(_e.set((R() - .5) * .04, rot, (R() - .5) * .04)), _s.set(sx, s, sx));
    const v = R.range(.8, 1.12), yel = R() < .18 ? R.range(.05, .22) : 0;
    const c = new THREE.Color(v * (1 + yel * 1.1), v * (1 + yel * .4), v * (1 - yel * .9));
    const c2 = leafAvg.clone().multiplyScalar(v * 1.1); c2.r *= 1 + yel; c2.b *= 1 - yel;
    const it = { x: t.x, y: y + V.H * s * .5, z: t.z, r: Math.hypot(V.halfW, V.H / 2) * s, m, col: c, col2: c2, colT: col(.2, .15, .11), sy: y, ph: R() * 6.283, refH: V.H * s, amp: .7 * (.8 + R() * .5) };
    treeItems.push(it); byVar[vi].push(it);
  }
  const treeSets = [];
  if (treeOK2) variants.forEach((V, vi) => { const S = new InstSet(`trees${vi}`, group, V.lods, byVar[vi], { tempC: THERMAL.TREE, sway: true }); treeSets.push(S); sets.push(S); });
  // procedural far tier only when there is no impostor (no GLB trees at all, or the bake failed)
  const farSet = impostorCount ? null : new InstSet('trees_far', group, [{ parts: [], maxDist: treeOK2 ? FAR : 0 }, { parts: procParts, maxDist: 1e9, cast: false, ck: 'col2' }], treeItems, { tempC: THERMAL.TREE, sway: true });
  if (farSet) sets.push(farSet);
  const treeSet = { counts: () => [treeSets.map((s) => s.counts()), farSet ? farSet.counts() : []] };

  // ============ PROPS ============
  const propSets = {};
  const wind = {};
  /** def: {key,id,n,size:[lo,hi],metric:'max'|'h',sink,d:[d0,d1],tc,orient,tint,aff,amp} */
  function makeProp(def) {
    const id = def.id;
    if (!has(id)) return null;
    const lodIds = [id, `${id}_lod1`].filter(has);
    const swayOn = !!def.amp;
    const lods = lodIds.map((lid, i) => {
      const parts = gltfParts(assets.models[lid], matCache, id, swayOn);
      const last = i === lodIds.length - 1;
      return { parts, maxDist: last ? (def.d[1] ?? def.d[0]) : def.d[0], cast: i === 0 && !low && !def.noShadow, ck: 'col' };
    });
    const box0 = partsBox(lods[0].parts);
    const O = def.orient ? new THREE.Matrix4().makeRotationFromEuler(_e.set(...def.orient)) : new THREE.Matrix4();
    const bb = box0.clone().applyMatrix4(O);
    const size = bb.getSize(new THREE.Vector3());
    const B = new THREE.Matrix4().makeTranslation(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2).multiply(O);
    const metric = def.metric === 'h' ? box0.getSize(new THREE.Vector3()).y : Math.max(size.x, size.y, size.z); // 'h' = height of the upright model
    const items = [];
    const S = {
      def, items, size, metric,
      add(x, z, o = {}) {
        const sz = o.size ?? R.range(def.size[0], def.size[1]);
        const s = sz / metric * (o.k ?? 1);
        const gy = o.y ?? heightAt(x, z);
        const yy = gy - (o.sink ?? def.sink ?? .1) * size.y * s;
        const rot = o.rot ?? R() * 6.283;
        const m = new THREE.Matrix4().compose(_v.set(x, yy, z), _q.setFromEuler(_e.set(o.tx ?? 0, rot, o.tz ?? 0, 'YXZ')), _s.set(s, s, s)).multiply(B);
        const t = def.tint ? def.tint(R) : col(1, 1, 1);
        const h = size.y * s;
        const it = { x, y: gy + h * .5, z, r: .5 * Math.hypot(size.x, size.y, size.z) * s, m, col: t, col2: t, sy: gy, ph: R() * 6.283, refH: Math.max(.3, h), amp: def.amp || 0, h, top: gy + h, msz: sz * (o.k ?? 1) };
        items.push(it);
        return it;
      },
    };
    S.lods = lods; S.swayOn = swayOn; // InstSet is created in finalize(), once every item (scatter, rim, fuel point) is known
    propSets[def.key] = S;
    return S;
  }

  const grey = (lo, hi) => (r) => { const v = r.range(lo, hi); return col(v, v * r.range(.96, 1.02), v * r.range(.92, 1.0)); };
  const greenT = (r) => { const v = r.range(.75, 1.15), y = r() < .25 ? r.range(.0, .25) : 0; return col(v * (1 + y), v * (1 + y * .5), v * (1 - y * .6)); };
  const defs = [
    // sizes = max dimension in metres. Poly Haven natives: rock_07 .32, rock_09 .14, stone_01 .15, rock_moss_set 8 (a cluster of
    // 1–3 m moss rocks), boulder_01 1.83, crate pair 1.82, barrel .88 tall (200 L drum), jerrycan .5 tall, tyre .6 dia.
    // Loose rocks span 0.3–1.5 m (up-scaled pebble-size scans), boulders 2.4–4 m, clutter at (or near) native scale.
    { key: 'rock_07', id: 'rock_07', n: 60, size: [.35, 1.4], sink: .25, d: [40, 170], tc: THERMAL.ROCK, tint: grey(.7, 1.1) },
    { key: 'rock_09', id: 'rock_09', n: 60, size: [.3, 1.2], sink: .25, d: [40, 170], tc: THERMAL.ROCK, tint: grey(.7, 1.1) },
    { key: 'stone_01', id: 'stone_01', n: 40, size: [.3, .8], sink: .2, d: [35, 140], tc: THERMAL.ROCK, tint: grey(.7, 1.1) },
    { key: 'rock_moss', id: 'rock_moss_set_01', n: 5, size: [4, 6.5], sink: .25, d: [30, 260], tc: THERMAL.ROCK, big: true },
    { key: 'boulder', id: 'boulder_01', n: 8, size: [2.4, 4], sink: .3, d: [30, 260], tc: THERMAL.ROCK, big: true, tint: grey(.75, 1.05) },
    { key: 'log_a', id: 'dead_tree_trunk', n: 9, size: [3, 4.5], sink: .3, d: [22, 200], tc: 14, tint: grey(.7, 1.05), big: true },
    { key: 'log_b', id: 'dead_tree_trunk_02', n: 6, size: [3.5, 5], sink: .35, d: [22, 200], tc: 14, tint: grey(.7, 1.05), big: true },
    { key: 'branches', id: 'dry_branches_medium_01', n: 44, size: [1.2, 2.2], sink: .1, d: [40, 150], tc: 14, tint: grey(.75, 1.1) },
    { key: 'roots', id: 'root_cluster_01', n: 6, size: [2.2, 3.6], sink: .25, d: [22, 200], tc: 14, big: true, tint: grey(.75, 1.05) },
    { key: 'fern', id: 'fern_02', n: 260, size: [.9, 1.7], sink: .05, d: [40, 110], tc: THERMAL.TREE, aff: true, amp: .1, tint: greenT },
    { key: 'shrub_02', id: 'shrub_02', n: 22, size: [3, 5], sink: .05, d: [35, 150], tc: THERMAL.TREE, aff: true, amp: .12, tint: greenT },
    { key: 'shrub_03', id: 'shrub_03', n: 90, size: [1.0, 1.8], sink: .05, d: [35, 130], tc: THERMAL.TREE, aff: true, amp: .1, tint: greenT },
    { key: 'shrub_04', id: 'shrub_04', n: 90, size: [.55, 1.0], sink: .05, d: [35, 130], tc: THERMAL.TREE, aff: true, amp: .08, tint: greenT },
    // fuel point (native scale: the crate model is a closed + an open crate side by side = 1.82 m)
    { key: 'crate', id: 'old_military_crate', n: 0, size: [1.78, 1.86], sink: 0, d: [60, 250], tc: 16, tint: grey(.8, 1.0) },
    { key: 'barrel', id: 'Barrel_01', n: 0, size: [.88, .9], metric: 'h', sink: 0, d: [250], tc: 18, tint: (r) => { const v = r.range(.55, .8); return col(v, v * .86, v * .8); } },
    { key: 'barrel_lie', id: 'Barrel_01', n: 0, size: [.88, .9], metric: 'h', orient: [0, 0, Math.PI / 2], sink: 0, d: [250], tc: 18, tint: (r) => { const v = r.range(.55, .8); return col(v, v * .86, v * .8); } },
    { key: 'jerry', id: 'metal_jerrycan_green', n: 0, size: [.5, .5], metric: 'h', sink: 0, d: [60, 200], tc: 16 },
    { key: 'jerry_lie', id: 'metal_jerrycan_green', n: 0, size: [.5, .5], metric: 'h', orient: [0, 0, Math.PI / 2], sink: 0, d: [60, 200], tc: 16 },
    { key: 'tyre', id: 'old_tyre', n: 0, size: [.6, .64], orient: [Math.PI / 2, 0, 0], sink: 0, d: [250], tc: 15 },
  ];
  for (const d of defs) makeProp(d);

  // ----- scatter -----
  const path = [[-60, -90], [200, -80], [360, -60], [T.x, T.z]];
  const pathDist = (x, z) => {
    let best = 1e9;
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i], [bx, bz] = path[i + 1], dx = bx - ax, dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
    return best;
  };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const scatterFor = (S) => {
    const def = S.def;
    const nNear = Math.round(def.n * .55);
    let placed = 0, tries = 0;
    while (placed < def.n && tries++ < def.n * 60) {
      let x, z;
      if (placed < nNear) {
        const a = R() * 6.283, d = Math.sqrt(R.range(11 * 11, 80 * 80));
        x = T.x + Math.cos(a) * d; z = T.z + Math.sin(a) * d;
      } else {
        x = R.range(-100, 560); z = R.range(-232, -8);
        if (R() > Math.exp(-pathDist(x, z) / 130)) continue;
      }
      if (!okProp(x, z)) continue;
      if (def.aff) { const n = N2.fbm(x / 90 + 7, z / 90 + 3, 3); if (R() > .2 + .8 * smooth(.28, .55, n)) continue; }
      const d = Math.hypot(x - T.x, z - T.z);
      if (d < FLIGHT.HIDE_R + 2 && (def.big || def.size[1] > 1.8)) continue; // no tall props against the hull
      S.add(x, z); placed++;
    }
  };
  for (const d of defs) if (d.n && propSets[d.key]) scatterFor(propSets[d.key]);

  // ----- shrubs / ferns along the drone-gap edges (center stays clear) -----
  {
    const weave = GAP.PTS.map((p) => ({ x: T.x + p.dx, z: T.z + p.dz }));
    const kinds = ['fern', 'fern', 'shrub_04', 'shrub_03', 'shrub_02'];
    for (let i = 0; i < weave.length - 1; i++) {
      const ax = weave[i].x, az = weave[i].z, bx = weave[i + 1].x, bz = weave[i + 1].z;
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      const steps = Math.max(2, Math.round(len / 5.5));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = ax + dx * t, z = az + dz * t;
        const side = s % 2 === 0 ? 1 : -1;
        const d = GAP.WIDTH * 0.5 + R.range(0.3, 1.6);
        const px = x + nx * side * d, pz = z + nz * side * d;
        if (Math.hypot(px - T.x, pz - T.z) < 9) continue;
        const key = R.pick(kinds);
        propSets[key]?.add(px, pz);
      }
    }
  }

  // ----- pond rim: reeds, ferns, rocks -----
  const reedMat = swayPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  const reedItems = [];
  {
    // two clump geometries (different blade layouts) -> irregular, uneven stands instead of a uniform ring:
    // angular gaps where the bank is open, clumps of 3-9 reeds with a shared base height, singles and a few tall ones
    const geos = [reedGeometry(R), reedGeometry(R)];
    const nClump = low ? 10 : 20;
    const open = (a) => Math.sin(a * 2 + .6) + .8 * Math.sin(a * 5 + 2.2) + .5 * Math.sin(a * 9 + .3) > -.35;
    let made = 0, tries = 0;
    while (made < nClump && tries++ < 400) {
      const a = R() * 6.283;
      if (!open(a)) continue;
      const rc = pond.radiusAt(a) + R.range(-1.6, 1.4), cs = R.range(.5, 1.25) * (R() < .15 ? 1.35 : 1), n = R.int(2, 7);
      for (let k = 0; k < n; k++) {
        const ox = R.range(-1.1, 1.1), oz = R.range(-1.1, 1.1);
        const x = pond.x + Math.cos(a) * rc + ox, z = pond.z + Math.sin(a) * rc + oz;
        const gy = Math.max(heightAt(x, z), pond.y - .25), s = cs * R.range(.6, 1.15);
        const tilt = .06 + R() * .1;
        const m = new THREE.Matrix4().compose(_v.set(x, gy - .05, z), _q.setFromEuler(_e.set((R() - .5) * tilt * 2, R() * 6.283, (R() - .5) * tilt * 2)), _s.set(s, s * R.range(.8, 1.1), s));
        const v = R.range(.6, 1.0), wm = R() < .3 ? R.range(.05, .2) : 0;
        reedItems.push({ x, y: gy + .8, z, r: 1.4 * s, m, col: col(v * (1 + wm), v * (1 + wm * .3), v * (1 - wm)), col2: col(1, 1, 1), sy: gy, ph: R() * 6.283, refH: 1.6 * s, amp: .22, g: made & 1 });
      }
      made++;
    }
    const reedSplit = [reedItems.filter((i) => i.g === 0), reedItems.filter((i) => i.g === 1)];
    reedSplit.forEach((items, gi) => sets.push(new InstSet(`reeds${gi}`, group, [{ parts: [{ geo: geos[gi], mat: reedMat, m: new THREE.Matrix4() }], maxDist: 220, cast: false, ck: 'col' }], items, { tempC: 12, sway: true })));
  }
  const rim = (key, n, rLo, rHi) => {
    const S = propSets[key]; if (!S) return;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, rr = pond.radiusAt(a) + R.range(rLo, rHi);
      S.add(pond.x + Math.cos(a) * rr, pond.z + Math.sin(a) * rr);
    }
  };
  rim('fern', 26, 1.2, 6); rim('shrub_03', 6, 3, 8); rim('shrub_04', 8, 2, 7);
  rim('rock_07', 8, .8, 2.5); rim('rock_09', 8, .5, 2); rim('stone_01', 8, .3, 2.5);
  // the odd log at the water's edge
  { const S = propSets.log_b; if (S) { const a = 1.2; const rr = pond.radiusAt(a) + 2.2; S.add(pond.x + Math.cos(a) * rr, pond.z + Math.sin(a) * rr, { rot: a + 1.4 }); } }

  // ----- abandoned fuel point -----
  const fp = {};
  {
    const F = fuel, P = propSets;
    const at = (key, dx, dz, o) => P[key]?.add(F.x + dx, F.z + dz, o);
    const crateA = at('crate', 0, 0, { rot: .45 });
    if (crateA) { // second crate stacked, slightly rotated
      const yTop = crateA.top;
      P.crate.add(F.x + .05, F.z - .05, { y: yTop, rot: .45 + .35 });
    }
    at('crate', 2.0, 1.1, { rot: -.2 });
    at('crate', -1.4, 2.1, { rot: 1.1, tx: 0, tz: .12, y: heightAt(F.x - 1.4, F.z + 2.1) + .08 });
    // barrels: tight group of 4 standing, 1 lying, 1 leaning
    [[-3.3, -1.0], [-3.9, -.2], [-3.2, -.3], [-3.6, -1.6]].forEach(([dx, dz]) => at('barrel', dx, dz, { rot: R() * 6 }));
    at('barrel_lie', -2.4, 2.6, { rot: .7 });
    at('barrel', -4.8, 1.2, { rot: 2, tz: .35, sink: .02 });
    // jerrycans along the crates + one fallen
    [[2.6, -.9], [3.0, -.8], [2.7, -1.35], [-.9, -1.5], [-1.25, -1.35]].forEach(([dx, dz]) => at('jerry', dx, dz, { rot: R() * 6 }));
    at('jerry_lie', 3.4, .9, { rot: 1.0 });
    // tyres: a stack of three + loose ones
    const tx = F.x + 4.7, tz = F.z + 1.8, gy = heightAt(tx, tz);
    const TY = P.tyre;
    const TS = .62; // real car tyre: 0.6 m diameter, 0.17 m wide
    if (TY) { const th = TY.size.y * (TS / TY.metric); for (let i = 0; i < 3; i++) TY.add(tx + R.range(-.06, .06), tz + R.range(-.06, .06), { size: TS, y: gy + i * th * .98, rot: R() * 6, sink: 0 }); }
    at('tyre', 5.5, -.6, { rot: 1, size: TS }); at('tyre', 3.9, 3.6, { rot: 2, size: TS, tx: .0 });
    at('tyre', -.6, -2.8, { rot: 0, size: TS, tz: .25, sink: .1 }); // leaning
    // surrounding clutter
    for (let i = 0; i < 12; i++) { const a = R() * 6.283, d = R.range(5, 10); const k = R.pick(['rock_07', 'rock_09', 'stone_01', 'branches', 'fern', 'shrub_04']); const x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d; if (ctx.roadDist(x, z) > 5) P[k]?.add(x, z); }
    // trampled earth / oil stain: no more dark disc mesh -- it is part of the terrain splat (mud layer, see terrainMat.buildControlMap)
  }

  for (const S of Object.values(propSets)) {
    S.set = new InstSet(S.def.key, group, S.lods, S.items, { tempC: S.def.tc ?? 16, sway: S.swayOn });
    sets.push(S.set);
  }

  // ============ LOD driver ============
  // Items outside the camera's view cone (+ ~17° margin) are not instanced at all (halves the triangle count of a dense forest).
  // The set is rebuilt when the camera moved > 5 m, its FOV changed or it turned > 7° (the margin covers the turn in between).
  let lastX = 1e9, lastY = 0, lastZ = 0, lastBias = 0;
  const cp = new THREE.Vector3(), cd = new THREE.Vector3(), lastDir = new THREE.Vector3(), cull = { fx: 0, fy: 0, fz: 0, half: 0 };
  const CULL_MARGIN = 0.3, TURN_REBUILD = 0.12;
  function updateLOD(cam, force = false) {
    cam.getWorldPosition(cp); cam.getWorldDirection(cd);
    const bias = Math.min(1, Math.max(.2, (cam.fov || 50) / 50)); // zoom/tele -> keep higher LODs further out
    const moved = Math.hypot(cp.x - lastX, cp.y - lastY, cp.z - lastZ);
    const turned = Math.acos(Math.min(1, Math.max(-1, cd.dot(lastDir))));
    if (!force && moved < 5 && Math.abs(bias - lastBias) < .04 && turned < TURN_REBUILD) return false;
    lastX = cp.x; lastY = cp.y; lastZ = cp.z; lastBias = bias; lastDir.copy(cd);
    const vf = THREE.MathUtils.degToRad(cam.fov || 50) / 2, asp = cam.aspect || 16 / 9;
    cull.fx = cd.x; cull.fy = cd.y; cull.fz = cd.z; cull.half = Math.atan(Math.tan(vf) * Math.sqrt(1 + asp * asp)) + CULL_MARGIN;
    const c = cull.half < 3 ? cull : null;
    for (const s of sets) s.rebuild(cp.x, cp.y, cp.z, bias, c);
    return true;
  }
  const update = (dt, t) => { swayTime.value = t; };
  const stats = () => ({
    trees: treeItems.length, treeCounts: treeSet.counts(), dropped, clamped,
    props: Object.fromEntries(Object.entries(propSets).map(([k, S]) => [k, S.items.length])),
    native: Object.fromEntries(Object.entries(propSets).map(([k, S]) => [k, S.size.toArray().map((v) => +v.toFixed(2)).join('x') + ' metric ' + S.metric.toFixed(2) + ' -> in-game ' + (S.items.length ? Math.min(...S.items.map((i) => i.msz)).toFixed(2) + '..' + Math.max(...S.items.map((i) => i.msz)).toFixed(2) : '-')])),
    reeds: reedItems.length, treeModel: treeOK, impostors: impostorCount,
    tris: Object.fromEntries(sets.map((s) => [s.name, Math.round(s.meshes.flat().reduce((a, m) => a + m.count * (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0) / 1000)])),
  });
  return { updateLOD, update, stats, group, hasTreeModel: treeOK, propSets, sets, hasProps: has('rock_07') };
}
