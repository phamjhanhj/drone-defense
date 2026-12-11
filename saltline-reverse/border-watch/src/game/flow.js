import * as THREE from 'three';
import { ATR, FLIGHT, TIMING, THERMAL, WORLD, q } from '../config.js';

/**
 * State machine B0…DEBRIEF (GDD §6, sửa theo Q16–Q18).
 * Mọi chuỗi hiển thị: tiếng Anh. Không thoại/phụ đề.
 */
export function createFlow({ world, rig, hud, sfx, sensors, params }) {
  // M1.3: bỏ LIDAR và x-ray khỏi game (chỉ còn 3D từ xa + nhiệt)
  const { scan3d, ir } = sensors;
  const T = world.target;
  const C = T.center.clone();
  const tankBox = new THREE.Box3().setFromObject(T.root);
  const PATROL_Z = FLIGHT.PATROL_Z; // tuyến bay ngang qua tiền tuyến phe nhà (world/frontline.js)

  const g = {
    state: null, st: 0, time: 0, clockStart: TIMING.CLOCK_START,
    mode: 'EO', scanning: false, paused: false,
    bat: 84,
    s3d: 0, sld: 0, sir: 0, template: false, mbtLocked: null, crew: null,
    approachBy: null, holds: 0, monitors: 0, scans: 0, closest: Infinity,
    crewTime: null, alertTime: null,
    orbit: null, curve: null,
    actions: [], prompt: null, onAction: null,
    targetStyle: null,
  };

  // ---------- helpers ----------
  const range = () => rig.pos.distanceTo(C);
  const clockStr = (s = g.clockStart + g.time) => {
    s = Math.floor(s) % 86400;
    const p = (n) => String(n).padStart(2, '0');
    return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  };
  const patrolPos = (x) => new THREE.Vector3(x, Math.max(world.heightAt(x, PATROL_Z), 20) + FLIGHT.PATROL_ALT, PATROL_Z);
  const detectX = (() => { // x đầu tiên trên tuyến tuần tra có slant range ≤ DETECT_RANGE
    for (let x = -790; x < WORLD.TARGET.x; x += 2) if (patrolPos(x).distanceTo(C) <= FLIGHT.DETECT_RANGE) return x;
    return WORLD.TARGET.x - 600;
  })();
  // B0 kéo dài B0_TIME giây; intro chase bắt đầu sớm hơn INTRO_TIME giây (vẫn trong terrain ±800)
  const PATROL_X0 = Math.max(-760 + FLIGHT.PATROL_SPEED * FLIGHT.INTRO_TIME, detectX - FLIGHT.PATROL_SPEED * FLIGHT.B0_TIME);
  const INTRO_X0 = PATROL_X0 - FLIGHT.PATROL_SPEED * FLIGHT.INTRO_TIME;
  const confMBT = () => {
    if (g.mbtLocked != null) return g.mbtLocked;
    return ATR.BASE + ATR.W3D * g.s3d + ATR.WLD * g.sld + ATR.WIR * g.sir + (g.template ? ATR.TEMPLATE_BONUS : 0);
  };
  const confEst = () => Math.max(confMBT(), ATR.BASE + ATR.EST_FACTOR * (ATR.W3D + ATR.WLD + ATR.WIR) * q(range()));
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
    if (params.view === 'fpv' && !g.fpvApplied && playable()) { g.fpvApplied = true; rig.setView('FPV'); }
    (window.__trace ||= []).push(id);
    if (params.autoplay) document.title = `TRACE ${window.__trace.join('>')}`;
    s.enter && s.enter();
  }

  const playable = () => !['TITLE', 'INTRO', 'DEBRIEF'].includes(g.state);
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
  // R là slant range mong muốn tới tâm mục tiêu (GDD dùng khoảng cách nghiêng) → đổi ra bán kính ngang.
  const horiz = (R, alt) => Math.sqrt(Math.max(1, R * R - alt * alt));
  function initOrbit(R, alt, degPerS) {
    const dx = rig.pos.x - C.x, dz = rig.pos.z - C.z;
    g.orbit = { a: Math.atan2(dz, dx), r: Math.hypot(dx, dz), R: horiz(R, alt), y: rig.pos.y, alt, w: degPerS * Math.PI / 180 };
  }
  function flyOrbit(dt) {
    const o = g.orbit; if (!o) return;
    o.a += o.w * dt;
    o.r += (o.R - o.r) * (1 - Math.exp(-dt * 0.4));
    const x = C.x + Math.cos(o.a) * o.r, z = C.z + Math.sin(o.a) * o.r;
    const yT = world.heightAt(x, z) + o.alt;
    o.y += (Math.max(yT, C.y + o.alt) - o.y) * (1 - Math.exp(-dt * 0.5));
    rig.setDronePos(new THREE.Vector3(x, o.y, z));
  }
  function nearRearPoint() { // vị trí cuối B4: phía sau-bên xe (mũi xe hướng +Z)
    const ang = Math.atan2(-0.8, -0.6), r = horiz(FLIGHT.NEAR_ORBIT_R, FLIGHT.NEAR_ALT);
    const x = C.x + Math.cos(ang) * r, z = C.z + Math.sin(ang) * r;
    return new THREE.Vector3(x, world.heightAt(x, z) + FLIGHT.NEAR_ALT, z);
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
  const partCenter = (name) => {
    const b = new THREE.Box3();
    for (const m of T.parts[name] || []) b.expandByObject(m);
    return b.isEmpty() ? T.rear.clone() : b.getCenter(new THREE.Vector3());
  };
  const enginePt = partCenter('engine_deck'), exhaustPt = partCenter('exhaust');

  // ---------- scan helper (dùng chung B2/B5) ----------
  function runScan(kind, onDone) {
    g.scanning = true; g.scans++;
    const qv = q(range());
    const name = '3D SCAN';
    sensors.scanP = 0;
    scan3d.start(qv); g.mode = '3D'; ir.setEnabled(false); sfx.sweep(200, 900, 4.8);
    hud.flash();
    g.scan = { kind, qv, name, done: false, onDone };
    clearActions();
  }
  function tickScan(dt) {
    const s = g.scan; if (!s || s.done) return;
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
        rig.setDronePos(patrolPos(PATROL_X0)); rig.aimForward(); rig.snap();
        hud.setVisible(false);
        hud.showTitle(() => { sfx.start(); hud.hideTitle(); go('INTRO'); });
      },
      update(dt) { rig.setDronePos(rig.pos.clone().add(new THREE.Vector3(3 * dt, 0, 0))); },
    },
    INTRO: {
      enter() {
        g.introDrone = world.drone; // drone đã nằm trong scene (rig quản lý)
        hud.showIntroTitle(true);
        sfx.setRotor(0.8); sfx.setWind(0.6);
        g.introCam = true;
      },
      update(dt) {
        const t = g.st / FLIGHT.INTRO_TIME;
        const dp = patrolPos(INTRO_X0 + Math.min(g.st, FLIGHT.INTRO_TIME) * FLIGHT.PATROL_SPEED);
        g.introDrone.position.copy(dp); rig.setDronePos(dp);
        g.introDrone.rotation.set(-0.2, -Math.PI / 2, 0, 'YXZ');
        g.introDrone.userData.update?.(dt, g.time);
        // camera 3rd-person lia theo
        const cam = rig.camera;
        cam.position.copy(dp).add(new THREE.Vector3(-8 + t * 10, 2.5 - t * 1.5, 9 - t * 2));
        cam.lookAt(dp.clone().add(new THREE.Vector3(1.5, -0.3, 0)));
        cam.fov = 42; cam.updateProjectionMatrix();
        if (g.st >= FLIGHT.INTRO_TIME) {
          g.introCam = false; rig.snap();
          hud.showIntroTitle(false);
          hud.flash(); sfx.beep(1320, 0.1, 'sine', 0.06); sfx.beep(1760, 0.12, 'sine', 0.06, 0.12);
          go('B0');
        }
      },
      skip() { g.st = FLIGHT.INTRO_TIME; },
    },
    B0: {
      enter() {
        g.px = g.px ?? PATROL_X0;
        hud.showIntroTitle(false);
        rig.setDronePos(patrolPos(g.px)); rig.aimForward(2); rig.snap(); rig.setZoom(1, true); rig.setPan(false);
        hud.setVisible(true);
        sfx.setRotor(0.7); sfx.setWind(0.5);
        log('SYS', 'LINK ESTABLISHED');
        log('NAV', 'PATROL ROUTE 3 — WP 2/6');
        log('ATR', 'SCAN ACTIVE — NO CONTACTS');
        g.nextWp = g.px + 220; g.wp = 3;
        setActions([{ id: 'hint', label: 'PATROL — NO ACTION', disabled: true }], null);
      },
      update(dt) {
        g.px += FLIGHT.PATROL_SPEED * dt;
        rig.setDronePos(patrolPos(g.px));
        if (g.px > g.nextWp && g.wp <= 6) { log('NAV', `WP ${g.wp}/6 REACHED`); sfx.beep(990, 0.05, 'sine', 0.04); g.wp++; g.nextWp += 220; }
        if (range() <= FLIGHT.DETECT_RANGE) go('B1');
      },
    },
    B1: {
      enter() {
        // M1.2: bbox hiện ngay, KHÔNG zoom; ~4 s sau camera mới chuyển khung về mục tiêu rồi mới cho quét
        g.v = FLIGHT.PATROL_SPEED; g.framed = false;
        sfx.anomaly(); sfx.setWind(0.7);
        log('ATR', `ANOMALY DETECTED OBJ-01 RNG ${Math.round(range())}M`);
        g.targetStyle = { label: 'OBJ-01 UNKNOWN', color: 'yellow', blink: true };
        clearActions();
      },
      update(dt) {
        g.v = Math.max(0, g.v - FLIGHT.PATROL_SPEED / FLIGHT.B1_DECEL * dt);
        g.px += g.v * dt; rig.setDronePos(patrolPos(g.px));
        if (!g.framed && g.st >= FLIGHT.B1_FRAME_DELAY) {
          g.framed = true;
          rig.aimAt(C, 2.5);
          log('ATR', `TRACKING OBJ-01 RNG ${Math.round(range())}M`); sfx.beep(990, 0.08, 'sine', 0.05);
          setActions([{ id: 'scan3d', label: '[ 3D SCAN ]', key: 'SPACE', primary: true }], () => go('B2_3D'));
        }
      },
    },
    B2_3D: {
      enter() {
        initOrbit(FLIGHT.FAR_ORBIT_R, rig.pos.y - world.heightAt(rig.pos.x, rig.pos.z), FLIGHT.FAR_ORBIT_DEG_S);
        rig.setPan(true); g.targetStyle.blink = false;
        runScan('3d', (qv) => {
          g.s3d = qv;
          log('3D', `RECON COMPLETE PTS ${((scan3d.stats?.points || 2100) / 1000).toFixed(1)}K SHAPE: LOW/ELONGATED CONF ${fmt(confMBT())}`);
          setActions([{ id: 'ir', label: '[ THERMAL ]', key: 'SPACE', primary: true }], () => go('B2_IR'));
        });
      },
      update(dt) { flyOrbit(dt); tickScan(dt); },
    },
    B2_IR: {
      enter() {
        scan3d.clear(); g.mode = 'EO'; setMode('IR');
        timedAnalysis('THERMAL', TIMING.IR_ANALYSIS, (qv) => {
          g.sir = qv;
          log('IR', `THERMAL PEAK ${Math.round(tApp(THERMAL.TANK.engine_deck, range()))}°C DIFFUSE`);
          go('B2_RESULT');
        });
      },
      update(dt) { flyOrbit(dt); tickAnalysis(dt); },
    },
    B2_RESULT: {
      enter() {
        const c = ATR.CANDIDATES_FAR.map(([k, v]) => [k, k === 'TRACKED VEH' ? fmt(confMBT()) : fmt(v)]);
        hud.showResult({ title: 'CLASS: INCONCLUSIVE', rows: c });
        log('ATR', `CLASS INCONCLUSIVE BEST ${fmt(ATR.CANDIDATES_FAR[0][1])}`);
        sfx.beep(330, 0.25, 'triangle', 0.06);
      },
      update(dt) { flyOrbit(dt); if (g.st >= TIMING.RESULT_HOLD) go('B3'); },
    },
    B3: {
      enter() {
        setMode('EO'); rig.setPan(false); clearActions();
        g.cd = TIMING.B3_TIMEOUT; g.lastTick = Math.ceil(g.cd);
        prompt({
          title: 'SIGNATURE WEAK — CLOSE IN TO VERIFY?',
          detail: `BAT ${Math.round(g.bat)}% · EST. RANGE AFTER APPROACH ${FLIGHT.NEAR_ORBIT_R} M`,
          buttons: [{ id: 'approach', label: '[ APPROACH ]', primary: true, key: 'SPACE' }, { id: 'hold', label: '[ HOLD ]', key: 'X' }],
          countdown: { total: TIMING.B3_TIMEOUT, remaining: g.cd, label: `AUTO-APPROACH IN ${Math.ceil(g.cd)}s` },
          dim: true,
        }, (id) => {
          prompt(null);
          if (id === 'approach') { g.approachBy = 'OPERATOR'; log('OPR', 'APPROACH CONFIRMED'); go('B4'); }
          else { g.holds++; go('B3_HOLD'); }
        });
      },
      update(dt) {
        flyOrbit(dt);
        g.cd -= dt;
        const s = Math.ceil(Math.max(0, g.cd));
        if (s !== g.lastTick) { g.lastTick = s; sfx.tick(s <= 3); }
        hud.updateCountdown(Math.max(0, g.cd), `AUTO-APPROACH IN ${s}s`);
        if (g.cd <= 0) {
          prompt(null); g.approachBy = 'AUTO (TIMEOUT)';
          log('SYS', 'NO OPERATOR INPUT — AUTO-APPROACH'); sfx.beep(440, 0.3, 'square', 0.06);
          go('B4');
        }
      },
    },
    B3_HOLD: {
      enter() { log('OPR', 'HOLD — OBSERVING'); rig.setPan(true); g.bat -= 1; },
      update(dt) { flyOrbit(dt); if (g.st >= TIMING.B3_HOLD_TIME) go('B3'); },
    },
    B4: {
      enter() {
        hud.showResult(null); rig.setPan(false); rig.setZoom(2.5); rig.setShake(2);
        sfx.setRotor(1); sfx.setWind(0.9);
        const p0 = rig.pos.clone(), end = nearRearPoint();
        const dir0 = new THREE.Vector3(p0.x - C.x, 0, p0.z - C.z).normalize();
        const mid1 = C.clone().addScaledVector(dir0, 330); mid1.y = world.heightAt(mid1.x, mid1.z) + 60;
        const side = new THREE.Vector3(-1, 0, 0);
        const mid2 = C.clone().addScaledVector(side, 190); mid2.y = world.heightAt(mid2.x, mid2.z) + 50;
        g.curve = new THREE.CatmullRomCurve3([p0, mid1, mid2, end], false, 'centripetal');
        g.targetStyle = { label: 'OBJ-01 EST', color: 'yellow', blink: false, est: true };
      },
      update(dt) {
        const u = Math.min(1, g.st / FLIGHT.APPROACH_TIME);
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        rig.setDronePos(g.curve.getPointAt(e));
        rig.aimAt(C, 3);
        g.bat -= dt * 0.08;
        if (u >= 1) { rig.setShake(1); go('B5_IR'); }
      },
    },
    B5_IR: {
      // M1.3: tới gần thì TỰ quét nhiệt (không còn 3D x-ray / LIDAR). Ảnh nhiệt cận cảnh cho cả hình dạng
      // (silhouette → phân loại MBT) lẫn hot spot (→ có người).
      enter() {
        initOrbit(FLIGHT.NEAR_ORBIT_R, FLIGHT.NEAR_ALT, FLIGHT.NEAR_ORBIT_DEG_S);
        g.targetStyle = { label: 'OBJ-01 UNKNOWN', color: 'yellow' };
        clearActions(); g.autoScan = false;
        rig.aimAt(T.rear, 2);
        log('ATR', `AUTO THERMAL SCAN AT ${Math.round(range())}M`);
      },
      update(dt) {
        flyOrbit(dt);
        if (!g.autoScan && g.st >= FLIGHT.B5_AUTOSCAN_DELAY) {
          g.autoScan = true;
          scan3d.clear(); g.mode = 'EO'; setMode('IR');
          sfx.sweep(400, 1400, TIMING.IR_NEAR_ANALYSIS, 0.03);
          timedAnalysis('THERMAL', TIMING.IR_NEAR_ANALYSIS, (qv) => {
            g.sir = qv; g.s3d = Math.max(g.s3d, qv); // silhouette nhiệt cận cảnh thay cho quét hình dạng
            const ta = tApp(THERMAL.TANK.engine_deck, range());
            let c = ATR.CREW_BASE + ATR.CREW_W * Math.min(1, Math.max(0, (ta - THERMAL.T_AMBIENT) / ATR.CREW_DT)) * qv;
            c += ATR.CREW_EXHAUST_BONUS;
            g.crew = Math.min(0.99, c);
            go('B5_CLASSIFIED');
          });
        }
        tickAnalysis(dt);
      },
    },
    B5_CLASSIFIED: {
      enter() {
        g.mbtLocked = Math.min(0.99, confMBT());
        hud.setBanner(`CLASSIFIED: MAIN BATTLE TANK — CONF ${fmt(g.mbtLocked)}`, 'amber');
        g.targetStyle = { label: 'MBT', color: 'red' };
        log('ATR', `THERMAL SILHOUETTE: HULL/TURRET/GUN — CLASSIFIED MBT CONF ${fmt(g.mbtLocked)}`); sfx.lock();
      },
      update(dt) {
        flyOrbit(dt);
        if (g.st >= TIMING.CLASSIFIED_HOLD) { hud.setBanner(null); go('B6_HOTSPOT'); }
      },
    },
    B6_HOTSPOT: {
      enter() {
        g.crewTime = g.time;
        log('IR', `HOT SPOT ENGINE DECK ${THERMAL.TANK.engine_deck}°C / EXHAUST ${THERMAL.TANK.exhaust}°C`);
        log('ATR', `ENGINE ACTIVE — LIKELY CREWED ${fmt(g.crew)}`);
        hud.setConclusion(`ENGINE ACTIVE — ${g.crew >= 0.8 ? 'LIKELY' : 'POSSIBLY'} CREWED (${fmt(g.crew)})`);
        sfx.hotspot(); g.showHot = true;
      },
      update(dt) { flyOrbit(dt); if (g.st >= TIMING.HOTSPOT_HOLD) go('B7'); },
    },
    B7: {
      enter() {
        rig.setPan(false); g.remind = 0;
        prompt({
          title: 'CREWED ARMOR CONFIRMED — RAISE ALERT?',
          detail: `MBT ${fmt(g.mbtLocked)} · ENGINE ACTIVE — LIKELY CREWED ${fmt(g.crew)}`,
          buttons: [{ id: 'alert', label: '[ RAISE ALERT ]', primary: true, danger: true, key: 'SPACE' },
            { id: 'monitor', label: '[ CONTINUE MONITORING ]', key: 'X' }],
          countdown: null, dim: false,
        }, (id) => {
          prompt(null);
          if (id === 'alert') go('B7_ALERT'); else { g.monitors++; go('B7_HOLD'); }
        });
      },
      update(dt) {
        flyOrbit(dt);
        g.remind += dt; if (g.remind >= TIMING.B7_REMIND) { g.remind = 0; sfx.remind(); }
      },
    },
    B7_HOLD: {
      enter() { log('OPR', 'CONTINUE MONITORING'); rig.setPan(true); },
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
          ['STATUS', `ENGINE ACTIVE — LIKELY CREWED (${fmt(g.crew)})`],
          ['ACTIVITY', 'STATIONARY, CONCEALED UNDER CANOPY'],
          ['SOURCE', 'KESTREL-3  EO/3D/LIDAR/IR'],
          ['ALERT', `RAISED BY WARDEN ${t}`],
        ]);
      },
      update(dt) { flyOrbit(dt); if (g.st >= TIMING.B7_ALERT_TIME) go('DEBRIEF'); },
    },
    DEBRIEF: {
      enter() {
        hud.fade(true, 1);
        setTimeout(() => {
          hud.setAlarm(false); hud.setBanner(null); hud.showReport(null); hud.setVisible(false);
          const mm = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
          hud.showDebrief([
            ['MISSION TIME', mm(g.time)], ['SCANS RUN', String(g.scans)],
            ['CLOSEST RANGE', `${Math.round(g.closest)} M`],
            ['FINAL CLASS', `MBT ${fmt(g.mbtLocked ?? confMBT())}`],
            ['CREW ASSESSMENT', `LIKELY ${fmt(g.crew ?? 0)}`],
            ['APPROACH', g.approachBy || '—'], ['HOLDS', String(g.holds)],
            ['MONITOR EXTENSIONS', String(g.monitors)],
            ['ALERT RAISED', g.alertTime != null
              ? `${clockStr(g.clockStart + g.alertTime)} (+${mm(g.alertTime - (g.crewTime ?? g.alertTime))} AFTER CREW ASSESSMENT)` : '—'],
          ], restart);
          hud.fade(false, 0.6);
        }, 1000);
      },
      update(dt) { flyOrbit(dt); },
    },
  };

  // ---------- debug: nhảy thẳng vào một beat ----------
  const ORDER = ['TITLE', 'INTRO', 'B0', 'B1', 'B2_3D', 'B2_IR', 'B2_RESULT', 'B3', 'B3_HOLD', 'B4',
    'B5_IR', 'B5_CLASSIFIED', 'B6_HOTSPOT', 'B7', 'B7_HOLD', 'B7_ALERT', 'DEBRIEF'];
  function warp(id) {
    const i = ORDER.indexOf(id);
    if (i < 0) throw new Error(`?beat=${id} không hợp lệ. Có: ${ORDER.join(', ')}`);
    if (id !== 'TITLE') { hud.hideTitle(); hud.showIntroTitle(false); hud.setVisible(true); }
    const after = (k) => i > ORDER.indexOf(k);
    g.px = id === 'B0' ? PATROL_X0 : detectX;
    rig.setDronePos(patrolPos(id === 'B0' ? PATROL_X0 : detectX));
    g.targetStyle = { label: 'OBJ-01 UNKNOWN', color: 'yellow' };
    const qFar = q(FLIGHT.FAR_ORBIT_R + 5), qNear = q(FLIGHT.NEAR_ORBIT_R + 3);
    if (i >= ORDER.indexOf('B2_3D')) initOrbit(FLIGHT.FAR_ORBIT_R, FLIGHT.PATROL_ALT, FLIGHT.FAR_ORBIT_DEG_S);
    if (after('B2_3D')) g.s3d = qFar;
    if (after('B2_IR')) g.sir = qFar;
    if (after('B3_HOLD')) g.approachBy = 'OPERATOR';
    if (i >= ORDER.indexOf('B5_IR')) {
      rig.setDronePos(nearRearPoint());
      initOrbit(FLIGHT.NEAR_ORBIT_R, FLIGHT.NEAR_ALT, FLIGHT.NEAR_ORBIT_DEG_S);
    }
    if (after('B5_IR')) { g.s3d = g.sir = qNear; g.crew = 0.87; setMode('IR'); }
    if (after('B5_CLASSIFIED')) { g.mbtLocked = Math.min(0.99, confMBT()); g.targetStyle = { label: 'MBT', color: 'red' }; }
    if (after('B6_HOTSPOT')) { g.crewTime = g.time; g.showHot = true; hud.setConclusion(`ENGINE ACTIVE — LIKELY CREWED (${fmt(g.crew)})`); }
    if (i >= ORDER.indexOf('B2_3D')) rig.aimAt(i >= ORDER.indexOf('B5_IR') ? T.rear : C, 50);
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
    if (g.state === 'INTRO' && e.code === 'Space') { states.INTRO.skip(); return; }
    const key = e.code === 'Space' ? 'SPACE' : e.code === 'KeyX' ? 'X' : null;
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
    const canMode = playable() && !g.scanning;
    if (canMode && e.code === 'Digit1') setMode('EO');
    if (canMode && e.code === 'Digit2') setMode('IR');
  });

  // ---------- test: ?autoplay=1 (HOLD → hết giờ; CONTINUE → ALERT) | 2 (APPROACH; ALERT) ----------
  const auto = { b3: 0, b7: 0 };
  function autoplay() {
    if (g.st < 0.6) return;
    const mode = String(params.autoplay);
    if (g.state === 'TITLE') { hud.hideTitle(); go('INTRO'); return; }
    if (g.prompt) {
      const id = g.state === 'B3'
        ? (mode === '2' ? 'approach' : auto.b3++ === 0 ? 'hold' : null)   // null = để hết giờ
        : (mode === '2' ? 'alert' : auto.b7++ === 0 ? 'monitor' : 'alert');
      if (id) g.prompt.onChoice(id);
      return;
    }
    const a = g.actions.find((x) => !x.disabled && x.id !== 'hint');
    if (a && g.onAction && !g.scanning) g.onAction(a.id);
  }

  // ---------- per-frame ----------
  function update(dt) {
    if (g.paused) return;
    if (params.autoplay) {
      autoplay();
      document.title = `TRACE ${window.__trace.join('>')} | t=${g.time.toFixed(1)} st=${g.st.toFixed(1)}`;
    }
    g.time += dt; g.st += dt;
    states[g.state].update?.(dt);
    if (!g.introCam) rig.update(dt, g.time);
    const r = range();
    if (!['TITLE', 'INTRO'].includes(g.state)) g.closest = Math.min(g.closest, r);
    g.bat = Math.max(5, g.bat - dt * 0.012);
    // bóng đổ theo khu vực đang nhìn: trước mặt drone khi tuần tra, quanh mục tiêu khi đã khoá
    if (world.setFocus) {
      const fwdFocus = ['TITLE', 'INTRO', 'B0'].includes(g.state) || (g.state === 'B4' && r > 260);
      if (fwdFocus) {
        const h = rig.vel.lengthSq() > 1 ? new THREE.Vector3(rig.vel.x, 0, rig.vel.z).normalize() : new THREE.Vector3(1, 0, 0);
        const p = rig.pos.clone().addScaledVector(h, 90);
        p.y = world.heightAt(p.x, p.z); world.setFocus(p);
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
    const showBox = g.targetStyle && !['TITLE', 'INTRO', 'B0', 'DEBRIEF'].includes(g.state);
    if (showBox) {
      const ts = g.targetStyle;
      const conf = ts.label === 'MBT' ? g.mbtLocked : ts.est ? confEst() : confMBT();
      hud.setTarget(screenRect(tankBox), { label: ts.label, conf: fmt(conf), range: `${Math.round(r)}M`, color: ts.color, blink: !!ts.blink });
    } else hud.setTarget(null, {});
    if (g.showHot && g.mode === 'IR' && !['B7_ALERT', 'DEBRIEF'].includes(g.state)) {
      const a = screenPoint(enginePt), b = screenPoint(exhaustPt);
      hud.setHotspots([
        a && { ...a, label: `HOT SPOT 1: ENGINE DECK ${THERMAL.TANK.engine_deck}°C` },
        b && { ...b, label: `HOT SPOT 2: EXHAUST ${THERMAL.TANK.exhaust}°C` },
      ].filter(Boolean));
    } else hud.setHotspots([]);
    hud.setReticleInverted(false); // ironbow nền tối → reticle sáng
  }

  function postParams() {
    const qr = q(range());
    return {
      mode: g.mode === 'IR' ? 'IR' : 'EO',
      dim: g.mode === '3D' ? 0.2 : 0,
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
