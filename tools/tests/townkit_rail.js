/* 街の物（TownKit）が線路に掛かっていないかを、街の中の全部の線路に沿って調べる（ブラウザの中で動かす。?dbg=1）
   先に rail_audit_inpage.js を __jev で評価しておく。使い方: __jev(この文字列); await __TKRail(300) → 結果は window.__TKR
   見た目のカメラは動かさず、TownKit だけに線路の上の点を渡して街を組み立てさせる。線路の中心からの幅は建築限界（新幹線 2.2m・在来線 1.9m・路面電車 1.4m） */
(() => {
  const P = [];   // [x,y,z,限界の幅,線]
  for(const L of lines) for(let i = 0; i < L.n; i++){ if(L.tun && L.tun[i]) continue; P.push([L.p[3 * i], L.p[3 * i + 1], L.p[3 * i + 2], L.hs ? 2.2 : 1.9, "jr:" + L.key + L.ti]); }
  for(const k of ["higashi", "seiki", "higashi_r", "seiki_r"]){ const T = S.routes && S.routes[k] && S.routes[k].track; if(T) for(const q of T) P.push([q[0], q[1], q[2], 1.4, "tram:" + k]); }
  const G = new Map(), CS = 30, key = (x, z) => Math.floor(x / CS) + "_" + Math.floor(z / CS);
  for(const p of P){ const k = key(p[0], p[2]); let a = G.get(k); if(!a) G.set(k, a = []); a.push(p); }
  window.__TKRail = async (step = 300) => {
    const T = window.__TownKit, tick = T.tick, R = window.__TKR = { stops: 0, items: 0, near: 0, bad: [], end: 0 }, seen = new Set(); T.tick = () => {};
    const stops = []; for(const p of P) if(Math.abs(p[0]) < 9000 && Math.abs(p[2]) < 9000 && !stops.some(q => Math.hypot(q[0] - p[0], q[1] - p[2]) < step)) stops.push([p[0], p[2], p[1]]);
    R.total = stops.length;
    try { for(const [x, z, y] of stops){ let still = 0; for(let i = 0; i < 220 && still < 6; i++){ tick({ x, y: y + 10, z }); await __RA.sleep(62); still = T.st.todo ? 0 : still + 1; }
      R.stops++;
      for(const [b, L] of T.bags) for(const it of L){ if(seen.has(it)) continue; seen.add(it); R.items++; const g = it.g, s = it.k, tr = /^(st1|st2|t[bcnjs]\d|pa\d|nb\d)$/.test(g.n), hx = tr ? 0.4 : g.e[0] / 2 * s, hz = tr ? 0.4 : g.e[2] / 2 * s, cx = tr ? it.x : it.x + (g.cx * it.c + g.cz * it.s) * s, cz = tr ? it.z : it.z + (g.cz * it.c - g.cx * it.s) * s;
        const i0 = Math.floor(cx / CS), j0 = Math.floor(cz / CS); let hit = null, nr = 0;
        for(let i = i0 - 1; i <= i0 + 1 && !hit; i++) for(let j = j0 - 1; j <= j0 + 1 && !hit; j++) for(const p of G.get(i + "_" + j) || []){ const dx = p[0] - cx, dz = p[2] - cz, u = Math.max(0, Math.abs(dx * it.c - dz * it.s) - hx), v = Math.max(0, Math.abs(dx * it.s + dz * it.c) - hz), d = Math.hypot(u, v); if(d < 6) nr = 1; if(d < p[3] && it.y < p[1] + 4.8 && it.y + g.h * s > p[1] + 0.3){ hit = [g.n, +it.x.toFixed(1), +it.z.toFixed(1), b, p[4], +d.toFixed(2), +(it.y - p[1]).toFixed(1)]; break; } }
        R.near += nr; if(hit) R.bad.push(hit); }
    } } finally { T.tick = tick; R.end = 1; }
    return R.bad.length;
  };
  return P.length;
})()
