import * as THREE from 'three';
import { ATR, FLIGHT, TIMING, THERMAL, WORLD, ENGAGE, q } from '../config.js';
import { createEngage } from './engage.js';

/**
 * State machine M1.4: TITLE → INGRESS (bay nhanh, thấp trên rừng) → CONTACT (thấy tháp pháo) → TURN (vòng lại)
 * → SCAN_3D → SCAN_IR → PHOTO (chụp 6 bộ phận) → CLASSIFIED → REVIEW (duyệt lại 6 ảnh, phát hiện vết nứt) → B7 / B7_HOLD / B7_ALERT → DEBRIEF.
 * Mọi chuỗi hiển thị: tiếng Anh. Không thoại/phụ đề.
 */
export function createFlow({ world, rig, hud, sfx, sensors, params }) {
  const { scan3d, ir } = sensors;
  const T = world.target;
  const C = T.center.clone();
  const tankBox = new THREE.Box3().setFromObject(T.root);
  const engageFx = createEngage({ scene: rig.scene, world });
  const UP = new THREE.Vector3(0, 1, 0);

  const g = {
    state: null, st: 0, time: 0, clockStart: TIMING.CLOCK_START,
    mode: 'EO', scanning: false, paused: false,
    bat: 84,
    s3d: 0, sld: 0, sir: 0, template: false, mbtLocked: null,
    monitors: 0, scans: 0, photos: 0, closest: Infinity,
    defectConf: null, defectTime: null, defectPhotoIdx: null, defectMarked: false,
    alertTime: null, hatchSeen: false, snapQueue: [],
    orbit: null, curve: null,
    actions: [], prompt: null, onAction: null,
    targetStyle: null, snapReq: null,
    // M1.6 engagement
    tankMove: null, sol: null, bugDeployed: false, lost: false, smokeAcc: 0,
    planDone: false, relockSeen: false, diveThrown: false, diveLanded: false,
  };

  // ---------- helpers ----------
  const range = () => rig.pos.distanceTo(C);
  const clockStr = (s = g.clockStart + g.time) => {
    s = Math.floor(s) % 86400;
    const p = (n) => String(n).padStart(2, '0');
    return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  };
  // tuyến bay mở màn: thẳng theo +X, lệch ngang so với xe, bám độ cao trên mặt đất (làm mượt)
  const S0 = new THREE.Vector3(WORLD.TARGET.x + FLIGHT.INGRESS_START.dx, 0, WORLD.TARGET.z + FLIGHT.INGRESS_START.dz);
  const groundAhead = (x, z) => Math.max(world.heightAt(x, z), world.heightAt(x + 25, z), world.heightAt(x + 50, z));
  const ingressPos = (x) => new THREE.Vector3(x, groundAhead(x, S0.z) + FLIGHT.INGRESS_ALT, S0.z);
  const confMBT = () => {
    if (g.mbtLocked != null) return g.mbtLocked;
    return ATR.BASE + ATR.W3D * g.s3d + ATR.WLD * g.sld + ATR.WIR * g.sir + (g.template ? ATR.TEMPLATE_BONUS : 0);
  };
  const tApp = (tempC, d) => THERMAL.T_AMBIENT + (tempC - THERMAL.T_AMBIENT) * Math.exp(-d / THERMAL.TAU);
  const fmt = (v) => v.toFixed(2);
  const log = (src, text) => hud.log(src, text);

  function setActions(list, onAction) {
    g.actions = list; g.onAction = onAction;
    hud.setActions(list, (id) => { sfx.ui(); onAction && onAction(id); });
  }
  function clearActions() { setActions([], null); }
  function prompt(spec, onChoice) {
    g.prompt = spec ? { spec, onChoice } : null;
    hud.showPrompt(spec, (id) => { sfx.ui(); onChoice(id); });
  }
  function setMode(m) {
    if (m === g.mode) return;
    g.mode = m;
    ir.setEnabled(m === 'IR');
    hud.flash();
    sfx.beep(m === 'IR' ? 520 : 760, 0.06, 'square', 0.05);
  }
  function go(id) {
    const s = states[id];
    if (!s) throw new Error(`unknown state ${id}`);
    g.state = id; g.st = 0;
    // Mặc định FPV; `?view=third` để vào góc nhìn thứ ba.
    if (params.view !== 'third' && !g.fpvApplied && playable()) { g.fpvApplied = true; rig.setView('FPV'); }
    (window.__trace ||= []).push(id);
    if (params.autoplay) document.title = `TRACE ${window.__trace.join('>')}`;
    s.enter && s.enter();
  }

  const playable = () => !['TITLE', 'DEBRIEF'].includes(g.state);
  function toggleView() {
    if (!playable() || g.paused) return;
    rig.setView(rig.view === 'FPV' ? 'THIRD' : 'FPV');
    hud.flash(); sfx.beep(rig.view === 'FPV' ? 620 : 880, 0.05, 'square', 0.05);
  }
  function setPaused(on) {
    if (on && ['TITLE', 'DEBRIEF'].includes(g.state)) return;
    g.paused = on;
    hud.showPause(on, { onResume: () => setPaused(false), onRestart: restart });
    on ? sfx.suspend() : sfx.resume();
  }
  function restart() { location.href = location.pathname + (params.fast ? '?fast=1' : ''); }

  // ---------- flight helpers ----------
  // R là slant range mong muốn tới tâm mục tiêu → đổi ra bán kính ngang.
  const horiz = (R, alt) => Math.sqrt(Math.max(1, R * R - alt * alt));
  const ORBIT_RH = horiz(FLIGHT.ORBIT_R, FLIGHT.ORBIT_ALT);
  const ORBIT_W = FLIGHT.ORBIT_DEG_S * Math.PI / 180;
  const ORBIT_V = ORBIT_RH * ORBIT_W; // tốc độ dài trên orbit
  const ENTRY_A = 50 * Math.PI / 180; // điểm nhập orbit: phía trước-phải xe, bay theo chiều góc tăng
  const orbitPoint = (a) => {
    const x = C.x + Math.cos(a) * ORBIT_RH, z = C.z + Math.sin(a) * ORBIT_RH;
    return new THREE.Vector3(x, Math.max(world.heightAt(x, z), C.y - 1.5) + FLIGHT.ORBIT_ALT, z);
  };
  function initOrbit() {
    const dx = rig.pos.x - C.x, dz = rig.pos.z - C.z;
    g.orbit = { a: Math.atan2(dz, dx), r: Math.hypot(dx, dz), R: ORBIT_RH, y: rig.pos.y, alt: FLIGHT.ORBIT_ALT, w: ORBIT_W };
  }
  function flyOrbit(dt) {
    const o = g.orbit; if (!o) return;
    o.a += o.w * dt;
    o.r += (o.R - o.r) * (1 - Math.exp(-dt * 0.8));
    const x = C.x + Math.cos(o.a) * o.r, z = C.z + Math.sin(o.a) * o.r;
    const yT = world.heightAt(x, z) + o.alt;
    o.y += (Math.max(yT, C.y + o.alt) - o.y) * (1 - Math.exp(-dt * 0.8));
    rig.setDronePos(new THREE.Vector3(x, o.y, z));
  }
  const contactEndX = C.x + FLIGHT.CONTACT_PASS_DX;
  function buildTurn(p0) {
    // lướt qua bên hông xe → vượt quá → bẻ lái gắt quay lại → nhập orbit (chiều góc tăng)
    const y0 = p0.y, yE = orbitPoint(ENTRY_A).y;
    const pt = (dx, dz, k) => {
      const x = C.x + dx, z = C.z + dz;
      return new THREE.Vector3(x, Math.max(world.heightAt(x, z) + FLIGHT.ORBIT_ALT, THREE.MathUtils.lerp(y0, yE, k)), z);
    };
    return new THREE.CatmullRomCurve3([p0, pt(55, FLIGHT.INGRESS_START.dz - 5, 0.3), pt(105, 0, 0.6), orbitPoint(ENTRY_A)], false, 'centripetal');
  }

  // ---------- HUD target box ----------
  const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
  function screenRect(box) {
    const cam = rig.camera;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, behind = false;
    let i = 0;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const v = corners[i++].set(x, y, z).project(cam);
      if (v.z > 1) behind = true;
      const sx = (v.x * 0.5 + 0.5) * innerWidth, sy = (-v.y * 0.5 + 0.5) * innerHeight;
      minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    }
    if (behind) return null;
    const pad = 10, minSize = 34;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const w = Math.max(minSize, maxX - minX + pad * 2), h = Math.max(minSize * 0.7, maxY - minY + pad * 2);
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }
  function screenPoint(v3) {
    const v = v3.clone().project(rig.camera);
    if (v.z > 1) return null;
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }
  // side (optional ±1): only proxies tagged with that vehicle side (x sign); untagged parts (e.g. the crack decal) always count
  const partBox = (names, side = 0) => {
    const b = new THREE.Box3();
    for (const n of [].concat(names)) for (const m of T.parts[n] || []) if (!side || !m.userData.side || m.userData.side === side) b.expandByObject(m);
    return b;
  };
  const partCenter = (name) => {
    const b = partBox(name);
    return b.isEmpty() ? T.rear.clone() : b.getCenter(new THREE.Vector3());
  };
  const enginePt = partCenter('engine_deck');
  // M1.6: xe tăng di chuyển trong nhánh ENGAGE → tâm range, bbox HUD và tâm toả nhiệt phải bám theo.
  function refreshTarget() {
    T.root.updateMatrixWorld(true);
    tankBox.setFromObject(T.root);
    C.copy(T.root.position).add(new THREE.Vector3(0, 1.5, 0));
    T.center.copy(C);
    enginePt.copy(partCenter('engine_deck'));
  }
  const crackWorld = () => { T.root.updateMatrixWorld(true); return partBox('crack').getCenter(new THREE.Vector3()); };
  // mạn trái (+X local) của xe, quay theo yaw hiện tại
  const outwardVec = () => new THREE.Vector3(1, 0, 0).applyAxisAngle(UP, T.root.rotation.y).normalize();
  const windVec = () => {
    const a = ENGAGE.WIND_DIR_DEG * Math.PI / 180;
    return new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).normalize().multiplyScalar(ENGAGE.WIND_SPEED);
  };
  function beginTankMove() {
    const from = T.root.position.clone();
    const dir = new THREE.Vector3(ENGAGE.MOVE_DX, 0, ENGAGE.MOVE_DZ).normalize();
    const rotFrom = T.root.rotation.y;
    let rotTo = Math.atan2(dir.x, dir.z); // mũi xe local +Z
    while (rotTo - rotFrom > Math.PI) rotTo -= Math.PI * 2;
    while (rotTo - rotFrom < -Math.PI) rotTo += Math.PI * 2;
    g.tankMove = { from, dir, dist: ENGAGE.MOVE_DIST, rotFrom, rotTo };
  }
  function setTankProgress(p) {
    const m = g.tankMove; if (!m) return;
    const e = p * p * (3 - 2 * p);
    const pos = m.from.clone().addScaledVector(m.dir, m.dist * e);
    pos.y = world.heightAt(pos.x, pos.z);
    T.root.position.copy(pos);
    T.root.rotation.y = THREE.MathUtils.lerp(m.rotFrom, m.rotTo, e);
    refreshTarget();
  }
  // Điểm thả + gió dùng chung cho state WIND và warp debug.
  function prepareSolution() {
    const crack = crackWorld();
    const out = outwardVec();
    const release = crack.clone().addScaledVector(out, ENGAGE.RELEASE_OUT).addScaledVector(UP, ENGAGE.RELEASE_UP);
    g.sol = { crack, release, wind: windVec(), out };
    return g.sol;
  }
  // M1.5: mark vết nứt cho ảnh TRACKS (tâm + 8 góc bbox, toạ độ thế giới)
  const crackMark = () => {
    const b = partBox('crack');
    const cs = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) cs.push(new THREE.Vector3(x, y, z));
    // các đường nứt (thân + nhánh) theo toạ độ thế giới: điểm (u,v) trên decal PlaneGeometry(w,h), v tính từ mép trên
    const lines = [];
    const decal = (T.parts.crack || [])[0];
    const uv = decal && decal.material.map && decal.material.map.userData.lines;
    if (uv) {
      decal.updateWorldMatrix(true, false);
      const pg = decal.geometry.parameters;
      for (const l of uv) lines.push(l.map(([u, v]) => decal.localToWorld(new THREE.Vector3((u - 0.5) * pg.width, (0.5 - v) * pg.height, 0))));
    }
    return { center: b.getCenter(new THREE.Vector3()), corners: cs, lines };
  };
  const defectConfAt = (d) => Math.min(0.99, ATR.DEFECT_BASE + ATR.DEFECT_W * q(d));

  // ---------- chụp ảnh bộ phận (PHOTO) ----------
  // az: góc phương vị quanh xe (rad, x=cos, z=sin; mũi xe +Z ⇒ 90° = trước, 270° = sau)
  const SHOTS = [
    // TRACKS: the vehicle's LEFT side = +X (hull faces +Z) → az 0° (orbit point on +X); the crack decal lives there
    { id: 'tracks', name: 'TRACKS', parts: ['running_gear', 'crack'], side: 1, az: 0, text: 'RUNNING GEAR, FRESH MUD', defect: true },
    { id: 'engine', name: 'ENGINE DECK', parts: ['engine_deck', 'exhaust'], az: 245, text: 'GRILLE WARM, RECENTLY RUN' },
    { id: 'hatch', name: 'HATCH', parts: ['hatch'], az: 295, text: 'COMMANDER HATCH OPEN' },
    { id: 'mg', name: 'ROOF MG', parts: ['mg'], az: 340, text: 'MOUNTED, NO OPERATOR VISIBLE' },
    { id: 'turret', name: 'TURRET', parts: ['turret'], az: 30, text: "12 O'CLOCK, PARTIAL NET COVER" },
    { id: 'gun', name: 'MAIN GUN', parts: ['barrel'], az: 80, text: 'MUZZLE COVER OFF, FACING BORDER' },
  ].map((s) => {
    const box = partBox(s.parts, s.side);
    const size = box.getSize(new THREE.Vector3());
    // single-side shot: the box is a thin slab (x ≈ 0.4 m) → its diagonal is ≈ the visible length; keep the frame tight on the wheels
    return { ...s, box, center: box.getCenter(new THREE.Vector3()), size: Math.max(1.2, s.side ? Math.hypot(size.y, size.z) * 0.8 : size.length()) };
  });
  // SCAN_DEFECT: ảnh bánh xích quét chậm hơn (đang "phân tích" vết nứt); TRACE: thời gian vẽ đường highlight xanh dọc vết nứt
  const REV = { SCAN: 0.9, SCAN_DEFECT: 2.8, STAMP: 0.25, ZOOM: 1, TRACE: 1.4, HOLD: 2 }; // giây
  const AIM_LEAD = 14 * Math.PI / 180; // bắt đầu ngắm trước góc chụp
  function compRows() {
    return SHOTS.map((s) => ({ name: s.name, state: s.state || 'pending', text: s.text }));
  }
  function startPhotoPass() {
    const a0 = g.orbit.a + AIM_LEAD + 0.05;
    for (const s of SHOTS) {
      let a = s.az * Math.PI / 180;
      while (a < a0) a += Math.PI * 2;
      while (a > a0 + Math.PI * 2) a -= Math.PI * 2;
      Object.assign(s, { at: a, state: 'pending', phase: 0, t: 0 });
    }
    g.shotOrder = [...SHOTS].sort((p, q2) => p.at - q2.at);
    g.shotIdx = 0;
    hud.showComponents(compRows());
  }
  function tickPhotos(dt) {
    const s = g.shotOrder[g.shotIdx]; if (!s) return true;
    const a = g.orbit.a;
    if (s.phase === 0 && a >= s.at - AIM_LEAD) {
      s.phase = 1; s.t = 0;
      rig.aimAt(s.center, 5);
      sfx.beep(1500, 0.04, 'sine', 0.04);
    } else if (s.phase === 1) {
      s.t += dt;
      if (a >= s.at && s.t >= FLIGHT.SHOT_SETTLE) {
        s.phase = 2; s.t = 0; s.state = 'analyzing'; g.photos++;
        if (s.defect) s.defectConf = defectConfAt(range());
        g.snapReq = { center: s.center.clone(), size: s.size, label: s.name, marks: s.defect ? [crackMark()] : undefined };
        hud.flash(); sfx.shutter();
        hud.showComponents(compRows());
      }
    } else if (s.phase === 2) {
      s.t += dt;
      if (s.t >= FLIGHT.SHOT_ANALYZE) {
        s.phase = 3; s.state = 'done';
        hud.showComponents(compRows());
        log('EO', `IMG ${String(g.photos).padStart(2, '0')} ${s.name} — ${s.text}`);
        sfx.beep(990, 0.05, 'sine', 0.04);
        if (s.id === 'hatch') g.hatchSeen = true;
        if (!g.template && ['turret', 'gun'].every((id) => SHOTS.find((x) => x.id === id).state === 'done')) {
          g.template = true;
          log('ATR', `TEMPLATE MATCH TURRET/GUN — MBT CONF ${fmt(confMBT())}`);
        }
        g.shotIdx++;
        if (!g.shotOrder[g.shotIdx]) return true;
      }
    }
    return false;
  }
  const activeShot = () => {
    const s = g.shotOrder && g.shotOrder[g.shotIdx];
    return s && s.phase >= 1 && s.phase <= 2 ? s : null;
  };

  // ---------- scan helpers ----------
  function runScan(onDone) {
    g.scanning = true; g.scans++;
    const qv = q(range());
    sensors.scanP = 0;
    scan3d.start(qv); g.mode = '3D'; ir.setEnabled(false); sfx.sweep(200, 900, 3);
    hud.flash();
    g.scan = { kind: '3d', qv, name: '3D SCAN', done: false, onDone };
    clearActions();
  }
  function tickScan() {
    const s = g.scan; if (!s || s.kind !== '3d' || s.done) return;
    const p = sensors.scanP || 0;
    hud.setProgress(s.name, Math.min(1, p), `RANGE ${Math.round(range())}M · Q ${fmt(s.qv)}`);
    if (p >= 1) { s.done = true; g.scanning = false; hud.setProgress(null); s.onDone(s.qv); }
  }
  function timedAnalysis(name, dur, onDone) {
    g.scanning = true; g.scans++;
    g.scan = { kind: 'ir', t: 0, dur, name, done: false, onDone };
    clearActions();
  }
  function tickAnalysis(dt) {
    const s = g.scan; if (!s || s.kind !== 'ir' || s.done) return;
    s.t += dt; hud.setProgress(s.name, Math.min(1, s.t / s.dur), `RANGE ${Math.round(range())}M · RADIOMETRIC`);
    if (Math.random() < dt * 5) sfx.beep(1800 + Math.random() * 500, 0.015, 'sine', 0.015);
    if (s.t >= s.dur) { s.done = true; g.scanning = false; hud.setProgress(null); s.onDone(q(range())); }
  }

  // ---------- states ----------
  const states = {
    TITLE: {
      enter() {
        g.x = S0.x;
        rig.setDronePos(ingressPos(g.x)); rig.aimForward(); rig.snap();
        hud.setVisible(false);
        hud.showTitle(() => { sfx.start(); hud.hideTitle(); go('INGRESS'); });
      },
    },
    INGRESS: {
      // vào thẳng lúc đang bay nhanh, thấp trên tán rừng — không còn intro/tuần tra
      enter() {
        g.x = g.x ?? S0.x;
        rig.setDronePos(ingressPos(g.x)); rig.aimForward(4); rig.setShake(1.8);
        hud.setVisible(true); hud.flash();
        sfx.setRotor(1); sfx.setWind(0.9);
        sfx.beep(1320, 0.1, 'sine', 0.06); sfx.beep(1760, 0.12, 'sine', 0.06, 0.12);
        log('SYS', 'LINK OK — KESTREL-3');
        log('NAV', `LOW-LEVEL TRANSIT ${FLIGHT.INGRESS_SPEED} M/S · AGL ${FLIGHT.INGRESS_ALT}M`);
        log('ATR', 'SCAN ACTIVE — FOREST CANOPY');
        clearActions();
      },
      update(dt) {
        g.x += FLIGHT.INGRESS_SPEED * dt;
        rig.setDronePos(ingressPos(g.x));
        if (range() <= FLIGHT.DETECT_RANGE) go('CONTACT');
      },
    },
    CONTACT: {
      // bbox ngay khi thấy tháp pháo lấp ló; drone vẫn lao tới, lướt ngang qua xe
      enter() {
        sfx.anomaly();
        log('ATR', `ANOMALY OBJ-01 RNG ${Math.round(range())}M — TURRET-LIKE SHAPE UNDER CANOPY`);
        g.targetStyle = { label: 'OBJ-01 UNKNOWN', color: 'yellow', blink: true };
      },
      update(dt) {
        g.x += FLIGHT.INGRESS_SPEED * dt;
        rig.setDronePos(ingressPos(g.x));
        if (g.st > 0.4 && !rig.aiming) rig.aimAt(C, 3);
        if (g.x >= contactEndX) go('TURN');
      },
    },
    TURN: {
      enter() {
        g.curve = buildTurn(rig.pos.clone());
        g.turnLen = g.curve.getLength(); g.turnS = 0;
        rig.aimForward(5); // bẻ lái: mũi theo hướng bay → thấy drone nghiêng
        log('NAV', `TURNING BACK — ORBIT OBJ-01 R${FLIGHT.ORBIT_R}M`);
        sfx.sweep(300, 180, 1.2, 0.03);
      },
      update(dt) {
        const u = g.turnS / g.turnLen;
        const v = THREE.MathUtils.lerp(FLIGHT.INGRESS_SPEED, ORBIT_V, THREE.MathUtils.smoothstep(u, 0, 1));
        g.turnS = Math.min(g.turnLen, g.turnS + v * dt);
        rig.setDronePos(g.curve.getPointAt(g.turnS / g.turnLen));
        if (u > 0.55 && !rig.aiming) rig.aimAt(C, 2.5);
        if (g.turnS >= g.turnLen) { initOrbit(); rig.setShake(1); go('SCAN_3D'); }
      },
    },
    SCAN_3D: {
      enter() {
        g.targetStyle.blink = false;
        rig.aimAt(C, 3);
        rig.setZoomLevel(3); // trước khi quét 3D: chuyển zoom FPV lên 3x
        runScan((qv) => {
          g.s3d = qv; g.targetStyle = { label: 'TRACKED VEH', color: 'yellow' };
          log('3D', `RECON COMPLETE PTS ${((scan3d.stats?.points || 2100) / 1000).toFixed(1)}K SHAPE: TRACKED VEH CONF ${fmt(confMBT())}`);
          go('SCAN_IR');
        });
      },
      update(dt) { flyOrbit(dt); tickScan(); },
    },
    SCAN_IR: {
      enter() {
        scan3d.clear(); g.mode = 'EO'; setMode('IR');
        sfx.sweep(400, 1400, TIMING.IR_ANALYSIS, 0.03);
        timedAnalysis('THERMAL', TIMING.IR_ANALYSIS, (qv) => {
          g.sir = qv; g.targetStyle = { label: 'PROBABLE MBT', color: 'yellow' };
          log('IR', `ENGINE DECK ${Math.round(tApp(THERMAL.TANK.engine_deck, range()))}°C — PROBABLE MBT CONF ${fmt(confMBT())}`);
          go('PHOTO');
        });
      },
      update(dt) { flyOrbit(dt); tickAnalysis(dt); },
    },
    PHOTO: {
      enter() {
        setMode('EO');
        log('EO', 'COMPONENT PHOTO PASS — 6 TARGETS');
        startPhotoPass();
      },
      update(dt) {
        flyOrbit(dt);
        if (tickPhotos(dt)) { rig.aimAt(C, 3); go('CLASSIFIED'); }
      },
    },
    CLASSIFIED: {
      enter() {
        g.mbtLocked = Math.min(0.99, confMBT());
        hud.setBanner(`CLASSIFIED: MAIN BATTLE TANK — CONF ${fmt(g.mbtLocked)}`, 'amber');
        g.targetStyle = { label: 'MBT', color: 'red' };
        log('ATR', `CLASSIFIED MBT CONF ${fmt(g.mbtLocked)}`); sfx.lock();
      },
      update(dt) {
        flyOrbit(dt);
        if (g.st >= TIMING.CLASSIFIED_HOLD) { hud.setBanner(null); go('REVIEW'); }
      },
    },
    // M1.5: duyệt lại 6 ảnh đã chụp theo thứ tự chụp; ảnh TRACKS lộ vết nứt. Panel vẽ hoàn toàn theo state mỗi frame.
    REVIEW: {
      enter() {
        hud.showComponents(null); hud.setPartBox(null, '');
        g.rv = { i: 0, t: 0, ready: false, detected: false };
        log('ATR', 'IMAGE REVIEW — STRUCTURAL SCAN OF 6 FRAMES');
      },
      update(dt) {
        flyOrbit(dt);
        const rv = g.rv;
        if (!rv.ready) { if (hud.photoCount() < SHOTS.length) return; rv.ready = true; }
        const items = g.shotOrder;
        const s = items[rv.i];
        rv.t += dt;
        const scanDur = s.defect ? REV.SCAN_DEFECT : REV.SCAN;
        const st = { idx: rv.i, total: items.length, photo: rv.i, scanP: Math.min(1, rv.t / scanDur), result: null, zoomP: 0, traceP: 0, label: s.name, conf: s.defectConf, time: g.time };
        let dur;
        if (s.defect) {
          dur = scanDur + REV.ZOOM + REV.TRACE + REV.HOLD;
          if (rv.t >= scanDur) {
            if (!rv.detected) {
              rv.detected = true;
              g.defectConf = s.defectConf; g.defectTime = g.time; g.defectPhotoIdx = rv.i;
              hud.setBanner('STRUCTURAL ANOMALY DETECTED', 'red'); sfx.defect();
              log('ATR', `IMG ${String(rv.i + 1).padStart(2, '0')} ${s.name} — STRUCTURAL ANOMALY: HAIRLINE CRACK, L ROAD WHEEL ARM · CONF ${fmt(s.defectConf)}`);
            }
            st.result = 'defect'; st.zoomP = Math.min(1, (rv.t - scanDur) / REV.ZOOM);
            st.traceP = Math.min(1, Math.max(0, (rv.t - scanDur - REV.ZOOM * 0.5) / REV.TRACE));
          }
        } else {
          dur = scanDur + REV.STAMP;
          if (rv.t >= scanDur) st.result = 'clear';
        }
        hud.showReview(st);
        if (rv.t >= dur) {
          rv.i++; rv.t = 0;
          if (rv.i >= items.length) { hud.showReview(null); hud.setBanner(null); go('B7'); }
        }
      },
    },
    B7: {
      enter() {
        g.remind = 0;
        prompt({
          title: 'STRUCTURAL DEFECT FOUND — ENGAGE OR RAISE ALERT?',
          detail: `MBT ${fmt(g.mbtLocked)} · DEFECT: HAIRLINE CRACK, L ROAD WHEEL ARM ${fmt(g.defectConf ?? 0)}`,
          buttons: [{ id: 'engage', label: '[ START ENGAGE ]', primary: true, blink: true, key: 'SPACE' },
            { id: 'alert', label: '[ RAISE ALERT ]', danger: true, key: 'A' },
            { id: 'monitor', label: '[ CONTINUE MONITORING ]', key: 'X' }],
          countdown: null, dim: false,
        }, (id) => {
          prompt(null);
          if (id === 'engage') go('ENGAGE_PLAN');
          else if (id === 'alert') go('B7_ALERT');
          else { g.monitors++; go('B7_HOLD'); }
        });
      },
      update(dt) {
        flyOrbit(dt);
        g.remind += dt; if (g.remind >= TIMING.B7_REMIND) { g.remind = 0; sfx.remind(); }
      },
    },
    B7_HOLD: {
      enter() { log('OPR', 'CONTINUE MONITORING'); },
      update(dt) { flyOrbit(dt); if (g.st >= TIMING.B7_HOLD_TIME) go('B7'); },
    },
    B7_ALERT: {
      enter() {
        g.alertTime = g.time;
        hud.setAlarm(true); hud.setBanner('ALERT RAISED', 'red');
        log('OPR', 'ALERT RAISED BY WARDEN');
        sfx.alarm(true); setTimeout(() => sfx.alarm(false), 3000);
        sfx.sweep(1800, 400, 0.6, 0.04);
        const t = clockStr();
        hud.showReport([
          ['TIME', t], ['GRID', 'K74 4417 0855'],
          ['TYPE', `MAIN BATTLE TANK (CONF ${fmt(g.mbtLocked)})`],
          ['DEFECT', `HAIRLINE CRACK, L ROAD WHEEL ARM (CONF ${fmt(g.defectConf ?? 0)})`],
          ['ACTIVITY', 'STATIONARY, CONCEALED UNDER CANOPY'],
          ['COMPONENTS', 'HATCH OPEN · ENGINE WARM · GUN UNCOVERED'],
          ['SOURCE', `KESTREL-3 EO/3D/IR · ${g.photos} PHOTOS`],
          ['ALERT', `RAISED BY WARDEN ${t}`],
        ]);
      },
      update(dt) { flyOrbit(dt); if (g.st >= TIMING.B7_ALERT_TIME) go('DEBRIEF'); },
    },
    // ---------- M1.6: nhánh ENGAGE ----------
    // 1) vẽ mô phỏng đường tới vết nứt để gắn tracking bug (chưa gắn)
    ENGAGE_PLAN: {
      enter() {
        g.planDone = false;
        const crack = crackWorld();
        engageFx.clearDrop();
        engageFx.setPlan(rig.pos.clone(), crack);
        hud.showResult(null);
        hud.setBanner('ENGAGEMENT PLAN — TRACKING BUG', 'amber');
        hud.setProgress('ROUTE SIMULATION', 0, 'TRACKING BUG → L ROAD WHEEL ARM');
        log('OPS', 'ENGAGE — TRACKING BUG SELECTED');
        log('NAV', 'SIMULATING ATTACH ROUTE TO STRUCTURAL DEFECT');
        sfx.sweep(500, 1100, ENGAGE.PLAN_TIME, 0.025);
        rig.aimAt(crack, 3);
      },
      update(dt) {
        const p = Math.min(1, g.st / ENGAGE.PLAN_TIME);
        engageFx.setPlanProgress(p);
        hud.setProgress('ROUTE SIMULATION', p, p < 1 ? 'TRACKING BUG · L ROAD WHEEL ARM' : 'ROUTE LOCKED · 6 WAYPOINTS');
        if (p >= 1 && !g.planDone) {
          g.planDone = true;
          hud.setBanner('ROUTE LOCKED — BUG READY', 'amber');
          log('NAV', 'ATTACH ROUTE LOCKED — 6 WAYPOINTS');
          sfx.lock();
        }
        if (g.planDone && g.st >= ENGAGE.PLAN_TIME + ENGAGE.PLAN_HOLD) {
          hud.setBanner(null); hud.setProgress(null);
          engageFx.clearPlan();
          go('ENGAGE_MOVE');
        }
      },
    },
    // 2) xe tăng rút lui + thả khói; drone mất target
    ENGAGE_MOVE: {
      enter() {
        g.lost = false; g.smokeAcc = 0;
        hud.setProgress(null); hud.showResult(null);
        beginTankMove();
        const at = T.root.position.clone(); at.y += 1.2;
        engageFx.spawnSmoke(at, windVec(), 9);
        log('OPS', 'ENGAGE — TANK MOVING, SMOKE DISCHARGE');
        log('ATR', 'OPTICAL TRACK DEGRADED — OBSCURANT');
        sfx.smoke();
        rig.aimAt(C, 2.5);
      },
      update(dt) {
        const p = Math.min(1, g.st / ENGAGE.MOVE_TIME);
        setTankProgress(p);
        g.smokeAcc += dt;
        while (g.smokeAcc >= ENGAGE.SMOKE_INTERVAL) {
          g.smokeAcc -= ENGAGE.SMOKE_INTERVAL;
          const at = T.root.position.clone(); at.y += 1.0;
          engageFx.spawnSmoke(at, windVec(), 2);
        }
        rig.aimAt(C, 2.0);
        if (!g.lost && g.st >= ENGAGE.LOST_AFTER) {
          g.lost = true; g.targetStyle = null;
          hud.setBanner('TARGET LOST — OBSCURANT', 'red');
          log('ATR', 'TARGET LOST — SMOKE OBSCURANT');
          sfx.lost();
        }
        if (g.st >= ENGAGE.MOVE_TIME) go('ENGAGE_RELOCK');
      },
    },
    // 3) re-lock qua IR (nhìn xuyên khói), khoá lại mục tiêu
    ENGAGE_RELOCK: {
      enter() {
        setMode('IR');
        g.relockSeen = false;
        hud.setBanner('RE-ACQUISITION — THERMAL', 'amber');
        hud.setProgress('RE-ACQUISITION', 0, 'IRONBOW · MOTION CONTRAST');
        log('ATR', 'SWITCH IR — THERMAL CONTRAST THROUGH SMOKE');
        engageFx.thinSmoke();
        sfx.sweep(900, 500, ENGAGE.RELOCK_TIME, 0.025);
      },
      update(dt) {
        const p = Math.min(1, g.st / ENGAGE.RELOCK_TIME);
        hud.setProgress('RE-ACQUISITION', p, `THERMAL CONTRAST ${(0.35 + 0.6 * p).toFixed(2)}`);
        if (p >= 0.55 && !g.relockSeen) {
          g.relockSeen = true;
          hud.setBanner('THERMAL CONTACT — LOCKING', 'amber');
          log('IR', 'THERMAL CONTACT — MBT SILHOUETTE');
        }
        if (p >= 1) {
          g.targetStyle = { label: 'MBT', color: 'red' };
          hud.setBanner('TARGET RE-ACQUIRED', 'amber');
          hud.setProgress(null);
          log('ATR', `TARGET RE-ACQUIRED — MBT CONF ${fmt(g.mbtLocked ?? confMBT())}`);
          sfx.lock();
          go('ENGAGE_WIND');
        }
      },
    },
    // 4) giải bài toán gió rơi: vẽ đường rơi dự phóng từ điểm thả tới vết nứt
    ENGAGE_WIND: {
      enter() {
        setMode('EO');
        hud.setProgress(null);
        const sol = prepareSolution();
        engageFx.drawDrop(sol.release, sol.crack, sol.wind, ENGAGE.DRIFT_M);
        hud.setBanner('WIND SOLUTION — CORRECTION APPLIED', 'amber');
        hud.showResult({
          title: 'WIND SOLUTION',
          rows: [
            ['WIND', `${ENGAGE.WIND_SPEED.toFixed(1)} M/S → ${ENGAGE.WIND_DIR_DEG}°`],
            ['FALL TIME', '1.1 S'],
            ['DRIFT', `${ENGAGE.DRIFT_M.toFixed(1)} M`],
            ['DROP VECTOR', 'SOLVED · CORRECTED'],
            ['ATTACH POINT', 'L ROAD WHEEL ARM'],
          ],
        });
        log('NAV', `WIND ${ENGAGE.WIND_SPEED.toFixed(1)} M/S → ${ENGAGE.WIND_DIR_DEG}° — DRIFT ${ENGAGE.DRIFT_M.toFixed(1)}M`);
        log('ATR', 'DROP VECTOR SOLVED — TERMINAL GUIDANCE READY');
        sfx.beep(1480, 0.06, 'sine', 0.05);
        rig.aimAt(sol.crack, 3);
      },
      update(dt) {
        const p = Math.min(1, g.st / ENGAGE.WIND_TIME);
        engageFx.setDropProgress(p);
        if (p >= 1) { hud.setBanner(null); go('ENGAGE_DIVE'); }
      },
    },
    // 5) bổ nhào, thả tracking bug; chip rơi theo gió và gắn vào vết nứt
    ENGAGE_DIVE: {
      enter() {
        hud.showResult(null);
        hud.setBanner('DIVE — BUG RELEASE', 'amber');
        const to = g.sol.release.clone();
        const p0 = rig.pos.clone();
        const mid = p0.clone().lerp(to, 0.5); mid.y += 4;
        g.diveCurve = new THREE.CatmullRomCurve3([p0, mid, to], false, 'centripetal');
        g.diveThrown = false; g.diveLanded = false;
        log('NAV', 'DIVE — RELEASE WINDOW OPEN');
        sfx.sweep(1200, 260, 1.0, 0.03);
        rig.aimAt(g.sol.crack, 6);
      },
      update(dt) {
        const sol = g.sol;
        const p = Math.min(1, g.st / ENGAGE.DIVE_TIME);
        const e = p * p * (3 - 2 * p);
        rig.setDronePos(g.diveCurve.getPointAt(e));
        rig.aimAt(sol.crack, 6);
        if (p >= 1 && !g.diveThrown) {
          g.diveThrown = true;
          engageFx.throwBug(sol.release, sol.crack, sol.wind, ENGAGE.DRIFT_M);
          log('OPS', 'TRACKING BUG RELEASED');
          hud.setBanner('BUG RELEASED', 'amber');
          sfx.bug();
        }
        if (g.diveThrown && !g.diveLanded && engageFx.bugLanded()) {
          g.diveLanded = true; g.bugDeployed = true;
          hud.setBanner('TRACKING BUG DEPLOYED — SIGNAL LOCKED', 'amber');
          log('ATR', 'TRACKING BUG ATTACHED — L ROAD WHEEL ARM · SIGNAL LOCKED');
          sfx.lock(); sfx.bug();
        }
        if (g.diveLanded && g.st >= ENGAGE.DIVE_TIME + ENGAGE.BUG_FLIGHT + ENGAGE.BUG_HOLD) {
          hud.setBanner(null);
          go('DEBRIEF');
        }
      },
    },
    DEBRIEF: {
      enter() {
        hud.fade(true, 1);
        setTimeout(() => {
          hud.setAlarm(false); hud.setBanner(null); hud.showReport(null); hud.clearPhotos(true); hud.setVisible(false);
          const mm = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
          hud.showDebrief([
            ['MISSION TIME', mm(g.time)], ['SCANS RUN', String(g.scans)], ['PHOTOS', String(g.photos)],
            ['CLOSEST RANGE', `${Math.round(g.closest)} M`],
            ['FINAL CLASS', `MBT ${fmt(g.mbtLocked ?? confMBT())}`],
            ['DEFECT CONF', fmt(g.defectConf ?? 0)],
            ['TRACKING BUG', g.bugDeployed ? 'DEPLOYED — L ROAD WHEEL ARM' : '—'],
            ['MONITOR EXTENSIONS', String(g.monitors)],
            ['ALERT RAISED', g.alertTime != null
              ? `${clockStr(g.clockStart + g.alertTime)} (+${mm(g.alertTime - (g.defectTime ?? g.alertTime))} AFTER DEFECT FOUND)` : '—'],
          ], restart);
          hud.fade(false, 0.6);
        }, 1000);
      },
      update(dt) { flyOrbit(dt); },
    },
  };

  // ---------- debug: nhảy thẳng vào một beat ----------
  const ORDER = ['TITLE', 'INGRESS', 'CONTACT', 'TURN', 'SCAN_3D', 'SCAN_IR', 'PHOTO', 'CLASSIFIED', 'REVIEW',
    'B7', 'B7_HOLD', 'B7_ALERT', 'ENGAGE_PLAN', 'ENGAGE_MOVE', 'ENGAGE_RELOCK', 'ENGAGE_WIND', 'ENGAGE_DIVE', 'DEBRIEF'];
  function warp(id) {
    const i = ORDER.indexOf(id);
    if (i < 0) throw new Error(`?beat=${id} không hợp lệ. Có: ${ORDER.join(', ')}`);
    if (id !== 'TITLE') { hud.hideTitle(); hud.setVisible(true); }
    const after = (k) => i > ORDER.indexOf(k);
    const at = (k) => i >= ORDER.indexOf(k);
    // x trên tuyến mở màn nơi range = DETECT_RANGE
    let xd = S0.x; while (xd < C.x && ingressPos(xd).distanceTo(C) > FLIGHT.DETECT_RANGE) xd += 2;
    g.x = id === 'CONTACT' ? xd : id === 'TURN' ? contactEndX : S0.x;
    rig.setDronePos(ingressPos(g.x));
    g.targetStyle = { label: 'OBJ-01 UNKNOWN', color: 'yellow' };
    const qo = q(FLIGHT.ORBIT_R);
    if (at('SCAN_3D')) { rig.setDronePos(orbitPoint(ENTRY_A)); initOrbit(); g.orbit.r = ORBIT_RH; }
    if (after('SCAN_3D')) g.s3d = qo;
    if (after('SCAN_IR')) g.sir = qo;
    if (after('SCAN_IR')) g.targetStyle = { label: 'PROBABLE MBT', color: 'yellow' };
    if (after('PHOTO')) {
      SHOTS.forEach((s) => { s.state = 'done'; }); g.template = true; g.hatchSeen = true; g.photos = SHOTS.length;
      g.shotOrder = [...SHOTS];
      SHOTS.forEach((s) => { if (s.defect) s.defectConf = defectConfAt(FLIGHT.ORBIT_R); });
    }
    if (at('REVIEW')) {
      // chụp bù 6 ảnh (main.js xử lý 1 ảnh / frame) từ vị trí orbit giả lập đúng góc phương vị của từng bộ phận
      g.snapQueue = SHOTS.map((s) => ({
        center: s.center.clone(), size: s.size, label: s.name, pos: orbitPoint(s.az * Math.PI / 180),
        marks: s.defect ? [crackMark()] : undefined,
      }));
    }
    if (after('REVIEW')) {
      const ds = SHOTS.findIndex((s) => s.defect);
      g.defectConf = SHOTS[ds].defectConf; g.defectTime = g.time; g.defectPhotoIdx = ds;
    }
    if (after('CLASSIFIED')) { g.mbtLocked = Math.min(0.99, confMBT()); g.targetStyle = { label: 'MBT', color: 'red' }; }
    // Nhảy vào giữa nhánh ENGAGE: áp sẵn vị trí xe đã rút + lời giải gió để state đích chạy được một mình.
    if (after('ENGAGE_MOVE')) { beginTankMove(); setTankProgress(1); }
    if (at('ENGAGE_WIND')) prepareSolution();
    if (at('CONTACT')) rig.aimAt(C, 50);
    rig.snap();
    log('SYS', `DEBUG WARP → ${id}`);
    go(id);
  }

  // ---------- input ----------
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'F1') { e.preventDefault(); g.hudHidden = !g.hudHidden; hud.setVisible(!g.hudHidden); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); setPaused(!g.paused); return; }
    if (g.paused) return;
    if (e.code === 'KeyV') { toggleView(); return; }
    if (e.code === 'KeyZ' && playable() && rig.view === 'FPV') { const z = rig.cycleZoom(); sfx.beep(600 + z * 60, 0.04, 'square', 0.04); return; }
    const key = e.code === 'Space' ? 'SPACE' : e.code === 'KeyX' ? 'X' : e.code === 'KeyA' ? 'A' : null;
    if (key) {
      e.preventDefault();
      if (g.prompt) {
        const b = g.prompt.spec.buttons.find((b) => b.key === key);
        if (b) { sfx.ui(); g.prompt.onChoice(b.id); }
      } else if (g.onAction) {
        const a = g.actions.find((a) => (a.key || 'SPACE') === key && !a.disabled);
        if (a) { sfx.ui(); g.onAction(a.id); }
      }
      return;
    }
    const canMode = playable() && !g.scanning && g.state !== 'PHOTO' && g.state !== 'REVIEW';
    if (canMode && e.code === 'Digit1') setMode('EO');
    if (canMode && e.code === 'Digit2') setMode('IR');
  });

  // ---------- test: ?autoplay=1 (CONTINUE → ALERT) | 2 (ALERT ngay) | 3 (START ENGAGE) ----------
  const auto = { b7: 0 };
  function autoplay() {
    if (g.st < 0.6) return;
    const mode = String(params.autoplay);
    if (g.state === 'TITLE') { hud.hideTitle(); go('INGRESS'); return; }
    if (g.prompt) {
      const id = mode === '3' ? 'engage' : mode === '2' ? 'alert' : auto.b7++ === 0 ? 'monitor' : 'alert';
      g.prompt.onChoice(id);
    }
  }

  // ---------- per-frame ----------
  const fwdFocus = new THREE.Vector3();
  function update(dt) {
    if (g.paused) return;
    if (params.autoplay) {
      autoplay();
      document.title = `TRACE ${window.__trace.join('>')} | t=${g.time.toFixed(1)} st=${g.st.toFixed(1)}`;
    }
    g.time += dt; g.st += dt;
    engageFx.update(dt, g.time); // khói / đạn chip / đường mô phỏng chạy ở mọi state
    states[g.state].update?.(dt);
    rig.update(dt, g.time);
    const r = range();
    if (g.state !== 'TITLE') g.closest = Math.min(g.closest, r);
    g.bat = Math.max(5, g.bat - dt * 0.012);
    // bóng đổ theo khu vực đang nhìn: trước mũi drone khi bay tới, quanh mục tiêu khi đã vòng lại
    if (world.setFocus) {
      if (['TITLE', 'INGRESS', 'CONTACT'].includes(g.state)) {
        const h = rig.vel.lengthSq() > 1 ? new THREE.Vector3(rig.vel.x, 0, rig.vel.z).normalize() : new THREE.Vector3(1, 0, 0);
        fwdFocus.copy(rig.pos).addScaledVector(h, 90);
        fwdFocus.y = world.heightAt(fwdFocus.x, fwdFocus.z); world.setFocus(fwdFocus);
      } else world.setFocus(C);
    }
    hud.setView(rig.view, playable(), toggleView);
    // bức xạ nhiệt chuyển động quanh khoang động cơ (mạnh dần khi tới gần)
    ir.setRadiation?.(enginePt, g.mode === 'IR' ? Math.min(1, Math.max(0.2, (420 - r) / 300)) : 0);

    // HUD
    const alt = rig.pos.y - world.heightAt(rig.pos.x, rig.pos.z);
    hud.setTelemetry({
      callsign: 'KESTREL-3', link: 4, alt: Math.round(alt), spd: Math.round(rig.vel.length()),
      hdg: Math.round(rig.heading()), clock: clockStr(), bat: Math.round(g.bat), grid: 'K74 4417 0855',
      mode: g.mode === 'IR' ? 'IR IRONBOW' : g.mode, zoom: rig.view === 'FPV' ? rig.zoom : '',
    });
    const sh = g.state === 'PHOTO' ? activeShot() : null;
    // khi đang chụp một bộ phận: chỉ hiện khung bộ phận (cyan), ẩn bbox cả xe để nhãn không đè nhau
    const showBox = g.targetStyle && !sh && !['TITLE', 'INGRESS', 'DEBRIEF'].includes(g.state);
    if (showBox) {
      const ts = g.targetStyle;
      const conf = ts.label === 'MBT' ? g.mbtLocked : confMBT();
      hud.setTarget(screenRect(tankBox), { label: ts.label, conf: fmt(conf), range: `${Math.round(r)}M`, color: ts.color, blink: !!ts.blink });
    } else hud.setTarget(null, {});
    hud.setPartBox(sh ? screenRect(sh.box) : null, sh ? `${sh.name}${sh.phase === 2 ? ' · CAPTURED' : ''}` : '');
    // viền đỏ thumbnail ảnh có lỗi (chờ ảnh tồn tại trong HUD — warp chụp bù trễ vài frame)
    if (g.defectPhotoIdx != null && !g.defectMarked && hud.photoCount() > g.defectPhotoIdx) {
      hud.markPhoto(g.defectPhotoIdx, 'defect'); g.defectMarked = true;
    }
    hud.setReticleInverted(false); // ironbow nền tối → reticle sáng
  }

  function postParams() {
    const qr = q(range());
    return {
      mode: g.mode === 'IR' ? 'IR' : 'EO',
      dim: g.mode === '3D' ? 0.2 : g.state === 'REVIEW' ? 0.35 : 0,
      blur: g.mode === 'IR' ? 6 * (1 - qr) / Math.max(1, rig.zoom / 2) : 0,
      // vạch quét radiometric chạy qua khung khi đang phân tích nhiệt
      sweep: g.scan && g.scan.kind === 'ir' && !g.scan.done ? g.scan.t / g.scan.dur : -1,
      time: g.time, zoom: rig.zoom,
    };
  }

  return {
    g, update, postParams,
    start() { params.beat ? warp(String(params.beat).toUpperCase()) : go('TITLE'); },
  };
}
