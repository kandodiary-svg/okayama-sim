/* v184: 自動改札機（GateKit）。JR 西日本の駅の自動改札機の形を、駅の部品キット（StaKit）の材質で作る。
   - 本体は角の丸い箱（上の縁は面取り）、濃い色の天板、青い帯、通路側の面にセンサーの窓・扉の出る切れ目
   - 両端: IC カードの読み取り部（傾いた青く光る面）・きっぷの投入口・小さな表示器（画面）、端の面に進入できるかの表示（緑の矢印／赤の進入禁止）
   - 取り出し口は真ん中の近く（出る側）
   - 扉（フラップ）は「常に開いている」型（JR の改札機と同じ）。通れない向きから入ると、両側の扉が閉まり「ピンポーン」と鳴る
   - 通るときは IC の読み取りで「ピッ」と鳴り、その通路の表示器に残額が出る
   使い方（キットの座標で）:
     const R = GateKit.row(K, F, { cabs: [[x, z], ...], ry, mode: (j) => ({ p: +z の端から入れるか, m: −z の端から入れるか }), name: "中央改札口" });
     キットを build したあと GateKit.attach(R, parent, toWorld?)。毎フレーム GateKit.update(R, dt, x, z, onFloor) で動く（x,z はキットの座標）。
     R.blocks: 扉が閉じた時の当たり（{x0,x1,z0,z1}、開いている間は x0>x1） */
const GateKit = (() => {
  const DA = 0.62, DY = 0.03, SW = 0.185, SH = 0.078;   // 表示器: 傾き・台の中心の高さ（天板から）・画面の幅・高さ
  const L = 1.8, W = 0.22, H = 1.0, ZF = 0.0, FL = 0.355, FH = 0.42, FY = 0.46;   // 長さ・幅・高さ、扉の位置（真ん中）・扉の出る長さ・高さ・下端
  let M = null;
  function mats(){ if(M) return M; const P = StaKit.paint, c = StaKit.cols();
    M = { body: P(0xd6d9d8, .38, .22, 0, "aged"), side: P(0xc5c9c9, .42, .25), deck: P(0x252a31, .34, .18), kick: P(0x2b2d2f, .7, .1), blue: P(0x0a62b4, .4, .2),
      silver: c.silver, slit: P(0x0b0c0e, .6, .05), smoke: P(0x14181c, .08, .55), bezel: P(0x3a3f46, .3, .5), flap: P(0x737d87, .32, .12), rubber: c.rubber, trim: P(0x8e9498, .3, .65),
      reader: P(0x10151c, .12, .3) };
    M.flap.userData.noCast = true;
    return M; }
  // 角の丸い長方形（平面 x × z）を高さ方向に押し出した形。y は 0..h
  const GEO = new Map();
  function slab(w, len, r, h, bev){ const k = [w, len, r, h, bev].join("/"); if(GEO.has(k)) return GEO.get(k);
    const s = new THREE.Shape(), x0 = -w / 2 + bev, x1 = w / 2 - bev, y0 = -len / 2 + bev, y1 = len / 2 - bev, rr = Math.max(0.005, r - bev);
    s.moveTo(x0 + rr, y0); s.lineTo(x1 - rr, y0); s.quadraticCurveTo(x1, y0, x1, y0 + rr); s.lineTo(x1, y1 - rr); s.quadraticCurveTo(x1, y1, x1 - rr, y1);
    s.lineTo(x0 + rr, y1); s.quadraticCurveTo(x0, y1, x0, y1 - rr); s.lineTo(x0, y0 + rr); s.quadraticCurveTo(x0, y0, x0 + rr, y0);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 5 });
    g.rotateX(-Math.PI / 2); g.translate(0, bev, 0); g.computeVertexNormals(); const out = g.toNonIndexed(); out.computeVertexNormals(); GEO.set(k, out); return out; }
  // 端の面の表示（緑の矢印は通路の向き（見る人の左）を指す。赤は進入禁止）
  const IND = {};
  function indicator(kind){ if(IND[kind]) return IND[kind];
    return IND[kind] = StaKit.label(128, 128, (c, w, h) => { c.fillStyle = "#0b0d10"; c.fillRect(0, 0, w, h);
      if(kind === "go"){ c.fillStyle = "#3dff7a"; c.beginPath(); c.moveTo(18, 64); c.lineTo(62, 22); c.lineTo(62, 46); c.lineTo(110, 46); c.lineTo(110, 82); c.lineTo(62, 82); c.lineTo(62, 106); c.closePath(); c.fill(); }
      else if(kind === "stop"){ c.fillStyle = "#ff2d2d"; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill(); c.fillStyle = "#0b0d10"; c.fillRect(30, 55, 68, 18); }
      else { c.fillStyle = "#1a1e24"; c.fillRect(8, 8, w - 16, h - 16); } }, kind === "off" ? 0 : 1.6, "gateInd/" + kind); }
  // IC の読み取り面（青く光る枠と、カードと電波の絵）
  function readerMat(){ return StaKit.label(256, 224, (c, w, h) => { c.fillStyle = "#0a1220"; c.fillRect(0, 0, w, h);
      c.strokeStyle = "#39a3ff"; c.lineWidth = 12; c.beginPath(); c.roundRect(12, 12, w - 24, h - 24, 26); c.stroke();
      c.fillStyle = "#1d64c8"; c.beginPath(); c.roundRect(28, 28, w - 56, h - 56, 16); c.fill();
      c.fillStyle = "#e8f3ff"; c.font = "900 72px Arial"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("IC", 104, 118);
      c.strokeStyle = "#e8f3ff"; c.lineWidth = 8; for(const r of [26, 44, 62]){ c.beginPath(); c.arc(150, 118, r, -0.7, 0.7); c.stroke(); } }, 1.1, "gateReader"); }
  // 待っている時の表示器の画面
  function idleMat(){ return StaKit.label(256, 108, (c, w, h) => { c.fillStyle = "#06244f"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#ffffff"; c.font = "800 40px " + JPF(); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("IC・きっぷ", w / 2, 40);
      c.font = "600 22px " + JPF(); c.fillStyle = "#b9d5ff"; c.fillText("ご利用いただけます", w / 2, 84); }, 0.9, "gateIdle2"); }
  const JPF = () => "'Noto Sans JP','Noto Sans CJK JP','Hiragino Sans','Meiryo',sans-serif";
  function stopMat(){ return StaKit.label(256, 108, (c, w, h) => { c.fillStyle = "#3a0606"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#ff3b3b"; c.beginPath(); c.arc(44, h / 2, 28, 0, 7); c.fill(); c.fillStyle = "#3a0606"; c.fillRect(25, h / 2 - 7, 38, 14);
      c.fillStyle = "#ffffff"; c.font = "800 30px " + JPF(); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("進入できません", 162, h / 2, 176); }, 0.9, "gateStopScr2"); }

  // 1 台の改札機（キットの座標で、群 g の中。+z と −z の端の役目 ends = { p: "go"|"stop"|"off", m: … }）
  function cabinet(K, g, ends, wideSide){
    const m = mats();
    K.geo(g, m.kick, slab(W - 0.03, L - 0.04, 0.06, 0.07, 0), 0, 0, 0);
    K.geo(g, m.body, slab(W, L, 0.075, 0.87, 0.012), 0, 0.06, 0);
    K.geo(g, m.blue, slab(W + 0.006, L - 0.02, 0.07, 0.03, 0), 0, 0.885, 0);
    K.geo(g, m.trim, slab(W + 0.012, L, 0.075, 0.012, 0), 0, 0.915, 0);
    K.geo(g, m.deck, slab(W + 0.05, L + 0.03, 0.09, 0.07, 0.014), 0, 0.927, 0);
    for(const sx of [-1, 1]){ const xf = sx * (W / 2 + 0.0015), ry = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      // 通路側の面: 人を見るセンサーの窓（2 段）、扉の出る縦の切れ目、足元の黒い帯
      for(const y of [0.36, 0.7]) for(const zz of [-1, 1]) K.sheet(g, m.smoke, xf, y, zz * 0.43, 0.62, 0.02, ry);   // 扉の前後に分かれた窓
      K.sheet(g, m.slit, xf, FY + FH / 2 + 0.02, ZF, 0.034, FH + 0.07, ry);
      K.sheet(g, m.side, sx * (W / 2 + 0.0008), 0.49, 0, L - 0.2, 0.6, ry);
    }
    for(const s of [1, -1]){ const ze = s * (L / 2), ry = s > 0 ? 0 : Math.PI;
      // 端の面: 進入の表示（緑の矢印・赤）
      K.box(g, m.bezel, 0, 0.79, ze - s * 0.004, 0.15, 0.13, 0.02);
      K.sheet(g, indicator(ends[s > 0 ? "p" : "m"] || "off"), 0, 0.79, ze + s * 0.0075, 0.115, 0.1, ry);
      // IC の読み取り部（天板の端、手前へ傾く）
      const zr = s * (L / 2 - 0.15), yT = 1.0;
      K.box(g, m.reader, 0, yT + 0.035, zr, W + 0.02, 0.05, 0.2, s * 0.26);
      K.sheet(g, readerMat(), 0, yT + 0.062, zr + s * 0.008, W - 0.01, 0.17, ry, -Math.PI / 2 + 0.26);
      // きっぷの投入口（銀の縁と黒い切れ目、通る向きに直角）
      const zi = s * (L / 2 - 0.4);
      K.box(g, m.silver, 0, yT + 0.008, zi, 0.15, 0.014, 0.055); K.box(g, m.slit, 0, yT + 0.0155, zi, 0.11, 0.002, 0.008);
      // 表示器（立てた小さな画面。入ってくる人の方を向いて少し上向き）
      const zd = s * (L / 2 - 0.58);
      // 天板から斜めに立ち上がる台の、手前の斜めの面に埋め込んだ画面
      K.box(g, m.deck, 0, yT + DY, zd, W - 0.005, 0.1, 0.05, -s * DA);
      if(ends[s > 0 ? "p" : "m"] !== "off") K.sheet(g, ends[s > 0 ? "p" : "m"] === "stop" ? stopMat() : idleMat(), 0, yT + DY + 0.0262 * Math.sin(DA), zd + s * 0.0262 * Math.cos(DA), SW, SH, ry, -DA);
      // きっぷの取り出し口（出る側＝反対の端寄り。天板の上の黒い口）
      const zo = -s * 0.15;
      K.box(g, m.silver, 0, yT + 0.006, zo, 0.15, 0.01, 0.07); K.box(g, m.slit, 0, yT + 0.0115, zo, 0.12, 0.002, 0.045);
    }
  }
  // 扉（フラップ）の形: 蝶番 (0,0,0) から +x へ FL、高さ FH、厚さ 2.2cm。先はゴム
  let FGEO = null;
  function flapGeo(){ if(FGEO) return FGEO;
    const parts = [];
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(FL - 0.03, 0); sh.quadraticCurveTo(FL, 0, FL, 0.04); sh.lineTo(FL, FH - 0.06); sh.quadraticCurveTo(FL, FH, FL - 0.06, FH); sh.lineTo(0, FH); sh.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -0.011);
    const n = g.toNonIndexed(); n.computeVertexNormals();
    const cnt = n.attributes.position.count; n.setAttribute("aSky", new THREE.BufferAttribute(new Float32Array(cnt).fill(0.22), 1)); n.setAttribute("aEdge", new THREE.BufferAttribute(new Float32Array(cnt), 1));
    FGEO = n; return n; }

  /* 改札の列。cabs: 改札機の位置（キットの座標）、ry: 向き（改札機の長さ = その向きの z）。mode(j): 通路 j（cabs[j] と cabs[j+1] の間）の { p, m } */
  function row(K, F, o){
    const n = o.cabs.length, ry = o.ry || 0, ax = [Math.cos(ry), -Math.sin(ry)], az = [Math.sin(ry), Math.cos(ry)];   // 局所の +x・+z のキットでの向き
    const next = n > 1 ? Math.sign((o.cabs[1][0] - o.cabs[0][0]) * ax[0] + (o.cabs[1][1] - o.cabs[0][1]) * ax[1]) : 1;   // 次の改札機が局所の +x 側か
    const modes = []; for(let j = 0; j < n - 1; j++) modes.push(o.mode ? o.mode(j) : { p: true, m: true });
    const R = { name: o.name || "", aisles: [], flaps: [], blocks: [], ry, ax, az, F, mesh: null, state: { a: -1, side: 0, t: 0, done: false, ng: false, msgT: 0 } };
    const FM = (F || K.root).M;
    for(let k = 0; k < n; k++){
      const [x, z] = o.cabs[k], g = K.group(F, x, o.y || 0, z, ry);
      // 端 s の読み取りは、入ってくる人の左（局所 −s·x）の通路の分
      const aisleOf = (s) => { const side = -s; const j = side === next ? k : k - 1; return j >= 0 && j < n - 1 ? j : -1; };
      const st = (s) => { const j = aisleOf(s); if(j < 0) return "off"; const md = modes[j]; return (s > 0 ? md.p : md.m) ? "go" : "stop"; };
      cabinet(K, g, { p: st(1), m: st(-1) });
      K.block(g, 0, 0, W + 0.06, L + 0.06);
      // 扉: 両側の通路へ（端の改札機は通路の側だけ）
      for(const side of [-1, 1]){ const j = side === next ? k : k - 1; if(j < 0 || j >= n - 1) continue;
        const loc = new THREE.Matrix4().makeRotationY(ry).setPosition(x, o.y || 0, z);
        R.flaps.push({ j, side, M: new THREE.Matrix4().copy(FM).multiply(loc), t: 0 }); }
    }
    for(let j = 0; j < n - 1; j++){ const a = o.cabs[j], b = o.cabs[j + 1], cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hw = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 - W / 2 - 0.02;
      const scr = {};   // 表示器の位置（通路 j の分）: +z から入る人は右の改札機の +z 端
      for(const s of [1, -1]){ for(let k = 0; k < n; k++){ const side = -s, jj = side === next ? k : k - 1; if(jj !== j) continue;
          const zd = s * (L / 2 - 0.58), loc = new THREE.Matrix4().makeRotationY(ry).setPosition(o.cabs[k][0], o.y || 0, o.cabs[k][1]);
          const e = new THREE.Euler(-DA, s > 0 ? 0 : Math.PI, 0, "YXZ"), mm = new THREE.Matrix4().makeRotationFromEuler(e).setPosition(0, 1.0 + DY + 0.0272 * Math.sin(DA), zd + s * 0.0272 * Math.cos(DA));
          scr[s > 0 ? "p" : "m"] = new THREE.Matrix4().copy(FM).multiply(loc).multiply(mm); } }
      const blk = { x0: 1, x1: 0, z0: 1, z1: 0 };
      R.aisles.push({ x: cx, z: cz, hw, md: modes[j], scr, blk }); R.blocks.push(blk); }
    return R;
  }
  // 扉の形（InstancedMesh）と、表示器の上に重ねる画面（残額などを出す）を parent に足す
  function attach(R, parent){
    const m = mats(), geo = flapGeo();
    const im = new THREE.InstancedMesh(geo, m.flap, R.flaps.length); im.name = "gateFlaps"; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true;
    const rub = new THREE.InstancedMesh(rubberGeo(), m.rubber, R.flaps.length); rub.frustumCulled = false;
    R.mesh = im; R.rub = rub; parent.add(im); parent.add(rub);
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 108; const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding;
    const ov = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); ov.visible = false; ov.renderOrder = 3; ov.name = "gateMsg";
    ov.okaMove = true; parent.add(ov); R.ov = ov; R.cv = cv; R.tx = tx;
    for(let i = 0; i < R.flaps.length; i++) setFlap(R, i, 0);
    im.instanceMatrix.needsUpdate = true; rub.instanceMatrix.needsUpdate = true;
    return R;
  }
  let RGEO = null;
  function rubberGeo(){ if(RGEO) return RGEO; const g = new THREE.BoxGeometry(0.03, FH - 0.08, 0.03).toNonIndexed(); g.translate(FL - 0.008, FH / 2, 0);
    const cnt = g.attributes.position.count; g.setAttribute("aSky", new THREE.BufferAttribute(new Float32Array(cnt).fill(0.22), 1)); g.setAttribute("aEdge", new THREE.BufferAttribute(new Float32Array(cnt), 1)); RGEO = g; return g; }
  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4();
  function setFlap(R, i, t){ const f = R.flaps[i]; f.t = t;
    // 閉じた時: 局所 +x（side）へ伸びる。開いた時: 本体の中で −z へ寝る（外からは見えない）
    const phiC = f.side > 0 ? 0 : Math.PI, phi = phiC + f.side * (Math.PI / 2) * (1 - t), hx = f.side * (W / 2 - 0.035);
    _r.makeRotationY(phi).setPosition(hx, FY, ZF + (1 - t) * 0.0); _m.copy(f.M).multiply(_r);
    R.mesh.setMatrixAt(i, _m); R.rub.setMatrixAt(i, _m); }
  // 表示器に文字を出す（kind: ok / ng）
  function show(R, a, s, kind, text){
    const key = s > 0 ? "p" : "m", M4 = a.scr[key]; if(!M4 || !R.ov) return;
    const c = R.cv.getContext("2d"), w = 256, h = 108;
    if(kind === "ng"){ c.fillStyle = "#4a0505"; c.fillRect(0, 0, w, h); c.fillStyle = "#ffffff"; c.font = "800 30px " + JPF(); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("この通路は", w / 2, 32); c.fillText("通れません", w / 2, 78); }
    else { c.fillStyle = "#0b3b86"; c.fillRect(0, 0, w, h); c.fillStyle = "#cfe3ff"; c.font = "700 24px " + JPF(); c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(text[0], 14, 26);
      c.fillStyle = "#ffffff"; c.font = "800 24px " + JPF(); c.fillText("残額", 14, 76); c.textAlign = "right"; c.font = "800 42px Arial"; c.fillText(text[1], 242, 74); }
    R.tx.needsUpdate = true; R.ov.matrixAutoUpdate = false; R.ov.matrix.copy(M4).multiply(_m.makeTranslation(0, 0, 0.002)); R.ov.matrixWorldNeedsUpdate = true; R.ov.visible = true; R.state.msgT = 2.6;
  }
  let IC = 4280;   // IC カードの残額（遊びの中の値）
  /* 毎フレーム: 人（キットの座標 x,z）が改札の通路を通るのを見る。on: 改札の階の床にいるか。snd(kind) で音 */
  function update(R, dt, x, z, on, snd){
    if(!R || !R.mesh) return; const S = R.state;
    let hit = -1, lz = 0, lx = 0;
    if(on) for(let j = 0; j < R.aisles.length; j++){ const a = R.aisles[j], dx = x - a.x, dz = z - a.z, u = dx * R.ax[0] + dz * R.ax[1], w = dx * R.az[0] + dz * R.az[1];
      if(Math.abs(u) < a.hw + 0.05 && Math.abs(w) < L / 2 + 0.35){ hit = j; lz = w; lx = u; break; } }
    if(hit !== S.a){   // 通路に入った・出た
      if(S.ng && S.a >= 0){ const b = R.aisles[S.a].blk; b.x0 = 1; b.x1 = 0; }
      S.a = hit; S.side = hit >= 0 ? Math.sign(lz) || 1 : 0; S.done = false; S.ng = false; }
    if(hit >= 0){ const a = R.aisles[hit], ok = S.side > 0 ? a.md.p : a.md.m;
      if(!S.done && Math.abs(lz) < L / 2 - 0.05 && S.side * lz > 0){ S.done = true;
        if(ok){ IC = Math.max(0, IC); show(R, a, S.side, "ok", ["IC カード", IC.toLocaleString("ja-JP") + "円"]); snd && snd("ok"); }
        else { S.ng = true; show(R, a, S.side, "ng"); snd && snd("ng");
          // 扉の線の手前で止める（扉の厚さ＋体の半分）
          const zc = ZF + S.side * 0.03, p0 = [a.x + R.az[0] * zc, a.z + R.az[1] * zc];
          const ex = Math.abs(R.ax[0]) * a.hw + Math.abs(R.az[0]) * 0.04, ez = Math.abs(R.ax[1]) * a.hw + Math.abs(R.az[1]) * 0.04;
          Object.assign(a.blk, { x0: p0[0] - ex, x1: p0[0] + ex, z0: p0[1] - ez, z1: p0[1] + ez }); } } }
    // 扉の動き（閉じる 0.25 秒・開く 0.6 秒）
    let ch = false;
    for(let i = 0; i < R.flaps.length; i++){ const f = R.flaps[i], want = S.ng && f.j === S.a ? 1 : 0;
      if(f.t !== want){ const nt = want > f.t ? Math.min(1, f.t + dt / 0.25) : Math.max(0, f.t - dt / 0.6); setFlap(R, i, nt); ch = true; } }
    if(ch){ R.mesh.instanceMatrix.needsUpdate = true; R.rub.instanceMatrix.needsUpdate = true; }
    if(S.msgT > 0){ S.msgT -= dt; if(S.msgT <= 0 && R.ov) R.ov.visible = false; }
  }
  return { row, attach, update, cabinet, mats, L, W, H, get ic(){ return IC; } };
})();
window.__GateKit = GateKit;
