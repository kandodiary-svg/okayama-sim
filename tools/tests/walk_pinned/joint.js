(()=>{ const T0=performance.now(), out=[]; const keepS=services.slice(), F=Free.st, W0={...W}; let sd=8; const R=()=>{ sd=(sd*1103515245+12345)&0x7fffffff; return sd/0x7fffffff; }; const res={}; const DT=0.05;
 try{ W.taxi=false; const seenK=new Set(); for(const l of keepS) for(const c of l.cars){ if(!c.gangMin&&!c.gangMax) continue; const k=[l.kind,l.model.userData.kind||"",c.len.toFixed(1),c.blocks.length,"i"+l.cars.indexOf(c)].join("|"); if(seenK.has(k)) continue; seenK.add(k); const d0=l.doors,v0=l.v; l.doors=0; l.v=6; services.length=0; services.push(l); const r=res[k]={cross:0,side:0,stuckRuns:0,outs:0,got:0,zMin:c.zMin.toFixed(2),wx:c.wx.toFixed(2),ext:c.gangExt};
  const e=c.gangMin?-1:1, zE=e<0?c.zMin:c.zMax;
  // walk from the aisle ~2 m before the joint toward it, holding W, heading within +-35 deg, start |lx|<0.35
  for(let s=0;s<200;s++){ let lx,lz,g=0; do{ lx=(R()*2-1)*0.35; lz=zE-e*(0.9+R()*1.2); }while(blockedIn(c,lx,lz)&&++g<100); if(g>=100) continue; r.cross++; const yaw=(e<0?Math.PI:0)+(R()*2-1)*0.6;
   Object.assign(W,{car:c,ride:l,seat:null,lx,lz,vx:0,vz:0,want:false,yaw,onStep:false}); Object.assign(F,{sq:0,ov:0,t:0,anchor:null,cool:0,job:null,foot:null,car:true}); keys.clear(); keys.add("w"); let side=false,st=0,stuck=false; const o=F.stat.out, sst=[lx,lz];
   for(let q=0;q<120;q++){ if(R()<0.03) W.yaw=yaw+(R()*2-1)*1.2; Free.before(DT); movement(DT); Free.after(DT); if(!W.car) break; const C=W.car; const inG=(C.gangMin&&W.lz<C.zMin+R_IN-1e-3)||(C.gangMax&&W.lz>C.zMax-R_IN+1e-3); if(inG&&Math.abs(W.lx)>0.45){ side=true; } if(q%4===3){ if(T9.dirs(0.05,4,true)===0){ st+=0.2; if(st>=0.6&&!stuck){ stuck=true; if(out.length<14) out.push([k,"from",sst.map(v=>v.toFixed(2)),"yaw",yaw.toFixed(2),"stuck at",W.lx.toFixed(2),W.lz.toFixed(2),"t",(q*DT).toFixed(1)].join(" ")); } } else st=0; } }
   if(side) r.side++; if(stuck) r.stuckRuns++; if(F.stat.out>o) r.outs++; if(W.car!==c) r.got++; keys.clear(); }
  l.doors=d0; l.v=v0; }
 }catch(e){ out.push("ERR "+e.stack); }
 finally{ keys.clear(); services.length=0; services.push(...keepS); Object.assign(W,W0,{car:null,ride:null,seat:null}); Object.assign(F,{job:null,anchor:null,t:0,foot:null}); F.trail=[]; Obs.clear(); }
 return JSON.stringify({res,out,ms:performance.now()-T0},null,1); })()
