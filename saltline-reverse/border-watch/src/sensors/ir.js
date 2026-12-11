// IR (LWIR white-hot) material swap. Per-mesh ShaderMaterial reading userData.tempC every frame.
import * as THREE from 'three';
import { THERMAL } from '../config.js';

const VERT = /* glsl */`
varying vec3 vW;
varying vec3 vN;
varying vec2 vUv;
void main(){
  vec4 wp = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    n = mat3(instanceMatrix) * n;
  #endif
  wp = modelMatrix * wp;
  vW = wp.xyz;
  vN = mat3(modelMatrix) * n;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */`
uniform float uTemp, uTime, uSky;
uniform vec3 uHotC; uniform float uRad;   // M1.3: tâm bức xạ (khoang động cơ) + cường độ hiệu ứng
uniform float uTa, uTau, uTLo, uTHi, uGamma, uNETD;
#ifdef USE_MAPA
  uniform sampler2D uMap; uniform float uAlphaTest;
#endif
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main(){
  #ifdef USE_MAPA
    if (texture2D(uMap, vUv).a < uAlphaTest) discard;
  #endif
  float d = distance(cameraPosition, vW);
  float tApp = uTa + (uTemp - uTa) * exp(-d / uTau);
  float v = pow(clamp((tApp - uTLo) / (uTHi - uTLo), 0.0, 1.0), uGamma);
  if (uSky > 0.5){
    v = 0.02;
  } else if (dot(vN, vN) > 1e-6){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float s = dot(n, normalize(vec3(0.35, 0.8, 0.45)));   // -1..1
    v *= 1.0 + 0.08 * s;
  }
  // bức xạ chuyển động: bề mặt nóng nhấp nhô theo sóng bốc lên; quanh khoang động cơ có vòng nhiệt lan ra
  if (uSky < 0.5 && uRad > 0.0){
    float hot = smoothstep(0.45, 0.85, v);
    v += uRad * hot * 0.09 * sin(vW.y * 5.0 - uTime * 6.5 + sin(vW.x * 2.3 + vW.z * 1.7 + uTime * 1.9) * 2.0);
    float dh = distance(vW, uHotC);
    float ring = pow(0.5 + 0.5 * sin(dh * 2.2 - uTime * 4.5), 4.0);
    v += uRad * (0.22 * ring + 0.12) * exp(-dh / 5.5);
  }
  v += (hash(gl_FragCoord.xy + fract(uTime) * 71.3) - 0.5) * uNETD * 3.46;
  v = clamp(v, 0.0, 1.0);
  gl_FragColor = vec4(vec3(pow(v, 2.2)), 1.0);   // post converts back to display space
}
`;

export function createIR({ scene, camera }) {
  let enabled = false;
  let frame = 0;
  const entries = new Map(); // object -> { orig, mats:[ShaderMaterial] }
  const shared = { uTime: { value: 0 }, uHotC: { value: new THREE.Vector3() }, uRad: { value: 0 } };

  function makeMat(src, obj) {
    const hasMapA = !!(src && src.map && (src.alphaTest > 0 || src.transparent));
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      defines: hasMapA ? { USE_MAPA: '' } : {},
      uniforms: {
        uTemp: { value: THERMAL.GROUND }, uSky: { value: obj.userData.isSky ? 1 : 0 },
        uTime: shared.uTime, uHotC: shared.uHotC, uRad: shared.uRad,
        uTa: { value: THERMAL.T_AMBIENT }, uTau: { value: THERMAL.TAU },
        uTLo: { value: THERMAL.T_LO }, uTHi: { value: THERMAL.T_HI },
        uGamma: { value: THERMAL.GAMMA }, uNETD: { value: THERMAL.NETD },
        uMap: { value: hasMapA ? src.map : null },
        uAlphaTest: { value: hasMapA ? (src.alphaTest || 0.5) : 0 },
      },
      side: src ? src.side : THREE.FrontSide,
      fog: false, lights: false, toneMapped: false,
    });
    return m;
  }

  // M2.2: proxy nhiệt `irOnly` (vô hình ở EO) chỉ hiện khi IR bật
  function irOnlyVisible(b) { scene.traverse((o) => { if (o.userData.irOnly) o.visible = b; }); }

  function swap(obj) {
    if (obj.userData.irOnly && !obj.visible) obj.visible = true;
    if (entries.has(obj)) return;
    if (!(obj.isMesh || obj.isLine) || obj.userData.irSkip || !obj.material) return;
    const orig = obj.material;
    const isArr = Array.isArray(orig);
    const mats = (isArr ? orig : [orig]).map((o) => makeMat(o, obj));
    entries.set(obj, { orig, mats });
    obj.material = isArr ? mats : mats[0];
  }

  function scan() { scene.traverse(swap); }

  function restore() {
    for (const [obj, e] of entries) {
      obj.material = e.orig;
      e.mats.forEach((m) => m.dispose());
    }
    entries.clear();
  }

  function setEnabled(b) {
    b = !!b;
    if (b === enabled) return;
    enabled = b;
    if (b) { scan(); irOnlyVisible(true); frame = 0; update(); } else { restore(); irOnlyVisible(false); }
  }

  function update() {
    if (!enabled) return;
    if ((++frame % 45) === 0) scan(); // catch meshes added while IR is on
    shared.uTime.value = performance.now() * 0.001;
    for (const [obj, e] of entries) {
      const t = obj.userData.tempC;
      const T = typeof t === 'number' ? t : THERMAL.GROUND;
      for (const m of e.mats) m.uniforms.uTemp.value = T;
    }
  }

  /** Tâm và cường độ (0..1) của hiệu ứng bức xạ chuyển động. */
  function setRadiation(center, strength) {
    if (center) shared.uHotC.value.copy(center);
    shared.uRad.value = strength || 0;
  }
  return { setEnabled, update, setRadiation };
}
