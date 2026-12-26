/* バスの扉の前・待つ所から扉まで・停まる車体の所に掛かる植え込み（veg の leaf）を選び、data/stopclear.json（clear.json と同じ形: "file:pos" → 三角形の番号）にする。
   アプリの中で動かす（試験台、または ?dbg=1 のページ）。data/bus_stops.json を作り直した後に:
     __stopVeg() → __stopVegOut.done になったら __stopVegOut.json を data/stopclear.json に書く。
   つながった形（植え込み 1 株・1 列）ごとに丸ごと消す。所の決め方は BusStops.keep と同じ（半径 0） */
globalThis.__stopVeg = () => { const Z = globalThis.__stopVegOut = { n: 0, comp: 0, tri: 0, stops: {}, e: [], chunks: {}, done: false };
  (async () => { const by = new Map(); for(const c of S.scene.chunks) if(c.layer === "veg" && c.mat === "leaf" && c.nrm === undefined) (by.get(c.file) || by.set(c.file, []).get(c.file)).push(c);
    if(Clear.ready) await Clear.ready; Clear.M = (await (await fetch("data/clear.json")).json()).chunks;   // 前に作った stopclear.json の分は数えない
    for(const [fk, L] of by){ try { const F = S.scene.files[fk], buf = await fetchPacked(F ? F.file : fk + ".bin");
      for(const c of L){ const M = Clear.M, k0 = c.file + ":" + c.pos, had = new Set(M && M[k0] || []), q = new Int16Array(buf, c.pos, c.count * 3), o = c.origin, sc = c.scale, n = c.count, P = i => [o[0] + q[i * 3] * sc, o[1] + q[i * 3 + 1] * sc, o[2] + q[i * 3 + 2] * sc];
        const hit = []; for(let t = 0; t + 2 < n; t += 3){ const a = P(t), b = P(t + 1), d = P(t + 2), R = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(a[0] - d[0], a[2] - d[2]), Math.hypot(b[0] - d[0], b[2] - d[2])), N = Math.min(24, Math.max(2, Math.ceil(R / 0.25))); let s = null;
          for(let i = 0; i <= N && !s; i++) for(let j = 0; j <= N - i && !s; j++){ const w = i / N, v = j / N; s = BusStops.keep(a[0] + (b[0] - a[0]) * w + (d[0] - a[0]) * v, a[2] + (b[2] - a[2]) * w + (d[2] - a[2]) * v, 0, a[1]) || null; }
          if(s && Math.abs(s.y - a[1]) < 2.5) hit.push([t, s]); }
        if(hit.length){ const id = new Map(), par = [], vid = new Int32Array(n), find = x => { while(par[x] !== x){ par[x] = par[par[x]]; x = par[x]; } return x; };
          for(let i = 0; i < n; i++){ const k = q[i * 3] + "," + q[i * 3 + 1] + "," + q[i * 3 + 2]; let v = id.get(k); if(v === undefined){ v = par.length; par.push(v); id.set(k, v); } vid[i] = v; }
          for(let t = 0; t < n; t += 3){ if(had.has(t / 3)) continue; const r = find(vid[t]); par[find(vid[t + 1])] = r; par[find(vid[t + 2])] = r; }
          const G = new Set(); for(const [t, s] of hit){ if(had.has(t / 3)) continue; G.add(find(vid[t])); Z.stops[s.id + s.name] = (Z.stops[s.id + s.name] || 0) + 1; } Z.comp += G.size; const out = []; for(let t = 0; t < n; t += 3) if(!had.has(t / 3) && G.has(find(vid[t]))) out.push(t / 3); if(out.length){ Z.chunks[k0] = out; Z.tri += out.length; } } } Z.n++; } catch(e){ Z.e.push(fk + " " + String(e).slice(0, 100)); } }
    Z.json = JSON.stringify({ note: "バスの扉の前の植え込み。tools/pipeline/bus_gtfs/stopveg.js", chunks: Z.chunks }); Z.done = true; })(); return 1; };
