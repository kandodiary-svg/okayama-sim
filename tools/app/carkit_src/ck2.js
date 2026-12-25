  /* ================= 内張り（床・ドア・柱・天井）================= */
  // X: { S, P, g(ガラス部分の寸法), T(車種の表), fl(床の高さ), pal(色) }
  function frame(S, P, T) {
    const g = S.gh, zo = S.zo || 0, fl = T.floor !== undefined ? T.floor : P.yb(0) + 0.15;
    const beltY = (z) => P.ghH(z - zo)[0][1], beltX = (z) => P.ghH(clamp(z - zo, g.z1, g.z0))[0][0] - 0.050;
    const midX = (z) => Math.max(beltX(z), P.hw(z - zo) * 0.985 - 0.078);
    // 床から窓の下の縁までの、内張りの面の x（左側・正の値）
    const inX = (z, y) => { const yb = beltY(z), t = clamp((y - fl) / (yb - fl), 0, 1); return t > 0.62 ? lerp(midX(z), beltX(z), ss(0.62, 1.02, t)) : lerp(midX(z) - 0.030, midX(z), ss(0, 0.30, t)); };
    // 窓の段（t: 0 下 〜 1 上）の内側の面
    const sideAt = (z, t) => { const h = P.ghH(z - zo), n = P.nF, s = clamp(t, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(s)), u = s - i; return [h[i][0] + (h[i + 1][0] - h[i][0]) * u, h[i][1] + (h[i + 1][1] - h[i][1]) * u]; };
    const roofY = (z) => P.yR(z - zo) - 0.030;
    // 天井の内側の高さ（横の位置も見る。端ほど低い）
    const ceil = (x, z) => { const h = P.ghH(clamp(z - zo, g.z1 + 0.02, g.z0 - 0.02)), a = Math.abs(x); for (let i = h.length - 1; i > 0; i--) if (a <= h[i - 1][0] || i === 1) { const p = h[i], q = h[i - 1]; return p[1] + (q[1] - p[1]) * clamp((a - p[0]) / Math.max(1e-4, q[0] - p[0]), 0, 1) - 0.030; } return roofY(z); };
    // 前と後ろの窓の間の柱（B ピラー）の真ん中の z（t: 窓の段の 0 下 〜 1 上）
    const w0 = g.win && g.win[0], w1 = g.win && g.win[1], pz = (t) => zo + (w0 && w1 ? lerp((w0[0] + w1[2]) / 2, (w0[1] + w1[3]) / 2, t) : -0.05);
    return { ceil, pz, S, P, g, T, zo, fl, beltY, beltX, midX, inX, sideAt, roofY, z0: g.z0 + zo, z1: g.z1 + zo, zr1: g.zr1 + zo, zr2: g.zr2 + zo, pal: T.pal };
  }
  function shell(B, X) {
    const { P, g, zo, fl, pal, T } = X, { gridMesh, clipQuad } = Veh._u, A = { tri(k, a, b, c, na, nb, nc) { let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, m = nx * na[0] + ny * na[1] + nz * na[2]; if (m < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; } B.put(map[k] || k, { P: [...a, ...b, ...c], N: [...na, ...nb, ...nc], U: [0, 0, 0, 0, 0, 0] }); } };
    const map = { pillarA: K(pal.pil, 6), pillarB: K(pal.pilB || pal.pil, 11), head: K(pal.head, 6), door: K(pal.doorUp, 0) };
    // 前後の窓のふちの幅: 窓の面に沿って 2.5cm（立った窓で z のまま 3cm 寄せると、高さで 10cm 以上ずれる）
    const hF = Math.hypot(1, (P.yR(g.z0) - P.yR(g.zr1)) / (g.z0 - g.zr1)), hR = Math.hypot(1, (P.yR(g.zr2) - P.yR(g.z1)) / Math.max(0.02, g.zr2 - g.z1)), mF = 0.012 / hF, mR = 0.012 / hR, zmid = (i) => (P.gz[i] + P.gz[i + 1]) / 2, mg = Math.min(0.03, (g.zr2 - g.z1) * 0.2), mgF = 0.03 / hF;
    // ガラスの範囲は車体（veh_base.js）と同じ決まりで求める（車体のガラスのふちと、車内の穴と黒い枠をそろえる）
    const isF = (i) => zmid(i) > g.zr1 + mgF && zmid(i) < g.z0 - mgF, isR = (i) => zmid(i) < g.zr2 - mg && zmid(i) > g.z1 + mg, edge = (f) => { let a = null, b = null; for (let i = 0; i < P.gz.length - 1; i++) if (f(i)) { if (a === null) a = P.gz[i]; b = P.gz[i + 1]; } return [a, b]; }, [fa, fb] = edge(isF), [ra, rb] = edge(isR);
    // 窓の段と天井: 車体の形を 3cm 内側に写す（法線は内向き）
    const gz = P.gz, FSn = P.FSn, nF = P.nF, rings = gz.map((zl) => { const h = P.ghH(zl), o = h.map((p) => [p[0], p[1], zl + zo]); for (let k = h.length - 2; k >= 0; k--) o.push([-h[k][0], h[k][1], zl + zo]); return o; }), nc = rings[0].length, Hh = (nc + 1) / 2;
    const G2 = { tri: (k, a, b, c, na, nb, nc) => A.tri(k, a, b, c, na.map((v) => -v), nb.map((v) => -v), nc.map((v) => -v)) };
    const winI = P.winPi.filter((w) => w.k === "glass" || w.ik !== "door");
    gridMesh(G2, rings, (i, j) => { const left = j < Hh - 1, ja = left ? j : nc - 1 - j, jb = left ? j + 1 : nc - 2 - j, jg = Math.min(ja, jb), zm = (gz[i] + gz[i + 1]) / 2;
      if (jg <= nF - 2) return (Q) => clipQuad(G2, Q, [gz[i], gz[i + 1]], [FSn[ja], FSn[jb]], winI, false, zm < (T.pilRear || -9) ? "pillarB" : "pillarB");
      if (jg <= nF) return zm > g.zr1 - 0.02 ? "pillarA" : "head";
      return isF(i) || isR(i) ? null : "head"; }, false, false, -0.030);
    // ガラスの縁の黒い帯（セラミックの黒ふち）とゴム: 窓の形に沿わせる
    for (const w of P.winPi) if (w.k === "glass") for (const s of [1, -1]) { const pts = [], n = w.pts.length; for (let i = 0; i < n; i++) { const a = w.pts[i], b = w.pts[(i + 1) % n], m = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], (a[1] - b[1]) * 0.45) / 0.14)); for (let k = 0; k < m; k++) pts.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]); }
      const cz = pts.reduce((q, p) => q + p[0], 0) / pts.length, at = (p, f, off) => { const z = cz + (p[0] - cz) * f, t = 0.5 + (p[1] - 0.5) * f, q = X.sideAt(z + zo, t), a = X.sideAt(z + zo, Math.max(0, t - 0.04)), b = X.sideAt(z + zo, Math.min(1, t + 0.04)), k = Math.min(1.9, Math.hypot(1, (b[0] - a[0]) / Math.max(1e-4, b[1] - a[1]))); return [s * (q[0] - off * k), q[1], z + zo]; };   // 内に傾いた窓では、そのぶん室内側へ出す（内張りに埋まらないように）
      const rg = [[1.045, 0.031], [1.035, 0.040], [0.995, 0.040], [0.975, 0.012]].map(([f, off]) => pts.map((p) => at(p, f, off))); skin(B, RUB, rg, { d: [-s, 0, 0] }, true); }
    // 前後の窓: 内張りと車体の間のすき間をふさぎ（上は天井まで、下は計器盤の奥まで）、ガラスの縁に黒い帯を付ける
    for (const [a, b] of [[fa + mF, fb - mF], [ra + mR, rb - mR]]) { if (a !== a || (b < 0 && (T.noRear || ra === null))) continue; for (const s of [1, -1]) { const G = []; for (let i = 0; i <= 12; i++) { const z = lerp(a, b, i / 12), h = P.ghH(z), q = h[nF + 1], e = h[nF + 2], u = 0.022 / Math.max(0.05, q[0] - e[0]), dy = (P.yR(z + 0.03) - P.yR(z - 0.03)) / 0.06, l = Math.hypot(1, dy), ny = -1 / l, nz = dy / l, o = (d, x) => [s * (q[0] - x), q[1] + ny * d, z + zo + nz * d]; G.push([o(0.024, -0.045), o(0.031, -0.004), o(0.032, 0.004), o(0.018, 0.002), o(0.004, 0.004), [s * lerp(q[0], e[0], u), lerp(q[1], e[1], u) + ny * 0.005, z + zo + nz * 0.005]]); } skin(B, RUB, G, { d: [-s, -0.6, 0] }); }
      for (const [z, d, dy] of [[a, 1, b > 0 ? 1 : 0], [b, -1, 0]]) { const G = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => { const h = P.ghH(z), dq = 0.040 / Math.hypot(1, (P.yR(b) - P.yR(a)) / (b - a)), h2 = P.ghH(z + d * dq), x = u * h[nF + 1][0], at = (H) => { const k = Math.abs(u) > 0.6 ? 1 : 2; const p = H[nF + k], q = H[nF + k + 1] || p; return lerp(q[1], p[1], clamp((Math.abs(x) - (q[0] || 0)) / Math.max(0.01, p[0] - (q[0] || 0)), 0, 1)); }; const low = b > 0 ? d < 0 : d > 0, y0 = at(h); return [low ? [x * 1.02, y0 - 0.150, z + zo - d * 0.012] : [x, y0 - 0.008, z + zo - d * 0.050], [x, y0 - (low ? 0.034 : 0.018), z + zo - d * 0.004], [x, at(h) - 0.004, z + zo], [x, at(h2) - 0.005, z + zo + d * dq]]; }); skin(B, RUB, G, { d: [0, -1, d * 0.5] }); if (b > 0 && d < 0) { const h = P.ghH(z), xa = h[nF + 1][0] - 0.03, xb = h[0][0] - 0.02, yt = (x) => { for (let k = 0; k < nF + 1; k++) if (x <= h[k][0] && x >= h[k + 1][0]) return lerp(h[k][1], h[k + 1][1], (h[k][0] - x) / Math.max(1e-4, h[k][0] - h[k + 1][0])); return h[nF + 1][1]; }; for (const s of [1, -1]) skin(B, RUB, Array.from({ length: 6 }, (_, i) => { const x = lerp(xa, xb, i / 5), t = yt(x) - 0.008; return [[s * x, t - 0.15, z + zo], [s * x, t, z + zo]]; }), { d: [0, 0, -1] }); } }   /* 柱の根元と計器盤の間のすき間をふさぐ板 */  }
    // 床と、前の足もとの斜めの板 
    const zs = []; const zF = X.z0 - (T.fire || 0.10), zB = X.z1 + 0.03; for (let z = zB; z < zF - 0.02; z += 0.11) zs.push(z); zs.push(zF); const xs = [-1, -0.86, -0.62, -0.4, -0.22, -0.13, -0.10, 0, 0.10, 0.13, 0.22, 0.4, 0.62, 0.86, 1], tn = T.tunnel || 0, flr = T.floorAt || (() => 0);
    const floor = zs.map((z) => { const w = X.inX(z, fl) - 0.012, up = z > zF - 0.40 ? Math.pow((z - (zF - 0.40)) / 0.40, 1.6) * 0.26 : 0; return xs.map((x) => { const ax = Math.abs(x), px = ax < 0.2 ? x : x * w; return [px, fl + flr(z) + up + (ax < 0.12 ? tn : 0) + (ax > 0.95 ? 0.02 : 0), z]; }); });
    skin(B, K(pal.carpet, 5), floor, { d: [0, 1, 0] });
    { const t = X.beltY(zF) - 0.10; B.box(K(pal.carpet, 5), 1.36, t - fl, 0.01, 0, (t + fl) / 2, zF + 0.01); }
    // ドアの内張り: 上（窓の下）・中・下（物入れ）の 3 段の色。前後のドアの合わせ目を入れる
    const sm = (T.seams || g.seams).map((z) => z + zo), ys = [0, 0.06, 0.16, 0.28, 0.40, 0.50, 0.58, 0.66, 0.74, 0.82, 0.90, 0.96, 1.0], dz = []; for (let z = zB; z < X.z0 - 0.03; z += 0.10) dz.push(z); dz.push(X.z0 - 0.03);
    for (const s of [1, -1]) { const G = dz.map((z) => ys.map((t) => { const y = lerp(fl + flr(z), X.beltY(z) - 0.004, t); let x = X.inX(z, y); x -= 0.012 * ss(0.50, 0.60, t) * (1 - ss(0.86, 0.98, t)); return [s * x, y, z]; }));
      const pal0 = pal, cls = (i, j) => { const t = ys[j], z = (dz[i] + dz[i + 1]) / 2, pal = pal0.back && z < sm[1] ? Object.assign({}, pal0, pal0.back) : pal0, door = z < sm[0] && z > sm[sm.length - 1]; if (t < 0.05) return K(pal.sill || pal.doorLo, 11); if (!door) return t > 0.8 ? K(pal.doorUp, 0) : K(pal.side || pal.doorLo, z < sm[sm.length - 1] ? 6 : 0); return t < 0.49 ? K(pal.doorLo, 0) : t < 0.73 ? K(pal.doorMid, pal.doorMidK || 1) : K(pal.doorUp, 0); };
      skin(B, cls, G, { d: [-s, 0, 0] });
      // 窓の下の縁の帽子（窓ガラスとの境）
      const lip = dz.map((z) => { const yb = X.beltY(z), xi = X.inX(z, yb - 0.004); return [[s * xi, yb - 0.006, z], [s * (xi + 0.006), yb + 0.002, z], [s * (xi + 0.030), yb + 0.006, z]]; }); skin(B, K(pal.doorUp, 0), lip, { d: [-s * 0.4, 1, 0] });
      for (const z of sm) { const pts = [0.05, 0.3, 0.55, 0.75, 1].map((t) => { const y = lerp(fl + flr(z), X.beltY(z), t); return [s * (X.inX(z, y) - 0.012), y, z]; }); B.tube(RUB, pts, 0.007, 0, 6); }
    }
    // 後ろの壁（荷室の扉・トランクの仕切り・トラックの後ろの壁）
    { const z = X.z1 + 0.05, yb = X.beltY(z) + 0.01, w = X.beltX(z), k = K(T.rearPanel || pal.doorLo, 0); const G = [0, 0.25, 0.5, 0.75, 1].map((t) => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((u) => { const y = lerp(fl, yb, t); return [u * X.inX(z, y), y, z - 0.02 * (1 - u * u)]; })); skin(B, k, G, { d: [0, 0, 1] }); }
    // 天井の前後の縁
    if (!T.noHeader) { const w = X.sideAt(X.zr1 + 0.01, 1)[0] * 0.96, k = K(pal.head, 6), row = (z, dn) => Array.from({ length: 13 }, (_, i) => { const x = lerp(-w, w, i / 12); return [x, X.ceil(x, z) - dn, z]; });   // 天井の前の端から前の窓の上の縁まで（天井の丸みに沿わせる）
      skin(B, k, [row(X.zr1 - 0.045, 0.002), row(X.zr1 - 0.020, 0.012), row(fa + zo - 0.004 / hF, 0.012), row(fa + zo + 0.006 / hF, 0.010)], { d: [0, -1, -0.6] }); }
  }
  /* ---- 天井まわりの部品: 日よけ・ルームミラー・室内灯・握り ---- */
  function overhead(B, X, o) {
    const { T, pal } = X, dx = T.H[0], zv = X.zr1 - 0.005, yv = 0, ht = (x, z, w, d) => Math.min(X.ceil(x - w, z - d), X.ceil(x + w, z - d), X.ceil(x - w, z + d), X.ceil(x + w, z + d), X.ceil(x, z));
    for (const s of [-1, 1]) { const vx = Math.abs(dx) - 0.02, vw = (T.visW || 0.40) / 2, yf = ht(vx, zv - 0.01, vw, 0), yb = ht(vx, zv - 0.16, vw, 0), M = mtx(s * vx, (yf + yb) / 2 - 0.030, zv - 0.085, Math.atan2(yb - yf, 0.15), 0, 0); B.add(sub((q) => { q.rb(K(shade(pal.head, 0.93), 6), T.visW || 0.40, 0.016, 0.155, 0.007, 0, 0, 0); q.cyl(K(shade(pal.head, 0.7), 11), 0.006, (T.visW || 0.40) * 1.02, 0, 0.006, 0.070, 0, 0, Math.PI / 2, 10); if (s < 0) q.box(K(0xe9e2c4, 11), 0.045, 0.0012, 0.030, 0.10, -0.0088, 0.02); }), M); }
    // 握り（助手席・後ろ）。運転席の上には付けない車が多い
    for (const [s, z] of T.grabs || [[1, -0.02], [1, -0.85], [-1, -0.85]]) { const zz = Math.min(z + X.zo, X.zr1 - 0.13), k = K(pal.grab || shade(pal.head, 0.88), 11), p = (d, i, dn) => { const q = X.sideAt(zz + d, 1); return [s * (q[0] * 0.985 - i), q[1] - dn, zz + d]; }; B.tube(k, [p(-0.090, 0.034, 0.020), p(-0.075, 0.070, 0.050), p(0.075, 0.070, 0.050), p(0.090, 0.034, 0.020)], 0.0085, 0.025, 8); }
    // 前の室内灯（スイッチつき）と後ろの室内灯
    { const z = X.zr1 - 0.17, y = ht(0, z, 0.085, 0.057) - 0.006; B.rb(K(shade(pal.head, 0.9), 11), 0.17, 0.020, 0.115, 0.008, 0, y, z); for (const s of [-1, 1]) B.rb(K(0xf4f0e2, 11), 0.045, 0.006, 0.050, 0.004, s * 0.050, y - 0.010, z + 0.015); btns2(B, 0, y - 0.0105, z - 0.034); if (X.z0 - X.z1 > 2 && T.rows > 1) { const zr = (T.R || [])[2] !== undefined ? T.R[2] + 0.42 : -0.55, yr = ht(0, zr, 0.07, 0.042) - 0.003; B.rb(K(shade(pal.head, 0.9), 11), 0.14, 0.014, 0.085, 0.006, 0, yr - 0.002, zr); B.rb(K(0xf6f3e6, 11), 0.105, 0.006, 0.055, 0.004, 0, yr - 0.010, zr); } }
    // 運転の記録をとる小型カメラ（前の窓の上、ミラーの助手席側）
    if (!T.noCam) { const p = glassPt(X, 0.11, 0.86); p[1] = X.ceil(0.15, p[2] + 0.02) - 0.020; B.add(sub((q) => { q.rb(K(0x17181a, 11), 0.030, 0.030, 0.014, 0.004, 0, 0.020, 0.010); q.rb(K(0x17181a, 11), 0.075, 0.042, 0.030, 0.007, 0, -0.012, -0.010); q.cyl(BLK, 0.012, 0.012, 0, -0.012, 0.010, Math.PI / 2, 0, 0, 16); }), mtx(p[0], p[1], p[2])); }
  }
  const btns2 = (B, x, y, z) => { for (const s of [-1, 0, 1]) B.rb(K(0x2a2c2e, 11), 0.024, 0.005, 0.014, 0.002, x + s * 0.032, y, z); };
  // 前の窓の内側の面の点（u: x、v: 0 下 〜 1 上）
  function glassPt(X, x, v) { const z = lerp(X.z0 - 0.02, X.zr1 + 0.02, v), y = X.P.yR(z - X.zo) - 0.022; return [x, y, z]; }
  const glassTilt = (X) => { const a = glassPt(X, 0, 0.3), b = glassPt(X, 0, 0.8); return Math.atan2(a[2] - b[2], b[1] - a[1]) / D2R; };
  // 前と後ろの扉の間の柱に付ける、乗り降りの握り
  function pilGrip(B, X, s, k, t0, t1, r) { const p = (t, d) => { const z = X.pz(t), q = X.sideAt(z, t); return [s * (q[0] - d), q[1], z]; }; B.tube(k, [p(t0, 0.038), p(t0 + 0.05, 0.074), p(t1 - 0.05, 0.074), p(t1, 0.038)], r || 0.012, 0.03, 9); }
  // ルームミラー（別の部品: 運転する視点では画面のミラーを使うので隠せるように）
  function mirror(X) { const p = glassPt(X, 0, 0.90); p[1] -= 0.012; const e = X.T.eye, y = p[1] - 0.075, z = p[2] - 0.075, yaw = Math.atan2(e[0], e[2] - 0.9 - z) * 0.5, B = Bld();
    B.tube(K(0x18191b, 11), [[0, p[1], p[2] - 0.004], [0, p[1] - 0.03, z + 0.03], [0, y, z + 0.012]], 0.007, 0.02, 8);
    B.add(sub((q) => { q.rb(K(0x18191b, 11), 0.235, 0.062, 0.028, 0.012, 0, 0, 0); }), mtx(0, y, z, 0, -yaw * 0.35, 0)); return { B, y, z, yaw: -yaw * 0.35 }; }
  /* ---- ドアの部品: ひじ掛け・窓のスイッチ・取っ手・物入れ・スピーカー ---- */
  function doorTrim(B, X, s, za, zb, o) {
    // za: 後ろの端、zb: 前の端
    const { pal, fl } = X, L = zb - za, zc = (za + zb) / 2, ya = o.y, xAt = (z, y) => X.inX(z, y) - 0.010, x0 = xAt(zc, ya), k = K(pal.arm || pal.doorMid, pal.armK === undefined ? 2 : pal.armK);
    const slope = (xAt(zb - 0.15, ya) - xAt(za + 0.15, ya)) / (L - 0.3), yaw = Math.atan(slope), M = mtx(s * x0, ya, zc, 0, s * yaw, 0), q = Bld(), al = Math.min(L * 0.62, 0.52), az = o.arm === undefined ? -L * 0.10 : o.arm;
    pad(q, k, { w: 0.080, l: al, t: 0.060, r: 0.020, nu: 2, nv: 3 }, mtx(-s * 0.030, 0.008, az));
    q.rb(K(pal.doorLo, 0), 0.050, 0.075, al * 0.94, 0.016, -s * 0.012, -0.055, az);
    // 窓のスイッチの板
    const sz = az + al / 2 - 0.095; q.rb(o.gloss ? BLK : K(0x1d1f22, 11), 0.062, 0.008, 0.170, 0.003, -s * 0.032, 0.010, sz); const n = o.main ? 4 : 1; for (let i = 0; i < n; i++) q.rb(K(0x2d3033, 11), 0.017, 0.012, 0.028, 0.004, -s * (0.022 + (i % 2) * 0.024), 0.017, sz - 0.028 + Math.floor(i / 2) * 0.042, 0.12); if (o.main) { q.cyl(K(0x2d3033, 11), 0.010, 0.012, -s * 0.034, 0.018, sz + 0.066, 0, 0, 0, 14); for (const e of [0, 1]) q.box(K(0xcfe0d6, 8), 0.007, 0.001, 0.002, -s * (0.022 + e * 0.024), 0.0235, sz - 0.028); }
    // 取っ手（ドアを開けるレバー）とロック
    { const hz = Math.min(L / 2 - 0.12, az + al / 2 + 0.03), hy = 0.115; q.rb(DRK, 0.010, 0.052, 0.125, 0.004, -s * 0.004, hy, hz); q.rb(o.hk || CHR, 0.012, 0.020, 0.090, 0.005, -s * 0.013, hy, hz - 0.006); ringZ(q, K(pal.doorLo, 11), 0.125, 0.052, 0.012, 0.005, -s * 0.012, hy, hz, s); }
    // 引き手（ひじ掛けの上の手がかり）
    if (o.grip) { const gk = o.grip; q.tube(gk, [[s * 0.004, 0.035, az - al * 0.02], [-s * 0.040, 0.060, az + al * 0.02], [-s * 0.040, 0.125, az + al * 0.30], [s * 0.010, 0.140, az + al * 0.36]], 0.012, 0.03, 9); }
    // 物入れ（びん立てつき）
    { const pl = L * 0.72, py = fl + 0.16 - ya, pz = L * 0.04; pad(q, K(pal.pocket || pal.doorLo, 0), { w: 0.055, l: pl, t: 0.150, r: 0.014, nu: 2, nv: 3 }, mtx(-s * 0.026, py + 0.03, pz)); q.box(DRK, 0.030, 0.003, pl * 0.94, -s * 0.028, py + 0.0310, pz); }
    // スピーカー
    if (o.spk !== 0) { const sy = fl + 0.20 - ya, zz = L / 2 - 0.16; q.cyl(K(0x1b1c1e, 10), 0.072, 0.010, -s * 0.010, sy, zz, 0, 0, Math.PI / 2, 28); }
    // 飾りの帯
    if (o.acc) q.rb(o.acc, 0.008, o.accH || 0.020, L * 0.80, 0.003, -s * 0.003, o.accY || 0.150, 0.01);
    B.add(q, M);
  }
  function ringZ(q, key, l, h, rc, b, x, y, z, s) { const r = Bld(); ringXY(r, key, l, h, rc, b, 0.006, 0.012); q.add(r, mtx(x, y, z, 0, -s * Math.PI / 2, 0)); }
