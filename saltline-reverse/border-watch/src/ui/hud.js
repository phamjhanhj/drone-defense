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
    const lbl = String(a.label).trim();
    const b = el('button', 'bw-btn', wrap, lbl.startsWith('[') ? lbl : '[ ' + lbl + ' ]'); // label đã có ngoặc thì không bọc thêm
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
      el('div', '', resBody, 'CANDIDATES').style.cssText = 'font-size:15px;color:#9a9da3;margin-bottom:6px';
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
    hs.innerHTML = '<svg width="1920" height="1080" fill="none" stroke="#ff6a1f" stroke-width="2" style="position:absolute;left:0;top:0">' + svg + '</svg>' + lbl;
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
  const debP = el('div', 'bw-panel', debS); debP.style.cssText = 'left:480px;top:150px;width:960px;padding:36px 45px;background:var(--bw-panel-bg)';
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
  [['SPACE', 'PRIMARY ACTION'], ['X', 'SECONDARY CHOICE'], ['1 / 2', 'EO / IR'], ['V', '3RD-PERSON / FPV VIEW'],
    ['Z / WHEEL', 'FPV ZOOM 1× / 3× / 10×'], ['F1', 'HIDE HUD'], ['ESC / P', 'PAUSE']].forEach(([k, v]) => {
    const r = el('div', 'bw-dr', keys); el('span', '', r, k); el('span', '', r, v);
  });
  /** showPause(true, {onResume, onRestart}) | showPause(false) */
  function showPause(on, cbs) { if (cbs) pauseCbs = { resume: cbs.onResume, restart: cbs.onRestart }; pause.classList.toggle('bw-hidden', !on); }

  // ---- M1.4: khung bộ phận (cyan) + panel COMPONENT ANALYSIS + gallery ảnh ----
  const pbox = el('div', 'bw-target bw-t-cy bw-above bw-hidden', st);
  const pboxB = el('div', 'bw-tb', pbox); for (let i = 0; i < 4; i++) el('i', '', pboxB);
  const pboxL = el('div', 'bw-tl', pbox);
  let pbState = null;
  function renderPartBox() {
    if (!pbState) { pbox.classList.add('bw-hidden'); return; }
    const r = pbState.rect;
    pbox.classList.remove('bw-hidden');
    pbox.style.transform = 'translate(' + Math.round(toX(r.x)) + 'px,' + Math.round(toY(r.y)) + 'px)';
    pbox.style.width = Math.max(40, Math.round(r.w / S)) + 'px';
    pbox.style.height = Math.max(30, Math.round(r.h / S)) + 'px';
    if (pboxL.textContent !== pbState.label) pboxL.textContent = pbState.label;
  }
  reTarget.push(renderPartBox);
  /** setPartBox(rect px màn hình | null, label) */
  function setPartBox(rect, label) { pbState = rect ? { rect, label: label || '' } : null; renderPartBox(); }

  const pboxes = [];
  for (let n = 0; n < 4; n++) {
    const box = el('div', 'bw-target bw-t-cy bw-hidden', st);
    const tb = el('div', 'bw-tb', box); for (let i = 0; i < 4; i++) el('i', '', tb);
    const lbl = el('div', 'bw-tl', box);
    pboxes.push({ box, lbl });
  }
  const PART_LBL_SIDE = { TRACKS: 'below', HATCH: 'above', 'ENGINE DECK': 'right', TURRET: 'left' };
  const PART_SIDES = ['above', 'below', 'left', 'right'];
  let pbMulti = [];
  function renderPartBoxes() {
    for (let i = 0; i < pboxes.length; i++) {
      const pb = pboxes[i], stt = pbMulti[i];
      if (!stt || !stt.rect) { pb.box.classList.add('bw-hidden'); continue; }
      const r = stt.rect;
      const dw = r.w / S, dh = r.h / S;
      const cx = toX(r.x) + dw / 2, cy = toY(r.y) + dh / 2;
      const w = Math.max(64, Math.min(150, dw)), h = Math.max(48, Math.min(110, dh));
      pb.box.classList.remove('bw-hidden', 'bw-above');
      for (const s of PART_SIDES) pb.box.classList.remove('bw-lbl-' + s);
      pb.box.classList.add('bw-lbl-' + (PART_LBL_SIDE[stt.label] || 'above'));
      pb.box.style.transform = 'translate(' + Math.round(cx - w / 2) + 'px,' + Math.round(cy - h / 2) + 'px)';
      pb.box.style.width = Math.round(w) + 'px';
      pb.box.style.height = Math.round(h) + 'px';
      const lab = stt.label || '';
      if (pb.lbl.textContent !== lab) pb.lbl.textContent = lab;
    }
  }
  reTarget.push(renderPartBoxes);
  /** setPartBoxes([{rect, label}, ...] | null) — up to 4 corner-bracket frames, clamped, labels on four sides */
  function setPartBoxes(list) { pbMulti = list || []; renderPartBoxes(); }

  const comp = el('div', 'bw-panel bw-comp bw-hidden', st);
  el('h3', '', comp, 'COMPONENT ANALYSIS');
  const compRows = el('div', '', comp);
  let compSig = '';
  /** showComponents([{name, state:'pending'|'analyzing'|'done', text}] | null) */
  function showComponents(rows) {
    const sig = rows ? JSON.stringify(rows) : '';
    if (sig === compSig) return; compSig = sig;
    comp.classList.toggle('bw-hidden', !rows);
    if (!rows) return;
    compRows.textContent = '';
    rows.forEach((r) => {
      const d = el('div', 'bw-cr bw-' + r.state, compRows);
      el('span', 'bw-cn', d, r.name);
      el('span', 'bw-ct', d, r.state === 'pending' ? '—' : r.state === 'analyzing' ? 'ANALYZING…' : r.text);
    });
  }

  const gal = el('div', 'bw-gallery bw-hidden', st);
  const preview = el('div', 'bw-preview bw-hidden', st);
  let prevTimer = 0;
  const photos = []; // M1.5: ảnh đã chụp {canvas, label, marks, fig} — dùng cho panel IMAGE REVIEW
  /** addPhoto(canvas, label, {marks}): ảnh mới phóng to ~1 s rồi nằm trong dải gallery. marks: [{center:{x,y}, bbox:{x0,y0,x1,y1}}] toạ độ chuẩn hoá 0..1 */
  function addPhoto(canvas, label, opts) {
    gal.classList.remove('bw-hidden');
    const url = canvas.toDataURL('image/jpeg', 0.85);
    const f = el('figure', 'bw-ph-new', gal);
    photos.push({ canvas, label, marks: (opts && opts.marks) || [], fig: f });
    const img = el('img', '', f); img.src = url; img.alt = label;
    el('figcaption', '', f, label);
    preview.textContent = '';
    const pi = el('img', '', preview); pi.src = url; pi.alt = label;
    el('div', 'bw-pcap', preview, 'IMG ' + String(gal.children.length).padStart(2, '0') + ' · ' + label);
    preview.classList.remove('bw-hidden');
    clearTimeout(prevTimer);
    prevTimer = setTimeout(() => { preview.classList.add('bw-hidden'); f.classList.remove('bw-ph-new'); }, 1100);
  }
  function clearPhotos(hideOnly) {
    gal.classList.add('bw-hidden'); preview.classList.add('bw-hidden');
    if (!hideOnly) { gal.textContent = ''; photos.length = 0; }
  }
  /** markPhoto(idx, 'defect'): viền đỏ cho thumbnail */
  function markPhoto(idx, kind) {
    const p = photos[idx]; if (!p) return;
    p.fig.classList.toggle('bw-defect', kind === 'defect');
  }
  const photoCount = () => photos.length;
  const photoMarks = (idx) => (photos[idx] ? photos[idx].marks : []);

  // ---- M1.5: panel IMAGE REVIEW — vẽ hoàn toàn theo state truyền vào mỗi frame (không CSS animation) ----
  const RW = 1076, RH = 605;
  const rev = el('div', 'bw-panel bw-review bw-hidden', st);
  const revHead = el('div', 'bw-rvh', rev);
  el('span', 'bw-rvt', revHead, 'IMAGE REVIEW');
  const revLbl = el('span', 'bw-rvl', revHead);
  const revCnt = el('span', 'bw-rvc', revHead);
  const revCv = el('canvas', 'bw-rvcv', rev); revCv.width = RW; revCv.height = RH;
  const rctx = revCv.getContext('2d');
  const rc = {};
  const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  /** showReview({idx,total,photo,scanP,result:null|'clear'|'defect',zoomP,label,conf,time} | null) */
  function showReview(s) {
    if (!s) { if (rc.vis !== 0) { rc.vis = 0; rev.classList.add('bw-hidden'); } return; }
    if (rc.vis !== 1) { rc.vis = 1; rev.classList.remove('bw-hidden'); }
    const cnt = 'SCAN ' + (s.idx + 1) + '/' + s.total;
    if (rc.cnt !== cnt) { rc.cnt = cnt; revCnt.textContent = cnt; }
    const lbl = 'IMG ' + String(s.photo + 1).padStart(2, '0') + ' · ' + (s.label || '');
    if (rc.lbl !== lbl) { rc.lbl = lbl; revLbl.textContent = lbl; }
    const p = photos[s.photo];
    const g = rctx;
    g.fillStyle = '#000'; g.fillRect(0, 0, RW, RH);
    const mk = p && p.marks && p.marks[0];
    const bb = mk && mk.bbox;
    const z = ease(s.zoomP || 0);
    let sc = 1, vx = 0, vy = 0;
    if (bb && z > 0) {
      sc = 1 + 2 * z; // crop ~3x
      const cx = mk.center ? mk.center.x : (bb.x0 + bb.x1) / 2, cy = mk.center ? mk.center.y : (bb.y0 + bb.y1) / 2;
      vx = Math.max(0, Math.min(1 - 1 / sc, (0.5 + (cx - 0.5) * z) - 0.5 / sc));
      vy = Math.max(0, Math.min(1 - 1 / sc, (0.5 + (cy - 0.5) * z) - 0.5 / sc));
    }
    const mx = (u) => (u - vx) * sc * RW, my = (v) => (v - vy) * sc * RH;
    if (p) {
      const iw = p.canvas.width, ih = p.canvas.height;
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(p.canvas, vx * iw, vy * ih, iw / sc, ih / sc, 0, 0, RW, RH);
    }
    const scanY = my(s.scanP || 0);
    // vùng chưa quét tối đi, vùng đã quét hơi sáng
    if ((s.scanP || 0) < 1) {
      g.fillStyle = 'rgba(11,12,14,0.5)'; g.fillRect(0, scanY, RW, RH - scanY);
      g.fillStyle = 'rgba(255,106,31,0.07)'; g.fillRect(0, 0, RW, Math.max(0, scanY));
    }
    // lưới cam mờ
    g.strokeStyle = 'rgba(255,106,31,0.16)'; g.lineWidth = 1; g.beginPath();
    for (let x = 0; x <= RW; x += 54) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, RH); }
    for (let y = 0; y <= RH; y += 54) { g.moveTo(0, y + 0.5); g.lineTo(RW, y + 0.5); }
    g.stroke();
    // vạch quét
    if ((s.scanP || 0) > 0 && (s.scanP || 0) < 1) {
      const gr = g.createLinearGradient(0, scanY - 40, 0, scanY);
      gr.addColorStop(0, 'rgba(255,106,31,0)'); gr.addColorStop(1, 'rgba(255,106,31,0.28)');
      g.fillStyle = gr; g.fillRect(0, scanY - 40, RW, 40);
      g.save(); g.shadowColor = '#ff6a1f'; g.shadowBlur = 12; g.strokeStyle = '#ff6a1f'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, scanY); g.lineTo(RW, scanY); g.stroke(); g.restore();
    }
    // khung đỏ quanh vết nứt khi vạch quét đi qua
    const t = s.time || 0;
    if (bb && (s.scanP || 0) >= bb.y0) {
      const pad = 8 * sc;
      const x = mx(bb.x0) - pad, y = my(bb.y0) - pad, w = (bb.x1 - bb.x0) * sc * RW + pad * 2, h = (bb.y1 - bb.y0) * sc * RH + pad * 2;
      const defect = s.result === 'defect';
      const on = defect || Math.floor(t * 6) % 2 === 0;
      if (on) {
        g.save(); g.strokeStyle = '#ff4b4b'; g.lineWidth = 3;
        if (defect) { g.shadowColor = '#ff4b4b'; g.shadowBlur = 14 + 8 * Math.sin(t * 8); }
        g.strokeRect(x, y, w, h);
        if (defect) { g.lineWidth = 1.5; g.strokeRect(x - 7, y - 7, w + 14, h + 14); }
        g.restore();
      }
    }
    // đường highlight hổ phách dọc vết nứt (thân + nhánh), vẽ dần theo traceP sau khi đã phát hiện
    if (s.result === 'defect' && mk && mk.lines && mk.lines.length && (s.traceP || 0) > 0) {
      const tp = ease(s.traceP);
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      g.shadowColor = '#ffb547'; g.shadowBlur = 16;
      for (const pass of [{ w: 9, c: 'rgba(255,181,71,0.35)' }, { w: 3.5, c: '#ffb547' }]) {
        g.strokeStyle = pass.c; g.lineWidth = pass.w;
        for (const line of mk.lines) {
          if (line.length < 2) continue;
          const seg = []; let tot = 0;
          for (let i = 1; i < line.length; i++) { const d = Math.hypot((line[i].x - line[i - 1].x) * RW, (line[i].y - line[i - 1].y) * RH); seg.push(d); tot += d; }
          let left = tot * tp;
          g.beginPath(); g.moveTo(mx(line[0].x), my(line[0].y));
          for (let i = 1; i < line.length && left > 0; i++) {
            const f = Math.min(1, left / Math.max(seg[i - 1], 1e-6));
            g.lineTo(mx(line[i - 1].x + (line[i].x - line[i - 1].x) * f), my(line[i - 1].y + (line[i].y - line[i - 1].y) * f));
            left -= seg[i - 1];
          }
          g.stroke();
        }
      }
      g.restore();
    }
    // nhãn góc ảnh
    g.font = '16px "JetBrains Mono", ui-monospace, Menlo, monospace'; g.textBaseline = 'top';
    g.fillStyle = 'rgba(11,12,14,0.8)'; g.fillRect(10, 10, 230, 26);
    g.fillStyle = '#ff6a1f'; g.fillText(lbl, 18, 15);
    if (s.result === 'clear') {
      g.save(); g.translate(RW / 2, RH / 2);
      g.font = 'bold 44px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const txt = 'NO STRUCTURAL ANOMALY', tw = g.measureText(txt).width;
      g.fillStyle = 'rgba(11,12,14,0.85)'; g.fillRect(-tw / 2 - 24, -42, tw + 48, 84);
      g.strokeStyle = '#8bd450'; g.lineWidth = 4; g.strokeRect(-tw / 2 - 24, -42, tw + 48, 84);
      g.fillStyle = '#8bd450'; g.fillText(txt, 0, 2); g.restore();
    } else if (s.result === 'defect') {
      const txt = (s.caption || 'HAIRLINE CRACK — L ROAD WHEEL ARM') + ' · CONF ' + (typeof s.conf === 'number' ? s.conf.toFixed(2) : s.conf);
      g.save(); g.font = 'bold 26px "JetBrains Mono", ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(txt).width;
      g.fillStyle = 'rgba(11,12,14,0.85)'; g.fillRect(RW / 2 - tw / 2 - 20, RH - 70, tw + 40, 48);
      g.strokeStyle = '#ff4b4b'; g.lineWidth = 2; g.strokeRect(RW / 2 - tw / 2 - 20, RH - 70, tw + 40, 48);
      g.fillStyle = '#ff4b4b'; g.fillText(txt, RW / 2, RH - 45); g.restore();
    }
  }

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
    setPartBox, setPartBoxes, showComponents, addPhoto, clearPhotos, markPhoto, showReview, photoCount, photoMarks,
  };
}
