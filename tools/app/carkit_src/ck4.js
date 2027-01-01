  /* ================= ダッシュボード ================= */
  // x0〜x1 に、断面 f(x) = [[z, y], ...] を並べた面。車内の幅からはみ出さない
  function strip(B, X, key, f, x0, x1, d) { const n = Math.max(2, Math.round((x1 - x0) / 0.05)), G = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); G.push(f(x).map(([z, y]) => { const m = X.inX(Math.min(z, X.z0 - 0.02), Math.min(y, X.beltY(Math.min(z, X.z0 - 0.02)))) + 0.010; return [clamp(x, -m, m), y, z]; })); } return skin(B, key, G, { d: d || [0, 0.5, -1] }); }
  // 計器のひさし: 前が低く、運転者の側が高い、丸みのある覆い
  function hood(B, key, o) { const { x, y, z0, z1, w, h } = o, p = o.p || 0.45, G = [], In = [], na = 18, nz = 6; const arc = (W, H, Y) => { const r = []; for (let i = 0; i <= na; i++) { const a = Math.PI * i / na, c = Math.cos(a), s = Math.sin(a); r.push([x + Math.sign(c) * Math.pow(Math.abs(c), p) * W / 2, Y + Math.pow(s, o.q || 0.6) * H]); } return r; };
    for (let i = 0; i <= nz; i++) { const f = i / nz, H = h * Math.pow(f, 0.55), z = lerp(z0, z1, f); G.push(arc(w * lerp(0.80, 1, Math.pow(f, 0.6)), H, y - 0.012).map((q) => [q[0], q[1], z])); }
    const lip = [[0, 0], [-0.006, -0.004], [-0.004, -0.013], [0.006, -0.017]]; for (const [dz, dr] of lip) G.push(arc(w + dr * 2, h + dr, y - 0.012).map((q) => [q[0], q[1], z1 + dz]));
    skin(B, key, G, { p: [x, y - 0.05, (z0 + z1) / 2] });
    for (const [f, dr] of [[0, 0.017], [1, 0.022]]) In.push(arc(w - dr * 2, h - dr, y - 0.012).map((q) => [q[0], q[1], lerp(z1 + 0.006, z1 + (o.deep || 0.10), f)])); skin(B, K(0x101113, 0), In, { d: [0, -1, -0.2] }); }
  // 計器の面を置く枠。後で動く絵をここに重ねる
  function meterBox(B, X, o) { const M = panel(o.x, o.y, o.z, o.tilt), s = Bld(); s.rb(K(0x0c0d0e, 11), o.w + 0.030, o.h + 0.024, 0.030, 0.010, 0, 0, -0.018); ringXY(s, K(0x17181a, 11), o.w, o.h, o.rc || 0.012, 0.010, 0.006, 0.014); // Meter binnacle: projecting upper visor with rolled edge and shaded side returns.
    const w=o.w*.5,h=o.h*.5;
    const profile=[[-w-.008,.003,.007],[-w-.005,h*.69,.024],[-w*.86,h+.006,.044],[-w*.45,h+.014,.047],[0,h+.015,.049],[w*.45,h+.014,.047],[w*.86,h+.006,.044],[w+.005,h*.69,.024],[w+.008,.003,.007]];
    s.tube(K(0x22252a,11),profile,.006,.01,8,true);
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),d=(a[2]+b[2])/2;
      s.rb(K(0x191b20,11),L+.004,.009,d+.012,.003,(a[0]+b[0])/2,(a[1]+b[1])/2,d/2-.005,0,0,Math.atan2(b[1]-a[1],b[0]-a[0]));
    }
    B.add(s, M); X.meter = Object.assign({ M: M.clone().multiply(mtx(0, 0, 0.0012)) }, o); }
  function screenBox(B, X, o) { const M = panel(o.x, o.y, o.z, o.tilt, o.yaw), s = Bld(); if (o.free) s.rb(o.fr || BLK, o.w + 0.030, o.h + 0.030, 0.018, 0.006, 0, 0, -0.0095); else { s.rb(BLK, o.w + 0.030, o.h + 0.028, 0.012, 0.005, 0, 0, -0.0065); ringXY(s, o.fr || K(0x1b1c1e, 11), o.w + 0.030, o.h + 0.028, 0.008, 0.006, 0.004, 0.02); }
    if (o.keys) btnsV(s, o.keys, o.w / 2 + 0.008, o.h); B.add(s, M); X.screen = Object.assign({ M: M.clone().multiply(mtx(0, 0, 0.0002)) }, o); }
  const btnsV = (s, n, x, h) => { for (const e of [-1, 1]) for (let i = 0; i < n; i++) s.box(K(0xcfd4d6, 8), 0.007, 0.002, 0.0008, e * x, (i - (n - 1) / 2) * h / n, 0.0002); };
  // エアコンの操作盤: dial = 丸いつまみ 3 つ、auto = 自動（表示とボタン）
  function climate(B, M, o) { const s = Bld(), w = o.w || 0.22, h = o.h || 0.065; s.rb(o.key || K(0x1d1f22, 11), w, h, 0.012, 0.006, 0, 0, -0.005);
    if (o.kind === "dial") for (const x of [-1, 0, 1]) { knob(s, x * w * 0.33, 0, h * 0.36, o.knob || K(0x2b2e31, 11)); for (let i = 0; i < 7; i++) { const a = (-130 + i * 43) * D2R; s.box(K(i < 3 ? 0x86b7e8 : i > 3 ? 0xe88a7a : 0xe8e8e2, 8), 0.0035, 0.0035, 0.001, x * w * 0.33 + Math.sin(a) * h * 0.47, Math.cos(a) * h * 0.47, 0.0014); } }
    else { s.rb(BLK, w * 0.42, h * 0.46, 0.004, 0.002, 0, h * 0.20, 0.0008); txtLcd(s, w * 0.42, h * 0.46, 0, h * 0.20, 0.0032); btns(s, 0, -h * 0.24, 6, w * 0.115, h * 0.30, w * 0.022, o.btn || K(0x2a2d30, 11)); if (o.knobs) for (const e of [-1, 1]) knob(s, e * w * 0.38, h * 0.18, h * 0.24, o.knobK || CHR); else for (const e of [-1, 1]) btns(s, e * w * 0.36, h * 0.20, 2, w * 0.075, h * 0.34, w * 0.02, o.btn || K(0x2a2d30, 11)); }
    B.add(s, M); }
  const txtLcd = (s, w, h, x, y, z) => { s.card("@lcd:ac", w * 0.94, h * 0.90, x, y, z); };
  // 非常点滅の赤い三角のスイッチ
  const hazard = (B, M, s0) => B.add(sub((s) => { const q = s0 || 0.026; s.rb(K(0x222427, 11), q * 1.35, q, 0.010, 0.003, 0, 0, 0); s.card("@haz", q * 0.92, q * 0.80, 0, 0, 0.0056); }), M);
  // 足もとのアンダーカバー・運転席の右下の小さいスイッチ・ボンネットを開けるレバー
  function kneeR(B, X, x, y, z, tilt) { B.add(sub((s) => { s.rb(K(0x17191b, 11), 0.105, 0.036, 0.010, 0.004, 0, 0, 0); btns(s, 0, 0, 3, 0.028, 0.026, 0.004, K(0x26292c, 11)); }), panel(x, y, z, tilt)); }
  function glovebox(B, X, x, y, z, w, h, tilt, hk) { B.add(sub((s) => { seam(s, w, h, 0, 0, 0.001); s.rb(hk || K(0x2a2c2f, 11), 0.090, 0.022, 0.010, 0.004, 0, h / 2 - 0.034, 0.003); }), panel(x, y, z, tilt)); }
  function pedals(X) { const [hx, , hz] = X.T.hub, z = X.T.pz !== undefined ? X.T.pz : X.z0 - 0.34, y = X.fl, o = {}; for (const k of ["gas", "brk"]) { const P = PEDAL[k], B = Bld(), key = X.T.pedM ? K(0xb4b8bb, 3) : K(0x1a1b1d, 7); B.add(sub((s) => { s.rb(key, P.w, P.h, 0.014, 0.006, 0, 0, 0); for (let i = 0; i < (k === "gas" ? 6 : 4); i++) s.box(RUB, P.w * 0.84, 0.004, 0.006, 0, (i - (k === "gas" ? 2.5 : 1.5)) * P.h / (k === "gas" ? 7 : 5), 0.007); s.tube(K(0x222426, 11), [[0, 0.02, -0.01], [0, 0.10, -0.05], [0, 0.26, -0.06]], 0.009, 0.03, 7); }), panel(0, 0, 0, 34)); o[k] = { B, p: [hx - P.x, y + (k === "gas" ? 0.13 : 0.19), z + (k === "gas" ? 0.03 : 0)] }; }
    return o; }
  const footrest = (B, X) => B.rb(K(0x1b1c1e, 7), 0.080, 0.22, 0.020, 0.008, X.T.hub[0] + 0.17, X.fl + 0.12, X.z0 - 0.36, 0.75);
  // 床のマット
  function mats(B, X, hex, list) { for (const [x, z, w, l] of list) { B.rb(K(hex, 5), w, 0.014, l, 0.006, x, X.fl + 0.010 + (X.T.floorAt ? X.T.floorAt(z) : 0), z); B.rb(RUB, w * 0.5, 0.006, l * 0.4, 0.003, x, X.fl + 0.018, z + l * 0.1); } }
  // 前の座席の間の台（肘掛け・小物入れ・飲み物の穴・駐車ブレーキ）
  function console_(B, X, o) { const y0 = X.fl, { x, z0, z1, h0, h1, w } = o, key = K(o.c, o.k || 0), G = []; for (let i = 0; i <= 10; i++) { const f = i / 10, z = lerp(z0, z1, f), h = lerp(h0, h1, ss(0, 1, f)); G.push([[-1, 0], [-1, 0.7], [-0.97, 0.93], [-0.84, 1], [0, 1], [0.84, 1], [0.97, 0.93], [1, 0.7], [1, 0]].map(([u, v]) => [x + u * w / 2, y0 + v * h, z])); } skin(B, key, G, { p: [x, y0, (z0 + z1) / 2] }); for (const [r, d] of [[G[0], -1], [G[10], 1]]) skin(B, key, [r, r.map((p) => [x, p[1], p[2]])], { d: [0, 0, d] });
    X.conY = (z) => y0 + lerp(h0, h1, ss(0, 1, clamp((z - z0) / (z1 - z0), 0, 1))); }
  const cup = (B, x, y, z, r, tr) => { B.cyl(K(0x0d0e0f, 11), r, 0.004, x, y + 0.001, z, 0, 0, 0, 24); B.add(sub((s) => ringXY(s, tr || K(0x2b2d30, 11), r * 2, r * 2, r - 1e-3, 0.006, 0.004, 0.006)), mtx(x, y + 0.002, z, -Math.PI / 2)); };
  // 変速レバー。kind: gate（溝つきの長いレバー）/ joy（小さなつまみ）/ panel（計器盤から出る短いレバー）/ truck
  function shifter(kind, o) { const B = Bld(); if (kind === "joy") { B.cyl(o.k || BLK, 0.020, 0.018, 0, 0.012, 0, 0, 0, 0, 20, 0.015); pad(B, o.k || BLK, { w: 0.046, l: 0.050, t: 0.030, r: 0.014, nu: 2, nv: 2 }, mtx(0, 0.052, 0)); B.box(o.t || CHR, 0.030, 0.0012, 0.030, 0, 0.0525, 0); }
    else if (kind === "panel") { B.tube(CHR, [[0, 0, 0], [0, 0.03, -0.05], [0, 0.055, -0.085]], 0.008, 0.02, 10); pad(B, o.k || K(0x1b1c1e, 2), { w: 0.046, l: 0.070, t: 0.044, r: 0.018, nu: 2, nv: 3 }, mtx(0, 0.090, -0.098, -0.75)); B.rb(CHR, 0.012, 0.018, 0.014, 0.004, -0.024, 0.078, -0.094); }
    else { const L = o.L || 0.13; B.cyl(CHR, 0.0075, L, 0, L / 2, 0, 0, 0, 0, 12); if (o.boot) { const G = []; for (const [f, r] of [[0, 0.052], [0.15, 0.046], [0.3, 0.034], [0.42, 0.030], [0.55, 0.021], [0.75, 0.014]]) { const q = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, e = 0.75; q.push([Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e) * r, f * L, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e) * r]); } G.push(q); } skin(B, o.boot, G, { p: [0, 0, 0] }, true); }
      pad(B, o.k || K(0x1c1d1f, 2), { w: 0.050, l: 0.062, t: 0.085, r: 0.022, nu: 2, nv: 2 }, mtx(0, L + 0.055, 0.004, 0.10)); B.rb(o.t || CHR, 0.034, 0.003, 0.040, 0.0014, 0, L + 0.0555, 0.004, 0.10); B.rb(CHR, 0.010, 0.022, 0.018, 0.004, -0.025, L + 0.022, 0.004); }
    return B; }
  // 変速の位置の印（P R N D の並び）
  const gate = (B, M, w, h, key) => B.add(sub((s) => { s.rb(key || BLK, w, h, 0.006, 0.003, 0, 0, 0); s.box(DRK, 0.012, h * 0.80, 0.001, w * 0.10, 0, 0.0034); s.card("@prnd", h * 0.80 / 5, h * 0.80, -w * 0.26, 0, 0.0036); }), M);
  const pic = (B, name, w, h, M) => B.add(sub((s) => s.card("@" + name, w, h, 0, 0, 0)), M);
  // 前の窓の左上の車検の印（2023 年からの決まりどおり、運転者の側の上 = 右上に貼る）と、点検の丸い印（左上）
  function stickers(B, X) { const th = glassTilt(X) * D2R, L = Math.hypot(X.z0 - X.zr1, X.P.yR(X.zr1 - X.zo) - X.P.yR(X.z0 - X.zo)), at = (s, half) => { const v = 1 - (0.075 + half) / L, z = lerp(X.z0 - 0.02, X.zr1 + 0.02, v) - X.zo, h = X.P.ghH(z); return glassPt(X, s * (h[X.P.nF + 1][0] - 0.075 - half), v); }, a = at(-1, 0.02), b = at(1, 0.03); /* 上のふちから 7.5cm、柱の内側から 7.5cm */ for (const [p, n, s] of [[a, "shaken", 0.040], [b, "tenken", 0.060]]) B.add(sub((q) => q.card("@" + n, s, s, 0, 0, 0)), panel(p[0], p[1] - 0.012, p[2] - 0.012, -th / D2R)); }
