'use strict';
/* ポータブル版の試験: ZIP を展開 → 開く → セーブが同じフォルダーの UserData に入る → 別の場所へ移しても続きから
     node test/portable.js <配布ファイルのフォルダー> [--arch x64|arm64] */
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launch, sleep } = require('./driver');

const dist = path.resolve(process.argv[2] || 'dist'), i = process.argv.indexOf('--arch'), arch = i > 0 ? process.argv[i + 1] : 'x64';
const name = `OkayamaSimulator-${require('../package.json').version}-${arch}-portable`, extra = (process.env.OKASIM_ARGS || '').split(' ').filter(Boolean);

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-port-'));
  try {
    /* Windows に初めから入っている tar で展開する（利用者の「すべて展開」と同じく、特別な道具を使わない） */
    execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', path.join(dist, `${name}.zip`), '-C', root], { stdio: 'inherit' });
    const dir = path.join(root, name); assert.ok(fs.existsSync(path.join(dir, 'README.txt')));
    /* 置き場所はアプリに任せる（env の OKASIM_USER_DATA を空にする） */
    const open = async (d) => { const a = await launch({ exe: path.join(d, 'OkayamaSimulator.exe'), args: extra, env: { OKASIM_USER_DATA: '' } }); await a.game.waitForSelector('#start:not([disabled])'); return a; };
    let a = await open(dir); assert.equal(await a.game.evaluate(() => window.okaDesktop.boot.portable), true); await a.game.evaluate(() => localStorage.setItem('okaden.test', 'usb')); assert.equal(await a.quit(), 0);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'UserData', 'saves', 'save.json'), 'utf8')).data['okaden.test'], 'usb');
    /* 閉じた直後は、ウイルス対策などがファイルをつかんでいることがあるので、少し待ちながら移す */
    const moved = path.join(root, '別の場所 2'); for (let k = 0; ; k++) { await sleep(1500); try { fs.renameSync(dir, moved); break; } catch (e) { if (k >= 20) throw e; } }
    a = await open(moved); assert.equal(await a.game.evaluate(() => localStorage.getItem('okaden.test')), 'usb'); assert.equal(await a.quit(), 0); await sleep(1000);
  } finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); }
  console.log('ポータブル版の試験: 合格');
})().catch((e) => { console.error(e); process.exit(1); });
