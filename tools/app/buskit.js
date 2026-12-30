/* v332: 路線バスの車内と運転席の形（BusKit）。徒歩で乗る時（furnishBus）・運転する時（Bus.begin）・外から窓ごしに見る時で、同じ 1 つの形と位置を使う。
   座標は車体と同じ: +x = 左（扉側）、+z = 前、y = 地面から。長さは m。
   寸法のもと: 三菱ふそう エアロスターの公表の室内寸法（長さ 9.305・幅 2.305・高さ 2.460）、国の「標準仕様ノンステップバス」の決まり
   （握り棒の太さ約 30mm・座席 1 列ごとに 1 本・押しボタンの高さ 1.4m（棒）/1.2m（壁）・通路の幅 0.8m 以上・優先席の座面 0.40〜0.43m・握り棒は朱色か黄赤）。
   会社ごとの違い（座席の柄・背の高さ・床の色・運賃箱・降車ボタン）は、各社の車内の写真と公式の乗り方の案内を見て形を起こした。写真・ロゴ・掲示物そのものは使っていない。 */
const BusKit = (() => {
  const L = 10.5, hz = L / 2, hw = 1.245, wx = 1.165, C = 2.86, Fr = 0.72, S1 = -0.95, S2 = -1.32, D2R = Math.PI / 180;
  const DOORS = [{ z: 4.60, w: 0.99, top: 2.73 }, { z: -0.12, w: 1.14, top: 2.56 }];
  /* ---- 会社ごと ---- */
  const OPS = {
    // 両備（西大寺線のエアロスターの写真）: 細かい多色の横じまの高い背もたれ・黒い握り・黒いひじ掛け・丸い点の濃い灰色の床・クリーム色の壁・中央の黒い大きな画面
    ryobi: { moq: "ryobi", hb: 0.80, shell: 0x3a3e42, grip: "loop", arm: 1, wall: 0xe9e3d3, ceil: 0xf1eee4, floor: "dot", pole: 0xc05c22, joint: 0xc4c8cb, btn: "grey", fare: { body: 0xe8e2cf, top: 0x9cc7dc, pad: 0xd9b21e }, sign: "monitor", mir: 0xe9e9e4, strap: 0xf1efe8, belt: 0xe9e6dc, right: "single", lamp: "line", vent: 1, noWhL: 1, lowX: 0.17 },
    // 岡電（公式の乗り方の案内・車内の写真）: 青い座席・橙赤の運賃箱・3 段 8 列の運賃表示・銀の枠に赤い「とまります」のボタン
    okaden: { moq: "okaden", hb: 0.68, shell: 0x9a9fa3, grip: "bar", wall: 0xe6e8e6, ceil: 0xf2f3f1, floor: "speck", pole: 0xc25e24, joint: 0xb9bec2, btn: "chrome", fare: { body: 0xd8542a, top: 0xd8542a, pad: 0x2a2d30 }, sign: "led24", mir: 0xe9e9e4, strap: 0xf3f1ea, belt: 0xe9e6dc, right: "double1", lamp: "square" },
    // 宇野（車内の写真）: 緑の高い背もたれにクリーム色の葉の柄の枕カバー・明るい灰色の背・黄緑の床に濃い灰色のすじ・橙の握り棒に灰色の継ぎ手・白く丸いつり革・黄色い降車ボタン
    uno: { moq: "uno", hb: 0.80, shell: 0xc9cccb, cover: 1, grip: "loop", wall: 0xe8e8e2, ceil: 0xf2f2ee, floor: "uno", pole: 0xc66b26, joint: 0x9ea3a6, btn: "yellow", fare: { body: 0xe4e6e5, top: 0x8f9698, pad: 0xd9b21e }, sign: "duo", mir: 0xe9e9e4, strap: 0xf6f5f0, belt: 0xf0eee6, right: "double2", lamp: "line", step: 0.53, one: 1, lift: 0.14 },
    // 中鉄（関東バスから来たエアロスター ノンステップの紹介記事）: 青い座席・中扉より前は 1 人掛けと横向きの席
    chutetsu: { moq: "chutetsu", hb: 0.60, shell: 0x8d9296, grip: "bar", wall: 0xe4e5e2, ceil: 0xf1f1ee, floor: "speck", pole: 0xbf6024, joint: 0xb9bec2, btn: "purple", fare: { body: 0xdcdedd, top: 0x51575b, pad: 0xd9b21e }, sign: "led24", mir: 0xe9e9e4, strap: 0xf1efe8, belt: 0xe2c25a, right: "side", lamp: "line", lowX: 0.05, pillar: 1 },
  };
  const opOf = (k) => OPS[k] ? k : "ryobi";
  const WINL = [[-4.88, -3.47], [-3.41, -2.06], [-2.00, -0.75], [0.49, 1.58], [1.64, 2.98], [3.04, 4.04]];
  const WH = 1.10;   // 前のタイヤの箱の上の高さ
  const WINR = [[-4.88, -3.47], [-3.41, -2.06], [-2.00, -0.64], [-0.58, 0.78], [0.84, 2.18], [2.24, 3.48], [3.54, 4.96]];
  /* ---- 運転席の位置（すべての視点で共通） ---- */
  const DRV = { x: -0.72, z: 3.96, plat: 0.70, seat: 0.47, eye: [-0.72, 1.96, 4.04], hub: [-0.72, 1.475, 4.41], R: 0.225, tilt: 52, partZ: 3.40, x1: -0.26 };
  const RIM = (a) => { const t = DRV.tilt * D2R, x = Math.cos(a) * DRV.R, y = Math.sin(a) * DRV.R; return [DRV.hub[0] + x, DRV.hub[1] + y * Math.cos(t), DRV.hub[2] + y * Math.sin(t)]; };   // 握る所（a: 左が 0、上が +90°）
  /* ---- 間取り: 座席・通れない所・床 ---- */
  const LAY = {};
  function layout(op) {
    op = opOf(op); if (LAY[op]) return LAY[op];
    const O = OPS[op], F = O.step || 0.36, lift = O.lift || 0, mid = O.one ? Fr : (F + Fr) / 2;
    const inDoor = (z) => DOORS.some((d) => Math.abs(z - d.z) < d.w / 2 + 0.02);
    const floorAt = (x, z) => F > 0.37 && x > wx - 0.42 && inDoor(z) ? 0.36 : z > S1 ? F : z > S2 ? mid : Fr;
    const seats = [], blocks = [], ST = [];
    // k: 種類、ax: 通路のある側（+1/-1/0）、f: 足もとの床
    const add = (k, x, z, h, yaw, o) => { const f = floorAt(x, z), w = (o && o.w) || 0.44; ST.push(Object.assign({ k, x, z, h, yaw, f, w, ax: x > 0 ? -1 : 1 }, o)); if (!(o && o.up)) seats.push({ x, z, yaw, h, sx: 0, sz: k === "bench" ? -4.40 : z + 0.06 }); };
    const blk = (x0, x1, z0, z1) => blocks.push({ x0, x1, z0, z1 });
    // 前のタイヤの上の席（床から約 1.1m。手前の段に足をかけて上がる）
    for (const s of [1, -1]) { if (!(O.noWhL && s > 0)) add("wh", s * (wx - 0.32), 2.36, WH + 0.42, 0, { w: 0.48 }); blk(s > 0 ? wx - 0.69 : -wx, s > 0 ? wx : -wx + 0.69, 1.92, 3.34); }
    // 左（扉側）: 中扉より前は 1 人掛け 2 つ（優先席）
    add("std", wx - 0.26, 1.58, F + 0.42, 0, { pri: 1 }); add("std", wx - 0.26, 0.92, F + 0.42, 0, { pri: 1 }); blk(wx - 0.49, wx, 0.58, 1.80);
    // 右
    if (O.right === "side") { for (let i = 0; i < 3; i++) add("side", -wx + 0.27, 1.52 - i * 0.46, F + 0.42, Math.PI / 2, { w: 0.44, pri: i < 2 ? 1 : 0, last: i === 2, first: i === 0 }); blk(-wx, -wx + 0.50, 0.36, 1.78); }
    else { const dbl = O.right === "double1" ? 1 : O.right === "double2" ? 2 : 0;
      for (const [i, z] of [1.50, 0.80].entries()) { add("std", -wx + 0.24, z, F + 0.42, 0, { w: 0.43, pri: i === 0 ? 1 : 0 }); const two = i < dbl; if (two) add("std", -wx + 0.68, z, F + 0.42, 0, { w: 0.43, in: 1, pri: i === 0 ? 1 : 0 }); blk(-wx, two ? -wx + 0.91 : -wx + 0.48, z - 0.28, z + 0.24); } }
    // 車いすの場所: 座面を上げてある折りたたみ席と、その後ろの折りたたみ席（下ろしてある）
    add("fold", -wx + 0.25, 0.02, F + 0.42, 0, { up: 1, w: 0.42 }); add("fold", -wx + 0.25, -0.66, F + 0.42, 0, { w: 0.42 });
    blk(-wx, -wx + 0.25, -0.20, 0.22); blk(-wx, -wx + 0.47, -0.93, -0.44);
    // 後ろ: 2 人掛けが左右 4 列。後ろのタイヤの上の 2 列は少し高い
    for (const s of [1, -1]) for (const [i, z] of [-1.74, -2.52, -3.30, -4.08].entries()) {
      const h = Fr + 0.42 + (i === 1 || i === 2 ? 0.10 : 0);
      add("std", s * (wx - 0.235), z, h, 0, { w: 0.425 }); add("std", s * (wx - 0.665), z, h, 0, { w: 0.425, in: 1 }); blk(s > 0 ? wx - 0.89 : -wx, s > 0 ? wx : -wx + 0.89, z - 0.27, z + 0.24); }
    // いちばん後ろの 5 人掛け
    for (let k = 0; k < 5; k++) add("bench", -0.92 + k * 0.46, -4.75, Fr + 0.44, 0, { w: 0.455, ax: 0 });
    blk(-wx, wx, -hz, -4.62);
    // 運転席の囲い・運賃箱・整理券の機械・中扉の前後の仕切り
    blk(-hw, -0.22, 3.36, hz); blk(-0.20, 0.20, 3.98, 4.42); blk(wx - 0.42, wx, 0.44, 0.50); blk(wx - 0.42, wx, -0.80, -0.72); blk(0.60, 0.86, -0.76, -0.57);
    return LAY[op] = { op, O, F, mid, lift, floorAt, seats, blocks, ST, inDoor };
  }
  /* ================= 形を作る道具 ================= */
  // 材質 1 つぶんの三角形の並び。足す時は NumBuf（v399）、読む時はふつうの並び（P・N・U）として見える
  class Part { constructor() { this.p = new NumBuf(256); this.n = new NumBuf(256); this.u = new NumBuf(256); }
    get P() { return this.p.arr(); } get N() { return this.n.arr(); } get U() { return this.u.arr(); }
    set P(v) { this.p = NumBuf.of(v); } set N(v) { this.n = NumBuf.of(v); } set U(v) { this.u = NumBuf.of(v); } }
  function Bld() {
    const M = new Map();
    const arr = (k) => M.get(k) || (M.set(k, new Part()), M.get(k));
    const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
    const B = {
      M,
      // g: {P,N,U}（三角形の並び）か BufferGeometry
      put(k, g, m) { const o = arr(k); let P, N, U; if (g.isBufferGeometry) { const q = g.index ? g.toNonIndexed() : g; P = q.attributes.position.array; N = q.attributes.normal.array; U = q.attributes.uv ? q.attributes.uv.array : null; } else { P = g.P; N = g.N; U = g.U; }
        if (m) _nm.getNormalMatrix(m); const flip = m && m.determinant() < 0, n = P.length / 3;
        for (let i = 0; i < n; i++) { const j = flip ? (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i) : i; _p.set(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]); _n.set(N[j * 3], N[j * 3 + 1], N[j * 3 + 2]); if (m) { _p.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
          o.p.p3(_p.x, _p.y, _p.z); o.n.p3(_n.x, _n.y, _n.z); o.u.p2(U ? U[j * 2] : 0, U ? U[j * 2 + 1] : 0); } return B; },
      add(b, m) { for (const [k, g] of b.M) B.put(k, g, m); return B; },
      box(k, w, h, d, x, y, z, rx, ry, rz) { if (w < 1e-4 || h < 1e-4 || d < 1e-4) return B; return B.put(k, new THREE.BoxGeometry(w, h, d), mtx(x, y, z, rx, ry, rz)); },
      rb(k, w, h, d, r, x, y, z, rx, ry, rz, crown) { return B.put(k, rbox(w, h, d, r, crown), mtx(x, y, z, rx, ry, rz)); },
      cyl(k, r, h, x, y, z, rx, ry, rz, seg, r2) { return B.put(k, new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg || 14), mtx(x, y, z, rx, ry, rz)); },
      tube(k, pts, r, fr, seg, cap) { return B.put(k, tube(pts, r, fr, seg, cap)); },
      slab(k, w, h, t, rc, re, x, y, z, rx, ry, rz, crown, n) { return B.put(k, slab(w, h, t, rc, re, crown, n), mtx(x, y, z, rx, ry, rz)); },
      // 絵を貼る面（法線の向きに置く。uv は 0〜1）
      face(k, w, h, d, x, y, z, rx, ry) { return B.put(k, new THREE.PlaneGeometry(w, h), mtx(x, y, z, rx, ry).multiply(mtx(0, 0, -d / 2 - 0.0012, 0, Math.PI))); },   // 箱（奥行き d）の後ろ側の面
      card(k, w, h, x, y, z, rx, ry, rz) { return B.put(k, new THREE.PlaneGeometry(w, h), mtx(x, y, z, rx, ry, rz)); },
    };
    return B;
  }
  const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s1 = new THREE.Vector3(1, 1, 1);
  const mtx = (x, y, z, rx, ry, rz, s) => new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, "YXZ")).clone(), s || _s1);
  const RB = new Map();
  // 角を丸めた箱（なめらかな法線）。crown: 上の面のふくらみ
  function rbox(w, h, d, r, crown) {
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); const key = [w, h, d, r, crown || 0].map((v) => v.toFixed(4)).join(); let g = RB.get(key); if (g) return g;
    const H = [w / 2, h / 2, d / 2], P = [], N = [], U = [], fine = r > 0.012;
    const cuts = (a, c) => { const t = fine ? [1, 0.4142, 0] : [1, 0]; const lo = t.map((q) => -a + r - q * r), hi = t.slice().reverse().map((q) => a - r + q * r); return lo.concat(c ? [0] : [], hi); };
    const pt = (p) => { const inn = p.map((v, i) => Math.max(-(H[i] - r), Math.min(H[i] - r, v))), v = p.map((q, i) => q - inn[i]), l = Math.hypot(v[0], v[1], v[2]) || 1, n = v.map((q) => q / l), o = inn.map((q, i) => q + n[i] * r);
      if (crown && n[1] > 0.01) { const a = o[0] / H[0], b = o[2] / H[2], ca = (1 - a * a), cb = (1 - b * b); o[1] += crown * Math.max(0, ca) * Math.max(0, cb) * n[1]; n[0] += crown * 2 * a * cb / H[0] * n[1]; n[2] += crown * 2 * b * ca / H[2] * n[1]; const m = Math.hypot(n[0], n[1], n[2]); n[0] /= m; n[1] /= m; n[2] /= m; }
      return [o, n]; };
    for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, cu = cuts(H[u], crown && ax === 1), cv = cuts(H[v], crown && ax === 1);
      for (let i = 0; i < cu.length - 1; i++) for (let j = 0; j < cv.length - 1; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const p = [0, 0, 0]; p[ax] = sg * H[ax]; p[u] = cu[a]; p[v] = cv[b]; return pt(p); });
        for (const T of sg > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const k of T) { const [o, n] = q[k]; P.push(o[0], o[1], o[2]); N.push(n[0], n[1], n[2]); U.push(ax === 0 ? o[2] : o[0], ax === 1 ? o[2] : o[1]); } } }
    g = { P, N, U }; RB.set(key, g); return g;
  }
  // 角の丸い板（xy の面、厚み z）。rc: 角の丸み、re: 縁の丸み、crown: +z の面のふくらみ
  function slab(w, h, t, rc, re, crown, nc) {
    const key = "s" + [w, h, t, rc, re, crown || 0, nc || 0].map((v) => v.toFixed(4)).join(); let g = RB.get(key); if (g) return g;
    re = Math.min(re, t / 2 - 1e-5); nc = nc || 4; const X = w / 2, Y = h / 2, P = [], N = [], U = [], ring = (ins, z, cn, sn) => { const o = []; const r = Math.max(rc - ins, 0.0005), a = Math.max(X - ins - r, 0), b = Math.max(Y - ins - r, 0);
      for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= nc; i++) { const th = (a0 + i / nc) * Math.PI / 2, cx = Math.cos(th), cy = Math.sin(th); o.push([[sx * a + r * cx, sy * b + r * cy, z], [cx * cn, cy * cn, sn]]); } return o; };
    const R = [], K = re > 0.016 ? [0, 0.5, 1] : [0, 1], cz = (f) => t / 2 + (crown || 0) * (1 - f * f);
    if (crown) for (const f of [0.6]) { const ins = Math.min(X, Y) * (1 - f); R.push(ring(Math.max(ins, re), cz(f), 0, 1)); const m = 2 * crown * f / Math.min(X, Y); for (const q of R[R.length - 1]) { const n = q[1]; const l = Math.hypot(q[0][0], q[0][1]) || 1; n[0] = q[0][0] / l * m; n[1] = q[0][1] / l * m; n[2] = 1; const s = Math.hypot(n[0], n[1], n[2]); n[0] /= s; n[1] /= s; n[2] /= s; } }
    for (const f of K) { const a = f * Math.PI / 2; R.push(ring(re * (1 - Math.sin(a)), t / 2 - re * (1 - Math.cos(a)), Math.sin(a), Math.cos(a))); }
    for (const f of K) { const a = f * Math.PI / 2; R.push(ring(re * (1 - Math.cos(a)), -t / 2 + re * (1 - Math.sin(a)), Math.cos(a), -Math.sin(a))); }
    const push = (q) => { P.push(q[0][0], q[0][1], q[0][2]); N.push(q[1][0], q[1][1], q[1][2]); U.push(q[0][0], q[0][1] + t / 2 - Math.min(t / 2, q[0][2])); };
    const c0 = [[0, 0, crown ? cz(0) : t / 2], [0, 0, 1]], c1 = [[0, 0, -t / 2], [0, 0, -1]], n = R[0].length, last = R[R.length - 1];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; push(c0); push(R[0][i]); push(R[0][j]); push(c1); push(last[j]); push(last[i]); for (let k = 0; k < R.length - 1; k++) { push(R[k][i]); push(R[k + 1][i]); push(R[k + 1][j]); push(R[k][i]); push(R[k + 1][j]); push(R[k][j]); } }
    g = { P, N, U }; RB.set(key, g); return g;
  }
  // 折れ線に沿った管（角は半径 fr で丸める）
  function tube(pts, r, fr, seg, cap) {
    seg = seg || 10; const V = pts.map((p) => new THREE.Vector3(...p)), path = [V[0]];
    for (let i = 1; i < V.length - 1; i++) { const a = V[i - 1].clone().sub(V[i]), b = V[i + 1].clone().sub(V[i]), la = a.length(), lb = b.length(); a.divideScalar(la); b.divideScalar(lb); const ang = Math.acos(Math.max(-1, Math.min(1, a.dot(b)))); if (ang > 3.1 || !fr) { path.push(V[i]); continue; }
      const t = Math.min(fr / Math.tan(ang / 2), la * 0.49, lb * 0.49), rr = t * Math.tan(ang / 2), bis = a.clone().add(b).normalize(), ctr = V[i].clone().addScaledVector(bis, rr / Math.sin(ang / 2)), p0 = V[i].clone().addScaledVector(a, t).sub(ctr), p1 = V[i].clone().addScaledVector(b, t).sub(ctr), sw = Math.PI - ang, axis = p0.clone().cross(p1).normalize(), k = Math.max(2, Math.ceil(sw / 0.4));
      for (let j = 0; j <= k; j++) path.push(p0.clone().applyAxisAngle(axis, sw * j / k).add(ctr)); }
    path.push(V[V.length - 1]); const n = path.length, T = path.map((p, i) => (i < n - 1 ? path[i + 1].clone().sub(p).normalize() : new THREE.Vector3()).add(i ? p.clone().sub(path[i - 1]).normalize() : new THREE.Vector3()).normalize());
    let u = Math.abs(T[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const P = [], N = [], U = [], R = []; let len = 0;
    for (let i = 0; i < n; i++) { u.addScaledVector(T[i], -u.dot(T[i])).normalize(); const v = T[i].clone().cross(u); if (i) len += path[i].distanceTo(path[i - 1]); const o = []; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, nn = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); o.push([path[i].clone().addScaledVector(nn, r), nn, k / seg, len]); } R.push(o); u = u.clone(); }
    const push = (q) => { P.push(q[0].x, q[0].y, q[0].z); N.push(q[1].x, q[1].y, q[1].z); U.push(q[2], q[3]); };
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = R[i][k], b = R[i][k + 1], c = R[i + 1][k + 1], d = R[i + 1][k]; for (const q of [a, b, c, a, c, d]) push(q); }
    if (cap) for (const [i, s] of [[0, -1], [n - 1, 1]]) { const nn = T[i].clone().multiplyScalar(s), c = [path[i].clone().addScaledVector(nn, r * 0.35), nn, 0, 0]; for (let k = 0; k < seg; k++) { const a = R[i][k], b = R[i][k + 1]; push(c); push([(s > 0 ? a : b)[0], nn, 0, 0]); push([(s > 0 ? b : a)[0], nn, 0, 0]); } }
    return { P, N, U };
  }
  // 断面（[x, y] の並び）を z0〜z1 に伸ばした面。side: 見える側（法線の向き ±1）
  function sweepZ(pro, z0, z1, side, smooth) {
    const P = [], N = [], U = [], nn = pro.slice(1).map((p, i) => { const dx = p[0] - pro[i][0], dy = p[1] - pro[i][1], l = Math.hypot(dx, dy) || 1; return [-dy / l * side, dx / l * side]; }); let s = 0;
    for (let i = 0; i < pro.length - 1; i++) { const a = pro[i], b = pro[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), av = (p, q) => { if (!p || !q || !smooth) return p || q; const x = p[0] + q[0], y = p[1] + q[1], m = Math.hypot(x, y) || 1; return [x / m, y / m]; }, na = smooth ? av(nn[i - 1] || nn[i], nn[i]) : nn[i], nb = smooth ? av(nn[i], nn[i + 1] || nn[i]) : nn[i];
      const q = [[a, z0, na, s], [b, z0, nb, s + l], [b, z1, nb, s + l], [a, z1, na, s]], e1x = b[0] - a[0], e1y = b[1] - a[1], cx = e1y * (z1 - z0), cy = -e1x * (z1 - z0), ok = cx * nn[i][0] + cy * nn[i][1] > 0;
      for (const T of ok ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const k of T) { const v = q[k]; P.push(v[0][0], v[0][1], v[1]); N.push(v[2][0], v[2][1], 0); U.push(v[1], v[3]); } s += l; }
    return { P, N, U };
  }
  /* ================= 座席 ================= */
  // 原点 = 座面の上の中心、+z を向く。d: 床までの高さ、ax: 通路の側
  function seat(O, o) {
    const B = Bld(), w = o.w, hb = o.hb, ax = o.ax, d = o.d, T = 9 * D2R, top = hb + 0.02;
    const back = (k, ww, hh, t, rc, y, off, crown) => B.slab(k, ww, hh, t, rc, Math.min(t / 2 - 0.001, 0.022), 0, y * Math.cos(T) + off * Math.sin(T), -0.205 - y * Math.sin(T) + off * Math.cos(T), -T, 0, 0, crown, k === "moq" ? 4 : 3);
    if (o.up) { // 座面を上げた折りたたみ席
      B.rb("moq", w, 0.40, 0.07, 0.03, 0, 0.17, -0.10, -0.04); B.rb("shell", w + 0.01, 0.41, 0.03, 0.013, 0, 0.17, -0.055, -0.04); }
    else { B.rb("moq", w, 0.105, 0.435, 0.036, 0, -0.054, 0.0, -0.05, 0, 0, 0.012); B.rb("shell", w - 0.02, 0.035, 0.40, 0.014, 0, -0.118, -0.005, -0.05); }
    back("moq", w, hb, 0.07, 0.075, hb / 2 - 0.03, 0.012, 0.012);
    back("shell", w + 0.012, hb + 0.012, 0.03, 0.08, hb / 2 - 0.03, -0.036, 0);
    if (O.moq === "okaden" || O.moq === "chutetsu" || O.cover) back("shellHi", w - 0.07, hb * 0.55, 0.008, 0.03, hb * 0.52, -0.054, 0);   // 背の裏の明るい板
    if (o.cover) { const y = hb - 0.17; back("cover", w + 0.016, 0.26, 0.012, 0.07, y, 0.052, 0.006); back("cover", w + 0.024, 0.20, 0.008, 0.07, y + 0.035, -0.056, 0); back("cover", w - 0.03, 0.03, 0.10, 0.012, hb - 0.018, -0.004, 0); }
    // 背の上の握り
    const Y = (y, off) => [y * Math.cos(T) + off * Math.sin(T), -0.205 - y * Math.sin(T) + off * Math.cos(T)];
    if (o.grip && O.grip === "loop") { const s = ax || 1, xo = s * (w / 2 - 0.015), [y0, z0] = Y(top - 0.20, -0.04), [y1, z1] = Y(top + 0.01, -0.05); B.tube("black", [[xo, y0, z0], [xo + s * 0.045, y0 + 0.02, z0 - 0.01], [xo + s * 0.045, y1, z1], [xo - s * 0.09, y1 + 0.035, z1], [xo - s * 0.10, y1 - 0.04, z1 + 0.005]], 0.012, 0.03, 7, true); }
    if (o.grip && O.grip === "bar") { const [y0, z0] = Y(top - 0.06, -0.035), [y1, z1] = Y(top - 0.05, -0.085); const x = w / 2 - 0.07; B.tube("black", [[-x, y0, z0], [-x, y1, z1], [x, y1, z1], [x, y0, z0]], 0.012, 0.03, 8, true); }
    if (o.arm && ax) { const x = ax * (w / 2 + 0.018), [, zb] = Y(0.20, 0); B.tube("chrome", [[x, 0.19, zb + 0.02], [x, 0.205, 0.10], [x, 0.10, 0.17], [x, -0.10, 0.15]], 0.010, 0.05, 8, true); B.rb("black", 0.036, 0.026, 0.24, 0.011, x, 0.212, -0.04); }
    // 脚: 壁側は壁の受け、通路側は床に立つ脚
    if (o.leg !== 0) { const x = ax ? ax * (w / 2 - 0.07) : 0; B.tube("frame", [[-w / 2 + 0.02, -0.145, 0.08], [w / 2 - 0.02, -0.145, 0.08]], 0.014, 0, 8); B.tube("frame", [[-w / 2 + 0.02, -0.145, -0.10], [w / 2 - 0.02, -0.145, -0.10]], 0.014, 0, 8);
      if (d > 0.2) { B.rb("frame", 0.05, d - 0.15, 0.10, 0.012, x, -(d + 0.14) / 2, -0.01); B.rb("frame", 0.075, 0.016, 0.24, 0.007, x, -d + 0.008, -0.01); for (const z of [-0.10, 0.08]) B.cyl("chrome", 0.009, 0.008, x, -d + 0.02, z, 0, 0, 0, 6); } }
    return B;
  }
  /* ================= 降車ボタン・継ぎ手・つり革 ================= */
  // 原点 = 棒の中心、+z を向く
  const BTN = {};
  function button(kind) { if (BTN[kind]) return BTN[kind]; const B = Bld();
    if (kind === "yellow") { B.rb("btnY", 0.062, 0.115, 0.046, 0.012, 0, 0, 0.004); B.slab("btnLens", 0.044, 0.030, 0.008, 0.006, 0.003, 0, 0.030, 0.029); B.cyl("btnPush", 0.017, 0.012, 0, -0.018, 0.030, Math.PI / 2, 0, 0, 16); }
    else if (kind === "chrome") { B.rb("chrome", 0.072, 0.125, 0.044, 0.014, 0, 0, 0.004); B.slab("btnLens", 0.054, 0.040, 0.008, 0.006, 0.003, 0, 0.030, 0.029); B.slab("btnW", 0.050, 0.044, 0.012, 0.008, 0.004, 0, -0.026, 0.030); }
    else if (kind === "purple") { B.rb("btnG", 0.058, 0.110, 0.044, 0.012, 0, 0, 0.004); B.slab("btnLens", 0.044, 0.052, 0.012, 0.008, 0.004, 0, 0.012, 0.029); B.slab("btnW", 0.040, 0.014, 0.005, 0.003, 0.002, 0, -0.036, 0.028); }
    else { B.rb("btnG", 0.060, 0.115, 0.044, 0.012, 0, 0, 0.004); B.slab("chrome", 0.050, 0.100, 0.006, 0.006, 0.002, 0, 0, 0.027); B.slab("btnLens", 0.042, 0.034, 0.008, 0.005, 0.003, 0, 0.026, 0.031); B.slab("btnW", 0.038, 0.038, 0.012, 0.008, 0.004, 0, -0.022, 0.032); }
    return BTN[kind] = B; }
  function strapGeo() { // 原点 = 棒の中心。輪は y–z の面（棒と平行）、下へ下がる。[帯, 輪]
    const belt = Bld(), r = 0.0205, l = 0.150; const pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const pro = [[0.0035, -l], [0.004, -0.075], [r, -0.012]].concat(pts, [[-r, -0.012], [-0.004, -0.075], [-0.0035, -l]]);
    belt.put("belt", sweepZ(pro, -0.0135, 0.0135, 1, true)); belt.put("belt", sweepZ(pro, -0.0135, 0.0135, -1, true));
    belt.rb("belt", 0.016, 0.030, 0.034, 0.005, 0, -0.082, 0);
    const ring = Bld(); ring.put("strap", new THREE.TorusGeometry(0.0515, 0.0085, 7, 22), mtx(0, -l - 0.047, 0, 0, Math.PI / 2)); return [belt, ring]; }
  /* ================= 車内を組み立てる ================= */
  function windows(op) { const lay = layout(op), o = { 1: [], [-1]: [] };
    for (const s of [1, -1]) for (const [a, b] of s > 0 ? WINL : WINR) o[s].push({ z0: a, z1: b, y0: (a < -2.1 ? 1.52 : 1.36) + lay.lift, y1: a < -2.1 ? 2.61 : 2.68, win: true });
    return o; }
  // 開口を避けて壁を張る（x の内側の面、上下・前後に区切る）
  function wallPlates(B, k, s, x, zA, zB, yA, yB, open, thick) {
    const cuts = new Set([zA, zB]); for (const o of open) if (o.z1 > zA && o.z0 < zB) { cuts.add(Math.max(zA, o.z0)); cuts.add(Math.min(zB, o.z1)); }
    const zs = [...cuts].sort((a, b) => a - b);
    for (let i = 0; i < zs.length - 1; i++) { const z0 = zs[i], z1 = zs[i + 1], zm = (z0 + z1) / 2; if (z1 - z0 < 0.004) continue; let y = yA;
      for (const [a, b] of open.filter((o) => o.z0 <= zm && o.z1 >= zm).map((o) => [Math.max(yA, o.y0), Math.min(yB, o.y1)]).filter((a) => a[1] > a[0]).sort((a, b) => a[0] - b[0])) { if (a > y) B.box(k, thick, a - y, z1 - z0, s * x, (y + a) / 2, zm); y = Math.max(y, b); }
      if (yB > y) B.box(k, thick, yB - y, z1 - z0, s * x, (y + yB) / 2, zm); } }
  // v361: 車輪のアーチの中（車体の側面から内へ 0.6m）に張り出した壁・床・タイヤの箱の外側を切り取る。外から見ると、車輪を白い壁や床が横切っていた（車内からは箱の中なので見えない）
  function carve(B) {
    const X0 = 0.64, HZ = 0.60, Y1 = WH - 0.03;
    for (const [k, g] of B.M) { if (!/^(wall|wallLow|floor|riser|nose|wheelbox|hump)$/.test(k)) continue; const P = [], N = [], U = [], q = g.P, nT = q.length / 9; let hit = false;
      for (let t = 0; t < nT; t++) { const o = t * 9; let polys = [[0, 1, 2].map((i) => [q[o + i * 3], q[o + i * 3 + 1], q[o + i * 3 + 2], g.N[o + i * 3], g.N[o + i * 3 + 1], g.N[o + i * 3 + 2], g.U[t * 6 + i * 2], g.U[t * 6 + i * 2 + 1]])];
        for (const zc of [2.55, -2.75]) for (const s of [1, -1]) { const PL = [[-s, 0, 0, -X0], [0, 1, 0, Y1], [0, 0, 1, zc + HZ], [0, 0, -1, HZ - zc]], out = [];
          for (const poly0 of polys) { if (PL.some((p) => poly0.every((v) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2] >= p[3] - 1e-6))) { out.push(poly0); continue; } let poly = poly0; hit = true;
            for (const p of PL) { const D = poly.map((v) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2] - p[3]), A = [], C = [];
              for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length, a = poly[i], b = poly[j]; (D[i] > 0 ? A : C).push(a); if ((D[i] > 0) !== (D[j] > 0)) { const f = D[i] / (D[i] - D[j]), m = a.map((v, z) => v + (b[z] - v) * f); A.push(m); C.push(m); } }
              if (A.length > 2) out.push(A); poly = C; if (poly.length < 3) break; } }
          polys = out; }
        for (const Q of polys) for (let i = 1; i + 1 < Q.length; i++) for (const v of [Q[0], Q[i], Q[i + 1]]) { P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); U.push(v[6], v[7]); } }
      if (hit) { g.P = P; g.N = N; g.U = U; } } }
  const CACHE = {};
  function build(op) {
    op = opOf(op); if (CACHE[op]) return CACHE[op];
    const lay = layout(op), O = lay.O, F = lay.F, mid = lay.mid, B = Bld(), win = windows(op), straps = [];
    const fl = lay.floorAt, inD = lay.inDoor;
    /* ---- 床 ---- */
    { const well = F > 0.37, zs = [[S1, 5.16]];
      if (!well) B.box("floor", wx * 2, 0.03, 5.16 - S1, 0, F - 0.015, (5.16 + S1) / 2);
      else { const xw = wx - 0.42; B.box("floor", wx + xw, 0.03, 5.16 - S1, (xw - wx) / 2, F - 0.015, (5.16 + S1) / 2); let z = S1;
        for (const d of [DOORS[1], DOORS[0]]) { const a = d.z - d.w / 2 - 0.02, b = d.z + d.w / 2 + 0.02; B.box("floor", 0.42, 0.03, a - z, wx - 0.21, F - 0.015, (a + z) / 2); B.box("floor", 0.42, 0.03, b - a, wx - 0.21, 0.345, d.z); B.box("riser", 0.02, F - 0.36, b - a, xw + 0.01, (F + 0.36) / 2 - 0.015, d.z); for (const q of [a, b]) B.box("riser", 0.42, F - 0.36, 0.02, wx - 0.21, (F + 0.36) / 2 - 0.015, q); B.box("nose", 0.045, 0.006, b - a, xw - 0.022, F + 0.002, d.z); z = b; }
        B.box("floor", 0.42, 0.03, 5.16 - z, wx - 0.21, F - 0.015, (5.16 + z) / 2); }
      B.box("floor", wx * 2, 0.03, S1 - S2, 0, mid - 0.015, (S1 + S2) / 2); B.box("floor", wx * 2, 0.03, S2 + hz - 0.1, 0, Fr - 0.015, (S2 - hz + 0.1) / 2);
      // 段の縁（黄色と黒のすじ）と立ち上がり
      for (const [z, y0, y1] of [[S1, F, mid], [S2, mid, Fr]]) { if (y1 - y0 < 0.01) continue; B.box("riser", wx * 2, y1 - y0, 0.02, 0, (y0 + y1) / 2 - 0.012, z + 0.008); B.box("nose", wx * 2, 0.008, 0.05, 0, y1 + 0.002, z - 0.012); B.box("nose", wx * 2, 0.03, 0.006, 0, y1 - 0.012, z + 0.019); }
      // 扉の口の縁（黄色）・床の点検ふた（銀の枠）
      for (const d of DOORS) { B.box("nose", 0.05, 0.006, d.w, wx - 0.03, 0.363, d.z); B.box("chrome", 0.012, 0.012, d.w, wx - 0.002, 0.362, d.z); }
      for (const [z, w, l] of [[-2.55, 0.42, 0.62], [-3.62, 0.42, 0.72]]) for (const [a, b, c, e] of [[w, 0.014, 0, l / 2], [w, 0.014, 0, -l / 2], [0.014, l, w / 2, 0], [0.014, l, -w / 2, 0]]) B.box("chrome", a, 0.006, b, c, Fr + 0.001, z + e);
      B.box("riser", wx * 2, 0.03, 0.02, 0, Fr + 0.014, -4.42); }
    /* ---- 側の壁・窓・天井 ---- */
    const winTop = 2.68;
    for (const s of [1, -1]) {
      const open = win[s].slice(); if (s > 0) for (const d of DOORS) open.push({ z0: d.z - d.w / 2, z1: d.z + d.w / 2, y0: 0.3, y1: d.top });
      wallPlates(B, "wall", s, wx + 0.02, -hz + 0.10, hz - 0.22, 0.33, 2.80, open, 0.04);
      // 窓の下の腰の板（少し濃い色）と縁の金具
      wallPlates(B, "wallLow", s, wx - 0.004, -hz + 0.10, 3.36, 0.33, 0.96 + lay.lift, open, 0.012);
      for (const o of win[s]) { const y0 = o.y0, y1 = o.y1, zc = (o.z0 + o.z1) / 2, w = o.z1 - o.z0, x = s * (hw - 0.03);
        B.box("glass", 0.006, y1 - y0, w, x, (y0 + y1) / 2, zc);
        // ゴムの縁・窓枠・上の引き違い窓（横の桟・つまみ）
        for (const [h, d, y, z] of [[0.035, w, y0 + 0.012, zc], [0.035, w, y1 - 0.012, zc], [y1 - y0, 0.035, (y0 + y1) / 2, o.z0 + 0.012], [y1 - y0, 0.035, (y0 + y1) / 2, o.z1 - 0.012]]) B.box("sash", 0.075, h, d, s * (hw - 0.055), y, z);
        const ys = y1 - (y1 - y0) * 0.32; if (!(s < 0 && o.z0 > 3.5)) { B.box("sash", 0.035, 0.030, w, s * (hw - 0.045), ys, zc); B.box("sash", 0.030, y1 - ys, 0.026, s * (hw - 0.045), (ys + y1) / 2, zc); for (const q of [-1, 1]) B.rb("black", 0.018, 0.026, 0.050, 0.006, s * (hw - 0.072), ys + 0.055, zc + q * (w / 2 - 0.10)); }
        else { B.box("sash", 0.035, y1 - y0, 0.030, s * (hw - 0.045), (y0 + y1) / 2, zc); B.rb("black", 0.02, 0.10, 0.03, 0.006, s * (hw - 0.072), 1.75, zc + 0.05); }
        B.box("alumi", 0.055, 0.012, w, s * (wx + 0.006), y0 - 0.004, zc);                                                                     // 窓の下の受け
        if (!(s < 0 && o.z0 > 3.5)) { B.cyl("alumi", 0.019, w - 0.06, s * (wx - 0.028), y1 - 0.01, zc, Math.PI / 2, 0, 0, 10); B.box("blind", 0.004, 0.10, w - 0.09, s * (wx - 0.044), y1 - 0.065, zc); B.box("alumi", 0.012, 0.012, w - 0.09, s * (wx - 0.044), y1 - 0.118, zc); } }   // 巻き上げの日よけ
      // 天井の肩（冷房の吹き出しと広告の枠の付いた丸い面）
      const pro = []; for (let i = 0; i <= 7; i++) { const t = i / 7 * Math.PI / 2; pro.push([s * (wx + 0.005 - 0.40 * (1 - Math.cos(t))), 2.70 + (C - 2.70) * Math.sin(t)]); }
      B.put("ceil", sweepZ(pro, -hz + 0.12, hz - 0.30, 1, true)); B.put("ceil", sweepZ(pro, -hz + 0.12, hz - 0.30, -1, true));
      B.box("alumi", 0.03, 0.014, hz * 2 - 0.42, s * (wx - 0.012), 2.70, -0.09);
      for (let z = -4.6; z < 4.4; z += 0.62) { if (s < 0 && z > 3.2) continue;                                                              // 広告の枠（中は白い紙。実在の広告は作らない）
        B.box("adP", 0.004, 0.155, 0.54, s * (wx - 0.055), 2.785, z + 0.31, 0, 0, s * 0.52); for (const q of [-1, 1]) B.box("alumi", 0.007, 0.010, 0.56, s * (wx - 0.055 - q * 0.040), 2.785 + q * 0.069, z + 0.31, 0, 0, s * 0.52); }
      const dx = 0.70; B.box("duct", 0.12, 0.022, hz * 2 - 1.5, s * dx, C - 0.020, -0.35); for (let z = -4.6; z < 4.0; z += 0.40) { B.box("black", 0.075, 0.004, 0.24, s * dx, C - 0.032, z); for (let q = -1; q <= 1; q++) B.box("duct", 0.008, 0.010, 0.24, s * dx + q * 0.022, C - 0.034, z); B.cyl("duct", 0.026, 0.012, s * dx, C - 0.034, z + 0.20, 0, 0, 0, 12); B.cyl("black", 0.015, 0.004, s * dx, C - 0.042, z + 0.20, 0, 0, 0, 10); }
      // 天井の照明
      if (O.lamp === "square") for (let z = -4.35 + (s > 0 ? 0 : 0.6); z < 4.2; z += 1.2) { B.rb("frameW", 0.26, 0.022, 0.26, 0.008, s * 0.40, C - 0.012, z); B.box("lamp", 0.21, 0.006, 0.21, s * 0.40, C - 0.026, z); }
      else for (let z = -4.7; z < 3.9; z += 1.22) { B.rb("frameW", 0.17, 0.034, 1.19, 0.012, s * 0.44, C - 0.016, z + 0.61); B.rb("lamp", 0.125, 0.020, 1.13, 0.009, s * 0.44, C - 0.032, z + 0.61); }
    }
    B.box("ceil", (wx - 0.39) * 2, 0.02, hz * 2 - 0.42, 0, C + 0.010, -0.09);
    for (const z of [1.55, -2.55]) { B.rb("frameW", 0.62, 0.030, 0.62, 0.012, 0, C - 0.012, z); B.rb("ceil", 0.53, 0.016, 0.53, 0.006, 0, C - 0.030, z); B.tube("poleO", [[-0.09, C - 0.030, z + 0.18], [-0.09, C - 0.062, z + 0.18], [0.09, C - 0.062, z + 0.18], [0.09, C - 0.030, z + 0.18]], 0.008, 0.015, 8); }   // 屋根の換気口（非常の時は開けて出る）
    for (const z of [3.1, 0.15, -3.85]) { B.cyl("frameW", 0.085, 0.012, 0, C - 0.004, z, 0, 0, 0, 24); B.cyl("mesh", 0.070, 0.004, 0, C - 0.011, z, 0, 0, 0, 20); }                                                                   // 放送のスピーカー
    if (O.vent) { B.cyl("vent", 0.15, 0.05, 0.10, C - 0.024, 3.75, 0, 0, 0, 28, 0.13); B.cyl("vent", 0.10, 0.02, 0.10, C - 0.058, 3.75, 0, 0, 0, 24); }
    /* ---- 後ろの壁 ---- */
    { const z = -hz + 0.13; B.box("wall", wx * 2, 1.62 - Fr, 0.03, 0, (Fr + 1.62) / 2, z); B.box("wall", wx * 2, C - 2.50, 0.03, 0, (2.50 + C) / 2, z); for (const s of [1, -1]) B.box("wall", 0.24, 0.90, 0.03, s * (wx - 0.10), 2.06, z);
      B.box("glass", 1.92, 0.88, 0.006, 0, 2.06, z - 0.01); for (const q of [-1, 1]) { B.box("sash", 1.98, 0.04, 0.04, 0, 2.06 + q * 0.44, z + 0.005); B.box("sash", 0.04, 0.90, 0.04, q * 0.96, 2.06, z + 0.005); }
      B.rb("wall", 2.24, 0.22, 0.24, 0.05, 0, 2.70, z + 0.10); B.rb("wallLow", 2.26, 0.62, 0.20, 0.03, 0, Fr + 0.31, z + 0.10); B.card("sign:rear", 0.60, 0.15, 0, 2.70, z + 0.222); }
    /* ---- 前のタイヤ・後ろのタイヤの出っ張り ---- */
    for (const s of [1, -1]) { const x = s * (wx - 0.34), bare = O.noWhL && s > 0;
      B.rb("wheelbox", 0.70, WH - 0.33, 1.28, 0.045, x, (0.33 + WH) / 2, 2.555); if (!bare) { B.rb("wheelbox", 0.66, F + 0.30 - 0.33, 0.30, 0.03, x, (F + 0.63) / 2, 3.33);   // 上がる時の足かけ
        B.box("nose", 0.66, 0.006, 0.035, x, F + 0.303, 3.455); } B.card("sign:step", 0.20, 0.07, s * (wx - 0.692), F + 0.52, 2.95, 0, -s * Math.PI / 2, 0);
      const xa = s * (wx - 0.70);
      if (bare) {   // 2015 年からのエルガ: 左の前のタイヤの上は燃料タンクで席が無い。物を置く浅い台と手すりだけ
        B.rb("tray", 0.62, 0.05, 1.16, 0.020, x, WH + 0.025, 2.555); B.rb("trayIn", 0.54, 0.006, 1.06, 0.002, x, WH + 0.052, 2.555);
        B.tube("poleO", [[xa, WH - 0.05, 1.98], [xa, 1.46, 1.98], [xa, 1.46, 3.12], [xa, WH - 0.05, 3.12]], 0.015, 0.10, 12); B.tube("poleO", [[xa, 1.46, 2.55], [xa, WH + 0.02, 2.55]], 0.013, 0, 10); B.tube("poleO", [[xa, F, 3.24], [xa, C - 0.02, 3.24]], 0.0155, 0, 12); fl0(B, xa, F, 3.24); }
      else { B.rb("trayIn", 0.56, 0.008, 0.44, 0.002, x, WH + 0.002, 2.90);   // 足を置く滑り止め
       
        B.tube("poleO", [[xa, F, 3.22], [xa, 1.62, 3.22], [xa, 1.62, 2.62], [xa, WH + 0.03, 2.50]], 0.015, 0.10, 12); fl0(B, xa, F, 3.22); }   // 席の横から前へ下りる橙の握り棒
      B.rb("hump", 0.58, 1.155 - Fr, 1.30, 0.06, s * (wx - 0.28), (Fr + 1.155) / 2, -2.75); }
    /* ---- 座席 ---- */
    const BARY = O.one ? 2.33 : 2.24, hbWh = Math.min(O.hb, BARY - (WH + 0.42) - 0.06), hbFold = Math.min(0.62, O.hb);   // タイヤの上の席の背は、つり革の棒に当たらない高さまで
    for (const s of lay.ST) { const o = { w: s.w, ax: s.ax, d: s.h - s.f, hb: O.hb, grip: 1, arm: O.arm && !s.in && s.k === "std" && s.f > F ? 1 : 0, cover: O.cover };
      if (s.k === "std" && s.in === undefined && lay.ST.some((q) => q.in && q.z === s.z && Math.sign(q.x) === Math.sign(s.x))) { o.ax = 0; o.grip = O.grip === "bar"; }   // 2 人掛けの窓側
      if (s.k === "wh") { o.d = s.h - WH; o.leg = 0; o.arm = 0; o.hb = hbWh; if (O.grip === "loop") o.grip = 0; }
      if (s.k === "side") { o.hb = 0.50; o.grip = 0; o.cover = 0; } if (s.k === "fold") { o.hb = hbFold; o.up = s.up; o.cover = 0; o.leg = s.up ? 0 : 1; } if (s.k === "bench") { o.hb = Math.min(0.66, O.hb); o.grip = 0; o.leg = 0; o.arm = 0; }
      const T = seat(O, o); const m = mtx(s.x, s.h, s.z, 0, s.yaw, 0);
      if (s.pri) { for (const [k, g] of T.M) B.put(k === "moq" ? "moqPri" : k, g, m); } else B.add(T, m);
      if (s.k === "wh") B.rb("wheelbox", s.w - 0.04, s.h - WH - 0.11, 0.40, 0.02, s.x, (s.h - 0.11 + WH) / 2, s.z);
      if (s.k === "bench") B.box("riser", 0.46, s.h - Fr - 0.12, 0.02, s.x, (s.h - 0.12 + Fr) / 2, s.z + 0.17); }
    // 優先席の印（窓の下）・車いすの場所の印と固定ベルトの箱
    for (const z of [1.50, 0.84]) B.card("sign:pri", 0.20, 0.10, hw - 0.040, 1.46 + lay.lift, z + 0.20, 0, -Math.PI / 2); B.card("sign:wc", 0.16, 0.16, -wx + 0.012, 1.16 + lay.lift, 0.30, 0, Math.PI / 2);
    B.card("sign:pri", 0.20, 0.10, -hw + 0.040, 1.46 + lay.lift, O.right === "side" ? 1.30 : 1.70, 0, Math.PI / 2);
    B.rb("wheelbox", 0.09, 0.16, 0.24, 0.02, -wx + 0.05, F + 0.09, 0.36); B.tube("belt2", [[-wx + 0.10, F + 0.12, 0.34], [-wx + 0.14, F + 0.05, 0.30], [-wx + 0.15, F + 0.02, 0.14]], 0.010, 0.02, 6);
    B.tube("poleO", [[-wx, F + 0.80, 0.34], [-wx + 0.075, F + 0.80, 0.34], [-wx + 0.075, F + 0.80, 0.03], [-wx, F + 0.80, 0.03]], 0.015, 0.04, 10);                                                                              // 車いすの場所の横の手すり
    /* ---- 仕切り板と握り棒 ---- */
    const panel = (x0, x1, z, y0, y1, k) => { const xc = (x0 + x1) / 2, w = Math.abs(x1 - x0); B.slab(k || "panel", w, y1 - y0, 0.018, 0.05, 0.006, xc, (y0 + y1) / 2, z, 0, 0, 0, 0, 5); B.tube("chrome", [[x1, y0 + 0.01, z], [x1, y1 + 0.012, z], [x0, y1 + 0.012, z]], 0.0125, 0.06, 10); };
    const xi = wx - 0.45;                                       // 通路側の棒の x
    panel(wx, xi, 0.47, F + 0.12, F + 0.86); panel(wx, xi, -0.76, F + 0.12, F + 0.86);
    const flange = (x, z) => { B.cyl("joint", 0.036, 0.022, x, C - 0.013, z, 0, 0, 0, 18, 0.020); };
    const barY = BARY, bx = 0.655, joint = (x, y, z, h) => B.cyl("joint", 0.0205, h || 0.055, x, y, z, 0, 0, 0, 12);
    const btns = [], bt = (x, y, z, ry) => { B.add(button(O.btn), mtx(x, y, z, 0, ry || 0, 0)); btns.push([x, y, z]); };
    // 床から天井まで立つ棒: [x, z, 上の x, ボタン, ボタンの向き]
    const post = (x, z, xt, b, ry) => { const f = fl(x, z); B.tube("poleO", [[x, f, z], [x, 1.98, z], [xt, 2.30, z], [xt, C - 0.02, z]], 0.0155, 0.16, 12); fl0(B, x, f, z); flange(xt, z); joint(x, f + 0.92, z); if (b) bt(x, f + 1.40, z, ry); };
    // 座席の肩から天井へ立つ棒
    const shoulder = (x, h, z, xt, b, ry, hb) => { if (!hb) hb = O.hb; const y0 = h + hb - 0.12, zb = z - 0.225 - (hb - 0.12) * 0.158, yb = fl(x, z) + 1.40, y1 = Math.max(y0 + 0.16, b ? yb + 0.12 : 0), y2 = Math.min(y1 + 0.25, C - 0.10); B.tube("poleO", [[x, y0, zb], [x, y1, zb], [xt, y2, zb], [xt, C - 0.02, zb]], 0.0155, 0.12, 12); B.cyl("joint", 0.024, 0.075, x, y0, zb, 0, 0, 0, 14); flange(xt, zb); if (b) bt(x, yb, zb, Math.PI); };
    post(xi, 0.47, bx, 1, -Math.PI * 0.6); post(xi, -0.76, bx, 1, -Math.PI * 0.6); post(0.66, 3.52, 0.66, 1, Math.PI);
    shoulder(xi, F + 0.42, 1.58, bx, 1, 0); if (!O.noWhL) shoulder(wx - 0.58, WH + 0.42, 2.36, 0.60, 0, 0, hbWh);
    { const two = O.right === "double1" || O.right === "double2", xr = O.right === "side" ? -wx + 0.52 : two ? -wx + 0.910 : -wx + 0.47;
      if (O.right === "side") { post(xr, 1.80, -bx, 1, Math.PI * 0.6); post(xr, 0.34, -bx, 1, Math.PI * 0.6); panel(-wx, xr, 1.80, F + 0.12, F + 0.86); panel(-wx, xr, 0.34, F + 0.12, F + 0.86); }
      else { shoulder(xr, F + 0.42, 1.50, two ? -0.45 : -bx, 1, 0); const x2 = O.right === "double2" ? -wx + 0.910 : -wx + 0.47; shoulder(x2, F + 0.42, 0.80, O.right === "double2" ? -0.45 : -bx, 1, 0); }
      shoulder(-(wx - 0.58), WH + 0.42, 2.36, -0.60, 0, 0, hbWh); shoulder(-wx + 0.47, F + 0.42, -0.66, -bx, 1, 0, hbFold); }
    for (const s of [1, -1]) for (const [i, z] of [-1.74, -2.52, -3.30, -4.08].entries()) { const h = Fr + 0.42 + (i === 1 || i === 2 ? 0.10 : 0); shoulder(s * (wx - 0.888), h, z, s * 0.40, (i + (s > 0 ? 0 : 1)) % 2 === 0, 0); }
    // つり革の棒（低い床の所だけ）と、天井に近い後ろの横棒
    const bar = (x, y, z0, z1, k) => { B.cyl(k || "chrome", 0.0145, z1 - z0, x, y, (z0 + z1) / 2, Math.PI / 2, 0, 0, 12); for (const z of [z0, z1]) B.cyl("joint", 0.020, 0.03, x, y, z, Math.PI / 2, 0, 0, 12); };
    const hang = (x, y, z) => { B.cyl("chrome", 0.0115, C - y, x, (C + y) / 2, z, 0, 0, 0, 10); B.cyl("joint", 0.021, 0.045, x, y, z, Math.PI / 2, 0, 0, 12); B.cyl("joint", 0.030, 0.016, x, C - 0.010, z, 0, 0, 0, 14); };
    bar(bx, barY, 0.47, 3.50); bar(-bx, barY, -0.92, 3.32); for (const z of [1.02, 2.90]) hang(bx, barY, z); for (const z of [-0.80, 0.34, 1.06, 2.90]) hang(-bx, barY, z);
    B.tube("chrome", [[bx, barY, 0.47], [bx, barY + 0.10, 0.36], [bx, barY + 0.10, -0.66], [bx, barY, -0.76]], 0.0145, 0.10, 12);
    for (const s of [1, -1]) { bar(s * 0.40, 2.66, -4.42, -1.10); for (const z of [-1.12, -2.72, -4.40]) hang(s * 0.40, 2.66, z); }
    for (const z of [0.72, 0.94, 1.42, 1.66, 1.90, 2.62, 3.10]) straps.push([bx, barY, z]);
    for (const z of [-0.58, -0.22, 0.12, 0.62, 0.88, 1.42, 1.66, 1.90, 2.62, 3.10]) straps.push([-bx, barY, z]);
    // 窓の柱の押しボタン（壁は 1.2m）
    bt(-(wx - 0.02), 1.76, 2.21, Math.PI / 2); for (const [s, z] of [[1, 3.01], [1, -2.03], [-1, -2.03], [1, -3.44], [-1, -3.44], [-1, 0.81]]) { const f = z < S2 ? Fr : F; bt(s * (wx - 0.02), z < S2 ? Fr + 1.35 : Math.max(f + 1.2, 1.44), z, -s * Math.PI / 2); }
    // 右の後ろの非常口（縁のすじ・赤い取っ手の箱・印）
    { const z0 = -3.96, z1 = -3.30, x = -wx + 0.008, y1 = 1.50; for (const [h, d, y, z] of [[y1 - Fr, 0.012, (Fr + y1) / 2, z0], [y1 - Fr, 0.012, (Fr + y1) / 2, z1], [0.012, z1 - z0, y1 - 0.01, (z0 + z1) / 2]]) B.box("sash", 0.012, h, d, x, y, z); B.rb("btnR", 0.05, 0.12, 0.17, 0.012, x + 0.02, 1.40, z0 + 0.21); B.box("glass", 0.004, 0.08, 0.12, x + 0.048, 1.40, z0 + 0.21); B.card("sign:exit", 0.30, 0.10, -wx + 0.052, 2.655, (z0 + z1) / 2, 0, Math.PI / 2, 0); }
    /* ---- 中扉: 上の機械の箱・縁の注意・鏡・整理券の機械・カードを当てる機械 ---- */
    { const d = DOORS[1]; B.rb("wall", 0.20, 0.25, d.w + 0.16, 0.03, wx - 0.10, d.top + 0.125, d.z); B.card("sign:mid", 0.62, 0.075, wx - 0.202, d.top + 0.13, d.z, 0, -Math.PI / 2, 0);
      for (const q of [-1, 1]) { B.box("hazard", 0.05, d.top - 0.42, 0.03, wx - 0.012, (d.top + 0.42) / 2, d.z + q * (d.w / 2 + 0.012)); B.tube("poleO", [[wx - 0.03, 1.02, d.z + q * (d.w / 2 + 0.055)], [wx - 0.085, 1.06, d.z + q * (d.w / 2 + 0.055)], [wx - 0.085, 1.72, d.z + q * (d.w / 2 + 0.055)], [wx - 0.03, 1.76, d.z + q * (d.w / 2 + 0.055)]], 0.013, 0.03, 10); }
      // 整理券の機械（棒の扉側に金具で付く灰色の箱・赤い字）と、その上のカードの機械
      const z = -0.655, x = 0.72; B.rb("machine", 0.20, 0.30, 0.17, 0.018, x, F + 0.98, z); B.card("sign:ticket", 0.15, 0.055, x + 0.10 + 0.002, F + 1.075, z, 0, Math.PI / 2, 0); B.card("sign:ticket", 0.15, 0.055, x, F + 1.075, z + 0.087, 0, 0, 0); B.rb("black", 0.10, 0.030, 0.03, 0.006, x, F + 0.99, z + 0.080); B.slab("ticket", 0.045, 0.045, 0.001, 0.002, 0.0003, x, F + 0.985, z + 0.108, -1.0);
      B.rb("icBody", 0.17, 0.045, 0.21, 0.016, x + 0.03, F + 1.19, z + 0.05, 0.42, 0.55, 0); B.slab("icFace", 0.13, 0.145, 0.004, 0.016, 0.0015, x + 0.045, F + 1.217, z + 0.065, -Math.PI / 2 + 0.42, 0.55, 0); B.cyl("icLamp", 0.046, 0.003, x + 0.046, F + 1.220, z + 0.066, 0.42, 0.55, 0, 24);
      B.cyl("chrome", 0.014, 0.84, x, F + 0.42, z, 0, 0, 0, 12); for (const y of [F + 0.90, F + 1.06]) B.rb("joint", 0.05, 0.03, 0.06, 0.006, x, y, -0.758);
      // 中扉の鏡（丸い）と天井の監視カメラ
      B.cyl("frameW", 0.135, 0.030, wx - 0.24, 2.47, d.z - 0.78, Math.PI / 2, 0.75, 0, 28, 0.12); B.cyl("mirror", 0.122, 0.006, wx - 0.24 + 0.012, 2.47, d.z - 0.78 + 0.013, Math.PI / 2, 0.75, 0, 28);
      B.cyl("black", 0.045, 0.045, 0.22, C - 0.026, 0.62, 0, 0, 0, 18, 0.035); }
    front(B, op, lay, bt, flange, post);
    /* ---- 遠くから見る時の簡単な形 ---- */
    const X = Bld(); { const q = (k, ...a) => X.box(k, ...a); q("floor", wx * 2, 0.02, 5.16 - S1, 0, F - 0.01, (5.16 + S1) / 2); q("floor", wx * 2, 0.02, S2 + hz - 0.1, 0, Fr - 0.01, (S2 - hz + 0.1) / 2); q("floor", wx * 2, 0.02, S1 - S2, 0, mid - 0.01, (S1 + S2) / 2); q("riser", wx * 2, Fr - F, 0.02, 0, (F + Fr) / 2, S1);
      q("ceil", wx * 2, 0.02, hz * 2 - 0.4, 0, C, -0.09); q("wall", wx * 2, 1.62 - Fr, 0.03, 0, (1.62 + Fr) / 2, -hz + 0.13); q("wall", wx * 2, 0.36, 0.03, 0, 2.68, -hz + 0.13);
      for (const s of [1, -1]) { const open = win[s].slice(); if (s > 0) for (const d of DOORS) open.push({ z0: d.z - d.w / 2, z1: d.z + d.w / 2, y0: 0.3, y1: d.top }); wallPlates(X, "wall", s, wx + 0.02, -hz + 0.10, hz - 0.22, 0.33, C, open, 0.04); for (const o of win[s]) q("glass", 0.006, o.y1 - o.y0, o.z1 - o.z0, s * (hw - 0.03), (o.y0 + o.y1) / 2, (o.z0 + o.z1) / 2); q("lamp", 0.13, 0.02, 8.6, s * 0.44, C - 0.03, -0.4); q("wheelbox", 0.68, WH - 0.33, 1.28, s * (wx - 0.34), (0.33 + WH) / 2, 2.555); q("hump", 0.58, 0.435, 1.3, s * (wx - 0.28), 0.94, -2.75); X.cyl("chrome", 0.0145, 3.6, s * bx, barY, 1.5, Math.PI / 2, 0, 0, 5); }
      for (const s of lay.ST) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), hb = s.k === "side" ? 0.5 : s.k === "wh" ? hbWh : s.k === "fold" ? hbFold : s.k === "bench" ? Math.min(0.66, O.hb) : O.hb; if (!s.up) q(s.pri ? "moqPri" : "moq", s.w, 0.11, 0.43, s.x, s.h - 0.055, s.z, 0, s.yaw); q(s.pri ? "moqPri" : "moq", s.w, hb, 0.09, s.x - n * 0.25, s.h + hb / 2, s.z - c * 0.25, 0, s.yaw); if (s.k !== "wh" && s.k !== "bench") q("frame", 0.05, s.h - s.f - 0.1, 0.10, s.x, (s.h - 0.1 + s.f) / 2, s.z); }
      for (const [x, z] of [[xi, 0.47], [xi, -0.76], [0.66, 3.52], [-xi, 1.24], [0.40, -2.0], [-0.40, -2.0], [0.40, -3.56], [-0.40, -3.56]]) X.cyl("poleO", 0.0155, C - fl(x, z), x, (C + fl(x, z)) / 2, z, 0, 0, 0, 5);
      q("panel", -wx - DRV.x1 > 0 ? 0.9 : wx + DRV.x1, 1.0, 0.03, (-wx + DRV.x1) / 2, 0.95, DRV.partZ); q("dash", wx + DRV.x1, 0.55, 0.45, (-wx + DRV.x1) / 2, 0.98, 4.88); q("wall", wx * 2, 0.86, 0.05, 0, 0.79, 5.08); q("wall", wx * 2, 0.34, 0.10, 0, 2.68, 5.02); q("wheelbox", wx + DRV.x1, DRV.plat - 0.34, 1.6, (-wx + DRV.x1) / 2, (DRV.plat + 0.34) / 2, 4.25);
      q("moqDrv", 0.5, 0.1, 0.46, DRV.x, DRV.plat + DRV.seat - 0.05, DRV.z); q("moqDrv", 0.5, 0.7, 0.1, DRV.x, DRV.plat + DRV.seat + 0.33, DRV.z - 0.27); q("fareB", 0.30, 1.0, 0.36, 0, F + 0.5, 4.2); X.put("black", new THREE.TorusGeometry(DRV.R, 0.014, 5, 16), wheelM()); }
    carve(B); carve(X);
    return CACHE[op] = { near: B.M, far: X.M, straps };
  }
  const fl0 = (B, x, f, z) => { B.cyl("joint", 0.030, 0.020, x, f + 0.010, z, 0, 0, 0, 16, 0.036); };
  const wheelM = () => new THREE.Matrix4().makeRotationX(DRV.tilt * D2R).setPosition(DRV.hub[0], DRV.hub[1], DRV.hub[2]);
  /* ================= 前: 運転席・運賃箱・前の壁・表示 ================= */
  const CLU = { y: 1.345, z: 4.80, t: 40 * D2R, w: 0.50, h: 0.194 };       // 計器盤の中心と傾き
  const cluM = () => mtx(DRV.x, CLU.y, CLU.z, -CLU.t, Math.PI, 0);
  function front(B, op, lay, bt, flange, post) {
    const O = lay.O, F = lay.F, P = DRV.plat, X0 = -wx, X1 = DRV.x1, xm = (X0 + X1) / 2, w = X1 - X0, zp = DRV.partZ;
    /* 運転席の台（床から約 0.33m）と後ろの仕切り */
    B.rb("riser", w, P - 0.33, 5.04 - zp, 0.012, xm, (P + 0.33) / 2 - 0.004, (5.04 + zp) / 2); B.box("plat", w - 0.03, 0.006, 5.0 - zp, xm, P + 0.001, (5.0 + zp) / 2); B.box("chrome", 0.028, 0.012, 1.56, X1 - 0.010, P + 0.002, 4.20); B.box("chrome", 0.012, 0.032, 1.56, X1 + 0.003, P - 0.014, 4.20);
    B.slab("wallLow", w - 0.02, 0.96, 0.028, 0.03, 0.008, xm, F + 0.50, zp, 0, 0, 0, 0, 4); B.slab("acryl", w - 0.05, 0.74, 0.008, 0.03, 0.002, xm, F + 1.36, zp, 0, 0, 0, 0, 4);
    B.tube("chrome", [[X0 + 0.01, F + 0.985, zp], [X1 + 0.005, F + 0.985, zp]], 0.012, 0, 10); B.tube("chrome", [[X0 + 0.01, F + 1.745, zp], [X1 + 0.005, F + 1.745, zp]], 0.012, 0, 10);
    { const x = X1 + 0.012, y0 = F; B.tube("poleO", [[x, y0, zp], [x, C - 0.02, zp]], 0.0165, 0, 12); fl0(B, x, y0, zp); flange(x, zp); bt(x + 0.004, F + 1.40, zp - 0.012, Math.PI);
      B.tube("chrome", [[x, P + 0.62, zp], [x, P + 0.62, 3.80], [x, P + 0.02, 3.86]], 0.0145, 0.10, 12);                                                                         // 運転席の横の手すり
      B.tube("chrome", [[X1 - 0.02, P, 4.62], [X1 - 0.02, P + 0.42, 4.62], [X1 - 0.02, P + 0.42, 4.71]], 0.0125, 0.08, 10); }
    B.card("sign:info", 0.42, 0.30, xm + 0.06, F + 0.70, zp - 0.0165, 0, Math.PI, 0); for (const q of [-1, 1]) B.box("alumi", 0.44, 0.010, 0.006, xm + 0.06, F + 0.70 + q * 0.153, zp - 0.017);
    B.rb("acryl", 0.24, 0.16, 0.04, 0.006, xm - 0.24, F + 0.38, zp - 0.034); B.card("sign:leaf", 0.21, 0.17, xm - 0.24, F + 0.42, zp - 0.030, 0, Math.PI, 0);
    /* 運転士の席: 空気ばねの台・座面・背・頭あて・ひじ掛け・調節のつまみ・ベルト */
    { const x = DRV.x, z = DRV.z, y = P + DRV.seat; B.rb("black", 0.42, 0.035, 0.46, 0.010, x, P + 0.024, z); for (let i = 0; i < 5; i++) B.rb("rubber", 0.33 - (i % 2) * 0.035, 0.046, 0.35 - (i % 2) * 0.035, 0.018, x, P + 0.065 + i * 0.038, z); B.rb("black", 0.46, 0.055, 0.46, 0.018, x, y - 0.175, z);
      B.rb("moqDrv", 0.46, 0.125, 0.49, 0.045, x, y - 0.064, z + 0.01, -0.06, 0, 0, 0.012); for (const s of [-1, 1]) B.rb("moqDrv", 0.06, 0.13, 0.44, 0.028, x + s * 0.200, y - 0.045, z + 0.01, -0.06, 0, s * 0.18);
      const T = 7 * D2R, bk = (k, ww, hh, t, rc, yy, off, xx, cr, ry) => B.slab(k, ww, hh, t, rc, Math.min(0.030, t / 2 - 0.001), x + (xx || 0), y + yy * Math.cos(T) + off * Math.sin(T), z - 0.235 - yy * Math.sin(T) + off * Math.cos(T), -T, ry || 0, 0, cr || 0, 5);
      bk("moqDrv", 0.48, 0.62, 0.10, 0.09, 0.30, 0, 0, 0.014); for (const s of [-1, 1]) bk("moqDrv", 0.09, 0.50, 0.12, 0.04, 0.29, 0.022, s * 0.205, 0, -s * 0.28); bk("black", 0.47, 0.60, 0.035, 0.09, 0.30, -0.058, 0, 0);
      for (const s of [-1, 1]) bk("chrome", 0.012, 0.14, 0.012, 0.005, 0.64, -0.01, s * 0.06); bk("cover", 0.29, 0.20, 0.09, 0.05, 0.755, -0.004, 0, 0.010);
      B.rb("black", 0.05, 0.035, 0.30, 0.015, x + 0.275, y + 0.21, z - 0.07, 0.05); B.cyl("black", 0.030, 0.022, x - 0.262, y - 0.055, z - 0.16, 0, 0, Math.PI / 2, 18); B.rb("black", 0.012, 0.022, 0.11, 0.005, x - 0.262, y - 0.115, z + 0.12); B.rb("black", 0.012, 0.022, 0.09, 0.005, x + 0.262, y - 0.115, z + 0.10);
      B.tube("belt2", [[x - 0.21, y + 0.60, z - 0.31], [x - 0.24, y + 0.35, z - 0.24], [x - 0.265, y - 0.08, z - 0.16]], 0.011, 0.06, 6); B.rb("btnR", 0.022, 0.05, 0.026, 0.005, x + 0.255, y + 0.03, z - 0.13); }
    /* 計器台: 計器の覆い・右の操作台・左の変速ボタンの台・柱（ハンドルの軸） */
    B.rb("dash", w - 0.02, 0.30, 0.46, 0.055, xm, 1.045, 4.92); B.rb("dashLo", w - 0.12, 0.26, 0.20, 0.03, xm, 0.80, 5.00); B.rb("dashHi", w - 0.05, 0.010, 0.40, 0.004, xm, 1.197, 4.94);
    { const m = cluM(), q = (k, g, x, y, z, rx, ry, rz) => B.put(k, g, m.clone().multiply(mtx(x, y, z, rx, ry, rz)));
      q("dash", rbox(0.64, 0.25, 0.26, 0.045), 0, 0.005, -0.140); q("dash", rbox(0.65, 0.022, 0.21, 0.010), 0, 0.135, -0.015, 0.10); for (const s of [-1, 1]) q("dash", rbox(0.022, 0.24, 0.13, 0.010), s * 0.316, 0.012, -0.005); // Recessed twin instruments, bright retaining lips and rocker switches beside the cluster.
      // Recessed brow. The Erga has a wraparound upper edge; older buses have a square binnacle.
      const brc=op==="chutetsu",erga=op==="ryobi",deep=op==="uno"?.073:brc?.052:erga?.095:.085;
      const cowl=new THREE.Shape(), span=brc?.301:.319, rise=brc?.005:erga?.053:.032;
      cowl.moveTo(-span,.091);
      cowl.bezierCurveTo(-span,.157,-.224,.148+rise,0,.148+rise);
      cowl.bezierCurveTo(.224,.148+rise,span,.157,span,.091);
      cowl.lineTo(span-.019,.088);
      cowl.bezierCurveTo(span-.021,.13,.218,.126+rise,0,.126+rise);
      cowl.bezierCurveTo(-.218,.126+rise,-span+.021,.13,-span+.019,.088);
      cowl.closePath();
      q("dashHi",new THREE.ExtrudeGeometry(cowl,{depth:deep+.117,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:2}),0,0,-.117);
      for(const side of [-1,1]){
        q("dashHi",rbox(.019,.209,deep+.092,.007),side*(span-.009),-.004,(deep-.092)/2);
        q("black",rbox(.058,.031,.013,.006),side*.185,.112,.016);
        for(let i=0;i<3;i++) q("sw",rbox(.009,.015,.007,.002),side*.185+(i-1)*.014,.112,.024);
      }
      // A separate telltale recess and moulded ventilation grilles flank the cluster.
      for(const side of [-1,1]){
        q("dashHi",rbox(.059,.228,.043,.007),side*.359,0,-.023);
        q("black",rbox(.048,.181,.009,.004),side*.359,0,.002);
        for(let j=0;j<12;j++)q("sw",rbox(.043,.006,.014,.002),side*.359,.08-j*.014,.008,.3);
        q("alumi",rbox(.017,.008,.011,.002),side*.359,-.003,.014);
      }
      for(const x of [-.082,.082]){
        q("black",new THREE.TorusGeometry(.079,.003,6,48),x,-.004,.005);
        q("chrome",new THREE.TorusGeometry(.077,.0012,6,48),x,-.004,.008);
      }
      for(const side of [-1,1])for(let j=0;j<4;j++){
        const x=side*.278,y=.077-j*.051;
        q("black",rbox(.042,.048,.013,.004),x,y,.001);
        q(j===0&&side===1?"btnR":"sw",rbox(.031,.038,.014,.003),x,y,.012,j%2?.17:-.17);
        q("alumi",rbox(.014,.002,.002,.0006),x,y+.008,.021);
      }
      q("cluster", new THREE.PlaneGeometry(CLU.w, CLU.h), 0, 0, 0.001); q("black", rbox(0.53, 0.012, 0.012, 0.004), 0, -0.106, 0); q("lens", new THREE.PlaneGeometry(CLU.w + 0.06, CLU.h + 0.02), 0, 0, 0.016); }
    { const a = new THREE.Vector3(...DRV.hub), b = new THREE.Vector3(DRV.x, 0.72, 5.0), d = b.clone().sub(a), l = d.length(), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const at = (t) => m.clone().setPosition(a.x + d.x * t, a.y + d.y * t, a.z + d.z * t);
      B.put("dash", new THREE.CylinderGeometry(0.062, 0.052, l * 0.42, 22), at(0.27)); B.put("rubber", new THREE.CylinderGeometry(0.034, 0.040, l * 0.55, 16), at(0.70)); B.rb("rubber", 0.20, 0.06, 0.16, 0.025, DRV.x, P + 0.02, 4.96);
      const st = (s, k) => { B.tube("black", [[DRV.x + s * 0.05, DRV.hub[1] - 0.06, DRV.hub[2] + 0.055], [DRV.x + s * 0.17, DRV.hub[1] - 0.03, DRV.hub[2] + 0.09], [DRV.x + s * 0.235, DRV.hub[1] - 0.015, DRV.hub[2] + 0.105]], 0.0075, 0.03, 8, true); B.rb(k, 0.045, 0.020, 0.020, 0.008, DRV.x + s * 0.232, DRV.hub[1] - 0.015, DRV.hub[2] + 0.104, 0, s * 0.12, s * 0.2); }; st(1, "black"); st(-1, "black"); }
    { const x = -1.055; B.rb("dash", 0.20, 0.15, 0.94, 0.030, x, 1.095, 4.30); B.rb("dashLo", 0.17, 0.36, 0.80, 0.02, x - 0.01, 0.86, 4.32); B.rb("black", 0.155, 0.006, 0.80, 0.002, x, 1.171, 4.30);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 9; j++) { const z = 4.66 - j * 0.044, xx = x - 0.036 + i * 0.066; B.rb(j === 2 && i ? "btnR" : j === 5 && !i ? "btnGr" : "sw", 0.045, 0.016, 0.031, 0.005, xx, 1.180, z, (i + j) % 3 ? 0.12 : -0.12); }
      B.card("sign:sw", 0.150, 0.40, x, 1.1752, 4.49, -Math.PI / 2, Math.PI, 0);
      // 扉を開け閉めする 2 本のレバー（前扉・中扉）
      for (const [i, k] of [[0, "btnR"], [1, "btnB"]]) { const z = 4.13 - i * 0.10; B.rb("black", 0.08, 0.020, 0.075, 0.008, x + 0.02, 1.180, z); B.cyl("chrome", 0.0055, 0.075, x + 0.02, 1.222, z, 0.25, 0, 0, 8); B.put(k, new THREE.SphereGeometry(0.0155, 14, 10), mtx(x + 0.02, 1.262, z + 0.010)); }
      B.rb("dash", 0.06, 0.05, 0.10, 0.02, -wx + 0.03, 1.32, 4.70); }
    { const x = -0.345; B.rb("dash", 0.17, 0.15, 0.24, 0.030, x, 1.215, 4.74, -0.30); B.rb("dash", 0.13, 0.22, 0.20, 0.03, x, 1.07, 4.80); B.card("sign:gear", 0.144, 0.050, x, 1.2880, 4.7175, -Math.PI / 2 + 0.30, Math.PI, 0);                                     // 押しボタン式の変速（R・N・D）の台。ボタンの灯は cabParts
      B.rb("black", 0.24, 0.155, 0.030, 0.010, -0.28, 1.435, 4.93, 0.22, 0.40); B.face("scr:unit", 0.215, 0.125, 0.030, -0.28, 1.435, 4.93, 0.22, 0.40); B.cyl("black", 0.012, 0.12, -0.27, 1.31, 4.95, 0, 0, 0, 10);   // 案内放送と運賃表示の操作画面
      B.rb("black", 0.19, 0.062, 0.16, 0.008, -1.045, 1.236, 4.90, 0.10, -0.30); B.face("scr:tacho", 0.17, 0.045, 0.16, -1.045, 1.236, 4.90, 0.10, -0.30);                                   // デジタルの運行記録計
      B.slab("paperB", 0.135, 0.20, 0.006, 0.008, 0.002, -1.02, 1.42, 4.99, 0.30, -0.42, 0); B.face("paper", 0.115, 0.178, 0.006, -1.02, 1.42, 4.99, 0.30, -0.42); }          // 時刻表（スターフ）
    // Angled driver's terminal, mount, rubber push keys and coiled microphone lead.
    {
      const right=op==="okaden"||op==="ryobi", x=right?-1.058:-.345;
      const y=right?1.417:1.412, z=right?4.603:4.675, yaw=right?-.47:.56;
      const base=mtx(x,y,z,.4,yaw,0);
      function local(k,w,h,d,x,y,z){
        B.put(k,rbox(w,h,d,Math.min(.008,d*.21,w*.19,h*.19)),base.clone().multiply(mtx(x,y,z)));
      }
      B.rb("black",.094,.021,.083,.008,x,1.198,z+.014);
      B.cyl("dashHi",.014,.236,x,1.309,z+.019,0,0,0,14);
      local("black",.167,.133,.049,0,0,0);
      local("dashHi",.174,.01,.071,0,.066,-.017);
      B.put("scr:fare",new THREE.PlaneGeometry(.145,.075),base.clone().multiply(mtx(0,.014,-.0255,0,Math.PI,0)));
      for(let i=0;i<6;i++)local(i===0?"btnR":"sw",.018,.014,.012,-.0575+i*.023,-.042,-.028);
      const points=[];
      for(let i=0;i<=48;i++)points.push([x+.061+.009*Math.cos(i*.9),1.398-.187*i/48,z-.009+.009*Math.sin(i*.9)]);
      B.tube("black",points,.003,.007,6);
      for(const s of [-1,1]){
        const a=DRV.x+s*.219;
        for(let i=0;i<4;i++) B.cyl(i===1?"alumi":"rubber",.016,.005,a+s*.007*i,DRV.hub[1]-.015,DRV.hub[2]+.105,0,0,Math.PI/2,14);
      }
    }
    // ペダル（右がアクセル、左がブレーキ）と足のせ
    B.rb("rubber", 0.075, 0.21, 0.018, 0.007, DRV.x - 0.15, P + 0.115, 4.655, 0.70); B.rb("rubber", 0.105, 0.085, 0.020, 0.007, DRV.x + 0.005, P + 0.15, 4.66, 0.85); B.tube("black", [[DRV.x + 0.005, P + 0.15, 4.67], [DRV.x + 0.005, P + 0.22, 4.78], [DRV.x + 0.005, P + 0.36, 4.86]], 0.009, 0.03, 8); B.rb("rubber", 0.10, 0.02, 0.27, 0.008, DRV.x + 0.24, P + 0.075, 4.64, -0.45);
    /* 前の壁・柱・上の箱・日よけ・鏡・扇風機 */
    { // 前の窓の下の縁。エルガとブルーリボンシティは、扉の側だけガラスが約 1.0m まで下がる
      const xl = O.lowX === undefined ? wx : O.lowX, seg = (a, b, y) => { const m = (a + b) / 2, q = b - a; B.rb("wallLow", q - 0.004, y - 0.335, 0.12, 0.03, m, (y + 0.335) / 2, 5.10); B.box("rubber", q, 0.03, 0.05, m, y + 0.005, 5.18); const a1 = Math.max(a, -0.24); if (b > a1) B.rb("dash", b - a1, 0.055, 0.26, 0.022, (a1 + b) / 2, y - 0.02, 5.06); };
      seg(-wx + 0.01, xl, 1.135); if (xl < wx) { seg(xl, wx - 0.01, 0.985); B.rb("dash", 0.05, 0.20, 0.26, 0.02, xl, 1.035, 5.06); } if (O.pillar) { B.rb("rubber", 0.055, 1.44, 0.05, 0.015, 0, 1.84, 5.15); } }
    for (const s of [1, -1]) { B.rb("wall", 0.05, 1.66, 0.15, 0.018, s * 1.166, 1.90, 5.015); B.box("rubber", 0.018, 1.46, 0.03, s * 1.150, 1.84, 5.095); }
    B.rb("wall", wx * 2, 0.32, 0.36, 0.05, 0, 2.715, 4.98); B.rb("wall", 0.18, 0.12, 1.12, 0.02, wx - 0.09, 2.80, 4.60); B.box("rubber", wx * 2 - 0.12, 0.022, 0.04, 0, 2.55, 5.15);
    B.cyl("alumi", 0.020, 1.02, DRV.x + 0.12, 2.535, 5.03, 0, 0, Math.PI / 2, 12); B.box("shade", 0.98, 0.10, 0.003, DRV.x + 0.12, 2.480, 5.035); B.box("alumi", 0.98, 0.012, 0.010, DRV.x + 0.12, 2.427, 5.035);
    const mir = (x, y, z, ww, h, rx, ry) => { const m = mtx(x, y, z, rx, ry, 0); B.put("mirBody", slab(ww + 0.022, h + 0.022, 0.030, 0.035, 0.012, 0, 5), m); B.put("mirror", slab(ww, h, 0.004, 0.028, 0.0015, 0.004, 5), m.clone().multiply(mtx(0, 0, 0.0165))); B.tube("black", [[x, y + h / 2, z + 0.01], [x, y + h / 2 + 0.05, z + 0.03], [x, 2.56, z + 0.05]], 0.007, 0.02, 8); };
    mir(0.02, 2.40, 4.88, 0.36, 0.155, 0.18, Math.PI + 0.42); mir(0.66, 2.42, 4.86, 0.20, 0.13, 0.22, Math.PI + 0.85);
    { const x = -1.02, y = 2.40, z = 4.80, m = mtx(x, y, z, -0.15, Math.PI - 0.30, 0); B.put("black", new THREE.TorusGeometry(0.085, 0.004, 6, 28), m); B.put("black", new THREE.TorusGeometry(0.055, 0.0025, 5, 24), m.clone().multiply(mtx(0, 0, 0.022))); B.put("black", new THREE.CylinderGeometry(0.026, 0.032, 0.07, 16), m.clone().multiply(mtx(0, 0, -0.04, Math.PI / 2))); for (let i = 0; i < 3; i++) B.put("fan", rbox(0.034, 0.066, 0.003, 0.0012), m.clone().multiply(mtx(0, 0, 0, 0, 0, i * 2.094)).multiply(mtx(0, 0.043, 0, 0, 0.5, 0))); for (let i = 0; i < 8; i++) B.put("black", new THREE.CylinderGeometry(0.0012, 0.0012, 0.17, 4), m.clone().multiply(mtx(0, 0, 0.018, 0, 0, i * Math.PI / 8))); B.cyl("black", 0.009, 0.13, x, y + 0.10, z + 0.04, 0.3, 0, 0, 10); }
    // 前の表示（行き先・次の停留所・運賃）
    if (O.sign === "monitor") { B.rb("black", 0.80, 0.42, 0.055, 0.012, 0.16, 2.605, 4.745, -0.10); B.face("disp", 0.74, 0.36, 0.055, 0.16, 2.605, 4.745, -0.10); }
    else if (O.sign === "led24") { B.rb("signBox", 0.94, 0.375, 0.10, 0.012, 0.16, 2.630, 4.745, -0.10); B.face("disp", 0.88, 0.32, 0.10, 0.16, 2.630, 4.745, -0.10); }
    else { B.rb("black", 0.52, 0.32, 0.05, 0.012, -0.10, 2.600, 4.745, -0.10); B.face("disp", 0.47, 0.264, 0.05, -0.10, 2.600, 4.745, -0.10); B.rb("signBox", 0.66, 0.155, 0.08, 0.010, 0.53, 2.70, 4.76, -0.10); B.face("disp2", 0.61, 0.115, 0.08, 0.53, 2.70, 4.76, -0.10); }
    /* 前扉のまわり: 橙の握り棒・消火器・車輪止め・カバー */
    for (const z of [4.055, 5.03]) B.tube("poleO", [[wx - 0.03, 0.98, z], [wx - 0.095, 1.03, z], [wx - 0.095, 1.80, z], [wx - 0.03, 1.85, z]], 0.014, 0.035, 10);
    B.tube("poleO", [[0.62, F, 4.90], [0.62, 0.90, 4.90], [0.24, 0.90, 4.90], [0.24, F, 4.90]], 0.014, 0.08, 10);
    B.cyl("fire", 0.048, 0.33, 0.52, F + 0.185, 4.965, 0, 0, 0, 20); B.put("fire", new THREE.SphereGeometry(0.048, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), mtx(0.52, F + 0.35, 4.965)); B.rb("black", 0.030, 0.050, 0.075, 0.008, 0.52, F + 0.425, 4.955); B.tube("black", [[0.545, F + 0.41, 4.955], [0.60, F + 0.36, 4.955], [0.585, F + 0.10, 4.955]], 0.007, 0.04, 8); B.card("sign:fire", 0.062, 0.10, 0.52, F + 0.21, 4.965 - 0.0495, 0, Math.PI, 0);
    for (const x of [0.33, 0.42]) { const g = new THREE.CylinderGeometry(0.085, 0.085, 0.07, 3, 1); B.put("chock", g, mtx(x, F + 0.075, 4.95, 0, 0, Math.PI / 2)); }
    /* 運賃箱 */
    { const x = 0.0, z = 4.20, y = F, K = O.fare; B.rb("black", 0.30, 0.10, 0.36, 0.010, x, y + 0.05, z); B.rb("fareB", 0.315, 0.86, 0.375, 0.022, x, y + 0.52, z); B.rb("fareT", 0.320, 0.085, 0.22, 0.020, x, y + 0.985, z + 0.075);
      for (const sx of [-1, 1]) B.rb("pad", 0.024, 0.74, 0.026, 0.008, x + sx * 0.152, y + 0.53, z - 0.182);
      // 客の側（後ろ向きの面）: 両替の口・お札の口・つり銭の受け皿
      const zf = z - 0.1885; B.card("sign:fare", 0.25, 0.30, x, y + 0.76, zf - 0.0008, 0, Math.PI, 0); B.rb("black", 0.22, 0.10, 0.055, 0.012, x, y + 0.50, zf - 0.012); B.rb("mesh", 0.17, 0.05, 0.03, 0.010, x, y + 0.505, zf - 0.030); B.rb("btnGr", 0.10, 0.022, 0.022, 0.006, x + 0.055, y + 0.80, zf - 0.008); B.rb("btnB", 0.058, 0.036, 0.018, 0.006, x - 0.075, y + 0.80, zf - 0.007); B.box("sash", 0.27, 0.004, 0.003, x, y + 0.42, zf); B.cyl("chrome", 0.011, 0.012, x + 0.10, y + 0.34, zf, Math.PI / 2, 0, 0, 14);
      // 上: 硬貨を入れる透明の口・整理券の口・カードを当てる所・傾いた画面
      B.rb("black", 0.17, 0.014, 0.17, 0.005, x + 0.060, y + 0.957, z - 0.095); B.rb("steelB", 0.12, 0.008, 0.10, 0.003, x + 0.060, y + 0.966, z - 0.095, 0.16); for (const [a, b, c, e] of [[0.150, 0.005, 0, -0.078], [0.150, 0.005, 0, 0.070], [0.005, 0.150, 0.075, 0], [0.005, 0.150, -0.075, 0]]) B.box("acryl", a, 0.10, b, x + 0.060 + c, y + 1.012, z - 0.095 + e);
      B.rb("icBody", 0.125, 0.030, 0.150, 0.012, x - 0.088, y + 0.972, z - 0.098, -0.14); B.slab("icFace", 0.095, 0.11, 0.004, 0.012, 0.0015, x - 0.088, y + 0.989, z - 0.099, -Math.PI / 2 - 0.14); B.cyl("icLamp", 0.036, 0.002, x - 0.088, y + 0.9915, z - 0.099, -0.14, 0, 0, 24);
      B.rb("fareT", 0.30, 0.17, 0.045, 0.012, x, y + 1.075, z + 0.055, 0.35); B.face("scr:fare", 0.245, 0.120, 0.045, x, y + 1.075, z + 0.055, 0.35);
      B.cyl("chrome", 0.014, 0.62, X1 + 0.012, P + 0.31, 4.05, 0, 0, 0, 12); }
  }
  /* 動く物（別の形にして、運転する時に回す）: ハンドル・針・変速のボタンの灯・駐車ブレーキ・上級者の変速レバー */
  const wheelsByOperator = new Map();
  function moving(op) {
    if(wheelsByOperator.has(op))return wheelsByOperator.get(op); const wh = Bld(), R = DRV.R;
    // Raised horn pad, satin horn trim, double ribs and grip seams rotate with the rim.
    wh.put("wheelR", new THREE.TorusGeometry(R, .015, 16, 72));
    // The horn pad is on the driver-facing (negative Z) side of the wheel.
    const aero=op==="okaden"||op==="uno", brc=op==="chutetsu", wide=op==="ryobi";
    const padW=brc?.116:wide?.174:.156, padH=brc?.081:wide?.118:.099;
    const skin=op==="uno"?"wheelR":"wheelP";
    for(const s of [-1,1]){
      const t=brc?.006:aero?.044:.023;
      wh.tube(skin,[[s*.043,t*.3,.006],[s*.109,t,.002],[s*.168,t*1.2,.001],[s*.218,t,0]],brc?.014:.023,.02,12);
      if(!brc)wh.tube(skin,[[s*.039,-.023,.002],[s*.075,-.053,.003],[s*.115,-.121,.001],[s*(aero?.151:.129),aero?-.155:-.179,0]],aero?.018:.021,.016,12);
      wh.tube("dashHi",[[s*.077,t*.6,-.015],[s*.123,t,-.021],[s*.177,t*1.07,-.018]],.0028,.011,7);
      for(const ang of [.43,1.24,2.31]){
        wh.put("dashHi",new THREE.TorusGeometry(.015,.0009,5,18),mtx(s*Math.sin(ang)*R,Math.cos(ang)*R,0,0,Math.PI/2,-s*ang));
      }
    }
    wh.rb("wheelR",padW+.01,padH+.012,.044,.019,0,-.006,.005);
    wh.slab(skin,padW,padH,.016,.03,.006,0,-.006,-.022,0,Math.PI,0);
    wh.cyl("dash",.051,.057,0,0,.045,Math.PI/2,0,0,22);
    if(wide){
      wh.put("dashHi",new THREE.TorusGeometry(.025,.0018,6,38),mtx(0,0,-.032));
      wh.rb("alumi",.034,.003,.002,.0008,0,0,-.033);
    }else if(aero){
      for(const s of [-1,1])wh.rb("alumi",.011,.006,.002,.001,s*.005,-.007,-.032,0,0,s*.52);
      wh.rb("alumi",.006,.011,.002,.001,0,.003,-.032);
    }else wh.rb("alumi",.029,.005,.003,.001,0,0,-.032);
    wh.rb("dashHi",padW*.47,.004,.002,.0008,0,-.031,-.031);
    for(const s of [-1,1]){
      wh.rb("dashHi",.016,.002,.002,.0008,s*.052,.008,-.031);
      wh.rb("dashHi",.012,.002,.002,.0008,s*.052,.003,-.031);
    }
    const nd = (l, b) => { const s = new THREE.Shape(); s.moveTo(-b, -0.014); s.lineTo(b, -0.014); s.lineTo(b * 0.28, l); s.lineTo(-b * 0.28, l); s.closePath(); return new THREE.ShapeGeometry(s); };
    const pb = Bld(); pb.rb("black", 0.055, 0.030, 0.10, 0.010, 0, 0, 0); const arm = Bld(); arm.cyl("chrome", 0.0075, 0.115, 0, 0.058, 0, 0, 0, 0, 10); arm.rb("pad", 0.040, 0.034, 0.024, 0.009, 0, 0.122, 0);
    const lv = Bld(); lv.cyl("chrome", 0.011, 0.42, 0, 0.21, 0, 0, 0, 0, 12, 0.009); lv.put("black", new THREE.SphereGeometry(0.032, 18, 14), mtx(0, 0.44, 0)); const boot = Bld(); boot.cyl("rubber", 0.075, 0.10, 0, 0.05, 0, 0, 0, 0, 18, 0.032);
    const parts = { wheel: wh.M, needle: nd(0.060, 0.0022), small: nd(0.020, 0.0014), cap: new THREE.CircleGeometry(0.0085, 18), pbBase: pb.M, pbArm: arm.M, lever: lv.M, boot: boot.M };
    wheelsByOperator.set(op,parts);
    return parts;
  }
  // 計器の絵の中の針の中心（計器盤の座標）と、振れ角
  const GAUGE = { spd: [0.082, -0.004], tac: [-0.082, -0.004], fuel: [-0.208, 0.044], temp: [-0.208, -0.046], mid: [0.209, -0.040], a0: 111.8 };
  /* ================= 絵（自作。実在の広告・掲示・ロゴは写していない） ================= */
  const FT = "'Hiragino Sans','Noto Sans JP','Yu Gothic','Meiryo',sans-serif";
  const AT = { cluster: [0, 0, 1024, 398], "sign:rear": [0, 400, 512, 128], "sign:mid": [512, 400, 512, 62], "sign:exit": [512, 466, 256, 85], "sign:ticket": [770, 466, 128, 47], "sign:step": [900, 466, 124, 44], "sign:info": [0, 530, 400, 286], "sign:fare": [402, 556, 220, 264], "sign:sw": [624, 556, 128, 341], "sign:pri": [754, 516, 256, 128], "sign:wc": [754, 646, 128, 128], "scr:unit": [884, 646, 140, 81], "sign:fire": [884, 730, 62, 100], "scr:fare": [754, 832, 256, 125], "sign:leaf": [0, 820, 210, 170], paper: [212, 822, 115, 178], "scr:tacho": [402, 822, 220, 58], "sign:gear": [402, 884, 184, 64] };
  const txt = (g, t, x, y, px, col, al, w, mw) => { g.font = (w || "bold") + " " + px + "px " + FT; g.fillStyle = col; g.textAlign = al || "center"; g.textBaseline = "middle"; if (mw) g.fillText(t, x, y, mw); else g.fillText(t, x, y); };
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  function noSign(g, x, y, r, f) { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); f(); g.strokeStyle = "#cf2a22"; g.lineWidth = r * 0.17; g.beginPath(); g.arc(x, y, r * 0.88, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.62, y - r * 0.62); g.lineTo(x + r * 0.62, y + r * 0.62); g.stroke(); }
  function drawAtlas(g, W, H) {
    g.fillStyle = "#f4f4f0"; g.fillRect(0, 0, W, H);
    const at = (k, f) => { const [x, y, w, h] = AT[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
    // 計器盤: 左に燃料と水温の小さい計器、回転計（0〜30 ×100、29 から赤）、速度計（0〜140）、右に警告灯と液晶
    at("cluster", (w, h) => { const S = w / CLU.w, X = (x) => w / 2 + x * S, Y = (y) => h / 2 - y * S; g.fillStyle = "#0d0f11"; g.fillRect(0, 0, w, h);
      const dial = (cx, cy, r, max, st, mn, unit, red, fs) => { const gr = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r); gr.addColorStop(0, "#1b1e21"); gr.addColorStop(1, "#0a0b0d"); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = "#8d9498"; g.lineWidth = 4; g.stroke();
        const a = (v) => (-GAUGE.a0 + 2 * GAUGE.a0 * v / max) * D2R; if (red) { g.strokeStyle = "#e0352b"; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, r - 13, a(red) - Math.PI / 2, a(max) - Math.PI / 2); g.stroke(); }
        for (let v = 0; v <= max + 1e-6; v += mn) { const big = Math.abs(v / st - Math.round(v / st)) < 1e-6, t = a(v), sx = Math.sin(t), cy1 = -Math.cos(t), r0 = r - 9, r1 = r0 - (big ? 20 : 11); g.strokeStyle = "#e8ebe6"; g.lineWidth = big ? 4.5 : 2; g.beginPath(); g.moveTo(cx + sx * r0, cy + cy1 * r0); g.lineTo(cx + sx * r1, cy + cy1 * r1); g.stroke(); if (big) txt(g, String(Math.round(v)), cx + sx * (r1 - 20), cy + cy1 * (r1 - 17), fs, "#f0f2ee"); }
        txt(g, unit, cx, cy + r * 0.52, 19, "#c5cbc8"); };
      const R = 0.078 * S; dial(X(GAUGE.tac[0]), Y(GAUGE.tac[1]), R, 30, 5, 1, "×100r/min", 29, 27); dial(X(GAUGE.spd[0]), Y(GAUGE.spd[1]), R, 140, 20, 5, "km/h", 0, 26);
      for (const [q, a, b, t] of [[GAUGE.fuel, "E", "F", "燃料"], [GAUGE.temp, "C", "H", "水温"]]) { const cx = X(q[0]), cy = Y(q[1]), r = 0.036 * S; g.fillStyle = "#0a0b0d"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = "#8d9498"; g.lineWidth = 3; g.stroke(); for (let i = 0; i <= 4; i++) { const h2 = (-60 + i * 30) * D2R; g.strokeStyle = i === (a === "E" ? 0 : 4) ? "#e0352b" : "#e8ebe6"; g.lineWidth = 4; g.beginPath(); g.moveTo(cx + Math.sin(h2) * r * 0.9, cy - Math.cos(h2) * r * 0.9); g.lineTo(cx + Math.sin(h2) * r * 0.66, cy - Math.cos(h2) * r * 0.66); g.stroke(); } txt(g, a, cx - r * 0.55, cy + r * 0.10, 19, "#f0f2ee"); txt(g, b, cx + r * 0.55, cy + r * 0.10, 19, "#f0f2ee"); txt(g, t, cx, cy + r * 0.58, 17, "#c5cbc8"); }
      // 警告灯の並び（消えている）
      const n = ["ABS", "ASR", "空気", "充電", "油圧", "扉", "半ドア", "排気"]; n.forEach((t, i) => { const x = X(0.176) + (i % 2) * 68, y = Y(0.086) + Math.floor(i / 2) * 34; g.fillStyle = "#1c2022"; rrect(g, x, y, 62, 28, 4); g.fill(); txt(g, t, x + 31, y + 15, 16, "#596063"); }); for (const [x, d] of [[-0.018, -1], [0.018, 1]]) { const px = X(x), py = Y(0.078); g.fillStyle = "#1d3a24"; g.beginPath(); g.moveTo(px + d * 13, py); g.lineTo(px - d * 5, py - 11); g.lineTo(px - d * 5, py + 11); g.fill(); } });
    at("sign:rear", (w, h) => { g.fillStyle = "#e9e6da"; g.fillRect(0, 0, w, h); noSign(g, 62, 64, 46, () => { g.fillStyle = "#222"; g.fillRect(34, 60, 44, 10); g.fillStyle = "#d9803a"; g.fillRect(78, 60, 10, 10); }); txt(g, "車内は禁煙です", 122, 44, 28, "#26323c", "left"); txt(g, "走行中は席を立たないでください", 122, 86, 21, "#26323c", "left", "bold", 270); noSign(g, 450, 64, 46, () => { g.fillStyle = "#222"; rrect(g, 437, 38, 26, 52, 5); g.fill(); g.fillStyle = "#9cc7e6"; g.fillRect(441, 45, 18, 28); }); });
    at("sign:mid", (w, h) => { g.fillStyle = "#f7f7f3"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f7a45"; g.fillRect(0, 0, 118, h); txt(g, "入口", 59, 32, 38, "#fff"); txt(g, "整理券をお取りください", 316, 32, 31, "#1b2b36", "center", "bold", 380); });
    at("sign:exit", (w, h) => { g.fillStyle = "#148a4a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); txt(g, "非常口", w / 2, h / 2 + 2, 52, "#fff"); });
    at("sign:ticket", (w, h) => { g.fillStyle = "#f3f2ec"; g.fillRect(0, 0, w, h); txt(g, "整理券", w / 2, h / 2 + 1, 33, "#cf2a22"); });
    at("sign:step", (w, h) => { g.fillStyle = "#f2c81a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#111"; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); txt(g, "足もと注意", w / 2, h / 2 + 1, 20, "#111"); });
    at("sign:info", (w, h) => { g.fillStyle = "#fbfaf5"; g.fillRect(0, 0, w, h); g.fillStyle = "#26599a"; g.fillRect(0, 0, w, 46); txt(g, "ご乗車のお客さまへ", w / 2, 24, 25, "#fff"); ["お降りの方は押しボタンでお知らせください", "バスが止まってから席をお立ちください", "両替は停車中にお願いします", "お年寄りや体の不自由な方に席をおゆずりください"].forEach((t, i) => { g.fillStyle = "#e0651c"; g.beginPath(); g.arc(24, 82 + i * 50, 8, 0, 7); g.fill(); txt(g, t, 44, 83 + i * 50, 19, "#26323c", "left", "bold", 345); }); });
    at("sign:fare", (w, h) => { g.fillStyle = "#eef0ee"; g.fillRect(0, 0, w, h); g.fillStyle = "#6b4a9c"; g.fillRect(0, 0, w, 40); txt(g, "両替", w / 2, 21, 27, "#fff"); txt(g, "千円札", 130, 62, 19, "#2b3136"); g.fillStyle = "#1b1e20"; g.fillRect(82, 100, 100, 12); txt(g, "硬貨", 46, 62, 19, "#2b3136"); g.fillStyle = "#ffd84a"; rrect(g, 14, 158, w - 28, 88, 8); g.fill(); txt(g, "つり銭は出ません", w / 2, 184, 21, "#8a1f18"); txt(g, "先に両替をしてください", w / 2, 218, 18, "#2b3136", "center", "bold", 176); });
    at("sign:sw", (w, h) => { g.fillStyle = "#17191b"; g.fillRect(0, 0, w, h); const t = ["前照灯", "室内灯", "冷房", "暖房", "換気", "ワイパー", "マイク", "放送", "予備"]; for (let i = 0; i < 9; i++) { txt(g, t[i], 14, 20 + i * 37.5, 10, "#cfd3d1", "center", "bold", 25); } });
    at("sign:pri", (w, h) => { g.fillStyle = "#f5b51d"; g.fillRect(0, 0, w, h); txt(g, "優先席", w / 2, 42, 50, "#1c2430"); g.fillStyle = "#1c2430"; for (let i = 0; i < 4; i++) { const x = 56 + i * 48; g.beginPath(); g.arc(x, 82, 7, 0, 7); g.fill(); rrect(g, x - 8, 91, 16, 26, 5); g.fill(); if (i === 0) { g.fillRect(x + 11, 98, 3, 20); } if (i === 1) { g.beginPath(); g.arc(x + 8, 103, 8, 0, 7); g.fill(); } if (i === 2) { g.beginPath(); g.arc(x + 12, 96, 5, 0, 7); g.fill(); } if (i === 3) { g.fillRect(x - 14, 100, 28, 5); } } });
    at("sign:wc", (w, h) => { g.fillStyle = "#1d5fae"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round"; g.fillStyle = "#fff"; g.beginPath(); g.arc(54, 25, 9, 0, 7); g.fill(); g.beginPath(); g.moveTo(55, 42); g.lineTo(58, 70); g.lineTo(84, 70); g.lineTo(96, 100); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(58, 82, 27, -0.05, 4.1); g.stroke(); });
    at("sign:fire", (w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); txt(g, "消", w / 2, 20, 24, "#c5221c"); txt(g, "火", w / 2, 48, 24, "#c5221c"); txt(g, "器", w / 2, 76, 24, "#c5221c"); });
    at("sign:leaf", (w, h) => { ["#e98a2c", "#3f8fc4", "#5fae57"].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 70 + 3, 10 + (i % 2) * 8, 62, h); g.fillStyle = "#fff"; g.fillRect(i * 70 + 11, 28 + (i % 2) * 8, 46, 9); g.fillRect(i * 70 + 11, 46 + (i % 2) * 8, 34, 5); }); });
    at("paper", (w, h) => { g.fillStyle = "#fdfcf6"; g.fillRect(0, 0, w, h); g.strokeStyle = "#4a5055"; g.lineWidth = 1; g.fillStyle = "#26599a"; g.fillRect(6, 6, w - 12, 15); txt(g, "運行表", w / 2, 14, 11, "#fff"); for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(6, 32 + i * 12); g.lineTo(w - 6, 32 + i * 12); g.stroke(); g.fillStyle = "#3a4146"; g.fillRect(11, 36 + i * 12, 30 + (i * 7) % 22, 4); g.fillRect(76, 36 + i * 12, 24, 4); } g.beginPath(); g.moveTo(70, 26); g.lineTo(70, 166); g.stroke(); });
    at("scr:unit", (w, h) => { g.fillStyle = "#0c2a4a"; g.fillRect(0, 0, w, h); g.fillStyle = "#123c69"; g.fillRect(0, 0, w, 17); txt(g, "案内放送", 34, 9, 12, "#fff"); for (let i = 0; i < 4; i++) { g.fillStyle = i ? "#28527d" : "#e08a2a"; rrect(g, 6 + i * 33, 58, 29, 17, 3); g.fill(); } ["前", "次", "再生", "運賃"].forEach((t, i) => txt(g, t, 20.5 + i * 33, 67, 10, "#fff")); g.fillStyle = "#e9f1f8"; g.fillRect(8, 24, w - 16, 28); g.fillStyle = "#0c2a4a"; g.fillRect(14, 30, 70, 5); g.fillRect(14, 41, 46, 5); });
    at("sign:gear", (w, h) => { g.fillStyle = "#24282a"; g.fillRect(0, 0, w, h); ["R", "N", "D"].forEach((t, i) => { g.fillStyle = "#e8ebe8"; rrect(g, 6 + i * 60, 6, 52, 52, 5); g.fill(); g.fillStyle = "#1a1d20"; rrect(g, 9 + i * 60, 9, 46, 46, 4); g.fill(); txt(g, t, 32 + i * 60, 34, 34, "#d5dad6"); }); });
    at("scr:tacho", (w, h) => { g.fillStyle = "#15181a"; g.fillRect(0, 0, w, h); g.fillStyle = "#b9d6a8"; g.fillRect(12, 12, 104, 34); txt(g, "運行 00km", 64, 30, 19, "#1c2a1a", "center", "bold", 96); for (let i = 0; i < 4; i++) { g.fillStyle = i === 3 ? "#c0392b" : "#50585c"; rrect(g, 126 + i * 23, 18, 18, 22, 3); g.fill(); } });
    at("scr:fare", (w, h) => { g.fillStyle = "#0a1622"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f5fa8"; g.fillRect(0, 0, w, 32); txt(g, "運賃を入れてください", w / 2, 17, 21, "#fff", "center", "bold", 236); txt(g, "整理券と いっしょに", w / 2, 58, 21, "#e8eef4"); txt(g, "カードは青い所へ", w / 2, 94, 22, "#ffd766"); });
  }
  const MOQ = {
    ryobi: [256, 0.25, (g, w, h) => { const c = ["#7b3f33", "#b8683a", "#c39a4c", "#5b7a55", "#41618a", "#7f9fb3", "#94503e", "#474a66"]; g.fillStyle = "#4a3a38"; g.fillRect(0, 0, w, h); let y = 0, i = 0; while (y < h) { const t = [7, 5, 4, 6, 7, 4, 6, 5][i % 8]; g.fillStyle = c[(i * 5) % 8]; g.fillRect(0, y, w, t); g.fillStyle = "#17151a"; g.fillRect(0, y + t, w, 2); y += t + 2; i++; } weave(g, w, h, 0.10); }],
    drv: [256, 0.32, (g, w, h) => { g.fillStyle = "#3b4048"; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? "#454b54" : "#33383f"; g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 3, 3); } weave(g, w, h, 0.10); }],
    pri: [256, 0.32, (g, w, h) => { g.fillStyle = "#b9642c"; g.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { g.fillStyle = ["#cf7d3d", "#a25423", "#dfa062"][i % 3]; const x = Math.floor(rnd() * 16) * 16, y = Math.floor(rnd() * 16) * 16; g.fillRect(x + 4, y + 4, 8, 8); } weave(g, w, h, 0.10); }],
    uno: [256, 0.36, (g, w, h) => { g.fillStyle = "#3a8058"; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = ["#3f8f66", "#256647", "#5aa57c"][i % 3]; g.fillRect(rnd() * w, rnd() * h, 5, 2); } weave(g, w, h, 0.10); }],
    okaden: [256, 0.32, (g, w, h) => { g.fillStyle = "#23509c"; g.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = Math.floor(rnd() * 8); if (v < 3) { g.fillStyle = ["#3f73bf", "#173a78", "#6d9ad4"][v]; g.fillRect(i * 16 + (j % 2) * 8, j * 16 + 3, 8, 8); } } weave(g, w, h, 0.10); }],
    chutetsu: [256, 0.28, (g, w, h) => { g.fillStyle = "#2b4f8f"; g.fillRect(0, 0, w, h); for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { g.fillStyle = (i + j) % 3 ? "#3a62a6" : "#b8577a"; g.beginPath(); g.arc(i * 21.3 + (j % 2) * 10.6 + 6, j * 21.3 + 8, 2.6, 0, 7); g.fill(); } weave(g, w, h, 0.10); }],
  };
  function weave(g, w, h, a) { for (let y = 0; y < h; y += 2) { g.fillStyle = "rgba(0,0,0," + a * (y % 4 ? 0.6 : 1.2) + ")"; g.fillRect(0, y, w, 1); } for (let i = 0; i < w * h / 24; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.07)"; g.fillRect(rnd() * w, rnd() * h, 2, 1); } }
  const FLOOR = {
    dot: [256, 0.24, (g, w, h) => { g.fillStyle = "#4d5154"; g.fillRect(0, 0, w, h); speck(g, w, h, ["#5a5f62", "#424649"], 900); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 32 + (j % 2) * 16 + 8, y = j * 32 + 16; g.fillStyle = "#3a3e40"; g.beginPath(); g.arc(x + 1, y + 1.5, 9, 0, 7); g.fill(); g.fillStyle = "#666b6e"; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } }],
    speck: [256, 0.60, (g, w, h) => { g.fillStyle = "#6b6f71"; g.fillRect(0, 0, w, h); speck(g, w, h, ["#7d8183", "#585c5e", "#8c8f90"], 2600); }],
    uno: [256, 0.90, (g, w, h) => { g.fillStyle = "#a9b592"; g.fillRect(0, 0, w, h); speck(g, w, h, ["#b7c2a2", "#98a482"], 1800); g.fillStyle = "#4b4f50"; for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 22, 0, 20, h); }],
  };
  let _rs = 7; const rnd = () => (_rs = (_rs * 16807) % 2147483647) / 2147483647;
  function speck(g, w, h, c, n) { for (let i = 0; i < n; i++) { g.fillStyle = c[i % c.length]; g.fillRect(rnd() * w, rnd() * h, 2 + i % 2, 2); } }
  /* 前の表示。s: { next: 次の停留所, dest: 行き先, req: とまります, stop: 停車中 } 運賃は実際の額を持っていないので出さない（窓は番号だけ） */
  function drawDisp(g, w, h, kind, s) {
    const nx = s.next || "", led = (t, x, y, px, c, mw) => txt(g, t, x, y, px, c, "center", "bold", mw);
    if (kind === "monitor") { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#123f8c"); gr.addColorStop(1, "#0a2660"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "#f3f6fa"; g.fillRect(0, 0, w, h * 0.20); txt(g, s.dest ? s.dest + " ゆき" : "", w * 0.04, h * 0.105, h * 0.115, "#12336e", "left", "bold", w * 0.92);
      if (s.stop) { led("発車までしばらくお待ちください", w / 2, h * 0.44, h * 0.13, "#fff", w * 0.92); if (nx) led("つぎは　" + nx, w / 2, h * 0.68, h * 0.12, "#ffd766", w * 0.9); } else { txt(g, "つぎは", w * 0.05, h * 0.33, h * 0.12, "#ffd766", "left"); led(nx, w / 2, h * 0.56, h * 0.24, "#fff", w * 0.92); }
      g.fillStyle = s.req ? "#d6322a" : "#0d2f6d"; g.fillRect(0, h * 0.80, w, h * 0.20); led(s.req ? "とまります" : "走行中は席を立たないでください", w / 2, h * 0.905, h * 0.115, "#fff", w * 0.94); }
    else if (kind === "led24") { g.fillStyle = "#15181a"; g.fillRect(0, 0, w, h); g.fillStyle = "#070808"; g.fillRect(w * 0.02, h * 0.04, w * 0.96, h * 0.26); led(s.req ? "とまります" : s.stop ? (s.dest || "") + " ゆき" : nx ? "つぎは " + nx : s.dest || "", w / 2, h * 0.175, h * 0.19, s.req ? "#ff5a3c" : "#ffb02e", w * 0.92);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const x = w * (0.02 + i * 0.12), y = h * (0.34 + j * 0.215); g.fillStyle = "#e9e9e2"; g.fillRect(x, y, w * 0.115, h * 0.06); txt(g, String(j * 8 + i + 1), x + w * 0.0575, y + h * 0.032, h * 0.055, "#1a1c1e"); g.fillStyle = "#050606"; g.fillRect(x, y + h * 0.06, w * 0.115, h * 0.135); g.fillStyle = "#2a2410"; for (let q = 0; q < 3; q++) g.fillRect(x + w * (0.016 + q * 0.03), y + h * 0.08, w * 0.022, h * 0.095); } }
    else if (kind === "duo") { g.fillStyle = "#f4f7f9"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f8f9f"; g.fillRect(0, 0, w, h * 0.2); txt(g, s.dest ? s.dest + " ゆき" : "", w * 0.04, h * 0.105, h * 0.12, "#fff", "left", "bold", w * 0.9); txt(g, s.stop ? "つぎの停留所" : "つぎは", w * 0.05, h * 0.34, h * 0.11, "#5a666c", "left"); led(nx || "　", w / 2, h * 0.57, h * 0.20, "#16242c", w * 0.92); g.fillStyle = s.req ? "#d6322a" : "#dfe6ea"; g.fillRect(0, h * 0.78, w, h * 0.22); led(s.req ? "とまります" : "お降りの方はボタンを押してください", w / 2, h * 0.895, h * 0.11, s.req ? "#fff" : "#33434c", w * 0.94); }
    else { g.fillStyle = "#070808"; g.fillRect(0, 0, w, h); led(s.req ? "とまります" : nx ? "つぎは " + nx : s.dest || "", w / 2, h * 0.53, h * 0.66, s.req ? "#ff5a3c" : "#ffb02e", w * 0.95); }
  }
  /* ================= 材質 =================
     env: { mat(名前, 作る関数), lam, phong, basic, canvasTex } は徒歩の車内と同じ道具。名前で写実の材質の種類（床・生地・金属）が決まる */
  const dim = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex();
  // 生地と床の絵: 画面では暗い色が明るく、濃い色がさらに濃く出るので、実物の写真の色に見えるように先に直しておく（本人のパソコンの画面で合わせた値）
  let TONE = null;
  function tone(g, w, h) { if (!g.getImageData) return; const d = g.getImageData(0, 0, w, h), a = d.data; if (!TONE) { TONE = new Uint8ClampedArray(255001); for (let i = 0; i <= 255000; i++) TONE[i] = 255 * Math.pow(i / 255000, 1.6); }   // v350: 値は 1000 分の 1 刻みで決まるので、表を 1 度だけ作って引く（計算は同じ）
    for (let i = 0; i < a.length; i += 4) { const y = 90 * a[i] + 177 * a[i + 1] + 33 * a[i + 2]; a[i] = TONE[y + 700 * a[i]]; a[i + 1] = TONE[y + 700 * a[i + 1]]; a[i + 2] = TONE[y + 700 * a[i + 2]]; } g.putImageData(d, 0, 0); }
  function material(env, op, k) {
    const O = OPS[op], { mat, lam, phong, basic } = env, T = (key, w, h, draw, rep) => { const t = env.tex("bk:" + key, w, h, draw, rep); t.encoding = THREE.LinearEncoding; return t; },   // 描画先は線形のままなので、sRGB として読むと色が暗く濃くなる
      map = (name, spec, em, mk) => mat(name, () => { const t = T(name, spec[0], spec[0], (g, w, h) => { spec[2](g, w, h); tone(g, w, h); }, true); t.repeat.set(1 / spec[1], 1 / spec[1]); return (mk || lam)(0xffffff, em, t); });
    const atlas = () => T("atlas", 1024, 1024, drawAtlas);
    switch (k) {
      case "moq": return map("moq:bus:" + O.moq, MOQ[O.moq], 0.12);
      case "moqDrv": return map("moq:bus:drv", MOQ.drv, 0.12);
      case "moqPri": return map("moq:bus:pri", MOQ.pri, 0.12);
      case "floor": return map("busFloor:" + O.floor, FLOOR[O.floor], 0.10);
      case "vMatte": return mat("bkMatteV", () => new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }));
      case "vGloss": return mat("bkGlossV", () => new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 36, specular: 0x2a2e32, vertexColors: true }));
      case "vMetal": return mat("bkSteelV", () => new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 90, specular: 0x8a8a8a, vertexColors: true }));
      case "cover": return mat("cov:bus:" + (O.cover ? "leaf" : "white"), () => O.cover ? (() => { const t = T("leafcov", 128, 128, (g, w, h) => { g.fillStyle = "#ece3c9"; g.fillRect(0, 0, w, h); g.strokeStyle = "#b9c08e"; g.fillStyle = "#cbd1a4"; for (let i = 0; i < 14; i++) { const x = 14 + rnd() * (w - 28), y = 10 + rnd() * (h - 20); g.save(); g.translate(x, y); g.rotate(i * 1.3); g.beginPath(); g.ellipse(0, 0, 10, 4.5, 0, 0, 7); g.fill(); g.restore(); } tone(g, w, h); }, true); t.repeat.set(5, 5); return lam(0xffffff, 0.12, t); })() : lam(dim(0xe9e8e2, 0.8), 0.06));
      case "strap": return mat("bkRing:" + op, () => phong(dim(O.strap, 0.68), 30, 0.03)); case "belt": return mat("bkBelt:" + op, () => { const m = lam(dim(O.belt, 0.68), 0.03); m.side = THREE.DoubleSide; return m; });
      case "glass": return env.glassMat();
      case "acryl": return mat("bkAcryl", () => new THREE.MeshPhongMaterial({ color: 0xc9dde2, transparent: true, opacity: 0.16, shininess: 110, specular: 0xcccccc, depthWrite: false, side: THREE.DoubleSide }));
      case "lens": return mat("bkLens", () => new THREE.MeshPhongMaterial({ color: 0x9fb3bd, transparent: true, opacity: 0.05, shininess: 120, specular: 0x999999, depthWrite: false }));
      case "atlas": return mat("bkAtlas", () => lam(0xffffff, 0.20, atlas())); case "glow": return mat("bkGlow", () => { const m = basic(0xd9d9d9); m.map = atlas(); return m; });
      case "btnLens": return mat("bkLensRed", () => phong(0x7a1c16, 60, 0.10)); case "btnLit": return mat("bkLensLit", () => basic(0xff5a3a));
      case "disp": case "disp2": { const kind = k === "disp2" ? "led" : O.sign === "duo" ? "duo" : O.sign; return mat("bkDisp:" + op + k, () => { const m = basic(0xe6e6e6); m.map = T("disp:" + op + k, 512, k === "disp2" ? 96 : 250, (g, w, h) => drawDisp(g, w, h, kind, { dest: "", next: "" })); return m; }); }
      case "lamp": return mat("lamp", () => basic(0xfff6e2));
      case "hazard": return mat("bkHaz", () => { const t = T("haz", 64, 64, (g, w, h) => { g.fillStyle = "#e6b80f"; g.fillRect(0, 0, w, h); g.fillStyle = "#17181a"; g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, h); g.lineTo(w, h / 2); g.lineTo(w, 0); g.fill(); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(0, 0); g.lineTo(w / 2, 0); g.fill(); }, true); t.repeat.set(1 / 0.12, 1 / 0.12); return lam(0xffffff, 0.12, t); });
    }
    return mat("bkNone", () => lam(0x808080, 0.1));
  }
  // [色, 1 より大きければつやの強さ・小さければ自発光の割合, 自発光, 名前]
  const SIMPLE = { riser: [0x3c4043, 0.08], nose: [0xd9ab12, 0.12], chrome: [0xccd1d4, 95, 0.10, "chromeSteel"], alumi: [0xb9bdc0, 70, 0.10, "alumiSteel"], sash: [0x24282b, 40, 0.06], black: [0x1b1d1f, 40, 0.05], rubber: [0x26282a, 0.05], frame: [0x5b6063, 40, 0.08], blind: [0x9a9ea0, 0.12, 0, "blindSeat"], frameW: [0xeceeec, 30, 0.18], duct: [0xe2e2dc, 0.16], mesh: [0x55595b, 0.08], vent: [0xe6dcc3, 30, 0.14], adP: [0xf3f1ea, 0.20],
    wheelbox: [0x45494c, 25, 0.07], hump: [0x6c7174, 25, 0.08], tray: [0xb7bbbd, 25, 0.10], trayIn: [0x7c8184, 0.10], panel: [0xeceeea, 45, 0.14], plat: [0x3a3d40, 0.08, 0, "platfloor"], btnG: [0x4d5256, 45, 0.08], btnY: [0xe3b71a, 45, 0.12], btnPush: [0x7a4a9c, 50, 0.16], btnW: [0xf0f0ea, 50, 0.16], btnR: [0xc02a22, 45, 0.12], btnGr: [0x2f8a4c, 45, 0.12], btnB: [0x2a62ad, 45, 0.12], sw: [0x3a3f43, 40, 0.06],
    machine: [0xa3a8ab, 40, 0.10], ticket: [0xf6f4ec, 0.2], icBody: [0xe9ebeb, 45, 0.14], icFace: [0x1b1e21, 70, 0.05], icLamp: [0x3f8fd8, 0.55], mirror: [0xaebcc6, 130, 0.10, "mirrorSteel"], fire: [0xc3231c, 60, 0.10], chock: [0xe0a80f, 25, 0.12], steelB: [0xc4c8ca, 85, 0.10, "steelB"], belt2: [0x2a2c2e, 0.06], shade: [0x3a4a3c, 0.08],
    dash: [0x4a4744, 14, 0.06], dashHi: [0x3a3836, 0.05], dashLo: [0x3b3937, 0.05], paperB: [0x3b6ea5, 30, 0.10], signBox: [0x26292b, 25, 0.06], fan: [0x55606a, 40, 0.08], wheelR: [0x17181a, 28, 0.05], wheelP: [0x2c2e30, 30, 0.05] };
  const WUV = new Set(["floor", "plat", "hazard", "nose", "blind"]);
  /* 部品の表 → 三角形の形（材質ごとに 1 つ）。会社ごとに 1 回だけ作って使い回す */
  /* 描く回数を減らす: 無地の部品は、つや消し・つや・金属の 3 つの材質にまとめ、色は頂点に持たせる */
  const plain = (op, k) => { const O = OPS[op], dim = (c, q) => new THREE.Color(c).multiplyScalar(q).getHex();
    const t = { dash:[{ryobi:0x47484a,okaden:0x565555,uno:0x393938,chutetsu:0x333335}[op],16],
      dashHi:[op==="ryobi"?0x323437:op==="uno"?0x1e1f20:0x292a2b,8],
      wheelP:[op==="okaden"?0x595958:op==="ryobi"?0x3c3e41:0x242529,13],wall: [O.wall, 0], wallLow: [dim(O.wall, 0.82), 0], ceil: [O.ceil, 0], poleO: [O.pole, 55], joint: [O.joint, 85], shell: [O.shell, 22], shellHi: [0xb9bdbf, 20], fareB: [O.fare.body, 35], fareT: [O.fare.top, 35], pad: [O.fare.pad, 20], mirBody: [O.mir, 30] }[k] || (SIMPLE[k] && [SIMPLE[k][0], SIMPLE[k][1] > 1 ? SIMPLE[k][1] : 0]);
    if (!t) return null; const c = new THREE.Color(t[0]), mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b); return [c, !t[1] ? "vMatte" : t[1] >= 65 && (mx - mn) / mx < 0.35 && mx > 0.4 ? "vMetal" : "vGloss"]; };
  function regroup(op, src) {
    const M = new Map(), car = [layout(op).F, C, wx, 0.44];
    for (const [k, a] of src) { let kk = k, uv = a.U, col = null; const R = AT[k], pl = plain(op, k); if (R) { kk = /^(cluster|scr:)/.test(k) ? "glow" : "atlas"; uv = a.U.map((v, i) => i % 2 ? 1 - (R[1] + 1 + (1 - v) * (R[3] - 2)) / 1024 : (R[0] + 1 + v * (R[2] - 2)) / 1024); }
      else if (WUV.has(k)) { uv = new Array(a.U.length); for (let i = 0; i < uv.length / 2; i++) { const nx = Math.abs(a.N[i * 3]), ny = Math.abs(a.N[i * 3 + 1]); uv[i * 2] = ny > 0.5 ? a.P[i * 3] : nx > 0.5 ? a.P[i * 3 + 2] : a.P[i * 3]; uv[i * 2 + 1] = ny > 0.5 ? a.P[i * 3 + 2] : a.P[i * 3 + 1]; } }
      if (pl) { kk = pl[1]; col = pl[0]; uv = null; } if (/^(glass|acryl|lens|lamp|btnLens)$/.test(k)) uv = null;
      const o = M.get(kk) || (M.set(kk, { L: [], n: 0, c: !!pl }), M.get(kk)); o.L.push([a.P, a.N, uv, col]); o.n += a.P.length / 3; }
    return [...M].map(([k, o]) => [k, pack(o, car)]);
  }
  // 同じ点をまとめて（索引つき）、GPU に送る量と計算を減らす
  function pack(o, car) {
    const n = o.n, W = o.c ? 11 : 8, V = new Float32Array(n * W), idx = new Uint32Array(n); let size = 1; while (size < n * 2) size *= 2; const T = new Int32Array(size).fill(-1); let m = 0, q = 0; const e = new Float32Array(W), I = new Uint32Array(W), F = new Float32Array(I.buffer);
    for (const [P, N, U, c] of o.L) for (let i = 0; i < P.length / 3; i++) { e[0] = P[i * 3]; e[1] = P[i * 3 + 1]; e[2] = P[i * 3 + 2]; e[3] = N[i * 3]; e[4] = N[i * 3 + 1]; e[5] = N[i * 3 + 2]; e[6] = U ? U[i * 2] : 0; e[7] = U ? U[i * 2 + 1] : 0; if (c) { e[8] = c.r; e[9] = c.g; e[10] = c.b; }
      let h = 17; for (let k = 0; k < W; k++) { F[k] = Math.round(e[k] * 8192) + 0.5; h = Math.imul(h ^ I[k], 0x5bd1e995); h ^= h >>> 15; } let s = h & (size - 1), hit = -1;
      while (T[s] >= 0) { const b = T[s] * W; let ok = true; for (let k = 0; k < W; k++) if (Math.abs(V[b + k] - e[k]) > 1.3e-4) { ok = false; break; } if (ok) { hit = T[s]; break; } s = (s + 1) & (size - 1); }
      if (hit < 0) { hit = m; T[s] = m; V.set(e, m * W); m++; } idx[q++] = hit; }
    const g = new THREE.BufferGeometry(), A = (sz, off) => { const a = new Float32Array(m * sz); for (let i = 0; i < m; i++) for (let k = 0; k < sz; k++) a[i * sz + k] = V[i * W + off + k]; return new THREE.BufferAttribute(a, sz); };
    g.setAttribute("position", A(3, 0)); g.setAttribute("normal", A(3, 3)); g.setAttribute("uv", A(2, 6)); if (o.c) g.setAttribute("color", A(3, 8)); { const a = new Float32Array(m * 4); for (let i = 0; i < m; i++) a.set(car, i * 4); g.setAttribute("vpCar", new THREE.BufferAttribute(a, 4)); }
    g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); return g;
  }
  const GEO = {};
  function geos(op, lvl) { const key = op + lvl; if (!GEO[key]) { const b = build(op), M = b[lvl]; GEO[key] = regroup(op, M); b[lvl] = null; for (const a of M.values()) if (a.p) { a.p.free(); a.n.free(); a.u.free(); } } return GEO[key]; }   // 組み立て途中の並びは捨てる（メモリ）
  // 読み込みの間に作っておく（近づいた時に止まらないように）
  function warm(op) { op = opOf(op); geos(op, "far"); geos(op, "near"); strapSet(op); }
  function toGeo(o, car) { return pack({ L: [[o.P, o.N, o.U, null]], n: o.P.length / 3, c: false }, car); }
  // つり革（1 台ぶんを 1 つの形に。組 0 = 帯、組 1 = 輪）
  function strapSet(op) { const key = op + "S"; if (GEO[key]) return GEO[key]; const list = build(op).straps, car = [layout(op).F, C, wx, 0.44], one = strapGeo().map((B) => toGeo([...B.M.values()].reduce((o, a) => { for (const k of ["P", "N", "U"]) for (const v of a[k]) o[k].push(v); return o; }, { P: [], N: [], U: [] }), car));
    const nv = one.reduce((q, g) => q + g.attributes.position.count, 0) * list.length, g = new THREE.BufferGeometry(), own = new Uint8Array(nv), idx = []; const at = {}; for (const [k, z] of [["position", 3], ["normal", 3], ["uv", 2], ["vpCar", 4]]) at[k] = new Float32Array(nv * z); let v0 = 0;
    one.forEach((q, gi) => { const s0 = idx.length, n = q.attributes.position.count; list.forEach((p, i) => { for (const [k, z] of [["position", 3], ["normal", 3], ["uv", 2], ["vpCar", 4]]) at[k].set(q.attributes[k].array, v0 * z); for (let v = 0; v < n; v++) { own[v0 + v] = i; for (let d = 0; d < 3; d++) at.position[(v0 + v) * 3 + d] += p[d]; } for (const t of q.index.array) idx.push(t + v0); v0 += n; }); g.addGroup(s0, idx.length - s0, gi); });
    for (const [k, z] of [["position", 3], ["normal", 3], ["uv", 2], ["vpCar", 4]]) g.setAttribute(k, new THREE.BufferAttribute(at[k], z)); g.setIndex(idx); g.userData.own = own; g.userData.piv = list; g.computeBoundingSphere(); return GEO[key] = g; }
  /* ================= 取り付け =================
     mount(env, op, { drive }) → { group, near, far, level(near か), live(動く表示とつり革を自分用に), swing(dt, 前後の加速度, 左右), show({next,dest,req,stop}), cab } */
  function mount(env, op, o) {
    op = opOf(op); o = o || {}; const group = new THREE.Group(), lay = layout(op); group.name = "busInterior"; const K = { group, op, near: null, far: null, cab: null, lay };
    const mesh = (g, m, p) => { const q = new THREE.Mesh(g, m); q.name = "interior"; q.castShadow = false; q.receiveShadow = false; p.add(q); return q; };
    const fill = (lvl) => { const G = new THREE.Group(); G.name = "bus:" + lvl; for (const [k, g] of geos(op, lvl)) { const q = mesh(g, material(env, op, k), G); q.userData.k = k; if (k === "disp") K.disp = q; if (k === "disp2") K.disp2 = q; if (k === "btnLens") K.lens = q; } if (lvl === "near") { K.strap = mesh(strapSet(op), [material(env, op, "belt"), material(env, op, "strap")], G); K.cab = cabParts(env, op, G, mesh); } group.add(G); if (env.dress) env.dress(G); return G; };
    K.level = (n) => { if (n && !K.near) K.near = fill("near"); if (!n && !K.far) K.far = fill("far"); if (K.near) K.near.visible = !!n; if (K.far) K.far.visible = !n; K.isNear = !!n; };
    let st = null;
    K.free = () => { if (st) { st.g.dispose(); st = null; } K.group.traverse((o) => { const t = o.material && o.material.map; if (t && t.isCanvasTexture) t.dispose(); }); };   // 運転をやめた時に絵の場所を返す（ほかで使う絵は次に描く時に入れ直される）
    K.swing = (dt, al, ax) => { if (!K.strap) return; dt = Math.min(0.05, dt); if (!st) { const g = K.strap.geometry.clone(); g.userData = K.strap.geometry.userData; g.attributes.position.setUsage(THREE.DynamicDrawUsage); st = { g, base: K.strap.geometry.attributes.position.array, a: 0, b: 0, va: 0, vb: 0, t: 0, on: false }; K.strap.geometry = g; }
      // 振り子: 長さ約 0.19m。車が加速すると後ろへ、止まる時は前へ振れて戻る
      const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { st.va += (-51 * st.a - 2.6 * st.va - al * 5.2) * h; st.vb += (-51 * st.b - 2.6 * st.vb - ax * 5.2) * h; st.a += st.va * h; st.b += st.vb * h; } st.a = Math.max(-0.6, Math.min(0.6, st.a)); st.b = Math.max(-0.5, Math.min(0.5, st.b)); st.t += dt;
      const quiet = Math.abs(st.a) + Math.abs(st.b) + Math.abs(st.va) * 0.1 + Math.abs(st.vb) * 0.1 < 0.003; if (quiet && !st.on) return; st.on = !quiet;
      const P = st.g.attributes.position.array, B = st.base, own = st.g.userData.own, pv = st.g.userData.piv, cs = pv.map((p, i) => { const k = 0.86 + 0.28 * ((i * 0.618) % 1), a = quiet ? 0 : st.a * k, b = quiet ? 0 : st.b * (1.1 - 0.2 * ((i * 0.37) % 1)); return [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)]; });
      for (let v = 0; v < own.length; v++) { const i = own[v], p = pv[i], c = cs[i], j = v * 3, x = B[j] - p[0], y = B[j + 1] - p[1], z = B[j + 2] - p[2], z1 = z * c[1] - y * c[0], y1 = y * c[1] + z * c[0]; P[j] = p[0] + x * c[3] - y1 * c[2]; P[j + 1] = p[1] + y1 * c[3] + x * c[2]; P[j + 2] = p[2] + z1; }
      st.g.attributes.position.needsUpdate = true; };
    let lv = null; K.show = (s) => { if (!K.disp) return; const key = [s.next, s.dest, s.req ? 1 : 0, s.stop ? 1 : 0].join("|"); if (lv && lv.key === key) return; const O = OPS[op];
      if (!lv) { lv = { d: [] }; for (const [q, kind, h] of [[K.disp, O.sign === "duo" ? "duo" : O.sign, 250], [K.disp2, "led", 96]]) if (q) { const c = document.createElement("canvas"); c.width = 512; c.height = h; const t = new THREE.CanvasTexture(c); t.encoding = THREE.LinearEncoding; const m = new THREE.MeshBasicMaterial({ color: 0xe6e6e6, map: t }); q.material = m; lv.d.push([c, t, kind]); } }
      lv.key = key; for (const [c, t, kind] of lv.d) { drawDisp(c.getContext("2d"), c.width, c.height, kind, s); t.needsUpdate = true; } if (K.lens) K.lens.material = env.conv(material(env, op, s.req ? "btnLit" : "btnLens")); };
    return K;
  }
  /* 運転席の動く部分。update(C, { door, gear, xo, X }) は運転する時だけ呼ぶ */
  function cabParts(env, op, parent, mesh) {
    const mv = moving(op), G = (M, p) => { M.geo = M.geo || {}; for (const [k, g] of M.geo[op] || (M.geo[op] = regroup(op, M))) mesh(g, material(env, op, k), p); };
    const base = new THREE.Group(); base.position.set(...DRV.hub); base.rotation.x = DRV.tilt * D2R; const wheel = new THREE.Group(); base.add(wheel); parent.add(base); G(mv.wheel, wheel);
    const clu = new THREE.Group(); clu.applyMatrix4(cluM()); parent.add(clu); const nm = env.mat("bkNeedle", () => env.basic(0xff6a2b)), cm = env.mat("bkNeedleCap", () => env.basic(0x15181b)), nd = (q, small) => { const n = mesh(small ? mv.small : mv.needle, nm, clu); n.position.set(q[0], q[1], 0.004); n.rotation.z = GAUGE.a0 * D2R; const c = mesh(mv.cap, cm, clu); c.position.set(q[0], q[1], 0.0052); if (small) c.scale.setScalar(0.55); return n; };
    const spd = nd(GAUGE.spd), tac = nd(GAUGE.tac), fuel = nd(GAUGE.fuel, 1), temp = nd(GAUGE.temp, 1); fuel.rotation.z = -30 * D2R; temp.rotation.z = 12 * D2R;
    return { base, wheel, clu, spd, tac, fuel, temp, mv, G };
  }
  // 運転モード用の部品（変速の灯・液晶・警告灯・駐車ブレーキ・上級者の変速レバー）を足し、毎フレームの更新を返す
  function driveParts(env, K) {
    const c = K.cab, near = K.near, mk = (M, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); near.add(g); c.G(M, g); return g; };
    const cv = (w, h) => { const q = document.createElement("canvas"); q.width = w; q.height = h; const t = new THREE.CanvasTexture(q); t.encoding = THREE.LinearEncoding; return [q, t]; }, card = (w, h, t, p, m) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); q.name = "interior"; q.applyMatrix4(m); p.add(q); return q; };
    const [mc, mt] = cv(160, 176); card(0.066, 0.072, mt, c.clu, mtx(GAUGE.mid[0], GAUGE.mid[1], 0.003)); const [wc, wt] = cv(256, 48), warn = card(0.150, 0.028, wt, c.clu, mtx(0, -0.090, 0.004));
    // 変速の押しボタン: R・N・D
    const gearM = {}; for (const [i, t] of ["R", "N", "D"].entries()) { const [q, x] = cv(64, 64), g = q.getContext("2d"); g.fillStyle = "#e8ebe8"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#1a1d20"; g.fillRect(3, 3, 58, 58); txt(g, t, 32, 35, 44, "#fff"); gearM[t] = card(0.040, 0.040, x, near, mtx(-0.345 + (1 - i) * 0.047, 1.2895, 4.7170, -Math.PI / 2 + 0.30, Math.PI, 0)).material; }
    const [dc, dt] = cv(32, 32); { const g = dc.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 32, 32); } const door = card(0.026, 0.026, dt, near, mtx(-1.085, 1.1755, 4.13, -Math.PI / 2, Math.PI, 0)).material;
    mk(c.mv.pbBase, -1.08, 1.182, 3.93); const pb = mk(c.mv.pbArm, -1.08, 1.190, 3.93); const lever = new THREE.Group(); lever.position.set(-0.40, DRV.plat, 4.36); near.add(lever); c.G(c.mv.boot, lever); const lv = new THREE.Group(); lever.add(lv); c.G(c.mv.lever, lv);
    const clutch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.018), env.mat("bkClutch", () => env.lam(0x26282a, 0.05))); clutch.position.set(DRV.x + 0.13, DRV.plat + 0.17, 4.70); clutch.rotation.x = 0.85; clutch.name = "interior"; near.add(clutch); if (env.dress) env.dress(near);
    let mk1 = "", wk = "", sLat = 0, sLon = 0, pbA = 0.3;
    return (S) => { const { v, rpm, wheel, gear, doorOpen, xo, X, odo } = S;
      c.wheel.rotation.z = -(wheel || 0); const a = (q, max) => (GAUGE.a0 - 2 * GAUGE.a0 * Math.max(0, Math.min(1.02, q / max))) * D2R; c.spd.rotation.z = a(Math.abs(v) * 3.6, 140); c.tac.rotation.z = a(rpm / 100, 30);
      lever.visible = clutch.visible = !!xo; warn.visible = true; for (const k in gearM) gearM[k].color.setHex(k === gear ? 0xffffff : 0x6b7072); door.color.setHex(doorOpen ? 0xf4a52f : 0x2a2f2e);
      if (xo) { const Q = X.gear, gate = Q <= 1 ? 0 : Q <= 3 ? 1 : Q <= 5 ? 2 : 3, la = Q === 0 ? -0.07 : [-0.22, -0.07, 0.07, 0.22][gate], lo = Q === 0 ? 0 : (Q === -1 || Q === 2 || Q === 4 || Q === 6) ? 0.3 : -0.3; sLat += (la - sLat) * 0.35; sLon += (lo - sLon) * 0.35; lv.rotation.set(sLon, 0, sLat);
        }
      { const L = xo ? [["P", X.pb, "#ff5040"], ["AIR", X.air < 5.5 && X.key, "#ff5040"], ["EXB", X.exb, "#3fdc56"], ["KNL", X.kneel > 0.05, "#ffb020"]] : [["扉",doorOpen,"#ffb020"],["R",gear==="R","#ff7d45"],["N",gear==="N","#80eea0"],["D",gear==="D","#71eeab"]], k = String(xo)+L.map((q) => q[1] ? 1 : 0).join(""); if (k !== wk) { wk = k; const g = wc.getContext("2d"); g.fillStyle = "#141718"; g.fillRect(0, 0, 256, 48); L.forEach(([t, on, col], i) => { g.fillStyle = on ? col : "#2a2f30"; g.fillRect(4 + i * 63, 4, 59, 40); txt(g, t, 33.5 + i * 63, 25, 22, on ? "#111" : "#565d5e"); }); wt.needsUpdate = true; } }
      pbA += (((xo && X.pb) ? -0.55 : 0.3) - pbA) * 0.3; pb.rotation.x = pbA;
      const lab = xo ? (X.gear < 0 ? "R" : X.gear === 0 ? "N" : String(X.gear)) : gear, k2 = lab + "|" + Math.floor((odo || 0) / 100); if (k2 !== mk1) { mk1 = k2; const g = mc.getContext("2d"); g.fillStyle = "#0f1a14"; g.fillRect(0, 0, 160, 176); txt(g, lab, 80, 66, 86, gear === "R" ? "#ff9a5a" : "#a9f0b4"); txt(g, ((odo || 0) / 1000).toFixed(1) + " km", 80, 146, 26, "#cfe6d4"); mt.needsUpdate = true; } };
  }
  return { OPS, opOf, layout, build, geos, warm, strapSet, mount, driveParts, windows, DRV, RIM, DOORS, CLU, GAUGE, drawDisp, material, L, wx, hw, C, tools: { Bld, mtx, txt, rrect } };
})();
if (typeof window !== "undefined") window.__BusKit = BusKit;
