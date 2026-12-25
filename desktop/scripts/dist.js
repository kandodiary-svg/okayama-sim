'use strict';
/* 配布ファイルを作る。
     node scripts/dist.js                 x64 と arm64 のインストーラーと、x64 のポータブル版
     node scripts/dist.js --arch arm64    そのパソコンの分だけ（確認用）
     node scripts/dist.js --dir           固めずに、動く形のフォルダーだけ作る（確認用）
   出来上がり: desktop/dist（OKASIM_DIST で変えられる） */
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { build, Arch, Platform } = require('electron-builder');
const config = require('../electron-builder.config');

const HERE = path.join(__dirname, '..');
const REPO = path.join(HERE, '..');
const args = process.argv.slice(2);
const value = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const only = value('--arch');
const dirOnly = args.includes('--dir');
const archs = only ? [only] : ['x64', 'arm64'];
const OUT = path.resolve(HERE, config.directories.output);
const version = require('../package.json').version;
const LIMIT = 2 * 1024 * 1024 * 1024;   // GitHub Releases の 1 ファイルの上限

function unpacked(arch) { return path.join(OUT, arch === 'x64' ? 'win-unpacked' : `win-${arch}-unpacked`); }

/* ポータブル版: 同じ中身に portable.txt（この印があると、設定とセーブを同じフォルダーの UserData に置く）と説明を足して ZIP にする */
async function portable(arch) {
  const { getPath7za } = require('app-builder-lib/out/toolsets/7zip');
  const dir = unpacked(arch), name = `OkayamaSimulator-${version}-${arch}-portable`, stage = path.join(OUT, name), zip = path.join(OUT, `${name}.zip`);
  fs.rmSync(stage, { recursive: true, force: true }); fs.rmSync(zip, { force: true });
  fs.renameSync(dir, stage);
  try {
    fs.writeFileSync(path.join(stage, 'portable.txt'), '\ufeffこのファイルがあると、設定とセーブデータを、このフォルダーの中の UserData に保存します。\r\n消さないでください。\r\n');
    fs.copyFileSync(path.join(HERE, 'build', 'portable-readme.txt'), path.join(stage, 'README.txt'));
    /* データの大半は圧縮済みの絵と音なので、強く固めても小さくならない */
    execFileSync(await getPath7za(), ['a', '-tzip', '-mx=3', '-mcu=on', '-bd', '-bso0', zip, name], { cwd: OUT, stdio: 'inherit' });
  } finally {
    fs.rmSync(path.join(stage, 'portable.txt'), { force: true }); fs.rmSync(path.join(stage, 'README.txt'), { force: true });
    fs.renameSync(stage, dir);
  }
  return zip;
}

(async () => {
  const t0 = Date.now();
  execFileSync(process.execPath, [path.join(__dirname, 'gen.js')], { stdio: 'inherit' });
  await require('./raw').unpack(path.join(REPO, 'data'), path.join(HERE, '.raw'));
  await require('./pack').pack(path.join(REPO, 'flight'), path.join(HERE, '.raw', 'flight.asar'));
  const made = await build({
    targets: Platform.WINDOWS.createTarget(dirOnly ? 'dir' : 'nsis', ...archs.map((a) => Arch[a])),
    config, projectDir: HERE, publish: 'never',
  });
  const files = [...made];
  if (!dirOnly) for (const arch of only ? archs : ['x64']) files.push(await portable(arch));
  const sums = [];
  for (const f of files.filter((x) => /\.(exe|zip)$/.test(x))) {
    const size = fs.statSync(f).size; if (size >= LIMIT) throw new Error(`${path.basename(f)} が 2GB を超えました（GitHub Releases に置けません）`);
    const h = crypto.createHash('sha256'); for await (const b of fs.createReadStream(f)) h.update(b);
    sums.push(`${h.digest('hex')}  ${path.basename(f)}`); console.log(`${path.basename(f)}  ${(size / 1e6).toFixed(0)} MB`);
  }
  if (sums.length) fs.writeFileSync(path.join(OUT, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
  console.log(`dist: ${((Date.now() - t0) / 1000).toFixed(0)} s → ${OUT}`);
})().catch((e) => { console.error(e); process.exit(1); });
