// 確かめ用（?dbg=1 のページで読み込む）: TownKit の物を順に見る。V(名前, 何番目, 距離, 高さ, 角度) / S1(種類, 番号, 距離, 高さ, 角度) / vis(0|1) / fps(秒) / tour([[x,z]..])
(() => {
  const st0 = document.createElement("style"); st0.id = "hideui"; st0.textContent = "body>*:not(canvas):not(script):not(style){visibility:hidden!important} canvas{visibility:visible!important}"; document.head.appendChild(st0);
  const T = () => window.__TownKit, C = () => window.__camera, gy = (x, z) => { try { return __jev(`Car.hAt(${x},${z})`) || 3; } catch(e){ return 3; } };
  window.V = (n, i, d, h, ang) => { const L = T().list(n, { x: C().position.x, z: C().position.z }, 1500), p = L[i || 0]; if(!p) return "none " + n; const a = p[3] + (ang === undefined ? 0.5 : ang); d = d || 6; window.__camfix = { pos: [p[0] + Math.sin(a) * d, p[1] + (h || 1.9), p[2] + Math.cos(a) * d], look: [p[0], p[1] + 0.8, p[2]], fov: 60 }; return JSON.stringify(p) + L.length; };
  window.S1 = (t, i, d, h, ang, up) => { let v = T().sites[t][i], n = t; if(t === "bld"){ n = v[0]; v = v.slice(1); } const a = (t === "bld" ? v[2] * Math.PI / 180 : 0) + (ang || 0), o = gy(v[0], v[1]); window.__camfix = { pos: [v[0] + Math.sin(a) * d, o + h, v[1] + Math.cos(a) * d], look: [v[0], o + (up === undefined ? 1.5 : up), v[1]], fov: 60 }; return n + JSON.stringify(v); };
  window.fps = (s) => new Promise(r => { let n = 0; const t0 = performance.now(), f = () => { n++; const t = performance.now(); if(t - t0 > s * 1000) r(+(n / (t - t0) * 1000).toFixed(1)); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  window.vis = (v) => T().group.traverse(o => v ? o.layers.set(0) : o.layers.disableAll());
  window.ab = async (k) => { const o = []; for(let i = 0; i < (k || 2); i++){ vis(1); await fps(.5); const a = await fps(2); vis(0); await fps(.5); const b = await fps(2); o.push([a, b]); } vis(1); return o; };
  window.T1 = { bad: {}, n: {}, log: [] };
  window.tour = async (P) => { T1.end = 0; for(const [x, z] of P){ window.__camfix = { pos: [x, gy(x, z) + 9, z], look: [x + 30, gy(x, z) + 1, z + 30], fov: 70 }; let q = 0, last = -1; for(let i = 0; i < 50; i++){ await new Promise(r => setTimeout(r, 1000)); const s = T().st.gen + T().wdone.size; if(s === last){ if(++q > 5) break; } else q = 0; last = s; } const a = T().audit(); for(const b of a.bad) T1.bad[b[0] + b[1] + "," + b[2]] = b; const c = T().counts(); for(const k in c) T1.n[k] = Math.max(T1.n[k] || 0, c[k]); T1.log.push([x, z, a.n, a.bad.length, T().st.tris]); } T1.end = 1; };
  setInterval(() => { if(window.__Pause && __Pause.on) __Pause.set(false); }, 400);
})();
