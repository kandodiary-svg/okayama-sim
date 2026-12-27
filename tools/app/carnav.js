/* ---------------- 車のナビ（車・トラック・タクシー・配達・バイク・生活モードの自分の車）----------------
   v41.10 で追加。v336 で道探し・案内・画面を作り直し、app.js からこのファイルへ分けた。
   経路: navroad.js（道単位の地図）で選ぶ。おすすめ（時間がほぼ同じなら広い道、大きな遠回りはしない）・距離優先・広い道優先の 3 通り。
         選んだ道の上で「どの車線を走るか」（曲がる手前は曲がる側の車線、ふだんは左側の車線）を決め、車線の線（traffic.json）をつないで引く。
   到着の見込み: 制限速度・曲がる所の減速・信号の実際の現示（phaseState。着く時刻に赤なら青まで待つ）を先まで計算し、本人の走る速さに合わせて直す。
   表示: 案内の帯（交差点の形・距離・交差点名・車線・その次の案内）・小さな地図・大きな地図（ルートの比較）・音声・道路の上の矢印（出す／消す）。
   外れたらすぐ探し直す（いまの向きから。折り返しは、それが大きく得な時だけ）。目的地は名前・交差点名の検索（data/poi.json）か、地図で選ぶ。
   ミッション・タクシーでは目的地が変わるたびに自動で設定される（src="auto"）。
   徒歩モードの AI のタクシー（Traffic.routeTaxi）は車線の上しか走れないので、今までどおり車線のつながりで探す（graph・astar）。
   ※ 右左折禁止・時間帯の規制・工事・渋滞は元のデータに無いので考えない。山陽自動車道は案内できない。現実のナビと同じ道になるとは限らない。 */
const Nav = (() => {
  const D2R = Math.PI / 180;
  const OPT = { voice: true, line: true, mode: "std" };
  const st = { target: null, src: "", R: null, prog: 0, mi: 0, lat: 0, offT: 0, wrongT: 0, tPlan: -99, state: "idle", fail: false, arrT: 0, nPlan: 0, planMs: 0, said: "", dirty: true, lastRem: 0, pace: 1, eta: 0, etaT: -9, mode: "std" };
  let GR = null, POI = null, IDX = null;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const me = () => ({ x: Car.C.x, z: Car.C.z, yaw: Car.C.yaw, v: Math.abs(Car.C.v) });
  const carOn = () => S.mode === "car" && Car.C.active;
  const fmtD = (m) => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + " km" : Math.max(0, Math.round(m / 10) * 10) + " m";
  const fmtMin = (s) => { const m = Math.max(1, Math.round(s / 60)); return m >= 60 ? Math.floor(m / 60) + "時間" + (m % 60 ? m % 60 + "分" : "") : m + "分"; };
  const hhmm = (sec) => { sec = ((Math.round(sec) % 86400) + 86400) % 86400; return String(Math.floor(sec / 3600)).padStart(2, "0") + ":" + String(Math.floor(sec / 60) % 60).padStart(2, "0"); };
  const wrapA = (a) => { while(a > Math.PI) a -= 2 * Math.PI; while(a < -Math.PI) a += 2 * Math.PI; return a; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* 車線のつながり（有向グラフ）の「いちばん大きい強連結成分」＝街の本線網を求め、
     そこへ入れる車線（出発に使える）・そこから行ける車線（到着に使える）に印を付ける。行き止まり・孤立した短い車線に当たっても、別の車線へ案内するため。 */
  function reachMasks(segs, N){
    const idx = new Int32Array(N).fill(-1), low = new Int32Array(N), onS = new Uint8Array(N), comp = new Int32Array(N).fill(-1), ptr = new Int32Array(N), st = [], cs = [];
    let counter = 0, nc = 0;
    for(let r = 0; r < N; r++){
      if(idx[r] !== -1) continue; cs.push(r); idx[r] = low[r] = counter++; st.push(r); onS[r] = 1;
      while(cs.length){
        const v = cs[cs.length - 1], nx = segs[v].next;
        if(ptr[v] < nx.length){ const w = nx[ptr[v]++];
          if(idx[w] === -1){ idx[w] = low[w] = counter++; st.push(w); onS[w] = 1; cs.push(w); } else if(onS[w] && idx[w] < low[v]) low[v] = idx[w]; }
        else { cs.pop(); if(cs.length){ const u = cs[cs.length - 1]; if(low[v] < low[u]) low[u] = low[v]; }
          if(low[v] === idx[v]){ let w; do{ w = st.pop(); onS[w] = 0; comp[w] = nc; }while(w !== v); nc++; } }
      }
    }
    const size = new Int32Array(nc); for(let i = 0; i < N; i++) size[comp[i]]++; let main = 0; for(let c = 1; c < nc; c++) if(size[c] > size[main]) main = c;
    const fromMain = new Uint8Array(N), toMain = new Uint8Array(N); let q = [];
    for(let i = 0; i < N; i++) if(comp[i] === main){ fromMain[i] = 1; toMain[i] = 1; q.push(i); }
    const fq = q.slice(); while(fq.length){ const c = fq.pop(); for(const j of segs[c].next) if(!fromMain[j]){ fromMain[j] = 1; fq.push(j); } }
    // 逆向きの辺（CSR）
    const deg = new Int32Array(N + 1); for(let i = 0; i < N; i++) for(const j of segs[i].next) deg[j + 1]++; for(let i = 0; i < N; i++) deg[i + 1] += deg[i];
    const fill = deg.slice(0, N), rev = new Int32Array(deg[N]); for(let i = 0; i < N; i++) for(const j of segs[i].next) rev[fill[j]++] = i;
    while(q.length){ const c = q.pop(); for(let e = deg[c]; e < deg[c + 1]; e++){ const j = rev[e]; if(!toMain[j]){ toMain[j] = 1; q.push(j); } } }
    return { fromMain, toMain, mainN: size[main] };
  }
  function graph(){
    if(GR) return GR;
    const segs = Traffic.segs, N = segs.length; if(!N || !Traffic.ready) return null;
    const ex = new Float32Array(N), ez = new Float32Array(N), ec = new Float32Array(N), et = new Float32Array(N); let vmax = 10;
    for(let i = 0; i < N; i++){
      const g = segs[i], A = g.P.P, n = g.P.n; ex[i] = A[(n - 1) * 3]; ez[i] = A[(n - 1) * 3 + 2];
      const sp = Math.max(3, (g.v || 30) / 3.6); if(sp > vmax) vmax = sp;
      const t = g.P.len / (sp * 0.85); let c = t;
      if(g.lane){
        // v41.11: 大通りを優先（細い道は走りにくいので、時間が少し短くても選ばれにくくする）。幹線 ×1.0・準幹線/2車線の市道 ×1.2・片側1車線の準幹線 ×1.5・片側1車線の市道 ×2.0・細い道 ×3.0・生活道路 ×3.5
        const im = g.imp || 1; c *= im >= 3.5 ? 1 : im >= 2.5 ? 1.2 : im >= 2.0 ? 1.5 : im >= 1.4 ? 2.0 : im >= 0.6 ? 3.0 : 3.5;
        if(g.sig && !g.sig.pm) c += 6;
      }
      else {
        c += g.kind === "r" ? 4 : g.kind === "l" ? 1.5 : g.kind === "s" ? 0 : 3;
        if(g.kind !== "s") c += 4;     // 曲がる回数を減らす（右左折ごとに +4 秒）
        // 大きな道から細い道へ入る（+8 秒＋道の差）・細い道どうしの右左折（さらに +8 秒＝くねくね曲がる経路を避ける）
        const a = segs[g.from], b = segs[g.next[0]];
        if(a && b && a.lane && b.lane){ const ia = a.imp || 1, ib = b.imp || 1;
          if(ib < ia - 0.5) c += 8 + (ia - ib) * 1.2;
          if((g.kind === "l" || g.kind === "r") && ia < 1.4 && ib < 1.4) c += 8; }
      }
      et[i] = t; ec[i] = c;
    }
    const masks = reachMasks(segs, N);
    GR = { N, ex, ez, ec, et, okS: masks.toMain, okG: masks.fromMain, mainN: masks.mainN, vmax: vmax * 0.85, stamp: new Uint32Array(N), gs: new Float32Array(N), pv: new Int32Array(N), run: 0, hk: new Float64Array(1 << 17), hv: new Int32Array(1 << 17), hn: 0 };
    return GR;
  }
  function hpush(G, k, v){
    if(G.hn >= G.hk.length){ const a = new Float64Array(G.hk.length * 2), b = new Int32Array(G.hv.length * 2); a.set(G.hk); b.set(G.hv); G.hk = a; G.hv = b; }
    let i = G.hn++; const K = G.hk, V = G.hv;
    while(i > 0){ const p = (i - 1) >> 1; if(K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  function hpop(G){
    const K = G.hk, V = G.hv, top = V[0], k = K[--G.hn], v = V[G.hn]; let i = 0, n = G.hn;
    while(true){ let c = i * 2 + 1; if(c >= n) break; if(c + 1 < n && K[c + 1] < K[c]) c++; if(K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; }
    if(n > 0){ K[i] = k; V[i] = v; } return top;
  }
  /* sa: {i,s} 出発（車線の番号・始点からの距離）。goals: [{i,s}] 到着の候補。戻り {path:[区間の番号…], goal, cost} / null */
  function astar(sa, goals, gx, gz){
    const G = graph(), segs = Traffic.segs; if(!G) return null; const run = ++G.run;
    const gm = new Map(); for(const g of goals) gm.set(g.i, g);
    const h = (i) => Math.hypot(G.ex[i] - gx, G.ez[i] - gz) / G.vmax;
    let best = Infinity, bestPrev = -1, bestGoal = null; G.hn = 0;
    const L0 = Math.max(1, segs[sa.i].P.len), c0 = G.ec[sa.i] * (1 - sa.s / L0);
    const g0 = gm.get(sa.i); if(g0 && g0.s >= sa.s){ best = G.ec[sa.i] * (g0.s - sa.s) / L0 + (g0.pen || 0); bestPrev = -2; bestGoal = g0; }
    G.stamp[sa.i] = run; G.gs[sa.i] = c0; G.pv[sa.i] = -1; hpush(G, c0 + h(sa.i), sa.i);
    let it = 0;
    while(G.hn){
      const f = G.hk[0], cur = hpop(G); if(f >= best) break;
      const gc = G.gs[cur]; if(f > gc + h(cur) + 1e-3) continue;
      const nx = segs[cur].next;
      for(let q = 0; q < nx.length; q++){
        const j = nx[q], g2 = gm.get(j);
        if(g2){ const c = gc + G.ec[j] * g2.s / Math.max(1, segs[j].P.len) + (g2.pen || 0); if(c < best){ best = c; bestPrev = cur; bestGoal = g2; } }
        const cn = gc + G.ec[j];
        if(G.stamp[j] !== run || cn < G.gs[j] - 1e-4){ G.stamp[j] = run; G.gs[j] = cn; G.pv[j] = cur; hpush(G, cn + h(j), j); }
      }
      if(++it > 600000) break;
    }
    if(!bestGoal) return null;
    let path;
    if(bestPrev === -2) path = [sa.i];
    else { path = []; let c = bestPrev; while(c !== -1){ path.push(c); c = G.pv[c]; } path.reverse(); path.push(bestGoal.i); }
    return { path, goal: bestGoal, cost: best, iters: it };
  }

  /* 道の地図（navroad.bin）が読めない時の控え: 車線のつながりで探す（v41.11 の探し方） */
  function build(sol, sa, px, pz, tx, tz){
    const segs = Traffic.segs, G = graph(), path = sol.path, X = [], Y = [], Z = [], D = [], T = [], K = [];
    let dist = 0, time = 0, lx = 0, lz = 0, first = true;
    const marks = [];
    const add = (x, y, z, kd, tpm) => {
      if(!first){ const d = Math.hypot(x - lx, z - lz); if(d < 0.02) return; dist += d; time += d * tpm; }
      first = false; lx = x; lz = z; X.push(x); Y.push(y); Z.push(z); D.push(dist); T.push(time); K.push(kd);
    };
    for(let j = 0; j < path.length; j++){
      const id = path[j], g = segs[id], P = g.P, A = P.P, n = P.n, kd = g.lane ? 0 : 1;
      const s0 = j === 0 ? sa.s : 0, s1 = j === path.length - 1 ? sol.goal.s : P.len, tpm = G.et[id] / Math.max(1, P.len), d0 = dist;
      if(s1 < s0 + 0.05 && j > 0) { marks.push({ id, d0, d1: dist }); continue; }
      const at = (s) => { const q = pathPt(P, s); return q; };
      const a = at(s0); add(a.x, a.y, a.z, kd, tpm);
      for(let k = 0; k < n; k++){ const c = P.C[k]; if(c > s0 + 0.05 && c < s1 - 0.05) add(A[k * 3], A[k * 3 + 1], A[k * 3 + 2], kd, tpm); }
      const b = at(s1); add(b.x, b.y, b.z, kd, tpm);
      marks.push({ id, d0, d1: dist });
    }
    // 出発点と到着点がほぼ同じ（目的地のすぐそばの車線にいる）とき: 0.6m だけの経路にして、すぐ「到着」にする
    if(X.length === 1){ const gp = segs[path[path.length - 1]].P, sg = Math.min(gp.len, sol.goal.s), tg = pathTan(gp, sg); X.push(X[0] + tg.x * 0.6); Y.push(Y[0]); Z.push(Z[0] + tg.z * 0.6); D.push(0.6); T.push(0.1); K.push(0); dist = 0.6; time = 0.1; }
    const n = X.length; if(n < 2) return null;
    const R = { n, X: Float32Array.from(X), Y: Float32Array.from(Y), Z: Float32Array.from(Z), D: Float32Array.from(D), T: Float32Array.from(T), K: Uint8Array.from(K), total: dist, time, man: [], marks };
    // 曲がり角（接続の区間ごと）
    const ptAt = (d) => { d = Math.max(0, Math.min(R.total, d)); let lo = 0, hi = n - 1; while(hi - lo > 1){ const m = (lo + hi) >> 1; if(R.D[m] <= d) lo = m; else hi = m; } const L = R.D[hi] - R.D[lo] || 1, t = (d - R.D[lo]) / L; return [R.X[lo] + (R.X[hi] - R.X[lo]) * t, R.Z[lo] + (R.Z[hi] - R.Z[lo]) * t, R.Y[lo] + (R.Y[hi] - R.Y[lo]) * t]; };
    R.ptAt = ptAt;
    const nm = (g) => { const k = g && g.lane ? g.nm : -1; const names = Traffic.names; return k >= 0 && names && names[k] ? names[k] : ""; };
    for(let j = 1; j < marks.length - 1; j++){
      const g = segs[marks[j].id]; if(g.lane) continue;
      const m = marks[j], dIn = Math.max(0, m.d0 - 9), dOut = Math.min(R.total, m.d1 + 9);
      if(m.d1 - m.d0 < 0.3 && m.d0 < 1) continue;
      const pa = ptAt(dIn), pb = ptAt(m.d0), pc = ptAt(m.d1), pd = ptAt(dOut);
      let ax = pb[0] - pa[0], az = pb[1] - pa[1], bx = pd[0] - pc[0], bz = pd[1] - pc[1]; const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if(la < 1 || lb < 1) continue;
      ax /= la; az /= la; bx /= lb; bz /= lb;
      const sinL = bx * az - bz * ax, cosA = ax * bx + az * bz, ang = Math.atan2(sinL, cosA), aa = Math.abs(ang) / D2R;
      if(aa < 22) continue;
      const side = ang > 0 ? "L" : "R", type = aa < 60 ? "slight" + side : aa < 125 ? (side === "L" ? "left" : "right") : aa < 165 ? "sharp" + side : "uturn";
      const prev = segs[marks[j - 1].id], next = segs[marks[j + 1].id];
      R.man.push({ d: m.d0, d1: m.d1, type, ang: ang / D2R, signal: !!(prev && prev.lane && prev.sig && !prev.sig.pm), from: nm(prev), to: nm(next), jn: "", lanes: null, s: 0 });
    }
    R.man.push({ d: R.total, d1: R.total, type: "arrive", ang: 0, signal: false, from: "", to: "", jn: "", lanes: null, s: 0 });
    return R;
  }

  function planLane(px, pz, yaw, tx, tz){
    const t0 = performance.now();
    const G0 = graph(); if(!G0) return null; const starts = Traffic.locate(px, pz, yaw, 260, 5, G0.okS); if(!starts.length) return null;
    // 到着の候補: いちばん近い車線から 90m 以内の車線を最大 10 本。遠い車線ほど「道路を外れて歩く」ぶんの時間を足す（行き止まり・孤立した車線に当たっても、別の車線へ案内できる）
    const goalsOf = (rmax, k, span) => { const ok = Traffic.locate(tx, tz, null, rmax, k, G0.okG), raw = Traffic.locate(tx, tz, null, rmax, k, null); if(!ok.length) return null;
      // 本線から入れない車線（一方通行の入口・行き止まり側）も候補に。出発点がその車線の上なら、すぐ着ける。ほかの出発点からは行けないので、A* が自然に捨てる
      const dmin = Math.min(ok[0].d, raw.length ? raw[0].d : 1e9), seen = new Set(), all = [];
      for(const g of raw.slice(0, 3).concat(ok.filter((q) => q.d <= ok[0].d + span).slice(0, 10))){ if(seen.has(g.i)) continue; seen.add(g.i); all.push(g); }   // 入れる車線は従来どおり必ず含める（行き着けない候補だけにならないように）
      return all.map((g) => ({ i: g.i, s: g.s, x: g.x, z: g.z, y: g.y, pen: (g.d - dmin) / 3.5 })); };   // v41.11: 5→3.5（細い道のコストを上げたぶん、目的地から遠い大通りで終わりにしにくくする）
    // 出発の候補: 向きが合う近い車線（最大 2 本）を先に。見つからなければ、反対向き・行き止まりの車線（最大 3 本）も使う
    const pri = starts.filter((q) => q.dot > 0.2).slice(0, 2), rest = starts.filter((q) => q.dot <= 0.2).slice(0, 3);
    let best = null;
    for(const [rmax, k, span] of [[320, 14, 90], [900, 24, 250]]){
      const gl = goalsOf(rmax, k, span); if(!gl) continue;
      for(const group of [pri, rest]){
        for(const sa of group){ const sol = astar(sa, gl, tx, tz); if(!sol) continue;
          const sc = sol.cost + sa.d * 0.4 + (sa.dot < 0.2 ? 25 : 0); if(!best || sc < best.sc) best = { sol, sa, sc }; }
        if(best) break; }
      if(best) break; }
    if(!best) return null;
    const R = build(best.sol, best.sa, px, pz, tx, tz); if(!R) return null;
    R.sa = best.sa; R.px0 = px; R.pz0 = pz; R.goalPt = best.sol.goal; R.ms = performance.now() - t0; R.iters = best.sol.iters;
    // 道路の外の部分（出発点→道路・道路→目的地）は点線で
    R.legS = best.sa.d > 5 ? [[px, pz], [best.sa.x, best.sa.z]] : null;
    const ex = R.X[R.n - 1], ez = R.Z[R.n - 1], dEnd = Math.hypot(tx - ex, tz - ez);
    R.legE = dEnd > 8 ? [[ex, ez], [tx, tz]] : null; R.legEL = R.legE ? dEnd : 0; R.legSL = R.legS ? best.sa.d : 0; R.sig = [];
    return R;
  }

  /* ================= 選んだ道 → 走る線・曲がり角・信号 ================= */
  const nameOf = (i) => { const D = NavRoad.D, e = D.e[i >> 1]; return e[4] >= 0 ? D.names[e[4]] : ""; };
  const refOf = (i) => { const D = NavRoad.D, e = D.e[i >> 1], r = e[5] >= 0 ? D.names[e[5]] : ""; return e[2] === 5 && r ? "国道" + r.split(";")[0] + "号" : ""; };
  const roadOf = (i) => nameOf(i) || refOf(i);
  function jnOf(n){ const D = NavRoad.D; return D.jn[n] !== undefined ? D.names[D.jn[n]] : ""; }
  function projOn(P, x, z){ let bd = 1e18, bs = 0; const A = P.P; for(let k = 0; k < P.n - 1; k++){ const x0 = A[k * 3], z0 = A[k * 3 + 2], dx = A[k * 3 + 3] - x0, dz = A[k * 3 + 5] - z0, l = Math.hypot(dx, dz); let t = l > 1e-6 ? ((x - x0) * dx + (z - z0) * dz) / (l * l) : 0; t = clamp(t, 0, 1); const d = (x0 + dx * t - x) ** 2 + (z0 + dz * t - z) ** 2; if(d < bd){ bd = d; bs = P.C[k] + l * t; } } return bs; }
  /* 曲がり角を拾う。戻り [{a, b, type, ang}]（a = 曲がる手前の区間の番目、b = 曲がった後の区間の番目）
     ・中央分離帯のある道どうしの交差点は、数 m おきに 2 つに分かれて曲がる → 30m 以内の同じ側の曲がりは 1 つにまとめる
     ・道なりに曲がるだけ（名前と大きさが同じで、まっすぐ行く道が細い）の所は案内しない。まっすぐに近くても、別の道が正面に続く分かれ道は「斜め」と案内する */
  function turnsOf(path){
    const X = NavRoad.X, out = [], K = path.length; let k = 1;
    const others = (a, b) => { const n = X.to[a], L = []; for(let q = X.o0[n]; q < X.o0[n + 1]; q++){ const o = X.out[q]; if(o !== b && (o ^ a) !== 1) L.push(o); } return L; };
    while(k < K){
      const a = path[k - 1], b = path[k]; let th = NavRoad.turnDeg(a, b); const n = X.to[a];
      if((a ^ b) === 1){ out.push({ a: k - 1, b: k, type: "uturn", ang: 180, node: n }); k++; continue; }
      // 浅い角度で分かれる左折専用の道・渡り線も、その先まで合わせて大きく曲がるなら、分かれる所で案内する
      const viaLink = (e) => { const LK = NavRoad.F_LINK; if(!(X.fl[path[e]] & LK) || (X.fl[a] & LK)) return null; let j2 = e, l2 = 0; while(j2 < K - 1 && (X.fl[path[j2]] & LK) && l2 < 170){ l2 += X.len[path[j2]]; j2++; } if(X.fl[path[j2]] & LK) return null; return { e: j2, w: wrapA(X.h0[path[j2]] - X.h1[a]) / D2R }; };
      if(X.deg[n] < 3) { k++; continue; } if(Math.abs(th) < 13){ const v = viaLink(k); if(v && Math.abs(v.w) >= 45){ const w = v.w; out.push({ a: k - 1, b: v.e, type: (w > 0 ? ["left", "sharpL"] : ["right", "sharpR"])[Math.abs(w) >= 124 ? 1 : 0], ang: w, node: X.to[path[v.e - 1]], n0: n }); k = v.e + 1; } else k++; continue; }
      let e = k, tot = th, L = X.len[b], j = k + 1;                      // e: まとめた最後の曲がり
      while(j < K && L < 32){ const t2 = X.deg[X.to[path[j - 1]]] >= 3 ? NavRoad.turnDeg(path[j - 1], path[j]) : 0; if(Math.abs(t2) >= 13){ if(t2 * tot < 0 && L > 15) break; tot += t2; e = j; } L += X.len[path[j]]; j++; }
      // 左折専用の短い道（スリップレーン）や渡り線を通る時は、その先のふつうの道に入るまでを 1 つの曲がりとして、全体の向きの変わりで言う
      const vl = viaLink(e), lkEnd = vl ? vl.e : -1;
      if(lkEnd > 0){ const w = wrapA(X.h0[path[lkEnd]] - X.h1[a]) / D2R; if(Math.abs(w) >= 32 && !(Math.abs(th) >= 45 && (w * th < 0 || Math.abs(w) < Math.abs(th) * 0.6))){ e = lkEnd; tot = w; } }
      else if(e > k){ const w = wrapA(X.h0[path[e]] - X.h1[a]) / D2R; tot = Math.abs(tot) > 165 ? Math.sign(th) * Math.min(180, Math.abs(tot)) : w; }
      const at = Math.abs(tot), ot = others(a, b), c = path[e], same = X.cls[a] === X.cls[c] && nameOf(a) === nameOf(c);
      let type = "";
      if(at >= 158 && tot < 0) type = "uturn"; else if(at >= 124) type = tot > 0 ? "sharpL" : "sharpR"; else if(at >= 52) type = tot > 0 ? "left" : "right";
      else { const str = ot.filter((o) => { const t = Math.abs(NavRoad.turnDeg(a, o)); return t < 48 && X.cls[o] + ((X.fl[o] & NavRoad.F_LINK) ? 0 : 1) >= Math.min(2, X.cls[c]); });      // 同じくらいの道が、ほかにも前へ続いている
        const main = same && !str.some((o) => X.cls[o] >= X.cls[c] && Math.abs(NavRoad.turnDeg(a, o)) < at);
        if(!main && (at >= 32 || str.some((o) => Math.abs(NavRoad.turnDeg(a, o)) < at + 4))) type = tot > 0 ? "slightL" : "slightR"; }
      if(at >= 52 && at < 62 && same && nameOf(a) && X.cls[a] >= 2 && !ot.some((o) => X.cls[o] >= 2 || Math.abs(NavRoad.turnDeg(a, o)) < 30)) type = "";      // 大きな道の道なりのカーブ
      if(type) out.push({ a: k - 1, b: e, type, ang: tot, node: X.to[path[e - 1]], n0: n });
      k = e + 1;
    }
    // 左へ曲がってすぐ右へ鋭く戻る、のような続きは、実際には 1 回の曲がり。全体の向きの変わりで 1 つの案内にする
    for(let q = 0; q < out.length - 1; q++){ const t = out[q], u = out[q + 1]; if(t.ang === 180 || u.ang === 180 || t.ang * u.ang > 0 || Math.max(Math.abs(t.ang), Math.abs(u.ang)) < 124) continue; let l = 0; for(let i = t.b; i <= u.a; i++) l += X.len[path[i]]; if(l > 18) continue;
      const w = wrapA(X.h0[path[u.b]] - X.h1[path[t.a]]) / D2R, at = Math.abs(w); if(at < 45 || at > 150) continue; out.splice(q, 2, { a: t.a, b: u.b, type: w > 0 ? (at >= 124 ? "sharpL" : "left") : at >= 124 ? "sharpR" : "right", ang: w, node: u.node, n0: t.n0 === undefined ? t.node : t.n0 }); q--; if(q < -1) q = -1; }
    return out;
  }
  /* 区間ごとに走る車線（X.lanes の番目。0 = いちばん右）。曲がる手前 260m（同じ道の間）は曲がる側へ寄せる */
  function lanesFor(path, turns){
    const X = NavRoad.X, K = path.length, want = new Int8Array(K).fill(-1);
    for(const t of turns){ const R = /R$|right|uturn/.test(t.type), n0 = X.nl[path[t.a]]; let L = 0;
      for(let k = t.a; k >= 0 && L < 260; k--){ if(want[k] >= 0) break; if(k < t.a && Math.abs(NavRoad.turnDeg(path[k], path[k + 1])) > 32) break; const n = X.lanes[path[k]] ? X.lanes[path[k]].length : 0; if(n){ if(L < 70 || n0 >= 2) want[k] = R ? 0 : n - 1; } L += X.len[path[k]]; } }
    let cur = -1, last = 0;
    for(let k = 0; k < K; k++){ const n = X.lanes[path[k]] ? X.lanes[path[k]].length : 0; if(!n) continue; if(want[k] < 0) want[k] = n >= 3 ? n - 2 : n - 1; if(want[k] >= n) want[k] = n - 1; }
    return want;
  }
  /* 線を作る。戻り { n, X, Y, Z, D, T, V, total, time, man, sig, marks, … }
     曲がり角から曲がり角までを 1 続きの「区間の束」とし、車線の点をつないで 2m おきに並べ直す。車線が変わる所は前後 30m ほどかけてなめらかに寄せる。
     曲がり角は 3 次曲線でつなぐ */
  function compose(sol, no){
    const X = NavRoad.X, D = NavRoad.D, segs = Traffic.segs, path = sol.path, K = path.length, turns = turnsOf(path).filter((t) => !no || !no.has(t.a)).map((t) => { const c = no && no.flip && no.flip.get(t.a); return c === undefined || c === null ? t : Object.assign(t, { ang: c, type: c > 0 ? "sharpL" : Math.abs(c) >= 158 ? "uturn" : "sharpR" }); }), want = lanesFor(path, turns);
    const PX = [], PY = [], PZ = [], PV = [], dA = [], marks = []; let nP = 0;
    const add = (x, y, z, v) => { if(nP){ const d = Math.hypot(x - PX[nP - 1], z - PZ[nP - 1]); if(d < 0.05) return; dA.push(dA[nP - 1] + d); } else dA.push(0); PX.push(x); PY.push(y); PZ.push(z); PV.push(v); nP++; };
    const hy = (x, z, y) => { try { const h = Car.G ? Car.hAt(x, z, y) : NaN; return h === h ? h : y; } catch(e){ return y; } };
    const dirOf = (a, b) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
    const arcOf = (P) => { const s = [0]; for(let q = 1; q < P.length; q++) s.push(s[q - 1] + Math.hypot(P[q][0] - P[q - 1][0], P[q][2] - P[q - 1][2])); return s; };
    const headAt = (P, s, end) => { if(P.length < 2) return null; if(end){ let q = P.length - 2; while(q > 0 && s[P.length - 1] - s[q] < 3) q--; return dirOf(P[q], P[P.length - 1]); } let q = 1; while(q < P.length - 1 && s[q] < 3) q++; return dirOf(P[0], P[q]); };
    /* 1 区間の点 [x, y, z, 制限速度] と信号の停止線の位置 */
    function edgePts(k, y0){
      const i = path[k], L = X.lanes[i], out = []; let sg = null, lane = -1, v = NavRoad.speedOf(i) / (X.cls[i] >= 2 ? 0.88 : 0.8);
      if(L && L.length){ const l = lane = L[clamp(want[k], 0, L.length - 1)], g = segs[l], LQ = NavRoad.laneP(l), P = LQ.P; let s0 = 0, s1 = P.len;
        if(k === 0) s0 = projOn(P, sol.start.x, sol.start.z); if(k === K - 1) s1 = projOn(P, sol.goal.x, sol.goal.z);
        if(s1 < s0 + 0.5) s1 = Math.min(P.len, s0 + 0.5); if(s0 > s1 - 0.4) s0 = Math.max(0, s1 - 0.5); v = Math.max(3, (g.v || 30) / 3.6);
        const a = pathPt(P, s0); out.push([a.x, a.y, a.z, v]); for(let q = 0; q < P.n; q++) if(P.C[q] > s0 + 0.1 && P.C[q] < s1 - 0.1) out.push([P.P[q * 3], P.P[q * 3 + 1], P.P[q * 3 + 2], v]); const b = pathPt(P, s1); out.push([b.x, b.y, b.z, v]);
        if(g.sig && !g.sig.pm && g.sig.s + LQ.off > s0 - 1 && g.sig.s + LQ.off < s1 + 1) sg = { ds: g.sig.s + LQ.off - s0, g: g.sig.g, ph: g.sig.ph, ar: g.sig.ar };
      } else { // 車線の無い区間: 道の真ん中から左へ寄せる
        let g = X.geo[i >> 1]; if(i & 1) g = g.slice().reverse(); const off = (X.fl[i] & NavRoad.F_BI) ? clamp(X.wid[i] / 4, 0.9, 2.2) : 0, Ln = X.len[i]; let t0 = k > 0 && X.deg[X.from[i]] > 2 ? 5 : 0, t1 = k < K - 1 && X.deg[X.to[i]] > 2 ? 5 : 0; if(t0 + t1 > Ln * 0.6){ const f = Ln * 0.6 / (t0 + t1); t0 *= f; t1 *= f; }
        const s0 = k === 0 ? sol.start.s : t0, s1 = k === K - 1 ? Math.max(sol.goal.s, s0 + 0.5) : Ln - t1, raw = []; let acc = 0;
        for(let q = 1; q < g.length; q++){ const l = Math.hypot(g[q][0] - g[q - 1][0], g[q][1] - g[q - 1][1]); if(l < 1e-6) continue; const at = (s) => { const t = (s - acc) / l; return [g[q - 1][0] + (g[q][0] - g[q - 1][0]) * t, g[q - 1][1] + (g[q][1] - g[q - 1][1]) * t]; };
          if(!raw.length && s0 <= acc + l) raw.push(at(s0)); if(raw.length){ if(s1 <= acc + l){ raw.push(at(s1)); break; } raw.push(g[q]); } acc += l; }
        if(!raw.length) raw.push(g[g.length - 1]); if(raw.length < 2) raw.push([raw[0][0] + Math.sin(X.h1[i]) * 0.5, raw[0][1] + Math.cos(X.h1[i]) * 0.5]);
        let y = y0; for(let q = 0; q < raw.length; q++){ const a = raw[Math.max(0, q - 1)], b = raw[Math.min(raw.length - 1, q + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = raw[q][0] + (b[1] - a[1]) / dl * off, z = raw[q][1] - (b[0] - a[0]) / dl * off; y = hy(x, z, y); out.push([x, y === undefined ? 0 : y, z, v]); }
        if(!X.sigs[i] && (D.nf[X.to[i]] & 1) && X.deg[X.to[i]] > 2 && k < K - 1) sg = { ds: 1e9, g: -1, ph: 0 };
      }
      return { pts: out, sg, lane };
    }
    let run = null, prevEnd = null, skip = 0;      // run = { P: 点, S: 距離, J: 車線がずれるつなぎ目の距離, E: 区間 }
    const newRun = () => ({ P: [], J: [], E: [] });
    /* 曲がり角: 手前の線と先の線（それぞれまっすぐ延ばした物）の交わる点を求め、手前の線が行き過ぎている分と、先の線が手前から始まっている分を切る。行き過ぎて戻る「かぎ」の形や、歩道へのはみ出しを防ぐ */
    function trimCorner(A, E){
      if((path[E[0].k - 1] ^ E[0].i) === 1) return A; const lo = marks.length ? marks.findIndex((m) => m.run === runN - 1) : -1, base = lo >= 0 ? marks[lo].d0 : 0;
      const inn = []; let q = nP - 1; const dE = dA[nP - 1], maxB = Math.min(40, (dE - base) * 0.6); while(q >= 0 && dE - dA[q] <= maxB){ inn.unshift([PX[q], PZ[q], dA[q]]); q--; } if(inn.length < 2) return A;
      const sA = arcOf(A), maxF = Math.min(40, sA[sA.length - 1] * 0.6), ou = []; for(let u = 0; u < A.length && sA[u] <= maxF; u++) ou.push([A[u][0], A[u][2], sA[u]]); if(ou.length < 2) return A;
      const l0 = inn[inn.length - 1], o0 = ou[0], h1 = headAt(A, sA, false); inn.push([l0[0] + prevEnd.tx * 40, l0[1] + prevEnd.tz * 40, l0[2] + 40]); ou.unshift([o0[0] - h1[0] * 40, o0[1] - h1[1] * 40, -40]);
      let hit = null; for(let a = 1; a < inn.length && !hit; a++) for(let b = 1; b < ou.length; b++){ const p = inn[a - 1], p2 = inn[a], r = ou[b - 1], r2 = ou[b], x1 = p2[0] - p[0], z1 = p2[1] - p[1], x2 = r2[0] - r[0], z2 = r2[1] - r[1], den = x1 * z2 - z1 * x2; if(Math.abs(den) < 1e-9) continue; const t = ((r[0] - p[0]) * z2 - (r[1] - p[1]) * x2) / den, u = ((r[0] - p[0]) * z1 - (r[1] - p[1]) * x1) / den; if(t >= 0 && t <= 1 && u >= 0 && u <= 1){ hit = [p[2] + (p2[2] - p[2]) * t, r[2] + (r2[2] - r[2]) * u]; break; } }
      if(!hit) return A; const rr = 7, wantIn = Math.max(dE - maxB, hit[0] - rr), wantOut = Math.min(maxF, hit[1] + rr);
      if(dE > wantIn + 0.5 && hit[0] - rr < dE){ while(nP > 2 && dA[nP - 1] > wantIn){ PX.pop(); PY.pop(); PZ.pop(); PV.pop(); dA.pop(); nP--; } const dl = dA[nP - 1]; for(const m of marks){ if(m.d0 > dl) m.d0 = dl; if(m.d1 > dl) m.d1 = dl; if(m.sd > dl) m.sd = dl; }
        let g = nP - 1; while(g > 0 && dl - dA[g] < 3) g--; const L = Math.hypot(PX[nP - 1] - PX[g], PZ[nP - 1] - PZ[g]) || 1; prevEnd = { x: PX[nP - 1], y: PY[nP - 1], z: PZ[nP - 1], tx: (PX[nP - 1] - PX[g]) / L, tz: (PZ[nP - 1] - PZ[g]) / L }; }
      if(wantOut > 0.5){ let u = 0; while(u < A.length - 2 && sA[u] < wantOut) u++; const c = sA[u]; for(const e of E){ e.s0 = Math.max(0, e.s0 - c); e.s1 = Math.max(0, e.s1 - c); } trimmed = c; return A.slice(u); }
      return A; }
    let runN = 0, trimmed = 0;
    function flush(){ // 束を 2m おきに並べ直し、ずれるつなぎ目のまわりをならして、線に足す
      if(!run || !run.P.length) return; const S0 = arcOf(run.P), len = S0[S0.length - 1], n = Math.max(1, Math.ceil(len / 2)), Q = []; let j = 0;
      for(let q = 0; q <= n; q++){ const s = len * q / n; while(j < S0.length - 2 && S0[j + 1] < s) j++; const a = run.P[j], b = run.P[Math.min(j + 1, run.P.length - 1)], l = S0[Math.min(j + 1, S0.length - 1)] - S0[j], t = l > 0 ? clamp((s - S0[j]) / l, 0, 1) : 0; Q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3]]); }
      const W = new Uint8Array(n + 1).fill(1); for(const [s, w] of run.J){ const c = s / len * n; for(let q = Math.max(0, Math.floor(c - 2 * w)); q <= Math.min(n, c + 2 * w); q++) W[q] = Math.max(W[q], Math.round(w * (1 - Math.max(0, Math.abs(q - c) - w) / (w + 1)))); }
      let A = Q; for(let it = 0; it < 2; it++){ const B = A.map((p) => p.slice()); for(let q = 1; q < n; q++){ const w = Math.min(W[q], q, n - q); if(w < 1) continue; let x = 0, y = 0, z = 0; for(let u = q - w; u <= q + w; u++){ x += A[u][0]; y += A[u][1]; z += A[u][2]; } const c = 2 * w + 1; B[q][0] = x / c; B[q][1] = y / c; B[q][2] = z / c; } A = B; }
      if(prevEnd && run.E[0].k > 0) A = trimCorner(A, run.E);
      if(prevEnd){ // 前の束から曲がってくる所
        const B = A[0], tb = headAt(A, arcOf(A), false) || [Math.sin(X.h0[run.E[0].i]), Math.cos(X.h0[run.E[0].i])], a = prevEnd, Dj = Math.hypot(B[0] - a.x, B[2] - a.z); if(Dj > 0.8){ const cr = Math.abs(a.tx * tb[0] + a.tz * tb[1]), c = Dj * (cr > 0.9 && a.tx * tb[0] + a.tz * tb[1] < 0 ? 0.66 : 0.42), m = Math.max(5, Math.ceil(Dj / 1.4));
          for(let q = 1; q < m; q++){ const t = q / m, f = 1 - t, c0 = f * f * f, c1 = 3 * f * f * t, c2 = 3 * f * t * t, c3 = t * t * t; add(c0 * a.x + c1 * (a.x + a.tx * c) + c2 * (B[0] - tb[0] * c) + c3 * B[0], a.y + (B[1] - a.y) * t * t * (3 - 2 * t), c0 * a.z + c1 * (a.z + a.tz * c) + c2 * (B[2] - tb[1] * c) + c3 * B[2], 6); } } }
      const p0 = nP; for(const p of A) add(p[0], p[1], p[2], p[3]); const d0 = dA[Math.min(p0, nP - 1)], d1 = dA[nP - 1], f = len - trimmed > 0.1 ? (d1 - d0) / (len - trimmed) : 0; trimmed = 0;
      for(const e of run.E) marks.push({ i: e.i, d0: d0 + e.s0 * f, d1: d0 + e.s1 * f, lane: e.lane, run: runN, sd: e.sg ? Math.min(d0 + e.s1 * f, d0 + (e.s0 + e.sg.ds) * f) : -1, sg: e.sg });
      const e = A[A.length - 1], h = headAt(A, arcOf(A), true) || [Math.sin(X.h1[run.E[run.E.length - 1].i]), Math.cos(X.h1[run.E[run.E.length - 1].i])]; prevEnd = { x: e[0], y: e[1], z: e[2], tx: h[0], tz: h[1] }; run = null; runN++;
    }
    for(let k = 0; k < K; k++){
      const i = path[k], th = k ? Math.abs(NavRoad.turnDeg(path[k - 1], i)) : 0, E = edgePts(k, run && run.P.length ? run.P[run.P.length - 1][1] : prevEnd ? prevEnd.y : undefined); let pts = E.pts;
      if(k && ((path[k - 1] ^ i) === 1 || th >= 32)) flush();
      if(!run) run = newRun(); const P = run.P;
      if(!P.length){ for(const p of pts) P.push(p); const s = arcOf(P); run.E.push({ i, k, s0: 0, s1: s[s.length - 1], sg: E.sg, lane: E.lane }); continue; }
      const s = arcOf(P), end = P[P.length - 1], sE = s[s.length - 1], tA = (sE > 6 && headAt(P, s, true)) || [Math.sin(X.h1[path[k - 1]]), Math.cos(X.h1[path[k - 1]])]; let cut = 0;
      // 前の区間の終わりより後ろから始まる点は捨てる（線が戻って折れないように）。ごく短い区間（交差点の中の切れ端）の車線は使わない
// この区間の線の上で、前の区間の終わりにいちばん近い所を探し、そこより手前の点を捨てる（前の車線の終わりが先まで延びている時に、線が戻って折れないように）
      const p1 = arcOf(pts); let bd = 1e9, bs = 0; for(let q = 1; q < pts.length; q++){ const a = pts[q - 1], b = pts[q], dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz, t = l ? clamp(((end[0] - a[0]) * dx + (end[2] - a[2]) * dz) / l, 0, 1) : 0, d = Math.hypot(a[0] + dx * t - end[0], a[2] + dz * t - end[2]); if(d < bd - 1e-6){ bd = d; bs = p1[q - 1] + Math.sqrt(l) * t; } }
      const tot = p1[p1.length - 1]; if(bs > 0.01 && bd < 16){ cut = Math.min(tot, bs + 1); while(pts.length > 2 && p1[p1.length - pts.length + 1] <= cut) pts.shift(); const q = p1.length - pts.length, l = p1[q + 1] - p1[q]; if(l > 0){ const u = clamp((cut - p1[q]) / l, 0, 1); pts[0] = pts[0].map((v, w) => w === 3 ? v : v + (pts[1][w] - v) * u); } }
      const pL = Math.max(0, tot - cut);
      // まるごと後ろにある区間は飛ばす。ごく短い切れ端は、続けて 16m までだけ飛ばす（続けて飛ばすと線が道を外れて近道するため）
      if(k < K - 1 && ((cut > 0 && pL < 1.2 && bd < 5 + X.wid[i] / 4) || (pL < 7 && skip + X.len[i] < 16))){ skip += X.len[i]; run.E.push({ i, k, s0: sE, s1: sE, sg: E.sg ? { ds: 0, g: E.sg.g, ph: E.sg.ph } : null, lane: E.lane }); continue; } skip = 0;
      const gx = pts[0][0] - end[0], gz = pts[0][2] - end[2], gap = Math.hypot(gx, gz), off = Math.abs(gx * tA[1] - gz * tA[0]); if(off > 0.5 || th > 8) run.J.push([sE + gap / 2, Math.round(clamp(off * 2.2 + th * 0.12, 2, 8))]);
      for(const p of pts) P.push(p); run.E.push({ i, k, s0: sE + gap, s1: sE + gap + pL, sg: E.sg ? { ds: Math.max(0, E.sg.ds - cut), g: E.sg.g, ph: E.sg.ph } : null, lane: E.lane });
    }
    flush();
    if(nP < 2) add(PX[0] + 0.6, PY[0], PZ[0], 5);
    const R = { n: nP, X: Float32Array.from(PX), Y: Float32Array.from(PY), Z: Float32Array.from(PZ), D: new Float32Array(nP), T: new Float32Array(nP), V: Float32Array.from(PV), man: [], sig: [], marks, path, sol }, n = nP;
    for(let q = 1; q < nP; q++){ const d = Math.hypot(PX[q] - PX[q - 1], PZ[q] - PZ[q - 1]); R.D[q] = R.D[q - 1] + d; R.T[q] = R.T[q - 1] + d / (PV[q - 1] * 0.88); }
    R.total = R.D[nP - 1];
    R.ptAt = (d) => { d = clamp(d, 0, R.total); let lo = 0, hi = n - 1; while(hi - lo > 1){ const m = (lo + hi) >> 1; if(R.D[m] <= d) lo = m; else hi = m; } const L = R.D[hi] - R.D[lo] || 1, t = (d - R.D[lo]) / L; return [R.X[lo] + (R.X[hi] - R.X[lo]) * t, R.Z[lo] + (R.Z[hi] - R.Z[lo]) * t, R.Y[lo] + (R.Y[hi] - R.Y[lo]) * t]; };
    // 信号（停止線の位置）。同じ交差点の信号は 1 つに数える
    for(const m of marks) if(m.sg){ const d = m.sd, l = R.sig[R.sig.length - 1]; if(l && ((m.sg.g >= 0 && l.g === m.sg.g) || d - l.d < 30)) continue; R.sig.push({ d, g: m.sg.g, ph: m.sg.ph, ar: m.sg.ar }); }
    // 曲がり角
    if(sol.start.uturn) R.man.push({ d: 0, d1: 4, type: "uturn", start: true, ang: 180, signal: false, from: "", to: roadOf(path[0]), jn: "", lanes: null, s: 0 });
    for(const t of turns){ const a = path[t.a], b = path[t.b], d = marks[t.a].d1, d1 = Math.max(d + 0.5, marks[t.b].d0); let jn = ""; for(let k = t.a; k < t.b && !jn; k++) jn = jnOf(X.to[path[k]]); if(!jn && X.cls[a] >= 2 && X.cls[b] >= 2){ let bd = 55; const nx = NavRoad.nx, nz = NavRoad.nz; for(let k = t.a; k < t.b; k++){ const n = X.to[path[k]]; for(const q in D.jn){ const d = Math.hypot(nx[q] - nx[n], nz[q] - nz[n]); if(d < bd){ bd = d; jn = D.names[D.jn[q]]; } } } }
      R.man.push({ d, d1, ta: t.a, type: t.type, ang: t.ang, signal: !!(X.sigs[a] || (D.nf[X.to[a]] & 1)), from: roadOf(a), to: roadOf(b), jn, lanes: laneInfo(a, t) || (X.len[a] < 45 && t.a > 0 && Math.abs(NavRoad.turnDeg(path[t.a - 1], a)) < 25 ? laneInfo(path[t.a - 1], t) : null), arms: armsOf(a, b, t), s: 0 }); }
    // できた線の、曲がる前後の向きと見くらべる。「斜め」でも続くカーブまで合わせて直角に近い所は「左折・右折」に、「左折・右折」でも実はほぼまっすぐな所（ずれた交差点・道のつなぎ目）は案内しない（車線の寄せ方も変わるので作り直す）
    { const hd = (p, q) => { const a = R.ptAt(p), b = R.ptAt(q); return Math.atan2(b[0] - a[0], b[1] - a[1]); }, drop = new Set(), flip = new Map(), M = R.man;
      M.forEach((m, k) => { if(m.start) return;
        // 折り返しに近い曲がりは、線を少しずつたどって左右を決める（180°の前後では角度の正負が当てにならない）
        if(m.type === "uturn" && m.ang === 180) return;      // 行き止まりの折り返し
        if(Math.abs(m.ang) >= 124 || m.type === "uturn"){ let c = 0, p = hd(Math.max(0, m.d - 6), Math.max(0.5, m.d - 1)); for(let d = m.d; d < Math.min(R.total - 2, m.d1 + 8); d += 1.5){ const q = hd(d, d + 1.5); c += wrapA(q - p); p = q; } c /= D2R; if(Math.abs(c) >= 100){ m.ang = c; m.type = c > 0 ? "sharpL" : Math.abs(c) >= 158 ? "uturn" : "sharpR"; m.lanes = laneInfo(path[m.ta], m) || m.lanes; if((c > 0) !== (turns.find((t) => t.a === m.ta).ang > 0) && !no) flip.set(m.ta, c); } return; } const pv = M[k - 1], nx = M[k + 1], lo = Math.max(0, m.d - 40, pv ? pv.d1 + 1 : 0), hi = Math.min(R.total, m.d1 + 42, nx ? nx.d - 1 : R.total), b0 = Math.max(lo, m.d - 8), a0 = Math.min(hi, m.d1 + 8); if(b0 - lo < 8 || hi - a0 < 8) return;
        const h = wrapA(hd(a0, hi) - hd(lo, b0)) / D2R, e = wrapA(hd(Math.max(a0, hi - 12), hi) - hd(Math.max(lo, m.d - 14), m.d)) / D2R;
        if(/slight/.test(m.type)){ if(Math.abs(e) >= 58 && Math.abs(e) < 150){ m.type = e > 0 ? "left" : "right"; m.ang = e; } else if(Math.abs(h) < 12 && Math.abs(m.ang) > 25) drop.add(m.ta); return; }
        if((Math.abs(h) < 26 && Math.abs(e) < 34) || (m.from && m.from === m.to && Math.abs(h) < 38)) drop.add(m.ta); else if(Math.abs(h) < 46 && Math.abs(m.ang) < 90){ m.type = h > 0 ? "slightL" : "slightR"; m.ang = h; } });
      if((drop.size || flip.size) && !no) return compose(sol, { has: (a) => drop.has(a), flip }); }
    R.man.push({ d: R.total, d1: R.total, type: "arrive", ang: 0, signal: false, from: "", to: "", jn: "", lanes: null, s: 0 });
    // 曲がる所・信号の時間を足した所要時間（平均）
    let ex = 0; for(const m of R.man) ex += lossOf(m); for(const s of R.sig) ex += s.g >= 0 ? NavRoad.sigWait(s) : 12; R.time = R.T[n - 1] + ex;
    return R;
  }
  const lossOf = (m) => m.type === "arrive" ? 0 : m.type === "uturn" ? 12 : /slight/.test(m.type) ? 2 : /R$|right/.test(m.type) ? 7 : 4;
  /* 曲がる手前の車線ごとの行ける向き（左の車線から順）。ok = 走る車線 */
  function laneInfo(a, t){
    const X = NavRoad.X, L = X.lanes[a]; if(!L || L.length < 2) return null; const segs = Traffic.segs, R = /R$|right|uturn/.test(t.type), n = L.length, out = [];
    for(let k = n - 1; k >= 0; k--){ let d = ""; for(const j of segs[L[k]].next){ const q = segs[j].kind; if(q === "s" && !d.includes("s")) d += "s"; if(q === "l" && !d.includes("l")) d += "l"; if(q === "r" && !d.includes("r")) d += "r"; }
      const ok = R ? k === 0 : k === n - 1, w = R ? "r" : "l"; if(ok && !/slight/.test(t.type) && !d.includes(w)) d += w; if(!d) d = "s"; out.push({ d, ok }); }
    return out;
  }
  /* 交差点の形（案内の絵に使う）: 入ってくる向きを上として、ほかの道の向き（度。正 = 左）と大きさ */
  function armsOf(a, b, t){ const X = NavRoad.X, n = X.to[a], out = []; for(let q = X.o0[n]; q < X.o0[n + 1]; q++){ const o = X.out[q]; if((o ^ a) === 1) continue; out.push([Math.round(NavRoad.turnDeg(a, o)), X.cls[o]]); }
    return out.filter((q) => Math.abs(q[0] - t.ang) > 22); }

  /* 車で着ける側が、いちばん近い道と違う駅。北長瀬駅は、市役所・市民病院のある南側の道（県道から入る方）へ。いちばん近い北側の細い道へは、線路を越えて回り込むことになる */
  const ACCESS = { "北長瀬駅": [-3114, 1528] };
  /* 目的地の付け方: タクシー・配達（auto）は車線の上の点なので、その車線の道へ */
  function goalOpt(tx, tz, opt){
    if(opt.exact){ const q = Traffic.locate(tx, tz, null, 6, 1, null)[0]; if(q && NavRoad.X.laneEdge && NavRoad.X.laneEdge.has(q.i)) return { lane: q.i }; }
    if(IDX){ const it = IDX.find((it) => ACCESS[it.n] && Math.abs(it.x - tx) < 40 && Math.abs(it.z - tz) < 40); if(it) return { at: ACCESS[it.n] }; }
    return null; }
  /* 目的地までの経路を探す。戻り: ルート / null。opt.mode: std・short・wide。道の地図がまだ読めていない時は、車線のつながりで探す */
  function plan(px, pz, yaw, tx, tz, opt){
    const t0 = performance.now(); opt = opt || {};
    if(!Traffic.ready) return null;
    if(!NavRoad.ready || !NavRoad.X.linked){ if(NavRoad.ready) NavRoad.relink(); else return planLane(px, pz, yaw, tx, tz); }
    const ST = NavRoad.starts(px, pz, yaw, opt.v || 0), GO = goalOpt(tx, tz, opt), GL = GO && GO.at ? NavRoad.goals(GO.at[0], GO.at[1]) : NavRoad.goals(tx, tz, GO); if(!ST.length || !GL.length) return planLane(px, pz, yaw, tx, tz);
    const sol = NavRoad.best(ST, GL, opt.mode || "std"); if(!sol) return planLane(px, pz, yaw, tx, tz);
    const R = compose(sol); R.mode = opt.mode || "std"; R.ms = performance.now() - t0; R.iters = sol.it; legs(R, px, pz, tx, tz); return R;
  }
  function legs(R, px, pz, tx, tz){
    const sd = Math.hypot(R.X[0] - px, R.Z[0] - pz), n = R.n; R.px0 = px; R.pz0 = pz; R.legS = sd > 6 ? [[px, pz], [R.X[0], R.Z[0]]] : null; R.legSL = R.legS ? sd : 0;
    const ex = R.X[n - 1], ez = R.Z[n - 1], dEnd = Math.hypot(tx - ex, tz - ez); R.legE = dEnd > 8 ? [[ex, ez], [tx, tz]] : null; R.legEL = R.legE ? dEnd : 0;
    const h = Math.atan2(R.X[n - 1] - R.X[Math.max(0, n - 3)], R.Z[n - 1] - R.Z[Math.max(0, n - 3)]); R.endSide = dEnd > 6 ? ((tx - ex) * Math.cos(h) - (tz - ez) * Math.sin(h) > 0 ? "左" : "右") : "";
  }
  /* ほかの案（距離優先・広い道優先）。おすすめと 8 割以上同じ道なら出さない */
  function routes(px, pz, yaw, tx, tz, v){
    const out = []; for(const mode of ["std", "short", "wide"]){ const R = plan(px, pz, yaw, tx, tz, { mode, v }); if(!R || !R.path) { if(R && !out.length) out.push(R); continue; }
      const set = new Set(R.path); let dup = false; for(const Q of out){ let same = 0, all = 0; for(const i of R.path){ const l = NavRoad.X.len[i]; all += l; if(Q.set.has(i)) same += l; } if(same / all > 0.85) dup = true; }
      const A0 = out[0]; if(A0 && A0.path){ const nar = (Q) => { let s = 0; for(const i of Q.path) if(NavRoad.X.cls[i] <= 1) s += NavRoad.X.len[i]; return s; }; if(!(R.total < A0.total - Math.max(80, A0.total * 0.03) || R.time < A0.time - 75 || (mode === "wide" && nar(R) < nar(A0) - 120))) dup = true; }      // 短くも早くも広くもない案は出さない
      if(dup) continue; R.set = set; R.via = viaOf(R); out.push(R); }
    return out;
  }
  /* 主に通る道の名前（長い順に 2 つまで、通る順） */
  function viaOf(R){ const L = new Map(), X = NavRoad.X; R.path.forEach((i, k) => { const n = roadOf(i); if(!n) return; const q = L.get(n) || { n, l: 0, k }; q.l += X.len[i]; L.set(n, q); }); return [...L.values()].filter((q) => q.l > Math.min(250, R.total * 0.12)).sort((a, b) => b.l - a.l).slice(0, 2).sort((a, b) => a.k - b.k).map((q) => q.n); }

  /* 残りの時間（秒）: 先の信号に着く時刻の現示を見て、赤なら青まで待つ */
  function etaFrom(R, prog, pace, t0){
    const T = (d) => { const k = idxAt(R, d), j = Math.min(R.n - 1, k + 1), L = R.D[j] - R.D[k] || 1; return R.T[k] + (R.T[j] - R.T[k]) * (d - R.D[k]) / L; };
    let t = 0, d0 = prog, T0 = T(prog); const E = []; for(const m of R.man) if(m.type !== "arrive" && m.d > prog - 1) E.push([m.d, lossOf(m), null]); for(const s of R.sig) if(s.d > prog - 1) E.push([s.d, 0, s]); E.sort((a, b) => a[0] - b[0]);
    for(const [d, loss, s] of E){ const T1 = T(d); t += (T1 - T0) / pace + loss; T0 = T1; if(!s) continue;
      if(s.g < 0){ t += 10; continue; } let w = 0; try { while(w < 130 && phaseState(s.g, s.ph, S.t + (t0 || 0) + t + w, s.ar) !== 0) w += 1; } catch(e){ w = 10; } if(w > 0) t += w + 3.5; }
    return t + (T(R.total) - T0) / pace + (R.legEL || 0) / 6;
  }

  /* ================= 現在地の追跡・案内 ================= */
  function idxAt(R, d){ let lo = 0, hi = R.n - 1; while(hi - lo > 1){ const m = (lo + hi) >> 1; if(R.D[m] <= d) lo = m; else hi = m; } return lo; }
  function project(R, x, z, d0, d1){
    let bl = 1e9, ba = 0; const lo = idxAt(R, Math.max(0, d0)), hi = Math.min(R.n - 2, idxAt(R, d1) + 1);
    for(let k = lo; k <= hi; k++){
      const x0 = R.X[k], z0 = R.Z[k], dx = R.X[k + 1] - x0, dz = R.Z[k + 1] - z0, L2 = dx * dx + dz * dz; let t = L2 > 1e-9 ? ((x - x0) * dx + (z - z0) * dz) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = x0 + dx * t, pz = z0 + dz * t, d = Math.hypot(px - x, pz - z);
      if(d < bl){ bl = d; ba = R.D[k] + Math.sqrt(L2) * t; }
    }
    return { lat: bl, arc: ba };
  }
  function tangentAt(R, d){ const a = R.ptAt(d - 3), b = R.ptAt(d + 3); const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; }
  function remDist(){ const R = st.R; if(!R) return st.target ? Math.hypot(st.target.x - Car.C.x, st.target.z - Car.C.z) : 0; return Math.max(0, R.total - st.prog) + R.legEL; }
  /* 残りの時間: 1 秒ごとに先まで計算し直し、間は時計どおりに減らす（表示がちらつかないよう、小さなずれはならす） */
  function remTime(){
    const R = st.R; if(!R) return 0; const now = S.t || 0;
    if(!R.path) return Math.max(0, (R.T[R.n - 1] - R.T[idxAt(R, st.prog)]) * 1.12 + R.legEL / 6 + R.legSL / 6);
    if(st.etaR !== R || now - st.etaT > 1 || now < st.etaT){ const e = now + etaFrom(R, st.prog, st.pace) + R.legSL / 6 * (st.joined ? 0 : 1); st.eta = st.etaR !== R || Math.abs(e - st.eta) > 25 ? e : st.eta + (e - st.eta) * 0.35; st.etaR = R; st.etaT = now; }
    return Math.max(0, st.eta - now);
  }

  /* ---- 音声 ---- */
  const Voice = { ok: typeof speechSynthesis !== "undefined", voice: null, last: "", t: 0, pend: null,
    pick(){ try{ const vs = speechSynthesis.getVoices(); this.voice = vs.find((v) => /^ja/i.test(v.lang)) || null; }catch(e){} },
    speak(text){
      try{ if(!Voice.voice) Voice.pick(); const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; if(Voice.voice) u.voice = Voice.voice; u.rate = 1.05;
        u.onend = () => { if(Voice.pend){ const t = Voice.pend; Voice.pend = null; Voice.speak(t); } }; speechSynthesis.speak(u); }catch(e){} },
    /* urgent: 話している途中でも割り込む（「まもなく右です」など）。ふつうは、いま話している案内が終わってから次を話す（最新の 1 件だけ待つ） */
    say(text, urgent){
      st.said = text; Voice.last = text; Voice.t = performance.now();
      if(!OPT.voice || !Voice.ok || (typeof Prefs !== "undefined" && Prefs.soundOn === false)) return;
      try{ if(urgent){ Voice.pend = null; speechSynthesis.cancel(); Voice.speak(text); }
        else if(speechSynthesis.speaking){ Voice.pend = text; } else Voice.speak(text); }catch(e){} },
    stop(){ Voice.pend = null; try{ if(Voice.ok) speechSynthesis.cancel(); }catch(e){} } };
  // [画面の言い方, 音声の言い方]
  const ACT = { straight: ["直進", "直進"], slightL: ["斜め左", "斜め左"], slightR: ["斜め右", "斜め右"], left: ["左折", "左"], right: ["右折", "右"], sharpL: ["左へ鋭く曲がる", "左へ大きく曲がる方向"], sharpR: ["右へ鋭く曲がる", "右へ大きく曲がる方向"], uturn: ["Uターン", "Uターン"], arrive: ["目的地", "目的地"] };
  const distSay = (m) => m >= 950 ? (m < 1300 ? "1キロ" : "約" + (Math.round(m / 500) / 2).toString().replace(/\.0$/, "") + "キロ") : Math.max(100, Math.round(m / 100) * 100) + "メートル";
  /* 曲がる所の呼び方: 交差点名 → 「2 つ目の信号」→ なし */
  function whereOf(R, mv, prog){ if(mv.jn) return mv.jn; if(!mv.signal || !R.sig) return ""; let n = 0; for(const s of R.sig) if(s.d > prog + 2 && s.d < mv.d + 12) n++; return n === 1 ? "次の信号" : n === 2 || n === 3 ? n + "つ目の信号" : "信号"; }
  /* 音声の時機: 遠く（大きな道は 700m）・中ほど（300m か 20 秒前）・直前（7 秒前）。先に言った物は飛ばす。直前のすぐ後に次の曲がりがあれば続けて言う */
  function announce(R, mv, d, v){
    if(!mv || (S.t - st.tPlan < 5 && st.prog < 20)) return;      // 案内の開始直後は、開始のメッセージを優先
    const near = Math.max(45, v * 6.5 + 12), midD = Math.max(200, Math.min(400, v * 21)), far = v > 11 ? 700 : 0;
    if(mv.type === "arrive"){ if(mv.s < 3 && d < Math.max(100, v * 9) && st.src !== "auto"){ mv.s = 3; Voice.say("まもなく目的地です。" + (R.endSide ? "目的地は、" + R.endSide + "側です。" : "")); } return; }
    if(mv.start) return;
    const act = ACT[mv.type][1], w = whereOf(R, mv, st.prog), at = w ? w + (mv.type === "uturn" ? "で、" : "を、") : "";
    if(mv.s < 3 && d < near){ mv.s = 3; const nx = R.man[R.man.indexOf(mv) + 1]; let tail = ""; if(nx && nx.type !== "arrive" && nx.d - mv.d1 < 130){ tail = "そのあとすぐ、" + ACT[nx.type][1] + "です。"; nx.s = Math.max(nx.s, 2); } else if(nx && nx.type === "arrive" && nx.d - mv.d1 < 130) tail = "そのあとすぐ、目的地です。"; Voice.say("まもなく、" + (/つ目/.test(w) ? "" : at) + act + "です。" + tail, true); }
    else if(mv.s < 2 && d < midD && d > near + 25){ mv.s = 2; let ln = ""; if(mv.lanes && mv.lanes.length >= 2 && !/slight/.test(mv.type)) ln = (/R$|right|uturn/.test(mv.type) ? "右" : "左") + "側の車線を走ってください。"; Voice.say(distSay(d) + "先、" + at + act + "です。" + ln); }
    else if(mv.s < 1 && far && d < far && d > midD + 180){ mv.s = 1; Voice.say(distSay(d) + "先、" + at + act + "です。"); }
  }

  /* ================= 目的地の設定・解除 ================= */
  function setTarget(t, src, opt){
    opt = opt || {}; NavRoad.load();
    st.target = { x: t.x, z: t.z, name: t.name || "目的地", r: t.r || 40, kind: t.kind || "" }; st.src = src || "user"; st.R = null; st.prog = 0; st.mi = 0; st.state = "routing"; st.fail = false; st.tPlan = -99; st.arrT = 0; st.dirty = true; st.quiet = !!opt.quiet; st.first = true; st.tmp = false; st.mode = opt.mode || "std"; st.hist = [];
    if(src !== "auto" && Prefs && Prefs.setM) pushRecent(st.target);
    ui.show(true);
  }
  function clear(src){
    if(src && st.src !== src) return;
    st.target = null; st.src = ""; st.R = null; st.state = "idle"; st.fail = false; Voice.stop(); st.dirty = true; Arrows.hide(); pinHide(); ui.show(false);
  }
  function pushRecent(t){
    if(!Prefs.getM) return; let L = Prefs.getM("navRecent", []); if(!Array.isArray(L)) L = [];
    L = L.filter((q) => q.name !== t.name); L.unshift({ name: t.name, x: Math.round(t.x), z: Math.round(t.z) }); Prefs.setM("navRecent", L.slice(0, 6));
  }
  function doPlan(reason){
    const m = me(), t = st.target; if(!t) return;
    const R = plan(m.x, m.z, m.yaw, t.x, t.z, { mode: st.mode, exact: st.src === "auto", v: reason === "init" ? 0 : m.v }); st.tPlan = S.t; st.nPlan++;
    if(!R){
      st.R = null; st.fail = true; st.state = "fail"; st.dirty = true;
      if(!st.quiet || reason !== "init") Voice.say("この目的地までのルートが見つかりません。直線で案内します。", true);
      Arrows.hide(); return;
    }
    st.R = R; st.prog = 0; st.mi = 0; st.joined = false; st.fail = false; st.state = "guide"; st.dirty = true; st.planMs = R.ms;
    while(st.mi < R.man.length - 1 && !R.man[st.mi].start && R.man[st.mi].d1 < 0.5) st.mi++;
    const ut = R.man[0] && R.man[0].start ? "まず、Uターンして反対の向きへ進んでください。" : "";
    if(reason === "init"){ if(st.src === "auto"){ if(!st.quiet) Voice.say(st.target.name + "へ案内します。" + ut); } else Voice.say("ルート案内を始めます。" + st.target.name + "まで、" + (R.total / 1000).toFixed(1) + "キロ、およそ" + fmtMin(remTime()) + "です。" + ut); }
    else if(reason === "off" || reason === "wrong") Voice.say(ut ? "ルートを探し直しました。" + ut : "新しいルートで案内します。", true);
    Arrows.dirty();
  }

  /* ================= 道路の上の矢印 =================
     走る線の上に、進む向きの山形を並べる（先 260m。曲がる所は細かく）。路面の傾きに沿わせ、少しずつ前へ流す。「道路の矢印」で出す・消すを選べる */
  const Arrows = (() => {
    let mesh = null, seq = null, flow = 0, at = -1, dirtyF = true; const N = 72, GAP = 7;
    const m4 = typeof THREE.Matrix4 === "function" ? new THREE.Matrix4() : null, vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), vp = new THREE.Vector3();
    function make(){
      // 山形: 先のとがった太い「く」の字（+Z = 進む向き）。外側に白い縁
      const P = [], C = [], I = []; const chev = (hw, L, th, y, r, g, b) => { const o = P.length / 3; const q = [[-hw, -L / 2], [0, L / 2], [hw, -L / 2], [hw, -L / 2 - th], [0, L / 2 - th], [-hw, -L / 2 - th]]; for(const [x, z] of q){ P.push(x, y, z); C.push(r, g, b); } I.push(o, o + 1, o + 4, o, o + 4, o + 5, o + 1, o + 2, o + 3, o + 1, o + 3, o + 4); };
      chev(1.12, 1.25, 1.12, 0, 1, 1, 1); chev(0.92, 1.1, 0.78, 0.012, 0.06, 0.78, 0.72);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
      mesh = new THREE.InstancedMesh(g, mat, N); mesh.name = "carNavArrows"; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; mesh.count = 0; scene.add(mesh);
    }
    /* 線の上 d の点の位置・向き・高さ（路面の高さに合わせる） */
    function pose(R, d, out){ const a = R.ptAt(d - 1), b = R.ptAt(d + 1), p = R.ptAt(d); let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); if(l < 1e-4) return false; dx /= l; dz /= l;
      const h = (x, z, y) => { const q = Car.hAt(x, z, y); return q === q && Math.abs(q - y) < 1.2 ? Math.max(q, y - 0.05) : y; }, y0 = h(a[0], a[1], a[2]), y1 = h(b[0], b[1], b[2]); out.x = p[0]; out.z = p[1]; out.y = Math.max((y0 + y1) / 2, h(p[0], p[1], p[2])); out.dx = dx; out.dz = dz; out.s = clamp((y1 - y0) / 2, -0.4, 0.4); return true; }
    const q = {};
    function update(dt){
      const R = st.R, on = OPT.line && carOn() && !!R && st.state !== "arrived"; if(!on){ if(mesh) mesh.visible = false; return; }
      if(!mesh) make(); flow = (flow + dt * 5) % GAP;
      // 流れる位置を含めて並べ直す（72 個の行列だけなので軽い）。高さは道のりごとに 1 度だけ求めて覚える
      if(!seq || seq.R !== R || dirtyF){ seq = { R, h: new Map() }; dirtyF = false; }
      let n = 0; const d0 = st.prog + 9, dEnd = Math.min(R.total - 1, st.prog + 260), first = Math.ceil((d0 - flow) / GAP) * GAP + flow;
      for(let d = first; d < dEnd && n < N; d += GAP){
        const key = Math.round(d * 2); let e = seq.h.get(key); if(e === undefined){ const o = {}; e = pose(R, key / 2, o) ? o : null; if(seq.h.size > 4000) seq.h.clear(); seq.h.set(key, e); } if(!e) continue;
        const far = d - st.prog, k = far > 190 ? Math.max(0.05, 1 - (far - 190) / 70) : far < 14 ? clamp((far - 8) / 6, 0.05, 1) : 1;      // 遠い端・手前は小さくして消す
        vz.set(e.dx, e.s, e.dz).normalize(); vx.set(e.dz, 0, -e.dx).normalize(); vy.crossVectors(vz, vx).normalize(); m4.makeBasis(vx, vy, vz); m4.scale(vp.set(k, k, k)); m4.setPosition(e.x, e.y + 0.09, e.z); mesh.setMatrixAt(n++, m4); }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.visible = n > 0;
    }
    return { update, hide(){ if(mesh) mesh.visible = false; }, dirty(){ dirtyF = true; }, pose, get mesh(){ return mesh; } };
  })();
  let pin = null;
  function pinShow(t){
    if(!pin){ const g = new THREE.Group(); const mb = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 120, 10, 1, true), mb(0xff3d8b, 0.42)); beam.position.y = 60; g.add(beam);
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.6, 40), mb(0xff3d8b, 0.85)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; g.add(ring);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshBasicMaterial({ map: canvasTex(128, 64, (c, w, h) => { for(let y = 0; y < 4; y++) for(let x = 0; x < 8; x++){ c.fillStyle = (x + y) % 2 ? "#111" : "#fff"; c.fillRect(x * w / 8, y * h / 4, w / 8, h / 4); } }), side: THREE.DoubleSide, fog: false })); flag.position.set(2.1, 13.5, 0); g.add(flag);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 15, 6), new THREE.MeshBasicMaterial({ color: 0x222222, fog: false })); pole.position.y = 7.5; g.add(pole);
      pin = { g, flag }; scene.add(g); }
    pin.g.position.set(t.x, Car.hAt(t.x, t.z) + 0.1, t.z); pin.g.visible = true;
  }
  function pinHide(){ if(pin) pin.g.visible = false; }

  /* ================= 毎フレーム ================= */
  let acc = 0, uiAcc = 0, mapAcc = 0, warm = false, lastMode = "";
  function tick(dt){
    const on = carOn();
    if(S.mode !== lastMode){ lastMode = S.mode; const nb = document.getElementById("nav-btn"); if(nb) nb.style.display = S.mode === "car" ? "" : "none"; if(S.mode !== "car"){ ui.closeMap(); ui.closePanel(); } }   // バスは専用の案内線があるので、ナビのボタンは出さない
    if(!on){ if(st.target && S.mode !== "car"){ clear(); } Arrows.hide(); return; }
    if(!warm && Traffic.ready){ warm = true; setTimeout(() => NavRoad.load().then(() => { if(NavRoad.ready && !NavRoad.X.linked) NavRoad.relink(); junctions(); }), 400); }   // 道の地図（450KB）は、車で走る時だけ読む
    Arrows.update(dt);
    acc += dt; if(acc < 0.1) return; const step = acc; acc = 0;
    const m = me();
    if(!st.target){ ui.show(false); return; }
    // 検索（初回・外れた時）。道の地図を読んでいる間は待つ（読めなければ、車線のつながりで探す）
    // v345: 道の地図が 8 秒たっても読めない時は、車線のつながりで先に案内を始め、読めたら探し直す（以前は届くまで案内が始まらなかった）
    if(st.state === "routing" && Traffic.ready){ const rd = NavRoad.ready || NavRoad.failed; if(rd || NavRoad.late){ st.tmp = !rd; doPlan(st.first ? "init" : "re"); st.first = false; } }
    else if(st.tmp && NavRoad.ready && st.state !== "arrived"){ st.tmp = false; doPlan("re"); }
    if(st.fail && S.t - st.tPlan > 12 && NavRoad.ready && Math.hypot(m.x - (st.failX || 0), m.z - (st.failZ || 0)) > 40){ st.failX = m.x; st.failZ = m.z; st.quiet = true; doPlan("init"); }      // 見つからなかった時は、動いてからもう一度探す
    if(st.R && st.state !== "arrived"){
      const R = st.R;
      // 乗ってからは「いまの位置の少し前後」だけを探す（折り返しや平行な道が近いと、先の区間に飛んで案内が飛ぶため）
      let p = st.joined ? project(R, m.x, m.z, st.prog - 25, st.prog + Math.max(50, m.v * step * 2.5 + 30)) : project(R, m.x, m.z, st.prog - 40, st.prog + 160);
      if(p.lat > 22){ const g = project(R, m.x, m.z, Math.max(0, st.prog - 60), Math.min(R.total, st.prog + 400)); if(g.lat < p.lat) p = g; }
      st.lat = p.lat;
      const tg0 = tangentAt(R, p.arc), hd = [Math.sin(m.yaw), Math.cos(m.yaw)], cosH = tg0[0] * hd[0] + tg0[1] * hd[1];
      // 外れた: 道の幅（中央の線は車線なので 12m）より離れて、線から離れる向きに走っている → すぐ。向きが合っている間（車線の違い・右折の膨らみ）は待つ
      const mvN = R.man[st.mi], lim = mvN && mvN.type !== "arrive" && st.prog > mvN.d - 45 && st.prog < mvN.d1 + 45 ? 19 : cosH > 0.7 ? 16 : 10;      // 大きな交差点の中は、曲がり方の違いで離れやすい
      if(p.lat <= lim || (p.lat <= 22 && m.v < 1.5)){ st.offT = 0; st.joined = true; if(p.arc > st.prog - 30) { if(Math.abs(p.arc - st.prog) > 0.2) st.dirty = true; st.prog = p.arc; } }
      else st.offT += step * (p.lat > 30 ? 2 : 1);
      // まだ道路に乗っていない間（駐車場・敷地から出る途中）は「外れた」と数えない（40 秒たっても乗れなければ探し直す）
      if(!st.joined && Math.hypot(m.x - R.px0, m.z - R.pz0) < R.legSL + 90 && S.t - st.tPlan < 40) st.offT = 0;
      // 逆走（最初の折り返しの途中は数えない）
      const first = R.man[0] && R.man[0].start && st.prog < 25 && S.t - st.tPlan < 25;
      if(m.v > 3 && cosH < -0.45 && p.lat < 14 && !first) st.wrongT += step; else st.wrongT = Math.max(0, st.wrongT - step * 2);
      if(st.offT > 1.1 && S.t - st.tPlan > 2.2){ st.offT = 0; doPlan("off"); return; }
      if(st.wrongT > 2.0 && S.t - st.tPlan > 3){ st.wrongT = 0; doPlan("wrong"); return; }
      // 本人の走る速さ（制限速度に対する比）。止まっている間・曲がっている間は数えない
      if(m.v > 5 && R.path){ const mv0 = R.man[st.mi], nearT = mv0 && Math.abs(mv0.d - st.prog) < 60; if(!nearT){ const k = clamp(m.v / (R.V[idxAt(R, st.prog)] * 0.88), 0.4, 1.8); st.pace += (clamp(k, 0.55, 1.7) - st.pace) * Math.min(1, step / 45); } }
      // 曲がり角の更新・音声
      while(st.mi < R.man.length - 1 && R.man[st.mi].d1 < st.prog - (R.man[st.mi].start ? 14 : -2)) st.mi++;
      if(R.man[st.mi] && R.man[st.mi].start && cosH > 0.7 && st.joined && p.lat < 8) st.mi++;
      const mv = R.man[st.mi]; if(mv){ announce(R, mv, Math.max(0, mv.d - st.prog), m.v); }
    }
    // 到着
    const dT = Math.hypot(st.target.x - m.x, st.target.z - m.z), done = st.R && st.joined && st.R.total - st.prog < 12;
    if(st.state !== "arrived" && st.state !== "routing" && (dT < (st.target.r || 40) || done) && (st.src !== "auto" || dT < 30)){
      if(st.src === "auto"){ if(st.state !== "near"){ st.state = "near"; } }
      else { st.state = "arrived"; st.arrT = 0; st.farEnd = dT > 160; Voice.say(st.farEnd ? "目的地の近くに着きました。車で行けるのはここまでです。案内を終わります。" : "目的地に着きました。案内を終わります。"); st.dirty = true; Snd.blip("done"); }
    }
    if(st.state === "arrived"){ st.arrT += step; if(st.arrT > 5){ clear(); return; } }
    mapAcc += step; if(mapAcc >= 0.5){ mapAcc = 0; ui.live(); }
    if(st.src === "user") pinShow(st.target); else pinHide();
    uiAcc += step; if(uiAcc >= 0.15 || st.dirty){ uiAcc = 0; st.dirty = false; ui.render(m, dT); }
  }

  /* ミニマップ用: 経路の点（x,z の列）。進行位置の少し後ろから d 先まで */
  function nextPoint(){
    const R = st.R; if(!R || !carOn()) return null; const mv = R.man[st.mi]; if(!mv) return null; const q = R.ptAt(mv.d);
    return { x: q[0], z: q[1], d: Math.max(0, mv.d - st.prog), type: mv.type };
  }
  function mapPoly(ahead){
    const R = st.R; if(!R || !carOn()) return null; const out = [], d0 = Math.max(0, st.prog - 30), d1 = Math.min(R.total, st.prog + (ahead || 3000));
    const step = Math.max(4, (d1 - d0) / 300);
    for(let d = d0; d <= d1 + 0.01; d += step){ const p = R.ptAt(d); out.push(p[0], p[1]); }
    return out;
  }

  /* ================= 検索 ================= */
  const kataToHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const nk = (s) => kataToHira(String(s).normalize("NFKC").toLowerCase()).replace(/[\s・･\-－ー]/g, "");
  const READ = [["岡山駅", "おかやまえき"], ["岡山城", "おかやまじょう うじょう からすじょう"], ["後楽園", "こうらくえん"], ["岡山大学", "おかやまだいがく"], ["県庁", "けんちょう"], ["市役所", "しやくしょ"], ["市民病院", "しみんびょういん"], ["大学病院", "だいがくびょういん"], ["赤十字", "せきじゅうじ"], ["川崎医科", "かわさきいか"], ["ハレノワ", "はれのわ"], ["オリエント", "おりえんと"], ["天満屋", "てんまや"], ["高島屋", "たかしまや"], ["北長瀬", "きたながせ"], ["大元", "おおもと"], ["西川原", "にしがわら"], ["法界院", "ほうかいいん"], ["備前三門", "びぜんみかど"], ["大安寺", "だいあんじ"], ["備前西市", "びぜんにしいち"], ["高島", "たかしま"], ["東岡山", "ひがしおかやま"], ["備前原", "びぜんはら"], ["津島", "つしま"], ["表町", "おもてちょう"], ["動物園", "どうぶつえん"], ["東山", "ひがしやま"], ["清輝橋", "せいきばし"], ["柳川", "やながわ"], ["城下", "しろした"], ["西川", "にしがわ"], ["岡南", "こうなん"], ["青江", "あおえ"], ["大供", "だいく"], ["奉還町", "ほうかんちょう"], ["中山下", "なかさんげ"], ["下石井", "しもいしい"], ["野田", "のだ"], ["平井", "ひらい"], ["南方", "みなみがた"], ["丸の内", "まるのうち"], ["駅", "えき"], ["病院", "びょういん"], ["学校", "がっこう"], ["小学校", "しょうがっこう"], ["中学", "ちゅうがく"], ["郵便局", "ゆうびんきょく"], ["公園", "こうえん"], ["神社", "じんじゃ"], ["美術館", "びじゅつかん"], ["博物館", "はくぶつかん"]];
  function buildIndex(){
    // k1 = 名前、kr = 名前の中の語（岡山駅 など）をひらがなに置き換えたもの（「おかやまえき」で始まる名前も先頭一致にするため）、k = 検索に使う全部
    IDX = POI.p.map(([n, c, x, z, al]) => { const k1 = nk(n); let kr = k1, ex = ""; for(const [a, b] of READ) if(n.includes(a)){ kr = kr.split(nk(a)).join(nk(b.split(" ")[0])); ex += " " + nk(b); } const A = al ? al.split(" ").map(nk) : null; return { n, c, x, z, k1, kr, A, k: k1 + " " + kr + ex + (A ? " " + A.join(" ") : "") }; });   // al = 別名・読み（「日赤」「どっぽかん」など。tools/pipeline/landmark/poi_names.py）
  }
  function usePOI(j){ POI = j; buildIndex(); junctions(); ui.poiReady(); }
  /* v345: 読めなかった時（失敗、または返事が来ないまま）は、間を空けて何度でも読み直す。以前は 1 度失敗すると、地点が空のままだった（検索・タクシーが使えない） */
  let poiFails = 0, poiTm = 0, poiRun = 0;      // poiFails = 失敗の数（遅いだけの時は数えない）
  function loadPOI(){
    if(POI) return; const id = ++poiRun; clearTimeout(poiTm);
    const again = (ms) => { clearTimeout(poiTm); poiTm = setTimeout(loadPOI, ms); };
    poiTm = setTimeout(() => { if(!POI && id === poiRun) loadPOI(); }, 30000 * Math.min(4, id));      // 返事が来ない（前の読み込みも生かしておき、先に届いた方を使う）
    getJSON("data/poi.json").then((j) => { if(POI) return; clearTimeout(poiTm); usePOI(j); }).catch((e) => { if(POI || id !== poiRun) return; console.warn("poi", e); poiFails++; again(Math.min(60000, 4000 * poiFails)); });
  }
  /* v336: 交差点の名前でも探せるようにする（OSM の信号の名前。同じ名前は真ん中の 1 つにまとめる） */
  let jnDone = false;
  function junctions(){ if(jnDone || !IDX || !NavRoad.ready) return; jnDone = true; const D = NavRoad.D, by = new Map(); for(const n in D.jn){ const s = D.names[D.jn[n]]; let a = by.get(s); if(!a) by.set(s, a = []); a.push(+n); }
    for(const [s, a] of by){ if(/交差点$/.test(s) && by.has(s.replace(/交差点$/, ""))) continue; const x = a.reduce((q, i) => q + NavRoad.nx[i], 0) / a.length, z = a.reduce((q, i) => q + NavRoad.nz[i], 0) / a.length, nm = /交差点$/.test(s) ? s : s + "交差点", k1 = nk(nm); let kr = k1; for(const [p, r] of READ) if(nm.includes(p)) kr = kr.split(nk(p)).join(nk(r.split(" ")[0])); IDX.push({ n: nm, c: 15, x, z, k1, kr, k: k1 + " " + kr }); } }
  const catName = (c) => c === 15 ? "交差点" : c === 1 ? "バス・電停" : (POI && POI.cats[c]) || "";
  function search(q, cat, from){   // from: 近さを測る所（省くと車の位置。生活モードの緊急ワープは歩いている所を渡す）
    if(!IDX) return []; const m = (from && Number.isFinite(from.x) && Number.isFinite(from.z)) ? from : me(), out = [];
    if(cat === "taxi"){ if(!POI.taxi) return out; for(const s of POI.taxi){ out.push({ n: s[2], c: -1, x: s[0], z: s[1], d: Math.hypot(s[0] - m.x, s[1] - m.z), label: "タクシー乗り場" }); } out.sort((a, b) => a.d - b.d); return out.slice(0, 30); }
    if(cat !== undefined && cat !== null && cat >= 0){ for(const it of IDX) if(it.c === cat){ out.push({ n: it.n, c: it.c, x: it.x, z: it.z, d: Math.hypot(it.x - m.x, it.z - m.z) }); } out.sort((a, b) => a.d - b.d); return out.slice(0, 30); }
    const k = nk(q || ""); if(!k) return out;
    for(const it of IDX){
      if(it.k.indexOf(k) < 0) continue; const same = it.k1 === k || it.kr === k || !!(it.A && it.A.includes(k)), head = same || it.k1.startsWith(k) || it.kr.startsWith(k) || !!(it.A && it.A.some((a) => a.startsWith(k))); if(k.length === 1 && !head) continue;
      let sc = head ? (same ? -1 : 0) : 1;   // 完全一致 → 先頭一致 → 途中に含む
      sc += (it.c === 0 ? -0.35 : it.c === 14 ? 0.4 : it.c === 15 ? 0.3 : it.c === 9 ? 0.2 : 0) + it.n.length * 0.01;       // 駅を前に・町やコンビニを後ろに・短い名前を前に
      out.push({ n: it.n, c: it.c, x: it.x, z: it.z, d: Math.hypot(it.x - m.x, it.z - m.z), sc, mt: head ? (same ? -1 : 0) : 1 }); }   // mt: 一致の種類（完全・先頭・途中）
    if(from) out.sort((a, b) => (a.mt - b.mt) || (a.d - b.d)); else out.sort((a, b) => (a.sc - b.sc) || (a.d - b.d)); return out.slice(0, 40);   // from を渡した時は、一致の種類ごとに近い順
  }
  /* 地図の点（タップした場所）の呼び名: 近い施設（60m 以内）、無ければ町名・道路名 */
  function nameAt(x, z){
    let best = null, bd = 70; if(IDX) for(const it of IDX){ if(it.c === 14 || (it.c === 15 && Math.hypot(it.x - x, it.z - z) > 30)) continue; const d = Math.hypot(it.x - x, it.z - z); if(d < bd){ bd = d; best = it; } }
    if(best) return best.n;
    const L = Loc.at ? Loc.at(x, z) : null; if(L) return (L.road ? L.road + "沿い（" : "") + (L.town || "") + (L.road ? "）" : "") + "付近";
    return "選んだ場所";
  }

  /* ================= 地図の絵（小さな地図・大きな地図で共通）=================
     日本の道路地図の色分け（国道 = 赤、主要地方道 = 緑、県道 = 黄、そのほか = 白）を元にした、このアプリの独自の配色。夜は暗い配色 */
  const Draw = (() => {
    const DAY = { bg: "#e8e4d9", road: ["#ffffff", "#ffffff", "#ffffff", "#f4dd87", "#a8cf97", "#f2a48d"], edge: ["#cdc5b3", "#c3baa6", "#ab9f86", "#c3a23f", "#679a56", "#c0604a"], txt: "#33291a", halo: "rgba(255,255,255,.93)", bld: [205, 198, 184], wat: [160, 201, 221], side: [226, 220, 206], jn: "#5b2d20" };
    const NIGHT = { bg: "#1b2430", road: ["#4a5667", "#515e70", "#5d6b7f", "#8f7f45", "#4f7d5c", "#a4604f"], edge: ["#28323f", "#28323f", "#222b37", "#3d3720", "#22392a", "#4a2b24"], txt: "#e9eef5", halo: "rgba(16,22,31,.92)", bld: [43, 53, 66], wat: [33, 66, 92], side: [35, 45, 57], jn: "#ffd9a8" };
    const pal = () => { const h = ((S.clock || 43200) / 3600) % 24; return h >= 18 || h < 5.7 ? NIGHT : DAY; };
    const ROUTE = "#0b9c94", ROUTE_D = "#075f5a";
    /* 見えている区間を種別ごとに集めて、縁 → 中の順に描く。v = { x0, z0, x1, z1, mpp, sx, sz }（sx・sz は m → 画素） */
    function roads(g, v){ for(const _ of roadsG(g, v)); }
    function rails(g, v){ for(const _ of railsG(g, v)); }
    function* roadsG(g, v){
      const X = NavRoad.X; if(!X) return; const P = pal(), BS = X.BS, seen = new Set(), by = [[], [], [], [], [], []], min = v.mpp > 26 ? 3 : v.mpp > 11 ? 2 : v.mpp > 7 ? 1 : 0;
      for(let a = Math.floor(v.x0 / BS); a <= Math.floor(v.x1 / BS); a++) for(let b = Math.floor(v.z0 / BS); b <= Math.floor(v.z1 / BS); b++) for(const e of X.bk.get(a * 4096 + b) || []){ if(seen.has(e)) continue; seen.add(e); const c = X.cls[e * 2]; if(c >= min) by[c].push(e); }
      const WM = [4, 5, 9, 9, 13, 15], MN = [0.7, 0.9, 2.2, 3, 3.6, 4.2]; g.lineCap = "round"; g.lineJoin = "round";
      const lay = (c, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for(const e of by[c]){ const p = X.geo[e]; g.moveTo(v.sx(p[0][0]), v.sz(p[0][1])); for(let k = 1; k < p.length; k++) g.lineTo(v.sx(p[k][0]), v.sz(p[k][1])); } g.stroke(); };
      const wd = (c) => Math.max(MN[c] * (v.k || 1), WM[c] / v.mpp);
      for(let c = min; c < 6; c++) if(by[c].length && (c >= 2 || v.mpp < 5)){ lay(c, wd(c) + 2 * (v.k || 1), P.edge[c]); yield; }
      for(let c = min; c < 6; c++) if(by[c].length){ lay(c, wd(c), c < 2 && v.mpp >= 5 ? P.edge[c] : P.road[c]); yield; }
    }
    /* 線路・路面電車・山陽道 */
    function* railsG(g, v){
      const line = (n, fx, fz, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); let pen = false; const m = 60 * v.mpp; const stp = Math.max(1, Math.round(v.mpp / 2)); for(let i = 0; i < n; i += stp){ const x = fx(i), z = fz(i); if(x < v.x0 - m || x > v.x1 + m || z < v.z0 - m || z > v.z1 + m){ pen = false; continue; } if(pen) g.lineTo(v.sx(x), v.sz(z)); else { g.moveTo(v.sx(x), v.sz(z)); pen = true; } } g.stroke(); g.setLineDash([]); };
      const k = v.k || 1; try{
        if(typeof MW !== "undefined" && MW.ready) for(const c of MW.chains){ const w = Math.max(1.5 * k, (c.kind === "main" ? 14 : 7) / v.mpp); line(c.n, (i) => c.X[i], (i) => c.Z[i], "#4a6fa5", w + 1.5 * k); line(c.n, (i) => c.X[i], (i) => c.Z[i], "#8fb0dc", w); yield; }
        if(typeof JR !== "undefined" && JR.ready) for(const L of JR.lines){ const w = Math.max((L.hs ? 3 : 2.2) * k, (L.hs ? 7 : 4) / v.mpp); line(L.n, (i) => L.p[3 * i], (i) => L.p[3 * i + 2], L.hs ? "#35588f" : "#4b4a4c", w); line(L.n, (i) => L.p[3 * i], (i) => L.p[3 * i + 2], "#f4f2ec", w * 0.5, [7 * k, 7 * k]); yield; }
        for(const q in S.routes){ const r = S.routes[q]; if(!r || !r.track) continue; line(r.track.length, (i) => r.track[i][0], (i) => r.track[i][2], "#a8457c", Math.max(1.5 * k, 3 / v.mpp)); yield; }
      }catch(e){}
    }
    /* 名前: 道の名前・番号は 420m おき、交差点の名前 */
    let LB = null;
    function labels(){ if(LB) return LB; const X = NavRoad.X, D = NavRoad.D; if(!X) return []; LB = []; const by = new Map();
      for(let e = 0; e < D.e.length; e++){ const c = X.cls[e * 2], i = e * 2; if(c < 2) continue; const nm = nameOf(i), rf = D.e[e][5] >= 0 ? D.names[D.e[e][5]].split(";")[0] : ""; const m = NavRoad.mid(i);
        for(const [t, kind] of [[nm, 0], [rf, 1]]){ if(!t || (kind === 0 && /^国道/.test(t))) continue; const key = kind + t, L = by.get(key) || []; if(L.some((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < (kind ? 620 : 480))) continue; L.push(m); by.set(key, L); LB.push({ x: m[0], z: m[1], t, kind, c }); } }
      const jn = new Map(); for(const n in D.jn){ const t = D.names[D.jn[n]].replace(/交差点$/, ""), a = jn.get(t) || []; a.push(+n); jn.set(t, a); }
      for(const [t, a] of jn) LB.push({ x: a.reduce((q, i) => q + NavRoad.nx[i], 0) / a.length, z: a.reduce((q, i) => q + NavRoad.nz[i], 0) / a.length, t, kind: 2, c: 9 });
      LB.sort((p, q) => q.kind - p.kind || q.c - p.c); return LB; }
    function shield(g, x, y, t, nat, k){ g.save(); g.translate(x, y); g.scale(k, k); g.beginPath();
      if(nat){ g.moveTo(0, 9); g.quadraticCurveTo(-11, 1, -9, -6); g.quadraticCurveTo(0, -10, 9, -6); g.quadraticCurveTo(11, 1, 0, 9); } else { for(let q = 0; q < 6; q++){ const a = Math.PI / 6 + q * Math.PI / 3; g.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 9.5); } } g.closePath();
      g.fillStyle = "#2b5aa8"; g.fill(); g.lineWidth = 1.4; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = "700 " + (t.length > 2 ? 7.5 : 9) + "px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 0, nat ? -1 : 0.5); g.restore(); }
    /* 文字を描く。to(x, z) → 画面の位置（回した地図でも文字は立てる）。box = 先に描いた物の場所 */
    function names(g, v, to, W, H, box){
      const P = pal(), k = v.k || 1, mpp = v.mpp; g.textAlign = "center"; g.textBaseline = "middle"; box = box || [];
      const free = (b) => !box.some((q) => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]));
      for(const l of labels()){ if(l.x < v.x0 || l.x > v.x1 || l.z < v.z0 || l.z > v.z1) continue; if(l.kind === 2 ? mpp > 5.5 : l.kind === 1 ? mpp > 40 || (l.c < 5 && mpp > 14) : mpp > 9) continue;
        const [x, y] = to(l.x, l.z), fs = (l.kind === 2 ? 11.5 : 11) * k, w = l.kind === 1 ? 22 * k : l.t.length * fs + 6 * k, h = l.kind === 1 ? 21 * k : fs + 5 * k, b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if(b[0] < 2 || b[1] < 2 || b[2] > W - 2 || b[3] > H - 2 || !free(b)) continue; box.push(b);
        if(l.kind === 1){ shield(g, x, y, l.t, l.c === 5, k); continue; }
        g.font = (l.kind === 2 ? "700 " : "600 ") + fs + "px 'Hiragino Sans','Noto Sans JP',system-ui,sans-serif"; g.lineWidth = 3.2 * k; g.strokeStyle = P.halo; g.lineJoin = "round"; g.strokeText(l.t, x, y); g.fillStyle = l.kind === 2 ? P.jn : P.txt; g.fillText(l.t, x, y); }
      g.textAlign = "left"; return box; }
    /* 経路の線と進む向きの山形。pts = [x, y, x, y …]（画素） */
    function route(g, pts, k, opt){ opt = opt || {}; if(pts.length < 4) return; g.lineCap = "round"; g.lineJoin = "round"; const tr = () => { g.beginPath(); g.moveTo(pts[0], pts[1]); for(let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
      g.strokeStyle = "#fff"; g.lineWidth = (opt.w || 7) * k + 4.5 * k; tr(); g.strokeStyle = opt.col || ROUTE; g.lineWidth = (opt.w || 7) * k; tr(); if(opt.plain) return;
      g.strokeStyle = "#fff"; g.lineWidth = 2 * k; const gap = 34 * k, s = 3.3 * k; let a = gap * 0.6; for(let i = 2; i < pts.length; i += 2){ const x0 = pts[i - 2], y0 = pts[i - 1], dx = pts[i] - x0, dy = pts[i + 1] - y0, L = Math.hypot(dx, dy); if(L < 1e-6) continue; const ux = dx / L, uy = dy / L; let t = a; while(t < L){ const cx = x0 + ux * t, cy = y0 + uy * t; g.beginPath(); g.moveTo(cx - ux * s - uy * s, cy - uy * s + ux * s); g.lineTo(cx + ux * s * 0.6, cy + uy * s * 0.6); g.lineTo(cx - ux * s + uy * s, cy - uy * s - ux * s); g.stroke(); t += gap; } a = t - L; } }
    function car(g, x, y, rot, k){ g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5.5); g.lineTo(-9, 10); g.closePath(); g.lineJoin = "round"; g.lineWidth = 5; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#f0a020"; g.fill(); g.lineWidth = 1.4; g.strokeStyle = "#5a3a06"; g.stroke(); g.restore(); }
    function pinAt(g, x, y, c, k){ k = k || 1; g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-14, -16, -12, -34, 0, -34); g.bezierCurveTo(12, -34, 14, -16, 0, 0); g.fillStyle = c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = "#fff"; g.stroke(); g.beginPath(); g.arc(0, -22, 4.5, 0, 7); g.fillStyle = "#fff"; g.fill(); g.restore(); }
    /* 建物・水面・歩道（走行格子から。道は上に線で描く） */
    function ground(img, w, h, x0, z0, mpp, j0, j1){   // j0・j1: この行から、この行の前まで（省けば全部）
      const G = Car.G, Wl = S._WL, P = pal(), px = new Uint32Array(img.data.buffer), rgb = (c) => ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0, hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), BG = rgb(hex(P.bg)), BL = rgb(P.bld), WA = rgb(P.wat), SI = rgb(P.side), RO = rgb(hex(P.road[2]));
      if(!G){ px.fill(BG); return; }
      for(let j = j0 || 0, je = j1 === undefined ? h : Math.min(h, j1); j < je; j++){ const z = z0 + (j + 0.5) * mpp, cj = Math.floor((z - G.z0) / G.step); for(let i = 0; i < w; i++){ const x = x0 + (i + 0.5) * mpp, ci = Math.floor((x - G.x0) / G.step); let c = BG;
        if(ci >= 0 && cj >= 0 && ci < G.nx && cj < G.nz){ const q = cj * G.nx + ci, kd = G.K[q]; if(kd === 9) c = BL; else if(kd === 1) c = mpp <= 4 ? RO : SI; else if(kd > 0) c = SI; else if(Wl){ const wi = Math.round((x - Wl.x0) / Wl.step), wj = Math.round((z - Wl.z0) / Wl.step); if(wi >= 0 && wj >= 0 && wi < Wl.nx && wj < Wl.nz){ const v = Wl.A[wj * Wl.nx + wi]; if(v !== -32768 && v > G.H[q] + 30) c = WA; } } }
        px[j * w + i] = c; } }
    }
    return { roads, rails, roadsG, railsG, names, route, car, pinAt, ground, pal, shield, ROUTE, ROUTE_D };
  })();
  /* 案内の絵: 交差点の形（薄い線）と、進む道（太い矢印）。mv = { type, ang, arms }。size = 絵の 1 辺（画素） */
  function icon(g, mv, size){
    const type = typeof mv === "string" ? mv : mv.type, W = size || 168, k = W / 168; g.save(); g.clearRect(0, 0, W, W); g.scale(k, k); g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#fff"; g.fillStyle = "#fff";
    if(type === "arrive"){ g.lineWidth = 10; g.beginPath(); g.moveTo(52, 138); g.lineTo(52, 32); g.stroke(); g.beginPath(); g.moveTo(55, 34); g.lineTo(128, 34); g.lineTo(108, 60); g.lineTo(128, 86); g.lineTo(55, 86); g.closePath(); g.fill(); g.restore(); return; }
    if(type === "uturn"){ g.lineWidth = 20; g.beginPath(); g.moveTo(58, 146); g.lineTo(58, 70); g.bezierCurveTo(58, 22, 118, 22, 118, 70); g.lineTo(118, 96); g.stroke(); g.beginPath(); g.moveTo(94, 94); g.lineTo(118, 130); g.lineTo(142, 94); g.closePath(); g.fill(); g.restore(); return; }   // 日本は左側通行なので、右へ折り返す
    const DEF = { straight: 0, slightL: 40, slightR: -40, left: 90, right: -90, sharpL: 140, sharpR: -140 }, a = clamp(mv.ang === undefined ? DEF[type] || 0 : mv.ang, -150, 150) * D2R, cx = 84, cy = 88, dir = (t) => [-Math.sin(t), -Math.cos(t)];
    g.strokeStyle = "rgba(255,255,255,.34)"; for(const [t, c] of mv.arms || []){ const d = dir(t * D2R); g.lineWidth = 6 + c * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + d[0] * 60, cy + d[1] * 60); g.stroke(); }
    const d = dir(a), ex = cx + d[0] * 42, ey = cy + d[1] * 42; g.strokeStyle = "#fff"; g.lineWidth = 20; g.beginPath(); g.moveTo(cx, 148); g.lineTo(cx, cy + 16); g.quadraticCurveTo(cx, cy, cx + d[0] * 14, cy + d[1] * 14); g.lineTo(ex, ey); g.stroke();
    const px = -d[1], py = d[0]; g.beginPath(); g.moveTo(ex + d[0] * 32, ey + d[1] * 32); g.lineTo(ex + px * 25, ey + py * 25); g.lineTo(ex - px * 25, ey - py * 25); g.closePath(); g.fill(); g.restore();
  }
  /* 車線の絵（1 車線ぶん）。d = 行ける向き（s・l・r の組み合わせ）、ok = 走る車線 */
  const LANE_P = { s: ["M14 11V35", "M14 3l-6 9h12z"], l: ["M14 35V21q0-6-6-6H8", "M1 15l8-5.5v11z"], r: ["M14 35V21q0-6 6-6h0", "M27 15l-8-5.5v11z"] };
  const laneSvg = (q) => { const c = q.ok ? "#fff" : "rgba(255,255,255,.36)"; return '<span class="' + (q.ok ? "ok" : "") + '"><svg viewBox="0 0 28 38" aria-hidden="true">' + [...q.d].map((e) => LANE_P[e] ? '<path d="' + LANE_P[e][0] + '" fill="none" stroke="' + c + '" stroke-width="3.6"/><path d="' + LANE_P[e][1] + '" fill="' + c + '"/>' : "").join("") + "</svg></span>"; };

  /* ================= 画面（案内の帯・検索・大きな地図とルートの比較）================= */
  const ui = (() => {
    const css = `
.navb{ position:fixed; z-index:12; left:50%; top:calc(58px + env(safe-area-inset-top,0px)); transform:translateX(-50%); width:min(430px, calc(100% - 24px)); display:none; background:var(--oka-ink-a,rgba(14,20,29,.9)); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:var(--oka-r,14px); box-shadow:var(--oka-shadow,0 12px 36px rgba(0,0,0,.42)); backdrop-filter:blur(10px) saturate(1.2); color:var(--oka-paper,#eef2f6); font-family:var(--oka-sans,inherit); overflow:hidden; }
.navb.on{ display:block; }
.navb-main{ display:grid; grid-template-columns:84px 1fr; gap:14px; align-items:center; padding:10px 14px 10px 10px; background:#0a6b66; }
.navb.auto .navb-main{ background:#8a5310; } .navb.arrived .navb-main{ background:#2d6b3c; } .navb.fail .navb-main{ background:#7a3324; } .navb.near .navb-main{ background:#0b8a82; }
.navb-main canvas{ width:84px; height:84px; display:block; }
.navb-t{ min-width:0; } .navb-t b{ display:block; font-size:38px; line-height:1; color:#fff; font-variant-numeric:tabular-nums; letter-spacing:-.01em; font-weight:800; }
.navb-t span{ display:block; font-size:18px; font-weight:800; color:#fff; margin-top:5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.navb-t small{ display:block; font-size:13px; color:rgba(255,255,255,.82); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-height:17px; }
.navb-ln{ display:none; gap:3px; padding:6px 12px; background:rgba(0,0,0,.28); justify-content:center; } .navb-ln.on{ display:flex; }
.navb-ln span{ width:32px; height:38px; border-radius:6px; display:grid; place-items:center; } .navb-ln span.ok{ background:#0b9c94; } .navb-ln svg{ width:25px; height:34px; display:block; }
.navb-nx{ display:none; align-items:center; gap:7px; padding:6px 14px; font-size:13.5px; border-top:1px solid var(--oka-line,rgba(255,255,255,.13)); color:var(--oka-paper,#eef2f6); } .navb-nx.on{ display:flex; } .navb-nx canvas{ width:24px; height:24px; } .navb-nx b{ color:#fff; }
.navb-sub{ display:flex; justify-content:space-between; align-items:baseline; gap:12px; padding:7px 14px; border-top:1px solid var(--oka-line,rgba(255,255,255,.13)); font-size:13px; color:var(--oka-dim,#a3afbf); white-space:nowrap; } .navb-sub b{ color:#fff; font-size:16px; font-variant-numeric:tabular-nums; } #navb-to{ overflow:hidden; text-overflow:ellipsis; flex:0 1 auto; min-width:0; order:9; }
.navb-btns{ display:flex; gap:6px; padding:0 12px 10px; } .navb-btns button{ flex:1; font:600 12px var(--oka-sans,inherit); color:var(--oka-paper,#eef2f6); background:rgba(255,255,255,.07); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:var(--oka-r-s,10px); padding:6px 4px; cursor:pointer; white-space:nowrap; } .navb-btns button:hover{ background:rgba(255,255,255,.14); } .navb-btns button.on{ border-color:#19d3c5; color:#7ff0e6; } #navb-stop{ border-color:#e85a39; color:#ffc4b3; }
/* 広い画面: 帯は左上に置いて前の道と信号をふさがない。ミッション・タクシーの札はその下（--navb-b = 帯の下端） */
@media (min-width:901px) and (min-height:481px){ body:not(.life-drive) .navb{ left:12px; transform:none; width:338px; } body:not(.life-drive) .navb-main{ grid-template-columns:76px 1fr; gap:12px; } body:not(.life-drive) .navb-main canvas{ width:76px; height:76px; }
  html body.nav-on:not(.life-drive) .qhud, html body.nav-on:not(.life-drive) .txcol{ top:calc(var(--navb-b,320px) + 8px); } html body.nav-on:not(.life-drive) .stpop{ top:calc(96px + env(safe-area-inset-top,0px)); } }
@media (max-width:900px) and (min-height:481px){ html body.nav-on .qhud, html body.nav-on .txcol, html body.nav-on .navi, html body.nav-on .stpop{ top:calc(var(--navb-b,250px) + 8px); } }
@media (max-width:619px){ .navb-main{ grid-template-columns:58px 1fr; padding:7px 10px 7px 8px; gap:10px; } .navb-main canvas{ width:58px; height:58px; } .navb-t b{ font-size:27px; } .navb-t span{ font-size:15px; margin-top:3px; } .navb-t small{ font-size:12px; min-height:0; } .navb-ln span{ height:32px; } .navb-ln svg{ height:28px; }
  body.nav-on .navi{ transform:scale(.62); transform-origin:top right; }
  .qtoast{ left:12px; width:calc(100% - 24px); max-width:none; box-sizing:border-box; transform:translate(0,-8px); } .qtoast.on{ transform:translate(0,0); }
  body.nav-on .qtoast{ top:auto; bottom:calc(206px + env(safe-area-inset-bottom,0px)); max-width:none; }
  .navb:not(.open) .navb-btns{ display:none; } .navb.open{ z-index:14; } .navb-main{ cursor:pointer; } .navb-btns{ flex-wrap:wrap; } .navb-btns button{ flex:1 0 30%; }
  #carui .topright .iconbtn small{ display:none; } .navbtn{ padding:0 9px; } }
.navbtn{ font-family:inherit; width:auto !important; padding:0 12px; white-space:nowrap; font-size:13px; } .navbtn small{ opacity:.6; margin-left:4px; }
.navp{ position:fixed; inset:0; z-index:30; display:none; align-items:flex-start; justify-content:center; padding:calc(54px + env(safe-area-inset-top,0px)) 12px 12px; background:rgba(4,7,12,.5); font-family:var(--oka-sans,inherit); }
.navp.on{ display:flex; }
.navp-card{ width:min(560px,100%); max-height:100%; display:flex; flex-direction:column; background:var(--oka-ink,#121a24); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:18px; box-shadow:0 24px 60px rgba(0,0,0,.55); color:var(--oka-paper,#eef2f6); overflow:hidden; }
.navp-h{ display:flex; align-items:center; gap:10px; padding:14px 16px 10px; } .navp-h b{ font-size:18px; flex:1; }
.navp button{ font-family:inherit; cursor:pointer; }
.navp-x{ font-size:18px; color:var(--oka-paper,#eef2f6); background:rgba(255,255,255,.07); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:10px; width:34px; height:34px; }
.navp-in{ display:flex; gap:8px; padding:0 16px 10px; } .navp-in input{ flex:1; min-width:0; font-family:inherit; font-size:16px; color:#fff; background:#0b1119; border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:10px; padding:11px 13px; outline:none; } .navp-in input:focus{ border-color:#19d3c5; }
.navp-in button{ font-size:13px; font-weight:700; color:#fff; background:#0a7d77; border:0; border-radius:10px; padding:0 14px; white-space:nowrap; }
.navp-chips{ display:flex; flex-wrap:wrap; gap:6px; padding:0 16px 10px; } .navp-chips button{ font-size:12.5px; color:var(--oka-paper,#eef2f6); background:rgba(255,255,255,.07); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:999px; padding:5px 12px; } .navp-chips button.on{ background:#0a7d77; border-color:#19d3c5; }
.navp-cur{ margin:0 16px 10px; padding:10px 12px; border-radius:10px; background:rgba(25,211,197,.12); font-size:14px; display:none; } .navp-cur.on{ display:block; } .navp-cur b{ color:#fff; } .navp-cur small{ display:block; color:var(--oka-dim,#a3afbf); margin-top:2px; } .navp-cur button{ margin-top:8px; font-size:13px; color:#ffc4b3; background:transparent; border:1px solid #e85a39; border-radius:8px; padding:5px 12px; }
.navp-lbl{ padding:2px 18px 4px; font-size:12px; color:var(--oka-dim,#a3afbf); }
.navp-res{ overflow:auto; padding:0 10px 8px; flex:1; min-height:60px; max-height:46vh; }
.navp-row{ display:grid; grid-template-columns:1fr auto; gap:10px; align-items:center; width:100%; text-align:left; padding:9px 10px; border-radius:10px; border:0; background:transparent; color:inherit; } .navp-row:hover, .navp-row:focus-visible{ background:rgba(25,211,197,.14); outline:none; }
.navp-row .nm{ display:block; font-size:15px; color:#fff; font-weight:700; } .navp-row .sb{ font-size:12px; color:var(--oka-dim,#a3afbf); } .navp-row .ds{ font-size:13px; color:#7ff0e6; font-variant-numeric:tabular-nums; text-align:right; }
.navp-empty{ padding:12px 14px; font-size:13.5px; color:var(--oka-dim,#a3afbf); }
.navp-opts{ display:flex; gap:8px; padding:10px 16px 14px; border-top:1px solid var(--oka-line,rgba(255,255,255,.13)); flex-wrap:wrap; } .navp-opts button{ font-size:13px; color:var(--oka-paper,#eef2f6); background:rgba(255,255,255,.07); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:10px; padding:7px 12px; } .navp-opts button.on{ color:#7ff0e6; border-color:#19d3c5; }
.navmap{ position:fixed; inset:0; z-index:31; display:none; background:#e8e4d9; font-family:var(--oka-sans,inherit); }
.navmap.on{ display:block; } .navmap canvas{ position:absolute; inset:0; width:100%; height:100%; touch-action:none; cursor:grab; }
.navmap-top{ position:absolute; left:12px; right:12px; top:calc(12px + env(safe-area-inset-top,0px)); display:flex; gap:8px; align-items:center; pointer-events:none; }
.navmap-top > *{ pointer-events:auto; } .navmap-top .ttl{ background:var(--oka-ink-a,rgba(14,20,29,.9)); color:var(--oka-paper,#eef2f6); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:10px; padding:10px 14px; font-size:14px; font-weight:700; max-width:460px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.navmap-top button, .navmap-side button{ font-family:inherit; font-size:16px; font-weight:700; color:var(--oka-paper,#eef2f6); background:var(--oka-ink-a,rgba(14,20,29,.9)); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:10px; min-width:42px; height:42px; cursor:pointer; padding:0 12px; }
.navmap-side{ position:absolute; right:12px; top:calc(12px + env(safe-area-inset-top,0px)); display:flex; flex-direction:column; gap:6px; }
.navmap-sheet{ position:absolute; left:12px; bottom:calc(14px + env(safe-area-inset-bottom,0px)); width:min(400px, calc(100% - 24px)); background:var(--oka-ink,#121a24); border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); border-radius:18px; padding:16px; box-sizing:border-box; color:var(--oka-paper,#eef2f6); display:none; box-shadow:0 18px 50px rgba(0,0,0,.45); }
.navmap-sheet.on{ display:block; } .navmap-sheet > b{ font-size:18px; display:block; } .navmap-sheet > small{ color:var(--oka-dim,#a3afbf); font-size:13px; }
.navr{ display:flex; flex-direction:column; gap:6px; margin-top:10px; } .navr button{ display:grid; grid-template-columns:auto 1fr auto; gap:2px 10px; align-items:baseline; text-align:left; font-family:inherit; color:inherit; background:rgba(255,255,255,.06); border:2px solid transparent; border-radius:12px; padding:9px 12px; cursor:pointer; } .navr button.on{ border-color:#19d3c5; background:rgba(25,211,197,.14); }
.navr .t{ font-size:20px; font-weight:800; color:#fff; font-variant-numeric:tabular-nums; } .navr .k{ font-size:13px; font-weight:700; color:#7ff0e6; } .navr .d{ font-size:14px; font-variant-numeric:tabular-nums; } .navr .v{ grid-column:1 / -1; font-size:12.5px; color:var(--oka-dim,#a3afbf); }
.navmap-sheet .bt{ display:flex; gap:8px; margin-top:12px; } .navmap-sheet .bt button{ flex:1; font:700 15px var(--oka-sans,inherit); border-radius:10px; padding:12px; cursor:pointer; border:1px solid var(--oka-line-2,rgba(255,255,255,.22)); color:var(--oka-paper,#eef2f6); background:rgba(255,255,255,.07); } .navmap-sheet .bt button.go{ background:var(--oka-red,#d5482a); color:#fff; border-color:var(--oka-red-hi,#e85a39); flex:2; }
`;
    let built = false, banner, ic, ic2, panel, mapEl;
    const KIND = { std: "おすすめ", short: "距離優先", wide: "広い道優先" };
    function dom(){
      if(built) return; built = true;
      const sty = document.createElement("style"); sty.textContent = css; document.head.appendChild(sty);
      const div = document.createElement("div");
      div.innerHTML = `
<div class="navb" id="navb" role="status" aria-live="off"><div class="navb-main"><canvas id="navb-ic" width="168" height="168"></canvas><div class="navb-t"><b id="navb-dist">--</b><span id="navb-act">--</span><small id="navb-road"></small></div></div>
<div class="navb-ln" id="navb-ln"></div><div class="navb-nx" id="navb-nx"><span>その先</span><canvas id="navb-ic2" width="56" height="56"></canvas><b id="navb-nd"></b><span id="navb-nn"></span></div>
<div class="navb-sub"><span id="navb-arr">--</span><span id="navb-eta">--</span><span id="navb-rem">--</span><span id="navb-to">目的地</span></div>
<div class="navb-btns"><button type="button" id="navb-voice">音声 ON</button><button type="button" id="navb-line" title="道路の矢印">矢印 ON</button><button type="button" id="navb-map">地図</button><button type="button" id="navb-set">目的地</button><button type="button" id="navb-stop" title="案内終了">終了</button></div></div>
<div class="navp" id="navp"><div class="navp-card"><div class="navp-h"><b>どこへ行きますか</b><button class="navp-x" id="navp-x" type="button" aria-label="閉じる">×</button></div>
<div class="navp-cur" id="navp-cur"></div>
<div class="navp-in"><input id="navp-q" type="search" placeholder="名前で探す（岡山城、イオン、柳川、北長瀬駅）" autocomplete="off" enterkeyhint="search"><button type="button" id="navp-map">地図で選ぶ</button></div>
<div class="navp-chips" id="navp-chips"></div><div class="navp-lbl" id="navp-lbl"></div><div class="navp-res" id="navp-res"></div>
<div class="navp-opts"><button type="button" id="navp-voice">音声案内</button><button type="button" id="navp-line">道路の矢印</button></div></div></div>
<div class="navmap" id="navmap"><canvas id="navmap-cv"></canvas><div class="navmap-top"><button type="button" id="navmap-x">← もどる</button><div class="ttl" id="navmap-ttl">地図を押して目的地を選ぶ</div></div>
<div class="navmap-side"><button type="button" id="navmap-zi" aria-label="拡大">＋</button><button type="button" id="navmap-zo" aria-label="縮小">－</button><button type="button" id="navmap-me" aria-label="いまの場所">⌖</button></div>
<div class="navmap-sheet" id="navmap-sheet"><b id="navmap-sn">--</b><small id="navmap-sd">--</small><div class="navr" id="navmap-r"></div><div class="bt"><button type="button" id="navmap-cancel">やめる</button><button type="button" class="go" id="navmap-go">案内を始める</button></div></div></div>`;
      while(div.firstChild) document.body.appendChild(div.firstChild);
      banner = $("navb"); ic = $("navb-ic").getContext("2d"); ic2 = $("navb-ic2").getContext("2d"); panel = $("navp"); mapEl = $("navmap");
      banner.addEventListener("click", (e) => { if(!matchMedia("(max-width:619px),(max-height:480px)").matches) return; const b = e.target.closest && e.target.closest("button"); if(b){ if(b.id !== "navb-voice" && b.id !== "navb-line") banner.classList.remove("open"); return; } banner.classList.toggle("open"); });
      // 車の画面のボタン
      const tr = document.querySelector("#carui .topright");
      if(tr){ const b = document.createElement("button"); b.className = "iconbtn navbtn"; b.id = "nav-btn"; b.type = "button"; b.title = "ナビ（G）"; b.innerHTML = "ナビ <small>G</small>"; tr.insertBefore(b, tr.firstChild); b.addEventListener("click", () => openPanel()); }
      const voice = () => { OPT.voice = !OPT.voice; if(!OPT.voice) Voice.stop(); savePref(); syncOpts(); }, line = () => { OPT.line = !OPT.line; savePref(); syncOpts(); Arrows.dirty(); };
      $("navb-voice").addEventListener("click", voice); $("navp-voice").addEventListener("click", voice); $("navb-line").addEventListener("click", line); $("navp-line").addEventListener("click", line);
      $("navb-map").addEventListener("click", () => openMap(false));
      $("navb-set").addEventListener("click", () => openPanel());
      $("navb-stop").addEventListener("click", () => { clear(); });
      $("navp-x").addEventListener("click", closePanel);
      $("navp-map").addEventListener("click", () => { closePanel(); openMap(true); });
      panel.addEventListener("click", (e) => { if(e.target === panel) closePanel(); });
      const q = $("navp-q"); q.addEventListener("input", () => renderList()); q.addEventListener("keydown", (e) => { e.stopPropagation(); if(e.key === "Enter" && !e.isComposing){ const r = listNow[0]; if(r) choose(r); } if(e.key === "Escape") closePanel(); }); q.addEventListener("keyup", (e) => e.stopPropagation());
      const ch = $("navp-chips"); ch.innerHTML = "";
      for(const [lab, c] of [["タクシー乗り場", "taxi"], ["駅", 0], ["病院", 2], ["コンビニ", 9], ["スーパー", 8], ["商業施設", 7], ["ホテル", 10], ["観光・文化", 11], ["公園・運動", 12], ["学校", 4], ["大学・短大", 3], ["公共施設", 5], ["郵便局", 6], ["寺社", 13], ["バス・電停", 1]]){
        const b = document.createElement("button"); b.type = "button"; b.textContent = lab; b.dataset.c = c; b.addEventListener("click", () => { catSel = catSel === c ? null : c; $("navp-q").value = ""; renderList(); }); ch.appendChild(b); }
      addEventListener("keydown", (e) => { if(e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const a = document.activeElement; if(a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) return;
        if((e.key === "g" || e.key === "G") && carOn()){ if(mapEl.classList.contains("on")) closeMap(); else if(panel.classList.contains("on")) closePanel(); else openPanel(); }
        else if(e.key === "Enter" && mapEl.classList.contains("on") && pick && !(a && a.tagName === "BUTTON")) go();
        else if(e.key === "Escape"){ if(mapEl.classList.contains("on")) closeMap(); else if(panel.classList.contains("on")) closePanel(); } });
      { let hb = -1; const mz_ = () => { const r = banner.getBoundingClientRect(), b = r.height ? Math.round(r.bottom) : 0; if(b && b !== hb){ hb = b; document.documentElement.style.setProperty("--navb-b", b + "px"); } }; if(typeof ResizeObserver === "function") new ResizeObserver(mz_).observe(banner); addEventListener("resize", mz_); }
      mapBind(); syncOpts();
    }
    function savePref(){ if(Prefs.setM) Prefs.setM("nav", { voice: OPT.voice, line: OPT.line, ver: 3 }); }
    function loadPref(){ if(Prefs.getM){ const o = Prefs.getM("nav", null); if(o){ OPT.voice = o.voice !== false; OPT.line = o.ver >= 3 ? o.line !== false : true; } } }      // v336: 道路の矢印は、作り直したので最初は出す
    function syncOpts(){ const t = (id, on, a) => { const e = $(id); if(e){ e.textContent = a + (on ? " ON" : " OFF"); e.classList.toggle("on", on); e.setAttribute("aria-pressed", on); } };
      t("navb-voice", OPT.voice, "音声"); t("navb-line", OPT.line, "矢印"); t("navp-voice", OPT.voice, "音声案内"); t("navp-line", OPT.line, "道路の矢印"); }

    // ----- 検索 -----
    let catSel = null, listNow = [];
    function choose(r){ closePanel(); preview({ x: r.x, z: r.z, name: r.n || r.name }); }
    const townOf = (x, z) => { try { const L = Loc.at ? Loc.at(x, z) : null; return L && L.town ? L.town : ""; } catch(e){ return ""; } };
    function renderList(){
      const q = $("navp-q").value.trim(), res = $("navp-res"), lbl = $("navp-lbl");
      document.querySelectorAll("#navp-chips button").forEach((b) => b.classList.toggle("on", String(b.dataset.c) === String(catSel) && catSel !== null));
      let L = [], title = "";
      if(!POI){ res.innerHTML = '<div class="navp-empty">地点データを読み込み中です…</div>'; lbl.textContent = ""; return; }
      if(q){ L = search(q); title = L.length + " 件"; }
      else if(catSel !== null){ L = search("", catSel === "taxi" ? "taxi" : +catSel); title = (catSel === "taxi" ? "タクシー乗り場" : catName(+catSel)) + "（近い順）"; }
      else { const R = Prefs.getM ? Prefs.getM("navRecent", []) : []; L = (R || []).map((r) => ({ n: r.name, x: r.x, z: r.z, c: -2, d: Math.hypot(r.x - Car.C.x, r.z - Car.C.z) })); title = L.length ? "最近の目的地" : ""; }
      listNow = L; lbl.textContent = title;
      if(!L.length){ res.innerHTML = '<div class="navp-empty">' + (q ? "見つかりませんでした。別の言い方（駅名・町名・交差点名）か、「地図で選ぶ」を使ってください。" : "名前を入れるか、上の分類（駅・病院・コンビニなど）を押してください。") + "</div>"; return; }
      res.innerHTML = L.map((r, i) => { const tw = townOf(r.x, r.z), cn = r.label || (r.c >= 0 ? catName(r.c) : ""); return '<button type="button" class="navp-row" data-i="' + i + '"><span><span class="nm">' + esc(r.n) + '</span><span class="sb">' + esc([cn, tw && !r.n.includes(tw) ? tw : ""].filter((s) => s).join("・")) + '</span></span><span class="ds">' + fmtD(r.d) + "</span></button>"; }).join("");
      res.querySelectorAll(".navp-row").forEach((e) => e.addEventListener("click", () => choose(listNow[+e.dataset.i])));
    }
    function poiReady(){ if(panel && panel.classList.contains("on")) renderList(); }      // 検索の板を開いたまま待っていた時は、読めたら中身を出す
    function openPanel(){
      dom(); if(!carOn()) return; closeMap(); panel.classList.add("on");
      const cur = $("navp-cur");
      if(st.target){ cur.classList.add("on"); cur.innerHTML = (st.src === "auto" ? "ミッションの目的地へ案内中: " : "案内中: ") + "<b>" + esc(st.target.name) + "</b><small>あと " + fmtD(remDist()) + "・約 " + fmtMin(remTime()) + "</small>" + (st.src === "auto" ? "" : '<button type="button" id="navp-stop">案内を終わる</button>'); const b = $("navp-stop"); if(b) b.addEventListener("click", () => { clear(); closePanel(); }); }
      else cur.classList.remove("on");
      catSel = null; $("navp-q").value = ""; renderList(); syncOpts();
      if(!matchMedia("(pointer:coarse)").matches) setTimeout(() => $("navp-q").focus(), 30);
    }
    function closePanel(){ if(panel) panel.classList.remove("on"); const a = document.activeElement; if(a && a.blur && a.tagName === "INPUT") a.blur(); }

    // ----- 案内の帯 -----
    let lastIc = "", lastLn = "", lastNx = "";
    const setT = (id, v) => { const e = $(id); if(e && e.textContent !== v) e.textContent = v; }, setH = (id, v) => { const e = $(id); if(e && e._h !== v){ e._h = v; e.innerHTML = v; } };
    function render(m, dT){
      dom(); const R = st.R; banner.classList.add("on"); document.body.classList.add("nav-on");
      banner.classList.toggle("auto", st.src === "auto"); banner.classList.toggle("arrived", st.state === "arrived"); banner.classList.toggle("fail", st.fail);
      setT("navb-to", st.target ? st.target.name : "");
      let mv = null, dist = 0, act = "道なり", road = "", nx = null, pic = { type: "straight" };
      if(st.fail){ dist = dT; act = "直線で案内しています"; road = "道路のルートが見つかりません"; }
      else if(st.state === "arrived"){ pic = { type: "arrive" }; act = st.farEnd ? "目的地の近くに着きました" : "到着しました"; if(st.farEnd) road = "車で行けるのはここまで"; }
      else if(R){ mv = R.man[st.mi]; if(mv){ dist = Math.max(0, mv.d - st.prog); pic = mv; nx = R.man[st.mi + 1];
          if(mv.type === "arrive"){ act = "目的地" + (R.endSide ? "（" + R.endSide + "側）" : ""); road = R.legEL > 120 ? "車はここまで・あと約 " + fmtD(R.legEL) : R.legE ? "道路から約 " + Math.round(R.legEL / 10) * 10 + " m" : ""; }
          else if(mv.start){ act = "Uターンして出発"; road = mv.to ? mv.to + "を反対の向きへ" : "反対の向きへ"; dist = 0; }
          else { const w = mv.jn || (dist < 900 ? whereOf(R, mv, st.prog) : ""); act = (w ? w + (mv.type === "uturn" ? "で" : "を") : "") + ACT[mv.type][0]; road = mv.to ? mv.to + "へ" : ""; }
           } }
      else { act = "ルートを探しています"; dist = dT; }
      const far = pic.type === "straight" && mv; banner.classList.toggle("near", !!mv && !far && dist < 120 && mv.type !== "arrive");
      const key = pic.type + "|" + (pic.ang === undefined ? "" : Math.round(pic.ang / 4)) + "|" + (R ? st.mi : ""); if(key !== lastIc){ lastIc = key; icon(ic, pic); }
      setT("navb-dist", st.state === "arrived" ? "" : mv && mv.start ? "" : mv && dist < 15 && mv.type !== "arrive" ? "まもなく" : fmtD(dist)); setT("navb-act", act); setT("navb-road", road || (Loc.last && Loc.last.road ? "いま " + Loc.last.road : ""));
      // 車線（曲がる 400m 手前から）
      const ln = mv && mv.lanes && !far && dist < 400 ? mv.lanes : null, lk = ln ? ln.map((q) => q.d + q.ok).join() : ""; if(lk !== lastLn){ lastLn = lk; const e = $("navb-ln"); e.classList.toggle("on", !!ln); e.innerHTML = ln ? ln.map(laneSvg).join("") : ""; e.setAttribute("aria-label", "車線の案内"); }
      // その次の案内（400m 以内に続く時）
      const show2 = nx && mv && !far && dist < 1200 && nx.d - mv.d1 < 400 && mv.type !== "arrive", nk2 = show2 ? st.mi + "|" + Math.round((nx.d - mv.d1) / 10) : ""; if(nk2 !== lastNx){ lastNx = nk2; $("navb-nx").classList.toggle("on", !!show2); if(show2){ icon(ic2, { type: nx.type, ang: nx.ang }, 56); setT("navb-nd", fmtD(Math.max(10, nx.d - mv.d1))); setT("navb-nn", nx.type === "arrive" ? "で目的地" : (nx.jn ? nx.jn + "を" : "で") + ACT[nx.type][0]); } }
      const rd = remDist(), rt = remTime(); setH("navb-arr", "<b>" + hhmm((S.clock || 0) + rt + 30) + "</b> 着"); setH("navb-eta", "<b>" + fmtMin(rt) + "</b>"); setH("navb-rem", "<b>" + fmtD(rd) + "</b>");
    }
    function show(on){ dom(); if(!on){ if(banner.classList.contains("on")){ banner.classList.remove("on"); document.body.classList.remove("nav-on"); } } else { banner.classList.add("on"); document.body.classList.add("nav-on"); lastIc = lastLn = lastNx = "?"; } st.dirty = true; }

    // ----- 大きな地図 -----
    const MZ = [1, 1.5, 2.2, 3.3, 5, 7.5, 11, 16, 24, 36]; let mz = 3, mcx = 0, mcz = 0, base = null, pick = null, offX = 0, offZ = 0, picking = false, alts = null, sel = 0, dpr = 1;
    const bc = document.createElement("canvas"), pc = document.createElement("canvas");
    function paintBase(cv){
      const w = bc.width = cv.width, h = bc.height = cv.height, mpp = MZ[mz] / dpr, g = bc.getContext("2d"), ps = 2, pw = Math.ceil(w / ps), ph = Math.ceil(h / ps), x0 = mcx - w / 2 * mpp, z0 = mcz - h / 2 * mpp;
      pc.width = pw; pc.height = ph; const pg = pc.getContext("2d"), img = pg.createImageData(pw, ph); Draw.ground(img, pw, ph, x0, z0, mpp * ps); pg.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(pc, 0, 0, pw * ps, ph * ps);
      const v = { x0, z0, x1: x0 + w * mpp, z1: z0 + h * mpp, mpp: mpp, k: dpr, sx: (x) => (x - x0) / mpp, sz: (z) => (z - z0) / mpp }; const v2 = Object.assign({}, v, { mpp: MZ[mz] });
      Draw.roads(g, Object.assign({}, v2, { sx: v.sx, sz: v.sz })); Draw.rails(g, Object.assign({}, v2, { sx: v.sx, sz: v.sz })); base = { cx: mcx, cz: mcz, mz, w, h };
    }
    const WT = { 0: 12, 1: 3.5, 2: 5, 3: 4, 7: 5, 11: 5, 13: 1.4, 12: 2.5, 10: 2.5, 5: 3, 8: 2, 9: 1.4, 4: 2, 6: 1.5, 14: 0 };
    function redraw(){
      const cv = $("navmap-cv"), g = cv.getContext("2d"), w = cv.width, h = cv.height, mpp = MZ[mz] / dpr, P = Draw.pal(); if(!base) return; const k = dpr;
      g.fillStyle = P.bg; g.fillRect(0, 0, w, h); g.drawImage(bc, (base.cx - mcx) / mpp + offX, (base.cz - mcz) / mpp + offZ);
      const sx = (x) => (x - mcx) / mpp + w / 2 + offX, sz = (z) => (z - mcz) / mpp + h / 2 + offZ;
      const poly = (R, a, b) => { const out = [], n = Math.min(900, Math.max(2, Math.ceil((b - a) / Math.max(3, MZ[mz] * 2)))); for(let i = 0; i <= n; i++){ const p = R.ptAt(a + (b - a) * i / n); out.push(sx(p[0]), sz(p[1])); } return out; };
      const dots = (L) => { if(!L) return; g.setLineDash([2 * k, 8 * k]); g.lineCap = "round"; g.lineWidth = 5 * k; g.strokeStyle = Draw.ROUTE_D; g.beginPath(); g.moveTo(sx(L[0][0]), sz(L[0][1])); g.lineTo(sx(L[1][0]), sz(L[1][1])); g.stroke(); g.setLineDash([]); };
      const box = []; const R = alts ? alts[sel] : st.R;
      if(alts) alts.forEach((Q, i) => { if(i !== sel) Draw.route(g, poly(Q, 0, Q.total), k, { col: "#7fa9a6", w: 5, plain: true }); });
      if(R){ const p0 = alts ? 0 : clamp(st.prog, 0, R.total); if(p0 > 5) Draw.route(g, poly(R, 0, p0), k, { col: "#8d9bb3", w: 4.5, plain: true }); dots(R.legE); if(p0 < 5) dots(R.legS); if(R.total - p0 > 1) Draw.route(g, poly(R, p0, R.total), k, { w: 7.5 });
        if(MZ[mz] <= 12){ let no = 0; g.font = "800 " + 11 * k + "px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; for(const mv of R.man){ if(mv.type === "arrive" || mv.start) continue; no++; if(mv.d < p0 - 5) continue; const q = R.ptAt((mv.d + mv.d1) / 2), x = sx(q[0]), y = sz(q[1]); if(x < -10 || x > w + 10 || y < -10 || y > h + 10) continue; g.beginPath(); g.arc(x, y, 9 * k, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 2.5 * k; g.strokeStyle = Draw.ROUTE_D; g.stroke(); g.fillStyle = Draw.ROUTE_D; g.fillText(String(no), x, y + 0.5 * k); box.push([x - 11 * k, y - 11 * k, x + 11 * k, y + 11 * k]); } } }
      // 名前: 目的地 → 交差点・道 → 施設の順に、重ならない物だけ
      const T = pick || st.target; if(T){ const x = sx(T.x), y = sz(T.z); box.push([x - 16 * k, y - 38 * k, x + 16 * k, y + 4 * k]); }
      box.push([w - 260 * k, h - 44 * k, w, h], [w - 60 * k, 0, w, 160 * k], [0, 0, 240 * k, 60 * k]); if(POI && POI.taxi && MZ[mz] <= 16) for(const [ti, s] of POI.taxi.entries()){ if(MZ[mz] > 4 && !(typeof Taxi !== "undefined" && Taxi.standCount(ti))) continue; const x = sx(s[0]), y = sz(s[1]); box.push([x - 10 * k, y - 10 * k, x + 10 * k, y + 10 * k]); }      // 縮尺・ボタン・タクシー乗り場の印の場所には名前を重ねない
      const v = { x0: mcx - (w / 2 + offX) * mpp, z0: mcz - (h / 2 + offZ) * mpp, x1: mcx + (w / 2 - offX) * mpp, z1: mcz + (h / 2 - offZ) * mpp, mpp: MZ[mz], k }; Draw.names(g, v, (x, z) => [sx(x), sz(z)], w, h, box);
      if(POI && IDX){ const lim = MZ[mz] <= 1.2 ? 0 : MZ[mz] <= 2.5 ? 1.8 : MZ[mz] <= 4 ? 2.4 : MZ[mz] <= 8 ? 4.5 : 11; g.font = "600 " + 11.5 * k + "px 'Hiragino Sans','Noto Sans JP',system-ui,sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; if(MZ[mz] <= 25) for(const it of IDX){ const wt = WT[it.c] === undefined ? 0 : WT[it.c]; if(wt < lim || it.c >= 14) continue; const x = sx(it.x), y = sz(it.z); if(x < 0 || x > w || y < 0 || y > h) continue; const b = [x - 5 * k, y - 9 * k, x + (9 + it.n.length * 11.8) * k, y + 9 * k]; if(box.some((q) => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]))) continue; box.push(b);
          g.fillStyle = it.c === 0 ? "#35588f" : it.c === 2 ? "#c0392b" : it.c === 11 || it.c === 12 ? "#3d7a4a" : "#8a5a24"; g.beginPath(); g.arc(x, y, 4 * k, 0, 7); g.fill(); g.lineWidth = 1.4 * k; g.strokeStyle = "#fff"; g.stroke(); g.lineWidth = 3.2 * k; g.strokeStyle = P.halo; g.strokeText(it.n, x + 8 * k, y); g.fillStyle = P.txt; g.fillText(it.n, x + 8 * k, y); }
        if(MZ[mz] <= 16) for(const [ti, s] of POI.taxi.entries()){ const cn = typeof Taxi !== "undefined" ? Taxi.standCount(ti) : 0; if(!cn && MZ[mz] > 4) continue; const x = sx(s[0]), y = sz(s[1]); if(x < -20 || x > w + 20 || y < -20 || y > h + 20) continue; g.fillStyle = "#f2c230"; g.strokeStyle = "#1a1408"; g.lineWidth = 1.6 * k; g.beginPath(); g.arc(x, y, 8 * k, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#1a1408"; g.font = "bold " + 10 * k + "px sans-serif"; g.textAlign = "center"; g.fillText("T", x, y + 0.5 * k);
          if(cn > 0){ g.fillStyle = "#e0342a"; g.strokeStyle = "#fff"; g.beginPath(); g.arc(x + 9 * k, y - 9 * k, 7 * k, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.fillText(String(cn), x + 9 * k, y - 8.5 * k); } g.textAlign = "left"; } }
      if(st.target && !pick) Draw.pinAt(g, sx(st.target.x), sz(st.target.z), "#ff3d8b", k); if(pick) Draw.pinAt(g, sx(pick.x), sz(pick.z), "#ff3d8b", k);
      Draw.car(g, sx(Car.C.x), sz(Car.C.z), Math.PI - Car.C.yaw, k * 1.1);
      // 縮尺
      { const opts = [20, 50, 100, 200, 500, 1000, 2000]; let L = 20; for(const o of opts) if(o / MZ[mz] <= 130) L = o; const px = L / mpp, x = w - 70 * k - px, y = h - 22 * k; g.lineWidth = 5 * k; g.strokeStyle = P.halo; g.lineCap = "butt"; const bar = () => { g.beginPath(); g.moveTo(x, y - 6 * k); g.lineTo(x, y); g.lineTo(x + px, y); g.lineTo(x + px, y - 6 * k); g.stroke(); }; bar(); g.lineWidth = 2 * k; g.strokeStyle = P.txt; bar(); g.font = "600 " + 12 * k + "px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineWidth = 3 * k; g.strokeStyle = P.halo; const t = L >= 1000 ? L / 1000 + " km" : L + " m"; g.strokeText(t, x + px / 2, y - 9 * k); g.fillStyle = P.txt; g.fillText(t, x + px / 2, y - 9 * k); g.textAlign = "left"; }
    }
    function sizeCv(){ const cv = $("navmap-cv"); dpr = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1)); const w = Math.max(200, Math.round(innerWidth * dpr)), h = Math.max(200, Math.round(innerHeight * dpr)); if(cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; return true; } return false; }
    function rebuild(){ sizeCv(); offX = 0; offZ = 0; paintBase($("navmap-cv")); redraw(); }
    /* 経路が全部入る縮尺と中心（左下の札・上の帯を避ける） */
    function fit(L){ let x0 = Car.C.x, x1 = x0, z0 = Car.C.z, z1 = z0; for(const R of L) for(let i = 0; i < R.n; i += 3){ x0 = Math.min(x0, R.X[i]); x1 = Math.max(x1, R.X[i]); z0 = Math.min(z0, R.Z[i]); z1 = Math.max(z1, R.Z[i]); } if(pick){ x0 = Math.min(x0, pick.x); x1 = Math.max(x1, pick.x); z0 = Math.min(z0, pick.z); z1 = Math.max(z1, pick.z); }
      const wide = innerWidth > 820, L_ = wide && alts ? 430 : 40, B_ = !wide && alts ? 300 : 50, W = innerWidth - L_ - 80, H = innerHeight - B_ - 90, need = Math.max((x1 - x0) / W, (z1 - z0) / H, 0.8); mz = 0; while(mz < MZ.length - 1 && MZ[mz] < need) mz++;
      mcx = (x0 + x1) / 2 - ((L_ + (innerWidth - 80)) / 2 - innerWidth / 2) * MZ[mz]; mcz = (z0 + z1) / 2 - ((90 + (innerHeight - B_)) / 2 - innerHeight / 2) * MZ[mz]; }
    function openMap(pickMode){
      dom(); if(!carOn()) return; closePanel(); mapEl.classList.add("on"); picking = !!pickMode; pick = null; alts = null; sheet(false);
      $("navmap-ttl").textContent = picking ? "地図を押して目的地を選ぶ" : (st.target ? "案内中: " + st.target.name : "地図"); mz = 3; mcx = Car.C.x; mcz = Car.C.z;
      if(st.R && !picking) fit([st.R]); setTimeout(rebuild, 20);
    }
    function closeMap(){ if(mapEl){ mapEl.classList.remove("on"); alts = null; pick = null; sheet(false); } }
    function sheet(on){ $("navmap-sheet").classList.toggle("on", !!on); }
    /* 行き先を選んだ後: ルートを 3 通りまで比べて見せる → 「案内を始める」 */
    function preview(t){
      dom(); mapEl.classList.add("on"); picking = true; pick = t; alts = null; sel = 0; $("navmap-ttl").textContent = "ルートを選ぶ"; $("navmap-sn").textContent = t.name; $("navmap-sd").textContent = "ルートを探しています…"; $("navmap-r").innerHTML = ""; sheet(true);
      const run = () => { if(pick !== t) return; const m = me(), L = routes(m.x, m.z, m.yaw, t.x, t.z, 0); if(!L.length || !L[0]){ $("navmap-sd").textContent = "道路のルートが見つかりません。直線で案内します。"; mcx = (m.x + t.x) / 2; mcz = (m.z + t.z) / 2; rebuild(); return; }
        alts = L; cards(); fit(L); rebuild(); };
      Promise.race([NavRoad.load(), new Promise((ok) => setTimeout(ok, 8000))]).then(() => setTimeout(run, 20));      // v345: 道の地図が届かない時も、8 秒で車線のつながりから探す
    }
    function cards(){ const c0 = S.clock || 0, n = alts.length; $("navmap-sd").textContent = n > 1 ? "行き方が " + n + " つあります" : "短さや広さで選んでも、ほぼ同じ行き方です";
      const avg = (R) => { let t = 0; for(let q = 0; q < 6; q++) t += etaFrom(R, 0, st.pace, q * 20); return t / 6; };      // 道を比べる時は、出発が何秒ずれても同じ答えになるよう、信号の待ちをならして見る
      const T = alts.map((R) => (R.path ? avg(R) : R.time) + R.legSL / 6), fast = T.indexOf(Math.min(...T)), near = alts.reduce((b, R, i) => R.total < alts[b].total - 30 ? i : b, 0);
      $("navmap-r").innerHTML = alts.map((R, i) => { const tn = R.man.filter((m) => m.type !== "arrive" && !m.start).length, tag = i === 0 ? "おすすめ" + (n > 1 && fast !== 0 && T[0] > T[fast] + 45 ? "・広い道で曲がる所が少ない" : "") : i === near ? "距離が短い" : R.mode === "wide" ? "広い道が多い" : "別の道"; return '<button type="button" data-r="' + i + '" class="' + (i === sel ? "on" : "") + '"><span class="t">' + fmtMin(T[i]) + '</span><span class="k">' + tag + (n > 1 && i === fast && T[i] < Math.max(...T) - 45 && i !== 0 ? "・いちばん早い" : "") + '</span><span class="d">' + fmtD(R.total) + '</span><span class="v">' + esc((R.man[0] && R.man[0].start ? "最初にUターン。" : "") + (R.via && R.via.length ? R.via.join("、") + " を通る。" : "") + hhmm(c0 + T[i] + 30) + " 着、曲がる所 " + tn + "、信号 " + R.sig.length) + "</span></button>"; }).join("");
      $("navmap-r").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { sel = +b.dataset.r; cards(); redraw(); })); }
    function go(){ if(!pick) return; const R = alts && alts[sel]; setTarget({ x: pick.x, z: pick.z, name: pick.name }, "user", { mode: R && R.mode ? R.mode : "std" }); closeMap(); }
    function mapBind(){
      const cv = $("navmap-cv"); let drag = null; const ptrs = new Map();
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
      cv.addEventListener("pointerdown", (e) => { ptrs.set(e.pointerId, pos(e)); if(ptrs.size === 2){ const [a, b] = [...ptrs.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]) }; return; } drag = { p: pos(e), moved: false }; try{ cv.setPointerCapture(e.pointerId); }catch(x){} cv.style.cursor = "grabbing"; });
      cv.addEventListener("pointermove", (e) => { if(!drag) return; const p = pos(e); if(ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p); if(drag.pinch){ if(ptrs.size === 2){ const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if(d > drag.pinch * 1.35){ drag.pinch = d; zoomMap(-1); } else if(d < drag.pinch / 1.35){ drag.pinch = d; zoomMap(1); } } return; } const dx = p[0] - drag.p[0], dz = p[1] - drag.p[1]; if(Math.abs(dx) + Math.abs(dz) > 5 * dpr) drag.moved = true; if(drag.moved){ offX = dx; offZ = dz; redraw(); } });
      const up = (e) => { ptrs.delete(e.pointerId); cv.style.cursor = "grab"; if(!drag) return; if(drag.pinch){ if(!ptrs.size) drag = null; return; } const p = pos(e), mpp = MZ[mz] / dpr;
        if(drag.moved){ mcx -= offX * mpp; mcz -= offZ * mpp; offX = offZ = 0; paintBase(cv); redraw(); }
        else if(e.type === "pointerup"){ const x = mcx + (p[0] - cv.width / 2) * mpp, z = mcz + (p[1] - cv.height / 2) * mpp; let hit = null, hd = 18 * MZ[mz]; if(IDX) for(const it of IDX){ if(it.c >= 14) continue; const d = Math.hypot(it.x - x, it.z - z); if(d < hd){ hd = d; hit = it; } }      // 近くの施設（18 画素以内）を優先
          preview(hit ? { x: hit.x, z: hit.z, name: hit.n } : { x, z, name: nameAt(x, z) }); }
        drag = null; };
      cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
      cv.addEventListener("wheel", (e) => { e.preventDefault(); zoomMap(e.deltaY < 0 ? -1 : 1); }, { passive: false });
      $("navmap-x").addEventListener("click", closeMap); $("navmap-zi").addEventListener("click", () => zoomMap(-1)); $("navmap-zo").addEventListener("click", () => zoomMap(1));
      $("navmap-me").addEventListener("click", () => { mcx = Car.C.x; mcz = Car.C.z; rebuild(); });
      $("navmap-cancel").addEventListener("click", () => { pick = null; alts = null; sheet(false); $("navmap-ttl").textContent = "地図を押して目的地を選ぶ"; redraw(); });
      $("navmap-go").addEventListener("click", go);
      addEventListener("resize", () => { if(mapEl.classList.contains("on")) rebuild(); });
    }
    function zoomMap(d){ const n = clamp(mz + d, 0, MZ.length - 1); if(n === mz) return; mz = n; rebuild(); }
    /* 大きな地図を開いている間は、いまの位置・通った所・残りを 0.5 秒ごとに描き直す */
    function live(){ if(!mapEl || !mapEl.classList.contains("on") || !base) return; if(st.target && !picking) $("navmap-ttl").textContent = "案内中: " + st.target.name + "　あと " + fmtD(remDist()) + "・" + fmtMin(remTime()); redraw(); }
    return { dom, show, render, openPanel, closePanel, openMap, closeMap, syncOpts, live, preview, loadPref, poiReady };
  })();
  function init(){ loadPOI(); ui.loadPref(); ui.dom(); }

  return { usePOI, tick, init, setTarget, clear, search, nameAt, plan, routes, mapPoly, nextPoint, ui, OPT, st, Draw, icon, Arrows, get active(){ return !!st.target; }, get target(){ return st.target; }, get src(){ return st.src; }, get route(){ return st.R; }, remDist, remTime, etaFrom, Voice, catName, get POI(){ return POI; }, get poiFails(){ return poiFails; }, reloadPOI: loadPOI, get ready(){ return !!graph(); }, astar, graph, project, turnsOf };
})();
