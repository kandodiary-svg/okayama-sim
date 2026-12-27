/* ================= 車の体の動き（VehMove） =================
   街を走る車・バス・トラック・バイクを「車線の上のどこにいるか」から、本物の車と同じ決まりで置く。
     ・後輪は横すべりしない: 後ろの車軸は、前へ引かれた向きにだけ動く（曲がる時は内側を通り、前の角は外へ振り出す）
       前後の車軸の間の、後ろから REF 倍の点を車線の線に乗せる（バスの運転手と同じで、前は外へふくらみ、後ろは内へ入る量が半分ずつ）
     ・前輪は曲がり具合に合わせて切れ、車輪は進んだ分だけ回る。車体はばねの上で傾く（曲がると外へ、ブレーキで前へ）。車輪は道から離れない
     ・坂では前後の車軸の高さに合わせて傾く
   止まる・待つ・ぶつかるの計算（c.x, c.z, c.dx, c.dz）は変えない。描く位置だけを c.m（x, y, z, yaw, pitch, dx, dz）に持つ */
const VehMove = (() => {
  const REF = 0.72, SUB = 0.5, NEAR = 230, SPRING = 130, TAU = Math.PI * 2, bnd = (v, a, b) => v < a ? a : v > b ? b : v;
  // 傾きの強さ: [横の加速度 1m/s² あたりの傾き, 前後の加速度 1m/s² あたりの傾き, 横のばね Hz, 前後のばね Hz]
  const SOFT = { bus: [0.0125, 0.0070, 0.72, 0.85], truck: [0.0115, 0.0052, 0.95, 1.2], car: [0.0085, 0.0062, 1.05, 1.2], moto: [0, 0.008, 1.2, 1.4] };
  const softOf = T => T.bus ? SOFT.bus : /^truck/.test(T.name) ? SOFT.truck : T.name === "moto" ? SOFT.moto : SOFT.car;
  const _p = new THREE.Vector3(), _q = new THREE.Vector3();
  /* 1 歩: 引く点が (x, z) へ動いた時の後ろの車軸。a = 引く点までの長さ */
  function pull(m, x, z, a){ const dx = x - m.rx, dz = z - m.rz, l = Math.hypot(dx, dz) || 1e-6; m.dx = dx / l; m.dz = dz / l; m.rx = x - m.dx * a; m.rz = z - m.dz * a; }
  // 車輪の回った角を進める。1 コマにホイールの模様（8 個の穴・5 本のスポーク）の半分より多く回ると逆に回って見えるので、見える回り方は上限までにして、その分だけ模様をぼかす
  const CAPW = 0.34;
  function roll(o, ds, r, dt){ const w = ds / r, c = bnd(w, -CAPW, CAPW); o.spin = (((o.spin || 0) + c) % TAU + TAU) % TAU; const rate = dt > 0 ? Math.abs(w) / dt : 0; o.blur = bnd(Math.max((rate - 14) / 22, (Math.abs(w) / CAPW - 1) * 0.7), 0, 1); return c; }
  function spring(o, k, tgt, hz, z, dt){ const w = TAU * hz; let v = o[k] || 0, s = o[k + "v"] || 0; const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for(let i = 0; i < n; i++){ s += (-w * w * (v - tgt) - 2 * z * w * s) * h; v += s * h; } o[k] = v; o[k + "v"] = s; }
  /* 曲がり具合（κ, 1/m, 左が正）と速さから、前輪の切れ角と車体の傾き。ds = 進んだ距離 */
  function dyn(m, S, L, kap, v, ds, dt, near){
    if(ds > 1e-4) m.kap += (kap - m.kap) * (1 - Math.exp(-ds / 0.8));
    m.st = Math.atan(L * bnd(m.kap, -0.2, 0.2));
    if(!near){ m.rl = m.pt = m.rlv = m.ptv = 0; m.v = v; m.ax = 0; return; } if(!(dt > 0)) return;
    const ax = bnd((v - m.v) / dt, -7, 4); m.v = v; m.ax += (ax - m.ax) * (1 - Math.exp(-dt / 0.12));
    spring(m, "rl", bnd(v * v * m.kap * S[0], -0.055, 0.055), S[2], 0.32, dt); spring(m, "pt", bnd(m.ax * S[1], -0.032, 0.022), S[3], 0.34, dt);
  }
  /* 加速とブレーキ（Traffic の速さの計算から呼ぶ）。vt = 目標の速さ、wet = 路面のすべり具合。
     目標は今までどおり。前は 1 コマで急に最大の加速・減速になり、バスも乗用車も同じ加速（2.4 m/s²）で、発車と停車が不自然だった。
     種類ごとの加速の上限（バス・大きいトラックは約半分）と、踏み込み・ゆるめる速さの上限を付ける。強いブレーキが要る時（−2.6 m/s² より強い）はすぐ掛ける */
  const DRIVE = { bus: [1.35, 1.8, 5], truck: [1.4, 2, 5], car: [2.4, 4, 8], moto: [2.6, 5, 9] };
  const driveOf = T => T.bus ? DRIVE.bus : T.name === "truck4" ? DRIVE.truck : T.name === "moto" ? DRIVE.moto : DRIVE.car;
  function accel(c, vt, wet, dt){
    const D = driveOf(c.type), v = c.v, up = D[0] * (1 - 0.35 * Math.min(1, v / 17)), p = c.ac || 0;
    let a = vt > v ? Math.min(up, (vt - v) * 2) : Math.max(-7.5 * (wet < 1 ? 0.8 : 1), (vt - v) * 2.6);
    if(a > p) a = Math.min(a, Math.max(p, 0) === 0 && p < 0 ? p + 9 * dt : p + D[1] * dt);
    else if(a > -2.6) a = Math.max(a, p - D[2] * dt);
    if(v < 0.01 && a <= 0) a = 0;
    return c.ac = a; }
  /* 街を走る車（Traffic）。at(d, out): 車の中心から d m 先の、車線の線の上の点（負は後ろ） */
  function car(c, at, dt){
    const T = c.type, X = T.ax; let m = c.m; if(!m || m.T !== T){ m = c.m = { T, od: NaN, kap: 0, st: 0, rl: 0, pt: 0, rlv: 0, ptv: 0, v: c.v || 0, ax: 0, spin: Math.random() * 6, blur: 0, lat: 0, x: c.x, y: c.y, z: c.z, dx: c.dx, dz: c.dz, yaw: 0, pitch: 0, rx: 0, rz: 0, cx: c.x, cz: c.z }; }
    const cx = c.x - camera.position.x, cz = c.z - camera.position.z, D = Math.hypot(cx, cz);
    if(c.free || !X || D > NEAR || !(c.od === c.od)){ m.od = NaN; m.x = c.x; m.y = c.y; m.z = c.z; m.dx = c.dx; m.dz = c.dz; m.yaw = Math.atan2(c.dx, c.dz); m.pitch = c.pitch || 0; m.kap = m.st = m.rl = m.pt = 0; m.v = c.v || 0; if(X) roll(m, (c.v || 0) * dt, X.r, dt); return m; }
    const L = X.L, a = L * REF, f = X.zr + a, lat = c.laT || 0; let d = c.od - m.od; if(c.chg !== m.chg){ const g = c.chg; if(g && !g.p && !g.vm){ g.vm = 1; m.lat += g.o; } m.chg = g; }   /* となりの車線へ移る: 線はもう移った先なので、車体は元の位置から寄せていく */ if(Math.hypot(c.x - m.cx, c.z - m.cz) > Math.abs(d) + 3) d = NaN; m.cx = c.x; m.cz = c.z;
    if(!(d > -0.002) || d > 14){      // 初めて・置き直した・後ろへ下がった: 手前から引いて来た形にする
      const back = d < 0 && d > -3; const s0 = L * 2.6; at(f - s0 - 0.6, _p); at(f - s0, _q); let ex = _q.x - _p.x, ez = _q.z - _p.z, el = Math.hypot(ex, ez); if(el < 0.05){ ex = c.dx; ez = c.dz; el = 1; }   /* 車線の始まりより手前には線が無い */ m.lat = back ? m.lat : lat;
      m.rx = _q.x - ex / el * a + ez / el * m.lat; m.rz = _q.z - ez / el * a - ex / el * m.lat; m.dx = ex / el; m.dz = ez / el; const n = Math.ceil(s0 / 0.7);
      let y0 = Math.atan2(m.dx, m.dz), y1 = y0; for(let i = 1; i <= n; i++){ at(f - s0 * (1 - i / n), _p); y0 = y1; pull(m, _p.x + m.dz * m.lat, _p.z - m.dx * m.lat, a); y1 = Math.atan2(m.dx, m.dz); }
      m.kap = bnd(Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0)) / (s0 / n), -0.2, 0.2); if(back) roll(m, d, X.r, dt); m.v = c.v || 0; d = 0; }
    else if(d > 1e-5){
      const n = Math.ceil(d / SUB), y0 = Math.atan2(m.dx, m.dz), rx = m.rx, rz = m.rz, dl = bnd(lat - m.lat, -0.34 * d, 0.34 * d) / n;   // 横へ寄るのは進みながらだけ（止まったまま横へすべらない）
      for(let i = n - 1; i >= 0; i--){ at(f - d * i / n, _p); m.lat += dl; pull(m, _p.x + m.dz * m.lat, _p.z - m.dx * m.lat, a); }
      const dy = Math.atan2(m.dx, m.dz) - y0, dr = Math.hypot(m.rx - rx, m.rz - rz); dyn(m, softOf(T), L, bnd(Math.atan2(Math.sin(dy), Math.cos(dy)) / Math.max(dr, 0.04), -0.25, 0.25), c.v || 0, d, dt, D < SPRING); roll(m, d, X.r, dt); d = NaN; }
    if(d === d) dyn(m, softOf(T), L, m.kap, c.v || 0, 0, dt, D < SPRING);
    m.od = c.od;
    at(X.zf, _p); const yf = _p.y; at(X.zr, _p); const yr = _p.y;
    m.y = yr + (yf - yr) * (-X.zr) / L; m.pitch = Math.atan2(yf - yr, L); m.x = m.rx - m.dx * X.zr; m.z = m.rz - m.dz * X.zr; m.yaw = Math.atan2(m.dx, m.dz);
    return m; }
  // バイクは曲がる側へ体を倒す
  const lean = (c, m) => c.type.name === "moto" ? -bnd(Math.atan((c.v || 0) ** 2 * m.kap / 9.8), -0.6, 0.6) : 0;
  function attr(A, i, m, moto){ const k = i * 4; A[k] = m.spin + 10 * Math.floor(m.blur * 8); A[k + 1] = m.st; A[k + 2] = moto ? 0 : m.rl; A[k + 3] = m.pt + 1; }

  /* ---- 車の下の影 ----
     太陽の影とは別に、車体の下は空からの光も届かず暗い。これが無いと、曇りや日陰・軽い画質で車が浮いて見える。全部の車で 1 回の描画 */
  const CAP = 420; let sh = null, n = 0; const M4 = new THREE.Matrix4(), S4 = new THREE.Matrix4(), EU = new THREE.Euler(0, 0, 0, "YXZ"), QT = new THREE.Quaternion(), V1 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  function shadowMesh(){
    const W = 32, H = 64, D = new Uint8Array(W * H * 4); for(let j = 0; j < H; j++) for(let i = 0; i < W; i++){ const u = Math.abs((i + 0.5) / W * 2 - 1), v = Math.abs((j + 0.5) / H * 2 - 1), e = (t, a) => { t = bnd((1 - t) / a, 0, 1); return t * t * (3 - 2 * t); }; D[(j * W + i) * 4 + 3] = Math.round(255 * e(u, 0.6) * e(v, 0.26)); }
    const tx = new THREE.DataTexture(D, W, H, THREE.RGBAFormat); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    sh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x000000, map: tx, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -24 }), CAP);
    sh.name = "vehShadow"; sh.frustumCulled = false; sh.count = 0; sh.renderOrder = 1; sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sh.instanceMatrix.okaFit = true; sh.userData.dyn = true; sh.userData.noPBR = true; sh.raycast = () => {}; scene.add(sh); }
  // 車の行列 M（道の上の位置と向き）と、幅・長さ・前後の中心
  // key = 車ごとの物（1 コマに何度も置き直す車は、最後の位置だけを使う。前は古い位置の影が重なって、まっ黒にずれて見えた）
  let frame = 1; const slot = new WeakMap();
  function shadow(M, w, l, zc, key){ let i = n; const k = key && slot.get(key); if(k && k.f === frame) i = k.i; else { if(n >= CAP) return; if(key){ if(k){ k.f = frame; k.i = n; } else slot.set(key, { f: frame, i: n }); } n++; }
    if(!sh) shadowMesh(); S4.makeScale(w + 0.7, 1, l + 0.7); S4.setPosition(0, 0.035, zc || 0); S4.premultiply(M); S4.toArray(sh.instanceMatrix.array, i * 16); }
  function flush(){ frame++; if(sh && Pause.on && n < sh.count){ n = 0; return; } if(sh && (n || sh.count)){ sh.count = n; sh.instanceMatrix.updateRange.count = n * 16; sh.instanceMatrix.needsUpdate = true; } n = 0; }
  function matrix(x, y, z, pitch, yaw, rz, out){ EU.set(-pitch, yaw, rz || 0); QT.setFromEuler(EU); V1.set(x, y, z); return (out || M4).compose(V1, QT, ONE); }

  /* ---- 1 台ずつ部品で作った車（時刻表のバス・乗れるタクシー・自分の車） ----
     W: [{ m: 回す物, grp: 切れる物, front, r }]。車体が傾いても車輪は道に着いたまま（傾いた分だけ車輪を戻す）*/
  function wheels(W, o, tiltZ, tiltX, heave){ for(const w of W){ const g = w.grp, y0 = w.y0 === undefined ? (w.y0 = g.position.y) : w.y0; g.position.y = y0 - (heave || 0) - tiltZ * g.position.x - tiltX * g.position.z; w.m.rotation.x = o.spin; if(w.U) w.U.uWB.value = o.blur; if(w.front) g.rotation.y = o.st; } }

  /* ---- 決まった線の上を走るバス（時刻表のバス・徒歩で乗るバス） ----
     line.travel = 線の上の距離（前の車軸は 2.05m 後ろ）。後ろの車軸の通り道は線ごとに 48m ずつ計算して覚えておくので、同じ場所ならいつも同じ姿勢になる */
  const BL = 5.3, BA = BL * REF, BST = 0.4, BN = 120;
  function trail(path, u, out){      // u: 引く点の線の上の距離 → 後ろの車軸 [x, z] と向き
    const T = path.TR || (path.TR = new Map()), f = u / BST, i = Math.floor(f), t = f - i;
    const get = (q) => { const b = Math.floor(q / BN); let A = T.get(b); if(!A){ if(T.size > 40) T.clear(); A = new Float32Array(BN * 2); const m = { rx: 0, rz: 0, dx: 0, dz: 1 }, s0 = b * BN * BST - 16; pathPt(path, s0 - 0.8, _p); pathPt(path, s0, _q); const ex = _q.x - _p.x, ez = _q.z - _p.z, el = Math.hypot(ex, ez) || 1; m.rx = _q.x - ex / el * BA; m.rz = _q.z - ez / el * BA;
        for(let k = 1; k < 40; k++){ pathPt(path, s0 + k * BST, _p); pull(m, _p.x, _p.z, BA); } for(let k = 0; k < BN; k++){ pathPt(path, (b * BN + k) * BST, _p); pull(m, _p.x, _p.z, BA); A[k * 2] = m.rx; A[k * 2 + 1] = m.rz; } T.set(b, A); } const k = (q - b * BN) * 2; return [A[k], A[k + 1]]; };
    const p = get(i), q = get(i + 1); out.rx = p[0] + (q[0] - p[0]) * t; out.rz = p[1] + (q[1] - p[1]) * t; pathPt(path, u, _p); const dx = _p.x - out.rx, dz = _p.z - out.rz, l = Math.hypot(dx, dz) || 1; out.dx = dx / l; out.dz = dz / l; return out; }
  // 駅前広場（path.R がある所）は、のりばとのすき間が計算ずみの姿勢のまま。その前後 14m でなめらかにつなぐ
  function plazaK(path, s){ if(!path.R) return 0; let Z = path.RZ; if(!Z){ Z = path.RZ = []; let a = -1; for(let i = 0; i < path.n; i++){ const ok = path.R[i * 2] === path.R[i * 2]; if(ok && a < 0) a = i; if((!ok || i === path.n - 1) && a >= 0){ Z.push([path.C[a], path.C[ok ? i : i - 1]]); a = -1; } } }
    let k = 0; for(const [a, b] of Z){ const d = s < a ? a - s : s > b ? s - b : 0; if(d < 14){ const t = 1 - d / 14; k = Math.max(k, t * t * (3 - 2 * t)); } } return k; }
  const _t = {}, _t2 = {};
  function busAt(path, s, base, out){      // base: これまでの姿勢（busWheelPose）
    const k = plazaK(path, s - 2.05); out = out || {}; let x = base.x, z = base.z, fx = base.fx, fz = base.fz;
    if(k < 1){ trail(path, s - 7.35 + BA, _t); const tx = _t.rx + _t.dx * 2.75, tz = _t.rz + _t.dz * 2.75; x = tx + (x - tx) * k; z = tz + (z - tz) * k; fx = _t.dx + (fx - _t.dx) * k; fz = _t.dz + (fz - _t.dz) * k; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; }
    out.x = x; out.z = z; out.y = base.y; out.fx = fx; out.fz = fz; return out; }
  /* バスの模型を置く。pose: busWheelPose の結果、yf・yr: 前後の車軸の高さ */
  function bus(line, g, path, s, base, v){
    const u = g.userData, now = S.t, m = line.vm || (line.vm = { kap: 0, st: 0, rl: 0, pt: 0, rlv: 0, ptv: 0, v: 0, ax: 0, spin: 0, blur: 0, s: NaN, t: now, yaw: 0, pitch: NaN, p: {} });
    const p = busAt(path, s, base, m.p), yaw = Math.atan2(p.fx, p.fz), ds = s - m.s, dt = bnd(now - m.t, 0, 0.5); m.t = now;
    if(ds > -0.01 && ds < 15){ if(ds > 1e-4){ const dy = yaw - m.yaw; dyn(m, SOFT.bus, BL, bnd(Math.atan2(Math.sin(dy), Math.cos(dy)) / Math.max(ds, 0.04), -0.2, 0.2), v, ds, dt, true); roll(m, ds, 0.52, dt); } else if(dt > 0) dyn(m, SOFT.bus, BL, m.kap, v, 0, dt, true); }
    else { busAt(path, s - 0.6, base, _t2); const dy = yaw - Math.atan2(_t2.fx, _t2.fz); m.kap = plazaK(path, s - 2.05) > 0 ? 0 : bnd(Math.atan2(Math.sin(dy), Math.cos(dy)) / 0.6, -0.2, 0.2); m.rl = m.pt = m.rlv = m.ptv = 0; m.v = v; m.pitch = NaN; dyn(m, SOFT.bus, BL, m.kap, v, 0, 0, false); }
    m.s = s; m.yaw = yaw; const pg = Math.atan2(base.yf - base.yr, BL); m.pitch = m.pitch === m.pitch ? m.pitch + (pg - m.pitch) * (1 - Math.exp(-Math.max(0, ds) / 1.2)) : pg;
    g.position.set(p.x, p.y, p.z); g.rotation.order = "YXZ"; g.rotation.set(-(m.pitch + m.pt), yaw, m.rl); if(u.spin) wheels(u.spin, m, m.rl, m.pt, 0);
    line.vp = p; return p; }
  return { accel, car, bus, busAt, wheels, attr, lean, matrix, shadow, flush, roll, dyn, SOFT, get count(){ return n; }, get mesh(){ return sh; } };
})();
