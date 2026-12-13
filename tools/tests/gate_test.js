// v184: 自動改札機（GateKit）の動作テスト。リポジトリの一番上を :8806 で配って node tools/tests/gate_test.js（通れない向きは扉の手前で止まり、通れる通路は通り抜ける）
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const logs = []; p.on('pageerror', e => logs.push('PAGEERR ' + e.message)); p.on('console', m => { if (/shader|error/i.test(m.text())) logs.push(m.text().slice(0,200)); });
  await p.goto('http://localhost:8806/play.html?m=walk', { timeout: 300000 });
  await p.waitForFunction(() => { const b=document.getElementById('start'); return b && !b.disabled; }, null, { timeout: 400000 });
  await p.evaluate(() => document.getElementById('start').click());
  await p.waitForFunction(() => window.__Station && window.__Station.built, null, { timeout: 400000 });
  await p.waitForTimeout(5000);
  const run = (u0, v, dir, sec) => p.evaluate(([u0, v, dir, sec]) => { const S = window.__Station, W = window.__Walk; const [x, z] = S.xzOf(u0, v);
      window.__walkTo(x, 9.6, z, Math.atan2(0.4843 * dir, -0.8749 * dir)); const out = [];
      for (let t = 0; t < sec; t += 0.05) { window.__walkSim(['w'], 0.05, true); S.update(W.x, W.z, W.y); if (Math.round(t * 20) % 10 === 0) { const [u, vv] = S.uvOf(W.x, W.z); out.push(u.toFixed(2)); } }
      const R = S.gates[0]; const [u, vv] = S.uvOf(W.x, W.z);
      return { end: [u.toFixed(2), vv.toFixed(2)], trace: out.join(' '), st: JSON.stringify(R.state), flaps: R.flaps.filter(f => f.t > 0).map(f => f.j + ':' + f.t.toFixed(2)).join(','), ov: R.ov.visible }; }, [u0, v, dir, sec]);
  console.log('NG aisle3 from passage', JSON.stringify(await run(-5.5, -2.5, 1, 4)));
  await p.evaluate(() => { const S = window.__Station; const [x, z] = S.xzOf(-4, -1); const [lx, lz] = S.xzOf(-8, -2.5); window.__camfix = { pos: [x, 10.9, z], look: [lx, 10.1, lz], fov: 55 }; document.head.insertAdjacentHTML('beforeend','<style>body *:not(canvas){visibility:hidden !important}</style>'); });
  await p.waitForTimeout(15000); console.log(await p.evaluate(()=>window.__Station.gates[0].flaps.filter(f=>f.t>0).map(f=>f.j+":"+f.t.toFixed(2)).join(","))); await p.screenshot({ path: '/tmp/g/ng.png', timeout: 120000 });
  console.log('back out', JSON.stringify(await run(-7.0, -2.5, -1, 2)));
  console.log('OK aisle2 enter', JSON.stringify(await run(-5.5, -3.5, 1, 5)));
  console.log('OK aisle2 exit', JSON.stringify(await run(-11, -3.5, -1, 5)));
  console.log('OK aisle11 wide enter', JSON.stringify(await run(-5.5, 5.67, 1, 5)));
  console.log('NG aisle1 exit-from-inside', JSON.stringify(await run(-11, -4.5, -1, 4)));
  console.log('OK aisle1 enter', JSON.stringify(await run(-5.5, -4.5, 1, 5)));
  console.log(logs.slice(0, 10).join('\n'));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
