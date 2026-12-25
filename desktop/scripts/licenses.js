'use strict';
/* 出典とライセンスの画面を、リポジトリの中の記録から作る（同じ内容を 2 か所に書かないため） */
const fs = require('node:fs');
const path = require('node:path');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const link = (url) => `<a href="${url}" target="_blank" rel="noreferrer">${url}</a>`;
function inline(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/(^|[\s（(・—])(https:\/\/[\w./?=&%#+~:-]+[\w/])/g, (_m, a, u) => a + link(u));
}
function markdown(text) {
  const out = []; let list = false, table = false, pre = false;
  const end = () => { if (list) out.push('</ul>'); if (table) out.push('</table>'); list = table = false; };
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (line.startsWith('```')) { end(); out.push(pre ? '</pre>' : '<pre>'); pre = !pre; continue; }
    if (pre) { out.push(esc(line)); continue; }
    if (/^#+ /.test(line)) { end(); out.push(`<h3>${inline(line.replace(/^#+ /, ''))}</h3>`); } else if (/^- /.test(line)) { if (!list) { end(); out.push('<ul>'); list = true; } out.push(`<li>${inline(line.slice(2))}</li>`); } else if (/^\|/.test(line)) {
      if (/^\|[\s|:-]+\|?$/.test(line)) continue; if (!table) { end(); out.push('<table>'); table = true; }
      out.push(`<tr>${line.replace(/^\||\|$/g, '').split('|').map((c) => `<td>${inline(c.trim())}</td>`).join('')}</tr>`);
    } else if (line.trim()) { end(); out.push(`<p>${inline(line)}</p>`); } else end();
  }
  end(); return out.join('\n');
}

function html(repo, here) {
  const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
  const readme = read('README.md'), from = readme.indexOf('## 出典とライセンス');
  if (from < 0) throw new Error('README.md の「出典とライセンス」が見つかりません');
  const game = read('index.html').match(/<p style="margin:0 0 4px"><b[^>]*>出典（実際のデータ）[\s\S]*?<ul[^>]*>([\s\S]*?)<\/ul>/);
  if (!game) throw new Error('index.html の出典の一覧が見つかりません');
  const list = game[1].replace(/ style="[^"]*"/g, '')
    .replace(/新幹線の走行音・高速時の轟音・「まもなく到着」のチャイムは制作者が用意した音源（出典・ライセンスを確認中）。/, 'Windows 版の新幹線の走行音・高速時の轟音も上記の CC0 の録音で、「まもなく到着」のチャイムはこのゲームのために作ったもの。');
  if (list.includes('確認中')) throw new Error('出典の一覧に「確認中」の素材が残っています。収録してよいか確かめてください');
  const parts = [
    ['地図・建物・3D モデル・写真', markdown(readme.slice(from).split('\n').slice(1).join('\n').replace(/同梱ファイルが読めない時だけ cdnjs から読む/, 'Windows 版は同梱ファイルだけを使う'))],
    ['車両・音・時刻表・そのほか', `<ul>${list}</ul>`],
    ['JR 在来線（広域）・新幹線の延長', markdown(read('JR_WEST.md').split('\n').filter((l) => /^- (鉄道データ|地形)/.test(l)).join('\n') + '\n' + read('SHINKANSEN_EXTENSION.md').split('\n').filter((l) => /^- (延伸部分|地形と)/.test(l)).join('\n'))],
    ['生活モードの 3D モデル', markdown(read('data/life/SOURCES.md').split('\n').slice(1).join('\n'))],
    ['生活モードの BGM', '<p>Windows 版の 2 曲（昼・夕方から夜）は、このゲームのために計算で作ったオリジナルです（desktop/scripts/bgm.js）。録音は使っていません。</p>'],
    ['バスの上級者モードの音', markdown(read('sfx/CREDITS_bx.md').split('\n').slice(1).join('\n'))],
    ['駅の部品と質感', markdown(read('textures/pbr/NOTICE.md').split('\n').slice(1).join('\n'))],
    ['書体（DotGothic16）', `<pre>${esc(read('fonts/OFL-DotGothic16.txt'))}</pre>`],
    ['プログラム', `<p>ゲーム独自のプログラム: The Unlicense（パブリックドメイン）</p><pre>${esc(read('LICENSE'))}</pre><p>three.js r128 — MIT License, Copyright © 2010-2021 three.js authors</p><p>Electron — MIT License, Copyright (c) Electron contributors / Copyright (c) 2013-2020 GitHub Inc.（全文と Chromium などの部品のライセンスは、アプリのフォルダーの LICENSE.electron.txt と LICENSES.chromium.html）</p><p>electron-updater — MIT License, Copyright (c) 2015 Loopline Systems</p><pre>${esc(MIT)}</pre>`],
  ];
  return fs.readFileSync(path.join(here, 'ui', 'licenses.src.html'), 'utf8').replace('<!--BODY-->', () => `<p>このゲームは、下の方々のデータと素材で作られています。データ・素材は、それぞれのライセンスに従います。</p>\n${parts.map(([t, b]) => `<h2>${t}</h2>\n${b}`).join('\n')}`);
}
const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

module.exports = { html };
