/* 特徴的な建物の形（2 回目）。書き方は lmspec.js と同じ。(推定) = 写真で確かめられなかった所 */
{
/* ルネスホール（旧 日本銀行岡山支店、1922 年）: 石積み 2 階、西の正面に 4 本の柱と三角の破風 */
LmKit.def("rune", { make(K){
  const c = "#b9b0a0", g = { c, k: "stone", pw: 1.5, ph: 0.55 }, d = "#978e7f", N = K.near, H = 10.4;
  const side = L => [[0, 1.1, { c: d, k: "stone", pw: 1.6, ph: 1.1 }], [1.1, 9.3, { ...g, fh: 4.1, nf: 2, bay: 2.9, m: 1.2, ww: 1.25, wy: [0.75, 3.0], dep: 0.35, tint: "dark", fr: "black", mu: 1, tr: 0.45, lit: 0.4 }], [9.3, H, g]];
  K.prism(K.rect(-8.7, -14.4, 9.6, 14.6), 0, H, { side: i => i === 3 ? [[0, 1.1, { c: d, k: "stone", pw: 1.6, ph: 1.1 }], [1.1, 9.3, { ...g, fh: 4.1, nf: 2, n: 9, m: 0.9, ww: 1.2, wy: [0.75, 3.0], dep: 0.35, tint: "dark", fr: "black", mu: 1, tr: 0.45, lit: 0.5, skip: (i, j) => i === 4 && j === 0 }], [9.3, H, g]] : side(i), par: 0.9, pc: c, top: "#8d8c86", tk: "conc" });
  // 軒の蛇腹
  for(const [y, h, e] of [[8.9, 0.22, 0.28], [9.7, 0.35, 0.6], [10.05, 0.3, 0.85]]) K.slab(K.inset(K.rect(-8.7, -14.4, 9.6, 14.6), e), y, h, c, { k: "stone" });
  // 正面の柱と破風
  const x0 = -8.7, z0 = 0.1, xs = -11.1, zz = [-4.75, -1.65, 1.85, 4.95]; K.box(-10.2, 0, z0, 3.4, 0.5, 12.2, d, { k: "stone" }); K.box(-11.6, 0, z0, 1.2, 0.25, 8, d, { k: "stone" });
  for(const z of zz){ K.box(xs, 0.5, z, 1.35, 0.45, 1.35, c, { k: "stone" }); K.lathe(xs, z, N ? [[0.58, 0.95], [0.50, 1.15], [0.50, 3.5], [0.47, 5.5], [0.41, 7.5], [0.44, 7.6]] : [[0.52, 0.95], [0.41, 7.6]], c, { n: N ? 20 : 8, k: "stone" }); K.lathe(xs, z, [[0.42, 7.6], [0.52, 8.0], [0.74, 8.5]], "#c6bdac", { n: N ? 16 : 6, k: "stone" }); K.box(xs, 8.5, z, 1.4, 0.2, 1.4, c, { k: "stone" }); if(N) for(let i = 0; i < 16; i++){ const a = i / 16 * 6.283; K.beam([xs + Math.cos(a) * 0.52, 1.2, z + Math.sin(a) * 0.52], [xs + Math.cos(a) * 0.42, 7.5, z + Math.sin(a) * 0.42], 0.06, 0.06, c); } }
  K.box(-10.2, 8.7, z0, 3.2, 1.0, 11.6, c, { k: "stone" }); K.box(-10.35, 9.7, z0, 3.9, 0.3, 12.6, c, { k: "stone" });
  K.gable(-12.3, z0 - 6.3, -6.8, z0 + 6.3, 10.05, 2.1, "x", "#8f8c84", { k: "seam", wc: c, wk: "stone", t: 0.2 });
  for(const s of [-1, 1]) K.beam([-12.4, 10.15, z0 + s * 6.3], [-12.4, 12.25, z0], 0.45, 0.35, c, { k: "stone" }); K.box(-12.4, 10.0, z0, 0.45, 0.3, 12.8, c, { k: "stone" });
  if(N) for(let z = -5.9; z <= 6.1; z += 0.42) K.box(-12.25, 9.55, z0 + z, 0.3, 0.18, 0.2, c);
  // 扉と回りの石
  K.box(-8.8, 0.5, z0, 0.25, 4.4, 2.5, c, { k: "stone" }); K.box(-8.95, 0.5, z0, 0.12, 3.9, 1.8, "#2b2a28", { k: "panel" }); if(N) for(let i = 1; i < 4; i++) K.box(-9.03, 0.5 + i * 0.95, z0, 0.04, 0.05, 1.7, "#55524c");
  K.sign("ルネスホール", -13.6, 1.2, 9.0, 2.2, 0.4, 270, { fg: "#f3efe6", bg: "#4b463e", serif: 1 }); K.box(-13.5, 0, 9, 0.16, 1.7, 2.6, "#4b463e", { k: "metal" });
  K.plant([[3, -6, 4, 5, 1.6], [3, 6, 5, 3, 1.4]], H);
} });
/* 岡山県立博物館: 打ち放しのコンクリートの箱が 2 つ、間にガラスの入口。北の箱は上の階がせり出す */
LmKit.def("haku", { make(K){
  const c = { c: "#b3aa9b", k: "conc" }, c2 = "#a69d8f", dk = "#2b4a4c", N = K.near;
  K.prism(K.rect(-17.9, -35, 9.4, -1.2), 3.5, 11, { side: c, par: 0.6, top: "#c7c5bd", tk: "conc", under: c2 });
  K.prism(K.rect(-16.4, -33.5, 7.2, -1.2), 0, 3.5, { side: i => i === 1 ? { ...c, c: c2, fh: 3.5, nf: 1, n: 5, m: 1, ww: 4.4, wy: [0.9, 2.5], dep: 0.2, tint: "frost", fr: "dark", mu: 3, use: "lobby", skip: q => q !== 3 } : { ...c, c: c2 }, top: null });
  K.box(7.35, 0, -2.6, 0.12, 2.5, 1.8, "#2e3436", { k: "metal" }); if(N) K.box(7.45, 1.0, -10.6, 0.3, 0.14, 6.4, c.c);
  // 南の箱（東の角に斜めの袖壁）
  K.prism(K.rect(-17.7, 16.1, 20.8, 34.8), 0, 10.4, { side: i => i === 1 ? { ...c, m: [0, 0] } : i === 2 ? [[0, 2.8, { ...c, c: c2 }], [2.8, 10.4, { ...c, fh: 7.6, nf: 1, n: 6, m: 1, ww: 5, wy: [1.8, 6.6], dep: 0.9, tint: "dark", fr: "black", mu: 2, tr: 0.5, skip: q => q < 3 }]] : c, par: 0.6, top: "#c7c5bd", tk: "conc" });
  for(const x of [20.5, 9.2]) K.quad([x, 0.4, 13.2], [x, 0.4, 16.2], [x, 10.6, 16.2], [x, 9.4, 11.6], c.c, { k: "conc" }), K.quad([x - 0.4, 0.4, 16.2], [x - 0.4, 0.4, 13.2], [x - 0.4, 9.4, 11.6], [x - 0.4, 10.6, 16.2], c.c, { k: "conc" }), K.quad([x - 0.4, 0.4, 13.2], [x, 0.4, 13.2], [x, 9.4, 11.6], [x - 0.4, 9.4, 11.6], c.c, { k: "conc" });
  // 真ん中のガラスの玄関（東向き）
  const gl = { c: dk, k: "metal", fh: 3.9, nf: 2, bay: 2.2, m: 0.2, wy: [0.25, 3.5], dep: 0.12, tint: "clear", fr: "green", mu: 0, use: "lobby", lit: 0.7 };
  K.prism(K.rect(-8.3, -1.2, 4, 16.1), 0, 9.2, { side: i => i % 2 ? [[0, 7.8, gl], [7.8, 9.2, { c: dk, k: "metal" }]] : { c: dk, k: "metal" }, par: 0.3, top: "#b9b8b0", tk: "conc" });
  K.box(5.2, 2.9, 7.4, 2.4, 0.22, 5.4, dk, { k: "metal", s: "" }); if(N) for(const z of [4.9, 9.9]) K.box(6.3, 0, z, 0.12, 2.9, 0.12, dk); K.sign("岡山県立博物館", 4.06, 8.5, 7.4, 8.4, 0.95, 90, { fg: "#eef2ee" }); K.sign("OKAYAMA PREFECTURAL MUSEUM", 4.06, 7.95, 7.4, 6, 0.26, 90, { fg: "#cfdad6" });
  K.sign("岡山県立博物館", 20.86, 2.5, 25, 3.4, 0.45, 90, { fg: "#4a443c", serif: 1 }); K.plant([[-6, -20, 6, 4, 1.5], [-2, 5, 5, 5, 1.8], [2, 25, 7, 4, 1.4]], 11);
} });
/* 岡山県立美術館（1987 年）: 明るい花こう岩の大きな箱、南東の広場に面した銀色の曲面の壁とガラスの玄関、手前に割り肌の石の低い棟 */
LmKit.def("kenbi", { make(K){
  const g = { c: "#c4beb4", k: "stone", pw: 1.8, ph: 0.9 }, T = { par: 0.6, top: "#c9c6bd", tk: "conc" }, sv = { c: "#aeb4b8", k: "seam" }, N = K.near;
  const gl = (h, b) => ({ c: "#4a5052", k: "metal", fh: h, nf: 1, bay: b || 2.4, m: 0.2, wy: [0.2, h - 0.2], dep: 0.25, tint: "dark", fr: "dark", mu: 1, tr: 0.6, use: "lobby", lit: 0.7 });
  K.prism([[-24.8, -21.1], [7.3, -22.6], [8.4, -6.8], [25.6, -7.2], [26.4, 6.8], [-23.2, 8.7]], 0, 17, { side: g, ...T });
  K.prism([[-23.2, 8.7], [26.4, 6.8], [27.2, 28.3], [-23, 28.6]], 0, 14.6, { side: (i, a, b) => a[0] > 20 && b[0] > 20 ? [[0, 1.2, g], [1.2, 9.2, { ...g, fh: 8, nf: 1, n: 4, m: [1.5, 6], ww: 4, wy: [0.2, 7.8], dep: 1.4, tint: "dark", fr: "dark", mu: 2, tr: 0.5, use: "lobby", lit: 0.6 }], [9.2, 14.6, g]] : g, ...T });
  // 南東の角の斜めの壁と割り肌の石の棟
  K.quad([27.3, 0, 28.3], [27.25, 0, 20.5], [27.25, 18, 20.5], [27.3, 14.6, 28.3], g.c, { k: "stone", w: [0.18, 0.09, 0, 0] }); K.quad([26.8, 0, 20.5], [26.8, 0, 28.3], [26.8, 14.6, 28.3], [26.8, 18, 20.5], g.c, { k: "stone", w: [0.18, 0.09, 0, 0] }); K.quad([27.25, 14.6, 20.5], [26.8, 14.6, 20.5], [26.8, 18, 20.5], [27.25, 18, 20.5], g.c); 
  K.prism(K.rect(27.3, 19.5, 33, 27.6), 0, 4.2, { side: { c: "#a89f91", k: "stone", pw: 0.95, ph: 0.62 }, par: 0.3, top: "#9aa2a4", tk: "seam" }); if(N) for(let i = 0; i < 26; i++){ const u = Math.sin(i * 12.98) * 43758.5, v = u - Math.floor(u); K.box(33.02, 0.3 + (i % 6) * 0.62, 20 + ((i * 1.37) % 7.2), 0.14 + v * 0.1, 0.5, 0.8, "#a1988a", { k: "conc", s: "" }); }
  // 北の棟
  K.prism([[38.2, -54.5], [59.5, -50.9], [49.2, 7.8], [30.1, 8.4], [30.6, -9.7], [34.9, -32.5]], 0, 14.2, { side: (i, a, b) => a[0] > 45 && b[0] > 45 ? [[0, 3.6, { ...g, fh: 3.6, nf: 1, bay: 5.4, m: 4, ww: 3.6, wy: [0.5, 3], dep: 0.4, tint: "dark", fr: "dark", mu: 2 }], [3.6, 14.2, g]] : g, ...T });
  K.prism([[37, -34], [54, -31], [48.6, -2], [32.6, -5]], 14.2, 18.4, { side: { ...g, k: "conc" }, par: 0.4, top: "#aeaaa0", tk: "conc", nob: 1 });
  // 玄関: 銀色の曲面の壁、その下のガラス
  { const P = K.arc(30, -4, 15, 38, 100, N ? 14 : 7); for(let i = 0; i + 1 < P.length; i++){ const a = P[i], b = P[i + 1]; K.wall(b[0], b[1], a[0], a[1], 4.6, 17.2, sv); } K.slab([...P, [27, 2], [44, 2]], 17.1, 0.3, "#b9bec1", { k: "metal" }); if(N) for(let i = 1; i < P.length; i += 2) K.cyl(P[i][0], 17.3, P[i][1], 0.05, 1.1, "#8d9396", { r2: 0.35, n: 8 }); }
  K.wall(27.2, 8.6, 43, 6.6, 0, 4.6, gl(4.6, 2.2)); K.slab([[27.2, 8.4], [27.6, 12.6], [44.6, 11.2], [43, 6.4]], 4.4, 0.35, "#9ba1a4", { k: "metal" }); if(N) for(const x of [32, 38, 43.6]) K.cyl(x, 0, 11.4 - (x - 32) * 0.08, 0.16, 4.4, "#b5babc");
  K.sign("岡山県立美術館", 40, 1.05, 19.6, 6, 0.6, 0, { fg: "#4b4740" }); K.box(40, 0, 19.2, 7.5, 1.5, 0.7, g.c, { k: "stone" }); K.sign("OKAYAMA PREFECTURAL MUSEUM OF ART", 40, 0.6, 19.58, 6, 0.22, 0, { fg: "#6b665d" });
  K.lay([[27.3, 9], [49.4, 8], [47.4, 30], [33, 29], [33, 19.4], [27.3, 19.4]], "#b3aa9c", { k: "tile", e: 0.05 }); for(const [x, z] of [[45, 24], [46.5, 14]]) K.tree(x, z, 9, 3.4);
  K.plant([[-10, -8, 9, 6, 2], [6, 18, 5, 12, 0.8], [44, -42, 6, 4, 2]], 17);
} });
/* 岡山市役所 新庁舎（2026 年 11 月全面開庁、17 階、約 87m）: 濃い灰色の壁に、白い庇を重ねた高層と、北へ張り出した低層。低層の屋上は芝の広場。北・東の面は写真、南・西の面は (推定) */
LmKit.def("cityhall", { make(K){
  const dk = { c: "#43474b", k: "rib", pitch: 0.5, fill: 0.6 }, wh = "#d5d9db", N = K.near, X0 = -40, X1 = 30, Z0 = 2, Z1 = 34, H = 77, B = 24;
  const fl = { c: "#3a3e42", fh: 4.08, nf: 13, bay: 3.5, m: [1.5, 1.5], wy: [0.5, 3.6], dep: 0.35, tint: "dark", fr: "black", mu: 2, tr: 0.6, use: "office", lit: 0.6 }, low = { c: "#35393c", k: "metal", fh: 4.8, nf: 5, bay: 3.5, m: 1.5, wy: [0.4, 4.2], dep: 0.4, tint: "dark", fr: "black", mu: 2, use: "lobby", lit: 0.7 };
  K.prism(K.rect(X0, Z0, X1, Z1), 0, H, { side: i => i === 1 || i === 3 ? dk : [[0, B, low], [B, H, fl]], par: 1.2, pc: "#8d9296", top: "#7d8184", tk: "conc" });
  // 重なる白い庇（北と南）。先は斜めに薄い
  const eave = (y, z, s, x0, x1, d) => { K.quad([s > 0 ? x0 : x1, y + 0.75, z], [s > 0 ? x1 : x0, y + 0.75, z], [s > 0 ? x1 : x0, y, z + s * d], [s > 0 ? x0 : x1, y, z + s * d], wh, { k: "seam" }); K.quad([s > 0 ? x0 : x1, y - 0.12, z + s * d], [s > 0 ? x1 : x0, y - 0.12, z + s * d], [s > 0 ? x1 : x0, y, z + s * d], [s > 0 ? x0 : x1, y, z + s * d], "#eceeee"); K.quad([s > 0 ? x1 : x0, y + 0.3, z], [s > 0 ? x0 : x1, y + 0.3, z], [s > 0 ? x0 : x1, y - 0.12, z + s * d], [s > 0 ? x1 : x0, y - 0.12, z + s * d], "#8f9497"); for(const x of [x0, x1]) for(const f of [0, 1]) { const p = [[x, y + 0.3, z], [x, y - 0.12, z + s * d], [x, y, z + s * d], [x, y + 0.75, z]]; if(f) p.reverse(); K.quad(...p, "#c9cdcf"); } };
  for(let j = 0; j <= 13; j++){ const y = B + 4.08 * j - 0.3; eave(y, Z0, -1, -20.5, X1 - 0.6, 2.4); eave(y, Z0, -1, X0 + 0.4, -33.5, 2.4); eave(y, Z1, 1, X0 + 0.4, X1 - 0.4, 2.0); }
  // 北の面の青いガラスの吹き抜け
  K.wall(-20.6, Z0 - 0.5, -33.4, Z0 - 0.5, B + 1, H + 0.8, { c: "#5d7f9c", fh: 2.04, nf: 26, n: 9, m: 0, wy: [0.03, 2.01], dep: 0.02, tint: "blue", fr: "silver", mu: 0, use: "lobby", lit: 0.4 }); for(const x of [-20.6, -33.4]) for(const f of [0, 1]){ const p = [[x, B + 1, Z0 - 0.5], [x, B + 1, Z0], [x, H + 0.8, Z0], [x, H + 0.8, Z0 - 0.5]]; if(f) p.reverse(); K.quad(...p, "#6f8799"); }
  // 東の面の縦の溝、階段室の塔、足元の白い庇
  K.wall(X1 + 0.05, 23, X1 + 0.05, 21.6, 2, H, { c: "#1f2224", k: "metal" }); K.wall(X1 + 0.06, 15.4, X1 + 0.06, 14.6, 2, H, { c: "#2a2d30", k: "metal" }); K.box(23, H, 27, 11, 10, 11, "#3f4347", { k: "rib" }); K.box(14, H, 27, 6, 7.5, 9, "#9aa0a4", { k: "louver" });
  for(const [y, d] of [[9, 3.6], [13.5, 3.0], [18, 2.4]]) K.box(X1 + d / 2, y, 19, d, 0.35, 27, wh, { k: "seam", s: "" });
  // 屋上の機械とヘリの発着場所
  K.box(-6, H + 1.2, 18, 22, 0.5, 22, "#a98d72", { k: "conc", s: "" }); K.plant([[-30, 18, 10, 20, 2.6], [10, 8, 9, 6, 1.6]], H);
  if(N) for(let x = X0 + 2; x < X1; x += 4) K.beam([x, H + 1.2, Z0 + 0.4], [x, H + 3.4, Z0 + 1.4], 0.08, 0.08, "#c4c8ca");
  // 低層: 6 階建て、屋上は芝と木の広場
  const PX0 = -44, PX1 = 14, PZ = -27, L = { c: "#33373a", k: "metal", fh: 5, nf: 4, bay: 1.75, m: 1, wy: [0.3, 4.6], dep: 0.5, tint: "dark", fr: "black", mu: 0, use: "lobby", lit: 0.8 };
  K.prism(K.rect(PX0, PZ, PX1, Z0), 0, 21.5, { side: i => i === 0 ? null : i === 1 ? dk : [[0, 20, L], [20, 21.5, { c: "#3a3e42", k: "metal" }]], par: 0.5, top: "#b8a488", tk: "conc" }); K.prism(K.rect(PX1, -20, 21, Z0), 0, 27, { side: i => i === 0 ? null : dk, par: 0.4, top: "#6f7376", tk: "conc" });
  for(const [a, b, c, d] of [[-41, -24, -28, -3], [-24, -24, -8, -14], [-23, -11, -3, -3], [-4, -24, 11, -13], [2, -9, 12, -2]]) K.lay && K.slab([[a, d], [c, d - 3], [c - 1.5, b], [a + 1.5, b + 2]], 21.5, 0.35, "#8f9a56", { k: "grass", tk: "grass" });
  for(const [y, e] of [[5, 2.2], [10, 2.8], [15, 1.8], [20.6, 1.6]]){ K.box((PX0 + PX1) / 2, y, PZ - e / 2, PX1 - PX0, 0.35, e, wh, { k: "seam", s: "" }); if(N) for(let x = PX0 + 2; x < PX1 - 1; x += 2.2) K.box(x, y + 0.35, PZ - e + 0.35, 1.7, 0.55, 0.5, "#4f6b3a", { k: "leaf", s: "" }); }
  if(N) for(let j = 0; j < 4; j++) K.beam([PX1 + 0.6 - 1.2 * (j % 2), 1 + j * 5, PZ + 1 + (j % 2) * 8], [PX1 + 0.6 - 1.2 * (j % 2), 6 + j * 5, PZ + 9 - (j % 2) * 8], 1.4, 0.2, "#8d9296", { k: "metal" });
  K.sign("岡山市役所", -10, 3.9, PZ - 2.3, 7, 1.0, 180, { fg: "#f2f3f3", bg: "#33373a" }); K.sign("岡山市役所", X1 + 3.68, 9.9, 19, 6, 0.9, 90, { fg: "#3a3e42" }); K.box(X1 + 3.6, 9.35, 19, 0.1, 1.1, 6.6, wh);
  K.lay([[-54, -29.5], [31, -29.5], [31, 42], [-74, 38], [-64, 0]], "#a9a69d", { k: "tile", e: 0.05, cell: 8 }); for(let z = -26; z < 0; z += 8) K.tree(26, z, 6.5, 2.1); for(let x = -58; x < 28; x += 10) K.tree(x, 37.5, 7, 2.5);
} });
/* 岡山市役所 旧本庁舎（1968 年、8 階）: 両端が焦げ茶のれんがの壁、南北の面は細い縦の板が並ぶ。東に白い低い棟（屋根に太陽光パネル） */
LmKit.def("cityold", { make(K){
  const br = { c: "#6e5548", k: "brick" }, N = K.near, H = 29.5, w = { c: "#5b5048", fh: 3.55, nf: 7, bay: 1.62, m: 3, wy: [0.9, 3.1], dep: 0.9, tint: "dark", fr: "dark", mu: 1, lit: 0.1, fin: { w: 0.14, d: 0.95, c: "#cfcac0", far: 1 } };
  K.prism(K.rect(-32.5, -18, 32.5, 18), 0, H, { side: i => i % 2 ? [[0, H, { ...br, fh: H / 8, nf: 8, n: 3, m: [11, 11], ww: 4.4, wy: [0.9, 2.9], dep: 1.1, tint: "dark", fr: "dark", mu: 2, skip: k => k !== 1 }]] : [[0, 4.6, { c: "#4a443f", fh: 4.6, nf: 1, bay: 6.5, m: 3, ww: 5.4, wy: [0.1, 4], dep: 2.2, tint: "dark", fr: "dark", mu: 3, use: "lobby" }], [4.6, H, w]], par: 1.0, pc: "#6e5548", top: "#b08a62", tk: "conc" });
  K.box(2, H, -1, 38, 6.4, 11, "#54453c", { k: "brick" }); K.box(2, H + 6.4, -1, 38, 0.3, 11, "#b9b4a8"); K.plant([[-10, -1, 8, 6, 2.2, "metal"], [6, -1, 12, 7, 2.6]], H + 6.7); if(N) for(let x = -30; x < 31; x += 5) for(const z of [-16.6, 16.6]) K.box(x, H + 0.5, z, 2.4, 0.9, 0.8, "#4f6b3a", { k: "leaf", s: "" });
  K.sign("岡山市役所", -20, 6.4, 18.98, 7, 1.1, 0, { fg: "#e9e5db" });
  // 東の低い棟
  const g = { c: "#c9c5bb", k: "panel", fh: 3.6, nf: 2, bay: 3.4, m: 1, wy: [1, 2.7], dep: 0.25, tint: "dark", fr: "silver", mu: 2, lit: 0.1 }; K.prism([[19, -66], [44, -66], [48, 34], [23, 34], [23, 20.5], [37, 20.5], [35.5, -20], [19, -20]], 0, 8, { side: g, par: 0.6, top: "#d9d7d0", tk: "conc" });
  for(let i = 0; i < 3; i++) for(let j = 0; j < 2; j++) K.box(27 + i * 7.5, 8.4, 25 + j * 5, 6.6, 0.15, 3.6, "#2f3d57", { k: "panel" }); for(let j = 0; j < 3; j++) K.box(42.5, 8.4, 4 + j * 5, 5, 0.15, 3.6, "#2f3d57", { k: "panel" });
} });
/* 岡山芸術創造劇場 ハレノワ（2023 年）と隣のマンション棟: 縦の筋が入った焦げ茶の大きな箱が 2 つ、2 階を回るガラスの帯、1 階は黒い壁。南と西の面は写真、東の面は (推定) */
LmKit.def("harenowa", { make(K){
  const N = K.near, bx = { c: "#6a625d", k: "rib", pitch: 0.9, fill: 0.72 }, bk = { c: "#2c2b2b", k: "rib", pitch: 0.3, fill: 0.6 }, T = { par: 0.7, pc: "#5d5651", top: "#8a8782", tk: "conc" }, gl = (h, l) => ({ c: "#cfd3d3", k: "metal", fh: h, nf: 1, bay: 2.1, m: 0.05, wy: [0.35, h - 0.3], dep: 0.08, tint: "clear", fr: "silver", mu: 0, use: "lobby", lit: l || 0.9 });
  // 大劇場の箱（北へ少しずつ低い）と中劇場の箱
  const S = (x0, z0, x1, z1, h) => { K.prism(K.rect(x0, z0, x1, z1), 9.6, h, { side: bx, ...T, nob: 1 }); if(N) for(let x = x0; x <= x1 + 0.1; x += 3.1) for(const z of [z0 - 0.12, z1 + 0.12]) K.box(x, 9.6, z, 0.22, h - 8.9, 0.24, "#7b736d", { k: "metal" }); if(N) for(let z = z0; z <= z1 + 0.1; z += 3.1) for(const x of [x0 - 0.12, x1 + 0.12]) K.box(x, 9.6, z, 0.24, h - 8.9, 0.22, "#7b736d", { k: "metal" }); };
  S(-42.6, 24, -3, 47, 31.4); S(-42.6, 8, -3, 24, 29.6); S(-42.6, -4.6, -3, 8, 26); S(12, 25, 44, 42, 28.6); S(12, 9, 44, 25, 27); S(14, 2, 42, 9, 23);
  // 2 階のガラスの帯（南・西・東）と、その上の西の帯
  K.prism(K.rect(-46.8, -4.6, 46, 53.5), 4.9, 9.7, { side: i => i === 2 ? { c: "#54504c", k: "metal" } : gl(4.8), par: 0.35, pc: "#d6d8d7", top: "#b9b8b2", tk: "conc", under: "#d8d6cf" });
  K.prism(K.rect(-46.6, -26, -40, 30), 9.7, 14.3, { side: i => i === 3 || i === 0 ? gl(4.6) : { c: "#54504c", k: "metal" }, par: 0.3, pc: "#d6d8d7", top: "#b9b8b2", tk: "conc", nob: 1 }); K.box(-45, 14.4, 27, 9, 0.35, 8, "#d6d8d7", { k: "metal", s: "" });
  if(N) for(let x = -45; x < 45; x += 4.2) for(const o of [0, 0.6, 1.2]) K.box(x + o, 5.3, 52.2, 0.45, 4, 0.25, "#b99a5a", { k: "rib" });   // カーテン
  // 1 階（奥に下がった黒い壁）、玄関、植え込み
  K.prism(K.rect(-43, -4.6, 42, 48.5), 0, 4.9, { side: i => i === 3 ? [[0, 4.9, { ...bk, fh: 4.9, nf: 1, n: 7, m: [1, 1], ww: 7, wy: [0.1, 4.2], dep: 0.4, tint: "clear", fr: "black", mu: 5, use: "lobby", lit: 1, skip: k => k < 3 }]] : bk, top: null });
  K.prism(K.rect(-46, 45.5, -40, 52.8), 0, 4.9, { side: { ...gl(4.9), c: "#3a3b3b" }, top: null }); for(const [a, b] of [[-36, -8], [6, 36]]){ K.box((a + b) / 2, 0, 54.5, b - a, 1.3, 1.6, "#3b3a38", { k: "metal" }); for(let x = a + 0.7; x < b; x += N ? 1.1 : 4) K.box(x, 1.2, 54.5, N ? 0.95 : 3.8, 0.7, 1.4, "#55713f", { k: "leaf", s: "" }); }
  K.sign("岡山芸術創造劇場", -36.5, 10.9, 53.55, 17, 1.7, 0, { fg: "#f4f5f4", big: 1 }); K.sign("ハレノワ", -46.05, 3.4, 49, 4.5, 0.8, 270, { fg: "#f0f0ee" });
  // マンション棟（21 階）と間の棟
  const bal = { c: "#b9b2a6", k: "tile", fh: 3.35, nf: 21, bay: 6, m: 0.6, ww: 4.4, wy: [0.15, 2.3], dep: 0.2, tint: "dark", fr: "silver", mu: 2, use: "home", lit: 0.6, bal: { d: 1.7, h: 1.1, c: "#cdd3d3", k: "glass", tint: "frost", t: 0.3, sc: "#e2e0d9", full: 1, sep: 1 } };
  K.prism(K.rect(-41, -26, -3, -4.7), 0, 19.6, { side: { c: "#8b857c", k: "panel", pw: 1.8, ph: 1.2 }, ...T }); K.prism(K.rect(-39.8, -48, -4, -27), 5, 77.6, { side: i => i === 0 || i === 3 ? [[5, 77.6, bal]] : { ...bal, bal: null, bay: 5, ww: 1.8, wy: [0.9, 2.2] }, par: 1, pc: "#d9d6cf", top: "#a8a59d", tk: "conc" }); K.prism(K.rect(-32, -46, -10, -31), 77.6, 83, { side: { c: "#d9d6cf", k: "louver" }, top: "#b4b1a9" }); K.prism(K.rect(-45, -57, -3, -26), 0, 5, { side: { c: "#6b655e", k: "panel" }, top: "#a8a59d", tk: "conc" });
} });
/* 岡山市立オリエント美術館（1979 年、岡田新一）: 明るい砂色の溝のあるタイル、段々に重なる箱、黒い金属の帯。東に階段とガラスの玄関。西と北の面は (推定) */
LmKit.def("orient", { make(K){
  const t = { c: "#cdbda8", k: "tile" }, b = "#2f2c2a", N = K.near, T = { par: 0.4, top: "#b9b1a3", tk: "conc" }, bar = (x, y, z, w, h, d) => { K.box(x, y, z, w, h, d, b, { k: "metal", s: "" }); if(N) K.box(x, y - 0.12, z, w + 0.1, 0.12, d + 0.1, "#ddd3c4", { s: "" }); };
  K.prism(K.rect(-15.5, -4, 19.4, 19.6), 0, 7, { side: t, ...T }); K.prism(K.rect(-12.5, -10, 16.4, 16.2), 0, 12.8, { side: t, ...T }); K.prism(K.rect(-9.5, -4, 13, 13), 0, 13.6, { side: t, ...T }); K.prism(K.rect(-6.5, -3, 7.6, 11), 12.8, 21.2, { side: t, ...T, nob: 1 }); if(N) K.box(7.62, 13.6, 3, 0.2, 7.2, 1.6, "#e2d9cb");
  K.prism(K.rect(-5.6, -18.2, 19.6, -5.4), 0, 17.6, { side: t, ...T }); K.prism(K.rect(4, -28, 19.4, -18.2), 0, 7.6, { side: t, ...T }); K.prism(K.rect(-21.8, -18, -11.6, 16), 0, 17.6, { side: t, ...T }); K.prism(K.rect(-21.8, -18, -13.6, 1), 17.6, 21, { side: t, ...T, nob: 1 });
  // 黒い金属の帯と細い窓
  bar(16.8, 11.0, 7.5, 1.1, 1.5, 15); bar(19.7, 6.2, 9, 0.9, 1.1, 10); bar(19.9, 10.2, -12, 0.9, 1.6, 9); bar(3, 11, 16.6, 15, 1.4, 1); bar(-3, 6.2, 19.9, 10, 1.0, 0.9); bar(0.6, 19.6, 11.2, 10, 1, 0.7);
  for(const [x, z, h] of [[16.6, -0.2, 9], [13.2, -2.5, 12]]) { K.box(x, 3, z, 0.3, h, 0.5, b, { k: "metal" }); K.box(x + 0.12, 3.2, z - 0.65, 0.2, h - 0.4, 0.8, "#e6e0d4"); }
  // 玄関（東）: 階段、縦長のガラス、黒い庇
  K.wall(12.6, -4.2, 12.6, -5.3 + 6.2, 1.3, 11.2, { c: b, k: "metal", fh: 9.9, nf: 1, n: 1, m: 0.15, wy: [0.2, 9.7], dep: 0.1, tint: "dark", fr: "black", mu: 1, tr: 0.33, use: "lobby", lit: 0.8 }); K.wall(12.62, -0.3, 12.62, -5.2, 1.3, 11.2, { c: b, k: "metal", fh: 9.9, nf: 1, n: 1, m: 0.15, wy: [0.2, 9.7], dep: 0.1, tint: "dark", fr: "black", mu: 1, tr: 0.33, use: "lobby", lit: 0.8 }); K.box(13.6, 11.2, -2.8, 2.4, 1.6, 5.2, b, { k: "metal", s: "" });
  for(let i = 0; i < 7; i++) K.box(17 + i * 0.42 - 2.2, 0, -2.2 + i * 0.12, 5.4 - 0 + 0, 1.3 - i * 0.18, 6.4 + i * 0.35, "#cabfae", { k: "stone" }); K.sign("岡山市立\nオリエント美術館", 19.95, 1.7, 3.2, 2.6, 0.8, 90, { fg: "#4a4238" }); K.box(19.6, 0.9, 3.2, 0.6, 1.6, 3.4, "#c5b6a1", { k: "stone" });
  K.box(23, 0, 12, 2.2, 1.9, 0.5, "#2b2a2a", { k: "stone" }); for(const [x, z] of [[24, 17], [24.4, 6], [24.4, -9], [24.4, -16]]) K.tree(x, z, 7.5, 2.4);
} });
/* 岡山市立市民病院（2015 年、8 階建て）: 黄土色のれんがと黒い板が交互に並ぶ 3 階建ての上に、内側へ反った白い病棟が 2 つ背中合わせに立つ。屋上の真ん中にヘリの発着場所。階の高さと北・西の面は (推定) */
LmKit.def("shimin", { make(K){
  const N = K.near, br = { c: "#b39a70", k: "brick" }, bk = { c: "#2f3234", k: "panel", pw: 1.8, ph: 1.4 }, wh = { c: "#e9eaea", k: "panel", pw: 2.2, ph: 1.3 }, H1 = 14.6, H = 36.4, T = { par: 0.8, pc: "#3a3c3d", top: "#c3c4c0", tk: "conc" };
  // 低い 3 階: 1 階はガラス、2・3 階は黒い板と窓の帯の間に、れんがの柱
  const gl = o => ({ c: "#3a3d3f", k: "metal", fh: 4.8, nf: 1, bay: 2.4, m: 0.3, wy: [0.15, 4.3], dep: 0.15, tint: "clear", fr: "silver", mu: 0, use: "lobby", lit: 0.9, ...o });
  const up = o => ({ ...bk, fh: 4.75, nf: 2, bay: 4.4, m: 1.4, ww: 1.3, wy: [1.0, 3.5], dep: 0.2, tint: "green", fr: "silver", mu: 0, tr: 0.62, lit: 0.6, ...o }), mix = (o, q) => [[0, 4.8, gl(o)], [4.8, 14.3, up(q)], [14.3, H1, bk]];
  const rib = [[0, 4.8, gl({})], [4.8, 14.3, { ...wh, fh: 4.75, nf: 2, bay: 3.2, m: 0.5, wy: [1.3, 3.2], dep: 0.2, tint: "green", fr: "silver", mu: 1, lit: 0.7 }], [14.3, H1, wh]];
  const P = [[-20, 45], [49.6, 45], [49.6, 37.5], [74.1, 37.5], [74.1, -31], [-20, -31]], F = K.orient(P);
  K.prism(P, 0, H1, { side: (i, a, b) => Math.abs(a[1] - 45) < 0.1 && Math.abs(b[1] - 45) < 0.1 ? rib : Math.abs(a[1] + 31) < 0.1 && Math.abs(b[1] + 31) < 0.1 ? mix({}, { tint: "dark" }) : Math.abs(a[0] - 49.6) < 0.1 && Math.abs(b[0] - 49.6) < 0.1 ? br : mix({}, {}), ...T });
  // れんがの太い柱（窓と窓の間）
  const pier = (x0, z0, x1, z1, nx, nz) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 4.4), m = (L - n * 4.4) / 2; for(let i = 0; i <= n; i++){ const u = Math.min(L - 0.9, Math.max(0.9, m + i * 4.4)) / L, x = x0 + (x1 - x0) * u + nx * 0.12, z = z0 + (z1 - z0) * u + nz * 0.12; K.box(x, 4.8, z, nx ? 0.24 : 1.8, 9.5, nz ? 0.24 : 1.8, br.c, { k: "brick" }); } };
  pier(74.1, 37.5, 74.1, -31, 1, 0); pier(49.6, 37.5, 74.1, 37.5, 0, 1); pier(74.1, -31, -20, -31, 0, -1); pier(-20, -31, -20, 45, -1, 0); K.box(48.6, 0, 45.12, 2.2, H1 + 0.6, 0.24, br.c, { k: "brick" });
  // 南の車寄せの庇、東の入口の庇
  K.box(27, 4.6, 46.6, 44, 0.45, 3.4, "#e6e7e6", { k: "metal", s: "" }); for(let x = 7; x < 49; x += 6) K.cyl(x, 0, 47.9, 0.13, 4.6, "#c9cccd", { n: 6 });
  K.box(75.6, 4.6, 6, 3.2, 0.4, 40, "#dfe1e1", { k: "metal", s: "" }); for(let z = -12; z < 26; z += 6) K.cyl(76.8, 0, z, 0.12, 4.6, "#c9cccd", { n: 6 });
  // 屋上の庭（南東）と太陽電池（南）
  K.box(61, H1, 18, 15, 0.12, 22, "#7f9a6a", { s: "" }); if(N) for(const [x, z] of [[57, 11], [64, 14], [58, 23], [65, 25]]) K.tree(x, z, 3.4, 1.3, { y: H1 });
  for(let x = -14; x < 47; x += 7.6) if(x < -2 || x > 8) K.box(x, H1 + 0.5, 40.6, 6.8, 0.15, 5.2, "#26334a", { k: "panel", s: "" });
  // 病棟: s = 1 が東（東へ向いて反る）、-1 が西
  const end = { ...wh }, bay = { ...wh, fh: 4.3, nf: 5, bay: 3.3, m: 0.3, ww: 2.3, wy: [0.95, 2.9], dep: 0.25, tint: "dark", fr: "silver", mu: 1, lit: 0.65, bal: N ? { d: 1.0, h: 1.05, c: "#eceded", full: 1 } : null, band: N ? null : { y: 0, h: 1.0, d: 0.55, c: "#eceded", full: 1, far: 1 } };
  for(const s of [1, -1]){
    const X = x => 21.5 + s * x, n = N ? 7 : 4, O = []; for(let i = 0; i <= n; i++){ const t = i / n, z = -20 + 52 * t; O.push([X(19.6 + 8 * Math.pow(Math.abs(2 * t - 1), 1.6)), z]); }
    const Q = [[X(15), -20], [X(11), -8], [X(11), 20], [X(15), 32], ...O.slice().reverse()];
    K.prism(Q, H1, H, { side: (i, a, b) => { const mx = Math.abs((a[0] + b[0]) / 2 - 21.5), mz = (a[1] + b[1]) / 2; return mz < -19 || mz > 31.5 ? end : bay; }, par: 0.9, pc: "#e4e5e5", top: "#b4b5b1", tk: "conc" });
    // 南北の端の、少し高い白い壁と、黒い縦の帯
    for(const [z0, z1, dz] of [[-26, -20, -1], [32, 38, 1]]){ K.prism(K.rect(Math.min(X(14.6), X(28.4)), z0, Math.max(X(14.6), X(28.4)), z1), H1, H + 2.8, { side: end, par: 0.4, pc: "#3a3c3d", top: "#b4b5b1", tk: "conc" });
      const zf = dz > 0 ? z1 : z0; K.box(X(19.4), H1, zf + dz * 0.06, 2.4, H + 3.2 - H1, 0.14, "#2b2e30", { k: "panel" }); K.box(X(28.46), H1, dz > 0 ? 33.4 : -21.4, 0.14, H + 3.2 - H1, 2.6, "#2b2e30", { k: "panel" });
      K.sign("岡山市立市民病院", X(28.6), 29, dz > 0 ? 36.3 : -24.3, 1.7, 15, s > 0 ? 90 : 270, { fg: "#6c7780", v: 1 }); }
  }
  K.sign("岡山市立市民病院", 21.5 - 25.6, 29, 38.12, 1.7, 15, 0, { fg: "#6c7780", v: 1 });
  // 間をつなぐ棟と、屋上のヘリの発着場所
  K.prism(K.rect(8, -6, 35, 19), H1, H + 1, { side: { ...wh, fh: 4.3, nf: 5, bay: 3.6, m: 1, ww: 1.8, wy: [1.0, 2.8], dep: 0.2, tint: "dark", fr: "silver", mu: 0, lit: 0.6 }, ...T });
  K.box(21.5, H + 3.4, 7, 23, 0.6, 23, "#d8d6d2", { k: "conc", s: "" }); if(N) for(const [x, z] of [[12, -2], [31, -2], [12, 16], [31, 16], [21.5, -2], [21.5, 16]]) K.cyl(x, H + 1, z, 0.3, 2.4, "#a9adaf", { n: 8 });
  K.lathe(21.5, 7, [[9.2, H + 4.02], [0.01, H + 4.03]], "#b3473a", { n: N ? 32 : 14 }); K.box(21.5, H + 4.04, 7, 1.2, 0.03, 8, "#efeeea", { s: "" }); K.box(18.6, H + 4.04, 7, 1.0, 0.03, 8, "#efeeea", { s: "" }); K.box(24.4, H + 4.04, 7, 1.0, 0.03, 8, "#efeeea", { s: "" });
  for(const s of [1, -1]) K.plant([[21.5 + s * 16.5, -9, 6, 12, 2.8], [21.5 + s * 16.5, 9, 6, 16, 3.2], [21.5 + s * 17.5, 26, 6, 8, 2.4]], H);
  K.sign("岡山市立市民病院", 66, 2.1, 41.6, 4.6, 0.6, 0, { fg: "#f2f3f2", bg: "#32536a" }); K.box(66, 0, 41.3, 5.2, 2.6, 0.4, "#32536a", { k: "metal" });
} });
/* 岡山済生会総合病院（2016 年、10 階建て）: 薄茶のタイルに白い水平のひさしが重なる長い病棟。真ん中だけ引っ込んでベランダが並び、屋上は青灰色の目隠し。北と東の低い所は (推定) */
LmKit.def("saisei", { make(K){
  const N = K.near, c = "#a99880", w = { c, k: "tile", pw: 0.9, ph: 0.45 }, led = "#cfc9be", Y = 17.6, H = 42.2, T = { par: 0.7, pc: led, top: "#b9b3a5", tk: "conc" };
  const S = o => ({ ...w, fh: 4.1, nf: 6, bay: 7.4, m: 0.8, ww: 6.2, wy: [1.0, 2.9], dep: 0.22, tint: "blue", fr: "silver", mu: 2, lit: 0.65, band: { y: 0.55, h: 0.28, d: 0.55, c: led, full: 1, far: 1 }, ...o });
  // 病棟（南の面は、左・引っ込んだ真ん中・右）
  K.prism([[-62, 18.2], [-20, 18.2], [-20, 16.4], [11, 16.4], [11, 18.2], [43, 18.2], [43, -14], [-62, -14]], Y, H, { side: (i, a, b) => { const mz = (a[1] + b[1]) / 2, mx = (a[0] + b[0]) / 2; return Math.abs(mz - 16.4) < 0.1 && Math.abs(a[0] - b[0]) > 5 ? S({ band: null, bal: { d: 1.5, h: 1.1, c: "#9aa3a8", k: "glass", tint: "frost", sc: led, full: 1, sep: 1 } }) : Math.abs(a[0] - b[0]) < 3 ? w : Math.abs(a[0] - b[0]) < 0.2 ? S({ bay: 7.6 }) : S({}); }, ...T });
  // 西の端の、窓の無い高い塔
  K.prism(K.rect(-71.5, -14, -62, 18.2), 0, Y, { side: w, ...T }); K.prism(K.rect(-71.5, -13, -62, 17.6), Y, H + 4.6, { side: { ...w, pw: 2.2, ph: 1.2, k: "panel" }, par: 0.4, pc: c, top: "#b9b3a5", tk: "conc" });
  // 屋上の目隠しと名前、塔屋、ヘリの発着場所
  { const R = K.rect(-58, -10.5, 41, 16.6), sc = { c: "#7f898f", k: "rib", pitch: 0.4, fill: 0.75 }; K.prism(R, H + 0.7, H + 4.4, { side: sc, top: null, nob: 1 }); K.prism(R.slice().map(([x, z]) => [x < 0 ? x + 0.4 : x - 0.4, z < 0 ? z + 0.4 : z - 0.4]), H, H + 0.9, { side: sc, top: "#a7a69e", tk: "conc" }); }
  K.sign("岡山済生会総合病院", 25, H + 2.6, 16.75, 21, 2.1, 0, { fg: "#2f6b4a", big: 1 }); K.sign("岡山済生会総合病院", 41.15, H + 2.6, 3, 18, 1.9, 90, { fg: "#2f6b4a", big: 1 });
  K.box(-31, H + 0.8, 2, 22, 5.2, 20, "#9a9890", { k: "conc" }); K.box(-31, H + 6, 2, 23, 0.5, 23, "#cfcac4", { k: "conc", s: "" }); K.box(-31, H + 6.51, 2, 19.5, 0.02, 19.5, "#b8483c", { s: "" }); K.box(-31, H + 6.54, 2, 3, 0.02, 11, "#efeeea", { s: "" }); K.box(-31, H + 6.55, 2, 11, 0.02, 3, "#efeeea", { s: "" });
  K.box(-3, H + 0.8, -2, 9, 6.6, 8, c, { k: "panel" }); K.plant([[10, 3, 8, 14, 2.6], [22, -3, 7, 9, 2.4], [33, 5, 8, 12, 2.6], [-50, 3, 9, 14, 2.2]], H + 0.8);
  // 低い棟: 南（太陽電池と庭）、北、東
  const L = o => ({ ...w, fh: 4.4, nf: 4, bay: 5.2, m: 1.2, ww: 3.4, wy: [1.1, 3.0], dep: 0.2, tint: "dark", fr: "silver", mu: 1, lit: 0.6, band: { y: 4.05, h: 0.25, d: 0.35, c: led, full: 1 }, ...o }), lob = { c: led, k: "conc", fh: 4.4, nf: 1, bay: 3, m: 0.6, wy: [0.2, 3.9], dep: 0.2, tint: "clear", fr: "silver", mu: 0, use: "lobby", lit: 0.9 }, G = [[0, 4.4, lob], [4.4, Y, L({ nf: 3 })]];
  K.prism(K.rect(-62, -14, 43, 18.2), 0, Y, { side: G, ...T });
  K.prism([[-69.7, 29.6], [19.2, 29.4], [19.2, 18.2], [-69.7, 18.2]], 0, 13.2, { side: [[0, 4.4, lob], [4.4, 13.2, L({ nf: 2 })]], ...T }); K.prism(K.rect(19.2, 18.2, 37.6, 24.4), 0, 8.8, { side: L({ nf: 2 }), ...T });
  for(const [x0, x1] of [[-58, -30], [-10, 10]]) for(const z of [21.4, 26.6]) for(let x = x0 + 1.6; x < x1; x += 3.4) K.box(x, 13.9, z, 3.1, 0.14, 3, "#2a3a55", { k: "panel", s: "" }); if(N) for(const x of [-25, -21, -17]) K.tree(x, 24, 3.6, 1.4, { y: 13.2 });
  K.prism([[-64, -14], [63.5, -14], [63.5, -30.2], [-64, -30.2]], 0, 8.8, { side: (i) => [[0, 4.4, lob], [4.4, 8.8, L({ nf: 1 })]], ...T }); K.prism(K.rect(43, -14, 64, -2), 0, 13.2, { side: L({ nf: 3 }), ...T }); K.prism(K.rect(64, -23, 77, -9.6), 0, 4.4, { side: w, ...T });
  // 北の玄関の車寄せ
  K.box(-10, 4.5, -34, 30, 0.45, 8, "#e2dfd8", { k: "metal", s: "" }); for(let x = -23; x < 5; x += 6.5) K.cyl(x, 0, -37, 0.16, 4.5, "#c9c6be", { n: 8 }); K.sign("岡山済生会総合病院", -10, 5.5, -30.42, 13, 1.0, 180, { fg: "#2f6b4a" });
} });
/* リットシティビル（2005 年、19 階建て。ANA クラウンプラザホテル岡山と NHK 岡山放送局）: 灰白色の板の低い棟（南西の角に黒い帯、西は焦げ茶の板、東は黒いガラス）の北側に、窓の帯が並ぶ高い棟。東の端は縦のガラスの塔。北の面は (推定) */
LmKit.def("litcity", { make(K){
  const N = K.near, w = { c: "#d3d2cc", k: "panel", pw: 3.2, ph: 1.05 }, br = { c: "#5a534d", k: "panel", pw: 2.4, ph: 1.6 }, bk = { c: "#26282a", k: "panel", pw: 2.4, ph: 1.6 }, H = 31.5, T = { par: 0.9, pc: "#c9c9c4", top: "#a9a8a0", tk: "conc" };
  const slit = o => ({ ...w, fh: 5.2, nf: 6, bay: 5.2, m: 1, ww: 3.4, wy: [2.6, 3.6], dep: 0.25, tint: "black", fr: "black", mu: 1, lit: 0.6, skip: (i, j) => j === 0 || (i * 7 + j * 3) % 5 > 1, ...o });
  const dg = o => ({ c: "#2b2f31", k: "metal", fh: 4.4, nf: 7, bay: 2.6, m: 0.1, wy: [0.25, 4.1], dep: 0.08, tint: "dark", fr: "black", mu: 0, use: "lobby", lit: 0.7, ...o }), band = dg({ band: { y: 3.7, h: 0.55, d: 0.9, c: "#b9bdbd", full: 1, far: 1 } });
  const lob = o => ({ c: "#c8c7c1", k: "conc", fh: 5, nf: 1, bay: 4.2, m: 0.8, wy: [0.2, 4.2], dep: 0.5, tint: "clear", fr: "silver", mu: 1, use: "lobby", lit: 0.9, ...o });
  // 南の棟: 南の面は窓の少ない灰白の壁、西は焦げ茶、東は黒いガラス
  K.prism([[-42.5, 39], [41.4, 39], [41.4, 8], [-42.5, 8]], 0, H, { side: i => i === 0 ? [[0, 5, lob({})], [5, H, slit({ fh: 5.3, nf: 5, skip: (i, j) => (i * 7 + j * 3) % 5 > 0 || i > 11 })]] : i === 1 ? [[0, H - 0.7, dg({})], [H - 0.7, H, w]] : i === 3 ? [[0, 5, lob({})], [5, H, { ...br, fh: 6.6, nf: 4, bay: 3.2, m: 1, ww: 3, wy: [3.6, 4.7], dep: 0.2, tint: "blue", fr: "silver", mu: 1, lit: 0.6, skip: (i, j) => j === 1 || j === 3 || i < 1 }]] : w, ...T });
  K.box(-42.62, 0, 34.6, 0.22, H + 0.6, 8.6, bk.c, { k: "panel" }); K.box(41.0, 0, 39.1, 1.4, H + 1.0, 0.7, "#eceae4", { k: "panel" }); K.box(-0.5, H + 0.5, 39.15, 84.4, 0.5, 0.5, "#eceae4", { k: "metal" });
  // 南の面の、縦のガラスの溝と、白い羽根板の列
  K.wall(12.4, 39.12, 15.2, 39.12, 9, H - 2.5, { c: "#c7ccd0", k: "metal", fh: 4, nf: 5, n: 2, m: 0.1, wy: [0.1, 3.9], dep: 0.05, tint: "blue", fr: "silver", mu: 0, use: "lobby", lit: 0.9 });
  if(N) for(let y = 5.6; y < H - 1; y += 0.9) K.box(28.4, y, 39.12, 2.6, 0.42, 0.34, "#f1f0eb", { k: "metal" }); else K.box(28.4, 5, 39.08, 2.6, H - 6, 0.2, "#e6e5e0", { k: "metal" });
  K.sign("NHK", -28.5, 27.6, 39.1, 6.4, 2.0, 0, { fg: "#4a4b4d", big: 1 }); K.sign("NHK", 41.55, 25.5, 32, 5.6, 1.9, 90, { fg: "#e9ebec", big: 1 }); K.sign("ANA CROWNE PLAZA", -36.8, 28.2, 39.1, 9, 1.1, 0, { fg: "#2c3440" });
  // 北の棟: 東は横の帯が重なるガラス、西もガラスの帯。北東の角に丸いガラスの部屋
  K.prism([[-42.5, 8], [41.4, 8], [41.4, -35.2], [-42.5, -35.2]], 0, H, { side: i => i === 1 ? band : i === 3 ? [[0, 5, lob({})], [5, H, dg({ fh: 4.4, nf: 6, band: { y: 3.7, h: 0.55, d: 0.7, c: "#9b978f", full: 1, far: 1 } })]] : i === 2 ? [[0, 5, lob({})], [5, H, slit({ nf: 5, fh: 5.3 })]] : w, ...T });
  K.lathe(31.5, -26.6, [[7.4, H + 0.6], [7.4, H + 5.4]], "#5d7480", { n: N ? 28 : 12, k: "rib" }); K.lathe(31.5, -26.6, [[7.8, H + 5.4], [7.8, H + 5.9], [0.01, H + 6]], "#d8d9d6", { n: N ? 28 : 12 });
  K.box(-11.5, H, 22, 9, 4.6, 20.5, "#c6c5bf", { k: "panel" }); K.box(20.6, H, 22.4, 16, 4.2, 20.4, "#cfcec8", { k: "panel" }); K.plant([[4, 17, 12, 6, 2.6], [4, 28, 10, 6, 2.2], [-28, 20, 8, 12, 2.4]], H);
  // 高い棟
  const X0 = -30.3, X1 = 19.6, Z0 = -14.4, Z1 = 7.2, R = 78;
  const S = o => ({ ...w, fh: 3.62, nf: 10, bay: 3.4, m: [9.2, 3.2], ww: 3.2, wy: [1.1, 2.5], dep: 0.2, tint: "dark", fr: "silver", mu: 1, lit: 0.55, ...o }), U = { ...w, fh: 5.2, nf: 1, bay: 1.7, m: [9.2, 3.2], ww: 1.35, wy: [1.2, 4.1], dep: 0.25, tint: "dark", fr: "silver", mu: 0, lit: 0.8 };
  const face = [[H, 34.5, w], [34.5, 63.5, S({ nf: 8 })], [63.5, 68.7, U], [68.7, 73.9, U], [73.9, R, w]];
  K.prism(K.rect(X0, Z0, X1, Z1), H, R, { side: i => i === 0 || i === 2 ? face : i === 3 ? [[H, 66, { ...w, fh: 3.62, nf: 9, n: 3, m: [6.6, 6.6], ww: 1.6, wy: [0.9, 2.9], dep: 0.2, tint: "dark", fr: "silver", mu: 0, lit: 0.6, skip: i => i !== 1 }], [66, R, w]] : w, ...T });
  K.prism(K.rect(X0 - 1.6, Z0 + 1.2, X0, -4), H, R - 4, { side: [[H, 62, w], [62, R - 4, dg({ fh: 4, nf: 3 })]], ...T });
  // 東の端のガラスの塔と、低い張り出し
  K.prism(K.rect(X1, Z0 + 2, 25, Z1 - 1), H, R - 0.6, { side: { c: "#b9c2c4", k: "metal", fh: 3.62, nf: 12, bay: 1.8, m: 0.05, wy: [0.12, 3.5], dep: 0.05, tint: "frost", fr: "white", mu: 1, use: "lobby", lit: 0.8 }, ...T }); K.prism(K.rect(25, Z0 + 3, 30.6, Z1 - 6), H, R - 5, { side: w, ...T });
  // 屋上の格子の囲い、丸いアンテナ、ヘリの発着場所
  if(N){ const g = "#c5b7a2"; for(const [x0, z0, x1, z1] of [[X0 + 1, Z1 - 0.4, X1, Z1 - 0.4], [X0 + 1, Z0 + 0.4, X1, Z0 + 0.4]]){ for(const y of [R + 1.6, R + 3.2, R + 4.8]) K.beam([x0, y, z0], [x1, y, z1], 0.22, 0.22, g); for(let i = 0; i <= 16; i++){ const x = x0 + (x1 - x0) * i / 16; K.beam([x, R + 0.6, z0], [x, R + 4.8, z0], 0.2, 0.2, g); if(i < 16) K.beam([x, R + 1.6, z0], [x + (x1 - x0) / 16, R + 3.2, z0], 0.14, 0.14, g); } } for(let z = Z0 + 0.4; z <= Z1; z += 3) K.beam([X0 + 1, R + 0.6, z], [X0 + 1, R + 4.8, z], 0.2, 0.2, g); K.beam([X0 + 1, R + 4.8, Z0 + 0.4], [X0 + 1, R + 4.8, Z1 - 0.4], 0.22, 0.22, g); }
  else for(const z of [Z1 - 0.4, Z0 + 0.4]) K.wall(z > 0 ? X0 + 1 : X1, z, z > 0 ? X1 : X0 + 1, z, R + 0.7, R + 4.8, { c: "#c5b7a2", k: "mesh" });
  for(const [x, z, y, r] of [[-28, 4, 6.6, 1.5], [-25.2, 4.6, 5.2, 1.3], [-28.4, 0.6, 5.0, 1.4], [-24.4, 1, 7.4, 1.2], [-27.6, -3.4, 6.2, 1.3]]){ K.cyl(x, R + 0.6, z, 0.14, y, "#7e8386", { n: 5 }); K.put(x, R + y, z + 0.5, 0, () => { K.beam([0, 0, 0], [0, 0, 0.7], r * 1.8, r * 1.8, "#dcdedd"); }); }
  K.cyl(4, R, -3, 0.12, 14, "#9ea3a5", { n: 5 }); K.cyl(-14, R, -3, 0.12, 12, "#9ea3a5", { n: 5 }); K.plant([[-12, -3, 12, 9, 3.2], [2, -4, 10, 8, 2.8]], R); K.box(18, R + 4.6, -3.4, 17, 0.6, 17, "#8d8f90", { k: "metal", s: "" }); for(const [x, z] of [[12, -9], [23, -9], [12, 2], [23, 2]]) K.cyl(x, R - 0.6, z, 0.25, 5.2, "#9ea3a5", { n: 6 });
  K.sign("ANA CROWNE PLAZA", X0 + 9.4, R - 2.1, Z1 + 0.08, 16, 1.9, 0, { fg: "#26303c", big: 1 }); K.sign("ANA CROWNE PLAZA", X0 + 9.4, R - 2.1, Z0 - 0.08, 16, 1.9, 180, { fg: "#26303c", big: 1 });
  // 岡山駅へ渡る屋根つきの歩道橋（道路の上は柱が無い。階段と昇降機の形は (推定)）
  { const L = [[41, -0.6], [53, -0.3], [90.2, 22.6]], wd = 2.6, y = 5.9, q = "#e9eae8"; for(let i = 0; i < 2; i++){ const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz * wd, nz = ux * wd, A = [a[0] + nx, a[1] + nz], B = [b[0] + nx, b[1] + nz], C = [b[0] - nx, b[1] - nz], D = [a[0] - nx, a[1] - nz];
      K.slab([A, B, C, D], y - 0.9, 0.9, "#c9cac7", { k: "metal" }); K.slab([A, B, C, D], y + 3.2, 0.28, q, { k: "metal" }); const n = Math.max(2, Math.round(l / 4.5));
      for(const [P, Q] of [[A, B], [D, C]]){ K.beam([P[0], y + 1.15, P[1]], [Q[0], y + 1.15, Q[1]], 0.1, 0.1, "#b9bdbf"); if(N) for(let k = 0; k <= l; k += 0.9) K.beam([P[0] + ux * k, y, P[1] + uz * k], [P[0] + ux * k, y + 1.15, P[1] + uz * k], 0.05, 0.05, "#b9bdbf"); for(let k = 0; k <= n; k++) K.cyl(P[0] + (Q[0] - P[0]) * k / n, y, P[1] + (Q[1] - P[1]) * k / n, 0.09, 3.2, "#c9cccd", { n: 6 }); } }
    for(const [x, z] of [[47, -0.4], [54.5, 0.6], [87.4, 20.9]]) K.box(x, 0, z, 1.1, y - 0.9, 1.1, "#bdbdb8", { k: "conc" });
    for(let i = 0; i < 20; i++) K.box(50.2, y - 0.9 - (i + 1) * 0.25, -3.6 - i * 0.62, 3.2, 0.25 + 0.3, 0.64, "#b4b4af", { k: "conc" }); K.beam([48.6, y + 1, -3], [48.6, 1.3, -15.8], 0.1, 0.1, "#b9bdbf"); K.beam([51.8, y + 1, -3], [51.8, 1.3, -15.8], 0.1, 0.1, "#b9bdbf");
    K.box(51.8, 0, 6.2, 2.8, y + 3.4, 2.6, "#c4c9cb", { k: "rib" }); K.box(51.8, y - 0.3, 3.8, 2.6, 0.3, 2.4, "#c9cac7", { k: "metal" }); }
} });
/* フォーラムシティビル（2001 年、20 階建て。岡山コンベンションセンター＝ママカリフォーラム）: 四角い穴が碁盤の目に並ぶ高い棟、南に紺色の枠の張り出し、上に 2 × 2 の白い枠、南西の角は青いガラス。北の低い棟はガラスの曲面 */
LmKit.def("forumcity", { make(K){
  const N = K.near, gr = "#aab1aa", lv = "#a7a6ac", bl = "#4b517f", H = 76, w = { c: lv, k: "panel", pw: 3, ph: 1.6 }, T = { par: 0.8, pc: "#b6b6ba", top: "#a5a49e", tk: "conc" };
  const cell = (c, fh, nf, bay, o) => ({ c, k: "conc", fh, nf, bay, m: 0.3, ww: bay - 0.95, wy: [0.35, fh - 0.55], dep: 1.3, tint: "dark", fr: "black", mu: 1, lit: 0.55, ...o });
  // 高い棟
  K.prism(K.rect(-33.6, -1, 7, 14), 0, H, { side: i => i === 0 || i === 2 ? [[0, 23, w], [23, H, cell(gr, 3.31, 16, 3.25)]] : i === 1 ? [[0, 23, w], [23, H, cell(gr, 3.31, 16, 3.2, { m: 1.2 })]] : [[0, 23, w], [23, 72.7, { ...w, fh: 3.31, nf: 15, n: 3, m: [2.4, 2.4], ww: 2.4, wy: [0.4, 2.9], dep: 0.2, tint: "black", fr: "black", mu: 1, lit: 0.5, skip: i => i !== 1, bal: null }], [72.7, H, w]], ...T });
  if(N) for(let j = 0; j < 15; j++) K.box(-34.2, 23 + 3.31 * j - 0.1, 6.5, 1.2, 0.9, 3, "#8f9095", { k: "conc" });
  K.prism(K.rect(-36, -4, -29, 5), 0, H + 3.4, { side: w, ...T }); K.gable(-36, -4, -29, 5, H + 4.4, 2.6, "z", "#8a8d92", { k: "seam", wc: lv }); K.box(-13, H + 0.4, 5, 26, 3.4, 8, "#9c9da1", { k: "louver" }); K.cyl(3, H, 4, 0.13, 10, "#8d9294", { n: 5 });
  // 南の紺色の枠: 上はベランダ、下は大きな窓
  K.prism(K.rect(-18.6, 14, 6.8, 17.2), 0, 54.4, { side: i => i === 0 ? [[0, 6, cell(bl, 6, 1, 6.2, { ww: 5, wy: [0.2, 5], tint: "clear", use: "lobby", lit: 0.9 })], [6, 15.8, cell(bl, 4.9, 2, 6.2, { ww: 5, wy: [0.7, 4.3], dep: 0.8, tint: "frost" })], [15.8, 22.6, cell(bl, 6.8, 1, 6.2, { ww: 5.1, wy: [0.5, 6.3], dep: 1.8, tint: "black" })], [22.6, 54.4, cell(bl, 3.53, 9, 6.2, { ww: 5.4, wy: [0.35, 2.95], dep: 1.8, tint: "black" })]] : { c: bl, k: "panel", pw: 1.6, ph: 1.76 }, par: 1.2, pc: bl, top: "#7f7f86", tk: "conc" });
  // 上の白い枠
  { const x0 = -18.8, x1 = -6.6, y0 = 57.2, y1 = H + 2, z = 15.6, q = "#dfe5ea"; for(const x of [x0, (x0 + x1) / 2, x1]) K.box(x, y0, z, 1.0, y1 - y0, 1.0, q, { k: "metal" }); for(const y of [y0, (y0 + y1) / 2, y1 - 1]) K.box((x0 + x1) / 2, y, z, x1 - x0, 1.0, 1.0, q, { k: "metal" }); for(const x of [x0, x1]) for(const y of [y0, y1 - 1]) K.box(x, y, 14.6, 0.6, 0.8, 1.6, q, { k: "metal" }); }
  // 南西の角の青いガラス（2 つに折れる）
  const gl = o => ({ c: "#7fa4bd", k: "metal", fh: 3.1, nf: 7, bay: 3.2, m: 0.05, wy: [0.08, 3.02], dep: 0.04, tint: "blue", fr: "black", mu: 0, lit: 0.6, ...o });
  K.prism([[-38.6, 16], [-32.6, 16], [-32.6, 18], [-24, 18], [-24, 3], [-38.6, 3]], 0, 26, { side: [[0, 21.7, gl({})], [21.7, 26, w]], ...T }); K.prism(K.rect(-24, 13.9, -18.6, 16), 0, 22.6, { side: w, ...T });
  // 南東の銀色の棟
  K.prism(K.rect(6.8, -7, 26, 14.2), 0, 20.5, { side: i => i === 0 ? [[0, 5, { c: "#b9bbbe", k: "metal", fh: 5, nf: 1, bay: 3.2, m: 0.4, wy: [0.15, 4.4], dep: 0.3, tint: "clear", fr: "silver", mu: 0, use: "lobby", lit: 0.9 }], [5, 20.5, { c: "#c3c5c8", k: "panel", pw: 2.4, ph: 1.2, fh: 5.1, nf: 3, n: 5, m: 0.6, ww: 3.2, wy: [0.2, 4.9], dep: 0.1, tint: "dark", fr: "black", mu: 2, lit: 0.7, skip: (i, j) => i < 2 || j > 1 }]] : { c: "#c3c5c8", k: "panel", pw: 2.4, ph: 1.2 }, ...T });
  K.sign("FORUM CITY", 15, 18, 14.28, 9.6, 1.7, 0, { fg: "#2d3138", big: 1 });
  // 北の低い棟: 角の円いガラスと、真ん中の板の帯
  const O = [[-37, -1], [-37, -18], ...K.arc(-29, -18, 8, 180, 270, N ? 8 : 4), [17, -26], ...K.arc(18, -18, 8, 270, 360, N ? 8 : 4), [26, -7], [7, -7], [7, -1]];
  K.prism(O, 0, 23, { side: (i, a, b) => (a[1] + b[1]) / 2 < -25.5 && Math.abs(a[0] - b[0]) > 20 ? [[0, 5, gl({ fh: 5, nf: 1, bay: 3, wy: [0.2, 4.6], tint: "clear", use: "lobby", lit: 0.9 })], [5, 20.5, gl({ nf: 5 })], [20.5, 23, w]] : (a[1] + b[1]) / 2 > -2 ? w : [[0, 20.5, gl({ fh: 4.1, nf: 5 })], [20.5, 23, w]], ...T });
  K.prism(K.rect(-12, -27.2, -3, -26), 0, 27, { side: { c: "#b8a78c", k: "panel", pw: 3, ph: 0.9 }, par: 0.4, pc: "#b8a78c", top: "#aaa89f" }); K.sign("岡山コンベンションセンター", -7.5, 16, -27.28, 8, 0.9, 180, { fg: "#33363a" }); K.sign("ママカリフォーラム", -7.5, 14.4, -27.28, 6, 0.9, 180, { fg: "#33363a" });
  // 南の広場: 石の敷物にひし形の線、道路側の太い柱と花の台、西の自転車置き場の屋根
  K.lay([[-24, 24.5], [36, 24.5], [36, 54.5], [-24, 54.5]], "#a8917f", { e: 0.05, cell: 10 }); if(N) for(let i = 0; i < 4; i++) for(const d of [1, -1]){ const x = -16 + i * 14.4; K.path([[x - 7.2 * d, 26], [x + 7.2 * d, 40.4], [x - 7.2 * d, 54]], 0.45, "#7c6c62", { e: 0.09 }); }
  for(const x of [-18.6, -6, 6.6, 19.2]){ K.box(x, 0, 49.6, 3.2, 6.2, 3.2, "#b3b0a8", { k: "conc" }); K.box(x, 6.2, 49.6, 4.4, 0.7, 4.4, "#a7a59d", { k: "conc" }); if(N) for(const [u, v] of [[-1, 0.6], [0.9, -0.7], [0.2, 0.9], [-0.6, -0.9]]) K.tree(x + u, 49.6 + v, 1.5, 0.95, { y: 6.6 }); }
  for(const z of [23.6, 29.9, 36.3]){ K.box(-33, 2.5, z, 9.2, 0.22, 4, "#e4e6e4", { k: "metal", s: "" }); for(const x of [-37, -29]) for(const d of [-1.7, 1.7]) K.cyl(x, 0, z + d, 0.07, 2.5, "#9da2a4", { n: 5 }); }
  K.box(6, 23.4, -16, 26, 3.4, 12, "#b9bbbd", { k: "metal" }); K.plant([[-24, -14, 12, 9, 2.8], [-22, -5, 10, 5, 2.2]], 23);
} });
/* 岡山済生会外来センター病院（もとの総合病院）: ベージュのコンクリートの高い棟。東の端は窓の無い壁、北は段々に低くなり、南はベランダが重なる。階段状の高さは (推定) */
LmKit.def("saisei2", { make(K){
  const N = K.near, c = "#b5a88f", w = { c, k: "panel", pw: 1.8, ph: 3.4 }, T = { par: 0.9, pc: c, top: "#a9a497", tk: "conc" }, S = o => ({ ...w, k: "conc", fh: 3.75, nf: 13, bay: 3.6, m: 1.2, ww: 2.5, wy: [0.95, 2.7], dep: 0.45, tint: "dark", fr: "silver", mu: 1, lit: 0.55, band: { y: 0.55, h: 0.35, d: 0.4, c: "#c3b8a2", full: 1, far: 1 }, ...o });
  K.prism(K.rect(-32, -7, 28.4, 10.6), 0, 49, { side: i => i === 0 ? S({ bal: N ? { d: 1.2, h: 1.1, c: "#c3b8a2", full: 1, from: 1 } : null }) : i === 2 ? S({}) : w, ...T });
  K.prism(K.rect(28.4, -9, 31.4, 11.2), 0, 53, { side: w, ...T }); K.prism(K.rect(-8, -8.8, 28.4, 10), 49, 57.5, { side: i => i === 2 ? [[49, 53, S({ fh: 4, nf: 1 })], [53, 57.5, w]] : w, ...T });
  // 北の段々
  K.prism(K.rect(-31, -13, 27, -7), 0, 34, { side: i => i === 2 ? S({ nf: 9 }) : w, ...T }); K.prism(K.rect(-29, -20.6, 25, -13), 0, 22.6, { side: i => i === 2 ? S({ nf: 6, fin: { w: 0.45, d: 0.6, c: "#c3b8a2", far: 1 } }) : w, ...T }); K.prism(K.rect(-10, -27.5, 11, -20.6), 0, 8, { side: S({ fh: 4, nf: 2, m: 0.8 }), ...T });
  K.sign("岡山済生会外来センター病院", 10, 55.2, -9.0, 26, 2.3, 180, { fg: "#2f6b4a", big: 1 }); K.sign("岡山済生会外来センター病院", 31.5, 50.6, 1, 15, 1.5, 90, { fg: "#2f6b4a", big: 1 });
  // 名前の柱（北東の角）
  K.box(27.4, 0, -25.4, 2.2, 9, 0.8, "#e9ebe6", { k: "metal" }); for(const a of [0, 180]) K.sign("岡山済生会外来センター病院", 27.4, 5, -25.4 + (a ? -0.42 : 0.42), 1.5, 7.4, a, { fg: "#2f6b4a", v: 1 });
  // 南東のかぎ形の屋根つき通路（柱と屋根だけ。下を車道が通る）
  for(const [a, b, d, e] of [[27.3, 11.2, 31.2, 31], [10, 10.6, 27.3, 13.6]]) K.prism(K.rect(a, b, d, e), 4.3, 4.75, { side: { c: "#dcdcd6", k: "metal" }, top: "#d9d9d3", under: "#e6e6e1" });
  for(const [x, z] of [[27.6, 11.9], [30.8, 11.9], [27.6, 18.6], [30.8, 18.6], [27.6, 24.6], [30.8, 24.6], [27.6, 30.6], [30.8, 30.6], [11, 12.4], [16, 12.4], [21.5, 12.4]]) K.box(x, 0, z, 0.24, 4.35, 0.24, "#cfcfca", { k: "metal" });
  K.plant([[-20, 2, 14, 9, 3.4], [6, 1, 12, 9, 3.2]], 49); for(const x of [16, 23]) K.box(x, 57.5, 1, 4, 2.6, 5, "#a39d90", { k: "louver" });
} });
/* 岡山ドーム（北長瀬、2003 年）: 白い膜の屋根が北へ丸く閉じ、南の正面だけ大きな弓形に開く。膜は骨に沿って縦に波打つ。外形と高さは航空写真と街のデータ、正面の中の形は (推定) */
LmKit.def("dome", { make(K){
  const N = K.near, W = 57, B = 58, S = 76, Z1 = 41, H = 25.4, y0 = 2.6, nu = N ? 28 : 16, nv = N ? 14 : 7, c = "#eceeed";
  // 子午線は北の端と、南の先の 1 点に集まる。f = 膜のたるみ（骨と骨の間を少し下げる）
  const pt = (i, j, sag) => { const a = Math.PI * i / nu, t = j / nv, z = -B * Math.cos(Math.PI / 2 * Math.min(1, t * 1.55)) + (t * 1.55 > 1 ? Z1 * (t * 1.55 - 1) / 0.55 : 0), r = Math.sqrt(Math.max(0, 1 - Math.pow(z / (z < 0 ? B : S), 2))), q = sag ? 0.985 : 1; return [-Math.cos(a) * W * r * q, y0 + Math.sin(a) * (H - y0) * r * q, z]; };
  for(let j = 0; j < nv; j++) for(let i = 0; i < nu; i++){ const a = pt(i, j), b = pt(i + 1, j), d = pt(i, j + 1), e = pt(i + 1, j + 1); if(!N){ K.quad(d, e, b, a, c, { k: "plain" }); continue; }
    const m = pt(i + 0.5, j, 1), n = pt(i + 0.5, j + 1, 1); K.quad(d, n, m, a, c, { k: "plain" }); K.quad(n, e, b, m, c, { k: "plain" }); }
  // 裾のコンクリートの輪
  const ring = (z, o) => { const r = Math.sqrt(Math.max(0, 1 - Math.pow(z / (z < 0 ? B : S), 2))); return [W * r + o, z]; }, zs = []; for(let i = 0; i <= (N ? 14 : 7); i++) zs.push(-B * 0.999 + (Z1 + B * 0.999) * i / (N ? 14 : 7));
  for(let i = 0; i + 1 < zs.length; i++) for(const s of [1, -1]){ const a = ring(zs[i], 0.4), b = ring(zs[i + 1], 0.4), P = [s * a[0], a[1]], Q = [s * b[0], b[1]]; s > 0 ? K.wall(Q[0], Q[1], P[0], P[1], 0, y0 + 0.5, { c: "#c9c8c2", k: "conc" }) : K.wall(P[0], P[1], Q[0], Q[1], 0, y0 + 0.5, { c: "#c9c8c2", k: "conc" }); }
  // 正面の弓: 太い骨と、少し張り出すひさし
  const R = Math.sqrt(1 - Math.pow(Z1 / S, 2)), n = N ? 24 : 12, A = (i, o, z) => { const a = Math.PI * i / n; return [-Math.cos(a) * (W * R + o), y0 + Math.sin(a) * ((H - y0) * R + o), z]; };
  for(let i = 0; i < n; i++){ K.quad(A(i, 0.3, Z1 + 4.5), A(i + 1, 0.3, Z1 + 4.5), A(i + 1, 0.4, Z1 - 0.4), A(i, 0.4, Z1 - 0.4), "#f3f4f3"); K.quad(A(i + 1, -0.6, Z1 + 4.4), A(i, -0.6, Z1 + 4.4), A(i, -0.6, Z1 - 0.4), A(i + 1, -0.6, Z1 - 0.4), "#d5d8d8"); K.quad(A(i, -0.6, Z1 + 4.5), A(i + 1, -0.6, Z1 + 4.5), A(i + 1, 0.3, Z1 + 4.5), A(i, 0.3, Z1 + 4.5), "#fafafa"); }
  // 正面の中: 上は白い格子、下は大きなガラスの引き戸
  const X = W * R - 1.2, top = x => y0 + (H - y0) * R * Math.sqrt(Math.max(0, 1 - Math.pow(x / (W * R), 2))) - 0.7, m = N ? 22 : 11;
  for(let i = 0; i < m; i++){ const a = -X + 2 * X * i / m, b = -X + 2 * X * (i + 1) / m, ya = Math.max(0.2, top(a)), yb = Math.max(0.2, top(b)), l = Math.min(7.6, ya, yb); K.wall(a, Z1, b, Z1, 0, l, { c: "#d9dcdc", k: "metal", fh: l, nf: 1, n: 2, m: 0.05, wy: [0.1, l - 0.4], dep: 0.1, tint: "clear", fr: "silver", mu: 0, use: "lobby", lit: 0.8 }); if(Math.max(ya, yb) > l + 0.1) K.quad([a, l, Z1], [b, l, Z1], [b, Math.max(l, yb), Z1], [a, Math.max(l, ya), Z1], "#dfe3e3", { k: "panel", w: [0.2, 0.2, 0, 0] });
    if(N && ya > 1) K.beam([a, 0, Z1 + 0.25], [a, ya, Z1 + 0.25], 0.28, 0.28, "#f2f3f2"); }
  K.box(0, 7.5, Z1 + 0.3, X * 1.9, 0.5, 0.6, "#f2f3f2", { k: "metal" }); K.sign("岡山ドーム", 0, 10.4, Z1 + 0.42, 17, 3, 0, { fg: "#3d5f86", big: 1 });
  // 周りの園路と前の広場、東の運動場
  { const O = [], I = []; for(let i = 0; i <= 28; i++){ const a = Math.PI * 2 * i / 28; O.push([Math.cos(a) * 66, Math.sin(a) * 66 - 2]); } K.path(O, 9, "#b39c84", { e: 0.05 }); }
  K.lay([[-46, 47], [50, 47], [88, 66], [80, 78], [40, 72], [-30, 82], [-54, 66]], "#a3a29c", { e: 0.06, cell: 8 }); K.lay([[74, -122], [153, -122], [153, 42], [74, 42]], "#c3ad8a", { e: 0.05, cell: 14 });
  if(N) for(const [x, z] of [[-70, -20], [-71, 8], [-66, 34], [-60, -44], [-44, -62], [-18, -72], [12, -73], [38, -64], [70, 52], [64, 70], [-62, 72], [-48, 88], [-10, 92], [26, 90]]) K.tree(x, z, 7.5, 2.6);
} });
}
