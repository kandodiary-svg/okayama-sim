// 1 台だけを、決めた車線・交差点の線の上で本物の計算で走らせ、決めた所で止めて撮る
const SETUP = `(()=>{ const V=globalThis.__V={}; Env.set&&Env.set("day",false); LQ.car=0; V.u0=Traffic.update; Peds.update=()=>{}; Car.updateCam=()=>{ if(V.cam){ camera.up.set(0,1,0); camera.position.set(V.cam[0],V.cam[1],V.cam[2]); camera.lookAt(V.cam[3],V.cam[4],V.cam[5]); camera.fov=V.fov||42; camera.near=.3; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);} Car.obj.visible=false; };
  V.near=(x,z)=>{ const C=Car.C; C.x=x; C.z=z; C.h=Car.hAt(x,z); C.v=0; Traffic.reset(); };
  V.T={}; V.types=()=>{ LQ.car=1; for(let k=0;k<400&&Object.keys(V.T).length<16;k++){ Traffic.reset(); V.u0(.45,S.t,{x:440,y:0,z:-10}); for(const c of Traffic.cars) if(c.type) V.T[c.type.name]=c.type; } LQ.car=0; Traffic.reset(); return Object.keys(V.T); };
  V.run=(list,stop)=>{ Traffic.reset(); V.L=[]; for(const q of list){ const p=pathPt(Traffic.segs[q.plan[0]].P,q.s); const c=Traffic.spawnTaxi(p.x,p.z); if(!c) return "no spawn"; for(const i of q.plan) Traffic.segs[i].sig=null; c.type=V.T[q.t]; c.plan=q.plan.slice(); c.history=[]; c.s=q.s; c.v=q.v||7; c.keep=true; c.stopRem=null; c.route=null; c.latT=null; c.lat=0; if(q.col) c.color=new THREE.Color(q.col); V.L.push(c); }
    const C={x:Car.C.x,y:0,z:Car.C.z}; let n=0; while(n++<600 && !stop(V.L)){ V.u0(.05,S.t+=.05,C); } Traffic.update=(dt,t,c)=>V.u0(0,t,C); const c=V.L[0]; V.c=c; return {n,x:c.x,y:c.y,z:c.z,v:c.v,dx:c.dx,dz:c.dz,s:c.s}; };
  V.look=(c,f,l,h,tf,th,fov)=>{ V.cam=[c.x+c.dx*f+c.dz*l,c.y+h,c.z+c.dz*f-c.dx*l,c.x+c.dx*(tf||0),c.y+(th===undefined?1:th),c.z+c.dz*(tf||0)]; V.fov=fov; };
  V.turn=(x,z,k)=>{ let b=null,bd=1e9; for(const g of Traffic.segs){ if(g.lane||g.kind!==k) continue; const q=pathPt(g.P,g.P.len/2),d=Math.hypot(q.x-x,q.z-z); if(d<bd){bd=d;b=g;} } return b; };
  return V.types(); })()`;
const T1 = `const g=V.turn(432,-646,"l")`, go = (t, fr, view, extra) => `(()=>{ const V=__V; ${T1}; V.near(432+30,-646+30); const A=Traffic.segs[g.from]; const r=V.run([{t:"${t}",plan:[g.from,g.i,g.next[0]],s:Math.max(6,A.P.len-34),v:7${extra || ""}}],L=>L[0].plan[0]===g.i&&L[0].s>g.P.len*${fr}||L[0].plan[0]===g.next[0]); V.look(V.c,${view}); return r; })()`;
const slope = (t, view) => `(()=>{ const V=__V; V.near(1248,1704); const q=Traffic.locate(1248,1704,null,8,1)[0]; const g=Traffic.segs[q.i]; const r=V.run([{t:"${t}",plan:[g.i],s:Math.max(6,g.P.len/2-14),v:7}],L=>L[0].s>g.P.len/2-2); V.look(V.c,${view}); const X=[]; for(let s=0;s<g.P.len;s+=5) X.push(+pathPt(g.P,s).y.toFixed(2)); return [r,X.join()]; })()`;
module.exports = { q: "m=car&dbg=1&mute=1&lite=0", w: 1200, h: 675, shots: [
  { do: SETUP, wait: 30000 },
  { do: `(()=>{const V=__V; ${T1}; V.near(462,-616); V.cam=[440,8,-630,432,0,-646]; return [g.i,g.P.len];})()`, wait: 45000 },
  { id: "bus_turn_a", do: go("busOk", 0.55, "9.5,-9,2.4,0.5,1.2,44"), wait: 9000, info: "[__last,Traffic.cars.length]" },
  { id: "bus_turn_low", do: go("busOk", 0.75, "9,5.5,1.0,2,0.9,46"), wait: 9000 },
  { id: "bus_turn_top", do: go("busOk", 0.7, "0.1,0,26,0,0,46"), wait: 9000 },
  { id: "sedan_turn", do: go("sedan", 0.6, "4.6,3.6,0.9,0.3,0.55,42"), wait: 9000 },
  { id: "kei_turn", do: go("kei", 0.6, "4.2,3.3,0.9,0.2,0.6,42"), wait: 9000 },
  { id: "truck_turn", do: go("truck4", 0.6, "8,6,1.6,0.8,1.1,42"), wait: 9000 },
  { do: `(()=>{const V=__V; V.near(1248,1704); V.cam=[1240,6,1712,1248,Car.hAt(1248,1704),1704]; return 1;})()`, wait: 45000 },
  { id: "slope_bus", do: slope("busOk", "0,-11,1.5,0,1.2,50"), wait: 9000 },
  { id: "slope_sedan", do: slope("sedan", "0,-6,0.8,0,0.5,46"), wait: 9000 },
  { id: "slope_kei", do: slope("kei", "3,-4.6,0.8,0,0.5,46"), wait: 9000 } ] };
