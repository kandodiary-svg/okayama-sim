'use strict';
/* アプリを本当に開いて行う試験: 起動・安全・設定・セーブ・終了・再起動。街は開かない（街の試験は play.test.js）
     node --test test/app.test.js
   OKASIM_EXE に OkayamaSimulator.exe を渡すと配布版を、無ければ開発中の物を試す。利用者のセーブには触れない（一時フォルダーを使う） */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { launch, sleep } = require('./driver');

const exe = process.env.OKASIM_EXE || undefined;
const extra = (process.env.OKASIM_ARGS || '').split(' ').filter(Boolean);
const open = (o = {}) => launch({ exe, ...o, args: [...extra, ...(o.args || [])] });
const read = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'saves', 'save.json'), 'utf8'));
const key = (g, k) => g.evaluate((n) => localStorage.getItem(n), k);
/* 終わった直後は、Windows がファイルをつかんでいることがある */
const remove = async (p) => { for (let i = 0; ; i++) { try { fs.rmSync(p, { recursive: true, force: true }); return; } catch (e) { if (i > 40) throw e; await sleep(250); } } };
const HOME = 'okasim://game/index.html';

test('起動・安全・設定・セーブ・終了・再起動', { timeout: 300000 }, async (t) => {
  let a = await open(), g = a.game, dir = a.dir;
  t.after(async () => { try { a.child.kill(); } catch { /* 終わっている */ } await sleep(500); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });
  await g.waitForLoadState('load'); await g.waitForSelector('#start:not([disabled])');

  await t.test('メニューが、パソコンの中のファイルから開く', async () => {
    assert.equal(g.url(), HOME); assert.equal(await g.evaluate(() => document.querySelectorAll('.mode-opt').length >= 6), true);
    assert.equal(await g.evaluate(() => !!document.querySelector('.topright button[aria-label="設定"]')), true);
  });
  await t.test('ページから Node.js や Electron の中身に触れない', async () => {
    const r = await g.evaluate(() => ({ req: typeof require, proc: typeof process, mod: typeof module, buf: typeof Buffer, keys: Object.keys(window.okaDesktop).sort(), frozen: (() => { try { window.okaDesktop.save.put = 1; } catch { /* 書けない */ } return typeof window.okaDesktop.save.put; })() }));
    assert.deepEqual([r.req, r.proc, r.mod, r.buf], ['undefined', 'undefined', 'undefined', 'undefined']); assert.equal(r.frozen, 'function');
  });
  await t.test('決めたフォルダーの外のファイルは読めない', async () => {
    const urls = ['okasim://game/../../app.asar', 'okasim://game/data/../../../app.asar', 'okasim://game/data/%2e%2e/%2e%2e/%2e%2e/app.asar', 'okasim://game/data/..%5c..%5c..%5capp.asar', 'okasim://game/usermodels/../saves/save.json', 'okasim://game/usermodels/%2e%2e/saves/save.json', 'okasim://game/usermodels/..%2fsaves%2fsave.json', 'okasim://other/index.html', 'file:///C:/Windows/win.ini'];
    const r = await g.evaluate(async (list) => Promise.all(list.map(async (u) => { try { const q = await fetch(u); return q.ok ? 'OK ' + u : 'no'; } catch { return 'no'; } })), urls);
    assert.deepEqual(r.filter((x) => x !== 'no'), []);
  });
  await t.test('外のサイトの script・通信・ページへの移動・新しい窓を止める', async () => {
    const r = await g.evaluate(async () => {
      const out = {}; try { await fetch('https://example.com/'); out.fetch = 'ok'; } catch { out.fetch = 'blocked'; }
      out.eval = await new Promise((ok) => { setTimeout(() => { try { ok((0, eval)('1+1')); } catch { ok('blocked'); } }, 0); });   // 試験の道具から直に呼ぶと CSP が効かないので、ページの側の時計から呼ぶ
      window.__inj = 0; const s = document.createElement('script'); s.textContent = 'window.__inj=1'; document.head.append(s); out.inline = window.__inj;
      out.remote = await new Promise((ok) => { const q = document.createElement('script'); q.src = 'https://example.com/x.js'; q.onload = () => ok('ok'); q.onerror = () => ok('blocked'); document.head.append(q); });
      const w = window.open('https://example.com/'); out.popup = w === null; return out; });
    assert.deepEqual(r, { fetch: 'blocked', eval: 'blocked', inline: 0, remote: 'blocked', popup: true });
    a.errors.length = 0;   // 止めた時に出る知らせ
  });
  await t.test('権限（カメラ・位置など）は渡さない', async () => {
    const r = await g.evaluate(async () => { const o = {}; try { await navigator.mediaDevices.getUserMedia({ video: true }); o.cam = 'ok'; } catch { o.cam = 'no'; } o.geo = await new Promise((ok) => navigator.geolocation.getCurrentPosition(() => ok('ok'), () => ok('no'), { timeout: 3000 })); return o; });
    assert.deepEqual(r, { cam: 'no', geo: 'no' });
  });
  await t.test('全画面・ウィンドウ・大きさの変更', async () => {
    const W = () => g.evaluate(() => window.okaDesktop.win.get()); const before = await W(); assert.equal(before.fullscreen, false); assert.ok(before.sizes.length > 0);
    await g.keyboard.press('F11'); await g.waitForFunction(async () => (await window.okaDesktop.win.get()).fullscreen, null, { polling: 300, timeout: 8000 });
    await g.keyboard.press('F11'); await g.waitForFunction(async () => !(await window.okaDesktop.win.get()).fullscreen, null, { polling: 300, timeout: 8000 });
    const s = before.sizes[0]; await g.evaluate((v) => window.okaDesktop.win.set({ size: v }), s); await sleep(1200); const now = await W();
    assert.ok(Math.abs(now.width * now.scale - s[0]) <= 3 && Math.abs(now.height * now.scale - s[1]) <= 3, JSON.stringify([s, now]));
    await g.evaluate(() => window.okaDesktop.win.set({ size: [1, 1] })); await sleep(300); assert.equal((await W()).width, now.width, '一覧に無い大きさは受け付けない');
  });
  await t.test('設定画面（F10）で画質と音量を変えると、ファイルにも残る', async () => {
    await g.keyboard.press('F10'); await g.waitForSelector('#oka-dt.on');
    await g.click('#oka-dt button:text-is("高")'); await g.click('#oka-dt nav button[data-k=sound]');
    await g.locator('#oka-dt input[type=range]').first().fill('40');
    for (const k of ['save', 'perf', 'model', 'app']) { await g.click(`#oka-dt nav button[data-k=${k}]`); await sleep(400); assert.ok((await g.locator('#oka-dt').innerText()).length > 80, k); }
    await g.keyboard.press('Escape'); await g.waitForFunction(() => !document.querySelector('#oka-dt.on'));
    await sleep(2500); const s = read(dir); assert.equal(s.data['okaden.gfx'], 'high'); assert.equal(JSON.parse(s.data['okaden.vol']).main, 40);
  });
  await t.test('生活モードのセーブを書いて、終了する', async () => {
    await g.evaluate(() => localStorage.setItem('okaden.test', '{"money":54321}'));   // 1.5 秒の待ち時間より早く終わらせる
    assert.equal(await a.quit(), 0); assert.equal(read(dir).data['okaden.test'], '{"money":54321}'); assert.deepEqual(a.errors, []);
  });
  await t.test('外のページへは移動しない（既定のブラウザーで開く物も、決めた相手だけ）', async () => {
    a = await open({ userData: dir }); g = a.game; await g.waitForSelector('#start:not([disabled])');
    await g.evaluate(() => { location.href = 'https://example.com/'; }).catch(() => {}); await sleep(800); assert.equal(await g.evaluate(() => location.href), HOME); assert.equal(await a.quit(), 0);
  });
  await t.test('もう一度開くと、続きから始まる', async () => {
    a = await open({ userData: dir }); g = a.game; await g.waitForSelector('#start:not([disabled])');
    assert.equal(await key(g, 'okaden.test'), '{"money":54321}'); assert.equal(await key(g, 'okaden.gfx'), 'high'); assert.equal(await a.quit(), 0);
  });
  await t.test('画面側の記憶が消えても、ファイルから戻る', async () => {
    for (const n of ['Local Storage', 'IndexedDB', 'Session Storage']) await remove(path.join(dir, n));
    a = await open({ userData: dir }); g = a.game; await g.waitForSelector('#start:not([disabled])'); assert.equal(await key(g, 'okaden.test'), '{"money":54321}');
  });
  await t.test('控えを作って、変えて、戻す', async () => {
    const name = await g.evaluate(() => window.okaDesktop.save.backup()); assert.ok(name);
    await g.evaluate(() => localStorage.setItem('okaden.test', '{"money":0}')); await sleep(2500); assert.equal(read(dir).data['okaden.test'], '{"money":0}');
    await Promise.all([g.waitForEvent('load'), g.evaluate((n) => window.okaDesktop.save.restore(n), name)]); await g.waitForSelector('#start:not([disabled])');
    assert.equal(await key(g, 'okaden.test'), '{"money":54321}'); await sleep(2500); assert.equal(read(dir).data['okaden.test'], '{"money":54321}'); assert.equal(await a.quit(), 0);
  });
  await t.test('セーブのファイルが壊れても、1 つ前から戻って知らせる', async () => {
    fs.writeFileSync(path.join(dir, 'saves', 'save.json'), '{broken');
    a = await open({ userData: dir }); g = a.game; await g.waitForSelector('#start:not([disabled])'); await g.waitForSelector('#oka-toast.on', { timeout: 8000 });
    assert.ok(/money/.test(await key(g, 'okaden.test'))); assert.equal(await a.quit(), 0); assert.equal(read(dir).app, 'okayama-sim');
  });
  await t.test('出典とライセンスの一覧が読める', async () => {
    a = await open({ userData: dir }); g = a.game; await g.waitForSelector('#start:not([disabled])');
    const text = await g.evaluate(async () => (await fetch('desktop/licenses.html')).text()); assert.ok(text.includes('OpenStreetMap') && text.includes('PLATEAU') && !text.includes('確認中')); assert.equal(await a.quit(), 0);
  });
});
