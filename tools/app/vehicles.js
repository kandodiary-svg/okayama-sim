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
  function Builder(){ this.g = {}; this.wheels = []; this.hi = false; this.cw = 0; }      // cw: いま作っている部品の車輪の番号（0 = 車体。1 から）
  Builder.prototype.grp = function(k){ return this.g[k] || (this.g[k] = { p: [], n: [], u: [], w: [] }); };
  Builder.prototype.tri = function(k, a, b, c, na, nb, nc){ const g = this.grp(k); g.w.push(this.cw, this.cw, this.cw); g.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); g.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]); };
  // BufferGeometry を行列で変換して入れる
  Builder.prototype.geo = function(k, geom, m){
    const gi = geom.index ? geom.toNonIndexed() : geom; const g = this.grp(k);
    const p = gi.attributes.position.array, n = gi.attributes.normal ? gi.attributes.normal.array : null, uv = gi.attributes.uv ? gi.attributes.uv.array : null;
    if(m){ N3.getNormalMatrix(m); } for(let i = 0; i < p.length; i += 3) g.w.push(this.cw);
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
    if(opt.wheels) mat.defines.WHEELS = "";      // 走る車（車輪が回る・切れる・車体が傾く）。形に aWh、インスタンスに aMv
    if(opt.wheelR) mat.defines.WHEELB = "";      // 自分の車などの車輪だけの部品: 速く回る時に模様をぼかす（uWB）
    if(opt.cabin) mat.defines.CABIN = "";
    if(opt.side) mat.side = opt.side;
    if(opt.glass){ mat.defines.GLASS = ""; mat.transparent = true; mat.depthWrite = false; mat.side = THREE.DoubleSide; }
    if(opt.glass && opt.rainGlass) mat.defines.RAINGLASS = "";
    const U = { uPaint: { value: new THREE.Color(1, 1, 1) }, uLamp: V.lampU, uBrake: { value: 0 }, uWB: { value: 0 }, uWR: { value: opt.wheelR || 0 }, uCabin: { value: new THREE.Vector2(1, 1) } };
    mat.userData.U = U;
    // 雨の窓の値（uRain: 雨かどうか uRainT: 雨が降り始めてからの秒 uWipeT: ワイパーが動き始めてからの秒（負なら止まっている）
    //   uWO/uWA/uWB/uWN: フロントガラスの面（原点・左・上り方向・外向きの法線）uWP1/uWP2: ワイパーの軸（面の座標 u,v と長さ）uWS: 振れ角・1 往復の秒・次の往復までの周期の秒）
    const RU = (opt.glass && opt.rainGlass) ? { uRain: { value: 0 }, uRainT: { value: 0 }, uWipeT: { value: -1 }, uWO: { value: new THREE.Vector3() }, uWA: { value: new THREE.Vector3(1, 0, 0) },
      uWB: { value: new THREE.Vector3(0, 1, 0) }, uWN: { value: new THREE.Vector3(0, 0, 1) }, uWP1: { value: new THREE.Vector4() }, uWP2: { value: new THREE.Vector4() }, uWS: { value: new THREE.Vector3(1.45, 1.3, 2.6) } } : null;
    mat.userData.RU = RU;
    mat.onBeforeCompile = (sh) => {
      { const SE = window.__SkyEnv; sh.uniforms.uSkyCube = SE ? SE.U.uSkyCube : { value: null }; sh.uniforms.uSkyK = SE ? SE.U.uSkyK : { value: 0 }; } sh.uniforms.uPaint = U.uPaint; sh.uniforms.uLamp = U.uLamp; sh.uniforms.uBrake = U.uBrake; sh.uniforms.uCabin = U.uCabin; sh.uniforms.uWB = U.uWB; sh.uniforms.uWR = U.uWR;
      if(RU) for(const k in RU) sh.uniforms[k] = RU[k];
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aPaint;\nattribute float aBrake;\n#ifdef WHEELS\nattribute vec4 aWh; attribute vec4 aMv;\nvec3 okWh(vec3 v){ float s = aMv.x - 10.0 * floor(aMv.x * 0.1), c = cos(s), n = sin(s); v.yz = vec2(v.y * c - v.z * n, v.y * n + v.z * c); if(aWh.x > 1.5){ c = cos(aMv.y); n = sin(aMv.y); v.xz = vec2(v.x * c + v.z * n, v.z * c - v.x * n); } return v; }\n#endif\n#ifdef WHEELB\nuniform float uWB; uniform float uWR;\n#endif\nvarying float vK;\nvarying float vBr;\nuniform vec3 uPaint;\nuniform float uBrake;\n#ifdef RAINGLASS\nvarying vec3 vLoc;\nvarying vec3 vNL;\n#endif")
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
          #endif
          #ifdef WHEELS
            if(aWh.x > 0.5 && length(position.yz - aWh.zw) < aWh.z * 0.72) vColor.xyz = mix(vColor.xyz, vec3(0.30, 0.31, 0.32), 0.8 * min(1.0, floor(aMv.x * 0.1) / 8.0));   // 速く回るホイールはスポークが流れて見える
          #endif
          #ifdef WHEELB
            if(length(position.yz) < uWR * 0.68) vColor.xyz = mix(vColor.xyz, vec3(0.30, 0.31, 0.32), 0.8 * uWB);
          #endif`)
        // 走る車: 車輪は回って切れ、車体はばねの上で傾く（aMv = [回った角 + 10 × ぼけ, 前輪の切れ角, 横の傾き, 前後の傾き + 1]。車輪と道の位置は変えない）
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
          #ifdef WHEELS
            if(aWh.x > 0.5) objectNormal = okWh(objectNormal);
          #endif`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          #ifdef WHEELS
            if(aWh.x > 0.5){ vec3 wc = vec3(aWh.y, aWh.z, aWh.w); transformed = okWh(transformed - wc) + wc; }
            else { float pt = aMv.w - 1.0, yh = transformed.y - 0.45; transformed += vec3(-aMv.z * yh, aMv.z * transformed.x + pt * transformed.z, -pt * yh); }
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
    for(const z of [2.55, -2.75]) for(const sg of [1, -1]){ if(q < 1) B.box("under", 0.004, 0.84, 1.24, sg * (hx + 0.009), 0.72, z); wheelAt(B, q, z, hx + 0.004, wr, 0.28, sg, false); B.wheels[B.wheels.length - 1].lip = 0.006; }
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
        B.wheels.push({ z, xs: 0, xb: 0, r, tw: 0.064, sg: 1, moto: true, st: "" }); B.cw = B.wheels.length; const tg = new THREE.TorusGeometry(r - 0.032, 0.032, 6, ts); tg.rotateY(Math.PI / 2); tg.translate(0, r, z); B.geo("tire", tg, null);
        if(q >= 1){ const rg = new THREE.TorusGeometry(r - 0.07, 0.009, 4, ts); rg.rotateY(Math.PI / 2); rg.translate(0, r, z); B.geo("rim", rg, null);
          for(let i = 0; i < 12; i++){ const a = i * Math.PI / 6, sx = (i % 2 ? 1 : -1) * 0.022; tubeB(B, "rim", [sx, r + Math.cos(a) * 0.04, z + Math.sin(a) * 0.04], [sx * 0.2, r + Math.cos(a + 0.25) * (r - 0.075), z + Math.sin(a + 0.25) * (r - 0.075)], 0.003, 3); } }
        else B.disc("rim", r - 0.07, 8, 0.002, r, z, 1, r - 0.085);
        B.cyl("rim", 0.055, 0.055, 0.09, 10, 0, r, z, "x"); B.cw = 0; }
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
    const seg = q >= 2 ? 28 : q === 1 ? 20 : 8, cut = q >= 1, xo = cut ? xs - INSET : xs + 0.02;      // xo: タイヤの外の面。近い形は、くりぬいたアーチの中へ少し入れる
    B.wheels.push({ z, xs: cut ? xs - INSET - 0.02 : xs, xb: xs, r, tw, sg, dual: !!dual, st: B.wstyle || "", cut });
    if(!cut) B.disc("dark", r + 0.075, seg + 4, sg * (xs + 0.006), r, z, sg, r * 0.97);       // 遠い形: アーチの影（輪）だけ
    if(B.hi) return;                                                                  // 自分の車は車輪を別の部品（回る・曲がる）として作る
    B.cw = B.wheels.length;
    const g = new THREE.CylinderGeometry(r, r, tw, seg, 1, q === 0); g.rotateZ(Math.PI / 2); g.translate(sg * (xo - tw / 2), r, z); B.geo("tire", g, null);
    if(dual){ const g2 = new THREE.CylinderGeometry(r, r, tw, seg, 1, true); g2.rotateZ(Math.PI / 2); g2.translate(sg * (xo - tw * 1.55), r, z); B.geo("tire", g2, null);
      B.cyl("dark", r * 0.5, r * 0.5, tw * 0.9, 8, sg * (xo - 0.02 - tw * 0.9), r, z, "x"); }
    wheelFace(B, sg, sg * (xo + 0.0015), r, z, r, q, seg); B.cw = 0;
  }
  /* 車輪のアーチを本当にくりぬく。車体の三角形から、車輪のまわりの筒（半径 r + すき間・車体の側面から奥行き dep）の中に入る部分を切り取り、内側に暗い壁を張る。
     以前は側面に黒い輪を貼っていただけなので、前輪を切ると半分が車体の中に隠れてしまい、曲げられなかった */
  const INSET = 0.035, ARCH = 0.06;
  // アーチのすぐ前と後ろで、車体の側面の一番下の高さ（内側の壁が、ここより下へはみ出さないように）
  function sillAt(B, w, R){
    const lo = [9, 9]; for(const g of Object.values(B.g)){ const P = g.p, W = g.w; for(let t = 0; t < W.length; t += 3){ if(W[t]) continue; const o = t * 3;
      for(let s = 0; s < 2; s++){ const zz = w.z + (s ? -1 : 1) * (R + 0.03); for(let i = 0; i < 3; i++){ const a = o + i * 3, b = o + (i + 1) % 3 * 3, da = P[a + 2] - zz, db = P[b + 2] - zz; if((da > 0) === (db > 0)) continue; const f = da / (da - db); if(w.sg * (P[a] + (P[b] - P[a]) * f) > w.xb - 0.16) lo[s] = Math.min(lo[s], P[a + 1] + (P[b + 1] - P[a + 1]) * f); } } } }
    const v = lo.filter((q) => q < 9); return v.length ? Math.max(...v) : (w.sill === undefined ? 0.2 : w.sill); }
  // アーチの切り口の点 [y, z]（正 N 角形の角と、辺の真ん中。下は yLow まで）
  function rimPts(N, Rk, cy, cz, yLow){
    const V = [], O = []; for(let i = 0; i <= N; i++){ const a = -Math.PI / 2 + i * 2 * Math.PI / N; V.push([cy + Math.sin(a) * Rk, cz + Math.cos(a) * Rk]); }
    for(let i = 0; i < N; i++) for(const f of [0, 0.5]) O.push([V[i][0] + (V[i + 1][0] - V[i][0]) * f, V[i][1] + (V[i + 1][1] - V[i][1]) * f]); O.push(V[N]);
    const out = []; for(let i = 0; i + 1 < O.length; i++){ const a = O[i], b = O[i + 1], ia = a[0] >= yLow, ib = b[0] >= yLow; if(ia !== ib){ const f = (yLow - a[0]) / (b[0] - a[0]), c = [yLow, a[1] + (b[1] - a[1]) * f]; if(ia){ out.push(a, c); } else out.push(c); } else if(ia) out.push(a); }
    return out; }
  // (y, z) での車体の側面の一番外の位置（無ければ null）
  function skinAt(B, w, y, z){
    let m = null; for(const g of Object.values(B.g)){ const P = g.p, W = g.w; for(let t = 0; t < W.length; t += 3){ if(W[t]) continue; const o = t * 3, ay = P[o + 1] - y, az = P[o + 2] - z, by = P[o + 4] - y, bz = P[o + 5] - z, cy = P[o + 7] - y, cz = P[o + 8] - z;
      const u = by * cz - bz * cy, v = cy * az - cz * ay, k = ay * bz - az * by, d = u + v + k; if(Math.abs(d) < 1e-9 || Math.min(u / d, v / d, k / d) < -1e-4) continue; const x = w.sg * (P[o] * u + P[o + 3] * v + P[o + 6] * k) / d; if(x > w.xb - 0.25 && x < w.xb + 0.06 && (m === null || x > m)) m = x; } }
    return m; }
  function cutArches(B, q){
    const N = q >= 2 ? 24 : 16, zf = Math.max(...B.wheels.map((w) => w.z));
    for(const w of B.wheels){ if(!w.cut) continue;
      const front = Math.abs(w.z - zf) < 1e-6, R = w.r + ARCH, xo = w.xb - INSET, dep = front ? Math.min(w.xb - 0.12, INSET + w.tw * 0.95 + w.r * 0.56) : INSET + w.tw * (w.dual ? 2.15 : 1.12), xi = w.xb - dep, sg = w.sg, cy = w.r;
      // 切り取る形 = 正 N 角形の筒と、内側の壁 x > xi の重なり。面ごとに [nx, ny, nz, d]（n·p < d が内側）
      const Rk = R / Math.cos(Math.PI / N), PL = [[-sg, 0, 0, -xi]]; for(let i = 0; i < N; i++){ const a = (i + 0.5) * 2 * Math.PI / N, c = Math.cos(a), n = Math.sin(a); PL.push([0, n, c, R + n * cy + c * w.z]); }
      // 内側の壁の外のふちを、車体の切り口にぴったり合わせる（すき間があると、斜めから見た時に車の向こう側が見える）。切る形と同じ角の点で、切る前の車体の側面の位置を測る
      const yLow = Math.max(0.12, Math.min(cy + 0.12, sillAt(B, w, R) + 0.012)), E = rimPts(N, Rk, cy, w.z, yLow).map((p) => [p[0], p[1], skinAt(B, w, p[0], p[1])]);
      for(const [k, g] of Object.entries(B.g)){ const P = g.p, M = g.n, W = g.w, nT = W.length / 3; let out = null, last = 0;
        const flush = (t) => { if(!out) out = { p: [], n: [], w: [] }; for(let i = last * 9; i < t * 9; i++){ out.p.push(P[i]); out.n.push(M[i]); } for(let i = last * 3; i < t * 3; i++) out.w.push(W[i]); };
        for(let t = 0; t < nT; t++){ if(W[t * 3]) continue; const o = t * 9;
          if(Math.max(sg * P[o], sg * P[o + 3], sg * P[o + 6]) <= xi || Math.max(P[o + 2], P[o + 5], P[o + 8]) < w.z - Rk || Math.min(P[o + 2], P[o + 5], P[o + 8]) > w.z + Rk || Math.min(P[o + 1], P[o + 4], P[o + 7]) > cy + Rk) continue;
          let poly = [0, 3, 6].map((i) => [P[o + i], P[o + i + 1], P[o + i + 2], M[o + i], M[o + i + 1], M[o + i + 2]]); const keep = [];
          for(const pl of PL){ const D = poly.map((v) => pl[0] * v[0] + pl[1] * v[1] + pl[2] * v[2] - pl[3]); if(D.every((d) => d >= -1e-7)){ keep.push(poly); poly = []; break; } if(D.every((d) => d <= 1e-7)) continue;
            const A = [], C = []; for(let i = 0; i < poly.length; i++){ const j = (i + 1) % poly.length, a = poly[i], b = poly[j], da = D[i], db = D[j]; (da > 0 ? A : C).push(a); if((da > 0) !== (db > 0)){ const f = da / (da - db), m = a.map((v, z) => v + (b[z] - v) * f); A.push(m); C.push(m); } }
            if(A.length > 2) keep.push(A); poly = C; if(poly.length < 3) break; }
          if(poly.length < 3) continue;      // 筒の中に入る所が無い: 元の三角形のまま
          flush(t); last = t + 1;
          for(const Q of keep) for(let i = 1; i + 1 < Q.length; i++) for(const v of [Q[0], Q[i], Q[i + 1]]){ out.p.push(v[0], v[1], v[2]); out.n.push(v[3], v[4], v[5]); out.w.push(0); } }
        if(out){ flush(nT); g.p = out.p; g.n = out.n; g.w = out.w; } }
      // 内側の壁: 筒の内側（車輪の方を向く面）と、奥の円
      const xf = w.xb + (w.lip === undefined ? -0.012 : w.lip), xn = sg * xi; for(let i = 0; i + 1 < E.length; i++){ const [y0, z0, s0] = E[i], [y1, z1, s1] = E[i + 1], my = (y0 + y1) / 2 - cy, mz = (z0 + z1) / 2 - w.z, l = Math.hypot(my, mz), x0 = sg * ((s0 === null ? (s1 === null ? xf : s1) : s0) + 0.003), x1 = sg * ((s1 === null ? (s0 === null ? xf : s0) : s1) + 0.003);
        B.quadN("under", [x0, y0, z0], [xn, y0, z0], [xn, y1, z1], [x1, y1, z1], [0, -my / l, -mz / l]);
        const c = [xn, yLow, w.z]; B.quadN("under", c, [xn, y0, z0], [xn, y1, z1], c, [sg, 0, 0]); } }
  }
  function addWheels(B, S, P, q){
    const W = S.wheels, axles = [W.zf, W.zr, W.zr2].filter((v) => typeof v === "number");
    const yb = S.yb || [], sill = (z) => { for(let i = 0; i < yb.length - 1; i++) if(z <= yb[i + 1][0]) return yb[i][1] + (yb[i + 1][1] - yb[i][1]) * Math.max(0, (z - yb[i][0]) / (yb[i + 1][0] - yb[i][0])); return yb.length ? yb[yb.length - 1][1] : 0.2; };
    for(const z of axles) for(const sg of [1, -1]){ wheelAt(B, q, z, P.hw(z) * 1.0, W.r, W.tw, sg, false); B.wheels[B.wheels.length - 1].sill = sill(z); }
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
    const pos = [], nrm = [], col = [], pnt = [], wh = [], zf = B.wheels.length ? Math.max(...B.wheels.map((w) => w.z)) : 0; let mv = false;
    for(const [k, g] of Object.entries(B.g)){ const pp = (pal && pal[k]) || AIPAL[k] || [0x888888, 0], c = new THREE.Color(pp[0]);
      for(let i = 0; i < g.p.length; i++){ pos.push(g.p[i]); nrm.push(g.n[i]); } for(let i = 0; i < g.p.length / 3; i++){ col.push(c.r, c.g, c.b); pnt.push(pp[1]);
        const w = g.w && g.w[i] ? B.wheels[g.w[i] - 1] : null; if(w){ mv = true; wh.push(Math.abs(w.z - zf) < 1e-6 ? 2 : 1, w.moto ? 0 : w.sg * (w.xs + 0.02 - w.tw / 2), w.r, w.z); } else wh.push(0, 0, 0, 1); } }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute("aPaint", new THREE.Float32BufferAttribute(pnt, 1));
    if(mv) geo.setAttribute("aWh", new THREE.Float32BufferAttribute(wh, 4));      // 回る・曲がる車輪の頂点: [1 後輪 / 2 前輪, 軸の x, 半径 = 軸の高さ, 軸の z]
    return geo;
  }
  Builder.prototype.shiftZ = function(dz){ for(const g of Object.values(this.g)) for(let i = 2; i < g.p.length; i += 3) g.p[i] += dz; };
  V.build = (name, q, hi) => { const B = new Builder(), S = SPEC[name]; B.hi = !!hi; B.wstyle = (S.wheels && S.wheels.style) || S.wstyle || "";
    if(S.custom){ S.custom(B, q); if(q >= 1) cutArches(B, q); return { B, S, P: null }; }
    const { P } = buildBody(B, S, q); addFx(B, S, P, q); addWheels(B, S, P, q); addMirrors(B, S, P, q); addDoors(B, S, P, q);
    if(S.zo){ B.shiftZ(S.zo); for(const w of B.wheels) w.z += S.zo; }       // 車輪の位置も車体と同じだけずらす（この後の extra の車輪は最初から最終位置）
    if(S.extra) S.extra(B, q, P);
    if(q >= 1) cutArches(B, q);
    return { B, S, P }; };
  V.ai = (name, lod) => { const { B } = V.build(name, lod === undefined ? 1 : lod), g = toMerged(B, null); if(lod === 0) g.deleteAttribute("aWh"); const zf = Math.max(...B.wheels.map((w) => w.z)), zr = Math.min(...B.wheels.map((w) => w.z)); g.userData.axle = { zf, zr, L: zf - zr, r: B.wheels[0].r }; return g; };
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
    const rr = 0.22, rcF = 0.24, rcR = 0.2, crown = 0.03, hA = o.hA || 0.77, ra = 0.62, depth = 0.62, arches = o.arches || [2.55, -2.75], NA = 6, nl = 4 + NA + 1, nr = 2 * nl - 1;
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

  /* v372: 街のバスが 1 台現れるたびに、車体の形を計算から作り直して 0.05 秒ほど止まっていた。車種ごとの元の形を 1 つ取っておき、2 台目からは写しを使う（写しなので、後で窓を抜いたり片付けたりしても、ほかの車に響かない） */
  const HI = new Map(); const hiGeo = (k, f) => { let q = HI.get(k); if(!q) HI.set(k, q = f()); return q.clone(); };
  V.hi = (name, opt) => {
    opt = opt || {};
    let bp = HI.get("bp|" + name); if(!bp) HI.set("bp|" + name, bp = V.build(name, 2, true));
    const S = SPEC[name], { B, P } = bp, g = new THREE.Group(), ud = g.userData; ud.cabItems = [];
    const matBody = opt.mat || V.makeMat(), matGlass = V.makeMat({ glass: true, rainGlass: true }), matCab = V.makeMat({ cabin: true, side: THREE.DoubleSide });
    matCab.userData.U.uCabin.value.set(0.55, 0.95); ud.matBody = matBody; ud.matCab = matCab; ud.matGlass = matGlass;
    if(opt.color) matBody.userData.U.uPaint.value.copy(opt.color);
    ud.setPaint = (c) => matBody.userData.U.uPaint.value.copy(c);
    const body = new THREE.Group(); g.add(body); ud.body = body;
    const bm = new THREE.Mesh(hiGeo("b|" + name, () => toGeo(B, PALH, null, ["glass"])), matBody); bm.castShadow = true; body.add(bm);
    const gm = new THREE.Mesh(hiGeo("g|" + name, () => toGeo(B, PALH, ["glass"])), matGlass); gm.renderOrder = 2; body.add(gm);
    // 車内
    const cab = new THREE.Group(); body.add(cab); ud.cab = cab;
    // v338: 車種ごとの車内（carkit.js）。無い車（バスなど）は、前からの共通の車内
    const CK = opt.interior !== false && typeof window !== "undefined" && window.__CarKit, ck = CK && S.interior !== false && P ? CK.typeOf(name) : null, kit = ck ? CK.mount(ck, S, P, opt) : null;
    if(kit){ cab.add(kit.group); ud.kit = kit; ud.steerG = null; }
    else if(S.interior !== false && P){ const Bc = new Builder(); buildInterior(S, P, Bc, ud); const cm = new THREE.Mesh(toGeo(Bc, PALH), matCab); cab.add(cm); for(const it of ud.cabItems) cab.add(it); }
    // 車輪
    ud.wheels = []; const frontZ = S.wheels && S.wheels.zf !== undefined ? S.wheels.zf + (S.zo || 0) : undefined, zo = 0;
    const cache = {}, matWheel = B.wheels.length ? V.makeMat({ wheelR: B.wheels[0].r }) : matBody; ud.matWheel = matWheel;
    for(const w of B.wheels){ const key = [w.r, w.tw, w.sg, w.dual, w.st].join(); const geo = cache[key] || (cache[key] = { spin: hiGeo("ws|" + key, () => { const q = buildWheel(w); HI.set("wc|" + key, q.calip); return q.spin; }), calip: HI.get("wc|" + key).clone() });
      const steer = new THREE.Group(), spin = new THREE.Group(); steer.position.set(w.sg * (w.xs + 0.02 - w.tw / 2), w.r, w.z + zo);
      const wm = new THREE.Mesh(geo.spin, matWheel); wm.castShadow = true; spin.add(wm); steer.add(spin);
      const cp = new THREE.Mesh(geo.calip, matBody); steer.add(cp); g.add(steer);
      ud.wheels.push({ steer, spin, r: w.r, U: matWheel.userData.U, front: frontZ !== undefined && Math.abs(w.z - frontZ) < 1e-6 }); }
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
    // 1 コマに進む角は上限まで（それ以上だと、逆に回って見える）。上限を超えた分と速さで模様をぼかす（vehmove.js の roll と同じ）
    ud.drive = (v, dt, steer) => { for(const w of ud.wheels){ const a = v * dt / w.r, k = Math.abs(a); w.spin.rotation.x += Math.max(-0.34, Math.min(0.34, a)); w.U.uWB.value = Math.max(0, Math.min(1, Math.max((Math.abs(v) / w.r - 14) / 22, (k / 0.34 - 1) * 0.7))); if(w.front) w.steer.rotation.y = steer; } };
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
  function bikeClusterTex(){      // 二連メーター（左: 速度計・右: 回転計）
    return canvasT(1024, 364, (g, w, h) => {
      g.fillStyle = "#0b0d10"; g.fillRect(0, 0, w, h);
      const r = h * 0.43, cy = h * 0.5;
      dialFace(g, w * 0.785, cy, r, 12, 5, (i) => i, -135, 270, 10.6 / 12);
      dialFace(g, w * 0.215, cy, r, 10, 4, (i) => i * 20, -135, 270, undefined);
      g.fillStyle = "#9aa0a6"; g.font = "bold " + Math.round(r * 0.13) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("x1000 r/min", w * 0.785, cy + r * 0.40); g.fillText("km/h", w * 0.215, cy + r * 0.40);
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
      Bf.rbox("frame",.048,.061,.065,.012,sx*.226,.094,-.043);
      Bf.rbox(sx<0?"spring":"hub",.029,.014,.022,.004,sx*.225,.126,-.049);
      Bf.rbox("rubber",.03,.009,.014,.002,sx*.222,.107,-.077);
      Bf.cyl("exh",.017,.017,.016,16,sx*.383,.095,-.05,"x");
      Bf.cyl("rubber",.025,.025,.007,20,sx*.255,.095,-.05,"x");
      for(let i=0;i<12;i++)Bf.cyl("rubber",.0185,.0185,.003,16,sx*(.263+i*.0095),.095,-.05,"x");
      Bf.rbox("exh",.032,.032,.046,.006,sx*.043,.079,-.011);
      for(const z of [-.026,.004])Bf.cyl("rimM",.006,.006,.008,6,sx*.043,.097,z,"y");
      const pipe=[[sx*.214,.106,-.048],[sx*.148,.113,-.06],[sx*.09,.105,-.069],[sx*.063,.052,-.061],[sx*.057,-.026,-.02]];
      for(let j=1;j<pipe.length;j++)tubeB(Bf,"rubber",pipe[j-1],pipe[j],.004);
      Bf.cyl("rubber", 0.0175, 0.0175, 0.125, 12, sx * 0.315, 0.095, -0.05, "x");                  // グリップ
      tubeB(Bf, "exh", [sx * 0.27, 0.088, -0.02], [sx * 0.30, 0.075, 0.115], 0.0065);             // レバー
      tubeB(Bf, "bar", [sx * 0.25, 0.092, -0.03], [sx * 0.30, 0.285, -0.06], 0.0065);             // ミラーのステー
      Bf.rbox("mirrorH", 0.125, 0.082, 0.026, 0.012, sx * 0.31, 0.325, -0.065, 0, -0.05, sx * -0.1); Bf.rbox("mirrorG", 0.105, 0.064, 0.004, 0.002, sx * 0.31, 0.325, -0.0795, 0, -0.05, sx * -0.1);
      tubeB(Bf, "frame", [sx * 0.095, -0.12, 0.0], [sx * 0.13, -0.11, 0.115], 0.01); Bf.rbox("sig", 0.045, 0.036, 0.05, 0.012, sx * 0.14, -0.11, 0.135);   // ウインカー
    }
    Bf.rbox("frame", 0.23, 0.04, 0.075, 0.015, 0, 0.03, -0.005);                                   // トップブリッジ
    Bf.rbox("frame", 0.21, 0.04, 0.075, 0.015, 0, -0.105, -0.005);                                 // アンダーブラケット
    Bf.rbox("frame", 0.07, 0.035, 0.07, 0.012, 0, 0.068, -0.01);                                   // ハンドルホルダー
    Bf.cyl("exh",.019,.021,.017,24,0,.096,-.015,"y");
    Bf.cyl("frame",.014,.014,.004,20,0,.106,-.015,"y");
    Bf.rbox("rubber",.009,.021,.023,.004,0,.115,-.015,0,.34,0);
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
      const W = 0.245, H = W * 364 / 1024, hs = new THREE.Mesh(toGeo((() => { const b = new Builder(); b.rbox("frame", W + 0.014, H + 0.012, 0.03, 0.01, 0, 0, -0.016); return b; })(), PALB), matBody); clu.add(hs);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: bikeClusterTex() })); face.position.z = 0.0015; clu.add(face);
      const needleG = (len) => { const sh = new THREE.Shape(); sh.moveTo(-0.0022, -0.01); sh.lineTo(0.0022, -0.01); sh.lineTo(0.0007, len); sh.lineTo(-0.0007, len); sh.closePath(); return new THREE.ShapeGeometry(sh); };
      const nm = new THREE.MeshBasicMaterial({ color: 0xff6a2b, side: THREE.DoubleSide }), cap = new THREE.MeshBasicMaterial({ color: 0x15181b });
      const mkN = (px) => { const nd = new THREE.Mesh(needleG(H * 0.43 * 0.86), nm); nd.position.set(px, 0, 0.0028); clu.add(nd); const c = new THREE.Mesh(new THREE.CircleGeometry(0.0075, 14), cap); c.position.set(px, 0, 0.0036); clu.add(c); return nd; };
      ud.nSpeed = mkN((0.215 - 0.5) * W); ud.nTacho = mkN((0.785 - 0.5) * W);
      // Separate chrome lips, gaskets and dial wells, all turning with the upper fork.
      const steel=new THREE.MeshPhongMaterial({color:0xc3cbd0,specular:0xffffff,shininess:86});
      const shell=new THREE.MeshPhongMaterial({color:0x202327,shininess:38});
      for(const side of [-1,1]){
        const x=side*.285*W;
        const pod=new THREE.Mesh(new THREE.CylinderGeometry(.043,.039,.051,40),shell);
        pod.position.set(x,0,-.025);pod.rotation.x=Math.PI/2;clu.add(pod);
        for(const [r,t,m,z] of [[.041,.0034,steel,.0035],[.0378,.0017,shell,.0037]]){
          const lip=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,44),m);lip.position.set(x,0,z);clu.add(lip);
        }
        for(const y of [-.027,.027]){
          const bolt=new THREE.Mesh(new THREE.CylinderGeometry(.0035,.0035,.003,6),steel);
          bolt.position.set(side*.022,y,.003);bolt.rotation.x=Math.PI/2;clu.add(bolt);
        }
      }
      const midC = document.createElement("canvas"); midC.width = 128; midC.height = 96; const midT = new THREE.CanvasTexture(midC);
      const mid = new THREE.Mesh(new THREE.PlaneGeometry(0.049, 0.036), new THREE.MeshBasicMaterial({ map: midT })); mid.position.set(0, -0.002, 0.002); clu.add(mid); ud.mid = { c: midC, t: midT, key: "" };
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
