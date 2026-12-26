/* 特徴的な建物の形（LmKit.def）。1 棟ずつ、公開されている写真を見て合わせた。(推定) と書いた所は、見られる写真が無かった面
   座標は建物の原点から x = 東、z = 南（向き yaw は tools/pipeline/landmark/sites.json）。make は遠く用（K.far）と近く用（K.near）の両方で呼ばれる */
{
const W = "#e4e2dc", GRY = "#9a9a97", DK = "#3a3a3a";
/* 岡山地方裁判所（南方1-8-42、2007 年）: 白い石板の壁、南は 1・2 階が茶の横桟、3〜5 階が水平の連窓、最上階は奥まった回廊。東は細い窓 4 列と、真ん中のコンクリートの階段室 */
LmKit.def("court", { make(K){
  const c = "#e6e4de", x0 = -37, x1 = 37, z0 = -17.4, z1 = 17.4, G = 8.6, F = 4.2, top = G + F * 4 + 1.3;
  const wh = { c, k: "panel", pw: 0.9, ph: 0.9 };
  const rib = { ...wh, fh: F, bay: 1.5, m: [0.6, 0.6], wy: [1.15, 3.0], dep: 0.35, tint: "dark", fr: "silver", mu: 1, lit: 0.6, band: { y: 0.95, h: 0.2, d: 0.18, c: "#f1efe9" } };
  const loz = { c: "#d9d7d0", fh: 4.3, bay: 7.4, m: [0.6, 0.6], ww: 6.6, wy: [0.5, 4.0], dep: 1.1, tint: "dark", fr: "silver", mu: 4, tr: 0.5, use: "lobby" };
  const slit = (y0, y1, m, n) => ({ ...wh, fh: 4.25, nf: 6, n, m, ww: 0.62, wy: [1.0, 3.0], dep: 0.3, tint: "dark", fr: "dark", lit: 0.5 });
  const loggia = { ...wh, fh: F, nf: 1, bay: 3.7, m: 0.6, ww: 3.25, wy: [0.9, 3.35], dep: 1.6, tint: "dark", mu: 2 };
  const long = [[0, G, loz], [G, G + F * 3, rib], [G + F * 3, G + F * 4, loggia], [G + F * 4, top, wh]];
  // 東と西は、左右の壁の間が階段室（引っ込む）
  K.prism(K.rect(x0, 5.4, x1, z1), 0, top, { side: i => i === 0 ? long : i === 1 ? [[0, top, slit(0, top, [2.6, 7.6 - 5.2], 4)]] : i === 3 ? [[0, top, slit(0, top, [2.4, 2.6], 4)]] : null, top: null });
  K.prism(K.rect(x0, z0, x1, -5.4), 0, top, { side: i => i === 2 ? long : i === 1 || i === 3 ? [[0, top, slit(0, top, 2.4, 4)]] : null, top: null });
  K.flat(K.rect(x0 + 0.4, z0 + 0.4, x1 - 0.4, z1 - 0.4), top - 0.9, "#9b9890", { k: "deck" }); for(const [a, b, d, e] of [[x0, z1 - 0.4, x1, z1], [x0, z0, x1, z0 + 0.4], [x0, z0, x0 + 0.4, z1], [x1 - 0.4, z0, x1, z1]]) K.box((a + d) / 2, top - 0.9, (b + e) / 2, d - a, 0.92, e - b, c, { s: "d" });
  // 階段室: ガラスと暗いベランダ、両わきの細い窓、高く抜ける 2 枚のコンクリートの壁
  for(const s of [1, -1]){ const X = s * 35.2, a = s > 0 ? [X, 5.4, X, -5.4] : [X, -5.4, X, 5.4]; K.wall(...a, 0, top + 1.2, { c: "#b9b8b4", k: "conc", fh: 4.25, nf: 6, n: 3, wy: [0.6, 3.4], dep: 0.25, tint: "dark", mu: 3, tr: 0.3, lit: 0.8, bal: { d: 1.1, h: 1.05, c: "#4d4a46", k: "louver", from: 1 } });
    for(const z of [2.9, -2.9]) K.box(s * 36.4, 0, z, 3.2, z > 0 ? 30.6 : 29.4, 0.55, "#c2c1bd", { k: "conc" }); K.box(s * 33, top - 0.9, 0, 8, 4.6, 7.5, "#cfcdc8", { k: "conc" }); }
  K.prism(K.rect(4, -21.8, x1, z0), 0, 4.2, { side: { ...wh, fh: 4.2, bay: 4, ww: 2.6, wy: [0.8, 2.8] }, par: 0.5 });   // 北の低い棟（推定）
  // 南の白い柱と茶の横桟、入口のひさし
  for(let i = 0; i <= 10; i++){ const x = x0 + 0.6 + 7.28 * i; K.box(x, 0, z1 + 0.35, 0.7, G, 0.7, "#dedcd6", { s: "db" }); }
  if(K.near) for(let i = 0; i < 10; i++){ const x = x0 + 4.24 + 7.28 * i; if(i === 5 || i === 4) continue; K.box(x, 1.1, z1 + 0.12, 6.4, 3.2, 0.12, "#4a3b30", { k: "louver", s: "b" }); K.box(x, 4.9, z1 + 0.12, 6.4, 3.2, 0.12, "#4a3b30", { k: "louver", s: "b" }); } else for(const [a, b] of [[x0 + 1, -1.2], [14.2, x1 - 1]]) K.box((a + b) / 2, 1.1, z1 + 0.1, b - a, 7, 0.1, "#4a3b30", { k: "louver", s: "b" });
  K.box(0.3, 4.0, z1 + 5.6, 17, 0.35, 10.6, "#d8d8d6", { k: "metal", s: "" }); for(const x of [-7.4, 0.3, 8]) for(const z of [z1 + 3.4, z1 + 9.8]) K.cyl(x, 0, z, 0.16, 4, "#8d8f90");
  K.plant([[-14, 0, 26, 5, 2.4], [10, 0, 18, 6, 3.0], [-14, 8, 20, 2, 1.4], [14, -9, 22, 2, 1.4]], top - 0.9);
  K.box(18, 0, z1 + 12, 2.6, 1.15, 0.7, "#5b6063", { k: "stone" }); K.sign("裁判所", 18, 0.68, z1 + 12.36, 2.0, 0.55, 0, { fg: "#e9e7e0", serif: 1 });
  K.box(-9, 0, z1 + 11, 0.9, 4.2, 0.35, "#e9e9e6"); K.sign("岡山地方裁判所\n岡山家庭裁判所", -9, 2.4, z1 + 11.18, 0.8, 2.6, 0, { fg: "#333", pad: 0.1 });
} });
/* 岡山シンフォニービル（1991 年、芦原建築設計研究所）: 城下の交差点に向く円筒。青い連窓の輪 4 段、紫がかった灰の胴、広がる裾、4 階建ての石の台、角のガラスと折れ曲がった軒。
   高さは公表の 59.8 m、円の大きさは都市モデル。南と西の下の階は (推定) */
LmKit.def("sym", { make(K){
  const cx = 4.65, cz = -2.25, V = "#7d7b9c", ST = "#bbb6ac", st = { c: ST, k: "stone", pw: 1.5, ph: 0.75 }, G = 15.3, C = (r, n) => K.arc(cx, cz, r, 0, 360, n).slice(0, -1);
  // 台（4 階建て）
  const P = [[-35.3, -30], [22.7, -30.8], [26, -28.6], [36.2, -16.6], [36.9, 30.7], [-36.8, 26.8]];
  const up = { ...st, fh: 3.95, nf: 3, bay: 3.2, m: [1.2, 1.2], wy: [1.3, 3.0], dep: 0.4, tint: "dark", fr: "dark", mu: 2, lit: 0.6, skip: (i, j) => j === 2 }, sh1 = { c: "#8f8b84", k: "stone", fh: 3.6, bay: 5.2, m: 0.8, ww: 4.5, wy: [0.1, 2.95], dep: 0.8, tint: "clear", fr: "dark", mu: 3, use: "shop", lit: 1 };
  K.prism(P, 0, G, { side: i => i === 1 || i === 2 || i === 0 && 0 ? null : [[0, 3.6, sh1], [3.6, G, up]], tk: "deck", top: "#a5a29a", par: 0 });
  // 角のガラスの吹き抜けと、折れ曲がった石の軒
  const Q = K.arc(16, -10.6, 26.6, -74, -12, K.near ? 14 : 7).reverse(), gl = { c: "#26303a", fh: 3.95, nf: 2, bay: 1.3, wy: [0.08, 3.87], dep: 0.14, tint: "black", fr: "dark", mu: 0, use: "lobby", lit: 0.8 };
  { const g = [[22.7, -30.8], [25.2, -26.6], [32.2, -18.4], [36.2, -16.6]]; for(let i = 0; i < 3; i++){ const a = g[i + 1], b = g[i]; K.wall(a[0], a[1], b[0], b[1], 0, 3.6, sh1); K.wall(a[0], a[1], b[0], b[1], 3.6, 11.5, gl); }
    const z = [[22.7, -30.8], [24.4, -28.2], [27.6, -28.8], [28.2, -25.6], [31.2, -25.4], [31.4, -22.2], [34.3, -21.6], [34, -18.6], [36.2, -16.6]]; K.prism([...z, [30, -14], [20, -25]], 11.5, G + 0.5, { side: { c: "#b7b2a8", k: "stone", pw: 1.5, ph: 0.75 }, top: "#a5a29a", under: "#777" }); K.box(29.5, 3.5, -23.3, 15.5, 0.9, 1.2, "#dfeeea", { a: -45 }); }
  // 裾、胴、連窓の輪、帽子のような格子の屋根
  K.prism(C(26.4, K.near ? 60 : 30), G - 0.1, G + 1.35, { side: { c: "#8f979b", k: "metal", fh: 1.4, nf: 1, n: K.near ? 2 : 4, wy: [0.06, 1.3], dep: 0.05, tint: "dark", fr: "silver", mu: 1, use: "lobby", lit: 1 }, top: null, nob: 1 }); K.lathe(cx, cz, [[26.2, G + 1.15], [27.6, G + 1.2], [26.9, G + 2.2], [26.1, G + 3.7], [25.7, G + 5]], "#5a5c60", { k: "seam" });
  K.prism(C(25.4, K.near ? 60 : 30), G + 4.6, 36.8, { side: { c: V, k: "panel", pw: 1.8, ph: 2.6 }, top: null, nob: 1 });
  K.lathe(cx, cz, [[25, 36.6], [25, 37.5]], "#24262b"); K.lathe(cx, cz, [[25.4, 36.75], [24.7, 36.8]], V);
  K.prism(C(25.1, K.near ? 60 : 30), 37.4, 53.4, { side: { c: "#dcdfdc", k: "panel", pw: 1.31, ph: 1.0, fh: 4, nf: 4, n: K.near ? 2 : 4, wy: [1.35, 3.05], dep: 0.06, tint: "blue", fr: "silver", mu: 1, lit: 0.8 }, top: null });
  K.lathe(cx, cz, [[25.02, 53.3], [25.02, 54]], "#3a3d42"); K.lathe(cx, cz, [[25.1, 53.9], [24.7, 55.6], [23.8, 57.4], [22.4, 58.9], [21, 59.8]], "#c3c4c1", { k: "panel", w: [0.12, 0.1, 0, 0] }); K.lathe(cx, cz, [[20.8, 59.8], [20.8, 53.6]].reverse().map(q => [q[0], q[1]]), "#8d8e8c");
  K.flat(C(21, 32), 53.7, "#8e8d88", { k: "deck" }); K.box(cx, 53.7, cz, 24, 5.4, 24, "#bcbbb6", { k: "panel" }); K.plant([[cx - 15, cz, 5, 16, 3], [cx + 14.5, cz, 4, 18, 2.6], [cx, cz - 15.5, 16, 4, 3]], 53.7);
  // 西の舞台の箱
  const vv = { c: "#6c6a86", k: "panel", pw: 1.8, ph: 2.6 }; K.prism(K.rect(-31.7, -10, -8, 25.8), G, 39, { side: vv, par: 0.8, top: "#a9a8a2" }); K.prism([[-31.7, -18.5], [-14, -18.5], [-14, -10], [-31.7, -10]], G, 25, { side: vv, top: "#84838c" }); K.box(-20, 39, 12, 14, 3, 8, "#9a9994", { k: "louver" });
  // 北の入口: 黒い枠の丸い窓
  { const x = 9.5, z = -30.75, R = 4.2; K.box(x, 0, z - 0.5, 13, 13.4, 1.4, "#3a3b40", { k: "stone" }); const n = K.near ? 16 : 10, y0 = 7, o = { k: "glow" }; for(let i = 0; i < n; i++){ const a = Math.PI * i / n, b = Math.PI * (i + 1) / n; K.tri([x, y0, z - 1.25], [x - Math.cos(a) * R, y0 + Math.sin(a) * R, z - 1.25], [x - Math.cos(b) * R, y0 + Math.sin(b) * R, z - 1.25], i % 2 ? "#3f6fae" : "#5688c0", o); }
    K.quad([x + R, 4.4, z - 1.25], [x - R, 4.4, z - 1.25], [x - R, y0, z - 1.25], [x + R, y0, z - 1.25], "#476fa6", o); K.quad([x + R, 0, z - 1.25], [x - R, 0, z - 1.25], [x - R, 3.4, z - 1.25], [x + R, 3.4, z - 1.25], [1, 1, 1], { k: "glass", uv: [0, 0, 4, 1], g: [2, 1, 3, 255], w: [0, 1, 0, 1] });
    for(const q of [-2.1, 0, 2.1]) K.box(x + q, 4.4, z - 1.32, 0.14, 6.6 - Math.abs(q) * 0.35, 0.1, "#22242a"); for(const y of [5.7, 7, 8.6]) K.box(x, y, z - 1.32, 8, 0.14, 0.1, "#22242a"); K.sign("岡山シンフォニーホール", x, 12.2, z - 1.28, 10, 1, 180, { fg: "#e8e4d6", serif: 1 }); }
  K.box(-10, 3.4, -31.6, 24, 0.35, 3, "#8f9294", { k: "metal" }); K.box(36.9 + 1.3, 3.5, 4, 2.6, 0.3, 40, "#8f9294", { k: "metal" });
  K.sign("SYMPHONY BUILDING", 36.75, 12.7, 8, 14, 1, 90, { fg: "#4b4843" }); K.sign("丸善", 36.95, 9.2, 24, 4, 1.4, 90, { fg: "#fff", bg: "#7d1f2b" });
} });
/* 岡山高島屋（1973 年、村野・森建築事務所）: 白いコンクリート板の縦の柱型が並び、間に細い窓。北西の角の塔、最上階の丸い開口 3 つ、1 階の赤い日よけ。東と南は (推定) */
LmKit.def("taka", { make(K){
  const c = "#dad8d1", G = 5, T = 30.6, sp = "#8f877a", w = { c, k: "panel", pw: 1.4, ph: 3.65 };
  // 縦の柱型 1 本（溝 2 本）。前が +z
  const pier = (x, w, y0, y1, d) => { if(K.far){ K.box(x, y0, d / 2, w, y1 - y0, d, c, { s: "db" }); return; } const q = [[-w / 2, 0], [-w / 2 + 0.14, d * 0.75], [-w * 0.24, d], [-w * 0.19, d * 0.72], [-w * 0.1, d * 0.72], [-w * 0.04, d * 1.15], [w * 0.04, d * 1.15], [w * 0.1, d * 0.72], [w * 0.19, d * 0.72], [w * 0.24, d], [w / 2 - 0.14, d * 0.75], [w / 2, 0]];
    for(let i = 0; i + 1 < q.length; i++){ const a = q[i], b = q[i + 1]; K.quad([x + a[0], y0, a[1]], [x + b[0], y0, b[1]], [x + b[0], y1, b[1]], [x + a[0], y1, a[1]], c, { k: "panel", w: [0.99, 0.365, 0, 0] }); } for(let i = 1; i + 2 < q.length; i++) K.tri([x + q[0][0], y1, q[0][1]], [x + q[i][0], y1, q[i][1]], [x + q[i + 1][0], y1, q[i + 1][1]], c); };
  const face = (L, y1, n, m0, open) => { const b = 4.2, W = { c: sp, fh: 3.65, nf: 7, n, m: [m0, L - m0 - n * b], ww: 1.0, wy: [0.75, 3.2], dep: 0.12, tint: "bronze", fr: "silver", mu: 1, lit: 0.7, skip: open ? (i, j) => j === 6 && i > 0 && i < 5 : undefined }; K.wall(-L / 2, 0, L / 2, 0, G, T, W);
    for(let i = 0; i <= n; i++){ const x0 = i ? -L / 2 + m0 + b * (i - 0.5) + 0.55 : -L / 2, x1 = i < n ? -L / 2 + m0 + b * (i + 0.5) - 0.55 : L / 2, o = open && i > 1 && i < 5; if(x1 - x0 > 0.3) pier((x0 + x1) / 2, x1 - x0, G, o ? 26.6 : y1(i), 0.75); if(o){ K.quad([(x0 + x1) / 2 - 2.6, 26.9, 0.06], [(x0 + x1) / 2 + 2.6, 26.9, 0.06], [(x0 + x1) / 2 + 2.6, 30, 0.06], [(x0 + x1) / 2 - 2.6, 30, 0.06], [1, 1, 1], { k: "glass", uv: [0, 0, 1, 1], g: [2 + 16, 3, 0, 180], w: [0, 1, 0, 1] }); K.box((x0 + x1) / 2, 26.6, 0.5, 0.45, 5.6, 1.1, c); K.box((x0 + x1) / 2, 26.6, 0.55, 1.6, 0.35, 0.5, c); } }
    if(open){ K.box(-L / 2 + m0 + b * 3, T - 0.5, 0.45, b * 3 + 2, 0.7, 1.1, c); K.quad([-L / 2 + 13, T + 0.2, 0.9], [L / 2, T + 0.2, 0.9], [L / 2, T + 1.5, 0.9], [-L / 2 + 13, T + 1.5, 0.9], "#b9c6c4", { k: "glass", uv: [0, 0, 8, 1], g: [5 + 16, 1, 4, 0], w: [0, 1, 0, 1] }); }
    // 1 階: 店の窓と赤い日よけ
    K.wall(-L / 2, -0.4, L / 2, -0.4, 0, G, { c: "#b5a996", k: "stone", fh: G, nf: 1, n: Math.max(1, Math.round((L - 2) / 4.2)), m: 1, ww: 3.4, wy: [0.35, 3.4], dep: 0.35, tint: "clear", fr: "brown", mu: 2, use: "shop", lit: 1 }); K.box(0, G - 0.5, 0.2, L, 0.5, 1.2, c);
    const k = Math.round((L - 2) / 4.2), bb = (L - 2) / k; for(let i = 0; i < k; i++){ if(!open && i % 2) continue; const x = -L / 2 + 1 + bb * (i + 0.5), h = 1.8, r = "#8c1f33"; K.quad([x - h, 2.9, 1.9], [x + h, 2.9, 1.9], [x + h, 4.4, 0], [x - h, 4.4, 0], r); K.quad([x - h, 2.55, 1.9], [x + h, 2.55, 1.9], [x + h, 2.9, 1.9], [x - h, 2.9, 1.9], r); K.tri([x - h, 2.9, 0], [x - h, 2.9, 1.9], [x - h, 4.4, 0], r); K.tri([x + h, 2.9, 1.9], [x + h, 2.9, 0], [x + h, 4.4, 0], r); } };
  const x0 = -39.2, x1 = 40.5, z0 = -20.6, z1 = 20.6;
  K.prism([[x0, z0], [27, z0], [27, 6], [18, 6], [18, z1], [x0, z1]], 0, T, { side: (i, a, b) => Math.abs(a[0] - x0) < 0.1 && Math.abs(b[0] - x0) < 0.1 || Math.abs(a[1] - z0) < 0.1 && Math.abs(b[1] - z0) < 0.1 ? null : w, top: "#a8a498", par: 1 });
  K.put(x0, 0, 0, 270, () => face(41.2, i => i < 3 ? 31.6 : 31.2, 9, 3.2, true)); K.put(-6.1, 0, z0, 180, () => face(66.2, () => 31.4, 0, 2, false)); 
  { const L = 66.2, n = 15; K.put(-6.1, 0, z0, 180, () => { for(let i = 0; i < n; i++) pier(-L / 2 + L / n * (i + 0.5), L / n - 0.12, G, 31.3, 0.75); }); }
  K.prism([[27, z0], [x1, z0], [x1, z1], [18, z1], [18, 6], [27, 6]], 0, 15.6, { side: i => [[0, 4.5, { c, k: "panel", pw: 1.4, ph: 1.5, fh: 4.5, bay: 5, ww: 4, wy: [0.2, 3.4], dep: 0.4, tint: "dark", mu: 2, use: "shop", lit: 1 }], [4.5, 15.6, w]], top: "#9b978c", par: 1 });
  // 北西の塔（46 m）
  { const tw = { c, k: "conc" }; K.prism(K.rect(x0, z0, x0 + 11.6, z0 + 12), T, 46, { side: tw, top: "#a8a498", par: 0.4 }); K.put(x0, 0, z0 + 6, 270, () => { pier(-1.6, 8.8, T, 46.3, 0.75); pier(5.2, 1.4, T, 45.4, 0.6); K.wall(2.9, 0.08, 4.4, 0.08, T + 1, 44.6, { c: sp, fh: 3.4, bay: 1.5, wy: [0.8, 2.9], dep: 0.05, tint: "bronze" }); }); K.put(x0 + 5.8, 0, z0, 180, () => { pier(-2.9, 5.6, T, 46.3, 0.75); pier(2.9, 5.6, T, 46.3, 0.75); });
    K.sign("髙島屋", x0 - 0.98, 40.4, z0 + 4.6, 3, 8.6, 270, { fg: "#b5273c", big: 1, v: 1 }); }
  // 屋上の看板
  K.box(x0 + 7, T, z0 + 18.5, 0.5, 6.4, 11, "#e4e4e0", { k: "panel" }); K.sign("髙島屋", x0 + 6.7, T + 3.6, z0 + 18.5, 9.6, 3.2, 270, { fg: "#b5273c", big: 1 }); K.sign("岡山タカシマヤ", x0 - 0.05, 4.85, 8, 9, 0.7, 270, { fg: "#8c1f33" });
  K.plant([[-20, 12, 14, 8, 4.4], [2, -8, 10, 9, 5], [12, 14, 9, 8, 3], [-4, 14, 12, 6, 6]], T); K.box(-26, T, -6, 10, 3.2, 8, "#d8d5cc");
} });
/* 中国銀行本店（1992 年、三菱地所）: 白い御影石の柱型と縦に通る青い窓の塔。西の通りに沿って 4 階建て分の営業室（濃い茶の格子と緑がかったガラス、茶の軒）。東の面は (推定) */
LmKit.def("chugin", { make(K){
  const c = "#d3d3cf", st = { c, k: "stone", pw: 1.6, ph: 0.8 }, br = "#4a2f29", H = 59.9, tx0 = -7.3, tx1 = 18, tz0 = -27.7, tz1 = 33.5, hh = 19;
  const strip = (n, m, y0) => ({ ...st, fh: 4, nf: Math.round((54.2 - y0) / 4), n, m, ww: 1.35, wy: [0, 4.02], dep: 0.75, tint: "blue", fr: "dark", mu: 1, tr: 0.32, lit: 0.6 });
  const col = (n, m, y0, o) => [[0, y0, st], [y0, 54.2, { ...strip(n, m, y0), ...o }], [54.2, H, st]];
  K.prism(K.rect(tx0, tz0, tx1, tz1), 0, H, { side: i => i === 3 ? [[0, 8.4, st], [8.4, 54.2, { ...strip(18, 1.6, 8.4) }], [54.2, H, st]] : i === 0 ? col(6, [2.6, 2.6], 8.4, { dep: 1.1, tint: "dark" }) : i === 2 ? col(6, [1.5, 9], 19, {}) : col(16, 4, 19, {}), par: 0.3, pc: "#6b3a33", top: "#a9a8a3" });
  if(K.near) for(const [x, z, a, L, n, m] of [[tx0, (tz0 + tz1) / 2, 270, 61.2, 18, 1.6], [(tx0 + tx1) / 2, tz1, 0, 25.3, 6, 2.6]]) K.put(x, 0, z, a, () => { const b = (L - 2 * m) / n; for(let i = 0; i <= n; i++) K.box(-L / 2 + m + b * i, 8.4, 0.09, b - 1.65, 45.8, 0.18, "#dcdcd8", { k: "stone", s: "db" }); });
  // 西の営業室
  const hall = (n, m) => [[0, 7.4, { ...st, fh: 7.4, nf: 1, n, m, ww: 4.3, wy: [0.5, 7.4], dep: 0.9, tint: "frost", fr: "dark", mu: 3, tr: 0.6, use: "lobby", lit: 1, sk: 0 }], [7.4, 14.6, { ...st, fh: 7.2, nf: 1, n, m, ww: 4.3, wy: [0, 7], dep: 0.9, tint: "black", fr: "black", use: "none", lit: 0 }], [14.6, hh, st]];
  K.prism(K.rect(-25.3, -33.2, tx0, 20), 0, hh, { side: i => i === 3 ? hall(9, [2.2, 3]) : i === 0 ? hall(2, [2, 5.2]) : i === 2 ? hall(1, [9.5, 3]) : null, par: 0.6, pc: br, top: "#a29f99" });
  K.put(-25.3, 0, -6.6, 270, () => { const L = 53.2, b = (L - 5.2) / 9; for(let i = 0; i < 9; i++){ const x = -L / 2 + 2.2 + b * (i + 0.5); K.box(x, 7.4, -0.5, 4.3, 7, 0.16, "#3e302a", { k: "louver", s: "b" }); } for(let i = 0; i <= 9; i++) K.box(-L / 2 + 2.2 + b * i, 0, 0.2, 0.95, 14.6, 0.5, c, { k: "stone", s: "db" }); K.box(0, hh - 0.35, 0.35, L + 0.7, 0.95, 0.7, br); });
  K.put(-16.3, 0, 20, 0, () => { const L = 18, b = (L - 7.2) / 2; for(let i = 0; i < 2; i++) K.box(-L / 2 + 2 + b * (i + 0.5), 7.4, -0.5, 4.3, 7, 0.16, "#3e302a", { k: "louver", s: "b" }); K.box(0, hh - 0.35, 0.35, L, 0.95, 0.7, br); });
  // 北と東の低い棟
  K.prism(K.rect(tx0, -33.2, 3.6, tz0), 0, hh, { side: { ...st, fh: 4.7, bay: 5, ww: 1.4, wy: [1, 4], dep: 0.3 }, top: "#a29f99", par: 0.5, pc: br }); K.prism(K.rect(tx1, -27, 25.5, 20.2), 0, 11, { side: { ...st, fh: 5.5, bay: 5.5, ww: 3, wy: [1.2, 4], dep: 0.3, tint: "dark" }, top: "#a29f99", par: 0.6 });
  // 南の入口: 2 階分の門のような張り出し
  K.box(5.3, 6.2, tz1 + 1.6, 25.3, 2.4, 3.2, c, { k: "stone", s: "b" }); for(const x of [-6.2, 1, 9.6, 16.9]) K.box(x, 0, tz1 + 2.3, 1.8, 6.2, 1.8, c, { k: "stone" }); K.box(tx0 - 1.2, 6.2, 27, 2.4, 2.4, 13, c, { k: "stone" }); K.box(tx0 - 1.5, 0, 21, 1.8, 6.2, 1.8, c, { k: "stone" });
  K.quad([-5.8, 0.1, tz1 + 0.05], [16.4, 0.1, tz1 + 0.05], [16.4, 5.4, tz1 + 0.05], [-5.8, 5.4, tz1 + 0.05], [1, 1, 1], { k: "glass", uv: [0, 0, 8, 1], g: [3, 1 + 16 * 9, 3, 255], w: [0, 1, 0, 1] }); K.quad([tx0 - 0.05, 0.1, 21], [tx0 - 0.05, 0.1, 33], [tx0 - 0.05, 5.4, 33], [tx0 - 0.05, 5.4, 21], [1, 1, 1], { k: "glass", uv: [0, 0, 4, 1], g: [3, 1 + 16 * 9, 3, 255], w: [0, 1, 0, 1] });
  K.sign("中国銀行", tx0 - 0.08, 57, 25.5, 11, 2.5, 270, { fg: "#55585a", serif: 1 }); K.sign("中国銀行", -16.5, 16.8, -33.28, 6, 1.4, 180, { fg: "#55585a", serif: 1 }); K.sign("中国銀行 本店", 6, 7.4, tz1 + 3.25, 7, 1, 0, { fg: "#55585a", serif: 1 });
  K.box(-11, 0, 26, 2.2, 1.6, 0.5, "#3c3f3d", { k: "stone", a: -60 }); K.plant([[5, 0, 18, 36, 3.4], [5, 24, 12, 8, 2.2]], H - 0.1); K.plant([[-18, -10, 6, 14, 2.2], [-18, 8, 6, 8, 1.6]], hh);
} });
/* 酒工房 独歩館（宮下酒造、西川原185-1）: 白壁に黒い柱の平屋、白い横線の入った濃い煉瓦の 2 階、紺の屋根の白壁の蔵 2 棟、屋上の樽と黒い看板。北と東の面は (推定) */
LmKit.def("doppo", { make(K){
  const wt = "#f4f3ee", bk = "#1d1e20", x0 = -10.4, x1 = 10.4, z0 = -10.5, z1 = 10.6, xb = -2.4, lo = 4.1, hi = 7.4, W = { c: wt }, br = { c: "#5b4f4f", k: "brick" };
  // 煉瓦の 2 階建て
  const bw = (n, m) => [[0, 3.6, { ...br, fh: 3.6, nf: 1, n, m, ww: 1.1, wy: [1.0, 2.9], dep: 0.18, tint: "blue", fr: "white" }], [3.6, hi, br]];
  K.prism(K.rect(xb, z0, x1, z1), 0, hi, { side: i => i === 3 ? [[0, 3.4, br], [3.4, 5.9, { ...br, fh: 2.5, nf: 1, n: 8, m: 1, ww: 1.2, wy: [1, 2.2], dep: 0.15, tint: "blue", fr: "white" }], [5.9, hi, br]] : i === 0 ? bw(4, [1.6, 5]) : bw(3, 2), par: 0.25, pc: bk, top: "#e4e3df" });
  for(const [a, b, L, d] of [[(xb + x1) / 2, z1, x1 - xb, 0], [(xb + x1) / 2, z0, x1 - xb, 180], [xb, 0, z1 - z0, 270], [x1, 0, z1 - z0, 90]]) K.put(a, 0, b, d, () => { for(const y of [0.9, 3.45, 4.2, 4.95, 5.7, 6.45]) if(K.near || y > 3) K.box(0, y, 0.02, L, 0.09, 0.05, "#e9e6e0", { s: "b" }); });
  // 白い平屋（通りの側）。北 1/3 は黒い枠のガラスの部屋、真ん中が奥まった入口
  const zg = -3.2, zp = 2.9, top = "#3f7a58"; K.prism([[x0, zp], [x0, z1], [xb, z1], [xb, zp]], 0, lo, { side: i => i === 3 ? null : W, par: 0.15, pc: bk, top });
  K.prism([[x0 + 2.6, zg], [x0 + 2.6, zp], [xb, zp], [xb, zg]], 0, lo - 0.02, { side: i => i === 0 ? { c: bk, fh: lo, nf: 1, bay: 1.02, wy: [0.05, 2.9], dep: 0.05, tint: "clear", fr: "black", tr: 0.75, use: "lobby", lit: 1 } : null, top });
  K.box(x0 + 1.3, 3.0, (zg + zp) / 2, 2.6, lo - 2.85, zp - zg, wt, { s: "" }); K.box(x0 + 1.3, lo, (zg + zp) / 2, 2.8, 0.15, zp - zg, bk); K.box(x0 + 1.3, 0, zg - 0.1, 2.6, lo, 0.2, wt); K.box(x0 + 1.3, 0, zp + 0.05, 2.6, lo, 0.2, wt);
  const gz = { c: bk, fh: lo, nf: 1, bay: 1.05, wy: [0.35, 3.75], dep: 0.04, tint: "clear", fr: "black", tr: 0.72, use: "lobby", lit: 1 }; K.prism([[x0, z0], [x0, zg - 0.2], [xb, zg - 0.2], [xb, z0]], 0, lo, { side: i => i === 0 || i === 3 ? gz : i === 1 ? W : null, par: 0.15, pc: bk, top });
  for(let i = 0; i <= 4; i++) K.box(x0 - 0.03, 0, zp + (z1 - zp) * i / 4 - (i === 4 ? 0.05 : -0.05), 0.12, lo + 0.1, 0.12, bk); for(let i = 0; i <= 4; i++) K.box(x0 + (xb - x0) * i / 4, 0, z1 + 0.03, 0.12, lo + 0.1, 0.12, bk);
  for(const z of [zg, (zg + zp) / 2, zp]) K.box(x0 - 0.03, 2.95, z, 0.12, 1.2, 0.12, bk); K.box(x0 - 0.03, 0, 6.8, 0.1, 0.55, 7.6, bk, { k: "conc" }); K.box(-6.4, 0, z1 + 0.03, 8, 0.55, 0.1, bk, { k: "conc" });
  K.box(x0 - 0.12, 0.9, 6.6, 0.3, 1.5, 4.3, bk); K.quad([x0 - 0.3, 1.05, 4.6], [x0 - 0.3, 1.05, 8.6], [x0 - 0.3, 2.15, 8.6], [x0 - 0.3, 2.15, 4.6], [1, 1, 1], { k: "glass", uv: [0, 0, 1, 1], g: [48, 3, 3, 255], w: [0, 1, 0, 1] });
  K.sign("酒工房　独歩館", x0 - 0.06, 3.55, (zg + zp) / 2, 4.6, 0.62, 270, { fg: "#6b6a68", serif: 1 }); K.sign("酒工房 独歩館", xb - 0.06, 6.3, 6.3, 4.6, 0.8, 270, { fg: "#f3efe4", serif: 1 }); K.sign("DOPPO-KAN", xb - 0.06, 5.75, 6.3, 3, 0.34, 270, { fg: "#f3efe4" });
  // 屋上の黒い看板と菰樽
  K.box(0.6, hi, -1, 0.35, 2.2, 7.6, bk); K.box(4, hi, 2.7, 6.8, 2.2, 0.35, bk); K.sign("岡山の銘酒\n極聖", 0.4, hi + 1.1, -3, 3, 1.7, 270, { fg: "#f3efe4", serif: 1 }); K.sign("極聖", 5, hi + 1.05, 2.9, 3.4, 1.5, 0, { fg: "#f3efe4", serif: 1 });
  K.lathe(0.2, 1.2, [[0.85, hi + 0.4], [1.12, hi + 1.1], [1.18, hi + 1.8], [1.05, hi + 2.5], [0.8, hi + 2.75], [0.01, hi + 2.8]], "#eef0e6", { n: 16 }); K.lathe(0.2, 1.2, [[1.1, hi + 2.35], [0.86, hi + 2.78], [0.01, hi + 2.84]], "#5fa065", { n: 16 }); K.sign("極聖", -1.02, hi + 1.6, 1.2, 1.1, 1.3, 270, { fg: "#17191a", serif: 1, v: 1 });
  K.box(2.6, hi, 9.6, 0.25, 2.3, 2.1, "#f4f3ee"); K.sign("酒工房\n独歩館", 2.46, hi + 1.2, 9.6, 1.8, 1.8, 270, { fg: "#222", serif: 1 });
  // 蔵 2 棟（白壁、なまこ壁の腰、紺の屋根）
  const kura = (a, b, c, d, h, r, ax) => { const S = { c: wt, fh: h, nf: 1, bay: 4, m: 1, ww: 0.9, wy: [2.2, 3.1], dep: 0.15, tint: "dark", fr: "black" }; K.prism(K.rect(a, b, c, d), 0, h, { side: [[0, 1.5, { c: "#4a4d50", k: "panel", pw: 0.45, ph: 0.45 }], [1.5, h, { ...S, wy: [1.2, 2.2] }]], top: null }); K.gable(a - 0.6, b - 0.6, c + 0.6, d + 0.6, h, r, ax, "#1f3a66", { k: "seam", wc: wt }); };
  kura(-3, -18.7, 7, -11.9, 5, 2.4, "x"); kura(12.2, -18.8, 19.6, 10.6, 5.2, 2.6, "z"); K.sign("岡山蒸留所", -3.65, 5.7, -15.3, 3, 0.6, 270, { fg: "#55585a", serif: 1 });
  // 角の黒い案内の塔、植え込み
  K.box(-14.2, 0, 13.4, 0.5, 0.5, 1.15, "#c9c7c1", { k: "conc" }); K.box(-14.2, 0.5, 13.4, 0.35, 2.0, 0.95, bk); for(const d of [270, 90]) { K.sign("酒工房\n独歩館", -14.2 + (d === 270 ? -0.2 : 0.2), 1.95, 13.4, 0.8, 0.8, d, { fg: "#222", bg: "#f4f3ee", serif: 1 }); K.sign("→ P", -14.2 + (d === 270 ? -0.2 : 0.2), 1.0, 13.4, 0.7, 0.32, d, { fg: "#f3efe4" }); }
  for(const [z, l] of [[-7.4, 6.8], [7.2, 7.4]]){ K.box(-12.2, -0.3, z, 2.4, 0.62, l, "#c9ab80", { k: "stone" }); K.box(-12.2, 0.32, z, 2, 0.06, l - 0.4, "#54452f", { k: "grass" }); for(let i = 0; i < 4; i++){ const q = z - l / 2 + 0.9 + i * (l - 1.8) / 3; K.lathe(-12.2 + (i % 2) * 0.7 - 0.3, q, [[0.5, 0.3], [0.62, 0.65], [0.4, 1.05], [0.01, 1.2]], "#4d7a34", { n: 7, k: "grass" }); } }
  if(K.near) for(const [z, h] of [[-9, 4.4], [-5.6, 3.8], [5, 5.2], [9.8, 4]]) for(const [a, b] of [[0, 0], [0.35, 0.3]]) K.tree(-12.2 + a, z + b, h - a * 2, 0.62, { c: [0.17, 0.26, 0.11] });
} });
/* 山陽新聞社 本社（柳町2-1-1）: 白い石の大きな壁が西の正面に立ち、各階に薄く長いひさしが四方へ張り出す。下は 3 階分の吹き放ち。東の低い棟は (推定) */
LmKit.def("sanyo", { make(K){
  const st = { c: "#dcdcd8", k: "stone", pw: 3, ph: 1.5 }, x0 = -37, x1 = -13.6, z0 = -17.9, z1 = 20, y0 = 14.6, F = 4.08, n = 17, H = y0 + F * n, E = 3.5;
  const g = { c: "#c9cbc8", fh: F, nf: n - 2, bay: 3, m: 0.3, ww: 2.7, wy: [0.75, 3.35], dep: 0.35, tint: "green", fr: "silver", mu: 1, lit: 0.7 }, dk = { c: "#4a4c4f", k: "louver", pitch: 0.25 };
  K.prism(K.rect(x0, z0, x1, z1), y0, H, { side: [[y0, y0 + F * 2, dk], [y0 + F * 2, H, g]], top: "#9d9b95", under: "#a9aaa8" });
  // ひさし: 縁が薄く、裏が斜め
  const e0 = [x0 - E, z0 - E, x1 + E, z1 + E], e1 = [x0, z0, x1, z1], R = (q, y) => [[q[0], y, q[3]], [q[2], y, q[3]], [q[2], y, q[1]], [q[0], y, q[1]]];
  for(let j = 0; j <= n; j++){ const y = y0 + F * j + 0.42, a = R(e0, y - 0.14), b = R(e0, y), i = R(e1, y - 0.62), t = R(e1, y); for(let k = 0; k < 4; k++){ const m = (k + 1) % 4; K.quad(a[k], a[m], b[m], b[k], "#e6e7e5"); K.quad(i[k], i[m], a[m], a[k], "#b9bab7", { k: "panel", w: [0.15, 0.12, 0, 0] }); K.quad(b[k], b[m], t[m], t[k], "#c4c5c2"); } }
  // 正面の壁（西）と、北の塔屋・避雷針
  K.box(-39.3, 0, 15.2, 4.4, H + 5, 16.6, st.c, { k: "stone" }); K.prism(K.rect(-41.5, 6.9, -37.1, 23.5), 0, H + 5.02, { side: st, top: "#d0d0cc" });
  K.prism(K.rect(-31, -21.6, -15, -18), 0, 96, { side: st, top: "#d0d0cc" }); K.box(-24, H, -9, 13, 5.5, 15, "#9ea1a3", { k: "louver" }); K.cyl(-26, 96, -19.8, 0.22, 12, "#b9bcbe", { r2: 0.08 }); K.cyl(-19, 96, -19.8, 0.18, 7, "#b9bcbe", { r2: 0.08 });
  for(const [x, z, r] of [[-22, -16.4, 1.1], [-26, -16.6, 0.8]]) K.lathe(x, z, [[0.1, 92], [r, 92.4], [r, 92.6]], "#e8e8e6", { n: 12 });
  // 吹き放ちの柱とガラスの玄関
  for(const x of [-35, -25.3, -15.6]) for(const z of [-16, -4, 8, 18]) if(x > -30 || z < 6) K.box(x, 0, z, 1.7, y0, 1.7, "#d2d2ce", { k: "stone", s: "du" });
  K.prism(K.rect(-31, -10, -13, 16), 0, 9, { side: { c: "#8a8d8e", fh: 4.5, bay: 2.6, wy: [0.1, 4.2], dep: 0.05, tint: "clear", fr: "silver", mu: 1, use: "lobby", lit: 1 }, top: "#9a9a96" });
  K.sign("山陽新聞社", -41.56, 56, 15.2, 13, 2.7, 270, { fg: "#3f4346", serif: 1 }); K.sign("THE SANYO SHIMBUN", -41.56, 53.7, 15.2, 11.6, 1.1, 270, { fg: "#3f4346", serif: 1 }); K.sign("山陽新聞社", -34, 5.6, z1 + E + 0.1, 1, 0.3, 0, { fg: "#333" });
  // 東の低い棟
  const lw = { c: "#c7c8c4", k: "panel", pw: 1.5, ph: 1, fh: 4.3, bay: 3, wy: [1.1, 3.1], dep: 0.25, tint: "dark", fr: "silver", mu: 1 };
  K.prism(K.rect(-12.4, -24.2, 10.2, -10), 0, 27, { side: lw, par: 0.8 }); K.prism(K.rect(5.2, -6.6, 23.7, 18.7), 0, 13, { side: { ...lw, wy: [0.6, 3.6], tint: "clear" }, par: 0.6, top: "#a5a7a6" }); K.prism(K.rect(23.7, -9.8, 41, 18.7), 0, 30, { side: lw, par: 0.8 }); K.plant([[32, 0, 9, 8, 3], [0, -17, 10, 6, 2.6]], 28.2);
  K.box(-12, 0, 21.8, 40, 5.5, 2.4, st.c, { k: "stone" });
} });
/* 杜の街グレース 岡山ザ・タワー（37 階、134 m）: 四方をめぐるベランダ、角は青いガラスの縦の帯、下 3 階は濃い石 */
LmKit.def("gtower", { make(K){
  const x0 = -21.7, x1 = 21.7, z0 = -18.2, z1 = 18.2, B = 11.4, F = 3.16, n = 36, H = B + F * n, d = 1.9, c = "#8d7f73";
  const mid = o => ({ c, fh: F, nf: o.n, bay: 6.6, ww: 5.2, m: 0.4, wy: [0.05, 2.25], dep: 0.15, tint: "clear", fr: "dark", mu: 3, use: "home", lit: 0.55, bal: { d, h: 1.15, c: o.c, sc: "#cdc3b6", k: "glass", tint: o.t, sep: 1, pc: "#6f6660" } });
  const cor = { c: "#4c5157", fh: F, nf: n, bay: 2, m: 0.15, wy: [0.35, 2.75], dep: 0.05, tint: "blue", fr: "dark", mu: 1, use: "home", lit: 0.55, band: { y: -0.2, h: 0.42, d: 0.7, c: "#d5d1ca", far: 1 } };
  const side = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), u = [(bx - ax) / L, (bz - az) / L], P = t => [ax + u[0] * t, az + u[1] * t], q = 4.6, a = P(q), b = P(L - q); K.wall(ax, az, ...a, B, H, cor); K.wall(...a, ...b, B, B + F * 14, mid({ n: 14, c: "#e8eceb", t: "white" })); K.wall(...a, ...b, B + F * 14, H, mid({ n: n - 14, c: "#b9c2c4", t: "frost" })); K.wall(...b, bx, bz, B, H, cor);
    for(const t of [q, L - q]){ const p = P(t); K.box(p[0] - u[1] * d / 2, B, p[1] + u[0] * d / 2, Math.abs(u[0]) * 0.35 + Math.abs(u[1]) * d, H - B + 1.6, Math.abs(u[1]) * 0.35 + Math.abs(u[0]) * d, "#5a5450"); } };
  side(x0, z1, x1, z1); side(x1, z1, x1, z0); side(x1, z0, x0, z0); side(x0, z0, x0, z1);
  K.flat(K.rect(x0, z0, x1, z1), H, "#a3a19c", { k: "deck" }); for(const [x, z, w, e] of [[0, z1 + 0.9, x1 - x0 + 3.6, 1.8], [0, z0 - 0.9, x1 - x0 + 3.6, 1.8], [x1 + 0.9, 0, 1.8, z1 - z0], [x0 - 0.9, 0, 1.8, z1 - z0]]) K.box(x, H - 0.25, z, w, 0.4, e, "#7d7771", { s: "" });
  K.box(0, H, 0, 30, 3.2, 24, "#8c8781", { k: "louver" }); K.box(-1.6, H, -12, 11, 8, 11, "#99938c", { k: "panel" }); K.box(-1.6, H + 8, -12, 13, 0.4, 13, "#d8d5cf", { s: "" });
  const ds = { c: "#5d5852", k: "stone", pw: 1.2, ph: 0.6 }; K.prism(K.rect(x0 - 0.6, z0 - 0.6, x1 + 0.6, z1 + 0.6), 0, B, { side: [[0, 4.2, { ...ds, fh: 4.2, bay: 7, ww: 5.6, wy: [0.1, 3.5], dep: 1.2, tint: "dark", fr: "black", mu: 4, use: "lobby", lit: 1 }], [4.2, B, { ...ds, fh: 3.6, bay: 7, ww: 5.6, wy: [0.9, 2.9], dep: 0.6, tint: "frost", fr: "black", mu: 6, lit: 0.8 }]], top: "#8d8a84" });
  K.box(0, 4.1, z1 + 2.4, 12, 0.4, 4, "#3e3b38", { s: "" });
} });
/* 杜の街グレース オフィススクエア（10 階）: 赤い煉瓦の柱の下 2 階、黒い 3 階、上は水平のひさしとガラスの帯 */
LmKit.def("goffice", { make(K){
  const P = [[-32.2, -28], [32.2, -28], [32.2, 27.2], [3.2, 27.2], [3.2, 4.8], [-32.2, 4.8]], A = 9.6, C = 14, F = 4.6, n = 8, H = C + F * n - 1.6, br = { c: "#8c5a4c", k: "brick" };
  const gl = { c: "#6f7a82", fh: F, nf: n, bay: 1.55, wy: [0.35, 4.3], dep: 0.1, tint: "blue", fr: "dark", mu: 0, tr: 0.18, lit: 0.8 };
  K.prism(P, 0, H, { side: [[0, A, { ...br, fh: A, nf: 1, bay: 6.4, m: 0.4, ww: 4.8, wy: [0, 7.6], dep: 2.2, tint: "dark", fr: "black", mu: 3, tr: 0.45, use: "lobby", lit: 1, rc: "#6b463c" }], [A, C, { c: "#26282a", k: "louver", pitch: 0.3, fh: C - A, nf: 1, bay: 3.2, m: 0.4, ww: 2.4, wy: [0.8, 3.4], dep: 0.15, tint: "blue", fr: "dark", mu: 1, tr: 0.3, lit: 0.8 }], [C, H, gl]], top: "#c9c8c3" });
  const O = K.inset(P, 1.2), Q = K.orient(P); for(let j = 0; j <= n; j++){ const y = j < n ? C + F * j - 0.05 : H, t = j < n ? 0.16 : 0.45; for(let i = 0; i < Q.length; i++){ const m = (i + 1) % Q.length, a = O[i], b = O[m], c = Q[i], e = Q[m]; K.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + t, b[1]], [a[0], y + t, a[1]], "#aab1b6"); K.quad([a[0], y + t, a[1]], [b[0], y + t, b[1]], [e[0], y + t, e[1]], [c[0], y + t, c[1]], "#d2d2ce"); K.quad([c[0], y, c[1]], [e[0], y, e[1]], [b[0], y, b[1]], [a[0], y, a[1]], "#aeaeaa"); } }
  K.flat(K.inset(P, 0.2), H + 0.5, "#c4c3be", { k: "deck" }); K.plant([[-10, -14, 34, 16, 4], [17, -6, 16, 22, 4]], H + 0.5); K.prism(K.rect(-28, 4.8, -12.6, 27), 0, 16, { side: { c: "#b9bab6", k: "panel", pw: 2, ph: 1, fh: 4, bay: 5, ww: 3.6, wy: [1.2, 2.8], tint: "dark" }, par: 0.8 });
  // 柱の足もとの石
  for(let i = 0; i <= 8; i++) K.box(32.45, 0, -27.2 + 6.8 * i, 0.5, 1.3, 1.6, "#cfcac2", { k: "stone" }); K.sign("杜の街グレース", 32.35, 8.6, 12, 9, 1.1, 90, { fg: "#e9e2d4", serif: 1 }); K.sign("OFFICE SQUARE", 20, 8.6, 27.3, 9, 1, 0, { fg: "#e9e2d4", serif: 1 }); K.sign("OHK", 32.3, H - 1.2, -18, 5, 1.5, 90, { fg: "#f2f2f0" });
} });
/* 杜の街プラザ（5 階）: 白い箱が段々に下がり、段の上に木。東の端はガラスの吹き抜けの入口、通り側の下は煉瓦 */
LmKit.def("gplaza", { make(K){
  const w = { c: "#e9e9e6", k: "panel", pw: 3, ph: 1.2 }, br = { c: "#895a4d", k: "brick" }, rw = { ...w, fh: 5, bay: 7.5, ww: 6.4, m: 0.8, wy: [1.4, 3.2], dep: 0.3, tint: "dark", fr: "black", mu: 3, lit: 0.6 };
  const bs = { ...br, fh: 5, nf: 2, bay: 7, m: 1, ww: 5.4, wy: [0.2, 4.0], dep: 0.4, tint: "clear", fr: "black", mu: 3, tr: 0.3, use: "shop", lit: 1 };
  K.prism(K.rect(-46, -13.4, 22, 13), 0, 10, { side: bs, top: "#bdbbb4" }); K.prism(K.rect(-46, -13.4, 22, 13), 10, 20, { side: rw, top: "#bdbbb4", par: 1, nob: 1 }); K.prism(K.rect(-46, -13.4, 8, 10), 20, 25, { side: { ...rw, nf: 1 }, top: "#c4c2bb", par: 0.9, nob: 1 }); K.prism(K.rect(-46, -12, -23, 9), 25, 29, { side: w, top: "#c4c2bb", nob: 1 });
  K.prism(K.rect(22, -13.4, 38, 13), 0, 10, { side: bs, top: "#bdbbb4" }); K.prism(K.rect(22, -10, 32, 11), 10, 15, { side: { ...rw, nf: 1 }, top: "#bdbbb4", par: 1, nob: 1 });
  K.prism(K.rect(-53.8, -10, -46, 12), 0, 14, { side: { ...w, fh: 4.6, bay: 5, ww: 3, wy: [1, 3], tint: "dark" }, par: 0.6 });
  // 東の入口の吹き抜け: 大きなひさし
  K.prism(K.rect(38, -6, 50, 8), 0, 8.6, { side: { c: "#2a2c2e", fh: 4.3, bay: 1.9, wy: [0.05, 4.1], dep: 0.05, tint: "clear", fr: "black", mu: 0, use: "lobby", lit: 1 }, top: "#8a8986" }); K.box(44.6, 8.6, 1, 17, 1.1, 18.4, "#26282a", { s: "" }); K.box(44.6, 9.7, 1, 14.6, 0.8, 16, "#a9abad", { s: "" }); K.sign("MORINOMACHI PLAZA", 53.16, 9.15, 1, 11, 0.95, 90, { fg: "#ffffff", serif: 1 }); K.box(50.1, 0, 1, 0.3, 3.2, 5.2, "#1d1f21", { k: "metal" }); K.quad([50.27, 0.05, 3.4], [50.27, 0.05, -1.4], [50.27, 2.9, -1.4], [50.27, 2.9, 3.4], [1, 1, 1], { k: "glass", uv: [0, 0, 1, 1], g: [48, 3, 3, 255], w: [0, 1, 0, 1] });
  K.box(35, 0, 10.5, 4, 17, 4, "#9fb3bd", { k: "glass" }); K.quad([33, 0, 12.52], [37, 0, 12.52], [37, 17, 12.52], [33, 17, 12.52], [1, 1, 1], { k: "glass", uv: [0, 0, 2, 5], g: [1, 1, 3, 255], w: [0, 1, 0, 1] }); K.box(35, 17, 10.5, 4.6, 0.4, 4.6, "#26282a");
  // 段の上の植え込み
  for(const [a, b, z, y] of [[-20, 6, 12, 20], [9, 21, 0, 20], [23, 31, -11.6, 10], [33, 37, -8, 10], [-21, 6, -8, 25]]) { K.box((a + b) / 2, y, z, b - a, 0.7, 1.6, "#8a8b86"); const m = Math.round((b - a) / 3.2); for(let i = 0; i <= m; i++) K.tree(a + (b - a) * i / m, z, 2.6 + (i % 3) * 0.7, 1.1, { y: y + 0.6, c: [0.30, 0.42, 0.22] }); }
  for(const z of [-13.45, 13.05]) K.box(-4, 9.7, z, 84, 0.5, 0.4, "#2a2c2e"); K.sign("ワンセトフードホール", 10, 9, -13.5, 9, 0.9, 180, { fg: "#f2f0ea" });
  K.plant([[-34, -2, 16, 12, 2.4]], 29);
} });
/* 杜の街グレースの駐車場棟と、煉瓦の別棟（スーパー） */
LmKit.def("gpark", { make(K){
  const p = { c: "#c9cbca", k: "panel", pw: 3, ph: 1.4, fh: 3.95, nf: 6, bay: 9.8, ww: 9.4, m: 1, wy: [1.35, 3.6], dep: 0.9, tint: "black", fr: "black", use: "none", lit: 0 };
  K.prism(K.rect(-29.8, -18.2, 29.8, 18.2), 0, 23.7, { side: p, top: "#a7a8a6", par: 1.1 }); K.box(27.5, 0, -15.6, 5.5, 27, 5.6, "#c2c4c3", { k: "panel" }); K.sign("P", 30.3, 23, -15.6, 3, 3, 90, { fg: "#fff", bg: "#2b62a8", big: 1 });
  K.sign("杜の街グレース 駐車場", 0, 22.2, -18.35, 16, 1.4, 180, { fg: "#444" });
  const br = { c: "#895a4d", k: "brick" }; K.prism(K.rect(30.6, 22.8, 80.2, 40), 0, 14, { side: [[0, 5, { ...br, fh: 5, nf: 1, bay: 6, ww: 5, wy: [0.2, 3.8], dep: 0.5, tint: "clear", fr: "black", mu: 3, tr: 0.3, use: "shop", lit: 1 }], [5, 14, { ...br, fh: 4.5, bay: 6, ww: 4, wy: [1, 3.4], dep: 0.3, tint: "clear", fr: "black", mu: 3 }]], par: 0.9, pc: "#2a2c2e", top: "#a7a8a6" }); K.sign("森のマルシェ グレース", 55, 5.2, 22.7, 12, 1.1, 180, { fg: "#f2f0ea" }); K.box(55, 4.2, 21.6, 46, 0.3, 2.6, "#2a2c2e");
} });
/* 天満屋 岡山本店（表町）: 白い格子の窓の本館、西の上に細長い白い箱と TENMAYA の文字。東（表町商店街の側）と南は (推定) */
LmKit.def("tenmaya", { make(K){
  const c = "#e9e7e1", H = 30.4, w = { c, k: "conc" }, gr = { c, fh: 3.7, nf: 7, bay: 1.36, m: 0.5, ww: 1.08, wy: [0.95, 3.05], dep: 0.38, tint: "dark", fr: "silver", mu: 0, lit: 0.7 };
  const sh = { c: "#d8d4ca", k: "stone", fh: 4.5, nf: 1, bay: 5.4, m: 0.8, ww: 4.7, wy: [0.15, 3.6], dep: 0.7, tint: "clear", fr: "silver", mu: 3, tr: 0.25, use: "shop", lit: 1 }, side = [[0, 4.5, sh], [4.5, H, gr]];
  const bl = [[0, 4.5, sh], [4.5, H, { ...w, k: "panel", pw: 2, ph: 1.85 }]];
  K.prism([[-6.4, -51.5], [41, -51.5], [41, 21], [-4.6, 21], [-4.6, 3], [-6.4, 3]], 0, H, { side: i => i === 1 || i === 2 ? bl : side, par: 0.9, top: "#a9a59a" });
  K.prism(K.rect(-4.6, 21, 39.2, 51.7), 0, 27.4, { side: i => i === 3 ? side.map((s, j) => j ? [4.5, 27.4, { ...gr, nf: 6 }] : s) : bl.map((s, j) => j ? [4.5, 27.4, s[2]] : s), par: 0.9, top: "#a9a59a" });
  // 上の細長い箱（上の縁に細い窓の列）
  const sl = { c, k: "conc", fh: 2.6, nf: 1, bay: 1.36, m: 0.5, ww: 1.05, wy: [0.35, 2.3], dep: 0.3, tint: "dark", fr: "silver", mu: 0, lit: 0.3 }, X0 = -6.2, X1 = 5, Z0 = -50.3, Z1 = -1.2;
  K.prism(K.rect(X0, Z0, X1, Z1), H, 43.4, { side: [[H, 40.2, w], [40.2, 42.8, sl], [42.8, 43.4, w]], top: "#c5c2b8", nob: 1 }); K.box(-1, 43.4, -14, 4, 2.6, 4, c);
  K.box(X0 - 0.2, 39.9, -28, 0.3, 3.3, 24.5, c); K.sign("TENMAYA", X0 - 0.42, 41.7, -28, 23.6, 3.3, 270, { fg: "#565c60", big: 1, pad: 0.02 }); K.sign("天満屋", -0.6, 38, Z0 - 0.06, 6.4, 2.2, 180, { fg: "#8a2331", serif: 1 });
  // 店の入口のひさし、赤い垂れ幕
  for(const [x, z, w2, d] of [[17, -52.7, 47, 2.4], [-7.4, -24, 2, 54], [42, -15, 2, 72]]) K.box(x, 4.3, z, w2, 0.4, d, "#cfd0cc", { k: "metal", s: "" }); K.box(-3.6, 15, -51.9, 1.6, 12, 0.35, "#b3202c"); K.box(-6.75, 15, -47, 0.35, 12, 1.6, "#b3202c");
  K.box(17, 4.7, -53.75, 9, 1.9, 0.2, "#efece4", { s: "" }); K.sign("天満屋", 17, 5.65, -53.88, 7.6, 1.7, 180, { fg: "#8a2331", serif: 1 }); K.sign("TENMAYA", -6.55, 5.7, -20, 7, 1.2, 270, { fg: "#8a2331", serif: 1 }); K.box(42.95, 4.7, -20, 0.2, 1.9, 9, "#efece4", { s: "" }); K.sign("天満屋", 43.08, 5.65, -20, 7.6, 1.7, 90, { fg: "#8a2331", serif: 1 });
  K.plant([[25, -10, 16, 20, 4], [20, 36, 18, 14, 3.4], [33, -38, 8, 10, 3]], H); K.box(16.5, H, -30, 9, 0.5, 20, "#5f7f4b", { k: "grass" });
} });
/* 天満屋バスステーション: 1 階は石の柱が並ぶ吹き放ち、2 階は水平の窓と生成りの金属板。大きく張り出したひさしの下がバス乗り場 */
LmKit.def("tbus", { make(K){
  const m = "#d3d2c6", P = [[-11, -50.8], [9.2, -50.9], [11.4, 49.9], [-8.8, 50.5]], pn = { c: m, k: "panel", pw: 2.8, ph: 1.6 };
  const top = [[4.6, 5.9, pn], [5.9, 8.5, { c: m, fh: 2.6, nf: 1, bay: 1.4, m: 0.4, wy: [0.02, 2.58], dep: 0.12, tint: "clear", fr: "dark", mu: 0, use: "shop", lit: 1 }], [8.5, 10.2, pn]];
  K.prism(P, 4.6, 10.2, { side: top, top: "#b9b9b1", under: "#6b665f", par: 0.3 });
  const Q = [[-5.2, -44], [3.6, -44], [5.4, 45], [-3.4, 45]]; K.prism(Q, 0, 4.6, { side: { c: "#4c5a52", fh: 4.6, nf: 1, bay: 3.4, wy: [0.1, 3.7], dep: 0.1, tint: "clear", fr: "silver", mu: 2, use: "shop", lit: 1 }, top: null });
  for(let i = 0; i <= 13; i++){ const t = i / 13, z = -47 + 93.5 * t, s = 2.1 * t; for(const x of [-7.4 + s, 5.8 + s]){ K.box(x, 0, z, 0.95, 4.6, 0.95, "#c0b3a2", { k: "stone", s: "du" }); } }
  K.box(-1, 10.2, 8, 9, 4.6, 9, "#dad8cf", { k: "conc" }); if(K.near) for(let i = 0; i < 4; i++) K.box(-3.9 + i * 1.9, 11.4, 3.46, 0.7, 2.4, 0.12, "#4e5050"); K.plant([[-1, -30, 6, 10, 1.6], [0, 30, 6, 12, 1.6]], 10.2);
  K.box(-0.9, 5.9, -50.95, 20.4, 2.6, 0.2, "#3f8a86"); K.sign("TENMAYA BUS STATION", -10.6, 11, -38, 18, 1.1, 270, { fg: "#8d3a4a" }); K.sign("天満屋バスステーション", 10.4, 9.35, 0, 15, 1, 90, { fg: "#5a5550" });
} });
/* 旧 NTT クレド岡山ビル（いまの GEEKS OKAYAMA。1999 年、21 階）: 上 4 段が大きな四角い窓、真ん中にガラスの縦の帯、屋上に円盤 2 つ。南西の角は銀色の曲面とガラスの塔。東と北の低層は (推定) */
LmKit.def("cred", { make(K){
  const c = "#cfcac0", w = { c, k: "panel", pw: 3.3, ph: 3.55 }, x0 = -33.2, x1 = 10.5, z0 = -25, z1 = 9.2, B = 29, M = 78, H = 94.5;
  const lo = (n, m) => ({ ...w, fh: 3.77, nf: 13, n, m, ww: 1.45, wy: [1.35, 2.75], dep: 0.3, tint: "dark", fr: "dark", lit: 0.6 }), up = (n, m) => ({ ...w, fh: 4.0, nf: 4, n, m, ww: 3.5, wy: [0.35, 3.75], dep: 0.35, tint: "dark", fr: "dark", mu: 2, tr: 0.5, lit: 0.7 });
  const mid = { c: "#5a6872", fh: 3.77, bay: 1.7, wy: [0.1, 3.7], dep: 0.05, tint: "green", fr: "dark", mu: 0, tr: 0.4, lit: 0.8 };
  const face = (ax, az, bx, bz, split) => { const L = Math.hypot(bx - ax, bz - az), P = t => [ax + (bx - ax) * t / L, az + (bz - az) * t / L], seg = (a, b, n1, n2) => { K.wall(...P(a), ...P(b), B, M, lo(n1, 1.2)); K.wall(...P(a), ...P(b), M, M + 16, up(n2, 1)); K.wall(...P(a), ...P(b), M + 16, H, w); }; if(split){ const g = 5.2, a = (L - g) / 2; seg(0, a, 8, 4); seg(a + g, L, 8, 4); K.wall(...P(a), ...P(a + g), B, H - 1, mid); K.wall(...P(a), ...P(a + g), H - 1, H, w); } else seg(0, L, 13, 7); };
  face(x0, z1, x1, z1, 1); face(x1, z1, x1, z0, 0); face(x1, z0, x0, z0, 1); face(x0, z0, x0, z1, 0);
  K.flat(K.rect(x0, z0, x1, z1), H - 0.8, "#98958c", { k: "deck" }); for(const [x, z, a, b] of [[(x0 + x1) / 2, z1 - 0.3, x1 - x0, 0.6], [(x0 + x1) / 2, z0 + 0.3, x1 - x0, 0.6], [x0 + 0.3, (z0 + z1) / 2, 0.6, z1 - z0], [x1 - 0.3, (z0 + z1) / 2, 0.6, z1 - z0]]) K.box(x, H - 0.8, z, a, 0.9, b, c);
  K.plant([[-11, -8, 30, 20, 3.4], [-26, -16, 8, 12, 2.4]], H - 0.8); for(const [x, y] of [[-16.6, 103.2], [-0.4, 100.6]]){ K.lathe(x, -12.6, [[3.4, H], [3.2, y - 3.4], [6.6, y - 1.4], [7.6, y - 0.9], [7.6, y]], "#b9bbbb"); K.lathe(x, -12.6, [[7.3, y], [0.01, y - 0.1]].reverse().map(q => [q[0], q[1]]), "#82857f"); K.flat(K.arc(x, -12.6, 7.5, 0, 360, 24).slice(0, -1), y - 0.1, "#85877f", { k: "deck" }); }
  // 低層（6 階）
  const bs = { c: "#bdb6aa", k: "panel", pw: 4, ph: 2.4 }, P = [[-28.6, 23.4], [18.8, 25.2], [23.1, 19.2], [23.1, -25], [-33.6, -25], [-33.6, 10]];
  K.prism(P, 0, B - 1, { no: [5], side: i => [[0, 4.6, { c: "#8e8a83", k: "stone", fh: 4.6, bay: 5.4, m: 0.8, ww: 4.6, wy: [0.15, 3.6], dep: 0.7, tint: "clear", fr: "silver", mu: 3, use: "shop", lit: 1 }], [4.6, 22, i === 4 ? { c: "#6e6b66", k: "louver", pitch: 0.4 } : bs], [22, 26, i === 4 ? { c: "#6e6b66", k: "louver", pitch: 0.4 } : { ...bs, fh: 4, nf: 1, bay: 5, m: 1, ww: 1.7, wy: [1.1, 2.9], dep: 0.3, tint: "dark", fr: "silver" }], [26, B - 1, bs]], par: 1, top: "#a39e94" });
  K.box(-6, B - 1, 17.2, 30, 2.6, 11, "#b8b0a4", { k: "deck" });
  // 角の銀の曲面とガラスの塔
  K.lathe(-28.2, 15.6, [[5.6, 4.4], [5.6, 29.6]], "#c8ccce", { a0: 40, a1: 215, k: "panel", w: [0.13, 0.1, 0, 0], n: 20 }); K.lathe(-28.2, 15.6, [[5.2, 0], [5.2, 4.4]], "#7f8c93", { a0: 40, a1: 215, n: 14 });
  K.prism(K.rect(-34.4, 3.4, -29, 11.4), 0, 33, { side: { c: "#4e5a62", fh: 3.6, bay: 1.35, wy: [0.08, 3.5], dep: 0.04, tint: "green", fr: "dark", mu: 0, tr: 0.5, use: "lobby", lit: 1 }, top: "#8d8f8d" });
  K.box(-30.6, 29.6, 18.6, 7.4, 3.6, 0.5, "#e9ecec", { a: -45 }); K.sign("GEEKS\nOKAYAMA", -30.85, 31.4, 18.9, 6.4, 2.9, -45, { fg: "#fff", bg: "#3e9c9a" });
} });
/* 岡山大学病院 入院棟（12 階、2008 年）: 薄い赤茶の横長の棟が左右に伸び、真ん中に白い 2 本の壁と水色の縁のヘリポート。北の面は写真が遠く (推定) */
LmKit.def("hosA", { make(K){
  const c = "#c3aa9b", lw = "#93705f", F = 3.95, G = 7.6, H = 47, w = { c, k: "tile" };
  const wn = o => ({ ...w, fh: F, nf: 9, bay: 4.9, m: 0.5, ww: 3.7, wy: [1.0, 2.6], dep: 0.3, tint: "white", fr: "white", mu: 3, use: "home", lit: 0.6, ...o }), bs = { c: lw, k: "tile", fh: 3.8, nf: 2, bay: 4.9, m: 0.5, ww: 3.4, wy: [0.9, 2.7], dep: 0.35, tint: "frost", fr: "white", mu: 2, lit: 0.7 };
  const top = { ...w, fh: H - G - F * 9, nf: 1, bay: 4.9, m: 0.5, ww: 3.6, wy: [0.8, 2.4], dep: 0.4, tint: "dark", mu: 3 }, S = [[0, G, bs], [G, G + F * 9, wn({})], [G + F * 9, H, top]], E = { c: "#dcdcda", k: "panel", pw: 2, ph: 3.95 };
  for(const s of [-1, 1]){ const a = s < 0 ? -62 : 13, b = s < 0 ? -13 : 62; K.prism(K.rect(a, -15, b, 15.2), 0, H, { side: i => i === 0 || i === 2 ? S : (i === 1) === (s > 0) ? [[0, G, { c: lw, k: "tile" }], [G, H, E]] : null, par: 1.1, top: "#a19a8c" });
    K.box(s * 62.2, 0, 0, 1, H + 1, 14, "#e3e4e3"); for(const z of [15.25, -15.05]) K.box(s * 37.5, G - 0.3, z, 49, 0.5, 0.5, "#d8c8bb"); 
    // 真ん中寄りのベランダ 2 列、屋上の枠と機械室
    for(let j = 1; j < 10; j++) for(const z of [15.9, -15.7]) K.box(s * 18, G + F * (j - 1), z, 9.6, 1.1, 1.3, "#b1988a"); K.prism(K.rect(s < 0 ? -56 : 20, -10, s < 0 ? -20 : 56, 3), H, 51.6, { side: { c: "#d3c3b7", k: "panel", pw: 4, ph: 2.3 }, top: "#6f6e6b" });
    if(K.near) for(let i = 0; i < 9; i++) K.box(s * (18 + i * 4.9), H + 1.1, 14.4, 0.5, 0.25, 2.2, "#c9bcb0"); }
  // 真ん中: 濃いガラスと白い 2 枚の壁
  const gl = { c: "#4c4a48", fh: F, bay: 1.5, wy: [0.2, 3.7], dep: 0.1, tint: "dark", fr: "dark", mu: 0, tr: 0.35, lit: 0.8, use: "lobby" }; K.prism([[-13, 17], [13, 17], [13, -16], [-13, -16]], 0, 51, { side: i => i === 0 || i === 2 ? gl : { c: "#4c4a48", k: "louver", pitch: 0.4 }, top: "#8a8781" });
  for(const s of [-1, 1]) for(const [z, d] of [[17.6, 5.4], [-16.4, 4]]) K.box(s * 8.6, 0, z, 2.7, 52.4, d, "#e6e4df", { k: "panel" }); K.box(0, 0, 21, 14, 4.4, 5.5, "#c9b8ab"); K.box(0, 4.4, 21, 15, 0.4, 7, "#e6e4df");
  K.box(0, 51, 0, 20, 4.4, 20, "#77736d", { k: "louver" }); K.box(0, 55.4, 0, 28, 1.4, 28, "#7cc4dc", { s: "", top: "#7f7d78", tk: "deck" }); for(const [x, z, a, b] of [[0, -8, 16, 0.5], [0, 8, 16, 0.5], [-8, 0, 0.5, 16], [8, 0, 0.5, 16], [-2, 0, 0.6, 5], [2, 0, 0.6, 5], [0, 0, 4, 0.6]]) K.box(x, 56.8, z, a, 0.03, b, "#e8e6e0", { s: "dlrfb" });
  K.sign("岡山大学病院", -38, H + 2.6, 3.06, 17, 2.3, 0, { fg: "#4a3c35" }); K.sign("岡山大学病院", 38, H + 2.6, -10.06, 17, 2.3, 180, { fg: "#4a3c35" });
} });
/* 岡山大学 歯学部棟: 黄土色の 5 階建てと、後ろの白い 11 階建て（四角い小窓） */
LmKit.def("hosB", { make(K){
  const t = { c: "#bba67c", k: "tile" }, W = { c: "#e4e6e9", k: "conc" }, tw = { ...t, fh: 3.9, nf: 5, bay: 7.85, m: 0.4, ww: 6.6, wy: [1.1, 2.75], dep: 0.35, tint: "dark", fr: "dark", mu: 5, lit: 0.6 };
  K.prism([[-23, -2], [32.4, -2], [32.4, -26], [-22.8, -26.4]], 0, 20.5, { side: i => i === 0 ? null : i === 2 ? tw : { ...tw, bay: 6, ww: 4.6, mu: 3 }, par: 0.7, top: "#6f6d69" }); for(let i = 0; i <= 7; i++) K.box(-22.8 + 7.88 * i, 0, -26.5, 1.15, 20.9, 0.7, "#c6b189", { k: "tile", s: "d" }); K.box(8, 20.5, -14, 14, 3.4, 9, "#c6b189", { k: "tile" });
  const ww = (n, m) => ({ ...W, fh: 3.4, nf: 11, n, m, ww: 1.25, wy: [1.1, 2.6], dep: 0.25, tint: "dark", fr: "silver", mu: 1, lit: 0.6 });
  K.prism([[-26.5, -2], [33.9, -2], [33.8, 17.2], [25.6, 25.8], [-17.5, 25.2], [-26.5, 16.2]], 0, 37.4, { side: i => i === 5 || i === 1 ? ww(6, 1.4) : ww(i === 0 ? 14 : 22, 1.2), par: 1.4, top: "#6f6d69" });
  K.prism(K.rect(-34.4, 14.4, -26, 23.4), 0, 41, { side: { ...W, fh: 3.4, nf: 12, n: 2, m: 0.8, ww: 2, wy: [1, 2.5], dep: 0.25, tint: "dark", mu: 2 }, par: 0.5, top: "#8a8883" }); K.prism(K.rect(-14, 4, 24, 16), 38, 43, { side: { ...W, fh: 5, nf: 1, bay: 5, ww: 3.4, wy: [1, 3.2], dep: 0.5, tint: "black", use: "none" }, par: 0.5, top: "#777570" });
  K.sign("歯学部", -13, 13.1, -26.95, 6.5, 1.9, 180, { fg: "#f0ede4", serif: 1 }); K.sign("Dental School", -4.9, 13, -26.95, 6, 0.9, 180, { fg: "#f0ede4" });
  // 車寄せの丸い島の屋根
  K.box(15, 3.8, -38, 7, 0.3, 24, "#8fc3c4", { s: "" }); for(const x of [12, 18]) for(const z of [-29, -38, -47]) K.cyl(x, 0, z, 0.14, 3.8, "#8f9698");
} });
/* 岡山大学病院 外来棟（正面玄関）: 橙がかった茶のタイル、水平の連窓 3 段、1 階は奥まった玄関。門柱 2 本 */
LmKit.def("hosC", { make(K){
  const t = { c: "#ab8f7c", k: "tile" }, P = [[-40.2, -34.4], [33.9, -33.4], [32.6, 1], [32, 36.8], [13.2, 36.5], [13.5, 18.6], [-16.6, 18.1], [-16.3, 0.2], [-42.4, -2]], rb = { ...t, fh: 4.7, nf: 3, bay: 2.2, m: [1.2, 1.2], wy: [1.0, 2.7], dep: 0.3, tint: "frost", fr: "silver", mu: 1, lit: 0.8 };
  K.prism(P, 0, 19, { side: i => [[0, 4.9, { c: "#94694f", k: "tile", fh: 4.9, bay: 7.4, m: 1, ww: 6.2, wy: [0.1, 3.6], dep: i ? 0.6 : 2, tint: "dark", fr: "dark", mu: 4, use: "lobby", lit: 1 }], [4.9, 19, rb]], par: 1.1, top: "#8a857d" });
  K.plant([[-22, -18, 10, 8, 3], [0, -18, 12, 9, 3.4], [20, -18, 10, 8, 3], [6, 6, 30, 8, 2.4]], 19); K.box(12, 19, -26, 13, 4, 7, "#c79a77", { k: "tile" }); K.box(-20, 19, -26, 9, 3.2, 6, "#c79a77", { k: "tile" });
  K.sign("岡山大学病院", 23, 18.2, -33.75, 15, 2.1, 180, { fg: "#f3f0e8", serif: 1 }); K.sign("Okayama University Hospital", 11, 18.3, -33.9, 6, 1.6, 180, { fg: "#f3f0e8" });
  // 玄関のガラスの屋根
  K.box(-8, 5.2, -40, 26, 0.35, 11, "#aebfc4", { s: "" }); K.prism(K.rect(-12, -42, -4, -34), 0, 7.4, { side: { c: "#7a868b", fh: 7.4, bay: 2, wy: [0.1, 7], dep: 0.03, tint: "clear", fr: "silver", mu: 0, tr: 0.45, use: "lobby", lit: 1 }, top: "#9fb0b5" }); for(const x of [-20, 4]) for(const z of [-44.5, -37]) K.cyl(x, 0, z, 0.18, 5.2, "#8f9698");
} });
/* 岡大病院の立体駐車場（1 階に店）: 銀色の横桟が大きく曲がる外側 */
LmKit.def("hosP", { make(K){
  const X = 22, Z = 29; K.prism(K.rect(-X, -Z, X, Z), 0, 4, { side: { c: "#b98f63", k: "tile", fh: 4, bay: 6, ww: 5, wy: [0.1, 3.1], dep: 0.4, tint: "clear", fr: "dark", mu: 3, use: "shop", lit: 1 }, top: "#8d8c88" }); K.prism(K.rect(-X + 0.6, -Z + 0.6, X - 0.6, Z - 0.6), 4, 13.4, { side: { c: "#6c6e70", fh: 3.1, bay: 8, wy: [0.9, 2.9], dep: 0.4, tint: "black", fr: "black", use: "none", lit: 0 }, top: "#b9b9b5", nob: 1 });
  const lv = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = K.near ? 16 : 6, P = (t, o) => [ax + (bx - ax) * t + (bz - az) / L * -o, az + (bz - az) * t + (bx - ax) / L * o]; for(let j = 0; j < 4; j++) for(let i = 0; i < n; i++){ const a = i / n, b = (i + 1) / n, f = t => 0.5 + 1.3 * Math.sin(Math.PI * t), y = t => 4.3 + j * 2.55 + 0.9 * t, p = P(a, f(a)), q = P(b, f(b)); K.quad([p[0], y(a), p[1]], [q[0], y(b), q[1]], [q[0], y(b) + 1.75, q[1]], [p[0], y(a) + 1.75, p[1]], "#bfc4c8", { k: "louver", w: [0.1, 0.4, 0, 0] }); K.quad([q[0], y(b), q[1]], [p[0], y(a), p[1]], [p[0], y(a) + 1.75, p[1]], [q[0], y(b) + 1.75, q[1]], "#8c9094"); } };
  lv(X, Z, X, -Z); lv(X, -Z, -X, -Z); lv(-X, -Z, -X, Z); K.sign("LAWSON", X + 0.1, 3.5, -8, 5, 0.6, 90, { fg: "#fff", bg: "#2f6fb5" }); K.sign("P", X + 0.6, 8, -Z + 3, 2.4, 2.4, 90, { fg: "#fff", bg: "#2b62a8", big: 1 });
} });
/* 岡大病院 中央診療棟・総合診療棟（薄い赤茶、奥の 2 棟とつなぎ） */
LmKit.def("hosD", { make(K){
  const w = (c, h, n) => ({ c, k: "tile", fh: h / n, nf: n, bay: 5.2, m: 0.8, ww: 4, wy: [1.1, 2.7], dep: 0.3, tint: "frost", fr: "white", mu: 3, lit: 0.6 });
  K.prism([[0.4, 21], [52.5, 22], [54, -20], [51, -25], [9.6, -25.6], [1.3, -20]], 0, 26, { side: w("#c3aa9b", 26, 6), par: 1, top: "#c9b89a" }); K.prism(K.rect(-55.3, -21, -8.4, 20.4), 0, 29.6, { side: w("#c3aa9b", 29.6, 7), par: 1, top: "#dcd6cd" }); K.prism(K.rect(-8.4, -14, 0.6, 18), 0, 18, { side: { ...w("#cfc6bd", 18, 4), wy: [0.5, 3.6], tint: "blue" }, par: 0.6, top: "#c5c3be" });
  K.plant([[24, -8, 26, 10, 3.2], [-28, 0, 26, 24, 2.8], [36, 10, 12, 8, 2.4]], 26); K.plant([[-28, 0, 26, 24, 2.8]], 29.6);
} });
/* 岡大病院 旧病棟（白いベランダの横長の棟）と研究棟 */
LmKit.def("hosE", { make(K){
  const o = { c: "#d9d7d0", k: "conc", fh: 3.35, nf: 6, bay: 5.4, m: 0.4, ww: 4.8, wy: [0.9, 2.6], dep: 0.4, tint: "dark", fr: "silver", mu: 3, lit: 0.5, bal: { d: 1.2, h: 1, c: "#cdcbc4", from: 1 } }, p = { ...o, bal: null };
  K.prism(K.rect(-45, -22, 53, 13.6), 0, 20.2, { side: i => i % 2 ? p : o, par: 0.8, top: "#b7b4ab" }); K.prism(K.rect(25, 13.6, 52.6, 20.6), 0, 14, { side: { ...p, nf: 4, bal: null }, par: 0.6, top: "#c3a95f" }); K.prism(K.rect(-53, 10.6, -8, 26.6), 0, 7, { side: { ...p, nf: 2 }, par: 0.5, top: "#8b8983" }); K.plant([[-10, -6, 40, 6, 3], [32, -4, 14, 10, 2.6]], 20.2);
} });
LmKit.def("hosF", { make(K){
  const w = (c, h, n, b) => ({ c, k: "tile", fh: h / n, nf: n, bay: b || 4.6, m: 0.8, ww: 3.2, wy: [1.0, 2.7], dep: 0.35, tint: "dark", fr: "silver", mu: 2, lit: 0.6 });
  K.prism(K.rect(-2, -20, 35, 13.4), 0, 36, { side: { ...w("#d0c8bd", 36, 9), bal: { d: 1.1, h: 1.1, c: "#c4bbae", from: 1 } }, par: 1, top: "#c9c7c1" }); K.prism(K.rect(-1.4, -53, 35.2, -28.8), 0, 30.8, { side: w("#a48367", 30.8, 8), par: 1, top: "#8a857d" }); K.prism(K.rect(-42.8, -4, -20.2, 23), 0, 33, { side: w("#b29b84", 33, 9), par: 1, top: "#c0bdb6" }); K.prism(K.rect(-3.8, 18, 35, 45), 0, 12.6, { side: w("#c9c4bb", 12.6, 3, 6), par: 0.7, top: "#b2b5b0" });
  K.plant([[16, -4, 20, 16, 4], [16, -41, 14, 10, 3]], 33); K.plant([[-31, 9, 14, 16, 3.4]], 33);
} });
/* 岡大病院の正門: 丸い石を載せた門柱 2 本 */
LmKit.def("hosG", { make(K){
  for(const s of [-1, 1]){ const x = s * 12.3; K.box(x, 0, 0, 1.9, 2.5, 1.5, "#aaa69c", { k: "stone" }); K.box(x, 2.5, 0, 2.1, 0.2, 1.7, "#b5b1a7"); K.lathe(x, 0, [[0.2, 2.7], [0.55, 2.9], [0.72, 3.3], [0.6, 3.75], [0.3, 3.98], [0.01, 4.02]], "#c8b8a2", { n: 12 }); K.box(x, 0.7, -0.77, 0.6, 1.5, 0.05, "#2c2b28"); K.sign(s < 0 ? "岡山大学病院" : "岡山大学歯学部", x, 1.45, -0.81, 0.45, 1.35, 180, { fg: "#d8d2c0", serif: 1, v: 1 }); K.box(s * 17, 0, 0.2, 7, 1.3, 0.35, "#b79f7f", { k: "brick" }); }
} });
/* 岡山大学 附属図書館（津島）: 白い柱型の並ぶ茶の 3 階建て、正面の時計台、西に薄茶の 6 階建て。北側の面は (推定) */
LmKit.def("okalib", { make(K){
  const b = { c: "#847163", k: "brick" }, cl = "#dfdcd4", S = { ...b, fh: 4, nf: 3, bay: 5.6, m: 0.3, ww: 4.5, wy: [1.0, 3.1], dep: 0.25, tint: "green", fr: "white", mu: 3, tr: 0.35, lit: 0.7, fin: { w: 0.55, d: 0.5, c: cl, far: 1 } };
  K.prism([[-44.3, 23.4], [40.4, 24.4], [40.8, -4.7], [14.5, -5], [14.5, -28.2], [-9.3, -28.4], [-9.7, 7]].concat([[-44.2, 6.6]]), 0, 12.2, { side: S, par: 0.5, pc: cl, top: "#c9c7c0" });
  // 時計台
  { const x = 1.5, z = 28.2, w = 6.6, H = 25.6; K.box(x, 0, z, w, 3.6, w, "#e4e2db", { k: "stone" }); K.box(x, 3.2, z + 3.4, w + 1.4, 0.5, 2.4, "#e4e2db"); K.box(x, 3.6, z, w - 0.5, H - 4.4, w - 0.5, "#7d6c60", { k: "brick" });
    for(const s of [-1, 1]) for(const t of [-1, 1]) K.box(x + s * (w / 2 - 0.35), 3.6, z + t * (w / 2 - 0.35), 0.75, H - 3.6, 0.75, "#eceae4"); for(const [d, X, Z] of [[0, x, z + w / 2 - 0.22], [90, x + w / 2 - 0.22, z], [180, x, z - w / 2 + 0.22], [270, x - w / 2 + 0.22, z]]) K.put(X, 0, Z, d, () => {
      for(const s of [-1, 1]){ K.box(s * 1.35, 3.6, 0.05, 0.4, H - 4.4, 0.35, "#eceae4"); K.wall(s * 2.2 - 0.62, 0.06, s * 2.2 + 0.62, 0.06, 3.8, H - 0.9, { c: "#eceae4", fh: 3.5, bay: 1.24, ww: 0.95, wy: [0.3, 3.2], dep: 0.04, tint: "frost", fr: "white", mu: 1, tr: 0.5 }); }
      K.box(0, 21.6, 0.12, 2.3, 2.3, 0.12, "#efeee9"); if(K.near){ for(let i = 0; i < 12; i++){ const a = i * Math.PI / 6; K.beam([Math.sin(a) * 0.72, 22.75 + Math.cos(a) * 0.72, 0.21], [Math.sin(a) * 1.0, 22.75 + Math.cos(a) * 1.0, 0.21], 0.1, 0.05, "#26262a"); } K.beam([0, 22.75, 0.23], [0.42, 23.0, 0.23], 0.1, 0.04, "#26262a"); K.beam([0, 22.75, 0.23], [-0.62, 23.12, 0.23], 0.07, 0.04, "#26262a"); } }); K.box(x, H - 0.4, z, w + 0.1, 0.4, w + 0.1, "#e4e2db"); }
  // 西の 6 階建て
  const t = { c: "#b29e8a", k: "panel", pw: 2.75, ph: 1.9 }, R = { ...t, fh: 3.9, nf: 6, bay: 7.3, m: 1.2, ww: 5.8, wy: [1.5, 3.0], dep: 0.25, tint: "dark", fr: "silver", mu: 5, lit: 0.5 }; K.prism(K.rect(-43, -48.6, -13.4, 4.2), 0, 24.8, { side: [[0, 24, { ...R }], [24, 24.8, t]], par: 0.4, top: "#a09b92" }); K.box(-22, 24.8, -2, 13, 5.2, 8, "#4d3f38", { k: "panel" });
  K.plant([[20, 8, 16, 6, 2]], 12.2);
} });
/* 岡山大学 本部棟: 赤茶のタイルのゆるく曲がった正面、真ん中がガラス、下は白い石と玄関 */
LmKit.def("okahq", { make(K){
  const t = { c: "#9b7a66", k: "tile" }, w = { c: "#dcd8cd", k: "stone", pw: 1.6, ph: 0.8 }, H = 24.6, n = K.near ? 14 : 8, E = K.arc(-28.4, -0.4, 45.9, 20.6, -20.6, n);   // 東の曲がった面（南→北）
  const P = [...E, [-17.6, -15.4], [-17, 16.2]], q = t2 => 1; const gl = { c: "#3a4650", fh: 1.42, nf: 12, n: 2, wy: [0.04, 1.38], dep: 0.03, tint: "blue", fr: "dark", mu: 0, use: "lobby", lit: 0.8 };
  K.prism(P, 0, H, { side: i => { if(i < n){ const m = (i + 0.5) / n, c = Math.abs(m - 0.5); if(c < 0.2) return [[0, 3.8, w], [3.8, 20.8, { ...gl }], [20.8, 22.6, { c: "#2a2826" }], [22.6, H, t]]; const wd = K.near ? c > 0.2 && c < 0.285 : c > 0.2 && c < 0.32; return [[0, 3.8, { ...w, fh: 3.8, nf: 1, n: 1, m: 0.18, wy: [0.35, 3.0], dep: 0.35, tint: "dark", fr: "dark", mu: 1, use: "lobby", lit: 0.8 }], [3.8, 23.6, wd ? { ...t, fh: 3.96, nf: 5, n: 1, ww: 0.95, wy: [1.1, 3.0], dep: 0.2, tint: "dark", fr: "dark", tr: 0.5 } : t], [23.6, H, t]]; } return [[0, 3.8, { ...w, fh: 3.8, nf: 1, bay: 4.5, ww: 3, wy: [0.8, 2.9], tint: "dark" }], [3.8, 23.6, { ...t, fh: 3.96, nf: 5, bay: 4.4, m: 1, ww: 2.6, wy: [1.1, 2.9], dep: 0.25, tint: "dark", fr: "dark", mu: 1 }], [23.6, H, t]]; }, top: "#a9a59c" });
  { const O = K.arc(-28.4, -0.4, 47.1, 21, -21, n); K.slab([...O, [-18.4, -16.4], [-17.8, 17.2]], H, 1.0, "#c9cac7", { k: "metal" }); K.box(-2, H + 1, 0, 14, 2.2, 14, "#8d8a84", { k: "louver" }); for(const z of [-6, 0, 6, 12]) K.cyl(8, H + 1, z, 0.06, 5, "#9a9c9d"); }
  K.box(18.2, 0, 0, 4, 9.6, 8.4, w.c, { k: "stone" }); K.quad([20.25, 0, 3.3], [20.25, 0, -3.3], [20.25, 8, -3.3], [20.25, 8, 3.3], [1, 1, 1], { k: "glass", uv: [0, 0, 3, 3], g: [3, 1, 3, 255], w: [0, 1, 0, 1] }); K.box(24.6, 4.5, 0.2, 9.2, 0.25, 6.4, "#c9d3d6", { s: "" }); for(const z of [-2.7, 3.1]) for(const x of [22.6, 28.6]) K.cyl(x, 0, z, 0.16, 5.4, "#7ba3c6"); K.lay([[17, -4.6], [66, -4.6], [66, 4.6], [17, 4.6]], "#a39b8d", { k: "tile", e: 0.05, cell: 6 }); for(const s of [-1, 1]) K.lay([[21, s * 5.4], [64, s * 5.4], [64, s * 22], [24, s * 22]], "#6f7a45", { k: "grass", e: 0.03, cell: 6 }); K.sign("岡山大学 本部棟", 20.3, 8.8, 0, 5, 0.7, 90, { fg: "#55504a", serif: 1 });
} });
/* 岡山大学 創立五十周年記念館: 黄土の煉瓦の 2 階建て、銀の寄棟の屋根、角の大きなひさし。北と西は (推定) */
LmKit.def("oka50", { make(K){
  const b = { c: "#a5834f", k: "brick" }, H = 9.2, wd = { ...b, fh: 4.6, nf: 2, bay: 7, m: 2, ww: 5, wy: [1.6, 3.2], dep: 0.35, tint: "dark", fr: "dark", mu: 3, lit: 0.7 }, big = { ...b, fh: 4.6, nf: 2, bay: 2.1, m: [1.4, 1.6], wy: [0.4, 4.0], dep: 0.3, tint: "green", fr: "white", mu: 0, tr: 0.4, use: "lobby", lit: 1 };
  K.prism([[-21.7, 18.4], [9, 18], [9, 9.4], [13.4, 9.4], [13.4, 5.4], [22.6, 5.4], [22, -18.4], [-22.4, -17.6]], 0, H, { side: i => i === 1 || i === 2 || i === 3 || i === 4 ? { ...big, bay: 2, tint: "clear", fr: "dark" } : i === 5 ? big : wd, par: 0.5, pc: "#3c3a37", top: "#8f8b83" });
  K.gable(-14, -12, 8, 8, H + 1.6, 4.6, "x", "#8d959b", { k: "seam", hip: 8 }); K.box(-3, H, -2, 20.8, 1.8, 18.8, "#b9b6ae", { k: "conc" });
  K.slab([[9, 5.4], [9, 19.6], [22.8, 19.6], [22.8, 5.4]], 4.3, 0.45, "#4a4743", {}); K.cyl(20.4, 0, 17.4, 0.55, 4.3, "#b9b2a4", { n: 14 }); K.sign("岡山大学 創立五十周年記念館", 22.66, 6.6, -14.6, 6, 0.5, 90, { fg: "#2f2b27", serif: 1 });
} });
/* 岡山大学 パーゴラ: 白い薄い屋根が、花びらのように輪になって続く */
LmKit.def("okaperg", { make(K){
  const O = [[-12.5, -16.7], [-10.8, -17], [-8.9, -15.9], [-6.6, -11.9], [-4.6, -8.1], [-3.3, -7], [-1.6, -6.3], [0.5, -6], [1.8, -6.3], [4.8, -7.6], [8.7, -10.1], [10.9, -10.7], [12.5, -10.5], [13.7, -9.7], [14.6, -7.6], [12.9, -3.9], [10.7, -1.5], [9.9, 0.5], [10.7, 2.6], [13.9, 5.8], [15, 9], [13.9, 11.2], [12, 11.6], [10.7, 11.4], [7.4, 9.9], [4.2, 8.7], [1.8, 8.9], [0.1, 9.9], [-1.7, 12.4], [-3.7, 15.8], [-5.7, 16.9], [-7.6, 16.5], [-8.4, 14.5], [-7.7, 12], [-7.3, 10], [-8.9, 7.8], [-12.9, 6.8], [-13.9, 4.5], [-13, 2.6], [-10.9, 1.2], [-9.7, 0], [-9.6, -2], [-10.4, -4.6], [-12.6, -8.6], [-14, -12], [-13.8, -15.2]];
  const P = K.orient(O), Q = K.inset(P, -2.3), n = P.length, y = 2.75, t = 0.09, c = "#f1f1ee"; for(let i = 0; i < n; i++){ const m = (i + 1) % n, a = P[i], b = P[m], d = Q[m], e = Q[i]; K.quad([a[0], y + t, a[1]], [b[0], y + t, b[1]], [d[0], y + t, d[1]], [e[0], y + t, e[1]], c); K.quad([e[0], y, e[1]], [d[0], y, d[1]], [b[0], y, b[1]], [a[0], y, a[1]], "#dfdfdb"); K.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + t, b[1]], [a[0], y + t, a[1]], c); K.quad([d[0], y, d[1]], [e[0], y, e[1]], [e[0], y + t, e[1]], [d[0], y + t, d[1]], c); if(i % 2 === 0){ K.cyl(a[0] * 0.6 + e[0] * 0.4, 0, a[1] * 0.6 + e[1] * 0.4, 0.045, y, "#d9dad9", { n: 6 }); } }
} });
/* 岡山大学 津島の校舎（理学部・工学部・一般教育）: 茶の煉瓦に白い柱型の 4〜5 階建て。細かい所は (推定) */
{
  const S = (h, n, o) => ({ c: "#a08d7c", k: "brick", fh: h / n, nf: n, bay: 6.4, m: 0.4, ww: 5.3, wy: [1.0, 2.7], dep: 0.3, tint: "green", fr: "white", mu: 3, tr: 0.3, lit: 0.6, fin: { w: 0.6, d: 0.45, c: "#dbd8cf", far: 0 }, ...o }), T = { par: 0.7, pc: "#d5d2c9", top: "#d3d2cc" };
  LmKit.def("okasci", { make(K){ K.prism([[-94.7, -35.4], [31.1, -33.3], [31, -15.6], [-77.5, -17.3], [-78, 16.4], [4.4, 17.7], [4.1, 35.5], [-96, 33.8]], 0, 12.6, { side: S(12.6, 3), ...T }); K.prism([[37, -33], [96, -32.2], [95.6, -14.6], [38.1, -15.6]], 0, 12.6, { side: S(12.6, 3), ...T }); K.box(34, 4.2, -24, 7, 4, 3, "#c9c6bd"); K.sign("理学部", 4.35, 8.6, 26.6, 4, 1.1, 90, { fg: "#eee9dd", serif: 1 }); K.plant([[-60, -26, 14, 5, 2], [0, -25, 12, 5, 2], [-86, 0, 6, 14, 2.2]], 12.6); } });
  LmKit.def("okaeng", { make(K){ const a = "#b1a595"; K.prism(K.rect(-55, -36, 55.2, -20), 0, 12.4, { side: S(12.4, 3, { c: a }), ...T }); K.prism(K.rect(-55.4, 13.8, 54.8, 30.4), 0, 12.4, { side: S(12.4, 3, { c: a }), ...T }); K.prism(K.rect(-5, -20, 8, 13.8), 0, 12.4, { side: S(12.4, 3, { c: a, fin: null }), ...T }); K.prism(K.rect(-5.5, 30.4, 11.7, 34.7), 0, 15.6, { side: { c: "#d9d5ca", k: "stone", fh: 3.9, bay: 2.8, ww: 1.6, wy: [0.6, 3.1], dep: 0.4, tint: "dark" }, par: 0.5 }); K.box(3, 3.6, 36, 11, 0.4, 3.6, "#d9d5ca"); K.sign("工学部", 3, 14.6, 34.78, 5, 1.2, 0, { fg: "#4a4640", serif: 1 }); } });
  LmKit.def("okagen", { make(K){ K.prism([[-37, 3], [26.8, 4.1], [36, -0.5], [36.9, -50.2], [19.8, -50.3], [19.2, -12], [-36.5, -13]], 0, 18.8, { side: S(18.8, 5), ...T }); K.prism([[-37, 51.5], [38, 53], [35.6, 37.6], [-36.6, 36.4]], 0, 18.8, { side: S(18.8, 5), ...T }); K.box(30.5, 0, 21, 5, 3, 31, "#b9b5ab", { k: "conc" }); K.plant([[0, -4, 20, 5, 2], [0, 44, 20, 5, 2]], 18.8); } });
}
/* 就実大学 図書館（西川原駅の前）: 茶の塔に赤い校名、前に張り出す 3 階建てはガラスの帯と、ゆるく曲がった白い屋根。南と東は (推定) */
LmKit.def("shulib", { make(K){
  const br = { c: "#715d53", k: "tile" }, gl = { c: "#cfd4d3", k: "panel", pw: 1.6, ph: 1.1 }, x0 = -14.6, x1 = 14.6, z0 = -24.6, zm = 1, z1 = 24.6;
  const gb = { c: "#ccd2d1", fh: 3.4, nf: 1, bay: 1.7, wy: [0.35, 3.0], dep: 0.06, tint: "frost", fr: "silver", mu: 0, tr: 0.35, lit: 0.8 };
  const nf = (a, b, y0, y1) => 0; K.prism(K.rect(x0, z0, x1, zm), 0, 4.2, { side: br, top: null }); K.prism(K.rect(x0 - 0.8, z0 - 0.8, x1 + 0.8, zm), 4.2, 11.8, { side: i => i === 2 ? null : [[4.2, 4.9, gl], [4.9, 7.6, { ...gb, fh: 2.7, wy: [0.15, 2.5] }], [7.6, 8.4, gl], [8.4, 11.1, { ...gb, fh: 2.7, wy: [0.15, 2.5] }], [11.1, 11.8, gl]], top: "#c9ccca", under: "#8d8d89" });
  // 北の正面: 左右の端がガラス、真ん中は茶の壁に四角い窓
  { const z = z0 - 0.8, L = x1 - x0 + 1.6; K.put(0, 0, z, 180, () => { const g = 4.4; for(const [a, b] of [[-L / 2, -L / 2 + g], [L / 2 - g, L / 2]]) { K.wall(a, 0, b, 0, 4.2, 4.9, gl); K.wall(a, 0, b, 0, 4.9, 7.6, { ...gb, fh: 2.7, wy: [0.15, 2.5] }); K.wall(a, 0, b, 0, 7.6, 8.4, gl); K.wall(a, 0, b, 0, 8.4, 11.1, { ...gb, fh: 2.7, wy: [0.15, 2.5] }); K.wall(a, 0, b, 0, 11.1, 11.8, gl); }
    const a = -L / 2 + g, b = L / 2 - g; K.wall(a, 0, b, 0, 4.2, 4.9, gl); K.wall(a, 0, b, 0, 4.9, 7.6, { ...gb, fh: 2.7, wy: [0.15, 1.1], tint: "dark" }); K.wall(a, 0, b, 0, 7.6, 8.4, gl); K.wall(a, 0, b, 0, 8.4, 11.3, { ...br, fh: 2.9, nf: 1, n: 5, ww: 1.3, wy: [0.7, 1.9], dep: 0.15, tint: "blue", fr: "silver" }); K.wall(a, 0, b, 0, 11.3, 11.8, gl); }); }
  { const n = K.near ? 14 : 7, X = t => x0 - 1.6 + (x1 - x0 + 3.2) * t, Y = t => 12 + 1.7 * Math.sin(Math.PI * Math.min(1, t * 1.02)); for(let i = 0; i < n; i++){ const a = i / n, b = (i + 1) / n; K.quad([X(a), Y(a), zm], [X(b), Y(b), zm], [X(b), Y(b), z0 + 1], [X(a), Y(a), z0 + 1], "#e6e8e6", { k: "seam" }); K.quad([X(b), 11.8, z0 + 1], [X(a), 11.8, z0 + 1], [X(a), Y(a), z0 + 1], [X(b), Y(b), z0 + 1], "#dfe2e1", { k: "metal" }); } }
  // 塔
  const H = 26; K.prism([[-13.6, zm], [6.4, zm], [6.4, z1], [-13.6, z1]], 0, H, { side: i => i === 1 || i === 3 ? { ...br, fh: 4, nf: 6, bay: 3.2, m: 2, ww: 1.5, wy: [0.5, 3.6], dep: 0.2, tint: "blue", fr: "silver", tr: 0.4 } : i === 2 ? { ...br, fh: 4, nf: 6, bay: 5, m: 1, ww: 3.4, wy: [1, 3], dep: 0.2, tint: "dark", fr: "silver", mu: 2 } : br, par: 0.6, top: "#8f8b85" }); K.prism(K.rect(6.4, 4, 13.4, 22), 0, 21.4, { side: { ...br, fh: 3.6, nf: 6, bay: 6, ww: 1.3, wy: [0.8, 3], dep: 0.2, tint: "blue", fr: "silver" }, par: 0.5, top: "#8f8b85" });
  K.put(-1.6, 0, zm, 180, () => { K.wall(-7.6, 0.12, 7.6, 0.12, 13.4, 21.4, { c: "#ccd2d1", fh: 4, nf: 2, n: 4, m: 0.4, ww: 3, wy: [0.5, 3.6], dep: 0.1, tint: "blue", fr: "silver", tr: 0.45, lit: 0.8 }); K.box(0, 21.4, 0.1, 15.2, 4.4, 0.2, "#c4cac9", { k: "panel" }); }); K.sign("就実大学\n就実短期大学", -1.6, 23.7, zm - 0.3, 13.6, 3.7, 180, { fg: "#b0343c", big: 1 });
  K.box(2, 6.6, z0 - 0.95, 15, 2.1, 0.12, "#e9e9ec"); K.sign("就実大学", 2, 7.65, z0 - 1.03, 9, 1.7, 180, { fg: "#1f2b63" }); K.cyl(-9, H, 8, 0.12, 6, "#9a9da0"); K.cyl(-4, H, 14, 0.1, 4, "#9a9da0"); K.box(0, 0, z0 - 0.02, 4, 3.2, 0.1, "#c9ccca", { k: "metal" });
} });
/* 就実大学 S館（110 周年記念館）: 灰色の板と白い縦の管、上は白い箱が段々、前に木目のコンクリートの柱が並ぶ低いホール。南と東は (推定) */
LmKit.def("shus", { make(K){
  const g = { c: "#8b898a", k: "panel", pw: 4.4, ph: 3.9 }, w = { c: "#eeeeec" }, gw = o => ({ c: "#83817f", k: "panel", pw: 5.2, ph: 3.9, fh: 3.95, nf: 4, bay: 5.2, m: 0.2, ww: 4.8, wy: [1.35, 3.5], dep: 0.3, tint: "clear", fr: "white", mu: 4, lit: 0.8, fin: { w: 0.35, d: 0.5, c: "#eeeeec", far: 1 }, ...o });
  K.prism([[-38.9, 12.5], [-38.8, -3.3], [-31, -3.3], [-31, -6.5], [15.7, -6.3], [15.7, 2.8], [8.8, 5.1], [8.8, 20.5], [-23.5, 20.4], [-23.5, 12.5]], 0, 15.8, { side: i => i === 0 ? null : i === 3 ? gw() : i === 1 || i === 2 ? w : gw({ fin: null, bay: 6, ww: 4 }), top: "#d6d5d0", par: 0.6 });
  // 西の正面: 灰色の板 2 枚と階段の開口、白い縦の管
  K.put(-38.85, 0, 4.6, 270, () => { K.wall(-7.9, 0, 7.9, 0, 0, 15.8, { ...g, fh: 3.95, nf: 4, n: 5, wy: [0.5, 3.3], ww: 1.8, dep: 1.2, tint: "black", fr: "dark", use: "none", lit: 0, skip: i => i !== 1 }); for(const x of [-7.6, -0.8, 7.6]) K.box(x, 0, 0.25, 0.45, 16.4, 0.45, "#f1f1ef"); for(let j = 0; j < 4; j++) K.box(-3.16, 3.95 * j + 0.5, 0.05, 1.8, 0.9, 0.05, "#b9bbbb", { k: "rail", s: "" }); });
  // 上の白い 2 階
  K.prism([[-35, 12], [-35, 1], [-30, 1], [-30, -5.8], [14, -5.6], [8, 4], [8, 19.6], [-22, 19.6], [-22, 12]], 15.8, 20, { side: { c: "#eeeeec", fh: 4.2, nf: 1, bay: 4, m: 0.6, ww: 2.8, wy: [0.6, 3.1], dep: 0.25, tint: "clear", fr: "white", mu: 2 }, par: 1, top: "#dcdbd6" }); K.prism(K.rect(-31, 2, 2, 18), 20, 25, { side: { c: "#f0f0ee", fh: 5, nf: 1, bay: 11, m: 0.6, ww: 4, wy: [0.8, 3.4], dep: 1, tint: "clear", mu: 3 }, par: 0.4, top: "#dcdbd6" }); K.slab(K.rect(-24, -7.6, 16.6, -4), 19.4, 0.3, "#eeeeec"); for(let i = 0; i < 6; i++) K.lathe(-36.6, 0.5 + i * 2, [[0.6, 16.6], [0.7, 17.2], [0.01, 17.7]], "#6b7a44", { n: 7, k: "leaf" });
  // 低いホール
  const h = 7.4; K.prism([[-38.7, -19.3], [15, -19.3], [15, -6.4], [-31, -6.6], [-31, -3.4], [-38.7, -3.4]], 0, h, { side: i => i === 5 ? { c: "#4a4744", fh: h, nf: 1, bay: 1.45, wy: [3.6, 6.6], dep: 0.9, tint: "dark", fr: "dark", use: "lobby" } : { ...g, ph: 3.7 }, top: "#ecebe7" }); K.slab([[-40, -20.4], [16, -20.4], [16, -6.4], [-31, -6.6], [-31, -3.4], [-40, -3.4]], h, 0.35, "#efeeea");
  for(let i = 0; i <= 11; i++) K.box(-39.2, 0, -19 + i * 1.41, 1.3, h, 0.36, "#8f8578", { k: "wood", s: "du" }); K.box(-42.2, 0, -21.5, 0.4, 1.7, 3.2, "#c9c6bd", { k: "stone" }); K.sign("就実大学", -42.43, 1.0, -21.5, 2.6, 0.7, 270, { fg: "#3a3733", serif: 1 });
} });
/* 就実大学の校舎（茶のタイル、白い帯）と、丸いガラスの棟、体育館。形は都市モデル、窓割りは (推定) */
LmKit.def("shub", { make(K){
  const t = { c: "#8a7365", k: "tile" }, S = (h, n) => ({ ...t, fh: h / n, nf: n, bay: 5.4, m: 1, ww: 4.4, wy: [1.0, 2.9], dep: 0.35, tint: "frost", fr: "silver", mu: 3, lit: 0.6 });
  K.prism(K.rect(-41.6, -12, -3.2, 12.2), 0, 24, { side: S(24, 6), par: 0.9, top: "#b9b6af" }); K.prism(K.rect(3.2, -9.5, 34.5, 9.6), 0, 24, { side: S(24, 6), par: 0.9, top: "#c9c8c3" }); K.prism(K.rect(-3.2, -6, 3.2, 8), 0, 20, { side: { c: "#77858a", fh: 4, bay: 1.6, wy: [0.1, 3.8], dep: 0.05, tint: "frost", fr: "silver", use: "lobby" }, top: "#a9acab" }); K.plant([[-22, 0, 22, 14, 2.6], [18, 0, 16, 10, 2.6]], 24); K.sign("就実大学", -41.75, 21.8, 0, 9, 1.8, 270, { fg: "#e9e4da", serif: 1 });
} });
LmKit.def("shuc", { make(K){
  const w = { c: "#d8d6cf", k: "panel", pw: 2, ph: 1.2, fh: 3.7, nf: 3, bay: 4.6, m: 0.6, ww: 3.8, wy: [0.9, 2.9], dep: 0.3, tint: "blue", fr: "silver", mu: 2, lit: 0.7 }; K.prism(K.rect(-14, -9.3, 24.3, 6.9), 0, 11, { side: w, par: 0.6, top: "#7e8a58", tk: "grass" });
  K.prism(K.arc(-17.6, 2, 8.4, 0, 360, K.near ? 28 : 16).slice(0, -1), 0, 11.6, { side: { c: "#c9d2d3", fh: 3.8, nf: 3, n: 1, wy: [0.2, 3.5], dep: 0.04, tint: "blue", fr: "silver", tr: 0.4, use: "lobby", lit: 1 }, top: "#dfe5e6" }); K.lathe(-17.6, 2, [[8.9, 11.6], [8.9, 12]], "#e6e7e5"); K.prism(K.rect(-24.2, -9.4, -14, 2), 0, 11, { side: w, top: "#cfd0cc" });
} });
/* JFE晴れの国スタジアム（陸上競技場）: 三日月形の白い大屋根、外へ反った黒いルーバーの帯、白い手すりの 2 段の回廊、赤い 1 階。トラックと芝、東のスタンド、照明塔。スタンドの内側は (推定) */
LmKit.def("jfe", { make(K){
  const W = [[-91, 13.3], [-83.7, 5.9], [-78.4, 1.5], [-72.1, -3.1], [-67, -6.3], [-61.2, -9.5], [-54.8, -12.3], [-48.3, -14.6], [-41.4, -16.5], [-25.8, -19.6], [-10.4, -21.3], [7.1, -21.6], [14.9, -21.2], [24.1, -20.1], [32.9, -18.8], [40.2, -17.4], [47.1, -15.6], [57.6, -11.8], [69, -6.4], [74.2, -3.4], [84.1, 4.2], [92.3, 12.6]], E = [[-91, 14.8], [-41, 18.3], [-24, 18.9], [9, 19.3], [43, 18.2], [61, 17.3], [92.3, 14.9]];
  const ip = (T, z) => { for(let i = 0; i + 1 < T.length; i++) if(z <= T[i + 1][0]) { const t = (z - T[i][0]) / (T[i + 1][0] - T[i][0]); return T[i][1] + (T[i + 1][1] - T[i][1]) * t; } return T[T.length - 1][1]; };
  const n = K.near ? 36 : 16, Z = i => -90.8 + 182.8 * i / n, H = z => 11.5 + 11.5 * Math.pow(Math.max(0, Math.cos(z / 92 * Math.PI / 2)), 0.75), white = "#e6e7e6";
  const sec = z => { const a = ip(W, z), b = ip(E, z), w = b - a, h = H(z), g = Math.min(1, w / 30); return { z, a, b, h, top: [[a, h], [a + w * 0.1, h + 1.3 * g], [a + w * 0.4, h + 3 * g], [a + w * 0.75, h + 3.1 * g], [b, h + 1.9 * g]] }; };
  for(let i = 0; i < n; i++){ const p = sec(Z(i)), q = sec(Z(i + 1)), V = (s, x, y) => [x, y, s.z], y9 = s => Math.min(9, s.h - 5.2), xi = s => Math.min(s.a + 6, s.b - 1), c = Math.abs(p.z + q.z) / 2;
    for(let j = 0; j < 4; j++) K.quad(V(q, ...q.top[j]), V(q, ...q.top[j + 1]), V(p, ...p.top[j + 1]), V(p, ...p.top[j]), white, { k: "seam", uv: [i * 5, j * 9, i * 5 + 5, j * 9 + 9] });
    K.quad(V(p, p.a, p.h - 0.9), V(q, q.a, q.h - 0.9), V(q, q.a, q.h), V(p, p.a, p.h), "#d9dad9", { k: "metal" }); K.quad(V(q, q.b, q.top[4][1] - 0.8), V(p, p.b, p.top[4][1] - 0.8), V(p, ...p.top[4]), V(q, ...q.top[4]), "#d9dad9", { k: "metal" });
    K.quad(V(p, p.b, p.top[4][1] - 0.8), V(q, q.b, q.top[4][1] - 0.8), V(q, q.a, q.h - 0.9), V(p, p.a, p.h - 0.9), "#c9cac8", { k: "metal" });
    const s0 = s => s.h - 2.7, s1 = s => s.h - 3.5, dx = s => Math.min(1.4, (s.b - s.a) * 0.3); K.quad(V(p, p.a + dx(p), s0(p)), V(q, q.a + dx(q), s0(q)), V(q, q.a + dx(q), q.h - 0.9), V(p, p.a + dx(p), p.h - 0.9), "#232427");   // 屋根の下のすき間
    K.quad(V(p, p.a - 0.2, s1(p)), V(q, q.a - 0.2, s1(q)), V(q, q.a - 0.1, s0(q)), V(p, p.a - 0.1, s0(p)), "#cfd0cd", { k: "metal" }); K.quad(V(p, p.a, s0(p)), V(q, q.a, s0(q)), V(q, q.a + dx(q), s0(q)), V(p, p.a + dx(p), s0(p)), "#b9bab7");
    K.quad(V(p, xi(p), y9(p)), V(q, xi(q), y9(q)), V(q, q.a, s1(q)), V(p, p.a, s1(p)), "#57524d", { k: "rib", w: [0.55, 0.5, 0, 0], uv: [i * 5.1, 0, i * 5.1 + 5.1, 10] });
    if(K.near) for(let m = 0; m < 2; m++){ const t = (m + 0.5) / 2, z = p.z + (q.z - p.z) * t, r = sec(z); K.box(r.a + 0.25, s0(r), z, 0.22, 1.8, 0.22, "#e9e9e7"); }
    if(p.b - p.a > 9 && q.b - q.a > 9){ const b = 8.2, X = s => Math.min(s.a + b, s.b - 0.5), X2 = s => Math.min(s.a + 5.4, s.b - 2); K.quad(V(q, xi(q), y9(q)), V(p, xi(p), y9(p)), V(p, X(p), y9(p)), V(q, X(q), y9(q)), "#8d8b86");
      K.quad(V(p, X(p), 0), V(q, X(q), 0), V(q, X(q), 3.4), V(p, X(p), 3.4), c < 9 ? "#3d4448" : "#a2543f", { k: c < 9 ? "glass" : "brick", uv: [0, 0, c < 9 ? 3 : 1, 1], g: [16, 0, 3, 255], w: [0.02, 0.98, 0, 0.95] }); K.quad(V(p, X(p), 3.4), V(q, X(q), 3.4), V(q, X(q), y9(q)), V(p, X(p), y9(p)), "#6b6b69");
      for(const y of [3.4, 6.5]){ K.quad(V(p, X2(p), y), V(q, X2(q), y), V(q, X2(q), y + 1.5), V(p, X2(p), y + 1.5), "#efefed", { k: "metal" }); K.quad(V(q, X2(q), y), V(p, X2(p), y), V(p, X(p), y), V(q, X(q), y), "#b9b9b5"); K.quad(V(p, X2(p) + 0.15, y + 0.3), V(q, X2(q) + 0.15, y + 0.3), V(q, X(q), y + 0.3), V(p, X(p), y + 0.3), "#a9a9a5"); K.quad(V(q, X2(q) + 0.15, y), V(p, X2(p) + 0.15, y), V(p, X2(p) + 0.15, y + 1.5), V(q, X2(q) + 0.15, y + 1.5), "#d9d9d6"); } }
    // 内側のスタンド
    if(p.b - p.a > 12 && q.b - q.a > 12){ const N = K.near ? 9 : 1, A = s => [s.a + 9, Math.min(15, s.h - 4)], B = s => [s.b + 9, 1.8]; for(let j = 0; j < N; j++){ const t = j / N, u = (j + 1) / N, G = (s, t) => [A(s)[0] + (B(s)[0] - A(s)[0]) * t, A(s)[1] + (B(s)[1] - A(s)[1]) * t], g0 = G(p, t), g1 = G(p, u), h0 = G(q, t), h1 = G(q, u); if(K.near){ K.quad(V(q, h0[0], h0[1]), V(q, h1[0], h0[1]), V(p, g1[0], g0[1]), V(p, g0[0], g0[1]), "#aeb0ac", { k: "conc" }); K.quad(V(q, h1[0], h1[1]), V(p, g1[0], g1[1]), V(p, g1[0], g0[1]), V(q, h1[0], h0[1]), j % 2 ? "#7c2f3e" : "#8b3a48"); } else K.quad(V(q, ...h0), V(q, ...h1), V(p, ...g1), V(p, ...g0), "#95676b"); } K.quad(V(q, B(q)[0], 0), V(p, B(p)[0], 0), V(p, ...B(p)), V(q, ...B(q)), "#bdbdb8", { k: "conc" }); K.quad(V(q, q.a + 9, A(q)[1]), V(p, p.a + 9, A(p)[1]), V(p, p.a + 9, p.h - 0.9), V(q, q.a + 9, q.h - 0.9), "#77787a"); }
  }
  for(let i = -5; i <= 5; i++) { const z = i * 14.5, a = ip(W, z), h = Math.min(9, H(z) - 5); K.quad([a + 4.6, 0, z + 0.5], [a + 7, 0, z + 0.5], [a + 6.4, h + 1.2, z + 0.5], [a + 2.6, h + 1.2, z + 0.5], "#e3e2de"); K.quad([a + 7, 0, z - 0.5], [a + 4.6, 0, z - 0.5], [a + 2.6, h + 1.2, z - 0.5], [a + 6.4, h + 1.2, z - 0.5], "#e3e2de"); K.quad([a + 4.6, 0, z - 0.5], [a + 4.6, 0, z + 0.5], [a + 2.6, h + 1.2, z + 0.5], [a + 2.6, h + 1.2, z - 0.5], "#efeeea"); }
  K.sign("JFE晴れの国スタジアム", ip(W, 0) + 5.3, 5.75, 0, 13, 1.0, 270, { fg: "#23406f" });
  // トラックと芝（縦 = z。直線 84.4 m、内側の半径 36.5 m）
  { const cx = 73, cz = -8, L = 42.2, oval = r => { const o = [], m = K.near ? 16 : 9; for(let i = 0; i <= m; i++){ const a = Math.PI * i / m; o.push([cx + r * Math.cos(a), cz + L + r * Math.sin(a)]); } for(let i = 0; i <= m; i++){ const a = Math.PI + Math.PI * i / m; o.push([cx + r * Math.cos(a), cz - L + r * Math.sin(a)]); } return o; }, ring = (r0, r1, y, c, k) => { const A = oval(r0), B = oval(r1), n = A.length; for(let i = 0; i < n; i++){ const j = (i + 1) % n; K.quad([B[i][0], y, B[i][1]], [B[j][0], y, B[j][1]], [A[j][0], y, A[j][1]], [A[i][0], y, A[i][1]], c, { k }); } };
    K.flat(oval(36.4), 0.14, "#a9604f", { k: "asph" }); ring(36.4, 47.4, 0.14, "#a9604f", "asph"); ring(47.4, 50.5, 0.12, "#6f8f78", "asph"); const S = 13; for(let i = 0; i < S; i++) K.quad([cx - 36, 0.18, cz - 56 + 112 / S * (i + 1)], [cx + 36, 0.18, cz - 56 + 112 / S * (i + 1)], [cx + 36, 0.18, cz - 56 + 112 / S * i], [cx - 36, 0.18, cz - 56 + 112 / S * i], i % 2 ? "#66903f" : "#587f38");
    const ln = (x, z, w, d) => K.quad([x - w / 2, 0.21, z + d / 2], [x + w / 2, 0.21, z + d / 2], [x + w / 2, 0.21, z - d / 2], [x - w / 2, 0.21, z - d / 2], "#eef0ea"); for(const s of [-1, 1]){ ln(cx + s * 34, cz, 0.14, 105); ln(cx, cz + s * 52.5, 68, 0.14); ln(cx, cz + s * 36, 40.3, 0.14); ln(cx - 20.16, cz + s * 44.2, 0.14, 16.5); ln(cx + 20.16, cz + s * 44.2, 0.14, 16.5); ln(cx, cz + s * 47, 18.3, 0.14); for(const t of [-1, 1]){ ln(cx + t * 9.16, cz + s * 49.7, 0.14, 5.5); K.beam([cx + t * 3.66, 0, cz + s * 52.5], [cx + t * 3.66, 2.5, cz + s * 52.5], 0.12, 0.12, "#fff"); } K.beam([cx - 3.66, 2.5, cz + s * 52.5], [cx + 3.66, 2.5, cz + s * 52.5], 0.12, 0.12, "#fff"); } ln(cx, cz, 68, 0.14);
    if(K.near) { for(let i = 1; i < 9; i++) ring(36.4 + i * 1.22 - 0.03, 36.4 + i * 1.22 + 0.03, 0.17, "#f1ece4"); const C = K.arc(cx, cz, 9.15, 0, 360, 28), D = K.arc(cx, cz, 9.0, 0, 360, 28); for(let i = 0; i < 28; i++) K.quad([C[i][0], 0.21, C[i][1]], [C[i + 1][0], 0.21, C[i + 1][1]], [D[i + 1][0], 0.21, D[i + 1][1]], [D[i][0], 0.21, D[i][1]], "#eef0ea"); }
    // 東・北・南のスタンド
    const st = (a0, a1, n, r0, d, h, seat) => { for(let i = 0; i < n; i++){ const f = i / n, g = (i + 1) / n, A = a0 + (a1 - a0) * f, B = a0 + (a1 - a0) * g, pt = (a, r) => { const c = Math.cos(a), s = Math.sin(a); return [cx + r * c, cz + Math.max(-1, Math.min(1, s * 1.5)) * L + r * s]; }, N = K.near ? 7 : 1; const O = (a, t) => { const p = pt(a, r0 + d * t); return [p[0], 1.6 + (h - 1.6) * t, p[1]]; }; for(let j = 0; j < N; j++){ const a = O(A, j / N), b = O(A, (j + 1) / N), c = O(B, (j + 1) / N), e = O(B, j / N); if(K.near){ K.quad(a, [b[0], a[1], b[2]], [c[0], e[1], c[2]], e, "#b4b6b1", { k: "conc" }); K.quad([b[0], a[1], b[2]], b, c, [c[0], e[1], c[2]], seat); } else K.quad(a, b, c, e, seat); } const p = O(A, 0), q = O(B, 0), u = O(A, 1), v = O(B, 1); K.quad([p[0], 0, p[2]], p, q, [q[0], 0, q[2]], "#bdbdb8", { k: "conc" }); K.quad([v[0], 0, v[2]], [u[0], 0, u[2]], [u[0], u[1] + 1.1, u[2]], [v[0], v[1] + 1.1, v[2]], "#c3c3be", { k: "conc" }); K.quad([u[0], u[1], u[2]], [v[0], v[1], v[2]], [v[0], v[1] + 1.1, v[2]], [u[0], u[1] + 1.1, u[2]], "#c9c9c4"); } };
    st(-1.05, 1.0, K.near ? 26 : 14, 53, 17, 9, "#a3a8a6"); st(1.1, 1.95, K.near ? 10 : 5, 53, 9, 3.4, "#7f9a5e"); st(-1.95, -1.1, K.near ? 10 : 5, 53, 9, 3.4, "#7f9a5e");
    for(const [x, z] of [[cx + 60, cz - 78], [cx + 60, cz + 78], [cx - 28, cz - 98], [cx - 26, cz + 102]]){ const h = 38, dx = cx - x, dz = cz - z, q = Math.hypot(dx, dz), a = Math.atan2(dx, dz) * 180 / Math.PI; K.put(x, 0, z, a, () => { for(const s of [-1, 1]) K.cyl(s * 1.4, 0, 0, 0.42, h, "#b9bdc0", { n: K.near ? 8 : 5, r2: 0.28 }); if(K.near) for(let y = 6; y < h; y += 6) K.beam([-1.4, y, 0], [1.4, y, 0], 0.16, 0.16, "#b9bdc0"); K.box(0, h - 1, 0.5, 9, 6.2, 0.4, "#8d9194", { k: "metal", s: "" }); const N = K.near ? 8 : 0; for(let i = 0; i < N; i++) for(let j = 0; j < 5; j++) K.box(-3.9 + i * 1.11, h - 0.7 + j * 1.18, 0.85, 0.78, 0.78, 0.3, "#f3f3ee", { k: "glow", s: "" }); if(!K.near) K.box(0, h - 0.6, 0.75, 8.4, 5.4, 0.15, "#e9e9e4"); }); }
    K.box(cx + 4, 0, cz - 104, 24, 0.4, 2, "#8d9194"); K.box(cx + 4, 7, cz - 104, 22, 8.4, 1.2, "#22262a", { k: "metal", s: "" }); for(const s of [-1, 1]) K.box(cx + 4 + s * 8, 0, cz - 104, 0.8, 7, 0.8, "#8d9194"); }
} });
/* 岡山県総合グラウンド体育館（シゲトーアリーナ岡山、旧ジップアリーナ岡山）: 先のとがった大きな薄い屋根、曲がったガラスの正面、角の白い 3 本柱。南と西は (推定) */
LmKit.def("arena", { make(K){
  const N = [[82.6, -11.6], [73.1, -17.4], [63.2, -21.8], [53.3, -25.8], [40.8, -29.8], [28, -33], [14.7, -35.5], [-3, -37.6], [-14.2, -37.9], [-22.5, -37.9], [-31.7, -37.3], [-40.7, -36.4], [-58.7, -33], [-75.1, -28.4], [-74.9, -22.1], [-82.8, -21.6], [-79.3, 31.1], [-71.4, 30.6], [-71.1, 36.2], [80.5, 27.9], [81.1, 13.7]];
  const hy = (x, z) => 13.2 + 2.2 * (1 - Math.pow((x - 20) / 105, 2)) - Math.max(0, z) * 0.03, roof = K.orient(N), wood = "#8a5f43", edge = "#5d4b42";
  K.flat(roof, (x, z) => hy(x, z) + 0.9, "#dadcdc", { k: "seam" }); K.flat(roof, hy, wood, { k: "wood", dn: 1 }); for(let i = 0; i < roof.length; i++){ const a = roof[i], b = roof[(i + 1) % roof.length]; K.quad([a[0], hy(...a), a[1]], [b[0], hy(...b), b[1]], [b[0], hy(...b) + 0.95, b[1]], [a[0], hy(...a) + 0.95, a[1]], edge, { k: "metal" }); }
  K.prism(K.rect(-68, -22, 27, 27), 13.8, 16.9, { side: { c: "#cfd2d3", k: "metal" }, top: "#e3e5e6", tk: "seam" }); K.box(48, hy(48, 8) + 0.9, 8, 14, 0.5, 6, "#3b4a63", { k: "panel" });
  // ガラスの正面（北東の曲がった面）
  const G = [[70, -6], [62, -13.6], [53, -18.6], [42, -23], [29, -26.6], [15, -29.4], [0, -31]], g = { c: "#7f7b77", fh: 5.8, nf: 2, bay: 1.55, wy: [0.03, 5.77], dep: 0.1, tint: "clear", fr: "silver", mu: 0, use: "lobby", lit: 1 }; for(let i = 0; i + 1 < G.length; i++) K.wall(G[i][0], G[i][1], G[i + 1][0], G[i + 1][1], 0, 11.6, g); K.slab([...G, [0, -29], [70, -4]], 11.6, 0.35, "#4b4643");
  { const I = K.inset([...G, [0, 0], [66, 0]], -2.4); for(let i = 0; i < I.length; i++){ const a = I[i], b = I[(i + 1) % I.length]; K.quad([a[0], 11.6, a[1]], [b[0], 11.6, b[1]], [b[0], hy(...b) + 0.1, b[1]], [a[0], hy(...a) + 0.1, a[1]], "#7d5a45", { k: "wood" }); } }
  for(let i = 0; i + 1 < G.length; i++){ const [ax, az] = G[i], [bx, bz] = G[i + 1], L = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bz - az), bx - ax) * 180 / Math.PI, m = Math.round(L / 1.55); K.put((ax + bx) / 2, 0, (az + bz) / 2, a, () => { for(let j = K.near ? 0 : 99; j < m; j++) K.box(-L / 2 + L * j / m, 0, 0.08, 0.06, 11.6, 0.18, "#8b8782", { s: "nsew" }); K.box(0, 1.15, 0.06, L, 0.12, 0.06, "#dfe3e4"); K.quad([-L / 2, 9.5, 0.02], [L / 2, 9.5, 0.02], [L / 2, 11.5, 0.02], [-L / 2, 11.5, 0.02], "#b4babb"); if(i === 1 || i === 4){ for(const d of [-3.1, 0, 3.1]) { K.box(d, 0, 0.14, 2.1, 2.7, 0.12, "#c9cfd0", { k: "metal" }); K.quad([d - 0.9, 0.05, 0.22], [d + 0.9, 0.05, 0.22], [d + 0.9, 2.5, 0.22], [d - 0.9, 2.5, 0.22], [1, 1, 1], { k: "glass", uv: [0, 0, 1, 1], g: [16, 1, 3, 255], w: [0, 1, 0, 1] }); } } if(i === 3) K.sign("シゲトーアリーナ岡山", 0, 10.5, 0.3, 13, 1.6, 0, { fg: "#3d4c66", big: 1, pad: 0.02 }); }); }
  for(let i = 0; i < G.length - 1; i++) for(const t of [0, 0.5]){ const x = G[i][0] + (G[i + 1][0] - G[i][0]) * t, z = G[i][1] + (G[i + 1][1] - G[i][1]) * t + 0.6; K.cyl(x, 11.9, z, 0.2, hy(x, z) - 11.9, "#dcd6c8", { n: 8 }); K.cyl(x, 0, z + 1.6, 0.16, 11.6, "#e9e9e6", { n: 6 }); }
  for(const [x, z] of [[78.5, -9.6], [71.5, -14.3], [64, -18]]) { K.cyl(x, 0, z, 0.32, hy(x, z), "#f2f2f0", { n: 14 }); K.box(x, 0, z, 0.9, 0.5, 0.9, "#d9d7d0"); }
  // 東の箱（白と灰の板、上下に細い連窓）
  const bx = { c: "#d3d4d3", k: "panel", pw: 7, ph: 9 }, rw = { ...bx, fh: 2.2, nf: 1, bay: 1.5, wy: [0.2, 2.0], dep: 0.2, tint: "blue", fr: "silver" }; K.prism([[70, -6], [79.5, -6], [78.6, 26.6], [40, 28.7], [40, 10], [70, 10]], 0, 12.6, { side: i => i === 1 ? [[0, 0.5, bx], [0.5, 2.7, rw], [2.7, 10.2, bx], [10.2, 12.4, rw], [12.4, 12.6, bx]] : bx, top: null }); K.sign("シゲトーアリーナ岡山", 79.3, 7.4, 9.5, 17, 1.7, 88.4, { fg: "#3c63b4", big: 1 }); K.sign("岡山県総合グラウンド体育館", 79.25, 5.7, 9.5, 11, 0.8, 88.4, { fg: "#4a5a78" });
  // 残りの外壁と、西の大階段
  const w = { c: "#b7b5ae", k: "panel", pw: 3.6, ph: 1.8, fh: 12.6, nf: 1, bay: 12, m: 2, ww: 8, wy: [8.6, 11], dep: 0.3, tint: "dark", fr: "silver", mu: 5, lit: 0.8 }; K.prism([[0, -31], [-14, -34], [-40, -33], [-58, -29.8], [-73, -25.4], [-73, -20], [-80.5, -19.5], [-77.4, 29], [-69.6, 28.6], [-69.3, 34], [40, 28.7], [40, 0]], 0, 12.8, { side: w, top: null });
  K.box(-6, 0, -34.6, 22, 5.2, 9, "#c3c2bc", { k: "conc" }); K.put(-6, 0, -39.1, 180, () => { K.wall(-11, 0.02, 11, 0.02, 0, 4.4, { c: "#a9a8a2", fh: 4.4, nf: 1, bay: 3.6, ww: 3, wy: [0.1, 3], dep: 0.4, tint: "clear", fr: "silver", mu: 1, use: "lobby", lit: 1 }); }); { const n = K.near ? 16 : 5; for(let i = 0; i < n; i++) K.box(-17.4 - 11.6 * (i + 0.5) / n, 0, -36.6, 11.6 / n, 5.2 * (1 - i / n), 7, "#8f8d87", { k: "conc" }); for(const s of [-40.3, -32.9]) K.beam([-17, 6, s], [-29.4, 0.9, s], 0.12, 0.3, "#d9d8d3"); }
} });
/* 岡山武道館: 八角形、赤い金属の屋根が真ん中へせり上がり、てっぺんに八角の越屋根。東の大階段と赤い屋根の車寄せ。壁の窓割りは (推定) */
LmKit.def("budo", { make(K){
  const O = [[-28.1, 13.4], [-29.4, -10.1], [-13.3, -28.3], [10.3, -29.3], [27.8, -13.8], [29.5, 10.1], [13.7, 27.9], [-10.4, 29.3]], P = K.orient(O), n = 8, red = "#7e2734", red2 = "#93303d", w = { c: "#b79c82", k: "brick" }, sc = (k, y) => P.map(p => [p[0] * k, y, p[1] * k]);
  K.prism(P.map(p => [p[0] * 0.86, p[1] * 0.86]), 0, 7.4, { side: [[0, 3.2, { c: "#a9a49b", k: "conc", fh: 3.2, nf: 1, bay: 4.4, m: 0.8, ww: 3.2, wy: [0.9, 2.4], dep: 0.35, tint: "dark", fr: "silver", mu: 1 }], [3.2, 7.4, { ...w, fh: 4.2, nf: 1, bay: 4.4, m: 0.8, ww: 3.4, wy: [1.6, 3.6], dep: 0.35, tint: "dark", fr: "silver", mu: 2 }]], top: null }); K.slab(P.map(p => [p[0] * 0.95, p[1] * 0.95]), 3.1, 0.35, "#c9c4ba"); { const Q = P.map(p => [p[0] * 0.95, p[1] * 0.95]); for(let i = 0; i < n; i++){ const a = Q[i], b = Q[(i + 1) % n]; K.quad([a[0], 3.4, a[1]], [b[0], 3.4, b[1]], [b[0], 4.5, b[1]], [a[0], 4.5, a[1]], "#cdbfa9", { k: "rail" }); for(let j = 0; j < 4; j++) K.box(a[0] + (b[0] - a[0]) * j / 4, 0, a[1] + (b[1] - a[1]) * j / 4, 0.5, 7.2, 0.5, "#c3bdb2", { k: "conc" }); } }
  const R = [[1.02, 7.2], [1.02, 8], [0.72, 9.2], [0.46, 10.7], [0.27, 12.5], [0.2, 13.6], [0.17, 16.2], [0.19, 17.4]]; for(let j = 0; j + 1 < R.length; j++){ const A = sc(...R[j]), B = sc(...R[j + 1]); for(let i = 0; i < n; i++){ const m = (i + 1) % n; K.quad(A[i], A[m], B[m], B[i], j === 0 || j > 4 ? red2 : red, { k: j && j < 5 ? "seam" : "metal", uv: [0, j * 5, 40 * R[j][0], j * 5 + 5] }); if(j && j < 5) K.beam(A[i].map((v, q) => q === 1 ? v + 0.08 : v), B[i].map((v, q) => q === 1 ? v + 0.08 : v), 0.4, 0.3, red2); } }
  K.flat(P.map(p => [p[0] * 0.19, p[1] * 0.19]), 17.4, red); K.flat(P.map(p => [p[0] * 1.02, p[1] * 1.02]), 7.2, "#a99f92", { dn: 1 });
  K.box(33.5, 2.9, -1, 17, 0.4, 11, "#c9c4ba", { k: "conc" }); for(const x of [28, 34, 41]) for(const z of [-5.8, 3.8]) K.box(x, 0, z, 0.6, 7, 0.6, "#c3bdb2", { k: "conc" }); K.slab(K.rect(25.6, -7.4, 43.6, 5.4), 7, 0.7, "#c9b9b4", { top: red, tk: "seam" }); for(let i = 0; i < 10; i++) K.box(34, 0, 5 + 0.95 * (i + 0.5), 16, 3.2 * (1 - i / 10), 0.95, "#b3aea5", { k: "conc" }); for(const x of [26, 42]) K.beam([x, 4.1, 5], [x, 1, 14.6], 0.1, 0.12, "#d9d9d6"); K.sign("岡山武道館", 43.68, 7.35, -1, 4.2, 0.52, 90, { fg: "#f3ece2", serif: 1 });
} });
/* 川崎医科大学総合医療センター: 薄いベージュの板に小さな窓の並ぶ 2 枚の棟、真ん中に茶の塔と屋上ヘリポート、南に低い正面とガラスの玄関 */
LmKit.def("kawa", { make(K){
  const b = { c: "#cfb39c", k: "panel", pw: 1.6, ph: 1.2 }, g = { c: "#7a6d66", k: "panel", pw: 1.8, ph: 1.2 }, sq = (h, n, o) => ({ ...b, fh: h / n, nf: n, bay: 3.5, m: 1.4, ww: 1.25, wy: [1.0, 2.9], dep: 0.25, tint: "dark", fr: "dark", lit: 0.6, ...o }), T = { par: 0.9, top: "#a9a59d", pc: "#c3a992" };
  const strip = { c: "#56504d", fh: 3.9, bay: 2, wy: [0.5, 3.7], dep: 0.1, tint: "green", fr: "dark", mu: 1 };
  K.prism(K.rect(9, -54.6, 25.5, 43.4), 10, 63, { side: i => i === 1 ? [[10, 57.8, sq(47.8, 13)], [57.8, 62, { ...b, fh: 4.2, nf: 1, bay: 3.5, m: [1.4, 9], wy: [1, 3], dep: 0.3, tint: "dark", fr: "dark", mu: 1 }], [62, 63, b]] : i === 3 ? sq(53, 14) : i === 0 ? [[10, 63, { ...g, fh: 3.8, nf: 14, n: 1, m: [5, 6.5], wy: [0.6, 2.9], dep: 0.4, tint: "green", fr: "dark" }]] : sq(53, 14), ...T });
  K.prism(K.rect(-25.5, -48.5, -8.4, 43.1), 10, 61, { side: i => i === 3 ? sq(51, 13) : i === 0 ? [[10, 61, { ...b, fh: 3.92, nf: 13, n: 1, m: [6.4, 6.4], wy: [0.4, 3.6], dep: 0.5, tint: "green", fr: "dark" }]] : i === 1 ? sq(51, 13, { bay: 4.4 }) : sq(51, 13), ...T });
  K.prism(K.rect(-13.8, -21.9, 14.5, 13), 10, 69.4, { side: { ...g }, par: 0.6, top: "#8f8b85" }); K.prism(K.rect(-9, 13, 6, 19), 10, 66, { side: g, top: "#8f8b85" }); K.prism(K.rect(-7.8, -54.7, 9, -48), 0, 48, { side: { ...g }, top: "#a9a59d" });
  // 低い正面（南）と、下 2 階のガラス
  const S0 = { c: "#4d4643", k: "panel", pw: 2, ph: 1.4 }; K.prism(K.rect(-25.5, -54.6, 25.5, 54.8), 0, 10, { side: i => i === 0 ? null : [[0, 10, { ...S0, fh: 5, nf: 2, bay: 5, m: 1, ww: 3.8, wy: [0.8, 3.8], dep: 0.3, tint: "dark", fr: "dark", mu: 2 }]], top: "#a9a59d" });
  K.prism(K.rect(-25.5, 43, 9, 54.8), 10, 32, { side: i => i === 0 ? [[10, 18.6, b], [18.6, 20, { ...b, fh: 1.4, nf: 1, bay: 1.7, m: [2.4, 1], wy: [0.05, 1.35], dep: 0.2, tint: "green", fr: "dark" }], [20, 22.6, b], [22.6, 24, { ...b, fh: 1.4, nf: 1, bay: 1.7, m: [2.4, 1], wy: [0.05, 1.35], dep: 0.2, tint: "green", fr: "dark" }], [24, 32, b]] : i === 1 ? null : b, ...T }); K.prism(K.rect(9, 43.4, 25.5, 54.8), 10, 38, { side: i => i === 0 || i === 1 ? [[10, 29.2, b], [29.2, 30, { c: "#3f3a38" }], [30, 33, b], [33, 33.8, { c: "#3f3a38" }], [33.8, 38, b]] : b, ...T });
  K.prism(K.rect(-25.5, 53.4, 25.5, 54.8), 9.4, 10.2, { side: b, top: null }); K.wall(-24.6, 54.3, 17, 54.3, 0, 9.6, { c: "#4d4643", fh: 4.8, nf: 2, bay: 1.9, wy: [0.2, 4.7], dep: 0.08, tint: "green", fr: "dark", mu: 0, tr: 0.7, use: "lobby", lit: 1 }); K.wall(17, 54.8, 25.5, 54.8, 0, 10, b); K.box(-4, 10, 55.4, 43, 0.5, 2, "#3d3735", { s: "" }); for(const x of [-25.2, 17.2]) K.box(x, 0, 55, 0.7, 10.4, 1.6, "#3d3735"); K.box(-4, 4.6, 56, 22, 0.35, 4, "#3d3735", { s: "" });
  K.sign("川崎医科大学総合医療センター", -9, 28.6, 54.86, 25, 2.1, 0, { fg: "#3a3432" }); K.box(-23.3, 27.4, 54.9, 1.7, 2.5, 0.12, "#2f7fc4", { s: "" }); K.sign("川崎医科大学総合医療センター", 25.56, 59.4, 26, 27, 2.2, 90, { fg: "#3a3432" }); K.box(25.6, 58, 41.4, 0.12, 2.8, 1.9, "#2f7fc4", { s: "" });
  // 屋上ヘリポート
  { const x = 0, z = -8, y = 73.2, r = 14; for(const i of [-1, 0, 1]) for(const j of [-1, 0, 1]) K.cyl(x + i * 11, 69.4, z + j * 11, 0.25, y - 69.4, "#b9bdc0", { n: 6 }); K.box(x, y, z, 2 * r, 0.6, 2 * r, "#8e9599", { s: "", top: "#4f86b8" }); K.box(x, y + 0.6, z, 14, 0.03, 4.6, "#f1f2f1", { s: "d" }); K.box(x, y + 0.6, z, 4.6, 0.03, 14, "#f1f2f1", { s: "d" }); if(K.near) for(const s of [-1, 1]){ K.box(x + s * (r + 0.8), y, z, 1.6, 0.1, 2 * r, "#b9bdc0", { k: "mesh", s: "" }); K.box(x, y, z + s * (r + 0.8), 2 * r, 0.1, 1.6, "#b9bdc0", { k: "mesh", s: "" }); } }
  K.plant([[17, -30, 12, 34, 2.4], [17, 20, 12, 30, 2.4]], 63); K.plant([[-17, -20, 12, 36, 2.4], [-17, 24, 12, 24, 2.4]], 61);
} });
/* ベネッセ本社: 青いガラスの大きな面を、薄い灰の石の端で挟んだ 14 階の塔。すそはガラスが斜めに広がり、頂は斜めに絞る。南に茶の勾配屋根と円い低い棟 */
LmKit.def("bene", { make(K){
  const st = { c: "#cbc6bc", k: "stone", pw: 1.4, ph: 0.9 }, H = 60.4, x0 = -12, x1 = 13, z0 = -34, z1 = -0.6, gl = { c: "#3f5f78", fh: 4.1, bay: 2.1, wy: [0.5, 4.02], dep: 0.06, tint: "navy", fr: "silver", mu: 0, tr: 0.25, lit: 0.8 }, dk = "#8f8c85";
  const B = [[x0, z0 + 6], [x0 + 5, z0], [x1 - 5, z0], [x1, z0 + 6], [x1, z1 - 6], [x1 - 5, z1], [x0 + 5, z1], [x0, z1 - 6]];
  K.prism(B, 0, H, { side: (i, a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]), ew = Math.abs(a[0] - b[0]) < 0.1, ns = Math.abs(a[1] - b[1]) < 0.1; return ew ? null : ns ? [[0, H, { ...st, fh: 4.1, nf: 15, n: 3, m: 1.6, ww: 1.5, wy: [0.9, 3.4], dep: 0.7, tint: "dark", fr: "dark", skip: i => i === 2, lit: 0.3 }]] : [[0, 8, st], [8, H, { ...st }]]; }, top: null });
  for(const [s, X] of [[-1, x0], [1, x1]]){ const e = X + s * 1.5, za = z0 + 4.6, zb = z1 - 4.6, W = (a, b, c, d, y0, y1, S) => s < 0 ? K.wall(a, b, c, d, y0, y1, S) : K.wall(c, d, a, b, y0, y1, S); W(e, za, e, zb, 11, 63, { ...gl, nf: 13 }); W(X + s * 0.1, za - 2.4, e, za, 11, 63, { ...gl, nf: 13, bay: 1.4 }); W(e, zb, X + s * 0.1, zb + 2.4, 11, 63, { ...gl, nf: 13, bay: 1.4 });
    // すその斜めのガラスと、頂の斜めのガラス
    const q = (a, b, c, d) => s < 0 ? K.quad(a, b, c, d, "#6d8aa0", { k: "glass", uv: [0, 0, 14, 5], g: [6 + 16, 0, 3, 230], w: [0.03, 0.97, 0.03, 0.97] }) : K.quad(b, a, d, c, "#6d8aa0", { k: "glass", uv: [0, 0, 14, 5], g: [6 + 16, 0, 3, 230], w: [0.03, 0.97, 0.03, 0.97] }); const f = X + s * 6.4; q([f, 2.6, za - 1], [f, 2.6, zb + 1], [e, 11.6, zb], [e, 11.6, za]); q([e, 63, za], [e, 63, zb], [X - s * 2.6, 68, zb - 1], [X - s * 2.6, 68, za + 1]); for(const [z, r] of [[za - 1, 1], [zb + 1, -1]]) { const A = [f, 2.6, z], C = [e, 11.6, z + r], D = [X, 2.6, z], F = [X, 11.6, z + r]; (s < 0) === (r > 0) ? K.quad(D, A, C, F, "#8fa9b5", { k: "glass", uv: [0, 0, 3, 4], g: [17, 0, 3, 230], w: [0.03, 0.97, 0.03, 0.97] }) : K.quad(A, D, F, C, "#8fa9b5", { k: "glass", uv: [0, 0, 3, 4], g: [17, 0, 3, 230], w: [0.03, 0.97, 0.03, 0.97] }); } W(f - s * 0.7, za - 1, f - s * 0.7, zb + 1, 0, 2.6, { c: "#4b4f52", fh: 2.6, nf: 1, bay: 2, wy: [0.1, 2.5], dep: 0.1, tint: "dark", fr: "dark", use: "lobby", lit: 1 }); }
  // 石の冠（端は寄棟のように絞る）
  { const r = 3.6, y1 = 70.4, T = [[x0 + 4.6, z0 + 5], [x0 + 5, z0 + 4.6], [x1 - 5, z0 + 4.6], [x1 - 4.6, z0 + 5], [x1 - 4.6, z1 - 5], [x1 - 5, z1 - 4.6], [x0 + 5, z1 - 4.6], [x0 + 4.6, z1 - 5]], A = K.orient(B), C = K.orient(T); for(let i = 0; i < 8; i++){ const j = (i + 1) % 8; K.quad([A[i][0], H, A[i][1]], [A[j][0], H, A[j][1]], [C[j][0], y1, C[j][1]], [C[i][0], y1, C[i][1]], dk, { k: "stone", w: [0.14, 0.09, 0, 0], uv: [0, 0, 10, 10] }); } K.flat(C, y1 - 0.4, "#5d5f60", { k: "louver" }); if(K.near) for(let z = z0 + 6; z < z1 - 5; z += 1.6) K.beam([x0 + 4.8, y1, z], [x1 - 4.8, y1, z], 0.2, 0.4, "#c9cbca"); }
  K.sign("Benesse", x0 + 1.9, 65.6, z0 + 8.6, 8.6, 2.5, 270, { fg: "#d9e4ee", serif: 1, big: 1 }); K.sign("Benesse", x1 - 1.9, 65.6, z1 - 8.6, 8.6, 2.5, 90, { fg: "#d9e4ee", serif: 1, big: 1 });
  // 南の低い棟: 茶の勾配屋根、円い棟は上に植え込み
  K.prism(K.rect(-12.2, -0.6, -1.4, 34.4), 0, 9.4, { side: { ...st, fh: 4.7, nf: 2, bay: 4.4, ww: 3.4, wy: [0.8, 3.6], dep: 0.3, tint: "dark", fr: "dark", mu: 2 }, top: null }); K.prism(K.rect(-1.4, 4, 4.8, 12), 0, 8, { side: { c: "#6f7f86", fh: 4, bay: 1.6, wy: [0.1, 3.8], dep: 0.05, tint: "blue", fr: "silver" }, top: "#8f9294" }); { const A = K.rect(-13, -0.6, -0.8, 35), y = 9.4; K.slab(A, y, 0.4, "#c9d4da", { k: "metal" }); K.quad([-13, y + 0.4, -0.6], [-13, y + 0.4, 35], [-9.4, 15, 33], [-9.4, 15, -0.6], "#7d6f58", { k: "seam" }); K.quad([-0.8, y + 0.4, 35], [-0.8, y + 0.4, -0.6], [-4, 15, -0.6], [-4, 15, 33], "#7d6f58", { k: "seam" }); K.quad([-13, y + 0.4, 35], [-0.8, y + 0.4, 35], [-4, 15, 33], [-9.4, 15, 33], "#7d6f58", { k: "seam" }); K.quad([-9.4, 15, 33], [-4, 15, 33], [-4, 15, -0.6], [-9.4, 15, -0.6], "#8f9294", { k: "louver" }); }
  K.lathe(-11.2, 15.3, [[9.4, 0], [9.4, 6.4], [9.7, 6.4], [9.7, 8], [9, 8], [8.6, 7.4], [6.4, 7.4], [6.2, 8.4], [0.01, 8.6]], "#a9aaa7", { k: "conc", n: K.near ? 40 : 18 }); K.lathe(-11.2, 15.3, [[8.6, 7.5], [6.4, 7.6]], "#6b7a44", { k: "grass", n: K.near ? 40 : 18 }); K.lathe(-11.2, 15.3, [[9.45, 2.2], [9.45, 5.2]], "#38454c", { n: K.near ? 30 : 14, a0: 100, a1: 240 });
} });
/* RSK イノベイティブ・メディアセンター（天神町）: 細い柱の並ぶ 1 階と回廊、宙に浮いた石色の大きな箱、薄く張り出した屋根、背の高い電波塔。西と南は (推定) */
LmKit.def("rskhq", { make(K){
  const p = { c: "#b1ada4", k: "panel", pw: 5.5, ph: 0.62 }, x0 = -15.4, x1 = 27.4, z0 = -28, z1 = 23, sl = "#c3c0b9", cw = { c: "#5b5e60", fh: 5.6, nf: 1, bay: 2.2, wy: [0.1, 5.5], dep: 0.08, tint: "clear", fr: "silver", mu: 0, tr: 0.35, use: "lobby", lit: 1 }, rb = { c: "#a9a69e", fh: 3.4, nf: 1, bay: 1.7, wy: [0.5, 3.0], dep: 0.4, tint: "dark", fr: "silver", lit: 0.8 };
  K.prism(K.rect(x0, z0 + 4.5, x1 - 3.4, z1), 0, 4, { side: { c: "#8b8880", fh: 4, nf: 1, bay: 3.2, m: 0.4, ww: 2.7, wy: [0.2, 3.1], dep: 0.4, tint: "clear", fr: "dark", mu: 1, use: "lobby", lit: 1 }, top: null }); K.slab(K.rect(x0, z0 - 2.4, x1 + 2.4, z1), 4, 0.5, sl, { k: "conc" });
  { const P = (x, z, a) => K.box(x, 0, z, 0.34, 4, 0.8, "#a39f96", { k: "conc", a }); for(let z = z0 - 1.6; z < z1; z += K.near ? 1.9 : 3.8) P(x1 + 1.8, z, 90); for(let x = x0 + 1; x < x1 + 1; x += K.near ? 1.9 : 3.8) P(x, z0 - 1.9, 0); }
  K.prism(K.rect(x0, z0 + 3.4, x1 - 2.8, z1), 4.5, 10, { side: i => i === 1 ? cw : i === 2 ? { ...p, ph: 0.4 } : { ...p, fh: 5.5, nf: 1, bay: 4, ww: 3, wy: [1, 4], dep: 0.3, tint: "dark" }, top: null }); for(let z = z0 + 0.6; z < z1; z += 8.4) K.cyl(x1 + 0.4, 4.5, z, 0.32, 5.6, "#d3d1cb", { n: 12 }); for(let x = x0 + 2; x < x1 - 4; x += 8) K.cyl(x, 4.5, z0 + 0.4, 0.32, 5.6, "#d3d1cb", { n: 12 }); for(let x = x0 + 1.5; x < x1 + 1; x += 1.5) K.lathe(x, z0 - 1.7, [[0.5, 4.5], [0.62, 5], [0.01, 5.5]], "#5f7a3c", { n: 6, k: "leaf" });
  // 浮いた箱: 東は一枚の石の壁、北は 2 段の連窓と張り出した床
  K.prism(K.rect(x0, z0, x1 + 1, z1), 10, 17.4, { side: i => i === 1 ? p : i === 2 ? [[10, 11, { ...p }], [11, 14.2, { ...rb, fh: 3.2, m: [1.4, 0] }], [14.2, 14.6, p], [14.6, 17.4, { ...rb, fh: 2.8, wy: [0.2, 2.7], m: [1.4, 0] }]] : { ...p, fh: 3.7, nf: 2, bay: 3.4, ww: 2.4, wy: [1, 2.9], dep: 0.3, tint: "dark" }, top: null, under: "#8f8d87" }); K.slab(K.rect(x0, z0 - 1.6, x1 - 0.6, z0), 10.1, 0.5, sl); K.slab(K.rect(x0, z0 - 1.4, x1 - 0.6, z0), 14.1, 0.45, sl);
  K.prism(K.rect(x0 + 2, z0 + 1.6, x1 - 0.8, z1 - 1), 17.4, 19.9, { side: { c: "#4b4b49", fh: 2.5, nf: 1, bay: 2.1, wy: [0.15, 2.4], dep: 0.05, tint: "dark", fr: "dark" }, top: null }); { const A = K.rect(x0 - 2, z0 - 3.4, x1 + 3.6, z1 + 1.6); K.slab(A, 19.9, 0.35, "#6b655c", { k: "metal", top: "#b9bbb9", tk: "metal" }); K.slab(K.inset(A, -1.2), 20.25, 0.35, "#55504a", { k: "metal", top: "#c3c5c3", tk: "metal" }); K.prism(K.rect(-9, -17, 15, 16), 20.5, 23.4, { side: { c: "#a9a7a1", k: "louver" }, top: "#b9bab7" }); }
  // 塔
  K.box(-2, 0, 26, 5.6, 42, 7.4, "#c3c0ba", { k: "conc" }); if(K.near) for(const s of [-1, 1]) K.box(-2 + s * 1.2, 21, 29.72, 0.12, 20.5, 0.06, "#8d8b86"); K.box(-2, 42, 26, 9, 0.5, 10, "#8d9194", { s: "" }); K.box(-2, 45.4, 26, 7.6, 0.35, 8.6, "#8d9194", { k: "metal", s: "" }); for(const s of [-1, 1]) for(const t of [-1, 1]){ K.beam([-2 + s * 3, 42.4, 26 + t * 3.6], [-2 + s * 3, 45.5, 26 + t * 3.6], 0.2, 0.2, "#9a9ea1"); K.cyl(-2 + s * 3.2, 45.6, 26 + t * 3.8, 0.07, 4 + s, "#c9cbcc", { n: 5 }); } K.lathe(1.6, 30, [[0.2, 43], [1, 43.6]], "#e9e9e6", { n: 12 }); K.box(-2, 43, 21.6, 1.8, 1.8, 0.4, "#e3e3df");
  K.sign("R", x1 + 1.06, 14.1, -17.4 + 2.5, 2.0, 2.6, 90, { fg: "#23946b", big: 1 }); K.sign("S", x1 + 1.06, 14.1, -17.4, 2.0, 2.6, 90, { fg: "#d9502f", big: 1 }); K.sign("K", x1 + 1.06, 14.1, -17.4 - 2.5, 2.0, 2.6, 90, { fg: "#23946b", big: 1 });
  K.prism([[-24.4, -22], [-15.4, -24], [-15.4, 22.8], [-14, 23]], 0, 8.8, { side: { ...p, fh: 4.4, nf: 2, bay: 4, ww: 2.6, wy: [1, 3.2], dep: 0.2, tint: "dark" }, par: 0.5, top: "#b3b4b1" });
} });
/* 岡山赤十字病院: 南の新しい 7 階建て（白と横長の連窓、白い塔）と、北の長い病棟、緑の屋根の低い外来。赤十字のマークは描かず名前で示す。裏側は (推定) */
LmKit.def("jrcA", { make(K){
  const w = { c: "#e3e4e4", k: "panel", pw: 2.4, ph: 1.3 }, rb = o => ({ ...w, fh: 4.35, nf: 7, bay: 1.9, m: [0.4, 0.6], wy: [1.3, 3.1], dep: 0.2, tint: "dark", fr: "silver", lit: 0.6, ...o }), T = { par: 0.8, top: "#cbc4b1" };
  K.prism([[-20.2, -25.5], [-20.2, 20.9], [25.8, 20.9], [25.8, -25.5]], 0, 30.6, { side: i => i === 0 ? rb({}) : rb({ bay: 2.4 }), ...T }); K.prism([[-20.9, 20.9], [-20.9, 32.2], [-9.4, 32.2], [-9.4, 27.2], [-4, 27.2], [-4, 20.9]], 0, 33.4, { side: i => i === 0 ? { ...w, fh: 4.4, nf: 7, n: 5, m: 0.6, ww: 1.4, wy: [1.2, 3.4], dep: 0.2, tint: "dark", fr: "silver", skip: i => i !== 1 } : i === 1 ? { ...w, fh: 4.4, nf: 7, n: 5, m: 0.6, ww: 1.3, wy: [1.2, 3.4], dep: 0.2, tint: "dark", fr: "silver", skip: (i, j) => i !== 2 || j > 4 } : w, ...T });
  K.box(-22.6, 4.2, -1, 5, 0.4, 44, "#d3d5d5", { k: "metal", s: "" }); for(let z = -21; z < 20; z += 6) K.cyl(-24.7, 0, z, 0.12, 4.2, "#c9cccd", { n: 6 }); K.sign("岡山赤十字病院", -20.98, 29.4, 26.4, 10, 1.5, 270, { fg: "#c2322f", big: 1 }); K.plant([[4, -6, 26, 20, 3], [10, 12, 14, 8, 2.4]], 30.6); K.box(-6, 30.6, 14, 14, 4, 9, "#d9dada", { k: "panel" });
} });
LmKit.def("jrcB", { make(K){
  const w = { c: "#dededc", k: "panel", pw: 2.4, ph: 1.3 }, S = o => ({ ...w, fh: 3.7, nf: 8, bay: 3, m: 1, ww: 1.5, wy: [1.0, 2.8], dep: 0.2, tint: "dark", fr: "silver", lit: 0.6, ...o });
  K.prism(K.rect(-11.4, -51.1, 11.6, 51), 0, 29.6, { side: S({}), par: 0.8, top: "#c9c6bd" }); K.prism(K.rect(-9, -20, 9, 16), 29.6, 38.6, { side: i => i === 3 ? [[29.6, 33.6, { ...w, fh: 4, nf: 1, bay: 2.4, m: 1, wy: [1.6, 2.8], dep: 0.2, tint: "dark" }], [33.6, 38.6, w]] : w, par: 0.6, top: "#a9a69e" }); K.sign("岡山赤十字病院", -9.06, 36, -2, 15, 2.1, 270, { fg: "#c2322f", big: 1 });
  // 低い外来（緑の屋根、西へ 3 つ張り出す）
  const g = { c: "#d9d9d6", k: "panel", pw: 2.4, ph: 1.3, fh: 4.6, nf: 2, bay: 3.4, m: 0.8, ww: 2.6, wy: [1.1, 3.1], dep: 0.2, tint: "dark", fr: "silver", mu: 1 }; for(const [a, b, c, d, h] of [[-49, -28, -11.4, 43, 9.8], [-63.6, -26, -49, -7, 8.6], [-63.6, -2, -49, 17, 8.6], [-63.6, 22, -49, 41, 8.6]]) K.prism(K.rect(a, b, c, d), 0, h, { side: g, par: 0.5, top: "#83ada2" }); K.box(-38, 9.8, 0, 12, 4, 30, "#7fae9f", { k: "metal" }); K.slab(K.rect(-60, 44, -14, 50.4), 4, 0.4, "#d3d5d5", { top: "#5f8f86" }); for(let x = -58; x < -14; x += 7) for(const z of [45, 49.6]) K.cyl(x, 0, z, 0.14, 4, "#c9cccd", { n: 6 });
} });
LmKit.def("jrcC", { make(K){
  const w = { c: "#dcdcda", k: "panel", pw: 2.4, ph: 1.3, fh: 4, nf: 5, bay: 3.4, m: 1, ww: 2.2, wy: [1.0, 2.8], dep: 0.2, tint: "dark", fr: "silver", mu: 1, lit: 0.6 }; K.prism(K.rect(-33.3, -10.7, 35.6, 10.5), 0, 20, { side: w, par: 0.7, top: "#c9c6bd" }); K.box(8, 20, 0, 24, 4.6, 12, "#d3d3d0", { k: "panel" }); K.plant([[-14, 0, 14, 8, 2.4]], 20);
} });
/* ノートルダム清心女子大学 ノートルダムホール本館（1929 年、レーモンド設計、登録有形文化財）: クリーム色の 2 階建てが中庭を囲む。細い柱型と縦長窓の帯、続くひさし、南東角の玄関 */
LmKit.def("ndmain", { make(K){
  const c = "#e0d5be", H = 9.4, S = o => ({ c, fh: 4.7, nf: 2, bay: 1.62, m: [1.8, 1.8], ww: 1.12, wy: [0.95, 3.75], dep: 0.28, tint: "dark", fr: "beige", mu: 1, tr: 0.36, lit: 0.6, fin: { w: 0.3, d: 0.16, c: "#eae0cb", far: 0 }, band: { y: 4.05, h: 0.28, d: 0.45, c: "#efe6d3" }, ...o });
  const O = [[-49.4, 26], [-49.4, -16], [-44, -23], [-36, -23], [-30.4, -28], [34, -28], [34, -15.2], [47, -15.2], [47, -10], [50.4, -10], [50.7, 20.4], [50.6, 31], [-49.4, 32]], I = [[-32, 20.6], [31, 19.6], [31, -3.6], [-32, -3]];
  { const P = K.orient(O), Q = K.orient(I), nv = [];
    for(let i = 0; i < P.length; i++){ const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(a[0] - b[0], a[1] - b[1]); K.wall(a[0], a[1], b[0], b[1], 0, H, L > 9 ? S({}) : { c }); K.wall(a[0], a[1], b[0], b[1], H, H + 1, { c: "#e9dfca", k: "conc" }); }
    for(let i = 0; i < Q.length; i++){ const a = Q[i], b = Q[(i + 1) % Q.length]; K.wall(b[0], b[1], a[0], a[1], 0, H, S({ fin: null, band: null })); K.wall(b[0], b[1], a[0], a[1], H, H + 0.6, { c }); K.wall(a[0], a[1], b[0], b[1], H - 0.4, H + 0.6, { c }); }
    const R = "#bcc6bb", y = H + 0.3; for(const r of [[-49.4, 20, 50.6, 31.4], [-49.4, -16, -32, 20], [31, -10, 50.4, 20], [-44, -23, 47, -3.2], [-30.4, -28, 34, -23]]) K.quad([r[0], y, r[3]], [r[2], y, r[3]], [r[2], y, r[1]], [r[0], y, r[1]], R, { k: "seam" }); }
  // 四隅の少し高い塔屋と、南東角の玄関
  K.prism(K.rect(38.6, 20.4, 50.9, 32.4), 0, H + 1.6, { side: (i) => i === 0 ? [[0, H, S({ m: [0.7, 3.2], bay: 1.62 })], [H, H + 1.6, { c }]] : { c }, top: "#bcc6bb", pc: "#efe6d3" }); K.prism(K.rect(-53, 25, -41, 39), 0, H + 1.6, { side: i => i === 0 || i === 3 ? [[0, H, S({ m: [2, 2] })], [H, H + 1.6, { c }]] : { c }, top: "#bcc6bb" }); for(const [x, z, w, d] of [[44.75, 26.4, 12.3, 12], [-47, 32, 12, 14]]) K.box(x, H + 1.6, z, w + 0.6, 0.35, d + 0.6, "#efe6d3");
  K.put(33, 0, 32.4, 0, () => { for(const x of [-2.6, 2.6]) K.box(x, 0, 2.6, 0.8, 3.7, 0.8, "#eae0cb", { k: "conc" }); K.slab([[-3.6, -1], [-3.6, 3.6], [3.6, 3.6], [3.6, -1]], 3.7, 0.7, "#efe6d3"); K.box(0, 0, 0.6, 6, 0.35, 5, "#b9b2a3", { k: "stone" }); K.wall(-2, 0.12, 2, 0.12, 0.35, 3.5, { c: "#6b4a35", k: "wood", fh: 3.15, nf: 1, n: 2, ww: 1.7, wy: [0.1, 2.8], dep: 0.1, tint: "dark", fr: "brown", mu: 1, tr: 0.4, use: "lobby" }); });
  K.sign("ノートルダム清心女子大学 本館", 20, 4.95, 32.2, 9, 0.42, 0, { fg: "#6b5f4c", serif: 1 });
} });
/* 清心女子大 東棟（1929 年、礼拝堂）と中央棟（11 階）。中央棟は公開の空撮で見た形で、寸法は (推定) */
LmKit.def("ndeast", { make(K){
  const c = "#e0d5be", H = 9.8, S = o => ({ c, fh: 4.9, nf: 2, bay: 1.7, m: [1.6, 1.6], ww: 1.15, wy: [1, 3.8], dep: 0.28, tint: "dark", fr: "beige", mu: 1, tr: 0.36, lit: 0.6, fin: { w: 0.3, d: 0.16, c: "#eae0cb" }, ...o }), T = { par: 0.9, top: "#d9d8d2", pc: "#e9dfca" };
  K.prism(K.rect(-25, -26, 40.3, -16.5), 0, H, { side: S({}), ...T }); K.prism(K.rect(3.4, -16.5, 12, 26.4), 0, H + 1.4, { side: S({}), ...T }); K.prism(K.rect(12, 15, 37.3, 24.4), 0, H, { side: S({}), ...T });
  // 礼拝堂: 西へ張り出し、端は円く、縦長の丸窓が並ぶ
  K.prism([[3.4, 6.7], [-9, 6.9], ...K.arc(-9, 1.8, 5.1, 90, 270, K.near ? 10 : 6), [-9, -3.4], [3.4, -3.3]], 0, H - 0.6, { side: (i, a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 8 ? { c, fh: H - 0.6, nf: 1, bay: 2.1, m: 0.8, ww: 0.95, wy: [2.4, 7.6], dep: 0.3, tint: "navy", fr: "beige", mu: 1, tr: 0.2, lit: 0.8 } : { c }, ...T });
  // 中央棟
  const w = { c: "#d9d9d4", k: "panel", pw: 2.4, ph: 1.4 }, x0 = -41, x1 = -24, z0 = -27, z1 = -4, h = 43; K.prism(K.rect(x0, z0, x1, z1), 0, h, { side: i => i === 1 ? [[0, 5, { ...w, fh: 5, nf: 1, bay: 4, ww: 3, wy: [0.2, 4], tint: "dark", use: "lobby" }], [5, 36, { c: "#6b757b", fh: 3.1, nf: 10, bay: 2.1, m: [0.6, 7.6], wy: [0.12, 2.98], dep: 0.05, tint: "dark", fr: "silver", lit: 0.7 }], [36, h, w]] : i === 2 || i === 0 ? { ...w, fh: 3.9, nf: 11, bay: 1.5, m: 0.5, ww: 0.7, wy: [0.05, 3.85], dep: 0.6, tint: "dark", fr: "dark", lit: 0.4 } : { ...w, fh: 3.9, nf: 11, bay: 3.4, m: 1, ww: 2.2, wy: [1, 2.9], dep: 0.2, tint: "dark" }, par: 0.7, top: "#a9a69e" });
  K.box(-29, h, -22, 9.6, 9.4, 9.4, "#dcdcd8", { k: "panel" }); K.box(-29, h + 3.6, -17.25, 4.2, 4.2, 0.12, "#5b5f62"); K.box(-24.15, h + 3.6, -22, 0.12, 4.2, 4.2, "#5b5f62"); K.sign("ノ|ト|ル|ダ|ム|清|心|女|子|大|学".replace(/\|/g, "\n").replace("ノ\nト", "ノ\n｜\nト"), -23.9, 25, -22.6, 1.7, 21, 90, { fg: "#5f7f95" });
} });
/* ホームセンターの店: 白い折板の壁、正面に波板の大きなひさしと売り場の棚、青い文字の看板と照明、屋上駐車場。o: { P 外形, h, front 正面の辺の番号, name, sub, fg, deck 屋上駐車場, can ひさしの奥行き, lots 駐車場の列 } */
const HomeCenter = (K, o) => {
  const w = { c: o.c || "#dedfdc", k: "rib", pitch: 0.62, fill: 0.5 }, P = K.orient(o.P), n = P.length, h = o.h, fr = o.front, E = i => [P[i], P[(i + 1) % n]], ang = i => { const [a, b] = E(i); return Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI; }, mid = i => { const [a, b] = E(i); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1])]; };
  const lon = P.map((p, i) => i).filter(i => fr.some(f => Math.abs(mid(i)[0] - f[0]) + Math.abs(mid(i)[1] - f[1]) < f[2])); const y1 = 4.4, pl = { c: o.c || "#dedfdc", k: "panel", pw: 1.0, ph: 6 };
  const base = { c: "#cfc9b8", fh: y1, nf: 1, bay: 6, m: 0.8, ww: 4.9, wy: [0.05, 3.1], dep: 0.35, tint: "clear", fr: "silver", mu: 4, tr: 0.75, use: "shop", lit: 1 };
  K.prism(o.P, 0, h, { side: (e, a, b) => { const i = P.findIndex(p => Math.abs(p[0] - a[0]) < 0.01 && Math.abs(p[1] - a[1]) < 0.01), L = Math.hypot(a[0] - b[0], a[1] - b[1]); return lon.includes(i) ? [[0, y1, base], ...(h > 11 ? [[y1, y1 + 3.6, { ...pl, fh: 3.6, nf: 1, bay: 9, m: 4, ww: 4.4, wy: [2.2, 2.8], dep: 0.1, tint: "dark", fr: "silver", mu: 2, lit: 0.3 }], [y1 + 3.6, h, pl]] : [[y1, h, pl]])] : [[0, 0.7, { c: "#a9a69e", k: "conc" }], [0.7, h, L > 14 && h > 11 ? { ...pl, fh: (h - 0.7) / 3, nf: 3, bay: 12, m: 4, ww: 3, wy: [1.6, 2.4], dep: 0.1, tint: "dark", fr: "silver", mu: 2, lit: 0.3 } : pl]]; }, par: o.deck ? 1.2 : 0.7, top: o.deck ? "#7d9d84" : "#cfccc3", tk: o.deck ? "asph" : "seam" });
  // 正面: ひさし、棚、看板
  for(const i of lon){ const [mx, mz, L] = mid(i); K.put(mx, 0, mz, ang(i), () => { const d = o.can || 5; K.quad([-L / 2, y1 - 0.5, d], [L / 2, y1 - 0.5, d], [L / 2, y1 + 0.5, 0], [-L / 2, y1 + 0.5, 0], "#8d8f8f", { k: "seam" }); K.quad([L / 2, y1 - 0.62, d], [-L / 2, y1 - 0.62, d], [-L / 2, y1 + 0.38, 0], [L / 2, y1 + 0.38, 0], "#6f716f"); K.box(0, y1 - 0.8, d, L, 0.34, 0.12, "#7b7d7c", { s: "" }); for(let x = -L / 2 + 4; x < L / 2; x += 11.5){ K.cyl(x, 0, d - 0.5, 0.11, y1 - 0.6, "#c3c5c4", { n: 8 }); if(K.near && Math.abs(x - (o.sign ? o.sign[0] : 0)) > (o.sign ? o.sign[2] : L * 0.5) / 2 + 0.6) K.beam([x, y1 - 0.4, d - 0.3], [x, y1 + 3.4, 0.05], 0.1, 0.1, "#c9cbca"); }
      const q = K.near ? 1 : 3; for(let x = -L / 2 + 3, j = 0; x < L / 2 - 3; x += 3.1 * q, j++){ const c = ["#3f6f9c", "#7d6a4e", "#4f7d55", "#a3a49f", "#8a4b3d", "#d3cdb8"][(j * 5 + 3) % 6]; if(j % 4 === 3) continue; if(!K.near){ K.box(x, 0, 1.3, 2.4 * q, 1.0, 1.1, c); continue; } if(j % 4 === 1){ for(let r = 0; r < 3; r++) for(let u = 0; u < 7; u++){ const X = x - 1.2 + u * 0.4, Z = 1.0 + r * 0.42, H = 0.16 + ((u * 7 + r * 3 + j) % 5) * 0.03; K.box(X, 0.22 + 0.16 * (2 - r), Z, 0.26, H, 0.26, ["#9c5b3c", "#7c4a34", "#c9c3b4"][(u + r + j) % 3], { s: "nsew" }); if((u * 3 + r + j) % 4) K.cyl(X, 0.22 + 0.16 * (2 - r) + H, Z, 0.15, 0.2, ["#56793f", "#6f8a48", "#a85a6a", "#c9a54a"][(u * 5 + r * 3 + j) % 4], { n: 5, r2: 0.06, k: "leaf" }); } for(let r = 0; r < 3; r++) K.box(x, 0, 1.0 + r * 0.42, 2.8, 0.22 + 0.16 * (2 - r), 0.42, "#8a8d8c", { k: "metal" }); }
        else { for(const Y of [0.12, 0.72, 1.32]) K.box(x, Y - 0.05, 0.75, 2.7, 0.05, 0.62, "#9da1a2", { k: "metal", s: "nsew" }); for(const X of [-1.35, 1.35]) K.box(x + X, 0, 0.75, 0.05, 1.9, 0.62, "#7f8486", { k: "metal" }); for(let r = 0; r < 3; r++) for(let u = 0; u < 5; u++){ const H = 0.28 + ((u * 5 + r * 3 + j) % 4) * 0.07; K.box(x - 1.06 + u * 0.53, 0.12 + 0.6 * r, 0.75, 0.46, H, 0.5, ["#4f6f8c", "#b8b3a4", "#7d6a4e", "#8a4b3d", "#5d7a60", "#d3cdb8", "#a9a9a5"][(u * 3 + r * 5 + j * 2) % 7]); } } }
      const s = o.sign || [0, h - 2.4, Math.min(24, L * 0.5), 2.7]; if(i !== lon[0]) return; K.sign(o.name, s[0], s[1], 0.14, s[2], s[3], 0, { fg: o.fg || "#1f5f9e", big: 1 }); if(o.sub) K.sign(o.sub, s[0] - s[2] / 2 - s[3] * 1.35, s[1], 0.14, s[3] * 2.2, s[3] * 0.95, 0, { fg: o.fg || "#1f5f9e", big: 1 }); if(K.near) for(let x = s[0] - s[2] * 0.8; x < s[0] + s[2] * 0.62; x += 1.9){ K.beam([x, h + 0.7, 0], [x, h + 1.5, 1.1], 0.06, 0.06, "#c3c5c6"); K.box(x, h + 1.4, 1.2, 0.3, 0.14, 0.3, "#e3e4e4", { s: "" }); } }); }
  // 屋上駐車場の白線と車路の壁
  const line = (x0, z0, x1, z1, y, c) => { const a = Math.atan2(z1 - z0, x1 - x0), dx = -Math.sin(a) * 0.06, dz = Math.cos(a) * 0.06; K.quad([x0 + dx, y(x0, z0), z0 + dz], [x1 + dx, y(x1, z1), z1 + dz], [x1 - dx, y(x1, z1), z1 - dz], [x0 - dx, y(x0, z0), z0 - dz], c || "#e3e3dc"); };
  const stalls = (x0, z0, x1, z1, y, deck) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, m = Math.floor(L / 2.6); for(let i = 0; i <= m; i++){ const x = x0 + ux * i * 2.6, z = z0 + uz * i * 2.6; line(x - uz * 5, z + ux * 5, x + uz * 5, z - ux * 5, y); } line(x0, z0, x0 + ux * m * 2.6, z0 + uz * m * 2.6, y); if(!deck) for(let i = 0; i < m; i++) for(const s of [-1, 1]){ const x = x0 + ux * (i + 0.5) * 2.6 - uz * 2.5 * s, z = z0 + uz * (i + 0.5) * 2.6 + ux * 2.5 * s, v = Math.sin(x * 7.3 + z * 3.9 + i) * 9431.7; if(v - Math.floor(v) < 0.48) K.car(x, z, Math.atan2(-uz * s, ux * s) * 180 / Math.PI + (v - Math.floor(v) < 0.3 ? 180 : 0)); } };
  if(K.near){ for(const s of o.deck || []) stalls(...s, () => h + 0.05, 1); for(const s of o.lots || []) stalls(...s, (x, z) => K.gy(x, z) + 0.05); }
  // 屋根の太陽光パネル [x0, z0, x1, z1, 横の数, 縦の数]
  for(const [x0, z0, x1, z1, nx, nz] of o.solar || []) for(let i = 0; i < nx; i++) for(let j = 0; j < nz; j++) K.box(x0 + (x1 - x0) * (i + 0.5) / nx, h + 0.2, z0 + (z1 - z0) * (j + 0.5) / nz, (x1 - x0) / nx - 1.1, 0.16, (z1 - z0) / nz - 1.1, "#36435a", { k: "panel" });
  if(o.pole){ const [x, z, a] = o.pole; for(const s of [-1.6, 1.6]) K.put(x, 0, z, a, () => K.cyl(s, 0, 0, 0.2, 9, "#c3c6c7", { n: 8 })); K.put(x, 0, z, a, () => { K.box(0, 8.4, 0, 6, 4, 0.7, "#e9eae8", { s: "" }); }); for(const d of [0, 180]) K.put(x, 0, z, a + d, () => K.sign((o.sub ? o.sub.replace(/\n/g, "") + "\n" : "") + o.name, 0, 10.4, 0.38, 5.6, 3.5, 0, { fg: o.fg || "#1f5f9e", big: 1 })); }
};
/* 日赤 南の別棟: 白い 3 階建てと西の平屋。窓割りは (推定) */
LmKit.def("jrcD", { make(K){
  const w = { c: "#dcdedd", k: "panel", pw: 2.4, ph: 1.3 }, S = { ...w, fh: 4.3, nf: 3, bay: 3.4, m: 0.8, ww: 2.5, wy: [1.2, 2.9], dep: 0.2, tint: "dark", fr: "silver", mu: 1, lit: 0.6 };
  K.prism([[-12.9, -6.2], [17.0, -6.5], [21.7, -6.5], [21.8, 5.5], [16.0, 5.5], [16.0, 14.7], [-11.5, 14.9], [-11.7, -3.4], [-24.2, -3.3], [-24.2, -7.8]], 0, 13, { side: S, par: 0.7, top: "#c9c7bd" }); K.prism([[-16.5, -1.2], [-11.8, -1.3], [-11.7, 15.2], [9.5, 15.0], [9.6, 19.5], [-16.4, 19.7]], 0, 4.6, { side: { ...S, fh: 4.6, nf: 1 }, par: 0.4, top: "#c3cbcf", tk: "seam" }); K.plant([[4, 2, 12, 7, 2]], 13);
} });
/* コーナン 岡山駅北店（南方）: 西の駐車場に面した高い白い壁に青い「コーナン」、波板のひさし、屋上駐車場 */
LmKit.def("konan2", { make(K){
  HomeCenter(K, { P: [[27.6, 28.1], [32.8, 22.8], [32.7, -28.2], [-15.6, -28.2], [-15.6, -20], [-24, -20], [-24, 28.2]], h: 14.6, front: [[-24, 4, 3]], name: "コーナン", sub: "ホーム\nセンター", can: 8.4, sign: [7, 11.7, 18.4, 5.4], deck: [[-8, -20, 22, -20], [-8, -4, 18, -4], [-8, 6, 18, 6], [-8, 20, 18, 20]] });
  K.box(-19.7, 14.6, 4, 8, 3.6, 44, "#dfe0dd", { k: "panel" }); K.sign("コーナン", 4, 12, 28.36, 17, 2.8, 0, { fg: "#1f5f9e", big: 1 }); K.sign("コーナン", 6, 12, -28.36, 17, 2.8, 180, { fg: "#1f5f9e", big: 1 });
  for(const [t, z, c, b] of [["薬店", 15.4, "#e9d9a0", "#234b38"], ["作業服の店", 21.6, "#e9c9a8", "#5b2a34"]]) K.sign(t, -24.16, 8.6, 4 + 24.2 - (28.2 - z), 5, 1.9, 270, { fg: c, bg: b });
} });
/* コーナン（大安寺の南、店舗は屋上が駐車場）: 正面の向きと看板の場所は (推定) */
LmKit.def("konan1", { make(K){
  HomeCenter(K, { P: [[-58, 31.5], [-58, 37], [70.6, 36.4], [70.2, -18.2], [46.2, -18.1], [35.7, -22], [1.3, -21.8], [-59.4, -20.3], [-59.8, 20.8]], h: 12, front: [[-29, -21, 6], [18.5, -21.9, 6]], name: "コーナン", sub: "ホーム\nセンター", can: 5.5, sign: [0, 10, 21, 3], deck: [[-46, -10, 60, -10], [-46, 2, 60, 2], [-46, 14, 60, 14], [20, 26, 62, 26]], lots: [[-50, -38, 24, -38], [-50, -50, 40, -50]] });
  K.box(41, 0, -25, 24, 5, 13, "#d3d2cc", { k: "panel" }); K.sign("コーナン", 40, 9.6, 36.75, 17, 2.6, 0, { fg: "#1f5f9e", big: 1 }); K.sign("コーナン", -60, 9.6, 2, 15, 2.4, 270, { fg: "#1f5f9e", big: 1 }); { const n = K.near ? 14 : 5; for(let i = 0; i < n; i++) K.box(-65, 0, 28 - 46 * (i + 0.5) / n, 8, 0.5 + 11 * (i + 0.5) / n, 46 / n, "#a9aaa5", { k: "conc" }); }
} });
/* コーナン（南区、国道のわき）: 正面の向きは (推定) */
LmKit.def("konan3", { make(K){ HomeCenter(K, { P: K.rect(-18.6, -23.9, 18.6, 23.8), h: 9, front: [[18.6, 0, 3]], name: "コーナンPRO", can: 4.5, sign: [3, 6.9, 18, 2.9], lots: [[29, 2, 29, 24]] }); K.sign("コーナン", 0, 6.8, 23.95, 16, 2.6, 0, { fg: "#1f5f9e", big: 1 }); } });
/* ホームセンタータイム 大安寺店・平井店。壁の色と看板の色は (推定) */
LmKit.def("time1", { make(K){ HomeCenter(K, { P: [[-64.8, -27.2], [30, -27], [29.7, -19.7], [65.5, -19.6], [64.8, 26.2], [-62.5, 25.2]], h: 7.6, c: "#dcd6c6", front: [[-17.4, -27.1, 4]], name: "タイム", sub: "ホーム\nセンター", fg: "#1d6b48", can: 5, sign: [6, 5.95, 15, 2.5], solar: [[-32, -24, 28, -4, 4, 1], [28, -12, 44, -4, 1, 1], [-62, 0, 60, 24, 8, 2]], lots: [[-50, -46, 14, -46], [-50, -64, 14, -64]], pole: [-60, -80, 90] }); } });
LmKit.def("time2", { make(K){ HomeCenter(K, { P: [[24.9, -22.8], [16.2, -30.9], [-30.8, -29.7], [-29.5, 17.5], [-6.9, 23.4], [0.3, 23.5], [0.1, 10.3], [24.9, 9.5], [25.2, 23], [38.9, 22.4], [38.4, -5.4], [25.3, -5.1]], h: 9.4, c: "#dcd6c6", front: [[-7.3, -30.3, 4]], name: "タイム", sub: "ホーム\nセンター", fg: "#1d6b48", can: 4.6, sign: [3, 7.1, 16, 2.8], lots: [[-24, -46, 18, -46]] }); } });
/* DCM 津高店。壁の色は (推定) */
LmKit.def("dcm1", { make(K){ HomeCenter(K, { P: [[-24.6, -33.8], [-25.2, 43.7], [30.4, 42.6], [30.7, -41.8], [-23.7, -42.1]], h: 7.2, front: [[2.6, 43.1, 4]], name: "DCM", fg: "#1c3f7c", can: 5, sign: [0, 5.85, 10, 2.2], solar: [[-2, -40, 29, 34, 2, 5]], lots: [[-24, 62, 26, 61], [-24, 80, 26, 79]] }); K.box(-29.4, 0, 4.4, 8.4, 4.6, 19.6, "#c9c6bd", { k: "panel" }); } });
/* 岡山大学病院 Ｊホール（鹿田）: 花びらのように切れ込んだ薄い白い屋根が重なり、まわりはガラス */
LmKit.def("jhall", { make(K){
  const O = [[-97.7, -22.1], [-97, -14.1], [-95.1, -13.8], [-95.5, -12], [-99.5, -1.3], [-102.5, -3], [-107.7, 6.6], [-93.5, 17.8], [-87.1, 7.7], [-84.6, 22.8], [-73.1, 20.5], [-76.6, 26.2], [-66, 30.8], [-59.8, 17.8], [-65.2, 15.2], [-57, 11], [-64.6, -5.2], [-57.3, -13.5], [-66.1, -22.4], [-77.5, -13.2], [-78.1, -21.3]].map(p => [p[0] + 82, p[1] - 4]), g = { c: "#dfe3e3", fh: 3.4, nf: 1, bay: 2.2, wy: [0.02, 3.38], dep: 0.02, tint: "clear", fr: "silver", mu: 0, use: "lobby", lit: 1 };
  K.slab(O, 3.4, 0.14, "#f0f1ef", { k: "metal" }); K.prism([[-9, -14], [9, -13], [10, 8], [-6, 9]], 0, 3.4, { side: g, top: null }); K.prism([[-5, -9], [6, -8], [6.6, 4], [-4, 5]], 3.5, 5.6, { side: { ...g, fh: 2.1, wy: [0.02, 2.08] }, top: null }); K.slab([[-8, -12], [9, -11], [9.6, 7], [-7, 8]], 5.6, 0.14, "#f3f4f2", { k: "metal" });
  for(const [x, z] of K.inset(O, -1.2)) K.cyl(x, 0, z, 0.06, 3.4, "#e3e4e3", { n: 6 });
} });
/* 岡山大学 Ｊテラス: 雲のような形の白い薄い屋根と細い柱、広い所にガラスのカフェ。屋根の形は地図のとおり、中の並びは (推定) */
LmKit.def("jterr", { make(K){
  const O = [[3.6, 28.9], [2.4, 26.1], [1.7, 21.8], [-0.1, 20.8], [-4.0, 19.8], [-6.4, 18.8], [-7.9, 16.4], [-8.1, 13.8], [-7.8, 12.2], [-6.2, 10.8], [-0.2, 6.7], [0.6, 4.2], [-0.4, 1.7], [-2.2, 0.7], [-7.9, -1.7], [-9.5, -3.2], [-10.2, -4.8], [-10.0, -7.5], [-6.3, -13.5], [-5.7, -15.4], [-5.8, -16.7], [-8.7, -22.1], [-8.9, -23.8], [-8.6, -24.8], [-6.6, -26.6], [-5.5, -26.7], [-2.6, -26.1], [-2.0, -26.3], [-0.4, -28.7], [1.4, -28.9], [2.3, -28.6], [3.7, -27.3], [3.9, -23.6], [8.3, -20.7], [9.1, -18.5], [5.2, -12.2], [4.7, -10.7], [5.2, -8.3], [8.7, -5.1], [10.2, -2.1], [9.7, 0.6], [1.9, 10.2], [1.2, 12.2], [1.5, 15.0], [7.3, 23.4], [7.8, 26.4], [5.9, 28.7]]; K.slab(O, 3.05, 0.13, "#f3f4f2", { k: "metal" });
  const g = { c: "#dfe3e3", fh: 3.0, nf: 1, bay: 2, wy: [0.02, 2.98], dep: 0.02, tint: "clear", fr: "silver", mu: 0, use: "shop", lit: 1 }; K.prism([[-7, -6.5], [-1, -9], [3.6, -7.5], [6.2, -2], [3, 0], [-3.4, -1.4]], 0, 3.05, { side: g, top: null });
  K.inset(O, -0.9).forEach(([x, z], i) => { if(i % 2 === 0) K.cyl(x, 0, z, 0.045, 3.05, "#e6e7e5", { n: 6 }); });
  if(K.near) for(const [x, z] of [[-4, 15], [-1.5, 17], [3.5, 24], [0, -20], [3, -17.5], [-3, -23]]){ K.cyl(x, 0, z, 0.04, 0.7, "#dfe0df", { n: 6 }); K.lathe(x, z, [[0.01, 0.74], [0.5, 0.74], [0.5, 0.71], [0.01, 0.71]], "#f1f2f0", { n: 14 }); for(const s of [-0.85, 0.85]) K.box(x + s, 0, z, 0.4, 0.45, 0.4, "#c9a878", { k: "wood" }); }
} });
/* 岡山大学病院の渡り廊下（正門から外来まで） */
LmKit.def("hoswalk", { make(K){
  const y = 3.6, seg = (x0, z0, x1, z1, w) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0) * 180 / Math.PI; K.put((x0 + x1) / 2, 0, (z0 + z1) / 2, a, () => { K.box(0, y, 0, L, 0.28, w, "#e3e4e2", { k: "metal", s: "" }); for(let x = -L / 2 + 1; x < L / 2; x += 5) for(const s of [-1, 1]) K.cyl(x, 0, s * (w / 2 - 0.35), 0.09, y, "#c3c6c7", { n: 6 }); }); }; seg(34, 9.8, 101, 9.8, 2.6); seg(58.4, -62, 58.4, 8.4, 2.6); seg(21, -62.4, 57, -62.4, 2.2); seg(101.6, -26, 101.6, 32, 2.2);
} });
/* 岡山県庁（前川國男、1957 年。改修後の姿）: 下は打放しの柱と赤レンガの腰壁、上は黒い枠のカーテンウォール、真ん中は柱だけの通り抜けで、北へ回廊が張り出す */
LmKit.def("kencho", { make(K){
  const con = "#aaa79f", low = { c: con, k: "conc", pw: 4.8, ph: 3.4, fh: 3.4, nf: 3, bay: 4.85, ww: 4.1, wy: [1.25, 2.95], sc: "#8c4f3a", sk: "brick", dep: 0.3, tint: "dark", fr: "white", mu: 3, tr: 0.35, lit: 0.6, fin: { w: 0.75, d: 0.55, c: con, k: "conc", far: 1 } };
  const cw = { c: "#25282d", k: "metal", fh: 3.55, nf: 5, bay: 1.62, ww: 1.3, wy: [1.0, 3.15], dep: 0.08, tint: "blue", fr: "black", mu: 0, tr: 0.35, lit: 0.6, band: { y: 0.35, h: 0.5, d: 0.06, c: "#9fa3a6" }, fin: { w: 0.16, d: 0.22, c: "#1d1f23", every: 3 } }, G = [-44.5, -20.4];
  K.prism(K.rect(-78, -10.5, G[0], 10), 0, 10.2, { side: low, top: null }); K.prism(K.rect(G[1], -10.5, 67.7, 10), 0, 10.2, { side: low, top: null });
  for(let i = 0; i <= 5; i++) for(const z of [-9.8, -3, 3.5, 9.3]) K.cyl(G[0] + (G[1] - G[0]) * i / 5, 0, z, 0.55, 10.2, con, { n: K.near ? 14 : 8 });
  K.prism(K.rect(G[0], -4.5, G[1], 6), 0, 4, { side: { c: con, k: "conc", fh: 4, bay: 3, wy: [0.05, 3.6], dep: 0.05, tint: "clear", fr: "dark", use: "lobby", lit: 1 }, top: con });
  K.slab(K.rect(-79.3, -11.9, 69, 11.4), 10.2, 0.45, "#c2bfb6", { k: "conc" }); for(const [a, b, c, d] of [[-79.3, -11.9, 69, -11.75], [-79.3, 11.25, 69, 11.4]]) K.box((a + c) / 2, 10.65, (b + d) / 2, c - a, 0.9, 0.14, "#bdbab1", { k: "louver" });
  K.prism(K.rect(-78, -10.5, 67.7, 10), 10.65, 28.4, { side: i => i === 1 || i === 3 ? { c: con, k: "conc", pw: 4, ph: 3.5 } : cw, top: "#a9a79f", under: "#7d7a74" });
  K.prism(K.rect(-76, -8, 65.5, 7.6), 28.4, 31.4, { side: { c: con, k: "conc", fh: 3, bay: 4.85, ww: 4.3, wy: [1, 2.5], dep: 0.2, tint: "dark", fr: "dark", mu: 3 }, top: null, nob: 1 }); K.slab(K.rect(-78.4, -9.6, 67.4, 9.2), 31.4, 0.4, "#b9b6ad", { k: "conc", tk: "deck" });
  K.plant([[-57, -1, 9, 7, 3.6], [-2, -2, 15, 7, 4.2], [-28, 3, 18, 5, 1.8]], 31.9); K.box(9, 31.9, -4, 4, 9.5, 4.5, "#c9c6bd", { k: "conc" }); K.box(9, 41.4, -4, 5.4, 1.6, 5.8, "#d5d2ca", { k: "conc" }); K.box(52, 31.9, 0, 22, 0.8, 19, "#9da29d", { k: "conc" }); for(const x of [-44, -40, -14]) K.cyl(x, 31.9, 0, 0.1, 9, "#c3c6c7", { n: 6 });
  K.prism(K.rect(67.7, -9.5, 76, 7.4), 0, 11.5, { side: { c: con, k: "conc", pw: 3, ph: 1.8 }, par: 0.5, top: "#a9a79f" });
  // 北へ張り出す回廊（2 階の高さ）
  { const O = [[-47.6, -38.9], [-17, -38.9], [-17, -10.5], [-23.6, -10.5], [-23.6, -32.7], [-41.4, -32.7], [-41.4, -10.5], [-47.6, -10.5]]; K.slab(O, 5.6, 0.7, "#aeaba2", { k: "conc", tk: "deck" }); const R = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); K.box((x0 + x1) / 2, 6.3, (z0 + z1) / 2, Math.abs(x1 - x0) || 0.16, 1.0, Math.abs(z1 - z0) || 0.16, "#c5c2ba", { k: "louver", s: "nsewt" }); }; R(-47.6, -38.9, -17, -38.9); R(-47.6, -38.9, -47.6, -11); R(-17, -38.9, -17, -11); R(-41.4, -32.7, -23.6, -32.7); R(-41.4, -32.7, -41.4, -11); R(-23.6, -32.7, -23.6, -11);
    for(const x of [-46.2, -39.2, -32.3, -25.4, -18.4]) for(const z of [-37.4]) K.cyl(x, 0, z, 0.42, 5.6, con, { n: 12, r2: 0.36 }); for(const x of [-46.2, -18.4]) for(const z of [-31, -24.5, -18]) K.cyl(x, 0, z, 0.42, 5.6, con, { n: 12, r2: 0.36 });
    K.flat(K.rect(-41, -32, -24, -11), 0.05, "#a2604b", { k: "tile" }); if(K.near) for(let i = 0; i < 6; i++) K.cyl(-39.5 + i * 2.9, 0, -33.6, 0.14, 0.6, "#b9b6ad", { n: 8 }); }
  // 西の庁舎（北の面は窓の無い打放し）と、南の低い議会棟
  K.prism(K.rect(-96, -8.6, -78, 62.6), 0, 22.5, { side: i => i === 2 ? [[0, 3.6, { c: con, k: "conc", fh: 3.6, bay: 6, ww: 5, wy: [0.6, 3], tint: "dark" }], [3.6, 22.5, { c: "#a5a29a", k: "conc", pw: 3.6, ph: 1.8 }]] : { c: con, k: "conc", fh: 3.75, nf: 6, bay: 4.2, m: 1.4, ww: 3.5, wy: [1, 2.8], dep: 0.3, tint: "dark", fr: "dark", mu: 2 }, par: 0.9, top: "#a09d95" }); K.plant([[-88, 10, 8, 14, 2.6], [-86, 50, 7, 9, 2]], 22.5);
  K.prism(K.rect(-76.5, 17, -39.5, 63), 0, 8.6, { side: { c: con, k: "conc", fh: 4.3, nf: 2, bay: 4.6, m: 0.8, ww: 3.9, wy: [1, 3.4], dep: 0.35, tint: "dark", fr: "white", mu: 2 }, par: 0.7, top: "#a5a29a" }); K.prism(K.rect(-67, 26, -49, 45), 8.6, 12.4, { side: { c: con, k: "conc", pw: 4, ph: 2 }, par: 0.4, top: "#d2d1cc" });
  // 東館: 黒い板の箱が柱で持ち上がり、角が開いている
  { const D = [[70.6, -26.5], [57.1, -39.2], [44.3, -25.6], [57.8, -12.9]], p = { c: "#2b2f36", k: "panel", pw: 1.1, ph: 9 }; for(const [x, z] of K.inset(D, -1.6)) K.cyl(x, 0, z, 0.7, 4, con, { n: 14 }); K.cyl(57.4, 0, -26, 0.7, 4, con, { n: 12 }); K.slab(K.inset(D, -0.3), 3.6, 0.6, "#8f8c85", { k: "conc" }); K.prism(D, 4.2, 11.8, { side: (i, a, b) => { const c = Math.min(Math.hypot(a[0] - 57.1, a[1] + 39.2), Math.hypot(b[0] - 57.1, b[1] + 39.2)) < 0.1, first = Math.hypot(a[0] - 57.1, a[1] + 39.2) < 0.1; return !c ? p : [[4.2, 5.9, p], [5.9, 9.9, { c: "#2b2f36", k: "panel", pw: 1.1, ph: 9, n: 1, fh: 4, nf: 1, m: first ? [0.05, 13] : [13, 0.05], wy: [0, 4], dep: 1.6, tint: "black", fr: "dark", mu: 0 }], [9.9, 11.8, p]]; }, par: 0.3, top: "#8d8f90" }); K.box(80, 0, -17, 17, 9.5, 13, "#a5a29a", { k: "conc" }); }
  // 玄関わきの石の館名
  K.box(-70, 0, -30, 5.2, 1.5, 0.9, "#b9b7b2", { k: "stone" }); K.sign("岡山県庁", -70, 0.85, -30.47, 4.2, 0.9, 180, { fg: "#2c2b29", serif: 1 }); K.lay(K.rect(-76, -35, -64, -27.5), "#53683a", { k: "grass", e: 0.14, cell: 4 }); K.lay(K.rect(-78, -38.5, 42, -12), "#a5664f", { k: "tile", e: 0.05, cell: 6 });
} });
/* 岡山県警察本部: 西と南の道に合わせた、角のとがった平面。各階の灰色の庇が帯になる */
LmKit.def("kenkei", { make(K){
  const P = [[-21.4, -28.2], [21.4, -26.8], [20.5, -1.8], [-20.6, 28.4], [-21.4, 28]], Q = K.inset(P, -1.9), f = 4.25, w = { c: "#c9cbcb", k: "panel", pw: 2, ph: 4.25, fh: f, nf: 12, bay: 1.9, m: 0.6, ww: 1.55, wy: [0.75, 3.0], dep: 0.1, tint: "blue", fr: "white", mu: 0, lit: 0.8 };
  K.prism(K.inset(P, -2.6), 0, 5, { side: { c: "#6f6e6b", k: "stone", pw: 1.2, ph: 0.6, fh: 5, nf: 1, bay: 4, ww: 3.4, wy: [0.2, 4.2], dep: 0.2, tint: "dark", fr: "dark", mu: 1, use: "lobby", lit: 0.8 }, top: null }); K.prism(Q, 5, 56, { side: w, top: null, under: "#8b8a87" });
  for(let i = 0; i < 12; i++) K.prism(P, 5 + f * i - 0.7, 5 + f * i + 0.65, { side: { c: "#b4b7b9", k: "metal" }, top: "#a4a6a6", tk: "deck", under: "#a7a5a1" });
  K.prism(K.inset(P, 0.2), 55, 58.4, { side: { c: "#b4b7b9", k: "metal" }, top: "#9a9994", tk: "deck", under: "#a7a5a1" }); K.prism(K.inset(P, -5.5), 58.4, 62.6, { side: { c: "#c6c7c6", k: "panel", pw: 1.5, ph: 4 }, top: "#b5b6b4" }); for(const [x, z, h] of [[-15, -22, 7], [-9, -23, 9], [-2, -22, 7], [12, -22, 10], [15, -9, 7], [-14, 10, 8]]) K.cyl(x, 58.4, z, 0.07, h + 3, "#b5b8ba", { n: 5 });
  K.box(0, 4.2, -30, 14, 0.35, 5, "#84878a", { k: "metal", s: "" }); for(const x of [-6, 6]) K.cyl(x, 0, -31.6, 0.2, 4.2, "#a5a7a7", { n: 8 }); K.sign("岡山県警察本部", 0, 3.7, -32.56, 7, 0.7, 180, { fg: "#e9e9e6" });
} });
/* 岡山県立図書館: 南の棟は、白い石の足元の上に黒い縦の板が並ぶ箱。北の棟は、ガラスの下の階と大きなひさし、赤茶のタイルの上の階 */
LmKit.def("kentosho", { make(K){
  const br = { c: "#5e4039", k: "tile" }, st = { c: "#cfcabd", k: "stone", pw: 1.6, ph: 0.8 }, fin = { c: "#37332f", k: "metal", fh: 4.1, nf: 3, bay: 1.35, ww: 0.95, wy: [0.05, 4.05], dep: 0.2, tint: "black", fr: "black", mu: 0, lit: 0.45, use: "lobby", fin: { w: 0.3, d: 0.5, c: "#4a443f", far: 1 } };
  K.prism(K.rect(-45.5, 16.5, 20.5, 31.5), 0, 5.4, { side: { ...st, fh: 5.4, nf: 1, bay: 5, wy: [0.1, 4.6], ww: 4.6, dep: 0.15, tint: "clear", fr: "dark", mu: 2, use: "lobby", lit: 1 }, top: null }); for(let i = 0; i < 14; i++) K.box(-45 + i * 5, 0, 33, 0.9, 5.4, 0.9, st.c, { k: "stone" });
  K.prism(K.rect(-46.7, 13.5, 21.5, 33.7), 5.4, 20.4, { side: i => i === 1 ? [[5.4, 19.4, br], [19.4, 20.4, st]] : [[5.4, 6.9, st], [6.9, 19.2, i === 2 ? br : fin], [19.2, 20.4, st]], par: 0.5, top: "#a7a59c", under: "#b5b1a5" }); K.slab(K.rect(-47.6, 12.8, 22.3, 34.7), 20.2, 0.35, "#d2cdc0", { k: "stone", tk: "deck" });
  K.plant([[-37, 24, 7, 9, 2], [-24, 25, 9, 8, 2.4], [-6, 25, 8, 8, 2]], 20.55); K.lathe(9, 24, [[0.4, 20.6], [0.4, 21.6], [2.4, 22.4], [2.4, 22.5], [0.01, 22.3]], "#e6e7e6", { n: 16 });
  K.prism(K.rect(-29, -21.5, 46.4, 15), 0, 12.4, { side: (i) => [[0, 1.1, st], [1.1, 12.4, { c: "#4d5350", k: "metal", fh: 3.75, nf: 3, bay: 1.7, wy: [0.04, 3.6], dep: 0.06, tint: "green", fr: "silver", mu: 0, use: "lobby", lit: 0.9, fin: { w: 0.14, d: 0.45, c: "#b9beba", far: 0 } }]], top: null }); K.slab(K.rect(-31, -24.3, 49.6, 17.4), 12.4, 0.9, "#bdbbb3", { k: "metal", tk: "seam" });
  K.prism(K.rect(-25, -17.5, 42.5, 13.4), 13.3, 20.3, { side: br, top: null, nob: 1 }); K.slab(K.rect(-26.6, -19.2, 44.2, 15), 20.3, 0.5, "#c3c6c5", { k: "metal", tk: "seam" }); K.box(8, 20.8, -2, 46, 1.5, 6.5, "#b7bab9", { k: "metal" });
  K.flat([[23, 19.4], [51.5, 19.4], [51.5, -25], [62, -25], [62, 34], [23, 34]], 0.1, "#41545a", { k: "plain" }); for(const [x, z, w, d] of [[42.5, 34.2, 39.4, 0.5], [62.2, 4.5, 0.5, 59]]) K.box(x, 0, z, w, 0.35, d, "#b9b4a7", { k: "stone" });
  K.sign("岡山県立図書館", -12, 6.15, 33.74, 9, 0.95, 0, { fg: "#4b463f", serif: 1 });
} });
/* 成通岡山ビル（ビックカメラ岡山駅前店・ホテル）: 下は斜めの目地の緑がかった板、上は明るいガラスと白い板がまばらに並ぶカーテンウォール、屋上に看板の塔 */
LmKit.def("bic", { make(K){
  const P = [[-37.8, 0.5], [-33.9, -18.2], [-24.5, -19.4], [-0.1, -18.9], [31.2, -19.6], [31.5, 2.7], [34.6, 2.7], [34.6, 7.8], [37.7, 7.8], [37.8, 19.7], [-22.3, 19.7]], hs = (i, j) => { const v = Math.sin(i * 12.99 + j * 78.23) * 43758.5; return v - Math.floor(v); };
  const up = { c: "#b4c9d2", k: "metal", fh: 3.0, nf: 6, bay: 1.05, ww: 1.0, wy: [0.04, 2.96], dep: 0.02, tint: "blue", fr: "silver", mu: 0, use: "home", lit: 0.45, skip: (i, j) => hs(i, j) < 0.27 }, lo = { c: "#8f9a94", k: "panel", pw: 2.6, ph: 1.7 }, sh = { c: "#5a5d5c", k: "stone", fh: 4.8, nf: 1, bay: 5.6, m: 0.5, ww: 5, wy: [0.05, 3.5], dep: 0.4, tint: "clear", fr: "dark", mu: 2, use: "shop", lit: 1 };
  K.prism(P, 0, 33.4, { side: (i, a, b) => { const nz = b[0] - a[0], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return nz < -0.6 * L ? [[0, 4.8, sh], [4.8, 33.4, { c: "#b9bbb8", k: "panel", pw: 3, ph: 1.6 }]] : [[0, 4.8, sh], [4.8, 14.6, lo], [14.6, 15.4, { c: "#a9b0ae", k: "metal" }], [15.4, 33.4, up]]; }, par: 0.7, pc: "#3a3d3f", top: "#b3b2ac" });
  // 斜めの目地（南と、南西の角）
  if(K.near) for(const [ax, az, bx, bz] of [[-22.3, 19.7, 37.8, 19.7], [-37.8, 0.5, -22.3, 19.7]]){ const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * 0.04, nz = ux * 0.04, m = Math.floor(L / 4.9); for(let i = 0; i < m; i++) for(const s of [0, 1]){ const u0 = (i + s) * L / m, u1 = (i + 1 - s) * L / m, p = (u, y) => [ax + ux * u + nx, y, az + uz * u + nz]; const w = 0.05; K.quad(p(u0 - w, 4.9), p(u0 + w, 4.9), p(u1 + w, 14.5), p(u1 - w, 14.5), "#cfd6d2"); } }
  K.prism(K.rect(-15, -12, -4.4, 15.5), 33.4, 51.5, { side: { c: "#dcdfe0", k: "panel", pw: 2, ph: 1.4 }, top: "#b9bab8", nob: 1 }); K.plant([[8, -6, 20, 9, 3], [24, 6, 9, 10, 2.6]], 33.4);
  K.sign("ビックカメラ", -9.7, 47.2, 15.56, 9.6, 2.7, 0, { fg: "#c8302b", big: 1 }); for(const [x, a] of [[-15.06, 270], [-4.34, 90]]) K.sign("ビックカメラ", x, 47.2, 2, 21, 4.2, a, { fg: "#c8302b", big: 1 }); K.sign("DAIWA ROYNET HOTEL", -9.7, 42.4, 15.56, 9.6, 1.1, 0, { fg: "#33383c", big: 1 });
  K.box(19, 4.8, 19.95, 7, 10.4, 0.6, "#eceeec", { k: "metal" }); K.sign("ダイワロイネット\nホテル", 19, 11.5, 20.27, 5.6, 1.8, 0, { fg: "#3a3f43" }); K.sign("ビックカメラ", -8, 8.4, 19.8, 13, 2, 0, { fg: "#c8302b", big: 1 }); K.sign("ビックカメラ", 37.85, 9, 13.7, 10, 1.8, 90, { fg: "#c8302b", big: 1 }); K.sign("ビックカメラ", -30.4, 9.4, 10.45, 13, 2.1, -51, { fg: "#c8302b", big: 1 });
  K.box(7.5, 4.4, 20.4, 59, 0.3, 1.6, "#4a4d4e", { k: "metal", s: "" });
} });
/* イコットニコット（元のドレミの街）: 銀色の横の板で包んだ大きな箱。下の階に金色の柄の板、上の端は暗い帯、屋上に白い看板の塔とフットサルのコート */
LmKit.def("icot", { make(K){
  const P = [[-55.3, -16.9], [-51.9, -19.9], [53.9, -20.1], [53.9, -13.3], [55.4, -13.3], [55.4, 20], [-35.4, 20.2], [-35.4, -6], [-45.2, -6], [-45.2, 0.5], [-55.3, 0.5]], sv = { c: "#c1c5c8", k: "louver", pitch: 0.62, fill: 0.16 };
  const sh = { c: "#6d6c69", k: "stone", fh: 5, nf: 1, bay: 7.2, m: 0.6, ww: 6.2, wy: [0.05, 3.7], dep: 0.6, tint: "clear", fr: "dark", mu: 3, use: "shop", lit: 1 }, gd = { c: "#b7a67f", k: "panel", pw: 1.2, ph: 1.2, fh: 4, nf: 1, bay: 7.2, m: 0.6, ww: 2.4, wy: [0.4, 3.4], dep: 0.1, tint: "dark", fr: "dark", mu: 1 };
  K.prism(P, 0, 30.4, { side: (i, a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); return [[0, 5, sh], [5, 9, L > 12 ? gd : sv], [9, 20.4, sv], [20.4, 23.4, { ...sv, fh: 3, nf: 1, bay: 3.6, m: 3, ww: 0.95, wy: [0.9, 2.1], dep: 0.1, tint: "dark", fr: "dark", mu: 0, lit: 0.3 }], [23.4, 27.4, sv], [27.4, 30.4, { c: "#3b3d3f", k: "metal" }]]; }, top: "#a4a5a1", par: 0.4, pc: "#33363a" });
  if(K.near) for(let i = 0; i < 26; i++){ const v = Math.sin(i * 7.7) * 4371.3, r = v - Math.floor(v), y = 10 + (i * 5 % 9) * 1.7, w = 5 + r * 14, x = -33 + r * (86 - w); K.box(x + w / 2, y, 20.3, w, 0.5, 0.3, i % 3 ? "#d3d6d8" : "#a9aeb2", { k: "metal" }); }
  K.prism(K.rect(36.9, 3.6, 47.1, 15), 30.4, 43, { side: { c: "#eceeee", k: "metal" }, top: "#d5d7d7", nob: 1 }); for(const [x, z, a, w] of [[42, 15.05, 0, 9], [42, 3.55, 180, 9], [36.85, 9.3, 270, 10], [47.15, 9.3, 90, 10]]) K.sign("ICOTNICOT", x, 38.6, z, w, 2, a, { fg: "#2f3234", big: 1 });
  K.sign("ICOTNICOT", -14, 14.4, 20.5, 13, 2.8, 0, { fg: "#f3f4f4", big: 1 }); K.box(-14, 12.4, 20.32, 13.6, 4, 0.16, "#8d9296", { k: "louver" }); for(const [t, x, c] of [["ホテル\nアベスト", 14, "#3a4a63"], ["TSUTAYA\nBOOKSTORE", 21, "#2a2a2a"], ["天満屋\nハピーズ", 28, "#b4472f"], ["本", 35, "#c9b83a"]]){ K.box(x, 15, 20.42, 4.4, 4.4, 0.2, "#e9ebea", { k: "metal" }); K.sign(t, x, 17.2, 20.55, 3.9, 2.8, 0, { fg: c }); }
  K.flat(K.rect(-8, -11.5, 34, 11), 30.5, "#53773f"); if(K.near) for(const [a, b, c, d] of [[-7, -10.4, 33, -10.3], [-7, 9.9, 33, 10], [-7, -10.4, -6.9, 10], [32.9, -10.4, 33, 10], [12.95, -10.4, 13.05, 10]]) K.flat(K.rect(a, b, c, d), 30.54, "#e6e8e2"); for(let i = 0; i <= 7; i++) for(const z of [-12, 11.6]){ K.cyl(-8.4 + i * 6.1, 30.4, z, 0.07, 5, "#b9bcbd", { n: 5 }); } for(const z of [-12, 11.6]) for(const y of [33, 35.3]) K.box(13, y, z, 43, 0.08, 0.08, "#b9bcbd"); K.plant([[-24, -8, 15, 8, 2.6], [47, -8, 10, 8, 3]], 30.4);
  K.box(10, 4.7, 20.9, 90.5, 0.35, 1.8, "#55585a", { k: "metal", s: "" }); K.box(-22, 0, 20.5, 5.2, 9, 1, "#74777a", { k: "metal" }); K.box(-22, 0, 21.02, 3.6, 3.4, 0.05, "#20262b", { k: "glass", g: [19, 2, 2, 255] });
} });
/* 第一セントラルビル 1 号館（高島屋の南どなり）: 打放しに近い石の帯と、奥まった窓の帯が 8 段 */
LmKit.def("central1", { make(K){
  const st = "#b4aea2", w = { c: st, k: "stone", pw: 1.5, ph: 2.2, fh: 3.75, nf: 8, bay: 3.2, m: [3.2, 3.2], wy: [1.7, 3.7], dep: 0.9, tint: "dark", fr: "dark", mu: 1, lit: 0.8, rc: "#8d887e" }, g = { c: "#8f8a80", k: "stone", fh: 6, nf: 1, bay: 5.2, m: 2.2, ww: 4.6, wy: [0.05, 4.3], dep: 1.1, tint: "clear", fr: "dark", mu: 2, use: "shop", lit: 1 };
  K.prism([[-39.8, -16.5], [40.8, -17.6], [41.2, 17.3], [-41.4, 16.6]], 0, 37.6, { side: i => i === 0 ? { c: "#a9a397", k: "stone", pw: 2, ph: 1.2 } : [[0, 5.4, g], [5.4, 7.6, { c: "#27324a", k: "panel", pw: 1.4, ph: 2.2 }], [7.6, 37.6, w]], par: 1, top: "#a8a59b" });
  K.box(8, 37.6, -8, 56, 2.2, 8, "#d3d3cf", { k: "panel" }); K.box(-23, 37.6, 9, 18, 3, 9, "#cbcac4", { k: "panel" }); K.sign("第一セントラルビル", -41.6, 4.9, 0, 9, 0.7, 270, { fg: "#e9e6dc" }); K.box(-41.2, 8, -14.3, 1.3, 24, 1.1, "#e9ebec", { k: "metal" }); K.box(-41.2, 8, 14.4, 1.3, 20, 1.1, "#e9ebec", { k: "metal" });
  K.sign("第一セントラルビル", -41.9, 20, -14.9, 1, 12, 180, { fg: "#2b6b9c", v: 1 });
} });
/* ちゅうぎん駅前ビル: 灰色の石の壁と、2 階から上に並ぶ縦の板、左に青いガラスの帯 */
LmKit.def("chueki", { make(K){
  const st = { c: "#a7a6a3", k: "stone", pw: 1.3, ph: 0.75 }, gl = { c: "#8f9092", k: "stone", fh: 3.85, nf: 6, bay: 2.1, ww: 1.7, wy: [0.1, 3.0], dep: 0.35, tint: "blue", fr: "silver", mu: 0, lit: 0.8, fin: { w: 0.35, d: 1.1, c: "#b4b4b2", k: "metal", far: 1 } };
  K.prism(K.rect(-15.6, -15.2, 15.7, 15.8), 0, 31, { side: i => i === 2 ? null : i === 0 ? { ...st, fh: 4.4, nf: 7, bay: 3.4, m: 1.5, ww: 2, wy: [1, 2.7], dep: 0.2, tint: "dark", fr: "dark", mu: 1 } : { ...st, fh: 4.4, nf: 7, bay: 5, m: 2, ww: 1.4, wy: [1, 2.7], dep: 0.2, tint: "dark", fr: "dark", mu: 0 }, par: 0.9, top: "#9fa09c" });
  // 北の正面（左 = 東）: 石の壁 6 m、ガラスの帯 3 m、縦の板
  K.wall(15.7, -15.2, 9.7, -15.2, 0, 31.9, st); K.wall(9.7, -15.2, 6.7, -15.2, 0, 31, { c: "#6d747a", k: "metal", fh: 3.85, nf: 8, n: 1, wy: [0.1, 3.75], dep: 0.4, tint: "blue", fr: "silver", mu: 1, lit: 0.8 }); K.wall(6.7, -15.2, -15.6, -15.2, 7.6, 30.7, gl); K.wall(6.7, -15.2, -15.6, -15.2, 0, 7.6, { ...st, fh: 3.8, nf: 2, bay: 7, ww: 5.8, wy: [0.3, 3], dep: 0.6, tint: "clear", fr: "silver", mu: 2, use: "lobby", lit: 1 }); K.wall(9.7, -15.2, -15.6, -15.2, 30.7, 31.9, st); K.box(-4.5, 30.7, -15.8, 22.4, 1.2, 1.3, "#a7a6a3", { k: "stone" }); for(const x of [6.4, -1, -8.3, -15.2]) K.box(x, 0, -15.8, 0.95, 7.7, 1.2, "#a7a6a3", { k: "stone" });
  K.box(12.6, 5, -15.5, 1.9, 12, 0.5, "#eef0f0", { k: "metal" }); K.sign("中国銀行", 12.6, 11, -15.77, 1.7, 9.5, 180, { fg: "#b52a33", v: 1, big: 1 }); K.sign("中国銀行", -4.5, 3.9, -15.95, 7, 0.75, 180, { fg: "#b52a33" }); K.plant([[4, 5, 12, 9, 3]], 31);
} });
/* 岡山ワシントンホテルプラザ: 白い壁に小さな四角い窓、下の階は灰色の石と横長の窓 */
LmKit.def("washin", { make(K){
  const st = { c: "#8c8b88", k: "stone", pw: 1.2, ph: 0.7 }, wh = { c: "#dcdddb", k: "metal", fh: 3.05, nf: 9, bay: 2.75, m: 1, ww: 1.15, wy: [1.05, 2.0], dep: 0.12, tint: "dark", fr: "silver", mu: 0, use: "home", lit: 0.6 };
  K.prism([[-25.4, -16], [23.4, -16.5], [23.5, -8.9], [25.4, -8.9], [25.5, 10.4], [15.7, 10.5], [15.7, 15.4], [8.6, 15.4], [8.6, -3.6], [-25.3, -3.2]], 0, 38.6, { side: [[0, 5, { ...st, fh: 5, nf: 1, bay: 8, m: 0.6, ww: 6.8, wy: [0.05, 3.6], dep: 0.4, tint: "clear", fr: "dark", mu: 3, use: "shop", lit: 1 }], [5, 10.4, { ...st, fh: 5.4, nf: 1, bay: 12, m: 1, ww: 10.6, wy: [1.2, 4.2], dep: 0.3, tint: "dark", fr: "white", mu: 5, lit: 0.7 }], [10.4, 11.2, st], [11.2, 38.6, wh]], par: 1.2, top: "#a9a8a3" });
  K.prism(K.rect(-25.2, -3.4, 8.8, 16.3), 0, 13, { side: { ...st, fh: 4.3, nf: 3, bay: 4.5, m: 1, ww: 2.8, wy: [1.2, 3], dep: 0.2, tint: "dark", fr: "dark" }, par: 0.6, top: "#a5a39b" });
  K.box(18, 38.6, 0, 9, 5, 12, "#cfd0ce", { k: "panel" }); for(let i = 0; i < 9; i++) K.cyl(8 + i * 1.8, 38.6, -15.6, 0.05, 6.5, "#c9cccd", { n: 5 }); for(let j = 0; j < 4; j++) K.box(15.2, 40.4 + j * 1.5, -15.6, 14.6, 0.08, 0.08, "#c9cccd");
  K.sign("WASHINGTON HOTEL PLAZA", 13, 10.05, -16.62, 13, 0.75, 180, { fg: "#e9eae8" }); K.sign("桃太郎プラザ", -3, 4.55, -16.4, 5, 0.6, 180, { fg: "#d8d9d6" }); K.sign("WASHINGTON HOTEL", 0, 36.4, -16.4, 22, 1.7, 180, { fg: "#26476d", big: 1 });
} });
/* 日本銀行岡山支店: 薄い桃色がかった花崗岩の低い段々の箱。西の道に向けて車寄せが張り出す。高さは都市モデル */
LmKit.def("nichigin", { make(K){
  const g = { c: "#cbc1b6", k: "stone", pw: 1.8, ph: 0.9 }, d = "#4a4340";
  K.prism(K.rect(-20.4, -30.3, -4.7, 30.4), 0, 6.4, { side: i => i === 3 ? [[0, 4.6, { ...g, fh: 4.6, nf: 1, bay: 4, m: 1.5, ww: 3.3, wy: [0, 4.2], dep: 2.2, tint: "black", fr: "black", mu: 1, lit: 0.3, rc: "#6b625a" }], [4.6, 5, { c: d, k: "metal" }], [5, 6.4, g]] : [[0, 6.4, g]], par: 0.7, top: "#d5d2c8", tk: "conc" });
  K.prism(K.rect(-4.7, -30.4, 20.6, 30.4), 0, 15.6, { side: i => i === 3 ? [[6.4, 8.9, g], [8.9, 11.4, { ...g, fh: 2.5, nf: 1, bay: 2.4, m: [2, 8], wy: [0.02, 2.48], dep: 0.4, tint: "black", fr: "black", mu: 0, lit: 0.4 }], [11.4, 15.6, g]] : [[0, 4.6, { ...g, fh: 4.6, nf: 1, bay: 6, m: 2, ww: 3, wy: [1.2, 3.4], dep: 0.4, tint: "dark", fr: "dark", mu: 1 }], [4.6, 15.6, g]], par: 0.8, top: "#c6c3b9", tk: "conc" });
  K.box(-4.6, 11.7, 0, 0.7, 0.5, 60.6, d, { k: "metal", s: "" }); K.prism(K.rect(-1.4, -27, 10.4, 12), 15.6, 19.8, { side: [[15.6, 16.2, { c: d, k: "metal" }], [16.2, 19.8, g]], par: 0.5, top: "#c9c6bc", nob: 1 }); K.plant([[15, -8, 7, 34, 2.4], [4, 22, 16, 10, 1.8]], 15.6);
  K.box(-26.6, 3.9, -4, 14, 2.3, 13, g.c, { k: "stone" }); K.box(-26.6, 3.7, -4, 14.4, 0.25, 13.4, d, { k: "metal" }); for(const x of [-32.4, -23]) for(const z of [-9.4, 1.4]) K.box(x, 0, z, 1.3, 3.8, 1.3, g.c, { k: "stone" }); for(const [a, b] of [[4, 26.4], [-27.4, -12.6]]) K.box(-31.7, 0, (a + b) / 2, 1.5, 1.75, b - a, "#4d6538", { k: "grass" });
  K.box(-33, 0, 14, 0.5, 1.3, 26, g.c, { k: "stone" }); K.box(-33, 0, -20, 0.5, 1.3, 16, g.c, { k: "stone" }); K.sign("日本銀行岡山支店", -33.27, 0.85, -14.5, 4, 0.5, 270, { fg: "#4b4036", serif: 1 });
} });
/* 岡山大学 情報展示室（旧陸軍の衛兵所）: 白い下見板、レンガの足元、寄棟の瓦屋根、東に出窓 */
LmKit.def("okainfo", { make(K){
  const w = { c: "#f6f5ee", k: "wood", fh: 2.7, nf: 1, bay: 2.1, m: 0.4, ww: 1.0, wy: [0.7, 2.2], dep: 0.08, tint: "dark", fr: "white", mu: 1, tr: 0.5 }; K.prism(K.rect(-2.6, -2.5, 2.7, 3.8), 0, 3.2, { side: [[0, 0.5, { c: "#7d4a3a", k: "brick" }], [0.5, 3.2, w]], top: null }); K.slab(K.rect(-3.1, -3, 3.2, 4.3), 3.15, 0.16, "#f1f0e8"); K.gable(-3.2, -3.1, 3.3, 4.4, 3.3, 1.5, "z", "#5f6468", { k: "kawara", hip: 2.9 });
  K.prism([[2.7, -1.6], [3.5, -1], [3.5, 0.9], [2.7, 1.5]], 0.5, 2.7, { side: { ...w, fh: 2.2, bay: 1.9, m: 0.05, ww: 1.7, wy: [0.5, 2] }, top: "#5f6468" }); K.box(-0.4, 0.2, -2.55, 1.0, 2.2, 0.12, "#e9e8e0", { k: "wood" }); K.box(-0.4, 2.6, -2.9, 1.7, 0.1, 0.9, "#f1f0e8", { s: "" }); K.box(-0.4, 0, -3, 1.6, 0.2, 1, "#a9a59c", { k: "stone" });
} });
/* ---- 敷地の地面 ---- 位置は航空写真で読み、色はふつうのアスファルト・土・芝で塗る（写真は貼っていない） */
const ASPH = "#5b5c5d", LINE = "#e4e4dd", oval = (cx, cz, hl, r, a, n) => { const o = [], c = Math.cos(a), s = Math.sin(a); for(let i = 0; i <= n; i++){ const t = -Math.PI / 2 + Math.PI * i / n; o.push([hl + Math.cos(t) * r, Math.sin(t) * r]); } for(let i = 0; i <= n; i++){ const t = Math.PI / 2 + Math.PI * i / n; o.push([-hl + Math.cos(t) * r, Math.sin(t) * r]); } return o.map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]); };
// 駐車場: 四角 (x0,z0)-(x1,z1)、列の z（または x）、停まっている割合
const Lot = (K, x0, z0, x1, z1, rows, ax, fill) => { const v = K.lay, P = K.rect(x0, z0, x1, z1); v(P, ASPH, { k: "asph", e: 0.05 }); if(!K.near) return; const T = (u, w) => ax === "x" ? [u, w] : [w, u], a0 = ax === "x" ? x0 : z0, a1 = ax === "x" ? x1 : z1; for(const r of rows){ for(let u = a0 + 0.6, i = 0; u < a1 - 0.4; u += 2.6, i++){ K.path([T(u, r - 5), T(u, r + 5)], 0.12, LINE, { e: 0.08, st: 5 }); if(u + 2.6 > a1 - 0.4) break; for(const s of [-1, 1]){ const h = Math.sin(u * 7.3 + r * 3.9 + s) * 9431.7, f = h - Math.floor(h); if(f < (fill || 0.55)){ const q = T(u + 1.3, r + s * 2.5); K.car(q[0], q[1], (ax === "x" ? 90 : 0) + (f < 0.25 ? 180 : 0)); } } } K.path([T(a0 + 0.6, r), T(a1 - 0.6, r)], 0.12, LINE, { e: 0.08 }); } };
// 駐車場の 1 列: a→b の両側に車室
const Row = (K, a, b, fill) => { if(!K.near) return; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = (s, w) => [a[0] + u[0] * s - u[1] * w, a[1] + u[1] * s + u[0] * w], n = Math.floor(L / 2.6), an = Math.atan2(-u[1], u[0]) * 180 / Math.PI; K.path([a, p(n * 2.6, 0)], 0.12, LINE, { e: 0.08 }); for(let i = 0; i <= n; i++){ K.path([p(i * 2.6, -5), p(i * 2.6, 5)], 0.12, LINE, { e: 0.08, st: 5 }); if(i < n) for(const s of [-1, 1]){ const h = Math.sin(a[0] * 1.3 + i * 7.3 + s) * 9431.7, f = h - Math.floor(h); if(f < (fill || 0.6)){ const q = p((i + 0.5) * 2.6, s * 2.5); K.car(q[0], q[1], an + (f < 0.3 ? 180 : 0)); } } } };
/* 岡大病院の構内の道と駐車場 */
LmKit.def("ghos", { make(K){
  const q = L => L.map(([x, y]) => [x / 2 - 235, y / 2 - 230]), v = K.lay, P = (L, w, e) => K.path(q(L), w, ASPH, { k: "asph", e: e || 0.05 });
  v(q([[512, 62], [575, 66], [645, 96], [652, 128], [640, 196], [560, 188], [528, 212], [496, 186], [504, 120]]), ASPH, { k: "asph", e: 0.05 }); v(q([[545, 88], [556, 112], [548, 160], [534, 184], [520, 176], [526, 130]]), "#5d7148", { k: "grass", e: 0.1 });
  P([[292, 20], [276, 120], [258, 250], [240, 380], [222, 500], [214, 590]], 8); P([[214, 596], [300, 612], [440, 668], [575, 694]], 7, 0.06);
  v(q([[62, 572], [208, 590], [196, 748], [44, 735]]), ASPH, { k: "asph", e: 0.05 }); for(const [a, b] of [[[96, 588], [78, 730]], [[134, 592], [116, 734]], [[172, 596], [154, 738]]]) Row(K, ...q([a, b]), 0.8);
  v(q([[548, 284], [618, 300], [606, 388], [534, 372]]), ASPH, { k: "asph", e: 0.05 }); Row(K, ...q([[560, 300], [548, 364]]), 0.75); Row(K, ...q([[596, 308], [584, 372]]), 0.75);
  v(q([[272, 462], [336, 470], [322, 536], [262, 522]]), ASPH, { k: "asph", e: 0.05 }); Row(K, ...q([[290, 478], [280, 518]]), 0.75);
} });
/* 岡山赤十字病院の駐車場 */
LmKit.def("gjrc", { make(K){
  const q = L => L.map(([x, y]) => [x / 2 - 130, y / 2 - 116]), v = K.lay, A = { k: "asph", e: 0.05 };
  v(q([[96, 142], [178, 212], [78, 378], [2, 322], [2, 240]]), ASPH, A); for(const [a, b] of [[[10, 262], [94, 166]], [[36, 288], [122, 190]], [[62, 314], [148, 214]], [[84, 346], [160, 250]]]) Row(K, ...q([a, b]), 0.75);
  v(q([[214, 2], [290, 2], [298, 26], [234, 128], [160, 74]]), ASPH, A); for(const [a, b] of [[[178, 68], [216, 12]], [[204, 86], [250, 16]], [[230, 104], [282, 24]]]) Row(K, ...q([a, b]), 0.75);
  K.path(q([[108, 92], [150, 118], [205, 180], [250, 240], [300, 285], [330, 296]]), 8, ASPH, { k: "asph", e: 0.06 });
} });
/* 岡山県総合グラウンド: 園路、れんがの広場、補助陸上競技場、テニスコート、駐車場 */
LmKit.def("gsogo", { make(K){
  const q = (L) => L.map(([x, y]) => [x / 1.7 - 390, y / 1.7 - 320]), way = "#8f8678", br = "#9a7560", v = K.lay, N = K.near;
  K.path(q([[440, 96], [448, 180], [452, 250], [466, 330], [470, 420], [478, 540], [490, 600], [520, 665], [565, 700], [640, 722], [720, 720], [800, 700], [845, 668], [874, 620], [882, 560], [872, 500], [855, 460], [842, 420], [846, 370], [852, 300], [850, 230], [846, 165]]), 8, way, { k: "asph" });
  K.path(q([[446, 164], [520, 160], [600, 156], [740, 152], [848, 152]]), 8, way, { k: "asph", e: 0.05 }); K.path(q([[880, 596], [940, 604], [1000, 636], [1060, 654], [1130, 684], [1190, 694]]), 5.5, way, { k: "asph", e: 0.05 }); K.path(q([[850, 392], [890, 402], [960, 408], [1080, 412], [1240, 404]]), 6, way, { k: "asph", e: 0.05 });
  // 北の園路（曲がった散歩道）
  K.path(q([[468, 250], [500, 215], [560, 200], [640, 208], [700, 212], [750, 195], [795, 185], [815, 205], [820, 240]]), 3, "#a89a84", { k: "asph" }); K.path(q([[490, 290], [495, 345], [540, 356], [610, 356], [650, 330], [700, 298], [780, 275], [840, 258]]), 3, "#a89a84", { k: "asph" }); K.path(q([[790, 480], [780, 520], [745, 575], [715, 615], [690, 660], [690, 700]]), 3, "#a89a84", { k: "asph" });
  // 南の駐車できる道（武道館の前）
  K.path(q([[66, 276], [150, 270], [430, 257]]), 14, ASPH, { k: "asph" }); if(N) for(let i = 0; i < 44; i++) for(const s of [-1, 1]){ const x = 90 + i * 7.6, z = 274.5 - (x - 90) * 0.051; if(x > 222 && x < 240) continue; K.path(q([[x, z + s * 11], [x, z + s * 3.2]]), 0.12, LINE, { e: 0.09, st: 5 }); const h = Math.sin(i * 7.31 + s) * 9431.7; if(h - Math.floor(h) < 0.35){ const p = q([[x + 3.8, z + s * 7.2]])[0]; K.car(p[0], p[1], s > 0 ? 0 : 180); } }
  // スタジアムの西のれんがの広場（白い帯）
  const pz = q([[930, 48], [897, 84], [872, 138], [858, 200], [857, 280], [870, 338], [900, 384], [950, 400], [1008, 402], [984, 380], [938, 318], [916, 220], [920, 130], [946, 60]]); v(pz, br, { k: "tile", e: 0.05 }); if(N) for(let y = 68; y < 396; y += 15) { const R = [[930, 48], [897, 84], [872, 138], [858, 200], [857, 280], [870, 338], [900, 384], [950, 400], [1008, 402], [984, 380], [938, 318], [916, 220], [920, 130], [946, 60]], X = []; for(let i = 0; i < R.length; i++){ const [a, b] = R[i], [c, d] = R[(i + 1) % R.length]; if((b > y) !== (d > y)) X.push(a + (c - a) * (y - b) / (d - b)); } X.sort((a, b) => a - b); if(X.length > 1 && X[1] - X[0] > 10) K.path(q([[X[0] + 3, y], [X[1] - 3, y]]), 0.45, "#c9bdae", { e: 0.13, st: 5 }); }
  v(q([[884, 706], [980, 700], [1100, 694], [1186, 690], [1230, 680], [1283, 712], [1285, 798], [1262, 780], [1190, 742], [1060, 738], [978, 754], [978, 850], [908, 850], [884, 780]]), "#8f7466", { k: "tile", e: 0.05 });
  // 補助陸上競技場
  v(q([[92, 306], [425, 288], [430, 470], [96, 490]]), "#5f7a58", { e: 0.03, cell: 10 }); v(oval(-390 + 277 / 1.7, -320 + 388 / 1.7, 50, 52, -0.055, 16), "#9b5646", { e: 0.06, cell: 8 }); v(q([[186, 330], [363, 320], [368, 440], [190, 452]]), "#56773c", { k: "grass", e: 0.09, cell: 8 }); for(let i = 1; i < 7; i++){ const O = oval(-390 + 277 / 1.7, -320 + 388 / 1.7, 50, 52 - i * 1.25, -0.055, 16); K.path([...O, O[0]], 0.12, "#e9e4dc", { e: 0.08, st: 6 }); }
  // テニスコート（砂入り人工芝）
  for(const [P, n] of [[[[270, 125], [402, 118], [408, 200], [275, 208]], 4], [[[370, 560], [442, 556], [446, 624], [374, 628]], 2], [[[368, 646], [488, 640], [491, 708], [370, 714]], 4], [[[370, 724], [492, 718], [494, 785], [372, 792]], 4]]){ v(q(P), "#a89d78", { e: 0.05 }); const [a, b, c, d] = q(P), at = (u, w) => [a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * w, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * w]; for(let i = 0; i < n; i++){ const u0 = (i + 0.16) / n, u1 = (i + 0.84) / n, w0 = 0.22, w1 = 0.78; v([at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)], "#6f8f62", { e: 0.07 }); if(N){ K.path([at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1), at(u0, w0)], 0.08, "#eeeee6", { e: 0.09 }); K.path([at((u0 + u1) / 2, w0), at((u0 + u1) / 2, w1)], 0.06, "#eeeee6", { e: 0.09 }); const e = at(u0, 0.5), f = at(u1, 0.5), y = K.gy(...e); K.beam([e[0], y + 0.5, e[1]], [f[0], y + 0.5, f[1]], 0.03, 0.95, "#3d4a44", { k: "mesh" }); } }
    if(N) for(const [e, f] of [[a, b], [b, c], [c, d], [d, a]]){ K.wall(f[0], f[1], e[0], e[1], K.gy(...e), K.gy(...e) + 3, { c: "#4d6b55", k: "mesh" }); K.wall(e[0], e[1], f[0], f[1], K.gy(...e), K.gy(...e) + 3, { c: "#4d6b55", k: "mesh" }); } }
  Lot(K, ...q([[536, 722]])[0], ...q([[650, 812]])[0], [q([[0, 740]])[0][1], q([[0, 792]])[0][1]], "x"); Lot(K, ...q([[1146, 478]])[0], ...q([[1204, 572]])[0], [q([[1163, 0]])[0][0], q([[1192, 0]])[0][0]], "z"); v(q([[1098, 512], [1140, 508], [1156, 640], [1118, 645]]), ASPH, { k: "asph", e: 0.05 });
} });
/* 岡山大学 津島キャンパスの道: イチョウ並木の道、東西と南北の構内道路、南の広場 */
LmKit.def("goka", { make(K){
  const q = L => L.map(([x, y]) => [x / 1.7 - 380, y / 1.7 - 350]), v = K.lay, P = (L, w, e) => K.path(q(L), w, ASPH, { k: "asph", e: e || 0.05 }), N = K.near;
  P([[22, 1000], [255, 999], [714, 988], [800, 988]], 5.6, 0.07);
  P([[812, 566], [810, 500], [808, 420], [806, 350]], 9, 0.06); v(K.arc(...q([[806, 325]])[0], 15, 0, 345, 23), "#8f8b80", { k: "tile", e: 0.07 }); if(N) K.path([...K.arc(...q([[806, 325]])[0], 15, 0, 360, 24)], 0.4, "#c9c5b8", { e: 0.1 });
  P([[668, 282], [800, 288], [1000, 292], [1200, 295], [1392, 296]], 7.5); P([[670, 356], [800, 354], [1000, 358], [1360, 362]], 7.5); P([[712, 60], [714, 180], [716, 290], [704, 400], [698, 488]], 6.5, 0.045); P([[986, 40], [992, 160], [992, 290]], 6, 0.045); P([[1222, 60], [1224, 180], [1224, 290]], 6, 0.045); P([[1370, 296], [1374, 420], [1374, 545]], 7, 0.045); P([[846, 516], [1000, 522], [1200, 524], [1370, 524]], 5, 0.045); v(q([[666, 490], [798, 490], [800, 520], [666, 520]]), "#93705f", { k: "tile", e: 0.05 });
  P([[212, 846], [375, 850], [560, 842], [720, 836], [800, 832]], 8, 0.06); P([[838, 836], [1000, 840], [1220, 838], [1270, 822]], 8, 0.06); P([[374, 640], [378, 760], [380, 985]], 6, 0.045); P([[540, 630], [546, 760], [548, 985]], 6, 0.045); P([[756, 856], [772, 920], [778, 985]], 8, 0.045); P([[1096, 624], [1098, 830]], 5, 0.045); P([[960, 844], [1035, 846], [1040, 985], [932, 985], [932, 925]], 5, 0.045);
  // 学生会館とマスカットユニオンのまわりの白い広場
  v(q([[848, 622], [1042, 612], [1044, 822], [856, 826]]), "#b9b3a5", { k: "tile", e: 0.04 }); if(N){ for(let x = 860; x < 1040; x += 18) K.path(q([[x, 624], [x + 2, 822]]), 0.12, "#a39c8d", { e: 0.06 }); }
  Lot(K, ...q([[388, 796]])[0], ...q([[540, 836]])[0], [q([[0, 816]])[0][1]], "x", 0.7); Lot(K, ...q([[388, 862]])[0], ...q([[444, 976]])[0], [q([[402, 0]])[0][0], q([[430, 0]])[0][0]], "z", 0.7); Lot(K, ...q([[836, 38]])[0], ...q([[916, 118]])[0], [q([[850, 0]])[0][0], q([[882, 0]])[0][0]], "z", 0.7); Lot(K, ...q([[436, 346]])[0], ...q([[514, 430]])[0], [q([[0, 362]])[0][1], q([[0, 408]])[0][1]], "x", 0.7);
} });
}
