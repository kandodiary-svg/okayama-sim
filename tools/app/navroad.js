/* ================= v336: 車のナビの道探し（NavRoad）=================
   data/navroad.bin（tools/pipeline/nav_road.py。OSM の道を交差点で区切った「道 1 本 = 1 区間」の地図）の上で、王道のルートを選ぶ。
   以前は AI の車の車線のつながりで探していた。車線変更が無く、左折は左端・右折は右端の車線からしか出られないので、
   曲がりたい交差点で曲がれずに遠回りになっていた（例: 岡山駅東口 → 岡山城 が 4.1 km・曲がり 19 回）。
   ここでは、どの車線からでも交差点で曲がれるものとして道を選び、その後で「どの車線を走るか」を決めて線を引く。AI の車の動きは変えない。
   選び方: 時間（制限速度・曲がる・信号待ちの平均）に、細い道の走りにくさを足した重みが最も軽い道。広い道がほとんど同じ時間なら広い道、遠回りになるなら近い道。
   ※ 右左折禁止・時間帯の規制・渋滞・工事は元のデータに無いので考えない */
const NavRoad = (() => {
  const D2R = Math.PI / 180, F_BI = 1, F_LINK = 2, F_BRIDGE = 4, F_TUN = 8, F_RB = 16, F_NOLANE = 32;
  let D = null, NN = 0, NE = 0, nx, nz, X = null, loading = null, failed = false;
  const SPD = [30, 40, 50, 50, 60, 60];     // 制限速度（raiseLimits と同じ。住宅街・細い道・市道県道・県道・主要・国道）
  /* 重みの付け方（道の選び方ごと）。k = 種別ごとの走りにくさの倍率（住宅街・細い道・市道・県道・主要・国道）、nar = 幅 5.5m 未満の細い道の追加、tn = 曲がる手間の倍率 */
  const MODES = {
    std:   { k: [3.4, 2.6, 1.0, 1.0, 1.0, 1.0], nar: 1.25, tn: 1.2, dist: 0.12 },      // おすすめ: 時間がほとんど同じなら広い道。1 m ごとに 0.12 秒を足し、早くても大きく遠回りする道は選ばない
    mid:   { k: [2.1, 1.75, 1.0, 1.0, 1.0, 1.0], nar: 1.2, tn: 1.0, dist: 0.2 },       // おすすめが最短より 2 割以上長い時の、間の案（best が使う。画面には出さない）
    short: { k: [1.25, 1.1, 1.0, 1.0, 1.0, 1.0], nar: 1.12, tn: 0.6, dist: 0.2 },      // 距離優先
    wide:  { k: [5.0, 4.0, 1.25, 1.1, 1.0, 1.0], nar: 1.5, tn: 1.5, dist: 0.04 } };    // 広い道優先
  /* 読み込みは区切りながら進める（車を出した直後に 0.3 秒ほど止まらないように）。v345: 読み込み画面の間は大きく区切って早く終える（コマの遅い PC では、5ms ずつだと何十秒もかかっていた）。decode は一気に（試験用） */
  let rdy = false;
  function decode(j){ rdy = false; const it = decodeG(j); while(!it.next().done); return true; }
  function decodeSlow(j){ rdy = false; const it = decodeG(j); return new Promise((ok, ng) => { const go = () => { try { const t = performance.now(), n = window.__playReady ? 5 : 40; while(performance.now() - t < n) if(it.next().done){ ok(true); return; } setTimeout(go, 12); } catch(e){ ng(e); } }; go(); }); }
  function* decodeG(j){
    D = j; NN = j.id.length; NE = j.e.length; nx = new Float32Array(NN); nz = new Float32Array(NN); let x = 0, z = 0;
    for(let i = 0; i < NN; i++){ x += j.xy[i * 2]; z += j.xy[i * 2 + 1]; nx[i] = x / 10; nz[i] = z / 10; }
    const M = NE * 2;      // 向きのある区間: 2e = 前向き、2e+1 = 逆向き（通れない時は len=0）
    X = { M, from: new Int32Array(M).fill(-1), to: new Int32Array(M).fill(-1), len: new Float32Array(M), h0: new Float32Array(M), h1: new Float32Array(M), cls: new Uint8Array(M), wid: new Float32Array(M), nl: new Uint8Array(M), sig: new Float32Array(M), t: new Float32Array(M), fl: new Uint8Array(M), geo: new Array(NE), sigs: null, W: {}, deg: new Uint8Array(NN) };
    const outN = new Int32Array(NN + 1);
    for(let e = 0; e < NE; e++){ if(e % 400 === 399) yield;
      const q = j.e[e], p = [[nx[q[0]], nz[q[0]]]]; let gx = Math.round(nx[q[0]] * 10), gz = Math.round(nz[q[0]] * 10);
      for(let k = 0; k < q[9].length; k += 2){ gx += q[9][k]; gz += q[9][k + 1]; p.push([gx / 10, gz / 10]); }
      p.push([nx[q[1]], nz[q[1]]]); X.geo[e] = p; let L = 0; for(let k = 1; k < p.length; k++) L += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
      const hd = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), far = (P, d) => { let s = 0; for(let k = 1; k < P.length; k++){ const l = Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); if(s + l >= d){ const t = (d - s) / l; return [P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t]; } s += l; } return P[P.length - 1]; };
      const r = p.slice().reverse(), d0 = L > 24 ? 7 : 0, dd = Math.min(d0 ? 34 : 14, L), hs = hd(d0 ? far(p, d0) : p[0], far(p, dd)), he = hd(far(r, dd), d0 ? far(r, d0) : r[0]);      // 交差点の中の横ずれ（分離帯のある道と無い道のつなぎ目など）に引っぱられないよう、7m〜34m の間の向きを使う
      X.deg[q[0]]++; X.deg[q[1]]++;
      for(const s of [0, 1]){ const i = e * 2 + s; X.len[i] = L; X.cls[i] = q[2]; X.wid[i] = q[8] / 10; X.fl[i] = q[3];
        X.h0[i] = s ? he + Math.PI : hs; X.h1[i] = s ? hs + Math.PI : he;
        if(s && !(q[3] & F_BI)) continue; X.from[i] = q[s]; X.to[i] = q[1 - s]; X.nl[i] = q[6 + s]; outN[q[s] + 1]++; } }
    for(let i = 0; i < NN; i++) outN[i + 1] += outN[i]; X.o0 = outN; X.out = new Int32Array(outN[NN]); const f = outN.slice(0, NN);
    for(let i = 0; i < M; i++) if(X.from[i] >= 0) X.out[f[X.from[i]]++] = i;
    // 近い区間を探す升目（200m）
    X.bk = new Map(); const BS = 200; X.BS = BS;
    for(let e = 0; e < NE; e++){ if(e % 600 === 599) yield; const p = X.geo[e], seen = new Set(); for(let k = 1; k < p.length; k++){ const n = Math.max(1, Math.ceil(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]) / 60)); for(let u = 0; u <= n; u++){ const key = Math.floor((p[k - 1][0] + (p[k][0] - p[k - 1][0]) * u / n) / BS) * 4096 + Math.floor((p[k - 1][1] + (p[k][1] - p[k - 1][1]) * u / n) / BS); if(seen.has(key)) continue; seen.add(key); let a = X.bk.get(key); if(!a) X.bk.set(key, a = []); a.push(e); } } }
    X.idx = new Map(); for(let i = 0; i < NN; i++) X.idx.set(j.id[i], i);
    yield* linkG(); yield; weights(); yield; comps(); yield; X.gs = new Float64Array(M); X.pv = new Int32Array(M); X.stamp = new Uint32Array(M); X.run = 0; rdy = true;
    return true;
  }
  /* 車線（traffic.json）と結び付ける。X.lanes[向きのある区間] = その区間の車線の番号（右端から順）。信号（交差点の番号・現示）も車線から取る */
  function link(){ const it = linkG(); while(!it.next().done); }
  function* linkG(){
    X.lanes = new Array(X.M); X.sigs = new Array(X.M); X.linked = false; if(typeof Traffic === "undefined" || !Traffic.ready) return;
    const segs = Traffic.segs, by = new Map(), NL = Traffic.NL;
    for(let i = 0; i < NL; i++){ const g = segs[i]; const k = g.fr + ">" + g.node; let a = by.get(k); if(!a) by.set(k, a = []); a.push(i); }
    // 同じ 2 つの交差点の間に道が 2 本以上ある時（大きな道と裏の路地など）は、車線を形のいちばん近い道だけに付ける。道の形から大きく離れた車線は使わない
    const pair = new Map(); for(let i = 0; i < X.M; i++) if(X.from[i] >= 0){ const k = D.id[X.from[i]] + ">" + D.id[X.to[i]]; let a = pair.get(k); if(!a) pair.set(k, a = []); a.push(i); }
    const farOf = (l, i) => { const q = segs[l].P, g = X.geo[i >> 1]; let m = 0; for(let u = 1; u < 8; u++){ const h = Math.round((q.n - 1) * u / 8) * 3; m = Math.max(m, distGeo(g, q.P[h], q.P[h + 2])); } return m; };
    X.laneEdge = new Map(); let cnt = 0;
    for(const [key, E] of pair){ if(++cnt % 300 === 0) yield; const LL = by.get(key); if(!LL) continue; const got = new Map();
      for(const l of LL){ let bi = -1, bd = 1e9; for(const i of E){ const d = LL.length === 1 && E.length === 1 ? 0 : farOf(l, i); if(d < bd){ bd = d; bi = i; } } if(E.length > 1 && bd > Math.max(13, X.wid[bi] / 2 + 5)) continue; let a = got.get(bi); if(!a) got.set(bi, a = []); a.push([l, bd]); }
      for(const [i, A] of got){ const lim = Math.max(13, X.wid[i] / 2 + 5); let ok = A.filter((q) => q[1] <= lim); if(!ok.length) ok = [A.reduce((p, q) => q[1] < p[1] ? q : p)]; const L = ok.map((q) => q[0]); for(const l of L) X.laneEdge.set(l, i);
      // v337: 右折車線の手前で 2 つに切れている車線は、交差点に着く方だけを数える（手前の分は laneP でつなぐ）
      const E1 = L.filter((l) => !segs[l].mid); if(E1.length && E1.length < L.length){ L.length = 0; L.push(...E1); }
      L.sort((a, b) => segs[a].k - segs[b].k); X.lanes[i] = L; X.nl[i] = Math.max(1, L.length);
      const s = L.map((l) => segs[l].sig).find((q) => q); if(s) X.sigs[i] = { g: s.g, ph: s.ph }; } }
    X.linked = true;
  }
  /* 車線の線（手前で切れている車線は、手前の車線・つなぎとまとめて 1 本にする）。戻り { P: 形, off: 元の車線の始まりまでの長さ } */
  const LP = new Map();
  function laneP(l){ const segs = Traffic.segs, g = segs[l]; if(!g.pre) return { P: g.P, off: 0 }; let r = LP.get(l); if(r) return r;
    const pts = [], put = (P) => { for(let q = 0; q < P.n; q++){ const a = [P.P[q * 3], P.P[q * 3 + 1], P.P[q * 3 + 2]], e = pts[pts.length - 1]; if(!e || Math.hypot(a[0] - e[0], a[2] - e[2]) > 0.05) pts.push(a); } };
    put(segs[g.pre[0]].P); put(segs[g.pre[1]].P); const off = segs[g.pre[0]].P.len + segs[g.pre[1]].P.len; put(g.P);
    const n = pts.length, A = new Float32Array(n * 3), C = new Float32Array(n); pts.forEach((a, q) => { A.set(a, q * 3); if(q) C[q] = C[q - 1] + Math.hypot(a[0] - pts[q - 1][0], a[2] - pts[q - 1][2]); });
    r = { P: Object.assign({}, g.P, { P: A, C, n, len: C[n - 1] }), off }; LP.set(l, r); return r; }
  function distGeo(g, x, z){ let b = 1e18; for(let k = 1; k < g.length; k++){ const x0 = g[k - 1][0], z0 = g[k - 1][1], dx = g[k][0] - x0, dz = g[k][1] - z0, l = dx * dx + dz * dz; let t = l ? ((x - x0) * dx + (z - z0) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = (x0 + dx * t - x) ** 2 + (z0 + dz * t - z) ** 2; if(d < b) b = d; } return Math.sqrt(b); }
  const mid = (i) => { const p = X.geo[i >> 1]; let h = X.len[i] / 2; for(let k = 1; k < p.length; k++){ const l = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); if(h <= l){ const t = l ? h / l : 0; return [p[k - 1][0] + (p[k][0] - p[k - 1][0]) * t, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * t]; } h -= l; } return p[p.length - 1]; };
  /* 信号 1 つの待ち時間の平均（秒）。120 秒の周期のうち赤 r 秒なら、r²/(2×120) */
  function sigWait(s){ let G = s.ph ? 48 : 62; try { const I = S.scene && S.scene.isects && S.scene.isects[s.g]; if(I && I.phs && I.phs[s.ph] != null) G = I.phs[s.ph]; } catch(e){} const r = 120 - G; return r * r / 240 + 2; }
  const speedOf = (i) => { const c = X.cls[i]; return ((X.fl[i] & F_LINK) ? Math.min(40, SPD[c]) : SPD[c]) / 3.6 * (c >= 2 ? 0.88 : 0.8); };
  function weights(){
    for(let i = 0; i < X.M; i++){ if(X.from[i] < 0) continue; X.t[i] = X.len[i] / speedOf(i); X.sig[i] = X.sigs[i] ? sigWait(X.sigs[i]) : 0; }
    for(const m in MODES){ const q = MODES[m], w = X.W[m] = new Float32Array(X.M);
      for(let i = 0; i < X.M; i++){ if(X.from[i] < 0) continue; const c = X.cls[i]; let k = q.k[c];
        if(c <= 1){ const wd = X.wid[i]; if(wd < 2.6) k *= q.nar * 1.7; else if(wd < 5.5) k *= q.nar; else if(wd >= 9 && c === 1) k = 1 + (k - 1) * 0.5; }      // 広い「ふつうの道」は市道に近い扱い
        if(D.nf[X.to[i]] & 2) k *= 40;      // 車止めのある所へは入らない
        w[i] = X.t[i] * k + X.sig[i] + X.len[i] * q.dist; } }
  }
  const wrapA = (a) => { while(a > Math.PI) a -= 2 * Math.PI; while(a < -Math.PI) a += 2 * Math.PI; return a; };
  /* 曲がる角度（度）。正 = 左、負 = 右（x=東・z=南、yaw = atan2(x,z)） */
  const turnDeg = (a, b) => wrapA(X.h0[b] - X.h1[a]) / D2R;
  /* 曲がる時間（秒）と手間 */
  function turnCost(a, b, tn){
    const n = X.to[a]; if(X.deg[n] < 3) return 0; const th = turnDeg(a, b), at = Math.abs(th), ca = X.cls[a], cb = X.cls[b], sg = X.sigs[a] || (D.nf[n] & 1); let c = 0;
    if(at < 32){ if(!sg && ca <= 1){ let mx = 0; for(let q = X.o0[n]; q < X.o0[n + 1]; q++){ const o = X.out[q]; if(o !== b && X.cls[o] > mx) mx = X.cls[o]; } if(mx >= 2) c = 7; else c = 1.2; } return c; }   // 細い道から大きな道を横切る・細い道の交差点の一時停止
    if(th > 0) c = 4.5; else c = sg ? 9 : cb >= 2 || ca >= 2 ? 10 : 5.5;          // 左折・右折（右折は対向車を待つ）
    if(!sg && cb >= 2 && ca <= 1) c += 4;                                          // 信号の無い所から大きな道へ出る
    if(at > 125) c += 7;                                                            // 鋭く折り返す
    if(ca <= 1 && cb <= 1) c += 3.5;                                                // 細い道どうしで曲がる（くねくねを避ける）
    return c * tn;
  }
  /* 街の道のまとまり: いちばん大きい「行って戻れる」まとまりへ行ける区間・そこから来られる区間 */
  function comps(){
    const M = X.M, seed = (() => { let b = -1, bd = 1e18; for(let i = 0; i < M; i++) if(X.from[i] >= 0 && X.cls[i] >= 4){ const d = nx[X.from[i]] ** 2 + nz[X.from[i]] ** 2; if(d < bd){ bd = d; b = i; } } return b; })();
    const F = new Uint8Array(M), R = new Uint8Array(M), inn = Array.from({ length: NN }, () => []); for(let i = 0; i < M; i++) if(X.from[i] >= 0) inn[X.to[i]].push(i);
    let q = [seed]; F[seed] = 1; while(q.length){ const a = q.pop(); for(let k = X.o0[X.to[a]]; k < X.o0[X.to[a] + 1]; k++){ const b = X.out[k]; if(!F[b] && ((a ^ b) !== 1 || X.deg[X.to[a]] < 2)){ F[b] = 1; q.push(b); } } }
    q = [seed]; R[seed] = 1; while(q.length){ const b = q.pop(); for(const a of inn[X.from[b]]) if(!R[a] && ((a ^ b) !== 1 || X.deg[X.to[a]] < 2)){ R[a] = 1; q.push(a); } }
    X.canStart = R; X.canGoal = F; X.main = 0; for(let i = 0; i < M; i++) if(F[i] && R[i]) X.main++;
  }
  /* (x,z) に近い区間。戻り [{e, d, s: 前向きの始点からの距離, x, z, h: 前向きの向き}] を近い順 */
  function near(x, z, rmax){
    const out = [], BS = X.BS, r = Math.ceil(rmax / BS), ix = Math.floor(x / BS), iz = Math.floor(z / BS), seen = new Set();
    for(let a = ix - r; a <= ix + r; a++) for(let b = iz - r; b <= iz + r; b++) for(const e of X.bk.get(a * 4096 + b) || []){ if(seen.has(e)) continue; seen.add(e);
      const p = X.geo[e]; let bd = 1e18, bs = 0, bx = 0, bz = 0, bh = 0, acc = 0;
      for(let k = 1; k < p.length; k++){ const x0 = p[k - 1][0], z0 = p[k - 1][1], dx = p[k][0] - x0, dz = p[k][1] - z0, l = Math.hypot(dx, dz); let t = l > 1e-6 ? ((x - x0) * dx + (z - z0) * dz) / (l * l) : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = x0 + dx * t, qz = z0 + dz * t, d = (qx - x) ** 2 + (qz - z) ** 2; if(d < bd){ bd = d; bs = acc + l * t; bx = qx; bz = qz; bh = Math.atan2(dx, dz); } acc += l; }
      const d = Math.sqrt(bd); if(d <= rmax) out.push({ e, d, s: bs, x: bx, z: bz, h: bh }); }
    return out.sort((a, b) => a.d - b.d);
  }
  /* 出発の候補: 道の上なら、その道の「いまの向き」と「折り返した向き」（折り返しの手間つき）。道の外なら近い道の両方の向き */
  function starts(x, z, yaw, v){
    let L = near(x, z, 60); for(const r of [150, 400]) if(!L.some((q) => X.canStart[q.e * 2] || X.canStart[q.e * 2 + 1])) L = near(x, z, r);
    L = L.filter((q) => X.canStart[q.e * 2] || X.canStart[q.e * 2 + 1]); if(!L.length) return [];
    const half = (q) => Math.max(3.5, X.wid[q.e * 2] / 2 + 1), al = (q) => Math.cos(q.h - yaw), out = [];
    // 折り返しの手間を約 80 秒と見るのは、遠回りがほとんど増えずに（平均 16m）折り返しでの出発が 35% → 21% に減るため（130 組 × 両方の向き）
    // いま乗っている道: 幅の中にいて、向きがその道に沿っている（一方通行の道の反対の車線は別の区間なので、向きの合う方だけ）
    const on = L.filter((q) => q.d < half(q) && Math.abs(al(q)) > 0.5 && (al(q) > 0 || (X.fl[q.e * 2] & F_BI) || q.d < 3)).sort((a, b) => (a.d + (1 - Math.abs(al(a))) * 12) - (b.d + (1 - Math.abs(al(b))) * 12))[0];
    const push = (q, s, extra, ut) => { const i = q.e * 2 + s; if(X.from[i] < 0 || !X.canStart[i]) return; out.push({ i, s: s ? X.len[i] - q.s : q.s, d: q.d, x: q.x, z: q.z, c: q.d * 0.35 + extra, uturn: !!ut }); };
    if(on){ const f = al(on) > 0 ? 0 : 1; push(on, f, 0, false);
      const w = X.wid[on.e * 2], many = X.nl[on.e * 2 + f] >= 2; push(on, 1 - f, (v > 3 ? 100 : 78) + (w < 7.5 ? 22 : w < 10 ? 10 : 0) + (many ? 14 : 0), true);
      if(!out.length) for(const q of L.slice(0, 6)){ push(q, 0, 10, false); push(q, 1, 10, false); }
    } else { const d0 = L[0].d; for(const q of L.filter((q) => q.d < d0 + 25).slice(0, 6)) for(const s of [0, 1]){ const c = Math.cos(q.h + (s ? Math.PI : 0) - yaw); push(q, s, c < -0.3 ? 4 : 0, false); } }
    return out;
  }
  /* a → b の直線が大きな川（旭川・百間川など）の中心線をまたぐか。後楽園のような川に囲まれた目的地で、対岸の道に案内しないため */
  let RV = null, RL = null;
  const acrossRiver = (ax, az, bx, bz) => { if(!RV) RV = segsOf(D.riv); return across(RV, ax, az, bx, bz); }, acrossRail = (ax, az, bx, bz) => { if(!RL) RL = segsOf(D.rail); return across(RL, ax, az, bx, bz); };
  function segsOf(A){ const RV = []; for(const r of A || []){ let px = 0, pz = 0, q = null; for(let i = 0; i < r.length; i += 2){ px += r[i]; pz += r[i + 1]; const c = [px / 10, pz / 10]; if(q) RV.push([q[0], q[1], c[0], c[1]]); q = c; } } return RV; }
  function across(RV, ax, az, bx, bz){
    const o = (x0, z0, x1, z1, x, z) => (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0);
    for(const [x0, z0, x1, z1] of RV) if(o(ax, az, bx, bz, x0, z0) * o(ax, az, bx, bz, x1, z1) < 0 && o(x0, z0, x1, z1, ax, az) * o(x0, z0, x1, z1, bx, bz) < 0) return true; return false; }
  /* opt.lane: 目的地が車線の上にある時（タクシー・配達）は、その車線の道だけ */
  function goals(x, z, opt){
    if(opt && opt.lane !== undefined && X.laneEdge && X.laneEdge.has(opt.lane)){ const i = X.laneEdge.get(opt.lane), q = near(x, z, 60).find((q) => q.e === i >> 1); if(q && X.canGoal[i]) return [{ i, s: i & 1 ? X.len[i] - q.s : q.s, d: q.d, x: q.x, z: q.z, side: 1, c: 0 }]; }
    let L = [], wet = null; for(const r of [120, 320, 900]){ const A = near(x, z, r).filter((q) => X.canGoal[q.e * 2] || X.canGoal[q.e * 2 + 1]); L = A.filter((q) => q.d < 25 || !acrossRiver(x, z, q.x, q.z)); if(L.length) break; if(A.length && !wet) wet = A; }
    if(wet && (!L.length || L[0].d > wet[0].d + 350)) L = wet;      // こちら岸の道がとても遠い時だけ、川の向こうの道へ
    { const N = L.filter((q) => !acrossRail(x, z, q.x, q.z)); if(N.length && N[0].d < L[0].d + 120) L = N; }      // 線路の向こう側の道には付けない（岡山駅の東口・西口など）
    if(!L.length) return []; const d0 = L[0].d, out = [];
    for(const q of L.filter((q) => q.d < d0 + 45).slice(0, 14)) for(const s of [0, 1]){ const i = q.e * 2 + s; if(X.from[i] < 0 || !X.canGoal[i]) continue;
      const h = q.h + (s ? Math.PI : 0), side = (x - q.x) * Math.cos(h) - (z - q.z) * Math.sin(h);      // 正 = 目的地が左（歩道の側）
      out.push({ i, s: s ? X.len[i] - q.s : q.s, d: q.d, x: q.x, z: q.z, side, c: (q.d - d0) / 1.6 + (q.d > 3 && side < 0 ? (X.nl[i] >= 2 ? 9 : 3) : 0) }); }
    return out;
  }
  /* 重みが最も軽い道（区間の列）。penal: 別の案を出す時に、すでに使った区間を重くする */
  const hk = [], hv = []; let hn = 0;
  function hpush(k, v){ let i = hn++; while(i > 0){ const p = (i - 1) >> 1; if(hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; }
  function hpop(){ const top = hv[0]; hn--; if(hn > 0){ const k = hk[hn], v = hv[hn]; let i = 0; for(;;){ let c = i * 2 + 1; if(c >= hn) break; if(c + 1 < hn && hk[c + 1] < hk[c]) c++; if(hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; } return top; }
  function solve(ST, GL, mode, penal){
    const W = X.W[mode], q = MODES[mode], run = ++X.run, gs = X.gs, pv = X.pv, stamp = X.stamp, gm = new Map(); for(const g of GL){ const o = gm.get(g.i); if(!o || g.c < o.c) gm.set(g.i, g); }
    let gx = 0, gz = 0, gr = 0; for(const g of GL){ gx += g.x; gz += g.z; } gx /= GL.length; gz /= GL.length; for(const g of GL) gr = Math.max(gr, Math.hypot(g.x - gx, g.z - gz));
    const vmax = 60 / 3.6 * 0.88, hq = 1 / vmax + q.dist, h = (n) => Math.max(0, Math.hypot(nx[n] - gx, nz[n] - gz) - gr) * hq, w = (i) => penal && penal.has(i) ? W[i] * 1.6 : W[i];
    let best = Infinity, bp = -1, bg = null, bs = null; hn = 0; const from = new Map();
    for(const s of ST){ const L = Math.max(1, X.len[s.i]), g = gm.get(s.i); if(g && g.s >= s.s){ const c = s.c + w(s.i) * (g.s - s.s) / L + g.c; if(c < best){ best = c; bp = -2; bg = g; bs = s; } }
      const c = s.c + (w(s.i) - X.sig[s.i]) * (1 - s.s / L) + X.sig[s.i]; if(stamp[s.i] !== run || c < gs[s.i]){ stamp[s.i] = run; gs[s.i] = c; pv[s.i] = -1; from.set(s.i, s); hpush(c + h(X.to[s.i]), s.i); } }
    let it = 0;
    while(hn){ const f = hk[0], a = hpop(); if(f >= best) break; const ga = gs[a], n = X.to[a]; if(f > ga + h(n) + 1e-3) continue; it++;
      for(let k = X.o0[n]; k < X.o0[n + 1]; k++){ const b = X.out[k]; if((a ^ b) === 1 && X.deg[n] >= 2) continue;      // 道の途中では折り返さない（行き止まりは折り返す）
        const tc = (a ^ b) === 1 ? 14 : turnCost(a, b, q.tn), g = gm.get(b);
        if(g){ const c = ga + tc + (w(b) - X.sig[b]) * g.s / Math.max(1, X.len[b]) + g.c; if(c < best){ best = c; bp = a; bg = g; } }
        const c = ga + tc + w(b); if(stamp[b] !== run || c < gs[b] - 1e-6){ stamp[b] = run; gs[b] = c; pv[b] = a; hpush(c + h(X.to[b]), b); } } }
    if(!bg) return null; const path = []; if(bp === -2) path.push(bg.i); else { let c = bp; while(c !== -1){ path.push(c); c = pv[c]; } path.reverse(); bs = from.get(path[0]); path.push(bg.i); }
    return { path, start: bs, goal: bg, cost: best, it };
  }
  /* 道の所要時間の見積り（秒）: 走る時間・信号の平均の待ち・曲がる手間 */
  function timeOf(R){ let t = 0; const P = R.path; if(P.length === 1) return X.t[P[0]] * Math.abs(R.goal.s - R.start.s) / Math.max(1, X.len[P[0]]); for(let k = 0; k < P.length; k++){ const i = P[k], f = (k === 0 ? X.len[i] - R.start.s : k === P.length - 1 ? R.goal.s : X.len[i]) / Math.max(1, X.len[i]); t += X.t[i] * f + (k < P.length - 1 ? X.sig[i] + ((i ^ P[k + 1]) === 1 ? 14 : turnCost(i, P[k + 1], 1)) : 0); } return t; }
  /* 選び方ごとの道。おすすめは、広い道にこだわって最短よりずっと長い（2 割かつ 200m 以上）時や、少し長いうえに 1 分近く遅い時は、間の重みで探した道にする（そちらがはっきり短いか早い時だけ） */
  function best(ST, GL, mode){
    const A = solve(ST, GL, mode); if(!A || mode !== "std") return A; const P = A.path, la = lenOf(A), a = A.start, g = A.goal; if(P.length < 3 || la < Math.hypot(a.x - g.x, a.z - g.z) * 1.08 + 100) return A;
    const S = solve(ST, GL, "short"); if(!S) return A; const ls = lenOf(S), ta = timeOf(A), ts = timeOf(S), far = la > ls * 1.2 && la - ls > 200, slow = la > ls * 1.05 && la - ls > 120 && ta > ts + 45; if(!far && !slow) return A;
    const M = solve(ST, GL, "mid"); if(!M) return A; const lm = lenOf(M), tm = timeOf(M);
    if(far ? lm < la * 0.9 : (lm < la * 0.97 && tm < ta - 15) || (tm < ta - 30 && lm < la * 1.01)) return M; return A;
  }
  function lenOf(R){ let L = 0; const P = R.path; if(P.length === 1) return R.goal.s - R.start.s; for(let k = 0; k < P.length; k++) L += k === 0 ? X.len[P[0]] - R.start.s : k === P.length - 1 ? R.goal.s : X.len[P[k]]; return L; }
  /* v345: ファイルだけ先に取っておく（車のモードの起動の時。展開と組み立ては load で） */
  let raw = null, tLoad = 0; function prefetch(){ if(!raw && !loading){ raw = fetchPacked("navroad.bin"); raw.catch(() => {}); } }
  function load(){ if(rdy) return Promise.resolve(true); if(loading) return loading; tLoad = performance.now();
    loading = (raw || fetchPacked("navroad.bin")).then((b) => { raw = null; return decodeSlow(JSON.parse(new TextDecoder().decode(b))); }).catch((e) => { console.warn("navroad", e); failed = true; return false; }); return loading; }
  return { load, prefetch, decode, relink(){ link(); weights(); return X.linked; }, laneP, near, starts, goals, solve, best, timeOf, lenOf, turnDeg, turnCost, mid, sigWait, speedOf, MODES, weights, get ready(){ return rdy; }, get failed(){ return failed; }, /* 頼んでから 8 秒たっても読めていない: 待たずに車線のつながりで進める */ get late(){ return !rdy && tLoad > 0 && performance.now() - tLoad > 8000; }, get X(){ return rdy ? X : null; }, get D(){ return D; }, get nx(){ return nx; }, get nz(){ return nz; }, F_LINK, F_BI, F_NOLANE, F_RB, F_BRIDGE };
})();
