// 3. 遊ぶ時に読む形にまとめる: data/bus_tt.json（便・停留所・時刻）と data/bus_net.bin（通り道の点。deflate）
import fs from "node:fs"; import vm from "node:vm"; import zlib from "node:zlib"; import crypto from "node:crypto"; import path from "node:path"; import { fileURLToPath } from "node:url";
const REPO=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../.."), W=process.argv[2]||"/tmp/busw", J=f=>JSON.parse(fs.readFileSync(W+"/"+f));
const {lanes,conns}=J("lanes.json"), syn=J("syn.json"), pats=J("pat.json"), match=J("match.json"), days=J("days.json"); for(const q of syn){ const A=lanes[q[0]][7], B=lanes[q[1]][7], y0=A[A.length-2], y1=B[1], n=q[3].length/3; for(let i=0;i<n;i++) q[3][i*3+1]=y0+(y1-y0)*i/(n-1||1); } conns.push(...syn);
const ctx={console,Math}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(REPO+"/tools/app/bustt.js","utf8")+";globalThis.T=BusTT;globalThis.Z=BusPlaza;",ctx); const {T}=ctx, X=T._;
const hyp=Math.hypot, STAND={"18_2":1,"18_3":2,"18_4":3,"18_5":4,"18_6":5,"18_7":6,"18_8":7,"18_11":8,"18_1":9,"18_9":10,"18_10":13}, WEST={"224_1":0};
const tri=a=>{ const P=[]; for(let i=0;i<a.length;i+=3) P.push([a[i],a[i+1],a[i+2]]); return P; };
function dp(P,tol){ const keep=new Uint8Array(P.length); keep[0]=keep[P.length-1]=1; const st=[[0,P.length-1]]; while(st.length){ const [a,b]=st.pop(); let m=0,k=-1; const A=P[a],B=P[b],dx=B[0]-A[0],dz=B[2]-A[2],L=hyp(dx,dz)||1e-9; for(let i=a+1;i<b;i++){ const t=((P[i][0]-A[0])*dx+(P[i][2]-A[2])*dz)/L/L, d=Math.max(Math.abs((P[i][0]-A[0])*dz-(P[i][2]-A[2])*dx)/L,Math.abs(P[i][1]-A[1]-(B[1]-A[1])*t)*0.5); if(d>m){ m=d; k=i; } } if(m>tol){ keep[k]=1; st.push([a,k],[k,b]); } } return P.filter((_,i)=>keep[i]); }
const pts=[],v=[],sig=[],id=new Map();
function edge(key,P,vel,g){ let i=id.get(key); if(i===undefined){ i=pts.length; id.set(key,i); pts.push(dp(P,0.04)); v.push(Math.round(vel)); sig.push(g); } return i; }
const Lp=lanes.map(l=>tri(l[7])), yAt=(x,z)=>{ let b=1e9,y=0; for(const k of near(x,z)) for(const q of Lp[k]){ const d=hyp(q[0]-x,q[2]-z); if(d<b){ b=d; y=q[1]; } } return y; };
const G=new Map(); Lp.forEach((P,i)=>{ for(const q of P){ const k=Math.floor(q[0]/40)+","+Math.floor(q[2]/40); (G.get(k)||G.set(k,new Set()).get(k)).add(i); } }); const near=(x,z)=>{ const s=new Set(); for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) for(const k of G.get((Math.floor(x/40)+i)+","+(Math.floor(z/40)+j))||[]) s.add(k); return s; };
// GTFS の形そのまま（車線データに無い構内・細い道）: 角を丸める
function free(P){ const Q=P.map(q=>[Math.max(-4035,Math.min(7295,q[0])),Math.max(-4675,Math.min(4420,q[1]))]);   // 地図の端から 90m まではみ出す所は、端に沿わせる
  for(let n=0;n<2;n++){ const o=[Q[0]]; for(let i=1;i<Q.length;i++){ const a=Q[i-1],b=Q[i]; o.push([a[0]*0.75+b[0]*0.25,a[1]*0.75+b[1]*0.25],[a[0]*0.25+b[0]*0.75,a[1]*0.25+b[1]*0.75]); } o.push(Q.at(-1)); Q.splice(0,Q.length,...o); } return Q.map(q=>[q[0],yAt(q[0],q[1]),q[1]]); }
const legs=[], legId=new Map(); let offm=0;
const plen=t=>t[0]==="F"?(t[1].length-1)*12:t[3]-t[2];
function legOf(raw){ const out=[]; // 交差点の中の短い切れ端の並び（車線 12m 未満・つなぎ）は捨てて、前後の長い車線を 1 本の曲線でつなぐ
  let parts=[]; for(let i=0;i<raw.length;){ const long=t=>t[0]==="F"?t[1].length>3:t[0]==="L"&&(plen(t)>=12||t[2]>0.3||raw.length<4); if(long(raw[i])||i===0){ parts.push(raw[i++]); continue; } let j=i,L=0,short=0; while(j<raw.length&&!long(raw[j])){ L+=plen(raw[j]); if(raw[j][0]==="L") short++; j++; } if(j===raw.length||!short||L>75){ while(i<j) parts.push(raw[i++]); } else i=j; } parts.forEach((t,i)=>{ if(t[0]==="F"){ const L=(t[1].length-1)*12, pr=parts[i-1], nx=parts[i+1]; if(pr&&nx&&t[1].length<=3) return;   // 交差点の中の 1〜3 点は曲線でつなぐ
      if(t[1].length<2) return; const P=free(t[1]); offm+=L; out.push([edge("F"+JSON.stringify(t[1]),P,20,0),0,-1]); return; }
    const lane=t[0]==="L", P=lane?Lp[t[1]]:tri(conns[t[1]][3]), S=X.arcs(P), Ln=S.at(-1), e=edge(t[0]+t[1],P,lane?lanes[t[1]][1]:30,lane&&lanes[t[1]][6]?[lanes[t[1]][6].g,lanes[t[1]][6].ph,+lanes[t[1]][6].s.toFixed(1)]:0);
    const a=t[2]<0.3?0:Math.round(t[2]*100), b=t[3]>Ln-0.3?-1:Math.round(t[3]*100); out.push([e,a,b]); });
  // 1〜2m だけの車線の切れ端（車線変更の途中）は省く
  const f=out.filter(([e,a,b],i)=>i===0||i===out.length-1||b<0||b-a>150||(a===0)); const k=JSON.stringify(f); let i=legId.get(k); if(i===undefined){ i=legs.length; legId.set(k,i); legs.push(f); } return i; }
const stops=[], sid=new Map(), names=[], nid=new Map(), lines=[], lid=new Map(), dests=[], did=new Map(), prof=[], pid=new Map(), masks=[], mid=new Map(), trips=[], P2=[], pid2=new Map(), dprof=[], dpid=new Map(), bprof=[], bpid=new Map();
const uq=(m,L,k,val)=>{ let i=m.get(k); if(i===undefined){ i=L.length; m.set(k,i); L.push(val); } return i; };
const OPS=["ryobi","okaden","chutetsu"]; let drop=0;
pats.forEach((p,pi)=>{ const ml=match[pi]; if(ml.some(l=>!l.parts.length||l.parts.some(t=>t[0]==="F"&&t[1].some(q=>q[0]<-4130||q[0]>7390||q[1]<-4770||q[1]>4515)))){ drop+=p.trips.length; return; }
  const s=p.ids.map((x,i)=>uq(sid,stops,x,[x,uq(nid,names,p.names[i],p.names[i]),STAND[x]||0,p.xz[i][0],p.xz[i][1]])), l=ml.map(q=>[legOf(q.parts),q.a,q.b]);
  const pk=JSON.stringify([s,l,p.cut]), P=uq(pid2,P2,pk,{s,l,c:(p.cut[0]?1:0)+(p.cut[1]?2:0)});
  for(const t of p.trips){ const t0=t.t[0][1], m=days.mask[t.sv]; if(!m||!/[^0]/.test(m)) continue; const off=t.t.flatMap(([a,b],i)=>i?[a-t0,b-a]:[b-a]), H=t.hsi.map(h=>(h||t.hs).replace(/\s+/g," ").trim()), dl=[]; H.forEach((h,i)=>{ if(!i||h!==H[i-1]) dl.push(i,uq(did,dests,h,h)); });
    const line=uq(lid,lines,p.op+"|"+t.no+"|"+t.ln,[OPS.indexOf(p.op),t.no,t.ln]), pu=t.pu.join("");
    trips.push([P,line,t0,uq(pid,prof,off.join(),off),uq(mid,masks,m,m),uq(dpid,dprof,dl.join(),dl),uq(bpid,bprof,pu,pu)]); } });
// 回送の入り（市役所筋を南から）と出（市役所筋を南へ）: のりばに着く脚・のりばから出る脚のうち、いちばん多く使うもの
const use={in:new Map(),out:new Map()}; const wt=new Map(); trips.forEach(t=>wt.set(t[0],(wt.get(t[0])||0)+1));
P2.forEach((p,i)=>p.l.forEach(([l,a,b])=>{ const e=k=>pts[legs[l][k][0]]; const last=pts[legs[l].at(-1)[0]].at(-1), first=pts[legs[l][0][0]][0]; if(stops[p.s[b]][2]&&last[2]>10&&last[0]<-49.5&&Math.abs(last[2]-22)<6) use.in.set(l,(use.in.get(l)||0)+(wt.get(i)||0)); if(stops[p.s[a]][2]&&first[2]>40) use.out.set(l,(use.out.get(l)||0)+(wt.get(i)||0)); }));
const top=m=>[...m].sort((a,b)=>b[1]-a[1])[0]?.[0];
trips.sort((a,b)=>a[2]-b[2]||a[0]-b[0]);
const tj=crypto.createHash("md5").update(fs.readFileSync(REPO+"/data/traffic.json")).digest("hex").slice(0,10);
const tt={v:1,src:"両備バス・岡電バス・中鉄バス GTFS-JP（CC BY 4.0）",acquired:"2026-12-25",from:days.from,days:days.n,kind:days.kind,end:days.end,traffic:tj,dh:{in:top(use.in),out:top(use.out),len:190},names,stops,lines,dests,pats:P2,legs,prof,dprof,bprof,masks,trips};
const bin=X.pack(pts), meta={n:pts.length,v,sig}; tt.net=meta;
fs.writeFileSync(REPO+"/data/bus_tt.json",JSON.stringify(tt)); fs.writeFileSync(REPO+"/data/bus_net.bin",zlib.deflateSync(bin,{level:9}));
console.log({停留所:stops.length,系統の形:P2.length,脚:legs.length,部品:pts.length,点:pts.reduce((a,b)=>a+b.length,0),便:trips.length,時刻の型:prof.length,日の型:masks.length,捨てた便:drop,車線に無いkm:+(offm/1000).toFixed(2),回送:tt.dh}, "json",(fs.statSync(REPO+"/data/bus_tt.json").size/1024|0)+"KB","gz",(zlib.gzipSync(JSON.stringify(tt)).length/1024|0)+"KB","bin",(fs.statSync(REPO+"/data/bus_net.bin").size/1024|0)+"KB");
