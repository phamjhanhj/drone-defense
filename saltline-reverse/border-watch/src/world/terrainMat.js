// M2 Phase 2b "Terrain PBR": 5 Poly Haven ground sets (diffuse + normal + roughness + ao) packed into two texture arrays
// (2 samplers instead of 20) and splat-blended in a MeshStandardMaterial via onBeforeCompile.
// Splat control comes from a baked 1024^2 map (R = road distance, G = forest-floor density, B = mud, A = macro noise)
// + slope from the vertex normal. World-space UVs (no mesh UVs needed) + two-scale sampling to hide tiling.
import * as THREE from 'three';
import { swayTime } from './env.js';

const LAYERS = ['sparse_grass', 'forest_ground_04', 'brown_mud_leaves_01', 'rocky_terrain_02', 'muddy_tracks'];
const TILE = [2.6, 3.4, 2.8, 4.2, 3.0]; // metres per texture repeat

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Draw an image (bitmap / <img>) to a SxS canvas, flipped vertically so memory row 0 = bottom (GL texture convention). */
function pixels(img, S) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.translate(0, S); g.scale(1, -1);
  g.drawImage(img, 0, 0, S, S);
  return g.getImageData(0, 0, S, S).data;
}

export function haveTerrainTextures(assets) {
  return LAYERS.every((id) => assets?.textures?.[id]?.diff && assets.textures[id].nor_gl);
}

function buildArrays(assets, S = 1024) {
  const n = LAYERS.length, per = S * S * 4;
  const diff = new Uint8Array(per * n), nrm = new Uint8Array(per * n);
  LAYERS.forEach((id, L) => {
    const t = assets.textures[id];
    diff.set(pixels(t.diff.image, S), L * per);
    const N = pixels(t.nor_gl.image, S), Rg = t.rough ? pixels(t.rough.image, S) : null, Ao = t.ao ? pixels(t.ao.image, S) : null;
    const o = L * per;
    for (let i = 0; i < S * S; i++) {
      nrm[o + i * 4] = N[i * 4]; nrm[o + i * 4 + 1] = N[i * 4 + 1];
      nrm[o + i * 4 + 2] = Rg ? Rg[i * 4] : 230; nrm[o + i * 4 + 3] = Ao ? Ao[i * 4] : 255;
    }
  });
  const mk = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, S, S, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  };
  return { diff: mk(diff, true), nrm: mk(nrm, false) };
}

/**
 * Bake the control map. ctx: { SIZE, roadDist(x,z), pondE(x,z), POND:{r}, FUEL:{x,z}, T:{x,z}, trees:[{x,z}], N2:{fbm}, res }
 */
export function buildControlMap(ctx) {
  const { SIZE, roadDist, pondE, POND, FUEL, T, trees, N2, pondMud } = ctx, S = ctx.res || 1024, cell = SIZE / S, H = SIZE / 2;
  const data = new Uint8Array(S * S * 4);
  const forest = new Float32Array(S * S);
  const R = 7.5;
  for (const t of trees) {
    const ci = (t.x + H) / cell, cj = (t.z + H) / cell, rr = Math.ceil(R / cell);
    for (let j = Math.max(0, Math.floor(cj - rr)); j <= Math.min(S - 1, Math.ceil(cj + rr)); j++) for (let i = Math.max(0, Math.floor(ci - rr)); i <= Math.min(S - 1, Math.ceil(ci + rr)); i++) {
      const d = Math.hypot((i + .5 - ci) * cell, (j + .5 - cj) * cell);
      if (d < R) { const k = 1 - d / R; forest[j * S + i] += .75 * k * k * (1 + .6 * (t.s || 1)); }
    }
  }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = -H + (i + .5) * cell, z = -H + (j + .5) * cell, o = (j * S + i) * 4;
    const rd = roadDist(x, z);
    let mud = 0;
    const pe = pondE(x, z);
    if (pe < POND.r * 1.7) mud = Math.max(mud, pondMud ? pondMud(x, z) : 1 - smooth(POND.r * 1.0, POND.r * 1.32, pe));
    const df = Math.hypot(x - FUEL.x, z - FUEL.z);
    if (df < 11) mud = Math.max(mud, 1 - smooth(3.5, 10, df));
    const dt = Math.hypot(x - T.x, z - T.z);
    if (dt < 24) mud = Math.max(mud, .8 * (1 - smooth(5, 22, dt)));
    if (z > -104 && z < -50) mud = Math.max(mud, 1 - smooth(2.2, 5.5, Math.abs(x - T.x)));  // approach lane (tank track marks)
    data[o] = Math.min(255, rd / 12 * 255);
    data[o + 1] = Math.min(255, forest[j * S + i] * 255);
    data[o + 2] = Math.min(255, mud * 255);
    data[o + 3] = Math.min(255, N2.fbm(x / 60 + 11, z / 60 - 5, 3) * 255);
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  return tex;
}

const VERT_DECL = `varying vec3 vWPos; varying vec3 vWN;\n`;
const FRAG_DECL = /* glsl */`
uniform sampler2DArray uDiff;
uniform sampler2DArray uNrm;
uniform sampler2D uCtrl;
uniform vec2 uCtrlO;      // (half size, size)
uniform float uTile[5];
uniform float uCloudT;
uniform vec3 uPond;       // pond centre x, z and radius
varying vec3 vWPos; varying vec3 vWN;
vec2 gTN; float gRough; float gAo; float gCloud = 1.0;
float th21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(th21(i), th21(i + vec2(1,0)), f.x), mix(th21(i + vec2(0,1)), th21(i + vec2(1,1)), f.x), f.y); }
struct TL { vec3 c; vec2 n; float r; float ao; };
TL tlayer(float L, vec2 wxz, float blendN, float nfade){
  float sc = uTile[int(L + 0.5)];
  vec2 uv = vec2(wxz.x, -wxz.y) / sc;
  vec2 uv2 = mat2(0.8, 0.6, -0.6, 0.8) * uv * 0.61 + vec2(0.37, 0.71);
  vec4 d1 = texture(uDiff, vec3(uv, L)), d2 = texture(uDiff, vec3(uv2, L));
  vec4 n1 = texture(uNrm, vec3(uv, L));
  vec4 n2 = texture(uNrm, vec3(uv2, L));
  float k = smoothstep(0.35, 0.65, blendN);
  vec4 d = mix(d1, d2, k), n = mix(n1, n2, k);
  // macro colour variation from the layer's own low mips (period ~ 8x the tile) -> kills visible repetition
  vec2 uvm = uv * 0.11 + vec2(0.13, 0.57);
  vec3 mac = textureLod(uDiff, vec3(uvm, L), 5.0).rgb / max(textureLod(uDiff, vec3(uvm, L), 10.0).rgb, vec3(0.02));
  TL r;
  r.c = d.rgb * mix(vec3(1.0), clamp(mac, 0.6, 1.5), 0.7);
  r.n = (n.xy * 2.0 - 1.0) * nfade;
  r.r = n.z; r.ao = n.w;
  return r;
}
`;

const ALBEDO = /* glsl */`
{
  vec3 wp = vWPos;
  float dist = distance(cameraPosition, wp);
  vec4 cm = texture(uCtrl, (wp.xz + uCtrlO.x) / uCtrlO.y);
  float nA = cm.a;
  float nF = tvn(wp.xz * 0.33), nM = tvn(wp.xz * 0.085 + 7.0), nB = tvn(wp.xz * 0.9 + 3.0);
  float roadD = cm.r * 12.0;
  float wRoad = 1.0 - smoothstep(2.2 + (nF - 0.5) * 1.3, 3.9 + (nF - 0.5) * 1.6, roadD);
  float wMud = max(wRoad, smoothstep(0.25, 0.7, cm.b + (nF - 0.5) * 0.45 + (nB - 0.5) * 0.2));
  float wForest = smoothstep(0.3, 0.85, cm.g + (nA - 0.5) * 0.3 + (nM - 0.5) * 0.2) * (1.0 - wMud);
  vec3 nw = normalize(vWN);
  float slope = length(nw.xz) / max(nw.y, 0.05);
  float wRock = smoothstep(0.17, 0.34, slope + (nM - 0.5) * 0.07 + (nB - 0.5) * 0.03) * (1.0 - wMud * 0.7);
  float nfade = 1.0 - smoothstep(90.0, 420.0, dist);
  // wet-dark band right above the waterline (irregular width), same shoreline function as the pond mesh
  vec2 pd = wp.xz - uPond.xy;
  float pa = atan(pd.y, pd.x);
  float pe = length(pd) * (1.0 + 0.10 * sin(2.0 * pa + 0.7) + 0.06 * sin(3.0 * pa + 2.1) + 0.04 * sin(5.0 * pa + 4.0));
  float wet = 1.0 - smoothstep(uPond.z, uPond.z + 0.45 + 1.3 * nB * nF + 0.5 * nM, pe);
  float cn = tvn(wp.xz * 0.0042 + vec2(0.85, 0.5) * uCloudT * 0.018) * 0.6 + tvn(wp.xz * 0.011 + vec2(0.85, 0.5) * uCloudT * 0.025 + 5.0) * 0.4;
  gCloud = 1.0 - 0.32 * smoothstep(0.50, 0.66, cn);   // slow drifting cloud shadows (direct light only)
  float wF2 = wForest * smoothstep(0.42, 0.58, nM * 0.6 + nF * 0.4 + (nA - 0.5) * 0.5);
  float wF1 = wForest - wF2;

  TL a = tlayer(0.0, wp.xz, nF, nfade);
  a.c *= vec3(0.86, 1.26, 0.66);   // the scanned grass is olive-brown: push it towards living grass (dry patches added below)
  vec3 col = a.c; vec2 nn = a.n; float rr = a.r, ao = a.ao;
  if (wF1 > 0.01){ TL b = tlayer(1.0, wp.xz, nB, nfade); b.c *= vec3(0.72, 0.74, 0.62); col = mix(col, b.c, wF1); nn = mix(nn, b.n, wF1); rr = mix(rr, b.r, wF1); ao = mix(ao, b.ao, wF1); }
  if (wF2 > 0.01){ TL b = tlayer(2.0, wp.xz, nB, nfade); b.c *= vec3(0.72, 0.74, 0.62); col = mix(col, b.c, wF2); nn = mix(nn, b.n, wF2); rr = mix(rr, b.r, wF2); ao = mix(ao, b.ao, wF2); }
  if (wRock > 0.01){ TL b = tlayer(3.0, wp.xz, nF, nfade); col = mix(col, b.c, wRock); nn = mix(nn, b.n, wRock); rr = mix(rr, b.r, wRock); ao = mix(ao, b.ao, wRock); }
  if (wMud > 0.01){ TL b = tlayer(4.0, wp.xz, nF, nfade); b.c *= vec3(0.66, 0.66, 0.66); col = mix(col, b.c, wMud); nn = mix(nn, b.n, wMud); rr = mix(rr, b.r, wMud); ao = mix(ao, b.ao, wMud); }
  // dry patches / large-scale hue drift on the grass
  col *= mix(vec3(1.0), mix(vec3(1.12, 1.04, 0.80), vec3(0.88, 1.0, 0.9), nA), (1.0 - wMud) * (1.0 - wRock) * 0.55);
  vec3 tint = vec3(1.0);
  #ifdef USE_COLOR
    tint = mix(vec3(1.0), vColor.rgb * 2.4, 0.28);
  #endif
  col *= mix(1.0, 0.45, wet);
  rr = mix(rr, 0.3, wet * 0.8);
  diffuseColor.rgb *= col * tint;
  gTN = nn; gRough = rr; gAo = mix(1.0, ao, 0.75);
}
`;

const NORMAL = /* glsl */`
{
  vec3 Nw = normalize(vWN);
  vec3 Tw = normalize(vec3(1.0, 0.0, 0.0) - Nw * Nw.x);
  vec3 Bw = cross(Nw, Tw);
  float nz = sqrt(max(0.0, 1.0 - dot(gTN, gTN)));
  vec3 pn = normalize(Tw * gTN.x + Bw * gTN.y + Nw * nz);
  normal = normalize((viewMatrix * vec4(pn, 0.0)).xyz);
}
`;

/** Returns { material, arrays } or null when textures are missing. */
export function createTerrainMaterial(assets, ctrlTex, size, pond) {
  if (!haveTerrainTextures(assets)) return null;
  const arrays = buildArrays(assets);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDiff = { value: arrays.diff };
    sh.uniforms.uNrm = { value: arrays.nrm };
    sh.uniforms.uCtrl = { value: ctrlTex };
    sh.uniforms.uCtrlO = { value: new THREE.Vector2(size / 2, size) };
    sh.uniforms.uTile = { value: TILE.slice() };
    sh.uniforms.uCloudT = swayTime;
    sh.uniforms.uPond = { value: pond ? new THREE.Vector3(pond.x, pond.z, pond.r) : new THREE.Vector3(1e6, 1e6, 1) };
    sh.vertexShader = VERT_DECL + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(modelMatrix) * normal;`);
    sh.fragmentShader = FRAG_DECL + sh.fragmentShader
      .replace('#include <color_fragment>', ALBEDO)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * clamp(gRough, 0.25, 1.0);')
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= gAo;\nreflectedLight.directDiffuse *= gCloud; reflectedLight.directSpecular *= gCloud;');
  };
  mat.customProgramCacheKey = () => 'terrainSplat2';
  return { material: mat, arrays };
}
