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
