/* ---------------- 神社・寺の建物（ShrineKit） ----------------
   PLATEAU の宗教施設の建物は、中心部の外では高さだけの箱（LOD1）で、平らな屋根のクリーム色の箱に茶色の板が付いた形に描かれていた。
   data/shrine.json（tools/pipeline/shrine/）に、その建物ごとの平面形（軒先の線）を拝殿・幣殿・本殿・向拝・門・ほこら・庫裏などに分けた一覧と、消す箱の三角形の番号がある。
   ここでは一覧から、反りのある屋根・深い軒・柱・縁・階段・格子戸・賽銭箱・鈴・しめ縄の形を作る。写真や既成のモデルは写していない。
   ・母屋（base）: 屋根・壁・基壇。地図のタイル（bldg_plain@…）と一緒に作り、一緒に捨てる
   ・細部（detail）: 柱・縁・高欄・階段・垂木・降り棟・賽銭箱など。70m の升ごとに、近づいた時だけ作る
   ?shrine=0 で元の箱 */
const ShrineKit = (() => {
  const on = !/[?&]shrine=0/.test(typeof location === "undefined" ? "" : location.search);
  const CELL = 70; let NEAR = 95, KEEP = 125;
  let J = null, ready = null, byTile = null, cells = null, mats = null; const live = new Map(), st = { base: 0, det: 0, tris: 0, kill: 0, ms: 0, max: 0 };
  const H = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  /* ---- 形を貯める入れ物（材質 3 つ: 0 木・壁・石の絵、1 瓦、2 銅板・檜皮） ---- */
  function Bag(){ return [0, 1, 2].map(() => ({ p: [], n: [], u: [], c: [] })); }
  // 絵（data/shrine_tex.jpg 1024×1024）の升 [u0, v0, u1, v1]（v は下から）
  const T8 = (x, y, w, h) => [(x + 3) / 1024, 1 - (y + h - 3) / 1024, (x + w - 3) / 1024, 1 - (y + 3) / 1024];
  const TX = { door: T8(0, 0, 256, 512), board: T8(256, 0, 256, 512), plas: T8(512, 0, 256, 512), win: T8(768, 0, 256, 512), raft: T8(0, 512, 256, 256), stone: T8(256, 512, 256, 256), grille: T8(512, 512, 256, 256), gable: T8(768, 512, 256, 256), wood: T8(0, 768, 512, 64), wood2: T8(0, 832, 512, 64), white: T8(0, 896, 64, 64), slat: T8(512, 768, 256, 128), deck: T8(768, 768, 256, 256), step: T8(512, 896, 256, 128) };
  let M = null, B = null, mute = false;   // M: 今の置き方 [x, y, z, cos, sin]、B: 今の入れ物
  const W = (x, y, z) => [M[0] + x * M[3] + z * M[4], M[1] + y, M[2] - x * M[4] + z * M[3]];
  function tri(k, a, b, c, ua, ub, uc, col, na, nb, nc){ if(mute) return;
    const g = B[k], P = g.p, N = g.n, U = g.u, C = g.c, m0 = M[0], m1 = M[1], m2 = M[2], cs = M[3], sn = M[4];
    const ax = m0 + a[0] * cs + a[2] * sn, ay = m1 + a[1], az = m2 - a[0] * sn + a[2] * cs, bx = m0 + b[0] * cs + b[2] * sn, by = m1 + b[1], bz = m2 - b[0] * sn + b[2] * cs, cx = m0 + c[0] * cs + c[2] * sn, cy = m1 + c[1], cz = m2 - c[0] * sn + c[2] * cs;
    if(!na){ const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.sqrt(nx * nx + ny * ny + nz * nz); if(L < 1e-7) return; nx /= L; ny /= L; nz /= L; N.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); }
    else for(let i = 0; i < 3; i++){ const v = i === 0 ? na : i === 1 ? nb : nc, L = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; N.push((v[0] * cs + v[2] * sn) / L, v[1] / L, (-v[0] * sn + v[2] * cs) / L); }
    P.push(ax, ay, az, bx, by, bz, cx, cy, cz); U.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    if(typeof col[0] === "number"){ const r = col[0], q = col[1], w = col[2]; C.push(r, q, w, r, q, w, r, q, w); } else { const d = col[0], e = col[1], f = col[2]; C.push(d[0], d[1], d[2], e[0], e[1], e[2], f[0], f[1], f[2]); } }
  // 四角（a→b→c→d は表から見て左回り、a = 左下）
  function quad(k, a, b, c, d, t, col){ const cc = Array.isArray(col[0]) ? col : [col, col, col, col]; tri(k, a, b, c, [t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [cc[0], cc[1], cc[2]]); tri(k, a, c, d, [t[0], t[1]], [t[2], t[3]], [t[0], t[3]], [cc[0], cc[2], cc[3]]); }
  const sh = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  // 箱（中心 x,z・下端 y・幅 w・高さ h・奥行 d、a: 向き、s: 省く面 "u" 上 "d" 下）
  function box(x, y, z, w, h, d, t, col, o){ const a = (o && o.a) || 0, ca = Math.cos(a), sa = Math.sin(a), P = (i, j, k) => [x + i * w / 2 * ca + k * d / 2 * sa, y + j * h, z - i * w / 2 * sa + k * d / 2 * ca], s = (o && o.s) || "d", e = o && o.ao ? sh(col, o.ao) : col, V = [e, e, col, col];
    quad(0, P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), t, V); quad(0, P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), t, V); quad(0, P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), t, V); quad(0, P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), t, V);
    if(!s.includes("u")) quad(0, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), t, col); if(!s.includes("d")) quad(0, P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), t, sh(col, 0.6)); }
  // 2 点を結ぶ角材
  function beam(a, b, w, h, t, col, k){ const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); if(L < 1e-4) return; const hl = Math.hypot(dx, dz) || 1e-6, sx = hl < 1e-5 ? 1 : -dz / hl, sz = hl < 1e-5 ? 0 : dx / hl, ux = -dx * dy / (hl * L), uy = hl / L, uz = -dz * dy / (hl * L), kk = k || 0;
    const P = (q, i, j) => [q[0] + sx * i * w / 2 + ux * j * h / 2, q[1] + uy * j * h / 2, q[2] + sz * i * w / 2 + uz * j * h / 2];
    for(const [i, j, i2, j2, s] of [[-1, 1, 1, 1, 1], [1, 1, 1, -1, 0.85], [1, -1, -1, -1, 0.55], [-1, -1, -1, 1, 0.85]]) quad(kk, P(a, i, j), P(b, i, j), P(b, i2, j2), P(a, i2, j2), t, sh(col, s));
    quad(kk, P(a, 1, -1), P(a, -1, -1), P(a, -1, 1), P(a, 1, 1), t, col); quad(kk, P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1), t, col); }
  // 丸い柱・鈴の緒（n 角）
  function cyl(x, y, z, r, h, t, col, n, r2){ n = n || 8; r2 = r2 === undefined ? r : r2; for(let i = 0; i < n; i++){ const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [Math.cos(a), Math.sin(a)], C = [Math.cos(b), Math.sin(b)], u0 = t[0] + (t[2] - t[0]) * i / n, u1 = t[0] + (t[2] - t[0]) * (i + 1) / n, na = [A[0], 0, A[1]], nb = [C[0], 0, C[1]];
      const p = [x + A[0] * r, y, z + A[1] * r], q = [x + C[0] * r, y, z + C[1] * r], p2 = [x + A[0] * r2, y + h, z + A[1] * r2], q2 = [x + C[0] * r2, y + h, z + C[1] * r2];
      tri(0, q, p, p2, [u1, t[1]], [u0, t[1]], [u0, t[3]], col, nb, na, na); tri(0, q, p2, q2, [u1, t[1]], [u0, t[3]], [u1, t[3]], col, nb, na, nb); } }
  /* ---- 屋根 ----
     o: { w, df, db（棟から前・後ろの軒までの奥行）, he（軒の高さ）, rise, ty: "i" 入母屋 "k" 切妻・流造 "h" 寄棟・方形, tg（入母屋の破風の下端の割合）, up（軒の反り上がり）, m（材質）, tint, det }
     棟は x の向き。戻り値 = 棟の高さ・半分の長さと、x,z での屋根の下の面の高さ */
  const G = t => t * 0.68 + t * t * 0.32;   // 下がゆるく上が急な反り
  function roof(o){
    const { w, df, db, he, rise, ty, m, tint } = o, hw = w / 2, tg = ty === "i" ? (o.tg || 0.42) : ty === "h" ? 1 : 0, up = o.up === undefined ? 0.06 * Math.min(w, df + db) : o.up, dm = (df + db) / 2, kz = Math.min(1, dm / 2.4 + 0.12), run = ty === "k" ? 0 : Math.min(dm, hw * 0.96), th = o.th || 0.2, ov = ty === "i" ? Math.min(0.35, run * 0.12) : 0;
    const Y = (x, z) => { const t = Math.max(0, 1 - Math.abs(z) / (z >= 0 ? df : db)); return he + rise * G(t); };
    const lift = (x, z) => up * Math.pow(Math.min(1, Math.abs(x) / hw), 3) * Math.pow(Math.min(1, Math.abs(z) / (z >= 0 ? df : db)), 2);
    const HX = t => ty === "k" ? hw : t < tg ? hw - t * run : hw - tg * run + ov, gx = HX(1), sm = Math.min(w, df + db), ns = sm < 3 ? 3 : 4, nx = Math.max(sm < 3 ? 4 : 6, Math.min(12, Math.round(w / 2)));
    const pt = (sx, t, s) => { const z = s * (1 - t) * (s > 0 ? df : db), x = sx * HX(t); return [x, he + rise * G(t) + (ty === "k" ? up * Math.pow(Math.abs(sx), 4) * (1 - t) : lift(x, z)), z]; };
    const K = m === "k" ? 1 : 2, US = K === 1 ? 2.4 : 2.7, cl = (t, e) => sh(tint, 0.86 + 0.16 * t - (e || 0));
    // 前後の面。入母屋は破風の下端（t = tg）で段を分ける
    const TT = []; for(let i = 0; i <= ns; i++) TT.push(i / ns); if(ty === "i"){ let b = 1; for(let i = 1; i < ns; i++) if(Math.abs(TT[i] - tg) < Math.abs(TT[b] - tg)) b = i; TT[b] = tg; }
    for(const s of [1, -1]){ const D = s > 0 ? df : db, SL = Math.hypot(D, rise);
      for(let i = 0; i < ns; i++) for(let j = 0; j < nx; j++){ const t0 = TT[i], t1 = TT[i + 1], a = -1 + 2 * j / nx, b = -1 + 2 * (j + 1) / nx; let P = [pt(a, t0, s), pt(b, t0, s), pt(b, t1, s), pt(a, t1, s)];
        if(ty === "i" && i > 0 && Math.abs(t0 - tg) < 1e-6){ const f = HX(tg + 1e-9) / HX(tg - 1e-9); for(const q of [0, 1]) P[q][0] = (q ? b : a) * HX(tg + 1e-9); void f; }
        if(ty === "i" && Math.abs(t1 - tg) < 1e-6){ for(const q of [2, 3]) P[q][0] = (q === 2 ? b : a) * (hw - tg * run); }
        const U = p => [p[0] / US, (1 - Math.max(0, 1 - Math.abs(p[2]) / D)) * -SL / US], C = [cl(t0), cl(t0), cl(t1), cl(t1)];
        if(s < 0) P = [P[1], P[0], P[3], P[2]];
        tri(K, P[0], P[1], P[2], U(P[0]), U(P[1]), U(P[2]), [C[0], C[0], C[2]]); tri(K, P[0], P[2], P[3], U(P[0]), U(P[2]), U(P[3]), [C[0], C[2], C[2]]); } }
    // 横の面（入母屋・寄棟）
    if(ty !== "k") for(const s of [1, -1]){ const n2 = Math.max(2, Math.round(tg * ns)), nz = 6, SL = Math.hypot(run, rise); for(let i = 0; i < n2; i++) for(let j = 0; j < nz; j++){ const t0 = tg * i / n2, t1 = tg * (i + 1) / n2, f = (e, t) => { const z = e * (1 - t) * (e > 0 ? df : db), x = s * (hw - t * run); return [x, he + rise * G(t) + lift(x, z), z]; }, a = -1 + 2 * j / nz, b = -1 + 2 * (j + 1) / nz; let P = [f(b, t0), f(a, t0), f(a, t1), f(b, t1)]; if(s < 0) P = [P[1], P[0], P[3], P[2]];
        const U = (p, t) => [p[2] / US, -(1 - t) * SL / US], C0 = cl(t0, 0.03), C1 = cl(t1, 0.03); tri(K, P[0], P[1], P[2], U(P[0], t0), U(P[1], t0), U(P[2], t1), [C0, C0, C1]); tri(K, P[0], P[2], P[3], U(P[0], t0), U(P[2], t1), U(P[3], t1), [C0, C1, C1]); } }
    // 軒の厚みと軒裏（垂木の絵）。壁の線 o.in（軒先からの距離）まで
    const inn = o.inn || 0.6, wd = o.wood, ez = [[1, df], [-1, db]];
    const edge = (P, n, len) => { for(let i = 0; i < n; i++){ const a = P(i / n), b = P((i + 1) / n), a2 = [a[0], a[1] - th, a[2]], b2 = [b[0], b[1] - th, b[2]]; quad(0, a2, b2, b, a, TX.wood, sh(wd, 0.9)); } };
    const inY = (z) => Y(0, z) - th * 1.05;
    for(const [s, D] of ez){ edge(q => { const x = s * (-1 + 2 * q) * hw; return pt(x / hw, 0, s); }, nx, w);
      const zi = s * (D - inn); for(let j = 0; j < nx; j++){ const a = -1 + 2 * j / nx, b = -1 + 2 * (j + 1) / nx, xa = a * hw, xb = b * hw, k = ty === "k" ? 1 : (hw - inn) / hw, pa = pt(a, 0, s), pb = pt(b, 0, s); let q = [[xa * k, inY(zi), zi], [xb * k, inY(zi), zi], [pb[0], pb[1] - th, pb[2]], [pa[0], pa[1] - th, pa[2]]]; const n = Math.max(1, Math.round((xb - xa) / 1.8)), t = [TX.raft[0], TX.raft[1], TX.raft[0] + (TX.raft[2] - TX.raft[0]) * Math.min(1, (xb - xa) / 1.8 / n), TX.raft[3]]; if(s < 0) q = [q[1], q[0], q[3], q[2]]; quad(0, q[0], q[1], q[2], q[3], [t[0], t[3], t[2], t[1]], [sh(wd, 0.42), sh(wd, 0.42), sh(wd, 0.72), sh(wd, 0.72)]); } }
    if(ty !== "k") for(const s of [1, -1]){ const f = e => { const z = e * (e > 0 ? df : db), x = s * hw; return [x, he + lift(x, z), z]; }; edge(q => f(s * (1 - 2 * q)), 6, df + db); const xi = s * (hw - inn), yi = he + rise * G(Math.min(1, inn / run)) - th * 1.05; for(let j = 0; j < 6; j++){ const a = -1 + j / 3, b = -1 + (j + 1) / 3, pa = f(a), pb = f(b), zk = z => z > 0 ? z * (df - inn) / df : z * (db - inn) / db; let q = [[xi, yi, zk(pb[2])], [xi, yi, zk(pa[2])], [pa[0], pa[1] - th, pa[2]], [pb[0], pb[1] - th, pb[2]]]; if(s < 0) q = [q[1], q[0], q[3], q[2]]; quad(0, q[0], q[1], q[2], q[3], [TX.raft[0], TX.raft[3], TX.raft[2], TX.raft[1]], [sh(wd, 0.42), sh(wd, 0.42), sh(wd, 0.72), sh(wd, 0.72)]); } }
    // 妻（入母屋は破風の下端より上、切妻は壁の上の三角）と破風板
    const tb = ty === "i" ? tg : 0; if(ty !== "h") for(const s of [1, -1]){ const x = s * (ty === "i" ? hw - tg * run - 0.02 : hw - (o.gov === undefined ? Math.min(0.7, inn) : o.gov)), N = sm < 3 ? 3 : 4, L = []; for(let i = -N; i <= N; i++){ const t = 1 - Math.abs(i) / N * (1 - tb), z = Math.sign(i) * (1 - t) * (i > 0 ? df : db); L.push([z, he + rise * G(t) - th * 0.6]); }
      const y0 = L[0][1] + (ty === "i" ? 0.02 : 0), y1 = L[N][1]; for(let i = 0; i < 2 * N; i++){ const a = L[i], b = L[i + 1], u = q => [TX.gable[0] + (TX.gable[2] - TX.gable[0]) * (0.5 + 0.5 * q[0] / (q[0] > 0 ? df : db) / (1 - tb)), TX.gable[1] + (TX.gable[3] - TX.gable[1]) * (q[1] - y0) / (y1 - y0)], c = sh(wd, 1.0); let P = [[x, y0, a[0]], [x, y0, b[0]], [x, b[1], b[0]], [x, a[1], a[0]]]; const Uq = [u([a[0], y0]), u([b[0], y0]), u(b), u(a)]; if(s > 0){ tri(0, P[1], P[0], P[3], Uq[1], Uq[0], Uq[3], c); tri(0, P[1], P[3], P[2], Uq[1], Uq[3], Uq[2], c); } else { tri(0, P[0], P[1], P[2], Uq[0], Uq[1], Uq[2], c); tri(0, P[0], P[2], P[3], Uq[0], Uq[2], Uq[3], c); } }
      for(let i = 0; i < 2 * N; i++){ const a = L[i], b = L[i + 1], xo = s * (gx - 0.02), l = z => ty === "k" ? up * Math.min(1, Math.abs(z) / dm) : 0, d = 0.10; let q = [[x, a[1] - d, a[0]], [x, b[1] - d, b[0]], [xo, b[1] - d + l(b[0]), b[0]], [xo, a[1] - d + l(a[0]), a[0]]]; if(s > 0) q = [q[1], q[0], q[3], q[2]]; quad(0, q[0], q[1], q[2], q[3], TX.wood, sh(wd, 0.6)); }
      const xb = s * (gx - 0.03); for(let i = 0; i < 2 * N; i++){ const a = L[i], b = L[i + 1], q = ty === "k" ? up : 0; beam([xb, a[1] - 0.04 + q * Math.min(1, Math.abs(a[0]) / dm), a[0]], [xb, b[1] - 0.04 + q * Math.min(1, Math.abs(b[0]) / dm), b[0]], 0.09 * kz, 0.26 * kz, TX.wood, sh(wd, 1.12)); }
      if(o.det){ mute = false; box(xb + s * 0.05, y1 - 0.62 * kz, 0, 0.06 * kz, 0.5 * kz, 0.34 * kz, TX.wood, sh(wd, 1.2), { s: "" }); if(ty === "k" && rise > 0.8) box(s * (hw - inn * 0.6), he + rise * 0.25, 0, 0.08, 0.16, Math.min(df, db) * 1.1, TX.wood, sh(wd, 0.9), { s: "" }); mute = true; } }
    // 棟
    const ry = he + rise, rl = (ty === "h" ? Math.max(0.12, hw - run) : gx) , rh = o.rh === undefined ? (m === "k" ? 0.42 : 0.30) * Math.min(1, w / 7 + 0.35) : o.rh, rw = rh * 0.75, rc = sh(tint, m === "k" ? 0.80 : 0.92), RU = [0.02, 0.02, 0.02 + 2 * rl / US, 0.02 + rh / US];
    const rq = (a, b, c, d, k) => { tri(K, a, b, c, [RU[0], RU[1]], [RU[2], RU[1]], [RU[2], RU[3]], sh(rc, k)); tri(K, a, c, d, [RU[0], RU[1]], [RU[2], RU[3]], [RU[0], RU[3]], sh(rc, k)); };
    const X = rl, y = ry - 0.12, yt = ry + rh, e = 0;
    if(ty !== "h" || rl > 0.5){ rq([-X, y + e, rw / 2], [X, y + e, rw / 2], [X, yt + e, rw / 2.6], [-X, yt + e, rw / 2.6], 0.95); rq([X, y + e, -rw / 2], [-X, y + e, -rw / 2], [-X, yt + e, -rw / 2.6], [X, yt + e, -rw / 2.6], 0.85); rq([-X, yt + e, rw / 2.6], [X, yt + e, rw / 2.6], [X, yt + e, -rw / 2.6], [-X, yt + e, -rw / 2.6], 1.15);
      for(const s of [1, -1]) box(s * X, y + e - 0.1 * kz, 0, 0.16 * kz, rh * 1.45 + 0.1, rw * 1.4, TX.white, sh(tint, 0.62), { s: "" }); }
    else { box(0, ry - 0.15, 0, 0.7, 0.35, 0.7, TX.white, sh(tint, 0.7)); box(0, ry + 0.2, 0, 0.4, 0.3, 0.4, TX.white, sh(tint, 0.8)); cyl(0, ry + 0.5, 0, 0.16, 0.45, TX.white, sh(tint, 0.85), 8, 0.02); }
    // 隅棟・降り棟
    mute = false;
    if(o.det && ty !== "k" && m === "k") for(const s of [1, -1]) for(const q of [1, -1]){ let p = null; for(let i = 0; i <= 5; i++){ const t = tg * i / 5, z = q * (1 - t) * (q > 0 ? df : db), x = s * (hw - t * run), c = [x, he + rise * G(t) + lift(x, z) + 0.05, z]; if(p) beam(p, c, 0.2, 0.24, [0.02, 0.02, 0.3, 0.12], sh(tint, 0.85), K); p = c; } }
    if(o.det && ty !== "h" && m === "k") for(const s of [1, -1]) for(const q of [1, -1]){ let p = null; for(let i = 0; i <= 4; i++){ const t = 1 - (1 - tb) * i / 4 * 0.94, z = q * (1 - t) * (q > 0 ? df : db), x = s * (gx - 0.28), c = [x, he + rise * G(t) + (ty === "k" ? up * (1 - t) : 0) + 0.05, z]; if(p) beam(p, c, 0.17, 0.2, [0.02, 0.02, 0.3, 0.12], sh(tint, 0.85), K); p = c; } }
    // 千木・鰹木
    if(o.chigi && o.det){ for(const s of [1, -1]) for(const q of [1, -1]){ const x = s * (gx - 0.25); beam([x, yt + e - 0.25, -q * 0.35], [x, yt + e + 0.85 * o.chigi, q * 0.55 * o.chigi], 0.09, 0.16, TX.wood, sh(wd, 1.1)); } const n = Math.max(3, Math.round(rl * 1.1) | 1); for(let i = 0; i < n; i++){ const x = (i / (n - 1) - 0.5) * 2 * (gx - 0.9); beam([x, yt + e + 0.09, -0.42 * o.chigi], [x, yt + e + 0.09, 0.42 * o.chigi], 0.2, 0.2, TX.wood, sh(wd, 1.05)); } }
    return { ry, Y, th }; }
  /* ---- 壁 ----  x0..x1, z0..z1 の四角の胴。面ごとの柱間の絵。kinds: { f, b, l, r } 柱間 i / n → 絵の名前 */
  function walls(x0, x1, z0, z1, y0, y1, kf, col, wood, det, bay){ bay = bay || 1.9; const r = [];
    for(const [side, ax, az, bx, bz] of [["f", x0, z1, x1, z1], ["r", x1, z1, x1, z0], ["b", x1, z0, x0, z0], ["l", x0, z0, x0, z1]]){ const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / bay)), nn = side === "f" && n % 2 === 0 && n > 1 && kf.odd ? n + 1 : n;
      for(let i = 0; i < nn; i++){ const p = [ax + (bx - ax) * i / nn, az + (bz - az) * i / nn], q = [ax + (bx - ax) * (i + 1) / nn, az + (bz - az) * (i + 1) / nn], k = kf(side, i, nn); if(!k) continue; const lo = sh(col, 0.82), hi = sh(col, 0.66); quad(0, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], TX[k], [lo, lo, hi, hi]); r.push([side, i, nn, p, q]); }
      if(det) for(let i = 0; i <= nn; i++){ const px = ax + (bx - ax) * i / nn, pz = az + (bz - az) * i / nn; if(i < nn) cyl(px, y0 - 0.02, pz, det === 2 ? 0.075 : 0.11, y1 - y0 + 0.04, TX.wood, wood, det === 2 ? 4 : 8); } }
    if(det === 1) for(const y of [y0 + 0.06, y0 + (y1 - y0) * 0.76, y1 - 0.12]) for(const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]) beam([ax, y, az], [bx, y, bz], 0.2, 0.15, TX.wood, sh(wood, 0.95));
    return r; }
  const W0 = [0.62, 0.46, 0.33], RED = [0.74, 0.20, 0.11], STONE = [0.72, 0.71, 0.68], PAPER = [0.97, 0.96, 0.92], GOLD = [0.86, 0.66, 0.24];
  let PD = 0.6;   // 柱の足をのばす長さ（傾いた地面でも浮かないように）
  function steps(x, z, w, y1, col, dir){ const n = Math.max(2, Math.round(y1 / 0.2)), r = 0.27; for(let i = 0; i < n; i++) box(x, -PD, z + dir * (r * (n - i - 0.5)), w, PD + y1 * (i + 1) / (n + 1), r, TX.step, col, { ao: 0.7 }); return n * r; }
  function saisen(x, y, z, w, col){ const d = 0.56, h = 0.62; box(x, y + 0.06, z, w, h - 0.06, d, TX.board, col, { ao: 0.75 }); for(const s of [-1, 1]) box(x + s * (w / 2 - 0.06), y, z, 0.12, 0.08, d + 0.06, TX.wood, sh(col, 0.8)); quad(0, [x - w / 2 + 0.05, y + h + 0.005, z + d / 2 - 0.05], [x + w / 2 - 0.05, y + h + 0.005, z + d / 2 - 0.05], [x + w / 2 - 0.05, y + h + 0.005, z - d / 2 + 0.05], [x - w / 2 + 0.05, y + h + 0.005, z - d / 2 + 0.05], TX.slat, sh(col, 1.1)); for(const [a, b] of [[1, 0], [-1, 0]]) box(x + a * (w / 2), y + h - 0.05, z, 0.07, 0.11, d + 0.08, TX.wood, sh(col, 1.1)); for(const s of [-1, 1]) box(x, y + h - 0.05, z + s * d / 2, w + 0.1, 0.11, 0.07, TX.wood, sh(col, 1.1)); }
  function rope(x, y0, y1, z){ const n = 7; for(let i = 0; i < n; i++){ const a = y0 + (y1 - y0) * i / n; cyl(x, a, z, 0.045, (y1 - y0) / n, TX.white, i % 2 ? [0.80, 0.16, 0.13] : PAPER, 6); } cyl(x, y0 - 0.22, z, 0.10, 0.24, TX.white, [0.80, 0.16, 0.13], 6, 0.05); cyl(x, y1, z, 0.05, 0.13, TX.white, GOLD, 8, 0.14); cyl(x, y1 + 0.13, z, 0.14, 0.13, TX.white, GOLD, 8, 0.05); }
  function shimenawa(x0, x1, y, z, r){ const n = 8, sag = Math.min(0.28, (x1 - x0) * 0.08), P = i => { const u = i / n; return [x0 + (x1 - x0) * u, y - sag * 4 * u * (1 - u), z]; }, C = [0.80, 0.70, 0.45]; for(let i = 0; i < n; i++){ const k = 0.6 + 0.4 * Math.sin(Math.PI * (i + 0.5) / n); beam(P(i), P(i + 1), r * 2 * k, r * 2 * k, TX.white, i % 2 ? C : sh(C, 0.88)); }
    for(const u of [0.2, 0.4, 0.6, 0.8]){ const p = P(u * n); let x = p[0], yy = p[1] - r; for(let k = 0; k < 3; k++){ const w = 0.11, h = 0.15; quad(0, [x, yy - h, z + 0.02], [x + w, yy - h, z + 0.02], [x + w, yy, z + 0.02], [x, yy, z + 0.02], TX.white, PAPER); quad(0, [x + w, yy - h, z + 0.01], [x, yy - h, z + 0.01], [x, yy, z + 0.01], [x + w, yy, z + 0.01], TX.white, sh(PAPER, 0.8)); x += (k % 2 ? -1 : 1) * 0.055; yy -= h * 0.82; } } }
  // 縁（ぬれ縁）と高欄。胴の周り e の幅。前の真ん中 gap は階段のために開ける
  function engawa(x0, x1, z0, z1, y, e, gap, col, rail, sides, gx){ gx = gx || 0; const o = [["f", x0 - e, z1 + e / 2, x1 + e, e], ["l", x0 - e / 2, (z0 + z1) / 2, e, z1 - z0], ["r", x1 + e / 2, (z0 + z1) / 2, e, z1 - z0], ["b", x0 - e, z0 - e / 2, x1 + e, e]];
    for(const [s, a, b, c, d] of o){ if(!sides.includes(s)) continue; if(s === "f" || s === "b") box((a + c) / 2, y - 0.12, b, c - a, 0.12, d, TX.deck, col, { s: "" }); else box(a, y - 0.12, b, c, 0.12, d, TX.deck, col, { s: "" }); }
    const P = [], add = (xa, za, xb, zb) => { const L = Math.hypot(xb - xa, zb - za), n = Math.max(1, Math.round(L / 1.7)); for(let i = 0; i <= n; i++) P.push([xa + (xb - xa) * i / n, za + (zb - za) * i / n]); if(rail) for(const [h, t] of [[0.62, 0.075], [0.40, 0.05], [0.10, 0.06]]) beam([xa, y + h, za], [xb, y + h, zb], t, t, TX.wood, col); }, E = e - 0.08;
    if(sides.includes("f")){ if(gap){ add(x0 - E, z1 + E, gx - gap / 2, z1 + E); add(gx + gap / 2, z1 + E, x1 + E, z1 + E); } else add(x0 - E, z1 + E, x1 + E, z1 + E); } if(sides.includes("l")) add(x0 - E, z0, x0 - E, z1 + E); if(sides.includes("r")) add(x1 + E, z1 + E, x1 + E, z0); if(sides.includes("b")) add(x0 - E, z0 - E, x1 + E, z0 - E);
    for(const [x, z] of P){ box(x, -PD, z, 0.1, y - 0.1 + PD, 0.1, TX.wood, sh(col, 0.7)); if(rail) box(x, y, z, 0.085, 0.72, 0.085, TX.wood, col); } }
  function podium(x0, x1, z0, z1, y, lo, k){ box((x0 + x1) / 2, lo, (z0 + z1) / 2, x1 - x0, y - lo, z1 - z0, TX.stone, sh(STONE, k || 0.9), { ao: 0.72 }); }
  /* ---- 建物の種類 ----
     b: 一覧の 1 棟。x, z, y（前の地面）, lo（まわりの低い地面との差）, yw, w, d, he, k, ty, m, c（屋根の色）, s: "j" 神社 "t" 寺ほか、f: 前の付け方、ex: 付いている棟
     det = 0: 母屋、1: 細部 */
  // 屋根の下で、前の壁 z1・後ろの壁 z0 の両方が屋根の下に収まる高さ
  const under = (R, z1, z0, gap) => R.he + R.rise * Math.min(G(Math.max(0, Math.min(1, 1 - z1 / R.df))), G(Math.max(0, Math.min(1, 1 + z0 / R.db)))) - gap;
  const COL = b => { const r = H(b.x, b.z), base = b.red ? RED : sh(W0, 0.86 + 0.3 * r); return base; };
  function hall(b, det){ const { w, d, he } = b, dm = d / 2, e = Math.min(1.7, Math.max(0.42, 0.17 * Math.min(w, d))), wd = COL(b), rise = b.rise, jn = b.s === "j", fl = b.fl, R = { w, df: dm, db: dm, he, rise, ty: b.ty, m: b.m, tint: b.c, inn: e, wood: wd, det, tg: 0.4 };
    if(b.ty === "n"){ R.ty = "k"; R.df = d * 0.60; R.db = d * 0.40; M = shift(b, 0, d * 0.10 * -1); }   // 流造: 棟を後ろへ寄せ、前の流れを長く
    const zo = b.ty === "n" ? d * 0.10 : 0, x1 = w / 2 - (b.ty === "n" || b.ty === "k" ? Math.min(e, 0.75) : e), z1 = dm + zo - e * (b.ty === "n" ? 1.9 : 1), z0 = -dm + zo + e * (b.ty === "n" ? 0.8 : 1), top = Math.min(he + rise * 0.55, under(R, z1, z0, 0.2)), lo = -b.lo - 0.25;
    if(!det){ const rf = roofOnly(R);
      podium(-x1 - 0.25, x1 + 0.25, z0 - 0.25, z1 + 0.25, Math.min(0.28, fl), lo);
      const F = b.pl ? "plas" : "board", open = jn || b.s === "t";
      const kf = (s, i, n) => { if(s === "f") return open ? "door" : i === (n >> 1) ? "door" : "win"; if(s === "b") return F; return i === (s === "r" ? 0 : n - 1) && open ? "grille" : F; }; kf.odd = true;
      if(fl > 0.35) box(0, 0.2, (z0 + z1) / 2, 2 * x1 - 0.5, fl - 0.1, z1 - z0 - 0.5, TX.white, [0.10, 0.09, 0.08], { s: "ud" });
      walls(-x1, x1, z0, z1, fl > 0.35 ? fl - 0.08 : 0.25, top, kf, [1, 1, 1], wd, 0); void rf; }
    else { roofDet(R, b);
      const kf = () => null; kf.odd = true; walls(-x1, x1, z0, z1, fl > 0.35 ? fl - 0.08 : 0.25, top, kf, wd, wd, 1);
      const sw = Math.min(3.2, Math.max(1.3, 2 * x1 * 0.34)), ex = b.ko ? Math.max(-x1 + sw * 0.55, Math.min(x1 - sw * 0.55, b.ko[0])) : 0, ew = Math.min(1.15, e - 0.12); if(fl > 0.35 && ew > 0.35){ engawa(-x1, x1, z0, z1, fl, ew, b.ns ? 0 : sw + 0.1, sh(wd, 1.05), b.ns || jn && fl > 0.55, "flr", ex); if(!b.ns) steps(ex, z1 + ew, sw, fl, sh(wd, 1.05), 1); }
      else if(fl > 0.2 && !b.ns) steps(ex, z1 + 0.2, sw, 0.28, STONE, 1);
      rafters(R, x1, z0, z1, wd);
      if(jn || b.s === "t"){ const yb = fl > 0.35 ? fl : 0.28; saisen(ex, yb, z1 + Math.min(0.62, ew * 0.55 + 0.1), Math.min(1.5, sw * 0.6), sh(wd, 1.1)); if(jn){ rope(ex, yb + 1.05, Math.min(top - 0.3, he + rise * G(Math.max(0, 1 - (z1 + 0.62) / R.df)) - 0.62), z1 + 0.62); shimenawa(ex - sw * 0.62, ex + sw * 0.62, top - 0.28, z1 + 0.18, 0.10); } box(ex, top - 0.62, z1 + 0.14, 0.9, 0.42, 0.07, TX.board, [1.15, 1.15, 1.15], { s: "" }); } }
    if(b.ko) kohai(b, R, det, wd, zo); }
  const roofOnly = R => roof(Object.assign({}, R, { det: 0 }));
  // 細部の屋根（降り棟・隅棟・懸魚・千木）は、屋根の面を二重に作らないように線の物だけ
  function roofDet(R, b){ mute = true; try { roof(Object.assign({}, R, { det: 1, chigi: b.chigi || 0 })); } finally { mute = false; } }
  function rafters(R, x1, z0, z1, wd){ if(R.w < 3.2) return; const c = sh(wd, 0.85), p = R.w > 14 ? 0.55 : 0.42, th = 0.2; for(const [s, D, zi] of [[1, R.df, z1], [-1, R.db, z0]]) for(let x = -R.w / 2 + 0.25; x < R.w / 2 - 0.2; x += p){ const k = Math.abs(x) / (R.w / 2), up = (R.ty === "k" ? Math.pow(k, 4) : Math.pow(k, 3)) * 0.06 * Math.min(R.w, R.df + R.db), t1 = Math.max(0, 1 - Math.abs(zi) / D), sg = R.rise * 0.08 * t1 * t1; beam([x * 0.985, R.he + R.rise * G(t1) - th - 0.06 - sg, zi], [x, R.he + up - th - 0.05 - sg * 0.5, s * (D - 0.06)], 0.07, 0.09, TX.wood, c); } }
  // 向拝: 前の屋根を延ばして柱で受ける。b.ko = [横の位置, 幅, 出]
  function kohai(b, R, det, wd, zo){ const [x, w, dp] = b.ko, z0 = R.df - 0.35, z1 = R.df + dp, ya = R.he + 0.02 + R.rise * G(0.35 / R.df) + 0.05, yb = R.he - dp * 0.30, h = w / 2, th = 0.16, K = R.m === "k" ? 1 : 2, US = K === 1 ? 2.4 : 2.7, n = 6, uy = q => 0.05 * w * Math.pow(Math.abs(q), 3);
    if(!det){ const P = (q, t) => [x + q * h, ya + (yb - ya) * (t * 1.18 - t * t * 0.18) + uy(q) * t, z0 + (z1 - z0) * t]; for(let i = 0; i < n; i++) for(let j = 0; j < 3; j++){ const a = -1 + 2 * i / n, c = -1 + 2 * (i + 1) / n, t0 = j / 3, t1 = (j + 1) / 3, A = P(a, t1), D = P(c, t1), E = P(c, t0), F = P(a, t0), U = q => [q[0] / US, -(q[2]) / US]; tri(K, A, D, E, U(A), U(D), U(E), sh(R.tint, 0.88)); tri(K, A, E, F, U(A), U(E), U(F), sh(R.tint, 0.88)); }
      for(let i = 0; i < n; i++){ const a = -1 + 2 * i / n, c = -1 + 2 * (i + 1) / n, A = P(a, 1), D = P(c, 1), A0 = P(a, 0), D0 = P(c, 0); quad(0, [A[0], A[1] - th, A[2]], [D[0], D[1] - th, D[2]], D, A, TX.wood, sh(wd, 1.0)); quad(0, [A0[0], A0[1] - th, A0[2]], [D0[0], D0[1] - th, D0[2]], [D[0], D[1] - th, D[2]], [A[0], A[1] - th, A[2]], [TX.raft[0], TX.raft[3], TX.raft[2], TX.raft[1]], sh(wd, 0.55)); }
      for(const s of [-1, 1]){ const A = P(s, 1), D = P(s, 0); let q = [[A[0], A[1] - th, A[2]], [D[0], D[1] - th, D[2]], D, A]; if(s < 0) q = [q[1], q[0], q[3], q[2]]; quad(0, q[0], q[1], q[2], q[3], TX.wood, sh(wd, 1.05)); } }
    const px = h - Math.min(0.5, w * 0.1), pz = z1 - 0.45, py = yb - th;   // 柱と虹梁
    for(const s of [-1, 1]){ box(x + s * px, -PD, pz, 0.42, 0.18 + PD, 0.42, TX.stone, STONE); box(x + s * px, 0.18, pz, 0.2, py - 0.18, 0.2, TX.wood, wd); }
    beam([x - px - 0.3, py - 0.28, pz], [x + px + 0.3, py - 0.28, pz], 0.17, 0.26, TX.wood, sh(wd, 1.08));
    if(det){ for(const s of [-1, 1]){ box(x + s * px, py - 0.12, pz, 0.34, 0.14, 0.34, TX.wood, sh(wd, 1.1), { s: "" }); beam([x + s * px, py - 0.3, pz], [x + s * px, R.he - 0.05, R.df * 0.72], 0.13, 0.2, TX.wood, wd); } box(x, py - 0.15, pz, 0.7, 0.16, 0.1, TX.wood, sh(wd, 1.2), { s: "" }); if(b.s === "j") shimenawa(x - px * 0.9, x + px * 0.9, py - 0.42, pz + 0.12, 0.12); } }
  const shift = (b, x, z) => { const c = Math.cos(b.yw), s = Math.sin(b.yw); return [b.x + x * c + z * s, b.y, b.z - x * s + z * c, c, s]; };
  // 幣殿・渡り廊下: 棟が前後の低い棟。壁は板と格子
  function neck(b, det){ const { w, d, he, rise } = b, wd = COL(b), e = Math.min(0.55, w * 0.14), R = { w: d, df: w / 2, db: w / 2, he, rise, ty: "k", m: b.m, tint: b.c, inn: e, wood: wd, det, up: 0.02, gov: 0.05 }, top = he + rise * G(e / (w / 2)) - 0.16, yw0 = M; M = rot(b); if(!det) roofOnly(R); else roofDet(R, b); M = yw0;
    const x1 = w / 2 - e, z1 = d / 2; if(!det){ podium(-x1 - 0.1, x1 + 0.1, -z1, z1, 0.25, -b.lo - 0.25); const kf = s => s === "l" || s === "r" ? "grille" : "board"; walls(-x1, x1, -z1, z1, Math.max(0.25, b.fl - 0.1), top, kf, [1, 1, 1], wd, 0); if(b.fl > 0.4) box(0, 0.2, 0, 2 * x1 - 0.1, b.fl - 0.2, d - 0.05, TX.white, [0.12, 0.11, 0.10], { s: "ud" }); } else { const kf = () => null; walls(-x1, x1, -z1, z1, Math.max(0.25, b.fl - 0.1), top, kf, wd, wd, 2); } }
  const rot = b => { const a = b.yw + Math.PI / 2; return [b.x, b.y, b.z, Math.cos(a), Math.sin(a)]; };
  // 本殿: 高い床・流造（または入母屋）・千木
  function honden(b, det){ const { w, d, he, rise, fl } = b, wd = COL(b), e = Math.min(1.1, 0.17 * Math.min(w, d)), nag = b.ty === "n", R = { w, df: nag ? d * 0.6 : d / 2, db: nag ? d * 0.4 : d / 2, he, rise, ty: nag ? "k" : b.ty, m: b.m, tint: b.c, inn: nag ? e * 1.2 : e, wood: wd, det, tg: 0.45, chigi: 0 }, zo = nag ? d * 0.1 : 0; if(nag) M = shift(b, 0, -d * 0.1);
    const x1 = w / 2 - e, z1 = d / 2 + zo - (nag ? Math.max(e * 2.1, d * 0.24) : e), z0 = -d / 2 + zo + e * (nag ? 0.7 : 1), top = under(R, z1, z0, 0.22), ew = Math.min(0.9, e - 0.05);
    if(!det){ roofOnly(R); podium(-x1 - 0.45, x1 + 0.45, z0 - 0.3, z1 + 0.6, 0.4, -b.lo - 0.25, 0.95); const kf = (s, i, n) => s === "f" ? "door" : "board"; kf.odd = true; walls(-x1, x1, z0, z1, fl, top, kf, [1, 1, 1], wd, 0); box(0, 0.35, (z0 + z1) / 2, 2 * x1 - 0.3, fl - 0.35, z1 - z0 - 0.3, TX.white, [0.14, 0.12, 0.10], { s: "ud" }); if(nag) for(const s of [-1, 0.33, -0.33, 1]) if(w > 4 || Math.abs(s) === 1) box(s * x1, 0.35, R.df - 0.5, 0.17, he - 0.5, 0.17, TX.wood, wd); }
    else { roofDet(R, b); const kf = () => null; kf.odd = true; walls(-x1, x1, z0, z1, fl, top, kf, wd, wd, 1); if(ew > 0.3) engawa(-x1, x1, z0, z1, fl, ew, Math.min(2, x1), sh(wd, 1.08), true, "flr"); if(!b.ns) steps(0, z1 + Math.max(0, ew), Math.min(2.2, x1 * 1.1), fl, sh(wd, 1.05), 1); rafters(R, x1, z0, z1, wd); } }
  // 小さい社（末社・ほこら・小堂）
  function hokora(b, det){ const { w, d, he, rise } = b, wd = COL(b), e = 0.16 * Math.min(w, d), nag = b.ty === "n", R = { w, df: nag ? d * 0.6 : d / 2, db: nag ? d * 0.4 : d / 2, he, rise, ty: nag ? "k" : b.ty, m: b.m, tint: b.c, inn: e, wood: wd, det, th: 0.09, up: 0.04 * w, rh: 0.12 + 0.05 * w }, zo = nag ? d * 0.1 : 0; if(nag) M = shift(b, 0, -d * 0.1);
    const x1 = w / 2 - e, z1 = d / 2 + zo - (nag ? d * 0.26 : e), z0 = -d / 2 + zo + e, fl = b.fl, top = under(R, z1, z0, 0.1), x2 = w / 2 - 0.06;
    if(!det){ roofOnly(R); podium(-x2, x2, -d / 2 + zo + 0.04, d / 2 + zo - 0.04, Math.max(0.15, fl - 0.12), -b.lo - 0.2, 1); const kf = (s, i, n) => s === "f" ? "door" : b.pl ? "plas" : "board"; walls(-x1, x1, z0, z1, fl - 0.12, top, kf, [1, 1, 1], wd, 0, 1.3); }
    else { roofDet(R, b); box(0, fl - 0.12, (z1 + z0) / 2 + 0.12, 2 * x1 + 0.18, 0.09, z1 - z0 + 0.42, TX.deck, sh(wd, 1.1), { s: "" }); for(const s of [-1, 1]){ box(s * x1, fl - 0.05, z1, 0.09, top - fl, 0.09, TX.wood, wd); if(nag) box(s * (x1 - 0.02), fl - 0.12, d / 2 + zo - 0.2, 0.09, he - fl + 0.02, 0.09, TX.wood, wd); }
      if(b.s === "j"){ shimenawa(-x1 * 0.95, x1 * 0.95, top - 0.06, z1 + 0.10, 0.05); if(w > 1.3 && b.lo < 0.5) saisen(0, 0.02, d / 2 + zo + 0.28, Math.min(0.9, w * 0.5), sh(wd, 1.1)); } } }
  // 随神門・山門: 真ん中が通れる 3 間の門
  function gate(b, det){ const { w, d, he, rise } = b, wd = COL(b), e = Math.min(1.1, 0.16 * Math.min(w, d * 1.4)), R = { w, df: d / 2, db: d / 2, he, rise, ty: b.ty, m: b.m, tint: b.c, inn: e, wood: wd, det, tg: 0.4 }, x1 = w / 2 - Math.max(0.5, e * 0.8), z1 = d / 2 - e, top = he + rise * G(e / (d / 2)) - 0.18, g = Math.max(1.0, x1 * 0.36);
    if(!det){ roofOnly(R); podium(-x1 - 0.3, x1 + 0.3, -z1 - 0.3, z1 + 0.3, 0.12, -b.lo - 0.25); for(const s of [-1, 1]){ const a = Math.min(s * g, s * x1), c = Math.max(s * g, s * x1); walls(a, c, -z1, z1, 0.1, top, (q) => q === "f" ? "grille" : b.pl ? "plas" : "board", [1, 1, 1], wd, 0, 2.4); } box(0, top - 0.42, 0, 2 * g, 0.4, 2 * z1, TX.wood, sh(wd, 0.8), { s: "u" }); }
    else { roofDet(R, b); for(const s of [-1, 1]) for(const x of [g, x1]) for(const z of [-z1, 0, z1]) cyl(s * x, 0.1, z, 0.13, top - 0.1, TX.wood, wd, 8); for(const z of [-z1, z1]) for(const y of [top - 0.15, top * 0.72]) beam([-x1, y, z], [x1, y, z], 0.16, 0.18, TX.wood, sh(wd, 1.05)); rafters(R, x1, -z1, z1, wd); if(b.s === "j") shimenawa(-g, g, top * 0.72 - 0.12, z1 + 0.12, 0.10); } }
  // 社務所・庫裏・離れ: 白壁と腰板、窓、瓦屋根
  function house(b, det){ const { w, d, he, rise } = b, wd = COL(b), e = Math.min(0.75, 0.12 * Math.min(w, d)), R = { w, df: d / 2, db: d / 2, he, rise, ty: b.ty, m: b.m, tint: b.c, inn: e, wood: wd, det, tg: 0.45, up: 0.02 * Math.min(w, d), th: 0.16 }, x1 = w / 2 - e, z1 = d / 2 - e, top = he + rise * G(e / (d / 2)) - 0.14, fs = Math.max(1, Math.round(top / 3.1));
    if(!det){ roofOnly(R); podium(-x1 - 0.05, x1 + 0.05, -z1 - 0.05, z1 + 0.05, 0.3, -b.lo - 0.25, 0.8); for(let k = 0; k < fs; k++){ const y0 = k ? top * k / fs : 0.28, y1 = top * (k + 1) / fs, h = H(b.x + k, b.z); const kf = (s, i, n) => s === "f" && !k && i === (n >> 1) ? "door" : H(i * 3.1 + b.x, k + b.z + s.charCodeAt(0)) < (s === "f" ? 0.62 : 0.34) ? "win" : "plas"; void h; walls(-x1, x1, -z1, z1, y0, y1, kf, [1, 1, 1], wd, 0, 1.9); } }
    else { roofDet(R, b); if(fs > 1) for(const [ax, az, bx, bz] of [[-x1, z1, x1, z1], [x1, z1, x1, -z1], [x1, -z1, -x1, -z1], [-x1, -z1, -x1, z1]]) beam([ax, top / fs, az], [bx, top / fs, bz], 0.16, 0.2, TX.wood, sh(wd, 0.8)); box(0, 0, z1 + 0.35, 1.7, 0.18, 0.7, TX.stone, STONE); } }
  // 下屋: 母屋の横に付く片流れ
  function lean(b, det){ if(det) return; const { w, d, he } = b, wd = COL(b), rise = b.rise, K = b.m === "k" ? 1 : 2, US = K === 1 ? 2.4 : 2.7, h = w / 2, q = d / 2, th = 0.14, y0 = he, y1 = he + rise, U = p => [p[0] / US, -p[2] / US], A = [-h, y0, q], D = [h, y0, q], E = [h, y1, -q], F = [-h, y1, -q], c = sh(b.c, 0.9); tri(K, A, D, E, U(A), U(D), U(E), c); tri(K, A, E, F, U(A), U(E), U(F), c);
    quad(0, [-h, y0 - th, q], [h, y0 - th, q], D, A, TX.wood, wd); for(const s of [-1, 1]){ let P = [[s * h, y0 - th, q], [s * h, y1 - th, -q], [s * h, y1, -q], [s * h, y0, q]]; if(s < 0) P = [P[1], P[0], P[3], P[2]]; quad(0, P[0], P[1], P[2], P[3], TX.wood, wd); } quad(0, [-h, y1 - th, -q], [h, y1 - th, -q], [h, y0 - th, q], [-h, y0 - th, q], TX.wood, sh(wd, 0.5));
    const e = Math.min(0.45, d * 0.2), x1 = h - Math.min(0.3, w * 0.08), z1 = q - e, yt = y0 - th + rise * e / d; podium(-x1, x1, -q, z1, 0.25, -b.lo - 0.25, 0.8); walls(-x1, x1, -q, z1, 0.22, yt, (s, i) => s === "b" ? null : H(i + b.x, b.z) < 0.4 ? "win" : b.s === "j" ? "board" : "plas", [1, 1, 1], wd, 0); }
  // もとの地図で池や川の水面が境内にかかる所は、社殿のまわりと参道だけ陸にする。W = 水位の升
  function dry(W){ if(J && J.dry){ let k = 0; for(const d of J.dry){ k += d; if(k < W.length) W[k] = -32768; } } }
  const KIND = { hall, neck, honden, hokora, gate, house, lean };
  // 斜面の社: 石垣の上の前庭と、下の地面までの石段。b.tr = [前へ出す長さ, 段の高さの合計（0 なら石段なし）, 段の勾配（奥行き÷高さ）]
  const SW = b => Math.min(2.6, b.w * 0.6);
  function terrace(b){ const [e, g, rn, dp] = b.tr, h = b.w / 2 + 0.3, z = b.d / 2 + e; podium(-h, h, -b.d / 2, z, 0.02, -Math.max(dp, b.lo + 0.4), 0.95); if(!g) return; const n = Math.max(1, Math.round(g / 0.19)), r = g * rn / n, sw = SW(b), x = b.ko ? b.ko[0] : 0; for(let i = 1; i < n; i++) box(x, -g - 0.4, z + r * (i - 0.5), sw, g + 0.4 - g * i / n, r, TX.stone, STONE, { ao: 0.8 }); for(const s of [-1, 1]) beam([x + s * (sw / 2 + 0.13), 0.12, z - 0.1], [x + s * (sw / 2 + 0.13), 0.12 - g, z + g * rn], 0.26, 0.42, TX.stone, sh(STONE, 0.95)); }
  // 前庭と石段の上の高さ（徒歩で上れるように）。無い所は null
  // v405: 1 点ごとに全部の社を見ていたので、30m の升（30m 以内の社だけ、一覧の順）で引く
  let TR = null; function step(x, z){ if(!J) return null; if(!TR){ TR = new Map(); for(const b of J.L) if(b.tr) for(let i = Math.floor((b.x - 30) / 30); i <= Math.floor((b.x + 30) / 30); i++) for(let j = Math.floor((b.z - 30) / 30); j <= Math.floor((b.z + 30) / 30); j++){ const q = i * 65536 + j; let L = TR.get(q); if(!L) TR.set(q, L = []); L.push(b); } }
    const LL = TR.get(Math.floor(x / 30) * 65536 + Math.floor(z / 30)); if(!LL) return null; for(let i = 0; i < LL.length; i++){ const b = LL[i], dx = x - b.x, dz = z - b.z; if(Math.abs(dx) > 30 || Math.abs(dz) > 30) continue; const c = Math.cos(b.yw), s = Math.sin(b.yw), u = dx * c - dz * s, v = dx * s + dz * c, [e, g, rn] = b.tr, z0 = b.d / 2 + e; if(v < b.d / 2 - 0.6 || Math.abs(u) > b.w / 2 + 0.3 && v <= z0) continue; if(v <= z0) return b.y + 0.02; if(g && v < z0 + g * rn && Math.abs(u - (b.ko ? b.ko[0] : 0)) <= SW(b) / 2) return b.y - (v - z0) / rn; } return null; }
  function make(b, det){ M = shift(b, 0, 0); PD = b.tr ? 0.1 : 0.6 + b.lo; if(b.tr && !det) terrace(b); KIND[b.k](b, det); }
  /* ---- 一覧の読み込み・箱を消す ---- */
  const F = ["k", "x", "z", "y", "lo", "yw", "w", "d", "he", "rise", "fl", "ty", "m", "c", "s", "x2"];
  function unpack(j){ J = j; byTile = new Map(); cells = new Map(); J.L = J.b.map((r, i) => { const b = {}; F.forEach((k, n) => { b[k] = r[n]; }); b.yw = b.yw * Math.PI / 180; const hx = b.c; b.c = [parseInt(hx.slice(0, 2), 16) / 255, parseInt(hx.slice(2, 4), 16) / 255, parseInt(hx.slice(4, 6), 16) / 255]; Object.assign(b, b.x2 || {}); b.i = i; return b; });
    for(const b of J.L){ const t = Math.floor(b.x / 800) + "_" + Math.floor(b.z / 800); (byTile.get(t) || byTile.set(t, []).get(t)).push(b); const c = Math.floor(b.x / CELL) + "_" + Math.floor(b.z / CELL); (cells.get(c) || cells.set(c, []).get(c)).push(b); } for(const L of byTile.values()) L.sort((a, b) => Math.floor(a.x / 200) - Math.floor(b.x / 200) || a.z - b.z); return J.L; }
  function init(){ if(!on) return Promise.resolve(); if(ready) return ready; return ready = getJSON("data/shrine.json").then(j => { unpack(j); }).catch(e => { console.warn("shrine", e); J = null; }); }
  // 箱の三角形を潰す（チャンク "file:pos" ごとの番号）。全部消えるチャンクは true（描かない）
  function apply(c, q){ if(!J) return false; const L = J.kill[c.file + ":" + c.pos]; if(!L) return false; const nt = (c.count / 3) | 0; if(L === 1){ st.kill += nt; return true; } let t = 0; for(const d of L){ t += d; const b = t * 9; for(let k = 3; k < 9; k++) q[b + k] = q[b + (k % 3)]; } st.kill += L.length; return false; }
  function tex(u, rep, aniso){ const t = new THREE.TextureLoader().load(u); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso || 4; return t; }
  function materials(){ if(mats) return mats; const f = ["data/shrine_tex.jpg", "data/shrine_kawara.jpg", "data/shrine_copper.jpg"]; mats = f.map((u, i) => { const m = new THREE.MeshLambertMaterial({ map: tex(u, i > 0), vertexColors: true, color: new THREE.Color(...[[0.86, 0.96, 1.14], [1, 1, 1], [1, 1, 1]][i]) }); try { NightL.patch(m, 0.4); Env.patch(m, "color"); } catch(e){ console.warn("shrine mat", e); } return m; }); return mats; }
  // 地面の高さに合わせる（1 棟に 1 回）
  function seat(b){ if(b.g) return; b.g = 1; const h = (x, z) => { try { return Car.hAt(x, z, b.y + 1); } catch(e){ return NaN; } }, s = Math.sin(b.yw), c = Math.cos(b.yw), y = b.r ? h(b.r[0], b.r[1]) : h(b.x + s * (b.d / 2 + 0.8), b.z + c * (b.d / 2 + 0.8)); if(!b.fix && Math.abs(y - b.y) < 0.6) b.y = y; }
  // 作る順番の列。1 棟ずつ作り、ms を超えたら次のコマへ（まとめて作ると 0.1〜0.2 秒止まる）
  const Q = []; const now = () => performance.now();
  function job(list, det, key, done){ const q = { list, det, key, done, i: 0, bag: Bag() }; Q.push(q); return q; }
  function run(ms){ if(!Q.length) return; const t0 = now(); while(Q.length){ const q = Q[0]; if(q.off){ Q.shift(); continue; } if(q.i < q.list.length){ const b = q.list[q.i++]; B = q.bag; try { if(!(typeof ModelKit !== "undefined" && ModelKit.cuts && ModelKit.inCut(b.x, b.z))){ seat(b); make(b, q.det); } } catch(e){ if(!st.err){ st.err = 1; console.warn("shrine make", b, e); } } B = null; } else { Q.shift(); q.done(pack(q.list, q.det, q.bag)); } if(now() - t0 > ms) break; } const d = now() - t0; st.ms += d; if(d > st.max) st.max = d; }
  function pack(list, det, B){
    const x0 = list[0].x, y0 = list[0].y, z0 = list[0].z, out = [], mt = materials(); B.forEach((g, i) => { if(!g.p.length) return; const n = g.p.length / 3, P = new Float32Array(g.p), N = new Int8Array(n * 4), C = new Uint8Array(n * 4); for(let k = 0; k < n; k++){ P[k * 3] = g.p[k * 3] - x0; P[k * 3 + 1] = g.p[k * 3 + 1] - y0; P[k * 3 + 2] = g.p[k * 3 + 2] - z0; for(let a = 0; a < 3; a++){ N[k * 4 + a] = Math.round(g.n[k * 3 + a] * 127); C[k * 4 + a] = Math.max(0, Math.min(255, Math.round(g.c[k * 3 + a] * 255))); } C[k * 4 + 3] = 255; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.u), 2)); geo.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true)); geo.setAttribute("color", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(C, 4), 3, 0, true)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mt[i]); m.position.set(x0, y0, z0); m.matrixAutoUpdate = false; m.updateMatrix(); m.name = det ? "shrinedet" : "shrine"; m.castShadow = true; m.receiveShadow = true; out.push(m); st.tris += n / 3; }); return out; }
  // 地図のタイルと一緒に: 母屋。16 棟ずつに分ける
  const tiles = new Map(), drop = (ms, k) => { for(const m of ms){ k.remove(m); st.tris -= m.geometry.attributes.position.count / 3; m.geometry.dispose(); } ms.length = 0; };
  function addTile(t){ if(!J || tiles.has(t)) return; const L = byTile.get(t); if(!L) return; const T = { ms: [], q: [] }; tiles.set(t, T); for(let i = 0; i < L.length; i += 16) T.n = (T.n || 0) + 1, T.q.push(job(L.slice(i, i + 16), 0, t, ms => { T.n--; for(const m of ms){ T.ms.push(m); world.add(m); } st.base++; })); if(!window.__playReady) run(1e9); }
  function dropTile(t){ const T = tiles.get(t); if(!T) return; for(const q of T.q) q.off = 1; drop(T.ms, world); tiles.delete(t); }
  // 毎フレーム: 列を 3ms まで進める。近くの升の細部は 0.18 秒ごとに 1 升ずつ頼む
  let last = 0; function tick(c){ if(!J) return; run(window.__playReady ? 3 : 1e9); const t = now(); if(t - last < 180) return; last = t; const x = c.x, z = c.z, dist = k => { const [i, j] = k.split("_").map(Number), dx = Math.max(i * CELL - x, 0, x - (i + 1) * CELL), dz = Math.max(j * CELL - z, 0, z - (j + 1) * CELL); return Math.hypot(dx, dz); };
    for(const [k, T] of live) if(dist(k) > KEEP){ T.q.off = 1; drop(T.ms, scene); live.delete(k); st.det--; }
    let best = null, bd = NEAR; const i0 = Math.floor((x - NEAR) / CELL), i1 = Math.floor((x + NEAR) / CELL), j0 = Math.floor((z - NEAR) / CELL), j1 = Math.floor((z + NEAR) / CELL); for(let i = i0; i <= i1; i++) for(let j = j0; j <= j1; j++){ const k = i + "_" + j; if(live.has(k) || !cells.has(k)) continue; if(cells.get(k).some(b => { const T = tiles.get(Math.floor(b.x / 800) + "_" + Math.floor(b.z / 800)); return !T || T.n; })) continue;   // 母屋より先に細部だけが出ないように（升が 2 枚の地図のタイルにまたがる時は、両方を待つ）
      const d = dist(k); if(d < bd){ bd = d; best = k; } }
    if(best){ const T = { ms: [] }; live.set(best, T); st.det++; T.q = job(cells.get(best), 1, best, ms => { for(const m of ms){ T.ms.push(m); scene.add(m); } }); } }
  function open(){ if(J && J.open) st.open = Car.openCells(J.open); }
  // x,z が建物（周り m まで）に掛かるか。看板が、消した箱の壁の所の宙に浮かないように
  function at(x, z, m){ if(!J) return false; for(let i = Math.floor((x - 25) / CELL); i <= Math.floor((x + 25) / CELL); i++) for(let j = Math.floor((z - 25) / CELL); j <= Math.floor((z + 25) / CELL); j++) for(const b of cells.get(i + "_" + j) || []){ const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yw), s = Math.sin(b.yw); if(Math.abs(dx * c - dz * s) < b.w / 2 + m && Math.abs(dx * s + dz * c) < b.d / 2 + m) return true; } return step(x, z) !== null; }
  // 神社・寺の名前を壁に書いた看板（社殿には無い）
  const sign = it => !!J && ((it.k === "l" && at(it.x, it.z, 0.9)) || (it.k === "l" && /(神社|八幡宮|天満宮|六社宮|宮本殿|宮拝殿)/.test(it.tx || "")));
  // 神社の正面（鳥居・参道をそろえるため）: 名前か場所から { x, z（拝殿の前の端）, fx, fz（前の向き）, w, y, n }
  const FR = s => ({ n: s[0], x: s[1], z: s[2], fx: Math.sin(s[3] * Math.PI / 180), fz: Math.cos(s[3] * Math.PI / 180), w: s[4], h: s[5], kind: s[6] });
  function near(x, z, r, n){ let b = null, bd = r; for(const s of J.s){ const d = Math.hypot(s[1] - x, s[2] - z) - (n && s[0] && (s[0] === n || n.startsWith(s[0])) ? 30 : 0); if(d < bd && Math.hypot(s[1] - x, s[2] - z) < r + 8){ bd = d; b = s; } } return b; }
  function front(x, z, r, n){ if(!J) return null; const b = near(x, z, r || 40, n); return b && FR(b); }
  // 鳥居・参道・狛犬（TownKit）を置く神社の一覧。L = [x, z, 名前, 種類, …]。拝殿の分かる神社は 12 番目に正面を入れ、同じ拝殿を 2 回使わない。一覧に無い神社（名前の分からない社）も足す
  function sites(L){ if(!J) return L; const used = new Set(), out = []; for(const v of L){ if(v[3] !== "j"){ out.push(v); continue; } const b = near(v[0], v[1], 32, v[2]); if(!b){ out.push(v); continue; } if(used.has(b)) continue; used.add(b); const q = v.slice(0, 4); q[12] = FR(b); out.push(q); } for(const s of J.s) if(!used.has(s) && s[6] === "hall" && ![...used].some(u => Math.hypot(u[1] - s[1], u[2] - s[2]) < 18)){ used.add(s); const q = [s[1], s[2], s[0], "j"]; q[12] = FR(s); out.push(q); } return out; }
  return { on, get ok(){ return !!J; }, sites, init, apply, addTile, dropTile, tick, front, at, step, dry, sign, open, unpack, st, get ready(){ return ready; }, get list(){ return J ? J.L : []; }, _t: { Bag, make, set(b){ B = b; } } };
})();
if(typeof window !== "undefined") window.__ShrineKit = ShrineKit;
