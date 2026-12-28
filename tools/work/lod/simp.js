/* 人の遠い形を作る道具（human.js）が使う、形を簡単にする関数 */
"use strict";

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
module.exports = { simplify };
