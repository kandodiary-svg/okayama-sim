/* ================= v328: 時刻表どおりに走る路線バス（徒歩・生活） =================
   BusTT（時刻表）の便のうち、自分の近くを通る便だけを本物の車体で走らせる。車体・内装・乗客は会社ごとに使い回す。
   停留所には時刻表の着時刻のころに着き、発時刻まで扉を開けて待つ。岡山駅東口は、前のバスが出るまで広場の入口で待つので、1 つののりばに 2 台は入らない */
function BusLive(H){
  const {services,W,riders}=H, bound=H.bound, A={list:[],act:new Map(),pool:[],bay:{},paths:new Map(),poles:null,t:0,day:null,made:0,log:[],stat:{spawn:0,end:0}};
  const LV=typeof LITE_LV==="number"?LITE_LV:0, CAP=LV>=4?4:LV>=3?6:LV>=1?8:12, R_ON=LV>=3?260:380, R_OFF=R_ON+140, FO=2.05;   // 前輪の軸は travel より 2.05m 後ろ（busWheelPose）
  const now=()=>((S.clock||0)%86400+86400)%86400;
  /* 通り道: BusTT の点に、地面の高さと、停留所での歩道への寄せを付ける */
  function pathFor(pi){ let r=A.paths.get(pi); if(r){ A.paths.delete(pi); A.paths.set(pi,r); return r; }
    const q=BusTT._.pathOf(pi), S0=q.S, n0=q.P.length, T=[], RR=[], VV=[], ST=[]; let i=0;
    for(let s=0;;s+=1.25){ if(s>q.len) s=q.len; while(i<n0-2&&S0[i+1]<s) i++; const a=q.P[i],b=q.P[i+1],t=bound((s-S0[i])/((S0[i+1]-S0[i])||1),0,1); T.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]); VV.push(q.V[i]); const ra=q.R[i],rb=q.R[i+1]; RR.push(ra&&rb?[ra[0]+(rb[0]-ra[0])*t,ra[1]+(rb[1]-ra[1])*t]:null); ST.push(s); if(s>=q.len) break; }
    try{ AvenueFix.fixPath(T); }catch(e){}
    const n=T.length, sh=new Float32Array(n), stops=[];
    for(const s of q.stops){ const o={arc:s.s,stand:s.stand,shift:0,skip:s.d>45}; stops.push(o); if(s.stand||o.skip) continue;
      // 左の歩道の縁が見つかるまで寄せる（車体の左の面から縁まで 0.25m 残す）
      const k0=Math.max(1,Math.floor((s.s-10)/1.25)), k1=Math.min(n-2,Math.ceil((s.s+1)/1.25)); let best=0;
      for(let d=0;d<=3.4;d+=0.2){ let ok=true; for(let k=k0;k<=k1&&ok;k+=2){ const dx=T[k+1][0]-T[k-1][0],dz=T[k+1][2]-T[k-1][2],L=Math.hypot(dx,dz)||1,off=d+1.245+0.25; if(Car.pedestrianSurface(T[k][0]+dz/L*off,T[k][2]-dx/L*off)!==1) ok=false; } if(!ok) break; best=d; }
      if(best>3.2) best=0; o.shift=best; for(let k=0;k<n;k++){ const e=ST[k]-s.s, w=e<-11?bound((e+31)/20,0,1):e>1.5?bound((21.5-e)/20,0,1):1; if(w>0) sh[k]=Math.max(sh[k],best*w*w*(3-2*w)); } }
    const P=new Float64Array(n*3), C=new Float64Array(n), R=new Float64Array(n*2), sp=new Float32Array(n), y=new Float64Array(n);
    for(let k=0;k<n;k++){ const a=T[Math.max(0,k-1)],b=T[Math.min(n-1,k+1)],dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz)||1; P[k*3]=T[k][0]+dz/L*sh[k]; P[k*3+2]=T[k][2]-dx/L*sh[k]; const g=Car.hAt(P[k*3],P[k*3+2],T[k][1]); y[k]=Number.isFinite(g)&&Math.abs(g-T[k][1])<2.5?g:T[k][1]; R[k*2]=RR[k]?RR[k][0]:NaN; R[k*2+1]=RR[k]?RR[k][1]:NaN; }
    for(let k=0;k<n;k++){ let a=0,m=0; for(let j=Math.max(0,k-2);j<=Math.min(n-1,k+2);j++){ a+=y[j]; m++; } P[k*3+1]=a/m; if(k) C[k]=C[k-1]+Math.hypot(P[k*3]-P[k*3-3],P[k*3+2]-P[k*3-1]); }
    for(let k=0;k<n;k++){ const a=Math.max(0,k-3),b=Math.min(n-2,k+3),h0=Math.atan2(P[a*3+3]-P[a*3],P[a*3+5]-P[a*3+2]),h1=Math.atan2(P[b*3+3]-P[b*3],P[b*3+5]-P[b*3+2]),d=Math.abs(Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0))),r1=d>1e-3?(C[b]-C[a])/d:1e9; sp[k]=Math.min(VV[k]||40,Math.max(9,Math.sqrt(1.3*r1)*3.6),RR[k]?20:99); }
    const at=s=>{ const k=bound(s/1.25,0,n-1), a=Math.floor(k), b=Math.min(n-1,a+1); return C[a]+(C[b]-C[a])*(k-a); };
    for(const o of stops) o.arc=at(o.arc)+(o.stand?FO:0.6);
    const path={P,C,n,len:C[n-1],R}, sig=q.sig.map(g=>({s:at(g.s)-0.4,stop:at(g.s)-0.4,g:g.g,ph:g.ph}));
    // 広場から市役所筋・桃太郎大通りへ出る所: 西行きと同じ信号に従う
    r={path,speed:sp,stops,sig,pi,zone:[]}; let z=-1; for(let k=0;k<n;k++){ const on=RR[k]!==null; if(on&&z<0) z=k; if(!on&&z>=0||on&&k===n-1){ r.zone.push([C[z],C[k]]); z=-1; } }
    if(A.exitSig) for(const [a,b] of r.zone){ const st=stops.find(o=>o.stand&&o.arc>a&&o.arc<b+3); if(!st) continue; let ex=null; for(let s=st.arc+8;s<b;s+=1){ const p=pathPt(path,s), uv=BusPlaza.UV(p.x,p.z); if(uv[0]<BusPlaza.UX+3&&uv[1]<BusPlaza.V_OUT-1.5){ ex=s; break; } } if(ex!==null){ sig.push({s:ex,stop:ex,...A.exitSig}); } }
    sig.sort((a,b)=>a.stop-b.stop);
    for(const o of stops) if(o.stand){ const zn=r.zone.find(q=>o.arc>q[0]&&o.arc<q[1]+3); let h=zn?zn[0]:o.arc-40; if(zn) for(let s=zn[0];s<o.arc;s+=0.5){ const p=pathPt(path,s),uv=BusPlaza.UV(p.x,p.z); if(uv[0]>BusPlaza.U_IN-7&&uv[1]<12&&uv[1]>2){ h=s; break; } } o.hold=h; o.clear=o.arc+(o.stand===8?16:13); }
    A.paths.set(pi,r); if(A.paths.size>36) A.paths.delete(A.paths.keys().next().value); return r; }
  /* ---- 1 日の便 ---- */
  function plan(){ const d=BusTT.day(); if(A.day===d) return; A.day=d; const st=BusTT._.stands(d), D=BusTT._.D; A.st=st;
    A.list=d.trips.map(i=>{ const T=BusTT._.times(i), n=T.arr.length, first=D.stops[D.pats[D.trips[i][0]].s[0]][2]; return {i,t0:T.dep[0]-(st.from.has(i)?0:first?(st.lead.get(i)||60)+34:75),t1:T.arr[n-1]+(st.hold.get(i)||35)+70}; }).sort((a,b)=>a.t0-b.t0); A.done=new Set(); }
  const minD=(x,z)=>Math.min(Math.hypot(x-W.x,z-W.z),Math.hypot(x-H.camera.position.x,z-H.camera.position.z));
  /* ---- 車体の使い回し ---- */
  const TEX=new Map();
  function sign(model,info,dest){ const u=model.userData, key=info.op+"|"+info.no+"|"+dest; if(u.signKey===key) return; const t=busSignTex(dest,info.op,info.no); for(const [m,p,w] of u.signs||[]) m[p]=t[w];
    if(u.signKey){ const o=TEX.get(u.signKey); if(o&&--o.n<=0){ o.n=0; } } u.signKey=key; const e=TEX.get(key)||{n:0,t}; e.n++; e.at=performance.now(); TEX.set(key,e);
    if(TEX.size>CAP+8) for(const [k,o] of [...TEX].sort((a,b)=>a[1].at-b[1].at)){ if(TEX.size<=CAP+8) break; if(o.n<=0){ busSignDrop(k,o.t); TEX.delete(k); } } }
  function take(info,dest){ let k=A.pool.findIndex(l=>l.op===info.op); if(k<0&&A.made>=CAP) return null; let L;
    if(k>=0){ L=A.pool.splice(k,1)[0]; } else { A.made++; const model=makeRyobiBus(dest,info.op,info.no); L={op:info.op,model,cars:null}; H.furnishWalkBus(L,model); H.seatPeople(L); }
    sign(L.model,info,dest); return L; }
  const label=info=>info.opName+(info.no?" "+info.no:"")+(info.line&&info.op!=="ryobi"?" "+info.line.replace(/（.*?）/g,"").replace(/^天満屋・岡山駅⇔/,"").replace("１８０","180"):"");
  function setTrip(line,i){ const D=BusTT._.D, tr=BusTT.trip(i), info={op:tr.op,opName:BusTT.OPNAME[tr.op],no:tr.no,line:tr.line}, R=pathFor(D.trips[i][0]), T=BusTT._.times(i), n=tr.stops.length;
    line.bw={i,T,R,n,lead:0}; line.path=R.path; line.signals=R.sig; line.speed=R.speed; line.trkX=null; line.label=label(info); line.op=info.op; line.info=info;
    line.stops=tr.stops.map((s,k)=>({name:s.name,arc:R.stops[k].arc,stand:s.stand,pole:[s.x,s.z],bw:true,k,skip:R.stops[k].skip,dest:BusTT._.destAt(i,k),legEnd:n-1,hold:R.stops[k].hold,clear:R.stops[k].clear,entry:undefined})).filter(q=>!q.skip);
    const last=line.stops[line.stops.length-1]; last.term=true; if(last.stand&&!A.st.link.has(i)) line.stops.push({name:"",arc:R.path.len-3,exit:true,k:n}); line.dest=line.stops[0].dest; line.src={data:{key:"bw",op:info.op,no:info.no,dest:line.dest}}; }
  function spawn(e,t){ const D=BusTT._.D, i=e.i, tr=BusTT.trip(i), info={op:tr.op,opName:BusTT.OPNAME[tr.op],no:tr.no}, R=pathFor(D.trips[i][0]), T=BusTT._.times(i), n=T.arr.length, first=R.stops[0]; let s, idx, state;
    if(t<T.dep[0]){ idx=0; if(first.stand){ const lead=(A.st.lead.get(i)||60)+34, f=bound((t-(T.dep[0]-lead))/34,0,1); if(t<T.dep[0]-lead) return false; if(f>=1){ s=first.arc; state="stop"; } else { s=Math.max(6,first.hold*f); state="run"; } } else { s=first.arc; state="stop"; } }
    else { idx=n-1; state="run"; s=R.stops[n-1].arc; for(let k=1;k<n;k++){ if(t<T.arr[k]){ idx=k; const a=R.stops[k-1].arc,b=R.stops[k].arc; s=a+(b-a)*bound((t-T.dep[k-1])/Math.max(20,T.arr[k]-T.dep[k-1]),0,1); break; } if(t<=T.dep[k]&&k<n-1){ idx=k; s=R.stops[k].arc; state="stop"; break; } if(k===n-1) return false; } }
    const p=pathPt(R.path,s), d=minD(p.x,p.z); if(d>R_ON) return false;
    if(d<75&&!e.force) return false;                       // 目の前に急に出さない（遠くから走ってくる）
    const st=R.stops[idx]; if(st.stand&&s>st.hold){ if(bayBusy(st.stand,null)) return false; }
    for(const l of services){ if(l.done||l.jwFree||l.kind==="jr") continue; if(Math.hypot(l.pose.x-p.x,l.pose.z-p.z)<14) return false; } if(Traffic.ready&&Traffic.busyAt&&Traffic.busyAt(p.x,p.z,9)) return false;
    const L=take(info,BusTT._.destAt(i,idx)); if(!L) return false;
    const line=Object.assign(L,{kind:"bus",v:0,acc:0,index:idx,dwell:0,dwellLength:18,wait:0,done:false,travel:s,held:0,first:false,openSide:0,doors:0,intervals:[],loop:false,hide:null,runIn:false,exiting:false,requested:false,runT:0,runOK:false,greeted:false,hinted:false,busDetached:false,key:"bw"+i,pose:L.pose||new THREE.Vector3(),dir:L.dir||new THREE.Vector3(),route:{H:0,seg:[]}});
    setTrip(line,i); line.index=Math.max(0,line.stops.findIndex(q=>q.k>=idx)); for(const c of line.cars){ c.line=line; c.openSide=undefined; for(const q of c.doors) q.ok=undefined; }
    if(state==="stop"){ line.dwell=line.dwellLength=Math.max(6,T.dep[idx]-t); line.held=0; } if(st.stand&&s>st.hold) A.bay[st.stand]=line;
    line.model.visible=true; if(!line.model.parent) H.scene.add(line.model); services.push(line); A.act.set(i,line); H.place(line); A.stat.spawn++; return true; }
  function drop(line){ const k=services.indexOf(line); if(k>=0) services.splice(k,1); if(line.bw) A.act.delete(line.bw.i); for(const b in A.bay) if(A.bay[b]===line) delete A.bay[b]; line.done=true; line.model.visible=false; H.scene.remove(line.model); line.busDetached=true; A.pool.push(line); A.stat.end++; }
  /* のりばを使っているバス: 入口の線（hold）を越えてから、停車位置を 13m 過ぎるまで */
  function bayBusy(k,me){ const o=A.bay[k]; return o&&o!==me&&!o.done?o:null; }
  // service() から: 次ののりばがふさがっていれば、その入口までの距離。空いていれば使い始める
  function gap(line){ const st=line.stops[line.index]; for(const b in A.bay) if(A.bay[b]===line){ const q=line.stops.find(s=>s.stand===+b&&line.travel<=s.clear+0.01&&line.travel>=s.hold-1); if(!q) delete A.bay[b]; }
    if(!st||!st.stand||line.travel>st.arc) return 1e9; const d=st.hold-line.travel; if(d<-1) { if(!A.bay[st.stand]) A.bay[st.stand]=line; return 1e9; } if(d>30) return 1e9;
    if(bayBusy(st.stand,line)) return Math.max(0,d); if(d<9) A.bay[st.stand]=line; return 1e9; }
  // 着時刻に合わせた速さ（信号待ちの分を見て 1.35 倍。遅すぎて不自然にならないよう 18km/h より下げない）
  function pace(line,stop){ if(stop.exit) return 8; let r=line.bw.T.arr[stop.k]-now(); if(r<-43200) r+=86400; if(r<=0) return 11; return Math.max(5,(stop.arc-line.travel)/Math.max(4,r-4)*1.35); }
  // 停留所に着いた: 発時刻まで停まる（遅れていれば乗り降りの分だけ）
  function dwell(line,stop){ const t=now(), T=line.bw.T, k=stop.k, i=line.bw.i; A.log.push([i,k,Math.round(t),T.arr[k],T.dep[k]]); if(A.log.length>400) A.log.splice(0,200); line.late=Math.max(0,t-T.arr[k]);
    if(k===line.bw.n-1){ const nx=A.st.link.get(i); return A.st.hold.get(i)||22; } let d=T.dep[k]-t; if(d<-43200) d+=86400; return Math.max(k===0?20:9,d); }
  // 終点での扉の後。同じ車両が次の便になる時は true
  function turn(line){ const i=line.bw.i, nx=A.st.link.get(i); if(nx===undefined||A.act.has(nx)) return false; A.act.delete(i); const seats=line.cars[0].inv; setTrip(line,nx); A.act.set(nx,line); const T=line.bw.T, st=line.stops[0]; line.index=0; line.travel=st.arc; line.v=0; line.acc=0; line.held=0; line.done=false; line.dwell=line.dwellLength=Math.max(12,T.dep[0]-now()); line.openSide=0; line.requested=false; line.hinted=false; for(const c of line.cars){ c.openSide=undefined; for(const q of c.doors) q.ok=undefined; } sign(line.model,line.info,line.dest); A.bay[st.stand]=line; H.place(line); return true; }
  function ended(line,aboard){ if(aboard&&W.car&&W.car.line===line){ const st=[...line.stops].reverse().find(s=>s.entry); if(st) H.leaveCar(st.entry.x,st.entry.y,st.entry.z); } drop(line); }
  function depart(line,stop){ if(line.dest!==undefined&&stop){ const d=BusTT._.destAt(line.bw.i,Math.min(line.bw.n-1,stop.k+1)); if(d&&d!==line.dest){ line.dest=d; sign(line.model,line.info,d); } } }
  // だいたいの距離（通り道を作らずに）: いまの区間の両端の停留所と、その間の点のうち一番近い所
  function coarse(p,T,t){ const st=BusTT.stops, n=p.length; let k=1; while(k<n-1&&t>T.dep[k]) k++; const a=st[p[k-1]],b=st[p[k]]; const d0=T.dep[k-1], f=bound((t-d0)/Math.max(20,T.arr[k]-d0),0,1); return Math.max(0,minD(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f)-Math.min(90,Math.hypot(a.x-b.x,a.z-b.z)*0.3)); }
  /* ---- 毎フレーム ---- */
  function tick(dt){ if(!BusTT.ready) return; A.t-=dt; if(A.t>0) return; A.t=0.4; plan(); const t=now();
    for(const line of [...A.act.values()]){ if(W.car&&W.car.line===line) continue; const d=minD(line.pose.x,line.pose.z); if(d>R_OFF) drop(line); }
    // 近くを通る便を、近い順に
    const C=[]; for(const e of A.list){ if(e.t0>t) break; if(e.t1<t||A.act.has(e.i)||(A.st.from.has(e.i)&&A.act.has(A.st.from.get(e.i)))) continue; const D=BusTT._.D, T=BusTT._.times(e.i); if(e.at&&t<e.at&&e.at-t<20) continue; const d=coarse(D.pats[D.trips[e.i][0]].s,T,t); e.at=t+Math.min(15,Math.max(0.5,(d-R_ON)/14)); if(d<R_ON+120) C.push([d,e]); }
    C.sort((a,b)=>a[0]-b[0]); let made=0; for(const [,e] of C){ if(A.act.size>=CAP) break; if(spawn(e,t)&&++made>=1) break; }
    poles(t); }
  /* 徒歩を始めた時: 岡山駅の近くなら、のりばに居るはずのバスを先に並べる（目の前でもよい） */
  function prime(){ if(!BusTT.ready) return; plan(); const t=now(); let n=0; for(const e of A.list){ if(e.t0>t||n>=CAP) break; if(e.t1<t||A.act.has(e.i)) continue; e.force=true; try{ if(spawn(e,t)) n++; }finally{ e.force=false; } } return n; }
  function reset(){ for(const l of [...A.act.values()]) drop(l); A.bay={}; A.t=0; for(const e of A.list) e.at=0; }
  function live(i){ const l=A.act.get(i); if(!l) return null; const st=l.stops[l.index]; return {state:l.dwell>0?"stop":"run",i:Math.min(l.index,l.bw.n-1),passed:l.index-1+(l.dwell>0?0:0),x:l.pose.x,z:l.pose.z,hx:l.dir.x,hz:l.dir.z,late:l.late||0}; }
  /* ---- 停留所の標柱: 近くの停留所だけ、歩道の縁の内側に立てる（同じ名前の標柱がもうあれば立てない） ---- */
  const posOf=new Map();
  function stopPos(k){ let r=posOf.get(k); if(r!==undefined) return r; const s=BusTT.stops[k]; if(s.stand){ const p=BusPlaza.pole(s.stand); return r={x:p.x,z:p.z,a:Math.atan2(p.rx,p.rz)},posOf.set(k,r),r; }
    if(!A.first){ A.first=new Map(); const D=BusTT._.D; D.pats.forEach((p,pi)=>p.s.forEach((q,j)=>{ if(!A.first.has(q)) A.first.set(q,[pi,j]); })); }
    const f=A.first.get(k); if(!f){ posOf.set(k,null); return null; } const R=pathFor(f[0]), st=R.stops[f[1]]; if(st.skip){ posOf.set(k,null); return null; } const p=pathPt(R.path,st.arc-0.9), t=pathTan(R.path,st.arc-0.9); let d=1.9; for(;d<5;d+=0.2) if(Car.pedestrianSurface(p.x+t.z*d,p.z-t.x*d)!==1) break; if(d>=5) d=2.1; d+=0.45; r={x:p.x+t.z*d,z:p.z-t.x*d,a:Math.atan2(-t.z,t.x),lat:d}; r.y=Car.hAt(r.x,r.z,p.y); posOf.set(k,r); return r; }
  function poles(t){ if(!A.poles){ A.poles={g:new THREE.Group(),m:new Map(),at:-9}; H.scene.add(A.poles.g); } const G=A.poles; if(t-G.at<1.5&&t>=G.at) return; G.at=t;
    const near=BusTT.near(W.x,W.z,170).filter(q=>!q.s.stand).slice(0,14), keep=new Set(near.map(q=>q.s.k)); let one=false;
    for(const {s} of near){ if(G.m.has(s.k)||one) continue; one=true; const p=stopPos(s.k); if(!p||H.havePole(s.name,p.x,p.z)){ G.m.set(s.k,null); continue; } const ops=new Set(BusTT.timetable(s.id).map(r=>r.op)), o=H.makePole(s.name,[...ops][0]||"okaden",p); G.g.add(o); G.m.set(s.k,o); }
    for(const [k,o] of G.m) if(!keep.has(k)){ if(o){ G.g.remove(o); o.traverse(m=>{ if(m.userData.own){ m.geometry.dispose(); } if(m.material&&m.material.userData&&m.material.userData.own){ m.material.map&&m.material.map.dispose(); m.material.dispose(); } }); } G.m.delete(k); } }
  function board(id){ const s=BusTT.stops.find(q=>q.id===id); if(!s) return null; const p=stopPos(s.k); if(!p) return null; const y=H.deck(p.x,p.z,Car.hAt(p.x,p.z)); return {x:p.x,y:Number.isFinite(y)?y:Car.hAt(p.x,p.z),z:p.z}; }
  BusTT.bind({live,board});
  return Object.assign(A,{tick,prime,reset,gap,pace,dwell,turn,ended,depart,pathFor,spawn,drop,stopPos,now,CAP});
}
