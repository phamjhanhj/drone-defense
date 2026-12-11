#!/usr/bin/env node
// Prep the 4 CC-BY Sketchfab GLBs in glbs/ -> dist/assets/models/*.glb
//   cd border-watch && npm install && node tools/prep-assets.mjs
// specGloss->metalRough, metres + origin at bottom-centre (Y-up), dedup/prune/weld, webp textures, meshopt.
// Trees additionally get a ~25% tri LOD1 (<id>_lod1.glb). Updates dist/assets/manifest.json.
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { getBounds } from '@gltf-transform/functions';
import { makeIO, countTris, optimize, writeGlb, readManifest, writeManifest, ROOT, DIST_ASSETS, kb, table } from './lib.mjs';

const JOBS = [
  // id, file, uniform scale to metres, max texture size, lod ratio
  { id: 'abrams', file: 'm1a1_abrams_main_battle_tank.glb', scale: 1, maxTex: 2048 },
  { id: 'fpv_propeller', file: '5_tri-blade_propeller.glb', scale: 1, maxTex: 2048 },
  { id: 'platano_tree', file: 'platano_tree.glb', scale: 0.01, maxTex: 1024, lod: 0.25 }, // cm -> m
  // tree_animate: the source is NOT one tree lying down -- it is THREE separate trees side by side along X (x = -187..28,
  // each ~70 wide x 75 tall, Y-up; gaps at x~-105 and x~-34) + a 5-target 'MorphBake' wind animation. The 0.76 m height
  // came from cm->m on a model whose units are not cm. 1 unit -> 0.143 m gives ~10 m trees. We split the 3 trees into
  // nodes tree0/tree1/tree2 (each bottom-centred at the origin; morph targets + animation dropped, instancing sways in shader).
  { id: 'tree_animate', file: 'tree_animate.glb', scale: 0.143, split: [-104, -34], maxTex: 1024, lod: 0.4, lodErr: 0.06, lod2: 0.12, lod2Err: 0.2 },
];
const only = process.argv.slice(2); // optional: node tools/prep-assets.mjs tree_animate
if (only.length) for (let i = JOBS.length - 1; i >= 0; i--) if (!only.includes(JOBS[i].id)) JOBS.splice(i, 1);

/** Split a multi-tree mesh into variant nodes tree0..N by triangle-centroid X (raw source units); bakes scale + bottom-centre. */
function splitVariants(doc, { split, scale }) {
  const root = doc.getRoot(), scene = root.getDefaultScene() || root.listScenes()[0];
  const buffer = root.listBuffers()[0];
  const nb = split.length + 1;
  const binOf = (x) => { let b = 0; while (b < split.length && x >= split[b]) b++; return b; };
  root.listAnimations().forEach((a) => a.dispose());
  const jobs = root.listMeshes().flatMap((m) => m.listPrimitives().map((p) => ({ m, p })));
  const v = [0, 0, 0];
  const bb = Array.from({ length: nb }, () => ({ x0: 1e9, x1: -1e9, y0: 1e9, z0: 1e9, z1: -1e9 }));
  for (const j of jobs) { // pass 1: triangles per bin + bin bounds (node transforms in this file cancel out -> raw == world)
    const pos = j.p.getAttribute('POSITION'), idx = j.p.getIndices();
    j.tris = Array.from({ length: nb }, () => []);
    for (let t = 0; t < idx.getCount() / 3; t++) {
      const ids = [0, 1, 2].map((k) => idx.getScalar(t * 3 + k));
      let cx = 0;
      for (const i of ids) { pos.getElement(i, v); cx += v[0] / 3; }
      const b = binOf(cx);
      j.tris[b].push(ids);
      for (const i of ids) {
        pos.getElement(i, v); const q = bb[b];
        q.x0 = Math.min(q.x0, v[0]); q.x1 = Math.max(q.x1, v[0]); q.y0 = Math.min(q.y0, v[1]); q.z0 = Math.min(q.z0, v[2]); q.z1 = Math.max(q.z1, v[2]);
      }
    }
  }
  const nodes = Array.from({ length: nb }, (_, k) => doc.createNode(`tree${k}`));
  for (const j of jobs) {
    const sem = j.p.listSemantics();
    for (let b = 0; b < nb; b++) {
      const remap = new Map(), order = [];
      const ind = [];
      for (const tri of j.tris[b]) for (const i of tri) { if (!remap.has(i)) { remap.set(i, order.length); order.push(i); } ind.push(remap.get(i)); }
      if (!ind.length) continue;
      const prim = doc.createPrimitive().setMaterial(j.p.getMaterial());
      for (const s of sem) {
        const src = j.p.getAttribute(s), n = src.getElementSize(), arr = new Float32Array(order.length * n), e = new Array(n).fill(0);
        order.forEach((i, o) => {
          src.getElement(i, e);
          if (s === 'POSITION') { e[0] = (e[0] - (bb[b].x0 + bb[b].x1) / 2) * scale; e[1] = (e[1] - bb[b].y0) * scale; e[2] = (e[2] - (bb[b].z0 + bb[b].z1) / 2) * scale; }
          for (let k = 0; k < n; k++) arr[o * n + k] = e[k];
        });
        prim.setAttribute(s, doc.createAccessor().setType(src.getType()).setArray(arr).setBuffer(buffer));
      }
      prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(ind)).setBuffer(buffer));
      const mesh = doc.createMesh(j.m.getName() || 'mesh').addPrimitive(prim);
      nodes[b].addChild(doc.createNode(`${j.p.getMaterial().getName()}`).setMesh(mesh));
    }
  }
  scene.listChildren().forEach((c) => scene.removeChild(c));
  nodes.forEach((n) => scene.addChild(n));
  return nodes;
}

// LOD>0 GLBs carry geometry only: at runtime env.js re-uses the LOD0 material/textures (matched by material name),
// so shipping + decoding the same textures again just costs load time.
async function stripTextures(doc) {
  for (const t of doc.getRoot().listTextures()) t.dispose();
}

const io = await makeIO();
const manifest = readManifest();
const rows = [];

for (const job of JOBS) {
  const src = join(ROOT, 'glbs', job.file);
  const srcSize = statSync(src).size;
  const probe = await io.read(src);
  const trisBefore = countTris(probe);
  const meta = (await io.readAsJSON(src)).json.asset.extras || {};

  const variants = [{ suffix: '', ratio: 0 }, ...(job.lod ? [{ suffix: '_lod1', ratio: job.lod, err: job.lodErr }] : []), ...(job.lod2 ? [{ suffix: '_lod2', ratio: job.lod2, err: job.lod2Err }] : [])];
  const entry = { url: `assets/models/${job.id}.glb`, credit: meta, srcTris: trisBefore };
  for (const v of variants) {
    const doc = await io.read(src); // fresh doc per variant
    if (job.split) splitVariants(doc, job);
    const info = await optimize(doc, { maxTex: job.maxTex, lodRatio: v.ratio, lodError: v.err, scale: job.scale, normalize: !job.split });
    if (job.split) { // per-variant sizes (m)
      const nodes = doc.getRoot().getDefaultScene().listChildren();
      info.size = nodes.map((n) => { const b = getBounds(n); return b.max.map((x, i) => +(x - b.min[i]).toFixed(1)).join('x'); }).join(' | ');
      entry.variants = nodes.length;
    }
    if (v.suffix) await stripTextures(doc, io);
    const out = join(DIST_ASSETS, 'models', `${job.id}${v.suffix}.glb`);
    await writeGlb(io, doc, out);
    const tris = countTris(doc);
    rows.push({ model: job.id + v.suffix, 'tris before': trisBefore, 'tris after': tris, 'size before': kb(srcSize), 'size after': kb(statSync(out).size), 'size m (x,y,z)': Array.isArray(info.size) ? info.size.join(' x ') : info.size, specGloss: info.converted ? 'yes' : '-' });
    if (v.suffix) entry[v.suffix.slice(1)] = { url: `assets/models/${job.id}${v.suffix}.glb`, tris };
    else { entry.tris = tris; entry.size = info.size; entry.bytes = statSync(out).size; }
  }
  manifest.models[job.id] = entry;
}

// ---- M2 env: LOD1 for heavy Poly Haven props (> 8k tris) -> ~3.5k tris, built from the already-packed dist GLBs.
if (!only.length || only.includes('props')) {
  const { simplify, prune } = await import('@gltf-transform/functions');
  const { MeshoptSimplifier, MeshoptEncoder } = await import('meshoptimizer');
  const { meshopt, weld } = await import('@gltf-transform/functions');
  const skip = new Set(['abrams', 'fpv_propeller', 'platano_tree', 'tree_animate']);
  for (const [id, e] of Object.entries(manifest.models)) {
    if (skip.has(id) || !(e.tris > 5000)) continue;
    const srcPath = join(DIST_ASSETS, 'models', `${id}.glb`);
    const doc = await io.read(srcPath);
    const target = /^(shrub|fern)/.test(id) ? 1800 : 1200; // alpha-card plants need a few more tris to keep their silhouette
    const ratio = Math.max(0.02, Math.min(0.5, target / e.tris));
    await stripTextures(doc, io, false);
    await doc.transform(weld({ tolerance: 0.0005 }), simplify({ simplifier: MeshoptSimplifier, ratio, error: id === 'boulder_01' ? 0.2 : 0.04 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const out = join(DIST_ASSETS, 'models', `${id}_lod1.glb`);
    await writeGlb(io, doc, out);
    const tris = countTris(doc);
    e.lod1 = { url: `assets/models/${id}_lod1.glb`, tris };
    rows.push({ model: id + '_lod1', 'tris before': e.tris, 'tris after': tris, 'size before': kb(e.bytes || 0), 'size after': kb(statSync(out).size), 'size m (x,y,z)': '-', specGloss: '-' });
  }
}

writeManifest(manifest);
table(rows);
console.log(`manifest: ${join(DIST_ASSETS, 'manifest.json')}`);
