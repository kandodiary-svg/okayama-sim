// 車の体の動きの試験（v353）。画面なしで、本物の街の車を走らせて、
//   ・後ろの車輪が横すべりしない  ・車輪が道の面に着いている  ・進んだ分だけ車輪が回る  ・曲がる時に前輪が切れる  ・加速が車種の上限を超えない
//   node --stack-size=4000 --max-old-space-size=6000 tools/tests/nogl/vehmove_test.js     （約 90 秒）
const path = require("path"), out = s => process.stdout.write(s + "\n");
(async () => {
  const b = await require("./boot.js")({ url: "?m=car&dbg=1&mute=1", quiet: true, store: { "okaden.v1": JSON.stringify({ set: { mode: "car", play: { car: "free" }, cveh: "sedan", sound: false }, rec: {}, misc: {} }) },
    patch: s => { const a = "window.__scene = scene; window.__Quest", i = s.lastIndexOf(a); return s.slice(0, i) + "globalThis.__ev=(s)=>eval(s);\n" + s.slice(i); } });
  const t0 = Date.now(); while(!globalThis.__playReady){ b.step(50); await new Promise(r => setTimeout(r, 2)); if(Date.now() - t0 > 200000) throw Error("起動しない"); }
  const ev = globalThis.__ev; let ng = 0; const ck = (n, ok, v) => { out((ok ? "  ok " : "  NG ") + n + ": " + v); if(!ok) ng++; };
  const run = async (n, ms) => { for(let i = 0; i < n; i++){ b.step(ms); await new Promise(r => setTimeout(r, 1)); } };
  for(const [nm, x, z] of [["柳川", 440, -10], ["坂", 1248, 1704]]){
    ev(`(()=>{const C=Car.C;C.x=${x};C.z=${z};C.h=Car.hAt(C.x,C.z);C.v=0;Traffic.reset();globalThis.__A={d:0,s:0,sp:0,st:0,n:0,up:0,h:new Map(),gap:[]};})()`); await run(60, 50);
    for(let i = 0; i < 400; i++){ await run(1, 66); ev(`(()=>{ const A=__A,v=new THREE.Vector3(),M=new THREE.Matrix4(); for(const c of Traffic.cars){ if(!c.type||c.free||!c.m||c.m.T!==c.type||Math.hypot(c.x-camera.position.x,c.z-camera.position.z)>200) continue; const X=c.type.ax,m=c.m; VehMove.matrix(m.x,m.y,m.z,m.pitch,m.yaw,0,M); v.set(0,0,X.zr).applyMatrix4(M); const r=[v.x,v.z,v.y],h=A.h.get(c);
        if(h&&h.T===c.type&&h.i===${i}-1){ const dx=r[0]-h.r[0],dz=r[1]-h.r[1],d=Math.hypot(dx,dz); if(d>.02&&d<4){ A.d+=d; A.s+=Math.abs(dx*Math.cos(m.yaw)-dz*Math.sin(m.yaw)); A.n++; if(m.spin!==h.sp) A.sp++; A.st=Math.max(A.st,Math.abs(m.st)); } A.up=Math.max(A.up,c.type.bus?(c.ac||0):0); }
        A.h.set(c,{T:c.type,i:${i},r,sp:m.spin}); if(${i}%20===0) for(const zz of [X.zf,X.zr]){ v.set(0,0,zz).applyMatrix4(M); const L=Traffic.laneNear(v.x,v.z,v.y,3,2); if(L[0]<2.2) A.gap.push(Math.abs(v.y-L[1])); } } })()`); }
    const r = ev(`(()=>{const A=__A,g=A.gap.sort((a,b)=>a-b);return {d:A.d,slip:A.s/A.d,spin:A.sp/A.n,st:A.st,up:A.up,gap:g[Math.floor(g.length*.95)],n:g.length};})()`);
    out(nm + "（" + Math.round(r.d) + "m 走行）"); ck("後ろの車輪の横すべり（1m あたり、上限 0.006）", r.slip < 0.006, r.slip.toFixed(4)); ck("動いている車のうち車輪が回っている割合", r.spin > 0.995, r.spin.toFixed(3));
    ck("車輪と道の面のすき間（95%、上限 3cm）", r.gap < 0.03 && r.n > 20, (r.gap * 100).toFixed(1) + "cm"); if(nm === "柳川") ck("曲がる時の前輪の切れ角（最大、5 度以上）", r.st > 0.09, (r.st * 57.3).toFixed(0) + "度"); ck("バスの加速（上限 1.35 m/s²）", r.up <= 1.36, r.up.toFixed(2)); }
  // 傾き・車輪の材質を使う形には、その値（aMv・aWh）が必ずある（無いと、前に描いた物の値が残っていて形が飛ぶ）
  const at = ev(`(()=>{ let n=0,bad=[]; scene.traverse(m=>{ if(!m.isMesh) return; for(const t of [].concat(m.material)){ if(!t) continue; const A=m.geometry.attributes, w=!!(t.defines&&"WHEELS" in t.defines), d=/busDecalTilt/.test(t.customProgramCacheKey?String(t.customProgramCacheKey()):""); if(!w&&!d) continue; n++; if(!A.aMv||w&&!A.aWh) bad.push(m.name||m.parent&&m.parent.name||"?"); } }); return {n,bad}; })()`);
  ck("車輪・傾きの値がそろっている", at.n > 20 && !at.bad.length, at.n + " 個のうち、無い物 " + at.bad.length);
  out(ng ? ng + " 件が不合格" : "すべて合格"); process.exit(ng ? 1 : 0);
})().catch(e => { out("FATAL " + e.stack); process.exit(1); });
