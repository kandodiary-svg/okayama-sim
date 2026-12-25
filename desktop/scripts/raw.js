'use strict';
/* 街の形のデータ（data/*.txt）を、ほどいた形にして desktop/.raw に置く。
   ブラウザ版は通信量を減らすため「deflate で縮めて base64 の文字にした物」を置いていて、読むたびに 1 文字ずつ戻している。
   Windows 版はパソコンの中のファイルなので、その仕事を作る時に済ませておく（中身は 1 バイトも変わらない）。 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { promisify } = require('node:util');
const inflate = promisify(zlib.inflate);

async function unpack(from, to) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(path.join(to, 'data'), { recursive: true }); fs.mkdirSync(path.join(to, 'desktop'), { recursive: true });
  const files = fs.readdirSync(from).filter((f) => f.endsWith('.txt')), sizes = new Map();
  for (const f of Object.values(JSON.parse(fs.readFileSync(path.join(from, 'scene.json'), 'utf8')).files)) if (f && f.file && f.raw) sizes.set(f.file, f.raw);
  let inBytes = 0, outBytes = 0, checked = 0, next = 0; const differ = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < files.length) {
      const f = files[next++], src = await fs.promises.readFile(path.join(from, f), 'latin1');
      const raw = await inflate(Buffer.from(src, 'base64'));
      /* 中身の検査値（Adler-32）は inflate が確かめる。目録（scene.json）の大きさは目安の値なので、大きく違う時だけ止める */
      if (sizes.has(f)) { const d = Math.abs(sizes.get(f) - raw.length); if (d > raw.length * 0.02) throw new Error(`${f}: ほどいた大きさが違います（${raw.length}、目録は ${sizes.get(f)}）`); if (d) differ.push(f); else checked++; }
      await fs.promises.writeFile(path.join(to, 'data', f), raw); inBytes += src.length; outBytes += raw.length;
    }
  }));
  fs.writeFileSync(path.join(to, 'desktop', 'raw-data.txt'), 'data/*.txt は、ほどいた形で入っています（scripts/raw.js）\n');
  console.log(`.raw: ${files.length} files, ${(inBytes / 1e6).toFixed(0)} MB → ${(outBytes / 1e6).toFixed(0)} MB, 目録と同じ大きさ ${checked}${differ.length ? `、目録と少し違う（元のデータのまま）: ${differ.join(', ')}` : ''}`);
}

module.exports = { unpack };
if (require.main === module) unpack(path.join(__dirname, '..', '..', 'data'), path.join(__dirname, '..', '.raw')).catch((e) => { console.error(e); process.exit(1); });
