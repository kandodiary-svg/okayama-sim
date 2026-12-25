'use strict';
/* ゲームの中身を okasim://game/ で出す。
   file:// は使わない（Electron の安全のための推奨 18）。registerSource なので、読み込みは Electron の本体側の JavaScript を通らず、
   本体の処理が混んでいても遅くならない。ここに並べたフォルダーの外のファイルは読めない。 */
const { protocol } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const SCHEME = 'okasim';
const HOST = 'game';
const ORIGIN = `${SCHEME}://${HOST}`;
const { DATA_DIRS } = require('./dirs');
/* 通信してよい外部の相手は国土地理院の地図だけ（収録範囲の外を走る時の道路・建物の輪郭。つながらなくても遊べる） */
const TILE_HOST = 'https://cyberjapandata.gsi.go.jp';

function registerScheme() {
  protocol.registerSchemesAsPrivileged([{
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true },
  }]);
}

function csp(inlineHashes) {
  return [
    "default-src 'none'",
    `script-src 'self' ${inlineHashes.map((h) => `'${h}'`).join(' ')}`.trim(),
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' data: blob: ${TILE_HOST}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "frame-src 'self'",
    "frame-ancestors 'self'",
  ].join('; ');
}

function readManifest(generatedRoot) {
  return JSON.parse(fs.readFileSync(path.join(generatedRoot, 'desktop', 'manifest.json'), 'utf8'));
}

function serve(roots, modelsDir) {
  const manifest = readManifest(roots.generated);
  manifest.rawData = fs.existsSync(path.join(roots.generated, 'desktop', 'raw-data.txt'));
  const headers = {
    'Content-Security-Policy': csp(manifest.inlineScripts),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
  const directory = (root, extra) => ({ type: 'directory', root, headers, ...extra });
  /* 配布版の flight は 1 つのファイルにまとめてある（scripts/pack.js） */
  const at = (name) => { const packed = path.join(roots.repo, `${name}.asar`); return name === 'flight' && fs.existsSync(packed) ? packed : path.join(roots.repo, name); };
  const routes = DATA_DIRS.map((name) => ({ match: { host: HOST, path: `/${name}/` }, source: directory(at(name)) }));
  routes.push({ match: { host: HOST, path: '/usermodels/' }, source: directory(modelsDir) });
  routes.push({ match: { host: HOST }, source: directory(roots.generated, { index: 'index.html' }) });
  protocol.registerSource(SCHEME, { routes });
  return manifest;
}

module.exports = { SCHEME, HOST, ORIGIN, DATA_DIRS, TILE_HOST, registerScheme, serve, csp };
