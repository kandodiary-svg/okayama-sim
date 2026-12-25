'use strict';
/* アプリを開かずにできる試験: node --test test/unit.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

/* electron が無い所（書き方の検査だけの機械）でも読めるよう、名前だけの代わりを渡す */
const load = Module._load;
Module._load = function (name, ...rest) { return name === 'electron' ? { app: { on() {}, isPackaged: false }, protocol: {}, session: {}, shell: {} } : load.call(this, name, ...rest); };
const guard = require('../src/guard');
const content = require('../src/content');
const { listModels, ensureModelsFolder } = require('../src/models');
const { clean, DEFAULTS, Settings } = require('../src/settings');

const REPO = path.join(__dirname, '..', '..');
const log = { info() {}, warn() {}, error() {} };
const temp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-unit-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

test('ゲームの中の URL だけを、中の物とみなす', () => {
  for (const u of ['okasim://game/', 'okasim://game/play.html?m=tram']) assert.equal(guard.isGameUrl(u), true, u);
  for (const u of ['okasim://evil/', 'okasim://game.evil/', 'okasim://game@evil/', 'okasim://a@game/', 'https://game/', 'file:///C:/x', 'javascript:alert(1)', '', 'okasim:game']) assert.equal(guard.isGameUrl(u), false, u);
  assert.equal(guard.isTrustedFrame({ origin: 'okasim://game', parent: null }), true); assert.equal(guard.isTrustedFrame({ origin: 'okasim://game', parent: {} }), false); assert.equal(guard.isTrustedFrame({ origin: 'https://x', parent: null }), false); assert.equal(guard.isTrustedFrame(null), false);
});

test('CSP に、安全を弱める指定が入っていない', () => {
  const c = content.csp(['sha256-x']); const script = c.split('; ').find((x) => x.startsWith('script-src'));
  assert.equal(/unsafe|\*|https?:|data:|blob:/.test(script), false, script); assert.match(c, /default-src 'none'/); assert.match(c, /object-src 'none'/);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8');
  for (const s of ['contextIsolation: true', 'nodeIntegration: false', 'sandbox: true', 'webSecurity: true', 'app.enableSandbox()']) assert.ok(src.includes(s), s);
  assert.equal(/contextIsolation: false|nodeIntegration: true|sandbox: false|webSecurity: false/.test(src), false);
});

test('Windows 版のページを作れて、外のサイトの script が残らない', () => {
  execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'gen.js')], { stdio: 'pipe' });
  const G = path.join(__dirname, '..', '.gen'), M = JSON.parse(fs.readFileSync(path.join(G, 'desktop', 'manifest.json'), 'utf8'));
  for (const f of ['index.html', 'play.html', 'flight.html']) {
    const h = fs.readFileSync(path.join(G, f), 'utf8'); assert.equal(/<script[^>]+src="https?:/i.test(h), false, f); assert.ok(h.includes('desktop/bridge.js'), f); assert.equal(h.includes('OKA_SANYO_BUNDLED=true'), false, f);
    for (const m of h.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) assert.ok(M.inlineScripts.includes('sha256-' + crypto.createHash('sha256').update(m[1]).digest('base64')), f);
  }
  const js = fs.readFileSync(path.join(G, 'okaden.js'), 'utf8'); assert.equal(js.includes('sfx/hs_u_'), false, '条件を確かめられていない音を使っていない');
  for (const f of ['cozy-game-loop', 'evening-regional-city']) { assert.ok(js.includes(`audio/life/${f}.mp3`), f); assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'audio', 'life', `${f}.mp3`)), f); }
  assert.ok(fs.statSync(path.join(G, 'desktop', 'hs_chime.wav')).size > 1e5);
  assert.equal(/確認中/.test(fs.readFileSync(path.join(G, 'desktop', 'licenses.html'), 'utf8')), false);
});

test('配布物に入れない物の指定', () => {
  const c = require('../electron-builder.config'), of = (n) => c.extraResources.find((r) => r.to === `game/${n}`).filter;
  assert.ok(of('sfx').includes('!hs_u_*')); assert.ok(of('sfx').includes('!*-user.*')); assert.ok(!of('audio').some((f) => /life/.test(f)), '生活モードの BGM は収録する'); assert.ok(of('data').includes('!*.txt')); assert.equal(c.extraResources.some((r) => r.to === 'game/flight'), false, 'flight は 1 つにまとめた物だけ'); assert.equal(c.nsis.deleteAppDataOnUninstall, false);
  for (const k of ['runAsNode', 'enableNodeOptionsEnvironmentVariable', 'enableNodeCliInspectArguments', 'grantFileProtocolExtraPrivileges']) assert.equal(c.electronFuses[k], false, k);
  for (const k of ['enableEmbeddedAsarIntegrityValidation', 'onlyLoadAppFromAsar']) assert.equal(c.electronFuses[k], true, k);
});

test('窓の設定は、おかしな値を受け付けない', (t) => {
  assert.deepEqual(clean(null), DEFAULTS); assert.equal(clean({ width: 5 }).width, 960); assert.equal(clean({ width: 'x' }).width, DEFAULTS.width); assert.equal(clean({ x: NaN }).x, null); assert.equal('evil' in clean({ evil: 1 }), false);
  const d = temp(t); new Settings(d, log).set({ fullscreen: true }); assert.equal(new Settings(d, log).v.fullscreen, true); fs.writeFileSync(path.join(d, 'settings.json'), 'x'); assert.equal(new Settings(d, log).v.fullscreen, false);
});

test('利用者のモデルの一覧', (t) => {
  const d = temp(t); ensureModelsFolder(d, log); assert.ok(fs.readdirSync(d)[0].endsWith('.txt'));
  const put = (n, s) => { fs.mkdirSync(path.join(d, n)); if (s !== null) fs.writeFileSync(path.join(d, n, 'model.json'), s); };
  put('ok', '\ufeff{"file":"a.glb"}'); put('broken', '{'); put('nojson', null); put('日本語', '{}');
  const L = listModels(d, log); assert.deepEqual(L.map((m) => m.id).sort(), ['user/broken', 'user/ok']); assert.equal(L.find((m) => m.id === 'user/ok').def.file, 'a.glb'); assert.ok(L.find((m) => m.id === 'user/broken').error);
});

test('収録しているモデルの一覧と、ファイルがそろっている', () => {
  const base = path.join(REPO, 'data', 'models'), ix = JSON.parse(fs.readFileSync(path.join(base, 'index.json'), 'utf8'));
  for (const m of ix.models) { const d = JSON.parse(fs.readFileSync(path.join(base, m.id, 'model.json'), 'utf8')); const b = fs.readFileSync(path.join(base, m.id, d.file)); assert.equal(b.toString('latin1', 0, 4), 'glTF'); assert.equal(b.readUInt32LE(8), b.length); }
});

test('公開のリンクと説明を作れる', (t) => {
  const d = temp(t), v = require('../package.json').version, names = [`OkayamaSimulator-${v}-x64-setup.exe`, `OkayamaSimulator-${v}-arm64-setup.exe`, `OkayamaSimulator-${v}-x64-portable.zip`];
  names.forEach((n) => fs.writeFileSync(path.join(d, n), n)); fs.writeFileSync(path.join(d, 'SHA256SUMS.txt'), names.map((n) => `${'a'.repeat(64)}  ${n}`).join('\n') + '\n');
  const L = require('../scripts/release-link').describe(v, d); assert.ok(L.x64.url.endsWith(`/v${v}/${names[0]}`)); assert.equal(L.portable.sha256.length, 64);
  const text = execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'release-notes.js'), v, d], { encoding: 'utf8' }); assert.ok(text.includes(names[1]) && text.includes('詳細情報') && !text.includes('細かい改善です'), '変わった所が docs/CHANGES_WINDOWS.md に書いてある');
});
