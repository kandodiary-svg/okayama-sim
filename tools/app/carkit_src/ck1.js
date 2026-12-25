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
