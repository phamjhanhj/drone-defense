#!/usr/bin/env node
// Download CC0 Poly Haven assets (public API, generic UA, no project info sent).
//   cd border-watch && npm install && node tools/fetch-polyhaven.mjs
// Models 1k gltf -> packed to one GLB through the same optimise step; textures 1k jpg; HDRI 2k .hdr.
// Cache: border-watch/.cache/polyhaven/   Output: dist/assets/{models,textures,hdri}/   Updates manifest.json.
import { mkdirSync, existsSync, writeFileSync, readFileSync, statSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { makeIO, countTris, optimize, writeGlb, readManifest, writeManifest, ROOT, DIST_ASSETS, kb, table } from './lib.mjs';

const UA = 'asset-fetch/1.0';
const API = 'https://api.polyhaven.com/files/';
const CACHE = join(ROOT, '.cache/polyhaven');

const MODELS = ['rock_07', 'rock_09', 'stone_01', 'rock_moss_set_01', 'boulder_01', 'dead_tree_trunk', 'dead_tree_trunk_02',
  'dry_branches_medium_01', 'root_cluster_01', 'fern_02', 'shrub_02', 'shrub_03', 'shrub_04', 'old_military_crate',
  'metal_jerrycan_green', 'Barrel_01', 'old_tyre'];
const TEXTURES = ['forest_ground_04', 'brown_mud_leaves_01', 'sparse_grass', 'rocky_terrain_02', 'muddy_tracks'];
const HDRI = 'kloofendal_48d_partly_cloudy';
// map key in API json -> short name used by the game
const TEX_MAPS = { Diffuse: 'diff', nor_gl: 'nor_gl', Rough: 'rough', AO: 'ao' };

const missing = [];
async function getJSON(id) {
  const f = join(CACHE, 'api', `${id}.json`);
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  const r = await fetch(API + encodeURIComponent(id), { headers: { 'User-Agent': UA } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status}`);
  const j = await r.json();
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(j));
  return j;
}
async function download(url, dest) {
  if (existsSync(dest) && statSync(dest).size > 0) return dest;
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  return dest;
}
const guard = async (id, kind, fn) => {
  try { return await fn(); } catch (e) { console.warn(`! ${kind} ${id}: ${e.message}`); missing.push(`${kind}:${id} (${e.message})`); return null; }
};

const io = await makeIO();
const manifest = readManifest();
const rows = [];

// ---- models
for (const id of MODELS) {
  await guard(id, 'model', async () => {
    const j = await getJSON(id);
    if (!j) throw new Error('404');
    const g = j.gltf?.['1k']?.gltf;
    if (!g) throw new Error('no 1k gltf');
    const dir = join(CACHE, 'models', id);
    const main = await download(g.url, join(dir, `${id}.gltf`));
    for (const [rel, f] of Object.entries(g.include || {})) await download(f.url, join(dir, rel));
    const doc = await io.read(main);
    const before = countTris(doc);
    await optimize(doc, { maxTex: 1024 });
    const out = join(DIST_ASSETS, 'models', `${id}.glb`);
    await writeGlb(io, doc, out);
    const tris = countTris(doc);
    rows.push({ model: id, tris, size: kb(statSync(out).size) });
    manifest.models[id] = { url: `assets/models/${id}.glb`, tris, bytes: statSync(out).size, credit: { author: 'Poly Haven', license: 'CC0', source: `https://polyhaven.com/a/${id}` } };
  });
}

// ---- textures
for (const id of TEXTURES) {
  await guard(id, 'texture', async () => {
    const j = await getJSON(id);
    if (!j) throw new Error('404');
    const entry = { credit: { author: 'Poly Haven', license: 'CC0', source: `https://polyhaven.com/a/${id}` } };
    for (const [key, short] of Object.entries(TEX_MAPS)) {
      const f = j[key]?.['1k']?.jpg;
      if (!f) continue;
      const rel = `textures/${id}/${short}.jpg`;
      await download(f.url, join(CACHE, rel));
      mkdirSync(dirname(join(DIST_ASSETS, rel)), { recursive: true });
      copyFileSync(join(CACHE, rel), join(DIST_ASSETS, rel));
      entry[short] = `assets/${rel}`;
    }
    if (!entry.diff) throw new Error('no 1k diffuse jpg');
    manifest.textures[id] = entry;
    rows.push({ model: `tex:${id}`, tris: '-', size: Object.keys(entry).filter((k) => k !== 'credit').join('+') });
  });
}

// ---- HDRI
await guard(HDRI, 'hdri', async () => {
  const j = await getJSON(HDRI);
  if (!j) throw new Error('404');
  const f = j.hdri?.['2k']?.hdr;
  if (!f) throw new Error('no 2k hdr');
  const rel = `hdri/${HDRI}_2k.hdr`;
  await download(f.url, join(CACHE, rel));
  mkdirSync(join(DIST_ASSETS, 'hdri'), { recursive: true });
  copyFileSync(join(CACHE, rel), join(DIST_ASSETS, rel));
  manifest.hdri[HDRI] = { url: `assets/${rel}`, credit: { author: 'Poly Haven', license: 'CC0', source: `https://polyhaven.com/a/${HDRI}` } };
  rows.push({ model: `hdri:${HDRI}`, tris: '-', size: kb(statSync(join(DIST_ASSETS, rel)).size) });
});

writeManifest(manifest);
table(rows);
console.log(missing.length ? `\nMISSING/FAILED (${missing.length}):\n  ${missing.join('\n  ')}` : '\nAll ids fetched.');
