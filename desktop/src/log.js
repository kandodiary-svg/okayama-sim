'use strict';
/* 動作の記録（logs/app.log）。1MB を超えたら 1 つ前の物に回す。個人の情報は書かない（場所の名前は %USERPROFILE% に置き換える） */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function createLog(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'app.log');
  try { if (fs.statSync(file).size > 1024 * 1024) fs.renameSync(file, path.join(dir, 'app.old.log')); } catch { /* まだ無い */ }
  const home = os.homedir();
  const text = (v) => (v instanceof Error ? v.stack || v.message : typeof v === 'string' ? v : JSON.stringify(v));
  const write = (level, args) => {
    const line = `${new Date().toISOString()} ${level} ${args.map(text).join(' ').split(home).join('%USERPROFILE%').slice(0, 4000)}\n`;
    try { fs.appendFileSync(file, line); } catch { /* 書けない時も、遊ぶことは止めない */ }
    if (process.env.OKASIM_LOG_STDOUT) process.stdout.write(line);
  };
  return { dir, info: (...a) => write('info', a), warn: (...a) => write('warn', a), error: (...a) => write('error', a) };
}

module.exports = { createLog };
