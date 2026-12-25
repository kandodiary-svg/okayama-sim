'use strict';
/* ブラウザ版のページから、Windows 版のページを作る（desktop/.gen）。ゲーム本体（okaden.js など）は同じ物をそのまま使う。
   違い: ①設定画面・セーブの写し（desktop/bridge.js）を先に読む ②外のサイトから読む予備の script を外す ③ページの中に書かれた script の検査値を控え、CSP でそれ以外を動かさない
     node scripts/gen.js */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const HERE = path.join(__dirname, '..');
const REPO = path.join(HERE, '..');
const OUT = path.join(HERE, '.gen');
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const hashes = new Set();
const hosts = new Set();

function once(text, from, to) {
  const n = text.split(from).length - 1;
  if (n !== 1) throw new Error(`${n} 個見つかりました（1 個のはず）: ${from.slice(0, 80)}`);
  return text.replace(from, () => to);
}

function finish(name, html) {
  /* 外のサイトの script を読む行は残さない */
  html = html.replace(/<script>window\.THREE\|\|document\.write\('<script src="https:\/\/cdnjs[^\n]*\n/g, '');
  if (/<script[^>]+src="https?:/i.test(html) || /src="https?:[^"]*"><\\\/script>/i.test(html)) throw new Error(`${name}: 外のサイトの script が残っています`);
  if (/\son[a-z]+="/i.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))) throw new Error(`${name}: 属性に書いた script があります（CSP で動きません）`);
  for (const m of html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) hashes.add(`sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}`);
  for (const m of html.matchAll(/href="https:\/\/([^/"?#]+)/g)) hosts.add(m[1].toLowerCase());
  fs.writeFileSync(path.join(OUT, name), html);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'desktop'), { recursive: true });

const HEAD = '<link rel="stylesheet" href="desktop/desktop.css">\n<script src="desktop/bridge.js"></script>\n';
for (const page of ['index.html', 'play.html']) {
  let html = read(page).replace(/\r\n/g, '\n');
  /* 新幹線ホームの録音（sfx/sanyo-platform-user.m4a）は、駅のメロディーの権利者から配る許しがあるかを確かめられていないので、配布物に入れない。
     ゲームに元からある合成音で鳴り、自分の録音を選ぶ機能はそのまま使える。許しを確かめられたら、ここの 2 行と electron-builder.config.js・licenses.js の指定を外す */
  html = once(html, 'window.OKA_SANYO_BUNDLED=true;', 'window.OKA_SANYO_BUNDLED=false;');
  html = once(html, '添付参考音源を接近・上り／下り等の発車メロディーに分けて使用します。別の約74秒の参考録画または音声ファイル', '最初は合成音で鳴ります。約74秒の参考録画または音声ファイル');
  const first = html.indexOf('<script>');
  html = html.slice(0, first) + HEAD + html.slice(first);
  finish(page, html);
}
{
  /* フライト（別ページ）。場所は /flight.html、部品は /flight/ から */
  let html = read('flight/index.html').replace(/\r\n/g, '\n');
  html = html.replace(/<head([^>]*)>/i, (m) => `${m}\n<base href="flight/">\n<link rel="stylesheet" href="../desktop/desktop.css">\n<script src="../desktop/bridge.js"></script>`);
  if (!html.includes('<base href="flight/">')) html = `<base href="flight/">\n${html}`;
  finish('flight.html', html);
}
{
  const f = path.join(OUT, 'index.html');
  fs.writeFileSync(f, once(fs.readFileSync(f, 'utf8'), 'class="flightlink" href="flight/"', 'class="flightlink" href="flight.html"'));
}
for (const f of ['i18n_en.js', 'menu_bg.jpg', 'LICENSE']) fs.copyFileSync(path.join(REPO, f), path.join(OUT, f));
{
  /* 配布の条件を確かめられていない音 3 つ（index.html の出典に「確認中」とある物）は収録せず、条件のはっきりした音で代える:
     走行音・轟音 = 同じ場面用の CC0 の録音（v39 の物）、到着のチャイム = scripts/chime.js で作るオリジナル */
  let js = read('okaden.js');
  js = once(js, '"sfx/hs_u_cruise.wav"', '"sfx/hs_cruise.wav"'); js = once(js, '"sfx/hs_u_roar.wav"', '"sfx/hs_roar.wav"'); js = once(js, '"sfx/hs_u_chime.mp3"', '"desktop/hs_chime.wav"');
  /* 生活モードの BGM 2 曲（audio/life/*.mp3）は、出どころの記録が無いので収録せず、scripts/bgm.js で作るオリジナルの曲で代える。確かめられたら、この 2 行と electron-builder.config.js・licenses.js の指定を外す */
  js = once(js, '"audio/life/cozy-game-loop.mp3"', '"desktop/bgm_day.wav"'); js = once(js, '"audio/life/evening-regional-city.mp3"', '"desktop/bgm_evening.wav"');
  { const bgm = require('./bgm'); fs.writeFileSync(path.join(OUT, 'desktop', 'bgm_day.wav'), bgm.day()); fs.writeFileSync(path.join(OUT, 'desktop', 'bgm_evening.wav'), bgm.evening()); }
  fs.writeFileSync(path.join(OUT, 'okaden.js'), js);
  fs.writeFileSync(path.join(OUT, 'desktop', 'hs_chime.wav'), require('./chime').wav());
}
for (const m of read('okaden.js').matchAll(/href=\\?["']https:\/\/([^/"'?#\\]+)/g)) hosts.add(m[1].toLowerCase());
for (const f of ['bridge.js', 'desktop.css', 'splash.html']) fs.copyFileSync(path.join(HERE, 'ui', f), path.join(OUT, 'desktop', f));
fs.copyFileSync(path.join(HERE, 'build', 'icon.png'), path.join(OUT, 'desktop', 'icon.png'));
fs.writeFileSync(path.join(OUT, 'desktop', 'licenses.html'), require('./licenses').html(REPO, HERE));
for (const f of ['splash.html', 'licenses.html']) for (const m of fs.readFileSync(path.join(OUT, 'desktop', f), 'utf8').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) hashes.add(`sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}`);
for (const f of ['licenses.html']) for (const m of fs.readFileSync(path.join(OUT, 'desktop', f), 'utf8').matchAll(/href="https:\/\/([^/"?#]+)/g)) hosts.add(m[1].toLowerCase());
hosts.add('github.com'); hosts.add('okayama-sim.pages.dev');
const manifest = { inlineScripts: [...hashes].sort(), externalHosts: [...hosts].sort() };
fs.writeFileSync(path.join(OUT, 'desktop', 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`.gen: ${fs.readdirSync(OUT).length} files, inline scripts ${manifest.inlineScripts.length}, link hosts ${manifest.externalHosts.length}`);
