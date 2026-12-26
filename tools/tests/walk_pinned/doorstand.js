(()=>{ const out={ex:[],kinds:{}}; const inc=k=>out.kinds[k]=(out.kinds[k]||0)+1; const keepS=services.slice(), F=Free.st; W.taxi=false; const S0=S.t, T0=performance.now();
 for(const kind of ["tram","bus","jr"]) { let done=0; for(const line of keepS.filter(l=>l.kind===kind&&!l.done&&!l.jwFree)){ if(done>=4) break;
  const st0={index:line.index,travel:line.travel,v:line.v,dwell:line.dwell,acc:line.acc,doors:line.doors,held:line.held};
  for(let i=1;i<line.stops.length-1&&done<4;i+=2){ if(performance.now()-T0>42000) break; const stop=line.stops[i]; if(!stop.entry||stop.exit||stop.arc<30) continue;
   services.length=0; services.push(line); line.index=i; line.travel=stop.arc-0.5; line.v=0.5; line.dwell=0; line.acc=0; line.doors=0; line.held=0; line.done=false; line.model.visible=true; place(line);
   Object.assign(W,{x:stop.entry.x,y:stop.entry.y,z:stop.entry.z,car:null,ride:null,seat:null,onStep:false,vx:0,vz:0});
   let k=0; for(;k<400&&line.doors<0.95;k++){ S.t+=0.05; Obs.clear(); service(line,0.05); } if(line.doors<0.95) continue;
   for(const c of line.cars.slice(0,2)) for(const d of c.doors.slice(0,4)) { if(!(doorOpen(c,d)>=0.7)||d.ok===false||d.bus==="out") continue; 
    const fl=c.floor(d.side*c.hw,d.z); const q=toWorld(c,d.side*(c.hw+0.9),fl,d.z), y=deck(q.x,q.z,q.y); if(!Number.isFinite(y)||!usable(q.x,q.z,y)) { inc(kind+"_noplat"); continue; } const qx=q.x,qz=q.z;
    const e=toWorld(c,0,fl,d.z), yaw=Math.atan2(e.x-qx,e.z-qz);
    for(let rel=2;rel<90;rel+=3){ const dt=0.0167; keys.clear(); Object.assign(W,{x:qx,y,z:qz,car:null,ride:null,vx:0,vz:0,yaw,pitch:0,want:false,onStep:false,seat:null}); F.sq=0;F.ov=0;F.t=0;F.anchor=null;F.trail.length=0; F.cool=0;
      keys.add("w"); let n=0; for(;n<rel&&!W.car;n++){ Free.before(dt); movement(dt); Free.after(dt); } keys.clear(); 
      const o=F.stat.out; let t=-1; for(let m=0;m<3/dt;m++){ Free.before(dt); movement(dt); Free.after(dt); if(m===30){ const p=toLocal(c,W.x,W.y,W.z); W._g=(Math.abs(p.x)-c.hw).toFixed(2);} if(F.stat.out>o){ t=(m*dt).toFixed(2); break; } }
      if(W.car){ inc(kind+"_boarded"); W.car=null; W.ride=null; break; } inc(kind+"_stopOutside"); if(t!==-1){ inc(kind+"_FALSEFIRE"); if(out.ex.length<8) out.ex.push([kind,stop.name,"release",(rel*dt).toFixed(2),"gap",W._g,"tele",t].join(" ")); } } }
   done++; }
  Object.assign(line,st0); try{place(line)}catch(e){} } }
 services.length=0; services.push(...keepS); S.t=S0; W.car=null; keys.clear(); return out; })()
