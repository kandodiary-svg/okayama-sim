/* v338: 車の中の表示をゲームの状態とつなぐ（CarKit は形と絵、ここは時刻・地図・料金・乗っている人）。app.js の囲みの中で使う */
const CarIn = (() => {
  const CK = window.__CarKit; if(!CK) return { init(){}, tick(){}, hide(){}, warm(){} };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const walkTaxi = () => typeof window.__TX !== "undefined" ? window.__TX : null;
  // いま地図の中心にする車: 徒歩で乗っているタクシーか、自分の車
  const mine = () => { const X = walkTaxi(), W = window.__Walk; if(X && X.c && W && W.taxi) return { x: X.c.x, z: X.c.z, yaw: Math.atan2(X.c.dx, X.c.dz), to: X.dest ? { x: X.dest.x, z: X.dest.z, n: X.dest.n } : null, rem: X.phase === "drive" && !X.pending ? Math.max(0, X.c.stopRem || 0) : null, R: null };
    const C = Car.C, t = Nav.target; return { x: C.x, z: C.z, yaw: C.yaw, to: t ? { x: t.x, z: t.z, n: t.name } : null, rem: t ? Nav.remDist() : null, R: Nav.active ? Nav.st.R : null, prog: Nav.st.prog }; };

  /* ---- 中央の画面: 車のナビと同じ地図・同じ道筋（北が上）。下の地図は、車が画面の 1/5 ほど動いた時だけ描き直す ---- */
  const bc = document.createElement("canvas"), pc = document.createElement("canvas"); let base = null, asked = false;
  const MPP = 1.25;   // 1 画素あたりの長さ（m）
  function navi(g, w, h, dark){
    if(!NavRoad.X && !Car.C.active && !(window.__Walk && window.__Walk.taxi)) return false;   // 乗るまでは道のデータを読まない
    if(!NavRoad.X){ if(!asked && !NavRoad.failed){ asked = true; NavRoad.load(); } return false; } const D = Nav.Draw, m = mine(), bw = Math.round(w * 1.5), bh = Math.round(h * 1.7), P = D.pal();
    if(!base || base.w !== bw || base.h !== bh || base.P !== P || Math.abs(m.x - base.cx) > w * 0.22 * MPP || Math.abs(m.z - base.cz) > h * 0.30 * MPP){
      bc.width = bw; bc.height = bh; const b = bc.getContext("2d"), ps = 4, pw = Math.ceil(bw / ps), ph = Math.ceil(bh / ps), x0 = m.x - bw / 2 * MPP, z0 = m.z - bh / 2 * MPP; pc.width = pw; pc.height = ph; const pg = pc.getContext("2d"), im = pg.createImageData(pw, ph); D.ground(im, pw, ph, x0, z0, MPP * ps); pg.putImageData(im, 0, 0); b.imageSmoothingEnabled = true; b.drawImage(pc, 0, 0, pw * ps, ph * ps);
      const v = { x0, z0, x1: x0 + bw * MPP, z1: z0 + bh * MPP, mpp: MPP * 1.6, k: 1.5, sx: (x) => (x - x0) / MPP, sz: (z) => (z - z0) / MPP }; D.roads(b, v); D.rails(b, v); D.names(b, v, (x, z) => [v.sx(x), v.sz(z)], bw, bh, []); base = { w: bw, h: bh, P, cx: m.x, cz: m.z, x0, z0 }; }
    const ox = m.x - w / 2 * MPP, oz = m.z - h * 0.54 * MPP, sx = (x) => (x - ox) / MPP, sz = (z) => (z - oz) / MPP; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(bc, (base.x0 - ox) / MPP, (base.z0 - oz) / MPP);
    if(m.R && m.R.total){ const a = cl(m.prog || 0, 0, m.R.total), b = Math.min(m.R.total, a + 900), n = Math.max(2, Math.ceil((b - a) / 6)), pts = []; for(let i = 0; i <= n; i++){ const p = m.R.ptAt(a + (b - a) * i / n); pts.push(sx(p[0]), sz(p[1])); } D.route(g, pts, 1.7); }
    if(m.to){ const X = sx(m.to.x), Y = sz(m.to.z); if(X > 0 && X < w && Y > 0 && Y < h) D.pinAt(g, X, Y, "#ff3d8b", 1.7); }
    D.car(g, sx(m.x), sz(m.z), Math.PI - m.yaw, 1.9);
    g.textBaseline = "middle"; const hh = h * 0.15; g.fillStyle = dark ? "rgba(12,20,30,.92)" : "rgba(20,38,56,.92)"; g.fillRect(0, h - hh, w, hh); g.fillStyle = "#f3f6f8"; g.font = "700 " + hh * 0.56 + "px 'Hiragino Sans','Noto Sans JP',sans-serif"; const y = h - hh * 0.48;
    g.textAlign = "right"; const r = m.rem != null && m.rem === m.rem ? (m.rem >= 1000 ? (m.rem / 1000).toFixed(1) + " km" : Math.round(m.rem / 10) * 10 + " m") : clock(); g.fillText(r, w - hh * 0.3, y); const rw = g.measureText(r).width + hh * 0.8;
    g.textAlign = "left"; let t = m.to && m.to.n ? String(m.to.n) : "目的地なし"; while(t.length > 2 && g.measureText(t).width > w - rw - hh * 0.4) t = t.slice(0, -2) + "…"; g.fillText(t, hh * 0.3, y);
    return true; }
  const clock = () => { const s = ((S.clock || 0) % 86400 + 86400) % 86400; return String(Math.floor(s / 3600)).padStart(2, "0") + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0"); };

  /* ---- タクシーの表示: 画面の上の料金と同じ数を出す ---- */
  function taxi(kit){
    const X = walkTaxi(); if(X && X.u && X.u.kit === kit){ if(X.R && (X.phase === "drive" || X.phase === "arrive")) return { state: X.phase === "arrive" ? "支払" : "賃走", fare: Taxi.meterFare(X.R), night: !!X.R.night }; return { state: X.phase === "choose" ? "賃走" : X.called ? "迎車" : "空車", fare: X.phase === "choose" ? Taxi.FARE.base : 0, night: false }; }
    const T = Taxi.T, Qx = !T.on && Quest.on && Quest.Q.def && Quest.Q.def.id === "car_taxi" ? Quest.Q : null; if(Qx) return Qx.txR ? { state: "賃走", fare: Taxi.meterFare(Qx.txR), night: Qx.txR.night } : { state: Qx.stops && Qx.stops[Qx.i] ? "迎車" : "空車", fare: 0, night: false };
    if(!T.on) return { state: "空車", fare: 0, night: false };
    if(T.ride && (T.st === "ride" || T.st === "pay")) return { state: "賃走", fare: Taxi.meterFare(T.ride) + (T.ride.fee || 0), night: !!T.ride.night };
    if(T.st === "pay") return { state: "支払", fare: T.paid || 0, night: !!T.paidNight }; if(T.st === "pick") return { state: "迎車", fare: T.call ? T.call.fee || 0 : 0, night: false }; return { state: "空車", fare: 0, night: false }; }

  /* ---- 乗っている人: 外から見た時の自分の車の運転者と、営業中のタクシーのお客さん。運転席の視点では運転者は描かない ---- */
  let grpH = null, looks = new Map(); const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), tint = [1, 1, 1, 1];
  const put = (car, ci, x, y, z, walk, seed) => { _l.makeTranslation(x, y, z); _m.multiplyMatrices(car, _l); HumanKit.tintOf(seed, tint, ci); grpH.add(ci, _m, 0, walk, seed, tint, null, 0); };
  function hide(){ if(grpH && grpH._on){ grpH.hide(); grpH._on = false; } }
  function tick(own, parent){   // own = 自分の車の userData（carInterior のある物だけ）、parent = 車体の付いている組
    const kit = own && own.kit, C = Car.C, show = kit && C.active && HumanKit.ok && parent.visible; if(!show){ hide(); return; }
    if(!grpH) grpH = HumanKit.group(5, { capNear: 5, hq: true, shadow: false }); grpH._on = true; grpH.begin(); const body = own.body; body.updateWorldMatrix(true, false); const T = kit.T, M = body.matrixWorld;
    if(C.view !== "driver"){ const p = driver(kit.name); if(p) put(M, p.ci, p.x, p.floor, p.z, p.walk, 3.7); }
    const R = kit.name === "taxi" && (Taxi.T.on ? Taxi.T.st === "ride" && Taxi.T.ride : Quest.on && Quest.Q.txR); if(R){ const H = T.R1, D = driver(kit.name); for(let i = 0; i < Math.min(D ? 4 : 3, R.n || 1); i++){ const sd = Math.round((R.t0 || 0) * 10) % 997 + i * 7.3, ci = HumanKit.pickChar(sd, i === 0 ? { tag: R.tour ? "young" : "suit" } : null); if(i === 3) put(M, ci, -D.x, (D.walk < 0 ? D.floor + 0.79 : D.floor + D.seat) - 0.79, D.z, -1, sd); else put(M, ci, [H[0], -H[0], 0][i], H[1] - 0.79, H[2], -1, sd); } }
    grpH.end(); }
  // 運転者 1 人: ハンドルを握り、足をペダルに置いた姿勢（車種ごとに 1 回だけ作る）
  function driver(spec, want){
    const k = spec + (want ? want.tag : ""); if(looks.has(k)) return looks.get(k); if(!HumanKit.ok) return null; const p = CK.pose(spec); if(!p) return null; const loc = (v) => [v[0] - p.x, v[1] - p.y, v[2] - p.z], ci = HumanKit.pickChar(want ? 5.3 : 3.7, want || { sex: "m" }); let q = null;
    try{ q = HumanKit.addPose(ci, p.key, { base: "sit", seat: p.seat, l: loc(p.l), r: loc(p.r), lean: p.lean, fl: loc(p.fl), fr: loc(p.fr), fp: p.fp }); }catch(e){ console.warn("car driver", e); }
    const o = { ci, x: p.x, z: p.z, floor: q ? p.y : p.y + p.seat - 0.79, walk: q ? q.walk : -1, seat: p.seat, head: q ? q.head : null }; looks.set(k, o); return o; }

  function init(){
    const L = CK.live; L.clock = clock; L.night = () => Env.NIGHT_U.value || 0; L.light = () => (Env.NIGHT_U.value || 0) > 0.3 ? 1 : 0; L.rain = () => Env.st.rain ? 1 : 0; L.sun = sun; L.navi = navi; L.gain = 1.4; L.taxi = taxi; L.last = () => _lastSub; L.fuel = () => null; CK.setFare(Taxi.FARE); }
  return { init, tick, hide, driver, navi, taxi, clock, warm: (k) => { try{ CK.warm(k); }catch(e){ console.warn("CarKit warm", k, e); } } };
})();
