/* 柱を 1 本ずつ、描いている形そのものに当てて確かめる（KEEP=1 の試験台の g の中で読む。go.js の pump が要る）
   足元（床から離れていないか・埋まっていないか）、まわり 0.28m の物（壁・欄干・電柱・木・上屋）、線路から見て欄干の外に出ていないか
   → TW/check.json: { ok: [x,z]…, bad: [[x, z, わけ, 値, 相手]…], edge: [[欄干の x, z]…] } 。前に良かった柱はとばす */
globalThis.__C = { n: 0, end: 0 };
globalThis.poleCheck = async () => { const fs = require("fs"), F = globalThis.PC_FILE || "/home/claude/w/check.json", T3 = THREE; let R = { ok: [], bad: [], edge: [] }; try { R = JSON.parse(fs.readFileSync(F)); } catch(e){} R.bad = []; R.low = R.low || [];
  const ok = new Set(R.ok.map(p => p.join())), left = []; for(const s of __ev("TramWire.SUP")) for(const p of s.p){ const k = p[0]+","+p[1]; if(ok.has(k) || left.some(q => q.k === k)) continue; let w = s.w[0], b = 1e9; for(const q of s.w){ const d = Math.hypot(q[0]-p[0], q[1]-p[1]); if(d < b){ b = d; w = q; } } left.push({ k, p, w, c: s.k === "c" }); }
  const rc = new T3.Raycaster(), V = (x, y, z) => new T3.Vector3(x, y, z), nameOf = o => { let q = o, n = ""; while(q && !n){ n = q.name; q = q.parent; } return n || o.material.type || "?"; };
  if(globalThis.PC_ONLY) for(let i = left.length; i--;) if(!PC_ONLY(left[i].p)) left.splice(i, 1);
  __C.total = left.length;
  while(left.length){ const c = left[0].p, near = left.filter(q => Math.hypot(q.p[0]-c[0], q.p[1]-c[1]) < 150); for(const q of near) left.splice(left.indexOf(q), 1);
    await pump(__Stream.update(c[0], c[1], true, 350), 20000); try { __evW("lifeApi").teleport(c[0], c[1], 0, __Car.hAt(c[0], c[1])); } catch(e){} await pump(new Promise(r => setTimeout(r, 1200)));
    __scene.updateMatrixWorld(true); const ms = [], inst = new Map(), M = new T3.Matrix4(), W = new T3.Matrix4();
    __scene.traverseVisible(o => { if(!o.isMesh || !o.geometry.attributes.position) return; const nm = nameOf(o); if(/^tramwire|sky|human|ped|cloud|farTerrain|okaNear|water|_ao/i.test(nm)) return; let d = o; while(d){ if(d.userData && (d.userData.dyn || d.userData.veh || d.userData.single)) return; d = d.parent; }
      if(!o.geometry.boundingSphere) try { o.geometry.computeBoundingSphere(); } catch(e){ return; } const bs = o.geometry.boundingSphere; if(!bs) return;
      if(o.isInstancedMesh){ if(o.parent === __scene && !o.name) return; for(let i = 0; i < o.count; i++){ o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M); const q = bs.center.clone().applyMatrix4(W), r = bs.radius*W.getMaxScaleOnAxis(); if(!(r > 0.02)) continue; for(const n of near) if(Math.hypot(q.x-n.p[0], q.z-n.p[1]) < r+1){ if(!inst.has(n.k)) inst.set(n.k, []); inst.get(n.k).push([o, W.clone()]); } } return; }
      o.__c = bs.center.clone().applyMatrix4(o.matrixWorld); o.__r = bs.radius*o.matrixWorld.getMaxScaleOnAxis(); ms.push(o); });
    const tmp = new T3.Mesh(); tmp.matrixAutoUpdate = false;
    for(const n of near){ const [x, z, y0, y1] = n.p, A = ms.filter(o => Math.hypot(o.__c.x-x, o.__c.z-z) < o.__r+28), B = A.filter(o => Math.hypot(o.__c.x-x, o.__c.z-z) < o.__r+1), I = inst.get(n.k) || [];
      const cast = (a, b, L, wi) => { const d = b.clone().sub(a), l = d.length(); rc.set(a, d.normalize()); rc.near = 0; rc.far = l; const H = []; for(const o of L) try { H.push(...rc.intersectObject(o, false)); } catch(e){} if(wi) for(const [o, m] of I){ tmp.geometry = o.geometry; tmp.material = o.material; tmp.matrixWorld.copy(m); const h = []; try { tmp.raycast(rc, h); } catch(e){} for(const q of h){ q.nm = nameOf(o); H.push(q); } } return H.sort((p, q) => p.distance-q.distance); };
      let why = null; const foot = cast(V(x, y0+2.2, z), V(x, y0-3, z), B, false).map(h => h.point.y-y0), f = foot.sort((p, q) => Math.abs(p)-Math.abs(q))[0], top = Math.max(...foot, -9);
      if(f !== undefined && f < -0.12 && f > -1.5){ R.low.push([x, z, +f.toFixed(2)]); } else if(f === undefined || f < -0.22) why = ["足元が浮く", f === undefined ? "床なし" : f.toFixed(2), ""]; else if(!n.c && top > 0.3) why = ["足元が埋まる", top.toFixed(2), ""]; else if(n.c && top > 0.55) why = ["足元が埋まる", top.toFixed(2), ""];
      // 線路から柱まで: 欄干・壁
      if(!n.c){ const h = cast(V(n.w[0], y0+0.75, n.w[1]), V(x, y0+0.75, z), A, false).filter(q => /bridge|brail|rail|liftwall|edgewall/i.test(nameOf(q.object))); const g = h[h.length-1]; if(g){ R.edge.push([+g.point.x.toFixed(2), +g.point.z.toFixed(2)]); why = why || ["欄干の外", (Math.hypot(n.w[0]-x, n.w[1]-z)-g.distance).toFixed(2), nameOf(g.object)]; } }
      if(!why) for(const h of [0.5, 1.2, 2.3, 3, 4.5, 6.5]){ if(y0+h > y1) break; for(let i = 0; i < 8 && !why; i++){ const t = i*Math.PI/4, r = 0.28, a = V(x, y0+h, z), b = V(x+Math.cos(t)*r, y0+h, z+Math.sin(t)*r); let g = cast(a, b, B, true)[0] || cast(b, a, B, true)[0]; if(g) why = ["すぐそばに物", h, g.nm || nameOf(g.object)]; } if(why) break; }
      // 真上から: 建物の中に丸ごと入って、屋根が柱にかかっていないか
      if(!why){ const h = cast(V(x, y0+45, z), V(x, y0+1.2, z), B, false).filter(q => !/veg|tree|pwire|leaf/i.test(nameOf(q.object)))[0]; if(h) why = ["屋根の下", (h.point.y-y0).toFixed(1), nameOf(h.object)]; }
      if(why) R.bad.push([x, z, ...why]); else R.ok.push([x, z]); __C.n++; }
    fs.writeFileSync(F, JSON.stringify(R)); }
  __C.end = 1; };
poleCheck().catch(e => { __C.end = "ERR "+e.stack; }); "started"
