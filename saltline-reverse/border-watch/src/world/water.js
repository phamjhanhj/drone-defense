// M2 Phase 2b "Pond water": planar-reflection water (Water.js-style mirror camera, half-res HalfFloat target) with
// procedural tileable ripple normals, Fresnel, depth-based body colour + shore transparency, sun glint and fog.
// Reflection pass is skipped in IR (material swapped by ir.js), when the camera is below the surface / far away,
// when the camera did not move (same pose as the last reflection) and runs every 2nd frame for distant ponds.
import * as THREE from 'three';

/** Tileable ripple normal map (sum of sinusoids with integer wave numbers -> wraps exactly). Returns RGBA8 DataTexture. */
export function makeRippleNormals(S = 256, seed = 11) {
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const waves = [];
  for (let i = 0; i < 46; i++) {
    const m = 2 + Math.floor(Math.pow(rnd(), 1.6) * 30), a = rnd() * Math.PI * 2;
    const kx = Math.round(Math.cos(a) * m), ky = Math.round(Math.sin(a) * m);
    if (!kx && !ky) continue;
    const km = Math.hypot(kx, ky);
    waves.push({ kx, ky, ph: rnd() * Math.PI * 2, amp: 1 / Math.pow(km, 1.15) });
  }
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const w of waves) v += w.amp * Math.sin((w.kx * x + w.ky * y) * 2 * Math.PI / S + w.ph);
    h[y * S + x] = v;
  }
  const out = new Uint8Array(S * S * 4);
  let mx = 0; const gx = new Float32Array(S * S), gy = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    gx[i] = (h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S]) * .5;
    gy[i] = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * .5;
    mx = Math.max(mx, Math.abs(gx[i]), Math.abs(gy[i]));
  }
  for (let i = 0; i < S * S; i++) { // slope encoded as RG in 0..1 (0.5 = flat), B = 1
    out[i * 4] = Math.round((gx[i] / mx * .5 + .5) * 255); out[i * 4 + 1] = Math.round((gy[i] / mx * .5 + .5) * 255);
    out[i * 4 + 2] = 255; out[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}

const DEBUG_NAMES = typeof location !== 'undefined' && /[?&]reflnames=1/.test(location.search);
const NO_REFL = typeof location !== 'undefined' && /[?&]norefl=1/.test(location.search);

const VERT = /* glsl */`
uniform mat4 uTexMat;
attribute float aDepth;
varying vec4 vMirror; varying vec3 vWorld; varying float vDepth;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz; vMirror = uTexMat * wp; vDepth = aDepth;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
uniform sampler2D uMirror, uNormal;
uniform float uTime, uReflMix, uAmp;
uniform vec3 uSunDir, uSunCol, uBody, uSky;
varying vec4 vMirror; varying vec3 vWorld; varying float vDepth;
#include <common>
#include <fog_pars_fragment>
void main(){
  vec2 p = vWorld.xz;
  vec2 a = texture2D(uNormal, p / 6.1 + vec2(0.011, 0.007) * uTime).xy * 2.0 - 1.0;
  vec2 b = texture2D(uNormal, p / 2.3 + vec2(-0.017, 0.013) * uTime).xy * 2.0 - 1.0;
  vec2 c = texture2D(uNormal, p / 0.9 + vec2(0.021, 0.019) * uTime).xy * 2.0 - 1.0;
  float dist = distance(cameraPosition, vWorld);
  float fade = 1.0 - 0.55 * smoothstep(40.0, 300.0, dist);
  vec2 g = (a * 0.55 + b * 0.35 + c * 0.14) * uAmp * fade;
  vec3 N = normalize(vec3(g.x, 1.0, g.y));
  vec3 V = normalize(cameraPosition - vWorld);
  float cosT = clamp(dot(N, V), 0.0, 1.0);
  float F = max(0.02 + 0.98 * pow(1.0 - cosT, 5.0), 0.03);

  vec2 uv = vMirror.xy / vMirror.w + g * (0.003 + 0.55 / dist);
  vec3 refl = min(texture2D(uMirror, uv).rgb, vec3(18.0));
  refl = mix(uSky, refl, uReflMix);

  float T = exp(-vDepth * 1.6);
  vec3 body = mix(vec3(0.030, 0.062, 0.055), vec3(0.19, 0.22, 0.10), T) * uBody;
  float aD = smoothstep(0.0, 0.5, vDepth) * (1.0 - 0.9 * T);
  vec3 R = reflect(-uSunDir, N);
  vec3 spec = uSunCol * (pow(max(dot(R, V), 0.0), 700.0) * 0.6 + pow(max(dot(R, V), 0.0), 60.0) * 0.012);
  float alpha = F + (1.0 - F) * aD;
  vec3 pre = refl * F + body * (1.0 - F) * aD + spec * aD;
  gl_FragColor = vec4(pre / max(alpha, 1e-4), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/**
 * pond: {x,z,y,r,radiusAt(a)}, heightAt, light: {sunDir, sunColor(Color, already x intensity), body(Color), sky(Color)}
 * Returns { mesh, material, setLighting, setTexScale }.
 */
export function createPondWater({ pond, heightAt, renderer, sunDir, sunColor, body, sky }) {
  const NA = 96, NR = 22, rScale = 1.14;
  const P = [], D = [], IDX = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
    const a = (j / NA) * Math.PI * 2, f = Math.pow(i / NR, .8), rr = pond.radiusAt(a) * rScale * f;
    const x = pond.x + Math.cos(a) * rr, z = pond.z + Math.sin(a) * rr;
    P.push(x, pond.y, z); D.push(Math.max(0, pond.y - heightAt(x, z)));
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
    const a = i * NA + j, b = i * NA + (j + 1) % NA, c = (i + 1) * NA + j, d = (i + 1) * NA + (j + 1) % NA;
    IDX.push(a, b, c, b, d, c); // CCW seen from above (+Y)
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(D, 1));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(IDX);
  geo.computeBoundingSphere();

  const rt = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType, depthBuffer: true });
  const material = new THREE.ShaderMaterial({
    name: 'PondWater', vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uMirror: { value: null }, uNormal: { value: makeRippleNormals() }, uTexMat: { value: new THREE.Matrix4() },
      uTime: { value: 0 }, uReflMix: { value: 1 }, uAmp: { value: .16 },
      uSunDir: { value: sunDir }, uSunCol: { value: sunColor }, uBody: { value: body }, uSky: { value: sky },
    }]),
  });
  const texMat = material.uniforms.uTexMat.value; // the merged (cloned) uniform instance
  material.uniforms.uMirror.value = rt.texture; // (mergeUniforms cannot clone render-target textures)
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'pond_water'; mesh.userData.isWater = true; mesh.userData.tempC = 11; mesh.renderOrder = 2;
  mesh.receiveShadow = false;

  const mirrorCam = new THREE.PerspectiveCamera();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const mp = new THREE.Vector3(pond.x, pond.y, pond.z), cp = new THREE.Vector3(), nrm = new THREE.Vector3(0, 1, 0);
  const view = new THREE.Vector3(), tgt = new THREE.Vector3(), look = new THREE.Vector3(), rot = new THREE.Matrix4();
  const v2 = new THREE.Vector2();
  const last = { uuid: '', m: new Float32Array(16), p: new Float32Array(16), n: 0, t: -1 };
  let tick = 0, rendered = 0, hideList = null, lastCost = [0, 0], lastNames = null;
  const clock0 = performance.now();

  mesh.onBeforeRender = (r, scene, camera) => {
    if (mesh.material !== material) return; // IR swapped the material
    material.uniforms.uTime.value = (performance.now() - clock0) / 1000;
    cp.setFromMatrixPosition(camera.matrixWorld);
    const dist = cp.distanceTo(mp);
    if (cp.y <= pond.y + .05 || dist > 520) { material.uniforms.uReflMix.value = 0; return; }
    material.uniforms.uReflMix.value = 1 - THREE.MathUtils.smoothstep(dist, 380, 500);
    tick++;
    if (NO_REFL) return; // ?norefl=1 (debug): skip the reflection pass to measure its cost
    const sameCam = last.uuid === camera.uuid;
    let same = sameCam;
    if (same) for (let i = 0; i < 16; i++) if (last.m[i] !== camera.matrixWorld.elements[i] || last.p[i] !== camera.projectionMatrix.elements[i]) { same = false; break; }
    if (same) return; // identical view as the last reflection -> texture still valid
    if (sameCam && dist > 140 && (tick & 1)) return; // distant pond: every 2nd frame
    last.uuid = camera.uuid; last.m.set(camera.matrixWorld.elements); last.p.set(camera.projectionMatrix.elements);

    // size: half of the drawing buffer (capped)
    r.getDrawingBufferSize(v2);
    const w = Math.max(64, Math.min(1024, Math.round(v2.x / 2))), h = Math.max(64, Math.min(768, Math.round(v2.y / 2)));
    if (w !== rt.width || h !== rt.height) rt.setSize(w, h);

    view.subVectors(mp, cp).reflect(nrm).negate().add(mp);
    rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rot).add(cp);
    tgt.subVectors(mp, look).reflect(nrm).negate().add(mp);
    mirrorCam.position.copy(view);
    mirrorCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm);
    mirrorCam.lookAt(tgt);
    mirrorCam.far = Math.min(camera.far, 2500); mirrorCam.near = camera.near;
    mirrorCam.updateMatrixWorld();
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    texMat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
      .multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    // oblique near plane = water surface
    plane.setFromNormalAndCoplanarPoint(nrm, mp).applyMatrix4(mirrorCam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = mirrorCam.projectionMatrix.elements;
    q.x = (Math.sign(clip.x) + pm[8]) / pm[0]; q.y = (Math.sign(clip.y) + pm[9]) / pm[5]; q.z = -1; q.w = (1 + pm[10]) / pm[14];
    clip.multiplyScalar(2 / clip.dot(q));
    pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1 - .002; pm[14] = clip.w;

    const prevRT = r.getRenderTarget(), prevXr = r.xr.enabled, prevShadow = r.shadowMap.autoUpdate;
    mesh.visible = false; r.xr.enabled = false; r.shadowMap.autoUpdate = false;
    const hide = hideList ? hideList(dist).filter((o) => o.visible) : []; // small clutter is not worth its draw calls in the mirror
    for (const o of hide) o.visible = false;
    r.setRenderTarget(rt);
    r.state.buffers.depth.setMask(true);
    const c0 = r.info.render.calls, t0 = r.info.render.triangles;
    r.render(scene, mirrorCam);
    lastCost = [r.info.render.calls - c0, r.info.render.triangles - t0];
    if (DEBUG_NAMES) { const names = {}; scene.traverseVisible((o) => { if (o.isMesh || o.isLine) { const k = o.name || o.type; names[k] = (names[k] || 0) + 1; } }); lastNames = names; }
    for (const o of hide) o.visible = true;
    mesh.visible = true; r.xr.enabled = prevXr; r.shadowMap.autoUpdate = prevShadow;
    r.setRenderTarget(prevRT);
    rendered++;
    if (camera.viewport !== undefined) r.state.viewport(camera.viewport);
  };

  return { mesh, material, setReflectionHide: (fn) => { hideList = fn; }, stats: () => ({ reflections: rendered, rt: [rt.width, rt.height], lastReflCalls: lastCost[0], lastReflTris: lastCost[1], names: lastNames }) };
}
