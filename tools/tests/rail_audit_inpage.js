/* 線路の上のおかしな物の点検（ブラウザの中で動かす。?dbg=1 の __jev で JR の囲みの中に入れて評価する）
   線路（JR の街の線・新幹線・JX の延長・路面電車）の車両の通る空間（車両限界の近似）に、描いている三角形が入り込んでいないかを数える。
   使い方: __jev(この文字列) → window.__RA に関数が入る。__RA.prep() → __RA.sweep(opts) → __RA.report()
   車両の通る空間（レール面からの高さ h・線路中心からの横 d）:
     新幹線 |d|<1.6, 0.4<h<4.3 ／ 在来線 |d|<1.4, 0.4<h<4.1 ／ 路面電車 |d|<1.1, 0.35<h<3.5
     パンタグラフ（電化）: 新幹線 |d|<0.8 h<5.0 ／ 在来線 |d|<0.8 h<4.95 ／ 路面電車 |d|<0.6 h<4.5 */
(() => {
  const KIND = {   // v293: 車両の幅ではなく、線路の脇に空けておく幅（建築限界）で数える。ホームの床（高さ 1.35m 以下・中心から 1.4m 以上）は RA.sites / 下の plat で別にする
    hs:   [[2.2, 0.3, 4.8], [1.0, 4.8, 5.4]],
    jre:  [[1.9, 0.3, 4.3], [1.0, 4.3, 5.1]],
    jr:   [[1.9, 0.3, 4.3]],
    tram: [[1.4, 0.3, 3.6], [0.7, 3.6, 4.6]],
  };
  // 駅の設備（JX・JR の駅、岡山駅、路面電車の電停）は鉄道が置いた物なので、車両の幅（下）で数える。ほかの物（建物・電柱・看板・道路・地面・橋・トンネル）は建築限界で
  const KIND_BODY = { hs: [[1.6, 0.4, 4.3], [0.8, 4.3, 5.0]], jre: [[1.4, 0.4, 4.1], [0.8, 4.1, 4.95]], jr: [[1.4, 0.4, 4.1]], tram: [[1.1, 0.35, 3.5], [0.6, 3.5, 4.5]] };
  const STATIONISH = /^(jx_|stakit|jrstn|okayamaStation|stop$)/;
  const KN = Object.keys(KIND);
  const CS = 4;
  const RA = window.__RA = window.__RA || {};
  RA.tracks = []; RA.hits = new Map(); RA.seen = new WeakSet(); RA.stat = { mesh: 0, tri: 0, inst: 0, steps: 0 }; RA.log = [];
  let X, Y, Z, TX, TZ, K, TI, SS, N = 0; const G = new Map();
  const gk = (i, j) => i * 200003 + j;
  function addTrack(id, kind, pts, tunFn){
    // pts: [[x,y,z],...]（1〜2m おき）→ 1m おきの点
    const t = { id, kind, n0: N, s: [] };
    for(let i = 0; i + 1 < pts.length; i++){
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if(L < 1e-6) continue;
      const m = Math.max(1, Math.round(L)), tx = (b[0] - a[0]) / L, tz = (b[2] - a[2]) / L;
      for(let k = 0; k < m; k++){ const f = k / m; if(tunFn && tunFn(i, f)) continue;
        t.s.push(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, tx, tz, i + f); }
    }
    RA.tracks.push(t); return t;
  }
  function finish(){
    let n = 0; for(const t of RA.tracks) n += t.s.length / 6;
    X = new Float64Array(n); Y = new Float64Array(n); Z = new Float64Array(n); TX = new Float32Array(n); TZ = new Float32Array(n); K = new Uint8Array(n); TI = new Uint16Array(n); SS = new Float32Array(n);
    let k = 0; RA.tracks.forEach((t, ti) => { t.n0 = k; for(let m = 0; m < t.s.length; m += 6){ X[k] = t.s[m]; Y[k] = t.s[m + 1]; Z[k] = t.s[m + 2]; TX[k] = t.s[m + 3]; TZ[k] = t.s[m + 4]; SS[k] = t.s[m + 5]; K[k] = KN.indexOf(t.kind); TI[k] = ti; k++; } t.n1 = k; t.s = null; });
    N = k; G.clear();
    for(let i = 0; i < N; i++){ const key = gk(Math.floor(X[i] / CS), Math.floor(Z[i] / CS)); let a = G.get(key); if(!a) G.set(key, a = []); a.push(i); }
  }
  RA.prep = function(opt = {}){
    RA.tracks = [];
    // JR の街の線（新幹線を含む）
    for(const L of lines){
      const kind = L.hs ? "hs" : (["sanyo", "uno"].includes(L.key) ? "jre" : "jr"); const P = []; for(let i = 0; i < L.n; i++) P.push([L.p[3 * i], L.p[3 * i + 1], L.p[3 * i + 2]]);
      addTrack("jr:" + L.key + L.ti, kind, P, (i) => !!(L.tun && (L.tun[i] || L.tun[i + 1])));   // トンネルの中（坑口の 2m を含む。坑口の上の山の斜面は RailTun の坑口の壁）
    }
    // JX（街の外の延長）
    if(JX.ready || JX.BR.size) for(const br of JX.BR.values()){
      const kind = br.hs ? "hs" : (br.el ? "jre" : "jr");
      for(const dir of [1, -1]){ const P = [], TN = [];
        for(let s = br.r0; s <= br.L; s += 2){ const A = JX.at(br, s, {}); if(dataIn(A.x, A.z, 2) && br.key !== "ak") { P.push(null); continue; }
          const q = (A.h > 0.5 || br.lanes) ? JX.trackAt(br, s, dir) : [A.x, A.y, A.z]; P.push(q); TN.push(br.TN[Math.floor(s / 2)]); }
        // null で区切る
        let seg = [], tn = [], segi = 0; const flush = () => { if(seg.length > 1){ const tt = tn.slice(); addTrack("jx:" + br.key + (dir > 0 ? "+" : "-") + (segi++), kind, seg, (i) => !!(tt[i] || tt[i + 1])); } seg = []; tn = []; };
        let j = 0; for(const q of P){ if(!q){ flush(); continue; } seg.push(q); tn.push(TN[j++]); } flush();
        if(!br.lanes && !(br.H && Array.prototype.some.call(br.H, v => v > 0.5))) break;
      }
    }
    // 路面電車
    for(const k of ["higashi", "seiki", "higashi_r", "seiki_r"]){ const T = S.routes && S.routes[k] && S.routes[k].track; if(T) addTrack("tram:" + k, "tram", T, null); }
    finish();
    return { tracks: RA.tracks.length, samples: N };
  };
  // ---- 三角形と箱（AABB）の重なり（Akenine-Möller）
  const v0 = [0, 0, 0], v1 = [0, 0, 0], v2 = [0, 0, 0], e0 = [0, 0, 0], e1 = [0, 0, 0], e2 = [0, 0, 0];
  function axisTest(ax, ay, az, h){
    const p0 = v0[0] * ax + v0[1] * ay + v0[2] * az, p1 = v1[0] * ax + v1[1] * ay + v1[2] * az, p2 = v2[0] * ax + v2[1] * ay + v2[2] * az;
    const r = h[0] * Math.abs(ax) + h[1] * Math.abs(ay) + h[2] * Math.abs(az);
    return !(Math.min(p0, p1, p2) > r || Math.max(p0, p1, p2) < -r);
  }
  function triBox(h){
    for(let c = 0; c < 3; c++){ if(Math.min(v0[c], v1[c], v2[c]) > h[c] || Math.max(v0[c], v1[c], v2[c]) < -h[c]) return false; }
    for(let c = 0; c < 3; c++){ e0[c] = v1[c] - v0[c]; e1[c] = v2[c] - v1[c]; e2[c] = v0[c] - v2[c]; }
    const nx = e0[1] * e1[2] - e0[2] * e1[1], ny = e0[2] * e1[0] - e0[0] * e1[2], nz = e0[0] * e1[1] - e0[1] * e1[0];
    if(!axisTest(nx, ny, nz, h)) return false;
    for(const e of [e0, e1, e2]){ if(!axisTest(0, -e[2], e[1], h)) return false; if(!axisTest(e[2], 0, -e[0], h)) return false; if(!axisTest(-e[1], e[0], 0, h)) return false; }
    return true;
  }
  const HB = [0, 0, 0];
  // 世界座標の三角形 a,b,c（各 [x,y,z]）が線路の空間に入るか → 当たった線路の点の番号（なければ -1）
  function hitTri(a, b, c, KD = KIND){
    const x0 = Math.min(a[0], b[0], c[0]) - 2, x1 = Math.max(a[0], b[0], c[0]) + 2, z0 = Math.min(a[2], b[2], c[2]) - 2, z1 = Math.max(a[2], b[2], c[2]) + 2;
    const ya = Math.min(a[1], b[1], c[1]), yb = Math.max(a[1], b[1], c[1]);
    for(let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for(let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++){
      const L = G.get(gk(i, j)); if(!L) continue;
      for(const s of L){
        const ry = Y[s]; if(yb < ry + 0.3 || ya > ry + 5.5) continue;
        const tx = TX[s], tz = TZ[s], nx = -tz, nz = tx;
        const lc = (p, o) => { const dx = p[0] - X[s], dz = p[2] - Z[s]; o[0] = dx * tx + dz * tz; o[1] = dx * nx + dz * nz; o[2] = p[1] - ry; };
        for(const [hw, h0, h1] of KD[KN[K[s]]]){
          lc(a, v0); lc(b, v1); lc(c, v2); const hc = (h0 + h1) / 2; v0[2] -= hc; v1[2] -= hc; v2[2] -= hc;
          HB[0] = 0.5; HB[1] = hw; HB[2] = (h1 - h0) / 2;
          if(triBox(HB)) return s;
        }
      }
    }
    return -1;
  }
  RA.hitTri = hitTri;
  function nearGrid(bb){   // 世界の箱の周りに線路の点があるか
    const x0 = bb.min.x - 2, x1 = bb.max.x + 2, z0 = bb.min.z - 2, z1 = bb.max.z + 2;
    if((x1 - x0) * (z1 - z0) > 4e6){ for(const k of G.keys()) return true; }
    for(let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for(let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++){ const L = G.get(gk(i, j)); if(!L) continue;
      for(const s of L) if(bb.max.y > Y[s] + 0.3 && bb.min.y < Y[s] + 5.1) return true; }
    return false;
  }
  function path(o){ const a = []; let p = o; for(let k = 0; p && k < 3 && p !== scene; k++, p = p.parent) a.push(p.name || p.type); const t = top(o); if(t !== o && a.indexOf(t.name) < 0) a.push("@" + (t.name || t.type + t.children.length)); return a.join("<"); }
  // 線路そのもの（JR の路盤・高架・レール、JX の線路・土手・高架・ホーム・架線）: 分かれ目で隣の線と重なるのは当たり前なので別に数える（RA.self）
  const OWN_RK = new Set(["ballast", "rail"]);
  const own = (o, tid) => !o.isInstancedMesh && ((o.parent && o.parent.name === "jr" && !o.name && !String(tid).startsWith("jx:")) || (o.userData && OWN_RK.has(o.userData.rk)));
  function matc(m){ const M = Array.isArray(m) ? m[0] : m; return M ? ((M.name || M.type) + (M.color ? "#" + M.color.getHexString() : "")) : ""; }
  const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _bb = new THREE.Box3(), pa = [0, 0, 0], pb = [0, 0, 0], pc = [0, 0, 0], _v = new THREE.Vector3();
  function rec(o, s, a, b, c, extra){
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
    const tr = RA.tracks[TI[s]], key = path(o).replace(/@(Group|Object3D|Scene)\d+$/, "@$1") + "|" + matc(o.material) + "|" + (o.userData && o.userData.file || "") + "|" + Math.round(cx / 6) + "," + Math.round(cz / 6);
    const dd = Math.abs((cx - X[s]) * -TZ[s] + (cz - Z[s]) * TX[s]), hh = Math.max(a[1], b[1], c[1]) - Y[s];
    const M = own(o, tr.id) ? (RA.self || (RA.self = new Map())) : (hh <= 1.35 && dd >= (tr.kind === "tram" ? 1.2 : 1.4)) ? (RA.plat || (RA.plat = new Map())) : RA.hits;   // ホームの床・電停
    let h = M.get(key);
    if(!h){ h = { path: path(o), file: o.userData && o.userData.file || "", mat: matc(o.material), track: tr.id, kind: tr.kind, x: +cx.toFixed(1), y: +cy.toFixed(1), z: +cz.toFixed(1), ry: +Y[s].toFixed(2),
      d: 0, n: 0, inst: extra }; h.d = +(((cx - X[s]) * -TZ[s] + (cz - Z[s]) * TX[s])).toFixed(2); M.set(key, h); }
    h.n++;
  }
  // 当たりがあれば、RailEnv にまだ処理していない物を処理させてから（遊んでいる時は毎コマ処理する）もう一度数える
  function scanGeo(o, M, extra, second){
    const g = o.geometry, P = g.attributes.position; if(!P) return 0; if(!(P.array || (P.data && P.data.array))){ try { const was = RailEnv.isDone(g); if(GeoMem.ensure(g) && was){ RailEnv.redo(g); RailEnv.now(o); } } catch(e){} } if(!(P.array || (P.data && P.data.array))){ RA.stat.noarr = (RA.stat.noarr || 0) + 1; return 0; } /* v293: GPU に送って配列を捨てた物（屋上の物など）も作り直して数える */  const idx = g.index; const n = idx ? idx.count : P.count; let hits = 0;
    const e = M.elements; let stn = false; { let q = o; for(let k = 0; q && k < 6; k++, q = q.parent){ if(q.name && STATIONISH.test(q.name)){ stn = true; break; } } }
    const get = (i, out) => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); out[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; };
    for(let t = 0; t + 2 < n; t += 3){
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      get(i0, pa); get(i1, pb); get(i2, pc);
      // 潰した三角形（同じ点）は描かれない
      if(pa[0] === pb[0] && pa[1] === pb[1] && pa[2] === pb[2] && pa[0] === pc[0] && pa[1] === pc[1] && pa[2] === pc[2]) continue;
      if((pa[0] === pb[0] && pa[2] === pb[2] && pa[1] === pb[1]) || (pb[0] === pc[0] && pb[1] === pc[1] && pb[2] === pc[2]) || (pa[0] === pc[0] && pa[1] === pc[1] && pa[2] === pc[2])) continue;
      RA.stat.tri++;
      let s = hitTri(pa, pb, pc); if(s >= 0 && stn && hitTri(pa, pb, pc, KIND_BODY) < 0){ RA.stat.stnGauge = (RA.stat.stnGauge || 0) + 1; s = -1; } if(s >= 0){ if(!second){ second = true; let re = false; try { if(RailEnv.ready){ 0 /* v293: 数える前に直させない（遊ぶ時と同じ状態で数える） */; 0 /* v293: 数える前に直させない（遊ぶ時と同じ状態で数える） */; re = true; } } catch(e){} if(re) return scanGeo(o, M, extra, true); } rec(o, s, pa, pb, pc, extra); hits++; }
    }
    return hits;
  }
  // 動く物（列車・車・人・自分の乗り物）と空は数えない。動く物 = 列車（JR の trains の T.g）と、シーン直下の名前のない小さな Group（電車・バス・車・ヘリ）
  let DYN = new Set();
  function dynSet(){ DYN = new Set(); try { for(const T of trains) if(T.g) DYN.add(T.g); } catch(e){}
    for(const c of scene.children){ if(c.name === "sky") DYN.add(c); if(c.type === "Group" && !c.name && c.children.length <= 8) DYN.add(c); if(c.isMesh && !c.name && c.material && c.material.type === "MeshPhongMaterial") DYN.add(c); if(c.isInstancedMesh && !c.name && c.instanceMatrix && c.instanceMatrix.usage === 35048) DYN.add(c); } }   // 車・バスの型（シーン直下の名前のない Phong の形）
  RA.skip = (o) => { let p = o; for(let k = 0; p && k < 12; k++, p = p.parent){ if(DYN.has(p)) return true; if(p.userData && (p.userData.dyn || p.userData.veh || p.userData.jr)) return true; } return false; };
  function top(o){ let p = o; while(p.parent && p.parent !== scene) p = p.parent; return p; }
  RA.scan = function(cx, cz, R){
    let nh = 0; const meshes = []; dynSet();
    scene.traverse(o => { if(!(o.isMesh || o.isInstancedMesh) || !o.geometry || RA.seen.has(o.geometry) || !o.visible && !o.isInstancedMesh) return; meshes.push(o); });
    for(const o of meshes){
      if(RA.skip(o)){ continue; }
      const g = o.geometry; if(!g.boundingBox) try { g.computeBoundingBox(); } catch(e){ continue; }
      if(!g.boundingBox || !isFinite(g.boundingBox.min.x)) continue;
      o.updateWorldMatrix(true, false);
      if(o.isInstancedMesh){
        const cnt = o.count; RA.stat.inst++;
        for(let i = 0; i < cnt; i++){ o.getMatrixAt(i, _mi); _m.multiplyMatrices(o.matrixWorld, _mi); _bb.copy(g.boundingBox).applyMatrix4(_m);
          if(cx != null && (_bb.max.x < cx - R || _bb.min.x > cx + R || _bb.max.z < cz - R || _bb.min.z > cz + R)) continue;
          if(!nearGrid(_bb)) continue; nh += scanGeo(o, _m, i); }
        if(cx == null) RA.seen.add(g);
        continue;
      }
      _bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      if(cx != null && (_bb.max.x < cx - R || _bb.min.x > cx + R || _bb.max.z < cz - R || _bb.min.z > cz + R)) continue;
      RA.seen.add(g); RA.stat.mesh++;
      if(!nearGrid(_bb)) continue;
      nh += scanGeo(o, o.matrixWorld, null);
    }
    return nh;
  };
  // 裏のタブでも止まらないように、待つのは Worker の setTimeout で（裏のタブの setTimeout は 1 分に 1 回まで絞られる）
  const wk = new Worker(URL.createObjectURL(new Blob(["onmessage=e=>setTimeout(()=>postMessage(e.data),e.data.ms)"], { type: "text/javascript" })));
  const pend = new Map(); let seq = 0; wk.onmessage = (e) => { const f = pend.get(e.data.id); pend.delete(e.data.id); if(f) f(); };
  const sleep = (ms) => new Promise(r => { const id = ++seq; pend.set(id, r); wk.postMessage({ id, ms }); });
  RA.sleep = sleep;
  function ticks(){ const c = camera.position;
    try { Stream.update(c.x, c.z, false); } catch(e){} try { HiStream.tick(); } catch(e){} try { ShopFronts.tick(); } catch(e){} try { WallDetail.tick(); } catch(e){}
    try { RoofLazy.tick(); } catch(e){} try { FgProps.tick(c); } catch(e){} try { FgStreet.tick(c); } catch(e){}
    try { Outer.tick(c); } catch(e){} try { JX.tick(c); } catch(e){} try { MW.tick(c); } catch(e){} try { RailTun.tick(c); } catch(e){} try { CityTun.tick(c); } catch(e){} try { RailEnv.tick(); } catch(e){} }
  RA.ticks = ticks;
  // 線ごとに step m おきに移動して読み込み、近くを調べる
  RA.sweep = async function(opt = {}){
    const step = opt.step || 400, wait = opt.wait || 2500, only = opt.only ? new RegExp(opt.only) : null; RA.stop = false;
    const H = Heli.H; RA.t0 = performance.now();
    for(const t of RA.tracks){ if(only && !only.test(t.id)) continue; if(/^jr:.*1$/.test(t.id) && !opt.both) continue;
      RA.cur = t.id;
      for(let k = t.n0 + (opt.from || 0); k < t.n1; k += step){
        if(RA.stop) return "stopped";
        const x = X[k], z = Z[k]; Object.assign(H, { x, z, y: Y[k] + 12, vF: 0, vS: 0, vY: 0 }); window.__camfix = { pos: [x, Y[k] + 12, z], look: [x + TX[k] * 50, Y[k], z + TZ[k] * 50] }; camera.position.set(x, Y[k] + 12, z); camera.lookAt(x + TX[k] * 50, Y[k], z + TZ[k] * 50); camera.updateMatrixWorld();
        try { await Stream.update(x, z, true, 900); } catch(e){}
        const t1 = performance.now(); while(performance.now() - t1 < wait){ ticks(); await sleep(150); }
        try { 0 /* v293: 数える前に直させない（遊ぶ時と同じ状態で数える） */; 0 /* v293: 数える前に直させない（遊ぶ時と同じ状態で数える） */; } catch(e){}
        RA.scan(x, z, opt.R || 1200); RA.stat.steps++; RA.pos = [t.id, k - t.n0, Math.round((performance.now() - RA.t0) / 1000)];
      }
    }
    window.__camfix = null; return "done";
  };
  // 近い当たり（15m 以内）を 1 か所にまとめる → 場所の一覧
  RA.sites = function(R = 15){
    const arr = [...RA.hits.values()].sort((a, b) => a.x - b.x), out = [];
    const cat = (h) => { const p = h.path.split("<"); return (p[0] === "Mesh" || p[0] === "Group" ? p.slice(0, 2).join("<") : p[0]) + " " + h.mat; };
    const used = new Set();
    for(let i = 0; i < arr.length; i++){ if(used.has(i)) continue; const a = arr[i]; const site = { x: a.x, z: a.z, track: a.track, cats: {}, n: 0, hmin: 1e9, hmax: -1e9, dmin: 1e9 };
      const q = [i]; used.add(i);
      while(q.length){ const k = q.pop(), h = arr[k]; const c = cat(h); site.cats[c] = (site.cats[c] || 0) + 1; site.n++; site.hmin = Math.min(site.hmin, h.y - h.ry); site.hmax = Math.max(site.hmax, h.y - h.ry); site.dmin = Math.min(site.dmin, Math.abs(h.d));
        for(let j = 0; j < arr.length; j++){ if(used.has(j)) continue; const b = arr[j]; if(b.x - h.x > R) break; if(h.x - b.x > R) continue; if(Math.hypot(b.x - h.x, b.z - h.z) < R){ used.add(j); q.push(j); } } }
      out.push(site); }
    RA.siteList = out; return out.length;
  };
  RA.report = function(top = 60){
    const arr = [...RA.hits.values()];
    const cat = {}; for(const h of arr){ const c = h.path.split("<").slice(0, 2).join("<") + " " + h.mat; cat[c] = (cat[c] || 0) + 1; }
    return { n: arr.length, stat: RA.stat, cat: Object.entries(cat).sort((a, b) => b[1] - a[1]).slice(0, 80), sample: arr.slice(0, top) };
  };
  return "ok";
})()
