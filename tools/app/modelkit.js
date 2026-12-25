/* ---------------- ModelKit: Blender などで作った 3D モデル（GLB・glTF）を街に入れる仕組み（v337） ----------------
   ・街に入れる物は data/models/<名前>/model.json と .glb（一覧は data/models/index.json）。Windows 版では、利用者の models フォルダーの物も同じ決まりで読む。
   ・決まり（単位・向き・原点・当たり判定・動き・差し替え）は docs/MODELS.md。長さは m、上は +Y、正面は glTF の +Z（Blender では手前＝テンキー 1 の向き）。
   ・プログラムを書き足さずに、置く・差し替える・元の建物を消す・当たり判定を付けることができる。
   app.js の囲みの中に入る。ここでは定義だけを行い、scene などは使う時に見る */
const ModelKit = (() => {
  const LAT0 = 34.66551000032155, LON0 = 133.91967999999633, KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 110540, D2R = Math.PI / 180;
  const KINDS = { building: { shadow: true, col: "box" }, station: { shadow: true, col: "box" }, shop: { shadow: true, col: "box" }, vehicle: { shadow: true, col: "box" }, furniture: { shadow: true, col: "none" }, prop: { shadow: true, col: "box" } };
  const NAME = /^[\w.\-/ ()\u3040-\u30ff\u4e00-\u9fff]+\.(glb|gltf)$/i;
  const list = [], files = new Map(), slots = new Map(), cuts = [], floors = [], live = [], mixers = [], hosts = [];
  let started = null, loaderP = null, placed = false, root = null, slow = 0, nightK = -1;
  const num = (v, d) => Number.isFinite(v) ? v : d, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const warn = (e, t) => { e.notes.push(t); console.warn("model " + e.id + ": " + t); };

  /* ---------- 一覧を読む ---------- */
  function ready(){ return started || (started = Promise.resolve().then(start)); }
  async function start(){
    if(PAGE === "menu") return;
    const want = new Set((new URLSearchParams(location.search).get("models") || "").split(",").filter(Boolean));   // ?models=名前 … 一覧で止めてある見本も出す（確認用）
    try {
      const r = await fetch("data/models/index.json"), ix = r.ok ? await r.json() : { models: [] };
      await Promise.all((ix.models || []).filter(m => m.enabled !== false || want.has(m.id)).map(async m => { const base = "data/models/" + m.id + "/", e = entry(m.id, base); try { const q = await fetch(base + "model.json"); if(!q.ok) throw new Error("model.json がありません"); take(e, await q.json()); } catch(x){ fail(e, x); } }));
    } catch(e){ console.warn("models", e); }
    const D = window.__desktop && window.__desktop.userModels; if(D) for(const m of D) user(m);
  }
  function entry(id, base){ const e = { id, base, def: null, name: id, state: "読み込み前", notes: [], objs: [], tag: "mk:" + id }; list.push(e); return e; }
  function user(m){ const e = entry(m.id, m.base); if(m.error) return fail(e, new Error(m.error)); try { take(e, m.def); } catch(x){ fail(e, x); } }
  function fail(e, x){ e.state = "使えません: " + (x && x.message || x); console.warn("model " + e.id, x && x.message || x); }
  /* model.json を確かめて、使う形にそろえる。分からない書き方は、理由を付けて断る */
  function take(e, d){
    if(!d || typeof d !== "object") throw new Error("model.json の形が違います");
    if(d.enabled === false && e.id.startsWith("user/")){ e.state = "止めてあります（enabled: false）"; return; }
    const k = KINDS[d.kind || "prop"]; if(!k) throw new Error("kind は " + Object.keys(KINDS).join("・") + " のどれかにしてください");
    const file = (f) => { if(typeof f !== "string" || !NAME.test(f) || f.includes("..") || f.startsWith("/")) throw new Error("file の名前が使えません: " + f); return e.base + f; };
    const U = { m: 1, cm: 0.01, mm: 0.001, inch: 0.0254, ft: 0.3048 }, unit = U[d.unit || "m"]; if(!unit) throw new Error("unit は m・cm・mm・inch・ft のどれかにしてください");
    const FR = { "+z": 0, "-z": Math.PI, "+x": -Math.PI / 2, "-x": Math.PI / 2 }, fr = FR[d.front || "+z"]; if(fr === undefined) throw new Error("front は +z・-z・+x・-x のどれかにしてください");
    e.name = String(d.name || e.id).slice(0, 80);
    e.def = { kind: d.kind || "prop", url: file(d.file), unit, scale: clamp(num(d.scale, 1), 1e-4, 1e4), front: fr, zup: d.up === "z", origin: ["floor", "asis", "center"].includes(d.origin) ? d.origin : "floor", fit: d.fit && typeof d.fit === "object" ? d.fit : null,
      shadow: d.shadow !== false && k.shadow, far: d.distance > 0 ? clamp(d.distance, 20, 6000) : 0, col: d.collider === undefined ? k.col : d.collider, anim: d.animation === undefined ? "all" : d.animation, night: d.night === true,
      lod: Array.isArray(d.lod) ? d.lod.slice(0, 4).map(l => ({ url: file(l.file), from: clamp(num(l.from, 100), 5, 6000) })).sort((a, b) => a.from - b.from) : [], place: (Array.isArray(d.place) ? d.place : d.place ? [d.place] : []).slice(0, 2000).map(spot) };
    for(const c of Array.isArray(d.clear) ? d.clear : []){ const p = xz(c); if(Array.isArray(c.area) && c.area.length > 2) cuts.push({ e, poly: c.area.map(q => { const v = xz(q); return [v[0], v[1]]; }) }); else cuts.push({ e, x: p[0], z: p[1], r: clamp(num(c.r, 10), 1, 300) }); }
    const R = d.replace; if(R){ if(typeof R.file === "string") files.set(R.file.replace(/^data\/life\//, "").replace(/\.glb$/i, ""), e); if(typeof R.vehicle === "string"){ slots.set(R.vehicle, e); for(const h of hosts) if(h.slot === R.vehicle) dress(h); } }
    e.state = "読み込み待ち"; }
  /* 場所: 緯度・経度（lat・lon）か、街の座標（x = 東へ m、z = 南へ m。岡山駅前の電停が 0,0） */
  function xz(p){ if(Array.isArray(p)) return p.length > 1 && Math.abs(p[0]) > 20 && Math.abs(p[0]) < 50 && p[1] > 120 && p[1] < 150 ? [(p[1] - LON0) * KX, (LAT0 - p[0]) * KZ] : [num(p[0], 0), num(p[1], 0)];
    if(p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) return [(p.lon - LON0) * KX, (LAT0 - p.lat) * KZ]; if(p && Number.isFinite(p.x) && Number.isFinite(p.z)) return [p.x, p.z];
    if(p && Array.isArray(p.area)) return [0, 0]; throw new Error("場所は lat・lon か x・z で書いてください"); }
  function spot(p){ const q = xz(p); return { x: q[0], z: q[1], up: num(p.y, 0), alt: Number.isFinite(p.alt) ? p.alt : null, yaw: Math.PI - num(p.heading, 180) * D2R, s: clamp(num(p.scale, 1), 0.01, 100) }; }   // heading = 正面が向く方角（北 0・東 90・南 180）

  /* ---------- GLB を読む ---------- */
  function loader(){ return loaderP || (loaderP = new Promise((ok, ng) => { const s = document.createElement("script"); s.src = "vendor/GLTFLoader.r128.js"; s.onload = () => { try { ok(new THREE.GLTFLoader()); } catch(e){ ng(e); } }; s.onerror = () => ng(new Error("読み込み器がありません")); document.head.appendChild(s); })); }
  const raw = new Map();
  function parse(url){ let p = raw.get(url); if(!p){ p = fetch(encodeURI(url)).then(r => { if(!r.ok) throw new Error("ファイルがありません: " + url.split("/").pop()); return r.arrayBuffer(); }); raw.set(url, p); }
    return Promise.all([p, loader()]).then(([b, L]) => new Promise((ok, ng) => { const no = x => ng(new Error("GLB を読めません: " + (x && x.message || x))); try { L.parse(b.slice(0), url.slice(0, url.lastIndexOf("/") + 1), ok, no); } catch(x){ no(x); } })); }
  /* 材質をこのゲームの描き方に合わせる。描き先は線形のまま（app.js v94 の注）なので、色と絵は「見たままの値」で渡す。金属・粗さ・凹凸・陰の絵は glTF のまま使える */
  function finish(e, o){
    const D = e.def; if(!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    for(const m of ms){ if(m.userData.mk) continue; m.userData.mk = true; if(m.color) m.color.convertLinearToSRGB(); if(m.emissive) m.emissive.convertLinearToSRGB();
      for(const k of ["map", "emissiveMap"]) if(m[k]){ m[k].encoding = THREE.LinearEncoding; m[k].needsUpdate = true; } for(const k of ["map", "normalMap", "roughnessMap", "metalnessMap"]) if(m[k]) m[k].anisotropy = 4;
      if(m.envMapIntensity !== undefined) m.envMapIntensity = 0.7; if(/night|夜/i.test(m.name) || D.night){ m.userData.nightK = m.emissiveIntensity; e.night = e.night || []; e.night.push(m); } }
    const glass = ms.every(m => m.transparent); o.castShadow = D.shadow && !glass; o.receiveShadow = !glass; }
  /* 単位・上・正面・原点をそろえた箱に入れる。COL_ と FLOOR_ で始まる名前の形は、当たり判定と床にだけ使い、描かない */
  async function build(e, url, main){
    const g = await parse(url), D = e.def, src = g.scene || g.scenes[0], mid = new THREE.Group(), out = new THREE.Group(); if(!src) throw new Error("GLB の中に場面がありません");
    mid.add(src); out.add(mid); if(D.zup) src.rotation.x = -Math.PI / 2; mid.rotation.y = D.front; mid.scale.setScalar(D.unit * D.scale); out.updateMatrixWorld(true);
    const aux = [], B = new THREE.Box3(), b = new THREE.Box3(); let tris = 0, meshes = 0;
    src.traverse(o => { let a = null; for(let p = o; p && p !== src; p = p.parent){ if(/^COL_/i.test(p.name)) a = "col"; else if(/^FLOOR_/i.test(p.name)) a = "floor"; if(a) break; }
      if(!o.isMesh) return; if(!o.geometry.boundingBox) o.geometry.computeBoundingBox(); if(a){ aux.push([a, o]); return; }
      b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); B.union(b); meshes++; const ix = o.geometry.index; tris += (ix ? ix.count : o.geometry.attributes.position.count) / 3; finish(e, o); });
    if(!meshes) throw new Error("描く形がありません（COL_・FLOOR_ 以外の形が必要です）");
    if(D.fit){ const s = B.getSize(new THREE.Vector3()), f = D.fit.h > 0 ? D.fit.h / s.y : D.fit.w > 0 ? D.fit.w / s.x : D.fit.d > 0 ? D.fit.d / s.z : 1; mid.scale.multiplyScalar(f); B.min.multiplyScalar(f); B.max.multiplyScalar(f); }
    if(D.origin !== "asis"){ mid.position.y = -B.min.y; if(D.origin === "center"){ mid.position.x = -(B.min.x + B.max.x) / 2; mid.position.z = -(B.min.z + B.max.z) / 2; } B.translate(mid.position); }
    out.updateMatrixWorld(true); const boxes = aux.map(([t, o]) => ({ t, m: o.matrixWorld.clone(), b: o.geometry.boundingBox.clone() })); for(const [, o] of aux) o.parent.remove(o);
    const size = B.getSize(new THREE.Vector3());
    if(main){ e.size = [size.x, size.y, size.z].map(v => +v.toFixed(2)); e.tris = Math.round(tris); const m = Math.max(size.x, size.y, size.z);
      if(m > 600) warn(e, "大きさが " + Math.round(m) + " m あります。単位（unit）か縮尺を確かめてください"); else if(m < 0.03) warn(e, "大きさが " + (m * 100).toFixed(1) + " cm しかありません。単位（unit）か縮尺を確かめてください");
      if(tris > 300000) warn(e, "三角形が " + Math.round(tris / 1000) + " 千個あります。遠くの形（lod）を付けるか、Blender の「デシメート」で減らしてください"); }
    return { out, B, boxes, clips: g.animations || [], meshes }; }

  /* ---------- 街に置く（街を読み終えた所で 1 回） ---------- */
  async function place(){ await ready(); placed = true; if(!root){ root = new THREE.Group(); root.name = "models"; scene.add(root); } let n = 0; await Promise.all(list.map(async e => { if(e.def && !e.objs.length && e.def.place.length) try { await put(e); n++; } catch(x){ fail(e, x); } else if(e.def && !e.def.place.length) e.state = "差し替えに使います"; })); if(n) console.log("models", n); }
  async function put(e){
    const D = e.def, base = await build(e, D.url, true), moving = D.anim !== "none" && base.clips.length > 0, skinned = has(base.out, o => o.isSkinnedMesh), R = base.B.getBoundingSphere(new THREE.Sphere()).radius;
    const lods = []; for(const l of D.lod) lods.push({ from: l.from, b: await build(e, l.url, false) });
    const far = D.far || clamp(R * 90, 150, 4000);
    if(D.place.length >= 4 && !moving && !skinned && !lods.length && root){   // 同じ物をたくさん置く時は、まとめて描く
      base.out.traverse(o => { if(!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, D.place.length), M = new THREE.Matrix4(), W = new THREE.Matrix4(); D.place.forEach((p, i) => { pose(p, M, e); m.setMatrixAt(i, W.multiplyMatrices(M, o.matrixWorld)); }); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.frustumCulled = false; root.add(m); e.objs.push(m); });
      const M = new THREE.Matrix4(); D.place.forEach(p => { pose(p, M, e); solid(e, base, M); });
    } else for(let i = 0; i < D.place.length; i++){
      const b = i === 0 ? base : moving || skinned ? await build(e, D.url, false) : { ...base, out: base.out.clone(true) }, h = new THREE.Group(), M = new THREE.Matrix4(); pose(D.place[i], M, e); M.decompose(h.position, h.quaternion, h.scale); h.name = "model:" + e.id;
      h.add(b.out); const L = [{ from: 0, o: b.out }]; for(const l of lods){ const o = l.b.out.clone(true); o.visible = false; h.add(o); L.push({ from: l.from, o }); }
      if(!moving && !skinned) h.traverse(o => { if(o !== h){ o.updateMatrix(); o.matrixAutoUpdate = false; } }); root.add(h); h.updateMatrixWorld(true); solid(e, base, h.matrixWorld);
      const u = { e, h, L, far: far + R, R, mix: null, x: h.position.x, y: h.position.y + R, z: h.position.z }; if(moving) u.mix = play(e, b.out, b.clips); live.push(u); e.objs.push(h);
      if(b.meshes > 6 && !moving && !skinned && !lods.length) Batch.add(h, { wait: 20 }); }
    e.state = "置きました（" + D.place.length + " か所・" + e.size.join("×") + " m・三角形 " + e.tris.toLocaleString() + (moving ? "・動きあり" : "") + "）" + (e.notes.length ? " 注意: " + e.notes.join("。") : ""); }
  const has = (o, f) => { let r = false; o.traverse(c => { if(f(c)) r = true; }); return r; };
  function pose(p, M, e){ let y = p.alt; if(y === null){ y = Car.hAt(p.x, p.z); if(!Number.isFinite(y)){ y = 0; warn(e, "この場所の地面の高さが分かりません（収録範囲の外）。alt で高さを書いてください"); } y += p.up; }
    return M.compose(new THREE.Vector3(p.x, y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw), new THREE.Vector3(p.s, p.s, p.s)); }
  function play(e, o, clips){ const A = e.def.anim, mx = new THREE.AnimationMixer(o), names = Array.isArray(A) ? A : typeof A === "string" && A !== "all" ? [A] : A && A.play ? [].concat(A.play) : null, use = names ? clips.filter(c => names.includes(c.name)) : clips;
    if(names && !use.length) warn(e, "動き「" + names.join("・") + "」がありません。入っている動き: " + clips.map(c => c.name).join("・")); for(const c of use){ const a = mx.clipAction(c); if(A && A.loop === false){ a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.timeScale = A && num(A.speed, 1) || 1; a.play(); } mixers.push(mx); return mx; }

  /* ---------- 当たり判定・床 ---------- */
  function solid(e, b, W){
    if(e.def.col === "none") return; const cols = b.boxes.filter(q => q.t === "col"), fl = b.boxes.filter(q => q.t === "floor");
    if(cols.length) for(const q of cols) wall(e, new THREE.Matrix4().multiplyMatrices(W, q.m), q.b); else if(e.def.col === "box") wall(e, W, b.B);
    for(const q of fl) floors.push(plane(e, new THREE.Matrix4().multiplyMatrices(W, q.m), q.b)); }
  function wall(e, M, b){
    const c = b.getCenter(new THREE.Vector3()).applyMatrix4(M), h = b.getSize(new THREE.Vector3()).multiplyScalar(0.5), E = M.elements; let y0 = 1e9, y1 = -1e9; const v = new THREE.Vector3();
    for(let i = 0; i < 8; i++){ v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(M); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    /* 平らな面に落とした時に長い 2 本の軸を、箱の向きにする（Z が上の形でも同じに動く） */
    const ax = [0, 1, 2].map(k => { const x = E[k * 4], y = E[k * 4 + 1], z = E[k * 4 + 2]; return { x, z, h: h.getComponent(k), flat: Math.hypot(x, z), up: Math.abs(y) }; }).sort((p, q) => p.up / (p.flat + p.up + 1e-9) - q.up / (q.flat + q.up + 1e-9)), A = ax[0], C = ax[1];
    const hl = A.h * A.flat, hw = C.h * C.flat, L = A.flat || 1, ux = A.x / L, uz = A.z / L; WCol.add(c.x, c.z, ux, uz, hl, hw, y0, y1, e.tag);
    if(Car.addBlock && hl * hw < 40000) for(let s = -hl; s <= hl + 0.01; s += Math.min(0.9, Math.max(0.2, hl))) for(let t = -hw; t <= hw + 0.01; t += Math.min(0.9, Math.max(0.2, hw))) Car.addBlock(c.x + ux * s - uz * t, c.z + uz * s + ux * t, 0, y0, y1); }
  function plane(e, M, b){ const a = new THREE.Vector3(b.min.x, b.max.y, b.min.z).applyMatrix4(M), u = new THREE.Vector3(b.max.x, b.max.y, b.min.z).applyMatrix4(M).sub(a), v = new THREE.Vector3(b.min.x, b.max.y, b.max.z).applyMatrix4(M).sub(a); return { e, a, u, v, d: u.x * v.z - u.z * v.x }; }
  /* 歩ける床の高さ（FLOOR_ の形。平ら・坂のどちらも）。今の足の高さ y から 0.55m 以内の一番近い床。無ければ null */
  function floor(x, z, y){ if(!floors.length || y === undefined) return null; let best = null; for(const f of floors){ if(!f.d) continue; const dx = x - f.a.x, dz = z - f.a.z, s = (dx * f.v.z - dz * f.v.x) / f.d, t = (f.u.x * dz - f.u.z * dx) / f.d; if(s < 0 || s > 1 || t < 0 || t > 1) continue; const h = f.a.y + f.u.y * s + f.v.y * t; if(Math.abs(h - y) < 0.55 && (best === null || Math.abs(h - y) < Math.abs(best - y))) best = h; } return best; }

  /* ---------- 元の建物を消す（model.json の clear）。建物は三角形のつながりで 1 棟ずつに分かれていて、輪郭の真ん中が指定の中に入る棟だけを消す ---------- */
  const inCut = (x, z) => cuts.some(c => c.poly ? poly(c.poly, x, z) : (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) <= c.r * c.r);
  const poly = (Q, x, z) => { let r = false; for(let i = 0, j = Q.length - 1; i < Q.length; j = i++){ const a = Q[i], b = Q[j]; if((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
  const gone = [];   // 消した棟の範囲
  const inGone = (x, z, m = 0.6) => gone.some(g => x > g[0] - m && x < g[1] + m && z > g[2] - m && z < g[3] + m);
  function cutChunk(c, q){
    if(!cuts.length || c.count < 3) return 0; const o = c.origin, s = c.scale, nv = c.count; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for(let v = 0; v < nv; v++){ const x = o[0] + q[v * 3] * s, z = o[2] + q[v * 3 + 2] * s; if(x < x0) x0 = x; if(x > x1) x1 = x; if(z < z0) z0 = z; if(z > z1) z1 = z; }
    if(!cuts.some(k => k.poly ? k.poly.some(p => p[0] > x0 - 200 && p[0] < x1 + 200 && p[1] > z0 - 200 && p[1] < z1 + 200) : k.x + k.r > x0 && k.x - k.r < x1 && k.z + k.r > z0 && k.z - k.r < z1)) return 0;
    const id = new Map(), par = [], vid = new Int32Array(nv), f = i => { while(par[i] !== i){ par[i] = par[par[i]]; i = par[i]; } return i; };
    for(let v = 0; v < nv; v++){ const k = ((q[v * 3] + 32768) * 65536 + (q[v * 3 + 1] + 32768)) * 65536 + (q[v * 3 + 2] + 32768); let j = id.get(k); if(j === undefined){ j = par.length; par.push(j); id.set(k, j); } vid[v] = j; }
    for(let t = 0; t + 2 < nv; t += 3){ const a = f(vid[t]); par[f(vid[t + 1])] = a; par[f(vid[t + 2])] = a; }
    const C = new Map(); for(let t = 0; t + 2 < nv; t += 3){ const r = f(vid[t]); let g = C.get(r); if(!g) C.set(r, g = { T: [], b: [1e9, -1e9, 1e9, -1e9] }); g.T.push(t); for(let d = 0; d < 3; d++){ const x = o[0] + q[(t + d) * 3] * s, z = o[2] + q[(t + d) * 3 + 2] * s; g.b[0] = Math.min(g.b[0], x); g.b[1] = Math.max(g.b[1], x); g.b[2] = Math.min(g.b[2], z); g.b[3] = Math.max(g.b[3], z); } }
    let n = 0; for(const g of C.values()){ if(!inCut((g.b[0] + g.b[1]) / 2, (g.b[2] + g.b[3]) / 2)) continue; gone.push(g.b);
      for(const t of g.T){ const P = [0, 1, 2].map(d => [o[0] + q[(t + d) * 3] * s, o[2] + q[(t + d) * 3 + 2] * s]); free(P); for(let d = 3; d < 9; d++) q[t * 3 + d] = q[t * 3 + (d % 3)]; n++; } }
    return n; }
  /* 消した建物があった所の、車と人の当たりも外す（屋根の三角形の下の 1m 升） */
  function free(P){ const [a, b, c] = P, d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if(Math.abs(d) < 0.02 || !Car.clearBlock) return;
    for(let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]) + 1; x++) for(let z = Math.floor(Math.min(a[1], b[1], c[1])); z <= Math.max(a[1], b[1], c[1]) + 1; z++){ const px = x + 0.5, pz = z + 0.5, l = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (pz - c[1])) / d, m = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (pz - c[1])) / d; if(l >= -0.3 && m >= -0.3 && l + m <= 1.3) Car.clearBlock(px, pz, 0); } }

  /* ---------- 差し替え: 車両 ----------
     host(箱, "tram:t3005") を車両を作った所で呼ぶ。model.json の replace.vehicle が同じ名前なら、外から見る時だけモデルを描く
     （運転台・車内にいる時は元の形。扉・乗り降り・走り方は元のまま）。モデルの原点は、元の車体の原点（線路・路面の高さ、車体の真ん中） */
  const attached = (o) => { while(o.parent) o = o.parent; return !!o.isScene; };
  function host(o, slot){ if(!o || PAGE === "menu") return; const now = performance.now(); for(let i = hosts.length - 1; i >= 0; i--){ const h = hosts[i]; if(h.o === o){ if(h.slot === slot) return; strip(h); hosts.splice(i, 1); } else if(now - h.t > 20000 && !attached(h.o)) hosts.splice(i, 1); }
    const h = { o, slot, t: now, m: null, on: false }; hosts.push(h); if(slots.has(slot)) dress(h); else ready().then(() => { if(slots.has(slot) && !h.m) dress(h); }); }
  function strip(h){ h.o.okaOnly = null; if(h.m) h.o.remove(h.m); h.m = null; h.on = false; }
  async function dress(h){ const e = slots.get(h.slot); try { const b = await build(e, e.def.url, true); if(!hosts.includes(h) || h.m) return; h.m = b.out; h.m.okaNoBatch = true; h.m.name = "model:" + e.id; h.box = b.B; h.o.add(h.m); h.only = [h.m]; h.m.visible = false; e.state = "「" + h.slot + "」の代わりに使っています（" + e.size.join("×") + " m・三角形 " + e.tris.toLocaleString() + "）" + (e.notes.length ? " 注意: " + e.notes.join("。") : ""); if(b.clips.length && e.def.anim !== "none") play(e, b.out, b.clips); } catch(x){ fail(e, x); } }
  const lp = new THREE.Vector3();
  function outside(h, cam){ h.o.updateWorldMatrix(true, false); lp.copy(cam.position); h.o.worldToLocal(lp); const b = h.box; return !(lp.x > b.min.x - 0.15 && lp.x < b.max.x + 0.15 && lp.z > b.min.z - 0.3 && lp.z < b.max.z + 0.3 && lp.y > b.min.y - 0.5 && lp.y < b.max.y + 0.1); }

  /* ---------- 差し替え: 生活モードの家具・設備（data/life/*.glb）。replace.file に元のファイルの名前 ---------- */
  async function file(name){ await ready(); const e = files.get(name); if(!e) return null; try { const b = await build(e, e.def.url, true); e.state = "「" + name + "」の代わりに使っています（" + e.size.join("×") + " m）"; return b.out; } catch(x){ fail(e, x); return null; } }

  /* ---------- 毎コマ ---------- */
  function tick(dt, cam){
    if(!live.length && !hosts.length) return; const now = performance.now(), full = now - slow > 250; if(full) slow = now;
    for(const u of live){ const d = Math.hypot(u.x - cam.position.x, u.y - cam.position.y, u.z - cam.position.z); if(full){ u.h.visible = d < u.far; if(u.L.length > 1 && u.h.visible){ let k = 0; for(let i = 0; i < u.L.length; i++) if(d - u.R >= u.L[i].from) k = i; u.L.forEach((l, i) => { l.o.visible = i === k; }); } } if(u.mix && u.h.visible && d < Math.max(300, u.R * 30)) u.mix.update(Math.min(dt, 0.1)); }
    for(const h of hosts) if(h.m){ const v = outside(h, cam); if(v !== h.on){ h.on = v; h.m.visible = v; h.o.okaOnly = v ? h.only : null; } }
    if(full){ const k = clamp(Env.NIGHT_U.value, 0, 1); if(Math.abs(k - nightK) > 0.02){ nightK = k; for(const e of list) if(e.night) for(const m of e.night) m.emissiveIntensity = m.userData.nightK * k; } } }
  /* Windows 版の設定画面の「読み直す」: 利用者のモデルだけを読み直す（元の建物を消す指定と車の当たりは、次に街を開いた時に変わる） */
  async function reload(defs){
    for(let i = list.length - 1; i >= 0; i--){ const e = list[i]; if(!e.id.startsWith("user/")) continue; for(const o of e.objs){ Batch.drop(o); o.parent && o.parent.remove(o); } for(let k = live.length - 1; k >= 0; k--) if(live[k].e === e) live.splice(k, 1); for(let k = floors.length - 1; k >= 0; k--) if(floors[k].e === e) floors.splice(k, 1); WCol.clear(e.tag); if(e.def) raw.delete(e.def.url); for(const [k, v] of slots) if(v === e) slots.delete(k); for(const [k, v] of files) if(v === e) files.delete(k); list.splice(i, 1);
      for(const h of hosts) if(h.m && !slots.has(h.slot)) strip(h); }
    for(const m of defs || []) user(m); nightK = -1; if(placed) await place(); return out(); }
  const out = () => list.map(e => ({ id: e.id, name: e.name, state: e.state, size: e.size || null, tris: e.tris || 0, notes: e.notes.slice() }));
  if(typeof window !== "undefined" && window.OKA_PAGE !== "menu") ready();
  return { ready, place, tick, host, file, floor, cutChunk, inCut, inGone, reload, list: out, toXZ: (lat, lon) => [(lon - LON0) * KX, (LAT0 - lat) * KZ], toLatLon: (x, z) => [LAT0 - z / KZ, LON0 + x / KX], get cuts(){ return cuts.length; }, get root(){ return root; } };
})();
window.__ModelKit = ModelKit;
