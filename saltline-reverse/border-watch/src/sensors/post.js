// Post-processing. scene -> RT (MSAA, HDR, depth texture) ->
//   EO : [half-res depth-only GTAO-style AO] + [quarter-res screen-space god rays] -> HDR compose -> bloom -> ACES (+sRGB) -> SMAA
//        -> final camera look (vignette, film grain, dim) -> screen
//   IR : (optional H blur) -> final (ironbow palette etc.) -> screen   (no AO / rays / bloom)
// `quality: 'low'` (?q=low) drops AO + god rays (bloom, SMAA and the tone curve stay).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { THERMAL } from '../config.js';

const VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const BLUR_FRAG = /* glsl */`
uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
void main(){
  vec4 acc = vec4(0.0); float ws = 0.0;
  for (int i = -4; i <= 4; i++){
    float f = float(i);
    float w = exp(-f*f/8.0);
    acc += texture2D(tDiffuse, vUv + uDir * (f/4.0)) * w; ws += w;
  }
  gl_FragColor = acc / ws;
}
`;

// ---------- EO: ambient occlusion (horizon based, depth only; tuned for 30-75 m viewing) ----------
const DEPTH_COMMON = /* glsl */`
uniform sampler2D tDepth; uniform vec2 uTan; uniform vec2 uNF; varying vec2 vUv;
float linZ(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const AO_FRAG = DEPTH_COMMON + /* glsl */`
uniform vec2 uInvRes; uniform float uR; uniform float uGain;
vec3 vp(vec2 uv){ float z = linZ(texture2D(tDepth, uv).x); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
void main(){
  float d0 = texture2D(tDepth, vUv).x;
  if (d0 >= 0.99999){ gl_FragColor = vec4(1.0); return; }
  vec3 P = vp(vUv);
  vec3 Pl = vp(vUv - vec2(uInvRes.x, 0.0)), Pr = vp(vUv + vec2(uInvRes.x, 0.0));
  vec3 Pd = vp(vUv - vec2(0.0, uInvRes.y)), Pu = vp(vUv + vec2(0.0, uInvRes.y));
  vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl;
  vec3 dy = abs(Pu.z - P.z) < abs(P.z - Pd.z) ? Pu - P : P - Pd;
  vec3 N = normalize(cross(dx, dy));
  float z = -P.z;
  vec2 rad = uR / (z * uTan) * 0.5;                    // world radius -> uv radius
  float px = max(rad.y / uInvRes.y, 1.0);
  rad *= clamp(px, 5.0, 48.0) / px;                    // keep the screen footprint 5..48 px
  float rot = ign(gl_FragCoord.xy) * 6.2831853, jit = ign(gl_FragCoord.yx + 17.0);
  float acc = 0.0;
  const int ND = 6, NS = 5;
  for (int i = 0; i < ND; i++){
    float a = rot + float(i) * (3.14159265 / float(ND)) * 2.0;
    vec2 dir = vec2(cos(a), sin(a));
    float best = 0.0;
    for (int s = 0; s < NS; s++){
      float t = (float(s) + 0.4 + jit * 0.6) / float(NS);
      vec3 S = vp(vUv + dir * rad * t * t) - P;
      float len = length(S);
      float occ = clamp(dot(N, S) / max(len, 1e-3) - 0.18, 0.0, 1.0) * clamp(1.0 - len * len / (uR * uR), 0.0, 1.0);
      best = max(best, occ);
    }
    acc += best;
  }
  float ao = 1.0 - clamp(acc / float(ND) * uGain, 0.0, 1.0);
  ao = mix(ao, 1.0, smoothstep(90.0, 220.0, z));      // fade with distance
  gl_FragColor = vec4(vec3(ao), 1.0);
}
`;
const AOBLUR_FRAG = DEPTH_COMMON + /* glsl */`
uniform sampler2D tAO; uniform vec2 uTexel;
void main(){
  float zc = linZ(texture2D(tDepth, vUv).x);
  float acc = 0.0, ws = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){
    vec2 uv = vUv + vec2(float(x), float(y)) * uTexel;
    float zs = linZ(texture2D(tDepth, uv).x);
    float w = exp(-abs(zs - zc) / (0.03 * zc + 0.05));
    acc += texture2D(tAO, uv).r * w; ws += w;
  }
  gl_FragColor = vec4(vec3(acc / max(ws, 1e-4)), 1.0);
}
`;

// ---------- EO: screen-space god rays (radial blur of a sky-occlusion mask toward the sun) ----------
const GR_FRAG = DEPTH_COMMON + /* glsl */`
uniform sampler2D tScene; uniform vec2 uSunUv; uniform float uAspect;
float mask(vec2 p){
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 0.0;
  float open = texture2D(tDepth, p).x >= 0.99999 ? texture2D(tScene, p).a : 0.0;   // sky = bright, geometry = black
  vec2 q = (p - uSunUv) * vec2(uAspect, 1.0);
  return open * (0.32 + exp(-dot(q, q) / 0.30));
}
void main(){
  const int N = 56;
  vec2 duv = (uSunUv - vUv) * 0.96 / float(N);
  vec2 p = vUv + duv * ign(gl_FragCoord.xy);
  float acc = 0.0, decay = 1.0;
  for (int i = 0; i < N; i++){ acc += mask(p) * decay; decay *= 0.968; p += duv; }
  acc /= float(N) * 0.45;
  gl_FragColor = vec4(vec3(acc), 1.0);
}
`;

// ---------- EO: HDR compose (AO + shafts) ----------
const COMPOSE_FRAG = DEPTH_COMMON + /* glsl */`
uniform sampler2D tScene, tAO, tGR; uniform vec3 uRayCol; uniform float uAOk, uRayK;
void main(){
  vec4 c = texture2D(tScene, vUv);
  float d = texture2D(tDepth, vUv).x;
  vec3 col = c.rgb;
  if (uAOk > 0.0){ float ao = texture2D(tAO, vUv).r; col *= mix(1.0, ao, uAOk); }
  if (uRayK > 0.0){
    float z = d >= 0.99999 ? 1e4 : linZ(d);
    float g = texture2D(tGR, vUv).r;
    // shafts read against the sky and on the canopy/leaves that occlude the sun (aerial light in front of them)
    float vis = d >= 0.99999 ? 0.55 : smoothstep(1.5, 18.0, z);
    col += uRayCol * g * uRayK * vis;
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------- EO: tone map + sRGB encode (to an LDR target so SMAA sees display values) ----------
const GRADE_FRAG = /* glsl */`
uniform sampler2D tDiffuse; uniform float uExposure; varying vec2 vUv;
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 color){
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= uExposure / 0.6; color = I * color; color = RRTAndODTFit(color); color = O * color;
  return clamp(color, 0.0, 1.0);
}
void main(){
  vec3 c = aces(max(texture2D(tDiffuse, vUv).rgb, 0.0));
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  gl_FragColor = vec4(c, 1.0);
}
`;

const FINAL_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform vec2 uBlurDir;   // vertical blur step (uv units), zero = none
uniform float uIR, uDim, uTime, uNETD, uSweep, uPre;   // uPre = 1: input is already tone-mapped + sRGB (EO chain)
varying vec2 vUv;

// M1.3: bảng màu nhiệt ironbow (đen → tím → đỏ tía → cam → vàng → trắng), đầu vào/ra không gian display
vec3 ironbow(float t){
  t = clamp(t, 0.0, 1.0) * 5.0;
  vec3 c0 = vec3(0.02, 0.0, 0.08), c1 = vec3(0.22, 0.02, 0.48), c2 = vec3(0.62, 0.05, 0.50),
       c3 = vec3(0.93, 0.30, 0.10), c4 = vec3(1.0, 0.72, 0.08), c5 = vec3(1.0, 0.98, 0.85);
  if (t < 1.0) return mix(c0, c1, t);
  if (t < 2.0) return mix(c1, c2, t - 1.0);
  if (t < 3.0) return mix(c2, c3, t - 2.0);
  if (t < 4.0) return mix(c3, c4, t - 3.0);
  return mix(c4, c5, t - 4.0);
}

float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 tap(vec2 uv){
  if (uBlurDir.y <= 0.0) return texture2D(tDiffuse, uv).rgb;
  vec3 acc = vec3(0.0); float ws = 0.0;
  for (int i = -4; i <= 4; i++){
    float f = float(i); float w = exp(-f*f/8.0);
    acc += texture2D(tDiffuse, uv + uBlurDir * (f/4.0)).rgb * w; ws += w;
  }
  return acc / ws;
}
void main(){
  vec2 p = vUv - 0.5;
  float aspect = uRes.x / uRes.y;
  vec2 pa = vec2(p.x * aspect, p.y);
  float r2 = dot(pa, pa);
  vec3 col = tap(vUv);
  float n = hash(gl_FragCoord.xy + fract(uTime) * 91.7);
  float n2 = hash(gl_FragCoord.yx * 1.37 + fract(uTime * 1.3) * 57.1);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  if (uIR > 0.5){
    col += vec3((n + n2 - 1.0) * uNETD * 0.15);
    // grayscale (linear) → giá trị nhiệt 0..1 → ironbow
    float tv = pow(clamp(dot(col, vec3(0.3333)), 0.0, 1.0), 1.0 / 2.2);
    // vạch quét radiometric khi đang phân tích: dải sáng chạy từ trên xuống, phía sau vạch tương phản cao hơn
    float sweepGlow = 0.0;
    if (uSweep >= 0.0){
      float y = 1.0 - vUv.y;
      float dist = y - uSweep;
      sweepGlow = exp(-abs(dist) * 70.0);
      if (dist < 0.0) tv = clamp((tv - 0.08) * 1.15 + 0.08, 0.0, 1.0);
    }
    vec3 pal = ironbow(tv) + vec3(0.35, 0.85, 1.0) * sweepGlow * 0.55;
    col = pow(pal, vec3(2.2));
    float lens = 1.0 - smoothstep(0.56, 0.74, length(pa));
    float vig = 1.0 - 0.35 * smoothstep(0.25, 0.7, length(pa));
    col *= lens * vig;
  } else if (uPre > 0.5){
    // EO camera look in display space: slight vignette + fine filmic grain (stronger in the shadows), then the HUD dim
    col *= 1.0 - 0.20 * smoothstep(0.28, 0.95, length(pa));
    col += vec3((n + n2 - 1.0) * 0.011 * (1.0 - 0.6 * luma));
    col *= 1.0 - uDim;
  } else {
    col *= 1.0 - 0.15 * smoothstep(0.30, 0.95, length(pa));        // very subtle vignette
    col += vec3((n - 0.5) * 0.012 * (1.0 - 0.5 * luma));           // fine grain
    col *= 1.0 - uDim;
  }
  gl_FragColor = vec4(max(col, 0.0), 1.0);
  if (uIR < 0.5 && uPre < 0.5){
    #include <tonemapping_fragment>
  }
  if (uPre < 0.5){
    #include <colorspace_fragment>
  }
}
`;

export function createPost({ renderer, scene, camera, quality = 'high' }) {
  const lite = quality === 'low';
  const rtOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, samples: 4 });
  rtScene.depthTexture = new THREE.DepthTexture(4, 4);
  const rtB = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: false });
  const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const rtAO = new THREE.WebGLRenderTarget(4, 4, { ...lin, type: THREE.UnsignedByteType });
  const rtAO2 = new THREE.WebGLRenderTarget(4, 4, { ...lin, type: THREE.UnsignedByteType });
  const rtGR = new THREE.WebGLRenderTarget(4, 4, { ...lin, type: THREE.UnsignedByteType });
  const rtComp = new THREE.WebGLRenderTarget(4, 4, { ...lin, type: THREE.HalfFloatType });
  const rtLDR = new THREE.WebGLRenderTarget(4, 4, { ...lin, type: THREE.UnsignedByteType });
  const rtLDR2 = new THREE.WebGLRenderTarget(4, 4, { ...lin, type: THREE.UnsignedByteType });
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.6, 1.5);
  const smaa = new SMAAPass();

  const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, uniforms });
  const depthU = () => ({ tDepth: { value: null }, uTan: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(0.5, 4000) } });
  const blurMat = mk(BLUR_FRAG, { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } });
  const aoMat = mk(AO_FRAG, { ...depthU(), uInvRes: { value: new THREE.Vector2() }, uR: { value: 1.7 }, uGain: { value: 1.35 } });
  const aoBlurMat = mk(AOBLUR_FRAG, { ...depthU(), tAO: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const grMat = mk(GR_FRAG, { ...depthU(), tScene: { value: null }, uSunUv: { value: new THREE.Vector2(.5, .5) }, uAspect: { value: 1.78 } });
  const compMat = mk(COMPOSE_FRAG, { ...depthU(), tScene: { value: null }, tAO: { value: null }, tGR: { value: null }, uRayCol: { value: new THREE.Color(1, .93, .78) }, uAOk: { value: 0 }, uRayK: { value: 0 } });
  const gradeMat = mk(GRADE_FRAG, { tDiffuse: { value: null }, uExposure: { value: 1 } });
  const finalMat = mk(FINAL_FRAG, {
    tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
    uBlurDir: { value: new THREE.Vector2() }, uIR: { value: 0 }, uDim: { value: 0 }, uPre: { value: 0 },
    uTime: { value: 0 }, uNETD: { value: THERMAL.NETD }, uSweep: { value: -1 },
  });
  const quad = new FullScreenQuad(null);
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); quad.render(renderer); };
  const v2 = new THREE.Vector2();

  // sun for the god rays (world direction + colour); set via setSun() once the world exists
  const sun = { dir: new THREE.Vector3(0, 1, 0), col: new THREE.Color(1, .93, .78), k: 2.6, on: false };
  const _sv = new THREE.Vector3();
  const stats = { ao: !lite, rays: !lite, rayK: 0 };

  function setSize(w, h) {
    const pr = renderer.getPixelRatio();
    const pw = Math.max(2, Math.floor(w * pr)), ph = Math.max(2, Math.floor(h * pr));
    const hw = Math.max(2, pw >> 1), hh = Math.max(2, ph >> 1), qw = Math.max(2, pw >> 2), qh = Math.max(2, ph >> 2);
    rtScene.setSize(pw, ph); rtB.setSize(pw, ph); rtComp.setSize(pw, ph); rtLDR.setSize(pw, ph); rtLDR2.setSize(pw, ph);
    rtAO.setSize(hw, hh); rtAO2.setSize(hw, hh); rtGR.setSize(qw, qh);
    bloom.setSize(pw, ph); smaa.setSize(pw, ph);
    finalMat.uniforms.uRes.value.set(pw, ph);
    aoMat.uniforms.uInvRes.value.set(1 / pw, 1 / ph);
    aoBlurMat.uniforms.uTexel.value.set(1 / hw, 1 / hh);
  }
  { renderer.getSize(v2); setSize(v2.x, v2.y); }

  function render({ mode = 'EO', dim = 0, blur = 0, time = 0, zoom = 1, sweep = -1 } = {}) {
    const ir = mode === 'IR';
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene, camera);

    const u = finalMat.uniforms;
    u.uTime.value = time;
    if (!ir) {
      // ----- EO chain -----
      const P = camera.projectionMatrix.elements, tx = 1 / P[0], ty = 1 / P[5];
      for (const m of [aoMat, aoBlurMat, grMat, compMat]) { const U = m.uniforms; U.tDepth.value = rtScene.depthTexture; U.uTan.value.set(tx, ty); U.uNF.value.set(camera.near, camera.far); }
      let aoK = 0, rayK = 0;
      if (!lite) {
        aoK = 0.85;
        pass(aoMat, rtAO);
        aoBlurMat.uniforms.tAO.value = rtAO.texture;
        pass(aoBlurMat, rtAO2);
        if (sun.on) {
          // sun position on screen + fade (behind the camera / far outside the frame -> no shafts)
          camera.updateMatrixWorld();
          _sv.copy(sun.dir).transformDirection(camera.matrixWorldInverse);
          if (_sv.z < -0.05) {
            const nx = _sv.x / -_sv.z / tx, ny = _sv.y / -_sv.z / ty;
            const out = Math.max(Math.abs(nx) - 1, Math.abs(ny) - 1, 0);
            const front = THREE.MathUtils.smoothstep(-_sv.z, 0.05, 0.4);
            rayK = sun.k * front * (1 - THREE.MathUtils.smoothstep(out, 0.2, 1.6));
            if (rayK > 0.003) {
              grMat.uniforms.uSunUv.value.set(THREE.MathUtils.clamp(nx, -6, 6) * 0.5 + 0.5, THREE.MathUtils.clamp(ny, -6, 6) * 0.5 + 0.5);
              grMat.uniforms.uAspect.value = rtScene.width / rtScene.height;
              grMat.uniforms.tScene.value = rtScene.texture;
              pass(grMat, rtGR);
            } else rayK = 0;
          }
        }
      }
      stats.rayK = rayK;
      const C = compMat.uniforms;
      C.tScene.value = rtScene.texture; C.tAO.value = rtAO2.texture; C.tGR.value = rtGR.texture;
      C.uAOk.value = aoK; C.uRayK.value = rayK; C.uRayCol.value.copy(sun.col);
      pass(compMat, rtComp);
      bloom.render(renderer, null, rtComp, 0, false);
      gradeMat.uniforms.tDiffuse.value = rtComp.texture; gradeMat.uniforms.uExposure.value = renderer.toneMappingExposure;
      pass(gradeMat, rtLDR);
      smaa.render(renderer, rtLDR2, rtLDR);
      u.tDiffuse.value = rtLDR2.texture; u.uPre.value = 1; u.uIR.value = 0; u.uDim.value = dim; u.uSweep.value = -1;
      u.uBlurDir.value.set(0, 0);
    } else {
      let src = rtScene.texture;
      const bp = blur * renderer.getPixelRatio();
      const w = rtScene.width, h = rtScene.height;
      if (bp > 0.3) {
        blurMat.uniforms.tDiffuse.value = src;
        blurMat.uniforms.uDir.value.set(bp / w, 0);
        pass(blurMat, rtB);
        src = rtB.texture;
        u.uBlurDir.value.set(0, bp / h);
      } else u.uBlurDir.value.set(0, 0);
      u.tDiffuse.value = src; u.uPre.value = 0; u.uIR.value = 1; u.uDim.value = 0; u.uSweep.value = sweep;
    }
    renderer.setRenderTarget(prevTarget);
    quad.material = finalMat;
    quad.render(renderer);
  }

  function setSun(dir, color, k) { sun.dir.copy(dir).normalize(); if (color) sun.col.copy(color); if (k != null) sun.k = k; sun.on = true; }
  return { render, setSize, setSun, stats };
}
