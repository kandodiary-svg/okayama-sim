/* 架線の支えの位置を決める。ゲームを画面なしの試験台（node-harness）で動かし、app.js の囲みの中で読む（./q.sh a -f gen.js）。
   入力 TW_IN（既定 /home/claude/w）: miss.json（missing.py: 線の無い線路）、sup.json（元の柱と腕。cat のチャンクから） → 出力 gen.json */
(() => {
  const fs = require("fs"), DIR = globalThis.TW_IN || "/home/claude/w", J = f => JSON.parse(fs.readFileSync(DIR + "/" + f)), hyp = Math.hypot, R2 = v => +v.toFixed(2);
  const MISS = J("miss.json"), OLD = J("sup.json"), PED = J("chika_open.json");
  /* ---- 線 ---- */
  const L = S.scene.wires.map(l => l.map(p => { const q = TramExt.map(p[0], p[2]); return q ? [q[0], p[1], q[1]] : p.slice(); }));
  const NB = L.length, add = MISS.map(c => c.map(p => [R2(p[0]), R2(p[1] - 0.055 + 5.4), R2(p[2])]));
  // 東山の引上線: 電車が走る点の列（routes.turn）に、位置と高さを合わせる。列が無い先は 12m かけて元のレールの位置へ戻す
  const WAY = []; for(const k of ["higashi","seiki","higashi_r","seiki_r"]){ const t = S.routes.turn[k]; for(const q of ["pull","back"]) if(t && t[q] && t[q].length > 1) WAY.push(t[q]); }
  for(const l of add) for(const dir of [1, -1]){ let del = null, run = 0, prev = null; for(let i = dir > 0 ? 0 : l.length-1; i >= 0 && i < l.length; i += dir){ const p = l[i]; if(p.done){ del = p.done; run = 0; prev = p; continue; } let b = [0.7, null]; for(const T of WAY) for(let k = 0; k+1 < T.length; k++){ const a = T[k], c = T[k+1]; if(Math.abs(a[0]-p[0]) > 4 || Math.abs(a[2]-p[2]) > 4) continue; const ux = c[0]-a[0], uz = c[2]-a[2], m = ux*ux+uz*uz; if(m < 1e-6) continue; const t = Math.max(0, Math.min(1, ((p[0]-a[0])*ux+(p[2]-a[2])*uz)/m)), d = hyp(a[0]+ux*t-p[0], a[2]+uz*t-p[2]); if(d < b[0]) b = [d, [a[0]+ux*t-p[0], a[1]+(c[1]-a[1])*t+5.4-p[1], a[2]+uz*t-p[2]]]; }
      if(prev) run += hyp(p[0]-prev[0], p[2]-prev[2]); prev = p.slice(); if(b[1] && dir > 0){ p.done = b[1]; del = b[1]; run = 0; for(let j = 0; j < 3; j++) p[j] = R2(p[j]+b[1][j]); } else if(del && run < 12){ const w = 1-run/12; for(let j = 0; j < 3; j++) p[j] = R2(p[j]+del[j]*w); } } }
  // 東山の北の引込線: 線路の上に家が建っている（元のデータのまま）。架線は家の手前の横の線（z = 976）まで
  for(const l of add){ const a = l[0], b = l[l.length-1]; const e = hyp(a[0]-2154.4, a[2]-926.6) < 1.5 ? 0 : hyp(b[0]-2154.4, b[2]-926.6) < 1.5 ? 1 : -1; if(e < 0) continue; if(!e) l.reverse(); const ZN = 976.4, k = l.findIndex(p => p[2] < ZN), p = l[k-1], q = l[k], f = (ZN-p[2])/(q[2]-p[2]); l.splice(k, l.length-k, [0, 1, 2].map(j => R2(p[j]+(q[j]-p[j])*f))); print("家の手前で止めた線", l[l.length-1]); }
  // 東山の車庫の建物（z = 1064.5 から南）: 線路は建物の中へ入る。架線は壁のすぐ内側まで
  for(const l of add){ const ZW = 1064.9; if(!(l[0][0] > 2155 && l[0][0] < 2172 && l[0][2] > ZW) && !(l[l.length-1][0] > 2155 && l[l.length-1][0] < 2172 && l[l.length-1][2] > ZW)) continue; const rev = l[0][2] > ZW; if(rev) l.reverse(); let k = l.findIndex(p => p[2] > ZW); const p = l[k-1], q = l[k], f = (ZW-p[2])/(q[2]-p[2]); l.splice(k, l.length-k, [0, 1, 2].map(j => R2(p[j]+(q[j]-p[j])*f))); print("車庫の壁で止めた線", l.length, l[l.length-1]); }
  const join = []; { const base = L.concat(add), N0 = base.length; base.forEach((l, i) => { for(const e of [0, 1]){ const p = e ? l[l.length-1] : l[0]; let b = [1.3, null]; base.forEach((m, j) => { if(j === i) return; for(let k = 0; k+1 < m.length; k++){ const a = m[k], c = m[k+1]; if(Math.abs(a[0]-p[0]) > 6 || Math.abs(a[2]-p[2]) > 6) continue; const ux = c[0]-a[0], uz = c[2]-a[2], t = Math.max(0, Math.min(1, ((p[0]-a[0])*ux+(p[2]-a[2])*uz)/((ux*ux+uz*uz)||1))), q = [a[0]+ux*t, a[1]+(c[1]-a[1])*t, a[2]+uz*t], d = hyp(q[0]-p[0], q[2]-p[2]); if(d < b[0]) b = [d, q]; } });
      if(b[1] && b[0] > 0.02 && Math.abs(b[1][1]-p[1]) < 0.6 && !(p[2] < 930 && p[0] > 2095)) join.push([i, e, b[1].map(R2)]); } }); for(const [i, e, q] of join) if(e) base[i].push(q); else base[i].unshift(q); print("つないだ端", join.length, JSON.stringify(join)); }
  const F = TramExt.F1, n1 = F.C.length - 1, at = (s, o) => { let k = F.A.findIndex(a => a >= s); const ex = k < 0 ? s - F.A[n1] : 0; if(k < 0) k = n1; const t = F.T[k]; return [F.C[k][0] + t[0]*ex - t[1]*o, F.C[k][1] + t[1]*ex + t[0]*o]; };
  L.push(...add);
  const seg = []; L.forEach((l, i) => { for(let k = 0; k + 1 < l.length; k++) seg.push([i, k, l[k], l[k+1]]); });
  const G = new Map(), gk = (a, b) => a + "," + b; for(const s of seg){ const a = Math.floor((s[2][0]+s[3][0])/2/10), b = Math.floor((s[2][2]+s[3][2])/2/10), k = gk(a, b); if(!G.has(k)) G.set(k, []); G.get(k).push(s); }
  const near = (x, z, r) => { const o = [], a = Math.floor(x/10), b = Math.floor(z/10), m = Math.ceil((r+3)/10); for(let i = -m; i <= m; i++) for(let j = -m; j <= m; j++) for(const s of G.get(gk(a+i, b+j)) || []) o.push(s); return o; };
  const dW = (x, z) => { let d = 99; for(const s of near(x, z, 6)){ const a = s[2], b = s[3], ux = b[0]-a[0], uz = b[2]-a[2], t = Math.max(0, Math.min(1, ((x-a[0])*ux+(z-a[2])*uz)/((ux*ux+uz*uz)||1))); d = Math.min(d, hyp(a[0]+ux*t-x, a[2]+uz*t-z)); } return d; };
  // 2 点を結ぶ線が架線と交わる所。par = 線の向き（これと平行な線だけ）
  function cross(a, b, sin = 0.5){ const o = [], mx = (a[0]+b[0])/2, mz = (a[1]+b[1])/2, dx = b[0]-a[0], dz = b[1]-a[1], l = hyp(dx, dz);
    for(const s of near(mx, mz, l/2+3)){ const p = s[2], q = s[3], ex = q[0]-p[0], ez = q[2]-p[2], den = dx*ez-dz*ex; if(Math.abs(den) < 1e-9) continue; const gx = p[0]-a[0], gz = p[2]-a[1], t = (gx*ez-gz*ex)/den, v = (gx*dz-gz*dx)/den; if(t < 0 || t > 1 || v < 0 || v >= 1) continue; const m = hyp(ex, ez); if(Math.abs(den)/m/l < sin) continue;
      if(!o.some(c => hyp(c[0]-(a[0]+dx*t), c[1]-(a[1]+dz*t)) < 0.25 && c.i !== s[0])) { const c = [R2(a[0]+dx*t), R2(a[1]+dz*t), R2(p[1]+(q[1]-p[1])*v), +(ex/m).toFixed(3), +(ez/m).toFixed(3)]; c.i = s[0]; c.t = t; c.k = s[1]+v; o.push(c); } else { const c = o.find(c => hyp(c[0]-(a[0]+dx*t), c[1]-(a[1]+dz*t)) < 0.25); (c.also = c.also || []).push([s[0], s[1]+v]); } }
    return o; }
  /* ---- 置ける所か ---- */
  const cr = PEDS_CROSS(); function PEDS_CROSS(){ const j = JSON.parse(fs.readFileSync("/home/claude/okayama-sim/data/peds.json")), o = []; for(const e of j.edges) if(e[2] === 1 || e[2] === 2){ const P = e[8]; for(let k = 0; k+3 < P.length; k += 2) o.push([P[k], P[k+1], P[k+2], P[k+3]]); } return o; }
  const peds = (() => { const j = JSON.parse(fs.readFileSync("/home/claude/okayama-sim/data/peds.json")), o = []; for(const e of j.edges) if(e[2] !== 1 && e[2] !== 2){ const P = e[8]; for(let k = 0; k+3 < P.length; k += 2) o.push([P[k], P[k+1], P[k+2], P[k+3]]); } return o; })(), PG = new Map();
  for(const s of peds){ const n = Math.ceil(hyp(s[2]-s[0], s[3]-s[1])/20)+1, seen = new Set(); for(let i = 0; i <= n; i++){ const k = gk(Math.floor((s[0]+(s[2]-s[0])*i/n)/20), Math.floor((s[1]+(s[3]-s[1])*i/n)/20)); if(seen.has(k)) continue; seen.add(k); if(!PG.has(k)) PG.set(k, []); PG.get(k).push(s); } }
  const segD = (x, z, s) => { const ux = s[2]-s[0], uz = s[3]-s[1], t = Math.max(0, Math.min(1, ((x-s[0])*ux+(z-s[1])*uz)/((ux*ux+uz*uz)||1))); return hyp(s[0]+ux*t-x, s[1]+uz*t-z); };
  const CG = new Map(); for(const s of cr){ const a = Math.floor((s[0]+s[2])/80), b = Math.floor((s[1]+s[3])/80), k = gk(a, b); if(!CG.has(k)) CG.set(k, []); CG.get(k).push(s); }
  const dC = (x, z) => { let d = 99; const a = Math.floor(x/40), b = Math.floor(z/40); for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++) for(const s of CG.get(gk(a+i, b+j)) || []) d = Math.min(d, segD(x, z, s)); return d; };
  const dP = (x, z) => { let d = 99; const a = Math.floor(x/20), b = Math.floor(z/20); for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++) for(const s of PG.get(gk(a+i, b+j)) || []) d = Math.min(d, segD(x, z, s)); return d; };
  const inPoly = (x, z, P) => { let c = false; for(let i = 0, j = P.length-1; i < P.length; j = i++) if((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0]) c = !c; return c; };
  const dOpen = (x, z) => { let d = 99; for(const [, P] of PED){ if(inPoly(x, z, P)) return 0; for(let i = 0; i < P.length; i++){ const q = P[(i+1)%P.length]; d = Math.min(d, segD(x, z, [P[i][0], P[i][1], q[0], q[1]])); } } return d; };
  const busP = []; try { for(const s of BusTT.stops || []) busP.push([s.x, s.z]); } catch(e){}
  const dBus = (x, z) => { let d = 99; for(const p of busP) d = Math.min(d, hyp(p[0]-x, p[1]-z)); return d; };
  const FU = new Map(); let furn = []; try { furn = J("furn.json"); } catch(e){} for(const q of furn){ if(/^(rail|grass|trackkit|bridge|paint|mark)/i.test(q[3])) continue; const k = gk(Math.floor(q[0]/2), Math.floor(q[1]/2)); if(!FU.has(k)) FU.set(k, []); FU.get(k).push(q); }
  { const T = JSON.parse(fs.readFileSync("/home/claude/okayama-sim/data/trees.json")).tiles; for(const k in T) for(const q of T[k]){ if(!(q[3] > 0)) continue; const x = q[0]/10, z = q[1]/10, kk = gk(Math.floor(x/2), Math.floor(z/2)); if(!FU.has(kk)) FU.set(kk, []); FU.get(kk).push([x, z, null, "tree"]); } }
  const dFu = (x, z, h) => { let d = 9; const a = Math.floor(x/2), b = Math.floor(z/2); for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++) for(const q of FU.get(gk(a+i, b+j)) || []) if(q[2] === null || (q[2] > h-1.5 && q[2] < h+9)) d = Math.min(d, hyp(q[0]-x, q[1]-z) - (q[2] === null ? 0.5 : 0)); return d; };
  // 車道の舗装の上なら、いちばん近い縁までの距離（舗装でなければ 0）
  const inRoad = (x, z) => { if(Car.kindAt(x, z) !== 1) return 0; for(let d = 0.3; d < 6; d += 0.3) for(let i = 0; i < 16; i++) if(Car.kindAt(x+Math.cos(i*Math.PI/8)*d, z+Math.sin(i*Math.PI/8)*d) !== 1) return d; return 6; };
  let why = function(x, z, y){ const h = Car.hAt(x, z), k = Car.kindAt(x, z); if(!(Math.abs(h-y) < (x > 2095 ? 2 : 1))) return "h"; if(k === 9) return "bldg"; for(const [i, j] of [[0.3,0],[-0.3,0],[0,0.3],[0,-0.3]]) if(Car.kindAt(x+i, z+j) === 9) return "bldg"; if(Traffic.laneDist(x, z, h+0.5, 3) < 1.75) return "lane"; if(dW(x, z) < 2.15) return "track"; if(dC(x, z) < 2.4) return "cross"; if(inRoad(x, z) > 1.7) return "road"; if(dOpen(x, z) < 0.9) return "stair"; if(dBus(x, z) < 1.3) return "busstop"; if(BusStops.keep && BusStops.keep(x, z, 0.3, h)) return "busdoor"; if(WCol.depth(x, z, h, 0.45) > 0) return "hit"; if(dFu(x, z, h) < 0.7) return "furn"; return ""; };
  // ray.json（tramwire_ray.js）で建物・木などに当たった柱の場所は、次から避ける
  let HIT = []; try { const h = J("avoid.json"); HIT = h; } catch(e){}
  const dHit = (x, z) => { let d = 99; for(const q of HIT) d = Math.min(d, hyp(q[0]-x, q[1]-z)); return d; };
  const why0 = why; why = (x, z, y) => why0(x, z, y) || (dHit(x, z) < 0.9 ? "avoid" : dP(x, z) < 0.45 && x > -5 ? "ped" : "");
  // 元の柱のうち、車道の舗装の上に立つ側柱（線路の中心から 2.6m より外）は使わない
  const mid2 = p => new Set(near(p[0], p[1], 4).filter(s => hyp((s[2][0]+s[3][0])/2-p[0], (s[2][2]+s[3][2])/2-p[1]) < 3.6).map(s => s[0])).size >= 2;
  const onRoad = p => !mid2(p) && Car.kindAt(p[0], p[1]) === 1 && [[0.6,0],[-0.6,0],[0,0.6],[0,-0.6]].every(q => Car.kindAt(p[0]+q[0], p[1]+q[1]) === 1);
  // 橋の欄干（check.json の edge）: 柱はその 0.3m 内側まで
  let CK = { edge: [] }; try { CK = J("check.json"); } catch(e){}
  let EDGE = CK.edge; try { EDGE = EDGE.concat(J("edge.json")); } catch(e){}
  const clampEdge = (p, t, n, q) => { let lim = 1e9; for(const e of EDGE){ const dx = e[0]-p[0], dz = e[1]-p[1], al = dx*t[0]+dz*t[1], of = dx*n[0]+dz*n[1]; if(Math.abs(al) < 32 && of > 2.3 && of < q[2]+0.6) lim = Math.min(lim, of); } if(lim > 1e8 || q[2] <= lim-0.28) return q; for(const g of [0.3, 0.2, 0.12]){ const d = lim-g, x = p[0]+n[0]*d, z = p[1]+n[1]*d; if(Traffic.laneDist(x, z, Car.hAt(x, z)+0.5, 3) >= 1.25 && inRoad(x, z) <= 1.7 && dC(x, z) >= 2.4) return [x, z, d, 1]; } return null; };
  const OKP = (CK.ok || []).filter(q => q[0] > -5 && !OLD.P.some(o => hyp(o[0]-q[0], o[1]-q[1]) < 0.1));
  const colOf = x => x < -5 ? 2 : x > 850 ? 1 : 0;
  const POLE = (x, z, wy) => { const h = Car.hAt(x, z); return [R2(x), R2(z), R2(h), R2(Math.max(wy+1.9, h+8))]; };
  /* 点 p（線の上、向き t）から横へ、柱を立てられる最初の所。歩道の縁から 0.5m 内側、橋では端、車道のわきの建物の前 */
  function side(p, t, sg, y, d0 = 0){ const n = [-t[1]*sg, t[0]*sg]; let wasRoad = true, last = null; const out = [];
    for(let d = 2.2 + d0; d <= 28; d += 0.25){ const x = p[0]+n[0]*d, z = p[1]+n[1]*d, w = why(x, z, y); if(w === "h" || w === "bldg"){ if(last !== null && d - last < 1.1) out.push([p[0]+n[0]*(last-0.1), p[1]+n[1]*(last-0.1), last, 2]); if(w === "h" || w === "bldg") break; }
      const road = Car.kindAt(x, z) === 1; if(!w){ last = d; if(!road){ const x2 = x+n[0]*0.45, z2 = z+n[1]*0.45; if(!why(x2, z2, y)){ const c = clampEdge(p, t, n, [x2, z2, d+0.45, 0]); if(c) return c; } out.push([x, z, d, 1]); } } }
    if(!out.length) return null; return clampEdge(p, t, n, out.sort((a, b) => a[3]-b[3] || a[2]-b[2])[0]); }
  const sup = [], fail = [], oldP = OLD.P.filter(p => p[0] > -5).filter(p => Traffic.laneDist(p[0], p[1], p[2]+0.5, 3) >= 1.6 && dW(p[0], p[1]) > 1.7 && dC(p[0], p[1]) > 2.4 && WCol.depth(p[0], p[1], p[2]+0.2, 0.2) <= 0 && dHit(p[0], p[1]) >= 0.6 && dP(p[0], p[1]) > 0.4 && dFu(p[0], p[1], p[2]) > 0.5 && !onRoad(p) && (mid2(p) || inRoad(p[0], p[1]) <= 1.7) && !(BusStops.keep && BusStops.keep(p[0], p[1], 0.2, p[2])));
  const usedP = new Set();
  /* 1 か所の支えを組む。C = 中柱の印 */
  function make(p, t, wy, want){ const y = wy - 5.4, n = [-t[1], t[0]], A = [p[0]-n[0]*9, p[1]-n[1]*9], B = [p[0]+n[0]*9, p[1]+n[1]*9], X = cross(A, B).filter(c => Math.abs(c[3]*t[0]+c[4]*t[1]) > 0.94).sort((a, b) => a.t-b.t);
    // 中柱: 元からある所だけ使う（新しく車道の中には立てない）
    const oldC = oldP.find(q => { const d = [q[0]-p[0], q[1]-p[1]], al = d[0]*t[0]+d[1]*t[1], of = d[0]*n[0]+d[1]*n[1]; return Math.abs(al) < 2.5 && Math.abs(of) < 4.2; });
    if(oldC && X.length >= 2){ const a = [oldC[0]-n[0]*4.2, oldC[1]-n[1]*4.2], b = [oldC[0]+n[0]*4.2, oldC[1]+n[1]*4.2], W = cross(a, b); const lo = W.filter(c => c.t < 0.5), hi = W.filter(c => c.t > 0.5); if(lo.length && hi.length){ const w = [lo.sort((q, r) => r.t-q.t)[0], hi.sort((q, r) => q.t-r.t)[0]]; return { k: "c", p: [[...oldC]], w, c: colOf(oldC[0]), old: 1 }; } }
    const S2 = [1, -1].map(sg => { const o = oldP.filter(q => { const d = [q[0]-p[0], q[1]-p[1]], al = d[0]*t[0]+d[1]*t[1], of = (d[0]*n[0]+d[1]*n[1])*sg; return Math.abs(al) < 2.5 && of > 2 + Math.max(0, ...X.map(c => ((c[0]-p[0])*n[0]+(c[1]-p[1])*n[1])*sg)) && of < 26; }).sort((a, b) => hyp(a[0]-p[0], a[1]-p[1])-hyp(b[0]-p[0], b[1]-p[1]))[0]; if(o){ const c = clampEdge(p, t, [n[0]*sg, n[1]*sg], [o[0], o[1], hyp(o[0]-p[0], o[1]-p[1]), -1, o]); if(c) return c; } { const mn = 2 + Math.max(0, ...X.map(c => ((c[0]-p[0])*n[0]+(c[1]-p[1])*n[1])*sg)), g = OKP.filter(q => { const d = [q[0]-p[0], q[1]-p[1]], al = d[0]*t[0]+d[1]*t[1], of = (d[0]*n[0]+d[1]*n[1])*sg; return Math.abs(al) < 3 && of > mn && of < 20 && !why(q[0], q[1], y); }).sort((a, b) => hyp(a[0]-p[0], a[1]-p[1])-hyp(b[0]-p[0], b[1]-p[1]))[0]; if(g) return [g[0], g[1], hyp(g[0]-p[0], g[1]-p[1]), 0]; }   // 前の回に当たりの無かった場所があれば、それを使う（回ごとに場所が動かないように）
      return side(p, t, sg, y, Math.max(0, ...X.map(c => ((c[0]-p[0])*n[0]+(c[1]-p[1])*n[1])*sg))); });
    const P = q => q[4] ? [...q[4]] : POLE(q[0], q[1], wy);
    if(S2[0] && S2[1]){ const W = cross(S2[0], S2[1]); if(W.length) return { k: "s", p: [P(S2[0]), P(S2[1])], w: W, c: colOf(p[0]), len: hyp(S2[0][0]-S2[1][0], S2[0][1]-S2[1][1]) }; }
    const q = S2[0] || S2[1]; if(q){ const X2 = X.map(c => hyp(c[0]-q[0], c[1]-q[1])); const m = Math.max(...X2); if(m <= 9.4){ const far = X[X2.indexOf(m)], W = cross(q, [far[0]+(far[0]-q[0])*0.05, far[1]+(far[1]-q[1])*0.05]); if(W.length) return { k: "b", p: [P(q)], w: W, c: colOf(p[0]) }; } }
    // 両脇に置けない所だけ、上下線の間（3.9m 以上あいた所）に中柱
    for(let j = 0; j+1 < X.length; j++){ const a = X[j], b = X[j+1], g = hyp(a[0]-b[0], a[1]-b[1]), mx = (a[0]+b[0])/2, mz = (a[1]+b[1])/2, h = Car.hAt(mx, mz); if(g >= 3.9 && g < 9 && Traffic.laneDist(mx, mz, h+0.5, 3) > 1.7 && dC(mx, mz) > 2.4 && dW(mx, mz) > 1.9 && dHit(mx, mz) > 0.9) return { k: "c", p: [[R2(mx), R2(mz), R2(h), R2(wy+2.8)]], w: [a, b], c: colOf(p[0]) }; }
    return null; }
  /* ---- 岡山駅前（延伸部）: 場所は手で決める（OHK 2026-12-15 の写真: 線路の両脇の黒い丸柱と、横に渡した線） ---- */
  const man = (k, P, extra) => { const y = 9; const p = P.map(q => POLE(q[0], q[1], 0)), W = cross(P[0], P[P.length-1], 0.3); const wy = Math.max(...W.map(w => w[2])); for(const q of p) q[3] = R2(wy+1.6); for(const q of P){ const w = why(q[0], q[1], Car.hAt(q[0], q[1])); if(w) print("手で決めた柱", q.map(R2).join(), w); } sup.push(Object.assign({ k, p, w: W, c: 2 }, extra)); return W; };
  const N1 = globalThis.TW_ST || { A: [-60.8, -21.2], B: [-73.2, -11.4], C: [-32.5, -20.0], D: [-34.3, 12.0], E: [-16.6, -3.3] };
  { const E = N1.E, W = cross([E[0], E[1]-4.2], [E[0], E[1]+4.2]); const w = why(E[0], E[1], Car.hAt(...E)); if(w) print("E", w, dW(...E)); sup.push({ k: "c", p: [[E[0], E[1], R2(Car.hAt(...E)), R2(W[0][2]+2.4)]], w: W, c: 2 }); }
  man("s", [N1.C, N1.D]); man("s", [N1.A, N1.D]); man("s", [N1.A, N1.B]);
  for(const s of N1.S || [76.5, 92.5]) man("s", [at(s, 11.3), at(s, -8.2)]);
  const end = [], e0 = at(108.6, 11.3), e1 = at(108.6, -8.2);
  { const o = { k: "e", p: [e0, e1].map(q => POLE(q[0], q[1], 0)), w: [], c: 2 }; let y = 0; for(const i of [4, 5, 6]){ const l = L[i], a = l[l.length-1], b = l[l.length-3], m = hyp(a[0]-b[0], a[2]-b[2]); o.w.push([R2(a[0]), R2(a[2]), R2(a[1]), +((a[0]-b[0])/m).toFixed(3), +((a[2]-b[2])/m).toFixed(3)]); y = Math.max(y, a[1]); } o.y = R2(y+0.1); for(const q of o.p) q[3] = R2(y+0.6); for(const q of [e0, e1]){ const w = why(q[0], q[1], Car.hAt(q[0], q[1])); if(w) print("終点の柱", q.map(R2).join(), w); } sup.push(o); }
  const manEnd = (P, ends) => { const o = { k: "e", p: [], w: [], c: 1 }; let y = 0; for(const [i, e] of ends){ const l = L[i], a = e ? l[l.length-1] : l[0], b = e ? l[l.length-3] : l[2], m = hyp(a[0]-b[0], a[2]-b[2]); o.w.push([R2(a[0]), R2(a[2]), R2(a[1]), +((a[0]-b[0])/m).toFixed(3), +((a[2]-b[2])/m).toFixed(3)]); y = Math.max(y, a[1]); ANCH.add(i+","+e); } o.y = R2(y+0.15); o.p = P.map(q => POLE(q[0], q[1], y)); sup.push(o); };
  // 京橋の西の交差点: 立てられる歩道の角が両側に 1 か所ずつしかないので、手で決める（間は約 34m）
  for(const P of [[[1127.0, 800.1], [1124.4, 818.8]], [[1161.6, 804.4], [1158.6, 821.6]]]){ const W = cross(P[0], P[1]), wy = Math.max(...W.map(w => w[2])); for(const q of P){ const w = why(q[0], q[1], Car.hAt(q[0], q[1])); if(w) print("手で決めた柱", q.join(), w); } sup.push({ k: "s", p: P.map(q => POLE(q[0], q[1], wy)), w: W, c: 1 }); }
  const ANCH = new Set(); { const at2 = (x, z) => { let b = [9]; L.forEach((l, i) => { for(const e of [0, 1]){ const p = e ? l[l.length-1] : l[0], d = hyp(p[0]-x, p[2]-z); if(d < b[0]) b = [d, i, e]; } }); if(b[0] > 1) print("端が見つからない", x, z); return b.slice(1); };
    manEnd([[2157.4, 918.6], [2165.4, 918.6]], [at2(2160.0, 921.2), at2(2161.1, 921.1), at2(2162.7, 920.9)]); }
  /* ---- 街の線: 各線を歩き、支えの間が 34m を超えないように置く ---- */
  const A = L.map(l => { const a = [0]; for(let i = 1; i < l.length; i++) a.push(a[i-1]+hyp(l[i][0]-l[i-1][0], l[i][2]-l[i-1][2])); return a; });
  const arc = (i, k) => { const f = Math.floor(k); return A[i][f]+((A[i][f+1] ?? A[i][f])-A[i][f])*(k-f); }, pos = (i, s) => { const a = A[i]; let k = a.findIndex(v => v >= s); if(k < 1) k = 1; const f = (s-a[k-1])/((a[k]-a[k-1])||1), p = L[i][k-1], q = L[i][k], l = hyp(q[0]-p[0], q[2]-p[2]) || 1; return { p: [p[0]+(q[0]-p[0])*f, p[2]+(q[2]-p[2])*f], y: p[1]+(q[1]-p[1])*f, t: [(q[0]-p[0])/l, (q[2]-p[2])/l] }; };
  const on = L.map(() => []); const reg = S0 => { for(const w of S0.w){ if(w.i === undefined) continue; on[w.i].push(arc(w.i, w.k)); for(const [i, k] of w.also || []) on[i].push(arc(i, k)); } };
  for(const s of sup) reg(s);
  { const o = sup.find(s => s.k === "e"); [4, 5, 6].forEach(i => on[i].push(A[i][A[i].length-1])); }
  // まず元の柱の並びを活かす
  const done = [];
  for(const q of oldP){ let b = null, bd = 27; for(const s of near(q[0], q[1], 26)){ if(s[0] > 3) continue; const a = s[2], c = s[3], ux = c[0]-a[0], uz = c[2]-a[2], t = Math.max(0, Math.min(1, ((q[0]-a[0])*ux+(q[1]-a[2])*uz)/((ux*ux+uz*uz)||1))), d = hyp(a[0]+ux*t-q[0], a[2]+uz*t-q[1]); if(d < bd){ bd = d; const l = hyp(ux, uz); b = { p: [a[0]+ux*t, a[2]+uz*t], y: a[1]+(c[1]-a[1])*t, t: [ux/l, uz/l] }; } }
    if(!b || done.some(d => hyp(d[0]-b.p[0], d[1]-b.p[1]) < 12)) continue; const m = make(b.p, b.t, b.y); if(m){ done.push(b.p); sup.push(m); reg(m); } }
  const nOld = sup.length;
  // 残った間を埋める
  const order = L.map((l, i) => i);
  for(const i of order){ const len = A[i][A[i].length-1]; if(len < 6) continue; for(let guard = 0; guard < 200; guard++){ const P = [...new Set([0, ...on[i], len])].sort((a, b) => a-b); let g = 0, k = 0; const F2 = fail.filter(f => f[0] === i).map(f => f[1]); for(let j = 0; j+1 < P.length; j++){ const w = P[j+1]-P[j], mid = pos(i, (P[j]+P[j+1])/2).p; if(mid[0] < -5) continue; if(w > g && !F2.some(f => f > P[j]+1 && f < P[j+1]-1)){ g = w; k = j; } } if(g <= 34) break; const parts = Math.ceil(g/30), c0 = P[k]+g/parts; let ok = null; for(const dv of [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12]){ const c = c0+dv; if(c < P[k]+6 || c > P[k+1]-6) continue; const q = pos(i, c); const m = make(q.p, q.t, q.y); if(m && m.w.some(w => w.i === i || (w.also || []).some(z => z[0] === i))){ ok = m; if(m.k !== "b") break; else if(Math.abs(dv) >= 4) break; } } if(ok){ sup.push(ok); reg(ok); } else { fail.push([i, c0]); } } }
  /* ---- 線の終わり（行き止まり）: 2.5m 先に横の線を渡して、がいしで引き留める ---- */
  const late = []; L.forEach((l, i) => { if(i >= 4 && i <= 7) return; for(const e of [0, 1]){ const p = e ? l[l.length-1] : l[0], q = e ? l[l.length-3] : l[2]; if(Car.kindAt(p[0], p[2]) === 9) continue; let d = 9; for(const s of near(p[0], p[2], 4)) if(s[0] !== i){ const a = s[2], b = s[3], ux = b[0]-a[0], uz = b[2]-a[2], t = Math.max(0, Math.min(1, ((p[0]-a[0])*ux+(p[2]-a[2])*uz)/((ux*ux+uz*uz)||1))); d = Math.min(d, hyp(a[0]+ux*t-p[0], a[2]+uz*t-p[2])); } if(d < 1.3 || ANCH.has(i+","+e)) continue;
    const m = hyp(p[0]-q[0], p[2]-q[2]), t = [(p[0]-q[0])/m, (p[2]-q[2])/m]; let ok = null; for(const dv of [2.5, 1.5, 3.5, 4.5, 6]){ const c = [p[0]+t[0]*dv, p[2]+t[1]*dv], a = side(c, t, 1, p[1]-5.4), b = side(c, t, -1, p[1]-5.4); if(a && b){ ok = [a, b]; break; } }
    print("終わり", i, e, p.map(Math.round).join(), ok ? "引き留め" : "柱を置けない"); if(!ok) late.push([p, t]); if(ok){ const S0 = { k: "e", p: ok.map(q => POLE(q[0], q[1], p[1])), w: [[R2(p[0]), R2(p[2]), R2(p[1]), +t[0].toFixed(3), +t[1].toFixed(3)]], c: colOf(p[0]), y: R2(p[1]+0.15) }; sup.push(S0); } } });
  for(const [p, t] of late) for(const S0 of sup) if(S0.k === "e" && S0.c !== 2){ const a = S0.p[0], b = S0.p[1], ex = b[0]-a[0], ez = b[1]-a[1], den = t[0]*ez-t[1]*ex, gx = a[0]-p[0], gz = a[1]-p[2]; if(Math.abs(den) < 1) continue; const d = (gx*ez-gz*ex)/den, u = (gx*t[1]-gz*t[0])/den; if(d > 0.5 && d < 9 && u > 0.03 && u < 0.97){ S0.w.push([R2(p[0]), R2(p[2]), R2(p[1]), +t[0].toFixed(3), +t[1].toFixed(3)]); print("  同じ横の線へ", p.map(Math.round).join()); break; } }
  /* ---- まとめ ---- */
  const rep = L.map((l, i) => { const P = [0, ...on[i], A[i][A[i].length-1]].sort((a, b) => a-b); let g = 0, at0 = 0; for(let j = 0; j+1 < P.length; j++) if(P[j+1]-P[j] > g){ g = P[j+1]-P[j]; at0 = (P[j]+P[j+1])/2; } const q = pos(i, at0); return [i, Math.round(A[i][A[i].length-1]), on[i].length, Math.round(g), q.p.map(Math.round).join()]; });
  const cnt = {}; for(const s of sup) cnt[s.k+(s.old ? "o" : "")] = (cnt[s.k+(s.old ? "o" : "")] || 0)+1;
  let bad = {}; for(const s of sup) for(const q of s.p){ const w = why(q[0], q[1], Car.hAt(q[0], q[1])); if(w && !(s.k === 'c' && w === 'track')) (bad[w] = bad[w] || []).push(q.slice(0, 2).join()); }
  // check.json の low: 足元の高さの表が、描いている地面より高い所。柱の下の端をその分下げる
  { let n = 0; for(const u of sup) for(const p of u.p){ const q = (CK.low || []).find(q => hyp(q[0]-p[0], q[1]-p[1]) < 0.06); if(q){ p[2] = R2(p[2]+q[2]-0.05); n++; } } print("足元を下げた柱", n); }
  fs.writeFileSync(DIR+"/gen.json", JSON.stringify({ add, end: join.filter(q => q[0] < NB), sup: sup.map(s => ({ k: s.k, p: s.p, w: s.w.map(w => w.slice(0, 5)), c: s.c, ...(s.y ? { y: s.y } : {}) })) }));
  print("支え", sup.length, "元の並び", nOld, JSON.stringify(cnt), "失敗", JSON.stringify(fail.map(f => [f[0], ...pos(f[0], f[1]).p.map(Math.round)])));
  print("線: 番号, 長さ, 支え, 最大の間, 場所"); for(const r of rep) print(r.join(" ")); print("気になる柱", JSON.stringify(bad)); print("横の線の長さ 最大", Math.max(...sup.filter(s => s.len).map(s => s.len)).toFixed(1));
})()
