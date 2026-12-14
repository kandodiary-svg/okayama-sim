// v214: バス停の上屋・ベンチの置き場所を、街を読み込んだブラウザの中で決める（tools/tests/repl.js の命令として実行。MODE=heli）。
//   入力 tools/pipeline/fgprops/bstop_osm.json（bstop_osm.py）→ 結果は window.__BSout（data/busstopfurn.json の中身）
//   1 か所ずつ: その場所へ飛んで読み込みを待ち、標柱の後ろ（バスの進む向きの手前）の歩道で、
//   ・車道・建物に掛からない（FgStreet.free）、車道の端から 0.3m（上屋の屋根は 0.15m）・車線の中心から 2.0m 以上離れる
//   ・地面が平ら（高低差 0.25m 以内）、近くに歩道があれば歩道（走行格子の種類 2）の上
//   ・前から車道が見える（間に壁・小屋が無い）
//   ・街の物（木・電柱・街灯・植え込み・柵・看板など）に当たらない: 上から下へ（高さ 3.3m から）と、横へ（高さ 0.5/1.3/2.1m）の光線で調べる
//   ・真上に何もない（建物の中・屋根や高架の下には置かない）
//   を満たす中で、標柱にいちばん近い所を選ぶ。上屋 4.5×2.0m、ベンチ 1.9×0.6m（向きは道の方）。どこにも置けなければ置かない。
window.__BSP = (() => {
  const FgStreet = window.__FgStreet, Car = window.__Car, Traffic = window.__Traffic;
  const R = new THREE.Raycaster(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const SKIP = new Set(["sky", "mark", "fgs", "water"]);
  const DS = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });   // 光線は裏からも当てる（建物の中から上へ向けた光線が屋根の裏に当たるように）。調べる時だけの写しに使う
  function meshesNear(x, z, r){
    const out = [], c = new THREE.Vector3(); __world.updateMatrixWorld(true);
    const live = g => g && g.attributes.position && Object.values(g.attributes).every(a => a.array || (a.data && a.data.array)) && (!g.index || g.index.array);   // 描いたあと配列を捨てた形（光線が当てられない）は除く
    const SCN = new Set(["streetprops", "shopfronts", "shopsigns"]);   // world の外（scene）にある動かない物: 駅前の藤棚・上屋・植え込み、店構え・看板
    const roots = [__world, ...__scene.children.filter(o => SCN.has(o.name))]; __scene.updateMatrixWorld(true);
    for(const root of roots) root.traverse(o => { if(!o.isMesh || SKIP.has(o.name) || !live(o.geometry)) return; for(let p = o; p; p = p.parent) if(!p.visible) return;
      if(o.isInstancedMesh){   // 1 体ずつの普通の形に分ける（three.js の InstancedMesh の光線は全部の体を調べるので遅い）。近くの体だけ
        const g = o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); const m = new THREE.Matrix4();
        for(let i = 0; i < o.count; i++){ o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); c.copy(g.boundingSphere.center).applyMatrix4(m);
          if(Math.hypot(c.x - x, c.z - z) - g.boundingSphere.radius * m.getMaxScaleOnAxis() < r){ const q = new THREE.Mesh(g, DS); q.name = o.name; q.matrixAutoUpdate = false; q.matrixWorld.copy(m); out.push(q); } }
        return; }
      const g = o.geometry; if(!g) return; if(!g.boundingSphere) g.computeBoundingSphere(); const bs = g.boundingSphere; if(!bs) return;
      c.copy(bs.center).applyMatrix4(o.matrixWorld); if(!(Math.hypot(c.x - x, c.z - z) - bs.radius * o.matrixWorld.getMaxScaleOnAxis() < r)) return;
      const P = g.attributes.position, I = g.index, nt = I ? I.count / 3 : P.count / 3;
      if(nt < 4000){ const q = new THREE.Mesh(g, DS); q.name = o.name || (o.parent && o.parent.name) || ""; q.matrixAutoUpdate = false; q.matrixWorld.copy(o.matrixWorld); out.push(q); return; }
      // 大きな形（街じゅうの橋・道路をまとめた形など）は、この近くの三角形だけを切り出す（全部の三角形に光線を当てると遅い）
      const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], keep = [];
      for(let t = 0; t < nt; t++){ for(let e = 0; e < 3; e++) v[e].fromBufferAttribute(P, I ? I.getX(t * 3 + e) : t * 3 + e).applyMatrix4(o.matrixWorld);
        if(Math.max(v[0].x, v[1].x, v[2].x) < x - r || Math.min(v[0].x, v[1].x, v[2].x) > x + r || Math.max(v[0].z, v[1].z, v[2].z) < z - r || Math.min(v[0].z, v[1].z, v[2].z) > z + r) continue;
        for(const q of v) keep.push(q.x, q.y, q.z); }
      if(!keep.length) return;
      const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3)); g2.computeBoundingSphere();
      const q = new THREE.Mesh(g2, DS); q.name = o.name || (o.parent && o.parent.name) || ""; q.matrixAutoUpdate = false; q.updateMatrixWorld(); out.push(q); });
    return out;
  }
  function hit(M, o, d, far){ R.set(o, d); R.far = far; R.near = 0; const h = R.intersectObjects(M, false); return h.length ? h[0] : null; }
  // 停留所のまわり（標柱から ±9m、0.25m 升）の下調べ: 地面の高さ・路面の区分・置けるか（FgStreet.free）・車線の中心までの距離・
  //   上から下への光線の当たり（地面から 3.4m 以下にある物の高さ）・上への光線（建物・屋根・高架 / 低い枝葉）
  const HS = 9, ST = 0.25, NN = Math.round(HS * 2 / ST) + 1;
  function raster(M, x0, z0, yref){
    const n = NN * NN, A = { x0: x0 - HS, z0: z0 - HS, h: new Float32Array(n), k: new Int8Array(n), ok: new Uint8Array(n), lane: new Float32Array(n), down: new Float32Array(n), dveg: new Uint8Array(n), up: new Uint8Array(n), vlow: new Float32Array(n) };
    for(let j = 0; j < NN; j++) for(let i = 0; i < NN; i++){ const c = j * NN + i, x = A.x0 + i * ST, z = A.z0 + j * ST;
      const h = Car.hAt(x, z, yref); A.h[c] = h; A.k[c] = Car.kindAt(x, z, h); A.ok[c] = FgStreet.free(x, z) ? 1 : 0; A.lane[c] = 99; A.down[c] = 0; A.vlow[c] = 99;
      if(!A.ok[c] || A.k[c] === 1 || !(h === h)) continue;
      A.lane[c] = Traffic.ready ? Traffic.laneDist(x, z, h, 4) : 99; A.down[c] = -1; }   // 光線は使う升だけ後で（rays）
    A.M = M;
    return A;
  }
  function rays(A, c){   // 升 c の光線（初めて使う時に）
    if(A.down[c] !== -1) return; const i = c % NN, j = (c - i) / NN, x = A.x0 + i * ST, z = A.z0 + j * ST, h = A.h[c], M = A.M; A.down[c] = 0;
    const d = hit(M, V(x, h + 3.4, z), V(0, -1, 0), 4); if(d && d.point.y > h + 0.15){ A.down[c] = d.point.y - h; A.dveg[c] = d.object.name === "veg" ? 1 : 0; }
    R.set(V(x, h + 1.0, z), V(0, 1, 0)); R.far = 40; R.near = 0;
    for(const q of R.intersectObjects(M, false)){ if(q.object.name === "veg"){ A.vlow[c] = Math.min(A.vlow[c], 1.0 + q.distance); } else { A.up[c] = 1; break; } }
  }
  const at = (A, x, z) => { const i = Math.round((x - A.x0) / ST), j = Math.round((z - A.z0) / ST); return i < 0 || j < 0 || i >= NN || j >= NN ? -1 : j * NN + i; };
  // 長方形（中心 cx,cz・向き a・幅 w（x）奥行 dp（z）・高さ opt.h）が置けるか
  function test(M, A, cx, cz, a, w, dp, opt){
    const ca = Math.cos(a), sa = Math.sin(a), P = (lx, lz) => [cx + lx * ca + lz * sa, cz - lx * sa + lz * ca];
    let ymin = 1e9, ymax = -1e9;
    const nx = Math.ceil(w / 0.25), nz = Math.ceil(dp / 0.25);
    for(let ix = 0; ix <= nx; ix++) for(let iz = 0; iz <= nz; iz++){
      const [x, z] = P(-w / 2 + w * ix / nx, -dp / 2 + dp * iz / nz), c = at(A, x, z); if(c < 0) return "far";
      if(!A.ok[c] || A.k[c] === 1 || !(A.h[c] === A.h[c])) return "free"; if(opt.walk && A.k[c] !== 2) return "walk";
      if(A.lane[c] < opt.lane) return "lane"; const y = A.h[c]; ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
    if(ymax - ymin > 0.25) return "slope";
    for(let lx = -w / 2 - 0.3; lx <= w / 2 + 0.3 + 1e-6; lx += 0.25){ const [x, z] = P(lx, -dp / 2 - opt.kerb), c = at(A, x, z); if(c >= 0 && A.k[c] === 1) return "kerb"; }   // 前（道の側）の縁から車道まで kerb m
    if(opt.pole){ const dx = opt.pole[0] - cx, dz = opt.pole[1] - cz, lx = dx * ca - dz * sa, lz = dx * sa + dz * ca; if(Math.abs(lx) < w / 2 + 0.35 && Math.abs(lz) < dp / 2 + opt.poleGap) return "pole"; }   // ベンチは標柱の真ん前・真後ろを空ける（横に並べる）。上屋は屋根の前に標柱が立ってよい
    for(const q of opt.taken){ if(Math.hypot(q[0] - cx, q[1] - cz) < q[2] + Math.hypot(w, dp) / 2 + 0.3) return "taken"; }
    for(let ix = 0; ix <= nx; ix++) for(let iz = 0; iz <= nz; iz++){
      const [x, z] = P(-w / 2 + w * ix / nx, -dp / 2 + dp * iz / nz), c = at(A, x, z); rays(A, c);
      if(A.down[c] && !(A.dveg[c] && A.down[c] > opt.h + 0.6)) return "down";
      if(A.up[c]) return "roof"; if(A.vlow[c] < opt.h + 1.2) return "lowveg"; }
    const y0 = (ymin + ymax) / 2;
    // 道の方が見える（前から車道の端までの間に壁・小屋などが無い）
    for(const lx of [-w / 2 + 0.2, 0, w / 2 - 0.2]){ let far = 0; for(let q = 0.25; q < 8.5; q += 0.25){ const [x, z] = P(lx, -dp / 2 - q), c = at(A, x, z); if(c < 0) break; if(A.k[c] === 1){ far = q; break; } }
      if(!far) return "noroad"; const [ax, az] = P(lx, -dp / 2 - 0.05), [bx, bz] = P(lx, -dp / 2 - 1); if(hit(M, V(ax, y0 + 1.0, az), V(bx - ax, 0, bz - az).normalize(), far)) return "view"; }
    // 横への光線（細い柱・幹は上からの光線では当たらないことがある）
    const L = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az), d = V((bx - ax) / len, 0, (bz - az) / len);
      for(const hy of opt.hy){ if(hit(M, V(ax, y0 + hy, az), d, len) || hit(M, V(bx, y0 + hy, bz), d.clone().negate(), len)) return "side"; } return null; };
    for(let lz = -dp / 2 - 0.1; lz <= dp / 2 + 0.1 + 1e-6; lz += (dp + 0.2) / Math.ceil((dp + 0.2) / 0.45)){ const [ax, az] = P(-w / 2 - 0.1, lz), [bx, bz] = P(w / 2 + 0.1, lz), r = L(ax, az, bx, bz); if(r) return r; }
    for(let lx = -w / 2 - 0.1; lx <= w / 2 + 0.1 + 1e-6; lx += (w + 0.2) / Math.ceil((w + 0.2) / 0.45)){ const [ax, az] = P(lx, -dp / 2 - 0.1), [bx, bz] = P(lx, dp / 2 + 0.1), r = L(ax, az, bx, bz); if(r) return r; }
    const c0 = at(A, cx, cz); return { y: A.h[c0] };
  }
  async function go(x, z){
    const H = __Heli.H; Object.assign(H, { x, z, y: 60, vF: 0, vS: 0, vY: 0 }); window.__camfix = { pos: [x, 40, z + 1], look: [x, 0, z] };
    const t0 = performance.now(); for(let k = 0; k < 240 && performance.now() - t0 < 90000; k++){ const s = { x: H.x, y: H.y, z: H.z }; __Heli.tick(0.05); Object.assign(H, s, { vF: 0, vS: 0, vY: 0 }); await new Promise(r => setTimeout(r, 250)); if(k > 0 && __Stream.pending(x, z) === 0) break; }   // 読む物（その場所に要るタイル）が無くなるまで
    await new Promise(r => setTimeout(r, 800));
  }
  const BV = ["bwa", "bwd", "bench"];   // 樹脂の背なし（bra）は遠目に台に見えるので使わず、上屋の下と同じ背付きのベンチ（幅 1.64m）に
  async function solve(st, taken, log){
    const [x0, z0, kind, under, name] = st;
    const T0 = performance.now(); await go(x0, z0); const T1 = performance.now();
    const f = FgStreet.laneDir(x0, z0); if(!f){ log.push([name, x0, z0, "nodir"]); return []; }
    const u = [-f[0], -f[1]], t = [f[1], -f[0]], a = Math.atan2(u[0], u[1]);   // u = 道と反対、t = バスの進む向き（左側通行: 歩道は進む向きの左）
    const M = meshesNear(x0, z0, 22), yref = Car.hAt(x0, z0, -50);
    const T2 = performance.now(); const A = raster(M, x0, z0, yref); const T3 = performance.now(); const tms = () => " " + [T1 - T0, T2 - T1, T3 - T2, performance.now() - T3].map(v => (v / 1000).toFixed(1)).join("/") + "s";
    // 歩道（走行格子の種類 2）のある所では、歩道の上だけに置く（植え込み・空き地・川岸に置かない）
    let walk = false; for(let r = 0; r <= 6 && !walk; r += 0.5) for(let k = 0; k < 16; k++){ const c = at(A, x0 + Math.cos(k / 8 * Math.PI) * r, z0 + Math.sin(k / 8 * Math.PI) * r); if(c >= 0 && A.k[c] === 2){ walk = true; break; } }
    const tryPut = (w, dp, h, sPref, lane, kerb, poleGap) => { const why = {};
      // 標柱の少し後ろ（sPref）・すぐ奥（道と反対へ dp/2+0.5）に近い順に試す（OSM の標柱の点が歩道の奥にあって、歩道が標柱より道の側にある所もあるので、道の側へも 3m まで）
      const C = []; for(let s = -6.5; s <= 6.51; s += 0.3) for(let d = -3; d <= 5.01; d += 0.25) if(Math.abs(s - sPref) <= 4.5) C.push([s, d, Math.abs(s - sPref) * 0.5 + Math.abs(d - dp / 2 - 0.5)]);
      C.sort((p, q) => p[2] - q[2]);
      for(const [s, d] of C){
        const cx = x0 + t[0] * s + u[0] * d, cz = z0 + t[1] * s + u[1] * d;
        const r = test(M, A, cx, cz, a, w, dp, { lane, kerb, poleGap, walk, pole: [x0, z0], taken, h, hy: h > 2 ? [0.5, 1.3, 2.1] : [0.35, 0.8] });
        if(typeof r === "string"){ why[r] = (why[r] || 0) + 1; continue; }
        return { cx, cz, y: r.y }; }
      return { why }; };
    const out = [];
    if(kind === "S"){
      const r = tryPut(4.5, 2.0, 2.6, -2.4, 2.0, 0.15, 0.35);   // 上屋: 車線の中心から 2.0m（屋根は高さ 2.2m 以上なので、バスの車体（車線の中心から 1.25m）に掛からない）
      if(r.cx !== undefined){ out.push(["shelter", r.cx, r.cz, a, r.y]); taken.push([r.cx, r.cz, 2.5]);
        if(under) out.push(["bench", r.cx + u[0] * 0.5, r.cz + u[1] * 0.5, a + Math.PI, r.y]);   // 柱の列（奥行き 0.15m）と背板のガラス（0.9m）の間
        log.push([name, x0, z0, "S" + tms()]); return out; }
      log.push([name, x0, z0, "S failed", JSON.stringify(r.why)]);
      if(!under) return out;
    }
    const v = BV[Math.abs(Math.round(x0 * 7 + z0 * 13)) % 3];
    const r = tryPut(v === "bench" ? 1.7 : 1.9, 0.6, 0.9, -1.6, 2.0, 0.3, 1.6);
    if(r.cx !== undefined){ out.push([v, r.cx, r.cz, a + Math.PI, r.y]); taken.push([r.cx, r.cz, 1.0]); log.push([name, x0, z0, "B " + v + tms()]); }
    else log.push([name, x0, z0, "B failed" + tms(), JSON.stringify(r.why)]);
    return out;
  }
  async function run(from, to){
    const J = await fetch("tools/pipeline/fgprops/bstop_osm.json").then(r => r.json());
    window.__BSitems = window.__BSitems || []; window.__BSlog = window.__BSlog || []; window.__BStaken = window.__BStaken || [];
    for(let i = from; i < Math.min(to, J.stops.length); i++){ const r = await solve(J.stops[i], __BStaken, __BSlog); for(const q of r) __BSitems.push([q[0], +q[1].toFixed(2), +q[2].toFixed(2), +q[3].toFixed(3), +q[4].toFixed(2), i]); }
    return J.stops.length;
  }
  return { run, solve, test, meshesNear, raster };
})();
"ok"
