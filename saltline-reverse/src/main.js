/**
 * main.js — boot tối giản: chỉ dựng asset + bản đồ + vật lý + điều khiển người chơi.
 *
 * Khác với QC() của bản gốc (saltline/index.html:6182), ta KHÔNG dựng:
 *   weapon (viewmodel súng), enemies (AI gull/hound), combat, fx, hud, menus, game flow.
 * Mục tiêu: đi lại được trong bến cảng, quan sát 3D object/texture/audio/physics/map.
 */

import { loadSaltlineRuntime } from './loader.js';

const params = Object.fromEntries(new URLSearchParams(location.search));
const sleep0 = () => new Promise((r) => setTimeout(r, 0));

function setBoot(text, pct) {
  const msg = document.getElementById('boot-msg');
  const fill = document.getElementById('boot-fill');
  if (msg) msg.textContent = text;
  if (fill) fill.style.width = `${Math.round(pct * 100)}%`;
}

async function step(text, pct, fn) {
  setBoot(text, pct);
  await sleep0(); // để trình duyệt kịp vẽ thanh progress trước khi làm việc nặng
  return fn();
}

function fatal(err) {
  console.error('[reverse] boot failed', err);
  let el = document.getElementById('fatal');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fatal';
    document.getElementById('app').appendChild(el);
  }
  el.textContent = `Saltline reverse could not start: ${err && (err.stack || err.message || err)}`;
}

function makeProbe() {
  const el = document.createElement('div');
  el.id = 'probe';
  document.getElementById('ui').appendChild(el);
  return el;
}

function parseStart(v) {
  if (!v) return null;
  const n = String(v).split(',').map(Number);
  if (n.length < 3 || n.slice(0, 3).some((x) => !Number.isFinite(x))) return null;
  return { pos: { x: n[0], y: n[1], z: n[2] }, yaw: Number.isFinite(n[3]) ? n[3] : 0 };
}

async function boot() {
  const SL = await loadSaltlineRuntime();

  const G = {
    THREE: SL.THREE,
    params,
    events: SL.events(),
    rng: SL.rng(+(params.seed || 4207)),
    time: { t: 0, dt: 0, frame: 0, real: 0 },
    quality: SL.qualityFor(params.q || (params.shot ? 'test' : '')),
  };
  window.__G = G;

  await step('Waking the renderer', 0.06, async () => {
    G.render = await SL.render(G);
    G.renderer = G.render.renderer;
    G.scene = G.render.scene;
    G.camera = G.render.camera;
    G.viewCamera = G.render.viewCamera;
  });

  await step('Mixing paint, rust and rain', 0.18, async () => {
    G.mats = await SL.mats(G);
  });

  await step('Preparing collision world', 0.32, () => {
    G.physics = SL.physics(G);
    G.props = SL.props(G);
    G.input = SL.input(G);
  });

  await step('Stacking containers', 0.48, async () => {
    G.level = await SL.level(G);
  });

  await step('Raising the cranes', 0.58, async () => {
    G.backdrop = await SL.backdrop(G);
  });

  await step('Flooding the apron', 0.68, async () => {
    G.ground = await SL.ground(G);
    G.physics.build(); // nav grid + collider index, sau khi level/backdrop đã addBox
  });

  // FX disabled: phần này tạo tracer/khói/vụ nổ — không cần cho việc đi lại.
  G.fx = SL.stubs.fx();

  // Audio là phần được reverse lại đầy đủ; bật bằng ?audio=1 (autoplay policy).
  G.audio = params.audio === '1' ? await SL.audio(G) : SL.silentAudio();

  await step('Loading the walker', 0.84, () => {
    G.player = SL.player(G);
    G.player.reset(); // mặc định = level.playerStart (x=-32, y=0, z=6, yaw=-π/2)
    const custom = parseStart(params.start);
    if (custom) {
      G.player.pos.set(custom.pos.x, custom.pos.y, custom.pos.z);
      G.player.yaw = custom.yaw;
    }
    G.player.enabled = true;
    G.input.setGameplay(true);
  });

  // Các module còn lại chỉ để stub cho API của player/render — KHÔNG khởi tạo thật.
  G.weapon = SL.stubs.weapon();
  G.enemies = SL.stubs.enemies();
  G.hud = SL.stubs.hud();
  G.game = { state: 'free', update: () => true };

  await step('Waiting for first light', 0.95, async () => {
    if (G.render.onLevelReady) {
      try { await G.render.onLevelReady(); } catch (e) { console.warn('[reverse] probe skipped', e); }
    }
  });

  const probe = makeProbe();
  setBoot('Ready', 1);
  const bootEl = document.getElementById('boot');
  bootEl.classList.add('done');
  setTimeout(() => { bootEl.hidden = true; }, 700);

  const unlock = () => {
    G.audio.resume && G.audio.resume();
    G.input.requestLock && G.input.requestLock();
    document.getElementById('view').focus();
  };
  document.addEventListener('pointerdown', unlock, { passive: true });

  let last = performance.now();
  let lastProbe = 0;
  G.renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    G.time.dt = dt;
    G.time.t += dt;
    G.time.frame++;
    G.time.real = now / 1000;

    G.input.update(dt);
    G.player.update(dt);
    if (G.level.update) G.level.update(dt);
    if (G.backdrop.update) G.backdrop.update(dt);
    if (G.ground.update) G.ground.update(dt);
    if (G.mats.update) G.mats.update(dt);
    if (G.audio.update) G.audio.update(dt);
    G.render.frame(dt);
    G.input.endFrame();

    if (params.nohud !== '1' && now - lastProbe > 120) {
      lastProbe = now;
      const p = G.player;
      const deg = ((p.yaw * 180) / Math.PI % 360 + 360) % 360;
      probe.textContent =
        `SALTLINE REVERSE  ·  ${G.quality.name}\n` +
        `pos  ${p.pos.x.toFixed(1)}  ${p.pos.y.toFixed(1)}  ${p.pos.z.toFixed(1)}\n` +
        `yaw  ${deg.toFixed(0)}°   speed ${p.speed.toFixed(1)} m/s\n` +
        `ground ${p.onGround ? 'yes' : 'no'}   crouch ${p.crouching ? 'yes' : 'no'}\n` +
        `WASD move · mouse look · Shift sprint · Space jump · C crouch\n` +
        `click to capture mouse · Esc release · ?audio=1 for sound`;
    }
  });

  window.__ready = true;
  window.__stats = () => ({
    ...(G.render.stats ? G.render.stats() : {}),
    state: G.game.state,
    pos: G.player.pos.toArray(),
    collisions: G.physics.boxes.length,
  });
}

boot().catch(fatal);
