// v156: 車両の見た目の確認用スタジオ（play.html?m=jr&garage=1 で実行）。地面・線路を敷き、車両を並べて固定カメラで撮る。
//   __studio.put([{k:"jr_u227_3", x:0, z:0, yaw:0}, ...]) → 並べる。__studio.cam([px,py,pz],[lx,ly,lz],fov)
(() => {
  const T = THREE, sc = __scene;
  if(window.__studio) return "already";
  sc.children.filter(o => /^outer_/.test(o.name)).forEach(o => o.visible = false);
  const g = new T.Group(); g.name = "studio"; sc.add(g);
  const cv = document.createElement("canvas"); cv.width = cv.height = 512; const c = cv.getContext("2d");
  c.fillStyle = "#8d8a83"; c.fillRect(0, 0, 512, 512);
  for(let i = 0; i < 9000; i++){ const v = 110 + Math.random() * 60 | 0; c.fillStyle = `rgba(${v},${v - 3},${v - 8},.35)`; c.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(60, 60);
  const gm = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({ map: tx })); gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true; g.add(gm);
  const bal = new T.Mesh(new T.BoxGeometry(3.4, 0.25, 300), new T.MeshLambertMaterial({ color: 0x6d675e })); bal.position.y = 0.12; g.add(bal);
  const sl = new T.MeshLambertMaterial({ color: 0x4a3c30 });
  for(let z = -150; z < 150; z += 0.62){ const s = new T.Mesh(new T.BoxGeometry(2.2, 0.16, 0.22), sl); s.position.set(0, 0.3, z); g.add(s); }
  const rl = new T.MeshPhongMaterial({ color: 0x9a9da0, shininess: 80 });
  for(const x of [-0.5335, 0.5335]){ const r = new T.Mesh(new T.BoxGeometry(0.07, 0.16, 300), rl); r.position.set(x, 0.46, 0); g.add(r); }
  const items = [];
  function put(list){
    for(const it of items) g.remove(it); items.length = 0;
    for(const d of list){ let o;
      if(__VEHICLES[d.k]?.jr){ o = __JR.makePlayer(d.k); let z = 0; for(const c of o.userData.cars){ c.m.position.set(0, 0, -c.off); if(c.m.userData.flip) c.m.rotation.y = Math.PI; } }
      else if(__VEHICLES[d.k]) { o = __tram.mk(d.k, "東山"); const u = o.userData; if(u.b){ u.a.position.z = 4.87; u.b.position.z = -4.87; u.j.position.set(0, 1.75, 0); } }   /* 連接車は各車体を軌道上の位置へ */
      else if(d.make) o = d.make();
      o.position.set(d.x || 0, d.y != null ? d.y : (__VEHICLES[d.k]?.jr ? 0.0 : 0), d.z || 0); o.rotation.y = d.yaw || 0; g.add(o); items.push(o); }
    return items.length;
  }
  function cam(p, l, fov){ window.__camfix = { pos: p, look: l, fov: fov || 50 }; }
  window.__studio = { put, cam, g, items };
  return "ok";
})()
;// 車内: __studio.inside("jr_u227_3", 1, [x, eye, z], [lookx, looky, lookz])
(() => { if(window.__studio.inside) return;
  window.__studio.inside = (vkey, idx, p, l, fov) => {
    eval(window.__scanSrc || ""); const cars = window.__gapCars(vkey), car = cars[idx];
    for(const it of window.__studio.items) window.__studio.g.remove(it); window.__studio.items.length = 0;
    const m = car.m; if(m.parent) m.parent.remove(m); m.position.set(0, 0.0, 0); m.rotation.set(0, 0, 0); window.__studio.g.add(m); window.__studio.items.push(m);
    const f = car.o.floor(p[0], p[2]); window.__camfix = { pos: [p[0], f + p[1], p[2]], look: [l[0], f + l[1], l[2]], fov: fov || 60 };
    __camera && (__camera.near = 0.05, __camera.updateProjectionMatrix());
    return JSON.stringify({ zMin: car.o.zMin, zMax: car.o.zMax, wx: car.o.wx, floor: f });
  };
})();
