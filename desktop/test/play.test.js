'use strict';
/* 街を本当に開いて遊ぶ試験。メニューのボタンを押す → 街が開く → キーで動かす → 画面を撮る → 終了、を乗り物ごとに行う。
     OKASIM_MODES=tram,walk node --test test/play.test.js     （省くと全部）
     OKASIM_OUT=<フォルダー>                                   画面と計測の結果を残す
     OKASIM_BEHIND=1                                           ほかの作業のじゃまをしないよう、画面の右の外に開く
     OKASIM_GFX=low                                            画質の段階
   重い試験なので 1 つずつ順に行う。1 つの乗り物で、普通のパソコンで 1〜3 分 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launch, sleep, thin } = require('./driver');

const exe = process.env.OKASIM_EXE || undefined;
const extra = (process.env.OKASIM_ARGS || '').split(' ').filter(Boolean);
const out = process.env.OKASIM_OUT || fs.mkdtempSync(path.join(os.tmpdir(), 'okasim-play-'));
const gfx = process.env.OKASIM_GFX || 'std';
const LIMIT = (Number(process.env.OKASIM_LIMIT) || 420) * 1000;
const slow = Number(process.env.OKASIM_SLOW) || 1;   // 絵を描く部品が無い自動試験の機械では、動くのを長めに待つ
fs.mkdirSync(out, { recursive: true });

const hold = async (g, key, ms) => { await g.keyboard.down(key); await sleep(ms * slow); await g.keyboard.up(key); };
const tap = async (g, key, n = 1) => { for (let i = 0; i < n; i++) { await g.keyboard.press(key, { delay: 60 }); await sleep(250); } };
const until = (g, fn, arg, ms = 60000) => g.waitForFunction(fn, arg, { polling: 500, timeout: ms * slow });
/* 自分のいる所（乗り物・人）。動いたかどうかは、画面の絵ではなくこの値で見る */
const where = (g) => g.evaluate(() => { const S = window.__S, c = window.__cam.position, W = window.__Walk, C = window.__Car && window.__Car.C; const w = W && W.active, k = !w && C && C.active; const o = w ? W : k ? C : c; return { mode: S.mode, v: k ? C.v : S.speed || 0, x: o.x, y: w ? W.y : c.y, z: o.z }; });
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const moved = async (g, from, m, ms = 60000) => { const t0 = Date.now(); let d = 0; while (Date.now() - t0 < ms * slow) { d = far(from, await where(g)); if (d >= m) return +d.toFixed(1); await sleep(500); } assert.fail(`${ms / 1000} 秒で ${d.toFixed(1)} m しか動きませんでした（${m} m のはず）`); };
const shot = (g, name) => g.screenshot({ path: path.join(out, `${name}.png`), timeout: 60000 * slow }).catch(() => {});

/* 路面電車・JR・新幹線: 扉を閉め、ブレーキを緩め、力行を入れて走り、止める */
const rail = async (g) => {
  await until(g, () => window.__S.running, null); const a = await where(g); await sleep(1500);
  if (await g.evaluate(() => window.__S.doorOpen > 0.02 || window.__S.doorOpen === true)) { await tap(g, 'd'); await until(g, () => !(window.__S.doorOpen > 0.02 || window.__S.doorOpen === true), null, 90000); }
  await tap(g, 'ArrowUp', 9); await tap(g, 'w', 4); const d = await moved(g, a, 8, 90000), top = (await where(g)).v;
  await tap(g, 'c'); await tap(g, 'ArrowDown', 5); await until(g, () => Math.abs(window.__S.speed) < 0.3, null, 90000); return { moved: d, speed: +top.toFixed(2) };
};
/* 時間帯（N）・天気（M）を順に変えて、それぞれ描けるか（時刻表どおりの運転中は変えられない決まりなので、車で見る） */
const weather = async (g, name) => {
  const seen = []; for (let i = 0; i < 4; i++) { await tap(g, 'n'); await sleep(1200 * slow); seen.push(await g.evaluate(() => window.__Env.st.time)); if (i === 1) await shot(g, `${name}-time`); }
  for (let i = 0; i < 3; i++) { await tap(g, 'm'); await sleep(1500 * slow); seen.push(await g.evaluate(() => window.__Env.wx())); await shot(g, `${name}-weather${i + 1}`); } assert.equal(new Set(seen).size, 7, `時間帯 4 つと天気 3 つ: ${seen}`); return seen;
};
/* 音: 出ていく音の大きさを、ゲームの中の計測で見る（スピーカーから聞こえるかは、機械では確かめられない） */
const audio = async (g) => {   /* ゲームの出口の音の大きさ（dBFS。0 が最大、無音は -180） */
  const r = await g.evaluate(async () => { let top = -180; for (let i = 0; i < 60; i++) { const v = window.__Snd.level(); if (v) top = Math.max(top, v.peak); await new Promise((ok) => setTimeout(ok, 100)); } return { peak: top, state: window.__Snd.debug().ctx }; });
  assert.ok(r.peak > -70, `音が出ていない: ${JSON.stringify(r)}`); return r.peak;
};

/* 人・車・木などのまとめて置く物は、使っている数の分だけ GPU へ送る（three.js の手直し 7）。送ってある中身が、手元の並びと同じかを読み戻して確かめる */
const instances = (g) => g.evaluate(async () => {
  if (window.__thin) await new Promise((ok) => { window.__thin.after = ok; window.__thin.soon = true; });   // 間をあけて描いている時は、描いた直後に比べる
  const gl = window.__renderer.getContext(), R = gl.COPY_READ_BUFFER; let checked = 0, partial = 0; const bad = [];
  const one = (a, c, w, always) => {
    if (!a || !a.okaBuf || a.isInterleavedBufferAttribute || a.okaTrim || a.version !== a.okaVer) return;   // 画面の外で描かれていない物は、まだ送られていない
    const need = Math.min(a.count, Math.ceil(c / (a.meshPerAttribute || 1))), k = (always || a.okaUp === undefined ? need : Math.min(need, a.okaUp)) * a.itemSize; if (!k) return; checked++; if (a.okaUp !== undefined) partial++;
    const r = new a.array.constructor(k); gl.bindBuffer(R, a.okaBuf); gl.getBufferSubData(R, 0, r);
    for (let i = 0; i < k; i++) if (!Object.is(r[i] + 0, a.array[i] + 0)) { bad.push(`${w} 数 ${c} 送った数 ${a.okaUp} ${i} 番目 ${r[i]} ≠ ${a.array[i]}`); break; }
  };
  window.__scene.traverseVisible((o) => { if (!o.isInstancedMesh) return; const F = !o.frustumCulled && !o.okaHide && !o.okaShadowOnly;   /* 影だけの物は、影を描かない画質では送られない */ one(o.instanceMatrix, o.count, '置き場所', F); one(o.instanceColor, o.count, '色', F); for (const k in o.geometry.attributes) if (o.geometry.attributes[k].isInstancedBufferAttribute) one(o.geometry.attributes[k], o.count, k, F); });
  gl.bindBuffer(R, null); return { checked, partial, bad: bad.slice(0, 5) };
});

/* 看板などの絵は、GPU へ送った後にキャンバスを手放し、読まれた時に戻す（CvFree）。描いた絵と、戻した絵が同じかを確かめる。圧縮する物（TexPack）は、見分けられない違いまで */
const pictures = (g) => g.evaluate(async (most) => {
  const st = window.__CvFree, R = window.__renderer; if (!st || !st.on) return { off: true };
  const L = [[512, 128, 0, true, true], [300, 77, 1, false, true], [512, 128, 1, true, true], [512, 128, 0, true, false]].map(([w, h, clear, flip, plain]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (!clear) { x.fillStyle = '#1b3f7a'; x.fillRect(0, 0, w, h); }
    x.fillStyle = clear ? '#f42' : '#fff'; x.font = `bold ${h >> 1}px sans-serif`; x.fillText('岡山駅前 Aa', 8, h * 0.6); c.__note = w; const d = x.getImageData(0, 0, w, h).data.slice(), t = new window.THREE.CanvasTexture(c); t.flipY = flip; t.okaNoPack = plain; R.initTexture(t); return { t, d, w, h, plain };
  });
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), weak = () => L.every((e) => e.t.okaWeak), left = () => L.filter((e) => !(e.t.okaWeak && e.t.okaWeak.gone())).length;
  const t0 = performance.now(); while (performance.now() - t0 < most && !weak()) await wait(500); const held = L.filter((e) => e.t.okaWeak).length; for (let i = 0; i < 20; i++) { await wait(500); if (typeof gc === 'function') gc(); await wait(500); if (!left()) break; } await wait(4000);   // 弱い参照を読んだ処理の間は片付かないので、gc は別の処理で呼ぶ
  const kept = left(), n = st.back, diff = L.map((e) => {
    const c = e.t.image, d = c.getContext('2d').getImageData(0, 0, e.w, e.h).data; let m = c.__note === e.w ? 0 : 999;
    for (let k = 0; k < d.length; k += 4) { const a = e.d[k + 3] / 255, b = d[k + 3] / 255; for (let q = 0; q < 3; q++) m = Math.max(m, Math.abs(e.d[k + q] * a - d[k + q] * b)); m = Math.max(m, Math.abs(e.d[k + 3] - d[k + 3])); }
    e.t.dispose(); return m; });
  return { released: st.gone, mb: Math.round(st.mb), packed: window.__TexPack.cv, left: window.__TexPack.left, held, kept, back: st.back - n, exact: Math.max(diff[0], diff[1], diff[2]), packedDiff: diff[3] };
}, 90000 * slow);

const MODES = {
  tram: { play: async (g) => ({ ...await rail(g), sound: await audio(g) }) },
  jr: { pick: async (g) => { await g.click('.hstart-opt[data-cat="sanyo"]'); await sleep(800); }, play: rail },
  shinkansen: { mode: 'jr', pick: async (g) => { await g.click('.hstart-opt[data-cat="hs"]'); await sleep(800); }, play: rail },
  bus: { play: async (g) => {
    const a = await where(g); await sleep(2500);
    const hard = await g.evaluate(() => !!(window.__BusX && window.__BusX.on));
    if (hard) {   /* 上級者モード: ベルト → キー → セル → 空気がたまるのを待つ → 扉 → 2 速 → パーキングブレーキ解除 → クラッチをつなぐ */
      await tap(g, 'u'); if (!await g.evaluate(() => window.__BusX.X.key)) await tap(g, 'o'); await sleep(900);
      if (!await g.evaluate(() => window.__BusX.X.eng)) { await g.keyboard.down('o'); await until(g, () => window.__BusX.X.eng, null, 20000); await g.keyboard.up('o'); }
      await until(g, () => window.__BusX.airOk(), null, 120000);
    }
    if (await g.evaluate(() => !!window.__Bus.st.doors)) { await tap(g, 'f'); await sleep(4000 * slow); }
    if (hard) { await g.keyboard.down('Shift'); await sleep(900 * slow); await g.keyboard.press('Digit2'); await sleep(500); await g.keyboard.press('KeyB'); await g.keyboard.down('KeyW'); await sleep(500); await g.keyboard.up('Shift'); await sleep(7000 * slow); await g.keyboard.up('KeyW'); }
    else await hold(g, 'w', 8000);
    const d = await moved(g, a, 5, 8000); await hold(g, 's', 5000); return { hard, moved: d };
  } },
  car: { play: async (g) => {
    const a = await where(g); await sleep(2500); await hold(g, 'w', 6000); const d = await moved(g, a, 8, 5000);
    const map = await g.evaluate(() => { const b = document.getElementById('navp-q'); return !!b; }); await tap(g, 'v'); await sleep(800); await shot(g, 'car-view2'); await hold(g, 's', 3000); return { moved: d, map, sound: await audio(g), env: await weather(g, 'car') };
  } },
  /* v345: メニューでタクシー営業を選んで街を開くだけで、営業が始まる（v336〜v338 は「読み込み中です。もう一度お試しください」と出たまま始まらなかった） */
  taxi: { mode: 'car', pick: async (g) => { await g.click('.play-opt[data-play="mission"]'); await sleep(400); await g.click('.quest-opt[data-qid="car_taxishift"]'); await sleep(400); }, play: async (g) => {
    await shot(g, 'taxi-open'); await until(g, () => window.__Taxi.T.on, null, 30000); await sleep(1500);
    const s = await g.evaluate(() => { const w = document.getElementById('qwait'), n = window.__Nav; return { stands: window.__Taxi.T.stands.length, target: n.target && n.target.name, wait: !!w && w.classList.contains('on') }; }); assert.ok(s.stands > 3 && s.target && !s.wait, JSON.stringify(s));
    const a = await where(g); await hold(g, 'w', 6000); return { ...s, moved: await moved(g, a, 5, 5000) };
  } },
  heli: { play: async (g) => { const a = await where(g); await sleep(2000); await hold(g, 'r', 8000); const h = (await where(g)).y - a.y; await hold(g, 'w', 8000); const d = await moved(g, a, 10, 8000); assert.ok(h > 3, `高さが ${h} m しか上がっていない`); await shot(g, 'heli-high'); return { moved: d, up: +h.toFixed(1) }; } },
  walk: { play: async (g) => {
    /* はじめは、停まっている路面電車の開いた扉の前に、扉の方を向いて立っている。前へ歩くと乗ってしまうので、キーで後ろを向いてから街を歩く */
    const start = await g.evaluate(() => !!window.__Walk.car); await shot(g, 'walk-street');
    let d = 0; for (let k = 0; k < 6 && d < 1.5; k++) {
      if (await g.evaluate(() => !!window.__Walk.car)) assert.ok(await leave(g), '路面電車から歩いて降りる');
      const y = await g.evaluate(() => window.__Walk.yaw), aim = k ? 1 : 2.4; for (let n = 0; n < 20; n++) { await hold(g, 'ArrowRight', 300); const q = Math.abs(await g.evaluate(() => window.__Walk.yaw) - y) % (2 * Math.PI); if (Math.min(q, 2 * Math.PI - q) > aim) break; }
      const a = await where(g); await hold(g, 'w', 3000); d = far(a, await where(g));
    } assert.ok(d >= 1.5, `${d} m`); await shot(g, 'walk-street2');
    /* マウスで見回す */
    const y0 = await g.evaluate(() => window.__Walk.yaw); const v = g.viewportSize() || { width: 1200, height: 700 }; await g.mouse.move(v.width * 0.6, v.height * 0.45); await g.mouse.down(); await g.mouse.move(v.width * 0.35, v.height * 0.45, { steps: 8 }); await g.mouse.up(); await sleep(500); const turn = Math.abs(await g.evaluate(() => window.__Walk.yaw) - y0); assert.ok(turn > 0.05, 'マウスで向きが変わる');
    return { startedInTram: start, moved: +d.toFixed(1), turn: +turn.toFixed(2), ride: slow < 4 ? await ride(g) : '省略（絵を描く部品が無い機械では、次の停留場に着くまで時間がかかりすぎる）', sound: await audio(g) };
  } },
  /* 徒歩で、バスと JR に扉から乗り、次の停留所・駅で降りる（乗ってから着くまで本当の時間がかかるので、絵を描く部品のある機械だけ） */
  ride: { mode: 'walk', play: async (g) => { const bus = await ride(g, 'bus'); await shot(g, 'ride-bus'); const jr = await ride(g, 'jr'); await shot(g, 'ride-jr'); return { bus, jr }; } },
  life: { play: life, again: lifeAgain },
};

/* 路面電車・バス・JR に、扉から歩いて乗り、次の停留場で歩いて降りる */
async function ride(g, kind = 'tram') {
  /* 停まって扉が開くまで進め、開いた扉のすぐ外に立つ。乗る・降りるの動きは、本物のキーで行う */
  const find = () => g.evaluate((kind) => {
    const ok = (l) => l.kind === kind && !l.done && l.model.visible && l.doors > 0.9;
    for (let n = 0; n < 1500; n++) { const L = window.__walkServices.filter(ok); for (const l of L) { const p = l.pose; let best = null;
      for (let dx = -14; dx <= 14; dx += 0.25) for (let dz = -14; dz <= 14; dz += 0.25) { const x = p.x + dx, z = p.z + dz, y = window.__camera ? (p.y || 0) : 0; const v = window.__walkVA(x, z, y); if (v && v.enter) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const r of [0.6, 0.9, 1.2]) { const X = x + ax * r, Z = z + az * r; if (window.__walkVA(X, Z, y)) continue; const q = window.__wdbg(X, Z, y); if (q.u && (!best || r < best.r)) best = { r, x: X, z: Z, y: q.d, yaw: Math.atan2(-ax, -az) }; } }
      if (best) { window.__walkTo(best.x, best.y, best.z, best.yaw); return { label: l.label, stop: l.stops[l.index] && l.stops[l.index].name, ...best }; } }
      window.__walkSim([], 1); }
    return null; }, kind);
  /* JR のホームは線路と斜めになっているので、扉ごとの乗り降りの場所（landing）から、体の入る所まで離れて立つ。遠くの駅は、まわりのホームがまだ読まれていないので、岡山駅で乗る */
  const findJr = async () => {
    await g.evaluate(() => { const s = window.__walkServices.filter((l) => l.kind === 'tram').flatMap((l) => l.stops).find((s) => /^岡山駅/.test(s.name) && s.entry); window.__walkTo(s.entry.x, s.entry.y, s.entry.z, 0); }); await sleep(3000 * slow);
    return g.evaluate(() => {
      const cam = window.__camera.position, va = window.__walkVA, at = (t, r, p) => [p.x + Math.sin(t) * r, p.z + Math.cos(t) * r, p.y];
      const free = (x, z, y) => !va(x, z, y) && [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([u, w]) => { const q = window.__wdbg(x + u, z + w, y); return q.u && Math.abs(q.d - y) < 0.3; });
      for (let n = 0; n < 1500; n++) {
        for (const l of window.__walkServices) { if (l.kind !== 'jr' || l.done || !l.model.visible || l.doors < 0.9 || l.dwell < 25 || !/^(山陽本線|赤穂線)/.test(l.label) || !l.stops[l.index + 1] || !l.stops[l.index + 1].entry) continue;   /* 複線で、次の駅が近い線 */
          for (const c of l.cars) for (const d of c.doors) { const p = d.landing; if (!p || Math.hypot(p.x - cam.x, p.z - cam.z) > 900) continue;
            for (let a = 0; a < 32; a++) for (const r of [0.7, 0.9, 1.1]) { const t = (a * Math.PI) / 16, [x, z] = at(t, r, p); if (!free(x, z, p.y) || ![0.3, 0.45, 0.6, 0.75].some((k) => { const v = va(...at(t, -k, p)); return v && v.enter; })) continue; window.__walkTo(x, p.y, z, t + Math.PI); return { label: l.label, stop: l.stops[l.index] && l.stops[l.index].name, x, z, y: p.y }; } } }
        window.__walkSim([], 1); }
      return null; });
  };
  const at = kind === 'jr' ? await findJr() : await find(); assert.ok(at, `停まっている乗り物（${kind}）が見つからない`);
  await g.keyboard.down('w'); try { await until(g, () => !!window.__Walk.car, null, 20000); } finally { await g.keyboard.up('w'); }
  const inside = await g.evaluate(() => ({ label: window.__Walk.car.line.label, i: window.__Walk.car.line.index, yaw: window.__Walk.yaw })); await shot(g, `walk-ride-${kind}`);
  /* 次の停留場で扉が開くまで乗る。早送りでは街の車と信号が動かず、電車が待ったままになるので、本当の時間も流す */
  let open = 'none', shut = false; const t0 = Date.now(); while (open === 'none' && Date.now() - t0 < 240000 * slow) {
    const l = await g.evaluate(() => { const c = window.__Walk.car; if (!c) return null; if (c.line.kind === 'jr') window.__walkSim([], 4); else if (c.line.v > 1) window.__walkSim([], 1); return window.__Walk.car ? { doors: c.line.doors, i: c.line.index, v: c.line.v } : null; });
    if (!l) open = 'out'; else { if (l.doors < 0.1) shut = true; if (shut && l.doors > 0.9) open = 'open'; else await sleep(400); }
  } assert.equal(open, 'open', '次の停留場で扉が開く');
  return { board: at.label, from: at.stop, rode: inside.label, gotOff: await leave(g) };
}
/* 乗っている車両から、開いている扉まで歩いて外へ出る。扉の前までは試験が運び、敷居をまたぐのは本物のキーで行う */
async function leave(g) {
  const n = await g.evaluate(() => (window.__Walk.car ? window.__Walk.car.doors.length : 0));
  for (let k = 0; k < n * 2; k++) {
    const st = await g.evaluate((i) => { const W = window.__Walk, c = W.car; if (!c) return 'out'; for (let q = 0; q < 1200 && c.line.doors < 0.9; q++) { window.__walkSim([], 0.5); if (!W.car) return 'out'; } const d = c.doors[i % c.doors.length]; if (c.line.doors < 0.9) return 'shut'; W.lx = d.side * (c.wx - 0.55); W.lz = d.z; W.yaw = (d.side * Math.PI) / 2; return 'try'; }, k);
    if (st === 'out') return true; await hold(g, 'w', 1500); if (await g.evaluate(() => !window.__Walk.car)) return true;
  }
  return false;
}

/* 岡山で生活: 名前・見た目・家を選んで始める → 店に入って出る → 保存。やり直すと続きから始まる */
async function life(g) {
  assert.equal(await g.evaluate(() => window.__Life.on), true);
  await g.waitForSelector('#lf-name', { timeout: 60000 * slow }); await g.fill('#lf-name', '試験 太郎'); await g.click('#lf-next'); await sleep(800); await shot(g, 'life-setup'); await g.click('#lf-next'); await g.waitForSelector('.lf-home'); await g.click('.lf-home'); await sleep(500); await g.click('#lf-next'); await g.click('[data-k="start0"][data-v="home"]'); await sleep(300); await g.click('#lf-next');
  await until(g, () => window.__Life.mode === 'out', null, 60000); await sleep(3000 * slow);
  /* いちばん近いコンビニの前へ行き、画面の案内どおり F で入る */
  const shop = await g.evaluate(() => { const L = window.__Life, w = L._where(); const c = L._shops().filter((s) => s.kind === 'conv').map((s) => ({ s, d: Math.hypot(s.x - w.x, s.z - w.z) })).sort((a, b) => a.d - b.d); for (const { s } of c.slice(0, 20)) { const p = L._land(s.x, s.z); if (p) { L._tp(p.x, p.z, s.yaw); return s.name; } } return null; }); assert.ok(shop);
  await until(g, () => { const p = document.getElementById('life-prompt'); return p && !p.hidden; }, null, 60000); await sleep(2500); await g.keyboard.press('f'); await until(g, () => window.__Life.mode === 'in', null, 30000); await sleep(3000 * slow); await shot(g, 'life-shop');
  const inside = await g.evaluate(() => { const i = window.__Life._in(); return { kind: i.kind, acts: i.acts.map((a) => a.lab) }; }); assert.equal(inside.kind !== 'home', true);
  await g.evaluate(() => { const i = window.__Life._in(), a = i.acts.find((q) => /出|外/.test(q.lab)); i.set(a.x, a.z); }); await sleep(1200 * slow); await g.keyboard.press('f'); await until(g, () => window.__Life.mode === 'out', null, 30000); await sleep(1500);
  /* BGM が本当に鳴って進んでいるか（時間帯で曲が替わる）と、季節の表示（パソコンの日付で決まる） */
  await until(g, () => (window.__media || []).some((m) => /audio\/life\//.test(m.src) && !m.paused && !m.error && m.currentTime > 1), null, 30000);
  const bgm = await g.evaluate(() => { const m = window.__media.find((x) => /audio\/life\//.test(x.src) && !x.paused); return { src: m.src.split('/').pop(), volume: +m.volume.toFixed(3), seconds: Math.round(m.duration) }; });
  const seasons = await g.evaluate(() => { const now = Date.now, D = Date, out = []; try { for (const m of [3, 6, 9, 0]) { const at = new D(2027, m, 15, 12).getTime(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(at); } static now() { return at; } }; out.push(window.__Life.seasonName()); } } finally { window.Date = D; D.now = now; } return out; }); assert.deepEqual(seasons, ['春', '夏', '秋', '冬']);
  const p = await g.evaluate(() => { window.__Life.save('test'); const P = window.__Life._P(); return { name: P.name, home: P.home, money: P.money, day: P.day, at: window.__Life._where() }; }); return { shop, inside, player: p, bgm, seasons };
}
async function lifeAgain(g, first) {
  await g.click('.mode-opt[data-mode="life"]'); await sleep(500); const label = await g.textContent('#start'); assert.match(label, /続き/);
  await g.click('#start'); await g.waitForFunction(() => window.__playReady === true, null, { polling: 500, timeout: LIMIT }); await until(g, () => ['out', 'in'].includes(window.__Life.mode), null, 60000);
  const q = await g.evaluate(() => { const P = window.__Life._P(); return { name: P.name, home: P.home, money: P.money, at: window.__Life._where() }; }); assert.equal(q.name, first.player.name); assert.equal(q.home, first.player.home); assert.equal(q.money, first.player.money); q.apart = +far(q.at, first.player.at).toFixed(1); assert.ok(q.apart < 30, `位置が ${q.apart} m ずれている`); return q;
}

const want = (process.env.OKASIM_MODES || Object.keys(MODES).join(',')).split(',').filter(Boolean);

for (const name of want) {
  const M = MODES[name];
  test(name, { timeout: LIMIT + 300000 }, async (t) => {
    const T0 = Date.now(), note = (what) => console.log(`[${name}] ${((Date.now() - T0) / 1000).toFixed(0)} 秒: ${what}`);   // どこまで進んだか（時間切れの時に、止まった所が分かる）
    const a = await launch({ exe, args: extra, env: {} }), g = a.game; const R = { name, gfx };
    t.after(async () => { try { a.child.kill(); } catch { /* 終わっている */ } fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(R, null, 1)); await sleep(1500); fs.rmSync(a.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); });
    await g.waitForSelector('#start:not([disabled])'); await g.evaluate((v) => { localStorage.setItem('oka_guide', '{"all":1}'); localStorage.setItem('okaden.gfx', v); localStorage.setItem('okaden.litelv', v === 'low' ? '2' : '0'); }, gfx); await g.reload(); await g.waitForSelector('#start:not([disabled])');
    const card = `.mode-opt[data-mode="${M.mode || name}"]`; await g.click(card); await g.waitForSelector(`${card}.on`); await sleep(300); if (M.pick) await M.pick(g);
    await g.addInitScript(() => { const play = HTMLMediaElement.prototype.play; window.__media = []; HTMLMediaElement.prototype.play = function () { if (!window.__media.includes(this)) window.__media.push(this); return play.apply(this, arguments); }; });   // 鳴らした音楽を後で確かめる
    const t0 = Date.now(); await g.click('#start'); await g.waitForURL(/play\.html/); R.url = await g.evaluate(() => location.search); assert.match(R.url, new RegExp(`[?&]m=${name === 'life' ? 'walk' : M.mode || name}(&|$)`));
    await g.waitForFunction(() => window.__playReady === true, null, { polling: 500, timeout: LIMIT }); R.readySeconds = +((Date.now() - t0) / 1000).toFixed(1);
    note(`街が開いた（${R.readySeconds} 秒）`); if (process.env.OKASIM_THIN) await thin(g);
    R.start = await where(g); R.play = await M.play(g); R.end = await where(g); note(`操作できた ${JSON.stringify(R.play).slice(0, 200)}`); R.instances = await instances(g); assert.deepEqual(R.instances.bad, []);
    R.pictures = await pictures(g); if (!R.pictures.off) { assert.ok(R.pictures.kept <= 1 && R.pictures.back === 4 - R.pictures.kept, JSON.stringify(R.pictures));   /* 片付く時期は JavaScript の都合で決まるので、1 枚までは残っていてよい */ assert.ok(R.pictures.exact <= 1 && R.pictures.packedDiff <= 40, JSON.stringify(R.pictures)); }
    R.thin = await g.evaluate(() => window.__thin); note(`送った中身の確認 ${JSON.stringify([R.instances, R.pictures, R.thin])}`);
    R.fps = await g.evaluate(() => new Promise((ok) => { let n = 0; const s = performance.now(), ms = []; let p = s; const f = (q) => { ms.push(q - p); p = q; n++; if (q - s > 8000) { ms.sort((x, y) => x - y); ok({ fps: +(n / ((q - s) / 1000)).toFixed(1), p50: +ms[ms.length >> 1].toFixed(1), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(1) }); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    R.perf = await g.evaluate(() => window.okaDesktop.perf()); R.heapMb = await g.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
    await g.screenshot({ path: path.join(out, `${name}.png`) }).catch(() => {});
    assert.equal(await g.evaluate(() => window.__S.mode === 'menu'), false); R.errors = a.errors.slice(0, 20);
    assert.equal(await a.quit(), 0); note(`終了した（1 秒に ${R.fps.fps} コマ、メモリー ${R.perf.mb} MB）`); assert.deepEqual(a.errors, []);
    if (M.again) { await sleep(2000); const b = await launch({ exe, args: extra, userData: a.dir }); try { await b.game.waitForSelector('#start:not([disabled])'); R.again = await M.again(b.game, R.play); await shot(b.game, `${name}-again`); assert.equal(await b.quit(), 0); } finally { try { b.child.kill(); } catch { /* 終わっている */ } } }
    const save = JSON.parse(fs.readFileSync(path.join(a.dir, 'saves', 'save.json'), 'utf8')); R.saved = Object.keys(save.data); assert.equal(save.data['okaden.gfx'], gfx);
  });
}
