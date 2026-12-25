'use strict';
/* 窓の大きさ・全画面など、アプリの側の設定（settings.json）。ゲームの中の設定（画質・音量・操作）はセーブデータの方に入る */
const fs = require('node:fs');
const path = require('node:path');
const { writeAtomic } = require('./store');

const SIZES = [[960, 540], [1024, 576], [1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]];
const DEFAULTS = { fullscreen: false, maximized: false, width: 1600, height: 900, x: null, y: null, updateCheck: true, archNote: true };

const int = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);

function clean(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    fullscreen: r.fullscreen === true,
    maximized: r.maximized === true,
    width: int(r.width, 960, 7680, DEFAULTS.width),
    height: int(r.height, 540, 4320, DEFAULTS.height),
    x: Number.isFinite(r.x) ? Math.round(r.x) : null,
    y: Number.isFinite(r.y) ? Math.round(r.y) : null,
    updateCheck: r.updateCheck !== false,
    archNote: r.archNote !== false,
  };
}

class Settings {
  constructor(dir, log) {
    this.file = path.join(dir, 'settings.json'); this.log = log; this.isNew = true; this.v = { ...DEFAULTS };
    try { this.v = clean(JSON.parse(fs.readFileSync(this.file, 'utf8'))); this.isNew = false; } catch (e) { if (e.code !== 'ENOENT') log.warn('settings unreadable', e.message); }
  }

  set(patch) {
    this.v = clean({ ...this.v, ...patch });
    try { writeAtomic(this.file, JSON.stringify(this.v, null, 1)); } catch (e) { this.log.warn('settings not saved', e.message); }
    return this.v;
  }
}

module.exports = { Settings, clean, SIZES, DEFAULTS };
