/* 徒歩・「岡山で生活」で、電車・バス・車に挟まって動けなくならないようにする係（2026-12-26 本人の依頼）。
   app.js の Walk の中から WalkFree({...}) で作る。3 つの役目:
   1. めり込みの深さ（bodyDepth / obsDepth）: 乗り物の車体に入る動きは止めるが、もう重なっている時に外へ出る（浅くなる）動きは止めない
   2. 押し出し（tick）: 乗り物がかぶさって来たら、車体の横へよける。壁・柵・線路へ降りる段の向こうへは押さない。車内で扉が閉まったら内側へ寄せる
   3. 助け出し: 歩こうとしているのに進めない時、本当に出られない所かを周りを調べて確かめ、出られない時だけ近くの歩ける所へ出す。
      壁に向かって歩いているだけ・立っているだけ・乗っている時は何もしない。出す先は「壁や改札を通らずに行ける所」→「少し前に自分で歩いた所」→「すぐ近くの開けた所」の順 */
function WalkFree(H){
  const {W,services,R_BODY,R_IN,Obs,toLocal,inDoor,doorOpen,trainDist,toast}=H;
  const PAD=0.18, GAP=0.02;          // 車体の外 18cm までは入れない（vehicleAt と同じ）。よける時は、さらに 2cm 離す
  const st={on:true,noVeh:false,near:null,sq:0,anchor:null,t:0,cool:0,trail:[],stat:{push:0,out:0,free:0,inside:0},last:null};
  const skipObs=o=>o.ped||o.walkService||o.danger;   // danger = 近づく列車の前に置く、車のための見えない印。人は止めない
  const alive=l=>!(l.done||l.busDetached||l.model.userData.walkBusPending||!l.model.visible);
  const lines=()=>st.near||services;
  // 編成の途中のすき間（連接部・車両の間）にも入れないよう、つながっている側は少し長く見る
  const zHi=c=>c.len/2+0.05+(c.gangMax?Math.min(c.gangExt,0.55):0), zLo=c=>c.len/2+0.05+(c.gangMin?Math.min(c.gangExt,0.55):0);
  function carDepth(c,x,z,y,ex=0){ const p=toLocal(c,x,y,z); if(Math.abs(p.y-c.floor(p.x,p.z))>2.4) return 0; return Math.min(c.hw+PAD+ex-Math.abs(p.x),zHi(c)+ex-p.z,p.z+zLo(c)+ex); }
  // 電車・バス・列車の車体に、どれだけ入っているか（m。0 = 触れていない）。ex = 余分に離す幅
  function bodyDepth(x,z,y,ex=0){ let best=0; for(const l of lines()){ if(!alive(l)||trainDist(l,x,z)>45) continue; for(const c of l.cars){ const d=carDepth(c,x,z,y,ex); if(d>best) best=d; } } return best; }
  const obsDepth=(x,z,y,rad=PAD)=>Obs.deep(x,z,rad,H.own,skipObs,y);
  // 重なっている所から外へ出る動きか（深くならない）
  const easing=(x,z)=>{ const a=bodyDepth(W.x,W.z,W.y); return a>0 && bodyDepth(x,z,W.y)<=a+1e-6; };
  const obsStops=(x,z,y)=>{ const d=obsDepth(x,z,y); return d>0 && !(d<=obsDepth(W.x,W.z,W.y)+1e-6); };

  /* ---- 押し出し ---- */
  function shift(dx,dz){   // 壁・柵・段の決まりを守って動かす
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/0.1)); let ok=false;
    for(let k=0;k<n;k++){ const x=W.x+dx/n, z=W.z+dz/n, y=H.ground(x,z); if(!Number.isFinite(y)) break; W.x=x; W.z=z; W.y=y; ok=true; }
    return ok; }
  function shiftAny(ux,uz,m){   // まっすぐ → 斜め → 車体に沿って
    for(const a of [0,0.6,-0.6,1.1,-1.1]){ const c=Math.cos(a), s=Math.sin(a), k=m/Math.max(0.45,c); if(shift((ux*c+uz*s)*k,(uz*c-ux*s)*k)) return true; }
    return false; }
  function push(dt){
    let pressed=false;
    for(const l of services){ if(!alive(l)||trainDist(l,W.x,W.z)>45) continue;
      for(const c of l.cars){
        const d0=carDepth(c,W.x,W.z,W.y); if(d0<=0) continue;
        const p=toLocal(c,W.x,W.y,W.z), px=p.x, pz=p.z, door=inDoor(c,px,pz,0.02);
        if(door && doorOpen(c,door)>=0.7 && l.v<0.05 && Math.abs(px)>c.wx-0.3 && !(c.bus&&door.bus==="out")) continue;   // 開いた扉の段に立っている（乗るところ）
        const e=c.obj.matrixWorld.elements, lat=c.hw+PAD+GAP-Math.abs(px), hi=zHi(c)-pz+GAP, lo=pz+zLo(c)+GAP, end=Math.min(hi,lo), side=px>=0?1:-1;
        const v=Math.max(3,(l.v||0)*1.5)*dt;
        const useEnd=end<lat*0.7 && (l.v||0)<0.3, m=Math.min(useEnd?end:lat,v), s=useEnd?(hi<lo?1:-1):side, i=useEnd?8:0, L=Math.hypot(e[i],e[i+2])||1, ux=e[i]/L*s, uz=e[i+2]/L*s;
        st.stat.push++;
        if(!shiftAny(ux,uz,m)) pressed=true;
      } }
    const h=Obs.deep(W.x,W.z,PAD,H.own,skipObs,W.y,true);   // 車（AI の車・止まっている車・範囲の端の列車）
    if(h && h.d>0.01){ const o=h.e.o, m=Math.min(h.d+GAP,Math.max(2.5,(o.v||0)*1.3)*dt); let ux=W.x-h.x, uz=W.z-h.z;
      if(o.type&&Number.isFinite(o.dx)){ const s=(ux*o.dz-uz*o.dx)>=0?1:-1; ux=o.dz*s; uz=-o.dx*s; } const L=Math.hypot(ux,uz); if(L<1e-3){ ux=1; uz=0; } else { ux/=L; uz/=L; }
      st.stat.push++; if(!shiftAny(ux,uz,m)) pressed=true; }
    // よけられないまま 0.7 秒（行ったり来たりで離れられない時は 1.2 秒）たったら、壁との間に挟まれたとみて近くの空いた所へ
    const deep=Math.max(bodyDepth(W.x,W.z,W.y),obsDepth(W.x,W.z,W.y))>0.03;
    st.sq=pressed&&deep?st.sq+dt:0; st.ov=deep?(st.ov||0)+dt:0; if(st.sq>0.7||st.ov>1.2){ st.sq=st.ov=0; out("body"); }
  }

  /* ---- 車内 ---- */
  function blockDepth(c,lx,lz){ let best=0; for(const b of c.blocks){ const d=Math.min(lx-b.x0+R_IN,b.x1+R_IN-lx,lz-b.z0+R_IN,b.z1+R_IN-lz); if(d>best) best=d; } return best; }
  // 扉が閉まった時、敷居に立っていたら内側へ寄せる（車体から体がはみ出したまま・動けないままにしない）
  function insideTick(dt){ const c=W.car, lim=c.wx-R_IN; if(W.seat||Math.abs(W.lx)<=lim) return; const d=inDoor(c,W.lx,W.lz,0.12);
    if(d&&doorOpen(c,d)>=0.7) return; const s=Math.sign(W.lx); W.lx=s*Math.max(lim,Math.abs(W.lx)-1.2*dt); st.stat.inside++; }

  /* ---- 出られない所かを調べる ---- */
  const keep=()=>({x:W.x,y:W.y,z:W.z,lx:W.lx,lz:W.lz,onStep:W.onStep}), back=s=>{ Object.assign(W,s); };
  const D8=[[1,0],[-1,0],[0,1],[0,-1],[0.7,0.7],[0.7,-0.7],[-0.7,0.7],[-0.7,-0.7]];
  const REACH=2.6, STEP=0.13;
  // いまの所から 2.6m 先まで歩いて行けるか（乗り物・壁・段の決まりのまま）。遠い方から先に調べるので、ふつうの所では数十歩で終わる
  function canLeave(){
    const s0=keep(), seen=new Set(), key=(x,z)=>Math.round((x-s0.x)/0.11)*4096+Math.round((z-s0.z)/0.11), heap=[{x:s0.x,y:s0.y,z:s0.z,d:0}]; let n=0, ok=false; seen.add(key(s0.x,s0.z));
    const own=st.near; if(!own) st.near=nearLines(REACH+2);
    while(heap.length){ let bi=0; for(let i=1;i<heap.length;i++) if(heap[i].d>heap[bi].d) bi=i; const q=heap[bi]; heap[bi]=heap[heap.length-1]; heap.pop();
      if(++n>900){ ok=true; break; }   // 13m² より広い
      for(const [a,b] of D8){ W.x=q.x; W.y=q.y; W.z=q.z; W.onStep=false; const x=q.x+a*STEP, z=q.z+b*STEP, k=key(x,z); if(seen.has(k)) continue;
        const m=H.outStep(x,z,true); if(m===-1) continue; if(m===-2){ ok=true; break; }   // -2 = 開いた扉から乗れる
        seen.add(k); const d=Math.hypot(W.x-s0.x,W.z-s0.z); if(d>=REACH){ ok=true; break; } heap.push({x:W.x,y:W.y,z:W.z,d}); }
      if(ok) break; }
    back(s0); if(!own) st.near=null; st.last={free:ok,n}; return ok; }
  function nearLines(r){ return services.filter(l=>alive(l)&&trainDist(l,W.x,W.z)<=45&&l.cars.some(c=>{ const p=toLocal(c,W.x,W.y,W.z); return Math.abs(p.x)<c.hw+r+1&&Math.abs(p.z)<c.len/2+r+1; })); }
  const okSpot=(x,z,y)=>bodyDepth(x,z,y,0.3)<=0 && obsDepth(x,z,y,0.5)<=0 && !H.onRail(x,z,y);
  function tryAt(q){ const s=keep(); W.x=q.x; W.y=q.y; W.z=q.z; W.onStep=false; const ok=canLeave(); back(s); return ok; }
  // 乗り物が無いものとして歩いて行ける所のうち、近くて、乗り物から離れ、そこから歩き出せる所。歩道やホームが先、無ければ車道
  function byWalk(){
    const s0=keep(), G=0.25, seen=new Set(), key=(x,z)=>Math.round((x-s0.x)/G)*4096+Math.round((z-s0.z)/G); let Q=[{x:s0.x,y:s0.y,z:s0.z,i:0,j:0}], road=null, hit=null, n=0, tries=0; seen.add(0);
    for(let h=0;h<Q.length&&!hit&&n<1700;h++){ const q=Q[h]; n++;
      if(h&&okSpot(q.x,q.z,q.y)&&tries<14){ if(!H.onRoad(q.x,q.z,q.y)){ tries++; if(tryAt(q)){ hit=q; break; } } else if(!road||road.t===0){ if(!road){ const ok=tryAt(q); tries++; road={...q,t:ok?1:0}; if(!ok) road=null; } } }
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ const i=q.i+a, j=q.j+b, k=i*4096+j; if(seen.has(k)) continue; let x=q.x,y=q.y,z=q.z,ok=true;
        st.noVeh=true; for(let t=1;t<=2&&ok;t++){ W.x=x; W.y=y; W.z=z; W.onStep=false; const m=H.outStep(s0.x+(q.i+a*t/2)*G,s0.z+(q.j+b*t/2)*G,true); if(m<0) ok=false; else { x=W.x; y=W.y; z=W.z; } } st.noVeh=false;
        if(!ok) continue; seen.add(k); Q.push({x,y,z,i,j}); } }
    back(s0); return hit||road; }
  function byTrail(){ for(let i=st.trail.length-1;i>=0;i--){ const q=st.trail[i]; if(Math.hypot(q.x-W.x,q.z-W.z)<0.3) continue; if(H.stand(q.x,q.z,q.y)!==null&&okSpot(q.x,q.z,q.y)&&tryAt(q)) return q; } return null; }
  function byRing(){ const far=H.indoor()?1.2:12; for(let r=0.4;r<=far;r+=0.35){ const n=Math.max(8,Math.round(r*7)); for(let i=0;i<n;i++){ const a=i/n*Math.PI*2, x=W.x+Math.sin(a)*r, z=W.z+Math.cos(a)*r, y=H.stand(x,z,W.y); if(y===null||Math.abs(y-W.y)>1.3||!okSpot(x,z,y)) continue; if(tryAt({x,y,z})) return {x,y,z}; } } return null; }
  function out(why){
    if(H.wide()) { const q=byTrail()||byWalk(); if(q) return put(q,why); return false; }
    const all=st.near; st.near=nearLines(18); let q=null; try{ q=byWalk()||byTrail()||byRing(); }finally{ st.near=all; st.noVeh=false; } return q?put(q,why):false; }
  function put(q,why){ const f={x:W.x,y:W.y,z:W.z}; W.x=q.x; W.y=q.y; W.z=q.z; W.vx=W.vz=0; W.onStep=false; st.anchor=null; st.t=0; st.cool=1; st.sq=0; if(Math.hypot(q.x-f.x,q.z-f.z)>2.5) W.camY=NaN; st.stat.out++; st.last={why,from:f,to:{x:q.x,y:q.y,z:q.z}};
    toast("動けなくなっていたので、すぐ近くの歩ける所へ出しました。"); return true; }
  // 車内で、座席や仕切りの間から通路へ出られない時
  function insideOut(){ const c=W.car, s0=keep(), G=0.12, free=(lx,lz)=>{ const seen=new Set(["0,0"]), Q=[[lx,lz,0,0]]; for(let h=0;h<Q.length;h++){ if(h>400) return true; const [x,z,i,j]=Q[h]; if(Math.hypot(x-lx,z-lz)>1.5) return true;
        for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ const k=(i+a)+","+(j+b); if(seen.has(k)) continue; W.lx=x; W.lz=z; const r=H.stepInside(c,x+a*G,z+b*G); if(!r) continue; if(r!=="ok") return true; seen.add(k); Q.push([x+a*G,z+b*G,i+a,j+b]); } } return false; };
    if(free(s0.lx,s0.lz)){ back(s0); return false; } let best=null, bd=1e9;
    for(let lz=c.zMin+R_IN+0.02;lz<c.zMax-R_IN;lz+=0.15) for(let lx=-(c.wx-R_IN)+0.02;lx<c.wx-R_IN;lx+=0.12){ const d=Math.hypot(lx-s0.lx,lz-s0.lz); if(d>=bd||d>6||blockDepth(c,lx,lz)>0) continue; if(free(lx,lz)){ bd=d; best=[lx,lz]; } }
    back(s0); if(!best) return false; W.lx=best[0]; W.lz=best[1]; W.vx=W.vz=0; st.anchor=null; st.t=0; st.stat.out++; st.last={why:"inside",kind:c.kind}; toast("動けなくなっていたので、通路へ出しました。"); return true; }

  /* ---- 毎フレーム ---- */
  function before(dt){   // 乗り物が動いたあと、歩く前
    if(W.car){ insideTick(dt); return; }
    if(W.onStep){ const v=H.vehicleAt(W.x,W.z,W.y); if(!(v&&(v.door||v.enter))) W.onStep=false; }   // 扉の段に立っている間に閉まった・行ってしまった
    push(dt); }
  function after(dt){   // 歩いたあと: 歩こうとしているのに 1.4 秒ほとんど進めない時だけ調べる
    st.cool=Math.max(0,st.cool-dt); const inC=!!W.car, x=inC?W.lx:W.x, z=inC?W.lz:W.z, a=st.anchor;
    if(!inC){ const T=st.trail, q=T[T.length-1], d=q?Math.hypot(q.x-x,q.z-z):9; if(st.car||d>4&&q) T.length=0; if((!T.length||d>0.6)&&!W.onStep&&H.stand(x,z,W.y)!==null&&bodyDepth(x,z,W.y)<=0){ T.push({x,y:W.y,z}); if(T.length>30) T.shift(); } } st.car=inC;
    if(!W.want||W.seat){ st.anchor=null; st.t=0; return; }
    if(!a||a.c!==W.car||Math.hypot(a.x-x,a.z-z)>0.35){ st.anchor={x,z,c:W.car}; st.t=0; return; }
    st.t+=dt; if(st.t<1.4||st.cool>0) return; st.cool=2.5; st.t=0; st.stat.free++;
    if(inC) insideOut(); else if(!canLeave()) out("walk"); }
  return {st,before,after,bodyDepth,obsDepth,easing,obsStops,blockDepth,canLeave,out,skipObs,lines,zHi,zLo};
}
