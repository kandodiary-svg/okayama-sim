/* 形を簡単にする（頂点はそのまま使い、三角形の並びだけを新しく作る）。
   同じ場所の頂点を 1 つと見て、辺の片方を隣へ寄せる。寄せた時のずれ（二次誤差）が小さい所から順に行う。
   simplify(pos, idx, { target: 残す三角形の数, maxErr: 許すずれ(m), uv, tag, lock }) → { idx, err }
   uv = 絵の位置（切れ目をまたいで寄せない）、tag = 頂点ごとの印（違う印の頂点へは寄せない）、lock(v) = 動かさない頂点 */
"use strict";
function simplify(pos, idx, opt){
  const n = pos.length / 3, tri = idx.length / 3, uv = opt.uv, tag = opt.tag, maxE = opt.maxErr != null ? opt.maxErr * opt.maxErr : Infinity, target = opt.target || 0, uvMax = opt.uvMax || 0.04;
  const cls = new Int32Array(n), key = new Map(); let nc = 0; const cp = [];
  for(let i = 0; i < n; i++){ const k = Math.round(pos[i * 3] * 1e4) + "," + Math.round(pos[i * 3 + 1] * 1e4) + "," + Math.round(pos[i * 3 + 2] * 1e4); let c = key.get(k); if(c === undefined){ key.set(k, c = nc++); cp.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } cls[i] = c; }
  const T = Int32Array.from(idx), alive = new Uint8Array(tri), at = Array.from({ length: nc }, () => new Set()), Q = new Float64Array(nc * 10), locked = new Uint8Array(nc); let live = 0;
  if(opt.lock) for(let i = 0; i < n; i++) if(opt.lock(i)) locked[cls[i]] = 1;
  const C = (t, j) => cls[T[t * 3 + j]];
  const plane = (c, a, b, d, e, w) => { const o = c * 10; Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * d; Q[o + 3] += w * a * e; Q[o + 4] += w * b * b; Q[o + 5] += w * b * d; Q[o + 6] += w * b * e; Q[o + 7] += w * d * d; Q[o + 8] += w * d * e; Q[o + 9] += w * e * e; };
  const nrm = (a, b, c, out) => { const ax = cp[b * 3] - cp[a * 3], ay = cp[b * 3 + 1] - cp[a * 3 + 1], az = cp[b * 3 + 2] - cp[a * 3 + 2], bx = cp[c * 3] - cp[a * 3], by = cp[c * 3 + 1] - cp[a * 3 + 1], bz = cp[c * 3 + 2] - cp[a * 3 + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z); out[3] = l; if(l > 0){ x /= l; y /= l; z /= l; } out[0] = x; out[1] = y; out[2] = z; return out; };
  const N = [0, 0, 0, 0], N2 = [0, 0, 0, 0], W = new Float64Array(nc), edge = new Map();
  for(let t = 0; t < tri; t++){ const a = C(t, 0), b = C(t, 1), c = C(t, 2); if(a === b || b === c || a === c) continue; alive[t] = 1; live++; at[a].add(t); at[b].add(t); at[c].add(t); nrm(a, b, c, N); const e = -(N[0] * cp[a * 3] + N[1] * cp[a * 3 + 1] + N[2] * cp[a * 3 + 2]), w = N[3] / 2 + 1e-9; for(const q of [a, b, c]){ plane(q, N[0], N[1], N[2], e, w); W[q] += w; }
    for(const [p, q] of [[a, b], [b, c], [c, a]]){ const k = p < q ? p * nc + q : q * nc + p; const r = edge.get(k); if(r) r[0]++; else edge.set(k, [1, p, q, N[0], N[1], N[2], w]); } }
  for(const r of edge.values()) if(r[0] === 1){ const [, p, q, nx, ny, nz, w] = r; const ex = cp[q * 3] - cp[p * 3], ey = cp[q * 3 + 1] - cp[p * 3 + 1], ez = cp[q * 3 + 2] - cp[p * 3 + 2]; let x = ey * nz - ez * ny, y = ez * nx - ex * nz, z = ex * ny - ey * nx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const d = -(x * cp[p * 3] + y * cp[p * 3 + 1] + z * cp[p * 3 + 2]); if(opt.lockBorder) locked[p] = locked[q] = 1; for(const c of [p, q]) plane(c, x, y, z, d, w * 4); }
  const cost = (u, v) => { const x = cp[v * 3], y = cp[v * 3 + 1], z = cp[v * 3 + 2]; let s = 0; for(const c of [u, v]){ const o = c * 10; s += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9]; } return Math.max(0, s) / (W[u] + W[v]); };
  /* 小さい順に取り出す入れ物 */
  const H = [], ver = new Int32Array(nc); const push = e => { let i = H.length; H.push(e); while(i){ const p = i - 1 >> 1; if(H[p][0] <= e[0]) break; H[i] = H[p]; i = p; } H[i] = e; };
  const pop = () => { const r = H[0], e = H.pop(); if(H.length){ let i = 0; for(;;){ let c = i * 2 + 1; if(c >= H.length) break; if(c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if(H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return r; };
  const near = u => { const s = new Set(); for(const t of at[u]) for(let j = 0; j < 3; j++){ const c = C(t, j); if(c !== u) s.add(c); } return s; };
  const add = (u, v) => { if(!locked[u]){ const L = Math.hypot(cp[u * 3] - cp[v * 3], cp[u * 3 + 1] - cp[v * 3 + 1], cp[u * 3 + 2] - cp[v * 3 + 2]); push([cost(u, v) + L * L * 1e-4, u, v, ver[u], ver[v]]); } };
  for(let u = 0; u < nc; u++) for(const v of near(u)) add(u, v);
  let worst = 0;
  while(live > target && H.length){ const [c, u, v, vu, vv] = pop(); if(ver[u] !== vu || ver[v] !== vv || !at[u].size || !at[v].size) continue; if(c > maxE) break;
    /* u の頂点ごとに、v のどの頂点へ寄せるかを決める */
    const map = new Map(); let ok = true; const vs = new Set(); for(const t of at[u]){ let a = -1, b = -1; for(let j = 0; j < 3; j++){ const q = T[t * 3 + j]; if(cls[q] === u) a = q; else if(cls[q] === v) b = q; } if(b >= 0) map.set(a, b); }
    for(const t of at[v]) for(let j = 0; j < 3; j++) if(cls[T[t * 3 + j]] === v) vs.add(T[t * 3 + j]);
    for(const t of at[u]){ for(let j = 0; j < 3; j++){ const q = T[t * 3 + j]; if(cls[q] !== u) continue; let to = map.get(q); if(to === undefined){ let bd = 1e9; for(const r of vs){ if(tag && tag[r] !== tag[q]) continue; const d = uv ? Math.hypot(uv[r * 2] - uv[q * 2], uv[r * 2 + 1] - uv[q * 2 + 1]) : 0; if(d < bd){ bd = d; to = r; } } if(to === undefined || bd > uvMax){ ok = false; break; } map.set(q, to); } else if(tag && tag[to] !== tag[q]){ ok = false; break; } } if(!ok) break; }
    if(!ok) continue;
    for(const t of at[u]){ const a = C(t, 0), b = C(t, 1), d = C(t, 2); if(a === v || b === v || d === v) continue; nrm(a, b, d, N); nrm(a === u ? v : a, b === u ? v : b, d === u ? v : d, N2); if(N2[3] < 1e-12 || N[0] * N2[0] + N[1] * N2[1] + N[2] * N2[2] < 0.25){ ok = false; break; } }
    if(!ok) continue;
    for(const t of [...at[u]]){ if(C(t, 0) === v || C(t, 1) === v || C(t, 2) === v){ alive[t] = 0; live--; for(let j = 0; j < 3; j++) at[C(t, j)].delete(t); } else { for(let j = 0; j < 3; j++) if(C(t, j) === u) T[t * 3 + j] = map.get(T[t * 3 + j]); at[v].add(t); } }
    at[u].clear(); for(let i = 0; i < 10; i++) Q[v * 10 + i] += Q[u * 10 + i]; W[v] += W[u]; ver[u]++; ver[v]++; if(c > worst) worst = c; const nb = near(v); for(const w of nb){ add(v, w); add(w, v); } }
  const out = []; for(let t = 0; t < tri; t++) if(alive[t]) out.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]); return { idx: out, err: Math.sqrt(worst) };
}
module.exports = { simplify };
