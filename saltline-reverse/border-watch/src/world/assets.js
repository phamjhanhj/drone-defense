// Asset registry loader (M2.1). Every failure only warns -> game keeps running with procedural fallbacks.
//   const reg = await loadAssets(manifest, ({done,total,id}) => ...);
//   reg = { models:{id:gltf}, textures:{id:{diff,nor_gl,rough,ao}}, hdri:Texture|null, hdriId, stats:{loaded,failed,total}, failed:[...] }
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; // r187: RGBELoader is a deprecated alias of HDRLoader

export async function fetchManifest(url = 'assets/manifest.json') {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    console.warn(`[assets] no manifest (${e.message}) - procedural fallbacks only`);
    return { models: {}, textures: {}, hdri: {} };
  }
}

export async function loadAssets(manifest, onProgress = () => {}) {
  const reg = { models: {}, textures: {}, hdri: null, hdriId: null, manifest, failed: [], stats: { loaded: 0, failed: 0, total: 0 } };
  if (!manifest) return reg;

  const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const texLoader = new THREE.TextureLoader();
  const hdrLoader = new HDRLoader();

  const jobs = [];
  const add = (id, run) => jobs.push({ id, run });

  for (const [id, m] of Object.entries(manifest.models || {})) {
    add(`model:${id}`, async () => {
      reg.models[id] = await gltfLoader.loadAsync(m.url);
      for (const k of ['lod1', 'lod2']) { // optional LODs sit next to the main one
        if (!m[k]) continue;
        try { reg.models[`${id}_${k}`] = await gltfLoader.loadAsync(m[k].url); } catch (e) { console.warn(`[assets] ${id} ${k}: ${e.message}`); }
      }
    });
  }
  for (const [id, t] of Object.entries(manifest.textures || {})) {
    add(`texture:${id}`, async () => {
      const out = {};
      await Promise.all(['diff', 'nor_gl', 'rough', 'ao'].filter((k) => t[k]).map(async (k) => {
        const tex = await texLoader.loadAsync(t[k]);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        if (k === 'diff') tex.colorSpace = THREE.SRGBColorSpace; // data maps stay linear
        out[k] = tex;
      }));
      if (!out.diff) throw new Error('no diffuse');
      reg.textures[id] = out;
    });
  }
  for (const [id, h] of Object.entries(manifest.hdri || {})) {
    if (reg.hdri) break; // one environment is enough
    add(`hdri:${id}`, async () => {
      const tex = await hdrLoader.loadAsync(h.url);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      reg.hdri = tex; reg.hdriId = id;
    });
  }

  reg.stats.total = jobs.length;
  let done = 0;
  onProgress({ done, total: jobs.length, id: '' });
  // modest concurrency keeps the bar moving and avoids hammering the server
  const queue = jobs.slice();
  const worker = async () => {
    for (let j = queue.shift(); j; j = queue.shift()) {
      try { await j.run(); reg.stats.loaded++; }
      catch (e) { reg.stats.failed++; reg.failed.push(j.id); console.warn(`[assets] failed ${j.id}: ${e?.message || e}`); }
      onProgress({ done: ++done, total: jobs.length, id: j.id });
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(`[assets] loaded ${reg.stats.loaded}/${reg.stats.total} (failed ${reg.stats.failed})`);
  return reg;
}
