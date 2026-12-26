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
  V._u = { pchip, fillet, linear, clamp, sstep, Builder, rboxGeo, gridMesh, clipQuad };
  return V;
})();
