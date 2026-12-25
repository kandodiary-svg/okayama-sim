'use strict';
/* 自分で作った 3D モデル（Blender の GLB など）の置き場。models フォルダーの中の、1 段目のフォルダーごとに model.json と .glb を置く。
   ここでは一覧を作るだけで、中身の確かめと場面への配置はゲーム本体（ModelKit）が行う。 */
const fs = require('node:fs');
const path = require('node:path');

const NAME = /^[\w\-.]{1,60}$/;
const MAX_JSON = 256 * 1024;

const README = `自分で作った 3D モデルを街に置くフォルダーです。

1. この中に、英数字の名前のフォルダーを作ります（例: my-shop）
2. Blender で「ファイル → エクスポート → glTF 2.0 (.glb)」で書き出した物を、その中に置きます
3. 同じ所に model.json を作ります。いちばん短い例:

{
  "file": "my-shop.glb",
  "name": "わたしの店",
  "kind": "building",
  "place": [{ "lat": 34.6655, "lon": 133.9195, "heading": 90 }]
}

くわしい書き方: https://github.com/kandodiary-svg/okayama-sim/blob/main/docs/MODELS.md
`;

function ensureModelsFolder(dir, log) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const readme = path.join(dir, 'はじめにお読みください.txt');
    if (!fs.existsSync(readme)) fs.writeFileSync(readme, '\ufeff' + README.replace(/\n/g, '\r\n'));
  } catch (e) { log.warn('models folder', e.message); }
}

function listModels(dir, log) {
  const out = [];
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (!e.isDirectory() || !NAME.test(e.name) || e.name.startsWith('.')) continue;
    const file = path.join(dir, e.name, 'model.json');
    try {
      if (!fs.existsSync(file)) continue;
      if (fs.statSync(file).size > MAX_JSON) throw new Error('model.json が大きすぎます');
      const def = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\ufeff/, ''));
      out.push({ id: `user/${e.name}`, base: `usermodels/${e.name}/`, def });
    } catch (err) { log.warn('model', e.name, err.message); out.push({ id: `user/${e.name}`, base: `usermodels/${e.name}/`, error: err.message }); }
    if (out.length >= 200) break;
  }
  return out;
}

module.exports = { listModels, ensureModelsFolder };
