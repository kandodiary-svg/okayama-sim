'use strict';
/* 読み込み中のメモリーの内訳を測る（計測専用。main には入れない）。Chrome の memory-infra で、種類ごとの量を取る */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process'), { chromium } = require('playwright-core');
const root = path.join(__dirname, '../..'), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const url = process.env.URL_ || 'play.html?m=walk&mute=1', name = process.env.NAME || 'walk', esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!path.resolve(f).startsWith(path.resolve(root))) { r.writeHead(403); return r.end(); } fs.stat(f, (e, s) => { if (e || !s.isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'max-age=600' }); fs.createReadStream(f).pipe(r); }); });
(async () => {
  await new Promise((r) => srv.listen(8816, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = []; pg.on('pageerror', (e) => errs.push(e.message.slice(0, 200))); pg.on('crash', () => errs.push('CRASH'));
  await pg.addInitScript(() => { const W = []; const c0 = Document.prototype.createElement; Document.prototype.createElement = function (n, o) { const e = c0.call(this, n, o); if (/^canvas$/i.test(n)) W.push(new WeakRef(e)); return e; };
    window.__cv = () => { let n = 0, mb = 0; for (const r of W) { const c = r.deref(); if (c) { n++; mb += c.width * c.height * 4 / 1e6; } } return [W.length, n, mb | 0]; }; if (window.SpeechSynthesis) SpeechSynthesis.prototype.speak = () => {}; });
  const c = await b.newBrowserCDPSession(), ev = []; c.on('Tracing.dataCollected', (d) => { for (const e of d.value) ev.push(e); });
  await c.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } } });
  const t0 = Date.now(), rows = [], marks = {}; await pg.goto('http://127.0.0.1:8816/' + url, { waitUntil: 'commit' });
  let ready = 0, last = 0, lastS = '', end = 0;
  const race = (p, ms) => Promise.race([p.catch(() => null), sleep(ms).then(() => null)]);
  const priv = () => { try { return cp.execSync('powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"name=\'chrome.exe\'\\" | ForEach-Object { $t=if($_.CommandLine -match \'--type=([a-z-]+)\'){$matches[1]}else{\'browser\'}; $t+\' \'+[int]($_.PrivatePageCount/1MB) }"', { timeout: 20000 }).toString().trim().split(/\s*\n\s*/).map((x) => x.split(' ')).reduce((a, [k, v]) => { a[k] = (a[k] || 0) + +v; return a; }, {}); } catch (e) { return {}; } };
  while (Date.now() - t0 < 1500000) {
    const s = await race(pg.evaluate(() => [window.__playReady === true, (document.querySelector('.pl-txt') || {}).textContent || '', performance.memory.usedJSHeapSize / 1e6 | 0, ...window.__cv(), window.__renderer ? window.__renderer.info.memory.textures : 0, window.__CvFree ? window.__CvFree.gone + '/' + (window.__CvFree.mb | 0) + '/' + window.__CvFree.back : '', window.__MemTrim ? window.__MemTrim.freed / 1e6 | 0 : 0]), 60000);
    const sec = (Date.now() - t0) / 1000 | 0, p = priv(); rows.push(`${sec} R${p.renderer | 0} G${p['gpu-process'] | 0} ` + (s ? `js${s[2]} cv${s[4]}/${s[3]} ${s[5]}MB tex${s[6]} free${s[7]} trim${s[8]}${s[0] ? ' READY' : ''} ${s[1].slice(0, 12)}` : '(busy)'));
    if (s && (s[1] !== lastS || sec - last > 60 || (s[0] && !ready))) { lastS = s[1]; last = sec; const d = await race(c.send('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' }), 90000); if (d) marks[parseInt(d.dumpGuid, 16)] = marks[d.dumpGuid] = sec + ' ' + s[1].slice(0, 12); }
    if (errs.includes('CRASH')) break; if (s && s[0] && !ready) { ready = sec; end = Date.now() + 90000; } if (end && Date.now() > end) break; await sleep(4000);
  }
  const done = new Promise((r) => c.once('Tracing.tracingComplete', r)); await c.send('Tracing.end'); await race(done, 120000);
  const pn = {}, D = {}; for (const e of ev) { if (e.ph === 'M' && e.name === 'process_name') pn[e.pid] = e.args.name; }
  for (const e of ev) { if (e.ph !== 'v' && e.ph !== 'V') continue; const A = e.args.dumps && e.args.dumps.allocators; if (!A) continue; const o = ((D[e.id] = D[e.id] || {})[e.pid] = D[e.id][e.pid] || {});
    for (const [k, v] of Object.entries(A)) { const z = v.attrs && (v.attrs.size || v.attrs.effective_size); if (z) o[k] = parseInt(z.value, 16) / 1048576; } }
  const dumps = Object.entries(D).map(([id, P]) => { let tot = 0; const L = []; for (const [pid, o] of Object.entries(P)) { const big = {}; for (const [k, v] of Object.entries(o)) { const q = k.split('/').map((x) => x.replace(/0x[0-9a-f]+|_?\d{3,}|isolate_\S+/gi, '#')).slice(0, 3).join('/'), depth = k.split('/').length; if (depth <= 3) big[q] = (big[q] || 0) + v; } const top = Object.entries(big).filter((x) => x[1] >= 40).sort((a, b) => b[1] - a[1]).slice(0, 14); for (const x of top) tot += x[1]; if (top.length) L.push((pn[pid] || pid) + ': ' + top.map((x) => x[0] + ' ' + (x[1] | 0)).join(', ')); } return { id, tot, L }; });
  const say = (t, s) => { console.log('## ' + t + '\n' + s); for (let i = 0, k = 0; i < s.length && k < 3; i += 3800, k++) console.log(`::notice title=mem ${name} ${t} ${k}::${esc(s.slice(i, i + 3800))}`); };
  say('rows', `ready ${ready}s errs ${errs.slice(0, 4).join('|')}\n` + rows.filter((x, i) => rows.length < 90 || i % Math.ceil(rows.length / 90) === 0 || /READY/.test(x)).join('\n'));
  dumps.sort((a, b) => b.tot - a.tot); say('dumps', dumps.slice(0, 4).map((d) => (marks[d.id] || marks[parseInt(d.id, 16)] || d.id) + '\n' + d.L.join('\n')).join('\n\n'));
  await b.close().catch(() => {}); process.exit(0);
})().catch((e) => { console.log(`::notice title=mem ${name} error::${esc(e.stack).slice(0, 1500)}`); process.exit(1); });
