globalThis.T9=(()=>{
 const save=()=>({x:W.x,y:W.y,z:W.z,yaw:W.yaw,vx:W.vx,vz:W.vz,car:W.car,ride:W.ride,lx:W.lx,lz:W.lz,seat:W.seat,onStep:W.onStep,sitFrom:W.sitFrom,camY:W.camY,feet:W.feet,speed:W.speed});
 const load=s=>Object.assign(W,s);
 // 16 方向へ 5cm×n 歩けるか（扉から乗れるのも動けたと数える）
 const dirs=(step=0.05,n=4,first=false)=>{ const s=save(); let ok=0; for(let i=0;i<16;i++){ const a=i/16*Math.PI*2; let m=0; const g0=s.car&&s.car.line.greeted; for(let k=0;k<n;k++){ m+=moveStep(Math.sin(a)*step,Math.cos(a)*step,0.05); if(W.car!==s.car){ m=1; break; } } if(m>step*0.8) ok++; load(s); if(first&&ok) break; } return ok; };
 const reg=(others=[])=>{ Obs.clear(); if(!W.car&&!W.taxi) Obs.add(W.x,W.z,0.33,own,W.y); for(const l of others){ if(l.done||l.kind==="jr") continue; l.walkService=true; l.type=l.kind==="bus"?{name:"bus",l:10.5,w:2.49}:null; l.x=l.pose.x; l.z=l.pose.z; l.dx=l.dir.x; l.dz=l.dir.z; Obs.addBody(l.pose.x,l.pose.z,l.dir.x,l.dir.z,l.kind==="bus"?10.5:(l.model.userData.len||18),l.kind==="bus"?1.24:1.15,l,l.pose.y); } };
 // 静かな所（乗り物なし）で立てるか
 const stand=(x,z,y0)=>{ const y=deck(x,z,y0); if(!Number.isFinite(y)||!usable(x,z,y)||WCol.depth(x,z,y,R_BODY)>0.004) return null; for(const [a,b] of [[R_BODY,0],[-R_BODY,0],[0,R_BODY],[0,-R_BODY]]) if(!usable(x+a,z+b,y)) return null; return y; };
 return {save,load,dirs,reg,stand};
})(); "ok"
