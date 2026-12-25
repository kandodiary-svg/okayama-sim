'use strict';
/* 新しい版の確認と更新（GitHub Releases）。確認だけ自動で行い、受け取り（約 1GB）と入れ替えは利用者がボタンを押した時だけ。
   ポータブル版は自分を書き換えないので、新しい版の案内だけ出す。 */
const { app } = require('electron');

function createUpdates({ portable, log, send, beforeInstall }) {
  const supported = app.isPackaged && !process.env.OKASIM_NO_UPDATE;
  const state = { phase: 'idle', version: '', percent: 0, message: '', portable, supported };
  let updater = null;
  const push = (patch) => { Object.assign(state, patch); send({ ...state }); return { ...state }; };

  function get() {
    if (updater) return updater;
    /* ARM のパソコンで x64 版が動いている時は、更新で ARM 用を受け取る（electron-updater は process.arch の名前が入ったファイルを選ぶ） */
    if (app.runningUnderARM64Translation) Object.defineProperty(process, 'arch', { value: 'arm64' });
    updater = require('electron-updater').autoUpdater;
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = false;
    updater.allowDowngrade = false;
    updater.allowPrerelease = false;
    updater.logger = { info: (m) => log.info('update', m), warn: (m) => log.warn('update', m), error: (m) => log.warn('update', m), debug: () => {} };
    updater.on('update-available', (i) => push({ phase: 'available', version: String(i.version) }));
    updater.on('update-not-available', () => push({ phase: 'latest' }));
    updater.on('download-progress', (p) => push({ phase: 'downloading', percent: Math.round(p.percent) }));
    updater.on('update-downloaded', (i) => push({ phase: 'ready', version: String(i.version), percent: 100 }));
    updater.on('error', (e) => push({ phase: 'error', message: friendly(e) }));
    return updater;
  }
  function friendly(e) {
    const m = String((e && e.message) || e);
    if (/ENOTFOUND|ERR_INTERNET|ERR_NAME|ERR_NETWORK|ETIMEDOUT|ECONN/i.test(m)) return 'インターネットにつながっていないため、確認できませんでした。';
    if (/404|latest\.yml/i.test(m)) return '公開されている版がまだありません。';
    return '確認できませんでした。時間をおいてもう一度お試しください。';
  }

  async function check() {
    if (!supported) return push({ phase: 'unsupported' });
    if (['checking', 'downloading', 'ready'].includes(state.phase)) return { ...state };
    push({ phase: 'checking', message: '' });
    try { await get().checkForUpdates(); } catch (e) { push({ phase: 'error', message: friendly(e) }); }
    return { ...state };
  }
  async function download() {
    if (!supported || portable || state.phase !== 'available') return { ...state };
    push({ phase: 'downloading', percent: 0 });
    get().downloadUpdate().catch((e) => push({ phase: 'error', message: friendly(e) }));
    return { ...state };
  }
  function install() {
    if (!supported || portable || state.phase !== 'ready') return false;
    beforeInstall();
    setImmediate(() => get().quitAndInstall(false, true));
    return true;
  }
  return { state: () => ({ ...state }), check, download, install };
}

module.exports = { createUpdates };
