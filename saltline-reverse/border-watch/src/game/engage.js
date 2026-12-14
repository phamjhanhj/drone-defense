// M1.6 — hiệu ứng cho nhánh ENGAGE: đường mô phỏng, khói, đường rơi theo gió, tracking bug.
// Không chứa logic state machine; flow.js điều khiển thời điểm bằng các hàm dưới đây.
import * as THREE from 'three';
import { ENGAGE } from '../config.js';

const CYAN = 0x5fe3ff;
const ORANGE = 0xffb347;
const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const rnd = () => Math.random();

// Khói: sprite mềm (radial gradient) để không cần texture ngoài, không bị IR đổi material (Sprite không phải Mesh).
function smokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0.00, 'rgba(255,255,255,0.50)');
  gr.addColorStop(0.35, 'rgba(246,247,244,0.22)');
  gr.addColorStop(0.70, 'rgba(232,235,230,0.06)');
  gr.addColorStop(1.00, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bugMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x14171a });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.15), bodyMat);
  body.userData.irSkip = true; body.userData.tempC = 31;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
  led.position.set(0.1, 0.06, 0);
  led.userData.irSkip = true;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), bodyMat);
  ant.position.set(-0.08, 0.1, 0);
  ant.rotation.z = 0.35;
  ant.userData.irSkip = true;
  g.add(body, led, ant);
  g.userData.led = led;
  return g;
}

export function createEngage({ scene, world }) {
  const root = new THREE.Group();
  root.name = 'engage_fx';
  scene.add(root);
  const smokeTex = smokeTexture();

  // ---------- đường mô phỏng (cyan, dashed) ----------
  let plan = null;
  let drop = null;
  const puffs = [];
  let projectile = null;
  let landed = false;
  let t = 0;

  function disposePlan() {
    if (!plan) return;
    root.remove(plan.line, plan.tip, plan.ring);
    for (const w of plan.dots) root.remove(w.dot);
    plan.geo.dispose();
    plan.line.material.dispose();
    plan.dotGeo.dispose();
    plan.dotMat.dispose();
    plan.tip.geometry.dispose();
    plan.tip.material.dispose();
    plan.ring.geometry.dispose();
    plan.ring.material.dispose();
    plan = null;
  }

  function setPlan(from, to) {
    disposePlan();
    const p3 = to.clone();
    // Bắt đầu đường cách drone ~9 m: điểm đầu trùng camera FPV sẽ bị near-plane cắt và tạo vệt dài ở mép màn hình.
    const flat = p3.clone().sub(from); flat.y = 0;
    const flatLen = flat.length();
    const fwd = flatLen > 1e-3 ? flat.clone().normalize() : new THREE.Vector3(0, 0, 1);
    const p0 = from.clone().addScaledVector(fwd, Math.min(9, flatLen * 0.18));
    // cung lượn xuống + vòng sang một bên: nhìn gần như dọc trục thì đường thẳng sẽ co lại thành một điểm
    const side = new THREE.Vector3().crossVectors(flat, UP).normalize();
    if (!isFinite(side.x)) side.set(0, 0, 0);
    const p1 = p0.clone().lerp(p3, 0.34); p1.y += 3.5; p1.addScaledVector(side, 9);
    const p2 = p0.clone().lerp(p3, 0.72); p2.y += 0.8; p2.addScaledVector(side, 4);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'centripetal');
    const pts = curve.getSpacedPoints(150);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    geo.setDrawRange(0, 2);
    // depthTest:false để đường mô phỏng luôn đọc được kiểu HUD, không bị tán cây che
    const line = new THREE.Line(geo, new THREE.LineDashedMaterial({
      color: CYAN, dashSize: 1.7, gapSize: 1.0, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false,
    }));
    line.computeLineDistances();
    line.frustumCulled = false; line.renderOrder = 20; line.userData.irSkip = true;
    // Waypoint dots: line rộng 1 px trong WebGL rất khó thấy. Chỉ đặt dot ở nửa sau (gần mục tiêu);
    // nửa đầu nằm sát camera FPV nên dot sẽ phình to và che khung hình.
    const dotGeo = new THREE.SphereGeometry(0.12, 8, 6);
    const dotMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
    const dots = [];
    for (let i = 10; i <= 18; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.copy(pts[Math.round(i / 19 * (pts.length - 1))]);
      dot.visible = false; dot.renderOrder = 21; dot.userData.irSkip = true;
      root.add(dot); dots.push({ dot, at: i / 19 });
    }
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8),
      new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }));
    tip.renderOrder = 22; tip.userData.irSkip = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 28),
      new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false }));
    ring.position.copy(to); ring.renderOrder = 22; ring.userData.irSkip = true;
    root.add(line, tip, ring);
    plan = { pts, geo, line, tip, ring, dots, dotGeo, dotMat, progress: 0 };
  }

  function setPlanProgress(p) {
    if (!plan) return;
    plan.progress = clamp01(p);
    const n = plan.pts.length;
    const k = Math.max(2, Math.ceil(n * plan.progress));
    plan.geo.setDrawRange(0, k);
    plan.tip.position.copy(plan.pts[Math.min(n - 1, k - 1)]);
    plan.ring.visible = plan.progress >= 0.985;
    for (const w of plan.dots) w.dot.visible = plan.progress >= w.at;
  }

  function clearPlan() { disposePlan(); }

  // ---------- khói ----------
  // Hull ellipsoid around the vehicle. `facing` is ignored (no camera wall).
  let smokeVeil = 1;
  function puffLifeFade(u) { return u < 0.88 ? 1 : 1 - ease((u - 0.88) / 0.12); }
  function applyPuffOpacity(p) {
    p.s.material.opacity = p.baseOpacity * puffLifeFade(p.age / p.life) * p.fade * smokeVeil;
  }
  function spawnSmoke(center, wind, count = 6, facing = null) {
    void facing;
    const gy = center.y - 1.2;
    const addPuff = (pos, size, opacity) => {
      const m = new THREE.SpriteMaterial({
        map: smokeTex, color: 0xf4f6f2, transparent: true,
        blending: THREE.NormalBlending, depthTest: true, depthWrite: false,
        opacity, rotation: rnd() * Math.PI * 2,
      });
      const s = new THREE.Sprite(m);
      s.position.copy(pos);
      s.scale.setScalar(size);
      s.userData.irSkip = true; s.renderOrder = 12;
      root.add(s);
      const p = {
        s, age: 0, life: 24 + rnd() * 6, size,
        baseOpacity: opacity,
        vel: new THREE.Vector3((rnd() - 0.5) * 0.08, 0.06 + rnd() * 0.12, (rnd() - 0.5) * 0.08),
        wind: wind ? wind.clone() : new THREE.Vector3(),
        fade: 1,
      };
      applyPuffOpacity(p);
      puffs.push(p);
    };
    for (let i = 0; i < count; i++) {
      const cap = rnd() < 0.30;
      const pos = cap
        ? new THREE.Vector3(
            center.x + (rnd() - 0.5) * 3.6,
            gy + 2.6 + rnd() * 1.8,
            center.z + (rnd() - 0.5) * 6,
          )
        : new THREE.Vector3(
            center.x + (rnd() - 0.5) * 6.4,
            gy + 0.3 + rnd() * 3.6,
            center.z + (rnd() - 0.5) * 10,
          );
      addPuff(pos, 3.6 + rnd() * 1.6, 0.45 + rnd() * 0.17);
    }
  }

  function setSmokeVeil(k) {
    smokeVeil = k;
    for (const p of puffs) applyPuffOpacity(p);
  }

  // Kept so older callers still compile; the played sequence never thins the cloud.
  function thinSmoke() {}

  function disposePuff(p) {
    root.remove(p.s);
    p.s.material.dispose();
  }

  // ---------- đường rơi theo gió (cam, dashed) ----------
  function dropControl(from, to, wind, driftM) {
    const mid = from.clone().lerp(to, 0.5);
    const wd = wind ? wind.clone().setY(0) : new THREE.Vector3();
    if (wd.lengthSq() > 1e-6) wd.normalize();
    mid.addScaledVector(wd, driftM);
    mid.y += 3.2;
    return mid;
  }

  function disposeDrop() {
    if (!drop) return;
    root.remove(drop.line);
    drop.geo.dispose(); drop.line.material.dispose();
    drop = null;
  }

  function drawDrop(from, to, wind, driftM) {
    disposeDrop();
    const curve = new THREE.QuadraticBezierCurve3(from.clone(), dropControl(from, to, wind, driftM), to.clone());
    const pts = curve.getSpacedPoints(90);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    geo.setDrawRange(0, 2);
    const line = new THREE.Line(geo, new THREE.LineDashedMaterial({
      color: ORANGE, dashSize: 0.85, gapSize: 0.65, transparent: true, opacity: 0.95, depthWrite: false,
    }));
    line.computeLineDistances();
    line.frustumCulled = false; line.renderOrder = 22; line.userData.irSkip = true;
    root.add(line);
    drop = { pts, geo, line };
  }

  function setDropProgress(p) {
    if (!drop) return;
    const n = drop.pts.length;
    drop.geo.setDrawRange(0, Math.max(2, Math.ceil(n * clamp01(p))));
  }

  function clearDrop() { disposeDrop(); }

  // ---------- tracking bug ----------
  // Ném một bản sao từ điểm thả; chạm đích thì gắn bản thật vào đúng part `crack` của xe (theo local space).
  function throwBug(from, to, wind, driftM) {
    if (projectile) { root.remove(projectile.mesh); projectile = null; }
    landed = false;
    const mesh = bugMesh();
    mesh.position.copy(from);
    mesh.renderOrder = 23;
    mesh.scale.setScalar(1.6);
    root.add(mesh);
    projectile = {
      mesh, from: from.clone(), to: to.clone(),
      ctrl: dropControl(from, to, wind, driftM),
      t: 0, dur: ENGAGE.BUG_FLIGHT,
    };
  }

  function attachBug(worldPos) {
    const tank = world && world.target && world.target.root;
    const bug = bugMesh();
    bug.scale.setScalar(2.0); // không còn vòng beacon → phóng nhẹ để vẫn nhìn rõ thân bọ
    if (tank) {
      tank.updateWorldMatrix(true, false);
      const local = tank.worldToLocal(worldPos.clone());
      bug.position.copy(local);
      bug.rotation.y = Math.PI / 2; // úp mặt phẳng chip vào mạn +X (cùng phía decal vết nứt)
      tank.add(bug);
    } else {
      bug.position.copy(worldPos);
      root.add(bug);
    }
    return bug;
  }

  let attached = null;
  const qbez = (a, b, c, u) => {
    const v = new THREE.Vector3();
    const k = 1 - u;
    v.copy(a).multiplyScalar(k * k)
      .addScaledVector(b, 2 * k * u)
      .addScaledVector(c, u * u);
    return v;
  };

  function update(dt, time) {
    t = time || 0;

    // đường mô phỏng: tip/ring nhấp nháy nhẹ
    if (plan) {
      const pulse = 1 + 0.12 * Math.sin(t * 8);
      plan.tip.scale.setScalar(pulse);
      plan.ring.scale.setScalar(1 + 0.08 * Math.sin(t * 6 + 1));
    }

    // khói: size cố định, trôi theo gió, tan dần
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) { disposePuff(p); puffs.splice(i, 1); continue; }
      p.s.position.addScaledVector(p.vel, dt).addScaledVector(p.wind, dt * 0.12 * p.fade);
      p.s.scale.setScalar(p.size);
      applyPuffOpacity(p);
      p.s.material.rotation += dt * 0.05;
    }

    // đạn chip: parabol (gió làm lệch control point, nhưng luôn kết thúc đúng vết nứt)
    if (projectile) {
      projectile.t += dt;
      const u = Math.min(1, projectile.t / projectile.dur);
      projectile.mesh.position.copy(qbez(projectile.from, projectile.ctrl, projectile.to, u));
      projectile.mesh.rotation.x += dt * 6;
      projectile.mesh.rotation.y += dt * 4;
      if (u >= 1) {
        root.remove(projectile.mesh);
        attached = attachBug(projectile.to);
        projectile = null;
        landed = true;
      }
    }

    // LED chip nhấp nháy sau khi gắn — không có vòng beacon phát sáng liên tục
    if (attached) attached.userData.led.visible = Math.floor(t * 2.2) % 2 === 0;
  }

  function bugLanded() { return landed; }

  function reset() {
    disposePlan(); disposeDrop(); clearDrop();
    smokeVeil = 1;
    for (const p of puffs) disposePuff(p);
    puffs.length = 0;
    if (projectile) { root.remove(projectile.mesh); projectile = null; }
    if (attached) { attached.parent && attached.parent.remove(attached); attached = null; }
    landed = false;
  }

  return {
    setPlan, setPlanProgress, clearPlan,
    spawnSmoke, thinSmoke, setSmokeVeil,
    drawDrop, setDropProgress, clearDrop,
    throwBug, bugLanded,
    update, reset,
  };
}
