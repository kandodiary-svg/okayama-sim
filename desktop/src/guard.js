'use strict';
/* ページの外へ出さない・余計な権限を渡さないための関門（Electron 公式の安全のチェックリスト 5・12・13・14・15・17） */
const { app, session, shell } = require('electron');
const { ORIGIN, TILE_HOST } = require('./content');

const ALLOWED_PERMISSIONS = new Set(['fullscreen', 'pointerLock', 'keyboardLock', 'clipboard-sanitized-write']);

function parse(url) {
  try { return new URL(url); } catch { return null; }
}

/* 独自の URL（okasim:）の origin は Node の URL では "null" になるので、スキームとホストで比べる */
function isGameUrl(url) {
  const u = parse(url);
  return !!u && u.protocol === 'okasim:' && u.host === 'game' && !u.username && !u.password;
}

function isTrustedFrame(frame) {
  return !!frame && frame.origin === ORIGIN && frame.parent === null;
}

function install(manifest, log) {
  const links = new Set(manifest.externalHosts);

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', (event) => { if (!isGameUrl(event.url)) { event.preventDefault(); openOutside(event.url); } });
    contents.on('will-frame-navigate', (event) => { if (!isGameUrl(event.url) && event.url !== 'about:blank') event.preventDefault(); });
    contents.on('will-redirect', (event) => { if (!isGameUrl(event.url)) event.preventDefault(); });
    contents.on('will-attach-webview', (event) => event.preventDefault());
    contents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  });

  /* 出典などのリンクは、ゲームの中に書いてある相手（https だけ）に限って、いつものブラウザで開く */
  function openOutside(url) {
    const u = parse(url);
    if (!u || u.protocol !== 'https:' || u.username || u.password || u.port || !links.has(u.hostname)) { log.warn('blocked link', String(url).slice(0, 200)); return; }
    setImmediate(() => { shell.openExternal(u.toString()).catch((e) => log.warn('openExternal', e.message)); });
  }

  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((contents, permission, done, details) => {
    done(ALLOWED_PERMISSIONS.has(permission) && isGameUrl(details.requestingUrl || contents.getURL()));
  });
  ses.setPermissionCheckHandler((_contents, permission, origin) => ALLOWED_PERMISSIONS.has(permission) && isGameUrl(origin));
  ses.setDevicePermissionHandler(() => false);

  /* 外への通信は、地理院タイルだけ通す。okasim: は対象にしない（対象にすると、街のデータを読むたびに本体側の JavaScript を通って遅くなる） */
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*', 'ftp://*/*', 'file://*/*'] }, (details, done) => {
    const u = parse(details.url), tiles = !!u && u.origin === TILE_HOST && details.method === 'GET';
    if (!tiles) log.warn('blocked request', details.url.slice(0, 200));
    done({ cancel: !tiles });
  });

  /* ダウンロードは、ゲームが作ったもの（セーブの書き出しなど blob:）だけ */
  ses.on('will-download', (event, item) => {
    if (!item.getURL().startsWith(`blob:${ORIGIN}/`)) { event.preventDefault(); log.warn('blocked download'); }
  });
}

/* IPC は、ゲームの一番外側のページから来たものだけ受け付ける */
function handler(fn, log) {
  return (event, ...args) => {
    if (!isTrustedFrame(event.senderFrame)) { log.warn('blocked ipc'); throw new Error('forbidden'); }
    return fn(...args);
  };
}

module.exports = { install, handler, isGameUrl, isTrustedFrame, openable: ALLOWED_PERMISSIONS };
