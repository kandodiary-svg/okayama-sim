// 街のバス停の表（data/bus_stops.json）の試験。画面は使わない。  node tools/tests/bus_stops_test.mjs
// traffic.json・bus_net.bin・bus_routes.json・bus_tt.json を作り直した後に通らない時は、tools/pipeline/bus_gtfs/stopfit.js を流し直す
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
const R=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../.."), rd=f=>fs.readFileSync(path.join(R,f)), js=f=>JSON.parse(rd(f));
const c={console,Math,Date}; vm.createContext(c); vm.runInContext(rd("tools/app/bustt.js")+";globalThis.S=BusStops;globalThis.T=BusTT;",c); const S=c.S, X=c.T._, tt=js("data/bus_tt.json"), J=js("data/bus_stops.json"); S.set(J);
const bin=zlib.inflateSync(rd("data/bus_net.bin")); X.set(tt,{pts:X.unpack(bin,tt.net.n),v:tt.net.v,sig:tt.net.sig||[]});
let bad=0; const ng=(...a)=>{ if(bad++<20) console.log("NG",...a); }, hyp=Math.hypot;
if(J.ver!==tt.traffic+"|"+tt.net.n) ng("車線の版が違う（寄せる長さは横の動きから決まる）",J.ver,tt.traffic+"|"+tt.net.n);
// 1. 標柱は停まった車体の左、前扉のすぐ近く
let side=0; for(const s of S.list){ const [x,z,hx,hz]=s.b[0], dx=s.x-x, dz=s.z-z, u=dx*hx+dz*hz-S.DOOR, l=dx*hz-dz*hx; if(Math.abs(hyp(hx,hz)-1)>1e-3) ng("向き",s.id); if(l<1.5||l>4.2){ side++; ng("標柱が左の縁に無い",s.id,s.name,l.toFixed(2)); } if(Math.abs(u)>2.7) ng("標柱が前扉から遠い",s.id,s.name,u.toFixed(2)); if(hyp(s.wx-s.x,s.wz-s.z)>7) ng("待つ所が遠い",s.id,s.name); }
// 2. 時刻表の停留所は、のりばの物を除いて全部この表にある。便ごとの停まり方も 1 つずつある
const used=new Set(); tt.pats.forEach((p,pi)=>{ if((J.pat[pi]||"").length!==p.s.length*3) ng("系統の停まり方の数",pi); p.s.forEach((k,j)=>{ const s=tt.stops[k]; if(s[2]) return; used.add(k); if(!S.by(s[0])) ng("表に無い",s[0],s[1]); }); });
let halts=0, none=0; for(const t of tt.trips){ const p=tt.pats[t[0]], q=J.pat[t[0]]; p.s.forEach((k,j)=>{ if(tt.stops[k][2]) return; halts++; if(q.slice(j*3,j*3+3)==="---") none++; }); } if(none/halts>0.002) ng("停車位置の決まらない停車が多い",none,halts);
// 3. バス運転・宇野の系統の停留所（のりばのほか）も、同じ標柱を使う
let rs=0, rn=0; for(const r of [{...js("data/bus.json"),key:"ryobi_saidaiji"},...js("data/bus_routes.json").routes]){ const D=[r.path[0]]; for(let i=1;i<r.path.length;i++){ const a=r.path[i-1],b=r.path[i],n=Math.max(1,Math.ceil(hyp(b[0]-a[0],b[2]-a[2])/1.25)); for(let q=1;q<=n;q++) D.push(a.map((v,m)=>v+(b[m]-v)*q/n)); } r.path=D;   // ゲームの中（smoothBusPath）と同じく細かい点にする
  S.seat(r); for(const s of r.stops){ if(s.bay||!s.pole) continue; rn++; if(s.sid){ rs++; const b=S.by(s.sid); if(hyp(b.x-s.pole[0],b.z-s.pole[1])>0.01) ng("系統の標柱",r.key,s.name); } } for(let i=1;i<r.stops.length;i++) if(!(r.stops[i].arc>r.stops[i-1].arc)) ng("停留所が戻る",r.key,r.stops[i].name); } if(rn-rs>3) ng("系統の停留所で合わない物",rn-rs,"/",rn);
console.log("標柱",S.list.length,"時刻表の停留所",used.size,"停車",halts,"決まらない",none,"運転の系統",rs+"/"+rn); if(bad){ console.log("bus_stops_test NG",bad); process.exit(1); } console.log("bus_stops_test ok");
