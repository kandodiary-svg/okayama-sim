const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const THREE=require('../../vendor/three.r128.min.js');
const src=fs.readFileSync('tools/app/app.js','utf8'),R=JSON.parse(fs.readFileSync('data/routes.json','utf8'));
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const timetable=JSON.parse(fs.readFileSync("data/driving_times.json","utf8")).tram;
const ctx=vm.createContext({THREE,console,performance,timetable});
vm.runInContext(`
const S={mode:"car",running:false,clock:43200}, Walk={active:false}, camera={position:new THREE.Vector3(0,10,0)};
const ServiceTimes={trips:(kind,key)=>timetable[key]||[]};
const LIVERIES_7000=[{}], scene={add(){},remove(){}}, JR={MODELS:{}},VEHICLES={momo:{len:18},t3005:{len:12},t3007:{len:12}}, VEH=()=>VEHICLES.momo;
const makeVehicle=k=>({userData:{len:VEHICLES[k]?.len||12},traverse(){}}), makeTram7000=()=>new THREE.Group();
const Car={C:{active:false}},placeOn=()=>{},phaseState=()=>0,batchVeh=()=>{},ModelKit={host(){}};
const PathPool={take:n=>new Float64Array(n)};
`+cut('function mkPath(track){','function roadTurnPath(')+cut('function pathIdx(p, s){','/* 車体の配置（連接車・単車とも）')+cut('const Obs = (()=>{','/* ---------- 自動車（AI） ---------- */')+'\n globalThis.T=Trams;globalThis.G=RailGuard;globalThis.S_ = S;globalThis.Obs_=Obs;',ctx);
const T=ctx.T;T.init(R);
let n=0,dist=0,checks=0;
for(const t0 of [7*3600,8*3600,12*3600,17*3600,21*3600]){
 ctx.S_.clock=t0; T.populate(null,0,"none");let prev=new Map();
 for(let k=0;k<1600;k++){
  ctx.S_.clock+=0.25;ctx.Obs_.clear();T.registerAll();T.update(.25,ctx.S_.clock);
  for(const t of T.list){
   const before=prev.get(t);if(before&&before.leg===t.leg)dist+=Math.max(0,t.pos-before.pos);
   prev.set(t,{leg:t.leg,pos:t.pos});
  }
  if(k%20===0)for(const t of T.list){
   const r=ctx.G.record(t,'tram',t.leg.P,t.pos,t.len,1.25,1,vm.runInContext('pathPt',ctx));
   assert(ctx.G.vacant(r),'tram body conflict on source routes');checks++;
  }
  n++;
 }
}
console.log('actual Trams.update integration (weekday timetable, no rendering):', {n,dist,checks});
assert(dist>1000);
