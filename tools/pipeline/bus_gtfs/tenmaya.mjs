/* v439: 天満屋バスステーションの島のまわり（奥 = 南の通路と、北の通路）を回るバスの道を作り直す。  node tools/pipeline/bus_gtfs/tenmaya.mjs（gapfix.mjs の後、sigfill.mjs の前に 1 回）
   以前: 西の車線の終わり（z 454〜468 とばらばら）と東の車線の始まりを、曲線 1 本でつないでいた。南の建物の壁や柱を突き抜け、運転するバスの道も半径 10m で曲がっていた。
   いま: 西の車線 → 半径 11〜13m → 通路のまん中（z 459.6）→ 半径 11〜12m → 東の車線。島の角（半径 4m、app.js の TenBC）と南の壁（z 464.3）の両方から離れる。
   北の通路（駅舎の北の面と、県庁通りの植え込みの間。GTFS の形でも、ここを西へ通る）: 東の車線と西の車線の間が曲線 1 本で、駅舎の中（z 357〜371）を突き抜けていた。島の北の縁の外（z 355.5）を回す。
   変える物: data/bus_net.bin と bus_tt.json（時刻表のバス）・bus.json と bus_routes.json（運転する 3 系統）・bus_stops.json（曲がるバスに当たる、いちばん南ののりば 2 つを 4m 北へ）・walknav.json（同じのりばの徒歩ナビ）・busstopfurn.json（通り道にあったベンチ） */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
const R=process.env.REPO||path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../.."), D=f=>R+"/data/"+f, rd=f=>JSON.parse(fs.readFileSync(D(f),"utf8")), wr=(f,o)=>fs.writeFileSync(D(f),JSON.stringify(o));
const c={console,Math,Date}; vm.createContext(c); vm.runInContext(fs.readFileSync(R+"/tools/app/bustt.js","utf8")+";globalThis.T=BusTT;",c); const X=c.T._, hyp=Math.hypot, r2=v=>Math.round(v*100)/100;
const tt=rd("bus_tt.json"); if(tt.tenmaya){ console.log("もう直してある"); process.exit(0); }
const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t), xAt=(P,z)=>{ for(let i=1;i<P.length;i++){ const a=P[i-1],b=P[i]; if((a[2]-z)*(b[2]-z)<=0&&a[2]!==b[2]) return a[0]+(b[0]-a[0])*(z-a[2])/(b[2]-a[2]); } return null; };
// 路面の高さ（Car.hAt で測った値。x ごと。通路の z ではほとんど変わらない）
const NY=[[778,3.49],[792,3.50],[800,3.52],[804,3.57],[807,3.69],[810,3.86],[812,3.85],[816,3.72],[820,3.70]], HY=[[778,3.72],[784,3.74],[792,3.75],[800,3.77],[808,3.80],[812,3.81],[820,3.83]], yt=(T,x)=>{ for(let i=1;i<T.length;i++) if(x<=T[i][0]||i===T.length-1){ const [a,p]=T[i-1],[b,q]=T[i]; return p+(q-p)*Math.max(0,Math.min(1,(x-a)/(b-a))); } }, y=(x,z)=>{ const w=Math.max(0,Math.min(1,(z-357)/7)); return yt(NY,x)*(1-w)+yt(HY,x)*w; };
/* 西の車線 A（南向き）の z0 から、東の車線 B（北向き）の z1 まで。xo = 曲がり終わりの x。B へは z1 までになめらかに戻る */
function passage(A,B,z0,z1,R1,R2,xo,d=1,ZC=459.6){ const xi=xAt(A,z0), P=[], add=(x,z)=>P.push([x,y(x,z),z]), c1=ZC-R1, c2=ZC-R2, n1=Math.ceil(R1*Math.PI/2/d), n2=Math.ceil(R2*Math.PI/2/d);
  for(let z=z0;z<c1-0.3;z+=d) add(xi,z); for(let k=0;k<=n1;k++){ const t=Math.PI/2*k/n1; add(xi+R1-R1*Math.cos(t),c1+R1*Math.sin(t)); }
  const xa=xi+R1, xb=xo-R2; for(let x=xa+d;x<xb-0.3;x+=d) add(x,ZC); for(let k=0;k<=n2;k++){ const t=Math.PI/2*k/n2; add(xb+R2*Math.sin(t),c2+R2*Math.cos(t)); }
  for(let z=c2-d;z>z1+0.3;z-=d) add(xo+(xAt(B,z)-xo)*sm((c2-z)/(c2-z1)),z); add(xAt(B,z1),z1); return P; }
// 北の通路: 東の車線 A（北向き）の z0 から、西の車線 B（南向き）の z1 まで。奥の通路を 180 度回した形
const north=(A,B,z0,z1,R1,R2,xo)=>{ const f=P=>P.map(p=>[-p[0],p[1],-p[2]]); return passage(f(A),f(B),-z0,-z1,R1,R2,-xo,1,-355.5).map(p=>[-p[0],y(-p[0],-p[2]),-p[2]]); };
/* ---- 時刻表のバス ---- */
{ const pts=X.unpack(zlib.inflateSync(fs.readFileSync(D("bus_net.bin"))),tt.net.n), W={26:[444.6,11],375:[444.6,13]}, E={27:[428,11,815.5],28:[428,12,817.2]}, NEW=new Map(); let n=0;
  const arcAt=(P,z)=>{ const S=X.arcs(P); for(let i=1;i<P.length;i++){ const a=P[i-1],b=P[i]; if((a[2]-z)*(b[2]-z)<=0&&a[2]!==b[2]) return Math.round((S[i-1]+(S[i]-S[i-1])*(z-a[2])/(b[2]-a[2]))*100); } };
  for(const L of tt.legs) for(let k=1;k<L.length;k++){ const [a,,b]=L[k-1], [e,f]=L[k]; if(!W[a]||!E[e]) continue; const q=X.cut(pts[a],L[k-1][1]/100,b<0?-1:b/100).at(-1), w=X.cut(pts[e],f/100,-1)[0]; if(q[2]<450||q[2]>475||w[2]<446||w[2]>475) continue;
    const key=a+"|"+e; let i=NEW.get(key); if(i===undefined){ i=pts.length; NEW.set(key,i); pts.push(passage(pts[a],pts[e],W[a][0],E[e][0],W[a][1],E[e][1],E[e][2])); tt.net.v.push(18); tt.net.sig.push(0); }
    if(L[k][2]>=0&&L[k][2]<arcAt(pts[e],E[e][0])) throw new Error("東の車線がすぐ終わる脚");
    L[k-1][2]=arcAt(pts[a],W[a][0]); L[k][1]=arcAt(pts[e],E[e][0]); L.splice(k,0,[i,0,-1]); k++; n++; }
  let nn=0; const FROM=new Set(), Z0=375, Z1=377, at=(P,z)=>{ const x=xAt(P,z); return x; };
  for(const L of tt.legs) for(let k=1;k<L.length;k++){ if(L[k][0]===26&&k>1&&L[k-1][0]===4745&&L[k-2][0]===27) L.splice(--k,1);   // 東の車線の後に、行き過ぎる切れ端が付いていた脚
    const [a,,b]=L[k-1], [e,f]=L[k]; if(e!==26&&e!==375) continue; const q=X.cut(pts[a],L[k-1][1]/100,b<0?-1:b/100).at(-1), w=X.cut(pts[e],f/100,-1)[0]; if(q[0]<812||q[0]>824||q[2]>373||q[2]<350||w[2]>Z1||w[2]<350) continue;
    const xa=at(pts[a],Z0); if(xa===null||arcAt(pts[a],Z0)<L[k-1][1]){ console.log("北の通路: 残した脚",a,L[k-1],q.map(Math.round).join()); continue; }
    const key="N"+a+"|"+e; let i=NEW.get(key); if(i===undefined){ i=pts.length; NEW.set(key,i); const wide=xa>817; pts.push(north(pts[a],pts[e],Z0,Z1,wide?12:11,e===375?13:11,xAt(pts[e],Z1))); tt.net.v.push(18); tt.net.sig.push(0); }
    if(L[k][2]>=0&&L[k][2]<arcAt(pts[e],Z1)) throw new Error("西の車線がすぐ終わる脚"); L[k-1][2]=arcAt(pts[a],Z0); L[k][1]=arcAt(pts[e],Z1); L.splice(k,0,[i,0,-1]); k++; nn++; FROM.add(a); }
  console.log("北の通路: つなぎ直した脚",nn,"東の車線",[...FROM].join());
  const o=tt.net.n; tt.net.n=pts.length; tt.tenmaya=1; fs.writeFileSync(D("bus_net.bin"),zlib.deflateSync(X.pack(pts),{level:9})); wr("bus_tt.json",tt);
  const x=rd("bus_exit.json"); x.net=tt.net.n; wr("bus_exit.json",x); console.log("時刻表のバス: つなぎ直した脚",n,"足した部品",NEW.size,o,"→",tt.net.n); }
/* ---- 運転する 3 系統 ---- */
{ const main=rd("bus.json"), more=rd("bus_routes.json"), U=more.routes.find(r=>r.key==="uno_shinonomi"), west=U.path.filter(p=>p[0]>778&&p[0]<784&&p[2]>355&&p[2]<449).map(p=>p.slice());
  for(const r of [main,...more.routes]){ const P=r.path, i0=P.findIndex(p=>p[0]>778&&p[0]<786&&p[2]>357&&p[2]<359), m=P.findIndex((p,i)=>i>i0&&p[0]>796&&p[0]<804&&p[2]>455&&p[2]<467); if(i0<0||m<0||m-i0>200) continue;
    let i1=m; while(P[i1][2]>411||P[i1][0]<812) i1++; const S=[0]; for(let i=1;i<P.length;i++) S.push(S[i-1]+hyp(P[i][0]-P[i-1][0],P[i][2]-P[i-1][2]));
    // 西側: のりばに停まっているバス（x 784.4〜）の横を、1m 以上あけて通る（四御神線が元から通っていた車線）
    const old=P.slice(i0,i1+1), W=[]; for(let i=0;old[i][2]<446.5&&i<old.length;i++){ const p=old[i].slice(), u=xAt(west,p[2]); if(u!==null) p[0]=r2(p[0]+(u+0.7-p[0])*sm((p[2]-364)/14)); W.push(p); if(old[i+1][2]<=old[i][2]&&old[i][2]>400) break; }
    const zs=W.at(-1)[2], B=old.slice(m-i0).map(p=>p[2]>424&&p[2]<447?[816,p[1],p[2]]:p[2]<=424?[p[0]+(816-p[0])*sm((p[2]-411)/13),p[1],p[2]]:p), z2=c=>B.find(p=>p[2]<=c)[2], E0=passage(W,B,zs,z2(436),13,12,817.1), T=[...E0,...B.filter(p=>p[2]<z2(436)-0.3&&p[0]>812)].slice(1).map(p=>p.map(r2)), N=[...W,...T]; N[N.length-1]=old.at(-1);
    const NS=[S[i0]]; for(let i=1;i<N.length;i++) NS.push(NS[i-1]+hyp(N[i][0]-N[i-1][0],N[i][2]-N[i-1][2])); const d=NS.at(-1)-S[i1], mv=s=>s<=S[i0]?s:s>=S[i1]?r2(s+d):r2(S[i0]+(s-S[i0])*(NS.at(-1)-S[i0])/(S[i1]-S[i0]));
    P.splice(i0,i1-i0+1,...N); for(const s of r.stops) s.arc=mv(s.arc); for(const g of r.signals||[]){ g.s=mv(g.s); if(g.stop!=null) g.stop=mv(g.stop); } console.log("運転する系統",r.key||"ryobi_saidaiji","点",old.length,"→",N.length,"長さ",r2(d)); }
  wr("bus.json",main); wr("bus_routes.json",more); }
/* ---- のりば・ベンチ ---- */
{ const J=rd("bus_stops.json"), MV={"27_9":-4.06,"27_10":-3.9}, w=rd("walknav.json"); J.ver=tt.traffic+"|"+tt.net.n;
  for(const s of J.stops){ if(s[0]==="27_3#1") s[3]=787.38; if(s[0]==="27_10#1") s[3]=809.72;   // 標柱が縁石から 0.1m 車道へはみ出していた
    const d=MV[s[0]]; if(!d) continue; s[4]=r2(s[4]+d); s[8]=r2(s[8]+d); for(const b of s[6]) b[1]=r2(b[1]+d); }
  for(const k in MV){ if(w.bs[k]) w.bs[k][2]=r2(w.bs[k][2]+MV[k]); for(const L of w.sp["bus#"+k]||[]) for(const p of L) p[2]=r2(p[2]+MV[k]); }
  // 島の床の高さ（TenBC.y）に合わせる
  const app=fs.readFileSync(R+"/tools/app/app.js","utf8"), a0=app.indexOf("const TenBC = (() => {"), TB=vm.runInNewContext(app.slice(a0,app.indexOf("\n})();",a0)+6)+";TenBC",{Math}), fy=p=>Math.round(TB.y(p[0],p[2])*1000)/1000, on=p=>p[0]<810.2&&TB.on(Math.min(809.85,p[0]),p[2]), inn=p=>{ if(on(p)&&p[0]>809.6) p[0]=809.6; };   // 島の東の縁（x 809.9）から外れていた待つ場所は、縁石の上へ
  for(const s of J.stops) if(s[0].startsWith("27_")) if(s[7]>809.6&&s[7]<810.2) s[7]=809.6;
  for(const k in w.bs) if(k.startsWith("27_")){ inn(w.bs[k]); for(const L of w.sp["bus#"+k]||[]) L.forEach(inn); if(on(w.bs[k])) w.bs[k][1]=fy(w.bs[k]); for(const L of w.sp["bus#"+k]||[]) for(const p of L) if(on(p)) p[1]=r2(fy(p)); }
  fs.writeFileSync(D("bus_stops.json"),JSON.stringify(J)); wr("walknav.json",w);
  const F=D("busstopfurn.json"), t=fs.readFileSync(F,"utf8"), a='["bwa",787.62,458.63,4.712,3.65,61]'; if(!t.includes(a)) throw new Error("ベンチ"); const h='["bench",788.91,358.96,4.712,3.39,69]'; if(!t.includes(h)) throw new Error("北西のベンチ"); const e='["bench",801.17,355.69,3.142,3.43,70]'; if(!t.includes(e)) throw new Error("北のベンチ"); fs.writeFileSync(F,t.replace(a,'["bwa",790.4,451.2,4.712,3.9,61]').replace(h,'["bench",790.4,363.4,4.712,3.9,69]').replace(e,'["bench",801.17,360.5,3.142,3.97,70]')); }
