/* ---------------- 特徴的な建物（LmKit） ----------------
   岡山の人が見てすぐ分かる建物（岡大病院・シンフォニービル・裁判所・独歩館など）を、1 棟ずつ本物の形で作る。
   ・平面と高さは PLATEAU（街の箱と同じ測量データ）と航空写真、形・色・窓割りは持ち主や市の公開ページ・公開写真を見て合わせた。写真・地図の絵・ロゴは写していない（看板はふつうの字体の店名）
   ・もとの箱は data/lm.json の一覧（チャンクごとの三角形の番号）で消す。作る道具は tools/pipeline/landmark/
   ・遠く用（窓はシェーダーで描く、数百〜千三角形）を地図のタイルと一緒に作り、近づいた時だけ、窓の奥行き・ひさし・柱のある近く用に替える。どちらも 1 棟 = 描く命令 1 回（看板があれば 2 回）
   ・建物ごとの形は lmspec.js（LmKit.def）。?lmk=0 で元の箱
   座標: 建物の原点から x = 東、z = 南（yaw だけ回した向き）、y = 地面から上。長さは m、色は見たままの値 */
const LmKit = (() => {
  const on = !/[?&]lmk=0/.test(typeof location === "undefined" ? "" : location.search);
  let NEAR = 170, KEEP = 215;
  const defs = new Map(), st = { far: 0, near: 0, tris: 0, kill: 0, ms: 0, max: 0 };
  let J = null, ready = null, byTile = null, mat = null;
  const KIND = { plain: 0, tile: 1, conc: 2, metal: 3, panel: 4, brick: 5, louver: 6, rib: 7, deck: 8, glass: 9, glow: 10, rail: 11, mesh: 12, grass: 13, seam: 14, kawara: 15, wood: 16, stone: 17, asph: 18, leaf: 19, nozura: 20 };
  // ガラスの色（番号はシェーダーの表と同じ）と枠の色
  const TINT = { clear: 0, blue: 1, bronze: 2, dark: 3, green: 4, frost: 5, navy: 6, black: 7, white: 8 }, FRAME = { dark: 0, silver: 1, white: 2, black: 3, brown: 4, green: 5, beige: 6 }, USE = { office: 0, home: 1, shop: 2, lobby: 3, none: 4 };
  function def(id, o){ defs.set(id, o); }
  /* ---- 形を貯める入れ物 ---- */
  function Bag(){ return { P: [], N: [], C: [], U: [], W: [], G: [], I: [], S: [], n: 0 }; }
  const Z4 = [0, 0, 0, 0];
  function Kit(lod, H){
    const B = Bag(), near = lod === 1, sh = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    const hex = c => typeof c === "string" ? (c = c.length === 4 ? "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c, [1, 3, 5]).map(i => parseInt(c.slice(i, i + 2), 16) / 255) : c;
    const rgb = {}; const col = c => typeof c === "string" ? (rgb[c] || (rgb[c] = hex(c))) : c;
    const T = [[1, 0, 0, 0, 1, 0]];   // 置き方の重ね（cos, sin, x, y, 拡大 z?）: 部品を回して置く
    let M = null;   // [x, y, z, cos, sin]
    const at = p => M ? [M[0] + p[0] * M[3] + p[2] * M[4], M[1] + p[1], M[2] - p[0] * M[4] + p[2] * M[3]] : p;
    const dir = v => M ? [v[0] * M[3] + v[2] * M[4], v[1], -v[0] * M[4] + v[2] * M[3]] : v;
    // 頂点 1 つ
    function vert(p, n, c, k, u, v, w, g){ p = at(p); n = dir(n); B.P.push(p[0], p[1], p[2]); B.N.push(n[0] * 127, n[1] * 127, n[2] * 127, k); B.C.push(c[0] * 255, c[1] * 255, c[2] * 255, 0); B.U.push(u, v); B.W.push(w[0] * 255, w[1] * 255, w[2] * 255, w[3] * 255); B.G.push(g[0], g[1], g[2], g[3]); return B.n++; }
    function nrm(a, b, c){ const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], p = c[0] - a[0], q = c[1] - a[1], r = c[2] - a[2], X = y * r - z * q, Y = z * p - x * r, Z = x * q - y * p, L = Math.hypot(X, Y, Z) || 1; return [X / L, Y / L, Z / L]; }
    /* 四角 a→b→c→d（表から見て左下から左回り）。o: { k 材質, uv [u0,v0,u1,v1], w, g, n 頂点の法線 4 つ, ao 下の暗さ } */
    const RW = [0.06, 0.4, 0, 0];   // 手すりの格子の既定（12 cm おき）。これが 0 だと格子が全部抜けて、手すりが見えなくなる
    function quad(a, b, c, d, cl, o){ o = o || {}; cl = col(cl); let n = nrm(a, b, c); if(!(n[0] || n[1] || n[2])) n = nrm(a, c, d); const N = o.n || [n, n, n, n], k = KIND[o.k] || 0, t = o.uv || [0, 0, 1, 1], w = o.w || (o.k === "rail" ? RW : Z4), g = o.g || Z4, lo = o.ao ? sh(cl, o.ao) : cl;
      const i = vert(a, N[0], lo, k, t[0], t[1], w, g); vert(b, N[1], lo, k, t[2], t[1], w, g); vert(c, N[2], cl, k, t[2], t[3], w, g); vert(d, N[3], cl, k, t[0], t[3], w, g); B.I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
    function tri(a, b, c, cl, o){ o = o || {}; cl = col(cl); const n = nrm(a, b, c), k = KIND[o.k] || 0, i = vert(a, n, cl, k, 0, 0, Z4, Z4); vert(b, n, cl, k, 1, 0, Z4, Z4); vert(c, n, cl, k, 0.5, 1, Z4, Z4); B.I.push(i, i + 1, i + 2); }
    // 箱。中心 x,z・下端 y・幅 w・高さ h・奥行 d、a = 向き（度）、s = 省く面（u d f b l r）
    function box(x, y, z, w, h, d, cl, o){ o = o || {}; const a = (o.a || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), P = (i, j, k) => [x + i * w / 2 * ca + k * d / 2 * sa, y + j * h, z - i * w / 2 * sa + k * d / 2 * ca], s = (o.s === undefined ? "d" : o.s) + (o.k === "rail" ? "ud" : ""), q = { k: o.k };
      if(near && o.k === "rail" && h > 0.5){ const bar = (i, k, bw, bd) => { const c = P(i, 1, k); box(c[0], c[1], c[2], bw, 0.05, bd, cl, { a: o.a, s: "" }); };   // 格子の上に手すりの棒を渡す。奥行きのある箱は、ふたをせずに縁だけ
        if(Math.min(w, d) < 0.3) bar(0, 0, w < 0.3 ? 0.05 : w, w < 0.3 ? d : 0.05); else { if(!s.includes("f")) bar(0, 1, w, 0.05); if(!s.includes("b")) bar(0, -1, w, 0.05); if(!s.includes("r")) bar(1, 0, 0.05, d); if(!s.includes("l")) bar(-1, 0, 0.05, d); } }
      if(!s.includes("f")) quad(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), cl, q); if(!s.includes("b")) quad(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), cl, q); if(!s.includes("r")) quad(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), cl, q); if(!s.includes("l")) quad(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), cl, q);
      if(!s.includes("u")) quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), o.top || cl, { k: o.tk || o.k }); if(!s.includes("d")) quad(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), sh(col(cl), 0.7), q); }
    // 丸い柱（n 角、r2 = 上の半径）
    function cyl(x, y, z, r, h, cl, o){ o = o || {}; const n = o.n || (near ? 12 : 6), r2 = o.r2 === undefined ? r : o.r2; for(let i = 0; i < n; i++){ const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, A = [Math.cos(a), 0, Math.sin(a)], C = [Math.cos(b), 0, Math.sin(b)]; quad([x + C[0] * r, y, z + C[2] * r], [x + A[0] * r, y, z + A[2] * r], [x + A[0] * r2, y + h, z + A[2] * r2], [x + C[0] * r2, y + h, z + C[2] * r2], cl, { k: o.k, n: [C, A, A, C] }); if(o.cap && r2 > 0) tri([x + C[0] * r2, y + h, z + C[2] * r2], [x + A[0] * r2, y + h, z + A[2] * r2], [x, y + h, z], o.cap === true ? cl : o.cap, { k: o.k }); } }
    // 2 点を結ぶ角材
    function beam(a, b, w, h, cl, o){ const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); if(L < 1e-3) return; const hl = Math.hypot(dx, dz), sx = hl < 1e-4 ? 1 : -dz / hl, sz = hl < 1e-4 ? 0 : dx / hl, ux = hl < 1e-4 ? 0 : -dx * dy / (hl * L), uy = hl / L, uz = hl < 1e-4 ? 1 : -dz * dy / (hl * L); const P = (q, i, j) => [q[0] + sx * i * w / 2 + ux * j * h / 2, q[1] + uy * j * h / 2, q[2] + sz * i * w / 2 + uz * j * h / 2];
      for(const [i, j, p, q] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) quad(P(b, i, j), P(a, i, j), P(a, p, q), P(b, p, q), cl, o); quad(P(a, 1, -1), P(a, -1, -1), P(a, -1, 1), P(a, 1, 1), cl, o); quad(P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1), cl, o); }
    /* ---- 平らな面（多角形） ---- */
    const area = P => { let s = 0; for(let i = 0; i < P.length; i++){ const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
    const orient = P => area(P) > 0 ? P.slice().reverse() : P;   // 外から見て左→右の順
    function ears(P){ const n = P.length, V = [...Array(n).keys()], out = [], sg = area(P) > 0 ? 1 : -1; const cr = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sg; let guard = 0;
      while(V.length > 3 && guard++ < 4000){ let ok = false; for(let i = 0; i < V.length; i++){ const a = P[V[(i + V.length - 1) % V.length]], b = P[V[i]], c = P[V[(i + 1) % V.length]]; if(cr(a, b, c) <= 1e-9) continue; let inn = false; for(const v of V){ const p = P[v]; if(p === a || p === b || p === c) continue; if(cr(a, b, p) >= -1e-9 && cr(b, c, p) >= -1e-9 && cr(c, a, p) >= -1e-9){ inn = true; break; } } if(inn) continue; out.push([V[(i + V.length - 1) % V.length], V[i], V[(i + 1) % V.length]]); V.splice(i, 1); ok = true; break; } if(!ok) V.splice(0, 1); }
      if(V.length === 3) out.push([V[0], V[1], V[2]]); return out; }
    // y は数か (x, z) → 高さ。dn = 下向きの面
    function flat(P, y, cl, o){ o = o || {}; cl = col(cl); const Y = typeof y === "function" ? y : () => y, k = KIND[o.k] || 0, up = !o.dn, f = area(P) > 0; for(const [a, b, c] of ears(P)){ const q = [P[a], P[b], P[c]].map(p => [p[0], Y(p[0], p[1]), p[1]]); let t = f ? [q[2], q[1], q[0]] : q; if(!up) t = [t[2], t[1], t[0]]; const n = nrm(...t), i = vert(t[0], n, cl, k, t[0][0], t[0][2], Z4, Z4); vert(t[1], n, cl, k, t[1][0], t[1][2], Z4, Z4); vert(t[2], n, cl, k, t[2][0], t[2][2], Z4, Z4); B.I.push(i, i + 1, i + 2); } }
    // 多角形を外（+）・内（−）へずらす
    function inset(P0, d){ const P = orient(P0), n = P.length, out = []; for(let i = 0; i < n; i++){ const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, n1 = [-u[1] / lu, u[0] / lu], n2 = [-v[1] / lv, v[0] / lv], q = 1 + n1[0] * n2[0] + n1[1] * n2[1], k = q < 0.2 ? 1 : 1 / q * 1; out.push([b[0] + (n1[0] + n2[0]) * d * k, b[1] + (n1[1] + n2[1]) * d * k]); } return out; }
    // 円弧の点（度。0 = 東、90 = 南）
    function arc(cx, cz, r, a0, a1, n, rz){ const o = []; for(let i = 0; i <= n; i++){ const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([cx + r * Math.cos(a), cz + (rz || r) * Math.sin(a)]); } return o; }
    // 板（ひさし・床）
    function slab(P, y, t, cl, o){ o = o || {}; P = orient(P); flat(P, y + t, o.top || cl, { k: o.tk || o.k }); flat(P, y, sh(col(cl), 0.8), { k: o.k, dn: 1 }); for(let i = 0; i < P.length; i++){ const a = P[i], b = P[(i + 1) % P.length]; quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + t, b[1]], [a[0], y + t, a[1]], cl, { k: o.k }); } }
    /* ---- 壁と窓 ----
       a→b（外から見て左→右）の壁。y0..y1。S（書き方）:
        c 壁の色, k 壁の材質（panel の時 pw, ph = 目地の間隔 m）, fh 階の高さ（nf = 階の数を決める時）, bay 柱間（n = 数を決める時）, m 左右の窓の無い幅（数か [左, 右]）
        ww 窓の幅（無し = 柱間いっぱいの連窓）, wy [窓台, 窓の上端]（階の床から m）, dep 窓の奥行き, tint / fr / mu 縦枠の数 / tr 横枠の高さの割合 / use / lit 夜に点く割合
        band { y, h, d, c, k } 各階の張り出し, fin { w, d, c, every, k, y0, y1 } 柱間ごとの縦の張り出し, bal { d, h, c, k, g, d0 横の板が始まる所 } ベランダ, skip(i, j) → true で窓なし */
    const tn = S => (TINT[S.tint] || 0) + 16 * (FRAME[S.fr] || 0), gl = S => [tn(S), (S.mu || 0) + 16 * Math.round((S.tr || 0) * 15), USE[S.use] || 0, Math.round((S.lit === undefined ? 0.5 : S.lit) * 255)];
    const kw = S => S.k === "panel" || S.k === "stone" ? [(S.pw || 1.2) / 10, (S.ph || 0.9) / 10, 0, 0] : S.k === "rail" || S.k === "louver" || S.k === "rib" ? [(S.pitch || 0.12) / 2, S.fill || 0.4, 0, 0] : Z4;
    function wall(ax, az, bx, bz, y0, y1, S){
      const L = Math.hypot(bx - ax, bz - az), H = y1 - y0; if(L < 0.02 || H < 0.02) return; const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx, c = col(S.c), P = (u, y, e) => [ax + dx * u + nx * e, y, az + dz * u + nz * e];
      const WQ = (u0, u1, ya, yb, cl, k, w, e) => { if(u1 - u0 > 0.004 && yb - ya > 0.004) quad(P(u0, ya, e || 0), P(u1, ya, e || 0), P(u1, yb, e || 0), P(u0, yb, e || 0), cl, { k, w }); };
      const kk = S.k, kv = kw(S);
      const win = S.wy && !S.blank, nf = win ? Math.max(1, S.nf || Math.round(H / S.fh)) : 0, fh = win ? H / nf : 0, ml = Array.isArray(S.m) ? S.m[0] : S.m || 0, mr = Array.isArray(S.m) ? S.m[1] : S.m || 0, Li = L - ml - mr;
      if(!win || Li < 0.5){ WQ(0, L, y0, y1, c, kk, kv); return extras(0, L, 1, L, H, 1); }
      const n = Math.max(1, S.n || Math.round(Li / S.bay)), bw = Li / n, rib = !S.ww, ww = rib ? bw : Math.min(S.ww, bw - 0.02), w0 = Math.max(0, S.wy[0]), w1 = Math.min(fh, S.wy[1]), G = gl(S), dep = S.dep === undefined ? 0.15 : S.dep;
      if(!near){   // 遠く用: 1 枚の面に、窓の位置だけ渡してシェーダーで描く
        if(ml > 0.02) WQ(0, ml, y0, y1, c, kk, kv); if(mr > 0.02) WQ(L - mr, L, y0, y1, c, kk, kv);
        if(!S.skip) quad(P(ml, y0, 0), P(L - mr, y0, 0), P(L - mr, y1, 0), P(ml, y1, 0), c, { k: kk, uv: [0, 0, n, nf], w: [rib ? 0 : (bw - ww) / 2 / bw, rib ? 1 : 1 - (bw - ww) / 2 / bw, w0 / fh, w1 / fh], g: [G[0], G[1], G[2] + 128, G[3]] });
        else for(let j = 0; j < nf; j++) for(let i = 0; i < n;){ const s = !!S.skip(i, j); let e = i + 1; while(e < n && !!S.skip(e, j) === s) e++; const A = P(ml + bw * i, y0 + fh * j, 0), C = P(ml + bw * e, y0 + fh * j, 0), D = P(ml + bw * e, y0 + fh * (j + 1), 0), E = P(ml + bw * i, y0 + fh * (j + 1), 0); quad(A, C, D, E, c, s ? { k: kk, w: kv } : { k: kk, uv: [i, j, e, j + 1], w: [rib ? 0 : (bw - ww) / 2 / bw, rib ? 1 : 1 - (bw - ww) / 2 / bw, w0 / fh, w1 / fh], g: [G[0], G[1], G[2] + 128, G[3]] }); i = e; }
      } else {
        if(ml > 0.02) WQ(0, ml, y0, y1, c, kk, kv); if(mr > 0.02) WQ(L - mr, L, y0, y1, c, kk, kv);
        const rc = sh(col(S.rc || S.c), 0.92);
        for(let j = 0; j <= nf; j++){ const a = j ? y0 + fh * (j - 1) + w1 : y0, b = j < nf ? y0 + fh * j + w0 : y1; WQ(ml, L - mr, a, b, j < nf && S.sc ? col(S.sc) : c, S.sk || kk, S.sk ? Z4 : kv); }   // 腰壁の帯
        for(let j = 0; j < nf; j++){ const ya = y0 + fh * j + w0, yb = y0 + fh * j + w1; let i = 0;
          while(i < n){ const s = S.skip && S.skip(i, j); if(s){ WQ(ml + bw * i, ml + bw * (i + 1), ya, yb, c, kk, kv); i++; continue; }
            let e = i + 1; if(rib) while(e < n && !(S.skip && S.skip(e, j))) e++; const u0 = ml + bw * i + (rib ? 0 : (bw - ww) / 2), u1 = rib ? ml + bw * e : u0 + ww;
            if(!rib){ WQ(ml + bw * i, u0, ya, yb, S.pc ? col(S.pc) : c, S.pk || kk, S.pk ? Z4 : kv); WQ(u1, ml + bw * (i + 1), ya, yb, S.pc ? col(S.pc) : c, S.pk || kk, S.pk ? Z4 : kv); }
            quad(P(u0, ya, -dep), P(u1, ya, -dep), P(u1, yb, -dep), P(u0, yb, -dep), [1, 1, 1], { k: "glass", uv: [i, j, e, j + 1], g: G, w: [0, 1, 0, 1] });
            if(dep > 0.03){ quad(P(u0, ya, 0), P(u1, ya, 0), P(u1, ya, -dep), P(u0, ya, -dep), sh(rc, 1.05)); quad(P(u0, yb, -dep), P(u1, yb, -dep), P(u1, yb, 0), P(u0, yb, 0), sh(rc, 0.6)); quad(P(u0, ya, 0), P(u0, ya, -dep), P(u0, yb, -dep), P(u0, yb, 0), sh(rc, 0.85)); quad(P(u1, ya, -dep), P(u1, ya, 0), P(u1, yb, 0), P(u1, yb, -dep), sh(rc, 0.85)); }
            i = e; } } }
      extras(ml, L - mr, n, bw, fh, nf);
      function extras(u0, u1, n, bw, fh, nf){
        for(const b of S.band ? (Array.isArray(S.band) ? S.band : [S.band]) : []){ if(!near && b.d < 0.5 && !b.far) continue; const f = b.full ? [0, L] : [u0, u1]; for(let j = b.from || 0; j < (b.to === undefined ? nf + (b.top ? 1 : 0) : b.to); j++) strip(f[0], f[1], y0 + fh * j + (b.y || 0), b.h, b.d, b.c || S.c, b.k); }
        const F = S.fin; if(F && (near || F.d >= 0.5 || F.far)) for(let i = 0; i <= n; i += F.every || 1){ const u = u0 + bw * i; const a = F.y0 === undefined ? y0 : F.y0, b = F.y1 === undefined ? y1 : F.y1; post(Math.max(F.w / 2, Math.min(L - F.w / 2, u)), F.w, a, b, F.d, F.c || S.c, F.k); }
        const A = S.bal; if(A) for(let j = A.from || 0; j < (A.to === undefined ? nf : A.to); j++){ const y = y0 + fh * j, t = A.t || 0.22, d = A.d, e0 = A.d0 || 0, f = A.full ? [0, L] : [u0, u1], bc = col(A.c || S.c);
          if(near) strip(f[0], f[1], y - t, t, d, A.sc || bc, null, 1, e0); else { const q = col(A.sc || bc); quad(P(f[0], y - t, d), P(f[1], y - t, d), P(f[1], y, d), P(f[0], y, d), q); quad(P(f[0], y - t, 0), P(f[1], y - t, 0), P(f[1], y - t, d), P(f[0], y - t, d), sh(q, 0.7)); }   // 遠く用: 床の前と下だけ（v408）
          const h = A.h || 1.1, kr = A.k || null, wv = kr === "rail" || kr === "louver" ? [(A.pitch || 0.12) / 2, A.fill || 0.3, 0, 0] : kr === "panel" ? [0.12, 0.09, 0, 0] : Z4, G2 = kr === "glass" ? [TINT[A.tint || "frost"] + 16, A.mu || 1, 4, 0] : Z4, o = { k: kr, w: kr === "glass" ? [0, 1, 0, 1] : wv, g: G2, uv: [0, 0, n, 1] };
          quad(P(f[0], y, d), P(f[1], y, d), P(f[1], y + h, d), P(f[0], y + h, d), bc, o); if(near){ if(kr !== "glass") quad(P(f[1], y, d - 0.1), P(f[0], y, d - 0.1), P(f[0], y + h, d - 0.1), P(f[1], y + h, d - 0.1), sh(bc, 0.8), o); quad(P(f[0], y + h, d), P(f[1], y + h, d), P(f[1], y + h, d - 0.1), P(f[0], y + h, d - 0.1), bc); }
          quad(P(f[0], y, e0), P(f[0], y, d), P(f[0], y + h, d), P(f[0], y + h, e0), bc, { ...o, uv: [0, 0, 1, 1] }); quad(P(f[1], y, d), P(f[1], y, e0), P(f[1], y + h, e0), P(f[1], y + h, d), bc, { ...o, uv: [0, 0, 1, 1] });
          if(A.sep && near) for(let i = A.sep; i < n; i += A.sep) post(u0 + bw * i, 0.12, y, y + fh - t, d - 0.12, A.pc || bc); } }
      function strip(u0, u1, y, h, d, cl, k, dk, e0 = 0){ cl = col(cl); const o = { k }; quad(P(u0, y, d), P(u1, y, d), P(u1, y + h, d), P(u0, y + h, d), cl, o); quad(P(u0, y + h, d), P(u1, y + h, d), P(u1, y + h, 0), P(u0, y + h, 0), sh(cl, dk ? 0.8 : 1), o); quad(P(u0, y, 0), P(u1, y, 0), P(u1, y, d), P(u0, y, d), sh(cl, 0.7), o); quad(P(u0, y, e0), P(u0, y, d), P(u0, y + h, d), P(u0, y + h, e0), cl, o); quad(P(u1, y, d), P(u1, y, e0), P(u1, y + h, e0), P(u1, y + h, d), cl, o); }
      function post(u, w, ya, yb, d, cl, k){ const o = { k }; quad(P(u - w / 2, ya, d), P(u + w / 2, ya, d), P(u + w / 2, yb, d), P(u - w / 2, yb, d), cl, o); quad(P(u - w / 2, ya, 0), P(u - w / 2, ya, d), P(u - w / 2, yb, d), P(u - w / 2, yb, 0), cl, o); quad(P(u + w / 2, ya, d), P(u + w / 2, ya, 0), P(u + w / 2, yb, 0), P(u + w / 2, yb, d), cl, o); quad(P(u - w / 2, yb, d), P(u + w / 2, yb, d), P(u + w / 2, yb, 0), P(u - w / 2, yb, 0), cl, o); if(ya > 1) quad(P(u - w / 2, ya, 0), P(u + w / 2, ya, 0), P(u + w / 2, ya, d), P(u - w / 2, ya, d), sh(col(cl), 0.7), o); } }
    /* 柱形: 平面 P、y0..y1。o: { side: S か (i, a, b) → S か [[下, 上, S], …]（高さごと）, top 屋上の色, tk 屋上の材質, par 縁の立ち上がり m, pc その色, foot 地面より下へ延ばす m, no: [省く辺] } */
    function prism(P0, y0, y1, o){ const P = orient(P0), n = P.length, flip = P !== P0; for(let i = 0; i < n; i++){ const a = P[i], b = P[(i + 1) % n], e = flip ? (n - 2 - i + n) % n : i; if(o.no && o.no.includes(e)) continue; let s = typeof o.side === "function" ? o.side(e, a, b) : o.side; if(!s) continue; if(!Array.isArray(s)) s = [[y0, y1, s]]; for(const [ya, yb, S] of s) if(S) wall(a[0], a[1], b[0], b[1], ya, yb, S);
        const lo = s[0][2] || s[1] && s[1][2]; if(y0 <= 0.01 && lo){ quad([a[0], -1.6, a[1]], [b[0], -1.6, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]], sh(col(lo.c || [0.6, 0.6, 0.6]), 0.8), { k: "conc" }); }
        if(o.par){ const S = s[s.length - 1][2], pc = col(o.pc || (S && S.c) || [0.7, 0.7, 0.7]); quad([a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y1 + o.par, b[1]], [a[0], y1 + o.par, a[1]], pc, { k: o.pk || (S && S.k), w: S ? kw(S) : Z4 }); } }
      if(o.par){ const Q = inset(P, -(o.pt || 0.35)), y = y1 + o.par, pc = col(o.pc || [0.75, 0.75, 0.74]); for(let i = 0; i < n; i++){ const a = P[i], b = P[(i + 1) % n], c = Q[(i + 1) % n], d = Q[i]; quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], pc); quad([c[0], y1, c[1]], [d[0], y1, d[1]], [d[0], y, d[1]], [c[0], y, c[1]], sh(pc, 0.8)); } flat(Q, y1, o.top || [0.62, 0.62, 0.60], { k: o.tk || "deck" }); }
      else if(o.top !== null) flat(P, y1, o.top || [0.62, 0.62, 0.60], { k: o.tk || "deck" }); if(y0 > 0.5 && !o.nob) flat(P, y0, o.under || [0.55, 0.55, 0.54], { dn: 1 }); }
    const rect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];   // 辺 0 = 南, 1 = 東, 2 = 北, 3 = 西
    // 切妻・寄棟の屋根。x0..x1, z0..z1（軒先）、棟の向き "x" か "z"、軒の高さ y、上がり h
    function gable(x0, z0, x1, z1, y, h, ax, cl, o){ o = o || {}; const t = o.t || 0.25, hip = o.hip || 0, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, q = { k: o.k || "seam" }, wc = o.wc || cl; let A, D; if(ax === "x"){ A = [x0 + hip, y + h, zm]; D = [x1 - hip, y + h, zm]; } else { A = [xm, y + h, z0 + hip]; D = [xm, y + h, z1 - hip]; }
      const a = [x0, y, z1], b = [x1, y, z1], c = [x1, y, z0], d = [x0, y, z0]; if(ax === "x"){ quad(a, b, D, A, cl, q); quad(c, d, A, D, cl, q); if(hip){ tri(b, c, D, cl, q); tri(d, a, A, cl, q); } else { tri(b, c, D, wc, { k: o.wk }); tri(d, a, A, wc, { k: o.wk }); } } else { quad(b, c, A, D, cl, q); quad(d, a, D, A, cl, q); if(hip){ tri(a, b, D, cl, q); tri(c, d, A, cl, q); } else { tri(a, b, D, wc, { k: o.wk }); tri(c, d, A, wc, { k: o.wk }); } }
      for(const [p, r] of [[a, b], [b, c], [c, d], [d, a]]) quad([p[0], y - t, p[2]], [r[0], y - t, r[2]], r, p, sh(col(cl), 0.85)); flat([[x0, z1], [x1, z1], [x1, z0], [x0, z0]], y - t, sh(col(o.sf || cl), 0.75), { dn: 1 }); }
    // かまぼこ屋根（棟 = z の向きなら ax "z"）
    function vault(x0, z0, x1, z1, y, h, ax, cl, o){ o = o || {}; const n = near ? 14 : 8, W = ax === "z" ? x1 - x0 : z1 - z0, R = (W * W / 4 + h * h) / (2 * h), th = Math.asin(Math.min(1, W / 2 / R)), pt = i => { const a = -th + 2 * th * i / n; return [Math.sin(a) * R, Math.cos(a) * R - R + h, Math.sin(a), Math.cos(a)]; }; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      for(let i = 0; i < n; i++){ const p = pt(i), q = pt(i + 1); if(ax === "z"){ const n1 = [p[2], p[3], 0], n2 = [q[2], q[3], 0]; quad([cx + p[0], y + p[1], z1], [cx + q[0], y + q[1], z1], [cx + q[0], y + q[1], z0], [cx + p[0], y + p[1], z0], cl, { k: o.k || "seam", n: [n1, n2, n2, n1] }); if(p[1] + q[1] > 0.02 && !o.open){ quad([cx + p[0], y, z1], [cx + q[0], y, z1], [cx + q[0], y + q[1], z1], [cx + p[0], y + p[1], z1], o.wc || cl, { k: o.wk }); quad([cx + q[0], y, z0], [cx + p[0], y, z0], [cx + p[0], y + p[1], z0], [cx + q[0], y + q[1], z0], o.wc || cl, { k: o.wk }); } }
        else { const n1 = [0, p[3], p[2]], n2 = [0, q[3], q[2]]; quad([x1, y + p[1], cz + p[0]], [x0, y + p[1], cz + p[0]], [x0, y + q[1], cz + q[0]], [x1, y + q[1], cz + q[0]], cl, { k: o.k || "seam", n: [n1, n1, n2, n2] }); if(p[1] + q[1] > 0.02 && !o.open){ quad([x1, y, cz + q[0]], [x1, y, cz + p[0]], [x1, y + p[1], cz + p[0]], [x1, y + q[1], cz + q[0]], o.wc || cl, { k: o.wk }); quad([x0, y, cz + p[0]], [x0, y, cz + q[0]], [x0, y + q[1], cz + q[0]], [x0, y + p[1], cz + p[0]], o.wc || cl, { k: o.wk }); } } } }
    // 回転体。L = [[半径, 高さ], …]（下から上へ）。o: { n 分割, k, a0, a1 度, open }
    function lathe(cx, cz, L, cl, o){ o = o || {}; const n = o.n || (near ? 48 : 24), a0 = (o.a0 || 0) * Math.PI / 180, a1 = (o.a1 === undefined ? 360 : o.a1) * Math.PI / 180; for(let j = 0; j + 1 < L.length; j++){ const [r, y] = L[j], [R, Y] = L[j + 1], q = Math.hypot(R - r, Y - y) || 1, nr = (Y - y) / q, ny = (r - R) / q;
      for(let i = 0; i < n; i++){ const a = a0 + (a1 - a0) * (i + 1) / n, b = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a), C = Math.cos(b), S = Math.sin(b), A = [c * nr, ny, s * nr], B2 = [C * nr, ny, S * nr]; quad([cx + c * r, y, cz + s * r], [cx + C * r, y, cz + S * r], [cx + C * R, Y, cz + S * R], [cx + c * R, Y, cz + s * R], cl, { k: o.k, w: o.w, n: [A, B2, B2, A] }); } } }
    // 屋上の設備（近く用だけ細かく）。P の中の箱 [x, z, w, d, h]
    function plant(L, y, cl){ for(const [x, z, w, d, h, k] of L) box(x, y, z, w, h, d, cl || [0.70, 0.71, 0.71], { k: k || (h > 2.2 ? "louver" : "metal") }); }
    /* 看板: 文字だけの板。t 文字, x,y,z 板の真ん中, w,h 大きさ, a 向き（度。0 = 南向き, 90 = 東向き, 180 = 北, 270 = 西）, o: { fg, bg（無し = 透明）, v 縦書き, glow 夜の明るさ, bold, font, pad, lh 行の割合 } */
    function sign(t, x, y, z, w, h, a, o){ B.S.push({ t, p: at([x, y, z]), a: (a || 0) + (M ? Math.atan2(M[4], M[3]) * 180 / Math.PI : 0), w, h, o: o || {} }); }
    function put(x, y, z, a, fn){ const o = M, r = (a || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), p = at([x, y, z]); M = o ? [p[0], p[1], p[2], c * o[3] - s * o[4], s * o[3] + c * o[4]] : [x, y, z, c, s]; try { fn(); } finally { M = o; } }
    // 木（簡単な形。敷地の目印になる物だけ）
    function tree(x, z, h, r, o){ o = o || {}; if(near && typeof Trees !== "undefined"){ (B.trees = B.trees || []).push({ x, z, y: o.y || 0, h, r, c: o.c, big: o.big, cone: o.cone }); return; } const y = o.y || 0, tr = near ? 6 : 4; cyl(x, y, z, 0.022 * h, h * 0.6, o.tc || "#6b5a48", { n: tr, r2: 0.012 * h }); const g = o.c || [0.30, 0.45, 0.19], cl = near ? o.cl || 6 : o.one ? 0 : 3, hs = q => { const v = Math.sin((x * 12.9 + z * 78.2 + q * 37.7)) * 43758.5; return v - Math.floor(v); };
      const blob = (X, Y, Z, R, V, c, core) => { if(near && !core) blob(X, Y, Z, R * 0.86, V * 0.86, sh(c, 0.62), 1); const n = near ? core ? 6 : 9 : 6, m = near ? core ? 4 : 6 : 3; for(let j = 0; j < m; j++) for(let i = 0; i < n; i++){ const P = (t, q) => { const a = t / n * 6.28318, e = (q / m - 0.5) * Math.PI, k = Math.cos(e); return [[X + Math.cos(a) * k * R, Y + Math.sin(e) * V, Z + Math.sin(a) * k * R], [Math.cos(a) * k, Math.sin(e) * 0.8 + 0.25, Math.sin(a) * k]]; }, A = P(i + 1, j), B2 = P(i, j), C = P(i, j + 1), D = P(i + 1, j + 1); quad(A[0], B2[0], C[0], D[0], sh(c, 0.72 + 0.4 * (j + 0.5) / m), { k: core ? "plain" : "leaf", w: core ? Z4 : [1, 0, 0, 0], n: [A[1], B2[1], C[1], D[1]] }); } };
      if(o.cone){ for(let i = 0; i < 4; i++) blob(x, y + h * (0.3 + 0.2 * i), z, r * (1 - i * 0.22), h * 0.16, g); return; }
      if(o.big && near){ blob(x, y + h * 0.66, z, r * 0.6, h * 0.24, sh(g, 0.8), 1); for(let i = 0; i < 26; i++){ const e = -0.12 + 1.1 * i / 26, a = i * 2.39996 + hs(3), k = Math.sqrt(Math.max(0, 1 - e * e)), R = r * (0.27 + 0.1 * hs(i)); blob(x + Math.cos(a) * k * (r - R), y + h * (0.6 + 0.29 * e), z + Math.sin(a) * k * (r - R), R, R * 0.72, sh(g, 0.86 + 0.3 * hs(i + 7))); } return; }   // 大きなクスノキ: 小さな葉のかたまりを、もこもこと重ねる
      blob(x, y + h * 0.7, z, r * 0.84, h * 0.28, g); for(let i = 0; i < cl; i++){ const a = i / cl * 6.283 + hs(9), d = r * (0.42 + 0.2 * hs(i)), k = 0.52 + 0.14 * hs(i + 5); blob(x + Math.cos(a) * d, y + h * (0.58 + 0.24 * hs(i + 2)), z + Math.sin(a) * d, r * k, h * 0.17, sh(g, 0.9 + 0.25 * hs(i + 7))); } }
    // 地面の高さ（建物の足元から見て）。まだ地面の表が無い時は 0
    const gy = (x, z) => { const a = ((H && H.yaw) || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), h = typeof Car === "undefined" ? NaN : Car.hAt(H.x + x * c + z * s, H.z - x * s + z * c, H.y); return h === h && Math.abs(h - H.y) < 3 ? h - H.y : 0; };
    /* ---- 敷地の地面（道・広場・競技場）。もとの地面に沿わせて、少し上に敷く ---- */
    const gp = (x, z, e) => [x, gy(x, z) + e, z];
    // 道: 折れ線 L、幅 w
    function path(L, w, cl, o){ o = o || {}; const e = (o.e || 0.06) + (near ? 0 : 0.05), Q = [], st = (o.st || 3) * (near ? 1 : 2.2); for(let i = 0; i + 1 < L.length; i++){ const a = L[i], b = L[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for(let k = i ? 1 : 0; k <= n; k++) Q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      let p = null; Q.forEach((q, i) => { const a = Q[Math.max(0, i - 2)], b = Q[Math.min(Q.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2, r = [gp(q[0] + nx, q[1] + nz, e), gp(q[0], q[1], e), gp(q[0] - nx, q[1] - nz, e)]; if(p){ quad(p[0], r[0], r[1], p[1], cl, o); quad(p[1], r[1], r[2], p[2], cl, o); } p = r; }); }
    // 面: 多角形を cell m の升に切って、地面に沿わせる
    function area2(P, cl, o){ o = o || {}; const e = (o.e || 0.04) + (near ? 0 : 0.05), c = (o.cell || 6) * (near ? 1 : 2), X = P.map(p => p[0]), Z = P.map(p => p[1]); const cut = (Q, ax, v, sg) => { const R = []; for(let i = 0; i < Q.length; i++){ const a = Q[i], b = Q[(i + 1) % Q.length], da = (a[ax] - v) * sg, db = (b[ax] - v) * sg; if(da >= 0) R.push(a); if(da * db < 0){ const t = da / (da - db); R.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return R; };
      for(let x = Math.floor(Math.min(...X) / c) * c; x < Math.max(...X); x += c){ const S1 = cut(cut(P, 0, x, 1), 0, x + c, -1); if(S1.length < 3) continue; for(let z = Math.floor(Math.min(...Z) / c) * c; z < Math.max(...Z); z += c){ const Q = cut(cut(S1, 1, z, 1), 1, z + c, -1); if(Q.length >= 3 && Math.abs(area(Q)) > 0.01) flat(Q, (a, b) => gy(a, b) + e, cl, o); } } }
    // 停まっている車（走っている車と同じ形。近く用だけ）。a = 向き（度）
    const CT = ["sedan", "kei2", "compact", "van", "kei2", "suv", "compact"], CC = ["#e8eaec", "#e9e7e1", "#c9ccd0", "#26272a", "#6b6f75", "#8a1d1d", "#1f3f78", "#dfd6c0", "#9fb7c9"];
    function car(x, z, a, dy){ if(!near) return; const h = q => { const v = Math.sin(x * 12.7 + z * 31.1 + q * 17.3) * 43758.5; return v - Math.floor(v); }; (B.cars = B.cars || []).push({ x, z, y: gy(x, z) + (dy || 0), a: a * Math.PI / 180 + (h(1) - 0.5) * 0.05, t: CT[Math.floor(h(2) * CT.length)], c: CC[Math.floor(h(3) * CC.length)] }); }
    // 水面（庭の池と水路）。川と同じ材質で描く
    function water(a, b, c, d){ (B.wet = B.wet || []).push(at(a), at(b), at(c), at(a), at(c), at(d)); }
    return { water, near, far: !near, H, gy, car, path, lay: area2, lathe, quad, tri, box, cyl, beam, flat, slab, wall, prism, rect, gable, vault, plant, sign, put, inset, arc, orient, tree, sh, col, B };
  }
  /* ---- 材質（全部の建物で 1 つ） ---- */
  function material(){
    if(mat) return mat;
    const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x101010 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uSkyTop: FACADE_UNIFORMS.uSkyTop, uSkyHor: FACADE_UNIFORMS.uSkyHor, uSkyCube: SkyEnv.U.uSkyCube, uSkyK: SkyEnv.U.uSkyK, uRoomTex: ROOM_U.uRoomTex, uRoomOn: ROOM_U.uRoomOn, uRoomGain: ROOM_U.uRoomGain, uRoomPow: ROOM_U.uRoomPow, uRoomNight: ROOM_U.uRoomNight, uRoomLod: ROOM_U.uRoomLod }); try { RoomTex.load(); } catch(e){}
      sh.vertexShader = "attribute vec4 aN; attribute vec4 aW; attribute vec4 aG; varying float vK; varying vec4 vW; varying vec4 vG; varying vec2 vC; varying vec3 vSW; varying vec3 vWN;\n" + sh.vertexShader.replace("#include <uv_vertex>", "vC = uv; vK = aN.w; vW = aW; vG = aG;")
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = aN.xyz / 127.0;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vSW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(modelMatrix) * objectNormal;");
      sh.fragmentShader = "uniform sampler2D uRoomTex; uniform float uRoomOn; uniform float uRoomGain; uniform float uRoomPow; uniform float uRoomNight; uniform float uRoomLod; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform samplerCube uSkyCube; uniform float uSkyK; varying float vK; varying vec4 vW; varying vec4 vG; varying vec2 vC; varying vec3 vSW; varying vec3 vWN;\n" + sh.fragmentShader
        .replace("void main() {", FROOM_GLSL + `
    float by2(vec2 p){ p = mod(floor(p), 2.0); return p.y * 0.75 + p.x * 0.5 - p.x * p.y; }
    float by4(vec2 p){ return by2(p * 0.5) * 0.25 + by2(p) + 0.03; }   // 遠い格子を、ざらざらの点でなく均一な網で薄くする
    float h21(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    // 窓ごとの乱数。整数だけで計算する（小数の乱数は誤差が増えて、1 つの窓の中で画素ごとに明るさが変わっていた）
    float m251(float a){ a = floor(a + 0.5); return floor(a - 251.0 * floor((a + 0.5) / 251.0) + 0.5); }
    float wh(vec2 c, vec2 s, float k){ float n = m251(c.x * 17.0 + c.y * 59.0 + s.x * 7.0 + s.y * 13.0 + k + 502.0); n = m251(n * 73.0 + m251(n * n) * 5.0 + 11.0); return m251(n * 37.0 + m251(n * n + 3.0) * 9.0 + k); }
    // むらの模様の角の値。これも整数だけで計算する（小数の乱数だと、画面によっては隣のます目と値が合わず、芝生や壁が四角います目に見えた）
    float m289(float a){ a = floor(a + 0.5); return floor(a - 289.0 * floor((a + 0.5) / 289.0) + 0.5); }
    float ih(vec2 c){ float n = m289(c.x); n = m289((n * 34.0 + 1.0) * n); n = m289(n + m289(c.y)); n = m289((n * 34.0 + 1.0) * n); return n / 288.0; }
    float vn(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(ih(i), ih(i + vec2(1, 0)), f.x), mix(ih(i + vec2(0, 1)), ih(i + vec2(1, 1)), f.x), f.y); }
    // 目地の線: x = 位置（1 = 目地の間隔）, w = 線の太さ（間隔に対する割合）
    float jla(float x, float w, float a){ float d = abs(fract(x + 0.5) - 0.5); return (1.0 - smoothstep(w * 0.5, w * 0.5 + a * 1.2, d)) * (1.0 - smoothstep(0.25, 0.7, a)); }
    float jl(float x, float w){ return jla(x, w, fwidth(x)); }
    vec3 tintC(float i){ return i < 0.5 ? vec3(0.115, 0.14, 0.15) : i < 1.5 ? vec3(0.10, 0.16, 0.22) : i < 2.5 ? vec3(0.20, 0.15, 0.10) : i < 3.5 ? vec3(0.07, 0.085, 0.10) : i < 4.5 ? vec3(0.13, 0.20, 0.185) : i < 5.5 ? vec3(0.62, 0.66, 0.67) : i < 6.5 ? vec3(0.07, 0.13, 0.24) : i < 7.5 ? vec3(0.03, 0.035, 0.04) : vec3(0.80, 0.80, 0.77); }
    vec3 frameC(float i){ return i < 0.5 ? vec3(0.17, 0.17, 0.17) : i < 1.5 ? vec3(0.60, 0.62, 0.63) : i < 2.5 ? vec3(0.86, 0.86, 0.84) : i < 3.5 ? vec3(0.06, 0.06, 0.065) : i < 4.5 ? vec3(0.27, 0.19, 0.13) : i < 5.5 ? vec3(0.20, 0.33, 0.28) : vec3(0.70, 0.63, 0.52); }
    void main() {`)
        .replace("#include <map_fragment>", "float glF = 0.0, frF = 0.0, lkF = 0.0; vec3 gEm = vec3(0.0); float mirK = 0.0; vec3 mirT = vec3(1.0);")
        .replace("#include <color_fragment>", `
      vec3 bc = vColor; float kd = floor(vK + 0.5); vec3 wn = normalize(vWN); vec2 tg = normalize(vec2(-wn.z, wn.x) + vec2(1e-6, 0.0)); bool upr = abs(wn.y) < 0.75;
      float al = upr ? dot(vSW.xz, tg) : vSW.x, hv = upr ? vSW.y : vSW.z, dist = length(vSW - cameraPosition), nr = 1.0 - smoothstep(45.0, 130.0, dist);
      vec4 G = floor(vG + 0.5); float farW = step(127.5, G.z); float use = mod(G.z, 128.0);
      // 壁の材質（下を向いた面は、地面からの照り返しの分だけ明るく）
      if(wn.y < -0.5) bc *= 2.1;
      { float a = vn(vec2(al, hv) * 0.23 + 7.1), b = vn(vec2(al, hv) * 1.9); float mot = 1.0 + (a - 0.5) * 0.07 + (b - 0.5) * 0.035 * nr;
        if(kd < 0.5) bc *= mot;
        else if(kd < 1.5){ vec2 t = vec2(al / 0.10, hv / 0.055); float j = max(jl(t.x, 0.10), jl(t.y, 0.13)); bc *= mot * (1.0 + (h21(floor(t)) - 0.5) * 0.12 * (1.0 - smoothstep(0.2, 0.6, fwidth(t.y))) - j * 0.14); }
        else if(kd < 2.5){ vec2 t = vec2(al / 1.8, hv / 0.9); float j = max(jl(t.x, 0.010), jl(t.y, 0.018)); vec2 q = abs(fract(t * vec2(3.0, 2.0)) - 0.5) * vec2(0.6, 0.45); bc *= mot * (1.0 - j * 0.12 + (b - 0.5) * 0.06) * (1.0 - 0.35 * (1.0 - smoothstep(0.010, 0.022, length(q))) * nr); }
        else if(kd < 3.5){ float x = al / 0.45; bc *= (1.0 + (a - 0.5) * 0.04) * (1.0 - jl(x, 0.045) * 0.30 + jl(x + 0.07, 0.05) * 0.10); }
        else if(kd < 4.5 || kd > 16.5 && kd < 17.5){ vec2 t = vec2(al, hv) / max(vW.xy * 10.0, vec2(0.05)); float j = max(jl(t.x, 0.016 / max(vW.x * 10.0, 0.05)), jl(t.y, 0.016 / max(vW.y * 10.0, 0.05))); bc *= mot * (1.0 + (h21(floor(t)) - 0.5) * (kd > 5.0 ? 0.07 : 0.04)) * (1.0 - j * 0.11); if(kd > 5.0) bc *= 1.0 + (h21(floor(vec2(al, hv) * 90.0)) - 0.5) * 0.08 * nr; }
        else if(kd < 5.5){ vec2 t = vec2(al / 0.22, hv / 0.075); float ax = fwidth(t.x), ay = fwidth(t.y); t.x += 0.5 * mod(floor(t.y), 2.0); float j = max(jla(t.x, 0.05, ax) * (1.0 - smoothstep(0.15, 0.4, ay)), jl(t.y, 0.14)); bc *= mot * (1.0 + (h21(floor(t)) - 0.5) * 0.30 * (1.0 - smoothstep(0.2, 0.7, fwidth(t.y)))); bc = mix(bc, vec3(0.62, 0.60, 0.56), j * 0.45); }
        else if(kd < 6.5){ float p = max(vW.x * 2.0, 0.05), x = hv / p, f = fract(x), w = fwidth(x); bc *= mix(0.55 + 0.55 * smoothstep(0.05, 0.6, f), 0.86, smoothstep(0.25, 0.7, w)); }
        else if(kd < 7.5){ float p = max(vW.x * 2.0, 0.05), x = al / p, f = abs(fract(x) - 0.5) * 2.0, w = fwidth(x); bc *= mix(0.62 + 0.42 * smoothstep(0.15, 0.55, f), 0.86, smoothstep(0.25, 0.7, w)); }
        else if(kd < 8.5) bc *= (0.92 + 0.16 * vn(vSW.xz * 0.35)) * (1.0 + (vn(vSW.xz * 3.1) - 0.5) * 0.10 * nr) * (1.0 - 0.10 * max(jl(vSW.x / 3.0, 0.01), jl(vSW.z / 3.0, 0.01)));
        else if(kd > 9.5 && kd < 10.5) lkF = 1.0;
        else if(kd > 10.5 && kd < 11.5){ float p = max(vW.x * 2.0, 0.04), x = al / p, w = max(fwidth(x), 1e-4), f = abs(fract(x) - 0.5) * 2.0; float cv = mix(clamp((vW.y - f) / w + 0.5, 0.0, 1.0), vW.y, smoothstep(0.24, 0.42, w)); if(by4(gl_FragCoord.xy) > cv) discard; }
        else if(kd > 11.5 && kd < 12.5){ vec2 t = vec2(al, hv) / 0.12; float w = max(max(fwidth(t.x), fwidth(t.y)), 1e-4); vec2 f = abs(fract(t) - 0.5) * 2.0, c = clamp((f - 0.62) / w + 0.5, 0.0, 1.0); float cv = mix(max(c.x, c.y), 0.6, smoothstep(0.22, 0.4, w)); if(by4(gl_FragCoord.xy) > cv) discard; }
        else if(kd > 12.5 && kd < 13.5) bc *= (0.84 + 0.20 * vn(vSW.xz * 5.0 + vSW.y * 4.0) + (vn(vSW.xz * vec2(31.0, 27.0) + vSW.y * 19.0) - 0.5) * 0.5 * (1.0 - smoothstep(6.0, 28.0, dist)) + 0.06) * (0.88 + 0.24 * vn(vSW.xz * 0.7 + vSW.y));
        else if(kd > 13.5 && kd < 14.5){ vec2 hd = normalize(abs(wn.x) + abs(wn.z) > 0.02 ? vec2(-wn.z, wn.x) : vec2(1.0, 0.0)); float x = dot(vSW.xz, hd) / 0.45; bc *= (1.0 + (a - 0.5) * 0.06) * (1.0 - jl(x, 0.09) * 0.32 + jl(x + 0.12, 0.08) * 0.14); }
        else if(kd > 14.5 && kd < 15.5){ vec2 hd = normalize(abs(wn.x) + abs(wn.z) > 0.02 ? vec2(-wn.z, wn.x) : vec2(1.0, 0.0)); float x = dot(vSW.xz, hd) / 0.27, y = vSW.y / max(length(wn.xz), 0.1) / 0.24, w = fwidth(x); bc *= mix(0.62 + 0.62 * sqrt(max(0.0, 1.0 - pow(abs(fract(x) - 0.5) * 2.0, 2.0))), 1.0, smoothstep(0.3, 0.8, w)) * (1.0 - jl(y, 0.16) * 0.28); }
        else if(kd > 17.5 && kd < 18.5) bc *= (0.88 + 0.24 * vn(vSW.xz * 0.33)) * (1.0 + (vn(vSW.xz * 2.3) - 0.5) * 0.10) * (1.0 + (h21(floor(vSW.xz * 45.0)) - 0.5) * 0.20 * nr);   // アスファルト
        else if(kd > 18.5 && kd < 19.5){ vec2 q = vec2(vSW.x + vSW.z * 0.7, vSW.y - vSW.z * 0.6), q2 = vec2(vSW.z - vSW.y * 0.8, vSW.x * 0.9 + vSW.y * 0.5); float a = vn(q * 2.3), b = vn(q2 * 7.0 + 3.1), c = smoothstep(0.30, 0.72, vn(q * 19.0) * 0.55 + vn(q2 * 27.0) * 0.45); bc *= 0.62 + 0.26 * a + 0.22 * b + nr * (c - 0.5) * 0.62; }   /* 生け垣・刈り込み: 細かい葉の明暗 */
        else if(kd > 19.5 && kd < 20.5){ vec2 p = vec2(al, hv) / vec2(0.95, 0.72), c0 = floor(p); float d1 = 9.0, d2 = 9.0, id = 0.0; for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ vec2 g = c0 + vec2(float(i), float(j)); float h1 = ih(g), h2 = ih(g + 57.0); float d = length(g + 0.5 + 0.72 * (vec2(h1, h2) - 0.5) - p); if(d < d1){ d2 = d1; d1 = d; id = h1; } else if(d < d2) d2 = d; }
          bc *= (0.80 + 0.36 * id) * mix(1.0, mix(0.34, 1.0, smoothstep(0.02, 0.13, d2 - d1)) * (1.06 - 0.22 * d1), nr) * (0.92 + 0.16 * vn(p * 7.0)); }   // 野面積みの石垣（自然の石）
        else if(kd > 15.5 && kd < 16.5){ float x = hv / 0.15; bc *= (0.90 + 0.2 * vn(vec2(al * 0.6, hv * 14.0))) * (1.0 - jl(x, 0.07) * 0.35) * (1.0 + (h21(vec2(floor(x), 3.0)) - 0.5) * 0.12); }
        if(upr && kd != 9.0 && kd != 10.0){ float st = vn(vec2(al * 1.7, hv * 0.10)); bc *= 1.0 - 0.07 * smoothstep(0.55, 0.95, st); } }   // 雨だれ
      // ガラス
      vec2 fr = fract(vC), cell = floor(vC + vec2(1e-4)); float inW = 0.0;
      if(kd > 8.5 && kd < 9.5) inW = 1.0;
      else if(farW > 0.5){ vec2 aa = max(fwidth(vC), vec2(1e-4)); float ax = smoothstep(vW.x - aa.x * 0.5, vW.x + aa.x * 0.5, fr.x) * (1.0 - smoothstep(vW.y - aa.x * 0.5, vW.y + aa.x * 0.5, fr.x)); if(vW.x < 0.01 && vW.y > 0.99) ax = 1.0;
        inW = ax * smoothstep(vW.z - aa.y * 0.5, vW.z + aa.y * 0.5, fr.y) * (1.0 - smoothstep(vW.w - aa.y * 0.5, vW.w + aa.y * 0.5, fr.y)); float av = max(vW.y - vW.x, 0.0) * max(vW.w - vW.z, 0.0); inW = mix(inW, av, smoothstep(0.5, 1.4, max(aa.x, aa.y))); }
      if(inW > 0.003){
        float ti = mod(G.x, 16.0), fi = floor(G.x / 16.0), mu = mod(G.y, 16.0), tr = floor(G.y / 16.0) / 15.0; vec2 q = farW > 0.5 ? (fr - vW.xz) / max(vW.yw - vW.xz, vec2(0.01)) : fr;
        vec3 tc = tintC(ti); float hn = wh(cell, seedOf(), 0.0), hh = (hn + 0.5) / 252.0, r2 = m251(hn * 89.0 + 31.0) / 251.0, r3 = m251(hn * 157.0 + 7.0) / 251.0;
        vec3 gc = tc * (0.75 + 0.5 * r2); float cur = use > 0.5 && use < 1.5 ? step(0.45, r3) : step(0.80, r3) * (1.0 - step(1.5, use)); if(ti > 4.5 && ti < 5.5 || ti > 7.5) cur = 0.0;
        gc = mix(gc, vec3(0.66, 0.65, 0.61) * (0.8 + 0.3 * r2), cur * (use > 0.5 && use < 1.5 ? 0.55 : 0.45) * step(1.0 - 0.9 * r2, q.y));
        gc *= farW > 0.5 ? mix(0.62, 1.0, smoothstep(1.0, 0.72, q.y)) : 1.0;   // 遠く用: 窓の奥行きの影
        float litR = step(wh(cell, seedOf(), 83.0) / 251.0 + 0.002, G.w / 255.0) * step(use, 3.5);
        vec3 lc = use > 0.5 && use < 1.5 ? mix(vec3(1.0, 0.78, 0.52), vec3(1.0, 0.93, 0.80), r2) : use > 1.5 ? vec3(1.0, 0.95, 0.86) : mix(vec3(0.92, 0.97, 1.0), vec3(1.0, 0.95, 0.84), step(0.7, r2));
        gEm = lc * litR * uRoomNight * (0.34 + 0.30 * r3) * (0.75 + 0.35 * q.y);
        if(farW < 0.5 && ti < 4.5 + 3.0 * step(5.5, ti) && use < 3.5){   // 近く: ガラスの奥の部屋
          vec3 dq1 = (vec4(-dFdx(vViewPosition), 0.0) * viewMatrix).xyz, dq2 = (vec4(-dFdy(vViewPosition), 0.0) * viewMatrix).xyz; vec2 du1 = dFdx(vC), du2 = dFdy(vC); vec3 Vw = normalize(vSW - cameraPosition), fn = dot(wn, Vw) > 0.0 ? -wn : wn; vec3 p2p = cross(dq2, fn), p1p = cross(fn, dq1); float det = dot(dq1, p2p); float nw = 1.0 - smoothstep(0.10, 0.30, max(abs(du1.y) + abs(du2.y), abs(du1.x) + abs(du2.x)));
          if(abs(det) > 1e-10 && nw > 0.0){ vec3 gU = (p2p * du1.x + p1p * du2.x) / det, gV = (p2p * du1.y + p1p * du2.y) / det; float vin = max(dot(Vw, -fn), 0.08); vec2 shv = vec2(dot(Vw, gU), dot(Vw, gV)) / vin; float face, dk, cf, rid = use < 0.5 ? (r2 < 0.5 ? 4.0 : r2 < 0.72 ? 5.0 : r2 < 0.88 ? 6.0 : 7.0) : use < 1.5 ? floor(r2 * 3.99) : use < 2.5 ? (r2 < 0.3 ? 8.0 : r2 < 0.55 ? 9.0 : 10.0) : 11.0;
            vec3 ic = fRoom(fr, shv, use > 1.5 ? 7.0 : 4.5, hh, 2.0, rid, face, dk, cf); vec3 tn = mix(vec3(1.0), tc / max(max(tc.r, tc.g), tc.b), 0.55); vec3 room = ic * dk * tn; float bl = cur * step(1.0 - 0.9 * r2, fr.y); room = mix(room, vec3(0.70, 0.68, 0.63) * (0.92 + 0.08 * step(0.5, fract(fr.y * 40.0))), bl);
            float lit = mix(1.0, max(litR, 0.05), step(0.5, uRoomNight)); gEm = mix(gEm, room * uRoomGain * lit * (1.0 - bl * 0.6) * (ti > 2.5 && ti < 3.5 || ti > 6.5 ? 0.45 : 1.0), nw); gc = mix(gc, room * 0.22 + tc * 0.35, nw * 0.85); } }
        // 枠
        float fw = 0.0; { vec2 aa = max(fwidth(q), vec2(1e-4)); float cx = mu > 0.5 ? abs(fract(q.x * mu + 0.5) - 0.5) / mu : 1.0; if(vW.x < 0.01 && vW.y > 0.99 && mu > 0.5) cx = abs(fract(q.x * mu + 0.5) - 0.5) / mu; float fine = 1.0 - smoothstep(0.10, 0.4, aa.x * max(mu, 1.0));
          if(mu > 0.5) fw = max(fw, (1.0 - smoothstep(0.018, 0.018 + aa.x * 1.3, cx)) * fine); if(tr > 0.03) fw = max(fw, (1.0 - smoothstep(0.014, 0.014 + aa.y * 1.3, abs(q.y - tr))) * (1.0 - smoothstep(0.10, 0.4, aa.y))); float ey = min(q.y, 1.0 - q.y); fw = max(fw, (1.0 - smoothstep(0.018, 0.018 + aa.y * 1.3, ey)) * (1.0 - smoothstep(0.08, 0.3, aa.y))); }
        { vec2 ed = min(q, 1.0 - q); gc = mix(gc, frameC(fi) * (min(ed.x, ed.y) < 0.03 ? 0.62 : 1.0), fw); } gEm *= 1.0 - fw; frF = fw; bc = mix(bc, gc, inW); glF = inW * (1.0 - fw); mirK = ti > 0.5 && ti < 1.5 || ti > 5.5 && ti < 6.5 ? 0.34 : ti > 1.5 && ti < 2.5 || ti > 3.5 && ti < 4.5 ? 0.22 : 0.0; if(ti > 4.5 && ti < 5.5 || ti > 7.5) glF *= 0.35; mirT = mix(vec3(1.0), tc / max(max(tc.r, tc.g), tc.b), 0.45 * step(0.1, mirK)); }
      if(upr) bc *= mix(0.80, 1.0, smoothstep(0.0, 1.6, vSW.y - baseY()));   // 足元は空が見えにくく暗い
      bc = mix(vec3(dot(bc, vec3(0.30, 0.59, 0.11))), bc, mix(0.66, 0.85, lkF));   // 画面全体の色調整で色が濃くなる分を、先に薄めておく
      diffuseColor.rgb = bc;`)
        .replace("#include <envmap_fragment>", `
      { vec3 vd = normalize(vViewPosition), rv = reflect(-vd, normal), rw = inverseTransformDirection(rv, viewMatrix); vec3 sky = mix(uSkyHor, uSkyTop, clamp(rw.y, 0.0, 1.0)); if(uSkyK > 0.5) sky = textureCube(uSkyCube, vec3(rw.x, max(rw.y, 0.03), rw.z), 1.0).rgb; sky = mix(mix(vec3(0.40, 0.42, 0.44), uSkyHor * 0.7, 0.3) * mix(1.0, 0.25, uRoomNight), sky, smoothstep(-0.30, 0.03, rw.y)) * mirT; sky = mix(vec3(dot(sky, vec3(0.30, 0.59, 0.11))), sky, 0.62);
        float fres = 0.10 + 0.70 * pow(1.0 - clamp(dot(vd, normal), 0.0, 1.0), 3.5); outgoingLight = mix(outgoingLight, sky, clamp(glF * (fres + mirK), 0.0, 0.92)) + gEm * inW; outgoingLight = mix(outgoingLight, bc * mix(0.95, 1.05, uRoomNight), lkF);
        if(uRoomNight > 0.01 && vMO.x > 1503.5 && vMO.x < 1505.5 && vMO.z > 34.0 && vMO.z < 36.0) outgoingLight += bc * vec3(1.0, 0.97, 0.90) * uRoomNight * 0.95 * clamp(1.0 - (vSW.y - 14.0) / 34.0, 0.35, 1.0);   /* 岡山城の天守のライトアップ（前の写真の壁と同じ） */ }`);
      // 建物の基準（乱数の種と足元の高さ）は頂点から渡さず、行列の位置を使う
      sh.vertexShader = "varying vec3 vMO;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vMO = modelMatrix[3].xyz;");
      sh.fragmentShader = "varying vec3 vMO;\n#define seedOf() mod(floor(vMO.xz + 0.25), 97.0)\n#define baseY() vMO.y\n" + sh.fragmentShader;
    };
    m.customProgramCacheKey = () => "lmk14"; m.extensions = { derivatives: true };
    m.defaultAttributeValues = Object.assign({}, m.defaultAttributeValues); m.name = "lmk"; mat = m; return m;
  }
  /* ---- 看板の絵 ---- */
  function signMesh(L, b){
    if(!L.length || typeof document === "undefined") return null; const PX = 1024; let x = 0, y = 0, rh = 0; const R = [];
    const max = Math.max(...L.map(s => Math.max(s.w, s.h))), k = Math.min(90, 1000 / max, Math.sqrt(PX * PX * 0.7 / L.reduce((a, s) => a + s.w * s.h, 0)));
    const O = L.map((s, i) => [i, s]).sort((a, c) => c[1].h - a[1].h); for(const [i, s] of O){ const w = Math.max(8, Math.ceil(s.w * k)), h = Math.max(8, Math.ceil(s.h * k)); if(x + w + 2 > PX){ x = 0; y += rh + 2; rh = 0; } R[i] = [x, y, w, h]; x += w + 2; rh = Math.max(rh, h); } const Hh = Math.min(2048, Math.pow(2, Math.ceil(Math.log2(Math.max(16, y + rh))))), c = document.createElement("canvas"); c.width = PX; c.height = Hh; const g = c.getContext("2d");
    const P = [], U = [], N = [], I = [];
    L.forEach((s, i) => { const [x, y, w, h] = R[i], o = s.o; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if(o.bg){ g.fillStyle = o.bg; g.fillRect(x, y, w, h); } if(o.line){ g.fillStyle = o.line; g.fillRect(x, y + h * 0.86, w, h * 0.14); } if(o.edge){ g.strokeStyle = o.edge; g.lineWidth = Math.max(2, h * 0.05); g.strokeRect(x + 1, y + 1, w - 2, h - 2); }
      g.fillStyle = o.fg || "#222"; g.textAlign = "center"; g.textBaseline = "middle"; const F = z => (o.bold === false ? "500 " : "700 ") + z + "px " + (o.serif ? "\"Hiragino Mincho ProN\",\"Yu Mincho\",serif" : "\"Hiragino Sans\",\"Yu Gothic\",\"Noto Sans JP\",sans-serif"), pad = 1 - (o.pad === undefined ? 0.12 : o.pad);
      if(o.v){ const T = [...s.t], z = Math.min(w * pad, h * pad / T.length); g.font = F(z); T.forEach((t, j) => { if(t === "ー"){ g.save(); g.translate(x + w / 2, y + h / 2 + (j - (T.length - 1) / 2) * z); g.rotate(Math.PI / 2); g.fillText(t, 0, 0); g.restore(); } else g.fillText(t, x + w / 2, y + h / 2 + (j - (T.length - 1) / 2) * z); }); }
      else { const T = s.t.split("\n"), z = h * pad / T.length * (o.lh || 0.92); T.forEach((t, j) => { let q = z; g.font = F(q); const tw = g.measureText(t).width; if(tw > w * pad){ q = q * w * pad / tw; g.font = F(q); } g.fillText(t, x + w / 2, y + h * (0.5 + (j - (T.length - 1) / 2) * pad / T.length)); }); } g.restore();
      const a = s.a * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), n = P.length / 3, V = (i, j) => { P.push(s.p[0] + i * s.w / 2 * ca + 0.02 * sa, s.p[1] + j * s.h / 2, s.p[2] - i * s.w / 2 * sa + 0.02 * ca); N.push(sa, 0, ca); U.push((x + (i + 1) / 2 * w) / PX, 1 - (y + (1 - j) / 2 * h) / Hh); }; V(-1, -1); V(1, -1); V(1, 1); V(-1, 1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N), 3)); geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(U), 2)); geo.setIndex(I);
    const m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.08, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); const q = new THREE.Mesh(geo, m); q.onBeforeRender = () => { m.emissiveIntensity = 0.06 + 0.62 * (Env.NIGHT_U.value || 0); }; q.renderOrder = 1; q.userData.own = [t, m]; q.receiveShadow = true; return place(q, b, "lmsign"); }
  function place(m, b, name){ m.position.set(b.x, b.y, b.z); m.rotation.y = (b.yaw || 0) * Math.PI / 180; m.matrixAutoUpdate = false; m.updateMatrix(); m.name = name; m.userData.lm = b.id; return m; }
  function geom(B){ const g = new THREE.BufferGeometry(), n = B.n; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(B.P), 3)); const i8 = new Int8Array(n * 4), u8 = a => { const r = new Uint8Array(n * 4); for(let i = 0; i < n * 4; i++) r[i] = Math.max(0, Math.min(255, Math.round(a[i]))); return r; }; for(let i = 0; i < n * 4; i++) i8[i] = Math.round(B.N[i]);
    g.setAttribute("aN", new THREE.BufferAttribute(i8, 4)); const ib = new THREE.InterleavedBuffer(u8(B.C), 4); g.setAttribute("color", new THREE.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(B.U), 2)); g.setAttribute("aW", new THREE.BufferAttribute(u8(B.W), 4, true)); g.setAttribute("aG", new THREE.BufferAttribute(u8(B.G), 4)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(B.I) : new Uint16Array(B.I), 1)); g.computeBoundingSphere(); return g; }
  /* 停まっている車: 全部の建物の分を、種類ごとに 2 つ（近い車の細かい形・遠い車の粗い形）の InstancedMesh で描く。カメラに近い順に、細かい形は 35m まで 12 台、粗い形は 150m まで 70 台 */
  let carMat = null, carAt = null; const carM = {}, CN = [70, 12];
  function carMesh(t, l){ const k = t + l; if(carM[k]) return carM[k]; if(!carMat) carMat = Veh.makeMat({ snow: true }); const g = Veh.ai(t, l); g.setAttribute("aBrake", new THREE.InstancedBufferAttribute(new Float32Array(CN[l]), 1)); const m = new THREE.InstancedMesh(g, carMat, CN[l]); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.visible = false; m.castShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = "lmcar"; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return carM[k] = m; }
  // 車の列を世界の座標にして覚え、通り抜けられないようにする（建物ごとに 1 回）
  function carList(b, L){ if(b.cars) return b.cars; const r = (b.yaw || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), v = new THREE.Vector3(); return b.cars = L.map(o => { const x = b.x + o.x * c + o.z * s, z = b.z - o.x * s + o.z * c, y = b.y + o.y; Car.addBlock(x, z, 1, y - 0.3, y + 1.6); return { x, z, t: o.t, c: new THREE.Color(o.c), m: new THREE.Matrix4().compose(v.set(x, y, z), q.setFromAxisAngle(up, r + o.a), one) }; }); }
  function carTick(c, force){ if(typeof Veh === "undefined" || !force && carAt && Math.hypot(carAt.x - c.x, carAt.z - c.z) < 4) return; const A = []; for(const e of live.values()) if(e.near && e.b.cars) for(const o of e.b.cars){ const d = (o.x - c.x) ** 2 + (o.z - c.z) ** 2; if(d < 22500) A.push([d, o]); }
    A.sort((p, q) => p[0] - q[0]); const want = {}; let n1 = 0, n0 = 0; for(const [d, o] of A){ const l = d < 1225 && n1 < CN[1] ? 1 : 0; if(l) n1++; else if(++n0 > CN[0]) break; (want[o.t + l] = want[o.t + l] || []).push(o); }
    let made = 0, miss = 0; for(const k in want){ if(carM[k]) continue; if(made++){ miss = 1; continue; } timed(() => carMesh(k.slice(0, -1), +k.slice(-1))); }   // 形は 1 回に 1 つだけ作る（引っかからないように）
    for(const k in carM){ const m = carM[k], L = want[k] || []; L.forEach((o, i) => { m.setMatrixAt(i, o.m); m.setColorAt(i, o.c); }); m.count = L.length; m.visible = L.length > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } carAt = miss ? null : { x: c.x, z: c.z }; }
  // 1 棟を作る。lod 0 = 遠く用、1 = 近く用
  function build(b, lod){ const d = defs.get(b.id); if(!d) return []; const K = Kit(lod, b); d.make(K, b);
    // cap: 消した棟と壁を分け合っていた、となりの建物の開いた所をふさぐ壁 [ax, az, bx, bz, y0, y1]（世界の座標）
    if(b.cap){ const a = (b.yaw || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), L = (x, z) => [(x - b.x) * c - (z - b.z) * s, (x - b.x) * s + (z - b.z) * c]; for(const [x0, z0, x1, z1, y0, y1] of b.cap){ const p = L(x0, z0), q = L(x1, z1), w = { c: "#aaa69c", k: "panel", pw: 3, ph: 1.5 }; K.wall(...p, ...q, y0 - b.y, y1 - b.y, w); K.wall(...q, ...p, y0 - b.y, y1 - b.y, w); } } const out = []; if(K.B.n){ const m = place(new THREE.Mesh(geom(K.B), material()), b, lod ? "lmnear" : "lmfar"); m.castShadow = m.receiveShadow = true; m.userData.tris = K.B.I.length / 3; out.push(m); } if(lod || d.farSign){ const s = signMesh(lod ? K.B.S : K.B.S.filter(q => q.o.big), b); if(s) out.push(s); }
    if(K.B.wet && S._waterMat){ const w = K.B.wet, n = w.length, P = new Float32Array(n * 3), U = new Float32Array(n * 2), Q = new Float32Array(n * 3); w.forEach((p, i) => { P.set(p, i * 3); U[i * 2] = (b.x + p[0]) / 18; U[i * 2 + 1] = (b.z + p[2]) / 18; Q[i * 3 + 1] = 1; }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2)); g.setAttribute("normal", new THREE.BufferAttribute(Q, 3)); g.computeBoundingSphere(); const m = place(new THREE.Mesh(g, S._waterMat), b, "lmwater"); m.receiveShadow = true; out.push(m); } if(lod && K.B.cars) out.cars = K.B.cars; if(lod && K.B.trees) out.trees = K.B.trees; return out; }
  /* 木（近く用）: 街路樹と同じ葉の絵と形を使う（v408。前は 15cm の升で穴をあけた塊で、大きな木が網のように見えた）。近くの建物の分をまとめて 1 組の InstancedMesh にするので、描く命令は、街じゅうの建物を合わせて形 2〜3 種 × (葉・幹) まで */
  let treeM = [], treeDirty = false;
  function treeSync(){ if(!treeDirty || typeof Trees === "undefined") return; treeDirty = false; for(const m of treeM){ scene.remove(m); m.dispose(); } treeM = []; const L = [];
    for(const e of live.values()){ if(!e.near || !e.near.trees) continue; const b = e.b, a = (b.yaw || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      for(const t of e.near.trees){ const h = q => { const v = Math.sin(t.x * 12.9 + t.z * 78.2 + q * 37.7) * 43758.5; return v - Math.floor(v); }, g = t.c || [0.30, 0.45, 0.19], q = 0.9 + 0.18 * h(4), col = [[0.30, 0.95], [0.45, 1.0], [0.19, 0.86]].map(([d, k], i) => k * q * Math.pow(g[i] / d, 0.6)), P = { x: b.x + t.x * c + t.z * s, z: b.z - t.x * s + t.z * c, y: b.y + t.y - 0.05, k: 1, col };
        const shape = t.cone ? 1 : t.r / t.h > 0.36 ? 2 : 0; if(t.big) for(let i = 0; i < 3; i++) L.push({ ...P, h: t.h * (1 - 0.09 * i), R: t.r * (0.94 - 0.1 * i), shape: 2, rot: (h(3) + i * 0.37) * 6.283, col: col.map(v => v * (1 - 0.1 * i)) }); else L.push({ ...P, h: t.h, R: t.r, shape, rot: h(3) * 6.283 }); } }
    if(L.length) Trees.inst(L).forEach((m, i) => { m.name = "lmveg"; if(i % 2) m.castShadow = false; treeM.push(m); scene.add(m); });   /* 幹の影は省く（描く命令を減らす） */ st.trees = L.length; }
  /* ---- 一覧の読み込み・もとの箱を消す ---- */
  function init(){ if(!on) return Promise.resolve(); if(ready) return ready; return ready = getJSON("data/lm.json").then(j => { unpack(j); }).catch(e => { console.warn("lm", e); J = null; }); }
  function unpack(j){ J = j; byTile = new Map(); if(LmKit.big) for(const b of J.b) if(b.sh && !defs.has(b.id)) LmKit.big.def(b.id); J.L = J.b.filter(b => defs.has(b.id)); for(const b of J.L){ const t = Math.floor(b.x / 800) + "_" + Math.floor(b.z / 800); b.t = t; (byTile.get(t) || byTile.set(t, []).get(t)).push(b); } }
  function apply(c, q){ if(!J) return false; const L = J.kill[c.file + ":" + c.pos]; if(!L) return false; const nt = (c.count / 3) | 0; if(L === 1){ st.kill += nt; return true; } let t = 0; for(const d of L){ t += d; const b = t * 9; for(let k = 3; k < 9; k++) q[b + k] = q[b + (k % 3)]; } st.kill += L.length; return false; }
  // 地面の高さに合わせる（1 回だけ）。b.r = 高さを見る点（入口の前）
  function seat(b){ if(b.g) return; b.g = 1; if(b.fix) return; try { const p = b.r || [b.x, b.z], y = Car.hAt(p[0], p[1], b.y + 1); if(Number.isFinite(y) && Math.abs(y - b.y) < 1.2) b.y = y; } catch(e){} }
  const live = new Map(), now = () => performance.now(); let last = 0;
  const free = (L, k) => { if(L.trees) treeDirty = true; for(const m of L){ k.remove(m); if(m.userData.tris) st.tris -= m.userData.tris; m.geometry.dispose(); if(m.userData.own) for(const o of m.userData.own) o.dispose(); } };
  function add(L, k){ for(const m of L){ if(m.userData.tris) st.tris += m.userData.tris; k.add(m); } }
  function timed(f){ const t = now(), r = f(), d = now() - t; st.ms += d; if(d > st.max) st.max = d; return r; }
  function addTile(t){ if(!J) return; for(const b of byTile.get(t) || []){ if(live.has(b.id)) continue; seat(b); try { const L = timed(() => build(b, 0)); live.set(b.id, { b, far: L, near: null }); add(L, world); st.far++; } catch(e){ console.warn("lm far", b.id, e); } } }
  function dropTile(t){ if(!J) return; for(const b of byTile.get(t) || []){ const e = live.get(b.id); if(!e) continue; free(e.far, world); if(e.near){ free(e.near, scene); st.near--; } live.delete(b.id); st.far--; } }
  // 毎フレーム: 0.25 秒ごとに、近い順に 1 棟だけ近く用を作る・遠い物を戻す
  function tick(c){ if(!J || !live.size) return; const t = now(); if(t - last < 250) return; last = t; let best = null, bd = NEAR; for(const e of live.values()){ const b = e.b, d = Math.max(0, Math.hypot(c.x - b.x, c.z - b.z) - (b.rad || 40)); if(e.near && d > KEEP){ free(e.near, scene); e.near = null; st.near--; for(const m of e.far) m.visible = true; } else if(!e.near && d < bd){ bd = d; best = e; } }
    if(best){ try { best.near = timed(() => build(best.b, 1)); add(best.near, scene); st.near++; for(const m of best.far) m.visible = false; if(best.near.cars) carList(best.b, best.near.cars); if(best.near.trees) treeDirty = true; } catch(e){ console.warn("lm near", best.b.id, e); best.near = []; } } treeSync(); carTick(c, !!best); }
  // x,z が作り直した建物（まわり m まで）に掛かるか。看板・ベランダなどを、消した箱の壁に付けないように
  function at(x, z, m, sg){ if(!J) return false; if(sg && J.off) for(let i = 0; i < J.off.length; i += 2) if(Math.abs(J.off[i] - x) < 0.12 && Math.abs(J.off[i + 1] - z) < 0.12) return true;   /* 付いていた壁が消えた店先・看板 */ for(const b of J.L){ if(sg && b.sg) continue;   /* sg: 1 階の本物の店の看板を残す建物 */ if(Math.hypot(x - b.x, z - b.z) > (b.rad || 40) + 30) continue; for(const P of b.poly || []) if(inP(P, x, z) || m > 0 && edge(P, x, z) < m) return true; } return false; }
  // 敷地の中で、街の小物（自販機・のぼり・郵便ポストなど）を置かない所（no = 建物から見た多角形）
  function no(x, z){ if(!J) return false; for(const b of J.L){ if(!b.no || Math.hypot(x - b.x, z - b.z) > (b.rad || 40) + 30) continue; const a = (b.yaw || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = x - b.x, dz = z - b.z; if(b.no.some(P => inP(P, dx * c - dz * s, dx * s + dz * c))) return true; } return false; }
  /* 歩ける所: 建物の下を通れるようにした所（op = 建物から見た多角形）の升を開け、新しく足した所（bk = [多角形, 高さ]）は通れなくする。d = scene.json の drive */
  function walk(d){ if(!J || !Car.openCells) return; const L = []; let nb = 0; for(const b of J.L){ if(!b.op && !b.bk) continue; const a = (b.yaw || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), W = P => P.map(([x, z]) => [b.x + x * c + z * s, b.z - x * s + z * c]);
      const each = (P, f) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for(const [x, z] of P){ x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } for(let j = Math.floor((z0 - d.z0) / d.bstep); j <= (z1 - d.z0) / d.bstep; j++) for(let i = Math.floor((x0 - d.x0) / d.bstep); i <= (x1 - d.x0) / d.bstep; i++){ const x = d.x0 + (i + 0.5) * d.bstep, z = d.z0 + (j + 0.5) * d.bstep; if(inP(P, x, z)) f(i, j, x, z); } };
      const Q = (b.bk || []).map(q => W(q[0])); for(const P of b.op || []) each(W(P), (i, j, x, z) => { if(!Q.some(q => inP(q, x, z))) L.push(j, i, 1); });   /* 新しい壁の中は、元の「建物」のまま残す */ for(const [P, h, lo] of b.bk || []) each(W(P), (i, j, x, z) => { Car.addBlock(x, z, 0, b.y - (lo || 0.5), b.y + h); nb++; }); }
    st.open = Car.openCells(L); st.block = nb; }
  // 測量の地面が大きくくぼんでいる敷地（lv: [範囲, 高さ m]）を、まわりの高さまで上げる。3 つ目が 1 なら、盛り上がりも削って平らにする（西手櫓の石垣の前の駐車場）。見える地面（step ごとの点）と、歩く・走る格子（升の真ん中）の両方
  function level(g, H, cell){ if(!J || !g || !H) return 0; let n = 0; const e = cell ? 0.5 : 0; for(const L of J.L.flatMap(b => !b.lv ? [] : typeof b.lv[1] === "number" ? [b.lv] : b.lv)){ const [P, y, cut] = L, h = Math.round(y * 100), X = P.map(p => p[0]), Z = P.map(p => p[1]);
      for(let j = Math.floor((Math.min(...Z) - g.z0) / g.step); j <= (Math.max(...Z) - g.z0) / g.step; j++) for(let i = Math.floor((Math.min(...X) - g.x0) / g.step); i <= (Math.max(...X) - g.x0) / g.step; i++){ const k = j * g.nx + i; if((cut ? Math.abs(H[k] - h) > 12 : H[k] < h - 12) && inP(P, g.x0 + (i + e) * g.step, g.z0 + (j + e) * g.step)){ H[k] = h; n++; } } }
    for(const b of J.L){ const f = b.lvf && api.lvf && api.lvf[b.lvf], R = b.rad || 0; if(!f) continue; for(let j = Math.floor((b.z - R - g.z0) / g.step); j <= (b.z + R - g.z0) / g.step; j++) for(let i = Math.floor((b.x - R - g.x0) / g.step); i <= (b.x + R - g.x0) / g.step; i++){ const v = f(g.x0 + (i + e) * g.step, g.z0 + (j + e) * g.step, cell); if(v === v){ H[j * g.nx + i] = Math.round(v * 100); n++; } } }   // 庭のように、形の決まった地面（後楽園）
    return n; }
  const inP = (P, x, z) => { let c = false; for(let i = 0, j = P.length - 1; i < P.length; j = i++){ const a = P[i], b = P[j]; if((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const edge = (P, x, z) => { let d = 1e9; for(let i = 0, j = P.length - 1; i < P.length; j = i++){ const a = P[j], b = P[i], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return d; };
  const api = { on, def, init, apply, addTile, dropTile, tick, at, no, walk, level, build, unpack, Kit, defs, st, live, get ok(){ return !!J; }, get list(){ return J ? J.L : []; }, set near(v){ NEAR = v; KEEP = v * 1.25; } };
  return api;
})();
if(typeof window !== "undefined") window.__LmKit = LmKit;
