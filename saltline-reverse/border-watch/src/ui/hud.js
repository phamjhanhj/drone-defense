// BORDER WATCH HUD — DOM/CSS overlay. Injects ./hud.css itself (relative to this module).
const CSS_URL = new URL('./hud.css', import.meta.url).href;
const DW = 1920, DH = 1080;

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v, d) => (typeof v === 'number' ? v.toFixed(d) : String(v));

export function createHud(root) {
  // [data-bw-hud] có thể là <link> (index.html) hoặc <style> inline (bản bundle dist/)
  if (!document.querySelector('[data-bw-hud]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = CSS_URL; l.setAttribute('data-bw-hud', '');
    document.head.appendChild(l);
  }
  const hud = el('div', 'bw-hud', root);

  // ---- scale handling ----
  let W = 1920, H = 1080, S = 1, OX = 0, OY = 0;
  const reTarget = [];
  function measure() {
    W = root.clientWidth || window.innerWidth; H = root.clientHeight || window.innerHeight;
    S = Math.min(W / DW, H / DH);
    OX = (W - DW * S) / 2; OY = (H - DH * S) / 2;
    hud.style.setProperty('--bw-s', S.toFixed(4));
    reTarget.forEach((f) => f());
  }
  const toX = (x) => (x - OX) / S, toY = (y) => (y - OY) / S;

  // ---- layers ----
  const stageWrap = el('div', 'bw-scaled bw-ui', hud);
  const fx = el('div', 'bw-fx bw-ui', hud); fx.style.zIndex = 0;
  hud.insertBefore(fx, stageWrap);
  const st = stageWrap;

  // top bar
  const top = el('div', 'bw-top', st);
  const row1 = el('div', 'bw-row', top), row2 = el('div', 'bw-row', top);
  const T = {
    callsign: el('span', '', row1), link: el('span', '', row1), alt: el('span', '', row1),
    spd: el('span', '', row1), hdg: el('span', '', row1), clock: el('span', 'bw-r', row1),
    bat: el('span', '', row2), grid: el('span', '', row2), mode: el('span', 'bw-r', row2), view: el('span', 'bw-view', row2),
  };
  const tval = {};
  function setT(k, v) { if (tval[k] !== v) { tval[k] = v; T[k].textContent = v; } }
  let lastClock = '--:--:--';
  let reticleCy = false, reticleInv = false;

  // reticle
  const ret = el('div', 'bw-reticle', st);
  ret.innerHTML = '<svg viewBox="0 0 160 160" width="240" height="240"><g fill="none" stroke="currentColor" stroke-width="1">' +
    '<path d="M80 8V60M80 100V152M8 80H60M100 80H152"/><circle cx="80" cy="80" r="2"/>' +
    '<path d="M70 30H90M74 44H86M70 130H90M74 116H86M30 70V90M44 74V86M130 70V90M116 74V86" opacity=".7"/></g></svg>';
  function applyRet() { ret.classList.toggle('bw-inv', reticleInv); ret.classList.toggle('bw-cy', reticleCy && !reticleInv); }

  function setTelemetry(t) {
    if (!t) return;
    if (t.callsign != null) setT('callsign', t.callsign);
    if (t.link != null) { const n = Math.max(0, Math.min(4, t.link | 0)); setT('link', 'LINK ' + '▮'.repeat(n) + '▯'.repeat(4 - n)); }
    if (t.alt != null) setT('alt', 'ALT ' + (typeof t.alt === 'number' ? Math.round(t.alt) + 'm' : t.alt));
    if (t.spd != null) setT('spd', 'SPD ' + (typeof t.spd === 'number' ? Math.round(t.spd) + 'm/s' : t.spd));
    if (t.hdg != null) setT('hdg', 'HDG ' + (typeof t.hdg === 'number' ? String(Math.round(((t.hdg % 360) + 360) % 360)).padStart(3, '0') : t.hdg));
    if (t.clock != null) { lastClock = t.clock; setT('clock', t.clock); }
    if (t.bat != null) setT('bat', 'BAT ' + (typeof t.bat === 'number' ? Math.round(t.bat) + '%' : t.bat));
    if (t.grid != null) setT('grid', 'GRID ' + t.grid);
    if (t.mode != null || t.zoom != null) {
      if (t.mode != null) tval._mode = t.mode;
      if (t.zoom != null) tval._zoom = t.zoom;
      setT('mode', 'MODE ' + (tval._mode || '') + (tval._zoom != null ? ' ' + (typeof tval._zoom === 'number' ? tval._zoom.toFixed(1) + '×' : tval._zoom) : ''));
      const cy = tval._mode === 'LIDAR' || tval._mode === '3D';
      if (cy !== reticleCy) { reticleCy = cy; applyRet(); }
    }
  }

  // ---- log ----
  const logP = el('div', 'bw-panel bw-log', st);
  el('h3', '', logP, 'ATR LOG');
  const logLines = [];
  for (let i = 0; i < 6; i++) logLines.push(el('div', 'bw-ln', logP));
  const logData = [];
  function log(src, text) {
    logData.push({ s: lastClock + ' ' + String(src).padEnd(3, ' ') + ' ' + text, opr: src === 'OPR' });
    if (logData.length > 6) logData.shift();
    const off = 6 - logData.length;
    for (let i = 0; i < 6; i++) {
      const d = logData[i - off];
      const ln = logLines[i];
      ln.textContent = d ? d.s : '';
      ln.classList.toggle('bw-opr', !!(d && d.opr));
      ln.style.display = d ? '' : 'none';
    }
  }

  // ---- target ----
  const tgt = el('div', 'bw-target bw-hidden', st);
  const tgtBox = el('div', 'bw-tb', tgt); for (let i = 0; i < 4; i++) el('i', '', tgtBox);
  const tgtLbl = el('div', 'bw-tl', tgt);
  let tgtState = null; const tc = {};
  function renderTarget() {
    if (!tgtState) { if (tc.vis !== 0) { tc.vis = 0; tgt.classList.add('bw-hidden'); } return; }
    const { rect: r, opt: o } = tgtState;
    if (tc.vis !== 1) { tc.vis = 1; tgt.classList.remove('bw-hidden'); }
    const x = Math.round(toX(r.x)), y = Math.round(toY(r.y)), w = Math.max(40, Math.round(r.w / S)), h = Math.max(30, Math.round(r.h / S));
    const tf = 'translate(' + x + 'px,' + y + 'px)';
    if (tc.tf !== tf) { tc.tf = tf; tgt.style.transform = tf; }
    if (tc.w !== w) { tc.w = w; tgt.style.width = w + 'px'; }
    if (tc.h !== h) { tc.h = h; tgt.style.height = h + 'px'; }
    const red = o.color === 'red';
    if (tc.red !== red) { tc.red = red; tgt.classList.toggle('bw-t-red', red); }
    const above = w > 400 || x + w + 420 > DW;
    if (tc.above !== above) { tc.above = above; tgt.classList.toggle('bw-above', above); }
    const bl = !!o.blink;
    if (tc.bl !== bl) { tc.bl = bl; tgt.classList.toggle('bw-blink', bl); }
    const parts = [];
    if (o.label) parts.push(o.label);
    if (o.conf != null) parts.push(num(o.conf, 2));
    if (o.range != null) parts.push(typeof o.range === 'number' ? Math.round(o.range) + 'm' : o.range);
    const txt = parts.join(' ');
    if (tc.txt !== txt) { tc.txt = txt; tgtLbl.textContent = txt; }
  }
  reTarget.push(renderTarget);
  function setTarget(rect, opt) {
    tgtState = rect ? { rect, opt: opt || {} } : null;
    renderTarget();
  }

  // ---- progress ----
  const prog = el('div', 'bw-panel bw-progress bw-hidden', st);
  const ph = el('div', 'bw-ph', prog); const pName = el('span', '', ph), pPct = el('span', '', ph);
  const pBar = el('div', 'bw-bar', prog); const pFill = el('i', '', pBar);
  const pSub = el('div', 'bw-psub', prog);
  const pc = {};
  function setProgress(name, frac, sub) {
    if (name == null) { if (pc.vis !== 0) { pc.vis = 0; prog.classList.add('bw-hidden'); } return; }
    if (pc.vis !== 1) { pc.vis = 1; prog.classList.remove('bw-hidden'); }
    const f = Math.max(0, Math.min(1, frac || 0));
    const pct = Math.round(f * 100) + '%';
    if (pc.name !== name) { pc.name = name; pName.textContent = name; }
    if (pc.pct !== pct) { pc.pct = pct; pPct.textContent = pct; pFill.style.transform = 'scaleX(' + f.toFixed(3) + ')'; }
    const s = sub || '';
    if (pc.sub !== s) { pc.sub = s; pSub.textContent = s; }
  }

  // ---- buttons helper ----
  function makeBtn(parent, a, defKey, onClick) {
    const wrap = el('div', 'bw-bw', parent);
    const b = el('button', 'bw-btn', wrap, '[ ' + a.label + ' ]');
    b.type = 'button';
    if (a.danger) b.classList.add('bw-danger');
    else if (!a.primary) b.classList.add('bw-secondary');
    if (a.blink) b.classList.add('bw-pulse');
    if (a.disabled) b.disabled = true;
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(a.id); });
    const k = a.key || defKey;
    if (k) el('div', 'bw-key', wrap, k);
    return wrap;
  }

  // ---- actions ----
  const actions = el('div', 'bw-panel bw-actions bw-hidden', st);
  el('h3', '', actions, 'ACTIONS');
  const actBody = el('div', 'bw-ab', actions);
  let actSig = '';
  function setActions(list, onAction) {
    list = list || [];
    const sig = JSON.stringify(list);
    actCb = onAction;
    if (sig === actSig) return;
    actSig = sig;
    actBody.textContent = '';
    if (!list.length) { actions.classList.add('bw-hidden'); return; }
    actions.classList.remove('bw-hidden');
    actions.classList.toggle('bw-center', list.some((a) => a.danger));
    list.forEach((a, i) => makeBtn(actBody, a, a.primary || i === 0 ? 'SPACE' : 'X', (id) => actCb && actCb(id)));
  }
  let actCb = null;

  // ---- result ----
  const result = el('div', 'bw-panel bw-amber bw-result', st);
  el('h3', '', result, 'RESULT');
  const resTitle = el('div', 'bw-rt', result);
  const resBody = el('div', '', result);
  let resSig = '';
  function showResult(r) {
    const sig = r ? JSON.stringify(r) : '';
    if (sig === resSig) return;
    resSig = sig;
    if (!r) { result.classList.remove('bw-in'); return; }
    resTitle.textContent = r.title || '';
    resBody.textContent = '';
    const rows = r.rows || [];
    if (rows.length && rows.some((x) => x[1] != null && x[1] !== '' && typeof x[1] === 'number' && x[1] <= 1 && x[1] >= 0)) {
      el('div', '', resBody, 'CANDIDATES').style.cssText = 'font-size:15px;color:#c9a066;margin-bottom:6px';
    }
    rows.forEach(([k, v]) => {
      if (typeof v === 'number' && v >= 0 && v <= 1) {
        const rr = el('div', 'bw-rr', resBody);
        el('span', 'bw-rl', rr, k + ' ' + v.toFixed(2));
        el('span', 'bw-rb', rr).appendChild(el('i')).style.width = Math.round(v * 100) + '%';
      } else {
        const rr = el('div', 'bw-rr bw-rkv', resBody);
        el('span', '', rr, k); el('span', '', rr, String(v));
      }
    });
    result.classList.add('bw-in');
  }

  // ---- prompt ----
  const modalBg = el('div', 'bw-modal-bg bw-hidden', hud); // unscaled so it covers letterbox
  hud.insertBefore(modalBg, stageWrap);
  const prompt = el('div', 'bw-panel bw-prompt bw-hidden', st);
  const prTitle = el('div', 'bw-pt', prompt), prDetail = el('div', 'bw-pd', prompt), prBtns = el('div', 'bw-pb', prompt);
  const cd = el('div', 'bw-cd', prompt); const cdBar = el('div', 'bw-bar', cd); const cdFill = el('i', '', cdBar); const cdLbl = el('div', 'bw-cl', cd);
  let prSig = '', prCb = null, cdTotal = 1, cdLate = false, cdLabel = null, cdFrac = -1;
  function showPrompt(p, onChoice) {
    prCb = onChoice;
    const sig = p ? JSON.stringify([p.title, p.detail, p.buttons, p.dim, !!p.countdown]) : '';
    if (sig === prSig) { if (p && p.countdown) updateCountdown(p.countdown.remaining, p.countdown.label); return; }
    prSig = sig;
    prBtns.textContent = '';
    if (!p) { prompt.classList.add('bw-hidden'); modalBg.classList.add('bw-hidden'); return; }
    prompt.classList.remove('bw-hidden');
    modalBg.classList.toggle('bw-hidden', !p.dim);
    prTitle.textContent = p.title || '';
    prDetail.textContent = p.detail || '';
    prDetail.classList.toggle('bw-hidden', !p.detail);
    (p.buttons || []).forEach((b, i) => makeBtn(prBtns, b, b.key || (b.primary || i === 0 ? 'SPACE' : 'X'), (id) => prCb && prCb(id)));
    if (p.countdown) {
      cd.classList.remove('bw-hidden');
      cdTotal = Math.max(0.001, p.countdown.total || 1); cdLate = false; cdFrac = -1; cdLabel = null;
      cd.classList.remove('bw-late');
      updateCountdown(p.countdown.remaining, p.countdown.label);
    } else cd.classList.add('bw-hidden');
  }
  function updateCountdown(remaining, label) {
    const f = Math.max(0, Math.min(1, remaining / cdTotal));
    const fq = Math.round(f * 1000);
    if (fq !== cdFrac) { cdFrac = fq; cdFill.style.transform = 'scaleX(' + f.toFixed(3) + ')'; }
    if (label != null && label !== cdLabel) { cdLabel = label; cdLbl.textContent = label; }
    const late = remaining <= 3;
    if (late !== cdLate) { cdLate = late; cd.classList.toggle('bw-late', late); }
  }

  // ---- banner / conclusion / report ----
  const banner = el('div', 'bw-panel bw-banner bw-hidden', st);
  let bSig = '';
  function setBanner(text, color) {
    const sig = text ? text + '|' + color : '';
    if (sig === bSig) return; bSig = sig;
    if (!text) { banner.classList.add('bw-hidden'); return; }
    banner.classList.remove('bw-hidden');
    banner.textContent = text;
    banner.classList.toggle('bw-red', color === 'red');
    banner.classList.toggle('bw-amber', color !== 'red');
  }
  const concl = el('div', 'bw-panel bw-conclusion bw-amber bw-hidden', st);
  let cSig = null;
  function setConclusion(text) {
    if (text === cSig) return; cSig = text;
    concl.classList.toggle('bw-hidden', !text);
    if (text) concl.textContent = text;
  }
  const report = el('div', 'bw-panel bw-report bw-red bw-hidden', st);
  const repPre = el('pre', '', report);
  let rSig = '';
  function showReport(lines) {
    const sig = lines ? JSON.stringify(lines) : '';
    if (sig === rSig) return; rSig = sig;
    if (!lines) { report.classList.add('bw-hidden'); return; }
    report.classList.remove('bw-hidden');
    const width = 9;
    repPre.innerHTML = lines.map(([k, v]) => (v === '' || v == null)
      ? esc(k) : '<b>' + esc(String(k).padEnd(width, ' ')) + '</b>' + esc(v)).join('\n');
  }

  // ---- hotspots ----
  const hs = el('div', 'bw-hs', st);
  let hsSig = '', hsList = [];
  function renderHotspots() {
    const list = hsList;
    const pts = list.map((p) => [Math.round(toX(p.x)), Math.round(toY(p.y))]);
    const sig = JSON.stringify([pts, list.map((p) => p.label)]);
    if (sig === hsSig) return; hsSig = sig;
    let svg = '', lbl = '';
    pts.forEach(([x, y], i) => {
      const dir = i % 2 === 0 ? -1 : 1;
      const ly = Math.max(190, Math.min(940, y + dir * 120));
      const lx = Math.max(x + 240, 1400);
      // circle edge point toward elbow
      const ex = lx - 30, ey = ly;
      const dx = ex - x, dy = ey - y, d = Math.hypot(dx, dy) || 1;
      const sx = x + (dx / d) * 48, sy = y + (dy / d) * 48;
      svg += '<circle cx="' + x + '" cy="' + y + '" r="48"/><path d="M' + sx.toFixed(0) + ' ' + sy.toFixed(0) + 'L' + ex + ' ' + ey + 'H' + (lx + 340) + '"/>';
      lbl += '<div class="bw-hl" style="left:' + (lx + 8) + 'px;top:' + (ly - 28) + 'px">' + esc(list[i].label || '') + '</div>';
    });
    hs.innerHTML = '<svg width="1920" height="1080" fill="none" stroke="#FF6A3D" stroke-width="2" style="position:absolute;left:0;top:0">' + svg + '</svg>' + lbl;
  }
  reTarget.push(renderHotspots);
  function setHotspots(list) { hsList = list || []; renderHotspots(); }

  // ---- full-screen layers ----
  const alarm = el('div', 'bw-alarm bw-hidden', hud);
  function setAlarm(on) { alarm.classList.toggle('bw-hidden', !on); }
  const flashEl = el('div', 'bw-flash', hud);
  function flash() {
    flashEl.classList.remove('bw-go'); void flashEl.offsetWidth; flashEl.classList.add('bw-go');
  }
  const fadeEl = el('div', 'bw-fade', hud);
  function fade(toBlack, seconds) {
    fadeEl.style.transitionDuration = (seconds == null ? 1 : seconds) + 's';
    fadeEl.style.opacity = toBlack ? '1' : '0';
  }

  // intro title
  const intro = el('div', 'bw-intro', hud);
  const introIn = el('div', 'bw-scaled', intro); introIn.style.cssText = 'position:absolute;left:50%;top:50%;';
  // simpler: render text directly, scaled by font-size via --bw-s
  introIn.remove();
  intro.style.fontSize = 'calc(120px * var(--bw-s))';
  intro.style.top = 'calc(50% - 90px * var(--bw-s))';
  intro.textContent = 'BORDER WATCH';
  function showIntroTitle(on) { intro.classList.toggle('bw-on', !!on); }

  // title screen
  const title = el('div', 'bw-full bw-title bw-hidden', hud);
  const titleS = el('div', 'bw-scaled', title);
  el('div', 'bw-big', titleS, 'BORDER WATCH');
  el('div', 'bw-sm', titleS, 'SURVEILLANCE FEED — RECON ONLY');
  const startBox = el('div', 'bw-startbox', titleS); startBox.style.cssText = 'position:absolute;left:660px;width:600px;top:640px;text-align:center';
  const startBtn = el('button', 'bw-btn bw-pulse', startBox, '[ START MISSION ]'); startBtn.type = 'button';
  startBtn.style.cssText = 'font-size:33px;padding:18px 54px';
  el('div', 'bw-hp', titleS, 'HEADPHONES RECOMMENDED');
  let startCb = null;
  startBtn.addEventListener('click', () => startCb && startCb());
  function showTitle(onStart) { startCb = onStart; title.classList.remove('bw-hidden'); }
  function hideTitle() { title.classList.add('bw-hidden'); }

  // debrief
  const deb = el('div', 'bw-full bw-debrief bw-hidden', hud);
  const debS = el('div', 'bw-scaled', deb);
  const debP = el('div', 'bw-panel', debS); debP.style.cssText = 'left:480px;top:150px;width:960px;padding:36px 45px;background:rgba(6,10,8,.8)';
  el('div', 'bw-dh', debP, 'MISSION COMPLETE');
  const debRows = el('div', '', debP);
  const debBtnBox = el('div', 'bw-db', debP);
  const debBtn = el('button', 'bw-btn', debBtnBox, '[ REPLAY ]'); debBtn.type = 'button';
  let replayCb = null;
  debBtn.addEventListener('click', () => replayCb && replayCb());
  function showDebrief(rows, onReplay) {
    replayCb = onReplay;
    debRows.textContent = '';
    (rows || []).forEach(([k, v]) => {
      const r = el('div', 'bw-dr', debRows);
      el('span', '', r, k); el('span', '', r, String(v));
    });
    deb.classList.remove('bw-hidden');
  }
  function hideDebrief() { deb.classList.add('bw-hidden'); }

  // ---- view toggle (GIMBAL / FPV) ----
  const viewBox = el('div', 'bw-viewbox bw-hidden', st);
  const viewBtn = el('button', 'bw-btn bw-secondary', viewBox, '[ FPV ]'); viewBtn.type = 'button';
  el('div', 'bw-key', viewBox, 'V');
  let viewCb = null;
  viewBtn.addEventListener('click', (e) => { e.stopPropagation(); viewCb && viewCb(); });
  /** view: 'THIRD' | 'FPV'; enabled: hiện nút; onToggle: callback khi bấm. Reticle chỉ hiện ở FPV. */
  function setView(view, enabled, onToggle) {
    if (onToggle) viewCb = onToggle;
    setT('view', view === 'FPV' ? 'VIEW FPV' : 'VIEW 3RD');
    T.view.classList.toggle('bw-amber', view === 'FPV');
    const lbl = view === 'FPV' ? '[ 3RD ]' : '[ FPV ]';
    if (viewBtn.textContent !== lbl) viewBtn.textContent = lbl;
    viewBox.classList.toggle('bw-hidden', !enabled);
    ret.classList.toggle('bw-hidden', view !== 'FPV');
  }

  // ---- pause menu ----
  const pause = el('div', 'bw-full bw-pause bw-hidden', hud);
  const pauseS = el('div', 'bw-scaled', pause);
  const pauseP = el('div', 'bw-panel bw-pp', pauseS);
  el('div', 'bw-dh', pauseP, 'PAUSED');
  const pauseBtns = el('div', 'bw-db', pauseP);
  let pauseCbs = {};
  [['resume', '[ RESUME ]', 'ESC'], ['restart', '[ RESTART ]', '']].forEach(([id, label, key]) => {
    const w = el('div', 'bw-bw', pauseBtns);
    const b = el('button', 'bw-btn' + (id === 'restart' ? ' bw-secondary' : ''), w, label); b.type = 'button';
    b.addEventListener('click', (e) => { e.stopPropagation(); pauseCbs[id] && pauseCbs[id](); });
    if (key) el('div', 'bw-key', w, key);
  });
  const keys = el('div', 'bw-keys', pauseP);
  [['SPACE', 'PRIMARY ACTION / SKIP INTRO'], ['X', 'SECONDARY CHOICE'], ['1 / 2', 'EO / IR'], ['V', '3RD-PERSON / FPV VIEW'],
    ['Z / WHEEL', 'FPV ZOOM 1× / 3× / 10×'], ['F1', 'HIDE HUD'], ['ESC / P', 'PAUSE']].forEach(([k, v]) => {
    const r = el('div', 'bw-dr', keys); el('span', '', r, k); el('span', '', r, v);
  });
  /** showPause(true, {onResume, onRestart}) | showPause(false) */
  function showPause(on, cbs) { if (cbs) pauseCbs = { resume: cbs.onResume, restart: cbs.onRestart }; pause.classList.toggle('bw-hidden', !on); }

  function setVisible(v) { hud.classList.toggle('bw-off', !v); fx.style.visibility = v ? '' : 'hidden'; }
  function setReticleInverted(b) { reticleInv = !!b; applyRet(); }

  // init
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measure).observe(root);
  window.addEventListener('resize', measure);
  measure();
  log; // (noop reference)
  return {
    setTelemetry, log, setTarget, setProgress, setActions, showResult, showPrompt, updateCountdown,
    setBanner, setHotspots, setConclusion, setAlarm, showReport, showTitle, hideTitle, showIntroTitle,
    showDebrief, hideDebrief, setVisible, setReticleInverted, flash, fade, setView, showPause,
  };
}
