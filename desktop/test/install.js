'use strict';
/* インストーラーの試験: 静かに入れる → 起動・設定・セーブ・再起動の試験 → 同じ版で上書き（更新と同じ動き）→ セーブが残っている → 消す → セーブは残る
     node test/install.js <配布ファイルのフォルダー> [--arch x64|arm64]
   入れる先と、セーブの置き場は一時フォルダー。すでにこのアプリが入っているパソコンでは、上書きしないよう止まる */
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launch, sleep } = require('./driver');

const dist = path.resolve(process.argv[2] || 'dist'), i = process.argv.indexOf('--arch'), arch = i > 0 ? process.argv[i + 1] : 'x64';
const version = require('../package.json').version, setup = path.join(dist, `OkayamaSimulator-${version}-${arch}-setup.exe`);
const KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall';
const extra = (process.env.OKASIM_ARGS || '').split(' ').filter(Boolean);
const run = (file, args) => { const t = Date.now(), r = spawnSync(file, args, { stdio: 'ignore', timeout: 900000, windowsVerbatimArguments: true }); assert.equal(r.status, 0, `${path.basename(file)} → ${r.status} ${r.error || ''}`); return ((Date.now() - t) / 1000).toFixed(0) + ' 秒'; };
const entry = () => { const r = spawnSync('reg', ['query', KEY, '/s', '/f', 'jp.okayama-sim', '/d'], { encoding: 'utf8' }).stdout || ''; const q = spawnSync('reg', ['query', KEY, '/s', '/f', 'OkayamaSimulator.exe', '/d'], { encoding: 'utf8' }).stdout || ''; return /HKEY/.test(r) || /HKEY/.test(q); };

(async () => {
  if (entry()) throw new Error('このパソコンには、もうアプリが入っています。試験は、入っていないパソコンで行ってください');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-inst-')), dir = path.join(root, 'app'), data = path.join(root, 'data'), exe = path.join(dir, 'OkayamaSimulator.exe'), un = path.join(dir, 'Uninstall OkayamaSimulator.exe');
  let installed = false;
  try {
    console.log('入れる:', run(setup, ['/S', '/currentuser', `/D=${dir}`])); installed = true;
    assert.ok(fs.existsSync(exe), 'exe がある'); assert.ok(fs.existsSync(path.join(dir, 'resources', 'game', 'okaden.js'))); assert.ok(entry(), '「インストールされているアプリ」に載る');
    const r = spawnSync(process.execPath, ['--test', path.join(__dirname, 'app.test.js')], { stdio: 'inherit', env: { ...process.env, OKASIM_EXE: exe } }); assert.equal(r.status, 0, 'アプリの試験');

    let a = await launch({ exe, userData: data, args: extra }); await a.game.waitForSelector('#start:not([disabled])'); await a.game.evaluate(() => localStorage.setItem('okaden.test', 'before-update')); assert.equal(await a.quit(), 0);
    await sleep(1500); console.log('上書き:', run(setup, ['/S', '/currentuser', `/D=${dir}`]));
    a = await launch({ exe, userData: data, args: extra }); await a.game.waitForSelector('#start:not([disabled])'); assert.equal(await a.game.evaluate(() => localStorage.getItem('okaden.test')), 'before-update'); assert.equal(await a.quit(), 0); console.log('上書きしても、セーブが残っている');
    await sleep(1500);
  } finally {
    if (installed && fs.existsSync(un)) {
      /* 消す時は、別の場所に写した自分を動かしてすぐ戻ってくるので、フォルダーが消えるまで待つ */
      const un2 = path.join(root, 'un.exe'); fs.copyFileSync(un, un2); run(un2, ['/S', '/currentuser', `_?=${dir}`]);
      for (let k = 0; k < 60 && fs.existsSync(exe); k++) await sleep(1000);
      assert.equal(fs.existsSync(exe), false, 'アプリが消えている'); assert.equal(entry(), false, '一覧からも消えている');
      if (fs.existsSync(path.join(data, 'saves', 'save.json'))) { assert.equal(JSON.parse(fs.readFileSync(path.join(data, 'saves', 'save.json'), 'utf8')).data['okaden.test'], 'before-update'); console.log('消しても、セーブは残っている'); }
    }
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  }
  console.log('インストーラーの試験: 合格');
})().catch((e) => { console.error(e); process.exit(1); });
