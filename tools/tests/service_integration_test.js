// Run actual JR.update and Walk.service extracted from app source; physics-only, no world/render.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('tools/app/app.js','utf8');
const cut=(a,b)=>{let i=s.indexOf(a);assert(i>=0);let j=s.indexOf(b,i);assert(j>i);return s.slice(i,j);};
const gc=cut('const RailGuard=(()=>{','function railPlayer()');
const jr=cut('  function update(dt, t, walk){','  function place(T){');
const walk=cut('  function service(line,dt){','  /* v195: 路面電車は岡電の時刻表');
const ctx=vm.createContext({console,performance});
vm.runInContext(`
const S={clock:0,t:0},JRT={ready:false},ready=true,MODELS={hs:{w:3.36},local:{w:2.95}},trains=[];
let ck=null,lastSC=null,PL=null;
const P={len:20000},R={len:20000,reverse:true},sv={vmax:83,dec:.8,acc:.8};
const pt=(L,s,out)=>{out.x=s;out.y=0;out.z=0;return out;};
const pathPt=(P,s,out)=>out.set(P.reverse?20000-s:s,0,0);
const pathIdx=()=>0;
const root={remove(){}},spawned=new Set(),retryRun=new Map();
const syncRailPlayer=()=>{},sound=()=>{},place=T=>{if(T.path)RailGuard.put(railLine(T));},turnTrain=()=>true;
const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
const W={car:null},JW={log:[]},OBS={};
const probe={set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}};
const isRail=()=>true,tramClearance=()=>Infinity,jwGap=()=>Infinity,jbGap=()=>Infinity,walkBlockAdmission=()=>true,doorSound=()=>{},phaseState=()=>0;
const finish=()=>{throw Error("unexpected finish")},flipLoop=()=>true,jwEnd=()=>{},setOpenSides=()=>{},learnSeg=()=>{};
// 車とぶつからないかの点検はバスだけ（app.js の solidBusMove）。ここは列車だけなので、本物と同じく「進んでよい」を返す
const solidBusMove=l=>{if(l.kind==="bus")throw Error("bus in rail test");return true;};
`+gc+`
const guardJR=T=>RailGuard.record(T,"jr",T.L,T.s,T.len,MODELS[T.mk].w/2,T.dir,pt);
const railLine=(l,front=l.travel)=>RailGuard.record(l,"walk",l.path,front,l.model.userData.len,MODELS[l.model.userData.mk].w/2);
`+jr+walk+`
globalThis.G=RailGuard;globalThis.up=update;globalThis.svc=service;globalThis.train=()=>trains;globalThis.mk=(front,dir,len,mk)=>({L:P,s:front,dir,len,mk,sv,v:83,state:"run",stopped:true,g:{}});
globalThis.makeLine=(path,arc,len,mk)=>({kind:"jr",path,travel:arc,model:{visible:true,userData:{len,mk}},v:83,vmax:83,acc:0,index:0,stops:[{arc:19000,name:"far"}],signals:[],intervals:[],dwell:0});
globalThis.ps=[P,R];globalThis.checkJR=()=>trains.every(t=>RailGuard.vacant(guardJR(t)));
globalThis.prepareWalk=L=>{RailGuard.sync("walk",L.map(l=>railLine(l)));};
globalThis.checkWalk=L=>L.every(l=>RailGuard.vacant(railLine(l)));
`,ctx);
const G=ctx.G;
for(const [mk,len] of [['local',100],['hs',410]]){
 for(const reverse of [false,true]){
  const ts=ctx.train();ts.length=0;G.sync('jr',[]);
  ts.push(ctx.mk(3000,1,len,mk),ctx.mk(4800,reverse?-1:1,len,mk));if(!reverse)ts[1].v=0;
  for(let i=0;i<500;i++){ctx.up(.2,0,false);assert(ctx.checkJR(),'JR.update overlap');}
  console.log('JR.update',mk,reverse?'head-on':'same direction','PASS',ts.map(t=>Math.round(t.s)));
  G.sync('jr',[]);ts.length=0;
  const lines=[ctx.makeLine(ctx.ps[0],3000,len,mk),ctx.makeLine(ctx.ps[reverse?1:0],reverse?15200:4800,len,mk)];if(!reverse){lines[1].v=0;lines[1].vmax=0.01;}
  ctx.prepareWalk(lines);
  for(let i=0;i<500;i++){for(const l of lines)ctx.svc(l,.2);assert(ctx.checkWalk(lines),'Walk.service overlap');}
  console.log('Walk.service',mk,reverse?'head-on':'same direction','PASS',lines.map(l=>Math.round(l.travel)));G.sync('walk',[]);
 }
}
