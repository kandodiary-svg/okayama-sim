// 天満屋バスステーションの島のまわりを通るバスの道（時刻表の全系統と、運転する全系統）が、柱・店・南の建物・北の植え込みから離れているか（v439）。長さ 10.5m・幅 2.49m の車体で調べる
// node tools/tests/tenmaya_passage_test.mjs
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib";
const R=process.env.REPO||path.resolve(import.meta.dirname,"../.."), rd=f=>fs.readFileSync(path.join(R,f)), c={console,Math,Date}; vm.createContext(c); vm.runInContext(rd("tools/app/bustt.js")+";globalThis.T=BusTT;",c); const X=c.T._, tt=JSON.parse(rd("data/bus_tt.json"));
X.set(tt,{pts:X.unpack(zlib.inflateSync(rd("data/bus_net.bin")),tt.net.n),v:tt.net.v,sig:tt.net.sig});
const app=rd("tools/app/app.js").toString(), i0=app.indexOf("const TenBC = (() => {"), B=vm.runInNewContext(app.slice(i0,app.indexOf("})();",i0)+5)+";TenBC",{Math});
const Y=-2*Math.PI/180, W=(x,z)=>[799.1+x*Math.cos(Y)+z*Math.sin(Y),408.2-x*Math.sin(Y)+z*Math.cos(Y)], rect=(a,b,x,z)=>[[a,b],[x,b],[x,z],[a,z]], h=0.475;
const OB=B.pillars.map(([x,z])=>["柱",rect(x-h,z-h,x+h,z+h)]); OB.push(["店",[[-5.2,-44],[3.6,-44],[5.4,45],[-3.4,45]].map(p=>W(...p))],["南の建物",rect(792.8,464.3,806.8,478)],["南の建物",rect(806.8,465.9,813.3,478)],["北の植え込み",rect(793.4,349.6,799,351.9)],["北の植え込み",rect(806.8,350,812.9,352.2)]);
const inP=(P,x,z)=>{ let c=false; for(let i=0,j=P.length-1;i<P.length;j=i++){ const a=P[i],b=P[j]; if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) c=!c; } return c; };
const sd=(P,x,z)=>{ let d=1e9; for(let i=0,j=P.length-1;i<P.length;j=i++){ const a=P[j],b=P[i],ux=b[0]-a[0],uz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*ux+(z-a[1])*uz)/(ux*ux+uz*uz||1))); d=Math.min(d,Math.hypot(x-a[0]-ux*t,z-a[1]-uz*t)); } return inP(P,x,z)?-d:d; };
let bad=0, n=0; const best={};
function run(name,P){ const S=X.arcs(P), near=P.some(p=>p[0]>786&&p[0]<812&&p[2]>345&&p[2]<470); if(!near) return; n++; const at=s=>X.ptAt({P,S},Math.max(0,Math.min(S.at(-1),s))); let k0=0;
  for(let s=3;s<S.at(-1)-3;s+=0.5){ const q=at(s); if(q.x<774||q.x>824||q.z<344||q.z>470) { s+=2; continue; } const a=at(s+2.55), b=at(s-2.75), dx=a.x-b.x, dz=a.z-b.z, L=Math.hypot(dx,dz)||1, fx=dx/L, fz=dz/L, cx=b.x+fx*2.75, cz=b.z+fz*2.75;
    for(const [nm,Q] of OB){ if(Math.hypot(Q[0][0]-cx,Q[0][1]-cz)>14&&nm!=="店"&&!nm.startsWith("南")) continue; for(let u=-5.25;u<=5.26;u+=1.05) for(const v of [-1.245,0,1.245]){ const d=sd(Q,cx+fx*u+fz*v,cz+fz*u-fx*v); if(!(nm in best)||d<best[nm][0]) best[nm]=[+d.toFixed(2),name,cx.toFixed(0)+","+cz.toFixed(0)]; if(d<0.5&&!k0){ k0=1; bad++; console.log("近すぎる",name,nm,d.toFixed(2),cx.toFixed(1),cz.toFixed(1)); } } }
    for(const [u,v] of [[2.55,1.1],[2.55,-1.1],[-2.75,1.1],[-2.75,-1.1]]) if(B.on(cx+fx*u+fz*v,cz+fz*u-fx*v)&&!k0){ k0=1; bad++; console.log("車輪が島に乗る",name,cx.toFixed(1),cz.toFixed(1)); } } }
tt.pats.forEach((_,i)=>run("時刻表"+i,X.pathOf(i).P)); for(const r of [JSON.parse(rd("data/bus.json")),...JSON.parse(rd("data/bus_routes.json")).routes]) run(r.key||"西大寺線",r.path);
console.log("天満屋を通る道",n,"最小のすき間",JSON.stringify(best)); console.log(bad||n<100?"tenmaya_passage_test NG "+bad:"tenmaya_passage_test ok"); process.exit(bad||n<100?1:0);
