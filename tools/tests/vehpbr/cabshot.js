// v156: 運転台だけを撮る（garage ページ）。__cabShot(kind, np, nb, hs, yaw, pitch) → 画面の上の canvas に描く
(() => {
  const T = THREE, R = window.__renderer, C = window.__cab.Cab;
  let big = null, cv = null;
  const S = { t: 3, clock: 9 * 3600 + 5 * 60, speed: 42, notch: 0, mc: 0, bv: 2, stops: [{ name: "岡山", arc: 0 }, { name: "北長瀬", arc: 2600 }, { name: "庭瀬", arc: 5200 }], stopIndex: 1, pos: 600,
    route: { name: "山陽本線 普通" }, doorOpen: false, emergency: false, _cabLight: 1, acc: 0 };
  window.__cabS = S; if(!__S.speedLim){ __S.speedLim = [90, 90]; __S.arc = [0, 1e6]; }
  window.__cabShot = (kind, np, nb, hs, yaw, pitch, fov) => {
    C.bind({ getMC: () => S.mc, getBV: () => S.bv }); C.setNotches(np, nb, hs, kind); S.t += 0.5;
    for(let i = 0; i < 4; i++) C.update(0.05, S);
    const w = innerWidth, h = innerHeight; if(!big){ big = new T.WebGLRenderTarget(w * 1, h * 1); }
    if(!cv){ cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;left:0;top:0;z-index:99999"; document.body.appendChild(cv); }
    cv.width = w; cv.height = h;
    const cam = C._cam; cam.aspect = w / h; cam.fov = fov || 56; cam.rotation.set(pitch || 0, yaw || 0, 0, "YXZ"); cam.updateProjectionMatrix();
    const wc = new T.PerspectiveCamera(cam.fov, w / h, 0.5, 4000); wc.position.set(0, 3.2, 20); wc.rotation.set(pitch || 0, yaw || 0, 0, "YXZ"); wc.updateMatrixWorld(true);
    R.setRenderTarget(big); R.autoClear = true; R.render(__scene, wc); R.autoClear = false; R.clearDepth(); R.render(C._scene, cam); R.autoClear = true;
    const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(big, 0, 0, w, h, px); R.setRenderTarget(null);
    const g = cv.getContext("2d"), im = g.createImageData(w, h); for(let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(im, 0, 0);
    return "ok";
  };
  return "ok";
})()
