// 塀・門柱・生け垣・庭木・1 階の室外機が道（画面に描く道路の三角形）へはみ出す数を、街全体で数える（ブラウザ不要）。
// 使い方: node tools/tests/road_edges.cjs [old|new] [何番目/全部でいくつ] [区画の名前だけ -1_0]   app.js の RoadMap・WallDetail をそのまま切り出して動かす
const fs = require('fs'), zlib = require('zlib'), path = require('path'); process.chdir(path.resolve(__dirname, '../..'));
const mode = process.argv[2] || 'new', [pi, pn] = (process.argv[3] || '0/1').split('/').map(Number), only = process.argv[4];
const s = fs.readFileSync('tools/app/app.js', 'utf8'); const THREE = require(path.resolve('vendor/three.r128.min.js'));
const cut = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + 1); if(i < 0 || j <= i) throw Error('cut ' + a); return s.slice(i, j); };
const sc = JSON.parse(fs.readFileSync('data/scene.json'));
const packed = f => { const b = zlib.inflateSync(Buffer.from(fs.readFileSync('data/' + f, 'utf8').trim(), 'base64')); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const clr = JSON.parse(fs.readFileSync('data/clear.json')).chunks, rfj = JSON.parse(fs.readFileSync('data/roadfix.json')), rfb = fs.readFileSync('data/roadfix_tri.bin');
const F = new Function('THREE', 'sc', 'packed', 'location', 'clr', 'rfj', 'rfb', 'process', 'window', 'console', `
const S = { scene: sc, mode: "walk" }, world = new THREE.Group(), scene = world, camera = { position: new THREE.Vector3() }, LITE = false, LQ = {}, MWMASK = { tex: null, b: new THREE.Vector4() };
const nop = () => {}; const BridgeKit = { B: [] }, ModelKit = { cuts: 0 }, C = { h: 0 }; let ext = null, G = null;
const NightL = { patch: m => m }, Env = { patch: m => m }, PropTex = { on: false, WU: [0, 0], use: nop, uv: () => null }, FacTop = { caps: new WeakMap(), on: false }, RailCut = { inHS: () => false, near: () => false }, Trees = { inst: () => [] }, HEDGE_TEX = null, Heli = {}, renderer = { capabilities: { getMaxAnisotropy: () => 1 } };
const canvasTex = () => new THREE.Texture(); const HB = new Map();
${cut('function gradDecode(buf, nx, nz){', '/* v30: 電線の線分')}
const gb = packed(sc.files.ground.file), db = packed(sc.files.drive.file); gradDecode(gb, sc.ground.nx, sc.ground.nz); gresDecode(db, sc.drive.nx, sc.drive.nz, new Int16Array(gb, 0, sc.ground.nx * sc.ground.nz), sc.ground.nx, sc.ground.nz);
${cut('  function setGrid(meta, buf) {', '  // v32: 升目 k の高さ')}
${cut('  function hk(k, yref) {', '  // v14: 建物に入っているか')}
${s.includes('const inG = (x, z) =>') ? 'const inG = (x, z) => G && x >= G.x0 && z >= G.z0 && x < G.x0 + G.nx * G.step && z < G.z0 + G.nz * G.step;' : ''}
${cut('  function cell(x, z) {', '  // v41.8: addBlock で足した壁を外す')}
setGrid(sc.drive, db); const Car = { get G(){ return G; }, hAt, kindAt, inG };
${cut('const RoadMap = (() => {', 'window.__RoadMap = RoadMap;')}
${cut('const GroundSurf = { H: null,', '/* v90: PLATEAU の建物')}
GroundSurf.set(sc.ground, gb);
${cut('const WallDetail = (() => {', '/* v61: ストリートビューでは、柳川より東')}
const roadOf = (t) => { const fk = "road@" + t; if(!sc.files[fk]) return; const buf = packed(sc.files[fk].file);
  for(const c of sc.chunks){ if(c.file !== fk || c.layer !== "road") continue; const q = new Int16Array(buf, c.pos, c.count * 3); for(const k of clr[fk + ":" + c.pos] || []){ const b = k * 9; if(b + 8 < q.length) for(let i = 3; i < 9; i++) q[b + i] = q[b + i % 3]; } RoadMap.add(fk, c.mat, c.origin, c.scale, q, c.count); }
  const m = rfj.trib && rfj.trib[fk]; if(m){ const n = m[1], a = new Int16Array(rfb.buffer.slice(rfb.byteOffset + m[0], rfb.byteOffset + m[0] + n * 6)), [i, j] = t.split("_").map(Number), T = new Float32Array(n * 3); for(let v = 0; v < n; v++){ T[v * 3] = a[v * 3] * 0.025 + i * 800 + 400; T[v * 3 + 1] = a[v * 3 + 1] / 100; T[v * 3 + 2] = a[v * 3 + 2] * 0.025 + j * 800 + 400; } RoadMap.add(fk, "asphalt", [0, 0, 0], 1, T, n); }   RoadMap.done(fk); };
return { S, world, WallDetail, RoadMap, roadOf, Car, GroundSurf };`);
const win = {}; const app = F(THREE, sc, packed, { search: mode === 'old' ? '?yard=0' : '' }, clr, rfj, rfb, process, win, console);
const tiles = Object.keys(sc.tiles).sort().filter((t, k) => only ? t === only : k % pn === pi), tot = {}, bad = [];
for(const t of tiles){ const [i, j] = t.split('_').map(Number), near = []; for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++) near.push((i + a) + '_' + (j + b));
  for(const n of near) app.roadOf(n);
  const ms = []; for(const fk of ['bldg_plain@' + t, 'bldg_proc@' + t]){ if(!sc.files[fk]) continue; const buf = packed(sc.files[fk].file);
    for(const c of sc.chunks){ if(c.file !== fk || c.layer !== 'bldg') continue; const q = new Int16Array(buf, c.pos, c.count * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g); app.world.add(m); ms.push(m);
      if(c.mat.startsWith('facade_')) app.WallDetail.reg(c, q, buf, m); if(c.mat === 'ortho') app.WallDetail.regRoof(c, q, m); } }
  app.WallDetail.extractAll(); win.__yardLog = [];
  for(const ck of app.WallDetail.cells.keys()){ const m = (win.__yardLog.push(null), app.WallDetail.buildCell(ck)); if(m) m.traverse(o => o.geometry && o.geometry.dispose()); }
  // はみ出し: 足元の四角の 0.1m ごとの点が、道の縁から 0.1m より内側に入っているか（道の升の周り 4 点とも道）
  // 側溝のふた: 壁の側 0.35m・0.6m・1m の 3 点とも車道なら、縁でなく道の中（交差点・横道）にある
  { const T = tot.gutter || (tot.gutter = { n: 0, on: 0, len: 0, over: 0, d: [] }); for(const e of win.__yardLog) if(e && e[0] === 'gutter'){ const [, x, z, ax, az, nx, nz, L] = e, mx = x + ax * L / 2, mz = z + az * L / 2; T.n++; T.len += L; if([0.35, 0.6, 1].every(b => app.RoadMap.at(mx - nx * b, mz - nz * b) === 1)){ T.on++; T.over += L; if(bad.length < 4000) bad.push(['gutter', +mx.toFixed(1), +mz.toFixed(1), 0]); } } }
  for(const e of win.__yardLog){ if(!e || e[0] === 'gutter') continue;   // 側溝のふたは道の縁の上に置く物
    const [k, x, z, ax, az, nx, nz, L, D] = e, T = tot[k] || (tot[k] = { n: 0, on: 0, len: 0, over: 0, d: [] }); T.n++; T.len += L; let dm = 0, ov = 0, ns = 0;
    for(let u = 0; ; u = Math.min(L, u + 0.2)){ let hit = 0; for(let v = 0; ; v = Math.min(D, v + 0.1)){ const px = x + ax * u + nx * v, pz = z + az * u + nz * v; const q = [[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].every(([a, b]) => { const r = app.RoadMap.raw(px + a, pz + b); return r > 0 && (r & 3); }); if(q) hit += 0.1; if(v >= D) break; } ns++; if(hit) ov++; dm = Math.max(dm, hit); if(u >= L) break; }
    if(ov){ T.on++; T.over += L * ov / ns; T.d.push(dm); if(bad.length < 4000) bad.push([k, +x.toFixed(1), +z.toFixed(1), +dm.toFixed(1)]); } }
  // 塀の無い所に門柱だけが立っていないか（同じ壁の並びで、0.75m 以内に塀の端が無い門柱）
  { const E = []; for(const e of win.__yardLog) if(e && /^(block|hedge|fence)$/.test(e[0])){ const [, x, z, ax, az, , , L] = e; E.push([x, z], [x + ax * L, z + az * L]); }
    const g = new Map(); for(const p of E){ const k = Math.floor(p[0] / 2) + '_' + Math.floor(p[1] / 2); (g.get(k) || (g.set(k, []), g.get(k))).push(p); }
    const T = tot.lonegate || (tot.lonegate = { n: 0, on: 0, len: 0, over: 0, d: [] }); for(const e of win.__yardLog) if(e && e[0] === 'gate'){ T.n++; const x = e[1] + e[3] * 0.14, z = e[2] + e[4] * 0.14; let hit = false; for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++) for(const p of g.get((Math.floor(x / 2) + a) + '_' + (Math.floor(z / 2) + b)) || []) if(Math.hypot(p[0] - x, p[1] - z) < 0.75) hit = true; if(!hit) T.on++; } }
  for(const m of ms) app.world.remove(m); app.WallDetail.reset(); try { win.__yardLog = null; app.WallDetail.clearAll(); } catch(e){ console.error(e); } for(const n of near) app.RoadMap.drop('road@' + n); }
fs.writeFileSync('/tmp/re_' + mode + '_' + pi + '.json', JSON.stringify({ tiles: tiles.length, tot, bad }));
for(const k in tot) console.log(mode, k, 'n', tot[k].n, 'on road', tot[k].on, (100 * tot[k].on / tot[k].n).toFixed(2) + '%', 'len', tot[k].len.toFixed(0), 'over', tot[k].over.toFixed(0));
