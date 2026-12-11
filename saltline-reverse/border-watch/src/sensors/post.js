// Post-processing: scene -> RT -> (optional H blur) -> final composite (EO / IR / LIDAR look).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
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

const FINAL_FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform vec2 uBlurDir;   // vertical blur step (uv units), zero = none
uniform float uIR, uDim, uTime, uNETD, uSweep;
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
  vec3 col;
  if (uIR > 0.5){
    col = tap(vUv);
  } else {
    col = tap(vUv);
  }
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
  } else {
    col *= 1.0 - 0.15 * smoothstep(0.30, 0.95, length(pa));        // very subtle vignette
    col += vec3((n - 0.5) * 0.012 * (1.0 - 0.5 * luma));           // fine grain
    col *= 1.0 - uDim;
  }
  gl_FragColor = vec4(max(col, 0.0), 1.0);
  if (uIR < 0.5){
    #include <tonemapping_fragment>
  }
  #include <colorspace_fragment>
}
`;

export function createPost({ renderer, scene, camera }) {
  const rtOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, samples: 4 });
  const rtB = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: false });

  const blurMat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: BLUR_FRAG, depthTest: false, depthWrite: false,
    uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
  });
  const finalMat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FINAL_FRAG, depthTest: false, depthWrite: false,
    uniforms: {
      tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
      uBlurDir: { value: new THREE.Vector2() }, uIR: { value: 0 }, uDim: { value: 0 },
      uTime: { value: 0 }, uNETD: { value: THERMAL.NETD }, uSweep: { value: -1 },
    },
  });
  const blurQuad = new FullScreenQuad(blurMat);
  const finalQuad = new FullScreenQuad(finalMat);
  const v2 = new THREE.Vector2();

  function setSize(w, h) {
    const pr = renderer.getPixelRatio();
    const pw = Math.max(2, Math.floor(w * pr)), ph = Math.max(2, Math.floor(h * pr));
    rtScene.setSize(pw, ph); rtB.setSize(pw, ph);
    finalMat.uniforms.uRes.value.set(pw, ph);
  }
  { renderer.getSize(v2); setSize(v2.x, v2.y); }

  function render({ mode = 'EO', dim = 0, blur = 0, time = 0, zoom = 1, sweep = -1 } = {}) {
    const ir = mode === 'IR';
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene, camera);

    const w = rtScene.width, h = rtScene.height;
    let src = rtScene.texture;
    const bp = ir ? blur * renderer.getPixelRatio() : 0;
    if (bp > 0.3) {
      blurMat.uniforms.tDiffuse.value = src;
      blurMat.uniforms.uDir.value.set(bp / w, 0);
      renderer.setRenderTarget(rtB);
      blurQuad.render(renderer);
      src = rtB.texture;
      finalMat.uniforms.uBlurDir.value.set(0, bp / h);
    } else {
      finalMat.uniforms.uBlurDir.value.set(0, 0);
    }
    const u = finalMat.uniforms;
    u.tDiffuse.value = src;
    u.uIR.value = ir ? 1 : 0;
    u.uDim.value = ir ? 0 : dim;
    u.uTime.value = time;
    u.uSweep.value = ir ? sweep : -1;
    renderer.setRenderTarget(prevTarget);
    finalQuad.render(renderer);
  }

  return { render, setSize };
}
