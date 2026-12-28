const fs=require('fs'),assert=require('assert/strict');
const THREE=require('../../vendor/three.r128.min.js');
const src=fs.readFileSync('tools/app/app.js','utf8'),R=JSON.parse(fs.readFileSync('data/routes.json','utf8'));
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const timetable=JSON.parse(fs.readFileSync("data/driving_times.json","utf8")).tram;
const ctx={};
new Function("THREE","timetable","globalThis","performance","BusTT","Math",`
const S={mode:"car",running:false,clock:43200}, Walk={active:false}, camera={position:new THREE.Vector3(0,10,0)};
const ServiceTimes={trips:(kind,key)=>TramDuty.today()[key].map(t=>t.row)};
const LIVERIES_7000=[{}], scene={add(){},remove(){}}, JR={MODELS:{}},VEHICLES={momo2:{len:18},momo:{len:18},t3005:{len:12},t3007:{len:12}}, VEH=()=>VEHICLES.momo;
const makeVehicle=k=>({userData:{len:VEHICLES[k]?.len||12.5},traverse(){}}), makeTram7000=()=>new THREE.Group();
const Car={C:{active:false}},placeOn=()=>{},phaseState=()=>0,batchVeh=()=>{},ModelKit={host(){}};
const PathPool={take:n=>new Float64Array(n)};
`+cut('function mkPath(track){','function roadTurnPath(')+cut('function pathIdx(p, s){','/* 車体の配置（連接車・単車とも）')+cut('const Obs = (()=>{','/* ---------- 自動車（AI） ---------- */')+'\n globalThis.D=TramDuty;globalThis.pt=pathPt;globalThis.mk=mkPath;globalThis.T=Trams;globalThis.G=RailGuard;globalThis.S_ = S;globalThis.Obs_=Obs;')(THREE,timetable,ctx,{now:()=>ctx.S_?.clock*1000||0},{ready:true,day:()=>({kind:process.env.WEEKEND?"休日":"平日"})},Object.assign(Object.create(Math),{random:()=>.5}));
const T=ctx.T;T.init(R);

const {D,pt,mk}=ctx;
for(const holiday of [false,true]){
 const t=D.plan(holiday),seen=new Set();
 for(const first of t.higashi_r){
   let last;
   for(let q=first;q;q=q.next){
     assert(!seen.has(q));seen.add(q);last=q;
     if(q.key.endsWith('_r'))assert.equal(q.next.key,q.platform);
     if(q.next)assert(q.next.d-q.a>=-60&&q.next.d-q.a<=120);
   }
   assert.equal(last.key,'higashi');
 }
 assert.equal(seen.size,holiday?424:432);
}
for(const key of ['seiki_r','higashi_r','seiki'])for(const platform of key==='seiki'?['seiki_r']:['higashi','seiki']){
 const p=mk(D.route(R,key,{platform}).track),q=mk(R[platform].track);
 for(const len of [12,12.5,18]){
  const s=D.reverse(p,p.len,q,len),b=len/2-(len===18?0:.6);
  assert(s!==null,key+' '+platform);assert(pt(p,p.len-b).distanceTo(pt(q,s-b))<.18);
 }
}
const start=5*3600+55*60;
ctx.S_.clock=start;T.populate(null,0,'none');
const fleet=T.list.slice(),prev=new Map(),seen=new Set(),events=[];
assert.equal(fleet.length,13);
for(let i=0;i<(process.env.STEPS||130000);i++){
 
 ctx.S_.clock+=.5;ctx.Obs_.clear();T.registerAll();T.update(.5,ctx.S_.clock);
 assert.equal(T.list.length,fleet.length);
 for(const t of T.list){
  assert(fleet.includes(t));
  const p=pt(t.leg.P,t.pos-t.len/2+(t.len<17?.6:0)),a=prev.get(t);
  if(a&&a.L!==t.leg)assert(a.p.distanceTo(p)<.45,'jump '+a.p.distanceTo(p)+' '+t.leg.key);
  if(t.trip&&a?.tr!==t.trip){
   assert(!seen.has(t.trip));seen.add(t.trip);events.push([Math.round(ctx.S_.clock),t.kind,t.trip.key,t.trip.d0]);
  }
  prev.set(t,{p,L:t.leg,tr:t.trip});
 }
}
console.log('service transitions',events.length,events.slice(0,9),events.slice(-3));
if(process.env.DUMP)for(const t of fleet)console.log(t.kind,t.leg.key,t.trip?.d0,Math.round(t.pos),t.leg.stops[t.stopI]?.name,t.v.toFixed(1),t.retire,t.slot?.branch,t.blockedBy?.kind,t.claim?.d0,t.dwell.toFixed(1),t.hold,t.iv.filter(q=>T.blocks[q.b].owner).map(q=>T.blocks[q.b].owner.kind).join(","))
assert(events.some(e=>e[2]==='seiki'));
if(!process.env.STEPS){
 assert.equal(seen.size,process.env.WEEKEND?424:432);
 assert(fleet.every(t=>t.retire!=null&&t.slot&&t.leg.yard&&!t.trip));
}
