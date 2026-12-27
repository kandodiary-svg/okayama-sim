/* v411: 遠い物の簡単な形（FarShape）。
   駅前では 1 コマに約 450 万個の三角形を描いていて、その多くは 400m〜3km 先の地面・水面と、遠くの車・自転車だった。遠い物は 1 画素より小さい違いしか出ないので、三角形を減らした形に差し替える。
   ・形は別の係（Worker）が裏で作る。出来るまでは今までの形で描く。元の頂点をそのまま使い、三角形の並びだけを作るので、場所・色・絵の位置は変わらない
   ・want(mesh, {dist, err}): カメラから dist より遠い間だけ、簡単な並び（mesh.okaLoIx）で描く。three.r128.oka.js の「far index」が見る
   ・make(geometry, {err, target}): 車など、数をまとめて描く物の遠い形を新しく作って渡す
   ?farshape=0 で前のまま */
/* 形を簡単にする: 同じ場所の頂点を 1 つと見て、辺の片方を隣へ寄せる。寄せた時のずれ（二次誤差）が小さい所から順に行う。tools/work/lod/simp.js（人の遠い形を作る道具）も、この関数を使う。
   simplify(pos, idx, { target: 残す三角形の数, maxErr: 許すずれ(m), uv, attr・dim: 近い頂点を選ぶための値, tag, lock, lockBorder }) → { idx, err }
   uv = 絵の位置（切れ目をまたいで寄せない）、tag = 頂点ごとの印（違う印の頂点へは寄せない）、lock(v) = 動かさない頂点、lockBorder = 端の頂点を動かさない（隣の形とのすき間を作らない） */
/*SIMP*/
/* 同じ場所（0.1mm の升）の頂点に、同じ番号を付ける。use が 0 の頂点は -1。返り値 [番号の並び, 番号の数] */
function weldPos(P, n, use){
  let m = 16; while(m < n * 2) m <<= 1; const T = new Int32Array(m).fill(-1), c = new Int32Array(n), rep = []; m--;
  for(let i = 0; i < n; i++){ if(use && !use[i]){ c[i] = -1; continue; } const x = Math.round(P[i * 3] * 1e4), y = Math.round(P[i * 3 + 1] * 1e4), z = Math.round(P[i * 3 + 2] * 1e4); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); h = (h ^ h >>> 15) & m;
    for(;;){ const q = T[h]; if(q < 0){ T[h] = rep.length; c[i] = rep.length; rep.push(i); break; } const r = rep[q] * 3; if(Math.round(P[r] * 1e4) === x && Math.round(P[r + 1] * 1e4) === y && Math.round(P[r + 2] * 1e4) === z){ c[i] = q; break; } h = h + 1 & m; } }
  return [c, rep.length];
}
function simplify(pos, idx, opt){
  const n = pos.length / 3, tri = idx.length / 3, uv = opt.uv, at2 = opt.attr, ad = opt.dim || 0, tag = opt.tag, pen = opt.pen, pd = opt.pdim || 0, maxE = opt.maxErr != null ? opt.maxErr * opt.maxErr : Infinity, target = opt.target || 0, uvMax = opt.uvMax || 0.04;
  const [cls, nc] = weldPos(pos, n), cp = new Float64Array(nc * 3); for(let i = n - 1; i >= 0; i--){ const c = cls[i] * 3; cp[c] = pos[i * 3]; cp[c + 1] = pos[i * 3 + 1]; cp[c + 2] = pos[i * 3 + 2]; }
  const T = Int32Array.from(idx), alive = new Uint8Array(tri), at = Array.from({ length: nc }, () => new Set()), Q = new Float64Array(nc * 10), locked = new Uint8Array(nc); let live = 0;
  if(opt.lock) for(let i = 0; i < n; i++) if(opt.lock(i)) locked[cls[i]] = 1;
  const C = (t, j) => cls[T[t * 3 + j]];
  const plane = (c, a, b, d, e, w) => { const o = c * 10; Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * d; Q[o + 3] += w * a * e; Q[o + 4] += w * b * b; Q[o + 5] += w * b * d; Q[o + 6] += w * b * e; Q[o + 7] += w * d * d; Q[o + 8] += w * d * e; Q[o + 9] += w * e * e; };
  const nrm = (a, b, c, out) => { const ax = cp[b * 3] - cp[a * 3], ay = cp[b * 3 + 1] - cp[a * 3 + 1], az = cp[b * 3 + 2] - cp[a * 3 + 2], bx = cp[c * 3] - cp[a * 3], by = cp[c * 3 + 1] - cp[a * 3 + 1], bz = cp[c * 3 + 2] - cp[a * 3 + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z); out[3] = l; if(l > 0){ x /= l; y /= l; z /= l; } out[0] = x; out[1] = y; out[2] = z; return out; };
  /* 三角形 (a, b, d) の絵の位置を、v の場所まで延ばした値が、寄せる先の頂点の値と合うか。合わなければ寄せない（同じ絵を繰り返す柵・壁で、1 枚分の絵が何枚分にも伸びてしまう） */
  const fits = (S, i0, i1, i2, a, b, d, v, to) => { a *= 3; b *= 3; d *= 3; v *= 3; const x1 = cp[b] - cp[a], y1 = cp[b + 1] - cp[a + 1], z1 = cp[b + 2] - cp[a + 2], x2 = cp[d] - cp[a], y2 = cp[d + 1] - cp[a + 1], z2 = cp[d + 2] - cp[a + 2], x = cp[v] - cp[a], y = cp[v + 1] - cp[a + 1], z = cp[v + 2] - cp[a + 2], A = x1 * x1 + y1 * y1 + z1 * z1, B = x1 * x2 + y1 * y2 + z1 * z2, C2 = x2 * x2 + y2 * y2 + z2 * z2, E = x * x1 + y * y1 + z * z1, F = x * x2 + y * y2 + z * z2, det = A * C2 - B * B; if(!(det > 1e-9 * A * C2)) return true; const f = (C2 * E - B * F) / det, g = (A * F - B * E) / det;
    for(let k = 0; k < 2; k++) if(Math.abs(S[i0 * 2 + k] + f * (S[i1 * 2 + k] - S[i0 * 2 + k]) + g * (S[i2 * 2 + k] - S[i0 * 2 + k]) - S[to * 2 + k]) > 0.02) return false; return true; };
  const D = [0, 0, 0], side = (p, q, o, out) => { let x = cp[q * 3] - cp[p * 3], y = cp[q * 3 + 1] - cp[p * 3 + 1], z = cp[q * 3 + 2] - cp[p * 3 + 2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let u = cp[o * 3] - cp[p * 3], v = cp[o * 3 + 1] - cp[p * 3 + 1], w = cp[o * 3 + 2] - cp[p * 3 + 2]; const d = u * x + v * y + w * z; u -= d * x; v -= d * y; w -= d * z; const m = Math.hypot(u, v, w) || 1; out[0] = u / m; out[1] = v / m; out[2] = w / m; };   // 辺から見て、面がどちら側にあるか
  const N = [0, 0, 0, 0], N2 = [0, 0, 0, 0], W = new Float64Array(nc), edge = new Map();
  for(let t = 0; t < tri; t++){ const a = C(t, 0), b = C(t, 1), c = C(t, 2); if(a === b || b === c || a === c) continue; alive[t] = 1; live++; at[a].add(t); at[b].add(t); at[c].add(t); nrm(a, b, c, N); const e = -(N[0] * cp[a * 3] + N[1] * cp[a * 3 + 1] + N[2] * cp[a * 3 + 2]), w = N[3] / 2 + 1e-9; for(const q of [a, b, c]){ plane(q, N[0], N[1], N[2], e, w); W[q] += w; }
    for(const [p, q, o] of [[a, b, c], [b, c, a], [c, a, b]]){ const k = p < q ? p * nc + q : q * nc + p, r = edge.get(k); side(p, q, o, D); if(!r) edge.set(k, [1, p, q, N[0], N[1], N[2], w, D[0], D[1], D[2]]); else if(r[7] * D[0] + r[8] * D[1] + r[9] * D[2] < 0.995) r[0]++; } }   /* 端 = 同じ平面の片側にしか面が無い辺。表と裏の 2 枚を重ねた薄い面（橋の柱・屋根・柵）も、端は端として守る */
  for(const r of edge.values()) if(r[0] === 1){ const [, p, q, nx, ny, nz, w] = r; const ex = cp[q * 3] - cp[p * 3], ey = cp[q * 3 + 1] - cp[p * 3 + 1], ez = cp[q * 3 + 2] - cp[p * 3 + 2]; let x = ey * nz - ez * ny, y = ez * nx - ex * nz, z = ex * ny - ey * nx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const d = -(x * cp[p * 3] + y * cp[p * 3 + 1] + z * cp[p * 3 + 2]); if(opt.lockBorder) locked[p] = locked[q] = 1; for(const c of [p, q]) plane(c, x, y, z, d, w * 4); }
  const cost = (u, v) => { const x = cp[v * 3], y = cp[v * 3 + 1], z = cp[v * 3 + 2]; let s = 0; for(const c of [u, v]){ const o = c * 10; s += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9]; } return Math.max(0, s) / (W[u] + W[v]); };
  /* 小さい順に取り出す入れ物 */
  const H = [], ver = new Int32Array(nc); const push = e => { let i = H.length; H.push(e); while(i){ const p = i - 1 >> 1; if(H[p][0] <= e[0]) break; H[i] = H[p]; i = p; } H[i] = e; };
  const pop = () => { const r = H[0], e = H.pop(); if(H.length){ let i = 0; for(;;){ let c = i * 2 + 1; if(c >= H.length) break; if(c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if(H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return r; };
  const near = u => { const s = new Set(); for(const t of at[u]) for(let j = 0; j < 3; j++){ const c = C(t, j); if(c !== u) s.add(c); } return s; };
  const add = (u, v) => { if(!locked[u]){ const L = Math.hypot(cp[u * 3] - cp[v * 3], cp[u * 3 + 1] - cp[v * 3 + 1], cp[u * 3 + 2] - cp[v * 3 + 2]); const c = cost(u, v); if(c <= maxE) push([c + L * L * 1e-4, u, v, ver[u], ver[v], c]); } };
  for(let u = 0; u < nc; u++) for(const v of near(u)) add(u, v);
  let worst = 0;
  while(live > target && H.length){ const [, u, v, vu, vv, c] = pop(); if(ver[u] !== vu || ver[v] !== vv || !at[u].size || !at[v].size) continue;
    /* u の頂点ごとに、v のどの頂点へ寄せるかを決める */
    const map = new Map(); let ok = true; const vs = new Set(); for(const t of at[u]){ let a = -1, b = -1; for(let j = 0; j < 3; j++){ const q = T[t * 3 + j]; if(cls[q] === u) a = q; else if(cls[q] === v) b = q; } if(b >= 0) map.set(a, b); }
    for(const t of at[v]) for(let j = 0; j < 3; j++) if(cls[T[t * 3 + j]] === v) vs.add(T[t * 3 + j]);
    for(const t of at[u]){ for(let j = 0; j < 3; j++){ const q = T[t * 3 + j]; if(cls[q] !== u) continue; let to = map.get(q); if(to === undefined){ const su = opt.suv; let bd = 1e9; for(const r of vs){ if(tag && tag[r] !== tag[q] || su && Math.abs(su[r * 2] - su[q * 2]) + Math.abs(su[r * 2 + 1] - su[q * 2 + 1]) > 0.02) continue; let d = uv ? Math.hypot(uv[r * 2] - uv[q * 2], uv[r * 2 + 1] - uv[q * 2 + 1]) : 0; if(at2){ d = 0; for(let i = 0; i < ad; i++) d += Math.abs(at2[r * ad + i] - at2[q * ad + i]); } if(d < bd){ bd = d; to = r; } } if(to === undefined || uv && bd > uvMax){ ok = false; break; } map.set(q, to); } else if(tag && tag[to] !== tag[q]){ ok = false; break; } } if(!ok) break; }
    if(!ok) continue;
    if(pen){ let m = 0; for(const [q, r] of map){ let d = 0; for(let i = 0; i < pd; i++){ const x = pen[q * pd + i] - pen[r * pd + i]; d += x * x; } if(d > m) m = d; } if(m + c > maxE) continue; }   // 陰りや色が変わる所は、その分もずれに数える
    for(const t of at[u]){ const a = C(t, 0), b = C(t, 1), d = C(t, 2); if(a === v || b === v || d === v) continue; nrm(a, b, d, N); nrm(a === u ? v : a, b === u ? v : b, d === u ? v : d, N2); if(N2[3] < 1e-12 || N[0] * N2[0] + N[1] * N2[1] + N[2] * N2[2] < 0.25 || opt.suv && !fits(opt.suv, T[t * 3], T[t * 3 + 1], T[t * 3 + 2], a, b, d, v, map.get(T[t * 3 + (a === u ? 0 : b === u ? 1 : 2)]))){ ok = false; break; } }
    if(!ok) continue;
    for(const t of [...at[u]]){ if(C(t, 0) === v || C(t, 1) === v || C(t, 2) === v){ alive[t] = 0; live--; for(let j = 0; j < 3; j++) at[C(t, j)].delete(t); } else { for(let j = 0; j < 3; j++) if(C(t, j) === u) T[t * 3 + j] = map.get(T[t * 3 + j]); at[v].add(t); } }
    at[u].clear(); for(let i = 0; i < 10; i++) Q[v * 10 + i] += Q[u * 10 + i]; W[v] += W[u]; ver[u]++; ver[v]++; if(c > worst) worst = c; const nb = near(v); for(const w of nb){ add(v, w); add(w, v); } }
  const out = []; for(let t = 0; t < tri; t++) if(alive[t]) out.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]); return { idx: out, err: Math.sqrt(worst) };
}
/* 大きな形を、三角形 step 個ずつの小区画（12 個で 1 区画）のまま簡単にする: 区画どうしで分け合う場所は動かさないので、隣の区画が細かい形でも、すき間ができない。
   A = [{ a: 配列, z: 1 頂点の数, s: 次の頂点までの間, o: 頂点の中の始まり, k: 1 の違いを何 m のずれと数えるか }]。TG = 同じ値の頂点へしか寄せない物（材料の種類など。形は A と同じ）。返り値: ix = 全部の並び、
   z = 面積の無い三角形（ほかの物と重なるので、つぶして隠した所）が 3 割より多い形だけ、それを除いた並びの、小区画ごとの始まり s0・数 c0（見た目は同じ）、
   S・C = 段・区画ごとの始まり・数（前の段の 3 分の 2 より多く残る区画は作らない: 数 = -1） */
function simplifyChunks(P, I, step, L, A, UV, TG, FN){
  if(FN && !I){ const N = new Float32Array(P.length); for(let i = 0; i < P.length; i += 9){ const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1; for(let j = 0; j < 9; j += 3){ N[i + j] = x / l; N[i + j + 1] = y / l; N[i + j + 2] = z / l; } } A = A.concat([{ a: N, z: 3, s: 3, o: 0, k: FN }]); }   /* 向きを三角形から計算した形: 送った後に捨てているので、同じ計算でもう一度作る */
  const area = (p, x) => { let s = 0; for(let t = 0; t < x.length; t += 3){ const i = x[t] * 3, j = x[t + 1] * 3, h = x[t + 2] * 3, ax = p[j] - p[i], ay = p[j + 1] - p[i + 1], az = p[j + 2] - p[i + 2], bx = p[h] - p[i], by = p[h + 1] - p[i + 1], bz = p[h + 2] - p[i + 2]; s += Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx); } return s; };
  const errs = L.map(l => l.err);
  const w = step * 12, n = P.length / 3, tri = (I ? I.length : n) / 3, k = Math.ceil(tri / w), lockd = new Uint8Array(n), g0 = i => I ? I[i] : i;
  const flat = t => { const i = g0(t) * 3, j = g0(t + 1) * 3, h = g0(t + 2) * 3, ax = P[j] - P[i], ay = P[j + 1] - P[i + 1], az = P[j + 2] - P[i + 2], bx = P[h] - P[i], by = P[h + 1] - P[i + 1], bz = P[h + 2] - P[i + 2]; return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < 1e-7; };
  const live = new Uint8Array(tri); let nl = 0; for(let t = 0; t < tri; t++) if(!flat(t * 3)){ live[t] = 1; nl++; }
  const pd = A.reduce((x, a) => x + a.z, 0), out = [], S = L.map(() => new Int32Array(k)), C = L.map(() => new Int32Array(k).fill(-1)), z = nl < tri * 0.7, ks = Math.ceil(tri / step), s0 = z ? new Int32Array(ks) : null, c0 = z ? new Int32Array(ks) : null; let got = z ? 1 : 0;
  if(z) for(let c = 0; c < ks; c++){ s0[c] = out.length; for(let t = c * step; t < Math.min(tri, (c + 1) * step); t++) if(live[t]) out.push(g0(t * 3), g0(t * 3 + 1), g0(t * 3 + 2)); c0[c] = out.length - s0[c]; }
  const done = () => got ? { ix: n < 65536 ? Uint16Array.from(out) : Uint32Array.from(out), S, C, s0, c0 } : { ix: null }; if(!L.length || !nl) return done();
  const used = new Uint8Array(n); for(let t = 0; t < tri; t++) if(live[t]) used[g0(t * 3)] = used[g0(t * 3 + 1)] = used[g0(t * 3 + 2)] = 1;
  const [cl, nc] = weldPos(P, n, used), own = new Int32Array(nc).fill(-2); for(let t = 0; t < tri; t++) if(live[t]) for(let v = t * 3; v < t * 3 + 3; v++){ const c = cl[g0(v)], q = t / w | 0; if(own[c] === -2) own[c] = q; else if(own[c] !== q) own[c] = -1; }
  for(let i = 0; i < n; i++) if(used[i] && own[cl[i]] === -1) lockd[i] = 1;
  /* つながった部品ごとの大きさ: 全長と、2 番目に長い辺（細長い棒なら太さ） */
  const up = new Int32Array(nc); for(let i = 0; i < nc; i++) up[i] = i;
  const root = x => { while(up[x] !== x) x = up[x] = up[up[x]]; return x; }; for(let t = 0; t < tri; t++) if(live[t]){ const a = root(cl[g0(t * 3)]); up[root(cl[g0(t * 3 + 1)])] = a; up[root(cl[g0(t * 3 + 2)])] = root(a); }
  const bx = new Float32Array(up.length * 6); for(let i = 0; i < bx.length; i++) bx[i] = i % 6 < 3 ? 1e9 : -1e9; for(let i = 0; i < n; i++) if(used[i]){ const o = root(cl[i]) * 6; for(let j = 0; j < 3; j++){ const v = P[i * 3 + j]; if(v < bx[o + j]) bx[o + j] = v; if(v > bx[o + 3 + j]) bx[o + 3 + j] = v; } }
  const drop = new Uint8Array(tri); for(let t = 0; t < tri; t++) if(live[t]){ const o = root(cl[g0(t * 3)]) * 6, d = [bx[o + 3] - bx[o], bx[o + 4] - bx[o + 1], bx[o + 5] - bx[o + 2]].sort((a, b) => a - b), len = Math.hypot(d[0], d[1], d[2]); let l = 0; while(l < L.length && !(len < L[l].len || d[1] < L[l].wid)) l++; drop[t] = l; }   // この段から先は描かない
  for(let q = 0; q < k; q++){ const a = q * w, b = Math.min(tri, a + w); let nq = 0;
    for(let t = a; t < b; t++) nq += live[t]; if(!nq){ for(const c of C) c[q] = 0; continue; }
    const mp = new Map(), use = [], ix = new Int32Array(nq * 3), dl = new Uint8Array(nq); let e = 0; for(let t = a; t < b; t++) if(live[t]){ dl[e / 3] = drop[t]; for(let v = t * 3; v < t * 3 + 3; v++){ const i = g0(v); let u = mp.get(i); if(u === undefined){ mp.set(i, u = use.length); use.push(i); } ix[e++] = u; } }
    const m = use.length, p = new Float32Array(m * 3), pen = pd ? new Float32Array(m * pd) : null; for(let u = 0; u < m; u++){ const i = use[u]; p[u * 3] = P[i * 3]; p[u * 3 + 1] = P[i * 3 + 1]; p[u * 3 + 2] = P[i * 3 + 2]; let o = u * pd; for(const t of A) for(let j = 0; j < t.z; j++) pen[o++] = t.a[i * t.s + t.o + j] * t.k; }
    let tag = null; if(TG && TG.length){ tag = new Int32Array(m); for(let u = 0; u < m; u++){ let h = 7; for(const t of TG) for(let j = 0; j < t.z; j++) h = Math.imul(h, 16777619) ^ Math.round(t.a[use[u] * t.s + t.o + j] * t.k) + 97 * j; tag[u] = h; } }
    const suv = UV ? new Float32Array(m * 2) : null; if(UV) for(let u = 0; u < m; u++){ const i = use[u] * UV.s + UV.o; suv[u * 2] = UV.a[i] * UV.k; suv[u * 2 + 1] = UV.a[i + 1] * UV.k; }
    let had = ix.length; for(let l = 0; l < errs.length; l++){ const src = []; for(let t = 0; t < nq; t++) if(dl[t] > l) src.push(ix[t * 3], ix[t * 3 + 1], ix[t * 3 + 2]);
      const r = src.length ? simplify(p, src, { target: 0, maxErr: errs[l], lock: i => lockd[use[i]] === 1, attr: pen, dim: pd, pen, pdim: pd, suv, tag }).idx : [];
      if(r.length > had * 0.67 || src.length && area(p, r) < area(p, src) * 0.97) continue; got = 1;   // 面積が 3% より減る区画は、形が欠けるので使わない
      had = r.length; S[l][q] = out.length; C[l][q] = r.length; for(let i = 0; i < r.length; i++) out.push(use[r[i]]); } }
  return done();
}
/*/SIMP*/
const FarShape = (() => {
  const ON = THREE.okaPatch >= 2 && typeof Worker !== "undefined" && !/[?&]farshape=0/.test(location.search);
  const st = { on: ON, asked: 0, made: 0, less: 0, low: 0, ms: 0, why: [0, 0, 0, 0, 0, 0, 0, 0], miss: {} }, jobs = new Map(), list = []; let w = null, id = 0, turn = 0, w2 = null; const run = new Set(), MAXW = (navigator.hardwareConcurrency || 4) >= 8 ? 2 : 1; const V = new THREE.Vector3();
  function start(){ if(w) return true; try {
      const src = weldPos.toString() + ";" + simplify.toString() + ";" + simplifyChunks.toString() + ";onmessage=e=>{const m=e.data,t=performance.now();let r=null;if(m.w){try{r=simplifyChunks(m.P,m.I,m.w,m.L,m.A,m.UV,m.TG,m.FN)}catch(x){r=null;m.err=String(x&&x.stack||x).slice(0,300)}postMessage({id:m.id,r,err:m.err,ms:performance.now()-t},r&&r.ix?[r.ix.buffer]:[]);return}try{let I=m.I;if(!I){I=new Uint32Array(m.P.length/3);for(let i=0;i<I.length;i++)I[i]=i}r=simplify(m.P,I,m.o);const n=m.P.length/3;r=n<65536?Uint16Array.from(r.idx):Uint32Array.from(r.idx)}catch(x){r=null}postMessage({id:m.id,r,ms:performance.now()-t},r?[r.buffer]:[])}";
      const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" })); w = new Worker(url); if(MAXW > 1) w2 = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 20000);
      for(const k of [w, w2]) if(k){ k.onmessage = e => { const f = jobs.get(e.data.id); jobs.delete(e.data.id); st.ms += e.data.ms; run.delete(e.data.id); if(e.data.err){ st.bad = (st.bad || 0) + 1; st.err = e.data.err; } if(f && e.data.r) try { f(e.data.r); } catch(x){ console.warn("farshape", x); } }; k.onerror = e => { console.warn("farshape", e.message); jobs.clear(); run.clear(); st.on = false; for(const j of q2.splice(0)) free(j); for(const m of list) m.okaLoOn = false; }; }
      return true; } catch(e){ st.on = false; return false; } }
  /* 形の写しを係へ渡す（渡した写しは手元に残らない） */
  function ask(g, o, f){ if(!st.on || !start()) return false; const A = g.attributes.position; if(!A || A.isInterleavedBufferAttribute || A.itemSize !== 3 || A.normalized || !A.array || !A.array.length || A.okaTrim || (g.index && (g.index.okaTrim || !g.index.array || !g.index.array.length))) return false;
    const P = Float32Array.from(A.array), I = g.index ? g.index.array.slice() : null, tr = [P.buffer]; if(I) tr.push(I.buffer); for(const k of ["uv", "attr", "tag"]) if(o[k]) tr.push(o[k].buffer);
    const k = ++id; jobs.set(k, f); st.asked++; w.postMessage({ id: k, P, I, o }, tr); return true; }
  const count = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  function want(m, o){ if(!st.on) return; const g = m.geometry, n = count(g); if(n < (o.min || 1500)) return; const N = g.attributes.normal, q = { target: 0, maxErr: o.err, lockBorder: !!o.lock };
    if(o.nor && N && N.array && !N.isInterleavedBufferAttribute && !N.okaTrim){ q.attr = Float32Array.from(N.array); q.dim = 3; }
    ask(g, q, r => { if(m.geometry !== g || r.length / 3 > n * 0.75) return; const ix = new THREE.BufferAttribute(r, 1); ix.okaKeep = true; m.okaLoIx = ix; m.okaLoD = o.dist; g.okaLoAll = g.okaLoAll || []; g.okaLoAll.push(ix); st.made++; st.less += n - r.length / 3; list.push(m); }); }
  /* 遠い形を新しく作る: 使う頂点だけを写した、小さな形にして渡す */
  function make(g, o, f){ if(!st.on) return; const A = g.attributes, n = A.position.count, q = { target: o.target || 0, maxErr: o.err };
    const C = A.color, P = A.aPaint; if(C || P){ const t = q.tag = new Int32Array(n); for(let i = 0; i < n; i++){ let h = P ? Math.round(P.getX(i) * 50) : 0; if(C) h = h * 4096 + (Math.round(C.getX(i) * 15) << 8 | Math.round(C.getY(i) * 15) << 4 | Math.round(C.getZ(i) * 15)); t[i] = h; } }
    if(A.uv && o.uv){ q.uv = new Float32Array(n * 2); for(let i = 0; i < n; i++){ q.uv[i * 2] = A.uv.getX(i); q.uv[i * 2 + 1] = A.uv.getY(i); } q.uvMax = o.uv; } else if(A.normal){ q.attr = new Float32Array(n * 3); q.dim = 3; for(let i = 0; i < n; i++){ q.attr[i * 3] = A.normal.getX(i); q.attr[i * 3 + 1] = A.normal.getY(i); q.attr[i * 3 + 2] = A.normal.getZ(i); } }
    ask(g, q, r => { const mp = new Map(), ix = new Uint16Array(r.length), use = []; for(let i = 0; i < r.length; i++){ let v = mp.get(r[i]); if(v === undefined){ mp.set(r[i], v = use.length); use.push(r[i]); } ix[i] = v; } if(use.length > 65535 || r.length < 30) return;
      const h = new THREE.BufferGeometry(); for(const k in A){ if(o.bare && k !== "position") continue; const a = A[k]; if(a.isInstancedBufferAttribute || a.isInterleavedBufferAttribute) continue; const z = a.itemSize, b = new a.array.constructor(use.length * z); for(let i = 0; i < use.length; i++) for(let j = 0; j < z; j++) b[i * z + j] = a.array[use[i] * z + j]; h.setAttribute(k, new THREE.BufferAttribute(b, z, a.normalized)); }
      h.setIndex(new THREE.BufferAttribute(ix, 1)); h.boundingSphere = g.boundingSphere ? g.boundingSphere.clone() : null; Object.assign(h.userData, g.userData); st.made++; f(h); }); }
  /* 大きな形（TriCull が区画に分けた形）: 区画ごとに 2 段の簡単な形を作り、R.lo に入れる。描く時に、区画までの遠さで選ぶ（TriCull の cull）。
     70m・180m・400m から先で、ずれは 1.2・3・6cm まで（どれも 0.3 画素ほど）、太さが 0.4 画素より細い部品（柵の細い棒・線路の止め金など）は描かない。面積の無い三角形が多い形は、近くでもそれを除いた並びで描く（見た目は同じ）。渡すまでは、写しを捨てられないようにしておく（okaKeep）。now = 今すぐ写しを取る（送った後に配列を捨てる地面） */
  const LV = [{ dist: 70, err: 0.012, wid: 0.018, len: 0.06 }, { dist: 180, err: 0.03, wid: 0.05, len: 0.16 }, { dist: 400, err: 0.06, wid: 0.11, len: 0.35 }], GV = [{ dist: 150, err: 0.03, wid: 0, len: 0 }], q2 = [], dead = [], KP = { aSky: 0.2, aEdge: 0.1, color: 0.4, colori: 0.4, normal: 0.08 };
  const hold = a => { a.okaHold = (a.okaHold || 0) + 1; }, free = j => { if(!j.c && !j.fr){ j.fr = true; for(const a of j.L) a.okaHold--; } }, unit = (a, v) => v instanceof Float32Array || !a.normalized ? 1 : v instanceof Int8Array ? 1 / 127 : v instanceof Int16Array ? 1 / 32767 : v instanceof Uint16Array ? 1 / 65535 : 1 / 255;
  /* 頂点の値を、混ざってよい物（近い値へだけ寄せる: 色・向き・陰り）、絵の位置、混ざると壊れる物（同じ値へだけ寄せる: 材料の種類・窓の割り付けなど、名前を知らない物は全部）に分ける。
     手元に無い値が 1 つでもあれば no = true（簡単な形は作らず、面積の無い三角形を除くだけにする） */
  function parts(g, L, gr, name){ const H = []; let no = false; if(gr){ const a = g.attributes.normal; if(a && !a.isInterleavedBufferAttribute && !a.okaTrim && a.array && a.array.length){ H.push({ i: L.push(a) - 1, z: a.itemSize, s: a.itemSize, o: 0, k: KP.normal * unit(a, a.array) }); } return [H, no, 0]; }
    let fn = 0;
    for(const n in g.attributes){ if(n === "position" || n === "uv" && g.okaUvXZ) continue; const a = g.attributes[n]; if(a.isInstancedBufferAttribute) continue; const d = a.isInterleavedBufferAttribute ? a.data : a; if(d.okaTrim || a.isGLBufferAttribute || !d.array || !d.array.length){ if(g.okaRegen && n === "normal" && !g.index){ fn = KP.normal; continue; } no = true; st.miss[n] = (st.miss[n] || 0) + 1; continue; }
      let i = L.indexOf(d); if(i < 0) i = L.push(d) - 1; const v = d.array, u = unit(a, v), q = { i, z: a.itemSize, s: a.isInterleavedBufferAttribute ? d.stride : a.itemSize, o: a.isInterleavedBufferAttribute ? a.offset : 0 };
      if(n === "aN"){ H.push(Object.assign({}, q, { z: 3, k: KP.normal / 127 }), Object.assign({}, q, { z: 1, o: q.o + 3, k: 1, t: 1 })); }   // 特徴的な建物: 向きと、壁の種類
      else if(n === "uv") H.push(Object.assign(q, { k: u, uv: 1 })); else if(KP[n]) H.push(Object.assign(q, { k: KP[n] * u })); else H.push(Object.assign(q, { k: v instanceof Float32Array ? 1000 : 1, t: 1 })); }
    if(!g.index && !/^stakit/.test(name) && H.some(h => h.uv)) no = true;   // 絵があって、三角形ごとに頂点が別の形（窓のある壁など）は、ほとんど減らせないので、面積の無い三角形を除くだけにする
    return [H, no, fn]; }
  function chunks(m, R, now){ if(!st.on || !w && !start() || R.lo !== undefined || R.n < 3000) return; R.lo = null; const g = m.geometry, P = g.attributes.position; if(P.isInterleavedBufferAttribute || P.itemSize !== 3) return;
    const L = [P]; if(g.index) L.push(g.index); const gr = !!now || m.name === "ground", [H, no, fn] = parts(g, L, gr, m.name), j = { m, R, g, L, H, no, fn, gr, ep: R.ep, c: null, f: !gr }; if(now) j.c = L.map(a => a.array.slice()); else L.forEach(hold); q2.push(j); }
  /* 形が書き換わった: 今の物を捨てて作り直す（同じ版では 1 回だけ数え、3 回書き換わった形はもう作らない）。ep = 何回目の作り直しか。前の回の答えは使わない */
  function redo(m, R){ dropLo(R); R.ep = (R.ep || 0) + 1; if(R.lc !== R.v){ R.lc = R.v; R.ln = (R.ln || 0) + 1; } if(R.ln < 4) chunks(m, R); }
  const has = a => a && !a.okaTrim && a.array && a.array.length;
  /* 簡単な形を捨てる（GPU に送った並びは、描いている途中で消さないように、次の tick で片付ける） */
  function dropLo(R){ const lo = R.lo, q = R.g && R.g.okaLoAll; if(lo){ const i = q ? q.indexOf(lo.x) : -1; if(i >= 0) q.splice(i, 1); dead.push(lo.x); } R.lo = undefined; }
  const RK = j => j.f ? 1e9 + j.R.n : j.R.n * (/^(road|bldg|bridge|stakit)/.test(j.m.name) ? 8 : 1) * (j.m.name === "roofprops" ? 0.1 : 1);   // 減らせる見込みの大きい順
  function pump(){ const e = performance.now() + 2; while(run.size < MAXW * 2 && q2.length && performance.now() < e) one(); }
  function one(){ let bi = 0; for(let i = 1; i < q2.length; i++) if(RK(q2[i]) > RK(q2[bi])) bi = i; const j = q2.splice(bi, 1)[0], { m, R, g, L } = j; if(j.ep !== R.ep){ free(j); return; } const bad = !m.parent ? 1 : m.geometry !== g ? 2 : m.okaR !== R ? 3 : !j.c && L.some(a => a.okaTrim) ? 4 : !j.c && L.some(a => !a.array || !a.array.length) ? 5 : 0; if(bad){ st.why[bad]++; free(j); if(bad > 3 && !j.no && R.lo !== undefined && !(R.lo && R.lo.D.length) && has(g.attributes.position) && (!g.index || has(g.index)) && (R.rq = (R.rq || 0) + 1) < 3){ dropLo(R); chunks(m, R); } return; }   // 待つ間に、向きなどの写しが手放された: 今あるものでやり直す
    const fast = j.f, V = j.gr ? GV : LV; if(fast && !j.no){ j.f = false; q2.push(j); }   // まず、面積の無い三角形を除くだけの速い回。簡単な形は、その後で大きい順に
    const c = fast ? L.map((a, i) => i < (g.index ? 2 : 1) ? a.array.slice() : null) : j.c || L.map(a => a.array.slice()); if(!fast || j.no) free(j); const I = g.index ? c[1] : null, P = c[0], N = g.attributes.position; let F = P; const X = R.sx, Y = R.sy, Z = R.sz, same = X === 1 && Y === 1 && Z === 1; if(!(P instanceof Float32Array) || N.normalized || !same){ F = new Float32Array(P.length); const q = unit(N, P); for(let v = 0; v < P.length; v += 3){ F[v] = P[v] * q * X; F[v + 1] = P[v + 1] * q * Y; F[v + 2] = P[v + 2] * q * Z; } }   /* 小さく詰めた形は、m に直してから減らす */
    const A = [], TG = []; let UV = null; if(!fast) for(const h of j.H){ const q = { a: c[h.i], z: h.z, s: h.s, o: h.o, k: h.k }; if(h.uv) UV = q; else (h.t ? TG : A).push(q); }
    const tr = new Set([F.buffer]); if(I) tr.add(I.buffer); if(!fast) for(const h of j.H) tr.add(c[h.i].buffer);
    const k = ++id, n0 = R.n, v0 = R.v; run.add(k); st.asked++; jobs.set(k, r => { if(!r.ix || j.ep !== R.ep || fast && R.lo && R.lo.D.length) return; if(m.geometry !== g || m.okaR !== R || R.n !== n0){ st.why[6]++; return; } if(R.v !== v0){ st.why[7]++; redo(m, R); return; }   /* 作っている間に形が書き換わった: 作り直す */
      const x = new THREE.BufferAttribute(r.ix, 1); x.okaKeep = true; dropLo(R); (g.okaLoAll = g.okaLoAll || []).push(x); const nq = R.q + R.k, slot = () => ({ n: 0, t: 0, s: new Int32Array(nq), c: new Int32Array(nq), o: new Int32Array(nq), x });
      R.lo = { x, S: r.S, C: r.C, s0: r.s0, c0: r.c0, D: r.S.length ? V.map(l => l.dist) : [], L: [slot(), slot()] }; R.lv = R.v; st.made++; st.ix = (st.ix || 0) + r.ix.byteLength; });
    (w2 && k & 1 ? w2 : w).postMessage({ id: k, P: F, I, w: R.step, L: fast ? [] : V, A, UV, TG, FN: fast ? 0 : j.fn }, [...tr]); }
  function tick(cam){ if(dead.length){ if(renderer.okaLoFree) for(const x of dead) renderer.okaLoFree(x); dead.length = 0; } if(!st.on) return; pump(); if(++turn % 10 || !list.length) return; const p = V.setFromMatrixPosition(cam.matrixWorld), S = _S; let k = 0; st.low = 0;
    for(const m of list){ if(!m.parent || !m.okaLoIx) { m.okaLoOn = false; continue; } list[k++] = m; const b = m.okaBound && m.isInstancedMesh ? S.copy(m.okaBound) : m.geometry.boundingSphere ? S.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld) : null; if(!b) continue;
      const d = b.center.distanceTo(p) - b.radius; m.okaLoOn = d > (m.okaLoOn ? m.okaLoD * 0.9 : m.okaLoD); if(m.okaLoOn) st.low++; } list.length = k; }
  const _S = new THREE.Sphere();
  return { want, make, chunks, redo, tick, st, q2, get on(){ return st.on; } };
})();
window.__FarShape = FarShape;
