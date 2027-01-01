/* v338: 自家用車・タクシー・トラックの車内（CarKit）。運転する時・タクシーに乗る時・外から窓ごしに見る時で、同じ 1 つの形と位置を使う。
   座標は車体と同じ: +x = 左（助手席側）、+z = 前、y = 地面から。長さは m。右ハンドルなので運転席は x < 0。
   車種ごとの室内の広さ・前後の席の間隔・部品の置き方は、各社が公表している室内寸法と室内の案内（どの部品がどこにあるか）を読んで決めた。
   形・色・模様はすべてここで描き起こした物で、実在の車の写真・ロゴ・車名・3D モデルは使っていない。
   描く量を減らすため、動かない部品は 1 台で 1 つの形・1 つの材質にまとめる（色と質感の種類は頂点に持たせ、窓からの光は組み立ての時に点ごとに計算しておく） */
const CarKit = (() => {
  const { Bld, mtx, txt, rrect } = BusKit.tools, D2R = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* 材質の名前 = 色/質感。質感: 0 樹脂（しぼ） 1 布 2 革 3 金属 4 つやのある黒・画面 5 カーペット 6 天井の布 7 ゴム 8 夜に光る印 9 木目 10 細かい穴（スピーカー） 11 なめらかな樹脂 */
  const K = (hex, kind) => hex.toString(16).padStart(6, "0") + "/" + (kind || 0);
  const shade = (hex, f) => { const q = (s) => clamp(Math.round(((hex >> s) & 255) * f), 0, 255); return q(16) << 16 | q(8) << 8 | q(0); };
  const BLK = K(0x121315, 4), RUB = K(0x141516, 7), CHR = K(0xc9ccd0, 3), DRK = K(0x0b0c0d, 0);

  /* ================= 形を作る道具 ================= */
  // 点の格子 → なめらかな面。out: 法線の向き（{p:[x,y,z]} = その点から外へ、{d:[x,y,z]} = その向き）
  function skin(B, key, G, out, cv) {
    const n = G.length, m = G[0].length, q = cv ? m : m - 1, N = G.map((r) => r.map(() => [0, 0, 0])); let sg = 0;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < q; j++) { const j1 = (j + 1) % m, a = G[i][j], b = G[i][j1], c = G[i + 1][j1], d = G[i + 1][j], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [N[i][j], N[i][j1], N[i + 1][j1], N[i + 1][j]]) { k[0] += nx; k[1] += ny; k[2] += nz; }
      if (out.d) sg += nx * out.d[0] + ny * out.d[1] + nz * out.d[2]; else sg += nx * (a[0] - out.p[0]) + ny * (a[1] - out.p[1]) + nz * (a[2] - out.p[2]); }
    sg = sg < 0 ? -1 : 1; for (const r of N) for (const v of r) { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] *= sg / l; v[1] *= sg / l; v[2] *= sg / l; }
    const T = new Map(), push = (k, i, j) => { const o = T.get(k), p = G[i][j], v = N[i][j]; o.P.push(p[0], p[1], p[2]); o.N.push(v[0], v[1], v[2]); o.U.push(0, 0); };
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < q; j++) { const k = typeof key === "function" ? key(i, j) : key; if (!k) continue; if (!T.has(k)) T.set(k, { P: [], N: [], U: [] }); const j1 = (j + 1) % m, Q = [[i, j], [i, j1], [i + 1, j1], [i + 1, j]];
      for (const t of sg > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const e of t) push(k, Q[e][0], Q[e][1]); }
    for (const [k, g] of T) B.put(k, g); return B;
  }
  /* ふくらみのある当て物（座面・背もたれ・ひじ掛け）。xz の広がり w × l、上が +y、厚み t、角の丸み r。h(x, z): 上の面の高さの足し、warp(p): 形のゆがみ、key(x, z): 場所ごとの材質 */
  const TH = [90, 62, 32, 0];
  function pad(B, key, o, M) {
    const { w, l, t, r } = o, nu = o.nu || 8, nv = o.nv || 6, col = [], row = [], mk = (L, S, n) => { const I = S / 2 - r; L.push([-1, 90, 1]); for (const a of TH) L.push([-I, -a, 0]); for (let i = 1; i < n; i++) L.push([-I + 2 * I * i / n, 0, 0]); for (const a of TH.slice().reverse()) L.push([I, a, 0]); L.push([1, 90, 1]); for (const q of [L[0], L[L.length - 1]]) { const s = q[0]; q[0] = s * I; q[1] = s * 90; } };
    mk(col, w, nu); mk(row, l, nv); const sB = B, G = [];
    for (const [zi, az, sz] of row) { const rr = []; for (const [xi, ax, sx] of col) { const su = Math.sin(ax * D2R), sv = Math.sin(az * D2R), cu = Math.cos(ax * D2R), cv = Math.cos(az * D2R), k = 1 - 0.29 * su * su * sv * sv; let x = xi + r * su * k, z = zi + r * sv * k, y = -r + r * cu * cv; if (sx || sz) y = -t; else if (o.h) y += o.h(x / (w / 2), z / (l / 2)) * Math.max(cu * cv, 0.0); let p = [x, y, z]; if (o.warp) p = o.warp(p); rr.push(p); } G.push(rr); }
    const s = Bld(), kf = typeof key === "function" ? (i, j) => { const a = col[j], b = col[j + 1], c = row[i], d = row[i + 1]; return key(((a[0] + r * Math.sin(a[1] * D2R)) + (b[0] + r * Math.sin(b[1] * D2R))) / w, ((c[0] + r * Math.sin(c[1] * D2R)) + (d[0] + r * Math.sin(d[1] * D2R))) / l); } : key;
    skin(s, kf, G, { p: [0, -t * 0.6, 0] }); if (o.bottom) s.box(o.bottom, w - r * 0.6, 0.004, l - r * 0.6, 0, -t, 0); sB.add(s, M); return B;
  }
  // 計器盤の部品を置く向き: 原点 (x, y, z)、+z がこちら（運転者）、+x が運転者から見て右、tilt: 上向きの傾き（度）、yaw: 右向き（度）
  const panel = (x, y, z, tilt, yaw) => mtx(x, y, z, -(tilt || 0) * D2R, Math.PI + (yaw || 0) * D2R, 0);
  const sub = (f) => { const s = Bld(); f(s); return s; };
  const RAD = (d) => d * D2R;
  // 楕円や角丸の輪（枠）: 中の (w, h) の外側に幅 b
  function ringXY(B, key, w, h, rc, b, z, t) { const N = 5, pt = (W, H, R) => { const o = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= N; i++) { const a = (a0 + i / N) * Math.PI / 2; o.push([sx * (W / 2 - R) + R * Math.cos(a), sy * (H / 2 - R) + R * Math.sin(a)]); } return o; }, a = pt(w, h, rc), c = pt(w + b * 2, h + b * 2, rc + b), G = [[a, z - t], [a, z - b * 0.3], [a.map((p, i) => [(p[0] + c[i][0]) / 2, (p[1] + c[i][1]) / 2]), z], [c, z - b * 0.3], [c, z - t]].map(([L, zz]) => L.map((p) => [p[0], p[1], zz])); return skin(B, key, G, { d: [0, 0, 1] }, true); }
  const EXTRA = {};
  /* ---- 空調の吹き出し口 ---- */
  function vent(B, M, w, h, o) {
    o = o || {}; const fr = o.fr || CHR, s = Bld();
    if (o.round) { const R = w / 2; s.cyl(DRK, R, 0.03, 0, 0, -0.016, Math.PI / 2, 0, 0, 24); ringXY(s, fr, w, w, R - 1e-3, 0.008, 0.006, 0.02); for (let i = -1; i <= 1; i++) s.rb(K(0x25272a, 11), w * (i ? 0.78 : 0.94), 0.007, 0.012, 0.003, 0, i * w * 0.24, -0.002, 0.25); s.cyl(o.knob || CHR, 0.008, 0.008, 0, 0, 0.004, Math.PI / 2, 0, 0, 12); }
    else { s.box(DRK, w, h, 0.02, 0, 0, -0.022); ringXY(s, fr, w, h, Math.min(o.rc || 0.008, h / 2 - 0.002), 0.005, 0.005, 0.03); const n = Math.max(2, Math.round(h / 0.017)); for (let i = 0; i < n; i++) s.rb(K(0x232528, 11), w - 0.002, 0.0045, 0.016, 0.002, 0, (i + 0.5 - n / 2) * h / n, -0.006, 0.35); for (const x of [-0.25, 0.25]) s.box(K(0x1a1c1e, 11), 0.002, h, 0.008, x * w, 0, -0.013); s.rb(o.knob || K(0x34373a, 11), 0.013, 0.020, 0.012, 0.004, 0, 0, 0.002); }
    B.add(s, M);
  }
  // 丸いつまみ・押しボタンの並び（印は夜に光る）
  function knob(s, x, y, r, key, lit) { s.cyl(key, r, 0.020, x, y, 0.010, Math.PI / 2, 0, 0, 22, r * 0.93); s.cyl(K(0x1a1c1f, 11), r * 0.80, 0.003, x, y, 0.0212, Math.PI / 2, 0, 0, 20); s.box(lit || K(0xe8e8e2, 8), 0.0025, r * 0.36, 0.0016, x, y + r * 0.52, 0.0228); }
  function btns(s, x0, y, n, w, h, gap, key, ic) { for (let i = 0; i < n; i++) { const x = x0 + (i - (n - 1) / 2) * (w + gap); s.rb(key, w, h, 0.010, 0.003, x, y, 0.004); s.box(ic || K(0xdfe2e0, 8), w * 0.36, 0.0022, 0.0012, x, y + h * 0.10, 0.0092); s.box(ic || K(0xdfe2e0, 8), w * 0.20, 0.0018, 0.0012, x, y - h * 0.14, 0.0092); } }
  const slider = (s, x, y, w, key) => { s.box(DRK, w, 0.006, 0.002, x, y, 0.001); s.rb(key, 0.014, 0.018, 0.014, 0.003, x + w * 0.2, y, 0.006); };
  // ふた・引き出しの合わせ目（細い暗い線）
  const seam = (s, w, h, x, y, z) => { for (const [a, b, c, d] of [[w, 0.0022, 0, h / 2], [w, 0.0022, 0, -h / 2], [0.0022, h, w / 2, 0], [0.0022, h, -w / 2, 0]]) s.box(DRK, a, b, 0.0015, x + c, y + d, z || 0.0008); };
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
  /* ================= 座席 =================
     原点 = 腰の点（座った時のおしりの上の面の高さ）、+z が前。c: { main 中央の生地, side 脇の材質, stitch 縫い目, shell 背の後ろ, head } */
  function seat(B, x, y, z, o) {
    const c = o.c, w = o.w || 0.50, len = o.len || 0.50, bh = o.bh || 0.60, bol = o.bol === undefined ? 0.030 : o.bol, rec = (o.rec === undefined ? 20 : o.rec) * 0.8 * D2R, s = Bld(), fl = o.fl, ins = 0.60, n = o.div || 1;
    const ridge = (u) => n > 1 ? -0.012 * Math.max(...Array.from({ length: n - 1 }, (_, i) => Math.exp(-Math.pow((u - (-1 + 2 * (i + 1) / n)) * w / 2 / 0.018, 2)))) : 0;
    const bu = (u) => { if (n > 1) return 0; const a = Math.abs(u); return bol * ss(0.52, 0.80, a) * (1 - 0.55 * ss(0.84, 1, a)); };
    const pick = (u) => n > 1 ? c.main : Math.abs(u) < ins ? c.main : c.side;
    // 座面（前が 8 度ほど上がる）
    pad(s, (u, v) => pick(u), { w, l: len, t: o.ct || 0.15, r: 0.042, nu: n > 1 ? 8 * n : 10, nv: 8, h: (u, v) => bu(u) + ridge(u) - 0.016 * Math.exp(-Math.pow((v + 0.35) / 0.45, 2)) * (1 - u * u) + (o.quilt ? 0.004 * Math.cos(v * Math.PI * 4.5) * (Math.abs(u) < ins ? 1 : 0) : 0), warp: (p) => [p[0] * (1 - 0.05 * ss(0, len / 2, p[2])), p[1], p[2]] }, mtx(0, 0.012, len / 2 - 0.125, -8 * D2R));
    // 背もたれ
    const T = mtx(0, -0.035, -0.107, -(Math.PI / 2) - rec), bt = o.bt || 0.105, top = o.taper === undefined ? 0.84 : o.taper;
    // 背もたれの向き: 当て物の +y が前、z が下向き
    const TB = mtx(0, 0, 0).multiply(mtx(0, -0.020, -0.122, -rec, 0, 0)).multiply(mtx(0, bh / 2, 0, Math.PI / 2, 0, 0));
    const wb = (p) => { const f = clamp(0.5 - p[2] / bh, 0, 1); return [p[0] * lerp(1, top, ss(0.45, 1, f)), p[1], p[2]]; };
    pad(s, (u, v) => pick(u), { w: w * 0.97, l: bh, t: bt - (o.back === 0 ? 0 : 0.020), r: 0.036, nu: n > 1 ? 8 * n : 10, nv: 9, h: (u, v) => { const f = 0.5 - v / 2; return bu(u) * lerp(1.15, 0.35, ss(0.45, 0.95, f)) + ridge(u) + 0.012 * Math.exp(-Math.pow((f - 0.28) / 0.16, 2)) * (1 - u * u) + (o.quilt ? 0.004 * Math.cos(v * Math.PI * 5) * (Math.abs(u) < ins ? 1 : 0) : 0); }, warp: wb }, TB);
    // 背の後ろの板と物入れ
    if (o.back !== 0) { pad(s, c.shell, { w: w * 0.952, l: bh * 0.986, t: 0.022, r: 0.020, nu: 3, nv: 5, warp: (p) => { const q = wb([p[0], p[1], -p[2]]); return [q[0], q[1], p[2]]; } }, TB.clone().multiply(mtx(0, -bt + 0.012, 0, Math.PI, 0, 0)).multiply(mtx(0, 0, 0, 0, 0, 0)));
      if (o.pocket !== 0) { const pM = TB.clone().multiply(mtx(0, -bt - 0.0, bh * 0.16, 0, 0, 0)); s.add(sub((q) => { q.rb(shadeK(c.shell, 0.8), w * 0.70, 0.010, bh * 0.42, 0.004, 0, -0.022, 0); q.rb(RUB, w * 0.70, 0.016, 0.012, 0.004, 0, -0.026, -bh * 0.21); }), pM); } }
    // 縫い目（中央と脇の境）
    if (c.stitch && n === 1) for (const u of [-1, 1]) { const px = u * ins * w / 2, hS = (v) => bu(ins) + 0.0135; const P1 = []; for (let i = 0; i <= 8; i++) { const v = -0.80 + 1.62 * i / 8, zz = v * len / 2; P1.push([px * (1 - 0.05 * ss(0, len / 2, zz)), 0.0050 + bu(ins) - 0.016 * Math.exp(-Math.pow((v + 0.35) / 0.45, 2)) * (1 - ins * ins), zz]); } const a = Bld(); a.tube(c.stitch, P1, 0.0022, 0, 4); s.add(a, mtx(0, 0.012, len / 2 - 0.125, -8 * D2R)); const P2 = []; for (let i = 0; i <= 8; i++) { const v = -0.86 + 1.70 * i / 8, f = 0.5 - v / 2, q = wb([px * 0.97, 0, v * bh / 2]); P2.push([q[0], 0.0050 + bu(ins) * lerp(1.15, 0.35, ss(0.45, 0.95, f)) + 0.012 * Math.exp(-Math.pow((f - 0.28) / 0.16, 2)) * (1 - ins * ins), q[2]]); } const b = Bld(); b.tube(c.stitch, P2, 0.0022, 0, 4); s.add(b, TB); }
    // 頭あて
    const hw = o.hw || 0.25, hh = o.hh || 0.165, HM = (dx) => mtx(dx, -0.020, -0.122, -rec, 0, 0).multiply(mtx(0, bh + 0.035 + hh / 2 + (o.hUp || 0), 0.010, 0.06, 0, 0));
    for (const dx of o.heads || [0]) { const q = Bld(); if (o.hk !== "one") for (const e of [-1, 1]) q.cyl(CHR, 0.0055, 0.10, e * hw * 0.22, -hh / 2 - 0.02, -0.012, 0, 0, 0, 8); pad(q, c.head || c.side, { w: hw, l: hh, t: 0.058, r: 0.038, nu: 4, nv: 3, h: (u) => -0.006 * (1 - u * u) }, mtx(0, 0, 0.045, Math.PI / 2)); pad(q, c.head || c.side, { w: hw, l: hh, t: 0.058, r: 0.038, nu: 4, nv: 3 }, mtx(0, 0, -0.050, -Math.PI / 2)); s.add(q, HM(dx)); }
    // 脇の樹脂・レール・シートベルトの差し込み
    if (o.base !== 0) { const hgt = y - fl; for (const e of [-1, 1]) { s.rb(K(0x1c1e20, 11), 0.022, 0.075, len * 0.86, 0.010, e * (w / 2 - 0.004), -0.105, len / 2 - 0.13); s.box(K(0x2a2c2f, 3), 0.030, 0.028, len * 0.92, e * w * 0.36, -hgt + 0.018, len / 2 - 0.10); s.box(K(0x17181a, 11), 0.035, Math.max(0.02, hgt - 0.19), len * 0.62, e * w * 0.34, -hgt + 0.02 + (hgt - 0.17) / 2, len / 2 - 0.12); }
      if (o.lever) s.tube(K(0x1c1e20, 11), [[o.lever * (w / 2 + 0.012), -0.085, 0.02], [o.lever * (w / 2 + 0.018), -0.080, 0.13]], 0.010, 0, 8, true); }
    if (o.buckle) for (const e of o.buckle) s.add(sub((q) => { q.box(K(0x151618, 11), 0.012, 0.13, 0.020, 0, -0.045, 0); q.rb(K(0x1a1b1d, 11), 0.026, 0.060, 0.042, 0.006, 0, 0.045, 0); q.box(K(0xb3261e, 11), 0.018, 0.006, 0.026, 0, 0.0755, 0); }), mtx(e, -0.01, -0.06, -0.12));
    if (o.arm) { const e = o.arm; pad(s, c.armK || c.side, { w: 0.062, l: 0.30, t: 0.050, r: 0.018, nu: 2, nv: 3 }, mtx(e * (w / 2 + 0.036), 0.215, 0.030, -0.05)); }
    B.add(s, mtx(x, y, z, 0, o.yaw || 0, 0));
  }
  const shadeK = (k, f) => { const [h, t] = k.split("/"); return shade(parseInt(h, 16), f).toString(16).padStart(6, "0") + "/" + t; };
  // 使っていない時のシートベルト: B ピラーの上の受けから下の巻き取りまで
  function belt(B, X, s, z, zb, hx) { const q1 = X.sideAt(z, 0.80), q0 = X.beltY(z), x1 = s * (q1[0] - 0.045), y1 = q1[1], P = [[x1, y1, z], [s * (X.inX(z, q0) - 0.030), q0 - 0.02, z - 0.015], [s * (X.inX(z, X.fl + 0.25) - 0.030), X.fl + 0.20, z - 0.035]], k = K(X.T.beltC || 0x2a2c2f, 1);
    const G = P.map((p) => [[p[0], p[1], p[2] - 0.024], [p[0], p[1], p[2] + 0.024]]); skin(B, k, G, { d: [-s, 0, 0] }); B.add(sub((q) => { q.rb(K(0x1c1e20, 11), 0.022, 0.060, 0.070, 0.010, 0, 0, 0); }), mtx(x1 + s * 0.008, y1 + 0.005, z)); B.add(sub((q) => { q.rb(CHR, 0.006, 0.050, 0.044, 0.003, 0, 0, 0); q.rb(K(0x1a1b1d, 11), 0.012, 0.026, 0.050, 0.004, 0, -0.030, 0); }), mtx(P[1][0] - s * 0.008, q0 + 0.06, z - 0.01)); }

  /* ================= ハンドル・レバー・ペダル ================= */
  // 原点 = 中心、+z が運転者の側（panel の向き）、+x が運転者から見て右
  function wheel(o) {
    const B = Bld(), R = o.R, rim = K(o.rim || 0x1b1c1e, o.rimK === undefined ? 2 : o.rimK), r = o.r || 0.0155, sp = K(o.sp || 0x1d1f22, 11), n = 56, G = [];
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, flat = o.flat ? 1 - o.flat * Math.pow(Math.max(0, -Math.sin(a)), 6) : 1, cx = Math.cos(a) * R * (flat > 0.999 ? 1 : lerp(1, 1.0, flat)), cy = Math.sin(a) * R * flat, gr = 1 + 0.10 * (Math.exp(-Math.pow((((a / D2R) + 180) % 360 - 180 - 22) / 14, 2)) + Math.exp(-Math.pow((a / D2R - 158) / 14, 2))), rr = []; for (let k = 0; k < 10; k++) { const b = k / 10 * Math.PI * 2, d = Math.cos(b) * r * gr; rr.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.sin(b) * r * gr]); } G.push(rr); }
    { const tmp = Bld(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; } // 面の向きは輪の中心の円から外へ
      const N2 = []; const P = [], N = [], U = []; const nn = (i, k) => { const a = i / n * Math.PI * 2, b = k / 10 * Math.PI * 2; return [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; }; for (let i = 0; i < n; i++) for (let k = 0; k < 10; k++) { const k1 = (k + 1) % 10, Q = [[i, k], [i + 1, k], [i + 1, k1], [i, k1]]; for (const e of [0, 1, 2, 0, 2, 3]) { const [a, b] = Q[e]; P.push(...G[a][b]); N.push(...nn(a, b)); U.push(0, 0); } } B.put(rim, { P, N, U }); }
    if (o.wood) for (const a0 of [90, 270]) {}
    // 真ん中の当て物（エアバッグのふた）: 印は付けない
    const pw = o.pw || 0.150, ph = o.ph || 0.120; pad(B, K(o.pad || 0x202225, 0), { w: pw, l: ph, t: 0.050, r: 0.026, nu: 4, nv: 4, h: (u, v) => 0.012 * (1 - u * u) * (1 - v * v), warp: (p) => [p[0] * (1 - (o.pt || 0.18) * ss(-ph / 2, ph / 2, p[2])), p[1], p[2]] }, mtx(0, o.py || -0.004, -0.004, Math.PI / 2)); 
    const yPad=o.py||-.004;
    // Padded steering boss, embossed centre and twin seams following the actual rim.
    ringXY(B,K(0x18191a,11),pw*.82,ph*.78,.018,.0025,.022,.006);
    ringXY(B,K(0x92989b,3),.035,.017,.008,.003,.034,.004);
    B.rb(K(0x191b1e,11),.035,.017,.008,.003,0,0,.031);
    for(const side of [-1,1]){
      for(let j=0;j<3;j++)B.rb(K(0x101114,11),.013,.0016,.002,.0005,side*pw*.316,yPad+.006*j,.027);
      const line=[];
      for(let j=0;j<=48;j++){
        const angle=side*(.38+j*.046),l=R-r*.74;
        line.push([l*Math.sin(angle),l*Math.cos(angle),r*.68]);
      }
      B.tube(K(o.wood?0x775b3b:0x565456,11),line,.00088,0,5,true);
      for(const a of [.73,2.35]){
        const pts=[];
        for(let i=0;i<=14;i++){
          const b=i*.4488,l=R+(r+.0005)*Math.cos(b);
          pts.push([side*l*Math.sin(a),l*Math.cos(a),(r+.0005)*Math.sin(b)]);
        }
        B.tube(K(0x131415,11),pts,.001,0,5,true);
      }
    }
    // スポーク
    for (const [a, w0, w1] of o.spokes) { const ca = Math.cos(a * D2R), sa = Math.sin(a * D2R), r0 = Math.abs(ca) > 0.6 ? pw * 0.40 : ph * 0.36, r1 = R * (o.flat && sa < -0.8 ? 1 - o.flat : 1) - 0.004, G2 = []; for (let i = 0; i <= 5; i++) { const f = i / 5, d = lerp(r0, r1, f), w = lerp(w0, w1, Math.pow(f, 0.8)), z = lerp(-0.012, -0.002, f); G2.push([[-1, -0.012], [-1, 0], [-0.8, 0.006], [0, 0.008], [0.8, 0.006], [1, 0], [1, -0.012]].map(([u, zz]) => [ca * d - sa * u * w / 2, sa * d + ca * u * w / 2, z + zz])); } skin(B, sp, G2, { d: [0, 0, 1] });
      if (o.spTrim) { const e = Math.abs(ca) > 0.6 ? 1 : 0.7; B.add(sub((q) => { q.rb(o.spTrim, (r1 - r0) * 0.74 * e, 0.006, 0.006, 0.002, (r0 + r1) / 2 + 0.004, -w1 * 0.40, 0.002); }), mtx(0, 0, 0, 0, 0, a * D2R)); }
      // スイッチ
      if (o.sw && Math.abs(ca) > 0.6) B.add(sub((q) => { q.rb(o.swK || BLK, 0.050, 0.040, 0.010, 0.005, 0, 0, 0); for (const [x, y] of [[0, 0.010], [0, -0.010], [-0.015, 0], [0.015, 0]]) q.box(K(0xd9dcda, 8), 0.007, 0.002, 0.001, x, y, 0.0056); }), mtx(ca * (r0 + 0.030), sa * (r0 + 0.030), 0.005, 0, 0, 0)); }
    return B;
  }

  // ハンドルの軸の覆い・左右のレバー（右が方向指示器と前照灯、左がワイパー: 右ハンドルの日本車の並び）・鍵穴かボタン
  function column(o) { const B = Bld(); const G = []; for (const [z, w, h] of [[-0.036, 0.050, 0.046], [-0.05, 0.062, 0.058], [-0.19, 0.070, 0.066]]) { const r = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.7; r.push([Math.sign(c) * Math.pow(Math.abs(c), e) * w, -0.012 + Math.sign(s) * Math.pow(Math.abs(s), e) * h, z]); } G.push(r); } skin(B, K(o.col || 0x1f2124, 0), G, { p: [0, -0.012, -0.12] }, true); 
    for (const e of [-1, 1]) { B.tube(K(0x17181a, 11), [[e * 0.060, 0.012, -0.075], [e * 0.120, 0.020, -0.066], [e * 0.178, 0.030, -0.055]], 0.0072, 0.04, 9, true); B.cyl(K(0x222427, 11), 0.0105, 0.044, e * 0.165, 0.0275, -0.0575, 0, 0, Math.PI / 2 + e * 0.15, 12, 0.0095); B.box(K(0xe4e6e2, 8), 0.020, 0.0018, 0.001, e * 0.165, 0.030, -0.0470); }
    if (o.key) { B.cyl(K(0x35383c, 3), 0.015, 0.012, 0.058, -0.022, -0.075, 0.2, Math.PI / 2, 0, 18); B.add(sub((q) => { q.rb(K(0x17181a, 11), 0.010, 0.040, 0.026, 0.004, 0, -0.030, 0); q.box(CHR, 0.003, 0.020, 0.008, 0, -0.004, 0); q.tube(K(0xb58a3a, 11), [[0, -0.05, 0], [0.004, -0.085, 0.006], [0, -0.115, 0.012]], 0.004, 0.01, 6); }), mtx(0.082, -0.024, -0.070)); }
    return B; }
  const PEDAL = { gas: { x: 0.105, w: 0.050, h: 0.150 }, brk: { x: -0.010, w: 0.100, h: 0.062 } };   // 右がアクセル（運転者から見て右 = -x）
  /* ================= ダッシュボード ================= */
  // x0〜x1 に、断面 f(x) = [[z, y], ...] を並べた面。車内の幅からはみ出さない
  function strip(B, X, key, f, x0, x1, d) { const n = Math.max(2, Math.round((x1 - x0) / 0.05)), G = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); G.push(f(x).map(([z, y]) => { const m = X.inX(Math.min(z, X.z0 - 0.02), Math.min(y, X.beltY(Math.min(z, X.z0 - 0.02)))) + 0.010; return [clamp(x, -m, m), y, z]; })); } return skin(B, key, G, { d: d || [0, 0.5, -1] }); }
  // 計器のひさし: 前が低く、運転者の側が高い、丸みのある覆い
  function hood(B, key, o) { const { x, y, z0, z1, w, h } = o, p = o.p || 0.45, G = [], In = [], na = 18, nz = 6; const arc = (W, H, Y) => { const r = []; for (let i = 0; i <= na; i++) { const a = Math.PI * i / na, c = Math.cos(a), s = Math.sin(a); r.push([x + Math.sign(c) * Math.pow(Math.abs(c), p) * W / 2, Y + Math.pow(s, o.q || 0.6) * H]); } return r; };
    for (let i = 0; i <= nz; i++) { const f = i / nz, H = h * Math.pow(f, 0.55), z = lerp(z0, z1, f); G.push(arc(w * lerp(0.80, 1, Math.pow(f, 0.6)), H, y - 0.012).map((q) => [q[0], q[1], z])); }
    const lip = [[0, 0], [-0.006, -0.004], [-0.004, -0.013], [0.006, -0.017]]; for (const [dz, dr] of lip) G.push(arc(w + dr * 2, h + dr, y - 0.012).map((q) => [q[0], q[1], z1 + dz]));
    skin(B, key, G, { p: [x, y - 0.05, (z0 + z1) / 2] });
    for (const [f, dr] of [[0, 0.017], [1, 0.022]]) In.push(arc(w - dr * 2, h - dr, y - 0.012).map((q) => [q[0], q[1], lerp(z1 + 0.006, z1 + (o.deep || 0.10), f)])); skin(B, K(0x101113, 0), In, { d: [0, -1, -0.2] }); }
  // 計器の面を置く枠。後で動く絵をここに重ねる
  function meterBox(B, X, o) { const M = panel(o.x, o.y, o.z, o.tilt), s = Bld(); s.rb(K(0x0c0d0e, 11), o.w + 0.030, o.h + 0.024, 0.030, 0.010, 0, 0, -0.018); ringXY(s, K(0x17181a, 11), o.w, o.h, o.rc || 0.012, 0.010, 0.006, 0.014); // Meter binnacle: projecting upper visor with rolled edge and shaded side returns.
    const w=o.w*.5,h=o.h*.5;
    const profile=[[-w-.008,.003,.007],[-w-.005,h*.69,.024],[-w*.86,h+.006,.044],[-w*.45,h+.014,.047],[0,h+.015,.049],[w*.45,h+.014,.047],[w*.86,h+.006,.044],[w+.005,h*.69,.024],[w+.008,.003,.007]];
    s.tube(K(0x22252a,11),profile,.006,.01,8,true);
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),d=(a[2]+b[2])/2;
      s.rb(K(0x191b20,11),L+.004,.009,d+.012,.003,(a[0]+b[0])/2,(a[1]+b[1])/2,d/2-.005,0,0,Math.atan2(b[1]-a[1],b[0]-a[0]));
    }
    B.add(s, M); X.meter = Object.assign({ M: M.clone().multiply(mtx(0, 0, 0.0012)) }, o); }
  function screenBox(B, X, o) { const M = panel(o.x, o.y, o.z, o.tilt, o.yaw), s = Bld(); if (o.free) s.rb(o.fr || BLK, o.w + 0.030, o.h + 0.030, 0.018, 0.006, 0, 0, -0.0095); else { s.rb(BLK, o.w + 0.030, o.h + 0.028, 0.012, 0.005, 0, 0, -0.0065); ringXY(s, o.fr || K(0x1b1c1e, 11), o.w + 0.030, o.h + 0.028, 0.008, 0.006, 0.004, 0.02); }
    if (o.keys) btnsV(s, o.keys, o.w / 2 + 0.008, o.h); B.add(s, M); X.screen = Object.assign({ M: M.clone().multiply(mtx(0, 0, 0.0002)) }, o); }
  const btnsV = (s, n, x, h) => { for (const e of [-1, 1]) for (let i = 0; i < n; i++) s.box(K(0xcfd4d6, 8), 0.007, 0.002, 0.0008, e * x, (i - (n - 1) / 2) * h / n, 0.0002); };
  // エアコンの操作盤: dial = 丸いつまみ 3 つ、auto = 自動（表示とボタン）
  function climate(B, M, o) { const s = Bld(), w = o.w || 0.22, h = o.h || 0.065; s.rb(o.key || K(0x1d1f22, 11), w, h, 0.012, 0.006, 0, 0, -0.005);
    if (o.kind === "dial") for (const x of [-1, 0, 1]) { knob(s, x * w * 0.33, 0, h * 0.36, o.knob || K(0x2b2e31, 11)); for (let i = 0; i < 7; i++) { const a = (-130 + i * 43) * D2R; s.box(K(i < 3 ? 0x86b7e8 : i > 3 ? 0xe88a7a : 0xe8e8e2, 8), 0.0035, 0.0035, 0.001, x * w * 0.33 + Math.sin(a) * h * 0.47, Math.cos(a) * h * 0.47, 0.0014); } }
    else { s.rb(BLK, w * 0.42, h * 0.46, 0.004, 0.002, 0, h * 0.20, 0.0008); txtLcd(s, w * 0.42, h * 0.46, 0, h * 0.20, 0.0032); btns(s, 0, -h * 0.24, 6, w * 0.115, h * 0.30, w * 0.022, o.btn || K(0x2a2d30, 11)); if (o.knobs) for (const e of [-1, 1]) knob(s, e * w * 0.38, h * 0.18, h * 0.24, o.knobK || CHR); else for (const e of [-1, 1]) btns(s, e * w * 0.36, h * 0.20, 2, w * 0.075, h * 0.34, w * 0.02, o.btn || K(0x2a2d30, 11)); }
    B.add(s, M); }
  const txtLcd = (s, w, h, x, y, z) => { s.card("@lcd:ac", w * 0.94, h * 0.90, x, y, z); };
  // 非常点滅の赤い三角のスイッチ
  const hazard = (B, M, s0) => B.add(sub((s) => { const q = s0 || 0.026; s.rb(K(0x222427, 11), q * 1.35, q, 0.010, 0.003, 0, 0, 0); s.card("@haz", q * 0.92, q * 0.80, 0, 0, 0.0056); }), M);
  // 足もとのアンダーカバー・運転席の右下の小さいスイッチ・ボンネットを開けるレバー
  function kneeR(B, X, x, y, z, tilt) { B.add(sub((s) => { s.rb(K(0x17191b, 11), 0.105, 0.036, 0.010, 0.004, 0, 0, 0); btns(s, 0, 0, 3, 0.028, 0.026, 0.004, K(0x26292c, 11)); }), panel(x, y, z, tilt)); }
  function glovebox(B, X, x, y, z, w, h, tilt, hk) { B.add(sub((s) => { seam(s, w, h, 0, 0, 0.001); s.rb(hk || K(0x2a2c2f, 11), 0.090, 0.022, 0.010, 0.004, 0, h / 2 - 0.034, 0.003); }), panel(x, y, z, tilt)); }
  function pedals(X) { const [hx, , hz] = X.T.hub, z = X.T.pz !== undefined ? X.T.pz : X.z0 - 0.34, y = X.fl, o = {}; for (const k of ["gas", "brk"]) { const P = PEDAL[k], B = Bld(), key = X.T.pedM ? K(0xb4b8bb, 3) : K(0x1a1b1d, 7); B.add(sub((s) => { s.rb(key, P.w, P.h, 0.014, 0.006, 0, 0, 0); for (let i = 0; i < (k === "gas" ? 6 : 4); i++) s.box(RUB, P.w * 0.84, 0.004, 0.006, 0, (i - (k === "gas" ? 2.5 : 1.5)) * P.h / (k === "gas" ? 7 : 5), 0.007); s.tube(K(0x222426, 11), [[0, 0.02, -0.01], [0, 0.10, -0.05], [0, 0.26, -0.06]], 0.009, 0.03, 7); }), panel(0, 0, 0, 34)); o[k] = { B, p: [hx - P.x, y + (k === "gas" ? 0.13 : 0.19), z + (k === "gas" ? 0.03 : 0)] }; }
    return o; }
  const footrest = (B, X) => B.rb(K(0x1b1c1e, 7), 0.080, 0.22, 0.020, 0.008, X.T.hub[0] + 0.17, X.fl + 0.12, X.z0 - 0.36, 0.75);
  // 床のマット
  function mats(B, X, hex, list) { for (const [x, z, w, l] of list) { B.rb(K(hex, 5), w, 0.014, l, 0.006, x, X.fl + 0.010 + (X.T.floorAt ? X.T.floorAt(z) : 0), z); B.rb(RUB, w * 0.5, 0.006, l * 0.4, 0.003, x, X.fl + 0.018, z + l * 0.1); } }
  // 前の座席の間の台（肘掛け・小物入れ・飲み物の穴・駐車ブレーキ）
  function console_(B, X, o) { const y0 = X.fl, { x, z0, z1, h0, h1, w } = o, key = K(o.c, o.k || 0), G = []; for (let i = 0; i <= 10; i++) { const f = i / 10, z = lerp(z0, z1, f), h = lerp(h0, h1, ss(0, 1, f)); G.push([[-1, 0], [-1, 0.7], [-0.97, 0.93], [-0.84, 1], [0, 1], [0.84, 1], [0.97, 0.93], [1, 0.7], [1, 0]].map(([u, v]) => [x + u * w / 2, y0 + v * h, z])); } skin(B, key, G, { p: [x, y0, (z0 + z1) / 2] }); for (const [r, d] of [[G[0], -1], [G[10], 1]]) skin(B, key, [r, r.map((p) => [x, p[1], p[2]])], { d: [0, 0, d] });
    X.conY = (z) => y0 + lerp(h0, h1, ss(0, 1, clamp((z - z0) / (z1 - z0), 0, 1))); }
  const cup = (B, x, y, z, r, tr) => { B.cyl(K(0x0d0e0f, 11), r, 0.004, x, y + 0.001, z, 0, 0, 0, 24); B.add(sub((s) => ringXY(s, tr || K(0x2b2d30, 11), r * 2, r * 2, r - 1e-3, 0.006, 0.004, 0.006)), mtx(x, y + 0.002, z, -Math.PI / 2)); };
  // 変速レバー。kind: gate（溝つきの長いレバー）/ joy（小さなつまみ）/ panel（計器盤から出る短いレバー）/ truck
  function shifter(kind, o) { const B = Bld(); if (kind === "joy") { B.cyl(o.k || BLK, 0.020, 0.018, 0, 0.012, 0, 0, 0, 0, 20, 0.015); pad(B, o.k || BLK, { w: 0.046, l: 0.050, t: 0.030, r: 0.014, nu: 2, nv: 2 }, mtx(0, 0.052, 0)); B.box(o.t || CHR, 0.030, 0.0012, 0.030, 0, 0.0525, 0); }
    else if (kind === "panel") { B.tube(CHR, [[0, 0, 0], [0, 0.03, -0.05], [0, 0.055, -0.085]], 0.008, 0.02, 10); pad(B, o.k || K(0x1b1c1e, 2), { w: 0.046, l: 0.070, t: 0.044, r: 0.018, nu: 2, nv: 3 }, mtx(0, 0.090, -0.098, -0.75)); B.rb(CHR, 0.012, 0.018, 0.014, 0.004, -0.024, 0.078, -0.094); }
    else { const L = o.L || 0.13; B.cyl(CHR, 0.0075, L, 0, L / 2, 0, 0, 0, 0, 12); if (o.boot) { const G = []; for (const [f, r] of [[0, 0.052], [0.15, 0.046], [0.3, 0.034], [0.42, 0.030], [0.55, 0.021], [0.75, 0.014]]) { const q = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, e = 0.75; q.push([Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e) * r, f * L, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e) * r]); } G.push(q); } skin(B, o.boot, G, { p: [0, 0, 0] }, true); }
      pad(B, o.k || K(0x1c1d1f, 2), { w: 0.050, l: 0.062, t: 0.085, r: 0.022, nu: 2, nv: 2 }, mtx(0, L + 0.055, 0.004, 0.10)); B.rb(o.t || CHR, 0.034, 0.003, 0.040, 0.0014, 0, L + 0.0555, 0.004, 0.10); B.rb(CHR, 0.010, 0.022, 0.018, 0.004, -0.025, L + 0.022, 0.004); }
    return B; }
  // 変速の位置の印（P R N D の並び）
  const gate = (B, M, w, h, key) => B.add(sub((s) => { s.rb(key || BLK, w, h, 0.006, 0.003, 0, 0, 0); s.box(DRK, 0.012, h * 0.80, 0.001, w * 0.10, 0, 0.0034); s.card("@prnd", h * 0.80 / 5, h * 0.80, -w * 0.26, 0, 0.0036); }), M);
  const pic = (B, name, w, h, M) => B.add(sub((s) => s.card("@" + name, w, h, 0, 0, 0)), M);
  // 前の窓の左上の車検の印（2023 年からの決まりどおり、運転者の側の上 = 右上に貼る）と、点検の丸い印（左上）
  function stickers(B, X) { const th = glassTilt(X) * D2R, L = Math.hypot(X.z0 - X.zr1, X.P.yR(X.zr1 - X.zo) - X.P.yR(X.z0 - X.zo)), at = (s, half) => { const v = 1 - (0.075 + half) / L, z = lerp(X.z0 - 0.02, X.zr1 + 0.02, v) - X.zo, h = X.P.ghH(z); return glassPt(X, s * (h[X.P.nF + 1][0] - 0.075 - half), v); }, a = at(-1, 0.02), b = at(1, 0.03); /* 上のふちから 7.5cm、柱の内側から 7.5cm */ for (const [p, n, s] of [[a, "shaken", 0.040], [b, "tenken", 0.060]]) B.add(sub((q) => q.card("@" + n, s, s, 0, 0, 0)), panel(p[0], p[1] - 0.012, p[2] - 0.012, -th / D2R)); }
  /* ================= 車種ごとの表 =================
     floor 床の高さ、H 運転者の腰の点、eye 目、hub ハンドルの中心、R ハンドルの半径、tilt ハンドルの傾き（垂直から）、
     R1/R2 後ろの席の腰の点、pal 色、seat 座席の寸法 */
  const TYPES = {};
  const profile = (a) => () => a;
  const bumpX = (x, a, b, s) => ss(a - s, a + s, x) * (1 - ss(b - s, b + s, x));
  // 断面どうしを x の範囲でなめらかに混ぜる
  const mixP = (base, list) => (x) => { let r = base; for (const [q, a, b, s] of list) { const t = bumpX(x, a, b, s || 0.03); if (t > 0) r = r.map((p, i) => [lerp(p[0], q[i][0], t), lerp(p[1], q[i][1], t)]); } return r; };

  /* ---- セダン: 黒を基本に、木目と銀の飾り。丸い針の計器が 2 つ、床から出る変速レバー ---- */
  TYPES.sedan = { floor: 0.29, H: [-0.37, 0.470, -0.22], eye: [-0.37, 1.195, -0.180], hub: [-0.37, 0.83, 0.38], R: 0.186, tilt: 24, R1: [0.37, 0.455, -0.95], tunnel: 0.10, rows: 2, noCam: 0,
    pal: { pil: 0xb9b3a7, pilB: 0x3a3b3d, head: 0xc4beb1, doorUp: 0x26282b, doorMid: 0x34363a, doorMidK: 2, doorLo: 0x212326, side: 0x2a2c2f, carpet: 0x232426, arm: 0x2a2c30 },
    build(B, X) { const wood = K(0x4a2e1c, 9), up = K(0x25272a, 0), lo = K(0x2c2e31, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      const top = [[z0 - 0.01, by], [0.98, by + 0.014], [0.84, by + 0.022], [0.72, by + 0.020], [0.672, by + 0.010], [0.655, by - 0.010]], topC = [[z0 - 0.01, by], [0.98, by + 0.016], [0.84, by + 0.026], [0.72, by + 0.026], [0.645, by + 0.016], [0.622, by - 0.006]];
      strip(B, X, up, mixP(top, [[topC, -0.15, 0.15, 0.05]]), -0.9, 0.9, [0, 1, -0.3]);
      const f1 = [[0.655, by - 0.010], [0.660, by - 0.040], [0.668, by - 0.075]], f1C = [[0.622, by - 0.006], [0.628, by - 0.070], [0.640, by - 0.150]]; strip(B, X, lo, mixP(f1, [[f1C, -0.15, 0.15, 0.03]]), -0.9, 0.9);
      const wd = [[0.668, by - 0.075], [0.658, by - 0.082], [0.660, by - 0.115], [0.670, by - 0.122]], wdC = [[0.640, by - 0.150], [0.634, by - 0.152], [0.636, by - 0.156], [0.642, by - 0.158]]; strip(B, X, wood, mixP(wd, [[wdC, -0.15, 0.15, 0.03]]), -0.9, 0.9);
      const lw = [[0.670, by - 0.122], [0.690, by - 0.20], [0.70, by - 0.29], [0.735, by - 0.39], [0.84, by - 0.50]], lwC = [[0.642, by - 0.158], [0.650, by - 0.24], [0.665, by - 0.31], [0.70, by - 0.38], [0.82, by - 0.50]]; strip(B, X, lo, mixP(lw, [[lwC, -0.13, 0.13, 0.03]]), -0.9, 0.9);
      for (const s of [[-0.88, -0.17], [0.17, 0.88]]) B.add(sub((q) => q.rb(CHR, s[1] - s[0], 0.004, 0.004, 0.0015, 0, 0, 0)), mtx((s[0] + s[1]) / 2, by - 0.1185, 0.6585));
      hood(B, up, { x: -0.37, y: by - 0.010, z0: 0.86, z1: 0.600, w: 0.385, h: 0.066, p: 0.50 });
      meterBox(B, X, { x: -0.37, y: by - 0.093, z: 0.648, tilt: 16, w: 0.310, h: 0.112, kind: "twin" });
      // 中央: 画面、吹き出し口、空調、下の物入れ
      vent(B, panel(-0.082, by - 0.024, 0.624, 8), 0.115, 0.036); vent(B, panel(0.082, by - 0.024, 0.624, 8), 0.115, 0.036); hazard(B, panel(0, by - 0.024, 0.620, 8), 0.024);
      screenBox(B, X, { x: 0, y: by - 0.112, z: 0.626, tilt: 7, w: 0.205, h: 0.112, keys: 5 });
      climate(B, panel(0, by - 0.222, 0.640, 9), { kind: "auto", w: 0.235, h: 0.070, knobs: 1 });
      B.add(sub((s) => { s.box(DRK, 0.20, 0.045, 0.006, 0, 0, 0); seam(s, 0.21, 0.055, 0, 0, 0.001); s.rb(K(0x232528, 11), 0.20, 0.046, 0.006, 0.003, 0, 0, 0.003); s.rb(CHR, 0.05, 0.004, 0.004, 0.0015, 0, -0.015, 0.007); }), panel(0, by - 0.300, 0.658, 14));
      for (const s of [-1, 1]) vent(B, panel(s * 0.70, by - 0.040, 0.655, 6, -s * 6), 0.100, 0.052);
      glovebox(B, X, 0.42, by - 0.225, 0.694, 0.40, 0.15, 8); B.box(DRK, 0.40, 0.002, 0.002, 0.42, by - 0.06, 0.6615);
      kneeR(B, X, -0.645, by - 0.165, 0.680, 12); B.rb(K(0x1a1c1e, 11), 0.05, 0.018, 0.03, 0.005, -0.66, by - 0.36, 0.70);
      console_(B, X, { x: 0, z0: -0.42, z1: 0.68, h0: 0.330, h1: 0.255, w: 0.225, c: 0x292b2e }); const cy = X.conY(0.27);
      B.rb(wood, 0.170, 0.008, 0.42, 0.004, 0, X.conY(0.24) + 0.004, 0.24, 0.075); cup(B, 0.030, X.conY(0.09) + 0.009, 0.095, 0.036, CHR); cup(B, 0.030, X.conY(0.18) + 0.007, 0.185, 0.036, CHR);
      gate(B, mtx(0, X.conY(0.36) + 0.010, 0.365, -Math.PI / 2 + 0.075, Math.PI, 0), 0.092, 0.135); B.add(shifter("gate", { L: 0.085, boot: K(0x1c1d1f, 2) }), mtx(-0.010, X.conY(0.345) + 0.010, 0.345, -0.12, 0, 0));
      pad(B, K(0x2b2d31, 2), { w: 0.200, l: 0.330, t: 0.055, r: 0.022, nu: 3, nv: 4 }, mtx(0, X.conY(-0.18) + 0.052, -0.185)); B.rb(CHR, 0.05, 0.010, 0.012, 0.003, 0, X.conY(-0.02) + 0.028, -0.022);
      B.rb(K(0x232528, 11), 0.024, 0.030, 0.190, 0.010, -0.082, X.conY(0.10) + 0.020, 0.135, -0.16); B.rb(CHR, 0.014, 0.012, 0.014, 0.004, -0.082, X.conY(0.2) + 0.040, 0.232, -0.16);
      const c = { main: K(0x3a3c40, 1), side: K(0x2f3135, 1), shell: K(0x2a2c2f, 0), stitch: K(0x5b5e63, 1) }, st = { c, w: 0.515, bh: 0.600, len: 0.50, bol: 0.034, fl: X.fl, rec: 21 };
      seat(B, -0.37, 0.470, -0.22, Object.assign({ lever: -1, buckle: [0.27] }, st)); seat(B, 0.37, 0.470, -0.22, Object.assign({ lever: 1, buckle: [-0.27] }, st));
      seat(B, 0, 0.455, -0.95, { c, w: 1.32, len: 0.49, bh: 0.56, div: 3, heads: [-0.40, 0.40], hh: 0.13, hUp: -0.035, base: 0, back: 0, fl: X.fl, rec: 24, taper: 0.93, buckle: [-0.12, 0.12, 0.17] }); B.box(K(0x232426, 5), 1.36, 0.17, 0.03, 0, 0.375, -0.66);
      // 後ろの窓の下の棚
      B.rb(K(0x2e2f31, 5), 1.20, 0.02, 0.34, 0.006, 0, X.beltY(-1.3) - 0.030, -1.30); for (const s of [-1, 1]) B.cyl(K(0x1b1c1e, 10), 0.075, 0.008, s * 0.40, X.beltY(-1.3) - 0.018, -1.31, 0, 0, 0, 26);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.0, 0.86, { y: 0.735, main: s < 0, acc: wood, accH: 0.034, accY: 0.150, gloss: 1 }); doorTrim(B, X, s, -0.90, -0.10, { y: 0.735, acc: wood, accH: 0.034, accY: 0.150, gloss: 1 }); }
      mats(B, X, 0x2b2c2f, [[-0.37, 0.40, 0.42, 0.50], [0.37, 0.40, 0.42, 0.50], [-0.37, -0.52, 0.42, 0.34], [0.37, -0.52, 0.42, 0.34]]);
      X.wheel = { R: 0.186, r: 0.0165, spokes: [[8, 0.060, 0.034], [172, 0.060, 0.034], [270, 0.062, 0.050]], sw: 1, spTrim: CHR, rimK: 2 }; X.col = {}; },
  };

  /* ---- コンパクト（ハイブリッド）: 前寄りの細長い液晶の計器、立てた大きな画面、小さなつまみの変速 ---- */
  TYPES.compact = { floor: 0.28, H: [-0.36, 0.480, -0.16], eye: [-0.36, 1.200, -0.130], hub: [-0.36, 0.825, 0.42], R: 0.180, tilt: 23, R1: [0.36, 0.485, -0.93], tunnel: 0.07, rows: 2,
    pal: { pil: 0x8d9093, pilB: 0x2a2c2e, head: 0xb4b5b4, doorUp: 0x1f2124, doorMid: 0x31404f, doorMidK: 1, doorLo: 0x202225, side: 0x25272a, carpet: 0x1e1f21, arm: 0x26282b },
    build(B, X) { const up = K(0x1f2124, 0), lo = K(0x26282b, 0), sof = K(0x33414f, 1), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      const top = [[z0 - 0.01, by], [1.00, by + 0.008], [0.88, by + 0.004], [0.78, by - 0.010], [0.735, by - 0.024], [0.722, by - 0.042]]; strip(B, X, up, () => top, -0.9, 0.9, [0, 1, -0.3]);
      strip(B, X, sof, () => [[0.722, by - 0.042], [0.700, by - 0.056], [0.690, by - 0.085], [0.694, by - 0.118]], -0.9, 0.9); strip(B, X, CHR, () => [[0.694, by - 0.118], [0.688, by - 0.120], [0.688, by - 0.125], [0.694, by - 0.128]], -0.9, 0.9);
      const lw = [[0.694, by - 0.128], [0.715, by - 0.19], [0.722, by - 0.28], [0.755, by - 0.38], [0.86, by - 0.48]], lwC = [[0.690, by - 0.128], [0.655, by - 0.17], [0.640, by - 0.24], [0.660, by - 0.34], [0.80, by - 0.48]]; strip(B, X, lo, mixP(lw, [[lwC, -0.13, 0.13, 0.03]]), -0.9, 0.9);
      hood(B, up, { x: -0.36, y: by + 0.016, z0: 0.95, z1: 0.745, w: 0.330, h: 0.082, p: 0.34, q: 0.4, deep: 0.05 }); meterBox(B, X, { x: -0.36, y: by + 0.028, z: 0.760, tilt: 12, w: 0.262, h: 0.066, kind: "digital" });
      screenBox(B, X, { x: 0.0, y: by + 0.004, z: 0.668, tilt: 9, w: 0.232, h: 0.140, free: 1 }); B.rb(up, 0.16, 0.05, 0.06, 0.012, 0, by - 0.045, 0.705);
      for (const s of [-1, 1]) vent(B, panel(s * 0.105, by - 0.096, 0.6885, 4), 0.120, 0.026, { fr: BLK }); vent(B, panel(-0.690, by - 0.080, 0.694, 4, 6), 0.105, 0.036, { fr: BLK }); vent(B, panel(0.690, by - 0.080, 0.694, 4, -6), 0.105, 0.036, { fr: BLK });
      hazard(B, panel(0, by - 0.146, 0.672, 28), 0.022); climate(B, panel(0, by - 0.202, 0.645, 14), { kind: "auto", w: 0.220, h: 0.060, key: BLK, knobs: 1, knobK: K(0x8f9498, 3) });
      B.add(sub((s) => { s.rb(K(0x17191b, 11), 0.200, 0.012, 0.110, 0.005, 0, 0, 0); s.box(K(0x3b3e42, 7), 0.150, 0.003, 0.085, 0, 0.007, 0); s.box(K(0x7fb6e0, 8), 0.016, 0.0006, 0.010, 0, 0.009, 0.02); }), mtx(0, by - 0.312, 0.615, 0.10));
      glovebox(B, X, 0.40, by - 0.250, 0.720, 0.38, 0.15, 5); kneeR(B, X, -0.620, by - 0.180, 0.706, 10); B.cyl(K(0x202326, 11), 0.021, 0.014, -0.128, by - 0.185, 0.690, Math.PI / 2 - 0.1, 0, 0, 22); B.cyl(K(0x79b8e6, 8), 0.0235, 0.008, -0.128, by - 0.185, 0.692, Math.PI / 2 - 0.1, 0, 0, 22);
      console_(B, X, { x: 0, z0: -0.38, z1: 0.66, h0: 0.295, h1: 0.245, w: 0.200, c: 0x222427 }); B.rb(BLK, 0.150, 0.007, 0.36, 0.003, 0, X.conY(0.29) + 0.004, 0.29, 0.05); B.add(shifter("joy", { t: K(0x5fa8dd, 3) }), mtx(-0.005, X.conY(0.40) + 0.006, 0.400)); for (const [i, z] of [0.33, 0.305].entries()) B.rb(K(0x2b2e31, 11), 0.040, 0.008, 0.018, 0.003, -0.02, X.conY(z) + 0.010, z);
      cup(B, 0, X.conY(0.215) + 0.009, 0.225, 0.037, K(0x55595c, 3)); cup(B, 0, X.conY(0.12) + 0.007, 0.130, 0.037, K(0x55595c, 3)); pad(B, K(0x26282b, 2), { w: 0.170, l: 0.300, t: 0.055, r: 0.022, nu: 3, nv: 4 }, mtx(0, X.conY(-0.15) + 0.055, -0.150));
      const c = { main: K(0x3d4c5b, 1), side: K(0x24262a, 1), shell: K(0x222427, 0), stitch: K(0x7e98ad, 1) }, st = { c, w: 0.495, bh: 0.635, len: 0.49, bol: 0.040, fl: X.fl, rec: 20, taper: 0.74, hh: 0.17, hw: 0.23, hUp: -0.030, hk: "one" };
      seat(B, -0.36, 0.480, -0.16, Object.assign({ lever: -1, buckle: [0.26] }, st)); seat(B, 0.36, 0.480, -0.16, Object.assign({ lever: 1, buckle: [-0.26] }, st));
      seat(B, 0, 0.485, -0.93, { c, w: 1.26, len: 0.46, bh: 0.55, div: 3, heads: [-0.39, 0.39], hh: 0.13, hUp: -0.030, base: 0, fl: X.fl, rec: 23, taper: 0.94, buckle: [-0.12, 0.12, 0.17], pocket: 0 }); B.box(K(0x1e1f21, 5), 1.30, 0.17, 0.03, 0, 0.370, -0.63); B.rb(K(0x232527, 5), 1.10, 0.012, 0.40, 0.005, 0, 0.90, -1.42);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.06, 0.88, { y: 0.735, main: s < 0, acc: K(0x9aa0a5, 3), accH: 0.010, accY: 0.175, gloss: 1, hk: BLK }); doorTrim(B, X, s, -0.86, -0.04, { y: 0.735, acc: K(0x9aa0a5, 3), accH: 0.010, accY: 0.175, hk: BLK }); }
      mats(B, X, 0x232528, [[-0.36, 0.44, 0.40, 0.48], [0.36, 0.44, 0.40, 0.48], [-0.36, -0.46, 0.40, 0.30], [0.36, -0.46, 0.40, 0.30]]);
      X.wheel = { R: 0.180, r: 0.0165, flat: 0.10, spokes: [[4, 0.066, 0.040], [176, 0.066, 0.040], [270, 0.050, 0.044]], sw: 1, spTrim: K(0x3b3e42, 4), pw: 0.135, ph: 0.105 }; X.col = {}; },
  };

  /* ---- 新しい背の高い軽: ベージュと茶。遠くの高い所に細い計器、広い棚、計器盤から出る変速、つながった前の席 ---- */
  TYPES.kei = { floor: 0.32, H: [-0.33, 0.610, 0.0], eye: [-0.33, 1.335, 0.010], hub: [-0.33, 0.930, 0.455], R: 0.180, tilt: 27, R1: [0.30, 0.615, -0.99], tunnel: 0, rows: 2, grabs: [[1, -0.05], [1, -0.80], [-1, -0.80]], visW: 0.42, pz: 0.61,
    pal: { pil: 0xcfc7b5, pilB: 0x5d4c3e, head: 0xd6cfbf, doorUp: 0x55463a, doorMid: 0xc3b59c, doorMidK: 0, doorLo: 0xb3a58c, side: 0xbcae95, carpet: 0x55493e, arm: 0x8a765f, armK: 1, pocket: 0x6a594b },
    build(B, X) { const up = K(0x4c3f35, 0), be = K(0xc2b49b, 0), br = K(0x6a584a, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      strip(B, X, (i, j) => j ? up : RUB, mixP([[z0 - 0.04, by], [z0 - 0.095, by + 0.004], [0.88, by + 0.012], [0.80, by + 0.016], [0.735, by + 0.012], [0.712, by - 0.004]], [[[[z0 - 0.04, by], [z0 - 0.095, by + 0.004], [0.90, by + 0.012], [0.84, by + 0.018], [0.80, by + 0.016], [0.785, by + 0.000]], -0.62, -0.04, 0.04]]), -0.8, 0.8, [0, 1, -0.3]);
      // 棚: 上の段と下の段の間が、奥まった物置き
      strip(B, X, br, mixP([[0.712, by - 0.004], [0.735, by - 0.018], [0.795, by - 0.030], [0.800, by - 0.088], [0.720, by - 0.100], [0.690, by - 0.096]], [[[[0.785, by + 0.000], [0.786, by - 0.018], [0.788, by - 0.030], [0.782, by - 0.088], [0.720, by - 0.100], [0.690, by - 0.096]], -0.62, -0.14, 0.03], [[[0.712, by - 0.004], [0.690, by - 0.018], [0.672, by - 0.030], [0.668, by - 0.088], [0.668, by - 0.098], [0.668, by - 0.100]], -0.135, 0.135, 0.015]]), -0.8, 0.8, [0, 0.6, -0.8]);
      const lw = [[0.690, by - 0.096], [0.668, by - 0.108], [0.664, by - 0.16], [0.668, by - 0.24], [0.690, by - 0.33], [0.80, by - 0.46]], lwC = [[0.668, by - 0.100], [0.650, by - 0.112], [0.640, by - 0.17], [0.646, by - 0.25], [0.676, by - 0.33], [0.79, by - 0.46]]; strip(B, X, be, mixP(lw, [[lwC, -0.135, 0.135, 0.02]]), -0.8, 0.8);
      B.add(sub((q) => q.rb(K(0x9d7a55, 9), 0.42, 0.026, 0.006, 0.003, 0, 0, 0)), panel(0.43, by - 0.118, 0.664, 6));
      hood(B, up, { x: -0.33, y: by + 0.054, z0: 0.90, z1: 0.742, w: 0.340, h: 0.092, p: 0.30, q: 0.35, deep: 0.05 }); meterBox(B, X, { x: -0.33, y: by + 0.082, z: 0.758, tilt: 8, w: 0.285, h: 0.062, kind: "keiD" });
      screenBox(B, X, { x: 0.0, y: by - 0.040, z: 0.660, tilt: 7, w: 0.205, h: 0.116, keys: 4 }); vent(B, panel(-0.215, by - 0.150, 0.660, 2), 0.085, 0.060, { fr: K(0x8a7a68, 11) }); vent(B, panel(0.170, by - 0.165, 0.662, 2), 0.070, 0.056, { fr: K(0x8a7a68, 11) }); for (const s of [-1, 1]) vent(B, panel(s * 0.615, by - 0.050, 0.725, 4, -s * 6), 0.075, 0.062, { round: 1, fr: K(0x8a7a68, 11) });
      climate(B, panel(0.028, by - 0.150, 0.642, 8), { kind: "auto", w: 0.170, h: 0.056, key: K(0x2c2825, 11) }); hazard(B, panel(0.040, by - 0.108, 0.652, 20), 0.020);
      gate(B, panel(-0.085, by - 0.175, 0.638, 10), 0.052, 0.120, K(0x2c2825, 4)); B.add(shifter("panel", { k: K(0x3a2f28, 2) }), mtx(-0.092, by - 0.165, 0.636));
      B.add(sub((q) => { q.box(DRK, 0.18, 0.060, 0.004, 0, 0, 0); seam(q, 0.185, 0.066, 0, 0, 0.002); }), panel(0.03, by - 0.235, 0.644, 6)); glovebox(B, X, 0.40, by - 0.250, 0.668, 0.34, 0.14, 4, br); kneeR(B, X, -0.560, by - 0.165, 0.661, 6);
      // 引き出しの飲み物入れ（左右の端）
      for (const s of [-1, 1]) { B.rb(br, 0.090, 0.022, 0.080, 0.008, s * 0.585, by - 0.118, 0.655); cup(B, s * 0.585, by - 0.106, 0.648, 0.033, K(0x8a7a68, 11)); }
      const c = { main: K(0xb7a78d, 1), side: K(0x6e5b4b, 1), shell: K(0x5d4d41, 0), stitch: K(0xe0d5c0, 1) }, st = { c, w: 0.545, bh: 0.590, len: 0.49, bol: 0.018, fl: X.fl, rec: 18, taper: 0.88, ct: 0.16, pocket: 0 };
      seat(B, -0.315, 0.610, 0.0, Object.assign({ lever: -1, arm: 1, buckle: [0.255] }, st)); seat(B, 0.315, 0.610, 0.0, Object.assign({ lever: 1, buckle: [-0.255] }, st)); pad(B, c.main, { w: 0.13, l: 0.40, t: 0.12, r: 0.03, nu: 2, nv: 4 }, mtx(0, 0.600, 0.10, -0.10));
      for (const s of [-1, 1]) for (const [y, h, z, r] of [[1.02, 0.32, -1.640, 0.09], [1.37, 0.42, -1.612, 0.09]]) B.box(RUB, 0.100, h, 0.012, s * 0.482, y, z, 0, r);   // 後ろの窓の左右の黒い縁（外の縦長の尾灯の裏を隠す）
      for (const s of [-1, 1]) seat(B, s * 0.305, 0.615, -0.99, { c, w: 0.590, len: 0.46, bh: 0.55, bol: 0.012, heads: [0], hh: 0.14, fl: X.fl, rec: 20, taper: 0.93, buckle: [-s * 0.26], pocket: 0 });
      // 前の席の背の折りたたみの机
      for (const s of [-1, 1]) B.rb(K(0x4a3d33, 11), 0.30, 0.20, 0.018, 0.008, s * 0.315, 0.930, -0.330, 0.27);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.02, 0.80, { y: 0.800, main: s < 0, spk: 1, hk: K(0x8a7a68, 3) }); doorTrim(B, X, s, -1.05, -0.12, { y: 0.800, hk: K(0x8a7a68, 3), arm: 0.10 }); }
      for (const s of [-1, 1]) pilGrip(B, X, s, K(0x4a3d33, 11), 0.12, 0.62);   // 乗り降りの縦の握り（後ろの引き戸の前の柱）
      mats(B, X, 0x5a4c40, [[-0.33, 0.44, 0.42, 0.42], [0.33, 0.44, 0.42, 0.42], [0, -0.50, 1.10, 0.52]]);
      X.wheel = { R: 0.180, r: 0.0150, rim: 0x3d332b, rimK: 11, sp: 0x3d332b, pad: 0x43382f, spokes: [[-14, 0.050, 0.034], [194, 0.050, 0.034], [270, 0.050, 0.040]], sw: 1, swK: K(0x2c2825, 11), pw: 0.155, ph: 0.120 }; X.col = { col: 0x43382f }; },
  };

  /* ---- 中古の軽: 飾りのない灰色。針の計器 1 つ、回すつまみの空調、CD の付いた古いラジオ。色あせ・すれ・後から付けた物 ---- */
  TYPES.kei2 = { floor: 0.27, H: [-0.33, 0.450, -0.14], eye: [-0.33, 1.170, -0.120], hub: [-0.33, 0.800, 0.395], R: 0.182, tilt: 25, R1: [0.30, 0.460, -0.88], tunnel: 0.05, rows: 2, noCam: 1, age: 1, grabs: [[1, -0.05]], visW: 0.36, pz: 0.60,
    pal: { pil: 0xa9a496, pilB: 0x9a9587, head: 0xb3ad9c, doorUp: 0x5a5a56, doorMid: 0x6f6e68, doorMidK: 0, doorLo: 0x5f5e59, side: 0x66655f, carpet: 0x3f3d39, arm: 0x55544f, armK: 0, sill: 0x9c9a92 },
    build(B, X) { const up = K(0x4a4a47, 0), lo = K(0x5d5c57, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      strip(B, X, up, () => [[z0 - 0.01, by], [0.86, by + 0.012], [0.76, by + 0.012], [0.700, by - 0.002], [0.682, by - 0.024]], -0.8, 0.8, [0, 1, -0.3]);
      const lw = [[0.682, by - 0.024], [0.680, by - 0.080], [0.688, by - 0.130], [0.735, by - 0.150], [0.735, by - 0.200], [0.690, by - 0.215], [0.700, by - 0.29], [0.80, by - 0.40]], lwC = [[0.682, by - 0.024], [0.646, by - 0.050], [0.642, by - 0.130], [0.645, by - 0.160], [0.650, by - 0.220], [0.656, by - 0.240], [0.680, by - 0.30], [0.79, by - 0.40]]; strip(B, X, lo, mixP(lw, [[lwC, -0.13, 0.13, 0.02]]), -0.8, 0.8);
      hood(B, up, { x: -0.33, y: by - 0.014, z0: 0.84, z1: 0.622, w: 0.300, h: 0.064, p: 0.70, q: 0.75 }); meterBox(B, X, { x: -0.33, y: by - 0.079, z: 0.664, tilt: 14, w: 0.218, h: 0.112, rc: 0.050, kind: "single" });
      // 中央: 2 段の古いラジオ、すべる調整つまみと回すつまみの空調
      for (const s of [-1, 1]) vent(B, panel(s * 0.062, by - 0.040, 0.652, 6), 0.108, 0.038, { fr: K(0x3b3b39, 11) }); B.add(sub((s) => { s.rb(K(0x111214, 11), 0.178, 0.050, 0.014, 0.003, 0, 0, 0); s.card("@radio", 0.168, 0.042, 0, 0, 0.0074); s.rb(K(0x9a9da0, 3), 0.024, 0.024, 0.016, 0.006, 0.070, 0, 0.010); }), panel(0, by - 0.094, 0.644, 4)); B.add(sub((s) => { s.box(DRK, 0.176, 0.046, 0.004, 0, 0, 0); s.rb(K(0xb9ad8a, 11), 0.10, 0.004, 0.02, 0.001, -0.01, -0.019, 0.006); }), panel(0, by - 0.150, 0.644, 4));
      climate(B, panel(0, by - 0.208, 0.648, 8), { kind: "dial", w: 0.215, h: 0.066, key: K(0x3f3f3c, 11), knob: K(0x232425, 11) }); hazard(B, panel(-0.112, by - 0.014, 0.655, 30), 0.022);
      for (const s of [-1, 1]) vent(B, panel(s * 0.585, by - 0.055, 0.682, 4, -s * 5), 0.090, 0.050, { fr: K(0x3b3b39, 11) }); glovebox(B, X, 0.36, by - 0.075, 0.6805, 0.30, 0.095, 2, K(0x4a4a47, 11));
      kneeR(B, X, -0.520, by - 0.105, 0.683, 4); B.add(sub((s) => { s.rb(K(0x17181a, 11), 0.105, 0.030, 0.085, 0.005, 0, 0, 0); s.box(K(0x74d28a, 8), 0.006, 0.003, 0.001, 0.03, 0.004, 0.043); s.card("@etc", 0.05, 0.012, -0.015, 0.002, 0.0436); }), panel(-0.500, by - 0.178, 0.690, 0));
      console_(B, X, { x: 0, z0: -0.18, z1: 0.62, h0: 0.110, h1: 0.140, w: 0.170, c: 0x4a4a46 }); gate(B, mtx(0, X.conY(0.40) + 0.004, 0.400, -Math.PI / 2, Math.PI, 0), 0.080, 0.130, K(0x2a2a28, 11)); B.add(shifter("gate", { L: 0.120, k: K(0x1e1f20, 11), t: K(0x8f9396, 3) }), mtx(-0.008, X.conY(0.37) + 0.002, 0.375, -0.16)); cup(B, 0, X.conY(0.22) + 0.001, 0.235, 0.035, K(0x33332f, 11));
      B.tube(K(0x2a2a28, 11), [[0.03, X.conY(0.0), -0.04], [0.03, X.conY(0) + 0.05, 0.06], [0.03, X.conY(0) + 0.075, 0.16]], 0.011, 0.03, 9, true); B.cyl(K(0x8f9396, 3), 0.006, 0.010, 0.03, X.conY(0) + 0.078, 0.170, Math.PI / 2 - 0.2, 0, 0, 10);   // 手で引く駐車ブレーキ
      const c = { main: K(0x66635b, 1), side: K(0x4b4a46, 1), shell: K(0x55544f, 0), head: K(0x4b4a46, 1) }, st = { c, w: 0.480, bh: 0.590, len: 0.47, bol: 0.018, fl: X.fl, rec: 20, taper: 0.72, hh: 0.16, hw: 0.21, hUp: -0.045, hk: "one", ct: 0.13, bt: 0.085 };
      seat(B, -0.33, 0.450, -0.14, Object.assign({ lever: -1, buckle: [0.245] }, st)); seat(B, 0.33, 0.450, -0.14, Object.assign({ lever: 1, buckle: [-0.245] }, st));
      seat(B, 0, 0.460, -0.88, { c, w: 1.12, len: 0.43, bh: 0.50, div: 2, heads: [-0.28, 0.28], hh: 0.085, hw: 0.20, hUp: -0.040, base: 0, fl: X.fl, rec: 20, taper: 0.95, ct: 0.12, bt: 0.080, pocket: 0, buckle: [-0.05, 0.05] }); B.box(K(0x3f3d39, 5), 1.16, 0.15, 0.02, 0, 0.345, -0.60);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.02, 0.80, { y: 0.690, main: s < 0, hk: K(0x2c2d2e, 11) }); doorTrim(B, X, s, -0.86, -0.12, { y: 0.690, hk: K(0x2c2d2e, 11), spk: 0 }); }
      // 後から付けた物: 吹き出し口の芳香剤、助手席のクッション、箱ティッシュ
      B.add(sub((s) => { s.rb(K(0x3f8f7a, 11), 0.040, 0.030, 0.020, 0.008, 0, 0, 0); s.box(K(0xdfeee9, 11), 0.022, 0.012, 0.002, 0, 0, 0.0105); }), panel(0.585, by - 0.055, 0.668, 4)); pad(B, K(0x4f5a55, 1), { w: 0.38, l: 0.38, t: 0.05, r: 0.024, nu: 4, nv: 4, h: (u, v) => 0.012 * Math.cos(u * 4.7) * Math.cos(v * 4.7) }, mtx(0.33, 0.498, 0.00, -0.12)); B.add(sub((s) => { s.rb(K(0xc8b9a6, 11), 0.115, 0.050, 0.235, 0.004, 0, 0, 0); s.rb(K(0xf0eee8, 1), 0.03, 0.05, 0.10, 0.008, 0, 0.040, 0, 0, 0.3); }), mtx(0.30, X.fl + 0.24, -0.46, 0, 0.3, 0)); B.rb(K(0x4a4a47, 11), 0.20, 0.22, 0.02, 0.006, 0.30, X.fl + 0.12, -0.46);
      mats(B, X, 0x4c4236, [[-0.33, 0.38, 0.40, 0.44], [0.33, 0.38, 0.40, 0.44], [-0.30, -0.46, 0.38, 0.24], [0.30, -0.46, 0.38, 0.24]]);
      X.wheel = { R: 0.182, r: 0.0140, rim: 0x2b2b2a, rimK: 11, sp: 0x323230, pad: 0x363634, spokes: [[-20, 0.052, 0.036], [200, 0.052, 0.036]], pw: 0.175, ph: 0.115, py: -0.010, pt: -0.10 }; X.col = { col: 0x3c3c3a, key: 1 }; },
  };
  /* ---- ミニバン（7 人乗り）: 高い目の位置、大きな画面、画面の下の小さな台の変速、2 列目は 1 人ずつの席、3 列 ---- */
  TYPES.minivan = { floor: 0.40, H: [-0.40, 0.690, 0.02], eye: [-0.40, 1.415, 0.040], hub: [-0.40, 1.010, 0.560], R: 0.184, tilt: 29, R1: [0.40, 0.725, -0.95], R2: [0.36, 0.725, -1.72], tunnel: 0, rows: 3, grabs: [[1, 0.0], [1, -0.85], [-1, -0.85]], visW: 0.40, pz: 0.88,
    pal: { pil: 0xa7a49d, pilB: 0x2c2d2f, head: 0xc7c4bc, doorUp: 0x1f2023, doorMid: 0x2b2c30, doorMidK: 2, doorLo: 0x212225, side: 0x55534f, carpet: 0x29292b, arm: 0x26272a },
    build(B, X) { const up = K(0x1e1f22, 0), lo = K(0x26272b, 0), lea = K(0x2a2b2f, 2), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004, sil = K(0xaeb2b6, 3);
      strip(B, X, up, mixP([[z0 - 0.01, by], [1.12, by + 0.010], [1.00, by + 0.006], [0.90, by - 0.010], [0.870, by - 0.030]], [[[[z0 - 0.01, by], [1.12, by + 0.014], [1.02, by + 0.018], [0.94, by + 0.010], [0.905, by - 0.012]], -0.70, 0.14, 0.05]]), -0.9, 0.9, [0, 1, -0.3]);
      strip(B, X, lea, mixP([[0.870, by - 0.030], [0.845, by - 0.046], [0.836, by - 0.085], [0.850, by - 0.125]], [[[[0.905, by - 0.012], [0.880, by - 0.040], [0.850, by - 0.085], [0.850, by - 0.125]], -0.70, 0.14, 0.04]]), -0.9, 0.9);
      strip(B, X, sil, () => [[0.850, by - 0.125], [0.840, by - 0.128], [0.840, by - 0.137], [0.848, by - 0.140]], -0.9, 0.9);
      const lw = [[0.848, by - 0.140], [0.856, by - 0.21], [0.862, by - 0.30], [0.890, by - 0.40], [1.00, by - 0.52]], lwC = [[0.845, by - 0.140], [0.790, by - 0.185], [0.770, by - 0.260], [0.790, by - 0.37], [0.93, by - 0.52]]; strip(B, X, lo, mixP(lw, [[lwC, -0.16, 0.16, 0.03]]), -0.9, 0.9);
      hood(B, up, { x: -0.40, y: by - 0.010, z0: 1.08, z1: 0.850, w: 0.400, h: 0.052, p: 0.36, q: 0.42, deep: 0.07 }); meterBox(B, X, { x: -0.40, y: by - 0.088, z: 0.815, tilt: 14, w: 0.330, h: 0.098, kind: "tft" });
      screenBox(B, X, { x: 0.0, y: by - 0.028, z: 0.838, tilt: 12, w: 0.250, h: 0.146, free: 1 });
      for (const s of [-1, 1]) vent(B, panel(s * 0.080, by - 0.160, 0.822, 28), 0.125, 0.026, { fr: BLK }); vent(B, panel(-0.735, by - 0.075, 0.850, 6, 5), 0.080, 0.070, { fr: sil }); vent(B, panel(0.700, by - 0.085, 0.848, 6, -5), 0.120, 0.040, { fr: sil });
      // 画面の下の台: 空調・変速・スイッチ
      climate(B, panel(0, by - 0.222, 0.778, 17), { kind: "auto", w: 0.245, h: 0.060, key: BLK, knobs: 1 }); { const y = by - 0.300, M = mtx(0, y, 0.735, 0.20); B.add(sub((q) => { q.rb(lo, 0.270, 0.080, 0.180, 0.020, 0, -0.045, 0); q.rb(BLK, 0.235, 0.008, 0.145, 0.004, 0, -0.002, 0); q.add(shifter("gate", { L: 0.045, k: K(0x1a1b1d, 2) }), mtx(-0.055, 0, 0.010)); for (let i = 0; i < 3; i++) q.rb(K(0x2b2d30, 11), 0.034, 0.010, 0.020, 0.003, 0.055, 0.004, 0.040 - i * 0.030); q.rb(K(0x26282b, 7), 0.080, 0.004, 0.030, 0.002, 0.055, 0.002, -0.058); q.add(sub((r) => r.card("@prnd", 0.017, 0.085, 0, 0, 0)), mtx(-0.018, 0.0028, 0.01, -Math.PI / 2, 0, 0)); }), M); }
      hazard(B, panel(0, by - 0.122, 0.8315, 10), 0.020); glovebox(B, X, 0.46, by - 0.255, 0.858, 0.40, 0.15, 4); kneeR(B, X, -0.690, by - 0.190, 0.852, 6); B.cyl(K(0x202326, 11), 0.021, 0.014, -0.180, by - 0.190, 0.838, Math.PI / 2 - 0.1, 0, 0, 22); B.cyl(sil, 0.0235, 0.008, -0.180, by - 0.190, 0.840, Math.PI / 2 - 0.1, 0, 0, 22);
      for (const s of [-1, 1]) { B.rb(lo, 0.095, 0.024, 0.090, 0.008, s * 0.690, by - 0.150, 0.810); cup(B, s * 0.690, by - 0.137, 0.800, 0.035); }
      const c = { main: K(0x35363b, 2), side: K(0x2a2b2f, 2), shell: K(0x222326, 0), stitch: K(0x8d9096, 1) }, f = X.fl, st = { c, w: 0.520, bh: 0.625, len: 0.50, bol: 0.030, fl: f, rec: 20, taper: 0.82 };
      seat(B, -0.40, 0.690, 0.02, Object.assign({ lever: -1, arm: 1, buckle: [0.265] }, st)); seat(B, 0.40, 0.690, 0.02, Object.assign({ lever: 1, arm: -1, buckle: [-0.265] }, st));
      // 前の席の間の低い物入れ（後ろへ歩いて通れる）
      B.rb(lo, 0.210, 0.21, 0.360, 0.020, 0, f + 0.105, 0.31); cup(B, 0.048, f + 0.211, 0.36, 0.036, sil); cup(B, -0.048, f + 0.211, 0.36, 0.036, sil); B.box(DRK, 0.17, 0.003, 0.15, 0, f + 0.211, 0.235);
      for (const s of [-1, 1]) seat(B, s * 0.400, 0.725, -0.95, Object.assign({}, st, { w: 0.500, bh: 0.640, len: 0.49, arm: -s, lever: s, buckle: [-s * 0.255], back: 1, heads: [0], hh: 0.18 }));
      for (const s of [-1, 1]) { const q = Object.assign({}, st, { w: 0.560, bh: 0.540, len: 0.42, bol: 0.010, heads: [0], hh: 0.135, hUp: -0.03, buckle: [-s * 0.24], pocket: 0, taper: 0.93, rec: 16, ct: 0.12 }); seat(B, s * 0.300, 0.725, -1.72, q); }
      // 天井: 横に長い後ろの空調の吹き出し口と、つり下げの画面、間接の明かり
      for (const s of [-1, 1]) for (const z of [-0.62, -1.42]) B.add(sub((q) => { q.rb(K(0xb9b6ae, 11), 0.17, 0.020, 0.075, 0.008, 0, 0, 0); q.box(DRK, 0.13, 0.002, 0.040, 0, -0.0105, 0); for (let i = -1; i <= 1; i++) q.box(K(0x55575a, 11), 0.13, 0.004, 0.005, 0, -0.012, i * 0.013); }), mtx(s * 0.50, X.roofY(z) - 0.022, z, 0, 0, s * 0.10));
      { const z = -0.42, y = X.roofY(z); B.rb(K(0xb9b6ae, 11), 0.30, 0.032, 0.20, 0.012, 0, y - 0.010, z); B.add(sub((q) => { q.rb(BLK, 0.285, 0.165, 0.016, 0.006, 0, 0, 0); }), mtx(0, y - 0.105, z + 0.075, 0.20)); B.rb(K(0x2c2d2f, 11), 0.10, 0.010, 0.030, 0.003, 0, y - 0.028, z - 0.075); }
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.04, 1.00, { y: 0.905, main: s < 0, acc: sil, accH: 0.008, accY: 0.130, gloss: 1 }); doorTrim(B, X, s, -0.98, -0.08, { y: 0.905, acc: sil, accH: 0.008, accY: 0.130, arm: -0.05 });
        B.rb(lo, 0.075, 0.045, 0.62, 0.015, s * (X.inX(-1.62, 0.93) - 0.035), 0.93, -1.62); cup(B, s * (X.inX(-1.42, 0.93) - 0.040), 0.954, -1.42, 0.034);
        // 後ろの席の窓の日よけ（下げてある取っ手だけ）と、乗り降りの大きな縦の握り
        B.box(K(0x3a3b3d, 11), 0.006, 0.012, 0.62, s * (X.inX(-0.55, X.beltY(-0.55)) - 0.012), X.beltY(-0.55) + 0.004, -0.55); pilGrip(B, X, s, K(0x8b8881, 11), 0.10, 0.62); }
      mats(B, X, 0x303034, [[-0.40, 0.66, 0.42, 0.48], [0.40, 0.66, 0.42, 0.48], [0, -0.50, 1.20, 0.52], [0, -1.33, 0.90, 0.30]]);
      X.wheel = { R: 0.184, r: 0.0165, spokes: [[2, 0.062, 0.040], [178, 0.062, 0.040], [270, 0.080, 0.090]], sw: 1, spTrim: sil, pw: 0.150, ph: 0.115 }; X.col = {}; },
  };

  /* ---- SUV: 幅の広い台、銀の縁どり、革に縫い目、ゴム巻きの大きなつまみ、太い変速レバー ---- */
  TYPES.suv = { floor: 0.37, H: [-0.395, 0.625, -0.12], eye: [-0.395, 1.345, -0.090], hub: [-0.395, 0.965, 0.470], R: 0.187, tilt: 24, R1: [0.40, 0.650, -0.98], tunnel: 0.08, rows: 2, grabs: [[1, -0.05], [1, -0.90], [-1, -0.90]],
    pal: { pil: 0x5a5b5d, pilB: 0x2a2b2d, head: 0x77787a, doorUp: 0x202124, doorMid: 0x6b4431, doorMidK: 2, doorLo: 0x232427, side: 0x2a2b2d, carpet: 0x232325, arm: 0x7a4d37 },
    build(B, X) { const up = K(0x212225, 2), lo = K(0x292a2d, 0), tan = K(0x70472f, 2), sil = K(0xb6babd, 3), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      strip(B, X, up, () => [[z0 - 0.01, by], [1.05, by + 0.014], [0.92, by + 0.022], [0.80, by + 0.020], [0.745, by + 0.010], [0.722, by - 0.012]], -0.95, 0.95, [0, 1, -0.3]); B.add(sub((q) => { for (const s of [[-0.62, -0.62], [0.52, 0.80]]) if (s[0] > 0) q.tube(K(0xd08a5a, 1), [[-0.16, 0, 0], [0.32, 0, 0]], 0.0018, 0, 4); }), mtx(0.42, by + 0.0135, 0.744));
      strip(B, X, lo, () => [[0.722, by - 0.012], [0.738, by - 0.030], [0.745, by - 0.062]], -0.95, 0.95); strip(B, X, tan, () => [[0.745, by - 0.062], [0.712, by - 0.070], [0.700, by - 0.095], [0.704, by - 0.140], [0.722, by - 0.152]], -0.95, 0.95); strip(B, X, sil, () => [[0.722, by - 0.152], [0.710, by - 0.155], [0.710, by - 0.163], [0.720, by - 0.166]], -0.95, 0.95);
      const lw = [[0.720, by - 0.166], [0.732, by - 0.23], [0.740, by - 0.32], [0.775, by - 0.42], [0.88, by - 0.54]], lwC = [[0.700, by - 0.166], [0.670, by - 0.20], [0.655, by - 0.28], [0.650, by - 0.36], [0.74, by - 0.54]]; strip(B, X, lo, mixP(lw, [[lwC, -0.16, 0.16, 0.03]]), -0.95, 0.95);
      hood(B, up, { x: -0.395, y: by + 0.010, z0: 0.92, z1: 0.660, w: 0.410, h: 0.068, p: 0.42, q: 0.5 }); meterBox(B, X, { x: -0.395, y: by - 0.057, z: 0.698, tilt: 15, w: 0.316, h: 0.118, kind: "suv" });
      // 中央: 銀の縁の厚い枠
      B.rb(lo, 0.330, 0.250, 0.10, 0.018, 0, by - 0.120, 0.722, 0.12); for (const s of [-1, 1]) B.rb(sil, 0.010, 0.255, 0.022, 0.004, s * 0.168, by - 0.120, 0.668, 0.12); screenBox(B, X, { x: 0, y: by - 0.050, z: 0.664, tilt: 7, w: 0.232, h: 0.132, free: 1 });
      for (const s of [-1, 1]) vent(B, panel(s * 0.077, by - 0.158, 0.6605, 7), 0.120, 0.042, { fr: sil }); climate(B, panel(0, by - 0.232, 0.656, 9), { kind: "dial", w: 0.300, h: 0.072, knob: K(0x1c1d1f, 7) }); hazard(B, panel(0, by - 0.128, 0.6555, 7), 0.018);
      for (const s of [-1, 1]) vent(B, panel(s * 0.745, by - 0.040, 0.732, 4, -s * 7), 0.075, 0.072, { round: 1, fr: sil });
      B.add(sub((s) => { s.rb(K(0x1a1b1d, 7), 0.240, 0.010, 0.110, 0.004, 0, 0, 0); s.rb(lo, 0.260, 0.030, 0.016, 0.006, 0, 0.010, 0.060); }), mtx(0, by - 0.330, 0.620, 0.08)); B.tube(tan, [[0.28, by - 0.105, 0.700], [0.30, by - 0.110, 0.660], [0.56, by - 0.110, 0.660], [0.58, by - 0.105, 0.700]], 0.014, 0.03, 9);
      glovebox(B, X, 0.45, by - 0.270, 0.733, 0.40, 0.16, 5); kneeR(B, X, -0.695, by - 0.210, 0.728, 8); B.cyl(K(0x202326, 11), 0.021, 0.014, -0.200, by - 0.215, 0.712, Math.PI / 2 - 0.1, 0, 0, 22); B.cyl(sil, 0.0235, 0.008, -0.200, by - 0.215, 0.714, Math.PI / 2 - 0.1, 0, 0, 22);
      // 高い台: 両脇に握り、変速レバー、走り方を選ぶ丸いつまみ
      console_(B, X, { x: 0, z0: -0.42, z1: 0.66, h0: 0.355, h1: 0.360, w: 0.255, c: 0x292a2d }); const cy = X.conY(0.3); B.rb(BLK, 0.190, 0.008, 0.40, 0.004, 0, cy + 0.003, 0.34); for (const s of [-1, 1]) { B.tube(sil, [[s * 0.112, cy - 0.01, 0.12], [s * 0.112, cy + 0.045, 0.18], [s * 0.112, cy + 0.045, 0.50], [s * 0.112, cy + 0.01, 0.58]], 0.010, 0.05, 9); }
      B.add(shifter("gate", { L: 0.060, boot: K(0x1b1c1e, 2), k: tan }), mtx(-0.035, cy + 0.006, 0.410, -0.10)); gate(B, mtx(-0.080, cy + 0.008, 0.410, -Math.PI / 2, Math.PI, 0), 0.026, 0.100); B.add(sub((s) => { s.cyl(K(0x1a1b1d, 7), 0.030, 0.026, 0, 0.013, 0, 0, 0, 0, 26, 0.028); s.cyl(sil, 0.032, 0.006, 0, 0.003, 0, 0, 0, 0, 26); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s.box(K(0x0e0f10, 7), 0.004, 0.022, 0.004, Math.cos(a) * 0.030, 0.014, Math.sin(a) * 0.030, 0, -a); } }), mtx(0.045, cy + 0.006, 0.405)); for (let i = 0; i < 3; i++) B.rb(K(0x2b2d30, 11), 0.030, 0.009, 0.018, 0.003, 0.045, cy + 0.010, 0.345 - i * 0.026);
      cup(B, 0.045, cy + 0.008, 0.215, 0.038, sil); cup(B, -0.045, cy + 0.008, 0.215, 0.038, sil); pad(B, tan, { w: 0.235, l: 0.350, t: 0.060, r: 0.024, nu: 3, nv: 4 }, mtx(0, X.conY(-0.18) + 0.060, -0.190));
      const c = { main: K(0x2d2e31, 2), side: K(0x70472f, 2), shell: K(0x242528, 0), stitch: K(0xd08a5a, 1), head: K(0x2d2e31, 2) }, st = { c, w: 0.540, bh: 0.620, len: 0.51, bol: 0.040, fl: X.fl, rec: 21, taper: 0.80, quilt: 1 };
      seat(B, -0.395, 0.625, -0.12, Object.assign({ lever: -1, buckle: [0.28] }, st)); seat(B, 0.395, 0.625, -0.12, Object.assign({ lever: 1, buckle: [-0.28] }, st));
      seat(B, 0, 0.650, -0.98, { c: Object.assign({}, c, { main: c.main }), w: 1.42, len: 0.49, bh: 0.58, div: 3, heads: [-0.44, 0, 0.44], hh: 0.13, hUp: -0.03, base: 0, fl: X.fl, rec: 23, taper: 0.94, buckle: [-0.12, 0.12, 0.18], pocket: 0 }); B.box(K(0x232325, 5), 1.46, 0.22, 0.03, 0, 0.485, -0.66); vent(B, mtx(0, X.fl + 0.27, -0.432, 0, Math.PI, 0), 0.15, 0.05);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.04, 0.92, { y: 0.880, main: s < 0, acc: sil, accH: 0.016, accY: 0.115, gloss: 1, grip: sil }); doorTrim(B, X, s, -1.18, -0.12, { y: 0.880, acc: sil, accH: 0.016, accY: 0.115, gloss: 1, arm: 0.08 }); }
      B.rb(K(0x1b1c1e, 11), 1.18, 0.022, 0.03, 0.008, 0, 1.12, -1.36); B.box(K(0x232326, 0), 1.18, 0.004, 0.55, 0, 1.12, -1.66);   // 荷室の巻き取りの覆い
      mats(B, X, 0x1f2022, [[-0.40, 0.44, 0.44, 0.50], [0.40, 0.44, 0.44, 0.50], [-0.40, -0.52, 0.44, 0.32], [0.40, -0.52, 0.44, 0.32]]);
      X.wheel = { R: 0.187, r: 0.0180, spokes: [[6, 0.070, 0.044], [174, 0.070, 0.044], [270, 0.060, 0.056]], sw: 1, spTrim: sil, pw: 0.150, ph: 0.120 }; X.col = {}; },
  };

  /* ---- 2 トントラック: 高く起きた姿勢、大きく寝たハンドル、大きな針の計器、運行の記録計、真ん中の席は背を倒して机 ---- */
  TYPES.truck = { floor: 0.95, H: [-0.45, 1.265, 1.500], eye: [-0.45, 1.945, 1.520], hub: [-0.45, 1.600, 1.960], R: 0.205, tilt: 52, R1: [0.52, 1.265, 1.50], tunnel: 0, rows: 1, fire: 0.05, noRear: 1, noMirror: 1, pitch: 8, beltZ: -0.50, grabs: [[1, 0.0], [-1, 0.10]], visW: 0.52, pz: 2.44, beltC: 0x2a2c2f,
    pal: { pil: 0x8d8f8e, pilB: 0x7b7d7c, head: 0xa3a5a2, doorUp: 0x4a4d50, doorMid: 0x6d7072, doorMidK: 0, doorLo: 0x5c5f61, side: 0x5c5f61, carpet: 0x2b2c2d, arm: 0x2f3133, armK: 0 },
    build(B, X) { const up = K(0x3a3d40, 0), lo = K(0x5a5d60, 0), bk = K(0x232527, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004, Y = by + 0.018;
      strip(B, X, up, () => [[z0 - 0.01, by], [2.66, Y], [2.54, Y + 0.010], [2.42, Y + 0.006], [2.385, Y - 0.018]], -0.95, 0.95, [0, 1, -0.3]);
      const lw = [[2.385, Y - 0.018], [2.392, Y - 0.10], [2.400, Y - 0.20], [2.440, Y - 0.30], [2.56, Y - 0.40]], lwC = [[2.385, Y - 0.018], [2.330, Y - 0.05], [2.300, Y - 0.17], [2.310, Y - 0.30], [2.45, Y - 0.40]]; strip(B, X, lo, mixP(lw, [[lwC, -0.20, 0.17, 0.04]]), -0.95, 0.95);
      hood(B, up, { x: -0.45, y: Y + 0.030, z0: 2.55, z1: 2.300, w: 0.480, h: 0.074, p: 0.42, q: 0.45, deep: 0.09 }); B.rb(bk, 0.455, 0.20, 0.06, 0.012, -0.45, Y - 0.060, 2.395, 0.42); meterBox(B, X, { x: -0.45, y: Y + 0.002, z: 2.345, tilt: 27, w: 0.390, h: 0.132, kind: "truck" });
      // 中央: 1 段目 音響と記録計、2 段目 空調、3 段目 灰皿と小物入れ
      B.add(sub((s) => { s.rb(K(0x111214, 11), 0.182, 0.053, 0.014, 0.003, 0.0, 0, 0); s.card("@radio", 0.172, 0.043, 0.0, 0, 0.0074); }), panel(0.0, Y - 0.072, 2.316, 13)); B.add(sub((s) => { s.rb(K(0x1a1c1e, 11), 0.182, 0.053, 0.014, 0.003, 0, 0, 0); s.card("@tacho", 0.172, 0.043, 0, 0, 0.0074); }), panel(0.0, Y - 0.130, 2.3025, 13));
      climate(B, panel(0, Y - 0.200, 2.300, 2), { kind: "dial", w: 0.230, h: 0.066, key: bk }); B.add(sub((s) => { s.rb(bk, 0.200, 0.045, 0.012, 0.004, 0, 0, 0); s.rb(K(0x8c9093, 3), 0.050, 0.008, 0.008, 0.003, 0, 0.004, 0.007); }), panel(0, Y - 0.262, 2.303, -4)); hazard(B, panel(-0.155, Y - 0.058, 2.322, 13), 0.026);
      for (const s of [-0.120, 0.120]) vent(B, panel(s * 0.9, Y - 0.026, 2.338, 40), 0.085, 0.030, { fr: bk }); for (const s of [-1, 1]) vent(B, panel(s * 0.765, Y - 0.062, 2.387, 5, -s * 6), 0.085, 0.060, { fr: bk });
      // 助手席側: 開いた棚と物入れ、上の伝票
      B.add(sub((s) => { s.box(DRK, 0.44, 0.075, 0.006, 0, 0, 0); s.rb(lo, 0.46, 0.016, 0.050, 0.006, 0, -0.044, 0.016); }), panel(0.47, Y - 0.070, 2.391, 4)); glovebox(B, X, 0.47, Y - 0.195, 2.398, 0.42, 0.12, 6, bk); B.add(sub((s) => { s.rb(K(0x5d4630, 11), 0.225, 0.005, 0.315, 0.002, 0, 0, 0); s.rb(K(0x9aa0a4, 3), 0.10, 0.014, 0.022, 0.004, 0, 0.008, -0.140); s.add(sub((q) => q.card("@clip", 0.20, 0.27, 0, 0, 0)), mtx(0, 0.0035, 0.012, -Math.PI / 2, Math.PI, 0)); }), mtx(0.40, Y + 0.017, 2.535, 0.03, 0.18, 0));
      kneeR(B, X, -0.755, Y - 0.145, 2.392, 6); B.rb(bk, 0.10, 0.026, 0.080, 0.008, -0.745, Y - 0.105, 2.37); cup(B, -0.745, Y - 0.091, 2.365, 0.035); B.rb(bk, 0.10, 0.026, 0.080, 0.008, 0.170, Y - 0.105, 2.29); cup(B, 0.170, Y - 0.091, 2.285, 0.035);
      // 変速: 計器盤の下の台から伸びる、倒せるレバー。左に駐車ブレーキ
      B.rb(lo, 0.17, 0.26, 0.20, 0.030, -0.085, Y - 0.43, 2.36); B.add(shifter("gate", { L: 0.150, boot: K(0x1c1d1f, 7), k: K(0x1c1d1f, 11) }), mtx(-0.115, Y - 0.315, 2.275, -0.50)); gate(B, panel(-0.035, Y - 0.345, 2.262, 20), 0.034, 0.095, bk); B.tube(bk, [[-0.135, X.fl + 0.12, 1.62], [-0.135, X.fl + 0.30, 1.74], [-0.135, X.fl + 0.36, 1.84]], 0.013, 0.04, 9, true);
      // 席: 運転席は体を支える形、真ん中と助手席はつながった 2 人用
      const c = { main: K(0x4a4d52, 1), side: K(0x36383c, 2), shell: K(0x3a3c3f, 0) }, c2 = { main: K(0x43464a, 2), side: K(0x36383c, 2), shell: K(0x3a3c3f, 0) }, st = { w: 0.510, bh: 0.620, len: 0.48, bol: 0.030, fl: X.fl, rec: 12, taper: 0.80, ct: 0.14 };
      seat(B, -0.45, 1.265, 1.50, Object.assign({ c, lever: 1, buckle: [0.27], pocket: 0 }, st)); seat(B, 0.53, 1.265, 1.50, Object.assign({}, st, { c: c2, w: 0.500, bol: 0.012, buckle: [-0.26], pocket: 0 }));
      pad(B, c2.main, { w: 0.360, l: 0.46, t: 0.14, r: 0.035, nu: 4, nv: 5 }, mtx(0.055, 1.270, 1.605, -0.10)); B.add(sub((s) => { pad(s, c2.shell, { w: 0.340, l: 0.440, t: 0.080, r: 0.022, nu: 3, nv: 3 }, mtx()); s.rb(K(0x2c2e30, 11), 0.27, 0.006, 0.31, 0.003, 0, 0.001, 0); cup(s, 0.11, 0.004, -0.12, 0.034); cup(s, -0.11, 0.004, -0.12, 0.034); s.rb(K(0xf0ead6, 11), 0.14, 0.004, 0.20, 0.001, 0.02, 0.006, 0.04, 0, 0.15); s.cyl(K(0x2b5fa8, 11), 0.004, 0.14, 0.09, 0.010, 0.05, Math.PI / 2, 0.3, 0, 8); }), mtx(0.055, 1.370, 1.560, -0.05));   // 真ん中の席の背を前に倒した机
      // 後ろの壁と暗い窓、上の棚
      { const z = X.z1 + 0.055, w = X.beltX(z), y0 = X.beltY(z), y1 = X.roofY(z + 0.1); B.box(K(0x8b8d8a, 6), w * 1.9, y1 - y0 + 0.03, 0.02, 0, (y0 + y1) / 2, z); B.rb(RUB, 1.02, 0.42, 0.016, 0.006, 0, y0 + 0.32, z + 0.012); B.box(K(0x1b2024, 4), 0.98, 0.38, 0.004, 0, y0 + 0.32, z + 0.021); }
      { const z = X.zr1 - 0.105, y = X.roofY(z), g = K(0x8f918e, 11); B.rb(g, 1.22, 0.018, 0.15, 0.008, 0, y - 0.090, z); B.rb(g, 1.22, 0.040, 0.018, 0.007, 0, y - 0.074, z - 0.070); for (const s of [-1, 0, 1]) B.box(K(0x7c7e7c, 11), 0.012, 0.070, 0.14, s * 0.60, y - 0.050, z); B.rb(K(0xc9b98f, 11), 0.30, 0.030, 0.12, 0.006, 0.32, y - 0.066, z); B.rb(K(0x3c5f8f, 11), 0.22, 0.024, 0.12, 0.005, -0.28, y - 0.069, z); }   // 頭上の棚（ガラスより 4cm 以上内側に収める）
      for (const s of [1, -1]) { doorTrim(B, X, s, 1.42, 2.62, { y: 1.300, main: s < 0, hk: bk, arm: -0.22, spk: 1 }); const x = X.sideAt(2.50, 0.3)[0] - 0.055; B.tube(bk, [[s * (x + 0.02), 1.62, 2.63], [s * (x - 0.02), 1.66, 2.615], [s * (x - 0.050), 1.95, 2.525], [s * (x - 0.02), 2.00, 2.505]], 0.014, 0.03, 9); }   // 乗り込む時の縦の握り
      mats(B, X, 0x1f2021, [[-0.45, 2.12, 0.50, 0.46], [0.50, 2.12, 0.60, 0.46]]);
      X.wheel = { R: 0.205, r: 0.0165, rim: 0x202224, rimK: 11, spokes: [[0, 0.070, 0.044], [180, 0.070, 0.044], [250, 0.036, 0.030], [290, 0.036, 0.030]], pw: 0.170, ph: 0.130, sw: 1 }; X.col = { key: 1 }; },
  };

  /* ---- タクシー（背の高いタクシー専用車の形）: 前は黒の仕事場、後ろは茶色の客室 ---- */
  TYPES.taxi = { floor: 0.31, H: [-0.36, 0.550, -0.15], eye: [-0.36, 1.275, -0.120], hub: [-0.36, 0.905, 0.420], R: 0.184, tilt: 26, R1: [0.36, 0.560, -1.185], tunnel: 0, rows: 2, grabs: [[1, -0.92], [-1, -0.92]], noCam: 0, beltZ: -0.06,
    pal: { pil: 0xb7ae9f, pilB: 0x33302d, head: 0xc9c0b1, grab: 0xd9a81e, doorUp: 0x1f2022, doorMid: 0x2a2b2d, doorMidK: 0, doorLo: 0x222325, side: 0x4a3a2e, carpet: 0x2a2826, arm: 0x26272a, back: { doorUp: 0x3f3027, doorMid: 0x6a4b36, doorMidK: 2, doorLo: 0x46362b } },
    build(B, X) { const up = K(0x1e1f21, 0), lo = K(0x27282b, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004, ye = K(0xe0b01c, 11), br = 0x6b4b35;
      strip(B, X, up, () => [[z0 - 0.01, by], [0.96, by + 0.012], [0.86, by + 0.016], [0.755, by + 0.012], [0.720, by - 0.004], [0.708, by - 0.022]], -0.9, 0.9, [0, 1, -0.3]);
      const lw = [[0.708, by - 0.022], [0.712, by - 0.080], [0.704, by - 0.110], [0.708, by - 0.170], [0.716, by - 0.26], [0.745, by - 0.36], [0.86, by - 0.48]], lwC = [[0.708, by - 0.022], [0.672, by - 0.050], [0.655, by - 0.110], [0.652, by - 0.200], [0.665, by - 0.30], [0.700, by - 0.37], [0.82, by - 0.48]]; strip(B, X, lo, mixP(lw, [[lwC, -0.145, 0.145, 0.02]]), -0.9, 0.9);
      hood(B, up, { x: -0.36, y: by - 0.012, z0: 0.92, z1: 0.652, w: 0.370, h: 0.060, p: 0.42, q: 0.5 }); meterBox(B, X, { x: -0.36, y: by - 0.077, z: 0.686, tilt: 15, w: 0.290, h: 0.108, kind: "taxi" });
      // 中央: 上から 吹き出し口、配車の画面、空調、変速
      for (const s of [-1, 1]) vent(B, panel(s * 0.070, by - 0.024, 0.690, 28), 0.110, 0.030, { fr: K(0x3a3c3f, 11) }); screenBox(B, X, { x: 0, y: by - 0.106, z: 0.650, tilt: 6, w: 0.200, h: 0.112, keys: 5 }); climate(B, panel(0.030, by - 0.214, 0.6475, 2), { kind: "auto", w: 0.180, h: 0.062 }); hazard(B, panel(-0.560, by - 0.050, 0.708, 6), 0.028);
      gate(B, panel(-0.100, by - 0.232, 0.648, 4), 0.046, 0.125); B.add(shifter("panel", {}), mtx(-0.106, by - 0.215, 0.648)); B.add(sub((s) => { s.box(DRK, 0.17, 0.055, 0.004, 0, 0, 0); s.rb(K(0x34363a, 11), 0.17, 0.010, 0.03, 0.003, 0, -0.030, 0.010); }), panel(0.030, by - 0.290, 0.662, -4));
      for (const s of [-1, 1]) vent(B, panel(s * 0.690, by - 0.055, 0.710, 4, -s * 6), 0.090, 0.058, { fr: K(0x3a3c3f, 11) }); glovebox(B, X, 0.42, by - 0.200, 0.709, 0.38, 0.15, 3); kneeR(B, X, -0.625, by - 0.135, 0.705, 4);
      // 料金の表示器（計器盤の上、真ん中より助手席寄り。後ろの席からも読める）
      { const M = panel(-0.075, by + 0.066, 0.775, 6, 0); B.add(sub((s) => { s.rb(K(0x17181a, 11), 0.196, 0.082, 0.052, 0.008, 0, 0, -0.027); s.rb(BLK, 0.184, 0.062, 0.006, 0.003, 0, 0.007, 0.000); for (let i = 0; i < 5; i++) s.rb(K([0x2f7d4a, 0xb8362c, 0xc9c9c4, 0xc9c9c4, 0x3a62a0][i], 11), 0.028, 0.0095, 0.006, 0.002, -0.066 + i * 0.033, -0.0325, 0.001); s.rb(K(0x1f2123, 11), 0.05, 0.030, 0.04, 0.006, 0, -0.052, -0.024); }), M); (X.live = X.live || []).push({ id: "fare", M: M.clone().multiply(mtx(0, 0.007, 0.0034)), w: 0.178, h: 0.056 }); }
      // 窓の外に向いた「空車」の表示器（中からは裏が見える）
      { const M = mtx(0.430, by + 0.075, 0.850, -0.10, 0, 0); B.add(sub((s) => { s.rb(K(0x16171a, 11), 0.250, 0.088, 0.030, 0.007, 0, 0, 0); s.rb(BLK, 0.232, 0.070, 0.004, 0.002, 0, 0, 0.0145); s.box(K(0x2a2c2f, 11), 0.05, 0.035, 0.03, 0, -0.055, 0); for (let i = 0; i < 5; i++) s.box(DRK, 0.16, 0.003, 0.001, 0, -0.024 + i * 0.012, -0.0155); }), M); (X.live).push({ id: "super", M: M.clone().multiply(mtx(0, 0, 0.0168)), w: 0.224, h: 0.063 }); }
      // 乗務員証（後ろの席に向けて、助手席の前）
      B.add(sub((s) => { s.rb(K(0x202225, 11), 0.150, 0.108, 0.010, 0.004, 0, 0, -0.006); s.card("@idcard", 0.138, 0.097, 0, 0, 0.0002); }), panel(0.640, by + 0.066, 0.800, 8, -10));
      // 無線の受話器とコード、支払いの端末、領収書の印字機
      B.add(sub((s) => { s.rb(K(0x1a1b1d, 11), 0.052, 0.075, 0.030, 0.010, 0, 0, 0.012); s.box(K(0x3c3f43, 10), 0.036, 0.030, 0.001, 0, 0.014, 0.0275); }), panel(-0.128, by - 0.110, 0.640, 6)); { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = i * 1.25; p.push([-0.128 + 0.05 * t + Math.cos(a) * 0.006, by - 0.150 - Math.sin(t * Math.PI) * 0.10, 0.625 + Math.sin(a) * 0.006 + 0.01 * t]); } B.tube(K(0x141516, 7), p, 0.0022, 0, 4); }
      const f = X.fl; B.rb(lo, 0.200, 0.230, 0.440, 0.020, 0, f + 0.115, 0.18); cup(B, 0.045, f + 0.231, 0.33, 0.035); cup(B, -0.045, f + 0.231, 0.33, 0.035); B.rb(K(0x17181a, 11), 0.150, 0.050, 0.110, 0.008, 0, f + 0.255, 0.215); B.box(K(0xf4f2ea, 11), 0.060, 0.001, 0.040, 0, f + 0.2835, 0.165);
      { const M = mtx(0.050, f + 0.330, 0.020, -0.85, 0, 0); B.add(sub((s) => { s.rb(K(0x1a1c1f, 11), 0.088, 0.170, 0.030, 0.008, 0, 0, 0); s.add(sub((q) => q.card("@pay", 0.074, 0.107, 0, 0.018, 0)), mtx(0, 0, -0.0158, 0, Math.PI, 0)); s.rb(K(0x2f3236, 11), 0.060, 0.030, 0.004, 0.002, 0, -0.058, -0.016); }), M); B.tube(K(0x2a2c2f, 11), [[0.05, f + 0.23, 0.03], [0.05, f + 0.30, 0.03]], 0.010, 0, 8); }
      // 前の席（布）。頭あてに白い布の覆い
      const c = { main: K(0x2f3134, 1), side: K(0x232427, 2), shell: K(0x2a2623, 0) }, st = { c, w: 0.500, bh: 0.610, len: 0.49, bol: 0.028, fl: f, rec: 18, taper: 0.80, ct: 0.14 }; seat(B, -0.36, 0.550, -0.15, Object.assign({ lever: -1, buckle: [0.265], pocket: 0 }, st)); seat(B, 0.36, 0.550, -0.15, Object.assign({}, st, { c: Object.assign({}, c, { main: K(0x2f3134, 2) }), buckle: [-0.265], pocket: 0 }));
      for (const s of [-1, 1]) { const HM = mtx(s * 0.36, 0.530, -0.272, -14.4 * D2R, 0, 0).multiply(mtx(0, 0.610 + 0.035 + 0.0825, 0.010, 0.06, 0, 0)); B.add(sub((q) => { pad(q, K(0xd4d2ca, 1), { w: 0.262, l: 0.172, t: 0.05, r: 0.036, nu: 4, nv: 3 }, mtx(0, 0.006, 0.047, Math.PI / 2)); pad(q, K(0xd4d2ca, 1), { w: 0.262, l: 0.172, t: 0.05, r: 0.042, nu: 4, nv: 3 }, mtx(0, 0.006, -0.052, -Math.PI / 2)); }), HM); }
      // 後ろの席: 茶色の合成皮革、3 人掛け
      const cr = { main: K(br, 2), side: K(0x5a3f2d, 2), shell: K(0x3a2d25, 0), head: K(br, 2) }; seat(B, 0, 0.560, -1.185, { c: cr, w: 1.340, len: 0.490, bh: 0.600, div: 3, heads: [-0.42, 0, 0.42], hh: 0.14, hUp: -0.02, fl: f, base: 0, rec: 22, taper: 0.95, ct: 0.13, buckle: [-0.12, 0.12, 0.18], pocket: 0 }); B.box(K(0x3a2d25, 0), 1.30, 0.17, 0.02, 0, f + 0.085, -0.860);
      for (const x of [-0.42, 0, 0.42]) B.add(sub((q) => { pad(q, K(0xd4d2ca, 1), { w: 0.262, l: 0.148, t: 0.03, r: 0.036, nu: 4, nv: 3 }, mtx(0, 0.006, 0.047, Math.PI / 2)); }), mtx(x, 0.540, -1.307, -17.6 * D2R, 0, 0).multiply(mtx(0, 0.600 + 0.035 + 0.07 - 0.02, 0.012, 0.06, 0, 0)));
      // 運転席の後ろの透明な仕切りの枠（板は別に描く）
      { const zq = -0.505, x0 = -0.655, x1 = -0.075, y0 = 0.94, y1 = X.roofY(zq) - 0.10, k = K(0x8d9296, 3); B.tube(k, [[x0, y0, zq], [x0 + 0.02, y1, zq - 0.03], [x1, y1, zq - 0.03], [x1, y0, zq], [x0, y0, zq]], 0.0065, 0.03, 8); for(const [x, z] of [[x0 + 0.05, zq - 0.03], [x1 - 0.04, zq - 0.03]]) B.tube(k, [[x, y1, z], [x, X.ceil(x, z) + 0.004, z]], 0.0065, 0, 8); for (const x of [-0.52, -0.20]) B.rb(K(0x2a2c2f, 11), 0.05, 0.075, 0.075, 0.010, x, y0 - 0.012, zq + 0.030); X.acryl = { p: [[x0, y0, zq], [x1, y0, zq], [x1, y1, zq - 0.03], [x0 + 0.02, y1, zq - 0.03]] }; B.add(sub((s) => s.card("@farelist", 0.200, 0.090, 0, 0, 0)), mtx(-0.36, 1.02, -0.514, 0, Math.PI, 0)); }
      // 助手席の背: 案内の画面とお知らせ、傘と荷物のかぎ
      { const bk = (u, along, off) => mtx(0.36, 0.550, -0.15).multiply(mtx(0, -0.020, -0.122, -14.4 * D2R)).multiply(mtx(u, along, -0.146 - (off || 0), 0, Math.PI, 0)); B.add(sub((s) => { s.rb(K(0x17181a, 11), 0.262, 0.172, 0.018, 0.007, 0, 0, 0.004); s.card("@tablet", 0.240, 0.150, 0, 0, 0.0135); s.rb(K(0x2a2c2f, 11), 0.08, 0.05, 0.03, 0.006, 0, 0, -0.01); }), bk(0, 0.475)); B.add(sub((s) => s.card("@notice", 0.190, 0.135, 0, 0, 0.002)), bk(0, 0.280)); B.add(sub((s) => { for (const x of [-0.17, 0.17]) { s.rb(K(0x2a2c2f, 11), 0.030, 0.040, 0.014, 0.005, x, 0, 0.006); s.tube(K(0x2a2c2f, 11), [[x, 0, 0.012], [x, -0.012, 0.034], [x, 0.006, 0.040]], 0.004, 0.008, 6, true); } }), bk(0, 0.375)); }
      // 黄色い握り: 前後のドアの間の柱、後ろの引き戸、運転席の背
      for (const s of [1, -1]) { pilGrip(B, X, s, ye, 0.10, 0.66, 0.0135); }
      B.tube(ye, [[0.23, 1.070, -0.440], [0.23, 1.115, -0.500], [0.49, 1.115, -0.500], [0.49, 1.070, -0.440]], 0.011, 0.03, 9);
      // 天井: 後ろへ風を送る送風機、後ろの室内灯
      { const z = -0.52, y = X.roofY(z); B.add(sub((q) => { q.rb(K(0xb9b0a1, 11), 0.52, 0.055, 0.21, 0.024, 0, 0, 0); q.rb(DRK, 0.42, 0.032, 0.006, 0.003, 0, -0.004, -0.104); for (let i = 0; i < 9; i++) q.box(K(0x6d6860, 11), 0.006, 0.030, 0.006, -0.18 + i * 0.045, -0.004, -0.106); q.box(K(0x86b7e8, 8), 0.012, 0.004, 0.001, 0.225, 0.006, -0.1055); }), mtx(0, y - 0.030, z)); }
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.04, 0.88, { y: 0.810, main: s < 0, hk: K(0x3c3e41, 11) }); X.pal = Object.assign({}, X.pal, { arm: 0x6a4b36, armK: 2, doorLo: 0x46362b, pocket: 0x46362b }); doorTrim(B, X, s, -1.10, -0.10, { y: 0.810, hk: ye, arm: -0.12, spk: 0 }); X.pal = TYPES.taxi.pal; }
      B.add(sub((s) => s.card("@seat", 0.150, 0.056, 0, 0, 0)), mtx(X.sideAt(-0.30, 0.1)[0] - 0.030, 1.135, -0.36, 0.10, -Math.PI / 2, 0));   // 左の窓の下の「シートベルト」の札
      mats(B, X, 0x232425, [[-0.36, 0.44, 0.42, 0.48], [0.36, 0.44, 0.42, 0.48]]); B.rb(K(0x4a4643, 7), 1.18, 0.012, 0.60, 0.005, 0, f + 0.008, -0.66); for (let i = 0; i < 9; i++) B.box(K(0x3a3734, 7), 1.14, 0.003, 0.010, 0, f + 0.015, -0.42 - i * 0.06); for (const s of [1, -1]) B.box(ye, 0.028, 0.006, 0.78, s * (X.inX(-0.58, f) - 0.030), f + 0.018, -0.58);   // 乗り降りの縁の黄色い線
      X.wheel = { R: 0.184, r: 0.0160, rim: 0x1c1d1f, rimK: 11, spokes: [[-8, 0.056, 0.036], [188, 0.056, 0.036], [270, 0.052, 0.044]], sw: 1, pw: 0.150, ph: 0.120 }; X.col = { key: 1 }; },
  };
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
  /* ================= 組み立て ================= */
  const AW = 1024, AH = 512, AT = { "lcd:ac": [0, 0, 256, 64], haz: [260, 0, 64, 56], prnd: [330, 0, 52, 260], shaken: [390, 0, 120, 120], tenken: [514, 0, 120, 120], radio: [640, 0, 336, 84], etc: [640, 90, 160, 40], idcard: [0, 70, 256, 180], notice: [390, 130, 240, 170], pay: [640, 136, 180, 260], tablet: [0, 256, 384, 240], fuel: [830, 90, 60, 60], tacho: [830, 156, 180, 50], clip: [830, 212, 180, 240], seat: [390, 306, 240, 90], farelist: [390, 400, 240, 108] };
  const DONE = {};
  const isType = (n) => !!TYPES[n];
  // 1 車種ぶんの形。1 回だけ作って使い回す
  function build(name, S, P) {
    if (DONE[name]) return DONE[name]; const T = Object.assign({ yaw: 0 }, TYPES[name]); const X = frame(S, P, T), B = Bld();
    shell(B, X); T.build(B, X); overhead(B, X); stickers(B, X); footrest(B, X); for (const s of [-1, 1]) belt(B, X, s, (T.beltZ === undefined ? (T.seams || S.gh.seams)[1] : T.beltZ) + X.zo - 0.02);
    const E = envOf(X), W = wheel(X.wheel), hubM = panel(T.hub[0], T.hub[1], T.hub[2], T.tilt), colB = Bld(); colB.add(column(X.col), hubM); B.add(colB);
    const mir = T.noMirror ? null : mirror(X), ped = pedals(X);
    return DONE[name] = { T, X, E, B, W, hubM, mir, ped, name };
  }
  /* ================= 絵 =================
     どれもここで描いた物。運賃の表は、遊びの中で実際に使う運賃（app が FARE に入れる）から書く */
  let FARE = { base: 700, baseM: 1100, step: 100, stepM: 250, night: 1.2 };
  const yen = (n) => Math.round(n).toLocaleString("ja-JP") + "円";
  function drawAtlas(g) {
    g.fillStyle = "#888"; g.fillRect(0, 0, AW, AH); const at = (k, f) => { const [x, y, w, h] = AT[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, bg = (w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
    at("lcd:ac", (w, h) => { bg(w, h, "#07090b"); txt(g, "24.0", 62, 34, 40, "#cfe6ef"); txt(g, "°C", 118, 26, 20, "#cfe6ef"); txt(g, "AUTO", 170, 18, 17, "#8fd0a0"); txt(g, "A/C", 172, 46, 17, "#e0b060"); g.fillStyle = "#9fc4d4"; for (let i = 0; i < 6; i++) g.fillRect(208 + i * 7, 48 - i * 5, 5, 6 + i * 5); });
    at("haz", (w, h) => { bg(w, h, "#1c1e20"); g.strokeStyle = "#d8402e"; g.lineJoin = "round"; for (const [s, l] of [[1, 5], [0.55, 4]]) { g.lineWidth = l; g.beginPath(); const c = h * 0.60; g.moveTo(w / 2, c - 24 * s); g.lineTo(w / 2 + 25 * s, c + 16 * s); g.lineTo(w / 2 - 25 * s, c + 16 * s); g.closePath(); g.stroke(); } });
    at("prnd", (w, h) => { bg(w, h, "#101214"); ["P", "R", "N", "D", "B"].forEach((t, i) => txt(g, t, w / 2, h * (i + 0.5) / 5 + 2, 36, i === 3 ? "#ffb35a" : "#e2e5e2")); });
    // 車検の印の裏（車内側）: 満了の年月。点検の丸い印
    at("shaken", (w, h) => { bg(w, h, "#e9eef0"); g.fillStyle = "#3f78b8"; g.fillRect(0, 0, w, 24); txt(g, "自動車検査証の", w / 2, 13, 13, "#fff"); txt(g, "有効期間の満了する日", w / 2, 37, 11, "#26323c"); txt(g, "令和 10 年", w / 2, 60, 19, "#1d2730"); txt(g, "6 月 14 日", w / 2, 88, 21, "#1d2730"); });
    at("tenken", (w, h) => { bg(w, h, "#dfe6ea"); g.fillStyle = "#e9edf0"; g.beginPath(); g.arc(w / 2, h / 2, 56, 0, 7); g.fill(); g.strokeStyle = "#5f7f98"; g.lineWidth = 4; g.stroke(); txt(g, "次の点検", w / 2, 40, 16, "#26323c"); txt(g, "10 年 6 月", w / 2, 66, 18, "#1d2730"); });
    at("radio", (w, h) => { bg(w, h, "#131517"); g.fillStyle = "#0a0b0c"; g.fillRect(52, 6, 150, 7); g.fillStyle = "#1d3a2a"; rrect(g, 52, 20, 150, 38, 4); g.fill(); txt(g, "FM  76.8", 127, 40, 25, "#9be8b0"); for (let i = 0; i < 6; i++) { g.fillStyle = "#33383c"; rrect(g, 50 + i * 26, 64, 23, 14, 3); g.fill(); txt(g, String(i + 1), 61 + i * 26, 72, 11, "#dfe3e0"); } for (let i = 0; i < 3; i++) { g.fillStyle = "#33383c"; rrect(g, 6, 10 + i * 24, 38, 19, 3); g.fill(); txt(g, ["電源", "選局", "CD"][i], 25, 20 + i * 24, 12, "#dfe3e0"); } g.fillStyle = "#2a2e31"; g.beginPath(); g.arc(300, h / 2, 30, 0, 7); g.fill(); g.fillStyle = "#33383c"; rrect(g, 212, 12, 46, 24, 3); g.fill(); rrect(g, 212, 46, 46, 24, 3); g.fill(); txt(g, "∧", 235, 25, 15, "#dfe3e0"); txt(g, "∨", 235, 59, 15, "#dfe3e0"); });
    at("etc", (w, h) => { bg(w, h, "#17191b"); txt(g, "ETC", 40, 21, 24, "#cfd4d6"); g.fillStyle = "#0c0d0e"; g.fillRect(76, 16, 76, 8); });
    // 乗務員証: 顔は輪郭だけの絵、名前は架空
    at("idcard", (w, h) => { bg(w, h, "#f3f1e8"); g.fillStyle = "#2e5a94"; g.fillRect(0, 0, w, 34); txt(g, "乗務員証", w / 2, 18, 22, "#fff"); g.fillStyle = "#c9d4dc"; g.fillRect(12, 46, 74, 92); g.fillStyle = "#3a3f45"; g.beginPath(); g.arc(49, 82, 19, 0, 7); g.fill(); g.beginPath(); g.ellipse(49, 140, 33, 30, 0, Math.PI, 0); g.fill(); g.fillStyle = "#e2c3a4"; g.beginPath(); g.arc(49, 87, 15, 0, 7); g.fill(); txt(g, "氏名", 100, 60, 14, "#5a636b", "left"); txt(g, "桃山 晴夫", 100, 84, 25, "#1c2329", "left"); txt(g, "登録 第 1207 号", 100, 116, 15, "#2a3238", "left"); txt(g, "安全運転でお送りします", w / 2, 160, 16, "#2e5a94"); });
    at("notice", (w, h) => { bg(w, h, "#fbfaf4"); g.fillStyle = "#1f7a5a"; g.fillRect(0, 0, w, 30); txt(g, "お客さまへ", w / 2, 16, 19, "#fff"); ["後ろの席もシートベルトを", "お締めください", "車内は禁煙です", "お忘れ物にご注意ください"].forEach((t, i) => { if (i !== 1) { g.fillStyle = "#1f7a5a"; g.beginPath(); g.arc(16, 50 + i * 24, 4, 0, 7); g.fill(); } txt(g, t, 28, 51 + i * 24, 15.5, "#23292e", "left", "bold", 200); }); g.strokeStyle = "#b8342a"; g.lineWidth = 5; g.beginPath(); g.arc(204, 146, 15, 0, 7); g.stroke(); g.fillStyle = "#444"; g.fillRect(192, 143, 22, 6); g.beginPath(); g.moveTo(194, 136); g.lineTo(214, 156); g.stroke(); });
    at("pay", (w, h) => { bg(w, h, "#101b2a"); g.fillStyle = "#1c6ea8"; g.fillRect(0, 0, w, 40); txt(g, "お支払い", w / 2, 21, 24, "#fff"); ["交通系 IC", "クレジットカード", "スマホ決済", "現金"].forEach((t, i) => { g.fillStyle = ["#2f8a55", "#3a5f9c", "#a8503a", "#6b6f73"][i]; rrect(g, 12, 54 + i * 42, w - 24, 34, 6); g.fill(); txt(g, t, w / 2, 72 + i * 42, 18, "#fff"); }); txt(g, "カードをかざしてください", w / 2, 238, 13.5, "#bcd2e4"); });
    at("tablet", (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#1c3b63"); q.addColorStop(1, "#0f2038"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = "#f0a53a"; g.beginPath(); g.arc(304, 74, 30, 0, 7); g.fill(); g.fillStyle = "#23405f"; for (const [x, y, ww, hh] of [[210, 120, 34, 74], [250, 96, 26, 98], [282, 130, 42, 64], [330, 110, 28, 84]]) g.fillRect(x, y, ww, hh); g.fillStyle = "#2c6a4c"; g.fillRect(0, 194, w, 46); txt(g, "ようこそ 岡山へ", 24, 46, 30, "#fff", "left"); txt(g, "シートベルトを", 24, 96, 21, "#ffd98a", "left"); txt(g, "お締めください", 24, 124, 21, "#ffd98a", "left"); txt(g, "運賃は前のメーターに出ます", 24, 218, 18, "#fff", "left"); });
    at("fuel", (w, h) => { bg(w, h, "#0b0c0d"); g.fillStyle = "#e6e8e4"; g.fillRect(16, 14, 20, 32); g.fillStyle = "#0b0c0d"; g.fillRect(20, 18, 12, 9); g.fillStyle = "#e6e8e4"; g.fillRect(12, 46, 28, 4); });
    at("tacho", (w, h) => { bg(w, h, "#15181a"); g.fillStyle = "#b9d6a8"; g.fillRect(10, 8, 96, 26); txt(g, "運行 記録中", 58, 22, 15, "#1c2a1a", "center", "bold", 90); for (let i = 0; i < 3; i++) { g.fillStyle = i === 2 ? "#c0392b" : "#50585c"; rrect(g, 114 + i * 21, 10, 17, 22, 3); g.fill(); } });
    at("clip", (w, h) => { bg(w, h, "#b9b7ae"); txt(g, "配送伝票", w / 2, 20, 21, "#20262b"); g.strokeStyle = "#4a5055"; g.lineWidth = 1.5; for (let i = 0; i < 8; i++) { g.strokeRect(10, 38 + i * 24, 26, 24); g.strokeRect(36, 38 + i * 24, 96, 24); g.strokeRect(132, 38 + i * 24, 38, 24); txt(g, String(i + 1), 23, 51 + i * 24, 13, "#20262b"); g.fillStyle = "#777b7d"; g.fillRect(42, 47 + i * 24, 40 + (i * 37) % 44, 5); if (i < 3) txt(g, "済", 151, 51 + i * 24, 15, "#b03a2e"); } });
    at("seat", (w, h) => { bg(w, h, "#f2c81a"); txt(g, "シートベルト着用", w / 2, 32, 26, "#1b1d20", "center", "bold", 220); txt(g, "ドアは運転手が開けます", w / 2, 66, 18, "#1b1d20", "center", "bold", 220); });
    at("farelist", (w, h) => { bg(w, h, "#fbfaf4"); g.fillStyle = "#8a2f2a"; g.fillRect(0, 0, w, 26); txt(g, "運賃のご案内", w / 2, 14, 17, "#fff"); const F = FARE; txt(g, "初乗り " + (F.baseM / 1000).toFixed(1) + "km まで", 12, 42, 14, "#23292e", "left"); txt(g, yen(F.base), w - 12, 42, 16, "#23292e", "right"); txt(g, "その後 " + F.stepM + "m ごと", 12, 64, 14, "#23292e", "left"); txt(g, yen(F.step), w - 12, 64, 16, "#23292e", "right"); txt(g, "深夜・早朝（22〜5時）" + Math.round((F.night - 1) * 10) + "割増", 12, 88, 13.5, "#8a2f2a", "left"); });
  }
  const cvs = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  let atlasT = null, grainT = null, atlasC = null;
  // 画面に出る明るさは「色 × 光」。暗い所がつぶれないよう、絵は描いた色のまま使う
  function atlas() { if (!atlasT) { atlasC = cvs(AW, AH); drawAtlas(atlasC.getContext("2d")); atlasT = new THREE.CanvasTexture(atlasC); atlasT.encoding = THREE.LinearEncoding; atlasT.anisotropy = 4; } return atlasT; }
  // 質感の絵: 赤 = 革・樹脂のしぼ、緑 = 織り目、青 = 起毛（カーペット・天井）
  function grain() { if (grainT) return grainT; const n = 256, c = cvs(n, n), g = c.getContext("2d"), im = g.createImageData ? g.createImageData(n, n) : null; if (!im) return grainT = new THREE.Texture(); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, m = 22, P = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) P.push([(i + 0.15 + rnd() * 0.7) / m, (j + 0.15 + rnd() * 0.7) / m]);
    const N = new Float32Array(n * n); for (let i = 0; i < n * n; i++) N[i] = rnd();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, ci = Math.floor(u * m), cj = Math.floor(v * m); let a = 9, b = 9; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = P[((cj + dj + m) % m) * m + (ci + di + m) % m]; let dx = Math.abs(q[0] - u), dy = Math.abs(q[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy) * m; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const e = ss(0.02, 0.34, b - a), wx = (x >> 2) + (y >> 2), th = 0.5 + 0.5 * Math.cos((x % 4 - 1.5) * 1.3) * ((wx & 1) ? 1 : 0.45), k = (y * n + x), av = (N[k] + N[(k + 1) % (n * n)] + N[(k + n) % (n * n)] + N[(k + n + 1) % (n * n)]) / 4; im.data[k * 4] = 255 * e; im.data[k * 4 + 1] = 255 * clamp(th * 0.75 + N[k] * 0.25, 0, 1); im.data[k * 4 + 2] = 255 * clamp(0.5 + (av - 0.5) * 2.4, 0, 1); im.data[k * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); grainT = new THREE.CanvasTexture(c); grainT.wrapS = grainT.wrapT = THREE.RepeatWrapping; grainT.encoding = THREE.LinearEncoding; grainT.anisotropy = 4; return grainT; }

  /* ================= 材質 =================
     1 台ぶんの全部の部品を 1 つの材質で描く。光は、窓から見える空と地面（点ごとに計算ずみ）、窓から差す日光（窓の形と建物の影）、夜の計器の明かり、室内灯 */
  const GL_OPEN = `
uniform vec4 uE0, uE1, uE2, uE3, uE4, uE5; uniform vec3 uEw;   // uE0: bx by tx ty / uE1: ry z0 y0 zr1 / uE2: z1 y1 zr2 rear / uE3..5: 横の窓
float cgOpen(vec3 p, vec3 d, float s){
  float t = 1e9; int k = 0; float tu = (uE0.x - uE0.z) / (uE0.w - uE0.y), nx = d.x > 0.0 ? 1.0 : -1.0, q, q0;
  q0 = nx * d.x + tu * d.y; if(q0 > 1e-4){ q = (uE0.x + tu * uE0.y - (nx * p.x + tu * p.y)) / q0; if(q < t){ t = q; k = 1; } }
  if(d.y > 1e-4){ q = (uE1.x - p.y) / d.y; if(q < t){ t = q; k = 2; } }
  vec2 n = vec2(uE1.y - uE1.w, uE1.x - uE1.z); q0 = dot(n, d.yz); if(q0 > 1e-5){ q = dot(n, vec2(uE1.z, uE1.y) - p.yz) / q0; if(q < t){ t = q; k = 3; } }
  n = vec2(uE2.z - uE2.x, uE2.y - uE1.x); q0 = dot(n, d.yz); if(q0 > 1e-5){ q = dot(n, vec2(uE2.y, uE2.x) - p.yz) / q0; if(q < t){ t = q; k = 4; } }
  if(k == 0 || k == 2) return 0.0;
  vec3 h = p + d * t; float e = 0.02 + s * 0.12;
  if(k == 1){ float f = (h.y - uE0.y - uEw.x * h.z) / (uE0.w - uE0.y), r = 0.0; float a = smoothstep(0.05 - e, 0.05 + e, f) * (1.0 - smoothstep(0.96 - e, 0.96 + e, f));
    for(int i = 0; i < 3; i++){ vec4 w = i == 0 ? uE3 : i == 1 ? uE4 : uE5; r = max(r, smoothstep(-e, e, h.z - mix(w.x, w.y, f)) * smoothstep(-e, e, mix(w.z, w.w, f) - h.z)); } return a * r; }
  if(k == 3) return smoothstep(-e, e, h.y - uE1.z - 0.02) * smoothstep(-e, e, uE1.x - 0.035 - h.y) * smoothstep(-e, e, uE0.x * 0.93 - abs(h.x));
  return uE2.w * smoothstep(-e, e, h.y - uE2.y - 0.03) * smoothstep(-e, e, uE1.x - 0.035 - h.y) * smoothstep(-e, e, uE0.x * 0.80 - abs(h.x)); }`;
  function material(E, shared) {
    const m = new THREE.MeshPhongMaterial({ color: 0xffffff }), U = { uToCar: { value: new THREE.Matrix4() } }; for (const k in shared) U[k] = shared[k]; m.userData.U = U; m.userData.noPBR = true; m.name = "carInterior"; m.defines = { NO_SNOW: "" }; if (m.extensions) m.extensions.derivatives = true;
    m.onBeforeCompile = (sh) => { for (const k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aC; attribute vec2 aT; attribute vec4 aL; varying vec4 cC; varying vec2 cT; varying vec3 cL; varying vec3 cP; varying vec3 cN; uniform mat4 uToCar;").replace("#include <begin_vertex>", "#include <begin_vertex>\n cC = vec4(aC.rgb / 255.0, aC.a); cT = aT; cL = aL.xyz; cP = (uToCar * vec4(position, 1.0)).xyz; cN = mat3(uToCar) * normal;");
      let f = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec4 cC; varying vec2 cT; varying vec3 cL; varying vec3 cP; varying vec3 cN;
uniform sampler2D uGr; uniform sampler2D uAt; uniform vec3 uEye; uniform vec3 uSun; uniform vec4 uNt; uniform vec4 uDome; uniform float uShBias; uniform float uAge; uniform float uGain;
${GL_OPEN}`);
      for (const k of ["lights_phong_fragment", "lights_fragment_begin", "lights_fragment_maps", "lights_fragment_end", "aomap_fragment", "envmap_fragment", "specularmap_fragment", "normal_fragment_maps", "emissivemap_fragment"]) f = f.replace("#include <" + k + ">", "");
      f = f.replace("vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;", "vec3 outgoingLight = vec3(0.0);")
        .replace("gl_FragColor = vec4( outgoingLight, diffuseColor.a );", `{
  float k = floor(cC.a + 0.5); vec3 N = normalize(cN), N0 = N, V = uEye - cP; float dist = length(V); V /= max(dist, 1e-4); vec3 c = cC.rgb; float emi = 0.0;
  vec3 A = abs(N); vec2 uv = A.y > A.x && A.y > A.z ? cP.xz : A.x > A.z ? cP.zy : cP.xy; float near = 1.0 - smoothstep(0.9, 2.4, dist);
  // 質感ごとの細かい模様・つや（gl: 正面からの映り込み、ro: ぼけ）
  float gl = 0.045, ro = 0.75, sf = 0.8;
  if(k < 0.5){ vec2 q = uv * 13.0; float h = texture2D(uGr, q).r; c *= mix(1.0, 0.86 + 0.20 * h, near); if(near > 0.01){ vec2 dh = vec2(texture2D(uGr, q + vec2(0.006, 0.0)).r - h, texture2D(uGr, q + vec2(0.0, 0.006)).r - h) * near * 0.35; N = normalize(N + (A.y > A.x && A.y > A.z ? vec3(-dh.x, 0.0, -dh.y) : A.x > A.z ? vec3(0.0, -dh.y, -dh.x) : vec3(-dh.x, -dh.y, 0.0))); } }
  else if(k < 1.5){ float w = texture2D(uGr, uv * 7.0).g, b = texture2D(uGr, uv * 1.7).b; float lt = 1.0 - 0.8 * smoothstep(0.35, 0.62, dot(c, vec3(0.3333))); c *= mix(1.0, 0.62 + 0.62 * w, max(near, 0.35) * lt) * (1.0 + (0.10 * b - 0.05) * lt); gl = 0.0; float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0); c *= 1.0 + 0.5 * rim; }
  else if(k < 2.5){ vec2 q = uv * 14.0; float h = texture2D(uGr, q).r; c *= mix(1.0, 0.92 + 0.10 * h, near); if(near > 0.01){ vec2 dh = vec2(texture2D(uGr, q + vec2(0.006, 0.0)).r - h, texture2D(uGr, q + vec2(0.0, 0.006)).r - h) * near * 0.22; N = normalize(N + (A.y > A.x && A.y > A.z ? vec3(-dh.x, 0.0, -dh.y) : A.x > A.z ? vec3(0.0, -dh.y, -dh.x) : vec3(-dh.x, -dh.y, 0.0))); } gl = 0.055; ro = 0.45; sf = 1.0; }
  else if(k < 3.5){ gl = 0.72; ro = 0.10; sf = 0.35; }
  else if(k < 4.5){ gl = 0.07; ro = 0.0; sf = 0.05; }
  else if(k < 5.5){ float b = texture2D(uGr, uv * 5.0).b, b2 = texture2D(uGr, uv * 0.9).b; c *= (0.55 + 0.9 * b) * (0.85 + 0.3 * b2); gl = 0.0; }
  else if(k < 6.5){ float b = texture2D(uGr, uv * 9.0).b; c *= mix(1.0, 0.90 + 0.20 * b, near); gl = 0.0; }
  else if(k < 7.5){ gl = 0.035; ro = 0.7; }
  else if(k < 8.5){ emi = uNt.x; gl = 0.02; }
  else if(k < 9.5){ float b = texture2D(uGr, vec2(cP.x * 0.35 + cP.z * 0.30, (cP.y + cP.z * 0.7) * 5.0)).b, b2 = texture2D(uGr, vec2(cP.x * 0.12 + cP.z * 0.11, (cP.y + cP.z * 0.7) * 1.6)).b; c *= 0.35 + 0.75 * b + 0.55 * b2; gl = 0.06; ro = 0.05; sf = 0.15; }
  else if(k < 10.5){ vec2 q = fract(uv * 170.0) - 0.5; c *= mix(1.0, dot(q, q) < 0.09 ? 0.35 : 1.35, near); }
  else if(k < 11.5){ gl = 0.05; ro = 0.35; sf = 0.5; }
  else { c = texture2D(uAt, cT).rgb * 0.62; gl = 0.03; ro = 0.3; emi = uNt.y * 0.35; }
  if(uAge > 0.0 && k != 4.0){ float d = texture2D(uGr, uv * 0.55 + 0.3).b, e = texture2D(uGr, uv * 2.1).b; float st = smoothstep(0.42, 0.85, d * 0.45 + e * 0.25 + 0.15 * texture2D(uGr, uv * 0.13).b + 0.10); c = mix(c, c * vec3(0.84, 0.81, 0.74), st * uAge * (k == 1.0 || k == 5.0 || k == 6.0 ? 0.36 : 0.25)); if(k < 0.5) c = mix(c, vec3(dot(c, vec3(0.333))) * 1.10 + 0.015, 0.35 * uAge * smoothstep(0.3, 1.0, N0.y)); }
  vec3 sky = vec3(0.6), grd = vec3(0.25), sun = vec3(0.0);
  #if NUM_HEMI_LIGHTS > 0
    sky = hemisphereLights[0].skyColor; grd = hemisphereLights[0].groundColor;
  #endif
  float o1 = cL.x * cL.x, o2 = cL.y * cL.y; vec3 mid = 0.5 * (sky + grd);
  vec3 amb = sky * o1 * 2.8 + grd * o2 * 2.7 + mid * (cL.z * 0.80 + 0.03);
  #if NUM_DIR_LIGHTS > 0
    sun = directionalLights[0].color; float sh = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      if(receiveShadow) sh = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, uShBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);   // 自分の車体の屋根は影に数えない（uShBias: 4.5m ぶん太陽の側へ）
    #endif
    float sg = cgOpen(cP, uSun, 0.0) * smoothstep(0.004, 0.035, o1 + o2) * sh; amb += sun * sh * (0.05 + 0.10 * cL.z) * max(uSun.y, 0.0);   // 差し込んだ日光の照り返し
    amb += sun * (max(dot(N, uSun), 0.0) * sg * 0.92);
  #endif
  amb = amb * uGain + mid * (uGain - 1.0) * 0.22;   // ゲームの画面の仕上げは暗い所が沈むので、そのぶん持ち上げる
  // 夜: 計器と画面の明かり、室内灯
  { vec3 d = uDome.xyz - cP; float l = length(d); amb += vec3(1.0, 0.93, 0.78) * uDome.w * (0.35 + 0.65 * max(dot(N, d / l), 0.0)) / (0.55 + l * l) * (0.25 + 0.75 * cL.z + o1); }
  { vec3 d = vec3(uNt.zw, 0.0) ; vec3 q = vec3(d.x, d.y, uEw.y) - cP; float l = length(q); amb += vec3(0.55, 0.72, 1.0) * uNt.x * 0.045 * max(dot(N, q / l), 0.0) / (0.10 + l * l); }
  vec3 o = c * amb + c * emi;
  if(gl > 0.0){ vec3 r = reflect(-V, N), r0 = reflect(-V, N0); float ndv = clamp(dot(N, V), 0.0, 1.0), fr = gl + (1.0 - gl) * pow(1.0 - ndv, 5.0) * (k == 4.0 || k == 3.0 || k == 9.0 ? 1.0 : 0.40); float op = cgOpen(cP + N0 * 0.01, normalize(mix(r, r0, 0.6)), sf);
    vec3 en = mix(mid * 0.16, mix(grd * 0.9, sky * 1.15, smoothstep(-0.08, 0.10, r.y)), op * (0.35 + 0.65 * smoothstep(0.0, 0.05, o1 + o2)));
    #if NUM_DIR_LIGHTS > 0
      en += sun * sg * pow(max(dot(r, uSun), 0.0), mix(180.0, 14.0, clamp(ro + 0.05, 0.0, 1.0))) * mix(6.0, 0.7, ro);
    #endif
    if(k == 3.0) o = (en + mid * 0.10) * c * 0.95 + c * amb * 0.18; else o += en * fr * (1.0 - ro * 0.7); }
  outgoingLight = o; }
  gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
      sh.fragmentShader = f; };
    m.customProgramCacheKey = () => "carInterior"; return m;
  }
  /* ================= 動く表示 =================
     live: app が入れる今の値。clock 時刻の文字、night 夜の度合い、fuel 燃料（0〜1）、navi(g, w, h) 案内の地図を描く関数、taxi { state, fare, night } */
  const live = { clock: () => "", night: () => 0, fuel: () => null, navi: null, taxi: () => null, sun: null, rain: () => 0, light: () => 0, dome: () => 0, gain: 1, temp: null };
  const FONT = "'Hiragino Sans','Noto Sans JP',sans-serif";
  const T_ = (g, t, x, y, px, c, al, w) => { g.font = (w || "bold") + " " + px + "px " + FONT; g.fillStyle = c; g.textAlign = al || "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
  function dialBg(g, cx, cy, r, o) {
    g.save();g.translate(cx,cy);
    const bezel=g.createLinearGradient(-r*.5,-r,r*.5,r);
    ["#a2acb6","#32383f","#12151a","#51575c","#c2c9d2"].forEach((col,i)=>bezel.addColorStop(i*.25,col));
    g.strokeStyle=bezel;g.lineWidth=r*.043;g.beginPath();g.arc(0,0,r*1.002,0,7);g.stroke();g.restore(); const a0 = o.a0 === undefined ? 135 : o.a0, sw = o.sw || 270; const q = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r); q.addColorStop(0, o.in || "#1c2025"); q.addColorStop(1, o.out || "#090a0c"); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = o.ring || "#8a9095"; g.lineWidth = r * 0.03; g.stroke();
    const n = Math.round(o.max / o.minor); for (let i = 0; i <= n; i++) { const v = i * o.minor, big = Math.abs(v / o.major - Math.round(v / o.major)) < 1e-6, a = (-a0 + sw * v / o.max) * D2R, s = Math.sin(a), c = -Math.cos(a), r1 = r * 0.93, r0 = r * (big ? 0.80 : 0.87); g.strokeStyle = o.red && v >= o.red ? "#e0402f" : "#eef0ea"; g.lineWidth = r * (big ? 0.030 : 0.014); g.beginPath(); g.moveTo(cx + s * r0, cy + c * r0); g.lineTo(cx + s * r1, cy + c * r1); g.stroke(); if (big) T_(g, String(o.lab ? o.lab(v) : v), cx + s * r * 0.64, cy + c * r * 0.64, r * (o.fs || 0.19), "#f1f2ec"); }
    g.save();g.translate(cx,cy);
    const glass=g.createLinearGradient(0,-r,0,r*.35);
    glass.addColorStop(0,"rgba(158,196,221,.21)");glass.addColorStop(.77,"rgba(174,205,239,.03)");glass.addColorStop(1,"rgba(190,205,216,0)");
    g.fillStyle=glass;g.beginPath();g.arc(0,0,r*.96,3.24,6.15);g.quadraticCurveTo(0,-r*.42,-r*.95,-r*.1);g.fill();g.restore();
    if (o.unit) T_(g, o.unit, cx, cy + r * (o.uy || 0.42), r * 0.12, "#a9afb2"); }
  function needle(g, cx, cy, r, v, o, col) { const a = (-(o.a0 === undefined ? 135 : o.a0) + (o.sw || 270) * clamp(v / o.max, 0, 1.03)) * D2R, s = Math.sin(a), c = -Math.cos(a); g.strokeStyle = col || "#ff6a2b"; g.lineCap = "round"; g.lineWidth = r * 0.045; g.beginPath(); g.moveTo(cx - s * r * 0.12, cy - c * r * 0.12); g.lineTo(cx + s * r * 0.84, cy + c * r * 0.84); g.stroke(); g.fillStyle = "#1a1c1f"; g.beginPath(); g.arc(cx, cy, r * 0.13, 0, 7); g.fill(); g.strokeStyle = "#3a3e42"; g.lineWidth = r * 0.02; g.stroke(); }
  const fuelBar = (g, x, y, w, h, f, c) => { if (f === null) return; T_(g, "E", x - h * 0.7, y + h / 2, h * 1.1, "#cfd4d2"); T_(g, "F", x + w + h * 0.7, y + h / 2, h * 1.1, "#cfd4d2"); for (let i = 0; i < 8; i++) { g.fillStyle = i < Math.round(f * 8) ? (f < 0.15 ? "#ffb02e" : c || "#dfe6e4") : "#2a2f33"; g.fillRect(x + i * w / 8 + 1, y, w / 8 - 2, h); } };
  // s: { kmh, rpm(0〜1 の度合いでなく回転数), gear, odo(m), fuel, clock, night, brk, thr, light, rain }
  const lampRow = (g, x, y, s, px) => { let i = 0; const L = (t, on, c) => { if (on) { T_(g, t, x + i * px * 1.9, y, px, c); i++; } }; L("灯", s.light > 0.5, "#58d27a"); L("燃料", s.fuel !== null && s.fuel < 0.15, "#ffb02e"); return i; };
  const METER = {
    twin: { w: 720, h: 260, bg(g, w, h) { g.fillStyle = "#08090a"; g.fillRect(0, 0, w, h); dialBg(g, 150, 130, 118, { max: 8, major: 1, minor: 0.5, red: 6.5, unit: "×1000r/min", ring: "#a8adb1", fs: 0.17 }); dialBg(g, w - 150, 130, 118, { max: 180, major: 20, minor: 10, unit: "km/h", ring: "#a8adb1", fs: 0.155 }); },
      draw(g, w, h, s) { needle(g, 150, 130, 118, s.rpm / 1000, { max: 8 }); needle(g, w - 150, 130, 118, s.kmh, { max: 180 }); T_(g, s.gear, w / 2, 62, 46, s.gear === "R" ? "#ff8a4a" : "#f3f5f0"); T_(g, String(Math.round(s.kmh)), w / 2, 118, 46, "#f3f5f0"); T_(g, "km/h", w / 2, 152, 16, "#9aa1a5"); T_(g, (s.odo / 1000).toFixed(1) + " km", w / 2, 186, 19, "#c9cfd1"); fuelBar(g, w / 2 - 46, 216, 92, 12, s.fuel); lampRow(g, w / 2 - 20, 22, s, 18); } },
    digital: { w: 720, h: 182, bg(g, w, h) { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, "#07131e"); q.addColorStop(0.5, "#0a0e13"); q.addColorStop(1, "#07131e"); g.fillStyle = q; g.fillRect(0, 0, w, h); },
      draw(g, w, h, s) { T_(g, String(Math.round(s.kmh)), w / 2 + 40, 84, 118, "#eaf6fb", "right"); T_(g, "km/h", w / 2 + 58, 118, 26, "#9fc4d4", "left"); T_(g, s.gear, 60, 60, 54, s.gear === "R" ? "#ff8a4a" : "#7fd0ff"); const e = clamp(s.thr > 0.02 ? 0.12 + s.thr * 0.88 : -s.brk - (s.kmh > 8 && s.thr < 0.02 ? 0.25 : 0), -1, 1), x = 470, ww = 210; T_(g, "充電", x + 20, 34, 18, "#7fd6a0"); T_(g, "エコ", x + 95, 34, 18, "#9fe08a"); T_(g, "力強く", x + 180, 34, 18, "#cfe3ee"); g.fillStyle = "#1b2a36"; g.fillRect(x, 50, ww, 20); g.fillStyle = e < 0 ? "#3fbf7a" : e < 0.45 ? "#8fdc6a" : "#e8f3f8"; const z = x + ww * 0.24; if (e < 0) g.fillRect(z + e * ww * 0.24, 50, -e * ww * 0.24, 20); else g.fillRect(z, 50, e * ww * 0.76, 20); g.fillStyle = "#cfe3ee"; g.fillRect(z - 1, 46, 2, 28); T_(g, s.kmh < 28 && s.thr < 0.35 ? "電気で走行" : "エンジンと電気", x + ww / 2, 100, 20, "#a9c9d8"); T_(g, "走行 " + (s.odo / 1000).toFixed(1) + " km", x + ww / 2, 146, 22, "#d6e4ea"); fuelBar(g, 40, 128, 140, 14, s.fuel, "#7fd0ff"); T_(g, s.clock, 130, 60, 30, "#cfe3ee"); lampRow(g, 214, 146, s, 18); } },
    keiD: { w: 720, h: 156, bg(g, w, h) { g.fillStyle = "#0b0a0a"; g.fillRect(0, 0, w, h); },
      draw(g, w, h, s) { const x0 = 40, n = 28; for (let i = 0; i < n; i++) { const v = (i + 1) / n * 7000, on = s.rpm >= v - 125; g.fillStyle = on ? (v > 6400 ? "#ff5a3a" : "#ffc27a") : "#2b2623"; const hh = 14 + i * 1.5; g.fillRect(x0 + i * 9.5, 66 - hh, 7, hh); } T_(g, "回転", x0 + 20, 88, 18, "#a39a90"); T_(g, String(Math.round(s.kmh)), w / 2 + 58, 72, 112, "#fff4e4", "right"); T_(g, "km/h", w / 2 + 72, 104, 24, "#c9b9a4", "left"); T_(g, s.gear, 560, 56, 60, s.gear === "R" ? "#ff8a4a" : "#ffd9a6"); T_(g, s.clock, 652, 34, 26, "#e9dccb"); fuelBar(g, 610, 62, 84, 14, s.fuel, "#ffd9a6"); T_(g, (s.odo / 1000).toFixed(1) + " km", 640, 122, 22, "#d8cbb9"); lampRow(g, x0 + 90, 122, s, 20); } },
    single: { w: 512, h: 263, bg(g, w, h) { g.fillStyle = "#101110"; g.fillRect(0, 0, w, h); dialBg(g, w / 2, 140, 122, { max: 140, major: 20, minor: 10, unit: "km/h", in: "#23241f", out: "#141512", ring: "#6d6f6a", fs: 0.165 }); g.fillStyle = "#8f9a84"; g.fillRect(w / 2 - 52, 206, 104, 30); g.fillStyle = "#1c1d1b"; for (const x of [62, w - 62]) { g.beginPath(); g.arc(x, 170, 44, 0, 7); g.fill(); g.strokeStyle = "#55574f"; g.lineWidth = 3; g.stroke(); } T_(g, "E", 34, 194, 17, "#e8e8df"); T_(g, "F", 90, 194, 17, "#e8e8df"); T_(g, "C", w - 90, 194, 17, "#e8e8df"); T_(g, "H", w - 34, 194, 17, "#d0533f"); T_(g, "燃料", 62, 204, 11, "#b9bab0"); T_(g, "水温", w - 62, 204, 11, "#b9bab0"); },
      draw(g, w, h, s) { needle(g, w / 2, 140, 122, s.kmh, { max: 140 }, "#e8562a"); needle(g, 62, 170, 44, s.fuel === null ? 0.5 : s.fuel, { max: 1, a0: 55, sw: 110 }, "#e8562a"); needle(g, w - 62, 170, 44, 0.45, { max: 1, a0: 55, sw: 110 }, "#e8562a"); T_(g, String(Math.floor(118240 + s.odo / 1000)).padStart(6, "0"), w / 2, 222, 24, "#20241d"); T_(g, s.gear, w - 62, 60, 30, s.gear === "R" ? "#ff8a4a" : "#dfe0d6"); lampRow(g, 40, 60, s, 18); } },
    tft: { w: 720, h: 214, bg(g, w, h) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#101418"); q.addColorStop(1, "#05070a"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = "#2c4b66"; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16); dialBg(g, 122, 107, 90, { max: 8, major: 2, minor: 1, red: 6.5, ring: "#3f86b8", out: "#0a1016", fs: 0.2 }); },
      draw(g, w, h, s) { needle(g, 122, 107, 90, s.rpm / 1000, { max: 8 }, "#7fc8f0"); T_(g, String(Math.round(s.kmh)), w / 2 + 34, 98, 110, "#f4f8fa", "right"); T_(g, "km/h", w / 2 + 48, 132, 24, "#9fb5c2", "left"); T_(g, s.gear, 560, 62, 58, s.gear === "R" ? "#ff8a4a" : "#cfe8f6"); T_(g, s.clock, 590, 194, 22, "#cfd9df"); T_(g, "走行 " + (s.odo / 1000).toFixed(1) + " km", 590, 122, 22, "#d6e0e5"); fuelBar(g, 530, 158, 130, 14, s.fuel, "#7fc8f0"); lampRow(g, w / 2 - 40, 178, s, 20); } },
    suv: { w: 720, h: 269, bg(g, w, h) { g.fillStyle = "#07080a"; g.fillRect(0, 0, w, h); dialBg(g, w / 2, 134, 122, { max: 200, major: 20, minor: 10, unit: "", ring: "#b7bbbe", out: "#0b0d10", fs: 0.135 }); g.fillStyle = "#07080a"; g.beginPath(); g.arc(w / 2, 134, 60, 0, 7); g.fill(); },
      draw(g, w, h, s) { needle(g, w / 2, 134, 122, s.kmh, { max: 200 }, "#ff8a3a"); g.fillStyle = "#07080a"; g.beginPath(); g.arc(w / 2, 134, 58, 0, 7); g.fill(); T_(g, s.gear, w / 2, 94, 32, s.gear === "R" ? "#ff8a4a" : "#9fd8b4"); T_(g, String(Math.round(s.kmh)), w / 2, 136, 56, "#fff"); T_(g, "km/h", w / 2, 170, 15, "#a9afb2"); const arc = (cx, f, c, l, t) => { g.lineWidth = 13; g.strokeStyle = "#23272b"; g.beginPath(); g.arc(cx, 150, 56, Math.PI * 0.75, Math.PI * 1.75); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(cx, 150, 56, Math.PI * 0.75, Math.PI * (0.75 + clamp(f, 0.001, 1))); g.stroke(); T_(g, l, cx, 144, 30, "#eef0ec"); T_(g, t, cx, 172, 13, "#a9afb2"); }; arc(182, s.rpm / 7000, "#e8a05a", (s.rpm / 1000).toFixed(1), "×1000r/min"); if (s.fuel !== null) arc(w - 182, s.fuel, s.fuel < 0.15 ? "#ffb02e" : "#9fc9b0", Math.round(s.fuel * 100) + "%", "燃料"); T_(g, (s.odo / 1000).toFixed(1) + " km", w / 2, 248, 20, "#cfd3d4"); T_(g, s.clock, w - 182, 236, 22, "#cfd3d4"); lampRow(g, 164, 236, s, 20); } },
    truck: { w: 720, h: 244, bg(g, w, h) { g.fillStyle = "#0c0d0e"; g.fillRect(0, 0, w, h); dialBg(g, 178, 122, 112, { max: 6, major: 1, minor: 0.5, red: 5, unit: "×1000r/min", ring: "#8d9294" }); g.strokeStyle = "#3f9a5a"; g.lineWidth = 7; g.beginPath(); g.arc(178, 122, 98, (-135 + 270 * 1.1 / 6 - 90) * D2R, (-135 + 270 * 2.4 / 6 - 90) * D2R); g.stroke(); dialBg(g, w - 178, 122, 112, { max: 120, major: 20, minor: 5, unit: "km/h", ring: "#8d9294" }); for (const [x, a, b, t] of [[36, "E", "F", "燃料"], [w - 36, "C", "H", "水温"]]) { g.fillStyle = "#16181a"; g.beginPath(); g.arc(x, 122, 32, 0, 7); g.fill(); T_(g, a, x - 17, 142, 13, "#e6e8e2"); T_(g, b, x + 17, 142, 13, "#e6e8e2"); T_(g, t, x, 166, 12, "#a9afad"); } g.fillStyle = "#14181b"; g.fillRect(w / 2 - 58, 30, 116, 184); },
      draw(g, w, h, s) { needle(g, 178, 122, 112, s.rpm / 1000 * 0.62, { max: 6 }); needle(g, w - 178, 122, 112, s.kmh, { max: 120 }); needle(g, 36, 122, 32, s.fuel === null ? 0.7 : s.fuel, { max: 1, a0: 55, sw: 110 }); needle(g, w - 36, 122, 32, 0.42, { max: 1, a0: 55, sw: 110 }); T_(g, s.gear, w / 2, 62, 48, s.gear === "R" ? "#ff8a4a" : "#bfe6a8"); T_(g, String(Math.round(s.kmh)) + " km/h", w / 2, 108, 22, "#dfe6df"); T_(g, (s.odo / 1000).toFixed(1) + " km", w / 2, 144, 19, "#dfe6df"); T_(g, s.clock, w / 2, 178, 22, "#dfe6df"); T_(g, s.kmh > 82 ? "速度注意" : "", w / 2, 203, 17, "#ffb02e"); lampRow(g, w / 2 - 14, 228, s, 16); } },
    taxi: { w: 720, h: 268, bg(g, w, h) { g.fillStyle = "#08090b"; g.fillRect(0, 0, w, h); dialBg(g, 250, 134, 122, { max: 180, major: 20, minor: 10, unit: "km/h", ring: "#7c8286", fs: 0.15 }); g.fillStyle = "#0d141a"; g.fillRect(400, 26, 296, 216); },
      draw(g, w, h, s) { needle(g, 250, 134, 122, s.kmh, { max: 180 }); T_(g, String(Math.round(s.kmh)), 590, 76, 64, "#eef3f4", "right"); T_(g, "km/h", 562, 116, 18, "#9fb0b8"); T_(g, s.gear, 440, 78, 56, s.gear === "R" ? "#ff8a4a" : "#8fe0a8"); T_(g, "走行 " + (s.odo / 1000).toFixed(1) + " km", 500, 150, 21, "#cfd8dc"); T_(g, s.clock, 500, s.fuel === null ? 194 : 216, 24, "#cfd8dc"); fuelBar(g, 440, 178, 120, 13, s.fuel, "#8fe0a8"); lampRow(g, 60, 40, s, 20); const q = s.taxi; if (q && q.state) { g.fillStyle = STATE[q.state] || "#555"; rrect(g, 10, 196, 92, 40, 6); g.fill(); T_(g, q.state, 56, 217, 25, "#fff"); } } },
  };
  const STATE = { "空車": "#c0392b", "迎車": "#c77a12", "賃走": "#2f8a55", "支払": "#3a62a0", "割増": "#2f8a55", "予約": "#c77a12" };
  // 料金の表示器: 状態と、いまの運賃（遊びの中で実際に払う額）
  function drawFare(g, w, h, q) { g.fillStyle = "#050505"; g.fillRect(0, 0, w, h); const st = q && q.state || "空車"; g.fillStyle = "#1a1a1a"; g.fillRect(w * 0.02, h * 0.08, w * 0.27, h * 0.84); T_(g, st, w * 0.155, h * 0.40, h * 0.36, "#ff4a36"); if (q && q.night && st !== "空車") T_(g, "割増", w * 0.155, h * 0.76, h * 0.22, "#ffb02e"); const on = q && (st === "賃走" || st === "支払"); const tx = on ? Math.round(q.fare).toLocaleString("en-US") : st === "迎車" && q.fare ? "+" + q.fare : "----"; T_(g, tx, w * 0.885, h * 0.61, Math.min(h * 0.62, w * 0.96 / tx.length), on ? "#ff4a36" : "#6a1c14", "right"); T_(g, "円", w * 0.94, h * 0.72, h * 0.22, "#c9c9c2"); T_(g, "運賃", w * 0.36, h * 0.16, h * 0.16, "#c9c9c2"); }
  function drawSuper(g, w, h, q) { g.fillStyle = "#060606"; g.fillRect(0, 0, w, h); const st = q && q.state || "空車"; T_(g, st === "支払" ? "支払" : st, w / 2, h * 0.54, h * 0.78, { "空車": "#ff4a36", "迎車": "#ffb02e", "賃走": "#ffb02e", "支払": "#ffb02e" }[st] || "#ff4a36"); }
  // 中央の画面: 案内があればその地図、無ければ時計と音楽の画面
  function drawScreen(g, w, h, s) { if (live.navi) { try { if (live.navi(g, w, h, s.night > 0.5)) return; } catch (e) { console.warn("CarKit navi", e); live.naviErr = (live.naviErr || 0) + 1; if (live.naviErr > 5) live.navi = null; } } const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#132636"); q.addColorStop(1, "#0a121a"); g.fillStyle = q; g.fillRect(0, 0, w, h); T_(g, s.clock || "--:--", w * 0.5, h * 0.36, h * 0.30, "#f1f5f7"); T_(g, "目的地を決めると地図が出ます", w * 0.5, h * 0.62, h * 0.068, "#9fb5c2"); ["地図", "音楽", "電話", "設定"].forEach((t, i) => { g.fillStyle = i ? "#22323f" : "#2c6a9c"; rrect(g, w * (0.04 + i * 0.235), h * 0.80, w * 0.215, h * 0.15, 6); g.fill(); T_(g, t, w * (0.1475 + i * 0.235), h * 0.878, h * 0.075, "#e6edf0"); }); }

  /* ================= 取り付け ================= */
  const GEO = {};
  // 三角形を大きい順の 4 組に並べ替える（離れた車は、大きい面だけ描く）
  function lodIndex(G) { const I = G.index.array, P = G.attributes.position.array, L = [[], [], [], []], T = [2.5e-3, 6e-4, 1.2e-4]; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, k = s > T[0] ? 0 : s > T[1] ? 1 : s > T[2] ? 2 : 3; L[k].push(I[i], I[i + 1], I[i + 2]); } const o = []; const n = []; for (const l of L) { for (const v of l) o.push(v); n.push(o.length); } I.set(o); G.userData.lod = n; return G; }
  function geos(name, S, P) { if (GEO[name]) return GEO[name]; const D = build(name, S, P), q = { D }; const parts = [...D.B.M]; q.main = lodIndex(pack(parts, D.E)); q.wheel = pack([...D.W.M], D.E, D.hubM); if (D.mir) q.mir = pack([...D.mir.B.M], D.E); q.ped = {}; for (const k of ["gas", "brk"]) q.ped[k] = pack([...D.ped[k].B.M], D.E, new THREE.Matrix4().makeTranslation(...D.ped[k].p)); D.B = D.W = null; if (D.mir) D.mir.B = null; return GEO[name] = q; }
  const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _n3 = new THREE.Matrix3();
  function mount(name, S, P, o) {
    const q = geos(name, S, P), D = q.D, T = D.T, E = D.E, X = D.X, V4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) }), mt = X.meter ? new THREE.Vector3().setFromMatrixPosition(X.meter.M) : new THREE.Vector3();
    const sh = { uE0: V4(E.bx, E.by, E.tx, E.ty), uE1: V4(E.ry, E.z0, E.y0, E.zr1), uE2: V4(E.z1, E.y1, E.zr2, E.rear), uE3: V4(...E.w[0]), uE4: V4(...E.w[1]), uE5: V4(...E.w[2]), uEw: { value: new THREE.Vector3(E.bs, mt.z - 0.10, 0) }, uGr: { value: grain() }, uAt: { value: atlas() }, uEye: { value: new THREE.Vector3(0, 1.2, 0) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uNt: V4(0, 0.6, mt.x, mt.y), uDome: V4(0, E.ry - 0.06, X.zr1 - 0.3, 0), uShBias: { value: -0.002 }, uGain: { value: live.gain || 1 }, uAge: { value: T.age ? 1 : 0 } };
    const group = new THREE.Group(), near = new THREE.Group(); group.name = "carInterior"; group.add(near); const mesh = (g, m, p) => { const r = new THREE.Mesh(g, m); r.name = "carInterior"; r.castShadow = false; r.receiveShadow = true; r.userData.noPBR = true; (p || group).add(r); return r; };
    const mat = material(E, sh), K_ = { group, name, T, D, near, shared: sh, dist: 0 }; const main = mesh(q.main, mat);
    const sync = (camera) => { _m.copy(group.matrixWorld).invert(); sh.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(_m); const L = live.sun; if (L) { _v.copy(L.position); if (L.target) _v.sub(L.target.position); sh.uSun.value.copy(_v.normalize()).transformDirection(_m); const c = L.shadow && L.shadow.camera; if (c) sh.uShBias.value = -4.5 / Math.max(10, c.far - c.near); } sh.uNt.value.x = live.night(); sh.uGain.value = live.gain; sh.uDome.value.w = K_.dome === undefined ? 0 : K_.dome; };
    main.onBeforeRender = (r, s, camera) => { sync(camera); const e = sh.uEye.value, d = Math.max(0, Math.hypot(Math.max(0, Math.abs(e.x) - 0.8), Math.max(0, e.y - 1.8), Math.max(0, Math.max(e.z - X.z0, X.z1 - e.z)))), n = q.main.userData.lod; K_.dist = d; const rt = r.getRenderTarget(); q.main.drawRange.count = rt && rt.width <= 512 && d < 6 ? n[2] : d < 2.2 ? n[3] : d < 6 ? n[2] : d < 14 ? n[1] : d < 60 ? n[0] : 0; near.visible = d < 9; };   // 小さなミラーの絵（384×240）には、大きい面だけを描く
    const moving = (g, M0, par) => { const m = material(E, sh); const h = new THREE.Group(); h.matrixAutoUpdate = false; h.matrix.copy(M0); h.matrixWorldNeedsUpdate = true; par.add(h); const r = mesh(g, m, h), U = m.userData.U.uToCar.value; r.onBeforeRender = (a, b, camera) => { sync(camera); r.updateMatrix(); U.multiplyMatrices(M0, r.matrix); }; return r; };
    const wheelM = moving(q.wheel, D.hubM, near), ped = {}; for (const k of ["gas", "brk"]) ped[k] = moving(q.ped[k], new THREE.Matrix4().makeTranslation(...D.ped[k].p), near);
    const mir = q.mir ? new THREE.Group() : null; if (mir) { group.add(mir); mesh(q.mir, mat, mir); const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.216, 0.046), new THREE.MeshBasicMaterial({ color: 0x9fb0bc })); gl.name = "carInterior"; gl.position.set(0, D.mir.y, D.mir.z - 0.0148); gl.rotation.set(0, Math.PI + D.mir.yaw, 0); mir.add(gl); K_.mirGlass = gl; }
    if (X.acryl) { const p = X.acryl.p, g = new THREE.BufferGeometry(), a = []; for (const i of [0, 1, 2, 0, 2, 3]) a.push(...p[i]); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); const r = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0.09, shininess: 110, specular: 0x9aa4aa, side: THREE.DoubleSide, depthWrite: false })); r.name = "carInterior"; r.renderOrder = 1; r.userData.noPBR = true; near.add(r); }
    // 動く絵
    const mkLive = (o, w, h, k) => { const c = cvs(w, h), t = new THREE.CanvasTexture(c); t.encoding = THREE.LinearEncoding; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; const r = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k || 0.9, k || 0.9, k || 0.9) })); r.name = "carInterior"; r.userData.noPBR = true; r.applyMatrix4(o.M); near.add(r); return { c, g: c.getContext("2d"), t, w, h, r, key: null }; };
    const pot = (v) => v;   // 幅と高さは絵の比に合わせる（WebGL2 では 2 のべき乗でなくてよい）
    const MT = X.meter && METER[X.meter.kind], met = MT ? mkLive(X.meter, MT.w, Math.round(MT.w * X.meter.h / X.meter.w), 0.92) : null; let mbg = null, tick = 0, mtick = 0;
    const scr = X.screen ? mkLive(X.screen, 512, Math.round(512 * X.screen.h / X.screen.w), 0.92) : null, LV = {}; for (const e of X.live || []) LV[e.id] = mkLive(e, 384, Math.round(384 * e.h / e.w), 1.0);
    K_.update = (C, force) => { wheelM.rotation.z = C.wheel || 0; ped.gas.rotation.x = 0.16 * clamp(C.thr || 0, 0, 1); ped.brk.rotation.x = 0.14 * clamp(C.brk || 0, 0, 1); if (!near.visible && !force) return; const now = performance.now(), look = force || (K_.dist < 2.5 && (!live.last || live.last()));   // 計器と地図は、読める近さの時だけ、1 秒に 12 回まで描き直す
      const nt = live.night(), tx = live.taxi && live.taxi(K_), s = { kmh: Math.abs(C.v || 0) * 3.6, rpm: C.rpm === undefined ? 800 : C.rpm, gear: C.gear === "R" ? "R" : C.park ? "P" : "D", odo: C.odo || 0, fuel: C.fuel === undefined ? live.fuel() : C.fuel, clock: live.clock(), night: nt, brk: C.brk || 0, thr: C.thr || 0, light: live.light(), rain: live.rain(), taxi: tx };
      const br = lerp(0.95, 0.62, nt);   // 夜はまぶしくないよう暗くする
      if (met && look && (force || now - mtick > 80)) { mtick = now; const key = [Math.round(s.kmh * 4), Math.round(s.rpm / 25), s.gear, Math.floor(s.odo / 100), s.fuel === null ? "" : Math.round(s.fuel * 60), s.clock, Math.round(s.thr * 20), Math.round(s.brk * 10), tx ? tx.state : "", s.light > 0.5].join("|"); if (key !== met.key) { met.key = key; const { w, h, g } = met; if (!mbg) { mbg = cvs(w, h); const q2 = mbg.getContext("2d"); q2.scale(1, h / MT.h); MT.bg(q2, MT.w, MT.h); } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(mbg, 0, 0); g.setTransform(1, 0, 0, h / MT.h, 0, 0); MT.draw(g, MT.w, MT.h, s); met.t.needsUpdate = true; } met.r.material.color.setScalar(br); }
      if (LV.fare) { const key = tx ? [tx.state, tx.fare, tx.night].join() : ""; if (LV.fare.key !== key) { LV.fare.key = key; drawFare(LV.fare.g, LV.fare.w, LV.fare.h, tx); LV.fare.t.needsUpdate = true; drawSuper(LV.super.g, LV.super.w, LV.super.h, tx); LV.super.t.needsUpdate = true; } }
      if (scr && look && (force || now - tick > 330)) { tick = now; const key = live.navi ? null : s.clock; if (key === null || key !== scr.key) { scr.key = key; drawScreen(scr.g, scr.w, scr.h, s); scr.t.needsUpdate = true; } scr.r.material.color.setScalar(br); } };
    K_.dispose = () => { const own = new Set(), sharedG = new Set([q.main, q.wheel, q.mir, q.ped.gas, q.ped.brk]); group.traverse((o) => { if (!o.isMesh) return; own.add(o.material); if (!sharedG.has(o.geometry)) o.geometry.dispose(); }); for (const e of [met, scr, ...Object.values(LV)]) if (e) { e.t.dispose(); e.c.width = e.c.height = 1; } if (mbg) mbg.width = mbg.height = 1; for (const m of own) m.dispose(); };
    K_.setInside = (b) => { if (mir) mir.visible = !b; }; K_.setSky = (c) => { if (K_.mirGlass) K_.mirGlass.material.color.copy(c).multiplyScalar(0.8); };
    K_.eye = { x: T.eye[0], y: T.eye[1], z: T.eye[2], pitch: T.pitch === undefined ? 4 : T.pitch }; K_.wheel = wheelM; { const rr = T.R2 || T.R1, z = Math.min(D.E.z1 + 1.45, -0.6); K_.rearCam = rr ? [Math.max(rr[1] + 0.80, Math.min(D.E.y1 + 0.42, D.X.ceil(0, z) - 0.16)), z] : null; }   // ルームミラーに写す所: 後ろの席の頭あての上から、後ろの窓越しに
    group.traverse((o) => { if (o.isMesh && !o.material.userData.U) { o.material.defines = Object.assign(o.material.defines || {}, { NO_SNOW: "" }); o.material.userData.noPBR = true; } }); K_.update({ v: 0, rpm: 800, gear: "D", wheel: 0, brk: 0, odo: 0 }, true); return K_;
  }
  /* 運転者の姿勢（人の形を座らせる時に使う）: 床の上の原点、座面の高さ、ハンドルを握る左右の手、ペダルに置く足 */
  function pose(spec) { const k = OF[spec] || spec, T = TYPES[k], D = GEO[k] && GEO[k].D; if (!D) return null; const h = new THREE.Vector3(), rim = (a) => { const r = T.R; h.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyMatrix4(D.hubM); return [h.x, h.y, h.z]; }, fl = T.floor, z = T.H[2] - 0.03, g = D.ped.gas.p; return { key: "car:" + k, x: T.H[0], y: fl, z, seat: T.H[1] - fl, l: rim(Math.PI - 0.12), r: rim(0.12), lean: k === "truck" ? 0.12 : 0.24, fl: [T.H[0] + 0.15, fl + 0.10, Math.min(D.X.z0 - 0.42, z + 0.88)], fr: [g[0], fl + 0.10, Math.min(g[2] - 0.05, z + 0.86)], fp: 0.45 }; }
  const OF = { truckP: "truck" }, typeOf = (spec) => { const k = OF[spec] || spec; return TYPES[k] ? k : null; };
  // 読み込みの間に作っておく（乗った時に止まらないように）
  function warm(spec) { const k = typeOf(spec); if (k && !GEO[k]) { const v = Veh.build(spec, 2, true); geos(k, Veh.SPEC[spec], v.P); } }
  return { TYPES, typeOf, build, mount, warm, pose, frame, envOf, openTo, pack, voxels, K, live, METER, setFare: (f) => { FARE = Object.assign(FARE, f); if (atlasC) { drawAtlas(atlasC.getContext("2d")); atlasT.needsUpdate = true; } }, geoOf: (k) => GEO[k] };
})();
if (typeof window !== "undefined") window.__CarKit = CarKit;
