/**
 * export-assets.mjs — chạy Saltline trong Chrome headless và export asset ra JSON.
 * Chạy: node tools/export-assets.mjs  (từ thư mục saltline-reverse)
 * Kết quả: assets/<name>.json (geometry + material + texture PNG dataURL).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const workspace = resolve(here, '..');
const project = resolve(workspace, '..');
const outDir = resolve(workspace, 'assets');
const PORT = 8766, CDP = 9223;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// Whitelist prop có trong Saltline; script sẽ tự bỏ cái không tồn tại.
const PROPS = [
  ['barrel', { seed: 7, color: 'blue' }],
  ['crate_wood', { seed: 3 }],
  ['pallet_stack', { seed: 2 }],
  ['forklift', { seed: 6, forksUp: 0.3 }],
  ['jersey_barrier', { seed: 11 }],
  ['traffic_cone', { seed: 21 }],
  ['ibc_tote', { seed: 14 }],
  ['light_mast', { seed: 71 }],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: project, stdio: 'ignore' });
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
  `--remote-debugging-port=${CDP}`, `--user-data-dir=/tmp/sl-export-chrome`,
  '--window-size=1280,720', `http://127.0.0.1:${PORT}/saltline-reverse/?q=low&nohud=1`,
], { stdio: 'ignore' });

let ws;
try {
  let page = null;
  for (let i = 0; i < 90 && !page; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
      page = list.find((p) => p.url.includes('saltline-reverse'));
    } catch { /* chờ Chrome lên */ }
    if (!page) await sleep(1000);
  }
  if (!page) throw new Error('Không kết nối được Chrome CDP');

  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  await ws.send(JSON.stringify({ id: 999, method: 'Page.bringToFront' }));
  let id = 0;
  const waiters = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id === 999) return;
    if (m.id && waiters.has(m.id)) { waiters.get(m.id)(m); waiters.delete(m.id); }
  };
  const send = (method, params = {}) => new Promise((res) => {
    const n = ++id; waiters.set(n, res);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };

  let ready = false;
  for (let i = 0; i < 90; i++) {
    ready = await evaluate('window.__ready === true');
    if (ready) break;
    await sleep(1000);
  }
  if (!ready) throw new Error(`Boot không xong: ${JSON.stringify(await evaluate('window.__errors'))}`);

  mkdirSync(outDir, { recursive: true });
  const names = await evaluate('window.__exportPropNames()');
  console.log(`props có sẵn (${names.length}): ${names.slice(0, 30).join(', ')}...`);

  const jobs = [["__exportObject(__G.scene.getObjectByName('crane'), 'crane')", 'crane']].concat(
    PROPS.filter(([n]) => names.includes(n)).map(([n, opts]) => [
      `__exportObject(__G.props.build(${JSON.stringify(n)}, ${JSON.stringify(opts)}), ${JSON.stringify(n)})`, n,
    ]),
  );

  for (const [expr, name] of jobs) {
    const payload = await evaluate(expr);
    if (!payload || !payload.meshes?.length) { console.log(`SKIP ${name} (không có mesh)`); continue; }
    writeFileSync(resolve(outDir, `${name}.json`), JSON.stringify(payload));
    const tris = payload.meshes.reduce((s, m) => s + (m.geometry.index ? m.geometry.index.length / 3 : (m.geometry.attributes.position?.array.length || 0) / 9), 0);
    const tex = payload.meshes.reduce((s, m) => s + Object.keys((m.material && !Array.isArray(m.material) ? m.material.maps : {}) || {}).length, 0);
    console.log(`OK   ${name}: ${payload.meshes.length} mesh, ${Math.round(tris)} tris, ${tex} texture`);
  }
  console.log(`Xuất xong vào ${outDir}`);
} catch (e) {
  console.error('[export] failed:', e);
  process.exitCode = 1;
} finally {
  if (ws) ws.close();
  chrome.kill('SIGTERM');
  server.kill('SIGTERM');
}
