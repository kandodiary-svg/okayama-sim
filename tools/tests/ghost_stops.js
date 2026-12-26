// v137: 「何もない所で止まる車」の試験（repl.js の命令ファイル。MODE=car）。利用者の車を AI の車（ghost）のすぐ後ろに付けて街を走らせ、
//   まわり 120m の AI の車が 2 秒以上止まるたびに、止めた元（blockedBy をたどった先頭）で分ける:
//   sig 信号 / car 車の列 / player/pc 利用者の車 / jn 交差点の順番待ち / CYCLE 待ち合いの輪 / none 理由なし / moving 先頭はもう動いた …
//   理由なき停止 = jn・CYCLE・none・exit・other・player（扇形の判定）。overlap = 車体どうしが 0.35m 以上重なった回数（0.5 秒ごと・ペアごと）。
//   12 か所 × 300 秒。乱数は場所ごとに固定（seed）。結果は場所ごとの JSON 配列（distKm・stops・cnt・dur（秒）・ovl・ovlAt）。
//   使い方: window.__gcfg={spots:[[x,z],...],warm:600,run:3000,seed:1} を先に置くと場所と長さを変えられる。
//   注意: 同じ RD で repl.js を 2 つ動かさない（両方が命令を実行して結果が混ざる）。Chromium 3 つ同時はメモリ不足で落ちることがある。
//   v137 の結果（旧 v136c → v137）: 理由なき停止 365/329 → 54/87 回/km、止まっていた時間 3120/2806 → 467/1097 秒/km、重なり 360/412 → 68/102。
//   v138（tools/pipeline/opp_sep.py で逆向きの車線・線を離す。乱数 1〜5 の合計）: 理由なき停止 95.5 → 74.8 回/km、止まっていた時間 1378 → 911 秒/km、重なり 975 → 66。
//   1 回ごとのばらつきが大きい（1 か所が詰まるだけで数百回増える）ので、乱数を 3〜5 通り変えて合計で比べること。window.__gev（停止）・__ovlEx（重なり）は最大 6000/3000 件。
window.__gcfg=window.__gcfg||{spots:[[-300,0],[-797,4014],[-1090,1793],[-1500,-500],[1200,1000],[-200,-1500],[300,2500],[-100,250],[800,-400],[-600,1200],[400,800],[-900,600]],warm:600,run:3000,seed:1};
(()=>{
  const T=__Traffic, S=__S, segs=T.segs, Cr=__Car, C=Cr.C, cam=__cam, PC=Cr.P;
  const CFG=Object.assign({spots:[[-300,0]], warm:600, run:3000, near:120, seed:1}, window.__gcfg||{});
  const names=['none','sig','jn','ped','car','tram','other','exit','dead','player','taxi'];
  const ptBack=(c,d)=>{ let s=c.s-d, i=c.history.length-1, P=segs[c.plan[0]].P; while(s<0 && i>=0){ P=segs[c.history[i--]].P; s+=P.len; } return __pp(P,Math.max(0,s)); };
  const ob=__Obs, oh=ob.hit; let ghost=null;
  ob.hit=function(x,z,r,self,skip,y){ if(self===ghost){ const sk=skip; skip=o=>(o&&o.kind==="playercar") || (sk&&sk(o)); } return oh.call(ob,x,z,r,self,skip,y); };
  const res=[]; const ev=[]; let _si=0; const _rnd=Math.random;
  try{
  for(const sp of CFG.spots){
    { let a=(CFG.seed*7919+sp[0]*31+sp[1]*17+(_si++)*0)>>>0; Math.random=function(){ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
    const p0=T.startPose(sp[0],sp[1],1,0)||T.startPose(sp[0],sp[1],0,1);
    C.x=p0.x; C.z=p0.z; C.yaw=p0.yaw; C.h=Cr.hAt(C.x,C.z); C.v=0; C.active=true; T.reset(); ghost=null;
    const place=()=>{ cam.position.set(C.x-Math.sin(C.yaw)*7, C.h+3, C.z-Math.cos(C.yaw)*7); cam.lookAt(C.x+Math.sin(C.yaw)*10, C.h+1, C.z+Math.cos(C.yaw)*10); cam.updateMatrixWorld(true); };
    const follow=()=>{ if(!ghost||!ghost.type){ ghost=null; return; } const back=ghost.type.l/2+1.2+PC.len/2; const a=ptBack(ghost,back-1.5), b=ptBack(ghost,back+1.5); C.x=(a.x+b.x)/2; C.z=(a.z+b.z)/2; C.yaw=Math.atan2(a.x-b.x,a.z-b.z); C.h=(a.y+b.y)/2; C.v=ghost.v; };
    const pick=()=>{ let best=null,bd=1e9; for(const c of T.cars){ if(!c.type||c.v<3||c.type.bus) continue; const g=segs[c.plan[0]]; if(!g.lane||g.imp<2) continue; const d=Math.hypot(c.x-C.x,c.z-C.z); if(d<bd){bd=d;best=c;} } if(best){ ghost=best; ghost.keep=true; follow(); } };
    // place player away from lanes during warm
    for(let i=0;i<CFG.warm;i++){ __sim(0.1); S.t+=0.1; if(i%50===0) place(); }
    pick();
    const st=new Map(); let n=0, dist=0, lx=C.x, lz=C.z; const cnt={}, dur={}; let ovl=0; const ovlAt={}; window.__ovlEx=window.__ovlEx||[]; const ovlEx=window.__ovlEx; let tot=0, stopsAll=0;
    for(let i=0;i<CFG.run;i++){
      if(!ghost) pick(); follow(); place(); __sim(0.1); S.t+=0.1; follow();
      dist+=Math.hypot(C.x-lx,C.z-lz); lx=C.x; lz=C.z;
      if(i%50===0){ window.__jl=window.__jl||[]; for(const c of T.cars){ if(!c.type||!c.junctionHold||(c.stopT||0)<60||c._jl||window.__jl.length>80) continue; c._jl=1; const tn=segs[c.plan[1]]; const J=T.jnode.get(tn.node);
          const act=J?J.active.filter(o=>o.c!==c).slice(0,4).map(o=>[o.c.id,o.turn.i,Math.round(o.c.x),Math.round(o.c.z),+o.c.v.toFixed(1),Math.round(o.c.stopT||0),o.c.blockedBy?(o.c.blockedBy.type?o.c.blockedBy.id:'o'):'-',o.c.blockedBy===c?'BYME':'']):[];
          window.__jl.push({sp:sp.join(','),id:c.id,x:Math.round(c.x),z:Math.round(c.z),seg:c.plan[0],turn:tn.i,jh:c.jhHead?1:0,jw:Math.round(c.junctionWait),st:Math.round(c.stopT),bb:c.blockedBy?(c.blockedBy.type?c.blockedBy.id:'o'):'-',act}); } }
      if(i%5===0){ const near=T.cars.filter(c=>c.type&&Math.hypot(c.x-C.x,c.z-C.z)<150);
        for(let a=0;a<near.length;a++) for(let b=a+1;b<near.length;b++){ const A=near[a],B=near[b]; if(Math.abs(A.y-B.y)>2) continue; if(Math.hypot(A.x-B.x,A.z-B.z)>(A.type.l+B.type.l)/2) continue;
          let pen=false; for(let u=-0.5;u<=0.5&&!pen;u+=0.25){ const ax=A.x+A.dx*u*(A.type.l-A.type.w), az=A.z+A.dz*u*(A.type.l-A.type.w); for(let v=-0.5;v<=0.5;v+=0.25){ const bx=B.x+B.dx*v*(B.type.l-B.type.w), bz=B.z+B.dz*v*(B.type.l-B.type.w); if(Math.hypot(ax-bx,az-bz)<(A.type.w+B.type.w)/2-0.35){ pen=true; break; } } }
          if(pen){ if(ovlEx.length<3000) ovlEx.push([i,A.id,B.id,Math.round(A.x),Math.round(A.z),Math.round(Math.atan2(A.dx,A.dz)*57.3),Math.round(Math.atan2(B.dx,B.dz)*57.3),A.plan[0],B.plan[0],+A.v.toFixed(1),+B.v.toFixed(1),A.ign===B?'Aign':B.ign===A?'Bign':'',A.gsrc,B.gsrc,+(A.dlk||0).toFixed(0),+(B.dlk||0).toFixed(0),A.junctionHold?1:0,B.junctionHold?1:0, A.forceT>__S.t?'Af':'', B.forceT>__S.t?'Bf':'', +(A.dlat||0).toFixed(1), +(B.dlat||0).toFixed(1), A.ign?(A.ign.id??'p'):'', B.ign?(B.ign.id??'p'):'', A.blockedBy===B?'A>B':B.blockedBy===A?'B>A':'']); ovl++; const kk=Math.round(A.x/20)*20+','+Math.round(A.z/20)*20; ovlAt[kk]=(ovlAt[kk]||0)+1; } } }
      for(const c of T.cars){ if(!c.type||c===ghost) continue; const d=Math.hypot(c.x-C.x,c.z-C.z); if(d>CFG.near) { st.delete(c); continue; }
        let e=st.get(c);
        if(c.v<0.3){ if(!e){ e={t:0,done:false}; st.set(c,e);} e.t+=0.1; if(e.why){ const kk=e.why.split(' ')[0]; dur[kk]=(dur[kk]||0)+0.1; }
          if(e.t>=2 && !e.done){ e.done=true; stopsAll++;
            let h=c,k=0; const seen=new Set([c]); let cyc=false; while(h.blockedBy && h.blockedBy.type && k<40 && (h.gsrc===4||h.gsrc===7)){ h=h.blockedBy; k++; if(seen.has(h)){cyc=true;break;} seen.add(h); }
            let why=cyc?'CYCLE':(h.gsrc||0)===0&&h.v>=0.3?'moving':names[h.gsrc||0]; if((h.blockedBy && h.blockedBy.kind)) why+='/pc';
            if(h.blockedBy && h.blockedBy.ped) why+='/ped';
            if(h.blockedBy && !h.blockedBy.type && !h.blockedBy.ped && !h.blockedBy.kind) why+='/obj';
            cnt[why]=(cnt[why]||0)+1; e.why=cyc?'CYCLE':why;
            if(why==='jn'){ const tn=segs[h.plan[1]], J=tn&&T.jnode&&T.jnode.get(tn.node); let rel='?';
              if(J){ const rs=[]; for(const o of J.active){ if(o.c===h) continue; const r=(o.turn.from===tn.from?'F':'')+(o.turn.next[0]===tn.next[0]?'N':'')+(o.turn===tn?'=':'')||'g'; rs.push(r+(o.c.v<0.3?'s':'m')+Math.round(Math.hypot(o.c.x-h.x,o.c.z-h.z))+(o.c.blockedBy?'b':'')); } rel=rs.slice(0,3).join(','); }
              const kk='jn:'+rel.replace(/\d+/g,'').split(',')[0]; cnt[kk]=(cnt[kk]||0)+1; why='jn '+rel; }
            if(cyc){ const mem=[]; let q=h; for(let j=0;j<8;j++){ mem.push([Math.round(q.x),Math.round(q.z),Math.round(Math.atan2(q.dx,q.dz)*57.3),segs[q.plan[0]].lane?'L':'C',q.gsrc,+q.v.toFixed(1),+(q.dlk||0).toFixed(0),q.avT!=null?+q.avT.toFixed(1):null,q.ign?1:0]); q=q.blockedBy; if(q===h||!q||!q.type) break; } why='CYCLE'; if(ev.length<6000) ev.push({why,mem,t:i,sp:sp.join(',')}); }
            else if(!/^sig|^ped/.test(why) && ev.length<6000) ev.push({why, vl:+(h.vlimD||0).toFixed(1), pn:h.pedNear, av:h.avT, ign:!!h.ign, end:!!h.endAhead, sr:h.stopRem, x:Math.round(h.x), z:Math.round(h.z), d:Math.round(Math.hypot(h.x-C.x,h.z-C.z)), self:h===c, chain:k, seg:h.plan[0], gp:+(h.gp||0).toFixed(1), plx:Math.round(C.x), plz:Math.round(C.z), pyaw:Math.round(C.yaw*57.3), cyaw:Math.round(Math.atan2(h.dx,h.dz)*57.3), t:i});
          } }
        else st.delete(c);
      }
    }
    for(const k in dur) dur[k]=Math.round(dur[k]); res.push({spot:sp, distKm:+(dist/1000).toFixed(2), stops:stopsAll, cnt, dur, ovl, ovlAt:Object.entries(ovlAt).sort((a,b)=>b[1]-a[1]).slice(0,4)});
  }
  } finally { Math.random=_rnd; ob.hit=oh; if(ghost) ghost.keep=false; }
  window.__gev=ev; return JSON.stringify(res);
})()
