/* 岡山の特徴的な建物 6 回目: 街の空の形を決める高い建物（駅前の再開発、グレースタワー 1・2、コア本町、ファミールタワープラザ、住友生命、ルミノ平和町、ハレクロスタワー、ライオンズタワー、アーバンビュー、大樹生命、プレミスト、ブリリア）。
   形は lmkit.js の部品だけで作り、写真や地図の絵は使わない。看板はふつうの文字。見えなかった面は (推定) と書く。 */
if(typeof LmKit !== "undefined"){
const S6L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const T6 = (pc, top, par) => ({ par: par === undefined ? 0.9 : par, pc, top: top || "#a9a69e", tk: "deck" });
/* プラウドタワー岡山（駅前町一丁目の再開発、住宅棟、31 階、高さ 114.3m、2026 年）: 濃い灰色のバルコニーの帯。南西の角のまわりが一段高く、上のふちと縦の線が金色。
   東の面は (推定) */
LmKit.def("proudT", { make(K){
  const N = K.near, dk = "#4a4c50", gd = "#cbb083", F = 3.35, y0 = 7.4, B = (nf, L, o) => ({ c: "#6b6966", k: "metal", fh: F, nf, n: Math.max(1, Math.round(L / 3.6)), m: 0.3, wy: [0.2, 2.75], dep: 0.12, tint: "dark", fr: "black", mu: 1, lit: 0.55, use: "home", bal: { d: 1.3, h: 1.05, c: "#a9a7a2", sc: "#d9d6d0", k: "glass", tint: "bronze", full: 1 }, ...(o || {}) });
  // 低い所（北と東）: 29 階ぶん。高い所（南西）: 31 階ぶん
  const lo = K.orient([[-20.5, -21.5], [20.5, -21.5], [20.5, 21], [13, 21], [13, 20.4], [-19.9, 20.4], [-19.9, -7], [-20.5, -7]]), nl = 28, nh = 30;
  K.prism(K.orient([[-20.5, -21.5], [20.5, -21.5], [20.5, 21], [12.4, 21], [12.4, -7], [-20.5, -7]]), y0, y0 + nl * F + 1.2, { side: (i, a, b) => { const L = S6L(a, b); return [[y0, y0 + nl * F, B(nl, L)], [y0 + nl * F, y0 + nl * F + 1.2, { c: dk, k: "metal" }]]; }, under: "#5a5c60", ...T6(dk, "#8f9192", 1.0) });
  { const P = K.orient([[-21, -6.4], [11.8, -6.4], [11.8, 21.5], [-21, 21.5]]), H = y0 + nh * F + 1.0; K.prism(P, y0, H, { side: (i, a, b) => { const L = S6L(a, b); return [[y0, y0 + nh * F, B(nh, L)], [y0 + nh * F, H, { c: dk, k: "metal" }]]; }, under: "#5a5c60", ...T6(dk, "#8f9192", 1.0) });
    // 金色のふちと縦の線
    for(const [x, z, w, d] of [[-4.6, 23.1, 36, 0.5], [-22.6, 7.5, 0.5, 31.8]]) K.box(x, H - 0.6, z, w, 3.0, d, gd, { k: "metal" }); K.box(-4.6, H + 2.3, 7.5, 36.4, 0.25, 31.8, "#b89d70", { k: "metal", s: "ns" });
    for(const [x, z] of [[-22.55, -7.4], [-22.55, -6.2], [12.6, 23.05], [13.8, 23.05]]) K.box(x, 5.9, z, 0.4, H - 5.9, 0.4, gd, { k: "metal" });
    K.prism(K.rect(-14, -1, 4, 13), H, H + 5.2, { side: { c: "#7b7d80", k: "louver" }, top: "#909294" }); }
  // 1、2 階: 濃い石とガラスの玄関
  K.prism(K.rect(-19.6, -20.4, 19.6, 20), 0, y0, { side: { c: "#3f4144", k: "stone", fh: y0, nf: 1, bay: 4.6, m: 0.4, wy: [0.2, 5.4], dep: 0.4, tint: "clear", fr: "black", mu: 2, tr: 0.5, lit: 0.9, use: "lobby" }, top: null });
  K.box(0, 5.9, 0, 43, 0.6, 44.6, "#3b3d40", { k: "metal", s: "d" }); for(let i = 0; i < (N ? 8 : 4); i++) for(const z of [-21.4, 21.2]) K.box(-19.6 + i * (N ? 5.6 : 13), 0, z, 0.8, 5.9, 0.8, "#5b5d60", { k: "stone" });
  K.sign("プラウドタワー岡山", -20.1, 3.4, -14, 5.5, 0.6, 270, { fg: "#e9dcc0" });
  K.lay(K.rect(-27, -30, 26, 25), "#b7b1a7", { k: "stone", e: 0.05 }); for(let i = 0; i < 7; i++) K.tree(-24.6 + i * 0.5, -22 + i * 6.6, 6.2, 1.9, {}); for(let i = 0; i < 6; i++) K.tree(-16 + i * 7, -27, 5.6, 1.8, {});
} });
/* ホテルネムス岡山と商業の棟（同じ再開発、16 階、高さ 60m、2026 年）: 下は木の天井の大きなひさしと、白い横長の壁。その上の東寄りに、格子の窓のホテルの棟。東の面は (推定) */
LmKit.def("proudH", { make(K){
  const N = K.near, wd = "#c69e72", P = K.rect(-26, -22, 26, 22), H = 22.4;
  // 1、2 階のガラスと柱
  K.prism(K.rect(-23, -20.5, 24.5, 20.5), 0, 9.2, { side: { c: "#6d6a66", k: "stone", fh: 4.6, nf: 2, bay: 4.4, m: 0.4, wy: [0.2, 4.0], dep: 0.2, tint: "clear", fr: "black", mu: 2, tr: 0.5, lit: 0.95, use: "shop" }, top: null });
  // 3〜5 階: 白い横長の壁、あいだに灰色の帯
  K.prism(P, 9.2, H, { side: (i, a, b) => [[9.2, 10.6, { c: "#c8cacb", k: "metal" }], [10.6, 14.6, { c: "#8b8e90", k: "louver" }], [14.6, 15.4, { c: "#e8e8e6", k: "metal" }], [15.4, H, i === 3 || i === 0 ? { c: "#c3c6c7", k: "rib", pitch: 0.5, fill: 0.7 } : { c: "#a3a6a8", k: "panel", pw: 4.2, ph: 3.5 }]], under: wd, ...T6("#dfe0de", "#9a9d9a", 1.0) });
  for(const y of [15.4, 18.6, H - 0.3]){ K.box(-26.05, y, 0, 0.3, 0.5, 44.4, "#f4f5f3", { k: "metal", s: "" }); K.box(0, y, 22.05, 52.2, 0.5, 0.3, "#f4f5f3", { k: "metal", s: "" }); }
  K.sign("岡山ゲートプレイス", -26.3, 19.6, -12, 11, 1.2, 270, { fg: "#4a4d50" });
  // 木の天井の大きなひさし（西の広場の上へ、斜めに張り出す）
  { const Q = K.orient([[-31.3, -24.5], [-26, -24.5], [-26, 23], [-42, 23]]); K.prism(Q, 8.4, 9.1, { side: { c: "#d5d6d5", k: "metal" }, under: wd, top: "#c4c6c6" }); K.box(0, 8.4, 24, 54, 0.7, 3.6, "#d5d6d5", { k: "metal", s: "d" });
    if(N) for(let i = 0; i < 58; i++){ const z = -24 + i * 0.81, x = -31.3 - 10.7 * (z + 24.5) / 47.5; K.beam([x + 0.3, 8.33, z], [-26, 8.33, z], 0.12, 0.16, "#b48a5e", { k: "wood" }); } for(const [x, z] of [[-31.3, -19], [-33.6, -9], [-35.8, 1], [-38.1, 11], [-40, 20]]) K.cyl(x, 0, z, 0.24, 8.4, "#d9dadb", { n: 8 }); }
  // ホテルの棟
  { const Q = K.rect(-3.6, -20.6, 25.4, 16), y1 = 24.6, nf = 10, F = 3.35, h = y1 + nf * F + 1.4; K.prism(K.inset(Q, -1.2), H, y1, { side: { c: "#6a6d70", k: "louver" }, top: null }); K.prism(Q, y1, h, { side: (i, a, b) => { const L = S6L(a, b); return [[y1, y1 + nf * F, { c: "#a5a39c", k: "conc", fh: F, nf, n: Math.round(L / 3.3), m: 0.5, ww: 2.7, wy: [0.75, 2.75], dep: 0.55, tint: "dark", fr: "black", mu: 1, lit: 0.6, use: "hotel", band: { y: 0, h: 0.4, d: 0.22, c: "#c3c1ba", far: 1 } }], [y1 + nf * F, h, { c: "#b9b7b0", k: "conc" }]]; }, under: "#8a8a86", ...T6("#c3c1ba", "#8f918f", 1.0) });
    K.plant([[8, -6, 14, 10, 3.2], [18, 8, 7, 8, 2.6]], h); K.sign("HOTEL NEMUS OKAYAMA", 10.9, h - 1.05, 16.18, 14, 1.0, 0, { fg: "#f2efe6" }); }
  K.flat([[-22, -18], [-5.5, -18], [-5.5, 2], [-22, 2]], H + 0.08, "#6f9a4a", { k: "grass" });
  K.lay(K.orient([[-30.4, -26], [-24, -26], [-24, 23.4], [-40.4, 23.4]]), "#c0b3a4", { k: "stone", e: 0.05 });
} });
/* 再開発の駐車場の棟（7 階、高さ 23m）: うすい灰色の縦の格子、1 階は店。北と東の面は (推定) */
LmKit.def("proudP", { make(K){
  const N = K.near, P = K.orient([[-16.7, -36], [-10, -43], [16.7, -43], [16.7, 43], [-16.7, 43]]), H = 22.2, lv = { c: "#b4b7b5", k: "louver", fh: 3, nf: 6 };
  K.prism(P, 0, H, { side: (i, a, b) => { const L = S6L(a, b); return [[0, 4.4, { c: "#5d5a56", k: "stone", fh: 4.4, nf: 1, n: Math.max(1, Math.round(L / 5)), m: 0.5, wy: [0.2, 3.5], dep: 0.3, tint: "clear", fr: "black", mu: 2, tr: 0.5, lit: 0.9, use: "shop" }], [4.4, H, { c: "#a9adab", k: "metal", fh: (H - 4.4) / 6, nf: 6, n: Math.max(1, Math.round(L / 5.4)), m: 0.3, wy: [1.1, 2.7], dep: 0.6, tint: "black", fr: "black", mu: 0, lit: 0.15, fin: { w: 0.35, d: 0.3, c: "#d6d8d5", every: 1, k: "metal", far: 1 }, band: { y: 0, h: 1.0, d: 0.12, c: "#cfd2cf", k: "louver", far: 1 } }]]; }, ...T6("#c9ccc9", "#8e9190", 1.1) });
  K.sign("P", -16.95, 18.2, 34, 3, 3, 270, { fg: "#ffffff", bg: "#2f5fa8", big: 1 }); K.prism(K.rect(-6, -34, 5, -24), H, H + 3.4, { side: { c: "#c4c7c5", k: "panel" }, top: "#a3a5a3" });
} });
/* グレースタワー（野田屋町、32 階、108.7m、2004 年）: ベージュの石の枠に、奥まった窓が格子に並ぶ。北東は低く、南は段々。下 3 階は濃い灰色の石。北の面は (推定) */
const GRC = "#c2b5a6", GRW = (L, nf, o) => ({ c: GRC, k: "conc", fh: 3.12, nf, n: Math.max(1, Math.round(L / 4)), m: 0.3, ww: L < 5 ? L * 0.6 : 3.3, wy: [0.9, 2.76], dep: 0.95, tint: "dark", fr: "black", mu: 1, lit: 0.5, use: "home", rc: "#b7ab9d", ...(o || {}) });
const GRB = { c: "#5d5a58", k: "stone", fh: 9.4, nf: 1, bay: 3.8, m: 0.5, ww: 2.6, wy: [0.5, 7.4], dep: 0.35, tint: "dark", fr: "black", mu: 1, lit: 0.8, use: "lobby" };
const GRT = (K, P, nf, o) => K.prism(P, 9.4, 9.4 + nf * 3.12 + 0.7, { side: (i, a, b) => { const L = S6L(a, b), y = 9.4 + nf * 3.12; return L < 1.6 ? { c: GRC, k: "conc" } : [[9.4, y, GRW(L, nf, o)], [y, y + 0.7, { c: GRC, k: "conc" }]]; }, ...T6(GRC, "#b5b0a6", 0.9) });
LmKit.def("grace1", { make(K){
  GRT(K, K.orient([[-13.9, -11.8], [0.6, -11.8], [0.6, 12.2], [-0.3, 12.2], [-0.3, 13.4], [-7.1, 13.4], [-7.1, 18.7], [-13.9, 18.7]]), 30); GRT(K, K.rect(0.6, -10.9, 13.4, 11.2), 28); GRT(K, K.rect(0.6, 11.2, 6.6, 18.7), 21); GRT(K, K.rect(6.6, 11.2, 12, 15.4), 13); GRT(K, K.rect(0.6, -19.8, 14.4, -10.9), 7);
  K.prism(K.orient([[-14.9, -12.6], [0.2, -12.6], [0.2, -20], [14.6, -20], [14.6, 15.8], [7.4, 15.8], [7.4, 19.7], [-14.9, 19.7]]), 0, 9.4, { side: (i, a, b) => S6L(a, b) > 3 ? GRB : { c: "#5d5a58", k: "stone" }, ...T6("#6b6865", "#a29c92", 0.8) });
  K.prism(K.rect(-10, -7, -2, 6), 103.7, 108, { side: { c: "#cfc4b6", k: "conc" }, ...T6(GRC, "#b5b0a6", 0.4) }); K.plant([[7, 0, 7, 9, 2.6]], 97.5); K.sign("GRACE TOWER", -4, 8.4, 19.86, 7, 0.7, 0, { fg: "#e8e0d2", serif: 1 });
  K.box(-4, 3.6, 21, 6, 0.4, 2.6, "#4c4a48", { k: "metal", s: "d" });
} });
/* グレースタワー 2（29 階、100m、2006 年）: 東の角に、下から上まで青いガラスの出窓。南西は 12 階、北は 19 階で低くなる */
LmKit.def("grace2", { make(K){
  GRT(K, K.orient([[-13.4, -9.7], [13.5, -9.7], [13.5, -1.8], [13.5, 2.6], [5.4, 2.6], [5.4, 5.4], [-13.4, 5.4]]), 29); GRT(K, K.rect(-9.7, 5.4, -1.5, 13.2), 11); GRT(K, K.rect(-13.4, 5.4, -9.7, 9.8), 8); GRT(K, K.rect(4.1, -16.3, 13.5, -9.7), 18);
  K.prism(K.orient([[-14, -10.4], [3.4, -10.4], [3.4, -17], [14.2, -17], [14.2, 3.4], [6.2, 3.4], [6.2, 6.2], [-0.8, 6.2], [-0.8, 14.3], [-11.7, 14.3], [-14, 14.3]]), 0, 9.4, { side: (i, a, b) => S6L(a, b) > 3 ? GRB : { c: "#5d5a58", k: "stone" }, ...T6("#6b6865", "#a29c92", 0.8) });
  // 角のガラスの出窓
  K.prism(K.rect(12.6, 0.2, 13.85, 3.4), 9.4, 9.4 + 29 * 3.12, { side: { c: "#c9d2d6", k: "metal", fh: 3.12, nf: 29, n: 1, m: 0.1, wy: [0.35, 2.95], dep: 0.05, tint: "dark", fr: "silver", mu: 1, lit: 0.5, use: "home" }, top: GRC });
  K.prism(K.rect(-8, -6, 1, 2), 100.6, 104, { side: { c: "#cfc4b6", k: "conc" }, ...T6(GRC, "#b5b0a6", 0.4) }); K.lay(K.rect(-16, -18.4, 15.6, 17.4), "#a39c93", { k: "stone", e: 0.05 }); K.sign("GRACE TOWER II", -6.2, 8.4, 14.46, 7, 0.7, 0, { fg: "#e8e0d2", serif: 1 });
} });
/* コア本町（23 階、82.3m、2002 年）: 下 3 階は、角の丸い桃色の帯の店。その上に、南と北が格子、東が横に張り出すバルコニーの塔。西の面は (推定) */
LmKit.def("core", { make(K){
  const N = K.near, c = "#d9c5a6", pk = "#c79c85", w = { c, k: "tile" }, F = 3.15, y0 = 17, G = (L, nf) => ({ ...w, fh: F, nf, n: Math.max(1, Math.round(L / 3.7)), m: 0.5, ww: 2.7, wy: [1.0, 2.7], dep: 0.9, tint: "dark", fr: "white", mu: 1, lit: 0.55, use: "home", rc: "#bca384" }), BL = (L, nf) => ({ ...w, fh: F, nf, n: Math.max(1, Math.round(L / 3.4)), m: 0.4, ww: 2.6, wy: [0.1, 2.3], dep: 0.1, tint: "dark", fr: "white", mu: 1, lit: 0.55, use: "home", bal: { d: 1.5, h: 1.1, c: "#d8c0a2", k: "tile", full: 1 } });
  const tw = (P, nf) => { const h = y0 + nf * F; K.prism(P, y0 - 4, h + 0.9, { side: (i, a, b) => { const L = S6L(a, b), e = Math.abs(a[0] - b[0]) < 0.1 && a[0] > 0 || Math.abs(a[0] - b[0]) < 0.1 && b[0] > 5; return [[y0 - 4, y0, w], [y0, h, L < 2.5 ? w : e ? BL(L, nf) : Math.abs(a[0] - b[0]) < 0.1 ? { ...w, fh: F, nf, n: 1, m: L * 0.4, ww: 1.1, wy: [1.0, 2.2], dep: 0.12, tint: "dark", fr: "white", mu: 0, lit: 0.4 } : G(L, nf)], [h, h + 0.9, w]]; }, ...T6(c, "#b3a793", 0.9) }); return h; };
  const h = tw(K.orient([[-19.3, -5.2], [-9.5, -7.6], [7.2, -7.6], [7.2, 8.1], [-19.3, 8.1]]), 20); tw(K.rect(7.2, -4, 13.6, 8.1), 17); K.prism(K.rect(-12, -5.5, -3, 3), h, h + 3.4, { side: w, ...T6(c, "#b3a793", 0.4) });
  // 段々の低い所と、店の 3 階
  K.prism(K.rect(7.2, -10.4, 17.6, -4), 12, 21, { side: (i, a, b) => ({ ...w, fh: 3, nf: 3, n: Math.max(1, Math.round(S6L(a, b) / 3.4)), m: 0.4, ww: 2.5, wy: [0.1, 2.2], dep: 0.1, tint: "dark", fr: "white", mu: 1, lit: 0.5, use: "home", bal: { d: 1.0, h: 1.0, c: pk, k: "tile" } }), ...T6(pk, "#b3a793", 0.8) }); K.prism(K.rect(-28.7, -7.6, -19.3, 8), 12, 17.5, { side: w, ...T6(c, "#b3a793", 0.8) });
  { const P = K.orient([[-28.7, -11.7], [-26.8, -13.5], [24.6, -13.5], [28.8, -9.3], [28.8, 0.6], [11.2, 0.7], [11.2, 13.6], [-28.7, 13.6]]), I = K.inset(P, -2.2), bk = { c: "#75665f", k: "tile", fh: 4.1, nf: 3, bay: 4.4, m: 0.6, ww: 3, wy: [0.8, 3.2], dep: 0.2, tint: "dark", fr: "black", mu: 3, lit: 0.5, use: "office" };
    K.prism(P, 0, 12.6, { side: (i, a, b) => { const z = (a[1] + b[1]) / 2, x = (a[0] + b[0]) / 2; return z < -9 && x > -20 || x > 26 ? null : bk; }, ...T6(pk, "#b9a28f", 0.9) }); K.prism(I, 0, 12.4, { side: { c: "#7f6a5e", k: "tile", fh: 4.1, nf: 3, bay: 4, m: 0.4, wy: [0.2, 3.4], dep: 0.1, tint: "clear", fr: "black", mu: 2, tr: 0.45, lit: 0.95, use: "shop" }, top: null });
    for(const y of [3.7, 7.8, 11.6]){ K.prism(P, y, y + 0.95, { side: (i, a, b) => { const z = (a[1] + b[1]) / 2, x = (a[0] + b[0]) / 2; return z < -9 && x > -20 || x > 26 ? { c: pk, k: "tile" } : null; }, top: "#b9a28f", under: "#d8b9a5" }); } for(const [x, z] of [[-24, -12.6], [-14, -12.6], [-4, -12.6], [6, -12.6], [16, -12.6], [24, -12.4], [27.8, -8.6], [27.8, 0]]) K.cyl(x, 0, z, 0.42, 12, "#a9b3b2", { n: N ? 10 : 6 }); }
  K.sign("コア本町", 26.75, 9.1, -11.5, 4, 0.6, 135, { fg: "#5a3d33" });
} });
/* ファミールタワープラザ岡山（国体町、29 階、1996 年）: 四角い塔のまわり全部に白いバルコニーの帯。角と真ん中が少し張り出す。足もとは斜めの柱の吹き抜け */
LmKit.def("famil", { make(K){
  const N = K.near, c = "#cfcdc7", P = K.orient([[19.7, 15.8], [18.9, 15.9], [18.9, 19.6], [2.4, 19.7], [2.3, 22.2], [-1.8, 22.3], [-1.8, 19.8], [-15.7, 19.7], [-15.8, 19.2], [-19, 18.9], [-19.1, 16.1], [-19.9, 16], [-20, -15.6], [-19.2, -15.7], [-19.1, -18.7], [-15.4, -18.8], [-15.4, -19.7], [16.2, -19.7], [16.2, -18.9], [19, -18.9], [19.1, -16], [19.7, -15.9]]), y0 = 8.2, F = 2.86, nf = 28, h = y0 + nf * F;
  K.prism(P, y0, h, { side: (i, a, b) => { const L = S6L(a, b); return { c: "#b9b8b3", k: "conc", fh: F, nf, n: Math.max(1, Math.round(L / 3.6)), m: L < 2 ? 0.1 : 0.3, wy: L < 1.2 ? undefined : [0.1, 2.25], dep: 0.1, tint: "dark", fr: "silver", mu: 1, lit: 0.55, use: "home", bal: { d: 1.35, h: 1.12, c, k: "conc", sc: "#dedcd6", full: 1, t: 0.25 } }; }, under: "#c2c0ba", ...T6(c, "#a8a69f", 1.2) });
  K.prism(K.inset(P, 1.4), h - 0.3, h + 0.5, { side: { c, k: "conc" }, top: null }); K.prism(K.rect(-9, -9, 9, 9), h, h + 5.2, { side: { c: "#bdbbb5", k: "conc" }, ...T6(c, "#a8a69f", 0.5) });
  // 足もと
  K.prism(K.rect(-13, -13, 13, 13), 0, y0, { side: { c: "#a5a39d", k: "conc", fh: y0, nf: 1, bay: 5, m: 1, wy: [0.2, 4.2], dep: 0.2, tint: "dark", fr: "silver", mu: 2, lit: 0.9, use: "lobby" }, top: null });
  for(let i = 0; i < 6; i++){ const u = -16.5 + i * 6.6; for(const s of [-1, 1]){ K.beam([u, 0, s * 18.6], [u, y0 - 0.4, s * 16.4], 1.1, 1.5, c, { k: "conc" }); K.beam([s * 18.6, 0, u], [s * 16.4, y0 - 0.4, u], 1.5, 1.1, c, { k: "conc" }); } }
  K.lay(K.rect(-23.4, -28, 30, 30), "#8a9a62", { k: "grass", e: 0.04, cell: 5 }); for(const [x, z, t] of [[-14, -26, 6.5], [4, -26, 7], [-19, 27, 6.5], [26, -22, 7.5], [27, 8, 8], [24, 26, 7], [-8, 27, 7], [10, 27, 6.5]]) K.tree(x, z, t, t * 0.36, {});
} });
/* 住友生命岡山ビル（柳町、21 階、75.3m、1977 年）: うすい茶色の石の箱。細い縦の柱のあいだに窓。上と角は窓の無い石。1 階は大きなアーチの玄関 */
LmKit.def("sumitomo", { make(K){
  const N = K.near, c = "#cbb594", w = { c, k: "stone", pw: 1.8, ph: 1.2 }, H = 75.2, y0 = 6.6, y1 = 70.6, nf = 17, P = K.rect(-13, -14.3, 13, 14.4);
  K.prism(P, 0, H, { side: (i, a, b) => { const L = S6L(a, b); return [[0, y0, { ...w, fh: y0, nf: 1, n: 5, m: 3, ww: 2.4, wy: [0.2, 4.6], dep: 0.8, tint: "dark", fr: "black", mu: 1, lit: 0.9, use: "lobby" }], [y0, y1, { ...w, fh: (y1 - y0) / nf, nf, n: i % 2 ? 9 : 8, m: 2.1, ww: i % 2 ? 1.85 : 1.9, wy: [0.35, 3.55], dep: 0.45, sc: "#5a5f61", sk: null, tint: "dark", fr: "black", mu: 0, lit: 0.5, use: "office", fin: { w: 0.75, d: 0.3, c: "#d3be9e", every: 1, k: "stone", far: 1 } }], [y1, H, w]]; }, ...T6(c, "#b7b3aa", 1.0) });
  K.plant([[-3, 2, 12, 14, 3.4], [6, -6, 7, 8, 2.6]], H); K.sign("住友生命岡山ビル", -13.18, 5.6, 6.5, 6.5, 0.7, 270, { fg: "#3a332a" });
  // 玄関のアーチ
  for(const [x, z, a] of [[-13.1, 0, 270], [0, 14.5, 0]]) K.put(x, 0, z, a === 270 ? -90 : 0, () => { const n = N ? 12 : 6; for(let i = 0; i < n; i++){ const A = t => [4.6 * Math.cos(t * Math.PI), 1.4 + 3.8 * Math.sin(t * Math.PI), 0.35]; K.beam(A(i / n), A((i + 1) / n), 0.7, 0.8, "#d8c6a8", { k: "stone" }); } });
  K.lay(K.rect(-17, -18, 17, 19), "#b9b2a4", { k: "stone", e: 0.05 }); for(let i = 0; i < 5; i++) K.tree(-15.6, -13 + i * 6.4, 6, 1.9, {});
} });
/* 辺を等分した多角形（1 つの面を、窓の列とバルコニーの列に分けるため） */
const S6C = (x0, z0, x1, z1, n) => { const Q = [], c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; c.forEach((a, i) => { const b = c[(i + 1) % 4]; for(let k = 0; k < n; k++) Q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); return Q; };
/* ルミノ平和町（平和町 1-1、20 階、78.5m、2009 年）: 北東に窓の無い白い板のような塔。その西に、白い枠とバルコニー、北西の角は張り出した窓。下 5 階は縦の線のガラス。南は 11 階ぶんで低い。東と南の面は (推定) */
LmKit.def("lumino", { make(K){
  const N = K.near, c = "#dcdeda", w = { c, k: "panel", pw: 3.6, ph: 3.15 }, F = 3.06, B = (L, nf, o) => ({ c: "#d3d5d2", k: "conc", fh: F, nf, n: Math.max(1, Math.round(L / 4.6)), m: 0.35, wy: [0.1, 2.35], dep: 0.1, tint: "dark", fr: "silver", mu: 2, lit: 0.55, use: "home", bal: { d: 1.2, h: 1.1, c: "#e3e4e1", k: "conc", full: 1, sep: 1 }, ...(o || {}) }), G = (L, nf) => ({ ...w, fh: F, nf, n: Math.max(1, Math.round(L / 4)), m: 0.6, ww: 1.7, wy: [0.8, 2.3], dep: 0.12, tint: "dark", fr: "silver", mu: 1, lit: 0.5, use: "home" });
  // 主な塔（下の店の上から 16 階ぶん）
  { const y = 24, nf = 16, h = y + nf * F; K.prism(K.orient([[-17, -7], [18.6, -7], [18.6, 9.2], [-17, 9.2]]), y, h + 0.6, { side: (i, a, b) => { const L = S6L(a, b); return [[y, h, i % 2 ? (b[0] > 0 ? G(L, nf) : B(L, nf, { n: 3 })) : B(L, nf)], [h, h + 0.6, w]]; }, ...T6(c, "#b9b9b2", 0.9) });
    for(const x of [-18.3]) for(const z of [-7, 1.2, 9.2]) K.box(x, y, z, 1.6, h - y + 0.6, 0.5, c, { k: "conc" }); }
  // 北西の、角の丸い張り出し
  for(const Q of [[[-16.2, -7], [-15.2, -11.6], [-12.6, -13.2], [-10.4, -12.2], [-10.2, -7]], [[-9.8, -7], [-9.6, -12.4], [-7.4, -13.8], [-5, -13], [-4.8, -7]]]){ const nf = 12, h = 24 + nf * F; K.prism(K.orient(Q), 24, h + 1.0, { side: (i, a, b) => { const L = S6L(a, b); return [[24, h, { c: "#cfd2d0", k: "conc", fh: F, nf, n: Math.max(1, Math.round(L / 2.8)), m: 0.12, wy: [0.95, 2.7], dep: 0.06, tint: "dark", fr: "silver", mu: 1, lit: 0.55, use: "home", band: { y: 0, h: 0.95, d: 0.3, c: "#e6e7e4", k: "conc", far: 1 } }], [h, h + 1.0, w]]; }, ...T6(c, "#b9b9b2", 0.8) }); K.box(Q[2][0], 24, Q[2][1], 0.5, nf * F + 1, 0.5, c, { k: "conc" }); }
  // 白い板の塔
  K.prism(K.rect(6, -15.8, 15.4, -6.6), 24, 77, { side: w, ...T6(c, "#c3c3bd", 0.6) }); K.sign("LUMINO", 5.85, 73, -11.2, 6.6, 1.5, 270, { fg: "#5b6672" }); K.sign("LUMINO", 10.7, 73, -15.95, 7, 1.6, 180, { fg: "#5b6672" });
  K.prism(K.rect(-4.8, -13.4, 6, -7), 24, 24 + 14 * F, { side: (i, a, b) => i === 2 ? B(10.8, 14, { n: 3 }) : null, ...T6(c, "#b9b9b2", 0.5) });
  // 南の低い棟
  for(const [x0, x1] of [[-17.2, -0.8], [5.4, 15.8]]) K.prism(K.rect(x0, 9.2, x1, 16), 24, 24 + 7.5 * F, { side: (i, a, b) => i === 2 ? null : B(S6L(a, b), 7, { fh: 7.5 * F / 7 }), ...T6(c, "#b9b9b2", 0.9) });
  // 下の 5 階
  { const P = K.orient([[-19.2, -5.8], [-17.6, -10.4], [-14.6, -14], [-10.4, -16], [5.6, -16], [5.6, -16.4], [16, -16.4], [18.6, -10], [18.6, 16], [-19.2, 16]]); K.prism(P, 5, 23, { side: (i, a, b) => { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, L = S6L(a, b); return x > 6 && z < -10 ? { ...w, fh: 4.5, nf: 4, n: 1, m: L * 0.4, ww: 1, wy: [1.2, 2.8], dep: 0.1, tint: "dark", fr: "silver", mu: 0, lit: 0.4 } : { c: "#b9bfbf", k: "metal", fh: 4.5, nf: 4, n: Math.max(1, Math.round(L / 2.4)), m: 0.1, wy: [0.5, 4.2], dep: 0.1, tint: "clear", fr: "silver", mu: 1, tr: 0.75, lit: 0.7, use: "office", fin: { w: 0.14, d: 0.5, c: "#d5d9d8", every: 1, k: "metal", far: 1 } }; }, under: "#9ea2a1", ...T6("#c9ccca", "#b5b5ae", 1.2) });
    K.prism(P, 0, 5, { side: (i, a, b) => ({ c: "#8d9191", k: "stone", fh: 5, nf: 1, n: Math.max(1, Math.round(S6L(a, b) / 4)), m: 0.3, wy: [0.2, 4], dep: 0.3, tint: "clear", fr: "silver", mu: 2, tr: 0.5, lit: 0.95, use: "shop" }), top: null }); }
  K.sign("ルミノ平和町", -6, 4.55, -16.2, 5, 0.6, 180, { fg: "#ffffff" });
} });
/* ハレクロスタワー（21 階、77.9m、2019 年）: 肌色の枠の塔。どの面も、両はしが窓、真ん中 2 列がバルコニー。下は濃い茶色の石。北西の低い棟は、内がわへ丸くへこんだガラスの帯と屋上の庭。南と東の面は (推定) */
LmKit.def("hale", { make(K){
  const N = K.near, c = "#cbbfb2", dk = "#4f4844", F = 3.27, y0 = 13.6, nf = 17, h = y0 + nf * F, P = S6C(-15.9, -19.2, 17.2, 16.8, 4), w = { c, k: "tile" };
  const W = (o) => ({ ...w, fh: F, nf, n: 2, m: 1.1, ww: 2.7, wy: [0.62, 2.72], dep: 0.35, tint: "dark", fr: "black", mu: 3, lit: 0.55, use: "home", ...(o || {}) }), B = { ...w, fh: F, nf, n: 1, m: 0.75, wy: [0.12, 2.72], dep: 1.1, tint: "dark", fr: "black", mu: 4, lit: 0.55, use: "home", rc: "#a99c90", bal: { d: 0.12, h: 1.2, c: "#c3cfcd", k: "glass", tint: "frost", full: 1 } };
  K.prism(P, 8.6, h, { side: (i, a, b) => { const k = i % 4, bd = Math.floor(i / 4) === 2 ? 3 : 0; return [[8.6, y0, { c: dk, k: "stone" }], [y0, h, k === 0 || k === 3 ? W() : B]]; }, top: "#b9b1a6" });
  // いちばん上の 1 階: 角は屋根つきのテラス
  K.prism(K.orient([[-15.9, -11.5], [-8, -11.5], [-8, -19.2], [9.6, -19.2], [9.6, -11.5], [17.2, -11.5], [17.2, 9.2], [9.6, 9.2], [9.6, 16.8], [-8, 16.8], [-8, 9.2], [-15.9, 9.2]]), h, h + 3.6, { side: (i, a, b) => ({ ...w, fh: 3.6, nf: 1, n: Math.max(1, Math.round(S6L(a, b) / 4.2)), m: 0.6, wy: [0.6, 2.8], dep: 0.3, tint: "dark", fr: "black", mu: 3, lit: 0.5, use: "home" }), top: null });
  for(const [x, z] of [[-15.6, -18.9], [16.9, -18.9], [16.9, 16.5], [-15.6, 16.5]]){ K.box(x, h, z, 0.7, 3.4, 0.7, "#c98a2e", { k: "metal" }); } K.box(0.65, h + 3.2, -1.2, 33.4, 0.75, 36.3, c, { k: "tile", s: "" });
  K.lay && K.flat(K.rect(-15.4, -18.7, 16.7, 16.3), h + 3.98, "#b5b1a7", { k: "deck" }); K.prism(K.rect(2.2, -4.6, 9.8, 1.2), h + 4, h + 8.6, { side: w, ...T6(c, "#b5b1a7", 0.4) }); for(const x of [-3, 0.6]) K.box(x, h + 4, -1.6, 0.8, 3.2, 5, c, { k: "tile" }); K.box(-0.8, h + 6.6, -1.6, 5.2, 0.8, 5, c, { k: "tile", s: "" }); K.plant([[-9, -8, 6, 8, 1.6], [-8, 7, 8, 6, 1.6], [11, 7, 6, 8, 1.6]], h + 4);
  // 塔の足もと
  K.prism(K.rect(-15.9, -19.2, 17.2, 16.8), 0, 8.6, { side: { c: dk, k: "stone", fh: 4.3, nf: 2, bay: 4.2, m: 0.4, wy: [0.3, 3.7], dep: 0.25, tint: "clear", fr: "black", mu: 2, tr: 0.45, lit: 0.95, use: "shop" }, top: null });
  // 北西の、丸くへこんだ低い棟
  { const Q = K.orient([[-15.9, -19], [-17.6, -16], [-20.2, -11.6], [-23.4, -7.6], [-26.6, -4.2], [-30, -1.4], [-33.8, 1.6], [-34.7, 3.6], [-34.7, 8.8], [-23, 9.6], [-15.9, 9.6]]), cv = (a, b) => (a[0] + b[0]) / 2 < -16 && (a[1] + b[1]) / 2 < 2; K.prism(Q, 4.6, 12.4, { side: (i, a, b) => cv(a, b) ? [[4.6, 6.2, { c: dk, k: "stone" }], [6.2, 10.4, { c: "#6d6660", k: "metal", fh: 4.2, nf: 1, n: Math.max(1, Math.round(S6L(a, b) / 1.5)), m: 0.05, wy: [0.1, 4.0], dep: 0.1, tint: "green", fr: "black", mu: 1, lit: 0.8, use: "office", fin: { w: 0.16, d: 0.55, c: "#a79c90", every: 1, k: "metal", far: 1 } }], [10.4, 12.4, { c: "#6d625b", k: "stone" }]] : { c: "#6d625b", k: "stone" }, under: "#b9aea2", ...T6("#6d625b", "#8c8578", 1.0) });
    K.prism(K.orient([[-15.9, -13], [-18.8, -8.6], [-22.2, -4.6], [-26, -1.2], [-30, 2], [-30.4, 8.2], [-15.9, 8.8]]), 0, 4.6, { side: { c: "#7a6f67", k: "stone", fh: 4.6, nf: 1, bay: 3.2, m: 0.2, wy: [0.1, 4.0], dep: 0.1, tint: "clear", fr: "black", mu: 1, tr: 0.5, lit: 0.95, use: "lobby" }, top: null });
    for(const [x, z] of [[-18.6, -12.6], [-22, -7.8], [-26, -3.4], [-30.4, 0.4], [-33.2, 3.8]]) K.cyl(x, 0, z, 0.42, 4.6, "#6d625b", { n: N ? 10 : 6 });
    for(const [x, z, r] of [[-19.4, -7.4, 1.5], [-22.4, -3.4, 1.7], [-25.6, -0.4, 1.4], [-29, 3, 1.6], [-19, -1.6, 1.8], [-24, 4.4, 1.7], [-19.4, 5, 1.5]]) K.tree(x, z, 3.4, r, { y: 12.4 }); K.sign("HARE CROSS TOWER", -34.86, 9.6, 6.2, 4.4, 0.5, 270, { fg: "#e8e0d2", serif: 1 }); }
  K.prism(K.rect(-34.6, 9.6, -21.4, 18), 0, 17, { side: { c: "#77706a", k: "tile", fh: 4.2, nf: 4, bay: 3.4, m: 0.8, ww: 1.8, wy: [0.8, 2.8], dep: 0.12, tint: "dark", fr: "black", mu: 1, lit: 0.5 }, ...T6("#77706a", "#a29c92", 0.8) });
  K.lay(K.orient([[18.4, -20.6], [18.4, 18.4], [-35.6, 18.8], [-37, 9], [-36.8, 0.6], [-19.4, -20.6]]), "#a39c93", { k: "stone", e: 0.05 });
  // 機械の駐車場の塔
  for(const [x, z, wd, d, H] of [[-27.6, 15, 7, 8.6, 44], [-19, 13.4, 5.6, 6.4, 40]]) K.prism(K.rect(x - wd / 2, z - d / 2, x + wd / 2, z + d / 2), 0, H, { side: { c: "#c9d3d0", k: "panel", pw: 1, ph: 6 }, ...T6("#d6dedb", "#c2c8c5", 0.3) });
} });
/* ライオンズタワー岡山表町（表町 1-1、23 階、78.9m、2007 年）: 上の 4 階は深い緑、下は水色と紺。角と真ん中に、角の丸いバルコニーの列。南と東の面は (推定) */
LmKit.def("ltow", { make(K){
  const N = K.near, F = 3.16, y0 = 5.4, nf = 22, h = y0 + nf * F, g = "#3f6964", lb = "#9db2bd", nv = "#34456a", rs = "#bfb6b5", P = S6C(-10.6, -15.2, 11.6, 15.2, 5), up = 4 * F, w = (c, L, o) => ({ c, k: "tile", fh: F, n: Math.max(1, Math.round(L / 2.4)), m: 0.7, ww: 1.3, wy: [0.95, 2.15], dep: 0.1, tint: "dark", fr: "silver", mu: 1, lit: 0.5, use: "home", ...(o || {}) }), b = (c, L) => ({ c: "#6f7a82", k: "conc", fh: F, n: 1, m: 0.15, wy: [0.1, 2.4], dep: 0.1, tint: "dark", fr: "silver", mu: 3, lit: 0.55, use: "home", bal: { d: 1.35, h: 1.12, c, k: "tile", full: 1 } });
  K.prism(P, y0, h, { side: (i, a, q) => { const L = S6L(a, q), k = i % 5, wide = Math.floor(i / 5) % 2 === 1, yb = h - up, st = (c, d) => (wide ? k === 1 || k === 3 : k === 1 || k === 2 || k === 3) ? b(d, L) : w(c, L); const lo = wide ? [nv, rs, lb, "#a9bac2", lb][k] : [nv, "#8fa4b4", "#8fa4b4", "#8fa4b4", nv][k], bl = wide ? rs : "#a3b0bb"; return [[y0, yb, { ...st(lo, bl), nf: nf - 4 }], [yb, h, { ...st(g, "#6d8d87"), nf: 4 }]]; }, under: "#8a8f92", top: null });
  K.prism(K.rect(-11.2, -15.8, 12.2, 15.8), h, h + 0.5, { side: { c: "#c9cdca", k: "metal" }, under: "#b9bdba", ...T6("#c9cdca", "#b4b4ab", 0.5) }); K.prism(K.rect(-8.4, -3.4, 2.2, 1.4), h + 0.5, h + 4.6, { side: { c: "#8f9694", k: "conc" }, ...T6("#8f9694", "#b4b4ab", 0.3) }); K.plant([[5, -3, 5, 7, 2.4]], h + 0.5);
  K.prism(K.rect(-10, -14.6, 11, 14.6), 0, y0, { side: { c: "#5d5a5c", k: "stone", fh: y0, nf: 1, bay: 4.2, m: 0.5, wy: [0.2, 4], dep: 0.3, tint: "clear", fr: "black", mu: 2, tr: 0.45, lit: 0.9, use: "lobby" }, top: null }); K.sign("ライオンズタワー岡山表町", 0.5, 4.9, -14.85, 8, 0.6, 180, { fg: "#efe9dc" });
  K.lay(K.rect(-13, -19, 14, 19), "#a9a49a", { k: "stone", e: 0.05 }); for(const [x, z] of [[13, 10], [13, 4], [13, -3], [-6, 18], [3, 18]]) K.tree(x, z, 4.6, 1.5, {});
} });
/* アーバンビュー城下（表町、18 階、61.5m、2006 年）: 白い横の帯が北の面いっぱいに並ぶ。上の 4 階は灰色の枠。西は 2 つの棟のあいだがへこむ。東と南の面は (推定) */
LmKit.def("urb", { make(K){
  const N = K.near, c = "#d9dcda", w = { c, k: "conc" }, F = 3.05, y0 = 4.2, nf = 17, h = y0 + nf * F, B = (L, o) => ({ ...w, fh: F, n: Math.max(1, Math.round(L / 5.4)), m: 0.2, wy: [0.1, 2.3], dep: 0.1, tint: "dark", fr: "silver", mu: 3, lit: 0.55, use: "home", bal: { d: 1.35, h: 1.2, c: "#e4e6e3", k: "conc", full: 1 }, ...(o || {}) }), G = L => ({ ...w, fh: F, n: Math.max(1, Math.round(L / 4)), m: 0.8, ww: 1.4, wy: [0.8, 2.2], dep: 0.12, tint: "dark", fr: "silver", mu: 1, lit: 0.5, use: "home" });
  const P = K.orient([[-10.2, -17], [11, -17], [11, 16.8], [-11.8, 16.8], [-11.8, 7], [0.6, 7], [0.6, -8.8], [-10.2, -8.8]]);
  K.prism(P, y0, h, { side: (i, a, b) => { const L = S6L(a, b), z = (a[1] + b[1]) / 2, x = (a[0] + b[0]) / 2, ns = Math.abs(a[1] - b[1]) < 0.1, yb = h - 4 * F; if(ns && z < -16) return [[y0, yb, { ...B(L), nf: nf - 4 }], [yb, h, { c: "#8f9599", k: "metal", fh: F, nf: 4, n: 3, m: 0.7, wy: [0.2, 2.75], dep: 0.7, tint: "dark", fr: "black", mu: 3, lit: 0.5, use: "home", rc: "#6f757a", bal: { d: 0.1, h: 1.05, c: "#5f666b", k: "metal", full: 1 } }]]; if(x < -9 || x > 10) return { ...B(L), nf }; if(ns && z > 16) return { ...B(L), nf }; return { ...G(L), nf }; }, under: "#b4b7b5", ...T6(c, "#bfc0b8", 0.8) });
  K.prism(K.rect(-6.4, -7, 0.6, 1.4), 0, h + 5, { side: { c: "#c3c8c9", k: "rib" }, ...T6(c, "#bfc0b8", 0.3) }); K.prism(K.rect(-3.4, 1.4, 0.6, 7), 0, h, { side: { c: "#7f868a", k: "louver" }, top: "#a5a7a3" });
  K.prism(K.inset(P, -0.8), 0, y0, { side: { c: "#6b6a68", k: "stone", fh: y0, nf: 1, bay: 4.4, m: 0.5, wy: [0.2, 3.2], dep: 0.2, tint: "clear", fr: "black", mu: 2, tr: 0.45, lit: 0.9, use: "lobby" }, top: null }); K.sign("アーバンビュー城下", 0, 3.6, -16.4, 6, 0.55, 180, { fg: "#f2efe6" });
} });
/* 大樹生命岡山ビル（14 階、60.6m、1979 年）: 白い板の箱に、小さな四角い窓が 6 列。南に、窓の少ない太い塔が立ち上がる。東と北の面は (推定) */
LmKit.def("taiju", { make(K){
  const N = K.near, c = "#e0dfda", w = { c, k: "panel", pw: 2.05, ph: 3.65 }, F = 3.65, y0 = 5.6, nf = 12, h = y0 + nf * F, P = K.rect(-12.3, -12.3, 12.4, 8.6), nb = { c: "#4d4f52", k: "stone", fh: y0, nf: 1, n: 5, m: 0.8, wy: [0.2, 4.2], dep: 0.3, tint: "dark", fr: "black", mu: 2, lit: 0.9, use: "lobby" }, W = (n, m) => ({ ...w, fh: F, nf, n, m, ww: 1.6, wy: [0.75, 2.6], dep: 0.35, tint: "dark", fr: "black", mu: 0, lit: 0.45, use: "office" });
  K.prism(P, 0, 51.2, { side: (i, a, b) => [[0, y0, nb], [y0, h, W(i === 1 ? 7 : 8, 1.0)], [h, 51.2, w]], ...T6(c, "#a9aaa5", 0.8) });
  { const Q = K.rect(-6, 3, 6.7, 12.7), T = K.rect(-6, -7.4, 6.7, 12.7); K.prism(Q, 0, 51.2, { side: (i, a, b) => i === 2 ? null : i === 0 ? [[0, y0, { c: "#4d4f52", k: "stone" }], [y0, h, { ...w, fh: F, nf, n: 1, m: 5.4, ww: 1.7, wy: [0.8, 2.5], dep: 0.35, tint: "dark", fr: "black", mu: 0, lit: 0.45 }], [h, 51.2, w]] : [[0, y0, { c: "#4d4f52", k: "stone" }], [y0, 51.2, w]], top: null }); K.prism(T, 51.2, 60.4, { side: w, top: "#8f9190" });
    const m = N ? 7 : 4; for(let i = 0; i <= m; i++) K.box(-6 + 12.7 * i / m, 60.4, 2.65, 0.3, 0.5, 20.1, c, { k: "metal" }); for(let i = 0; i <= m; i++) K.box(0.35, 60.4, -7.4 + 20.1 * i / m, 12.7, 0.5, 0.3, c, { k: "metal" }); }
  K.sign("大樹生命", -6.16, 57.2, 2.6, 11, 2.4, 270, { fg: "#2f3a40", bold: 1 }); K.sign("大樹生命", 0.35, 57.2, 12.86, 8.4, 1.9, 0, { fg: "#2f3a40", bold: 1 }); K.plant([[-9, -5, 4, 10, 2.0], [9.6, -5, 4, 10, 1.8]], 51.2);
  K.lay(K.rect(-16, -16, 16, 15), "#a8978a", { k: "stone", e: 0.05 }); for(const [x, z] of [[15, -12], [15, -6], [15, 0], [15, 6], [-14.6, 11.5]]) K.tree(x, z, 5, 1.7, {});
} });
/* プレミスト岡山ザ・レジデンス（19 階、65.7m、2023 年）: 横に長い 2 つの棟。南は白い床の線と、うす青いガラスの手すりのバルコニー。はしの列だけ紺色。北の面は (推定) */
LmKit.def("premist", { make(K){
  const N = K.near, wh = "#e3e5e3", F = 3.04, nf = 19, h = nf * F + 0.6, nv = "#2f3d57", b = (c, n, o) => ({ c, k: "tile", fh: F, nf, n, m: 0.3, wy: [0.1, 2.35], dep: 0.1, tint: "dark", fr: "black", mu: 4, lit: 0.55, use: "home", bal: { d: 1.7, h: 1.15, c: "#a3bfca", sc: wh, k: "metal", full: 1, sep: 1 }, ...(o || {}) });
  const wing = (x0, z0, x1, z1, L) => { const P = [], S = L.map(k => x0 + (x1 - x0) * k); for(let i = 0; i < S.length; i++) P.push([S[i], z1]); P.push([x1, z0], [x0, z0]); const m = S.length - 1; K.prism(P, 0, h, { side: (i, a, q) => { const l = S6L(a, q); if(i < m) return b(i === m - 1 ? nv : "#b8c0c3", Math.max(1, Math.round(l / 6.6))); if(i === m || i === m + 2) return b("#7c8890", 2, { bal: { d: 1.9, h: 1.1, c: wh, k: "conc", full: 1 } }); return { c: "#a7adae", k: "tile", fh: F, nf, n: Math.round(l / 3.2), m: 0.5, ww: 1.1, wy: [0.1, 2.1], dep: 1.3, tint: "dark", fr: "black", mu: 0, lit: 0.6, use: "home", rc: "#8d9495", bal: { d: 0.12, h: 1.15, c: wh, k: "conc", full: 1 } }; }, ...T6(wh, "#b7b8b2", 0.5) }); for(let i = 0; i < S.length; i++) K.box(S[i], 0, z1 + 0.95, 0.45, h + 0.9, 2.1, wh, { k: "conc" }); };
  wing(-49.4, -1, 5.6, 11.6, [0, 0.27, 0.56, 0.86, 1]); wing(8, -4.6, 48.4, 7.8, [0, 0.27, 0.54, 0.85, 1]); K.prism(K.rect(5.6, -3, 8, 10.4), 0, h, { side: { c: "#3a4760", k: "metal" }, top: "#a5a7a3" }); K.box(6.5, 0, 11.2, 2.8, h + 0.9, 2.4, wh, { k: "conc" });
  K.prism(K.rect(8.4, -13, 15, -4.6), 0, h + 6, { side: { c: "#dfe1de", k: "conc", fh: F, nf, n: 1, m: 2.6, ww: 1.2, wy: [1, 2], dep: 0.12, tint: "dark", fr: "black", mu: 0, lit: 0.6 }, ...T6(wh, "#b7b8b2", 0.3) });
  // 北の、機械の駐車場と玄関
  K.prism(K.rect(-30, -14, -4, -7), 0, 7.6, { side: { c: "#a9aeae", k: "louver" }, ...T6("#c2c5c3", "#a5a7a3", 0.4) }); K.box(24, 3.6, -8, 12, 0.45, 6, "#4d5258", { k: "metal", s: "" }); for(const x of [19, 29]) K.box(x, 0, -10.4, 0.5, 3.6, 0.5, "#6a6f74", { k: "stone" }); K.sign("プレミスト岡山 ザ・レジデンス", 24, 4.3, -11.15, 8, 0.6, 180, { fg: "#3b4046" });
  // 北の空き地は駐車場 (推定)
  K.lay(K.rect(16, -24, 50.6, -11.4), "#6b6d6e", { k: "asph", e: 0.05 }); if(N) for(let i = 0; i < 13; i++) K.lay(K.rect(19 + i * 2.5, -23, 19.12 + i * 2.5, -18), "#e6e6e2", { k: "plain", e: 0.07 }); for(let i = 0; i < 6; i++) K.tree(50.2, -23 + i * 2.6, 3.6, 1.1, {});
  K.lay(K.orient([[-51, 13.8], [51, 9.6], [51, 13], [20, 19], [-20, 20], [-51, 17.4]]), "#7d9358", { k: "grass", e: 0.05, cell: 5 }); for(let i = 0; i < 13; i++) K.tree(-47 + i * 7.6, 15.6 - Math.max(0, i - 7) * 0.7, 3.8 + (i % 3) * 0.7, 1.3, {}); for(let i = 0; i < (N ? 11 : 0); i++) K.box(-46 + i * 9, 0, 18 - Math.max(0, i - 6) * 1.1, 6.5, 0.9, 0.9, "#4f6b34", { k: "leaf" });
} });
/* ブリリア岡山中山下（中山下 1 丁目、19 階、2026 年）: 南北に長い 1 枚の棟。東いっぱいに、白い床の線と灰色の手すりのバルコニー。県庁通りに向く南のはしは濃い灰色で、足もとは 3 階ぶんの石の門。西の面と、敷地の中の細かい位置は (推定) */
LmKit.def("brillia", { make(K){
  const N = K.near, wh = "#d6d9d9", F = 3.02, nf = 18, y0 = 4.4, h = y0 + nf * F, X0 = -6.4, X1 = 6.2, Z = 39, b = (c, n, o) => ({ c, k: "tile", fh: F, nf, n, m: 0.25, wy: [0.1, 2.3], dep: 0.1, tint: "dark", fr: "silver", mu: 3, lit: 0.55, use: "home", bal: { d: 1.7, h: 1.12, c: "#b4c0c5", sc: wh, k: "glass", tint: "green", full: 1, sep: 1 }, ...(o || {}) });
  const P = [[X0, Z], [X1, Z], [X1, 28.6], [X1, 3.6], [X1, -22.6], [X1, -Z], [X0, -Z]];
  K.prism(P, y0, h, { side: (i, a, q) => { const l = S6L(a, q); if(i === 0) return b("#4f565d", 2, { bal: { d: 1.5, h: 1.1, c: "#7f8a92", sc: wh, k: "glass", tint: "dark", full: 1 } }); if(i < 5) return b(i === 1 ? "#5a636b" : "#a3aeb5", Math.max(1, Math.round(l / 6.2))); if(i === 5) return { c: "#b4b8b9", k: "tile", fh: F, nf, n: 2, m: 3, ww: 1.1, wy: [0.9, 2.1], dep: 0.12, tint: "dark", fr: "silver", mu: 0, lit: 0.4 }; return { c: "#a9aeb0", k: "tile", fh: F, nf, n: 24, m: 0.6, ww: 1.1, wy: [0.1, 2.1], dep: 1.3, tint: "dark", fr: "silver", mu: 0, lit: 0.6, use: "home", rc: "#8d9396", bal: { d: 0.12, h: 1.15, c: wh, k: "conc", full: 1 } }; }, under: "#8e9294", ...T6(wh, "#b7b8b2", 0.5) });
  for(const z of [Z, 28.6, 3.6, -22.6, -Z]) K.box(X1 + 0.95, y0, z, 2.1, h - y0 + 1.0, 0.45, wh, { k: "conc" }); K.prism(K.rect(-9, 14, X0, 22), 0, h + 4.4, { side: { c: "#c6cacb", k: "conc" }, ...T6(wh, "#b7b8b2", 0.3) });
  // 南のはしの石の門と、1 階
  K.prism(K.rect(X0 + 0.4, -Z + 0.6, X1 - 0.4, Z - 0.6), 0, y0, { side: { c: "#77797a", k: "stone", fh: y0, nf: 1, bay: 5, m: 0.6, wy: [0.2, 3.3], dep: 0.3, tint: "clear", fr: "black", mu: 3, tr: 0.45, lit: 0.9, use: "lobby" }, top: null });
  { const c = "#6b645e"; for(const [x, z] of [[-6.6, 41.6], [-2.4, 41.6], [2, 41.6], [8.4, 41.6], [8.4, 36], [8.4, 30.6]]) K.box(x, 0, z, 1.0, 9.6, 1.0, c, { k: "stone" }); K.box(0.9, 9.6, 41.3, 16, 1.1, 1.8, c, { k: "stone", s: "" }); K.box(8.2, 9.6, 36, 1.8, 1.1, 12.4, c, { k: "stone", s: "" }); K.sign("Brillia 岡山中山下", 0.9, 10.15, 42.26, 7, 0.6, 0, { fg: "#efe9dc" }); }
  K.prism(K.rect(-16.4, -36, -9.6, -12), 0, 15, { side: { c: "#b9bdbd", k: "louver" }, ...T6("#c9cccb", "#a5a7a3", 0.4) });
  K.lay(K.rect(-17, -41, 15, 44), "#a9a59d", { k: "stone", e: 0.05, cell: 8 }); for(let i = 0; i < 10; i++) K.tree(12.4, 37 - i * 7.4, 5 + (i % 3) * 0.6, 1.6, {}); if(N) for(let i = 0; i < 9; i++) K.box(12.4, 0, 33 - i * 7.4, 1.1, 0.9, 5, "#4f6b34", { k: "leaf" }); for(const z of [-36, -30]) for(let i = 0; i < 2; i++) K.car(-13 + i * 3, z + 34, 0);
} });
/* ホテルグランヴィア岡山（駅元町、19 階、83.6m、1995 年）: くの字の白い塔。小さな四角い窓、上の窓の無い白い帯の下に黒いガラスの細い帯、角は丸いガラスの塔。下は細い縦の窓。西がわの低い棟と、裏の面は (推定) */
LmKit.def("granvia", { make(K){
  const N = K.near, c = "#e4e5e4", w = { c, k: "panel", pw: 3.3, ph: 3.45 }, y1 = 31, nf = 11, F = 3.45, y2 = y1 + nf * F, H = 83.4;
  const face = (n, back) => [[10, 28, { ...w, fh: 18, nf: 1, n: Math.max(2, Math.round(n * 0.75)), m: 2, ww: 0.8, wy: back ? undefined : [3.6, 15], dep: 0.4, tint: "dark", fr: "black", mu: 0, lit: 0.3 }], [28, 28.8, { c: "#9ea3a6", k: "metal" }], [28.8, y1, w], [y1, y2, { ...w, fh: F, nf, n, m: 1.6, ww: 1.5, wy: [1.0, 2.45], dep: 0.45, tint: "dark", fr: "black", mu: 0, lit: 0.55, use: "home" }], [y2, y2 + 1, w], [y2 + 1, y2 + 3.8, back ? w : { c: "#2f363c", k: "metal", fh: 2.8, nf: 1, n: Math.round(n * 1.5), m: 0.05, wy: [0.1, 2.7], dep: 0.05, tint: "dark", fr: "black", mu: 1, lit: 0.8, use: "office" }], [y2 + 3.8, H, w]];
  const P = [[-12.7, 29.5], [25.4, 29.3], [41.2, 31], [40.6, 0.5], [40.6, -5.6], [31.5, -12.6], [-9.7, -33.9], [-17.3, -17.9], [24.6, -0.3]];
  // くの字の塔（下の店の屋上から上）
  const T = K.orient([[25.4, 29.3], [41.2, 31], [41, -3.6], [31.2, -13], [-9.7, -34], [-17.3, -17.9], [24.6, -0.3]]); const kind = (a, b) => { const X = (a[0] + b[0]) / 2, Z = (a[1] + b[1]) / 2; return X > 40 ? 7 : Z < -20 && X > -5 ? 11 : 0; };
  K.prism(T, 0, H, { side: (i, a, b) => { const k = kind(a, b), L = S6L(a, b), bow = L < 15 && a[0] > 28 && b[0] > 28 && Math.min(a[1], b[1]) < -5; if(bow) return null; const lo = [0, 10, { c: "#8d8a86", k: "stone", fh: 5, nf: 2, n: Math.max(1, Math.round(L / 5.5)), m: 0.7, wy: [0.3, 4], dep: 0.4, tint: "dark", fr: "black", mu: 2, lit: 0.9, use: "lobby" }]; return [lo, ...face(k || Math.max(2, Math.round(L / 3.6)), !k)]; }, ...T6(c, "#8e918f", 1.2) });
  // 角の丸いガラス
  { const cx = 33.75, cz = -5.85, R = 7.6, n = N ? 11 : 7, W = (r) => { const Q = []; for(let i = 0; i <= n; i++){ const t = (-109.6 + 126.8 * i / n) * Math.PI / 180; Q.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } return K.orient([[31.1, -13.05], ...Q, [41.05, -3.5], [cx - 2, cz + 2]]); };
    const g = { c: "#3b444b", k: "metal", fh: 3.45, n: 1, m: 0.05, wy: [0.12, 3.35], dep: 0.05, tint: "dark", fr: "silver", mu: 1, lit: 0.6, use: "office" };
    K.prism(W(R - 0.5), 0, 60, { side: (i, a, b) => { const t = Math.atan2((a[1] + b[1]) / 2 - cz, (a[0] + b[0]) / 2 - cx) * 180 / Math.PI; return Math.abs(t + 46.2) < 27 ? [[0, 10, { ...g, fh: 5, nf: 2 }], [10, 60, { ...g, fh: 50 / 14, nf: 14 }]] : [[0, 10, { c: "#8d8a86", k: "stone" }], [10, 28, w], [28, 28.8, { c: "#9ea3a6", k: "metal" }], [28.8, 60, w]]; }, top: null });
    K.prism(W(R + 0.25), 60, 79.4, { side: { ...g, fh: 19.4 / 5, nf: 5, tint: "dark", c: "#56626b", lit: 0.8 }, under: "#c7cac9", top: null }); K.prism(W(R + 0.6), 79.4, 84.4, { side: { c, k: "panel", pw: 2, ph: 5 }, under: "#c7cac9", ...T6(c, "#8e918f", 0.6) }); }
  K.plant([[-1, -22, 14, 8, 2.2], [33, 14, 8, 20, 2.2]], H); K.put(-3.9, 0, -30.9, -27.3, () => { K.sign("HOTEL GRANVIA", 9, 76.2, -0.25, 20, 2.8, 180, { fg: "#4a4d52", serif: 1 }); });
  // 下の低い棟
  { const L0 = K.orient([[-41.2, 30.3], [-38.3, 33.1], [41, 31.4], [25.4, 29.3], [24.6, -0.3], [-17.3, -17.9], [-20, -22.4], [-25.2, -22.8], [-38.4, -2], [-29.4, 4.2]]); K.prism(L0, 0, 27.6, { side: (i, a, b) => { const Z = (a[1] + b[1]) / 2, X = (a[0] + b[0]) / 2, l = S6L(a, b); if(Z < 20 && X > -18) return null; return [[0, 6, { c: "#8d8a86", k: "stone", fh: 6, nf: 1, n: Math.max(1, Math.round(l / 5.5)), m: 0.7, wy: [0.3, 4.4], dep: 0.4, tint: "dark", fr: "black", mu: 2, lit: 0.9, use: "shop" }], [6, 27.6, { ...w, fh: 21.6, nf: 1, n: Math.max(1, Math.round(l / 5)), m: 2.6, ww: 0.8, wy: [5, 17], dep: 0.4, tint: "dark", fr: "black", mu: 0, lit: 0.3 }]]; }, ...T6(c, "#7f8a72", 1.1) }); K.plant([[-27, 14, 8, 16, 3], [-22, -4, 8, 14, 4]], 27.6); }
  K.lay(K.orient([[-46, 27.5], [-41, 38.4], [43.6, 36], [44.6, -5], [43.4, -11], [40.6, -16.4], [-11, -39.4], [-28, -26], [-43.4, -2]]), "#a8a49c", { k: "stone", e: 0.05, cell: 8 });
  for(let i = 0; i < 7; i++) K.tree(-30 + i * 10, 37, 6, 2, {});
} });
/* イオンモール岡山（下石井 1-2-1、2014 年）: 北と東は白い大きな壁。上のふちに切り込みがあり、青いガラスの箱と平らな白い屋根が 4 つずつ並ぶ。北東の角に、木の枝のような白い柱と網の目の大屋根。南東は濃い灰色と白のまだらの板と、ガラスの塔。西と真ん中は駐車場の階。南と西の面、屋上の細かい物は (推定) */
LmKit.def("aeon", { make(K){
  const N = K.near, wh = "#fafaf7", br = "#5f4c42", dk = "#4b4f57", mg = "#a8327c", W = { c: wh, k: "plain" }, H = 37;
  const shop = (L, o) => ({ c: br, k: "metal", fh: 5.5, nf: 2, n: Math.max(1, Math.round(L / 3.2)), m: 0.12, wy: [0.2, 4.9], dep: 0.15, tint: "clear", fr: "black", mu: 2, tr: 0.45, lit: 0.95, use: "shop", ...(o || {}) }), deck = L => ({ c: "#b9bab7", k: "conc", fh: 4.1, nf: 8, n: Math.max(1, Math.round(L / 8)), m: 0.35, wy: [1.25, 3.6], dep: 1.2, tint: "black", fr: "black", mu: 0, lit: 0.35, use: "office", rc: "#3a3b3c" });
  // 北と東の白い棟
  const A = K.orient([[27, -73], [114, -73], [114, 22], [66, 22], [66, -40], [27, -40]]); K.prism(A, 0, H, { side: (i, a, b) => { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, L = S6L(a, b); return x > 113 || z < -72 ? [[0, 11, shop(L)], [11, H, W]] : [[0, 22, null], [22, H, { c: "#c9c9c4", k: "panel", fh: 5, nf: 3, n: Math.round(L / 6), m: 0.8, wy: [0.6, 3.6], dep: 0.2, tint: "dark", fr: "silver", mu: 3, lit: 0.7, use: "shop" }]]; }, ...T6(wh, "#b0aea6", 1.3) });
  K.flat(K.rect(27, -40, 66, 22), 22.4, "#a58f7f", { k: "stone" }); for(const [a, b, c, d] of [[29, -38, 40, -18], [29, 2, 42, 18], [56, -36, 64, -8]]) K.flat(K.rect(a, b, c, d), 22.5, "#6f8a4a", { k: "grass" }); if(N) for(const [x, z] of [[42, -30], [52, -26], [60, -14], [44, -8], [56, 4], [40, 10]]) K.tree(x, z, 5, 1.8, { y: 22.4 });
  // 壁の切り込みと、ガラスの箱、平らな屋根
  const notch = (x, z, a) => K.put(x, 0, z, a, () => { K.box(0, 20.2, 0.12, 8.2, 4.6, 0.3, "#6b4a3c", { k: "panel" }); K.prism(K.rect(-4.1, -6, 4.1, 0.3), 24.8, 41.6, { side: (i) => i === 2 ? { c: "#6f7f8a", k: "metal" } : { c: "#3e5566", k: "metal", fh: 4.2, nf: 4, n: i ? 2 : 4, m: 0.05, wy: [0.1, 4.1], dep: 0.05, tint: "blue", fr: "silver", mu: 1, lit: 0.75, use: "shop" }, under: "#d8d8d4", top: wh });
    for(const s of [-1, 1]) K.box(s * 6.4, 24.8, 0.25, 4.4, 14.6, 0.5, wh, { k: "panel" }); K.box(0, 42.4, 0.6, 12.6, 0.7, 10.4, wh, { k: "metal", s: "" }); });
  for(const z of [-58, -36, -14, 8]) notch(114, z, 90); for(const x of [100, 82, 64, 46]) notch(x, -73, 180);
  K.prism(K.rect(60, -67, 108, 16), H + 0.1, 41, { side: (i, a, b) => ({ c: "#8c9aa3", k: "metal", fh: 3.9, nf: 1, n: Math.round(S6L(a, b) / 3), m: 0.05, wy: [0.2, 3.7], dep: 0.05, tint: "blue", fr: "silver", mu: 1, lit: 0.6, use: "shop" }), ...T6("#d9dad7", "#b0aea6", 0.3), under: undefined, nob: 1 });
  K.sign("ÆON MALL", 114.3, 17.4, -25, 20, 3.4, 90, { fg: mg, bold: 1 }); K.sign("ÆON", 34, 27, -73.4, 8.4, 2.6, 180, { fg: mg, bold: 1 });
  // 2 階の通路の屋根
  K.box(117.4, 11, -8, 6.8, 0.5, 56, "#e4e5e2", { k: "metal", s: "" }); K.box(117.4, 5.4, -8, 6.8, 0.6, 56, "#cfd0cc", { k: "conc", s: "" }); for(let i = 0; i < 8; i++) K.cyl(120.2, 0, -34 + i * 7.4, 0.28, 11, "#dcdedb", { n: N ? 8 : 5 }); K.beam([120.7, 6.5, -36], [120.7, 6.5, 20], 0.08, 1.0, "#b9cdd2", { k: "glass" });
  // 南東の棟: 2 階から上は角まで張り出す。上は紺の壁、中ほどに灰色の板のまだらの帯
  { const S = K.orient([[27, 22], [120.6, 22], [120.6, 87], [27, 87]]), side = (x, z) => z < 23 || x < 28; K.prism(S, 11, 36, { side: (i, a, b) => side((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) ? { c: "#c4c5c1", k: "panel" } : { c: "#3f444d", k: "panel", pw: 5.4, ph: 2.8 }, under: "#4a4d52", ...T6("#8f9296", "#8b9096", 1.2) });
    K.prism(K.orient([[27, 22], [120.6, 22], [120.6, 64], [113, 70], [104, 79], [98, 87], [27, 87]]), 0, 11, { side: (i, a, b) => side((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) ? { c: "#c4c5c1", k: "panel" } : shop(S6L(a, b)), top: null });
    const tl = ["#9ea2a7", "#a9adb1", "#8c9197", "#3f444d", "#9ea2a7"], hs = q => { const v = Math.sin(q * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
    for(let j = 0; j < 4; j++) for(let i = 0; i < 26; i++){ const y = 11.3 + j * 3.45, w = 3.3 + 0.9 * hs(i + j * 31), h = hs(i * 5 + j * 3) < 0.25 && j < 3 ? 6.9 : 3.4, c = tl[Math.floor(hs(i * 7 + j * 13) * 5)]; if(hs(i * 17 + j * 5 + 1) > 0.8) continue; if(i < 11) K.box(120.66, y, 47 + i * 3.7, 0.1 + 0.02 * (i % 3), h, w, c, { k: "panel", s: "nsew" }); if(i < 24) K.box(32 + i * 3.8, y, 87.06, w, h, 0.1 + 0.02 * (i % 3), c, { k: "panel", s: "nsew" }); } }
  // 塔の両がわの、下へ広がる白い壁と看板
  K.quad([120.95, 25, 87], [120.95, 25, 44], [120.95, 36.9, 57], [120.95, 36.9, 87], "#fbfbf8", { k: "plain" }); K.quad([76, 25, 87.35], [120.6, 25, 87.35], [120.6, 36.9, 87.35], [90, 36.9, 87.35], "#fbfbf8", { k: "plain" }); K.sign("ÆON", 121.1, 31.6, 66, 9.5, 3, 90, { fg: mg, bold: 1 });
  // 角を回る、台形のガラスの帯（下が長い）と、下の柱、角のガラスの塔
  { const g = (L, y) => ({ c: "#c9d2d0", k: "metal", fh: 3, nf: Math.round(y / 3), n: Math.max(1, Math.round(L / 1.6)), m: 0.04, wy: [0.06, 2.94], dep: 0.03, tint: "frost", fr: "white", mu: 0, lit: 0.8, use: "office" });
    const p = [[121.02, 61], [121.02, 87.42], [94.5, 87.42]], t = [[121.02, 70], [121.02, 87.42], [103.5, 87.42]], tl = ["#cdd8d4", "#c2cec9", "#d6dfdb", "#b7c5c0", "#cdd8d4", "#968a86", "#c9d4d0"], hs = q => { const v = Math.sin(q * 57.3 + 1.7) * 43758.5; return v - Math.floor(v); };
    for(let f = 0; f < 2; f++){ const at = (u, v, o) => { const q = (P, k) => P[f + 1][k] + (P[f][k] - P[f + 1][k]) * u; return [q(p, 0) + (q(t, 0) - q(p, 0)) * v + (f ? 0 : o || 0), 11.05 + 7.6 * v, q(p, 1) + (q(t, 1) - q(p, 1)) * v + (f ? o || 0 : 0)]; };
      const nu = N ? 16 : 4, nv = N ? 6 : 2; for(let i = 0; i < nu; i++) for(let j = 0; j < nv; j++) K.quad(at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv), tl[Math.floor(hs(f * 91 + i * 7 + j * 13) * 7)], { k: "plain" });
      if(N) for(let i = 1; i < nu; i++) K.beam(at(i / nu, 0, 0.03), at(i / nu, 1, 0.03), 0.07, 0.07, "#eef2f0", { k: "metal" }); for(const [a, b] of [[[0, 0], [1, 0]], [[0, 1], [1, 1]], [f ? [1, 0] : [1, 0], [1, 1]], [[0, 0], [0, 1]]]) K.beam(at(a[0], a[1], 0.06), at(b[0], b[1], 0.06), 0.28, 0.28, "#5b5f63", { k: "metal" }); }
    K.prism(K.rect(110.4, 76.8, 121.5, 87.9), 25, 50, { side: g(11, 25), under: "#c4c7c6", ...T6("#dfe5e3", "#c4c7c6", 0.3) });
    for(const [x, z] of [[118.7, 71.5], [118.7, 80.5], [114, 85.1], [105, 85.1]]) K.cyl(x, 0, z, 0.55, 11, "#dfe1de", { n: N ? 12 : 6 }); K.sign("ÆON STYLE", 108.68, 6.1, 74.68, 8.4, 1.5, 45, { fg: "#f2f2ee", bg: "#1e1f22" }); }
  // 真ん中と西の駐車場の階。屋上も駐車場
  const C = K.orient([[-112, -66], [-50, -66], [27, -70], [27, 80], [-51.6, 80], [-51.6, 1.6], [-112, 1.6]]); K.prism(C, 0, 36, { side: (i, a, b) => { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, L = S6L(a, b); return x > 26 ? [[20, 36, { c: "#b3b5b2", k: "panel" }]] : [[0, 3.2, { c: "#8b8c89", k: "conc" }], [3.2, 36, deck(L)]]; }, ...T6("#c6c7c4", "#6e7071", 1.2), tk: "asph" });
  if(N) for(const [x0, x1, z] of [[-106, -56, -58], [-106, -56, -6], [-44, 24, -44], [-44, 24, -28], [-44, 24, 34], [-44, 24, 50], [-44, 24, 66]]) for(let x = x0; x < x1; x += 2.7) K.flat(K.rect(x, z - 5, x + 0.14, z + 5), 36.06, "#e6e6e2");
  // 北の面の西より: 濃い灰色と白のまだらの板、店の看板
  K.prism(K.rect(-7, -74, 27, -70), 0, 36, { side: (i) => i === 0 ? null : [[0, 5, { c: "#6b6c6c", k: "stone" }], [5, 20, { c: "#c3c5c6", k: "panel" }], [20, 36, { c: dk, k: "panel" }]], ...T6(dk, "#8b9096", 1.2) }); for(let j = 0; j < 5; j++) for(let i = 0; i < 9; i++) if((i + j) % 2) K.box(-4.6 + i * 3.7, 5.2 + j * 2.95, -74.08, 3.6, 2.9, 0.14, (i * 3 + j) % 4 ? "#7e838a" : "#565b63", { k: "panel", s: "nsew" });
  // 車の上り下りの坂の棟
  for(const [x0, z0, x1, z1] of [[-50, -93, -8, -66], [-50, 60, -7, 85]]){ K.prism(K.rect(x0, z0, x1, z1), 0, 36, { side: (i, a, b) => ({ c: "#cfd0cd", k: "conc", fh: 4, nf: 9, n: 1, m: 1.2, wy: [1.6, 3.5], dep: 0.8, tint: "black", fr: "black", mu: 0, lit: 0.3 }), ...T6("#cfd0cd", "#77797a", 1.0), tk: "asph" }); }
  K.prism(K.rect(4, 3, 27, 24), 36, 43, { side: W, ...T6(wh, "#b9bab5", 0.5) }); K.prism(K.rect(-46, -76, -30, -62), 36, 46, { side: W, ...T6(wh, "#b9bab5", 0.5) }); K.prism(K.rect(-39, -4, -27, 9), 36, 44.6, { side: W, ...T6(wh, "#b9bab5", 0.5) }); K.prism(K.rect(-98, -48, -56, -10), 36, 38.2, { side: { c: "#b5b7b5", k: "louver" }, top: "#9a9c9b" }); K.plant([[50, 40, 14, 26, 2], [82, 38, 24, 20, 2], [84, 66, 26, 16, 1.6], [44, 72, 16, 18, 2]], 36);
  // 北東の角の大屋根: 波うつ白い網の目。木の枝のように分かれる柱が支える
  { const L = [], q = t => { const s = t * 96; if(s < 33) return [114, -40 - s, 1, 0]; if(s > 63) return [114 - (s - 63), -73, 0, -1]; const a = (s - 33) / 30 * Math.PI / 2; return [114, -73, Math.cos(a), -Math.sin(a)]; }, y = (t, v) => { const m = Math.exp(-Math.pow((t - 0.5) / 0.17, 2)); return 9.9 + 1.7 * m + (v * v) * (1.5 * m - 0.5 * Math.cos(t * 12.566)) + 0.6 * Math.sin(v * 3.14); }, wd = t => 2.2 + 13 * Math.pow(Math.sin(Math.PI * t), 0.8), pt = (t, v) => { const [x, z, a, b] = q(t), r = 0.4 + wd(t) * v; return [x + a * r, y(t, v), z + b * r]; };
    const nu = N ? 40 : 16, nv = N ? 5 : 2, o = { k: "metal" }, r1 = N ? 0.13 : 0.24; for(let i = 0; i <= nu; i++) for(let j = 0; j <= nv; j++) L.push(pt(i / nu, j / nv)); const at = (i, j) => L[i * (nv + 1) + j];
    for(let i = 0; i < nu; i++) for(let j = 0; j < nv; j++){ K.beam(at(i, j), at(i + 1, j + 1), r1, r1, wh, o); K.beam(at(i + 1, j), at(i, j + 1), r1, r1, wh, o); if(N && j) K.beam(at(i, j), at(i + 1, j), r1, r1, wh, o); } for(let i = 0; i < nu; i++) K.beam(at(i, nv), at(i + 1, nv), 0.42, 0.5, wh, o);
    for(const [t, v] of [[0.14, 0.62], [0.27, 0.66], [0.38, 0.68], [0.46, 0.74], [0.54, 0.74], [0.62, 0.68], [0.73, 0.66], [0.86, 0.62]]){ const p = pt(t, v), g = K.gy(p[0], p[2]), h = 6.4; K.cyl(p[0], g, p[2], 0.3, h, wh, { n: N ? 10 : 6, r2: 0.24 }); for(const [dt, dv] of N ? [[-0.045, -0.2], [0.045, -0.2], [-0.045, 0.2], [0.045, 0.2], [0, 0.26], [0, -0.26]] : [[-0.045, 0], [0.045, 0], [0, 0.25]]) K.beam([p[0], g + h, p[2]], pt(t + dt, v + dv), 0.2, 0.2, wh, o); } }
  // 北がわの広場、自転車置き場の白い屋根（航空写真の場所）
  { const ca = Math.cos(3.5 * Math.PI / 180), sa = Math.sin(3.5 * Math.PI / 180), w = (x, z) => { x += 199; z -= 381; return [x * ca - z * sa, x * sa + z * ca]; }, W = Q => K.orient(Q.map(q => w(q[0], q[1])));
    K.lay(W([[-207, 288.4], [-197, 286], [-139, 284], [-139, 304], [-207, 309]]), "#c4beb3", { k: "stone", e: 0.05, cell: 8 }); K.lay(W([[-121, 279.4], [-86, 279.4], [-84, 284], [-121, 284]]), "#cfc9bd", { k: "stone", e: 0.05, cell: 8 }); for(const Q of [[[-306, 312], [-294, 303], [-294, 318], [-306, 318]], [[-294, 303], [-280, 295], [-280, 318], [-294, 318]], [[-280, 295], [-262, 294], [-262, 318], [-280, 318]], [[-333, 312], [-306, 312], [-306, 391], [-333, 391]]]) K.lay(W(Q), "#aeaca6", { k: "conc", e: 0.16, cell: 2 });
    for(const [x0, z0, x1, z1] of [[-193.6, 296.8, -189.2, 302.5], [-187.6, 288.8, -183.8, 302.5], [-181.6, 288.8, -178, 302.5], [-175.8, 289, -172.2, 302.5], [-169.8, 296.8, -166.4, 302.5], [-277, 296, -273, 310]]){ const [x, z] = w((x0 + x1) / 2, (z0 + z1) / 2), a = x1 - x0, b = z1 - z0; K.box(x, 2.35, z, a, 0.14, b, "#eef0ef", { k: "metal", s: "" }); for(const i of [-1, 1]) for(const j of [-1, 0, 1]) if(j || b > 8) K.cyl(x + i * (a / 2 - 0.3), 0, z + j * (b / 2 - 0.4), 0.06, 2.36, "#c9cdcc", { n: 5 }); if(N) for(let k = 0.8; k < b - 0.4; k += 0.9) K.box(x, 0, z - b / 2 + k, a * 0.55, 0.75, 0.07, "#8f9698", { k: "metal" }); }
    for(const [x0, z0, x1, z1] of [[-147.4, 290.6, -125, 293], [-135, 285.4, -125, 287.8]]){ const [x, z] = w((x0 + x1) / 2, (z0 + z1) / 2), a = x1 - x0, n = Math.round(a / 3.2); for(const j of [-1, 1]){ K.box(x, 2.5, z + j * 1, a, 0.18, 0.12, "#8a6a4c", { k: "wood", s: "" }); for(let i = 0; i <= n; i++) K.box(x - a / 2 + 0.2 + (a - 0.4) * i / n, 0, z + j * 1, 0.14, 2.5, 0.14, "#8a6a4c", { k: "wood" }); } if(N) for(let i = 0; i < a / 0.6; i++) K.box(x - a / 2 + 0.3 + i * 0.6, 2.68, z, 0.09, 0.12, 2.8, "#9a7a5a", { k: "wood", s: "" }); else K.box(x, 2.68, z, a, 0.1, 2.6, "#9a7a5a", { k: "wood", s: "" }); }
    for(const [x, z] of [[-200, 290.5], [-193, 291], [-160, 289], [-146, 290]]){ const q = w(x, z); K.tree(q[0], q[1], 6, 2, {}); } }
  for(const Q of [[[60, -95.5], [117, -92], [124, -86], [126, -73.5], [60, -73.5]], [[113.6, -73.5], [126, -73.5], [128, -60], [126, 20], [113.6, 20]]]) K.lay(K.orient(Q), "#cfc9bd", { k: "stone", e: 0.05, cell: 8 }); for(const [x, z] of [[124, 26], [125, 36], [125, 46], [125, 56], [125, 66], [64, -86], [50, -84]]) K.tree(x, z, 6.4, 2, {});
} });
}
