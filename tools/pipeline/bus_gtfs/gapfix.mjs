/* 時刻表のバスの脚（data/bus_tt.json の legs）で、部品と部品の間が 95m より離れている所を、同じ所を正しくつながって通るほかの脚の部品で埋める（離れたままだと、曲線 1 本で街区や歩道の上を通る）。
   sigfill.mjs の前に実行する:  node tools/pipeline/bus_gtfs/gapfix.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const R=process.env.REPO||path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../.."), c={console,Math,Date}; vm.createContext(c); vm.runInContext(fs.readFileSync(R+"/tools/app/bustt.js","utf8")+";globalThis.T=BusTT;",c);
const X=c.T._, tt=JSON.parse(fs.readFileSync(R+"/data/bus_tt.json")), pts=X.unpack(zlib.inflateSync(fs.readFileSync(R+"/data/bus_net.bin")),tt.net.n), hyp=Math.hypot, len=pts.map(P=>X.arcs(P).at(-1));
const LIM=95, d2=(p,q)=>hyp(p[0]-q[0],p[2]-q[2]), end=([e,a,b])=>X.cut(pts[e],a/100,b<0?-1:b/100), dir=(P,k)=>{ const A=k?P.at(-2):P[0], B=k?P.at(-1):P[1], l=hyp(B[0]-A[0],B[2]-A[2])||1; return [(B[0]-A[0])/l,(B[2]-A[2])/l]; };
const gaps=g=>{ const o=[]; let last=null; g.forEach((q,k)=>{ const Q=end(q); if(last&&d2(last.at(-1),Q[0])>LIM) o.push(k); last=Q; }); return o; };
// 同じ所を通るほかの脚が無い時: 車線のつながり（data/traffic.json）を、いちばん短くたどる
const T=JSON.parse(fs.readFileSync(R+"/data/traffic.json")), PB=zlib.inflateSync(Buffer.from(fs.readFileSync(R+"/data/traffic_pts.txt","latin1"),"base64")), PN=T.pts.n, pv=(c,i)=>PB[c*4*PN+i]|PB[(c*4+1)*PN+i]<<8|PB[(c*4+2)*PN+i]<<16|PB[(c*4+3)*PN+i]<<24;
const PT=l=>{ if(l.q) return l.q; const o=[]; let a=0,b=0,c=0; for(let i=l.o;i<l.o+l.m;i++){ a+=pv(0,i); b+=pv(1,i); c+=pv(2,i); o.push([a/100,b/100,c/100]); } l.ln=X.arcs(o).at(-1); return l.q=o; };
const out=new Map(); T.conns.forEach((q,i)=>{ if(q.k!=="u") (out.get(q.a)||out.set(q.a,[]).get(q.a)).push(i); }); const NEW=new Map(), LV=T.lanes.map(l=>l.v);
const laneAt=(p,u,far)=>{ let b=null; T.lanes.forEach((l,i)=>{ const Q=PT(l); if(Q.length<2||Math.abs(Q[0][0]-p[0])>400||Math.abs(Q[0][2]-p[2])>400) return; const e=far?Q.at(-1):Q[0], v=dir(Q,far?1:0), d=d2(e,p); if(d<5&&v[0]*u[0]+v[1]*u[1]>0.9&&(!b||d<b.d)) b={i,d}; }); return b&&b.i; };
const add=(key,P,v,sg)=>{ let i=NEW.get(key); if(i===undefined){ i=pts.length; NEW.set(key,i); pts.push(P); len.push(X.arcs(P).at(-1)); tt.net.v.push(v); tt.net.sig.push(sg||0); } return i; };
function route(g,k,D,sk){ let best=null; for(let back=0;back<4&&k-1-back>=0;back++){ const A=end(g[k-1-back]); if(A.length<2) continue; const from=laneAt(A.at(-1),dir(A,1),true); if(from==null) continue; const ds=new Map([[from,0]]), pr=new Map(), Q=[[0,from]];
    while(Q.length){ let m=0; for(let i=1;i<Q.length;i++) if(Q[i][0]<Q[m][0]) m=i; const [d,i]=Q.splice(m,1)[0]; if(d>ds.get(i)||d>1500) continue; for(const c of out.get(i)||[]){ const q=T.conns[c], L=T.lanes[q.b]; PT(L); PT(q); const e=d+q.ln+L.ln+(q.k==="r"?15:0); if(e<(ds.get(q.b)??1e9)){ ds.set(q.b,e); pr.set(q.b,[i,c]); Q.push([e,q.b]); } } }
    for(let fwd=0;fwd<sk.length&&k+fwd<g.length;fwd++){ const B=end(g[k+fwd]); if(B.length<2) continue; const to=laneAt(B[0],dir(B,0),false); if(to==null||!ds.has(to)) continue; const L=ds.get(to), cost=L+back*25+fwd*8-sk[fwd]; if(L>D*3+500||best&&best.cost<=cost) continue; best={cost,L,back,fwd,to,from,pr:new Map(pr)}; } }
  if(!best) return null; const ins=[]; let i=best.to, first=true; while(i!==best.from){ const [a,c]=best.pr.get(i), q=T.conns[c], l=T.lanes[i]; if(!first) ins.unshift([add("L"+i,PT(l),LV[i],l.sig?[l.sig.g,l.sig.ph,+l.sig.s.toFixed(1)]:0),0,-1]); first=false; ins.unshift([add("C"+c,PT(q),30,0),0,-1]); i=a; }
  return {...best,ins}; }
const stopsOf={}; tt.pats.forEach(p=>p.l.forEach(([l,a,b])=>{ for(let i=a;i<=b;i++) (stopsOf[l]=stopsOf[l]||[]).push([tt.stops[p.s[i]][3],tt.stops[p.s[i]][4]]); }));
const good=tt.legs.map(g=>gaps(g).length===0); let n=0;
tt.legs.forEach((g,li)=>{ for(const k of gaps(g).reverse()){ const A=end(g[k-1]), D=d2(A.at(-1),end(g[k])[0]), sk=[0]; for(let f=0;f<13&&k+f<g.length;f++){ const Q=end(g[k+f]), S=X.arcs(Q); if((stopsOf[li]||[]).some(p=>X.project(Q,S,p[0],p[1],0,1e9).d<14)) break; sk.push(sk[f]+S.at(-1)); }   // 停留所のある部品はとばさない
      let best=null;   // sk: 先の部品を f 個とばす時に、通らなくてよくなる長さ
    for(let fwd=0;fwd<sk.length&&k+fwd<g.length;fwd++){ const B=end(g[k+fwd]); if(B.length<2) continue; const hb=dir(B,0); tt.legs.forEach((h,hi)=>{ if(!good[hi]) return; const E=h.map(end);
      // 先につながる所: B の始まりに近い部品。前につながる所: A の終わりに近い部品（手前の部品から外れた線の時は、20 個前まで戻る）
      for(let j=1;j<h.length;j++){ const q=X.project(E[j],X.arcs(E[j]),B[0][0],B[0][2],0,1e9); if(q.d>6||E[j].length<2) continue; const u=dir(E[j],0); if(u[0]*hb[0]+u[1]*hb[1]<0.7&&E[j].length<4) continue;
        for(let back=0;back<20&&k-1-back>=0;back++){ const P=end(g[k-1-back]), e=P.at(-1); let i=-1, s0=0; for(let m=j;m>=Math.max(0,j-40);m--){ const S=X.arcs(E[m]), r=X.project(E[m],S,e[0],e[2],0,1e9), v=dir(E[m],0), w=dir(P,1); if(r.d<(D>300?12:6)&&v[0]*w[0]+v[1]*w[1]>0.7){ i=m; s0=r.s; break; } } if(i<0||i===j&&s0>=q.s) continue;
          let L=0; for(let m=i;m<=j;m++) L+=X.arcs(E[m]).at(-1); if(L>D*2.5+400) break; const cost=L+back*25+fwd*8-sk[fwd]; if(!best||cost<best.cost) best={cost,h,i,j,s0,s1:q.s,back,fwd,hi,L}; break; } } }); }
    { const r=route(g,k,D,sk); if(process.env.DBG) console.log(li,k,"donor",best&&[best.cost,best.L,best.back,best.fwd,best.hi],"route",r&&[r.cost,r.L,r.back,r.fwd]); if(r&&(!best||r.cost<best.cost-60)) best=null; }
    if(!best){ const r=route(g,k,D,sk); if(r){ g.splice(k-r.back,r.back+r.fwd,...r.ins); n++; console.log("車線をたどって埋めた: 脚",li,"部品",k,Math.round(D)+"m","長さ",Math.round(r.L),"戻る",r.back,"先へ",r.fwd); continue; }
      console.log("埋められない: 脚",li,"部品",k,Math.round(D)+"m",A.at(-1).map(Math.round).join(),"→",end(g[k])[0].map(Math.round).join()); continue; }
    const {h,i,j,s0,s1,back,fwd}=best, ins=[]; for(let m=i;m<=j;m++){ let [e,a,b]=h[m]; const a0=a; if(m===i) a=Math.round(a0+s0*100); if(m===j) b=Math.round(a0+s1*100); if(b>=0&&b-a<100) continue; if(b<0&&len[e]*100-a<100) continue; ins.push([e,a,b]); }
    g.splice(k-back,back+fwd,...ins); n++; console.log("埋めた: 脚",li,"部品",k,Math.round(D)+"m","← 脚",best.hi,"長さ",Math.round(best.L),"戻る",back,"先へ",fwd); } good[li]=gaps(g).length===0; });
if(NEW.size){ const o=tt.net.n; tt.net.n=pts.length; fs.writeFileSync(R+"/data/bus_net.bin",zlib.deflateSync(X.pack(pts),{level:9})); const F=R+"/data/bus_stops.json", b=fs.readFileSync(F,"utf8"), a=JSON.stringify(tt.traffic+"|"+o); if(b.includes(a)) fs.writeFileSync(F,b.replace(a,JSON.stringify(tt.traffic+"|"+tt.net.n))); }
fs.writeFileSync(R+"/data/bus_tt.json",JSON.stringify(tt)); console.log("埋めた所",n,"足した部品",NEW.size);
