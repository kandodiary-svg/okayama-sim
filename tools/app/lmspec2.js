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
  S(-42.6, 24, -3, 47, 31.4); S(-42.6, 8, -3, 24, 29.6); S(-42.6, -8, -3, 8, 26); S(12, 25, 44, 42, 28.6); S(12, 9, 44, 25, 27); S(14, 2, 42, 9, 23);
  // 2 階のガラスの帯（南・西・東）と、その上の西の帯
  K.prism(K.rect(-46.8, -8, 46, 53.5), 4.9, 9.7, { side: i => i === 2 ? { c: "#54504c", k: "metal" } : gl(4.8), par: 0.35, pc: "#d6d8d7", top: "#b9b8b2", tk: "conc", under: "#d8d6cf" });
  K.prism(K.rect(-46.6, -26, -40, 30), 9.7, 14.3, { side: i => i === 3 || i === 0 ? gl(4.6) : { c: "#54504c", k: "metal" }, par: 0.3, pc: "#d6d8d7", top: "#b9b8b2", tk: "conc", nob: 1 }); K.box(-45, 14.4, 27, 9, 0.35, 8, "#d6d8d7", { k: "metal", s: "" });
  if(N) for(let x = -45; x < 45; x += 4.2) for(const o of [0, 0.6, 1.2]) K.box(x + o, 5.3, 52.2, 0.45, 4, 0.25, "#b99a5a", { k: "rib" });   // カーテン
  // 1 階（奥に下がった黒い壁）、玄関、植え込み
  K.prism(K.rect(-43, -8, 42, 48.5), 0, 4.9, { side: i => i === 3 ? [[0, 4.9, { ...bk, fh: 4.9, nf: 1, n: 7, m: [1, 1], ww: 7, wy: [0.1, 4.2], dep: 0.4, tint: "clear", fr: "black", mu: 5, use: "lobby", lit: 1, skip: k => k < 3 }]] : bk, top: null });
  K.prism(K.rect(-46, 45.5, -40, 52.8), 0, 4.9, { side: { ...gl(4.9), c: "#3a3b3b" }, top: null }); for(const [a, b] of [[-36, -8], [6, 36]]){ K.box((a + b) / 2, 0, 54.5, b - a, 1.3, 1.6, "#3b3a38", { k: "metal" }); for(let x = a + 0.7; x < b; x += N ? 1.1 : 4) K.box(x, 1.2, 54.5, N ? 0.95 : 3.8, 0.7, 1.4, "#55713f", { k: "leaf", s: "" }); }
  K.sign("岡山芸術創造劇場", -36.5, 10.9, 53.55, 17, 1.7, 0, { fg: "#f4f5f4", big: 1 }); K.sign("ハレノワ", -46.05, 3.4, 49, 4.5, 0.8, 270, { fg: "#f0f0ee" });
  // マンション棟（21 階）と間の棟
  const bal = { c: "#b9b2a6", k: "tile", fh: 3.35, nf: 21, bay: 6, m: 0.6, ww: 4.4, wy: [0.15, 2.3], dep: 0.2, tint: "dark", fr: "silver", mu: 2, use: "home", lit: 0.6, bal: { d: 1.7, h: 1.1, c: "#cdd3d3", k: "glass", tint: "frost", t: 0.3, sc: "#e2e0d9", full: 1, sep: 1 } };
  K.prism(K.rect(-41, -26, -3, -8), 0, 19.6, { side: { c: "#8b857c", k: "panel", pw: 1.8, ph: 1.2 }, ...T }); K.prism(K.rect(-39.8, -48, -4, -27), 5, 77.6, { side: i => i === 0 || i === 3 ? [[5, 77.6, bal]] : { ...bal, bal: null, bay: 5, ww: 1.8, wy: [0.9, 2.2] }, par: 1, pc: "#d9d6cf", top: "#a8a59d", tk: "conc" }); K.prism(K.rect(-32, -46, -10, -31), 77.6, 83, { side: { c: "#d9d6cf", k: "louver" }, top: "#b4b1a9" }); K.prism(K.rect(-45, -57, -3, -26), 0, 5, { side: { c: "#6b655e", k: "panel" }, top: "#a8a59d", tk: "conc" });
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
}
