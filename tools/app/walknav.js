/* 徒歩・「岡山で生活」のナビ（v329）
   ・歩く道は歩道・横断歩道の網（data/peds.json）を使い、1 本ずつ「ゲームの中で本当に歩けるか」（壁・段差・線路・柵）を確かめ、だめな所は近くを回り込む
   ・電車・バスは、ゲームの中で実際に走る便だけを使う（路面電車・予讃線 = 走っている車両と車庫の車両の予測、JR = 時刻表 JRT、バス = BusTT があればその時刻表、無ければ走っている車両の予測）
   ・重い計算は全部 function* で書き、1 コマに数ミリ秒ずつ進める（画面を止めない）
   ・車のナビは Nav（別のファイル）。検索の元データ（data/poi.json）と「最近の行き先」（Prefs navRecent）は同じ物を使う */
const WalkNav = (() => {
  const DAY = 86400, V_WALK = 1.28;            // 歩く速さ（m/s）。ゲームの歩きは 1.4 m/s、曲がり角の分だけ遅く見る
  const N = () => Walk.nav, hyp = Math.hypot, bound = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => S.clock || 0;
  const hhmm = (t) => { t = Math.floor(((t % DAY) + DAY) % DAY); return String(Math.floor(t / 3600)).padStart(2, "0") + ":" + String(Math.floor(t / 60) % 60).padStart(2, "0"); };
  const fmtD = (m) => m >= 995 ? (m / 1000).toFixed(m >= 9950 ? 0 : 1) + " km" : Math.max(0, Math.round(m / 10) * 10) + " m";

  /* ================= 1 歩が歩けるか（Walk の歩きと同じ条件。人・車・街に後から読み込まれる物は見ない） ================= */
  let RB = 0.23;
  /* ふつうの街の中（岡山駅・JR のホーム・跨線橋・天満屋の縁石から離れた所）では、駅の判定を飛ばして速く調べる */
  let SPB = null; const SC = 40;
  function special(x, z){ if(!SPB){ if(!(typeof JR !== "undefined" && JR.ready)) return true; SPB = new Set(); const add = (px, pz) => { for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++) SPB.add((Math.floor(px / SC) + i) * 100003 + Math.floor(pz / SC) + j); };
      for(const p of JR.platforms || []) for(let k = 0; k < p.xy.length; k++){ const a = p.xy[k], b = p.xy[(k + 1) % p.xy.length], m = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 30)); for(let q = 0; q < m; q++) add(a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m); }
      for(const p of (JR.access && JR.access.pieces) || []) for(let s = -p.hl; s <= p.hl; s += 20) add(p.cx + p.ax * s, p.cz + p.az * s);
      for(const s of N().JW.spots) if(Car.inG(s.entry.x, s.entry.z)) for(let a = -4; a <= 4; a++) for(let b = -4; b <= 4; b++) add(s.entry.x + a * 30, s.entry.z + b * 30);
      for(let a = 780; a < 820; a += 20) for(let b = 350; b < 470; b += 20) add(a, b); }
    const O = JR.STF && JR.STF.O; if(O && hyp(x - O.x, z - O.z) < 420) return true; return SPB.has(Math.floor(x / SC) * 100003 + Math.floor(z / SC)); }
  const usable = (x, z, y) => special(x, z) ? N().usable(x, z, y) : Car.inG(x, z) && Car.pedestrianSurface(x, z) !== 9 && !Car.blocked(x, z, y);
  const deck = (x, z, y) => special(x, z) ? N().deck(x, z, y) : N().deckStreet(x, z, y);
  const staFloor = (x, z, y) => special(x, z) ? N().Station.floor(x, z, y) : null;
  // 川・池・堀の水の中か（水面が足もとより 0.3m より高い所）。ゲームでは川底を歩けてしまうが、道には使わない
  const wetAt = (x, z, y) => { const A = S._WL; if(!A) return false; const i = Math.round((x - A.x0) / A.step), j = Math.round((z - A.z0) / A.step); if(i < 0 || j < 0 || i >= A.nx || j >= A.nz) return false; const v = A.A[j * A.nx + i]; return v !== -32768 && v / 100 - y > 0.3; };
  function step0(x, z, y, nx, nz, lite){
    const W = N(), ny = deck(nx, nz, y); if(!Number.isFinite(ny) || Math.abs(ny - y) > 0.6) return NaN;
    if(wetAt(nx, nz, ny) && !wetAt(x, z, y)) return NaN;   // もう水の中に居る人は、岸へ上がれる
    if(y - ny > 0.32 && !(y - ny <= 0.62 && StopTops.at(x, z, y) !== null && W.trackDist(nx, nz) > 1.9)) return NaN;
    if(!usable(nx, nz, y)) return NaN;
    if(y > -0.5 && y < 7 && typeof Chika !== "undefined" && Chika.inBox(nx, nz, 0.3) && !Chika.inBox(x, z, 0.3)) return NaN;   // 地下への階段の囲いの角をかすめない
    if(RB > 0.23) for(const r of [RB, RB * 0.55]) for(let a = 0; a < 8; a++) if(!usable(nx + Math.cos(a * 0.7854 + 0.2) * r, nz + Math.sin(a * 0.7854 + 0.2) * r, y)) return NaN;   // 道すじを作る時は、細い柱や仕切りも見落とさないように細かく
    if(!lite && !(usable(nx + RB, nz, y) && usable(nx - RB, nz, y) && usable(nx, nz + RB, y) && usable(nx, nz - RB, y))) return NaN;
    if(StopTops.crossRail(x, z, nx, nz, Math.min(ny, y), (s) => W.railPass(s, nx, nz, x, z))) return NaN;
    if(WCol.depth(nx, nz, ny, RB) > 0.004 && (!special(nx, nz) || N().Station.walk(nx, nz, ny) === null)) return NaN;
    return ny; }
  function step(x, z, y, nx, nz){   // 岡山駅の中（重なった階段・床）は細かく刻む
    if(hyp(nx - x, nz - z) > 0.2 && (staFloor(x, z, y) !== null || staFloor(nx, nz, y) !== null)){ let px = x, pz = z, py = y; for(let k = 1; k <= 5; k++){ const qx = x + (nx - x) * k / 5, qz = z + (nz - z) * k / 5, q = step0(px, pz, py, qx, qz, false); if(q !== q) return NaN; px = qx; pz = qz; py = q; } return py; }
    return step0(x, z, y, nx, nz); }
  // 両方の向きに歩ける 1 歩
  const step2 = (x, z, y, nx, nz) => { const q = step(x, z, y, nx, nz); if(q !== q) return NaN; const b = step(nx, nz, q, x, z); if(!(b === b && Math.abs(b - y) < 0.12)) return NaN;
    const sp = special(x, z); if(hyp(nx - x, nz - z) > 0.25 && (!sp || staFloor(x, z, y) === null && staFloor(nx, nz, q) === null)) for(const t of [0.33, 0.67]){ const m = y + (q - y) * t, h = deck(x + (nx - x) * t, z + (nz - z) * t, m); if(!Number.isFinite(h) || !sp && Math.abs(h - m) > 0.33 || !sp && !usable(x + (nx - x) * t, z + (nz - z) * t, h) || sp && typeof Chika !== "undefined" && Chika.solid(x + (nx - x) * t, z + (nz - z) * t, h) || WCol.depth(x + (nx - x) * t, z + (nz - z) * t, h, RB) > 0.01) return NaN; }   // 間にある細い縁、低い塀、看板や柱をまたがない
    return q; };

  /* JR の地上の線路（中心から 1.9m）。踏切の横断は網の辺が通るので、辺の外を自由に歩く時だけ避ける */
  let railCells = null;
  function* railSteps(){ if(railCells) return; const M = new Map(), C = 2; let n = 0;
    try { if(typeof JR !== "undefined" && JR.lines) for(const L of JR.lines) for(let i = 0; i + 1 < L.n; i++){ const ax = L.p[3 * i], ay = L.p[3 * i + 1], az = L.p[3 * i + 2], bx = L.p[3 * i + 3], bz = L.p[3 * i + 5]; if(!Car.inG(ax, az)) continue;
      const l = hyp(bx - ax, bz - az), m = Math.max(1, Math.ceil(l / 1.5)); for(let q = 0; q < m; q++){ const x = ax + (bx - ax) * q / m, z = az + (bz - az) * q / m, k = Math.floor(x / C) * 100003 + Math.floor(z / C); let a = M.get(k); if(!a) M.set(k, a = []); if(a.length < 12) a.push(x, ay, z); }
      if((++n & 511) === 0) yield; } } catch(e){ console.warn("walknav rail", e); }
    railCells = M; }
  function onRail(x, z, y){ if(!railCells) return false; const i = Math.floor(x / 2), j = Math.floor(z / 2);
    for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){ const L = railCells.get((i + a) * 100003 + j + b); if(L) for(let k = 0; k < L.length; k += 3) if(Math.abs(L[k + 1] - y) < 2.2 && hyp(L[k] - x, L[k + 2] - z) < 1.9) return true; }
    return false; }

  /* 小さな二分ヒープ（値の小さい順） */
  class Heap { constructor(n){ this.k = new Float64Array(n || 1024); this.v = new Int32Array(n || 1024); this.n = 0; }
    push(k, v){ if(this.n >= this.k.length){ const a = new Float64Array(this.n * 2), b = new Int32Array(this.n * 2); a.set(this.k); b.set(this.v); this.k = a; this.v = b; }
      let i = this.n++; const K = this.k, V = this.v; while(i > 0){ const p = (i - 1) >> 1; if(K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
    pop(){ const K = this.k, V = this.v, top = V[0]; this.top = K[0]; const k = K[--this.n], v = V[this.n]; let i = 0; const n = this.n; for(;;){ let c = i * 2 + 1; if(c >= n) break; if(c + 1 < n && K[c + 1] < K[c]) c++; if(K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } if(n > 0){ K[i] = k; V[i] = v; } return top; } }

  /* ================= 歩道の網 ================= */
  const GC = 24;   // 辺を探す升目（m）
  let G = null;    // { n, E, NODE, ADJ, cost, grid, geom, ban, node }
  const KF = [1, 1, 1, 1.03, 1.5, 1.06, 1.08];   // 種類ごとの重み（0 歩道 1 横断歩道 2 歩行者道 3 遊歩道 4 階段 5 細い道 6 自転車道）
  function* graphSteps(){
    if(G) return G; const RAW = DATA && DATA.peds; if(!RAW || !RAW.nodes) return null;
    yield* railSteps();
    /* data/peds.json をそのまま使う（街を歩く人用の Peds は、車道に少しかかる辺を捨てていて網が 2 つに切れるため）。車道や軌道に沿う辺は、避けるように重くする */
    const J = RAW.edges, nN = RAW.nodes.length, grid = new Map(), CAP = J.length + 9000, cost = new Float32Array(CAP), rt = new Float32Array(CAP), len = new Float32Array(CAP), E = new Array(J.length), ADJ = new Array(nN); for(let i = 0; i < nN; i++) ADJ[i] = [];
    const ban = new Uint8Array(CAP);
    for(let i = 0; i < J.length; i++){ const r = J[i], P = r[8], k0 = r[2]; let L = 0, on = 0, tot = 0, bad = 0; const seen = new Set();
      for(let k = 0; k + 3 < P.length; k += 2){ const dx = P[k + 2] - P[k], dz = P[k + 3] - P[k + 1], l = hyp(dx, dz); L += l; if(l < 0.05) continue;
        const m = Math.max(1, Math.ceil(l / 3)); for(let q = 0; q < m; q++){ const x = P[k] + dx * (q + 0.5) / m, z = P[k + 1] + dz * (q + 0.5) / m, f = Car.pedestrianSurface(x, z); tot++; if(f === 9) bad++; else if(k0 !== 1 && (f === 1 && k0 !== 5 || N().trackDist(x, z) < 1.8)) on++; }
        const m2 = Math.max(1, Math.ceil(l / (GC / 2))); for(let q = 0; q <= m2; q++){ const key = Math.floor((P[k] + dx * q / m2) / GC) * 100003 + Math.floor((P[k + 1] + dz * q / m2) / GC); if(!seen.has(key)){ seen.add(key); let a = grid.get(key); if(!a) grid.set(key, a = []); a.push(i); } } }
      E[i] = { a:r[0], b:r[1], k:k0, L, g:r[5], P }; if(r[0] === r[1] || L < 0.05 || r[0] < 0 || r[1] < 0) ban[i] = 1; else { ADJ[r[0]].push(i); ADJ[r[1]].push(i); }
      cost[i] = (L / V_WALK * KF[k0] + (k0 === 1 ? (r[5] >= 0 && r[5] != null ? 16 : 3) : 0)) * (1 + 1.6 * on / Math.max(1, tot) + 0.8 * bad / Math.max(1, tot));
      len[i] = L; rt[i] = L / V_WALK + (k0 === 1 ? (r[5] >= 0 && r[5] != null ? 16 : 3) : 0);   // 画面に出す時間と長さ（避けたい道の重みは入れない）
      if((i & 31) === 0) yield; }
    for(const i of DATA.wet || []) if(i < E.length && !ban[i]) ban[i] = 1;   // 川底・堀の中を通る線と、水辺で歩けない線（tools/work/walknav/wet2.js で調べた物）
    const g = { n:nN, E, rt, len, NODE:RAW.nodes.slice(), ADJ, cost, grid, geom:new Array(E.length), ban, node:new Map(), base:E.length, plat:new Map() }; DATA.peds = null; yield;
    { // つながりの大きい網だけを使う（離れ小島の道へつながない）
      const comp = new Int32Array(g.n).fill(-1), size = []; for(let v = 0; v < g.n; v++){ if(comp[v] >= 0) continue; const st = [v], c = size.length; let m = 0; comp[v] = c; while(st.length){ const u = st.pop(); m++; for(const i of g.ADJ[u]){ const e = g.E[i], w = e.a === u ? e.b : e.a; if(comp[w] < 0){ comp[w] = c; st.push(w); } } } size.push(m); }
      let main = 0; for(let c = 1; c < size.length; c++) if(size[c] > size[main]) main = c; for(let i = 0; i < g.E.length; i++) if(comp[g.E[i].a] !== main) g.ban[i] = 2; g.mainN = size[main]; } yield;
    G = g; try { yield* stationSteps(); } catch(e){ console.warn("walknav station", e); }
    ready = true; return G; }
  let ready = false;
  // 足した道も、近くの道を探す升目に入れる（その道の上に居る人の出発点になるように）
  function toGrid(e, P){ const seen = new Set(); for(let k = 0; k + 3 < P.length; k += 2){ const dx = P[k + 2] - P[k], dz = P[k + 3] - P[k + 1], m = Math.max(1, Math.ceil(hyp(dx, dz) / (GC / 2))); for(let q = 0; q <= m; q++){ const key = Math.floor((P[k] + dx * q / m) / GC) * 100003 + Math.floor((P[k + 1] + dz * q / m) / GC); if(seen.has(key)) continue; seen.add(key); const a = G.grid.get(key); if(a) a.push(e); else G.grid.set(key, [e]); } } }
  function addNode(p){ const i = G.n++; G.NODE.push([p[0], p[2]]); G.ADJ.push([]); G.node.set(i, p); return i; }
  function addEdge(a, b, pts, k){ const i = G.E.length; if(i >= G.cost.length) return -1; const cum = cumOf(pts), L = cum[cum.length - 1]; let up = 0; for(let q = 1; q < pts.length; q++) up += Math.abs(pts[q][1] - pts[q - 1][1]);
    G.E.push({ a, b, k, L, g:-1, P:[] }); G.geom.push({ ok:true, pts, cum, L }); G.cost[i] = G.rt[i] = L / V_WALK + up * 1.4; G.len[i] = L; G.ADJ[a].push(i); G.ADJ[b].push(i); return i; }

  /* 駅の中: 改札の外から各ホーム・ホームどうしの道すじ（data/walknav.json、tools/work/walknav で実際の床から計算した物）を、そのまま 1 本ずつ網へ足す */
  let DATA = null, dataP = null, dataErr = false;
  const VQ = () => typeof PAGE_VERSION !== "undefined" && PAGE_VERSION ? "?v=" + PAGE_VERSION : "";
  const loadData = () => dataP || (dataErr = false, dataP = Promise.all([getJSON("data/walknav.json" + VQ()).catch(() => null), getJSON("data/peds.json").catch(() => null)]).then(([j, p]) => { if(j && p){ DATA = j; DATA.peds = p; } else { dataErr = true; dataP = null; } }));   // 片方でも読めなければ、次に使う時に読み直す
  const NODATA = "ナビのデータを読み込めませんでした。少し待ってから、もう一度調べてください。";
  function* dataSteps(){ if(DATA) return true; loadData(); while(!DATA){ if(dataErr) return false; yield true; } return true; }
  const kst = (q) => q.st + "|" + q.ln + "|" + q.leg;
  function* stationSteps(){ const O = DATA.oka, gates = [], pl = (key, p) => { let v = G.plat.get(key); if(v === undefined) G.plat.set(key, v = addNode(p)); return v; };
    for(const f in O.east){ const p = O.east[f]; if(G.east === undefined) G.east = addNode(p[0]); addEdge(G.east, pl("岡山|" + f, p[p.length - 1]), p, 7); }
    for(const k in O.pair){ const [a, b] = k.split(">"), p = O.pair[k], A = pl("岡山|" + a, p[0]), B = pl("岡山|" + b, p[p.length - 1]), q = p.slice(); if(hyp(G.node.get(A)[0] - q[0][0], G.node.get(A)[2] - q[0][2]) > 0.05) q.unshift(G.node.get(A)); if(hyp(G.node.get(B)[0] - q[q.length - 1][0], G.node.get(B)[2] - q[q.length - 1][2]) > 0.05) q.push(G.node.get(B)); addEdge(A, B, q, 7); }
    G.gate = new Map(); G.gate.set("岡山", [G.east]); gates.push([G.east, DATA.gate && DATA.gate["岡山"]]);
    DATA.st.forEach((q, n) => { const g = addNode(q.p[0]); addEdge(g, pl(q.st + "|" + q.ln + "|" + q.leg, q.p[q.p.length - 1]), q.p, 7); const L = G.gate.get(q.st) || []; L.push(g); G.gate.set(q.st, L); gates.push([g, DATA.gate && DATA.gate[n]]); });
    for(const [i, j, p] of DATA.xst || []){ const A = G.plat.get(kst(DATA.st[i])), B = G.plat.get(kst(DATA.st[j])); if(A !== undefined && B !== undefined) addEdge(A, B, p, 7); }   // 向かいのホームへ（跨線橋・地下道）
    for(const [k, p] of DATA.pe || []){ const v = G.plat.get(k); if(v !== undefined) addEdge(addNode(p[0]), v, p, 7); }   // 長いホームの端から（tools/work/walknav/plend.js）
    yield;
    for(const [i, j, p] of DATA.ext || []) if(G.NODE[i] && G.NODE[j]){ yield; const A = nodeAt(i), B = nodeAt(j); if(A && B && hyp(A[0] - p[0][0], A[2] - p[0][2]) < 2 && hyp(B[0] - p[p.length - 1][0], B[2] - p[p.length - 1][2]) < 2){ const q = addEdge(i, j, p, 0); if(q >= 0){ G.cost[q] *= 1.12; G.E[q].P = p.flatMap(v => [v[0], v[2]]); G.geom[q] = undefined; toGrid(q, G.E[q].P); } } }   // 歩道のデータが無い橋・大通りの端
    yield;
    // 改札・階段の下から街の歩道へ。前もって計算した道すじが今も歩ければそれを、だめならその場で探す
    G.gates = gates; for(const [id, pre] of gates){ if(id === undefined) continue; const p = G.node.get(id); let L = [];
      if(pre) L = yield* adoptSteps(pre);
      G.gatePre = (G.gatePre || 0) + (L.length ? 1 : 0); if(!L.length) L = yield* snapSteps(p[0], p[2], p[1], { maxG:220 }); link(id, L); G.gateOK = (G.gateOK || 0) + (L.length ? 1 : 0); yield; } }
  // 改札の外の道が、確かめるうちに街から切れてしまった駅を、別の道へつなぎ直す
  function* fixGates(){ let n = 0; for(const [id] of G.gates || []){ if(id === undefined || (G.gfix || (G.gfix = new Set())).has(id)) continue; let e = -1; for(const i of G.ADJ[id]) if(!G.ban[i]){ e = i; break; } if(e >= 0 && !island(e)) continue; G.gfix.add(id); const p = G.node.get(id), L = yield* snapSteps(p[0], p[2], p[1], { maxG:300, max:60000 }); if(L.length){ link(id, L); n++; G.main = null; } yield; } return n; }
  // 前もって計算した「点 → 歩道」の道すじが、いまの街でも歩けるか確かめて使う
  const edgeNear = (x, z) => { const C = G.grid.get(Math.floor(x / GC) * 100003 + Math.floor(z / GC)) || []; let b = null; for(const i of C){ const P = G.E[i].P; let d = 1e9; for(let k = 0; k + 3 < P.length; k += 2) d = Math.min(d, distLine([[P[k], P[k + 1]], [P[k + 2], P[k + 3]]], x, z)); if(d < 0.6 && (!b || d < b.d)) b = { d, i }; } return b; };
  const edgeOf = (z) => { const i = z[3], P = i !== undefined && G.E[i] && G.E[i].P; if(P && !P.length && G.geom[i]){ const q = nearOn(G.geom[i], z[0], z[2]); if(q && q.d < 0.8 && Math.abs(q.y - z[1]) < 1) return { d:q.d, i }; } if(P){ let d = 1e9; for(let k = 0; k + 3 < P.length; k += 2) d = Math.min(d, distLine([[P[k], P[k + 1]], [P[k + 2], P[k + 3]]], z[0], z[2])); if(d < 18) return { d, i }; } return edgeNear(z[0], z[2]); };   // z[3] = つなぐ辺の番号（歩道の線が車道の外へずらしてある所）
  function* adoptSteps(pre){ const L = [];
      for(const pts of pre){ yield; const w = walkLine(pts.map(q => [q[0], q[2]]), pts[0][1]), z = pts[pts.length - 1]; if(!w) continue; const b = edgeOf(z);
        if(!b) continue; const g = yield* edgeSteps(b.i); if(!g.ok) continue; const q = nearOn(g, z[0], z[2]); if(q && q.d < 0.8 && (q.d < 0.06 || step2(z[0], z[2], w[w.length - 1][1], q.x, q.z) === step2(z[0], z[2], w[w.length - 1][1], q.x, q.z))) L.push({ e:b.i, s:q.s, cost:lenOf(pts) / V_WALK, pts:w.concat(q.d > 0.05 ? [[q.x, q.y, q.z]] : []) }); yield; }
    return L; }
  // 行き方を比べる間は、確かめずに時間だけ使う（最初の検索を待たせないため）。案内する区間は realSnaps で確かめてから使う
  function adoptLazy(pre){ const L = []; for(const pts of pre){ const z = pts[pts.length - 1], b = edgeOf(z); if(!b || G.ban[b.i]) continue; const P = G.E[b.i].P; let s = 0, bd = 1e9, bs = 0; for(let k = 0; k + 3 < P.length; k += 2){ const dx = P[k + 2] - P[k], dz = P[k + 3] - P[k + 1], l = hyp(dx, dz) || 1e-6, t = bound(((z[0] - P[k]) * dx + (z[2] - P[k + 1]) * dz) / (l * l), 0, 1), d = hyp(P[k] + dx * t - z[0], P[k + 1] + dz * t - z[2]); if(d < bd){ bd = d; bs = s + l * t; } s += l; } L.push({ e:b.i, s:bs, cost:lenOf(pts) / V_WALK, pts, lazy:true }); } return L; }
  function* realSnaps(sp){ if(!sp.snaps || !sp.snaps.some(q => q.lazy)) return; let L = yield* adoptSteps(DATA.sp[sp.key]); if(!L.length) L = yield* snapSteps(sp.x, sp.z, sp.y, { maxG:120 }); sp.snaps = L; sp.links = null; }
  // 節 id から辺の途中（s）へつなぐ
  function link(id, L){ for(const s of L){ if(s.v !== undefined) continue; const g = G.geom[s.e], e = G.E[s.e], m = addNode(s.pts[s.pts.length - 1]); addEdge(id, m, s.pts, 2); const i1 = addEdge(e.a, m, cutPts(g, 0, s.s), e.k), i2 = addEdge(m, e.b, cutPts(g, s.s, g.L), e.k); if(i2 >= 0){ const f = bound(s.s / Math.max(0.1, g.L), 0, 1); G.cost[i1] = Math.max(0.01, G.cost[s.e] * f); G.cost[i2] = Math.max(0.01, G.cost[s.e] * (1 - f)); G.rt[i1] = G.rt[s.e] * f; G.rt[i2] = G.rt[s.e] * (1 - f); } } }

  // 交差点の節: 壁や段の中にある節は、いちばん近い歩ける所へずらす
  function nodeAt(i){ let q = G.node.get(i); if(q !== undefined) return q; const n = G.NODE[i], x = n[0] ?? n.x, z = n[1] ?? n.z; q = null;
    const good = (px, pz) => { const y = deck(px, pz); return Number.isFinite(y) && step0(px, pz, y, px, pz) === y ? y : NaN; };
    let y = good(x, z); if(y === y) q = [x, y, z];
    if(q){ const LV = [y]; for(let r = -4.5; r <= 13; r += 1.4){ const v = deck(x, z, y + r); if(Number.isFinite(v) && LV.every(o => Math.abs(o - v) > 1.2) && step0(x, z, v, x, z) === v) LV.push(v); }   // 橋の上と下のように段が重なる所は、つながる道を多く歩ける段を選ぶ
      if(LV.length > 1){ let bs = -1, by = y; for(const v of LV){ let sc = 0; for(const j of G.ADJ[i]){ if(j >= G.base) continue; const e = G.E[j], P = e.P, m = P.length / 2, f = e.a === i; let px = x, pz = z, py = v, L = 0, ok = true; for(let k = 1; k < m && ok && L < 14; k++){ const bx = P[2 * (f ? k : m - 1 - k)], bz = P[2 * (f ? k : m - 1 - k) + 1], l = hyp(bx - px, bz - pz), n = Math.ceil(l / 0.5), sx = px, sz = pz; for(let t = 1; t <= n && L < 14; t++){ const nx = sx + (bx - sx) * t / n, nz = sz + (bz - sz) * t / n, ny = step2(px, pz, py, nx, nz); if(ny !== ny){ ok = false; break; } px = nx; pz = nz; py = ny; L += 0.5; } } sc += ok ? 1 : L / 40; } if(sc > bs + 0.05){ bs = sc; by = v; } } q[1] = by; } }
    else for(let r = 0.5; r <= 4 && !q; r += 0.5) for(let a = 0; a < 16; a++){ const px = x + Math.cos(a / 8 * Math.PI) * r, pz = z + Math.sin(a / 8 * Math.PI) * r; y = good(px, pz); if(y === y && !onRail(px, pz, y)){ q = [px, y, pz]; break; } }
    G.node.set(i, q); return q; }

  /* 辺の形（足の高さつき）。元の線を 0.5m ずつ本当に歩いてみて、だめなら 0.5m の升目で近くを回り込む。それでもだめなら使わない（ban） */
  function* edgeSteps(i){
    let g = G.geom[i]; if(g) return g; const e = G.E[i], A = nodeAt(e.a), B = nodeAt(e.b); g = { ok:false, pts:null, cum:null, L:0, fix:false };
    if(A && B){
      const line = [[A[0], A[2]]]; for(let k = 2; k + 3 < e.P.length; k += 2) line.push([e.P[k], e.P[k + 1]]); line.push([B[0], B[2]]);
      const pts = walkLine(line, A[1]);
      if(pts && Math.abs(pts[pts.length - 1][1] - B[1]) < 0.5) g.pts = pts;
      else { const p = yield* detourSteps(A, B, line, e.k); if(p){ g.pts = p; g.fix = true; } } }
    if(g.pts){ g.ok = true; g.cum = cumOf(g.pts); g.L = g.cum[g.cum.length - 1]; if(g.L > e.L * 2 + 25 || g.pts.some((q, k) => k && [0, 0.33, 0.67, 1].some(t => { const a = g.pts[k - 1]; return wetAt(a[0] + (q[0] - a[0]) * t, a[2] + (q[2] - a[2]) * t, a[1] + (q[1] - a[1]) * t); }))){ g.ok = false; } }   // 水の中を通る線は使わない
    if(!g.ok){ G.ban[i] = 1; G.banN = (G.banN || 0) + 1; } else if(g.L > e.L * 1.15){ const f = g.L / Math.max(1, e.L); G.cost[i] *= f; G.rt[i] *= f; G.len[i] *= f; }
    G.geom[i] = g; return g; }
  const cumOf = (p) => { const c = new Float32Array(p.length); for(let k = 1; k < p.length; k++) c[k] = c[k - 1] + hyp(p[k][0] - p[k - 1][0], p[k][2] - p[k - 1][2]); return c; };
  // 折れ線の上を両方の向きに歩けるか。歩けたら [x, y, z] の点の列（曲がる所と、高さの変わる所）
  function walkLine(line, y0){ const out = [[line[0][0], y0, line[0][1]]]; let x = line[0][0], z = line[0][1], y = y0;
    for(let k = 1; k < line.length; k++){ const dx = line[k][0] - line[k - 1][0], dz = line[k][1] - line[k - 1][1], l = hyp(dx, dz); if(l < 1e-3) continue; const n = Math.max(1, Math.ceil(l / 0.34)); let ys = y;
      for(let q = 1; q <= n; q++){ const nx = line[k - 1][0] + dx * q / n, nz = line[k - 1][1] + dz * q / n, ny = step2(x, z, y, nx, nz); if(ny !== ny) return null; x = nx; z = nz; y = ny;
        const lp = out[out.length - 1], far = hyp(x - lp[0], z - lp[2]); if(q === n || far > 6 || Math.abs(y - lp[1]) > 0.25 && far > 0.9){ out.push([x, y, z]); } } }
    return out; }

  /* 0.5m の升目で A から B へ（元の線から 9m 以内だけ） */
  const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function distLine(line, x, z){ let b = 1e9; for(let k = 1; k < line.length; k++){ const ax = line[k - 1][0], az = line[k - 1][1], dx = line[k][0] - ax, dz = line[k][1] - az, L = dx * dx + dz * dz, t = L > 0 ? bound(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0, d = hyp(ax + dx * t - x, az + dz * t - z); if(d < b) b = d; } return b; }
  function* detourSteps(A, B, line, kind){
    const f = new Flood([[A[0], A[1], A[2], 0]], { lim:(x, z) => distLine(line, x, z) < 16, cost:(x, z, y) => (kind === 1 || kind === 5 ? 1 : Car.kindAt(x, z, y) === 1 ? 2.2 : 1) * (kind !== 1 && kind !== 5 && onRail(x, z, y) ? 40 : 1), two:true, goal:[B[0], B[2]], max:Math.min(40000, 5000 + e2(line) * 110) });
    let hit = -1; yield* f.steps((x, z, y, g, id) => { if(hyp(x - B[0], z - B[2]) < 0.55 && Math.abs(y - B[1]) < 0.5){ hit = id; return true; } return false; });
    if(hit < 0) return null; const p = f.path(hit); const l = p[p.length - 1]; if(hyp(l[0] - B[0], l[2] - B[2]) > 0.05) p.push([B[0], B[1], B[2]]);
    return yield* tidy(p); }
  const e2 = (line) => { let L = 0; for(let k = 1; k < line.length; k++) L += hyp(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]); return L; };

  const tight = (x, z, y) => { const U = usable; return U(x + 0.5, z, y) && U(x - 0.5, z, y) && U(x, z + 0.5, y) && U(x, z - 0.5, y) ? 1 : 1.35; };   // 壁ぎわを避ける
  function rail2(x, z, y, nx, nz, ny){ const W = N(), h = Math.min(y, ny); return StopTops.crossRail(x, z, nx, nz, h, (s) => W.railPass(s, nx, nz, x, z)) || StopTops.crossRail(nx, nz, x, z, h, (s) => W.railPass(s, x, z, nx, nz)); }
  /* 升目のたどり（0.5m）。src = [[x, y, z, 始めの重さ]…] */
  const ST = 0.5;
  class Flood {
    constructor(src, o){ this.o = o; this.st = o.st || ST; this.c = Math.cos(o.rot || 0); this.s = Math.sin(o.rot || 0); this.ox = src[0][0]; this.oz = src[0][2]; this.I = []; this.J = []; this.Y = []; this.g = []; this.p = []; this.done = []; this.K = new Map(); this.h = new Heap(2048); this.n = 0; this.C = new Map(); this.w = 1;
      for(const s of src){ const a = (s[0] - this.ox) / this.st, b = (s[2] - this.oz) / this.st; this.add(Math.round(a * this.c + b * this.s), Math.round(-a * this.s + b * this.c), s[1], s[3] || 0, -1); } }
    px(i, j){ return this.ox + (i * this.c - j * this.s) * this.st; } pz(i, j){ return this.oz + (i * this.s + j * this.c) * this.st; }
    add(i, j, y, g, p){ const k = ((i + 1000) * 2000 + (j + 1000)) * 80 + Math.round((y + 10) / 0.9) % 80, q = this.K.get(k);
      const h = this.o.goal ? Math.max(0, hyp(this.px(i, j) - this.o.goal[0], this.pz(i, j) - this.o.goal[1]) - 0.6) : 0;
      if(q !== undefined){ if(this.done[q] || this.g[q] <= g + 1e-6) return; this.g[q] = g; this.p[q] = p; this.Y[q] = y; this.h.push(g + h, q); return; }
      const id = this.I.length; this.I.push(i); this.J.push(j); this.Y.push(y); this.g.push(g); this.p.push(p); this.done.push(0); this.K.set(k, id); this.h.push(g + h, id); }
    x(id){ return this.px(this.I[id], this.J[id]); } z(id){ return this.pz(this.I[id], this.J[id]); }
    *steps(stop){ const o = this.o; let c0 = 0;
      while(this.h.n){ const id = this.h.pop(); if(this.done[id]) continue; this.done[id] = 1; if(++this.n > (o.max || 40000)) return; if((++c0 & 7) === 0) yield;
        const x = this.x(id), z = this.z(id), y = this.Y[id], g = this.g[id]; if(o.maxG && g > o.maxG) return; if(stop(x, z, y, g, id)) return;
        for(const [a, b] of D8){ const nx = this.px(this.I[id] + a, this.J[id] + b), nz = this.pz(this.I[id] + a, this.J[id] + b); if(o.lim && !o.lim(nx, nz)) continue; const ny = o.two ? this.cell(id, this.I[id] + a, this.J[id] + b, nx, nz) : step(x, z, y, nx, nz); if(ny !== ny) continue;
          let c = this.st * (a && b ? 1.41421 : 1) * (o.two ? this.w : (o.cost ? o.cost(nx, nz, ny) : 1) * tight(nx, nz, ny));
          this.add(this.I[id] + a, this.J[id] + b, ny, g + c, id); } } }
    // 升ごとに「立てるか・高さ・重さ」を 1 回だけ調べて使い回す。升から升へは、両方の向きに越えられる段差と柵だけを見る
    cell(id, i, j, nx, nz){ const y = this.Y[id], k = (i + 1000) * 2000 + j + 1000; let L = this.C.get(k), c = null; if(L) for(const q of L) if(Math.abs(q.y0 - y) < 0.3){ c = q; break; }
      if(!c){ const ny = deck(nx, nz, y), ok = Number.isFinite(ny) && Math.abs(ny - y) <= 0.6 && step0(nx, nz, ny, nx, nz) === ny; c = { y0:y, y:ok ? ny : NaN, w:ok ? (this.o.cost ? this.o.cost(nx, nz, ny) : 1) * tight(nx, nz, ny) : 0, wet:ok && wetAt(nx, nz, ny) }; if(!L) this.C.set(k, L = []); L.push(c); }
      if(c.y !== c.y || Math.abs(c.y - y) > 0.62) return NaN; const x = this.x(id), z = this.z(id); if(c.wet && !wetAt(x, z, y)) return NaN;
      if(Math.abs(c.y - y) > 0.32){ const hx = c.y > y ? nx : x, hz = c.y > y ? nz : z, lx = c.y > y ? x : nx, lz = c.y > y ? z : nz, hy = Math.max(c.y, y); if(StopTops.at(hx, hz, hy) === null || N().trackDist(lx, lz) <= 2.3) return NaN; }
      if(this.st > 0.25) for(const t of [0.35, 0.65]) if(WCol.depth(x + (nx - x) * t, z + (nz - z) * t, y + (c.y - y) * t, RB) > 0.01 && staFloor(x, z, y) === null) return NaN;   // 看板や柱をまたがない
      if(y > -0.5 && y < 7 && typeof Chika !== "undefined" && Chika.inBox(nx, nz, 0.3) && !Chika.inBox(x, z, 0.3)) return NaN;
      if(this.st > 0.25 && typeof Chika !== "undefined" && staFloor(x, z, y) === null) for(const t of [0.2, 0.4, 0.6, 0.8]) if(Chika.solid(x + (nx - x) * t, z + (nz - z) * t, y)) return NaN;   // 地下への階段の囲いの角をまたがない
      if(staFloor(x, z, y) !== null || staFloor(nx, nz, c.y) !== null){ const q = step(x, z, y, nx, nz); if(q !== q) return NaN; }   // 駅の中の薄い仕切りをまたがない
      if(rail2(x, z, y, nx, nz, c.y)) return NaN; this.w = c.w; return c.y; }
    path(id){ const o = []; while(id >= 0){ o.push([this.x(id), this.Y[id], this.z(id)]); id = this.p[id]; } return o.reverse(); } }

  // 見通せる所はまっすぐにする
  function sight(a, b){ const l = hyp(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(l / (special((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) ? 0.12 : 0.4))); let x = a[0], z = a[2], y = a[1]; const U = usable;
    for(let k = 1; k <= n; k++){ const nx = a[0] + (b[0] - a[0]) * k / n, nz = a[2] + (b[2] - a[2]) * k / n, q = step2(x, z, y, nx, nz); if(q !== q || special(nx, nz) && N().Station.belt(nx, nz, q)) return false;
      if(k < n && l > 1.5 && !(U(nx + 0.38, nz, q) && U(nx - 0.38, nz, q) && U(nx, nz + 0.38, q) && U(nx, nz - 0.38, q))) return false; x = nx; z = nz; y = q; }
    return Math.abs(y - b[1]) < 0.3; }
  // 曲がる点が壁や柱に近すぎる時は、見通しを保ったまま少し離す
  const clear8 = (x, z, y, r) => { let n = 0; for(let a = 0; a < 8; a++){ const nx = x + Math.cos(a * 0.7854) * r, nz = z + Math.sin(a * 0.7854) * r; if(usable(nx, nz, y) && Math.abs(deck(nx, nz, y) - y) < 0.4) n++; } return n; };
  function* nudge(p){ for(let k = 1; k < p.length - 1; k++){ if((k & 7) === 0) yield; const [x, y, z] = p[k], c0 = clear8(x, z, y, 0.55); if(c0 === 8) continue; let b = null; for(const r of [0.15, 0.3, 0.45, 0.6]) for(let a = 0; a < 12; a++){ const nx = x + Math.cos(a / 6 * Math.PI) * r, nz = z + Math.sin(a / 6 * Math.PI) * r, ny = step0(x, z, y, nx, nz, true); if(ny !== ny || step0(nx, nz, ny, nx, nz) !== ny) continue; const c = clear8(nx, nz, ny, 0.55) - r * 0.8; if(c > c0 + 0.5 && (!b || c > b.c)){ const q = [nx, ny, nz]; if(sight(p[k - 1], q) && sight(q, p[k + 1])) b = { c, q }; } } if(b) p[k] = b.q; } return p; }
  function* tidy(p){ const o = [p[0]]; let i = 0; while(i < p.length - 1){ yield; let j = Math.min(p.length - 1, i + 40);
      for(; j > i + 1; j--){ const m = p[(i + j) >> 1], a = p[i], b = p[j], t = hyp(m[0] - a[0], m[2] - a[2]) / (hyp(b[0] - a[0], b[2] - a[2]) || 1); if(Math.abs(a[1] + (b[1] - a[1]) * t - m[1]) > 0.3) continue;
        let road = false; if(Car.kindAt(m[0], m[2], m[1]) !== 1) for(let q = 1; q < 6; q++) if(Car.kindAt(a[0] + (b[0] - a[0]) * q / 6, a[2] + (b[2] - a[2]) * q / 6, m[1]) === 1){ road = true; break; }   // 歩道を回って来た所を、車道を通って近道しない
        if(!road){ yield; if(sight(a, b)) break; } }
      o.push(p[j]); i = j; } return yield* nudge(o); }

  /* 点（建物の中・店・電停・いまの場所）から、歩道の網の近い辺へつなぐ。戻り [{ e, s, cost, pts }]（pts は点 → 辺の上） */
  // いちばん大きくつながった網（まわりから切れた小道や城の上の道につなぐと、どこへも行けない）
  function island(e){ if(!G.main || G.mainN !== (G.banN || 0) + G.E.length * 1e4){ G.mainN = (G.banN || 0) + G.E.length * 1e4; let mx = 0; for(const q of G.E) mx = Math.max(mx, q.a, q.b); const U = new Int32Array(mx + 1).fill(-1), f = (v) => { while(U[v] >= 0){ if(U[U[v]] >= 0) U[v] = U[U[v]]; v = U[v]; } return v; };
      for(let i = 0; i < G.E.length; i++){ if(G.ban[i]) continue; let a = f(G.E[i].a), b = f(G.E[i].b); if(a === b) continue; if(U[a] > U[b]){ const t = a; a = b; b = t; } U[a] += U[b]; U[b] = a; } let b = 0; for(let v = 0; v <= mx; v++) if(U[v] < U[b]) b = v; G.main = new Uint8Array(mx + 1); for(let v = 0; v <= mx; v++) G.main[v] = f(v) === b ? 1 : 0; }
    return !G.main[G.E[e].a]; }
  function* snapSteps(x, z, y, o){ o = o || {}; const src = []; const yy = y === undefined || y === null || !Number.isFinite(y) ? deck(x, z) : y;
    const ok0 = (px, pz, py) => Number.isFinite(py) && step0(px, pz, py, px, pz) === py;
    if(ok0(x, z, yy)) src.push([x, yy, z, 0]);
    else { let first = null;   // 建物の中の点: まわりの歩ける所を全部出発点に
      for(let r = 0.5; r <= 70; r += 0.5){ if(first !== null && r > first + 4) break; const n = Math.max(8, Math.ceil(r * 6.3)); for(let a = 0; a < n; a++){ const px = x + Math.cos(a / n * 6.2832) * r, pz = z + Math.sin(a / n * 6.2832) * r, py = deck(px, pz, y === undefined || y === null ? undefined : y); if(ok0(px, pz, py) && !onRail(px, pz, py)){ src.push([px, py, pz, r * 1.2]); if(first === null) first = r; } }
        yield; }
      if(Number.isFinite(y) && src.some(s => Math.abs(s[1] - y) < 1.2)) for(let k = src.length - 1; k >= 0; k--) if(Math.abs(src[k][1] - y) >= 1.2) src.splice(k, 1);   // 陸橋の端など: 同じ高さの所があれば、下の地面からは始めない
      if(!src.length) return []; const m = src[0]; for(const s of src){ s[0] = m[0] + Math.round((s[0] - m[0]) / ST) * ST; s[2] = m[2] + Math.round((s[2] - m[2]) / ST) * ST; const q = deck(s[0], s[2], s[1]); if(ok0(s[0], s[2], q) && Math.abs(q - s[1]) < 0.8) s[1] = q; else s[3] = 1e9; }
      for(let k = src.length - 1; k >= 0; k--) if(src[k][3] >= 1e9) src.splice(k, 1); if(!src.length) return []; }
    if(!o.flood && src.length === 1){ const Q = []; const seen = new Set();   // すぐ横に歩道の線がある時（ほとんどの停留所）は、まっすぐつなぐ
      for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++) for(const e of G.grid.get((Math.floor(x / GC) + i) * 100003 + Math.floor(z / GC) + j) || []) if(!seen.has(e) && !G.ban[e] && !island(e)){ seen.add(e); const P = G.E[e].P; let b = null; for(let k = 0; k + 3 < P.length; k += 2){ const dx = P[k + 2] - P[k], dz = P[k + 3] - P[k + 1], l2 = dx * dx + dz * dz || 1e-6, t = bound(((x - P[k]) * dx + (z - P[k + 1]) * dz) / l2, 0, 1), d = hyp(P[k] + dx * t - x, P[k + 1] + dz * t - z); if(!b || d < b) b = d; } if(b < 10) Q.push([b, e]); }
      Q.sort((a, b) => a[0] - b[0]); const out = []; for(const [d0, e] of Q.slice(0, 9)){ if(out.length >= 5) break; const g = yield* edgeSteps(e); if(!g.ok) continue; const q = nearOn(g, x, z); if(!q) continue; const a = [x, yy, z], b = [q.x, q.y, q.z]; if(q.d > 0.3){ let road = false; const n = Math.ceil(q.d / 0.5); for(let k = 1; k < n; k++){ const px = x + (q.x - x) * k / n, pz = z + (q.z - z) * k / n; if(Car.kindAt(px, pz, yy) === 1 && G.E[e].k !== 5 || N().trackDist(px, pz) < 1.9 || onRail(px, pz, yy)){ road = true; break; } } if(road || !sight(a, b)) continue; } else if(Math.abs(q.y - yy) > 0.6) continue;   // 真下や真上の道にはつながない
        out.push({ e, s:q.s, cost:q.d / V_WALK, pts:[a, b], L:q.d }); yield; }
      if(out.length) return out; }
    const near = (px, pz, py) => { let b = null; const L = G.grid.get(Math.floor(px / GC) * 100003 + Math.floor(pz / GC)); if(L) for(const i of L){ if(G.ban[i] || island(i)) continue; const e = G.E[i], P = e.P; for(let k = 0; k + 3 < P.length; k += 2){ const dx = P[k + 2] - P[k], dz = P[k + 3] - P[k + 1], l2 = dx * dx + dz * dz; if(l2 < 1e-4) continue; const t = bound(((px - P[k]) * dx + (pz - P[k + 1]) * dz) / l2, 0, 1), d = hyp(P[k] + dx * t - px, P[k + 1] + dz * t - pz); if(d < 0.45 && (!b || d < b.d)) b = { d, i }; } } return b; };
    const hits = new Map(); let best = 1e9; const maxG = o.maxG || 150;
    const f = new Flood(src, { maxG, max:o.max || 26000, two:true, lim:o.lim, cost:(px, pz, py) => (onRail(px, pz, py) ? 60 : N().trackDist(px, pz) < 1.9 ? 14 : Car.kindAt(px, pz, py) === 1 ? 2.4 : 1) });
    const cand = []; yield* f.steps((px, pz, py, g, id) => { if(g > best * 1.6 + 14) return true; const b = near(px, pz, py); if(b && !hits.has(b.i)){ hits.set(b.i, 1); cand.push({ i:b.i, g, id, x:px, z:pz, y:py }); if(g < best) best = g; if(cand.length >= 8) return true; } return false; });
    const out = []; for(const c of cand){ const g = yield* edgeSteps(c.i); if(!g.ok) continue; const q = nearOn(g, c.x, c.z); if(!q || q.d > 18) continue; let p = null, tail = null; if(q.d > 1.2 || Math.abs(q.y - c.y) > 0.6){ tail = yield* goalSteps([c.x, c.y, c.z], [q.x, q.y, q.z]); if(!tail || lenOf(tail) > q.d * 2 + 12) continue; } p = yield* tidy(f.path(c.id)); if(tail){ p.push(...tail.slice(1)); c.g += lenOf(tail) * 1.3; } else if(q.d > 0.05) p.push([q.x, q.y, q.z]); out.push({ e:c.i, s:q.s, cost:c.g / V_WALK, pts:p, L:lenOf(p) }); yield; }
    if(!out.length && !o.again && cand.length) return yield* snapSteps(x, z, y, { ...o, again:true });   // 触れた辺が全部だめだった時は、その辺を除いてもう一度
    return out; }
  const lenOf = (p) => { let L = 0; for(let k = 1; k < p.length; k++) L += hyp(p[k][0] - p[k - 1][0], p[k][2] - p[k - 1][2]); return L; };
  function nearOn(g, x, z){ const p = g.pts; let b = null; for(let k = 1; k < p.length; k++){ const dx = p[k][0] - p[k - 1][0], dz = p[k][2] - p[k - 1][2], l2 = dx * dx + dz * dz; if(l2 < 1e-8) continue; const t = bound(((x - p[k - 1][0]) * dx + (z - p[k - 1][2]) * dz) / l2, 0, 1), px = p[k - 1][0] + dx * t, pz = p[k - 1][2] + dz * t, d = hyp(px - x, pz - z); if(!b || d < b.d) b = { d, x:px, z:pz, y:p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t, s:g.cum[k - 1] + Math.sqrt(l2) * t }; } return b; }
  const cutPts = (g, s0, s1) => { const rev = s1 < s0; if(rev) [s0, s1] = [s1, s0]; const p = g.pts, c = g.cum, o = [], at = (s) => { let k = 1; while(k < p.length - 1 && c[k] < s) k++; const t = (s - c[k - 1]) / ((c[k] - c[k - 1]) || 1e-6); return [0, 1, 2].map(q => p[k - 1][q] + (p[k][q] - p[k - 1][q]) * bound(t, 0, 1)); };
    o.push(at(s0)); for(let k = 0; k < p.length; k++) if(c[k] > s0 + 0.02 && c[k] < s1 - 0.02) o.push(p[k]); o.push(at(s1)); return rev ? o.reverse() : o; };

  /* 網の全体を、つなぎ目（snaps）から秒でたどる。lim 秒で打ち切り、goal の全部に着いたら終わり */
  const snL = (s) => s.rl !== undefined ? s.rl : (s.rl = s.gap || lenOf(s.pts));   // つなぎ目までの本当の長さ
  function* spreadSteps(snaps, lim){ const n = G.n, D = new Float64Array(n).fill(Infinity), R = new Float32Array(n), M = new Float32Array(n), rt = G.rt, len = G.len, via = new Int32Array(n).fill(-1), h = new Heap(4096); const E = G.E, cost = G.cost, ban = G.ban, ADJ = G.ADJ, S0 = new Map();
    for(const s of snaps){ if(s.v !== undefined){ if(s.cost < D[s.v]){ D[s.v] = s.cost; M[s.v] = snL(s); R[s.v] = snL(s) / V_WALK; via[s.v] = -2; S0.set(s.v, s); h.push(s.cost, s.v); } continue; } const e = E[s.e], c = cost[s.e], L = Math.max(0.1, (G.geom[s.e] || e).L); for(const [v, f] of [[e.a, s.s / L], [e.b, Math.max(0, 1 - s.s / L)]]){ const t = s.cost + c * f; if(t < D[v]){ D[v] = t; M[v] = snL(s) + len[s.e] * f; R[v] = snL(s) / V_WALK + rt[s.e] * f; via[v] = -2; S0.set(v, s); h.push(t, v); } } }
    let cnt = 0; while(h.n){ const v = h.pop(), d = h.top; if(d > D[v] + 1e-6) continue; if(d > lim) break; if((++cnt & 1023) === 0) yield;
      for(const i of ADJ[v]){ if(ban[i]) continue; const e = E[i], w = e.a === v ? e.b : e.a, t = d + cost[i]; if(t < D[w] - 1e-6){ D[w] = t; R[w] = R[v] + rt[i]; M[w] = M[v] + len[i]; via[w] = i; h.push(t, w); } } }
    return { D, R, M, via, S0, snaps }; }
  // 広げた結果から、別のつなぎ目までの一番早い時間
  // t = 道をえらぶための重さ、rt = 本当の時間（秒）、m = 長さ
  function reachOf(T, snaps){ let b = null; for(const s of snaps){ if(s.v !== undefined){ const t = T.D[s.v] + s.cost; if(t < (b ? b.t : Infinity)) b = { t, s, v:s.v, rt:T.R[s.v] + snL(s) / V_WALK, m:T.M[s.v] + snL(s) }; continue; } const e = G.E[s.e], c = G.cost[s.e], L = Math.max(0.1, (G.geom[s.e] || e).L);
      for(const q of T.snaps) if(q.e === s.e){ const t = q.cost + s.cost + c * Math.abs(q.s - s.s) / L; if(!b || t < b.t){ const f = Math.abs(q.s - s.s) / L, l = snL(q) + snL(s); b = { t, s, same:q, rt:l / V_WALK + G.rt[s.e] * f, m:l + G.len[s.e] * f }; } }
      if(G.ban[s.e]) continue; for(const [v, f] of [[e.a, s.s / L], [e.b, Math.max(0, 1 - s.s / L)]]){ const t = T.D[v] + c * f + s.cost; if(t < (b ? b.t : Infinity)) b = { t, s, v, rt:T.R[v] + snL(s) / V_WALK + G.rt[s.e] * f, m:T.M[v] + snL(s) + G.len[s.e] * f }; } }
    return b; }

  // 道すじを点の列にする。使う辺を本当に歩けるか確かめ、だめな辺が見つかったら null（呼んだ側でやり直す）
  function* traceSteps(T, r){ const seq = []; // [{pts, k, e}]
    if(r.same){ const g = G.geom[r.s.e]; seq.push({ pts:r.same.pts, k:-1 }, { pts:cutPts(g, r.same.s, r.s.s), k:G.E[r.s.e].k, e:r.s.e }, { pts:r.s.pts.slice().reverse(), k:-1 }); return join(seq); }
    const back = []; let v = r.v, bad = false; const g1 = G.geom[r.s.e], e1 = G.E[r.s.e]; if(r.s.v !== undefined) back.push({ pts:r.s.pts.slice().reverse(), k:-1 }); else back.push({ pts:r.s.pts.slice().reverse(), k:-1 }, { pts:v === e1.a ? cutPts(g1, 0, r.s.s) : cutPts(g1, g1.L, r.s.s), k:e1.k, e:r.s.e });
    for(let guard = 0; guard < 20000; guard++){ const i = T.via[v]; if(i === -2){ const s = T.S0.get(v); if(s.v !== undefined){ back.push({ pts:s.pts, k:-1 }); break; } const g = G.geom[s.e], e = G.E[s.e]; back.push({ pts:v === e.a ? cutPts(g, s.s, 0) : cutPts(g, s.s, g.L), k:e.k, e:s.e }, { pts:s.pts, k:-1 }); break; }
      if(i < 0) return null; const e = G.E[i], g = yield* edgeSteps(i); if(!g.ok) bad = true; else back.push({ pts:e.b === v ? g.pts : g.pts.slice().reverse(), k:e.k, e:i }); v = e.b === v ? e.a : e.b; if((guard & 15) === 0) yield; }
    return bad ? null : join(back.reverse()); }
  function join(seq){ const pts = [], K = []; for(const q of seq){ for(let k = 0; k < q.pts.length; k++){ const p = q.pts[k], l = pts[pts.length - 1]; if(l && hyp(l[0] - p[0], l[2] - p[2]) < 0.06 && Math.abs(l[1] - p[1]) < 0.4) continue; pts.push(p); K.push([q.k, q.e === undefined ? -1 : q.e]); } }
    return { pts, K }; }   // K[i] = pts[i] へ来る区間の [種類, 辺]

  // だめな辺を除きながら、網の上の道を求める
  function* netPathSteps(SA, SB, lim){ if(!SA.length || !SB.length) return null;
    { const u = yield* under(SA, SB); if(u) return { pts:u.pts, K:u.pts.map(() => [-1, -1]), t:u.len / V_WALK }; }
    for(let it = 0; it < 90; it++){ const T = yield* spreadSteps(SA, lim || 1e9), r = reachOf(T, SB); if(!r || !(r.t < 1e8)) return null; const p = yield* traceSteps(T, r); if(p){ p.t = r.t; return p; } }
    return null; }

  /* ================= のりば（SP）と便 ================= */
  const SP = [], spKey = new Map();
  const PLAT = { A1:"1・2", B3:"3", B4:"4", C7:"7", C8:"8", D9:"9", D10:"10", E22:"21・22", W23:"23・24" };
  function spOf(key, make){ let s = spKey.get(key); if(!s){ s = make(); if(!s) return null; s.id = SP.length; s.key = key; SP.push(s); spKey.set(key, s); } return s; }
  function spJR(name, ln, leg, ext, face){ const W = N();
    if(name === "岡山") return spOf("jr|岡山|" + face, () => { const q = W.JW.spots.find(p => p.name === "岡山" && p.face === face); if(!q) return null; const v = G.plat.get("岡山|" + face), p = v !== undefined ? G.node.get(v) : [q.entry.x, q.entry.y, q.entry.z]; return { kind:/^[EW]/.test(face) ? "hs" : "jr", name, stand:PLAT[face] || "", x:p[0], y:p[1], z:p[2], v, face, spot:q }; });
    return spOf("jr|" + name + "|" + ln + "|" + leg + "|" + (ext || ""), () => { const q = W.JW.spots.find(p => p.name === name && p.ln === ln && p.leg === leg && JX.sameBranch(p.ext, ext, name)); if(!q || !q.entry) return null; const inMap = Car.inG(q.entry.x, q.entry.z), v = G.plat.get(name + "|" + ln + "|" + leg), p = v !== undefined ? G.node.get(v) : [q.entry.x, q.entry.y, q.entry.z]; return { kind:W.isHS(ln) ? "hs" : "jr", name, stand:"", x:p[0], y:p[1], z:p[2], v, ext:!inMap, spot:q }; }); }
  const spStreet = (kind, st, extra) => spOf(kind + "|" + st.name + "|" + Math.round(st.entry.x / 2) + "|" + Math.round(st.entry.z / 2), () => Object.assign({ kind, name:st.name, stand:"", x:st.entry.x, y:st.entry.y, z:st.entry.z, ext:!Car.inG(st.entry.x, st.entry.z) }, extra || {}));

  /* 走っている車両・車庫で待つ車両から、これから来る便を並べる（Walk の finish()・service() と同じ割り振り） */
  let nid = 0; const lid = (l) => l._nid || (l._nid = ++nid);
  function* liveTripsSteps(t0, H){ const W = N(), out = [], S0 = W.services, wc = W.W.clock || 0, nk = Env.st.time === "night" ? 1.7 : 1;
    for(const base of S0){ if(base.copy || base.jw || base.bw || base.westTrip) continue; const R = base.route, n = base.stops.length; if(!R) continue;
      const sps = base.stops.map(st => st.entry && !st.turn ? spStreet(base.kind, st) : null), Q = [];
      const add = (l, trip, i0, arr0, dep0, live) => { const calls = []; let arr = arr0, dep = dep0; for(let k = i0; k < n; k++){ if(k > i0){ const e = W.onward(base, k - 1, dep, k); arr = e.arr; dep = e.dep; } calls.push({ sp:sps[k], arr:t0 + arr, dep:t0 + dep, b:k < n - 1, a:k > 0, j:k }); }
        out.push({ key:"L" + lid(l) + "." + trip, kind:base.kind, line:W.lineName(base), dest:(base.stops[Math.min(i0, n - 1)].dest || base.dest), calls, l, trip, live, i0 }); return arr + W.LAST_DW; };
      for(const l of S0){ if(l.route !== R || l.jw || l.bw) continue; const tr = l.tripN || 0;
        if(l.done){ const e = W.etaOf(l, 0); if(e) Q.push([add(l, tr + 1, 0, e.arr, e.dep, false), l, tr + 1]); continue; }
        if(l.exiting) { Q.push([20, l, tr]); continue; }
        const e = W.etaOf(l, l.index); if(!e) continue; Q.push([add(l, tr, l.index, e.arr, e.dep, true), l, tr]); }
      let slot = (R.slot || 0) - wc, guard = 0; while(Q.length && guard++ < 200){ let m = 0; for(let q = 1; q < Q.length; q++) if(Q[q][0] < Q[m][0]) m = q; const [fin, l, tr] = Q.splice(m, 1)[0]; if(fin > H) continue;
        let dep = Math.max(fin + 25, slot); slot = dep + R.H * nk; const off = W.tramOff(l, wc + dep); if(off != null){ dep = off - wc; slot = dep + R.H; } if(dep > H) continue;
        Q.push([add(l, tr + 1, 0, dep, dep + W.ORIGIN_DW[base.kind], false), l, tr + 1]); }
      yield; }
    return out; }

  /* JR: 時刻表の便。終点まで乗れる区間を 1 便にする（岡山で折り返す便は 2 つに分ける） */
  function* jrTripsSteps(t0, H){ const W = N(), out = []; if(!W.JW.ready) return out; const day = Math.floor(t0 / DAY) * DAY; let n = 0;
    for(const d of [day - DAY, day, day + DAY]) for(const r of JRT.runs){ if(d + r.arrT > t0 + H + 7200 || d + (r.depT ?? r.arrT) < t0 - 7500) continue; const tl = W.jwTimeline(r, d); if((++n & 7) === 0) yield; if(!tl || tl.tE < t0) continue;
      const act = W.JW.act.get(tl.k); let part = 0, cur = null; const S1 = tl.stops;
      const open = (L, leg) => { cur = { key:tl.k + "#" + part++, kind:W.isHS(r.ln) ? "hs" : "jr", line:W.jwLabel(r, L), dest:"", calls:[], run:r, tl, live:!!act }; out.push(cur); };
      for(let i = 0; i < S1.length; i++){ const s = S1[i]; if(s.virt || s.exit) break; const L = (tl.P.turn ? s.leg === 1 : i > tl.okI) || s.ok && !s.turn && r.type !== "term" ? r.outL : r.inL; if(L.kind === "回送"){ cur = null; if(!s.ok) continue; }
        if(!cur && L.kind !== "回送") open(L); if(!cur) continue; const last = s.term || s.turn, sp = spJR(s.name, r.ln, s.leg, s.ext, r.face), c = { sp, arr:tl.ta[i], dep:tl.td[i], b:!last, a:cur.calls.length > 0, j:i, dest:s.dest || L.dest || "", line:W.jwLabel(r, L), stand:s.name === "岡山" && r.num ? String(r.num) : "" }; if(s.ok && s.turn) c.sp = spJR("岡山", r.ln, 0, null, r.face); cur.calls.push(c);
        if(!last && !cur.dest) cur.dest = c.dest; if(last){ if(!cur.dest) cur.dest = s.name; cur.dests = cur.calls; cur = null; } } if(cur) cur.dests = cur.calls; }
    return out.filter(q => q.calls.length > 1); }

  /* バス: 時刻表（BusTT）の便。ゲームのバスはこの時刻で走る（buslive.js）。遅れている便は、いまの遅れを足す */
  const busTT = () => window.__BW && typeof BusTT !== "undefined" && BusTT.ready ? BusTT : null, liveBus = (i) => window.__BW.act.get(i);
  const busSP = new Map(), busSkip = new Map(), busCalls = new Map();
  function spBus(s){ let q = busSP.get(s.id); if(q !== undefined) return q; q = null; if(Car.inG(s.x, s.z)){ const p = DATA && DATA.bs && DATA.bs[s.id] || (() => { const e = BusTT.board(s.id); return e && [e.x, e.y, e.z]; })(); if(p && Car.inG(p[0], p[2])) q = spOf("bus#" + s.id, () => ({ kind:"bus", name:s.stand ? "岡山駅" : s.name, stand:s.stand ? String(s.stand) : "", x:p[0], y:p[1], z:p[2], bid:s.id })); } busSP.set(s.id, q); return q; }
  const skipOf = (pi) => { let r = busSkip.get(pi); if(!r){ const Q = BusTT._.pathOf(pi), S = BusTT._.D.pats[pi].s, far = BusTT._.D.pats[pi].x || []; r = Q.stops.map((q, k) => { if(typeof BusStops !== "undefined" && BusStops.ready) return far.includes(k); if(q.d > 45) return true; const b = q.stand ? null : spBus(BusTT.stops[S[k]]); if(!b) return false; const o = BusTT._.ptAt(Q, q.s), dx = b.x - o.x, dz = b.z - o.z, u = dx * o.hx + dz * o.hz, v = dx * o.hz - dz * o.hx; return v < 0.3 || v > 13 || Math.abs(u) > 14; }); busSkip.set(pi, r); } return r; };   // v365: 標柱が道の反対側にある・別の道を通るなど、バスが標柱の前へ来られない組み合わせは案内しない。v363: 停まる所の表（BusStops）がある時は、どの組み合わせも標柱の前に停まるので、表で「停まれない」とした所だけを外す
    // 通り道から遠すぎて停まらない停留所（buslive と同じ条件）
  const busLabel = (T) => BusTT.OPNAME[T.op] + (T.no ? " " + T.no : "") + (T.line && T.op !== "ryobi" ? " " + T.line.replace(/（.*?）/g, "").replace(/^天満屋・岡山駅⇔/, "").replace("１８０", "180") : "");
  function* busTripsSteps(t0, H, only){ const B = busTT(), out = []; if(!B) return out; const day = Math.floor(t0 / DAY) * DAY, tod = t0 - day, D = B._.D, d = B.day(); let n = 0;
    if(!busSP.size) for(const s of B.stops){ spBus(s); if((++n & 15) === 0) yield; }
    for(const i of only || d.trips){ if(only && !d.set.has(i)) continue; const tm = B._.times(i), N1 = tm.arr.length; if(tm.dep[0] > tod + H || tm.arr[N1 - 1] < tod - 1800) continue; const v = liveBus(i); const pg = v || !window.__BW.prog ? undefined : window.__BW.prog.get(i); if(!v && (tm.arr[N1 - 1] < tod || pg === Infinity || pg >= N1 - 1)) continue; if((++n & 3) === 0) yield;   // pg = 一度片付けた便が、次に止まるはずだった停留所（そこより前へは戻らない）
      let q = busCalls.get(i); if(!q){ const T = B.trip(i), sk = skipOf(D.trips[i][0]); q = { T, line:busLabel(T), stops:T.stops.map((s, k) => ({ sp:sk[k] ? null : spBus(s), b:s.board !== false && k < N1 - 1, a:s.alight !== false && k > 0, dest:B._.destAt(i, k) })) }; busCalls.set(i, q); }
      const at = v ? Math.max(0, Math.min(v.index, v.stops.length - 1)) : -1, k0 = v && v.stops[at] ? v.stops[at].k : -1; let late = 0, off = v && v.bw && v.bw.T !== tm ? v.bw.T.arr[0] - tm.arr[0] : 0;
      if(v && k0 < N1 && k0 >= 0) late = v.dwell > 0 ? tod + v.dwell - tm.dep[k0] - off : tod - tm.arr[k0] - off + Math.max(0, (v.stops[at].arc - v.travel) / 9);   // 走っている便: 次の停留所へ着く（停まっている所から出る）時刻の見込み
      if(late < 20) late = 0;
      const calls = q.stops.map((s, k) => { if(v && k < k0 || pg !== undefined && k < pg) return { sp:s.sp, arr:day + tm.arr[k] + off, dep:day + tm.dep[k] + off, b:false, a:false, j:k }; const arr = tm.arr[k] + off + late, dep = Math.max(tm.dep[k] + off, arr); late = Math.max(0, arr - tm.dep[k] - off);   // 停まっている間に、遅れは取り戻す（停まる時間を先へ積み上げない）
        return { sp:s.sp, arr:day + arr, dep:day + dep, b:s.b, a:s.a, j:k }; });
      out.push({ key:"B" + i + "@" + day, kind:"bus", line:q.line, no:q.T.no, op:q.T.op, dest:q.stops[0].dest, dests:q.stops, calls, bt:i, live:!!v }); }
    return out; }

  let TR = null;   // { t, H, list }
  // only = 案内中に見るバスの便だけ（全部のバスを並べ直すと、案内の間ずっと計算が続くため）
  function* tripsSteps(H, only){ const t0 = now(); if(TR && !(TR.part && !only) && t0 >= TR.t && t0 - TR.t < 12 && TR.H >= H) return TR.list;
    const a = yield* liveTripsSteps(t0, H), b = yield* jrTripsSteps(t0, H), c = yield* busTripsSteps(t0, H, only); const list = a.concat(b, c).filter(q => q.calls.some(x => x.sp && x.b && x.dep >= t0) || onTrip(q)); TR = { t:t0, H, list, part:!!only }; return list; }

  /* のりばから街の歩道までのつなぎ目と、近くの別ののりばまでの歩き（一度計算したら覚えておく） */
  function* spSnapSteps(sp){ if(sp.snaps) return sp.snaps; if(sp.v !== undefined) return sp.snaps = [{ v:sp.v, cost:0, pts:[[sp.x, sp.y, sp.z]] }]; if(sp.ext) return sp.snaps = []; const pre = DATA.sp && DATA.sp[sp.key]; if(pre && !pre.length) return sp.snaps = [];   // 歩道の網から歩いて行けないと分かっている停留所（町はずれ）
    let L = pre ? adoptLazy(pre) : []; if(L.length) return sp.snaps = L; L = yield* snapSteps(sp.x, sp.z, sp.y, { maxG:120 }); if(!L.length && sp.kind === "bus") L = yield* snapSteps(sp.x, sp.z, sp.y, { maxG:320, max:90000, flood:true });
    if(!L.length && (sp.kind === "jr")) for(const [k, v] of G.plat){ const p = G.node.get(v); if(!k.startsWith(sp.name + "|") || Math.abs(p[1] - sp.y) > 1 || hyp(p[0] - sp.x, p[2] - sp.z) > 60) continue; const q = yield* goalSteps([sp.x, sp.y, sp.z], p); if(q){ L = [{ v, cost:lenOf(q) / V_WALK, pts:q }]; break; } }   // 同じホームの反対向き
    return sp.snaps = L; }
  function* goalSteps(a, b, big, st, ex){ if(hyp(b[0] - a[0], b[2] - a[2]) < (special(a[0], a[2]) ? 16 : 60) && sight(a, b)) return [a, b]; const fl = new Flood([[a[0], a[1], a[2], 0]], { max:big || 9000, goal:[b[0], b[2]], maxG:big ? 400 : 200, two:true, st, ...ex }); let hit = -1; yield* fl.steps((x, z, y, g, id) => { if(hyp(x - b[0], z - b[2]) < 0.55 && Math.abs(y - b[1]) < 0.5){ hit = id; return true; } return false; }); if(hit < 0) return null; const p = yield* tidy(fl.path(hit)); p.push(b); return p; }
  const XFER = 620;   // 乗り換えで歩く長さの上限（秒、約 800m）
  function* spLinksSteps(sp){ if(sp.links) return sp.links; if(sp.ext) return sp.links = SP.filter(o => o !== sp && o.ext && o.name === sp.name && o.kind.replace("hs", "jr") === sp.kind.replace("hs", "jr") && hyp(o.x - sp.x, o.z - sp.z) < 6).map(o => [o.id, 5]);   // 範囲の外の駅は、同じホームだけ
    { const Z = DATA.ln, i = Z && (Z.ix || (Z.ix = new Map(Z.k.map((k, i) => [k, i])))).get(sp.key); if(i !== undefined){ const L = Z.L[i], o = []; for(let k = 0; k < L.length; k += 2){ const q = spKey.get(Z.k[L[k]]); if(q) o.push([q.id, L[k + 1] * 2]); } return sp.links = o; } }   // 先に計算しておいた歩き（tools/work/walknav/links.js）
    const sn = yield* spSnapSteps(sp); if(!sn.length) return sp.links = []; const T = yield* spreadSteps(sn, XFER), out = []; for(const o of SP){ if(o === sp || o.ext || hyp(o.x - sp.x, o.z - sp.z) > 900) continue; if(!o.snaps || !o.snaps.length) continue; const r = reachOf(T, o.snaps); if(r && r.t <= XFER) out.push([o.id, r.rt]); } return sp.links = out; }
  let linkN = 0;
  function* netSteps(list){ const need = []; for(const t of list) for(const c of t.calls) if(c.sp && !c.sp.snaps) need.push(c.sp); for(const s of need) if(!s.snaps) yield* spSnapSteps(s); if(linkN !== SP.length){ for(const s of SP) if(!s.me) s.links = null; linkN = SP.length; } }

  /* ================= 行き方の計算 ================= */
  /* 乗る回数ごとに「いちばん早く着く」を広げる（1 回の乗車 → 歩き → 次の乗車 …）。from・to = { snaps, sp?（いま立っているのりば） } */
  const MARGIN = 40;   // のりばに着いてから発車までに要る余裕（秒）
  function* roundsSteps(trips, acc, egr, t0, o){ const n = SP.length, K = o.K || 4, best = new Float64Array(n).fill(Infinity), R = []; let r0 = new Array(n).fill(null); const wf = o.wf || 0;
    for(let i = 0; i < n; i++) if(acc[i] < Infinity && acc[i] <= (o.maxAcc || 1e9)){ r0[i] = { t:t0 + acc[i], w:acc[i], c:t0 + acc[i] * (1 + wf) }; best[i] = r0[i].c; }
    R.push(r0); const found = []; let bestEnd = Infinity;
    for(let k = 1; k <= K; k++){ const P = R[k - 1], cur = new Array(n).fill(null), hit = []; let c0 = 0;
      for(const T of trips){ if(o.ok && !o.ok(T)) continue; if((++c0 & 63) === 0) yield; let on = null;
        for(let j = 0; j < T.calls.length; j++){ const c = T.calls[j]; if(!c.sp) continue; const id = c.sp.id;
          if(on && c.a){ const w = on.q.w, cc = c.arr + wf * w; if(cc < best[id] - 1e-6 && cc < bestEnd){ const m = { t:c.arr, w, c:cc, T, i:on.i, j, from:on.id, rd:k }; best[id] = cc; cur[id] = m; hit.push(id); } }
          if(c.b){ const q = P[id]; if(q && q.t + (q.w < 6 && k === 1 ? 6 : MARGIN) <= c.dep && (!on || q.w < on.q.w - 1)) on = { q, i:j, id }; } } }
      const nx = cur.slice(); for(const id of new Set(hit)){ const q = cur[id]; if(egr[id] < Infinity && egr[id] <= (o.maxEgr || 1e9)){ const t = q.t + egr[id], cc = t + wf * (q.w + egr[id]); found.push({ t, w:q.w + egr[id], c:cc, k, id }); if(cc < bestEnd) bestEnd = cc; }
        if(k < K){ const L = yield* spLinksSteps(SP[id]); for(const [w, d] of L){ if(d > (o.maxAcc || 1e9)) continue; const t = q.t + d, ww = q.w + d, cc = t + wf * ww; if(cc < best[w] - 1e-6 && cc < bestEnd && (!nx[w] || cc < nx[w].c)){ best[w] = cc; nx[w] = { t, w:ww, c:cc, walk:id, base:q, rd:k }; } } } }
      R.push(nx); R[k].ride = cur; }
    // 乗る回数ごとに一番よい物
    const out = []; for(let k = 1; k <= K; k++){ let b = null; for(const f of found) if(f.k === k && (!b || f.c < b.c)) b = f; if(b && !out.some(q => q.c <= b.c)) out.push(b); }
    return out.map(f => { const legs = []; let id = f.id, k = f.k, m = R[k].ride[id]; while(k > 0 && m){ if(m.walk !== undefined){ legs.push({ walk:true, a:m.walk, b:id }); id = m.walk; m = m.base; } legs.push({ T:m.T, i:m.i, j:m.j }); id = m.from; k--; m = R[k][id]; if(k === 0) break; } legs.reverse(); return { legs, end:f.id, first:id, t:f.t }; }); }

  // 最後と最初の乗り降りを、歩きが少なくなるように選び直す（着く時刻がほとんど同じなら）
  function polish(j, acc, egr, t0){ const rides = j.legs.filter(l => !l.walk), A = rides[0], Z = rides[rides.length - 1];
    { let bi = A.i, bw = acc[A.T.calls[A.i].sp.id]; for(let i = 0; i < A.j; i++){ const c = A.T.calls[i]; if(!c.b || !c.sp) continue; const w = acc[c.sp.id]; if(t0 + w + MARGIN <= c.dep && w < bw - 5){ bw = w; bi = i; } } A.i = bi; }
    { let bj = Z.j, bc = Z.T.calls[Z.j].arr + egr[Z.T.calls[Z.j].sp.id] * 1.5; for(let i = Z.i + 1; i < Z.T.calls.length; i++){ const c = Z.T.calls[i]; if(!c.a || !c.sp || !(egr[c.sp.id] < Infinity)) continue; const v = c.arr + egr[c.sp.id] * 1.5; if(v < bc - 5){ bc = v; bj = i; } } Z.j = bj; }
    // 乗り換え: 行き過ぎて戻らないように、次の便にも乗れる、いちばん手前の所で降りる
    for(let q = 0; q + 1 < rides.length; q++){ const a = rides[q], b = rides[q + 1], bs = b.T.calls[b.i].sp, as = a.T.calls[a.j].sp, d0 = as === bs ? 0 : ((as.links || []).find(x => x[0] === bs.id) || [0, 1e9])[1]; let hit = null;
      for(let i = a.i + 1; i < a.j && !hit; i++){ const c = a.T.calls[i]; if(!c.a || !c.sp) continue; for(let k = b.i + 1; k < b.j; k++){ const e = b.T.calls[k]; if(!e.b || !e.sp) continue; const d = e.sp === c.sp ? 0 : ((c.sp.links || []).find(x => x[0] === e.sp.id) || [0, 1e9])[1]; if(d <= d0 + 90 && c.arr + d + MARGIN <= e.dep){ hit = [i, k]; break; } } }
      if(hit){ a.j = hit[0]; b.i = hit[1]; } }
    return j; }

  /* o: { trips?（試験用） }。戻り = [行き方…]（早い順、種類の札つき） */
  function* planSteps(from, to, o){ o = o || {}; if(!(yield* dataSteps())) return { err:NODATA }; if(!(yield* graphSteps())) return { err:NODATA };
    const t0 = now(), H = o.H || 3 * 3600; let list = o.trips || null, meT = null;
    if(from.me && N().W.car && N().W.car.line){ list = list || (yield* tripsSteps(H)); meT = rideOn(list, t0); }   // 乗り物の中から調べた時: いま乗っている便の、これから停まる所から始める
    const SA = meT ? [] : from.snaps || (from.snaps = yield* originSnaps(from)); const ST0 = to.ext ? [] : to.snaps || (to.snaps = yield* destSnaps(to));
    if(!to.ext && !ST0.length) return { err:"「" + to.name + "」まで歩いて行ける道が見つかりませんでした。" };
    const out = []; let TA = null, TB = null; if(SA.length) TA = yield* spreadSteps(SA, 1e9); if(ST0.length) TB = yield* spreadSteps(ST0, 1e9);
    let direct = SA.length && ST0.length ? reachOf(TA, ST0) : null; if(SA.length && ST0.length && !(direct && direct.t < 1e8) && !o.again){ yield* fixGates(); from.snaps = null; if(!to.ext) to.snaps = null; return yield* planSteps(from, to, { ...o, again:true }); }
    { const u = yield* under(SA, ST0); if(u) direct = { t:u.len / V_WALK, rt:u.len / V_WALK, m:u.len }; }
    const wt = direct && direct.t < 1e8 ? direct.rt : Infinity;
    if(!list) list = yield* tripsSteps(H); if(meT) list = [meT, ...list.filter(T => T.key !== meT.key)]; yield* netSteps(list);
    const n = SP.length, acc = new Float64Array(n).fill(Infinity), egr = new Float64Array(n).fill(Infinity);
    for(const s of SP){ if(s.me){ if(meT) acc[s.id] = 0; continue; } if(s.ext){ if(!meT && from.spot && s.name === from.spot.name && hyp(s.x - from.x, s.z - from.z) < 160 && Math.abs(s.y - from.y) < 1.2) acc[s.id] = hyp(s.x - from.x, s.z - from.z) / V_WALK; if(to.ext && s.name === to.ext) egr[s.id] = 0; continue; }
      if(!s.snaps || !s.snaps.length) continue; if(TA){ const r = reachOf(TA, s.snaps); if(r) acc[s.id] = r.rt; } if(TB){ const r = reachOf(TB, s.snaps); if(r) egr[s.id] = r.rt; } if(to.ext && s.name === to.ext) egr[s.id] = 0; }
    for(const s of SP) if(!s.ext && s.snaps && s.snaps.length){ if(TA && hyp(s.x - from.x, s.z - from.z) < 45){ const q = yield* nearLine({ at:from }, s); if(q) acc[s.id] = Math.min(acc[s.id], lenOf(q) / V_WALK); } if(TB && !to.ext && hyp(s.x - to.x, s.z - to.z) < 45){ const q = yield* nearLine({ at:to }, s); if(q) egr[s.id] = Math.min(egr[s.id], lenOf(q) / V_WALK); } }   // すぐ横ののりば
    yield; const MAXW = 1900;   // 乗り物の前後に歩く上限（約 25 分）
    const run = function*(tag, q){ const L = yield* roundsSteps(list, acc, egr, t0, { maxAcc:MAXW, maxEgr:MAXW, ...q }); for(const j of L) out.push({ tag, ...polish(j, acc, egr, t0) }); };
    yield* run("fast", {}); yield* run("less", { wf:1.6 }); yield* run("less", { wf:3, maxAcc:420, maxEgr:420 });
    yield* run("tram", { ok:T => T.kind === "tram", K:2 }); yield* run("train", { ok:T => T.kind === "jr" || T.kind === "hs" }); yield* run("bus", { ok:T => T.kind === "bus", K:3 }); yield* run("bus", { ok:T => T.kind === "bus", K:2, wf:2 });
    // 同じ行き方をまとめる
    const J = [], seen = new Map(); for(const j of out){ const k = j.legs.filter(l => !l.walk).map(l => l.T.key + ":" + l.i + "-" + l.j).join("|"); const e = seen.get(k); if(e){ e.tags.add(j.tag); continue; } const r = { tags:new Set([j.tag]), legs:j.legs, end:j.end }; seen.set(k, r); J.push(r); }
    for(const j of J) finishJ(j, acc, egr, t0);
    const good = J.filter(j => j.ok && j.arr - t0 < wt * 1.6 + 1500 && j.walkT < wt * 0.92 + 1);   // 歩くだけより、歩く時間が少なくて、ひどく遅くない物
    // 路線の組み合わせが同じ物は早い方だけ、ほかの行き方より全部の点で悪い物は出さない
    good.sort((a, b) => a.score - b.score); const keep = [], sig = new Set();
    for(const j of good){ const g = j.rides.map(r => r.T.kind + rideLn(r) + rideDest(r)).join(">"); if(sig.has(g)) continue; if(keep.some(q => q.rides.length < j.rides.length && q.arr <= j.arr + 60 && q.walkT <= j.walkT + 300)) continue; if(keep.some(q => q.arr <= j.arr + 30 && q.walkT <= j.walkT + 30 && q.rides.length <= j.rides.length && !(j.tags.has("train") && !q.rides.some(r => r.T.kind === "jr" || r.T.kind === "hs")) && !(j.tags.has("bus") && !q.rides.some(r => r.T.kind === "bus")) && !(j.tags.has("tram") && !q.rides.some(r => r.T.kind === "tram")))) continue; sig.add(g); keep.push(j); if(keep.length >= 6) break; }
    { const d = Math.min(wt, ...keep.map(j => j.arr - t0)), lim = Math.min(d * 2.2 + 900, wt * 1.25 + 300); for(let k = keep.length - 1; k >= 0; k--) if(keep.length > 1 && keep[k].arr - t0 > lim) keep.splice(k, 1); }   // いちばん早い行き方より、ずっと遅い物は出さない
    if(wt < Infinity) keep.push({ walk:true, tags:new Set(["walk"]), rides:[], legs:[], dep:t0, arr:t0 + wt, walkT:wt, len:direct.m, wait:0, score:wt * (wt < 1500 ? 1.1 : 1.6), ok:true, fare:0 });
    keep.sort((a, b) => a.score - b.score);
    // 乗り物を 1 種類だけにした時の行き方（歩く方が早くても出す）
    const by = {}; for(const [m, f] of [["train", k => k === "jr" || k === "hs"], ["tram", k => k === "tram"], ["bus", k => k === "bus"]]){ const u = new Set(); by[m] = J.filter(j => j.ok && j.rides.every(r => f(r.T.kind))).sort((a, b) => a.score - b.score).filter(j => { const g = j.rides.map(r => rideLn(r) + rideDest(r)).join(">"); if(u.has(g)) return false; u.add(g); return true; }).slice(0, 4); }
    const P = { t:t0, list:keep, by, from, to, trips:list, TA, TB, ride:!!meT };
    if(to.ext && !keep.length && (o.long || o.trips)) P.err = "「" + to.name + "」へ行ける列車が見つかりませんでした。乗り換える駅でホームを渡れない時は、行き方を出せません。";
    // いまの時刻から乗れる便が無い（終電・最終バスの後など）: 明日の始発まで調べる
    if(!o.trips && !o.long && !meT && !keep.some(j => !j.walk) && (wt === Infinity || wt > 1500)){ const L = (yield* jrTripsSteps(t0, 11 * 3600)).concat(yield* busTripsSteps(t0, 11 * 3600)).filter(q => q.calls.some(x => x.sp && x.b && x.dep >= t0)); const q = yield* planSteps(from, to, { ...o, long:true, trips:L }); const f = q.list && q.list.find(j => !j.walk); if(f){ q.night = f.rides[0].dep - t0 > 5400; return q; } if(q.err && !keep.length) return q; }
    return P; }
  // 出した行き方の歩く所を、本当に歩けるか確かめる。通れない所が見つかったら、それを除いて計算し直す（時間と長さの見込みが、実際の道と合うように）
  function* refineSteps(P){ for(let it = 0; it < 3; it++){ if(!P || !P.list || !P.list.length) return P; const b0 = G.banN || 0, seen = new Set(); let w0 = null; const A = { snaps:P.from.snaps }, Z = { snaps:P.to.snaps }, L = P.list.concat(...Object.values(P.by || {}).map(q => q.slice(0, 2)));
      const leg = function*(a, b, k){ if(seen.has(k)) return null; seen.add(k); return yield* legPathSteps(a, b); };
      for(const j of L){ if(j.walk){ if(j.walkT < 5400) w0 = [j, yield* leg(A, Z, "w")]; continue; } for(let q = 0; q < j.rides.length; q++){ const c = j.rides[q], f = q ? j.rides[q - 1].to : null; if(!q && !c.from.me && !c.from.ext) yield* leg(A, c.from, "a" + c.from.id); if(q && f !== c.from) yield* leg(f, c.from, f.id + ">" + c.from.id); } const z = j.rides[j.rides.length - 1].to; if(!P.to.ext && !z.ext) yield* leg(z, Z, "z" + z.id); }
      if((G.banN || 0) === b0){ if(w0 && w0[1]){ const [j, p] = w0; j.walkT = p.t; j.len = p.L; j.arr = P.t + p.t; } return P; } P = yield* planSteps(P.from, P.to, {}); } return P; }
  function* planV(from, to){ return yield* refineSteps(yield* planSteps(from, to, {})); }
  // いま乗っている便を、「車内」という乗り場から乗る便に作り直す（これから停まる所だけ）
  function rideOn(list, t0){ const T = tripOfCar(list); if(!T) return null; let k = T.calls.findIndex(c => c.a && c.arr > t0 - 5); if(k < 0) return null; { const l = N().W.car.line; if(!(l.dwell > 8) && T.calls[k].arr <= t0 + 1 && T.calls[k + 1]) k++; }   // もうすぐドアが閉まる所では、次の停留所から
    const p = Math.max(0, k - 1), m = mePos(), sp = spOf("me", () => ({ me:true, ext:true, snaps:[], links:[] }));
    Object.assign(sp, { kind:T.kind, name:"いま乗っている" + KN[T.kind], stand:"", x:m.x, y:m.y, z:m.z }); return { ...T, calls:[{ sp, arr:t0, dep:t0 + 10, b:true, a:false, j:T.calls[p].j, dest:destAt(T, p), line:lineAt(T, p) }, ...T.calls.slice(k)], dests:[{ dest:destAt(T, p) }, ...T.calls.slice(k).map((c, i) => ({ dest:destAt(T, k + i) }))] }; }

  function finishJ(j, acc, egr, t0){ j.rides = j.legs.filter(l => !l.walk).map(l => ({ T:l.T, i:l.i, j:l.j })); let t = t0, w = 0, wait = 0; j.ok = true;
    j.rides.forEach((r, q) => { const c = r.T.calls[r.i], e = r.T.calls[r.j]; let d; if(q === 0) d = acc[c.sp.id]; else { const p = j.rides[q - 1], pc = p.T.calls[p.j]; d = pc.sp === c.sp ? 0 : ((SP[pc.sp.id].links || []).find(x => x[0] === c.sp.id) || [0, Infinity])[1]; }
      r.walk = d; r.ready = t + d; if(!(t + d + 5 <= c.dep)) j.ok = false; wait += Math.max(0, c.dep - t - d); w += d; r.dep = c.dep; r.arr = e.arr; r.from = c.sp; r.to = e.sp; t = e.arr; });
    const z = j.rides[j.rides.length - 1]; j.egress = egr[z.to.id]; w += j.egress; j.dep = t0; j.arr = t + j.egress; j.walkT = w; j.wait = wait; j.fare = j.rides.reduce((a, r) => a + (r.fare = fareOf(r)), 0); j.score = (j.arr - t0) + 180 * (j.rides.length - 1) + 0.6 * w; }

  // 運賃は「岡山で生活」と同じ決まり（降りた時に払う額の見込み）
  function fareOf(r){ const T = r.T; if(T.kind === "tram") return 160; let km = 0; if(T.tl){ const a = T.tl.stops[T.calls[r.i].j], b = T.tl.stops[T.calls[r.j].j]; km = Math.abs(b.arc - a.arc) / 1000; } else if(T.l){ const s = T.l.stops; km = Math.abs(s[T.calls[r.j].j].arc - s[T.calls[r.i].j].arc) / 1000; } else if(T.bt != null){ const s = BusTT._.pathOf(BusTT._.D.trips[T.bt][0]).stops; km = Math.abs(s[T.calls[r.j].j].s - s[T.calls[r.i].j].s) / 1000; }
    return typeof Life !== "undefined" && Life.fareFor ? Life.fareFor(T.kind === "bus" ? "bus" : "jr", km, T.kind === "hs", r.j - r.i) : 0; }

  /* いまの場所・行き先のつなぎ目 */
  // 駅のホームや駅の中の床の上か（岡山駅のホームは駅の床として、ほかの駅はホームとして作ってある）
  const onFloor = (x, z, y) => { if(N().onPlatform(x, z, y)) return true; const v = staFloor(x, z, y); return v !== null && Math.abs(v - y) < 0.9; };
  // 駅前の地下から地上へ（v382）: 階段ごとに、地下の道と、上り口から歩道の網までをつなぐ。上り口からの分は 1 回だけ調べて覚えておく
  let exitS = null; function* chikaSnaps(f){ if(typeof Chika === "undefined" || !Number.isFinite(f.y) || f.y > Chika.FY + 7.2) return null; const R = yield* Chika.routes(f.x, f.z, f.y); if(!R) return null; if(!exitS || exitS.G !== G) exitS = { G, m:new Map() }; const L = [];
    for(const r of R.slice(0, 7)){ const t = r.pts[r.pts.length - 1]; let S = exitS.m.get(r.n); if(!S){ const u = r.pts[r.pts.length - 2], l = hyp(t[0] - u[0], t[2] - u[2]) || 1; let b = null;   // 上り口の先の、立てる所から網へ
        for(let k = 0; k < 8 && !b; k++){ const x = t[0] + (t[0] - u[0]) / l * k * 0.2, z = t[2] + (t[2] - u[2]) / l * k * 0.2, y = deck(x, z, t[1]); if(Number.isFinite(y) && Math.abs(y - t[1]) < 0.6 && step0(x, z, y, x, z) === y) b = [x, y, z]; }
        S = b ? yield* snapSteps(b[0], b[2], b[1], { lim:(x, z) => !Chika.inBox(x, z, 0.3) }) : []; exitS.m.set(r.n, S); } let h = 0; for(let k = 1; k < r.pts.length; k++) h += Math.abs(r.pts[k][1] - r.pts[k - 1][1]); for(const s of S.slice(0, 3)) L.push({ ...s, cost:s.cost + r.len / V_WALK + h * 1.4, pts:r.pts.concat(s.pts || []) }); yield; }
    if(!L.length) return null; L.u = [f.x, f.y, f.z]; return L; }
  // 地下の中から地下の中へは、地上へ出ずに歩く
  function* under(A, B){ if(!A || !B || !A.u || !B.u) return null; const R = yield* Chika.routes(A.u[0], A.u[2], A.u[1], [B.u[0], B.u[2]]); return R && R[0] || null; }
  function* originSnaps(f){ if(f.ext) return [];
    { const L = yield* chikaSnaps(f); if(L) return L; }
    // 駅の中（改札の中・ホーム）: 近くを通る駅の道すじの途中へ。ホームの上では、どんなに離れていても、そのホームの道すじまで歩く
    const near = [], me0 = [f.x, f.y, f.z], onP = onFloor(f.x, f.z, f.y), LP = []; let c0 = 0;
    for(let i = G.base; i < G.E.length; i++){ if(G.E[i].k !== 7) continue; if((++c0 & 31) === 0) yield; if(onP && G.geom[i].pts.some(p => Math.abs(p[1] - f.y) < 0.9 && hyp(p[0] - f.x, p[2] - f.z) < 420 && onFloor(p[0], p[2], p[1]))) LP.push([0, i]); const q = nearOn(G.geom[i], f.x, f.z); if(q && q.d < 45 && Math.abs(q.y - f.y) < 0.9) near.push([q.d, i, q]); } near.sort((a, b) => a[0] - b[0]);
    if(onP && LP.length && !(near.length && near[0][0] < 14 && sight(me0, [near[0][2].x, near[0][2].y, near[0][2].z]))){
      // ホームの床だけをたどって、最初に触れた駅の道すじへ。階段の横の細い所は、細かい升目でもう一度
      const C = new Map(); let n = 0; for(const [, i] of LP){ const g = G.geom[i]; for(let s = 0; s <= g.L; s += 0.5){ const [p] = cutPts(g, s, s); if(Math.abs(p[1] - f.y) > 0.9 || !onFloor(p[0], p[2], p[1])) continue; const k = Math.floor(p[0]) * 100003 + Math.floor(p[2]); if(!C.has(k)) C.set(k, { i, p }); if((++n & 63) === 0) yield; } }
      for(const [st, rot] of [[0.5, 0], [0.25, 0], [0.125, 0]]){ const R = st * 960, fl = new Flood([[...me0, 0]], { max:st < 0.5 ? 90000 : 30000, maxG:640, two:true, st, rot, lim:(x, z) => Math.abs(x - f.x) < R && Math.abs(z - f.z) < R && onFloor(x, z, f.y) }); let id = -1, h = null; yield* fl.steps((x, z, y, g, k) => { for(const [a, b] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]){ const q = C.get(Math.floor(x + a) * 100003 + Math.floor(z + b)); if(q && hyp(q.p[0] - x, q.p[2] - z) < 1.3 && Math.abs(q.p[1] - y) < 0.5 && sight([x, y, z], q.p)){ h = q; id = k; return true; } } return false; });
        if(h){ const pts = yield* tidy(fl.path(id)); pts.push(h.p); const q = nearOn(G.geom[h.i], h.p[0], h.p[2]); return [{ e:h.i, s:q.s, cost:lenOf(pts) / V_WALK, pts }]; } } }
    if(near.length && (staFloor(f.x, f.z, f.y) !== null || near[0][0] < 25 && onFloor(f.x, f.z, f.y))){ const L = [], me = [f.x, f.y, f.z];
      for(const [d, i, q] of near){ if(L.length >= 8 || d > 14 && L.length) break; if(d < 0.3 || sight(me, [q.x, q.y, q.z])) L.push({ e:i, s:q.s, cost:d / V_WALK, pts:[me, [q.x, q.y, q.z]] }); yield; }
      if(L.length) return L; const [, i, q] = near[0], pts = (yield* goalSteps(me, [q.x, q.y, q.z])) || (yield* goalSteps(me, [q.x, q.y, q.z], 40000, 0.25)); if(pts) return [{ e:i, s:q.s, cost:lenOf(pts) / V_WALK, pts }]; }
    const L = yield* snapSteps(f.x, f.z, f.y); return L.length ? L : yield* gapSnaps(f.x, f.z, f.y); }
  // どうしてもつながらない時（柵や塀に囲まれた所）: 一番近い歩道まで。gap = 残りの直線距離
  function* gapSnaps(x, z, y){ const C = [], seen = new Set(), ci = Math.floor(x / GC), cj = Math.floor(z / GC); for(let r = 0; r < 14; r++){ for(let i = -r; i <= r; i++) for(let j = -r; j <= r; j++){ if(Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for(const e of G.grid.get((ci + i) * 100003 + cj + j) || []) if(!G.ban[e] && !seen.has(e) && !island(e)){ seen.add(e); const P = G.E[e].P; let d = 1e9; for(let k = 0; k + 3 < P.length; k += 2) d = Math.min(d, distLine([[P[k], P[k + 1]], [P[k + 2], P[k + 3]]], x, z)); C.push([d, e]); } } if(C.length > 6 && r > 1) break; yield; }
    C.sort((a, b) => a[0] - b[0]); let far = null; for(const [, e] of C.slice(0, 16)){ const g = yield* edgeSteps(e); if(!g.ok) continue; const q = nearOn(g, x, z); if(!q) continue; const o = [{ e, s:q.s, cost:q.d / V_WALK, pts:[[q.x, q.y, q.z]], gap:q.d }]; if(!Number.isFinite(y) || Math.abs(q.y - y) < 2.5) return o; far = far || o; } return far || []; }   // 上や下を通る道より、同じ高さの道を先に
  // 着く所の「点 → 歩道」。同じ場所は一度だけ計算する。時間のかかる所（駅のまわりなど）は、前もって計算した道すじ DATA.dp を確かめて使う
  const DS = new Map(), dpKey = (t) => Math.round(t.x * 10) + "," + Math.round(t.z * 10);
  function* destSnaps(t){ const k = dpKey(t) + "," + (Number.isFinite(t.y) ? Math.round(t.y) : ""), c = DS.get(k), ok = (L) => { const r = L.filter(s => s.v !== undefined || !G.ban[s.e]); if(L.u) r.u = L.u; return r; };   // u = 地下の中の場所の印
     let L = c && c.G === G ? ok(c.L) : []; if(L.length) return L; const pre = DATA.dp && DATA.dp[dpKey(t)]; if(pre){ L = ok(yield* adoptSteps(pre.p)); if(L.length && L.length < pre.p.length && L[0].cost > lenOf(pre.p[0]) / V_WALK + 0.5) L = [];   // いちばん近い道すじが使えない時は、その場で計算し直す
    if(pre.g) for(const s of L) s.gap = pre.g; } if(!L.length) L = yield* destSteps(t); if(L.length){ if(DS.size > 60) DS.clear(); DS.set(k, { G, L }); } return L; }
  function* destSteps(t){ if(t.station && G.gate && G.gate.has(t.station)) return G.gate.get(t.station).map(v => ({ v, cost:0, pts:[G.node.get(v)] })); if(Number.isFinite(t.y) && staFloor(t.x, t.z, t.y) !== null){ const L = yield* originSnaps(t); if(L.length) return L; } const wy = Number.isFinite(t.y) ? t.y : deck(t.x, t.z), L = wetAt(t.x, t.z, wy) ? [] : yield* snapSteps(t.x, t.z, t.y); return L.length ? L : yield* closerSteps(yield* gapSnaps(t.x, t.z), t); }
  // 目的地まで歩いて入れない時（石垣の上・池の中など）: いちばん近い道から、歩けるいちばん近い所まで足す
  function* closerSteps(L, t){ const s = L[0]; if(!s || !(s.gap > 8)) return L; const p = s.pts[0], f = new Flood([[p[0], p[1], p[2], 0]], { st:1, two:true, max:36000, maxG:Math.min(300, s.gap * 3 + 60), cost:(x, z, y) => onRail(x, z, y) ? 60 : 1 }); let b = -1, bd = s.gap;
    yield* f.steps((x, z, y, g, id) => { const d = hyp(x - t.x, z - t.z); if(d < bd - 0.5){ bd = d; b = id; } return d < 1.5; }); if(b < 0 || bd > s.gap - 6) return L; const q = yield* tidy(f.path(b)); if(!q || q.length < 2) return L; return [{ ...s, cost:lenOf(q) / V_WALK, pts:q.slice().reverse(), gap:bd > 6 ? bd : 0 }]; }

  // 行って戻るだけの出っぱり（つなぎ目の点まで行ってから同じ所を戻る）を、手前どうしをつないで切り落とす
  function unspur(p){ let n = 0; for(let k = 1; k < p.pts.length - 1 && n < 30; k++){ const P = p.pts, a = P[k - 1], q = P[k], b = P[k + 1], ax = q[0] - a[0], az = q[2] - a[2], bx = b[0] - q[0], bz = b[2] - q[2], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if(la < 0.05 || lb < 0.05 || (ax * bx + az * bz) / (la * lb) > -0.72) continue;
      for(const s of [16, 11, 8, 5, 3, 1.8, 1, 0.6]){ const c = p.cum, s0 = c[k] - s, s1 = c[k] + s; if(s0 < 0 || s1 > c[c.length - 1]) continue; const u = ptAt(p, s0), v = ptAt(p, s1), d = hyp(u[0] - v[0], u[2] - v[2]); if(d > s * 0.9 || Math.abs(u[1] - v[1]) > 1.2 || !(sight(u, v) && sight(v, u))) continue;
        let i = k; while(i > 0 && c[i] > s0) i--; let j = k; while(j < P.length - 1 && c[j] < s1) j++; p.pts.splice(i + 1, j - i - 1, u, v); p.K.splice(i + 1, j - i - 1, p.K[i + 1], p.K[j]); p.cum = cumOf(p.pts); n++; k = Math.max(0, i - 1); break; } } }
  // 坂や段のある所は、点を足して道の高さを地面に合わせる（矢印が地面に埋まらないように）
  function* groundSteps(p){ const P = p.pts, K = p.K, o = [P[0]], k2 = [K[0]]; let c = 0; for(let k = 1; k < P.length; k++){ const a = P[k - 1], b = P[k], l = hyp(b[0] - a[0], b[2] - a[2]), n = Math.floor(l / 0.8); let y = a[1], last = a; if(n > 1 && staFloor(a[0], a[2], a[1]) === null && staFloor(b[0], b[2], b[1]) === null){ const S = []; for(let q = 1; q < n; q++){ const t = q / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, h = deck(x, z, y); if(Number.isFinite(h) && Math.abs(h - y) < 0.75) y = h; S.push([x, y, z]); if((++c & 127) === 0) yield; }
          for(let q = 0; q < S.length; q++){ const s = S[q], w = hyp(s[0] - last[0], s[2] - last[2]) / Math.max(0.01, hyp(b[0] - last[0], b[2] - last[2])), iy = last[1] + (b[1] - last[1]) * w; if(Math.abs(iy - s[1]) > 0.07){ o.push(s); k2.push(K[k]); last = s; } } }
      o.push(b); k2.push(K[k]); } if(o.length > P.length){ p.pts = o; p.K = k2; p.cum = cumOf(o); } }
  const ptAt = (p, s) => { const c = p.cum; let k = 1; while(k < c.length - 1 && c[k] < s) k++; const a = p.pts[k - 1], b = p.pts[k], t = bound((s - c[k - 1]) / ((c[k] - c[k - 1]) || 1e-6), 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

  /* 歩く区間の形: a・b = { snaps } か SP。戻り { pts, K, L } */
  // v365: 電停・のりばのすぐ近くに居る時は、歩道の網まで出て戻らず、まっすぐ（またはホームの上を回って）歩く。車道と線路は通らない
  function* nearLine(A, B){ if(A.v !== undefined || B.v !== undefined) return null; const st = (q) => q.kind === "tram" || q.kind === "bus"; if(!st(B)){ if(!st(A) || !Number.isFinite(B.x)) return null; const q = yield* nearLine({ at:{ x:B.x, y:B.y, z:B.z } }, A); return q && q.slice().reverse(); } const f = A.at || (Number.isFinite(A.x) ? A : (() => { const q = A.snaps && A.snaps[0] && A.snaps[0].pts[0]; return q ? { x:q[0], y:q[1], z:q[2] } : null; })()); if(!f) return null; const a = [f.x, Number.isFinite(f.y) ? f.y : deck(f.x, f.z), f.z], b = [B.x, B.y, B.z], d = hyp(b[0] - a[0], b[2] - a[2]);
    if(!(d < 45) || !(Math.abs(b[1] - a[1]) < 1.2) || staFloor(a[0], a[2], a[1]) !== null) return null; const ok = (P) => { const T0 = N().trackDist(P[0][0], P[0][2]); if(T0 < 0.9) return false; for(let k = 1; k < P.length; k++){ const u = P[k - 1], v = P[k], n = Math.max(1, Math.ceil(hyp(v[0] - u[0], v[2] - u[2]) / 0.5)); for(let i = 0; i <= n; i++){ const x = u[0] + (v[0] - u[0]) * i / n, z = u[2] + (v[2] - u[2]) * i / n, y = u[1] + (v[1] - u[1]) * i / n; const td = N().trackDist(x, z); if(onRail(x, z, y) || td < (hyp(x - P[0][0], z - P[0][2]) > 1.5 ? 1.3 : Math.min(1.3, T0 - 0.05)) || !(typeof StopTops !== "undefined" && StopTops.at(x, z, y) !== null) && (td < 1.6 && hyp(x - P[0][0], z - P[0][2]) > 2.5 || onRoad({ x, y, z }))) return false;   // 電停のホームの上は、車道や線路のそばでも歩ける
      } } return true; };
    if(d < 0.6) return [a, b]; if(sight(a, b) && ok([a, b])) return [a, b]; if(d > 25) return null; const q = yield* goalSteps(a, b, 2500); return q && lenOf(q) < d * 1.6 + 8 && ok(q) ? q : null; }
  function* legPathSteps(A, B){ if(A.at && !A.snaps) A.snaps = yield* originSnaps(A.at); if(!A.snaps) yield* spSnapSteps(A); if(!B.snaps) yield* spSnapSteps(B); if(A.key) yield* realSnaps(A); if(B.key) yield* realSnaps(B); const SA = A.snaps || (yield* spSnapSteps(A)), SB = B.snaps || (yield* spSnapSteps(B)); if(!SA.length || !SB.length) return null; const nl = yield* nearLine(A, B); let p = nl ? { pts:nl, K:nl.map(() => [2, -1]) } : yield* netPathSteps(SA, SB); if(!p && (yield* fixGates())) p = yield* netPathSteps(SA, SB);
    if(!p){ const re = function*(q){ if(q.v !== undefined || q.ext || q.station || q.at) return; q.links = null; const L = yield* snapSteps(q.x, q.z, q.y, {}); if(L.length) q.snaps = L; else if(!q.key) q.snaps = yield* closerSteps(yield* gapSnaps(q.x, q.z), q); }; for(let n = 0; n < 3 && !p; n++){ yield* re(A); yield* re(B); p = yield* netPathSteps(A.snaps, B.snaps); } }   // つないだ小道が、まわりから切れていた時
    if(!p) return null; p.cum = cumOf(p.pts); unspur(p); yield* groundSteps(p); p.L = p.cum[p.cum.length - 1]; { const cr = new Set(); let t = p.L / V_WALK; for(const k of p.K) if(k[0] === 1 && k[1] >= 0 && !cr.has(k[1])){ cr.add(k[1]); const e = G.E[k[1]]; t += e && e.g >= 0 && e.g != null ? 16 : 3; } for(let k = 1; k < p.pts.length; k++) if(p.K[k][0] === 7) t += Math.abs(p.pts[k][1] - p.pts[k - 1][1]) * 1.4; p.t = t; } return p; }   // 時間は、道のりと信号待ちだけで見る（避けたい道の重みは入れない）
  /* 歩道の無い道・細い道の網は道の真ん中の線なので、歩道があれば歩道へ、無ければ道の端（ふつうは右側）へ寄せる。
     2m ごとに 左・真ん中・右 の立てる点を出し、続けて歩けて、車の通る所を何度も横切らない並びを選ぶ */
  function* sideSteps(p){ if(!p || !p.pts || p.pts.length < 2 || p.L < 14) return p; const SF = Car.pedestrianSurface, S = [], ST2 = 2; let n = 0;
    for(let i = 1; i < p.pts.length; i++){ const a = p.pts[i - 1], b = p.pts[i], l = p.cum[i] - p.cum[i - 1], k = p.K[i], m = Math.max(1, Math.round(l / ST2)); if(i === 1) S.push({ p:a, s:0, K:p.K[0], q:[a] });
      for(let j = 1; j <= m; j++){ const f = j / m, x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f; S.push({ p:[x, a[1] + (b[1] - a[1]) * f, z], s:p.cum[i - 1] + l * f, K:k, v:j === m }); } }
    const N1 = S.length; for(let i = 0; i < N1; i++){ const c = S[i]; if((i & 7) === 0) yield; c.c = [[c.p, 0, 0]]; if(c.s < 4 || c.s > p.L - 6 || !(c.K[0] === 5 || c.K[0] === 0 || c.K[0] === 6) || special(c.p[0], c.p[2]) || SF(c.p[0], c.p[2]) !== 1) continue;
      let i0 = i, i1 = i; while(i0 > 0 && c.s - S[i0].s < 5) i0--; while(i1 < N1 - 1 && S[i1].s - c.s < 5) i1++; let ux = S[i1].p[0] - S[i0].p[0], uz = S[i1].p[2] - S[i0].p[2]; const l = Math.hypot(ux, uz); if(l < 5) continue; ux /= l; uz /= l; const y = c.p[1];
      for(const sd of [1, -1]){ const nx = -uz * sd, nz = ux * sd; let e = 0.25; for(; e < 9; e += 0.25) if(SF(c.p[0] + nx * e, c.p[2] + nz * e) !== 1) break; if(e >= 9) continue;
        for(const [o, w] of [[e + 0.75, -1.2], [e + 0.45, -0.6], [e - 0.2, 0], [e - 0.6, 0.4], [e - 1.2, 1.2]]){ if(o < 0.5) break; const x = c.p[0] + nx * o, z = c.p[2] + nz * o, h = deck(x, z, y); if(!Number.isFinite(h) || Math.abs(h - y) > 0.5 || !usable(x, z, h) || o > e && SF(x, z) !== 2 || clear8(x, z, h, 0.36) < 8 || N().trackDist(x, z) < 1.7) continue; c.c.push([[x, h, z], sd, w + (sd < 0 ? 0.25 : 0), o]); break; } } }
    // 並びを選ぶ（真ん中は 1 点につき 3、左右の入れ替えは横切る幅の分）
    let B = S[0].c.map(() => 0); const V = [S[0].c.map(() => -1)]; for(let i = 1; i < N1; i++){ if((i & 7) === 0) yield; const A = S[i - 1], c = S[i], nb = [], nv = []; const force = c.c.length < 2; for(let j = 0; j < c.c.length; j++){ const [q, sd, w, o] = c.c[j]; let b = 1e9, bi = 0; for(let k = 0; k < A.c.length; k++){ const a = A.c[k], d = hyp(q[0] - a[0][0], q[2] - a[0][2]); let t = B[k] + Math.max(0, d - (c.s - A.s)) * 1.4 + (a[1] && sd && a[1] !== sd ? 10 : a[1] !== sd ? 2.5 : 0); if(t >= b) continue; if((sd || a[1]) && !sight(a[0], q)) t += 60; if(t < b){ b = t; bi = k; } } nb.push(b + (sd ? w : force ? 0 : 3)); nv.push(bi); } B = nb; V.push(nv); }
    let j = B.indexOf(Math.min(...B)); const R = new Array(N1); for(let i = N1 - 1; i >= 0; i--){ R[i] = j; j = V[i][j]; }
    // 真ん中と端・右と左が入れ替わる所は、直角に曲がらずななめに寄る（前後 5m までの点をとばす。見通せる時だけ）
    const cut = new Uint8Array(N1), P1 = (i) => S[i].c[R[i]][0]; for(let i = 1; i < N1; i++){ if((i & 7) === 0) yield; const J = hyp(P1(i)[0] - P1(i - 1)[0], P1(i)[2] - P1(i - 1)[2]) - (S[i].s - S[i - 1].s); if(J < 0.35 || S[i].c.length < 2 && S[i - 1].c.length < 2) continue; for(const w of [5, 3.4, 2.2]){ let a = i - 1, b = i; while(a > 1 && S[i].s - S[a].s < w && !cut[a - 1] && S[a - 1].K[0] === S[i].K[0]) a--; while(b < N1 - 2 && S[b].s - S[i - 1].s < w && S[b + 1].K[0] === S[i].K[0]) b++; if(b - a < 2 || cut[a]) continue; const l0 = S[b].s - S[a].s, d = hyp(P1(b)[0] - P1(a)[0], P1(b)[2] - P1(a)[2]); if(d < l0 * 0.8 || !sight(P1(a), P1(b))) continue; for(let k = a + 1; k < b; k++) cut[k] = 1; i = b; break; } }
    // 点を間引く（まっすぐ続く所）。もとの線の折れ点は残す
    const pts = [], K = [], m0 = [], m1 = []; for(let i = 0; i < N1; i++){ if(cut[i]) continue; const q = S[i].c[R[i]][0]; if(i && i < N1 - 1 && pts.length && !cut[i + 1]){ const a = pts[pts.length - 1], b = S[i + 1].c[R[i + 1]][0], l = hyp(b[0] - a[0], b[2] - a[2]) || 1, dv = Math.abs((q[0] - a[0]) * (b[2] - a[2]) - (q[2] - a[2]) * (b[0] - a[0])) / l, f = hyp(q[0] - a[0], q[2] - a[2]) / l; if(dv < 0.04 && Math.abs(a[1] + (b[1] - a[1]) * f - q[1]) < 0.05 && S[i].K[0] === S[i + 1].K[0] && S[i].K[1] === S[i + 1].K[1] && l < 14) continue; } pts.push(q); K.push(S[i].K); m0.push(S[i].s); }
    // 角の内側で行って戻る所・尖った折り返しを、近道でつなぐ
    for(let k = 1, g = 0; k < pts.length - 1 && g < 400; k++){ if((k & 15) === 0) yield; let L = 0, cutTo = -1; for(let q = k; q < pts.length - 1 && L < 14; q++){ L += hyp(pts[q][0] - pts[q - 1][0], pts[q][2] - pts[q - 1][2]); if(K[q][0] === 1 || K[q][0] === 7 || K[q][0] === 2 || K[q + 1][0] === 1 && q > k) break; const l1 = L + hyp(pts[q + 1][0] - pts[q][0], pts[q + 1][2] - pts[q][2]), d = hyp(pts[q + 1][0] - pts[k - 1][0], pts[q + 1][2] - pts[k - 1][2]); if(l1 - d > Math.max(0.5, l1 * 0.3) && l1 < 22 && sight(pts[k - 1], pts[q + 1])) cutTo = q + 1; }
      if(cutTo > 0){ const n = cutTo - k; pts.splice(k, n); K.splice(k, n); m0.splice(k, n); g++; k = Math.max(0, k - 3); } }
    const cum = cumOf(pts), o = { ...p, pts, K, cum, L:cum[cum.length - 1], base:p, m0 }; if(o.L > p.L * 1.12 + 25) return p; return o; }
  function* walkSteps(A, B){ return yield* sideSteps(yield* legPathSteps(A, B)); }
  // 曲がり角は、端へ寄せる前の線で数える（寄せた分のふくらみを曲がり角と言わない）
  function manOf(p){ if(!p.base) return maneuvers(p); const M = maneuvers(p.base), f = (s) => { let i = 1; while(i < p.m0.length - 1 && p.m0[i] < s) i++; const a = p.m0[i - 1], b = p.m0[i]; return p.cum[i - 1] + (p.cum[i] - p.cum[i - 1]) * bound((s - a) / ((b - a) || 1), 0, 1); }; for(const m of M){ const e = m.len ? f(m.s + m.len) : 0; m.s = f(m.s); if(m.len) m.len = Math.max(1, e - m.s); } return M; }
//__UI__

  /* ================= 計算の順番待ち（1 コマに少しずつ） ================= */
  const Q = []; let curQ = null, frameMs = 33, skip = false;
  // g = function* の途中経過、cb(結果)。急ぎ（ur）は前に入れる
  function run(name, g, cb, ur){ for(let i = Q.length - 1; i >= 0; i--) if(Q[i].name === name) Q.splice(i, 1); if(curQ && curQ.name === name) curQ = null; const q = { name, g, cb, ur:!!ur }; if(ur) Q.unshift(q); else Q.push(q); }
  const cancel = (name) => { for(let i = Q.length - 1; i >= 0; i--) if(Q[i].name === name) Q.splice(i, 1); if(curQ && curQ.name === name) curQ = null; };
  function pump(){ if(!curQ || Q.length && Q[0].ur && !curQ.ur){ if(!Q.length && !curQ) return; if(curQ) Q.splice(1, 0, curQ); curQ = Q.shift(); if(!curQ) return; }
    // 急ぎの計算は 1 コマの 1/3 まで（遅い PC で待たせすぎない）、下ごしらえは 1/20 まで（v399: 1/12 から。始まってすぐの重い時間に重なっていた）
    const ms = curQ.ur ? (ui && ui.open || curQ.name === "go" || Q.some(q => q.name === "go") ? bound(frameMs * 0.6, 12, 120) : bound(frameMs * 0.33, 8, 36)) : bound(frameMs * 0.05, 1.5, 4), t = performance.now(); if(!curQ.ur && frameMs > 38 && (skip = !skip)) return;   // v405: 重い間、下ごしらえは 2 コマに 1 回
    while(performance.now() - t < ms){ let r; try { r = curQ.g.next(); } catch(e){ console.warn("walknav " + curQ.name, e); r = { done:true, value:{ err:"計算できませんでした。" } }; }
      if(r.done){ const q = curQ; curQ = null; try { q.cb && q.cb(r.value); } catch(e){ console.warn("walknav cb", e); } return; } if(r.value === true) return; } }   // true = 読み込み待ち

  /* ================= 行き先を探す ================= */
  let POI = null, poiP = null, IDX = null; const CATS = [["駅・電停", "sta"], ["バス停", "bus"], ["コンビニ", 9], ["スーパー", 8], ["観光", 11], ["公園", 12], ["病院", 2], ["ホテル", 10], ["寺社", 13]];
  const nk = (s) => String(s).normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[\s・･\-－ー（）()]/g, "");
  function loadPOI(){ return poiP || (poiP = getJSON("data/poi.json").then(j => { POI = j; IDX = null; ui && ui.refresh(); }).catch(() => { poiP = null; })); }
  function index(){ if(IDX && (IDX.sp || !N().JW.ready)) return IDX; const L = []; if(POI) for(const [n, c, x, z] of POI.p) if(!(c === 0 && n === "岡山駅")) L.push({ n, c, x, z, lab:POI.cats[c] || "" });
    const e = N().Station.eastEntrance(); L.push({ n:"岡山駅", c:0, x:e.x, z:e.z, y:e.y, station:"岡山", lab:"駅（東口の改札の外）" });
    const seen = new Set(), add = (nm, kind, x, z, o) => { const k = kind + nm; if(seen.has(k)) return; seen.add(k); L.push(Object.assign({ n:nm, x, z, c:kind === "bus" ? "bus" : "sta", lab:kind === "bus" ? "バス停" : kind === "tram" ? "電停" : "駅" }, o || {})); };
    for(const l of N().services){ if(l.copy || l.jw || l.kind === "jr") continue; for(const s of l.stops) if(s.entry) add(s.name, l.kind, s.entry.x, s.entry.z, { y:l.kind === "tram" ? s.entry.y : undefined }); }
    if(busTT()) for(const s of busTT().stops) if(!s.stand && Car.inG(s.x, s.z)) add(s.name, "bus", s.x, s.z);
    for(const p of L) if(p.c === 0){ const m = /^(.*)駅$/.exec(p.n); if(m && p.n !== "岡山駅" && N().JW.spots.some(s => s.name === m[1])) p.station = m[1]; }
    for(const s of N().JW.spots) if(s.entry && !Car.inG(s.entry.x, s.entry.z)) add(s.name + "駅", "jr", s.entry.x, s.entry.z, { ext:s.name, lab:N().isHS(s.ln) ? "駅（新幹線）" : "駅（JR）" });
    // 駅ビルの中の店は、屋根の上ではなく、2階の通路か1階の床にする
    for(const q of L){ if(q.y !== undefined || q.ext || hyp(q.x + 130, q.z + 20) > 260 || !special(q.x, q.z)) continue; const d = deck(q.x, q.z); if(!(d > 4.5)) continue; for(const h of [9.6, 3.4]){ const y = deck(q.x, q.z, h); if(Number.isFinite(y) && Math.abs(y - h) < 1){ q.y = y; break; } } }
    if(typeof Chika !== "undefined") for(const q of Chika.PLACES) L.push({ ...q, r:q.yo.split(" ").map(w => rom(w)).join(" ") });
    for(const q of L) q.k = nk(q.n); IDX = L; L.sp = N().JW.ready; return L; }
  const mePos = () => { const W = N().W; try { const h = host && host.at && host.at(); if(h) return { x:h.x, y:h.y != null && h.y === h.y ? h.y : W.y, z:h.z }; } catch(e){} if(W.car){ const p = N().toWorld(W.car, W.lx, 0, W.lz); return { x:p.x, y:W.y, z:p.z }; } if(W.drive && typeof Car !== "undefined") return { x:Car.C.x, y:Car.C.h, z:Car.C.z }; return { x:W.x, y:W.y, z:W.z }; };
  const withD = (q, m) => Object.assign({}, q, { d:hyp(q.x - m.x, q.z - m.z) });
  // ひらがな・ローマ字での検索: どちらもローマ字にそろえて比べる（のばす音と小さい「っ」は無くてもよい）
  const KR = new Map([..."あaいiうuえeおoかkaきkiくkuけkeこkoさsaしshiすsuせseそsoたtaちchiつtsuてteとtoなnaにniぬnuねneのnoはhaひhiふfuへheほhoまmaみmiむmuめmeもmoやyaゆyuよyoらraりriるruれreろroわwaをoんnがgaぎgiぐguげgeごgoざzaじjiずzuぜzeぞzoだdaぢjiづzuでdeどdoばbaびbiぶbuべbeぼboぱpaぴpiぷpuぺpeぽpoゔvu".matchAll(/([ぁ-ゔ])([a-z]+)/g)].map(q => [q[1], q[2]])), SM = { ゃ:"a", ゅ:"u", ょ:"o", ぁ:"a", ぃ:"i", ぅ:"u", ぇ:"e", ぉ:"o", ゎ:"a" };
  function rom(t){ let o = ""; for(const c of t){ if(c === "っ") continue; if(SM[c]){ const y = /[ゃゅょ]/.test(c); o = /(sh|ch|j)i$/.test(o) ? o.slice(0, -1) + SM[c] : y && /i$/.test(o) ? o.slice(0, -1) + "y" + SM[c] : o.slice(0, -1) + SM[c]; continue; } o += KR.get(c) || c; }
    return o.normalize("NFKD").replace(/[^a-z0-9 ]/g, "").replace(/tch/g, "ch").replace(/ou|oo/g, "o").replace(/uu/g, "u").replace(/([a-z])\1/g, "$1").replace(/tu/g, "tsu").replace(/si/g, "shi").replace(/ti/g, "chi").replace(/(^|[^sc])hu/g, "$1fu").replace(/zi/g, "ji").replace(/sy/g, "sh").replace(/ty/g, "ch").replace(/zy|jy/g, "j").replace(/m(?=[bp])/g, "n"); }
  // 名前の読み（data/walknav.json の yo = 駅・電停・バス停、yw = 名前に入っている語）
  function readOf(q){ if(q.r !== undefined || !DATA || !DATA.yo) return q.r || ""; const n = q.n.replace(/駅$/, ""), a = []; const y = DATA.yo[n] || DATA.yo[q.n]; if(y) a.push(rom(y)); let t = q.n, h = 0; for(const [w, v] of DATA.yw || []) if(t.includes(w)){ t = t.split(w).join(rom(v)); h = 1; } if(h || /[ぁ-ゖァ-ヶ]/.test(t)) a.push(rom(nk(t))); return q.r = a.join(" "); }
  const CATW = [["sta", ["えき", "駅", "電停", "でんてい", "駅電停", "station"]], ["bus", ["ばすてい", "ばす停", "ばす", "busstop"]], [9, ["こんびに", "convenience", "konbini"]], [8, ["すーぱー", "すぱ", "supermarket"]], [11, ["観光", "かんこう", "観光地"]], [12, ["公園", "こうえん", "park"]], [2, ["病院", "びょういん", "hospital"]], [10, ["ほてる", "hotel"]], [13, ["神社", "じんじゃ", "お寺", "寺", "おてら", "寺社"]]].flatMap(([c, L]) => L.map(w => [nk(w), c]));
  // ふだんの呼び方（略した名前）を、地図の名前に直して探す
  const ALIAS = [["朝日高校", "岡山朝日高等学校"], ["岡大", "岡山大学"], ["ろうさい", "労災"], ["ふぁみま", "ファミリーマート"], ["famima", "ファミリーマート"], ["familymart", "ファミリーマート"], ["せぶんいれぶん", "セブン-イレブン"], ["okayamacastle", "岡山城"], ["castle", "岡山城"], ["お城", "岡山城"], ["おしろ", "岡山城"], ["高校", "高等学校"], ["商大", "商科大学"], ["県大", "県立大学"], ["済生会", "岡山済生会"], ["市民病院", "市立市民病院"], ["駅西口", "岡山駅西口"], ["西口", "岡山駅西口"], ["東口", "岡山駅"]].map(q => [nk(q[0]), q[1]]);
  function search(t){ const L = search1(t); if(L.length > 2) return L; const k0 = nk(t || ""); for(const [a, b] of ALIAS){ if(!k0.includes(a) || k0.includes(nk(b))) continue; const R = search1(k0.replace(a, nk(b))); if(R.length) return R.concat(L.filter(q => !R.some(o => o.n === q.n && hyp(o.x - q.x, o.z - q.z) < 30))); } if(L.length) return L; const w = String(t || "").trim().split(/[\s　、,]+/).filter(Boolean); if(w.length > 1){ const A = w.map(q => new Set(search1(q).map(r => r.n + r.x))), R = search1(w[0]).filter(r => A.every(a => a.has(r.n + r.x))); if(R.length) return R; }
    const k = nk(t || ""), k2 = k.replace(/^jr(?=.)/, "").replace(/^(岡山市?(北区|中区|東区|南区)?の?|おかやまし?|okayama)/, "").replace(/(.)(駅|ばす停|電停|station)$/, "$1"); const k3 = k.replace(/^jr(?=.)/, ""), R3 = k3 !== k ? search1(k3) : []; return R3.length ? R3 : k2 && k2 !== k ? search1(k2) : []; }
  function search1(t){ const k = nk(t || ""), m = mePos(), out = []; if(!k) return out; const seen = new Set(); const kr = k.length > 1 && /^[ぁ-ゖa-z]+$/.test(k) && rom(k).length > 1 ? rom(k) : "", cw = CATW.find(q => q[0] === k);
    const put = (q, sc) => { const id = q.n + "|" + Math.round(q.x / 30) + "|" + Math.round(q.z / 30) + (q.c === "bus" ? "b" : ""); if(seen.has(id)) return; seen.add(id); const r = withD(q, m); r.sc = sc + Math.min(1, r.d / 20000) * 0.6; out.push(r); };
    for(const q of extraPlaces()) if(nk(q.n).includes(k)) put(q, -2);
    if(cw) category(cw[1]).slice(0, 12).forEach((q, n) => put(q, -1.8 + n * 0.02));
    for(const q of index()){ let i = q.k.indexOf(k); if(i < 0){ if(!kr) continue; const y = readOf(q), j = y.indexOf(kr); if(j < 0) continue; i = j === 0 || y[j - 1] === " " ? 0 : 1; if(i === 0 && y.split(" ").includes(kr)){ put(q, -1 + (q.c === 0 ? -0.5 : q.c === "sta" ? -0.35 : q.c === "bus" ? 0.35 : 0) + q.n.length * 0.01); continue; } } put(q, (q.k === k || q.k === k + "駅" || q.k === k + "えき" ? -1 : i === 0 ? 0 : 1) + (q.c === 0 ? -0.5 : q.c === "sta" ? -0.35 : q.c === "bus" ? 0.35 : q.c === 14 ? 0.5 : 0) + q.n.length * 0.01); }
    try { if(typeof Nav !== "undefined" && Nav.search) for(const q of Nav.search(t).slice(0, 20)){ const o = q.n === "岡山駅" ? index().find(a => a.station === "岡山") : index().find(a => a.n === q.n && hyp(a.x - q.x, a.z - q.z) < 5) || { n:q.n, x:q.x, z:q.z, c:q.c, lab:q.label || (POI && POI.cats[q.c]) || "" }; put(o, 0.6 + (q.sc || 0) * 0.3); } } catch(e){}   // よみがなでの検索は車のナビと同じ
    out.sort((a, b) => a.sc - b.sc || a.d - b.d); const U = []; for(const q of out){ if(q.c === 1){ const b = q.n.replace(/(バス停|電停)$/, ""); if(b !== q.n && out.some(o => o !== q && o.c !== 1 && o.n === b && hyp(o.x - q.x, o.z - q.z) < 300)) continue; } if(U.some(o => o.n === q.n && (o.c === "bus") === (q.c === "bus") && hyp(o.x - q.x, o.z - q.z) < 220)) continue; U.push(q); if(U.length >= 40) break; } return U; }
  function category(c){ const m = mePos(); return index().filter(q => c === "sta" ? q.c === 0 || q.c === "sta" && !q.ext : c === "bus" ? q.c === "bus" : q.c === c).map(q => withD(q, m)).sort((a, b) => a.d - b.d).slice(0, 30); }
  function nameAt(x, z){ let b = null, bd = 45; for(const q of index()){ if(q.c === 14 || q.ext) continue; const d = hyp(q.x - x, q.z - z); if(d < bd){ bd = d; b = q; } } if(b) return b; const L = Loc.at ? Loc.at(x, z) : null; return { n:L && L.town ? L.town + (L.road ? "（" + L.road + "沿い）" : "付近") : L && L.road ? L.road + "沿い" : "地図で選んだ場所", x, z, lab:"地図で選んだ場所" }; }
  // 生活モードが足す行き先（家・勤め先・店）。life.js が WalkNav.host に入れる
  let host = null; const extraPlaces = () => { try { return host && host.places ? host.places() : []; } catch(e){ return []; } };
  const shopInfo = (q) => { try { return host && host.info ? host.info(q) : null; } catch(e){ return null; } };
  // 最近の行き先は車のナビと同じ記録（navRecent）、お気に入りは wnFav
  const slim = (q) => ({ name:q.n, x:+q.x.toFixed(1), z:+q.z.toFixed(1), ...(q.station ? { station:q.station } : {}), ...(q.ext ? { ext:q.ext } : {}), ...(q.y != null && q.y === q.y ? { y:+q.y.toFixed(1) } : {}) });
  const fat = (r) => ({ n:r.name, x:r.x, z:r.z, y:r.y, station:r.station, ext:r.ext, lab:"" });
  const recents = () => (Prefs.getM("navRecent", []) || []).filter(r => r && r.name && !r.ext && r.name !== "止めた車").slice(0, 5).concat(Prefs.getM("wnExt", []) || []).filter(r => r && r.name && Number.isFinite(r.x)).map(fat);
  function addRecent(q){ if(q.nr) return; if(q.ext){ Prefs.setM("wnExt", [slim(q), ...(Prefs.getM("wnExt", []) || []).filter(r => r && r.name !== q.n)].slice(0, 3)); return; }   // 地図の外の駅は、車のナビと分けて覚える
    const L = (Prefs.getM("navRecent", []) || []).filter(r => r && !(r.name === q.n && hyp(r.x - q.x, r.z - q.z) < 60)); L.unshift(slim(q)); Prefs.setM("navRecent", L.slice(0, 6)); }
  const favs = () => (Prefs.getM("wnFav", []) || []).map(fat), isFav = (q) => favs().some(r => r.n === q.n && hyp(r.x - q.x, r.z - q.z) < 30);
  function toggleFav(q){ const L = Prefs.getM("wnFav", []) || []; const i = L.findIndex(r => r.name === q.n && hyp(r.x - q.x, r.z - q.z) < 30); if(i >= 0) L.splice(i, 1); else L.unshift(slim(q)); Prefs.setM("wnFav", L.slice(0, 20)); }

  const OPT = Object.assign({ arrow:true, voice:true, headUp:true }, Prefs0());
  function Prefs0(){ try { return (JSON.parse(localStorage.getItem("okaden.v1") || "{}").misc || {}).wnOpt || {}; } catch(e){ return {}; } }
  const setOpt = (k, v) => { OPT[k] = v; Prefs.setM("wnOpt", { ...OPT }); };

  /* ================= 歩く区間の曲がり角と案内の言葉 ================= */
  const at = (p, s) => { const c = p.cum, P = p.pts; let lo = 0, hi = P.length - 1; s = bound(s, 0, p.L); while(hi - lo > 1){ const m = (lo + hi) >> 1; if(c[m] <= s) lo = m; else hi = m; } const t = bound((s - c[lo]) / ((c[hi] - c[lo]) || 1e-6), 0, 1); return [P[lo][0] + (P[hi][0] - P[lo][0]) * t, P[lo][1] + (P[hi][1] - P[lo][1]) * t, P[lo][2] + (P[hi][2] - P[lo][2]) * t, hi]; };
  const angd = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // 前へ進む向き (dx, dz) から次の向きへ。+ = 左（画面の前 = (sin, cos)、右 = (−cos, sin) と同じ決まり）
  function maneuvers(p){ const M = [], L = p.L; if(L < 6) return M; const D = 11; const yaw = (s0, s1) => { const a = at(p, s0), b = at(p, s1); return Math.atan2(b[0] - a[0], b[2] - a[2]); };
    let peak = null; for(let s = 4; s < L - 3; s += 1.5){ const a = angd(yaw(Math.min(s, L - 1) + 0.8, Math.min(L, s + D)) - yaw(Math.max(0, s - D), s - 0.8)); if(Math.abs(a) > 0.7){ if(!peak) peak = { s, a }; else if(Math.sign(a) !== Math.sign(peak.a)){ M.push(peak); peak = { s, a }; } else if(Math.abs(a) > Math.abs(peak.a)) peak = { s, a }; else if(s - peak.s > 16){ M.push(peak); peak = { s, a }; } } else if(peak && s - peak.s > 4){ M.push(peak); peak = null; } }
    if(peak) M.push(peak);
    // 歩道の小さなふくらみ（右へ寄ってすぐ左へ戻る）は曲がり角に数えない
    for(let k = 0; k < M.length - 1; k++){ const a = M[k], b = M[k + 1]; if(b.s - a.s < 20 && Math.sign(a.a) !== Math.sign(b.a)){ const net = angd(yaw(Math.min(L - 1, b.s + 2), Math.min(L, b.s + 14)) - yaw(Math.max(0, a.s - 14), Math.max(0.5, a.s - 2))); if(Math.abs(net) < 0.5){ M.splice(k, 2); k = Math.max(-1, k - 2); } } }
    const T = M.map(q => ({ s:q.s, a:q.a, type:Math.abs(q.a) > 2.4 ? "uturn" : (Math.abs(q.a) < 1.0 ? "slight" : "") + (q.a > 0 ? "L" : "R") }));
    // 横断歩道・階段
    let k0 = -1; for(let i = 1; i <= p.pts.length; i++){ const cr = i < p.pts.length && p.K[i][0] === 1; if(cr && k0 < 0) k0 = i; if(!cr && k0 >= 0){ const s0 = p.cum[k0 - 1], s1 = p.cum[i - 1]; if(s1 - s0 > 3) T.push({ s:s0, len:s1 - s0, type:"cross" }); k0 = -1; } }
    let r0 = 0; for(let s = 2; s <= L; s += 2){ const y0 = at(p, s - 2)[1], y1 = at(p, s)[1], up = (y1 - y0) / 2 > 0.28 ? 1 : (y0 - y1) / 2 > 0.28 ? -1 : 0; if(up && !r0){ r0 = { s:s - 2, y:y0, up }; } else if(r0 && up !== r0.up){ if(Math.abs(y0 - r0.y) > 1.4) T.push({ s:r0.s, type:r0.up > 0 ? "up" : "down", len:s - 2 - r0.s }); r0 = up ? { s:s - 2, y:y0, up } : 0; } }
    if(r0 && Math.abs(at(p, L)[1] - r0.y) > 1.4) T.push({ s:r0.s, type:r0.up > 0 ? "up" : "down", len:L - r0.s });
    T.sort((a, b) => a.s - b.s); const out = []; for(const m of T){ const l = out[out.length - 1]; if(l && /L|R/.test(m.type) && /L|R/.test(l.type) && m.s - l.s < (m.type.slice(-1) === l.type.slice(-1) ? 13 : 5)){ if(l.type.startsWith("slight") && !m.type.startsWith("slight")) l.type = m.type; continue; } if((m.type === "up" || m.type === "down") && l && l.type === m.type && m.s - l.s < 14){ l.len = m.s + m.len - l.s; continue; } out.push(m); }
    let used = ""; for(const m of out){ if(!/L|R/.test(m.type)) continue; const q = at(p, m.s); let b = null, bd = 32; for(const o of index()){ if(o.c === 14 || o.ext || o.c === 0 || o.c === "bus" || o.n === used) continue; const d = hyp(o.x - q[0], o.z - q[2]); if(d < bd && o.n.length <= 16){ bd = d; b = o; } } if(b){ m.at = b.n; used = b.n; } }
    return out; }
  const TW = { L:"左へ曲がる", R:"右へ曲がる", slightL:"ななめ左へ", slightR:"ななめ右へ", uturn:"来た方へ戻る", cross:"横断歩道を渡る", up:"階段を上がる", down:"階段を下りる" };
  const KN = { tram:"路面電車", bus:"バス", jr:"電車", hs:"新幹線" }, KS = { tram:"電停", bus:"バス停", jr:"駅", hs:"駅" }, KC = { tram:"#d5482a", bus:"#2f8f57", jr:"#2d6fb8", hs:"#4a4fa8", walk:"#0b9c94" };
  const spName = (s) => s.kind === "bus" ? "「" + s.name + "」バス停" + (s.stand ? " " + s.stand + "番のりば" : "") : s.kind === "tram" ? "「" + s.name + "」電停" : s.name + "駅" + (s.stand ? " " + s.stand + "番のりば" : "");
  const mins = (s) => Math.max(1, Math.round(s / 60)), dur = (s) => { const m = mins(s); return m < 100 ? m + "分" : Math.floor(m / 60) + "時間" + (m % 60 ? m % 60 + "分" : ""); };

  /* ================= 案内（歩く → 待つ → 乗る → 降りる → …） ================= */
  let G1 = null;   // 案内中: { dest, j, legs, i, path状態, … }
  const say = (t) => { if(OPT.voice){ try { N().announce(t); } catch(e){} } };
  const note = (t, sec) => { if(host && host.toast) host.toast(t, (sec || 4) * 1000); else N().toast(t); if(G1) G1.msg = { t, until:performance.now() + (sec || 5) * 1000 }; };
  // のりばまで歩く区間の行き先（岡山駅のホームは、乗る列車の番線を出す）
  const toSP = (r) => { const st = rideStand(r); return st && st !== r.from.stand ? Object.assign(Object.create(r.from), { stand:st }) : r.from; };
  function startJ(j, plan, quiet){ const legs = []; let prev = { snaps:plan.from.snaps, me:true, n:"いまの場所" };
    if(j.walk) legs.push({ kind:"walk", from:prev, to:{ snaps:plan.to.snaps, dest:true, n:plan.to.name }, t:j.walkT });
    else { j.rides.forEach((r, q) => { if(q === 0 ? !r.from.me : j.rides[q - 1].to !== r.from) legs.push({ kind:"walk", from:prev, to:toSP(r), t:r.walk }); legs.push({ kind:"ride", r:{ ...r } }); prev = r.to; }); if(!plan.to.ext) legs.push({ kind:"walk", from:prev, to:{ snaps:plan.to.snaps, dest:true, n:plan.to.name }, t:j.egress }); }
    G1 = { dest:plan.dest, to:plan.to, j, legs, i:0, prog:0, off:0, offT:0, t0:now(), said:new Set(), pref:j.walk ? "walk" : [...new Set(j.rides.map(r => r.T.kind))].join("+"), replanT:0, arr:j.arr, liveT:0, mode:plan.mode || "all", fails:0, last:now() };
    { const l = legs[0]; if(l.kind === "ride" && l.r.from.me && N().W.car) boarded(l); }
    pathNext(); lastHud = ""; Arrows.dirty(); if(!quiet){ sdL = null; addRecent(plan.dest); const f = legs.find(l => l.kind === "ride"); say(plan.dest.n + "まで案内します。" + (!f ? "" : f.r.from.me ? "このまま乗って、" + f.r.to.name + "で降ります。" : "まず、" + spName(toSP(f.r)).replace(/[「」]/g, "") + "まで歩きます。")); } if(ui) ui.sync(); }
  function stop(msg){ cancel("go"); if(!G1) return; G1 = null; cancel("path"); cancel("replan"); cancel("live"); Arrows.hide(); if(msg) note(msg); if(ui) ui.sync(); }
  // 歩く区間の形を、いまの区間から順に計算する
  function pathNext(){ const g = G1; if(!g) return; const l = g.legs.find((q, k) => k >= g.i && q.kind === "walk" && !q.path && !q.fail) || g.legs.find(q => q.kind === "ride" && !q.line); if(!l) return;
    if(l.kind === "ride"){ l.line = rideLine(l.r); pathNext(); return; }
    run("path", walkSteps(l.from, l.to), (p) => { if(G1 !== g) return; if(p && p.pts){ l.path = p; l.man = manOf(p); } else l.fail = true; estimate(); Arrows.dirty(); if(ui) ui.sync(); pathNext(); }, g.legs.indexOf(l) === g.i); }
  // 乗る区間の線（地図用）
  function rideLine(r){ const T = r.T, o = []; const a = T.calls[r.i], b = T.calls[r.j]; let P = null, s0 = 0, s1 = 0; if(T.tl){ P = T.tl.P.path; s0 = T.tl.stops[a.j].arc; s1 = T.tl.stops[b.j].arc; } else if(T.l){ P = T.l.path; s0 = T.l.stops[a.j].arc; s1 = T.l.stops[b.j].arc; } else if(T.bt != null && busTT()){ try { const q = busTT().path(T.bt, a.j, b.j); if(q && q.length > 1) return q.map(v => [v[0], v[1]]); } catch(e){} }
    if(P){ const n = Math.max(2, Math.min(260, Math.ceil(Math.abs(s1 - s0) / 25))), v = new THREE.Vector3(); for(let k = 0; k <= n; k++){ pathPt(P, s0 + (s1 - s0) * k / n, v); o.push([v.x, v.z]); } return o; }
    for(let k = r.i; k <= r.j; k++) if(T.calls[k].sp) o.push([T.calls[k].sp.x, T.calls[k].sp.z]); return o; }

  const destAt = (T, i) => T.dests && T.dests[Math.max(0, i)] && T.dests[Math.max(0, i)].dest || T.dest, lineAt = (T, i) => T.calls[Math.max(0, i)] && T.calls[Math.max(0, i)].line || T.line, standAt0 = (T, i) => T.calls[Math.max(0, i)] && T.calls[Math.max(0, i)].stand || "";
  const rideDest = (r) => destAt(r.T, r.i), rideLn = (r) => lineAt(r.T, r.i), rideStand = (r) => standAt0(r.T, r.i) || r.from.stand;   // 途中の駅・停留所で、行き先や列車の名前の表示が変わる
  // いま乗っている車両が、便 T か
  // 乗る便が、いま乗り場に止まって扉を開けているか
  // v365: 待っている便の、本物の車両の様子。here = 扉が開いて乗れる、stop = のりばに停まった、run = こちらへ向かっている（d = 残り m）、passed = もう出た、none = まだ走っていない
  function carOf(r){ const T = r.T; if(T.bt != null) return window.__BW && window.__BW.act.get(T.bt) || null; if(T.tl) return N().services.find(l => !l.done && l.jw && l.jw.tl && l.jw.tl.k === T.tl.k) || null; return T.l && !T.l.done && (T.l.tripN || 0) === T.trip ? T.l : null; }
  function carState(r){ const a = r.T.calls[r.i], l = a && carOf(r); if(!l || !l.stops || !l.pose) return { st:"none" }; const h = hereNow(r); if(h) return { st:"here", l:h }; const k = l.bw ? l.stops.findIndex(q => q.k === a.j && !q.exit) : a.j, q = l.stops[k]; if(!q) return { st:"none" }; const m = mePos(), far = hyp(l.pose.x - m.x, l.pose.z - m.z); if(l.index > k) return { st:"passed", l }; if(l.index === k && l.dwell > 0) return { st:"stop", l, far }; const d = q.arc - l.travel, t = now(); if(r.jl !== l || Math.abs((r.jd || 0) - l.travel) > 4 || l.dwell > 0 || t < r.jt){ r.jl = l; r.jd = l.travel; r.jt = t; } return { st:"run", l, d:d > 0 ? d : far, far, jam:t - r.jt > 40 }; }   // jam = 渋滞などで 40 秒以上進んでいない
  function hereNow(r){ const T = r.T, a = T.calls[r.i]; if(!a) return null; const m = mePos(); for(const l of N().services){ if(l.done || !(l.dwell > 1.5) || l.doors < 0.6) continue; if(!(T.tl ? l.jw && l.jw.tl && l.jw.tl.k === T.tl.k : T.bt != null ? l.bw && l.bw.i === T.bt : T.l === l && (l.tripN || 0) === T.trip)) continue; const q = l.stops[l.index]; if(!q || (l.bw ? q.k !== a.j : l.index !== a.j) || hyp(l.pose.x - m.x, l.pose.z - m.z) > (l.jw || T.tl ? 260 : 60)) return null; return l; } return null; }
  function onTrip(T){ const W = N().W, l = W.car && W.car.line; if(!l) return false; if(T.tl) return !!(l.jw && l.jw.tl && l.jw.tl.k === T.tl.k); if(T.bt != null) return !!l.bw && l.bw.i === T.bt; return T.l === l && (l.tripN || 0) === T.trip; }
  // いま乗っている車両の便（一覧から）
  function tripOfCar(list){ const W = N().W, l = W.car && W.car.line; if(!l) return null; return list.find(T => onTrip(T) && T.calls.some(c => c.a && c.arr > now() - 5)) || null; }
  const curStop = () => { const l = N().W.car && N().W.car.line; return l ? { l, i:l.index, dwell:l.dwell > 0 } : null; };

  const busOf = () => { const s = new Set(), l = N().W.car && N().W.car.line; if(G1) for(const q of G1.legs) if(q.kind === "ride" && q.r.T.bt != null) s.add(q.r.T.bt); if(l && l.bw) s.add(l.bw.i); return [...s]; };
  // 便の時刻を、いまの運行に合わせて新しくする
  function refreshTrips(cb){ run("live", (function*(){ TR = null; return yield* tripsSteps(G1 && G1.arr - now() > 5400 ? 3 * 3600 : 2 * 3600, busOf()); })(), (list) => { const g = G1; if(!g || !Array.isArray(list)) return; let t = null;
      for(let k = g.i; k < g.legs.length; k++){ const q = g.legs[k]; if(q.kind !== "ride") continue; const r = q.r, T = list.find(x => x.key === r.T.key); if(T){ const a = T.calls.find(c => c.j === r.T.calls[r.i].j && c.sp === r.from), b = T.calls.find(c => c.j === r.T.calls[r.j].j && c.sp === r.to); if(b){ if(a){ r.dep = a.dep; r.arr0 = a.arr; r.i = T.calls.indexOf(a); r.j = T.calls.indexOf(b); r.T = T; } r.arr = b.arr; } } else if(k > g.i || !N().W.car) r.gone = !(r.T.calls[r.i].dep > now() + 60 && r.T.kind === "jr"); }
      estimate(); if(cb) cb(list); }); }
  // 着く時刻の見込み
  function estimate(){ const g = G1; if(!g) return; let t = now(); for(let k = g.i; k < g.legs.length; k++){ const q = g.legs[k]; if(q.kind === "walk"){ const L = q.path ? q.path.L - (k === g.i ? g.prog : 0) : 0; t += !q.path ? q.t || 60 : Math.max(0, q.path.t ? q.path.t * L / Math.max(1, q.path.L) : L / V_WALK); } else { const late = q.r.dep < t - 25 && !(k === g.i && N().W.car); if(late && k > g.i + (g.legs[g.i].kind === "walk" ? 1 : 0)) q.r.lateN = (q.r.lateN || 0) + 1; else q.r.lateN = 0; t = Math.max(t, q.r.arr); } } g.arr = t; }
  // 先の乗り継ぎに間に合わなくなったら（遅れなど）、乗ったままでも次の便で調べ直す
  function lateCheck(){ const g = G1; if(!g || g.replanning || performance.now() - g.replanT < 15000) return; const q = g.legs.find((l, k) => k > g.i && l.kind === "ride" && l.r.lateN > 1); if(q) replan(hhmm(q.r.dep) + "発の " + rideDest(q.r) + "行きに間に合わなくなったので、次の便に変えます。"); }

  function replan(why, o){ const g = G1; if(!g || g.replanning) return; g.replanning = true; g.replanT = performance.now(); if(why) note(why); const m = mePos(), from = { name:"いまの場所", x:m.x, y:m.y, z:m.z, spot:extSpot(m), me:true };
    TR = null; run("replan", planV(from, g.to), (r) => { if(G1 !== g) return; g.replanning = false;
      if(!r || !r.list || !r.list.length){ if(N().W.car){ g.wrong = true; const t = "この便からは行けません。次に止まる所で降りると、案内し直します。"; note(t, 7); say(t); return; } g.fails++; if(g.fails >= 3){ stop("行き方が見つからないので、案内を終わります。"); return; } note(r && r.err ? r.err : "行き方が見つかりませんでした。少し動いてから、もう一度探します。"); return; }
      const K = g.pref.split("+"), my = g.mode !== "all" && r.by && r.by[g.mode] && r.by[g.mode][0]; let j = null, pf = g.pref; if(pf === "walk") j = r.list.find(q => q.walk); else j = my || r.list.find(q => !q.walk && q.rides.every(x => K.includes(x.T.kind))) || null; const b = r.list[0]; if(!j || (pf !== "walk" && !my && b !== j && b.arr < j.arr - 600)) j = b;
      if(r.night && !j.walk){ const w = r.list.find(q => q.walk), f = j.rides[0], t = "きょうの便は終わりました。次は " + hhmm(f.dep) + "発の " + rideDest(f) + "行きです。"; if(!w || w.walkT > 2700){ stop(t); say(t); return; } note(t + "歩く案内に変えます。", 7); j = w; pf = "walk"; why = ""; }
      const p = { from, to:g.to, dest:g.dest, mode:g.mode }; startJ(j, p, true); G1.pref = pf; if(G1.legs[0].kind === "ride" || G1.legs[1]){ const f = G1.legs.find(l => l.kind === "ride"); if(f && why) say("行き方を変えました。" + hhmm(f.r.dep) + "発、" + rideDest(f.r) + "行きに乗ります。"); } }, true); }
  const extSpot = (m) => { if(Car.inG(m.x, m.z)) return null; let b = null, bd = 200; for(const s of N().JW.spots){ if(!s.entry) continue; const d = hyp(s.entry.x - m.x, s.entry.z - m.z); if(d < bd && Math.abs(s.entry.y - m.y) < 3){ bd = d; b = s; } } return b; };

  // 行って戻る所や、すぐ横を並んで通る所では、先の方を選ぶ
  function project(p, m, from){ let b = null; const c = p.cum, P = p.pts; for(let k = 1; k < P.length; k++){ if(c[k] < from - 25 || c[k - 1] > from + 160) continue; const a = P[k - 1], q = P[k], dx = q[0] - a[0], dz = q[2] - a[2], l2 = dx * dx + dz * dz || 1e-6, t = bound(((m.x - a[0]) * dx + (m.z - a[2]) * dz) / l2, 0, 1), y = a[1] + (q[1] - a[1]) * t, d = hyp(a[0] + dx * t - m.x, a[2] + dz * t - m.z) + Math.max(0, Math.abs(y - m.y) - 1.2) * 4 + Math.max(0, Math.abs(c[k - 1] + Math.sqrt(l2) * t - from) - 30) * 0.03 + Math.max(0, from - c[k - 1] - Math.sqrt(l2) * t - 0.4) * 0.08; if(!b || d < b.d) b = { d, s:c[k - 1] + Math.sqrt(l2) * t }; } return b || { d:1e9, s:from }; }

  function advance(){ const g = G1; g.i++; g.prog = 0; g.off = 0; g.offT = 0; g.said.clear(); Arrows.dirty(); pathNext(); if(g.i >= g.legs.length){ arrive(); return false; } estimate(); if(ui) ui.sync(); return true; }
  function arrive(){ const g = G1; if(!g) return; const n = g.dest.n, l = g.legs[g.legs.length - 1], s0 = l && l.to && l.to.snaps && l.to.snaps[0], near = s0 && s0.gap > (g.dest.c === 11 || g.dest.c === 12 ? 25 : 6);   // 公園や庭園は、中へ入れば着いた事にする
     stop(); if(near){ note(n + " の近くに着きました。この先は歩いて入れません。", 7); say(n + "の近くに着きました。この先は歩いて入れません。案内を終わります。"); } else { note(n + " に着きました。", 6); say(n + "に着きました。案内を終わります。"); } if(host && host.arrived) try { host.arrived(g.dest); } catch(e){} }

  // 案内と違う便に乗った: その便に乗ったままの行き方を探す（見つからなければ、降りてもらう）
  function otherRide(dt, t){ const g = G1; g.wrongT = (g.wrongT || 0) + dt; if(g.wrongT > 3 && !g.wrong){ g.wrong = true; replan(t); say(t); } }
  // 車道に立っているか
  // v363: 歩道の無い所では、標柱のそば（停まるバスの左の外側）も車道の升になる。そこは待ってよい所
  const byPole = (m) => BusStops.near(m.x, m.z, 9).some(({ s }) => { const [cx, cz, hx, hz] = s.b[0], u = (m.x - cx) * hx + (m.z - cz) * hz, o = (m.x - cx) * hz - (m.z - cz) * hx; return u > -8 && u < 9 && o > 1.4 && o < 5; });
  // v363: バスの車体が来て停まる所（地面の種類が歩道になっている所でも、ここに立つとバスが手前で止まったままになる）
  const inBerth = (m) => BusStops.near(m.x, m.z, 18).some(({ s }) => s.b.some(([cx, cz, hx, hz]) => { const u = (m.x - cx) * hx + (m.z - cz) * hz, o = (m.x - cx) * hz - (m.z - cz) * hx; return u > -13 && u < 9 && o > -1.7 && o < 1.7; }));
  const onRoad = (m) => inBerth(m) && staFloor(m.x, m.z, m.y) === null || Car.pedestrianSurface(m.x, m.z) === 1 && staFloor(m.x, m.z, m.y) === null && !byPole(m);
  // のりばのホームの上にいるか（長いホームでは、のりばの点から 200m 離れることもある）
  let spT = 0, spK = "", spV = false;
  function onSamePlat(m, r, i){ const T = r.T, sp = i === r.i ? r.from : r.to; if(sp.kind !== "jr" && sp.kind !== "hs" || !onFloor(m.x, m.z, m.y) || Math.abs(m.y - sp.y) > 1) return false; const c = T.calls[i]; if(!T.tl || !c) return hyp(m.x - sp.x, m.z - sp.z) < 260;
    const k = T.key + i, t = performance.now(); if(k === spK && t - spT < 400) return spV; spK = k; spT = t; const P = T.tl.P.path, a = T.tl.stops[c.j].arc, v = new THREE.Vector3(); let d = 1e9; for(let q = -460; q <= 260; q += 6){ pathPt(P, bound(a + q, 0, P.len), v); d = Math.min(d, hyp(v.x - m.x, v.z - m.z)); } return spV = d < 13; }
  let liveT = 0;
  // 差し替えた所で、行って戻るだけの小さな折り返しができていたら切り取る（矢印と案内が、その場で行ったり来たりしてしまう）
  function unfold(p, s0, s1){ for(let n = 0; n < 4; n++){ const S = []; for(let s = Math.max(0, s0); s <= Math.min(p.L, s1); s += 0.3) S.push([ptAt(p, s), s]); let b = null; for(let i = 0; i < S.length; i++) for(let j = S.length - 1; j > i; j--){ const d = S[j][1] - S[i][1]; if(d < 1.2 || b && d <= b[2]) break; const A = S[i][0], B = S[j][0]; if(hyp(A[0] - B[0], A[2] - B[2]) > 0.5 || Math.abs(A[1] - B[1]) > 0.4 || !Number.isFinite(step(A[0], A[2], A[1], B[0], B[2]))) continue; b = [S[i], S[j], d]; break; }
      if(!b) return; const c = p.cum; let i = 0; while(i < c.length && c[i] < b[0][1]) i++; let j = i; while(j < c.length - 1 && c[j] <= b[1][1]) j++; p.pts = p.pts.slice(0, i).concat([b[0][0], b[1][0]], p.pts.slice(j)); p.K = p.K.slice(0, i).concat([i ? p.K[i] || [-1, -1] : [-1, -1], [-1, -1]], p.K.slice(j)); p.cum = cumOf(p.pts); p.L = p.cum[p.cum.length - 1]; s1 -= b[2]; } }
  // 歩く先 26m に、近くへ来てから置かれた物（駐輪・植木鉢・柵など）があれば、その手前から先の所までだけ回り込む道に差し替える
  function* aheadSteps(l, s0, me, stuck){ const p = l.path, c = p.cum, walk = function*(A, from, to){ let q = A.slice(), n = 0; for(let s = from + 0.2; s < to; s += 0.2){ const b = ptAt(p, s), y = step(q[0], q[2], q[1], b[0], b[2]); if(y !== y) return s; q = [b[0], y, b[2]]; if((++n & 7) === 0) yield; } return -1; };
    const end = Math.min(p.L, s0 + 26); let off = false;
    if(stuck && me){ // 進まない時（2）と、線から 1m より離れた時（1）は、立っている所から線へ本当に入れるかを見る（土手の階段のように、同じ場所に高さの違う地面が重なる所で、下の段に入ってしまった時や、柵の向こう側へ出てしまった時）
      const s1 = Math.min(p.L, s0 + 3.5); let q = [me.x, me.y, me.z]; for(let s = s0 + 0.6; s < s1 && !off; s += 0.4){ const b = ptAt(p, s), m = Math.max(1, Math.ceil(hyp(b[0] - q[0], b[2] - q[2]) / 0.2)), x0 = q[0], z0 = q[2]; for(let k = 1; k <= m; k++){ const nx = x0 + (b[0] - x0) * k / m, nz = z0 + (b[2] - z0) * k / m, y = step(q[0], q[2], q[1], nx, nz); if(y !== y){ off = true; break; } q = [nx, y, nz]; } } if(!off && Math.abs(q[1] - ptAt(p, Math.min(s1, p.L))[1]) > 1) off = true; if(off && hyp(me.x - ptAt(p, s0)[0], me.z - ptAt(p, s0)[2]) >= 3.5) off = false; yield; }
    const hit = off ? s0 : yield* walk(ptAt(p, s0), s0, end); if(hit < 0) return null; let sa = Math.max(s0, hit - 3), A = ptAt(p, sa); if(hit - s0 < 1.2 && me && hyp(me.x - A[0], me.z - A[2]) < 3.5){ sa = s0; A = [me.x, me.y, me.z]; }
    let tried = 0; for(let sb = hit + 0.8; sb < Math.min(p.L, hit + 22) && tried < 7; sb += tried < 3 ? 0.8 : 2.4){ const B = ptAt(p, sb); if(!usable(B[0], B[2], B[1]) || clear8(B[0], B[2], B[1], RB) < 8 || (yield* walk(B, sb, Math.min(p.L, sb + 1.6))) >= 0) continue;
      tried++; for(const st of [undefined, 0.25]){ if(st && tried > 3) break; const D = yield* goalSteps(A, B, false, st, { max:st ? 5000 : 2600, maxG:(sb - sa) * 2 + 30 }); if(!D) continue; let L = 0; for(let k = 1; k < D.length; k++) L += hyp(D[k][0] - D[k - 1][0], D[k][2] - D[k - 1][2]); if(L > (off && stuck < 2 ? (sb - sa) * 1.3 + 4 : (sb - sa) * 2 + 25)) continue;
        let i = 1; while(i < c.length - 1 && c[i] <= sa) i++; let j = i; while(j < c.length - 1 && c[j] <= sb) j++; const pts = p.pts.slice(0, i).concat(D, p.pts.slice(j)), K = p.K.slice(0, i).concat(D.map(() => [-1, -1]), p.K.slice(j)), cum = cumOf(pts), np = { ...p, pts, K, cum, L:cum[cum.length - 1], fixed:(p.fixed || 0) + 1, hit, base:null }; unfold(np, sa - 4, sa + L + 8); return np; } }
    if(off && stuck < 2) return { wait:1 };
    let i = 1; while(i < c.length - 1 && c[i] < hit) i++; let j = i; while(j < p.K.length && !(p.K[j] && p.K[j][0] !== -1)) j++; if(j >= p.K.length || c[Math.min(j, c.length - 1)] > hit + 12){ j = i; while(j > 0 && !(p.K[j] && p.K[j][0] !== -1)) j--; } return { block:p.K[j] && p.K[j][0] !== -1 ? p.K[j][1] : -1, s:hit }; }   // 回り込みで差し替えた所なら、その先（無ければ手前）の道を使わないようにする
  let sdL = null, blk = null;   // 出発点から道へ出る所がふさがっていた時の、探し直した場所と回数
  function lookAhead(l, g, dt){ if(Math.abs(g.prog - (g.stP ?? -9)) > 0.6){ g.stP = g.prog; g.stT = 0; } else g.stT += dt; g.lookT = (g.lookT === undefined ? 0.5 : g.lookT) - dt; const lv = g.stT > 3 ? 2 : (g.off || 0) > 1 ? 1 : 0; if(g.lookT > 0 || g.looking && !(lv === 2 && g.lookLv < 2)) return; g.lookLv = lv; g.lookT = 1.6; const p = l.path; if(Math.abs(g.prog - (g.fixP ?? -99)) > 25){ g.fixP = g.prog; p.fixed = 0; } if((p.fixed || 0) > 12) return; g.looking = true; run("ahead", aheadSteps(l, Math.max(0, g.prog), mePos(), lv), (n) => { g.looking = false; if(G1 !== g || !n || l.path !== p) return; if(n.wait){ g.lookT = 4; return; }
      if(n.pts){ { const dL = n.L - p.L; for(const m of l.man || []) if(m.s > n.hit) m.s += dL; } l.path = n; Arrows.dirty(); if(ui) ui.sync(); return; } const b = n.block; if(g.stT > 6 && n.s - g.prog < 4 && !g.replanning && performance.now() - g.replanT > 6000){ if(b >= 0){ if(G.ban[b]) return; G.ban[b] = 1; G.banN = (G.banN || 0) + 1; } else { const m = mePos(); if(blk && hyp(blk.x - m.x, blk.z - m.z) < 4){ if(++blk.n > 2) return; } else blk = { x:m.x, z:m.z, n:1 }; } replan("この先が通れないので、別の道に変えます。"); } }, lv === 2); }
  function guideTick(dt){ const g = G1, W = N().W; if(!g || host && host.indoor && host.indoor()) return;
    if(W.taxi || W.drive){ if(!g.pause){ g.pause = true; Arrows.hide(); lastHud = ""; } g.last = now(); return; }   // タクシーや自分の車に乗っている間は休む
    if(g.pause){ g.pause = false; g.last = now(); lastHud = ""; const m = mePos(); if(hyp(g.dest.x - m.x, g.dest.z - m.z) < 30) arrive(); else replan("降りた所から案内し直します。"); return; }
    { const t = now(), d = t - g.last; g.last = t; if((d < -20 || d > 240) && !g.replanning && g.legs.some((q, k) => k >= g.i && q.kind === "ride")){ g.replanT = 0; replan("時刻が変わったので、行き方を調べ直します。"); return; } }
    const m = mePos(), l = g.legs[g.i]; if(!l){ arrive(); return; }
    liveT -= dt; if(liveT <= 0 && !g.replanning){ liveT = W.car ? 3 : 5; if(g.legs.some((q, k) => k >= g.i && q.kind === "ride")) refreshTrips(lateCheck); else estimate(); }
    if(g.replanning) return;
    if(l.kind === "walk"){
      if(W.car){ // 乗り場への途中で乗った: 次に乗る便か、同じ所へ行く便なら続ける
        const n = g.legs[g.i + 1]; if(n && n.kind === "ride"){ if(boarded(n)){ pathNext(); return; } } otherRide(dt, "案内と違う便に乗ったので、ここからの行き方に変えます。"); return; }
      if(g.wrong){ g.wrong = false; g.wrongT = 0; replan("降りた所から案内し直します。"); return; } g.wrongT = 0;
      if(!l.path){ if(l.fail){ if(g.i === g.legs.length - 1 && hyp(g.dest.x - m.x, g.dest.z - m.z) < 18) arrive(); else if(performance.now() - g.replanT > 9000) replan("道を探し直しています。"); } return; }
      const q = project(l.path, m, g.prog); g.off = q.d; if(q.d < 14) g.prog = Math.max(g.prog - 8, q.s); const rem = l.path.L - g.prog;
      const e = l.path.pts[l.path.pts.length - 1], de = hyp(e[0] - m.x, e[2] - m.z), dy = Math.abs(e[1] - m.y);
      const rd = !l.to.dest && (l.to.kind === "bus" || l.to.kind === "tram"), nearE = rd ? (onRoad(m) ? 0.9 : 2.2) : l.to.dest ? 7 : 5;   // バス停・電停は、本当の待つ所まで（手前の車道で待つと、バスが来られない）
      if(de < nearE && dy < 2.5 && rem < (l.to.dest ? 25 : 10) || !rd && rem < 3 && q.d < 6){ if(l.to.dest){ if(!(l.to.snaps && l.to.snaps[0] && l.to.snaps[0].gap > 25)) arrive(); else { const n = g.dest.n; stop(); note(n + " のいちばん近い道まで来ました。", 6); } return; } if(!advance()) return; hailNext(); return; }
      if(q.d < 6) lookAhead(l, g, dt);
      if(q.d > 22){ g.offT += dt; if(g.offT > 3 && performance.now() - g.replanT > 6000){ g.offT = 0; replan("道から外れたので、案内し直します。"); } } else g.offT = 0;
      // 線から 3.5〜22m 離れたまま 10 秒先へ進めない時（柵や段の向こうに居る時など）は、同じ場所で 1 回だけ、立っている所から案内し直す
      if(q.d > 3.5 && q.d <= 22){ if(!g.sd || hyp(g.sd.x - m.x, g.sd.z - m.z) > 3) g.sd = { x:m.x, z:m.z, t:0 }; else g.sd.t += dt; if(g.sd.t > 10 && !(sdL && hyp(sdL.x - m.x, sdL.z - m.z) < 5) && performance.now() - g.replanT > 6000){ sdL = { x:m.x, z:m.z }; replan("立っている所から、案内し直します。"); return; } } else g.sd = null;
      // 曲がり角の声
      const nx = l.man && l.man.find(v => v.s > g.prog + 2); if(nx && !W.seat){ const d = nx.s - g.prog, k = Math.round(nx.s); if(d < 32 && d > 6 && !g.said.has(k)){ g.said.add(k); say((nx.at ? nx.at + "の所を、" : "まもなく、") + TW[nx.type] + (nx.type === "cross" ? "。車に気をつけて" : "") + "。"); } }
      const n = g.legs[g.i + 1]; if(n && n.kind === "ride") missed(n, rem / 1.4);
      return; }
    // 乗る区間
    const r = l.r; if(!l.on){ if(W.car){ if(boarded(l)){ return; } otherRide(dt, "この便は " + r.to.name + " に止まらないので、ここからの行き方に変えます。"); return; }
      if(g.wrong){ g.wrong = false; replan("降りた所から案内し直します。"); return; } g.wrongT = 0;
      if(!r.from.me && hyp(r.from.x - m.x, r.from.z - m.z) > 60 && !onSamePlat(m, r, r.i) && performance.now() - g.replanT > 6000){ replan("乗り場から離れたので、案内し直します。"); return; }
      const w = r.dep - now(); if(!g.said.has("here") && hereNow(r)){ g.said.add("here"); g.said.add("soon"); say(rideDest(r) + "行きが来ています。" + (r.T.kind === "bus" ? "中の扉から" : "開いている扉から") + "乗ってください。"); } if(w < 90 && !g.said.has("soon") && comingSoon(r)){ g.said.add("soon"); say("まもなく、" + rideDest(r) + "行きが来ます。"); } missed(l, 0); return; }
    if(!W.car){ // 降りた
      const d = hyp(r.to.x - m.x, r.to.z - m.z); if(d < 90 || onSamePlat(m, r, r.j)){ const n = g.legs[g.i + 1]; if(n && n.kind === "walk" && d > 12){ n.path = null; n.fail = false; n.from = { at:m, n:r.to.name }; } advance(); } else replan("途中で降りたので、案内し直します。"); return; }
    const c = curStop(); if(c){ const L = c.l.stops, tj = l.tj; const left = tj - c.i; g.left = left + (c.dwell ? 0 : 1); g.nextStop = L[Math.min(c.dwell ? c.i + 1 : c.i, L.length - 1)]?.name;
      if((left === 1 && c.dwell || left === 0 && !c.dwell) && !g.said.has("off")){ g.said.add("off"); note("次の " + r.to.name + " で降ります。" + (r.T.kind === "bus" ? "降車ボタン（B）を押してください。" : ""), 7); say("次の、" + r.to.name + "で降ります。"); }
      if(left === 0 && c.dwell && !g.said.has("now")){ g.said.add("now"); note(r.to.name + " です。ここで降ります。", 7); say(r.to.name + "です。ここで降りてください。"); }
      if(left < 0){ replan("降りる所を過ぎたので、案内し直します。"); } } }
  function hailNext(){ const l = G1 && G1.legs[G1.i]; if(l && l.kind === "ride"){ if(hereNow(l.r)) return; const w = l.r.dep - now(); say(spName(toSP(l.r)).replace(/[「」]/g, "") + "に着きました。" + hhmm(l.r.dep) + "発、" + rideDest(l.r) + "行きを待ちます。" + (w > 90 ? "あと" + dur(w) + "です。" : comingSoon(l.r) ? "まもなく来ます。" : "")); } }
  // 本物の車両が近くまで来ているか（JR は駅へ入る直前まで走っていないので、時刻で見る）
  function comingSoon(r){ const c = carState(r); return c.st === "run" ? c.d < 450 : c.st === "none" && !!r.T.tl && r.dep - now() > 20 && r.dep - now() < 65; }
  // 乗った車両がこの区間で使えるか。使えれば便を差し替えて「乗車中」にする
  function boarded(l){ const W = N().W, line = W.car.line, r = l.r, ix = line.index + (line.dwell > 0 && !r.from.me ? 1 : 0), bk = line.bw && onTrip(r.T) ? r.T.calls[r.j].j : -1, j = line.stops.findIndex((s, k) => k >= ix && (bk >= 0 ? s.k === bk && !s.exit : s.name === r.to.name && !s.virt && !s.exit && !(s.turn && r.to.name !== s.name))); if(j < 0) return false;
    if(!onTrip(r.T)){ let list = TR && TR.list; if(line.bw){ const g = busTripsSteps(now(), 7200, [line.bw.i]); for(;;){ const q = g.next(); if(q.done){ list = q.value; break; } } } const T = list && tripOfCar(list); if(T){ const b = T.calls.findIndex(c => c.sp && c.sp.name === r.to.name && c.a && c.arr > now()); if(b < 0) return false; r.T = T; r.j = b; r.i = Math.max(0, T.calls.findIndex(c => c.sp === r.from)); r.to = T.calls[b].sp; r.arr = T.calls[b].arr; r.dep = now(); } else if(!line.jw && line.kind !== r.T.kind) return false; }
    l.on = true; l.tj = j; const g = G1; { const c = curStop(); g.left = j - c.i + (c.dwell ? 0 : 1); g.nextStop = (c.l.stops[Math.min(c.dwell ? c.i + 1 : c.i, c.l.stops.length - 1)] || {}).name; } g.said.clear(); g.wrong = false; Arrows.dirty(); if(g.legs[g.i] !== l) g.i = g.legs.indexOf(l); note(rideLn(r) + " " + rideDest(r) + "行きに乗っています。" + r.to.name + " で降ります。", 5); estimate(); if(ui) ui.sync(); return true; }
  // v363: 時刻は過ぎても、これから来るバス（遅れている便）は待つ。来ないまま「乗り遅れた」と言って行き方を変えていた
  const coming = r => { const B = r.T.bt != null && window.__BW; return !!(B && B.due && B.due(r.T.bt, r.T.calls[r.i].j)); };
  function missed(l, need){ const r = l.r, w = r.dep - now(); if(r.live0 === undefined) r.live0 = 0; if(need < 7 && r.T.bt != null){ const c = carState(r).st; if(c === "none" && w < -12 && w > -400 && coming(r)){ r.live0 = 0; return; } if(c === "here" || c === "stop" || c === "run"){ r.live0 = 0; r.gone = false; r.saw = true; return; } if(c === "none" && !r.saw && !r.gone && w < -12 && w > -100){ r.live0 = 0; return; } if(c === "none" && !r.saw && w <= -100 && performance.now() - G1.replanT > 5000){ replan("予定のバスが来ないので、次の行き方に変えます。"); return; } }
      if(w < -12 || r.gone || (need > 0 && need > w + 75 && need / 2.6 > w)){ // 走っても間に合わない
      r.live0 += 1; if(r.live0 > 40 && performance.now() - G1.replanT > 5000){ r.live0 = 0; replan(w < -12 ? "乗り遅れたので、次の行き方に変えます。" : "この便には間に合わないので、次の行き方に変えます。"); } } else r.live0 = 0; }

  /* ================= 道の上の矢印 ================= */
  const Arrows = (() => { let M = null, pin = null, tag = null, dirty = true, t = 0, flow = 0, last = ""; const NMAX = 30, GAP = 2.4, _m = new THREE.Matrix4(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
    function build(){ // 進む向き = +z の、先のとがった山形。白い縁の上に青緑
      const chev = (w, h, th, y) => { const s = new THREE.Shape(); s.moveTo(0, h); s.lineTo(w, -h * 0.35); s.lineTo(w, -h * 0.35 - th); s.lineTo(0, h - th * 1.25); s.lineTo(-w, -h * 0.35 - th); s.lineTo(-w, -h * 0.35); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return g; };
      const A = chev(0.60, 0.52, 0.44, 0), B = chev(0.50, 0.42, 0.27, 0.012), pos = [], col = []; const add = (g, c, off) => { const p = g.toNonIndexed().attributes.position; for(let i = 0; i < p.count; i++){ pos.push(p.getX(i), p.getY(i), p.getZ(i) + off); col.push(c.r, c.g, c.b); } }; add(A, new THREE.Color(0xffffff), 0); add(B, new THREE.Color(0x19d3c5).convertSRGBToLinear ? new THREE.Color(0x12c7ba) : new THREE.Color(0x19d3c5), -0.005);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
      const mt = new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:0.93, depthWrite:false, fog:false, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4 }); mt.name = "wnArrow"; if("toneMapped" in mt) mt.toneMapped = false;
      M = new THREE.InstancedMesh(g, mt, NMAX); M.name = "walkNavArrows"; M.userData.deepOk = 1; M.frustumCulled = false; M.renderOrder = 4; M.castShadow = M.receiveShadow = false; M.count = 0; scene.add(M);
      tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent:true, depthWrite:false, fog:false })); tag.name = "walkNavTag"; tag.userData.deepOk = 1; tag.renderOrder = 5; tag.visible = false; tag.material.toneMapped = false; scene.add(tag); }
    function label(txt, sub, colr){ const key = txt + "|" + sub + colr; if(key === last) return; last = key; const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"); g.font = "800 50px 'Hiragino Sans','Noto Sans JP',sans-serif"; const w = Math.min(500, Math.max(g.measureText(txt).width + 56, 230)), x = 256 - w / 2; g.fillStyle = "#ffffff"; rr(g, x, 8, w, sub ? 144 : 100, 30); g.fill(); g.beginPath(); g.moveTo(226, sub ? 150 : 106); g.lineTo(256, sub ? 200 : 156); g.lineTo(286, sub ? 150 : 106); g.fill(); g.fillStyle = colr; rr(g, x + 7, 15, w - 14, sub ? 130 : 86, 24); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 256, 58, w - 40); if(sub){ g.font = "700 34px 'Hiragino Sans','Noto Sans JP',sans-serif"; g.fillText(sub, 256, 112, w - 36); }
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; if(tag.material.map) tag.material.map.dispose(); tag.material.map = t; tag.material.needsUpdate = true; }
    function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    // 道すじの上の s の所に置く形（向き = その先へ進む向き、傾き = 坂に沿う）
    function pose(p, s, out){ const a = at(p, Math.max(0, s - 0.5)), b = at(p, Math.min(p.L, s + 0.5)), c = at(p, s); _f.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if(_f.lengthSq() < 1e-6) _f.set(0, 0, 1); _f.normalize(); _r.set(_f.z, 0, -_f.x).normalize(); _u.crossVectors(_f, _r).normalize(); out.makeBasis(_r, _u, _f); return c; }
    function tick(dt){ if(!M){ if(!G1) return; build(); } flow = (flow + dt * 0.9) % GAP; t -= dt; const g = G1, W = N().W, l = g && g.legs[g.i], show = !!(l && l.kind === "walk" && l.path && !W.car && !W.drive && !W.taxi && !(host && host.indoor && host.indoor()));
      M.visible = show && OPT.arrow; if(!show){ const r = l && l.kind === "ride" && !W.car ? l.r : null; tag.visible = !!r; if(r){ label(rideDest(r) + "行き", hhmm(r.dep) + " 発", KC[r.T.kind]); place(r.from.x, r.from.y, r.from.z); } return; }
      if(t > 0 && !dirty) return; t = 0.08; dirty = false; const p = l.path; let n = 0; if(OPT.arrow) for(let s = Math.ceil((g.prog + 1.6 - flow) / GAP) * GAP + flow; s < p.L - 0.6 && n < NMAX; s += GAP){ if(s < g.prog + 1.2) continue; const c = pose(p, s, _m), k = bound((n + 1) / 2, 0.55, 1) * (n > NMAX - 6 ? (NMAX - n) / 7 + 0.15 : 1); _s.set(k, 1, k); _m.scale(_s); _m.setPosition(c[0], groundY(c) + 0.055, c[2]); M.setMatrixAt(n++, _m); }
      M.count = n; M.instanceMatrix.needsUpdate = true;
      const nx = g.legs[g.i + 1], e = p.pts[p.pts.length - 1]; if(nx && nx.kind === "ride") label((rideStand(nx.r) ? rideStand(nx.r) + "番 " : "") + nx.r.from.name, KN[nx.r.T.kind] + " " + hhmm(nx.r.dep) + " 発", KC[nx.r.T.kind]); else label(g.dest.n, "目的地", "#ff3d8b"); tag.visible = true; place(e[0], e[1], e[2]); }
    const groundY = (c) => { const y = N().deck(c[0], c[2], c[1]); return Number.isFinite(y) && Math.abs(y - c[1]) < 0.65 ? y : c[1]; };
    function place(x, y, z){ const d = Math.max(3, camera.position.distanceTo(_p.set(x, y, z))), u = typeof Chika !== "undefined" && Chika.below(x, z, y) ? Chika.ceil(x, z, y) : null, k = bound(d * 0.16, 1.5, u ? 3.2 : 34); tag.scale.set(k, k / 2, 1); tag.position.set(x, u ? Math.min(y + 2.3 + k * 0.2, u - 0.08 - k / 4) : y + 2.3 + k * 0.2, z); }
    return { tick, dirty(){ dirty = true; }, hide(){ if(M){ M.visible = false; tag.visible = false; } }, get mesh(){ return M; }, pose, GAP }; })();

  /* ================= 地図（ゲームの街の升目から描く、独自の色） ================= */
  const Tiles = (() => { const C = new Map(), want = [], TS = 128, PAL = { d:{ bg:0xeef1ec, road:0xffffff, side:0xe3ddd0, bld:0xcfc9bd, water:0xa6cfe4 }, n:{ bg:0x1b2430, road:0x42526a, side:0x2b3747, bld:0x27303d, water:0x173a55 } }; const rgba = (h) => (0xff000000 | (h & 255) << 16 | (h & 0xff00) | h >> 16) >>> 0; let busy = false;
    function get(m, i, j, nt){ const k = m + "|" + i + "|" + j + nt; const t = C.get(k); if(t){ t.u = performance.now(); return t.cv; } if(!want.some(w => w.k === k)) want.push({ k, m, i, j, nt }); if(want.length > 60) want.shift(); return null; }
    function draw(w){ const G = Car.G, Wl = S._WL, cv = document.createElement("canvas"); cv.width = cv.height = TS; const g = cv.getContext("2d"), im = g.createImageData(TS, TS), px = new Uint32Array(im.data.buffer), P = PAL[w.nt], c = { bg:rgba(P.bg), road:rgba(P.road), side:rgba(P.side), bld:rgba(P.bld), water:rgba(P.water) }, x0 = w.i * TS * w.m, z0 = w.j * TS * w.m, sub = w.m > 3 ? 2 : 1;
      for(let b = 0; b < TS; b++) for(let a = 0; a < TS; a++){ let r = 0, bl = 0, wa = 0, sd = 0; for(let q = 0; q < sub * sub; q++){ const x = x0 + (a + ((q % sub) + 0.5) / sub) * w.m, z = z0 + (b + (((q / sub) | 0) + 0.5) / sub) * w.m, ci = Math.floor((x - G.x0) / G.step), cj = Math.floor((z - G.z0) / G.step); if(ci < 0 || cj < 0 || ci >= G.nx || cj >= G.nz) continue; const kk = cj * G.nx + ci, kd = G.K[kk]; if(kd === 1) r++; else if(kd === 9 || w.m < 2 && Car.pedestrianSurface(x, z) === 9) bl++; else if(kd > 0) sd++; else if(Wl){ const wi = Math.round((x - Wl.x0) / Wl.step), wj = Math.round((z - Wl.z0) / Wl.step); if(wi >= 0 && wj >= 0 && wi < Wl.nx && wj < Wl.nz){ const v = Wl.A[wj * Wl.nx + wi]; if(v !== -32768 && v > G.H[kk] + 30) wa++; } } }
        px[b * TS + a] = r ? c.road : bl ? c.bld : wa ? c.water : sd ? c.side : c.bg; }
      g.putImageData(im, 0, 0); C.set(w.k, { cv, u:performance.now() }); if(C.size > 260){ const L = [...C].sort((a, b) => a[1].u - b[1].u).slice(0, 80); for(const q of L) C.delete(q[0]); } }
    function tick(ms){ const t = performance.now(); let n = 0; while(want.length && performance.now() - t < ms){ draw(want.pop()); n++; } return n; }
    return { get, tick, TS, get left(){ return want.length; } }; })();
  let railL = null; function rails(){ if(railL) return railL; if(!JR.ready || !S.routes) return []; railL = []; const thin = (n, f, st) => { const o = []; for(let i = 0; i < n; i += st) o.push(f(i)); o.push(f(n - 1)); return o; };
    for(const L of JR.lines) railL.push({ c:L.hs ? "#7f86c9" : "#8b97a6", w:L.hs ? 3 : 2, p:thin(L.n, i => [L.p[3 * i], L.p[3 * i + 2]], 6) }); for(const k of ["higashi", "seiki"]){ const r = S.routes[k]; if(r && r.track) railL.push({ c:"#e39a86", w:2.4, p:thin(r.track.length, i => [r.track[i][0], r.track[i][2]], 4), tram:1 }); } return railL; }
  const ICO = { tram:"M7 3h10a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3l2 3h-2l-2-3h-4l-2 3H6l2-3a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zm0 3v5h10V6zm1.5 7a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm7 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z", bus:"M6 3h12a2 2 0 0 1 2 2v12a2 2 0 0 1-1 1.7V21h-3v-2H8v2H5v-2.3A2 2 0 0 1 4 17V5a2 2 0 0 1 2-2zm0 3v6h12V6zm1.5 8a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm9 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z",
    walk:"M13 2.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10.5 7.5l3-.3 2 3.3 3 1v2l-4-1.2-1-1.6-.8 3.3 2.6 3 1 5h-2.2l-1-4.2-3-3-1 3.4L6 22H3.8l3.2-5 1.4-6-2 1.2V15H4.5v-4z" }; ICO.jr = ICO.tram; ICO.hs = "M3 15c0-6 7-9 12-9h6v11a2 2 0 0 1-2 2H6a3 3 0 0 1-3-4zm9-6c-3 .6-5 2-6 4h6zm2 0v4h5V9z";
  const svg = (d, s, c) => '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true"><path fill="' + (c || "currentColor") + '" d="' + d + '"/></svg>';
  const ARW = { straight:"M12 3l6 7h-4v11h-4V10H6z", L:"M9 4L3 10l6 6v-4h6v9h4V8H9z", R:"M15 4l6 6-6 6v-4H9v9H5V8h10z", slightL:"M5 4h9l-3.2 3.2L17 13.5V21h-4v-6l-5-5L5 13z", slightR:"M19 4h-9l3.2 3.2L7 13.5V21h4v-6l5-5 3 3z", uturn:"M7 21V9a5 5 0 0 1 10 0v5h3l-5 6-5-6h3V9a1 1 0 0 0-2 0v12z", cross:"M4 4h3v16H4zM9 4h3v16H9zM14 4h3v16h-3zM19 4h2v16h-2z", up:"M3 20v-4h4v-4h4V8h4V4h6v3h-3v4h-4v4h-4v4H6v1z", down:"M3 4v3h3v4h4v4h4v4h7v-3h-4v-4h-4V8H9V4z", flag:"M5 3h2v18H5zM8 4h11l-3 4 3 4H8z", stop:"M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" };

  // 1 枚の地図。v = { x, z, m（1 画素のメートル）, rot（ラジアン、0 = 北が上） }
  function drawMap(cv, v, o){ o = o || {}; const g = cv.getContext("2d"), dpr = cv._d || 1, w = cv.width / dpr, h = cv.height / dpr, nt = Env.st.time === "night" ? "n" : "d"; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = nt === "n" ? "#1b2430" : "#eef1ec"; g.fillRect(0, 0, w, h);
    const ox = w / 2, oy = o.low ? h * 0.66 : h / 2, cs = Math.cos(v.rot || 0), sn = Math.sin(v.rot || 0), X = (x, z) => { const a = (x - v.x) / v.m, b = (z - v.z) / v.m; return [ox + a * cs - b * sn, oy + a * sn + b * cs]; };
    let tm = 0.75; while(tm * 1.5 < v.m && tm < 24) tm *= 2; const sc = tm / v.m, T = Tiles.TS * tm, R = hyp(w, h) * v.m * 0.75, i0 = Math.floor((v.x - R) / T), i1 = Math.floor((v.x + R) / T), j0 = Math.floor((v.z - R) / T), j1 = Math.floor((v.z + R) / T); g.save(); g.translate(ox, oy); g.rotate(v.rot || 0); g.scale(sc, sc); g.imageSmoothingEnabled = true; let miss = 0;
    for(let j = j0; j <= j1; j++) for(let i = i0; i <= i1; i++){ const q = X((i + 0.5) * T, (j + 0.5) * T); if(q[0] < -T / v.m || q[1] < -T / v.m || q[0] > w + T / v.m || q[1] > h + T / v.m) continue; const t = Tiles.get(tm, i, j, nt); if(t) g.drawImage(t, (i * T - v.x) / tm, (j * T - v.z) / tm, Tiles.TS + 0.6, Tiles.TS + 0.6); else miss++; } g.restore();
    g.lineJoin = g.lineCap = "round"; const line = (p, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); let pen = false, lx = 0, ly = 0; for(const q of p){ const [x, y] = X(q[0], q.length > 2 ? q[2] : q[1]); const inb = x > -60 && y > -60 && x < w + 60 && y < h + 60; if(pen && !inb && (lx < -60 || ly < -60 || lx > w + 60 || ly > h + 60)){ lx = x; ly = y; g.moveTo(x, y); continue; } if(pen) g.lineTo(x, y); else g.moveTo(x, y); pen = true; lx = x; ly = y; } g.stroke(); g.setLineDash([]); };
    for(const r of rails()) line(r.p, r.c, Math.max(1.2, r.w * Math.min(1.4, 2.2 / v.m)));
    // 行き方の線: 歩き = 青緑の点線、乗り物 = その色の太線
    if(o.legs) for(let pass = 0; pass < 2; pass++) o.legs.forEach((l, k) => { const p = l.kind === "walk" ? l.path && l.path.pts : l.line; if(!p) return; const col = l.kind === "walk" ? KC.walk : KC[l.r.T.kind], done = o.i != null && k < o.i; if(l.kind === "walk"){ if(o.i === k && o.prog > 2){ const a = cutPts({ pts:l.path.pts, cum:l.path.cum }, 0, o.prog), b = cutPts({ pts:l.path.pts, cum:l.path.cum }, o.prog, l.path.L); line(a, pass ? "#9aa7b8" : "#fff", pass ? 4 : 7); line(b, pass ? col : "#fff", pass ? 5.5 : 9.5, pass ? [1, 8.5] : null); if(pass) heads(b, col); } else line(p, pass ? (done ? "#9aa7b8" : col) : "#fff", pass ? 5.5 : 9.5, pass ? [1, 8.5] : null); } else line(p, pass ? (done ? "#9aa7b8" : col) : "#fff", pass ? 6 : 10); });
    function heads(p, col){ let acc = 26, a = X(p[0][0], p[0][2]); g.fillStyle = col; for(let k = 1; k < p.length; k++){ const b = X(p[k][0], p[k][2]), L = hyp(b[0] - a[0], b[1] - a[1]); if(L > 0.01){ const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; let t = acc; while(t < L){ const x = a[0] + ux * t, y = a[1] + uy * t; g.beginPath(); g.moveTo(x + ux * 6.5, y + uy * 6.5); g.lineTo(x - ux * 4 - uy * 5.5, y - uy * 4 + ux * 5.5); g.lineTo(x - ux * 4 + uy * 5.5, y - uy * 4 - ux * 5.5); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.stroke(); t += 46; } acc = t - L; } a = b; } }
    // 停留所・駅・名前
    const used = [], put = (t, x, y, col, b) => { g.font = (b ? "800 " : "600 ") + (b ? 12 : 11) + "px var(--oka-sans, sans-serif)".replace("var(--oka-sans, sans-serif)", "'Hiragino Sans','Noto Sans JP',sans-serif"); const tw = g.measureText(t).width; const bx = [x - tw / 2 - 2, y - 7, x + tw / 2 + 2, y + 7]; if(bx[0] < 2 || bx[2] > w - 2 || used.some(u => u[0] < bx[2] && u[2] > bx[0] && u[1] < bx[3] && u[3] > bx[1])) return false; used.push(bx); g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 3.2; g.strokeStyle = nt === "n" ? "#141c26" : "#ffffff"; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); return true; };
    const dot = (x, y, r, col, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f || "#fff"; g.fill(); g.lineWidth = 2.4; g.strokeStyle = col; g.stroke(); };
    if(o.legs) for(const l of o.legs) if(l.kind === "ride"){ for(const s of [l.r.from, l.r.to]){ const q = X(s.x, s.z); dot(q[0], q[1], 6, KC[l.r.T.kind]); put(s.name + (s.stand && s === l.r.from ? "（" + s.stand + "番）" : ""), q[0], q[1] - 15, nt === "n" ? "#fff" : "#1a2430", true); } }
    if(o.dest){ const q = X(o.dest.x, o.dest.z); g.save(); g.translate(q[0], q[1]); g.fillStyle = "#ff3d8b"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-4, -8, -11, -12, -11, -20); g.arc(0, -20, 11, Math.PI, 0); g.bezierCurveTo(11, -12, 4, -8, 0, 0); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -20, 4, 0, 7); g.fill(); g.restore(); if(o.dest.n) put(o.dest.n, q[0], q[1] - 40, "#d81b68", true); }
    if(v.m < 9){ const L = index(); let c = 0; const ink = nt === "n" ? "#c9d5e4" : "#4a5666"; for(const q of L){ const isS = q.c === "sta" || q.c === 0; if(q.ext || (!isS && (v.m > 3.2 || q.c === "bus" && v.m > 1.6 || (q.c === 14 || q.c === 9) && v.m > 1.2))) continue; const p = X(q.x, q.z); if(p[0] < 0 || p[1] < 0 || p[0] > w || p[1] > h) continue; if(isS || q.c === "bus"){ dot(p[0], p[1], q.c === "bus" ? 3 : 4, q.c === "bus" ? KC.bus : q.c === 0 ? KC.jr : KC.tram); } if(c < 34 && put(q.n.length > 14 ? q.n.slice(0, 13) + "…" : q.n, p[0], p[1] + (isS || q.c === "bus" ? 12 : 0), ink)) c++; } }
    if(o.pick){ const q = X(o.pick.x, o.pick.z); dot(q[0], q[1], 8, "#ff3d8b"); }
    if(o.me !== false){ const m = mePos(), q = X(m.x, m.z), W = N().W, yaw = W.car ? 0 : W.yaw; g.save(); g.translate(q[0], q[1]); g.fillStyle = "rgba(240,160,32,.22)"; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.rotate((v.rot || 0) + Math.PI - yaw); g.beginPath(); g.moveTo(0, -12); g.lineTo(8.5, 9); g.lineTo(0, 4.5); g.lineTo(-8.5, 9); g.closePath(); g.fillStyle = "#f0a020"; g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.lineJoin = "round"; g.stroke(); g.fill(); g.restore(); }
    // 北の印と縮尺
    { const x = w - 18, y = o.low ? 20 : 20; g.save(); g.translate(x, y); g.rotate(v.rot || 0); g.fillStyle = "#e0463a"; g.beginPath(); g.moveTo(0, -11); g.lineTo(4.5, 0); g.lineTo(-4.5, 0); g.fill(); g.fillStyle = "#9aa7b8"; g.beginPath(); g.moveTo(0, 11); g.lineTo(4.5, 0); g.lineTo(-4.5, 0); g.fill(); g.restore(); }
    if(o.scale){ let d = 50; for(const q of [10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) if(q / v.m < 90) d = q; const L = d / v.m; g.fillStyle = nt === "n" ? "#dfe7f1" : "#3b4655"; g.fillRect(10, h - 12, L, 2.5); g.font = "600 10px sans-serif"; g.textAlign = "left"; g.textBaseline = "bottom"; g.fillText(d < 1000 ? d + " m" : d / 1000 + " km", 10, h - 14); }
    v.X = X; v.w = w; v.h = h; v.ox = ox; v.oy = oy; return miss; }
  // 画面の点 → 街の点
  const unX = (v, px, py) => { const a = (px - v.ox) * v.m, b = (py - v.oy) * v.m, c = Math.cos(-(v.rot || 0)), s = Math.sin(-(v.rot || 0)); return [v.x + a * c - b * s, v.z + a * s + b * c]; };
  function fit(v, pts, w, h, pad){ let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for(const p of pts){ x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } v.x = (x0 + x1) / 2; v.z = (z0 + z1) / 2; v.rot = 0; v.m = bound(Math.max((x1 - x0) / Math.max(40, w - pad * 2), (z1 - z0) / Math.max(40, h - pad * 2)), 0.5, 400); }

  /* ================= 画面 ================= */
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
  let ui = null, lastHud = "";
  const CSS = `
.wn{--a:#0b9c94;--ink:#18202b;--dim:#5d6878;--line:#e1e5eb;--bg:#f6f7f9;--card:#fff;--soft:#e9edf2;font:14px/1.5 var(--oka-sans,"Hiragino Sans","Noto Sans JP",sans-serif);color:var(--ink);font-variant-numeric:tabular-nums}
.wn.dark{--ink:var(--oka-paper,#eef2f6);--dim:var(--oka-dim,#a3afbf);--line:rgba(255,255,255,.13);--bg:transparent;--card:rgba(255,255,255,.06);--soft:rgba(255,255,255,.1);--a:#19c3b8}
.wn *{box-sizing:border-box}
.wn button{font:700 13px/1.25 inherit;font-family:inherit;color:var(--ink);background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin:0;cursor:pointer}
.wn button:focus-visible,.wn input:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.wn .go{display:block;width:100%;padding:13px;font-size:16px;background:var(--a)!important;border-color:transparent!important;color:#fff!important}
.wn.dark .go{color:#06231f!important}
.wn-h{display:flex;align-items:center;gap:8px;margin:2px 0 10px}.wn-h h3{flex:1;min-width:0;margin:0;font-size:18px;font-weight:800;line-height:1.3;color:var(--ink)}
.wn-h button{flex:none;padding:7px 10px}
.wn-q{display:flex;gap:8px}.wn-q input{flex:1;min-width:0;font:500 16px inherit;font-family:inherit;padding:11px 13px;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:var(--ink)}
.wn.dark .wn-q input{background:#0b1119}
.wn-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}.wn-chips button{border-radius:999px;padding:7px 12px;font-size:12.5px}.wn .wn-md{margin:0 0 12px;flex-wrap:nowrap;gap:4px}.wn .wn-md button{flex:1 1 auto;padding:8px 5px;font-size:12px;white-space:nowrap}.wn .wn-md button[aria-pressed=true]{background:var(--a)!important;color:#fff!important;border-color:transparent!important}.wn.dark .wn-md button[aria-pressed=true]{color:#06231f!important}.wn-nt{margin:0 0 10px;color:var(--dim);font-size:13px}
.wn-t{margin:14px 0 4px;font-size:12px;font-weight:800;color:var(--dim)}
.wn-l{border-top:1px solid var(--line)}
.wn .wn-r{display:flex;width:100%;gap:10px;align-items:center;text-align:left;background:none!important;border:0;border-bottom:1px solid var(--line)!important;border-radius:0;padding:10px 2px;font-weight:600}
.wn .wn-r:hover{background:var(--soft)!important}.wn-r>span:not(.ic){flex:1;min-width:0}.wn-r b{display:block;font-size:14.5px;font-weight:700;margin:0;color:var(--ink)}.wn-r small{display:block;margin:0;font-size:12px;font-weight:500;color:var(--dim);line-height:1.45}
.wn-r em{flex:none;font-style:normal;font-size:12px;color:var(--dim);font-weight:700}.wn-r .ic{flex:none;width:30px;height:30px;border-radius:9px;display:grid;place-items:center;background:var(--soft);color:var(--a)}
.wn .wn-j{display:block;width:100%;text-align:left;background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:11px 13px;margin:0 0 9px;font-weight:600}
.wn .wn-j:hover{border-color:var(--a)}
.wn-j .r1{display:flex;align-items:baseline;gap:8px}.wn-j .r1 b{font-size:21px;font-weight:800;margin:0;color:var(--ink)}.wn-j .r1 span{color:var(--dim);font-size:13px}.wn-j .r1 i{margin-left:auto;font-style:normal;font-size:11.5px;font-weight:800;color:var(--a)}
.wn-j .r2{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:7px 0 5px}.wn-j .r2 u{text-decoration:none;display:inline-flex;align-items:center;gap:3px;color:var(--dim);font-size:12px;font-weight:700}
.wn-ln{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:7px;color:#fff;font-size:12px;font-weight:800;line-height:1.3}
.wn-j .r3{color:var(--dim);font-size:12.5px;font-weight:500}.wn .wn-j .r3 b{display:inline!important;color:var(--ink);font-weight:700;font-size:12.5px;margin:0}
.wn-map{position:relative;border-radius:14px;overflow:hidden;border:1px solid var(--line);margin:0 0 10px;touch-action:none}.wn-map canvas{display:block;width:100%;height:100%;cursor:grab}
.wn-zm{position:absolute;right:8px;bottom:8px;display:grid;gap:6px}.wn .wn-zm button{width:36px;height:36px;padding:0;border-radius:50%;background:#fffffff0;color:#18202b;border:1px solid #cfd5dd;font-size:18px}
.wn-s{list-style:none;margin:0;padding:0;color:var(--ink)}.wn-s li{position:relative;padding:0 0 14px 40px;min-height:36px}.wn-s li::before{content:"";position:absolute;left:13px;top:26px;bottom:-4px;width:5px;border-radius:3px;background:var(--c,#0b9c94)}.wn-s li.w::before{background:repeating-linear-gradient(var(--c) 0 5px,transparent 5px 10px)}.wn-s li:last-child::before{display:none}
.wn-s .ic{position:absolute;left:0;top:0;width:31px;height:31px;border-radius:50%;display:grid;place-items:center;color:#fff;background:var(--c)}
.wn-s b{display:block;font-size:14.5px;font-weight:800;margin:0;color:var(--ink)}.wn-s small{display:block;margin:1px 0 0;font-size:12.5px;color:var(--dim);line-height:1.5}.wn-s .tm{color:var(--ink);font-weight:800}
.wn-s details{margin-top:3px;font-size:12.5px;color:var(--dim)}.wn-s summary{cursor:pointer}.wn-s details div{padding:2px 0 2px 2px;display:flex;gap:7px;align-items:center}
.wn-wait{display:flex;align-items:center;gap:10px;padding:20px 4px;color:var(--dim)}.wn-wait i{width:20px;height:20px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--a);animation:wnsp 1s linear infinite}@keyframes wnsp{to{transform:rotate(1turn)}}
.wn-sw{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 2px;border-bottom:1px solid var(--line)}.wn .wn-sw button{min-width:64px;border-radius:999px;padding:7px 12px}.wn .wn-sw button[aria-pressed=true]{background:var(--a);color:#fff;border-color:transparent}
.wn-now{background:var(--card);border:1.5px solid var(--a);border-radius:14px;padding:11px 13px;margin:0 0 12px}.wn-now b{display:block;font-size:15px;color:var(--ink);margin:0}.wn-now small{display:block;color:var(--dim);margin:2px 0 8px}.wn-now div{display:flex;gap:7px;flex-wrap:wrap}
#wn-panel{position:fixed;z-index:31;top:var(--oka-top,64px);right:16px;width:372px;max-width:calc(100% - 20px);max-height:calc(100% - var(--oka-top,64px) - 16px);overflow:auto;overscroll-behavior:contain;padding:14px 16px 16px;background:var(--oka-ink-a,#0e141de6);border:1px solid var(--oka-line,#ffffff22);border-radius:16px;box-shadow:0 12px 36px rgba(0,0,0,.42);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
#wn-panel[hidden],#wn-hud[hidden],#wn-btn[hidden]{display:none!important}
#wn-hud{position:fixed;z-index:30;top:var(--oka-rtop,64px);right:16px;width:300px;background:var(--oka-ink-a,#0e141de6);border:1px solid var(--oka-line,#ffffff22);border-radius:16px;box-shadow:0 12px 36px rgba(0,0,0,.42);overflow:hidden;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
#wn-hud .t{display:flex;gap:11px;align-items:center;padding:11px 13px;background:#0b7f78;color:#fff}#wn-hud .t.ride{background:var(--c)}#wn-hud .t>i{flex:none;width:44px;height:44px;display:grid;place-items:center}#wn-hud .t b{display:block;font-size:20px;line-height:1.2;font-weight:800;color:#fff}#wn-hud .t span{display:block;font-size:13px;font-weight:600;line-height:1.4;color:#ffffffe8}
#wn-hud .n{padding:8px 13px;font-size:13px;border-bottom:1px solid var(--line);color:var(--ink)}#wn-hud .n b{color:var(--ink)}#wn-hud .n .cd{float:right;font-weight:800;color:var(--oka-led,#ffb43c)}
#wn-hud canvas{display:block;width:100%;height:168px;cursor:pointer}
#wn-hud .f{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px 10px 13px}#wn-hud .f span{flex:1 0 100%;min-width:0;font-size:12.5px;color:var(--dim);line-height:1.35}#wn-hud .f span b{color:var(--ink);font-size:14px}#wn-hud .f button{flex:1;padding:7px 9px;font-size:12px}
#wn-hud .f button[aria-pressed=false]{opacity:.6}
body.oka-phone-open #wn-hud{right:376px}body.life-drive #wn-hud{display:none}body.life-indoor #wn-hud{display:none}
body.oka-life #wn-panel{top:var(--oka-rtop)}
#wn-btn{background:#0b7f78!important;border-color:#19c3b8!important;color:#fff!important}
@media (max-width:720px){#wn-panel{left:8px;right:8px;width:auto;top:auto;bottom:8px;max-height:min(74vh,calc(100% - var(--oka-top,64px) - 16px))}
#wn-hud{left:8px;right:8px;width:auto;top:var(--oka-top,56px)}#wn-hud canvas{display:none}#wn-hud.map canvas{display:block;height:150px}#wn-hud .t{padding:8px 11px}#wn-hud .t>i{width:34px;height:34px}#wn-hud .t b{font-size:17px}#wn-hud .t span{font-size:12px}#wn-hud .n{padding:6px 11px}#wn-hud .f{padding:6px 8px 8px 11px}
body.oka-life #wn-hud{right:auto;width:calc(100% - 274px);min-width:200px}body.oka-life #wn-hud .f button[data-w=voice]{display:none}body.oka-sheet #wn-hud,body.wn-open #wn-hud{display:none}}
@media (max-width:520px){body.oka-life #wn-hud{top:var(--oka-rtop,56px);left:8px;right:8px;width:auto}}
@media (prefers-reduced-motion:reduce){.wn-wait i{animation-duration:3s}}`;

  function makeUI(){ const st = document.createElement("style"); st.id = "wn-css"; st.textContent = CSS; document.head.appendChild(st);
    const app = document.createElement("div"); app.className = "wn"; const panel = document.createElement("section"); panel.id = "wn-panel"; panel.className = "wn dark"; panel.hidden = true; panel.setAttribute("aria-label", "ナビ"); document.body.appendChild(panel);
    const hud = document.createElement("section"); hud.id = "wn-hud"; hud.className = "wn dark"; hud.hidden = true; hud.setAttribute("aria-label", "案内中"); document.body.appendChild(hud);
    let picking = null, scr = "home", mode = "all", curL = [], q = "", place = null, plan = null, sel = null, planning = null, cat = null, mapV = null, mapO = null, mapCv = null, mapT = 0, hudT = 0, hudCv = null, inLife = false, back = null;
    const open = () => !panel.hidden || !!(app.isConnected && app.closest("#life-shop") && !app.closest("#life-shop").hidden);
    const ic = (d) => '<span class="ic">' + svg(d, 18) + "</span>", IC = { sta:ICO.tram, bus:ICO.bus, home:"M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z", work:"M9 4h6v3h5v13H4V7h5zm2 2v1h2V6z", star:"M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z", clock:"M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm-1 4v6l5 3 1-1.7-4-2.3V7z", pin:ARW.stop, shop:"M4 4h16l1 6h-1v10H4V10H3zm3 8v5h5v-5z" };
    const icOf = (r) => r.icon ? IC[r.icon] : r.c === "sta" || r.c === 0 ? IC.sta : r.c === "bus" ? IC.bus : r.shop ? IC.shop : IC.pin;
    const subOf = (r) => { const s = shopInfo(r); return [r.lab, s && s.hours ? (s.open ? "営業中 " : "時間外 ") + s.hours : ""].filter(Boolean).join("・"); };
    const row = (r, i, k) => '<button type="button" class="wn-r" data-' + k + '="' + i + '">' + ic(icOf(r)) + "<span><b>" + esc(r.n) + "</b>" + (subOf(r) ? "<small>" + esc(subOf(r)) + "</small>" : "") + "</span><em>" + (r.d != null ? fmtD(r.d) : "") + "</em></button>";
    let list = [];
    const put = (h) => { app.innerHTML = h; mapCv = app.querySelector(".wn-map canvas"); if(mapCv) bindMap(mapCv); };
    const near = (L) => { const m = mePos(); return L.map(r => withD(r, m)); };
    function home(){ scr = "home"; mapV = null; const ex = near(extraPlaces()).filter(r => r.k), F = near(favs()), R = near(recents()).filter(r => !F.some(f => f.n === r.n)); list = [];
      const sec = (t, L) => { if(!L.length) return ""; const b = list.length; list.push(...L); return '<div class="wn-t">' + t + '</div><div class="wn-l">' + L.map((r, i) => row(r, b + i, "p")).join("") + "</div>"; };
      put(head(picking ? picking.title || "場所を選ぶ" : "ナビ", false) + (picking ? (picking.note ? '<p style="margin:0 0 10px;color:var(--dim);font-size:13px">' + esc(picking.note) + "</p>" : "") : G1 ? nowCard() : "") + '<div class="wn-q"><input type="search" placeholder="行き先を探す（例: 後楽園）" aria-label="行き先を探す" enterkeyhint="search" autocomplete="off" spellcheck="false" value="' + esc(q) + '"></div><div class="wn-res"></div>' +
        '<div class="wn-hm"><div class="wn-chips"><button type="button" data-a="map">地図で選ぶ</button>' + CATS.map((c, i) => '<button type="button" data-c="' + i + '">' + c[0] + "</button>").join("") + "</div>" + sec("よく行く所", ex) + sec("お気に入り", F) + sec("最近の行き先", R.slice(0, 6)) + sec("近くの駅・電停", category("sta").slice(0, 4)) +
        (picking ? "" : '<div class="wn-t">設定</div>' + sw("arrow", "道路の矢印", "出す", "消す") + sw("voice", "声の案内", "あり", "なし") + sw("headUp", "小さい地図の向き", "進む向き", "北が上")) + "</div>");
      const inp = app.querySelector("input"); inp.addEventListener("input", () => { q = inp.value; results(); }); inp.addEventListener("keydown", (e) => { e.stopPropagation(); if(e.key === "Enter"){ const b = app.querySelector(".wn-res [data-s]"); if(b){ e.preventDefault(); b.click(); } } else if(e.key === "Escape"){ inp.blur(); hide(); } }); inp.addEventListener("keyup", e => e.stopPropagation()); if(q) results(); }
    const head = (t, b) => '<div class="wn-h">' + (b ? '<button type="button" data-a="back" aria-label="戻る">‹ 戻る</button>' : "") + "<h3>" + esc(t) + "</h3>" + '<button type="button" data-a="close"' + (inLife ? " data-x" : "") + ">閉じる</button></div>";
    const sw = (k, t, a, b) => '<div class="wn-sw"><span>' + t + '</span><button type="button" data-o="' + k + '" aria-pressed="' + !!OPT[k] + '">' + (OPT[k] ? a : b) + "</button></div>";
    const nowCard = () => '<div class="wn-now"><b>' + esc(G1.dest.n) + " へ案内中</b><small>" + hhmm(G1.arr) + ' ごろ着く見込み</small><div><button type="button" data-a="cur">いまの行き方</button><button type="button" data-a="stop">案内をやめる</button></div></div>';
    let res = []; function results(){ const e = app.querySelector(".wn-res"), hm = app.querySelector(".wn-hm"); if(!e) return; if(!q.trim()){ e.innerHTML = ""; hm.hidden = false; return; } res = search(q); hm.hidden = true; e.innerHTML = '<div class="wn-l">' + (res.length ? res.slice(0, 25).map((r, i) => row(r, i, "s")).join("") : '<p style="color:var(--dim);margin:12px 2px">「' + esc(q) + "」は見つかりませんでした。別の言い方か、「地図で選ぶ」をためしてください。</p>") + "</div>"; }
    function catList(i){ scr = "cat"; cat = i; list = category(CATS[i][1]); put(head("近くの" + CATS[i][0], true) + '<div class="wn-l">' + list.map((r, k) => row(r, k, "p")).join("") + "</div>"); }
    // 行き方を調べて並べる
    let planT0 = 0; function choose(p){ if(picking){ const k = picking; hide(); try { k.cb(p); } catch(e){ console.warn("walknav pick", e); } return; } if(place !== p) mode = "all"; place = p; plan = null; sel = null; scr = "routes"; planT0 = performance.now(); const m = mePos(); drawRoutes(); const from = { name:"いまの場所", x:m.x, y:m.y, z:m.z, spot:extSpot(m), me:true }, to = { name:p.n, x:p.x, z:p.z, y:p.y, station:p.station, ext:p.ext }; TR = null;
      planning = true; run("plan", planSteps(from, to, {}), (r) => { planning = false; if(place !== p) return; plan = r; if(plan && plan.list){ plan.dest = p; tagJ(plan); } if(scr === "routes") drawRoutes();
        if(plan && plan.list && plan.list.length) run("refine", refineSteps(plan), (v) => { if(place !== p || scr !== "routes" || !v || !v.list || !v.list.length) return; v.dest = p; plan = v; tagJ(v); drawRoutes(); }, true); }, true); }
    // 西側から岡山駅へ: ゲームの岡山駅は西口が工事中なので、遠回りになる理由を書く
    const westNote = (P) => { const f = P.from, t = P.to, near = (q) => Math.abs(q.z + 60) < 900 && q.x > -1100 && q.x < 700; if(!f || !t || !near(f) || !(near(t) || t.station === "岡山")) return ""; const w = (q) => q.x < -165, tw = t.station === "岡山" ? false : w(t); if(w(f) === tw) return ""; return t.station === "岡山" ? "岡山駅の西口は工事中で通れないので、東口へ回ります。" : "岡山駅の中は、西口が工事中で通り抜けられません。駅の外を回ります。"; };
    function tagJ(P){ const L = P.list; if(!L.length) return; const mi = (f) => L.reduce((a, b) => f(b) < f(a) ? b : a); const T = new Map(), add = (j, t) => T.set(j, [...(T.get(j) || []), t]); const e = mi(j => j.arr), rd = L.filter(j => !j.walk); add(e, "いちばん早い"); if(rd.length > 1){ const w = rd.reduce((a, b) => b.walkT < a.walkT - 30 ? b : a); if(w !== e) add(w, "歩きが少ない"); const c = rd.reduce((a, b) => b.fare < a.fare ? b : a); if(c !== e && c !== w && rd.some(j => j.fare !== c.fare) && !L.some(j => j.walk && j.arr < c.arr + 900)) add(c, "安い"); } for(const j of L) j.tag = (T.get(j) || []).join("・") || (j.walk ? "歩くだけ" : j.rides.length === 1 && e.rides.length > 1 ? "乗り換えなし" : ""); }
    const chain = (j) => { if(j.walk) return "<u>" + svg(ICO.walk, 17) + dur(j.walkT) + "</u>"; const a = [], wk = (s) => { if(s > 40) a.push("<u>" + svg(ICO.walk, 15) + mins(s) + "</u>"); }; j.rides.forEach(r => { wk(r.walk); a.push('<span class="wn-ln" style="background:' + KC[r.T.kind] + '">' + svg(ICO[r.T.kind], 14, "#fff") + esc(shortLine(r)) + "</span>"); }); wk(j.egress); return a.join("<u>›</u>"); };
    const shortLine = (r) => r.T.kind === "bus" ? String(r.T.line).replace(/^(両備|岡電|宇野|中鉄)バス?\s*/, "$1 ").replace(/^(.{6,}?)[（(].*$/, "$1").slice(0, 14) : String(rideLn(r)).replace(/^山陽新幹線 /, "").slice(0, 14);
    const MODES = [["all", "すべて"], ["train", "電車"], ["tram", "路面電車"], ["bus", "バス"], ["walk", "歩き"]], listOf = () => !plan || !plan.list ? [] : mode === "all" ? plan.list : mode === "walk" ? plan.list.filter(j => j.walk) : plan.by && plan.by[mode] || [];
    const ltd = (j) => j.rides.some(r => r.T.kind === "jr" && /特急/.test(rideLn(r)));   // 特急券の値段は運賃に入れていない
    const fromW = (r) => r.from.me ? "このまま乗って行く" : "<b>" + hhmm(r.dep) + "発</b> " + esc(r.from.name) + (rideStand(r) ? " " + esc(rideStand(r)) + "番のりば" : "") + "から";
    function drawRoutes(){ const t = place.n; curL = listOf(); let h = head(t, true); const s = shopInfo(place); h += '<div class="wn-chips" style="margin:0 0 10px"><button type="button" data-a="fav">' + (isFav(place) ? "★ お気に入り" : "☆ お気に入りに入れる") + "</button>" + (host && host.car && host.car(place) ? '<button type="button" data-a="car">車で行く</button>' : "") + "</div>"; if(s && s.hours) h += '<p style="margin:0 0 10px;color:var(--dim);font-size:13px">' + (s.open ? "営業中" : "いまは時間外") + "・" + esc(s.hours) + "</p>";
      if(!plan) h += '<div class="wn-wait" role="status"><i></i><span>' + (ready ? "行き方を調べています" : "はじめての時は、街の道を調べるので少しかかります") + "</span></div>";
      else if(plan.err || !plan.list.length && !Object.values(plan.by || {}).some(L => L.length)) h += '<p style="color:var(--dim)">' + esc(plan.err || "行き方が見つかりませんでした。") + '</p><button type="button" data-a="again">もう一度調べる</button>';
      else { h += '<div class="wn-chips wn-md" role="group" aria-label="乗り物の種類">' + MODES.map(([k, w]) => '<button type="button" data-m="' + k + '" aria-pressed="' + (mode === k) + '">' + w + "</button>").join("") + "</div>";
        const n1 = (curL.find(j => !j.walk) || { rides:[] }).rides[0]; if(plan.night && n1) h += '<p class="wn-nt">きょうの便は終わりました。いちばん早い便は ' + hhmm(n1.dep) + " 発です。</p>";
        h += '<div class="wn-t" style="margin-top:0">' + (plan.ride ? hhmm(plan.t) + " に、いまの乗り物から" : hhmm(plan.t) + " に出る時の行き方") + "</div>" + (westNote(plan) ? '<p style="margin:0 0 10px;color:var(--dim);font-size:13px">' + westNote(plan) + "</p>" : ""); curL.forEach((j, i) => { const f = j.rides[0]; h += '<button type="button" class="wn-j" data-j="' + i + '"><div class="r1"><b>' + dur(j.arr - plan.t) + "</b><span>" + hhmm(j.arr) + " 着</span><i>" + esc(j.tag || "") + '</i></div><div class="r2">' + chain(j) + '</div><div class="r3">' + (f ? fromW(f) + "・" + (j.rides.length > 1 ? "乗り換え" + (j.rides.length - 1) + "回・" : "") + (j.fare ? j.fare.toLocaleString() + "円" + (ltd(j) ? "と特急券" : "") + "・" : "") + "歩き" + mins(j.walkT) + "分" : "歩く道のり " + fmtD(j.len || j.walkT * V_WALK)) + "</div></button>"; }); if(!curL.length) h += '<p style="color:var(--dim)">' + (mode === "walk" ? "歩いて行ける道がありません。" : "いまの時刻に、この乗り物だけで行く行き方はありません。") + "</p>"; else if(mode === "all" && !plan.list.some(j => !j.walk)) h += '<p style="color:var(--dim);font-size:13px">歩くより早い電車・バスは、いまの時刻にはありません。</p>'; h += '<button type="button" data-a="again">いまの時刻で調べ直す</button>'; }
      put(h); }
    // 1 つの行き方のくわしい案内
    function detail(j){ scr = "detail"; sel = j; const legs = legsOf(j, plan); sel.legs2 = legs; mapV = { x:0, z:0, m:3, rot:0 }; mapO = { legs, dest:place, scale:true }; put(head(dur(j.arr - plan.t) + "・" + hhmm(j.arr) + " 着", true) + '<div class="wn-map" style="height:190px"><canvas></canvas>' + zoomBtns() + '</div><div class="wn-steps"></div>' + (j.fare ? '<p class="wn-nt">運賃 ' + j.fare.toLocaleString() + "円（めやす）" + (ltd(j) ? "。特急券は別です。" : "") + "</p>" : "") + '<button type="button" class="go" data-a="start">この行き方で案内を始める</button>'); steps(legs, plan.t, app.querySelector(".wn-steps")); fitMap();
      let k = 0; const next = () => { if(sel !== j || !legs[k]){ return; } const l = legs[k++]; if(l.kind === "ride"){ l.line = rideLine(l.r); fitMap(); next(); return; } run("dpath", walkSteps(l.from, l.to), (p) => { if(sel !== j) return; if(p && p.pts){ l.path = p; l.man = manOf(p); l.t = p.t; let t = plan.t; for(const q of legs) t = q.kind === "walk" ? t + (q.t || 0) : Math.max(t, q.r.arr); j.arr = t; } if(scr === "detail"){ const h3 = app.querySelector(".wn-h h3"); if(h3) h3.textContent = dur(j.arr - plan.t) + "・" + hhmm(j.arr) + " 着"; const e = app.querySelector(".wn-steps"); if(e) steps(legs, plan.t, e); fitMap(); } next(); }, true); }; next(); }
    function legsOf(j, P){ const L = []; let prev = { snaps:P.from.snaps, n:"いまの場所" }; if(j.walk) return [{ kind:"walk", from:prev, to:{ snaps:P.to.snaps, dest:true, n:place.n }, t:j.walkT }]; j.rides.forEach((r, q) => { if(q === 0 ? !r.from.me : j.rides[q - 1].to !== r.from) L.push({ kind:"walk", from:prev, to:toSP(r), t:r.walk }); L.push({ kind:"ride", r }); prev = r.to; }); if(!P.to.ext) L.push({ kind:"walk", from:prev, to:{ snaps:P.to.snaps, dest:true, n:place.n }, t:j.egress }); return L; }
    function steps(legs, t0, e, cur){ let t = t0; const h = legs.map((l, k) => { const c = l.kind === "walk" ? KC.walk : KC[l.r.T.kind], cl = l.kind === "walk" ? "w" : ""; if(l.kind === "walk"){ const L = l.path ? l.path.L : (l.t || 0) * V_WALK, m = (l.man || []).slice(0, 14); const to = l.to.dest ? esc(l.to.n) : esc(spName(l.to)); const x = '<li class="' + cl + '" style="--c:' + c + '"><span class="ic">' + svg(ICO.walk, 18, "#fff") + "</span><b>" + to + " まで歩く</b><small>" + dur(l.path && l.path.t || l.t || L / V_WALK) + "・" + fmtD(L) + (l.to.kind === "bus" || l.to.kind === "tram" ? "・" + dirWord(l) : "") + "</small>" + (m.length ? "<details" + (cur === k ? " open" : "") + "><summary>曲がる所を見る</summary>" + m.map(v => "<div>" + svg(ARW[v.type] || ARW.straight, 15) + (v.s < 8 ? "すぐ " : fmtD(v.s) + "先 ") + (v.at ? esc(v.at) + "の所で " : "") + TW[v.type] + "</div>").join("") + "</details>" : "") + "</li>"; t += l.t || 0; return x; }
        const r = l.r, n = r.j - r.i, w = Math.max(0, r.dep - t), via = r.T.calls.slice(r.i + 1, r.j).filter(q => q.sp); t = r.arr; return '<li style="--c:' + c + '"><span class="ic">' + svg(ICO[r.T.kind], 18, "#fff") + '</span><b>' + esc(rideLn(r)) + " " + esc(rideDest(r)) + '行き</b><small>' + (r.from.me ? "このまま乗って行く" : '<span class="tm">' + hhmm(r.dep) + "発</span> " + esc(spName(toSP(r))) + (w > 50 ? "（" + dur(w) + "待つ）" : "")) + '</small><small><span class="tm">' + hhmm(r.arr) + "着</span> " + esc(spName(r.to).replace(/ [0-9・]+番のりば$/, "")) + "で降りる（" + n + (r.T.kind === "bus" || r.T.kind === "tram" ? n < 10 ? "つ目" : "番目" : "駅目") + (r.fare ? "・" + r.fare.toLocaleString() + "円" : "") + "）</small>" + (via.length ? "<details><summary>途中の" + (r.T.kind === "jr" || r.T.kind === "hs" ? "駅" : "停留所") + " " + via.length + "</summary>" + via.map(q => "<div>" + hhmm(q.arr) + " " + esc(q.sp.name) + "</div>").join("") + "</details>" : "") + "</li>"; }).join(""); e.innerHTML = '<ol class="wn-s">' + h + '<li style="--c:#ff3d8b"><span class="ic">' + svg(ARW.flag, 17, "#fff") + "</span><b>" + esc((cur != null ? G1.dest : place).n) + "</b><small>" + hhmm(cur != null ? G1.arr : sel.arr) + " ごろ着く</small></li></ol>"; }
    // 乗り場がどちらにあるか（いまの場所から見た方角）
    function dirWord(l){ const a = l.path ? l.path.pts[0] : null, b = l.to; if(!a) return ""; const d = Math.atan2(b.x - a[0], -(b.z - a[2])) / Math.PI * 4; return ["北", "北東", "東", "南東", "南", "南西", "西", "北西"][((Math.round(d) % 8) + 8) % 8] + "の方"; }
    function current(){ if(!G1) return home(); scr = "cur"; place = G1.dest; mapV = { x:0, z:0, m:3, rot:0 }; mapO = { get legs(){ return G1 ? G1.legs : []; }, get i(){ return G1 ? G1.i : null; }, get prog(){ return G1 ? G1.prog : 0; }, dest:G1.dest, scale:true }; put(head(G1.dest.n + " へ", true) + '<div class="wn-map" style="height:230px"><canvas></canvas>' + zoomBtns() + '</div><div class="wn-steps"></div><div class="wn-chips"><button type="button" data-a="re">いまの場所から調べ直す</button><button type="button" data-a="stop">案内をやめる</button></div>'); steps(G1.legs, G1.t0, app.querySelector(".wn-steps"), G1.i); fitMap(); }
    const zoomBtns = () => '<div class="wn-zm"><button type="button" data-z="-1" aria-label="地図を大きく">＋</button><button type="button" data-z="1" aria-label="地図を小さく">−</button><button type="button" data-z="0" aria-label="いまの場所">◎</button></div>';
    function fitMap(){ if(!mapCv || !mapV) return; size(mapCv); const P = []; for(const l of mapO.legs || []){ if(l.path) for(const p of l.path.pts) P.push([p[0], p[2]]); if(l.line) for(const p of l.line) P.push(p); if(l.kind === "ride") P.push([l.r.from.x, l.r.from.z], [l.r.to.x, l.r.to.z]); } const m = mePos(); P.push([m.x, m.z]); if(place && !place.ext) P.push([place.x, place.z]); const d = mapCv._d; fit(mapV, P, mapCv.width / d, mapCv.height / d, 34); mapT = 0; }
    function pickMap(){ scr = "map"; const m = mePos(); mapV = { x:m.x, z:m.z, m:2.2, rot:0 }; mapO = { scale:true, pick:null, get legs(){ return G1 ? G1.legs : null; }, get i(){ return G1 ? G1.i : null; }, get prog(){ return G1 ? G1.prog : 0; } }; put(head("地図で選ぶ", true) + '<div class="wn-map" style="height:' + (innerHeight > 620 ? 380 : 260) + 'px"><canvas></canvas>' + zoomBtns() + '</div><p class="wn-pk" style="margin:0 0 8px;color:var(--dim)">行きたい所を押してください。動かす・つまむ・ホイールで見る所を変えられます。</p>'); size(mapCv); }
    const size = (cv) => { const r = cv.parentElement.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(80, Math.round((cv.id === "wn-mini" ? cv.clientWidth : r.width) || 300)), h = Math.max(60, Math.round((cv.id === "wn-mini" ? cv.clientHeight : r.height) || 170)); if(cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)){ cv.width = Math.round(w * d); cv.height = Math.round(h * d); } cv._d = d; };
    function bindMap(cv){ const P = new Map(); let mv = 0, pd = 0; const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.addEventListener("pointerdown", (e) => { P.set(e.pointerId, pos(e)); mv = P.size > 1 ? 99 : 0; try { cv.setPointerCapture(e.pointerId); } catch(_){} if(P.size === 2){ const [a, b] = [...P.values()]; pd = hyp(a[0] - b[0], a[1] - b[1]); } });
      cv.addEventListener("pointermove", (e) => { const a = P.get(e.pointerId); if(!a || !mapV) return; const b = pos(e); if(P.size === 1){ mapV.x -= (b[0] - a[0]) * mapV.m; mapV.z -= (b[1] - a[1]) * mapV.m; mv += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); } P.set(e.pointerId, b); if(P.size === 2){ const [p, q2] = [...P.values()], d = hyp(p[0] - q2[0], p[1] - q2[1]); if(pd > 10) mapV.m = bound(mapV.m * pd / Math.max(10, d), 0.4, 400); pd = d; } mapT = 0; });
      const up = (e, tap) => { const a = P.get(e.pointerId); P.delete(e.pointerId); pd = 0; if(tap && a && mv < 7 && scr === "map"){ const [x, z] = unX(mapV, a[0], a[1]); const s = nameAt(x, z), t = hyp(s.x - x, s.z - z) < Math.max(12, 16 * mapV.m) ? s : { ...nameAt(x, z), n:nameAt(x, z).lab === "地図で選んだ場所" ? nameAt(x, z).n : nameAt(x, z).n + "の近く", x, z, station:undefined, ext:undefined, lab:"地図で選んだ場所", y:undefined }; mapO.pick = t; list = [withD(t, mePos())]; const k = app.querySelector(".wn-pk"); k.innerHTML = '<div class="wn-l">' + row(list[0], 0, "p") + '</div><button type="button" class="go" style="margin-top:8px" data-p="0">' + (picking ? "ここにする" : "ここへの行き方") + '</button>'; mapT = 0; } };
      cv.addEventListener("pointerup", (e) => up(e, true)); cv.addEventListener("pointercancel", (e) => up(e, false)); cv.addEventListener("wheel", (e) => { e.preventDefault(); e.stopPropagation(); if(mapV){ mapV.m = bound(mapV.m * (e.deltaY > 0 ? 1.25 : 0.8), 0.4, 400); mapT = 0; } }, { passive:false }); }
    app.addEventListener("click", (e) => { const t = e.target.closest("button"); if(!t || !app.contains(t)) return; const d = t.dataset; if(d.z !== undefined){ e.stopPropagation(); if(+d.z) mapV.m = bound(mapV.m * (+d.z > 0 ? 1.6 : 0.625), 0.4, 400); else { const m = mePos(); mapV.x = m.x; mapV.z = m.z; mapV.m = Math.min(mapV.m, 1.6); } mapT = 0; return; }
      if(d.s !== undefined){ q = ""; back = "home"; choose(res[+d.s]); } else if(d.p !== undefined){ back = scr === "cat" ? "cat" : scr === "map" ? "map" : "home"; choose(list[+d.p]); } else if(d.c !== undefined) catList(+d.c); else if(d.j !== undefined) detail(curL[+d.j]); else if(d.m){ mode = d.m; drawRoutes(); } else if(d.o){ setOpt(d.o, !OPT[d.o]); Arrows.dirty(); t.setAttribute("aria-pressed", !!OPT[d.o]); home(); }
      else if(d.a === "close"){ e.stopPropagation(); hide(); } else if(d.a === "back") goBack(); else if(d.a === "map") pickMap(); else if(d.a === "again") choose(place); else if(d.a === "fav"){ toggleFav(place); drawRoutes(); } else if(d.a === "start"){ plan.mode = mode; startJ(sel, plan); hide(); } else if(d.a === "stop"){ stop("案内をやめました。"); home(); } else if(d.a === "cur") current(); else if(d.a === "re"){ back = "home"; choose(G1.dest); } else if(d.a === "car"){ hide(); host.goCar(place); } });
    function goBack(){ cancel("plan"); cancel("refine"); cancel("dpath"); if(scr === "detail"){ scr = "routes"; sel = null; drawRoutes(); } else if(scr === "routes" && back === "cat") catList(cat); else if(scr === "routes" && back === "map") pickMap(); else home(); }
    function show(o){ loadPOI(); loadData(); warm(true); inLife = !!(host && host.mount); if(inLife){ app.className = "wn"; host.mount(app); } else { app.className = ""; panel.appendChild(app); panel.hidden = false; } document.body.classList.add("wn-open"); picking = o && o.pick || null; if(picking){ q = ""; home(); } else if(o && o.dest){ back = "home"; choose(o.dest); } else if(o && o.cur) current(); else home(); try { document.exitPointerLock && document.exitPointerLock(); } catch(e){} hudT = 0; }
    function hide(){ picking = null; panel.hidden = true; if(inLife && host.unmount) host.unmount(); document.body.classList.remove("wn-open"); cancel("plan"); cancel("refine"); cancel("dpath"); planning = false; if(scr === "routes" && !plan) scr = "home"; hudT = 0; }
    /* 案内中の小さな板 */
    hud.addEventListener("click", (e) => { const t = e.target.closest("[data-w]"); if(!t) return; const k = t.dataset.w; if(k === "arrow" || k === "voice"){ setOpt(k, !OPT[k]); Arrows.dirty(); lastHud = ""; } else if(k === "map"){ if(innerWidth <= 720) hud.classList.toggle("map"); else show({ cur:true }); } else if(k === "stop") stop("案内をやめました。"); hudDraw(true); });
    function hudInfo(){ const g = G1, l = g.legs[g.i], W = N().W; if(!l) return null; const nr = g.legs.slice(g.i).find(q => q.kind === "ride"); let o = { icon:ARW.straight, big:"", sub:"", c:"#0b7f78", next:"" }; if(g.replanning) return { ...o, icon:ARW.straight, big:"調べ直しています", sub:"そのまま少しお待ちください" };
      if(l.kind === "walk"){ const to = l.to.dest ? g.dest.n : spName(l.to); if(!l.path) return { ...o, big:l.fail ? "道が見つかりません" : "道を調べています", sub:to + " まで" }; const rem = Math.max(0, l.path.L - g.prog), m = (l.man || []).find(v => v.s + (v.len || 0) > g.prog + 1.5), d = m ? m.s - g.prog : rem, pt = at(l.path, Math.min(l.path.L, g.prog + 7)), me = mePos(), rel = angd(Math.atan2(pt[0] - me.x, pt[2] - me.z) - W.yaw);
        if(Math.abs(rel) > 2.0 && !W.car && rem > 8){ o.icon = ARW.uturn; o.big = "向きが逆です"; o.sub = (rel > 0 ? "左" : "右") + "へふり返って進みます"; } else if(m && (d < 60 || m.type === "cross" || m.type === "up" || m.type === "down") && d < 90){ o.icon = ARW[m.type]; o.big = d < 6 ? TW[m.type] : fmtD(Math.max(10, d)) + "先"; o.sub = (m.at ? m.at + "の所で" : "") + TW[m.type]; } else { o.icon = m || rem > 25 ? ARW.straight : ARW.flag; o.big = rem < 25 ? "まもなく" : fmtD(m ? d : rem); o.sub = rem < 4 && !W.car && (l.to.kind === "bus" || l.to.kind === "tram") && onRoad(me) ? "車道にいます。札の下まで進んでください" : rem < 25 ? to + "です" : m ? "まっすぐ進みます" : to + " まで"; }
        o.rem = "あと " + fmtD(rem) + "・" + mins(l.path.t ? l.path.t * rem / Math.max(1, l.path.L) : rem / 1.35) + "分歩く"; if(nr) o.next = nr.r; o.to = to; return o; }
      const r = l.r; o.c = KC[r.T.kind]; o.ride = true; if(!l.on){ const w = r.dep - now(), a = (r.arr0 || r.dep) - now(); o.icon = ICO[r.T.kind]; const c = W.car ? { st:"none" } : carState(r), bus = r.T.kind === "bus" ? "バス" : "電車", dm = c.d !== undefined ? (c.d < 1000 ? Math.max(10, Math.round(c.d / 10) * 10) + "m" : (c.d / 1000).toFixed(1) + "km") : "", cnt = "あと " + (w < 100 ? Math.max(0, Math.round(w / 5) * 5) + "秒" : dur(w));
        o.big = c.st === "stop" ? (g.said.has("here") ? "まもなく発車" : bus + "が着きました") : c.st === "run" ? (c.jam && c.d < 1500 ? "遅れています" : c.d < 450 ? "まもなく来ます" : w < 45 ? "向かっています" : cnt) : w >= 20 ? cnt : r.T.tl && w > -20 ? "まもなく来ます" : w > -20 ? "予定の時刻です" : "遅れています"; o.sub = hhmm(r.dep) + "発 " + rideLn(r) + " " + rideDest(r) + "行き"; o.rem = "ここで待ちます: " + r.from.name + (rideStand(r) ? " " + rideStand(r) + "番のりば" : ""); if(c.st === "run" && c.d < 3000) o.rem = bus + "は約" + dm + "手前" + (c.jam ? "で止まっています" : "です"); else if(c.st === "stop") o.rem = c.far > 25 && !r.T.tl ? bus + "は約" + Math.round(c.far / 5) * 5 + "m先に停まっています" : g.said.has("here") ? "扉が閉まります" : "扉が開くのを待ってください"; else if(c.st === "none" && w < 20 && !r.T.tl) o.rem = bus + "はまだ近くに来ていません"; if(c.st === "passed"){ o.big = "発車しました"; o.rem = "次の行き方を調べます"; return o; }
        if(c.st === "here"){ o.big = r.T.kind === "bus" ? "バスが来ています" : "電車が来ています"; o.rem = (r.T.kind === "bus" ? "中の扉から" : "開いている扉から") + "乗ってください" + (w >= 20 ? "・発車まで" + (w < 100 ? Math.round(w / 5) * 5 + "秒" : dur(w)) : "・まもなく発車"); return o; } if(!W.car && g.said.has("here") && w < 20 && c.st !== "run" && c.st !== "stop"){ o.big = "発車しました"; o.rem = "次の行き方を調べます"; return o; } if(!W.car && (r.from.kind === "bus" || r.from.kind === "tram")){ const me = mePos(); if(onRoad(me) && hyp(me.x - r.from.x, me.z - r.from.z) > 1.4) o.rem = "車道にいます。" + r.from.name + "の札の下で待ってください"; } return o; }
      o.icon = ICO[r.T.kind]; const L = g.left || 0; o.big = L <= 0 ? "ここで降ります" : L === 1 ? "次で降ります" : "あと " + L + (r.T.kind === "jr" || r.T.kind === "hs" ? "駅" : "つ"); o.sub = r.to.name + " で降りる（" + hhmm(r.arr) + "着）"; o.rem = g.nextStop ? "次は " + g.nextStop : ""; const n2 = g.legs.slice(g.i + 1).find(q => q.kind === "ride"); if(n2) o.next = n2.r; return o; }
    function hudDraw(force){ const g = G1; if(!g || g.pause || host && host.indoor && host.indoor()){ if(!hud.hidden) hud.hidden = true; return; } if(hud.hidden){ hud.hidden = false; force = true; } const o = hudInfo(); if(!o) return; const n = o.next, cd = n ? n.dep - now() : 0; const key = JSON.stringify([o.big, o.sub, o.rem, o.icon.length, n && [n.dep | 0, rideDest(n), mins(cd)], hhmm(g.arr), OPT.arrow, OPT.voice]);
      if(key !== lastHud){ lastHud = key; const h = '<div class="t' + (o.ride ? " ride" : "") + '" style="--c:' + o.c + '"><i>' + svg(o.icon, 38, "#fff") + "</i><div><b>" + esc(o.big) + "</b><span>" + esc(o.sub) + "</span></div></div>" + (n ? '<div class="n"><span class="cd">' + (cd < -15 ? "発車ずみ" : cd < 45 ? "まもなく" : "あと" + dur(cd)) + '</span><b><span class="wn-ln" style="background:' + KC[n.T.kind] + '">' + hhmm(n.dep) + "発</span></b> " + esc(rideDest(n)) + "行き<br>" + esc(n.from.name) + (rideStand(n) ? " " + esc(rideStand(n)) + "番のりば" : "") + "</div>" : "");
        let a = hud.firstElementChild; if(!a || !a.classList.contains("a")){ hud.innerHTML = '<div class="a" role="status"></div><canvas id="wn-mini" data-w="map" title="地図と行き方を見る"></canvas><div class="f"><span></span><button type="button" data-w="arrow"></button><button type="button" data-w="voice"></button><button type="button" data-w="map">地図</button><button type="button" data-w="stop">やめる</button></div>'; a = hud.firstElementChild; hudCv = hud.querySelector("canvas"); } a.innerHTML = h; const f = hud.querySelector(".f"); f.firstElementChild.innerHTML = "<b>" + hhmm(g.arr) + "着</b><br>" + esc(o.rem || ""); const b1 = f.querySelector("[data-w=arrow]"), b2 = f.querySelector("[data-w=voice]"); b1.textContent = "矢印"; b1.title = "道路の矢印を出す・消す"; b1.setAttribute("aria-pressed", !!OPT.arrow); b1.setAttribute("aria-label", "道路の矢印"); b2.textContent = "声"; b2.setAttribute("aria-pressed", !!OPT.voice); b2.setAttribute("aria-label", "声の案内"); }
      if(hudCv && hudCv.clientHeight > 20){ size(hudCv); const m = mePos(), W = N().W, v = hud._v || (hud._v = { m:0.9 }); v.x = m.x; v.z = m.z; const l = g.legs[g.i]; v.m = W.car ? 4 : 0.85; let y = W.yaw; if(W.car && W.car.line){ const p = W.car.line.dir; if(p) y = Math.atan2(p.x, p.z); } v.rot = OPT.headUp ? y - Math.PI : 0; const miss = drawMap(hudCv, v, { legs:g.legs, i:g.i, prog:g.prog, dest:g.dest, low:OPT.headUp }); if(miss) hudT = 0.12; } }
    function tick(dt){ const vis = open(); mapT -= dt; if(vis && mapCv && mapCv.isConnected && mapV && mapT <= 0){ size(mapCv); const miss = drawMap(mapCv, mapV, mapO); mapT = miss ? 0.1 : 0.5; } hudT -= dt; if(hudT <= 0){ hudT = G1 ? 0.22 : 0.6; hudDraw(false); } const st = app.querySelector(".wn-wait span"); if(vis && st && !plan && performance.now() - planT0 > 900 && ready && st.textContent.startsWith("はじめて")) st.textContent = "行き方を調べています"; if(!vis && document.body.classList.contains("wn-open")) document.body.classList.remove("wn-open"); }
    return { show, hide, tick, sync(){ lastHud = ""; hudT = 0; if(open() && scr === "cur"){ if(G1){ const e = app.querySelector(".wn-steps"); if(e) steps(G1.legs, G1.t0, e, G1.i); } else home(); } }, refresh(){ if(open() && scr === "home" && !q) home(); }, get open(){ return open(); }, toggle(o){ if(open()) hide(); else show(o); }, hudInfo, get scr(){ return scr; }, get plan(){ return plan; }, get maps(){ return { cv:mapCv, v:mapV, o:mapO, hud:hudCv }; }, app, detail, choose }; }

  /* ================= 入口 ================= */
  let warmed = false, warmT = 0, btn = null;
  // 下ごしらえ（道の網とのりばのつなぎ目）。開いた時にすぐ調べられるよう、歩き始めて少したったら裏で少しずつ
  function warm(ur){ if(warmed) return; warmed = true; loadData(); run("warm", (function*(){ if(!(yield* dataSteps())){ warmed = false; warmT = -20; return; } yield* graphSteps(); if(!ready) return; const list = yield* tripsSteps(2 * 3600); yield* netSteps(list); for(const s of SP) if(!s.ext) yield* spLinksSteps(s); })(), null, ur); }
  function init(){ ui = makeUI(); const p = $("walk-panel"), v = $("walk-view"); btn = document.createElement("button"); btn.type = "button"; btn.id = "wn-btn"; btn.textContent = "ナビ [L]"; btn.title = "行き先への行き方を調べて案内する（L）"; btn.addEventListener("click", () => open()); if(p && v) p.insertBefore(btn, v);
    const q = $("walk-quick"); if(q){ const b = document.createElement("button"); b.type = "button"; b.textContent = "ナビ"; b.id = "wn-qbtn"; b.addEventListener("click", () => open()); q.appendChild(b); }
    addEventListener("keydown", (e) => { if(!N().ready || e.repeat || e.altKey || e.metaKey || e.ctrlKey || typing() || ["SELECT", "INPUT", "TEXTAREA"].includes(e.target && e.target.tagName)) return; const k = e.key.toLowerCase(); if(k === "l" && !(host && host.blocked && host.blocked())){ e.preventDefault(); open(); } else if(k === "r" && G1){ setOpt("arrow", !OPT.arrow); Arrows.dirty(); lastHud = ""; note(OPT.arrow ? "道路の矢印を出しました。" : "道路の矢印を消しました。", 2.5); } else if(k === "escape" && ui.open) ui.hide(); }); }
  // 行き先を渡すと、すぐに案内を始める（生活モードの「車で行く」など）。pref: walk = 歩き
  function go(d, pref, quiet){ if(!N().ready || !d) return; loadPOI(); loadData(); warm(true); const m = mePos(), from = { name:"いまの場所", x:m.x, y:m.y, z:m.z, spot:extSpot(m), me:true }, to = { name:d.n, x:d.x, z:d.z, y:d.y, station:d.station, ext:d.ext }; TR = null;
    run("go", planV(from, to), (r) => { if(!r || !r.list || !r.list.length){ note(r && r.err || d.n + " への行き方が見つかりませんでした。"); return; } r.dest = d; const j = pref === "walk" && r.list.find(q => q.walk) || r.list[0]; startJ(j, r); if(!quiet) note(d.n + " まで案内します。", 4); }, true); }
  // いまいる所の近くの、これから出る便（生活モードのスマホのホーム）
  function* boardSteps(n){ if(!(yield* dataSteps())) return null; if(!(yield* graphSteps())) return null; const m = mePos(), t = now(), L = yield* tripsSteps(3600), by = new Map(); for(const T of L) for(let i = 0; i < T.calls.length - 1; i++){ const c = T.calls[i], s = c.sp; if(!s || s.ext || !c.b || !(c.dep >= t - 5) || c.dep > t + 3600) continue; const d = hyp(s.x - m.x, s.z - m.z); if(d > (T.kind === "jr" || T.kind === "hs" ? 2500 : 1000)) continue;
        const k = s.name + (T.kind === "hs" ? "jr" : T.kind); let e = by.get(k); if(!e) by.set(k, e = { n:s.name, kn:T.kind === "tram" ? "電停" : T.kind === "bus" ? "バス停" : "駅", d, L:[] }); e.d = Math.min(e.d, d); if(!T.calls.slice(i + 1).some(q => q.a && q.sp)) continue; e.L.push({ dep:c.dep, line:String(lineAt(T, i)).replace(/^山陽新幹線 /, "").replace(/^\S*線 (?=特急|快速)/, "").replace(/ 普通$/, "").replace(/^(.{6,}?)[（(].*$/, "$1").slice(0, 14), dest:destAt(T, i), stand:standAt0(T, i) || s.stand, c:KC[T.kind] }); }
    const A = [...by.values()].filter(e => e.L.length).sort((a, b) => a.d - b.d); for(const e of A) e.L = e.L.sort((a, b) => a.dep - b.dep).slice(0, 3); return A.slice(0, n); }
  const board = (n, cb) => { if(N().ready) run("board", boardSteps(n), (r) => cb(Array.isArray(r) ? r : null)); };
  // 行き先のいちばん近くの、実際に立てる歩道の点。cb({ x, y, z } か null)
  const standAt = (d, cb) => { if(!N().ready) return cb(null); loadPOI(); loadData(); run("stand", (function*(){ if(!(yield* dataSteps())) return null; yield* graphSteps(); const L = yield* destSnaps({ x:d.x, z:d.z, y:d.y, station:d.station }); let b = null; for(const s of L) if(!b || s.cost < b.cost) b = s; if(!b) return null; const p = b.v !== undefined ? G.node.get(b.v) : b.pts[0]; return { x:p[0], y:p[1], z:p[2] }; })(), (r) => cb(r && r.x !== undefined ? r : null), true); };
  function open(o){ if(!N().ready){ return; } if(o && (o.dest || o.cur || o.pick)) ui.show(o); else ui.toggle(G1 ? { cur:true } : null); }
  function tick(dt, sdt){ if(!N().ready){ if(G1) stop(); return; } if(!ui) init(); frameMs += (Math.min(200, (sdt || dt) * 1000) - frameMs) * 0.1; warmT += dt; if(!warmed && warmT > (LITE ? 1e9 : 5)) warm(false);
    pump(); if(Tiles.left) Tiles.tick(ui.open ? 14 : 5); guideTick(sdt || dt); Arrows.tick(dt); ui.tick(dt); }
  // ナビで次に乗るバス（発車の 6 分前から）。buslive.js が必ず走らせる
  const wantBus = () => { const g = G1; if(!g) return null; for(let k = g.i; k < g.legs.length; k++){ const l = g.legs[k]; if(l.kind === "ride") return !l.on && l.r.T.bt != null && l.r.dep - now() < 360 ? l.r.T.bt : null; } return null; };
  return { tick, wantBus, open, go, board, standAt, stop, get guiding(){ return G1; }, get ui(){ return ui; }, get host(){ return host; }, set host(h){ host = h; }, search, OPT, setOpt, warm, planSteps, planV, refineSteps, graphSteps, legPathSteps, walkSteps, manOf, edgeSteps, snapSteps, tripsSteps, loadData, hhmm, fmtD, _:{ get jobs(){ return [curQ && curQ.name, ...Q.map(q => q.name)]; }, aheadSteps, unfold, edgeSteps, wetAt, originSnaps, rideLine, fit, setG(g){ G1 = g; }, nudge, clear8, get RB(){ return RB; }, set RB(v){ RB = v; }, Arrows, Tiles, drawMap, maneuvers, at, startJ, guideTick, refreshTrips, category, index, run, pump, get Q(){ return Q.length + (curQ ? 1 : 0); }, mePos, onTrip, KC, goalSteps, adoptSteps, edgeOf, walkLine, destSnaps, nearLine, skipOf, spBus, carState, carOf, destSteps, dpKey, sight, tidy, addEdge, Flood, nodeAt, lenOf, get DATA(){ return DATA; }, special, usable, deck, get G(){ return G; }, SP, step, step0, step2, spreadSteps, reachOf, onRail, get TR(){ return TR; }, liveTripsSteps, jrTripsSteps, netPathSteps, spSnapSteps, spLinksSteps, destSnaps, set TR(v){ TR = v; } } };
})();
