#!/usr/bin/env node
// Bundle BORDER WATCH thành MỘT file: border-watch/dist/index.html
// (JS của game + three.js + addons + hud.css đều inline, không cần import map hay file nào khác).
//
//   node border-watch/build.mjs            # bản minify
//   node border-watch/build.mjs --dev      # không minify, kèm sourcemap inline (dễ debug)
//
// Serve:  python3 -m http.server 8765 --bind 127.0.0.1 --directory border-watch/dist
// (hoặc mở thẳng file dist/index.html bằng trình duyệt — không cần server)
//
// M2.1: index.html vẫn inline, nhưng game nạp thêm dist/assets/** (manifest.json + models/textures/hdri) bằng URL
// tương đối `assets/...` → phải serve qua http. build.mjs KHÔNG đụng tới dist/assets/ (tạo bằng
// `node tools/prep-assets.mjs` + `node tools/fetch-polyhaven.mjs`). Mở bằng file:// vẫn chạy (không asset, fallback procedural).
// Cần Node ≥18. esbuild được tải qua `npx` lần đầu (cache về ~/.npm), không thêm package.json.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ESBUILD = 'esbuild@0.25.10';
const HERE = dirname(fileURLToPath(import.meta.url));
const NODE_MODULES = resolve(HERE, '../fresh-map/node_modules'); // nơi có `three`
const DIST = join(HERE, 'dist');
const dev = process.argv.includes('--dev');

// 1) Bundle JS: main.js + mọi import (three, three/addons/...) → một chuỗi ESM.
const bundle = (entry) => {
const args = [
  '--yes', ESBUILD,
  join(HERE, entry),
  '--bundle', '--format=esm', '--target=es2022', '--log-level=warning',
  '--legal-comments=none',
  // three ở fresh-map/node_modules không có package.json → map thẳng như import map trong index.html
  `--alias:three=${join(NODE_MODULES, 'three/build/three.module.js')}`,
  `--alias:three/addons=${join(NODE_MODULES, 'three/examples/jsm')}`,
  ...(dev ? ['--sourcemap=inline'] : ['--minify']),
];
const command = process.platform === 'win32' ? process.execPath : 'npx';
const commandArgs = process.platform === 'win32'
  ? [resolve(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js'), ...args]
  : args;
return execFileSync(command, commandArgs, {
  cwd: HERE,
  env: { ...process.env, NODE_PATH: NODE_MODULES }, // để esbuild resolve "three" ở fresh-map/node_modules
  maxBuffer: 64 * 1024 * 1024,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
});
};
const js = bundle('src/main.js');

// 2) Lắp HTML: lấy index.html, thay <link hud.css> bằng <style> inline,
//    bỏ import map, thay <script src=main.js> bằng script inline.
const css = readFileSync(join(HERE, 'src/ui/hud.css'), 'utf8');
let html = readFileSync(join(HERE, 'index.html'), 'utf8');

const replaceOnce = (re, to, what) => {
  if (!re.test(html)) throw new Error(`build: could not find ${what} in index.html`);
  html = html.replace(re, () => to); // hàm thay thế để `$` trong JS/CSS không bị hiểu là pattern
};
const safe = (s, tag) => s.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`);

replaceOnce(/<link[^>]*hud\.css[^>]*>/, `<style data-bw-hud>\n${safe(css, 'style')}\n</style>`, '<link hud.css>');
replaceOnce(/<script type="importmap">[\s\S]*?<\/script>\s*/, '', 'import map');
replaceOnce(/<script type="module" src="\.\/src\/main\.js"><\/script>/,
  `<script type="module">\n${safe(js, 'script')}\n</script>`, '<script src=main.js>');
html = html.replace(/<!--[\s\S]*?-->\s*/g, '');

mkdirSync(DIST, { recursive: true });
const out = join(DIST, 'index.html');
writeFileSync(out, html);
console.log(`build: ${out}  (${(statSync(out).size / 1024).toFixed(0)} KB${dev ? ', dev' : ''})`);

// 3) GATE 3 asset viewer: viewer.html + src/viewer.js -> dist/viewer.html (game output above is untouched)
{
  const vjs = bundle('src/viewer.js');
  let vh = readFileSync(join(HERE, 'viewer.html'), 'utf8');
  vh = vh.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
  const tag = '<script type="module" src="./src/viewer.js"></script>';
  if (!vh.includes(tag)) throw new Error('build: viewer.html script tag not found');
  vh = vh.replace(tag, () => `<script type="module">\n${safe(vjs, 'script')}\n</script>`);
  const vout = join(DIST, 'viewer.html');
  writeFileSync(vout, vh);
  console.log(`build: ${vout}  (${(statSync(vout).size / 1024).toFixed(0)} KB)`);
}
