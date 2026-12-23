/* v254: 「岡山で生活」の店の中（コンビニ・スーパー）。
   品物は 1 つずつ形で作り（ペットボトル・缶・おにぎり・弁当・カップ麺・袋菓子・箱・野菜・肉や魚のパック など）、
   ラベルの絵はキャンバスで描く。同じ品物はまとめて 1 回で描く（InstancedMesh）ので、何千個並べても軽い。
   並び方は日本のコンビニ・スーパーのよくある形：
   コンビニ … 窓ぎわに雑誌、奥の壁にガラス扉の飲み物、左の壁におにぎり・弁当の冷蔵棚、真ん中に棚 3 列、右の手前にレジ（揚げ物ケース・コーヒー）、手前の左に ATM とコピー機。
   スーパー … 入口に野菜・果物、壁ぞいに 魚 → 肉 → 総菜、右の壁に牛乳・豆腐・卵、真ん中の通路に乾物・菓子・飲み物・日用品、手前にレジとサッカー台。
   店ごとの違いは色だけ（ロゴ・社名の絵は描かない）。品物の名前は架空の一般的な名前。 */
const LifeStore = (() => {
  const T = THREE;
  const cache = new Map();   // 絵・形・材質は一度作ったら使い回す
  const once = (k, f) => { let v = cache.get(k); if(v === undefined){ v = f(); cache.set(k, v); } return v; };
  const JP = "'Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif";
  function canvasTex(w, h, draw){ const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); draw(x, w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; try { t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); } catch(e){} return t; }
  // 店の中に点の光は足さない（光の数が変わると街じゅうの材質の描き方を作り直すことになり、初めて入る時に 1〜2 分止まった）。
  // 代わりに材質そのものを自分の色で少し光らせて、店の明るさを出す（外の時間・天気に左右されない）
  // v256: 明るすぎ・白すぎを直す。床・壁・天井は弱く（em 0.16〜0.2）、品物は少し強く光らせ、白い面の色も少し落として、天井の照明との差（明暗）を出す
  const EM = 0.3;
  // 材質の種類（描き方の数）を減らすため、絵のない材質にも白い 1 枚の絵を付ける（初めて店に入る時の描き方の作り直しが短くなる）
  const WHITE = () => once("t:white", () => canvasTex(4, 4, (q) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, 4, 4); }));
  const M = (o) => { o = Object.assign({}, o || {}); const em = o.em != null ? o.em : EM; delete o.em; if(!o.map) o.map = WHITE(); const m = new T.MeshStandardMaterial(Object.assign({ roughness:0.55, metalness:0, envMapIntensity:0.15 }, o)); m.emissiveMap = m.map; if(o.emissive === undefined){ if(m.map !== WHITE()) m.emissive.setRGB(em, em, em); else m.emissive.copy(m.color).multiplyScalar(em); } return m; };
  const MP = (o) => M(Object.assign({ em:0.36 }, o));   // 品物
  function fitText(x, s, cx, cy, maxW, size, color, weight){ x.fillStyle = color; x.font = (weight || "bold") + " " + size + "px " + JP; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(s, cx, cy, maxW); }
  /* v296: 入口のガラスの向こうに見える外の通り。足もとから歩道・車道・向かいの歩道の地面と、13.5m 先の向かいの建物の板（昼と夜、3 通りの町並み）。
     空の背景がガラス越しに逆さに透けて見えるのを防ぎ、歩くと奥行きどおりに動いて見える。 */
  function streetGround(night){ return once("t:sg" + (night ? "n" : "d"), () => { const t = canvasTex(256, 352, (x, w, h) => {
      const mz = h / 13.5, Y = (z) => z * mz;   // 縦 = ガラスからの距離（0〜13.5m）、横 = 10m（くり返し）
      x.fillStyle = night ? "#34332f" : "#b8b0a2"; x.fillRect(0, 0, w, Y(3.0));   // 手前の歩道（タイル）
      x.strokeStyle = night ? "rgba(0,0,0,0.3)" : "rgba(80,70,60,0.28)"; x.lineWidth = 1; for(let z = 0; z < 3.0; z += 0.5){ x.beginPath(); x.moveTo(0, Y(z)); x.lineTo(w, Y(z)); x.stroke(); } for(let i = 0; i <= w; i += w / 20){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i, Y(3.0)); x.stroke(); }
      x.fillStyle = night ? "#55524c" : "#d6d1c6"; x.fillRect(0, Y(3.0), w, Y(0.15)); x.fillRect(0, Y(10.15), w, Y(0.15));   // 縁石
      x.fillStyle = night ? "#1f2023" : "#6d7176"; x.fillRect(0, Y(3.15), w, Y(7.0));   // 車道
      x.fillStyle = night ? "#a59a70" : "#efeee6"; x.fillRect(0, Y(3.35), w, 2); x.fillRect(0, Y(9.95) - 2, w, 2); for(let i = 0; i < w; i += w / 2) x.fillRect(i, Y(6.6), w / 4, 3);   // 外側線と中央の破線
      x.fillStyle = night ? "#2f2e2b" : "#ada595"; x.fillRect(0, Y(10.3), w, h - Y(10.3));
      if(night){ const sp = x.createLinearGradient(0, 0, 0, Y(3.4)); sp.addColorStop(0, "rgba(255,236,200,0.55)"); sp.addColorStop(1, "rgba(255,236,200,0)"); x.fillStyle = sp; x.fillRect(0, 0, w, Y(3.4)); } });   // 夜は店の明かりが歩道を照らす
    t.wrapS = T.RepeatWrapping; t.repeat.set(32, 1); return t; }); }
  function streetFace(night, v){ return once("t:sf" + (night ? "n" : "d") + v, () => { const t = canvasTex(1024, 512, (x, w, h) => {
    let sd = 11 + v * 977, sl = 29 + v * 613; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rl = () => (sl = (sl * 16807) % 2147483647) / 2147483647, my = h / 38, Y = (m) => h - m * my;   // 横 70m・縦 40m（下が地面。近くから見上げても空の背景が見えない高さ）
    const sky = x.createLinearGradient(0, 0, 0, Y(8)); sky.addColorStop(0, night ? "#0a0f1a" : "#7fb0dc"); sky.addColorStop(1, night ? "#1c2434" : "#d5e5ee"); x.fillStyle = sky; x.fillRect(0, 0, w, Y(0));
    for(let bx = -10; bx < w; ){ const bw = (7 + r() * 9) * w / 70, ht = 6 + r() * 9 + (v === 2 ? 3 : 0), top = Y(ht); const tone = night ? 24 + r() * 20 : 140 + r() * 80, tint = r() < 0.3 ? 0.9 : 1;
      x.fillStyle = "rgb(" + (tone | 0) + "," + ((tone * 0.97) | 0) + "," + ((tone * 0.92 * tint) | 0) + ")"; x.fillRect(bx, top, bw - 2, Y(0) - top);
      for(let fy = 3.6; fy < ht - 1.2; fy += 3) for(let wx = bx + 5; wx < bx + bw - 12; wx += 13){ x.fillStyle = night ? (rl() < 0.5 ? "rgba(255,210,150," + (0.55 + rl() * 0.35) + ")" : "#161a22") : "rgba(60,80,100," + (0.5 + rl() * 0.25) + ")"; x.fillRect(wx, Y(fy + 1.5), 8, 1.4 * my); }
      x.fillStyle = night ? (r() < 0.65 ? "#f3ddaa" : "#33343a") : (r() < 0.5 ? "#4d5a66" : "#6b5c4c"); x.fillRect(bx + 3, Y(3.0), bw - 8, 2.6 * my);   // 1 階の店先
      x.fillStyle = ["#c0392b", "#1d5fb8", "#2f8f57", "#e0a030", "#6a4a9a"][(r() * 5) | 0]; x.fillRect(bx + 3, Y(3.4), bw - 8, 0.4 * my);   // 店の帯
      bx += bw; }
    for(let i = 30; i < w; i += 230){ x.fillStyle = "#3c4046"; x.fillRect(i, Y(6), 3, 6 * my); x.fillRect(i - 8, Y(6), 14, 3); if(night){ const gl = x.createRadialGradient(i, Y(5.9), 2, i, Y(5.9), 30); gl.addColorStop(0, "rgba(255,236,190,0.9)"); gl.addColorStop(1, "rgba(255,236,190,0)"); x.fillStyle = gl; x.fillRect(i - 30, Y(5.9) - 30, 60, 60); } }
  }); t.wrapS = T.RepeatWrapping; t.repeat.set(320 / 70, 1); return t; }); }
  const modeOf = (night) => night === true ? "n" : night === "n" || night === "e" ? night : "d";   // 昼 d・夕方 e・夜 n
  function streetBack(g, W2, H, night, name){ let v = 0; for(const ch of String(name || "")) v = (v * 31 + ch.charCodeAt(0)) % 9973; v %= 3;
    const TG = { d:0xe2e2e2, e:0xb4a090, n:0xb8b8b8 }, TF = { d:0xe4e4e4, e:0xc2a894, n:0xc8c8c8 }, TS = { d:0x719dc5, e:0x617480, n:0x080c14 };   // 建物の絵の上の空の色（色味を掛けたあと）にそろえる
    const mats = (n) => ({ g:once("m:sg" + n, () => new T.MeshBasicMaterial({ map:streetGround(n === "n"), color:TG[n], fog:false })),
      f:once("m:sf" + n + v, () => new T.MeshBasicMaterial({ map:streetFace(n === "n", v), color:TF[n], fog:false })),
      s:once("m:ss" + n, () => new T.MeshBasicMaterial({ color:TS[n], fog:false })) });
    const M0 = mats(modeOf(night));
    const gr = new T.Mesh(new T.PlaneGeometry(320, 13.6), M0.g); gr.rotation.x = -Math.PI / 2; gr.position.set(0, -0.005, 13.6 / 2 - 0.04); g.add(gr);   // 足もとの地面（ガラスの下まで）
    const fc = new T.Mesh(new T.PlaneGeometry(320, 38), M0.f); fc.rotation.y = Math.PI; fc.position.set(0, 19 - 0.01, 13.56); g.add(fc);   // 向かいの建物（70m の絵をくり返す）
    const sk = new T.Mesh(new T.PlaneGeometry(320, 13.6), M0.s); sk.rotation.x = Math.PI / 2; sk.position.set(0, 37.9, 13.6 / 2 - 0.04); g.add(sk);   // 空（上を向いた時の天井。店の中は地面の 40m 下にあるので、本物の町には出ない）
    g.userData.street = { gr, fc, sk, mats, n:modeOf(night) }; return fc; }
  // 中にいる間に昼と夜が変わったら、外の通りを入れかえる
  function streetSet(g, night){ const S = g && g.userData && g.userData.street; if(!S) return; const n = modeOf(night); if(S.n === n) return; const M = S.mats(n); S.gr.material = M.g; S.fc.material = M.f; S.sk.material = M.s; S.n = n; }
  function vText(x, s, cx, cy, size, color){ x.fillStyle = color; x.font = "bold " + size + "px " + JP; x.textAlign = "center"; x.textBaseline = "middle"; const n = s.length; for(let i = 0; i < n; i++) x.fillText(s[i], cx, cy + (i - (n - 1) / 2) * size * 1.02); }
  let seedR = 1; const rnd = () => (seedR = (seedR * 9301 + 49297) % 233280) / 233280;

  /* ---------- 品物の形 ---------- */
  // 回転体の形（高さ順の [半径, 高さ]）。v（ラベルの縦）は点の番号の割合なので、高さ→v の換算を持つ
  function lathe(prof, seg){ const pts = prof.map(p => new T.Vector2(p[0], p[1])); const g = new T.LatheGeometry(pts, seg || 14); g.userData.h2v = (h) => { for(let i = 1; i < prof.length; i++){ if(h <= prof[i][1]){ const a = prof[i - 1][1], b = prof[i][1]; return (i - 1 + (b > a ? (h - a) / (b - a) : 0)) / (prof.length - 1); } } return 1; }; return g; }
  const PET = () => once("g:pet", () => lathe([[0, 0], [0.028, 0.002], [0.033, 0.01], [0.033, 0.04], [0.031, 0.05], [0.033, 0.06], [0.033, 0.1], [0.033, 0.14], [0.032, 0.155], [0.022, 0.18], [0.014, 0.193], [0.0145, 0.2], [0.0145, 0.21], [0, 0.211]]));
  const PET2L = () => once("g:pet2", () => lathe([[0, 0], [0.045, 0.004], [0.052, 0.02], [0.052, 0.08], [0.049, 0.1], [0.052, 0.12], [0.052, 0.2], [0.05, 0.23], [0.03, 0.28], [0.015, 0.3], [0.015, 0.315], [0, 0.316]]));
  const CAN = () => once("g:can", () => lathe([[0, 0], [0.026, 0.001], [0.033, 0.01], [0.033, 0.06], [0.033, 0.11], [0.029, 0.12], [0.027, 0.123], [0, 0.124]], 16));
  const CUP = () => once("g:cup", () => lathe([[0, 0], [0.04, 0], [0.042, 0.03], [0.045, 0.07], [0.048, 0.1], [0.049, 0.104], [0.03, 0.106], [0, 0.106]], 16));
  const BOXG = (w, h, d) => once("g:box" + w + "," + h + "," + d, () => { const g = new T.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; });
  // おにぎり（角の丸い三角を厚みにした形。前と後ろの面は 0〜1 の絵の位置にし直す）
  const ONI = () => once("g:oni", () => { const s = new T.Shape(), r = 0.012, P = [[-0.048, 0], [0.048, 0], [0, 0.083]];
    s.moveTo(P[0][0] + r, P[0][1]); s.lineTo(P[1][0] - r, P[1][1]); s.quadraticCurveTo(P[1][0], P[1][1], P[1][0] - r * 0.5, P[1][1] + r * 0.87); s.lineTo(P[2][0] + r * 0.5, P[2][1] - r * 0.87); s.quadraticCurveTo(P[2][0], P[2][1], P[2][0] - r * 0.5, P[2][1] - r * 0.87); s.lineTo(P[0][0] + r * 0.5, P[0][1] + r * 0.87); s.quadraticCurveTo(P[0][0], P[0][1], P[0][0] + r, P[0][1]);
    const g = new T.ExtrudeGeometry(s, { depth:0.032, bevelEnabled:true, bevelThickness:0.004, bevelSize:0.003, bevelSegments:2, curveSegments:4 }); g.translate(0, 0, -0.016); flatUV(g, -0.052, 0.052, -0.004, 0.087); return g; });
  // サンドイッチ（直角三角形の厚み）
  const SAND = () => once("g:sand", () => { const s = new T.Shape(); s.moveTo(-0.055, 0); s.lineTo(0.055, 0); s.lineTo(-0.055, 0.1); s.lineTo(-0.055, 0); const g = new T.ExtrudeGeometry(s, { depth:0.05, bevelEnabled:false }); g.translate(0, 0, -0.025); flatUV(g, -0.055, 0.055, 0, 0.1); return g; });
  function flatUV(g, x0, x1, y0, y1){ const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for(let i = 0; i < p.count; i++){ if(Math.abs(n.getZ(i)) > 0.7) uv.setXY(i, (p.getX(i) - x0) / (x1 - x0), (p.getY(i) - y0) / (y1 - y0)); else uv.setXY(i, 0.02, 0.02); } uv.needsUpdate = true; }
  const BALL = (r, sx, sy) => once("g:ball" + r + sx + sy, () => { const g = new T.SphereGeometry(r, 10, 7); g.scale(sx || 1, sy || 1, sx || 1); g.translate(0, r * (sy || 1), 0); return g; });

  /* ---------- ラベルの絵 ---------- */
  // 回転体のラベル: 帯（下 a 〜 上 b の高さ）に色と名前。名前は前（u=0）と後ろ（u=0.5）に書く
  function latheTex(key, g, o){ return once("t:" + key, () => canvasTex(256, 256, (x, w, h) => { const v = (hh) => (1 - g.userData.h2v(hh)) * h;
    x.fillStyle = o.body; x.fillRect(0, 0, w, h);
    if(o.liquid){ x.fillStyle = o.liquid; x.fillRect(0, v(o.fill || 0.17), w, h); }
    const y0 = v(o.b), y1 = v(o.a); x.fillStyle = o.band; x.fillRect(0, y0, w, y1 - y0);
    if(o.band2){ x.fillStyle = o.band2; x.fillRect(0, y0 + (y1 - y0) * 0.72, w, (y1 - y0) * 0.12); }
    if(o.cap){ x.fillStyle = o.cap; x.fillRect(0, 0, w, v(o.capH)); }
    for(const cx of [0, w / 2, w]){ if(o.vert) vText(x, o.t, cx, (y0 + y1) / 2, Math.min(26, (y1 - y0) / (o.t.length + 0.5)), o.ink); else fitText(x, o.t, cx, (y0 + y1) / 2, w * 0.36, Math.min(30, (y1 - y0) * 0.36), o.ink);
      if(o.sub) fitText(x, o.sub, cx, y1 - (y1 - y0) * 0.13, w * 0.34, 12, o.ink, "600"); } })); }
  function faceTex(key, w, h, draw){ return once("t:" + key, () => canvasTex(w, h, draw)); }
  function yenTag(x, s, X, Y, w, h, col){ x.fillStyle = col || "#fff7b0"; x.fillRect(X, Y, w, h); x.fillStyle = "#c0151d"; x.font = "bold " + Math.round(h * 0.7) + "px " + JP; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(s, X + w / 2, Y + h / 2 + 1, w - 2); };

  /* ---------- 品物の一覧（名前は架空の一般名） ---------- */
  const DRINK = [
    ["天然水", "#e3f1fa", "#2f86d8", "#ffffff", "#2a6fc4", "#d7ecf8"], ["緑茶", "#cfe3a8", "#2c7a37", "#ffffff", "#1d5a26", "#a9c45a"], ["ほうじ茶", "#e7d2b4", "#6b3f1e", "#ffffff", "#4a2a10", "#9a6530"],
    ["麦茶", "#f3dfb2", "#c98a2c", "#ffffff", "#7a4a10", "#c08640"], ["スポーツドリンク", "#e8f2f8", "#1d5fb8", "#ffffff", "#1d5fb8", "#e6f0f6"], ["炭酸水", "#e8f5ee", "#139a55", "#ffffff", "#0f7a40", "#e3f3ea"],
    ["ミルクティー", "#efe2cf", "#b02232", "#ffffff", "#8a1424", "#d9b48a"], ["オレンジ", "#ffe1a8", "#f39a1e", "#ffffff", "#e06a00", "#f6a52a"], ["コーラ", "#3a1a0c", "#c8102e", "#ffffff", "#9a0c22", "#2a1208"],
    ["カフェラテ", "#e9dccb", "#5a3a22", "#f5e6d0", "#3a2414", "#c9a27c"], ["レモン水", "#fbf7d8", "#e8c400", "#3a3a00", "#d0b000", "#f4efb0"], ["ジャスミン茶", "#eef3d8", "#4a8a3a", "#ffffff", "#2f6a2a", "#cfd98a"]];
  const CANS = [["ブラック", "#141414", "#d8b45a"], ["微糖", "#5a2e14", "#ffffff"], ["カフェオレ", "#e8d6be", "#6b3f1e"], ["サイダー", "#e8f6ff", "#1a73d0"], ["エナジー", "#1a1a1a", "#9be020"], ["トマト", "#c81e1e", "#ffffff"], ["コーンスープ", "#f4c430", "#6b3f00"], ["おしるこ", "#6b1f2a", "#ffffff"]];
  const BIG = [["天然水 2L", "#e3f1fa", "#2f86d8", "#ffffff", "#2a6fc4", "#d7ecf8"], ["緑茶 2L", "#cfe3a8", "#2c7a37", "#ffffff", "#1d5a26", "#a9c45a"], ["麦茶 2L", "#f3dfb2", "#c98a2c", "#ffffff", "#7a4a10", "#c08640"], ["炭酸水 1.5L", "#e8f5ee", "#139a55", "#ffffff", "#0f7a40", "#e3f3ea"]];
  const ONIS = [["鮭", "#e8745a"], ["ツナマヨ", "#f0c23a"], ["梅", "#c2185b"], ["昆布", "#3a5a2a"], ["明太子", "#e05050"], ["おかか", "#8a5a2a"]];
  const BENTOS = [["から揚げ", ["#c9853a", "#b06a28"], 4], ["幕の内", ["#e8745a", "#f0d050", "#3a7a3a"], 6], ["デミカツ丼", ["#5a2a14", "#c9853a"], 3], ["のり弁", ["#1a1a1a", "#c9853a"], 3], ["ハンバーグ", ["#4a2414", "#e8c040"], 3], ["焼きそば", ["#a0642a", "#e0a040", "#3a7a3a"], 8]];
  const SANDS = [["たまご", "#f6e27a"], ["ハム", "#f0a8a8"], ["ミックス", "#9ccf6a"], ["カツ", "#b8742e"]];
  const CUPS = [["しょうゆ", "#c8102e", "#ffffff"], ["シーフード", "#1d5fb8", "#ffffff"], ["カレー", "#f0b400", "#5a2a00"], ["焼そば", "#e86a00", "#ffffff"], ["うどん", "#2e7d32", "#ffffff"], ["みそ", "#6d3b1f", "#ffffff"]];
  const SNACK = [["ポテト うすしお", "#f3c623", "#c8102e"], ["ポテト のりしお", "#2e7d32", "#ffffff"], ["コーンスナック", "#e86a00", "#ffffff"], ["チョコ", "#4a2414", "#f0d090"], ["グミ", "#e0408a", "#ffffff"], ["せんべい", "#a0642a", "#ffffff"], ["クッキー", "#1d5fb8", "#ffe090"], ["ビスケット", "#c8102e", "#ffffff"]];
  const BREAD = [["メロンパン", "#f2d36b", "#2e7d32"], ["あんぱん", "#c98a4a", "#c8102e"], ["カレーパン", "#c47a2a", "#e86a00"], ["クリームパン", "#f6e6b0", "#1d5fb8"], ["チョコパン", "#5a3a22", "#ffffff"], ["ロールパン", "#e0b070", "#8a4a1a"]];
  const GOODS = [["ティッシュ", 0.23, 0.09, 0.11, "#ffffff", "#3a8ad8"], ["歯みがき", 0.19, 0.045, 0.04, "#ffffff", "#e03030"], ["電池", 0.11, 0.16, 0.025, "#1a1a1a", "#f0c000"], ["マスク", 0.18, 0.1, 0.07, "#e8f2fb", "#1d5fb8"], ["洗剤", 0.12, 0.22, 0.07, "#e3f1fa", "#1d5fb8"], ["シャンプー", 0.09, 0.2, 0.05, "#f6e6f0", "#c0408a"], ["ばんそうこう", 0.1, 0.14, 0.03, "#ffffff", "#e86a00"], ["ゴミ袋", 0.16, 0.2, 0.03, "#2a2a2a", "#ffffff"]];
  // v292: ドラッグストアの品物（名前, 幅, 高さ, 奥行き, 地の色, 帯の色）。名前は一般的な呼び方で、本物の商品名ではない
  const MEDS = [["かぜ薬", 0.1, 0.14, 0.04, "#ffffff", "#1d5fb8"], ["胃腸薬", 0.09, 0.13, 0.04, "#fff4d6", "#2e7d32"], ["目薬", 0.06, 0.11, 0.03, "#e8f6fb", "#0a8ac0"], ["頭痛薬", 0.08, 0.12, 0.03, "#ffffff", "#d7262e"], ["湿布", 0.15, 0.2, 0.03, "#f3f7ec", "#3a8a3a"], ["ビタミン", 0.08, 0.13, 0.08, "#fff7d0", "#e86a00"], ["マスク", 0.18, 0.1, 0.07, "#e8f2fb", "#1d5fb8"], ["のど飴", 0.11, 0.15, 0.03, "#fdf0f4", "#c0408a"]];
  const COSME = [["化粧水", 0.06, 0.18, 0.06, "#f4f0fa", "#8a5ab0"], ["乳液", 0.06, 0.16, 0.06, "#fbf6ee", "#c08a40"], ["ハンドクリーム", 0.05, 0.14, 0.03, "#ffffff", "#e06a8a"], ["日焼け止め", 0.05, 0.15, 0.035, "#e9f7ff", "#f0a000"], ["リップ", 0.03, 0.1, 0.02, "#fff0f0", "#d7262e"], ["ボディソープ", 0.09, 0.22, 0.06, "#eef8f2", "#2e8b57"], ["ヘアワックス", 0.07, 0.07, 0.07, "#1a1a1a", "#f0c000"], ["ひげそり", 0.05, 0.16, 0.025, "#eef2f6", "#1d5fb8"]];
  const FOOD = [["カレー（箱）", 0.13, 0.17, 0.035, "#f0b400", "#5a2a00"], ["パスタ", 0.08, 0.26, 0.04, "#1d5fb8", "#ffffff"], ["シリアル", 0.2, 0.28, 0.07, "#e86a00", "#ffffff"], ["しょうゆ", 0.08, 0.24, 0.08, "#c8102e", "#ffffff"], ["サバ缶", 0.1, 0.035, 0.1, "#1d5fb8", "#ffffff"], ["のり", 0.2, 0.25, 0.02, "#1a1a1a", "#f0d050"]];
  const MAGS = [["週刊ニュース", "#c8102e"], ["まんが", "#f0b400"], ["おでかけ岡山", "#2e7d32"], ["クルマ", "#1a1a1a"], ["料理", "#e86a00"], ["ファッション", "#e0408a"], ["ゲーム", "#1d5fb8"], ["住まい", "#6b8e23"]];

  /* ---------- 品物を 1 種類ずつ作る（形・材質） ---------- */
  function product(kind, i){ return once("p:" + kind + i, () => {
    if(kind === "pet"){ const d = DRINK[i], g = PET(); return { g, m:MP({ map:latheTex("pet" + i, g, { body:d[5], liquid:d[1], fill:0.16, band:d[2], a:0.06, b:0.155, ink:d[3], cap:d[4], capH:0.196, t:d[0], vert:d[0].length <= 5 }), roughness:0.25 }), w:0.07, h:0.21, d:0.07 }; }
    if(kind === "pet2"){ const d = BIG[i], g = PET2L(); return { g, m:MP({ map:latheTex("pet2" + i, g, { body:d[5], liquid:d[1], fill:0.24, band:d[2], a:0.12, b:0.2, ink:d[3], cap:d[4], capH:0.3, t:d[0] }), roughness:0.25 }), w:0.105, h:0.316, d:0.105 }; }
    if(kind === "can"){ const d = CANS[i], g = CAN(); return { g, m:MP({ map:latheTex("can" + i, g, { body:"#c8ccd0", band:d[1], band2:d[2], a:0.012, b:0.112, ink:d[2], t:d[0], vert:true }), metalness:0.45, roughness:0.35 }), w:0.068, h:0.124, d:0.068 }; }
    if(kind === "cup"){ const d = CUPS[i], g = CUP(); return { g, m:MP({ map:latheTex("cup" + i, g, { body:"#ffffff", band:d[1], a:0.01, b:0.1, ink:d[2], cap:"#f4f4f4", capH:0.104, t:d[0], sub:"カップめん" }) }), w:0.1, h:0.106, d:0.1 }; }
    if(kind === "oni"){ const d = ONIS[i]; return { g:ONI(), m:[MP({ map:faceTex("oni" + i, 128, 128, (x, w, h) => { x.fillStyle = "#f8f6f0"; x.fillRect(0, 0, w, h); x.fillStyle = "#1c2418"; x.beginPath(); x.moveTo(w * 0.32, h); x.lineTo(w * 0.68, h); x.lineTo(w * 0.62, h * 0.38); x.lineTo(w * 0.38, h * 0.38); x.fill();
        x.fillStyle = d[1]; x.fillRect(w * 0.2, h * 0.3, w * 0.6, h * 0.16); fitText(x, d[0], w / 2, h * 0.38, w * 0.56, 16, "#fff"); x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(w * 0.15, h * 0.62, w * 0.1, h * 0.25); }), roughness:0.3 }), MP({ color:0xf3f1ea, roughness:0.3 })], w:0.1, h:0.09, d:0.04 }; }
    if(kind === "sand"){ const d = SANDS[i]; return { g:SAND(), m:[MP({ map:faceTex("sand" + i, 128, 128, (x, w, h) => { x.fillStyle = "#e9c98e"; x.fillRect(0, 0, w, h); x.fillStyle = "#f7ecd2"; x.beginPath(); x.moveTo(6, 6); x.lineTo(w - 10, 6); x.lineTo(6, h - 10); x.fill(); x.fillStyle = d[1]; x.beginPath(); x.moveTo(14, 40); x.lineTo(w - 40, 40); x.lineTo(14, h - 30); x.fill(); x.fillStyle = "#1d5fb8"; x.fillRect(0, h - 22, w, 22); fitText(x, d[0] + "サンド", w / 2, h - 11, w - 8, 13, "#fff"); }), roughness:0.25 }), MP({ color:0xe9c98e })], w:0.11, h:0.1, d:0.05 }; }
    if(kind === "bento"){ const d = BENTOS[i]; const top = faceTex("bento" + i, 192, 144, (x, w, h) => { x.fillStyle = "#1a1a1a"; x.fillRect(0, 0, w, h); x.fillStyle = "#faf8f2"; x.fillRect(10, 10, w * 0.45, h - 20); for(let k = 0; k < 40; k++){ x.fillStyle = "rgba(0,0,0,.06)"; x.fillRect(12 + Math.random() * w * 0.43, 12 + Math.random() * (h - 24), 3, 2); }
        const C = d[1]; for(let k = 0; k < d[2] * 3; k++){ x.fillStyle = C[k % C.length]; const cx = w * 0.55 + Math.random() * w * 0.38, cy = 16 + Math.random() * (h - 32), r = 8 + Math.random() * 10; x.beginPath(); x.ellipse(cx, cy, r, r * 0.8, Math.random() * 3, 0, 7); x.fill(); }
        x.fillStyle = "#e03030"; x.fillRect(w * 0.08, h * 0.08, w * 0.12, h * 0.1); x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(w * 0.6, 4, w * 0.3, 8); yenTag(x, d[0], w * 0.05, h - 30, w * 0.5, 22, "#ffffff"); });
        const side = MP({ color:0x151515 }); return { g:BOXG(0.2, 0.05, 0.15), m:[side, side, MP({ map:top, roughness:0.2 }), side, side, side], w:0.2, h:0.05, d:0.15 }; }
    if(kind === "bag"){ const d = SNACK[i]; const f = MP({ map:faceTex("bag" + i, 128, 176, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, d[1]); gr.addColorStop(1, shade(d[1], -30)); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10);
        x.fillStyle = "rgba(255,255,255,.85)"; x.beginPath(); x.ellipse(w / 2, h * 0.62, w * 0.32, h * 0.17, 0, 0, 7); x.fill(); x.fillStyle = shade(d[1], 30); x.beginPath(); x.ellipse(w / 2, h * 0.62, w * 0.22, h * 0.11, 0, 0, 7); x.fill();
        const t = d[0].split(" "); fitText(x, t[0], w / 2, h * 0.26, w - 12, 22, d[2]); if(t[1]) fitText(x, t[1], w / 2, h * 0.4, w - 16, 15, d[2]); }), roughness:0.3, metalness:0.15 }), s = MP({ color:new T.Color(d[1]).getHex(), roughness:0.3 });
      return { g:BOXG(0.15, 0.21, 0.05), m:[s, s, s, s, f, f], w:0.155, h:0.21, d:0.05 }; }
    if(kind === "bread"){ const d = BREAD[i]; const f = MP({ map:faceTex("bread" + i, 128, 96, (x, w, h) => { x.fillStyle = "#f4f2ec"; x.fillRect(0, 0, w, h); x.fillStyle = d[1]; x.beginPath(); x.ellipse(w / 2, h * 0.58, w * 0.38, h * 0.3, 0, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.3)"; x.beginPath(); x.ellipse(w * 0.4, h * 0.5, w * 0.12, h * 0.08, 0, 0, 7); x.fill(); x.fillStyle = d[2]; x.fillRect(0, 0, w, h * 0.24); fitText(x, d[0], w / 2, h * 0.12, w - 8, 15, "#fff"); }), roughness:0.25 }), s = MP({ color:0xf2efe8, roughness:0.25 });
      return { g:BOXG(0.13, 0.07, 0.14), m:[s, s, f, s, f, s], w:0.135, h:0.07, d:0.14, top:true }; }
    if(kind === "goods" || kind === "food" || kind === "med" || kind === "cos"){ const d = (kind === "goods" ? GOODS : kind === "med" ? MEDS : kind === "cos" ? COSME : FOOD)[i]; const f = MP({ map:faceTex(kind + i, 128, Math.max(64, Math.round(128 * d[2] / d[1])), (x, w, h) => { x.fillStyle = d[4]; x.fillRect(0, 0, w, h); x.fillStyle = d[5]; x.fillRect(0, h * 0.62, w, h * 0.38); x.fillRect(0, 0, w, h * 0.06);
        if(h > w * 1.4) vText(x, d[0].replace(/（.*）/, ""), w / 2, h * 0.38, Math.min(22, h * 0.5 / d[0].length), d[5] === "#ffffff" ? "#1a1a1a" : d[5]); else fitText(x, d[0], w / 2, h * 0.34, w - 10, Math.min(24, h * 0.3), d[5] === "#ffffff" ? "#1a1a1a" : d[5]); }), roughness:0.45 }), s = MP({ color:new T.Color(d[4]).getHex() });
      return { g:BOXG(d[1], d[2], d[3]), m:[s, s, s, s, f, s], w:d[1] + 0.006, h:d[2], d:d[3] }; }
    if(kind === "mag"){ const d = MAGS[i]; const f = MP({ map:faceTex("mag" + i, 128, 170, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, shade(d[1], 40)); gr.addColorStop(1, shade(d[1], -20)); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, 38); fitText(x, d[0], w / 2, 20, w - 8, 22, d[1]);
        x.fillStyle = "rgba(255,255,255,.75)"; x.beginPath(); x.ellipse(w * 0.55, h * 0.62, w * 0.3, h * 0.24, 0, 0, 7); x.fill(); for(let k = 0; k < 4; k++){ x.fillStyle = k % 2 ? "#ffe000" : "#ffffff"; x.fillRect(8, 52 + k * 22, w * 0.42, 12); } yenTag(x, "¥" + (380 + i * 70), w - 54, h - 24, 50, 18, "#ffffff"); }), roughness:0.3 }), s = MP({ color:0xffffff });
      return { g:BOXG(0.18, 0.25, 0.008), m:[s, s, s, s, f, s], w:0.19, h:0.25, d:0.008 }; }
    if(kind === "milk"){ const L = [["牛乳", "#1d5fb8"], ["低脂肪", "#2e7d32"], ["豆乳", "#a0642a"], ["のむヨーグルト", "#e0408a"]][i]; const f = MP({ map:faceTex("milk" + i, 64, 160, (x, w, h) => { x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, h); x.fillStyle = L[1]; x.fillRect(0, h * 0.62, w, h * 0.38); x.fillRect(0, 0, w, h * 0.12); vText(x, L[0].slice(0, 4), w / 2, h * 0.38, 15, L[1]); }) }), s = MP({ color:0xf8f8f8 });
      return { g:BOXG(0.07, 0.2, 0.07), m:[f, f, s, s, f, f], w:0.074, h:0.2, d:0.07 }; }
    if(kind === "tray"){ const L = [["豚こま", "#e8a0a0", "#c86a6a"], ["鶏もも", "#f0c8b0", "#e0a080"], ["牛こま", "#b8323a", "#8a1a22"], ["ひき肉", "#d88080", "#b05050"], ["さけ", "#f08a6a", "#ffffff"], ["さば", "#8a9aa8", "#c8d0d8"], ["刺身", "#e03040", "#ffffff"], ["あじ", "#9aa8b4", "#d8dee4"]][i];
      const top = faceTex("tray" + i, 160, 112, (x, w, h) => { x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, h); x.fillStyle = "#e8e8e8"; x.fillRect(6, 6, w - 12, h - 12); for(let k = 0; k < 9; k++){ x.fillStyle = k % 3 ? L[1] : L[2]; x.beginPath(); x.ellipse(24 + (k % 3) * 46 + Math.random() * 8, 24 + Math.floor(k / 3) * 30 + Math.random() * 6, 26, 14, Math.random(), 0, 7); x.fill(); }
        x.fillStyle = "rgba(255,255,255,.22)"; x.fillRect(10, 8, w - 20, 10); yenTag(x, L[0], w - 70, h - 26, 64, 20, "#ffffff"); });
      const s = MP({ color:0xf4f4f4 }); return { g:BOXG(0.19, 0.035, 0.13), m:[s, s, MP({ map:top, roughness:0.15 }), s, s, s], w:0.195, h:0.035, d:0.13, top:true }; }
    if(kind === "egg"){ const top = faceTex("egg", 160, 64, (x, w, h) => { x.fillStyle = "#d8e6ee"; x.fillRect(0, 0, w, h); for(let k = 0; k < 10; k++){ x.fillStyle = "#f0e0c4"; x.beginPath(); x.ellipse(16 + (k % 5) * 32, 16 + Math.floor(k / 5) * 32, 13, 12, 0, 0, 7); x.fill(); } x.fillStyle = "#e86a00"; x.fillRect(w - 40, 0, 40, 18); fitText(x, "たまご", w - 20, 9, 38, 11, "#fff"); });
      const s = MP({ color:0xd8e6ee, roughness:0.2 }); return { g:BOXG(0.27, 0.07, 0.11), m:[s, s, MP({ map:top, roughness:0.2 }), s, s, s], w:0.275, h:0.07, d:0.11, top:true }; }
    if(kind === "tofu"){ const L = [["絹豆腐", "#1d5fb8"], ["木綿豆腐", "#2e7d32"], ["納豆", "#c8102e"], ["ヨーグルト", "#e0408a"]][i]; const top = faceTex("tofu" + i, 96, 80, (x, w, h) => { x.fillStyle = "#f6f6f2"; x.fillRect(0, 0, w, h); x.fillStyle = L[1]; x.fillRect(0, 0, w, h * 0.35); fitText(x, L[0], w / 2, h * 0.18, w - 6, 16, "#fff"); });
      const s = MP({ color:0xf6f6f2 }); return { g:BOXG(0.12, 0.05, 0.1), m:[s, s, MP({ map:top }), s, MP({ map:top }), s], w:0.125, h:0.05, d:0.1, top:true }; }
    if(kind === "rice"){ const f = MP({ map:faceTex("rice", 120, 160, (x, w, h) => { x.fillStyle = "#f4ead6"; x.fillRect(0, 0, w, h); x.fillStyle = "#2e7d32"; x.fillRect(0, h * 0.7, w, h * 0.3); vText(x, "岡山県産米", w * 0.5, h * 0.36, 18, "#1a1a1a"); fitText(x, "5kg", w / 2, h * 0.84, w - 10, 22, "#fff"); }) }), s = MP({ color:0xf4ead6 });
      return { g:BOXG(0.28, 0.4, 0.09), m:[s, s, s, s, f, s], w:0.29, h:0.4, d:0.09 }; }
    return null; }); }
  function shade(hex, a){ const c = new T.Color(hex); const k = a / 100; c.r = Math.max(0, Math.min(1, c.r + k)); c.g = Math.max(0, Math.min(1, c.g + k)); c.b = Math.max(0, Math.min(1, c.b + k)); return "#" + c.getHexString(); }
  const N = { pet:DRINK.length, pet2:BIG.length, can:CANS.length, cup:CUPS.length, oni:ONIS.length, sand:SANDS.length, bento:BENTOS.length, bag:SNACK.length, bread:BREAD.length, goods:GOODS.length, food:FOOD.length, med:MEDS.length, cos:COSME.length, mag:MAGS.length, milk:4, tray:8, egg:1, tofu:4, rice:1 };

  /* ---------- 野菜・果物（形と表面の絵） ---------- */
  function mergeGeos(list){ const parts = list.map(q => q.index ? q.toNonIndexed() : q); const out = new T.BufferGeometry();
    for(const k of ["position", "normal", "uv"]){ const n = parts.reduce((a, q) => a + q.attributes[k].array.length, 0), A = new Float32Array(n); let o = 0; for(const q of parts){ A.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(A, k === "uv" ? 2 : 3)); } return out; }
  const sphereTex = (key, draw) => once("t:pr" + key, () => canvasTex(128, 64, draw));
  function produce(kind){ return once("pr:" + kind, () => {
    const sph = (r, sx, sy) => { const q = new T.SphereGeometry(r, 12, 9); q.scale(sx || 1, sy || 1, sx || 1); q.translate(0, r * (sy || 1), 0); return q; };
    const spots = (q, w, h, c, n, sz) => { for(let i = 0; i < n; i++){ q.fillStyle = c; q.fillRect(Math.random() * w, Math.random() * h, sz || 2, sz || 2); } };
    if(kind === "cabbage") return { g:sph(0.085, 1, 0.88), m:M({ roughness:0.7, map:sphereTex(kind, (q, w, h) => { const gr = q.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#c9e3a0"); gr.addColorStop(1, "#6fa64a"); q.fillStyle = gr; q.fillRect(0, 0, w, h); q.strokeStyle = "rgba(240,250,220,.7)"; q.lineWidth = 1.5; for(let i = 0; i < 14; i++){ const x0 = Math.random() * w; q.beginPath(); q.moveTo(x0, 0); q.quadraticCurveTo(x0 + 8, h * 0.5, x0 + (Math.random() - 0.5) * 30, h); q.stroke(); } }) }), r:0.085 };
    if(kind === "onion"){ const q = lathe([[0, 0], [0.02, 0.003], [0.04, 0.02], [0.045, 0.04], [0.038, 0.062], [0.02, 0.078], [0.006, 0.09], [0.002, 0.1], [0, 0.1]], 12); return { g:q, m:M({ roughness:0.6, map:once("t:onion", () => canvasTex(128, 64, (c, w, h) => { c.fillStyle = "#c99550"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(120,70,20,.5)"; for(let i = 0; i < 24; i++){ c.beginPath(); c.moveTo(i * w / 24, 0); c.lineTo(i * w / 24 + 3, h); c.stroke(); } })) }), r:0.045 }; }
    if(kind === "tomato") return { g:sph(0.04, 1, 0.82), m:M({ roughness:0.3, map:sphereTex(kind, (q, w, h) => { q.fillStyle = "#d7261e"; q.fillRect(0, 0, w, h); q.fillStyle = "#2e7d32"; q.fillRect(0, 0, w, 6); q.fillStyle = "rgba(255,255,255,.18)"; q.fillRect(0, 10, w, 6); }) }), r:0.04 };
    if(kind === "potato") return { g:sph(0.035, 1.3, 0.78), m:M({ roughness:0.85, map:sphereTex(kind, (q, w, h) => { q.fillStyle = "#b99363"; q.fillRect(0, 0, w, h); spots(q, w, h, "rgba(90,60,30,.6)", 60, 2); }) }), r:0.046 };
    if(kind === "apple") return { g:sph(0.045, 1, 0.9), m:M({ roughness:0.35, map:sphereTex(kind, (q, w, h) => { q.fillStyle = "#b8141e"; q.fillRect(0, 0, w, h); q.strokeStyle = "rgba(240,200,60,.35)"; for(let i = 0; i < 30; i++){ const x0 = Math.random() * w; q.beginPath(); q.moveTo(x0, 0); q.lineTo(x0 + 2, h * 0.7); q.stroke(); } q.fillStyle = "#4a2a10"; q.fillRect(0, 0, w, 3); }) }), r:0.045 };
    if(kind === "mikan") return { g:sph(0.034, 1, 0.8), m:M({ roughness:0.6, map:sphereTex(kind, (q, w, h) => { q.fillStyle = "#f2871a"; q.fillRect(0, 0, w, h); spots(q, w, h, "rgba(255,200,120,.4)", 200, 1); q.fillStyle = "#3a6a2a"; q.fillRect(0, 0, w, 3); }) }), r:0.035 };
    if(kind === "peach") return { g:sph(0.045, 1, 0.95), m:M({ roughness:0.8, map:sphereTex(kind, (q, w, h) => { const gr = q.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#f2a08a"); gr.addColorStop(0.6, "#f7d0b4"); gr.addColorStop(1, "#f6e2c4"); q.fillStyle = gr; q.fillRect(0, 0, w, h); }) }), r:0.046 };
    if(kind === "grape"){ const L = []; for(let k = 0; k < 22; k++){ const t = k / 22, y = 0.13 * (1 - t), rr = 0.035 * (1 - t * 0.7), a = k * 2.4; const b = new T.SphereGeometry(0.014, 7, 5); b.translate(Math.cos(a) * rr, y, Math.sin(a) * rr); L.push(b); } const st = new T.CylinderGeometry(0.003, 0.003, 0.03, 4); st.translate(0, 0.15, 0); L.push(st); const q = mergeGeos(L); q.rotateZ(Math.PI / 2); q.translate(0.07, 0.015, 0); return { g:q, m:M({ color:0x4a1f4f, roughness:0.35 }), r:0.075 }; }
    if(kind === "carrot"){ const q = lathe([[0, 0], [0.008, 0.01], [0.014, 0.06], [0.018, 0.13], [0.016, 0.15], [0, 0.152]], 8); q.rotateZ(Math.PI / 2); q.translate(0.076, 0.017, 0); return { g:q, m:M({ color:0xe8701a, roughness:0.6 }), r:0.076 }; }
    return null; }); }

  /* ---------- 店 1 軒を作る ---------- */
  // 店の色（ロゴは描かず、壁の帯・レジの前・制服の色だけ）
  function brandOf(name){ const n = String(name || "");
    if(/ローソン/.test(n)) return { a:"#1a63b0", b:"#ffffff", c:"#5aa0e0" };
    if(/ファミリーマート|ファミマ/.test(n)) return { a:"#0a9a52", b:"#0b4ea2", c:"#6cc59a" };
    if(/セブン/.test(n)) return { a:"#f58220", b:"#00843d", c:"#e60012" };
    if(/ミニストップ/.test(n)) return { a:"#0b4ea2", b:"#ffd800", c:"#0b4ea2" };
    if(/ヤマザキ|デイリー/.test(n)) return { a:"#e60012", b:"#ffffff", c:"#f08080" };
    if(/ポプラ|生活彩家/.test(n)) return { a:"#e8501a", b:"#ffffff", c:"#f5a070" };
    if(/マルナカ|山陽マルナカ/.test(n)) return { a:"#d7262e", b:"#ffffff", c:"#f2a0a0" };
    if(/ハローズ/.test(n)) return { a:"#e8501a", b:"#ffd800", c:"#f5a070" };
    if(/天満屋ハピー/.test(n)) return { a:"#2e7d32", b:"#ffffff", c:"#9ccf6a" };
    if(/イオン|マックスバリュ/.test(n)) return { a:"#b4007f", b:"#ffffff", c:"#e080c0" };
    return { a:"#2a6fb0", b:"#ffffff", c:"#8ab8e0" }; }

  /* v290: 床に落ちる柔らかい影（什器の足もと・壁ぎわ）。光を焼かない店でも、物が床に置かれて見えるように */
  const AO = {};
  function aoTex(kind){ if(AO[kind]) return AO[kind]; let t;
    if(kind === "rect") t = canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.filter = "blur(11px)"; x.fillStyle = "#000"; x.fillRect(20, 20, w - 40, h - 40); x.filter = "none"; });
    else t = canvasTex(8, 64, (x, w, h) => { const up = kind === "top", gr = x.createLinearGradient(0, up ? 0 : h, 0, up ? h : 0); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.35, "rgba(0,0,0,.45)"); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(0, 0, w, h); });   // base: 下が濃い  top: 上が濃い
    return (AO[kind] = t); }
  function aoMat(kind, op){ const m = new T.MeshBasicMaterial({ map:aoTex(kind), color:0x000000, transparent:true, opacity:op, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }); m.userData.ao = true; return m; }
  // v290: 置き台の足元の影。四角い板の中心は濃く、置き台の縁から外へ r だけ薄くなる（置き台の大きさに関係なく同じにじみ幅）
  function aoSoftTex(){ if(AO.soft) return AO.soft; const t = canvasTex(64, 64, (x, w, h) => { const im = x.createImageData(w, h); for(let j = 0; j < h; j++) for(let i = 0; i < w; i++){
      const f = (u) => { u = Math.min(1, Math.abs(u - 31.5) / 31.5); const k = 1 - u; return k * k * (3 - 2 * k); }; const k = (j * w + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 0; im.data[k + 3] = Math.round(255 * f(i) * f(j)); }
      x.putImageData(im, 0, 0); }); t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.magFilter = T.LinearFilter; AO.soft = t; return t; }
  function softGeo(w, d, r){ const xs = [-w / 2 - r, -w / 2, w / 2, w / 2 + r], zs = [-d / 2 - r, -d / 2, d / 2, d / 2 + r], us = [0, 0.5, 0.5, 1];
    const pos = [], uv = [], idx = []; for(let j = 0; j < 4; j++) for(let i = 0; i < 4; i++){ pos.push(xs[i], 0, zs[j]); uv.push(us[i], us[j]); }
    for(let j = 0; j < 3; j++) for(let i = 0; i < 3; i++){ const a = j * 4 + i, b = a + 1, c = a + 4, e = c + 1; idx.push(a, c, b, b, c, e); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
  function aoPass(g, col, W2, D, H){ const fm = new T.MeshBasicMaterial({ map:aoSoftTex(), color:0x000000, transparent:true, opacity:0.5, depthWrite:false, side:T.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }); fm.userData.ao = true;
    for(const c of col){ const w = c.x1 - c.x0, d = c.z1 - c.z0; if(!(w > 0.05 && d > 0.05) || w > 2 * W2 - 0.3 && d > D - 1) continue;
      const sgq = softGeo(w, d, 0.38); sgq.userData.free = true; const m = new T.Mesh(sgq, fm); m.position.set((c.x0 + c.x1) / 2, 0.004, (c.z0 + c.z1) / 2); m.renderOrder = 1; g.add(m); }
    const plane = new T.PlaneGeometry(1, 1), wm = aoMat("base", 0.32), cm = aoMat("top", 0.14);
    for(const [len, x, z, ry] of [[2 * W2, 0, -D + 0.005, 0], [D, -W2 + 0.005, -D / 2, Math.PI / 2], [D, W2 - 0.005, -D / 2, -Math.PI / 2]]){
      const a = new T.Mesh(plane, wm); a.scale.set(len, 0.55, 1); a.position.set(x, 0.275, z); a.rotation.y = ry; a.renderOrder = 1; g.add(a);
      const b = new T.Mesh(plane, cm); b.scale.set(len, 0.4, 1); b.position.set(x, H - 0.2, z); b.rotation.y = ry; b.renderOrder = 1; g.add(b); } }
  function build(kind, name, h){
    const CATS = h.CATS, g = new T.Group(); g.name = "lifeShop"; const col = [], acts = [], staff = [];
    const conv = kind === "conv", drug = kind === "drug", W2 = conv ? 5 : drug ? 7 : 11, D = conv ? 14 : drug ? 18 : 26, H = conv ? 2.9 : drug ? 3.0 : 3.8, br = brandOf(name);
    seedR = Math.abs(Math.round((String(name).length * 131 + (conv ? 7 : 3)) % 233280)) + 1;
    const inst = new Map(); const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1);
    // 什器の座標（x, z, 向き ry）から店の座標へ。品物は什器の中の位置（lx 横・ly 高さ・lz 前後、前が +z）で置く
    const fx = (F, lx, lz) => [F.x + lx * Math.cos(F.ry) + lz * Math.sin(F.ry), F.z - lx * Math.sin(F.ry) + lz * Math.cos(F.ry)];
    function put(kind2, i, F, lx, ly, lz, ry, tilt){ const P = product(kind2, i); if(!P) return; const k = kind2 + ":" + i; let L = inst.get(k); if(!L){ L = { P, m:[] }; inst.set(k, L); }
      const [x, z] = fx(F, lx + (rnd() - 0.5) * 0.004, lz + (rnd() - 0.5) * 0.004); _p.set(x, ly, z); _e.set(tilt || 0, F.ry + (ry || 0) + (rnd() - 0.5) * 0.06, 0, "YXZ"); _q.setFromEuler(_e); const j = 1 + (rnd() - 0.5) * 0.03; _s.set(j, 1 + (rnd() - 0.5) * 0.02, j); _m.compose(_p, _q, _s); _s.set(1, 1, 1); L.m.push(_m.clone()); }
    const box = (w, hh, d, x, y, z, mat, c, ry) => { const m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); if(ry) m.rotation.y = ry; m.receiveShadow = true; g.add(m); if(c){ const ca = Math.abs(Math.cos(ry || 0)), hw = ca > 0.5 ? w / 2 : d / 2, hd = ca > 0.5 ? d / 2 : w / 2; col.push({ x0:x - hw, x1:x + hw, z0:z - hd, z1:z + hd }); } return m; };
    const shift = (F, lz) => { const [x, z] = fx(F, 0, lz); return { x, z, ry:F.ry }; };
    const inF = (F, w, hh, d, lx, ly, lz, mat) => { const m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat); const [x, z] = fx(F, lx, lz); m.position.set(x, ly, z); m.rotation.order = "YXZ"; m.rotation.y = F.ry; m.receiveShadow = true; g.add(m); return m; };
    const colF = (F, w, d) => { const ca = Math.abs(Math.cos(F.ry)), hw = ca > 0.5 ? w / 2 : d / 2, hd = ca > 0.5 ? d / 2 : w / 2; col.push({ x0:F.x - hw, x1:F.x + hw, z0:F.z - hd, z1:F.z + hd }); };
    const actF = (F, cat, w, lab, k) => { const [x, z] = fx(F, 0, 0.95); acts.push({ k:k || "shelf", cat, lab:lab || (CATS[cat] || "") + "を見る", x, z, r:Math.max(1.0, w / 2) }); };

    /* 材質 */
    const metal = once("m:metal", () => M({ color:0xd9dcde, metalness:0.35, roughness:0.4 })), dark = once("m:dark", () => M({ color:0x2a2d31, metalness:0.2, roughness:0.5 })), white = once("m:white", () => M({ color:0xf4f4f2, roughness:0.6 }));
    const peg = once("m:peg", () => M({ map:(() => { const t = canvasTex(64, 64, (x, w, hh) => { x.fillStyle = "#e9eaea"; x.fillRect(0, 0, w, hh); x.fillStyle = "#c4c6c8"; for(let a = 8; a < w; a += 16) for(let b = 8; b < hh; b += 16){ x.beginPath(); x.arc(a, b, 2, 0, 7); x.fill(); } }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(8, 6); return t; })(), roughness:0.6 }));
    const railT = once("t:rail", () => { const t = canvasTex(512, 24, (x, w, hh) => { x.fillStyle = "#f7f5ef"; x.fillRect(0, 0, w, hh); for(let i = 0; i < 8; i++){ const a = 6 + i * 64; x.fillStyle = i % 3 === 1 ? "#f2d774" : "#ffffff"; x.fillRect(a, 3, 44, hh - 6); x.strokeStyle = "rgba(60,60,80,.35)"; x.strokeRect(a, 3, 44, hh - 6); x.fillStyle = i % 3 === 1 ? "#d9463b" : "#2a2a3a"; x.font = "bold 12px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("¥" + (98 + ((i * 37) % 9) * 20), a + 22, hh / 2 + 1); } }); t.wrapS = T.RepeatWrapping; return t; });
    const railM = new Map(), railFor = (len) => { const k = Math.max(1, Math.round(len * 2)); let m = railM.get(k); if(!m){ const t = railT.clone(); t.needsUpdate = true; t.repeat.set(k / 2 / 1.0, 1); m = M({ map:t, roughness:0.5 }); railM.set(k, m); } return m; };
    const glass = once("m:glass", () => new T.MeshStandardMaterial({ map:WHITE(), emissiveMap:WHITE(), color:0xdfeff5, transparent:true, opacity:0.14, roughness:0.05, metalness:0.1, envMapIntensity:0.6, depthWrite:false }));
    const glow = once("m:glow", () => new T.MeshBasicMaterial({ color:0xffffff, map:WHITE() }));
    const brandM = once("m:br" + br.a, () => M({ color:new T.Color(br.a).getHex(), roughness:0.45 })), brandB = once("m:bb" + br.b, () => M({ color:new T.Color(br.b).getHex(), roughness:0.45 }));

    /* 床・天井・壁 */
    const floorT = once("t:floor" + kind, () => { const t = canvasTex(256, 256, (x, w, hh) => { x.fillStyle = conv ? "#c9c6bf" : "#c4beb2"; x.fillRect(0, 0, w, hh); for(let i = 0; i < 40; i++){ x.strokeStyle = "rgba(255,255,255," + (0.04 + Math.random() * 0.06).toFixed(3) + ")"; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); const y0 = Math.random() * hh; x.moveTo(0, y0); x.bezierCurveTo(w * 0.3, y0 + (Math.random() - 0.5) * 60, w * 0.6, y0 + (Math.random() - 0.5) * 60, w, y0 + (Math.random() - 0.5) * 40); x.stroke(); } for(let i = 0; i < 900; i++){ x.fillStyle = "rgba(0,0,0," + (Math.random() * 0.05).toFixed(3) + ")"; x.fillRect(Math.random() * w, Math.random() * hh, 2, 2); } x.strokeStyle = "rgba(0,0,0,.13)"; x.lineWidth = 2; for(let i = 0; i <= 2; i++){ x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, hh); x.stroke(); x.beginPath(); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
    const fT = floorT.clone(); fT.needsUpdate = true; fT.repeat.set(W2, D / 2);
    box(2 * W2, 0.1, D, 0, -0.05, -D / 2, M({ map:fT, roughness:0.14, envMapIntensity:0.9, em:0.16 }));
    const ceilT = once("t:ceil", () => { const t = canvasTex(128, 128, (x, w, hh) => { x.fillStyle = "#ebeae6"; x.fillRect(0, 0, w, hh); for(let i = 0; i < 500; i++){ x.fillStyle = "rgba(0,0,0,.05)"; x.fillRect(Math.random() * w, Math.random() * hh, 1, 1); } x.strokeStyle = "#c8c8c4"; x.lineWidth = 3; x.strokeRect(0, 0, w, hh); }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
    const cT = ceilT.clone(); cT.needsUpdate = true; cT.repeat.set(2 * W2 / 0.6, D / 0.6);
    const ceil = new T.Mesh(new T.PlaneGeometry(2 * W2, D), M({ map:cT, roughness:0.9, em:0.28 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -D / 2); g.add(ceil);
    const wallM = M({ color:0xdcd8cf, roughness:0.85, em:0.18 });
    box(0.2, H, D, -W2 - 0.1, H / 2, -D / 2, wallM); box(0.2, H, D, W2 + 0.1, H / 2, -D / 2, wallM); box(2 * W2, H, 0.2, 0, H / 2, -D - 0.1, wallM);
    // 壁の上の店の色の帯（ロゴなし）
    for(const [w, x, z, ry] of [[2 * W2, 0, -D + 0.01, 0], [D, -W2 + 0.01, -D / 2, Math.PI / 2], [D, W2 - 0.01, -D / 2, -Math.PI / 2]]){ const b1 = new T.Mesh(new T.PlaneGeometry(w, 0.22), brandM); b1.position.set(x, H - 0.2, z); b1.rotation.y = ry; g.add(b1); const b2 = new T.Mesh(new T.PlaneGeometry(w, 0.07), brandB); b2.position.set(x, H - 0.35, z + (ry ? 0 : 0.001)); b2.rotation.y = ry; g.add(b2); }
    // 入口: ガラスの壁（外の光）と自動ドアの枠
    const outside = new T.MeshBasicMaterial({ color:0xf2e6cf, map:WHITE() }); const front = new T.Mesh(new T.PlaneGeometry(2 * W2, H), outside); front.position.set(0, H / 2, 0.06); front.rotation.y = Math.PI; g.add(front);
    for(let x = -W2; x <= W2 + 0.01; x += conv ? 1.25 : 2.2) box(0.07, H, 0.1, x, H / 2, 0, metal);
    box(2 * W2, 0.12, 0.12, 0, 2.3, 0, metal); box(2.0, 0.02, 1.2, 0, 0.011, -0.7, M({ color:0x3a3f44, roughness:0.95 }));   // 玄関マット
    const autoSign = new T.Mesh(new T.PlaneGeometry(0.5, 0.14), new T.MeshBasicMaterial({ map:once("t:auto", () => canvasTex(128, 36, (x, w, hh) => { x.fillStyle = "#1d5fb8"; x.fillRect(0, 0, w, hh); fitText(x, "自動ドア", w / 2, hh / 2, w - 6, 20, "#fff"); })) })); autoSign.position.set(0, 1.2, -0.02); g.add(autoSign);
    acts.push({ k:"out", lab:"店を出る", x:0, z:-0.6, r:1.2 });
    // 照明: 細長い光（光る板）と、明るさは点の光数個 + 天井からの全体の明るさ
    for(let z = -1.6; z > -D + 0.5; z -= conv ? 2.0 : 2.6) for(let x = -W2 + (conv ? 1.25 : 1.6); x < W2 - 0.5; x += conv ? 2.5 : 3.2){ const l = new T.Mesh(new T.BoxGeometry(1.5, 0.03, 0.12), glow); l.position.set(x, H - 0.02, z); g.add(l); }
    // （点の光は使わない。上の M の説明）

    /* ---- 什器 ---- */
    // 両面の棚（ゴンドラ）。lv: 段の数、fill(段, 高さ, 面) で品物を並べる
    function gondola(x, z, len, ry, hh, lv, fillA, fillB, catA, catB){ const F = { x, z, ry }, dep = 0.45;
      inF(F, len, 0.1, dep * 2 + 0.1, 0, 0.05, 0, dark); inF(F, len, hh, 0.03, 0, hh / 2, 0, peg); inF(F, 0.04, hh, dep * 2, -len / 2, hh / 2, 0, metal); inF(F, 0.04, hh, dep * 2, len / 2, hh / 2, 0, metal);
      for(const side of [1, -1]){ const fill = side > 0 ? fillA : fillB; if(!fill) continue; const Fs = { x, z, ry:ry + (side > 0 ? 0 : Math.PI) };
        for(let k = 0; k < lv; k++){ const y = 0.12 + k * (hh - 0.2) / lv; inF(Fs, len - 0.06, 0.02, dep, 0, y, dep / 2, metal); inF(Fs, len - 0.06, 0.035, 0.01, 0, y + 0.005, dep + 0.005, railFor(len - 0.06));
          fill(Fs, k, y + 0.012, len - 0.12, dep, (hh - 0.2) / lv - 0.04); } }
      colF(F, len, dep * 2 + 0.1);
      if(catA){ const Fa = { x, z, ry }; actF(Fa, catA, len); hangSign(Fa, catA, hh); }
      if(catB){ const Fb = { x, z, ry:ry + Math.PI }; actF(Fb, catB, len); hangSign(Fb, catB, hh); } }
    function hangSign(F, cat, hh){ const t = once("t:sign" + cat + br.a, () => canvasTex(256, 64, (x, w, h2) => { x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, h2); x.fillStyle = br.a; x.fillRect(0, 0, w, 14); fitText(x, CATS[cat] || cat, w / 2, 39, w - 12, 30, "#1a1a1a"); }));
      const m = new T.Mesh(new T.PlaneGeometry(0.9, 0.23), new T.MeshBasicMaterial({ map:t })); const [x, z] = fx(F, 0, 0.3); m.position.set(x, Math.min(H - 0.35, hh + 0.45), z); m.rotation.y = F.ry; g.add(m); }
    // 1 段に並べる: list = [[種類, 番号], …]。それぞれ fac 個ずつ横に並べ、奥へ deep 列
    function row(F, y, len, dep, gap, list, fac, deep, opt){ opt = opt || {}; let u = -len / 2, i = 0;
      while(true){ const it = list[i % list.length], P = product(it[0], it[1]); if(!P) break; const w = (P.w + 0.004), n = fac || 3; if(u + w > len / 2) break;
        for(let f = 0; f < n && u + w <= len / 2; f++, u += w){ const nd = Math.max(1, Math.min(deep || 2, Math.floor((dep - 0.02) / P.d))); for(let r = 0; r < nd; r++){ if(rnd() < (opt.gaps || 0.05) && r === 0 && f > 0) continue;
          const stack = P.top && gap > P.h * 2.2 ? Math.min(opt.stack || 2, Math.floor(gap / P.h)) : 1; for(let s2 = 0; s2 < stack; s2++) put(it[0], it[1], F, u + w / 2, y + s2 * P.h, dep - 0.02 - P.d / 2 - r * (P.d + 0.004) - (opt.back || 0), opt.ry || 0, opt.tilt || 0); } }
        u += 0.012; i++; } }
    // 傾いた冷蔵の段（オープンケース）
    // v290: 中の壁は明るいステンレス色、段ごとに下向きの照明（本物のケースは中が明るい）
    const caseIn = once("m:casein", () => M({ color:0xc9ced2, metalness:0.3, roughness:0.35, em:0.42 }));
    function openCase(x, z, len, ry, cat, levels){ const F = { x, z, ry }, dep = 0.75, hh = 2.0;
      inF(F, len, hh - 0.6, 0.1, 0, 0.6 + (hh - 0.6) / 2, -dep / 2 + 0.05, caseIn); inF(F, len, 0.6, 0.1, 0, 0.3, -dep / 2 + 0.05, dark);
      inF(F, 0.02, hh - 0.62, dep - 0.12, -len / 2 + 0.035, 0.6 + (hh - 0.62) / 2, -0.04, caseIn); inF(F, 0.02, hh - 0.62, dep - 0.12, len / 2 - 0.035, 0.6 + (hh - 0.62) / 2, -0.04, caseIn); inF(F, len, 0.6, dep, 0, 0.3, 0, dark); inF(F, len, 0.12, dep * 0.7, 0, hh - 0.06, -0.1, dark);
      const lt = inF(F, len - 0.1, 0.02, 0.05, 0, hh - 0.13, 0.15, glow); lt.material = glow;
      inF(F, 0.05, hh, dep, -len / 2, hh / 2, 0, dark); inF(F, 0.05, hh, dep, len / 2, hh / 2, 0, dark);
      levels.forEach((L, k) => { const y = 0.62 + k * 0.32; inF(F, len - 0.1, 0.015, 0.42 - k * 0.04, 0, y, 0.12 - k * 0.07, metal); inF(F, len - 0.1, 0.03, 0.01, 0, y + 0.02, 0.33 - k * 0.09, railFor(len - 0.1)); if(k > 0){ const ls = inF(F, len - 0.14, 0.008, 0.025, 0, y - 0.012, 0.12 - k * 0.07 + (0.42 - k * 0.04) / 2 - 0.05, glow); ls.material = glow; }
        const sd = 0.42 - k * 0.04, Fs = shift(F, 0.12 - k * 0.07 - sd / 2); row(Fs, y + 0.01, len - 0.16, sd, 0.3, L[0], L[1], L[2], L[3]); });
      inF(F, len, 0.04, 0.03, 0, 0.6, dep / 2, railFor(len)); colF(F, len, dep); actF(F, cat, len); hangSign(F, cat, hh); }
    // ガラス扉の冷蔵庫（奥の壁）。扉 1 枚 0.75m
    function doorCooler(x, z, len, ry, cat, fill){ const F = { x, z, ry }, dep = 0.8, hh = 2.15, n = Math.round(len / 0.75), dw = len / n;
      inF(F, len + 0.1, hh + 0.2, 0.08, 0, (hh + 0.2) / 2, -dep / 2, white); inF(F, len + 0.1, 0.22, dep, 0, hh + 0.11, 0, dark);
      for(let k = 0; k < 5; k++){ const y = 0.12 + k * 0.4; inF(F, len, 0.015, dep - 0.15, 0, y, -0.06, metal); fill(shift(F, -0.06 - (dep - 0.15) / 2), k, y + 0.01, len - 0.06, dep - 0.2, 0.37); }
      for(let i = 0; i <= n; i++){ const lx = -len / 2 + i * dw; inF(F, 0.06, hh, 0.07, lx, hh / 2, dep / 2 - 0.04, dark); if(i < n){ inF(F, 0.025, 0.55, 0.04, lx + dw - 0.08, 1.15, dep / 2, metal); const gl = inF(F, dw - 0.06, hh - 0.08, 0.008, lx + dw / 2, hh / 2, dep / 2 - 0.04, glass); gl.renderOrder = 2; } }
      inF(F, len, 0.06, 0.07, 0, 0.03, dep / 2 - 0.04, dark); inF(F, len, 0.04, 0.04, 0, hh - 0.02, dep / 2 - 0.08, glow);
      colF(F, len + 0.1, dep); actF(F, cat, len); hangSign(F, cat, hh + 0.25); }
    // 平台（野菜・果物）: 木の台と箱、その上に丸い物
    function produceTable(x, z, w, d, items){ const F = { x, z, ry:0 }, slope = 0.22; inF(F, w, 0.62, d, 0, 0.31, 0, M({ color:0x7a5a3a, roughness:0.9 })); inF(F, w + 0.04, 0.04, d + 0.04, 0, 0.64, 0, M({ color:0x3a2a1c }));
      const cw = w / items.length; items.forEach((it, i) => { const cx = -w / 2 + cw * (i + 0.5), P = produce(it.k); if(!P) return;
        // 手前に傾けた浅い箱（段ボールか木）
        const crate = new T.Mesh(new T.BoxGeometry(cw - 0.05, 0.1, d - 0.08), M({ color:it.crate || 0xc8a070, roughness:0.9 })); crate.position.set(x + cx, 0.72, z); crate.rotation.x = slope; g.add(crate);
        const key = "pr:" + it.k; let L = inst.get(key); if(!L){ L = { P, m:[] }; inst.set(key, L); }
        const step = P.r * 2.05, nx = Math.max(1, Math.floor((cw - 0.1) / step)), nz = Math.max(1, Math.floor((d - 0.16) / step));
        for(let a = 0; a < nx; a++) for(let b = 0; b < nz; b++) for(let l = 0; l < (it.layers || 1); l++){ if(l && (a === 0 || b === 0 || a === nx - 1 || b === nz - 1)) continue;
          const lz = -(nz - 1) * step / 2 + b * step;
          _p.set(x + cx - (nx - 1) * step / 2 + a * step + (rnd() - 0.5) * 0.012, 0.77 - lz * Math.tan(slope) + l * P.r * 1.5, z + lz + (rnd() - 0.5) * 0.01); _e.set(slope + (rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3, "YXZ"); _q.setFromEuler(_e); const j = 0.9 + rnd() * 0.2; _s.set(j, j, j); _m.compose(_p, _q, _s); _s.set(1, 1, 1); L.m.push(_m.clone()); }
        const tag = new T.Mesh(new T.PlaneGeometry(0.2, 0.12), new T.MeshBasicMaterial({ map:once("t:pp" + it.n, () => canvasTex(110, 66, (x2, w2, h2) => { x2.fillStyle = "#1a1a1a"; x2.fillRect(0, 0, w2, h2); x2.fillStyle = "#ffffff"; x2.fillRect(3, 3, w2 - 6, 5); fitText(x2, it.n, w2 / 2, 22, w2 - 8, 17, "#fff"); fitText(x2, "¥" + it.p, w2 / 2, 47, w2 - 8, 21, "#ffe000"); fitText(x2, it.u || "", w2 - 14, 60, 30, 8, "#ccc", "600"); })) }));
        tag.position.set(x + cx, 0.7, z + d / 2 + 0.03); tag.rotation.x = -0.25; g.add(tag); });
      col.push({ x0:x - w / 2, x1:x + w / 2, z0:z - d / 2, z1:z + d / 2 }); }

    /* ---- 並べ方（段ごと） ---- */
    const drinkFill = (F, k, y, len, dep, gap) => { if(k === 4) row(F, y, len, dep, gap, [["pet2", 0], ["pet2", 1], ["pet2", 2], ["pet2", 3]], 3, 4); else if(k === 0) row(F, y, len, dep, gap, CANS.map((_, i) => ["can", i]), 4, 6); else row(F, y, len, dep, gap, DRINK.map((_, i) => ["pet", (i + k * 3) % DRINK.length]), 3, 5); };
    const R = (kind2, from, n) => Array.from({ length:n || N[kind2] }, (_, i) => [kind2, (from + i) % N[kind2]]);

    // v290: 棚の入口側の端（エンド）に特売の台と札。本物のスーパーは端に目玉の品を積む
      const endcap = (x, zEnd, cat, list, fac, deep, opt, pop, price) => { const F = { x, z:zEnd + 0.25, ry:0 }, w = 1.0, dep = 0.45, hh = 1.4;
        inF(F, w, 0.1, dep, 0, 0.05, 0, dark); inF(F, w, hh, 0.03, 0, hh / 2, -dep / 2, peg); inF(F, 0.03, hh, dep, -w / 2, hh / 2, 0, metal); inF(F, 0.03, hh, dep, w / 2, hh / 2, 0, metal);
        for(let k = 0; k < 4; k++){ const y = 0.12 + k * 0.32; inF(F, w - 0.06, 0.02, dep - 0.04, 0, y, 0, metal); inF(F, w - 0.06, 0.035, 0.01, 0, y + 0.005, dep / 2 + 0.005, railFor(w - 0.06));
          row(shift(F, -dep / 2 + 0.02), y + 0.012, w - 0.12, dep - 0.06, 0.28, list, fac, deep, opt); }
        const t = once("t:pop" + pop + price, () => canvasTex(320, 112, (q, cw, ch) => { q.fillStyle = "#ffe14d"; q.fillRect(0, 0, cw, ch); q.fillStyle = "#e01e1e"; q.fillRect(0, 0, cw, 34); fitText(q, pop, cw / 2, 18, cw - 16, 26, "#ffffff"); fitText(q, price, cw / 2, 74, cw - 20, 52, "#e01e1e", "900"); }));
        const m = new T.Mesh(new T.PlaneGeometry(0.92, 0.32), new T.MeshBasicMaterial({ map:t })); m.position.set(F.x, hh + 0.2, F.z + 0.02); g.add(m);
        inF(F, 0.02, 0.22, 0.02, -0.44, hh + 0.05, 0, metal); inF(F, 0.02, 0.22, 0.02, 0.44, hh + 0.05, 0, metal);
        colF(F, w, dep); acts.push({ k:"shelf", cat, lab:(CATS[cat] || "") + "（特売）を見る", x:F.x, z:F.z + 0.9, r:0.9 }); };
    if(conv){
      doorCooler(-0.6, -D + 0.45, 7.5, 0, "drink", drinkFill);                                                    // 奥の壁: 飲み物
      openCase(-W2 + 0.42, -8.0, 6.4, Math.PI / 2, "bento", [[R("bento", 0), 2, 2, { stack:2 }], [R("bento", 3), 2, 2, { stack:2 }], [R("oni", 0), 3, 3, { tilt:-0.5 }], [R("sand", 0), 2, 3, { tilt:-0.3 }]]);   // 左の壁: 弁当・おにぎり
      gondola(-2.2, -7.0, 4.2, Math.PI / 2, 1.45, 4, (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("bread", k), 3, 2, { stack:2 }), (F, k, y, l, d, gp) => row(F, y, l, d, gp, k < 2 ? R("cup", k * 2) : R("food", k), 3, 3, { stack:2 }), "bread", "noodle");
      gondola(0.6, -7.0, 4.2, Math.PI / 2, 1.45, 4, (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("bag", k * 2), 2, 2), (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("goods", k * 2), 2, 2), "snack", "goods");
      // 右の奥: アイスのケース（ふた付きの低いケース）
      { const F = { x:W2 - 0.55, z:-9.6, ry:-Math.PI / 2 }; inF(F, 2.4, 0.85, 0.9, 0, 0.425, 0, white); const lid = inF(F, 2.35, 0.02, 0.85, 0, 0.86, 0, glass); lid.renderOrder = 2; for(let i = 0; i < 26; i++) put("tofu", 3, F, -1.1 + (i % 13) * 0.17, 0.62, -0.2 + Math.floor(i / 13) * 0.3, 0, 0); colF(F, 2.4, 0.9);
        const t = new T.Mesh(new T.PlaneGeometry(0.6, 0.16), new T.MeshBasicMaterial({ map:once("t:ice", () => canvasTex(160, 42, (x, w, h2) => { x.fillStyle = "#5aa0e0"; x.fillRect(0, 0, w, h2); fitText(x, "アイス", w / 2, h2 / 2, w - 8, 26, "#fff"); })) })); const [a, b] = fx(F, 0, 0.46); t.position.set(a, 0.6, b); t.rotation.y = F.ry; g.add(t); }
      // レジ: 右の手前。カウンターの前は店の色、上にレジ 2 台・揚げ物ケース・募金箱、後ろの棚
      const cx = W2 - 1.75; box(0.75, 0.95, 4.6, cx, 0.475, -3.4, M({ color:0xe9e5dc, roughness:0.5 }), true); box(0.79, 0.05, 4.64, cx, 0.975, -3.4, M({ color:0x8a8e94, roughness:0.35, metalness:0.2 }));
      // カウンターの前は木目（店の色は上の細い帯だけ）、足もとは濃い灰色、前にポスター 2 枚
      { const wood = once("t:wood", () => { const t = canvasTex(256, 128, (q, w2, h2) => { q.fillStyle = "#b5824f"; q.fillRect(0, 0, w2, h2); for(let i = 0; i < 70; i++){ q.strokeStyle = "rgba(" + (Math.random() < 0.5 ? "90,50,20," : "230,190,140,") + (0.08 + Math.random() * 0.14).toFixed(2) + ")"; q.lineWidth = 0.6 + Math.random() * 1.6; const x0 = Math.random() * w2; q.beginPath(); q.moveTo(x0, 0); q.bezierCurveTo(x0 + (Math.random() - 0.5) * 10, h2 * 0.4, x0 + (Math.random() - 0.5) * 10, h2 * 0.7, x0 + (Math.random() - 0.5) * 8, h2); q.stroke(); } q.fillStyle = "rgba(60,30,10,.35)"; for(let x0 = 0; x0 < w2; x0 += 64) q.fillRect(x0, 0, 2, h2); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4.6, 1); return t; });
        box(0.02, 0.78, 4.6, cx - 0.385, 0.47, -3.4, M({ map:wood, roughness:0.6, em:0.22 })); box(0.022, 0.05, 4.6, cx - 0.386, 0.89, -3.4, brandM); box(0.022, 0.012, 4.6, cx - 0.387, 0.86, -3.4, M({ color:0xd7262e }));
        box(0.03, 0.08, 4.6, cx - 0.37, 0.04, -3.4, M({ color:0x4a4e54, em:0.1 }));
        const poster = (key, w2, h2, draw, z) => { const m = new T.Mesh(new T.PlaneGeometry(w2, h2), M({ map:once("t:pos" + key, () => canvasTex(Math.round(w2 * 400), Math.round(h2 * 400), draw)), roughness:0.3, em:0.32 })); m.position.set(cx - 0.4, 0.52, z); m.rotation.y = -Math.PI / 2; g.add(m); };
        poster("chick", 0.34, 0.46, (q, w2, h2) => { q.fillStyle = "#fff8ec"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#d7262e"; q.fillRect(6, 6, w2 - 12, h2 * 0.22); fitText(q, "からあげ", w2 / 2, h2 * 0.12, w2 - 20, 30, "#ffffff"); for(let k = 0; k < 7; k++){ q.fillStyle = k % 2 ? "#c98a3a" : "#b8742e"; q.beginPath(); q.ellipse(w2 * 0.3 + (k % 3) * 34, h2 * 0.45 + Math.floor(k / 3) * 26, 26, 20, k, 0, 7); q.fill(); } q.fillStyle = "#ffe000"; q.beginPath(); q.arc(w2 * 0.8, h2 * 0.36, 26, 0, 7); q.fill(); fitText(q, "新発売", w2 * 0.8, h2 * 0.36, 46, 14, "#d7262e"); fitText(q, "220円", w2 / 2, h2 * 0.86, w2 - 20, 36, "#d7262e"); }, -2.2);
        poster("oni", 0.3, 0.38, (q, w2, h2) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#2e7d32"; q.fillRect(0, 0, w2, h2 * 0.2); fitText(q, "おにぎり", w2 / 2, h2 * 0.1, w2 - 14, 26, "#fff"); q.fillStyle = "#f8f6f0"; q.strokeStyle = "#333"; for(let k = 0; k < 2; k++){ const x0 = w2 * 0.3 + k * w2 * 0.38; q.beginPath(); q.moveTo(x0 - 30, h2 * 0.7); q.lineTo(x0 + 30, h2 * 0.7); q.lineTo(x0, h2 * 0.32); q.closePath(); q.fill(); q.stroke(); q.fillStyle = "#1c2418"; q.fillRect(x0 - 10, h2 * 0.52, 20, h2 * 0.18); q.fillStyle = "#f8f6f0"; } fitText(q, "2 個で 30 円引き", w2 / 2, h2 * 0.85, w2 - 14, 18, "#d7262e"); }, -3.4);
        // レジ待ちの床の印（足あと）
        for(const [z, lab] of [[-3.4, "こちらでお待ちください"]]){ const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.24), new T.MeshBasicMaterial({ map:once("t:foot", () => canvasTex(160, 76, (q, w2, h2) => { q.fillStyle = "#2e7d32"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#ffffff"; for(const xx of [44, 116]){ q.beginPath(); q.ellipse(xx, 30, 12, 20, 0, 0, 7); q.fill(); } fitText(q, lab, w2 / 2, 64, w2 - 8, 13, "#fff"); })), transparent:true, opacity:0.9 })); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 2; m.position.set(cx - 1.4, 0.006, z); g.add(m); } }
      h.putGLB(g, "till", cx, 1.0, -2.6, -Math.PI / 2); h.putGLB(g, "till", cx, 1.0, -4.0, -Math.PI / 2);
      { const F = { x:cx, z:-1.95, ry:-Math.PI / 2 }; inF(F, 0.66, 0.05, 0.52, 0, 1.025, 0, M({ color:0x2a2d31, em:0.1 })); inF(F, 0.66, 0.04, 0.52, 0, 1.47, 0, M({ color:0x2a2d31, em:0.1 })); inF(F, 0.6, 0.012, 0.46, 0, 1.44, 0, M({ color:0xffe6b0, emissive:0xffc070, emissiveIntensity:1.0 }));
        inF(F, 0.62, 0.01, 0.44, 0, 1.22, -0.02, M({ color:0xb8bcc0, metalness:0.4 })); inF(F, 0.02, 0.42, 0.5, -0.32, 1.25, 0, M({ color:0x2a2d31, em:0.1 })); inF(F, 0.02, 0.42, 0.5, 0.32, 1.25, 0, M({ color:0x2a2d31, em:0.1 }));
        const gl = inF(F, 0.62, 0.4, 0.01, 0, 1.25, 0.25, glass); gl.renderOrder = 2;
        const hs = inF(F, 0.66, 0.09, 0.01, 0, 1.53, 0.26, new T.MeshBasicMaterial({ map:once("t:hot", () => canvasTex(220, 30, (q, w2, h2) => { q.fillStyle = "#d7262e"; q.fillRect(0, 0, w2, h2); fitText(q, "できたて ホットスナック", w2 / 2, h2 / 2 + 1, w2 - 10, 18, "#ffffff"); })) }));
        for(let k = 0; k < 3; k++){ const pc = inF(F, 0.16, 0.05, 0.005, -0.2 + k * 0.2, 1.08, 0.258, new T.MeshBasicMaterial({ map:once("t:hp" + k, () => canvasTex(96, 30, (q, w2, h2) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#d7262e"; q.fillRect(0, 0, 30, h2); fitText(q, ["から揚げ", "コロッケ", "チキン"][k], 30 + 33, h2 / 2, 62, 12, "#222"); fitText(q, "¥" + [238, 112, 220][k], 15, h2 / 2, 28, 10, "#fff"); })) })); }
        const fr = once("p:fried", () => ({ g:BALL(0.03, 1.2, 0.8), m:M({ color:0xb8742e, roughness:0.7 }) })); let L = inst.get("fried"); if(!L){ L = { P:fr, m:[] }; inst.set("fried", L); }
        for(let i = 0; i < 24; i++){ const [x, z2] = fx(F, -0.25 + (i % 6) * 0.1, -0.12 + Math.floor((i % 12) / 6) * 0.14); _p.set(x, (i < 12 ? 1.05 : 1.23) + (i % 2) * 0.008, z2); _e.set(0, rnd() * 6, 0); _q.setFromEuler(_e); _m.compose(_p, _q, _s); L.m.push(_m.clone()); } }
      // レジまわりの小物: 店員の画面・お客の画面・カード読み取り機・レシートの機械（2 台ぶん）、中華まんのケース、レジの札
      for(const z of [-2.6, -4.0]){ const F = { x:cx, z, ry:-Math.PI / 2 }; const scr = inF(F, 0.32, 0.22, 0.03, 0, 1.42, -0.12, M({ color:0x2a2733 })); scr.rotation.x = 0.2;
        const cs = inF(F, 0.2, 0.1, 0.03, 0.12, 1.5, 0.15, M({ color:0x10282a, emissive:0x9ff0e0, emissiveIntensity:0.25, map:once("t:cust", () => canvasTex(96, 48, (q, w2, h2) => { q.fillStyle = "#10282a"; q.fillRect(0, 0, w2, h2); fitText(q, "合計", 20, 15, 30, 12, "#9ff0e0"); fitText(q, "¥498", w2 - 30, 31, 56, 20, "#9ff0e0"); })) })); cs.rotation.y = Math.PI;
        inF(F, 0.09, 0.16, 0.03, -0.2, 1.08, 0.24, M({ color:0x3a3346 })); inF(F, 0.12, 0.025, 0.12, 0.22, 1.0, 0.22, M({ color:0x2f64b5, emissive:0x2f64b5, emissiveIntensity:0.3 })); inF(F, 0.16, 0.12, 0.14, -0.3, 1.06, -0.1, M({ color:0xe8e8e4 })); }
      { const F = { x:cx, z:-3.3, ry:-Math.PI / 2 }; inF(F, 0.38, 0.42, 0.4, 0, 1.21, 0, M({ color:0xf0f0ec, transparent:true, opacity:0.55, roughness:0.1 })); const bun = once("p:bun", () => ({ g:BALL(0.04, 1.05, 0.7), m:M({ color:0xfbf6ea, roughness:0.8 }) })); let L = inst.get("bun"); if(!L){ L = { P:bun, m:[] }; inst.set("bun", L); }
        for(let i = 0; i < 12; i++){ const [x, z2] = fx(F, -0.12 + (i % 3) * 0.12, -0.08 + Math.floor((i % 6) / 3) * 0.16); _p.set(x, 1.02 + (i >= 6 ? 0.18 : 0), z2); _e.set(0, rnd() * 6, 0); _q.setFromEuler(_e); _m.compose(_p, _q, _s); L.m.push(_m.clone()); }
        const t = new T.Mesh(new T.PlaneGeometry(0.34, 0.08), new T.MeshBasicMaterial({ map:once("t:man", () => canvasTex(120, 30, (q, w2, h2) => { q.fillStyle = "#fbf8f0"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#d9463b"; q.fillRect(0, 0, 10, h2); fitText(q, "中華まん", w2 / 2 + 4, h2 / 2 + 1, w2 - 14, 18, "#d9463b"); })) })); const [a, b] = fx(F, 0, 0.21); t.position.set(a, 1.4, b); t.rotation.y = F.ry; g.add(t); }
      { const t = new T.Mesh(new T.PlaneGeometry(0.5, 0.19), new T.MeshBasicMaterial({ map:once("t:regi" + br.a, () => canvasTex(128, 48, (q, w2, h2) => { q.fillStyle = br.a; q.fillRect(0, 0, w2, h2); fitText(q, "レジ", w2 / 2, h2 / 2 + 2, w2 - 10, 30, "#ffffff"); })) })); t.position.set(cx - 0.2, 2.45, -3.3); t.rotation.y = -Math.PI / 2; g.add(t); }
      // コーヒーのカップ置き（入口側の端）
      for(let j = 0; j < 3; j++){ const cup = once("p:ccup", () => ({ g:(() => { const q = new T.CylinderGeometry(0.04, 0.032, 0.09, 12); q.translate(0, 0.045, 0); return q; })(), m:M({ color:0xf4f1e8 }) })); let L = inst.get("ccup"); if(!L){ L = { P:cup, m:[] }; inst.set("ccup", L); } for(let i = 0; i < 9; i++){ _p.set(cx + 0.05 + j * 0.1, 1.0 + i * 0.02, -1.6); _q.identity(); _m.compose(_p, _q, _s); L.m.push(_m.clone()); } }
      // 後ろの棚（たばこの代わりに電池・充電器・日用品の小さい箱）と奥の扉
      box(0.9, 2.1, 0.05, W2 - 0.03, 1.05, -6.6, M({ color:0xb8bcc0 }), false, Math.PI / 2);
      // コーヒーマシン（カウンターの入口側の端）
      { const F = { x:cx - 0.05, z:-1.3, ry:-Math.PI / 2 }; inF(F, 0.42, 0.55, 0.4, 0, 1.27, 0, M({ color:0x2a2a2a, roughness:0.3, metalness:0.3 })); inF(F, 0.3, 0.15, 0.02, 0, 1.4, 0.21, M({ color:0x9fd0ff, emissive:0x3a80c0, emissiveIntensity:0.6 })); }
      staff.push({ x:cx + 0.55, z:-3.0, yaw:-Math.PI / 2, seed:Math.floor(rnd() * 900) + 7, sex:rnd() < 0.5 ? "m" : "f" });
      acts.push({ k:"register", lab:"レジでお会計", x:cx - 1.0, z:-3.4, r:1.5 }, { k:"shelf", cat:"hot", lab:"揚げ物・コーヒー", x:cx - 0.95, z:-1.6, r:0.8 });
      // 手前の左: ATM・コピー機・雑誌（窓ぎわ）
      // ATM: 上に「ATM」の看板、斜めの画面、その下に斜めの操作盤（数字のボタン）、カード・通帳・お札の口、両側ののぞき見よけの板
      { const F = { x:-W2 + 0.42, z:-1.5, ry:Math.PI / 2 }, body = M({ color:0xdfe3e7, roughness:0.4 }), slot = M({ color:0x1d2024, roughness:0.4 });
        inF(F, 0.64, 1.0, 0.6, 0, 0.5, -0.02, body); inF(F, 0.64, 0.62, 0.36, 0, 1.31, -0.14, body);
        const hd = inF(F, 0.66, 0.24, 0.42, 0, 1.74, -0.1, M({ color:0x2f4a8a, roughness:0.4, map:once("t:atmh", () => canvasTex(160, 60, (q, w2, h2) => { q.fillStyle = "#2f4a8a"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#ffffff"; q.fillRect(10, 10, 52, 40); fitText(q, "ATM", 36, 31, 46, 22, "#2f4a8a"); fitText(q, "24時間", 112, 31, 84, 20, "#ffffff"); })) }));
        const scr = inF(F, 0.42, 0.3, 0.02, 0, 1.2, 0.06, M({ color:0xffffff, emissive:0x8ab4e0, emissiveIntensity:0.35, map:once("t:atms", () => canvasTex(160, 112, (q, w2, h2) => { q.fillStyle = "#eaf3fb"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#2f4a8a"; q.fillRect(0, 0, w2, 20); fitText(q, "いらっしゃいませ", w2 / 2, 11, w2 - 8, 13, "#fff"); [["お引き出し", "#e86a00"], ["お預け入れ", "#2e7d32"], ["残高照会", "#1d5fb8"], ["お振込み", "#8a4fbf"]].forEach((b2, i) => { q.fillStyle = b2[1]; q.fillRect(8 + (i % 2) * 76, 28 + Math.floor(i / 2) * 40, 68, 32); fitText(q, b2[0], 42 + (i % 2) * 76, 44 + Math.floor(i / 2) * 40, 62, 13, "#fff"); }); })) }));
        scr.rotation.x = -0.32;
        const kp = inF(F, 0.44, 0.02, 0.22, 0, 0.98, 0.2, M({ color:0x9aa1a8, roughness:0.35, map:once("t:atmk", () => canvasTex(128, 64, (q, w2, h2) => { q.fillStyle = "#9aa1a8"; q.fillRect(0, 0, w2, h2); for(let i = 0; i < 12; i++){ q.fillStyle = i === 9 ? "#d9463b" : i === 11 ? "#3a9a4a" : "#eceae4"; q.fillRect(36 + (i % 3) * 20, 4 + Math.floor(i / 3) * 15, 16, 12); } q.fillStyle = "#1d2024"; q.fillRect(6, 10, 20, 4); q.fillRect(102, 10, 20, 4); })) }));
        kp.rotation.x = 0.35;
        inF(F, 0.16, 0.012, 0.02, -0.14, 1.06, 0.31, slot); inF(F, 0.24, 0.04, 0.03, 0.08, 0.86, 0.31, slot); inF(F, 0.12, 0.012, 0.02, 0.17, 1.06, 0.31, slot);
        for(const u of [-0.34, 0.34]) inF(F, 0.02, 0.6, 0.34, u, 1.12, 0.12, M({ color:0xc8ccd0, roughness:0.3 }));
        colF(F, 0.7, 0.62); acts.push({ k:"atm", lab:"ATM でお金をおろす", x:-W2 + 1.35, z:-1.5, r:0.9 });
        // コピー機: 引き出し 3 段の本体、上に原稿台とふた、前に斜めの操作パネル、横に紙の受け皿、上に「マルチコピー」の札
        const C = { x:-W2 + 0.48, z:-2.55, ry:Math.PI / 2 }, cb = M({ color:0xf0f0ec, roughness:0.45 });
        inF(C, 0.72, 0.86, 0.64, 0, 0.43, 0, cb); for(let k = 0; k < 3; k++){ inF(C, 0.7, 0.005, 0.005, 0, 0.2 + k * 0.22, 0.322, slot); inF(C, 0.18, 0.025, 0.02, 0, 0.3 + k * 0.22, 0.33, M({ color:0x7a7e84 })); }
        inF(C, 0.72, 0.16, 0.6, 0, 0.94, -0.02, M({ color:0xe2e2dc })); inF(C, 0.7, 0.03, 0.56, 0, 1.035, -0.04, M({ color:0x3a3d42, roughness:0.4 }));
        const cp = inF(C, 0.36, 0.03, 0.16, -0.12, 0.98, 0.34, M({ color:0x2a2d33, map:once("t:cpy", () => canvasTex(128, 56, (q, w2, h2) => { q.fillStyle = "#2a2d33"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#cfe8ff"; q.fillRect(6, 6, 70, 44); fitText(q, "コピー", 41, 20, 64, 13, "#1d5fb8"); fitText(q, "¥10", 41, 38, 64, 14, "#1d2024"); q.fillStyle = "#3a9a4a"; q.fillRect(88, 26, 30, 20); })) })); cp.rotation.x = 0.3;
        inF(C, 0.3, 0.012, 0.24, 0.4, 0.62, -0.05, M({ color:0xd8d8d2 })); inF(C, 0.22, 0.002, 0.3, 0.38, 0.632, -0.05, M({ color:0xffffff }));
        const cs = new T.Mesh(new T.PlaneGeometry(0.6, 0.14), new T.MeshBasicMaterial({ map:once("t:cpys" + br.a, () => canvasTex(200, 46, (q, w2, h2) => { q.fillStyle = br.a; q.fillRect(0, 0, w2, h2); fitText(q, "マルチコピー機", w2 / 2, h2 / 2, w2 - 10, 24, "#ffffff"); })) })); { const [a2, b2] = fx(C, 0, -0.2); cs.position.set(a2, 1.75, b2); cs.rotation.y = C.ry; g.add(cs); }
        colF(C, 0.76, 0.68); acts.push({ k:"shelf", cat:"copy", lab:"コピー機（1 枚 10 円）", x:-W2 + 1.35, z:-2.55, r:0.8 }); }
      { const F = { x:-2.6, z:-0.35, ry:Math.PI }; inF(F, 4.0, 0.95, 0.32, 0, 0.475, 0, white); for(let i = 0; i < 21; i++) put("mag", i % N.mag, F, -1.9 + i * 0.19, 0.6, 0.05, 0, -0.35); for(let i = 0; i < 21; i++) put("mag", (i + 3) % N.mag, F, -1.9 + i * 0.19, 0.25, 0.1, 0, -0.35); colF(F, 4.0, 0.32);
        acts.push({ k:"shelf", cat:"mag", lab:"雑誌を立ち読みする", x:-2.6, z:-1.2, r:1.6 }); }
      // 棚の端の「おすすめ」台（入口側を向く）
      for(const x of [-2.2, 0.6]){ const F = { x, z:-4.55, ry:0 }; inF(F, 0.95, 0.1, 0.4, 0, 0.05, 0, dark); inF(F, 0.95, 1.4, 0.03, 0, 0.7, -0.19, peg);
        for(let k = 0; k < 4; k++){ const y = 0.14 + k * 0.32; inF(F, 0.9, 0.02, 0.38, 0, y, 0, metal); inF(F, 0.9, 0.035, 0.01, 0, y + 0.005, 0.195, railFor(0.9)); row(shift(F, -0.19), y + 0.012, 0.84, 0.38, 0.28, x < 0 ? (k < 2 ? R("bag", k * 3, 2) : R("pet", k * 4, 2)) : (k < 2 ? R("cup", k * 2, 2) : R("can", k * 2, 3)), 4, 2); }
        const pop = new T.Mesh(new T.PlaneGeometry(0.7, 0.26), M({ em:0.45, roughness:0.6, map:once("t:pop" + x, () => canvasTex(200, 74, (q, w2, h2) => { q.fillStyle = "#e60012"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#ffe000"; q.fillRect(4, 4, w2 - 8, h2 - 8); fitText(q, x < 0 ? "おすすめ" : "新商品", w2 / 2, h2 / 2, w2 - 14, 40, "#e60012"); })) }));
        pop.position.set(x, 1.68, -4.38); g.add(pop); col.push({ x0:x - 0.5, x1:x + 0.5, z0:-4.8, z1:-4.3 }); }
      // マルチ端末（ATM・コピー機の奥）
      { const F = { x:-W2 + 0.4, z:-3.55, ry:Math.PI / 2 }; inF(F, 0.55, 1.05, 0.5, 0, 0.525, 0, M({ color:0xe6e4e0 })); const sc = inF(F, 0.5, 0.34, 0.04, 0, 1.25, 0.08, M({ color:0xffffff, map:once("t:multi", () => canvasTex(160, 110, (q, w2, h2) => { q.fillStyle = "#f4f8fb"; q.fillRect(0, 0, w2, h2); const L = [["チケット", "#e0408a"], ["公共料金", "#2e7d32"], ["コピー", "#f0a000"], ["スポーツ", "#1d5fb8"]]; L.forEach((b, i) => { q.fillStyle = b[1]; q.fillRect(8 + (i % 2) * 76, 14 + Math.floor(i / 2) * 46, 68, 38); fitText(q, b[0], 42 + (i % 2) * 76, 33 + Math.floor(i / 2) * 46, 62, 15, "#fff"); }); })), emissive:0x223344, emissiveIntensity:0.2 })); sc.rotation.x = -0.6; inF(F, 0.6, 0.08, 0.55, 0, 1.52, 0, brandM); const ms = inF(F, 0.58, 0.07, 0.005, 0, 1.52, 0.28, new T.MeshBasicMaterial({ map:once("t:mms" + br.a, () => canvasTex(200, 26, (q, w2, h2) => { q.fillStyle = br.a; q.fillRect(0, 0, w2, h2); fitText(q, "マルチ端末", w2 / 2, h2 / 2 + 1, w2 - 10, 20, "#ffffff"); })) }));
        inF(F, 0.2, 0.012, 0.02, -0.1, 0.8, 0.255, M({ color:0x1d2024 })); inF(F, 0.3, 0.05, 0.02, 0, 0.55, 0.255, M({ color:0x1d2024 })); colF(F, 0.55, 0.5); }
      // かご置き（入口の右）
      { const bk = M({ color:new T.Color(br.a).getHex(), roughness:0.5 }); for(let i = 0; i < 7; i++) box(0.48, 0.2, 0.33, 1.45, 0.1 + i * 0.07, -0.8, bk, i === 0); }
      // レジの後ろ: 電子レンジ 2 台の台と、上の小さい棚
      { const F = { x:W2 - 0.32, z:-3.5, ry:-Math.PI / 2 }; inF(F, 3.4, 0.9, 0.55, 0, 0.45, 0, M({ color:0xdedad2 })); for(const u of [-0.9, -0.35]){ inF(F, 0.48, 0.3, 0.38, u, 1.05, 0, M({ color:0x2e3034, roughness:0.4 })); inF(F, 0.3, 0.2, 0.01, u - 0.05, 1.05, 0.195, M({ color:0x15181c, roughness:0.1, metalness:0.4 })); }
        for(let k = 0; k < 2; k++){ const y = 1.45 + k * 0.38; inF(F, 3.3, 0.02, 0.28, 0, y, -0.12, metal); row(shift(F, -0.26), y + 0.012, 3.2, 0.26, 0.34, R("goods", k * 3 + 1, 3), 5, 1); } colF(F, 3.4, 0.55); }
      // 天井のエアコンと防犯カメラ
      for(const [x, z] of [[-2.5, -6], [2.0, -10]]){ box(0.84, 0.05, 0.84, x, H - 0.025, z, white); const v = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), dark); v.rotation.x = Math.PI / 2; v.position.set(x, H - 0.052, z); g.add(v); }
      { const cam = new T.Mesh(new T.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M({ color:0x1a1a1a, roughness:0.1, metalness:0.5 })); cam.rotation.x = Math.PI; cam.position.set(W2 - 1.0, H, -1.2); g.add(cam); }
      // トイレの扉（奥の右）
      { const d = new T.Mesh(new T.PlaneGeometry(0.85, 2.0), M({ color:0xc9ccd0 })); d.position.set(W2 - 0.7, 1.0, -D + 0.02); g.add(d); const s = new T.Mesh(new T.PlaneGeometry(0.4, 0.14), new T.MeshBasicMaterial({ map:once("t:wc", () => canvasTex(128, 44, (x, w, h2) => { x.fillStyle = "#1d5fb8"; x.fillRect(0, 0, w, h2); fitText(x, "トイレ", w / 2, h2 / 2, w - 8, 26, "#fff"); })) })); s.position.set(W2 - 0.7, 2.15, -D + 0.03); g.add(s); }
      /* v261: 細部 */
      { const sg = (key, w2, h2, draw, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w2, h2), M({ map:once("t:cv" + key, () => canvasTex(Math.round(w2 * 300), Math.round(h2 * 300), draw)), roughness:0.5, em:0.4 })); m.position.set(x, y, z); m.rotation.y = ry || 0; g.add(m); return m; };
        // 従業員用の扉の札と、上の非常口の緑の表示
        sg("staff", 0.5, 0.12, (q, w2, h2) => { q.fillStyle = "#3a3d42"; q.fillRect(0, 0, w2, h2); fitText(q, "STAFF ONLY 関係者以外立入禁止", w2 / 2, h2 / 2, w2 - 8, Math.round(h2 * 0.45), "#ffffff"); }, W2 - 0.06, 1.6, -6.6, -Math.PI / 2);
        sg("exit", 0.42, 0.15, (q, w2, h2) => { q.fillStyle = "#1f9a4a"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#ffffff"; q.fillRect(6, 6, h2 - 12, h2 - 12); q.fillStyle = "#1f9a4a"; q.beginPath(); q.arc(h2 / 2, h2 * 0.3, 4, 0, 7); q.fill(); q.fillRect(h2 / 2 - 3, h2 * 0.4, 6, h2 * 0.32); fitText(q, "非常口", w2 * 0.62, h2 / 2, w2 * 0.6, Math.round(h2 * 0.5), "#ffffff"); }, W2 - 0.06, 2.45, -6.6, -Math.PI / 2);
        // 壁の時計（右の壁）
        { const ck = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.04, 24), M({ map:once("t:clock", () => canvasTex(128, 128, (q) => { q.fillStyle = "#ffffff"; q.beginPath(); q.arc(64, 64, 62, 0, 7); q.fill(); q.strokeStyle = "#222"; q.lineWidth = 4; q.stroke(); for(let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; q.fillStyle = "#222"; q.fillRect(64 + Math.sin(a) * 50 - 2, 64 - Math.cos(a) * 50 - 2, 4, 4); } q.lineWidth = 5; q.beginPath(); q.moveTo(64, 64); q.lineTo(64, 30); q.stroke(); q.lineWidth = 3; q.beginPath(); q.moveTo(64, 64); q.lineTo(94, 72); q.stroke(); })), roughness:0.4, em:0.4 }));
          ck.rotation.z = Math.PI / 2; ck.position.set(W2 - 0.03, 2.35, -9.0); g.add(ck); }
        // 消火器（従業員用の扉の横）
        { const fe = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.48, 12), M({ color:0xcc2a22, roughness:0.4, em:0.25 })); fe.position.set(W2 - 0.15, 0.24, -7.3); g.add(fe); sg("fire", 0.26, 0.1, (q, w2, h2) => { q.fillStyle = "#cc2a22"; q.fillRect(0, 0, w2, h2); fitText(q, "消火器", w2 / 2, h2 / 2, w2 - 6, Math.round(h2 * 0.6), "#ffffff"); }, W2 - 0.04, 0.75, -7.3, -Math.PI / 2); }
        // 傘立て（入口の右の内側）
        { const um = M({ color:0x9a9ea4, roughness:0.35, metalness:0.4, em:0.2 }); box(0.6, 0.5, 0.25, 2.4, 0.25, -0.35, um, true); [0x1d3a6a, 0x222222, 0x9a1f2a].forEach((c, i) => box(0.025, 0.85, 0.025, 2.2 + i * 0.18, 0.42, -0.35, M({ color:c, roughness:0.6, em:0.2 }))); }
        // 入口のガラスの内側に貼ったポスター（3 枚）
        [["キャンペーン", "#e60012", "対象商品 2 個で 50 円引き"], ["お知らせ", "#1d5fb8", "公共料金のお支払いができます"], ["求人", "#2e7d32", "アルバイト募集 時給 1,150 円〜"]].forEach((P, i) => sg("win" + i, 0.5, 0.7, (q, w2, h2) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, w2, h2); q.fillStyle = P[1]; q.fillRect(0, 0, w2, h2 * 0.28); fitText(q, P[0], w2 / 2, h2 * 0.14, w2 - 12, Math.round(h2 * 0.15), "#ffffff"); fitText(q, P[2], w2 / 2, h2 * 0.6, w2 - 14, Math.round(h2 * 0.08), "#222222", "normal"); }, -4.2 + i * 0.62, 1.75, -0.04, Math.PI));
        // ゴンドラの上の在庫の段ボール
        for(const x of [-2.2, 0.6]) for(let i = 0; i < 3; i++){ const z = -8.4 + i * 1.3 + (rnd() - 0.5) * 0.3, hb = 0.26 + rnd() * 0.12; box(0.42 + rnd() * 0.15, hb, 0.34, x, 1.47 + hb / 2, z, M({ color:0xb58a5a, roughness:0.9, em:0.2 }), false, (rnd() - 0.5) * 0.3); }
      }
    } else if(drug){
      // v292: ドラッグストア。左の壁にお薬、奥の壁に化粧品、右の壁に日用品、真ん中に両面の棚 4 本、右の手前にレジ、左の奥に調剤の受付
      const medF = (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("med", k * 2), 3, 2, { stack:2 }), cosF = (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("cos", k * 3), 3, 2);
      const goodsF = (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("goods", k * 2), 2, 2, { stack:2 }), bagF = (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("bag", k * 2), 3, 2);
      const petF = (F, k, y, l, d, gp) => k < 2 ? row(F, y, l, d, gp, R("pet2", k), 3, 3) : row(F, y, l, d, gp, R("pet", k * 2), 4, 4), cupF = (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("cup", k), 3, 3, { stack:2 });
      gondola(-W2 + 0.5, -9.2, 11.0, Math.PI / 2, 1.8, 5, medF, null, "med", null);
      gondola(W2 - 0.5, -11.2, 11.0, -Math.PI / 2, 1.8, 5, goodsF, null, "goods", null);
      gondola(0.4, -D + 0.5, 8.0, 0, 1.8, 5, cosF, null, "cosme", null);
      [[-3.6, cosF, medF, "cosme", "med"], [-1.2, goodsF, bagF, "goods", "snack"], [1.2, petF, cupF, "drink", "noodle"], [3.6, bagF, goodsF, "snack", "goods"]].forEach(([x, a, b, ca, cb]) => gondola(x, -10.0, 8.0, Math.PI / 2, 1.5, 4, a, b, ca, cb));
      // レジ（右の手前）
      const cx = W2 - 1.6; box(0.75, 0.95, 3.0, cx, 0.475, -2.6, M({ color:0xe9e5dc, roughness:0.5 }), true); box(0.79, 0.05, 3.04, cx, 0.975, -2.6, M({ color:0x8a8e94, roughness:0.35, metalness:0.2 })); box(0.022, 0.06, 3.0, cx - 0.385, 0.89, -2.6, brandM);
      h.putGLB(g, "till", cx, 1.0, -2.0, -Math.PI / 2); h.putGLB(g, "till", cx, 1.0, -3.2, -Math.PI / 2);
      for(let i = 0; i < 2; i++) staff.push({ x:cx + 0.6, z:-2.0 - i * 1.2, yaw:-Math.PI / 2, seed:Math.floor(rnd() * 900) + 51 + i, sex:rnd() < 0.5 ? "m" : "f" });
      acts.push({ k:"register", lab:"レジでお会計", x:cx - 1.0, z:-2.6, r:1.6 });
      box(0.5, 0.22, 0.34, -W2 + 1.0, 0.11, -1.0, M({ color:new T.Color(br.a).getHex(), roughness:0.5 }), true);   // かご
      // 調剤の受付（左の奥）
      box(2.4, 1.0, 0.6, -W2 + 1.6, 0.5, -D + 1.6, M({ color:0xf2f0ea, roughness:0.5, em:0.22 }), true); box(2.44, 0.04, 0.64, -W2 + 1.6, 1.02, -D + 1.6, M({ color:0x6b7c8a, roughness:0.4, em:0.2 }));
      { const sg = (key, w2, h2, draw, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w2, h2), M({ map:once("t:dg" + key + br.a, () => canvasTex(Math.round(w2 * 220), Math.round(h2 * 220), draw)), roughness:0.5, em:0.4 })); m.position.set(x, y, z); if(ry) m.rotation.y = ry; g.add(m); };
        sg("rx", 2.0, 0.4, (q, w2, h2) => { q.fillStyle = "#2e7d32"; q.fillRect(0, 0, w2, h2); fitText(q, "調剤薬局　処方せん受付", w2 / 2, h2 / 2, w2 - 16, Math.round(h2 * 0.5), "#ffffff"); }, -W2 + 1.6, 2.35, -D + 1.3, 0);
        sg("big", 3.0, 0.5, (q, w2, h2) => { q.fillStyle = br.a; q.fillRect(0, 0, w2, h2); fitText(q, "医薬品", w2 / 2, h2 / 2, w2 - 16, Math.round(h2 * 0.62), "#ffffff"); }, -W2 + 0.02, 2.55, -9.2, Math.PI / 2);
        sg("pt", 1.4, 0.9, (q, w2, h2) => { q.fillStyle = "#ffe14d"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#e01e1e"; q.fillRect(0, 0, w2, h2 * 0.3); fitText(q, "ポイント 5 倍デー", w2 / 2, h2 * 0.15, w2 - 16, Math.round(h2 * 0.2), "#ffffff"); fitText(q, "毎月 20 日", w2 / 2, h2 * 0.62, w2 - 20, Math.round(h2 * 0.32), "#e01e1e"); }, -W2 + 0.02, 2.3, -2.6, Math.PI / 2);
        sg("pharm", 0.8, 0.5, (q, w2, h2) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, w2, h2); fitText(q, "薬剤師がいます", w2 / 2, h2 * 0.35, w2 - 10, Math.round(h2 * 0.2), "#2e7d32"); fitText(q, "お薬の相談はお気軽に", w2 / 2, h2 * 0.7, w2 - 10, Math.round(h2 * 0.14), "#333"); }, -W2 + 2.4, 1.5, -D + 1.29, 0); }
      staff.push({ x:-W2 + 1.6, z:-D + 1.05, yaw:0, seed:Math.floor(rnd() * 900) + 71, sex:"f" });
      acts.push({ k:"shelf", cat:"rx", lab:"調剤の受付で聞く", x:-W2 + 1.6, z:-D + 2.4, r:1.0 });
      endcap(-3.6, -6.0, "cosme", R("cos", 0), 3, 2, null, "季節のおすすめ", "保湿ケア");
      endcap(-1.2, -6.0, "snack", R("bag", 1), 3, 2, null, "お買い得", "よりどり");
      endcap(1.2, -6.0, "drink", R("pet", 2), 4, 3, null, "ケース買い", "まとめてお得");
      endcap(3.6, -6.0, "med", R("med", 0), 3, 2, { stack:2 }, "かぜの季節に", "早めの対策");
    } else {
      // スーパー: 入口を入ると野菜・果物。左の手前から奥へ 野菜の冷蔵 → 魚 → 肉（奥の壁）→ 総菜（右の奥）→ 牛乳・豆腐（右の壁）
      produceTable(-3.2, -3.4, 3.4, 1.1, [{ n:"キャベツ", k:"cabbage", p:198 }, { n:"たまねぎ", k:"onion", p:258, layers:2, crate:0xb89060 }, { n:"トマト", k:"tomato", p:298, layers:2 }]);
      produceTable(-3.2, -5.6, 3.4, 1.1, [{ n:"じゃがいも", k:"potato", p:248, layers:2 }, { n:"にんじん", k:"carrot", p:198 }, { n:"りんご", k:"apple", p:158, layers:2 }]);
      // 野菜の台の上に黒板の値札（もらったモデル）
      for(const [x, z] of [[-4.4, -3.4], [-2.0, -5.6], [0.0, -4.5]]) h.putGLB(g, "chalk", x, 0.66, z, 0, 1.4);
      produceTable(0.6, -4.5, 2.2, 1.4, [{ n:"岡山の白桃", k:"peach", p:498, crate:0xf4f0e6 }, { n:"岡山のぶどう", k:"grape", p:780, crate:0xf4f0e6 }, { n:"みかん", k:"mikan", p:398, layers:2 }]);
      for(const [x, z] of [[-3.2, -4.4], [0.6, -5.8]]) acts.push({ k:"shelf", cat:"veg", lab:"野菜・果物を見る", x, z:z + 0.2, r:1.6 });
      openCase(-W2 + 0.42, -9.0, 6.0, Math.PI / 2, "daily", [[R("tofu", 0, 2), 4, 2, { stack:1 }], [R("tofu", 2, 2), 4, 2], [R("milk", 0), 4, 2], [R("egg", 0), 2, 1, { stack:2 }]]);
      openCase(-W2 + 0.42, -17.5, 9.0, Math.PI / 2, "fish", [[R("tray", 4, 4), 3, 2, { stack:2 }], [R("tray", 4, 4), 3, 2], [R("tray", 6, 2), 3, 2], [R("tray", 4, 2), 3, 2]]);
      openCase(-3.0, -D + 0.45, 9.5, 0, "meat", [[R("tray", 0, 4), 3, 2, { stack:2 }], [R("tray", 0, 4), 3, 2], [R("tray", 1, 3), 3, 2], [R("tray", 2, 2), 3, 2]]);
      openCase(6.0, -D + 0.45, 7.0, 0, "deli", [[R("bento", 0), 3, 2, { stack:2 }], [R("bento", 2), 3, 2, { stack:2 }], [R("oni", 0), 4, 3, { tilt:-0.5 }], [R("sand", 0), 3, 3, { tilt:-0.3 }]]);
      openCase(W2 - 0.42, -15.5, 8.0, -Math.PI / 2, "daily", [[R("milk", 0), 4, 3], [R("milk", 0), 4, 3], [R("tofu", 0), 4, 2, { stack:2 }], [R("egg", 0), 2, 1, { stack:2 }]]);
      // 真ん中の通路: 両面の棚 4 本（米・乾物 / パン / カップ麺・菓子 / 飲み物・日用品）
      const G = [["rice", "bread", (F, k, y, l, d, gp) => row(F, y, l, d, gp, k === 0 ? R("rice", 0) : R("food", k), k === 0 ? 4 : 3, k === 0 ? 1 : 3, { stack:2 }), (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("bread", k), 3, 2, { stack:2 })],
                 ["noodle", "snack", (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("cup", k), 3, 3, { stack:2 }), (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("bag", k * 2), 3, 2)],
                 ["drink", "goods", (F, k, y, l, d, gp) => k < 2 ? row(F, y, l, d, gp, R("pet2", k), 3, 3) : row(F, y, l, d, gp, R("pet", k * 2), 4, 4), (F, k, y, l, d, gp) => row(F, y, l, d, gp, R("goods", k * 2), 3, 2)]];
      G.forEach((q, i) => gondola(-2.4 + i * 3.0, -14.5, 7.0, Math.PI / 2, 1.65, 5, q[2], q[3], q[0], q[1]));
      endcap(-2.4, -11.0, "rice", R("food", 1), 3, 2, { stack:2 }, "本日の特売", "198円");
      endcap(0.6, -11.0, "noodle", R("cup", 2), 3, 3, { stack:2 }, "お買い得", "3コ 298円");
      endcap(3.6, -11.0, "drink", R("pet2", 0), 3, 2, null, "まとめ買い", "2本 248円");
      // レジ 3 台（右の手前）とサッカー台、かごの山
      for(let i = 0; i < 3; i++){ const x = W2 - 1.4 - i * 2.4; box(0.65, 0.9, 2.6, x, 0.45, -3.0, M({ color:0xe9e5dc }), true); box(0.02, 0.5, 2.6, x - 0.33, 0.45, -3.0, brandM); h.putGLB(g, "till", x, 0.92, -2.3, -Math.PI / 2);
        const n = new T.Mesh(new T.PlaneGeometry(0.4, 0.3), new T.MeshBasicMaterial({ map:once("t:reg" + i, () => canvasTex(96, 72, (x2, w2, h2) => { x2.fillStyle = "#1a1a1a"; x2.fillRect(0, 0, w2, h2); fitText(x2, String(i + 1), w2 / 2, h2 / 2, w2, 52, "#ffe000"); })) })); n.position.set(x, 2.3, -3.0); g.add(n); }
      for(let i = 0; i < 2; i++) staff.push({ x:W2 - 1.4 - i * 2.4 + 0.6, z:-3.4, yaw:-Math.PI / 2, seed:Math.floor(rnd() * 900) + 11 + i, sex:rnd() < 0.5 ? "m" : "f" });
      acts.push({ k:"register", lab:"レジでお会計", x:W2 - 2.6, z:-1.4, r:2.8 });
      box(2.4, 0.85, 0.6, W2 - 3.6, 0.425, -0.75, M({ color:0xd8d2c6 }), true);
      { const bk = M({ color:new T.Color(br.a).getHex(), roughness:0.5 }); for(let i = 0; i < 6; i++) box(0.5, 0.22, 0.34, -W2 + 1.0, 0.11 + i * 0.12, -1.0, bk, i === 0); }
      // 奥の扉（バックヤード）
      { const d = new T.Mesh(new T.PlaneGeometry(1.6, 2.2), M({ color:0xb0b4b8 })); d.position.set(3.0, 1.1, -D + 0.02); g.add(d); }
      /* v261: スーパーの細部 */
      { const sg = (key, w2, h2, draw, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w2, h2), M({ map:once("t:sp" + key, () => canvasTex(Math.round(w2 * 220), Math.round(h2 * 220), draw)), roughness:0.5, em:0.4 })); m.position.set(x, y, z); m.rotation.y = ry || 0; g.add(m); return m; };
        const wire = M({ color:0x9a9a98, roughness:0.4, metalness:0.4, em:0.18 });
        // 天井からつるした売り場の札（両面）
        const dept = (key, txt, x, z, ry) => { const draw = (q, w2, h2) => { q.fillStyle = "#1f4d2e"; q.fillRect(0, 0, w2, h2); q.fillStyle = "#f2c94c"; q.fillRect(0, h2 - 8, w2, 8); fitText(q, txt, w2 / 2, h2 / 2 - 3, w2 - 16, Math.round(h2 * 0.55), "#ffffff"); };
          sg(key, 1.6, 0.45, draw, x, H - 0.85, z, ry); sg(key + "b", 1.6, 0.45, draw, x - Math.sin(ry || 0) * 0.02, H - 0.85, z - Math.cos(ry || 0) * 0.02, (ry || 0) + Math.PI);
          for(const u of [-0.7, 0.7]) box(0.01, 0.6, 0.01, x + Math.cos(ry || 0) * u, H - 0.32, z - Math.sin(ry || 0) * u, wire); };
        dept("veg", "野菜・果物", -1.4, -4.6, 0); dept("meat", "精肉", -3.0, -23.6, 0); dept("fish", "鮮魚", -W2 + 1.6, -17.5, Math.PI / 2); dept("deli", "お惣菜", 6.0, -23.6, 0); dept("daily", "牛乳・たまご・豆腐", W2 - 1.6, -15.5, -Math.PI / 2);
        // 通路の番号（棚の手前の端の上）
        ["1 お米・乾物 / パン", "2 カップめん / お菓子", "3 飲み物 / 日用品"].forEach((t, i) => { const x = -2.4 + i * 3.0; sg("aisle" + i, 1.1, 0.34, (q, w2, h2) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, w2, h2); q.fillStyle = br.a; q.fillRect(0, 0, h2, h2); fitText(q, t.split(" ")[0], h2 / 2, h2 / 2, h2 - 6, Math.round(h2 * 0.7), "#ffffff"); fitText(q, t.slice(2), (w2 + h2) / 2, h2 / 2, w2 - h2 - 10, Math.round(h2 * 0.36), "#222222"); }, x, 2.55, -10.9, 0); box(0.01, 1.1, 0.01, x, H - 0.55, -10.92, wire); });
        // ゴンドラの上の在庫の段ボール
        for(let i = 0; i < 3; i++) for(let j = 0; j < 4; j++){ const x = -2.4 + i * 3.0, z = -17.2 + j * 1.8 + (rnd() - 0.5) * 0.4, hb = 0.25 + rnd() * 0.15; box(0.5 + rnd() * 0.2, hb, 0.38, x, 1.67 + hb / 2, z, M({ color:0xb58a5a, roughness:0.9, em:0.2 }), false, (rnd() - 0.5) * 0.3); }
        // ショッピングカート 4 台（かご置きの横）
        for(let i = 0; i < 4; i++){ const x = -W2 + 2.1, z = -0.9 - i * 0.28; box(0.5, 0.02, 0.8, x, 0.12, z, wire); box(0.48, 0.28, 0.6, x, 0.78, z - 0.05, M({ color:new T.Color(br.a).getHex(), roughness:0.5, em:0.22 })); box(0.5, 0.03, 0.03, x, 1.0, z + 0.4, M({ color:0x2a2d31, roughness:0.5, em:0.12 })); for(const u of [-0.22, 0.22]) box(0.02, 0.6, 0.02, x + u, 0.5, z + 0.36, wire); }
        col.push({ x0:-W2 + 1.8, x1:-W2 + 2.4, z0:-2.3, z1:-0.4 });
        // サービスカウンターと、チラシの掲示板
        box(2.2, 0.95, 0.6, -6.4, 0.475, -1.4, M({ color:0xe9e5dc, roughness:0.5, em:0.25 }), true); box(2.24, 0.04, 0.64, -6.4, 0.97, -1.4, M({ color:0x6b5440, roughness:0.5, em:0.2 }));
        sg("svc", 1.4, 0.32, (q, w2, h2) => { q.fillStyle = br.a; q.fillRect(0, 0, w2, h2); fitText(q, "サービスカウンター", w2 / 2, h2 / 2, w2 - 12, Math.round(h2 * 0.5), "#ffffff"); }, -6.4, 2.4, -1.75, 0);
        sg("board", 1.6, 1.0, (q, w2, h2) => { q.fillStyle = "#c9a46a"; q.fillRect(0, 0, w2, h2); const P = [["本日の特売", "#e60012"], ["ポイント5倍デー", "#1d5fb8"], ["岡山県産 白桃", "#e7798f"], ["お惣菜 2割引 19時〜", "#2e7d32"]]; P.forEach((p, i) => { const x0 = 14 + (i % 2) * (w2 / 2 - 4), y0 = 14 + Math.floor(i / 2) * (h2 / 2 - 4); q.fillStyle = "#ffffff"; q.fillRect(x0, y0, w2 / 2 - 26, h2 / 2 - 26); q.fillStyle = p[1]; q.fillRect(x0, y0, w2 / 2 - 26, 22); fitText(q, p[0], x0 + (w2 / 2 - 26) / 2, y0 + 50, w2 / 2 - 34, 18, "#222222"); }); }, -9.2, 1.6, -0.1, Math.PI);
        // 奥の扉の札・非常口・時計・消火器・AED
        sg("staff", 0.9, 0.2, (q, w2, h2) => { q.fillStyle = "#3a3d42"; q.fillRect(0, 0, w2, h2); fitText(q, "従業員通路 関係者以外立入禁止", w2 / 2, h2 / 2, w2 - 10, Math.round(h2 * 0.42), "#ffffff"); }, 3.0, 1.6, -D + 0.04, 0);
        sg("exit", 0.6, 0.2, (q, w2, h2) => { q.fillStyle = "#1f9a4a"; q.fillRect(0, 0, w2, h2); fitText(q, "非常口", w2 / 2, h2 / 2, w2 - 10, Math.round(h2 * 0.6), "#ffffff"); }, 3.0, 2.45, -D + 0.04, 0);
        { const ck = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 0.05, 24), M({ map:once("t:clock", () => canvasTex(128, 128, (q) => { q.fillStyle = "#ffffff"; q.beginPath(); q.arc(64, 64, 62, 0, 7); q.fill(); q.strokeStyle = "#222"; q.lineWidth = 4; q.stroke(); for(let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; q.fillStyle = "#222"; q.fillRect(64 + Math.sin(a) * 50 - 2, 64 - Math.cos(a) * 50 - 2, 4, 4); } q.lineWidth = 5; q.beginPath(); q.moveTo(64, 64); q.lineTo(64, 30); q.stroke(); q.lineWidth = 3; q.beginPath(); q.moveTo(64, 64); q.lineTo(94, 72); q.stroke(); })), roughness:0.4, em:0.4 }));
          ck.rotation.x = Math.PI / 2; ck.position.set(0.5, 2.9, -D + 0.04); g.add(ck); }
        { const fe = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.48, 12), M({ color:0xcc2a22, roughness:0.4, em:0.25 })); fe.position.set(4.2, 0.24, -D + 0.25); g.add(fe); box(0.42, 0.5, 0.12, -W2 + 0.08, 1.2, -4.6, M({ color:0xeeeeee, roughness:0.4, em:0.3 })); sg("aed", 0.36, 0.14, (q, w2, h2) => { q.fillStyle = "#e04b2a"; q.fillRect(0, 0, w2, h2); fitText(q, "AED", w2 / 2, h2 / 2, w2 - 6, Math.round(h2 * 0.7), "#ffffff"); }, -W2 + 0.15, 1.55, -4.6, Math.PI / 2); }
      }
    }
    // 品物をまとめて描く
    const _c = new T.Color(); for(const [, L] of inst){ const im = new T.InstancedMesh(L.P.g, L.P.m, L.m.length); for(let i = 0; i < L.m.length; i++){ im.setMatrixAt(i, L.m[i]); _c.setScalar(0.9 + rnd() * 0.1); im.setColorAt(i, _c); } if(im.instanceColor) im.instanceColor.needsUpdate = true; im.instanceMatrix.needsUpdate = true; im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; g.add(im); }
    try { aoPass(g, col, W2, D, H); } catch(e){ console.warn("ao", e); }
    return { kind, name, g, col, acts, staff, b:{ x0:-W2, x1:W2, z0:-D, z1:-0.3 }, start:{ x:0, z:-1.0, yaw:0, pitch:-0.05 }, count:[...inst.values()].reduce((a, L) => a + L.m.length, 0) };
  }
  /* ---------- v291: 町の飲食店の中（牛丼・ラーメン・うどん・カフェ・バーガー・食堂）。看板は本物の店でも、中とメニューはシミュレーター用の一般的な形 ----------
     入口は z=0、奥へ -z。牛丼・ラーメン・うどんは左に厨房とカウンター席、カフェ・バーガー・食堂は奥に注文カウンターと 2〜4 人の席 */
  const EAT_LOOK = {
    gyu:{ a:"#e8a317", b:"#1d3b6e", wall:"#f3efe6", floor:"#8e8b86", wood:0x8a5a33, top:0xd9c7a2 },
    ramen:{ a:"#b3261e", b:"#1a1a1a", wall:"#eadfca", floor:"#6e625a", wood:0x4a3020, top:0x5a3a22 },
    udon:{ a:"#2a4d7a", b:"#f2ede0", wall:"#f1eadb", floor:"#7a7064", wood:0x9a7650, top:0xc8a878 },
    cafe:{ a:"#3f6b45", b:"#6b4a33", wall:"#efe7da", floor:"#8b6a4b", wood:0x6b4a33, top:0x7a5638 },
    burger:{ a:"#d62828", b:"#f6c518", wall:"#f6f3ee", floor:"#b8b2aa", wood:0xb48a5a, top:0xe8e2d6 },
    rest:{ a:"#2e6b4f", b:"#c9a25a", wall:"#f2ece2", floor:"#9a8f80", wood:0x7a5638, top:0xb89060 } };
  function buildEat(et, name, h){
    const LK = EAT_LOOK[et] || EAT_LOOK.rest, g = new T.Group(); g.name = "lifeShop"; const col = [], acts = [], staff = [];
    const W2 = 4.2, D = 9.5, H = 2.75, counterT = et === "gyu" || et === "ramen" || et === "udon", menu = (h && h.menu) || [];
    seedR = (String(name).length * 97 + et.length * 131) % 233280 + 1;
    const box = (w, hh, d, x, y, z, mat, c, ry) => { const m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); if(ry) m.rotation.y = ry; g.add(m); if(c) col.push({ x0:x - w / 2, x1:x + w / 2, z0:z - d / 2, z1:z + d / 2 }); return m; };
    const cyl = (r, r2, hh, x, y, z, mat, seg) => { const m = new T.Mesh(new T.CylinderGeometry(r, r2, hh, seg || 16), mat); m.position.set(x, y, z); g.add(m); return m; };
    const sign = (key, w, hh, draw, x, y, z, ry, em) => { const m = new T.Mesh(new T.PlaneGeometry(w, hh), M({ map:once("t:eat" + et + key + name, () => canvasTex(Math.round(w * 220), Math.round(hh * 220), draw)), roughness:0.6, em:em == null ? 0.45 : em })); m.position.set(x, y, z); if(ry) m.rotation.y = ry; g.add(m); return m; };
    const C = (hex, o) => M(Object.assign({ color:hex }, o || {}));
    const steel = once("m:esteel", () => M({ color:0xc2c7cb, metalness:0.45, roughness:0.32, em:0.14 })), darkM = once("m:edark", () => M({ color:0x2a2d31, roughness:0.5, em:0.12 }));
    const wood = C(LK.wood, { roughness:0.55, em:0.12 }), top = C(LK.top, { roughness:0.35, em:0.14 }), brA = C(new T.Color(LK.a).getHex(), { roughness:0.45, em:0.2 });
    const whiteB = once("m:ebowl", () => M({ color:0xf0eee8, roughness:0.3, em:0.2 })), glowM = once("m:eglow", () => new T.MeshBasicMaterial({ color:0xfff6e4, map:WHITE() }));
    /* 床・壁・天井 */
    const fT = canvasTex(256, 256, (x, w, hh) => { x.fillStyle = LK.floor; x.fillRect(0, 0, w, hh);
      if(et === "cafe" || et === "rest"){ for(let i = 0; i < 8; i++){ x.fillStyle = "rgba(0,0,0," + (0.04 + (i % 3) * 0.03) + ")"; x.fillRect(0, i * 32, w, 31); x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(0, i * 32 + 31, w, 1); x.fillRect(((i * 97) % 200) + 20, i * 32, 1, 32); } }
      else { x.strokeStyle = "rgba(0,0,0,.22)"; for(let a = 0; a <= w; a += 64){ x.beginPath(); x.moveTo(a, 0); x.lineTo(a, hh); x.moveTo(0, a); x.lineTo(w, a); x.stroke(); } for(let i = 0; i < 300; i++){ x.fillStyle = "rgba(255,255,255,.04)"; x.fillRect(Math.random() * w, Math.random() * hh, 2, 2); } } });
    fT.wrapS = fT.wrapT = T.RepeatWrapping; fT.repeat.set(W2, D / 2);
    box(2 * W2, 0.1, D, 0, -0.05, -D / 2, M({ map:fT, roughness:0.3, em:0.16 }));
    const wallM = C(new T.Color(LK.wall).getHex(), { roughness:0.85, em:0.12 });
    box(2 * W2, H, 0.1, 0, H / 2, -D - 0.05, wallM); box(0.1, H, D, -W2 - 0.05, H / 2, -D / 2, wallM); box(0.1, H, D, W2 + 0.05, H / 2, -D / 2, wallM);
    box(2 * W2, 0.9, 0.02, 0, 0.45, -D + 0.01, C(LK.wood, { roughness:0.6, em:0.1 })); box(0.02, 0.9, D, W2 - 0.01, 0.45, -D / 2, C(LK.wood, { roughness:0.6, em:0.1 }));   // 腰壁
    const ceil = new T.Mesh(new T.PlaneGeometry(2 * W2, D), C(et === "ramen" ? 0x3a3330 : 0xefece6, { roughness:0.9, em:0.22 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -D / 2); g.add(ceil);
    // 入口（ガラスの戸と枠）
    streetBack(g, W2, H, h && h.night, name);
    const glass = once("m:eglass", () => new T.MeshStandardMaterial({ map:WHITE(), color:0xdfeff5, transparent:true, opacity:0.16, roughness:0.05, depthWrite:false }));
    for(const [x0, w] of [[-W2, W2 - 0.8], [0.8, W2 - 0.8]]){ const gl = box(w, H - 0.35, 0.03, x0 + w / 2, (H - 0.35) / 2 + 0.05, 0.02, glass); gl.renderOrder = 2; box(w, 0.06, 0.06, x0 + w / 2, H - 0.28, 0.02, darkM); box(w, 0.06, 0.06, x0 + w / 2, 0.05, 0.02, darkM); }
    box(0.06, H, 0.08, -0.8, H / 2, 0.02, darkM); box(0.06, H, 0.08, 0.8, H / 2, 0.02, darkM); box(2 * W2, 0.3, 0.1, 0, H - 0.12, 0.02, brA);
    { const dg = box(1.6, H - 0.35, 0.03, 0, (H - 0.35) / 2 + 0.05, 0.03, glass); dg.renderOrder = 2; box(0.03, H - 0.35, 0.04, 0, (H - 0.35) / 2 + 0.05, 0.03, darkM); }   // v296: 真ん中の引き戸のガラス
    // 天井の明かり
    if(et === "cafe" || et === "rest" || et === "ramen"){ for(let i = 0; i < 6; i++){ const x = (i % 2 ? 1.6 : -1.6) + (counterT ? 0.6 : 0), z = -3.0 - Math.floor(i / 2) * 2.3; box(0.01, 0.45, 0.01, x, H - 0.22, z, darkM); const sh = cyl(0.16, 0.24, 0.18, x, H - 0.52, z, C(et === "ramen" ? 0x9a2a1e : 0x2f3b33, { roughness:0.5, em:0.2 }), 18); const b = cyl(0.13, 0.13, 0.02, x, H - 0.62, z, glowM, 18); } }
    else for(let i = 0; i < 8; i++){ const x = i % 2 ? 1.5 : -1.5, z = -1.6 - Math.floor(i / 2) * 2.2; const p = new T.Mesh(new T.PlaneGeometry(1.2, 0.3), glowM); p.rotation.x = Math.PI / 2; p.position.set(x, H - 0.01, z); g.add(p); }
    // 品書きの札・ポスター
    const menuBoard = (key, w, hh, x, y, z, ry, dark2) => sign(key, w, hh, (q, cw, ch) => { q.fillStyle = dark2 ? "#1e2a22" : "#f7f1e2"; q.fillRect(0, 0, cw, ch); q.fillStyle = LK.a; q.fillRect(0, 0, cw, Math.round(ch * 0.16));
      fitText(q, et === "cafe" || et === "burger" ? "メニュー" : "お品書き", cw / 2, Math.round(ch * 0.08), cw - 10, Math.round(ch * 0.1), "#ffffff"); const n = Math.max(1, menu.length), rh = (ch * 0.8) / n;
      menu.forEach((m, i) => { const y0 = ch * 0.19 + i * rh; q.fillStyle = dark2 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.04)"; if(i % 2) q.fillRect(0, y0, cw, rh);
        q.font = "bold " + Math.round(rh * 0.38) + "px " + JP; q.textAlign = "left"; q.textBaseline = "middle"; q.fillStyle = dark2 ? "#f4f1e6" : "#1a1a1a"; q.fillText(m[1], cw * 0.05, y0 + rh / 2, cw * 0.62);
        q.textAlign = "right"; q.fillStyle = dark2 ? "#ffd75a" : "#c0261c"; q.fillText(m[2] + "円", cw * 0.95, y0 + rh / 2); }); }, x, y, z, ry, 0.5);
    const seat = (x, z, lab) => acts.push({ k:"eatseat", lab:lab || "席に座る", x, z, r:0.55 });
    const bowl = (x, y, z, r, soup) => { cyl(r, r * 0.62, r * 0.75, x, y + r * 0.37, z, whiteB, 20); const s = new T.Mesh(new T.CircleGeometry(r * 0.9, 20), C(soup, { roughness:0.25, em:0.32 })); s.rotation.x = -Math.PI / 2; s.position.set(x, y + r * 0.66, z); g.add(s); };
    const stool = (x, z) => { cyl(0.025, 0.025, 0.6, x, 0.3, z, steel, 8); cyl(0.17, 0.17, 0.06, x, 0.63, z, C(et === "gyu" ? 0x2d3e66 : 0x8a2a20, { roughness:0.5, em:0.18 }), 18); cyl(0.2, 0.2, 0.02, x, 0.01, z, steel, 18); };
    const chair = (x, z, ry) => { box(0.42, 0.04, 0.42, x, 0.45, z, wood); for(const [u, v] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(0.03, 0.45, 0.03, x + u, 0.225, z + v, wood); const bx = x - Math.sin(ry) * 0.2, bz = z - Math.cos(ry) * 0.2; box(0.42, 0.45, 0.04, bx, 0.7, bz, wood, false, ry); };
    if(counterT){
      // 左の厨房（ステンレスの台・コンロと鍋・炊飯器・換気フード）と、その手前の L 字カウンター
      const cx = -1.0, z0 = -2.0, z1 = -8.8, len = z0 - z1, zc = (z0 + z1) / 2;
      box(0.5, 0.72, len, cx, 0.36, zc, wood, true); box(0.62, 0.05, len + 0.1, cx + 0.04, 0.745, zc, top); box(0.16, 0.24, len, cx - 0.3, 0.86, zc, wood); box(0.2, 0.03, len, cx - 0.3, 0.99, zc, top);
      box(0.7, 0.9, 7.6, -W2 + 0.35, 0.45, -5.2, steel, true); box(0.7, 0.9, 1.2, -2.2, 0.45, -9.0, steel, true);
      box(-1.25 + W2, 1.0, 0.06, (-W2 - 1.25) / 2, 0.5, -1.95, wood); col.push({ x0:-W2, x1:-1.25, z0:-2.0, z1:-0.3 });   // 厨房への仕切り（のれん付き）
      sign("nr", 1.2, 0.5, (q, cw, ch) => { q.fillStyle = LK.b === "#f2ede0" ? LK.a : LK.b; q.fillRect(0, 0, cw, ch); q.fillStyle = "rgba(255,255,255,.25)"; for(let i = 1; i < 3; i++) q.fillRect(cw * i / 3 - 1, ch * 0.25, 2, ch); fitText(q, et === "ramen" ? "中華そば" : et === "udon" ? "手打ち" : "厨房", cw / 2, ch * 0.42, cw - 20, Math.round(ch * 0.36), "#ffffff"); }, -2.7, 2.2, -1.9, 0, 0.4);
      box(0.8, 0.5, 6.6, -W2 + 0.4, 2.35, -5.2, steel); box(0.8, 0.04, 6.6, -W2 + 0.4, 2.1, -5.2, darkM);
      for(let i = 0; i < 4; i++){ const z = -3.0 - i * 1.6; cyl(0.2, 0.18, 0.32, -W2 + 0.35, 1.06, z, steel, 18); if(et !== "gyu"){ const st = new T.Mesh(new T.CircleGeometry(0.18, 16), C(et === "ramen" ? 0xc9a35a : 0xd9c69a, { em:0.35 })); st.rotation.x = -Math.PI / 2; st.position.set(-W2 + 0.35, 1.215, z); g.add(st); } }
      if(et === "gyu") for(let i = 0; i < 2; i++){ cyl(0.2, 0.2, 0.3, -W2 + 0.4, 1.05, -8.0 + i * 0.5, whiteB, 20); cyl(0.08, 0.08, 0.04, -W2 + 0.4, 1.22, -8.0 + i * 0.5, darkM, 12); }
      if(et === "ramen") for(let i = 0; i < 6; i++) box(0.08, 0.04, 0.3, -W2 + 0.2, 1.4 + i * 0.12, -6.6, C(0x8a5a33, { em:0.2 }));   // 麺の箱
      for(let i = 0; i < 10; i++) bowl(-W2 + 0.55, 0.9, -6.0 + (i % 5) * 0.22, 0.08, 0xf4f2ec);   // 洗った丼
      // 客席: カウンターの丸いすと、右の壁ぎわのカウンター
      const nS = Math.floor((len - 0.6) / 0.62); for(let i = 0; i < nS; i++){ const z = z0 - 0.5 - i * 0.62; stool(cx + 0.55, z); seat(cx + 0.7, z);
        if(i % 3 === 0){ cyl(0.05, 0.045, 0.22, cx + 0.02, 0.88, z - 0.25, glass, 12); box(0.12, 0.08, 0.08, cx - 0.12, 0.81, z - 0.3, C(0x2a2018, { em:0.2 })); }   // 水差し・調味料
        if(i % 4 === 1) bowl(cx + 0.1, 0.77, z, 0.11, et === "gyu" ? 0x9a5a2a : et === "ramen" ? 0xb8865a : 0xd8c290); }
      const rz0 = -2.6, rz1 = -8.8; box(0.4, 0.06, rz0 - rz1, W2 - 0.2, 0.75, (rz0 + rz1) / 2, top); box(0.04, 0.72, rz0 - rz1, W2 - 0.36, 0.36, (rz0 + rz1) / 2, wood); col.push({ x0:W2 - 0.4, x1:W2, z0:rz1, z1:rz0 });
      for(let i = 0; i < 9; i++){ const z = rz0 - 0.4 - i * 0.65; stool(W2 - 0.75, z); seat(W2 - 0.95, z); }
      menuBoard("mb", 2.6, 0.7, -1.32, 1.75, -5.2, Math.PI / 2, et === "ramen");
      if(et === "gyu" || et === "ramen"){   // 券売機（入口の右）
        box(0.75, 1.75, 0.5, W2 - 0.42, 0.875, -1.05, C(0xe8e6e0, { roughness:0.4, em:0.25 }), true);
        sign("tk", 0.6, 0.9, (q, cw, ch) => { q.fillStyle = "#1a1d22"; q.fillRect(0, 0, cw, ch); const n = Math.max(1, menu.length); menu.forEach((m, i) => { const y0 = 8 + i * (ch - 40) / n, hh2 = (ch - 40) / n - 6; q.fillStyle = i % 2 ? "#f0c24a" : "#ffffff"; q.fillRect(10, y0, cw - 20, hh2); fitText(q, m[1] + " " + m[2], cw / 2, y0 + hh2 / 2, cw - 30, Math.round(hh2 * 0.42), "#1a1a1a"); }); fitText(q, "食券", cw / 2, ch - 16, cw, 20, "#ffffff"); }, W2 - 0.42, 1.2, -0.79, 0, 0.6);
        acts.push({ k:"eatorder", lab:"券売機で食券を買う", x:W2 - 0.9, z:-0.9, r:0.9 }); }
      else acts.push({ k:"eatorder", lab:"カウンターで注文する", x:cx + 0.65, z:z0 - 0.2, r:0.8 });
      for(let i = 0; i < 2; i++) staff.push({ x:-2.1, z:-3.4 - i * 3.0, yaw:Math.PI / 2, seed:Math.floor(rnd() * 900) + 31 + i, sex:rnd() < 0.5 ? "m" : "f" });
    } else {
      // 奥の注文カウンター・その上の品書き・厨房、手前に 2〜4 人の席
      box(4.6, 1.0, 0.6, -0.9, 0.5, -7.6, wood, true); box(4.7, 0.05, 0.7, -0.9, 1.02, -7.6, top); col.push({ x0:-W2, x1:W2, z0:-7.95, z1:-7.3 });
      box(2 * W2, 1.0, 0.6, 0, 0.5, -D + 0.3, steel, true);
      const reg = (x) => { box(0.36, 0.18, 0.3, x, 1.14, -7.55, darkM); box(0.32, 0.22, 0.02, x, 1.34, -7.45, C(0x202830, { em:0.3 }), false); };
      reg(-2.2); if(et === "burger") reg(-0.4);
      menuBoard("mb", 3.6, 0.9, -0.9, 2.15, -D + 0.04, 0, et === "cafe" || et === "burger");
      if(et === "burger"){ box(0.8, 1.1, 0.5, W2 - 0.5, 0.55, -0.9, C(0x3a3d42, { em:0.12 }), true); sign("tr", 0.7, 0.22, (q, cw, ch) => { q.fillStyle = "#d62828"; q.fillRect(0, 0, cw, ch); fitText(q, "トレー返却口", cw / 2, ch / 2, cw - 10, Math.round(ch * 0.55), "#ffffff"); }, W2 - 0.5, 1.25, -0.64, 0, 0.4);
        box(0.6, 1.4, 0.5, -W2 + 0.4, 0.7, -7.0, C(0xd9d9d9, { em:0.16 }), true); sign("dr", 0.5, 0.4, (q, cw, ch) => { q.fillStyle = "#1a3b6e"; q.fillRect(0, 0, cw, ch); fitText(q, "ドリンク", cw / 2, ch * 0.3, cw - 10, Math.round(ch * 0.2), "#ffffff"); for(let i = 0; i < 4; i++){ q.fillStyle = ["#d62828", "#f6c518", "#2e8b57", "#7a3a1a"][i]; q.fillRect(10 + i * (cw - 20) / 4, ch * 0.55, (cw - 20) / 4 - 6, ch * 0.3); } }, -W2 + 0.66, 1.1, -7.0, Math.PI / 2, 0.45); }
      if(et === "cafe"){ box(1.2, 0.9, 0.6, 2.2, 0.45, -7.6, C(0x3a2a20, { em:0.15 }), true); const gl = box(1.2, 0.45, 0.6, 2.2, 1.12, -7.6, glass); gl.renderOrder = 2;   // ケーキのケース
        for(let i = 0; i < 6; i++) box(0.12, 0.08, 0.12, 1.8 + (i % 3) * 0.3, 0.96, -7.5 - Math.floor(i / 3) * 0.2, C([0xf4e1c1, 0xe7798f, 0x6b3d24, 0xf7f0d6, 0xc94a4a, 0xe9c46a][i], { em:0.35 }));
        box(0.5, 0.45, 0.45, -3.4, 1.27, -D + 0.3, darkM); cyl(0.05, 0.05, 0.12, -3.4, 1.15, -D + 0.6, steel, 10); for(let i = 0; i < 5; i++) cyl(0.04, 0.035, 0.08, -2.8 + i * 0.12, 1.06, -D + 0.25, whiteB, 10); }
      if(et === "burger"){ for(let i = 0; i < 3; i++) box(0.5, 0.35, 0.5, 1.8 + i * 0.6, 1.17, -D + 0.3, steel); const tr = C(0xb3261e, { em:0.25 }); for(let i = 0; i < 4; i++) box(0.34, 0.02, 0.26, -1.6 + i * 0.45, 1.06, -7.6, tr); }
      if(et === "rest"){ box(1.7, 0.08, 0.12, 1.6, 1.84, -D + 0.06, wood); box(1.7, 0.08, 0.12, 1.6, 1.16, -D + 0.06, wood); box(0.08, 0.76, 0.12, 0.75, 1.5, -D + 0.06, wood); box(0.08, 0.76, 0.12, 2.45, 1.5, -D + 0.06, wood);   // 料理を出す窓（奥が明るい厨房）
        const kw = new T.Mesh(new T.PlaneGeometry(1.6, 0.6), M({ map:once("t:eatkit", () => canvasTex(256, 96, (q, cw, ch) => { const gr = q.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, "#fff3dc"); gr.addColorStop(1, "#cfc4b0"); q.fillStyle = gr; q.fillRect(0, 0, cw, ch); q.fillStyle = "#9aa2a8"; q.fillRect(0, ch * 0.62, cw, ch * 0.38); q.fillStyle = "#e8e4dc"; for(let i = 0; i < 4; i++) q.fillRect(20 + i * 58, ch * 0.18, 34, ch * 0.3); })), em:0.5 })); kw.position.set(1.6, 1.5, -D + 0.015); g.add(kw);
        box(1.7, 0.04, 0.3, 1.6, 1.13, -D + 0.18, steel); for(let i = 0; i < 2; i++) bowl(1.2 + i * 0.8, 1.15, -D + 0.18, 0.1, 0x7a4a24); }
      acts.push({ k:"eatorder", lab:et === "rest" ? "レジで注文する" : "レジで注文する", x:-1.6, z:-6.8, r:0.9 });
      for(let i = 0; i < (et === "burger" ? 2 : 1); i++) staff.push({ x:-2.2 + i * 1.8, z:-8.15, yaw:0, seed:Math.floor(rnd() * 900) + 41 + i, sex:rnd() < 0.5 ? "m" : "f" });
      // 席
      const four = et === "rest";
      for(let r = 0; r < 3; r++) for(const x of [-2.4, 0.6]){ const z = -2.2 - r * 1.75, tw = four ? 0.75 : 0.62, td = four ? 1.1 : 0.62;
        box(tw, 0.04, td, x, 0.72, z, top); cyl(0.04, 0.04, 0.7, x, 0.35, z, darkM, 10); cyl(0.22, 0.22, 0.02, x, 0.01, z, darkM, 16); col.push({ x0:x - tw / 2, x1:x + tw / 2, z0:z - td / 2, z1:z + td / 2 });
        if(four){ chair(x - 0.62, z - 0.3, Math.PI / 2); chair(x - 0.62, z + 0.3, Math.PI / 2); chair(x + 0.62, z - 0.3, -Math.PI / 2); chair(x + 0.62, z + 0.3, -Math.PI / 2); }
        else { chair(x, z - 0.55, 0); chair(x, z + 0.55, Math.PI); }   // 背もたれはテーブルの反対側
        seat(x + (four ? 0.62 : 0), z + (four ? 0 : 0.75)); if((r + (x > 0 ? 1 : 0)) % 2 === 0){ if(et === "cafe"){ cyl(0.045, 0.04, 0.09, x + 0.1, 0.79, z, whiteB, 14); } else if(et === "burger"){ box(0.34, 0.02, 0.26, x, 0.75, z, C(0xb3261e, { em:0.25 })); } else bowl(x, 0.74, z, 0.1, 0x7a4a24); } }
      // 壁の飾り（料理の写真のポスター・時計）
      for(let i = 0; i < 3; i++) sign("ps" + i, 0.5, 0.65, (q, cw, ch) => { const m = menu[i % Math.max(1, menu.length)] || ["", "おすすめ", 0]; q.fillStyle = "#fbf7ee"; q.fillRect(0, 0, cw, ch); q.fillStyle = ["#c9853a", "#b5452b", "#d8b24a"][i]; q.beginPath(); q.ellipse(cw / 2, ch * 0.42, cw * 0.36, ch * 0.22, 0, 0, 7); q.fill(); q.fillStyle = "#ffffff"; q.beginPath(); q.ellipse(cw / 2, ch * 0.42, cw * 0.4, ch * 0.26, 0, 0, 7); q.lineWidth = 6; q.strokeStyle = "#ffffff"; q.stroke(); fitText(q, m[1], cw / 2, ch * 0.78, cw - 12, Math.round(ch * 0.09), "#1a1a1a"); if(m[2]) fitText(q, m[2] + "円", cw / 2, ch * 0.9, cw - 12, Math.round(ch * 0.08), "#c0261c"); }, -W2 + 0.02, 1.65, -2.6 - i * 1.9, Math.PI / 2, 0.35);
      // 右の壁ぎわのソファ
      box(0.55, 0.42, 6.0, W2 - 0.3, 0.21, -4.0, C(et === "burger" ? 0xc9302c : 0x5a3a2a, { roughness:0.7, em:0.2 })); box(0.15, 0.55, 6.0, W2 - 0.1, 0.7, -4.0, C(et === "burger" ? 0xc9302c : 0x5a3a2a, { roughness:0.7, em:0.2 })); col.push({ x0:W2 - 0.58, x1:W2, z0:-7.0, z1:-1.0 });
      if(et === "cafe") for(const [x, z] of [[-W2 + 0.35, -1.0], [-W2 + 0.35, -6.95]]){ cyl(0.16, 0.12, 0.35, x, 0.175, z, C(0x7a5a40, { em:0.2 }), 14); const b = new T.Mesh(new T.IcosahedronGeometry(0.32, 1), C(0x355f30, { roughness:0.8, em:0.06 })); b.position.set(x, 0.7, z); b.scale.y = 1.4; g.add(b); col.push({ x0:x - 0.25, x1:x + 0.25, z0:z - 0.25, z1:z + 0.25 }); }
    }
    // 店の名前（奥の壁の上）・営業時間の札・のれん風の飾り
    sign("nm", 2.4, 0.42, (q, cw, ch) => { q.fillStyle = LK.a; q.fillRect(0, 0, cw, ch); fitText(q, String(name).slice(0, 16), cw / 2, ch / 2, cw - 20, Math.round(ch * 0.55), "#ffffff"); }, counterT ? 1.6 : -0.9, H - 0.32, -D + 0.03, 0, 0.32);
    sign("hr", 0.5, 0.36, (q, cw, ch) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, cw, ch); fitText(q, "営業中", cw / 2, ch * 0.35, cw - 10, Math.round(ch * 0.26), "#c0261c"); fitText(q, h && h.hours || "", cw / 2, ch * 0.72, cw - 10, Math.round(ch * 0.17), "#333"); }, 1.25, 1.55, -0.02, Math.PI, 0.4);
    acts.push({ k:"out", lab:"店を出る", x:0, z:-0.6, r:1.1 });
    try { aoPass(g, col, W2, D, H); } catch(e){ console.warn("ao", e); }
    return { kind:"eat", et, name, g, col, acts, staff, b:{ x0:-W2, x1:W2, z0:-D, z1:-0.3 }, start:{ x:0, z:-0.9, yaw:0, pitch:-0.05 }, count:0, seatOrder:false };
  }
  /* ---------- v294: 町の診療所（内科・医院・クリニック）の中 ----------
     入口は z=0、奥へ -z。右に受付と会計（アクリル板・マイナ保険証の読み取り機）、左と真ん中に待合のいす、奥の壁に診察室と処置室の扉。
     形・絵はここでコードで作る（追加のデータなし）。看板の名前は本物の診療所でも、中は町の診療所によくある形の目安。 */
  function buildClinic(name, h){
    const g = new T.Group(); g.name = "lifeShop"; const col = [], acts = [], staff = [];
    const W2 = 4.5, D = 10.5, H = 2.7; seedR = (String(name).length * 131 + 17) % 233280 + 1;
    const box = (w, hh, d, x, y, z, mat, c, ry) => { const m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); if(ry) m.rotation.y = ry; g.add(m); if(c) col.push({ x0:x - w / 2, x1:x + w / 2, z0:z - d / 2, z1:z + d / 2 }); return m; };
    const cyl = (r, r2, hh, x, y, z, mat, seg) => { const m = new T.Mesh(new T.CylinderGeometry(r, r2, hh, seg || 16), mat); m.position.set(x, y, z); g.add(m); return m; };
    const sign = (key, w, hh, draw, x, y, z, ry, em) => { const m = new T.Mesh(new T.PlaneGeometry(w, hh), M({ map:once("t:cl" + key + (key === "nm" ? name : key === "nt3" ? String(h && h.hours) : key === "nt0" ? (h ? String(h.flu !== false) : "n") : ""), () => canvasTex(Math.round(w * (/^nt/.test(key) ? 560 : 360)), Math.round(hh * (/^nt/.test(key) ? 560 : 360)), draw)), roughness:0.6, em:em == null ? 0.42 : em })); m.position.set(x, y, z); if(ry) m.rotation.y = ry; g.add(m); return m; };
    const C = (hex, o) => M(Object.assign({ color:hex }, o || {}));
    const darkM = once("m:cldark", () => M({ color:0x34383d, roughness:0.5, em:0.12 })), steel = once("m:clsteel", () => M({ color:0xc8ccd0, metalness:0.4, roughness:0.35, em:0.14 }));
    const woodL = once("m:clwood", () => M({ color:0xc9a77c, roughness:0.55, em:0.13 })), whiteM = once("m:clwhite", () => M({ color:0xf1f1ee, roughness:0.6, em:0.16 }));
    const glowM = once("m:clglow", () => new T.MeshBasicMaterial({ color:0xf4f8ff, map:WHITE() }));
    const glass = once("m:clglass", () => new T.MeshStandardMaterial({ map:WHITE(), color:0xe4f2f7, transparent:true, opacity:0.18, roughness:0.05, depthWrite:false }));
    /* 床（明るい灰色の長尺シート）・壁・天井 */
    const fT = once("t:clfloor", () => canvasTex(256, 256, (x, w, hh) => { x.fillStyle = "#c9c9c2"; x.fillRect(0, 0, w, hh); for(let i = 0; i < 900; i++){ x.fillStyle = "rgba(" + (rnd() < 0.5 ? "255,255,255" : "0,0,0") + "," + (0.03 + rnd() * 0.05) + ")"; x.fillRect(rnd() * w, rnd() * hh, 2, 2); } x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(0, 127, w, 1); }));
    fT.wrapS = fT.wrapT = T.RepeatWrapping; fT.repeat.set(W2, D / 2); seedR = (String(name).length * 131 + 17) % 233280 + 1;
    box(2 * W2, 0.1, D, 0, -0.05, -D / 2, M({ map:fT, roughness:0.35, em:0.16 }));
    const wallM = C(0xecebe4, { roughness:0.85, em:0.13 }), baseM = C(0x9aa3a8, { roughness:0.6, em:0.1 });
    box(2 * W2, H, 0.1, 0, H / 2, -D - 0.05, wallM); box(0.1, H, D, -W2 - 0.05, H / 2, -D / 2, wallM); box(0.1, H, D, W2 + 0.05, H / 2, -D / 2, wallM);
    box(2 * W2, 0.08, 0.02, 0, 0.04, -D + 0.01, baseM); box(0.02, 0.08, D, -W2 + 0.01, 0.04, -D / 2, baseM); box(0.02, 0.08, D, W2 - 0.01, 0.04, -D / 2, baseM);   // 幅木
    box(0.02, 0.06, D, -W2 + 0.012, 0.9, -D / 2, C(0x8fb6a8, { roughness:0.5, em:0.15 }));   // 手すり代わりの帯
    const ceil = new T.Mesh(new T.PlaneGeometry(2 * W2, D), C(0xf2f2ee, { roughness:0.9, em:0.2 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -D / 2); g.add(ceil);
    for(let i = 0; i < 8; i++){ const x = i % 2 ? 1.6 : -1.9, z = -1.6 - Math.floor(i / 2) * 2.4; const p = new T.Mesh(new T.PlaneGeometry(0.6, 0.6), glowM); p.rotation.x = Math.PI / 2; p.position.set(x, H - 0.01, z); g.add(p); box(0.66, 0.012, 0.66, x, H - 0.006, z, steel); }
    /* 入口（自動ドアのガラス・足ふきマット・手の消毒・かさ立て） */
    streetBack(g, W2, H, h && h.night, name);
    for(const [x0, w] of [[-W2, W2 - 0.9], [0.9, W2 - 0.9]]){ const gl = box(w, H - 0.4, 0.03, x0 + w / 2, (H - 0.4) / 2 + 0.05, 0.02, glass); gl.renderOrder = 2; box(w, 0.05, 0.06, x0 + w / 2, H - 0.33, 0.02, darkM); }
    box(0.06, H, 0.08, -0.9, H / 2, 0.02, darkM); box(0.06, H, 0.08, 0.9, H / 2, 0.02, darkM); box(2 * W2, 0.3, 0.1, 0, H - 0.15, 0.02, C(0x3f8f7a, { roughness:0.5, em:0.2 }));
    { const dg = box(1.8, H - 0.4, 0.03, 0, (H - 0.4) / 2 + 0.05, 0.03, glass); dg.renderOrder = 2; box(0.03, H - 0.4, 0.04, 0, (H - 0.4) / 2 + 0.05, 0.03, darkM); }   // v296: 自動ドアのガラス
    box(1.5, 0.012, 0.9, 0, 0.006, -0.7, C(0x4a5560, { roughness:0.95, em:0.1 }));
    cyl(0.03, 0.03, 1.0, -1.25, 0.5, -0.45, steel, 10); box(0.12, 0.2, 0.1, -1.25, 1.05, -0.45, whiteM); box(0.05, 0.08, 0.05, -1.25, 1.2, -0.42, C(0x2f7fc0, { em:0.2 }));
    sign("san", 0.28, 0.2, (q, cw, ch) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, cw, ch); fitText(q, "手指の消毒に", cw / 2, ch * 0.5, cw - 8, Math.round(ch * 0.3), "#2f6fa8"); }, -1.25, 1.42, -0.39);
    box(0.32, 0.45, 0.22, -1.8, 0.225, -0.35, C(0x6b7178, { metalness:0.3, roughness:0.4, em:0.12 }), true);
    /* 右: 受付・会計のカウンター（アクリル板・保険証の読み取り機・パソコン）と、その奥の書類棚 */
    const cx = 2.05, z0 = -1.6, z1 = -4.6, len = z0 - z1, zc = (z0 + z1) / 2;
    box(0.55, 1.02, len, cx, 0.51, zc, C(0xd9cbb2, { roughness:0.6, em:0.14 }), true); box(0.7, 0.04, len + 0.05, cx - 0.05, 1.04, zc, woodL);
    box(0.6, 0.72, len, cx + 0.6, 0.36, zc, whiteM); box(0.7, 0.03, len, cx + 0.6, 0.73, zc, C(0xe8e3da, { em:0.14 }));   // 内側の事務机
    for(const z of [z0 - 0.55, z1 + 0.6]){ const a = box(0.01, 0.55, 1.1, cx - 0.12, 1.33, z, glass); a.renderOrder = 2; box(0.02, 0.02, 1.1, cx - 0.12, 1.6, z, steel); }
    box(0.1, 0.06, 0.12, cx - 0.28, 1.09, z0 - 0.55, darkM); box(0.08, 0.12, 0.02, cx - 0.28, 1.17, z0 - 0.5, C(0x1d2a35, { em:0.5 }));   // マイナ保険証の読み取り機
    box(0.26, 0.02, 0.2, cx - 0.22, 1.07, z1 + 0.6, C(0x5c7fa3, { em:0.18 }));   // お金のトレー
    for(const z of [z0 - 0.9, z1 + 0.9]){ box(0.04, 0.3, 0.5, cx + 0.75, 0.9, z, darkM); box(0.01, 0.26, 0.46, cx + 0.72, 0.9, z, C(0x2c4a66, { em:0.55 })); box(0.12, 0.02, 0.4, cx + 0.5, 0.75, z, darkM); }
    for(let i = 0; i < 5; i++) for(let k = 0; k < 9; k++) box(0.06, 0.28, 0.24, W2 - 0.18, 0.95 + i * 0.32, -1.9 - k * 0.3, C([0x3b6fb6, 0xd04a3a, 0x2f8f57, 0xe0b23c, 0xf0f0ee][(i + k) % 5], { roughness:0.6, em:0.16 }));
    box(0.32, 1.7, 2.8, W2 - 0.16, 1.55, -3.1, C(0xdedbd3, { roughness:0.7, em:0.1 }));
    sign("rc", 0.7, 0.26, (q, cw, ch) => { q.fillStyle = "#3f8f7a"; q.fillRect(0, 0, cw, ch); fitText(q, "受付", cw / 2, ch / 2, cw - 10, Math.round(ch * 0.62), "#ffffff"); }, cx - 0.3, 2.2, z0 - 0.55, -Math.PI / 2);
    sign("pa", 0.7, 0.26, (q, cw, ch) => { q.fillStyle = "#c27a2c"; q.fillRect(0, 0, cw, ch); fitText(q, "会計", cw / 2, ch / 2, cw - 10, Math.round(ch * 0.62), "#ffffff"); }, cx - 0.3, 2.2, z1 + 0.6, -Math.PI / 2);
    sign("my", 0.32, 0.22, (q, cw, ch) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, cw, ch); q.fillStyle = "#e6007e"; q.fillRect(0, 0, cw, ch * 0.3); fitText(q, "マイナ保険証", cw / 2, ch * 0.16, cw - 6, Math.round(ch * 0.2), "#ffffff"); fitText(q, "使えます", cw / 2, ch * 0.62, cw - 8, Math.round(ch * 0.3), "#222"); }, cx - 0.3, 1.3, z0 - 0.08, -Math.PI / 2);
    for(let i = 0; i < 2; i++) staff.push({ x:cx + 0.6, z:z0 - 0.6 - i * 2.0, yaw:-Math.PI / 2, seed:Math.floor(rnd() * 900) + 131 + i, sex:"f" });
    acts.push({ k:"cl_recv", lab:"受付で診察を申し込む", x:cx - 0.75, z:z0 - 0.55, r:0.7 });
    acts.push({ k:"cl_pay", lab:"会計で払う", x:cx - 0.75, z:z1 + 0.6, r:0.7 });
    /* 待合のいす（ビニール張りの長いす。奥の壁のテレビの方を向く） */
    const seatM = once("m:clseat", () => M({ color:0x5f9ea0, roughness:0.55, em:0.17 }));
    for(let r = 0; r < 3; r++) for(const x of [-2.55, -0.25]){ const z = -3.0 - r * 1.45, w = 1.9;
      box(w, 0.08, 0.46, x, 0.42, z, seatM); box(w, 0.42, 0.07, x, 0.66, z + 0.22, seatM); for(const u of [-w / 2 + 0.1, w / 2 - 0.1]){ box(0.04, 0.4, 0.04, x + u, 0.2, z - 0.15, steel); box(0.04, 0.4, 0.04, x + u, 0.2, z + 0.17, steel); }
      col.push({ x0:x - w / 2, x1:x + w / 2, z0:z - 0.25, z1:z + 0.27 }); }
    acts.push({ k:"cl_wait", lab:"待合のいすに座って待つ", x:-1.4, z:-3.75, r:1.2 });
    /* 奥の壁: 診察室 1・2、処置室の扉。呼び出しの表示とテレビ */
    const door = (x, lab, k) => { box(0.95, 2.05, 0.05, x, 1.025, -D + 0.03, C(0xe3d9c6, { roughness:0.5, em:0.14 })); box(1.05, 0.06, 0.06, x, 2.08, -D + 0.04, woodL); box(0.03, 0.22, 0.04, x + 0.36, 1.0, -D + 0.08, steel);
      sign("d" + k, 0.48, 0.15, (q, cw, ch) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, cw, ch); fitText(q, lab, cw / 2, ch / 2, cw - 8, Math.round(ch * 0.6), "#2f5f50"); }, x, 1.75, -D + 0.06); };
    door(-2.9, "診察室 1", 1); door(-1.5, "診察室 2", 2); door(0.9, "処置室", 3);
    acts.push({ k:"cl_exam", lab:"診察室 1 に入る", x:-2.9, z:-D + 0.75, r:0.7 });
    box(1.1, 0.26, 0.06, -2.2, 2.4, -D + 0.04, darkM); sign("call", 1.04, 0.2, (q, cw, ch) => { q.fillStyle = "#101418"; q.fillRect(0, 0, cw, ch); fitText(q, "診察中  12 番  ・  次  13 番", cw / 2, ch / 2, cw - 8, Math.round(ch * 0.5), "#ffb43c"); }, -2.2, 2.4, -D + 0.075, 0, 0.6);
    box(1.0, 0.6, 0.05, 2.6, 2.0, -D + 0.05, darkM); sign("tv", 0.94, 0.54, (q, cw, ch) => { const gr = q.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, "#6fa7d8"); gr.addColorStop(1, "#bfe0c7"); q.fillStyle = gr; q.fillRect(0, 0, cw, ch); q.fillStyle = "rgba(255,255,255,.85)"; q.fillRect(cw * 0.08, ch * 0.62, cw * 0.84, ch * 0.26); fitText(q, "手洗い・うがいで かぜ予防", cw / 2, ch * 0.75, cw * 0.8, Math.round(ch * 0.1), "#225"); }, 2.6, 2.0, -D + 0.085, 0, 0.5);
    /* 左の壁: 掲示物・雑誌の棚・ウォーターサーバー・トイレの扉・空気清浄機 */
    const notes = [["インフルエンザ予防接種", h && h.flu === false ? "次のシーズンは\n10月15日から" : "受付中（目安 3,800 円）", "#2f6fa8"], ["発熱のある方は", "受付でお申し出ください", "#c0392b"], ["お薬手帳を", "お持ちください", "#2f8f57"], ["診療時間", (h && h.hours) || "午前 9:00〜12:30\n午後 15:00〜18:00", "#6a4a9a"]];
    notes.forEach((n, i) => sign("nt" + i, 0.42, 0.58, (q, cw, ch) => { q.fillStyle = "#fffdf6"; q.fillRect(0, 0, cw, ch); q.strokeStyle = "#8f897c"; q.lineWidth = Math.max(3, cw * 0.025); q.strokeRect(1, 1, cw - 2, ch - 2); q.fillStyle = n[2]; q.fillRect(0, 0, cw, ch * 0.2); { let fz = Math.round(ch * 0.09); q.font = "bold " + fz + "px " + JP; const mw = q.measureText(n[0]).width; if(mw > cw - 10) fz = Math.floor(fz * (cw - 10) / mw); fitText(q, n[0], cw / 2, ch * 0.1, cw - 8, fz, "#ffffff"); } q.font = "bold " + Math.round(ch * 0.08) + "px " + JP; q.fillStyle = "#222"; q.textAlign = "center"; q.textBaseline = "middle"; const ls = String(n[1]).split("\n"); let fs0 = Math.round(ch * 0.08); q.font = "bold " + fs0 + "px " + JP; for(const t of ls){ const mw = q.measureText(t).width; if(mw > cw - 14) fs0 = Math.min(fs0, Math.floor(Math.round(ch * 0.08) * (cw - 14) / mw)); } q.font = "bold " + fs0 + "px " + JP; ls.forEach((t, k) => q.fillText(t, cw / 2, ch * (0.36 + k * 0.13))); q.fillStyle = "rgba(0,0,0,.08)"; for(let k = ls.length; k < 4; k++) q.fillRect(cw * 0.12, ch * (0.36 + k * 0.13), cw * 0.76, 4); }, -W2 + 0.02, 1.55, -2.2 - i * 0.62, Math.PI / 2, 0.38));
    box(0.32, 1.1, 0.8, -W2 + 0.18, 0.55, -5.6, woodL, true); for(let i = 0; i < 3; i++) for(let k = 0; k < 3; k++) box(0.02, 0.26, 0.2, -W2 + 0.35, 0.3 + i * 0.34, -5.85 + k * 0.25, C([0xd2553c, 0x3a76b8, 0xe9c14a, 0x6aa84f][(i + k) % 4], { em:0.2 }));
    box(0.3, 1.1, 0.3, -W2 + 0.2, 0.55, -6.6, whiteM, true); cyl(0.12, 0.12, 0.38, -W2 + 0.2, 1.29, -6.6, C(0x9fd0f0, { transparent:true, opacity:0.75, em:0.3 }), 16);
    box(0.06, 2.05, 0.9, -W2 + 0.03, 1.025, -8.2, C(0xe3d9c6, { roughness:0.5, em:0.14 })); sign("wc", 0.3, 0.3, (q, cw, ch) => { q.fillStyle = "#2f5f8f"; q.fillRect(0, 0, cw, ch); fitText(q, "WC", cw / 2, ch / 2, cw - 8, Math.round(ch * 0.5), "#ffffff"); }, -W2 + 0.07, 1.75, -7.6, Math.PI / 2);
    box(0.34, 0.6, 0.26, -W2 + 0.22, 0.3, -9.4, whiteM, true); box(0.3, 0.02, 0.2, -W2 + 0.22, 0.61, -9.4, C(0x9aa3a8, { em:0.15 }));
    cyl(0.16, 0.12, 0.3, 0.9, 0.15, -1.3, C(0x7a5a40, { em:0.2 }), 14); { const b = new T.Mesh(new T.IcosahedronGeometry(0.3, 1), C(0x3d6b38, { roughness:0.8, em:0.07 })); b.position.set(0.9, 0.6, -1.3); b.scale.y = 1.5; g.add(b); col.push({ x0:0.7, x1:1.1, z0:-1.5, z1:-1.1 }); }
    sign("clk", 0.3, 0.3, (q, cw, ch) => { q.fillStyle = "#ffffff"; q.beginPath(); q.arc(cw / 2, ch / 2, cw * 0.46, 0, 7); q.fill(); q.strokeStyle = "#333"; q.lineWidth = 4; q.stroke(); q.beginPath(); q.moveTo(cw / 2, ch / 2); q.lineTo(cw / 2, ch * 0.2); q.moveTo(cw / 2, ch / 2); q.lineTo(cw * 0.72, ch / 2); q.stroke(); }, 0.2, 2.25, -D + 0.04);
    /* 名前（入口の上の内側）と出口 */
    sign("nm", 2.6, 0.36, (q, cw, ch) => { q.fillStyle = "#3f8f7a"; q.fillRect(0, 0, cw, ch); fitText(q, String(name).slice(0, 18), cw / 2, ch / 2, cw - 20, Math.round(ch * 0.55), "#ffffff"); }, -2.2, H - 0.3, -D + 0.03, 0, 0.32);
    acts.push({ k:"out", lab:"外に出る", x:0, z:-0.6, r:1.1 });
    try { aoPass(g, col, W2, D, H); } catch(e){ console.warn("ao", e); }
    return { kind:"clinic", name, g, col, acts, staff, b:{ x0:-W2, x1:W2, z0:-D, z1:-0.3 }, start:{ x:0, z:-1.0, yaw:0, pitch:-0.05 }, count:0 };
  }
  /* ---------- v296: 町の郵便局の中 ----------
     入口は z=0、奥へ -z。奥に郵便・貯金の窓口（番号の表示）、左の壁にゆうちょ ATM、右に記載台と切手・はがきの棚、入口の横に番号札の機械。
     形・絵はここでコードで作る（追加のデータなし）。中の形は町の郵便局によくある形の目安。 */
  function buildPost(name, h){
    const g = new T.Group(); g.name = "lifeShop"; const col = [], acts = [], staff = [];
    const W2 = 4.6, D = 9.0, H = 2.8; seedR = (String(name).length * 173 + 29) % 233280 + 1;
    const box = (w, hh, d, x, y, z, mat, c, ry) => { const m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); if(ry) m.rotation.y = ry; g.add(m); if(c) col.push({ x0:x - w / 2, x1:x + w / 2, z0:z - d / 2, z1:z + d / 2 }); return m; };
    const sign = (key, w, hh, draw, x, y, z, ry, em) => { const m = new T.Mesh(new T.PlaneGeometry(w, hh), M({ map:once("t:po" + key + (key === "nm" ? name : key === "nt1" ? String(h && h.hours) : ""), () => canvasTex(Math.round(w * (/^nt/.test(key) ? 560 : 360)), Math.round(hh * (/^nt/.test(key) ? 560 : 360)), draw)), roughness:0.6, em:em == null ? 0.42 : em })); m.position.set(x, y, z); if(ry) m.rotation.y = ry; g.add(m); return m; };
    const C = (hex, o) => M(Object.assign({ color:hex }, o || {}));
    const red = once("m:pored", () => M({ color:0xd7261e, roughness:0.45, em:0.2 })), darkM = once("m:podark", () => M({ color:0x30343a, roughness:0.5, em:0.12 }));
    const steel = once("m:posteel", () => M({ color:0xc5c9cd, metalness:0.4, roughness:0.35, em:0.14 })), woodL = once("m:powood", () => M({ color:0xcfae80, roughness:0.55, em:0.13 }));
    const glowM = once("m:poglow", () => new T.MeshBasicMaterial({ color:0xf6f8ff, map:WHITE() }));
    const glass = once("m:poglass", () => new T.MeshStandardMaterial({ map:WHITE(), color:0xe4f2f7, transparent:true, opacity:0.18, roughness:0.05, depthWrite:false }));
    const fT = once("t:pofloor", () => canvasTex(256, 256, (x, w, hh) => { x.fillStyle = "#d3d0c6"; x.fillRect(0, 0, w, hh); x.strokeStyle = "rgba(0,0,0,.14)"; for(let a = 0; a <= w; a += 128){ x.beginPath(); x.moveTo(a, 0); x.lineTo(a, hh); x.moveTo(0, a); x.lineTo(w, a); x.stroke(); } for(let i = 0; i < 700; i++){ x.fillStyle = "rgba(" + (rnd() < 0.5 ? "255,255,255" : "0,0,0") + "," + (0.03 + rnd() * 0.04) + ")"; x.fillRect(rnd() * w, rnd() * hh, 2, 2); } }));
    fT.wrapS = fT.wrapT = T.RepeatWrapping; fT.repeat.set(W2, D / 2); seedR = (String(name).length * 173 + 29) % 233280 + 1;
    box(2 * W2, 0.1, D, 0, -0.05, -D / 2, M({ map:fT, roughness:0.35, em:0.16 }));
    const wallM = C(0xefede6, { roughness:0.85, em:0.13 });
    box(2 * W2, H, 0.1, 0, H / 2, -D - 0.05, wallM); box(0.1, H, D, -W2 - 0.05, H / 2, -D / 2, wallM); box(0.1, H, D, W2 + 0.05, H / 2, -D / 2, wallM);
    box(2 * W2, 0.08, 0.02, 0, 0.04, -D + 0.01, C(0x8f979c, { em:0.1 }));
    const ceil = new T.Mesh(new T.PlaneGeometry(2 * W2, D), C(0xf2f2ee, { roughness:0.9, em:0.2 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -D / 2); g.add(ceil);
    for(let i = 0; i < 6; i++){ const x = i % 2 ? 1.9 : -1.9, z = -1.8 - Math.floor(i / 2) * 2.6; const p = new T.Mesh(new T.PlaneGeometry(2.0, 0.24), glowM); p.rotation.x = Math.PI / 2; p.position.set(x, H - 0.01, z); g.add(p); }
    /* 入口（ガラスの自動ドア）と、外の赤いはばの帯 */
    streetBack(g, W2, H, h && h.night, name);
    for(const [x0, w] of [[-W2, W2 - 0.9], [0.9, W2 - 0.9]]){ const gl = box(w, H - 0.4, 0.03, x0 + w / 2, (H - 0.4) / 2 + 0.05, 0.02, glass); gl.renderOrder = 2; box(w, 0.05, 0.06, x0 + w / 2, H - 0.33, 0.02, darkM); }
    box(0.06, H, 0.08, -0.9, H / 2, 0.02, darkM); box(0.06, H, 0.08, 0.9, H / 2, 0.02, darkM); box(2 * W2, 0.3, 0.1, 0, H - 0.15, 0.02, red);
    { const dg = box(1.8, H - 0.4, 0.03, 0, (H - 0.4) / 2 + 0.05, 0.03, glass); dg.renderOrder = 2; box(0.03, H - 0.4, 0.04, 0, (H - 0.4) / 2 + 0.05, 0.03, darkM); }   // v296: 自動ドアのガラス
    box(1.6, 0.012, 0.9, 0, 0.006, -0.7, C(0x4a5560, { roughness:0.95, em:0.1 }));
    /* 奥: 窓口のカウンター（3 つの窓口と番号の表示・アクリル板） */
    const zc = -D + 1.35; box(2 * W2 - 1.2, 1.0, 0.6, -0.6, 0.5, zc, C(0xe6dfd2, { roughness:0.6, em:0.14 }), true); box(2 * W2 - 1.1, 0.04, 0.72, -0.6, 1.02, zc + 0.04, woodL);
    box(2 * W2 - 1.2, 0.72, 0.5, -0.6, 0.36, zc - 1.05, C(0xf1f1ee, { roughness:0.6, em:0.15 }));
    box(1.2, 1.0, 0.08, W2 - 0.6, 0.5, zc, C(0xe6dfd2, { roughness:0.6, em:0.14 }), true);   // 右の端の仕切り（中に入れない）
    const wins = [["郵便", "#d7261e", -3.0], ["郵便", "#d7261e", -1.2], ["貯金・保険", "#2a7a3e", 0.8]];
    wins.forEach(([lab, colr, x], i) => { const a = box(0.01, 0.55, 1.2, 0, 0, 0, glass); a.rotation.y = Math.PI / 2; a.position.set(x, 1.33, zc - 0.12); a.renderOrder = 2;
      sign("w" + i, 1.15, 0.3, (q, cw, ch) => { q.fillStyle = colr; q.fillRect(0, 0, cw, ch); q.fillStyle = "#fff"; q.beginPath(); q.arc(ch * 0.55, ch / 2, ch * 0.36, 0, 7); q.fill(); fitText(q, String(i + 1), ch * 0.55, ch / 2, ch * 0.6, Math.round(ch * 0.5), colr); fitText(q, lab, (ch * 1.05 + cw) / 2, ch / 2, cw - ch * 1.25, Math.round(ch * 0.46), "#ffffff"); }, x, 2.0, -D + 0.06);
      const sd = Math.floor(rnd() * 900) + 211 + i, sx = rnd() < 0.5 ? "m" : "f"; if(!(i === 2 && h && h.bank === false)) staff.push({ x, z:zc - 0.45, yaw:0, seed:sd, sex:sx }); box(0.36, 0.26, 0.04, x + 0.35, 1.2, zc - 0.2, darkM); });   // 貯金の窓口が閉まっている時は人を置かない
    // お呼び出し番号の表示（窓口の手前の天井から下げる）
    box(1.9, 0.36, 0.08, -1.2, 2.45, zc + 1.25, darkM); for(const x of [-2.0, -0.4]) box(0.02, 0.17, 0.02, x, 2.72, zc + 1.25, steel);
    const bc = !!(h && h.bank === false); sign(bc ? (h.bankOff ? "numo" : "numc") : "num", 1.84, 0.3, (q, cw, ch) => { q.fillStyle = "#0e1216"; q.fillRect(0, 0, cw, ch); fitText(q, "お呼び出し番号", cw / 2, ch * 0.27, cw - 8, Math.round(ch * 0.28), "#cfd6dc"); fitText(q, bc ? "1 番 ▶ 27   2 番 ▶ 28   3 番 ▶ " + (h.bankOff ? "本日休業" : "受付終了") : "1 番 ▶ 27   2 番 ▶ 28   3 番 ▶ 105", cw / 2, ch * 0.7, cw - 8, Math.round(ch * 0.36), "#ffb43c"); }, -1.2, 2.45, zc + 1.295, 0, 0.6);
    acts.push({ k:"po_win", lab:h && h.nenga ? "郵便の窓口（年賀はがき・年賀状）" : "郵便の窓口", x:-2.1, z:zc + 1.05, r:1.0 });
    acts.push({ k:"po_bill", lab:h && h.bank === false ? "貯金の窓口（" + (h.bankOff ? "本日休業" : "受付終了") + "）" : "貯金の窓口（払込票を払う）", x:0.8, z:zc + 1.05, r:0.75 });
    /* 入口の右: 番号札の機械。右の壁: 記載台と、切手・はがき・レターパックの棚。年賀はがきの台 */
    box(0.42, 1.25, 0.34, 1.4, 0.625, -1.4, C(0xbfc4c9, { em:0.08 }), true); box(0.43, 0.08, 0.35, 1.4, 0.04, -1.4, C(0x3a3f45, { em:0.05 })); box(0.43, 0.05, 0.35, 1.4, 0.95, -1.4, C(0xc62c22, { em:0.1 })); box(0.3, 0.2, 0.02, 1.4, 1.05, -1.22, C(0x2c4a66, { em:0.5 }));
    box(0.42, 0.22, 0.03, 1.4, 1.36, -1.4, C(0x9aa1a8, { em:0.08 })); sign("tk", 0.4, 0.2, (q, cw, ch) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, cw, ch); fitText(q, "番号札を", cw / 2, ch * 0.32, cw - 8, Math.round(ch * 0.3), "#222"); fitText(q, "お取りください", cw / 2, ch * 0.7, cw - 8, Math.round(ch * 0.3), "#222"); }, 1.4, 1.36, -1.38);
    box(0.7, 0.95, 2.4, W2 - 0.4, 0.475, -3.4, woodL, true); box(0.72, 0.03, 2.42, W2 - 0.4, 0.96, -3.4, C(0xf4efe4, { em:0.16 }));
    for(let k = 0; k < 6; k++) box(0.21, 0.005, 0.3, W2 - 0.4, 0.98, -2.4 - k * 0.38, C([0xffffff, 0xf9e7a9, 0xd8ecf9][k % 3], { em:0.2 }));
    cyl2(g, 0.02, 0.02, 0.12, W2 - 0.55, 1.03, -3.0, darkM);
    sign("kd", 0.7, 0.22, (q, cw, ch) => { q.fillStyle = "#ffffff"; q.fillRect(0, 0, cw, ch); fitText(q, "記載台", cw / 2, ch / 2, cw - 8, Math.round(ch * 0.55), "#333"); }, W2 - 0.03, 1.6, -3.4, -Math.PI / 2);
    box(0.32, 1.7, 1.4, W2 - 0.18, 0.85, -5.6, C(0xf0f0ec, { em:0.14 }), true);
    for(let i = 0; i < 4; i++) for(let k = 0; k < 4; k++) box(0.02, 0.24, 0.26, W2 - 0.35, 0.45 + i * 0.36, -6.1 + k * 0.33, C([0xd7261e, 0x2e6fb8, 0xf3c33a, 0xf7f7f2][(i + k) % 4], { em:0.2 }));
    acts.push({ k:"po_rack", lab:"切手・はがきの棚を見る", x:W2 - 0.9, z:-5.6, r:0.7 });
    sign("st", 0.9, 0.24, (q, cw, ch) => { q.fillStyle = "#d7261e"; q.fillRect(0, 0, cw, ch); fitText(q, "切手・はがき", cw / 2, ch / 2, cw - 10, Math.round(ch * 0.44), "#ffffff"); }, W2 - 0.03, 1.95, -5.6, -Math.PI / 2);
    if(h && h.nenga){ box(1.0, 0.72, 0.6, 1.6, 0.36, -5.0, C(0xcdb48c, { roughness:0.7 }), true); box(0.98, 0.46, 0.015, 1.6, 0.4, -4.692, C(0xc62c22, { roughness:0.55 })); box(1.04, 0.03, 0.64, 1.6, 0.735, -5.0, C(0x2f3f55, { roughness:0.85 }));   // 年賀はがきの見本の台（木の台に赤い前板と紺の布。白いはがきが見えるように）
      for(let k = 0; k < 5; k++){ const zz = -5.0 + (k % 2) * 0.06; box(0.14, 0.012, 0.1, 1.24 + k * 0.18, 0.757, zz, C(0xfbfaf4, { em:0.2 })); box(0.12, 0.003, 0.065, 1.24 + k * 0.18, 0.765, zz - 0.008, C([0xc62c22, 0xd98a1f, 0x2f6fae, 0x3f8f4a, 0xc62c22][k], { em:0.12 })); }   // 見本のはがき（絵柄の部分に色）
      for(const x of [1.15, 2.05]) box(0.03, 0.62, 0.03, x, 1.1, -4.72, steel);
      const ngd = (q, cw, ch) => { q.fillStyle = "#c62c22"; q.fillRect(0, 0, cw, ch); fitText(q, "年賀はがき", cw / 2, ch * 0.34, cw - 12, Math.round(ch * 0.26), "#ffffff"); fitText(q, "窓口で発売中", cw / 2, ch * 0.7, cw - 12, Math.round(ch * 0.2), "#ffe9a8"); };
      sign("ng", 1.0, 0.5, ngd, 1.6, 1.42, -4.69, 0, 0.45); sign("ng", 1.0, 0.5, ngd, 1.6, 1.42, -4.71, Math.PI, 0.45);
      acts.push({ k:"po_stand", lab:"年賀はがきの見本を見る", x:1.6, z:-4.0, r:0.6 }); }
    /* 左の壁: ゆうちょ ATM 2 台と、待合のいす */
    for(let i = 0; i < 2; i++){ const z = -2.2 - i * 1.0; box(0.55, 1.4, 0.7, -W2 + 0.3, 0.7, z, C(0x2a7a3e, { roughness:0.4, em:0.16 }), true); box(0.02, 0.28, 0.38, -W2 + 0.58, 1.12, z, C(0x24425e, { em:0.55 })); box(0.2, 0.04, 0.3, -W2 + 0.62, 0.92, z, darkM); }
    sign("atm", 1.3, 0.28, (q, cw, ch) => { q.fillStyle = "#2a7a3e"; q.fillRect(0, 0, cw, ch); fitText(q, "ゆうちょ ATM", cw / 2, ch / 2, cw - 10, Math.round(ch * 0.55), "#ffffff"); }, -W2 + 0.03, 2.1, -2.7, Math.PI / 2);
    acts.push({ k:"atm", lab:"ATM でお金をおろす（ゆうちょ）", x:-W2 + 1.05, z:-2.7, r:0.8 });
    const seatM = once("m:poseat", () => M({ color:0x5b6e86, roughness:0.55, em:0.16 }));
    for(let r = 0; r < 2; r++){ const z = -4.6 - r * 1.3, x = -1.6, w = 2.2; box(w, 0.08, 0.44, x, 0.42, z, seatM); box(w, 0.42, 0.06, x, 0.66, z + 0.2, seatM); for(const u of [-w / 2 + 0.1, w / 2 - 0.1]) for(const v of [-0.15, 0.17]) box(0.04, 0.4, 0.04, x + u, 0.2, z + v, steel); col.push({ x0:x - w / 2, x1:x + w / 2, z0:z - 0.24, z1:z + 0.24 }); }
    /* 掲示（ふるさと小包・切手の案内・営業時間）・名前・出口 */
    [["ふるさと小包", "岡山の名産を全国へ", "#c62c22"], ["窓口の時間", (h && h.hours) || "平日 9:00〜17:00", "#2a5f9e"], ["ゆうパック", "全国へ荷物をおくる", "#e07b1f"]].forEach((n, i) => sign("nt" + i, 0.48, 0.64, (q, cw, ch) => { q.fillStyle = "#fffdf6"; q.fillRect(0, 0, cw, ch); q.fillStyle = n[2]; q.fillRect(0, 0, cw, ch * 0.22); fitText(q, n[0], cw / 2, ch * 0.11, cw - 8, Math.round(ch * 0.1), "#ffffff"); q.font = "bold " + Math.round(ch * 0.085) + "px " + JP; q.fillStyle = "#222"; q.textAlign = "center"; q.textBaseline = "middle"; const ls = String(n[1]).split("\n"), stp = Math.min(0.14, 0.6 / ls.length); const f00 = Math.round(ch * Math.min(0.085, stp * 0.66)); let fs0 = f00; q.font = "bold " + f00 + "px " + JP; for(const t of ls){ const mw = q.measureText(t).width; if(mw > cw - 14) fs0 = Math.min(fs0, Math.floor(f00 * (cw - 14) / mw)); } q.font = "bold " + fs0 + "px " + JP; ls.forEach((t, k) => q.fillText(t, cw / 2, ch * (0.34 + k * stp))); q.fillStyle = "rgba(0,0,0,.08)"; for(let k = ls.length; k < 4; k++) q.fillRect(cw * 0.12, ch * (0.36 + k * 0.14), cw * 0.76, 4); }, -W2 + 0.02, 1.55, -5.3 - i * 0.62, Math.PI / 2, 0.38));
    sign("nm", 2.6, 0.38, (q, cw, ch) => { q.fillStyle = "#d7261e"; q.fillRect(0, 0, cw, ch); fitText(q, "〒 " + String(name).replace(/^〒\s*/, "").slice(0, 16), cw / 2, ch / 2, cw - 20, Math.round(ch * 0.55), "#ffffff"); }, 2.6, H - 0.26, -D + 0.03, 0, 0.32);
    acts.push({ k:"out", lab:"外に出る", x:0, z:-0.6, r:1.1 });
    try { aoPass(g, col, W2, D, H); } catch(e){ console.warn("ao", e); }
    return { kind:"post", name, g, col, acts, staff, b:{ x0:-W2, x1:W2, z0:-D, z1:-0.3 }, start:{ x:0, z:-1.0, yaw:0, pitch:-0.05 }, count:0 };
  }
  function cyl2(g, r, r2, hh, x, y, z, mat){ const m = new T.Mesh(new T.CylinderGeometry(r, r2, hh, 10), mat); m.position.set(x, y, z); g.add(m); return m; }
  /* ---------- v260: イオンモール岡山の中（1 階の通路・店の正面・吹き抜け・フードコート） ----------
     手本は「見た目の水準」だけ（梅田地下のナビ）。光の帯は入れず、床・天井・什器・案内表示の細かさで見せる（ユーザーの方針）。形・絵はここでコードで作る。
     店の名前は架空。入口は z=0、通路は -z へ。通路の幅 10 m、両側に間口 8 m の店、奥にフードコート。 */
  function buildMall(name, h, floor){
    const g = new T.Group(); g.name = "lifeMall"; const col = [], acts = [], staff = [];
    seedR = 4242; const W2 = 5, L = 88, SD = 7, FC = 26, FW = 16, H = 5.2, EH = 12, EL = H / Math.tan(30 * Math.PI / 180);   // v264: EH エスカレーターの広間の奥行き、EL 30 度で 1 階分の長さ   // 通路の半幅・長さ・店の奥行き・フードコートの奥行き・半幅・天井
    /* 描く数を減らす: 色の近い材質は 1 つにまとめ（MQ）、まとめた材質の箱は最後に 1 回で描く（InstancedMesh） */
    const MCache = new Map(), batch = new Map(), _hsl = {};
    const MQ = (o) => { if(o.map || o.transparent || o.side) return M(o); const q = new T.Color(o.color == null ? 0xffffff : o.color); q.getHSL(_hsl); q.setHSL(Math.round(_hsl.h * 24) / 24, Math.round(_hsl.s * 8) / 8, Math.round(_hsl.l * 14) / 14);
      const key = q.getHex() + "|" + o.roughness + "|" + (o.metalness || 0) + "|" + o.em; let m = MCache.get(key); if(!m){ m = M(Object.assign({}, o, { color:q.getHex() })); m.userData.batch = true; MCache.set(key, m); } return m; };
    const pal = (sat, lig) => new T.Color().setHSL(Math.floor(rnd() * 12) / 12, Math.round(sat * 4) / 4, Math.round(lig * 5) / 5).getHex();   // 品物の色は 12 色 × 明るさ 5 段から選ぶ
    const box = (w, hh, d, x, y, z, mat, c, solo) => { if(c) col.push({ x0:x - w / 2, x1:x + w / 2, z0:z - d / 2, z1:z + d / 2 });
      if(!solo && mat.userData && mat.userData.batch){ let L = batch.get(mat); if(!L) batch.set(mat, L = []); L.push(w, hh, d, x, y, z); return null; }
      const m = new T.Mesh(new T.BoxGeometry(w, hh, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    const flush = () => { const geo = new T.BoxGeometry(1, 1, 1), m4 = new T.Matrix4(), q0 = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
      for(const [mat, L] of batch){ const n = L.length / 6, im = new T.InstancedMesh(geo, mat, n); for(let i = 0; i < n; i++){ const o = i * 6; sc.set(L[o], L[o + 1], L[o + 2]); v.set(L[o + 3], L[o + 4], L[o + 5]); m4.compose(v, q0, sc); im.setMatrixAt(i, m4); } im.computeBoundingSphere && im.computeBoundingSphere(); im.frustumCulled = false; g.add(im); } };
    const plane = (w, hh, x, y, z, ry, mat) => { const m = new T.Mesh(new T.PlaneGeometry(w, hh), mat); m.position.set(x, y, z); m.rotation.y = ry || 0; g.add(m); return m; };
    const sign = (key, w, hh, txt, bg, fg, sub) => new T.MeshBasicMaterial({ map:once("t:ms:" + key, () => canvasTex(Math.round(w * 128), Math.round(hh * 128), (x, cw, ch) => { x.fillStyle = bg; x.fillRect(0, 0, cw, ch);
      fitText(x, txt, cw / 2, ch * (sub ? 0.4 : 0.52), cw * 0.9, Math.round(ch * (sub ? 0.46 : 0.6)), fg); if(sub) fitText(x, sub, cw / 2, ch * 0.8, cw * 0.9, Math.round(ch * 0.2), fg, "normal"); })) });
    /* 材質 */
    // 床: 60 cm 角の石のタイル（2×2 枚で 1 枚の絵）。少しずつ色が違い、目地と石の筋がある
    const floorT = once("t:mallfloor", () => { const t = canvasTex(512, 512, (x, w, hh) => { const q = w / 2;
      for(let a = 0; a < 2; a++) for(let b = 0; b < 2; b++){ const v = 206 + Math.round(rnd() * 14); x.fillStyle = "rgb(" + v + "," + (v - 4) + "," + (v - 12) + ")"; x.fillRect(a * q, b * q, q, q);
        for(let i = 0; i < 18; i++){ x.strokeStyle = "rgba(255,255,255," + (0.04 + rnd() * 0.08) + ")"; x.lineWidth = 0.5 + rnd() * 1.6; x.beginPath(); const c = a * q + rnd() * q, d = b * q + rnd() * q; x.moveTo(c, d); x.bezierCurveTo(c + 30, d + 15, c + 60, d - 20, c + 100, d + 8); x.stroke(); }
        for(let i = 0; i < 160; i++){ x.fillStyle = "rgba(90,80,70," + (0.05 + rnd() * 0.08) + ")"; x.fillRect(a * q + rnd() * q, b * q + rnd() * q, 1.5, 1.5); } }
      x.fillStyle = "rgba(110,100,88,.55)"; for(const c of [0, q]){ x.fillRect(c, 0, 3, hh); x.fillRect(0, c, w, 3); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
    // 天井: 60 cm 角の化粧板の目地と、細かい穴の模様
    const ceilT = once("t:mallceil", () => { const t = canvasTex(256, 256, (x, w, hh) => { x.fillStyle = "#efede8"; x.fillRect(0, 0, w, hh); for(let i = 0; i < 900; i++){ x.fillStyle = "rgba(120,115,105," + (0.08 + rnd() * 0.1) + ")"; x.fillRect(rnd() * w, rnd() * hh, 1.2, 1.2); }
      x.fillStyle = "rgba(150,145,135,.6)"; x.fillRect(0, 0, w, 3); x.fillRect(0, 0, 3, hh); }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
    const fT = floorT.clone(); fT.needsUpdate = true; fT.repeat.set((2 * FW) / 1.2, (L + FC) / 1.2);
    const floorM = MQ({ map:fT, color:0xc9c3b8, roughness:0.38, metalness:0, envMapIntensity:0.25, em:0.12 });   // 白く飛ばないよう、少し暗く・つやを控えめに
    const cT = ceilT.clone(); cT.needsUpdate = true; cT.repeat.set((2 * W2 + 2 * SD) / 0.6, L / 0.6); const cT2 = ceilT.clone(); cT2.needsUpdate = true; cT2.repeat.set((2 * FW) / 0.6, FC / 0.6);
    const ceilM = MQ({ map:cT, roughness:0.9, em:0.34 }), ceilM2 = MQ({ map:cT2, roughness:0.9, em:0.34 }), wallM = MQ({ color:0xe6e1d8, roughness:0.8, em:0.24 }), pillarM = MQ({ color:0xf3f1ec, roughness:0.35, em:0.3 });
    const lightM = once("m:malllight", () => new T.MeshBasicMaterial({ color:0xf8f6ef, map:WHITE() }));
    const tactM = MQ({ color:0xe0b23a, roughness:0.6, em:0.25 }), darkM = MQ({ color:0x2b2e33, roughness:0.5, em:0.12 }), woodM = MQ({ color:0xb98a5a, roughness:0.6, em:0.22 });
    const glassM = once("m:mallglass", () => new T.MeshStandardMaterial({ map:WHITE(), emissiveMap:WHITE(), color:0xe8f3f7, transparent:true, opacity:0.12, roughness:0.05, metalness:0.1, envMapIntensity:0.6, depthWrite:false }));
    const ims = (geo, mat, pts, y, rx) => { if(!pts.length) return; const im = new T.InstancedMesh(geo, mat, pts.length); const m4 = new T.Matrix4(), q4 = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, 0, 0)), one = new T.Vector3(1, 1, 1); pts.forEach((p, i) => { m4.compose(new T.Vector3(p[0], p[2] !== undefined ? p[2] : y, p[1]), q4, one); im.setMatrixAt(i, m4); }); g.add(im); return im; };
    const metalM = MQ({ color:0xc9c9c6, roughness:0.35, metalness:0.4, em:0.18 });
    if(floor === 4) return mall4F();   // v264: 4 階（フードコート）だけを作る
    /* v265: h.shell … Blender で光と影を焼き込んだ「建物の殻」（床・天井・壁・柱・吹き抜け・エスカレーターの広間。tools/blender/mall1f.py）。
       ある時は、ここで作る同じ部分を省く（店の中の棚・看板・ガラス・人・細かい物はこれまで通り） */
    const SH = h && h.shell; if(SH) g.add(SH);

    /* 床・天井・入口 */
    fT.repeat.set((2 * FW) / 1.2, (L + EH) / 1.2);
    if(!SH){ const fl = new T.Mesh(new T.PlaneGeometry(2 * FW, L + EH), floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, -(L + EH) / 2); g.add(fl);
      const ce = new T.Mesh(new T.PlaneGeometry(2 * W2 + 2 * SD, L), ceilM); ce.rotation.x = Math.PI / 2; ce.position.set(0, H, -L / 2); g.add(ce); }
    // 入口: ガラスの風除室と外の光
    if(!SH){ const outside = new T.MeshBasicMaterial({ color:0xf3ead8, map:WHITE() }); plane(2 * W2, H, 0, H / 2, 0.05, Math.PI, outside);
      for(const sd of [-1, 1]) box(FW - W2, H, 0.2, sd * (W2 + (FW - W2) / 2), H / 2, 0.1, wallM); }   // 入口の両横の壁（外の町が見えないように）
    for(let x = -W2; x <= W2 + 0.01; x += 2.5) box(0.1, H, 0.12, x, H / 2, 0, darkM);
    box(2 * W2, 0.3, 0.3, 0, 2.6, 0, darkM); box(4, 0.02, 2.4, 0, 0.011, -1.4, MQ({ color:0x3a3f44, roughness:0.95, em:0.1 }));
    plane(3.6, 0.5, 0, 3.2, -0.2, 0, sign("ent", 3.6, 0.5, "イオンモール岡山（試し）", "#7b2a8a", "#ffffff", "ようこそ"));
    acts.push({ k:"out", lab:"モールを出る", x:0, z:-0.8, r:1.6 });
    // 点字ブロック（通路の真ん中）
    box(0.3, 0.012, L - 2, 0, 0.006, -L / 2 - 1, tactM);
    /* 天井の細かいもの: 埋め込みの小さな丸い照明（枠つき）・火災報知器・スプリンクラー・空調の吹き出し口。光の帯は入れない */
    const dls = [], rims = [], dets = [], spr = [], vents = [];
    for(let z = -3; z > -L + 1; z -= 3) for(const x of [-2.4, 2.4]){ if(Math.abs(z + 44) < 7.5) continue; dls.push([x, z]); rims.push([x, z]); }
    for(let z = -7; z > -L + 1; z -= 12){ if(Math.abs(z + 44) < 8) continue; dets.push([0.8, z]); vents.push([-0.9, z - 3]); vents.push([0.9, z + 3]); }
    for(let z = -4.5; z > -L + 1; z -= 3.6) for(const x of [-3.9, 0, 3.9]){ if(Math.abs(z + 44) < 7.5) continue; spr.push([x, z]); }
    ims(new T.CircleGeometry(0.09, 16), lightM, dls, H - 0.012, Math.PI / 2);
    ims(new T.RingGeometry(0.09, 0.13, 16), metalM, rims, H - 0.01, Math.PI / 2);
    ims(new T.CylinderGeometry(0.06, 0.07, 0.04, 12), MQ({ color:0xf6f6f2, roughness:0.5, em:0.3 }), dets, H - 0.02);
    ims(new T.CylinderGeometry(0.015, 0.025, 0.05, 8), metalM, spr, H - 0.025);
    const ventT = once("t:mallvent", () => canvasTex(64, 64, (x, w, hh) => { x.fillStyle = "#e9e7e2"; x.fillRect(0, 0, w, hh); x.strokeStyle = "#8d8a84"; x.lineWidth = 2; for(let i = 1; i < 6; i++){ x.strokeRect(i * 5, i * 5, w - i * 10, hh - i * 10); } }));
    ims(new T.PlaneGeometry(0.6, 0.6), MQ({ map:ventT, roughness:0.8, em:0.3 }), vents, H - 0.008, Math.PI / 2);
    /* 天井からつるした案内表示（紺の板に白い字。両面） */
    const hang = (z, a, b) => { const sm = sign("hang" + z, 3.2, 0.42, a, "#1f2f4a", "#ffffff"), sm2 = sign("hangb" + z, 3.2, 0.42, b, "#1f2f4a", "#ffffff");
      box(3.3, 0.46, 0.06, 0, H - 0.9, z, darkM); plane(3.2, 0.42, 0, H - 0.9, z + 0.032, 0, sm); plane(3.2, 0.42, 0, H - 0.9, z - 0.032, Math.PI, sm2);
      for(const x of [-1.4, 1.4]) box(0.012, 0.66, 0.012, x, H - 0.34, z, metalM); };
    hang(-16, "出口・東口バス乗り場", "4F フードコート ↑  お手洗い ↑"); hang(-34, "吹き抜け広場 ↑  4F フードコート ↑", "出口 ↑"); hang(-62, "エスカレーター・食品売り場 ↑", "吹き抜け広場 ↑  出口 ↑"); hang(-82, "エスカレーター ↑  4F 晴れの国ダイニング", "出口 ↑");
    /* 壁ぞいの細かいもの: ベンチ・ごみ箱（分別）・消火器・AED・自動販売機・植木鉢 */
    const benchM = MQ({ color:0x9b7651, roughness:0.6, em:0.22 });
    const bench = (x, z) => { box(0.5, 0.06, 1.8, x, 0.44, z, benchM); for(const dz of [-0.75, 0.75]) box(0.44, 0.42, 0.06, x, 0.21, z + dz, darkM); col.push({ x0:x - 0.3, x1:x + 0.3, z0:z - 0.95, z1:z + 0.95 }); };
    const bin = (x, z) => { const cs = [0x2f6fb5, 0x2f8a4a, 0xd2453a]; cs.forEach((c, i) => { box(0.36, 0.86, 0.34, x, 0.43, z + (i - 1) * 0.38, MQ({ color:c, roughness:0.5, em:0.2 })); box(0.37, 0.03, 0.35, x, 0.875, z + (i - 1) * 0.38, metalM); });
      plane(1.1, 0.16, x + Math.sign(-x) * 0.19, 0.74, z, Math.sign(-x) * Math.PI / 2, sign("binl", 1.1, 0.16, "ペットボトル  かん・びん  もえるごみ", "#f2f2f2", "#222222")); col.push({ x0:x - 0.2, x1:x + 0.2, z0:z - 0.6, z1:z + 0.6 }); };
    const pot = (x, z) => { const p = new T.Mesh(new T.CylinderGeometry(0.28, 0.22, 0.5, 14), MQ({ color:0x4a4846, roughness:0.6, em:0.15 })); p.position.set(x, 0.25, z); g.add(p);
      for(let i = 0; i < 5; i++){ const lf = new T.Mesh(new T.SphereGeometry(0.22 + rnd() * 0.1, 8, 6), MQ({ color:new T.Color().setHSL(0.28 + rnd() * 0.05, 0.32, 0.17 + rnd() * 0.07).getHex(), roughness:0.95, em:0.1 })); lf.position.set(x + (rnd() - 0.5) * 0.3, 0.65 + i * 0.18, z + (rnd() - 0.5) * 0.3); g.add(lf); } col.push({ x0:x - 0.3, x1:x + 0.3, z0:z - 0.3, z1:z + 0.3 }); };
    const fire = (x, z) => { const sd = Math.sign(x); box(0.08, 0.5, 0.36, x + sd * 0.0, 0.7, z, MQ({ color:0xcc2a22, roughness:0.4, em:0.25 })); plane(0.34, 0.12, x - sd * 0.042, 1.06, z, -sd * Math.PI / 2, sign("fire", 0.34, 0.12, "消火器", "#cc2a22", "#ffffff")); };
    const aed = (x, z) => { const sd = Math.sign(x); box(0.1, 0.5, 0.42, x, 1.2, z, MQ({ color:0xeeeeee, roughness:0.4, em:0.3 })); plane(0.4, 0.16, x - sd * 0.052, 1.55, z, -sd * Math.PI / 2, sign("aed", 0.4, 0.16, "AED", "#e04b2a", "#ffffff")); };
    for(let z = -20; z > -L + 6; z -= 16){ if(Math.abs(z + 44) < 9) continue; for(const sd of [-1, 1]){ bench(sd * (W2 - 0.75), z); pot(sd * (W2 - 0.6), z - 1.6); } }
    bin(-(W2 - 0.4), -10); bin(W2 - 0.4, -56); bin(-(W2 - 0.4), -76);
    /* もらったモデル: 入口の両側の植え込み、フードコート手前の水飲み器、そうじの機械と「床がぬれています」の立て札 */
    if(h && h.putGLB){ for(const x of [-W2 + 1.0, W2 - 1.0]) h.putGLB(g, "planter", x, 0, -1.6, 0, 1.2);
      h.putGLB(g, "fountain", W2 - 0.5, 0, -L + 2.2, -Math.PI / 2); col.push({ x0:W2 - 0.9, x1:W2, z0:-L + 1.7, z1:-L + 2.7 });
      h.putGLB(g, "scrubber", -W2 + 0.8, 0, -66, Math.PI * 0.6); col.push({ x0:-W2, x1:-W2 + 1.4, z0:-66.8, z1:-65.2 });
      h.putGLB(g, "wetsign", -W2 + 1.8, 0, -64.6, 0.4); }
    for(const x of [-W2 + 1.0, W2 - 1.0]) col.push({ x0:x - 0.45, x1:x + 0.45, z0:-2.0, z1:-1.2 });
    /* 柱の足もとの消火器と AED（柱は下で立てる） */
    fire(-W2 + 0.72, -12); fire(W2 - 0.72, -60); aed(W2 - 0.72, -28);
    // 自動販売機 2 台（フードコートの手前）
    for(const [x, c] of [[-W2 + 0.45, 0xd6251f], [-W2 + 0.45, 0x1d5fb8]]){ const z = c === 0xd6251f ? -L + 3.2 : -L + 4.3; box(0.8, 1.83, 1.0, x, 0.915, z, MQ({ color:c, roughness:0.4, em:0.25 }), true);
      const front = plane(0.86, 1.0, x + 0.405, 1.25, z, Math.PI / 2, MQ({ map:once("t:vendf", () => canvasTex(128, 150, (q, w, hh) => { q.fillStyle = "#f3f3f0"; q.fillRect(0, 0, w, hh); for(let r = 0; r < 3; r++) for(let i = 0; i < 6; i++){ q.fillStyle = "hsl(" + Math.round(rnd() * 360) + ",55%,50%)"; q.fillRect(6 + i * 20, 10 + r * 46, 12, 30); q.fillStyle = "#333"; q.fillRect(6 + i * 20, 42 + r * 46, 12, 4); } })), roughness:0.3, em:0.4 }));
      box(0.04, 0.22, 0.6, x + 0.41, 0.35, z, darkM); }
    /* 吹き抜け（真ん中あたり）: 天井の輪の光と天窓 */
    { const zc = -44, R = 6.5; if(!SH){ const hole = new T.Mesh(new T.RingGeometry(R - 0.01, R + 0.35, 48), MQ({ color:0xdedbd4, roughness:0.5, em:0.28, side:T.DoubleSide })); hole.rotation.x = Math.PI / 2; hole.position.set(0, H - 0.02, zc); g.add(hole);
      // 2 階の手すり（ガラスと金属の上枠）を吹き抜けのふちに見せる
      const rail = new T.Mesh(new T.CylinderGeometry(R + 0.05, R + 0.05, 1.0, 48, 1, true), new T.MeshStandardMaterial({ map:WHITE(), emissiveMap:WHITE(), color:0xe8f3f7, transparent:true, opacity:0.16, roughness:0.05, depthWrite:false, side:T.DoubleSide })); rail.position.set(0, H + 0.5, zc); g.add(rail);
      const rt = new T.Mesh(new T.TorusGeometry(R + 0.05, 0.03, 6, 64), metalM); rt.rotation.x = Math.PI / 2; rt.position.set(0, H + 1.0, zc); g.add(rt);
      const sky = new T.Mesh(new T.CircleGeometry(R, 48), new T.MeshBasicMaterial({ color:0xc9d8e4, map:WHITE() })); sky.rotation.x = Math.PI / 2; sky.position.set(0, H + 3.0, zc); g.add(sky);
      const wallC = new T.Mesh(new T.CylinderGeometry(R, R, 3.0, 48, 1, true), MQ({ color:0xf5f3ee, roughness:0.6, em:0.36, side:T.DoubleSide })); wallC.position.set(0, H + 1.5, zc); g.add(wallC);
      // 天窓の枠（十字と輪）
      for(let i = 0; i < 4; i++){ const b2 = box(2 * R, 0.08, 0.1, 0, H + 2.97, zc, darkM, false, true); b2.rotation.y = i * Math.PI / 4; }
      { const fr = new T.Mesh(new T.TorusGeometry(R * 0.55, 0.04, 6, 48), darkM); fr.rotation.x = Math.PI / 2; fr.position.set(0, H + 2.96, zc); g.add(fr); } }
      // 真ん中の円いベンチと植え込み
      const ben = new T.Mesh(new T.CylinderGeometry(2.2, 2.3, 0.45, 32), woodM); ben.position.set(0, 0.225, zc); g.add(ben); col.push({ x0:-2.3, x1:2.3, z0:zc - 2.3, z1:zc + 2.3 });
      const pl = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 0.5, 24), MQ({ color:0x4f7a3a, roughness:0.9, em:0.2 })); pl.position.set(0, 0.6, zc); g.add(pl);
      const tr = new T.Mesh(new T.ConeGeometry(1.1, 2.6, 10), MQ({ color:0x3c6b2f, roughness:0.9, em:0.22 })); tr.position.set(0, 2.15, zc); g.add(tr);
      // v283: 12 月 1〜25 日はクリスマスの飾り（玉・てっぺんの星・プレゼントの箱）
      if(h && h.xmas){ const cols = [0xd0302a, 0xe8b830, 0x2a5fb0, 0xf2f2f2]; const balls = cols.map(() => []);
        for(let i = 0; i < 40; i++){ const t = 0.08 + rnd() * 0.85, y = 0.85 + t * 2.6, rr = 1.1 * (1 - t) + 0.04, a = rnd() * Math.PI * 2; balls[i % 4].push([Math.sin(a) * rr, zc + Math.cos(a) * rr, y]); }
        balls.forEach((pts, i) => ims(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial({ color:cols[i] }), pts, 0));
        const star = new T.Mesh(new T.OctahedronGeometry(0.22), new T.MeshBasicMaterial({ color:0xffd84a })); star.position.set(0, 3.6, zc); g.add(star);
        for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2 + 0.3, s2 = 0.28 + rnd() * 0.18; const bx = new T.Mesh(new T.BoxGeometry(s2, s2 * 0.8, s2), MQ({ color:[0xc83a32, 0x2f6fb5, 0xe8c040, 0x3a8a4a][i % 4], roughness:0.5, em:0.25 })); bx.position.set(Math.sin(a) * 1.85, 0.45 + s2 * 0.4, zc + Math.cos(a) * 1.85); bx.rotation.y = a; g.add(bx); }
        plane(3.0, 0.5, 0, 4.4, zc + 0.02, 0, sign("xmas", 3.0, 0.5, "Merry Christmas", "#7a1e1e", "#fff4d6", "12 月 25 日まで")); } }
    /* 柱 */
    if(!SH) for(let z = -12; z > -L + 4; z -= 16) for(const x of [-W2 + 0.35, W2 - 0.35]){ if(Math.abs(z + 44) < 8) continue; const p = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, H, 16), pillarM); p.position.set(x, H / 2, z); g.add(p); col.push({ x0:x - 0.36, x1:x + 0.36, z0:z - 0.36, z1:z + 0.36 }); }

    /* 店（間口 8 m）。名前は架空 */
    const TEN = [
      ["fashion", "WEAR & DAYS", "#f6f2ea", "#2b2b2b", "婦人服・紳士服"], ["shoes", "くつのアサヒ", "#1f4e79", "#ffffff", "靴"], ["cafe", "CAFE 吉備", "#3b2a20", "#f3e2c4", "コーヒー"],
      ["drug", "ハレドラッグ", "#0a7f6e", "#ffffff", "薬・化粧品"], ["books", "桃太郎書店", "#7a1f1f", "#fff3e0", "本・文具"], ["hundred", "なんでも100", "#e85d1a", "#ffffff", "100円ショップ"],
      ["phone", "モバイルひろば", "#ffffff", "#1d5fb8", "スマホ"], ["glasses", "メガネのせとうち", "#f0f0f0", "#333333", "メガネ"], ["fashion", "URBAN 岡山", "#111111", "#ffffff", "カジュアル"],
      ["kids", "こどもの森", "#f6c445", "#5a3a00", "子ども服・おもちゃ"], ["sports", "スポーツ吉備路", "#103a8a", "#ffffff", "スポーツ"], ["sweets", "白桃スイーツ", "#ffd9e0", "#8a2a3c", "岡山のおみやげ"] ];
    const nPer = Math.floor((L - 6) / 8);   // 片側の店の数
    const ix0 = (side, d) => side * (W2 + d);
    let ti = 0;
    for(const side of [-1, 1]) for(let k = 0; k < nPer; k++){
      const zc = -6 - k * 8, T0 = TEN[ti++ % TEN.length], [type, nm, bg, fg, sub] = T0;
      const fx = side * W2;   // 店の正面の線
      if(Math.abs(zc + 44) < 5){ if(!SH) box(0.2, H, 8, fx + side * 0.1, H / 2, zc, wallM); box(0.5, 0.45, 5, fx - side * 0.35, 0.225, zc, woodM); continue; }   // 吹き抜けの横は壁とベンチ
      // 壁と床（店の中）
      if(!SH){ box(0.2, H, 8, side * (W2 + SD), H / 2, zc, wallM);
        box(SD, H, 0.2, side * (W2 + SD / 2), H / 2, zc - 4, wallM); }
      const back = new T.Mesh(new T.PlaneGeometry(8, H - 0.8), MQ({ color:new T.Color(bg).lerp(new T.Color(0xffffff), 0.55).getHex(), roughness:0.8, em:0.3 })); back.position.set(side * (W2 + SD - 0.11), (H - 0.8) / 2, zc); back.rotation.y = -side * Math.PI / 2; if(!SH) g.add(back);
      // 看板の帯（正面の上）
      const sg = plane(7.4, 0.8, fx + side * 0.02, H - 1.0, zc, -side * Math.PI / 2, sign("t" + ti + nm, 7.4, 0.8, nm, bg, fg, sub));
      box(0.12, 0.12, 8, fx, H - 0.55, zc, darkM); box(0.12, 0.12, 8, fx, H - 1.45, zc, darkM);
      // 正面のガラスと入口
      const gl = new T.Mesh(new T.PlaneGeometry(2.6, H - 1.6), glassM); gl.position.set(fx, (H - 1.6) / 2, zc - 2.7); gl.rotation.y = -side * Math.PI / 2; g.add(gl);
      box(0.08, H - 1.5, 0.08, fx, (H - 1.5) / 2, zc - 1.4, darkM); box(0.08, H - 1.5, 0.08, fx, (H - 1.5) / 2, zc - 4 + 0.04, darkM); box(0.08, H - 1.5, 0.08, fx, (H - 1.5) / 2, zc + 4 - 0.04, darkM);
      // シャッターの箱・入口のマット・店先の立て看板（POP）・壁の幅木
      box(0.3, 0.28, 2.6, fx + side * 0.12, H - 1.72, zc - 2.7, MQ({ color:0xb7b6b2, roughness:0.4, metalness:0.3, em:0.2 }));
      box(0.9, 0.012, 2.2, fx + side * 0.5, 0.006, zc - 2.7, MQ({ color:0x3b3d40, roughness:0.95, em:0.1 }));
      if(type !== "cafe" && type !== "sweets"){ const popT = ["SALE", "新商品", "ポイント 2 倍", "冬のおすすめ"][Math.floor(rnd() * 4)]; const pm = sign("pop" + popT, 0.5, 0.7, popT, "#ffffff", type === "drug" ? "#0a7f6e" : "#c0262d"); const pp = plane(0.5, 0.7, fx - side * 0.35, 0.55, zc - 0.9, -side * Math.PI / 2 + side * 0.3, pm); box(0.06, 0.04, 0.5, fx - side * 0.33, 0.2, zc - 0.9, darkM); }
      box(0.02, 0.1, 8, side * (W2 + SD - 0.12), 0.05, zc, darkM);
      // 店の中: ガラス越しに見える値札の札（白い小さな紙）
      for(let i = 0; i < 4; i++) plane(0.14, 0.09, ix0(side, 0.6), 1.1, zc - 3.6 + i * 0.25 + (i > 1 ? 1.5 : 0), -side * Math.PI / 2, MQ({ color:0xffffff, roughness:0.8, em:0.5 }));
      const fl2 = new T.Mesh(new T.PlaneGeometry(SD, 8), MQ({ color:type === "cafe" ? 0x8a6a4a : 0xd7d2c8, roughness:0.3, em:0.24 })); fl2.rotation.x = -Math.PI / 2; fl2.position.set(side * (W2 + SD / 2), 0.004, zc); if(!SH) g.add(fl2);
      const ix = (d) => side * (W2 + d);   // 店の中の x（正面から d m 奥）
      // どの店にも: 奥のレジ台（画面・小物）と、奥の壁の棚に並ぶ品物（色の箱）
      if(type !== "cafe" && type !== "sweets"){ box(0.7, 1.0, 1.8, ix(SD - 1.3), 0.5, zc + 2.6, MQ({ color:0xe8e2d6, roughness:0.5, em:0.25 })); box(0.72, 0.04, 1.82, ix(SD - 1.3), 1.02, zc + 2.6, MQ({ color:0x6b5440, roughness:0.5, em:0.2 }));
        box(0.06, 0.26, 0.34, ix(SD - 1.45), 1.2, zc + 2.3, darkM); box(0.18, 0.06, 0.24, ix(SD - 1.3), 1.07, zc + 2.9, darkM); box(0.1, 0.16, 0.1, ix(SD - 1.25), 1.12, zc + 3.2, MQ({ color:0xd0d0cc, roughness:0.4, em:0.25 }));
        if(type !== "books" && type !== "shoes" && type !== "glasses") for(let r = 0; r < 3; r++){ box(0.36, 0.025, 4.2, ix(SD - 0.3), 0.9 + r * 0.55, zc - 1.6, MQ({ color:0xe3ded4, roughness:0.5, em:0.25 }));
          for(let i = 0; i < 10; i++) box(0.3, 0.12 + rnd() * 0.2, 0.32, ix(SD - 0.3), 0.92 + r * 0.55 + 0.09, zc - 3.5 + i * 0.42, MQ({ color:pal(0.35, 0.3 + rnd() * 0.4), roughness:0.8, em:0.28 })); } }
      if(type === "fashion" || type === "kids" || type === "sports"){
        for(const [d, z0] of [[1.8, -2], [1.8, 1.4], [4.2, -2], [4.2, 1.4], [6.0, -0.2]]){ box(0.04, 1.5, 0.04, ix(d), 0.75, zc + z0 - 1.1, darkM); box(0.04, 1.5, 0.04, ix(d), 0.75, zc + z0 + 1.1, darkM); box(0.03, 0.03, 2.2, ix(d), 1.48, zc + z0, darkM);
          for(let i = 0; i < 9; i++){ const c = pal(type === "kids" ? 0.6 : 0.25 + rnd() * 0.3, type === "fashion" ? 0.25 + rnd() * 0.5 : 0.5); box(0.42, 0.75 + rnd() * 0.25, 0.06, ix(d), 1.05, zc + z0 - 0.95 + i * 0.235, MQ({ color:c, roughness:0.9, em:0.28 })); } }
        for(const z0 of [-3, 3]){ const mq = new T.Mesh(new T.CylinderGeometry(0.16, 0.12, 1.3, 10), MQ({ color:0xf0ece4, roughness:0.4, em:0.3 })); mq.position.set(ix(0.9), 1.05, zc + z0); g.add(mq);
          const hd = new T.Mesh(new T.SphereGeometry(0.12, 12, 8), MQ({ color:0xf0ece4, roughness:0.4, em:0.3 })); hd.position.set(ix(0.9), 1.85, zc + z0); g.add(hd); box(0.38, 0.6, 0.24, ix(0.9), 1.3, zc + z0, MQ({ color:pal(0.4, 0.4), roughness:0.9, em:0.28 })); }
        if(type === "fashion") acts.push({ k:"mallcloth", lab:nm + "（服を見る）", x:side * (W2 - 0.9), z:zc - 2.7, r:1.6 });
      } else if(type === "shoes" || type === "glasses"){
        for(const d of [SD - 0.35]) for(let r = 0; r < 5; r++){ box(0.4, 0.03, 7.4, ix(d), 0.4 + r * 0.42, zc, woodM); for(let i = 0; i < 12; i++) box(type === "glasses" ? 0.12 : 0.26, type === "glasses" ? 0.04 : 0.1, type === "glasses" ? 0.14 : 0.3, ix(d - 0.05), 0.47 + r * 0.42, zc - 3.3 + i * 0.6, MQ({ color:pal(0.35, 0.2 + rnd() * 0.5), roughness:0.5, em:0.3 })); }
        box(1.6, 0.9, 0.7, ix(2.5), 0.45, zc + 1.5, woodM); box(0.9, 0.45, 2.0, ix(3.6), 0.22, zc - 1.6, MQ({ color:0x8b6f5a, roughness:0.8, em:0.2 }));
      } else if(type === "cafe" || type === "sweets"){
        box(1.0, 1.05, 5.2, ix(4.8), 0.52, zc - 0.6, woodM); box(1.05, 0.04, 5.3, ix(4.8), 1.07, zc - 0.6, MQ({ color:0xece6dc, roughness:0.3, em:0.3 }));
        const menu = plane(4.0, 1.1, ix(SD - 0.12), 2.7, zc - 0.6, -side * Math.PI / 2, sign("menu" + nm, 4.0, 1.1, type === "cafe" ? "ブレンド 400 円・カフェラテ 480 円" : "白桃パフェ・きびだんご・桃のゼリー", "#2a211b", "#f6e7c8"));
        for(let i = 0; i < 4; i++){ const pd = new T.Mesh(new T.CylinderGeometry(0.16, 0.24, 0.22, 14), MQ({ color:0x1c1c1c, roughness:0.5, em:0.1 })); pd.position.set(ix(4.8), 2.4, zc - 2.6 + i * 1.3); g.add(pd); const bl = new T.Mesh(new T.SphereGeometry(0.08, 8, 6), lightM); bl.position.set(ix(4.8), 2.26, zc - 2.6 + i * 1.3); g.add(bl); }
        for(const [d, z0] of [[1.8, -2.2], [1.8, 1.2], [3.0, 2.8]]){ box(0.7, 0.04, 0.7, ix(d), 0.72, zc + z0, woodM); box(0.06, 0.7, 0.06, ix(d), 0.35, zc + z0, darkM); for(const s of [-0.55, 0.55]) box(0.4, 0.45, 0.4, ix(d), 0.225, zc + z0 + s, MQ({ color:0x6b4a32, roughness:0.7, em:0.2 })); }
        acts.push({ k:"mallfood", cat:type === "cafe" ? "coffee" : "parfait", lab:nm + (type === "cafe" ? "（コーヒーを飲む）" : "（白桃パフェ）"), x:side * (W2 - 0.9), z:zc - 2.7, r:1.6 });
      } else if(type === "drug" || type === "hundred"){
        for(const d of [1.8, 3.6, 5.4]){ box(0.5, 1.5, 6.0, ix(d), 0.75, zc, MQ({ color:0xf2f2f0, roughness:0.6, em:0.3 })); for(let r = 0; r < 4; r++) for(const sd of [-1, 1]) for(let i = 0; i < 14; i++){ const hh2 = 0.12 + rnd() * 0.14; box(0.1, hh2, 0.32, ix(d) + sd * 0.3, 0.2 + r * 0.36 + hh2 / 2, zc - 2.7 + i * 0.4, MQ({ color:pal(0.45 + rnd() * 0.3, 0.45 + rnd() * 0.25), roughness:0.5, em:0.34 })); } }
      } else if(type === "books"){
        for(const d of [SD - 0.25, 2.2, 4.4]) for(let r = 0; r < 6; r++){ box(d === SD - 0.25 ? 0.3 : 0.5, 0.02, 7.0, ix(d), 0.3 + r * 0.33, zc, woodM); for(let i = 0; i < 40; i++) box(d === SD - 0.25 ? 0.22 : 0.44, 0.22 + rnd() * 0.06, 0.03 + rnd() * 0.03, ix(d), 0.43 + r * 0.33, zc - 3.4 + i * 0.17, MQ({ color:pal(0.35, 0.25 + rnd() * 0.45), roughness:0.8, em:0.3 })); }
      } else if(type === "phone"){
        for(const [d, z0] of [[2.0, -1.8], [2.0, 1.8], [4.6, 0]]){ box(1.2, 0.9, 1.8, ix(d), 0.45, zc + z0, MQ({ color:0xffffff, roughness:0.3, em:0.32 })); for(let i = 0; i < 4; i++) box(0.12, 0.01, 0.07, ix(d) - 0.3 + (i % 2) * 0.6, 0.91, zc + z0 - 0.5 + Math.floor(i / 2), darkM); }
      }
    }
    // 店の中には入れないので、正面の線で止める（ガラス越しに売り場を見る）。吹き抜けの横のベンチも
    col.push({ x0:W2, x1:FW + 1, z0:-L, z1:1 }, { x0:-FW - 1, x1:-W2, z0:-L, z1:1 });
    for(const sd of [-1, 1]) col.push({ x0:sd * (W2 - 0.6) - 0.25, x1:sd * (W2 - 0.6) + 0.25, z0:-46.5, z1:-41.5 });
    /* v264: 通路の奥はエスカレーター（4 階のフードコートへ）。2・3 階はまだ作っていない（上りは 4 階まで直通として扱う） */
    { const z0 = -L, z1 = -L - EH;
      if(!SH){ box(0.2, H, EH, -FW - 0.1, H / 2, (z0 + z1) / 2, wallM); box(0.2, H, EH, FW + 0.1, H / 2, (z0 + z1) / 2, wallM); box(2 * FW, H, 0.2, 0, H / 2, z1 - 0.1, wallM);
        for(const x of [-FW / 2 - W2 / 2 - 0.5, FW / 2 + W2 / 2 + 0.5]) box(FW - W2, H, 0.2, x, H / 2, z0, wallM);
        const ce3 = new T.Mesh(new T.PlaneGeometry(2 * FW, EH), ceilM); ce3.rotation.x = Math.PI / 2; ce3.position.set(0, H, (z0 + z1) / 2); g.add(ce3); }
      escal(-1.1, z0 - 1.6, -1, 0, H + 0.3, true); escal(1.1, z0 - 1.6, -1, 0, H + 0.3, false);
      box(4.6, 0.02, 3.4, 0, H - 0.01, z0 - 1.6 - EL + 0.6, MQ({ color:0x15171a, roughness:0.9, em:0.02 }));   // 天井の上り口（暗い穴）
      plane(4.4, 0.6, 0, 3.4, z0 + 0.12, 0, sign("esc1", 4.4, 0.6, "↑ 4F フードコート 晴れの国ダイニング", "#1f2f4a", "#ffffff", "エスカレーター（2F・3F は準備中）"));
      for(const sd of [-1, 1]) plane(2.6, 1.6, sd * 9.5, 1.8, z1 + 0.02, 0, MQ({ map:once("t:mallposter" + sd, () => canvasTex(208, 128, (x, w, hh) => { x.fillStyle = sd < 0 ? "#f4e3c2" : "#d9ecf5"; x.fillRect(0, 0, w, hh); fitText(x, sd < 0 ? "冬の岡山フェア" : "晴れの国 おかやま", w / 2, hh * 0.38, w * 0.85, 22, sd < 0 ? "#8a3b12" : "#1d5fb8"); fitText(x, sd < 0 ? "白桃・マスカット・デミカツ" : "4F フードコートで", w / 2, hh * 0.68, w * 0.85, 14, "#333", "normal"); })), roughness:0.6, em:0.3 }));
      col.push({ x0:-1.75, x1:1.75, z0:z0 - 1.6 - EL - 1, z1:z0 - 1.8 });
      acts.push({ k:"mallup", lab:"エスカレーターで 4 階（フードコート）へ", x:-1.1, z:z0 - 0.6, r:1.6 });
      /* v282: 広間の左の壁に食品売り場（イオンスタイル）の入口。中は life.js の bakedGo で別に読み込む（data/life/foodmkt.glb） */
      { const zm = (z0 + z1) / 2, xw = FW - 0.02;   // 右の壁（左の壁には v269 の「関係者以外立入禁止」の扉がある）
        const dt = once("t:mktdoor", () => { try { return new T.TextureLoader().load("data/life/foodmkt_door.jpg"); } catch(e){ return null; } });   // 絵はそのままの値で描く（描き先が線形のため）。売り場の中を Blender で描いた絵（入口から見える売り場）
        plane(6.0, 3.3, xw - 0.01, 1.65, zm, -Math.PI / 2, new T.MeshBasicMaterial(dt ? { map:dt, toneMapped:false } : { color:0xefe8da }));
        plane(7.2, 0.8, xw - 0.03, 3.85, zm, -Math.PI / 2, sign("mktf", 7.2, 0.8, "イオンスタイル 食品売り場", "#2b2b2b", "#ffffff", "青果・鮮魚・精肉・お惣菜・冷凍食品・飲料（8:00〜22:00 の目安）"));
        for(const dz of [-3.1, 3.1]) box(0.3, 3.6, 0.25, xw - 0.15, 1.8, zm + dz, darkM);
        acts.push({ k:"mallmkt", lab:"食品売り場（イオンスタイル）へ入る", x:xw - 1.4, z:zm, r:2.2 }); } }
    // 案内板（入口の近く）
    { // フロアガイド: 紺の板に、通路の図（店の番号）と店の一覧を描く
      const list = TEN.map(t => t[1]);
      const dm = new T.MeshBasicMaterial({ map:once("t:mallguide", () => canvasTex(384, 576, (x, w, hh) => { x.fillStyle = "#1d2a3a"; x.fillRect(0, 0, w, hh);
        fitText(x, "フロアガイド 1F", w / 2, 34, w - 30, 30, "#ffffff"); fitText(x, "現在地 ●", w / 2, 70, w - 30, 18, "#ffd54a", "normal");
        const mx = 40, my = 96, mw = w - 80, mh = 230; x.fillStyle = "#e9e5dc"; x.fillRect(mx + mw * 0.38, my, mw * 0.24, mh);   // 通路
        x.fillStyle = "#f2c94c"; x.fillRect(mx + mw * 0.38, my, mw * 0.24, mh * 0.16); fitText(x, "エスカレーター（4F フードコート）", mx + mw / 2, my + mh * 0.08, mw * 0.5, 13, "#3a2a00");
        for(let k = 0; k < 9; k++) for(const sd of [0, 1]){ const n = sd * 10 + k + 1, yy = my + mh * 0.18 + k * mh * 0.09; x.fillStyle = "#3d5a80"; x.fillRect(sd ? mx + mw * 0.64 : mx, yy, mw * 0.34, mh * 0.08); fitText(x, String(n), sd ? mx + mw * 0.81 : mx + mw * 0.17, yy + mh * 0.04, 40, 12, "#ffffff"); }
        x.fillStyle = "#ffd54a"; x.beginPath(); x.arc(mx + mw * 0.58, my + mh - 8, 6, 0, Math.PI * 2); x.fill();
        x.textAlign = "left"; x.font = "15px sans-serif"; x.fillStyle = "#ffffff"; list.forEach((nm, i) => { x.fillText((i + 1) + ". " + nm, i < 6 ? 22 : w / 2 + 6, 360 + (i % 6) * 30, w / 2 - 28); });
        fitText(x, "奥の広間: 食品売り場（右）・4F フードコート・2F／3F は準備中", w / 2, hh - 24, w - 30, 14, "#cfd8e3", "normal"); })) });
      plane(1.2, 1.8, W2 - 1.16, 1.35, -6, -Math.PI / 2, dm); box(0.2, 2.2, 1.4, W2 - 1.05, 1.1, -6, darkM, true, true); box(0.06, 0.1, 1.4, W2 - 1.17, 2.24, -6, metalM);
      acts.push({ k:"malldir", lab:"フロアガイドを見る", x:W2 - 2.2, z:-6, r:1.3 }); }
    flush();
    return { kind:"mall", floor:1, name, g, col, acts, staff, b:{ x0:-FW, x1:FW, z0:-L - EH + 0.5, z1:-0.3 }, start:{ x:0, z:-1.8, yaw:0, pitch:-0.04 }, esc:{ x:1.1, z:-L - 0.5, yaw:Math.PI, pitch:-0.05 }, mkt:{ x:FW - 2.2, z:-L - EH / 2, yaw:Math.PI / 2, pitch:-0.04 }, count:0, tenants:TEN.map(t => t[1] + "（" + t[4] + "）") };
    /* v264: エスカレーター（見た目だけ。乗ると階を移る）。x の位置・下の端の z・向き（-1 で奥へ上る）・下と上の高さ */
    function escal(x, zb, dir, y0, y1, up){ const n = Math.round((y1 - y0) / Math.tan(30 * Math.PI / 180) / 0.4), len = (y1 - y0) / Math.tan(30 * Math.PI / 180), stepM = MQ({ color:0x3b3e42, roughness:0.45, metalness:0.3, em:0.1 }), sideM = MQ({ color:0xc7cbcf, roughness:0.3, metalness:0.4, em:0.2 }), railM = MQ({ color:0x16171a, roughness:0.4, em:0.06 });
      for(let i = 0; i < n; i++){ const t = (i + 0.5) / n, z = zb + dir * len * t, y = y0 + (y1 - y0) * t; box(1.0, 0.05, 0.4, x, y, z, stepM); box(1.0, 0.2, 0.03, x, y - 0.1, z - dir * 0.2, stepM); }
      for(const e of [0, len]) box(1.1, 0.03, 0.9, x, (e ? y1 : y0) + 0.015, zb + dir * (e + (e ? 0.45 : -0.45)), sideM);   // 乗り口・降り口のくし板
      const ang = Math.atan2(y1 - y0, len), mid = zb + dir * len / 2, ym = (y0 + y1) / 2, sl = Math.hypot(len, y1 - y0);
      const balM = MQ({ color:0xdfe3e6, roughness:0.25, metalness:0.15, em:0.26 }), cy = Math.cos(ang);
      for(const sd of [-0.56, 0.56]){ const p = box(0.07, 0.9, sl, x + sd, ym + 0.45 / cy, mid, balM, false, true); p.rotation.x = -dir * ang;   // 側面の板（乳白）
        const r = box(0.1, 0.07, sl, x + sd, ym + 0.93 / cy, mid, railM, false, true); r.rotation.x = -dir * ang;   // 手すり（板の上にのる）
        const b = box(0.12, 0.6, sl, x + sd, ym - 0.15, mid, sideM, false, true); b.rotation.x = -dir * ang; }
      const under = box(1.3, 0.5, sl, x, ym - 0.45, mid, sideM, false, true); under.rotation.x = -dir * ang;
      plane(0.8, 0.22, x, y0 + 2.3, zb + 0.9 * -dir, dir < 0 ? 0 : Math.PI, sign("escs" + (up ? "u" : "d") + x, 0.8, 0.22, up ? "上り ↑" : "下り ↓", up ? "#1d8a4a" : "#b02a2a", "#ffffff")); }
    /* v264: 4 階（フードコート 晴れの国ダイニング）。1 階の奥のエスカレーターで上がった所。実物（イオンモール岡山の公式案内）も 4 階にある */
    function mall4F(){
      const SH4 = h && h.shell4; if(SH4) g.add(SH4);   // v265: 焼き込んだ 4 階の殻（床・天井・壁・照明。tools/blender/mall4f.py）
      const fT4 = floorT.clone(); fT4.needsUpdate = true; fT4.repeat.set((2 * FW) / 1.2, FC / 1.2); const fM4 = MQ({ map:fT4, color:0xc9c3b8, roughness:0.38, metalness:0, envMapIntensity:0.25, em:0.12 });
      if(!SH4){ const fl4 = new T.Mesh(new T.PlaneGeometry(2 * FW, FC), fM4); fl4.rotation.x = -Math.PI / 2; fl4.position.set(0, 0, -L - FC / 2); g.add(fl4);
        const ce4 = new T.Mesh(new T.PlaneGeometry(2 * FW, FC), ceilM2); ce4.rotation.x = Math.PI / 2; ce4.position.set(0, H + 1.2, -L - FC / 2); g.add(ce4); }
      // 降り口（エスカレーターの上の端）: 手前の床・両横の壁・吹き抜けの手すり。下は暗い穴
      const z0 = -L, zl = z0 + 2.2, zw = zl + EL + 1.0;
      { const pl = new T.Mesh(new T.PlaneGeometry(2 * W2, 2.2), fM4); pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0, z0 + 1.1); g.add(pl); }
      for(const sd of [-1, 1]) box(0.2, H + 1.2, zw - z0, sd * (W2 + 0.1), (H + 1.2) / 2, (z0 + zw) / 2, wallM);
      box(2 * W2, H + 1.2, 0.2, 0, (H + 1.2) / 2, zw + 0.1, wallM); { const c = new T.Mesh(new T.PlaneGeometry(2 * W2, zw - z0), ceilM); c.rotation.x = Math.PI / 2; c.position.set(0, H + 1.2, (z0 + zw) / 2); g.add(c); }
      box(2 * W2, 0.2, zw - zl, 0, -H - 0.1, (zl + zw) / 2, MQ({ color:0x15171a, roughness:0.9, em:0.02 }));
      for(const x of [-W2 + 0.4, W2 - 0.4]) box(0.3, 1.0, zw - zl, x, 0.5, (zl + zw) / 2, MQ({ color:0xe9e5dd, roughness:0.4, em:0.25 }), true);
      for(const [a, b] of [[-W2, -1.75], [-0.45, 0.45], [1.75, W2]]){ box(b - a, 1.05, 0.06, (a + b) / 2, 0.53, zl, glassM, false, true); box(b - a, 0.05, 0.08, (a + b) / 2, 1.08, zl, metalM); }   // 手すりはエスカレーターの乗り口をあける
      col.push({ x0:-W2, x1:W2, z0:zl, z1:zw + 1 });
      escal(-1.1, zl, 1, 0, -H - 0.3, false); escal(1.1, zl, 1, 0, -H - 0.3, true);
      for(const sd of [-1, 1]) box(0.7, H + 1.2, 0.3, sd * (W2 + 0.35), (H + 1.2) / 2, z0, wallM); if(!SH4) box(2 * FW, 1.2, 0.2, 0, H + 0.6, z0, wallM);   // 降り口とフードコートの境のすき間（外が見えていた）をふさぐ
      plane(8, 1.0, 0, H + 0.6, z0 + 0.12, 0, sign("fc4", 8, 1.0, "4F フードコート 晴れの国ダイニング", "#7b2a8a", "#ffffff", "11:00〜22:00（ご注文は 21:30 まで）"));
      plane(3.2, 0.5, 0, 2.7, zw - 0.02, Math.PI, sign("esc4", 3.2, 0.5, "↓ 1F 出口・専門店", "#1f2f4a", "#ffffff"));
      acts.push({ k:"out", lab:"エスカレーターで 1 階へ", x:-1.1, z:zl - 0.6, r:1.4 });
    /* フードコート（奥）: 店のカウンター 5 つと、テーブル・いす */
      { const z0 = -L, z1 = -L - FC;
        if(!SH4){ box(0.2, H + 1.2, FC, -FW - 0.1, (H + 1.2) / 2, (z0 + z1) / 2, wallM); box(0.2, H + 1.2, FC, FW + 0.1, (H + 1.2) / 2, (z0 + z1) / 2, wallM);
          for(const x of [-FW / 2 - W2 / 2 - 0.5, FW / 2 + W2 / 2 + 0.5]) box(FW - W2, H, 0.2, x, H / 2, z0, wallM); }
        plane(8, 1.0, 0, H + 0.6, z0 - 0.12, Math.PI, sign("fc", 8, 1.0, "フードコート 晴れの国ダイニング", "#ffffff", "#7b2a8a", "11:00〜22:00"));
        const SH = [["udon", "讃岐うどん 瀬戸屋", "#1e5aa8"], ["teishoku", "定食 おかやま食堂", "#8a3b12"], ["curry", "カレーのビッグ", "#d4881a"], ["demikatsu", "デミカツ丼 桃丼", "#5b2a12"], ["parfait", "白桃パフェ 晴れ桃", "#e7798f"]];
        const cw = (2 * FW - 2) / SH.length;
        if(!SH4) box(2 * FW, H + 1.2, 0.2, 0, (H + 1.2) / 2, z1 - 0.1, wallM);   // 奥の壁（カウンターの上に外の町が見えないように）
        SH.forEach((s, i) => { const x = -FW + 1 + cw * (i + 0.5), zb = z1 + 0.1;
          box(cw - 0.3, H, 2.6, x, H / 2, zb + 1.3 - 0.05, MQ({ color:new T.Color(s[2]).lerp(new T.Color(0xffffff), 0.7).getHex(), roughness:0.8, em:0.28 }), true);
          plane(cw - 0.6, 0.9, x, 3.4, zb + 2.62, 0, sign("fcs" + i, cw - 0.6, 0.9, s[1], s[2], "#ffffff"));
          box(cw - 0.6, 1.0, 0.5, x, 0.5, zb + 3.0, MQ({ color:0xf4f1ea, roughness:0.4, em:0.3 }), true); box(cw - 0.5, 0.04, 0.6, x, 1.02, zb + 3.0, MQ({ color:0xd8d0c2, roughness:0.2, em:0.3 }));
          plane(cw - 0.8, 0.6, x, 2.4, zb + 2.63, 0, sign("fcm" + i, cw - 0.8, 0.6, s[0] === "parfait" ? "パフェ・ソフト" : "メニュー", "#222222", "#ffe7b0"));
          acts.push({ k:"mallfood", cat:s[0], lab:s[1] + "で注文する", x, z:zb + 3.9, r:1.3 }); staff.push({ x, z:zb + 2.5, yaw:0, seed:300 + i * 7, sex:i % 2 ? "f" : "m" }); });
        // テーブルといす（同じ形をまとめて描く）
        const tops = [], legs = [], chairs = [];
        for(let r = 0; r < 4; r++) for(let c = 0; c < 6; c++){ const x = -FW + 3 + c * ((2 * FW - 6) / 5), z = z0 - 3.5 - r * 3.6; tops.push([x, z]); for(const s of [-0.7, 0.7]) chairs.push([x, z + s]); col.push({ x0:x - 0.55, x1:x + 0.55, z0:z - 0.45, z1:z + 0.45 }); }
        for(const [x, z] of tops) acts.push({ k:"mallseat", lab:"空いている席に座る", x, z:z + 0.75, r:0.9 });   // v264: 料理を受け取ったら座って食べる
      ims(new T.BoxGeometry(1.1, 0.04, 0.8), MQ({ color:0xcbb79a, roughness:0.5, em:0.2 }), tops, 0.72); ims(new T.BoxGeometry(0.08, 0.7, 0.08), darkM, tops, 0.35); { const seatM = MQ({ color:0x7b2a8a, roughness:0.6, em:0.2 }), legM = MQ({ color:0x9a9a98, roughness:0.35, metalness:0.4, em:0.18 });
          for(const [x, z] of chairs){ const out = Math.sign(z - (tops.find(t => Math.abs(t[0] - x) < 0.01 && Math.abs(t[1] - z) < 0.8) || [x, z])[1]) || 1;
            box(0.42, 0.05, 0.4, x, 0.45, z, seatM); box(0.42, 0.42, 0.05, x, 0.7, z + out * 0.19, seatM);
            for(const dx of [-0.18, 0.18]) for(const dz of [-0.16, 0.16]) box(0.025, 0.45, 0.025, x + dx, 0.225, z + dz, legM); } }
        { const p2 = []; for(let z = z0 - 2; z > z1 + 4; z -= 3) for(let x = -FW + 3; x <= FW - 3; x += 3.6) p2.push([x, z]); ims(new T.CircleGeometry(0.1, 16), lightM, p2, H + 1.188, Math.PI / 2); ims(new T.RingGeometry(0.1, 0.14, 16), metalM, p2, H + 1.19, Math.PI / 2); }
        // テーブルの上の細かいもの: 番号札・紙ナプキン入れ
        ims(new T.BoxGeometry(0.06, 0.12, 0.02), MQ({ color:0xffffff, roughness:0.6, em:0.4 }), tops.map(t => [t[0] + 0.35, t[1]]), 0.8);
        ims(new T.BoxGeometry(0.1, 0.08, 0.06), darkM, tops.map(t => [t[0] - 0.35, t[1]]), 0.78);
        // 返却口・お冷やの給水機・子ども用いす・手洗い
        { const rx = FW - 1.2, rz = z0 - 2.0; box(1.4, 1.0, 2.6, rx, 0.5, rz, MQ({ color:0xe9e5dd, roughness:0.4, em:0.28 }), true); box(1.4, 0.04, 2.6, rx, 1.02, rz, metalM);
          acts.push({ k:"malltray", lab:"食器を返却口に返す", x:rx - 1.1, z:rz, r:1.2 });
        plane(2.2, 0.4, rx - 0.71, 1.5, rz, -Math.PI / 2, sign("tray", 2.2, 0.4, "食器返却口  ありがとうございます", "#7b2a8a", "#ffffff")); box(1.0, 0.5, 2.2, rx, 1.6, rz, MQ({ color:0x3a3a3a, roughness:0.5, em:0.12 }));
          const wx = -FW + 1.0, wz = z0 - 2.0; box(0.6, 1.3, 0.5, wx, 0.65, wz, metalM, true); box(0.5, 0.35, 0.5, wx, 1.48, wz, MQ({ color:0xdde9f2, roughness:0.2, em:0.4, transparent:true, opacity:0.85 }));
          plane(0.9, 0.24, wx + 0.31, 1.0, wz, Math.PI / 2, sign("water", 0.9, 0.24, "お冷や・お茶（無料）", "#ffffff", "#1d5fb8"));
          for(let i = 0; i < 3; i++){ box(0.4, 0.9, 0.4, -FW + 1.0, 0.45, wz - 1.2 - i * 0.5, MQ({ color:0xd8b47a, roughness:0.6, em:0.22 })); }
          col.push({ x0:-FW, x1:-FW + 1.25, z0:wz - 2.6, z1:wz - 0.9 }); }
        // 各店のカウンターの上: 呼び出しベル（受信機）と、メニューの写真
        SH.forEach((s, i) => { const x = -FW + 1 + cw * (i + 0.5), zb = z1 + 0.1; for(let k = 0; k < 5; k++) box(0.09, 0.03, 0.12, x - 1.0 + k * 0.16, 1.055, zb + 3.0, darkM);
          for(let k = 0; k < 4; k++) plane(0.46, 0.34, x - 0.81 + k * 0.54, 1.62, zb + 2.63, 0, MQ({ map:once("t:fcph" + s[0] + k, () => canvasTex(92, 68, (q, w, hh) => { q.fillStyle = "#fbf6ea"; q.fillRect(0, 0, w, hh); q.fillStyle = s[2]; q.beginPath(); q.ellipse(w / 2, hh * 0.45, w * 0.32, hh * 0.28, 0, 0, Math.PI * 2); q.fill(); q.fillStyle = "rgba(255,255,255,.5)"; q.beginPath(); q.ellipse(w * 0.42, hh * 0.38, w * 0.1, hh * 0.07, 0, 0, Math.PI * 2); q.fill(); q.fillStyle = "#333"; q.font = "bold 12px sans-serif"; q.textAlign = "center"; q.fillText(String(500 + k * 120 + i * 30) + "円", w / 2, hh - 6); })), roughness:0.6, em:0.45 })); }); }
      flush();
      return { kind:"mall", floor:4, name, g, col, acts, staff, b:{ x0:-FW, x1:FW, z0:-L - FC + 0.3, z1:zl - 0.3 }, start:{ x:1.1, z:zl - 0.9, yaw:0, pitch:-0.04 }, esc:{ x:1.1, z:zl - 0.9, yaw:0, pitch:-0.04 }, count:0, tenants:[] }; }
  }
  /* 描き方を先に作っておく: 店で使う材質の種類を 1 つずつ、見えないほど小さく画面の前に置き、数コマ描いてから外す（準備の画面の間に済ませる） */
  function warm(){ const g = new T.Group(); g.name = "lifeWarm"; const q = new T.BoxGeometry(1, 1, 1);
    const P = product("pet", 0), im = new T.InstancedMesh(P.g, P.m, 1); im.setMatrixAt(0, new T.Matrix4()); im.setColorAt(0, new T.Color(1, 1, 1)); g.add(im);
    g.add(new T.Mesh(q, M({ color:0x808080 }))); g.add(new T.Mesh(q, new T.MeshBasicMaterial({ color:0xffffff, map:WHITE() })));
    const gl = new T.Mesh(q, new T.MeshStandardMaterial({ map:WHITE(), emissiveMap:WHITE(), color:0xdfeff5, transparent:true, opacity:0.14, roughness:0.05, metalness:0.1, envMapIntensity:0.6, depthWrite:false })); g.add(gl);
    g.children.forEach((c, i) => { c.position.set((i - 1.5) * 0.002, 0, 0); c.scale.setScalar(0.001); c.frustumCulled = false; }); return g; }
  // v296: 店を出た時に、その時だけ作った形（箱・板・筒）を GPU から片付ける。使い回しの形・材質・人の形には触れない
  const FREE_T = new Set(["BoxGeometry", "PlaneGeometry", "CylinderGeometry", "CircleGeometry", "IcosahedronGeometry"]);
  function freeG(g){ if(!g) return; const keep = new Set(); for(const v of cache.values()){ keep.add(v); if(v && typeof v === "object" && !v.isBufferGeometry) for(const k in v){ const q = v[k]; if(q && q.isBufferGeometry) keep.add(q); } } g.traverse(o => { const q = o.geometry; if(o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && q && (FREE_T.has(q.type) || q.userData.free) && !keep.has(q)) q.dispose(); }); }
  return { build, buildMall, buildEat, buildClinic, buildPost, brandOf, warm, streetSet, freeG };
})();
