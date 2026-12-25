'use strict';
/* セーブデータをパソコンの中のファイルに保存する。
   ゲーム本体はブラウザ版と同じく localStorage に書く。Windows 版では、その内容をまるごと saves/save.json に写し、控え（バックアップ）を残す。
   - 書き込みは「別名で書く → 置き換える」。途中で電源が切れても、前のファイルが残る
   - 中身の検査値（SHA-256）が合わないファイルは使わず、1 つ前・控えの順に戻す
   - 控え: 起動して最初に変わった時・30 分ごと・アプリの版が変わった時・控えから戻す直前。版が変わった時の控えは別に残す */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const FORMAT = 1;
const APP_ID = 'okayama-sim';
const MAX_TOTAL = 32 * 1024 * 1024;
const MAX_KEYS = 500;
const KEEP_AUTO = 20;
const KEEP_VERSION = 5;
const AUTO_EVERY = 30 * 60 * 1000;
/* 保存するのはこのゲームのキーだけ */
const KEY_RE = /^(okaden[.\w-]*|oka[._][\w.-]+|oka[A-Z]\w*|okfl_\w+|fs\.[\w.]+)$/;
/* このパソコンだけの一時的な印（前回の終わり方など）は、セーブに入れない */
const LOCAL_ONLY = new Set(['okaden.crumb', 'okaden.desktop.rev']);
const BACKUP_RE = /^(auto|version|manual|restore)-\d{8}-\d{6}(-[\w.]+)?\.json$/;

function accepts(key) { return typeof key === 'string' && key.length <= 100 && KEY_RE.test(key) && !LOCAL_ONLY.has(key); }

function cleanData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('セーブデータの形が違います');
  const out = {}; let total = 0, n = 0;
  for (const key of Object.keys(data).sort()) {
    const value = data[key];
    if (!accepts(key) || typeof value !== 'string') continue;
    total += key.length + value.length;
    if (++n > MAX_KEYS || total > MAX_TOTAL) throw new Error('セーブデータが大きすぎます');
    out[key] = value;
  }
  return out;
}

const digest = (data) => crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');

function encode(data, rev, version) {
  return JSON.stringify({ app: APP_ID, format: FORMAT, version, rev, savedAt: new Date().toISOString(), sha256: digest(data), data }, null, 1);
}

function decode(text) {
  const j = JSON.parse(text);
  if (!j || j.app !== APP_ID) throw new Error('岡山シミュレーターのセーブデータではありません');
  if (!Number.isInteger(j.format) || j.format > FORMAT) throw new Error('新しい版のアプリで作ったセーブデータです。アプリを更新してください');
  const data = cleanData(j.data);
  if (j.sha256 !== digest(data)) throw new Error('セーブデータが壊れています');
  return { data, rev: Number.isSafeInteger(j.rev) ? j.rev : 0, version: String(j.version || ''), savedAt: String(j.savedAt || '') };
}

function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  /* ウイルス対策ソフトなどが一瞬つかんでいると置き換えに失敗するので、少し待って数回試す */
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return; } catch (e) {
      if (i >= 5) { fs.rmSync(tmp, { force: true }); throw e; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40 * (i + 1));
    }
  }
}

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

class SaveStore {
  constructor(dir, version, log) {
    this.dir = dir; this.version = version; this.log = log;
    this.file = path.join(dir, 'save.json'); this.prev = path.join(dir, 'save.prev.json'); this.backups = path.join(dir, 'backups');
    fs.mkdirSync(this.backups, { recursive: true });
    this.current = null; this.recovered = ''; this.pendingRestore = false; this.lastAuto = 0; this.changedOnce = false;
    this.load();
  }

  load() {
    const newest = this.list().map((b) => path.join(this.backups, b.name));
    for (const file of [this.file, this.prev, ...newest]) {
      if (!fs.existsSync(file)) continue;
      try {
        this.current = decode(fs.readFileSync(file, 'utf8'));
        if (file !== this.file) { this.recovered = path.basename(file); this.pendingRestore = true; this.log.warn('save recovered from', this.recovered); try { writeAtomic(this.file, encode(this.current.data, this.current.rev, this.current.version || this.version)); } catch (e) { this.log.warn('save rewrite', e.message); } }
        break;
      } catch (e) {
        this.log.warn('save unreadable', path.basename(file), e.message);
        if (file === this.file) { try { fs.renameSync(file, path.join(this.dir, `save.broken-${stamp()}.json`)); } catch { /* 残しておけない時はそのまま */ } }
      }
    }
    if (this.current && this.current.version && this.current.version !== this.version) this.backup('version', this.current.version);
  }

  /* ページを開く時に渡す。replace が真なら、ページ側はこの内容で置き換える */
  snapshot() {
    const c = this.current;
    return { rev: c ? c.rev : 0, data: c ? c.data : {}, replace: this.pendingRestore, recovered: this.recovered };
  }

  /* ページ側が置き換え終えた */
  applied() { this.pendingRestore = false; this.recovered = ''; }

  /* ページ側の内容で上書きする。戻り値は新しい番号 */
  put(raw) {
    if (this.pendingRestore) return this.current.rev;   // 控えから戻す途中に、古いページの内容で消さない
    const data = cleanData(raw);
    if (this.current && digest(this.current.data) === digest(data)) return this.current.rev;
    if (this.current && Object.keys(this.current.data).length && !Object.keys(data).length) { this.log.warn('empty save ignored'); return this.current.rev; }
    if (this.current && (!this.changedOnce || Date.now() - this.lastAuto > AUTO_EVERY)) { this.backup('auto'); this.lastAuto = Date.now(); }
    this.changedOnce = true;
    const rev = (this.current ? this.current.rev : 0) + 1;
    const text = encode(data, rev, this.version);
    if (fs.existsSync(this.file)) fs.copyFileSync(this.file, this.prev);
    writeAtomic(this.file, text);
    this.current = { data, rev, version: this.version, savedAt: new Date().toISOString() };
    return rev;
  }

  backup(kind, tag) {
    if (!this.current) return null;
    const safe = tag ? '-' + String(tag).replace(/[^\w.]/g, '_').slice(0, 20) : '';
    const name = `${kind}-${stamp()}${safe}.json`;
    try { writeAtomic(path.join(this.backups, name), encode(this.current.data, this.current.rev, this.current.version || this.version)); } catch (e) { this.log.warn('backup failed', e.message); return null; }
    this.prune(); return name;
  }

  list() {
    let names = [];
    try { names = fs.readdirSync(this.backups).filter((n) => BACKUP_RE.test(n)); } catch { return []; }
    return names.map((name) => { const s = fs.statSync(path.join(this.backups, name)); return { name, kind: name.split('-')[0], time: s.mtimeMs, size: s.size }; }).sort((a, b) => b.time - a.time || (a.name < b.name ? 1 : -1));
  }

  prune() {
    const all = this.list();
    const old = [...all.filter((b) => b.kind === 'auto' || b.kind === 'restore').slice(KEEP_AUTO), ...all.filter((b) => b.kind === 'version').slice(KEEP_VERSION), ...all.filter((b) => b.kind === 'manual').slice(KEEP_AUTO)];
    for (const b of old) fs.rmSync(path.join(this.backups, b.name), { force: true });
  }

  restoreText(text) {
    const next = decode(text);
    this.backup('restore');
    const rev = (this.current ? this.current.rev : 0) + 1;
    writeAtomic(this.file, encode(next.data, rev, this.version));
    this.current = { ...next, rev }; this.pendingRestore = true; this.recovered = '';
    return { keys: Object.keys(next.data).length, savedAt: next.savedAt };
  }

  restoreBackup(name) {
    if (typeof name !== 'string' || !BACKUP_RE.test(name)) throw new Error('控えの名前が違います');
    return this.restoreText(fs.readFileSync(path.join(this.backups, name), 'utf8'));
  }

  exportText() { return encode(this.current ? this.current.data : {}, this.current ? this.current.rev : 0, this.version); }
}

module.exports = { SaveStore, decode, encode, accepts, writeAtomic, KEY_RE, LOCAL_ONLY };
