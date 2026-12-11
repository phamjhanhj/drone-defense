// GATE 3 asset viewer: dist/viewer.html. Reviews every asset before sky/terrain/water/post work.
// Reuses the game's IR material swap (sensors/ir.js) + ironbow post (sensors/post.js) and buildTank().
//   ?asset=<id>&mode=ir&wire=1&bbox=0&lod=1&spin=0&az=35&el=18
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { fetchManifest, loadAssets } from './world/assets.js';
import { buildTank } from './world/tank.js';
import { createIR } from './sensors/ir.js';
import { createPost } from './sensors/post.js';
import { THERMAL } from './config.js';

const $ = (id) => document.getElementById(id);
const fatal = (e) => { $('fatal').textContent += `${e && (e.stack || e.message) || e}\n`; };
addEventListener('error', (e) => fatal(e.error || e.message));
addEventListener('unhandledrejection', (e) => fatal(e.reason));

const q = new URLSearchParams(location.search);
const state = {
  ir: q.get('mode') === 'ir', wire: q.get('wire') === '1', bbox: q.get('bbox') !== '0',
  spin: q.get('spin') !== '0', lod: +(q.get('lod') || 0), id: q.get('asset') || 'abrams',
};

// ---------- renderer / scene ----------
const canvas = $('view'), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const BG = new THREE.Color(0x151a17), BG_IR = new THREE.Color(0x000000);
scene.background = BG;
scene.environmentIntensity = 0.6;
const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 2000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.autoRotateSpeed = 2.0;
const post = createPost({ renderer, scene, camera });
const ir = createIR({ scene, camera });

const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a3326, 0.7);
scene.add(sun, sun.target, hemi);

const stageGroup = new THREE.Group(); scene.add(stageGroup); // ground + grid (rebuilt per asset)
const holder = new THREE.Group(); scene.add(holder);          // current asset
let bboxHelper = null;

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false); post.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- helpers ----------
function visibleChain(o, root) { for (let p = o; p && p !== root.parent; p = p.parent) if (!p.visible) return false; return true; }
function boxOf(root) {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3(), t = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh || o.userData.proxy || !visibleChain(o, root)) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    b.union(t.copy(g.boundingBox).applyMatrix4(o.matrixWorld));
  });
  return b;
}
const matsOf = (o) => (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []);
const TEXKEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];
function stats(root) {
  let tris = 0, calls = 0; const tex = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.userData.proxy && !o.visible || !visibleChain(o, root)) return;
    const g = o.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    tris += n; calls += Array.isArray(o.material) ? Math.max(1, g.groups.length) : 1;
    for (const m of matsOf(o)) for (const k of TEXKEYS) {
      const t = m[k]; if (t && t.image && !tex.has(t.uuid)) tex.set(t.uuid, `${k} ${t.image.width}x${t.image.height}`);
    }
  });
  return { tris: Math.round(tris), calls, tex: [...tex.values()] };
}
function applyWire() {
  holder.traverse((o) => { if (o.isMesh && !o.userData.proxy) for (const m of matsOf(o)) m.wireframe = state.wire; });
}
function setIR(b) {
  state.ir = b; ir.setEnabled(b);
  scene.background = cur && cur.kind === 'hdri' ? reg.hdri : b ? BG_IR : BG; // HDRI view keeps the sky in both modes
  applyWire(); updateBar(); sync();
}
function setTemps(root, t) {
  root.traverse((o) => { if ((o.isMesh || o.isLine) && typeof o.userData.tempC !== 'number') o.userData.tempC = t; });
}

// ---------- registry / items ----------
// Assets load lazily per item (small subset manifest -> the game's loadAssets) so each view is fast and headless-friendly.
let reg = null;
const items = []; // {id, group, label, kind, ...}
const pending = new Map();
function ensure(it) {
  const man = reg.manifest, key = it.kind === 'tank' || it.kind === 'model' ? `m:${it.mid || 'abrams'}` : it.kind === 'tex' ? `t:${it.tid}` : `h:${it.hid}`;
  if (!pending.has(key)) {
    const sub = { models: {}, textures: {}, hdri: {} };
    if (key.startsWith('m:')) sub.models[key.slice(2)] = man.models[key.slice(2)];
    else if (key.startsWith('t:')) sub.textures[it.tid] = man.textures[it.tid];
    else sub.hdri[it.hid] = man.hdri[it.hid];
    pending.set(key, loadAssets(sub).then((r) => {
      Object.assign(reg.models, r.models); Object.assign(reg.textures, r.textures);
      if (r.hdri && !reg.hdri) { reg.hdri = r.hdri; reg.hdriId = r.hdriId; }
      reg.failed.push(...r.failed);
    }));
  }
  return pending.get(key);
}
function buildItems() {
  const M = reg.manifest.models || {};
  const add = (group, id, label, extra = {}) => items.push({ group, id, label, ...extra });
  add('Hero', 'abrams', 'M1A1 Abrams (buildTank)', { kind: 'tank', mid: 'abrams' });
  if (M.fpv_propeller) add('Hero', 'fpv_propeller', 'FPV propeller', { kind: 'model', mid: 'fpv_propeller', temp: 24 });
  if (M.tree_animate) {
    for (let i = 0; i < (M.tree_animate.variants || 1); i++)
      add('Trees', `tree_animate_${i}`, `Tree Animate #${i}`, { kind: 'model', mid: 'tree_animate', node: `tree${i}`, temp: THERMAL.TREE });
  }
  if (M.platano_tree) add('Trees', 'platano_tree', 'Platano Tree', { kind: 'model', mid: 'platano_tree', temp: THERMAL.TREE });
  const special = new Set(['abrams', 'fpv_propeller', 'tree_animate', 'platano_tree']);
  for (const id of Object.keys(M)) {
    if (special.has(id)) continue;
    add('Props', id, id, { kind: 'model', mid: id, temp: /rock|stone|boulder/.test(id) ? THERMAL.ROCK : /shrub|fern|branches|root|trunk/.test(id) ? THERMAL.TREE : 16 });
  }
  for (const id of Object.keys(reg.manifest.textures || {})) add('Textures', `tex_${id}`, id, { kind: 'tex', tid: id });
  for (const id of Object.keys(reg.manifest.hdri || {})) add('HDRI', `hdri_${id}`, id, { kind: 'hdri', hid: id });
}
function buildList() {
  const list = $('list'); list.textContent = '';
  let last = '';
  for (const it of items) {
    if (it.group !== last) { const h = document.createElement('h2'); h.textContent = it.group; list.appendChild(h); last = it.group; }
    const d = document.createElement('div'); d.className = 'it'; d.textContent = it.label; d.dataset.id = it.id;
    d.onclick = () => select(it.id, 0);
    it.el = d; list.appendChild(d);
  }
}

// ---------- current asset ----------
let cur = null, lodCount = 1, curBox = new THREE.Box3(), spinPaused = false;

function disposeStage() { stageGroup.traverse((o) => { o.geometry?.dispose?.(); }); stageGroup.clear(); }
function buildStage(R, step, flat) {
  disposeStage();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ color: 0x3a4033, roughness: 1 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = -R * 0.0015; disc.receiveShadow = true; disc.userData.tempC = THERMAL.GROUND;
  disc.userData.stage = true; stageGroup.add(disc);
  const n = Math.max(2, Math.round(2 * R / step));
  const grid = new THREE.GridHelper(n * step, n, 0x8aa08e, 0x56665a);
  grid.position.y = R * 0.0005; grid.userData.tempC = THERMAL.GROUND + 6; stageGroup.add(grid);
  stageGroup.visible = !flat;
}

function makeModel(it, lod) {
  const id = lod ? `${it.mid}_lod${lod}` : it.mid;
  const g = reg.models[id] || reg.models[it.mid];
  let node = it.node ? (g.scene.getObjectByName(it.node) || reg.models[it.mid].scene.getObjectByName(it.node)) : g.scene;
  node = node.clone(true);
  const h = new THREE.Group(); h.add(node);
  node.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const m of matsOf(o)) if (m.map) m.map.anisotropy = 8; } });
  const b = boxOf(h);
  node.position.x -= (b.min.x + b.max.x) / 2; node.position.z -= (b.min.z + b.max.z) / 2; node.position.y -= b.min.y;
  setTemps(h, it.temp ?? THERMAL.GROUND);
  return h;
}

function fileSize(id) { const m = reg.manifest.models[id]; return m && m.bytes ? `${(m.bytes / 1024).toFixed(0)} KB` : ''; }

let selTok = 0;
async function select(id, lod = state.lod) {
  const it = items.find((x) => x.id === id) || items[0];
  const tok = ++selTok;
  state.id = it.id;
  for (const x of items) x.el.classList.toggle('on', x === it);
  it.el.scrollIntoView({ block: 'nearest' });
  $('load').hidden = false; $('load').textContent = `Loading ${it.label}...`;
  try {
    const hd = items.find((x) => x.kind === 'hdri');
    await Promise.all([ensure(it), hd ? ensure(hd) : null]); // HDRI always: environment lighting
  } catch (e) { fatal(e); }
  if (tok !== selTok) return; // superseded by a newer selection
  $('load').hidden = true;
  show(it, lod);
}

function show(it, lod) {
  const wasIR = state.ir; ir.setEnabled(false);
  holder.traverse((o) => { if (o.isMesh && o.userData.proxy) o.material?.dispose?.(); });
  holder.clear(); if (bboxHelper) { scene.remove(bboxHelper); bboxHelper = null; }
  scene.environment = reg.hdri || null; scene.background = BG;
  state.id = it.id; cur = it;

  let credit = null, extra = '', flat = false, fov = 40;
  lodCount = 1;
  if (it.kind === 'tank') {
    const t = buildTank(91, reg); holder.add(t.root); credit = reg.manifest.models.abrams.credit;
    extra = `parts: ${Object.entries(t.parts).map(([k, v]) => `${k}:${v.length}`).join(' ')}\nhero GLB: ${t.hero ? 'yes' : 'NO (procedural fallback)'}`;
    setTemps(holder, THERMAL.GROUND);
  } else if (it.kind === 'model') {
    const mm = reg.manifest.models[it.mid]; credit = mm.credit;
    lodCount = 1 + ['lod1', 'lod2'].filter((k) => mm[k] && reg.models[`${it.mid}_${k}`]).length;
    lod = Math.min(lod, lodCount - 1); state.lod = lod;
    holder.add(makeModel(it, lod));
    extra = `LODs (manifest tris): ${[mm.tris, mm.lod1?.tris, mm.lod2?.tris].filter((x) => x != null).join(' / ')}  file ${fileSize(it.mid)}`;
    if (it.node) extra += `\nvariant node ${it.node} (of tree_animate.glb)`;
  } else if (it.kind === 'tex') {
    const T = reg.textures[it.tid]; credit = reg.manifest.textures[it.tid].credit; flat = true;
    const geo = new THREE.PlaneGeometry(4, 4); geo.setAttribute('uv1', geo.attributes.uv);
    const REP = 2; // assumed 2 m per tile
    for (const k in T) T[k].repeat.set(REP, REP);
    const mat = new THREE.MeshStandardMaterial({ map: T.diff, normalMap: T.nor_gl, roughnessMap: T.rough, aoMap: T.ao, roughness: 1, metalness: 0 });
    const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.userData.tempC = THERMAL.GROUND; m.userData.stage = true;
    holder.add(m);
    extra = `4 m x 4 m plane, ${REP}x${REP} tiles (assumes 2 m per tile)\nmaps: ${Object.keys(T).join(', ')}`;
  } else if (it.kind === 'hdri') {
    credit = reg.manifest.hdri[it.hid].credit; flat = true; fov = 55;
    scene.background = reg.hdri; scene.environment = reg.hdri; scene.environmentIntensity = 1;
    const chrome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.04 }));
    const grey = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 24), new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0, roughness: 0.9 }));
    chrome.position.set(-0.6, 0.5, 0); grey.position.set(0.6, 0.5, 0);
    for (const s of [chrome, grey]) { s.userData.tempC = 20; holder.add(s); }
    const im = reg.hdri.image;
    extra = `equirect ${im?.width}x${im?.height}, shown as background + environment (chrome/grey probes)`;
  }
  scene.environmentIntensity = it.kind === 'hdri' ? 1 : 0.6;
  camera.fov = fov; camera.updateProjectionMatrix();

  // framing
  const b = it.kind === 'hdri' ? new THREE.Box3(new THREE.Vector3(-1.1, 0, -0.5), new THREE.Vector3(1.1, 1, 0.5)) : boxOf(holder);
  curBox = b;
  const size = b.getSize(new THREE.Vector3()), ctr = b.getCenter(new THREE.Vector3());
  const maxd = Math.max(size.x, size.y, size.z);
  const R = it.kind === 'tex' ? 4 : Math.max(maxd * 1.5, 0.15);
  const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
  buildStage(R, steps.find((s) => 2 * R / s <= 40) || 10, flat);
  sun.position.set(R * 0.9, R * 1.6, R * 0.7); sun.target.position.set(0, 0, 0);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -R * 1.2; sc.right = sc.top = R * 1.2; sc.near = 0.01; sc.far = R * 6; sc.updateProjectionMatrix();
  sun.visible = hemi.visible = it.kind !== 'hdri';
  const az = THREE.MathUtils.degToRad(+(q.get('az') ?? 35)), el = THREE.MathUtils.degToRad(+(q.get('el') ?? (it.kind === 'tex' ? 40 : 16)));
  const dist = it.kind === 'tex' ? 7 : it.kind === 'hdri' ? 4 : (maxd * 0.5) / Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.25 + maxd * 0.4;
  controls.target.copy(ctr);
  camera.position.set(ctr.x + dist * Math.cos(el) * Math.sin(az), ctr.y + dist * Math.sin(el), ctr.z + dist * Math.cos(el) * Math.cos(az));
  controls.minDistance = Math.max(0.03, maxd * 0.05); controls.maxDistance = Math.max(dist * 5, 20);
  controls.update();

  // bbox
  if (it.kind === 'tank' || it.kind === 'model') {
    bboxHelper = new THREE.Box3Helper(b, 0xffe066); bboxHelper.userData.irSkip = true; bboxHelper.userData.tempC = 40; scene.add(bboxHelper);
  }

  const st = stats(holder);
  it.info = { credit, extra, st, size, lod };
  applyWire();
  state.ir = wasIR; scene.background = it.kind === 'hdri' ? reg.hdri : wasIR ? BG_IR : BG;
  ir.setEnabled(wasIR);
  updateBar(); sync(); renderInfo();
  document.documentElement.dataset.asset = it.id;
}

function renderInfo() {
  const it = cur, i = it.info, esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const f = (n) => n.toFixed(n < 1 ? 3 : 2);
  const L = [];
  L.push(`<b>${esc(it.label)}</b>  [${esc(it.id)}]`);
  if (it.kind === 'tank' || it.kind === 'model') {
    L.push(`size  ${f(i.size.x)} x ${f(i.size.y)} x ${f(i.size.z)} m (W x H x L)`);
    L.push(`LOD   ${i.lod}${lodCount > 1 ? ` of 0..${lodCount - 1}` : ' (none)'}`);
  }
  if (i.st.tris && it.kind !== 'hdri') L.push(`tris  ${i.st.tris.toLocaleString('en-US')}   draw calls ~${i.st.calls}`);
  if (i.st.tex.length) L.push(`textures: ${i.st.tex.join(', ')}`);
  if (it.kind === 'tex') L.push(`sizes: ${Object.entries(reg.textures[it.tid]).map(([k, t]) => `${k} ${t.image.width}x${t.image.height}`).join(', ')}`);
  if (i.extra) L.push(esc(i.extra));
  if (i.credit) {
    const c = i.credit; L.push('');
    L.push(`${esc(c.title || it.label)}\nby ${esc(c.author)}\nlicense: ${esc(c.license)}`);
    if (c.source) L.push(`<a href="${esc(c.source)}" target="_blank">${esc(c.source)}</a>`);
  }
  $('info').innerHTML = L.join('\n');
}

// ---------- toolbar ----------
const bar = $('bar');
function btn(label, fn) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { fn(); canvas.focus(); }; bar.appendChild(b); return b; }
const bEO = btn('EO', () => setIR(false)), bIR = btn('IR', () => setIR(true));
const bWire = btn('Wireframe', () => { state.wire = !state.wire; applyWire(); updateBar(); sync(); });
const bBox = btn('BBox', () => { state.bbox = !state.bbox; updateBar(); sync(); });
const lodBtns = document.createElement('span'); lodBtns.style.display = 'contents'; bar.appendChild(lodBtns);
function updateBar() {
  bEO.classList.toggle('on', !state.ir); bIR.classList.toggle('on', state.ir);
  bWire.classList.toggle('on', state.wire); bBox.classList.toggle('on', state.bbox);
  lodBtns.textContent = '';
  if (lodCount > 1) for (let i = 0; i < lodCount; i++) {
    const b = document.createElement('button'); b.textContent = `LOD${i}`; b.classList.toggle('on', i === (cur?.info?.lod ?? 0));
    b.onclick = () => { state.lod = i; select(state.id, i); canvas.focus(); }; lodBtns.appendChild(b);
  }
}
function sync() {
  if (bboxHelper) bboxHelper.visible = state.bbox;
  const u = new URLSearchParams(location.search);
  u.set('asset', state.id); if (state.ir) u.set('mode', 'ir'); else u.delete('mode');
  if (state.wire) u.set('wire', '1'); else u.delete('wire');
  history.replaceState(null, '', `?${u}`);
}

addEventListener('keydown', (e) => {
  if (!items.length) return;
  const idx = items.findIndex((x) => x.id === state.id);
  if (e.key === 'ArrowDown') { select(items[(idx + 1) % items.length].id, 0); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { select(items[(idx - 1 + items.length) % items.length].id, 0); e.preventDefault(); }
  else if (e.key === 'i' || e.key === 'I') setIR(!state.ir);
  else if (e.key === 'w' || e.key === 'W') { state.wire = !state.wire; applyWire(); updateBar(); sync(); }
  else if (e.key === 'b' || e.key === 'B') { state.bbox = !state.bbox; updateBar(); sync(); }
  else if (e.key === 'l' || e.key === 'L') { if (lodCount > 1) select(state.id, ((cur.info.lod) + 1) % lodCount); }
  else if (e.key === ' ') { spinPaused = !spinPaused; e.preventDefault(); }
});

// ---------- loop ----------
const dimEl = $('dim'), tmp = new THREE.Vector3();
function frame() {
  controls.autoRotate = state.spin && !spinPaused;
  controls.update();
  ir.update();
  post.render({ mode: state.ir ? 'IR' : 'EO', time: performance.now() * 0.001 });
  if (state.bbox && bboxHelper && !curBox.isEmpty()) {
    tmp.set((curBox.min.x + curBox.max.x) / 2, curBox.max.y, (curBox.min.z + curBox.max.z) / 2).project(camera);
    const s = curBox.getSize(new THREE.Vector3());
    dimEl.hidden = tmp.z > 1;
    dimEl.textContent = `${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)} m`;
    dimEl.style.left = `${(tmp.x * 0.5 + 0.5) * stage.clientWidth}px`;
    dimEl.style.top = `${(-tmp.y * 0.5 + 0.5) * stage.clientHeight - 6}px`;
  } else dimEl.hidden = true;
}

(async () => {
  try {
    resize();
    const manifest = await fetchManifest('assets/manifest.json');
    reg = { models: {}, textures: {}, hdri: null, hdriId: null, manifest, failed: [] };
    window.__assets = reg;
    buildItems(); buildList();
    if (!items.find((x) => x.id === state.id)) state.id = items[0].id;
    await select(state.id, state.lod);
    setIR(state.ir);
    renderer.setAnimationLoop(() => { try { frame(); } catch (e) { fatal(e); renderer.setAnimationLoop(null); } });
    document.documentElement.dataset.ready = '1';
    if (reg.failed.length) fatal(`failed: ${reg.failed.join(', ')}`);
  } catch (e) { fatal(e); }
})();
