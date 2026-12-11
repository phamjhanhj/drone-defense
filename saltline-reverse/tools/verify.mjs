// Kiểm tra nhanh contract giữa loader và bundle gốc (không cần browser).
// Chạy: node tools/verify.mjs   (từ thư mục saltline-reverse)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const bundle = resolve(here, '../../saltline/index.html');
const loader = resolve(here, '../src/loader.js');
const html = readFileSync(bundle, 'utf8');
const src = readFileSync(loader, 'utf8');

const tail = 'QC().catch(i=>bM(i&&i.stack||i));';
const checks = [
  ['bundle có <style>', /<style>[\s\S]*<\/style>/.test(html)],
  ['bundle có <script>', /<script>[\s\S]*<\/script>/.test(html)],
  ['bundle có đúng lệnh boot cuối', html.includes(tail)],
  ['loader dùng đúng lệnh boot đó', src.includes(tail)],
  ['loader trỏ đúng bundle gốc', src.includes("'../saltline/index.html'")],
];
for (const [name, ok] of checks) console.log(`${ok ? 'OK  ' : 'FAIL'}  ${name}`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
console.log(`bundle: ${(html.length / 1024 / 1024).toFixed(2)} MB`);
