'use strict';
/* 置き場所の決まり。
   - 導入版: 設定・セーブは %APPDATA%\OkayamaSimulator（アプリの更新・上書きインストールでは触らない場所）
   - ポータブル版: exe と同じフォルダーに portable.txt がある時は、そのフォルダーの UserData に置く（USB メモリなどで持ち運べる）
   - 開発中（npm start）: %APPDATA%\OkayamaSimulator-dev */
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const FOLDER = 'OkayamaSimulator';

function portableRoot() {
  if (!app.isPackaged) return null;
  const dir = path.dirname(app.getPath('exe'));
  return fs.existsSync(path.join(dir, 'portable.txt')) ? dir : null;
}

function resolveUserData() {
  const forced = process.env.OKASIM_USER_DATA;   // 自動テスト用（別の場所で試し、利用者のセーブに触れない）
  if (forced && path.isAbsolute(forced)) return forced;
  const portable = portableRoot();
  if (portable) return path.join(portable, 'UserData');
  return path.join(app.getPath('appData'), app.isPackaged ? FOLDER : FOLDER + '-dev');
}

/* ゲーム本体（HTML・JS・データ）の場所。配布版は resources\game、開発中はリポジトリと desktop/.gen */
function contentRoots() {
  if (app.isPackaged) {
    const root = path.join(process.resourcesPath, 'game');
    return { generated: root, repo: root };
  }
  const desktop = path.join(__dirname, '..');
  return { generated: path.join(desktop, '.gen'), repo: path.join(desktop, '..') };
}

module.exports = { resolveUserData, portableRoot, contentRoots };
