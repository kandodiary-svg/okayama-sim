'use strict';
/* GitHub Releases に載せる説明を作る: node scripts/release-notes.js <版> <配布ファイルのフォルダー>
   その版で変わった所は docs/CHANGES_WINDOWS.md の「## <版>」の下に書く */
const fs = require('node:fs');
const path = require('node:path');
const { describe } = require('./release-link');

const [version, dir] = process.argv.slice(2);
const d = describe(version, dir), mb = (n) => `約 ${Math.round(n / 1e6).toLocaleString('ja-JP')} MB`;
const all = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'CHANGES_WINDOWS.md'), 'utf8').replace(/\r\n/g, '\n').split(/^## /m).slice(1);
const mine = all.find((s) => s.split('\n')[0].trim().split(/\s/)[0] === version);
console.log(`岡山の街を、電車・バス・車・ヘリコプター・徒歩で動けるシミュレーターの Windows 版です。インターネットにつながっていなくても遊べます。

## ダウンロード

| | ファイル | 大きさ |
|---|---|---|
| **ふつうのパソコン（まずはこちら）** | [OkayamaSimulator-${version}-x64-setup.exe](${d.x64.url}) | ${mb(d.x64.size)} |
| インストールせずに使う（ZIP） | [OkayamaSimulator-${version}-x64-portable.zip](${d.portable.url}) | ${mb(d.portable.size)} |
| Snapdragon などの ARM のパソコン | [OkayamaSimulator-${version}-arm64-setup.exe](${d.arm64.url}) | ${mb(d.arm64.size)} |

Windows 10・11（64bit）。メモリーは 16GB 以上をおすすめします。

> 初めて開く時に「Windows によって PC が保護されました」と出ることがあります。無料で配っていて、有料の電子署名を付けていないためです。このページから受け取った物なら、「詳細情報」→「実行」で始められます。くわしくは[遊び方の手引き](https://github.com/kandodiary-svg/okayama-sim/blob/main/docs/WINDOWS.md)へ。

## 変わった所

${mine ? mine.split('\n').slice(1).join('\n').trim() : '細かい改善です。'}

<details><summary>ファイルの検査値（SHA-256）</summary>

\`\`\`
${fs.readFileSync(path.join(dir, 'SHA256SUMS.txt'), 'utf8').trim()}
\`\`\`
</details>`);
