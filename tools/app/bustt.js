/* ================= v328: 路線バスの時刻表（BusTT）と、岡山駅東口のバスのりば（BusPlaza） =================
   時刻表・停留所・経路: 両備バス・岡電バス・中鉄バスの GTFS（CC BY 4.0、2026-12-25 取得）を tools/pipeline/bus_gtfs で変換した data/bus_tt.json と data/bus_net.bin
   のりばの配置: 岡山市「2026年度の主な整備予定箇所」の図を、OSM の 9・13 番の標柱で合わせた（8.643 画素/m）。
   ここは画面（THREE）を使わない計算だけ。tools/tests/bus_tt_test.mjs が同じ関数を試す */
const BusPlaza = (() => {
  // (u, v): u = のりばの列に沿って南へ、v = 駅舎の方（西）へ。原点は 13 番の標柱
  const OX=-82.19, OZ=37.57, EUx=-0.4916, EUz=0.8709, EVx=-0.8709, EVz=-0.4916, hyp=Math.hypot;
  const W=(u,v)=>[OX+EUx*u+EVx*v, OZ+EUz*u+EVz*v], UV=(x,z)=>[(x-OX)*EUx+(z-OZ)*EUz, (x-OX)*EVx+(z-OZ)*EVz];
  const VE=1.8, VW=30.0, LE=6.5, LW=25.3, BE=3.3, BW=28.5, U8=76.4, V8=19.5, UX=-43.5, FO=2.7, WB=5.3, LEN=10.5;
  /* 停車した車体の前の端の u。図の並び: 西の列 1〜7 番（北→南、北向きに停車）、南の U 字に 8 番（降車）、東の列 13〜9 番（北→南、南向きに停車）。
     西の列は図では約 17m おき。1 番を出るバスが路面電車の線路に寄りすぎないよう、ここでは 16.2m おき（7 番はほぼ図の位置、1 番は図より 2.2m 北へ寄るだけ） */
  const NOSE={13:0.9,12:17.9,11:34.9,10:51.8,9:68.6}; for(let k=1;k<=7;k++) NOSE[k]=56.2-(7-k)*16.2;
  const STANDS=[1,2,3,4,5,6,7,8,9,10,11,12,13], east=k=>k>=9, west=k=>k<=7;
  const frontU=k=>east(k)?NOSE[k]-FO:NOSE[k]+FO;       // 前輪の軸の u
  /* のりばの標柱（前扉の横、乗り場の縁から 0.9m 内側）と、そこから見た車道の向き */
  function pole(k){ if(k===8){ const [x,z]=W(U8+2.6,V8-1.4); return {k,x,z,rx:-EUx,rz:-EUz}; }
    const u=east(k)?NOSE[k]-0.4:NOSE[k]+0.4, [x,z]=W(u,east(k)?VE-0.9:VW+0.9), s=east(k)?1:-1; return {k,x,z,rx:EVx*s,rz:EVz*s}; }
  const arcTo=(P,R)=>{ const out=[P[0]]; for(let i=1;i<P.length-1;i++){ const a=P[i-1],b=P[i],c=P[i+1]; let ux=b[0]-a[0],uy=b[1]-a[1],wx=c[0]-b[0],wy=c[1]-b[1]; const ul=hyp(ux,uy),wl=hyp(wx,wy); ux/=ul;uy/=ul;wx/=wl;wy/=wl;
      const th=Math.acos(Math.max(-1,Math.min(1,ux*wx+uy*wy))), r=Array.isArray(R)?R[i]:R; if(th<1e-3||!r){ out.push(b); continue; }
      const tl=r*Math.tan(th/2), sg=Math.sign(ux*wy-uy*wx), t0=[b[0]-ux*tl,b[1]-uy*tl], cx=t0[0]-uy*sg*r, cy=t0[1]+ux*sg*r, vx=t0[0]-cx, vy=t0[1]-cy, n=Math.max(6,Math.ceil(th*r/0.6));
      for(let k=0;k<=n;k++){ const q=sg*th*k/n, co=Math.cos(q), si=Math.sin(q); out.push([cx+vx*co-vy*si, cy+vx*si+vy*co]); } }
    out.push(P[P.length-1]); return out; };
  const TIN=27*Math.PI/180, RIN=9, TOUT=42*Math.PI/180, ROUT=9;
  // 走る車線（横 d だけ離れた所）から停車位置へ。最後の点 = 停車した時の前輪の軸。x は進む向き、y は乗り場の方
  function pullIn(d){ const l=RIN*(1-Math.cos(TIN)), st=(d-2*l)/Math.sin(TIN), P=[[0,0]]; for(let k=1;k<=10;k++){ const a=TIN*k/10; P.push([RIN*Math.sin(a),RIN*(1-Math.cos(a))]); }
    let [x,y]=P[P.length-1]; x+=st*Math.cos(TIN); y+=st*Math.sin(TIN); P.push([x,y]); for(let k=1;k<=10;k++){ const a=TIN*(1-k/10); P.push([x+RIN*(Math.sin(TIN)-Math.sin(a)),y+RIN*(Math.cos(a)-Math.cos(TIN))]); } const X=P[P.length-1][0]; return P.map(q=>[q[0]-X,q[1]-d]); }
  function pullOut(d){ const l=ROUT*(1-Math.cos(TOUT)), st=(d-l)/Math.sin(TOUT), P=[[0,0],[st*Math.cos(TOUT),st*Math.sin(TOUT)]]; const [x,y]=P[1]; for(let k=1;k<=14;k++){ const a=TOUT*(1-k/14); P.push([x+ROUT*(Math.sin(TOUT)-Math.sin(a)),y+ROUT*(Math.cos(a)-Math.cos(TOUT))]); } return P; }
  const U_IN=-14, V_OUT=13;
  const LU=23.4, UT=72.0, drift=[[62.6,LU],[60.6,LU+0.3],[58.4,LU+0.95],[56.2,LU+1.6],[54.0,LW]];   // U 字を出た所は少し内側を通り、7 番のバスの後ろを過ぎてから西の車線へ寄る
  const uturn=(v0,u0,r0)=>[...arcTo([[u0,v0],[UT,v0],[UT,LU],[63.4,LU]],[0,r0||8.4,8.4,0]),...drift];
  /* 広場の中の前輪の通り道 (u,v): 東の車線の始まり (U_IN,LE) から、のりば k に停まって（stop = その点の番号）、出口の線 (UX,V_OUT) まで */
  function inner(k){ let P=[[U_IN,LE]], stop, tail=arcTo([[UX+11,LW],[UX,LW],[UX,V_OUT]],[0,9.5,0]); const f=k===8?0:frontU(k);
    if(east(k)){ const i=pullIn(BE-LE<0?LE-BE:0); for(const [x,y] of i) P.push([f+x,LE-(y+(LE-BE))]); stop=P.length-1; if(k===9){ P.push(...arcTo([[f+0.01,BE],[f+3.6,BE],[UT,9],[UT,LU],[63.4,LU]],[0,5,8,7.6,0]),...drift); } else { for(const [x,y] of pullOut(LE-BE).slice(1)) P.push([f+x,BE+y]); P.push(...uturn(LE,Math.max(61.5,P[P.length-1][0]+0.3))); } }
    else if(k===8){ P.push(...arcTo([[60,LE],[U8,LE],[U8,V8-FO]],[0,6.6,0])); stop=P.length-1; P.push(...arcTo([[U8,V8-FO+0.02],[U8,LU+0.9],[63.4,LU+0.1]],[0,7,0]),...drift); }
    else { P.push(...(k===7?arcTo([[61,LE],[UT,LE],[UT,BW],[f+0.6,BW],[f,BW]],[0,8.4,8.8,0,0]):uturn(LE,61.5))); if(k!==7) for(const [x,y] of pullIn(BW-LW)) P.push([f-x,LW+(y+(BW-LW))]); stop=P.length-1;
      if(k===1){ P.push(...arcTo([[f-0.02,BW],[f-1.6,BW-1.3],[UX,19.6],[UX,V_OUT]],[0,3,7,0])); tail=[]; } else for(const [x,y] of pullOut(BW-LW).slice(1)) P.push([f-x,BW-y]); }
    if(k===2) tail=arcTo([[P[P.length-1][0]-0.05,LW],[UX,LW],[UX,V_OUT]],[0,8.6,0]);
    P.push(...tail); return {P,stop}; }
  /* 街の車線とのつなぎ（x,z）。入口: 車線の終わり p（向き h）→ (U_IN,LE) / 出口: (UX,V_OUT) → 車線の始まり q（向き h） */
  function entry(p,h){ const A=W(U_IN,LE);
    if(h[1]<-0.7) return arcTo([p,[p[0]+h[0]*9,Math.min(p[1]-3,12.0)],[-72.4,12.0],A],[0,7.5,8,0]);
    if(h[1]>0.7) return arcTo([p,[p[0],13.4],[-72.9,13.4],A],[0,11,8,0]);
    return arcTo([p,[-72.6,p[1]<17?13.2:15.4],A],[0,9,0]); }
  function exit(q,h){ const A=W(UX,V_OUT), B=W(UX,4.6);
    if(h[1]>0.7) return arcTo([A,B,[q[0],6.4],q],[0,11,11,0]);
    if(h[1]<-0.7) return arcTo([A,W(UX,8),[q[0],-9],q],[0,9,14,0]);
    return arcTo([A,B,[-54.5,1.0],[-41.5,q[1]],q],[0,14,9,9,0]); }
  /* 前輪の通り道 F から、後ろの軸の位置（引かれてついて来る）。stop の所では乗り場に平行にそろえる（最後の 7m でなめらかに） */
  function trail(F,rear0){ let [rx,rz]=rear0; const R=new Array(F.length); for(let i=0;i<F.length;i++){ const dx=F[i][0]-rx, dz=F[i][1]-rz, L=hyp(dx,dz)||1; rx=F[i][0]-dx/L*WB; rz=F[i][1]-dz/L*WB; R[i]=[rx,rz]; } return R; }
  function dense(P,d){ const out=[P[0]]; for(let i=1;i<P.length;i++){ const a=P[i-1],b=P[i],L=hyp(b[0]-a[0],b[1]-a[1]); if(L<1e-4) continue; const n=Math.max(1,Math.ceil(L/d)); for(let k=1;k<=n;k++) out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]); } return out; }
  /* k 番のりばの、入口の車線の終わりから出口の車線の始まりまで。戻り値: F 前輪の点, R 後ろの軸の点, si 停車位置の番号（F の中） */
  function build(k,ent,ext){ const {P,stop}=inner(k), X=P.map(q=>W(q[0],q[1])), a=ent?entry(ent.p,ent.h):[W(U_IN-9,LE),W(U_IN,LE)], b=ext?exit(ext.p,ext.h):[W(UX,V_OUT),W(UX,V_OUT-9)];
    const F1=dense([...a,...X.slice(1,stop+1)],0.5), F2=dense([...X.slice(stop),...b.slice(1)],0.5), si=F1.length-1, h=ent?ent.h:[(a[1][0]-a[0][0]),(a[1][1]-a[0][1])], hl=hyp(h[0],h[1])||1;
    const R1=trail(F1,[a[0][0]-h[0]/hl*WB,a[0][1]-h[1]/hl*WB]);
    const dir=k===8?[EVx,EVz]:east(k)?[EUx,EUz]:[-EUx,-EUz], T=[F1[si][0]-dir[0]*WB,F1[si][1]-dir[1]*WB];
    { const d0=[T[0]-R1[si][0],T[1]-R1[si][1]]; let s=0; for(let i=si;i>=0&&s<7;i--){ const t=1-s/7, w=t*t*(3-2*t); R1[i]=[R1[i][0]+d0[0]*w,R1[i][1]+d0[1]*w]; if(i) s+=hyp(F1[i][0]-F1[i-1][0],F1[i][1]-F1[i-1][1]); }
      for(let i=0;i<=si;i++){ const dx=F1[i][0]-R1[i][0],dz=F1[i][1]-R1[i][1],L=hyp(dx,dz); R1[i]=[F1[i][0]-dx/L*WB,F1[i][1]-dz/L*WB]; } }
    const R2=trail(F2,T); return {F:F1.concat(F2.slice(1)), R:R1.concat(R2.slice(1)), si}; }
  // 停車した車体（中心・向き）
  function parked(k){ const f=k===8?W(U8,V8-FO):W(frontU(k),east(k)?BE:BW), d=k===8?[EVx,EVz]:east(k)?[EUx,EUz]:[-EUx,-EUz]; return {x:f[0]-d[0]*2.55,z:f[1]-d[1]*2.55,dx:d[0],dz:d[1]}; }
  return {W,UV,VE,VW,LE,LW,BE,BW,UX,U8,V8,U_IN,V_OUT,FO,WB,LEN,NOSE,STANDS,east,west,frontU,pole,inner,entry,exit,build,parked,trail,dense,arcTo};
})();
const BusTT = (() => {
  const hyp=Math.hypot, DAY=86400;
  let D=null, E=null, ready=false, loading=null, clock=()=>0, today=()=>{ const d=new Date(Date.now()+9*3600e3); return d.toISOString().slice(0,10); };
  /* ---- 通り道（data/bus_net.bin）: 部品ごとの点の列。1 点 = x,z,y の差（cm）を可変長で ---- */
  function unpack(u8,n){ let p=0; const rd=()=>{ let v=0,s=1,b; do{ b=u8[p++]; v+=(b&127)*s; s*=128; }while(b&128); return v%2?-(v+1)/2:v/2; }; const out=new Array(n);
    for(let i=0;i<n;i++){ const m=rd(); let x=0,z=0,y=0; const P=new Array(m); for(let k=0;k<m;k++){ x+=rd(); z+=rd(); y+=rd(); P[k]=[x/100,y/100,z/100]; } out[i]=P; } return out; }
  function pack(list){ const b=[]; const wr=v=>{ v=Math.round(v); v=v<0?-v*2-1:v*2; while(v>127){ b.push(v%128|128); v=Math.floor(v/128); } b.push(v); };
    for(const P of list){ wr(P.length); let x=0,z=0,y=0; for(const q of P){ const a=Math.round(q[0]*100),h=Math.round(q[1]*100),c=Math.round(q[2]*100); wr(a-x); wr(c-z); wr(h-y); x=a; z=c; y=h; } } return Uint8Array.from(b); }
  const arcs=P=>{ const S=[0]; for(let i=1;i<P.length;i++) S.push(S[i-1]+hyp(P[i][0]-P[i-1][0],P[i][2]-P[i-1][2])); return S; };
  const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  function cut(P,a,b){ const S=arcs(P), L=S[S.length-1]; a=Math.max(0,Math.min(L,a)); b=b==null||b<0?L:Math.max(a,Math.min(L,b)); const at=s=>{ let i=1; while(i<P.length-1&&S[i]<s) i++; return lerp(P[i-1],P[i],(s-S[i-1])/((S[i]-S[i-1])||1)); };
    const out=[at(a)]; for(let i=0;i<P.length;i++) if(S[i]>a+0.05&&S[i]<b-0.05) out.push(P[i]); out.push(at(b)); return out; }
  const dirOf=(P,e)=>{ const n=P.length; let i=e?n-2:1; const o=e?P[n-1]:P[0]; while(i>0&&i<n-1&&hyp(P[i][0]-o[0],P[i][2]-o[2])<1.5) i+=e?-1:1; const q=P[i], s=e?1:-1, dx=(o[0]-q[0])*s, dz=(o[2]-q[2])*s, L=hyp(dx,dz)||1; return [dx/L,dz/L]; };
  function trimEnd(P,V,d){ let l=0; while(P.length>2){ const a=P[P.length-2],b=P[P.length-1],s=hyp(b[0]-a[0],b[2]-a[2]); if(l+s>d){ const q=lerp(b,a,(d-l)/s); P[P.length-1]=q; return; } l+=s; P.pop(); V.pop(); } }
  function trimHead(P,d){ let l=0,i=1; for(;i<P.length-1;i++){ const s=hyp(P[i][0]-P[i-1][0],P[i][2]-P[i-1][2]); if(l+s>d) return [lerp(P[i-1],P[i],(d-l)/s),...P.slice(i)]; l+=s; } return P.slice(-2); }
  // 4m の間に 58° 以上曲がる所（半径 4m 未満。バスは曲がれない）を、前後 h m から向きをそろえた曲線に替える
  function ease(P,V){ for(let pass=0;pass<4;pass++){ const S=arcs(P), L=S.at(-1), spots=[]; let i=0,j=0; const at=s=>{ if(S[i]>s) i=0; while(i<P.length-2&&S[i+1]<s) i++; return lerp(P[i],P[i+1],(s-S[i])/((S[i+1]-S[i])||1)); };
      const Q=[]; for(let s=0;s<=L;s+=2) Q.push(at(s)); for(let k=2;k<Q.length-2;k++){ const a=Math.atan2(Q[k][0]-Q[k-2][0],Q[k][2]-Q[k-2][2]), b=Math.atan2(Q[k+2][0]-Q[k][0],Q[k+2][2]-Q[k][2]), d=Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a))); if(d>1.0){ const q=spots.at(-1); if(q&&k*2-q[1]<14){ q[1]=k*2; if(d>q[2]) q[2]=d; } else spots.push([k*2,k*2,d]); } }
      if(!spots.length) break; const NP=[],NV=[]; let from=0; const h=8+pass*3; for(const [a,b] of spots){ const s0=Math.max(from+0.5,a-h), s1=Math.min(L-0.5,b+h); if(s1<=s0+2) continue; let k=0; for(;k<P.length;k++) if(S[k]>=from&&S[k]<s0){ NP.push(P[k]); NV.push(V[k]); }
          i=0; const A=at(s0),A0=at(Math.max(0,s0-2)),B=at(s1),B1=at(Math.min(L,s1+2)); let hx=A[0]-A0[0],hz=A[2]-A0[2],hl=hyp(hx,hz)||1,kx=B1[0]-B[0],kz=B1[2]-B[2],kl=hyp(kx,kz)||1; hx/=hl;hz/=hl;kx/=kl;kz/=kl; const D0=hyp(B[0]-A[0],B[2]-A[2]), f=Math.max(D0*0.42,(s1-s0)*0.2), n=Math.max(6,Math.ceil((s1-s0)/1.5)); const v=NV.at(-1)||30;
          for(let q=0;q<n;q++){ const t=q/n,u=1-t,w0=u*u*u,w1=3*u*u*t,w2=3*u*t*t,w3=t*t*t; NP.push([A[0]*w0+(A[0]+hx*f)*w1+(B[0]-kx*f)*w2+B[0]*w3,A[1]+(B[1]-A[1])*t,A[2]*w0+(A[2]+hz*f)*w1+(B[2]-kz*f)*w2+B[2]*w3]); NV.push(Math.min(v,25)); } from=s1; }
      for(let k=0;k<P.length;k++) if(S[k]>=from){ NP.push(P[k]); NV.push(V[k]); } P=NP; V=NV; } return {P,V}; }
  /* 部品 [番号, 始め, 終わり]（終わり -1 = 端まで）をつなぐ。横へ移る所・つなぎの無い所は、向きをそろえた曲線で */
  function assemble(leg){ const P=[], V=[], sig=[]; let len=0;
    for(const [e,a,b] of leg){ const src=E.pts[e]; let Q=(a>0||b>=0)?cut(src,a/100,b<0?-1:b/100):src.slice(); const v=E.v[e]; const g=E.sig[e];
      if(P.length){ const o=P[P.length-1], d=hyp(Q[0][0]-o[0],Q[0][2]-o[2]);
        if(d>0.4){ const h0=dirOf(P,1), c0=dirOf(Q,0), c=h0[0]*c0[0]+h0[1]*c0[1], L=arcs(Q).at(-1), ah=(Q[0][0]-o[0])*h0[0]+(Q[0][2]-o[2])*h0[1], back=c>0.9&&d<30?Math.max(2,Math.min(12,18-d/2)):ah<3?Math.min(14,5-ah):1.5;
          trimEnd(P,V,back); if(L>4) Q=trimHead(Q,Math.min(back,L*0.6));
          const A=P[P.length-1], h1=dirOf(P,1), B=Q[0], k1=dirOf(Q,0), D0=hyp(B[0]-A[0],B[2]-A[2]), f=D0*0.4, n=Math.max(4,Math.ceil(D0/1.5));
          for(let k=1;k<n;k++){ const t=k/n,u=1-t,w0=u*u*u,w1=3*u*u*t,w2=3*u*t*t,w3=t*t*t; P.push([A[0]*w0+(A[0]+h1[0]*f)*w1+(B[0]-k1[0]*f)*w2+B[0]*w3, A[1]+(B[1]-A[1])*t, A[2]*w0+(A[2]+h1[1]*f)*w1+(B[2]-k1[1]*f)*w2+B[2]*w3]); V.push(v); }
          P.push(B); V.push(v); }
        }
      else { P.push(Q[0]); V.push(v); }
      for(let k=1;k<Q.length;k++){ P.push(Q[k]); V.push(v); }
      if(g){ const S=arcs(src).at(-1); if((b<0||b/100>=g[2]-1)&&a/100<g[2]) sig.push({x:0,q:cut(src,Math.max(0,g[2]-0.5),g[2]).at(-1),g:g[0],ph:g[1]}); } }
    return {...ease(P,V),sig}; }
  // 点の列 P の上で (x,z) に一番近い所（lo〜hi の間）
  function project(P,S,x,z,lo,hi){ let bd=1e9,bs=0; for(let i=1;i<P.length;i++){ if(S[i]<lo) continue; if(S[i-1]>hi) break; const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[2]-a[2],L=dx*dx+dz*dz; let t=L?((x-a[0])*dx+(z-a[2])*dz)/L:0; t=t<0?0:t>1?1:t; const d=hyp(a[0]+dx*t-x,a[2]+dz*t-z); if(d<bd-1e-6){ bd=d; bs=S[i-1]+Math.sqrt(L)*t; } } return {d:bd,s:bs}; }
  /* 系統の形 p（data/bus_tt.json の pats）を、ひと続きの通り道にする。戻り値: P 点, V 制限速度, R 後ろの軸（広場の中だけ、他は null）, stops 停留所の位置, sig 信号の停止線
     広場ののりばで始まる便は回送の入り、終わる便は回送の出が前後に付く */
  const cacheP=new Map();
  function pathOf(pi){ let r=cacheP.get(pi); if(r) return r; const p=D.pats[pi], st=p.s.map(i=>D.stops[i]), legs=p.l.map(([l,a,b])=>({a,b,...assemble(D.legs[l])})), P=[],V=[],R=[],sig=[],stops=new Array(st.length); let dhIn=0, dhOut=0;
    const add=(Q,v,rr)=>{ for(let i=0;i<Q.length;i++){ if(P.length&&hyp(Q[i][0]-P[P.length-1][0],Q[i][2]-P[P.length-1][2])<0.02) continue; P.push(Q[i]); V.push(Array.isArray(v)?v[i]:v); R.push(rr?rr[i]:null); } };
    const plaza=(k,before,after,i)=>{ const e=before?{p:[before.P.at(-1)[0],before.P.at(-1)[2]],h:dirOf(before.P,1),y:before.P.at(-1)[1]}:null, x=after?{p:[after.P[0][0],after.P[0][2]],h:dirOf(after.P,0),y:after.P[0][1]}:null, g=BusPlaza.build(k,e,x), y0=e?e.y:3.7, y1=x?x.y:y0, n=g.F.length;
      const F=g.F.map((q,j)=>[q[0],y0+(y1-y0)*j/n,q[1]]); const from=P.length; add(F,18,g.R); const q=F[g.si]; stops[i]={i,q,k}; };
    const dh=(l,out)=>{ const a=assemble(D.legs[l]), S=arcs(a.P), L=S.at(-1); if(out){ let n=1; while(n<S.length-1&&S[n]<D.dh.len) n++; return {P:a.P.slice(0,n+1),V:a.V.slice(0,n+1),sig:a.sig.filter(s=>a.P.slice(0,n+1).some(q=>hyp(q[0]-s.q[0],q[2]-s.q[2])<9))}; } let n=0; while(n<S.length-2&&L-S[n+1]>D.dh.len) n++; return {P:a.P.slice(n),V:a.V.slice(n),sig:a.sig.filter(s=>a.P.slice(n).some(q=>hyp(q[0]-s.q[0],q[2]-s.q[2])<9))}; };
    const stand=i=>st[i][2];
    if(stand(0)){ const d=dh(D.dh.in,false); add(d.P,d.V); sig.push(...d.sig); plaza(stand(0),d,legs[0],0); }
    legs.forEach((l,n)=>{ add(l.P,l.V); sig.push(...l.sig); if(stand(l.b)){ const nx=legs[n+1]||dh(D.dh.out,true); plaza(stand(l.b),l,nx,l.b); if(!legs[n+1]){ add(nx.P,nx.V); sig.push(...nx.sig); } } });
    const S=arcs(P); let lo=0; r={P,V,R,S,stops,sig:[],len:S.at(-1)};
    for(let i=0;i<st.length;i++){ let s; if(stops[i]&&stops[i].q){ let b=1e9; for(let j=0;j<P.length;j++) if(S[j]>=lo&&R[j]){ const d=hyp(P[j][0]-stops[i].q[0],P[j][2]-stops[i].q[2]); if(d<b-1e-3&&d<0.6){ b=d; s=S[j]; } if(b<0.02) break; } s=(s??lo); stops[i]={s,d:0,stand:stops[i].k}; }
      else { const nxI=st.findIndex((q,j)=>j>i&&q[2]), nm=st[i+1]; const hi=lo+ (i?hyp(st[i][3]-st[i-1][3],st[i][4]-st[i-1][4]):60)*2.4+450; const q=project(P,S,st[i][3],st[i][4],lo+(i?6:0),hi); s=q.s; stops[i]={s,d:q.d,stand:0}; } lo=s; }
    let ls=-9; for(const g of sig){ const q=project(P,S,g.q[0],g.q[2],Math.max(0,ls),1e9); if(q.d<3&&q.s>ls+1){ r.sig.push({s:q.s,stop:q.s,g:g.g,ph:g.ph}); ls=q.s; } }
    cacheP.set(pi,r); if(cacheP.size>80) cacheP.delete(cacheP.keys().next().value); return r; }
  return {_:{unpack,pack,arcs,cut,assemble,project,pathOf,set(d,e){ D=d; E=e; ready=true; cacheP.clear(); },get D(){ return D; }}};
})();
