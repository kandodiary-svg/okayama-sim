/* ================= v339: 岡山駅前電停（駅前広場への延伸部）を、市の公式図の位置へ =================
   線路・ホーム・架線柱のデータは、延伸部の形を推定で作っていたため、公式図（岡山市「2026年度の主な整備予定箇所」）より約 16m 南にあり、向きも約 18 度ずれて、
   バスの 1・2 番のりばと重なっていた。データはそのまま、読み込んだ時に古い中心線 C0 → 新しい中心線 C1 へ移す（線路・ホーム・屋根・スロープ・地面・系統の線が全部同じ変換を通る） */
const TramExt = (() => {
  const OFF = typeof location !== "undefined" && /[?&]tramext=0/.test(location.search), hyp = Math.hypot;
  const dense = P => { const o = [P[0]]; for(let i = 1; i < P.length; i++){ const a = P[i-1], b = P[i], n = Math.max(1, Math.ceil(hyp(b[0]-a[0], b[1]-a[1]) / 0.5)); for(let k = 1; k <= n; k++) o.push([a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n]); } return o; };
  const chaikin = P => { for(let t = 0; t < 3; t++){ const o = [P[0]]; for(let i = 0; i + 1 < P.length; i++){ const a = P[i], b = P[i+1]; o.push([a[0]*0.75+b[0]*0.25, a[1]*0.75+b[1]*0.25], [a[0]*0.25+b[0]*0.75, a[1]*0.25+b[1]*0.75]); } o.push(P[P.length-1]); P = o; } return P; };
  const frame = C => { const n = C.length, A = [0], T = []; for(let i = 1; i < n; i++) A.push(A[i-1] + hyp(C[i][0]-C[i-1][0], C[i][1]-C[i-1][1])); for(let i = 0; i < n; i++){ const a = C[Math.max(0,i-1)], b = C[Math.min(n-1,i+1)], l = hyp(b[0]-a[0], b[1]-a[1]) || 1; T.push([(b[0]-a[0])/l, (b[1]-a[1])/l]); } return {C, A, T}; };
  const F0 = frame(dense(chaikin([[-6.7,-3.1],[-30,-3.6],[-55,-6.5],[-75,-11],[-93,-14.8],[-112,-18.6]]))), n = F0.C.length, SR = 70, i70 = F0.A.findIndex(a => a >= SR), L0 = F0.A[n-1];
  // 新しい西の端と向き: 広場の座標 (u=-54.8, v=54.8)、線路は v の向き
  const PE = BusPlaza.W(-54.8, 54.8), P0 = F0.C[n-1], m0 = F0.C[F0.A.findIndex(a => a >= 72)], aO = Math.atan2(P0[1]-m0[1], P0[0]-m0[0]), aN = Math.atan2(-0.4916, -0.8709), rot = aN - aO, co = Math.cos(rot), si = Math.sin(rot);
  const rigid = p => { const x = p[0]-P0[0], z = p[1]-P0[1]; return [PE[0]+co*x-si*z, PE[1]+si*x+co*z]; };
  const F1 = (() => { const S0 = F0.C[0], ts = F0.T[0], Q = rigid(F0.C[i70]), t7 = F0.T[i70], tq = [co*t7[0]-si*t7[1], si*t7[0]+co*t7[1]], den = ts[0]*tq[1]-ts[1]*tq[0], k = ((Q[0]-S0[0])*tq[1]-(Q[1]-S0[1])*tq[0])/den, X = [S0[0]+ts[0]*k, S0[1]+ts[1]*k];
    const th = Math.acos(ts[0]*tq[0]+ts[1]*tq[1]), R = 60, tl = R*Math.tan(th/2), sg = Math.sign(den), A = [X[0]-ts[0]*tl, X[1]-ts[1]*tl], cc = [A[0]-ts[1]*sg*R, A[1]+ts[0]*sg*R], v = [A[0]-cc[0], A[1]-cc[1]], L = [S0, A];
    for(let j = 1; j <= 40; j++){ const t = sg*th*j/40, c = Math.cos(t), s = Math.sin(t); L.push([cc[0]+v[0]*c-v[1]*s, cc[1]+v[0]*s+v[1]*c]); } L.push(Q);
    const f = frame(L), tot = f.A[f.A.length-1], out = []; let q = 0; for(let i = 0; i <= i70; i++){ const s = F0.A[i]/F0.A[i70]*tot; while(q < L.length-2 && f.A[q+1] < s) q++; const w = (s-f.A[q])/((f.A[q+1]-f.A[q])||1); out.push([L[q][0]+(L[q+1][0]-L[q][0])*w, L[q][1]+(L[q+1][1]-L[q][1])*w]); }
    for(let i = i70+1; i < n; i++) out.push(rigid(F0.C[i])); return frame(out); })();
  const foot = (F, x, z) => { let b = 1e18, k = 0; for(let i = 0; i < n; i++){ const d = (F.C[i][0]-x)**2 + (F.C[i][1]-z)**2; if(d < b){ b = d; k = i; } } const t = F.T[k], dx = x-F.C[k][0], dz = z-F.C[k][1]; return {k, a: dx*t[0]+dz*t[1], o: -dx*t[1]+dz*t[0], s: F0.A[k]+dx*t[0]+dz*t[1]}; };
  const put = (F, k, a, o) => { const t = F.T[k], q = a > 0 && k < n-1 ? k+1 : a < 0 && k > 0 ? k-1 : k, w = q === k ? 0 : Math.min(1, Math.abs(a) / (hyp(F.C[q][0]-F.C[k][0], F.C[q][1]-F.C[k][1]) || 1)), ex = q === k ? a : 0, tx = t[0]+(F.T[q][0]-t[0])*w, tz = t[1]+(F.T[q][1]-t[1])*w, l = hyp(tx, tz); return [F.C[k][0]+(F.C[q][0]-F.C[k][0])*w+t[0]*ex-tz/l*o, F.C[k][1]+(F.C[q][1]-F.C[k][1])*w+t[1]*ex+tx/l*o]; };
  // 古い位置の点 → 新しい位置（中心線から 14m 以内、終点の先 25m まで）。対象でなければ null
  function map(x, z){ if(OFF || x > -5 || x < -140 || z < -45 || z > 15) return null; const f = foot(F0, x, z); if(Math.abs(f.o) > 14 || f.s <= 0 || f.s > L0+25) return null; if(f.s >= SR) return rigid([x, z]); return put(F1, f.k, f.a, f.o); }
  // 新しい位置の点 → 古い位置（地面を写す時）
  function inv(x, z){ const f = foot(F1, x, z), s = f.s; if(s <= 0 || s > L0+20) return null; return {p: put(F0, f.k, f.a, f.o), s, o: f.o}; }
  const dir = (x, z) => map(x, z) ? rot : 0;
  /* 形のチャンク（stop / track / cat）: 読み込んだ配列をその場で書き換える */
  function chunk(c, buf){ if(OFF || c._te || (c.layer !== "stop" && c.layer !== "track" && c.layer !== "cat")) return; c._te = 1; if(!buf || c.origin[0] > 60 || c.origin[0] < -700 || Math.abs(c.origin[2]) > 700) return;
    const q = new Int16Array(buf, c.pos, c.count*3), sc = c.scale, o = c.origin, m = c.count, X = new Float64Array(m), Z = new Float64Array(m), memo = new Map(); let hit = 0, r = 0;
    const N = c.nrm !== undefined ? new Int8Array(buf, c.nrm, m*4) : null;
    for(let i = 0; i < m; i++){ const x = o[0]+q[i*3]*sc, z = o[2]+q[i*3+2]*sc, k = q[i*3]+","+q[i*3+2]; let p = memo.get(k); if(p === undefined){ p = map(x, z); memo.set(k, p); } X[i] = p ? p[0] : x; Z[i] = p ? p[1] : z;
      if(p){ hit++; if(N){ const f = foot(F0, x, z), t0 = F0.T[f.k], t1 = F1.T[f.k], c1 = t0[0]*t1[0]+t0[1]*t1[1], s1 = t0[0]*t1[1]-t0[1]*t1[0], a = N[i*4], b = N[i*4+2]; N[i*4] = Math.round(a*c1-b*s1); N[i*4+2] = Math.round(a*s1+b*c1); } } }
    if(!hit) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y = 0; for(let i = 0; i < m; i++){ x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); y = Math.max(y, Math.abs(q[i*3+1])*sc); }
    const cx = (x0+x1)/2, cz = (z0+z1)/2; r = Math.max((x1-x0)/2, (z1-z0)/2, y, 0.01)/32760; for(let i = 0; i < m; i++){ q[i*3] = Math.round((X[i]-cx)/r); q[i*3+1] = Math.round(q[i*3+1]*sc/r); q[i*3+2] = Math.round((Z[i]-cz)/r); } c.origin = [cx, o[1], cz]; c.scale = r; return hit; }
  /* 系統の線路・停留場・信号の位置（道のりは曲線が少し短くなる分を直す） */
  function routes(R){ if(OFF || !R || R._te) return; R._te = 1; for(const key of ["higashi","seiki","higashi_r","seiki_r"]){ const r = R[key]; if(!r || !r.track) continue; const T = r.track, A = [0], B = [0], out = T.map(p => { const q = map(p[0], p[2]); return q ? [q[0], p[1], q[1]] : p; });
      for(let i = 1; i < T.length; i++){ A.push(A[i-1]+hyp(T[i][0]-T[i-1][0], T[i][2]-T[i-1][2])); B.push(B[i-1]+hyp(out[i][0]-out[i-1][0], out[i][2]-out[i-1][2])); }
      const re = s => { if(!(s > 0)) return s; let lo = 0, hi = A.length-1; if(s >= A[hi]) return s-A[hi]+B[hi]; while(hi-lo > 1){ const m = (lo+hi)>>1; if(A[m] <= s) lo = m; else hi = m; } return B[lo]+(B[hi]-B[lo])*(s-A[lo])/((A[hi]-A[lo])||1); };
      r.track = out; for(const s of r.stops || []) if(Number.isFinite(s.arc)) s.arc = +re(s.arc).toFixed(2); for(const g of r.signals || []) for(const k of ["stop","center"]) if(Number.isFinite(g[k])) g[k] = +re(g[k]).toFixed(2); } }
  /* 地面: 新しい線路の両脇 9m までは、古い所の高さをそのまま写し、19m までで元の地面へなめらかにつなぐ。元の線路の跡は広場の高さのまま */
  function grid(g, H, K, G){ if(OFF) return 0; const src = H.slice ? null : null, st = g.step, i0 = Math.floor((-135-g.x0)/st), i1 = Math.ceil((0-g.x0)/st), j0 = Math.floor((-70-g.z0)/st), j1 = Math.ceil((25-g.z0)/st), W = i1-i0+1, old = new Float64Array(W*(j1-j0+1)), oK = K ? new Uint8Array(old.length) : null; let nn = 0;
    for(let j = j0; j <= j1; j++) for(let i = i0; i <= i1; i++){ old[(j-j0)*W+i-i0] = H[j*g.nx+i]; if(K) oK[(j-j0)*W+i-i0] = K[j*g.nx+i]; }
    const half = g.cell ? 0.5 : 0, at = (x, z) => { const fx = (x-g.x0)/st-half-i0, fz = (z-g.z0)/st-half-j0, a = Math.max(0, Math.min(W-2, Math.floor(fx))), b = Math.max(0, Math.min(j1-j0-1, Math.floor(fz))), u = Math.max(0, Math.min(1, fx-a)), v = Math.max(0, Math.min(1, fz-b)); return (old[b*W+a]*(1-u)+old[b*W+a+1]*u)*(1-v)+(old[(b+1)*W+a]*(1-u)+old[(b+1)*W+a+1]*u)*v; };
    for(let j = j0+1; j < j1; j++) for(let i = i0+1; i < i1; i++){ const x = g.x0+(i+half)*st, z = g.z0+(j+half)*st, q = inv(x, z); if(!q) continue; const d = Math.max(Math.abs(q.o)-9, 0, q.s-(L0+8)), e = Math.min(1, q.s/18); if(d >= 10) continue; const w = (1-d/10)**2*(1+2*d/10)*e*e*(3-2*e), k = j*g.nx+i; H[k] = Math.round(H[k]*(1-w)+at(q.p[0], q.p[1])*w); nn++;
      if(K && d === 0 && q.s > 30){ const a = Math.floor((q.p[0]-g.x0)/st)-i0, b = Math.floor((q.p[1]-g.z0)/st)-j0; if(a >= 0 && b >= 0 && a < W && b <= j1-j0) K[k] = oK[b*W+a]; } }
    return nn; }
  // 当たりの印（1m 升のビット）: 古いホーム・柵の印を新しい所へ移す
  function blocks(G){ if(OFF || !G || !G.B) return 0; const get = (i, j) => (G.B[j*G.brow+(i>>3)] >> (7-(i&7))) & 1, set = (i, j, v) => { const k = j*G.brow+(i>>3), b = 1 << (7-(i&7)); if(v) G.B[k] |= b; else G.B[k] &= ~b; }, I = x => Math.floor((x-G.x0)/G.bstep), J = z => Math.floor((z-G.z0)/G.bstep), ch = []; let nn = 0;
    for(let z = -62; z < 10; z++) for(let x = -125; x < -30; x++){ const f = foot(F0, x+0.5, z+0.5), q = inv(x+0.5, z+0.5), was = f.s > 32 && f.s < L0+6 && Math.abs(f.o) < 8.5, now = q && q.s > 32 && q.s < L0+6 && Math.abs(q.o) < 8.5; if(now) ch.push([I(x+0.5), J(z+0.5), get(I(q.p[0]), J(q.p[1]))]); else if(was) ch.push([I(x+0.5), J(z+0.5), 0]); }
    for(const [i, j, v] of ch){ set(i, j, v); nn += v; } return nn; }
  // 新しい線路・ホームの上（中心線から r m 以内、電停と交差点の間も）か。木・街灯・植木鉢・自転車などを置かない
  const hits = (x, z, r) => { if(OFF || x < -125 || x > -40 || z < -60 || z > 2) return false; const f = foot(F1, x, z); return f.s > 30 && f.s < L0+8 && Math.abs(f.o) < (r || 7.5); };
  return {OFF, hits, map, inv, dir, rot, rigid, chunk, routes, grid, blocks, F0, F1, L0};
})();
