'use strict';
/* 岡山シミュレーター（Windows 版）の入口。
   ゲーム本体（okaden.js・データ）はブラウザ版と同じ物を、パソコンの中のファイルから読む。ここは窓・保存・安全・更新だけを受け持つ。 */
const { app, BrowserWindow, Menu, dialog, ipcMain, powerSaveBlocker, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { resolveUserData, portableRoot, contentRoots } = require('./paths');
const content = require('./content');
const guard = require('./guard');
const { createLog } = require('./log');
const { SaveStore } = require('./store');
const { Settings, SIZES } = require('./settings');
const { createUpdates } = require('./updates');
const { listModels, ensureModelsFolder } = require('./models');

const TITLE = '岡山シミュレーター';
const behind = !!process.env.OKASIM_BEHIND;   // 自動テスト用（ほかの作業のじゃまをしないよう、画面の右の外に開き、入力を取らない）
const MIN = [960, 540];   // これより小さいと、計器やボタンが重なる（画面の拡大率を掛ける前の大きさ）
app.enableSandbox();
app.setPath('userData', resolveUserData());
app.setAppUserModelId('jp.okayama-sim.desktop');
/* 街の形を持つため、JavaScript の記憶の上限を 4GB まで使えるようにする（主記憶が 8GB のパソコンでは、既定の上限 2GB だと読み込みの途中で止まる） */
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096 --expose-gc');
/* ノートパソコンで GPU が 2 つある時は、速い方を使う */
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (behind) app.commandLine.appendSwitch('mute-audio');   // 試験の間は、スピーカーから音を出さない（ゲームの中の音の計算は動く）
content.registerScheme();

if (!app.requestSingleInstanceLock()) { app.quit(); } else { start(); }

function start() {
  const userData = app.getPath('userData');
  const log = createLog(path.join(userData, 'logs'));
  const modelsDir = path.join(userData, 'models');
  const settings = new Settings(userData, log);
  const store = new SaveStore(path.join(userData, 'saves'), app.getVersion(), log);
  const portable = !!portableRoot();
  let win = null, splash = null, manifest = null, perfFile = null, gpu = null, crashes = 0, closing = 0, stored = 0;
  log.info('start', app.getVersion(), process.arch, process.getSystemVersion(), portable ? 'portable' : app.isPackaged ? 'installed' : 'dev');

  const updates = createUpdates({ portable, log, send: (s) => { if (win && !win.isDestroyed()) win.webContents.send('oka:update', s); }, beforeInstall: () => { store.backup('version', app.getVersion()); } });

  let again = false;   // 片付けの途中でもう一度開かれた時は、終わってから開き直す
  process.on('uncaughtException', (e) => { log.error('uncaught', e); });
  process.on('unhandledRejection', (e) => { log.error('unhandled', e); });
  app.on('second-instance', () => { if (closing) { if (!again) { again = true; app.relaunch(); } } else if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('child-process-gone', (_e, d) => { log.error('process gone', d.type, d.reason, d.exitCode); });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    ensureModelsFolder(modelsDir, log);
    try { manifest = content.serve(contentRoots(), modelsDir); } catch (e) {
      log.error('content', e);
      dialog.showErrorBox(TITLE, 'ゲームのファイルが見つかりません。\nもう一度インストールしてください。');
      app.exit(1); return;
    }
    guard.install(manifest, log);
    ipc();
    if (!behind) archNote();
    openSplash();
    openGame();
    if (settings.v.updateCheck) setTimeout(() => updates.check(), 15000);
  });

  /* ARM のパソコンでは x64 版も動くが、変換しながらなので遅い。気づけるよう、ARM 用の案内を出す */
  function archNote() {
    if (!app.runningUnderARM64Translation || !settings.v.archNote) return;
    log.info('x64 build on an ARM64 PC');
    const r = dialog.showMessageBoxSync({ type: 'info', title: TITLE, message: 'このパソコンには、もっと速く動く「ARM 用」があります', detail: 'いま入っているのは、ほかの種類のパソコン用（x64 版）です。このままでも遊べますが、変換しながら動くので重くなります。\n\nダウンロードのページの「ARM のパソコン用」を、そのまま上から入れてください。セーブデータは残ります。', buttons: ['ダウンロードのページを開く', 'このまま遊ぶ', '次から出さない'], defaultId: 0, cancelId: 1, noLink: true });
    if (r === 0) shell.openExternal('https://okayama-sim.pages.dev/data/windows/');
    if (r === 2) settings.set({ archNote: false });
  }

  function openSplash() {
    splash = new BrowserWindow({ width: 640, height: 360, frame: false, resizable: false, movable: true, show: false, center: true, skipTaskbar: true, title: TITLE, backgroundColor: '#10201c', webPreferences: secure({ preload: undefined }) });
    splash.once('ready-to-show', () => { if (splash && !win.isVisible() && !behind) splash.show(); });
    splash.on('closed', () => { splash = null; });
    splash.loadURL(`${content.ORIGIN}/desktop/splash.html?v=${encodeURIComponent(app.getVersion())}`);
  }

  function secure(extra) {
    return { sandbox: true, contextIsolation: true, nodeIntegration: false, nodeIntegrationInWorker: false, nodeIntegrationInSubFrames: false, webSecurity: true, allowRunningInsecureContent: false, experimentalFeatures: false, webviewTag: false, navigateOnDragDrop: false, spellcheck: false, devTools: !app.isPackaged, ...extra };
  }

  /* 前回の場所が、いま無い画面の上なら真ん中に出す */
  function bounds() {
    const s = settings.v, area = screen.getPrimaryDisplay().workArea;
    const b = { width: Math.min(s.width, area.width), height: Math.min(s.height, area.height) };
    if (s.x !== null && s.y !== null) {
      const seen = screen.getAllDisplays().some((d) => s.x + 100 < d.workArea.x + d.workArea.width && s.x + b.width - 100 > d.workArea.x && s.y >= d.workArea.y - 10 && s.y + 60 < d.workArea.y + d.workArea.height);
      if (seen) return { ...b, x: s.x, y: s.y };
    }
    return b;
  }

  function openGame() {
    win = new BrowserWindow({ ...bounds(), minWidth: MIN[0], minHeight: MIN[1], show: false, title: TITLE, backgroundColor: '#10201c', autoHideMenuBar: true, fullscreen: settings.v.fullscreen, webPreferences: secure({ preload: path.join(__dirname, 'preload.js'), backgroundThrottling: !behind }) });   // 手前に出さない試験の時だけ、隠れていても同じ速さで動かす
    const wc = win.webContents;
    win.once('ready-to-show', () => { if (behind) { const a = screen.getPrimaryDisplay().workArea; win.setSkipTaskbar(true); win.setPosition(a.x + a.width - 4, a.y); win.showInactive(); } else { if (settings.v.maximized && !settings.v.fullscreen) win.maximize(); win.show(); } if (splash) splash.destroy(); log.info('window shown'); });
    win.on('page-title-updated', (e, title) => { e.preventDefault(); win.setTitle(title.startsWith('⏸') ? `⏸ ${TITLE}` : TITLE); });
    const remember = () => {
      if (win.isDestroyed()) return;
      const full = win.isFullScreen(), max = win.isMaximized(), patch = { fullscreen: full };
      if (!full && !win.isMinimized()) { patch.maximized = max; if (!max) Object.assign(patch, win.getBounds()); }
      settings.set(patch);
    };
    let timer = null;
    for (const name of ['resize', 'move', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) win.on(name, () => { clearTimeout(timer); timer = setTimeout(remember, 400); });
    win.on('close', () => { clearTimeout(timer); remember(); leave(); });
    win.on('closed', () => { win = null; app.quit(); });

    wc.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const key = input.key.toLowerCase();
      if (key === 'f11' || (key === 'enter' && input.alt)) { event.preventDefault(); if (!input.isAutoRepeat) win.setFullScreen(!win.isFullScreen()); return; }
      /* 遊んでいる途中に押し間違えると困る、ブラウザの操作（読み直し・拡大・閉じる・印刷・開発者用） */
      if ((input.control && ['r', 'w', 'p', '+', '-', '=', '0', ';'].includes(key)) || key === 'f5' || (input.alt && ['arrowleft', 'arrowright'].includes(key))) event.preventDefault();
    });
    wc.on('zoom-changed', (e) => { e.preventDefault(); wc.setZoomFactor(1); });
    wc.setVisualZoomLevelLimits(1, 1).catch(() => {});
    wc.on('console-message', (e) => { if (e.level === 'error') log.warn('page', e.message.slice(0, 600)); });
    wc.on('did-fail-load', (_e, code, desc, url, main) => { if (main && code !== -3) log.error('load failed', code, desc, url); });
    wc.on('render-process-gone', (_e, d) => {
      if (!closing || d.reason !== 'clean-exit') log.error('render gone', d.reason, d.exitCode);
      if (closing) { app.exit(0); return; }
      if (d.reason === 'clean-exit' || !win) return;
      crashes += 1;
      const memory = d.reason === 'oom' || d.exitCode === -536870904;
      const choice = dialog.showMessageBoxSync(win, { type: 'warning', title: TITLE, message: 'ゲームの画面が止まりました', detail: `${memory ? 'メモリが足りなくなりました。ほかのアプリ（ブラウザなど）を閉じると開けることがあります。' : '画面の処理が止まりました。'}\n「岡山で生活」の進み具合は、最後の自動保存の所まで残っています。\n次は少し軽い設定で開きます。`, buttons: ['もう一度開く', '終了'], defaultId: 0, cancelId: 1 });
      if (choice === 0 && crashes < 5) wc.loadURL(`${content.ORIGIN}/index.html`); else app.quit();
    });
    const query = !app.isPackaged && process.env.OKASIM_START ? process.env.OKASIM_START : 'index.html';
    wc.loadURL(`${content.ORIGIN}/${query}`);
    const blocker = powerSaveBlocker.start('prevent-display-sleep');
    win.on('minimize', () => { if (powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker); });
  }

  /* 終わる時は、窓をすぐに消し、最後のセーブがファイルに書かれるのを待つ。街の絵や形の片付けに何十秒もかかる機械では、書き終わっていれば片付けを待たずに終える */
  function leave() {
    if (closing) return; closing = Date.now(); log.info('closing'); if (win && !behind) win.hide();
    setInterval(() => {
      const now = Date.now(); if (!(stored && now - stored > 3000) && now - closing < 60000) return;
      log.warn('exit without waiting', stored ? 'saved' : 'no answer from the page'); app.exit(0);
    }, 500);
  }

  let frame = [16, 39];
  function windowInfo() {
    const d = screen.getDisplayMatching(win.getBounds()), size = win.getContentSize();
    /* 枠の分も入れて画面に収まる大きさだけを出す（収まらないと Windows が縮めて、選んだ大きさにならない）。全画面の間は枠が無いので、前に測った分を使う */
    if (!win.isFullScreen() && !win.isMaximized() && !win.isMinimized()) { const o = win.getSize(); frame = [Math.max(0, o[0] - size[0]), Math.max(0, o[1] - size[1])]; }
    const area = { width: d.workAreaSize.width - frame[0], height: d.workAreaSize.height - frame[1] };
    return { fullscreen: win.isFullScreen(), maximized: win.isMaximized(), width: size[0], height: size[1], scale: d.scaleFactor, screen: { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) },
      sizes: SIZES.filter(([w, h]) => w / d.scaleFactor <= area.width && h / d.scaleFactor <= area.height && w / d.scaleFactor >= MIN[0] && h / d.scaleFactor >= MIN[1]), updateCheck: settings.v.updateCheck };
  }

  function ipc() {
    const on = (name, fn) => ipcMain.handle(name, guard.handler(fn, log));
    const sync = (name, fn) => ipcMain.on(name, (event, arg) => {
      try { event.returnValue = guard.isTrustedFrame(event.senderFrame) ? fn(arg) : null; } catch (e) { log.warn(name, e.message); event.returnValue = null; }
    });
    sync('oka:boot', () => ({ version: app.getVersion(), arch: process.arch, portable, firstRun: settings.isNew, save: store.snapshot(), models: listModels(modelsDir, log), rawData: !!manifest.rawData }));
    sync('oka:save-applied', () => { store.applied(); return true; });
    sync('oka:save-put-sync', (data) => { const rev = store.put(data); if (closing) { stored = Date.now(); log.info('saved at close'); } return rev; });
    on('oka:save-put', (data) => store.put(data));
    on('oka:save-backups', () => store.list());
    on('oka:save-backup', () => store.backup('manual'));
    on('oka:save-restore', (name) => { const r = store.restoreBackup(name); reload(); return r; });
    on('oka:save-export', async () => {
      const r = await dialog.showSaveDialog(win, { title: 'セーブデータの書き出し', defaultPath: path.join(app.getPath('documents'), `岡山シミュレーター-セーブ-${new Date().toISOString().slice(0, 10)}.json`), filters: [{ name: 'セーブデータ', extensions: ['json'] }] });
      if (r.canceled || !r.filePath) return null;
      await fs.promises.writeFile(r.filePath, store.exportText()); return path.basename(r.filePath);
    });
    on('oka:save-import', async () => {
      const r = await dialog.showOpenDialog(win, { title: 'セーブデータの読み込み', properties: ['openFile'], filters: [{ name: 'セーブデータ', extensions: ['json'] }] });
      if (r.canceled || !r.filePaths[0]) return null;
      const st = await fs.promises.stat(r.filePaths[0]); if (st.size > 40 * 1024 * 1024) throw new Error('ファイルが大きすぎます');
      const done = store.restoreText(await fs.promises.readFile(r.filePaths[0], 'utf8')); reload(); return done;
    });
    on('oka:win-get', windowInfo);
    on('oka:win-set', (p) => {
      if (!p || typeof p !== 'object') return windowInfo();
      if (typeof p.updateCheck === 'boolean') settings.set({ updateCheck: p.updateCheck });
      if (typeof p.fullscreen === 'boolean') win.setFullScreen(p.fullscreen);
      if (Array.isArray(p.size) && windowInfo().sizes.some(([w, h]) => w === p.size[0] && h === p.size[1])) {
        const s = windowInfo().scale; if (win.isFullScreen()) win.setFullScreen(false); if (win.isMaximized()) win.unmaximize();
        win.setContentSize(Math.round(p.size[0] / s), Math.round(p.size[1] / s)); win.center();
      }
      return windowInfo();
    });
    on('oka:quit', () => { setImmediate(() => win && win.close()); return true; });
    on('oka:perf', () => {
      const m = app.getAppMetrics().map((p) => ({ type: p.type, cpu: +p.cpu.percentCPUUsage.toFixed(1), mb: Math.round((p.memory.privateBytes || p.memory.workingSetSize) / 1024) }));
      const sys = process.getSystemMemoryInfo();
      return { processes: m, cpu: +m.reduce((a, p) => a + p.cpu, 0).toFixed(1), mb: m.reduce((a, p) => a + p.mb, 0), freeMb: Math.round(sys.free / 1024), totalMb: Math.round(sys.total / 1024), cores: require('node:os').cpus().length, gpu };
    });
    on('oka:perf-log', (row) => {
      if (row === null) { perfFile = null; return null; }
      if (!Array.isArray(row) || row.length > 20 || !row.every((v) => typeof v === 'number' || (typeof v === 'string' && v.length < 60))) return null;
      if (!perfFile) { perfFile = path.join(log.dir, `perf-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.csv`); fs.writeFileSync(perfFile, '\ufeff秒,fps,1コマms(中央),1コマms(95%),描画CPUms,GPUms,CPU%,メモリMB,描画回数,三角形,画質,細かさ,場面\r\n'); }
      fs.appendFileSync(perfFile, row.map((v) => (typeof v === 'number' ? v : `"${v.replace(/["\r\n]/g, ' ').replace(/^[=+\-@]/, "'$&")}"`)).join(',') + '\r\n');
      return path.basename(perfFile);
    });
    on('oka:models', () => listModels(modelsDir, log));
    on('oka:open-folder', async (which) => {
      const dir = { saves: path.join(userData, 'saves'), models: modelsDir, logs: log.dir }[which];
      if (!dir) return false; await shell.openPath(dir); return true;
    });
    on('oka:update-state', () => updates.state());
    on('oka:update-check', () => updates.check());
    on('oka:update-download', () => updates.download());
    on('oka:update-install', () => updates.install());
    app.getGPUInfo('basic').then((g) => { const d = (g.gpuDevice || []).find((x) => x.active) || {}; gpu = { vendor: d.vendorId || 0, device: d.deviceId || 0 }; }).catch(() => {});
  }

  /* 戻したセーブデータは、ページを開き直した時に読まれる */
  function reload() { setImmediate(() => { if (win) win.webContents.loadURL(`${content.ORIGIN}/index.html`); }); }
}
