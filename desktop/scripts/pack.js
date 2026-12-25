'use strict';
/* ヘリ・飛行機で飛ぶ範囲のデータ（flight/ の 1 万 1 千個ほどの小さなファイル）を、1 つの flight.asar にまとめる。
   小さなファイルのままだと、入れる時・更新する時・消す時に、1 個ずつの書き込みとウイルス検査で何分もかかる。
   アプリからは、まとめたまま 1 個ずつ読める（中身は変えない）。 */
const asar = require('@electron/asar');
const fs = require('node:fs');
const path = require('node:path');

const SKIP = (rel) => /\.md$/i.test(rel) || rel === 'index.html' || rel === 'actest.html';

async function pack(from, to) {
  const names = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, e.name); if (e.isDirectory()) { names.push(p); walk(p); } else if (e.isFile() && !SKIP(path.relative(from, p).replace(/\\/g, '/'))) names.push(p); } }; walk(from);
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.rmSync(to, { force: true }); asar.uncache(to);
  await asar.createPackageFromFiles(from, to, names);
  const files = names.filter((n) => fs.statSync(n).isFile()), listed = asar.listPackage(to, { isPack: false }).length;
  if (listed !== names.length) throw new Error(`flight.asar: ${names.length} のはずが ${listed}`);
  for (const f of [files[0], files[files.length >> 1], files[files.length - 1]]) if (!asar.extractFile(to, path.relative(from, f)).equals(fs.readFileSync(f))) throw new Error(`flight.asar: ${f} が違います`);
  console.log(`flight.asar: ${files.length} files, ${(fs.statSync(to).size / 1e6).toFixed(0)} MB`);
}

module.exports = { pack, SKIP };
if (require.main === module) pack(path.join(__dirname, '..', '..', 'flight'), path.join(__dirname, '..', '.raw', 'flight.asar')).catch((e) => { console.error(e); process.exit(1); });
