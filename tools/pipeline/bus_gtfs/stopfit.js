/* 街のバス停の標柱と、バスの停まる所を決める（data/bus_stops.json）。画面なしの試験台（徒歩モード）の Walk の囲みの中で動かす。
   1. __stopPos() → /tmp/busw/stoppos.json（調べる場所）  2. python3 -I stopmask.py（描いている路面・歩道の 0.2m 升）  3. __stopFit()  4. __stopRamp(a,b)（系統ごとの寄せ方）  5. __stopSave(出力)
   traffic.json・bus_net.bin・bus_routes.json を作り直したら、これも作り直す */
(()=>{ const fs=__req("fs"), D=BusTT._.D, hyp=Math.hypot, Wd="/tmp/busw", BS=BusStops, HWB=1.245, GAP=0.3;
  const S=globalThis.__sf={};
  /* 停留所の一覧: 時刻表の停留所（のりばを除く）＋ バス運転・宇野の系統だけにある停留所 */
  const norm=s=>s.normalize("NFKC").replace(/[\s（(].*$/,"").replace(/[ヶケ]/g,"ケ").replace(/丁目/g,"丁目").split("・")[0];
  const pat=D.pats.map((p,pi)=>pi), freq=new Map(); for(const t of D.trips) freq.set(t[0],(freq.get(t[0])||0)+1);
  const near=(T,ST,x,z,lo,hi)=>{ let b=null; for(let k=0;k<T.length;k++){ if(ST[k]<lo) continue; if(ST[k]>hi) break; const d=hyp(T[k][0]-x,T[k][2]-z); if(!b||d<b.d) b={d,k}; } return b; };
  globalThis.__stopPos=()=>{ const P=D.stops.map((s,k)=>{ return [s[3],s[4],Car.hAt(s[3],s[4])]; });
    // 系統の線は、なめらかにした後・寄せる前の物（R._base）
    S.ex=[]; for(const R of Bus.routes){ Bus.prep(R); const B=R._base||{path:R.path,arc:R.stops.map(s=>s.arc),pole:R.stops.map(s=>s.pole)}, RP=mkPath(B.path); R.stops.forEach((s,j)=>{ if(s.bay||!s.pole) return; const x=B.pole[j][0], z=B.pole[j][1]; S.ex.push({R,s,j,arc:B.arc[j],RP,x,z}); P.push([x,z,Car.hAt(x,z,pathPt(RP,B.arc[j]).y)]); }); }
    // 高架の下・橋の上: バスの通り道の高さに合わせる
    D.pats.forEach((p,pi)=>{ const q=BusTT._.pathOf(pi); p.s.forEach((k,j)=>{ if(D.stops[k][2]||q.stops[j].d>45) return; const y=BusTT._.ptAt(q,q.stops[j].s).y; if(y!==undefined) P[k][2]=y; }); });
    fs.writeFileSync(Wd+"/stoppos.json",JSON.stringify(P)); return P.length; };
  /* 実際の路面: 1 車道, 2 歩道・島, 0 どちらでもない */
  let M=null,MJ=null,MP=null; const mk=(k,x,z)=>{ if(!M){ MJ=JSON.parse(fs.readFileSync(Wd+"/stopmask.json")); M=fs.readFileSync(Wd+"/stopmask.bin"); MP=JSON.parse(fs.readFileSync(Wd+"/stoppos.json")); if(MJ.count!==MP.length) throw Error("stopmask.py を流し直す（場所の数が違う "+MJ.count+" / "+MP.length+"）"); }
    if(z>359&&z<455){ if(x>808.6&&x<809.9||x>787.2&&x<788.5) return 2; if(x>=809.9&&x<812||x>785&&x<=787.2) return 1; }   // 天満屋バスステーションの乗り場の縁石（app.js buildTenmaya）
    const p=MP[k], i=Math.floor((x-p[0]+MJ.half)/MJ.st), j=Math.floor((z-p[1]+MJ.half)/MJ.st); return i<0||j<0||i>=MJ.n||j>=MJ.n?-1:M[k*MJ.n*MJ.n+j*MJ.n+i]&3; };
  // 物（電柱・木の幹・柵、上屋・ベンチ）が (x,z) から r m 以内にあるか
  const HS={shelter:[2.25,1],bench:[.95,.3],bwa:[.95,.4],bwd:[.95,.4],proc:[3.75,1.1]}, FN=JSON.parse(fs.readFileSync((process.env.REPO||"/home/claude/okayama-sim")+"/data/busstopfurn.json","utf8")).items.map(q=>({k:q[0],x:q[1],z:q[2],c:Math.cos(q[3]),s:Math.sin(q[3])}));
  for(const x of [108,121,140,153]){ let z=-21.2; for(let i=0;i<12;i++) if(Car.kindAt(x,-16-i*.5)===2){ z=-16-i*.5-1.4; break; } FN.push({k:"proc",x,z,c:-1,s:0}); }   // app.js shelters（桃太郎大通りの北側）
  const inF=(q,x,z,r)=>{ const dx=x-q.x,dz=z-q.z,h=HS[q.k]; return Math.max(Math.abs(dx*q.c-dz*q.s)-h[0],Math.abs(dx*q.s+dz*q.c)-h[1])<r; };
  const OB=(k,x,z,r,seat)=>{ mk(k,x,z); const p=MP[k], a=Math.floor((x-r-p[0]+MJ.half)/MJ.st), b=Math.floor((x+r-p[0]+MJ.half)/MJ.st), c=Math.floor((z-r-p[1]+MJ.half)/MJ.st), d=Math.floor((z+r-p[1]+MJ.half)/MJ.st); if(a>=0&&c>=0&&b<MJ.n&&d<MJ.n) for(let j=c;j<=d;j++) for(let i=a;i<=b;i++) if(M[k*MJ.n*MJ.n+j*MJ.n+i]&4) return true;
    for(const q of FN) if(Math.abs(q.x-x)<6&&Math.abs(q.z-z)<6&&!(seat&&(q.k==="shelter"||q.k==="proc"))&&inF(q,x,z,r)) return true; return false; };
  // 上屋・ベンチが、停まるバスの左にちょうど来る所を好む（進む向きのずれ m に応じた点）
  const furn=(b)=>{ let m=6; for(const q of FN){ const dx=q.x-b[0],dz=q.z-b[1]; if(Math.abs(dx)>32||Math.abs(dz)>32) continue; const u=dx*b[2]+dz*b[3], o=dx*b[3]-dz*b[2]; if(o<1.5||o>9||Math.abs(u)>28) continue; m=Math.min(m,Math.max(0,Math.abs(u-1.5)-3.5)*(q.k==="shelter"||q.k==="proc"?0.3:0.12)); } return m<6?m:0; };
  S.OB=OB; S.furn=furn; S.FN=FN;
  S.mk=mk; const K=(x,z)=>busCurbAt(x,z)!==null?2:Car.pedestrianSurface(x,z);
  // バスが乗ってよい所: 描いている車道。描いた物が無い所（構内・橋など）は走行格子が車道か地面で、建物でない所
  const road=(k,x,z)=>{ const m=mk(k,x,z); return m===1||m!==2&&K(x,z)===1; };
  // 線の上の点 (x,z) から左 (lx,lz) へ、車道が切れるまで。始めが車道でない時は 2m まで外へ探す
  function kerb(k,x,z,lx,lz,max=15){ let d=-0.4; while(d<2&&!road(k,x+lx*d,z+lz*d)) d+=0.2; if(d>=2) return null; for(;d<max;d+=0.1) if(!road(k,x+lx*d,z+lz*d)&&!road(k,x+lx*(d+0.3),z+lz*(d+0.3))) return d; return max; }
  const stand=(x,z,y0)=>{ const y=deck(x,z,(y0??Car.hAt(x,z))+0.3); return Number.isFinite(y)&&K(x,z)!==9&&usable(x,z,y)&&WCol.depth(x,z,y,0.24)<=0.004?y:null; };
  S.kerb=kerb; S.stand=stand; S.road=road;
  /* 通る系統ごとの、停留所のあたりの線 */
  S.collect=()=>{ const V=new Map(); D.pats.forEach((p,pi)=>{ const B=BW.basePath(pi); p.s.forEach((k,j)=>{ if(D.stops[k][2]||B.q.stops[j].d>45) return; const s0=B.q.stops[j].s, a=[]; for(let q=0;q<B.T.length;q++) if(B.ST[q]>s0-75&&B.ST[q]<s0+75) a.push(q); (V.get(k)||V.set(k,[]).get(k)).push({pi,j,n:freq.get(pi)||0,T:a.map(q=>B.T[q]),ST:a.map(q=>B.ST[q]-s0)}); }); });
    S.ex.forEach((e,i)=>{ const T=[],ST=[],P=e.RP; for(let s=e.arc-75;s<=e.arc+75;s+=1.25){ if(s<-20||s>P.len+36) continue; const q=pathPt(P,s); T.push([q.x,q.y,q.z]); ST.push(s-e.arc); } e.v={ex:i,n:30,T,ST}; }); return S.V=V; };
  const at=(v,s)=>{ let i=0; while(i<v.ST.length-2&&v.ST[i+1]<s) i++; const t=(s-v.ST[i])/((v.ST[i+1]-v.ST[i])||1), a=v.T[i], b=v.T[i+1], l=hyp(b[0]-a[0],b[2]-a[2])||1; return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,z:a[2]+(b[2]-a[2])*t,hx:(b[0]-a[0])/l,hz:(b[2]-a[2])/l}; };
  const dirAt=(v,s)=>{ const a=at(v,s-4),b=at(v,s+4),l=hyp(b.x-a.x,b.z-a.z)||1; return [(b.x-a.x)/l,(b.z-a.z)/l]; };
  S.at=at; S.dirAt=dirAt;
  /* 前扉の位置を線の上の s にした時の、停まる車体。縁に平行な線を探す */
  const U=[]; for(let u=-9.75;u<=0.76;u+=0.75) U.push(u);
  function berthAt(k,v,s){ if(s<v.ST[0]+13||s>v.ST.at(-1)-6) return null; const [hx,hz]=dirAt(v,s-4), [px,pz]=dirAt(v,s-12), [qx,qz]=dirAt(v,s+3), p=at(v,s), lx=hz, lz=-hx, turn=Math.max(Math.acos(Math.min(1,px*qx+pz*qz)),0);
    // 線が曲がっている所では、直線の枠の始めを実際の線の上から測る
    const D0=U.map(u=>{ const c=at(v,s+u), dx=c.x-p.x, dz=c.z-p.z, o=dx*lx+dz*lz, t=dx*hx+dz*hz; const d=kerb(k,c.x,c.z,lx,lz); return d===null?null:[t,o+d]; }); if(D0.some(d=>!d)) return null;
    let best=null; for(let a=-8;a<=8;a+=1){ const m=Math.tan(a*Math.PI/180); let b=1e9; for(const [t,d] of D0) b=Math.min(b,d-m*t); let sum=0,mx=0; for(const [t,d] of D0){ const g=d-m*t-b; sum+=g; mx=Math.max(mx,g); } const g0=D0.at(-2)[1]-m*D0.at(-2)[0]-b, g1=D0[7][1]-m*D0[7][0]-b, c=sum/D0.length+g0*0.6+g1*0.6+Math.abs(a)*0.02; if(!best||c<best.c) best={c,m,b,mean:sum/D0.length,mx,g0,g1}; }
    const L=hyp(1,best.m), bx=(hx+lx*best.m)/L, bz=(hz+lz*best.m)/L, off=(best.b-(HWB+GAP)*L), dx=p.x+lx*off, dz=p.z+lz*off;   // 前扉の横の、車体の中心線の上の点
    return {...best,b:[dx-bx*BS.DOOR,dz-bz*BS.DOOR,bx,bz],off,turn,y:p.y,door:[dx,dz]}; }
  S.berthAt=berthAt;
  /* 標柱と待つ所: 車体の左の面 + すき間 から外へ。u = 前扉の中心から前へ */
  function poleAt(k,B){ const [cx,cz,hx,hz]=B.b, lx=hz, lz=-hx, fx=cx+hx*BS.DOOR, fz=cz+hz*BS.DOOR, P=(u,o)=>[fx+hx*u+lx*(HWB+GAP+o),fz+hz*u+lz*(HWB+GAP+o)];
    // 標柱が立つ所の縁（この線の外の、車道でなくなる所）
    const edge=u=>{ for(let o=-0.2;o<5;o+=0.1){ const q=P(u,o); if(!road(k,q[0],q[1])) return o; } return null; }; let r=null;
    for(const u of [0.95,1.3,0.75,1.7,-0.9,2.1,-1.3,2.5]){ const e=edge(u); if(e===null||e>1.6) continue; for(const o of [0.45,0.35,0.6,0.8,0.25]){ const q=P(u,e+o), y=Car.hAt(q[0],q[1],B.y); if(road(k,q[0],q[1])||K(q[0],q[1])===9||Math.abs(y-B.y)>1.2||WCol.depth(q[0],q[1],y+0.3,0.1)>0.004||OB(k,q[0],q[1],0.32)) continue; r={x:q[0],z:q[1],y,u,o:e+o,pav:mk(k,q[0],q[1])===2}; break; } if(r) break; }
    let w=null; for(const o of [1.3,1.1,1.6,0.9,2.0]){ for(const u of [-1.6,-2.4,-0.8,-3.2,0.2,1.8,-4.2,2.8]){ const e=edge(u); if(e===null||e>1.6) continue; const q=P(u,e+o); if(r&&hyp(q[0]-r.x,q[1]-r.z)<0.6) continue; const y=stand(q[0],q[1],B.y); if(y===null||Math.abs(y-B.y)>1.2||OB(k,q[0],q[1],0.3,true)) continue; w=[q[0],q[1],mk(k,q[0],q[1])===2]; break; } if(w) break; }
    // 扉の外に立てるか（前・中）
    const door=u=>[0.35,0.5,0.7,0.9].some(o=>{ const q=P(u,o); return stand(q[0],q[1],B.y)!==null&&!OB(k,q[0],q[1],0.22); }); return {pole:r,wait:w,front:door(0),mid:door(-4.72)}; }
  /* 予備 1: 縁のすぐ外が壁の所は、車道の端に標柱を立て、車体をその分だけ離す。予備 2: 縁が無い広い所（駅前・病院の構内）は、線の上に停まり、左のすぐ横に標柱 */
  function spare(k,B,kind){ const [cx,cz,hx,hz]=B.b, lx=hz, lz=-hx, m=kind===1?0.75:0, b=[cx-lx*m,cz-lz*m,hx,hz], fx=b[0]+hx*BS.DOOR, fz=b[1]+hz*BS.DOOR, P=(u,o)=>[fx+hx*u+lx*(HWB+GAP+o),fz+hz*u+lz*(HWB+GAP+o)]; let r=null,w=null;
    for(const u of [0.95,1.3,1.7,-0.9]){ const q=P(u,0.42), y=Car.hAt(q[0],q[1],B.y); if(K(q[0],q[1])===9||WCol.depth(q[0],q[1],y+0.3,0.1)>0.004||OB(k,q[0],q[1],0.32)) continue; r={x:q[0],z:q[1],y,u,o:0.42,pav:mk(k,q[0],q[1])===2}; break; }
    for(const o of kind===1?[0.45,0.3]:[1.1,0.8,0.5]){ for(const u of [-1.6,-2.4,-0.8,-3.2,1.8,-4.2,2.8]){ const q=P(u,o); if(r&&hyp(q[0]-r.x,q[1]-r.z)<0.6) continue; const y=stand(q[0],q[1],B.y); if(y===null||OB(k,q[0],q[1],0.3,true)) continue; w=[q[0],q[1],false]; break; } if(w) break; }
    const door=u=>[0.35,0.5,0.7,0.9].some(o=>{ const q=P(u,o); return stand(q[0],q[1],B.y)!==null&&!OB(k,q[0],q[1],0.22); }); return {b,pole:r,wait:w,front:door(0),mid:door(-4.72),spare:kind}; }
  // ゲームの乗り降りの決まり（busBoardPoint）で、この停車位置のまま前後の扉が使えるか
  const boardOK=(b,v,s)=>{ const T=[]; for(let u=-14;u<=8;u+=2) T.push([b[0]+b[2]*u,at(v,s-BS.DOOR+u).y,b[1]+b[3]*u]); const P=mkPath(T); return busBoardPoint({path:P,signals:[]},{name:"",arc:14+BS.DOOR},14+BS.DOOR,14+BS.DOOR); };
  S.poleAt=poleAt; S.spare=spare; S.boardOK=boardOK;
  /* ほかの系統の通り道・車の車線の点。標柱や舗装が、走るバスや車の中に入らないようにする */
  const CG=S.CG=new Map(), cgPut=(x,z,y,t)=>{ const k=Math.floor(x/6)+","+Math.floor(z/6); (CG.get(k)||CG.set(k,[]).get(k)).push(x,z,y,t); };
  const cgNear=S.cgNear=(x,z,y,r,t)=>{ let d=r; for(let i=Math.floor((x-r)/6);i<=Math.floor((x+r)/6);i++) for(let j=Math.floor((z-r)/6);j<=Math.floor((z+r)/6);j++){ const L=CG.get(i+","+j); if(L) for(let q=0;q<L.length;q+=4) if(L[q+3]===t&&Math.abs(L[q+2]-y)<3) d=Math.min(d,hyp(L[q]-x,L[q+1]-z)); } return d; };
  S.lanes=(all)=>{ CG.clear(); const v=new THREE.Vector3(); for(const g of Traffic.segs) if(g.lane||g.kind!=="u"&&all) for(let s=0;s<=g.P.len;s+=0.8){ pathPt(g.P,s,v); cgPut(v.x,v.z,v.y,1); } D.pats.forEach((p,pi)=>{ if(!freq.get(pi)) return; const T=BW.basePath(pi).T; T.forEach((q,k)=>{ cgPut(q[0],q[2],q[1],0); const n=T[k+1]; if(n) cgPut((q[0]+n[0])/2,(q[2]+n[2])/2,q[1],0); }); }); };
  // 標柱の点の悪さ: 走るバス・車が当たる、標柱の外側（1〜3m 先）がまた車道（道の真ん中の島になる）
  const clash=S.clash=(k,b,q)=>{ const db=cgNear(q.x,q.z,q.y,1.45,0), dc=cgNear(q.x,q.z,q.y,1.15,1); let rd=0; for(let o=0.5;o<=3;o+=0.25) if(road(k,q.x+b[3]*o,q.z-b[2]*o)) rd++; return (db<1.45?7+(1.45-db)*5:0)+(dc<1.15?3+(1.15-dc)*4:0)+(rd>=8?7:rd>=6?3:0); };
  /* まとめ: 同じ名前・同じ向きで 4m 以内の停留所は 1 つの標柱 */
  globalThis.__stopFit=()=>{ const V=S.V||S.collect(), jobs=[], used=new Set(); S.lanes();
    const heads=k=>V.get(k).map(v=>({v,h:dirAt(v,-4)})), groups=[];
    const items=[...V.keys()].map(k=>{ const H=heads(k), C=[]; for(const e of H.sort((a,b)=>b.v.n-a.v.n)){ const c=C.find(c=>c.h[0]*e.h[0]+c.h[1]*e.h[1]>0.8); if(c){ c.n+=e.v.n; c.L.push(e.v); } else C.push({h:e.h,n:e.v.n,L:[e.v]}); } C.sort((a,b)=>b.n-a.n); return C.map((c,ci)=>({k:ci?k+'#'+ci:k,k0:k,ci,mk:k,name:BusTT.stops[k].name,x:D.stops[k][3],z:D.stops[k][4],C:[c],n:c.n})); }).flat();
    // バス運転の系統の停留所: 同じ名前・同じ向き・左側の時刻表の停留所があれば、それを使う
    S.exMap=[]; S.ex.forEach((e,i)=>{ const h=dirAt(e.v,-4), nm=norm(e.s.name); let b=null; for(const it of items){ if(norm(it.name)!==nm) continue; const c=it.C.find(c=>c.h[0]*h[0]+c.h[1]*h[1]>0.75); if(!c) continue; const q=near(e.v.T,e.v.ST,it.x,it.z,-75,75); if(!q||q.d>16) continue; const s=e.v.ST[q.k], op=[...new Set(c.L.map(v=>D.lines[D.trips.find(t=>t[0]===v.pi)?.[1]]?.[0]))].map(o=>["ryobi","okaden","chutetsu"][o]), w=Math.abs(s)+(op.includes(e.R.op)?0:14); if(!b||w<b.w) b={w,it,c,s}; }
      if(b){ S.exMap[i]=b.it.k; e.s0=b.s; b.c.L.push({...e.v,ST:e.v.ST.map(q=>q-b.s)}); } else { const near0=items.find(it=>it.ex&&norm(it.name)===nm&&hyp(it.x-e.x,it.z-e.z)<25&&it.C[0].h[0]*h[0]+it.C[0].h[1]*h[1]>0.8); if(near0){ S.exMap[i]=near0.k; near0.C[0].L.push(e.v); } else { const it={k:"x"+i,mk:D.stops.length+i,ex:true,name:e.s.name,op:e.R.op,x:e.x,z:e.z,C:[{h,n:30,L:[e.v]}],n:30}; items.push(it); S.exMap[i]=it.k; } } });
    for(const it of items.sort((a,b)=>b.n-a.n)){ const g=groups.find(g=>norm(g.name)===norm(it.name)&&g.C[0].h[0]*it.C[0].h[0]+g.C[0].h[1]*it.C[0].h[1]>0.8&&hyp(g.x-it.x,g.z-it.z)<4.5); if(g) g.m.push(it); else groups.push({name:it.name,x:it.x,z:it.z,C:it.C,m:[it]}); }
    S.items=items; S.groups=groups; const placed=[]; const R=S.R=new Map(); let i0=0;
    const wgt=g=>g.m.reduce((a,m)=>a+m.n,0);
    for(const g of groups.sort((a,b)=>wgt(b)-wgt(a))){ const it=g.m[0], res=[]; it.C.forEach((c,ci)=>{ if(ci>0&&c.n<3&&res.length) return; const all=g.m.flatMap(m=>m.C.filter(q=>q.h[0]*c.h[0]+q.h[1]*c.h[1]>0.8).flatMap(q=>q.L)), uniq=[],sk=new Set(); for(const v of all){ const p=at(v,-4), q=Math.round(p.x*2)+","+Math.round(p.z*2); if(!sk.has(q)){ sk.add(q); uniq.push(v); } }
        // 歩道に一番近い線を基準に
        const d0=v=>{ const p=at(v,-4), h=dirAt(v,-4); return kerb(it.mk,p.x,p.z,h[1],-h[0])??99; }; uniq.sort((a,b)=>d0(a)-d0(b)); let best=null;
        for(const v of uniq.slice(0,3)) for(const W of [14,28,33]){ if(best&&best.sc<(W>30?9:6)) break; for(let s=-W;s<=W;s+=0.5){ if(W>30&&Math.abs(s)<=28) continue; const b=berthAt(it.mk,v,s); if(!b) continue; let sc=Math.abs(s)*0.22+b.mean*3+b.g0*3+b.g1*3+b.mx*0.6+furn(b.b)+(b.turn>0.14?(b.turn-0.14)*25:0)+Math.max(0,b.off-2)*0.15; if(Math.max(b.g0,b.g1)>1.3) sc+=12; if(b.off>11) sc+=20; if(b.off<-1.5) sc+=8;
            for(const q of placed){ const dx=b.b[0]-q[0], dz=b.b[1]-q[1]; if(Math.abs(dx)>13||Math.abs(dz)>13||b.b[2]*q[2]+b.b[3]*q[3]<0.8) continue; const u=Math.abs(dx*q[2]+dz*q[3]), w=Math.abs(dx*q[3]-dz*q[2]); if(w<2.6&&u<11.4) sc+=6+(11.4-u)*2.2; }
            if(best&&sc>=best.sc) continue; const P=poleAt(it.mk,b); if(!boardOK(b.b,typeof v0==="undefined"?v:v0,s)) sc+=7; if(!P.pole) sc+=9; else { if(!P.pole.pav) sc+=0.8; if(Math.abs(P.pole.u)>1.35) sc+=0.5; sc+=clash(it.mk,b.b,P.pole); } if(!P.wait) sc+=5; if(!P.mid) sc+=5; if(!P.front) sc+=3; if(!best||sc<best.sc) best={sc,s,...b,...P}; } }
        const v=uniq[0], tryS=(kind,W)=>{ for(let s=0;Math.abs(s)<=W;s=s>0?-s:-s+1){ let b; if(kind===1){ b=berthAt(it.mk,v,s); if(!b||b.off>9||Math.max(b.g0,b.g1)>1.3) continue; } else { if(s<v.ST[0]+11||s>v.ST.at(-1)-2) continue; const c=at(v,s-BS.DOOR), h=dirAt(v,s-BS.DOOR); b={b:[c.x,c.z,h[0],h[1]],y:c.y,mean:0,mx:0,g0:0,g1:0,off:0,turn:0,door:[0,0]}; } const P=spare(it.mk,b,kind); if(!P.pole||!P.mid&&!P.wait) continue; const bk=boardOK(P.b,v,s)?0:7; let sc=clash(it.mk,P.b,P.pole)+bk+(kind===1?9:13)+Math.abs(s)*0.22+(P.wait?0:3)+(P.mid?0:4)+(P.front?0:2); if(!best||sc<best.sc) best={sc,s,...b,...P}; } };
        if(!best||best.sc>9) tryS(1,14); if(!best||best.sc>13) tryS(2,20);
        if(best) res.push({ci,...best}); });
      if(!res.length){ R.set(g,null); continue; } for(const r of res) placed.push(r.b); R.set(g,res); }
    const L=[...R.values()]; return {groups:groups.length,none:L.filter(r=>!r).length,ex:items.filter(i=>i.ex).length,multi:L.filter(r=>r&&r.length>1).length,noPole:L.filter(r=>r&&!r[0].pole).length,noMid:L.filter(r=>r&&!r[0].mid).length,noFront:L.filter(r=>r&&!r[0].front).length,far:L.filter(r=>r&&Math.abs(r[0].s)>10).length,bad:L.filter(r=>r&&r[0].sc>6).length}; };
  /* 停留所ごとの結果（id → r）。id は時刻表の停留所の番号。同じ番号を両方向の便が使っている所は、少ない方の向きを「番号#1」などに分ける */
  S.idOf=k=>typeof k==="number"?D.stops[k][0]:/^x/.test(k)?"r:"+k.slice(1):D.stops[+k.split("#")[0]][0]+"#"+k.split("#")[1];
  S.fit=()=>{ const m=new Map(); for(const [g,r] of S.R) if(r) for(const it of g.m) m.set(it.k,r[0]); return m; };
  const keyOf=v=>{ for(const it of S.items) if(it.C[0].L.includes(v)) return it.k; return null; };
  /* 寄せ方: 車体の角が歩道に乗らない範囲で、なるべくゆるく。前後の停留所にはかからない */
  const PT=[[5.2,1.2],[5.2,-1.2],[2.6,1.2],[0,1.2],[0,-1.2],[-2.75,1.2],[-5.2,1.2],[-5.2,-1.2]];
  function sweep(k,T,ST,a,b){ let bad=0; const n=T.length; let i=0,j=0; const pt=(s,q)=>{ while(q<n-2&&ST[q+1]<s) q++; while(q>0&&ST[q]>s) q--; const t=(s-ST[q])/((ST[q+1]-ST[q])||1); return [q,T[q][0]+(T[q+1][0]-T[q][0])*t,T[q][2]+(T[q+1][2]-T[q][2])*t]; };
    for(let s=Math.max(a,ST[0]+3);s<=Math.min(b,ST[n-1]-3);s+=1.1){ const f=pt(s+2.55,i), r=pt(s-2.75,j); i=f[0]; j=r[0]; let hx=f[1]-r[1],hz=f[2]-r[2]; const l=hyp(hx,hz)||1; hx/=l; hz/=l; const cx=r[1]+hx*2.75,cz=r[2]+hz*2.75; for(const [u,w] of PT){ const x=cx+hx*u+hz*w,z=cz+hz*u-hx*w, m=mk(k,x,z); if(m===2) bad+=1; else if(m!==1&&K(x,z)===9) bad+=1.5; } } return bad; }
  S.sweep=sweep;
  S.ramps=new Map(); S.st={n:0,bad:0,short:0,skip:0};
  // v = 系統の線、r = 停車位置、lo・hi = 前後の停留所の停車位置まで（m）
  S.ramp=(mkk,v,r,lo,hi)=>{ const kk=[mkk,v.T.length,v.ST[0].toFixed(1),Math.round(lo),Math.round(hi),...[8,.3,.5,.7].map(f=>{ const p=v.T[Math.min(v.T.length-1,Math.floor(v.T.length*(f>1?0.1:f)))]; return p[0].toFixed(1)+p[2].toFixed(1); }),r.b[0].toFixed(1)].join(); let o=S.ramps.get(kk); if(o) return o;
    const s0=(()=>{ let b=0,bd=1e9; v.T.forEach((p,i)=>{ const d=Math.abs((p[0]-r.b[0])*r.b[2]+(p[2]-r.b[1])*r.b[3])+Math.abs(v.ST[i]+4.6-r.s)*0.05; if(d<bd){ bd=d; b=i; } }); return v.ST[b]; })(), p=at(v,s0), lat=(p.x-r.b[0])*r.b[3]-(p.z-r.b[1])*r.b[2], w=BS.want(Math.abs(lat)), base=[sweep(mkk,v.T,v.ST,s0-70,s0-4),sweep(mkk,v.T,v.ST,s0+4,s0+70)];
    const pickBest=(io)=>{ let best=null; const lim=(io?hi:lo)-9; BS.RAMP.forEach((L,i)=>{ if(i&&L>lim&&lim<900) return; const T=v.T.slice(), c=BS.pull(T,v.ST,r.b,s0,io?8:L,io?L:8); if(c<0) return; const bad=Math.max(0,(io?sweep(mkk,T,v.ST,s0+4,s0+70):sweep(mkk,T,v.ST,s0-70,s0-4))-base[io]), q=L/w, sc=bad*0.8+(q<1?Math.pow(1/q-1,1.3)*4:Math.log(q)*2); if(!best||sc<best.sc) best={i,sc,bad,q}; }); return best; };
    const a=pickBest(0), b=pickBest(1); o=a&&b?{ri:a.i,ro:b.i,lat,s0,bad:a.bad+b.bad,q:Math.min(a.q,b.q)}:null; S.ramps.set(kk,o); return o; };
  globalThis.__stopRamp=()=>{ const F=S.fit(), of=new Map(); for(const it of S.items) for(const v of it.C[0].L) of.set(v,it); S.pat=D.pats.map(()=>[]); S.keyPJ=D.pats.map(()=>[]); const st=S.st={n:0,bad:0,short:0,skip:0,worst:[]};
    const by=D.pats.map(()=>[]); for(const L of S.V.values()) for(const v of L) by[v.pi][v.j]=v; const sB=(v,r)=>{ let b=0,bd=1e9; v.T.forEach((p,i)=>{ const d=Math.abs((p[0]-r.b[0])*r.b[2]+(p[2]-r.b[1])*r.b[3])+Math.abs(v.ST[i]+4.6-r.s)*0.05; if(d<bd){ bd=d; b=i; } }); return v.ST[b]; };
    D.pats.forEach((p,pi)=>{ const Q=BW.basePath(pi).q.stops, C=p.s.map((k,j)=>{ const v=by[pi][j]; if(!v) return Q[j].stand?{c:Q[j].s-4.6}:null; const it=of.get(v), r=F.get(it.k); S.keyPJ[pi][j]=it; return {v,it,r,c:Q[j].s+sB(v,r)}; }); p.s.forEach((k,j)=>{ const e=C[j]; if(!e||!e.v){ S.pat[pi][j]="---"; if(!D.stops[k][2]) st.skip++; return; } const pr=C.slice(0,j).reverse().find(q=>q), nx=C.slice(j+1).find(q=>q), o=S.ramp(e.it.mk,e.v,e.r,pr?Math.max(18,e.c-pr.c):999,nx?Math.max(18,nx.c-e.c):999); st.n++; if(!o){ S.pat[pi][j]="---"; st.skip++; st.worst.push([999,e.it.k,e.it.name,pi,j]); return; } S.pat[pi][j]="0"+o.ri.toString(36)+o.ro.toString(36); if(o.bad>2){ st.bad++; st.worst.push([+o.bad.toFixed(1),e.it.k,e.it.name,pi,j,+o.lat.toFixed(1),o.ri,o.ro]); } if(o.q<0.55) st.short++; }); });
    S.routes={}; S.ex.forEach((e,i)=>{ const it=S.items.find(q=>q.k===S.exMap[i]), r=F.get(it.k), o=S.ramp(it.mk===undefined?0:it.mk,e.v,{...r,s:r.s+(e.s0||0)},999,999), j=e.R.stops.indexOf(e.s); if(!o){ st.worst.push([998,it.k,it.name,e.R.key,j]); return; } if(o.bad>2) st.worst.push([+o.bad.toFixed(1),it.k,it.name,e.R.key,j,+o.lat.toFixed(1),o.ri,o.ro]); (S.routes[e.R.key]||(S.routes[e.R.key]=[])).push([j,S.idOf(it.k),o.ri,o.ro,e.s.name,Math.round(o.s0*100)/100]); });
    const seen=new Set(); st.worst=st.worst.sort((a,b)=>b[0]-a[0]).filter(w=>{ const k=w[1]+"|"+w[5]; if(seen.has(k)) return false; seen.add(k); return true; }); return st; };
  /* 寄せる途中で歩道に乗る停留所は、前後にずらして選び直す */
  globalThis.__stopRefine=()=>{ const bad=new Map(), st=S.st; for(const w of st.worst) if(w[0]>4) bad.set(w[1],Math.max(bad.get(w[1])||0,w[0])); let n=0, fixed=0; for(const [g,res] of S.R){ if(!res||!g.m.some(m=>bad.has(m.k))) continue; n++; const it=g.m[0], r0=res[0], vs=[],sk=new Set(); for(const v of g.m.flatMap(m=>m.C[0].L)){ const p=at(v,-4),q=at(v,-40),e=at(v,40), k=[p.x,p.z,q.x,q.z,e.x,e.z].map(a=>Math.round(a)).join(); if(!sk.has(k)){ sk.add(k); vs.push(v); } } vs.sort((a,b)=>b.n-a.n); const V6=vs.slice(0,6);
        const cost=r=>{ let c=0; for(const v of V6){ const o=S.ramp(it.mk,v,r,999,999); c+=o?Math.min(20,o.bad*0.5)+(o.q<0.55?1.5:0):25; } return c/V6.length; }; let best={r:r0,c:r0.sc+cost(r0)}; const c0=best.c; const v0=vs.find(v=>{ const p=at(v,r0.s-4.6); return hyp(p.x-r0.b[0],p.z-r0.b[1])<14; })||vs[0];
        const others=[...S.R].filter(([h,q])=>h!==g&&q&&hyp(q[0].b[0]-r0.b[0],q[0].b[1]-r0.b[1])<60).map(([,q])=>q[0].b);
        for(let s=-28;s<=28;s+=1.5){ { const b=berthAt(it.mk,v0,s); if(!b||b.off>12) continue; let sc=Math.abs(s)*0.22+b.mean*3+b.g0*3+b.g1*3+b.mx*0.6+furn(b.b)+(b.turn>0.14?(b.turn-0.14)*25:0)+Math.max(0,b.off-2)*0.15; if(Math.max(b.g0,b.g1)>1.3) sc+=12; for(const q of others){ const dx=b.b[0]-q[0],dz=b.b[1]-q[1]; if(b.b[2]*q[2]+b.b[3]*q[3]<0.8) continue; const u=Math.abs(dx*q[2]+dz*q[3]),w=Math.abs(dx*q[3]-dz*q[2]); if(w<2.6&&u<11.4) sc+=6+(11.4-u)*2.2; } if(sc>=best.c) continue; const P=poleAt(it.mk,b); if(!boardOK(b.b,typeof v0==="undefined"?v:v0,s)) sc+=7; if(!P.pole) sc+=9; else sc+=(P.pole.pav?0:0.8)+clash(it.mk,b.b,P.pole); if(!P.wait) sc+=5; if(!P.mid) sc+=5; if(!P.front) sc+=3; if(sc>=best.c) continue; const r={sc,s,...b,...P,ci:0}; const c=sc+cost(r); if(c<best.c) best={r,c}; } }
        if(best.r!==r0){ res[0]=best.r; fixed++; } } return {n,fixed}; };
  /* 歩道が描かれていないのりばに敷く、縁石つきの舗装 [種類, 前後の始め, 終わり, 幅]。種類 1 = 歩道だけ、2 = 車道も無い（病院・駅前の構内）。歩道がある所は 0 */
  function pave(k,b){ const [cx,cz,hx,hz]=b, P=(u,o)=>[cx+hx*u+hz*o,cz+hz*u-hx*o]; let pv=0,n=0,rd=0,m=0; for(let u=-5;u<=5.6;u+=0.5){ n++; if([1.7,2.1,2.5].some(o=>mk(k,...P(u,o))===2)) pv++; for(const o of [-1,0,1]){ m++; if(mk(k,...P(u,o))===1) rd++; } } if(pv/n>=0.5) return 0;
    const free=(u,w)=>{ for(let o=1.7;o<=1.55+w;o+=0.3){ const q=P(u,o), y=Car.hAt(q[0],q[1]); if(K(q[0],q[1])===9||WCol.depth(q[0],q[1],y+0.3,0.05)>0.004) return false; } return true; }; let best=null;
    for(const w of [2.6,2.2,1.8,1.4,1.0,0.7]){ let a=0,z=0; if(!free(0,w)&&!free(3,w)) continue; const c=free(3,w)?3:0; a=z=c; while(a>-7&&free(a-0.5,w)) a-=0.5; while(z<7&&free(z+0.5,w)) z+=0.5; const sc=(z-a)*Math.min(w,1.8); if(!best||sc>best.sc+1) best={sc,a,z,w}; } return best?[rd/m<0.5?2:1,best.a,best.z,best.w]:0; }
  S.pave=pave;
  /* 同じ場所に 2 本ある停留所で、舗装が半分以上重なる時は 1 枚だけ敷く（同じ高さの面が 2 枚あるとちらつく） */
  const onePad=S.onePad=(L)=>{ const IN=1.545, off=[]; for(let j=0;j<L.length;j++){ const q=L[j]; if(!q[10]) continue; const [cx,cz,hx,hz]=q[6][0], [,a,z,w]=q[10]; let n=0,m=0; for(let u=a+0.25;u<z;u+=0.5) for(let o=IN+0.2;o<IN+w;o+=0.4){ n++; const x=cx+hx*u+hz*o, y=cz+hz*u-hx*o; if(L.some((p,i)=>{ if(i>=j||!p[10]||Math.hypot(p[3]-q[3],p[4]-q[4])>20) return false; const [px,pz,dx,dz]=p[6][0],U=(x-px)*dx+(y-pz)*dz,O=(x-px)*dz-(y-pz)*dx; return U>p[10][1]&&U<p[10][2]&&O>IN&&O<IN+p[10][3]; })) m++; } if(m>n*0.35){ q[10]=0; off.push(q[0]); } } return off; };
  /* 0 段目（__stopPos の前。試験台を立て直してから 1 へ）: 通り道が停留所から 45m より離れている系統（岡山理科大学の回り方の違う便など）は、その系統の道の左側に
     別の停留所「番号#f」を立てる。100m より離れている時は、道の合わせ違いなので、停まらない停留所として pats の x に入れる（案内に出さない） */
  globalThis.__farStops=(out)=>{ const f=out+"/bus_tt.json", tt=JSON.parse(fs.readFileSync(f)), log=[], add=[]; D.pats.forEach((p,pi)=>{ const Q=BusTT._.pathOf(pi); p.s.forEach((k,j)=>{ const q=Q.stops[j]; if(D.stops[k][2]||q.d<=45) return; if(q.d>100){ (tt.pats[pi].x=tt.pats[pi].x||[]).push(j); log.push([pi,j,D.stops[k][0],Math.round(q.d),"x"]); return; }
    const a=BusTT._.ptAt(Q,Math.max(0,q.s-4)), b=BusTT._.ptAt(Q,Math.min(Q.len,q.s+4)), l=hyp(b.x-a.x,b.z-a.z)||1, x=Math.round(((a.x+b.x)/2+(b.z-a.z)/l*2.8)*100)/100, z=Math.round(((a.z+b.z)/2-(b.x-a.x)/l*2.8)*100)/100; let e=add.find(e=>e.k===k&&hyp(e.x-x,e.z-z)<12); if(!e){ e={k,x,z,q:tt.stops.length}; add.push(e); tt.stops.push([D.stops[k][0]+"#f"+(add.filter(q=>q.k===k).length>1?add.filter(q=>q.k===k).length:""),D.stops[k][1],0,x,z]); } tt.pats[pi].s[j]=e.q; log.push([pi,j,tt.stops[e.q][0],Math.round(q.d)]); }); }); fs.writeFileSync(f,JSON.stringify(tt)); return JSON.stringify(log); };
  /* 始発の停留所へ入る手前の道。車の流れを読まない設定（軽さ 4）で使う */
  const leads=S.leads=()=>{ const L=[],ix=new Map(),of=D.pats.map((p,pi)=>{ const Q=BusTT._.pathOf(pi); if(Q.stops[0].stand) return -1; const l=BW.leadIn(Q); if(!l) return -1; let x=0,y=0,z=0; const P=[]; for(const a of l.P){ const X=Math.round(a[0]*10),Y=Math.round(a[1]*10),Z=Math.round(a[2]*10); P.push(X-x,Y-y,Z-z); x=X;y=Y;z=Z; } const o=[Math.round(l.len*10)/10,P,l.sig.map(q=>[Math.round(q.b*10)/10,q.g,q.ph])], t=JSON.stringify(o); let k=ix.get(t); if(k===undefined){ k=L.length; ix.set(t,k); L.push(o); } return k; }); return {of,L}; };
  /* 書き出し: data/bus_stops.json と、向きで分けた停留所を足した data/bus_tt.json */
  globalThis.__stopSave=(out)=>{ const F=S.fit(), r2=v=>Math.round(v*100)/100, r5=v=>Math.round(v*1e5)/1e5, L=[]; const op=new Map(); for(const t of D.trips) for(const k of D.pats[t[0]].s){ if(!op.has(k)) op.set(k,["ryobi","okaden","chutetsu"][D.lines[t[1]][0]]); }
    for(const it of S.items){ const r=F.get(it.k), p=r.pole, w=r.wait||[p.x,p.z]; L.push([S.idOf(it.k),it.name,it.op||op.get(it.k0)||"okaden",r2(p.x),r2(p.z),r2(p.y),[[r2(r.b[0]),r2(r.b[1]),r5(r.b[2]),r5(r.b[3])]],r2(w[0]),r2(w[1]),r.spare||0,pave(it.mk,r.b)]); }
    onePad(L);
    const tt=JSON.parse(fs.readFileSync(out+"/bus_tt.json")), add=new Map(); if(tt.pats.length!==D.pats.length) throw Error("bus_tt.json が違う版");
    D.pats.forEach((p,pi)=>p.s.forEach((k,j)=>{ const it=S.keyPJ[pi][j]; if(!it||it.k===k) return; const id=S.idOf(it.k); let q=add.get(id); if(q===undefined){ const s=D.stops[k]; q=tt.stops.length; add.set(id,q); tt.stops.push([id,s[1],0,s[3],s[4]]); } tt.pats[pi].s[j]=q; }));
    fs.writeFileSync(out+"/bus_tt.json",JSON.stringify(tt)); const J={v:1,note:"街のバス停の標柱と停車位置。tools/pipeline/bus_gtfs/stopfit.js が作る。stops: [番号, 名前, 会社, 標柱x, z, 高さ, [[停車した車体の中心x, z, 向きx, 向きz]], 待つ所x, z, 縁の無い所 1・2, 敷く舗装 [種類, 前後の始め, 終わり, 幅]]。pat: 系統ごとに停留所 1 つ 3 文字（停車位置の番号、入る・出る長さの番号）。lead: 始発へ入る手前の道。停留所の位置のもと: 各社 GTFS（CC BY 4.0）と OpenStreetMap（ODbL）",ver:D.traffic+"|"+D.net.n,stops:L,pat:S.pat.map(a=>a.join("")),routes:S.routes,lead:leads()}; const t=JSON.stringify(J); fs.writeFileSync(out+"/bus_stops.json",t); return {stops:L.length,split:add.size,bytes:t.length}; };
  /* 仕上げ（__stopSave の後、試験台を立て直して stopfit.js を読み直してから）: 寄せた後の本当の通り道で、走るバスと車が標柱・待つ所・舗装に当たらないようにする。
     標柱と待つ所は停車位置を変えずに近くの空いた所へ動かし、舗装は当たらない長さまで切る（4m 未満になるなら敷かない） */
  globalThis.__stopClear=(out)=>{ const f=out+"/bus_stops.json", J=JSON.parse(fs.readFileSync(f,"utf8")), r2=v=>Math.round(v*100)/100, log=[]; S.lanes(true); for(const [k,L] of CG){ const o=[]; for(let q=0;q<L.length;q+=4) if(L[q+3]===1) o.push(L[q],L[q+1],L[q+2],1); CG.set(k,o); }
    const fr=new Set(D.trips.map(t=>t[0])); for(const pi of fr){ const P=BW.pathFor(pi).path; for(let k=0;k<P.n;k++){ cgPut(P.P[k*3],P.P[k*3+2],P.P[k*3+1],0); if(k+1<P.n) cgPut((P.P[k*3]+P.P[k*3+3])/2,(P.P[k*3+2]+P.P[k*3+5])/2,P.P[k*3+1],0); } } for(const R of Bus.routes){ Bus.prep(R); R.path.forEach(q=>cgPut(q[0],q[2],q[1],0)); }
    const idx=new Map(D.stops.map((s,k)=>[s[0],k])), foot=(x,z,y,r)=>{ const q=stand(x,z,y); return q!==null&&Math.abs(q-y)<1&&WCol.depth(x,z,q+0.3,r)<0.004; }, inFn=(x,z,r)=>FN.some(q=>Math.abs(q.x-x)<6&&Math.abs(q.z-z)<6&&inF(q,x,z,r));
    const bad=(x,z,y)=>{ const b=cgNear(x,z,y,1.45,0), c=cgNear(x,z,y,1.15,1); return (b<1.45?6+(1.45-b)*8:0)+(c<1.15?2+(1.15-c)*5:0); }; let moved=0, cut=0, off=0;
    for(const s of J.stops){ const [cx,cz,hx,hz]=s[6][0], P=(u,o)=>[cx+hx*u+hz*o,cz+hz*u-hx*o], y=s[5], u0=(s[3]-cx)*hx+(s[4]-cz)*hz, o0=(s[3]-cx)*hz-(s[4]-cz)*hx, b0=bad(s[3],s[4],y); let px=s[3], pz=s[4];
      if(b0>0){ let best={c:b0}; for(let u=-7;u<=8.4;u+=0.35) for(let o=1.75;o<=5;o+=0.2){ const [x,z]=P(u,o), pen=Math.abs(u-5.5)*0.18+Math.max(0,o-2)*0.7+(u>4.05&&u<5.25||u>-0.75&&u<0.55?2:0); if(pen>=best.c) continue; const c=pen+bad(x,z,y)+(K(x,z)===1?0.6:0); if(c>=best.c||!foot(x,z,y,0.12)||inFn(x,z,0.32)||J.stops.some(q=>q!==s&&hyp(q[3]-x,q[4]-z)<1.2)) continue; best={c,x,z}; }
        if(best.x!==undefined&&best.c<b0-1){ px=best.x; pz=best.z; s[3]=r2(px); s[4]=r2(pz); s[5]=r2(Car.hAt(px,pz,y)); moved++; } const b1=bad(s[3],s[4],y); if(b1>0) log.push([s[0],s[1],"bus",r2(cgNear(s[3],s[4],y,1.45,0)),"car",r2(cgNear(s[3],s[4],y,1.15,1))].join(" ")); }
      { const w0=bad(s[7],s[8],y)+(hyp(s[7]-px,s[8]-pz)>7?3:0)+(hyp(s[7]-px,s[8]-pz)<0.55?3:0); if(w0>0){ let best={c:w0}; for(let u=-7;u<=8.4;u+=0.35) for(let o=1.9;o<=5;o+=0.2){ const [x,z]=P(u,o), d=hyp(x-px,z-pz); if(d<0.6||d>6) continue; const c=Math.abs(d-1.6)*0.15+Math.max(0,o-2.8)*0.5+bad(x,z,y)+(K(x,z)===1?0.4:0); if(c>=best.c||!foot(x,z,y,0.24)||inFn(x,z,0.3)) continue; best={c,x,z}; } if(best.x!==undefined&&best.c<w0-0.8){ s[7]=r2(best.x); s[8]=r2(best.z); } } }
      if(s[10]){ const [kind,a,z,w]=s[10], n=[]; for(let u=a;u<=z+1e-6;u+=0.5){ let ok=true; for(let o=1.75;o<=1.545+w;o+=0.45){ const [x,q]=P(u,o); if(cgNear(x,q,y,1.25,0)<1.25&&!(o<2&&cgNear(x,q,y,1.0,0)>=1.0&&o<1.8)||cgNear(x,q,y,0.95,1)<0.95){ ok=false; break; } } n.push(ok); }
        let bi=-1,bl=0; for(let i=0;i<n.length;i++){ if(!n[i]) continue; let j=i; while(j+1<n.length&&n[j+1]) j++; const L=j-i; if(L>bl){ bl=L; bi=i; } i=j; } if(bl*0.5<4){ s[10]=0; off++; } else if(bl<n.length-1){ s[10]=[kind,r2(a+bi*0.5),r2(a+(bi+bl)*0.5),w]; cut++; } } }
    // 本当に停まる所が標柱から 8m 以上離れている便は、その停留所の案内に出さない（pats の x）
    { const g=out+"/bus_tt.json", tt=JSON.parse(fs.readFileSync(g)), by=new Map(J.stops.map(s=>[s[0],s])); for(const pi of fr){ const R=BW.pathFor(pi); D.pats[pi].s.forEach((k,j)=>{ const s=by.get(D.stops[k][0]), o=R.stops[j]; if(!s||o.stand||o.skip||(tt.pats[pi].x||[]).includes(j)) return; const q=pathPt(R.path,o.arc); if(hyp(q.x-s[3],q.z-s[4])>8){ (tt.pats[pi].x=tt.pats[pi].x||[]).push(j); log.push("案内に出さない "+pi+":"+j+" "+s[0]+s[1]+" "+r2(hyp(q.x-s[3],q.z-s[4]))+"m"); } }); } fs.writeFileSync(g,JSON.stringify(tt)); }
    fs.writeFileSync(f,JSON.stringify(J)); return "moved "+moved+" 舗装 切った "+cut+" やめた "+off+" 残り "+log.length+"\n"+log.join("\n"); };
  /* 停まったバスの扉の真ん前に来たベンチを、歩道に沿って一番近い空きへずらす（data/busstopfurn.json を書き直す）。__stopFit の後に */
  globalThis.__stopFurn=(out)=>{ const f=out+"/busstopfurn.json", J=JSON.parse(fs.readFileSync(f,"utf8")), log=[]; const lanes=(q,b)=>{ for(const [u0,u1] of [[3.9,5.3],[-0.9,0.7]]) for(let u=u0;u<=u1;u+=0.2) for(const o of [1.7,2,2.3,2.6]) if(inF(q,b[0]+b[2]*u+b[3]*o,b[1]+b[3]*u-b[2]*o,0.1)) return true; return false; };
    const B=S.items.filter(i=>S.R).map(i=>S.fit().get(i.k)).filter(Boolean); J.items.forEach((it,n)=>{ if(it[0]==="shelter") return; const q=FN[n], hit=B.filter(r=>Math.hypot(r.b[0]-q.x,r.b[1]-q.z)<14&&lanes(q,r.b)); if(!hit.length) return; const b=hit[0].b, k=S.items.find(i=>S.fit().get(i.k)===hit[0]).mk, x0=q.x, z0=q.z; q.x=1e6;   // 自分は数えない
      const ds=[]; for(let d=0.5;d<=9;d+=0.25) ds.push(d,-d); let ok=null; for(const d of ds){ const x=x0+b[2]*d, z=z0+b[3]*d, t={...q,x,z}; if(B.some(r=>Math.hypot(r.b[0]-x,r.b[1]-z)<14&&(lanes(t,r.b)||inF(t,r.pole.x,r.pole.z,0.35)))) continue; let bad=false; for(const u of [-0.9,-0.45,0,0.45,0.9]) for(const w of [-0.25,0.25]){ const px=x+q.c*u+q.s*w, pz=z-q.s*u+q.c*w; if(mk(k,px,pz)!==2||OB(k,px,pz,0.15)||Math.abs(Car.hAt(px,pz,it[4])-it[4])>0.3) bad=true; } if(!bad){ ok=[x,z,d]; break; } }
      q.x=ok?ok[0]:x0; q.z=ok?ok[1]:z0; log.push([it[5],it[0],ok?ok[2]:"動かせない"]); if(ok){ it[1]=Math.round(ok[0]*100)/100; it[2]=Math.round(ok[1]*100)/100; } });
    fs.writeFileSync(f,JSON.stringify(J).replace(/\],\[/g,"],\n[")); return JSON.stringify(log); };
  return "ok"; })()
