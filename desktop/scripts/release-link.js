'use strict';
/* 公開した版のダウンロードのリンク（data/windows/latest.json）を書く。ブラウザ版のメニューと、ダウンロードのページが読む
     node scripts/release-link.js <版> <配布ファイルのフォルダー> <書く場所> */
const fs = require('node:fs');
const path = require('node:path');

function describe(version, dir, now = new Date()) {
  const base = `https://github.com/kandodiary-svg/okayama-sim/releases/download/v${version}/`;
  const sums = new Map(fs.readFileSync(path.join(dir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/).reverse()));
  const one = (name) => { if (!sums.has(name)) throw new Error(`${name} の検査値がありません`); return { url: base + name, size: fs.statSync(path.join(dir, name)).size, sha256: sums.get(name) }; };
  return { version, date: now.toISOString().slice(0, 10), page: `https://github.com/kandodiary-svg/okayama-sim/releases/tag/v${version}`,
    x64: one(`OkayamaSimulator-${version}-x64-setup.exe`), arm64: one(`OkayamaSimulator-${version}-arm64-setup.exe`), portable: one(`OkayamaSimulator-${version}-x64-portable.zip`) };
}

module.exports = { describe };
if (require.main === module) {
  const [version, dir, to] = process.argv.slice(2);
  fs.writeFileSync(to, JSON.stringify(describe(version, dir), null, 1) + '\n'); console.log(fs.readFileSync(to, 'utf8'));
}
