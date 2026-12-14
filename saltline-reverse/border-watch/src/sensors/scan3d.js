// 3D SCAN: noisy "reconstructed" mesh revealed by a sweeping plane (shader discard reveal;
// no renderer.localClippingEnabled needed).
import * as THREE from 'three';
import { SCAN3D } from '../config.js';

// ---- smooth value noise ----
function h3(ix, iy, iz, s) {
  let n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + s * 1274126177) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return ((n >>> 0) / 4294967295) * 2 - 1;
}
function vnoise(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h3(ix, iy, iz, s), h3(ix + 1, iy, iz, s), u), l(h3(ix, iy + 1, iz, s), h3(ix + 1, iy + 1, iz, s), u), v),
    l(l(h3(ix, iy, iz + 1, s), h3(ix + 1, iy, iz + 1, s), u), l(h3(ix, iy + 1, iz + 1, s), h3(ix + 1, iy + 1, iz + 1, s), u), v),
    w);
}
function fbm(x, y, z, s) { return vnoise(x, y, z, s) * 0.7 + vnoise(x * 2.3, y * 2.3, z * 2.3, s + 7) * 0.3; }

// ---- non-indexed triangle subdivision by max edge ----
function subdivide(pos, maxEdge, maxTris) {
  let tris = pos;
  for (let iter = 0; iter < 6; iter++) {
    const out = [];
    let did = false;
    const n = tris.length / 9;
    if (n * 4 > maxTris) break;
    for (let t = 0; t < n; t++) {
      const o = t * 9;
      const a = [tris[o], tris[o + 1], tris[o + 2]], b = [tris[o + 3], tris[o + 4], tris[o + 5]], c = [tris[o + 6], tris[o + 7], tris[o + 8]];
      const e = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
      if (e <= maxEdge) { out.push(...a, ...b, ...c); continue; }
      did = true;
      const ab = a.map((v, i) => (v + b[i]) / 2), bc = b.map((v, i) => (v + c[i]) / 2), ca = c.map((v, i) => (v + a[i]) / 2);
      out.push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ab, ...bc, ...ca);
    }
    tris = out;
    if (!did) break;
  }
  return Float32Array.from(tris);
}

const VERT = /* glsl */`
varying vec3 vW; varying vec3 vN;
void main(){
  vW = position;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;
const FRAG = /* glsl */`
uniform vec3 uAxis; uniform float uFront; uniform float uAlpha; uniform float uWire;
uniform vec3 uColor; uniform float uMin;
varying vec3 vW; varying vec3 vN;
void main(){
  float s = dot(vW, uAxis);
  if (s > uFront) discard;
  float edge = exp(-(uFront - s) * 1.6);
  float n2 = dot(vN, vN);
  vec3 n = n2 > 1e-8 ? normalize(vN) : vec3(0.0, 1.0, 0.0);
  float rim = 0.5 + 0.5 * n.y;
  vec3 col = uColor * (0.6 + 0.6 * rim) + vec3(0.8, 1.0, 1.0) * edge * 0.9;
  float a = (uWire > 0.5) ? (0.85 + 0.15 * edge) : (uAlpha + 0.25 * edge);
  gl_FragColor = vec4(clamp(col, 0.0, 4.0), clamp(a, 0.0, 1.0));
}
`;
const PLANE_FRAG = /* glsl */`
varying vec2 vUv; uniform float uOpacity;
void main(){
  vec2 d = abs(vUv - 0.5) * 2.0;
  float border = smoothstep(0.88, 1.0, max(d.x, d.y));
  float grid = 0.5 * (smoothstep(0.96, 1.0, abs(sin(vUv.x * 40.0))) + smoothstep(0.96, 1.0, abs(sin(vUv.y * 24.0))));
  float a = (0.14 + 0.6 * border + 0.12 * grid) * uOpacity;
  gl_FragColor = vec4(0.37, 0.89, 1.0, a);
}
`;
const PLANE_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

export function createScan3D({ scene, world }) {
  const group = new THREE.Group();
  group.name = 'scan3d';
  group.userData.irSkip = true;
  scene.add(group);
  const stats = { points: 0 };
  const st = { running: false, t: 0, duration: SCAN3D.DURATION, min: 0, max: 1, built: false };

  const uniforms = {
    uAxis: { value: new THREE.Vector3(1, 0, 0) }, uFront: { value: -1e9 }, uAlpha: { value: 0.1 },
    uWire: { value: 0 }, uColor: { value: new THREE.Color('#5FE3FF') }, uMin: { value: 0 },
  };
  const faceMat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...uniforms, uWire: { value: 0 } },
  });
  const wireMat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, wireframe: true,
    side: THREE.DoubleSide,
    uniforms: { ...uniforms, uWire: { value: 1 } },
  });
  // share axis/front uniform objects across both
  faceMat.uniforms.uAxis = wireMat.uniforms.uAxis = uniforms.uAxis;
  faceMat.uniforms.uFront = wireMat.uniforms.uFront = uniforms.uFront;
  const planeMat = new THREE.ShaderMaterial({
    vertexShader: PLANE_VERT, fragmentShader: PLANE_FRAG, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOpacity: { value: 1 } },
  });
  const boxMat = new THREE.LineBasicMaterial({ color: '#5FE3FF', transparent: true, opacity: 0.9, depthWrite: false });
  let faceMesh = null, wireMesh = null, plane = null, box = null;

  function setOverlayMats(overlay) {
    for (const m of [faceMat, wireMat, planeMat, boxMat]) {
      m.depthTest = !overlay;
      m.depthWrite = false;
      m.needsUpdate = true;
    }
    planeMat.blending = overlay ? THREE.NormalBlending : THREE.AdditiveBlending;
  }

  function clear() {
    for (const o of [faceMesh, wireMesh, plane, box]) if (o) { group.remove(o); }
    if (faceMesh) faceMesh.geometry.dispose();
    if (plane) plane.geometry.dispose();
    if (box) box.geometry.dispose();
    faceMesh = wireMesh = plane = box = null;
    setOverlayMats(false);
    st.running = false; st.t = 0; stats.points = 0;
  }

  function collect(meshes, out) {
    for (const m of meshes) {
      if (!m) continue;
      m.updateWorldMatrix(true, false);
      // GLB qua meshopt bị lượng tử hoá (position Int16 normalized + scale ở node): phải đọc qua fromBufferAttribute
      // (tự denormalize), không copy thẳng .array — copy thẳng ra toạ độ hàng chục nghìn mét = mảng xanh phủ cả màn hình.
      const pa = m.geometry.attributes.position, idx = m.geometry.index, v = new THREE.Vector3();
      const n = idx ? idx.count : pa.count;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pa, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld);
        out.push(v.x, v.y, v.z);
      }
    }
  }

  function start(qv, duration = SCAN3D.DURATION, opts = {}) {
    clear();
    const overlay = !!(opts && opts.overlay);
    setOverlayMats(overlay);
    const ro = overlay ? 30 : 6;
    qv = Math.min(1, Math.max(0, qv));
    const A = SCAN3D.NOISE_AMP * (1 - qv);
    const tgt = world.target;
    const raw = [];
    // Chỉ quét thân xe tăng (không lưới ngụy trang, không khối cầu "canopy" giả như bản cũ).
    collect((tgt.meshes || []).filter((m) => m && m.visible !== false), raw);

    let pos;
    if (A > 0.04) {
      const maxEdge = THREE.MathUtils.lerp(2.2, 0.55, Math.min(1, A / SCAN3D.NOISE_AMP));
      pos = subdivide(raw, maxEdge, 90000);
    } else pos = Float32Array.from(raw);

    if (A > 1e-4) {
      const f = 0.42;
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1], z = pos[i + 2];
        pos[i] += A * fbm(x * f, y * f, z * f, 1);
        pos[i + 1] += A * fbm(x * f + 31.7, y * f, z * f, 2);
        pos[i + 2] += A * fbm(x * f, y * f + 17.3, z * f, 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    stats.points = pos.length / 3;

    const bb = geo.boundingBox;
    const ext = bb.getSize(new THREE.Vector3());
    const alongX = ext.x >= ext.z;
    const axis = alongX ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    st.min = (alongX ? bb.min.x : bb.min.z) - 0.2;
    st.max = (alongX ? bb.max.x : bb.max.z) + 0.2;
    uniforms.uAxis.value.copy(axis);
    uniforms.uFront.value = st.min - 1;

    faceMesh = new THREE.Mesh(geo, faceMat);
    wireMesh = new THREE.Mesh(geo, wireMat);
    for (const m of [faceMesh, wireMesh]) { m.frustumCulled = false; m.userData.tempC = -20; m.userData.irSkip = true; m.renderOrder = ro; }
    group.add(faceMesh, wireMesh);

    // sweep plane quad, perpendicular to axis
    const pg = alongX ? new THREE.PlaneGeometry(ext.z + 2, ext.y + 2) : new THREE.PlaneGeometry(ext.x + 2, ext.y + 2);
    plane = new THREE.Mesh(pg, planeMat);
    plane.frustumCulled = false; plane.userData.tempC = -20; plane.userData.irSkip = true; plane.renderOrder = overlay ? 30 : 7;
    if (alongX) plane.rotation.y = Math.PI / 2;
    plane.position.set(alongX ? st.min : (bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, alongX ? (bb.min.z + bb.max.z) / 2 : st.min);
    group.add(plane);

    // khung bao quanh xe lớn dần theo mặt quét: quét tới đâu, khung bao tới đó
    st.bb = bb.clone().expandByScalar(0.25);
    box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), boxMat);
    box.frustumCulled = false; box.userData.tempC = -20; box.userData.irSkip = true; box.renderOrder = overlay ? 30 : 7;
    group.add(box);
    st.alongX = alongX; st.cy = plane.position.y; st.cother = alongX ? plane.position.z : plane.position.x;

    st.running = true; st.t = 0; st.duration = Math.max(0.01, duration);
    applyProgress(0);
  }

  function applyProgress(p) {
    const f = st.min + (st.max - st.min) * p;
    uniforms.uFront.value = p >= 1 ? 1e9 : f;
    if (box) {
      const b = st.bb, lo = st.alongX ? b.min.x : b.min.z, hi = st.alongX ? b.max.x : b.max.z;
      const front = Math.min(hi, Math.max(lo + 0.01, f)), len = p >= 1 ? hi - lo : front - lo;
      box.scale.set(st.alongX ? len : b.max.x - b.min.x, b.max.y - b.min.y, st.alongX ? b.max.z - b.min.z : len);
      box.position.set(st.alongX ? lo + len / 2 : (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, st.alongX ? (b.min.z + b.max.z) / 2 : lo + len / 2);
    }
    if (plane) {
      if (st.alongX) plane.position.x = f; else plane.position.z = f;
      planeMat.uniforms.uOpacity.value = p >= 1 ? 0 : 1;
      plane.visible = p < 1;
    }
  }

  function update(dt = 0) {
    if (!faceMesh) return 0;
    if (st.running) {
      st.t += dt;
      if (st.t >= st.duration) { st.t = st.duration; st.running = false; }
    }
    const p = st.t / st.duration;
    applyProgress(p);
    return p;
  }

  return { start, update, clear, stats };
}
