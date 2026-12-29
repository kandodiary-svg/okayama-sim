'use strict';
/* 利用者の models フォルダーに置いた 3D モデルが、街に出る・元の建物を消す・車両と家具に替わる・読み直せる、を本物のアプリで確かめる
     node --test test/models.test.js   （OKASIM_EXE・OKASIM_ARGS・OKASIM_OUT・OKASIM_GFX は play.test.js と同じ） */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launch, sleep, thin } = require('./driver');

const exe = process.env.OKASIM_EXE || undefined, extra = (process.env.OKASIM_ARGS || '').split(' ').filter(Boolean), gfx = process.env.OKASIM_GFX || 'low', slow = Number(process.env.OKASIM_SLOW) || 1;
const out = process.env.OKASIM_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-models-')); fs.mkdirSync(out, { recursive: true });
const GLB = fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'models', 'sample-kiosk', 'kiosk.glb'));

test('利用者の 3D モデル', { timeout: 2400000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-test-')), M = path.join(dir, 'models');
  const put = (name, def, glb = GLB) => { fs.mkdirSync(path.join(M, name), { recursive: true }); fs.writeFileSync(path.join(M, name, 'model.json'), JSON.stringify({ file: 'a.glb', ...def })); fs.writeFileSync(path.join(M, name, 'a.glb'), glb); };
  put('shop', { name: '建て替えた店', kind: 'shop', place: [{ x: 140, z: 40, heading: 0 }], clear: [{ x: 140, z: 40, r: 45 }] });
  put('row', { name: '並べた小屋', kind: 'prop', animation: 'none', place: [0, 1, 2, 3, 4].map((i) => ({ x: 20 + i * 5, z: -14 })) });
  put('far', { name: '遠くで替わる', kind: 'prop', animation: 'none', lod: [{ file: 'a.glb', from: 40 }], place: [{ x: 10, z: 10 }] });
  for (const k of ['momo', 't3005', 't7101', 't7000', 't8101', 't7901', 't9201']) put(`tram-${k}`, { name: `路面電車 ${k}`, kind: 'vehicle', fit: { h: 3.4 }, replace: { vehicle: `tram:${k}` } });
  put('plant', { name: '鉢植え', kind: 'furniture', replace: { file: 'data/life/furn/plant.glb' } });
  put('broken', { name: '壊れた物', place: [{ x: 0, z: 0 }] }, Buffer.from('not a model'));
  put('wrong', { name: '書き間違い', kind: 'house' });

  const a = await launch({ exe, args: extra, userData: dir }), g = a.game;
  t.after(async () => { try { a.child.kill(); } catch { /* 終わっている */ } await sleep(1500); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); });
  await g.waitForSelector('#start:not([disabled])'); await g.evaluate((v) => { localStorage.setItem('oka_guide', '{"all":1}'); localStorage.setItem('okaden.gfx', v); localStorage.setItem('okaden.litelv', v === 'low' ? '2' : '0'); }, gfx); await g.reload(); await g.waitForSelector('#start:not([disabled])');
  await g.click('.mode-opt[data-mode="walk"]'); await sleep(300); await g.click('#start'); await g.waitForURL(/play\.html/); await g.waitForFunction(() => window.__playReady === true, null, { polling: 500, timeout: 1500000 }); if (process.env.OKASIM_THIN) await thin(g); await sleep(3000 * slow);

  const list = () => g.evaluate(() => Object.fromEntries(window.__ModelKit.list().map((m) => [m.id.replace('user/', ''), m]))); let L = await list();
  await t.test('置いた物が出ている', () => { assert.match(L.shop.state, /^置きました（1 か所/); assert.match(L.row.state, /^置きました（5 か所/); assert.match(L.far.state, /^置きました/); });
  await t.test('まちがいは、理由を付けて断り、ほかの物は動く', () => { assert.match(L.broken.state, /^使えません: GLB を読めません/); assert.match(L.wrong.state, /^使えません: kind は/); });
  await t.test('元の建物が消えている', async () => { const r = await g.evaluate(() => { const K = window.__ModelKit; let n = 0; for (let x = 95; x <= 185; x += 3) for (let z = -5; z <= 85; z += 3) if (K.inGone(x, z)) n++; return n; }); assert.ok(r > 3, `消えた所 ${r}`); });
  await t.test('歩く人がぶつかる', async () => { const r = await g.evaluate(() => { const h = window.__wdbg(140, 40, 0); return h; }); assert.ok(r); });
  await t.test('遠くの形に替わる', async () => {
    const seen = async (x, z) => { await g.evaluate(([X, Z]) => { const q = window.__wdbg(X, Z, 3); window.__walkTo(X, q.d, Z, 0); }, [x, z]); await sleep(1500 * slow); return g.evaluate(() => window.__ModelKit.root.children.find((o) => o.name === 'model:user/far').children.map((c) => c.visible)); };
    assert.deepEqual(await seen(12, 4), [true, false]); assert.deepEqual(await seen(12, 75), [false, true]);
  });
  await t.test('路面電車が、外から見ると新しい形になる', async () => { await g.waitForFunction(() => window.__ModelKit.list().some((m) => /^「tram:/.test(m.state)), null, { polling: 500, timeout: 60000 * slow }).catch(() => {}); L = await list(); const used = Object.values(L).filter((m) => /^「tram:/.test(m.state)); assert.ok(used.length > 0, JSON.stringify(Object.values(L).filter((m) => /tram/.test(m.id)).map((m) => m.state))); });
  await t.test('家具のファイルが替わる', async () => { const r = await g.evaluate(async () => { const o = await window.__ModelKit.file('furn/plant'); return !!o && o.isObject3D; }); assert.equal(r, true); assert.match((await list()).plant.state, /^「furn\/plant」の代わり/); });
  await g.evaluate(() => { const q = window.__wdbg(128, 62, 3); window.__walkTo(128, q.d, 62, Math.atan2(12, -22)); }); await sleep(2500 * slow); await g.screenshot({ path: path.join(out, 'models.png'), timeout: 120000 }).catch(() => {});
  await t.test('ゲームを開いたまま読み直せる（設定画面のボタン）', async () => {
    put('row', { name: '並べた小屋・改', kind: 'prop', animation: 'none', place: [{ x: 22, z: -14 }] }); fs.rmSync(path.join(M, 'broken'), { recursive: true });
    await g.keyboard.press('F10'); await g.click('#oka-dt nav button[data-k=model]'); await g.click('#oka-dt section button:has-text("読み直す")'); await g.waitForFunction(() => window.__ModelKit.list().some((m) => m.name === '並べた小屋・改' && /^置きました（1 か所/.test(m.state)), null, { polling: 500, timeout: 60000 * slow }); L = await list(); assert.equal('broken' in L, false); assert.match(L.shop.state, /^置きました/); await g.screenshot({ path: path.join(out, 'models-page.png'), timeout: 120000 }).catch(() => {}); await g.keyboard.press('Escape');
  });
  assert.equal(await a.quit(), 0); assert.deepEqual(a.errors.filter((e) => !/model user\//.test(e)), []);
});
