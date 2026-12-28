/* ================= v348: 時刻表どおりに走る路線バス（徒歩・生活） =================
   BusTT（時刻表）の便のうち、自分の近くを通る便だけを本物の車体で走らせる。車体・内装・乗客は会社ごとに使い回す。
   停留所には時刻表の着時刻のころに着き、発時刻まで扉を開けて待つ。岡山駅東口は、前のバスが出るまで広場の入口で待つので、1 つののりばに 2 台は入らない */
function BusLive(H){
  const {services,W,riders}=H, bound=H.bound, A={gates:[],ext:[],prog:new Map(),since:0,list:[],act:new Map(),legacy:[],legacyN:0,pool:[],bay:{},paths:new Map(),poles:null,t:0,day:null,made:0,log:[],dep:[],stat:{spawn:0,end:0}};
  const LV=typeof LITE_LV==="number"?LITE_LV:0, CAP=LV>=4?4:LV>=3?6:LV>=1?8:12, OVER=LV>=4?3:LV>=3?5:LV>=1?6:7, BODY=CAP+OVER+(LV>=3?2:5), R_ON=LV>=3?260:380, R_OFF=R_ON+140, FO=2.05;   // 前輪の軸は travel より 2.05m 後ろ（busWheelPose）
  const now=()=>((S.clock||0)%86400+86400)%86400, wrap=d=>((d+43200)%86400+86400)%86400-43200;   // OVER = のりばに着く便のために足せる台数、BODY = 作っておく車体の上限
  // 広場から車道へ出る線（広場の座標 u,v、約 4m おき）。入るバスは、車体がこの線に掛からない所で順番を待つ
  const OUT=[[-44,13,-44,9,-44,5,-44,1,-45,-3,-46,-7,-46,-11,-47,-15,-46,-19,-44,-23,-41,-25,-38,-27,-34,-29,-31,-31,-28,-33,-24,-35,-21,-37,-17,-39,-14,-41,-10,-43,-7,-45,-3,-47,1,-48,4,-50,8,-52,11,-54,15,-55,19,-57,21,-59],[-44,13,-44,9,-44,5,-44,1,-46,-3,-49,-6,-52,-7,-56,-8,-60,-8,-64,-9,-67,-11,-70,-15,-72,-18,-73,-22,-75,-25,-77,-29,-79,-32,-81,-36,-83,-39,-85,-43,-87,-46,-89,-49,-92,-53,-94,-56,-96,-60,-98,-63,-100,-66,-102,-69],[-44,13,-44,9,-44,5,-44,1,-45,-3,-48,-6,-51,-8,-55,-10,-58,-11,-62,-14,-64,-17,-66,-21,-68,-24,-69,-28,-71,-31,-73,-35,-75,-38,-77,-42,-79,-45,-81,-49,-83,-52,-86,-55,-88,-59,-90,-62,-92,-66,-94,-69,-96,-72,-96,-72],[-44,13,-44,9,-44,5,-44,1,-44,-3,-45,-7,-45,-11,-45,-15,-43,-19,-40,-22,-37,-24,-33,-25,-30,-27,-26,-29,-23,-31,-19,-33,-16,-35,-12,-37,-9,-39,-5,-41,-2,-43,2,-45,5,-47,9,-49,12,-51,16,-52,20,-54,23,-56,25,-57],[-44,13,-44,9,-44,5,-44,1,-45,-3,-48,-6,-52,-8,-56,-9,-59,-10,-63,-11,-66,-14,-68,-18,-70,-21,-72,-25,-74,-28,-75,-32,-77,-35,-79,-39,-81,-42,-83,-46,-85,-49,-88,-53,-90,-56,-92,-59,-94,-63,-96,-66,-98,-69,-99,-71]].map(q=>{ const o=[]; for(let i=0;i<q.length;i+=2) o.push([q[i],q[i+1]]); return o; });
  // 車道から広場へ入る道（南から・北から・西口側から・北の隣の車線 2 つ）。ほかの道から入るバスが順番を待つ所は、この線にも掛からないようにする
  const INW=[[[54,-50],[54,-50],[50.3,-48.4],[46.7,-46.8],[43,-45.2],[39.4,-43.6],[35.7,-42],[32,-40.4],[28.4,-38.8],[24.7,-37.2],[21,-35.6],[17.4,-34],[13.7,-32.3],[10.1,-30.7],[6.4,-29.1],[2.8,-27.4],[-0.8,-25.7],[-4.4,-24],[-8.1,-22.3],[-11.7,-20.6],[-15.3,-18.9],[-18.9,-17.2],[-22.5,-15.4],[-26.1,-13.7],[-29.7,-11.9],[-32.1,-8.8],[-32,-4.9],[-30.1,-1.3],[-28,2.1],[-24.8,4.3],[-20.9,5.2],[-17,5.9],[-13,6.5]],[[-78.9,-84.3],[-77.2,-80.9],[-75.3,-77.4],[-73.4,-73.9],[-71.6,-70.3],[-69.7,-66.8],[-67.8,-63.3],[-65.9,-59.7],[-64,-56.2],[-62.2,-52.7],[-60.2,-49.2],[-58.3,-45.7],[-56.3,-42.2],[-54.4,-38.7],[-52.4,-35.2],[-50.4,-31.8],[-48.3,-28.3],[-46,-25.1],[-43.7,-21.8],[-41.4,-18.5],[-39.2,-15.2],[-36.9,-12],[-34.6,-8.7],[-32.3,-5.4],[-30,-2.1],[-27.7,1.1],[-24.6,3.7],[-20.8,4.9],[-16.9,5.8],[-13,6.5]],[[-118.4,11.3],[-115.4,10.6],[-111.5,9.7],[-107.6,8.7],[-103.8,7.7],[-99.9,6.6],[-96.1,5.4],[-92.3,4.1],[-88.6,2.8],[-84.8,1.3],[-81.1,-0.2],[-77.4,-1.7],[-73.8,-3.4],[-70.2,-5.2],[-66.8,-7.2],[-63.3,-9.1],[-59.8,-11.1],[-56.3,-13.1],[-52.8,-15],[-49.3,-17],[-45.5,-18.1],[-41.5,-17.8],[-38,-16],[-35.2,-13.2],[-33.2,-9.7],[-31.3,-6.2],[-29.3,-2.7],[-27.3,0.8],[-24.6,3.6],[-20.8,4.9],[-16.9,5.8],[-13,6.5]],[[-84.5,-81],[-84.1,-80.1],[-82.2,-76.6],[-80.3,-73.1],[-78.5,-69.5],[-76.6,-66],[-74.7,-62.5],[-72.9,-58.9],[-71,-55.4],[-69.1,-51.9],[-67.2,-48.3],[-65.3,-44.8],[-63.3,-41.3],[-61.4,-37.9],[-59.4,-34.4],[-57.4,-30.9],[-55.3,-27.5],[-53,-24.2],[-50.3,-21.4],[-47.5,-18.5],[-44.7,-15.6],[-41.9,-12.8],[-39.1,-9.9],[-36.3,-7],[-33.5,-4.2],[-30.7,-1.3],[-27.9,1.6],[-24.7,3.8],[-20.8,4.9],[-16.9,5.8],[-13,6.5]],[[-85.2,-95.9],[-84.6,-94.7],[-82.7,-91.2],[-80.8,-87.6],[-78.9,-84.1],[-77,-80.6],[-75.1,-77.1],[-73.2,-73.5],[-71.4,-70],[-69.5,-66.5],[-67.6,-62.9],[-65.8,-59.4],[-63.9,-55.9],[-62,-52.3],[-60.1,-48.8],[-58.1,-45.3],[-56.2,-41.8],[-54.2,-38.3],[-52.2,-34.9],[-50.2,-31.4],[-47.5,-28.5],[-44.9,-25.6],[-43.3,-21.9],[-41.9,-18.2],[-40.7,-14.4],[-38.8,-11],[-36.1,-7.9],[-33.5,-4.9],[-30.8,-1.9],[-28.2,1.1],[-25.1,3.6],[-21.3,4.7],[-17.4,5.7],[-13.5,6.5]]];
  const segD=(L,u,v)=>{ let b=1e9; for(let i=1;i<L.length;i++){ const a=L[i-1],c=L[i],dx=c[0]-a[0],dy=c[1]-a[1],l=dx*dx+dy*dy,t=l?bound(((u-a[0])*dx+(v-a[1])*dy)/l,0,1):0; b=Math.min(b,Math.hypot(a[0]+dx*t-u,a[1]+dy*t-v)); } return b; };
  const inHit=B=>INW.some(L=>{ const d=B.map(q=>segD(L,q[0],q[1])); return Math.max(...d)>0.9&&Math.min(...d)<2.7; });
  const outHit=(u,v)=>{ for(const L of OUT) for(let i=1;i<L.length;i++){ const a=L[i-1],b=L[i],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?bound(((u-a[0])*dx+(v-a[1])*dy)/l,0,1):0; if(Math.hypot(a[0]+dx*t-u,a[1]+dy*t-v)<3.4) return true; } return false; };
  /* 始発の停留所（駅前広場以外）へ入ってくる道: 車の車線を後ろへたどって 130m ほど足す。先に待っている人の前へ、遠くから走ってくるため */
  let REV=null, REVn=0; const LEAD=320;
  function leadIn(q){ const G=Traffic.segs, a=q.P[0]; let u=null; for(let k=1;k<q.P.length;k++){ const dx=q.P[k][0]-a[0], dz=q.P[k][2]-a[2], l=Math.hypot(dx,dz); if(l>6){ u=[dx/l,dz/l]; break; } } if(!u) return null;
    if(!REV||REVn!==G.length){ REVn=G.length; const o=new Int32Array(G.length+1); let m=0; for(const g of G) for(const j of g.next){ o[j+1]++; m++; } for(let i=0;i<G.length;i++) o[i+1]+=o[i]; const f=o.slice(), v=new Int32Array(m); for(const g of G) for(const j of g.next) v[f[j]++]=g.i; REV=(i)=>v.subarray(o[i],o[i+1]); }   // v399: 車線ごとの配列（約 10 万個）を 1 本の並びに（順番は同じ）
    const T=new THREE.Vector3(), O=new THREE.Vector3(); let g=null, s0=0, bd=1e9;
    for(const h of G){ const P=h.P; if(!h.lane||P.n<2||Math.abs(P.P[0]-a[0])>P.len+30||Math.abs(P.P[2]-a[2])>P.len+30) continue; for(let k=0;k<P.n;k++){ const dx=P.P[k*3]-a[0], dz=P.P[k*3+2]-a[2]; if(dx>30||dx<-30||dz>30||dz<-30) continue; for(let s=Math.max(0,P.C[k]-16);s<=Math.min(P.len,P.C[k]+16);s+=1){ pathPt(P,s,O); pathTan(P,s,T); const d=Math.hypot(O.x-a[0],O.z-a[2]); if(d<bd&&d<4.6&&Math.abs(O.y-a[1])<2&&T.x*u[0]+T.z*u[1]>0.9){ bd=d; g=h; s0=s; } } } }
    if(!g) return leadBus(a,u); const L=[a.slice()], sig=[]; let s=s0-12, len=0, n=0; const seen=new Set([g.i]); let last=a;
    for(;;){ if(g.sig&&g.sig.s<s) sig.push([len+(s-g.sig.s),g.sig]); for(;s>0;s-=3){ pathPt(g.P,s,O); const l=Math.hypot(O.x-last[0],O.z-last[2]); last=[O.x,O.y,O.z]; L.push(last); len+=l; if(len>=LEAD) break; } if(len>=LEAD||++n>14) break;
      pathTan(g.P,Math.min(0.5,g.P.len),T); const ex=T.x, ez=T.z; let b=null, bs=0.2; for(const i of REV(g.i)){ const h=G[i]; if(seen.has(i)||h.kind==="u"||h.P.n<2) continue; pathTan(h.P,Math.max(0,h.P.len-0.5),T); let c=T.x*ex+T.z*ez; if(!h.lane){ pathTan(h.P,0.2,T); c=Math.min(c,T.x*ex+T.z*ez); } if(c>bs){ bs=c; b=h; } } if(!b) break; g=b; seen.add(g.i); s=g.P.len-0.01; }
    if(len<30) return null; L.reverse(); return {P:L,len,sig:sig.map(([d,o])=>({b:d,g:o.g,ph:o.ph}))}; }
  // 車の車線が無い所（駅のロータリーや病院の中）: 同じ所を同じ向きに通る、ほかのバスの通り道の手前を使う
  function leadBus(a,u){ const D=BusTT._.D; let best=null, bl=30; const near=new Set(); D.stops.forEach((q,k)=>{ const s=BusTT.stops[k]; if(s&&Math.hypot(s.x-a[0],s.z-a[2])<130) near.add(k); });
    for(let pi=0;pi<D.pats.length&&bl<LEAD-5;pi++){ if(!D.pats[pi].s.some(k=>near.has(k))) continue; const Q=BusTT._.pathOf(pi), P=Q.P; for(let k=1;k<P.length;k++){ const dx=P[k][0]-P[k-1][0], dz=P[k][2]-P[k-1][2], l=Math.hypot(dx,dz)||1, t=bound(((a[0]-P[k-1][0])*dx+(a[2]-P[k-1][2])*dz)/l/l,0,1); if(Q.S[k-1]+t*l<bl) continue;
        if(Math.hypot(P[k-1][0]+dx*t-a[0],P[k-1][2]+dz*t-a[2])>4.6||(dx*u[0]+dz*u[1])/l<0.85) continue; const s1=Q.S[k-1]+t*l, e=Math.max(0,s1-12), s0=Math.max(0,e-LEAD), L=[]; for(let s=s0;s<e;s+=3){ const o=BusTT._.ptAt(Q,s); L.push([o.x,o.y===undefined?a[1]:o.y,o.z]); } if(L.length<8) continue; L.push(a.slice()); if(Math.min(LEAD,s1)>bl){ bl=Math.min(LEAD,s1); best={P:L,len:s1-s0,sig:Q.sig.filter(o=>o.s>s0+12&&o.s<e).map(o=>({b:e-o.s,g:o.g,ph:o.ph}))}; } break; } }
    return best; }
  // v363: 手前の道が見つからない始発でも、車体の長さの分だけまっすぐ後ろへ足す（停車位置を前後にずらせるように）
  function stub(q){ const a=q.P[0]; let b=q.P[1]; for(let k=1;k<q.P.length&&Math.hypot(b[0]-a[0],b[2]-a[2])<6;k++) b=q.P[k]; const l=Math.hypot(b[0]-a[0],b[2]-a[2])||1, ux=(b[0]-a[0])/l, uz=(b[2]-a[2])/l, L=[]; for(let s=24;s>0;s-=3) L.push([a[0]-ux*s,a[1],a[2]-uz*s]); L.push(a.slice()); return {P:L,len:24,sig:[]}; }
  // 車の流れを読まない一番軽い設定（軽さ 4）では、計算済みの手前の道（data/bus_stops.json の lead。[道のり, 点 x,y,z を 0.1m の差で, 信号]）を使う
  function saved(pi){ const o=BusStops.lead(pi); if(!o) return null; let x=0,y=0,z=0; const P=[]; for(let k=0;k<o[1].length;k+=3) P.push([(x+=o[1][k])/10,(y+=o[1][k+1])/10,(z+=o[1][k+2])/10]); return {P,len:o[0],sig:o[2].map(([b,g,ph])=>({b,g,ph}))}; }
  function withLead(q,pi){ let l=null; try{ l=Traffic.ready?leadIn(q):saved(pi); }catch(e){} if(!l) l=stub(q); const S=[0]; for(let k=1;k<l.P.length;k++) S.push(S[k-1]+Math.hypot(l.P[k][0]-l.P[k-1][0],l.P[k][2]-l.P[k-1][2])); const D=S[S.length-1], n=l.P.length-1;
    return {...q,lead:D,P:l.P.slice(0,n).concat(q.P),V:l.P.slice(0,n).map(()=>30).concat(q.V),R:l.P.slice(0,n).map(()=>null).concat(q.R),S:S.slice(0,n).concat(Array.from(q.S,v=>v+D)),len:q.len+D,stops:q.stops.map(o=>({...o,s:o.s+D})),sig:l.sig.map(o=>({s:D-12-o.b,g:o.g,ph:o.ph})).filter(o=>o.s>12).concat(q.sig.map(o=>({...o,s:o.s+D})))}; }
  // 広場の口: 出口の停止線 ex、のりばごとの 入口の線 gate・のりばの手前 hold・出きった所 clear
  function mouth(r,sig){ const {path,stops}=r;
    if(A.exitSig) for(const [a,b] of r.zone){ const st=stops.find(o=>o.stand&&o.arc>a&&o.arc<b+3); if(!st) continue; let ex=null; for(let s=st.arc+8;s<b;s+=1){ const p=pathPt(path,s), uv=BusPlaza.UV(p.x,p.z); if(uv[0]<BusPlaza.UX+3&&uv[1]<BusPlaza.V_OUT-1.5){ ex=s; break; } } if(ex!==null){ if(!sig.some(g=>Math.abs(g.stop-ex)<6)) sig.push({s:ex,stop:ex,...A.exitSig}); r.ex.push([ex,b+9]); } }
    sig.sort((a,b)=>a.stop-b.stop);
    for(const o of stops) if(o.stand){ const zn=r.zone.find(q=>o.arc>q[0]&&o.arc<q[1]+3); let h=zn?zn[0]:o.arc-40; if(zn) for(let s=zn[0];s<o.arc;s+=0.5){ const p=pathPt(path,s),uv=BusPlaza.UV(p.x,p.z); if(uv[0]>BusPlaza.U_IN-7&&uv[1]<12&&uv[1]>2){ h=s; break; } } o.hold=h; o.gate=zn?zn[0]:h-20;
      for(let s=Math.max(6,h-75);s<h;s+=1.5){ let hit=false; const B=[]; for(let b=0;b<=10.5&&!hit;b+=2.6){ if(s-b<0) break; const p=pathPt(path,s-b),uv=BusPlaza.UV(p.x,p.z); B.push(uv); hit=outHit(uv[0],uv[1]); } if(!hit&&B.length>3) hit=inHit(B); if(hit){ o.gate=Math.min(o.gate,s-2); break; } } o.clear=o.arc+(o.stand===8?16:13); } }
  /* 通り道: BusTT の点に、地面の高さと、停留所での歩道への寄せを付ける */
  function basePath(pi,alt){ const q0=BusTT._.pathOf(pi,alt); let q=q0.stops[0].stand?q0:withLead(q0,pi), tail=BusTT._.exitOf(pi,q0);
    if(tail){ const pts=q.P.concat(tail.p.slice(1)), S=q.S.slice(); for(let k=q.P.length;k<pts.length;k++) S.push(S.at(-1)+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][2]-pts[k-1][2]));
      q={...q,P:pts,S,len:S.at(-1),V:q.V.concat(tail.v.slice(1)),R:q.R.concat(tail.p.slice(1).map(()=>null)),sig:q.sig.concat(tail.sig.map(([s,g,ph])=>({s:q.len+s,g,ph})))}; }
    const S0=q.S, n0=q.P.length, T=[], RR=[], VV=[], ST=[]; let i=0;
    for(let s=0;;s+=1.25){ if(s>q.len) s=q.len; while(i<n0-2&&S0[i+1]<s) i++; const a=q.P[i],b=q.P[i+1],t=bound((s-S0[i])/((S0[i+1]-S0[i])||1),0,1); T.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]); VV.push(q.V[i]); const ra=q.R[i],rb=q.R[i+1]; RR.push(ra&&rb?[ra[0]+(rb[0]-ra[0])*t,ra[1]+(rb[1]-ra[1])*t]:null); ST.push(s); if(s>=q.len) break; }
    try{ AvenueFix.fixPath(T); }catch(e){}
    // v363: 終点が駅前広場でない系統は、終点の先へ 36m まっすぐ延ばす（最後の停車位置を前後にずらせるように。バスは終点で消えるので、走るのは停車位置まで）
    if(!tail&&!q.stops[q.stops.length-1].stand){ const n=T.length, a=T[Math.max(0,n-5)], b=T[n-1], l=Math.hypot(b[0]-a[0],b[2]-a[2])||1, L=ST[n-1]; for(let s=1.25;s<=36;s+=1.25){ T.push([b[0]+(b[0]-a[0])/l*s,b[1],b[2]+(b[2]-a[2])/l*s]); ST.push(L+s); VV.push(VV[n-1]); RR.push(null); } }
    return {q0,q,lead:q.lead||0,T,RR,VV,ST,exitOK:!!tail||!!q0.stops.at(-1).stand}; }
  function pathFor(pi,alt){ const key=alt?pi+"|"+alt:pi; let r=A.paths.get(key); if(r){ A.paths.delete(key); A.paths.set(key,r); return r; }
    const {q0,q,lead,T,RR,VV,ST,exitOK}=basePath(pi,alt), D0=BusTT._.D, ids=D0.pats[pi].s, ver=D0.traffic+"|"+D0.net.n;
    const n=T.length, sh=new Float32Array(n), stops=[];
    for(const [i,s] of q.stops.entries()){ const o={arc:s.s,stand:s.stand,shift:0,skip:s.d>45}; stops.push(o); if(s.stand||o.skip) continue;
      // v363: 停まる所は data/bus_stops.json（歩道の縁に平行、前扉が標柱のすぐ手前）
      { const B=BusStops.ready?BusStops.berth(D0.stops[ids[i]][0],pi,i,T,ST,s.s-BusStops.DOOR,ver):null; if(B){ const c=BusStops.pull(T,ST,B.b,s.s-BusStops.DOOR,B.ri,B.ro); if(c>=0){ o.cen=c; o.b=B.b; { const b=BusStops.by(D0.stops[ids[i]][0]); o.y0=b?b.y:NaN; } continue; } } }
      // 左の歩道の縁が見つかるまで寄せる（車体の左の面から縁まで 0.25m 残す）
      const k0=Math.max(1,Math.ceil(lead/1.25),Math.floor((s.s-10)/1.25)), k1=Math.min(n-2,Math.ceil((s.s+1)/1.25)); let best=0;
      for(let d=0;d<=3.4;d+=0.2){ let ok=true; for(let k=k0;k<=k1&&ok;k+=2){ const dx=T[k+1][0]-T[k-1][0],dz=T[k+1][2]-T[k-1][2],L=Math.hypot(dx,dz)||1,off=d+1.245+0.25; if(Car.pedestrianSurface(T[k][0]+dz/L*off,T[k][2]-dx/L*off)!==1) ok=false; } if(!ok) break; best=d; }
      if(best>3.2) best=0; o.shift=best; for(let k=0;k<n;k++){ const e=ST[k]-s.s, w=e<-11?bound((e+31)/20,0,1):e>1.5?bound((21.5-e)/20,0,1):1; if(w>0) sh[k]=Math.max(sh[k],best*w*w*(3-2*w)); } }
    const P=new Float64Array(n*3), C=new Float64Array(n), R=new Float64Array(n*2), sp=new Float32Array(n), y=new Float64Array(n), gy=new Float64Array(n);
    for(let k=0;k<n;k++){ const a=T[Math.max(0,k-1)],b=T[Math.min(n-1,k+1)],dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz)||1; P[k*3]=T[k][0]+dz/L*sh[k]; P[k*3+2]=T[k][2]-dx/L*sh[k]; const g=Car.hAt(P[k*3],P[k*3+2],T[k][1]); gy[k]=g; y[k]=Number.isFinite(g)&&Math.abs(g-T[k][1])<2.5?g:T[k][1]; R[k*2]=RR[k]?RR[k][0]:NaN; R[k*2+1]=RR[k]?RR[k][1]:NaN; }
    // v363: 停まる所の地面が道のデータの高さと 2.5m 以上違う所（岡山国際ホテルの車寄せ）は、停まる所から前後へ、地面が続いているかぎり地面に付ける。バスが 7m 浮いて停まっていた
    for(const o of stops) if(o.cen!==undefined){ const c=bound(Math.round(o.cen),0,n-1); if(!Number.isFinite(gy[c])||Math.abs(gy[c]-y[c])<2.5||!(Math.abs(gy[c]-o.y0)<=1)) continue; for(const d of [-1,1]) for(let k=d<0?c:c+1;k>=0&&k<n&&Number.isFinite(gy[k])&&y[k]!==gy[k]&&(k===c||Math.abs(gy[k]-gy[k-d])<0.6);k+=d) y[k]=gy[k]; }
    for(let k=0;k<n;k++){ let a=0,m=0; for(let j=Math.max(0,k-2);j<=Math.min(n-1,k+2);j++){ a+=y[j]; m++; } P[k*3+1]=a/m; if(k) C[k]=C[k-1]+Math.hypot(P[k*3]-P[k*3-3],P[k*3+2]-P[k*3-1]); }
    for(let k=0;k<n;k++){ const a=Math.max(0,k-3),b=Math.min(n-2,k+3),h0=Math.atan2(P[a*3+3]-P[a*3],P[a*3+5]-P[a*3+2]),h1=Math.atan2(P[b*3+3]-P[b*3],P[b*3+5]-P[b*3+2]),d=Math.abs(Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0))),r1=d>1e-3?(C[b]-C[a])/d:1e9; sp[k]=Math.min(VV[k]||40,Math.max(9,Math.sqrt(1.3*r1)*3.6),RR[k]?20:99); }
    const at=s=>{ const k=bound(s/1.25,0,n-1), a=Math.floor(k), b=Math.min(n-1,a+1); return C[a]+(C[b]-C[a])*(k-a); };
    for(const o of stops) if(o.cen!==undefined){ const a=Math.floor(o.cen), b=Math.min(n-1,a+1); o.arc=C[a]+(C[b]-C[a])*(o.cen-a)+BusStops.DOOR; } else o.arc=at(o.arc)+(o.stand?FO:0.6);
    const path={P,C,n,len:C[n-1],R}, sig=q.sig.map(g=>({s:at(g.s)-0.4,stop:at(g.s)-0.4,g:g.g,ph:g.ph}));
    // 広場から市役所筋・桃太郎大通りへ出る所: 西行きと同じ信号に従う
    r={path,speed:sp,stops,sig,pi,key,zone:[],ex:[],lead:lead?at(lead):0,exitOK:exitOK&&path.len-stops.at(-1).arc>35}; let z=-1; for(let k=0;k<n;k++){ const on=RR[k]!==null; if(on&&z<0) z=k; if(!on&&z>=0||on&&k===n-1){ r.zone.push([C[z],C[k]]); z=-1; } }
    mouth(r,sig);
    if(Traffic.ready||q0.stops[0].stand||LV>=4&&BusStops.ready) A.paths.set(key,r); if(A.paths.size>36) A.paths.delete(A.paths.keys().next().value); return r; }
  /* ---- 1 日の便 ---- */
  function legacy(line){ if(A.act.get(line.bw.i)===line)A.act.delete(line.bw.i); if(!A.legacy.includes(line)){line.bw.legacyId=10000000+(++A.legacyN);line.bw.oldSchedule=true; A.legacy.push(line);for(const g of A.gates)if(g.l===line)g.i=line.bw.legacyId;} }
  function plan(){ const d=BusTT.day(); if(A.day===d) return;
    for(const l of [...A.act.values()])if(l.bw.date&&l.bw.date!==d.date)legacy(l);
    A.day=d; A.prog=new Map(); const st=BusTT._.stands(d), D=BusTT._.D; A.st=st;connectStops(d,st,D);
    A.list=d.trips.map(i=>{ const T=BusTT._.times(i), n=T.arr.length, p=D.pats[D.trips[i][0]].s, first=D.stops[p[0]][2], sv=[]; p.forEach((q,k)=>{ const b=D.stops[q][2]; if(b) sv.push([b,k?T.arr[k]:T.dep[0]-leadOf(i),T.dep[k]]); }); return {i,sv,t0:T.dep[0]-(first?leadOf(i)+RUN:90),t1:Math.max(T.arr[n-1]+(st.hold.get(i)||35)+70,T.dep[0]+(first?LATE:90))}; }).sort((a,b)=>a.t0-b.t0); A.byI=new Map(A.list.map(e=>[e.i,e])); A.done=new Set(); }
  // のりばで始まる便が、発車の何秒前から居るか。折り返しの便は、前の便が着いた時から
  const LATE=150, RUN=62, leadOf=i=>{ const f=A.st.from.get(i); return f!==undefined?BusTT._.times(i).dep[0]-BusTT._.times(f).arr.at(-1):A.st.lead.get(i)||60; };
  /* 走らせる順。駅前広場に居る時は、いま着く・これから出る便を先に（自分に近いのりばほど先）。ほかは近い順 */
  const PC=BusPlaza.W(16,15);
  const inPlaza=()=>Math.hypot(W.x-PC[0],W.z-PC[1])<240;
  function rank(e,d,t){ { const m=e&&A.mine&&A.mine.get(e.i); if(m) return -760+bound(m.w,-300,420)*0.5+m.n*40; }   // 自分が立っている停留所に来る便は、台数がいっぱいでも必ず出す
    if(e&&A.want!=null&&(e.i===A.want||A.st.link.get(e.i)===A.want)) return -900;   // ナビで乗る便は、近くのバスが多い時でも必ず出す
    if(e&&inPlaza()) for(const [k,a,b] of e.sv){ if(b<t-LATE||a>t+210||b<t-5&&A.done.has(e.i)) continue; const p=BusPlaza.pole(k); return -400+Math.hypot(W.x-p.x,W.z-p.z)*2+Math.max(0,a-t)/3; } return d; }
  // 台数がいっぱいの時に、見えていない（または遠い）便のうち一番後回しのものを片付けて場所をあける
  function makeRoom(r,i){ if(r>=0) return false; let w=null,wr=Math.min(0,r+140); const t=now(); for(const l of [...A.act.values(),...A.legacy]){ if(W.car&&W.car.line===l) continue; const d=minD(l.pose.x,l.pose.z); if(!canDrop(l)) continue; if(l.bw.oldSchedule){drop(l);A.stat.evict=(A.stat.evict||0)+1;return true;} const b=l.stops[l.index]; if(inPlaza()&&b&&b.stand&&(b.gate-l.travel<120||b.gate-l.travel<500&&l.bw.T.dep[b.k]>t-LATE&&l.bw.T.dep[b.k]<t+210)&&(!b.term||A.st.link.has(l.bw.i))) continue;   // 遅れていて、まだのりばを出ていない便は残す
    const q=rank(A.byI.get(l.bw.i),d+40,t); if(q>wr){ wr=q; w=l; } } if(!w) return false; if(A.trace) A.trace.push([Math.round(t),w.bw.i,Math.round(wr),i,Math.round(r)]); drop(w); A.stat.evict=(A.stat.evict||0)+1; return true; }
  const minD=(x,z)=>Math.min(Math.hypot(x-W.x,z-W.z),Math.hypot(x-H.camera.position.x,z-H.camera.position.z));
  const _sv=new THREE.Vector3(), seen=p=>{ const dx=p.x-H.camera.position.x, dz=p.z-H.camera.position.z, d=Math.hypot(dx,dz); if(d>260) return false; H.camera.getWorldDirection(_sv); return d<30||(dx*_sv.x+dz*_sv.z)/d>0.3; };
  // Never remove a nearby bus in front of the observer. Beyond the normal
  // streaming distance it is a renderer omission, not an invented depot arrival.
  const canDrop=l=>{ if(W.car&&W.car.line===l||minD(l.pose.x,l.pose.z)<=75)return false; const dx=l.pose.x-H.camera.position.x,dz=l.pose.z-H.camera.position.z,d=Math.hypot(dx,dz); if(d<=700){H.camera.getWorldDirection(_sv);if((dx*_sv.x+dz*_sv.z)/Math.max(1,d)>.15)return false;} return true; };
  const sameDay=l=>!l.bw.oldSchedule&&(!l.bw.date||l.bw.date===A.day?.date);
  /* ---- 車体の使い回し ---- */
  const TEX=new Map();
  // v363: 窓を抜いた後の車体は、絵が別の写しになっている（furnishBus の cutSide・tintFace）。行先を替える時は、新しい絵に同じ窓の抜き方（MASK）を重ねて差し替える。
  // 以前は抜く前の絵だけを替えていたので、使い回した車体の行先が、前の便のまま変わらなかった
  const MASK={};
  function windowed(op,w,raw,old){ const k=MASK[op]&&MASK[op][w], im=raw&&raw.image; if(!k||!im||!im.width||im.width<8) return null; const c=document.createElement("canvas"); c.width=im.width; c.height=im.height; const g=c.getContext("2d"); g.drawImage(im,0,0); g.globalCompositeOperation="destination-in"; g.drawImage(k,0,0,c.width,c.height); const t=new THREE.CanvasTexture(c); if(old){ t.encoding=old.encoding; t.anisotropy=old.anisotropy; } t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; return t; }
  function furnish(L,model,op){ const u=model.userData, shell=(model.children||[])[0]; if(!shell||!shell.material){ H.furnishWalkBus(L,model); return; } const M0=[].concat(shell.material), ix=(u.signs||[]).filter(s=>s[1]==="map").map(s=>[M0.indexOf(s[0]),s[2]]).filter(q=>q[0]>=0); H.furnishWalkBus(L,model); const M1=[].concat(shell.material); u.live=ix.map(([i,w])=>[M1[i],w]); const K=MASK[op]||(MASK[op]={}); for(const [m,w] of u.live){ if(K[w]||!m.map||!m.map.image||!m.map.image.width) continue; const a=m.map.image, c=document.createElement("canvas"); c.width=a.width; c.height=a.height; c.getContext("2d").drawImage(a,0,0); K[w]=c; }
    if(u.live.length>3){ u.first=u.live.map(q=>q[0].map); for(const [m,p] of u.signs) m[p]=null; u.signs=[]; busSignDrop(op+"|"+u.no0+"|"+u.dest0,{}); } }   // 窓を抜く前の絵は、もう使わないので手放す（車体の絵は 1 組 9MB ほど）
  function sign(model,info,dest){ const u=model.userData, key=info.op+"|"+info.no+"|"+dest; if(u.signKey===key) return; const o0=TEX.get(key), all=u.live&&(!u.signKey||o0&&o0.cut&&u.live.every(q=>o0.cut[q[1]])), t=all?null:busSignTex(dest,info.op,info.no); if(!u.live) for(const [m,p,w] of u.signs||[]) m[p]=t[w];
    else if(u.signKey){ const e=TEX.get(key)||{n:0,t}; TEX.set(key,e); e.cut=e.cut||{}; for(const [m,w] of u.live){ const q=e.cut[w]||(e.cut[w]=t&&windowed(info.op,w,t[w],m.map)); if(q){ const f=u.first?u.first.indexOf(m.map):-1; if(f>=0&&m.map!==q) { u.first[f].dispose(); u.first[f]=null; } m.map=q; } }
      if(t&&u.live.every(q=>e.cut[q[1]])){ busSignDrop(key,{}); e.t=null; } }
    if(u.signKey){ const o=TEX.get(u.signKey); if(o&&--o.n<=0){ o.n=0; } } u.signKey=key; const e=TEX.get(key)||{n:0,t}; e.n++; e.at=performance.now(); TEX.set(key,e);
    if(TEX.size>CAP+8) for(const [k,o] of [...TEX].sort((a,b)=>a[1].at-b[1].at)){ if(TEX.size<=CAP+8) break; if(o.n<=0){ if(o.t) busSignDrop(k,o.t); if(o.cut) for(const w in o.cut) if(o.cut[w]) o.cut[w].dispose(); TEX.delete(k); } } }
  function scrap(l){ const u=l.model.userData, o=TEX.get(u.signKey); if(o) o.n--; H.scene.remove(l.model); for(const q of u.live||[]){ if(u.first&&u.first.includes(q[0].map)) q[0].map.dispose(); q[0].map=null; } const mine=new Set(), keep=new Set(); l.model.traverse(m=>{ if(m.geometry) mine.add(m.geometry); }); for(const q of [...A.pool,...A.act.values(),...A.legacy]) q.model.traverse(m=>{ if(m.geometry) keep.add(m.geometry); }); for(const g of mine) if(!keep.has(g)&&g.dispose) g.dispose(); }
  function take(info,dest){ let k=A.pool.findIndex(l=>l.op===info.op), L; if(k<0&&A.made>=BODY){ if(!A.pool.length) return null; const n={}; for(const l of A.pool) n[l.op]=(n[l.op]||0)+1; const j=A.pool.reduce((b,l,q)=>b<0||n[l.op]>n[A.pool[b].op]?q:b,-1), old=A.pool.splice(j,1)[0]; A.made--; scrap(old); }   // 余っているほかの会社の車体を 1 台やめて作る
   
    if(k>=0){ L=A.pool.splice(k,1)[0]; } else { A.made++; const model=makeRyobiBus(dest,info.op,info.no); L={op:info.op,model,cars:null}; model.userData.dest0=dest; model.userData.no0=info.no; furnish(L,model,info.op); H.seatPeople(L); }
    sign(L.model,info,dest); return L; }
  const label=info=>info.opName+(info.no?" "+info.no:"")+(info.line&&info.op!=="ryobi"?" "+info.line.replace(/（.*?）/g,"").replace(/^天満屋・岡山駅⇔/,"").replace("１８０","180"):"");
  function setTrip(line,i){ const D=BusTT._.D, tr=BusTT.trip(i), info={op:tr.op,opName:BusTT.OPNAME[tr.op],no:tr.no,line:tr.line}, R=pathFor(D.trips[i][0]), T=BusTT._.times(i), n=tr.stops.length;
    line.bw={i,T,R,n,lead:0,date:A.day?.date}; line.returnPlanned=false;line.deadhead=false; line.retiring=false; line.retireFrom=null; line.retireSince=null; line.alt=0; line.ext=0; line.byBus=null; line.altT=0; line.ign=null; line.muO=null; line.muT=0; line.pull=null; line.claim=null; line.pwK=null; line.gw=null; line.stuckS=-9; line.path=R.path; line.signals=R.sig; line.speed=R.speed; line.trkX=null; line.label=label(info); line.op=info.op; line.info=info;
    line.stops=tr.stops.map((s,k)=>({name:s.name,arc:R.stops[k].arc,stand:s.stand,pole:[s.x,s.z],bw:true,k,skip:R.stops[k].skip,dest:BusTT._.destAt(i,k),legEnd:n-1,hold:R.stops[k].hold,gate:R.stops[k].gate,clear:R.stops[k].clear,entry:undefined})).filter(q=>!q.skip);
    const last=line.stops[line.stops.length-1]; last.term=true; if(R.exitOK&&!A.st.link.has(i)&&R.path.len-last.arc>35) line.stops.push({name:"回送",arc:R.path.len-3,exit:true,k:n}); line.dest=line.stops[0].dest; line.src={data:{key:"bw",op:info.op,no:info.no,dest:line.dest}}; }
  // 同じのりばに、先に出る便がまだ来ていないか（来る前に後の便を置くと、先の便が広場の口でふさいでしまう）
  function before(k,i,dep){ const t=now(), f=A.st.from.get(i); for(const e of A.st.S[k]||[]){ if(e.dep>=dep-15) break; if(e.trip===i||e.trip===f||e.dep<t-LATE||A.st.alt.has(e.trip)) continue; const l=A.act.get(e.trip), pg=A.prog.get(e.trip); if(l?l.stops[l.index]&&l.stops[l.index].k<=e.j&&l.stops[l.index].stand===k&&!(l.dwell>0):!A.done.has(e.trip)&&e.dep>t||pg!==undefined&&pg<=e.j) return true; } return false; }
  const bayXZ=k=>{ const p=BusPlaza.parked(k); return [p.x,p.z]; };
  const inBody=(path,s)=>{ const q=H.busWheelPose(path,s), x=W.x-q.x, z=W.z-q.z; return Math.abs(x*q.fx+z*q.fz)<5.6&&Math.abs(x*q.fz-z*q.fx)<1.5; };   // 自分の立つ所に車体が重なるか
  function spawn(e,t,r=0){ const D=BusTT._.D, i=e.i, tr=BusTT.trip(i), info={op:tr.op,opName:BusTT.OPNAME[tr.op],no:tr.no}, R=pathFor(D.trips[i][0]), T=BusTT._.times(i), n=T.arr.length, first=R.stops[0]; let s, idx, state, dw=0;
    const late=first.stand&&t>=T.dep[0]&&t<T.dep[0]+LATE&&!A.done.has(i)&&T.dep[0]>A.since+20&&!e.force&&minD(...bayXZ(first.stand))<240;   // 出るはずの便がまだ来ていない: 遅れて入ってくる
    const late0=!first.stand&&!e.force&&t>=T.dep[0]&&t<T.dep[0]+90&&!A.done.has(i)&&minD(...(q=>[q.x,q.z])(pathPt(R.path,first.arc)))<75;   // 始発の停留所で待っているのに、場所がふさがっていて出せなかった便
    if(t<T.dep[0]||late||late0){ idx=0; if(first.stand){ const o=A.bay[first.stand]; if(o&&!o.done&&o.dwell>34&&t<T.dep[0]-6) return false; const lead=leadOf(i)+RUN, f=late?1:(t-(T.dep[0]-lead))/RUN, b=bayXZ(first.stand), db=minD(b[0],b[1]); if(f<0) return false;
        if(f>=1&&(e.force||db>230||db>55&&!late&&!seen({x:b[0],z:b[1]}))){ s=first.arc; state="stop"; } else { s=Math.max(6,first.hold*Math.min(f,0.45)); if(f>0.45&&f<1&&!e.force){ const s1=first.hold*f, q=pathPt(R.path,s1); if(!seen(q)&&minD(q.x,q.z)>40) s=s1; } state="run"; } }
      else { s=first.arc; state="stop"; const q=pathPt(R.path,s), d0=minD(q.x,q.z); if(!e.force&&R.lead>30&&(d0<55||seen(q))){ state="run"; const s1=s; s=6; for(let b=45;b<s1-6;b+=8){ const o=pathPt(R.path,s1-b), d=minD(o.x,o.z); if(d>55&&!seen(o)){ s=s1-b; break; } } } }}
    else { idx=n-1; state="run"; s=R.stops[n-1].arc; for(let k=1;k<n;k++){ if(t<T.arr[k]){ idx=k; const a=R.stops[k-1].arc,b=R.stops[k].arc; s=a+(b-a)*bound((t-T.dep[k-1])/Math.max(20,T.arr[k]-T.dep[k-1]),0,1); if(R.stops[k].stand&&k>1){ const u=T.arr[k]-t-45, q=b-u*4.6; if(q<s){ s=Math.max(a,q); if(before(R.stops[k].stand,i,T.dep[k])) return false; if(s<a+3){ idx=k-1; s=a; state="stop"; dw=u-(b-a)/4.6; } } } break; } /* 駅前の手前の余った時間は、前の停留所で過ごす（dwell と同じ） */ if(t<=T.dep[k]&&k<n-1){ idx=k; s=R.stops[k].arc; state="stop"; break; } if(k===n-1) return false; } }
    // 一度走った便: 着き終えた便は二度出さない。片付けた便は、止まった停留所より前には戻さない。のりばにまだ着いていない便は、遅れてでも口から入る
    const pg=A.prog.get(i); if(pg!==undefined&&idx<pg) return false;
    if(!late&&!e.force&&idx>0&&inPlaza()&&(pg!==undefined||t-A.since>160)) for(let k=pg||0;k<idx;k++) if(R.stops[k].stand&&T.dep[k]>t-LATE){ idx=k; s=R.stops[k].arc; state="run"; break; }
    // 広場の口の中（入口の線〜のりば、出口の停止線〜車道）には置かない。入口の線の手前に、前の車の後ろへ順に並べる
    const st=R.stops[idx], near=q=>{ for(const l of services){ if(l.done||l.jwFree||l.kind==="jr") continue; if(Math.hypot(l.pose.x-q.x,l.pose.z-q.z)<(l.kind==="tram"?27:14)) return true; } return !!(Traffic.ready&&Traffic.busyAt(H.busWheelPose(R.path,q.s))); };
    let from=s, line0=idx===0&&!!first.stand&&state==="run";   // 回送で入る便は、近すぎて出せなければ道の手前から
     if(st.stand&&s>st.gate-12&&s<=st.arc+0.1&&!(state==="stop"&&!bayBusy(st.stand,null)&&!before(st.stand,i,T.dep[idx]))){ from=st.gate-3; line0=true; state="run"; } else for(const [a,b] of R.ex) if(s>a-2&&s<b+9){ from=a-1.3; line0=true; }
    const f0=idx===0&&!first.stand;   // 駅前広場以外の始発の停留所: 手前の道から走らせ、場所が無い時は発車の直前に出す
    let p=null, d=0; for(let j=0;j<(line0||idx===0&&state==="run"?22:1);j++){ s=from-j*13; if(s<(line0&&j?6:0)) return false; p=pathPt(R.path,s); p.s=s; d=minD(p.x,p.z); if(d>(r<0?Math.min(R_ON,300):R_ON)) return false; if((e.force||d>55&&!seen(p))&&!near(p)) break; p=null; } if(!p) return false;   // 目の前に急に出さない（遠くから走ってくる）
    return emit(i,info,R,T,idx,s,state,dw,t,r); }
  function solidPose(path,s){const q=VehMove.busAt(path,s,H.busWheelPose(path,s));return RoadSolid.body(q.x,q.y,q.z,q.fx,q.fz,10.5,2.49);}
  function emit(i,info,R,T,idx,s,state,dw,t,r){ const st=R.stops[idx],P=RoadSolid.current();
    if(P&&RoadSolid.depth(solidPose(R.path,s),P,0.08)>0)return false;
    if(A.act.size>=CAP+(r<0?OVER:0)&&!makeRoom(r,i)) return false; const L=take(info,BusTT._.destAt(i,idx)); if(!L) return false;
    const line=Object.assign(L,{kind:"bus",v:0,acc:0,index:idx,dwell:0,dwellLength:18,wait:0,done:false,travel:s,held:0,first:false,openSide:0,doors:0,intervals:[],loop:false,hide:null,runIn:false,exiting:false,requested:false,runT:0,runOK:false,greeted:false,hinted:false,busDetached:false,key:"bw"+i,pose:L.pose||new THREE.Vector3(),dir:L.dir||new THREE.Vector3(),route:{H:0,seg:[]}});
    setTrip(line,i); line.dest=line.src.data.dest=BusTT._.destAt(i,idx); line.index=Math.max(0,line.stops.findIndex(q=>q.k>=idx)); for(const c of line.cars){ c.line=line; c.openSide=undefined; for(const q of c.doors) q.ok=undefined; }
    if(state==="stop"){ line.dwell=line.dwellLength=Math.max(6,dw,T.dep[idx]-t); if(dw>12) line.ext=dw; line.held=0; } if(st.stand&&s>st.hold&&s<=st.clear) A.bay[st.stand]=line;
    if(Traffic.ready) Traffic.busyAt(H.busWheelPose(R.path,s),true); line.model.visible=true; if(!line.model.parent) H.scene.add(line.model); services.push(line); A.act.set(i,line); A.done.add(i); H.place(line); A.stat.spawn++; return true; }
  /* v363: 自分が待っている停留所と、そこへ来る便 A.mine = 便 → {j 何番目の停留所, w 発車まで, n 近い順}。
     スマホでは走らせるバスが 4〜6 台までなので、夕方の NTT岡山前では 8 便のうち 6 便が出ないまま過ぎていた。待っている停留所の便は先に出し、着くまで片付けない */
  // 待っている停留所へ来るバスが車の列にはまっている時: 見えていない車を前から退かして道をあける
  function hurry(line,w){ if(!Traffic.ready||!Traffic.cars) return; let n=0; for(const c of Traffic.cars){ if(!c.type||c.keep||c.dead||c.x===undefined||c.v>1.5) continue; const dx=c.x-line.pose.x, dz=c.z-line.pose.z, u=dx*line.dir.x+dz*line.dir.z; if(Math.hypot(dx,dz)>Math.min(90,30+w)||u<-2||Math.abs(c.y-line.pose.y)>3||seen(c)||minD(c.x,c.z)<60) continue; let on=false; for(let s=line.travel+3;s<line.travel+70;s+=3){ const q=pathPt(line.path,Math.min(line.path.len,s)); if(Math.hypot(q.x-c.x,q.z-c.z)<2.6){ on=true; break; } } if(on){ c.dead=true; c.deadT=99; if(++n>2) break; } } if(n) A.stat.hurry=(A.stat.hurry||0)+n; }
  function gone(i,j){ const l=A.act.get(i); if(l){ const q=l.stops[l.index]; return !q||q.k>j; } const p=A.prog.get(i); return p!==undefined&&p>j; }
  function waiting(t){ if(A.mt!==undefined&&A.n-A.mt<3) return; A.mt=A.n; const M=new Map(), Z=A.stood||(A.stood=new Map()); if(W.car){ Z.clear(); A.mine=M; return; }
    const N=BusTT.near(W.x,W.z,60).filter(q=>!q.s.stand), L=N.filter(q=>q.d<30).slice(0,4); if(!L.length&&N.length) L.push(N[0]); for(const k of [...Z.keys()]) if(!L.some(q=>q.s.k===k)) Z.delete(k);
    L.forEach(({s},n)=>{ if(!Z.has(s.k)) Z.set(s.k,t); const t0=Z.get(s.k); for(const [i,j,dep] of BusTT._.by()[s.k]||[]){ const w=wrap(dep-t); if(w>420||w<-900||M.has(i)||gone(i,j)) continue; if(w<-5&&wrap(dep-t0)<-20&&!A.act.has(i)) continue; M.set(i,{j,w,n}); } }); A.mine=M; }   // 立つ前に出てしまった便は呼び戻さない
  // 待っている停留所にもうすぐ着くはずなのに走っていない便を、手前の見えない所から走らせる
  function call(t){ if(!A.mine||!A.mine.size) return; for(const [i,m] of [...A.mine].sort((a,b)=>a[1].w-b[1].w)){ if(A.act.has(i)||m.w>90) continue; const f=A.st.from.get(i); if(f!==undefined&&(A.act.has(f)||t<BusTT._.times(f).arr.at(-1)+15)) continue; if(bring(i,m.j,t)) return; } }
  function bring(i,j,t){ const D=BusTT._.D, tr=BusTT.trip(i), info={op:tr.op,opName:BusTT.OPNAME[tr.op],no:tr.no}, R=pathFor(D.trips[i][0]), T=BusTT._.times(i), a=R.stops[j].arc, eta=wrap(T.arr[j]-t); if(R.stops[j].skip) return false; const pg=A.prog.get(i);
    const busy=q=>{ for(const l of services){ if(l.done||l.jwFree||l.kind==="jr") continue; if(Math.hypot(l.pose.x-q.x,l.pose.z-q.z)<(l.kind==="tram"?27:14)) return true; } return !!(Traffic.ready&&Traffic.busyAt(H.busWheelPose(R.path,q.s))); };
    let best=null; for(let b=60;b<=420;b+=10){ const s=a-b; if(s<6) break; if(R.zone.some(q=>s>q[0]-70&&s<q[1]+12)||R.ex.some(q=>s>q[0]-3&&s<q[1]+10)) continue; const q=pathPt(R.path,s), d=minD(q.x,q.z); q.s=s; if(seen(q)||d<55||busy(q)) continue; const c=Math.abs(b-Math.max(110,eta*6)); if(!best||c<best.c) best={c,s}; } if(!best) return false;
    let idx=R.stops.findIndex(o=>o.arc>best.s+2); if(pg!==undefined&&idx<pg) idx=Math.min(pg,j); if(idx<0||idx>j) idx=j; A.stat.call=(A.stat.call||0)+1; return emit(i,info,R,T,idx,best.s,"run",0,t,-700); }
  function drop(line){ const k=services.indexOf(line); if(k>=0) services.splice(k,1); if(line.bw){ if(A.act.get(line.bw.i)===line)A.act.delete(line.bw.i); const j=A.legacy.indexOf(line);if(j>=0)A.legacy.splice(j,1); const q=line.stops[line.index]; if(sameDay(line)&&A.prog.get(line.bw.i)!==Infinity) A.prog.set(line.bw.i,line.deadhead||line.retiring?Infinity:q?q.k:0); } for(const b in A.bay) if(A.bay[b]===line) delete A.bay[b]; A.gates=A.gates.filter(g=>g.l!==line); line.done=true; line.model.visible=false; H.scene.remove(line.model); line.busDetached=true; A.pool.push(line); A.stat.end++; }
  /* 時刻表の無い宇野バス（services の中の、のりばを使うバス）も、広場の中の順番と車間は同じ決まりで走る。line.un = {i,R}（R は pathFor の戻り値と同じ形の要る所だけ） */
  const X=l=>l.bw||l.un, I=l=>X(l).legacyId||X(l).i, all=()=>[...A.act.values(),...A.legacy,...A.ext.filter(l=>!l.done)];
  function adopt(l){ const st=l.stops.filter(q=>+q.bay); l.un=null; if(!st.length||!l.path.R) return; const pa=l.path, n=pa.n, r={key:"un"+(A.un=(A.un||0)+1),path:pa,stops:st,zone:[],ex:[]}; let z=-1; for(let k=0;k<n;k++){ const on=pa.R[k*2]===pa.R[k*2]; if(on&&z<0) z=k; if(!on&&z>=0||on&&k===n-1){ r.zone.push([pa.C[z],pa.C[k]]); z=-1; } }
    r.stops=st.filter(q=>r.zone.some(([u,v])=>q.arc>=u&&q.arc<v+3)); if(!r.stops.length) return;   // 天満屋などの番号は別
    for(const q of r.stops) q.stand=+q.bay; mouth(r,l.signals); l.un={i:1e6+A.un,R:r}; l.pull=null; l.gw=null; l.ign=null; l.muO=null; l.muT=0; l.byBus=null; l.alt=0; A.ext.push(l); }
  function within(l){ const r=X(l).R; if(l.done||A.gates.some(g=>g.l===l)) return; for(const [a,b] of r.ex) if(l.travel>a+0.5&&l.travel<b) pass(l,"out",a,b); for(const q of r.stops) if(l.travel>q.gate&&l.travel<q.hold+11&&l.travel<q.arc) pass(l,"in",q.gate-2,q.hold+11); }   // もう口の中に居る
  // 出発の用意ができた宇野バスが、のりばのふさがっている間は待つか
  const held=l=>!!(l.un&&l.stops[0].stand&&bayBusy(l.stops[0].stand,l));
  /* のりばを使っているバス: 入口の線（hold）を越えてから、停車位置を 13m 過ぎるまで */
  function bayBusy(k,me){ const o=A.bay[k]; return o&&o!==me&&!o.done?o:null; }
  /* のりば k が、いまから sec 秒の間あいているか（ほかの便の入る時刻も見る） */
  function freeFor(k,t,sec,i){ if(A.bay[k]&&!A.bay[k].done) return false; for(const l of [...A.act.values(),...A.legacy]){ const q=l.stops[l.index]; if(I(l)!==i&&q&&q.stand===k&&q.gate-l.travel<70) return false; } for(const e of A.st.S[k]||[]){ if(e.trip===i) continue; const a=e.kind==="始"?e.dep-(A.st.lead.get(e.trip)||30)-20:e.arr-25; if(a<t+sec&&e.dep+10>t) return false; } return true; }
  // 折り返しをやめて、降ろしたら回送で出る
  function unlink(line){ const i=line.bw.i, nx=sameDay(line)?A.st.link.get(i):undefined; if(nx!==undefined){ A.st.link.delete(i); A.st.from.delete(nx); A.st.lead.set(nx,75); const e=A.list.find(q=>q.i===nx); if(e){ e.t0=BusTT._.times(nx).dep[0]-75-RUN; e.at=0; if(e.sv.length)e.sv[0][1]=BusTT._.times(nx).dep[0]-75; A.list.sort((a,b)=>a.t0-b.t0); } }
    const x=line.stops[line.stops.length-1], R=line.bw.R; if(x.exit) x.arc=R.path.len-3; else if(R.exitOK&&R.path.len-x.arc>35) line.stops.push({name:"回送",arc:R.path.len-3,exit:true,k:line.bw.n}); }
  /* 着くのりばに前のバスが長く居る時: ここで終わる便は、降車場（8番）か空いているのりばに着けてお客を降ろす。折り返す便は別の車両が入る */
  function reroute(line){ const st=line.stops[line.index], i=line.bw.i; if(!st||!st.stand||!st.term||!sameDay(line)) return false; const o=bayBusy(st.stand,line), t=now(), wait=o?(o.dwell>0?o.dwell:30):0;
    const soon=(A.st.S[st.stand]||[]).some(e=>e.trip!==i&&e.trip!==A.st.link.get(i)&&e.kind!=="終"&&!A.act.has(e.trip)&&e.dep-(A.st.lead.get(e.trip)||30)-20<t+50&&e.dep>t); const pre=A.st.link.has(i)&&before(st.stand,i,line.bw.T.dep[st.k]);   // 早く着きすぎて、先に出る便がまだ来ていない: 折り返しをやめてすぐあける
    if(wait<20&&!soon&&!pre&&!(A.st.alt.has(i)&&!line.alt)) return false;
    const c=[8,...BusPlaza.STANDS.filter(k=>k!==8&&k!==st.stand&&k!==11&&k!==12).sort((a,b)=>Math.abs(a-st.stand)-Math.abs(b-st.stand))].find(k=>k!==st.stand&&freeFor(k,t,75,i)); if(!c&&!pre) return false; if(!c){ unlink(line); return true; }
    const R=pathFor(BusTT._.D.trips[i][0],c), n=R.stops[R.stops.length-1]; line.alt=c; line.bw.R=R; line.path=R.path; line.signals=R.sig; line.speed=R.speed; line.trkX=null; Object.assign(st,{arc:n.arc,stand:c,hold:n.hold,gate:n.gate,clear:n.clear,entry:undefined});
unlink(line); A.stat.alt=(A.stat.alt||0)+1; return true; }
  // いまの所から arc=b まで、止まっているほかのバスに触れずに行けるか（隣の車線で待つバスが鼻先をふさいでいる時は、そちらを先に行かせる）
  function pathFree(line,b){ for(const o of all()){ if(o===line||o.dwell>0||Math.abs(o.pose.y-line.pose.y)>2.5||Math.hypot(o.pose.x-line.pose.x,o.pose.z-line.pose.z)>60) continue;
      const oq=o.stops[o.index], z=oq&&oq.stand&&oq.gate>o.travel+0.3&&oq.gate-o.travel<6&&!A.gates.some(g=>g.l===o)?oq.gate:0;   // 口の手前で待つバスは、口の線まで詰めてくるので、その位置でも確かめる
      if(o.v>0.6&&!z) continue; if(o.byBus===line&&!apart(box(H.busWheelPose(line.path,line.travel),BA),box(H.busWheelPose(o.path,o.travel),BB),0.02)&&I(line)<I(o)) continue;
      for(const at of z?[o.travel,z]:[o.travel]){ box(H.busWheelPose(o.path,at),BB); for(let s=line.travel+0.6;s<b;s+=1.4) if(!apart(box(H.busWheelPose(line.path,s),BA),BB,0.1)) return false; } } return true; }
  // 出た先の車線に 1 台分のあきがあるか（交差点の中で止まらない）
  function clearOut(line,b){ const p=pathPt(line.path,Math.min(line.path.len,b+4)); for(const o of all()) if(o!==line&&o.v<1.5&&Math.hypot(o.pose.x-p.x,o.pose.z-p.z)<11&&o.dir.x*line.dir.x+o.dir.z*line.dir.z>-0.9) return false; return true; }
  /* 広場の口（入口の線〜のりばの手前、停止線〜車道に出きる所）を通っているバス A.gates。通り道が重ならない向きどうしは同時に、同じ道を続いて行く時は前が進んでから、交わる時は 1 台ずつ */
  const XC=new Map(), stamp=(R,a,b)=>{ const L=[]; for(let s=Math.max(8,a);s<=b;s+=2) L.push(box(H.busWheelPose(R.path,Math.min(R.path.len,s)),{})); return L; };
  function crossing(R1,a1,b1,R2,a2,b2){ const k=[R1.key,a1|0,b1|0,R2.key,a2|0,b2|0].join(); let r=XC.get(k); if(r===undefined){ const B=stamp(R2,a2,b2); r=stamp(R1,a1,b1).some(x=>B.some(y=>Math.hypot(x.x-y.x,x.z-y.z)<13&&!apart(x,y,0.25))); if(XC.size>4000) XC.clear(); XC.set(k,r); } return r; }
  function ahead(line,o,b,w=1.6){ for(let s=line.travel+9;s<b;s+=1.5){ const p=pathPt(line.path,s); if(Math.hypot(p.x-o.pose.x,p.z-o.pose.z)<w){ const t=pathTan(line.path,s); return t.x*o.dir.x+t.z*o.dir.z>0.85; } } return false; }
  function gateOK(line,kind,a,b){ const t=now(); if(!line.gw) line.gw=[a,b,t,A.n]; line.gw[3]=A.n; const w=t-line.gw[2]; for(const o of all()) if(o!==line&&o.gw&&A.n-o.gw[3]<3&&t-o.gw[2]>35&&t-o.gw[2]>w&&crossing(X(line).R,a,b,X(o).R,o.gw[0],o.gw[1])&&!ahead(o,line,o.gw[1])) return false;   // 35 秒より長く待たされている、道の交わるバスを先に
    for(const g of A.gates){ if(g.l===line) continue; if(g.kind===kind){ if(kind==="in"&&g.l.travel>g.end-7||(g.l.v>1.2||g.l.travel>g.end-11)&&g.l.travel>g.from+(kind==="in"?11:15)&&ahead(line,g.l,b)) continue; return false; } if(crossing(X(line).R,a,b,g.R,Math.max(g.from,Math.floor(g.l.travel/4)*4),g.end)) return false; } return true; }   // 相手がもう通り過ぎた所は数えない
  // 同じのりばへ、先に出るはずの便がもう口まで来て待っているなら譲る
  const early=(line,st)=>{ if(!line.bw) return false; const d0=line.bw.T.dep[st.k]; for(const o of A.act.values()){ const q=o.stops[o.index]; if(o===line||!q||q.stand!==st.stand||!(o.travel<q.arc-1)||!(o.bw.T.dep[q.k]<d0-20)) continue; const g=q.gate-o.travel; if(g>-1&&(g<22||g<90&&d0-now()>60)&&!ahead(o,line,q.hold+11)) return true; } return false; };
  const pass=(line,kind,a,b)=>{ line.gw=null; A.gates=A.gates.filter(g=>g.l!==line); A.gates.push({l:line,i:I(line),R:X(line).R,kind,from:a,end:b}); };
  /* のりばから車線へ出る時: これから通る 20m に、ほかのバスが居ない・来ないのを確かめてから動きだす。動きだしたら、ほかのバスはその 20m をあけて待つ（鼻先どうしで動けなくなるのを防ぐ） */
  function pullOut(line){ const i=line.index-1, st=line.stops[i]; if(line.pull){ if(line.travel>line.pull.end) line.pull=null; else return true; } if(!st||!st.stand||line.travel>st.arc+0.5) return true; const tn=now(); if(line.pwK!==st){ line.pwK=st; line.pw=tn; } const long=tn-line.pw>20;   // 20 秒待ったら、止まれる距離に居るバスには待ってもらって出る
    const S=stamp(X(line).R,st.arc+1.5,st.arc+21); line.claim=long?S:null; for(const o of all()){ if(o===line||Math.hypot(o.pose.x-line.pose.x,o.pose.z-line.pose.z)>48) continue; if(o.dwell>0&&(o.stops[o.index]||{}).stand) continue; const me=box(H.busWheelPose(o.path,o.travel),{}), hit=q=>S.some(x=>Math.hypot(x.x-q.x,x.z-q.z)<13&&!apart(x,q,0.05)); if(hit(me)) return false;
      if(o.pull&&o.pull.S.some(hit)) return false; if(o.v>0.6){ const e=o.travel+(long?2+o.v*o.v/2.8:5+o.v*3.4); for(let s=o.travel+2;s<e;s+=2) if(hit(box(H.busWheelPose(o.path,Math.min(o.path.len,s)),{}))) return false; } }
    line.pull={S,end:st.arc+17}; line.claim=null; return true; }
  // service() から: 次ののりばがふさがっていれば、その入口までの距離。空いていれば使い始める
  function gap(line){ const st=line.stops[line.index]; if(line.index>0&&line.pull!==undefined&&!pullOut(line)) return 0; for(const b in A.bay) if(A.bay[b]===line){ const q=line.stops.find(s=>s.stand===+b&&line.travel<=s.clear+0.01&&line.travel>=Math.min(s.hold,s.gate)-7); if(!q) delete A.bay[b]; }
    A.gates=A.gates.filter(g=>!(g.l.done||!X(g.l)||I(g.l)!==g.i||g.l.travel>g.end));
    // 出口（停止線〜車道に出きる所）も同じ場所を通るので、入るバスと 1 台ずつ。青の時だけ場所を取る
    let eg=1e9; for(const [s,b] of X(line).R.ex){ const z=s-line.travel; if(z>-0.5&&z<25&&!A.gates.some(g=>g.l===line&&g.kind==="out")){ if(z<4&&phaseState(A.exitSig.g,A.exitSig.ph,S.t)!==2&&clearOut(line,b)&&pathFree(line,b)&&gateOK(line,"out",s,b)) pass(line,"out",s,b); else eg=Math.max(0,z); } }
    if(!st||!st.stand||line.travel>st.arc) return eg;
    // 広場の入口に入れるのは 1 台ずつ、のりばがあいてから（入口の中で待つと、出るバスと待ち合って動けなくなる）。ほかは手前の車線の停止線で待つ
    { const z=st.gate-line.travel; if(z>-1&&z<30&&!A.gates.some(g=>g.l===line&&g.kind==="in")){ if(line.bw&&(line.altT||0)<=A.n){ line.altT=A.n+3; if(reroute(line)) return gap(line); } if(bayBusy(st.stand,line)||early(line,st)) return Math.max(0,z); if(z<5&&!line.signals.some(q=>q.stop>line.travel-0.5&&q.stop<st.hold&&(phaseState(q.g,q.ph,S.t)===2||phaseState(q.g,q.ph,S.t+Math.max(0,q.stop-line.travel)/3.4+(line.v<1?3:1))!==0))&&pathFree(line,st.hold+4)&&!all().some(o=>o!==line&&o.dwell<=0&&o.travel>8&&!A.gates.some(g=>g.l===o)&&ahead(line,o,st.hold+4,2.8))&&gateOK(line,"in",st.gate-2,st.hold+11)){ pass(line,"in",st.gate-2,st.hold+11); A.bay[st.stand]=line; } else if(z<=5) return Math.max(0,z); } }
    const d=st.hold-line.travel; if(d<-1) { if(!A.bay[st.stand]) A.bay[st.stand]=line; return 1e9; } if(d>30) return 1e9;
    if(bayBusy(st.stand,line)) return Math.max(0,d); if(d<9) A.bay[st.stand]=line; return 1e9; }
  /* ほかの時刻表のバスとの間: これから通る所の車体の四角が、相手の車体（まわり 0.3m）に掛かる手前まで。
     向かい合ってすれ違う相手は見ない。お互いに待ち合っていたら、便の番号の小さい方が先に行く */
  const box=(q,o)=>{ o.x=q.x; o.z=q.z; o.fx=q.fx; o.fz=q.fz; return o; }, BA={}, BB={};
  const apart=(a,b,g)=>{ const dx=b.x-a.x, dz=b.z-a.z, c=Math.abs(a.fx*b.fx+a.fz*b.fz), s=Math.abs(a.fx*b.fz-a.fz*b.fx), L=5.22, H=1.24, t=L*c+H*s, u=L*s+H*c;
    return Math.abs(dx*a.fx+dz*a.fz)>L+t+g||Math.abs(dx*a.fz-dz*a.fx)>H+u+g*0.8||Math.abs(dx*b.fx+dz*b.fz)>L+t+g||Math.abs(dx*b.fz-dz*b.fx)>H+u+g*0.8; };
  function clear(line,look){ let best=1e9; line.byBus=null; if(A.act.size+A.ext.length+A.legacy.length<2) return best; const me=line.pose, uv=BusPlaza.UV(me.x,me.z), M=uv[0]>-50&&uv[0]<90&&uv[1]>0&&uv[1]<34?0.05:0.3;   // のりばの横を通る時のすき間は 0.15m ほど（計算ずみの線の上なので触れない）
    for(const o of all()){ if(o===line||Math.abs(o.pose.y-me.y)>2.5||line.dir.x*o.dir.x+line.dir.z*o.dir.z<-0.6) continue; if(Math.hypot(o.pose.x-me.x,o.pose.z-me.z)>13+look) continue;
      const mu=o.byBus===line&&I(line)<I(o); if(!line.deadhead&&line.ign&&A.n<line.ign.get(o)) continue; if(!line.deadhead&&mu&&line.muO===o&&(line.muT||0)>(minD(me.x,me.z)<60||seen(me)?(M<0.1?45:25):12)){ (line.ign||(line.ign=new Map())).set(o,A.n+(M<0.1?30:40)); continue; } box(H.busWheelPose(o.path,o.travel),BB); if(!apart(box(H.busWheelPose(line.path,line.travel),BA),BB,0.02)){ if(!mu&&(BB.x-BA.x)*BA.fx+(BB.z-BA.z)*BA.fz>1){ best=0; line.byBus=o; } continue; }
      const Z=o.pull&&o.travel<o.pull.end?o.pull.S:o.claim; if(Z&&!line.pull&&!Z.some(q=>!apart(BA,q,0.02))) for(let d=0.6;d<look+0.6;d+=1){ if(d-0.6>=best) break; box(H.busWheelPose(line.path,Math.min(line.path.len,line.travel+d)),BA); if(Z.some(q=>Math.hypot(q.x-BA.x,q.z-BA.z)<13&&!apart(BA,q,0.05))){ best=Math.max(0,d-0.6); line.byBus=o; break; } }
      for(let d=0.6;d<look+0.6;d+=d<4?0.6:1.4){ if(d-0.6>=best) break; if(!apart(box(H.busWheelPose(line.path,Math.min(line.path.len,line.travel+d)),BA),BB,mu?0.02:M)){ best=Math.max(0,d-0.6); line.byBus=o; break; } } }
    return best; }
  /* 広場の口のまわりで、曲がる車体（前の角と後ろの内側）が、止まっている街の車に掛かる手前まで。10 秒待っても動かなければ、今までどおり進む */
  function street(line,look){ const me=line.pose; if(!Traffic.ready) return 1e9; const far=Math.hypot(me.x+48,me.z-5)>48; if(far){ const n=line.stops[line.index], q=line.stops[line.index-1]; if(!(n&&n.arc-line.travel<32||q&&line.travel-q.arc<32)) return 1e9; }   // v367: 停留所へ寄る所・出る所でも、止まっている街の車の角に触れない
    const t=S.t; if(!line.deadhead&&line.cIgn>t&&line.cIgn<t+13) return 1e9; let best=1e9, hit=false; const at=!far&&line.v<2&&(line.signals||[]).some(g=>Math.abs((g.stop??g.s)-line.travel)<2.5); if(at) look=Math.max(look,28);   // 停止線で動き出す時は、交差点の先まで見て、中で止まっている車がいる間は出ない
    // v405: この先の車体の置き場所（0.6m おき）は、車ごとに計算し直さず 1 度だけ。止まっている間は前のコマの分をそのまま使う
    let sp=line.stP; if(!sp||sp.path!==line.path||sp.at!==line.travel||sp.t>t||t-sp.t>5) sp=line.stP={path:line.path,at:line.travel,t,A:[]}; const PA=sp.A;
    for(const c of Traffic.cars){ if(!c.type||c.x===undefined||c.v>1.5||Math.abs((c.y||0)-me.y)>2.5||Math.hypot(c.x-me.x,c.z-me.z)>12+look) continue; const L=c.type.l/2, W2=c.type.w/2;
      for(let d=0,k=0;d<look+0.6;d+=0.6,k++){ if(d-0.6>=best) break; const q=PA[k]||(PA[k]=H.busWheelPose(line.path,Math.min(line.path.len,line.travel+d))), dx=c.x-q.x, dz=c.z-q.z, co=Math.abs(q.fx*c.dx+q.fz*c.dz), si=Math.abs(q.fx*c.dz-q.fz*c.dx), g=0.12;
        if(Math.abs(dx*q.fx+dz*q.fz)>5.22+L*co+W2*si+g||Math.abs(dx*q.fz-dz*q.fx)>1.24+L*si+W2*co+g||Math.abs(dx*c.dx+dz*c.dz)>L+5.22*co+1.24*si+g||Math.abs(dx*c.dz-dz*c.dx)>W2+5.22*si+1.24*co+g) continue;
        if(d===0) break; best=Math.max(0,d-0.6); hit=true; break; } }
    if(hit&&at) best=0;
    if(!line.deadhead&&hit&&best<0.7&&line.v<0.2){ if(!(line.cT0<=t&&t-line.cT0<(far?71:11))) line.cT0=t; else if(t-line.cT0>(far?70:10)){ line.cIgn=t+12; line.cT0=undefined; } } else line.cT0=undefined; return best; }
  // 着時刻に合わせた速さ（信号待ちの分を見て 1.2〜1.35 倍。遅すぎて不自然にならないよう 13km/h より下げない）
  function pace(line,stop){ if(stop.exit) return 8; const r=wrap((stop.k===0&&!stop.stand?line.bw.T.dep[0]-24:line.bw.T.arr[stop.k])-now()); if(r<=0) return 11; return Math.max(3.6,(stop.arc-line.travel)/Math.max(4,r-4)*(r>150?1.18:1.35)); }
  const T0=(l,q)=>wrap(l.bw.T.dep[q.k]-now());
  // 停留所に着いた: 発時刻まで停まる（遅れていれば乗り降りの分だけ）
  // 線路を渡る所のすぐ手前に停まっていて、もうすぐ動き出す電車（tramComing は動いている電車だけを見る）と、バスが渡り切る前に着く電車（約 11 秒ぶん）
  // 先頭が渡り口を過ぎても、車体が通り切るまでは待つ
  function tramSoon(p){ for(const l of services){ if(l.kind!=="tram"||l.done||!l.pose||Math.abs(l.pose.y-p.y)>3) continue; const D=Math.hypot(l.pose.x-p.x,l.pose.z-p.z), len=l.model&&l.model.userData&&l.model.userData.len||18;
    if(D<len+8) for(let s=0;s<=len+2;s+=1.5){ const q=pathPt(l.path,Math.max(0,l.travel-s)); if(Math.abs(q.x-p.x)<3.5&&Math.abs(q.z-p.z)<3.5) return true; }
    if(l.v<=1&&(l.dwell>7||now()-(l._still?.[1]??now())>100)) continue; if(l.v<=1&&(l.signals||[]).some(g=>{ const d=(g.stop??g.s)-l.travel; return g.g!=null&&d>-1.5&&d<6&&phaseState(g.g,g.ph,S.t)===2&&phaseState(g.g,g.ph,S.t+9)===2; })) continue; /* v367: 停止線の赤で止まっていて、9 秒先も赤の電車は来ない（交差点の中でバスが待ち続け、車も路面電車も止まっていた） */ /* 線路がふさがって動けない電車を、いつまでも待たない（信号 1 回分は待つ） */ const far=l.v>1?l.v*11+6:16; if(Math.hypot(l.pose.x-p.x,l.pose.z-p.z)>far+30) continue; for(let s=0;s<=far&&l.travel+s<l.path.len;s+=2){ const q=pathPt(l.path,l.travel+s); if(Math.abs(q.x-p.x)<3.5&&Math.abs(q.z-p.z)<3.5) return true; } } return false; }
  const meAt=stop=>{ const b=stop&&stop.pole; return !W.car&&!!b&&Math.hypot(b[0]-W.x,b[1]-W.z)<45; };
  function dwell(line,stop){ const t=now(), T=line.bw.T, k=stop.k, i=line.bw.i; A.log.push([i,k,Math.round(t),T.arr[k],T.dep[k]]); if(A.log.length>400) A.log.splice(0,200); line.late=Math.max(0,wrap(t-T.arr[k]));
    if(stop.term||k===line.bw.n-1){ const nx=sameDay(line)?A.st.link.get(i):undefined; return nx!==undefined?Math.max(18,Math.min(A.st.hold.get(i)||22,wrap(BusTT._.times(nx).dep[0]-t)-12)):A.st.hold.get(i)||22; } const d=wrap(T.dep[k]-t);
    // 時刻表に大きな余りがある区間（天満屋の手前・駅前の手前）は、着きすぎないように前の停留所で待つ
    line.ext=0; const nx=line.stops[line.index+1]; if(nx&&!nx.exit&&!stop.stand&&line.speed){ const r=wrap(T.arr[nx.k]-t); const e=Math.min(240,r-(nx.arc-stop.arc)/4.6-25-(nx.stand?20:0)); if(e>Math.max(d,9)+15){ line.ext=e; return e; } }
    // v363: 時刻表の着と発は同じ分のことが多い。扉が開いてすぐ出てしまわないよう、乗り降りに 15 秒、近くに自分が居る時は 28 秒は停まる
    return Math.max(k===0?20:meAt(stop)?28:15,d); }
  // 終点での扉の後。同じ車両が次の便になる時は true
  function deadhead(line){ if(line.deadhead)return; line.deadhead=true; line.retireFrom=line.travel; line.dest="回送"; line.src.data.dest=line.dest; line.label=line.info.opName+" 回送（推定経路）"; line.doors=0; line.openSide=0; line.greeted=false; sign(line.model,{...line.info,no:""},line.dest); if(sameDay(line))A.prog.set(line.bw.i,Infinity); }
  function turn(line){ const i=line.bw.i, nx=sameDay(line)&&!line.bw.oldSchedule?A.st.link.get(i):undefined;
    if(nx===undefined||A.act.has(nx)||A.prog.get(nx)===Infinity){ if(!line.stops.at(-1).exit&&line.bw.R.exitOK){unlink(line);if(line.stops.at(-1).exit){deadhead(line);line.index++;line.held=0;line.dwell=0;return true;}} return false; }
    if(W.car&&W.car.line===line)return false;
    const D=BusTT._.D, R=pathFor(D.trips[nx][0]), st=R.stops[0], p=H.busWheelPose(line.path,line.travel), q=H.busWheelPose(R.path,st.arc);
    // A linked vehicle may only change timetable at exactly the same physical berth.
    const aligned=st.stand?(Math.hypot(p.x-q.x,p.z-q.z)<=.20&&Math.abs(p.y-q.y)<=.15&&p.fx*q.fx+p.fz*q.fz>=.999?R:null):alignBerth(line,R,st.arc);
    if(!aligned||st.skip){unlink(line); if(line.stops.at(-1).exit){deadhead(line);line.index++;line.held=0;line.dwell=0;return true;} return false;}
    const P=RoadSolid.current();if(P&&RoadSolid.sweep(solidPose(line.path,line.travel),solidPose(aligned.path,st.arc),P)){line.dwell=1;return true;}
    A.act.delete(i); A.prog.set(i,Infinity); setTrip(line,nx);line.path=aligned.path;line.bw.R=aligned; A.act.set(nx,line); A.done.add(nx); const T=line.bw.T; line.index=0; line.travel=line.stops[0].arc; line.v=0; line.acc=0; line.held=0; line.done=false; line.dwell=line.dwellLength=Math.max(12,wrap(T.dep[0]-now())); line.openSide=0; line.requested=false; line.hinted=false; for(const c of line.cars){ c.openSide=undefined; for(const q of c.doors) q.ok=undefined; } sign(line.model,line.info,line.dest); if(st.stand)A.bay[st.stand]=line; H.place(line); A.stat.turn=(A.stat.turn||0)+1; return true; }
  // GTFS in this build has no block_id. Only infer same-operator continuations
  // at the same stop ID. Never reuse an opposite-direction berth by snapping.
  function connectStops(day,st,D){
    const calls=new Map();
    for(const i of day.trips){
      const row=D.trips[i],p=D.pats[row[0]].s,op=D.lines[row[1]][0],T=BusTT._.times(i);
      for(const j of [0,p.length-1]){
        const k=p[j];if(D.stops[k][2])continue;
        const id=op+":"+k;
        if(!calls.has(id))calls.set(id,[]);
        calls.get(id).push({i,start:j===0,t:j?T.arr[j]:T.dep[0]});
      }
    }
    for(const list of calls.values()){
      list.sort((a,b)=>a.t-b.t);
      for(let j=1;j<list.length;j++){
        const a=list[j-1],b=list[j],wait=b.t-a.t;
        if(a.start||!b.start||a.i===b.i||wait<40||wait>720||st.link.has(a.i)||st.from.has(b.i))continue;
        st.link.set(a.i,b.i);st.from.set(b.i,a.i);
      }
    }
  }
  // Keep the old axle positions through the change of duty. Join the next
  // path gradually over 24 m and leave the shared GTFS path untouched.
  function alignBerth(line,R,s){
    const a=H.busWheelPose(line.path,line.travel),b=H.busWheelPose(R.path,s);
    if(Math.abs(a.y-b.y)>.45||Math.hypot(a.x-b.x,a.z-b.z)>4||a.fx*b.fx+a.fz*b.fz<.97||s<9)return null;
    if(Math.hypot(a.x-b.x,a.z-b.z)<.08&&a.fx*b.fx+a.fz*b.fz>.9999)return R;
    const path={...R.path,P:R.path.P.slice(),_i:0};
    if(path.R)path.R=path.R.slice();
    for(let i=0;i<path.n;i++){
      const d=path.C[i]-s;if(d< -13||d>24)continue;
      const p=pathPt(line.path,line.travel+Math.min(0,d)),v=pathTan(line.path,line.travel);
      const u=bound(d/24,0,1),w=1-u*u*(3-2*u);
      for(const [j,x] of [p.x+v.x*Math.max(0,d),p.y,p.z+v.z*Math.max(0,d)].entries())path.P[i*3+j]+=(x-path.P[i*3+j])*w;
      if(path.R)path.R[i*2]=path.R[i*2+1]=NaN;
    }
    const c=H.busWheelPose(path,s);
    return Math.hypot(c.x-a.x,c.z-a.z)<.15&&a.fx*c.fx+a.fz*c.fz>.999?{...R,path}:null;
  }
  // Terminal beyond the model: route toward the operator's corresponding
  // boundary stop. Do not claim to have reached a depot outside the road graph.
  function depotRun(line){
    if(!Traffic.ready||line.returnPlanned||typeof Nav==="undefined")return false;
    line.returnPlanned=true;
    const names={okaden:["岡南営業所","津高営業所妙でん寺前","岡電高屋"],ryobi:["益野西","江崎","備前白石"],chutetsu:["横井小学校前","岡山インター"],uno:["岡電高屋"]}[line.op];
    if(!names)return false;
    const old=line.path,s=line.travel,p=pathPt(old,s),v=pathTan(old,s);
    const distance=q=>Math.hypot(q.x-p.x,q.z-p.z);
    const goals=BusTT.stops.filter(q=>names.includes(q.name)).sort((a,b)=>distance(a)-distance(b));
    if(!goals.length||distance(goals[0])<45)return false;
    const tried=new Set();
    for(const goal of goals){
      if(tried.has(goal.name))continue;
      tried.add(goal.name);
      if(joinDepot(line,old,s,p,v,goal))return true;
    }
    return false;
  }
  function joinDepot(line,old,s,p,v,goal){

    const r=Nav.plan(p.x,p.z,Math.atan2(v.x,v.z),goal.x,goal.z,{mode:"wide",v:6});
    if(!r||!r.ptAt||r.total<35||r.legSL>9||r.legEL>100)return false;
    let start=0;
    for(let d=12;d<=Math.min(32,r.total-5);d+=2){
      const [x,z,y]=r.ptAt(d),dx=x-p.x,dz=z-p.z;
      if(dx*v.x+dz*v.z>10&&Math.abs(dx*v.z-dz*v.x)<4&&Math.abs(y-p.y)<2){start=d;break;}
    }
    if(!start)return false;
    const pts=[],speed=[];
    for(let i=0;i<old.n&&old.C[i]<s-.01;i++){pts.push(Array.from(old.P.subarray(i*3,i*3+3)));speed.push(18);}
    pts.push([p.x,p.y,p.z]);speed.push(14);
    const [x,z,y]=r.ptAt(start),[xx,zz]=r.ptAt(start+2);
    const h=Math.hypot(x-p.x,z-p.z)/3;
    for(let j=1;j<=12;j++){
      const u=j/12,w=1-u;
      const blend=(a,b,c,d)=>w*w*w*a+3*w*w*u*b+3*w*u*u*c+u*u*u*d;
      pts.push([blend(p.x,p.x+h*v.x,x-h*(xx-x)/2,x),p.y+(y-p.y)*u,blend(p.z,p.z+h*v.z,z-h*(zz-z)/2,z)]);speed.push(14);
    }
    for(let d=start+1.5;d<=r.total;d+=1.5){const [x,z,y]=r.ptAt(d);pts.push([x,y,z]);speed.push(28);}
    if(pts.some(p=>!p.every(Number.isFinite)))return false;
    const path=mkPath(pts),end=path.len-2;
    if(end<s+20)return false;
    const a=H.busWheelPose(old,s),b=H.busWheelPose(path,s);
    if(Math.hypot(a.x-b.x,a.z-b.z)>.15||a.fx*b.fx+a.fz*b.fz<.999)return false;
    const sig=(r.sig||[]).filter(g=>g.g>=0&&g.d>start).map(g=>({...g,stop:end+2-r.total+g.d-3}));
    line.path=path;line.speed=speed;line.signals=sig;line.trkX=null;
    line.bw.R={...line.bw.R,path,sig,speed,zone:[],ex:[],key:"return"+line.bw.i};
    line.stops=line.stops.slice(0,line.index+1);line.index=line.stops.length;
    line.stops.push({name:"回送",arc:end,k:line.bw.n,exit:true,noPassenger:true});
    line.dwell=line.v=line.acc=line.held=0;line.pull=null;line.claim=null;
    line.label=line.info.opName+" 回送（"+goal.name+"方面・推定）";
    A.stat.depot=(A.stat.depot||0)+1;return true;
  }
  function ended(line,aboard){
    if(aboard||W.car&&W.car.line===line)return false;
    deadhead(line);
    if(!line.retiring&&depotRun(line))return true;
    line.retiring=true;line.v=line.acc=line.doors=line.dwell=line.openSide=0;
    if(canDrop(line)){drop(line);return true;}
    // Keep geometry and collision active as long as the vehicle can be seen.
    return false;
  }
  function depart(line,stop){ if(stop&&stop.term){deadhead(line);return;} if(stop){ A.dep.push([line.bw.i,stop.k,Math.round(now()),line.bw.T.dep[stop.k],stop.stand||0]); if(A.dep.length>200) A.dep.splice(0,100); } if(line.dest!==undefined&&stop){ const d=BusTT._.destAt(line.bw.i,Math.min(line.bw.n-1,stop.k+1)); if(d&&d!==line.dest){ line.dest=d; sign(line.model,line.info,d); } } }
  // だいたいの距離（通り道を作らずに）: いまの区間の両端の停留所と、その間の点のうち一番近い所
  function coarse(p,T,t){ const st=BusTT.stops, n=p.length; let k=1; while(k<n-1&&t>T.dep[k]) k++; const a=st[p[k-1]],b=st[p[k]]; const d0=T.dep[k-1], f=bound((t-d0)/Math.max(20,T.arr[k]-d0),0,1); return Math.max(0,minD(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f)-Math.min(90,Math.hypot(a.x-b.x,a.z-b.z)*0.3)); }
  function cands(t,force){ const C=[], D=BusTT._.D, PL=inPlaza(); for(const e of A.list){ if(e.t0>t) break; if(e.t1<t||A.act.has(e.i)||A.prog.get(e.i)===Infinity) continue; const f=A.st.from.get(e.i); if(f!==undefined&&(A.act.has(f)||t<BusTT._.times(f).arr.at(-1)+15)) continue;   // 折り返す前の便が走っていれば、その車両が次の便になる
      const T=BusTT._.times(e.i); if(!force&&e.at&&t<e.at&&e.at-t<20) continue; const d=coarse(D.pats[D.trips[e.i][0]].s,T,t); e.at=t+Math.min(15,Math.max(0.5,(d-R_ON)/14)); if(d>=R_ON+120) continue; const r=rank(e,d,t); if(PL&&r>=0&&(d>170||A.act.size>CAP-3)) continue; C.push([r,d,e]); } return C.sort((a,b)=>a[0]-b[0]); }
  /* ---- 毎フレーム ---- */
  function tick(dt){ if(!BusTT.ready) return; A.t-=dt; if(A.t>0) return; A.t=0.4; A.n=(A.n||0)+1; plan(); const t=now();
    for(const l of services) if(l.kind==="bus"&&!l.bw&&l.un===undefined){ adopt(l); if(l.un) within(l); } for(const l of A.ext) if(!l.done&&l.dwell>0){ const k=l.stops[l.index].stand; if(k&&!bayBusy(k,l)) A.bay[k]=l; }
    // 次の停留所までの時間に余りがあって長めに停まっているバスは、後ろがつかえたら出る
    // 次の停留所の停まる所を、手前で決めておく（壁や柵で扉が歩道に出られない所は、前後 8m の中でずらす）
    for(const l of A.act.values()){ const q=l.stops[l.index]; if(!q||q.exit||q.stand||q.fit||l.dwell>0) continue; const d=q.arc-l.travel; if(d>140||d<28) continue; q.fit=true; const e=H.busBoardPoint(l,q,q.arc,q.arc); if(e) q.entry=e; else { const nx=l.stops[l.index+1]; q.entry=H.busBoardPoint(l,q,q.arc-8,Math.min(q.arc+8,nx?nx.arc-12:q.arc+8))||undefined; } break; }
    for(const l of services) if(l.kind==="tram"&&(!l._still||Math.abs(l.travel-l._still[0])>0.5||l.dwell>0||t<l._still[1])) l._still=[l.travel,t];
    for(const l of all()){ const o=l.byBus&&l.byBus.byBus===l&&l.v<0.3&&l.dwell<=0?l.byBus:null; l.muT=o&&o===l.muO?(l.muT||0)+0.4:0; l.muO=o; }   // 見合っている相手と、その長さ
    for(const l of A.act.values()) if(l.ext>0&&l.dwell>4){ const q=l.stops[l.index], left=T0(l,q); if(left<=0||[...A.act.values()].some(o=>o.byBus===l&&o.dwell<=0&&o.v<1)){ const nx=l.stops[l.index+1], early=nx&&nx.stand&&!(nx.k===l.bw.T.arr.length-1&&!A.st.link.has(l.bw.i))?wrap(l.bw.T.arr[nx.k]-t)-(nx.arc-q.arc)/4.6-(nx.k===l.bw.T.arr.length-1?260:120):0; l.dwell=Math.min(l.dwell,Math.max(4,(meAt(q)?28:15)-(l.held||0),left,early)); if(l.dwell<15) l.ext=0; }   // のりばへ早く着きすぎないように（途中の便は 2 分、折り返す便は 4 分ほど前まで。降ろして回送になる便は別）
    }
    for(const line of [...A.act.values(),...A.legacy]){ if(W.car&&W.car.line===line) continue; const d=minD(line.pose.x,line.pose.z); const mine=A.mine&&A.mine.has(line.bw.i)&&!gone(line.bw.i,A.mine.get(line.bw.i).j); if(line.retiring){if(canDrop(line))drop(line);continue;}  if(d>(mine?Math.max(R_OFF,900):R_OFF)&&canDrop(line)){ drop(line); continue; }
      if(line.dwell>0||Math.abs(line.travel-(line.stuckS??-9))>1.5){ line.stuckS=line.travel; line.stuckT=t; } else { const w=Math.max(0,wrap(t-line.stuckT)), q=line.stops[line.index], wait=q&&q.stand&&q.gate-line.travel<45&&q.gate-line.travel>-1; if(line.deadhead&&w>120){if(canDrop(line))drop(line);continue;} if(mine&&w>18) hurry(line,w); if(!(w>(wait?240:mine&&line.stuckS>30?40:90)&&d>70&&!seen(line.pose)||w>210&&d>30&&!seen(line.pose)||w>330&&canDrop(line))) continue; if(!canDrop(line))continue; A.stat.unstick=(A.stat.unstick||0)+1; drop(line); } }   // 見えていない所で 90 秒動けない便は、時刻表の位置から出し直す
    // 近くを通る便を、近い順に
    A.want=typeof WalkNav==="undefined"?null:WalkNav.wantBus();   // ナビで次に乗る便
    waiting(t); call(t);   // 待っている停留所の便を先に
    const C=cands(t,false); let made=0; for(const [r,,e] of C)if(spawn(e,t,r)&&++made>=1) break;
    poles(t); }
  /* 徒歩を始めた時: 岡山駅の近くなら、のりばに居るはずのバスを先に並べる（目の前でもよい） */
  function prime(){ if(!BusTT.ready) return; BusTT.day().st=null; A.day=null; plan(); const t=now(); A.since=t; for(const l of services) if(l.kind==="bus"&&!l.bw&&l.un===undefined) adopt(l); for(const l of A.ext) within(l); for(const l of [...A.act.values(),...A.legacy]){within(l); const st=l.stops[l.index]; if(st?.stand&&l.travel>=st.hold&&l.travel<=st.clear&&!bayBusy(st.stand,l))A.bay[st.stand]=l;} let n=0; for(const [r,,e] of cands(t,true)){ if(n>=CAP+(r<0?OVER:0)) continue; e.force=true; try{ if(spawn(e,t,r)) n++; }finally{ e.force=false; } } return n; }
  // 時刻が飛んだ時（d 秒）: 乗っている便は時刻表ごとずらして続け、ほかは新しい時刻の位置から並べ直す
  function shift(d){ if(!BusTT.ready||Math.abs(d)<5) return; for(const l of [...A.act.values(),...A.legacy]) if(!canDrop(l)){ const T=l.bw.T; l.bw.T={...T,arr:T.arr.map(v=>v+d),dep:T.dep.map(v=>v+d)}; legacy(l); } reset(); prime(); }
  function reset(){ const me=W.car&&W.car.line; for(const l of [...A.act.values(),...A.legacy]) if(l!==me&&canDrop(l)) drop(l); else legacy(l); A.gates=A.gates.filter(g=>!g.l.done); for(const g of A.gates)g.i=I(g.l); for(const k in A.bay)if(A.bay[k].done)delete A.bay[k]; A.t=0; A.mt=undefined; A.mine=null; A.stood=null; A.done=new Set(); A.prog=new Map(); A.since=now(); for(const e of A.list) e.at=0; }
  function live(i){ const l=A.act.get(i); if(!l||l.deadhead||l.retiring||!sameDay(l)) return null; const st=l.stops[l.index]; return {state:l.dwell>0?"stop":"run",i:Math.min(l.index,l.bw.n-1),passed:l.index-1+(l.dwell>0?0:0),x:l.pose.x,z:l.pose.z,hx:l.dir.x,hz:l.dir.z,late:l.late||0}; }
  /* ---- 停留所の標柱: 近くの停留所だけ、歩道の縁の内側に立てる（同じ名前の標柱がもうあれば立てない） ---- */
  const posOf=new Map();
  function stopPos(k){ let r=posOf.get(k); if(r!==undefined) return r; const s=BusTT.stops[k]; if(s.stand){ const p=BusPlaza.pole(s.stand); return r={x:p.x,z:p.z,a:Math.atan2(p.rx,p.rz)},posOf.set(k,r),r; }
    { const b=BusStops.by(s.id); if(b){ r={x:b.x,z:b.z,y:Car.hAt(b.x,b.z,b.y),a:Math.atan2(-b.b[0][3],b.b[0][2]),wx:b.wx,wz:b.wz}; posOf.set(k,r); return r; } }   // v363: 標柱は BusStops の表の位置
    if(!A.first){ A.first=new Map(); const D=BusTT._.D; D.pats.forEach((p,pi)=>p.s.forEach((q,j)=>{ if(!A.first.has(q)) A.first.set(q,[pi,j]); })); }
    const f=A.first.get(k); if(!f){ posOf.set(k,null); return null; } const R=pathFor(f[0]), st=R.stops[f[1]]; if(st.skip){ posOf.set(k,null); return null; } let p=null, t=null, d=0, w=null; const ok=v=>v===0||v===2, K=q=>Car.pedestrianSurface(p.x+t.z*q,p.z-t.x*q);
    // 歩道の縁の内側で、壁や建物の升でない所。無ければ停車位置の前後 9m の中で探す。それでも無い所（歩道の無い道）は道の端
    for(const da of [0,-3,3,-6,6,-9]){ p=pathPt(R.path,Math.max(1+R.lead,st.arc-0.9+da),new THREE.Vector3()); t=pathTan(R.path,Math.max(1+R.lead,st.arc-0.9+da),new THREE.Vector3()); let a=1.9; for(;a<16;a+=0.2) if(K(a)!==1) break; if(a>=16) continue; let e=Math.max(2.1,a+0.3); const lim=e+4; for(;e<lim;e+=0.2) if(ok(K(e))&&ok(K(e+0.25))&&ok(K(e-0.2))) break; if(e<lim){ d=e+0.1; break; } }
    if(!d){ p=pathPt(R.path,st.arc-0.9,new THREE.Vector3()); t=pathTan(R.path,st.arc-0.9,new THREE.Vector3()); d=1.9; for(;d<6;d+=0.2) if(K(d)!==1) break; d=d>=6?2.1:Math.max(1.75,d-0.15);
      const e=H.busBoardPoint({path:R.path,signals:R.sig,stops:[{arc:st.arc}],index:0},{name:s.name,arc:st.arc},st.arc-8,st.arc+8); if(e) w={x:e.x+t.x*1.3,z:e.z+t.z*1.3}; }   // 人が立てる所（乗る所のすぐ前）
    r={x:w?w.x:p.x+t.z*d,z:w?w.z:p.z-t.x*d,a:Math.atan2(-t.z,t.x),lat:d,w:!!w}; r.y=Car.hAt(r.x,r.z,p.y); posOf.set(k,r); return r; }
  function poles(t){ if(BusStops.ready) return;   // v363: どのモードでも StopPoles（app.js）が立てる
    if(!A.poles){ A.poles={g:new THREE.Group(),m:new Map(),at:-9}; H.scene.add(A.poles.g); } const G=A.poles; if(t-G.at<1.5&&t>=G.at) return; G.at=t;
    const near=BusTT.near(W.x,W.z,170).filter(q=>!q.s.stand).slice(0,14), keep=new Set(near.map(q=>q.s.k)); let one=false;
    for(const {s} of near){ if(G.m.has(s.k)||one) continue; one=true; const p=stopPos(s.k); if(!p||H.havePole(s.name,p.x,p.z)){ G.m.set(s.k,null); continue; } const ops=new Set(BusTT.timetable(s.id).map(r=>r.op)), o=H.makePole(s.name,[...ops][0]||"okaden",p); G.g.add(o); G.m.set(s.k,o); }
    for(const [k,o] of G.m) if(!keep.has(k)){ if(o){ G.g.remove(o); o.traverse(m=>{ if(m.userData.own){ m.geometry.dispose(); } if(m.material&&m.material.userData&&m.material.userData.own){ m.material.map&&m.material.map.dispose(); m.material.dispose(); } }); } G.m.delete(k); } }
  function board(id){ const s=BusTT.stops.find(q=>q.id===id); if(!s) return null; const p=stopPos(s.k); if(!p) return null; const x=p.wx??p.x, z=p.wz??p.z, g=Car.hAt(x,z,p.y), y=H.deck(x,z,g+0.2); return {x,y:Number.isFinite(y)?y:g,z}; }
  const due=(i,j)=>!!(A.mine&&A.mine.has(i)&&A.mine.get(i).j===j&&!gone(i,j)); BusTT.bind({clock:()=>S.clock||0,live,board,due});
  return Object.assign(A,{due,held,all,tramSoon,street,tick,prime,reset,shift,gap,clear,pace,dwell,turn,ended,depart,leadIn,basePath,pathFor,spawn,drop,stopPos,now,CAP});
}
