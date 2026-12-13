// v153: 車内から「窓・扉以外の所で外が見える」隙間を数える（garage ページ play.html?m=jr&garage=1 で実行）。
//   車 1 両だけを紫の背景の前に置き、ガラス（半透明の材質）を消して、車内のあちこちから 6 方向を撮る。
//   紫の画素 = 外が見えている所。窓・扉・前面の窓・貫通路以外で紫が出たら隙間。__gapScan(vkey) → 車ごとの結果、__gapShot(...) で 1 枚見る
(() => {
  const T = THREE, R = window.__renderer, SZ = 96;
  const rt = new T.WebGLRenderTarget(SZ, SZ), buf = new Uint8Array(SZ * SZ * 4);
  const BG = new T.Color(1, 0, 1);
  const DIRS = [[0, 0, 1, "front"], [0, 0, -1, "back"], [1, 0, 0, "left"], [-1, 0, 0, "right"], [0, 1, 0.001, "up"], [0, -1, 0.001, "down"]];
  function build(vkey){
    const V = window.__VEHICLES[vkey], F = window.__furnish, out = [];
    if(V.jr){ const g = window.__JR.makePlayer(vkey), mk = g.userData.mk, hs = /^(n700|rs700)/.test(mk);
      g.userData.cars.forEach((c, i, a) => { const lead = i === 0 || i === a.length - 1, fd = c.m.userData.flip ? -1 : 1;
        const o = hs ? F.furnishHS(c.m, lead, mk, fd) : F.furnish227(c.m, lead, mk, fd); out.push({ name: vkey + "#" + i, m: c.m, o, lead, gang: [true, !lead] }); });
    } else { const g = window.__tram.mk(vkey, "東山"), u = g.userData;
      if(u.single) out.push({ name: vkey, m: g, o: F.furnishSingle(u.a, u.t7 ? "t7" : "t3", u.color), gang: [false, false], root: g });
      else { out.push({ name: vkey + "#a", m: u.a, o: F.furnishMomo(u.a, true, {}), gang: [true, false] }); out.push({ name: vkey + "#b", m: u.b.children[0], o: F.furnishMomo(u.b.children[0], false, {}), gang: [true, false] }); } }
    return out;
  }
  function stage(car){
    const sc = new T.Scene(); sc.background = BG;
    sc.add(new T.HemisphereLight(0xffffff, 0x888888, 1.0));
    const m = car.m; if(m.parent) m.parent.remove(m); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.updateMatrixWorld(true); sc.add(m);
    const hidden = [];
    m.traverse(o => { if(!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
      if(ms.every(x => x && x.transparent && (x.opacity < 0.9 || x.userData.glazed))){ o.visible = false; hidden.push(o); } });
    return { sc, hidden };
  }
  function frac(sc, cam){ R.setRenderTarget(rt); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, SZ, SZ, buf); R.setRenderTarget(null);
    let n = 0; for(let i = 0; i < buf.length; i += 4) if(buf[i] > 250 && buf[i + 1] < 5 && buf[i + 2] > 250) n++; return n / (SZ * SZ); }
  // 本体の描画ループが画面を上書きするので、別の絵に描いてから画面の上に重ねた canvas へ写す
  let big = null, cv = null;
  function show(sc, cam, ret){
    const w = innerWidth, h = innerHeight; if(!big || big.width !== w){ big = new T.WebGLRenderTarget(w, h); }
    if(!cv){ cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;left:0;top:0;z-index:99999"; document.body.appendChild(cv); }
    cv.width = w; cv.height = h; cam.aspect = w / h; cam.updateProjectionMatrix();
    R.setRenderTarget(big); R.render(sc, cam); const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(big, 0, 0, w, h, px); R.setRenderTarget(null);
    const g = cv.getContext("2d"), im = g.createImageData(w, h); for(let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(im, 0, 0); return ret;
  }
  window.__gapShow = show; window.__gapStage = stage;
  window.__gapCars = build;
  window.__gapScan = (vkey, only) => {
    const cars = build(vkey), res = [];
    for(const car of cars){ if(only != null && cars.indexOf(car) !== only) continue;
      const { sc } = stage(car), o = car.o, cam = new T.PerspectiveCamera(90, 1, 0.03, 500), fl = o.floor(0, 0);
      const rows = [];
      for(let z = o.zMin + 0.25; z <= o.zMax - 0.2; z += 1.0) for(const x of [0, o.wx - 0.4, -(o.wx - 0.4)]) for(const h of [1.62, 1.15]){
        cam.position.set(x, o.floor(x, z) + h, z);
        const f = DIRS.map(d => { cam.up.set(0, 1, 0); cam.lookAt(x + d[0], cam.position.y + d[1], z + d[2]); cam.updateMatrixWorld(true); return +frac(sc, cam).toFixed(3); });
        rows.push([+x.toFixed(2), +z.toFixed(2), h, ...f]); }
      const mx = [0, 0, 0, 0, 0, 0]; for(const r of rows) for(let k = 0; k < 6; k++) mx[k] = Math.max(mx[k], r[3 + k]);
      res.push({ name: car.name, zMin: o.zMin, zMax: o.zMax, wx: o.wx, floor: fl, max: mx, up: rows.filter(r => r[0] === 0 && r[7] > 0).map(r => r[1] + "/" + r[2] + ":" + r[7]), down: rows.filter(r => r[0] === 0 && r[8] > 0).map(r => r[1] + "/" + r[2] + ":" + r[8]), n: rows.length });
      window.__gapLast = { sc, car }; }
    return res;
  };
  // 1 枚見る: 画面に描く（スクリーンショット用）。pos = [x, 目の高さ（床から）, z]、look = [yaw（0 = +z、左が正）, pitch]
  window.__gapShot = (vkey, idx, pos, look, fov) => {
    const car = build(vkey)[idx], { sc } = stage(car), o = car.o, cam = new T.PerspectiveCamera(fov || 75, R.domElement.width / R.domElement.height, 0.03, 500);
    cam.position.set(pos[0], o.floor(pos[0], pos[2]) + pos[1], pos[2]);
    const cy = Math.cos(look[1]); cam.lookAt(cam.position.x + Math.sin(look[0]) * cy, cam.position.y + Math.sin(look[1]), cam.position.z + Math.cos(look[0]) * cy);
    return show(sc, cam, { name: car.name, zMin: o.zMin, zMax: o.zMax, wx: o.wx });
  };
  return "ok";
})()
