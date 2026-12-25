'use strict';
/* セーブの読み書きだけの試験（アプリを開かない）: node --test test/store.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { SaveStore, decode } = require('../src/store');

const log = { info() {}, warn() {}, error() {} };
const temp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-store-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const LIFE = { 'okaden.life': '{"money":12345,"items":["おにぎり"]}', 'okaden.gfx': 'high', 'okaden.vol': '{"main":80}' };

test('書いた内容が、開き直しても残る', (t) => {
  const d = temp(t), a = new SaveStore(d, '1.0.0', log);
  assert.equal(a.put(LIFE), 1); assert.equal(a.put(LIFE), 1, '同じ内容なら書き直さない');
  assert.equal(a.put({ ...LIFE, 'okaden.gfx': 'low' }), 2);
  const b = new SaveStore(d, '1.0.0', log), s = b.snapshot();
  assert.equal(s.rev, 2); assert.equal(s.replace, false); assert.equal(s.data['okaden.life'], LIFE['okaden.life']); assert.equal(s.data['okaden.gfx'], 'low');
});

test('このゲーム以外の名前と、一時的な印は保存しない', (t) => {
  const a = new SaveStore(temp(t), '1.0.0', log);
  a.put({ ...LIFE, evil: 'x', '__proto__x': 'y', 'okaden.crumb': 'z', 'okaden.n': 5 });
  assert.deepEqual(Object.keys(a.snapshot().data).sort(), Object.keys(LIFE).sort());
});

test('壊れたファイルは使わず、1 つ前に戻す。壊れた物も捨てずに残す', (t) => {
  const d = temp(t), a = new SaveStore(d, '1.0.0', log); a.put(LIFE); a.put({ ...LIFE, 'okaden.gfx': 'low' });
  fs.writeFileSync(path.join(d, 'save.json'), fs.readFileSync(path.join(d, 'save.json'), 'utf8').replace('12345', '99999'));
  const b = new SaveStore(d, '1.0.0', log), s = b.snapshot();
  assert.equal(s.replace, true); assert.equal(s.recovered, 'save.prev.json'); assert.equal(s.data['okaden.life'], LIFE['okaden.life']);
  assert.ok(fs.readdirSync(d).some((n) => n.startsWith('save.broken-')));
  assert.equal(decode(fs.readFileSync(path.join(d, 'save.json'), 'utf8')).data['okaden.life'], LIFE['okaden.life'], '読めるファイルを置き直す');
});

test('どちらも読めない時は、控えから戻す', (t) => {
  const d = temp(t), a = new SaveStore(d, '1.0.0', log); a.put(LIFE); assert.ok(a.backup('manual')); a.put({ ...LIFE, 'okaden.gfx': 'low' });
  fs.writeFileSync(path.join(d, 'save.json'), ''); fs.writeFileSync(path.join(d, 'save.prev.json'), '{');
  const s = new SaveStore(d, '1.0.0', log).snapshot(); assert.equal(s.replace, true); assert.equal(s.data['okaden.life'], LIFE['okaden.life']);
});

test('アプリの版が変わった時は、前の版の控えを残す', (t) => {
  const d = temp(t); new SaveStore(d, '1.0.0', log).put(LIFE);
  const b = new SaveStore(d, '1.1.0', log); assert.ok(b.list().some((x) => x.kind === 'version' && x.name.includes('1.0.0'))); assert.equal(b.snapshot().data['okaden.gfx'], 'high');
});

test('控えに戻すと、戻す前の状態も控えに残る', (t) => {
  const d = temp(t), a = new SaveStore(d, '1.0.0', log); a.put(LIFE); const name = a.backup('manual'); a.put({ 'okaden.life': '{"money":1}' });
  a.restoreBackup(name); const s = a.snapshot(); assert.equal(s.replace, true); assert.equal(s.data['okaden.life'], LIFE['okaden.life']);
  assert.ok(a.list().some((x) => x.kind === 'restore')); assert.equal(a.put({ 'okaden.life': 'old page' }), s.rev, '戻す途中の古いページの内容では上書きしない');
  a.applied(); assert.ok(a.put({ 'okaden.life': 'new' }) > s.rev);
});

test('ほかのファイル・大きすぎる物・新しい形は受け付けない', (t) => {
  const a = new SaveStore(temp(t), '1.0.0', log); a.put(LIFE);
  assert.throws(() => a.restoreText('{"app":"other"}')); assert.throws(() => a.restoreText('not json')); assert.throws(() => a.restoreBackup('../../x.json')); assert.throws(() => a.restoreBackup('auto-20260101-000000-../a.json'));
  assert.throws(() => a.put({ 'okaden.big': 'x'.repeat(33 * 1024 * 1024) })); assert.throws(() => decode(a.exportText().replace('"format": 1', '"format": 2')));
  assert.equal(a.put({}), 1, '空の内容では消さない');
});

test('控えは増えすぎない', (t) => {
  const d = temp(t), a = new SaveStore(d, '1.0.0', log); a.put(LIFE);
  for (let i = 0; i < 40; i++) fs.writeFileSync(path.join(d, 'backups', `auto-202601${String(10 + (i % 20)).padStart(2, '0')}-0000${String(i).padStart(2, '0')}.json`), a.exportText());
  a.backup('auto'); assert.ok(a.list().filter((x) => x.kind === 'auto').length <= 20);
});
