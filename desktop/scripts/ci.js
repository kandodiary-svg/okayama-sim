'use strict';
/* 自動試験の機械の上で命令を動かし、結果を GitHub の画面に出す（失敗した時は、記録の終わりの方を注釈にする。記録の全文を開かなくても原因が分かる）
     node scripts/ci.js test/install.js dist          → node test/install.js dist
     node scripts/ci.js --test test/play.test.js      → node --test test/play.test.js */
const { spawn } = require('node:child_process');
const args = process.argv.slice(2), lines = [];
const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
const take = (s) => { process.stdout.write(s); lines.push(...String(s).split(/\r?\n/).filter((l) => l.trim())); if (lines.length > 4000) lines.splice(0, 2000); };
child.stdout.on('data', take); child.stderr.on('data', take);
const esc = (s) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
child.on('close', (code) => {
  const t0 = args.join(' '); const plain = lines.map((l) => l.replace(/\u001b\[[0-9;]*m/g, '').slice(0, 300));   // eslint-disable-line no-control-regex
  if (process.env.GITHUB_ACTIONS) console.log(code ? `::error title=${t0}::${esc(plain.slice(-70).join('\n'))}` : `::notice title=${t0}::${esc(plain.slice(-14).join('\n'))}`);
  process.exit(code === null ? 1 : code);
});
