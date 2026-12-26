'use strict';
/* 読み込みが固まる不具合を探す（計測専用。main には入れない）。ヘリの読み込みを何度も行い、ページが 90 秒返事をしなくなったら、止まっている所の呼び出しの列を残す */
const fs = require('node:fs'), { launch, sleep } = require('./driver');
const exe = process.env.OKASIM_EXE, args = (process.env.OKASIM_ARGS || '').split(' ').filter(Boolean), N = +process.env.N || 4, mode = process.env.MODE || 'heli';
const R = [], esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const race = (p, ms) => Promise.race([p.then((v) => ({ v }), (e) => ({ e: String(e).slice(0, 200) })), sleep(ms).then(() => ({ late: true }))]);
(async () => {
  for (let k = 0; k < N; k++) {
    const T0 = Date.now(), a = await launch({ exe, args }), g = a.game, con = []; let out = '', last = '';
    g.on('console', (m) => { con.push(((Date.now() - T0) / 1000 | 0) + 's ' + m.text().slice(0, 160)); if (con.length > 60) con.shift(); }); g.on('crash', () => { out = 'crash'; });
    try {
      await g.waitForSelector('#start:not([disabled])'); await g.evaluate(() => { localStorage.setItem('okaden.gfx', 'low'); localStorage.setItem('okaden.litelv', '2'); }); await g.reload(); await g.waitForSelector('#start:not([disabled])');
      await g.click(`.mode-opt[data-mode="${mode}"]`); await sleep(300); await g.click('#start'); await g.waitForURL(/play\.html/);
      const c = await g.context().newCDPSession(g); const scripts = new Map(); let paused = null; c.on('Debugger.scriptParsed', (s) => scripts.set(s.scriptId, s.url)); c.on('Debugger.paused', (p) => { paused = p; }); await c.send('Debugger.enable');
      const t1 = Date.now(); let quiet = 0;
      while (!out) {
        const r = await race(g.evaluate(() => [window.__playReady === true, (document.querySelector('.pl-txt') || {}).textContent || '', Math.round(performance.now()), performance.memory.usedJSHeapSize / 1e6 | 0]), 15000);
        if (r.v) { quiet = 0; last = JSON.stringify(r.v); if (r.v[0]) { out = 'ok'; break; } } else { quiet++; if (quiet >= 6) { out = 'HANG'; break; } }
        if (Date.now() - t1 > 900000) { out = 'SLOW'; break; } await sleep(2000);
      }
      const sec = (Date.now() - t1) / 1000 | 0; let more = '';
      if (out !== 'ok') {
        for (let q = 0; q < 3; q++) { paused = null; await race(c.send('Debugger.pause'), 5000); for (let i = 0; i < 40 && !paused; i++) await sleep(500);
          more += `\n-- pause ${q}: ` + (paused ? paused.callFrames.slice(0, 14).map((f) => `${f.functionName || '(anon)'} ${(f.url || scripts.get(f.location.scriptId) || '').split('/').pop()}:${f.location.lineNumber + 1}:${f.location.columnNumber}`).join(' < ') : '返事なし（JavaScript の外で止まっている）');
          if (paused) { const f = paused.callFrames[0]; const v = await race(c.send('Debugger.evaluateOnCallFrame', { callFrameId: f.callFrameId, expression: 'performance.now()|0', returnByValue: true }), 5000); more += ' @' + JSON.stringify(v.v && v.v.result && v.v.result.value); await race(c.send('Debugger.resume'), 5000); await sleep(4000); } }
        try { more += '\n-- procs: ' + require('node:child_process').execSync('powershell -NoProfile -Command "Get-Process OkayamaSimulator | ForEach-Object { $_.Id.ToString() + \' cpu \' + [int]$_.CPU + \' MB \' + [int]($_.PrivateMemorySize64/1MB) }; [int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1024)"').toString().replace(/\s+/g, ' '); } catch (e) { more += String(e).slice(0, 100); }
        more += '\n-- last: ' + last + '\n-- console:\n' + con.slice(-25).join('\n');
      }
      R.push(`${k} ${out} ${sec}s`); console.log(R.at(-1) + more); if (more) console.log(`::notice title=hunt ${out}::${esc((R.at(-1) + more).slice(0, 3900))}`);
    } catch (e) { R.push(`${k} error ${e.message.split('\n')[0]}`); console.log(R.at(-1)); }
    try { a.child.kill(); } catch { /* 終わっている */ } await sleep(3000); try { require('node:child_process').execSync('taskkill /F /T /IM OkayamaSimulator.exe', { stdio: 'ignore' }); } catch { /* 無い */ } await sleep(2000);
  }
  console.log(`::notice title=hunt all::${esc(R.join('\n'))}`); process.exit(0);
})();
