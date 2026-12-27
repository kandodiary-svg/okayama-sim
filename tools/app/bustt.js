/* ================= v348: 路線バスの時刻表（BusTT）と、岡山駅東口のバスのりば（BusPlaza） =================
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
      const th=Math.acos(Math.max(-1,Math.min(1,ux*wx+uy*wy))), r0=Array.isArray(R)?R[i]:R; if(th<1e-3||!r0){ out.push(b); continue; }
      const r=i===1?Math.min(r0,Math.max(1,(ul-0.05)/Math.tan(th/2))):r0;   // 車線の終わりが角に近い時は、少し小さく曲がる（丸みの始まりが、車線の終わりより手前へ戻らない）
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
  /* できあがった通り道 path（mkPath の形）の、広場の中とその出入口に、後ろの軸の表 path.R を付ける。stands: [[停留所の arc, のりばの番号]] */
  function attach(path,stands){ const n=path.n, R=path.R=new Float64Array(n*2).fill(NaN), F=i=>[path.P[i*3],path.P[i*3+2]], inn=i=>{ const q=UV(path.P[i*3],path.P[i*3+2]); return q[0]>-75&&q[0]<95&&q[1]>-32&&q[1]<36; };
    for(let a=0;a<n;a++){ if(!inn(a)) continue; let b=a; while(b+1<n&&inn(b+1)) b++; if(b-a>8){ let a0=a; while(a0>0&&path.C[a]-path.C[a0]<30) a0--;   /* 後ろの軸は 30m 手前から引いて来る。広場の端から始めると、曲がりながら入る所で、後ろが約 30cm 横へ飛んで見えた */ const st=stands.map(([s,k])=>{ let i=a; while(i<b&&path.C[i]<s-2.05) i++; return [i,k]; }).filter(([i])=>i>a+1&&i<b), P=[]; for(let i=a0;i<=b;i++) P.push(F(i)); const l=hyp(P[1][0]-P[0][0],P[1][1]-P[0][1])||1; let r=[P[0][0]-(P[1][0]-P[0][0])/l*WB,P[0][1]-(P[1][1]-P[0][1])/l*WB], from=0; const out=[];
        for(const [i,k] of [...st.sort((x,y)=>x[0]-y[0]),[b+1,0]]){ const e=Math.min(b,i)-a0, q=trail(P.slice(from,e+1),r); if(k){ const p=parked(k), T=[P[e][0]-p.dx*WB,P[e][1]-p.dz*WB], d=[T[0]-q[q.length-1][0],T[1]-q[q.length-1][1]]; let s=0; for(let j=q.length-1;j>=0&&s<7;j--){ const t=1-s/7,w=t*t*(3-2*t),f=P[from+j]; const x=q[j][0]+d[0]*w, z=q[j][1]+d[1]*w, L=hyp(f[0]-x,f[1]-z)||1; q[j]=[f[0]-(f[0]-x)/L*WB,f[1]-(f[1]-z)/L*WB]; if(j) s+=hyp(P[from+j][0]-P[from+j-1][0],P[from+j][1]-P[from+j-1][1]); } r=T; } for(let j=from?1:0;j<q.length;j++) out.push(q[j]); from=e; if(!k) break; }
        out.forEach((q,j)=>{ if(a0+j>=a&&a0+j<=b){ R[(a0+j)*2]=q[0]; R[(a0+j)*2+1]=q[1]; } }); } a=b; } return path; }
  /* のりばの案内板の中身。2026-12-25 の平日の便（GTFS）で多い順。11・12 番の宇野バスは時刻の公開データが無く、方面は岡山市の資料とゲームの系統から（推定） */
  const GUIDE={1:[["岡電","岡山ふれあいセンター"],["岡電","新岡山港"],["岡電","三蟠南"],["岡電","桑野営業所"],["岡電","後楽園・藤原団地"]],2:[["岡電","大東"],["岡電","福島・築港元町"],["両備","渋川・玉野市役所（特急）"],["両備","宇野駅"],["両備","岡山南支援学校"]],3:[["岡電","岡山ろうさい病院"],["岡電","岡南飛行場"],["岡電","日赤病院"],["岡電","天満屋"]],4:[["岡電","大学病院"],["岡電","健康づくり財団"],["岡電","新保・万倍"],["岡電","平田・問屋町・北長瀬駅"]],5:[["岡電","重井付属病院"],["岡電","火の見"],["岡電","尾上かみ"],["両備","中庄駅・倉敷駅"]],6:[["中鉄","工業技術センター"],["中鉄","佐山団地"],["中鉄","リハビリセンター前"]],7:[["岡電","津高台・半田山ハイツ"],["岡電","運転免許センター"],["中鉄","国立病院"],["中鉄","免許センター"]],8:[],9:[["岡電","岡電高屋"],["中鉄","天満屋"],["中鉄","真庭市役所・勝山"]],10:[["両備","東山・西大寺"],["両備","西大寺（沖元経由）"],["両備","東区役所前"]],11:[["宇野","四御神・瀬戸駅 ほか"]],12:[["宇野","各方面"]],13:[["岡電","岡山理科大学東門"],["岡電","妙善寺"],["岡電","三野・津島南"]]};
  // 停車した車体（中心・向き）
  function parked(k){ const f=k===8?W(U8,V8-FO):W(frontU(k),east(k)?BE:BW), d=k===8?[EVx,EVz]:east(k)?[EUx,EUz]:[-EUx,-EUz]; return {x:f[0]-d[0]*2.55,z:f[1]-d[1]*2.55,dx:d[0],dz:d[1]}; }
  return {W,UV,VE,VW,LE,LW,BE,BW,UX,U8,V8,U_IN,V_OUT,FO,WB,LEN,NOSE,STANDS,east,west,frontU,pole,inner,entry,exit,build,parked,attach,GUIDE,trail,dense,arcTo};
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
  function assemble(leg,l){ const P=[], V=[], sig=[]; let len=0;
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
      if(g){ const S=arcs(src).at(-1); if((b<0||b/100>=g[2]-1)&&a/100<g[2]) sig.push({x:0,q:cut(src,Math.max(0,g[2]-0.5),g[2]).at(-1),g:g[0],ph:g[1],u:arcs(P).at(-1)-((b<0?S:b/100)-g[2])}); } }
    // 信号の位置 u = 脚の始めからの道のり。同じ所を 2 度通る系統があるので、いちばん近い所を全体から探さず、おおよその道のりの前後 90m だけを、近いほうを優先して見る
    const r={...ease(P,V),sig}, S=arcs(r.P), sc=S.at(-1)/(arcs(P).at(-1)||1), xs=l!==undefined&&D.lsig&&D.lsig[l]; for(const g of sig){ const u=g.u*sc; let bd=1e9, bs=u; for(let w=0;w<90;w+=15) for(const e of w?[u-w,u+w]:[u]){ const q=project(r.P,S,g.q[0],g.q[2],e-8,e+8), d=q.d+Math.abs(q.s-u)*0.03; if(q.d<8&&d<bd){ bd=d; bs=q.s; } } g.u=bs; }
    if(xs) for(const [s,g,ph] of xs) sig.push({x:0,q:cut(r.P,Math.max(0,s-0.5),Math.max(0.1,s)).at(-1),g,ph,u:s});   // v367: 脚の部品から抜けていた信号（tools/pipeline/bus_gtfs/sigfill.mjs）
    sig.sort((a,b)=>a.u-b.u);
    return r; }
  // 点の列 P の上で (x,z) に一番近い所（lo〜hi の間）
  function project(P,S,x,z,lo,hi){ let bd=1e9,bs=0; for(let i=1;i<P.length;i++){ if(S[i]<lo) continue; if(S[i-1]>hi) break; const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[2]-a[2],L=dx*dx+dz*dz; let t=L?((x-a[0])*dx+(z-a[2])*dz)/L:0; t=t<0?0:t>1?1:t; const d=hyp(a[0]+dx*t-x,a[2]+dz*t-z); if(d<bd-1e-6){ bd=d; bs=S[i-1]+Math.sqrt(L)*t; } } return {d:bd,s:bs}; }
  /* 系統の形 p（data/bus_tt.json の pats）を、ひと続きの通り道にする。戻り値: P 点, V 制限速度, R 後ろの軸（広場の中だけ、他は null）, stops 停留所の位置, sig 信号の停止線
     広場ののりばで始まる便は回送の入り、終わる便は回送の出が前後に付く */
  const cacheP=new Map();
  // alt: 終点ののりばがふさがっている時に、代わりに着ける番号
  function pathOf(pi,alt){ const key=alt?pi+"|"+alt:pi; let r=cacheP.get(key); if(r) return r; const p=D.pats[pi], st=p.s.map(i=>D.stops[i]), legs=p.l.map(([l,a,b])=>({a,b,...assemble(D.legs[l],l)})), P=[],V=[],R=[],sig=[],stops=new Array(st.length); let dhIn=0, dhOut=0;
    const add=(Q,v,rr)=>{ for(let i=0;i<Q.length;i++){ if(P.length&&hyp(Q[i][0]-P[P.length-1][0],Q[i][2]-P[P.length-1][2])<0.02) continue; P.push(Q[i]); V.push(Array.isArray(v)?v[i]:v); R.push(rr?rr[i]:null); } };
    const plaza=(k,before,after,i)=>{ const e=before?{p:[before.P.at(-1)[0],before.P.at(-1)[2]],h:dirOf(before.P,1),y:before.P.at(-1)[1]}:null, x=after?{p:[after.P[0][0],after.P[0][2]],h:dirOf(after.P,0),y:after.P[0][1]}:null, g=BusPlaza.build(k,e,x), y0=e?e.y:3.7, y1=x?x.y:y0, n=g.F.length;
      const F=g.F.map((q,j)=>[q[0],y0+(y1-y0)*j/n,q[1]]); const from=P.length; add(F,18,g.R); const q=F[g.si]; stops[i]={i,q,k}; };
    const dh=(l,out)=>{ const a=assemble(D.legs[l],l), S=arcs(a.P), L=S.at(-1); if(out){ let n=1; while(n<S.length-1&&S[n]<D.dh.len) n++; return {P:a.P.slice(0,n+1),V:a.V.slice(0,n+1),sig:a.sig.filter(s=>s.u<=S[n]+3&&a.P.slice(0,n+1).some(q=>hyp(q[0]-s.q[0],q[2]-s.q[2])<9))}; } let n=0; while(n<S.length-2&&L-S[n+1]>D.dh.len) n++; return {P:a.P.slice(n),V:a.V.slice(n),off:S[n],sig:a.sig.filter(s=>s.u>=S[n]&&a.P.slice(n).some(q=>hyp(q[0]-s.q[0],q[2]-s.q[2])<9))}; };
    const note=(L,i0,off)=>{ for(const g of L) sig.push({...g,i0,u:g.u-(off||0)}); };   // i0 = 足し始めの点の番号（信号の道のりは、そこから u）
    const stand=i=>alt&&i===st.length-1?alt:st[i][2];
    if(stand(0)){ const d=dh(D.dh.in,false); const i0=P.length; add(d.P,d.V); note(d.sig,i0,d.off); plaza(stand(0),d,legs[0],0); }
    legs.forEach((l,n)=>{ const i0=Math.max(0,P.length-1); add(l.P,l.V); note(l.sig,i0); if(stand(l.b)){ const nx=legs[n+1]||dh(D.dh.out,true); plaza(stand(l.b),l,nx,l.b); if(!legs[n+1]){ const i1=P.length-1; add(nx.P,nx.V); note(nx.sig,i1); } } });
    const S=arcs(P); let lo=0; r={P,V,R,S,stops,sig:[],len:S.at(-1)};
    for(let i=0;i<st.length;i++){ if(p.x&&p.x.includes(i)){stops[i]={s:lo,d:Infinity,stand:0};continue;} let s; if(stops[i]&&stops[i].q){ let b=1e9; for(let j=0;j<P.length;j++) if(S[j]>=lo&&R[j]){ const d=hyp(P[j][0]-stops[i].q[0],P[j][2]-stops[i].q[2]); if(d<b-1e-3&&d<0.6){ b=d; s=S[j]; } if(b<0.02) break; } s=(s??lo); stops[i]={s,d:0,stand:stops[i].k}; }
      else { const nxI=st.findIndex((q,j)=>j>i&&q[2]), nm=st[i+1]; const hi=lo+ (i?hyp(st[i][3]-st[i-1][3],st[i][4]-st[i-1][4]):60)*2.4+450; let q=project(P,S,st[i][3],st[i][4],lo+(i?6:0),hi); if(!i&&q.s>120&&q.d>12){ const q0=project(P,S,st[0][3],st[0][4],0,120); if(q0.d<q.d+8) q=q0; }   /* 始発の停留所は道の始まりの近く。先で同じ所を回って戻る道（岡山インター）の方を選ばない */ s=q.s; stops[i]={s,d:q.d,stand:0}; } lo=s; }
    let ls=-9; for(const g of sig){ const c=S[Math.min(g.i0,S.length-1)]+g.u, q=project(P,S,g.q[0],g.q[2],Math.max(0,ls,c-25),c+25); if(q.d<8&&q.s>ls+1){ r.sig.push({s:q.s,stop:q.s,g:g.g,ph:g.ph}); ls=q.s; } }
    cacheP.set(key,r); if(cacheP.size>80) cacheP.delete(cacheP.keys().next().value); return r; }
  // Verified game-road continuations, not published vehicle blocks or depot assignments.
  let EXIT_DATA=null;
  function exitData(j){ EXIT_DATA=j&&D&&j.v===1&&j.traffic===D.traffic&&j.net===D.net.n&&j.patterns===D.pats.length?j:null; }
  function exitOf(pi,q){ const e=EXIT_DATA?.paths?.[pi], a=q.P.at(-1); if(!e||!a||Math.hypot(a[0]-e.end[0],a[2]-e.end[2])>.15||Math.abs(a[1]-e.end[1])>.2||e.p.length<2||e.v.length!==e.p.length)return null; return e; }
  /* ---- 読み込み ---- */
  function load(){ return loading||(loading=(async()=>{ const get=async(f,b)=>{ for(let k=0;;k++){ try{ const r=await fetch(f,{cache:"no-cache"}); if(!r.ok) throw new Error(f+" "+r.status); return b?new Uint8Array(await r.arrayBuffer()):await r.json(); }catch(e){ if(k>=2) throw e; await new Promise(q=>setTimeout(q,600*(k+1))); } } };
      const [tt,z,ex]=await Promise.all([get("data/bus_tt.json"),get("data/bus_net.bin",true),fetch("data/bus_exit.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null)]), raw=new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
      D=tt; E={pts:unpack(raw,tt.net.n),v:tt.net.v,sig:tt.net.sig}; exitData(ex); ready=true; return true; })().catch(e=>{ console.warn("bus timetable",e); loading=null; return false; })); }
  /* ---- 日付 → 走る便。データの期間の外（中鉄は 12/30 まで）は、同じ種類の日のうち一番近い日の時刻を使い、断りを付ける ---- */
  const HOL=["2027-01-01","2027-01-11","2027-02-11","2027-02-23","2027-03-21","2027-03-22"], dn=s=>Math.round(Date.parse(s+"T00:00:00Z")/864e5), ds=n=>new Date(n*864e5).toISOString().slice(0,10);
  const kindOf=s=>{ const w=new Date(s+"T00:00:00Z").getUTCDay(); return w===0||HOL.includes(s)?"日祝":w===6?"土曜":"平日"; };
  let DY=null;
  function dayOf(date){ if(DY&&DY.date===date) return DY; const n0=dn(D.from), k=kindOf(date), OPS=["ryobi","okaden","chutetsu"], idx=[], late=[]; let out=false;
    OPS.forEach((op,o)=>{ let i=dn(date)-n0; const e=dn(D.end[op])-n0; if(i<0||i>e){ let j=i<0?0:e; const st=i<0?1:-1; while(j>=0&&j<=e&&(D.kind[j]!==k||(j>=27&&j<=33))) j+=st; i=j; late.push(OPNAME[op]); if(op!=="chutetsu") out=true; } idx.push(i); });
    const trips=[]; D.trips.forEach((t,i)=>{ const o=D.lines[t[1]][0]; if(D.masks[t[4]][idx[o]]==="1") trips.push(i); });
    const ny=date>="2026-12-31"&&date<="2027-01-03", ye=date>="2026-12-28"&&date<="2026-12-30", md=date.slice(5).replace("-","月").replace(/^0/,"").replace(/月0/,"月")+"日"; let note="";
    const lt=late.length&&!out?late.join("・")+"は "+D.end.chutetsu+" までの時刻をもとにしています":"";
    if(ny) note="岡電バスの年末年始の特別ダイヤは反映していません（土日祝日の時刻です）"+(lt?"。"+lt:""); else if(ye) note="岡電バスは年末のため土日祝日の時刻です"; else if(out) note="時刻表のデータの期間（"+D.from+"〜"+D.end.ryobi+"）の外なので、同じ曜日の時刻を基準にしています"; else note=lt;
    DY={date,kind:k,label:md+"（"+k+"）の時刻表",inRange:!out,note,trips,by:null,set:new Set(trips)}; return DY; }
  const OPNAME={ryobi:"両備バス",okaden:"岡電バス",chutetsu:"中鉄バス"}, OPK=["ryobi","okaden","chutetsu"];
  const day=()=>dayOf(today());
  /* ---- 便 ---- */
  const TC=new Map();
  function times(i){ let r=TC.get(i); if(r) return r; const t=D.trips[i], o=D.prof[t[3]], n=D.pats[t[0]].s.length, arr=new Array(n), dep=new Array(n); arr[0]=t[2]-o[0]; dep[0]=t[2]; for(let k=1;k<n;k++){ arr[k]=t[2]+o[k*2-1]; dep[k]=arr[k]+o[k*2]; } r={arr,dep}; TC.set(i,r); if(TC.size>4000) TC.clear(); return r; }
  function destAt(i,k){ const L=D.dprof[D.trips[i][5]]; let q=L[1]; for(let j=0;j<L.length;j+=2) if(L[j]<=k) q=L[j+1]; return clean(D.dests[q]); }
  const clean=s=>s.replace(/【特急】/,"特急 ").replace(/\s+[A-Za-z][A-Za-z .&'-]*$/,"").replace(/\s*\/\s*/g,"・").trim();
  const stopName=k=>D.names[D.stops[k][1]].replace(/[Ａ-Ｚ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
  const boardOK=(i,k)=>{ const p=D.pats[D.trips[i][0]]; return k<p.s.length-1&&D.bprof[D.trips[i][6]][k*2]!=="1"&&!(p.x&&p.x.includes(k)); }, alightOK=(i,k)=>{ const x=D.pats[D.trips[i][0]].x; return k>0&&D.bprof[D.trips[i][6]][k*2+1]!=="1"&&!(x&&x.includes(k)); };   // v363: pats の x = 通り道から 100m 以上離れていて、どの便も停まれない停留所
  // 両備の GTFS の系統名は「314 岡山駅→天満屋・東山→西大寺」の形: 頭の番号だけを系統番号に、残りは経路の説明に
  const lineInfo=i=>{ const l=D.lines[D.trips[i][1]], op=OPK[l[0]], m=/^([A-Z]?\d+)(?=[ _]|$)/.exec(l[1]||""); return {op,opName:OPNAME[op],no:m?m[1]:"",via:(l[1]||"").slice(m?m[0].length:0).replace(/^[ _]+/,""),line:l[2]||""}; };
  let STOPS=null, IDX=null, NAMES=null;
  function stops(){ if(!STOPS&&D){ STOPS=D.stops.map((s,k)=>({k,id:s[0],name:stopName(k),stand:s[2]||null,x:s[3],z:s[4]})); for(const s of STOPS) { const p=s.stand?BusPlaza.pole(s.stand):BusStops.by(s.id); if(p){ s.x=p.x; s.z=p.z; } } IDX=new Map(STOPS.map(s=>[s.id,s.k])); NAMES=new Map(); for(const s of STOPS) (NAMES.get(s.name)||NAMES.set(s.name,[]).get(s.name)).push(s.k); } return STOPS||[]; }
  const keys=q=>{ stops(); if(Array.isArray(q)) return q.flatMap(keys); if(typeof q==="number") return [q]; return IDX.has(q)?[IDX.get(q)]:NAMES.get(q)||[]; };
  // その日の、停留所ごとの便（発車の早い順）
  function table(d){ if(d.by) return d.by; const by=D.stops.map(()=>[]); for(const i of d.trips){ const p=D.pats[D.trips[i][0]].s, T=times(i); for(let k=0;k<p.length;k++) by[p[k]].push([i,k,T.dep[k]]); } for(const L of by) L.sort((a,b)=>a[2]-b[2]); return d.by=by; }
  let live=()=>null, due=()=>false;   // due(便, 何番目): 時刻は過ぎたが、待っている停留所へこれから来る便
  function row(i,k){ const T=times(i), l=lineInfo(i), s=stops()[D.pats[D.trips[i][0]].s[k]], v=live(i); return {trip:i,i:k,...l,dest:destAt(i,k),stand:s.stand,stop:s,arr:T.arr[k],dep:T.dep[k],late:v?v.late||0:0,real:!!v}; }
  const near0=(t)=>((t%DAY)+DAY)%DAY;
  function next(q,t,n=5,filter){ if(!ready) return []; t=near0(t??clock()); const by=table(day()), out=[], seen=new Set(); for(const k of keys(q)) for(const [i,j,dep] of by[k]){ if(dep<t-1800) continue; { const v=live(i); if(v?v.passed>=j:dep<t-30&&!due(i,j)) continue; } if(!boardOK(i,j)) continue;   // v365: 遅れて走っている便は、出るまで一覧に残す
      if(seen.has(i)) continue; const r=row(i,j); if(filter&&!filter(r)) continue; seen.add(i); out.push(r); if(!Array.isArray(q)&&out.length>=n*3) break; } out.sort((a,b)=>a.dep-b.dep); return out.slice(0,n); }
  function trip(i){ if(!ready||!D.trips[i]) return null; const T=times(i), p=D.pats[D.trips[i][0]].s; return {trip:i,...lineInfo(i),dest:destAt(i,0),stops:p.map((k,j)=>{ const s=stops()[k]; return {id:s.id,name:s.name,stand:s.stand,x:s.x,z:s.z,arr:T.arr[j],dep:T.dep[j],board:boardOK(i,j),alight:alightOK(i,j)}; })}; }
  function between(a,b,t,n=5){ if(!ready) return []; const B=new Set(keys(b)); return next(Array.isArray(a)?a:[a],t,1e9).map(r=>{ const p=D.pats[D.trips[r.trip][0]].s; for(let j=r.i+1;j<p.length;j++) if(B.has(p[j])&&alightOK(r.trip,j)) return {...r,j,arrB:times(r.trip).arr[j],stopB:stops()[p[j]]}; return null; }).filter(Boolean).slice(0,n); }
  // 時刻表から計算した、時刻 t の位置（通り道の上の距離）
  function arcAt(i,t){ const T=times(i), r=pathOf(D.trips[i][0]), n=T.arr.length; if(t<=T.dep[0]) return {s:r.stops[0].s,i:0,state:t<T.dep[0]-240?"before":"stop"}; for(let k=1;k<n;k++){ if(t<T.arr[k]||k===n-1&&t<=T.arr[k]){ const a=r.stops[k-1].s,b=r.stops[k].s,d0=T.dep[k-1],d=Math.max(20,T.arr[k]-d0); return {s:a+(b-a)*Math.min(1,(t-d0)/d),i:k,state:"run"}; } if(t<=T.dep[k]) return {s:r.stops[k].s,i:k,state:"stop"}; } return {s:r.stops[n-1].s,i:n-1,state:t<T.arr[n-1]+40?"stop":"done"}; }
  function ptAt(r,s){ const S=r.S; let lo=0,hi=S.length-1; while(hi-lo>1){ const m=(lo+hi)>>1; if(S[m]<=s) lo=m; else hi=m; } const a=r.P[lo],b=r.P[hi],t=(s-S[lo])/((S[hi]-S[lo])||1),L=hyp(b[0]-a[0],b[2]-a[2])||1; return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,z:a[2]+(b[2]-a[2])*t,hx:(b[0]-a[0])/L,hz:(b[2]-a[2])/L}; }
  function where(i,t){ const v=live(i); if(v) return {state:v.state,i:v.i,x:v.x,z:v.z,hx:v.hx,hz:v.hz,real:true}; const q=arcAt(i,near0(t??clock())), p=ptAt(pathOf(D.trips[i][0]),q.s); return {state:q.state,i:q.i,x:p.x,z:p.z,hx:p.hx,hz:p.hz,real:false}; }
  function path(i,a=0,b=1e9){ const r=pathOf(D.trips[i][0]), n=r.stops.length, s0=r.stops[Math.max(0,a)].s, s1=r.stops[Math.min(n-1,b)].s, out=[]; const A=ptAt(r,s0),B=ptAt(r,s1); out.push([A.x,A.z]); for(let k=0;k<r.P.length;k++) if(r.S[k]>s0+0.5&&r.S[k]<s1-0.5) out.push([r.P[k][0],r.P[k][2]]); out.push([B.x,B.z]); return out; }
  /* 東口ののりばごとの、その日の着発の並び [便, 何番目, 着, 発, 種類]。種類: 始 この便はここから / 終 ここまで / 通 途中
     始発の便は前の便が出てから入る（早くても発車の 150 秒前）。着いた便の後、12 分以内に同じ会社・同じのりばから出る始発があり、間に他の便が無ければ、同じ車両がそのまま待つ（折り返し。推定） */
  function stands(d=day()){ if(d.st) return d.st; const S={}; for(const i of d.trips){ const p=D.pats[D.trips[i][0]], T=times(i), n=p.s.length; p.s.forEach((k,j)=>{ const q=D.stops[k][2]; if(q) (S[q]||(S[q]=[])).push({trip:i,j,arr:T.arr[j],dep:T.dep[j],kind:j===0?"始":j===n-1?"終":"通"}); }); }
    const link=new Map(), from=new Map(), lead=new Map(), hold=new Map(), alt=new Set();
    for(const k in S){ const L=S[k].sort((a,b)=>a.dep-b.dep||({"終":0,"通":1,"始":2})[a.kind]-({"終":0,"通":1,"始":2})[b.kind]); let free=-1e9;
      L.forEach((e,q)=>{ const nx=L[q+1]; if(e.kind==="終"&&nx&&nx.kind==="始"&&lineInfo(e.trip).op===lineInfo(nx.trip).op&&nx.dep-e.arr>=60&&nx.dep-e.arr<=720){ link.set(e.trip,nx.trip); from.set(nx.trip,e.trip); }
        else if(e.kind==="終"&&nx&&nx.kind==="始"&&nx.dep-e.arr<150){ alt.add(e.trip); hold.set(e.trip,30); return; }   // 着いてすぐ別の便がここから出る: 着く便は降車場か空いているのりばに着け、出る便が先に入る（推定）
        if(e.kind==="始") lead.set(e.trip,Math.max(20,Math.min(150,e.dep-free-12))); if(e.kind==="終") hold.set(e.trip,Math.max(18,Math.min(40,nx?nx.arr-e.arr-20:40))); free=e.kind==="終"?e.arr+hold.get(e.trip)+6:e.dep+6; }); }
    return d.st={S,link,from,lead,hold,alt}; }
  return {get ready(){ return ready; },load,day,next,trip,between,where,path,get stops(){ return stops(); },near(x,z,r){ return stops().map(s=>({s,d:hyp(s.x-x,s.z-z)})).filter(q=>q.d<=r).sort((a,b)=>a.d-b.d); },
    timetable(q){ const by=table(day()), out=[], seen=new Set(); for(const k of keys(q)) for(const [i,j] of by[k]) if(boardOK(i,j)&&!seen.has(i)){ seen.add(i); out.push(row(i,j)); } return out.sort((a,b)=>a.dep-b.dep); },
    board:()=>null, bind(h){ if(h.clock) clock=h.clock; if(h.today) today=h.today; if(h.live) live=h.live; if(h.due) due=h.due; if(h.board) this.board=h.board; DY=null; }, get credit(){ return D?D.src+"、"+D.acquired+" 取得":""; }, OPNAME,
    _:{by:()=>table(day()),unpack,pack,arcs,cut,assemble,project,pathOf,ptAt,arcAt,times,stands,dayOf,destAt,exitOf,exitData,set(d,e){ D=d; E=e; EXIT_DATA=null; ready=true; cacheP.clear(); },get D(){ return D; }}};
})();
/* ================= v363: 街のバス停の位置と停まる所（BusStops） =================
   data/bus_stops.json（tools/pipeline/bus_gtfs/stopfit.js が、描いている路面と歩道から決めた物）: 標柱は進む向きの左の歩道の縁、停まる車体は縁から約 0.3m、前扉が標柱のすぐ手前。
   時刻表のバス・宇野バス・バス運転・ほかのモードの街のバスが、同じ標柱と同じ停車位置を使う。ここも画面（THREE）を使わない計算だけ */
const BusStops = (() => {
  const hyp=Math.hypot, RAMP=[8,10,12,15,18,22,27,33,40,50,62], A0=-4.4, A1=3.2, DOOR=4.6; let J=null, loading=null, L=[], IDX=new Map(), G=null;   // A0〜A1 = 停車した車体の中心から測った、まっすぐな部分（後ろの軸 -2.75、前の軸 +2.55）
  const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  // 横へ d m 動くのに要る長さ（傾き約 12 度まで、曲がり半径 25m 以上）
  const want=d=>Math.max(12,7*d,Math.sqrt(150*d)), pick=L=>{ let k=0; while(k<RAMP.length-1&&RAMP[k]<L) k++; return k; };
  /* 点の列 T（[x,y,z]、始めからの道のり ST）を、停車位置 b = [中心x, 中心z, 向きx, 向きz] にまっすぐ入り、また元の線へ戻るように曲げる。
     s0 = 停車した車体の中心のだいたいの道のり、ri・ro = 入る・出るのに使う長さ。戻り値 = 停車した車体の中心に一番近い点の番号（小数） */
  function pull(T,ST,b,s0,ri,ro){ const n=T.length; let bi=-1,bd=1e9; for(let k=0;k<n;k++){ const e=ST[k]-s0; if(e<-36) continue; if(e>36) break; const k1=Math.min(n-1,k+1), k0=k1-1, dx=T[k1][0]-T[k0][0], dz=T[k1][2]-T[k0][2]; if(dx*b[2]+dz*b[3]<=0) continue; const d=Math.abs((T[k][0]-b[0])*b[2]+(T[k][2]-b[1])*b[3])+Math.abs(e)*0.02; if(d<bd){ bd=d; bi=k; } }
    if(bi<0||bd>8) return -1; const u0=(T[bi][0]-b[0])*b[2]+(T[bi][2]-b[1])*b[3], sB=ST[bi]-u0;
    for(let k=0;k<n;k++){ const e=ST[k]-sB; if(e<A0-ri) continue; if(e>A1+ro) break; const w=e<A0?sm((e-A0+ri)/ri):e>A1?sm((A1+ro-e)/ro):1; if(w<=0) continue; const p=T[k]; let u=(p[0]-b[0])*b[2]+(p[2]-b[1])*b[3]; if(e>=A0&&e<=A1) u=e; else if(e<A0) u=Math.min(u,A0-(A0-e)*0.5); else u=Math.max(u,A1+(e-A1)*0.5); T[k]=[p[0]+(b[0]+b[2]*u-p[0])*w,p[1],p[2]+(b[1]+b[3]*u-p[2])*w]; }
    let j=0; while(j<n-2&&ST[j+1]<sB) j++; return j+Math.max(0,Math.min(1,(sB-ST[j])/((ST[j+1]-ST[j])||1))); }
  // 車体の中心の道のり（元の線の上）を、停留所の近くの点から
  const code=(pi,j)=>{ const c=J&&J.pat&&J.pat[pi]; return c&&c.length>j*3+2?c.slice(j*3,j*3+3):null; };
  function set(d){ J=d; L=(J.stops||[]).map((s,k)=>({k,id:s[0],name:s[1],op:s[2],x:s[3],z:s[4],y:s[5],b:s[6],wx:s[7],wz:s[8],pv:s[10]||null})); IDX=new Map(L.map(s=>[s.id,s])); G=new Map(); for(const s of L){ const q=Math.floor(s.x/64)+","+Math.floor(s.z/64); (G.get(q)||G.set(q,[]).get(q)).push(s); } }
  function load(){ return loading||(loading=(async()=>{ for(let k=0;;k++){ try{ const r=await fetch("data/bus_stops.json",{cache:"no-cache"}); if(!r.ok) throw new Error("bus_stops "+r.status); set(await r.json()); return true; }catch(e){ if(k>=2){ console.warn("bus stops",e); loading=null; return false; } await new Promise(q=>setTimeout(q,600*(k+1))); } } })()); }
  function near(x,z,r){ const o=[]; if(!G) return o; const a=Math.floor((x-r)/64),b=Math.floor((x+r)/64),c=Math.floor((z-r)/64),e=Math.floor((z+r)/64); for(let i=a;i<=b;i++) for(let j=c;j<=e;j++) for(const s of G.get(i+","+j)||[]){ const d=hyp(s.x-x,s.z-z); if(d<=r) o.push({s,d}); } return o.sort((p,q)=>p.d-q.d); }
  /* v370: 物を置かない所。停まったバスの扉の前（中扉 u −2.2 〜 前扉 u 6.4）と、待つ所から扉までの通り道（車体の横 1.2〜3.1m）と、車体そのものの場所と、待つ所のまわり 0.5m。
     電柱・街灯・木・看板が扉の真ん前に立っていて、乗り降りする所をふさいでいた（岡大西門など）。r = 物の半径 */
  const zone=(b,x,z,r)=>{ const dx=x-b[0],dz=z-b[1]; if(dx>14||dx<-14||dz>14||dz<-14) return false; const u=dx*b[2]+dz*b[3], o=dx*b[3]-dz*b[2]; return o>-1.35-r&&o<1.45+r&&u>-7&&u<8||o>0&&o<3.1+r&&u>-2.2-r&&u<6.4+r; };
  function keep(x,z,r=0,y){ if(!G||KEEP0) return false; const X=Math.floor(x/64),Z=Math.floor(z/64),fx=x-X*64,fz=z-Z*64; for(let i=fx<14?X-1:X,i1=fx>50?X+1:X;i<=i1;i++) for(let j=fz<14?Z-1:Z,j1=fz>50?Z+1:Z;j<=j1;j++) for(const s of G.get(i+","+j)||[]) if(!(y!==undefined&&Math.abs(s.y-y)>4)) { if(Math.abs(s.wx-x)<0.5+r&&Math.abs(s.wz-z)<0.5+r&&hyp(s.wx-x,s.wz-z)<0.5+r) return s; for(const b of s.b) if(zone(b,x,z,r)) return s; } return false; }
  /* 置けない所に立つ物の、いちばん近い置ける所 [x,z]（ずらさなくてよければ同じ所、無ければ null）。歩道の奥へ、だめなら前後へ。ok = ほかの条件 */
  function shift(x,z,r,ok,y){ const s=keep(x,z,r,y); if(!s) return [x,z]; const b=s.b.find(b=>zone(b,x,z,r))||s.b[0], px=b[3], pz=-b[2]; for(let d=0.25;d<=9;d+=0.25) for(const [e,f] of [[d,0],[d*0.7,d*0.7],[d*0.7,-d*0.7],[0,d],[0,-d]]){ const q=x+px*e+b[2]*f, w=z+pz*e+b[3]*f; if(!keep(q,w,r,y)&&ok(q,w)) return [q,w]; } return null; }
  const KEEP0=typeof location!=="undefined"&&/[?&]stopkeep=0/.test(location.search);
  /* 系統 pi の j 番目の停留所 id の停まり方 {b, ri, ro}。位置の表に無い・車線の版が違う時は、横の動きの大きさから長さを決める */
  function berth(id,pi,j,T,ST,s0,ver){ const s=IDX.get(id); if(!s||!s.b.length) return null; const c=J.ver===ver?code(pi,j):null; if(c==="---") return null; if(c) return {b:s.b[+c[0]]||s.b[0],ri:RAMP[parseInt(c[1],36)],ro:RAMP[parseInt(c[2],36)]};
    let k=0; while(k<T.length-2&&ST[k+1]<s0) k++; const dx=T[k+1][0]-T[k][0],dz=T[k+1][2]-T[k][2],l=hyp(dx,dz)||1; let b=null; for(const q of s.b) if((q[2]*dx+q[3]*dz)/l>0.7){ b=q; break; } if(!b) return null; const d=Math.abs((T[k][0]-b[0])*b[3]-(T[k][2]-b[1])*b[2]); if(d>14) return null; const m=RAMP[pick(want(d))]; return {b,ri:m,ro:m}; }
  /* バス運転・宇野バスの系統 R（path・stops・signals）を、同じ標柱と停車位置に合わせる。J.routes = {系統: [[停留所の番目, 停留所の番号, 入る・出る長さの番号, 名前, 車体の中心の道のり − 元の arc]]} */
  function seat(R){ if(!J||R._seat) return R; const Q=J.routes&&J.routes[R.key]; if(!Q) return R; R._seat=true; const T=R.path, S=[0]; let n=T.length; for(let k=1;k<n;k++) S.push(S[k-1]+hyp(T[k][0]-T[k-1][0],T[k][2]-T[k-1][2])); R._base={path:T.slice(),arc:R.stops.map(s=>s.arc),pole:R.stops.map(s=>s.pole)}; const got=[];
    // 終点が標柱から離れた車道で終わる系統（西大寺線の東山）: 終わりの 30m を、同じ向き・同じ名前の標柱の停車位置へなめらかに寄せる道に置きかえる
    { const m=R.stops.length-1, s=R.stops[m], nm=s&&s.name.replace(/[\s（(].*$/,""); if(s&&!s.bay&&s.pole&&S[n-1]-s.arc<6){ let i0=n-2; while(i0>1&&S[n-1]-S[i0]<30) i0--; const e=T[i0], f=T[Math.max(0,i0-3)], l=hyp(e[0]-f[0],e[2]-f[2])||1, ux=(e[0]-f[0])/l, uz=(e[2]-f[2])/l; let q=null; { const w=Q.find(q=>q[0]===m), c=w&&IDX.get(w[1]); for(const {s:b,d} of near(s.pole[0],s.pole[1],30)) if((!c||b===c)&&b.name.startsWith(nm)&&b.b[0][2]*ux+b.b[0][3]*uz>0.6&&(!q||d<q.d)) q={b,d}; if(q&&(q.b.b[0][0]-T[n-1][0])*q.b.b[0][2]+(q.b.b[0][1]-T[n-1][2])*q.b.b[0][3]<2) q=null; }
        if(q&&!(R.signals||[]).some(g=>(g.stop??g.s)>S[i0])){ const b=q.b.b[0], x1=b[0]-b[2]*6, z1=b[1]-b[3]*6, L=hyp(x1-e[0],z1-e[2]); if((x1-e[0])*ux+(z1-e[2])*uz>12){ T.length=i0+1; S.length=i0+1; const y1=q.b.y, add=(x,z,y)=>{ const p=T[T.length-1], o=e.slice(); o[0]=x; o[1]=y; o[2]=z; S.push(S[S.length-1]+hyp(x-p[0],z-p[2])); T.push(o); }, N=Math.ceil(L/1.25);
          for(let k=1;k<=N;k++){ const w=k/N, a=w*w, c=a*w, h1=2*c-3*a+1, h2=c-2*a+w, h3=3*a-2*c, h4=c-a; add(h1*e[0]+h2*ux*L+h3*x1+h4*b[2]*L,h1*e[2]+h2*uz*L+h3*z1+h4*b[3]*L,e[1]+((typeof Car!=="undefined"&&Car.G?Car.hAt(b[0],b[1],y1):y1)-e[1])*w); } const yb=T[T.length-1][1]; for(let u=1.25;u<=11.4;u+=1.25) add(x1+b[2]*u,z1+b[3]*u,yb); s.arc=S[S.length-1]-0.6; s.pole=[q.b.x,q.b.z]; s.sid=q.b.id; n=T.length; } } } }
    for(const [j,id,ri,ro,name,ds] of Q){ const s=R.stops[j], b=IDX.get(id); if(!s||s.name!==name||!b||s.bay) continue; const c=pull(T,S,b.b[0],s.arc+ds,RAMP[ri],RAMP[ro]); if(c<0) continue; got.push([s,c,b]); }
    if(!got.length) return R; const C=[0]; for(let k=1;k<n;k++) C.push(C[k-1]+hyp(T[k][0]-T[k-1][0],T[k][2]-T[k-1][2])); let k=0; const at=c=>{ const a=Math.min(n-2,Math.floor(c)); return C[a]+(C[a+1]-C[a])*(c-a); }, map=v=>{ if(v>=S[n-1]) return C[n-1]+v-S[n-1]; while(k>0&&S[k]>v) k--; while(k<n-2&&S[k+1]<v) k++; return at(k+(v-S[k])/((S[k+1]-S[k])||1)); };
    for(const s of R.stops) s.arc=map(s.arc); for(const g of R.signals||[]){ if(g.stop!=null) g.stop=map(g.stop); g.s=map(g.s); } for(const [s,c,b] of got){ s.arc=at(c)+DOOR; s.pole=[b.x,b.z]; s.sid=b.id; }
    return R; }
  return {RAMP,DOOR,want,pick,pull,seat,set,load,near,berth,keep,shift,get ready(){ return !!J; },get list(){ return L; },get J(){ return J; },by:id=>IDX.get(id)||null,lead(pi){ const k=J&&J.lead&&J.lead.of[pi]; return k==null||k<0?null:J.lead.L[k]; }};
})();
