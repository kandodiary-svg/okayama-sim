/* v167: 駅の部品キット（StaKit）
   ホーム・上屋・ベンチ・自販機・看板などを、細かい部品（数 cm 単位）と PBR の材質（MeshStandardMaterial）で作る。
   作り方・寸法の多くは tokyo-platform（https://github.com/norio/tokyo-platform, MIT License, Copyright (c) 2026 norio）を参考にし、
   一部の形（成形ベンチの座面・自販機・広告の掲示板・上屋の骨組み）はそこから書き換えて使っている（README のクレジット参照）。
   質感の写真は Poly Haven（CC0）: textures/pbr/。
   - 部品はキット（Kit）に入れ、材質ごとに 1 つの形にまとめて描く（駅 1 つで数十回の描画）
   - 屋根の下の陰り: 頂点ごとに「空の見える割合」（aSky）を屋根の四角から計算し、空・周りからの光（半球光・空の映り込み）だけに掛ける。日なたの直射は影で決まる
   - 夜は屋根の下が照明で明るくなる（Env.NIGHT_U）
   - 床のタイルの目地・面取り・汚れ、点字ブロックの突起は、形を増やさず材質の中で描く */
const StaKit = (() => {
  const TL = new THREE.TextureLoader();
  const TEX = new Map();
  function pbr(name, kind){
    const k = name + "_" + kind; if(TEX.has(k)) return TEX.get(k);
    const t = TL.load("textures/pbr/" + k + "_1k.jpg");
    t.wrapS = t.wrapT = THREE.RepeatWrapping; try { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch(e){}
    TEX.set(k, t); return t;
  }
  const lite = () => !!window.__LITE_LV;   // スマホ（軽い表示）では細かい部品を減らす
  const rnd = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const U = { uNight: { value: 0 } };
  let nightBound = false;
  function bindNight(){ if(nightBound) return; try { if(typeof Env !== "undefined" && Env.NIGHT_U){ U.uNight = Env.NIGHT_U; nightBound = true; } } catch(e){} }

  // ---- 材質の共通の書き換え（空の見える割合・夜の照明・床などの細部） ----
  const FLOOR = `
    vec2 st = kPos.xz / uTile;
    vec2 sq = floor(st); vec2 g = fract(st) - .5; vec2 dist = .5 - abs(g);
    vec2 wd = min(fwidth(st), vec2(.28));
    float t = fract(52.982 * fract(dot(sq, vec2(.06711, .5306))));
    vec2 grout = 1. - smoothstep(vec2(.004) - wd * .5, vec2(.011) + wd * .5, dist);
    vec2 bevel = (1. - smoothstep(vec2(.002), vec2(.022) + wd * .45, dist)) * (1. - smoothstep(vec2(.024), vec2(.097), wd));
    float groove = max(grout.x, grout.y);
    float big = texture2D(kNoise, kPos.xz * .043).g, fine = texture2D(kNoise, kPos.xz * .41).g;
    float edgeDirt = kEdge;
    diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .35);
    diffuseColor.rgb *= (.95 + .07 * t) * (.92 + .2 * (fine - .5)) * mix(.9, 1.08, smoothstep(.3, .7, big));
    diffuseColor.rgb *= 1. - .28 * edgeDirt;
    diffuseColor.rgb *= 1. - .62 * groove;
    roughnessFactor = clamp(roughnessFactor - .08 + .1 * t + .3 * groove + .2 * (1. - big), .3, .96);
    vec3 slope = vec3(sign(g.x) * bevel.x, 0., sign(g.y) * bevel.y);
    normal = normalize(normal + (kAx * slope.x + kAz * slope.z) * .2);
  `;
  // 点字ブロック（30cm 角に 5×5 の突起。内方線のある所は線状の突起）
  const TACTILE = `
    vec2 st = kPos.xz / .3; vec2 sq = floor(st); vec2 g = fract(st) - .5;
    vec2 dot5 = fract(g * 5. + .5) - .5;
    float r = length(dot5) * .3 / 5.;   // m
    float bump = 1. - smoothstep(.0105, .0135, r);
    vec2 dir = r > .0001 ? dot5 / max(length(dot5), 1e-4) : vec2(0.);
    float ring = smoothstep(.009, .0125, r) * (1. - smoothstep(.0125, .015, r));
    vec2 tile = .5 - abs(g); float seam = 1. - smoothstep(.006, .014, min(tile.x, tile.y));
    float t = fract(52.982 * fract(dot(sq, vec2(.06711, .5306))));
    float big = texture2D(kNoise, kPos.xz * .07).g;
    diffuseColor.rgb *= (.9 + .14 * t) * (1. - .35 * seam) * (1. + .1 * bump) * mix(.9, 1.04, big) * (1. - .22 * kEdge);
    roughnessFactor = clamp(roughnessFactor + .12 * seam - .08 * bump, .3, .95);
    normal = normalize(normal + (kAx * dir.x + kAz * dir.y) * ring * .9);
  `;
  // 金属・塗装の汚れ（下ほど汚れ、まだらの錆・くすみ）
  const AGED = `
    vec3 an = abs(normalize(kNrm));
    vec2 up = an.y > .62 ? kPos.xz : vec2(an.x > .7 ? kPos.z : kPos.x, kPos.y);
    float fine = texture2D(kNoise, up * .78).g, stains = texture2D(kNoise, up * vec2(.21, .094)).g;
    float baseGrime = 1. - smoothstep(.02, .6, kPos.y - kBase);
    diffuseColor.rgb *= clamp(.9 + (fine - .5) * .22 + (stains - .5) * .3, .72, 1.12);
    diffuseColor.rgb *= 1. - baseGrime * .3;
    roughnessFactor = clamp(roughnessFactor + .18 * (stains - .4), .06, .98);
  `;
  const PATCHED = new WeakSet();
  function patch(m, finish){
    if(PATCHED.has(m)) return m; PATCHED.add(m); bindNight();
    m.userData.finish = finish || "";
    const f = m.userData.finish;
    m.extensions = Object.assign(m.extensions || {}, { derivatives: true });
    m.customProgramCacheKey = () => "stakit-" + f + "-" + (m.map ? 1 : 0) + (m.normalMap ? 1 : 0) + (m.emissiveMap ? 1 : 0) + (m.transparent ? 1 : 0);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = U.uNight; sh.uniforms.kNoise = { value: pbr("concrete_floor", "rough") }; sh.uniforms.uTile = { value: new THREE.Vector2(m.userData.tile || .3, m.userData.tileZ || m.userData.tile || .3) };
      sh.uniforms.kBase = { value: m.userData.base || 0 };
      sh.vertexShader = "attribute float aSky; attribute float aEdge; varying float vSky; varying float kEdge; varying vec3 kPos; varying vec3 kNrm; varying vec3 kAx; varying vec3 kAz;\n" + sh.vertexShader
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n vSky = aSky; kEdge = aEdge; kPos = position; kNrm = normal; kAx = normalize(mat3(modelViewMatrix) * vec3(1., 0., 0.)); kAz = normalize(mat3(modelViewMatrix) * vec3(0., 0., 1.));");
      let extra = "";
      if(f === "floor" || f === "edge") extra = FLOOR; else if(f === "tactile") extra = TACTILE; else if(f === "aged") extra = AGED;
      if(f === "in0") sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );", "getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight ); directLight.color = vec3(0.);"));
      if(f === "in") sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("directionalLightShadow.shadowBias", "directionalLightShadow.shadowBias * .03"));
      sh.fragmentShader = "uniform float uNight; uniform sampler2D kNoise; uniform vec2 uTile; uniform float kBase; varying float vSky; varying float kEdge; varying vec3 kPos; varying vec3 kNrm; varying vec3 kAx; varying vec3 kAz;\n" + sh.fragmentShader
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + extra)
        .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
          float kv = clamp(vSky, 0., 1.);
          irradiance *= mix(.16, 1., kv);
          #if defined( RE_IndirectSpecular )
            iblIrradiance *= mix(.16, 1., kv); radiance *= mix(.22, 1., kv);
          #endif
          irradiance += vec3(1., .97, .9) * (1. - kv) * (.45 + 2.2 * uNight);   // 上屋・天井の照明（昼も点いている。夜は主な光）
        `);
    };
    return m;
  }
  const MATS = new Map();
  function paint(color, rough = .65, metal = .1, emis = 0, finish = ""){
    const k = [color, rough, metal, emis, finish].join("/"); if(MATS.has(k)) return MATS.get(k);
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: emis ? color : 0x000000, emissiveIntensity: emis || 1 });
    patch(m, finish); MATS.set(k, m); return m;
  }
  // 写真の質感（床・屋根の波板）
  function surface(name, tone, rough, nrm, finish, scale){
    const k = "s/" + [name, tone, rough, nrm, finish, scale].join("/"); if(MATS.has(k)) return MATS.get(k);
    const m = new THREE.MeshStandardMaterial({ color: tone, roughness: rough, metalness: 0, map: pbr(name, "diff"), roughnessMap: pbr(name, "rough"), normalMap: pbr(name, "nor"), normalScale: new THREE.Vector2(nrm, nrm) });
    m.userData.kuv = scale || 2; patch(m, finish); MATS.set(k, m); return m;
  }
  // 文字・絵の板（キャンバス）。glow は自発光の強さ（看板の照明）
  const LBL = new Map();
  function label(w, h, draw, glow = 0, key){
    if(key && LBL.has(key)) return LBL.get(key);
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); try { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch(e){}
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: .5, metalness: 0, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? t : null, emissiveIntensity: glow || 1 });
    patch(m, "label"); if(key) LBL.set(key, m); return m;
  }
  // 見えなくなった駅の看板の絵を捨てる（pre で始まる名前の物だけ。また近づけば作り直す）
  function holdLabels(g, pre){ const M = new Set(); g.traverse(o => { if(o.isMesh && o.material && o.material.map) M.add(o.material); }); for(const [k, m] of LBL) if(k.startsWith(pre) && M.has(m)) m.userData.used = (m.userData.used || 0) + 1; }   // 使っている数を数える（「出口」などは隣の駅と共用）
  function freeLabels(g, pre){ const M = new Set(); g.traverse(o => { if(o.isMesh && o.material && o.material.map) M.add(o.material); }); for(const [k, m] of LBL) if(k.startsWith(pre) && M.has(m)){ if(--m.userData.used > 0) continue; m.map.dispose(); m.dispose(); LBL.delete(k); } }
  // 既にある絵（CanvasTexture）を使う板の材質
  const TM = new Map();
  function texMat(t, glow = 0){ const k = t.uuid + "/" + glow; if(TM.has(k)) return TM.get(k); t.encoding = THREE.LinearEncoding; t.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: .45, metalness: 0, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? t : null, emissiveIntensity: glow || 1 }); patch(m, "label"); TM.set(k, m); return m; }
  const glass = () => MATS.get("glass") || (() => { const m = new THREE.MeshStandardMaterial({ color: 0x9dc3c7, transparent: true, depthWrite: false, opacity: .12, roughness: .08, metalness: .3 }); patch(m, "glass"); m.userData.noCast = true; MATS.set("glass", m); return m; })();

  // ---- キット（部品を集めて、材質ごとに 1 つの形にまとめる） ----
  const T_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), T_PLANE = new THREE.PlaneGeometry(1, 1).toNonIndexed(), T_BALL = new THREE.SphereGeometry(1, 10, 7).toNonIndexed();
  const T_CYL = new Map(); const cylT = (s) => T_CYL.get(s) || (T_CYL.set(s, new THREE.CylinderGeometry(1, 1, 1, s).toNonIndexed()), T_CYL.get(s));
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _Y = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
  /* v307: 空の見える割合（skyAt）を頂点ごとに全部の屋根で調べていた（岡山駅では 1 回で 1 分以上止まっていた）。
     屋根ごとに「この範囲の外なら必ず飛ばす」範囲（地図の上の四角）を先に求め、32m の升目に入れておく。頂点ではその升目の屋根だけを、元の順番のまま調べる。
     飛ばす屋根は元の式でも必ず飛ばされる物だけなので、結果は今までと同じ。屋根が高さで傾いて置かれている時は今まで通り全部を調べる */
  /* v350: 下の計算（SkyCore）は外の物を使わない。同じ文字列を裏側（Worker）にも渡して、画面を止めずに同じ値を求める */
  const SkyCore = function(){
  const SKY_C = 32;
  function skyPrep(K){
    const R = K.roofs, n = R.length; if(K._skyN === n) return K._sky;
    const cells = new Map(); let all = false;
    for(let i = 0; i < n && !all; i++){ const r = R[i], hx = (r.x1 - r.x0) / 2 + 40.01, hz = (r.z1 - r.z0) / 2 + 40.01, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
      let x0, x1, z0, z1;
      if(!r.inv){ x0 = cx - hx; x1 = cx + hx; z0 = cz - hz; z1 = cz + hz; }
      else { const e = r.inv.elements;
        if(Math.abs(e[4]) > 1e-12 || Math.abs(e[6]) > 1e-12 || e[3] !== 0 || e[7] !== 0 || e[11] !== 0 || e[15] !== 1){ all = true; break; }
        // 地図の (x,z) → 屋根の (px,pz) は 2 次元の一次の写し。四角の 4 つの角を逆に写して、その外側の四角をとる
        const a = e[0], b = e[8], c = e[2], d = e[10], det = a * d - b * c; if(!(Math.abs(det) > 1e-12)){ all = true; break; }
        x0 = z0 = Infinity; x1 = z1 = -Infinity;
        for(const [qx, qz] of [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx - hx, cz + hz], [cx + hx, cz + hz]]){ const ux = qx - e[12], uz = qz - e[14], wx = (d * ux - b * uz) / det, wz = (a * uz - c * ux) / det;
          if(wx < x0) x0 = wx; if(wx > x1) x1 = wx; if(wz < z0) z0 = wz; if(wz > z1) z1 = wz; }
        x0 -= 0.05; z0 -= 0.05; x1 += 0.05; z1 += 0.05; }
      if(!(x1 - x0 < 1e5 && z1 - z0 < 1e5)){ all = true; break; }
      for(let gx = Math.floor(x0 / SKY_C); gx <= Math.floor(x1 / SKY_C); gx++) for(let gz = Math.floor(z0 / SKY_C); gz <= Math.floor(z1 / SKY_C); gz++){ const k = gx * 1000003 + gz; let a = cells.get(k); if(!a) cells.set(k, a = []); a.push(r); } }
    K._skyN = n; K._sky = all ? null : cells; K._skyAll = all; K._skyMemo = { k: new Uint8Array(SKY_MM + 1), x: new Float64Array(SKY_MM + 1), y: new Float64Array(SKY_MM + 1), z: new Float64Array(SKY_MM + 1), o: new Float64Array(SKY_MM + 1) }; return K._sky; }
  const SKY_MM = 65535, SKY_F = new Float64Array(1), SKY_U = new Uint32Array(SKY_F.buffer);
  function SKY_HI(v){ SKY_F[0] = v; return SKY_U[0] ^ SKY_U[1]; }
  const SKY_NONE = [];
  function skyCand(K, x, z){ const cells = skyPrep(K); if(!cells) return K.roofs; return cells.get(Math.floor(x / SKY_C) * 1000003 + Math.floor(z / SKY_C)) || SKY_NONE; }
  function skyAt(K, x, y, z, ny){ let occ = 0;
        // v307: 同じ点（箱の角は 3 面 × 2 枚の三角で何度も出る）は、前に求めた値をそのまま使う。値は点の位置と屋根だけで決まる
        skyPrep(K); const C = K._skyMemo, hh = ((Math.imul(SKY_HI(x), 73856093) ^ Math.imul(SKY_HI(y), 19349663) ^ Math.imul(SKY_HI(z), 83492791)) >>> 0) & SKY_MM;
        if(C.k[hh] && C.x[hh] === x && C.y[hh] === y && C.z[hh] === z) occ = C.o[hh];
        else { const RL = skyCand(K, x, z);
        for(const r of RL){ let px = x, py = y, pz = z; if(r.inv){ const e = r.inv.elements, w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); px = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; py = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; pz = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w; }
          if(Math.abs(px - (r.x0 + r.x1) / 2) > (r.x1 - r.x0) / 2 + 40 || Math.abs(pz - (r.z0 + r.z1) / 2) > (r.z1 - r.z0) / 2 + 40) continue;
          const h = r.y - py; if(h < 0.02) continue;
          const f = (a, b) => { const A = a / h, B = b / h, sa = Math.sqrt(1 + A * A), sb = Math.sqrt(1 + B * B); return (A / sa * Math.atan(B / sa) + B / sb * Math.atan(A / sb)) / (2 * Math.PI); };
          const F = f(r.x1 - px, r.z1 - pz) - f(r.x0 - px, r.z1 - pz) - f(r.x1 - px, r.z0 - pz) + f(r.x0 - px, r.z0 - pz);
          occ += Math.max(0, F); if(occ >= 1) break; }   // v307: 足す値は 0 以上なので、1 を超えたら後の屋根を見ても結果（下で 1 に切る）は同じ
        occ = Math.min(1, occ); C.k[hh] = 1; C.x[hh] = x; C.y[hh] = y; C.z[hh] = z; C.o[hh] = occ; }
        // 横・下向きの面は、屋根より地面・まわりを見ている分だけ陰りを弱く
        const k = 0.55 + 0.45 * Math.abs(ny);
        return Math.max(0.04, 1 - occ * k * 1.08); }
  /* 頂点の並び i0〜i1 をまとめて求める（sq: その刻みごとに同じ値を使う） */
  function range(K, P, N, i0, i1, sq){ const o = new Float32Array(i1 - i0), sc = sq ? new Map() : null;
    for(let i = i0; i < i1; i++){ const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ny = N[i * 3 + 1];
      if(sc){ const key = Math.round(x / sq) + "," + Math.round(z / sq) + "," + Math.round(y * 2) + (ny > 0.5 ? "u" : "s"); let v = sc.get(key); if(v === undefined){ v = skyAt(K, x, y, z, ny); sc.set(key, v); } o[i - i0] = v; }
      else o[i - i0] = skyAt(K, x, y, z, ny); }
    return o; }
  return { skyAt, range };
  };
  const Sky = SkyCore();
  /* v312: 空の見える割合を後で求める仕組み。deferSky(fn) の中で作った Kit の分を SKY_JOBS に積み、skyStep(ms) で ms ずつ求める。全部終わったら true */
  let SKY_DEFER = false; const SKY_JOBS = [];
  function deferSky(fn){ SKY_DEFER = true; try { return fn(); } finally { SKY_DEFER = false; } }
  /* v356: 岡山駅の陰りの値を先に計算したファイル（data/station_sky.bin。tools/work/prep/run.sh で作る）。
     形（頂点の位置・向き）と屋根の並びから作った印が同じ時だけ使う。形が変わって印が合わない時は、今まで通りここで計算する。値は 255 段に丸めてある。印が合わない分だけ、下の裏側（Worker）か skyStep で求める */
  let SKY_BAKE = null; const SKY_LOG = { hit: 0, miss: 0, dump: null };
  function skyKey(j){ let a = 0x811c9dc5 | 0, b = 0x1b873593 | 0; const mix = (u) => { for(let i = 0; i < u.length; i++){ a = Math.imul(a ^ u[i], 0x01000193); b = Math.imul(b ^ u[i], 0x5bd1e995); a ^= a >>> 15; b = (b << 13) | (b >>> 19); } };
    const w = (f) => new Uint32Array(f.buffer, f.byteOffset, f.length), R = []; for(const r of j.K.roofs) R.push(r.x0, r.x1, r.z0, r.z1, r.y, ...(r.inv ? r.inv.elements : [0]));
    if(!SKY_LOG.src){ const s = SkyCore.toString(); SKY_LOG.src = Uint32Array.from(s, (_, i) => s.charCodeAt(i)); } mix(SKY_LOG.src);   // 計算の式を変えた時も、古い値を使わない
    mix(w(Float32Array.from(R))); mix(w(j.P)); mix(w(j.N)); return (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36) + "-" + j.n + "-" + (j.sq || 0); }
  // buf: [見出しの長さ(4)] [見出し JSON: {印: 始まりの位置}] [値 0〜255 …]
  function skyBake(buf){ const n = new DataView(buf).getUint32(0, true), ix = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); SKY_BAKE = { ix, v: new Uint8Array(buf, 4 + n) }; }
  /* 積んだ仕事を、先に計算した値で済ませる（済んだ分は SKY_JOBS から外す）。合わない分は裏側へ送る */
  function skyTake(ms){ if(!(SKY_BAKE || SKY_LOG.dump)) return true; const t0 = performance.now();
    for(let q = 0; q < SKY_JOBS.length; q++){ const j = SKY_JOBS[q]; if(j.key || j.away || j.i) continue; if(performance.now() - t0 > ms) return false;
      j.key = skyKey(j); const o = SKY_BAKE && !SKY_LOG.dump ? SKY_BAKE.ix[j.key] : undefined;
      if(o !== undefined && o + j.n <= SKY_BAKE.v.length){ const v = SKY_BAKE.v, SK = j.SK; for(let i = 0; i < j.n; i++) SK[i] = v[o + i] / 255; SKY_LOG.hit++; const a = j.g && j.g.getAttribute("aSky"); if(a) a.needsUpdate = true; SKY_JOBS.splice(q--, 1); }
      else { SKY_LOG.miss++; if(!SKY_LOG.dump) swSend(j); } }
    return true; }
  /* v350: 積んだ仕事を裏側（Worker、1〜3 個）で求める。屋根の数が後で変わった・裏側が使えない・失敗した時は、今まで通り skyStep が求める */
  const SW = { on: !/[?&]skyworker=0/.test(location.search) && typeof Worker === "function" && (navigator.hardwareConcurrency || 1) >= 4, list: [], next: 0, id: 0, wait: new Map(), url: null, n: 0 };
  function swStop(bad){ if(bad){ SW.on = false; for(const j of SKY_JOBS) if(j.left) j.left = 0; } for(const w of SW.list) w.terminate(); SW.list = []; SW.wait.clear(); if(SW.url){ URL.revokeObjectURL(SW.url); SW.url = null; } }
  function swSend(j){
    if(!SW.on || j.n < 1) return;
    try {
      if(!SW.list.length){ SW.url = URL.createObjectURL(new Blob(["const S=(" + SkyCore.toString() + ")(),R=new Map();onmessage=e=>{const d=e.data;if(d.roofs)R.set(d.rk,{roofs:d.roofs});const o=S.range(R.get(d.rk),d.P,d.N,0,d.N.length/3,d.sq);postMessage({id:d.id,o},[o.buffer]);};"], { type: "text/javascript" }));
        for(let i = Math.min(3, (navigator.hardwareConcurrency || 4) - 2); i > 0; i--){ const w = new Worker(SW.url); w.rk = new Map(); w.onerror = (e) => { console.warn("sky worker", e.message); swStop(true); };
          w.onmessage = (e) => { const q = SW.wait.get(e.data.id); if(!q) return; SW.wait.delete(e.data.id); if(!q.j.away) return; q.j.SK.set(e.data.o, q.i0); q.j.left--; if(SKY_JOBS.every(j => j.away && !j.left)) skyStep(0); }; SW.list.push(w); } }
      const step = j.sq ? j.n : 24000; j.rn = j.K.roofs.length; j.left = 0; SW.n++;
      for(let i0 = 0; i0 < j.n; i0 += step){ const i1 = Math.min(j.n, i0 + step), w = SW.list[SW.next++ % SW.list.length], P = j.P.slice(i0 * 3, i1 * 3), N = j.N.slice(i0 * 3, i1 * 3), id = ++SW.id, m = { id, P, N, sq: j.sq || 0 };
        let r = w.rk.get(j.K); if(!r || r.n !== j.rn){ r = { n: j.rn, k: id }; w.rk.set(j.K, r); m.roofs = j.K.roofs.map(q => ({ x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, y: q.y, inv: q.inv ? { elements: Array.from(q.inv.elements) } : null })); }
        m.rk = r.k; j.left++; SW.wait.set(id, { j, i0 }); w.postMessage(m, [P.buffer, N.buffer]); }
      j.away = true;
    } catch(e){ console.warn("sky worker", e); swStop(true); } }
  const skyAway = () => SW.on && SKY_JOBS.length > 0 && SKY_JOBS.every(j => j.away);
  function skyStep(ms){ const t0 = performance.now();
    if(!skyTake(ms)) return false;
    while(SKY_JOBS.length){ const j = SKY_JOBS[0];
      if(SW.on && j.away && j.K.roofs.length === j.rn){ if(j.left) return false; const a = j.g && j.g.getAttribute("aSky"); if(a) a.needsUpdate = true; SKY_JOBS.shift(); continue; }
      if(j.away){ j.away = false; j.i = 0; }   // 裏側の分は使わない
      const K = j.K, P = j.P, N = j.N, SK = j.SK, sc = j.sc, sq = j.sq;
      for(; j.i < j.n; j.i++){ if((j.i & 127) === 0 && performance.now() - t0 > ms) return false;
        const i = j.i, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ny = N[i * 3 + 1];
        if(sc){ const key = Math.round(x / sq) + "," + Math.round(z / sq) + "," + Math.round(y * 2) + (ny > 0.5 ? "u" : "s"); let v = sc.get(key); if(v === undefined){ v = K.skyAt(x, y, z, ny); sc.set(key, v); } SK[i] = v; }
        else SK[i] = K.skyAt(x, y, z, ny); }
      const a = j.g && j.g.getAttribute("aSky"); if(a) a.needsUpdate = true; if(SKY_LOG.dump) SKY_LOG.dump(j); SKY_JOBS.shift(); if(performance.now() - t0 > ms && SKY_JOBS.length) return false; }
    if(SW.list.length) swStop(false);
    return true; }
  function Kit(){
    const parts = new Map();
    const root = { M: new THREE.Matrix4(), K: null };
    const K = {
      root, blocks: [], roofs: [],
      put(mat, geo, local, F){ const M = (F || root).M.clone().multiply(local); if(!parts.has(mat)) parts.set(mat, []); parts.get(mat).push({ geo: geo.index ? geo.toNonIndexed() : geo, M }); },
      // 任意の四角（p0..p3 は反時計回りに見える側が表）。帯・縁の面などの続いた形に使う
      quad(F, mat, p0, p1, p2, p3){ if(!parts.has(mat)) parts.set(mat, []); parts.get(mat).push({ raw: [...p0, ...p1, ...p2, ...p0, ...p2, ...p3], M: (F || root).M }); },
      group(F, x, y, z, ry = 0){ const M = (F || root).M.clone().multiply(_m.makeRotationY(ry).setPosition(x, y, z)); return { M }; },
      box(F, mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0){ if(!(w > 0 && h > 0 && d > 0)) return; _e.set(rx, ry, rz); _q.setFromEuler(_e); K.put(mat, T_BOX, new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(w, h, d)), F); },
      sheet(F, mat, x, y, z, w, h, ry = 0, rx = 0, rz = 0){ _e.set(rx, ry, rz, "YXZ"); _q.setFromEuler(_e); K.put(mat, T_PLANE, new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(w, h, 1)), F); },
      rod(F, mat, x1, y1, z1, x2, y2, z2, r, sides = 8, sx = 1){ _d.set(x2 - x1, y2 - y1, z2 - z1); const L = _d.length(); if(L < 1e-5) return; _q.setFromUnitVectors(_Y, _d.normalize());
        K.put(mat, cylT(sides), new THREE.Matrix4().compose(_p.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2), _q, _s.set(r * sx, L, r)), F); },
      ball(F, mat, x, y, z, rx, ry, rz){ K.put(mat, T_BALL, new THREE.Matrix4().compose(_p.set(x, y, z), _q.identity(), _s.set(rx, ry, rz)), F); },
      geo(F, mat, g, x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1){ _e.set(0, ry, 0); _q.setFromEuler(_e); K.put(mat, g, new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)), F); },
      block(F, x, z, w, d){ const p = new THREE.Vector3(x, 0, z).applyMatrix4((F || root).M); const ax = new THREE.Vector3(1, 0, 0).transformDirection((F || root).M); K.blocks.push({ x: p.x, z: p.z, ax: ax.x, az: ax.z, w: w / 2, d: d / 2 }); },
      // 空の見える割合（屋根: {x0,x1,z0,z1,y} キットの座標）
      skyAt(x, y, z, ny){ return Sky.skyAt(K, x, y, z, ny); },
      build(parent,opt={}){const it=K.buildSteps(parent,opt,SKY_DEFER);let q;do{q=it.next();}while(!q.done);return q.value;},
      *buildSteps(parent,opt={},defer=SKY_DEFER){
        const out = [];
        for(const [mat, list] of parts){
          let n = 0; for(const it of list) n += it.raw ? 6 : it.geo.attributes.position.count;
          const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), SK = new Float32Array(n), ED = new Float32Array(n);
          const nm = new THREE.Matrix3(), v = new THREE.Vector3(); let o = 0;
          const kuv = mat.userData.kuv;
          let partIndex=0;for(const it of list){
            if((partIndex++&31)===0)yield "駅の設備を準備中…";
            if(it.raw){ const r = it.raw, a = new THREE.Vector3(), b = new THREE.Vector3(), cc = new THREE.Vector3();
              for(let t = 0; t < 6; t += 3){ a.fromArray(r, t * 3).applyMatrix4(it.M); b.fromArray(r, t * 3 + 3).applyMatrix4(it.M); cc.fromArray(r, t * 3 + 6).applyMatrix4(it.M);
                const nn = new THREE.Vector3().subVectors(cc, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
                for(const q of [a, b, cc]){ P[o * 3] = q.x; P[o * 3 + 1] = q.y; P[o * 3 + 2] = q.z; N[o * 3] = nn.x; N[o * 3 + 1] = nn.y; N[o * 3 + 2] = nn.z; o++; } }
              continue; }
            const g = it.geo, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, c = pa.count; nm.getNormalMatrix(it.M);
            for(let i = 0; i < c; i++){ if((i&2047)===0)yield "駅の設備を準備中…";v.fromBufferAttribute(pa, i).applyMatrix4(it.M); P[(o + i) * 3] = v.x; P[(o + i) * 3 + 1] = v.y; P[(o + i) * 3 + 2] = v.z;
              v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N[(o + i) * 3] = v.x; N[(o + i) * 3 + 1] = v.y; N[(o + i) * 3 + 2] = v.z;
              if(ua){ UV[(o + i) * 2] = ua.getX(i); UV[(o + i) * 2 + 1] = ua.getY(i); } }
            o += c; }
          if(kuv){ for(let i = 0; i < n; i++){ if((i&2047)===0)yield "駅の設備を準備中…";const nx = Math.abs(N[i * 3]), ny = Math.abs(N[i * 3 + 1]), x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
            if(ny > 0.5){ UV[i * 2] = x / kuv; UV[i * 2 + 1] = z / kuv; } else if(nx > 0.5){ UV[i * 2] = z / kuv; UV[i * 2 + 1] = y / kuv; } else { UV[i * 2] = x / kuv; UV[i * 2 + 1] = y / kuv; } } }
          const sq = opt.skyQ, sc = sq ? new Map() : null;   // v185: 線路は 1m ごとに同じ値を使う（頂点が多い）
          // v312: 読み込み画面の間に作る時（SKY_DEFER）は、空の見える割合を後で skyStep が少しずつ求める（求め方と値は同じ）
          const job = defer && K.roofs.length ? { K, P, N, SK, n, sc, sq, i: 0, g: null } : null;
          for(let i = 0; i < n; i++){ if((i&1023)===0)yield "駅の設備を準備中…";const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ny = N[i * 3 + 1];
            if(job) SK[i] = 1;
            else if(!K.roofs.length) SK[i] = 1;
            else if(sc){ const key = Math.round(x / sq) + "," + Math.round(z / sq) + "," + Math.round(y * 2) + (ny > 0.5 ? "u" : "s"); let v = sc.get(key); if(v === undefined){ v = K.skyAt(x, y, z, ny); sc.set(key, v); } SK[i] = v; }
            else SK[i] = K.skyAt(x, y, z, ny);
            ED[i] = opt.edge ? opt.edge(x, y, z) : 0; }
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.BufferAttribute(UV, 2));
          g.setAttribute("aSky", new THREE.BufferAttribute(SK, 1)); g.setAttribute("aEdge", new THREE.BufferAttribute(ED, 1));
          if(job){ job.g = g; SKY_JOBS.push(job); if(!SKY_BAKE) swSend(job); }
          if(mat.normalMap) try { g.computeTangents && 0; } catch(e){}
          const me = new THREE.Mesh(g, mat); me.name = opt.name || "stakit"; me.receiveShadow = opt.recv !== false; me.castShadow = opt.cast !== false && !mat.userData.noCast && !mat.transparent && mat.userData.finish !== "label" && !(mat.emissive && mat.emissive.getHex() && mat.emissiveIntensity > 0.3);
          if(mat.transparent) me.renderOrder = 2;
          parent.add(me); out.push(me); yield "駅の設備を準備中…"; }
        parts.clear(); return out; }
    };
    root.K = K; return K;
  }

  // ---- 部品 ----
  const C = {};   // 共通の色
  function cols(){ if(C.ok) return C; C.ok = true;
    C.steel = paint(0x575b59, .55, .53, 0, "aged"); C.metal = paint(0x989c9a, .34, .72); C.silver = paint(0xb2b8b7, .28, .7); C.trim = paint(0x494d4e, .49, .46);
    C.rubber = paint(0x282928, .6, .12); C.dark = paint(0x1f2424, .4, .18); C.cream = paint(0xc9c8bc, .6, .22, 0, "aged"); C.web = paint(0xb4b5ab, .66, .3, 0, "aged");
    C.iron = paint(0x77766b, .63, .42, 0, "aged"); C.galv = paint(0x8c9190, .37, .69); C.oxide = paint(0x68503f, .89, .24); C.milk = paint(0xe0e3dd, .53, .02);
    C.tube = paint(0xeef8ff, .29, .07, 3.2); C.chalk = paint(0xe2e1d8, .37, .25); C.white = paint(0xf2f2ee, .5, 0); C.offwhite = paint(0xdddacb, .7, 0);
    C.concrete = surface("concrete_floor", 0x8d929a, .92, .8, "", 2.2);
    C.deck = surface("concrete_floor", 0xdcdfe1, .72, .5, "floor", 3.5); C.deck.userData.tile = .3; C.deck.userData.tileZ = .6;
    C.edge = surface("concrete_floor_worn_001", 0xfbf8ef, .8, .7, "edge", 2.3); C.edge.userData.tile = .45;
    C.tactile = paint(0xe9b31f, .52, .06, 0, "tactile");
    C.roof = surface("corrugated_iron", 0x9a9d94, .7, 1, "", 1.6); C.roof.metalness = .24;
    C.navy = paint(0x24364f, .5, .3); C.blueJR = paint(0x0a62b4, .45, .2);
    return C; }

  /* ホームの床（キットの座標: x = 横、z = 線路に沿って、y = 上）。縁は関数 a(z)・b(z) に沿って途切れなく続く
     o: {z0, z1, a(z), b(z) 左右の縁の x, y 床の高さ, trackA, trackB 線路側か, fenceA/fenceB 柵, step 区切り(m)} */
  function platform(K, F, o){
    const c = cols(), y = o.y, st = o.step || 1, yb = o.yb ?? y - 1.0;
    const HO = o.holes || [];
    let zs = []; for(let z = o.z0; z < o.z1 - 1e-6; z += st) zs.push(z); zs.push(o.z1); for(const h of HO) zs.push(h.z0, h.z1); zs = [...new Set(zs.filter(z => z >= o.z0 && z <= o.z1).map(z => Math.round(z * 1000) / 1000))].sort((a, b) => a - b);
    const cut = (zm, a, b) => { let out = [[a, b]]; for(const h of HO){ if(zm <= h.z0 || zm >= h.z1) continue; const nx = []; for(const [p, q] of out){ if(q <= h.x0 || p >= h.x1){ nx.push([p, q]); continue; } if(p < h.x0) nx.push([p, h.x0]); if(q > h.x1) nx.push([h.x1, q]); } out = nx; } return out; };
    // 帯: [x0(z), x1(z), 材質, 高さ]
    const A = o.a, B = o.b, bands = [];
    const L = (d) => (z) => A(z) + d, R = (d) => (z) => B(z) - d;
    let inA = (z) => A(z), inB = (z) => B(z);
    if(o.trackA){ bands.push([L(0), L(0.35), c.edge, 0.004], [L(0.35), L(0.8), c.deck, 0], [L(0.8), L(1.1), c.tactile, 0.006]); inA = L(1.1); }
    if(o.trackB){ bands.push([R(0.35), R(0), c.edge, 0.004], [R(0.8), R(0.35), c.deck, 0], [R(1.1), R(0.8), c.tactile, 0.006]); inB = R(1.1); }
    bands.push([inA, inB, c.deck, 0]);
    if(o.ends) for(const [zE, s] of [[o.z0, -1], [o.z1, 1]]){ const a = A(zE), b = B(zE); if(s > 0) K.quad(F, c.concrete, [a, yb, zE], [b, yb, zE], [b, y, zE], [a, y, zE]); else K.quad(F, c.concrete, [b, yb, zE], [a, yb, zE], [a, y, zE], [b, y, zE]); }
    for(let i = 0; i + 1 < zs.length; i++){ const z0 = zs[i], z1 = zs[i + 1];
      for(const [f0, f1, m, h] of bands){ const yy = y + h, a0 = f0(z0), a1 = f0(z1), b0 = f1(z0), b1 = f1(z1);
        const pcs = cut((z0 + z1) / 2, Math.min(a0, a1), Math.max(b0, b1));
        if(pcs.length !== 1 || pcs[0][0] > Math.min(a0, a1) + 1e-6 || pcs[0][1] < Math.max(b0, b1) - 1e-6){ for(const [p, q] of pcs){ const pa = Math.max(p, Math.min(a0, a1)), qb = Math.min(q, Math.max(b0, b1)); if(qb - pa > 0.01) K.quad(F, m, [pa, yy, z0], [pa, yy, z1], [qb, yy, z1], [qb, yy, z0]); } continue; }
        K.quad(F, m, [a0, yy, z0], [a1, yy, z1], [b1, yy, z1], [b0, yy, z0]);
        if(h > 0){ K.quad(F, m, [a0, y, z0], [a1, y, z1], [a1, yy, z1], [a0, yy, z0]); K.quad(F, m, [b1, y, z1], [b0, y, z0], [b0, yy, z0], [b1, yy, z1]); } }
      if(o.under){ const p = o.trackA ? 0.3 : 0, q = o.trackB ? 0.3 : 0; for(const [e0, e1] of cut((z0 + z1) / 2, -1e9, 1e9)){ const L = (v, z) => Math.max(e0, Math.min(e1, v)), a0 = L(A(z0) + p), a1 = L(A(z1) + p), b0 = L(B(z0) - q), b1 = L(B(z1) - q); if(b0 - a0 > 0.01 || b1 - a1 > 0.01) K.quad(F, c.concrete, [a0, yb, z0], [b0, yb, z0], [b1, yb, z1], [a1, yb, z1]); } }   // 床の裏（高架のホームは下から見ると透けていた）
      for(const [t, f, s] of [[o.trackA, A, 1], [o.trackB, B, -1]]){ const x0 = f(z0), x1 = f(z1);
        // 側面（外向き）。線路側は縁が 0.3m 張り出し、その下は引っ込んだ壁（退避の空間）
        const face = (xa, xb, ya, yb2, m) => s < 0 ? K.quad(F, m, [xb, ya, z1], [xa, ya, z0], [xa, yb2, z0], [xb, yb2, z1]) : K.quad(F, m, [xa, ya, z0], [xb, ya, z1], [xb, yb2, z1], [xa, yb2, z0]);
        if(t){ face(x0, x1, y - 0.2, y, c.edge); const r0 = x0 + s * 0.3, r1 = x1 + s * 0.3; face(r0, r1, yb, y - 0.2, c.concrete);
          if(s > 0) K.quad(F, c.concrete, [x0, y - 0.2, z0], [x1, y - 0.2, z1], [r1, y - 0.2, z1], [r0, y - 0.2, z0]); else K.quad(F, c.concrete, [x1, y - 0.2, z1], [x0, y - 0.2, z0], [r0, y - 0.2, z0], [r1, y - 0.2, z1]);
          const w0 = x0 + s * 0.4, w1 = x1 + s * 0.4, v0 = x0 + s * 0.5, v1 = x1 + s * 0.5;   // 白線
          K.quad(F, c.white, [s > 0 ? w0 : v0, y + 0.0015, z0], [s > 0 ? w1 : v1, y + 0.0015, z1], [s > 0 ? v1 : w1, y + 0.0015, z1], [s > 0 ? v0 : w0, y + 0.0015, z0]); }
        else face(x0, x1, yb, y, c.concrete); }
      // 柵（線路の無い側）
      for(const [fe, f, s] of [[o.fenceA, A, 1], [o.fenceB, B, -1]]) if(fe){ const x0 = f(z0) + s * 0.1, x1 = f(z1) + s * 0.1;
        K.quad(F, c.galv, [x0, y + 1.12, z0], [x1, y + 1.12, z1], [x1, y + 1.16, z1], [x0, y + 1.16, z0]); K.quad(F, c.galv, [x1, y + 1.12, z1], [x0, y + 1.12, z0], [x0, y + 1.16, z0], [x1, y + 1.16, z1]);
        K.quad(F, c.galv, [x0, y + 1.16, z0], [x1, y + 1.16, z1], [x1 + s * 0.05, y + 1.16, z1], [x0 + s * 0.05, y + 1.16, z0]);
        for(let zz = z0 + 0.0625; zz < z1; zz += lite() ? 0.25 : 0.125){ const xx = x0 + (x1 - x0) * (zz - z0) / (z1 - z0); K.box(F, c.galv, xx, y + 0.56, zz, 0.016, 1.12, 0.016); }
        if(Math.round(z0) % 2 === 0) K.rod(F, c.metal, x0, y, z0, x0, y + 1.16, z0, 0.03, 8); }
    }
  }

  /* 上屋（鉄骨の骨組み・波板の屋根・照明・電線の棚）。中心線 x=xc、z0..z1、屋根の幅の半分 hw、床 y、軒の高さ y+H
     o.posts: 柱の z の一覧（省略時は 8m おき）、o.skip(z): 柱を置かない所 */
  function canopy(K, F, o){
    const c = cols(), y = o.y, H = o.H || 3.35, hw = o.hw, P = o.pitch || 8, slope = 0.05;
    const XC = typeof o.xc === "function" ? o.xc : (() => o.xc || 0), HW = typeof hw === "function" ? hw : (() => hw);
    const yE = y + H, yR = (x, xc) => yE + 0.55 - slope * Math.abs(x - xc);   // 屋根の下面（中央が高い切妻）
    const SEG = 4;
    for(let z = o.z0; z < o.z1 - 1e-6; z += SEG){ const z2 = Math.min(o.z1, z + SEG), zm = (z + z2) / 2, w = z2 - z, xc = XC(zm), h = HW(zm);
      if(!(o.skipSeg && o.skipSeg(z, z2))) K.roofs.push({ x0: xc - h - 0.15, x1: xc + h + 0.15, z0: z, z1: z2, y: yE + 0.3, inv: F ? new THREE.Matrix4().copy(F.M).invert() : null });
      if(o.skipSeg && o.skipSeg(z, z2)) continue;
      for(const s of [-1, 1]){ const cx = xc + s * h / 2, ang = s * Math.atan(slope);
        K.box(F, c.roof, cx, (yR(xc, xc) + yR(xc + s * h, xc)) / 2 + 0.14, zm, h + 0.04, 0.05, w + 0.01, 0, 0, -ang);   // 波板
        for(const zp of [z + w / 2, z2]) K.box(F, c.web, cx, (yR(xc, xc) + yR(xc + s * h, xc)) / 2 - 0.06, zp, h, 0.12, 0.05, 0, 0, -ang);   // 母屋（横・2m おき）
        const xe = xc + s * h;
        K.box(F, c.cream, xe + s * 0.06, yR(xe, xc) + 0.08, zm, 0.1, 0.38, w + 0.005);   // 鼻隠し
        K.box(F, c.iron, xe + s * 0.13, yR(xe, xc) - 0.06, zm, 0.14, 0.12, w + 0.005);   // 樋
        for(const ww of [0.28, h * 0.33, h * 0.66, h - 0.12]){ const x = xc + s * ww;   // 桁
          K.box(F, c.iron, x, yR(x, xc) + 0.03, zm, 0.064, 0.14, w + 0.005); K.box(F, c.web, x, yR(x, xc) - 0.05, zm, 0.13, 0.024, w + 0.005); } }
      K.box(F, c.iron, xc, yR(xc, xc) + 0.04, zm, 0.42, 0.15, w + 0.005);   // 棟
      // 電線の棚（両側。ケーブル 4 本、受け金具 2m おき）
      for(const s of [-1, 1]){ const xt = xc + s * h * 0.3, yt = yR(xt, xc) - 0.3;
        for(const t of [-1, 1]) K.box(F, c.iron, xt + t * 0.17, yt, zm, 0.02, 0.1, w + 0.005);
        for(let i = 0; i < 4; i++) K.box(F, i === 2 ? c.oxide : c.rubber, xt + 0.06 * (i - 1.5), yt - 0.01, zm, 0.04, 0.04, w + 0.005);
        for(const zp of [z + 1, z + 3]) if(zp < z2){ K.box(F, c.galv, xt, yt - 0.04, zp, 0.38, 0.025, 0.04); K.box(F, c.iron, xt, (yt + yR(xt, xc)) / 2, zp, 0.016, yR(xt, xc) - yt, 0.016); } }
    }
    // 柱ごとの骨組み（梁・方杖）と柱
    const CZ = o.colZ || (() => { const a = []; for(let z = o.z0 + (o.off ?? 2); z <= o.z1 - 1 + 1e-6; z += P) a.push(z); return a; })();
    for(const z of CZ){ if(o.skip && o.skip(z)) continue; const xr = XC(z), h = HW(z), xc = o.colAt ? o.colAt(z) : xr + (o.colX || 0);
      for(const s of [-1, 1]){ const x1 = xr + s * (h + 0.05), mid = (xr + x1) / 2, L = Math.abs(x1 - xr), ang = s * Math.atan(slope), ym = (yR(xr, xr) + yR(x1, xr)) / 2;
        K.box(F, c.web, mid, ym - 0.17, z, L, 0.34, 0.035, 0, 0, -ang);   // 梁の腹
        for(const hh of [0, -0.34]) K.box(F, c.cream, mid, ym + hh, z, L, 0.035, 0.17, 0, 0, -ang);   // フランジ
        for(let k = 0; k < 5; k++){ const ww = 0.3 + (L - 0.4) * k / 4, x = xr + s * ww; K.box(F, c.web, x, yR(x, xr) - 0.17, z, 0.025, 0.3, 0.15); }
        const bl = Math.min(1.3, ((xr - xc) * s + h) / 0.9), bo = 0.035 + 0.45 * bl; if(bl < 0.35) continue; const yb2 = yR(xc + s * bo, xr) - 0.5;   // 細いホームで、方杖が車体の上まで出ていた
        K.box(F, c.web, xc + s * bo, yb2, z, bl, 0.085, 0.03, 0, 0, s * 0.45);   // 方杖
        K.box(F, c.cream, xc + s * bo, yb2 - 0.025, z, bl, 0.018, 0.09, 0, 0, s * 0.45); }
      K.box(F, c.web, xc, y + 0.06, z, 0.62, 0.12, 0.6); K.box(F, c.oxide, xc, y + 0.14, z, 0.5, 0.05, 0.5);
      for(const a of [-1, 1]) for(const b of [-1, 1]) K.rod(F, c.iron, xc + a * 0.2, y + 0.12, z + b * 0.2, xc + a * 0.2, y + 0.2, z + b * 0.2, 0.024, 6);
      const yTopC = yR(xc, xr) - 0.1; K.box(F, c.cream, xc, y + (yTopC - y) / 2, z, 0.3, yTopC - y, 0.3);   // 柱
      K.box(F, c.iron, xc, y + 0.32, z, 0.33, 0.36, 0.33);   // 足元の巻き
      if(o.band) K.box(F, o.band, xc, y + 2.2, z, 0.312, 0.16, 0.312);
      if(o.post) o.post(K, F, xc, z, y);
      K.rod(F, c.cream, xc - 0.12, y + 0.05, z - 0.17, xc - 0.12, yTopC, z - 0.17, 0.022, 8);   // 配管
      for(const yy of [y + 0.5, y + 1.4, y + 2.6]) K.box(F, c.galv, xc - 0.12, yy, z - 0.165, 0.06, 0.024, 0.06);
      K.block(F, xc, z, 0.5, 0.5);
    }
    // 照明（2 列の蛍光灯。長さ 2.7m の器具を 4m おき）
    for(let z = o.z0 + 2; z < o.z1 - 1.3; z += 4){ if(o.skipLamp && o.skipLamp(z)) continue; if(o.skipSeg && o.skipSeg(z - 1.4, z + 1.4)) continue; const xc = XC(z), h = HW(z);
      for(const s of [-1, 1]){ const x = xc + s * h * 0.55, yl = yR(x, xc) - 0.38;
        for(const t of [-1, 1]) K.box(F, c.iron, x, (yl + yR(x, xc) - 0.05) / 2, z + t * 1.05, 0.02, yR(x, xc) - 0.1 - yl, 0.02);
        K.box(F, c.iron, x, yl + 0.05, z, 0.13, 0.09, 2.72); K.box(F, c.milk, x, yl, z, 0.2, 0.03, 2.74);
        for(const t of [-1, 1]) K.rod(F, c.tube, x + t * 0.045, yl - 0.035, z - 1.3, x + t * 0.045, yl - 0.035, z + 1.3, 0.02, 8); } }
    return { yR, yE };
  }

  // ---- 成形ベンチ（座面の形は tokyo-platform の shell() を書き換え） ----
  let SEAT = null;
  function seatGeo(){ if(SEAT) return SEAT;
    const path = [[.337,.537],[.37,.552],[.427,.547],[.447,.514],[.451,.447],[.422,.244],[.43,.171],[.469,.13],[.525,.128],[.613,.105],[.729,.068],[.783,.052],[.799,.031],[.793,.008],[.77,.002],[.686,.024],[.568,.065],[.46,.082],[.411,.106],[.384,.179],[.39,.373],[.407,.478],[.387,.504],[.328,.508]];
    const cols_ = [-1, -.9, -.6, 0, .6, .9, 1], P = [], UVs = [], I = [];
    for(let i = 0; i < path.length; i++){ const [y, z] = path[i], back = Math.min(1, Math.max(0, (y - .43) / .13));
      for(let j = 0; j < cols_.length; j++){ const p = cols_[j], edge = p * p, wob = (back * .057 + (1 - back) * .029) * edge, lip = Math.abs(p) === 1 ? -.012 : 0, w = .239 - .022 * back - .015 * (Math.max(.75, y) - .75) / .05;
        P.push(w * p, y + (wob + lip) * (1 - back) - .028 * edge ** 4 * back, z + (wob + lip) * back - .019 * edge ** 3 * (1 - back)); UVs.push(p * .5 + .5, i / path.length);
        if(j === 0) continue; const a = i * cols_.length + j - 1, b = ((i + 1) % path.length) * cols_.length + j - 1; I.push(a, a + 1, b, b, a + 1, b + 1); } }
    for(const side of [0, cols_.length - 1]){ const off = P.length / 3, outl = [];
      for(let i = 0; i < path.length; i++){ const p = (i * cols_.length + side) * 3; P.push(P[p], P[p + 1], P[p + 2]); UVs.push(P[p + 2], P[p + 1]); outl.push(new THREE.Vector2(P[p + 1], P[p + 2])); }
      for(const [a, b, c2] of THREE.ShapeUtils.triangulateShape(outl, [])){ if(side === 0) I.push(off + a, off + c2, off + b); else I.push(off + a, off + b, off + c2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UVs, 2)); g.setIndex(I); g.computeVertexNormals();
    SEAT = g.toNonIndexed(); SEAT.computeVertexNormals(); return SEAT; }
  // 背中合わせの座席の列（count 席 × 2）。ベンチの中心 (x,z)、向き ry（0 = 線路に沿って並ぶ）
  function bench(K, F, x, y, z, count = 5, colors){
    const c = cols(), seat = seatGeo(), L = count * .53, g = K.group(F, x, y, z, Math.PI / 2);
    const cl = colors || [paint(0x2f6db5, .38, .06), paint(0x3a7cc4, .38, .06)];
    for(const xx of [L * .382, -L * .382]){ K.box(g, c.steel, xx, .052, 0, .104, .098, .955);
      for(const sd of [-1, 1]){ K.box(g, c.rubber, xx, .016, sd * .425, .126, .031, .169); K.box(g, c.steel, xx, .211, sd * .232, .069, .322, .126, -.225 * sd); }
      K.box(g, c.steel, xx, .302, 0, .067, .072, .988); }
    for(const sd of [-1, 1]){ const row = K.group(g, 0, 0, sd * .041, sd < 0 ? Math.PI : 0);
      K.box(row, c.steel, 0, .34, .266, L + .047, .079, .193); K.box(row, c.metal, 0, .342, .373, L + .038, .019, .025);
      for(let i = 0; i < count; i++){ const xx = (i - (count - 1) * .5) * .53; if(lite()){ K.box(row, cl[(i + (sd > 0 ? 0 : 1)) % cl.length], xx, .45, .25, .46, .04, .4); K.box(row, cl[(i + (sd > 0 ? 0 : 1)) % cl.length], xx, .7, .43, .46, .45, .04, -.2); } else K.geo(row, cl[(i + (sd > 0 ? 0 : 1)) % cl.length], seat, xx, 0, 0); K.box(row, c.steel, xx, .386, .245, .285, .044, .199); }
      for(let i = 0; i <= count; i++){ if(i !== 0 && i !== count && i % 2 === 1) continue; const xx = (i - count * .5) * .53;
        K.box(row, c.steel, xx, .403, .271, .039, .124, .138); K.rod(row, c.metal, xx, .401, .24, xx, .608, .129, .019); K.rod(row, c.metal, xx, .421, .309, xx, .614, .405, .019); K.box(row, c.rubber, xx, .618, .266, .05, .045, .355); } }
    K.block(g, 0, 0, L + .11, 1.28);
  }

  // ---- 自動販売機（tokyo-platform の stationDrinks を書き換え。商品・表示は自作の絵） ----
  let ART = null;
  const ink = "#121820", whiteC = "#fafbf3", JPF = "'Noto Sans JP','Noto Sans CJK JP','Hiragino Sans','Meiryo',sans-serif";
  function rect(c, col, x, y, w, h, r = 0){ c.fillStyle = col; if(!r) c.fillRect(x, y, w, h); else { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); } }
  function txt(c, s, x, y, size, col = ink, weight = 700, fam = JPF, maxW){ c.fillStyle = col; c.textAlign = "center"; c.textBaseline = "middle"; c.font = weight + " " + size + "px " + fam; if(maxW) c.fillText(s, x, y, maxW); else c.fillText(s, x, y); }
  const BRANDS = [["天然水","蒜山","#daebfb","#077597",0xb3dbed],["緑茶","吉備路","#6cb122","#f8ffdc",0xb1a12e],["ほうじ茶","焙煎","#7a4a24","#f3de79",0x9e6b1d],["SODA","POP","#0849c4","#f2f7ff",0x9de1ff],["BLACK","珈琲","#14171c","#dca865",0x1b1611],["LATTE","MILK","#ded9bb","#3b2117",0xbf7d38],["白桃","岡山","#f6c8c4","#b23a48",0xffd7c9],["LEMON","SQUASH","#f4d929","#186346",0xffd839],["珈琲","微糖","#a8511d","#ffdb7c",0x312113],["COLA","CLASSIC","#be071e","#ffeee7",0x2a1511],["SPORT","DRINK","#79d5de","#0949a7",0xb2dcdf],["マスカット","晴れの国","#b7d96a","#21512a",0xd3e88a]];
  function art(){ if(ART) return ART;
    const stockM = label(2048, 1536, (c) => { BRANDS.forEach(([name, sub, bg, fg], i) => { c.save(); c.translate((i % 4) * 512, Math.floor(i / 4) * 512);
      rect(c, bg, 0, 0, 512, 512); rect(c, fg, 0, 14, 512, 8); rect(c, fg, 0, 473, 512, 21); txt(c, sub, 256, 81, 46, fg);
      c.save(); c.translate(256, 239); c.rotate(-.14); if(/^[A-Z]/.test(name)){ c.scale(1, 1.87); txt(c, name, 0, 0, 284 / name.length, fg, 900); } else { for(let j = 0; j < name.length; j++) txt(c, name[j], 0, (j - (name.length - 1) * .5) * (name.length > 3 ? 64 : 91), name.length > 3 ? 70 : 101, fg, 700); } c.restore();
      rect(c, fg, 175, 401, 162, 47, 6); txt(c, i === 4 || i === 8 ? "185 g" : "500 ml", 256, 426, 35, bg);
      const v = c.createLinearGradient(86, 0, 421, 0); for(const [p, s] of [[0, .6], [.22, 0], [.27, .25], [.55, 0], [.61, .43], [.74, 0], [1, .62]]) v.addColorStop(p, "rgba(255,255,255," + s + ")"); c.fillStyle = v; c.fillRect(0, 0, 512, 512); c.restore(); }); }, .42, "vm_stock");
    const stock = BRANDS.map((b, i) => { const g = new THREE.CylinderGeometry(.032, .032, .11, 12, 1, true, -Math.PI); const uv = g.getAttribute("uv");
      for(let j = 0; j < uv.count; j++) uv.setXY(j, (i % 4 + .004 + uv.getX(j) * .992) / 4, (2 - Math.floor(i / 4) + .004 + uv.getY(j) * .992) / 3);
      return { bottle: g.toNonIndexed(), liquid: paint(b[4], .145, .21, .45), can: i === 4 || i === 8 }; });
    const prices = [false, true].map(hot => label(1550, 51, (c) => { rect(c, hot ? "#bd1e16" : "#1177ce", 0, 0, 1550, 51);
      for(let i = 0; i < 12; i++){ const x = (i + .5) * 1550 / 12; rect(c, whiteC, x - 53, 15, 106, 34, 5); txt(c, hot ? "あったか～い" : "つめた～い", x, 8, 13, whiteC); txt(c, ["¥ 140","¥ 160","¥ 150","¥ 130"][i % 4], x, 33, 30, ink, 900); } }, .48, "vm_price" + hot));
    const ic = label(288, 381, (c) => { rect(c, ink, 0, 0, 288, 381); rect(c, "#93dfcd", 18, 21, 252, 89, 6); txt(c, "ご利用できます", 144, 52, 29); txt(c, "¥ 0", 222, 86, 28);
      rect(c, "#27a4d2", 26, 133, 236, 159, 30); txt(c, "IC", 144, 196, 92, whiteC); txt(c, "タッチしてください", 144, 264, 21, whiteC); txt(c, "交通系電子マネー", 144, 335, 23, whiteC); }, .64, "vm_ic");
    const logo = label(731, 105, (c) => { rect(c, "#f3faf7", 0, 0, 731, 105); txt(c, "ekiDRINK", 190, 50, 80, "#d2232a", 900, "Arial"); txt(c, "駅で、ひといき。", 492, 51, 35, "#4b1d1d"); rect(c, "#d2232a", 652, 0, 79, 105); txt(c, "24h", 690, 59, 31, whiteC); }, .78, "vm_logo");
    const advert = label(850, 300, (c) => { const g = c.createLinearGradient(0, 0, 830, 300); g.addColorStop(0, "#ffcfc4"); g.addColorStop(1, "#fff4e8"); c.fillStyle = g; c.fillRect(0, 0, 850, 300);
      const r = rnd(51); for(let i = 0; i < 50; i++){ const x = r() * 850, y = r() * 300, s = r() ** 3 * 28 + 3; rect(c, "#ffffff55", x - s, y - s, s * 2, s * 2, s); }
      txt(c, "晴れの国の、白桃。", 330, 112, 62, "#9c2b3a", 600); txt(c, "岡 山 県 産 白 桃 果 汁 使 用", 315, 225, 32, "#9c2b3a"); c.fillStyle = "#f7b2a3"; c.beginPath(); c.arc(730, 150, 92, 0, 7); c.fill(); c.fillStyle = "#f9d1c2"; c.beginPath(); c.arc(700, 125, 40, 0, 7); c.fill(); }, 0, "vm_ad");
    const info = label(412, 400, (c) => { rect(c, whiteC, 0, 0, 412, 400); rect(c, "#8a1c24", 0, 0, 412, 61); txt(c, "自動販売機  管理番号", 207, 32, 35, whiteC); txt(c, "O K – 0 3 1 2", 206, 113, 53);
      txt(c, "商品が出ない場合・おつりの不足", 206, 181, 23); txt(c, "金額と商品名をお知らせください", 206, 221, 23); rect(c, "#fbe53a", 16, 260, 380, 66); txt(c, "駅係員にお申し出ください", 206, 296, 28); txt(c, "飲料サービスセンター", 206, 362, 31); }, 0, "vm_info");
    ART = { stockM, stock, prices, ic, logo, advert, info }; return ART; }
  // 自販機（前面が +z を向く。底の中心が (x,y,z)、向き ry）
  function vending(K, F, x, y, z, ry, red){
    const c = cols(), a = art(), g = K.group(F, x, y, z, ry), body = red ? paint(0xc3262e, .32, .28) : c.chalk, glow = paint(0xe2f9fe, .5, .08, 1.42), accent = paint(0xff9816, .28, .12, .34);
    K.box(g, body, 0, .973, -.05, 1.224, 1.804, .643); K.box(g, body, 0, .481, .336, 1.225, .819, .219); K.box(g, c.trim, 0, .892, .35, 1.198, .009, .194);
    K.box(g, c.chalk, 0, 1.793, .356, 1.224, .139, .207); K.sheet(g, a.logo, 0, 1.794, .461, .895, .124);
    for(const d of [-1, 1]){ K.box(g, c.trim, 0, .057, d * .284, 1.225, .077, .136); K.box(g, c.dark, d * .606, .975, .255, .009, 1.762, .024);
      K.sheet(g, a.logo, .614 * d, 1.498, -.049, .58, .092, d * Math.PI / 2); K.sheet(g, a.info, .615 * d, .609, .088, .18, .173, d * Math.PI / 2);
      for(let i = 0; i < 9; i++) K.box(g, c.trim, d * .6125, .153 + i * .019, -.068, .002, .008, .357); }
    // 見本の棚（3 段 × 12 本）
    K.box(g, glow, 0, 1.36, .241, 1.113, .88, .03); K.box(g, glow, 0, 1.737, .345, 1.105, .015, .155);
    for(let row = 0; row < 3; row++){ const yy = .953 + row * .268, hot = row === 0 && !red, led = hot ? paint(0xff400e, .27, .12, 1.75) : paint(0x38b8ff, .25, .1, 1.8);
      K.box(g, c.chalk, 0, yy - .026, .349, 1.109, .065, .193); K.sheet(g, a.prices[+hot], 0, yy - .012, .448, 1.10, .036); K.box(g, c.trim, 0, yy - .047, .445, 1.102, .025, .012);
      if(lite()){ K.sheet(g, a.stockM, 0, yy + .09, .36, 1.1, .2); continue; }
      for(let i = 0; i < 12; i++){ const xx = (i - 5.5) * 1.1 / 12, ch = hot ? [4, 8, 5][i % 3] : (i + row * 3 + (red ? 1 : 0)) % 12, s = a.stock[ch];
        K.geo(g, a.stockM, s.bottle, xx, yy + .079, .367, .085 * Math.sin(31 * i + row));
        K.rod(g, s.can ? c.silver : s.liquid, xx, yy + .006, .367, xx, yy + .025, .367, .031, 10);
        K.rod(g, s.can ? c.silver : s.liquid, xx, yy + .133, .367, xx, yy + (s.can ? .14 : .168), .367, .031, 10);
        if(!s.can){ K.rod(g, s.liquid, xx, yy + .167, .367, xx, yy + .18, .367, .023, 8); K.rod(g, c.chalk, xx, yy + .18, .367, xx, yy + .201, .367, .015, 8); }
        K.rod(g, led, xx, yy - .047, .449, xx, yy - .047, .466, .008, 8, 2.4); } }
    K.box(g, glass(), 0, 1.319, .433, 1.105, .847, .002);
    for(const d of [-1, 1]){ K.box(g, c.chalk, .585 * d, 1.374, .359, .061, .973, .187); K.box(g, c.silver, .553 * d, 1.374, .445, .009, .964, .01); }
    // 支払い・取り出し口
    K.box(g, c.silver, .352, .68, .455, .415, .356, .031); K.box(g, c.dark, .266, .69, .495, .182, .261, .076); K.sheet(g, a.ic, .266, .692, .534, .155, .211);
    K.rod(g, c.silver, .464, .762, .461, .464, .762, .502, .06, 14); K.rod(g, accent, .465, .619, .479, .465, .619, .509, .029, 10);
    K.box(g, c.dark, .339, .45, .459, .222, .061, .039); K.box(g, c.silver, .353, .303, .455, .197, .129, .028); K.box(g, c.dark, .353, .302, .474, .175, .106, .009);
    K.box(g, c.silver, -.223, .392, .461, .689, .223, .043); K.box(g, c.dark, -.223, .392, .482, .641, .192, .026); K.box(g, c.trim, -.223, .421, .497, .612, .121, .014, -.11);
    K.box(g, glow, -.223, .472, .507, .556, .006, .006); K.sheet(g, a.advert, -.219, .687, .448, .653, .227);
    for(let i = 0; i < 6; i++) K.box(g, c.trim, -.079, .128 + i * .019, .447, .918, .006, .004);
    K.rod(g, c.dark, -.5, .049, -.411, .59, .033, -.415, .019, 6);
    K.block(g, 0, 0, 1.26, .95);
  }
  // 分別のごみ箱（缶・びん／ペットボトル／燃えるごみ）
  function recycle(K, F, x, y, z, ry){
    const c = cols(), g = K.group(F, x, y, z, ry);
    const print = label(930, 107, (cx) => { rect(cx, whiteC, 0, 0, 930, 107); const L = [["#0684b2", "かん・びん", "CANS / BOTTLES"], ["#19824c", "ペットボトル", "PET BOTTLES"], ["#c0392b", "その他のごみ", "OTHER"]];
      L.forEach(([col, j, e], i) => { rect(cx, col, i * 310, 0, 310, 34); txt(cx, e, i * 310 + 155, 18, 22, whiteC); txt(cx, j, i * 310 + 155, 74, 34); }); }, 0, "recycle3");
    K.box(g, c.trim, 0, .552, 0, .95, 1.043, .554); K.box(g, c.dark, 0, .58, .275, .905, .968, .023); K.box(g, c.trim, 0, .376, .298, .867, .512, .018);
    K.box(g, c.dark, 0, .041, 0, .929, .082, .486); K.box(g, c.silver, 0, .651, .313, .88, .015, .012); K.sheet(g, print, 0, .744, .289, .87, .098);
    for(const d of [-1, 0, 1]){ K.rod(g, c.silver, .29 * d, .909, .285, .29 * d, .909, .306, d === 0 ? .06 : .099, 20); K.rod(g, paint(0x07090a, .6, 0), .29 * d, .909, .305, .29 * d, .909, .312, d === 0 ? .05 : .081, 20); }
    K.block(g, 0, 0, 1.0, .65);
  }
  // 広告の掲示板（両面 2 枚ずつ）
  let POSTERS = null;
  function posters(){ if(POSTERS) return POSTERS;
    const P = [
      (c) => { const g = c.createLinearGradient(0, 0, 0, 1100); g.addColorStop(0, "#0d4f8b"); g.addColorStop(1, "#71c1e6"); c.fillStyle = g; c.fillRect(0, 0, 760, 1100);
        c.fillStyle = "#f2f5f7"; c.beginPath(); c.moveTo(0, 820); for(let x = 0; x <= 760; x += 40) c.lineTo(x, 800 - 60 * Math.sin(x / 120)); c.lineTo(760, 1100); c.lineTo(0, 1100); c.fill();
        txt(c, "瀬戸内の島へ。", 380, 170, 82, "#fff", 700); txt(c, "マリンライナーで 高松まで約55分", 380, 270, 38, "#fff", 500); rect(c, "#e6007e", 0, 990, 760, 110); txt(c, "JR 瀬戸大橋線", 380, 1045, 48, "#fff"); },
      (c) => { rect(c, "#f6f0e2", 0, 0, 760, 1100); c.fillStyle = "#1b1b1b"; c.fillRect(60, 120, 640, 560); c.fillStyle = "#d9b56b"; c.beginPath(); c.moveTo(120, 640); c.lineTo(380, 220); c.lineTo(640, 640); c.fill();
        c.fillStyle = "#1b1b1b"; c.fillRect(330, 420, 100, 220); txt(c, "岡山城", 380, 790, 110, "#1b1b1b", 700); txt(c, "烏城と呼ばれる黒い天守", 380, 900, 40, "#444", 500); txt(c, "岡山駅から路面電車で約10分", 380, 980, 34, "#444", 500); },
      (c) => { rect(c, "#2b7a3d", 0, 0, 760, 1100); for(let i = 0; i < 40; i++){ c.fillStyle = "rgba(255,255,255," + (0.05 + (i % 5) * 0.02) + ")"; c.beginPath(); c.arc((i * 137) % 760, (i * 251) % 1100, 30 + (i * 13) % 60, 0, 7); c.fill(); }
        txt(c, "後楽園", 380, 300, 130, "#fff", 700); txt(c, "日本三名園", 380, 440, 56, "#fff", 500); rect(c, "#ffffff", 80, 820, 600, 4); txt(c, "春の夜間特別開園", 380, 900, 48, "#fff", 700); },
      (c) => { rect(c, "#ffffff", 0, 0, 760, 1100); rect(c, "#e60012", 0, 0, 760, 260); txt(c, "ICOCA", 380, 140, 130, "#fff", 900, "Arial"); txt(c, "チャージは", 380, 420, 70); txt(c, "券売機・のりこし精算機で", 380, 520, 46, ink, 500);
        rect(c, "#00a0e9", 210, 640, 340, 220, 30); txt(c, "IC", 380, 750, 120, "#fff", 900, "Arial"); txt(c, "JR西日本", 380, 1010, 44, "#333", 700); }
    ];
    POSTERS = P.map((d, i) => label(760, 1100, (c) => { d(c); const g = c.createLinearGradient(0, 0, 760, 1100); g.addColorStop(0, "rgba(255,255,255,.18)"); g.addColorStop(.4, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 760, 1100); }, .12, "poster" + i));
    return POSTERS; }
  function display(K, F, x, y, z, ry, idx = 0){
    const c = cols(), pp = posters(), g = K.group(F, x, y, z, ry), enamel = paint(0xb8b6a9, .52, .31);
    K.box(g, c.steel, 0, 1.434, 0, 1.978, 1.462, .125); K.box(g, c.metal, 0, 2.167, 0, 2.023, .063, .192); K.box(g, c.steel, 0, .688, 0, 1.976, .039, .156);
    for(const sd of [-1, 1]){ const xx = .941 * sd; K.box(g, c.metal, xx, 1.076, 0, .069, 2.152, .16); K.box(g, c.steel, xx, .023, 0, .139, .045, .505); K.box(g, c.metal, xx, .108, 0, .084, .143, .197);
      const face = K.group(g, 0, 1.436, .067 * sd, sd === 1 ? 0 : Math.PI);
      K.box(face, c.rubber, 0, 0, 0, 1.814, 1.395, .024); K.box(face, enamel, 0, 0, .012, 1.793, 1.366, .018); K.box(face, c.metal, 0, 0, .032, .024, 1.371, .023);
      K.box(face, c.metal, 0, -.661, .027, 1.82, .033, .031); K.box(face, c.metal, 0, .661, .027, 1.82, .033, .031);
      for(const d of [-1, 1]){ const p = (idx + (sd > 0 ? 0 : 2) + (d < 0 ? 0 : 1)) % pp.length; K.sheet(face, pp[p], d * .449, .006, .025, .856, 1.205); } }
    K.block(g, 0, 0, 2.05, .3);
  }
  // 吊り看板（両面）。幅 w・高さ h、下端 y0、天井 yTop。front/back は材質
  function hang(K, F, x, y0, z, ry, w, h, yTop, front, back){
    const c = cols(), g = K.group(F, x, y0 + h / 2, z, ry);
    K.box(g, c.trim, 0, 0, 0, w, h, .17); K.box(g, c.dark, 0, 0, 0, w - .04, h - .04, .176);
    K.sheet(g, front, 0, 0, .092, w - .06, h - .06); K.sheet(g, back || front, 0, 0, -.092, w - .06, h - .06, Math.PI);
    for(const d of [-1, 1]){ const ox = d * w * .35, top = yTop - (y0 + h / 2); K.rod(g, c.silver, ox, h / 2, 0, ox, top, 0, .017, 6); K.box(g, c.trim, ox, top - .046, 0, .17, .096, .21); }
  }
  // 駅名標（自立。JR 西日本の白地に線の色の帯）
  function nameSign(K, F, x, y, z, ry, mat, back){
    const c = cols(), g = K.group(F, x, y, z, ry);
    K.box(g, c.trim, 0, 2.37, 0, 2.2, .82, .1); K.sheet(g, mat, 0, 2.37, .053, 2.12, .74); K.sheet(g, back || c.trim, 0, 2.37, -.053, 2.12, .74, Math.PI);
    for(const d of [-1, 1]){ K.rod(g, c.silver, d * .95, 0, 0, d * .95, 1.97, 0, .03, 10); K.box(g, c.dark, d * .95, .02, 0, .14, .04, .14); }
    K.block(g, -.95, 0, .12, .12); K.block(g, .95, 0, .12, .12);
  }
  // 端の柵
  function endFence(K, F, x0, x1, y, z){
    const c = cols(), n = Math.max(2, Math.round((x1 - x0) / 1));
    for(let i = 0; i <= n; i++){ const x = x0 + (x1 - x0) * i / n; K.rod(F, c.galv, x, y, z, x, y + 1.2, z, .035, 8); K.box(F, c.oxide, x, y + .03, z, .16, .06, .16); }
    for(const yy of [.16, .55, .94, 1.18]) K.rod(F, c.galv, x0, y + yy, z, x1, y + yy, z, .02, 6);
    for(let x = x0 + .125; x < x1; x += .125) K.rod(F, c.galv, x, y + .15, z, x, y + 1.17, z, .01, 4);
    const stop = label(512, 256, (cx) => { rect(cx, "#e8e6d9", 0, 0, 512, 256); rect(cx, "#b42e17", 6, 6, 500, 156); txt(cx, "立入禁止", 256, 90, 100, "#fff"); txt(cx, "NO ENTRY", 256, 210, 49, "#252525", 700, "Arial"); }, 0, "noentry");
    K.box(F, stop, (x0 + x1) / 2, y + .75, z, .68, .34, .03);
  }
  // 時計（両面）・スピーカー・防犯カメラ（柱・梁に付ける）
  function clock(K, F, x, y, z, ry){
    const c = cols(), dial = label(256, 256, (cx) => { cx.fillStyle = "#fbfbf6"; cx.beginPath(); cx.arc(128, 128, 124, 0, 7); cx.fill(); cx.strokeStyle = "#222"; cx.lineWidth = 6;
      for(let i = 0; i < 60; i++){ const a = i / 60 * 6.283, r0 = i % 5 ? 108 : 94; cx.lineWidth = i % 5 ? 3 : 8; cx.beginPath(); cx.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); cx.lineTo(128 + Math.sin(a) * 116, 128 - Math.cos(a) * 116); cx.stroke(); }
      cx.lineWidth = 10; cx.beginPath(); cx.moveTo(128, 128); cx.lineTo(128 + 50, 128 - 40); cx.stroke(); cx.lineWidth = 6; cx.beginPath(); cx.moveTo(128, 128); cx.lineTo(128 - 30, 128 - 80); cx.stroke(); }, .3, "clockdial");
    const g = K.group(F, x, y, z, ry); K.rod(g, c.silver, 0, .25, 0, 0, .9, 0, .02, 6); K.rod(g, c.trim, 0, 0, -.05, 0, 0, .05, .25, 20);
    K.sheet(g, dial, 0, 0, .052, .46, .46); K.sheet(g, dial, 0, 0, -.052, .46, .46, Math.PI);
  }
  /* 天井（コンコースの床の下など）。z0..z1、横 a(z)..b(z)、高さ yc。holes: [{z0,z1,x0,x1}] は開ける（階段）。照明は 2 列の埋め込み */
  function ceiling(K, F, o){
    const c = cols(), panel = paint(0xe9e8e1, .8, 0), yc = o.yc, inHole = (z, x) => (o.holes || []).some(h => z > h.z0 && z < h.z1 && x > h.x0 && x < h.x1);
    for(let z = o.z0; z < o.z1 - 1e-6; z += 1){ const z2 = Math.min(o.z1, z + 1), zm = (z + z2) / 2, A = o.a(zm), B = o.b(zm);
      for(let x = A; x < B - 1e-6; x += 0.6){ const x2 = Math.min(B, x + 0.6); if(inHole(zm, (x + x2) / 2)) continue;
        K.quad(F, panel, [x, yc, z], [x2, yc, z], [x2, yc, z2], [x, yc, z2]); } }
    for(const s2 of [-1, 1]) for(let z = o.z0 + 0.6; z < o.z1 - 0.6; z += 1.8){ const xm = (o.a(z) + o.b(z)) / 2 + s2 * (o.b(z) - o.a(z)) * 0.24; if(inHole(z, xm)) continue;
      K.box(F, c.trim, xm, yc - 0.01, z, 0.22, 0.02, 1.25); K.box(F, c.tube, xm, yc - 0.025, z, 0.16, 0.012, 1.2); }
    // 縁の梁（線路側に下がった梁で、上の床との隙間を隠す）
    for(const [X, s2] of [[o.a, 1], [o.b, -1]]) for(let z = o.z0; z < o.z1 - 1e-6; z += 2){ const z2 = Math.min(o.z1, z + 2), x0 = X(z), x1 = X(z2);
      K.quad(F, c.cream, [x0, yc - 0.45, z], [x1, yc - 0.45, z2], [x1, yc + 0.5, z2], [x0, yc + 0.5, z]); K.quad(F, c.cream, [x1, yc - 0.45, z2], [x0, yc - 0.45, z], [x0, yc + 0.5, z], [x1, yc + 0.5, z2]);
      K.quad(F, c.cream, [x0 - 0.12 * s2, yc - 0.45, z], [x1 - 0.12 * s2, yc - 0.45, z2], [x1, yc - 0.45, z2], [x0, yc - 0.45, z]); K.quad(F, c.cream, [x1, yc - 0.45, z2], [x0, yc - 0.45, z], [x0 - 0.12 * s2, yc - 0.45, z], [x1 - 0.12 * s2, yc - 0.45, z2]); }
  }
  /* ホーム柵（新幹線の可動柵）。spans: [[z0,z1],...] 固定の柵のある区間（間が乗り口）。x(z) 柵の中心線、s: ホームの内側が +x なら 1 */
  function screenFence(K, F, o){
    const c = cols(), y = o.y, ivory = paint(0xdcded8, .45, .15), inox = paint(0xc6cbc6, .32, .69), blue = paint(0x1d4f8a, .45, .1), light = paint(0xa1fdb6, .18, .15, 1.4), yel = paint(0xfab620, .47, .05);
    const note = label(512, 128, (cx) => { rect(cx, "#fbfbf6", 0, 0, 512, 128); rect(cx, "#e60012", 0, 0, 128, 128); txt(cx, "!", 64, 66, 100, "#fff", 900, "Arial"); txt(cx, "柵から身を乗り出さないで", 320, 44, 34); txt(cx, "ください", 320, 92, 34); }, 0, "psdnote");
    // v185: 曲線のホームでも柵が段々（ギザギザ）にならないよう、1m ごとの区間を縁の向きに回して並べる
    const seg = (z, z2) => { const x0 = o.x(z), x1 = o.x(z2), dx = x1 - x0, dz = z2 - z, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz);
      const cx = (x0 + x1) / 2, cz = (z + z2) / 2, ca = Math.cos(ry), sa = Math.sin(ry);
      return { L, ry, at: (off) => [cx + ca * off, cz - sa * off] }; };
    for(const [za, zb] of o.spans){ if(zb - za < 0.3) continue;
      const n = Math.max(1, Math.round((zb - za) / 1.0));
      for(let k = 0; k < n; k++){ const z = za + (zb - za) * k / n, z2 = za + (zb - za) * (k + 1) / n, S = seg(z, z2), w = S.L + 0.012;
        const bx = (mat, off, yy, sx, sy, sz) => { const [px, pz] = S.at(off); K.box(F, mat, px, yy, pz, sx, sy, sz, 0, S.ry, 0); };
        bx(ivory, 0, y + .62, .16, 1.1, w); bx(inox, 0, y + 1.21, .26, .05, w + .002); bx(c.trim, 0, y + 1.18, .22, .03, w);
        bx(blue, o.s * .081, y + 1.02, .004, .07, w); bx(c.dark, 0, y + .05, .2, .1, w);
        if(Math.round((z + z2)) % 3 === 0){ const [px, pz] = S.at(o.s * .082); K.sheet(F, note, px, y + .78, pz, .5, .125, (o.s > 0 ? Math.PI / 2 : -Math.PI / 2) + S.ry); } }
      // 乗り口の両側の戸袋（柵と同じ厚さ・向き）
      for(const [ze, d] of [[za, 1], [zb, -1]]){ const z1 = ze + d * .6, S = seg(Math.min(ze, z1), Math.max(ze, z1)), zc = ze + d * .3;
        const bx = (mat, off, yy, sx, sy, sz) => { const [px, pz] = S.at(off); K.box(F, mat, px, yy, pz, sx, sy, sz, 0, S.ry, 0); };
        bx(ivory, 0, y + .64, .2, 1.15, .6); bx(inox, 0, y + 1.24, .27, .04, .62); bx(c.dark, 0, y + .03, .21, .06, .62);
        { const x = o.x(ze), [px, pz] = [x + o.s * .102 * Math.cos(S.ry), ze + d * .02]; K.box(F, yel, px, y + .62, pz, .01, 1.0, .03, 0, S.ry, 0); }
        { const [px, pz] = S.at(o.s * .102); K.box(F, light, px, y + 1.15, pz, .004, .04, .3, 0, S.ry, 0); } }
    }
  }
  // JR 西日本の案内（のりば番号と行き先／出口）
  function numSign(num, line, dir, en, col = "#0a62b4"){
    return label(1536, 430, (c) => { rect(c, "#f7f8f4", 0, 0, 1536, 430); rect(c, "#1c2a44", 0, 0, 354, 430); rect(c, col, 354, 0, 40, 430);
      txt(c, num, 177, 230, num.length > 2 ? 190 : 330, "#fff", 800, "Arial", 320);
      txt(c, line, 960, 100, 84); rect(c, "#acb0b2", 440, 200, 1040, 4); txt(c, dir, 960, 285, 80); txt(c, en, 960, 375, 46, "#333", 600, "Arial"); }, .6, "num/" + num + line + dir); }
  function exitSign(){
    return label(1280, 357, (c) => { rect(c, "#ffd400", 0, 0, 1280, 357); rect(c, ink, 37, 37, 275, 275, 24); txt(c, "↑", 174, 168, 240, "#ffd400");
      txt(c, "出口", 563, 116, 134); txt(c, "Exit", 562, 253, 83, ink, 700, "Arial"); rect(c, ink, 786, 38, 5, 277); txt(c, "東口 ・ 西口", 1028, 110, 64); txt(c, "East / West", 1028, 200, 52, ink, 700, "Arial"); txt(c, "のりかえ口", 1028, 285, 50); }, .8, "exit"); }
  /* 近くに来た駅だけ細かい部品を作る（遠くは元の簡単な形）。items: {x,z,build(K)} */
  // ---- v185: 線路（レール・枕木・締結装置・砂利）。tokyo-platform の railsTrack.ts（MIT）の寸法・色を書き換えて使う ----
  //  JR の線（__JR.lines, 2m ごとの点）を 150m 角のタイルに分け、近く（200m 以内）のタイルだけ立体の線路を作る。
  //  作ったタイルの中では、遠景用の平らな砂利・箱のレールを材質の中で消す（cutMat / CUT）
  const TRK = { S: 150, near: 200, far: 300, init: false, tries: 0 };
  const CUT = { uKT: { value: Array.from({ length: 32 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uKN: { value: 0 } };
  function cutMat(m){ if(!m || m.userData.kcut) return m; m.userData.kcut = true; const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { if(prev) prev(sh, r); sh.uniforms.uKT = CUT.uKT; sh.uniforms.uKN = CUT.uKN;
      sh.vertexShader = "varying vec2 vKW;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vKW = (modelMatrix * vec4(transformed, 1.)).xz;");
      sh.fragmentShader = "uniform vec4 uKT[32]; uniform int uKN; varying vec2 vKW;\n" + sh.fragmentShader.replace("void main() {", "void main() {\n for(int i = 0; i < 32; i++){ if(i >= uKN) break; vec4 r = uKT[i]; if(vKW.x >= r.x && vKW.x < r.z && vKW.y >= r.y && vKW.y < r.w) discard; }"); };
    m.needsUpdate = true; return m; }
  function cutRefresh(){ let n = 0; for(const it of LAZY){ if(it.rect && it.mesh && it.mesh.children.length && n < 32){ const r = it.rect; CUT.uKT.value[n++].set(r[0], r[1], r[2], r[3]); } } CUT.uKN.value = n; }
  // 屋根（キットの座標の四角）を世界の座標で使えるように登録する（線路の陰り）
  const ROOFS = [];
  function worldRoofs(obj, roofs){ for(const r of roofs) ROOFS.push({ obj, r }); }
  const TC = {};
  function trkCols(){ if(TC.ok) return TC; TC.ok = true;
    TC.ties = [paint(0x6f6a61, .92, .015, 0, "aged"), paint(0x78726a, .91, .04, 0, "aged"), paint(0x635e57, .95, .02, 0, "aged")];
    TC.rust = paint(0x6e432b, .83, .31); TC.oil = paint(0x302521, .75, .25); TC.head = paint(0xc8c5b8, .22, .86); TC.steel = paint(0x635749, .49, .53);
    TC.slab = surface("concrete_floor", 0x8f918c, .9, .6, "", 2.4);
    TC.bal = surface("gravel_stones", 0xe0d9ce, .95, 1.3, "", 0.9); TC.balIn = surface("gravel_stones", 0xb3aa9d, .95, 1.3, "", 0.9);
    // 空の映り込み（青み）を弱く（砂利・枕木は青く見えていた）
    for(const m of [...TC.ties, TC.bal, TC.balIn, TC.slab, TC.rust, TC.oil, TC.steel]) m.envMapIntensity = .4;
    return TC; }
  // 1 本の線の区間 a→b（t0..t1 の部分）を作る。s0 = a の位置の線の長さ（枕木を線全体で等間隔に置く）
  function trackSeg(K, L, i, t0, t1, s0){
    const c = trkCols(), p = L.p, hs = !!L.hs, el = !!(L.el && L.el[i] && L.el[i + 1]);
    const ax = p[3 * i], ay = p[3 * i + 1], az = p[3 * i + 2], bx = p[3 * i + 3], by = p[3 * i + 4], bz = p[3 * i + 5];
    const dx = bx - ax, dz = bz - az, ln = Math.hypot(dx, dz) || 1, rx = -dz / ln, rz = dx / ln, fx = dx / ln, fz = dz / ln;
    const A = { x: ax + dx * t0, y: ay + (by - ay) * t0, z: az + dz * t0 }, B = { x: ax + dx * t1, y: ay + (by - ay) * t1, z: az + dz * t1 };
    const P = (q, o, y) => [q.x + rx * o, q.y + y, q.z + rz * o];
    const Q = (mat, o0, o1, y0, y1) => K.quad(null, mat, P(A, o0, y0), P(A, o1, y1), P(B, o1, y1), P(B, o0, y0));
    const gauge = hs ? 1.435 : 1.067;
    // 砂利（平らな砂利の上面は地面より少し上: 遠景の線路と同じ決め方）
    if(!hs && !el){ const bw = 1.55; let ba = -0.28, bb = -0.28;
      const gq = (q) => { let m = -1e9; try { for(const o of [-bw, 0, bw]){ const h = BridgeKit.gH(q.x + rx * o, q.z + rz * o); if(h === h && h > m) m = h; } } catch(e){} return m; };
      ba = Math.min(-0.10, Math.max(-0.28, gq(A) - A.y + 0.03)); bb = Math.min(-0.10, Math.max(-0.28, gq(B) - B.y + 0.03));
      const R = (mat, o0, o1, y0a, y1a, y0b, y1b) => K.quad(null, mat, P(A, o0, y0a), P(A, o1, y1a), P(B, o1, y1b), P(B, o0, y0b));
      R(c.balIn, -0.62, 0.62, ba, ba, bb, bb); R(c.bal, -bw, -0.62, ba, ba, bb, bb); R(c.bal, 0.62, bw, ba, ba, bb, bb);
      R(c.bal, -bw - 0.6, -bw, -0.5, ba, -0.5, bb); R(c.bal, bw, bw + 0.6, ba, -0.5, bb, -0.5); }
    // レール（頭部の光る帯・頭部・首・腹部・足）
    for(const sd of [-1, 1]){ const o = sd * (gauge / 2 + 0.034);
      const lay = (mat, w, y0, y1, top) => { if(top) Q(mat, o - w / 2, o + w / 2, y1, y1);
        K.quad(null, mat, P(A, o - w / 2, y1), P(B, o - w / 2, y1), P(B, o - w / 2, y0), P(A, o - w / 2, y0));
        K.quad(null, mat, P(A, o + w / 2, y0), P(B, o + w / 2, y0), P(B, o + w / 2, y1), P(A, o + w / 2, y1)); };
      Q(c.head, o - 0.0315, o + 0.0315, 0.001, 0.001);
      lay(c.steel, 0.069, -0.021, -0.001, true); lay(c.rust, 0.064, -0.047, -0.021, false); lay(c.rust, 0.018, -0.15, -0.047, false);
      lay(c.oil, 0.095, -0.159, -0.141, true); lay(c.rust, 0.144, -0.169, -0.153, true); }
    // 枕木（0.625m おき）と締結装置。新幹線は軌道スラブ（5m おき）の上に締結装置
    const segL = ln * (t1 - t0), sA = s0 + ln * t0, ry = Math.atan2(-rz, rx), sp = 0.625;
    let k = Math.ceil(sA / sp - 0.5);
    for(;; k++){ const sk = (k + 0.5) * sp; if(sk >= sA + segL) break; const u = (sk - sA) / segL; if(u < 0) continue;
      const x = A.x + (B.x - A.x) * u, y = A.y + (B.y - A.y) * u, z = A.z + (B.z - A.z) * u;
      const h = ((k * 2654435761) >>> 0) / 4294967296;
      if(!hs) K.box(null, c.ties[Math.floor(h * 3) % 3], x, y - 0.273, z, 2.0, 0.16, 0.24, 0, ry + (h - 0.5) * 0.02, 0);
      for(const sd of [-1, 1]){ const o = sd * (gauge / 2 + 0.034), px = x + rx * o, pz = z + rz * o;
        K.box(null, c.oil, px, y - 0.181, pz, 0.3, 0.024, 0.18, 0, ry, 0);
        for(const s2 of [-1, 1]){ const q = o + s2 * 0.1; K.box(null, c.steel, x + rx * q, y - 0.162, z + rz * q, 0.07, 0.022, 0.09, 0, ry, -0.29 * s2); } } }
    if(hs){ const ss = 5; let m = Math.ceil(sA / ss - 0.5);
      for(;; m++){ const sm = (m + 0.5) * ss; if(sm >= sA + segL) break; const u = (sm - sA) / segL; if(u < 0) continue;
        K.box(null, c.slab, A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u - 0.29, A.z + (B.z - A.z) * u, 2.34, 0.19, 4.93, 0, ry, 0); } }
  }
  // 線分と四角の重なり（線分の t の範囲）
  function clipT(ax, az, bx, bz, r){ let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    for(const [p, q] of [[-dx, ax - r[0]], [dx, r[2] - ax], [-dz, az - r[1]], [dz, r[3] - az]]){
      if(Math.abs(p) < 1e-9){ if(q < 0) return null; continue; } const t = q / p; if(p < 0){ if(t > t0) t0 = t; } else { if(t < t1) t1 = t; } if(t0 >= t1) return null; }
    return [t0, t1]; }
  function trkInit(){
    const J = window.__JR, scene = window.__scene; if(!J || !J.ready || !scene) return; const lines = J.lines || []; if(!lines.length){ if(++TRK.tries > 40) TRK.init = true; return; }
    TRK.init = true; if(lite() || /[?&]trackkit=0/.test(location.search)) return;
    const DI = typeof dataIn === "function" ? dataIn : null;   // v356: このファイルからは見えない（いつも null）。以前は区間ごとに例外を投げて捕まえていて、それだけで1秒かかっていた
    const S = TRK.S, tiles = new Map(), put = (k, L, i, pr) => { let t = tiles.get(k); if(!t) tiles.set(k, t = []); t.push([L, i, pr]); };
    for(const L of lines){ if(!L.p || L.n < 2) continue;
      if(!L.s){ L.s = new Float64Array(L.n); for(let i = 1; i < L.n; i++) L.s[i] = L.s[i - 1] + Math.hypot(L.p[3 * i] - L.p[3 * i - 3], L.p[3 * i + 2] - L.p[3 * i - 1]); }
      for(let i = 0; i < L.n - 1; i++){
        const ax = L.p[3 * i], az = L.p[3 * i + 2], bx = L.p[3 * i + 3], bz = L.p[3 * i + 5];
        if(DI && !(DI(ax, az, 2) && DI(bx, bz, 2))) continue;
        let part = null; if(L.xg && (L.xg[i] || L.xg[i + 1])){ if(!L.xf) continue; part = [[0, 1]]; for(const r of L.xf){ const a = r[0] - i, b = r[1] - i; if(b <= 0 || a >= 1) continue; part = part.flatMap(([u, v]) => b <= u || a >= v ? [[u, v]] : [[u, a], [b, v]].filter(q => q[1] - q[0] > 0.02)); } if(!part.length) continue; }   // 踏切板の外の分だけ作る
        if(L.tun && L.tun[i] && L.tun[i + 1] && L.hs) continue;
        if(L.stn && L.stn[i] && L.stn[i + 1]) continue;
        // v356: 升の番号は数で持つ（線路の点 14 万か所ごとに文字列と Set を作っていて、始める前に約 1 秒かかっていた）。入れる順番は同じ
        const k0 = (Math.floor(ax / S) + 32768) * 65536 + Math.floor(az / S) + 32768, k1 = (Math.floor(bx / S) + 32768) * 65536 + Math.floor(bz / S) + 32768;
        for(const pr of part || [null]){ put(k0, L, i, pr); if(k1 !== k0) put(k1, L, i, pr); } } }
    for(const [key, segs] of tiles){ const tx = Math.floor(key / 65536) - 32768, tz = key % 65536 - 32768, rect = [tx * S, tz * S, tx * S + S, tz * S + S];
      lazy({ x: rect[0] + S / 2, z: rect[1] + S / 2, near: TRK.near, far: TRK.far, track: true, rect,
        build(K){ for(const { obj, r } of ROOFS){ obj.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(); K.roofs.push(Object.assign({}, r, { inv: r.inv ? r.inv.clone().multiply(inv) : inv })); }
          for(const [L, i, pr] of segs){ const p = L.p, ct = clipT(p[3 * i], p[3 * i + 2], p[3 * i + 3], p[3 * i + 5], rect); if(ct && pr){ ct[0] = Math.max(ct[0], pr[0]); ct[1] = Math.min(ct[1], pr[1]); } if(ct && ct[1] - ct[0] > 1e-3) trackSeg(K, L, i, ct[0], ct[1], L.s[i]); } },
        opt: { name: "stakitTrack", skyQ: 1 } }, scene); }
    console.log("trackkit tiles", tiles.size);
  }
  const LAZY = []; let lazyT = 0;
  function lazy(item, parent){ item.parent = parent; item.mesh = null; LAZY.push(item); }
  function tick(cam){ if(!TRK.init) try { trkInit(); } catch(e){ TRK.init = true; console.warn("trackkit", e); }
    if(!LAZY.length || !cam) return; const now = performance.now(); if(now - lazyT < 700) return; lazyT = now;
    let built = 0, builtT = 0, cut = false;
    // 近い順に作る（走っている電車からでも前のタイルが先にできる）
    const order = LAZY.map(it => [Math.hypot(cam.x - it.x, cam.z - it.z), it]).sort((a, b) => a[0] - b[0]);
    let kL = [1, 1, 0.6, 0, 0][window.__LITE_LV | 0]; if(kL === undefined) kL = 1;   // v212: LITE_LV は app.js の包みの中なので window から読む（以前は読めず、効いていなかった）   // v209: 軽さ 3・4 は作り込みを作らない   // v194: スマホの軽さの段で作る距離を縮める
    for(const [d, it] of order){ const near = (it.near || 650) * kL, far = (it.far || 900) * kL;
      if(!it.mesh && d < near && (it.track ? builtT < 2 : built < 1)){ try { const K = Kit(); it.build(K); const g = new THREE.Group(); g.name = "stakitLazy"; K.build(g, Object.assign({ name: "stakit" }, it.opt || {})); it.parent.add(g); it.mesh = g; } catch(e){ console.warn("stakit lazy", e); it.mesh = new THREE.Group(); }
        if(it.track){ builtT++; cut = true; } else built++; }
      else if(it.mesh && d > far){ it.parent.remove(it.mesh); it.mesh.traverse(o => { if(o.geometry) o.geometry.dispose(); }); it.mesh = null; if(it.track) cut = true; } }
    if(cut) cutRefresh(); }
  return { lazy, tick, LAZY, Kit, deferSky, skyStep, skyAway, SW, skyBake, skyLog: SKY_LOG, get skyPending(){ return SKY_JOBS.length; }, trackSeg, trkCols, holdLabels, freeLabels, cutMat, worldRoofs, ROOFS, TRK, CUT, screenFence, ceiling, numSign, exitSign, texMat, paint, surface, label, glass, cols, platform, canopy, bench, vending, recycle, display, hang, nameSign, endFence, clock, rect, txt, U, pbr };
})();
window.__StaKit = StaKit;
