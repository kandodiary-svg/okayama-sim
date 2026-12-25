  /* ================= 組み立て: 頂点をまとめ、窓からの光を点ごとに計算する ================= */
  // 車体の窓の形（描く側の計算と同じ物）: 側面・前後の窓・屋根を平らな面とみなして、点 p から向き d へ進んだ時に窓から外へ出るか
  function envOf(X) { const { P, g } = X, zo = X.zo, w = (P.winPi || []).filter((q) => q.k === "glass").slice(0, 3).map((q) => { const p = q.pts; const lo = p.filter((v) => v[1] < 0.2).map((v) => v[0]), hi = p.filter((v) => v[1] > 0.8).map((v) => v[0]); return [Math.min(...lo) + zo, Math.min(...hi) + zo, Math.max(...lo) + zo, Math.max(...hi) + zo]; });
    while (w.length < 3) w.push([99, 99, 99, 99]); const zm = clamp(0, g.z1 + 0.2, g.z0 - 0.2), h = P.ghH(zm), top = h[P.nF - 1];
    const rz1 = X.T.noRear ? -99 : g.zr2 + zo;
    return { w, bx: h[0][0], by: h[0][1], tx: top[0], ty: top[1], ry: P.yR(clamp(0, g.zr2, g.zr1)), z0: g.z0 + zo, y0: P.yR(g.z0), zr1: g.zr1 + zo, z1: g.z1 + zo, y1: P.yR(g.z1), zr2: g.zr2 + zo, rear: X.T.noRear ? 0 : 1, bs: (X.beltY(X.z0 - 0.15) - X.beltY(X.z1 + 0.15)) / (X.z0 - X.z1 - 0.3) }; }
  function openTo(E, p, d) {
    let t = 1e9, k = 0; const tu = (E.bx - E.tx) / (E.ty - E.by), nx = d[0] > 0 ? 1 : -1, dn = nx * d[0] + tu * d[1]; if (dn > 1e-4) { const q = (E.bx + tu * E.by - (nx * p[0] + tu * p[1])) / dn; if (q < t) { t = q; k = 1; } }
    if (d[1] > 1e-4) { const q = (E.ry - p[1]) / d[1]; if (q < t) { t = q; k = 2; } }
    { const ny = E.z0 - E.zr1, nz = E.ry - E.y0, q0 = ny * d[1] + nz * d[2]; if (q0 > 1e-5) { const q = (ny * E.y0 + nz * E.z0 - ny * p[1] - nz * p[2]) / q0; if (q < t) { t = q; k = 3; } } }
    { const ny = E.zr2 - E.z1, nz = -(E.ry - E.y1), q0 = ny * d[1] + nz * d[2]; if (q0 > 1e-5) { const q = (ny * E.y1 + nz * E.z1 - ny * p[1] - nz * p[2]) / q0; if (q < t) { t = q; k = 4; } } }
    if (k === 0 || k === 2 || t < 0) return k === 0 ? 0 : t < 0 && k !== 2 ? 1 : 0; const y = p[1] + d[1] * t, z = p[2] + d[2] * t, x = p[0] + d[0] * t;
    if (k === 1) { const f = (y - E.by - E.bs * z) / (E.ty - E.by); if (f < 0.04 || f > 0.97) return 0; for (const w of E.w) if (z > lerp(w[0], w[1], f) && z < lerp(w[2], w[3], f)) return 1; return 0; }
    if (k === 3) return y > E.y0 + 0.015 && y < E.ry - 0.03 && Math.abs(x) < E.bx * 0.93 ? 1 : 0; return E.rear && y > E.y1 + 0.03 && y < E.ry - 0.03 && Math.abs(x) < E.bx * 0.80 ? 1 : 0;
  }
  const DIRS = (() => { const o = [], n = 44; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; o.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return o; })();
  function pack(parts, E, bakeFrom, vox) {      // parts: [[key, {P, N, U}]]
    let n = 0; for (const [, g] of parts) n += g.P.length / 3;
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), uv = new Uint16Array(n * 2), idx = new Uint32Array(n); let m = 0, q = 0, size = 1; while (size < n * 2) size *= 2; const H = new Int32Array(size).fill(-1);
    for (const [key, g] of parts) { const R = key[0] === "@" ? AT[key.slice(1)] : null, kind = R ? 12 : +key.split("/")[1], c = R ? 0xffffff : parseInt(key, 16), cr = c >> 16 & 255, cg = c >> 8 & 255, cb = c & 255;
      for (let i = 0; i < g.P.length / 3; i++) { const x = g.P[i * 3], y = g.P[i * 3 + 1], z = g.P[i * 3 + 2], a = Math.round(g.N[i * 3] * 127), b = Math.round(g.N[i * 3 + 1] * 127), d = Math.round(g.N[i * 3 + 2] * 127); let u = 0, v = 0; if (R) { u = Math.round((R[0] + 1 + g.U[i * 2] * (R[2] - 2)) / AW * 65535); v = Math.round((1 - (R[1] + 1 + (1 - g.U[i * 2 + 1]) * (R[3] - 2)) / AH) * 65535); }
        const qx = Math.round(x * 5000), qy = Math.round(y * 5000), qz = Math.round(z * 5000); let h = Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791) ^ Math.imul((a + 200) * 65536 + (b + 200) * 256 + d + 200, 2654435761) ^ Math.imul(c + kind * 77 + u * 3 + v, 40503); h ^= h >>> 13; let s = h & (size - 1), hit = -1;
        while (H[s] >= 0) { const e = H[s]; if (Math.abs(pos[e * 3] - x) < 1.2e-4 && Math.abs(pos[e * 3 + 1] - y) < 1.2e-4 && Math.abs(pos[e * 3 + 2] - z) < 1.2e-4 && nor[e * 4] === a && nor[e * 4 + 1] === b && nor[e * 4 + 2] === d && col[e * 4] === cr && col[e * 4 + 1] === cg && col[e * 4 + 2] === cb && col[e * 4 + 3] === kind && uv[e * 2] === u && uv[e * 2 + 1] === v) { hit = e; break; } s = (s + 1) & (size - 1); }
        if (hit < 0) { hit = m++; H[s] = hit; pos[hit * 3] = x; pos[hit * 3 + 1] = y; pos[hit * 3 + 2] = z; nor[hit * 4] = a; nor[hit * 4 + 1] = b; nor[hit * 4 + 2] = d; col[hit * 4] = cr; col[hit * 4 + 1] = cg; col[hit * 4 + 2] = cb; col[hit * 4 + 3] = kind; uv[hit * 2] = u; uv[hit * 2 + 1] = v; } idx[q++] = hit; } }
    const lit = bake(pos, nor, m, E, bakeFrom, vox || voxels(pos, idx, m));
    const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.BufferAttribute(pos.slice(0, m * 3), 3)); G.setAttribute("normal", new THREE.BufferAttribute(nor.slice(0, m * 4), 4, true)); G.setAttribute("aC", new THREE.BufferAttribute(col.slice(0, m * 4), 4)); G.setAttribute("aT", new THREE.BufferAttribute(uv.slice(0, m * 2), 2, true)); G.setAttribute("aL", new THREE.BufferAttribute(lit, 4, true));
    G.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); G.computeBoundingSphere(); return G;
  }
  // 4cm の升目に、形のある所の印を付ける
  const VS = 0.04;
  function voxels(pos, idx, m) { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < m * 3; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } a = a.map((v) => v - VS * 2); const d = b.map((v, k) => Math.ceil((v + VS * 2 - a[k]) / VS)), g = new Uint8Array(d[0] * d[1] * d[2]);
    const put = (x, y, z) => { g[Math.floor((x - a[0]) / VS) + d[0] * (Math.floor((y - a[1]) / VS) + d[1] * Math.floor((z - a[2]) / VS))] = 1; };
    for (let i = 0; i < idx.length; i += 3) { const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3, L = Math.max(Math.hypot(pos[A] - pos[B], pos[A + 1] - pos[B + 1], pos[A + 2] - pos[B + 2]), Math.hypot(pos[A] - pos[C], pos[A + 1] - pos[C + 1], pos[A + 2] - pos[C + 2]), Math.hypot(pos[C] - pos[B], pos[C + 1] - pos[B + 1], pos[C + 2] - pos[B + 2])), n = Math.max(1, Math.ceil(L / (VS * 0.7)));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const s = u / n, t = v / n, r = 1 - s - t; put(pos[A] * r + pos[B] * s + pos[C] * t, pos[A + 1] * r + pos[B + 1] * s + pos[C + 1] * t, pos[A + 2] * r + pos[B + 2] * s + pos[C + 2] * t); } }
    return { a, d, g }; }
  // 点ごとに 26 方向へ光をさかのぼり、窓の外の空・地面に届く割合と、車内の物に当たる割合を出す（同じあたり・同じ向きの点は使い回す）
  function bake(pos, nor, m, E, M, V) {
    const out = new Uint8Array(m * 4), keys = new Array(m), C = new Map(), { a, d, g } = V, p = [0, 0, 0], nn = [0, 0, 0];
    for (let i = 0; i < m; i++) { let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], nx = nor[i * 4] / 127, ny = nor[i * 4 + 1] / 127, nz = nor[i * 4 + 2] / 127; if (M) { const e = M.elements, X = x, Y = y, Z = z, A = nx, B = ny, D = nz; x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; nx = e[0] * A + e[4] * B + e[8] * D; ny = e[1] * A + e[5] * B + e[9] * D; nz = e[2] * A + e[6] * B + e[10] * D; }
      const key = ((Math.round(x / 0.035) + 100) * 8000000 + (Math.round(y / 0.035) + 10) * 40000 + (Math.round(z / 0.035) + 100) * 100) * 64 + (Math.round(nx * 1.5) + 2) * 25 + (Math.round(ny * 1.5) + 2) * 5 + Math.round(nz * 1.5) + 2; let r = C.get(key);
      if (!r) { let sk = 0, gr = 0, bo = 0, w = 0, op = 0; const ox = x + nx * VS * 1.3, oy = y + ny * VS * 1.3, oz = z + nz * VS * 1.3; p[0] = ox; p[1] = oy; p[2] = oz;
        for (const D of DIRS) { const c = D[0] * nx + D[1] * ny + D[2] * nz; if (c <= 0.05) continue; w += c; let s = VS * 0.6, hit = 0; const far = 2.6; for (; s < far; s += VS * (s < 0.4 ? 0.9 : 1.3)) { const ix = Math.floor((ox + D[0] * s - a[0]) / VS), iy = Math.floor((oy + D[1] * s - a[1]) / VS), iz = Math.floor((oz + D[2] * s - a[2]) / VS); if (ix < 0 || iy < 0 || iz < 0 || ix >= d[0] || iy >= d[1] || iz >= d[2]) break; if (g[ix + d[0] * (iy + d[1] * iz)]) { hit = 1; break; } }
          if (!hit && openTo(E, p, D)) { if (D[1] > -0.02) sk += c; else gr += c; } else bo += c * Math.min(1, 0.18 + s / 1.1); }
        w = w || 1; r = [sk / w, gr / w, bo / w]; C.set(key, r); } keys[i] = key; }
    // となりの升目とならして、まだらを消す
    const S = new Map(), st = [8000000 * 64, 40000 * 64, 100 * 64]; for (const [k, r] of C) { let w = 2, a0 = r[0] * 2, a1 = r[1] * 2, a2 = r[2] * 2; for (const s of st) for (const e of [-s, s]) { const q = C.get(k + e); if (q) { w++; a0 += q[0]; a1 += q[1]; a2 += q[2]; } } S.set(k, [Math.round(255 * Math.sqrt(a0 / w)), Math.round(255 * Math.sqrt(a1 / w)), Math.round(255 * a2 / w)]); }
    for (let i = 0; i < m; i++) { const r = S.get(keys[i]); out[i * 4] = r[0]; out[i * 4 + 1] = r[1]; out[i * 4 + 2] = r[2]; out[i * 4 + 3] = 255; }
    return out; }
