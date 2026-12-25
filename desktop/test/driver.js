'use strict';
/* 動作テスト用の運転役。アプリを普通に起動し、画面の部品だけを外から操作する（アプリの側にテスト用の抜け道は作らない） */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const freePort = () => new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

/* exe: 配布版の OkayamaSimulator.exe。省くと開発中のフォルダーを Electron で動かす */
async function launch({ exe, userData, args = [], env = {}, page = 'index.html' } = {}) {
  const port = await freePort();
  const dir = userData || fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-test-'));
  const command = exe || process.env.OKASIM_ELECTRON || require('electron');
  const argv = [...(exe ? [] : [path.join(__dirname, '..')]), `--remote-debugging-port=${port}`, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', ...args];
  const childEnv = { ...process.env, OKASIM_USER_DATA: dir, OKASIM_NO_UPDATE: '1', ...env };
  delete childEnv.ELECTRON_RUN_AS_NODE;
  const t0 = Date.now(), child = spawn(command, argv, { env: childEnv, stdio: 'ignore' });
  let code; child.on('exit', (c) => { code = c; });
  let browser;
  for (let i = 0; i < 150 && !browser; i++) { if (code !== undefined) throw new Error(`アプリがすぐ終わりました（${code}）`); try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); } catch { await sleep(200); } }
  if (!browser) { child.kill(); throw new Error('アプリにつながりません'); }
  let game;
  for (let i = 0; i < 150 && !game; i++) { game = browser.contexts().flatMap((c) => c.pages()).find((p) => /^okasim:\/\/game\/(index|play|flight)\.html/.test(p.url())); if (!game) await sleep(200); }
  if (!game) { child.kill(); throw new Error('ゲームの画面が開きません'); }
  /* 読み上げの声は Windows が直接鳴らし、mute-audio が効かない。試験の間は声を出さず、話した事だけを残す（ページを移っても効く） */
  const hush = () => { if (window.__said || !window.SpeechSynthesis) return; window.__said = []; window.SpeechSynthesis.prototype.speak = function (u) { window.__said.push(String(u.text)); setTimeout(() => { if (u.onend) u.onend({}); }, 50); }; };
  await game.addInitScript(hush); await game.evaluate(hush);   // 起動画面の窓は途中で閉じるので、ゲームの窓だけに入れる
  const errors = []; game.on('pageerror', (e) => errors.push(e.message)); game.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /GL_INVALID|INVALID_OPERATION|INVALID_VALUE|INVALID_ENUM|OUT_OF_MEMORY/.test(m.text()) && errors.length < 40)) {   /* 描く命令の失敗は、注意として出る */ const at = m.location().url; errors.push(m.text() + (at ? ` （${at}）` : '')); } });
  if (page !== 'index.html') await game.goto(`okasim://game/${page}`, { waitUntil: 'commit' });
  const tail = () => { try { return fs.readFileSync(path.join(dir, 'logs', 'app.log'), 'utf8').split('\n').slice(-8).join('\n'); } catch { return ''; } };
  const quit = async () => {
    /* 利用者と同じ道で終わらせる（セーブの書き込みを含む） */
    const gone = new Promise((ok) => { if (code !== undefined) ok(); else child.on('exit', ok); });
    await game.evaluate(() => { window.okaDesktop.win.quit(); }).catch(() => {});
    const done = await Promise.race([gone.then(() => true), sleep(75000).then(() => false)]);
    await browser.close().catch(() => {}); if (!done) { child.kill(); throw new Error('75 秒たっても終わりません\n' + tail()); }
    return code;
  };
  return { game, browser, child, dir, errors, quit, t0, log: () => fs.readFileSync(path.join(dir, 'logs', 'app.log'), 'utf8') };
}

/* 絵を描く部品が無い自動試験の機械では、街を 1 枚描くのに 3 秒ほどかかり、その間ゲームの時間も進まない（1 コマで進むのは 0.05〜0.2 秒まで）。
   街を描くのを、描くのにかかった時間の 4 倍だけ間をあけて行い、動き・当たり・乗り降りの計算は毎コマ進める。描く中身は変えない */
const thin = (g) => g.evaluate(() => {
  const R = window.__renderer, gl = R.getContext(), px = new Uint8Array(4), draw = R.render; let on = true, t0 = performance.now(), drew = false, next = 0; const st = window.__thin = { drawn: 0, passed: 0, ms: 0 };
  const tick = () => { requestAnimationFrame(tick); if (st.soon) { st.soon = false; next = 0; } const now = performance.now(); if (drew) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); st.ms = Math.round(performance.now() - t0); st.drawn++; next = performance.now() + st.ms * 4; drew = on = false; if (st.after) { st.after(); st.after = null; } } else if (now >= next && !on) { on = true; t0 = now; } }; requestAnimationFrame(tick);
  R.render = function (s, c) { if (s !== window.__scene || c !== window.__cam) return draw.apply(this, arguments); if (on) { drew = true; return draw.apply(this, arguments); } st.passed++; s.updateMatrixWorld(); if (!c.parent) c.updateMatrixWorld(); };
});

module.exports = { launch, sleep, thin };
