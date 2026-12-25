/* バス運転・宇野バスの系統（data/bus.json, data/bus_routes.json）の岡山駅東口の部分を、実際の「○番のりば」に着く・出る通り道に置き換える。
   のりばの番号: 両備・岡電・中鉄は GTFS（2026-12-25 取得）で、その系統の便がいちばん多く使う番号。宇野バスは 11 番（時刻は公開データが無い）。
   使い方: node tools/pipeline/bus_gtfs/graft.mjs [出力先（省くと data/ を書き換える）] */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../.."), OUT=process.argv[2]||path.join(ROOT,"data");
const c={console,Math}; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(ROOT,"tools/app/bustt.js"),"utf8")+";globalThis.B=BusPlaza;",c); const B=c.B;
const STAND={ryobi_saidaiji:10,ryobi_saidaiji_r:10,okaden_shinokayamako:1,okaden_shinokayamako_r:1,okaden_daigaku:4,okaden_daigaku_r:4,okaden_kourakuen:1,okaden_kourakuen_r:1,uno_shinonomi:11,uno_shinonomi_r:11,chutetsu_oomoto:6,chutetsu_oomoto_r:9,ryobi_tsushima:13,ryobi_tsushima_r:13};
// 広場の外の車線の、つなぎ始める点（その近くの、もとの通り道の点を使う）
const ENT=[{p:[-54.5,24],h:[0.03,-1]},{p:[-50,21.5],h:[-1,0.05]},{p:[-52,10.5],h:[-1,0]},{p:[-50,-32],h:[0.02,1]}], EXT=[{p:[4.7,-13],h:[1,-0.05]},{p:[-46,54.9],h:[-0.02,1]},{p:[-50,-60],h:[-0.03,-1]}];
const hyp=Math.hypot, r2=v=>Math.round(v*100)/100;
function arcs(P){ const S=[0]; for(let i=1;i<P.length;i++) S.push(S[i-1]+hyp(P[i][0]-P[i-1][0],P[i][2]-P[i-1][2])); return S; }
function at(P,S,s){ let i=1; while(i<P.length-1&&S[i]<s) i++; const t=(s-S[i-1])/((S[i]-S[i-1])||1); return P[i-1].map((v,k)=>v+(P[i][k]-v)*t); }
function join(P,S,L,lo,hi){ let best=null; for(const q of L) for(let s=lo;s<hi;s+=0.5){ const p=at(P,S,s), a=at(P,S,Math.max(0,s-3)), b=at(P,S,Math.min(S.at(-1),s+3)), l=hyp(b[0]-a[0],b[2]-a[2])||1, h=[(b[0]-a[0])/l,(b[2]-a[2])/l]; if(h[0]*q.h[0]+h[1]*q.h[1]<0.9) continue; const d=hyp(p[0]-q.p[0],p[2]-q.p[1]); if(!best||d<best.d) best={d,s,p,h}; } return best; }
export function graft(R,k,dir){ const P=R.path, S=arcs(P), L=S.at(-1); 
  if(dir==="out"){ const j=join(P,S,EXT,0,Math.min(L,420)); if(!j||j.d>9) throw new Error(R.key+" 出口のつなぎが遠い "+(j&&j.d)); const g=B.build(k,null,{p:[j.p[0],j.p[2]],h:j.h}); const q0=B.parked(k), f0=g.F[g.si], BK=16, F=[...Array.from({length:BK},(_,i)=>[f0[0]-q0.dx*(BK-i)*0.5,f0[1]-q0.dz*(BK-i)*0.5]),...g.F.slice(g.si)], i0=g.si-BK;   // 始めは、停まった向きのまままっすぐ後ろへ 8m
    const y0=3.5, Q=F.map((q,i)=>[r2(q[0]),r2(y0+(j.p[1]-y0)*i/F.length),r2(q[1])]).filter((q,i)=>i%2===0||i===F.length-1), i1=P.findIndex((q,i)=>S[i]>j.s+1.5), N=[...Q,...P.slice(i1)], s1=arcs(Q).at(-1), d=s1+hyp(P[i1][0]-Q.at(-1)[0],P[i1][2]-Q.at(-1)[2])-S[i1];
    const FS=arcs(F.map(q=>[q[0],0,q[1]])); let ex=0; for(let i=g.si-i0;i<F.length;i++){ const uv=B.UV(F[i][0],F[i][1]); if(uv[0]<B.UX+3&&uv[1]<B.V_OUT-1.5){ ex=FS[i]; break; } }
    R.path=N; R.stops.forEach((s,i)=>{ if(i) s.arc=r2(s.arc+d); }); const p=B.pole(k); R.stops[0].arc=r2(FS[g.si-i0]+2.05); R.stops[0].pole=[r2(p.x),r2(p.z)]; R.stops[0].bay=String(k); delete R.stops[0].pole_osm;
    R.signals=[{s:r2(ex),g:223,ph:0},...R.signals.filter(g=>g.s>j.s+1).map(g=>({...g,s:r2(g.s+d)}))]; return {k,d:j.d,shift:d}; }
  // 市役所筋を北へ来る系統: 前の通り道は z 20〜125 で歩道の上（車線から約 5m 西）を通っていたので、車線の真ん中へ寄せる
  { const i0=P.findIndex((q,i)=>S[i]>L-420), Q=P.slice(0,i0), T=P.slice(i0); for(let i=0;i<T.length;i++){ const a=T[Math.max(0,i-1)], b=T[i], n=Math.max(1,Math.ceil(hyp(b[0]-a[0],b[2]-a[2])/4)); for(let k=1;k<=n;k++){ const q=a.map((v,m)=>v+(b[m]-v)*k/n); if(q[0]<-55&&q[0]>-75&&q[2]>12&&q[2]<150&&b[2]<a[2]){ const t=Math.min(1,(150-q[2])/30); q[0]+=5*t*t*(3-2*t); } Q.push(q.map(r2)); } } const d0=arcs(Q).at(-1)-L; if(Q.some((q,i)=>i>=i0&&q[2]>12&&q[2]<150&&q[0]>-75&&q[0]<-49)){ P.length=0; P.push(...Q); } }
  S.length=0; S.push(...arcs(P)); const L2=S.at(-1); const j=join(P,S,ENT,Math.max(0,L2-420),L2); if(!j||j.d>9) throw new Error(R.key+" 入口のつなぎが遠い "+(j&&j.d)); const g=B.build(k,{p:[j.p[0],j.p[2]],h:j.h},null); let i1=g.si, a=0; while(i1<g.F.length-1&&a<9){ a+=hyp(g.F[i1+1][0]-g.F[i1][0],g.F[i1+1][1]-g.F[i1][1]); i1++; }
  const F=g.F.slice(0,i1+1), n=P.findIndex((q,i)=>S[i]>j.s-1.5), H=P.slice(0,n), s0=arcs(H).at(-1)+hyp(F[0][0]-H.at(-1)[0],F[0][1]-H.at(-1)[2]), FS=arcs(F.map(q=>[q[0],0,q[1]])), Q=F.map((q,i)=>[r2(q[0]),r2(j.p[1]+(3.5-j.p[1])*Math.min(1,i/F.length*2)),r2(q[1])]).filter((q,i)=>i%2===0||i===F.length-1);
  R.path=[...H,...Q]; const l=R.stops.at(-1), p=B.pole(k); l.arc=r2(s0+FS[g.si]+2.05); l.pole=[r2(p.x),r2(p.z)]; l.bay=String(k); delete l.pole_osm; R.signals=R.signals.filter(g=>g.s<j.s-1); return {k,d:j.d}; }
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const f1=path.join(ROOT,"data/bus.json"), f2=path.join(ROOT,"data/bus_routes.json"), t1=fs.readFileSync(f1,"utf8"), t2=fs.readFileSync(f2,"utf8"), b=JSON.parse(t1), d=JSON.parse(t2); if(b.plaza||d.plaza){ console.error("もう置き換えてあります（もとの data に戻してから）"); process.exit(1); }
  const go=(R,key)=>{ const k=STAND[key]; if(!k) return; const n=R.path.length, o=graft(R,k,key.endsWith("_r")?"in":"out"); console.log(key,"のりば",o.k,"つなぎ目のずれ",o.d.toFixed(1)+"m","点",n,"→",R.path.length,"停留所",R.stops[0].arc,R.stops.at(-1).arc); };
  go(b,"ryobi_saidaiji"); for(const r of d.routes) go(r,r.key); b.plaza=d.plaza="v334";
  // 街の標柱の表: 新しい置き方
  b.bays.station=B.STANDS.map(k=>{ const p=B.pole(k); return {ref:String(k),x:r2(p.x),z:r2(p.z)}; });
  const nl=t=>t.endsWith("\n")?"\n":"", ind=t=>/^\{\n/.test(t)?1:0; fs.writeFileSync(path.join(OUT,"bus.json"),JSON.stringify(b,null,ind(t1)||undefined)+nl(t1)); fs.writeFileSync(path.join(OUT,"bus_routes.json"),JSON.stringify(d,null,ind(t2)||undefined)+nl(t2)); }
