// 道の縁を目の高さで見る・重さを測る（?dbg=1 で開いたページで読み込む: document.head.append(Object.assign(document.createElement("script"), { src: "/tools/tests/road_view.js" }))）
// __view(x, z, 見る先x, 見る先z) 立って見る・__close(x, z, 先x, 先z, 高さ) 近くで見る・__fps(秒)・__cnt() 描画の回数と三角形・__hide(名前, 出す)・__tkRoad() 街の物で車道に掛かる物
window.__err = window.__err || []; addEventListener("error", e => __err.push(e.message + " " + e.lineno)); addEventListener("unhandledrejection", e => __err.push("rej " + e.reason));
window.__go = () => [...document.querySelectorAll("button")].filter(b => /再開/.test(b.textContent)).forEach(b => b.click());
window.__h = (x, z) => __jev(`Car.hAt(${x},${z},20)`);
window.__view = (px, pz, lx, lz, eh = 1.6) => { const d = Math.hypot(lx - px, lz - pz), ux = (lx - px) / d, uz = (lz - pz) / d, y = __h(px, pz), bx = px - ux * 2, bz = pz - uz * 2; __walkTo(bx, __h(bx, bz), bz, Math.atan2(ux, uz));
  const q = __h(px + ux * 20, pz + uz * 20); window.__camfix = { pos: [px, y + eh, pz], look: [px + ux * 20, (isFinite(q) ? q : y) + 1.3, pz + uz * 20] }; return [y, q]; };
window.__close = (px, pz, lx, lz, up) => { const y = __h(px, pz); __walkTo(px - 3, y, pz + 3, 0); window.__camfix = { pos: [px, y + up, pz], look: [lx, __h(lx, lz), lz] }; return y; };
window.__hud = (on) => { let s = document.getElementById("__hud"); if(!s){ s = document.createElement("style"); s.id = "__hud"; s.textContent = "body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}"; document.head.appendChild(s); } s.disabled = on; };
window.__noon = () => __jev("Clock.skipTo(12*3600)");
window.__fps = async (s = 6) => { let n = 0, l = performance.now(); const t0 = l, g = []; await new Promise(r => { const f = () => { const t = performance.now(); g.push(t - l); l = t; n++; t - t0 < s * 1000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); g.sort((a, b) => a - b); return [+(n / ((performance.now() - t0) / 1000)).toFixed(1), +g[g.length >> 1].toFixed(0), +g[Math.floor(g.length * 0.95)].toFixed(0)]; };
window.__cnt = () => { const i = __jev("renderer").info; i.autoReset = false; return new Promise(r => requestAnimationFrame(() => { i.reset(); requestAnimationFrame(() => { const o = [i.render.calls, i.render.triangles]; i.autoReset = true; r(o); }); })); };
window.__hide = (n, v) => { let k = 0; __jev("scene").traverse(o => { if(o.isMesh && o.name === n){ o.visible = v; k++; } }); return k; };
window.__tkRoad = () => { const R = {}; let n = 0; for(const [b, L] of __jev("TownKit").bags) for(const it of L){ n++; if(b[0] === "B" || it.y - __h(it.x, it.z) > 1.5) continue; if(__RoadMap.at(it.x, it.z) === 1 && __RoadMap.at(it.x + 0.5, it.z) === 1 && __RoadMap.at(it.x - 0.5, it.z) === 1 && __RoadMap.at(it.x, it.z + 0.5) === 1 && __RoadMap.at(it.x, it.z - 0.5) === 1){ const k = it.g.n; (R[k] = R[k] || []).push([+it.x.toFixed(1), +it.z.toFixed(1)]); } } return [n, Object.entries(R).map(([k, v]) => [k, v.length, v[0]])]; };
__go(); __hud(false); __noon();
