// Shared helpers for prep-assets.mjs / fetch-polyhaven.mjs (glTF-Transform pipeline + manifest).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup, prune, weld, simplify, metalRough, textureCompress, meshopt, getBounds, flatten,
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DIST_ASSETS = join(ROOT, 'dist/assets');
export const MANIFEST = join(DIST_ASSETS, 'manifest.json');

export async function makeIO() {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
}

export function countTris(doc) {
  let t = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      if (p.getMode() !== 4) continue;
      const idx = p.getIndices();
      t += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
    }
  }
  return Math.round(t);
}

/** Wrap the scene in a node scaled by `scale`, with bottom-centre of the bbox at the origin. */
export function normalizeScene(doc, scale = 1, rot = null) {
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const wrap = doc.createNode('normalize').setScale([scale, scale, scale]);
  if (rot) wrap.setRotation(rot); // quaternion [x,y,z,w] applied before bottom-centre alignment (fix lying-down models)
  for (const c of scene.listChildren()) { scene.removeChild(c); wrap.addChild(c); }
  scene.addChild(wrap);
  const b = getBounds(scene); // world bbox incl. wrapper scale
  wrap.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  const nb = getBounds(scene);
  return { size: nb.max.map((v, i) => +(v - nb.min[i]).toFixed(3)) };
}

/**
 * Common optimisation: specGloss->metalRough, dedup/prune/weld, texture resize+webp, (optional simplify), meshopt.
 * opts: { maxTex, lodRatio, scale, normalize }
 */
export async function optimize(doc, { maxTex = 2048, lodRatio = 0, lodError = 0.02, scale = 1, normalize = false, rot = null } = {}) {
  const usesSG = doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'KHR_materials_pbrSpecularGlossiness');
  if (usesSG) await doc.transform(metalRough());
  const steps = [dedup(), weld()];
  if (lodRatio > 0) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: lodRatio, error: lodError }));
  steps.push(prune());
  await doc.transform(...steps);
  let info = {};
  if (normalize) info = normalizeScene(doc, scale, rot);
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [maxTex, maxTex], quality: 82 }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return { converted: usesSG, ...info };
}

export async function writeGlb(io, doc, path) {
  mkdirSync(dirname(path), { recursive: true });
  await io.write(path, doc);
}

export function readManifest() {
  if (existsSync(MANIFEST)) { try { return JSON.parse(readFileSync(MANIFEST, 'utf8')); } catch { /* fallthrough */ } }
  return { version: 1, models: {}, textures: {}, hdri: {} };
}
export function writeManifest(m) {
  mkdirSync(DIST_ASSETS, { recursive: true });
  m.generated = new Date().toISOString();
  writeFileSync(MANIFEST, JSON.stringify(m, null, 1) + '\n');
}

export const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
export function table(rows) {
  const cols = Object.keys(rows[0]);
  const w = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
  const line = (r) => cols.map((c, i) => String(r[c]).padEnd(w[i])).join('  ');
  console.log(line(Object.fromEntries(cols.map((c) => [c, c]))));
  for (const r of rows) console.log(line(r));
}
