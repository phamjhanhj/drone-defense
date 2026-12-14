import * as THREE from 'three';
import { ATR, FLIGHT, TIMING, THERMAL, WORLD, ENGAGE, REVIEW, GAP, q } from '../config.js';
import { createEngage } from './engage.js';

/**
 * State machine: TITLE → INGRESS (climb) → TRACK_SPOT → TRACK_APPROACH → TRACK_FOLLOW → SCAN_3D → SCAN_IR
 * → CLOSE → PHOTO (4 parts, frozen stand) → CLASSIFIED → REVIEW → B7 / B7_HOLD / B7_ALERT
 * → ENGAGE_APPROACH → ENGAGE_SMOKE → ENGAGE_HEAT → ENGAGE_FRAME → ENGAGE_MARK → ENGAGE_DIVE → DEBRIEF.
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
    curve: null, carry: 0,          // carry: phần quãng đường dư chuyển sang state bay tiếp theo
    spdDisp: null,                  // SPD HUD đã lọc, tránh giật 1 frame ở ranh giới cung
    actions: [], prompt: null, onAction: null,
    targetStyle: null, snapReq: null,
    // M1.6 engagement
    tankMove: null, sol: null, bugDeployed: false, lost: false, smokeAcc: 0,
    planDone: false, relockSeen: false, diveThrown: false, diveLanded: false, bugLandedAt: null,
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
  const ingressPos = (x, agl = FLIGHT.INGRESS_ALT) => new THREE.Vector3(x, groundAhead(x, S0.z) + agl, S0.z);
  const spotX = WORLD.TARGET.x + FLIGHT.SPOT_DX;
  const spotEndX = WORLD.TARGET.x + FLIGHT.SPOT_END_DX;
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
    if (id !== 'TRACK_FOLLOW') g.carry = 0; // TRACK_FOLLOW nhận phần dư từ TRACK_APPROACH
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
  const HOLD_OFF = GAP.PTS[GAP.HOLD_I];
  const xzOff = (off) => ({ x: WORLD.TARGET.x + off.dx, z: WORLD.TARGET.z + off.dz });
  const posOff = (off, agl) => {
    const p = xzOff(off);
    return new THREE.Vector3(p.x, world.heightAt(p.x, p.z) + agl, p.z);
  };
  const holdPos = () => posOff(HOLD_OFF, FLIGHT.HOLD_ALT);
  const photoStand = () => posOff(FLIGHT.PHOTO_STAND, FLIGHT.PHOTO_ALT);
  const freezeStand = () => { rig.setDronePos(photoStand()); };
  const contactEndX = C.x + FLIGHT.CONTACT_PASS_DX;
  const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const weaveAgl = (i) => THREE.MathUtils.lerp(GAP.AGL0, FLIGHT.HOLD_ALT, i / (GAP.PTS.length - 1));
  // điểm trên vết xích dùng để ngắm từ trên cao (đủ xa để FPV không gập quá)
  const trackAim = () => posOff(GAP.PTS[1], 1.5);
  function buildTurn(p0, dest = posOff(GAP.PTS[0], GAP.AGL0)) {
    const mouth = dest;
    const mid = xzOff({ dx: (p0.x + mouth.x) / 2 - WORLD.TARGET.x, dz: (p0.z + mouth.z) / 2 - WORLD.TARGET.z });
    const p1 = new THREE.Vector3(mid.x - 8, world.heightAt(mid.x - 8, mid.z - 6) + THREE.MathUtils.lerp(FLIGHT.DISCOVERY_ALT, GAP.AGL0, 0.55), mid.z - 6);
    return new THREE.CatmullRomCurve3([p0, p1, mouth], false, 'centripetal');
  }
  function approachPoint() {
    const off = FLIGHT.PHOTO_STAND;
    const hr = Math.hypot(off.dx, off.dz) || 1;
    const s = ENGAGE.APPROACH_RH / hr;
    const x = C.x + off.dx * s, z = C.z + off.dz * s;
    return new THREE.Vector3(x, world.heightAt(x, z) + ENGAGE.APPROACH_ALT, z);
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
  // One stance: drone frozen on the east photo stand. Four frames drawn at once; shutters fire in this order.
  const hatchMark = () => {
    const b = partBox('hatch');
    const cs = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) cs.push(new THREE.Vector3(x, y, z));
    return { center: b.getCenter(new THREE.Vector3()), corners: cs };
  };
  const shotMarks = (s) => {
    if (!s.defect) return undefined;
    return [s.id === 'hatch' ? hatchMark() : crackMark()];
  };
  const SHOTS = [
    { id: 'tracks', name: 'TRACKS', parts: ['running_gear', 'crack'], side: 1, text: 'RUNNING GEAR, FRESH MUD', defect: true, dur: FLIGHT.SHOT_TIME_FIRST, caption: 'HAIRLINE CRACK — L ROAD WHEEL ARM', defectLog: 'HAIRLINE CRACK, L ROAD WHEEL ARM' },
    { id: 'hatch', name: 'HATCH', parts: ['hatch'], text: 'COMMANDER HATCH OPEN', defect: true, caption: 'OPEN HATCH — COMMANDER CUPOLA', defectLog: 'OPEN HATCH, COMMANDER CUPOLA' },
    { id: 'engine', name: 'ENGINE DECK', parts: ['engine_deck', 'exhaust'], text: 'GRILLE WARM, RECENTLY RUN' },
    { id: 'turret', name: 'TURRET', parts: ['turret'], text: "12 O'CLOCK, PARTIAL NET COVER" },
  ].map((s) => {
    const box = partBox(s.parts, s.side);
    const size = box.getSize(new THREE.Vector3());
    return { ...s, box, center: box.getCenter(new THREE.Vector3()), size: Math.max(s.id === 'hatch' ? 2.4 : 1.2, s.side ? Math.hypot(size.y, size.z) * 0.8 : size.length()) };
  });
  const defectList = () => 'DEFECTS: HAIRLINE CRACK, L ROAD WHEEL ARM · OPEN HATCH';
  function compRows() {
    return SHOTS.map((s) => ({ name: s.name, state: s.state || 'pending', text: s.text }));
  }
  function startPhotoPass() {
    for (const s of SHOTS) Object.assign(s, { state: 'pending', phase: 0, t: 0 });
    g.shotOrder = SHOTS;
    g.shotIdx = 0;
    hud.showComponents(compRows());
  }
  function tickPhotos(dt) {
    const s = g.shotOrder[g.shotIdx]; if (!s) return true;
    if (s.phase === 0) {
      s.phase = 2; s.t = 0; s.state = 'analyzing'; g.photos++;
      if (s.defect) s.defectConf = defectConfAt(range());
      g.snapReq = { center: s.center.clone(), size: s.size, label: s.name, marks: shotMarks(s) };
      hud.flash(); sfx.shutter();
      hud.showComponents(compRows());
    } else if (s.phase === 2) {
      s.t += dt;
      if (s.t >= (s.dur ?? FLIGHT.SHOT_TIME)) {
        s.phase = 3; s.state = 'done';
        hud.showComponents(compRows());
        log('EO', `IMG ${String(g.photos).padStart(2, '0')} ${s.name} — ${s.text}`);
        sfx.beep(990, 0.05, 'sine', 0.04);
        if (s.id === 'hatch') g.hatchSeen = true;
        if (!g.template && s.id === 'turret') {
          g.template = true;
          log('ATR', `TEMPLATE MATCH TURRET — MBT CONF ${fmt(confMBT())}`);
        }
        g.shotIdx++;
        if (!g.shotOrder[g.shotIdx]) return true;
      }
    }
    return false;
  }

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
      // bay nhanh, thấp trên tán rừng rồi leo dần để nhìn xuống mặt đất
      enter() {
        g.x = g.x ?? S0.x;
        rig.setDronePos(ingressPos(g.x)); rig.aimForward(4); rig.setShake(1.8);
        hud.setVisible(true); hud.flash();
        sfx.setRotor(1); sfx.setWind(0.9);
        sfx.beep(1320, 0.1, 'sine', 0.06); sfx.beep(1760, 0.12, 'sine', 0.06, 0.12);
        log('SYS', 'LINK OK — KESTREL-3');
        log('NAV', `LOW-LEVEL TRANSIT ${FLIGHT.INGRESS_SPEED} M/S · AGL ${FLIGHT.INGRESS_ALT}M`);
        log('NAV', 'CLIMBING — HIGH-ALT TRACK SURVEY');
        log('ATR', 'SCAN ACTIVE — FOREST CANOPY');
        clearActions();
      },
      update(dt) {
        const p = ease((g.x - S0.x) / Math.max(1, spotX - S0.x));
        g.x += FLIGHT.INGRESS_SPEED * dt;
        rig.setDronePos(ingressPos(g.x, THREE.MathUtils.lerp(FLIGHT.INGRESS_ALT, FLIGHT.DISCOVERY_ALT, p)));
        if (g.x >= spotX) go('TRACK_SPOT');
      },
    },
    TRACK_SPOT: {
      // nhìn xuống, thấy hai vệt bánh xích cắt qua tán rừng; hãm tốc trên rail ngắn
      enter() {
        sfx.anomaly();
        const p0 = rig.pos.clone();
        const p2 = ingressPos(spotEndX, FLIGHT.DISCOVERY_ALT);
        const mid = p0.clone().lerp(p2, 0.5); mid.y += 6;
        g.spotCurve = new THREE.CatmullRomCurve3([p0, mid, p2], false, 'centripetal');
        g.spotLen = g.spotCurve.getLength(); g.spotS = 0;
        g.trackAim = trackAim();
        rig.aimAt(g.trackAim, 4);
        hud.setBanner('TRACK MARKS IDENTIFIED', 'amber');
        log('EO', 'TWO FRESH RUTS — VEHICLE TRAIL');
        log('NAV', `FOLLOWING TRACK · AGL ${FLIGHT.DISCOVERY_ALT}M`);
        g.targetStyle = { label: 'TRACK MARKS', color: 'yellow' };
        sfx.sweep(300, 900, 2, 0.03);
      },
      update(dt) {
        const p = THREE.MathUtils.clamp(g.spotS / Math.max(1e-3, g.spotLen), 0, 1);
        const v = THREE.MathUtils.lerp(FLIGHT.INGRESS_SPEED, FLIGHT.INSPECT_SPEED, ease(p));
        g.spotS = Math.min(g.spotLen, g.spotS + v * dt);
        rig.setDronePos(g.spotCurve.getPointAt(p));
        rig.aimAt(g.trackAim, 4);
        if (g.spotS >= g.spotLen) go('TRACK_APPROACH');
      },
    },
    TRACK_APPROACH: {
      // bẻ lái từ trên cao xuống miệng vết xích, giữ 20 m/s
      enter() {
        hud.setBanner(null);
        g.curve = buildTurn(rig.pos.clone());
        g.turnLen = g.curve.getLength(); g.turnS = 0;
        rig.aimForward(5);
        const mouth = xzOff(GAP.PTS[0]);
        log('NAV', `TRACK ENTRY LOCATED — OFFSET ${Math.round(Math.hypot(mouth.x - C.x, mouth.z - C.z))}M`);
        sfx.sweep(300, 180, 1.2, 0.03);
      },
      update(dt) {
        const step = FLIGHT.INSPECT_SPEED * dt + g.carry;
        g.carry = 0;
        if (g.turnS + step >= g.turnLen) {
          g.carry = g.turnS + step - g.turnLen; // đem phần dư sang TRACK_FOLLOW
          g.turnS = g.turnLen;
          rig.setDronePos(g.curve.getPointAt(1));
          rig.setShake(1);
          go('TRACK_FOLLOW');
        } else {
          g.turnS += step;
          rig.setDronePos(g.curve.getPointAt(g.turnS / Math.max(1e-3, g.turnLen)));
        }
      },
    },
    TRACK_FOLLOW: {
      enter() {
        const pts = GAP.PTS.map((p, i) => posOff(p, weaveAgl(i)));
        g.weaveA = new THREE.CatmullRomCurve3(pts.slice(0, GAP.SIGHT_I + 1), false, 'centripetal');
        g.weaveB = new THREE.CatmullRomCurve3(pts.slice(GAP.SIGHT_I), false, 'centripetal');
        g.weaveLenA = g.weaveA.getLength(); g.weaveLenB = g.weaveB.getLength();
        g.weaveS = 0; g.sightLogged = false;
        rig.aimForward(4);
      },
      update(dt) {
        // Một quãng đường A+B liên tục (m): tốc độ không phụ thuộc thời lượng cố định hay số waypoint.
        const total = g.weaveLenA + g.weaveLenB;
        const remain = total - g.weaveS;
        // hãm đều về 0 trên GAP.STOP_DIST cuối: v = v0·sqrt(remain/STOP_DIST)
        const step = (remain <= GAP.STOP_DIST
          ? FLIGHT.INSPECT_SPEED * Math.sqrt(remain / GAP.STOP_DIST)
          : FLIGHT.INSPECT_SPEED) * dt + g.carry;
        g.carry = 0;
        g.weaveS = (remain <= 0.2 || g.weaveS + step >= total) ? total : g.weaveS + step;
        if (g.weaveS < g.weaveLenA) {
          rig.setDronePos(g.weaveA.getPointAt(g.weaveS / Math.max(1e-3, g.weaveLenA)));
          if (g.weaveS / g.weaveLenA > GAP.SIGHT_F && !rig.aiming) rig.aimAt(C, 1.6);
        } else {
          rig.setDronePos(g.weaveB.getPointAt(THREE.MathUtils.clamp((g.weaveS - g.weaveLenA) / Math.max(1e-3, g.weaveLenB), 0, 1)));
          if (!rig.aiming) rig.aimAt(C, 2.5);
        }
        if (!g.sightLogged && g.weaveS >= g.weaveLenA) {
          g.sightLogged = true;
          sfx.anomaly();
          log('ATR', `ANOMALY OBJ-01 RNG ${Math.round(range())}M — TURRET-LIKE SHAPE UNDER CANOPY`);
          g.targetStyle = { label: 'OBJ-01 UNKNOWN', color: 'yellow', blink: true };
          log('ATR', 'VEHICLE IN SIGHT');
        }
        if (g.weaveS >= total) {
          log('ATR', `FULL PROFILE — HOLDING ${Math.round(range())}M`);
          rig.aimAt(C, 3);
          go('SCAN_3D');
        }
      },
    },
    SCAN_3D: {
      enter() {
        g.targetStyle.blink = false;
        rig.setDronePos(holdPos());
        rig.aimAt(C, 3);
        rig.setZoomLevel(1);
        runScan((qv) => {
          g.s3d = qv; g.targetStyle = { label: 'TRACKED VEH', color: 'yellow' };
          log('3D', `RECON COMPLETE PTS ${((scan3d.stats?.points || 2100) / 1000).toFixed(1)}K SHAPE: TRACKED VEH CONF ${fmt(confMBT())}`);
          go('SCAN_IR');
        });
      },
      update(dt) { rig.setDronePos(holdPos()); tickScan(); },
    },
    SCAN_IR: {
      enter() {
        scan3d.clear(); g.mode = 'EO'; setMode('IR');
        rig.setDronePos(holdPos());
        sfx.sweep(400, 1400, TIMING.IR_ANALYSIS, 0.03);
        timedAnalysis('THERMAL', TIMING.IR_ANALYSIS, (qv) => {
          g.sir = qv; g.targetStyle = { label: 'PROBABLE MBT', color: 'yellow' };
          log('IR', `ENGINE DECK ${Math.round(tApp(THERMAL.TANK.engine_deck, range()))}°C — PROBABLE MBT CONF ${fmt(confMBT())}`);
          go('CLOSE');
        });
      },
      update(dt) { rig.setDronePos(holdPos()); tickAnalysis(dt); },
    },
    CLOSE: {
      enter() {
        setMode('EO');
        g.closeT = 0;
        freezeStand();
        rig.aimAt(C, 3);
      },
      update(dt) {
        g.closeT += dt;
        freezeStand();
        rig.aimAt(C, 3);
        if (g.closeT >= FLIGHT.CLOSE_TIME) go('PHOTO');
      },
    },
    PHOTO: {
      enter() {
        setMode('EO');
        freezeStand();
        rig.setZoomLevel(1);
        rig.aimAt(C, 3);
        console.log('[PHOTO] enter', rig.pos.x.toFixed(2), rig.pos.z.toFixed(2));
        g.photoXZ0 = { x: rig.pos.x, z: rig.pos.z };
        hud.setBanner('FINDING WEAK SPOT', 'amber');
        log('EO', 'COMPONENT PHOTO PASS — 4 FRAMES');
        startPhotoPass();
      },
      update(dt) {
        freezeStand();
        rig.aimAt(C, 3);
        const done = tickPhotos(dt);
        if (done && g.st >= 2.7) {
          console.log('[PHOTO] end', rig.pos.x.toFixed(2), rig.pos.z.toFixed(2));
          rig.aimAt(C, 3); go('CLASSIFIED');
        }
      },
    },
    CLASSIFIED: {
      enter() {
        freezeStand();
        hud.setPartBoxes(null);
        const qPhoto = q(range());
        g.s3d = qPhoto; g.sir = qPhoto;
        g.mbtLocked = Math.min(0.99, confMBT());
        hud.setBanner(`CLASSIFIED: MAIN BATTLE TANK — CONF ${fmt(g.mbtLocked)}`, 'amber');
        g.targetStyle = { label: 'MBT', color: 'red' };
        log('ATR', `CLASSIFIED MBT CONF ${fmt(g.mbtLocked)}`); sfx.lock();
      },
      update(dt) {
        freezeStand();
        const qPhoto = q(range());
        g.s3d = qPhoto; g.sir = qPhoto;
        if (g.st >= TIMING.CLASSIFIED_HOLD) { hud.setBanner(null); go('REVIEW'); }
      },
    },
    // duyệt lại 4 ảnh đã chụp theo thứ tự; TRACKS + HATCH are defects. Panel vẽ hoàn toàn theo state mỗi frame.
    REVIEW: {
      enter() {
        freezeStand();
        hud.showComponents(null); hud.setPartBox(null, ''); hud.setPartBoxes(null);
        g.rv = { i: 0, t: 0, ready: false, detected: false };
        g.defectIdxs = [];
        hud.setBanner('FINDING WEAK SPOT', 'amber');
        log('ATR', 'IMAGE REVIEW — STRUCTURAL SCAN OF 4 FRAMES');
      },
      update(dt) {
        freezeStand();
        const rv = g.rv;
        if (!rv.ready) { if (hud.photoCount() < SHOTS.length) return; rv.ready = true; }
        const items = g.shotOrder;
        const s = items[rv.i];
        rv.t += dt;
        const scanDur = s.defect ? REVIEW.SCAN_DEFECT : REVIEW.SCAN;
        const st = { idx: rv.i, total: items.length, photo: rv.i, scanP: Math.min(1, rv.t / scanDur), result: null, zoomP: 0, traceP: 0, label: s.name, caption: s.caption, conf: s.defectConf, time: g.time };
        let dur;
        if (s.defect) {
          dur = scanDur + REVIEW.ZOOM + REVIEW.TRACE + REVIEW.HOLD;
          if (rv.t >= scanDur) {
            if (!rv.detected) {
              rv.detected = true;
              if (g.defectPhotoIdx == null) { g.defectConf = s.defectConf; g.defectTime = g.time; g.defectPhotoIdx = rv.i; }
              if (!g.defectIdxs.includes(rv.i)) g.defectIdxs.push(rv.i);
              hud.setBanner('STRUCTURAL ANOMALY DETECTED', 'red'); sfx.defect();
              log('ATR', `IMG ${String(rv.i + 1).padStart(2, '0')} ${s.name} — STRUCTURAL ANOMALY: ${s.defectLog} · CONF ${fmt(s.defectConf)}`);
            }
            st.result = 'defect'; st.zoomP = Math.min(1, (rv.t - scanDur) / REVIEW.ZOOM);
            st.traceP = Math.min(1, Math.max(0, (rv.t - scanDur - REVIEW.ZOOM * 0.5) / REVIEW.TRACE));
          }
        } else {
          dur = scanDur + REVIEW.STAMP;
          if (rv.t >= scanDur) st.result = 'clear';
        }
        hud.showReview(st);
        if (rv.t >= dur) {
          rv.i++; rv.t = 0; rv.detected = false;
          if (rv.i >= items.length) { hud.showReview(null); hud.setBanner(null); go('B7'); }
          else if (!items[rv.i].defect) hud.setBanner('FINDING WEAK SPOT', 'amber');
        }
      },
    },
    B7: {
      enter() {
        freezeStand();
        g.remind = 0;
        prompt({
          title: 'STRUCTURAL DEFECT FOUND — ENGAGE?',
          detail: `MBT ${fmt(g.mbtLocked)} · ${defectList()}`,
          buttons: [{ id: 'engage', label: '[ START ENGAGE ]', primary: true, blink: true, key: 'SPACE' },
            { id: 'monitor', label: '[ CONTINUE MONITORING ]', key: 'X' }],
          countdown: null, dim: false,
        }, (id) => {
          prompt(null);
          if (id === 'engage') go('ENGAGE_APPROACH');
          else if (id === 'alert') go('B7_ALERT');
          else { g.monitors++; go('B7_HOLD'); }
        });
      },
      update(dt) {
        freezeStand();
        g.remind += dt; if (g.remind >= TIMING.B7_REMIND) { g.remind = 0; sfx.remind(); }
      },
    },
    B7_HOLD: {
      enter() { freezeStand(); log('OPR', 'CONTINUE MONITORING'); },
      update(dt) { freezeStand(); if (g.st >= TIMING.B7_HOLD_TIME) go('B7'); },
    },
    B7_ALERT: {
      enter() {
        freezeStand();
        g.alertTime = g.time;
        hud.setAlarm(true); hud.setBanner('ALERT RAISED', 'red');
        log('OPR', 'ALERT RAISED BY WARDEN');
        sfx.alarm(true); setTimeout(() => sfx.alarm(false), 3000);
        sfx.sweep(1800, 400, 0.6, 0.04);
        const t = clockStr();
        hud.showReport([
          ['TIME', t], ['GRID', 'K74 4417 0855'],
          ['TYPE', `MAIN BATTLE TANK (CONF ${fmt(g.mbtLocked)})`],
          ['DEFECT', `HAIRLINE CRACK, L ROAD WHEEL ARM · OPEN HATCH (CONF ${fmt(g.defectConf ?? 0)})`],
          ['ACTIVITY', 'STATIONARY, CONCEALED UNDER CANOPY'],
          ['COMPONENTS', 'HATCH OPEN · ENGINE WARM'],
          ['SOURCE', `KESTREL-3 EO/3D/IR · ${g.photos} PHOTOS`],
          ['ALERT', `RAISED BY WARDEN ${t}`],
        ]);
      },
      update(dt) { freezeStand(); if (g.st >= TIMING.B7_ALERT_TIME) go('DEBRIEF'); },
    },
    // ---------- ENGAGE: close in, smoke (tank holds), thermal, frame, mark, throw bug ----------
    ENGAGE_APPROACH: {
      enter() {
        hud.showResult(null); hud.setProgress(null);
        engageFx.clearPlan(); engageFx.clearDrop();
        const p0 = rig.pos.clone();
        const to = approachPoint();
        const mid = p0.clone().lerp(to, 0.5);
        g.curve = new THREE.CatmullRomCurve3([p0, mid, to], false, 'centripetal');
        g.apT = 0;
        hud.setBanner('CLOSING ON TARGET', 'amber');
        log('OPS', 'ENGAGE — CLOSING ON TARGET');
        rig.aimAt(C, 3);
      },
      update(dt) {
        g.apT += dt;
        const p = Math.min(1, g.apT / ENGAGE.APPROACH_TIME);
        rig.setDronePos(g.curve.getPointAt(ease(p)));
        rig.aimAt(C, 3);
        if (p >= 1) go('ENGAGE_SMOKE');
      },
    },
    ENGAGE_SMOKE: {
      enter() {
        g.smokeAcc = 0;
        hud.setProgress(null); hud.showResult(null);
        const at = T.root.position.clone(); at.y += 1.2;
        engageFx.spawnSmoke(at, windVec(), 64);
        hud.setBanner('SMOKE DISCHARGE — TARGET HOLDS', 'amber');
        log('OPS', 'TANK HOLDING — SMOKE DISCHARGE');
        sfx.smoke();
        rig.aimAt(C, 2.5);
      },
      update(dt) {
        g.smokeAcc += dt;
        while (g.smokeAcc >= 0.4) {
          g.smokeAcc -= 0.4;
          const at = T.root.position.clone(); at.y += 1.0;
          engageFx.spawnSmoke(at, windVec(), 2);
        }
        rig.aimAt(C, 2.0);
        if (g.st >= ENGAGE.SMOKE_TIME) go('ENGAGE_HEAT');
      },
    },
    ENGAGE_HEAT: {
      enter() {
        setMode('IR');
        engageFx.setSmokeVeil(0.06);
        hud.setBanner('THERMAL — ENGINE DECK', 'amber');
        log('IR', `ENGINE DECK ${Math.round(tApp(THERMAL.TANK.engine_deck, range()))}°C`);
        sfx.sweep(400, 1400, ENGAGE.HEAT_TIME, 0.03);
        timedAnalysis('ENGINE HEAT', ENGAGE.HEAT_TIME, () => go('ENGAGE_FRAME'));
      },
      update(dt) { tickAnalysis(dt); rig.aimAt(C, 2); },
    },
    ENGAGE_FRAME: {
      enter() {
        hud.setProgress(null);
        engageFx.setSmokeVeil(1);
        const qv = q(range());
        scan3d.start(qv, ENGAGE.FRAME_TIME, { overlay: true });
        g.mode = '3D'; ir.setEnabled(false);
        hud.setBanner('RECONSTRUCTED FRAME', 'amber');
        log('3D', 'THERMAL LOCK — RECONSTRUCTED VEHICLE FRAME');
        sfx.sweep(200, 900, ENGAGE.FRAME_TIME, 0.03);
      },
      update(dt) {
        rig.aimAt(C, 2);
        if (g.st >= ENGAGE.FRAME_TIME) {
          g.mode = 'EO'; ir.setEnabled(false);
          go('ENGAGE_MARK');
        }
      },
    },
    ENGAGE_MARK: {
      enter() {
        setMode('EO');
        scan3d.clear(); // bỏ khung dựng lại trước khi thả bọ — để EO thuần nhìn rõ điểm yếu
        log('3D', 'FRAME CLEARED — EO');
        hud.setBanner('WEAK POINT — L ROAD WHEEL ARM', 'amber');
        rig.aimAt(crackWorld(), 3);
        log('ATR', 'WEAK POINT — L ROAD WHEEL ARM');
      },
      update(dt) {
        rig.aimAt(crackWorld(), 3);
        if (g.st >= ENGAGE.MARK_TIME) go('ENGAGE_DIVE');
      },
    },
    ENGAGE_DIVE: {
      enter() {
        hud.showResult(null);
        const sol = prepareSolution();
        const p0 = rig.pos.clone();
        const to = sol.release.clone();
        const mid = p0.clone().lerp(to, 0.5); mid.y += 1.5;
        g.diveCurve = new THREE.CatmullRomCurve3([p0, mid, to], false, 'centripetal');
        g.diveThrown = false; g.diveLanded = false; g.diveArrived = false; g.bugLandedAt = null;
        log('NAV', 'RELEASE WINDOW OPEN');
        sfx.sweep(1200, 260, 1.0, 0.03);
        rig.aimAt(sol.crack, 6);
      },
      update(dt) {
        const sol = g.sol;
        if (!g.diveArrived) {
          const p = Math.min(1, g.st / ENGAGE.DIVE_TIME);
          rig.setDronePos(g.diveCurve.getPointAt(ease(p)));
          rig.aimAt(sol.crack, 6);
          if (p >= 1) g.diveArrived = true;
          return;
        }
        rig.aimAt(sol.crack, 6);
        if (!g.diveThrown && g.st >= ENGAGE.DIVE_TIME + ENGAGE.DIVE_HOLD) {
          g.diveThrown = true;
          engageFx.throwBug(sol.release, sol.crack, sol.wind, ENGAGE.DRIFT_M);
          log('OPS', 'TRACKING BUG RELEASED');
          hud.setBanner('BUG RELEASED', 'amber');
          sfx.bug();
        }
        if (g.diveThrown && !g.diveLanded && engageFx.bugLanded()) {
          g.diveLanded = true; g.bugDeployed = true; g.bugLandedAt = g.time;
          hud.setBanner('TRACKING BUG DEPLOYED — SIGNAL LOCKED', 'amber');
          log('ATR', 'TRACKING BUG ATTACHED — L ROAD WHEEL ARM · SIGNAL LOCKED');
          sfx.lock(); sfx.bug();
        }
        if (g.bugLandedAt != null && g.time - g.bugLandedAt >= ENGAGE.BUG_HOLD) {
          hud.setBanner(null);
          go('DEBRIEF');
        }
      },
    },
    DEBRIEF: {
      enter() {
        scan3d.clear();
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
      update() { /* keep dive position; do not pull back to the photo stand */ },
    },
  };

  // ---------- debug: nhảy thẳng vào một beat ----------
  const ORDER = ['TITLE', 'INGRESS', 'TRACK_SPOT', 'TRACK_APPROACH', 'TRACK_FOLLOW', 'SCAN_3D', 'SCAN_IR', 'CLOSE', 'PHOTO', 'CLASSIFIED', 'REVIEW',
    'B7', 'B7_HOLD', 'B7_ALERT', 'ENGAGE_APPROACH', 'ENGAGE_SMOKE', 'ENGAGE_HEAT', 'ENGAGE_FRAME', 'ENGAGE_MARK', 'ENGAGE_DIVE', 'DEBRIEF'];
  const WARP_ALIAS = {
    CONTACT: 'TRACK_SPOT', TURN: 'TRACK_APPROACH', WEAVE: 'TRACK_FOLLOW',
    ENGAGE_PLAN: 'ENGAGE_APPROACH', ENGAGE_MOVE: 'ENGAGE_SMOKE',
    ENGAGE_RELOCK: 'ENGAGE_HEAT', ENGAGE_WIND: 'ENGAGE_MARK',
  };
  function warp(id) {
    id = WARP_ALIAS[id] || id;
    const i = ORDER.indexOf(id);
    if (i < 0) throw new Error(`?beat=${id} is not valid. Available: ${ORDER.join(', ')}`);
    if (id !== 'TITLE') { hud.hideTitle(); hud.setVisible(true); }
    const after = (k) => i > ORDER.indexOf(k);
    const at = (k) => i >= ORDER.indexOf(k);
    g.x = id === 'TRACK_SPOT' ? spotX : (id === 'TRACK_APPROACH' || id === 'TRACK_FOLLOW') ? contactEndX : S0.x;
    rig.setDronePos(ingressPos(g.x, at('TRACK_SPOT') ? FLIGHT.DISCOVERY_ALT : FLIGHT.INGRESS_ALT));
    g.targetStyle = { label: 'OBJ-01 UNKNOWN', color: 'yellow' };
    if (id === 'TRACK_SPOT' || id === 'TRACK_APPROACH') g.targetStyle = { label: 'TRACK MARKS', color: 'yellow' };
    const qHold = q(holdPos().distanceTo(C)), qPhoto = q(photoStand().distanceTo(C));
    if (id === 'TRACK_FOLLOW') rig.setDronePos(posOff(GAP.PTS[0], GAP.AGL0));
    if (at('SCAN_3D') && !at('PHOTO')) {
      rig.setDronePos(holdPos());
      rig.setZoomLevel(1);
    }
    if (at('PHOTO')) { freezeStand(); rig.setZoomLevel(1); }
    if (after('SCAN_3D')) g.s3d = at('CLASSIFIED') ? qPhoto : qHold;
    if (after('SCAN_IR')) g.sir = at('CLASSIFIED') ? qPhoto : qHold;
    if (after('SCAN_IR')) g.targetStyle = { label: 'PROBABLE MBT', color: 'yellow' };
    if (after('PHOTO')) {
      SHOTS.forEach((s) => { s.state = 'done'; }); g.template = true; g.hatchSeen = true; g.photos = SHOTS.length;
      g.shotOrder = SHOTS;
      SHOTS.forEach((s) => { if (s.defect) s.defectConf = defectConfAt(photoStand().distanceTo(C)); });
    }
    if (at('REVIEW')) {
      // chụp bù 4 ảnh (main.js xử lý 1 ảnh / frame) from the frozen photo stand
      g.snapQueue = SHOTS.map((s) => ({
        center: s.center.clone(), size: s.size, label: s.name,
        marks: shotMarks(s),
      }));
    }
    if (after('REVIEW')) {
      g.defectIdxs = SHOTS.map((s, i) => s.defect ? i : -1).filter((i) => i >= 0);
      g.defectPhotoIdx = g.defectIdxs[0];
      g.defectConf = SHOTS[g.defectPhotoIdx].defectConf; g.defectTime = g.time;
    }
    if (after('CLASSIFIED')) { g.s3d = qPhoto; g.sir = qPhoto; g.mbtLocked = Math.min(0.99, confMBT()); g.targetStyle = { label: 'MBT', color: 'red' }; }
    if (at('ENGAGE_SMOKE')) {
      const to = approachPoint();
      rig.setDronePos(to);
    }
    if (at('ENGAGE_MARK')) scan3d.clear();
    if (at('ENGAGE_DIVE')) prepareSolution();
    if (id === 'TRACK_SPOT') rig.aimAt(trackAim(), 50);
    if (at('TRACK_FOLLOW')) rig.aimAt(C, 50);
    // warp: tránh SPD của cú teleport; các beat bay có tốc độ khởi đầu xác định
    g.spdDisp = id === 'TRACK_SPOT' ? FLIGHT.INGRESS_SPEED
      : (id === 'TRACK_APPROACH' || id === 'TRACK_FOLLOW') ? FLIGHT.INSPECT_SPEED : null;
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
      if (['TITLE', 'INGRESS', 'TRACK_SPOT', 'TRACK_APPROACH'].includes(g.state)) {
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
    const spdRaw = rig.vel.length();
    g.spdDisp = g.spdDisp == null ? spdRaw : g.spdDisp + (spdRaw - g.spdDisp) * (1 - Math.exp(-dt * 4));
    hud.setTelemetry({
      callsign: 'KESTREL-3', link: 4, alt: Math.round(alt), spd: Math.round(g.spdDisp),
      hdg: Math.round(rig.heading()), clock: clockStr(), bat: Math.round(g.bat), grid: 'K74 4417 0855',
      mode: g.mode === 'IR' ? 'IR IRONBOW' : g.mode, zoom: rig.view === 'FPV' ? rig.zoom : '',
    });
    const photoFrames = g.state === 'PHOTO' && g.shotOrder;
    const sh = g.state === 'ENGAGE_MARK' ? { box: partBox(['running_gear', 'crack'], 1), name: 'L ROAD WHEEL ARM', phase: 1 } : null;
    // PHOTO: 4 live frames, hide the vehicle bbox so labels do not stack on it
    const showBox = g.targetStyle && !photoFrames && !sh && g.targetStyle.label !== 'TRACK MARKS'
      && !['TITLE', 'INGRESS', 'DEBRIEF'].includes(g.state);
    if (showBox) {
      const ts = g.targetStyle;
      const conf = ts.label === 'MBT' ? g.mbtLocked : confMBT();
      hud.setTarget(screenRect(tankBox), { label: ts.label, conf: fmt(conf), range: `${Math.round(r)}M`, color: ts.color, blink: !!ts.blink });
    } else hud.setTarget(null, {});
    if (photoFrames) {
      hud.setPartBoxes(SHOTS.map((s) => ({ rect: screenRect(s.box), label: s.name })));
      hud.setPartBox(null, '');
    } else {
      hud.setPartBoxes(null);
      hud.setPartBox(sh ? screenRect(sh.box) : null, sh ? `${sh.name}${sh.phase === 2 ? ' · CAPTURED' : ''}` : '');
    }
    // viền đỏ thumbnail mọi ảnh defect (chờ ảnh tồn tại trong HUD — warp chụp bù trễ vài frame)
    if (g.defectIdxs && g.defectIdxs.length) {
      for (const i of g.defectIdxs) if (hud.photoCount() > i) hud.markPhoto(i, 'defect');
    } else if (g.defectPhotoIdx != null && !g.defectMarked && hud.photoCount() > g.defectPhotoIdx) {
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
