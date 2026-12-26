// 時刻表どおりのバス（v334）の計算だけの試験。画面は使わない。  node tools/tests/bus_tt_test.mjs
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib"; import crypto from "node:crypto"; import assert from "node:assert/strict"; import { fileURLToPath } from "node:url";
const R=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../.."), rd=f=>fs.readFileSync(path.join(R,f));
const c={console,Math,Date}; vm.createContext(c); vm.runInContext(rd("tools/app/bustt.js")+";globalThis.B=BusPlaza;globalThis.T=BusTT;",c); const {B,T}=c, X=T._, tt=JSON.parse(rd("data/bus_tt.json")), bin=zlib.inflateSync(rd("data/bus_net.bin")); X.set(tt,{pts:X.unpack(bin,tt.net.n),v:tt.net.v,sig:tt.net.sig});
const hyp=Math.hypot, box=(r,f,L=10.5,w=2.5)=>{ const dx=f[0]-r[0],dz=f[1]-r[1],l=hyp(dx,dz),d=[dx/l,dz/l],n=[-d[1],d[0]],q=[r[0]+d[0]*2.75,r[1]+d[1]*2.75]; return [[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>[q[0]+d[0]*a*L/2+n[0]*b*w/2,q[1]+d[1]*a*L/2+n[1]*b*w/2]); };
const sep=(A,Q)=>{ let best=-1e9; for(const S of [A,Q]) for(let i=0;i<4;i++){ const p=S[i],q=S[(i+1)%4],l=hyp(q[0]-p[0],q[1]-p[1]),n=[(q[1]-p[1])/l,-(q[0]-p[0])/l],a=A.map(v=>v[0]*n[0]+v[1]*n[1]),b=Q.map(v=>v[0]*n[0]+v[1]*n[1]); best=Math.max(best,Math.min(...b)-Math.max(...a),Math.min(...a)-Math.max(...b)); } return best; };
let bad=0; const ng=(...a)=>{ bad++; console.log("NG",...a); };
// 1. のりば: どの番号に出入りしても、ほかの 12 台が停まったままで触れない
const ENT=[{p:[-54.5,24],h:[0.03,-1]},{p:[-50,21.5],h:[-1,0.05]},{p:[-50,-32],h:[0.02,1]}], EXT=[{p:[4.7,-13],h:[1,-0.05]},{p:[-46,54.9],h:[-0.02,1]},{p:[-50,-60],h:[-0.03,-1]}];
const PK=B.STANDS.map(k=>{ const p=B.parked(k); return [k,box([p.x-p.dx*2.75,p.z-p.dz*2.75],[p.x+p.dx*2.55,p.z+p.dz*2.55])]; }); let min=9e9;
for(const k of B.STANDS) for(let e=0;e<3;e++){ const g=B.build(k,ENT[e],EXT[e]); for(let i=4;i<g.F.length;i++){ const b=box(g.R[i],g.F[i]); for(const [q,pb] of PK) if(q!==k){ const d=sep(b,pb); if(d<min) min=d; if(d<0.05){ ng("のりば",k,"が",q,"に触れる",d); i=1e9; break; } } } }
// 2. 時刻表: 順に進む・停留所の並び・のりばの番号
let n=0; for(let i=0;i<tt.trips.length;i++){ const t=X.times(i); n++; for(let k=0;k<t.arr.length;k++){ if(t.dep[k]<t.arr[k]||k&&t.arr[k]<t.dep[k-1]){ ng("時刻が戻る 便",i,k); break; } } if(t.arr.some(v=>!(v>=0&&v<100000))) ng("時刻が変",i); }
for(const [d,lo,hi] of [["2026-12-25",1400,1520],["2026-12-26",1000,1150],["2026-12-27",1000,1150]]){ const m=X.dayOf(d).trips.length; if(m<lo||m>hi) ng(d,"の便の数",m); console.log(d,X.dayOf(d).kind,m,"便"); }
// 3. 通り道: 停留所の順に進む
let len=0; for(let i=0;i<tt.pats.length;i++){ const r=X.pathOf(i); len+=r.len; if(!r.stops[0].stand&&r.stops[0].s>300) ng("始発の停留所が道の先の方にある 系統",i,r.stops[0].s); for(let k=1;k<r.stops.length;k++) if(r.stops[k].s<r.stops[k-1].s-0.5) ng("停留所が戻る 系統",i,k); for(const v of r.P) if(!v.every(Number.isFinite)){ ng("点が数でない",i); break; } }
// 4. 案内板の行き先は、その番号から出る便にある
{ const by={}; for(const i of X.dayOf("2026-12-25").trips){ const t=T.trip(i); t.stops.forEach((s,j)=>{ if(s.stand&&j<t.stops.length-1) (by[s.stand]||(by[s.stand]=new Set())).add(X.destAt(i,j)); }); } for(const k of B.STANDS) for(const [op,d] of B.GUIDE[k]||[]){ if(op==="宇野") continue; const key=d.replace(/（.*?）/g,"").split("・"); if(!key.every(w=>[...(by[k]||[])].some(q=>q.includes(w)))) ng("案内板",k,d); } }
// 5. バス運転の系統: 駅前の始まり・終わりが、その番号の停車位置
for(const r of [JSON.parse(rd("data/bus.json")),...JSON.parse(rd("data/bus_routes.json")).routes]) for(const s of r.stops) if(s.bay&&s.name==="岡山駅"){ const S=[0]; for(let i=1;i<r.path.length;i++) S.push(S[i-1]+hyp(r.path[i][0]-r.path[i-1][0],r.path[i][2]-r.path[i-1][2])); const a=s.arc-2.05, i=Math.max(1,S.findIndex(v=>v>=a)), f=(a-S[i-1])/((S[i]-S[i-1])||1), q=[0,2].map(m=>r.path[i-1][m]+(r.path[i][m]-r.path[i-1][m])*f), p=B.parked(+s.bay), d=hyp(q[0]-p.x-p.dx*2.55,q[1]-p.z-p.dz*2.55); if(d>0.6) ng(r.key||"西大寺線",s.bay,"番の停車位置から",d.toFixed(2)); }
const md=crypto.createHash("md5").update(rd("data/traffic.json")).digest("hex").slice(0,10); if(tt.traffic&&tt.traffic!==md) console.log("注意: data/traffic.json が、時刻表の通り道を作った時と違う（通り道は data/bus_net.bin に入っているので動くが、信号の番号と車線の位置を確かめ、tools/pipeline/bus_gtfs で作り直すこと）");
console.log("便",n,"系統",tt.pats.length,"通り道",(len/1000).toFixed(0)+"km","停まったバスとの最小のすき間",min.toFixed(2)+"m"); assert.equal(bad,0); console.log("bus_tt_test ok");
