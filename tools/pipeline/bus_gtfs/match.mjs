// 2. 各経路（GTFS の shape と停留所）を街の車線（data/traffic.json）に合わせる。Viterbi: 車線の上の候補を、道のりが合うようにつなぐ
import fs from "node:fs";
const W=process.argv[2]||"/tmp/busw", {lanes,conns}=JSON.parse(fs.readFileSync(W+"/lanes.json")), pats=JSON.parse(fs.readFileSync(W+"/pat.json"));
const hyp=Math.hypot;
const mk=a=>{ const P=[]; for(let i=0;i<a.length;i+=3) P.push([a[i],a[i+2]]); const S=[0]; for(let i=1;i<P.length;i++) S.push(S[i-1]+hyp(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])); return {P,S,L:S.at(-1)}; };
const LN=lanes.map((l,i)=>({i,c:l[0],v:l[1],n:l[2],k:l[3],fr:l[4],to:l[5],...mk(l[7]),out:[],sib:[]}));
const CN=conns.map((c,i)=>({i,a:c[0],b:c[1],k:c[2],...mk(c[3])})); for(const c of CN) if(LN[c.a]&&LN[c.b]) LN[c.a].out.push(c);
{ const m=new Map(); for(const l of LN) if(l.n>1){ const k=l.fr+">"+l.to; (m.get(k)||m.set(k,[]).get(k)).push(l); } for(const g of m.values()) for(const l of g) l.sib=g.filter(q=>q!==l&&hyp(q.P[0][0]-l.P[0][0],q.P[0][1]-l.P[0][1])<13); }
// 車のデータにつなぎが無い所（元の車線データの抜け。バスは実際に通る）: 同じ交差点から出る車線へ、なめらかな曲線でつなぐ
export const bez=(a,ha,b,hb)=>{ const d=hyp(b[0]-a[0],b[1]-a[1])*0.4, p1=[a[0]+ha[0]*d,a[1]+ha[1]*d], p2=[b[0]-hb[0]*d,b[1]-hb[1]*d], out=[]; const n=Math.max(4,Math.ceil(d*2.5/2)); for(let i=0;i<=n;i++){ const t=i/n,u=1-t; out.push(a[0]*u*u*u+3*p1[0]*u*u*t+3*p2[0]*u*t*t+b[0]*t*t*t,0,a[1]*u*u*u+3*p1[1]*u*u*t+3*p2[1]*u*t*t+b[1]*t*t*t); } return out; };
const hd=(P,e)=>{ const n=P.length, a=e?P[Math.max(0,n-3)]:P[0], b=e?P[n-1]:P[Math.min(2,n-1)], h=hyp(b[0]-a[0],b[1]-a[1])||1; return [(b[0]-a[0])/h,(b[1]-a[1])/h]; };
{ const fr=new Map(); for(const l of LN) (fr.get(l.fr)||fr.set(l.fr,[]).get(l.fr)).push(l); let add=0; const syn=[];
  for(const l of LN){ if(!"pst".includes(l.c)) continue; const has=new Set(l.out.map(c=>c.b)); for(const m of fr.get(l.to)||[]){ if(!"pst".includes(m.c)||m.to===l.fr||has.has(m.i)) continue; const a=l.P.at(-1),b=m.P[0],d=hyp(b[0]-a[0],b[1]-a[1]); if(d>55) continue; const ha=hd(l.P,1),hb=hd(m.P,0),c=ha[0]*hb[0]+ha[1]*hb[1]; if(c<-0.35) continue; if(c>0.8&&l.out.length&&Math.min(l.k,l.n-1)!==Math.min(m.k,m.n-1)) continue; if((b[0]-a[0])*ha[0]+(b[1]-a[1])*ha[1]<-3) continue;
      const pts=bez(a,ha,b,hb), q={i:CN.length+syn.length,a:l.i,b:m.i,k:"x",...mk(pts),pts}; syn.push(q); add++; } }
  for(const q of syn){ CN.push(q); LN[q.a].out.push(q); } fs.writeFileSync(W+"/syn.json",JSON.stringify(syn.map(q=>[q.a,q.b,"x",q.pts.map(v=>+v.toFixed(2))]))); console.log("足したつなぎ",add); }
const GR=24, grid=new Map();
for(const l of LN) for(let i=1;i<l.P.length;i++){ const a=l.P[i-1],b=l.P[i],n=Math.max(1,Math.ceil((l.S[i]-l.S[i-1])/8)); for(let k=0;k<=n;k++){ const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n,key=Math.floor(x/GR)+","+Math.floor(z/GR); let s=grid.get(key); if(!s) grid.set(key,s=new Set()); s.add(l.i); } }
const cgrid=new Map(); for(const c of CN) for(let s=0;s<=c.L;s+=6){ let i=1; while(i<c.P.length-1&&c.S[i]<s) i++; const x=c.P[i][0],z=c.P[i][1],key=Math.floor(x/GR)+","+Math.floor(z/GR); let q=cgrid.get(key); if(!q) cgrid.set(key,q=[]); q.push([x,z]); }
const inX=(x,z)=>{ for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){ const q=cgrid.get((Math.floor(x/GR)+i)+","+(Math.floor(z/GR)+j)); if(q) for(const c of q) if(hyp(c[0]-x,c[1]-z)<13) return true; } return false; };
function proj(o,x,z,lo=-1,hi=1e9){ let bd=1e9,bs=0,bi=1; for(let i=1;i<o.P.length;i++){ if(o.S[i]<lo||o.S[i-1]>hi) continue; const a=o.P[i-1],b=o.P[i],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz; let t=L?((x-a[0])*dx+(z-a[1])*dz)/L:0; t=t<0?0:t>1?1:t; const d=hyp(a[0]+dx*t-x,a[1]+dz*t-z); if(d<bd){ bd=d; bs=o.S[i-1]+Math.sqrt(L)*t; bi=i; } } const a=o.P[bi-1],b=o.P[bi],h=hyp(b[0]-a[0],b[1]-a[1])||1; return {d:bd,s:bs,hx:(b[0]-a[0])/h,hz:(b[1]-a[1])/h}; }
function cands(x,z,hx,hz,R=26){ const out=[],seen=new Set(); for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){ const s=grid.get((Math.floor(x/GR)+i)+","+(Math.floor(z/GR)+j)); if(s) for(const q of s){ if(seen.has(q)) continue; seen.add(q); const l=LN[q],p=proj(l,x,z); if(p.d>R) continue; const c=p.hx*hx+p.hz*hz; if(c<0.35) continue; out.push({l:q,s:p.s,d:p.d,e:p.d*p.d/110+(1-c)*3+(l.n-1-l.k)*0.35+(l.c==="r"||l.c==="v"?0.7:0)}); } } out.sort((a,b)=>a.e-b.e); return out.slice(0,9); }
const LIM=150, rc=new Map();
function reach(a){ let m=rc.get(a); if(m) return m; m=new Map(); const Q=[[0,a,-1,0]]; const best=new Map([[a,0]]);
  while(Q.length){ let bi=0; for(let i=1;i<Q.length;i++) if(Q[i][3]<Q[bi][3]) bi=i; const [d,l,,c0]=Q.splice(bi,1)[0]; if((best.get(l)??1e9)<c0&&l!==a) continue;
    for(const c of LN[l].out){ const d2=d+c.L, pen=c.k==="s"?0:c.k==="u"?60:c.k==="x"?9:4, cc=c0+c.L+pen; if(d2>LIM) continue; const o=m.get(c.b); if(!o||o.c>cc){ m.set(c.b,{d:d2,c:cc,via:c.i,prev:l}); const d3=d2+LN[c.b].L; if(d3<LIM&&(best.get(c.b)??1e9)>cc+LN[c.b].L){ best.set(c.b,cc+LN[c.b].L); Q.push([d3,c.b,c.i,cc+LN[c.b].L]); } } } }
  rc.set(a,m); return m; }
// 岡山駅東口の出口・入口の車線
// 車線の番号は traffic.json を作り直すと変わるので、広場を出入りする道の断面 [x,z, 向き x,z, 半幅] を通る車線を選ぶ
const across=L=>{ const r=new Set(); for(const [x,z,hx,hz,w] of L) for(const l of LN){ if(!"pst".includes(l.c)) continue; for(let i=1;i<l.P.length;i++){ const a=l.P[i-1],b=l.P[i], u=(a[0]-x)*hx+(a[1]-z)*hz, v=(b[0]-x)*hx+(b[1]-z)*hz; if(u>0||v<=0) continue; const t=-u/(v-u), d=Math.abs((a[0]+(b[0]-a[0])*t-x)*hz-(a[1]+(b[1]-a[1])*t-z)*hx); if(d<w){ r.add(l.i); break; } } } return [...r]; };
const EXITS=across([[45,-14,1,-0.02,8],[-49,100,-0.1,0.995,9],[-33,-105,0.23,-0.973,9]]), ENTRIES=across([[-59,100,0.09,-0.996,9],[-28,6,-1,0,8],[-45,-26,0.02,1,8],[-52,-30,0.1,-0.995,8]]); console.log("広場の出口",EXITS.join(),"入口",ENTRIES.join());
const Z0=[-75,20], ZR=78, OFFE=7, SW=22, ST=12;
function dense(P,st){ const o=mk(P.flatMap(p=>[p[0],0,p[1]])), out=[]; const n=Math.max(1,Math.round(o.L/st)); let i=1; for(let k=0;k<=n;k++){ const s=o.L*k/n; while(i<o.P.length-1&&o.S[i]<s) i++; const h=o.S[i]-o.S[i-1]||1,t=(s-o.S[i-1])/h,a=o.P[i-1],b=o.P[i]; out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); } return out; }
const farR=new Map(); function reachFar(a,lim){ const kk=a+"|"+lim; let m=farR.get(kk); if(m) return m; m=new Map(); const H=[[0,a]], best=new Map([[a,0]]); const push=(c,l)=>{ let i=H.push([c,l])-1; while(i){ const p=(i-1)>>1; if(H[p][0]<=H[i][0]) break; [H[p],H[i]]=[H[i],H[p]]; i=p; } }, pop=()=>{ const t=H[0],e=H.pop(); if(H.length){ H[0]=e; let i=0; for(;;){ let c=2*i+1; if(c>=H.length) break; if(c+1<H.length&&H[c+1][0]<H[c][0]) c++; if(H[i][0]<=H[c][0]) break; [H[c],H[i]]=[H[i],H[c]]; i=c; } } return t; };
  while(H.length){ const [c0,l]=pop(); if(c0>(best.get(l)??1e9)) continue; for(const c of LN[l].out){ const T=LN[c.b], pen=(c.k==="s"?0:c.k==="u"?300:c.k==="x"?25:18), cc=c0+c.L+pen, wt=T.L*("pst".includes(T.c)?1:1.6); if(cc>lim) continue; const o=m.get(c.b); if(!o||o.c>cc){ m.set(c.b,{d:cc,c:cc,via:c.i,prev:l}); if((best.get(c.b)??1e9)>cc+wt){ best.set(c.b,cc+wt); push(cc+wt,c.b); } } } } farR.set(kk,m); return m; }
let SPARSE=false; const reachOf=(a,g)=>g?reachFar(a,g):reach(a);
function match(pts,fromSt,toSt){ let O=dense(pts,ST); const zone=p=>hyp(p[0]-Z0[0],p[1]-Z0[1])<ZR;
  // 駅前広場の中は広場の道（PlazaBus）が受け持つ: 端から 420m 以内で、広場に最後に居た点まで切る
  const nz=Math.min(35,O.length); if(fromSt){ let c=0; for(let i=0;i<nz;i++){ if(zone(O[i])) c=i+1; if(hyp(O[i][0]-Z0[0],O[i][1]-Z0[1])>135) break; } O=O.slice(c); } if(toSt){ let c=O.length; for(let i=O.length-1;i>=Math.max(0,O.length-nz);i--){ if(zone(O[i])) c=i; if(hyp(O[i][0]-Z0[0],O[i][1]-Z0[1])>135) break; } O=O.slice(0,c); }
  if(O.length<3) return null; for(let i=1,a=0;i<O.length;i++){ a+=hyp(O[i][0]-O[i-1][0],O[i][1]-O[i-1][1]); O[i].s=a; } O[0].s=0; let F=[]; let n=O.length;  
  for(let i=0;i<n;i++){ const a=O[Math.max(0,i-1)],b=O[Math.min(n-1,i+1)],h=hyp(b[0]-a[0],b[1]-a[1])||1,C=cands(O[i][0],O[i][1],(b[0]-a[0])/h,(b[1]-a[1])/h); const near=Math.min(99,...C.map(c=>c.d)); if(near>9&&i>0&&i<n-1&&inX(O[i][0],O[i][1])){ F.push(null); continue; } C.push({l:-1,s:0,d:0,e:OFFE}); F.push(C); }
  if(SPARSE){ const bad=F.map((C,i)=>C&&Math.min(99,...C.filter(c=>c.l>=0).map(c=>c.d))>9); let i=0; while(i<n){ if(!bad[i]){ i++; continue; } let j=i,q=0; while(j<n&&(bad[j]||!F[j]||(j+2<n&&(bad[j+1]||bad[j+2])))){ if(bad[j]) q++; j++; } if(q>=5&&i>0&&j<n){ for(let k=i;k<j;k++) F[k]=null; O[j].g=Math.round((O[j].s-O[i-1].s)*1.6+260); } i=Math.max(j,i+1); } }
  O=O.filter((_,i)=>F[i]); F=F.filter(Boolean); n=F.length;   // 交差点の中（車線が切れている所）の点は飛ばす
  const cost=[],back=[];
  cost[0]=F[0].map(c=>{ if(!fromSt) return c.e; if(c.l<0) return c.e+90; let b=1e9; for(const e of EXITS){ if(!LN[e]) continue; if(e===c.l) b=Math.min(b,0.35*(LN[e].n-1-LN[e].k)); const r=reach(e).get(c.l); if(r) b=Math.min(b,(LN[e].L+r.c+c.s)*0.02+0.35*(LN[e].n-1-LN[e].k)); } return b+c.e; });
  for(let i=1;i<n;i++){ const od=O[i].s-O[i-1].s, g=O[i].g; cost[i]=[]; back[i]=[];
    F[i].forEach((c,j)=>{ let b=1e9,bk=-1; F[i-1].forEach((p,q)=>{ const base=cost[i-1][q]; if(base>=b) return; let t;
        if(p.l<0&&c.l<0) t=0; else if(p.l<0||c.l<0) t=SW;
        else { t=1e9; if(p.l===c.l&&c.s>=p.s-9) t=Math.abs(Math.max(0,c.s-p.s)-od)*0.12;
          for(const x of LN[p.l].sib){ const w=2.2*Math.abs(x.k-LN[p.l].k); if(x.i===c.l){ if(c.s>=p.s+4) t=Math.min(t,w+Math.abs(c.s-p.s-od)*0.12); } else { const r=reach(x.i).get(c.l); if(r) t=Math.min(t,w+0.3+Math.abs(x.L-Math.min(p.s,x.L)+r.d+c.s-od)*0.12+(r.c-r.d)*0.1); } }
          const r=reachOf(p.l,g).get(c.l); if(r){ const d=LN[p.l].L-p.s+r.d+c.s; t=Math.min(t,g?d*0.03:Math.abs(d-od)*0.12+(r.c-r.d-0)*0.1); } }
        if(base+t<b){ b=base+t; bk=q; } });
      cost[i][j]=b+c.e; back[i][j]=bk; }); }
  let bj=0,bv=1e18; F[n-1].forEach((c,j)=>{ let t=0; if(toSt){ if(c.l<0) t=90; else { t=1e9; for(const e of ENTRIES){ if(!LN[e]) continue; const w=0.35*(LN[e].n-1-LN[e].k); if(e===c.l) t=Math.min(t,w); const r=reach(c.l).get(e); if(r) t=Math.min(t,(r.c+LN[c.l].L-c.s)*0.02+w); } } } if(cost[n-1][j]+t<bv){ bv=cost[n-1][j]+t; bj=j; } });
  const seq=[]; for(let i=n-1,j=bj;i>=0;i--){ seq.push({...F[i][j],o:O[i]}); j=back[i]?.[j]??0; } seq.reverse(); return {seq,cost:bv/n}; }
// 状態の列 → つながった部品 [種類, 番号, s0, s1]。種類: L 車線, C つなぎ, F 地図の車線に無い区間（点の列）
function expand(seq,fromSt,toSt){ const out=[]; const lane=(l,a,b)=>{ const q=out.at(-1); if(q&&q[0]==="L"&&q[1]===l){ q[3]=Math.max(q[3],b); return; } out.push(["L",l,a,b]); };
  const go=(a,b,gg)=>{ const ch=[]; let c=b; const m=reachOf(a,gg); let g=0; do{ const r=m.get(c); ch.push([r.via,c]); c=r.prev; } while(c!==a&&g++<120); ch.reverse(); out.at(-1)[3]=LN[a].L; ch.forEach(([v,l],i)=>{ out.push(["C",v,0,CN[v].L]); out.push(["L",l,0,i<ch.length-1?LN[l].L:0]); }); };
  let p=null; for(const c of seq){ if(!p){ if(c.l>=0){ if(fromSt){ let b=1e9,be=-1; for(const e of EXITS){ if(!LN[e]) continue; const w=0.35*(LN[e].n-1-LN[e].k); if(e===c.l&&w<b){ b=w; be=e; } const r=reach(e).get(c.l); if(r&&(LN[e].L+r.c+c.s)*0.02+w<b){ b=(LN[e].L+r.c+c.s)*0.02+w; be=e; } } if(be<0){ lane(c.l,c.s,c.s); } else { out.push(["L",be,0,be===c.l?c.s:LN[be].L]); if(be!==c.l){ go(be,c.l); out.at(-1)[3]=c.s; } } } else lane(c.l,c.s,c.s); } else out.push(["F",[c.o]]); p=c; continue; }
    if(c.l<0){ if(p.l<0) out.at(-1)[1].push(c.o); else out.push(["F",[c.o]]); }
    else if(p.l<0) lane(c.l,c.s,c.s);
    else if(p.l===c.l&&c.s>=p.s-9) out.at(-1)[3]=Math.max(out.at(-1)[3],c.s);
    else { // 隣の車線へ移る・次の車線へ進む: match と同じ費用で一番安いつなぎ方
      const od=c.o.s-p.o.s, f=(d,x)=>Math.abs(d-od)*0.12+x; let best=1e9,how=null; if(c.o.g&&reachFar(p.l,c.o.g).get(c.l)){ go(p.l,c.l,c.o.g); out.at(-1)[3]=c.s; p=c; continue; } const r0=reach(p.l).get(c.l); if(r0){ best=f(LN[p.l].L-p.s+r0.d+c.s,(r0.c-r0.d)*0.1); how=["go",p.l]; }
      for(const x of LN[p.l].sib){ const w=2.2*Math.abs(x.k-LN[p.l].k); if(x.i===c.l){ if(c.s>=p.s+4&&f(c.s-p.s,w)<best){ best=f(c.s-p.s,w); how=["side"]; } } else { const r=reach(x.i).get(c.l); if(r){ const v=f(x.L-Math.min(p.s,x.L)+r.d+c.s,w+0.3+(r.c-r.d)*0.1); if(v<best){ best=v; how=["go",x.i]; } } } }
      if(!how||how[0]==="side") out.push(["L",c.l,c.s,c.s]); else { if(how[1]!==p.l) out.push(["L",how[1],Math.min(p.s,LN[how[1]].L),Math.min(p.s,LN[how[1]].L)]); go(how[1],c.l); out.at(-1)[3]=c.s; } }
    p=c; }
  if(toSt&&p.l>=0){ let b=1e9,be=-1; for(const e of ENTRIES){ if(!LN[e]) continue; const w=0.35*(LN[e].n-1-LN[e].k); if(e===p.l&&w<b){ b=w; be=e; } const r=reach(p.l).get(e); if(r&&(r.c+LN[p.l].L-p.s)*0.02+w<b){ b=(r.c+LN[p.l].L-p.s)*0.02+w; be=e; } } if(be>=0){ if(be!==p.l) go(p.l,be); out.at(-1)[3]=LN[be].L; } }
  return out; }
export const STANDS=new Set(["18_2","18_3","18_4","18_5","18_6","18_7","18_8","18_11","18_1","18_9","18_10"]);
// 形の点が粗い経路（中鉄の一部。点の間が平均 400m より離れている）は、同じ停留所の間を細かい形で走る経路の線を借りる
const rough=p=>{ if(p.pts.length<2) return true; if(p.rough===undefined){ let L=0; for(let i=1;i<p.pts.length;i++) L+=hyp(p.pts[i][0]-p.pts[i-1][0],p.pts[i][1]-p.pts[i-1][1]); p.rough=L/p.pts.length>400; } return p.rough; };
const pairs=new Map(), fine=new Set(); for(const p of [...pats].sort((a,b)=>rough(a)-rough(b))) if(p.pts.length>1){ const o=mk(p.pts.flatMap(q=>[q[0],0,q[1]])); let lo=-1; const ss=p.xz.map((q,i)=>{ const D=i?hyp(q[0]-p.xz[i-1][0],q[1]-p.xz[i-1][1]):0, r=proj(o,q[0],q[1],lo,i?lo+D*2.2+500:1e9); lo=r.s; return r.s; }), D=dense(p.pts,6), n=D.length-1;
  for(let i=1;i<p.ids.length;i++){ const k=p.ids[i-1]+">"+p.ids[i]; if(!pairs.has(k)&&ss[i]>ss[i-1]) if(!rough(p)) fine.add(k); if(!pairs.has(k)&&ss[i]>ss[i-1]) pairs.set(k,D.filter((_,j)=>o.L*j/n>=ss[i-1]&&o.L*j/n<=ss[i])); } }
const cache=new Map(), res=[]; let gaps=new Map(); let t0=Date.now();
for(const [pi,p] of pats.entries()){
  // 停留所の列を、東口ののりばで脚に分ける
  const cut=[0]; p.ids.forEach((s,i)=>{ if(STANDS.has(s)&&i>0&&i<p.ids.length-1) cut.push(i); }); cut.push(p.ids.length-1); const legs=[];
  for(let c=1;c<cut.length;c++){ const a=cut[c-1],b=cut[c]; if(a===b) continue; const A=p.xz[a],B=p.xz[b]; let pts=null;
    if(p.pts.length>1){ // shape の上の停留所の位置（順に進む）
      const o=mk(p.pts.flatMap(q=>[q[0],0,q[1]])); let s=0; const ss=[]; let lo=-1; if(p.pre&&p.pre.length){ const Q=[...p.pre,p.xz[0]]; Q.forEach((q,i)=>{ const D=i?hyp(q[0]-Q[i-1][0],q[1]-Q[i-1][1]):0; lo=proj(o,q[0],q[1],lo,i?lo+D*2.2+500:1500).s; }); lo-=1; } for(let i=0;i<=b;i++){ const D=i?hyp(p.xz[i][0]-p.xz[i-1][0],p.xz[i][1]-p.xz[i-1][1]):0; let q=i||!p.cut[0]||p.pre&&p.pre.length?proj(o,p.xz[i][0],p.xz[i][1],lo,i?lo+D*2.2+500:lo<0?1500:lo+30):proj(o,p.xz[i][0],p.xz[i][1]); if(!i&&q.d>200) q=proj(o,p.xz[0][0],p.xz[0][1]); ss.push(q.s); lo=q.s; }   // 形が便の始めより手前から描かれている（高速バス）
      const s0=ss[a],s1=ss[b], D=dense(p.pts,6), n=D.length-1, part=(u,v)=>{ for(let i=0;i<=n;i++){ const s=o.L*i/n; if(s>=u&&s<=v) pts.push(D[i]); } }; if(s1-s0>30){ pts=[]; if(!rough(p)) part(s0,s1); else for(let i=a+1;i<=b;i++){ const k=p.ids[i-1]+">"+p.ids[i]; if(fine.has(k)) pts.push(...pairs.get(k)); else part(ss[i-1],ss[i]); } } }
    if(!pts||pts.length<4){ pts=[p.xz[a]]; for(let i=a+1;i<=b;i++){ const q=pairs.get(p.ids[i-1]+">"+p.ids[i]); if(q) pts.push(...q); else { gaps.set(p.names[i-1]+">"+p.names[i]+" "+p.ids[i-1]+">"+p.ids[i],1); } pts.push(p.xz[i]); } }
    const fs_=STANDS.has(p.ids[a]),ts=STANDS.has(p.ids[b]), key=fs_+"|"+ts+"|"+pts.map(q=>q[0].toFixed(0)+","+q[1].toFixed(0)).join(";");
    let r=cache.get(key); if(!r){ SPARSE=p.op==="chutetsu"; const m=match(pts,fs_,ts); r=m?{parts:expand(m.seq,fs_,ts),cost:m.cost,off:m.seq.filter(c=>c.l<0).length*ST,len:m.seq.length*ST}:{parts:[],cost:99,off:0,len:0}; cache.set(key,r); }
    legs.push({a,b,...r}); }
  res.push(legs); }
fs.writeFileSync(W+"/match.json",JSON.stringify(res));
let L=0,F=0; for(const r of cache.values()){ L+=r.len; F+=r.off; } console.log("脚",cache.size,"長さ",(L/1000).toFixed(1),"km 車線に無い",(F/1000).toFixed(2),"km",((Date.now()-t0)/1000).toFixed(1)+"s");
console.log("形の無い停留所の間",[...gaps.keys()]);
