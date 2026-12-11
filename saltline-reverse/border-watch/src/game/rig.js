import * as THREE from 'three';
import { CAMERA } from '../config.js';

/**
 * Drone + camera (M1.2).
 * - Vị trí drone do state machine đặt (rail/orbit) qua setDronePos(). Model `drone` hiện trong scene, quay mũi
 *   theo hướng bay; khi đã khoá điểm ngắm (aimAt) thì quay mũi về điểm ngắm (drone "nhìn" mục tiêu).
 * - View 'THIRD' (mặc định): camera bám sau lưng drone. Khi có điểm ngắm: camera nằm trên đường mục tiêu→drone,
 *   phía sau drone, nhìn qua drone về mục tiêu. Không zoom.
 * - View 'FPV' (phím V): camera ở mũi drone, thấy 2 cánh quạt trước; có tilt về điểm ngắm; zoom theo nấc 1/3/10×.
 * - aimDir: hướng drone → điểm ngắm (hoặc hướng bay) — LIDAR dùng làm hướng phát beam.
 */
export function createRig(camera, canvas, { scene, drone } = {}) {
  const pos = new THREE.Vector3();
  const prevPos = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const aimPoint = new THREE.Vector3();
  const aimDir = new THREE.Vector3(1, 0, 0);
  const head = new THREE.Vector3(1, 0, 0);       // hướng bay ngang (đơn vị)
  let aiming = false;
  let slewK = 3;
  let shake = 1;
  let view = 'THIRD';
  const ZOOMS = CAMERA.FPV_ZOOMS;
  let zi = 0, zoom = 1;
  let first = true;
  let yaw = 0, pitch = 0, roll = 0;               // tư thế drone (rad)
  let frame = 0;                                   // 0 = follow sau lưng, 1 = khung qua drone về mục tiêu
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const desired = new THREE.Quaternion();
  const tmpM = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();

  if (scene && drone) { scene.add(drone); drone.scale.setScalar(CAMERA.DRONE_SCALE); }
  if (scene) scene.add(camera); // để view-model cánh quạt (con của camera) được render

  // ---- FPV view-model: 2 cánh quạt phía trước, gắn vào camera ----
  const props = new THREE.Group();
  props.visible = false;
  camera.add(props);
  const armMat = new THREE.MeshStandardMaterial({ color: 0x1f2428, roughness: 0.7, metalness: 0.4 });
  // cánh quay nhanh: blade bán trong suốt + đĩa mờ (motion blur) để không thành thanh đen che khung hình
  const bladeMat = new THREE.MeshBasicMaterial({ color: 0x15181b, transparent: true, opacity: 0.55, depthWrite: false });
  const discMat = new THREE.MeshBasicMaterial({ color: 0x23282c, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const blades = [];
  // M2.2: GLB `fpv_propeller` — trục quay = chiều mỏng nhất của bbox, đưa về +Y, tâm về gốc, đường kính = 2*FPV_PROP.r;
  // vật liệu bán trong suốt (như blade cũ) để quay nhanh không thành thanh đặc. Thiếu asset → blade procedural.
  function propModel() {
    const gl = typeof window !== 'undefined' && window.__assets && window.__assets.models && window.__assets.models.fpv_propeller;
    if (!gl || !gl.scene) return null;
    try {
      const src = gl.scene.clone(true); src.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3()), ct = bb.getCenter(new THREE.Vector3());
      const ax = sz.x <= sz.y && sz.x <= sz.z ? 'x' : sz.y <= sz.z ? 'y' : 'z';
      const dia = ax === 'x' ? Math.max(sz.y, sz.z) : ax === 'y' ? Math.max(sz.x, sz.z) : Math.max(sz.x, sz.y);
      const inner = new THREE.Group(); inner.add(src); src.position.sub(ct);
      if (ax === 'z') inner.rotation.x = -Math.PI / 2; else if (ax === 'x') inner.rotation.z = Math.PI / 2;
      const out = new THREE.Group(); out.add(inner); out.scale.setScalar((CAMERA.FPV_PROP.r * 2) / dia);
      const pm = new THREE.MeshBasicMaterial({ color: 0x15181b, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
      out.traverse((o) => { if (o.isMesh) o.material = pm; });
      return out;
    } catch (e) { console.warn('[rig] fpv_propeller GLB failed, procedural blades:', e); return null; }
  }
  for (const sx of [-1, 1]) {
    const p = CAMERA.FPV_PROP;
    const g = new THREE.Group();
    g.position.set(sx * p.x, p.y, p.z);
    g.rotation.x = p.tilt;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.06, 10), armMat); g.add(hub);
    const rot = new THREE.Group(); rot.position.y = 0.045; g.add(rot);
    const hero = propModel();
    if (hero) rot.add(hero.clone(true));
    else for (let k = 0; k < 2; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(p.r * 2, 0.006, 0.035), bladeMat);
      b.rotation.y = k * Math.PI / 2 + 0.3; rot.add(b);
    }
    const disc = new THREE.Mesh(new THREE.RingGeometry(p.r * 0.12, p.r, 40), discMat);
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.add(disc);
    blades.push({ rot, dir: sx });
    props.add(g);
  }
  // irSkip: giữ material bán trong suốt khi bật IR (IR swap sẽ biến blade thành thanh đặc)
  props.traverse((o) => { o.userData.tempC = 22; o.userData.irSkip = true; o.frustumCulled = false; o.renderOrder = 30; });

  // ---- input: wheel = zoom theo nấc (chỉ FPV) ----
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (view !== 'FPV' || !rig.zoomEnabled) return;
    const now = performance.now();
    if (now - (rig._wheelT || 0) < 250) return; // một nấc mỗi cú lăn
    rig._wheelT = now;
    zi = Math.max(0, Math.min(ZOOMS.length - 1, zi + (e.deltaY < 0 ? 1 : -1)));
  }, { passive: false });

  function applyFov(dt) {
    const target = view === 'FPV' ? ZOOMS[zi] : 1;
    zoom += (target - zoom) * (1 - Math.exp(-(dt || 1) * 10));
    if (Math.abs(zoom - target) < 0.01) zoom = target;
    const hfovDeg = view === 'FPV' ? CAMERA.FPV_HFOV / zoom : CAMERA.THIRD_HFOV;
    camera.fov = 2 * Math.atan(Math.tan(hfovDeg * Math.PI / 360) / camera.aspect) * 180 / Math.PI;
    camera.updateProjectionMatrix();
  }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  const rig = {
    pos, vel, zoomEnabled: true,
    get zoom() { return view === 'FPV' ? ZOOMS[zi] : 1; },
    get view() { return view; },
    get aimDir() { return aimDir; },
    get aiming() { return aiming; },
    setView(v) { if (v !== view) { view = v; first = true; if (v !== 'FPV') zi = 0; } },
    cycleZoom() { if (view === 'FPV') zi = (zi + 1) % ZOOMS.length; return ZOOMS[zi]; },
    /** đặt nấc zoom FPV gần nhất với giá trị yêu cầu (vd 3 → 3×); không làm gì ở view THIRD */
    setZoomLevel(z) {
      if (view !== 'FPV') return ZOOMS[zi];
      let best = 0;
      ZOOMS.forEach((v, i) => { if (Math.abs(v - z) < Math.abs(ZOOMS[best] - z)) best = i; });
      zi = best; return ZOOMS[zi];
    },
    setDronePos(p) { pos.copy(p); },
    aimAt(p, k = 3) { aiming = true; aimPoint.copy(p); slewK = k; },
    aimForward(k = 3) { aiming = false; slewK = k; },
    setPan() {}, setZoom() {},        // M1.2: không còn pan/zoom tự động (giữ để tương thích)
    setShake(s) { shake = s; },
    snap() { first = true; },
    update(dt, t) {
      if (dt > 0) vel.subVectors(pos, prevPos).divideScalar(dt);
      prevPos.copy(pos);
      if (vel.lengthSq() > 1) head.set(vel.x, 0, vel.z).normalize();

      // hướng ngắm + tư thế drone
      if (aiming) aimDir.subVectors(aimPoint, pos).normalize();
      else aimDir.copy(head).multiplyScalar(Math.cos(0.17)).setY(-Math.sin(0.17)).normalize();
      const yawT = aiming ? Math.atan2(-aimDir.x, -aimDir.z) : Math.atan2(-head.x, -head.z);
      const kk = first ? 1 : 1 - Math.exp(-dt * slewK);
      const dy = wrap(yawT - yaw);
      yaw = wrap(yaw + dy * kk);
      const spd = Math.hypot(vel.x, vel.z);
      const pitchT = -Math.min(0.28, spd * 0.007);                 // chúc mũi khi bay nhanh
      const rollT = Math.max(-0.4, Math.min(0.4, dt > 0 ? -dy * kk / dt * 0.25 : 0));
      pitch += (pitchT - pitch) * (1 - Math.exp(-dt * 3));
      roll += (rollT - roll) * (1 - Math.exp(-dt * 3));
      if (drone) {
        drone.position.copy(pos);
        drone.rotation.set(pitch, yaw, roll, 'YXZ');
        drone.visible = view !== 'FPV';
        drone.userData.update?.(dt, t);
      }
      // frame: 3rd-person chuyển dần sang khung "qua drone về mục tiêu" khi aiming
      frame += ((aiming ? 1 : 0) - frame) * (first ? 1 : 1 - Math.exp(-dt / CAMERA.THIRD_FRAME_S * 3));

      applyFov(dt);
      if (view === 'FPV') updateFpv(dt, t); else updateThird(dt, t);
      first = false;
    },
    /** heading độ (0 = bắc = −Z) — theo mũi drone */
    heading() { return ((-yaw * 180 / Math.PI) + 360) % 360; },
  };

  function updateThird(dt, t) {
    props.visible = false;
    const T3 = CAMERA.THIRD;
    // follow: sau lưng theo hướng bay
    v1.copy(pos).addScaledVector(head, -T3.back).add(v3.set(0, T3.up, 0));
    v2.copy(pos).addScaledVector(head, T3.lookAhead).add(v3.set(0, -T3.lookDown, 0));
    if (frame > 0.001) {
      // khung mục tiêu: camera trên đường mục tiêu→drone, sau drone; nhìn về mục tiêu
      const away = v3.subVectors(pos, aimPoint).setY(0).normalize();
      const cp = new THREE.Vector3().copy(pos).addScaledVector(away, T3.frameBack).add(new THREE.Vector3(0, T3.frameUp, 0));
      v1.lerp(cp, frame);
      v2.lerp(aimPoint, frame);
    }
    const k = first ? 1 : 1 - Math.exp(-dt * 4);
    camPos.lerp(v1, k); camLook.lerp(v2, k);
    if (first) { camPos.copy(v1); camLook.copy(v2); }
    camera.position.copy(camPos);
    tmpM.lookAt(camPos, camLook, up);
    desired.setFromRotationMatrix(tmpM);
    const s = shake * 0.0018;
    desired.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 2.3) * s, Math.sin(t * 1.7 + 1) * s, 0)));
    camera.quaternion.copy(desired);
  }

  function updateFpv(dt, t) {
    props.visible = true;
    for (const b of blades) b.rot.rotation.y += b.dir * dt * 55;
    const fw = v1.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    camera.position.copy(pos).addScaledVector(fw, CAMERA.FPV_NOSE);
    // tilt: tuần tra chúc FPV_PITCH_DEG; khi aiming nghiêng về điểm ngắm (giới hạn)
    let tilt = -CAMERA.FPV_PITCH_DEG * Math.PI / 180;
    if (aiming) tilt = Math.max(-1.2, Math.min(0.1, Math.asin(Math.max(-1, Math.min(1, aimDir.y)))));
    const s = shake * 0.003 / Math.max(1, zoom * 0.5);
    desired.setFromEuler(new THREE.Euler(tilt + Math.sin(t * 7.1) * s, yaw + Math.sin(t * 5.3) * s, roll * 0.6, 'YXZ'));
    if (first) camera.quaternion.copy(desired);
    else camera.quaternion.slerp(desired, 1 - Math.exp(-dt * 10));
  }

  return rig;
}
