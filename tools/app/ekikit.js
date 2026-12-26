/* ================= 駅の階段・跨線橋・橋上駅舎・高架下・構内踏切・駅舎（EkiKit） =================
   ・以前は、街の駅は厚みの無い板（1 枚の面）を 0.6m ずつ並べた階段と跨線橋で、壁の間から向こうが見え、屋根どうしが刺さっていた。
     広域の駅（JX、約 110）は階段が無く、駅舎は中の詰まった箱で、架線柱がホームの屋根を貫いていた。
   ・ここでは全部の駅の「人が歩く建物」を同じ部品で作る。部品は必ず厚みのある閉じた立体（hex）なので、どこから見ても裏が抜けない。
   ・同じ関数を 2 回使う: 下書き（K = null）で歩ける床（pieces）と壁の当たり（WCol）を登録し、近くに来た時（K あり）に形を作る。床と形がずれない。
   ・座標: 駅の中心 O、線路の向き z、横 x（world = O + x·(tz,−tx) + z·(tx,tz)）。
   ・本物の作り（橋上駅舎・跨線橋・地下道・構内踏切・高架）は駅ごとの表 KIND（各駅の構造の公開資料の事実だけ）。寸法・位置・色は目安。 */
const EkiKit = (() => {
  const RISE = 0.165, TREAD = 0.29, FMAX = 18, LAND = 1.35, TH = 0.12, LANE = 2.0, WB = 1.1, WT = 2.3;
  const CELL = 8, grid = new Map(), list = [], items = [], pads = [], log = [], holes = [];
  const gk = (i, j) => i * 100003 + j;
  // ---- 歩ける床（向きのある長方形。y0→y1 で一様に上り下り）
  function addPiece(p){
    list.push(p); const r = p.hl + p.hw + 0.5;
    for(let i = Math.floor((p.cx - r) / CELL); i <= Math.floor((p.cx + r) / CELL); i++) for(let j = Math.floor((p.cz - r) / CELL); j <= Math.floor((p.cz + r) / CELL); j++){
      const k = gk(i, j); let a = grid.get(k); if(!a) grid.set(k, a = []); a.push(p); } }
  const NONE = [];
  const near = (x, z) => grid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;
  // ---- 材質（StaKit の塗りと同じ仕上げ。駅ごとの色は accent だけ）
  const MT = {};
  function mat(k){
    if(MT[k]) return MT[k]; const und = k.endsWith("~"), k0 = k.replace(/~+$/, ""), fin = k.endsWith("~~") ? "in0" : und ? "in" : "eki", P = (c, r, m, e) => { const q = StaKit.paint(c, r, m, e || 0, fin); if(!q.userData.eki){ q.userData.eki = 1; q.envMapIntensity = 0.3; q.color.multiplyScalar(0.72); } return q; };   // 空の映り込みと日なたが重なると壁が真っ白に飛ぶので、映り込みを弱く、色を少し暗く（本物の画面で合わせた値）
      // ~: 地下の部品（~~: 通路の中。日が当たらない。~: 階段。影のずれを小さく）
    const def = { conc: () => P(0xa9a79f, .9, 0), wall: () => P(0xe4e2da, .7, .05), cream: () => P(0xd9cfb8, .8, 0), brown: () => P(0x7a5b43, .8, 0), gray: () => P(0x8f959a, .6, .25), roof: () => P(0x5f676d, .6, .3), tile: () => P(0x55606c, .8, .05),
      floor: () => P(0xb9b5aa, .85, 0), step: () => P(0xc1beb5, .9, 0), nose: () => P(0xe0b52a, .7, 0), frame: () => P(0x6f777d, .5, .5), rail: () => P(0xc8ccd0, .35, .8), ceil: () => P(0xf0efea, .9, 0), dark: () => P(0x3a3f44, .7, .2),
      light: () => P(0xfff6e0, .5, 0, 1.4), blue: () => P(0x1f5fa8, .5, .1), green: () => P(0x5f7355, .95, 0), pave: () => P(0xb7b3a9, .95, 0), curb: () => P(0xcfccc4, .9, 0), wood: () => P(0x9a7650, .75, 0), board: () => P(0x6b6257, .9, 0), yellow: () => P(0xe8b320, .6, 0) };
    return MT[k] = k0 === "glass" ? StaKit.glass() : (def[k0] || def.conc)(); }
  // ---- 作る人（下書きと形の両方）
  function maker(o, K){
    const F = K ? K.group(null, o.x, 0, o.z, Math.atan2(o.tx, o.tz)) : null, W = (x, z) => [o.x + x * o.tz + z * o.tx, o.z - x * o.tx + z * o.tz];
    const S = { K, F, W, y: null };
    // 閉じた六面体。p[i]: i のビット 0 = x の側、1 = y（上）、2 = z の側
    const FACE = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
    S.hex = (m, p) => { if(!K) return; const M = mat(S.und ? m + (S.und === 2 ? "~~" : "~") : m), a = p[0], u = [p[1][0] - a[0], p[1][1] - a[1], p[1][2] - a[2]], v = [p[2][0] - a[0], p[2][1] - a[1], p[2][2] - a[2]], w = [p[4][0] - a[0], p[4][1] - a[1], p[4][2] - a[2]];
      const det = u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
      for(const f of FACE){ const q = f.map(i => p[i]); if(det > 0) K.quad(F, M, q[0], q[1], q[2], q[3]); else K.quad(F, M, q[3], q[2], q[1], q[0]); } };
    S.box = (m, x0, x1, y0, y1, z0, z1) => { if(!K) return; if(x0 > x1) [x0, x1] = [x1, x0]; if(z0 > z1) [z0, z1] = [z1, z0]; if(x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
      const p = []; for(let i = 0; i < 8; i++) p.push([i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]); S.hex(m, p); };
    // 坂の角材: z = za で高さ [ba, ta]、z = zb で [bb, tb]
    S.slope = (m, x0, x1, za, zb, ba, ta, bb, tb) => { if(!K) return; if(x0 > x1) [x0, x1] = [x1, x0]; const p = []; for(let i = 0; i < 8; i++) p.push([i & 1 ? x1 : x0, i & 4 ? (i & 2 ? tb : bb) : (i & 2 ? ta : ba), i & 4 ? zb : za]); S.hex(m, p); };
    S.slopeX = (m, z0, z1, xa, xb, ba, ta, bb, tb) => { if(!K) return; if(z0 > z1) [z0, z1] = [z1, z0]; const p = []; for(let i = 0; i < 8; i++) p.push([i & 1 ? xb : xa, i & 1 ? (i & 2 ? tb : bb) : (i & 2 ? ta : ba), i & 4 ? z1 : z0]); S.hex(m, p); };
    // 床: 中心線 (xa,za)→(xb,zb)・半幅 hw
    S.walk = (xa, za, xb, zb, hw, y0, y1, solid) => { if(K) return; const a = W(xa, za), b = W(xb, zb), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if(l < 0.01) return;
      addPiece({ cx: (a[0] + b[0]) / 2, cz: (a[1] + b[1]) / 2, ax: dx / l, az: dz / l, hl: l / 2, hw, y0, y1: y1 === undefined ? y0 : y1, solid: !!solid, st: o.name }); };
    S.rect = (x0, x1, z0, z1, y, solid) => { if(x0 > x1) [x0, x1] = [x1, x0]; S.walk((x0 + x1) / 2, Math.min(z0, z1), (x0 + x1) / 2, Math.max(z0, z1), (x1 - x0) / 2, y, y, solid); };
    S.stop = (xa, za, xb, zb, y0, y1, th = TH) => { if(K) return; const a = W(xa, za), b = W(xb, zb); WCol.seg(a[0], a[1], b[0], b[1], th, y0, y1, "eki"); };
    // 直方体の家具など: 形と当たり
    S.solid = (m, x0, x1, y0, y1, z0, z1) => { S.box(m, x0, x1, y0, y1, z0, z1); if(!K){ const xm = (x0 + x1) / 2; S.stop(xm, Math.min(z0, z1), xm, Math.max(z0, z1), y0, y1, Math.abs(x1 - x0)); } };
    S.sign = (text, x, y, z, w, h, dir, bg = "#123f73", fg = "#fff", glow = 0.5) => { if(!K) return;   // dir: 0 = +z 向き, 1 = −z, 2 = +x, 3 = −x
      const ry = [0, Math.PI, Math.PI / 2, -Math.PI / 2][dir], d = [[0, 1], [0, -1], [1, 0], [-1, 0]][dir], t = 0.05;
      const M = StaKit.label(Math.min(1024, Math.round(w / h * 128)), 128, (g, W_, H_) => { StaKit.rect(g, bg, 0, 0, W_, H_); StaKit.txt(g, text, W_ / 2, H_ * 0.53, H_ * 0.62, fg, 700, undefined, W_ * 0.94); }, glow, "eki:" + text + "|" + bg + "|" + Math.round(w / h * 128)); if(!M.userData.eki){ M.userData.eki = 1; M.envMapIntensity = 0.25; M.color.setScalar(0.6); M.emissiveIntensity *= 0.55; }
      if(d[0]) S.box("frame", x - t / 2, x + t / 2, y - h / 2 - 0.03, y + h / 2 + 0.03, z - w / 2 - 0.03, z + w / 2 + 0.03); else S.box("frame", x - w / 2 - 0.03, x + w / 2 + 0.03, y - h / 2 - 0.03, y + h / 2 + 0.03, z - t / 2, z + t / 2);
      K.sheet(F, M, x + d[0] * (t / 2 + 0.008), y, z + d[1] * (t / 2 + 0.008), w, h, ry); };
    // 壁（厚み TH、線路の向き or 横向き）。gaps: [a, b, 高さ（床から）] = 通れる口。腰壁・窓・上の梁
    S.wall = (ax, c, a0, a1, y, H, gaps = [], q = {}) => { if(a0 > a1) [a0, a1] = [a1, a0]; const m = q.m || "wall", lo = q.base ?? y, B = (mm, u0, u1, v0, v1, th = TH) => ax === "z" ? S.box(mm, c - th / 2, c + th / 2, v0, v1, u0, u1) : S.box(mm, u0, u1, v0, v1, c - th / 2, c + th / 2);
      const st = (u0, u1, v0, v1) => ax === "z" ? S.stop(c, u0, c, u1, v0, v1) : S.stop(u0, c, u1, c, v0, v1);
      const cut = gaps.map(g => [Math.max(a0, Math.min(g[0], g[1])), Math.min(a1, Math.max(g[0], g[1])), g[2] ?? WT]).filter(g => g[1] > g[0]).sort((p, r) => p[0] - r[0]); let u = a0; const run = [];
      for(const g of cut){ if(g[0] > u + 1e-3) run.push([u, g[0]]); B(m, g[0], g[1], y + g[2], y + H); if(lo < y - 0.01) B(m, g[0], g[1], lo, y); u = Math.max(u, g[1]); } if(u < a1 - 1e-3) run.push([u, a1]);
      for(const [s0, s1] of run){ st(s0, s1, lo, y + H);
        if(q.solid || s1 - s0 < 0.9){ B(m, s0, s1, lo, y + H); continue; }
        const w0 = q.w0 ?? WB, w1 = q.w1 ?? WT; B(m, s0, s1, lo, y + w0); B(m, s0, s1, y + w1, y + H);
        const n = Math.max(1, Math.round((s1 - s0) / 2)), dw = (s1 - s0) / n; for(let i = 0; i <= n; i++){ const p = s0 + dw * i, e0 = Math.max(s0, p - 0.05), e1 = Math.min(s1, p + 0.05); B("frame", e0, e1, y + w0, y + w1, TH * 0.8); }
        B("glass", s0, s1, y + w0, y + w1, 0.02); } };
    /* 階段: レーン x0〜x1（内のり）、上の端 zT から dir（±1）の向きへ yT → yB。base(z): 壁の下端。返り値: 下の端の z
       壁は斜めの 1 枚の角材、屋根も斜めの 1 枚なので、段ごとのぎざぎざやすき間が無い */
    S.stair = (x0, x1, zT, dir, yT, yB, base, q = {}) => {
      if(x0 > x1) [x0, x1] = [x1, x0]; const [RI, TR, FM, LA] = q.dim || [RISE, TREAD, FMAX, LAND], n = Math.max(1, Math.ceil((yT - yB) / RI - 1e-6)), r = (yT - yB) / n, nf = Math.ceil(n / FM), segs = []; let z = zT, y = yT;
      for(let f = 0; f < nf; f++){ const c = Math.floor(n / nf) + (f < n % nf ? 1 : 0); segs.push([z, y, z + dir * c * TR, y - r * c, c]); z += dir * c * TR; y -= r * c; if(f < nf - 1){ segs.push([z, y, z + dir * LA, y, 0]); z += dir * LA; } }
      const xm = (x0 + x1) / 2, hw = (x1 - x0) / 2, roof = q.roof !== false, sides = q.sides || [1, 1], ev = q.eave || [0.2, 0.2];
      for(const [za, ya, zb, yb, c] of segs){
        S.walk(xm, za, xm, zb, hw + 0.02, ya, yb, true);
        if(c) for(let i = 0; i < c; i++){ const t = ya - r * (i + 1), z0 = za + dir * TR * i, z1 = z0 + dir * TR; S.box("step", x0, x1, t - 0.3, t, z0, z1); S.box("nose", x0 + 0.02, x1 - 0.02, t - 0.02, t + 0.004, z1 - dir * 0.045, z1 - dir * 0.002); }
        else S.box("step", x0, x1, ya - 0.3, ya, za, zb);
        S.slope("conc", x0, x1, za, zb, ya - 0.62, ya - (c ? 0.29 + r : 0.29), yb - 0.62, yb - 0.29 - (c ? r : 0));   // 段の裏
        [[x0 - TH, x0, 1], [x1, x1 + TH, -1]].forEach(([a, b, inn], k) => { if(!sides[k]) return; const ba = Math.min(base(za), ya - 0.62), bb = Math.min(base(zb), yb - 0.62);
          S.slope(q.m || "wall", a, b, za, zb, ba, ya + WB, bb, yb + WB);
          S.stop((a + b) / 2, za, (a + b) / 2, zb, Math.min(ba, bb), Math.max(ya, yb) + (roof ? 2.6 : WB));
          const hx = inn > 0 ? b + 0.07 : a - 0.07; S.slope("rail", hx - 0.022, hx + 0.022, za, zb, ya + 0.82, ya + 0.865, yb + 0.82, yb + 0.865);
          if(q.solid) S.slope(q.m || "wall", a, b, za, zb, ya + WB, ya + WT + 0.25, yb + WB, yb + WT + 0.25);   // 地下へ下りる階段: 横は壁（窓だと地面の裏が見える）
          else if(roof){ S.slope("glass", (a + b) / 2 - 0.01, (a + b) / 2 + 0.01, za, zb, ya + WB, ya + WT, yb + WB, yb + WT); S.slope(q.m || "wall", a, b, za, zb, ya + WT, ya + WT + 0.25, yb + WT, yb + WT + 0.25);
            const m = Math.max(1, Math.round(Math.abs(zb - za) / 2)); for(let i = 0; i <= m; i++){ const t = i / m, zz = za + (zb - za) * t, yy = ya + (yb - ya) * t; S.box("frame", a + 0.01, b - 0.01, yy + WB - 0.05, yy + WT + 0.1, zz - 0.05, zz + 0.05); } } });
        if(roof){ S.slope("roof", x0 - TH - ev[0], x1 + TH + ev[1], za, zb, ya + WT + 0.25, ya + WT + 0.37, yb + WT + 0.25, yb + WT + 0.37); S.slope("ceil", x0, x1, za, zb, ya + WT + 0.2, ya + WT + 0.25, yb + WT + 0.2, yb + WT + 0.25);
          const l = Math.abs(zb - za), f = Math.min(0.5, l * 0.4) / l, L = (t) => [za + (zb - za) * t, ya + (yb - ya) * t + WT]; const [z0, y0] = L(0.5 - f), [z1, y1] = L(0.5 + f); S.slope("light", xm - 0.09, xm + 0.09, z0, z1, y0 + 0.14, y0 + 0.2, y1 + 0.14, y1 + 0.2); }   // 灯りも屋根と同じ傾き（水平な板だと屋根を突き抜ける）
      }
      return z; };
    S.stairLen = (h) => { const n = Math.max(1, Math.ceil(h / RISE - 1e-6)); return n * TREAD + (Math.ceil(n / FMAX) - 1) * LAND; };
    // 通路・部屋: 床・天井・屋根・四方の壁（gaps: {xa, xb, za, zb} それぞれの壁の口）。under: 床の下の梁の深さ
    S.room = (x0, x1, z0, z1, y, H, gaps, q = {}) => { if(x0 > x1) [x0, x1] = [x1, x0]; if(z0 > z1) [z0, z1] = [z1, z0]; const h = TH / 2, under = q.under ?? 0.3, eave = q.eave ?? 0.3;
      S.box(q.floor || "floor", x0 - TH, x1 + TH, y - 0.12, y, z0 - TH, z1 + TH); S.box(q.slab || "conc", x0 - TH, x1 + TH, y - under, y - 0.12, z0 - TH, z1 + TH);
      if(q.walk !== false){ if(x1 - x0 > z1 - z0) S.walk(x0 - TH, (z0 + z1) / 2, x1 + TH, (z0 + z1) / 2, (z1 - z0) / 2 + TH, y, y, !!q.solidFloor); else S.rect(x0 - TH, x1 + TH, z0 - TH, z1 + TH, y, !!q.solidFloor); }
      const wq = { m: q.m, solid: q.solid, w0: q.w0, w1: q.w1 };
      S.wall("z", x0 - h, z0 - TH, z1 + TH, y, H, gaps.xa || [], wq); S.wall("z", x1 + h, z0 - TH, z1 + TH, y, H, gaps.xb || [], wq);
      S.wall("x", z0 - h, x0, x1, y, H, gaps.za || [], wq); S.wall("x", z1 + h, x0, x1, y, H, gaps.zb || [], wq);
      S.box("ceil", x0, x1, y + H - 0.08, y + H, z0, z1);
      if(q.gable){ const xm = (x0 + x1) / 2, e = 0.6, rise = q.gable, A = x0 - TH - e, B = x1 + TH + e, zA = z0 - TH - e, zB = z1 + TH + e, yy = y + H, drop = rise * e / ((x1 - x0) / 2 + TH + e);
        S.slopeX(q.roof || "tile", zA, zB, A, xm, yy - 0.0, yy + 0.14, yy + rise, yy + rise + 0.14); S.slopeX(q.roof || "tile", zA, zB, xm, B, yy + rise, yy + rise + 0.14, yy, yy + 0.14);
        for(const zz of [z0 - TH, z1]){ S.slopeX(q.m || "wall", zz, zz + TH, x0 - TH, xm, yy, yy + 0.001 + drop * 0.9, yy, yy + rise); S.slopeX(q.m || "wall", zz, zz + TH, xm, x1 + TH, yy, yy + rise, yy, yy + 0.001 + drop * 0.9); } }
      else S.box(q.roof || "roof", x0 - TH - eave, x1 + TH + eave, y + H, y + H + 0.16, z0 - TH - eave, z1 + TH + eave);
      const nx = Math.max(1, Math.round((x1 - x0) / 4)), nz = Math.max(1, Math.round((z1 - z0) / 4)); for(let i = 0; i < nx; i++) for(let j = 0; j < nz; j++){ const cx = x0 + (x1 - x0) * (i + 0.5) / nx, cz = z0 + (z1 - z0) * (j + 0.5) / nz; S.box("light", cx - 0.6, cx + 0.6, y + H - 0.14, y + H - 0.08, cz - 0.1, cz + 0.1); } };
    S.column = (x, z, y0, y1, r = 0.22, m = "conc") => { S.box(m, x - r, x + r, y0, y1, z - r, z + r); if(!K) S.stop(x - r, z, x + r, z, y0, y1, 2 * r); };
    // 自動改札の列: z = zg の線、x0〜x1 を幅 w の口で割る（口は 0.75m 以上）
    S.gates = (ax, c, a0, a1, y) => { if(a0 > a1) [a0, a1] = [a1, a0]; const w = 1.3, n = Math.max(1, Math.min(4, Math.floor((a1 - a0 - 0.2) / w))), tot = n * w + 0.2, s = (a0 + a1) / 2 - tot / 2;
      const B = (m, u0, u1, v0, v1, l) => ax === "x" ? S.box(m, u0, u1, v0, v1, c - l, c + l) : S.box(m, c - l, c + l, v0, v1, u0, u1), st = (u0, u1, v1, th) => ax === "x" ? S.stop(u0, c, u1, c, y, v1, th) : S.stop(c, u0, c, u1, y, v1, th);
      for(let i = 0; i <= n; i++){ const u = s + i * w; B("gray", u, u + 0.2, y, y + 0.95, 0.75); B("blue", u + 0.03, u + 0.17, y + 0.95, y + 1.0, 0.35); B("dark", u - 0.002, u + 0.202, y + 0.3, y + 0.4, 0.752); st(u, u + 0.2, y + 1.0, 1.5); }
      for(const [p, r] of [[a0, s], [s + tot, a1]]) if(r - p > 0.05){ B("glass", p, r, y + 0.1, y + 1.1, 0.02); B("frame", p, r, y + 1.1, y + 1.15, 0.03); B("frame", p, r, y, y + 0.1, 0.03); st(p, r, y + 1.15, 0.06); } };
    // 券売機（壁ぎわ。d: 向き +1/−1 = z の向き）
    S.ticket = (x, y, z, d, n = 2) => { for(let i = 0; i < n; i++){ const a = x + i * 0.95; S.solid("gray", a, a + 0.85, y, y + 1.85, z, z + d * 0.6); S.box("light", a + 0.12, a + 0.73, y + 1.05, y + 1.5, z + d * 0.6, z + d * 0.615); S.box("blue", a, a + 0.85, y + 1.85, y + 2.02, z, z + d * 0.6); } };
    S.bench = (x0, x1, y, z0, z1) => { S.solid("wood", x0, x1, y + 0.38, y + 0.44, z0, z1); const lx = Math.abs(x1 - x0) > Math.abs(z1 - z0); for(const t of [0.15, 0.85]) if(lx) S.box("frame", x0 + (x1 - x0) * t - 0.03, x0 + (x1 - x0) * t + 0.03, y, y + 0.38, z0 + 0.05, z1 - 0.05); else S.box("frame", x0 + 0.05, x1 - 0.05, y, y + 0.38, z0 + (z1 - z0) * t - 0.03, z0 + (z1 - z0) * t + 0.03); };
    // 地面に置く建物の床: 地形がこの床より上へ出ないようにする
    S.ground = (x0, x1, z0, z1, y) => { if(!K) pads.push({ o, x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y, hall: true }); };
    // 駅前の広場（舗装・縁石・植え込み・街灯）。a: 建物側の x、b: 外の x。外の縁は低い生け垣で閉じる。
    S.plaza = (xa, xb, z0, z1, y, name, gap) => {   /* gap: [どちらの端(−1/+1), x0, x1] = z の端の生け垣に開ける口 */ const s = Math.sign(xb - xa); S.box("pave", xa, xb, y - 3, y, z0, z1); S.rect(xa, xb, z0, z1, y, true);
      const hedge = (a, b, c, d) => { S.box("curb", a, b, y, y + 0.18, c, d); S.box("green", Math.min(a, b) + 0.06, Math.max(a, b) - 0.06, y + 0.18, y + 0.95, Math.min(c, d) + 0.06, Math.max(c, d) - 0.06); if(!S.K){ if(Math.abs(b - a) < Math.abs(d - c)) S.stop((a + b) / 2, c, (a + b) / 2, d, y - 0.5, y + 2.2, 0.6); else S.stop(a, (c + d) / 2, b, (c + d) / 2, y - 0.5, y + 2.2, 0.6); } };
      hedge(xb - s * 0.7, xb, z0, z1); for(const [e, c0, c1] of [[-1, z0, z0 + 0.7], [1, z1 - 0.7, z1]]){ const p = Math.min(xa, xb - s * 0.7), q = Math.max(xa, xb - s * 0.7); if(gap && gap[0] === e){ if(gap[1] > p + 0.2) hedge(p, gap[1], c0, c1); if(gap[2] < q - 0.2) hedge(gap[2], q, c0, c1); } else hedge(p, q, c0, c1); }
      for(const z of [z0 + 2.2, z1 - 2.2]){ const x = xb - s * 1.6; S.column(x, z, y, y + 4.2, 0.06, "frame"); S.box("light", x - 0.22, x + 0.22, y + 4.2, y + 4.34, z - 0.22, z + 0.22); }
      S.bench(xb - s * 1.5, xb - s * 1.05, y, (z0 + z1) / 2 - 0.9, (z0 + z1) / 2 + 0.9);
      if(!S.K) pads.push({ o, x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0, z1, y }); };
    return S;
  }
  /* 駅ごとの作り（名前:種類 向き 駅舎 出口の数）。名前の後の * は新幹線。
     種類 E = 高架下の改札、B = 橋上駅舎、F = 跨線橋、U = 地下道、X = 構内踏切。向き = 駅舎のある方角（- は資料に無く目安）。w = 木造、g = そのほか、n = 駅舎なし。
     出典: 各駅の構造の公開資料（2025 年ごろ）。福山・姫路・茶屋町・宇多津は実際は高架だが、線路の高さのデータが地面に近いので橋上駅舎の形にした（目安）。
     単線の駅（片面 1 面）も、列車のデータの都合でホームが 2 つあるので、構内踏切でつなぐ（目安） */
  const KIND = new Map("東岡山:FSw2 高島:FNg2 西川原:ESg1 北長瀬:B-g2 備前西市:F-g1 大元:E-g2 備前原:XWg1 法界院:F-g1 大安寺:X-g1 備前三門:X-n1 庭瀬:FNg2 中庄:B-w2 倉敷:B-g2 西阿知:UNw1 新倉敷:B-g2 金光:FNw2 鴨方:B-g2 里庄:FSg1 笠岡:FNg1 大門:FNw1 東福山:B-g2 福山:B-g2 清音:FWg2 総社:B-g2 豪渓:F-w1 日羽:U-n1 美袋:FSw1 備中広瀬:F-g1 備中高梁:BWg2 木野山:F-g1 備中川面:F-g1 方谷:U-w1 井倉:U-g1 石蟹:F-w1 新見:U-w1 上道:B-g2 瀬戸:FNw2 万富:F-w1 熊山:F-w1 和気:FNg1 吉永:FNw1 三石:U-w1 上郡:F-w1 有年:B-g2 相生:B-g2 竜野:F-w2 網干:B-g2 はりま勝原:B-g1 英賀保:FSw2 姫路:B-g2 新尾道*:E-g1 三原*:E-g1 東広島*:ESg1 広島*:E-g2 姫路*:E-g2 西明石*:E-g2 新神戸*:E-g1 新倉敷*:E-g2 福山*:E-g2 相生*:E-g2 大多羅:X-g1 西大寺:F-g1 大富:X-g1 邑久:X-g1 長船:F-g1 香登:X-n1 伊部:FSg2 西片上:XNg1 備前片上:F-g1 伊里:X-g1 日生:U-g1 寒河:X-n1 備前福河:XNg1 天和:X-n1 播州赤穂:B-g2 妹尾:B-g2 備中箕島:X-n1 早島:F-g1 久々原:X-n1 茶屋町:B-g1 彦崎:F-g1 備前片岡:F-n1 迫川:F-n1 常山:X-n1 八浜:F-n1 備前田井:X-n1 宇野:XSg1 植松:E-g1 木見:E-n1 上の町:E-g1 児島:EWg1 坂出:E-g2 八十場:X-n1 鴨川:F-g1 讃岐府中:U-n2 国分:F-g1 端岡:FNg1 鬼無:F-g1 香西:X-n1 高松:XEg1 宇多津:B-g2 備前一宮:X-g1 吉備津:X-g1 備中高松:F-g1 足守:XNg1 服部:XNg1 東総社:F-g1 玉柏:X-w1 牧山:F-g1 野々口:X-g1 金川:F-g1 建部:XNw1 福渡:F-w1 神目:X-w1 弓削:F-w1 誕生寺:X-w1 小原:X-n1 亀甲:F-g1 佐良山:X-g1 津山口:X-g1 津山:FNg1".split(" ").map(q => q.split(":")));
  const COMP = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
  const S0len = (h) => { const n = Math.max(1, Math.ceil(h / RISE - 1e-6)); return n * TREAD + (Math.ceil(n / FMAX) - 1) * LAND; };
  /* ---- 広域の駅（JX）と、街の外の新幹線の駅 ----
     src: { name, kind, at(d) → {x, y（レール面）, z, tx, tz, h（中心から線路まで）}, E（線路〜ホーム）, W（ホームの幅）, yp（ホームの高さ）, g（地面）, L（ホームの長さ） } */
  function plan(src, free){
    const code = src.kind || KIND.get(src.name) || "X-g1", type = code[0], bs = code[2], two = code[3] === "2", c0 = src.at(0), half = src.L / 2;
    let side = src.side || 1; const cp = COMP[code[1]]; if(cp){ const d = cp[0] * c0.tz - cp[1] * c0.tx; if(Math.abs(d) > 0.15) side = Math.sign(d); }
    // 区画の中で、ホームの裏の縁がいちばん外・内になる横の位置（曲線の分）
    const frame = (zc, za, zb) => { const c = src.at(zc), o = { name: src.name, x: c.x, z: c.z, tx: c.tx, tz: c.tz, rail: c.y, g: src.gAt ? src.gAt(zc) : src.g };
      let out = 0, inn = 1e9; for(const sg of [-1, 1]) for(let k = 0; k <= 6; k++){ const q = src.at(zc + za + (zb - za) * k / 6), l = sg * (q.h + src.E + src.W), x = q.x + q.tz * l, z = q.z - q.tx * l, X = Math.abs((x - c.x) * c.tz - (z - c.z) * c.tx); out = Math.max(out, X); inn = Math.min(inn, X); }
      o.back = out + 0.06; o.inn = inn;
      // ホームの本当の裏の縁の横の位置（曲がった駅では、まっすぐな壁との間にすき間ができる）
      o.edge = (sg, z) => { let d = zc + z; for(let i = 0; i < 3; i++){ const q = src.at(d), l = sg * (q.h + src.E + src.W); d += z - ((q.x + q.tz * l - c.x) * c.tx + (q.z - q.tx * l - c.z) * c.tz); } const q = src.at(d), l = sg * (q.h + src.E + src.W); return Math.abs((q.x + q.tz * l - c.x) * c.tz - (q.z - q.tx * l - c.z) * c.tx); };
      return o; };
    // 階段の下・上の端までの範囲（ホームの曲がりを見る所）
    const far = (t) => t === "E" || t === "S" ? [7, 10 + S0len(src.yp - src.g)] : t === "U" ? [15, 5 + S0len(src.yp - c0.y + 3.45)] : [15, 7 + S0len(c0.y + 6.85 - src.yp)];
    const tries = [0]; for(let d = 5; d + 20 < half && d < 170; d += 5) tries.push(d, -d); if(type === "X") tries.length = Math.min(tries.length, 7);
    const high = src.yp - src.g >= 5, next = type === "E" ? (high ? ["E", "S"] : ["B", "F", "X"]) : { B: ["B", "F", "U", "X"], F: ["F", "U", "X"], U: ["U", "F", "X"], X: ["X"] }[type];
    let best = null, why = "", soft = null;
    find: for(const t of next){ if(soft){ best = soft; break; } for(const tw of two ? [true, false] : [false]) for(const z of t === next[0] && next.length > 1 && !tw ? tries.filter(d => Math.abs(d) < 60 || src.hs) : tries) for(const sd of (cp || src.side) && !two ? [side] : [side, -side]) for(const dir of [1, -1]){
      const b = t === "X" ? crossing(src, frame, z, sd, dir, bs) : layout(t, src, frame(z, ...(dir > 0 ? [-far(t)[0], far(t)[1]] : [-far(t)[1], far(t)[0]])), sd, dir, bs, tw, half, z);
      if(!b) continue; const bad = free ? free(b, src) : ""; if(!bad){ best = b; break find; } if(bad === "橋脚" && !soft) soft = b; why = why || bad; } }
    if(!best) best = soft;
    if(!best){ log.push(src.name + ": 置ける所がない（" + why + "）"); return null; }
    best.name = src.name; best.want = type; best.hs = !!src.hs; items.push(best);
    for(const pt of best.parts) pt.build(maker(pt.o, null));   // 床と当たりを登録
    log.push(src.name + (src.hs ? "*" : "") + ": " + best.type + (best.type !== type ? "（本来 " + type + "、" + why + "）" : "") + " z" + best.z);
    return best;
  }
  /* 街の駅（JR.buildAccess）など、置き場所を自分で決める所: parts = [{ o, build(S) }]、boxes = 1 つ目の部品の座標での箱 */
  function custom(name, parts, boxes = [], extra){ const n0 = list.length, it = Object.assign({ name, type: "C", z: 0, parts, open: [], boxes }, extra || {}); items.push(it); for(const pt of parts) pt.build(maker(pt.o, null)); return { it, pieces: list.slice(n0) }; }
  // ホームの裏の縁と x の間をうめる床（縁の曲がりの分だけ中へかぶせる）
  function pad(S, o, sg, x, z0, z1, yp, base){ S.box("conc", sg * (o.inn - 0.25), sg * x, base, yp - 0.004, z0, z1); S.rect(sg * (o.inn - 0.4), sg * x, z0, z1, yp, true); }
  // さく（横棒 3 本と柱）
  function rail(S, ax, c, a0, a1, y){ if(a0 > a1) [a0, a1] = [a1, a0]; if(a1 - a0 < 0.1) return; const B = (m, u0, u1, v0, v1, t) => ax === "x" ? S.box(m, u0, u1, v0, v1, c - t, c + t) : S.box(m, c - t, c + t, v0, v1, u0, u1);
    for(const h of [0.18, 0.62, 1.08]) B("rail", a0, a1, y + h - 0.02, y + h + 0.02, 0.02); const n = Math.max(1, Math.round((a1 - a0) / 1.6)); for(let i = 0; i <= n; i++){ const u = a0 + (a1 - a0) * i / n; B("frame", u - 0.025, u + 0.025, y - 0.3, y + 1.1, 0.025); }
    if(ax === "x") S.stop(a0, c, a1, c, y - 0.3, y + 1.6, 0.08); else S.stop(c, a0, c, a1, y - 0.3, y + 1.6, 0.08); }
  const fenceX = (S, x0, x1, z, y) => rail(S, "x", z, x0, x1, y), fenceZ = (S, x, z0, z1, y) => rail(S, "z", x, z0, z1, y);
  // x の向きに下りる段（建物の出入口・小さな出口）。返り値: 下の端の x
  function stepsX(S, xa, sg, z0, z1, yT, yB){ const n = Math.max(0, Math.round((yT - yB) / 0.16)); if(!n) return xa; const r = (yT - yB) / n, T = 0.32, xb = xa + sg * T * n, zm = (z0 + z1) / 2;
    for(let i = 0; i < n; i++){ const t = yT - r * (i + 1); S.box("step", xa + sg * T * i, xa + sg * T * (i + 1), yB - 1, t, z0, z1); S.box("nose", xa + sg * (T * (i + 1) - 0.05), xa + sg * (T * (i + 1) - 0.002), t - 0.02, t + 0.005, z0 + 0.03, z1 - 0.03); }
    S.walk(xa, zm, xb, zm, (z1 - z0) / 2, yT, yB, true);
    for(const z of [z0 - 0.1, z1 + 0.1]){ S.slopeX("curb", z - 0.1, z + 0.1, xa, xb, yB - 1, yT + 0.12, yB - 1, yB + 0.12); S.stop(xa, z, xb, z, yB - 1, yT + 1.4, 0.2); }
    if(z1 - z0 > 2.5){ S.slopeX("rail", zm - 0.025, zm + 0.025, xa, xb, yT + 0.8, yT + 0.85, yB + 0.8, yB + 0.85); for(const u of [0.04, 0.96]) S.box("frame", xa + (xb - xa) * u - 0.025, xa + (xb - xa) * u + 0.025, yB - 0.2, yT + (yB - yT) * u + 0.82, zm - 0.025, zm + 0.025); S.stop(xa, zm, xb, zm, yB, yT + 1.2, 0.08); }
    return xb; }
  /* 地上の駅舎: ホームの裏（x = X〜X+D）。中に改札。通りの側は段を下りて駅前の広場へ。bs: w 木造の切妻・g 平らな屋根・n 屋根つきの入口だけ */
  function house(S, o, sg, X, z0, z1, yp, gy, bs, name){ const D = bs === "n" ? 3.4 : 6.4, x0 = sg * (X + TH), x1 = sg * (X + D), zm = (z0 + z1) / 2, H = bs === "n" ? 2.75 : 3.0, lo = Math.min(gy, yp - 0.5) - 1.0, g = {}, near_ = sg > 0 ? "xa" : "xb", far_ = sg > 0 ? "xb" : "xa";
    pad(S, o, sg, X + 0.02, z0, z1, yp, lo);
    g[near_] = [[zm - 2.4, zm + 2.4, 2.4]]; g[far_] = [[zm - 1.7, zm + 1.7, 2.4]];
    S.room(x0, x1, z0, z1, yp, H, g, { m: bs === "w" ? "cream" : "wall", roof: bs === "w" ? "tile" : "roof", gable: bs === "w" ? 1.7 : 0, under: yp - lo, solidFloor: true, w0: 0.95, w1: 2.2, eave: 0.5 });
    S.gates("z", sg * (X + (bs === "n" ? 1.4 : 1.8)), z0, z1, yp);
    if(bs !== "n"){ S.ticket(sg > 0 ? x1 - 2.2 : x1 + 0.4, yp, z0 + 0.02, 1); const b0 = sg > 0 ? x1 - 2.4 : x1 + 0.4; S.bench(b0, b0 + 2, yp, z1 - 0.5, z1 - 0.05); }
    for(const z of [z0 + 0.04, z1 - 0.04]){ const g = o.edge(sg, z); if(X - g > 0.12) fenceX(S, sg * (g - 0.05), sg * (X + 0.05), z, yp); }   // ホームの縁と駅舎の間の床の端
    S.sign(name + "駅", x1 + sg * (TH + 0.05), yp + Math.min(2.66, H - 0.27), zm, 3.2, 0.44, sg > 0 ? 2 : 3, "#f4f3ee", "#1c2730");
    S.sign("出口・きっぷうりば", sg * (X - 0.05), yp + Math.min(2.66, H - 0.23), zm, 3.0, 0.36, sg > 0 ? 3 : 2);
    const xs = x1 + sg * TH, xp = xs + sg * 1.5; S.box("conc", xs, xp, lo, yp, zm - 2.6, zm + 2.6); S.rect(xs - sg * 0.1, xp, zm - 2.6, zm + 2.6, yp, true); for(const z of [zm - 2.5, zm + 2.5]) fenceX(S, xs, xp, z, yp);
    if(bs !== "w"){ S.box("gray", xs + sg * 0.5, xp + sg * 0.3, yp + H - 0.12, yp + H - 0.01, zm - 2.9, zm + 2.9); for(const z of [zm - 2.6, zm + 2.6]) S.column(xp - sg * 0.12, z, yp, yp + H - 0.12, 0.06, "frame"); }
    const xe = stepsX(S, xp, sg, zm - 2.4, zm + 2.4, yp, gy); S.rect(xe - sg * 0.1, xe + sg * 0.6, zm - 2.4, zm + 2.4, gy, true);
    // 段の両わき（地面の高さ）は植え込み
    for(const [a, b] of [[z0 - 1, zm - 2.62], [zm + 2.62, z1 + 1]]) if(b - a > 0.3){ S.box("curb", xs, xe, lo, gy + 0.16, a, b); S.box("green", xs + sg * 0.1, xe - sg * 0.1, gy + 0.16, gy + 0.6, a + 0.1, b - 0.1); S.stop(xe - sg * 0.05, a, xe - sg * 0.05, b, gy, gy + 2, 0.1); }
    S.plaza(xe, xe + sg * Math.min(15, Math.max(10, 20.2 - Math.abs(xe - xp))), z0 - 1, z1 + 1, gy, name); return xe; }
  // 反対側の小さな出口: 裏のさくの切れ目 → 改札 → 段 → 小さな広場
  function sideExit(S, o, sg, X, z0, z1, yp, gy, name){ const lo = Math.min(gy, yp - 0.5) - 1, xa = sg * X, xp = xa + sg * 2.2; pad(S, o, sg, X, z0, z1, yp, lo); S.box("conc", xa, xp, lo, yp, z0, z1); S.rect(xa - sg * 0.1, xp, z0, z1, yp, true); S.gates("z", xa + sg * 1.1, z0, z1, yp); for(const z of [z0 + 0.04, z1 - 0.04]) fenceX(S, sg * (o.edge(sg, z) - 0.05), xp, z, yp);
    const xe = stepsX(S, xp, sg, z0 + 0.22, z1 - 0.22, yp, gy); S.rect(xe - sg * 0.1, xe + sg * 0.6, z0, z1, gy, true); S.plaza(xe, xe + sg * 9, z0 - 3, z1 + 3, gy, name); for(const [a, b] of [[z0 - 3, z0], [z1, z1 + 3]]){ S.box("curb", xe, xe + sg * 0.15, gy, gy + 0.4, a, b); S.stop(xe, a, xe, b, gy, gy + 2, 0.1); }
    S.sign("出口", xa + sg * 1.1, yp + 2.4, (z0 + z1) / 2, 1.4, 0.34, sg > 0 ? 3 : 2); for(const z of [z0 + 0.3, z1 - 0.3]) S.column(xa + sg * 1.1, z, yp, yp + 2.6, 0.05, "frame"); S.box("frame", xa + sg * 1.05, xa + sg * 1.15, yp + 2.6, yp + 2.7, z0 + 0.25, z1 - 0.25); }
  const mm = (a, b) => [Math.min(a, b), Math.max(a, b)];
  /* 種類ごとの組み立て。dir: 階段がホームの +z / −z のどちら側へ伸びるか */
  function layout(t, src, o, sg, dir, bs, two, half, zc){
    const LW = LANE + 2 * TH, yp = src.yp, X = o.back, X1 = X + LW, m = (z) => dir * z, rl = o.rail, R = { type: t, z: zc, parts: [], open: [], boxes: [] }, sides = [-1, 1];
    const gy = Math.max(Math.min(o.g + 0.05, yp - 0.32), yp - 4.4), base = () => Math.min(o.g, gy) - 1.2, w = dir > 0 ? "zb" : "za", fwd = dir > 0 ? 0 : 1, bwd = 1 - fwd;
    const span = (a, b) => dir > 0 ? [a, b] : [-b, -a], put = (za, zb, sgs) => { const [a, b] = span(za, zb); for(const q of sgs) R.open.push({ sg: q, z0: zc + a, z1: zc + b }); };
    const lane = (q) => mm(q * (X + TH), q * (X + TH + LANE)), box = (x0, x1, za, zb, y0, y1, over) => R.boxes.push([...mm(x0, x1), ...span(za, zb), y0, y1, over || 0]), fits = (z) => Math.abs(zc + dir * z) <= half;
    // ホームの側の階段の口: 縁との間の床・さく・案内
    const mouth = (S, q, e, text, under) => { const [a, b] = mm(e, e + dir * 2.3); pad(S, o, q, X1, a, b, yp, under); fenceZ(S, q * (X1 - 0.06), e, e + dir * 2.3, yp); fenceX(S, q * (o.edge(q, e + dir * 2.25) - 0.05), q * X1, e + dir * 2.25, yp); { const g = o.edge(q, e); if(X - g > 0.12) fenceX(S, q * (g - 0.05), q * (X + 0.05), e + dir * 0.04, yp); } S.sign(text, q * (X + LW / 2), yp + 2.12, e + dir * 0.12, 1.75, 0.3, fwd); };
    if(t === "F" || t === "B"){
      const yb = rl + 6.85, hall = t === "B", z1 = hall ? 3.0 : 1.2, z0 = hall ? -9.0 : -1.2, ze = z1 + TH + S0len(yb - yp), H = hall ? 3.2 : 2.75, exits = hall ? (two ? sides : [sg]) : [], zx = -5.2 + TH, zxe = zx + S0len(yb - gy);
      if(!fits(ze + 2.4) || !fits(-14)) return null;
      box(-X1, X1, z0, z1, yb - 0.6, yb + H + 0.3, 1); for(const q of sides) box(q * X, q * X1, z1, ze + 2.4, yp - 1, yb + 3);
      if(!hall){ box(sg * X, sg * (X + 27), -15, -2.4, gy - 1, yp + 5); if(two) box(-sg * X, -sg * (X + 17), -11, -2.4, gy - 1, yp + 2.6); }
      for(const q of exits) box(q * X1, q * (X1 + 18), -9, zxe + 14.5, gy - 1, yb + 3.6);
      put(ze - 0.05, ze + 2.3, sides); if(!hall){ put(-13.6, -3.6, [sg]); if(two) put(-8.0, -5.6, [-sg]); }
      R.zone = mm(zc + m(-16), zc + m(ze + 3));
      R.parts.push({ o, build(S){ const [a, b] = span(z0, z1), gp = {}; gp[w] = sides.map(q => [...lane(q), WT]); for(const q of exits) gp[q > 0 ? "xb" : "xa"] = [[...span(-8.4, -6.0), 2.4]];
        S.room(-(X1 - TH), X1 - TH, a, b, yb, H, gp, { under: 0.6 });
        for(const q of sides){ const [l0, l1] = lane(q); mouth(S, q, S.stair(l0, l1, m(z1 + TH), dir, yb, yp, base, { eave: q > 0 ? [0.02, 0.2] : [0.2, 0.02] }), hall ? "出口・改札 ↑" : "のりかえ・出口 ↑", base());
          for(const zz of hall ? [z0 + 0.4, (z0 + z1) / 2, z1 - 0.2] : [z0 + 0.25, z1 - 0.25]) for(const xx of [X + 0.4, X1 - 0.4]) S.column(q * xx, m(zz), base(), yb - 0.6); }
        if(!hall){ house(S, o, sg, X, ...span(-13.6, -3.6), yp, gy, bs, src.name); if(two) sideExit(S, o, -sg, X, ...span(-8.0, -5.6), yp, gy, src.name); return; }
        const zg = m(-4.2); S.gates("x", zg, -(X1 - TH), X1 - TH, yb); S.sign(src.name + "駅 改札口", 0, yb + 2.75, zg - dir * 0.2, 4.2, 0.42, bwd); S.sign("↓ のりば", 0, yb + 2.75, zg + dir * 0.2, 2.4, 0.36, fwd);
        S.ticket(-3, yb, m(z0) + dir * 0.02, dir, 3); S.bench(2.0, 4.6, yb, ...mm(m(z0 + 0.05), m(z0 + 0.5)));
        for(const q of exits){ // 外の階段: 橋の上から駅前へ
          const a0 = X1 + 0.02, L = mm(q * (a0 + 0.3), q * (a0 + 0.3 + LANE + 0.4)), gg = {}; gg[q > 0 ? "xa" : "xb"] = [[...span(-8.4, -6.0), 2.4]]; gg[w] = [[...L, WT]];
          S.room(q * (a0 + TH), q * (a0 + 0.3 + LANE + 0.4), ...span(-9.0 + TH, -5.2), yb, 2.75, gg, { under: 0.6 }); const e = S.stair(L[0], L[1], m(zx), dir, yb, gy, base), [pa, pb] = mm(e, e + dir * 14);
          for(const zz of [-8.6, -5.5]) for(const xx of [a0 + 0.4, a0 + 2.4]) S.column(q * xx, m(zz), base(), yb - 0.6);
          S.plaza(q * a0, q * (a0 + 17), pa, pb, gy, src.name, [-dir, L[0] - TH, L[1] + TH]); S.box("wall", q * (a0 + 0.02), q * (a0 + 0.2), gy, gy + 1.2, pa, pb); S.stop(q * (a0 + 0.1), pa, q * (a0 + 0.1), pb, gy, gy + 2.5, 0.2);
          S.sign(src.name + "駅", (L[0] + L[1]) / 2, gy + 2.45, e + dir * 0.12, 2.2, 0.36, fwd, "#f4f3ee", "#1c2730"); } } });
      return R; }
    if(t === "E"){
      const H = 3.1, gE = Math.min(o.g + 0.05, rl - 1.95 - 0.4 - H), Ls = S0len(yp - gE), zh = 6, zt = zh + TH + Ls, XH = X1 + 2.6, exits = two ? sides : [sg], b2 = () => Math.min(o.g, gE) - 1.2;
      if(!fits(zt + 2.5) || (src.pier && src.pier(zc - zh - 1.7, zc + zh + 1.7))) return null;
      box(-XH, XH, -zh, zh, gE - 0.5, gE + H + 0.3, 1); for(const q of sides) box(q * X, q * X1, zh, zt + 2.4, gE, yp + 3); for(const q of exits) box(q * XH, q * (XH + 15), -zh, zh, gE - 1, gE + 5);
      put(zt - 0.05, zt + 2.3, sides); R.zone = mm(zc + m(zh), zc + m(zt + 3));
      R.parts.push({ o, build(S){ const [a, b] = span(-zh, zh), gp = {}, zg = m(1.6); gp[w] = sides.map(q => [...lane(q), WT]); for(const q of exits) gp[q > 0 ? "xb" : "xa"] = [[...span(-4.4, -1.0), 2.5]];
        S.ground(-XH, XH, a, b, gE); S.room(-XH, XH, a, b, gE, H, gp, { under: 1.2, solidFloor: true }); S.gates("x", zg, -XH, XH, gE); S.sign(src.name + "駅 改札口", 0, gE + 2.7, zg - dir * 0.2, 4.2, 0.42, bwd); S.sign("↑ のりば", 0, gE + 2.7, zg + dir * 0.2, 2.4, 0.36, fwd);
        S.ticket(-3, gE, m(-zh) + dir * 0.02, dir, 3); S.bench(2.0, 4.6, gE, ...mm(m(-zh + 0.05), m(-zh + 0.5)));
        for(const q of sides){ const [l0, l1] = lane(q), e = m(zt); S.ground(l0, l1, m(zh), e, gE); S.stair(l0, l1, e, -dir, yp, gE, b2, { eave: q > 0 ? [0.02, 0.2] : [0.2, 0.02] }); mouth(S, q, e, "出口・改札 ↓", yp - 1.6); S.column(q * (X + LW / 2), e + dir * 1.9, b2(), yp - 1.6, 0.3); }
        for(const q of exits){ S.plaza(q * (XH + TH), q * (XH + 14), a, b, gE, src.name); S.sign(src.name + "駅", q * (XH + TH + 0.05), gE + 2.8, m(-2.7), 3.2, 0.42, q > 0 ? 2 : 3, "#f4f3ee", "#1c2730"); } } });
      return R; }
    if(t === "S"){ // 高架で、下に在来線などがある駅: 両側のホームからそれぞれ地上の改札へ下りる
      const H = 3.1, gE = o.g + 0.05, zh = 5, zt = zh + TH + S0len(yp - gE), XH = X1 + 3.2, b2 = () => gE - 1.2; if(!fits(zt + 2.5)) return null;
      const use = two ? sides : [sg]; R.sides = use; for(const q of use){ box(q * X, q * XH, -zh, zh, gE - 0.5, gE + H + 0.3); box(q * X, q * X1, zh, zt + 2.4, gE, yp + 3); box(q * XH, q * (XH + 13), -zh, zh, gE - 1, gE + 5); }
      put(zt - 0.05, zt + 2.3, use); R.zone = mm(zc + m(zh), zc + m(zt + 3));
      R.parts.push({ o, build(S){ const [a, b] = span(-zh, zh); for(const q of use){ const gp = {}, [l0, l1] = lane(q), e = m(zt), zg = m(1.4), [xa, xb] = mm(q * (X + TH), q * XH); gp[w] = [[l0, l1, WT]]; gp[q > 0 ? "xb" : "xa"] = [[...span(-3.8, -1.0), 2.5]];
          S.ground(xa, xb, a, b, gE); S.room(xa, xb, a, b, gE, H, gp, { under: 1.2, solidFloor: true }); S.gates("x", zg, xa, xb, gE); S.sign("改札口", (xa + xb) / 2, gE + 2.7, zg - dir * 0.2, 2.2, 0.4, bwd); S.sign("↑ のりば", (xa + xb) / 2, gE + 2.7, zg + dir * 0.2, 2.2, 0.36, fwd); S.ticket(xa + 1.2, gE, m(-zh) + dir * 0.02, dir, 2);
          S.ground(l0, l1, m(zh), e, gE); S.stair(l0, l1, e, -dir, yp, gE, b2, { eave: q > 0 ? [0.02, 0.2] : [0.2, 0.02] }); mouth(S, q, e, "出口・改札 ↓", yp - 1.6); S.column(q * (X + LW / 2), e + dir * 1.9, b2(), yp - 1.6, 0.3);
          S.plaza(q * (XH + TH), q * (XH + 12), a, b, gE, src.name); S.sign(src.name + "駅", q * (XH + TH + 0.05), gE + 2.8, m(-2.4), 3.0, 0.42, q > 0 ? 2 : 3, "#f4f3ee", "#1c2730"); } } });
      return R; }
    if(t === "U"){
      const yu = rl - 3.45, H = 2.3, z1 = 1.25, zt = z1 + TH + S0len(yp - yu), b3 = () => yu - 0.6;
      if(!fits(zt + 2.5) || !fits(-14)) return null;
      box(-X1, X1, -z1, z1, yu - 0.5, yu + H, 2); for(const q of sides) box(q * X, q * X1, -z1, zt + 2.4, yu, yp + 3); box(sg * X, sg * (X + 27), -15, -2.4, gy - 1, yp + 5); if(two) box(-sg * X, -sg * (X + 17), -11, -2.4, gy - 1, yp + 2.6);
      put(zt - 0.05, zt + 2.3, sides); put(-13.6, -3.6, [sg]); if(two) put(-8.0, -5.6, [-sg]); R.zone = mm(zc + m(-16), zc + m(zt + 3)); R.cutBank = [zc - 2.2, zc + 2.2];
      R.hole = { o, y: yu, rects: [[-(X1 - TH), X1 - TH, ...span(-z1 - 0.02, z1 + 0.14)], ...sides.map(q => [...lane(q), ...span(z1, zt)])] };
      R.parts.push({ o, build(S){ const [a, b] = span(-z1, z1), gp = {}; gp[w] = sides.map(q => [...lane(q), H - 0.02]); S.und = 2; S.room(-(X1 - TH), X1 - TH, a, b, yu, H, gp, { under: 0.5, solid: true, eave: 0, m: "cream", roof: "conc" }); S.und = 1;
        // 線路のわきからホームの裏まで: 通路の上の土と、両わきの土留め
        for(const q of sides){ S.box("conc", q * (src.at(zc).h + 2.0), q * X, yu + H, rl - 0.57, a - TH, b + TH); S.box("conc", q * (X - 0.02), q * X1, yu + H, yp + 0.3, a - TH, b + TH);
          const [l0, l1] = lane(q), e = m(zt); S.stair(l0, l1, e, -dir, yp, yu, b3, { solid: true, eave: q > 0 ? [0.02, 0.2] : [0.2, 0.02] }); S.und = 0; mouth(S, q, e, "地下道 ↓", base()); S.und = 1; } S.und = 0;
        house(S, o, sg, X, ...span(-13.6, -3.6), yp, gy, bs, src.name); if(two) sideExit(S, o, -sg, X, ...span(-8.0, -5.6), yp, gy, src.name); } });
      return R; }
    return null;
  }
  /* 構内踏切: ホームの端から坂で線路の高さへ下り、板の上を渡って、向かいの坂を上がる */
  function crossing(src, frame, zc, sg, dir, bs){
    const yp = src.yp, half = src.L / 2, run = 9.5; if(Math.abs(zc) + 8 > half || (src.solidAt && !(src.solidAt(dir * (half + 2)) && src.solidAt(dir * (half + run + 3))))) return null;
    const o1 = frame(zc, -7, 7), zE = dir * half, oc = src.at(zE + dir * (run / 2 + 1)), gy = Math.max(Math.min(o1.g + 0.05, yp - 0.32), yp - 4.4), X = o1.back, y2 = src.at(zE + dir * (run + 1.2)).y - 0.012;
    const o2 = { name: src.name, x: oc.x, z: oc.z, tx: oc.tx, tz: oc.tz, rail: oc.y, g: o1.g }, pE = src.at(zE), z0 = (pE.x - o2.x) * o2.tx + (pE.z - o2.z) * o2.tz;
    const lat = (q) => { const l = q * (pE.h + src.E + src.W), x = pE.x + pE.tz * l, z = pE.z - pE.tx * l; return (x - o2.x) * o2.tz - (z - o2.z) * o2.tx; }, R = { type: "X", z: zc, parts: [], open: [{ sg, z0: zc - 5, z1: zc + 5 }], endGap: dir, zone: [zc - 7, zc + 7], boxes: [[...mm(sg * X, sg * (X + 27)), -7, 7, gy - 1, yp + 5, 0]] };
    const xr = Math.max(Math.abs(lat(1)), Math.abs(lat(-1))); R.boxes2 = [o2, [[-xr, xr, ...mm(z0, z0 + dir * (run + 3.4)), y2 - 0.3, y2 + 2.4, 3]]]; R.xing = mm(zE, zE + dir * (run + 4));
    R.parts.push({ o: o1, build(S){ house(S, o1, sg, X, -5, 5, yp, gy, bs, src.name); } });
    R.parts.push({ o: o2, build(S){ const zb = z0 + dir * run, za = z0 - dir * 0.3, ze = zb + dir * 2.6, xs = [lat(1), lat(-1)];
      for(const xo of xs){ const sx = Math.sign(xo), xi = xo - sx * 1.9, xm = (xi + xo) / 2; S.slope("conc", xi, xo, z0, zb, y2 - 1.2, yp - 0.003, y2 - 1.2, y2); S.walk(xm, za, xm, z0, 0.95, yp, yp, true); S.walk(xm, z0, xm, zb + dir * 0.05, 0.95, yp, y2, true);
        for(const x of [xi + sx * 0.05, xo - sx * 0.05]){ for(const h of [0.45, 0.95]) S.slope("rail", x - 0.022, x + 0.022, z0, zb, yp + h, yp + h + 0.044, y2 + h, y2 + h + 0.044); for(let i = 0; i <= 5; i++){ const u = i / 5, y = yp + (y2 - yp) * u, z = z0 + (zb - z0) * u; S.box("frame", x - 0.025, x + 0.025, y - 0.1, y + 0.97, z - 0.025, z + 0.025); } S.stop(x, z0, x, zb, y2 - 0.5, yp + 1.5, 0.08); }
        S.box("conc", xi - sx * 0.1, xo, y2 - 1.2, y2, zb, ze); fenceZ(S, xo - sx * 0.05, zb, ze, y2);
        S.sign("左右をよく見て渡ろう", xo - sx * 0.1, y2 + 1.75, (zb + ze) / 2, 1.6, 0.32, sx > 0 ? 3 : 2, "#e8b320", "#1c1c1c", 0.2); for(const d of [-0.86, 0.86]) S.column(xo - sx * 0.05, (zb + ze) / 2 + d, y2, y2 + 1.95, 0.03, "frame"); }
      const [a, b] = mm(xs[0], xs[1]), [z2, z3] = mm(zb, ze); S.box("board", a + 1.95, b - 1.95, y2 - 0.16, y2 - 0.002, z2, z3); for(const z of [z2 + 0.1, z3 - 0.22]) S.box("yellow", a + 1.95, b - 1.95, y2 - 0.01, y2 + 0.003, z, z + 0.12);
      S.walk(a, (zb + ze) / 2, b, (zb + ze) / 2, 1.3, y2, y2, true); S.stop(a, ze, b, ze, y2 - 0.3, y2 + 1.8, 0.05); S.stop(a + 1.9, zb, b - 1.9, zb, y2 - 0.3, y2 + 1.8, 0.05); } });
    return R;
  }
  /* ---- 形を作る・捨てる（近い駅だけ） ---- */
  let lastT = 0; const root = new THREE.Group(); root.name = "ekikit"; const NEAR = 1100, FAR = 1400;
  function show(it){ const g = new THREE.Group(); g.name = "eki_" + it.name; const K = StaKit.Kit(); for(const pt of it.parts){ try { pt.build(maker(pt.o, K)); } catch(e){ console.warn("ekikit", it.name, e); } } K.build(g, { name: "stakit" }); StaKit.holdLabels(g, "eki:"); it.mesh = g; root.add(g); try { RailEnv.now(g); } catch(e){} return g; }
  function hide(it){ if(!it.mesh) return; root.remove(it.mesh); it.mesh.traverse(q => { if(q.geometry) q.geometry.dispose(); }); StaKit.freeLabels(it.mesh, "eki:"); it.mesh = null; }
  function tick(c, force, city){ /* city: 街の駅だけ（山陽本線の西の区間では、広域の駅のホームが別の作りになる） */ const now = performance.now(); if(!force && now - lastT < 500) return; lastT = now; if(!root.parent) scene.add(root); const k = LITE ? 0.6 : 1;
    let b = null, bd = 1e9; for(const it of items){ if(city && (it.type !== "C" || it.jx)){ hide(it); continue; } const o = it.parts[0].o, d = Math.hypot(o.x - c.x, o.z - c.z); if(!it.mesh && d < NEAR * k && d < bd){ b = it; bd = d; } else if(it.mesh && d > FAR * k) hide(it); }
    if(b) show(b); holeTick(c); }
  // 地下道: 地形の三角形を、いちばん近い駅の通路の中だけ描かない（terrainFX の uEk）
  const EK_U = { uEkO: { value: new THREE.Vector4(0, 0, 0, 1) }, uEkY: { value: new THREE.Vector2(0, 0) }, uEkR: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) } };
  function holeTick(c){ let b = null, bd = 420; for(const it of items) if(it.hole){ const d = Math.hypot(it.hole.o.x - c.x, it.hole.o.z - c.z); if(d < bd){ bd = d; b = it.hole; } }
    if(!b){ EK_U.uEkY.value.set(0, 0); return; } EK_U.uEkO.value.set(b.o.x, b.o.z, b.o.tx, b.o.tz); EK_U.uEkY.value.set(b.y - 1, 1); b.rects.forEach((r, i) => EK_U.uEkR.value[i].set(r[0], r[1], r[2], r[3])); }
  const EK_HEAD = "uniform vec4 uEkO; uniform vec2 uEkY; uniform vec4 uEkR[3];\n", EK_GLSL = "if(uEkY.y > 0.5 && vTW.y > uEkY.x){ vec2 eq = vTW.xz - uEkO.xy; vec2 el = vec2(eq.x * uEkO.w - eq.y * uEkO.z, eq.x * uEkO.z + eq.y * uEkO.w); for(int i = 0; i < 3; i++){ vec4 r = uEkR[i]; if(el.x > r.x && el.x < r.y && el.y > r.z && el.y < r.w) discard; } }";
  const loc = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return [dx * o.tz - dz * o.tx, dx * o.tx + dz * o.tz]; };
  // 駅前の広場・高架下の床より上に出る地形を下げる（地形の三角形が広場にかかる所。頂点を床の下 0.15m まで）
  function lowerTerrain(pos, idx){ if(!pads.length) return 0; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for(let v = 0; v < pos.length; v += 3){ const x = pos[v], z = pos[v + 2]; if(x < x0) x0 = x; if(x > x1) x1 = x; if(z < z0) z0 = z; if(z > z1) z1 = z; }
    for(const p of pads){ const o = p.o, mx = (p.x0 + p.x1) / 2, mz = (p.z0 + p.z1) / 2, cx = o.x + mx * o.tz + mz * o.tx, cz = o.z - mx * o.tx + mz * o.tz, r = Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 2 + 1; if(cx + r < x0 || cx - r > x1 || cz + r < z0 || cz - r > z1) continue;
      const A = [p.x0 - 0.4, p.x1 + 0.4, p.z0 - 0.4, p.z1 + 0.4], C4 = [[A[0], A[2]], [A[0], A[3]], [A[1], A[2]], [A[1], A[3]]], ty = p.y - 0.15;
      for(let t = 0; t + 2 < idx.length; t += 3){ const V = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]; if(Math.min(pos[V[0]], pos[V[1]], pos[V[2]]) > cx + r || Math.max(pos[V[0]], pos[V[1]], pos[V[2]]) < cx - r || Math.min(pos[V[0] + 2], pos[V[1] + 2], pos[V[2] + 2]) > cz + r || Math.max(pos[V[0] + 2], pos[V[1] + 2], pos[V[2] + 2]) < cz - r) continue;
        if(pos[V[0] + 1] <= ty && pos[V[1] + 1] <= ty && pos[V[2] + 1] <= ty) continue; const P = V.map(v => loc(o, pos[v], pos[v + 2])), xs = P.map(q => q[0]), zs = P.map(q => q[1]);
        if(Math.max(...xs) < A[0] || Math.min(...xs) > A[1] || Math.max(...zs) < A[2] || Math.min(...zs) > A[3]) continue;
        let sep = false; for(let e = 0; e < 3 && !sep; e++){ const a = P[e], b = P[(e + 1) % 3], c = P[(e + 2) % 3], nx = b[1] - a[1], nz = a[0] - b[0], s = Math.sign(nx * (c[0] - a[0]) + nz * (c[1] - a[1])) || 1; sep = C4.every(q => s * (nx * (q[0] - a[0]) + nz * (q[1] - a[1])) < 0); }
        if(sep) continue; for(const v of V) if(pos[v + 1] > ty){ pos[v + 1] = ty; n++; } } }
    return n; }
  // 街の外の建物・木（OuterTown・RuralScatter）を置かない所
  function blocked(x, z, r){ for(const it of items){ const o = it.parts[0].o; if(Math.abs(x - o.x) > 90 || Math.abs(z - o.z) > 90) continue; const [a, b] = loc(o, x, z); for(const B of it.boxes) if(a > B[0] - r && a < B[1] + r && b > B[2] - r && b < B[3] + r) return true; }
    return false; }
  const doorAt = (it, sg, z) => !!it && it.open.some(q => q.sg === sg && z > q.z0 && z < q.z1);
  return { maker, near, addPiece, plan, custom, tick, show, hide, root, lowerTerrain, blocked, doorAt, loc, EK_U, EK_HEAD, EK_GLSL, get pieces(){ return list; }, items, pads, log, mat, stepsX, rail, pad, house, KIND, S0len, RISE, TREAD, LAND, FMAX, LANE, TH, WT, WB };
})();
window.__EkiKit = EkiKit;
