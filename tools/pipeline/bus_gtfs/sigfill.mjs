/* 時刻表のバスとバス運転の系統の通り道に、抜けている信号を入れる。車線（data/traffic.json）の停止線を通り道が越えるのに、その交差点の信号が表に無い所を探し、
   data/bus_tt.json の lsig（脚の番号 → [道のり, 信号の組, 現示] の並び）と、bus_routes.json・bus.json の signals に足す。mouth.mjs の後に実行する:  node tools/pipeline/bus_gtfs/sigfill.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const R=process.env.REPO||path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../.."), c={console,Math,Date}; vm.createContext(c); vm.runInContext(fs.readFileSync(R+"/tools/app/bustt.js","utf8")+";globalThis.T=BusTT;",c);
const X=c.T._, tt=JSON.parse(fs.readFileSync(R+"/data/bus_tt.json")), bin=zlib.inflateSync(fs.readFileSync(R+"/data/bus_net.bin")); delete tt.lsig; X.set(tt,{pts:X.unpack(bin,tt.net.n),v:tt.net.v,sig:tt.net.sig});
const T=JSON.parse(fs.readFileSync(R+"/data/traffic.json")), hyp=Math.hypot, NEAR=40, G=new Map(), at=(P,S,s)=>{ let i=1; while(i<P.length-1&&S[i]<s) i++; const t=Math.max(0,Math.min(1,(s-S[i-1])/((S[i]-S[i-1])||1))); return P[i-1].map((v,k)=>v+(P[i][k]-v)*t); };
// 車線の点: traffic_pts.txt（1cm の整数の差分。4 つのバイトの面に分けて縮めた物）
const PB=zlib.inflateSync(Buffer.from(fs.readFileSync(R+"/data/traffic_pts.txt","latin1"),"base64")), PN=T.pts.n, pv=(c,i)=>PB[c*4*PN+i]|PB[(c*4+1)*PN+i]<<8|PB[(c*4+2)*PN+i]<<16|PB[(c*4+3)*PN+i]<<24;
const PT=l=>{ const o=[]; let a=0,b=0,c=0; for(let i=l.o;i<l.o+l.m;i++){ a+=pv(0,i); b+=pv(1,i); c+=pv(2,i); o.push([a/100,b/100,c/100]); } return o; };
let nl=0; T.lanes.forEach((l,i)=>{ if(!l.sig) return; const P=PT(l); if(P.length<2) return; const S=X.arcs(P), q=at(P,S,l.sig.s), b=at(P,S,Math.max(0,l.sig.s-3)), a=l.sig.s<1?at(P,S,l.sig.s+3):q, dx=a[0]-b[0], dz=a[2]-b[2], n=hyp(dx,dz); if(n<0.3) return;
  const k=Math.floor(q[0]/20)+","+Math.floor(q[2]/20); (G.get(k)||G.set(k,[]).get(k)).push({q,u:[dx/n,dz/n],g:l.sig.g,ph:l.sig.ph}); nl++; });
// 通り道 P（[x,y,z]）が越える停止線のうち、have（{s,g}）に同じ組の信号が 40m 以内に無い物
function miss(P,have){ const S=X.arcs(P), B=new Map();
  for(let i=1;i<P.length;i++){ const a=P[i-1], b=P[i], L=S[i]-S[i-1]; if(L<1e-3) continue; const u=[(b[0]-a[0])/L,(b[2]-a[2])/L], x=(a[0]+b[0])/2, z=(a[2]+b[2])/2, r=L/2+2, seen=new Set();
    for(let gx=Math.floor((x-r)/20);gx<=Math.floor((x+r)/20);gx++) for(let gz=Math.floor((z-r)/20);gz<=Math.floor((z+r)/20);gz++) for(const c of G.get(gx+","+gz)||[]){
      if(Math.abs(c.q[1]-a[1])>2.5||c.u[0]*u[0]+c.u[1]*u[1]<0.7) continue; const A=(a[0]-c.q[0])*c.u[0]+(a[2]-c.q[2])*c.u[1], E=(b[0]-c.q[0])*c.u[0]+(b[2]-c.q[2])*c.u[1]; if(!(A<=0&&E>0)) continue;   // 停止線の所をまたぐ
      const t=-A/(E-A), px=a[0]+(b[0]-a[0])*t, pz=a[2]+(b[2]-a[2])*t, la=Math.abs((px-c.q[0])*c.u[1]-(pz-c.q[2])*c.u[0]); if(la>2) continue; const s=S[i-1]+L*t;
      if(have.some(h=>h.g===c.g&&Math.abs(h.s-s)<NEAR)) continue; const k=c.g+"/"+Math.round(s/NEAR), o=[k,c.g+"/"+(Math.round(s/NEAR)-1),c.g+"/"+(Math.round(s/NEAR)+1)].map(q=>B.get(q)).find(q=>q&&Math.abs(q.s-s)<NEAR);
      if(o){ if(la<o.la) Object.assign(o,{s,la,ph:c.ph}); } else B.set(k,{s,la,g:c.g,ph:c.ph}); } }
  return [...B.values()].sort((a,b)=>a.s-b.s); }
const use=new Map(); tt.trips.forEach(t=>use.set(t[0],(use.get(t[0])||0)+1)); const lu=new Map(); tt.pats.forEach((p,i)=>p.l.forEach(([l])=>lu.set(l,(lu.get(l)||0)+(use.get(i)||0))));
const lsig={}; let n=0, w=0; tt.legs.forEach((leg,l)=>{ const A=X.assemble(leg), S=X.arcs(A.P); const have=A.sig.map(g=>({s:g.u,g:g.g})), m=miss(A.P,have); if(m.length){ lsig[l]=m.map(q=>[+q.s.toFixed(1),q.g,q.ph]); n+=m.length; w+=m.length*(lu.get(l)||0); } });
const old=tt.traffic; tt.lsig=lsig; tt.traffic=crypto.createHash("md5").update(fs.readFileSync(R+"/data/traffic.json")).digest("hex").slice(0,10); fs.writeFileSync(R+"/data/bus_tt.json",JSON.stringify(tt)); { const F=R+"/data/bus_stops.json", b=fs.readFileSync(F,"utf8"), a=JSON.stringify(old+"|"+tt.net.n); if(b.includes(a)) fs.writeFileSync(F,b.replace(a,JSON.stringify(tt.traffic+"|"+tt.net.n))); }   // 通り道の形は変わらないので、バス停の表の版の印もそろえる
console.log("停止線",nl,"時刻表: 足した信号",n,"脚",Object.keys(lsig).length,"便×回",w);
for(const f of ["bus_routes.json","bus.json"]){ const J=JSON.parse(fs.readFileSync(R+"/data/"+f)); let k=0; for(const r of J.routes||[J]){ if(!r.path||!r.signals) continue; const P=r.path.map(q=>q.length>2?q:[q[0],0,q[1]]); if(r.path[0].length<3) continue; const m=miss(P,r.signals); if(!m.length) continue; k+=m.length; r.signals=r.signals.concat(m.map(q=>({s:+q.s.toFixed(1),g:q.g,ph:q.ph}))).sort((a,b)=>a.s-b.s); }
  if(k) fs.writeFileSync(R+"/data/"+f,JSON.stringify(J)); console.log(f,"足した信号",k); }
