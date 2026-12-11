// X-RAY: fades canopy over the target and shows a fresnel ghost of the tank through it.
import * as THREE from 'three';
import { XRAY } from '../config.js';

const VERT = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const FRAG = /* glsl */`
uniform float uK; uniform float uTime;
varying vec3 vN; varying vec3 vV;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  vec3 rim = vec3(0.25, 0.95, 1.0);
  float a = (0.10 + 0.9 * f) * uK;
  gl_FragColor = vec4(rim * (0.35 + 1.6 * f), a);
}
`;

export function createXray({ scene, target }) {
  const group = new THREE.Group();
  group.name = 'xray';
  group.userData.irSkip = true;
  group.visible = false;
  scene.add(group);

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uTime: { value: 0 } },
  });
  mat.userData = { irSkip: true };

  const ghosts = [];
  for (const src of target.meshes || []) {
    if (!src || !src.geometry) continue;
    const g = new THREE.Mesh(src.geometry, mat);
    g.matrixAutoUpdate = false;
    g.renderOrder = 20; g.frustumCulled = false;
    g.userData.irSkip = true; g.userData.tempC = -20;
    group.add(g);
    ghosts.push({ g, src });
  }

  // pulsing bounding wireframe box
  const size = target.size ? target.size.clone() : new THREE.Vector3(3.4, 3, 7.4);
  const boxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x * 1.15, size.y * 1.15, size.z * 1.1));
  const boxMat = new THREE.LineBasicMaterial({ color: 0x66f0ff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  boxMat.userData = { irSkip: true };
  const box = new THREE.LineSegments(boxGeo, boxMat);
  box.renderOrder = 21; box.frustumCulled = false; box.userData.irSkip = true; box.userData.tempC = -20;
  box.position.copy(target.center || target.position);
  group.add(box);

  // canopy materials: clone once
  const canopy = target.canopy || [];
  const origMat = new Map(), cloneMat = new Map();
  for (const m of canopy) {
    origMat.set(m, m.material);
    if (!cloneMat.has(m.material)) {
      const c = m.material.clone();
      c.userData = { ...m.material.userData };
      cloneMat.set(m.material, { mat: c, op: m.material.opacity });
    }
  }
  let swapped = false;
  function applyCanopy(k) {
    if (k <= 0) {
      if (swapped) { for (const m of canopy) m.material = origMat.get(m); swapped = false; }
      return;
    }
    if (!swapped) { for (const m of canopy) m.material = cloneMat.get(origMat.get(m)).mat; swapped = true; }
    for (const { mat: c, op } of cloneMat.values()) {
      c.transparent = true;
      c.opacity = op + (XRAY.CANOPY_OPACITY - op) * k;
      c.depthWrite = k < 0.05;
    }
  }

  let want = 0, cur = 0, time = 0;
  function apply() {
    applyCanopy(cur);
    group.visible = cur > 0.001;
    mat.uniforms.uK.value = cur;
  }
  function set(k, instant = false) {
    want = Math.min(1, Math.max(0, k));
    if (instant) { cur = want; apply(); }
  }
  function update(dt = 0) {
    time += dt;
    if (cur !== want) {
      const step = dt / XRAY.FADE_S;
      cur = cur < want ? Math.min(want, cur + step) : Math.max(want, cur - step);
      apply();
    }
    if (cur > 0.001) {
      for (const { g, src } of ghosts) { src.updateWorldMatrix(true, false); g.matrix.copy(src.matrixWorld); g.matrixWorldNeedsUpdate = true; }
      mat.uniforms.uTime.value = time;
      boxMat.opacity = cur * (0.25 + 0.2 * Math.sin(time * 4));
    }
  }
  return { set, update, get value() { return cur; } };
}
