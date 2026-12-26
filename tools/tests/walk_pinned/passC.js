(()=>{ const SEED=__SEED__, SEC=__SEC__, T1=performance.now()+(__MS__), NW=14; let sd=SEED; const R=()=>{ sd=(sd*1103515245+12345)&0x7fffffff; return sd/0x7fffffff; };
 const isNew=typeof Free!=="undefined", F=isNew?Free.st:null; const cen=new THREE.Vector3(); const res={worlds:0,walkerSec:0,frozenEv:0,frozenSec:0,maxFz:0,rides:0,err:null,ex:[],outEx:[]}; const out0=F?F.stat.out:0; const tt={tr:0,sv:0,mv:0,dir:0};
 const FK=["x","y","z","yaw","pitch","vx","vz","car","ride","lx","lz","seat","onStep","sitFrom","camY","feet","speed","turnV","tiltV","want","gait"], SK=["sq","anchor","t","cool","trail","car"];
 const get=()=>{ const o={}; for(const k of FK) o[k]=W[k]; if(F){ o.f={}; for(const k of SK) o.f[k]=F[k]; } return o; }, set=o=>{ for(const k of FK) W[k]=o[k]; if(F&&o.f) for(const k of SK) F[k]=o.f[k]; };
 const orig=get(); W.taxi=false;
 try{ while(performance.now()<T1){
  const L=services.filter(l=>!l.done&&l.model.visible&&(SEED%2?(l.kind==="jr"&&!l.jwFree):l.kind!=="jr")&&Car.inG(l.pose.x,l.pose.z)); const c0=L[Math.floor(R()*L.length)]; const cx=c0.pose.x, cz=c0.pose.z; const near2=services.filter(l=>!l.done&&l.model.visible&&!l.jwFree&&trainDist(l,cx,cz)<220);
  const ws=[]; for(let g=0;g<400&&ws.length<NW;g++){ const l=near2[Math.floor(R()*near2.length)]; const ahead=R()*60-16, lat=(R()*2-1)*(R()<0.6?2.4:6), s=l.travel+ahead; if(s<0||s>l.path.len) continue; const p=pathPt(l.path,s,new THREE.Vector3()), t=pathTan(l.path,s,new THREE.Vector3()), x=p.x+t.z*lat, z=p.z-t.x*lat; if(Math.hypot(x-cx,z-cz)>260) continue;
   W.car=null; W.ride=null; W.seat=null; for(const h of [0.1,0.9,0.4]){ const y=T9.stand(x,z,p.y+h); if(y!==null&&Math.abs(y-p.y)<1.6){ if(vehicleAt(x,z,y)&&R()<0.6) break; const o={x,y,z,yaw:R()*6.28,pitch:0,vx:0,vz:0,car:null,ride:null,lx:0,lz:0,seat:null,onStep:false,camY:NaN,feet:0,speed:0,turnV:0,tiltV:0,want:false,gait:W.gait,f:{sq:0,anchor:null,t:0,cool:0,trail:[],car:false}}; ws.push({o,k:new Set(),until:0,fz:0,ev:0,id:{ped:true},p0:[x,y,z],kind:l.kind}); break; } } }
  if(ws.length<3) continue; res.worlds++; TX.phase=""; TX.c=null; W.taxi=false;
  for(let k=0;k<SEC*20;k++){ if(performance.now()>T1+8000) break; const dt=0.05; S.t+=dt; S.clock+=dt; W.clock=(W.clock||0)+dt; let a=performance.now();
   if(k%2===0){ const cw=ws[k/2%ws.length]; set(cw.o); Obs.clear(); register(); for(const w of ws) if(w!==cw&&!w.o.car) Obs.add(w.o.x,w.o.z,0.33,w.id,w.o.y); Traffic.register(); JR.register(); cen.set(cx,0,cz); Traffic.update(0.1,S.t,cen); } let c=performance.now(); tt.tr+=c-a;
   { const cw=ws[Math.floor(k/4)%ws.length]; const ab=ws.filter(w=>w.o.car); set(cw.o); if(BW&&k%4===0) BW.tick(dt*4); for(const q of services.slice()) if(trainDist(q,cx,cz)<320||q.kind!=="jr"&&(k%4===0)){ const w=ab.find(v=>v.o.car.line===q)||cw; set(w.o); const far=trainDist(q,cx,cz)>=320; service(q,far?dt*4:dt); w.o=get(); } } a=performance.now(); tt.sv+=a-c;
   for(const w of ws){ set(w.o); for(const q of w.k) keys.add(q);
    if(k*dt>=w.until){ w.until=k*dt+0.8+R()*2.5; const r=R(); w.k.clear(); keys.clear(); if(r>=0.2){ w.k.add("w"); if(r>0.8) w.k.add("shift");
      if(W.car){ W.yaw=R()<0.6?Math.floor(R()*4)*Math.PI/2:R()*6.28; if(R()<0.15&&!W.seat) sitDown(); }
      else if(r<0.62){ let b=null,bd=30; for(const q of services){ if(q.done||!q.model.visible) continue; const d=trainDist(q,W.x,W.z); if(d<bd){ bd=d; b=q; } } if(b){ const an=Math.atan2(b.pose.x-b.dir.x*4-W.x,b.pose.z-b.dir.z*4-W.z); W.yaw=r<0.42?an:Math.atan2(b.dir.x,b.dir.z)+(R()<0.5?0:Math.PI)+(R()-0.5)*0.5; } else W.yaw=R()*6.28; } else W.yaw=R()*6.28; } for(const q of w.k) keys.add(q); }
    const wc=W.car, o1=F?F.stat.out:0; if(isNew) Free.before(dt); movement(dt); if(isNew) Free.after(dt); if(!wc&&W.car) res.rides++;
    if(F&&F.stat.out>o1) res.outEx.push(w.kind+" "+JSON.stringify(F.last).slice(0,230));
    if(k%10===9){ const d0=performance.now(), n=W.seat?9:T9.dirs(0.05,4,true); tt.dir+=performance.now()-d0; if(n===0){ w.fz+=0.5; if(w.fz===1.5){ res.frozenEv++; w.ex=[w.kind,"at",W.x.toFixed(2),W.y.toFixed(2),W.z.toFixed(2),W.car?"in "+W.car.kind+" "+W.car.line.key+" "+W.lx.toFixed(2)+","+W.lz.toFixed(2)+" doors "+W.car.line.doors:"", "from",w.p0.map(v=>v.toFixed(1)).join(",")].join(" "); if(res.ex.length<25) res.ex.push(w.ex); } res.maxFz=Math.max(res.maxFz,w.fz); if(w.fz>=1.5) res.frozenSec+=w.fz===1.5?1.5:0.5; } else w.fz=0; }
    w.o=get(); keys.clear(); }
   res.walkerSec+=dt*ws.length; tt.mv+=performance.now()-a; } }
 }catch(e){ res.err=(e.stack||e).toString().slice(0,700); }
 keys.clear(); set({...orig,car:null,ride:null,seat:null}); if(F){ res.outs=F.stat.out-out0; res.stat=F.stat; } res.walkerSec=Math.round(res.walkerSec); res.tt=tt; return res; })()
