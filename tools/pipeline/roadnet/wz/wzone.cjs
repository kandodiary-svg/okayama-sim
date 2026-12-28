const BSTOP=(()=>{ try{ const J=JSON.parse(require("fs").readFileSync(process.env.BSTOP||"/home/claude/okayama-sim/data/bus_stops.json")); const L=J.stops.map(q=>({id:q[0],x:q[3],z:q[4],y:q[5],b:q[6]})); return {ready:true,near:(x,z,r)=>L.filter(s=>Math.abs(s.b[0][0]-x)<r&&Math.abs(s.b[0][1]-z)<r&&Math.hypot(s.b[0][0]-x,s.b[0][1]-z)<r).map(s=>({s,d:0}))}; }catch(e){ return {ready:false,near:()=>[]}; } })();
const PED=(()=>{ try{ const fs=require("fs"),zl=require("zlib"),D=(fs.existsSync(process.argv[3]+"/geo_drive.txt")?process.argv[3]:"/home/claude/okayama-sim/data"),q=JSON.parse(fs.readFileSync("/home/claude/okayama-sim/data/scene.json")).drive,b=zl.inflateSync(Buffer.from(fs.readFileSync(D+"/geo_drive.txt","utf8"),"base64")),n=q.nx*q.nz,K=new Uint8Array(b.subarray(2*n,3*n)); try{ let i=0; for(const v of JSON.parse(fs.readFileSync(process.argv[3]+"/lanecut.json")).d){ i+=v; if(K[i]===2) K[i]=1; } }catch(e){} return (x,z)=>K[Math.floor((z-q.z0)/q.step)*q.nx+Math.floor((x-q.x0)/q.step)]; }catch(e){ return ()=>1; } })();
/* AI の車だけを画面なしで走らせて数える: node sim.cjs <app.js> <data> <x,z> [時刻] [分] [seed]  → JSON 1 行 */
const fs=require("fs"),path=require("path"),vm=require("vm"); const T=require("/home/claude/okayama-sim/tools/tests/nav_lib.cjs"), slice=T.slice; const zlib=require("zlib");
const [,, app, dir, cz, hour="7.5", min="10", seed="1", quiet]=process.argv; const [CX,CZ]=cz.split(",").map(Number);
let sd=(+seed)*7919+13; const rnd=()=>{ sd=(sd*1103515245+12345)&0x7fffffff; return sd/0x7fffffff; };
const src=fs.readFileSync(app,"utf8"), has=(s)=>src.includes(s);
const M=Object.create(Math); for(const k of Object.getOwnPropertyNames(Math)) M[k]=Math[k]; M.random=rnd;
class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}copy(v){return this.set(v.x,v.y,v.z)}length(){return Math.hypot(this.x,this.y,this.z)}normalize(){const l=this.length()||1;this.x/=l;this.y/=l;this.z/=l;return this}dot(v){return this.x*v.x+this.y*v.y+this.z*v.z}}
const THREE={Vector3:V3}; for(const k of["Matrix4","Euler","Quaternion","Color"]) THREE[k]=class{};
const box={THREE,console:{log(){},warn(){},error:console.error},performance,Math:M,S:{routes:null,t:0,clock:+hour*3600,mode:"car"},Prefs:{},Walk:{active:false,svc:[]},Trams:{list:[]},Env:{st:{}},LQ:{car:1},PLAYER_POS:{on:false},RoadSolid:{depth:()=>0,model:()=>null,current:()=>null,snap:()=>null,enforce:()=>false,visual(){},movable:()=>null,sweep:()=>false,rendered:()=>null,body:()=>null,playerMove:()=>null},PAGE_VERSION:"",
 Car:{C:{active:false},P:{len:4},blocked:()=>false,kindAt:()=>1,pedestrianSurface:(x,z)=>PED(x,z),hAt:()=>0},BusStops:BSTOP,TrackGrid:{ready:()=>false,dist:()=>99},camera:{position:new V3(CX,8,CZ),getWorldDirection:(f)=>f.set(1,0,0)},Nav:{graph:()=>null},setTimeout,clearTimeout,URLSearchParams,location:{search:""}};
box.window=box; vm.createContext(box);
const VEHM=src.includes("VehMove.accel")?fs.readFileSync(process.env.VEHM||"/home/claude/okayama-sim/tools/app/vehmove.js","utf8").replace(/^const VehMove/m,"var VehMove"):"";
const parts=[slice(src,"const PathPool = ",/\}\)\(\);\n/),slice(src,"function mkPath(",/\n\}\n/),slice(src,"function roadTurnPath(",/\n\}\n/),slice(src,"function pathIdx(",/\nfunction pathTan[^\n]*\n/),slice(src,"const AvenueFix = ",/\n\}\)\(\);\n/),slice(src,"function raiseLimits(",/\n\}\n/),slice(src,"function trafficPts(",/\n\}\n/),slice(src,"const Obs = (()",/\n\}\)\(\);\n/),
 slice(src,"const CYCLE=",/\n/),slice(src,"const PH2=",/\n/),slice(src,"function phaseWin(",/\n/),slice(src,"function phaseState(",/\n\}\n/),
 VEHM,slice(src,"const Traffic = (()",/\n\}\)\(\);\n/).replace("buildMeshes(); ready=true;","ready=true;").replace(/\n    draw\((dt)?\);\n/,"\n").replace("lane:false,na:!!c.na","lane:false,ci,na:!!c.na").replace("this.i=o.i;","this.i=o.i;if(o.ci!==undefined)this.ci=o.ci;").replace("return {zone,rivals,yields,midStop}","return {zone,rivals,rivalsW,yields,midStop,initPts(){_pts=new Map();}}").replace(/^const/,"var")];
{ const K=Object.keys(box).filter(k=>k!=="window"); const F=new Function("window",...K,parts.join("\n")+"\nreturn {Traffic,pp_:pathPt,raiseLimits_:raiseLimits,Obs_:Obs,phaseState_:phaseState};"); Object.assign(box,F(box,...K.map(k=>box[k]))); }
const tj=JSON.parse(fs.readFileSync(path.join(dir,"traffic.json"),"utf8")); { const b=zlib.inflateSync(Buffer.from(fs.readFileSync(path.join(dir,tj.pts.file),"utf8").trim(),"base64")),N=tj.pts.n,A=new Float64Array(N*3);
 for(let c=0;c<3;c++){const o=c*4*N;for(let i=0;i<N;i++)A[i*3+c]=b[o+i]|(b[o+N+i]<<8)|(b[o+2*N+i]<<16)|(b[o+3*N+i]<<24);} for(const L of[tj.lanes,tj.conns])for(const e of L)for(let k=e.o+1;k<e.o+e.m;k++)for(let q=0;q<3;q++)A[k*3+q]+=A[k*3-3+q]; for(let i=0;i<A.length;i++)A[i]/=100; tj.PTS=A; }
box.S.scene={isects:JSON.parse(fs.readFileSync(path.join(dir,"scene.json"),"utf8")).isects}; box.raiseLimits_(tj); box.Traffic.init(tj);
box.pp=(P,s)=>{const q=box.pp_(P,s,new V3());return q;};

/* 交差点の中の 2 本の線を、実際の車体（バス・4t・2t・乗用車）で通した時に、今の決まり（交わる所）を守っていても当たる組を探し、車体から求めた「交わる所」を出す。
   K/N: 分けて走る番号と数。OUT: 書き出し先。NOWZ=1: 今の wz を使わずに数える */
{ const Tr=box.Traffic, S=Tr.segs, Z=(Tr.zones.initPts(),Tr.zones), K=+process.env.K||0, N=+process.env.N||1, EX=+process.env.EX||1.0, st=0.5, V=new V3();
const CI=new Map(); S.forEach((g,i)=>{ if(g.ci!==undefined) CI.set(i,g.ci); });
const TY=[["bus",10.5,2.49],["truck4",8.4,2.2],["truck",6.2,1.9],["sedan",4.6,1.76]], CB=[]; for(let i=0;i<4;i++) for(let j=0;j<4;j++) CB.push([i,j,TY[i][2]+TY[j][2]]); CB.sort((a,b)=>a[2]-b[2]);
const big=(g)=>{ if(g._b===undefined){ const f=S[g.from],e=S[g.next[0]]; g._b=!g.nb&&f.c!=='r'&&e.c!=='r'&&!f.nw&&!e.nw&&!f.wd&&!e.wd; } return g._b; };
const byNode=new Map(); for(const g of S){ if(g.lane||g.kind==="u"||g.na||g.ci===undefined) continue; const a=S[g.from],b=S[g.next[0]]; if(!a||!b||a.na||b.na) continue; (byNode.get(g.node)||byNode.set(g.node,[]).get(g.node)).push(g); }
function ext(g){ const a=S[g.from].P,b=S[g.next[0]].P; return (s)=> s<0?box.pp(a,Math.max(0,a.len+s)):s>g.P.len?box.pp(b,Math.min(b.len,s-g.P.len)):box.pp(g.P,s); }
function poses(g,T){ g._p=g._p||{}; if(g._p[T[0]]) return g._p[T[0]]; const f=ext(g),ax=T[1]*0.3,R=[],fr=S[g.from],w0=fr.sig?-(fr.P.len-fr.sig.s):0; for(let c=w0-T[1]/2;c<=g.P.len+T[1]/2+3;c+=st){ const A=f(c+ax),x=A.x,y=A.y,z=A.z,B=f(c-ax); let dx=x-B.x,dz=z-B.z; const L=Math.hypot(dx,dz)||1; R.push({f:c+T[1]/2,r:c-T[1]/2,wait:c+T[1]/2<=w0+0.3,x:(x+B.x)/2,z:(z+B.z)/2,y:(y+B.y)/2,dx:dx/L,dz:dz/L,hl:T[1]/2*.96,hw:T[2]/2*.88}); } return g._p[T[0]]=R; }
const sat=(a,b)=>{const X=b.x-a.x,Z=b.z-a.z;for(const[u,v]of[[a.dx,a.dz],[a.dz,-a.dx],[b.dx,b.dz],[b.dz,-b.dx]]){const d=Math.abs(X*u+Z*v),ra=a.hl*Math.abs(a.dx*u+a.dz*v)+a.hw*Math.abs(a.dz*u-a.dx*v),rb=b.hl*Math.abs(b.dx*u+b.dz*v)+b.hw*Math.abs(b.dz*u-b.dx*v);if(d>=ra+rb)return false}return true};
const wz=[], bad=[], cnt={}; let np=0, ix=0;
for(const [node,G] of byNode){ if(ix++%N!==K) continue; for(const g of G) for(const o of G){ if(o.i<=g.i||o.from===g.from||o.next[0]===g.next[0]) continue; np++;
  const Q=[...Z.rivals(g),...Z.rivalsW(g)].filter(r=>r.o===o&&!r.z.merge), mine=[]; let U=null, any=0;
  for(const [i,j,w] of CB){ const A=TY[i],B=TY[j]; if(A[2]>2&&!big(g)||B[2]>2&&!big(o)) continue; const zs=[...Q.filter(r=>!(r.big&&w<r.big)).map(r=>r.z),...mine.filter(m=>w>=m.w).map(m=>m.z)];
    const pa=poses(g,A), pb=poses(o,B); let me=0, at=null;
    for(const a of pa) for(const b of pb){ const dx=a.x-b.x,dz=a.z-b.z,R=(A[1]+B[1])/2; if(dx>R||dx<-R||dz>R||dz<-R||dx*dx+dz*dz>R*R||Math.abs(a.y-b.y)>1.7||a.wait&&b.wait||a.r>=g.P.len&&b.r>=o.P.len||!sat(a,b)) continue;
      if(!U) U=[1e9,-1e9,1e9,-1e9]; if(a.f<U[0])U[0]=a.f; if(a.r>U[1])U[1]=a.r; if(b.f<U[2])U[2]=b.f; if(b.r>U[3])U[3]=b.r;
      let e=99; for(const z of zs){ const q=Math.max(0,z.a0-a.f,a.r-z.a1,z.b0-b.f,b.r-z.b1); if(q<e) e=q; } if(e>=EX && e>me){ me=e; at=a; } }
    if(me){ const k=A[0]+'×'+B[0]; cnt[k]=(cnt[k]||0)+1; if(!any){ any=1; bad.push([g.i,o.i,g.kind+o.kind,k,+me.toFixed(1),+at.x.toFixed(0),+at.z.toFixed(0),S[g.from].c,S[o.from].c]); }
      mine.push({w:w-0.05,z:{a0:U[0]-0.3,a1:U[1]+0.3,b0:U[2]-0.3,b1:U[3]+0.3}}); } }
  for(const m of mine) wz.push([g.ci,o.ci,Math.round(m.w*100),...[m.z.a0,m.z.a1,m.z.b0,m.z.b1].map(v=>Math.round(v*10))]);
 } for(const g of G) g._p=null; }
fs.writeFileSync(process.env.OUT,JSON.stringify({np,cnt,bad,wz})); console.log(K,np,bad.length,wz.length,JSON.stringify(cnt)); }
