// M2 Phase 2b "Atmosphere & detail": haze/height fog matched to the sky, the EO sky dome (HDRI with the town on the horizon
// hidden under haze + distant ridges), the far-ground ring that carries the forest to the horizon, floating dust motes and
// near-camera grass tufts (camera-relative instanced field).
import * as THREE from 'three';
import { swayTime } from './env.js';

const VNOISE = /* glsl */`
float bwh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bwn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bwh(i), bwh(i + vec2(1.0, 0.0)), f.x), mix(bwh(i + vec2(0.0, 1.0)), bwh(i + vec2(1.0, 1.0)), f.x), f.y); }
`;

const hazeGLSL = (sun) => /* glsl */`
const vec3 BW_SUN = vec3(${sun.x.toFixed(5)}, ${sun.y.toFixed(5)}, ${sun.z.toFixed(5)});
vec3 hazeCol(vec3 f, vec3 d){ float s = pow(max(dot(d, BW_SUN), 0.0), 5.0); return f * (1.0 + 0.55 * s * vec3(1.0, 0.82, 0.58)); }
// haze seen against the ground: less blue than the sky haze (a blue-fogged ground band reads as a lake/sea)
vec3 landHazeCol(vec3 f, vec3 d){ vec3 h = hazeCol(f, d); float l = dot(h, vec3(0.30, 0.55, 0.15)); return mix(h, vec3(l) * vec3(0.86, 0.90, 0.80), 0.7); }
`;

/**
 * Replace three's fog chunks (once, before the first scene render): exponential-squared fog whose density is higher near the
 * ground and thinner with altitude, tinted warm towards the sun (the same hazeCol() colours the sky dome's horizon).
 */
export function installAtmosphereFog(sunDir) {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogRel;
#endif`;
  C.fog_vertex = /* glsl */`
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogRel = transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`;
  C.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogRel;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${hazeGLSL(sunDir)}
#endif`;
  C.fog_fragment = /* glsl */`
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogHm = cameraPosition.y + 0.5 * vFogRel.y;
    float fogDn = fogDensity * mix(1.5, 0.62, smoothstep(0.0, 140.0, fogHm));
    float fogFactor = 1.0 - exp(- fogDn * fogDn * vFogDepth * vFogDepth);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, landHazeCol(fogColor, normalize(vFogRel)), fogFactor);
#endif`;
}

/** EO sky: HDRI (rotated to the game's sun azimuth) -> haze below ~4 deg (hides the town) + two procedural ridge layers. alpha = open sky (god-ray mask). */
export function createSkyDome({ hdri, rot3, fogColor, sunDir }) {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
    uniforms: { tSky: { value: hdri }, uRot: { value: rot3 }, uFog: { value: fogColor }, uSun: { value: sunDir } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tSky; uniform mat3 uRot; uniform vec3 uFog; uniform vec3 uSun;
      varying vec3 vDir;
      ${VNOISE}
      ${hazeGLSL(sunDir)}
      float fb(vec2 p){ return bwn(p) * 0.55 + bwn(p * 2.1 + 7.3) * 0.3 + bwn(p * 4.3 + 1.7) * 0.15; }
      void main(){
        vec3 d = normalize(vDir);
        float deg = degrees(asin(clamp(d.y, -1.0, 1.0)));
        vec3 s3 = uRot * d;
        vec3 sky = min(texture2D(tSky, vec2(atan(s3.z, s3.x) * 0.15915494 + 0.5, asin(clamp(s3.y, -1.0, 1.0)) * 0.31830989 + 0.5)).rgb, vec3(60.0));
        vec3 haze = hazeCol(uFog, d);
        // The HDRI's low band contains houses / a town / horizon clouds. Mask it generously: below ~9 deg the background is
        // procedural haze, then fade to the HDRI over 9..22 deg (the sun at 48 deg and the clouds above stay untouched).
        float wSky = smoothstep(9.0, 22.0, deg);
        vec3 col = mix(haze, sky, wSky);
        float open = wSky;
        // distant treeline: low, dark silhouettes just above the horizon, receding into the haze (no bright banding).
        // Jagged, noise-driven tops + per-layer azimuth/elevation noise read as forest rather than flat cut-outs.
        vec2 c = vec2(d.x, d.z) / max(length(d.xz), 1e-3);
        float az = atan(c.y, c.x);
        float h1 = 0.10 + 1.45 * pow(fb(c * 2.3 + 3.0), 1.40) + 0.28 * bwn(c * 21.0) + 0.09 * bwn(c * 73.0 + 5.0);  // far hills
        float h2 = 0.04 + 0.72 * fb(c * 5.6 + 11.0) + 0.16 * bwn(c * 61.0) + 0.06 * bwn(c * 157.0);               // forest ridge
        float h3 = 0.02 + 0.34 * fb(c * 11.0 + 23.0) + 0.09 * bwn(c * 113.0 + 7.0) + 0.04 * bwn(c * 251.0);        // near treeline
        float m1 = smoothstep(h1 + 0.09, h1 - 0.09, deg);
        float m2 = smoothstep(h2 + 0.05, h2 - 0.05, deg);
        float m3 = smoothstep(h3 + 0.025, h3 - 0.025, deg);
        float tn = bwn(vec2(az * 120.0, deg * 70.0));
        float s = pow(max(dot(d, uSun), 0.0), 4.0);
        // ridges = forest seen through haze: green-grey and only slightly darker than the haze (dark blue-grey bands read as a sea)
        vec3 ridge1 = uFog * vec3(0.88, 0.92, 0.84) * (1.0 + 0.25 * s);
        vec3 ridge2 = uFog * vec3(0.78, 0.84, 0.70) * (1.0 + 0.20 * s);
        vec3 ridge3 = uFog * vec3(0.68, 0.76, 0.58) * (1.0 + 0.16 * s);
        col = mix(col, ridge1 * (0.94 + 0.12 * tn), m1 * 0.55);
        col = mix(col, ridge2 * (0.92 + 0.16 * tn), m2 * 0.62);
        col = mix(col, ridge3 * (0.90 + 0.20 * tn), m3 * 0.68);
        open *= (1.0 - m1 * 0.55) * (1.0 - m2 * 0.62) * (1.0 - m3 * 0.68);
        gl_FragColor = vec4(col, open);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
  mesh.name = 'sky_eo'; mesh.renderOrder = -1000; mesh.frustumCulled = false; mesh.userData.irSkip = true;
  return mesh;
}

/**
 * Square-annulus mesh around the 1600 m terrain that continues the same height field in forest colours. The hills stay low
 * (gentle growth) and the inner rim sits flush with the terrain edge: the horizon must read as an endless low forest, not a
 * mountain range, and a flush seam hidden by haze avoids a visible step at the terrain boundary.
 */
export function createFarGround({ heightAt, half, low, fogColor, sunDir }) {
  const NA = low ? 112 : 192, NR = low ? 26 : 36, IN = half - 10, OUT = 3990;
  const P = [], IDX = [];
  const edge = (cx, cz) => Math.max(Math.abs(cx), Math.abs(cz));
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
    const a = (j / NA) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), k = 1 / edge(cx, cz);
    const t = Math.pow(i / NR, 1.9);
    const r = (IN * k) * (1 - t) + OUT * t;
    const x = cx * r, z = cz * r, dd = Math.max(Math.abs(x), Math.abs(z));
    // flush at the terrain edge, then flatten quickly: distant land should be a low forested plain dissolving into haze, not a
    // range of hill silhouettes (those read as pale torn sheets against the sky)
    const k2 = 1 - 0.45 * Math.min(1, Math.max(0, (dd - (half - 10)) / 700));
    // thêm đồi thoải ở xa (biên độ tăng dần theo khoảng cách) để vành xa không phẳng như mặt nước
    const far = Math.min(1, Math.max(0, (dd - half) / 1200));
    const roll = far * 38 * (0.5 + 0.5 * Math.sin(x * 0.0031 + Math.cos(z * 0.0023) * 2.1) * Math.cos(z * 0.0027 - x * 0.0011));
    P.push(x, heightAt(x, z) * k2 + roll - 0.12, z);
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
    const a = i * NA + j, b = i * NA + (j + 1) % NA, c = (i + 1) * NA + j, d = (i + 1) * NA + (j + 1) % NA;
    IDX.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(IDX); g.computeVertexNormals(); g.computeBoundingSphere();
  // Unlit + a hand-written aerial-perspective fade to *exactly* the sky-dome horizon colour (same hazeCol()): scene fog alone
  // left the far ring a different shade from the sky, so its hill silhouettes read as pale torn paper. Here the ring converges
  // to the same haze, its silhouette disappears, and the sky dome's treeline carries the horizon.
  // DoubleSide: tam giác vành xa nhìn sát mặt đất dễ bị cull → lộ bầu trời haze qua lỗ = dải sáng như mặt biển
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFog = { value: fogColor };
    sh.uniforms.uSun = { value: sunDir };
    sh.vertexShader = 'varying vec3 vFW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vFW;\nuniform vec3 uFog;\nuniform vec3 uSun;\n' + VNOISE + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`
      {
        vec2 q = vFW.xz;
        float a = bwn(q / 9.0), b = bwn(q / 3.3 + 4.0), c = bwn(q / 1.2 + 9.0), m = bwn(q / 85.0 + 3.0), m2 = bwn(q / 400.0 + 11.0);
        float crown = a * 0.45 + b * 0.35 + c * 0.2;
        // unlit ring: colours pre-multiplied to roughly match the sun-lit terrain at its edge (a darker ring read as a lake band)
        vec3 forest = mix(vec3(0.110, 0.140, 0.060), vec3(0.200, 0.240, 0.100), smoothstep(0.25, 0.8, crown));
        vec3 meadow = vec3(0.180, 0.210, 0.090);
        diffuseColor.rgb *= mix(forest, meadow, smoothstep(0.58, 0.78, m * 0.6 + m2 * 0.5) * 0.35) * 0.42;
        vec3 vd = normalize(vFW - cameraPosition);
        float dist = length(vFW - cameraPosition);
        vec3 haze = uFog * (1.0 + 0.55 * pow(max(dot(vd, uSun), 0.0), 5.0) * vec3(1.0, 0.82, 0.58));
        // aerial perspective over land: fade toward a desaturated grey-olive haze, never fully to the blue sky colour —
        // the ground must stay a bit darker than the sky so the horizon reads as hills/forest, not a pale sea band.
        float lum = dot(haze, vec3(0.30, 0.55, 0.15));
        vec3 landHaze = mix(haze, vec3(lum) * vec3(0.86, 0.90, 0.80), 0.7); // = landHazeCol() of the scene fog
        // continue the scene fog curve from the terrain edge (~0.4 at 800 m) so the seam is invisible
        // same height-dependent density as the scene fog (fog_fragment) -> no brightness step at the terrain edge
        float fogHm = cameraPosition.y + 0.5 * (vFW.y - cameraPosition.y);
        float fogDn = 0.0005 * mix(1.5, 0.62, smoothstep(0.0, 140.0, fogHm));
        float k = 1.0 - exp(-pow(fogDn * dist, 2.0));
        // near the horizon converge to the exact sky-dome haze so the ring's edge dissolves instead of forming a dark band
        landHaze = mix(landHaze, haze, smoothstep(1400.0, 3600.0, dist));
        diffuseColor.rgb = mix(diffuseColor.rgb, landHaze, min(k, 0.97));
      }`);
  };
  mat.customProgramCacheKey = () => 'farGround2';
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'far_ground'; mesh.frustumCulled = false; mesh.receiveShadow = false;
  return mesh;
}

/** Sunlit dust / pollen motes in a box around the camera (additive points; forward-scattering brightness toward the sun). */
export function createDust({ sunDir, low }) {
  const N = low ? 160 : 320, BOX = 34;
  const seed = new Float32Array(N * 4);
  let s = 12345; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < N * 4; i++) seed[i] = rnd();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: swayTime, uSun: { value: sunDir }, uScale: { value: 700 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uT; uniform vec3 uSun; uniform float uScale; varying float vA;
      const float BOX = ${BOX.toFixed(1)};
      void main(){
        vec3 base = aSeed.xyz * BOX * 3.0;
        vec3 drift = vec3(0.45, 0.04, 0.26) * uT + 0.9 * vec3(sin(uT * 0.37 + aSeed.w * 40.0), sin(uT * 0.29 + aSeed.w * 71.0), cos(uT * 0.33 + aSeed.w * 23.0));
        vec3 rel = mod(base + drift - cameraPosition + 0.5 * BOX, BOX) - 0.5 * BOX;
        vec4 mv = viewMatrix * vec4(cameraPosition + rel, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = length(rel);
        float fwd = pow(max(dot(rel / max(dist, 1e-3), uSun), 0.0), 2.5);
        vA = (0.25 + 0.75 * fwd) * smoothstep(1.5, 5.0, dist) * (1.0 - smoothstep(0.3 * BOX, 0.5 * BOX, dist)) * (0.5 + 0.5 * aSeed.w);
        gl_PointSize = clamp(uScale * (0.012 + 0.014 * aSeed.w) / max(-mv.z, 0.5), 1.0, 3.2);
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, r)) * vA;
        gl_FragColor = vec4(vec3(1.0, 0.92, 0.78) * 1.6 * a, a); }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.name = 'dust'; pts.frustumCulled = false; pts.renderOrder = 5; pts.userData.irSkip = true;
  return pts;
}

/** Near-camera grass tufts: a cell-hashed jitter grid around the camera (stable positions), refilled whenever the env LOD refills. */
export function createTufts({ heightAt, ok, vn, low }) {
  const CAP = low ? 1400 : 3600, RAD = low ? 34 : 52, CELL = 1.55;
  // unit tuft: 7 blades, 3 rows each (root quad, mid, tip), height ~1
  const pos = [], col = [], nor = [], idx = [];
  let sd = 7; const r = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let b = 0; b < 7; b++) {
    const a = r() * 6.283, rad = 0.05 + r() * 0.16, bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    const h = 0.55 + r() * 0.5, la = a + (r() - 0.5) * 1.2, lean = 0.1 + r() * 0.5, fa = r() * 3.14, fx = Math.cos(fa), fz = Math.sin(fa), w = 0.035 + r() * 0.02;
    const row = (t, ww) => { const y = t * h, off = lean * t * t * h; return [bx + Math.cos(la) * off, y, bz + Math.sin(la) * off, ww]; };
    const rows = [row(0, w), row(0.55, w * 0.7), row(1, 0)];
    const base = pos.length / 3, dry = r() < 0.25 ? 0.5 : 0;
    const colAt = (t) => [0.05 + t * 0.13 + dry * t * 0.2, 0.075 + t * 0.19 + dry * t * 0.08, 0.025 + t * 0.045];
    rows.forEach(([x, y, z, ww], k) => {
      const c = colAt(y / h);
      if (k < 2) { pos.push(x - fx * ww, y, z - fz * ww, x + fx * ww, y, z + fz * ww); col.push(...c, ...c); nor.push(0, 1, 0, 0, 1, 0); }
      else { pos.push(x, y, z); col.push(...c); nor.push(0, 1, 0); }
    });
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx); geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSwayT = swayTime;
    sh.vertexShader = 'uniform float uSwayT;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      {
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
        #else
          vec2 ip = vec2(0.0);
        #endif
        float w = sin(uSwayT * 1.2 + ip.x * 0.31 + ip.y * 0.23) + 0.5 * sin(uSwayT * 2.9 + ip.x * 0.7 - ip.y * 0.4);
        float fl = sin(uSwayT * 6.0 + ip.x * 1.7 + ip.y * 1.3);
        transformed.xz += vec2(0.85, 0.5) * (w * 0.20 + fl * 0.03) * position.y * position.y;
      }`);
  };
  mat.customProgramCacheKey = () => 'tuftSway1';
  const mesh = new THREE.InstancedMesh(geo, mat, CAP);
  mesh.name = 'tufts'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  const hash = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function rebuild(cam) {
    const cx = cam.position.x, cz = cam.position.z;
    const i0 = Math.floor((cx - RAD) / CELL), i1 = Math.floor((cx + RAD) / CELL), j0 = Math.floor((cz - RAD) / CELL), j1 = Math.floor((cz + RAD) / CELL);
    const ca = mesh.instanceColor.array;
    let n = 0;
    for (let j = j0; j <= j1 && n < CAP; j++) for (let i = i0; i <= i1 && n < CAP; i++) {
      const x = (i + hash(i, j, 1)) * CELL, z = (j + hash(i, j, 2)) * CELL, d = Math.hypot(x - cx, z - cz);
      if (d > RAD) continue;
      const dens = 0.12 + 0.88 * sm(0.3, 0.62, vn(x / 17 + 3.3, z / 17 + 8.1));
      if (hash(i, j, 3) > dens * (1 - 0.35 * sm(RAD * 0.5, RAD, d))) continue;
      if (!ok(x, z)) continue;
      const s = (0.38 + 0.5 * hash(i, j, 4)) * (1 - sm(RAD * 0.72, RAD, d)), sx = s * (0.8 + 0.5 * hash(i, j, 5));
      if (s < 0.05) continue;
      _p.set(x, heightAt(x, z) - 0.02, z);
      _q.setFromEuler(_e.set((hash(i, j, 6) - 0.5) * 0.25, hash(i, j, 7) * 6.283, (hash(i, j, 8) - 0.5) * 0.25));
      _m.compose(_p, _q, _s.set(sx, s, sx)).toArray(mesh.instanceMatrix.array, n * 16);
      const v = 0.65 + 0.7 * hash(i, j, 9), y = hash(i, j, 10) < 0.3 ? 0.3 * hash(i, j, 11) : 0;
      ca[n * 3] = v * (1 + y); ca[n * 3 + 1] = v * (1 + y * 0.35); ca[n * 3 + 2] = v * (1 - y);
      n++;
    }
    mesh.count = n; mesh.visible = n > 0;
    mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.addUpdateRange(0, n * 3); mesh.instanceColor.needsUpdate = true;
    mesh.boundingSphere = mesh.boundingSphere || new THREE.Sphere();
    mesh.boundingSphere.set(_p.set(cx, cam.position.y, cz), RAD + 5);
  }
  return { mesh, rebuild, stats: () => ({ tufts: mesh.count, cap: CAP }) };
}
