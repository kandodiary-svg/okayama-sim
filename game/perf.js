// 同じ場所・同じ視点で、描画の回数（何を何回）とコマの時間をくらべる
const SET = (m) => `(()=>{ const V=globalThis.__V={}; const st=document.createElement('style'); st.textContent='#pause-ov{display:none!important}'; document.head.appendChild(st); let q=4242; Math.random=()=>{ q=(q*1103515245+12345)&0x7fffffff; return q/0x7fffffff; };
  V.r0=Post.render; Post.render=(s,c)=>{ if(V.cam){ c.up.set(0,1,0); c.position.set(V.cam[0],V.cam[1],V.cam[2]); c.lookAt(V.cam[3],V.cam[4],V.cam[5]); c.updateProjectionMatrix(); c.updateMatrixWorld(true); } const n0=renderer.info.render.calls,t0=performance.now(); V.r0(s,c); if(V.F) V.F.push([renderer.info.render.calls-n0,performance.now()-t0,performance.now()]); };
  const R=renderer.renderBufferDirect; renderer.renderBufferDirect=function(cam,sc,g,mat,o,gr){ if(V.H){ const p=o; let n=o.name||''; let q=o.parent; for(let i=0;i<3&&q&&!n;i++){ n=q.name; q=q.parent; } const k=(cam.isOrthographicCamera?'S:':'')+(n||'-')+'/'+(mat.name||mat.type)+(o.isInstancedMesh?'#':''); V.H[k]=(V.H[k]||0)+1; } return R.call(this,cam,sc,g,mat,o,gr); };
  return 1; })()`;
const START = `(()=>{ __V.F=[]; return 1; })()`;
const STOP = `(()=>{ const V=__V,F=V.F; V.F=null; const q=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor(p*(a.length-1))]; const d=F.slice(1).map((f,i)=>f[2]-F[i][2]); const r={n:F.length,calls:[0,.5,1].map(p=>q(F.map(f=>f[0]),p)),draw:[.25,.5,.75].map(p=>Math.round(q(F.map(f=>f[1]),p))),frame:[.25,.5,.75].map(p=>Math.round(q(d,p))),cars:Traffic.cars.filter(c=>c.type).length}; V.H={}; return JSON.stringify(r); })()`;
const HIST = `(()=>{ const H=__V.H; __V.H=null; const L=Object.entries(H).sort((a,b)=>b[1]-a[1]); return JSON.stringify([L.reduce((a,b)=>a+b[1],0),L.slice(0,70)]); })()`;
module.exports = { q: "m=car&dbg=1&mute=1&lite=0", w: 800, h: 450, shots: [
  { do: SET(), wait: 1000 },
  { do: `(()=>{ const C=Car.C; C.x=440; C.z=-25; C.h=Car.hAt(440,-25); C.v=0; Traffic.reset(); __V.cam=[440,C.h+6,-30,440,C.h+1,20]; return 1; })()`, wait: 60000 },
  { do: START, wait: 60000 }, { id: "perf", do: STOP, wait: 6000, info: HIST } ] };
