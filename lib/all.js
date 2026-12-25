/* ---------------- v41.9: 車・トラックの形（曲面の車体）----------------
   以前は箱を組み合わせた形だった。ここでは「側面の輪郭線（ボンネット・屋根・トランク）」「平面の丸み」「断面（肩・ガラス面の傾き）」から
   なめらかな車体を作る（断面を車の前後に並べて面でつなぐ）。AI の車（インスタンス描画。軽い形）と、自分の車（細部まで作る形）で同じ寸法・同じ関数を使う。
   座標: +z 前・+x 左・y 上。原点は車体の中心の真下（地面）。寸法は日本の同クラスの車の公表値に近い（特定の車種そのものではない）。
   AI 用: Veh.ai(name) → BufferGeometry（position, normal, color, aPaint）   自分の車: Veh.hi(name, opt) → THREE.Group */
const Veh = (() => {
  const V = {};
  const M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), N3 = new THREE.Matrix3();
  /* ---------- 曲線 ---------- */
  function pchip(pts){      // 単調な 3 次補間（行き過ぎない）。pts: [[x,y]...] x の昇順
    const n = pts.length, h = [], d = [], m = new Array(n);
    for(let i = 0; i < n - 1; i++){ h[i] = pts[i + 1][0] - pts[i][0]; d[i] = (pts[i + 1][1] - pts[i][1]) / h[i]; }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for(let i = 1; i < n - 1; i++){ if(d[i - 1] * d[i] <= 0) m[i] = 0; else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
    return (x) => { if(x <= pts[0][0]) return pts[0][1]; if(x >= pts[n - 1][0]) return pts[n - 1][1];
      let i = 0; while(x > pts[i + 1][0]) i++; const t = (x - pts[i][0]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h[i] * m[i + 1]; };
  }
  /* 折れ線の角を半径 r で丸める → 細かい折れ線（x の昇順を保つ。折れ線は x 方向に単調なこと） */
  function fillet(pts, rad, step){
    const out = [pts[0].slice()];
    for(let i = 1; i < pts.length - 1; i++){
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const r = Math.min(rad[i] === undefined ? (rad.d || 0) : rad[i], l1 * 0.48, l2 * 0.48);
      if(r < 1e-4){ out.push(b.slice()); continue; }
      const p0 = [b[0] + (a[0] - b[0]) * r / l1, b[1] + (a[1] - b[1]) * r / l1], p1 = [b[0] + (c[0] - b[0]) * r / l2, b[1] + (c[1] - b[1]) * r / l2];
      const n = Math.max(2, Math.ceil(r * 3.2 / step));
      for(let k = 0; k <= n; k++){ const t = k / n, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]); }
    }
    out.push(pts[pts.length - 1].slice());
    // 同じ x の点を除く
    const res = [out[0]]; for(let i = 1; i < out.length; i++) if(out[i][0] > res[res.length - 1][0] + 1e-5) res.push(out[i]);
    return res;
  }
  function linear(pts){ const n = pts.length; return (x) => { if(x <= pts[0][0]) return pts[0][1]; if(x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while(x > pts[i + 1][0]) i++; const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; }; }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- 部品をためる入れ物 ---------- */
  function Builder(){ this.g = {}; this.wheels = []; this.hi = false; }
  Builder.prototype.grp = function(k){ return this.g[k] || (this.g[k] = { p: [], n: [], u: [] }); };
  Builder.prototype.tri = function(k, a, b, c, na, nb, nc){ const g = this.grp(k); g.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); g.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]); };
  // BufferGeometry を行列で変換して入れる
  Builder.prototype.geo = function(k, geom, m){
    const gi = geom.index ? geom.toNonIndexed() : geom; const g = this.grp(k);
    const p = gi.attributes.position.array, n = gi.attributes.normal ? gi.attributes.normal.array : null, uv = gi.attributes.uv ? gi.attributes.uv.array : null;
    if(m){ N3.getNormalMatrix(m); }
    for(let i = 0; i < p.length; i += 3){ V3.set(p[i], p[i + 1], p[i + 2]); if(m) V3.applyMatrix4(m); g.p.push(V3.x, V3.y, V3.z);
      if(n){ V3.set(n[i], n[i + 1], n[i + 2]); if(m) V3.applyMatrix3(N3).normalize(); g.n.push(V3.x, V3.y, V3.z); } else g.n.push(0, 1, 0); }
    if(uv) for(let i = 0; i < uv.length; i++) g.u.push(uv[i]); else for(let i = 0; i < p.length / 3; i++) g.u.push(0, 0);
    if(gi !== geom) gi.dispose(); geom.dispose();
  };
  Builder.prototype.box = function(k, w, h, d, x, y, z, ry, rx, rz){ const g = new THREE.BoxGeometry(w, h, d); M4.makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, "YXZ")); M4.setPosition(x, y, z); this.geo(k, g, M4.clone()); };
  /* 面取りした箱（角が丸い。w×h×d・丸み r・分割 s） */
  function rboxGeo(w, h, d, r, s){
    const g = new THREE.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const cx = clamp(x, -hx, hx), cy = clamp(y, -hy, hy), cz = clamp(z, -hz, hz); let dx = x - cx, dy = y - cy, dz = z - cz; const L = Math.hypot(dx, dy, dz) || 1;
      if(L > 1e-6){ p.setXYZ(i, cx + dx / L * r, cy + dy / L * r, cz + dz / L * r); } }
    g.computeVertexNormals(); return g;
  }
  Builder.prototype.rbox = function(k, w, h, d, r, x, y, z, ry, rx, rz){ const g = rboxGeo(w, h, d, r, 3); M4.makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, "YXZ")); M4.setPosition(x, y, z); this.geo(k, g, M4.clone()); };
  Builder.prototype.cyl = function(k, r0, r1, len, seg, x, y, z, axis){   // 軸 axis: "x" | "y" | "z"
    const g = new THREE.CylinderGeometry(r0, r1, len, seg); if(axis === "x") g.rotateZ(Math.PI / 2); else if(axis === "z") g.rotateX(Math.PI / 2); g.translate(x, y, z); this.geo(k, g, null); };

  Builder.prototype.disc = function(k, r, seg, x, y, z, sg, r0){   // x 軸に垂直な円板（r0 があれば輪）。sg=+1 なら +x 向き
    const g = r0 ? new THREE.RingGeometry(r0, r, seg, 1) : new THREE.CircleGeometry(r, seg); g.rotateY(sg > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(x, y, z); this.geo(k, g, null); };

  /* ---------- 面の格子（rings × cols）から三角形を作る ----------
     P[i][j] = [x,y,z]。i: 車の前後の断面、j: 断面の周り。classify(i, j) → 材質の名前（null なら作らない）。法線は周囲の面の平均 */
  function gridMesh(B, P, classify, closedCols, flip, off){
    const nr = P.length, nc = P[0].length, N = P.map((r) => r.map(() => [0, 0, 0]));
    const at = (i, j) => P[clamp(i, 0, nr - 1)][closedCols ? ((j % nc) + nc) % nc : clamp(j, 0, nc - 1)];
    const quads = nc - (closedCols ? 0 : 1);
    for(let i = 0; i < nr - 1; i++) for(let j = 0; j < quads; j++){
      const a = P[i][j], b = P[i][(j + 1) % nc], c = P[i + 1][(j + 1) % nc], d = P[i + 1][j];
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for(const [ii, jj] of [[i, j], [i, (j + 1) % nc], [i + 1, (j + 1) % nc], [i + 1, j]]){ const n = N[ii][jj]; n[0] += nx; n[1] += ny; n[2] += nz; } }
    for(const r of N) for(const n of r){ const L = Math.hypot(n[0], n[1], n[2]); if(L > 1e-9){ n[0] /= L; n[1] /= L; n[2] /= L; } else { n[0] = n[1] = n[2] = 0; } }
    // 端（面積 0 の列）で法線が定まらない所は隣の断面の法線を使う
    for(let i = 0; i < nr; i++) for(let j = 0; j < nc; j++){ const n = N[i][j]; if(Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) < 1e-6){ const o = N[i === 0 ? 1 : i - 1][j]; n[0] = o[0]; n[1] = o[1]; n[2] = o[2]; } }
    if(off){ P = P.map((r, i) => r.map((p, j) => [p[0] + N[i][j][0] * off, p[1] + N[i][j][1] * off, p[2] + N[i][j][2] * off])); }
    if(flip) for(const r of N) for(const n of r){ n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
    for(let i = 0; i < nr - 1; i++) for(let j = 0; j < quads; j++){
      const k = classify(i, j); if(!k) continue; const j1 = (j + 1) % nc;
      const a = P[i][j], b = P[i][j1], c = P[i + 1][j1], d = P[i + 1][j], na = N[i][j], nb = N[i][j1], nc_ = N[i + 1][j1], nd = N[i + 1][j];
      if(typeof k === "function"){ k({ a, b, c, d, na, nb, nc: nc_, nd }); continue; }
      if(flip){ B.tri(k, a, c, b, na, nc_, nb); B.tri(k, a, d, c, na, nd, nc_); } else { B.tri(k, a, b, c, na, nb, nc_); B.tri(k, a, c, d, na, nc_, nd); } }
  }

  /* ---------- 2 次元の凸多角形の切り抜き（窓の形を車体の面にそのまま入れる）---------- */
  function clipEdge(poly, a, b, keep){      // 辺 a→b の左（keep=+1）または右（-1）側を残す（Sutherland–Hodgman）
    const out = [], n = poly.length; if(!n) return out;
    const sd = (p) => keep * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    for(let i = 0; i < n; i++){ const p = poly[i], q = poly[(i + 1) % n], sp = sd(p), sq = sd(q);
      if(sp >= 0) out.push(p);
      if((sp >= 0) !== (sq >= 0)){ const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
    return out;
  }
  const polyArea = (p) => { let s = 0; for(let i = 0; i < p.length; i++){ const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  function emitUV(B, k, Q, poly, flip){      // 四角 Q の中の (u,v) 多角形を三角形にして入れる（格子の三角形 a,b,c と同じ向き）
    if(poly.length < 3 || Math.abs(polyArea(poly)) < 1e-7) return;
    const pt = (u, v) => { const w0 = (1 - u) * (1 - v), w1 = (1 - u) * v, w2 = u * v, w3 = u * (1 - v);
      return [Q.a[0] * w0 + Q.b[0] * w1 + Q.c[0] * w2 + Q.d[0] * w3, Q.a[1] * w0 + Q.b[1] * w1 + Q.c[1] * w2 + Q.d[1] * w3, Q.a[2] * w0 + Q.b[2] * w1 + Q.c[2] * w2 + Q.d[2] * w3]; };
    const nm = (u, v) => { const w0 = (1 - u) * (1 - v), w1 = (1 - u) * v, w2 = u * v, w3 = u * (1 - v);
      const x = Q.na[0] * w0 + Q.nb[0] * w1 + Q.nc[0] * w2 + Q.nd[0] * w3, y = Q.na[1] * w0 + Q.nb[1] * w1 + Q.nc[1] * w2 + Q.nd[1] * w3, z = Q.na[2] * w0 + Q.nb[2] * w1 + Q.nc[2] * w2 + Q.nd[2] * w3, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    const cw = polyArea(poly) < 0;
    const P0 = pt(poly[0][0], poly[0][1]), N0 = nm(poly[0][0], poly[0][1]);
    for(let i = 1; i < poly.length - 1; i++){ const P1 = pt(poly[i][0], poly[i][1]), P2 = pt(poly[i + 1][0], poly[i + 1][1]), N1 = nm(poly[i][0], poly[i][1]), N2 = nm(poly[i + 1][0], poly[i + 1][1]);
      if(cw !== !!flip) B.tri(k, P0, P1, P2, N0, N1, N2); else B.tri(k, P0, P2, P1, N0, N2, N1); }
  }
  /* 格子の四角 Q（z が zr、高さ方向の割合 t が tr の範囲）を、窓の多角形 polys で塗り分ける（残りは paint）。窓の多角形は (z, t) 平面の凸多角形 */
  function clipQuad(B, Q, zr, tr, polys, flip, inner){      // inner: 内側の殻（窓は作らず、残りを inner の材質名で）
    const dz = zr[1] - zr[0], dt = tr[1] - tr[0]; if(Math.abs(dz) < 1e-9 || Math.abs(dt) < 1e-9) return;
    const toUV = (p) => [(p[0] - zr[0]) / dz, (p[1] - tr[0]) / dt];
    let pieces = [[[zr[0], tr[0]], [zr[1], tr[0]], [zr[1], tr[1]], [zr[0], tr[1]]]];
    for(const pl of polys){ const nxt = [], V = pl.pts, n = V.length;
      for(const pc of pieces){ let inside = pc; for(let e = 0; e < n; e++) inside = clipEdge(inside, V[e], V[(e + 1) % n], 1);
        if(inside.length >= 3 && (!inner || (pl.k !== "glass" && pl.k !== "glassD"))) emitUV(B, inner ? (pl.ik || inner) : pl.k, Q, inside.map(toUV), flip);
        let rest = pc; for(let e = 0; e < n; e++){ const out = clipEdge(rest, V[e], V[(e + 1) % n], -1); if(out.length >= 3) nxt.push(out); rest = clipEdge(rest, V[e], V[(e + 1) % n], 1); if(rest.length < 3) break; } }
      pieces = nxt; }
    for(const pc of pieces) emitUV(B, inner || "paint", Q, pc.map(toUV), flip);
  }
  /* ---------- 材質: 光沢と空の映り込み ----------
     頂点の aPaint が材質の種類: 0 つや消し / 1 塗装（インスタンス色か uPaint が掛かる・つや）/ 2 ガラス・灯火（強く映る）/ 3 メッキ・ホイール
     映り込みの色は、街の半球ライト（空の色・地面の色）から取る → 朝・夕・夜・天気にそのまま追従する（環境マップは使わない） */
  V.lampU = { value: 0.35 };
  V.setNight = (n) => { V.lampU.value = 0.35 + 0.75 * n; };       // 夜は灯火が明るい（街の時間帯から呼ぶ）
  /* v41.14: 雨。自分の車の窓に水滴がつき、ワイパーが動く（運転席から見える）。街の天気（Env）から呼ぶ。wipeCb は払うたびの音（画面側で登録） */
  V.rainU = { value: 0 }; V.wipeCb = null;
  V.setRain = (on) => { V.rainU.value = on ? 1 : 0; };
  V.makeMat = function(opt){
    opt = opt || {};       // cabin: 車内（直射を弱める）  glass: 窓（外からは暗く・中からは透ける）  side: THREE.DoubleSide など
    const mat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: opt.shininess || 70 });
    mat.defines = {};
    if(!opt.snow) mat.defines.NO_SNOW = "";   /* v221: 走る車（自分の車・周りの車）には雪を積もらせない。雪の模様は世界に貼ってあるので、動く車の屋根の上を雪が流れて見えた（v192 の電車と同じ）。停めてある車は opt.snow で積もらせる */
    if(opt.cabin) mat.defines.CABIN = "";
    if(opt.side) mat.side = opt.side;
    if(opt.glass){ mat.defines.GLASS = ""; mat.transparent = true; mat.depthWrite = false; mat.side = THREE.DoubleSide; }
    if(opt.glass && opt.rainGlass) mat.defines.RAINGLASS = "";
    const U = { uPaint: { value: new THREE.Color(1, 1, 1) }, uLamp: V.lampU, uBrake: { value: 0 }, uCabin: { value: new THREE.Vector2(1, 1) } };
    mat.userData.U = U;
    // 雨の窓の値（uRain: 雨かどうか uRainT: 雨が降り始めてからの秒 uWipeT: ワイパーが動き始めてからの秒（負なら止まっている）
    //   uWO/uWA/uWB/uWN: フロントガラスの面（原点・左・上り方向・外向きの法線）uWP1/uWP2: ワイパーの軸（面の座標 u,v と長さ）uWS: 振れ角・1 往復の秒・次の往復までの周期の秒）
    const RU = (opt.glass && opt.rainGlass) ? { uRain: { value: 0 }, uRainT: { value: 0 }, uWipeT: { value: -1 }, uWO: { value: new THREE.Vector3() }, uWA: { value: new THREE.Vector3(1, 0, 0) },
      uWB: { value: new THREE.Vector3(0, 1, 0) }, uWN: { value: new THREE.Vector3(0, 0, 1) }, uWP1: { value: new THREE.Vector4() }, uWP2: { value: new THREE.Vector4() }, uWS: { value: new THREE.Vector3(1.45, 1.3, 2.6) } } : null;
    mat.userData.RU = RU;
    mat.onBeforeCompile = (sh) => {
      { const SE = window.__SkyEnv; sh.uniforms.uSkyCube = SE ? SE.U.uSkyCube : { value: null }; sh.uniforms.uSkyK = SE ? SE.U.uSkyK : { value: 0 }; } sh.uniforms.uPaint = U.uPaint; sh.uniforms.uLamp = U.uLamp; sh.uniforms.uBrake = U.uBrake; sh.uniforms.uCabin = U.uCabin;
      if(RU) for(const k in RU) sh.uniforms[k] = RU[k];
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aPaint;\nattribute float aBrake;\nvarying float vK;\nvarying float vBr;\nuniform vec3 uPaint;\nuniform float uBrake;\n#ifdef RAINGLASS\nvarying vec3 vLoc;\nvarying vec3 vNL;\n#endif")
        .replace("#include <color_vertex>", `vK = aPaint; vBr = aBrake + uBrake;
          #ifdef RAINGLASS
            vLoc = position; vNL = normal;
          #endif
          vColor = vec3(1.0);
          #ifdef USE_COLOR
            vColor.xyz *= color.xyz;
          #endif
          float isP = step(0.5, aPaint) * (1.0 - step(1.5, aPaint));
          #ifdef USE_INSTANCING_COLOR
            vColor.xyz *= mix(vec3(1.0), instanceColor.xyz, isP);
          #else
            vColor.xyz *= mix(vec3(1.0), uPaint, isP);
          #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying float vK;
varying float vBr;
uniform float uLamp;
uniform samplerCube uSkyCube; uniform float uSkyK;
uniform vec2 uCabin;
#ifdef RAINGLASS
varying vec3 vLoc; varying vec3 vNL;
uniform float uRain; uniform float uRainT; uniform float uWipeT;
uniform vec3 uWO; uniform vec3 uWA; uniform vec3 uWB; uniform vec3 uWN;
uniform vec4 uWP1; uniform vec4 uWP2; uniform vec3 uWS;
float rgH12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 rgH32(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
// ワイパー（軸 pv.xy・長さ pv.z）が、この点を最後に通ってからの秒。通らない所・止まっているときは大きい値
float rgWipe(vec4 pv, float wu, float wv){
  if(uWipeT < 0.0) return 1000.0;
  vec2 d = vec2(wu - pv.x, wv - pv.y); float rr = length(d), th = atan(d.y, d.x);
  if(rr > pv.z || th < -0.04 || th > uWS.x + 0.04) return 1000.0;
  float c = clamp(1.0 - 2.0 * clamp(th, 0.0, uWS.x) / uWS.x, -1.0, 1.0);
  float t1 = acos(c) / 6.2831853 * uWS.y, t2 = uWS.y - t1, tm = mod(uWipeT, uWS.z);
  return tm >= t2 ? tm - t2 : (tm >= t1 ? tm - t1 : tm + uWS.z - t2);
}
// 水滴の 1 層（升目ごとに 1 つ・位置と大きさは乱数）。acc 秒ぶんだけ育っている。core は水滴の中の明るい部分
float rgDrops(vec2 p, float cell, float dens, float rmin, float rmax, float acc, float dly, out float core){
  vec2 q = p / cell, ci = floor(q), f = fract(q);
  vec3 h = rgH32(ci); float on = step(rgH12(ci + 17.3), dens);
  float gr = smoothstep(h.z * dly, h.z * dly + 0.8, acc);
  vec2 ctr = vec2(0.5) + (h.xy - 0.5) * (1.0 - 2.0 * rmax);
  float r = mix(rmin, rmax, h.z) * (0.45 + 0.55 * gr);
  vec2 dv = f - ctr; dv.y *= 1.15;
  core = smoothstep(r * 0.8, 0.0, length(f - ctr - vec2(-0.12, 0.12) * r));
  return on * step(0.001, gr) * smoothstep(r, r * 0.55, length(dv));
}
#endif`)
        .replace("#include <specularmap_fragment>", "float kc = floor(vK + 0.5); float specularStrength = kc < 0.5 ? 0.04 : (kc < 1.5 ? 0.45 : (kc < 2.5 ? 0.06 : (kc < 3.5 ? 1.0 : (kc < 4.5 ? 0.5 : (kc < 5.5 ? 0.25 : (kc < 6.5 ? 0.5 : 0.16))))));")
        .replace("#include <aomap_fragment>", `#include <aomap_fragment>
          #ifdef CABIN
            { vec3 ambS = vec3(0.7), ambG = vec3(0.3); float upn = 0.0;
              #if NUM_HEMI_LIGHTS > 0
                ambS = hemisphereLights[0].skyColor; ambG = hemisphereLights[0].groundColor; upn = dot(normal, hemisphereLights[0].direction);
              #endif
              vec3 amb = 0.5 * (ambS + ambG) * 1.15 + 0.18 * (ambS - ambG) * upn;
              reflectedLight.indirectDiffuse = diffuseColor.rgb * amb * uCabin.y;
              reflectedLight.directDiffuse *= uCabin.x; reflectedLight.directSpecular *= uCabin.x; }
          #endif`)
        .replace("#include <envmap_fragment>", `{
          vec3 vd = normalize(vViewPosition);
          float ndv = clamp(dot(normal, vd), 0.0, 1.0);
          vec3 rw = inverseTransformDirection(reflect(-vd, normal), viewMatrix);
          #if NUM_HEMI_LIGHTS > 0
            vec3 skyC = hemisphereLights[0].skyColor; vec3 grdC = hemisphereLights[0].groundColor;
          #else
            vec3 skyC = vec3(0.7); vec3 grdC = vec3(0.2);
          #endif
          float up = smoothstep(-0.10, 0.32, rw.y);
          vec3 env = mix(grdC * 0.7, skyC * 1.1, up) + skyC * 0.30 * exp(-pow(rw.y * 5.0, 2.0));
          if(uSkyK > 0.5){ vec3 se = min(textureCube(uSkyCube, rw, kc < 1.5 ? 2.5 : 1.0).rgb, vec3(1.5)); env = mix(env, se * (rw.y < 0.0 ? 0.8 : 1.05), 0.85); }   // v156: 実際の空（雲・時間帯）を映す（SkyEnv）
          float fr = pow(1.0 - ndv, 4.0);
          float k = kc < 0.5 ? 0.0 : (kc < 1.5 ? (0.04 + 0.32 * fr) * (0.4 + 0.6 * clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 2.5, 0.0, 1.0)) : (kc < 2.5 ? 0.14 + 0.55 * fr : (kc < 3.5 ? 0.42 : (kc < 4.5 ? 0.10 + 0.25 * fr : (kc < 5.5 ? 0.06 : (kc < 6.5 ? 0.10 + 0.25 * fr : 0.02 + 0.07 * fr))))));
          if(kc > 1.5 && kc < 2.5) outgoingLight += min(env * (0.05 + 0.30 * fr), vec3(0.16)); else outgoingLight += env * k;      // v94c: ガラスの映り込みは弱く・上限つき（白い鏡に見えない）
          if(kc > 3.5 && kc < 4.5) outgoingLight += diffuseColor.rgb * uLamp;
          if(kc > 5.5 && kc < 6.5) outgoingLight += diffuseColor.rgb * uLamp * 0.8 + vec3(1.0, 0.10, 0.06) * min(vBr, 1.0) * 1.5;
          #ifdef GLASS
            diffuseColor.a = gl_FrontFacing ? clamp(0.78 + 0.2 * fr, 0.0, 1.0) : 0.10;
          #endif
          #ifdef RAINGLASS
            if(!gl_FrontFacing && uRain > 0.5){
              vec3 nl = normalize(vNL); vec3 rl = vLoc - uWO; float wu = dot(rl, uWA), wv = dot(rl, uWB);
              bool ws = dot(nl, uWN) > 0.75;
              float since = 1000.0;
              if(ws) since = min(rgWipe(uWP1, wu, wv), rgWipe(uWP2, wu, wv));
              float acc = min(since, uRainT);
              vec2 p2 = ws ? vec2(wu, wv) : (abs(nl.x) > 0.7 ? vec2(vLoc.z, vLoc.y) : vec2(vLoc.x, vLoc.z));
              float c1, c2;
              float mA = rgDrops(p2, 0.024, 0.55, 0.16, 0.30, acc, 0.45, c1);
              float mB = rgDrops(p2 + 3.7, 0.055, 0.22, 0.22, 0.38, acc, 0.8, c2);
              float m = max(mA, mB), core = mA >= mB ? c1 : c2;
              vec3 dcol = mix(vec3(0.12, 0.15, 0.18), skyC * 0.9 + vec3(0.18), core * 0.85);
              outgoingLight = mix(outgoingLight, dcol, m * 0.65);
              diffuseColor.a = max(diffuseColor.a, m * (0.30 + 0.35 * core));
            }
          #endif
        }`);
    };
    return mat;
  };

  /* 平らな四角（p0..p3 を順に）。n の向きを表にする */
  Builder.prototype.quadN = function(k, a, b, c, d, n){
    const e = (p, q2, r2) => { const ux = q2[0] - p[0], uy = q2[1] - p[1], uz = q2[2] - p[2], vx = r2[0] - p[0], vy = r2[1] - p[1], vz = r2[2] - p[2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      if(cx * n[0] + cy * n[1] + cz * n[2] >= 0) this.tri(k, p, q2, r2, n, n, n); else this.tri(k, p, r2, q2, n, n, n); };
    e(a, b, c); e(a, c, d); };

  /* ---------- 車種の寸法表 ----------
     L 全長・W 全幅・rcF/rcR 前後の角の丸みの長さ（平面形）・nF/nR その角の「四角さ」（2 で楕円、大きいほど四角）
     yb 車体の下面の高さ  top 車体の肩の高さの線（後ろ → 前の [z, y]）・topR 角の丸み（点の番号 → 半径）
     gh ガラス部分: z1 後ろ窓の下端・z0 前窓の下端・zr2/zr1 屋根の後ろ端/前端・yRoof 屋根の高さ・tumble 窓が上で内側に寄る量・win 窓の位置
     fx 灯火・グリル・ナンバー（at: F 前 / R 後ろ、x y 中心、w h 半分の大きさ、sh ななめ、m 左右対称） */
  /* v94b: 三菱ふそう エアロスター（ノンステップ・2 扉）。全長 10.5m・全幅 2.49m・全高 3.1m＋冷房。前軸 z=2.55・後軸 z=-2.75、前扉 z=4.60（幅 0.99）・中扉 z=-0.12（幅 1.14）。+x = 左（扉の側）。
     前面: 左右の柱に回り込む 1 枚の大きなガラス・その上の黒い帯に橙色の LED 行先表示・屋根の前の角から垂れ下がる「うさぎの耳」のミラー・黒いバンパーに 2 灯ずつの前照灯。
     側面: 明るい枠の窓（上下に分かれる）と黒い柱・地面近くまでガラスの前扉・四角いタイヤハウス・8 穴の鉄ホイールにメッキのハブ（外径 0.95m）。
     塗装（lv）: 会社ごとの帯（街を走る AI のバス。運転・徒歩のバスは app.js の絵）。 */
  const BUS_LV = {
    ryobi:    { bands: [["lvCyan", 1.285, 1.315]], wave: 1, model: "erga" },      // v94c: 裾に水色と紺の波・細い水色の腰の線・後ろに斜めの払い
    okaden:   { bands: [["lvNavy", 0.3, 0.84], ["lvRoyal", 0.84, 0.93]], checker: 1, chevron: 1, model: "aerostar" },
    chutetsu: { bands: [["lvBlue3", 0.3, 1.0], ["lvPink2", 1.03, 1.33]], model: "brc" },      // v94c: 窓の下に幅の広い桃色・その下にもっと広い青
    uno:      { bands: [["lvBlue", 0.3, 0.62], ["lvTeal", 0.68, 0.76], ["lvTeal", 0.8, 0.84]], model: "aerostar1" },      // v94d: 白地に青の裾と青緑の線
  };
  function aeroStar(B, q, lv){
    const W = 2.49, L = 10.5, hx = W / 2, F = L / 2, wr = 0.475, M = lv.model || "aerostar";   // v95: 車種（erga = いすゞ エルガ、brc = 日野 ブルーリボンシティ、aerostar1 = エアロスター ワンステップ）
    B.wstyle = "bus";
    B.rbox("paint", W, 2.8, L, 0.2, 0, 1.7, 0);                                             // 車体（y 0.3〜3.1）
    B.box("under", 2.2, 0.12, L - 0.4, 0, 0.3, 0);
    // 会社の帯（側面・前・後ろ）
    for(const [k, y0, y1] of lv.bands){ const h = y1 - y0, ym = (y0 + y1) / 2;
      B.box(k, W + 0.012, h, L - 0.36, 0, ym, 0);
      if(y0 < 1.0){ const y2 = Math.min(y1, 1.0); B.box(k, W - 0.36, y2 - y0, 0.03, 0, (y0 + y2) / 2, -F - 0.002); } }
    if(lv.wave){      // 両備: 裾の紺の波と、その上の水色の波（側面）・後ろの斜めの払い
      const n = q >= 1 ? 40 : 12, wN = (z) => 0.6 + 0.1 * Math.sin(z * 0.85), wL = (z) => 0.8 + 0.12 * Math.sin(z * 0.85 - 0.7);
      for(const sg of [1, -1]){ const x = sg * (hx + 0.007), nn = [sg, 0, 0];
        for(let i = 0; i < n; i++){ const za = -F + 0.18 + (L - 0.36) * i / n, zb = -F + 0.18 + (L - 0.36) * (i + 1) / n;
          B.quadN("lvNavy2", [x, 0.3, za], [x, wN(za), za], [x, wN(zb), zb], [x, 0.3, zb], nn);
          B.quadN("lvLB", [x, wN(za), za], [x, wL(za), za], [x, wL(zb), zb], [x, wN(zb), zb], nn); }
        for(const [k, d] of [["lvLB", 0], ["lvNavy2", 0.3]]) B.quadN(k, [x, 0.75, -4.0 - d], [x, 0.75, -4.25 - d], [x, 1.32, -4.95 - d * 0.4], [x, 1.32, -4.7 - d * 0.4], nn); }
      B.box("lvNavy2", W - 0.36, 0.3, 0.03, 0, 0.45, -F - 0.002); B.box("lvLB", W - 0.36, 0.14, 0.03, 0, 0.67, -F - 0.002); }
    if(lv.checker && q >= 1){      // 岡電: いちばん下の青と白の市松
      const cs = 0.09; for(const sg of [1, -1]) for(let z = -F + 0.2, k = 0; z < F - 0.25; z += cs, k++) for(let r = 0; r < 2; r++){ if((k + r) % 2) continue;
        const x = sg * (hx + 0.009), y = 0.32 + r * cs, n = [sg, 0, 0]; B.quadN("white", [x, y, z], [x, y + cs, z], [x, y + cs, z + cs], [x, y, z + cs], n); } }
    if(lv.chevron && q >= 1){      // 岡電: 扉の後ろの青い山形（左側）と右側の同じ位置
      for(const sg of [1, -1]) for(const zc of [3.85, -0.95]) for(let i = 0; i < 3; i++){ const z0 = zc - i * 0.22, x = sg * (hx + 0.009), n = [sg, 0, 0];
        B.quadN("lvRoyal", [x, 0.95, z0], [x, 0.95, z0 - 0.12], [x, 1.32, z0 - 0.3], [x, 1.32, z0 - 0.18], n); } }
    // 側面の窓: 窓の帯は黒（柱が黒く見える）・窓ごとに明るい枠・上下に分かれたガラス
    const winL = [[-4.88, -3.47], [-3.41, -2.06], [-2.0, -0.75], [0.49, 1.58], [1.64, 2.98], [3.04, 4.04]];
    const winR = [[-4.88, -3.47], [-3.41, -2.06], [-2.0, -0.64], [-0.58, 0.78], [0.84, 2.18], [2.24, 3.48], [3.54, 4.38]];
    for(const sg of [1, -1]){
      if(q >= 1){ B.box("dark", 0.02, 1.2, 2.96, sg * (hx + 0.003), 2.07, -3.47); B.box("dark", 0.02, 1.38, sg > 0 ? 4.8 : 6.95, sg * (hx + 0.003), 2.02, sg > 0 ? 1.65 : 0.6); }
      for(const [a, b] of (sg > 0 ? winL : winR)){ const top = a < -2.1 ? 2.61 : 2.68, bot = (a < -2.1 ? 1.52 : 1.36) + (M === "aerostar1" ? 0.14 : 0), ym = (top + bot) / 2, zm = (a + b) / 2;
        if(q === 0){ B.box("glass", 0.02, top - bot, b - a, sg * (hx + 0.006), ym, zm); continue; }
        B.box("chrome", 0.02, top - bot + 0.05, b - a + 0.03, sg * (hx + 0.006), ym, zm);
        B.box("glass", 0.02, top - bot - 0.03, b - a - 0.04, sg * (hx + 0.009), ym, zm);
        B.box("chrome", 0.022, 0.03, b - a - 0.02, sg * (hx + 0.011), top - (top - bot) * 0.34, zm); } }
    if(q >= 1){ B.box("chrome", 0.02, 1.34, 0.72, -(hx + 0.006), 2.0, 4.75); B.box("glass", 0.02, 1.28, 0.66, -(hx + 0.009), 2.0, 4.75); }      // 運転席の窓（右）
    // 扉（左）: 前扉は折戸、中扉は引戸。ガラスは地面の近くまで
    for(const [z, w, top] of [[4.6, 0.99, 2.73], [-0.12, 1.14, 2.56]]){
      B.box("dark", 0.024, top - 0.3, w + 0.06, hx + 0.008, (top + 0.3) / 2, z);
      if(q >= 1){ for(const s of [-1, 1]){ const zz = z + s * w / 4, ww = w / 2 - 0.07;
          B.box("glass", 0.02, top - 1.08, ww, hx + 0.013, (top + 1.02) / 2, zz); B.box("glass", 0.02, 0.56, ww, hx + 0.013, 0.7, zz); B.box("chrome", 0.022, 0.02, ww, hx + 0.014, 1.0, zz); }
        B.box("chrome", 0.022, top - 0.36, 0.025, hx + 0.014, (top + 0.33) / 2, z); } }
    // 前面: 大きな 1 枚のガラス（角は黒い柱に回り込む）・上の黒い帯に LED の行先表示
    if(M === "erga"){        // エルガ: 大きなガラス（運転席側は 1.22m まで）と、乗降扉側（+x）だけ 0.98m まで下がる部分
      B.box("dark", W - 0.3, 2.12, 0.03, 0, 2.03, F + 0.004); B.box("glass", W - 0.36, 1.3, 0.03, 0, 1.87, F + 0.016, 0, -0.03); B.box("glass", hx - 0.22, 0.26, 0.03, (hx - 0.22) / 2 + 0.04, 1.11, F + 0.016);
    } else if(M === "brc"){  // ブルーリボンシティ: 中央の柱で 2 枚・乗降扉側が低い
      B.box("dark", W - 0.3, 2.12, 0.03, 0, 2.03, F + 0.004); B.box("glass", hx - 0.22, 1.24, 0.03, -(hx - 0.22) / 2 - 0.04, 1.86, F + 0.016); B.box("glass", hx - 0.22, 1.49, 0.03, (hx - 0.22) / 2 + 0.04, 1.735, F + 0.016);
    } else {
      B.box("dark", W - 0.3, 2.06, 0.03, 0, 2.06, F + 0.004);
      B.box("glass", W - 0.36, 1.56, 0.03, 0, 1.92, F + 0.016, 0, -0.03);
    }
    if(M === "aerostar1") for(let k = 0; k < 5; k++) B.box("amber", 0.12, 0.06, 0.05, -0.8 + k * 0.4, 3.12, F - 0.08);   // 宇野バス: 屋根の前の 5 つの橙色の灯
    for(const sg of [1, -1]){ B.box("dark", 0.02, 2.0, 0.2, sg * (hx + 0.002), 2.06, F - 0.09); if(q >= 1) B.box("glass", 0.02, 1.5, 0.14, sg * (hx + 0.006), 1.92, F - 0.1); }
    if(q >= 1){ B.box("led", 1.34, 0.2, 0.04, 0.12, 2.9, F + 0.012); B.box("led", 0.3, 0.2, 0.04, -0.82, 2.9, F + 0.012); }
    // v94c: 前の下: バンパーまで 1 つの黒い面（上の縁は中央が低く角で上がる曲線）・その上は車体色の帯・角の 2 灯ずつの前照灯
    // v94d: 前の下は白い板（運転するバスの絵と同じ）・角に黒い前照灯の囲い・銀のバンパーの帯・下に黒い縁
    B.rbox("steel", W - 0.06, 0.2, 0.16, 0.04, 0, 0.46, F - 0.02); B.box("dark", W - 0.1, 0.08, 0.17, 0, 0.33, F - 0.02);
    if(M === "erga"){ for(const s of [1, -1]){ B.rbox("dark", 0.3, 0.64, 0.05, 0.05, s * 1.05, 0.8, F + 0.006); for(const y of [0.98, 0.78]) B.box("lamp", 0.22, 0.11, 0.04, s * 1.05, y, F + 0.03); } }
    else for(const s of [1, -1]) B.rbox("dark", 0.56, 0.2, 0.05, 0.06, s * 0.85, 0.7, F + 0.006);
    if(M === "brc") B.box("dark", 0.7, 0.24, 0.04, 0, 0.68, F + 0.012);      // 中央の黒い格子
    for(const s of [1, -1]){ if(M !== "erga") for(const dx of [0.13, -0.11]){ B.cyl("lamp", 0.062, 0.062, 0.04, 10, s * (0.86 + dx), 0.7, F + 0.03, "z"); if(q >= 1) B.cyl("chrome", 0.072, 0.072, 0.03, 10, s * (0.86 + dx), 0.7, F + 0.022, "z"); }
      B.box("amber", 0.09, 0.06, 0.04, s * 0.56, 0.62, F + 0.03); B.box("tail", 0.06, 0.05, 0.03, s * 1.12, 3.02, F + 0.006); }
    B.box("plate", 0.33, 0.17, 0.02, 0, 0.45, F + 0.065);
    if(q >= 1) for(const s of [1, -1]) B.box("dark", 0.85, 0.02, 0.02, s * 0.45, 1.2, F + 0.035, 0, 0, s * 0.35);       // ワイパー
    // 後ろ: 上の小さな窓・機関の点検扉・縦長の尾灯
    B.box("glass", 1.8, 0.62, 0.03, 0, 2.48, -F - 0.006); B.box("dark", 1.62, 0.5, 0.03, 0, 1.25, -F - 0.006);
    if(q >= 1) B.box("dark", 1.3, 0.16, 0.035, 0, 2.95, -F - 0.008);
    for(const s of [1, -1]){ B.box("tail", 0.14, 0.62, 0.04, s * 1.06, 1.15, -F - 0.012); B.box("amber", 0.14, 0.12, 0.042, s * 1.06, 1.53, -F - 0.012); }
    B.box("trim", 2.34, 0.26, 0.12, 0, 0.44, -F + 0.02); B.box("plate", 0.33, 0.17, 0.02, 0, 0.72, -F - 0.07);
    // 屋根の冷房装置（上に 2 つの格子）
    const AC = { erga: [2.2, 0.22, 3.6, 0.9], brc: [1.95, 0.34, 2.3, -2.0] }[M] || [1.9, 0.28, 2.6, -0.5];
    B.rbox("white", AC[0], AC[1], AC[2], 0.08, 0, 3.1 + AC[1] / 2, AC[3]);
    if(q >= 1) for(const zc of [AC[3] + 0.6, AC[3] - 0.6]){ B.box("dark", 1.3, 0.012, 0.9, 0, 3.103 + AC[1], zc); for(let k = 0; k < 6; k++) B.box("gray", 1.26, 0.016, 0.035, 0, 3.11 + AC[1], zc - 0.38 + k * 0.152); }
    // うさぎの耳のミラー: 屋根の前の角から前へ出て、下へ垂れる腕の先
    if(q >= 1) for(const s of [1, -1]){ const ax = s * 1.12, ex = s * 1.3;
      tubeB(B, "dark", [ax, 3.06, F - 0.25], [ex, 3.05, F + 0.08], 0.022, 6); tubeB(B, "dark", [ex, 3.05, F + 0.08], [ex, 2.7, F + 0.34], 0.022, 6);
      B.rbox("dark", 0.2, 0.44, 0.09, 0.03, ex, 2.48, F + 0.36, -s * 0.25); B.box("mirror", 0.17, 0.4, 0.004, ex, 2.48, F + 0.312, -s * 0.25); }
    // 四角いタイヤハウスと車輪
    for(const z of [2.55, -2.75]) for(const sg of [1, -1]){ B.box("under", 0.004, 0.84, 1.24, sg * (hx + 0.009), 0.72, z); wheelAt(B, q, z, hx + 0.004, wr, 0.28, sg, false); }
  }
  function boxFrame(B, q, hx, y0, y1, z0, z1){      // v94c: 荷箱の枠（角の柱・上下のレール・後ろの扉の枠）。白い箱が背景に溶けないように
    const ym = (y0 + y1) / 2, H = y1 - y0, L = z1 - z0, zm = (z0 + z1) / 2;
    for(const sx of [1, -1]){ for(const z of [z0 + 0.03, z1 - 0.03]) B.box("gray", 0.07, H + 0.02, 0.07, sx * (hx - 0.02), ym, z);
      for(const y of [y0 + 0.04, y1 - 0.03]) B.box("gray", 0.03, 0.07, L, sx * (hx + 0.004), y, zm);
      if(q >= 1) for(let z = z0 + 0.6; z < z1 - 0.3; z += 0.6) B.box("body2", 0.012, H - 0.14, 0.04, sx * (hx + 0.003), ym, z); }
    for(const y of [y0 + 0.04, y1 - 0.03]) B.box("gray", 2 * hx + 0.02, 0.07, 0.03, 0, y, z0 - 0.004);
    if(q >= 1) for(const sx of [1, -1]) for(const y of [y0 + 0.4, ym, y1 - 0.4]) B.box("gray", 0.06, 0.06, 0.025, sx * (hx - 0.08), y, z0 - 0.012);      // 扉の蝶番
  }
  const SPEC = {
    /* v94: 実在の車種に合わせた。寸法はメーカー公表値（全長・全幅・全高・軸距・タイヤ外径）。エンブレム・ロゴは付けない（形だけ）
       sedan = トヨタ プリウス（5 代目 60 系・2023〜）全長 4600・全幅 1780・全高 1430・軸距 2750・195/50R19（外径 0.67m）
         低く尖った鼻先・寝たフロントガラス（約 21°）・ファストバック・細い「ハンマーヘッド」の前照灯・後ろは横一文字の尾灯・後席ドアの取っ手は C ピラーの中 */
    sedan: { L: 4.6, W: 1.78, rcF: 0.78, rcR: 0.5, nF: 2.3, nR: 2.6, endF: 0.42, endR: 0.62, trimFr: 0.17,
      yb: [[-2.3, 0.36], [-1.95, 0.2], [-1.4, 0.16], [1.4, 0.16], [1.95, 0.2], [2.3, 0.3]],
      top: [[-2.3, 0.95], [-2.21, 1.0], [-1.95, 1.0], [-1.4, 1.0], [-0.5, 1.0], [0.4, 0.99], [1.1, 0.95], [1.5, 0.86], [1.9, 0.75], [2.2, 0.66], [2.3, 0.56]], topR: { 1: 0.06, 2: 0.2, 6: 0.25, 7: 0.3, 8: 0.3, 9: 0.15 },
      crown: 0.045, wheels: { style: "two", zf: 1.37, zr: -1.38, r: 0.335, tw: 0.195 },
      gh: { z1: -2.12, zr2: -0.95, zr1: -0.08, z0: 1.12, yRoof: 1.43, roofR: { 1: 0.75, 2: 0.55 }, tumble: 0.22, taperF: 0.86, taperR: 0.8, crownR: 0.035,
            roofCurve: [[-2.12, 0], [-1.75, 1.15], [-1.25, 1.32], [-0.65, 1.412], [-0.1, 1.432], [0.3, 1.415], [0.62, 1.32], [1.12, 0]],      // v94d: 屋根から短く高い尾まで 1 本の傾斜（ファストバック）      // v94c: 屋根の頂点は B ピラーの上（クーペではない）・フロントガラスの根もとを前へ
            win: [[0.0, -0.12, 1.04, 0.56], [-1.2, -0.78, -0.08, -0.16]], seams: [1.06, -0.06, -1.12], handles: [0.42] },
      fx: [ { at: "F", k: "dark", x: 0.6, y: 0.585, w: 0.18, h: 0.036, r: 0.014, sh: 0.5, m: 1 }, { at: "F", k: "lamp", x: 0.6, y: 0.585, w: 0.16, h: 0.016, r: 0.007, sh: 0.5, m: 1 },        // 細い前照灯（ハンマーヘッド）
            { at: "F", k: "lamp", x: 0.745, y: 0.56, w: 0.012, h: 0.06, r: 0.006, m: 1 }, { at: "F", k: "lamp", x: 0.7, y: 0.515, w: 0.05, h: 0.006, r: 0.003, m: 1 },      // v94d: 角の C の字              // コの字の外側（下へ曲がる）
            { at: "F", k: "lamp", x: 0.51, y: 0.548, w: 0.06, h: 0.006, r: 0.003, m: 1 },                // コの字の下の線
            { at: "F", k: "lamp", x: 0.24, y: 0.6, w: 0.22, h: 0.008, r: 0.004, m: 1 },                 // 鼻先へ伸びる昼間灯
            { at: "F", k: "trim", x: 0, y: 0.585, w: 0.03, h: 0.006, r: 0.003 },
            { at: "F", k: "dark", x: 0, y: 0.285, w: 0.74, h: 0.022, r: 0.011 },                           // v94c: 幅いっぱいの細い下の吸気口
            { at: "F", k: "dark", x: 0.7, y: 0.36, w: 0.05, h: 0.05, r: 0.02, m: 1 },
            { at: "F", k: "plate", x: 0, y: 0.42, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "tail", x: 0, y: 0.86, w: 0.66, h: 0.016, r: 0.008 },                            // 横一文字の尾灯（v94c: 荷室のふちの下に貼る）
            { at: "R", k: "tail", x: 0.56, y: 0.853, w: 0.12, h: 0.03, r: 0.012, m: 1 },
            { at: "R", k: "dark", x: 0, y: 0.38, w: 0.58, h: 0.06, r: 0.02 },
            { at: "R", k: "plate", x: 0, y: 0.56, w: 0.165, h: 0.083, r: 0.008 } ],
      cab: { digital: 1, bigScreen: [0.31, 0.17, 0.1] },      // 7 インチの液晶メーター（奥・上）と 12.3 インチの大きな画面
      extra: (B, q) => { if(q >= 1) for(const s of [1, -1]) B.box("chrome", 0.006, 0.02, 0.07, s * 0.835, 0.93, -0.98); } },     // 後席の取っ手（窓の後ろの角）

    /* v338: compact = 5 ドアの小型ハイブリッド車（特定の車種ではなく、各社の公表寸法の中ほど）。全長 4050・全幅 1695・全高 1485・軸距 2600・185/65R15（外径 0.62m） */
    compact: { L: 4.05, W: 1.695, rcF: 0.52, rcR: 0.36, nF: 2.7, nR: 3, endF: 0.55, endR: 0.74, trimFr: 0.17,
      yb: [[-2.025, 0.34], [-1.65, 0.2], [-1.25, 0.16], [1.3, 0.16], [1.65, 0.2], [2.025, 0.32]],
      top: [[-2.025, 0.92], [-1.96, 0.99], [-1.65, 1.02], [-0.7, 0.98], [0.8, 0.95], [1.05, 0.965], [1.72, 0.85], [1.97, 0.76], [2.025, 0.68]], topR: { 1: 0.06, 2: 0.25, 4: 0.3, 5: 0.3, 6: 0.18, 7: 0.1 },
      crown: 0.04, wheels: { zf: 1.28, zr: -1.32, r: 0.31, tw: 0.185 },
      gh: { z1: -1.93, zr2: -1.42, zr1: 0.18, z0: 1.13, yRoof: 1.475, roofR: { 1: 0.4, 2: 0.5 }, tumble: 0.16, taperF: 0.9, taperR: 0.87, crownR: 0.03,
            win: [[0.05, 0.08, 0.96, 0.44], [-1.02, -0.92, -0.07, -0.12], [-1.50, -1.24, -1.10, -1.0]], seams: [0.98, -0.02, -1.06], handles: [0.34, -0.60] },
      fx: [ { at: "F", k: "dark", x: 0.57, y: 0.69, w: 0.2, h: 0.05, r: 0.022, sh: 0.7, m: 1 }, { at: "F", k: "lamp", x: 0.57, y: 0.69, w: 0.17, h: 0.026, r: 0.012, sh: 0.7, m: 1 },
            { at: "F", k: "dark", x: 0, y: 0.70, w: 0.30, h: 0.012, r: 0.006 }, { at: "F", k: "chrome", x: 0, y: 0.685, w: 0.28, h: 0.006, r: 0.003 },
            { at: "F", k: "dark", x: 0, y: 0.40, w: 0.46, h: 0.10, r: 0.04 }, { at: "F", k: "bar", x: 0, y: 0.43, w: 0.42, h: 0.008, r: 0.003 }, { at: "F", k: "bar", x: 0, y: 0.38, w: 0.40, h: 0.008, r: 0.003 },
            { at: "F", k: "dark", x: 0.66, y: 0.42, w: 0.07, h: 0.05, r: 0.02, m: 1 },
            { at: "F", k: "plate", x: 0, y: 0.52, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "tail", x: 0.60, y: 0.86, w: 0.15, h: 0.07, r: 0.025, sh: -0.4, m: 1 }, { at: "R", k: "tail", x: 0, y: 0.88, w: 0.44, h: 0.010, r: 0.005 },
            { at: "R", k: "dark", x: 0, y: 0.38, w: 0.52, h: 0.05, r: 0.02 }, { at: "R", k: "plate", x: 0, y: 0.62, w: 0.165, h: 0.083, r: 0.008 } ],
      extra: (B, q) => { if(q >= 1) B.box("dark", 1.0, 0.02, 0.10, 0, 1.462, -1.40); } },     // 屋根の後ろの小さなひさし
    /* kei = ホンダ N-BOX（3 代目 JF5・2023〜）全長 3395・全幅 1475・全高 1790・軸距 2520・155/65R14（外径 0.56m）。四角い背の高い箱・短いボンネット・後席は両側スライドドア */
    kei: { L: 3.395, W: 1.475, rcF: 0.36, rcR: 0.22, nF: 3.4, nR: 4, endF: 0.7, endR: 0.82, trimFr: 0.17, kei: 1,
      yb: [[-1.7, 0.3], [-1.42, 0.17], [-1.0, 0.15], [1.0, 0.15], [1.42, 0.17], [1.7, 0.3]],
      top: [[-1.7, 0.86], [-1.67, 0.9], [-1.5, 0.96], [-0.5, 1.03], [0.75, 1.03], [1.14, 1.0], [1.42, 0.95], [1.63, 0.91], [1.7, 0.85]], topR: { 1: 0.03, 2: 0.1, 4: 0.12, 5: 0.15, 6: 0.12, 7: 0.06 },
      crown: 0.045, wheels: { style: "cap", zf: 1.26, zr: -1.26, r: 0.28, tw: 0.155 },
      gh: { z1: -1.68, zr2: -1.6, zr1: 0.86, z0: 1.14, yRoof: 1.79, roofR: { 1: 0.05, 2: 0.08 }, tumble: 0.04, taperF: 0.97, taperR: 0.99, crownR: 0.015,
            win: [[0.08, 0.06, 1.06, 0.84], [-0.78, -0.78, -0.04, -0.04], [-1.56, -1.52, -0.86, -0.86]], seams: [1.08, 0.0, -0.82], handles: [0.36, -0.12] },
      fx: [ { at: "F", k: "dark", x: 0.47, y: 0.74, w: 0.12, h: 0.12, r: 0.12, seg: 4, m: 1 }, { at: "F", k: "lamp", x: 0.47, y: 0.74, w: 0.105, h: 0.105, r: 0.105, seg: 4, m: 1 },     // v94c: 外側の丸い LED の輪の前照灯
            { at: "F", k: "dark", x: 0.47, y: 0.74, w: 0.07, h: 0.07, r: 0.07, seg: 4, m: 1, o: 1.8 }, { at: "F", k: "lamp", x: 0.47, y: 0.74, w: 0.04, h: 0.026, r: 0.026, seg: 3, m: 1, o: 2.1 },
            { at: "F", k: "dark", x: 0, y: 0.82, w: 0.4, h: 0.014, r: 0.007 }, { at: "F", k: "chrome", x: 0, y: 0.745, w: 0.36, h: 0.007, r: 0.0035, o: 1.3 },      // v94d: 灯火をつなぐ細い上のグリル               // 灯火のあいだは車体色の板とメッキの棒
            { at: "F", k: "dark", x: 0, y: 0.68, w: 0.26, h: 0.012, r: 0.006 },                           // 細いグリルの溝
            { at: "F", k: "dark", x: 0, y: 0.36, w: 0.32, h: 0.03, r: 0.015 },
            { at: "F", k: "plate", x: 0, y: 0.52, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "plate", x: 0, y: 0.6, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "dark", x: 0, y: 0.34, w: 0.48, h: 0.025, r: 0.012 } ],
      extra: (B, q) => { for(const s of [1, -1]){ B.box("tail", 0.08, 0.34, 0.03, s * 0.5, 0.98, -1.686); B.box("tail", 0.08, 0.3, 0.03, s * 0.5, 1.3, -1.664); if(q >= 1) B.box("amber", 0.061, 0.06, 0.031, s * 0.5, 0.92, -1.687); } } },     // v94c: 尾灯は D ピラーの内側（車体の角から出ない）
    /* kei2 = スズキ アルト（9 代目 HA37S・2021〜）全長 3395・全幅 1475・全高 1525・軸距 2460・155/65R14。丸みのある箱・丸い前照灯 */
    kei2: { L: 3.395, W: 1.475, rcF: 0.36, rcR: 0.2, nF: 2.8, nR: 3.4, endF: 0.66, endR: 0.84, trimFr: 0.08, kei: 1,
      yb: [[-1.7, 0.3], [-1.38, 0.17], [-1.0, 0.15], [1.0, 0.15], [1.38, 0.17], [1.7, 0.3]],
      top: [[-1.7, 0.76], [-1.64, 0.82], [-1.4, 0.87], [-0.5, 0.88], [0.65, 0.86], [0.86, 0.85], [1.4, 0.79], [1.6, 0.75], [1.7, 0.69]], topR: { 1: 0.05, 2: 0.2, 4: 0.2, 5: 0.3, 6: 0.15, 7: 0.1 },
      crown: 0.035, wheels: { style: "cap", zf: 1.23, zr: -1.23, r: 0.28, tw: 0.155 },
      gh: { z1: -1.66, zr2: -1.12, zr1: 0.02, z0: 0.9, yRoof: 1.46, roofR: { 1: 0.14, 2: 0.45 }, tumble: 0.12, taperF: 0.93, taperR: 0.92, crownR: 0.03,
            win: [[0.05, 0.0, 0.84, 0.2], [-1.06, -1.0, -0.08, -0.1], [-1.42, -1.1, -1.14, -1.04]], seams: [0.87, -0.05, -1.09], handles: [0.3, -0.56] },      // v94c: 低く（1.46m）・フロントガラスを寝かせる
      fx: [ { at: "F", k: "dark", x: 0.5, y: 0.645, w: 0.14, h: 0.075, r: 0.07, m: 1 }, { at: "F", k: "lamp", x: 0.5, y: 0.647, w: 0.095, h: 0.05, r: 0.05, m: 1 },                  // 丸みのある前照灯
            { at: "F", k: "dark", x: 0, y: 0.615, w: 0.2, h: 0.03, r: 0.015 },
            { at: "F", k: "dark", x: 0, y: 0.39, w: 0.26, h: 0.022, r: 0.011 },      // v94d: 車体色のバンパーに細いグリル
            { at: "F", k: "plate", x: 0, y: 0.52, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "tail", x: 0.6, y: 0.83, w: 0.06, h: 0.1, r: 0.03, m: 1 }, { at: "R", k: "plate", x: 0, y: 0.56, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "dark", x: 0, y: 0.34, w: 0.4, h: 0.02, r: 0.01 } ] },
    /* minivan = トヨタ ノア（4 代目 90 系・2022〜）全長 4695・全幅 1730・全高 1895・軸距 2850・205/60R16（外径 0.65m）。背の高い箱・大きなグリル・両側スライドドア・縦長の尾灯 */
    minivan: { L: 4.695, W: 1.73, rcF: 0.34, rcR: 0.3, nF: 3.6, nR: 4, endF: 0.74, endR: 0.82, trimFr: 0.17,
      yb: [[-2.35, 0.34], [-1.98, 0.2], [-1.5, 0.17], [1.5, 0.17], [2.0, 0.2], [2.35, 0.34]],
      top: [[-2.35, 1.04], [-2.33, 1.1], [-2.0, 1.11], [-0.8, 1.1], [0.95, 1.1], [1.3, 1.1], [1.95, 1.1], [2.3, 1.09], [2.35, 1.06]], topR: { 1: 0.03, 2: 0.12, 4: 0.15, 5: 0.15, 6: 0.08, 7: 0.03 },
      crown: 0.025, wheels: { zf: 1.42, zr: -1.43, r: 0.325, tw: 0.205 },
      gh: { z1: -2.33, zr2: -2.26, zr1: 0.58, z0: 1.52, yRoof: 1.95, roofR: { 1: 0.06, 2: 0.4 }, tumble: 0.06, taperF: 0.92, taperR: 0.97, crownR: 0.02,
            win: [[0.18, 0.32, 1.3, 0.84], [-0.92, -0.88, 0.08, 0.1], [-2.08, -2.02, -1.0, -0.96]], seams: [1.32, 0.12, -0.96], handles: [0.56, 0.02] },      // v94d: 背を高く・ボンネットを短く
      fx: [ { at: "F", k: "chrome", x: 0, y: 0.68, w: 0.46, h: 0.27, r: 0.06, o: 0.7 },                          // v94b: 全面の大きなグリル（メッキの枠・黒い格子）
            { at: "F", k: "dark", x: 0, y: 0.68, w: 0.43, h: 0.245, r: 0.05 },
            ...[0.47, 0.54, 0.61, 0.68, 0.75, 0.82, 0.89].map((y) => ({ at: "F", k: "bar", x: 0, y, w: 0.42, h: 0.008, r: 0.003 })),      // v94c: 黒地にメッキの格子
            ...[-0.3, -0.15, 0.15, 0.3].map((x) => ({ at: "F", k: "bar", x, y: 0.68, w: 0.007, h: 0.23, r: 0.003 })),
            { at: "F", k: "dark", x: 0.64, y: 1.0, w: 0.2, h: 0.022, r: 0.01, sh: 0.2, m: 1 }, { at: "F", k: "lamp", x: 0.645, y: 1.0, w: 0.18, h: 0.008, r: 0.004, sh: 0.2, m: 1 },       // v94c: 上の細い昼間灯
            { at: "F", k: "dark", x: 0.66, y: 0.86, w: 0.13, h: 0.05, r: 0.015, m: 1 }, { at: "F", k: "lamp", x: 0.66, y: 0.86, w: 0.05, h: 0.03, r: 0.012, m: 1, o: 1.6 }, { at: "F", k: "lamp", x: 0.56, y: 0.86, w: 0.03, h: 0.025, r: 0.01, m: 1, o: 1.6 },      // その下の本当の前照灯
            { at: "F", k: "trim", x: 0.7, y: 0.42, w: 0.12, h: 0.12, r: 0.03, m: 1 },
            { at: "F", k: "plate", x: 0, y: 0.56, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "tail", x: 0.72, y: 0.9, w: 0.05, h: 0.17, r: 0.02, m: 1 }, { at: "R", k: "plate", x: 0, y: 0.74, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "dark", x: 0, y: 0.38, w: 0.62, h: 0.05, r: 0.02 } ],
      extra: (B, q, P) => { if(q >= 1) for(const sg of [1, -1]){ const z = -1.5; B.box("dark", 0.014, 0.028, 1.08, sg * (P.hw(z) * 0.996 + 0.006), 1.06, z); }
        for(const s of [1, -1]) B.box("tail", 0.06, 0.5, 0.03, s * 0.6, 1.33, -2.335); } },      // v94d: D ピラーの縦長の尾灯     // v94b: スライドドアのレール
    /* suv = トヨタ RAV4（5 代目 XA50・2019〜）全長 4600・全幅 1855・全高 1690・軸距 2690・225/60R18（外径 0.73m）。角ばった形・八角形の大きなグリル・黒い樹脂のフェンダー */
    suv: { L: 4.6, W: 1.855, rcF: 0.52, rcR: 0.4, nF: 3.2, nR: 3.2, endF: 0.64, endR: 0.74, trimFr: 0.3,
      yb: [[-2.3, 0.46], [-1.9, 0.29], [-1.5, 0.22], [1.5, 0.22], [1.95, 0.3], [2.3, 0.44]],
      top: [[-2.3, 1.12], [-2.25, 1.19], [-1.9, 1.21], [-1.2, 1.15], [-0.5, 1.13], [0.9, 1.1], [1.15, 1.1], [1.9, 1.07], [2.22, 1.04], [2.3, 0.94]], topR: { 1: 0.04, 2: 0.12, 3: 0.2, 5: 0.12, 6: 0.12, 7: 0.08, 8: 0.05 },
      crown: 0.035, wheels: { zf: 1.28, zr: -1.41, r: 0.365, tw: 0.225 },
      gh: { z1: -2.18, zr2: -1.86, zr1: 0.3, z0: 1.15, yRoof: 1.69, roofR: { 1: 0.14, 2: 0.24 }, tumble: 0.1, taperF: 0.95, taperR: 0.95, crownR: 0.02,
            win: [[0.05, 0.08, 0.95, 0.46], [-1.26, -1.08, -0.05, -0.1], [-1.84, -1.6, -1.32, -1.14]], seams: [0.97, -0.04, -1.28], handles: [0.36, -0.76] },      // v94d: C ピラーで上がる窓・太い D ピラー
      fx: [ { at: "F", k: "dark", x: 0.64, y: 0.95, w: 0.21, h: 0.05, r: 0.02, sh: 0.45, seg: 1, m: 1 }, { at: "F", k: "lamp", x: 0.62, y: 0.975, w: 0.17, h: 0.008, r: 0.004, sh: 0.45, m: 1 },      // v94c: C の字の前照灯（上の線・外の縦・下の線）
            { at: "F", k: "lamp", x: 0.79, y: 0.95, w: 0.01, h: 0.03, r: 0.005, m: 1 }, { at: "F", k: "lamp", x: 0.67, y: 0.925, w: 0.11, h: 0.007, r: 0.0035, sh: 0.45, m: 1 }, { at: "F", k: "lamp", x: 0.6, y: 0.95, w: 0.04, h: 0.016, r: 0.008, m: 1, o: 1.7 },
            { at: "F", k: "dark", x: 0, y: 0.94, w: 0.36, h: 0.035, r: 0.015, seg: 1 },
            { at: "F", k: "trim", x: 0, y: 0.62, w: 0.52, h: 0.24, r: 0.13, seg: 1 },                   // 八角形の大きなグリル（角を落とした形）
            { at: "F", k: "dark", x: 0, y: 0.62, w: 0.48, h: 0.21, r: 0.11, seg: 1, o: 1.2 },
            ...[0.48, 0.55, 0.62, 0.69, 0.76].map((y) => ({ at: "F", k: "trim", x: 0, y, w: 0.42, h: 0.008, r: 0.003, o: 1.4 })),
            { at: "F", k: "trim", x: 0.68, y: 0.5, w: 0.12, h: 0.1, r: 0.04, seg: 1, m: 1 },
            { at: "F", k: "plate", x: 0, y: 0.6, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "dark", x: 0.66, y: 1.0, w: 0.17, h: 0.06, r: 0.015, sh: -0.25, m: 1 }, { at: "R", k: "tail", x: 0.66, y: 1.045, w: 0.15, h: 0.01, r: 0.005, sh: -0.25, m: 1 }, { at: "R", k: "tail", x: 0.66, y: 0.955, w: 0.15, h: 0.01, r: 0.005, sh: -0.25, m: 1 }, { at: "R", k: "tail", x: 0.52, y: 1.0, w: 0.012, h: 0.05, r: 0.006, m: 1 }, { at: "R", k: "dark", x: 0, y: 1.0, w: 0.5, h: 0.022, r: 0.008 }, { at: "R", k: "tail", x: 0, y: 1.0, w: 0.48, h: 0.006, r: 0.003, o: 1.6 },      // v94d: 尾灯をつなぐ線      // v94c: C の字の尾灯 { at: "R", k: "plate", x: 0, y: 0.8, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "trim", x: 0, y: 0.48, w: 0.82, h: 0.1, r: 0.02 } ],
      extra: (B, q, P) => {       // v94b: 黒い樹脂の角ばったフェンダー・屋根のレール
        const W = Veh.SPEC.suv.wheels; for(const z of [W.zf, W.zr]) for(const sg of [1, -1]) archTrim(B, "trim", sg * (P.hw(z) * 0.99 + 0.03), sg, W.r, z, W.r + 0.06, W.r + 0.16, B.hi ? 16 : q >= 1 ? 6 : 3);
        for(const sg of [1, -1]) B.box("trim", 0.03, 0.16, 2.0, sg * (P.hw(0) * 0.985 + 0.012), 0.35, 0.0);      // v94c: 下の黒い樹脂（厚さ 8cm ほど）
        if(q >= 1) for(const sg of [1, -1]){ B.box("trim", 0.045, 0.035, 1.7, sg * 0.6, 1.705, -0.55); for(const z of [0.25, -1.35]) B.box("trim", 0.05, 0.03, 0.1, sg * 0.6, 1.685, z); } } },
    /* van = トヨタ ハイエース バン（5 代目 200 系・標準ボディ・標準ルーフ）全長 4695・全幅 1695・全高 1980・軸距 2570・195/80R15（外径 0.69m）。短い鼻のキャブ・ほぼ垂直の前面 */
    van: { L: 4.695, W: 1.695, rcF: 0.34, rcR: 0.1, nF: 3.6, nR: 5, endF: 0.76, endR: 0.94, trimFr: 0.16,
      yb: [[-2.35, 0.42], [-1.95, 0.25], [-1.5, 0.21], [1.2, 0.21], [1.8, 0.25], [2.35, 0.36]],
      top: [[-2.35, 1.04], [-2.33, 1.1], [-2.0, 1.11], [-0.8, 1.1], [1.4, 1.08], [1.95, 1.05], [2.2, 0.96], [2.32, 0.9], [2.35, 0.84]], topR: { 1: 0.02, 2: 0.08, 4: 0.15, 5: 0.15, 6: 0.1, 7: 0.05 },
      crown: 0.025, wheels: { style: "steel", zf: 1.43, zr: -1.14, r: 0.345, tw: 0.195 },
      gh: { z1: -2.34, zr2: -2.24, zr1: 1.4, z0: 1.95, yRoof: 1.98, roofR: { 1: 0.05, 2: 0.14 }, tumble: 0.035, taperF: 0.95, taperR: 0.99, crownR: 0.02,
            win: [[1.06, 1.14, 1.86, 1.56], [-0.12, -0.12, 0.88, 0.88], [-1.92, -1.92, -0.22, -0.22]], seams: [1.92, 0.96, -0.2], handles: [1.5, 0.82] },      // v94c: 短く寝た鼻（約 40cm）・後ろの窓は濃い色
      fx: [ { at: "F", k: "dark", x: 0, y: 0.76, w: 0.8, h: 0.05, r: 0.02 },                               // v94c: 前照灯まで回り込む 1 本の黒いグリル
            { at: "F", k: "lamp", x: 0.66, y: 0.765, w: 0.15, h: 0.036, r: 0.016, sh: 0.15, m: 1, o: 1.6 }, { at: "F", k: "amber", x: 0.83, y: 0.765, w: 0.03, h: 0.03, r: 0.01, m: 1, o: 1.6 },      // v94d: 角へ回り込む前照灯
            { at: "F", k: "trim", x: 0, y: 0.46, w: 0.84, h: 0.1, r: 0.03 },                               // 黒いバンパー
            { at: "F", k: "plate", x: 0, y: 0.6, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "tail", x: 0.765, y: 0.86, w: 0.05, h: 0.26, r: 0.015, m: 1 }, { at: "R", k: "amber", x: 0.765, y: 0.62, w: 0.05, h: 0.04, r: 0.01, m: 1 }, { at: "R", k: "plate", x: 0, y: 0.72, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "trim", x: 0, y: 0.43, w: 0.82, h: 0.05, r: 0.01 } ],
      extra: (B, q, P) => { if(q >= 1) for(const sg of [1, -1]){ const z = -1.05; B.box("dark", 0.01, 0.02, 1.7, sg * (P.hw(z) * 0.996 + 0.004), 1.02, z); } } },     // v94c: スライドドアのレール
    /* taxi = トヨタ JPN TAXI（2017〜）全長 4400・全幅 1695・全高 1750・軸距 2750・185/60R15（外径 0.60m）。背の高い屋根・丸い LED 前照灯・六角形の大きなグリル・左後ろはスライドドア・屋根の行灯 */
    taxi: { L: 4.4, W: 1.695, rcF: 0.5, rcR: 0.3, nF: 2.8, nR: 3.6, endF: 0.62, endR: 0.82, trimFr: 0.2, trimK: "gloss",
      yb: [[-2.2, 0.34], [-1.82, 0.2], [-1.4, 0.17], [1.4, 0.17], [1.82, 0.2], [2.2, 0.32]],
      top: [[-2.2, 1.04], [-2.18, 1.08], [-1.85, 1.09], [-0.6, 1.07], [0.85, 1.05], [1.32, 1.03], [1.8, 0.93], [2.12, 0.86], [2.2, 0.79]], topR: { 1: 0.04, 2: 0.15, 4: 0.15, 5: 0.25, 6: 0.15, 7: 0.08 },
      crown: 0.025, wheels: { style: "cap", zf: 1.375, zr: -1.375, r: 0.3, tw: 0.185 },
      gh: { z1: -2.19, zr2: -2.08, zr1: 0.42, z0: 1.32, yRoof: 1.76, roofR: { 1: 0.18, 2: 0.45 }, tumble: 0.1, taperF: 0.93, taperR: 0.98, crownR: 0.05,
            win: [[0.1, 0.2, 1.22, 0.58], [-1.04, -1.0, -0.02, 0.0], [-2.02, -1.96, -1.14, -1.1]], seams: [1.22, 0.02, -1.1], handles: [0.48, -0.94] },      // v94c: ボンネットを 20% 短く・急に。A ピラーは細く
      fx: [ { at: "F", k: "chrome", x: 0, y: 0.6, w: 0.37, h: 0.17, r: 0.1, seg: 1, o: 0.7 },                 // v94b: メッキの縁の六角形のグリル
            { at: "F", k: "dark", x: 0, y: 0.6, w: 0.34, h: 0.15, r: 0.09, seg: 1 },
            ...[0.52, 0.58, 0.64, 0.7].map((y) => ({ at: "F", k: "trim", x: 0, y, w: 0.3, h: 0.006, r: 0.003, o: 1.3 })),
            { at: "F", k: "chrome", x: 0, y: 0.78, w: 0.36, h: 0.01, r: 0.005 },
            { at: "F", k: "gloss", x: 0.6, y: 0.75, w: 0.16, h: 0.095, r: 0.09, m: 1 },                  // v94c: 黒いケースに大きな丸い前照灯
            { at: "F", k: "lamp", x: 0.6, y: 0.75, w: 0.078, h: 0.078, r: 0.078, seg: 4, m: 1, o: 1.6 },
            { at: "F", k: "amber", x: 0.71, y: 0.75, w: 0.018, h: 0.04, r: 0.009, m: 1, o: 1.6 },
            { at: "F", k: "plate", x: 0, y: 0.47, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "tail", x: 0.7, y: 1.06, w: 0.05, h: 0.2, r: 0.025, m: 1 }, { at: "R", k: "plate", x: 0, y: 0.72, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "dark", x: 0, y: 0.38, w: 0.6, h: 0.05, r: 0.02 } ],
      extra: (B, q) => {       // v94b: 屋根の行灯（あんどん）: 台・上へすぼまる灯の箱・屋根形のふた
        B.box("dark", 0.36, 0.04, 0.14, 0, 1.8, 0.0); B.box("andon", 0.4, 0.13, 0.12, 0, 1.885, 0.0); B.box("andon", 0.32, 0.06, 0.1, 0, 1.975, 0.0); B.rbox("white", 0.34, 0.03, 0.13, 0.012, 0, 2.015, 0.0);
        if(q >= 1) for(const s of [1, -1]) B.box("red", 0.22, 0.05, 0.004, 0, 1.88, s * 0.061);
        if(q >= 1) for(const sg of [1, -1]) B.box("chrome", 0.012, 0.014, 3.05, sg * 0.775, 1.085, -0.45); } },      // v94d: 窓の下のメッキの線

    /* taxi2 = トヨタ クラウン コンフォート（1995〜2017。今も岡山の街で走っている）全長 4695・全幅 1695・全高 1525・軸距 2680。箱形の 3 ボックス・角形の前照灯・フェンダーミラー */
    taxi2: { L: 4.6, W: 1.695, rcF: 0.12, rcR: 0.14, nF: 5, nR: 5, endF: 0.9, endR: 0.9, trimFr: 0.15,
      yb: [[-2.3, 0.34], [-1.95, 0.22], [-1.4, 0.18], [1.4, 0.18], [1.95, 0.22], [2.3, 0.32]],
      top: [[-2.3, 0.88], [-2.27, 0.94], [-2.0, 0.955], [-1.2, 0.95], [0.9, 0.93], [1.2, 0.925], [2.15, 0.885], [2.28, 0.87], [2.3, 0.8]], topR: { 1: 0.02, 2: 0.06, 4: 0.1, 5: 0.12, 6: 0.04, 7: 0.02 },
      crown: 0.02, wheels: { style: "cap", zf: 1.33, zr: -1.35, r: 0.31, tw: 0.195 },
      gh: { z1: -1.26, zr2: -0.78, zr1: 0.26, z0: 0.96, yRoof: 1.5, roofR: { 1: 0.12, 2: 0.18 }, tumble: 0.12, taperF: 0.92, taperR: 0.92, crownR: 0.02,
            win: [[0.08, 0.14, 0.9, 0.5], [-1.0, -0.74, -0.04, -0.1]], seams: [0.93, -0.03, -1.06], handles: [0.36, -0.56] },
      fx: [ { at: "F", k: "chrome", x: 0.57, y: 0.715, w: 0.15, h: 0.075, r: 0.006, m: 1, o: 0.7 }, { at: "F", k: "lamp", x: 0.57, y: 0.715, w: 0.135, h: 0.062, r: 0.004, m: 1 },     // v94b: 角形の前照灯
            { at: "F", k: "amber", x: 0.76, y: 0.715, w: 0.03, h: 0.06, r: 0.004, m: 1 },
            { at: "F", k: "chrome", x: 0, y: 0.715, w: 0.36, h: 0.075, r: 0.006, o: 0.7 },                      // メッキのグリル（横桟）
            { at: "F", k: "dark", x: 0, y: 0.715, w: 0.34, h: 0.062, r: 0.004 },
            ...[0.69, 0.715, 0.74].map((y) => ({ at: "F", k: "chrome", x: 0, y, w: 0.33, h: 0.005, r: 0.002 })),
            { at: "F", k: "chrome", x: 0, y: 0.52, w: 0.82, h: 0.02, r: 0.006 },
            { at: "F", k: "plate", x: 0, y: 0.5, w: 0.165, h: 0.083, r: 0.008 },
            { at: "R", k: "tail", x: 0.6, y: 0.82, w: 0.2, h: 0.055, r: 0.008, m: 1 }, { at: "R", k: "plate", x: 0, y: 0.66, w: 0.165, h: 0.083, r: 0.008 } ],
      mir: { fender: 1, z: 1.62 },
      extra: (B, q) => { B.rbox("white", 0.46, 0.17, 0.24, 0.05, 0, 1.585, -0.2); B.box("green2", 1.705, 0.03, 3.0, 0, 0.64, -0.2);      // v94c: 細い緑の帯・メッキの横長のバンパー
        for(const s of [1, -1]){ B.rbox("chrome", 1.62, 0.09, 0.12, 0.03, 0, 0.42, s * 2.29); B.box("trim", 1.5, 0.03, 0.02, 0, 0.42, s * 2.352); } } },

    /* v94: keitruck = スズキ キャリイ（11 代目 DA16T・2013〜）全長 3395・全幅 1475・全高 1765・軸距 1905。平らな前面・角形の前照灯・横桟のグリル */
    keitruck: { L: 1.7, zo: 0.85, W: 1.475, rcF: 0.2, rcR: 0.08, nF: 3, nR: 3, endF: 0.72, endR: 1.0, trimFr: 0.2, kei: 1,
      yb: [[-0.85, 0.34], [-0.4, 0.3], [0.4, 0.3], [0.85, 0.34]],
      top: [[-0.85, 1.0], [0.0, 1.02], [0.8, 1.0], [0.85, 0.94]], topR: { 1: 0.2, 2: 0.05 },
      crown: 0.03, wheels: { style: "steel", zf: 0.15, r: 0.27, tw: 0.165 },
      gh: { z1: -0.8, zr2: -0.76, zr1: 0.64, z0: 0.8, yRoof: 1.66, roofR: { 1: 0.08, 2: 0.06 }, tumble: 0.06, taperF: 0.97, taperR: 1.0, crownR: 0.02,      // v94c: キャブを 8% 低く
            win: [[-0.5, -0.47, 0.76, 0.6]], seams: [0.76, -0.58], handles: [0.3] },
      mir: { z: 0.66, y: 1.22, dx: 0.1, mid: 1 },
      fx: [ { at: "F", k: "dark", x: 0.54, y: 0.66, w: 0.13, h: 0.07, r: 0.01, m: 1 }, { at: "F", k: "lamp", x: 0.53, y: 0.66, w: 0.105, h: 0.05, r: 0.008, m: 1, o: 1.6 }, { at: "F", k: "amber", x: 0.655, y: 0.66, w: 0.022, h: 0.05, r: 0.005, m: 1, o: 1.6 },      // v94c: バンパーの上の角の前照灯
            { at: "F", k: "dark", x: 0, y: 0.66, w: 0.2, h: 0.045, r: 0.008 }, { at: "F", k: "chrome", x: 0, y: 0.665, w: 0.18, h: 0.008, r: 0.004, o: 1.5 }, { at: "F", k: "amber", x: 0.5, y: 0.585, w: 0.06, h: 0.016, r: 0.006, m: 1 },      // v94d: 小さなグリルと方向指示器       // 黒いグリルとメッキの棒
            { at: "F", k: "trim", x: 0, y: 0.48, w: 0.73, h: 0.1, r: 0.012 }, { at: "F", k: "plate", x: 0, y: 0.47, w: 0.165, h: 0.083, r: 0.008 } ],
      extra: (B, q) => {
        const xs = 0.74; for(const sg of [1, -1]) wheelAt(B, q, -0.95, xs, 0.27, 0.165, sg, false);
        B.box("paint", 1.46, 0.08, 1.7, 0, 0.74, -0.87);                                   // 荷台の床
        for(const s of [1, -1]){ B.box("paint", 0.04, 0.36, 1.7, s * 0.71, 0.96, -0.87);     // 側のあおり（v94b: 高く・上のふちと横の筋）
          B.box("gray", 0.06, 0.03, 1.72, s * 0.71, 1.15, -0.87); if(q >= 1) for(const y of [0.88, 1.02]) B.box("paint", 0.05, 0.02, 1.66, s * 0.715, y, -0.87); }
        B.box("paint", 1.46, 0.36, 0.04, 0, 0.96, -1.695); B.box("gray", 1.48, 0.03, 0.06, 0, 1.15, -1.695);   // あおり（後ろ）
        if(q >= 1){ for(const x of [-0.5, 0, 0.5]) B.box("gray", 0.09, 0.05, 0.05, x, 0.8, -1.72); for(const s of [1, -1]) for(const z of [-0.3, -1.4]) B.box("gray", 0.05, 0.05, 0.09, s * 0.735, 0.8, z); }      // v94c: あおりの蝶番
        B.box("gray", 1.44, 0.5, 0.05, 0, 1.03, -0.03); if(q >= 1) for(let k = -3; k <= 3; k++) B.box("gray", 0.02, 0.36, 0.06, k * 0.2, 1.42, -0.03);   // 鳥居（キャブの後ろの柵）
        B.box("trim", 1.2, 0.22, 1.6, 0, 0.58, -0.9);                                      // 荷台の下（フレーム）
        B.box("dark", 1.4, 0.08, 0.08, 0, 0.44, -1.72);
        for(const s of [1, -1]) B.box("tail", 0.1, 0.14, 0.03, s * 0.64, 0.6, -1.705);
        B.box("plateK", 0.33, 0.17, 0.02, 0, 0.56, -1.72); } },
    /* v94: truck = いすゞ エルフ（7 代目・ワイドキャブ・2t 箱車）。前面の下の角に縦長の前照灯・中央に黒いグリルとメッキの横桟 */
    truck: { L: 1.7, zo: 2.25, W: 1.9, rcF: 0.26, rcR: 0.08, nF: 3.6, nR: 3, endF: 0.8, endR: 1.0, trimFr: 0.12,
      yb: [[-0.85, 0.56], [0, 0.5], [0.85, 0.46]],
      top: [[-0.85, 1.35], [0.0, 1.35], [0.8, 1.34], [0.85, 1.3]], topR: { 1: 0.1, 2: 0.03 },
      crown: 0.03, wheels: { style: "steel", zf: 0.3, r: 0.38, tw: 0.205 },
      gh: { z1: -0.82, zr2: -0.78, zr1: 0.62, z0: 0.835, yRoof: 2.2, roofR: { 1: 0.1, 2: 0.12 }, tumble: 0.1, taperF: 0.96, taperR: 1.0, crownR: 0.02,
            win: [[-0.5, -0.45, 0.72, 0.6]], seams: [0.78, -0.58], handles: [0.3] },
      mir: { z: 0.66, y: 1.7, dx: 0.24, big: 1 },
      fx: [ { at: "F", k: "dark", x: 0, y: 0.800, w: 0.6, h: 0.17, r: 0.07, seg: 1 }, ...[0.740, 0.800, 0.860].map((y) => ({ at: "F", k: "trim", x: 0, y, w: 0.52, h: 0.007, r: 0.003 })), { at: "F", k: "chrome", x: 0, y: 0.960, w: 0.42, h: 0.008, r: 0.003 },      // v94b: 大きな黒いグリル
            { at: "F", k: "dark", x: 0.74, y: 0.935, w: 0.19, h: 0.085, r: 0.025, sh: 0.8, m: 1 }, { at: "F", k: "lamp", x: 0.755, y: 0.94, w: 0.15, h: 0.055, r: 0.015, sh: 0.8, m: 1, o: 1.6 },      // v94c: 背の高い斜めの前照灯 { at: "F", k: "amber", x: 0.86, y: 0.865, w: 0.05, h: 0.016, r: 0.006, m: 1 },      // ななめに上がって角へ回り込む前照灯
            { at: "F", k: "trim", x: 0, y: 0.580, w: 0.95, h: 0.09, r: 0.03 }, { at: "F", k: "lamp", x: 0.74, y: 0.580, w: 0.05, h: 0.022, r: 0.01, m: 1 }, { at: "F", k: "plate", x: 0, y: 0.600, w: 0.165, h: 0.083, r: 0.008 } ],      // 黒いバンパーと霧灯
      extra: (B, q) => {
        const xs = 0.95; for(const sg of [1, -1]) wheelAt(B, q, -1.95, xs, 0.38, 0.205, sg, true);
        B.rbox("box", 1.86, 2.05, 4.45, 0.05, 0, 1.98, -0.9);                              // 荷箱（アルミ）
        boxFrame(B, q, 0.93, 0.955, 3.005, -3.125, 1.325);
        B.box("blue", 1.892, 0.22, 4.4, 0, 1.45, -0.9);                                    // 荷箱の帯
        B.box("trim", 1.0, 0.26, 5.6, 0, 0.62, -0.4);                                      // フレーム
        B.box("dark", 1.8, 0.14, 0.12, 0, 0.5, -3.12);                                     // 後ろのバンパー
        for(const s of [1, -1]) B.box("tail", 0.12, 0.2, 0.03, s * 0.82, 0.8, -3.12);
        B.box("plate", 0.33, 0.17, 0.02, 0, 0.78, -3.13);
        B.box("dark", 0.012, 1.9, 0.02, 0, 1.98, -3.125);                                  // 観音開きの扉の合わせ目
        for(const s of [1, -1]) B.box("dark", 0.02, 1.9, 0.012, s * 0.0, 1.98, -3.125); } },
    /* v94: truck4 = 日野 レンジャー（6 代目・標準キャブ・4t 箱車）。大きなメッキのグリル・両側の細い前照灯 */
    truck4: { L: 2.0, zo: 3.2, W: 2.2, rcF: 0.32, rcR: 0.08, nF: 3, nR: 3, endF: 0.78, endR: 1.0, trimFr: 0.12,
      yb: [[-1, 0.66], [0, 0.58], [1, 0.52]],
      top: [[-1, 1.84], [0.0, 1.84], [0.95, 1.83], [1, 1.79]], topR: { 1: 0.1, 2: 0.03 },
      crown: 0.03, wheels: { style: "steel", zf: 0.1, r: 0.5, tw: 0.245 },
      gh: { z1: -0.96, zr2: -0.92, zr1: 0.7, z0: 0.94, yRoof: 3.2, roofR: { 1: 0.1, 2: 0.12 }, tumble: 0.1, taperF: 0.96, taperR: 1.0, crownR: 0.02,
            win: [[-0.55, -0.5, 0.8, 0.76]], seams: [0.86, -0.64], handles: [0.3] },
      mir: { z: 0.8, y: 2.2, dx: 0.28, big: 1 },
      fx: [ { at: "F", k: "chrome", x: 0, y: 1.38, w: 0.8, h: 0.3, r: 0.04, o: 0.7 }, { at: "F", k: "dark", x: 0, y: 1.38, w: 0.76, h: 0.27, r: 0.03 },      // v94c: 大きな黒とメッキのグリル
            ...[1.17, 1.27, 1.37, 1.47, 1.57].map((y) => ({ at: "F", k: "chrome", x: 0, y, w: 0.74, h: 0.016, r: 0.005, o: 1.3 })),
            { at: "F", k: "dark", x: 0.78, y: 0.98, w: 0.2, h: 0.07, r: 0.02, sh: -0.6, m: 1 }, { at: "F", k: "lamp", x: 0.79, y: 0.985, w: 0.17, h: 0.042, r: 0.015, sh: -0.6, m: 1, o: 1.6 }, { at: "F", k: "amber", x: 0.92, y: 1.05, w: 0.04, h: 0.025, r: 0.008, m: 1, o: 1.6 },      // 外へはね上がる前照灯
            { at: "F", k: "trim", x: 0, y: 0.66, w: 1.05, h: 0.1, r: 0.02 }, { at: "F", k: "plate", x: 0, y: 0.66, w: 0.165, h: 0.083, r: 0.008 } ],
      extra: (B, q) => {
        const xs = 1.09; for(const sg of [1, -1]) wheelAt(B, q, -2.35, xs, 0.5, 0.245, sg, true);
        B.box("paint", 2.0, 0.07, 0.26, 0, 3.12, 3.98, 0, 0.12); B.box("dark", 1.96, 0.02, 0.22, 0, 3.08, 3.99, 0, 0.12);                                 // v94c: 日よけ（フロントガラスの上）
        for(const sg of [1, -1]) for(const [y, d] of [[0.5, 0.0], [0.86, -0.04]]) B.box("dark", 0.26, 0.04, 0.5, sg * (1.0 + d), y, 3.62);      // 乗り降りのステップ
        B.rbox("box", 2.14, 2.5, 6.4, 0.06, 0, 2.4, -1.0);
        boxFrame(B, q, 1.07, 1.15, 3.65, -4.2, 2.2);
        B.box("blue", 2.172, 0.26, 6.35, 0, 1.78, -1.0);
        B.box("trim", 1.1, 0.3, 7.6, 0, 0.72, -0.4);
        B.box("dark", 2.0, 0.16, 0.14, 0, 0.58, -4.22);
        for(const s of [1, -1]) B.box("tail", 0.14, 0.22, 0.03, s * 0.95, 0.95, -4.22);
        B.box("plate", 0.33, 0.17, 0.02, 0, 0.9, -4.23);
        B.box("dark", 0.012, 2.3, 0.02, 0, 2.4, -4.205); } },

    // 自分で運転する 2t トラックのキャブ・フレーム・車輪・灯火（荷箱は街のプログラムが模様つきで別に作る）。前軸 z=1.45・後軸 z=-1.9（軸距 3.35m）・全幅 1.88m
    /* v94: truckP = いすゞ エルフ（7 代目・ワイドキャブ）と同じ顔（自分で運転するトラック） */
    truckP: { L: 1.7, zo: 1.95, W: 1.88, rcF: 0.26, rcR: 0.08, nF: 3.6, nR: 3, endF: 0.8, endR: 1.0, trimFr: 0.12, noBox: 1,
      yb: [[-0.85, 0.56], [0, 0.5], [0.85, 0.46]],
      top: [[-0.85, 1.5], [0.0, 1.5], [0.8, 1.49], [0.85, 1.45]], topR: { 1: 0.1, 2: 0.03 },
      crown: 0.03, wheels: { style: "steel", zf: -0.5, r: 0.42, tw: 0.235 },
      gh: { z1: -0.82, zr2: -0.78, zr1: 0.6, z0: 0.835, aPx: 0.2, yRoof: 2.45, roofR: { 1: 0.1, 2: 0.12 }, tumble: 0.1, taperF: 0.96, taperR: 1.0, crownR: 0.02,
            win: [[-0.5, -0.45, 0.76, 0.66]], seams: [0.78, -0.58], handles: [0.3] },
      mir: { z: 0.5, y: 1.95, dx: 0.24, big: 1 },
      cab: { x: -0.45, eye: [-0.45, 1.98, 1.55], hub: [-0.45, 1.7, 2.03], tilt: 40, R: 0.19, floorY: 0.95, seats: [[-0.45, 1.65, 0], [0.45, 1.65, 0]], seatDz: 1.98, xw: 0.9, kz: 1.15, kUp: 2.4, kDn: 1.4, noRvm: 1, pitch: 12 },
      fx: [ { at: "F", k: "dark", x: 0, y: 0.960, w: 0.6, h: 0.17, r: 0.07, seg: 1 }, ...[0.900, 0.960, 1.020].map((y) => ({ at: "F", k: "trim", x: 0, y, w: 0.52, h: 0.007, r: 0.003 })), { at: "F", k: "chrome", x: 0, y: 1.120, w: 0.42, h: 0.008, r: 0.003 },      // v94b: 大きな黒いグリル
            { at: "F", k: "dark", x: 0.74, y: 1.095, w: 0.19, h: 0.085, r: 0.025, sh: 0.8, m: 1 }, { at: "F", k: "lamp", x: 0.755, y: 1.1, w: 0.15, h: 0.055, r: 0.015, sh: 0.8, m: 1, o: 1.6 }, { at: "F", k: "amber", x: 0.86, y: 1.025, w: 0.05, h: 0.016, r: 0.006, m: 1 },      // ななめに上がって角へ回り込む前照灯
            { at: "F", k: "trim", x: 0, y: 0.740, w: 0.95, h: 0.09, r: 0.03 }, { at: "F", k: "lamp", x: 0.74, y: 0.740, w: 0.05, h: 0.022, r: 0.01, m: 1 }, { at: "F", k: "plate", x: 0, y: 0.760, w: 0.165, h: 0.083, r: 0.008 } ],      // 黒いバンパーと霧灯
      extra: (B, q) => {
        const xs = 0.94; for(const sg of [1, -1]) wheelAt(B, q, -1.9, xs, 0.42, 0.235, sg, true);
        B.box("trim", 1.0, 0.26, 5.5, 0, 0.7, -0.3);                                       // フレーム
        B.box("dark", 1.8, 0.14, 0.12, 0, 0.56, -3.12);                                    // 後ろのバンパー
        for(const s of [1, -1]) B.box("tail", 0.12, 0.2, 0.03, s * 0.82, 0.82, -3.13);
        B.box("plate", 0.33, 0.17, 0.02, 0, 0.78, -3.14); } },
    // 自分で運転する路線バスの運転席まわり（前の 3.25m）と車輪。外観の車体（模様つき）は街のプログラムが別に作る。全長 10.5m・全幅 2.49m・前軸 z=2.55・後軸 z=-2.75
    busP: { L: 3.25, zo: 3.625, W: 2.49, rcF: 0.3, rcR: 0.08, nF: 3, nR: 3, endF: 0.9, endR: 1.0, trimFr: 0.12, noBox: 1,
      yb: [[-1.6, 0.5], [0, 0.5], [1.6, 0.5]],
      top: [[-1.6, 1.15], [0.0, 1.15], [1.5, 1.28], [1.62, 1.22]], topR: { 1: 0.2, 2: 0.05 },
      crown: 0.02, wheels: { style: "bus", zf: -1.075, r: 0.52, tw: 0.275 },
      gh: { z1: -1.55, zr2: -1.5, zr1: 1.22, z0: 1.52, aPx: 0.5, rl1: 0.985, rl2: 0.95, rl3: 0.75, yRoof: 3.05, roofR: { 1: 0.1, 2: 0.12 }, tumble: 0.08, taperF: 0.97, taperR: 1.0, crownR: 0.02,
            win: [[-1.4, -1.35, 1.50, 1.36]], seams: [1.4, -1.2], handles: [] },
      mir: { z: 1.2, y: 2.1, dx: 0.3, big: 1 },
      cab: { x: -0.72, eye: [-0.72, 1.96, 4.2], hub: [-0.72, 1.58, 4.58], tilt: 58, R: 0.2, floorY: 0.9, seats: [[-0.72, 4.03, 0]], seatDz: 3.6, xw: 1.1, kz: 1.3, kUp: 1.6, kDn: 1.1, noRvm: 1, console: null, pitch: 12, binn: { y: 1.42, z: 4.98, w: 0.72, h: 0.3, d: 0.36, tilt: 0.5 } },
      fx: [],
      extra: (B, q) => {
        const xs = 1.245; for(const sg of [1, -1]) wheelAt(B, q, -2.75, xs, 0.52, 0.275, sg, true);
        for(const z of [2.55, -2.75]) B.cyl("dark", 0.09, 0.09, 2.0, 8, 0, 0.52, z, "x"); } },
    /* v94: 街を走る路線バス = 三菱ふそう エアロスター（ノンステップ・2 扉・全長 10.5m・全幅 2.49m・全高 3.1m＋冷房）。
       自分で運転するバス（app.js の makeRyobiBus）と同じ寸法: 前軸 z=2.55・後軸 z=-2.75、前扉 z=4.60（幅 0.99）・中扉 z=-0.12（幅 1.14）、窓の位置も同じ。
       +x = 左（扉の側）。塗装はインスタンスの色（白・クリーム）＋青の腰帯（会社ごとの色は運転・徒歩のバスだけ） */
    bus: { custom: (B, q) => aeroStar(B, q, BUS_LV.ryobi) }, busOk: { custom: (B, q) => aeroStar(B, q, BUS_LV.okaden) },
    busCh: { custom: (B, q) => aeroStar(B, q, BUS_LV.chutetsu) }, busUn: { custom: (B, q) => aeroStar(B, q, BUS_LV.uno) },
    /* v94: moto = ホンダ スーパーカブ 110（JA59・2022〜）全長 1860・全幅 720・全高 1040・軸距 1200・17 インチ。
       足もとの開いた低い骨組（ステップスルー）・大きなレッグシールド・ハンドルの覆いに付いた前照灯・後ろの荷台 */
    moto: { custom: (B, q) => {      // v94b: 細い針金のスポークの 17 インチ車輪・足もとの開いた低い骨組・レッグシールド・ハンドルの覆いの丸い前照灯・前の泥よけ・後ろの荷台
      const r = 0.295, zF = 0.6, zR = -0.6, ts = q >= 1 ? 18 : 10;
      for(const z of [zF, zR]){
        const tg = new THREE.TorusGeometry(r - 0.032, 0.032, 6, ts); tg.rotateY(Math.PI / 2); tg.translate(0, r, z); B.geo("tire", tg, null);
        if(q >= 1){ const rg = new THREE.TorusGeometry(r - 0.07, 0.009, 4, ts); rg.rotateY(Math.PI / 2); rg.translate(0, r, z); B.geo("rim", rg, null);
          for(let i = 0; i < 12; i++){ const a = i * Math.PI / 6, sx = (i % 2 ? 1 : -1) * 0.022; tubeB(B, "rim", [sx, r + Math.cos(a) * 0.04, z + Math.sin(a) * 0.04], [sx * 0.2, r + Math.cos(a + 0.25) * (r - 0.075), z + Math.sin(a + 0.25) * (r - 0.075)], 0.003, 3); } }
        else B.disc("rim", r - 0.07, 8, 0.002, r, z, 1, r - 0.085);
        B.cyl("rim", 0.055, 0.055, 0.09, 10, 0, r, z, "x"); }
      // 前: ボトムリンクのフォーク・泥よけ・ハンドルの覆い（丸い前照灯）
      for(const s of [1, -1]) tubeB(B, "dark", [s * 0.06, r + 0.02, zF - 0.06], [s * 0.06, 0.92, 0.45], 0.018, 6);
      arcB(B, "frameR", 0, r, zF, r + 0.03, 0.1, -1.0, 1.25, q >= 1 ? 7 : 4, 0.01);
      B.rbox("paint", 0.27, 0.17, 0.22, 0.08, 0, 1.02, 0.48); B.cyl("chrome", 0.095, 0.095, 0.07, 14, 0, 1.0, 0.57, "z");      // v94c: ハンドルの覆いに丸い前照灯
      B.cyl("chrome", 0.085, 0.085, 0.02, 14, 0, 1.0, 0.6, "z"); B.cyl("lamp", 0.072, 0.072, 0.022, 14, 0, 1.0, 0.605, "z");
      tubeB(B, "chrome", [-0.33, 1.06, 0.42], [0.33, 1.06, 0.42], 0.011, 6); for(const s of [1, -1]){ B.cyl("tire", 0.016, 0.016, 0.1, 6, s * 0.29, 1.06, 0.42, "x"); B.box("amber", 0.05, 0.03, 0.04, s * 0.15, 1.0, 0.56); tubeB(B, "chrome", [s * 0.24, 1.07, 0.42], [s * 0.27, 1.3, 0.38], 0.006, 3); B.rbox("dark", 0.09, 0.06, 0.02, 0.01, s * 0.28, 1.32, 0.38); }
      // レッグシールド（明るい色の板・少し巻いた形）と、足を通す低い骨組
      B.rbox("ivory", 0.44, 0.5, 0.04, 0.03, 0, 0.66, 0.38, 0, -0.18); for(const s of [1, -1]) B.rbox("ivory", 0.06, 0.46, 0.12, 0.02, s * 0.2, 0.66, 0.33, 0, -0.18);      // v94c: 象牙色のレッグシールド
      tubeB(B, "frameR", [0, 0.92, 0.42], [0, 0.4, 0.14], 0.05, 8); tubeB(B, "frameR", [0, 0.4, 0.14], [0, 0.36, -0.06], 0.06, 8); tubeB(B, "frameR", [0, 0.36, -0.06], [0, 0.5, -0.22], 0.06, 8);      // 赤い骨組・足もとの深いくぼみ B.rbox("dark", 0.16, 0.06, 0.34, 0.02, 0, 0.36, 0.08);
      // 機関・マフラー・後ろの覆い・座席・荷台・泥よけ・尾灯
      B.rbox("gray", 0.2, 0.18, 0.28, 0.05, 0, 0.36, -0.12); tubeB(B, "chrome", [-0.08, 0.3, 0.02], [-0.13, 0.28, -0.62], 0.035, 8);
      B.rbox("paint", 0.26, 0.26, 0.5, 0.09, 0, 0.6, -0.36); B.rbox("dark", 0.24, 0.07, 0.52, 0.03, 0, 0.79, -0.3);
      B.box("dark", 0.26, 0.02, 0.34, 0, 0.84, -0.7); if(q >= 1){ for(let k = -2; k <= 2; k++) B.box("chrome", 0.014, 0.024, 0.34, k * 0.06, 0.857, -0.7); for(const s of [1, -1]) tubeB(B, "chrome", [s * 0.12, 0.84, -0.55], [s * 0.11, 0.55, -0.6], 0.008, 3); }
      arcB(B, "paint", 0, r, zR, r + 0.035, 0.11, -2.0, -0.6, q >= 1 ? 6 : 3, 0.01);
      B.box("tail", 0.09, 0.05, 0.03, 0, 0.74, -0.86); B.box("plate", 0.18, 0.12, 0.012, 0, 0.62, -0.87);
      // 人（ヘルメット・ジャケット・手と足。座って背すじを伸ばす）
      B.rbox("jacket", 0.36, 0.5, 0.24, 0.1, 0, 1.13, -0.27, 0, 0.12);
      B.geo("white", new THREE.SphereGeometry(0.13, q >= 1 ? 12 : 6, q >= 1 ? 8 : 4), new THREE.Matrix4().makeTranslation(0, 1.52, -0.2));
      if(q >= 1) B.box("dark", 0.13, 0.04, 0.02, 0, 1.51, -0.075);
      for(const s of [1, -1]){ tubeB(B, "jacket", [s * 0.17, 1.3, -0.22], [s * 0.21, 1.12, 0.06], 0.045, 6); tubeB(B, "jacket", [s * 0.21, 1.12, 0.06], [s * 0.28, 1.07, 0.38], 0.04, 6);
        tubeB(B, "jeans", [s * 0.1, 0.86, -0.27], [s * 0.15, 0.78, 0.08], 0.06, 6); tubeB(B, "jeans", [s * 0.15, 0.78, 0.08], [s * 0.15, 0.4, 0.1], 0.05, 6); B.rbox("dark", 0.08, 0.06, 0.2, 0.02, s * 0.15, 0.36, 0.14); }
    } },
  };
  V.SPEC = SPEC;

  /* ---------- 車体 ---------- */
  function prep(S, q){
    const P = {};
    P.hwMax = S.W / 2;
    P.yb = pchip(S.yb);
    const topF = fillet(S.top, Object.assign({ d: 0.12 }, S.topR || {}), 0.04);
    P.yT = linear(topF);
    const g = S.gh; const roofPts = [[g.z1, P.yT(g.z1) - 0.01], [g.zr2, g.yRoof], [g.zr1, g.yRoof], [g.z0, P.yT(g.z0) - 0.01]];
    const roofF = fillet(roofPts, Object.assign({ d: 0.3 }, g.roofR || {}), 0.04); P.yR = linear(roofF);
    if(g.roofCurve){ const rc = g.roofCurve.map((p) => p.slice()); rc[0][1] = P.yT(rc[0][0]) - 0.01; rc[rc.length - 1][1] = P.yT(rc[rc.length - 1][0]) - 0.01; P.yR = pchip(rc); }      // v94b: 1 本の弧の屋根（プリウス）
    P.hw = (z) => { const L = S.L, hf = S.W / 2; let f = 1;
      const zF0 = L / 2 - S.rcF, zR0 = -L / 2 + S.rcR;
      const eF = S.endF === undefined ? 0.55 : S.endF, eR = S.endR === undefined ? 0.6 : S.endR;
      if(z > zF0){ const t = clamp((z - zF0) / S.rcF, 0, 1); f = eF + (1 - eF) * Math.pow(Math.max(0, 1 - Math.pow(t, S.nF)), 1 / S.nF); }
      else if(z < zR0){ const t = clamp((zR0 - z) / S.rcR, 0, 1); f = eR + (1 - eR) * Math.pow(Math.max(0, 1 - Math.pow(t, S.nR)), 1 / S.nR); }
      return hf * f; };
    P.crown = (z) => S.crown;
    P.sideFr = q >= 2 ? [0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.91, 1.0] : q === 1 ? [0, 0.2, 0.42, 0.7, 1.0] : [0, 0.5, 1.0];
    return P;
  }
  const sideProf = (fr) => 0.955 + 0.045 * Math.sin(Math.PI * Math.min(1, fr / 0.72) * 0.5) - 0.03 * sstep(0.72, 1, fr);
  function bodyRing(S, P, z, q){
    const hw = P.hw(z), yb = P.yb(z), yT = P.yT(z), cr = P.crown(z), H = yT - yb, h = [];
    const rv = Math.min(0.055, H * 0.15), rh = 0.065, fTop = 1 - rv / H;
    h.push([0, yb], [hw * 0.86, yb + 0.004]);
    for(const fr of P.sideFr){ const f = fr <= 0.5 ? fr : 0.5 + (fr - 0.5) * (fTop - 0.5) / 0.5; h.push([hw * sideProf(fr), yb + H * f]); }
    const xA = hw * sideProf(1), xB = Math.max(0.02, xA - rh), arc = q >= 2 ? [30, 60, 90] : q === 1 ? [45, 90] : [90];
    for(const a of arc){ const th = a * Math.PI / 180; h.push([xB + rh * Math.cos(th), yT - rv + rv * Math.sin(th) + (a === 90 ? 0 : 0)]); }
    const tp = q >= 2 ? [0.62, 0.3] : q === 1 ? [0.5] : [];
    if(P.hiDeck && z > S.gh.z1 && z < S.gh.z0) tp[0] = Math.max(0.35, (P.hbAt(z) - 0.060) / xB);      // v338: 自分の車は、窓の下の甲板を窓のすぐ内側までにする（車内のドアの上にはみ出して見えていた）
    for(const u of tp) h.push([xB * u, yT + cr * (1 - u * u)]);
    h.push([0, yT + cr]);
    return h;      // 左半分（+x）: 下の中心 → 外側 → 肩 → 上の中心
  }
  function ringFull(h, z){   // 左半分 → 右半分（反対側）→ 閉じる
    const nh = h.length, out = [];
    for(let k = 0; k < nh; k++) out.push([h[k][0], h[k][1], z]);
    for(let k = nh - 2; k >= 1; k--) out.push([-h[k][0], h[k][1], z]);
    return out;
  }
  function knots(a, b, dz, extra, gap){
    const s = [];
    for(let z = a; z < b - 1e-6; z += dz) s.push(z); s.push(b);
    for(const e of extra) if(e > a + 1e-4 && e < b - 1e-4) s.push(e);
    s.sort((x, y) => x - y); const r = [s[0]]; for(let i = 1; i < s.length; i++) if(s[i] - r[r.length - 1] > (gap || 0.012)) r.push(s[i]); return r;
  }
  function buildBody(B, S, q){
    const P = prep(S, q), g = S.gh, L = S.L;
    // ---- 下の車体 ----
    P.hiDeck = !!B.hi;
    P.hbAt = (z) => { const hwB = P.hw(z) * (0.93 - 0.04 * (1 - sstep(g.z1, g.zr2, z))), taper = (z > 0 ? 1 - (1 - g.taperF) * sstep(0, g.z0, z) : 1 - (1 - g.taperR) * sstep(0, g.z1, z)); return hwB * taper; };
    const rad = Object.assign({ d: 0.12 }, S.topR || {}), ex = [], m = q >= 2 ? 14 : q === 1 ? 7 : 3;
    for(let k = 1; k < m; k++){ const t = k / m * Math.PI / 2; ex.push(L / 2 - S.rcF + S.rcF * Math.sin(t)); ex.push(-L / 2 + S.rcR - S.rcR * Math.sin(t)); }
    S.top.forEach((p, i) => { const r = rad[i] === undefined ? rad.d : rad[i]; ex.push(p[0]); if(q >= 2){ ex.push(p[0] - r * 0.7, p[0] + r * 0.7); } if(q >= 2){ ex.push(p[0] - r * 0.35, p[0] + r * 0.35); } });
    S.yb.forEach((p) => ex.push(p[0]));
    const zs = knots(-L / 2, L / 2, q >= 2 ? 0.14 : q === 1 ? 0.3 : 0.6, ex, q >= 2 ? 0.02 : q === 1 ? 0.06 : 0.14);
    const rings = zs.map((z) => ringFull(bodyRing(S, P, z, q), z));
    { const cap = (r, z) => r.map((p) => [0, p[1], z]);       // 前後の面を平らにふさぐ（中心線につぶした輪）
      rings.push(cap(rings[rings.length - 1], L / 2)); zs.push(L / 2 + 0.001); rings.unshift(cap(rings[0], -L / 2)); zs.unshift(-L / 2 - 0.001); }
    const nh = rings[0].length, nhalf = (nh + 2) / 2;   // 左半分の頂点数
    const bumpZF = L / 2 - (S.bumperZF || 0.55), bumpZR = -L / 2 + (S.bumperZR || 0.55), sideN = P.sideFr.length, tfr = S.trimFr || 0.42;
    const capCls = (cls) => (i, j) => { const k = cls(i, j); if(typeof k !== "string" || (i !== 0 && i !== zs.length - 2)) return k;      // v94c: 前後の平らな面は平らな法線（中心へ向かう陰影のむらを消す）
      const n = [0, 0, i === 0 ? -1 : 1]; return (Q) => { B.tri(k, Q.a, Q.b, Q.c, n, n, n); B.tri(k, Q.a, Q.c, Q.d, n, n, n); }; };
    gridMesh(B, rings, capCls((i, j) => {
      const zm = (zs[i] + zs[i + 1]) / 2;
      const jj = j < nhalf - 1 ? j : (nh - 1 - j);             // 左右対称の列番号（0 が下の中心側）
      if(jj < 1) return "under";
      if(zm > g.z1 + 0.005 && zm < g.z0 + 0.02 && jj >= nhalf - 7 && i > 0 && i < zs.length - 2){ const pa = rings[i][j], pb = rings[i][(j + 1) % nh], pc = rings[i + 1][j], pd = rings[i + 1][(j + 1) % nh], hb = P.hbAt(zm) - 0.03, yTm = P.yT(zm);      // キャビンの下の甲板は作らない（v94b: 前後の端のふた・角の丸みの側面は残す）
        if(Math.max(Math.abs(pa[0]), Math.abs(pb[0]), Math.abs(pc[0]), Math.abs(pd[0])) < hb) return null;
        if(pa[1] > yTm - 0.07 && pb[1] > yTm - 0.07) return "trim"; }       // 窓のまわりの黒いモール
      const inB = zm > bumpZF || zm < bumpZR;                      // バンパーの範囲
      if(jj === 1) return inB ? (S.trimK || "trim") : "under";                  // 下の面取り
      const row = jj - 2;                                           // 側面の段（0 が一番下）
      if(row < sideN - 1){ const fu = P.sideFr[row + 1]; if(fu <= tfr + 1e-6) return S.trimK || "trim"; }
      return "paint";
    }), true, false);
    // ---- ガラス部分（キャビン）----
    const gx = [g.z1, g.zr2, g.zr1, g.z0, ...g.win.flat()];
    for(const w of g.win) gx.push(w[0], w[1], w[2], w[3]);
    if(q >= 1) for(const r of [0.25, 0.5]){ gx.push(g.zr2 - r, g.zr1 + r * 0.6, g.zr2 + r * 0.4); }
    if(q >= 1) for(let z = g.z0 - 0.3; z > g.z0 - 0.7; z -= 0.1) gx.push(z);
    if(q >= 2) for(const r of [0.12, 0.38]){ gx.push(g.zr2 - r, g.zr1 + r * 0.6, g.zr2 + r * 0.4, g.z0 - r, g.z1 + r); }
    const gz = knots(g.z1, g.z0, q >= 2 ? 0.1 : q === 1 ? 0.3 : 0.9, gx.filter((v) => typeof v === "number"), q >= 2 ? 0.02 : q === 1 ? 0.07 : 0.2);
    const FS = q >= 2 ? [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88] : q === 1 ? [0, 0.22, 0.44, 0.66, 0.88] : [0, 0.5, 0.88], nF = FS.length;
    const ghH = (z) => {
      const yB = P.yT(z) - 0.012, yR = P.yR(z), tu = g.tumble, hb = P.hbAt(z), hr = Math.max(0.12, hb - tu * (0.4 + 0.6 * Math.min(1, (yR - yB) / 0.45)));
      const dy = yR - yB, cr = g.crownR || 0.03, h = [];
      for(const f of FS) h.push([hb - (hb - hr) * 0.92 * Math.pow(f / 0.88, 1.7), yB + dy * 0.95 * f / 0.88 * 0.88]);
      h.push([hr * (g.rl1 || 0.93), yR - 0.012], [hr * (g.rl2 || 0.8), yR + cr * 0.3], [hr * (g.rl3 || 0.5), yR + cr * 0.75], [0, yR + cr]);
      return h; };
    P.ghH = ghH; P.nF = nF; P.FS = FS; P.gz = gz;
    const gr = gz.map((z) => { const h = ghH(z); const o = []; for(let k = 0; k < h.length; k++) o.push([h[k][0], h[k][1], z]); for(let k = h.length - 2; k >= 0; k--) o.push([-h[k][0], h[k][1], z]); return o; });
    const ncg = gr[0].length, midc = (ncg - 1) / 2, Hh = (ncg + 1) / 2;
    // 窓（左右・前後の位置は S.gh.win = [後ろ下, 後ろ上, 前下, 前上] の z）と、窓と窓のあいだの B ピラー（黒）を (z, t) 平面の凸多角形にする
    const winP = [], ccw = (p) => polyArea(p) >= 0 ? p : p.slice().reverse();
    for(const w of (g.win || [])){ const c = 0.045, ct = 0.05, tB = 0.04, tT = 0.97;
      winP.push({ k: w[4] || "glass", pts: ccw([[w[0] + c, tB], [w[2] - c, tB], [w[2], tB + ct], [w[3], tT - ct], [w[3] - c, tT], [w[1] + c, tT], [w[1], tT - ct], [w[0], tB + ct]]) }); }
    if(g.win && g.win.length > 1){ const A = g.win[0], Bw = g.win[1]; if(A[0] - Bw[2] > 0.02) winP.push({ k: "dark", ik: "pillarB", pts: ccw([[Bw[2], -0.05], [A[0], -0.05], [A[1], 1.05], [Bw[3], 1.05]]) }); }
    P.winPi = winP.slice();      // 車内の殻用: 窓（穴）・B ピラー・前の柱・窓の下のふち
    if(g.win && g.win.length){ const W0 = g.win[0]; P.winPi.push({ k: "paint", ik: "pillarA", pts: ccw([[(W0[0] + W0[2]) / 2, -0.05], [g.z0 + 0.2, -0.05], [g.z0 + 0.2, 1.05], [(W0[1] + W0[3]) / 2, 1.05]]) });
      P.winPi.push({ k: "paint", ik: "door", pts: ccw([[-9, -0.06], [9, -0.06], [9, 0.07], [-9, 0.07]]) }); }
    const FSn = FS.map((f) => f / FS[nF - 1]); P.winP = winP; P.FSn = FSn;
    gridMesh(B, gr, (i, j) => {
      const zm = (gz[i] + gz[i + 1]) / 2;
      const left = j < midc, ja = left ? j : 2 * Hh - 2 - j - 0, jb = left ? j + 1 : 2 * Hh - 3 - j + 0;
      const jjj = Math.min(ja, jb);
      if(jjj <= nF - 2) return (Q) => clipQuad(B, Q, [gz[i], gz[i + 1]], [FSn[ja], FSn[jb]], winP, false);       // 側面（窓の段）
      if(jjj <= nF) return "paint";                                           // 窓の上の縁・ピラー・屋根の縁
      // 屋根の面: フロントガラス・リアガラス・屋根
      const mF = B.hi ? 0.03 / Math.hypot(1, (P.yR(g.z0) - P.yR(g.zr1)) / (g.z0 - g.zr1)) : 0.03;      // 近くで見る車: 立った前の窓では、縁の幅を窓の面に沿って測る
      if(zm > g.zr1 + mF && zm < g.z0 - mF) return "glass";
      { const mg = Math.min(0.03, (g.zr2 - g.z1) * 0.2); if(zm < g.zr2 - mg && zm > g.z1 + mg) return "glass"; }      // v94b: ほぼ垂直の後ろの窓（箱形の車）も作る
      return "paint";
    }, false, false);
    return { P, S };
  }

  /* ---------- キャビン側面の曲面（窓を貼る）---------- */
  function ghSurf(P, sg){
    const nF = P.nF;
    const pt = (z, tt) => { const h = P.ghH(z), s = clamp(tt, 0, 1) * (nF - 1), i = Math.min(nF - 2, Math.floor(s)), u = s - i; return [h[i][0] + (h[i + 1][0] - h[i][0]) * u, h[i][1] + (h[i + 1][1] - h[i][1]) * u, z, i]; };
    return (z, tt) => { const a = pt(z, tt), e = 0.012, p1 = pt(z - e, tt), p2 = pt(z + e, tt), q1 = pt(z, tt - 0.02), q2 = pt(z, tt + 0.02);
      const dz = [(p2[0] - p1[0]) / (2 * e), (p2[1] - p1[1]) / (2 * e), 1], dt = [q2[0] - q1[0], q2[1] - q1[1], 0];
      let n = [dz[1] * dt[2] - dz[2] * dt[1], dz[2] * dt[0] - dz[0] * dt[2], dz[0] * dt[1] - dz[1] * dt[0]]; if(n[0] < 0) n = [-n[0], -n[1], -n[2]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1; return { p: [sg * a[0], a[1], z], n: [sg * n[0] / l, n[1] / l, n[2] / l] }; };
  }
  /* 台形の窓の輪郭（z, t 平面）: w = [後ろ下, 後ろ上, 前下, 前上]。角を少し落とす */
  function trapOutline(w, inset){
    const ins = inset || 0.012, c = (a, b) => (a + b) / 2, z0 = (w[0] + w[1] + w[2] + w[3]) / 4;
    const pts = [[w[0] + ins, 0.05], [w[2] - ins, 0.05], [w[3] - ins, 0.97], [w[1] + ins, 0.97]];
    const out = [];
    for(let i = 0; i < 4; i++){ const a = pts[i], b = pts[(i + 1) % 4], pr = pts[(i + 3) % 4];
      const d1 = [pr[0] - a[0], pr[1] - a[1]], d2 = [b[0] - a[0], b[1] - a[1]], l1 = Math.hypot(d1[0], d1[1] * 0.5), l2 = Math.hypot(d2[0], d2[1] * 0.5), k1 = Math.min(0.5, 0.05 / l1), k2 = Math.min(0.5, 0.05 / l2);
      out.push([a[0] + d1[0] * k1, a[1] + d1[1] * k1], [a[0] + d1[0] * k1 * 0.3 + d2[0] * k2 * 0.3, a[1] + d1[1] * k1 * 0.3 + d2[1] * k2 * 0.3], [a[0] + d2[0] * k2, a[1] + d2[1] * k2]); }
    const cx = z0, cy = 0.5; return { c: [cx, cy], ol: out.map((p) => [p[0] - cx, p[1] - cy]) };
  }
  function addWindows(B, S, P, q){
    const g = S.gh; if(!g.win) return; const nr = q >= 2 ? 3 : q === 1 ? 2 : 1, off = q >= 2 ? 0.006 : 0.012;
    for(const sg of [1, -1]){ const f = ghSurf(P, sg);
      for(const w of g.win){ const o = trapOutline(w); patch(B, "glass", f, o.c[0], o.c[1], o.ol, nr, off); }
      if(g.win.length > 1){ const A = g.win[0], Bw = g.win[1];       // 窓と窓のあいだ（B ピラー）は黒
        const w = [Bw[2], Bw[3], A[0], A[1]]; if(w[2] - w[0] > 0.02){ const cz = (w[0] + w[1] + w[2] + w[3]) / 4, ol = [[w[0] - cz, 0.05 - 0.5], [w[2] - cz, 0.05 - 0.5], [w[3] - cz, 0.97 - 0.5], [w[1] - cz, 0.97 - 0.5]]; patch(B, "dark", f, cz, 0.5, ol, 1, off * 0.6); } }
    }
  }

  /* ---------- 車体の表面の上の点（灯火・グリル・ナンバーを曲面に貼る）----------
     F(|x|, y, z) = 0 が車体の表面。正が外側。点と外向きの法線を返す */
  function mkSurf(S, P){
    const L = S.L, zF0 = L / 2 - S.rcF, zR0 = -L / 2 + S.rcR;
    const frOf = (z, y) => clamp((y - P.yb(z)) / (P.yT(z) - P.yb(z)), 0, 1);
    const F = (ax, y, z) => ax - P.hw(z) * sideProf(frOf(z, y));
    const grad = (x, y, z) => { const e = 2e-3, ax = Math.abs(x), sg = x < -1e-6 ? -1 : (x > 1e-6 ? 1 : 0);
      const gy = (F(ax, y + e, z) - F(ax, y - e, z)) / (2 * e), gz = (F(ax, y, z + e) - F(ax, y, z - e)) / (2 * e);
      const l = Math.hypot(sg, gy, gz) || 1; return [sg / l, gy / l, gz / l]; };
    const end = (dir) => { const a0 = dir > 0 ? zF0 : zR0, b0 = dir > 0 ? L / 2 : -L / 2;
      return (x, y) => { const ax = Math.abs(x); let a = a0, b = b0;
        if(F(ax, y, a) >= 0) return { p: [x, y, a], n: grad(x, y, a) };
        if(F(ax, y, b) < 0){ const yy = clamp(y, P.yb(b) + 0.01, P.yT(b) - 0.01); return { p: [x, yy, b], n: [0, 0, dir] }; }      // 平らな面
        for(let i = 0; i < 30; i++){ const mm = (a + b) / 2; if(F(ax, y, mm) < 0) a = mm; else b = mm; }
        const z = (a + b) / 2, yy = clamp(y, P.yb(z) + 0.01, P.yT(z) - 0.01); return { p: [x, yy, z], n: grad(x, yy, z) }; }; };
    const side = (sg) => (z, y) => { const x = sg * P.hw(z) * sideProf(frOf(z, y)); return { p: [x, clamp(y, P.yb(z), P.yT(z)), z], n: grad(x, y, z) }; };
    return { F: end(1), R: end(-1), S: side, frOf };
  }
  /* 角の丸い四角（半幅 w・半高 h・角の半径 r）。sh: 上下でずれる量（ななめの灯火） */
  function rr(w, h, r, seg, sh){
    const out = [], cs = [[1, 1, 0], [-1, 1, 0.5], [-1, -1, 1], [1, -1, 1.5]]; r = Math.min(r, w, h);
    for(const [sx, sy, a0] of cs) for(let k = 0; k <= seg; k++){ const a = (a0 + k / seg * 0.5) * Math.PI; out.push([sx * (w - r) + r * Math.cos(a) + (sh || 0) * (sy * (h - r) + r * Math.sin(a)), sy * (h - r) + r * Math.sin(a)]); }
    return out;
  }
  /* 曲面 f(u,v) の上に、中心 (cx,cy)・輪郭 outline（中心からの差）の板を貼る。nr: 中心から縁への分割数、off: 表面から浮かせる量 */
  function patch(B, k, f, cx, cy, outline, nr, off){
    const m = outline.length, c = f(cx, cy), rings = [];
    for(let j = 1; j <= nr; j++){ const s = j / nr, r = []; for(let i = 0; i < m; i++) r.push(f(cx + outline[i][0] * s, cy + outline[i][1] * s)); rings.push(r); }
    const P3 = (qq) => [qq.p[0] + qq.n[0] * off, qq.p[1] + qq.n[1] * off, qq.p[2] + qq.n[2] * off];
    const emit = (a, b, c3) => { const A = P3(a), Bp = P3(b), C = P3(c3);
      const ux = Bp[0] - A[0], uy = Bp[1] - A[1], uz = Bp[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const d = nx * (a.n[0] + b.n[0] + c3.n[0]) + ny * (a.n[1] + b.n[1] + c3.n[1]) + nz * (a.n[2] + b.n[2] + c3.n[2]);
      if(d >= 0) B.tri(k, A, Bp, C, a.n, b.n, c3.n); else B.tri(k, A, C, Bp, a.n, c3.n, b.n); };
    for(let i = 0; i < m; i++) emit(c, rings[0][i], rings[0][(i + 1) % m]);
    for(let j = 0; j < nr - 1; j++) for(let i = 0; i < m; i++){ const i1 = (i + 1) % m; emit(rings[j][i], rings[j + 1][i], rings[j + 1][i1]); emit(rings[j][i], rings[j + 1][i1], rings[j][i1]); }
  }
  function addFx(B, S, P, q){
    const sf = mkSurf(S, P), off = q >= 2 ? 0.008 : q === 1 ? 0.014 : 0.02, seg = q >= 2 ? 4 : q === 1 ? 3 : 2, nr = q >= 2 ? 3 : q === 1 ? 2 : 1;
    for(const it of S.fx || []){
      const f = it.at === "F" ? sf.F : sf.R, kk = it.k === "plate" && S.kei ? "plateK" : it.k;
      for(const sg of (it.m ? [1, -1] : [1])){
        const ol = rr(it.w, it.h, it.r || 0.02, it.seg || seg, (it.sh || 0) * sg * (it.at === "R" ? 1 : 1));
        patch(B, kk, f, sg * it.x, it.y, ol.map((p) => [p[0], p[1]]), nr, off * (it.o ? it.o : it.k === "plate" ? 2.0 : it.k === "lamp" || it.k === "tail" || it.k === "amber" ? 1.45 : it.k === "chrome" ? 1.25 : 1));
        if(it.k === "plate" && q >= 1){ const tk = S.kei ? "plateTxK" : "plateTx", w = it.w, h = it.h;      // v94c: ナンバーの文字（上の地名と分類番号・下の大きな 4 桁）
          patch(B, tk, f, sg * it.x - w * 0.12, it.y + h * 0.5, rr(w * 0.42, h * 0.16, 0.002, 1), 1, off * 2.4);
          for(const dx of [-0.6, -0.2, 0.2, 0.6]) patch(B, tk, f, sg * it.x + w * dx * 1.05, it.y - h * 0.22, rr(w * 0.13, h * 0.38, 0.002, 1), 1, off * 2.4); } }      // v94: 重なる部品（グリルの上のナンバー・ケースの中の灯火）は手前に
    }
    return sf;
  }
  /* ホイールの面（外向き）: 内側の暗い面・縁の輪・5 本のスポーク・中心 */
  function wheelFace(B, sg, xf, y, z, r, q, seg){
    const st = B.wstyle;
    if(q === 0){ B.disc(st === "two" ? "gun" : st === "steel" || st === "bus" ? "steel" : "rim", r * 0.66, 8, xf, y, z, sg); return; }
    const n = [sg, 0, 0];
    if(st === "steel" || st === "bus"){      // v94b: 鉄のホイール（トラック・バン・バス）: 塗装した円板・飾り穴・ナット・中央のハブ（バスはメッキ）
      const nh = st === "bus" ? 8 : 6, ns = st === "bus" ? 10 : 6;
      B.disc("steel", r * 0.7, seg, xf, y, z, sg);
      B.disc("dark", r * 0.7, seg, xf + sg * 0.002, y, z, sg, r * 0.64);
      for(let i = 0; i < nh; i++){ const a = i * Math.PI * 2 / nh + 0.2; B.disc("dark", r * 0.075, 6, xf + sg * 0.003, y + Math.cos(a) * r * 0.47, z + Math.sin(a) * r * 0.47, sg); }
      const hubR = r * (st === "bus" ? 0.3 : 0.24);
      B.cyl(st === "bus" ? "chrome" : "steel", hubR, hubR, 0.03, 12, xf + sg * 0.01, y, z, "x");
      for(let i = 0; i < ns; i++){ const a = i * Math.PI * 2 / ns; B.cyl("chrome", r * 0.028, r * 0.028, 0.025, 6, xf + sg * 0.03, y + Math.cos(a) * hubR * 0.72, z + Math.sin(a) * hubR * 0.72, "x"); }
      B.disc(st === "bus" ? "chrome" : "dark", hubR * 0.45, 10, xf + sg * 0.026, y, z, sg); return; }
    if(st === "cap"){      // 軽: 樹脂のホイールキャップ（銀・放射状の切り欠き）
      B.disc("rim", r * 0.68, seg, xf, y, z, sg);
      for(let i = 0; i < 8; i++){ const a = i * Math.PI / 4 + 0.2, ca = Math.cos(a), sa = Math.sin(a), q2 = (rho, w) => [xf + sg * 0.003, y + ca * rho * r - sa * w * r, z + sa * rho * r + ca * w * r];
        B.quadN("dark", q2(0.36, -0.05), q2(0.36, 0.05), q2(0.6, 0.09), q2(0.6, -0.09), n); }
      B.disc("gray", r * 0.2, 10, xf + sg * 0.004, y, z, sg); return; }
    if(st === "two"){      // プリウス 19 インチ: 黒い地に、細い 2 本ずつの切削スポーク（10 本）
      B.disc("gun", r * 0.68, seg, xf, y, z, sg);
      B.disc("rim", r * 0.68, seg, xf + sg * 0.002, y, z, sg, r * 0.62);
      for(let i = 0; i < 10; i++){ const a = 0.3 + Math.floor(i / 2) * Math.PI * 2 / 5 + (i % 2 ? 0.17 : -0.17), ca = Math.cos(a), sa = Math.sin(a), q2 = (rho, w) => [xf + sg * 0.004, y + ca * rho * r - sa * w * r, z + sa * rho * r + ca * w * r];
        B.quadN("rim", q2(0.16, -0.03), q2(0.16, 0.03), q2(0.63, 0.045), q2(0.63, -0.045), n); }
      B.disc("rim", r * 0.15, 8, xf + sg * 0.005, y, z, sg); return; }
    B.disc("dark", r * 0.62, seg, xf, y, z, sg);
    B.disc("rim", r * 0.66, seg, xf + sg * 0.002, y, z, sg, r * 0.58);
    const a0 = 0.3;
    for(let i = 0; i < 5; i++){ const a = a0 + i * Math.PI * 2 / 5, ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca, q2 = (rho, w) => [xf + sg * 0.004, y + ca * rho * r + px * w * r, z + sa * rho * r + pz * w * r];
      B.quadN("rim", q2(0.1, -0.05), q2(0.1, 0.05), q2(0.6, 0.085), q2(0.6, -0.085), n); }
    B.disc("rim", r * 0.14, 8, xf + sg * 0.005, y, z, sg);
  }
  /* v94b: タイヤハウスの縁（側面の x に、角ばった半円の帯）。RAV4 の黒い樹脂のフェンダーなど */
  function archTrim(B, k, x, sg, yc, zc, r0, r1, n){
    const nn = [sg, 0, 0], P = (a, rad) => [x, yc + Math.sin(a) * rad, zc + Math.cos(a) * rad];
    for(let i = 0; i < n; i++){ const a0 = -0.12 + (Math.PI + 0.24) * i / n, a1 = -0.12 + (Math.PI + 0.24) * (i + 1) / n; B.quadN(k, P(a0, r0), P(a0, r1), P(a1, r1), P(a1, r0), nn); }
  }
  /* 車輪 1 つ（z: 前後位置、xs: 側面の一番外側の x、dual: 後ろの双輪） */
  function wheelAt(B, q, z, xs, r, tw, sg, dual){
    const seg = q >= 2 ? 28 : q === 1 ? 14 : 8;
    B.wheels.push({ z, xs, r, tw, sg, dual: !!dual, st: B.wstyle || "" });
    if(B.hi){ const n = 22, b0 = -Math.asin(Math.max(-0.6, Math.min(0.45, (r - (B.sill === undefined ? 0.2 : B.sill)) / (r + 0.04)))), b1 = Math.PI - b0, R1 = r + 0.075, R0 = r * 0.97, xa = sg * (xs + 0.006), Q = (a, rad) => [xa, r + Math.sin(a) * rad, z + Math.cos(a) * rad];   // v338: 近くで見る車は、アーチの影を裾の高さまでにする（タイヤの下が平らにつぶれて見えないように）
      for(let i = 0; i < n; i++){ const a = b0 + (b1 - b0) * i / n, b = b0 + (b1 - b0) * (i + 1) / n; B.quadN("dark", Q(a, R0), Q(a, R1), Q(b, R1), Q(b, R0), [sg, 0, 0]); } return; }
    B.disc("dark", r + 0.075, seg + 4, sg * (xs + 0.006), r, z, sg, r * 0.97);       // アーチの影（輪）
    if(B.hi) return;                                                                  // 自分の車は車輪を別の部品（回る・曲がる）として作る
    const g = new THREE.CylinderGeometry(r, r, tw, seg, 1, q === 0); g.rotateZ(Math.PI / 2); g.translate(sg * (xs + 0.02 - tw / 2), r, z); B.geo("tire", g, null);
    if(dual){ const g2 = new THREE.CylinderGeometry(r, r, tw, seg, 1, true); g2.rotateZ(Math.PI / 2); g2.translate(sg * (xs + 0.02 - tw * 1.55), r, z); B.geo("tire", g2, null);
      B.cyl("dark", r * 0.5, r * 0.5, tw * 0.9, 8, sg * (xs - tw * 0.9), r, z, "x"); }
    wheelFace(B, sg, sg * (xs + 0.0215), r, z, r, q, seg);
  }
  function addWheels(B, S, P, q){
    const W = S.wheels, axles = [W.zf, W.zr, W.zr2].filter((v) => typeof v === "number");
    const yb = S.yb || [], sill = (z) => { for(let i = 0; i < yb.length - 1; i++) if(z <= yb[i + 1][0]) return yb[i][1] + (yb[i + 1][1] - yb[i][1]) * Math.max(0, (z - yb[i][0]) / (yb[i + 1][0] - yb[i][0])); return yb.length ? yb[yb.length - 1][1] : 0.2; };
    for(const z of axles) for(const sg of [1, -1]){ B.sill = sill(z); wheelAt(B, q, z, P.hw(z) * 1.0, W.r, W.tw, sg, false); } B.sill = 0.95;
  }
  function addMirrors(B, S, P, q){
    const g = S.gh, m = S.mir || {}, z = m.z !== undefined ? m.z : g.z0 - 0.28;
    if(m.fender){ for(const sg of [1, -1]){ const x = sg * (P.hw(m.z) - 0.07), y0 = P.yT(m.z); B.box("dark", 0.018, 0.12, 0.018, x, y0 + 0.06, m.z); B.rbox("dark", 0.07, 0.055, 0.1, 0.02, x + sg * 0.01, y0 + 0.14, m.z, sg * 0.25); if(q >= 1) B.box("mirror", 0.055, 0.04, 0.004, x + sg * 0.012, y0 + 0.14, m.z - 0.052); } return; }      // v94: フェンダーミラー（クラウン コンフォート）
    for(const sg of [1, -1]){ const hb = P.hbAt(z), dx = m.dx || 0.14, x = sg * (hb + dx), y = m.y !== undefined ? m.y : P.yT(z) + 0.1;
      if(B.hi && q >= 2 && !m.mid && !m.big){ const c = Math.cos(sg * 0.12), s = Math.sin(sg * 0.12), xm = sg * (hb + 0.155), ym = y + 0.012; B.rbox("paint", 0.215, 0.135, 0.125, 0.04, xm, ym, z, sg * 0.12); B.box("dark", 0.193, 0.117, 0.006, xm - s * 0.0615, ym, z - c * 0.0615, sg * 0.12); B.box("mirror", 0.182, 0.106, 0.004, xm - s * 0.064, ym, z - c * 0.064, sg * 0.12); B.rbox("dark", 0.13, 0.04, 0.07, 0.015, sg * (hb + 0.035), ym - 0.058, z, sg * 0.12); P.mir = [Math.abs(xm), ym, z - 0.10]; (P.mirG = P.mirG || []).push([xm - s * 0.067, ym, z - c * 0.067, Math.PI + sg * 0.12, 0.178, 0.102]); continue; }      // v338: 運転席から見えるドアミラーを実物の大きさに
      if(B.hi && q >= 2 && m.big){ B.rbox("dark", 0.19, 0.34, 0.07, 0.025, x, y, z, sg * 0.12); B.box("mirror", 0.165, 0.31, 0.004, x - Math.sin(sg * 0.12) * 0.037, y, z - 0.037, sg * 0.12); (P.mirG = P.mirG || []).push([x - Math.sin(sg * 0.12) * 0.041, y, z - 0.041, Math.PI + sg * 0.12, 0.16, 0.30]); B.box("dark", dx, 0.016, 0.02, sg * (hb + dx / 2), y + 0.1, z + 0.01); B.box("dark", dx, 0.016, 0.02, sg * (hb + dx / 2), y - 0.1, z + 0.01); continue; }
      if(m.mid){ B.box("dark", 0.05, 0.16, 0.1, x, y, z); B.box("dark", dx, 0.025, 0.03, sg * (hb + dx / 2), y - 0.05, z); if(q >= 1) B.box("mirror", 0.04, 0.13, 0.004, x, y, z - 0.052); continue; }      // v94b: 軽トラの小さなミラー
      if(q >= 1){ if(m.big) B.box("mirror", 0.06, 0.26, 0.004, x, y, z - 0.082); else B.box("mirror", 0.085, 0.058, 0.004, x, y + 0.004, z - 0.101); }
      if(m.big){ B.box("dark", 0.07, 0.3, 0.16, x, y, z); B.box("dark", dx, 0.016, 0.02, sg * (hb + dx / 2), y + 0.1, z); B.box("dark", dx, 0.016, 0.02, sg * (hb + dx / 2), y - 0.1, z); }
      else { B.rbox("paint", 0.1, 0.08, 0.2, 0.03, x, y, z, sg * 0.2); B.box("dark", dx, 0.03, 0.045, sg * (hb + dx / 2), y - 0.035, z); } }
  }
  /* ドアの合わせ目・取っ手（側面に貼る） */
  function addDoors(B, S, P, q){
    if(!S.gh.seams || q < 1) return;
    const sf = mkSurf(S, P), g = S.gh;
    for(const sg of [1, -1]){ const f = sf.S(sg);
      for(const zz of g.seams){ const yTop = P.yT(zz) - 0.02;
        const y0 = P.yb(zz) + 0.12, y1 = yTop, n = q >= 2 ? 6 : 3;
        for(let k = 0; k < n; k++){ const ya = y0 + (y1 - y0) * k / n, yb2 = y0 + (y1 - y0) * (k + 1) / n, a = f(zz - 0.0035, ya), b = f(zz + 0.0035, ya), c = f(zz + 0.0035, yb2), d = f(zz - 0.0035, yb2), o = 0.006;
          const P3 = (qq) => [qq.p[0] + qq.n[0] * o, qq.p[1] + qq.n[1] * o, qq.p[2] + qq.n[2] * o]; B.quadN("dark", P3(a), P3(b), P3(c), P3(d), a.n); } }
      for(const zz of g.handles || []){ const yy = P.yT(zz) - 0.1; const a = f(zz - 0.07, yy - 0.012), b = f(zz + 0.07, yy - 0.012), c = f(zz + 0.07, yy + 0.012), d = f(zz - 0.07, yy + 0.012), o = 0.012;
        const P3 = (qq) => [qq.p[0] + qq.n[0] * o, qq.p[1] + qq.n[1] * o, qq.p[2] + qq.n[2] * o]; B.quadN("chrome", P3(a), P3(b), P3(c), P3(d), a.n); }
    }
  }

  /* ---------- 出力 ---------- */
  const AIPAL = { paint: [0xffffff, 1], glass: [0x2c353d, 2], trim: [0x232527, 0], under: [0x161616, 0], tire: [0x141414, 0], rim: [0xa8acb0, 3], lamp: [0xf4f0e2, 4], tail: [0xb3160f, 6], plate: [0xf4f4ee, 0], plateK: [0xf2d84a, 0], chrome: [0xc4c8cc, 3], dark: [0x0f1012, 0], red: [0xc02018, 0], amber: [0xe89a20, 0], white: [0xe6e6e0, 0], body2: [0xd8dadc, 1], green: [0x2b6c3f, 0], blue: [0x1f4d8c, 0], blue2: [0x4a86cc, 0], gray: [0x8d9094, 0], box: [0xe6e8ea, 0], steel: [0xc3c6c9, 1.0], gun: [0x2b2d31, 3], lvNavy: [0x1b2c66, 0], lvRoyal: [0x2c5cc0, 0], lvTeal: [0x1f9fb0, 0], lvBlue: [0x2d5fa8, 0], lvPink: [0xd83a58, 0], lvGreen: [0x3f9a55, 0], lvSky: [0x5ab8e6, 0], jacket: [0x2a2c30, 0], jeans: [0x2a2f3a, 0], mirror: [0x7d8b97, 3], andon: [0xf3ecd2, 4], plateTx: [0x1f5a3a, 0], led: [0xffb030, 4], lvLB: [0x6fb7d8, 0], lvNavy2: [0x284a8c, 0], lvCyan: [0x3cc3e2, 0], lvPink2: [0xd9668a, 0], lvBlue3: [0x2f4f9a, 0], bar: [0xc0c4c8, 0], gloss: [0x0d0e11, 2], glassD: [0x10151a, 2], ivory: [0xefe8d6, 0], frameR: [0xc8303a, 0], green2: [0x2e8b57, 0], plateTxK: [0x202020, 0], glassT: [0x46525c, 2] };
  function toMerged(B, pal){
    const pos = [], nrm = [], col = [], pnt = [];
    for(const [k, g] of Object.entries(B.g)){ const pp = (pal && pal[k]) || AIPAL[k] || [0x888888, 0], c = new THREE.Color(pp[0]);
      for(let i = 0; i < g.p.length; i++){ pos.push(g.p[i]); nrm.push(g.n[i]); } for(let i = 0; i < g.p.length / 3; i++){ col.push(c.r, c.g, c.b); pnt.push(pp[1]); } }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute("aPaint", new THREE.Float32BufferAttribute(pnt, 1));
    return geo;
  }
  Builder.prototype.shiftZ = function(dz){ for(const g of Object.values(this.g)) for(let i = 2; i < g.p.length; i += 3) g.p[i] += dz; };
  V.build = (name, q, hi) => { const B = new Builder(), S = SPEC[name]; B.hi = !!hi; B.wstyle = (S.wheels && S.wheels.style) || S.wstyle || "";
    if(S.custom){ S.custom(B, q); return { B, S, P: null }; }
    const { P } = buildBody(B, S, q); addFx(B, S, P, q); addWheels(B, S, P, q); addMirrors(B, S, P, q); addDoors(B, S, P, q);
    if(S.zo){ B.shiftZ(S.zo); for(const w of B.wheels) w.z += S.zo; }       // 車輪の位置も車体と同じだけずらす（この後の extra の車輪は最初から最終位置）
    if(S.extra) S.extra(B, q, P);
    return { B, S, P }; };
  V.ai = (name, lod) => { const { B } = V.build(name, lod === undefined ? 1 : lod); return toMerged(B, null); };
  V.toMerged = toMerged; V.AIPAL = AIPAL;
  /* ================= 自分の車（細部まで作る・車輪は回る/曲がる・車内あり）=================
     V.hi(name, opt) → THREE.Group。 g.userData: { body, cab, wheels, eye, drive(v, dt, steer), update(C), setPaint(color), setSky(color) }
     車内の座標も同じ（+z 前・+x 左・y 上）。右ハンドルなので運転席は x < 0 */
  const PALH = Object.assign({}, AIPAL, {
    glass: [0x1c262c, 2], tire: [0x131313, 0],
    dash: [0x24272b, 7], dashHi: [0x32363c, 7], visor: [0x17181a, 7], door: [0x30333a, 7], doorLow: [0x26272a, 0], carpet: [0x2a2928, 0],
    head: [0xc2c0b8, 0], pillarA: [0x4f5154, 0], pillarB: [0x4f5154, 0], seat: [0x3a3835, 0], seatLt: [0x4b4743, 0], steer: [0x1a1a1b, 7],
    metalS: [0x9a9ea4, 3], steelH: [0xb9bcc0, 3], shelf: [0x222324, 0], discM: [0x4a4d50, 0], spoke: [0xcdd0d4, 3], calip: [0x2d2f32, 0], barrel: [0x2a2c2f, 0], rubber: [0x161617, 0],
  });
  const R2D = Math.PI / 180;
  function canvasT(w, h, draw){ const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.needsUpdate = true; return t; }
  function toGeo(B, pal, keys, excl){      // Builder の一部の群だけを BufferGeometry にする
    const sub = new Builder(); for(const [k, g] of Object.entries(B.g)){ if(keys ? keys.indexOf(k) < 0 : false) continue; if(excl && excl.indexOf(k) >= 0) continue; sub.g[k] = g; }
    return toMerged(sub, pal);
  }
  /* ---------- 車輪 1 つ（原点は車輪の中心・車軸は x）---------- */
  function lathe(Bw, k, prof, seg){      // prof: [ρ, a]（a は車軸方向）
    const pts = prof.map((p) => new THREE.Vector2(p[0], p[1])), g = new THREE.LatheGeometry(pts, seg); g.rotateZ(-Math.PI / 2); Bw.geo(k, g, null); }
  function buildWheel(w){
    const Bw = new Builder(), r = w.r, tw = w.tw, sg = w.sg, seg = 30, a0 = sg * tw * 0.495, hi = tw;
    const one = (off) => {      // 1 本分のタイヤ（off: 車軸方向のずれ）
      const prof = [[0.61, -0.40], [0.66, -0.48], [0.80, -0.505], [0.93, -0.495], [0.985, -0.43], [1.0, -0.33], [1.0, 0.33], [0.985, 0.43], [0.93, 0.495], [0.80, 0.505], [0.66, 0.48], [0.61, 0.40]].map((p) => [p[0] * r, p[1] * tw + off]);
      lathe(Bw, "tire", prof, seg); };   // v338: 面が内向きで外から見えなかったタイヤを直した
    one(0);
    if(w.dual){ one(-sg * tw * 1.1); Bw.cyl("barrel", r * 0.5, r * 0.5, tw * 1.1, 14, -sg * tw * 0.55, 0, 0, "x"); }
    // ホイール: 内側の筒・縁の輪・ブレーキの円板・5 本のスポーク・中心のふた
    const rr0 = r * 0.585;
    { const g = new THREE.CylinderGeometry(rr0, rr0, tw * 0.95, seg, 1, true); g.rotateZ(Math.PI / 2); g.translate(sg * tw * 0.03, 0, 0); Bw.geo("barrel", g, null); }
    Bw.disc("barrel", rr0 * 1.0, seg, a0 - sg * tw * 0.42, 0, 0, sg);
    Bw.disc("spoke", r * 0.668, seg, a0, 0, 0, sg, rr0 * 0.97);
    Bw.disc("discM", r * 0.52, seg, a0 - sg * tw * 0.30, 0, 0, sg, r * 0.18);
    Bw.disc("dark", r * 0.20, 14, a0 - sg * tw * 0.31, 0, 0, sg);
    const n = [sg, 0, 0], ph = 0.31;
    if(w.st === "steel" || w.st === "bus" || w.st === "cap"){      // v94b: 鉄のホイール・キャップ（スポークの代わりに円板と穴・ハブ）
      Bw.disc(w.st === "cap" ? "spoke" : "steelH", r * 0.6, seg, a0 - sg * tw * 0.04, 0, 0, sg);
      const nh = w.st === "bus" ? 8 : w.st === "cap" ? 8 : 6; for(let i = 0; i < nh; i++){ const a = i * Math.PI * 2 / nh + 0.2; Bw.disc("dark", r * 0.07, 6, a0 - sg * tw * 0.035, Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, sg); }
      const hubR = r * (w.st === "bus" ? 0.3 : 0.22); Bw.cyl(w.st === "bus" ? "spoke" : "steelH", hubR, hubR, 0.04, 16, a0 - sg * tw * 0.02, 0, 0, "x");
      const ns = w.st === "bus" ? 10 : w.st === "cap" ? 0 : 6; for(let i = 0; i < ns; i++){ const a = i * Math.PI * 2 / ns; Bw.cyl("spoke", r * 0.028, r * 0.028, 0.03, 6, a0 + sg * 0.004, Math.cos(a) * hubR * 0.72, Math.sin(a) * hubR * 0.72, "x"); }
      Bw.disc("dark", hubR * 0.4, 10, a0 + sg * 0.0, 0, 0, sg);
    } else
    for(let i = 0; i < (w.st === "two" ? 10 : 5); i++){ if(w.st === "two"){ const a = ph + Math.floor(i / 2) * Math.PI * 2 / 5 + (i % 2 ? 0.17 : -0.17), ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca, xf = a0 - sg * tw * 0.04;
        const q2 = (rho, wd) => [xf + sg * 0.004, ca * rho * r + px * wd * r, sa * rho * r + pz * wd * r]; Bw.quadN("spoke", q2(0.17, -0.03), q2(0.17, 0.03), q2(0.62, 0.045), q2(0.62, -0.045), n); continue; } const a = ph + i * Math.PI * 2 / 5, ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca, xf = a0 - sg * tw * 0.04, dep = (rho) => xf - sg * tw * 0.06 * (1 - rho / 0.6);
      const q2 = (rho, wd, dd) => [dep(rho) + sg * (dd || 0), ca * rho * r + px * wd * r, sa * rho * r + pz * wd * r];
      Bw.quadN("spoke", q2(0.17, -0.075, 0.004), q2(0.17, 0.075, 0.004), q2(0.62, 0.12, 0.004), q2(0.62, -0.12, 0.004), n);
      // 側面の縁（スポークの厚み）
      Bw.quadN("discM", q2(0.17, 0.075, 0.004), q2(0.17, 0.075, -0.02), q2(0.62, 0.12, -0.02), q2(0.62, 0.12, 0.004), [0, px, pz]);
      Bw.quadN("discM", q2(0.17, -0.075, 0.004), q2(0.17, -0.075, -0.02), q2(0.62, -0.12, -0.02), q2(0.62, -0.12, 0.004), [0, -px, -pz]); }
    if(!(w.st === "steel" || w.st === "bus" || w.st === "cap")) Bw.disc("spoke", r * 0.19, 16, a0 - sg * tw * 0.01, 0, 0, sg); Bw.disc("dark", r * 0.12, 14, a0 - sg * tw * 0.005 + sg * 0.003, 0, 0, sg);
    const spin = toGeo(Bw, PALH);
    const Bc = new Builder();      // キャリパー（回らない）: 円板の上の方
    Bc.rbox("calip", tw * 0.22, r * 0.32, r * 0.24, 0.012, 0, r * 0.36, r * 0.1);
    const calip = toGeo(Bc, PALH); calip.translate(a0 - sg * tw * 0.36, 0, 0);
    return { spin, calip };
  }

  /* ---------- 車内 ---------- */
  function dialFace(g, cx, cy, r, major, minorPer, lbl, ang0, sweep, redFrom){
    const grd = g.createRadialGradient(cx, cy, r * 0.05, cx, cy, r); grd.addColorStop(0, "#1c2026"); grd.addColorStop(1, "#0a0c0f");
    g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#4a5058"; g.lineWidth = r * 0.045; g.beginPath(); g.arc(cx, cy, r * 0.985, 0, Math.PI * 2); g.stroke();
    const pol = (a, rad) => [cx + Math.sin(a * R2D) * rad, cy - Math.cos(a * R2D) * rad];
    if(redFrom !== undefined){ g.strokeStyle = "#d8301e"; g.lineWidth = r * 0.06; g.beginPath(); const a1 = ang0 + sweep * redFrom, a2 = ang0 + sweep; g.arc(cx, cy, r * 0.83, (a1 - 90) * R2D, (a2 - 90) * R2D); g.stroke(); }
    for(let i = 0; i <= major; i++){ const a = ang0 + sweep * i / major, p1 = pol(a, r * 0.78), p2 = pol(a, r * 0.93);
      g.strokeStyle = "#f2f2ee"; g.lineWidth = r * 0.034; g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
      const tp = pol(a, r * 0.62); g.fillStyle = "#f0f0ea"; g.font = "bold " + Math.round(r * 0.19) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(lbl(i)), tp[0], tp[1]);
      if(i < major) for(let m = 1; m < minorPer; m++){ const a2 = ang0 + sweep * (i + m / minorPer) / major, q1 = pol(a2, r * 0.85), q2 = pol(a2, r * 0.93); g.strokeStyle = "#a9adb2"; g.lineWidth = r * 0.016; g.beginPath(); g.moveTo(q1[0], q1[1]); g.lineTo(q2[0], q2[1]); g.stroke(); } }
  }
  function clusterTex(){      // 計器盤の文字盤（左: エンジン回転計・右: 速度計）
    return canvasT(1024, 364, (g, w, h) => {
      g.fillStyle = "#0b0d10"; g.fillRect(0, 0, w, h);
      const r = h * 0.43, cy = h * 0.5;
      dialFace(g, w * 0.185, cy, r, 8, 2, (i) => i, -135, 270, 6.5 / 8);
      dialFace(g, w * 0.815, cy, r, 9, 2, (i) => i * 20, -135, 270, undefined);
      g.fillStyle = "#9aa0a6"; g.font = "bold " + Math.round(r * 0.13) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("x1000 r/min", w * 0.185, cy + r * 0.36); g.fillText("km/h", w * 0.815, cy + r * 0.36);
      // 警告灯（消灯の暗い色）
      const ic = [["#5a1a14", w * 0.40], ["#5a4a14", w * 0.44], ["#164a22", w * 0.56], ["#14304e", w * 0.60]];
      for(const [c, x] of ic){ g.fillStyle = c; g.beginPath(); g.arc(x, h * 0.13, h * 0.032, 0, Math.PI * 2); g.fill(); }
    });
  }
  function digitalTex(){      // v94: 液晶メーターの枠（左: 運転支援の表示・右: 燃費とハイブリッドの表示。中央の数字は別の板）
    return canvasT(1024, 364, (g, w, h) => {
      g.fillStyle = "#06080a"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#1f2a33"; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = "#3fa9f5"; for(let i = 0; i < 10; i++) g.fillRect(w * 0.06 + i * 22, h * 0.72, 16, -h * (0.08 + 0.04 * Math.sin(i)));
      g.strokeStyle = "#cfd6dc"; g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.1, h * 0.55); g.lineTo(w * 0.16, h * 0.25); g.moveTo(w * 0.26, h * 0.55); g.lineTo(w * 0.2, h * 0.25); g.stroke();
      g.fillStyle = "#7be08a"; g.font = "bold 44px sans-serif"; g.textAlign = "center"; g.fillText("READY", w * 0.82, h * 0.3);
      g.fillStyle = "#8c959c"; g.font = "bold 30px sans-serif"; g.fillText("27.4 km/L", w * 0.82, h * 0.6);
      g.fillStyle = "#2b3a46"; g.fillRect(w * 0.7, h * 0.72, w * 0.24, 12); g.fillStyle = "#3fa9f5"; g.fillRect(w * 0.7, h * 0.72, w * 0.15, 12);
    });
  }
  function screenTex(){      // 中央の画面（地図風の絵）
    return canvasT(512, 256, (g, w, h) => {
      g.fillStyle = "#0e1a24"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#1b2b38"; g.fillRect(0, 26, w, h - 26);
      g.strokeStyle = "#3a5368"; g.lineWidth = 3; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for(let i = 0; i < 9; i++){ g.beginPath(); g.moveTo(rnd() * w, 26); g.lineTo(rnd() * w, h); g.stroke(); }
      for(let i = 0; i < 6; i++){ g.beginPath(); g.moveTo(0, 30 + rnd() * (h - 30)); g.lineTo(w, 30 + rnd() * (h - 30)); g.stroke(); }
      g.strokeStyle = "#e9b43a"; g.lineWidth = 6; g.beginPath(); g.moveTo(40, h - 30); g.lineTo(150, h - 100); g.lineTo(260, h - 110); g.lineTo(330, 90); g.lineTo(450, 70); g.stroke();
      g.fillStyle = "#4fa3ff"; g.beginPath(); g.moveTo(150, h - 82); g.lineTo(163, h - 112); g.lineTo(137, h - 112); g.fill();
      g.fillStyle = "#0a1016"; g.fillRect(0, 0, w, 26); g.fillStyle = "#d7dde2"; g.font = "bold 18px sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillText("MAP", 10, 13); g.textAlign = "right"; g.fillText("12:00", w - 10, 13);
      g.fillStyle = "#0a1016"; g.fillRect(0, h - 34, w, 34); g.fillStyle = "#9fb0bd"; g.textAlign = "center"; for(let i = 0; i < 4; i++) g.fillText(["MENU", "AUDIO", "NAVI", "AIR"][i], w * (i + 0.5) / 4, h - 17);
    });
  }
  function mirrorTex(){ return canvasT(128, 32, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#c9d6e0"); gr.addColorStop(0.46, "#dfe6ea"); gr.addColorStop(0.5, "#6d7176"); gr.addColorStop(1, "#4a4c4f"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(20,24,28,0.5)"; g.fillRect(0, h * 0.5, w, 3); }); }

  /* 計器盤の下の「ダッシュボード」の断面（z, y）。運転席側（pD）は計器の覆いが盛り上がる。p[0] がフロントガラスの根もと、最後が足もと */
  const DASH_D = [[1.06, 0.955], [0.97, 0.985], [0.80, 1.040], [0.66, 1.078], [0.600, 1.092], [0.585, 1.075], [0.66, 1.062], [0.665, 1.055], [0.600, 0.89], [0.62, 0.86], [0.72, 0.72], [0.85, 0.50], [1.02, 0.30]];
  const DASH_P = [[1.06, 0.955], [0.97, 0.975], [0.88, 0.995], [0.80, 1.003], [0.765, 1.000], [0.752, 0.985], [0.752, 0.965], [0.752, 0.94], [0.74, 0.80], [0.72, 0.70], [0.74, 0.58], [0.86, 0.46], [1.02, 0.30]];
  const dashBump = (x, dx) => { x -= dx || 0; return sstep(-0.70, -0.62, x) * (1 - sstep(-0.14, -0.06, x)); };
  const dashCol = (x, tf) => DASH_P.map((p, k) => { const b = dashBump(x, tf.dx), d = DASH_D[k]; return tf([p[0] + (d[0] - p[0]) * b, p[1] + (d[1] - p[1]) * b]); });
  function dashFaceAt(x, y, tf){       // 面の上の点と、運転席の方を向く法線
    const c = dashCol(x, tf);
    for(let k = 7; k < 10; k++){ const a = c[k], b = c[k + 1]; if(y <= a[1] && y >= b[1]){ const t = (a[1] - y) / (a[1] - b[1]), z = a[0] + (b[0] - a[0]) * t, dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy); return { p: [x, y, z], n: [0, -dz / l, dy / l] }; } }
    const a = c[7]; return { p: [x, y, a[0]], n: [0, 0.1, -0.995] };
  }

  function buildInterior(S, P, Bc, ud){
    const g = S.gh, z0 = g.z0 + (S.zo || 0), gz = P.gz, winP = P.winPi, FSn = P.FSn, nF = P.nF, cb = S.cab || {};
    const drvX = cb.x === undefined ? -0.37 : cb.x, zo = S.zo || 0, flY = cb.floorY, dyF = flY === undefined ? 0 : flY - 0.34;
    const bz = z0 - 0.02, by = P.yT(g.z0) - 0.012, kz = cb.kz || 1, kUp = cb.kUp || 1, kDn = cb.kDn || 1, tf = (p) => [bz + (p[0] - 1.06) * kz, by + (p[1] > 0.955 ? (p[1] - 0.955) * kUp : (p[1] - 0.955) * kDn)]; tf.dx = drvX + 0.37;     // 乗用車の断面（根もとが 1.06, 0.955）を、この車のフロントガラスの根もとへ移す
    // ---- 内張りの殻（床・ドア内張り・ピラー・天井）: 窓の所は穴 ----
    { const rings = gz.map((zl) => {
        const h = P.ghH(zl), hbl = h[0][0], yB = h[0][1], hw = P.hw(zl), yfl = flY === undefined ? P.yb(zl) + 0.15 : flY, xd = Math.max(0.25, hbl - 0.055), xo = Math.max(xd, hw * sideProf(0.45) - 0.075), z = zl + zo;
        const L = [[0, yfl], [xo * 0.72, yfl], [xo * 0.92, yfl + 0.06], [xo, yfl + 0.2], [xo, Math.max(yfl + 0.3, yB - 0.2)], [xd + 0.012, yB - 0.06], [xd, yB]].concat(h.slice(1));
        const o = []; for(const p of L) o.push([p[0], p[1], z]); for(let k = L.length - 2; k >= 0; k--) o.push([-L[k][0], L[k][1], z]); return o; });
      const nL = (rings[0].length + 1) / 2, ob = 6;      // ob: 窓の下のふち（belt）の点の番号
      const cls = (i, j) => {
        const jl = j < nL - 1 ? j : (rings[0].length - 2 - j), zm = (gz[i] + gz[i + 1]) / 2;
        if(jl < 2) return "carpet"; if(jl === 2) return "doorLow"; if(jl < ob) return "door";
        const jg = jl - ob, aPil = zm > g.win[0][3] - 0.04 - (g.aPx || 0), bPil = zm > g.win[1 < g.win.length ? 1 : 0][3] - 0.06 && zm < g.win[0][1] + 0.1;
        const inner = aPil ? "pillarA" : (bPil ? "pillarB" : "head");
        if(jg <= nF - 2) return (Q) => clipQuad(Bc, Q, [gz[i], gz[i + 1]], j < nL - 1 ? [FSn[jg], FSn[jg + 1]] : [FSn[jg + 1], FSn[jg]], winP, false, "pillarB");
        if(jg <= nF) return inner;
        if(zm > g.zr1 + 0.03 && zm < g.z0 - 0.03) return null; { const mg = Math.min(0.03, (g.zr2 - g.z1) * 0.2); if(zm < g.zr2 - mg && zm > g.z1 + mg) return null; }
        return "head"; };
      gridMesh(Bc, rings, cls, false, false, -0.028);
      // 後ろ（リアシートの背・荷室との仕切り）
      const rr0 = rings[0]; const fan = []; for(const p of rr0) fan.push(p); const zE = rr0[0][2] + 0.03;
      for(let k = 1; k < fan.length - 1; k++) Bc.tri("shelf", [fan[0][0], fan[0][1], zE], [fan[k][0], fan[k][1], zE], [fan[k + 1][0], fan[k + 1][1], zE], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    }
    // ---- ダッシュボード（断面を x に並べた面）----
    { const xw = cb.xw || 0.8, xs = []; for(let i = 0; i <= 38; i++) xs.push(-xw + 2 * xw * i / 38);
      const rings = xs.map((x) => dashCol(x, tf).map((p) => [x, p[1], p[0]]));
      gridMesh(Bc, rings, () => "dash", false, false, 0);
      const e = tf([0.583, 1.086]); Bc.rbox("dashHi", 0.52, 0.012, 0.02, 0.004, drvX + 0.01, e[1] + 0.001, e[0]);
    }
    // ---- 計器盤（面に貼る）----
    const fT = tf(DASH_D[7]), fB = tf(DASH_D[8]), fl = Math.hypot(fT[0] - fB[0], fT[1] - fB[1]);
    let cz = (fT[0] + fB[0]) / 2, cy = (fT[1] + fB[1]) / 2, nz = -(fT[1] - fB[1]) / fl, ny = (fT[0] - fB[0]) / fl;       // 運転席の方を向く法線（z, y）
    if(cb.binn){ const bn = cb.binn;       // バス: ハンドルのすぐ向こうに計器の覆い（ひさし）を立て、その面に計器盤を貼る
      ny = Math.sin(bn.tilt); nz = -Math.cos(bn.tilt); cy = bn.y + ny * bn.d / 2; cz = bn.z + nz * bn.d / 2;
      Bc.rbox("dash", bn.w, bn.h, bn.d, 0.05, drvX, bn.y, bn.z, 0, bn.tilt, 0); Bc.rbox("dashHi", bn.w * 0.9, 0.012, 0.05, 0.004, drvX, bn.y + bn.h / 2 * Math.cos(bn.tilt) + 0.002, bn.z + 0.02 + (bn.h / 2) * Math.sin(bn.tilt), 0, bn.tilt, 0); }
    { const clu = new THREE.Group(); const Xv = new THREE.Vector3(-1, 0, 0), Zv = new THREE.Vector3(0, ny, nz), Yv = new THREE.Vector3().crossVectors(Zv, Xv);
      clu.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xv, Yv, Zv)); clu.position.set(drvX + 0.0, cy, cz); clu.position.addScaledVector(Zv, 0.004);
      const W = 0.5, H = W * 364 / 1024, face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: clusterTex() })); clu.add(face);
      const needleG = (len) => { const sh = new THREE.Shape(); sh.moveTo(-0.0026, -0.012); sh.lineTo(0.0026, -0.012); sh.lineTo(0.0009, len); sh.lineTo(-0.0009, len); sh.closePath(); return new THREE.ShapeGeometry(sh); };
      const nm = new THREE.MeshBasicMaterial({ color: 0xff6a2b, side: THREE.DoubleSide }), cap = new THREE.MeshBasicMaterial({ color: 0x15181b });
      const mkN = (px) => { const n = new THREE.Mesh(needleG(H * 0.43 * 0.86), nm); n.position.set(px, 0, 0.0025); clu.add(n); const c = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 14), cap); c.position.set(px, 0, 0.0035); clu.add(c); return n; };
      ud.nTacho = mkN((0.185 - 0.5) * W); ud.nSpeed = mkN((0.815 - 0.5) * W);
      const midC = document.createElement("canvas"); midC.width = 256; midC.height = 192; const midT = new THREE.CanvasTexture(midC);
      const mid = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.075), new THREE.MeshBasicMaterial({ map: midT })); mid.position.set(0, -0.004, 0.002); clu.add(mid);
      ud.mid = { c: midC, t: midT, key: "" };
      if(cb.digital){      // v94: プリウスの 7 インチの液晶メーター（針はなく、中央の数字が速度）。ハンドルの上の奥（トップマウント）
        face.material.map = digitalTex(); face.scale.set(0.62, 0.62, 1);
        clu.children.forEach((o) => { if(o !== face) o.visible = false; }); mid.visible = true; mid.scale.set(1.55, 1.12, 1); mid.position.set(0.0, 0.0, 0.003); }
      ud.clu = clu; ud.cabItems.push(clu);
    }
    // ---- 中央の画面・空調の吹き出し口 ----
    { const ff = (x, y) => dashFaceAt(x, y, tf), sy = cy - 0.09;
      const f = ff(0.09, by - 0.08), pos = new THREE.Vector3(f.p[0], f.p[1], f.p[2]), nn = new THREE.Vector3(f.n[0], f.n[1], f.n[2]).normalize();
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.135), new THREE.MeshBasicMaterial({ map: screenTex() })); scr.position.copy(pos).addScaledVector(nn, 0.006); scr.lookAt(pos.clone().add(nn)); ud.screen = scr; ud.cabItems.push(scr);
      if(cb.bigScreen){ const bs = cb.bigScreen; scr.scale.set(bs[0] / 0.27, bs[1] / 0.135, 1); scr.position.y += bs[2]; scr.position.z += bs[3] || 0;      // v94: ダッシュの上に立つ大きな画面（プリウス 12.3 インチ）
        Bc.rbox("visor", bs[0] + 0.03, bs[1] + 0.03, 0.025, 0.01, scr.position.x, scr.position.y, scr.position.z - 0.016, 0, -0.18, 0); }
      else patch(Bc, "dark", ff, 0.09, by - 0.08, rr(0.155, 0.078, 0.01, 3, 0), 1, 0.003);
      const vent = (x, y, w, h) => { patch(Bc, "dark", ff, x, y, rr(w, h, 0.012, 3, 0), 1, 0.003); for(let k = -1; k <= 1; k++) patch(Bc, "metalS", ff, x, y + k * h * 0.52, rr(w * 0.86, h * 0.06, 0.002, 2, 0), 1, 0.006); };
      vent(0.40, by - 0.04, 0.075, 0.036); vent(0.60, by - 0.04, 0.075, 0.036); vent(0.72, by - 0.05, 0.05, 0.034);
      patch(Bc, "metalS", ff, 0.46, by - 0.093, rr(0.34, 0.004, 0.001, 2, 0), 1, 0.004);
      for(const [x, y, w, h] of [[0.46, by - 0.235, 0.28, 0.0025], [0.46, by - 0.335, 0.28, 0.0025], [0.18, by - 0.285, 0.0025, 0.055], [0.74, by - 0.285, 0.0025, 0.055]]) patch(Bc, "visor", ff, x, y, rr(w, h, 0.001, 2, 0), 1, 0.004);
    }
    // ---- 天井の部品（バックミラー・サンバイザー・ルームランプ）----
    if(!cb.noRvm){ const e = cb.eye || [-0.37, 1.2, -0.12], rz = z0 - 0.72 + (cb.mirDz || 0), ry = P.yR(z0 - zo - 0.72 - (cb.mirDz || 0)) - 0.065;
      const Br = new Builder(); Br.rbox("visor", 0.25, 0.062, 0.03, 0.012, 0, ry, rz, 0, 0, 0); Br.cyl("visor", 0.011, 0.011, 0.04, 8, 0, ry + 0.045, rz + 0.012, "y");
      const rvmG = new THREE.Group(); rvmG.add(new THREE.Mesh(toGeo(Br, PALH), ud.matCab)); ud.rvmG = rvmG; ud.cabItems.push(rvmG);
      const mm = new THREE.Mesh(new THREE.PlaneGeometry(0.228, 0.052), new THREE.MeshBasicMaterial({ map: mirrorTex(), color: 0xffffff })); mm.position.set(0, ry, rz - 0.0165);
      mm.lookAt(new THREE.Vector3(e[0], e[1], e[2])); ud.rvm = mm; rvmG.add(mm);
      const vy = P.yR(g.zr1 + 0.1) - 0.032; for(const sx of [drvX, -drvX]) Bc.rbox("head", 0.3, 0.014, 0.15, 0.006, sx, vy, g.zr1 + 0.1 + zo, 0, 0.5, 0);
      Bc.rbox("dashHi", 0.12, 0.012, 0.07, 0.004, 0, P.yR(g.zr2 + 0.3) - 0.02, g.zr2 + 0.3 + zo);
    }
    // ---- シート・センターコンソール ----
    const seats = cb.seats || [[drvX, -0.28, 0], [-drvX, -0.28, 0], [-0.4, -0.74, 1], [0.4, -0.74, 1]];
    const seat = (x, zc, rear) => { Bc.rbox("seat", 0.5, 0.13, 0.5, 0.05, x, 0.43 + dyF, zc); Bc.rbox("seat", 0.5, rear ? 0.5 : 0.6, 0.13, 0.05, x, (rear ? 0.76 : 0.8) + dyF, zc - 0.27, 0, -0.27);
      Bc.rbox("seat", 0.255, 0.2, 0.1, 0.045, x, (rear ? 1.03 : 1.2) + dyF, zc - (rear ? 0.36 : 0.42), 0, -0.2); Bc.rbox("seatLt", 0.34, 0.5, 0.01, 0.01, x, 0.83 + dyF, zc - 0.205, 0, -0.27);
      Bc.box("rubber", 0.45, 0.04, 0.4, x, 0.3 + dyF, zc); };
    for(const s of seats) seat(s[0], s[1], s[2]);
    const cx = (cb.console === undefined ? 0 : cb.console);
    if(cb.console !== null){ Bc.rbox("dash", 0.26, 0.2, 0.9, 0.05, cx, 0.5 + dyF, 0.27 + (cb.seatDz || 0)); Bc.rbox("dashHi", 0.2, 0.012, 0.3, 0.004, cx, 0.605 + dyF, 0.4 + (cb.seatDz || 0));
      Bc.rbox("rubber", 0.075, 0.03, 0.1, 0.01, cx, 0.62 + dyF, 0.3 + (cb.seatDz || 0)); Bc.cyl("rubber", 0.009, 0.009, 0.1, 8, cx, 0.66 + dyF, 0.285 + (cb.seatDz || 0), "y"); Bc.rbox("rubber", 0.04, 0.055, 0.04, 0.015, cx, 0.72 + dyF, 0.28 + (cb.seatDz || 0)); }
    // ---- ステアリング ----
    { const hubA = cb.hub || [drvX, 0.82, 0.47], hub = new THREE.Vector3(hubA[0], hubA[1], hubA[2]), baseG = new THREE.Group(); baseG.position.copy(hub); baseG.rotation.x = (cb.tilt || 25) * R2D;
      const Bs = new Builder(), Bk = new Builder(), R = cb.R || 0.178, sc = R / 0.178;
      Bs.geo("steer", new THREE.TorusGeometry(R, 0.0175, 10, 40), null);
      const spoke = (ang, len) => { const ca = Math.cos(ang), sa = Math.sin(ang), c = 0.05 * sc + len / 2; Bs.rbox("steer", len, 0.034, 0.014, 0.006, ca * c, sa * c, -0.004, 0, 0, ang); };
      spoke(-12 * R2D, 0.14 * sc); spoke(180 * R2D + 12 * R2D, 0.14 * sc); spoke(-90 * R2D, 0.12 * sc);
      Bs.cyl("steer", 0.06, 0.066, 0.042, 22, 0, 0, -0.014, "z"); Bs.cyl("dashHi", 0.055, 0.055, 0.006, 22, 0, 0, -0.037, "z"); Bs.cyl("metalS", 0.02, 0.02, 0.004, 14, 0, 0, -0.041, "z");
      for(const sx of [-1, 1]) Bs.rbox("dashHi", 0.05, 0.022, 0.006, 0.003, sx * 0.105 * sc, -0.018, -0.012, 0, 0, sx * 12 * R2D);
      Bk.cyl("dash", 0.052, 0.058, 0.22, 20, 0, 0, 0.11, "z");
      Bk.cyl("rubber", 0.009, 0.009, 0.115, 8, -0.1, 0.012, 0.045, "x"); Bk.cyl("rubber", 0.009, 0.009, 0.115, 8, 0.1, 0.012, 0.045, "x");
      const sm = ud.matCab, steer = new THREE.Mesh(toGeo(Bs, PALH), sm), col = new THREE.Mesh(toGeo(Bk, PALH), sm);
      const sg2 = new THREE.Group(); sg2.add(steer); baseG.add(sg2); baseG.add(col); ud.steerG = sg2; ud.cabItems.push(baseG); }
  }

  /* 路線バスの外側の車体: 四角い箱の角をまるめ、車輪のところをアーチ状にくりぬく。
     BoxGeometry と同じ向き・同じ UV・同じ材質の並び [左(+x), 右(-x), 屋根, 下, 前, 後ろ] にしてあるので、箱に貼っていた模様をそのまま使える */
  V.busBody = (o) => {
    o = o || {};
    const W = o.W || 2.49, Lb = o.L || 10.5, y0 = o.y0 !== undefined ? o.y0 : 0.3, y1 = o.y1 || 3.1, H = Lb / 2, hx0 = W / 2;
    const rr = 0.22, rcF = 0.24, rcR = 0.2, crown = 0.03, hA = 0.84, ra = 0.62, depth = 0.62, arches = o.arches || [2.55, -2.75], NA = 6, nl = 4 + NA + 1, nr = 2 * nl - 1;
    const zset = [];
    for(let k = 0; k <= 8; k++){ const a = k / 8 * Math.PI / 2; zset.push(H - rcF + rcF * Math.sin(a), -(H - rcR + rcR * Math.sin(a))); }
    for(let z = -(H - rcR); z < H - rcF; z += 1.0) zset.push(z);
    for(const zc of arches) for(let k = 0; k <= 18; k++) zset.push(zc + ra * Math.cos(k / 18 * Math.PI));
    zset.sort((a, b) => a - b); const zs = [zset[0]]; for(const z of zset) if(z - zs[zs.length - 1] > 0.006) zs.push(z);
    const yb = (z) => { let y = y0; for(const zc of arches){ const dz = z - zc; if(Math.abs(dz) < ra) y = Math.max(y, y0 + hA * Math.sqrt(Math.max(0, 1 - (dz / ra) * (dz / ra)))); } return y; };
    const dEnd = (z) => { if(z > H - rcF) return rcF * (1 - Math.cos(Math.asin(Math.min(1, (z - (H - rcF)) / rcF)))); if(z < -(H - rcR)) return rcR * (1 - Math.cos(Math.asin(Math.min(1, (-z - (H - rcR)) / rcR)))); return 0; };
    const nS = zs.length, dA = zs.map(dEnd), P = [];
    for(let i = 0; i < nS; i++){ const z = zs[i], d = dA[i], hx = hx0 - d, ytop = y1 - d, r = Math.max(0.03, rr * (1 - d / 0.24)), b = yb(z), yw = ytop - r, Lh = [];
      for(let k = 0; k < 4; k++) Lh.push([hx, b + (yw - b) * k / 3]);
      for(let k = 1; k <= NA; k++){ const th = k / NA * Math.PI / 2; Lh.push([hx - r + r * Math.cos(th), yw + r * Math.sin(th)]); }
      Lh.push([0, ytop + crown * Math.max(0, 1 - d / 0.2)]);
      const R = Lh.map((q) => [q[0], q[1], z]); for(let k = nl - 2; k >= 0; k--) R.push([-Lh[k][0], Lh[k][1], z]); P.push(R); }
    // なめらかな法線（隣り合う面の平均）
    const N = P.map((R) => R.map(() => [0, 0, 0])), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    for(let i = 0; i < nS - 1; i++) for(let k = 0; k < nr - 1; k++){ const a = P[i][k], b = P[i][k + 1], c = P[i + 1][k], n = crs(sub(b, a), sub(c, a)), n2 = crs(sub(P[i][k + 1], P[i + 1][k]), sub(P[i + 1][k + 1], P[i + 1][k]));
      for(const [ii, kk] of [[i, k], [i, k + 1], [i + 1, k], [i + 1, k + 1]]) for(let t = 0; t < 3; t++) N[ii][kk][t] += n[t] + n2[t]; }
    for(const R of N) for(const n of R){ const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
    const G = [[], [], [], [], [], []], vh = y1 - y0;
    const uvOf = (g, p) => g === 0 ? [(H - p[2]) / Lb, (p[1] - y0) / vh] : g === 1 ? [(p[2] + H) / Lb, (p[1] - y0) / vh] : g === 4 ? [(p[0] + hx0) / W, (p[1] - y0) / vh] : g === 5 ? [(hx0 - p[0]) / W, (p[1] - y0) / vh] : [0, 0];
    const push = (g, pa, pb, pc, na, nb, nc) => {      // 三角形を、法線の向きに合わせた巻き順で入れる
      const fn = crs(sub(pb, pa), sub(pc, pa)), av = [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]];
      if(fn[0] * av[0] + fn[1] * av[1] + fn[2] * av[2] < 0){ [pb, pc] = [pc, pb]; [nb, nc] = [nc, nb]; }
      for(const [pp, nn] of [[pa, na], [pb, nb], [pc, nc]]) G[g].push([pp, nn, uvOf(g, pp)]); };
    for(let i = 0; i < nS - 1; i++){ const straight = dA[i] === 0 && dA[i + 1] === 0, zm = (zs[i] + zs[i + 1]) / 2;
      for(let k = 0; k < nr - 1; k++){ const kk = k < nl - 1 ? k : nr - 2 - k; let g;
        if(kk < 3) g = straight ? (k < nl - 1 ? 0 : 1) : (zm > 0 ? 4 : 5); else g = 2;
        push(g, P[i][k], P[i][k + 1], P[i + 1][k], N[i][k], N[i][k + 1], N[i + 1][k]); push(g, P[i + 1][k], P[i][k + 1], P[i + 1][k + 1], N[i + 1][k], N[i][k + 1], N[i + 1][k + 1]); } }
    // 前後の面（平ら）
    for(const [i, g, sg] of [[nS - 1, 4, 1], [0, 5, -1]]){ const R = P[i], cy = (R[0][1] + R[nl - 1][1]) / 2, c = [0, cy, R[0][2]], nn = [0, 0, sg];
      for(let k = 0; k < nr; k++){ const a = R[k], b = R[(k + 1) % nr]; push(g, c, a, b, nn, nn, nn); } }
    // 車輪のアーチの内側（暗い筒と奥の板）
    for(const zc of arches) for(const sg of [1, -1]){ const pts = []; for(let k = 0; k <= 18; k++){ const ph = k / 18 * Math.PI; pts.push([zc + ra * Math.cos(ph), y0 + hA * Math.sin(ph)]); }
      const xo = sg * hx0, xi = sg * (hx0 - depth);
      for(let k = 0; k < 18; k++){ const a = pts[k], b = pts[k + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(zc - m[0], y0 + 0.1 - m[1]) || 1, nn = [0, (y0 + 0.1 - m[1]) / l, (zc - m[0]) / l];
        push(3, [xo, a[1], a[0]], [xi, a[1], a[0]], [xo, b[1], b[0]], nn, nn, nn); push(3, [xi, a[1], a[0]], [xi, b[1], b[0]], [xo, b[1], b[0]], nn, nn, nn); }
      const nd = [sg, 0, 0]; for(let k = 0; k < 18; k++) push(3, [xi, y0, zc], [xi, pts[k][1], pts[k][0]], [xi, pts[k + 1][1], pts[k + 1][0]], nd, nd, nd); }
    const pos = [], nor = [], uv = [], geo = new THREE.BufferGeometry(); let st = 0;
    G.forEach((arr, gi) => { for(const [p, n, u] of arr){ pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(u[0], u[1]); } geo.addGroup(st, arr.length, gi); st += arr.length; });
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return geo;
  };

  V.hi = (name, opt) => {
    opt = opt || {};
    const S = SPEC[name], { B, P } = V.build(name, 2, true), g = new THREE.Group(), ud = g.userData; ud.cabItems = [];
    const matBody = opt.mat || V.makeMat(), matGlass = V.makeMat({ glass: true, rainGlass: true }), matCab = V.makeMat({ cabin: true, side: THREE.DoubleSide });
    matCab.userData.U.uCabin.value.set(0.55, 0.95); ud.matBody = matBody; ud.matCab = matCab; ud.matGlass = matGlass;
    if(opt.color) matBody.userData.U.uPaint.value.copy(opt.color);
    ud.setPaint = (c) => matBody.userData.U.uPaint.value.copy(c);
    const body = new THREE.Group(); g.add(body); ud.body = body;
    const bm = new THREE.Mesh(toGeo(B, PALH, null, ["glass"]), matBody); bm.castShadow = true; body.add(bm);
    const gm = new THREE.Mesh(toGeo(B, PALH, ["glass"]), matGlass); gm.renderOrder = 2; body.add(gm);
    // 車内
    const cab = new THREE.Group(); body.add(cab); ud.cab = cab;
    // v338: 車種ごとの車内（carkit.js）。無い車（バスなど）は、前からの共通の車内
    const CK = opt.interior !== false && typeof window !== "undefined" && window.__CarKit, ck = CK && S.interior !== false && P ? CK.typeOf(name) : null, kit = ck ? CK.mount(ck, S, P, opt) : null;
    if(kit){ cab.add(kit.group); ud.kit = kit; ud.steerG = null; }
    else if(S.interior !== false && P){ const Bc = new Builder(); buildInterior(S, P, Bc, ud); const cm = new THREE.Mesh(toGeo(Bc, PALH), matCab); cab.add(cm); for(const it of ud.cabItems) cab.add(it); }
    // 車輪
    ud.wheels = []; const frontZ = S.wheels && S.wheels.zf !== undefined ? S.wheels.zf + (S.zo || 0) : undefined, zo = 0;
    const cache = {};
    for(const w of B.wheels){ const key = [w.r, w.tw, w.sg, w.dual].join(); const geo = cache[key] || (cache[key] = buildWheel(w));
      const steer = new THREE.Group(), spin = new THREE.Group(); steer.position.set(w.sg * (w.xs + 0.02 - w.tw / 2), w.r, w.z + zo);
      const wm = new THREE.Mesh(geo.spin, matBody); wm.castShadow = true; spin.add(wm); steer.add(spin);
      const cp = new THREE.Mesh(geo.calip, matBody); steer.add(cp); g.add(steer);
      ud.wheels.push({ steer, spin, r: w.r, front: frontZ !== undefined && Math.abs(w.z - frontZ) < 1e-6 }); }
    { const e = (S.cab && S.cab.eye) || [-0.37, 1.2, -0.12]; ud.eye = { x: e[0], y: e[1], z: e[2], pitch: (S.cab && S.cab.pitch) || 4 }; if(kit) ud.eye = kit.eye; ud.mirAt = P && P.mir; ud.mirG = P && P.mirG && P.mirG.map(p => [p[0], p[1], p[2] + (S.zo || 0), p[3], p[4], p[5]]); }
    // v41.14: ワイパー（フロントガラスの下に 2 本。雨の間は 1.3 秒で 1 往復して、少し休む（周期 2.6 秒）。止まっているときはガラスの下の縁に寄せる）と、ガラスの水滴の面
    const RU = matGlass.userData.RU, rots = [], SW = 1.45, SWP = 1.3, CYC = 2.6;
    if(RU && opt.wipers !== false && S.gh && S.gh.z0 !== undefined && P && P.yR){
      const gh = S.gh, zo = S.zo || 0, hw = Math.hypot(1, (P.yR(gh.zr1) - P.yR(gh.z0)) / (gh.z0 - gh.zr1)), zb = gh.z0 - 0.035 / hw, zt = gh.zr1 + 0.03, yb = P.yR(zb), yt = P.yR(zt);
      const Av = new THREE.Vector3(1, 0, 0), Bv = new THREE.Vector3(0, yt - yb, zt - zb).normalize(), Nv = new THREE.Vector3().crossVectors(Av, Bv).normalize();
      const Ov = new THREE.Vector3(0, yb, zb + zo), hb = P.ghH(zb)[0][0];
      const WP = [[-0.58 * hb, 0.05, 0.92 * hb], [0.12 * hb, 0.05, 0.84 * hb]];   // 運転席側（右）と中央寄りの 2 本（軸の u: 左が +、v: ガラスの下の縁から上、長さ）
      RU.uWO.value.copy(Ov); RU.uWA.value.copy(Av); RU.uWB.value.copy(Bv); RU.uWN.value.copy(Nv);
      RU.uWP1.value.set(WP[0][0], WP[0][1], WP[0][2], 0); RU.uWP2.value.set(WP[1][0], WP[1][1], WP[1][2], 0); RU.uWS.value.set(SW, SWP, CYC);
      const blackM = new THREE.MeshPhongMaterial({ color: 0x0e0f11, shininess: 25, specular: 0x333333 });
      for(const [u, v, L] of WP){
        const h = new THREE.Group(); h.matrixAutoUpdate = false;
        h.matrix.makeBasis(Av, Bv, Nv).setPosition(Ov.x + Av.x * u + Bv.x * v, Ov.y + Av.y * u + Bv.y * v, Ov.z + Av.z * u + Bv.z * v); h.matrixWorldNeedsUpdate = true;
        const rot = new THREE.Group(); h.add(rot);
        const armG = new THREE.BoxGeometry(L, 0.011, 0.009); armG.translate(L / 2, 0, 0.013);
        const bladeG = new THREE.BoxGeometry(L * 0.8, 0.017, 0.012); bladeG.translate(L * 0.6, 0, 0.007);
        const capG = new THREE.CylinderGeometry(0.014, 0.014, 0.022, 10); capG.rotateX(Math.PI / 2); capG.translate(0, 0, 0.011);
        for(const gg of [armG, bladeG, capG]) rot.add(new THREE.Mesh(gg, blackM));
        body.add(h); rots.push(rot); }
    }
    const rainUp = () => {
      if(!rots.length) return;
      const nowS = performance.now() / 1000, rain = V.rainU.value > 0.5;
      if(rain){
        if(!ud._rain){ ud._rain = true; ud._t0 = nowS; ud._r0 = nowS - (CYC - 1.2); ud._sub = -1; }   // 降り始めて 1.2 秒でまず 1 回払う（それまでは休みの状態から始める）
        const rt = nowS - ud._r0, tm = rt % CYC, sub = tm < SWP / 2 ? 0 : (tm < SWP ? 1 : 2), key = Math.floor(rt / CYC) * 3 + sub;
        RU.uRain.value = 1; RU.uRainT.value = nowS - ud._t0; RU.uWipeT.value = rt;
        const th = tm < SWP ? SW * (0.5 - 0.5 * Math.cos(2 * Math.PI * tm / SWP)) : 0; for(const r of rots) r.rotation.z = th;
        if(key !== ud._sub){ ud._sub = key; if(sub < 2 && V.wipeCb) V.wipeCb(sub === 1); }
      } else if(ud._rain){ ud._rain = false; RU.uRain.value = 0; RU.uWipeT.value = -1; for(const r of rots) r.rotation.z = 0; }
    };
    ud.drive = (v, dt, steer) => { for(const w of ud.wheels){ w.spin.rotation.x += v * dt / w.r; if(w.front) w.steer.rotation.y = steer; } };
    ud.dispose = () => { const M = new Set(); g.traverse(o => { if(!o.isMesh || o.name === "carInterior") return; o.geometry.dispose(); M.add(o.material); }); body.traverse(o => { if(o.isMesh && o.name !== "carInterior"){ o.geometry.dispose(); M.add(o.material); } }); for(const w of ud.wheels) w.steer.traverse(o => { if(o.isMesh){ o.geometry.dispose(); M.add(o.material); } }); for(const m of M) m.dispose(); if(kit) kit.dispose(); };   // v338: もう使わない車の GPU の置き場を空ける
    ud.setInside = (inside) => { if(kit) kit.setInside(inside); if(ud.rvmG) ud.rvmG.visible = !inside; };      // 運転席視点では画面上のルームミラー（街側で実際の後方映像を重ねる）を使うので、立体のルームミラーは隠す
    ud.setSky = (c) => { if(kit) kit.setSky(c); if(ud.rvm) ud.rvm.material.color.copy(c).multiplyScalar(1.05); };
    ud.update = (C) => {
      const kmh = Math.abs(C.v || 0) * 3.6, rpm = C.rpm === undefined ? 800 : C.rpm;
      if(ud.nSpeed){ ud.nSpeed.rotation.z = -(-135 + 270 * Math.min(1.04, kmh / 180)) * R2D; ud.nTacho.rotation.z = -(-135 + 270 * Math.min(1.02, rpm / 8000)) * R2D; }
      if(kit) kit.update(C);
      if(ud.steerG) ud.steerG.rotation.z = -(C.wheel || 0);
      matBody.userData.U.uBrake.value = (C.brk || 0) > 0.05 ? 1 : 0;
      rainUp();
      if(ud.mid){ const key = (C.gear || "D") + "|" + Math.round(kmh) + "|" + Math.floor((C.odo || 0) / 100); if(key !== ud.mid.key){ ud.mid.key = key; const c = ud.mid.c.getContext("2d");
        c.fillStyle = "#07090b"; c.fillRect(0, 0, 256, 192); c.textAlign = "center"; c.textBaseline = "middle";
        c.fillStyle = C.gear === "R" ? "#ff7a3a" : "#7be08a"; c.font = "bold 74px sans-serif"; c.fillText(C.gear === "R" ? "R" : "D", 128, 58);
        c.fillStyle = "#e8eef2"; c.font = "bold 58px sans-serif"; c.fillText(String(Math.round(kmh)), 128, 122); c.fillStyle = "#8c959c"; c.font = "bold 22px sans-serif"; c.fillText("km/h   " + ((C.odo || 0) / 1000).toFixed(1) + " km", 128, 168);
        ud.mid.t.needsUpdate = true; } }
    };
    ud.update({ v: 0, rpm: 800, gear: "D", wheel: 0, brk: 0, odo: 0 });
    return g;
  };

  /* ================= バイク（v41.19）=================
     V.bike(opt) → THREE.Group。 g.userData: { body, eye, update(C, dt), setPaint(color), setSky(color), setInside(inside), setCargo(on), matBody }
     v94: ホンダ CB400 スーパーフォア（NC42・全長 2080・軸距 1410・座面高 755・丸目の前照灯・二連メーター）をもとにした 400cc ネイキッド。座標: +z 前・+x 左・y 上。原点は車体の中心の真下（地面）。
     軸距 1.45m（前輪の軸 z=+0.72・後輪の軸 z=-0.73）、前輪 120/70-17（外径 0.60m）、後輪 160/60-17（外径 0.62m）、ステアリングヘッド 25°、座面高 0.80m、ハンドル幅 0.75m。
     ステアリング（フォーク・ハンドル・ヘッドライト・メーター・前輪・ライダーの手）は傾いた軸を中心に回る。ライダーの腕は 2 関節の簡易 IK で、ハンドルを切ると肘が動く。
     運転席視点の目の位置はライダーのヘルメットの中（ヘルメット・バイザーは視点の間だけ隠す）。 */
  const PALB = Object.assign({}, PALH, {
    engine: [0x2a2c30, 0], engineHi: [0x80858c, 3], fin: [0x383a3e, 0], frame: [0x17181a, 0], exh: [0xd4d8dc, 3], exhD: [0x1a1b1c, 0],
    rimM: [0x2d2f33, 3], discB: [0xa5a9ae, 3], hub: [0x8f9398, 3], seatB: [0x1f2022, 0], tireB: [0x121212, 0], rubber: [0x161617, 0],
    sig: [0xe8981c, 4], rad: [0x202225, 0], spring: [0xc8321e, 0], fork: [0xc9cdd2, 3], forkD: [0x2a2c30, 3], cal: [0xb98a2c, 0], chain: [0x2d2a22, 0], bar: [0x24262a, 3],
    jacket: [0x23272e, 0], jackR: [0xc9ccc4, 0], pants: [0x1b1e24, 0], glove: [0x131416, 0], boot: [0x17181b, 0], helm: [0xeceef0, 0], helmS: [0xc33a1d, 0],
    cargo: [0xd7a21c, 0], cargoD: [0x1d1d1f, 0], mirrorH: [0x1b1c1e, 0], mirrorG: [0x78838d, 3],
  });
  const _bQ = new THREE.Quaternion(), _bY = new THREE.Vector3(0, 1, 0), _bM = new THREE.Matrix4(), _bP = new THREE.Vector3(), _bS = new THREE.Vector3(1, 1, 1), _bD = new THREE.Vector3();
  function tubeB(B, k, a, b, r, seg){      // 2 点 a→b をつなぐ円柱（半径 r）
    _bD.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = _bD.length(); if(len < 1e-5) return; _bD.multiplyScalar(1 / len);
    _bQ.setFromUnitVectors(_bY, _bD); _bP.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); _bM.compose(_bP, _bQ, _bS.set(1, 1, 1));
    B.geo(k, new THREE.CylinderGeometry(r, r, len, seg || 8, 1), _bM.clone());
  }
  function quadS(B, k, p, n){      // 四角（4 点・4 つの法線）。法線の向きに合わせた巻き順で三角形にする（なめらかな陰影）
    const e = (i, j, l) => { const ux = p[j][0] - p[i][0], uy = p[j][1] - p[i][1], uz = p[j][2] - p[i][2], vx = p[l][0] - p[i][0], vy = p[l][1] - p[i][1], vz = p[l][2] - p[i][2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, sx = n[i][0] + n[j][0] + n[l][0], sy = n[i][1] + n[j][1] + n[l][1], sz = n[i][2] + n[j][2] + n[l][2];
      if(cx * sx + cy * sy + cz * sz >= 0) B.tri(k, p[i], p[j], p[l], n[i], n[j], n[l]); else B.tri(k, p[i], p[l], p[j], n[i], n[l], n[j]); };
    e(0, 1, 2); e(0, 2, 3);
  }
  /* x 軸まわりの円弧の帯（フェンダー）: 中心 (cy, cz)・半径 R・幅 w・角は +y から +z 側へ th0→th1。外面と内面（R-t）の 2 枚 */
  function arcB(B, k, cx, cy, cz, R, w, th0, th1, n, t){
    for(const [rad, sg] of [[R, 1], [R - (t || 0.006), -1]]) for(let i = 0; i < n; i++){
      const a0 = th0 + (th1 - th0) * i / n, a1 = th0 + (th1 - th0) * (i + 1) / n, P = (a, x) => [cx + x, cy + rad * Math.cos(a), cz + rad * Math.sin(a)], N = (a) => [0, sg * Math.cos(a), sg * Math.sin(a)];
      quadS(B, k, [P(a0, w / 2), P(a0, -w / 2), P(a1, -w / 2), P(a1, w / 2)], [N(a0), N(a0), N(a1), N(a1)]); }
  }
  /* バイクの車輪 1 つ（原点は車軸・車軸は x）: 丸いタイヤ・5 本スポークの鋳造ホイール（両面）・ブレーキディスク（前は両側・後ろは片側）・ハブ */
  function bikeWheelGeo(r, tw, front){
    const Bw = new Builder(), seg = 40, rr = 0.215, h = r - rr;
    const pr = [[rr, -0.38], [rr + 0.25 * h, -0.46], [rr + 0.5 * h, -0.5], [rr + 0.75 * h, -0.465], [rr + 0.92 * h, -0.37], [rr + 0.99 * h, -0.21], [r, 0], [rr + 0.99 * h, 0.21], [rr + 0.92 * h, 0.37], [rr + 0.75 * h, 0.465], [rr + 0.5 * h, 0.5], [rr + 0.25 * h, 0.46], [rr, 0.38]].map((p) => [p[0], p[1] * tw]);
    lathe(Bw, "tireB", pr.reverse(), seg);
    { const g = new THREE.CylinderGeometry(rr * 0.97, rr * 0.97, tw * 0.74, seg, 1, true); g.rotateZ(Math.PI / 2); Bw.geo("engine", g, null); }
    for(const sg of [1, -1]){
      const xo = sg * tw * 0.37;
      Bw.disc("rimM", rr * 1.01, seg, xo, 0, 0, sg, rr * 0.86);                      // リムの縁
      for(let i = 0; i < 5; i++){ const a = 0.31 + i * Math.PI * 2 / 5, rm = (0.05 + rr * 0.88) / 2, len = rr * 0.88 - 0.05;
        Bw.rbox("rimM", 0.014, len, 0.036, 0.005, sg * tw * 0.27, rm * Math.cos(a), rm * Math.sin(a), 0, a, 0);
        // スポークの根もと（太く）と縁（先を広げる）
        Bw.rbox("rimM", 0.014, len * 0.3, 0.06, 0.005, sg * tw * 0.27, (0.05 + len * 0.15) * Math.cos(a), (0.05 + len * 0.15) * Math.sin(a), 0, a, 0);
        Bw.rbox("rimM", 0.014, len * 0.28, 0.07, 0.005, sg * tw * 0.27, (rr * 0.88 - len * 0.14) * Math.cos(a), (rr * 0.88 - len * 0.14) * Math.sin(a), 0, a, 0); }
      Bw.cyl("hub", 0.045, 0.045, tw * 0.62, 16, 0, 0, 0, "x");
      Bw.disc("hub", 0.05, 16, sg * tw * 0.33, 0, 0, sg); }
    // ブレーキディスク（外周が波形のウェーブディスク風に、穴あきの輪）
    const disc = (sg, rO) => { Bw.disc("discB", rO, 40, sg * (tw * 0.36), 0, 0, sg, rO * 0.66); Bw.disc("hub", rO * 0.66, 28, sg * (tw * 0.36), 0, 0, sg, rO * 0.40); for(let i = 0; i < 6; i++){ const a = i * Math.PI / 3 + 0.2; Bw.box("hub", 0.01, rO * 0.30, 0.03, sg * tw * 0.35, rO * 0.52 * Math.cos(a), rO * 0.52 * Math.sin(a), 0, a, 0); } };
    if(front){ disc(1, 0.155); disc(-1, 0.155); } else { disc(-1, 0.13); }
    if(!front){ Bw.disc("hub", 0.095, 30, tw * 0.36, 0, 0, 1, 0.052); for(let i = 0; i < 38; i++){ const a = i / 38 * Math.PI * 2; Bw.box("chain", 0.012, 0.012, 0.012, tw * 0.36 + 0.004, 0.097 * Math.cos(a), 0.097 * Math.sin(a), 0, a, 0); } }   // 後輪の左側のスプロケット
    return toGeo(Bw, PALB);
  }
  function bikeClusterTex(){      // 二連メーター（左: 回転計 0〜12 ×1000rpm・右: 速度計 0〜200km/h）
    return canvasT(1024, 364, (g, w, h) => {
      g.fillStyle = "#0b0d10"; g.fillRect(0, 0, w, h);
      const r = h * 0.43, cy = h * 0.5;
      dialFace(g, w * 0.215, cy, r, 12, 2, (i) => i, -135, 270, 10.6 / 12);
      dialFace(g, w * 0.785, cy, r, 10, 2, (i) => i * 20, -135, 270, undefined);
      g.fillStyle = "#9aa0a6"; g.font = "bold " + Math.round(r * 0.13) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("x1000 r/min", w * 0.215, cy + r * 0.40); g.fillText("km/h", w * 0.785, cy + r * 0.40);
      for(const [c, x] of [["#5a1a14", 0.42], ["#5a4a14", 0.46], ["#164a22", 0.54], ["#14304e", 0.58]]){ g.fillStyle = c; g.beginPath(); g.arc(w * x, h * 0.13, h * 0.034, 0, Math.PI * 2); g.fill(); }
    });
  }

  V.bike = (opt) => {
    opt = opt || {};
    const g = new THREE.Group(), ud = g.userData;
    const matBody = V.makeMat({ shininess: 85 }), matGlass = V.makeMat({ glass: true });
    ud.matBody = matBody; ud.matGlass = matGlass; if(opt.color) matBody.userData.U.uPaint.value.copy(opt.color);
    ud.setPaint = (c) => matBody.userData.U.uPaint.value.copy(c);
    const body = new THREE.Group(); g.add(body); ud.body = body;
    const RAKE = 25 * R2D, HEAD = [0, 0.934, 0.424], AX = [0, Math.cos(RAKE), -Math.sin(RAKE)];       // ステアリングヘッドの位置・軸（上向き）
    const onAx = (u, x, zp) => [x || 0, HEAD[1] + AX[1] * u + Math.sin(RAKE) * 0 + (zp || 0) * Math.sin(RAKE), HEAD[2] + AX[2] * u + (zp || 0) * Math.cos(RAKE)];    // 軸上の u と、軸に垂直で前向きの zp から車体座標へ
    const mesh = (geo, m, cast) => { const o = new THREE.Mesh(geo, m || matBody); if(cast !== false) o.castShadow = true; return o; };

    /* ---------- 車体（ステアリングしない部分）---------- */
    const Bs = new Builder();
    // フレーム（ダイヤモンド＋エンジンを抱えるクレードル）
    for(const sx of [1, -1]){
      tubeB(Bs, "frame", onAx(-0.02, sx * 0.035), [sx * 0.10, 0.62, 0.22], 0.019);            // ヘッドから下がる主管
      tubeB(Bs, "frame", [sx * 0.10, 0.62, 0.22], [sx * 0.115, 0.31, 0.20], 0.018);
      tubeB(Bs, "frame", [sx * 0.115, 0.31, 0.20], [sx * 0.115, 0.30, -0.20], 0.018);         // 下のクレードル
      tubeB(Bs, "frame", [sx * 0.115, 0.30, -0.20], [sx * 0.105, 0.42, -0.29], 0.018);
      tubeB(Bs, "frame", onAx(-0.05, sx * 0.04), [sx * 0.10, 0.90, -0.24], 0.021);            // 上の主管（タンクの下）
      tubeB(Bs, "frame", [sx * 0.10, 0.90, -0.24], [sx * 0.105, 0.42, -0.29], 0.021);
      tubeB(Bs, "frame", [sx * 0.10, 0.80, -0.26], [sx * 0.085, 0.86, -0.70], 0.016);         // シートレール
      tubeB(Bs, "frame", [sx * 0.105, 0.42, -0.29], [sx * 0.09, 0.78, -0.62], 0.013);
      Bs.rbox("frame", 0.02, 0.14, 0.11, 0.008, sx * 0.118, 0.38, -0.27);                    // スイングアームの付け根の板
      Bs.rbox("frame", 0.045, 0.085, 0.50, 0.014, sx * 0.108, 0.34, -0.50, 0, -0.13);        // スイングアーム
      Bs.cyl("frame", 0.016, 0.016, 0.09, 10, sx * 0.108, 0.37, -0.27, "x");
      // ステップ
      tubeB(Bs, "frame", [sx * 0.11, 0.37, -0.10], [sx * 0.19, 0.355, -0.10], 0.012);
      Bs.cyl("exh", 0.013, 0.013, 0.085, 10, sx * 0.235, 0.355, -0.10, "x"); Bs.cyl("rubber", 0.016, 0.016, 0.05, 10, sx * 0.265, 0.355, -0.10, "x");
      tubeB(Bs, "frame", [sx * 0.10, 0.50, -0.50], [sx * 0.20, 0.44, -0.52], 0.011); Bs.cyl("exh", 0.011, 0.011, 0.07, 8, sx * 0.235, 0.44, -0.52, "x");   // 後ろに乗る人のステップ
    }
    tubeB(Bs, "frame", onAx(-0.13), onAx(0.01), 0.034, 12);                                     // ヘッドパイプ
    // エンジン（水冷 4 気筒・前に傾いたシリンダー）
    Bs.rbox("engine", 0.25, 0.24, 0.40, 0.045, 0, 0.36, -0.03);
    Bs.cyl("engineHi", 0.078, 0.078, 0.035, 20, 0.135, 0.38, -0.13, "x"); Bs.cyl("engine", 0.07, 0.07, 0.03, 20, 0.14, 0.38, -0.13, "x");
    Bs.cyl("engineHi", 0.058, 0.058, 0.03, 18, -0.135, 0.40, 0.02, "x"); Bs.cyl("engine", 0.05, 0.05, 0.03, 18, -0.14, 0.40, 0.02, "x");
    Bs.rbox("engine", 0.255, 0.27, 0.20, 0.03, 0, 0.58, 0.115, 0, 0.30);
    for(let i = 0; i < 6; i++){ const t = 0.02 + i * 0.045; Bs.rbox("fin", 0.275, 0.014, 0.215, 0.005, 0, 0.47 + t * Math.cos(0.3), 0.115 - 0.095 * 0 + t * Math.sin(0.3) - 0.01, 0, 0.30); }
    Bs.rbox("engineHi", 0.26, 0.075, 0.19, 0.025, 0, 0.715, 0.15, 0, 0.30);                         // ヘッドカバー
    for(let i = -2; i <= 2; i++) Bs.box("engine", 0.004, 0.06, 0.18, i * 0.05, 0.725, 0.15, 0, 0.30);
    Bs.rbox("rad", 0.27, 0.27, 0.04, 0.01, 0, 0.56, 0.305, 0, 0.18);                                 // ラジエーター
    for(let i = 0; i < 9; i++) Bs.box("frame", 0.262, 0.004, 0.03, 0, 0.45 + i * 0.026, 0.325, 0, 0.18);
    // 排気（4 本のエキゾーストパイプ → 集合 → 右側のマフラー）
    for(const x of [-0.085, -0.028, 0.028, 0.085]){ tubeB(Bs, "exh", [x, 0.60, 0.225], [x * 0.55, 0.43, 0.28], 0.016); tubeB(Bs, "exh", [x * 0.55, 0.43, 0.28], [x * 0.2, 0.25, 0.22], 0.016); }
    Bs.rbox("exh", 0.17, 0.07, 0.26, 0.03, 0, 0.225, 0.08);                                         // エンジン下の集合部
    tubeB(Bs, "exh", [-0.06, 0.225, -0.04], [-0.19, 0.25, -0.16], 0.04);
    tubeB(Bs, "exh", [-0.19, 0.25, -0.16], [-0.205, 0.35, -0.80], 0.062, 14);
    Bs.cyl("exhD", 0.05, 0.05, 0.012, 14, -0.206, 0.355, -0.805, "z"); Bs.cyl("exh", 0.066, 0.066, 0.04, 14, -0.20, 0.34, -0.72, "z");
    tubeB(Bs, "exh", [-0.17, 0.24, -0.1], [-0.215, 0.33, -0.66], 0.072, 14); Bs.cyl("exh", 0.078, 0.078, 0.03, 14, -0.214, 0.33, -0.66, "z");      // v94c: 太いメッキのマフラーと遮熱板
    // タンク・カバー・テール・シート
    Bs.rbox("paint", 0.32, 0.17, 0.43, 0.075, 0, 1.00, 0.17, 0, 0.11); Bs.rbox("white", 0.324, 0.06, 0.3, 0.025, 0, 0.99, 0.15, 0, 0.11);      // v94d: 赤と白のタンク
    Bs.rbox("paint", 0.25, 0.15, 0.20, 0.06, 0, 0.975, 0.36, 0, 0.30);
    Bs.cyl("exh", 0.045, 0.045, 0.012, 16, 0, 1.092, 0.12, "y");
    for(const sx of [1, -1]) Bs.rbox("rubber", 0.018, 0.09, 0.20, 0.008, sx * 0.165, 0.97, 0.12, 0, 0.11);       // タンクの膝あて
    Bs.rbox("seatB", 0.30, 0.075, 0.38, 0.03, 0, 0.855, -0.16);                                       // 乗る人のシート
    Bs.rbox("seatB", 0.26, 0.065, 0.28, 0.026, 0, 0.885, -0.47, 0, -0.07);                            // 後ろのシート
    for(const sx of [1, -1]) Bs.rbox("paint", 0.045, 0.14, 0.32, 0.018, sx * 0.135, 0.82, -0.31);     // サイドカバー
    Bs.rbox("paint", 0.20, 0.105, 0.36, 0.045, 0, 0.935, -0.66, 0, -0.14);                            // テールカウル
    Bs.rbox("frame", 0.17, 0.085, 0.34, 0.03, 0, 0.845, -0.62, 0, -0.14);                              // テールの下の受け皿
    Bs.box("tail", 0.15, 0.048, 0.03, 0, 0.935, -0.85, 0, -0.14); Bs.box("tail", 0.04, 0.046, 0.03, 0.09, 0.935, -0.84, 0, -0.14); Bs.box("tail", 0.04, 0.046, 0.03, -0.09, 0.935, -0.84, 0, -0.14);
    // 後輪の泥除け・ナンバー・ウインカー
    arcB(Bs, "frame", 0, 0.31, -0.73, 0.345, 0.16, -1.7, -0.35, 8);
    tubeB(Bs, "frame", [0, 0.62, -0.82], [0, 0.72, -0.86], 0.012);
    Bs.rbox("frame", 0.18, 0.05, 0.14, 0.012, 0, 0.745, -0.90, 0, 0.55); Bs.rbox("plate", 0.2, 0.105, 0.008, 0.004, 0, 0.74, -0.97, 0, 0.45);
    for(const sx of [1, -1]){ tubeB(Bs, "frame", [sx * 0.10, 0.84, -0.78], [sx * 0.14, 0.86, -0.86], 0.008); Bs.rbox("sig", 0.045, 0.035, 0.05, 0.012, sx * 0.145, 0.865, -0.87); }
    // サスペンション（モノショック）・チェーン・後輪のブレーキ
    tubeB(Bs, "exh", [0, 0.64, -0.33], [0, 0.40, -0.43], 0.013); tubeB(Bs, "spring", [0, 0.60, -0.34], [0, 0.45, -0.41], 0.03, 12);
    Bs.cyl("chain", 0.045, 0.045, 0.01, 20, 0.09, 0.37, -0.255, "x");
    tubeB(Bs, "chain", [0.10, 0.415, -0.255], [0.10, 0.395, -0.73], 0.007); tubeB(Bs, "chain", [0.10, 0.325, -0.255], [0.10, 0.225, -0.73], 0.007);
    Bs.rbox("cal", 0.04, 0.085, 0.07, 0.012, -0.075, 0.40, -0.63, 0, -0.1); tubeB(Bs, "frame", [-0.095, 0.37, -0.50], [-0.075, 0.40, -0.63], 0.012);
    // ブレーキペダル・シフトレバー
    tubeB(Bs, "frame", [-0.13, 0.33, -0.09], [-0.22, 0.30, 0.06], 0.009); Bs.rbox("rubber", 0.05, 0.012, 0.03, 0.005, -0.235, 0.30, 0.07);
    tubeB(Bs, "frame", [0.15, 0.38, -0.02], [0.25, 0.33, -0.01], 0.008); Bs.rbox("rubber", 0.04, 0.012, 0.025, 0.005, 0.27, 0.33, -0.01);
    body.add(mesh(toGeo(Bs, PALB), matBody));

    /* ---------- 後輪 ---------- */
    const rw = new THREE.Group(); rw.position.set(0, 0.31, -0.73); rw.add(mesh(bikeWheelGeo(0.31, 0.16, false))); body.add(rw);

    /* ---------- ステアリング群（傾いた軸のまわりに回る）---------- */
    const steerG = new THREE.Group(); steerG.position.set(HEAD[0], HEAD[1], HEAD[2]); steerG.rotation.x = -RAKE; body.add(steerG); steerG.updateMatrix();
    const fork = new THREE.Group(); steerG.add(fork);
    const Bf = new Builder(), GR = [0.315, 0.095, -0.05];       // 左のグリップの位置（フォークの座標: x, y（軸方向）, z（前）。右は x を反転）
    for(const sx of [1, -1]){
      tubeB(Bf, "fork", [sx * 0.095, -0.30, 0], [sx * 0.095, 0.05, 0], 0.0205, 10);               // インナーチューブ
      tubeB(Bf, "forkD", [sx * 0.095, -0.70, 0], [sx * 0.095, -0.27, 0], 0.031, 10);              // アウターチューブ
      Bf.cyl("hub", 0.022, 0.022, 0.03, 10, sx * 0.112, -0.70, 0, "x");
      Bf.rbox("cal", 0.04, 0.09, 0.075, 0.012, sx * 0.108, -0.60, 0.112, 0, -0.5);                 // ブレーキキャリパー
      tubeB(Bf, "bar", [sx * 0.0, 0.075, -0.01], [sx * 0.22, 0.085, -0.012], 0.0115, 10);          // ハンドル
      tubeB(Bf, "bar", [sx * 0.22, 0.085, -0.012], [sx * 0.26, 0.092, -0.045], 0.0115, 10);
      Bf.cyl("rubber", 0.0175, 0.0175, 0.125, 12, sx * 0.315, 0.095, -0.05, "x");                  // グリップ
      tubeB(Bf, "exh", [sx * 0.27, 0.088, -0.02], [sx * 0.30, 0.075, 0.115], 0.0065);             // レバー
      tubeB(Bf, "bar", [sx * 0.25, 0.092, -0.03], [sx * 0.30, 0.285, -0.06], 0.0065);             // ミラーのステー
      Bf.rbox("mirrorH", 0.125, 0.082, 0.026, 0.012, sx * 0.31, 0.325, -0.065, 0, -0.05, sx * -0.1); Bf.rbox("mirrorG", 0.105, 0.064, 0.004, 0.002, sx * 0.31, 0.325, -0.0795, 0, -0.05, sx * -0.1);
      tubeB(Bf, "frame", [sx * 0.095, -0.12, 0.0], [sx * 0.13, -0.11, 0.115], 0.01); Bf.rbox("sig", 0.045, 0.036, 0.05, 0.012, sx * 0.14, -0.11, 0.135);   // ウインカー
    }
    Bf.rbox("frame", 0.23, 0.04, 0.075, 0.015, 0, 0.03, -0.005);                                   // トップブリッジ
    Bf.rbox("frame", 0.21, 0.04, 0.075, 0.015, 0, -0.105, -0.005);                                 // アンダーブラケット
    Bf.rbox("frame", 0.07, 0.035, 0.07, 0.012, 0, 0.068, -0.01);                                   // ハンドルホルダー
    // ヘッドライト（丸形）
    Bf.cyl("exh", 0.092, 0.075, 0.13, 24, 0, -0.07, 0.115, "z"); Bf.cyl("exh", 0.098, 0.098, 0.022, 26, 0, -0.07, 0.185, "z"); Bf.cyl("lamp", 0.083, 0.083, 0.012, 26, 0, -0.07, 0.198, "z");
    tubeB(Bf, "frame", [-0.095, -0.07, 0.0], [-0.095, -0.07, 0.06], 0.012); tubeB(Bf, "frame", [0.095, -0.07, 0.0], [0.095, -0.07, 0.06], 0.012);
    // 前輪の泥除け
    arcB(Bf, "paint", 0, -0.70, 0, 0.342, 0.145, -0.55, 1.22, 12);
    for(const sx of [1, -1]) tubeB(Bf, "frame", [sx * 0.07, -0.70 + 0.34 * Math.cos(0.3), 0.34 * Math.sin(0.3)], [sx * 0.095, -0.45, 0.0], 0.009);
    fork.add(mesh(toGeo(Bf, PALB), matBody));
    // 前輪（フォークの下端）
    const fw = new THREE.Group(); fw.position.set(0, -0.70, 0); fw.add(mesh(bikeWheelGeo(0.30, 0.12, true))); fork.add(fw);
    // メーター
    { const clu = new THREE.Group(), n = new THREE.Vector3(0, 0.979, -0.206), Xv = new THREE.Vector3(-1, 0, 0), Zv = n.clone().normalize(), Yv = new THREE.Vector3().crossVectors(Zv, Xv);
      clu.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xv, Yv, Zv)); clu.position.set(0, 0.104, 0.062);
      const W = 0.16, H = W * 364 / 1024, hs = new THREE.Mesh(toGeo((() => { const b = new Builder(); b.rbox("frame", W + 0.014, H + 0.012, 0.03, 0.01, 0, 0, -0.016); return b; })(), PALB), matBody); clu.add(hs);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: bikeClusterTex() })); face.position.z = 0.0015; clu.add(face);
      const needleG = (len) => { const sh = new THREE.Shape(); sh.moveTo(-0.0022, -0.01); sh.lineTo(0.0022, -0.01); sh.lineTo(0.0007, len); sh.lineTo(-0.0007, len); sh.closePath(); return new THREE.ShapeGeometry(sh); };
      const nm = new THREE.MeshBasicMaterial({ color: 0xff6a2b, side: THREE.DoubleSide }), cap = new THREE.MeshBasicMaterial({ color: 0x15181b });
      const mkN = (px) => { const nd = new THREE.Mesh(needleG(H * 0.43 * 0.86), nm); nd.position.set(px, 0, 0.0028); clu.add(nd); const c = new THREE.Mesh(new THREE.CircleGeometry(0.0075, 14), cap); c.position.set(px, 0, 0.0036); clu.add(c); return nd; };
      ud.nTacho = mkN((0.215 - 0.5) * W); ud.nSpeed = mkN((0.785 - 0.5) * W);
      const midC = document.createElement("canvas"); midC.width = 128; midC.height = 96; const midT = new THREE.CanvasTexture(midC);
      const mid = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.027), new THREE.MeshBasicMaterial({ map: midT })); mid.position.set(0, -0.002, 0.002); clu.add(mid); ud.mid = { c: midC, t: midT, key: "" };
      fork.add(clu); }

    /* ---------- ライダー ---------- */
    const Br = new Builder(), Bh = new Builder(), Bg = new Builder();
    const HIP = [0.0, 0.89, -0.20], SH = [0.0, 1.29, 0.07];
    // 胴（ジャケット）・腰
    const Bt = new Builder();   // 上半身（運転席視点では目のすぐ下にあるので、その視点では隠す）
    Bt.rbox("jacket", 0.37, 0.50, 0.23, 0.08, 0, 1.085, -0.065, 0, 0.62);
    Bt.rbox("jackR", 0.375, 0.035, 0.235, 0.012, 0, 1.00, -0.115, 0, 0.62); Bt.rbox("jackR", 0.375, 0.03, 0.235, 0.012, 0, 1.17, -0.015, 0, 0.62);       // 反射テープ
    Bt.rbox("jacket", 0.40, 0.12, 0.26, 0.05, 0, 1.285, 0.07, 0, 0.5);                                                                              // 肩
    Bt.cyl("jacket", 0.058, 0.066, 0.1, 12, 0, 1.36, 0.115, "y");                                                                                      // 襟
    Br.rbox("pants", 0.34, 0.2, 0.3, 0.08, 0, 0.90, -0.20);
    for(const sx of [1, -1]){ const hp = [sx * 0.14, 0.89, -0.21], kn = [sx * 0.215, 0.84, 0.16], an = [sx * 0.2, 0.425, -0.075];
      tubeB(Br, "pants", hp, kn, 0.075, 12); Br.geo("pants", new THREE.SphereGeometry(0.075, 12, 8), new THREE.Matrix4().makeTranslation(kn[0], kn[1], kn[2]));
      tubeB(Br, "pants", kn, an, 0.058, 12); Br.rbox("boot", 0.105, 0.11, 0.27, 0.035, an[0], 0.385, an[2] + 0.075); Br.rbox("boot", 0.1, 0.14, 0.1, 0.03, an[0], 0.47, an[2] - 0.01); }
    // 手袋（ハンドルの動きに合わせてフォークの座標に付ける）
    for(const sx of [1, -1]){ Bg.rbox("glove", 0.115, 0.065, 0.085, 0.028, sx * GR[0], GR[1] + 0.0, GR[2] + 0.0); Bg.rbox("glove", 0.035, 0.05, 0.075, 0.015, sx * (GR[0] - 0.07), GR[1] + 0.01, GR[2] + 0.015); }
    fork.add(mesh(toGeo(Bg, PALB), matBody));
    const riderMesh = mesh(toGeo(Br, PALB), matBody); body.add(riderMesh); const riderTop = mesh(toGeo(Bt, PALB), matBody); body.add(riderTop);
    // ヘルメット（フルフェイス）とバイザー
    { const hc = [0, 1.455, 0.145], hm = (sx, sy, sz, rx) => new THREE.Matrix4().compose(new THREE.Vector3(hc[0], hc[1], hc[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, 0, 0)), new THREE.Vector3(sx, sy, sz));
      Bh.geo("helm", new THREE.SphereGeometry(0.135, 28, 18), hm(1.0, 1.07, 1.22, 0.12));
      Bh.rbox("helm", 0.17, 0.09, 0.12, 0.04, 0, 1.385, 0.255, 0, 0.35);                          // あご
      const helm = mesh(toGeo(Bh, PALB), matBody); body.add(helm);
      const Bv = new Builder(); Bv.geo("glass", new THREE.SphereGeometry(0.139, 24, 10, Math.PI / 2 - 0.95, 1.9, 1.0, 0.72), hm(1.0, 1.07, 1.22, 0.12));
      const visor = mesh(toGeo(Bv, PALB), matGlass, false); visor.renderOrder = 2; body.add(visor); ud.helmet = [helm, visor, riderTop]; }
    // 腕（肩 → 肘 → グリップの 2 関節の IK。フォークの動きに追従する）
    const unitCyl = (r, col) => { const b = new Builder(); b.geo(col, (() => { const c = new THREE.CylinderGeometry(r, r * 0.88, 1, 10, 1); c.translate(0, 0.5, 0); return c; })(), null); return toGeo(b, PALB); };
    const upG = unitCyl(0.052, "jacket"), foG = unitCyl(0.045, "jacket");
    const arms = [1, -1].map((sx) => { const up = new THREE.Mesh(upG, matBody), fo = new THREE.Mesh(foG, matBody), el = new THREE.Mesh(toGeo((() => { const b = new Builder(); b.geo("jacket", new THREE.SphereGeometry(0.056, 12, 8), null); return b; })(), PALB), matBody);
      up.castShadow = fo.castShadow = true; body.add(up); body.add(fo); body.add(el); return { sx, up, fo, el, S: new THREE.Vector3(sx * 0.205, SH[1] - 0.015, SH[2]) }; });
    const _H = new THREE.Vector3(), _E = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), UPLEN = 0.31, FOLEN = 0.29;
    const setLimb = (mesh, a, b) => { _d.copy(b).sub(a); const l = _d.length(); mesh.position.copy(a); mesh.scale.set(1, l, 1); _bQ.setFromUnitVectors(_bY, _d.multiplyScalar(1 / Math.max(l, 1e-6))); mesh.quaternion.copy(_bQ); };
    const armsUpdate = () => {
      _m.copy(steerG.matrix).multiply(fork.matrix);
      for(const a of arms){
        _H.set(a.sx * (GR[0] - 0.01), GR[1] + 0.012, GR[2] + 0.0).applyMatrix4(_m);
        _d.copy(_H).sub(a.S); let d = _d.length(); const dm = UPLEN + FOLEN - 0.01; if(d > dm){ _d.multiplyScalar(dm / d); _H.copy(a.S).add(_d); d = dm; }
        const cA = (UPLEN * UPLEN - FOLEN * FOLEN + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, UPLEN * UPLEN - cA * cA));
        _d.multiplyScalar(1 / d);                                                                                       // 肩 → 手の向き
        _p.set(a.sx * 0.75, -0.55, -0.3); _p.addScaledVector(_d, -_p.dot(_d)).normalize();                               // 肘を出す向き（外側・下）
        _E.copy(a.S).addScaledVector(_d, cA).addScaledVector(_p, hh);
        setLimb(a.up, a.S, _E); setLimb(a.fo, _E, _H); a.el.position.copy(_E); }
    };
    // 荷物（後ろのリアボックス）: 宅配のミッションのときに見せる
    { const Bc = new Builder(); Bc.rbox("cargo", 0.44, 0.38, 0.42, 0.05, 0, 1.19, -0.78); Bc.rbox("cargoD", 0.45, 0.04, 0.43, 0.02, 0, 1.015, -0.78); Bc.box("cargoD", 0.3, 0.012, 0.2, 0, 1.385, -0.78);
      Bc.rbox("frame", 0.36, 0.03, 0.36, 0.01, 0, 0.99, -0.78); tubeB(Bc, "frame", [0.14, 0.99, -0.62], [0.12, 0.84, -0.52], 0.011); tubeB(Bc, "frame", [-0.14, 0.99, -0.62], [-0.12, 0.84, -0.52], 0.011);
      const cargo = mesh(toGeo(Bc, PALB), matBody); cargo.visible = false; body.add(cargo); ud.cargo = cargo; ud.setCargo = (on) => { cargo.visible = !!on; }; }

    /* ---------- 視点・更新 ---------- */
    ud.eye = { x: 0, y: 1.50, z: 0.02, pitch: 10 };
    ud.setInside = (inside) => { if(ud.helmet) for(const m of ud.helmet) m.visible = !inside; };      // 運転席視点では頭の中にカメラがある → ヘルメットは隠す
    ud.setSky = () => {};
    ud.update = (C, dt) => {
      dt = dt || 0.016; const v = C.v || 0, kmh = Math.abs(v) * 3.6;
      rw.rotation.x += v * dt / 0.31; fw.rotation.x += v * dt / 0.30;
      fork.rotation.y = C.steer || 0; fork.updateMatrix(); armsUpdate();
      if(ud.nSpeed){ ud.nSpeed.rotation.z = -(-135 + 270 * Math.min(1.04, kmh / 200)) * R2D; ud.nTacho.rotation.z = -(-135 + 270 * Math.min(1.04, (C.rpm === undefined ? 1300 : C.rpm) / 12000)) * R2D; }
      matBody.userData.U.uBrake.value = (C.brk || 0) > 0.05 ? 1 : 0;
      if(ud.mid){ const key = (C.gear === "R" ? "R" : (C.gearN || 1)) + "|" + Math.round(kmh); if(key !== ud.mid.key){ ud.mid.key = key; const c = ud.mid.c.getContext("2d");
        c.fillStyle = "#07090b"; c.fillRect(0, 0, 128, 96); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = C.gear === "R" ? "#ff7a3a" : "#7be08a"; c.font = "bold 58px sans-serif"; c.fillText(C.gear === "R" ? "R" : String(C.gearN || 1), 64, 36);
        c.fillStyle = "#e8eef2"; c.font = "bold 28px sans-serif"; c.fillText(String(Math.round(kmh)), 64, 78); ud.mid.t.needsUpdate = true; } }
    };
    ud.update({ v: 0, rpm: 1300, gear: "D", gearN: 1, steer: 0, brk: 0 }, 0.016);
    return g;
  };

  V._u = { pchip, fillet, linear, clamp, sstep, Builder, rboxGeo, gridMesh, clipQuad };
  return V;
})();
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
  function Bld() {
    const M = new Map();
    const arr = (k) => M.get(k) || (M.set(k, { P: [], N: [], U: [] }), M.get(k));
    const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
    const B = {
      M,
      // g: {P,N,U}（三角形の並び）か BufferGeometry
      put(k, g, m) { const o = arr(k); let P, N, U; if (g.isBufferGeometry) { const q = g.index ? g.toNonIndexed() : g; P = q.attributes.position.array; N = q.attributes.normal.array; U = q.attributes.uv ? q.attributes.uv.array : null; } else { P = g.P; N = g.N; U = g.U; }
        if (m) _nm.getNormalMatrix(m); const flip = m && m.determinant() < 0, n = P.length / 3;
        for (let i = 0; i < n; i++) { const j = flip ? (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i) : i; _p.set(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]); _n.set(N[j * 3], N[j * 3 + 1], N[j * 3 + 2]); if (m) { _p.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
          o.P.push(_p.x, _p.y, _p.z); o.N.push(_n.x, _n.y, _n.z); o.U.push(U ? U[j * 2] : 0, U ? U[j * 2 + 1] : 0); } return B; },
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
      q("dash", rbox(0.64, 0.25, 0.26, 0.045), 0, 0.005, -0.140); q("dash", rbox(0.65, 0.022, 0.21, 0.010), 0, 0.135, -0.015, 0.10); for (const s of [-1, 1]) q("dash", rbox(0.022, 0.24, 0.13, 0.010), s * 0.316, 0.012, -0.005); q("cluster", new THREE.PlaneGeometry(CLU.w, CLU.h), 0, 0, 0.001); q("black", rbox(0.53, 0.012, 0.012, 0.004), 0, -0.106, 0); q("lens", new THREE.PlaneGeometry(CLU.w + 0.06, CLU.h + 0.02), 0, 0, 0.016); }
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
  let MV = null;
  function moving() {
    if (MV) return MV; const wh = Bld(), R = DRV.R;
    wh.put("wheelR", new THREE.TorusGeometry(R, 0.0135, 12, 56)); for (const a of [-28, 208]) { const t = a * D2R, l = R - 0.055, c = 0.045 + l / 2; wh.rb("wheelR", l, 0.034, 0.013, 0.006, Math.cos(t) * c, Math.sin(t) * c, 0.012, 0, 0, t); } wh.rb("wheelR", 0.165, 0.105, 0.036, 0.016, 0, -0.012, 0.012); wh.slab("wheelP", 0.125, 0.072, 0.008, 0.018, 0.003, 0, -0.010, -0.008, 0, Math.PI, 0); wh.cyl("dash", 0.052, 0.05, 0, 0, 0.045, Math.PI / 2, 0, 0, 22);
    const nd = (l, b) => { const s = new THREE.Shape(); s.moveTo(-b, -0.014); s.lineTo(b, -0.014); s.lineTo(b * 0.28, l); s.lineTo(-b * 0.28, l); s.closePath(); return new THREE.ShapeGeometry(s); };
    const pb = Bld(); pb.rb("black", 0.055, 0.030, 0.10, 0.010, 0, 0, 0); const arm = Bld(); arm.cyl("chrome", 0.0075, 0.115, 0, 0.058, 0, 0, 0, 0, 10); arm.rb("pad", 0.040, 0.034, 0.024, 0.009, 0, 0.122, 0);
    const lv = Bld(); lv.cyl("chrome", 0.011, 0.42, 0, 0.21, 0, 0, 0, 0, 12, 0.009); lv.put("black", new THREE.SphereGeometry(0.032, 18, 14), mtx(0, 0.44, 0)); const boot = Bld(); boot.cyl("rubber", 0.075, 0.10, 0, 0.05, 0, 0, 0, 0, 18, 0.032);
    return MV = { wheel: wh.M, needle: nd(0.060, 0.0022), small: nd(0.020, 0.0014), cap: new THREE.CircleGeometry(0.0085, 18), pbBase: pb.M, pbArm: arm.M, lever: lv.M, boot: boot.M };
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
  function tone(g, w, h) { if (!g.getImageData) return; const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const y = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]; for (let j = 0; j < 3; j++) a[i + j] = 255 * Math.pow(Math.max(0, y + (a[i + j] - y) * 0.7) / 255, 1.6); } g.putImageData(d, 0, 0); }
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
    const t = { wall: [O.wall, 0], wallLow: [dim(O.wall, 0.82), 0], ceil: [O.ceil, 0], poleO: [O.pole, 55], joint: [O.joint, 85], shell: [O.shell, 22], shellHi: [0xb9bdbf, 20], fareB: [O.fare.body, 35], fareT: [O.fare.top, 35], pad: [O.fare.pad, 20], mirBody: [O.mir, 30] }[k] || (SIMPLE[k] && [SIMPLE[k][0], SIMPLE[k][1] > 1 ? SIMPLE[k][1] : 0]);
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
  function geos(op, lvl) { const key = op + lvl; if (!GEO[key]) { GEO[key] = regroup(op, build(op)[lvl]); build(op)[lvl] = null; } return GEO[key]; }   // 組み立て途中の並びは捨てる（メモリ）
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
    const mv = moving(), G = (M, p) => { M.geo = M.geo || {}; for (const [k, g] of M.geo[op] || (M.geo[op] = regroup(op, M))) mesh(g, material(env, op, k), p); };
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
      lever.visible = clutch.visible = !!xo; warn.visible = !!xo; for (const k in gearM) gearM[k].color.setHex(k === gear ? 0xffffff : 0x6b7072); door.color.setHex(doorOpen ? 0xf4a52f : 0x2a2f2e);
      if (xo) { const Q = X.gear, gate = Q <= 1 ? 0 : Q <= 3 ? 1 : Q <= 5 ? 2 : 3, la = Q === 0 ? -0.07 : [-0.22, -0.07, 0.07, 0.22][gate], lo = Q === 0 ? 0 : (Q === -1 || Q === 2 || Q === 4 || Q === 6) ? 0.3 : -0.3; sLat += (la - sLat) * 0.35; sLon += (lo - sLon) * 0.35; lv.rotation.set(sLon, 0, sLat);
        const L = [["P", X.pb, "#ff5040"], ["AIR", X.air < 5.5 && X.key, "#ff5040"], ["EXB", X.exb, "#3fdc56"], ["KNL", X.kneel > 0.05, "#ffb020"]], k = L.map((q) => q[1] ? 1 : 0).join(""); if (k !== wk) { wk = k; const g = wc.getContext("2d"); g.fillStyle = "#141718"; g.fillRect(0, 0, 256, 48); L.forEach(([t, on, col], i) => { g.fillStyle = on ? col : "#2a2f30"; g.fillRect(4 + i * 63, 4, 59, 40); txt(g, t, 33.5 + i * 63, 25, 22, on ? "#111" : "#565d5e"); }); wt.needsUpdate = true; } }
      pbA += (((xo && X.pb) ? -0.55 : 0.3) - pbA) * 0.3; pb.rotation.x = pbA;
      const lab = xo ? (X.gear < 0 ? "R" : X.gear === 0 ? "N" : String(X.gear)) : gear, k2 = lab + "|" + Math.floor((odo || 0) / 100); if (k2 !== mk1) { mk1 = k2; const g = mc.getContext("2d"); g.fillStyle = "#0f1a14"; g.fillRect(0, 0, 160, 176); txt(g, lab, 80, 66, 86, gear === "R" ? "#ff9a5a" : "#a9f0b4"); txt(g, ((odo || 0) / 1000).toFixed(1) + " km", 80, 146, 26, "#cfe6d4"); mt.needsUpdate = true; } };
  }
  return { OPS, opOf, layout, build, geos, warm, strapSet, mount, driveParts, windows, DRV, RIM, DOORS, CLU, GAUGE, drawDisp, material, L, wx, hw, C, tools: { Bld, mtx, txt, rrect } };
})();
if (typeof window !== "undefined") window.__BusKit = BusKit;
/* v338: 自家用車・タクシー・トラックの車内（CarKit）。運転する時・タクシーに乗る時・外から窓ごしに見る時で、同じ 1 つの形と位置を使う。
   座標は車体と同じ: +x = 左（助手席側）、+z = 前、y = 地面から。長さは m。右ハンドルなので運転席は x < 0。
   車種ごとの室内の広さ・前後の席の間隔・部品の置き方は、各社が公表している室内寸法と室内の案内（どの部品がどこにあるか）を読んで決めた。
   形・色・模様はすべてここで描き起こした物で、実在の車の写真・ロゴ・車名・3D モデルは使っていない。
   描く量を減らすため、動かない部品は 1 台で 1 つの形・1 つの材質にまとめる（色と質感の種類は頂点に持たせ、窓からの光は組み立ての時に点ごとに計算しておく） */
const CarKit = (() => {
  const { Bld, mtx, txt, rrect } = BusKit.tools, D2R = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* 材質の名前 = 色/質感。質感: 0 樹脂（しぼ） 1 布 2 革 3 金属 4 つやのある黒・画面 5 カーペット 6 天井の布 7 ゴム 8 夜に光る印 9 木目 10 細かい穴（スピーカー） 11 なめらかな樹脂 */
  const K = (hex, kind) => hex.toString(16).padStart(6, "0") + "/" + (kind || 0);
  const shade = (hex, f) => { const q = (s) => clamp(Math.round(((hex >> s) & 255) * f), 0, 255); return q(16) << 16 | q(8) << 8 | q(0); };
  const BLK = K(0x121315, 4), RUB = K(0x141516, 7), CHR = K(0xc9ccd0, 3), DRK = K(0x0b0c0d, 0);

  /* ================= 形を作る道具 ================= */
  // 点の格子 → なめらかな面。out: 法線の向き（{p:[x,y,z]} = その点から外へ、{d:[x,y,z]} = その向き）
  function skin(B, key, G, out, cv) {
    const n = G.length, m = G[0].length, q = cv ? m : m - 1, N = G.map((r) => r.map(() => [0, 0, 0])); let sg = 0;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < q; j++) { const j1 = (j + 1) % m, a = G[i][j], b = G[i][j1], c = G[i + 1][j1], d = G[i + 1][j], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [N[i][j], N[i][j1], N[i + 1][j1], N[i + 1][j]]) { k[0] += nx; k[1] += ny; k[2] += nz; }
      if (out.d) sg += nx * out.d[0] + ny * out.d[1] + nz * out.d[2]; else sg += nx * (a[0] - out.p[0]) + ny * (a[1] - out.p[1]) + nz * (a[2] - out.p[2]); }
    sg = sg < 0 ? -1 : 1; for (const r of N) for (const v of r) { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] *= sg / l; v[1] *= sg / l; v[2] *= sg / l; }
    const T = new Map(), push = (k, i, j) => { const o = T.get(k), p = G[i][j], v = N[i][j]; o.P.push(p[0], p[1], p[2]); o.N.push(v[0], v[1], v[2]); o.U.push(0, 0); };
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < q; j++) { const k = typeof key === "function" ? key(i, j) : key; if (!k) continue; if (!T.has(k)) T.set(k, { P: [], N: [], U: [] }); const j1 = (j + 1) % m, Q = [[i, j], [i, j1], [i + 1, j1], [i + 1, j]];
      for (const t of sg > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const e of t) push(k, Q[e][0], Q[e][1]); }
    for (const [k, g] of T) B.put(k, g); return B;
  }
  /* ふくらみのある当て物（座面・背もたれ・ひじ掛け）。xz の広がり w × l、上が +y、厚み t、角の丸み r。h(x, z): 上の面の高さの足し、warp(p): 形のゆがみ、key(x, z): 場所ごとの材質 */
  const TH = [90, 62, 32, 0];
  function pad(B, key, o, M) {
    const { w, l, t, r } = o, nu = o.nu || 8, nv = o.nv || 6, col = [], row = [], mk = (L, S, n) => { const I = S / 2 - r; L.push([-1, 90, 1]); for (const a of TH) L.push([-I, -a, 0]); for (let i = 1; i < n; i++) L.push([-I + 2 * I * i / n, 0, 0]); for (const a of TH.slice().reverse()) L.push([I, a, 0]); L.push([1, 90, 1]); for (const q of [L[0], L[L.length - 1]]) { const s = q[0]; q[0] = s * I; q[1] = s * 90; } };
    mk(col, w, nu); mk(row, l, nv); const sB = B, G = [];
    for (const [zi, az, sz] of row) { const rr = []; for (const [xi, ax, sx] of col) { const su = Math.sin(ax * D2R), sv = Math.sin(az * D2R), cu = Math.cos(ax * D2R), cv = Math.cos(az * D2R), k = 1 - 0.29 * su * su * sv * sv; let x = xi + r * su * k, z = zi + r * sv * k, y = -r + r * cu * cv; if (sx || sz) y = -t; else if (o.h) y += o.h(x / (w / 2), z / (l / 2)) * Math.max(cu * cv, 0.0); let p = [x, y, z]; if (o.warp) p = o.warp(p); rr.push(p); } G.push(rr); }
    const s = Bld(), kf = typeof key === "function" ? (i, j) => { const a = col[j], b = col[j + 1], c = row[i], d = row[i + 1]; return key(((a[0] + r * Math.sin(a[1] * D2R)) + (b[0] + r * Math.sin(b[1] * D2R))) / w, ((c[0] + r * Math.sin(c[1] * D2R)) + (d[0] + r * Math.sin(d[1] * D2R))) / l); } : key;
    skin(s, kf, G, { p: [0, -t * 0.6, 0] }); if (o.bottom) s.box(o.bottom, w - r * 0.6, 0.004, l - r * 0.6, 0, -t, 0); sB.add(s, M); return B;
  }
  // 計器盤の部品を置く向き: 原点 (x, y, z)、+z がこちら（運転者）、+x が運転者から見て右、tilt: 上向きの傾き（度）、yaw: 右向き（度）
  const panel = (x, y, z, tilt, yaw) => mtx(x, y, z, -(tilt || 0) * D2R, Math.PI + (yaw || 0) * D2R, 0);
  const sub = (f) => { const s = Bld(); f(s); return s; };
  const RAD = (d) => d * D2R;
  // 楕円や角丸の輪（枠）: 中の (w, h) の外側に幅 b
  function ringXY(B, key, w, h, rc, b, z, t) { const N = 5, pt = (W, H, R) => { const o = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= N; i++) { const a = (a0 + i / N) * Math.PI / 2; o.push([sx * (W / 2 - R) + R * Math.cos(a), sy * (H / 2 - R) + R * Math.sin(a)]); } return o; }, a = pt(w, h, rc), c = pt(w + b * 2, h + b * 2, rc + b), G = [[a, z - t], [a, z - b * 0.3], [a.map((p, i) => [(p[0] + c[i][0]) / 2, (p[1] + c[i][1]) / 2]), z], [c, z - b * 0.3], [c, z - t]].map(([L, zz]) => L.map((p) => [p[0], p[1], zz])); return skin(B, key, G, { d: [0, 0, 1] }, true); }
  const EXTRA = {};
  /* ---- 空調の吹き出し口 ---- */
  function vent(B, M, w, h, o) {
    o = o || {}; const fr = o.fr || CHR, s = Bld();
    if (o.round) { const R = w / 2; s.cyl(DRK, R, 0.03, 0, 0, -0.016, Math.PI / 2, 0, 0, 24); ringXY(s, fr, w, w, R - 1e-3, 0.008, 0.006, 0.02); for (let i = -1; i <= 1; i++) s.rb(K(0x25272a, 11), w * (i ? 0.78 : 0.94), 0.007, 0.012, 0.003, 0, i * w * 0.24, -0.002, 0.25); s.cyl(o.knob || CHR, 0.008, 0.008, 0, 0, 0.004, Math.PI / 2, 0, 0, 12); }
    else { s.box(DRK, w, h, 0.02, 0, 0, -0.022); ringXY(s, fr, w, h, Math.min(o.rc || 0.008, h / 2 - 0.002), 0.005, 0.005, 0.03); const n = Math.max(2, Math.round(h / 0.017)); for (let i = 0; i < n; i++) s.rb(K(0x232528, 11), w - 0.002, 0.0045, 0.016, 0.002, 0, (i + 0.5 - n / 2) * h / n, -0.006, 0.35); for (const x of [-0.25, 0.25]) s.box(K(0x1a1c1e, 11), 0.002, h, 0.008, x * w, 0, -0.013); s.rb(o.knob || K(0x34373a, 11), 0.013, 0.020, 0.012, 0.004, 0, 0, 0.002); }
    B.add(s, M);
  }
  // 丸いつまみ・押しボタンの並び（印は夜に光る）
  function knob(s, x, y, r, key, lit) { s.cyl(key, r, 0.020, x, y, 0.010, Math.PI / 2, 0, 0, 22, r * 0.93); s.cyl(K(0x1a1c1f, 11), r * 0.80, 0.003, x, y, 0.0212, Math.PI / 2, 0, 0, 20); s.box(lit || K(0xe8e8e2, 8), 0.0025, r * 0.36, 0.0016, x, y + r * 0.52, 0.0228); }
  function btns(s, x0, y, n, w, h, gap, key, ic) { for (let i = 0; i < n; i++) { const x = x0 + (i - (n - 1) / 2) * (w + gap); s.rb(key, w, h, 0.010, 0.003, x, y, 0.004); s.box(ic || K(0xdfe2e0, 8), w * 0.36, 0.0022, 0.0012, x, y + h * 0.10, 0.0092); s.box(ic || K(0xdfe2e0, 8), w * 0.20, 0.0018, 0.0012, x, y - h * 0.14, 0.0092); } }
  const slider = (s, x, y, w, key) => { s.box(DRK, w, 0.006, 0.002, x, y, 0.001); s.rb(key, 0.014, 0.018, 0.014, 0.003, x + w * 0.2, y, 0.006); };
  // ふた・引き出しの合わせ目（細い暗い線）
  const seam = (s, w, h, x, y, z) => { for (const [a, b, c, d] of [[w, 0.0022, 0, h / 2], [w, 0.0022, 0, -h / 2], [0.0022, h, w / 2, 0], [0.0022, h, -w / 2, 0]]) s.box(DRK, a, b, 0.0015, x + c, y + d, z || 0.0008); };
  /* ================= 内張り（床・ドア・柱・天井）================= */
  // X: { S, P, g(ガラス部分の寸法), T(車種の表), fl(床の高さ), pal(色) }
  function frame(S, P, T) {
    const g = S.gh, zo = S.zo || 0, fl = T.floor !== undefined ? T.floor : P.yb(0) + 0.15;
    const beltY = (z) => P.ghH(z - zo)[0][1], beltX = (z) => P.ghH(clamp(z - zo, g.z1, g.z0))[0][0] - 0.050;
    const midX = (z) => Math.max(beltX(z), P.hw(z - zo) * 0.985 - 0.078);
    // 床から窓の下の縁までの、内張りの面の x（左側・正の値）
    const inX = (z, y) => { const yb = beltY(z), t = clamp((y - fl) / (yb - fl), 0, 1); return t > 0.62 ? lerp(midX(z), beltX(z), ss(0.62, 1.02, t)) : lerp(midX(z) - 0.030, midX(z), ss(0, 0.30, t)); };
    // 窓の段（t: 0 下 〜 1 上）の内側の面
    const sideAt = (z, t) => { const h = P.ghH(z - zo), n = P.nF, s = clamp(t, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(s)), u = s - i; return [h[i][0] + (h[i + 1][0] - h[i][0]) * u, h[i][1] + (h[i + 1][1] - h[i][1]) * u]; };
    const roofY = (z) => P.yR(z - zo) - 0.030;
    // 天井の内側の高さ（横の位置も見る。端ほど低い）
    const ceil = (x, z) => { const h = P.ghH(clamp(z - zo, g.z1 + 0.02, g.z0 - 0.02)), a = Math.abs(x); for (let i = h.length - 1; i > 0; i--) if (a <= h[i - 1][0] || i === 1) { const p = h[i], q = h[i - 1]; return p[1] + (q[1] - p[1]) * clamp((a - p[0]) / Math.max(1e-4, q[0] - p[0]), 0, 1) - 0.030; } return roofY(z); };
    // 前と後ろの窓の間の柱（B ピラー）の真ん中の z（t: 窓の段の 0 下 〜 1 上）
    const w0 = g.win && g.win[0], w1 = g.win && g.win[1], pz = (t) => zo + (w0 && w1 ? lerp((w0[0] + w1[2]) / 2, (w0[1] + w1[3]) / 2, t) : -0.05);
    return { ceil, pz, S, P, g, T, zo, fl, beltY, beltX, midX, inX, sideAt, roofY, z0: g.z0 + zo, z1: g.z1 + zo, zr1: g.zr1 + zo, zr2: g.zr2 + zo, pal: T.pal };
  }
  function shell(B, X) {
    const { P, g, zo, fl, pal, T } = X, { gridMesh, clipQuad } = Veh._u, A = { tri(k, a, b, c, na, nb, nc) { let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, m = nx * na[0] + ny * na[1] + nz * na[2]; if (m < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; } B.put(map[k] || k, { P: [...a, ...b, ...c], N: [...na, ...nb, ...nc], U: [0, 0, 0, 0, 0, 0] }); } };
    const map = { pillarA: K(pal.pil, 6), pillarB: K(pal.pilB || pal.pil, 11), head: K(pal.head, 6), door: K(pal.doorUp, 0) };
    // 前後の窓のふちの幅: 窓の面に沿って 2.5cm（立った窓で z のまま 3cm 寄せると、高さで 10cm 以上ずれる）
    const hF = Math.hypot(1, (P.yR(g.z0) - P.yR(g.zr1)) / (g.z0 - g.zr1)), hR = Math.hypot(1, (P.yR(g.zr2) - P.yR(g.z1)) / Math.max(0.02, g.zr2 - g.z1)), mF = 0.012 / hF, mR = 0.012 / hR, zmid = (i) => (P.gz[i] + P.gz[i + 1]) / 2, mg = Math.min(0.03, (g.zr2 - g.z1) * 0.2), mgF = 0.03 / hF;
    // ガラスの範囲は車体（veh_base.js）と同じ決まりで求める（車体のガラスのふちと、車内の穴と黒い枠をそろえる）
    const isF = (i) => zmid(i) > g.zr1 + mgF && zmid(i) < g.z0 - mgF, isR = (i) => zmid(i) < g.zr2 - mg && zmid(i) > g.z1 + mg, edge = (f) => { let a = null, b = null; for (let i = 0; i < P.gz.length - 1; i++) if (f(i)) { if (a === null) a = P.gz[i]; b = P.gz[i + 1]; } return [a, b]; }, [fa, fb] = edge(isF), [ra, rb] = edge(isR);
    // 窓の段と天井: 車体の形を 3cm 内側に写す（法線は内向き）
    const gz = P.gz, FSn = P.FSn, nF = P.nF, rings = gz.map((zl) => { const h = P.ghH(zl), o = h.map((p) => [p[0], p[1], zl + zo]); for (let k = h.length - 2; k >= 0; k--) o.push([-h[k][0], h[k][1], zl + zo]); return o; }), nc = rings[0].length, Hh = (nc + 1) / 2;
    const G2 = { tri: (k, a, b, c, na, nb, nc) => A.tri(k, a, b, c, na.map((v) => -v), nb.map((v) => -v), nc.map((v) => -v)) };
    const winI = P.winPi.filter((w) => w.k === "glass" || w.ik !== "door");
    gridMesh(G2, rings, (i, j) => { const left = j < Hh - 1, ja = left ? j : nc - 1 - j, jb = left ? j + 1 : nc - 2 - j, jg = Math.min(ja, jb), zm = (gz[i] + gz[i + 1]) / 2;
      if (jg <= nF - 2) return (Q) => clipQuad(G2, Q, [gz[i], gz[i + 1]], [FSn[ja], FSn[jb]], winI, false, zm < (T.pilRear || -9) ? "pillarB" : "pillarB");
      if (jg <= nF) return zm > g.zr1 - 0.02 ? "pillarA" : "head";
      return isF(i) || isR(i) ? null : "head"; }, false, false, -0.030);
    // ガラスの縁の黒い帯（セラミックの黒ふち）とゴム: 窓の形に沿わせる
    for (const w of P.winPi) if (w.k === "glass") for (const s of [1, -1]) { const pts = [], n = w.pts.length; for (let i = 0; i < n; i++) { const a = w.pts[i], b = w.pts[(i + 1) % n], m = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], (a[1] - b[1]) * 0.45) / 0.14)); for (let k = 0; k < m; k++) pts.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]); }
      const cz = pts.reduce((q, p) => q + p[0], 0) / pts.length, at = (p, f, off) => { const z = cz + (p[0] - cz) * f, t = 0.5 + (p[1] - 0.5) * f, q = X.sideAt(z + zo, t), a = X.sideAt(z + zo, Math.max(0, t - 0.04)), b = X.sideAt(z + zo, Math.min(1, t + 0.04)), k = Math.min(1.9, Math.hypot(1, (b[0] - a[0]) / Math.max(1e-4, b[1] - a[1]))); return [s * (q[0] - off * k), q[1], z + zo]; };   // 内に傾いた窓では、そのぶん室内側へ出す（内張りに埋まらないように）
      const rg = [[1.045, 0.031], [1.035, 0.040], [0.995, 0.040], [0.975, 0.012]].map(([f, off]) => pts.map((p) => at(p, f, off))); skin(B, RUB, rg, { d: [-s, 0, 0] }, true); }
    // 前後の窓: 内張りと車体の間のすき間をふさぎ（上は天井まで、下は計器盤の奥まで）、ガラスの縁に黒い帯を付ける
    for (const [a, b] of [[fa + mF, fb - mF], [ra + mR, rb - mR]]) { if (a !== a || (b < 0 && (T.noRear || ra === null))) continue; for (const s of [1, -1]) { const G = []; for (let i = 0; i <= 12; i++) { const z = lerp(a, b, i / 12), h = P.ghH(z), q = h[nF + 1], e = h[nF + 2], u = 0.022 / Math.max(0.05, q[0] - e[0]), dy = (P.yR(z + 0.03) - P.yR(z - 0.03)) / 0.06, l = Math.hypot(1, dy), ny = -1 / l, nz = dy / l, o = (d, x) => [s * (q[0] - x), q[1] + ny * d, z + zo + nz * d]; G.push([o(0.024, -0.045), o(0.031, -0.004), o(0.032, 0.004), o(0.018, 0.002), o(0.004, 0.004), [s * lerp(q[0], e[0], u), lerp(q[1], e[1], u) + ny * 0.005, z + zo + nz * 0.005]]); } skin(B, RUB, G, { d: [-s, -0.6, 0] }); }
      for (const [z, d, dy] of [[a, 1, b > 0 ? 1 : 0], [b, -1, 0]]) { const G = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => { const h = P.ghH(z), dq = 0.040 / Math.hypot(1, (P.yR(b) - P.yR(a)) / (b - a)), h2 = P.ghH(z + d * dq), x = u * h[nF + 1][0], at = (H) => { const k = Math.abs(u) > 0.6 ? 1 : 2; const p = H[nF + k], q = H[nF + k + 1] || p; return lerp(q[1], p[1], clamp((Math.abs(x) - (q[0] || 0)) / Math.max(0.01, p[0] - (q[0] || 0)), 0, 1)); }; const low = b > 0 ? d < 0 : d > 0, y0 = at(h); return [low ? [x * 1.02, y0 - 0.150, z + zo - d * 0.012] : [x, y0 - 0.008, z + zo - d * 0.050], [x, y0 - (low ? 0.034 : 0.018), z + zo - d * 0.004], [x, at(h) - 0.004, z + zo], [x, at(h2) - 0.005, z + zo + d * dq]]; }); skin(B, RUB, G, { d: [0, -1, d * 0.5] }); if (b > 0 && d < 0) { const h = P.ghH(z), xa = h[nF + 1][0] - 0.03, xb = h[0][0] - 0.02, yt = (x) => { for (let k = 0; k < nF + 1; k++) if (x <= h[k][0] && x >= h[k + 1][0]) return lerp(h[k][1], h[k + 1][1], (h[k][0] - x) / Math.max(1e-4, h[k][0] - h[k + 1][0])); return h[nF + 1][1]; }; for (const s of [1, -1]) skin(B, RUB, Array.from({ length: 6 }, (_, i) => { const x = lerp(xa, xb, i / 5), t = yt(x) - 0.008; return [[s * x, t - 0.15, z + zo], [s * x, t, z + zo]]; }), { d: [0, 0, -1] }); } }   /* 柱の根元と計器盤の間のすき間をふさぐ板 */  }
    // 床と、前の足もとの斜めの板 
    const zs = []; const zF = X.z0 - (T.fire || 0.10), zB = X.z1 + 0.03; for (let z = zB; z < zF - 0.02; z += 0.11) zs.push(z); zs.push(zF); const xs = [-1, -0.86, -0.62, -0.4, -0.22, -0.13, -0.10, 0, 0.10, 0.13, 0.22, 0.4, 0.62, 0.86, 1], tn = T.tunnel || 0, flr = T.floorAt || (() => 0);
    const floor = zs.map((z) => { const w = X.inX(z, fl) - 0.012, up = z > zF - 0.40 ? Math.pow((z - (zF - 0.40)) / 0.40, 1.6) * 0.26 : 0; return xs.map((x) => { const ax = Math.abs(x), px = ax < 0.2 ? x : x * w; return [px, fl + flr(z) + up + (ax < 0.12 ? tn : 0) + (ax > 0.95 ? 0.02 : 0), z]; }); });
    skin(B, K(pal.carpet, 5), floor, { d: [0, 1, 0] });
    { const t = X.beltY(zF) - 0.10; B.box(K(pal.carpet, 5), 1.36, t - fl, 0.01, 0, (t + fl) / 2, zF + 0.01); }
    // ドアの内張り: 上（窓の下）・中・下（物入れ）の 3 段の色。前後のドアの合わせ目を入れる
    const sm = (T.seams || g.seams).map((z) => z + zo), ys = [0, 0.06, 0.16, 0.28, 0.40, 0.50, 0.58, 0.66, 0.74, 0.82, 0.90, 0.96, 1.0], dz = []; for (let z = zB; z < X.z0 - 0.03; z += 0.10) dz.push(z); dz.push(X.z0 - 0.03);
    for (const s of [1, -1]) { const G = dz.map((z) => ys.map((t) => { const y = lerp(fl + flr(z), X.beltY(z) - 0.004, t); let x = X.inX(z, y); x -= 0.012 * ss(0.50, 0.60, t) * (1 - ss(0.86, 0.98, t)); return [s * x, y, z]; }));
      const pal0 = pal, cls = (i, j) => { const t = ys[j], z = (dz[i] + dz[i + 1]) / 2, pal = pal0.back && z < sm[1] ? Object.assign({}, pal0, pal0.back) : pal0, door = z < sm[0] && z > sm[sm.length - 1]; if (t < 0.05) return K(pal.sill || pal.doorLo, 11); if (!door) return t > 0.8 ? K(pal.doorUp, 0) : K(pal.side || pal.doorLo, z < sm[sm.length - 1] ? 6 : 0); return t < 0.49 ? K(pal.doorLo, 0) : t < 0.73 ? K(pal.doorMid, pal.doorMidK || 1) : K(pal.doorUp, 0); };
      skin(B, cls, G, { d: [-s, 0, 0] });
      // 窓の下の縁の帽子（窓ガラスとの境）
      const lip = dz.map((z) => { const yb = X.beltY(z), xi = X.inX(z, yb - 0.004); return [[s * xi, yb - 0.006, z], [s * (xi + 0.006), yb + 0.002, z], [s * (xi + 0.030), yb + 0.006, z]]; }); skin(B, K(pal.doorUp, 0), lip, { d: [-s * 0.4, 1, 0] });
      for (const z of sm) { const pts = [0.05, 0.3, 0.55, 0.75, 1].map((t) => { const y = lerp(fl + flr(z), X.beltY(z), t); return [s * (X.inX(z, y) - 0.012), y, z]; }); B.tube(RUB, pts, 0.007, 0, 6); }
    }
    // 後ろの壁（荷室の扉・トランクの仕切り・トラックの後ろの壁）
    { const z = X.z1 + 0.05, yb = X.beltY(z) + 0.01, w = X.beltX(z), k = K(T.rearPanel || pal.doorLo, 0); const G = [0, 0.25, 0.5, 0.75, 1].map((t) => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((u) => { const y = lerp(fl, yb, t); return [u * X.inX(z, y), y, z - 0.02 * (1 - u * u)]; })); skin(B, k, G, { d: [0, 0, 1] }); }
    // 天井の前後の縁
    if (!T.noHeader) { const w = X.sideAt(X.zr1 + 0.01, 1)[0] * 0.96, k = K(pal.head, 6), row = (z, dn) => Array.from({ length: 13 }, (_, i) => { const x = lerp(-w, w, i / 12); return [x, X.ceil(x, z) - dn, z]; });   // 天井の前の端から前の窓の上の縁まで（天井の丸みに沿わせる）
      skin(B, k, [row(X.zr1 - 0.045, 0.002), row(X.zr1 - 0.020, 0.012), row(fa + zo - 0.004 / hF, 0.012), row(fa + zo + 0.006 / hF, 0.010)], { d: [0, -1, -0.6] }); }
  }
  /* ---- 天井まわりの部品: 日よけ・ルームミラー・室内灯・握り ---- */
  function overhead(B, X, o) {
    const { T, pal } = X, dx = T.H[0], zv = X.zr1 - 0.005, yv = 0, ht = (x, z, w, d) => Math.min(X.ceil(x - w, z - d), X.ceil(x + w, z - d), X.ceil(x - w, z + d), X.ceil(x + w, z + d), X.ceil(x, z));
    for (const s of [-1, 1]) { const vx = Math.abs(dx) - 0.02, vw = (T.visW || 0.40) / 2, yf = ht(vx, zv - 0.01, vw, 0), yb = ht(vx, zv - 0.16, vw, 0), M = mtx(s * vx, (yf + yb) / 2 - 0.030, zv - 0.085, Math.atan2(yb - yf, 0.15), 0, 0); B.add(sub((q) => { q.rb(K(shade(pal.head, 0.93), 6), T.visW || 0.40, 0.016, 0.155, 0.007, 0, 0, 0); q.cyl(K(shade(pal.head, 0.7), 11), 0.006, (T.visW || 0.40) * 1.02, 0, 0.006, 0.070, 0, 0, Math.PI / 2, 10); if (s < 0) q.box(K(0xe9e2c4, 11), 0.045, 0.0012, 0.030, 0.10, -0.0088, 0.02); }), M); }
    // 握り（助手席・後ろ）。運転席の上には付けない車が多い
    for (const [s, z] of T.grabs || [[1, -0.02], [1, -0.85], [-1, -0.85]]) { const zz = Math.min(z + X.zo, X.zr1 - 0.13), k = K(pal.grab || shade(pal.head, 0.88), 11), p = (d, i, dn) => { const q = X.sideAt(zz + d, 1); return [s * (q[0] * 0.985 - i), q[1] - dn, zz + d]; }; B.tube(k, [p(-0.090, 0.034, 0.020), p(-0.075, 0.070, 0.050), p(0.075, 0.070, 0.050), p(0.090, 0.034, 0.020)], 0.0085, 0.025, 8); }
    // 前の室内灯（スイッチつき）と後ろの室内灯
    { const z = X.zr1 - 0.17, y = ht(0, z, 0.085, 0.057) - 0.006; B.rb(K(shade(pal.head, 0.9), 11), 0.17, 0.020, 0.115, 0.008, 0, y, z); for (const s of [-1, 1]) B.rb(K(0xf4f0e2, 11), 0.045, 0.006, 0.050, 0.004, s * 0.050, y - 0.010, z + 0.015); btns2(B, 0, y - 0.0105, z - 0.034); if (X.z0 - X.z1 > 2 && T.rows > 1) { const zr = (T.R || [])[2] !== undefined ? T.R[2] + 0.42 : -0.55, yr = ht(0, zr, 0.07, 0.042) - 0.003; B.rb(K(shade(pal.head, 0.9), 11), 0.14, 0.014, 0.085, 0.006, 0, yr - 0.002, zr); B.rb(K(0xf6f3e6, 11), 0.105, 0.006, 0.055, 0.004, 0, yr - 0.010, zr); } }
    // 運転の記録をとる小型カメラ（前の窓の上、ミラーの助手席側）
    if (!T.noCam) { const p = glassPt(X, 0.11, 0.86); p[1] = X.ceil(0.15, p[2] + 0.02) - 0.020; B.add(sub((q) => { q.rb(K(0x17181a, 11), 0.030, 0.030, 0.014, 0.004, 0, 0.020, 0.010); q.rb(K(0x17181a, 11), 0.075, 0.042, 0.030, 0.007, 0, -0.012, -0.010); q.cyl(BLK, 0.012, 0.012, 0, -0.012, 0.010, Math.PI / 2, 0, 0, 16); }), mtx(p[0], p[1], p[2])); }
  }
  const btns2 = (B, x, y, z) => { for (const s of [-1, 0, 1]) B.rb(K(0x2a2c2e, 11), 0.024, 0.005, 0.014, 0.002, x + s * 0.032, y, z); };
  // 前の窓の内側の面の点（u: x、v: 0 下 〜 1 上）
  function glassPt(X, x, v) { const z = lerp(X.z0 - 0.02, X.zr1 + 0.02, v), y = X.P.yR(z - X.zo) - 0.022; return [x, y, z]; }
  const glassTilt = (X) => { const a = glassPt(X, 0, 0.3), b = glassPt(X, 0, 0.8); return Math.atan2(a[2] - b[2], b[1] - a[1]) / D2R; };
  // 前と後ろの扉の間の柱に付ける、乗り降りの握り
  function pilGrip(B, X, s, k, t0, t1, r) { const p = (t, d) => { const z = X.pz(t), q = X.sideAt(z, t); return [s * (q[0] - d), q[1], z]; }; B.tube(k, [p(t0, 0.038), p(t0 + 0.05, 0.074), p(t1 - 0.05, 0.074), p(t1, 0.038)], r || 0.012, 0.03, 9); }
  // ルームミラー（別の部品: 運転する視点では画面のミラーを使うので隠せるように）
  function mirror(X) { const p = glassPt(X, 0, 0.90); p[1] -= 0.012; const e = X.T.eye, y = p[1] - 0.075, z = p[2] - 0.075, yaw = Math.atan2(e[0], e[2] - 0.9 - z) * 0.5, B = Bld();
    B.tube(K(0x18191b, 11), [[0, p[1], p[2] - 0.004], [0, p[1] - 0.03, z + 0.03], [0, y, z + 0.012]], 0.007, 0.02, 8);
    B.add(sub((q) => { q.rb(K(0x18191b, 11), 0.235, 0.062, 0.028, 0.012, 0, 0, 0); }), mtx(0, y, z, 0, -yaw * 0.35, 0)); return { B, y, z, yaw: -yaw * 0.35 }; }
  /* ---- ドアの部品: ひじ掛け・窓のスイッチ・取っ手・物入れ・スピーカー ---- */
  function doorTrim(B, X, s, za, zb, o) {
    // za: 後ろの端、zb: 前の端
    const { pal, fl } = X, L = zb - za, zc = (za + zb) / 2, ya = o.y, xAt = (z, y) => X.inX(z, y) - 0.010, x0 = xAt(zc, ya), k = K(pal.arm || pal.doorMid, pal.armK === undefined ? 2 : pal.armK);
    const slope = (xAt(zb - 0.15, ya) - xAt(za + 0.15, ya)) / (L - 0.3), yaw = Math.atan(slope), M = mtx(s * x0, ya, zc, 0, s * yaw, 0), q = Bld(), al = Math.min(L * 0.62, 0.52), az = o.arm === undefined ? -L * 0.10 : o.arm;
    pad(q, k, { w: 0.080, l: al, t: 0.060, r: 0.020, nu: 2, nv: 3 }, mtx(-s * 0.030, 0.008, az));
    q.rb(K(pal.doorLo, 0), 0.050, 0.075, al * 0.94, 0.016, -s * 0.012, -0.055, az);
    // 窓のスイッチの板
    const sz = az + al / 2 - 0.095; q.rb(o.gloss ? BLK : K(0x1d1f22, 11), 0.062, 0.008, 0.170, 0.003, -s * 0.032, 0.010, sz); const n = o.main ? 4 : 1; for (let i = 0; i < n; i++) q.rb(K(0x2d3033, 11), 0.017, 0.012, 0.028, 0.004, -s * (0.022 + (i % 2) * 0.024), 0.017, sz - 0.028 + Math.floor(i / 2) * 0.042, 0.12); if (o.main) { q.cyl(K(0x2d3033, 11), 0.010, 0.012, -s * 0.034, 0.018, sz + 0.066, 0, 0, 0, 14); for (const e of [0, 1]) q.box(K(0xcfe0d6, 8), 0.007, 0.001, 0.002, -s * (0.022 + e * 0.024), 0.0235, sz - 0.028); }
    // 取っ手（ドアを開けるレバー）とロック
    { const hz = Math.min(L / 2 - 0.12, az + al / 2 + 0.03), hy = 0.115; q.rb(DRK, 0.010, 0.052, 0.125, 0.004, -s * 0.004, hy, hz); q.rb(o.hk || CHR, 0.012, 0.020, 0.090, 0.005, -s * 0.013, hy, hz - 0.006); ringZ(q, K(pal.doorLo, 11), 0.125, 0.052, 0.012, 0.005, -s * 0.012, hy, hz, s); }
    // 引き手（ひじ掛けの上の手がかり）
    if (o.grip) { const gk = o.grip; q.tube(gk, [[s * 0.004, 0.035, az - al * 0.02], [-s * 0.040, 0.060, az + al * 0.02], [-s * 0.040, 0.125, az + al * 0.30], [s * 0.010, 0.140, az + al * 0.36]], 0.012, 0.03, 9); }
    // 物入れ（びん立てつき）
    { const pl = L * 0.72, py = fl + 0.16 - ya, pz = L * 0.04; pad(q, K(pal.pocket || pal.doorLo, 0), { w: 0.055, l: pl, t: 0.150, r: 0.014, nu: 2, nv: 3 }, mtx(-s * 0.026, py + 0.03, pz)); q.box(DRK, 0.030, 0.003, pl * 0.94, -s * 0.028, py + 0.0310, pz); }
    // スピーカー
    if (o.spk !== 0) { const sy = fl + 0.20 - ya, zz = L / 2 - 0.16; q.cyl(K(0x1b1c1e, 10), 0.072, 0.010, -s * 0.010, sy, zz, 0, 0, Math.PI / 2, 28); }
    // 飾りの帯
    if (o.acc) q.rb(o.acc, 0.008, o.accH || 0.020, L * 0.80, 0.003, -s * 0.003, o.accY || 0.150, 0.01);
    B.add(q, M);
  }
  function ringZ(q, key, l, h, rc, b, x, y, z, s) { const r = Bld(); ringXY(r, key, l, h, rc, b, 0.006, 0.012); q.add(r, mtx(x, y, z, 0, -s * Math.PI / 2, 0)); }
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
    seamRound(B, o.py || -0.004);
    // スポーク
    for (const [a, w0, w1] of o.spokes) { const ca = Math.cos(a * D2R), sa = Math.sin(a * D2R), r0 = Math.abs(ca) > 0.6 ? pw * 0.40 : ph * 0.36, r1 = R * (o.flat && sa < -0.8 ? 1 - o.flat : 1) - 0.004, G2 = []; for (let i = 0; i <= 5; i++) { const f = i / 5, d = lerp(r0, r1, f), w = lerp(w0, w1, Math.pow(f, 0.8)), z = lerp(-0.012, -0.002, f); G2.push([[-1, -0.012], [-1, 0], [-0.8, 0.006], [0, 0.008], [0.8, 0.006], [1, 0], [1, -0.012]].map(([u, zz]) => [ca * d - sa * u * w / 2, sa * d + ca * u * w / 2, z + zz])); } skin(B, sp, G2, { d: [0, 0, 1] });
      if (o.spTrim) { const e = Math.abs(ca) > 0.6 ? 1 : 0.7; B.add(sub((q) => { q.rb(o.spTrim, (r1 - r0) * 0.74 * e, 0.006, 0.006, 0.002, (r0 + r1) / 2 + 0.004, -w1 * 0.40, 0.002); }), mtx(0, 0, 0, 0, 0, a * D2R)); }
      // スイッチ
      if (o.sw && Math.abs(ca) > 0.6) B.add(sub((q) => { q.rb(o.swK || BLK, 0.050, 0.040, 0.010, 0.005, 0, 0, 0); for (const [x, y] of [[0, 0.010], [0, -0.010], [-0.015, 0], [0.015, 0]]) q.box(K(0xd9dcda, 8), 0.007, 0.002, 0.001, x, y, 0.0056); }), mtx(ca * (r0 + 0.030), sa * (r0 + 0.030), 0.005, 0, 0, 0)); }
    return B;
  }
  function seamRound(B, y) { }
  // ハンドルの軸の覆い・左右のレバー（右が方向指示器と前照灯、左がワイパー: 右ハンドルの日本車の並び）・鍵穴かボタン
  function column(o) { const B = Bld(); const G = []; for (const [z, w, h] of [[-0.036, 0.050, 0.046], [-0.05, 0.062, 0.058], [-0.19, 0.070, 0.066]]) { const r = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.7; r.push([Math.sign(c) * Math.pow(Math.abs(c), e) * w, -0.012 + Math.sign(s) * Math.pow(Math.abs(s), e) * h, z]); } G.push(r); } skin(B, K(o.col || 0x1f2124, 0), G, { p: [0, -0.012, -0.12] }, true); 
    for (const e of [-1, 1]) { B.tube(K(0x17181a, 11), [[e * 0.060, 0.012, -0.075], [e * 0.120, 0.020, -0.066], [e * 0.178, 0.030, -0.055]], 0.0072, 0.04, 9, true); B.cyl(K(0x222427, 11), 0.0105, 0.044, e * 0.165, 0.0275, -0.0575, 0, 0, Math.PI / 2 + e * 0.15, 12, 0.0095); B.box(K(0xe4e6e2, 8), 0.020, 0.0018, 0.001, e * 0.165, 0.030, -0.0470); }
    if (o.key) { B.cyl(K(0x35383c, 3), 0.015, 0.012, 0.058, -0.022, -0.075, 0.2, Math.PI / 2, 0, 18); B.add(sub((q) => { q.rb(K(0x17181a, 11), 0.010, 0.040, 0.026, 0.004, 0, -0.030, 0); q.box(CHR, 0.003, 0.020, 0.008, 0, -0.004, 0); q.tube(K(0xb58a3a, 11), [[0, -0.05, 0], [0.004, -0.085, 0.006], [0, -0.115, 0.012]], 0.004, 0.01, 6); }), mtx(0.082, -0.024, -0.070)); }
    return B; }
  const PEDAL = { gas: { x: 0.105, w: 0.050, h: 0.150 }, brk: { x: -0.010, w: 0.100, h: 0.062 } };   // 右がアクセル（運転者から見て右 = -x）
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
  function meterBox(B, X, o) { const M = panel(o.x, o.y, o.z, o.tilt), s = Bld(); s.rb(K(0x0c0d0e, 11), o.w + 0.030, o.h + 0.024, 0.030, 0.010, 0, 0, -0.018); ringXY(s, K(0x17181a, 11), o.w, o.h, o.rc || 0.012, 0.010, 0.006, 0.014); B.add(s, M); X.meter = Object.assign({ M: M.clone().multiply(mtx(0, 0, 0.0012)) }, o); }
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
  /* ================= 車種ごとの表 =================
     floor 床の高さ、H 運転者の腰の点、eye 目、hub ハンドルの中心、R ハンドルの半径、tilt ハンドルの傾き（垂直から）、
     R1/R2 後ろの席の腰の点、pal 色、seat 座席の寸法 */
  const TYPES = {};
  const profile = (a) => () => a;
  const bumpX = (x, a, b, s) => ss(a - s, a + s, x) * (1 - ss(b - s, b + s, x));
  // 断面どうしを x の範囲でなめらかに混ぜる
  const mixP = (base, list) => (x) => { let r = base; for (const [q, a, b, s] of list) { const t = bumpX(x, a, b, s || 0.03); if (t > 0) r = r.map((p, i) => [lerp(p[0], q[i][0], t), lerp(p[1], q[i][1], t)]); } return r; };

  /* ---- セダン: 黒を基本に、木目と銀の飾り。丸い針の計器が 2 つ、床から出る変速レバー ---- */
  TYPES.sedan = { floor: 0.29, H: [-0.37, 0.470, -0.22], eye: [-0.37, 1.195, -0.180], hub: [-0.37, 0.83, 0.38], R: 0.186, tilt: 24, R1: [0.37, 0.455, -0.95], tunnel: 0.10, rows: 2, noCam: 0,
    pal: { pil: 0xb9b3a7, pilB: 0x3a3b3d, head: 0xc4beb1, doorUp: 0x26282b, doorMid: 0x34363a, doorMidK: 2, doorLo: 0x212326, side: 0x2a2c2f, carpet: 0x232426, arm: 0x2a2c30 },
    build(B, X) { const wood = K(0x4a2e1c, 9), up = K(0x25272a, 0), lo = K(0x2c2e31, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      const top = [[z0 - 0.01, by], [0.98, by + 0.014], [0.84, by + 0.022], [0.72, by + 0.020], [0.672, by + 0.010], [0.655, by - 0.010]], topC = [[z0 - 0.01, by], [0.98, by + 0.016], [0.84, by + 0.026], [0.72, by + 0.026], [0.645, by + 0.016], [0.622, by - 0.006]];
      strip(B, X, up, mixP(top, [[topC, -0.15, 0.15, 0.05]]), -0.9, 0.9, [0, 1, -0.3]);
      const f1 = [[0.655, by - 0.010], [0.660, by - 0.040], [0.668, by - 0.075]], f1C = [[0.622, by - 0.006], [0.628, by - 0.070], [0.640, by - 0.150]]; strip(B, X, lo, mixP(f1, [[f1C, -0.15, 0.15, 0.03]]), -0.9, 0.9);
      const wd = [[0.668, by - 0.075], [0.658, by - 0.082], [0.660, by - 0.115], [0.670, by - 0.122]], wdC = [[0.640, by - 0.150], [0.634, by - 0.152], [0.636, by - 0.156], [0.642, by - 0.158]]; strip(B, X, wood, mixP(wd, [[wdC, -0.15, 0.15, 0.03]]), -0.9, 0.9);
      const lw = [[0.670, by - 0.122], [0.690, by - 0.20], [0.70, by - 0.29], [0.735, by - 0.39], [0.84, by - 0.50]], lwC = [[0.642, by - 0.158], [0.650, by - 0.24], [0.665, by - 0.31], [0.70, by - 0.38], [0.82, by - 0.50]]; strip(B, X, lo, mixP(lw, [[lwC, -0.13, 0.13, 0.03]]), -0.9, 0.9);
      for (const s of [[-0.88, -0.17], [0.17, 0.88]]) B.add(sub((q) => q.rb(CHR, s[1] - s[0], 0.004, 0.004, 0.0015, 0, 0, 0)), mtx((s[0] + s[1]) / 2, by - 0.1185, 0.6585));
      hood(B, up, { x: -0.37, y: by - 0.010, z0: 0.86, z1: 0.600, w: 0.385, h: 0.066, p: 0.50 });
      meterBox(B, X, { x: -0.37, y: by - 0.093, z: 0.648, tilt: 16, w: 0.310, h: 0.112, kind: "twin" });
      // 中央: 画面、吹き出し口、空調、下の物入れ
      vent(B, panel(-0.082, by - 0.024, 0.624, 8), 0.115, 0.036); vent(B, panel(0.082, by - 0.024, 0.624, 8), 0.115, 0.036); hazard(B, panel(0, by - 0.024, 0.620, 8), 0.024);
      screenBox(B, X, { x: 0, y: by - 0.112, z: 0.626, tilt: 7, w: 0.205, h: 0.112, keys: 5 });
      climate(B, panel(0, by - 0.222, 0.640, 9), { kind: "auto", w: 0.235, h: 0.070, knobs: 1 });
      B.add(sub((s) => { s.box(DRK, 0.20, 0.045, 0.006, 0, 0, 0); seam(s, 0.21, 0.055, 0, 0, 0.001); s.rb(K(0x232528, 11), 0.20, 0.046, 0.006, 0.003, 0, 0, 0.003); s.rb(CHR, 0.05, 0.004, 0.004, 0.0015, 0, -0.015, 0.007); }), panel(0, by - 0.300, 0.658, 14));
      for (const s of [-1, 1]) vent(B, panel(s * 0.70, by - 0.040, 0.655, 6, -s * 6), 0.100, 0.052);
      glovebox(B, X, 0.42, by - 0.225, 0.694, 0.40, 0.15, 8); B.box(DRK, 0.40, 0.002, 0.002, 0.42, by - 0.06, 0.6615);
      kneeR(B, X, -0.645, by - 0.165, 0.680, 12); B.rb(K(0x1a1c1e, 11), 0.05, 0.018, 0.03, 0.005, -0.66, by - 0.36, 0.70);
      console_(B, X, { x: 0, z0: -0.42, z1: 0.68, h0: 0.330, h1: 0.255, w: 0.225, c: 0x292b2e }); const cy = X.conY(0.27);
      B.rb(wood, 0.170, 0.008, 0.42, 0.004, 0, X.conY(0.24) + 0.004, 0.24, 0.075); cup(B, 0.030, X.conY(0.09) + 0.009, 0.095, 0.036, CHR); cup(B, 0.030, X.conY(0.18) + 0.007, 0.185, 0.036, CHR);
      gate(B, mtx(0, X.conY(0.36) + 0.010, 0.365, -Math.PI / 2 + 0.075, Math.PI, 0), 0.092, 0.135); B.add(shifter("gate", { L: 0.085, boot: K(0x1c1d1f, 2) }), mtx(-0.010, X.conY(0.345) + 0.010, 0.345, -0.12, 0, 0));
      pad(B, K(0x2b2d31, 2), { w: 0.200, l: 0.330, t: 0.055, r: 0.022, nu: 3, nv: 4 }, mtx(0, X.conY(-0.18) + 0.052, -0.185)); B.rb(CHR, 0.05, 0.010, 0.012, 0.003, 0, X.conY(-0.02) + 0.028, -0.022);
      B.rb(K(0x232528, 11), 0.024, 0.030, 0.190, 0.010, -0.082, X.conY(0.10) + 0.020, 0.135, -0.16); B.rb(CHR, 0.014, 0.012, 0.014, 0.004, -0.082, X.conY(0.2) + 0.040, 0.232, -0.16);
      const c = { main: K(0x3a3c40, 1), side: K(0x2f3135, 1), shell: K(0x2a2c2f, 0), stitch: K(0x5b5e63, 1) }, st = { c, w: 0.515, bh: 0.600, len: 0.50, bol: 0.034, fl: X.fl, rec: 21 };
      seat(B, -0.37, 0.470, -0.22, Object.assign({ lever: -1, buckle: [0.27] }, st)); seat(B, 0.37, 0.470, -0.22, Object.assign({ lever: 1, buckle: [-0.27] }, st));
      seat(B, 0, 0.455, -0.95, { c, w: 1.32, len: 0.49, bh: 0.56, div: 3, heads: [-0.40, 0.40], hh: 0.13, hUp: -0.035, base: 0, back: 0, fl: X.fl, rec: 24, taper: 0.93, buckle: [-0.12, 0.12, 0.17] }); B.box(K(0x232426, 5), 1.36, 0.17, 0.03, 0, 0.375, -0.66);
      // 後ろの窓の下の棚
      B.rb(K(0x2e2f31, 5), 1.20, 0.02, 0.34, 0.006, 0, X.beltY(-1.3) - 0.030, -1.30); for (const s of [-1, 1]) B.cyl(K(0x1b1c1e, 10), 0.075, 0.008, s * 0.40, X.beltY(-1.3) - 0.018, -1.31, 0, 0, 0, 26);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.0, 0.86, { y: 0.735, main: s < 0, acc: wood, accH: 0.034, accY: 0.150, gloss: 1 }); doorTrim(B, X, s, -0.90, -0.10, { y: 0.735, acc: wood, accH: 0.034, accY: 0.150, gloss: 1 }); }
      mats(B, X, 0x2b2c2f, [[-0.37, 0.40, 0.42, 0.50], [0.37, 0.40, 0.42, 0.50], [-0.37, -0.52, 0.42, 0.34], [0.37, -0.52, 0.42, 0.34]]);
      X.wheel = { R: 0.186, r: 0.0165, spokes: [[8, 0.060, 0.034], [172, 0.060, 0.034], [270, 0.062, 0.050]], sw: 1, spTrim: CHR, rimK: 2 }; X.col = {}; },
  };

  /* ---- コンパクト（ハイブリッド）: 前寄りの細長い液晶の計器、立てた大きな画面、小さなつまみの変速 ---- */
  TYPES.compact = { floor: 0.28, H: [-0.36, 0.480, -0.16], eye: [-0.36, 1.200, -0.130], hub: [-0.36, 0.825, 0.42], R: 0.180, tilt: 23, R1: [0.36, 0.485, -0.93], tunnel: 0.07, rows: 2,
    pal: { pil: 0x8d9093, pilB: 0x2a2c2e, head: 0xb4b5b4, doorUp: 0x1f2124, doorMid: 0x31404f, doorMidK: 1, doorLo: 0x202225, side: 0x25272a, carpet: 0x1e1f21, arm: 0x26282b },
    build(B, X) { const up = K(0x1f2124, 0), lo = K(0x26282b, 0), sof = K(0x33414f, 1), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      const top = [[z0 - 0.01, by], [1.00, by + 0.008], [0.88, by + 0.004], [0.78, by - 0.010], [0.735, by - 0.024], [0.722, by - 0.042]]; strip(B, X, up, () => top, -0.9, 0.9, [0, 1, -0.3]);
      strip(B, X, sof, () => [[0.722, by - 0.042], [0.700, by - 0.056], [0.690, by - 0.085], [0.694, by - 0.118]], -0.9, 0.9); strip(B, X, CHR, () => [[0.694, by - 0.118], [0.688, by - 0.120], [0.688, by - 0.125], [0.694, by - 0.128]], -0.9, 0.9);
      const lw = [[0.694, by - 0.128], [0.715, by - 0.19], [0.722, by - 0.28], [0.755, by - 0.38], [0.86, by - 0.48]], lwC = [[0.690, by - 0.128], [0.655, by - 0.17], [0.640, by - 0.24], [0.660, by - 0.34], [0.80, by - 0.48]]; strip(B, X, lo, mixP(lw, [[lwC, -0.13, 0.13, 0.03]]), -0.9, 0.9);
      hood(B, up, { x: -0.36, y: by + 0.016, z0: 0.95, z1: 0.745, w: 0.330, h: 0.082, p: 0.34, q: 0.4, deep: 0.05 }); meterBox(B, X, { x: -0.36, y: by + 0.028, z: 0.760, tilt: 12, w: 0.262, h: 0.066, kind: "digital" });
      screenBox(B, X, { x: 0.0, y: by + 0.004, z: 0.668, tilt: 9, w: 0.232, h: 0.140, free: 1 }); B.rb(up, 0.16, 0.05, 0.06, 0.012, 0, by - 0.045, 0.705);
      for (const s of [-1, 1]) vent(B, panel(s * 0.105, by - 0.096, 0.6885, 4), 0.120, 0.026, { fr: BLK }); vent(B, panel(-0.690, by - 0.080, 0.694, 4, 6), 0.105, 0.036, { fr: BLK }); vent(B, panel(0.690, by - 0.080, 0.694, 4, -6), 0.105, 0.036, { fr: BLK });
      hazard(B, panel(0, by - 0.146, 0.672, 28), 0.022); climate(B, panel(0, by - 0.202, 0.645, 14), { kind: "auto", w: 0.220, h: 0.060, key: BLK, knobs: 1, knobK: K(0x8f9498, 3) });
      B.add(sub((s) => { s.rb(K(0x17191b, 11), 0.200, 0.012, 0.110, 0.005, 0, 0, 0); s.box(K(0x3b3e42, 7), 0.150, 0.003, 0.085, 0, 0.007, 0); s.box(K(0x7fb6e0, 8), 0.016, 0.0006, 0.010, 0, 0.009, 0.02); }), mtx(0, by - 0.312, 0.615, 0.10));
      glovebox(B, X, 0.40, by - 0.250, 0.720, 0.38, 0.15, 5); kneeR(B, X, -0.620, by - 0.180, 0.706, 10); B.cyl(K(0x202326, 11), 0.021, 0.014, -0.128, by - 0.185, 0.690, Math.PI / 2 - 0.1, 0, 0, 22); B.cyl(K(0x79b8e6, 8), 0.0235, 0.008, -0.128, by - 0.185, 0.692, Math.PI / 2 - 0.1, 0, 0, 22);
      console_(B, X, { x: 0, z0: -0.38, z1: 0.66, h0: 0.295, h1: 0.245, w: 0.200, c: 0x222427 }); B.rb(BLK, 0.150, 0.007, 0.36, 0.003, 0, X.conY(0.29) + 0.004, 0.29, 0.05); B.add(shifter("joy", { t: K(0x5fa8dd, 3) }), mtx(-0.005, X.conY(0.40) + 0.006, 0.400)); for (const [i, z] of [0.33, 0.305].entries()) B.rb(K(0x2b2e31, 11), 0.040, 0.008, 0.018, 0.003, -0.02, X.conY(z) + 0.010, z);
      cup(B, 0, X.conY(0.215) + 0.009, 0.225, 0.037, K(0x55595c, 3)); cup(B, 0, X.conY(0.12) + 0.007, 0.130, 0.037, K(0x55595c, 3)); pad(B, K(0x26282b, 2), { w: 0.170, l: 0.300, t: 0.055, r: 0.022, nu: 3, nv: 4 }, mtx(0, X.conY(-0.15) + 0.055, -0.150));
      const c = { main: K(0x3d4c5b, 1), side: K(0x24262a, 1), shell: K(0x222427, 0), stitch: K(0x7e98ad, 1) }, st = { c, w: 0.495, bh: 0.635, len: 0.49, bol: 0.040, fl: X.fl, rec: 20, taper: 0.74, hh: 0.17, hw: 0.23, hUp: -0.030, hk: "one" };
      seat(B, -0.36, 0.480, -0.16, Object.assign({ lever: -1, buckle: [0.26] }, st)); seat(B, 0.36, 0.480, -0.16, Object.assign({ lever: 1, buckle: [-0.26] }, st));
      seat(B, 0, 0.485, -0.93, { c, w: 1.26, len: 0.46, bh: 0.55, div: 3, heads: [-0.39, 0.39], hh: 0.13, hUp: -0.030, base: 0, fl: X.fl, rec: 23, taper: 0.94, buckle: [-0.12, 0.12, 0.17], pocket: 0 }); B.box(K(0x1e1f21, 5), 1.30, 0.17, 0.03, 0, 0.370, -0.63); B.rb(K(0x232527, 5), 1.10, 0.012, 0.40, 0.005, 0, 0.90, -1.42);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.06, 0.88, { y: 0.735, main: s < 0, acc: K(0x9aa0a5, 3), accH: 0.010, accY: 0.175, gloss: 1, hk: BLK }); doorTrim(B, X, s, -0.86, -0.04, { y: 0.735, acc: K(0x9aa0a5, 3), accH: 0.010, accY: 0.175, hk: BLK }); }
      mats(B, X, 0x232528, [[-0.36, 0.44, 0.40, 0.48], [0.36, 0.44, 0.40, 0.48], [-0.36, -0.46, 0.40, 0.30], [0.36, -0.46, 0.40, 0.30]]);
      X.wheel = { R: 0.180, r: 0.0165, flat: 0.10, spokes: [[4, 0.066, 0.040], [176, 0.066, 0.040], [270, 0.050, 0.044]], sw: 1, spTrim: K(0x3b3e42, 4), pw: 0.135, ph: 0.105 }; X.col = {}; },
  };

  /* ---- 新しい背の高い軽: ベージュと茶。遠くの高い所に細い計器、広い棚、計器盤から出る変速、つながった前の席 ---- */
  TYPES.kei = { floor: 0.32, H: [-0.33, 0.610, 0.0], eye: [-0.33, 1.335, 0.010], hub: [-0.33, 0.930, 0.455], R: 0.180, tilt: 27, R1: [0.30, 0.615, -0.99], tunnel: 0, rows: 2, grabs: [[1, -0.05], [1, -0.80], [-1, -0.80]], visW: 0.42, pz: 0.61,
    pal: { pil: 0xcfc7b5, pilB: 0x5d4c3e, head: 0xd6cfbf, doorUp: 0x55463a, doorMid: 0xc3b59c, doorMidK: 0, doorLo: 0xb3a58c, side: 0xbcae95, carpet: 0x55493e, arm: 0x8a765f, armK: 1, pocket: 0x6a594b },
    build(B, X) { const up = K(0x4c3f35, 0), be = K(0xc2b49b, 0), br = K(0x6a584a, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      strip(B, X, up, mixP([[z0 - 0.04, by], [0.88, by + 0.012], [0.80, by + 0.016], [0.735, by + 0.012], [0.712, by - 0.004]], [[[[z0 - 0.04, by], [0.90, by + 0.012], [0.84, by + 0.018], [0.80, by + 0.016], [0.785, by + 0.000]], -0.62, -0.04, 0.04]]), -0.8, 0.8, [0, 1, -0.3]);
      // 棚: 上の段と下の段の間が、奥まった物置き
      strip(B, X, br, mixP([[0.712, by - 0.004], [0.735, by - 0.018], [0.795, by - 0.030], [0.800, by - 0.088], [0.720, by - 0.100], [0.690, by - 0.096]], [[[[0.785, by + 0.000], [0.786, by - 0.018], [0.788, by - 0.030], [0.782, by - 0.088], [0.720, by - 0.100], [0.690, by - 0.096]], -0.62, -0.14, 0.03], [[[0.712, by - 0.004], [0.690, by - 0.018], [0.672, by - 0.030], [0.668, by - 0.088], [0.668, by - 0.098], [0.668, by - 0.100]], -0.135, 0.135, 0.015]]), -0.8, 0.8, [0, 0.6, -0.8]);
      const lw = [[0.690, by - 0.096], [0.668, by - 0.108], [0.664, by - 0.16], [0.668, by - 0.24], [0.690, by - 0.33], [0.80, by - 0.46]], lwC = [[0.668, by - 0.100], [0.650, by - 0.112], [0.640, by - 0.17], [0.646, by - 0.25], [0.676, by - 0.33], [0.79, by - 0.46]]; strip(B, X, be, mixP(lw, [[lwC, -0.135, 0.135, 0.02]]), -0.8, 0.8);
      B.add(sub((q) => q.rb(K(0x9d7a55, 9), 0.42, 0.026, 0.006, 0.003, 0, 0, 0)), panel(0.43, by - 0.118, 0.664, 6));
      hood(B, up, { x: -0.33, y: by + 0.054, z0: 0.90, z1: 0.742, w: 0.340, h: 0.092, p: 0.30, q: 0.35, deep: 0.05 }); meterBox(B, X, { x: -0.33, y: by + 0.082, z: 0.758, tilt: 8, w: 0.285, h: 0.062, kind: "keiD" });
      screenBox(B, X, { x: 0.0, y: by - 0.040, z: 0.660, tilt: 7, w: 0.205, h: 0.116, keys: 4 }); vent(B, panel(-0.215, by - 0.150, 0.660, 2), 0.085, 0.060, { fr: K(0x8a7a68, 11) }); vent(B, panel(0.170, by - 0.165, 0.662, 2), 0.070, 0.056, { fr: K(0x8a7a68, 11) }); for (const s of [-1, 1]) vent(B, panel(s * 0.615, by - 0.050, 0.725, 4, -s * 6), 0.075, 0.062, { round: 1, fr: K(0x8a7a68, 11) });
      climate(B, panel(0.028, by - 0.150, 0.642, 8), { kind: "auto", w: 0.170, h: 0.056, key: K(0x2c2825, 11) }); hazard(B, panel(0.040, by - 0.108, 0.652, 20), 0.020);
      gate(B, panel(-0.085, by - 0.175, 0.638, 10), 0.052, 0.120, K(0x2c2825, 4)); B.add(shifter("panel", { k: K(0x3a2f28, 2) }), mtx(-0.092, by - 0.165, 0.636));
      B.add(sub((q) => { q.box(DRK, 0.18, 0.060, 0.004, 0, 0, 0); seam(q, 0.185, 0.066, 0, 0, 0.002); }), panel(0.03, by - 0.235, 0.644, 6)); glovebox(B, X, 0.40, by - 0.250, 0.668, 0.34, 0.14, 4, br); kneeR(B, X, -0.560, by - 0.165, 0.661, 6);
      // 引き出しの飲み物入れ（左右の端）
      for (const s of [-1, 1]) { B.rb(br, 0.090, 0.022, 0.080, 0.008, s * 0.585, by - 0.118, 0.655); cup(B, s * 0.585, by - 0.106, 0.648, 0.033, K(0x8a7a68, 11)); }
      const c = { main: K(0xb7a78d, 1), side: K(0x6e5b4b, 1), shell: K(0x5d4d41, 0), stitch: K(0xe0d5c0, 1) }, st = { c, w: 0.545, bh: 0.590, len: 0.49, bol: 0.018, fl: X.fl, rec: 18, taper: 0.88, ct: 0.16, pocket: 0 };
      seat(B, -0.315, 0.610, 0.0, Object.assign({ lever: -1, arm: 1, buckle: [0.255] }, st)); seat(B, 0.315, 0.610, 0.0, Object.assign({ lever: 1, buckle: [-0.255] }, st)); pad(B, c.main, { w: 0.13, l: 0.40, t: 0.12, r: 0.03, nu: 2, nv: 4 }, mtx(0, 0.600, 0.10, -0.10));
      for (const s of [-1, 1]) for (const [y, h, z, r] of [[1.02, 0.32, -1.640, 0.09], [1.37, 0.42, -1.612, 0.09]]) B.box(RUB, 0.100, h, 0.012, s * 0.482, y, z, 0, r);   // 後ろの窓の左右の黒い縁（外の縦長の尾灯の裏を隠す）
      for (const s of [-1, 1]) seat(B, s * 0.305, 0.615, -0.99, { c, w: 0.590, len: 0.46, bh: 0.55, bol: 0.012, heads: [0], hh: 0.14, fl: X.fl, rec: 20, taper: 0.93, buckle: [-s * 0.26], pocket: 0 });
      // 前の席の背の折りたたみの机
      for (const s of [-1, 1]) B.rb(K(0x4a3d33, 11), 0.30, 0.20, 0.018, 0.008, s * 0.315, 0.930, -0.330, 0.27);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.02, 0.80, { y: 0.800, main: s < 0, spk: 1, hk: K(0x8a7a68, 3) }); doorTrim(B, X, s, -1.05, -0.12, { y: 0.800, hk: K(0x8a7a68, 3), arm: 0.10 }); }
      for (const s of [-1, 1]) pilGrip(B, X, s, K(0x4a3d33, 11), 0.12, 0.62);   // 乗り降りの縦の握り（後ろの引き戸の前の柱）
      mats(B, X, 0x5a4c40, [[-0.33, 0.44, 0.42, 0.42], [0.33, 0.44, 0.42, 0.42], [0, -0.50, 1.10, 0.52]]);
      X.wheel = { R: 0.180, r: 0.0150, rim: 0x3d332b, rimK: 11, sp: 0x3d332b, pad: 0x43382f, spokes: [[-14, 0.050, 0.034], [194, 0.050, 0.034], [270, 0.050, 0.040]], sw: 1, swK: K(0x2c2825, 11), pw: 0.155, ph: 0.120 }; X.col = { col: 0x43382f }; },
  };

  /* ---- 中古の軽: 飾りのない灰色。針の計器 1 つ、回すつまみの空調、CD の付いた古いラジオ。色あせ・すれ・後から付けた物 ---- */
  TYPES.kei2 = { floor: 0.27, H: [-0.33, 0.450, -0.14], eye: [-0.33, 1.170, -0.120], hub: [-0.33, 0.800, 0.395], R: 0.182, tilt: 25, R1: [0.30, 0.460, -0.88], tunnel: 0.05, rows: 2, noCam: 1, age: 1, grabs: [[1, -0.05]], visW: 0.36, pz: 0.60,
    pal: { pil: 0xa9a496, pilB: 0x9a9587, head: 0xb3ad9c, doorUp: 0x5a5a56, doorMid: 0x6f6e68, doorMidK: 0, doorLo: 0x5f5e59, side: 0x66655f, carpet: 0x3f3d39, arm: 0x55544f, armK: 0, sill: 0x9c9a92 },
    build(B, X) { const up = K(0x4a4a47, 0), lo = K(0x5d5c57, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      strip(B, X, up, () => [[z0 - 0.01, by], [0.86, by + 0.012], [0.76, by + 0.012], [0.700, by - 0.002], [0.682, by - 0.024]], -0.8, 0.8, [0, 1, -0.3]);
      const lw = [[0.682, by - 0.024], [0.680, by - 0.080], [0.688, by - 0.130], [0.735, by - 0.150], [0.735, by - 0.200], [0.690, by - 0.215], [0.700, by - 0.29], [0.80, by - 0.40]], lwC = [[0.682, by - 0.024], [0.646, by - 0.050], [0.642, by - 0.130], [0.645, by - 0.160], [0.650, by - 0.220], [0.656, by - 0.240], [0.680, by - 0.30], [0.79, by - 0.40]]; strip(B, X, lo, mixP(lw, [[lwC, -0.13, 0.13, 0.02]]), -0.8, 0.8);
      hood(B, up, { x: -0.33, y: by - 0.014, z0: 0.84, z1: 0.622, w: 0.300, h: 0.064, p: 0.70, q: 0.75 }); meterBox(B, X, { x: -0.33, y: by - 0.079, z: 0.664, tilt: 14, w: 0.218, h: 0.112, rc: 0.050, kind: "single" });
      // 中央: 2 段の古いラジオ、すべる調整つまみと回すつまみの空調
      for (const s of [-1, 1]) vent(B, panel(s * 0.062, by - 0.040, 0.652, 6), 0.108, 0.038, { fr: K(0x3b3b39, 11) }); B.add(sub((s) => { s.rb(K(0x111214, 11), 0.178, 0.050, 0.014, 0.003, 0, 0, 0); s.card("@radio", 0.168, 0.042, 0, 0, 0.0074); s.rb(K(0x9a9da0, 3), 0.024, 0.024, 0.016, 0.006, 0.070, 0, 0.010); }), panel(0, by - 0.094, 0.644, 4)); B.add(sub((s) => { s.box(DRK, 0.176, 0.046, 0.004, 0, 0, 0); s.rb(K(0xb9ad8a, 11), 0.10, 0.004, 0.02, 0.001, -0.01, -0.019, 0.006); }), panel(0, by - 0.150, 0.644, 4));
      climate(B, panel(0, by - 0.208, 0.648, 8), { kind: "dial", w: 0.215, h: 0.066, key: K(0x3f3f3c, 11), knob: K(0x232425, 11) }); hazard(B, panel(-0.112, by - 0.014, 0.655, 30), 0.022);
      for (const s of [-1, 1]) vent(B, panel(s * 0.585, by - 0.055, 0.682, 4, -s * 5), 0.090, 0.050, { fr: K(0x3b3b39, 11) }); glovebox(B, X, 0.36, by - 0.075, 0.6805, 0.30, 0.095, 2, K(0x4a4a47, 11));
      kneeR(B, X, -0.520, by - 0.105, 0.683, 4); B.add(sub((s) => { s.rb(K(0x17181a, 11), 0.105, 0.030, 0.085, 0.005, 0, 0, 0); s.box(K(0x74d28a, 8), 0.006, 0.003, 0.001, 0.03, 0.004, 0.043); s.card("@etc", 0.05, 0.012, -0.015, 0.002, 0.0436); }), panel(-0.500, by - 0.178, 0.690, 0));
      console_(B, X, { x: 0, z0: -0.18, z1: 0.62, h0: 0.110, h1: 0.140, w: 0.170, c: 0x4a4a46 }); gate(B, mtx(0, X.conY(0.40) + 0.004, 0.400, -Math.PI / 2, Math.PI, 0), 0.080, 0.130, K(0x2a2a28, 11)); B.add(shifter("gate", { L: 0.120, k: K(0x1e1f20, 11), t: K(0x8f9396, 3) }), mtx(-0.008, X.conY(0.37) + 0.002, 0.375, -0.16)); cup(B, 0, X.conY(0.22) + 0.001, 0.235, 0.035, K(0x33332f, 11));
      B.tube(K(0x2a2a28, 11), [[0.03, X.conY(0.0), -0.04], [0.03, X.conY(0) + 0.05, 0.06], [0.03, X.conY(0) + 0.075, 0.16]], 0.011, 0.03, 9, true); B.cyl(K(0x8f9396, 3), 0.006, 0.010, 0.03, X.conY(0) + 0.078, 0.170, Math.PI / 2 - 0.2, 0, 0, 10);   // 手で引く駐車ブレーキ
      const c = { main: K(0x66635b, 1), side: K(0x4b4a46, 1), shell: K(0x55544f, 0), head: K(0x4b4a46, 1) }, st = { c, w: 0.480, bh: 0.590, len: 0.47, bol: 0.018, fl: X.fl, rec: 20, taper: 0.72, hh: 0.16, hw: 0.21, hUp: -0.045, hk: "one", ct: 0.13, bt: 0.085 };
      seat(B, -0.33, 0.450, -0.14, Object.assign({ lever: -1, buckle: [0.245] }, st)); seat(B, 0.33, 0.450, -0.14, Object.assign({ lever: 1, buckle: [-0.245] }, st));
      seat(B, 0, 0.460, -0.88, { c, w: 1.12, len: 0.43, bh: 0.50, div: 2, heads: [-0.28, 0.28], hh: 0.085, hw: 0.20, hUp: -0.040, base: 0, fl: X.fl, rec: 20, taper: 0.95, ct: 0.12, bt: 0.080, pocket: 0, buckle: [-0.05, 0.05] }); B.box(K(0x3f3d39, 5), 1.16, 0.15, 0.02, 0, 0.345, -0.60);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.02, 0.80, { y: 0.690, main: s < 0, hk: K(0x2c2d2e, 11) }); doorTrim(B, X, s, -0.86, -0.12, { y: 0.690, hk: K(0x2c2d2e, 11), spk: 0 }); }
      // 後から付けた物: 吹き出し口の芳香剤、助手席のクッション、箱ティッシュ
      B.add(sub((s) => { s.rb(K(0x3f8f7a, 11), 0.040, 0.030, 0.020, 0.008, 0, 0, 0); s.box(K(0xdfeee9, 11), 0.022, 0.012, 0.002, 0, 0, 0.0105); }), panel(0.585, by - 0.055, 0.668, 4)); pad(B, K(0x4f5a55, 1), { w: 0.38, l: 0.38, t: 0.05, r: 0.024, nu: 4, nv: 4, h: (u, v) => 0.012 * Math.cos(u * 4.7) * Math.cos(v * 4.7) }, mtx(0.33, 0.498, 0.00, -0.12)); B.add(sub((s) => { s.rb(K(0xc8b9a6, 11), 0.115, 0.050, 0.235, 0.004, 0, 0, 0); s.rb(K(0xf0eee8, 1), 0.03, 0.05, 0.10, 0.008, 0, 0.040, 0, 0, 0.3); }), mtx(0.30, X.fl + 0.24, -0.46, 0, 0.3, 0)); B.rb(K(0x4a4a47, 11), 0.20, 0.22, 0.02, 0.006, 0.30, X.fl + 0.12, -0.46);
      mats(B, X, 0x4c4236, [[-0.33, 0.38, 0.40, 0.44], [0.33, 0.38, 0.40, 0.44], [-0.30, -0.46, 0.38, 0.24], [0.30, -0.46, 0.38, 0.24]]);
      X.wheel = { R: 0.182, r: 0.0140, rim: 0x2b2b2a, rimK: 11, sp: 0x323230, pad: 0x363634, spokes: [[-20, 0.052, 0.036], [200, 0.052, 0.036]], pw: 0.175, ph: 0.115, py: -0.010, pt: -0.10 }; X.col = { col: 0x3c3c3a, key: 1 }; },
  };
  /* ---- ミニバン（7 人乗り）: 高い目の位置、大きな画面、画面の下の小さな台の変速、2 列目は 1 人ずつの席、3 列 ---- */
  TYPES.minivan = { floor: 0.40, H: [-0.40, 0.690, 0.02], eye: [-0.40, 1.415, 0.040], hub: [-0.40, 1.010, 0.560], R: 0.184, tilt: 29, R1: [0.40, 0.725, -0.95], R2: [0.36, 0.725, -1.72], tunnel: 0, rows: 3, grabs: [[1, 0.0], [1, -0.85], [-1, -0.85]], visW: 0.40, pz: 0.88,
    pal: { pil: 0xa7a49d, pilB: 0x2c2d2f, head: 0xc7c4bc, doorUp: 0x1f2023, doorMid: 0x2b2c30, doorMidK: 2, doorLo: 0x212225, side: 0x55534f, carpet: 0x29292b, arm: 0x26272a },
    build(B, X) { const up = K(0x1e1f22, 0), lo = K(0x26272b, 0), lea = K(0x2a2b2f, 2), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004, sil = K(0xaeb2b6, 3);
      strip(B, X, up, mixP([[z0 - 0.01, by], [1.12, by + 0.010], [1.00, by + 0.006], [0.90, by - 0.010], [0.870, by - 0.030]], [[[[z0 - 0.01, by], [1.12, by + 0.014], [1.02, by + 0.018], [0.94, by + 0.010], [0.905, by - 0.012]], -0.70, 0.14, 0.05]]), -0.9, 0.9, [0, 1, -0.3]);
      strip(B, X, lea, mixP([[0.870, by - 0.030], [0.845, by - 0.046], [0.836, by - 0.085], [0.850, by - 0.125]], [[[[0.905, by - 0.012], [0.880, by - 0.040], [0.850, by - 0.085], [0.850, by - 0.125]], -0.70, 0.14, 0.04]]), -0.9, 0.9);
      strip(B, X, sil, () => [[0.850, by - 0.125], [0.840, by - 0.128], [0.840, by - 0.137], [0.848, by - 0.140]], -0.9, 0.9);
      const lw = [[0.848, by - 0.140], [0.856, by - 0.21], [0.862, by - 0.30], [0.890, by - 0.40], [1.00, by - 0.52]], lwC = [[0.845, by - 0.140], [0.790, by - 0.185], [0.770, by - 0.260], [0.790, by - 0.37], [0.93, by - 0.52]]; strip(B, X, lo, mixP(lw, [[lwC, -0.16, 0.16, 0.03]]), -0.9, 0.9);
      hood(B, up, { x: -0.40, y: by - 0.010, z0: 1.08, z1: 0.850, w: 0.400, h: 0.052, p: 0.36, q: 0.42, deep: 0.07 }); meterBox(B, X, { x: -0.40, y: by - 0.088, z: 0.815, tilt: 14, w: 0.330, h: 0.098, kind: "tft" });
      screenBox(B, X, { x: 0.0, y: by - 0.028, z: 0.838, tilt: 12, w: 0.250, h: 0.146, free: 1 });
      for (const s of [-1, 1]) vent(B, panel(s * 0.080, by - 0.160, 0.822, 28), 0.125, 0.026, { fr: BLK }); vent(B, panel(-0.735, by - 0.075, 0.850, 6, 5), 0.080, 0.070, { fr: sil }); vent(B, panel(0.700, by - 0.085, 0.848, 6, -5), 0.120, 0.040, { fr: sil });
      // 画面の下の台: 空調・変速・スイッチ
      climate(B, panel(0, by - 0.222, 0.778, 17), { kind: "auto", w: 0.245, h: 0.060, key: BLK, knobs: 1 }); { const y = by - 0.300, M = mtx(0, y, 0.735, 0.20); B.add(sub((q) => { q.rb(lo, 0.270, 0.080, 0.180, 0.020, 0, -0.045, 0); q.rb(BLK, 0.235, 0.008, 0.145, 0.004, 0, -0.002, 0); q.add(shifter("gate", { L: 0.045, k: K(0x1a1b1d, 2) }), mtx(-0.055, 0, 0.010)); for (let i = 0; i < 3; i++) q.rb(K(0x2b2d30, 11), 0.034, 0.010, 0.020, 0.003, 0.055, 0.004, 0.040 - i * 0.030); q.rb(K(0x26282b, 7), 0.080, 0.004, 0.030, 0.002, 0.055, 0.002, -0.058); q.add(sub((r) => r.card("@prnd", 0.017, 0.085, 0, 0, 0)), mtx(-0.018, 0.0028, 0.01, -Math.PI / 2, 0, 0)); }), M); }
      hazard(B, panel(0, by - 0.122, 0.8315, 10), 0.020); glovebox(B, X, 0.46, by - 0.255, 0.858, 0.40, 0.15, 4); kneeR(B, X, -0.690, by - 0.190, 0.852, 6); B.cyl(K(0x202326, 11), 0.021, 0.014, -0.180, by - 0.190, 0.838, Math.PI / 2 - 0.1, 0, 0, 22); B.cyl(sil, 0.0235, 0.008, -0.180, by - 0.190, 0.840, Math.PI / 2 - 0.1, 0, 0, 22);
      for (const s of [-1, 1]) { B.rb(lo, 0.095, 0.024, 0.090, 0.008, s * 0.690, by - 0.150, 0.810); cup(B, s * 0.690, by - 0.137, 0.800, 0.035); }
      const c = { main: K(0x35363b, 2), side: K(0x2a2b2f, 2), shell: K(0x222326, 0), stitch: K(0x8d9096, 1) }, f = X.fl, st = { c, w: 0.520, bh: 0.625, len: 0.50, bol: 0.030, fl: f, rec: 20, taper: 0.82 };
      seat(B, -0.40, 0.690, 0.02, Object.assign({ lever: -1, arm: 1, buckle: [0.265] }, st)); seat(B, 0.40, 0.690, 0.02, Object.assign({ lever: 1, arm: -1, buckle: [-0.265] }, st));
      // 前の席の間の低い物入れ（後ろへ歩いて通れる）
      B.rb(lo, 0.210, 0.21, 0.360, 0.020, 0, f + 0.105, 0.31); cup(B, 0.048, f + 0.211, 0.36, 0.036, sil); cup(B, -0.048, f + 0.211, 0.36, 0.036, sil); B.box(DRK, 0.17, 0.003, 0.15, 0, f + 0.211, 0.235);
      for (const s of [-1, 1]) seat(B, s * 0.400, 0.725, -0.95, Object.assign({}, st, { w: 0.500, bh: 0.640, len: 0.49, arm: -s, lever: s, buckle: [-s * 0.255], back: 1, heads: [0], hh: 0.18 }));
      for (const s of [-1, 1]) { const q = Object.assign({}, st, { w: 0.560, bh: 0.540, len: 0.42, bol: 0.010, heads: [0], hh: 0.135, hUp: -0.03, buckle: [-s * 0.24], pocket: 0, taper: 0.93, rec: 16, ct: 0.12 }); seat(B, s * 0.300, 0.725, -1.72, q); }
      // 天井: 横に長い後ろの空調の吹き出し口と、つり下げの画面、間接の明かり
      for (const s of [-1, 1]) for (const z of [-0.62, -1.42]) B.add(sub((q) => { q.rb(K(0xb9b6ae, 11), 0.17, 0.020, 0.075, 0.008, 0, 0, 0); q.box(DRK, 0.13, 0.002, 0.040, 0, -0.0105, 0); for (let i = -1; i <= 1; i++) q.box(K(0x55575a, 11), 0.13, 0.004, 0.005, 0, -0.012, i * 0.013); }), mtx(s * 0.50, X.roofY(z) - 0.022, z, 0, 0, s * 0.10));
      { const z = -0.42, y = X.roofY(z); B.rb(K(0xb9b6ae, 11), 0.30, 0.032, 0.20, 0.012, 0, y - 0.010, z); B.add(sub((q) => { q.rb(BLK, 0.285, 0.165, 0.016, 0.006, 0, 0, 0); }), mtx(0, y - 0.105, z + 0.075, 0.20)); B.rb(K(0x2c2d2f, 11), 0.10, 0.010, 0.030, 0.003, 0, y - 0.028, z - 0.075); }
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.04, 1.00, { y: 0.905, main: s < 0, acc: sil, accH: 0.008, accY: 0.130, gloss: 1 }); doorTrim(B, X, s, -0.98, -0.08, { y: 0.905, acc: sil, accH: 0.008, accY: 0.130, arm: -0.05 });
        B.rb(lo, 0.075, 0.045, 0.62, 0.015, s * (X.inX(-1.62, 0.93) - 0.035), 0.93, -1.62); cup(B, s * (X.inX(-1.42, 0.93) - 0.040), 0.954, -1.42, 0.034);
        // 後ろの席の窓の日よけ（下げてある取っ手だけ）と、乗り降りの大きな縦の握り
        B.box(K(0x3a3b3d, 11), 0.006, 0.012, 0.62, s * (X.inX(-0.55, X.beltY(-0.55)) - 0.012), X.beltY(-0.55) + 0.004, -0.55); pilGrip(B, X, s, K(0x8b8881, 11), 0.10, 0.62); }
      mats(B, X, 0x303034, [[-0.40, 0.66, 0.42, 0.48], [0.40, 0.66, 0.42, 0.48], [0, -0.50, 1.20, 0.52], [0, -1.33, 0.90, 0.30]]);
      X.wheel = { R: 0.184, r: 0.0165, spokes: [[2, 0.062, 0.040], [178, 0.062, 0.040], [270, 0.080, 0.090]], sw: 1, spTrim: sil, pw: 0.150, ph: 0.115 }; X.col = {}; },
  };

  /* ---- SUV: 幅の広い台、銀の縁どり、革に縫い目、ゴム巻きの大きなつまみ、太い変速レバー ---- */
  TYPES.suv = { floor: 0.37, H: [-0.395, 0.625, -0.12], eye: [-0.395, 1.345, -0.090], hub: [-0.395, 0.965, 0.470], R: 0.187, tilt: 24, R1: [0.40, 0.650, -0.98], tunnel: 0.08, rows: 2, grabs: [[1, -0.05], [1, -0.90], [-1, -0.90]],
    pal: { pil: 0x5a5b5d, pilB: 0x2a2b2d, head: 0x77787a, doorUp: 0x202124, doorMid: 0x6b4431, doorMidK: 2, doorLo: 0x232427, side: 0x2a2b2d, carpet: 0x232325, arm: 0x7a4d37 },
    build(B, X) { const up = K(0x212225, 2), lo = K(0x292a2d, 0), tan = K(0x70472f, 2), sil = K(0xb6babd, 3), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004;
      strip(B, X, up, () => [[z0 - 0.01, by], [1.05, by + 0.014], [0.92, by + 0.022], [0.80, by + 0.020], [0.745, by + 0.010], [0.722, by - 0.012]], -0.95, 0.95, [0, 1, -0.3]); B.add(sub((q) => { for (const s of [[-0.62, -0.62], [0.52, 0.80]]) if (s[0] > 0) q.tube(K(0xd08a5a, 1), [[-0.16, 0, 0], [0.32, 0, 0]], 0.0018, 0, 4); }), mtx(0.42, by + 0.0135, 0.744));
      strip(B, X, lo, () => [[0.722, by - 0.012], [0.738, by - 0.030], [0.745, by - 0.062]], -0.95, 0.95); strip(B, X, tan, () => [[0.745, by - 0.062], [0.712, by - 0.070], [0.700, by - 0.095], [0.704, by - 0.140], [0.722, by - 0.152]], -0.95, 0.95); strip(B, X, sil, () => [[0.722, by - 0.152], [0.710, by - 0.155], [0.710, by - 0.163], [0.720, by - 0.166]], -0.95, 0.95);
      const lw = [[0.720, by - 0.166], [0.732, by - 0.23], [0.740, by - 0.32], [0.775, by - 0.42], [0.88, by - 0.54]], lwC = [[0.700, by - 0.166], [0.670, by - 0.20], [0.655, by - 0.28], [0.650, by - 0.36], [0.74, by - 0.54]]; strip(B, X, lo, mixP(lw, [[lwC, -0.16, 0.16, 0.03]]), -0.95, 0.95);
      hood(B, up, { x: -0.395, y: by + 0.010, z0: 0.92, z1: 0.660, w: 0.410, h: 0.068, p: 0.42, q: 0.5 }); meterBox(B, X, { x: -0.395, y: by - 0.057, z: 0.698, tilt: 15, w: 0.316, h: 0.118, kind: "suv" });
      // 中央: 銀の縁の厚い枠
      B.rb(lo, 0.330, 0.250, 0.10, 0.018, 0, by - 0.120, 0.722, 0.12); for (const s of [-1, 1]) B.rb(sil, 0.010, 0.255, 0.022, 0.004, s * 0.168, by - 0.120, 0.668, 0.12); screenBox(B, X, { x: 0, y: by - 0.050, z: 0.664, tilt: 7, w: 0.232, h: 0.132, free: 1 });
      for (const s of [-1, 1]) vent(B, panel(s * 0.077, by - 0.158, 0.6605, 7), 0.120, 0.042, { fr: sil }); climate(B, panel(0, by - 0.232, 0.656, 9), { kind: "dial", w: 0.300, h: 0.072, knob: K(0x1c1d1f, 7) }); hazard(B, panel(0, by - 0.128, 0.6555, 7), 0.018);
      for (const s of [-1, 1]) vent(B, panel(s * 0.745, by - 0.040, 0.732, 4, -s * 7), 0.075, 0.072, { round: 1, fr: sil });
      B.add(sub((s) => { s.rb(K(0x1a1b1d, 7), 0.240, 0.010, 0.110, 0.004, 0, 0, 0); s.rb(lo, 0.260, 0.030, 0.016, 0.006, 0, 0.010, 0.060); }), mtx(0, by - 0.330, 0.620, 0.08)); B.tube(tan, [[0.28, by - 0.105, 0.700], [0.30, by - 0.110, 0.660], [0.56, by - 0.110, 0.660], [0.58, by - 0.105, 0.700]], 0.014, 0.03, 9);
      glovebox(B, X, 0.45, by - 0.270, 0.733, 0.40, 0.16, 5); kneeR(B, X, -0.695, by - 0.210, 0.728, 8); B.cyl(K(0x202326, 11), 0.021, 0.014, -0.200, by - 0.215, 0.712, Math.PI / 2 - 0.1, 0, 0, 22); B.cyl(sil, 0.0235, 0.008, -0.200, by - 0.215, 0.714, Math.PI / 2 - 0.1, 0, 0, 22);
      // 高い台: 両脇に握り、変速レバー、走り方を選ぶ丸いつまみ
      console_(B, X, { x: 0, z0: -0.42, z1: 0.66, h0: 0.355, h1: 0.360, w: 0.255, c: 0x292a2d }); const cy = X.conY(0.3); B.rb(BLK, 0.190, 0.008, 0.40, 0.004, 0, cy + 0.003, 0.34); for (const s of [-1, 1]) { B.tube(sil, [[s * 0.112, cy - 0.01, 0.12], [s * 0.112, cy + 0.045, 0.18], [s * 0.112, cy + 0.045, 0.50], [s * 0.112, cy + 0.01, 0.58]], 0.010, 0.05, 9); }
      B.add(shifter("gate", { L: 0.060, boot: K(0x1b1c1e, 2), k: tan }), mtx(-0.035, cy + 0.006, 0.410, -0.10)); gate(B, mtx(-0.080, cy + 0.008, 0.410, -Math.PI / 2, Math.PI, 0), 0.026, 0.100); B.add(sub((s) => { s.cyl(K(0x1a1b1d, 7), 0.030, 0.026, 0, 0.013, 0, 0, 0, 0, 26, 0.028); s.cyl(sil, 0.032, 0.006, 0, 0.003, 0, 0, 0, 0, 26); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s.box(K(0x0e0f10, 7), 0.004, 0.022, 0.004, Math.cos(a) * 0.030, 0.014, Math.sin(a) * 0.030, 0, -a); } }), mtx(0.045, cy + 0.006, 0.405)); for (let i = 0; i < 3; i++) B.rb(K(0x2b2d30, 11), 0.030, 0.009, 0.018, 0.003, 0.045, cy + 0.010, 0.345 - i * 0.026);
      cup(B, 0.045, cy + 0.008, 0.215, 0.038, sil); cup(B, -0.045, cy + 0.008, 0.215, 0.038, sil); pad(B, tan, { w: 0.235, l: 0.350, t: 0.060, r: 0.024, nu: 3, nv: 4 }, mtx(0, X.conY(-0.18) + 0.060, -0.190));
      const c = { main: K(0x2d2e31, 2), side: K(0x70472f, 2), shell: K(0x242528, 0), stitch: K(0xd08a5a, 1), head: K(0x2d2e31, 2) }, st = { c, w: 0.540, bh: 0.620, len: 0.51, bol: 0.040, fl: X.fl, rec: 21, taper: 0.80, quilt: 1 };
      seat(B, -0.395, 0.625, -0.12, Object.assign({ lever: -1, buckle: [0.28] }, st)); seat(B, 0.395, 0.625, -0.12, Object.assign({ lever: 1, buckle: [-0.28] }, st));
      seat(B, 0, 0.650, -0.98, { c: Object.assign({}, c, { main: c.main }), w: 1.42, len: 0.49, bh: 0.58, div: 3, heads: [-0.44, 0, 0.44], hh: 0.13, hUp: -0.03, base: 0, fl: X.fl, rec: 23, taper: 0.94, buckle: [-0.12, 0.12, 0.18], pocket: 0 }); B.box(K(0x232325, 5), 1.46, 0.22, 0.03, 0, 0.485, -0.66); vent(B, mtx(0, X.fl + 0.27, -0.432, 0, Math.PI, 0), 0.15, 0.05);
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.04, 0.92, { y: 0.880, main: s < 0, acc: sil, accH: 0.016, accY: 0.115, gloss: 1, grip: sil }); doorTrim(B, X, s, -1.18, -0.12, { y: 0.880, acc: sil, accH: 0.016, accY: 0.115, gloss: 1, arm: 0.08 }); }
      B.rb(K(0x1b1c1e, 11), 1.18, 0.022, 0.03, 0.008, 0, 1.12, -1.36); B.box(K(0x232326, 0), 1.18, 0.004, 0.55, 0, 1.12, -1.66);   // 荷室の巻き取りの覆い
      mats(B, X, 0x1f2022, [[-0.40, 0.44, 0.44, 0.50], [0.40, 0.44, 0.44, 0.50], [-0.40, -0.52, 0.44, 0.32], [0.40, -0.52, 0.44, 0.32]]);
      X.wheel = { R: 0.187, r: 0.0180, spokes: [[6, 0.070, 0.044], [174, 0.070, 0.044], [270, 0.060, 0.056]], sw: 1, spTrim: sil, pw: 0.150, ph: 0.120 }; X.col = {}; },
  };

  /* ---- 2 トントラック: 高く起きた姿勢、大きく寝たハンドル、大きな針の計器、運行の記録計、真ん中の席は背を倒して机 ---- */
  TYPES.truck = { floor: 0.95, H: [-0.45, 1.265, 1.500], eye: [-0.45, 1.945, 1.520], hub: [-0.45, 1.600, 1.960], R: 0.205, tilt: 52, R1: [0.52, 1.265, 1.50], tunnel: 0, rows: 1, fire: 0.05, noRear: 1, noMirror: 1, pitch: 8, beltZ: -0.50, grabs: [[1, 0.0], [-1, 0.10]], visW: 0.52, pz: 2.44, beltC: 0x2a2c2f,
    pal: { pil: 0x8d8f8e, pilB: 0x7b7d7c, head: 0xa3a5a2, doorUp: 0x4a4d50, doorMid: 0x6d7072, doorMidK: 0, doorLo: 0x5c5f61, side: 0x5c5f61, carpet: 0x2b2c2d, arm: 0x2f3133, armK: 0 },
    build(B, X) { const up = K(0x3a3d40, 0), lo = K(0x5a5d60, 0), bk = K(0x232527, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004, Y = by + 0.018;
      strip(B, X, up, () => [[z0 - 0.01, by], [2.66, Y], [2.54, Y + 0.010], [2.42, Y + 0.006], [2.385, Y - 0.018]], -0.95, 0.95, [0, 1, -0.3]);
      const lw = [[2.385, Y - 0.018], [2.392, Y - 0.10], [2.400, Y - 0.20], [2.440, Y - 0.30], [2.56, Y - 0.40]], lwC = [[2.385, Y - 0.018], [2.330, Y - 0.05], [2.300, Y - 0.17], [2.310, Y - 0.30], [2.45, Y - 0.40]]; strip(B, X, lo, mixP(lw, [[lwC, -0.20, 0.17, 0.04]]), -0.95, 0.95);
      hood(B, up, { x: -0.45, y: Y + 0.030, z0: 2.55, z1: 2.300, w: 0.480, h: 0.074, p: 0.42, q: 0.45, deep: 0.09 }); B.rb(bk, 0.455, 0.20, 0.06, 0.012, -0.45, Y - 0.060, 2.395, 0.42); meterBox(B, X, { x: -0.45, y: Y + 0.002, z: 2.345, tilt: 27, w: 0.390, h: 0.132, kind: "truck" });
      // 中央: 1 段目 音響と記録計、2 段目 空調、3 段目 灰皿と小物入れ
      B.add(sub((s) => { s.rb(K(0x111214, 11), 0.182, 0.053, 0.014, 0.003, 0.0, 0, 0); s.card("@radio", 0.172, 0.043, 0.0, 0, 0.0074); }), panel(0.0, Y - 0.072, 2.316, 13)); B.add(sub((s) => { s.rb(K(0x1a1c1e, 11), 0.182, 0.053, 0.014, 0.003, 0, 0, 0); s.card("@tacho", 0.172, 0.043, 0, 0, 0.0074); }), panel(0.0, Y - 0.130, 2.3025, 13));
      climate(B, panel(0, Y - 0.200, 2.300, 2), { kind: "dial", w: 0.230, h: 0.066, key: bk }); B.add(sub((s) => { s.rb(bk, 0.200, 0.045, 0.012, 0.004, 0, 0, 0); s.rb(K(0x8c9093, 3), 0.050, 0.008, 0.008, 0.003, 0, 0.004, 0.007); }), panel(0, Y - 0.262, 2.303, -4)); hazard(B, panel(-0.155, Y - 0.058, 2.322, 13), 0.026);
      for (const s of [-0.120, 0.120]) vent(B, panel(s * 0.9, Y - 0.026, 2.338, 40), 0.085, 0.030, { fr: bk }); for (const s of [-1, 1]) vent(B, panel(s * 0.765, Y - 0.062, 2.387, 5, -s * 6), 0.085, 0.060, { fr: bk });
      // 助手席側: 開いた棚と物入れ、上の伝票
      B.add(sub((s) => { s.box(DRK, 0.44, 0.075, 0.006, 0, 0, 0); s.rb(lo, 0.46, 0.016, 0.050, 0.006, 0, -0.044, 0.016); }), panel(0.47, Y - 0.070, 2.391, 4)); glovebox(B, X, 0.47, Y - 0.195, 2.398, 0.42, 0.12, 6, bk); B.add(sub((s) => { s.rb(K(0x5d4630, 11), 0.225, 0.005, 0.315, 0.002, 0, 0, 0); s.rb(K(0x9aa0a4, 3), 0.10, 0.014, 0.022, 0.004, 0, 0.008, -0.140); s.add(sub((q) => q.card("@clip", 0.20, 0.27, 0, 0, 0)), mtx(0, 0.0035, 0.012, -Math.PI / 2, Math.PI, 0)); }), mtx(0.40, Y + 0.017, 2.535, 0.03, 0.18, 0));
      kneeR(B, X, -0.755, Y - 0.145, 2.392, 6); B.rb(bk, 0.10, 0.026, 0.080, 0.008, -0.745, Y - 0.105, 2.37); cup(B, -0.745, Y - 0.091, 2.365, 0.035); B.rb(bk, 0.10, 0.026, 0.080, 0.008, 0.170, Y - 0.105, 2.29); cup(B, 0.170, Y - 0.091, 2.285, 0.035);
      // 変速: 計器盤の下の台から伸びる、倒せるレバー。左に駐車ブレーキ
      B.rb(lo, 0.17, 0.26, 0.20, 0.030, -0.085, Y - 0.43, 2.36); B.add(shifter("gate", { L: 0.150, boot: K(0x1c1d1f, 7), k: K(0x1c1d1f, 11) }), mtx(-0.115, Y - 0.315, 2.275, -0.50)); gate(B, panel(-0.035, Y - 0.345, 2.262, 20), 0.034, 0.095, bk); B.tube(bk, [[-0.135, X.fl + 0.12, 1.62], [-0.135, X.fl + 0.30, 1.74], [-0.135, X.fl + 0.36, 1.84]], 0.013, 0.04, 9, true);
      // 席: 運転席は体を支える形、真ん中と助手席はつながった 2 人用
      const c = { main: K(0x4a4d52, 1), side: K(0x36383c, 2), shell: K(0x3a3c3f, 0) }, c2 = { main: K(0x43464a, 2), side: K(0x36383c, 2), shell: K(0x3a3c3f, 0) }, st = { w: 0.510, bh: 0.620, len: 0.48, bol: 0.030, fl: X.fl, rec: 12, taper: 0.80, ct: 0.14 };
      seat(B, -0.45, 1.265, 1.50, Object.assign({ c, lever: 1, buckle: [0.27], pocket: 0 }, st)); seat(B, 0.53, 1.265, 1.50, Object.assign({}, st, { c: c2, w: 0.500, bol: 0.012, buckle: [-0.26], pocket: 0 }));
      pad(B, c2.main, { w: 0.360, l: 0.46, t: 0.14, r: 0.035, nu: 4, nv: 5 }, mtx(0.055, 1.270, 1.605, -0.10)); B.add(sub((s) => { pad(s, c2.shell, { w: 0.340, l: 0.440, t: 0.080, r: 0.022, nu: 3, nv: 3 }, mtx()); s.rb(K(0x2c2e30, 11), 0.27, 0.006, 0.31, 0.003, 0, 0.001, 0); cup(s, 0.11, 0.004, -0.12, 0.034); cup(s, -0.11, 0.004, -0.12, 0.034); s.rb(K(0xf0ead6, 11), 0.14, 0.004, 0.20, 0.001, 0.02, 0.006, 0.04, 0, 0.15); s.cyl(K(0x2b5fa8, 11), 0.004, 0.14, 0.09, 0.010, 0.05, Math.PI / 2, 0.3, 0, 8); }), mtx(0.055, 1.370, 1.560, -0.05));   // 真ん中の席の背を前に倒した机
      // 後ろの壁と暗い窓、上の棚
      { const z = X.z1 + 0.055, w = X.beltX(z), y0 = X.beltY(z), y1 = X.roofY(z + 0.1); B.box(K(0x8b8d8a, 6), w * 1.9, y1 - y0 + 0.03, 0.02, 0, (y0 + y1) / 2, z); B.rb(RUB, 1.02, 0.42, 0.016, 0.006, 0, y0 + 0.32, z + 0.012); B.box(K(0x1b2024, 4), 0.98, 0.38, 0.004, 0, y0 + 0.32, z + 0.021); }
      { const z = X.zr1 - 0.105, y = X.roofY(z), g = K(0x8f918e, 11); B.rb(g, 1.22, 0.018, 0.15, 0.008, 0, y - 0.090, z); B.rb(g, 1.22, 0.040, 0.018, 0.007, 0, y - 0.074, z - 0.070); for (const s of [-1, 0, 1]) B.box(K(0x7c7e7c, 11), 0.012, 0.070, 0.14, s * 0.60, y - 0.050, z); B.rb(K(0xc9b98f, 11), 0.30, 0.030, 0.12, 0.006, 0.32, y - 0.066, z); B.rb(K(0x3c5f8f, 11), 0.22, 0.024, 0.12, 0.005, -0.28, y - 0.069, z); }   // 頭上の棚（ガラスより 4cm 以上内側に収める）
      for (const s of [1, -1]) { doorTrim(B, X, s, 1.42, 2.62, { y: 1.300, main: s < 0, hk: bk, arm: -0.22, spk: 1 }); const x = X.sideAt(2.50, 0.3)[0] - 0.055; B.tube(bk, [[s * (x + 0.02), 1.62, 2.63], [s * (x - 0.02), 1.66, 2.615], [s * (x - 0.050), 1.95, 2.525], [s * (x - 0.02), 2.00, 2.505]], 0.014, 0.03, 9); }   // 乗り込む時の縦の握り
      mats(B, X, 0x1f2021, [[-0.45, 2.12, 0.50, 0.46], [0.50, 2.12, 0.60, 0.46]]);
      X.wheel = { R: 0.205, r: 0.0165, rim: 0x202224, rimK: 11, spokes: [[0, 0.070, 0.044], [180, 0.070, 0.044], [250, 0.036, 0.030], [290, 0.036, 0.030]], pw: 0.170, ph: 0.130, sw: 1 }; X.col = { key: 1 }; },
  };

  /* ---- タクシー（背の高いタクシー専用車の形）: 前は黒の仕事場、後ろは茶色の客室 ---- */
  TYPES.taxi = { floor: 0.31, H: [-0.36, 0.550, -0.15], eye: [-0.36, 1.275, -0.120], hub: [-0.36, 0.905, 0.420], R: 0.184, tilt: 26, R1: [0.36, 0.560, -1.185], tunnel: 0, rows: 2, grabs: [[1, -0.92], [-1, -0.92]], noCam: 0, beltZ: -0.06,
    pal: { pil: 0xb7ae9f, pilB: 0x33302d, head: 0xc9c0b1, grab: 0xd9a81e, doorUp: 0x1f2022, doorMid: 0x2a2b2d, doorMidK: 0, doorLo: 0x222325, side: 0x4a3a2e, carpet: 0x2a2826, arm: 0x26272a, back: { doorUp: 0x3f3027, doorMid: 0x6a4b36, doorMidK: 2, doorLo: 0x46362b } },
    build(B, X) { const up = K(0x1e1f21, 0), lo = K(0x27282b, 0), z0 = X.z0, by = X.beltY(z0 - 0.02) - 0.004, ye = K(0xe0b01c, 11), br = 0x6b4b35;
      strip(B, X, up, () => [[z0 - 0.01, by], [0.96, by + 0.012], [0.86, by + 0.016], [0.755, by + 0.012], [0.720, by - 0.004], [0.708, by - 0.022]], -0.9, 0.9, [0, 1, -0.3]);
      const lw = [[0.708, by - 0.022], [0.712, by - 0.080], [0.704, by - 0.110], [0.708, by - 0.170], [0.716, by - 0.26], [0.745, by - 0.36], [0.86, by - 0.48]], lwC = [[0.708, by - 0.022], [0.672, by - 0.050], [0.655, by - 0.110], [0.652, by - 0.200], [0.665, by - 0.30], [0.700, by - 0.37], [0.82, by - 0.48]]; strip(B, X, lo, mixP(lw, [[lwC, -0.145, 0.145, 0.02]]), -0.9, 0.9);
      hood(B, up, { x: -0.36, y: by - 0.012, z0: 0.92, z1: 0.652, w: 0.370, h: 0.060, p: 0.42, q: 0.5 }); meterBox(B, X, { x: -0.36, y: by - 0.077, z: 0.686, tilt: 15, w: 0.290, h: 0.108, kind: "taxi" });
      // 中央: 上から 吹き出し口、配車の画面、空調、変速
      for (const s of [-1, 1]) vent(B, panel(s * 0.070, by - 0.024, 0.690, 28), 0.110, 0.030, { fr: K(0x3a3c3f, 11) }); screenBox(B, X, { x: 0, y: by - 0.106, z: 0.650, tilt: 6, w: 0.200, h: 0.112, keys: 5 }); climate(B, panel(0.030, by - 0.214, 0.6475, 2), { kind: "auto", w: 0.180, h: 0.062 }); hazard(B, panel(-0.560, by - 0.050, 0.708, 6), 0.028);
      gate(B, panel(-0.100, by - 0.232, 0.648, 4), 0.046, 0.125); B.add(shifter("panel", {}), mtx(-0.106, by - 0.215, 0.648)); B.add(sub((s) => { s.box(DRK, 0.17, 0.055, 0.004, 0, 0, 0); s.rb(K(0x34363a, 11), 0.17, 0.010, 0.03, 0.003, 0, -0.030, 0.010); }), panel(0.030, by - 0.290, 0.662, -4));
      for (const s of [-1, 1]) vent(B, panel(s * 0.690, by - 0.055, 0.710, 4, -s * 6), 0.090, 0.058, { fr: K(0x3a3c3f, 11) }); glovebox(B, X, 0.42, by - 0.200, 0.709, 0.38, 0.15, 3); kneeR(B, X, -0.625, by - 0.135, 0.705, 4);
      // 料金の表示器（計器盤の上、真ん中より助手席寄り。後ろの席からも読める）
      { const M = panel(-0.075, by + 0.066, 0.775, 6, 0); B.add(sub((s) => { s.rb(K(0x17181a, 11), 0.196, 0.082, 0.052, 0.008, 0, 0, -0.027); s.rb(BLK, 0.184, 0.062, 0.006, 0.003, 0, 0.007, 0.000); for (let i = 0; i < 5; i++) s.rb(K([0x2f7d4a, 0xb8362c, 0xc9c9c4, 0xc9c9c4, 0x3a62a0][i], 11), 0.028, 0.0095, 0.006, 0.002, -0.066 + i * 0.033, -0.0325, 0.001); s.rb(K(0x1f2123, 11), 0.05, 0.030, 0.04, 0.006, 0, -0.052, -0.024); }), M); (X.live = X.live || []).push({ id: "fare", M: M.clone().multiply(mtx(0, 0.007, 0.0034)), w: 0.178, h: 0.056 }); }
      // 窓の外に向いた「空車」の表示器（中からは裏が見える）
      { const M = mtx(0.430, by + 0.075, 0.850, -0.10, 0, 0); B.add(sub((s) => { s.rb(K(0x16171a, 11), 0.250, 0.088, 0.030, 0.007, 0, 0, 0); s.rb(BLK, 0.232, 0.070, 0.004, 0.002, 0, 0, 0.0145); s.box(K(0x2a2c2f, 11), 0.05, 0.035, 0.03, 0, -0.055, 0); for (let i = 0; i < 5; i++) s.box(DRK, 0.16, 0.003, 0.001, 0, -0.024 + i * 0.012, -0.0155); }), M); (X.live).push({ id: "super", M: M.clone().multiply(mtx(0, 0, 0.0168)), w: 0.224, h: 0.063 }); }
      // 乗務員証（後ろの席に向けて、助手席の前）
      B.add(sub((s) => { s.rb(K(0x202225, 11), 0.150, 0.108, 0.010, 0.004, 0, 0, -0.006); s.card("@idcard", 0.138, 0.097, 0, 0, 0.0002); }), panel(0.640, by + 0.066, 0.800, 8, -10));
      // 無線の受話器とコード、支払いの端末、領収書の印字機
      B.add(sub((s) => { s.rb(K(0x1a1b1d, 11), 0.052, 0.075, 0.030, 0.010, 0, 0, 0.012); s.box(K(0x3c3f43, 10), 0.036, 0.030, 0.001, 0, 0.014, 0.0275); }), panel(-0.128, by - 0.110, 0.640, 6)); { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = i * 1.25; p.push([-0.128 + 0.05 * t + Math.cos(a) * 0.006, by - 0.150 - Math.sin(t * Math.PI) * 0.10, 0.625 + Math.sin(a) * 0.006 + 0.01 * t]); } B.tube(K(0x141516, 7), p, 0.0022, 0, 4); }
      const f = X.fl; B.rb(lo, 0.200, 0.230, 0.440, 0.020, 0, f + 0.115, 0.18); cup(B, 0.045, f + 0.231, 0.33, 0.035); cup(B, -0.045, f + 0.231, 0.33, 0.035); B.rb(K(0x17181a, 11), 0.150, 0.050, 0.110, 0.008, 0, f + 0.255, 0.215); B.box(K(0xf4f2ea, 11), 0.060, 0.001, 0.040, 0, f + 0.2835, 0.165);
      { const M = mtx(0.050, f + 0.330, 0.020, -0.85, 0, 0); B.add(sub((s) => { s.rb(K(0x1a1c1f, 11), 0.088, 0.170, 0.030, 0.008, 0, 0, 0); s.add(sub((q) => q.card("@pay", 0.074, 0.107, 0, 0.018, 0)), mtx(0, 0, -0.0158, 0, Math.PI, 0)); s.rb(K(0x2f3236, 11), 0.060, 0.030, 0.004, 0.002, 0, -0.058, -0.016); }), M); B.tube(K(0x2a2c2f, 11), [[0.05, f + 0.23, 0.03], [0.05, f + 0.30, 0.03]], 0.010, 0, 8); }
      // 前の席（布）。頭あてに白い布の覆い
      const c = { main: K(0x2f3134, 1), side: K(0x232427, 2), shell: K(0x2a2623, 0) }, st = { c, w: 0.500, bh: 0.610, len: 0.49, bol: 0.028, fl: f, rec: 18, taper: 0.80, ct: 0.14 }; seat(B, -0.36, 0.550, -0.15, Object.assign({ lever: -1, buckle: [0.265], pocket: 0 }, st)); seat(B, 0.36, 0.550, -0.15, Object.assign({}, st, { c: Object.assign({}, c, { main: K(0x2f3134, 2) }), buckle: [-0.265], pocket: 0 }));
      for (const s of [-1, 1]) { const HM = mtx(s * 0.36, 0.530, -0.272, -14.4 * D2R, 0, 0).multiply(mtx(0, 0.610 + 0.035 + 0.0825, 0.010, 0.06, 0, 0)); B.add(sub((q) => { pad(q, K(0xd4d2ca, 1), { w: 0.262, l: 0.172, t: 0.05, r: 0.036, nu: 4, nv: 3 }, mtx(0, 0.006, 0.047, Math.PI / 2)); pad(q, K(0xd4d2ca, 1), { w: 0.262, l: 0.172, t: 0.05, r: 0.042, nu: 4, nv: 3 }, mtx(0, 0.006, -0.052, -Math.PI / 2)); }), HM); }
      // 後ろの席: 茶色の合成皮革、3 人掛け
      const cr = { main: K(br, 2), side: K(0x5a3f2d, 2), shell: K(0x3a2d25, 0), head: K(br, 2) }; seat(B, 0, 0.560, -1.185, { c: cr, w: 1.340, len: 0.490, bh: 0.600, div: 3, heads: [-0.42, 0, 0.42], hh: 0.14, hUp: -0.02, fl: f, base: 0, rec: 22, taper: 0.95, ct: 0.13, buckle: [-0.12, 0.12, 0.18], pocket: 0 }); B.box(K(0x3a2d25, 0), 1.30, 0.17, 0.02, 0, f + 0.085, -0.860);
      for (const x of [-0.42, 0, 0.42]) B.add(sub((q) => { pad(q, K(0xd4d2ca, 1), { w: 0.262, l: 0.148, t: 0.03, r: 0.036, nu: 4, nv: 3 }, mtx(0, 0.006, 0.047, Math.PI / 2)); }), mtx(x, 0.540, -1.307, -17.6 * D2R, 0, 0).multiply(mtx(0, 0.600 + 0.035 + 0.07 - 0.02, 0.012, 0.06, 0, 0)));
      // 運転席の後ろの透明な仕切りの枠（板は別に描く）
      { const zq = -0.505, x0 = -0.655, x1 = -0.075, y0 = 0.94, y1 = X.roofY(zq) - 0.10, k = K(0x8d9296, 3); B.tube(k, [[x0, y0, zq], [x0 + 0.02, y1, zq - 0.03], [x1, y1, zq - 0.03], [x1, y0, zq], [x0, y0, zq]], 0.0065, 0.03, 8); for(const [x, z] of [[x0 + 0.05, zq - 0.03], [x1 - 0.04, zq - 0.03]]) B.tube(k, [[x, y1, z], [x, X.ceil(x, z) + 0.004, z]], 0.0065, 0, 8); for (const x of [-0.52, -0.20]) B.rb(K(0x2a2c2f, 11), 0.05, 0.075, 0.075, 0.010, x, y0 - 0.012, zq + 0.030); X.acryl = { p: [[x0, y0, zq], [x1, y0, zq], [x1, y1, zq - 0.03], [x0 + 0.02, y1, zq - 0.03]] }; B.add(sub((s) => s.card("@farelist", 0.200, 0.090, 0, 0, 0)), mtx(-0.36, 1.02, -0.514, 0, Math.PI, 0)); }
      // 助手席の背: 案内の画面とお知らせ、傘と荷物のかぎ
      { const bk = (u, along, off) => mtx(0.36, 0.550, -0.15).multiply(mtx(0, -0.020, -0.122, -14.4 * D2R)).multiply(mtx(u, along, -0.146 - (off || 0), 0, Math.PI, 0)); B.add(sub((s) => { s.rb(K(0x17181a, 11), 0.262, 0.172, 0.018, 0.007, 0, 0, 0.004); s.card("@tablet", 0.240, 0.150, 0, 0, 0.0135); s.rb(K(0x2a2c2f, 11), 0.08, 0.05, 0.03, 0.006, 0, 0, -0.01); }), bk(0, 0.475)); B.add(sub((s) => s.card("@notice", 0.190, 0.135, 0, 0, 0.002)), bk(0, 0.280)); B.add(sub((s) => { for (const x of [-0.17, 0.17]) { s.rb(K(0x2a2c2f, 11), 0.030, 0.040, 0.014, 0.005, x, 0, 0.006); s.tube(K(0x2a2c2f, 11), [[x, 0, 0.012], [x, -0.012, 0.034], [x, 0.006, 0.040]], 0.004, 0.008, 6, true); } }), bk(0, 0.375)); }
      // 黄色い握り: 前後のドアの間の柱、後ろの引き戸、運転席の背
      for (const s of [1, -1]) { pilGrip(B, X, s, ye, 0.10, 0.66, 0.0135); }
      B.tube(ye, [[0.23, 1.070, -0.440], [0.23, 1.115, -0.500], [0.49, 1.115, -0.500], [0.49, 1.070, -0.440]], 0.011, 0.03, 9);
      // 天井: 後ろへ風を送る送風機、後ろの室内灯
      { const z = -0.52, y = X.roofY(z); B.add(sub((q) => { q.rb(K(0xb9b0a1, 11), 0.52, 0.055, 0.21, 0.024, 0, 0, 0); q.rb(DRK, 0.42, 0.032, 0.006, 0.003, 0, -0.004, -0.104); for (let i = 0; i < 9; i++) q.box(K(0x6d6860, 11), 0.006, 0.030, 0.006, -0.18 + i * 0.045, -0.004, -0.106); q.box(K(0x86b7e8, 8), 0.012, 0.004, 0.001, 0.225, 0.006, -0.1055); }), mtx(0, y - 0.030, z)); }
      for (const s of [1, -1]) { doorTrim(B, X, s, 0.04, 0.88, { y: 0.810, main: s < 0, hk: K(0x3c3e41, 11) }); X.pal = Object.assign({}, X.pal, { arm: 0x6a4b36, armK: 2, doorLo: 0x46362b, pocket: 0x46362b }); doorTrim(B, X, s, -1.10, -0.10, { y: 0.810, hk: ye, arm: -0.12, spk: 0 }); X.pal = TYPES.taxi.pal; }
      B.add(sub((s) => s.card("@seat", 0.150, 0.056, 0, 0, 0)), mtx(X.sideAt(-0.30, 0.1)[0] - 0.030, 1.135, -0.36, 0.10, -Math.PI / 2, 0));   // 左の窓の下の「シートベルト」の札
      mats(B, X, 0x232425, [[-0.36, 0.44, 0.42, 0.48], [0.36, 0.44, 0.42, 0.48]]); B.rb(K(0x4a4643, 7), 1.18, 0.012, 0.60, 0.005, 0, f + 0.008, -0.66); for (let i = 0; i < 9; i++) B.box(K(0x3a3734, 7), 1.14, 0.003, 0.010, 0, f + 0.015, -0.42 - i * 0.06); for (const s of [1, -1]) B.box(ye, 0.028, 0.006, 0.78, s * (X.inX(-0.58, f) - 0.030), f + 0.018, -0.58);   // 乗り降りの縁の黄色い線
      X.wheel = { R: 0.184, r: 0.0160, rim: 0x1c1d1f, rimK: 11, spokes: [[-8, 0.056, 0.036], [188, 0.056, 0.036], [270, 0.052, 0.044]], sw: 1, pw: 0.150, ph: 0.120 }; X.col = { key: 1 }; },
  };
  /* ================= 組み立て: 頂点をまとめ、窓からの光を点ごとに計算する ================= */
  // 車体の窓の形（描く側の計算と同じ物）: 側面・前後の窓・屋根を平らな面とみなして、点 p から向き d へ進んだ時に窓から外へ出るか
  function envOf(X) { const { P, g } = X, zo = X.zo, w = (P.winPi || []).filter((q) => q.k === "glass").slice(0, 3).map((q) => { const p = q.pts; const lo = p.filter((v) => v[1] < 0.2).map((v) => v[0]), hi = p.filter((v) => v[1] > 0.8).map((v) => v[0]); return [Math.min(...lo) + zo, Math.min(...hi) + zo, Math.max(...lo) + zo, Math.max(...hi) + zo]; });
    while (w.length < 3) w.push([99, 99, 99, 99]); const zm = clamp(0, g.z1 + 0.2, g.z0 - 0.2), h = P.ghH(zm), top = h[P.nF - 1];
    const rz1 = X.T.noRear ? -99 : g.zr2 + zo;
    return { w, bx: h[0][0], by: h[0][1], tx: top[0], ty: top[1], ry: P.yR(clamp(0, g.zr2, g.zr1)), z0: g.z0 + zo, y0: P.yR(g.z0), zr1: g.zr1 + zo, z1: g.z1 + zo, y1: P.yR(g.z1), zr2: g.zr2 + zo, rear: X.T.noRear ? 0 : 1, bs: (X.beltY(X.z0 - 0.15) - X.beltY(X.z1 + 0.15)) / (X.z0 - X.z1 - 0.3) }; }
  function openTo(E, p, d) {
    let t = 1e9, k = 0; const tu = (E.bx - E.tx) / (E.ty - E.by), nx = d[0] > 0 ? 1 : -1, dn = nx * d[0] + tu * d[1]; if (dn > 1e-4) { const q = (E.bx + tu * E.by - (nx * p[0] + tu * p[1])) / dn; if (q < t) { t = q; k = 1; } }
    if (d[1] > 1e-4) { const q = (E.ry - p[1]) / d[1]; if (q < t) { t = q; k = 2; } }
    { const ny = E.z0 - E.zr1, nz = E.ry - E.y0, q0 = ny * d[1] + nz * d[2]; if (q0 > 1e-5) { const q = (ny * E.y0 + nz * E.z0 - ny * p[1] - nz * p[2]) / q0; if (q < t) { t = q; k = 3; } } }
    { const ny = E.zr2 - E.z1, nz = -(E.ry - E.y1), q0 = ny * d[1] + nz * d[2]; if (q0 > 1e-5) { const q = (ny * E.y1 + nz * E.z1 - ny * p[1] - nz * p[2]) / q0; if (q < t) { t = q; k = 4; } } }
    if (k === 0 || k === 2 || t < 0) return k === 0 ? 0 : t < 0 && k !== 2 ? 1 : 0; const y = p[1] + d[1] * t, z = p[2] + d[2] * t, x = p[0] + d[0] * t;
    if (k === 1) { const f = (y - E.by - E.bs * z) / (E.ty - E.by); if (f < 0.04 || f > 0.97) return 0; for (const w of E.w) if (z > lerp(w[0], w[1], f) && z < lerp(w[2], w[3], f)) return 1; return 0; }
    if (k === 3) return y > E.y0 + 0.015 && y < E.ry - 0.03 && Math.abs(x) < E.bx * 0.93 ? 1 : 0; return E.rear && y > E.y1 + 0.03 && y < E.ry - 0.03 && Math.abs(x) < E.bx * 0.80 ? 1 : 0;
  }
  const DIRS = (() => { const o = [], n = 44; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; o.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return o; })();
  function pack(parts, E, bakeFrom, vox) {      // parts: [[key, {P, N, U}]]
    let n = 0; for (const [, g] of parts) n += g.P.length / 3;
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), uv = new Uint16Array(n * 2), idx = new Uint32Array(n); let m = 0, q = 0, size = 1; while (size < n * 2) size *= 2; const H = new Int32Array(size).fill(-1);
    for (const [key, g] of parts) { const R = key[0] === "@" ? AT[key.slice(1)] : null, kind = R ? 12 : +key.split("/")[1], c = R ? 0xffffff : parseInt(key, 16), cr = c >> 16 & 255, cg = c >> 8 & 255, cb = c & 255;
      for (let i = 0; i < g.P.length / 3; i++) { const x = g.P[i * 3], y = g.P[i * 3 + 1], z = g.P[i * 3 + 2], a = Math.round(g.N[i * 3] * 127), b = Math.round(g.N[i * 3 + 1] * 127), d = Math.round(g.N[i * 3 + 2] * 127); let u = 0, v = 0; if (R) { u = Math.round((R[0] + 1 + g.U[i * 2] * (R[2] - 2)) / AW * 65535); v = Math.round((1 - (R[1] + 1 + (1 - g.U[i * 2 + 1]) * (R[3] - 2)) / AH) * 65535); }
        const qx = Math.round(x * 5000), qy = Math.round(y * 5000), qz = Math.round(z * 5000); let h = Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791) ^ Math.imul((a + 200) * 65536 + (b + 200) * 256 + d + 200, 2654435761) ^ Math.imul(c + kind * 77 + u * 3 + v, 40503); h ^= h >>> 13; let s = h & (size - 1), hit = -1;
        while (H[s] >= 0) { const e = H[s]; if (Math.abs(pos[e * 3] - x) < 1.2e-4 && Math.abs(pos[e * 3 + 1] - y) < 1.2e-4 && Math.abs(pos[e * 3 + 2] - z) < 1.2e-4 && nor[e * 4] === a && nor[e * 4 + 1] === b && nor[e * 4 + 2] === d && col[e * 4] === cr && col[e * 4 + 1] === cg && col[e * 4 + 2] === cb && col[e * 4 + 3] === kind && uv[e * 2] === u && uv[e * 2 + 1] === v) { hit = e; break; } s = (s + 1) & (size - 1); }
        if (hit < 0) { hit = m++; H[s] = hit; pos[hit * 3] = x; pos[hit * 3 + 1] = y; pos[hit * 3 + 2] = z; nor[hit * 4] = a; nor[hit * 4 + 1] = b; nor[hit * 4 + 2] = d; col[hit * 4] = cr; col[hit * 4 + 1] = cg; col[hit * 4 + 2] = cb; col[hit * 4 + 3] = kind; uv[hit * 2] = u; uv[hit * 2 + 1] = v; } idx[q++] = hit; } }
    const lit = bake(pos, nor, m, E, bakeFrom, vox || voxels(pos, idx, m));
    const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.BufferAttribute(pos.slice(0, m * 3), 3)); G.setAttribute("normal", new THREE.BufferAttribute(nor.slice(0, m * 4), 4, true)); G.setAttribute("aC", new THREE.BufferAttribute(col.slice(0, m * 4), 4)); G.setAttribute("aT", new THREE.BufferAttribute(uv.slice(0, m * 2), 2, true)); G.setAttribute("aL", new THREE.BufferAttribute(lit, 4, true));
    G.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); G.computeBoundingSphere(); return G;
  }
  // 4cm の升目に、形のある所の印を付ける
  const VS = 0.04;
  function voxels(pos, idx, m) { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < m * 3; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } a = a.map((v) => v - VS * 2); const d = b.map((v, k) => Math.ceil((v + VS * 2 - a[k]) / VS)), g = new Uint8Array(d[0] * d[1] * d[2]);
    const put = (x, y, z) => { g[Math.floor((x - a[0]) / VS) + d[0] * (Math.floor((y - a[1]) / VS) + d[1] * Math.floor((z - a[2]) / VS))] = 1; };
    for (let i = 0; i < idx.length; i += 3) { const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3, L = Math.max(Math.hypot(pos[A] - pos[B], pos[A + 1] - pos[B + 1], pos[A + 2] - pos[B + 2]), Math.hypot(pos[A] - pos[C], pos[A + 1] - pos[C + 1], pos[A + 2] - pos[C + 2]), Math.hypot(pos[C] - pos[B], pos[C + 1] - pos[B + 1], pos[C + 2] - pos[B + 2])), n = Math.max(1, Math.ceil(L / (VS * 0.7)));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const s = u / n, t = v / n, r = 1 - s - t; put(pos[A] * r + pos[B] * s + pos[C] * t, pos[A + 1] * r + pos[B + 1] * s + pos[C + 1] * t, pos[A + 2] * r + pos[B + 2] * s + pos[C + 2] * t); } }
    return { a, d, g }; }
  // 点ごとに 26 方向へ光をさかのぼり、窓の外の空・地面に届く割合と、車内の物に当たる割合を出す（同じあたり・同じ向きの点は使い回す）
  function bake(pos, nor, m, E, M, V) {
    const out = new Uint8Array(m * 4), keys = new Array(m), C = new Map(), { a, d, g } = V, p = [0, 0, 0], nn = [0, 0, 0];
    for (let i = 0; i < m; i++) { let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], nx = nor[i * 4] / 127, ny = nor[i * 4 + 1] / 127, nz = nor[i * 4 + 2] / 127; if (M) { const e = M.elements, X = x, Y = y, Z = z, A = nx, B = ny, D = nz; x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; nx = e[0] * A + e[4] * B + e[8] * D; ny = e[1] * A + e[5] * B + e[9] * D; nz = e[2] * A + e[6] * B + e[10] * D; }
      const key = ((Math.round(x / 0.035) + 100) * 8000000 + (Math.round(y / 0.035) + 10) * 40000 + (Math.round(z / 0.035) + 100) * 100) * 64 + (Math.round(nx * 1.5) + 2) * 25 + (Math.round(ny * 1.5) + 2) * 5 + Math.round(nz * 1.5) + 2; let r = C.get(key);
      if (!r) { let sk = 0, gr = 0, bo = 0, w = 0, op = 0; const ox = x + nx * VS * 1.3, oy = y + ny * VS * 1.3, oz = z + nz * VS * 1.3; p[0] = ox; p[1] = oy; p[2] = oz;
        for (const D of DIRS) { const c = D[0] * nx + D[1] * ny + D[2] * nz; if (c <= 0.05) continue; w += c; let s = VS * 0.6, hit = 0; const far = 2.6; for (; s < far; s += VS * (s < 0.4 ? 0.9 : 1.3)) { const ix = Math.floor((ox + D[0] * s - a[0]) / VS), iy = Math.floor((oy + D[1] * s - a[1]) / VS), iz = Math.floor((oz + D[2] * s - a[2]) / VS); if (ix < 0 || iy < 0 || iz < 0 || ix >= d[0] || iy >= d[1] || iz >= d[2]) break; if (g[ix + d[0] * (iy + d[1] * iz)]) { hit = 1; break; } }
          if (!hit && openTo(E, p, D)) { if (D[1] > -0.02) sk += c; else gr += c; } else bo += c * Math.min(1, 0.18 + s / 1.1); }
        w = w || 1; r = [sk / w, gr / w, bo / w]; C.set(key, r); } keys[i] = key; }
    // となりの升目とならして、まだらを消す
    const S = new Map(), st = [8000000 * 64, 40000 * 64, 100 * 64]; for (const [k, r] of C) { let w = 2, a0 = r[0] * 2, a1 = r[1] * 2, a2 = r[2] * 2; for (const s of st) for (const e of [-s, s]) { const q = C.get(k + e); if (q) { w++; a0 += q[0]; a1 += q[1]; a2 += q[2]; } } S.set(k, [Math.round(255 * Math.sqrt(a0 / w)), Math.round(255 * Math.sqrt(a1 / w)), Math.round(255 * a2 / w)]); }
    for (let i = 0; i < m; i++) { const r = S.get(keys[i]); out[i * 4] = r[0]; out[i * 4 + 1] = r[1]; out[i * 4 + 2] = r[2]; out[i * 4 + 3] = 255; }
    return out; }
  /* ================= 組み立て ================= */
  const AW = 1024, AH = 512, AT = { "lcd:ac": [0, 0, 256, 64], haz: [260, 0, 64, 56], prnd: [330, 0, 52, 260], shaken: [390, 0, 120, 120], tenken: [514, 0, 120, 120], radio: [640, 0, 336, 84], etc: [640, 90, 160, 40], idcard: [0, 70, 256, 180], notice: [390, 130, 240, 170], pay: [640, 136, 180, 260], tablet: [0, 256, 384, 240], fuel: [830, 90, 60, 60], tacho: [830, 156, 180, 50], clip: [830, 212, 180, 240], seat: [390, 306, 240, 90], farelist: [390, 400, 240, 108] };
  const DONE = {};
  const isType = (n) => !!TYPES[n];
  // 1 車種ぶんの形。1 回だけ作って使い回す
  function build(name, S, P) {
    if (DONE[name]) return DONE[name]; const T = Object.assign({ yaw: 0 }, TYPES[name]); const X = frame(S, P, T), B = Bld();
    shell(B, X); T.build(B, X); overhead(B, X); stickers(B, X); footrest(B, X); for (const s of [-1, 1]) belt(B, X, s, (T.beltZ === undefined ? (T.seams || S.gh.seams)[1] : T.beltZ) + X.zo - 0.02);
    const E = envOf(X), W = wheel(X.wheel), hubM = panel(T.hub[0], T.hub[1], T.hub[2], T.tilt), colB = Bld(); colB.add(column(X.col), hubM); B.add(colB);
    const mir = T.noMirror ? null : mirror(X), ped = pedals(X);
    return DONE[name] = { T, X, E, B, W, hubM, mir, ped, name };
  }
  /* ================= 絵 =================
     どれもここで描いた物。運賃の表は、遊びの中で実際に使う運賃（app が FARE に入れる）から書く */
  let FARE = { base: 700, baseM: 1100, step: 100, stepM: 250, night: 1.2 };
  const yen = (n) => Math.round(n).toLocaleString("ja-JP") + "円";
  function drawAtlas(g) {
    g.fillStyle = "#888"; g.fillRect(0, 0, AW, AH); const at = (k, f) => { const [x, y, w, h] = AT[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, bg = (w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
    at("lcd:ac", (w, h) => { bg(w, h, "#07090b"); txt(g, "24.0", 62, 34, 40, "#cfe6ef"); txt(g, "°C", 118, 26, 20, "#cfe6ef"); txt(g, "AUTO", 170, 18, 17, "#8fd0a0"); txt(g, "A/C", 172, 46, 17, "#e0b060"); g.fillStyle = "#9fc4d4"; for (let i = 0; i < 6; i++) g.fillRect(208 + i * 7, 48 - i * 5, 5, 6 + i * 5); });
    at("haz", (w, h) => { bg(w, h, "#1c1e20"); g.strokeStyle = "#d8402e"; g.lineJoin = "round"; for (const [s, l] of [[1, 5], [0.55, 4]]) { g.lineWidth = l; g.beginPath(); const c = h * 0.60; g.moveTo(w / 2, c - 24 * s); g.lineTo(w / 2 + 25 * s, c + 16 * s); g.lineTo(w / 2 - 25 * s, c + 16 * s); g.closePath(); g.stroke(); } });
    at("prnd", (w, h) => { bg(w, h, "#101214"); ["P", "R", "N", "D", "B"].forEach((t, i) => txt(g, t, w / 2, h * (i + 0.5) / 5 + 2, 36, i === 3 ? "#ffb35a" : "#e2e5e2")); });
    // 車検の印の裏（車内側）: 満了の年月。点検の丸い印
    at("shaken", (w, h) => { bg(w, h, "#e9eef0"); g.fillStyle = "#3f78b8"; g.fillRect(0, 0, w, 24); txt(g, "自動車検査証の", w / 2, 13, 13, "#fff"); txt(g, "有効期間の満了する日", w / 2, 37, 11, "#26323c"); txt(g, "令和 10 年", w / 2, 60, 19, "#1d2730"); txt(g, "6 月 14 日", w / 2, 88, 21, "#1d2730"); });
    at("tenken", (w, h) => { bg(w, h, "#dfe6ea"); g.fillStyle = "#e9edf0"; g.beginPath(); g.arc(w / 2, h / 2, 56, 0, 7); g.fill(); g.strokeStyle = "#5f7f98"; g.lineWidth = 4; g.stroke(); txt(g, "次の点検", w / 2, 40, 16, "#26323c"); txt(g, "10 年 6 月", w / 2, 66, 18, "#1d2730"); });
    at("radio", (w, h) => { bg(w, h, "#131517"); g.fillStyle = "#0a0b0c"; g.fillRect(52, 6, 150, 7); g.fillStyle = "#1d3a2a"; rrect(g, 52, 20, 150, 38, 4); g.fill(); txt(g, "FM  76.8", 127, 40, 25, "#9be8b0"); for (let i = 0; i < 6; i++) { g.fillStyle = "#33383c"; rrect(g, 50 + i * 26, 64, 23, 14, 3); g.fill(); txt(g, String(i + 1), 61 + i * 26, 72, 11, "#dfe3e0"); } for (let i = 0; i < 3; i++) { g.fillStyle = "#33383c"; rrect(g, 6, 10 + i * 24, 38, 19, 3); g.fill(); txt(g, ["電源", "選局", "CD"][i], 25, 20 + i * 24, 12, "#dfe3e0"); } g.fillStyle = "#2a2e31"; g.beginPath(); g.arc(300, h / 2, 30, 0, 7); g.fill(); g.fillStyle = "#33383c"; rrect(g, 212, 12, 46, 24, 3); g.fill(); rrect(g, 212, 46, 46, 24, 3); g.fill(); txt(g, "∧", 235, 25, 15, "#dfe3e0"); txt(g, "∨", 235, 59, 15, "#dfe3e0"); });
    at("etc", (w, h) => { bg(w, h, "#17191b"); txt(g, "ETC", 40, 21, 24, "#cfd4d6"); g.fillStyle = "#0c0d0e"; g.fillRect(76, 16, 76, 8); });
    // 乗務員証: 顔は輪郭だけの絵、名前は架空
    at("idcard", (w, h) => { bg(w, h, "#f3f1e8"); g.fillStyle = "#2e5a94"; g.fillRect(0, 0, w, 34); txt(g, "乗務員証", w / 2, 18, 22, "#fff"); g.fillStyle = "#c9d4dc"; g.fillRect(12, 46, 74, 92); g.fillStyle = "#3a3f45"; g.beginPath(); g.arc(49, 82, 19, 0, 7); g.fill(); g.beginPath(); g.ellipse(49, 140, 33, 30, 0, Math.PI, 0); g.fill(); g.fillStyle = "#e2c3a4"; g.beginPath(); g.arc(49, 87, 15, 0, 7); g.fill(); txt(g, "氏名", 100, 60, 14, "#5a636b", "left"); txt(g, "桃山 晴夫", 100, 84, 25, "#1c2329", "left"); txt(g, "登録 第 1207 号", 100, 116, 15, "#2a3238", "left"); txt(g, "安全運転でお送りします", w / 2, 160, 16, "#2e5a94"); });
    at("notice", (w, h) => { bg(w, h, "#fbfaf4"); g.fillStyle = "#1f7a5a"; g.fillRect(0, 0, w, 30); txt(g, "お客さまへ", w / 2, 16, 19, "#fff"); ["後ろの席もシートベルトを", "お締めください", "車内は禁煙です", "お忘れ物にご注意ください"].forEach((t, i) => { if (i !== 1) { g.fillStyle = "#1f7a5a"; g.beginPath(); g.arc(16, 50 + i * 24, 4, 0, 7); g.fill(); } txt(g, t, 28, 51 + i * 24, 15.5, "#23292e", "left", "bold", 200); }); g.strokeStyle = "#b8342a"; g.lineWidth = 5; g.beginPath(); g.arc(204, 146, 15, 0, 7); g.stroke(); g.fillStyle = "#444"; g.fillRect(192, 143, 22, 6); g.beginPath(); g.moveTo(194, 136); g.lineTo(214, 156); g.stroke(); });
    at("pay", (w, h) => { bg(w, h, "#101b2a"); g.fillStyle = "#1c6ea8"; g.fillRect(0, 0, w, 40); txt(g, "お支払い", w / 2, 21, 24, "#fff"); ["交通系 IC", "クレジットカード", "スマホ決済", "現金"].forEach((t, i) => { g.fillStyle = ["#2f8a55", "#3a5f9c", "#a8503a", "#6b6f73"][i]; rrect(g, 12, 54 + i * 42, w - 24, 34, 6); g.fill(); txt(g, t, w / 2, 72 + i * 42, 18, "#fff"); }); txt(g, "カードをかざしてください", w / 2, 238, 13.5, "#bcd2e4"); });
    at("tablet", (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#1c3b63"); q.addColorStop(1, "#0f2038"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = "#f0a53a"; g.beginPath(); g.arc(304, 74, 30, 0, 7); g.fill(); g.fillStyle = "#23405f"; for (const [x, y, ww, hh] of [[210, 120, 34, 74], [250, 96, 26, 98], [282, 130, 42, 64], [330, 110, 28, 84]]) g.fillRect(x, y, ww, hh); g.fillStyle = "#2c6a4c"; g.fillRect(0, 194, w, 46); txt(g, "ようこそ 岡山へ", 24, 46, 30, "#fff", "left"); txt(g, "シートベルトを", 24, 96, 21, "#ffd98a", "left"); txt(g, "お締めください", 24, 124, 21, "#ffd98a", "left"); txt(g, "運賃は前のメーターに出ます", 24, 218, 18, "#fff", "left"); });
    at("fuel", (w, h) => { bg(w, h, "#0b0c0d"); g.fillStyle = "#e6e8e4"; g.fillRect(16, 14, 20, 32); g.fillStyle = "#0b0c0d"; g.fillRect(20, 18, 12, 9); g.fillStyle = "#e6e8e4"; g.fillRect(12, 46, 28, 4); });
    at("tacho", (w, h) => { bg(w, h, "#15181a"); g.fillStyle = "#b9d6a8"; g.fillRect(10, 8, 96, 26); txt(g, "運行 記録中", 58, 22, 15, "#1c2a1a", "center", "bold", 90); for (let i = 0; i < 3; i++) { g.fillStyle = i === 2 ? "#c0392b" : "#50585c"; rrect(g, 114 + i * 21, 10, 17, 22, 3); g.fill(); } });
    at("clip", (w, h) => { bg(w, h, "#b9b7ae"); txt(g, "配送伝票", w / 2, 20, 21, "#20262b"); g.strokeStyle = "#4a5055"; g.lineWidth = 1.5; for (let i = 0; i < 8; i++) { g.strokeRect(10, 38 + i * 24, 26, 24); g.strokeRect(36, 38 + i * 24, 96, 24); g.strokeRect(132, 38 + i * 24, 38, 24); txt(g, String(i + 1), 23, 51 + i * 24, 13, "#20262b"); g.fillStyle = "#777b7d"; g.fillRect(42, 47 + i * 24, 40 + (i * 37) % 44, 5); if (i < 3) txt(g, "済", 151, 51 + i * 24, 15, "#b03a2e"); } });
    at("seat", (w, h) => { bg(w, h, "#f2c81a"); txt(g, "シートベルト着用", w / 2, 32, 26, "#1b1d20", "center", "bold", 220); txt(g, "ドアは運転手が開けます", w / 2, 66, 18, "#1b1d20", "center", "bold", 220); });
    at("farelist", (w, h) => { bg(w, h, "#fbfaf4"); g.fillStyle = "#8a2f2a"; g.fillRect(0, 0, w, 26); txt(g, "運賃のご案内", w / 2, 14, 17, "#fff"); const F = FARE; txt(g, "初乗り " + (F.baseM / 1000).toFixed(1) + "km まで", 12, 42, 14, "#23292e", "left"); txt(g, yen(F.base), w - 12, 42, 16, "#23292e", "right"); txt(g, "その後 " + F.stepM + "m ごと", 12, 64, 14, "#23292e", "left"); txt(g, yen(F.step), w - 12, 64, 16, "#23292e", "right"); txt(g, "深夜・早朝（22〜5時）" + Math.round((F.night - 1) * 10) + "割増", 12, 88, 13.5, "#8a2f2a", "left"); });
  }
  const cvs = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  let atlasT = null, grainT = null, atlasC = null;
  // 画面に出る明るさは「色 × 光」。暗い所がつぶれないよう、絵は描いた色のまま使う
  function atlas() { if (!atlasT) { atlasC = cvs(AW, AH); drawAtlas(atlasC.getContext("2d")); atlasT = new THREE.CanvasTexture(atlasC); atlasT.encoding = THREE.LinearEncoding; atlasT.anisotropy = 4; } return atlasT; }
  // 質感の絵: 赤 = 革・樹脂のしぼ、緑 = 織り目、青 = 起毛（カーペット・天井）
  function grain() { if (grainT) return grainT; const n = 256, c = cvs(n, n), g = c.getContext("2d"), im = g.createImageData ? g.createImageData(n, n) : null; if (!im) return grainT = new THREE.Texture(); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, m = 22, P = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) P.push([(i + 0.15 + rnd() * 0.7) / m, (j + 0.15 + rnd() * 0.7) / m]);
    const N = new Float32Array(n * n); for (let i = 0; i < n * n; i++) N[i] = rnd();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, ci = Math.floor(u * m), cj = Math.floor(v * m); let a = 9, b = 9; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = P[((cj + dj + m) % m) * m + (ci + di + m) % m]; let dx = Math.abs(q[0] - u), dy = Math.abs(q[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy) * m; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const e = ss(0.02, 0.34, b - a), wx = (x >> 2) + (y >> 2), th = 0.5 + 0.5 * Math.cos((x % 4 - 1.5) * 1.3) * ((wx & 1) ? 1 : 0.45), k = (y * n + x), av = (N[k] + N[(k + 1) % (n * n)] + N[(k + n) % (n * n)] + N[(k + n + 1) % (n * n)]) / 4; im.data[k * 4] = 255 * e; im.data[k * 4 + 1] = 255 * clamp(th * 0.75 + N[k] * 0.25, 0, 1); im.data[k * 4 + 2] = 255 * clamp(0.5 + (av - 0.5) * 2.4, 0, 1); im.data[k * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); grainT = new THREE.CanvasTexture(c); grainT.wrapS = grainT.wrapT = THREE.RepeatWrapping; grainT.encoding = THREE.LinearEncoding; grainT.anisotropy = 4; return grainT; }

  /* ================= 材質 =================
     1 台ぶんの全部の部品を 1 つの材質で描く。光は、窓から見える空と地面（点ごとに計算ずみ）、窓から差す日光（窓の形と建物の影）、夜の計器の明かり、室内灯 */
  const GL_OPEN = `
uniform vec4 uE0, uE1, uE2, uE3, uE4, uE5; uniform vec3 uEw;   // uE0: bx by tx ty / uE1: ry z0 y0 zr1 / uE2: z1 y1 zr2 rear / uE3..5: 横の窓
float cgOpen(vec3 p, vec3 d, float s){
  float t = 1e9; int k = 0; float tu = (uE0.x - uE0.z) / (uE0.w - uE0.y), nx = d.x > 0.0 ? 1.0 : -1.0, q, q0;
  q0 = nx * d.x + tu * d.y; if(q0 > 1e-4){ q = (uE0.x + tu * uE0.y - (nx * p.x + tu * p.y)) / q0; if(q < t){ t = q; k = 1; } }
  if(d.y > 1e-4){ q = (uE1.x - p.y) / d.y; if(q < t){ t = q; k = 2; } }
  vec2 n = vec2(uE1.y - uE1.w, uE1.x - uE1.z); q0 = dot(n, d.yz); if(q0 > 1e-5){ q = dot(n, vec2(uE1.z, uE1.y) - p.yz) / q0; if(q < t){ t = q; k = 3; } }
  n = vec2(uE2.z - uE2.x, uE2.y - uE1.x); q0 = dot(n, d.yz); if(q0 > 1e-5){ q = dot(n, vec2(uE2.y, uE2.x) - p.yz) / q0; if(q < t){ t = q; k = 4; } }
  if(k == 0 || k == 2) return 0.0;
  vec3 h = p + d * t; float e = 0.02 + s * 0.12;
  if(k == 1){ float f = (h.y - uE0.y - uEw.x * h.z) / (uE0.w - uE0.y), r = 0.0; float a = smoothstep(0.05 - e, 0.05 + e, f) * (1.0 - smoothstep(0.96 - e, 0.96 + e, f));
    for(int i = 0; i < 3; i++){ vec4 w = i == 0 ? uE3 : i == 1 ? uE4 : uE5; r = max(r, smoothstep(-e, e, h.z - mix(w.x, w.y, f)) * smoothstep(-e, e, mix(w.z, w.w, f) - h.z)); } return a * r; }
  if(k == 3) return smoothstep(-e, e, h.y - uE1.z - 0.02) * smoothstep(-e, e, uE1.x - 0.035 - h.y) * smoothstep(-e, e, uE0.x * 0.93 - abs(h.x));
  return uE2.w * smoothstep(-e, e, h.y - uE2.y - 0.03) * smoothstep(-e, e, uE1.x - 0.035 - h.y) * smoothstep(-e, e, uE0.x * 0.80 - abs(h.x)); }`;
  function material(E, shared) {
    const m = new THREE.MeshPhongMaterial({ color: 0xffffff }), U = { uToCar: { value: new THREE.Matrix4() } }; for (const k in shared) U[k] = shared[k]; m.userData.U = U; m.userData.noPBR = true; m.name = "carInterior"; m.defines = { NO_SNOW: "" }; if (m.extensions) m.extensions.derivatives = true;
    m.onBeforeCompile = (sh) => { for (const k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aC; attribute vec2 aT; attribute vec4 aL; varying vec4 cC; varying vec2 cT; varying vec3 cL; varying vec3 cP; varying vec3 cN; uniform mat4 uToCar;").replace("#include <begin_vertex>", "#include <begin_vertex>\n cC = vec4(aC.rgb / 255.0, aC.a); cT = aT; cL = aL.xyz; cP = (uToCar * vec4(position, 1.0)).xyz; cN = mat3(uToCar) * normal;");
      let f = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec4 cC; varying vec2 cT; varying vec3 cL; varying vec3 cP; varying vec3 cN;
uniform sampler2D uGr; uniform sampler2D uAt; uniform vec3 uEye; uniform vec3 uSun; uniform vec4 uNt; uniform vec4 uDome; uniform float uShBias; uniform float uAge; uniform float uGain;
${GL_OPEN}`);
      for (const k of ["lights_phong_fragment", "lights_fragment_begin", "lights_fragment_maps", "lights_fragment_end", "aomap_fragment", "envmap_fragment", "specularmap_fragment", "normal_fragment_maps", "emissivemap_fragment"]) f = f.replace("#include <" + k + ">", "");
      f = f.replace("vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;", "vec3 outgoingLight = vec3(0.0);")
        .replace("gl_FragColor = vec4( outgoingLight, diffuseColor.a );", `{
  float k = floor(cC.a + 0.5); vec3 N = normalize(cN), N0 = N, V = uEye - cP; float dist = length(V); V /= max(dist, 1e-4); vec3 c = cC.rgb; float emi = 0.0;
  vec3 A = abs(N); vec2 uv = A.y > A.x && A.y > A.z ? cP.xz : A.x > A.z ? cP.zy : cP.xy; float near = 1.0 - smoothstep(0.9, 2.4, dist);
  // 質感ごとの細かい模様・つや（gl: 正面からの映り込み、ro: ぼけ）
  float gl = 0.045, ro = 0.75, sf = 0.8;
  if(k < 0.5){ vec2 q = uv * 13.0; float h = texture2D(uGr, q).r; c *= mix(1.0, 0.86 + 0.20 * h, near); if(near > 0.01){ vec2 dh = vec2(texture2D(uGr, q + vec2(0.006, 0.0)).r - h, texture2D(uGr, q + vec2(0.0, 0.006)).r - h) * near * 0.35; N = normalize(N + (A.y > A.x && A.y > A.z ? vec3(-dh.x, 0.0, -dh.y) : A.x > A.z ? vec3(0.0, -dh.y, -dh.x) : vec3(-dh.x, -dh.y, 0.0))); } }
  else if(k < 1.5){ float w = texture2D(uGr, uv * 7.0).g, b = texture2D(uGr, uv * 1.7).b; float lt = 1.0 - 0.8 * smoothstep(0.35, 0.62, dot(c, vec3(0.3333))); c *= mix(1.0, 0.62 + 0.62 * w, max(near, 0.35) * lt) * (1.0 + (0.10 * b - 0.05) * lt); gl = 0.0; float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0); c *= 1.0 + 0.5 * rim; }
  else if(k < 2.5){ vec2 q = uv * 14.0; float h = texture2D(uGr, q).r; c *= mix(1.0, 0.92 + 0.10 * h, near); if(near > 0.01){ vec2 dh = vec2(texture2D(uGr, q + vec2(0.006, 0.0)).r - h, texture2D(uGr, q + vec2(0.0, 0.006)).r - h) * near * 0.22; N = normalize(N + (A.y > A.x && A.y > A.z ? vec3(-dh.x, 0.0, -dh.y) : A.x > A.z ? vec3(0.0, -dh.y, -dh.x) : vec3(-dh.x, -dh.y, 0.0))); } gl = 0.055; ro = 0.45; sf = 1.0; }
  else if(k < 3.5){ gl = 0.72; ro = 0.10; sf = 0.35; }
  else if(k < 4.5){ gl = 0.07; ro = 0.0; sf = 0.05; }
  else if(k < 5.5){ float b = texture2D(uGr, uv * 5.0).b, b2 = texture2D(uGr, uv * 0.9).b; c *= (0.55 + 0.9 * b) * (0.85 + 0.3 * b2); gl = 0.0; }
  else if(k < 6.5){ float b = texture2D(uGr, uv * 9.0).b; c *= mix(1.0, 0.90 + 0.20 * b, near); gl = 0.0; }
  else if(k < 7.5){ gl = 0.035; ro = 0.7; }
  else if(k < 8.5){ emi = uNt.x; gl = 0.02; }
  else if(k < 9.5){ float b = texture2D(uGr, vec2(cP.x * 0.35 + cP.z * 0.30, (cP.y + cP.z * 0.7) * 5.0)).b, b2 = texture2D(uGr, vec2(cP.x * 0.12 + cP.z * 0.11, (cP.y + cP.z * 0.7) * 1.6)).b; c *= 0.35 + 0.75 * b + 0.55 * b2; gl = 0.06; ro = 0.05; sf = 0.15; }
  else if(k < 10.5){ vec2 q = fract(uv * 170.0) - 0.5; c *= mix(1.0, dot(q, q) < 0.09 ? 0.35 : 1.35, near); }
  else if(k < 11.5){ gl = 0.05; ro = 0.35; sf = 0.5; }
  else { c = texture2D(uAt, cT).rgb * 0.62; gl = 0.03; ro = 0.3; emi = uNt.y * 0.35; }
  if(uAge > 0.0 && k != 4.0){ float d = texture2D(uGr, uv * 0.55 + 0.3).b, e = texture2D(uGr, uv * 2.1).b; float st = smoothstep(0.42, 0.85, d * 0.45 + e * 0.25 + 0.15 * texture2D(uGr, uv * 0.13).b + 0.10); c = mix(c, c * vec3(0.84, 0.81, 0.74), st * uAge * (k == 1.0 || k == 5.0 || k == 6.0 ? 0.36 : 0.25)); if(k < 0.5) c = mix(c, vec3(dot(c, vec3(0.333))) * 1.10 + 0.015, 0.35 * uAge * smoothstep(0.3, 1.0, N0.y)); }
  vec3 sky = vec3(0.6), grd = vec3(0.25), sun = vec3(0.0);
  #if NUM_HEMI_LIGHTS > 0
    sky = hemisphereLights[0].skyColor; grd = hemisphereLights[0].groundColor;
  #endif
  float o1 = cL.x * cL.x, o2 = cL.y * cL.y; vec3 mid = 0.5 * (sky + grd);
  vec3 amb = sky * o1 * 2.8 + grd * o2 * 2.7 + mid * (cL.z * 0.80 + 0.03);
  #if NUM_DIR_LIGHTS > 0
    sun = directionalLights[0].color; float sh = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      if(receiveShadow) sh = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, uShBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);   // 自分の車体の屋根は影に数えない（uShBias: 4.5m ぶん太陽の側へ）
    #endif
    float sg = cgOpen(cP, uSun, 0.0) * smoothstep(0.004, 0.035, o1 + o2) * sh; amb += sun * sh * (0.05 + 0.10 * cL.z) * max(uSun.y, 0.0);   // 差し込んだ日光の照り返し
    amb += sun * (max(dot(N, uSun), 0.0) * sg * 0.92);
  #endif
  amb = amb * uGain + mid * (uGain - 1.0) * 0.22;   // ゲームの画面の仕上げは暗い所が沈むので、そのぶん持ち上げる
  // 夜: 計器と画面の明かり、室内灯
  { vec3 d = uDome.xyz - cP; float l = length(d); amb += vec3(1.0, 0.93, 0.78) * uDome.w * (0.35 + 0.65 * max(dot(N, d / l), 0.0)) / (0.55 + l * l) * (0.25 + 0.75 * cL.z + o1); }
  { vec3 d = vec3(uNt.zw, 0.0) ; vec3 q = vec3(d.x, d.y, uEw.y) - cP; float l = length(q); amb += vec3(0.55, 0.72, 1.0) * uNt.x * 0.045 * max(dot(N, q / l), 0.0) / (0.10 + l * l); }
  vec3 o = c * amb + c * emi;
  if(gl > 0.0){ vec3 r = reflect(-V, N), r0 = reflect(-V, N0); float ndv = clamp(dot(N, V), 0.0, 1.0), fr = gl + (1.0 - gl) * pow(1.0 - ndv, 5.0) * (k == 4.0 || k == 3.0 || k == 9.0 ? 1.0 : 0.40); float op = cgOpen(cP + N0 * 0.01, normalize(mix(r, r0, 0.6)), sf);
    vec3 en = mix(mid * 0.16, mix(grd * 0.9, sky * 1.15, smoothstep(-0.08, 0.10, r.y)), op * (0.35 + 0.65 * smoothstep(0.0, 0.05, o1 + o2)));
    #if NUM_DIR_LIGHTS > 0
      en += sun * sg * pow(max(dot(r, uSun), 0.0), mix(180.0, 14.0, clamp(ro + 0.05, 0.0, 1.0))) * mix(6.0, 0.7, ro);
    #endif
    if(k == 3.0) o = (en + mid * 0.10) * c * 0.95 + c * amb * 0.18; else o += en * fr * (1.0 - ro * 0.7); }
  outgoingLight = o; }
  gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
      sh.fragmentShader = f; };
    m.customProgramCacheKey = () => "carInterior"; return m;
  }
  /* ================= 動く表示 =================
     live: app が入れる今の値。clock 時刻の文字、night 夜の度合い、fuel 燃料（0〜1）、navi(g, w, h) 案内の地図を描く関数、taxi { state, fare, night } */
  const live = { clock: () => "", night: () => 0, fuel: () => null, navi: null, taxi: () => null, sun: null, rain: () => 0, light: () => 0, dome: () => 0, gain: 1, temp: null };
  const FONT = "'Hiragino Sans','Noto Sans JP',sans-serif";
  const T_ = (g, t, x, y, px, c, al, w) => { g.font = (w || "bold") + " " + px + "px " + FONT; g.fillStyle = c; g.textAlign = al || "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
  function dialBg(g, cx, cy, r, o) { const a0 = o.a0 === undefined ? 135 : o.a0, sw = o.sw || 270; const q = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r); q.addColorStop(0, o.in || "#1c2025"); q.addColorStop(1, o.out || "#090a0c"); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = o.ring || "#8a9095"; g.lineWidth = r * 0.03; g.stroke();
    const n = Math.round(o.max / o.minor); for (let i = 0; i <= n; i++) { const v = i * o.minor, big = Math.abs(v / o.major - Math.round(v / o.major)) < 1e-6, a = (-a0 + sw * v / o.max) * D2R, s = Math.sin(a), c = -Math.cos(a), r1 = r * 0.93, r0 = r * (big ? 0.80 : 0.87); g.strokeStyle = o.red && v >= o.red ? "#e0402f" : "#eef0ea"; g.lineWidth = r * (big ? 0.030 : 0.014); g.beginPath(); g.moveTo(cx + s * r0, cy + c * r0); g.lineTo(cx + s * r1, cy + c * r1); g.stroke(); if (big) T_(g, String(o.lab ? o.lab(v) : v), cx + s * r * 0.64, cy + c * r * 0.64, r * (o.fs || 0.19), "#f1f2ec"); }
    if (o.unit) T_(g, o.unit, cx, cy + r * (o.uy || 0.42), r * 0.12, "#a9afb2"); }
  function needle(g, cx, cy, r, v, o, col) { const a = (-(o.a0 === undefined ? 135 : o.a0) + (o.sw || 270) * clamp(v / o.max, 0, 1.03)) * D2R, s = Math.sin(a), c = -Math.cos(a); g.strokeStyle = col || "#ff6a2b"; g.lineCap = "round"; g.lineWidth = r * 0.045; g.beginPath(); g.moveTo(cx - s * r * 0.12, cy - c * r * 0.12); g.lineTo(cx + s * r * 0.84, cy + c * r * 0.84); g.stroke(); g.fillStyle = "#1a1c1f"; g.beginPath(); g.arc(cx, cy, r * 0.13, 0, 7); g.fill(); g.strokeStyle = "#3a3e42"; g.lineWidth = r * 0.02; g.stroke(); }
  const fuelBar = (g, x, y, w, h, f, c) => { if (f === null) return; T_(g, "E", x - h * 0.7, y + h / 2, h * 1.1, "#cfd4d2"); T_(g, "F", x + w + h * 0.7, y + h / 2, h * 1.1, "#cfd4d2"); for (let i = 0; i < 8; i++) { g.fillStyle = i < Math.round(f * 8) ? (f < 0.15 ? "#ffb02e" : c || "#dfe6e4") : "#2a2f33"; g.fillRect(x + i * w / 8 + 1, y, w / 8 - 2, h); } };
  // s: { kmh, rpm(0〜1 の度合いでなく回転数), gear, odo(m), fuel, clock, night, brk, thr, light, rain }
  const lampRow = (g, x, y, s, px) => { let i = 0; const L = (t, on, c) => { if (on) { T_(g, t, x + i * px * 1.9, y, px, c); i++; } }; L("灯", s.light > 0.5, "#58d27a"); L("燃料", s.fuel !== null && s.fuel < 0.15, "#ffb02e"); return i; };
  const METER = {
    twin: { w: 720, h: 260, bg(g, w, h) { g.fillStyle = "#08090a"; g.fillRect(0, 0, w, h); dialBg(g, 150, 130, 118, { max: 8, major: 1, minor: 0.5, red: 6.5, unit: "×1000r/min", ring: "#a8adb1", fs: 0.17 }); dialBg(g, w - 150, 130, 118, { max: 180, major: 20, minor: 10, unit: "km/h", ring: "#a8adb1", fs: 0.155 }); },
      draw(g, w, h, s) { needle(g, 150, 130, 118, s.rpm / 1000, { max: 8 }); needle(g, w - 150, 130, 118, s.kmh, { max: 180 }); T_(g, s.gear, w / 2, 62, 46, s.gear === "R" ? "#ff8a4a" : "#f3f5f0"); T_(g, String(Math.round(s.kmh)), w / 2, 118, 46, "#f3f5f0"); T_(g, "km/h", w / 2, 152, 16, "#9aa1a5"); T_(g, (s.odo / 1000).toFixed(1) + " km", w / 2, 186, 19, "#c9cfd1"); fuelBar(g, w / 2 - 46, 216, 92, 12, s.fuel); lampRow(g, w / 2 - 20, 22, s, 18); } },
    digital: { w: 720, h: 182, bg(g, w, h) { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, "#07131e"); q.addColorStop(0.5, "#0a0e13"); q.addColorStop(1, "#07131e"); g.fillStyle = q; g.fillRect(0, 0, w, h); },
      draw(g, w, h, s) { T_(g, String(Math.round(s.kmh)), w / 2 + 40, 84, 118, "#eaf6fb", "right"); T_(g, "km/h", w / 2 + 58, 118, 26, "#9fc4d4", "left"); T_(g, s.gear, 60, 60, 54, s.gear === "R" ? "#ff8a4a" : "#7fd0ff"); const e = clamp(s.thr > 0.02 ? 0.12 + s.thr * 0.88 : -s.brk - (s.kmh > 8 && s.thr < 0.02 ? 0.25 : 0), -1, 1), x = 470, ww = 210; T_(g, "充電", x + 20, 34, 18, "#7fd6a0"); T_(g, "エコ", x + 95, 34, 18, "#9fe08a"); T_(g, "力強く", x + 180, 34, 18, "#cfe3ee"); g.fillStyle = "#1b2a36"; g.fillRect(x, 50, ww, 20); g.fillStyle = e < 0 ? "#3fbf7a" : e < 0.45 ? "#8fdc6a" : "#e8f3f8"; const z = x + ww * 0.24; if (e < 0) g.fillRect(z + e * ww * 0.24, 50, -e * ww * 0.24, 20); else g.fillRect(z, 50, e * ww * 0.76, 20); g.fillStyle = "#cfe3ee"; g.fillRect(z - 1, 46, 2, 28); T_(g, s.kmh < 28 && s.thr < 0.35 ? "電気で走行" : "エンジンと電気", x + ww / 2, 100, 20, "#a9c9d8"); T_(g, "走行 " + (s.odo / 1000).toFixed(1) + " km", x + ww / 2, 146, 22, "#d6e4ea"); fuelBar(g, 40, 128, 140, 14, s.fuel, "#7fd0ff"); T_(g, s.clock, 130, 60, 30, "#cfe3ee"); lampRow(g, 214, 146, s, 18); } },
    keiD: { w: 720, h: 156, bg(g, w, h) { g.fillStyle = "#0b0a0a"; g.fillRect(0, 0, w, h); },
      draw(g, w, h, s) { const x0 = 40, n = 28; for (let i = 0; i < n; i++) { const v = (i + 1) / n * 7000, on = s.rpm >= v - 125; g.fillStyle = on ? (v > 6400 ? "#ff5a3a" : "#ffc27a") : "#2b2623"; const hh = 14 + i * 1.5; g.fillRect(x0 + i * 9.5, 66 - hh, 7, hh); } T_(g, "回転", x0 + 20, 88, 18, "#a39a90"); T_(g, String(Math.round(s.kmh)), w / 2 + 58, 72, 112, "#fff4e4", "right"); T_(g, "km/h", w / 2 + 72, 104, 24, "#c9b9a4", "left"); T_(g, s.gear, 560, 56, 60, s.gear === "R" ? "#ff8a4a" : "#ffd9a6"); T_(g, s.clock, 652, 34, 26, "#e9dccb"); fuelBar(g, 610, 62, 84, 14, s.fuel, "#ffd9a6"); T_(g, (s.odo / 1000).toFixed(1) + " km", 640, 122, 22, "#d8cbb9"); lampRow(g, x0 + 90, 122, s, 20); } },
    single: { w: 512, h: 263, bg(g, w, h) { g.fillStyle = "#101110"; g.fillRect(0, 0, w, h); dialBg(g, w / 2, 140, 122, { max: 140, major: 20, minor: 10, unit: "km/h", in: "#23241f", out: "#141512", ring: "#6d6f6a", fs: 0.165 }); g.fillStyle = "#8f9a84"; g.fillRect(w / 2 - 52, 206, 104, 30); g.fillStyle = "#1c1d1b"; for (const x of [62, w - 62]) { g.beginPath(); g.arc(x, 170, 44, 0, 7); g.fill(); g.strokeStyle = "#55574f"; g.lineWidth = 3; g.stroke(); } T_(g, "E", 34, 194, 17, "#e8e8df"); T_(g, "F", 90, 194, 17, "#e8e8df"); T_(g, "C", w - 90, 194, 17, "#e8e8df"); T_(g, "H", w - 34, 194, 17, "#d0533f"); T_(g, "燃料", 62, 204, 11, "#b9bab0"); T_(g, "水温", w - 62, 204, 11, "#b9bab0"); },
      draw(g, w, h, s) { needle(g, w / 2, 140, 122, s.kmh, { max: 140 }, "#e8562a"); needle(g, 62, 170, 44, s.fuel === null ? 0.5 : s.fuel, { max: 1, a0: 55, sw: 110 }, "#e8562a"); needle(g, w - 62, 170, 44, 0.45, { max: 1, a0: 55, sw: 110 }, "#e8562a"); T_(g, String(Math.floor(118240 + s.odo / 1000)).padStart(6, "0"), w / 2, 222, 24, "#20241d"); T_(g, s.gear, w - 62, 60, 30, s.gear === "R" ? "#ff8a4a" : "#dfe0d6"); lampRow(g, 40, 60, s, 18); } },
    tft: { w: 720, h: 214, bg(g, w, h) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#101418"); q.addColorStop(1, "#05070a"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = "#2c4b66"; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16); dialBg(g, 122, 107, 90, { max: 8, major: 2, minor: 1, red: 6.5, ring: "#3f86b8", out: "#0a1016", fs: 0.2 }); },
      draw(g, w, h, s) { needle(g, 122, 107, 90, s.rpm / 1000, { max: 8 }, "#7fc8f0"); T_(g, String(Math.round(s.kmh)), w / 2 + 34, 98, 110, "#f4f8fa", "right"); T_(g, "km/h", w / 2 + 48, 132, 24, "#9fb5c2", "left"); T_(g, s.gear, 560, 62, 58, s.gear === "R" ? "#ff8a4a" : "#cfe8f6"); T_(g, s.clock, 590, 194, 22, "#cfd9df"); T_(g, "走行 " + (s.odo / 1000).toFixed(1) + " km", 590, 122, 22, "#d6e0e5"); fuelBar(g, 530, 158, 130, 14, s.fuel, "#7fc8f0"); lampRow(g, w / 2 - 40, 178, s, 20); } },
    suv: { w: 720, h: 269, bg(g, w, h) { g.fillStyle = "#07080a"; g.fillRect(0, 0, w, h); dialBg(g, w / 2, 134, 122, { max: 200, major: 20, minor: 10, unit: "", ring: "#b7bbbe", out: "#0b0d10", fs: 0.135 }); g.fillStyle = "#07080a"; g.beginPath(); g.arc(w / 2, 134, 60, 0, 7); g.fill(); },
      draw(g, w, h, s) { needle(g, w / 2, 134, 122, s.kmh, { max: 200 }, "#ff8a3a"); g.fillStyle = "#07080a"; g.beginPath(); g.arc(w / 2, 134, 58, 0, 7); g.fill(); T_(g, s.gear, w / 2, 94, 32, s.gear === "R" ? "#ff8a4a" : "#9fd8b4"); T_(g, String(Math.round(s.kmh)), w / 2, 136, 56, "#fff"); T_(g, "km/h", w / 2, 170, 15, "#a9afb2"); const arc = (cx, f, c, l, t) => { g.lineWidth = 13; g.strokeStyle = "#23272b"; g.beginPath(); g.arc(cx, 150, 56, Math.PI * 0.75, Math.PI * 1.75); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(cx, 150, 56, Math.PI * 0.75, Math.PI * (0.75 + clamp(f, 0.001, 1))); g.stroke(); T_(g, l, cx, 144, 30, "#eef0ec"); T_(g, t, cx, 172, 13, "#a9afb2"); }; arc(182, s.rpm / 7000, "#e8a05a", (s.rpm / 1000).toFixed(1), "×1000r/min"); if (s.fuel !== null) arc(w - 182, s.fuel, s.fuel < 0.15 ? "#ffb02e" : "#9fc9b0", Math.round(s.fuel * 100) + "%", "燃料"); T_(g, (s.odo / 1000).toFixed(1) + " km", w / 2, 248, 20, "#cfd3d4"); T_(g, s.clock, w - 182, 236, 22, "#cfd3d4"); lampRow(g, 164, 236, s, 20); } },
    truck: { w: 720, h: 244, bg(g, w, h) { g.fillStyle = "#0c0d0e"; g.fillRect(0, 0, w, h); dialBg(g, 178, 122, 112, { max: 6, major: 1, minor: 0.5, red: 5, unit: "×1000r/min", ring: "#8d9294" }); g.strokeStyle = "#3f9a5a"; g.lineWidth = 7; g.beginPath(); g.arc(178, 122, 98, (-135 + 270 * 1.1 / 6 - 90) * D2R, (-135 + 270 * 2.4 / 6 - 90) * D2R); g.stroke(); dialBg(g, w - 178, 122, 112, { max: 120, major: 20, minor: 5, unit: "km/h", ring: "#8d9294" }); for (const [x, a, b, t] of [[36, "E", "F", "燃料"], [w - 36, "C", "H", "水温"]]) { g.fillStyle = "#16181a"; g.beginPath(); g.arc(x, 122, 32, 0, 7); g.fill(); T_(g, a, x - 17, 142, 13, "#e6e8e2"); T_(g, b, x + 17, 142, 13, "#e6e8e2"); T_(g, t, x, 166, 12, "#a9afad"); } g.fillStyle = "#14181b"; g.fillRect(w / 2 - 58, 30, 116, 184); },
      draw(g, w, h, s) { needle(g, 178, 122, 112, s.rpm / 1000 * 0.62, { max: 6 }); needle(g, w - 178, 122, 112, s.kmh, { max: 120 }); needle(g, 36, 122, 32, s.fuel === null ? 0.7 : s.fuel, { max: 1, a0: 55, sw: 110 }); needle(g, w - 36, 122, 32, 0.42, { max: 1, a0: 55, sw: 110 }); T_(g, s.gear, w / 2, 62, 48, s.gear === "R" ? "#ff8a4a" : "#bfe6a8"); T_(g, String(Math.round(s.kmh)) + " km/h", w / 2, 108, 22, "#dfe6df"); T_(g, (s.odo / 1000).toFixed(1) + " km", w / 2, 144, 19, "#dfe6df"); T_(g, s.clock, w / 2, 178, 22, "#dfe6df"); T_(g, s.kmh > 82 ? "速度注意" : "", w / 2, 203, 17, "#ffb02e"); lampRow(g, w / 2 - 14, 228, s, 16); } },
    taxi: { w: 720, h: 268, bg(g, w, h) { g.fillStyle = "#08090b"; g.fillRect(0, 0, w, h); dialBg(g, 250, 134, 122, { max: 180, major: 20, minor: 10, unit: "km/h", ring: "#7c8286", fs: 0.15 }); g.fillStyle = "#0d141a"; g.fillRect(400, 26, 296, 216); },
      draw(g, w, h, s) { needle(g, 250, 134, 122, s.kmh, { max: 180 }); T_(g, String(Math.round(s.kmh)), 590, 76, 64, "#eef3f4", "right"); T_(g, "km/h", 562, 116, 18, "#9fb0b8"); T_(g, s.gear, 440, 78, 56, s.gear === "R" ? "#ff8a4a" : "#8fe0a8"); T_(g, "走行 " + (s.odo / 1000).toFixed(1) + " km", 500, 150, 21, "#cfd8dc"); T_(g, s.clock, 500, s.fuel === null ? 194 : 216, 24, "#cfd8dc"); fuelBar(g, 440, 178, 120, 13, s.fuel, "#8fe0a8"); lampRow(g, 60, 40, s, 20); const q = s.taxi; if (q && q.state) { g.fillStyle = STATE[q.state] || "#555"; rrect(g, 10, 196, 92, 40, 6); g.fill(); T_(g, q.state, 56, 217, 25, "#fff"); } } },
  };
  const STATE = { "空車": "#c0392b", "迎車": "#c77a12", "賃走": "#2f8a55", "支払": "#3a62a0", "割増": "#2f8a55", "予約": "#c77a12" };
  // 料金の表示器: 状態と、いまの運賃（遊びの中で実際に払う額）
  function drawFare(g, w, h, q) { g.fillStyle = "#050505"; g.fillRect(0, 0, w, h); const st = q && q.state || "空車"; g.fillStyle = "#1a1a1a"; g.fillRect(w * 0.02, h * 0.08, w * 0.27, h * 0.84); T_(g, st, w * 0.155, h * 0.40, h * 0.36, "#ff4a36"); if (q && q.night && st !== "空車") T_(g, "割増", w * 0.155, h * 0.76, h * 0.22, "#ffb02e"); const on = q && (st === "賃走" || st === "支払"); const tx = on ? Math.round(q.fare).toLocaleString("en-US") : st === "迎車" && q.fare ? "+" + q.fare : "----"; T_(g, tx, w * 0.885, h * 0.61, Math.min(h * 0.62, w * 0.96 / tx.length), on ? "#ff4a36" : "#6a1c14", "right"); T_(g, "円", w * 0.94, h * 0.72, h * 0.22, "#c9c9c2"); T_(g, "運賃", w * 0.36, h * 0.16, h * 0.16, "#c9c9c2"); }
  function drawSuper(g, w, h, q) { g.fillStyle = "#060606"; g.fillRect(0, 0, w, h); const st = q && q.state || "空車"; T_(g, st === "支払" ? "支払" : st, w / 2, h * 0.54, h * 0.78, { "空車": "#ff4a36", "迎車": "#ffb02e", "賃走": "#ffb02e", "支払": "#ffb02e" }[st] || "#ff4a36"); }
  // 中央の画面: 案内があればその地図、無ければ時計と音楽の画面
  function drawScreen(g, w, h, s) { if (live.navi) { try { if (live.navi(g, w, h, s.night > 0.5)) return; } catch (e) { console.warn("CarKit navi", e); live.naviErr = (live.naviErr || 0) + 1; if (live.naviErr > 5) live.navi = null; } } const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#132636"); q.addColorStop(1, "#0a121a"); g.fillStyle = q; g.fillRect(0, 0, w, h); T_(g, s.clock || "--:--", w * 0.5, h * 0.36, h * 0.30, "#f1f5f7"); T_(g, "目的地を決めると地図が出ます", w * 0.5, h * 0.62, h * 0.068, "#9fb5c2"); ["地図", "音楽", "電話", "設定"].forEach((t, i) => { g.fillStyle = i ? "#22323f" : "#2c6a9c"; rrect(g, w * (0.04 + i * 0.235), h * 0.80, w * 0.215, h * 0.15, 6); g.fill(); T_(g, t, w * (0.1475 + i * 0.235), h * 0.878, h * 0.075, "#e6edf0"); }); }

  /* ================= 取り付け ================= */
  const GEO = {};
  // 三角形を大きい順の 4 組に並べ替える（離れた車は、大きい面だけ描く）
  function lodIndex(G) { const I = G.index.array, P = G.attributes.position.array, L = [[], [], [], []], T = [2.5e-3, 6e-4, 1.2e-4]; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, k = s > T[0] ? 0 : s > T[1] ? 1 : s > T[2] ? 2 : 3; L[k].push(I[i], I[i + 1], I[i + 2]); } const o = []; const n = []; for (const l of L) { for (const v of l) o.push(v); n.push(o.length); } I.set(o); G.userData.lod = n; return G; }
  function geos(name, S, P) { if (GEO[name]) return GEO[name]; const D = build(name, S, P), q = { D }; const parts = [...D.B.M]; q.main = lodIndex(pack(parts, D.E)); q.wheel = pack([...D.W.M], D.E, D.hubM); if (D.mir) q.mir = pack([...D.mir.B.M], D.E); q.ped = {}; for (const k of ["gas", "brk"]) q.ped[k] = pack([...D.ped[k].B.M], D.E, new THREE.Matrix4().makeTranslation(...D.ped[k].p)); D.B = D.W = null; if (D.mir) D.mir.B = null; return GEO[name] = q; }
  const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _n3 = new THREE.Matrix3();
  function mount(name, S, P, o) {
    const q = geos(name, S, P), D = q.D, T = D.T, E = D.E, X = D.X, V4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) }), mt = X.meter ? new THREE.Vector3().setFromMatrixPosition(X.meter.M) : new THREE.Vector3();
    const sh = { uE0: V4(E.bx, E.by, E.tx, E.ty), uE1: V4(E.ry, E.z0, E.y0, E.zr1), uE2: V4(E.z1, E.y1, E.zr2, E.rear), uE3: V4(...E.w[0]), uE4: V4(...E.w[1]), uE5: V4(...E.w[2]), uEw: { value: new THREE.Vector3(E.bs, mt.z - 0.10, 0) }, uGr: { value: grain() }, uAt: { value: atlas() }, uEye: { value: new THREE.Vector3(0, 1.2, 0) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uNt: V4(0, 0.6, mt.x, mt.y), uDome: V4(0, E.ry - 0.06, X.zr1 - 0.3, 0), uShBias: { value: -0.002 }, uGain: { value: live.gain || 1 }, uAge: { value: T.age ? 1 : 0 } };
    const group = new THREE.Group(), near = new THREE.Group(); group.name = "carInterior"; group.add(near); const mesh = (g, m, p) => { const r = new THREE.Mesh(g, m); r.name = "carInterior"; r.castShadow = false; r.receiveShadow = true; r.userData.noPBR = true; (p || group).add(r); return r; };
    const mat = material(E, sh), K_ = { group, name, T, D, near, shared: sh, dist: 0 }; const main = mesh(q.main, mat);
    const sync = (camera) => { _m.copy(group.matrixWorld).invert(); sh.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(_m); const L = live.sun; if (L) { _v.copy(L.position); if (L.target) _v.sub(L.target.position); sh.uSun.value.copy(_v.normalize()).transformDirection(_m); const c = L.shadow && L.shadow.camera; if (c) sh.uShBias.value = -4.5 / Math.max(10, c.far - c.near); } sh.uNt.value.x = live.night(); sh.uGain.value = live.gain; sh.uDome.value.w = K_.dome === undefined ? 0 : K_.dome; };
    main.onBeforeRender = (r, s, camera) => { sync(camera); const e = sh.uEye.value, d = Math.max(0, Math.hypot(Math.max(0, Math.abs(e.x) - 0.8), Math.max(0, e.y - 1.8), Math.max(0, Math.max(e.z - X.z0, X.z1 - e.z)))), n = q.main.userData.lod; K_.dist = d; const rt = r.getRenderTarget(); q.main.drawRange.count = rt && rt.width <= 512 && d < 6 ? n[2] : d < 2.2 ? n[3] : d < 6 ? n[2] : d < 14 ? n[1] : d < 60 ? n[0] : 0; near.visible = d < 9; };   // 小さなミラーの絵（384×240）には、大きい面だけを描く
    const moving = (g, M0, par) => { const m = material(E, sh); const h = new THREE.Group(); h.matrixAutoUpdate = false; h.matrix.copy(M0); h.matrixWorldNeedsUpdate = true; par.add(h); const r = mesh(g, m, h), U = m.userData.U.uToCar.value; r.onBeforeRender = (a, b, camera) => { sync(camera); r.updateMatrix(); U.multiplyMatrices(M0, r.matrix); }; return r; };
    const wheelM = moving(q.wheel, D.hubM, near), ped = {}; for (const k of ["gas", "brk"]) ped[k] = moving(q.ped[k], new THREE.Matrix4().makeTranslation(...D.ped[k].p), near);
    const mir = q.mir ? new THREE.Group() : null; if (mir) { group.add(mir); mesh(q.mir, mat, mir); const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.216, 0.046), new THREE.MeshBasicMaterial({ color: 0x9fb0bc })); gl.name = "carInterior"; gl.position.set(0, D.mir.y, D.mir.z - 0.0148); gl.rotation.set(0, Math.PI + D.mir.yaw, 0); mir.add(gl); K_.mirGlass = gl; }
    if (X.acryl) { const p = X.acryl.p, g = new THREE.BufferGeometry(), a = []; for (const i of [0, 1, 2, 0, 2, 3]) a.push(...p[i]); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); const r = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0.09, shininess: 110, specular: 0x9aa4aa, side: THREE.DoubleSide, depthWrite: false })); r.name = "carInterior"; r.renderOrder = 1; r.userData.noPBR = true; near.add(r); }
    // 動く絵
    const mkLive = (o, w, h, k) => { const c = cvs(w, h), t = new THREE.CanvasTexture(c); t.encoding = THREE.LinearEncoding; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; const r = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k || 0.9, k || 0.9, k || 0.9) })); r.name = "carInterior"; r.userData.noPBR = true; r.applyMatrix4(o.M); near.add(r); return { c, g: c.getContext("2d"), t, w, h, r, key: null }; };
    const pot = (v) => v;   // 幅と高さは絵の比に合わせる（WebGL2 では 2 のべき乗でなくてよい）
    const MT = X.meter && METER[X.meter.kind], met = MT ? mkLive(X.meter, MT.w, Math.round(MT.w * X.meter.h / X.meter.w), 0.92) : null; let mbg = null, tick = 0, mtick = 0;
    const scr = X.screen ? mkLive(X.screen, 512, Math.round(512 * X.screen.h / X.screen.w), 0.92) : null, LV = {}; for (const e of X.live || []) LV[e.id] = mkLive(e, 384, Math.round(384 * e.h / e.w), 1.0);
    K_.update = (C, force) => { wheelM.rotation.z = C.wheel || 0; ped.gas.rotation.x = 0.16 * clamp(C.thr || 0, 0, 1); ped.brk.rotation.x = 0.14 * clamp(C.brk || 0, 0, 1); if (!near.visible && !force) return; const now = performance.now(), look = force || (K_.dist < 2.5 && (!live.last || live.last()));   // 計器と地図は、読める近さの時だけ、1 秒に 12 回まで描き直す
      const nt = live.night(), tx = live.taxi && live.taxi(K_), s = { kmh: Math.abs(C.v || 0) * 3.6, rpm: C.rpm === undefined ? 800 : C.rpm, gear: C.gear === "R" ? "R" : C.park ? "P" : "D", odo: C.odo || 0, fuel: C.fuel === undefined ? live.fuel() : C.fuel, clock: live.clock(), night: nt, brk: C.brk || 0, thr: C.thr || 0, light: live.light(), rain: live.rain(), taxi: tx };
      const br = lerp(0.95, 0.62, nt);   // 夜はまぶしくないよう暗くする
      if (met && look && (force || now - mtick > 80)) { mtick = now; const key = [Math.round(s.kmh * 4), Math.round(s.rpm / 25), s.gear, Math.floor(s.odo / 100), s.fuel === null ? "" : Math.round(s.fuel * 60), s.clock, Math.round(s.thr * 20), Math.round(s.brk * 10), tx ? tx.state : "", s.light > 0.5].join("|"); if (key !== met.key) { met.key = key; const { w, h, g } = met; if (!mbg) { mbg = cvs(w, h); const q2 = mbg.getContext("2d"); q2.scale(1, h / MT.h); MT.bg(q2, MT.w, MT.h); } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(mbg, 0, 0); g.setTransform(1, 0, 0, h / MT.h, 0, 0); MT.draw(g, MT.w, MT.h, s); met.t.needsUpdate = true; } met.r.material.color.setScalar(br); }
      if (LV.fare) { const key = tx ? [tx.state, tx.fare, tx.night].join() : ""; if (LV.fare.key !== key) { LV.fare.key = key; drawFare(LV.fare.g, LV.fare.w, LV.fare.h, tx); LV.fare.t.needsUpdate = true; drawSuper(LV.super.g, LV.super.w, LV.super.h, tx); LV.super.t.needsUpdate = true; } }
      if (scr && look && (force || now - tick > 330)) { tick = now; const key = live.navi ? null : s.clock; if (key === null || key !== scr.key) { scr.key = key; drawScreen(scr.g, scr.w, scr.h, s); scr.t.needsUpdate = true; } scr.r.material.color.setScalar(br); } };
    K_.dispose = () => { const own = new Set(), sharedG = new Set([q.main, q.wheel, q.mir, q.ped.gas, q.ped.brk]); group.traverse((o) => { if (!o.isMesh) return; own.add(o.material); if (!sharedG.has(o.geometry)) o.geometry.dispose(); }); for (const e of [met, scr, ...Object.values(LV)]) if (e) { e.t.dispose(); e.c.width = e.c.height = 1; } if (mbg) mbg.width = mbg.height = 1; for (const m of own) m.dispose(); };
    K_.setInside = (b) => { if (mir) mir.visible = !b; }; K_.setSky = (c) => { if (K_.mirGlass) K_.mirGlass.material.color.copy(c).multiplyScalar(0.8); };
    K_.eye = { x: T.eye[0], y: T.eye[1], z: T.eye[2], pitch: T.pitch === undefined ? 4 : T.pitch }; K_.wheel = wheelM; { const rr = T.R2 || T.R1, z = Math.min(D.E.z1 + 1.45, -0.6); K_.rearCam = rr ? [Math.max(rr[1] + 0.80, Math.min(D.E.y1 + 0.42, D.X.ceil(0, z) - 0.16)), z] : null; }   // ルームミラーに写す所: 後ろの席の頭あての上から、後ろの窓越しに
    group.traverse((o) => { if (o.isMesh && !o.material.userData.U) { o.material.defines = Object.assign(o.material.defines || {}, { NO_SNOW: "" }); o.material.userData.noPBR = true; } }); K_.update({ v: 0, rpm: 800, gear: "D", wheel: 0, brk: 0, odo: 0 }, true); return K_;
  }
  /* 運転者の姿勢（人の形を座らせる時に使う）: 床の上の原点、座面の高さ、ハンドルを握る左右の手、ペダルに置く足 */
  function pose(spec) { const k = OF[spec] || spec, T = TYPES[k], D = GEO[k] && GEO[k].D; if (!D) return null; const h = new THREE.Vector3(), rim = (a) => { const r = T.R; h.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyMatrix4(D.hubM); return [h.x, h.y, h.z]; }, fl = T.floor, z = T.H[2] - 0.03, g = D.ped.gas.p; return { key: "car:" + k, x: T.H[0], y: fl, z, seat: T.H[1] - fl, l: rim(Math.PI - 0.12), r: rim(0.12), lean: k === "truck" ? 0.12 : 0.24, fl: [T.H[0] + 0.15, fl + 0.10, Math.min(D.X.z0 - 0.42, z + 0.88)], fr: [g[0], fl + 0.10, Math.min(g[2] - 0.05, z + 0.86)], fp: 0.45 }; }
  const OF = { truckP: "truck" }, typeOf = (spec) => { const k = OF[spec] || spec; return TYPES[k] ? k : null; };
  // 読み込みの間に作っておく（乗った時に止まらないように）
  function warm(spec) { const k = typeOf(spec); if (k && !GEO[k]) { const v = Veh.build(spec, 2, true); geos(k, Veh.SPEC[spec], v.P); } }
  return { TYPES, typeOf, build, mount, warm, pose, frame, envOf, openTo, pack, voxels, K, live, METER, setFare: (f) => { FARE = Object.assign(FARE, f); if (atlasC) { drawAtlas(atlasC.getContext("2d")); atlasT.needsUpdate = true; } }, geoOf: (k) => GEO[k] };
})();
if (typeof window !== "undefined") window.__CarKit = CarKit;
