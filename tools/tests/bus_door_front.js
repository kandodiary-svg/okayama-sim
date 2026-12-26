/* バスの扉の前・待つ所から扉までに、街灯・電柱・自販機・信号・ポスト・看板などが立っていないか（画面の中で動かす: ?m=walk&dbg=1 のページの __jev、または試験台）。
   戻り値 [街灯の数, 種類ごとの当たった数, 当たった所]。小物の sighead（高さ 5m の灯器）は数えない。電柱はタイルを読んだ所だけ数える */
(() => { Env.apply(); const o = {}, L = []; const add = (k, x, z, r) => { for(const { s } of BusStops.near(x, z, 20)) for(const b of s.b){ const dx = x - b[0], dz = z - b[1], u = dx * b[2] + dz * b[3], l = dx * b[3] - dz * b[2]; if(l > -1.3 - r && l < 3.1 + r && u > (l < 1.45 ? -7 : -2.2 - r) && u < (l < 1.45 ? 8 : 6.4 + r)){ o[k] = (o[k] || 0) + 1; L.push(k + " " + s.id + s.name + " u" + u.toFixed(1) + " o" + l.toFixed(1)); return; } } };
  for(const p of Env.posts) add("街灯", p.x, p.z, 0.12); for(const F of FgProps.files.values()){ for(const p of F.pole) add("電柱", p.x, p.z, 0.18); for(const p of F.vend) add("自販機", p.x, p.z, 0.4); }
  for(const k in FgStreet.groups) if(k !== "sighead" && k !== "shelter" && k !== "shglass"){ const I = FgStreet.groups[k].items; for(let i = 0; i < I.length; i += 5) add("小物:" + k, I[i], I[i + 2], 0.1); }
  for(const [, A] of TownKit.bags) for(const it of A) if(it.g.h * it.k > 0.3) add("街の物:" + it.g.n, it.x, it.z, 0.1);
  return JSON.stringify([Env.posts.length, o, L]); })()
