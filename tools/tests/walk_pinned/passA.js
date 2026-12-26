(()=>{ const out={}, bad=[]; const t0=performance.now(); W.car=null; W.taxi=false; const S0=S.t, keep=services.slice();
 const lines=services.filter(l=>(l.kind==="tram"||l.kind==="bus")&&!l.done);
 for(const line of lines){ const st0={index:line.index,travel:line.travel,v:line.v,dwell:line.dwell,acc:line.acc,doors:line.doors,held:line.held};
  const si=[]; for(let i=1;i<line.stops.length-1;i++) if(line.stops[i].entry&&line.stops[i].arc>30&&!line.stops[i].stand&&!line.stops[i].exit) si.push(i);
  const pickN=Math.min(3,si.length); for(let q=0;q<pickN;q++){ const i=si[Math.floor((q+0.5)*si.length/pickN)], stop=line.stops[i];
   for(const side of [1,-1]) for(const back of [1,5,9]) for(const lat of [1.2,1.3,1.4,1.55,1.7]){
    if(performance.now()-t0>50000) break;
    const p=pathPt(line.path,stop.arc-back,new THREE.Vector3()), t=pathTan(line.path,stop.arc-back,new THREE.Vector3());
    const x=p.x+t.z*side*lat, z=p.z-t.x*side*lat, y=T9.stand(x,z,p.y+0.3)??T9.stand(x,z,p.y+0.1); if(y===null) continue;
    Object.assign(W,{x,y,z,vx:0,vz:0,car:null,seat:null,onStep:false});
    // 乗り物が居ない時に動けること
    services.length=0; T9.reg(); const free=T9.dirs(); services.push(...keep); if(free<6) continue;
    services.length=0; services.push(line);
    line.index=i; line.travel=stop.arc-28; line.v=5; line.dwell=0; line.acc=0; line.doors=0; line.held=0; line.done=false; line.model.visible=true; line.byBus=null; place(line);
    const K=line.kind; const r=out[K]||(out[K]={n:0,frozen:0,frozenStopped:0,secs:0,noArrive:0}); r.n++; let fz=0,fs=0,mx=0,run=0,arr=false;
    for(let k=0;k<700;k++){ S.t+=0.05; if(k%2===0){ T9.reg([line]); } service(line,0.05); if(typeof Free!=="undefined"){ W.want=false; Free.before(0.05); Free.after(0.05); } if(line.dwell>0) arr=true; if(k%10===0 && !W.car){ const L=line.model.position; const m=T9.dirs(); if(m===0){ run+=0.5; if(line.v<0.05) fs+=0.5; } else run=0; mx=Math.max(mx,run); fz+=m===0?0.5:0; } if(line.index>i&&line.travel>stop.arc+20) break; }
    if(!arr) r.noArrive++; if(mx>=1){ r.frozen++; r.secs+=mx; if(fs>=1){ r.frozenStopped++; } bad.push([K,line.key,stop.name,side,back,lat,mx]); }
    services.length=0; services.push(...keep);
   } }
  Object.assign(line,st0); try{ place(line); }catch(e){} }
 services.length=0; services.push(...keep); S.t=S0; return {stat:typeof Free!=="undefined"?Free.st.stat:0,ms:performance.now()-t0,out,bad:bad.length,ex:bad.slice(0,30).map(b=>b.join(" "))}; })()
