// Isolated regression test for the actual movement/camera functions, with flat floors and collision stubs.
// Run: node tools/tests/walk_gait_test.js. It does not load the complete city or measure motion sickness.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const root=path.resolve(__dirname,"../..");
const app=fs.readFileSync(path.join(root,"tools/app/app.js"),"utf8"), life=fs.readFileSync(path.join(root,"tools/app/life.js"),"utf8");
const THREE=require(path.join(root,"vendor/three.r128.min.js"));
const between=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const gait=between(life,"const WalkGait =","/* ================= v253");
const outdoor=between(app,"  function updateCam(dt){\n    if(W.taxi)","  const _e=new THREE.Euler();");
const movement=between(app,"  function movement(dt){","  function moveStep(dx,dz,dt){");
const indoor=between(life,"  function indoorTick(dt){","  /* ---------- GLB");
function harness(reduced=false,saved=null){
  let click, savedVal=saved;
  const button={textContent:"",title:""};
  const ctx=vm.createContext({THREE, console, window:{OKA_LANG:"ja"}, matchMedia:()=>({matches:reduced,addEventListener(){}}),
    localStorage:{getItem(){return savedVal;},setItem(k,v){savedVal=v;}},
    document:{querySelectorAll:()=>[button],addEventListener(type,fn){if(type==="click")click=fn;}},
  });
  vm.runInContext(gait+`
  let blocked=false, wideSession=null, avatar=null, litT=0, room_sky=null, keys=new Set(), joy={x:0,y:0};
  const place={kind:"shop",door:{x:0,y:0,z:0,yaw:-Math.PI},y:0};
  const IN={x:0,z:0,yaw:0,pitch:0,phase:0,gait:WalkGait.create(),keys:new Set(),press:new Map()};
  const W={x:0,y:0,z:0,yaw:0,pitch:0,vx:0,vz:0,feet:0,speed:0,camY:NaN,car:null,seat:null,view:"fp",turnV:0,dist:3.4,gait:WalkGait.create()};
  const camera=new THREE.PerspectiveCamera(68,1,.12,100), pad={on:false}, Pad={WALK:pad};
  const Station={update(){},belt:()=>null,stairAt:()=>false,ceil:()=>null}, Car={hAt:()=>0}, Chika={cam:()=>null,roof:()=>null,below:()=>false,inCab:()=>false};   // Chika: 駅前の地下。この試験は地上だけ
  const bound=(v,a,b)=>Math.max(a,Math.min(b,v)),has=k=>keys.has(k),accPiece=()=>null;
  function moveStep(dx,dz){if(blocked)return 0; W.x+=dx; W.z+=dz; return Math.hypot(dx,dz);}
  function standUp(){W.seat=null}
  function indoorLight(){} function mzTick(){} function staffTick(){} function walkersTick(){} function statWalk(){} function actsRender(){}
  function freeAt(){return !blocked}
  `+movement+outdoor+indoor,ctx);
  const run=code=>vm.runInContext(code,ctx);
  const toggle=()=>click({target:{closest:()=>true}});
  return {run,toggle,button,saved:()=>savedVal};
}
function range(v){return Math.max(...v)-Math.min(...v);}
function sampleOutdoor(h,fps,run=false){
  return h.run(`(()=>{keys.clear();keys.add("w");${run?'keys.add("shift");':''}
    const a=[], dt=1/${fps}; for(let i=0;i<6*${fps};i++){
      const n=Math.ceil(dt/.05);for(let j=0;j<n;j++) movement(dt/n);updateCam(Math.min(dt,.05));
      if(i>2*${fps}) a.push(camera.position.y);
    }return a})()`);
}
for(const fps of [60,30,10]){
  const h=harness();const walk=range(sampleOutdoor(h,fps)),run=range(sampleOutdoor(h,fps,true));
  console.log(fps+" fps outdoor (cm)",(walk*100).toFixed(2),(run*100).toFixed(2));
  assert(walk>.045&&walk<.058);assert(run>.082&&run<.102);
  assert(h.run('Math.abs(W.gait.roll)<.004 && Math.abs(W.gait.pitch)<.004'));
  assert(h.run('keys.clear(); for(let i=0;i<120;i++){movement(1/60);updateCam(1/60)}; Math.abs(camera.position.y-W.camY)<.0001'));
  h.run('blocked=true;keys.add("w");for(let i=0;i<120;i++){movement(1/60);updateCam(1/60)}');
  assert(h.run('W.gait.amp===0')); 
}
const h=harness();sampleOutdoor(h,60);h.toggle();assert.equal(h.saved(),"low");
const low=range(sampleOutdoor(h,60));assert(low>.023&&low<.026);
h.toggle();assert.equal(h.saved(),"off");assert(range(sampleOutdoor(h,60,true))<1e-8);
assert.equal(h.button.textContent,"歩行の揺れ: オフ");
const reduced=harness(true);assert(range(sampleOutdoor(reduced,60))<1e-8);
const loaded=harness(false,"low");assert(range(sampleOutdoor(loaded,60))<.026);
const indoorH=harness();
function inside(h,run=false){return range(h.run(`(()=>{IN.keys.clear();IN.keys.add("w");${run?'IN.keys.add("shift");':''} const a=[];for(let i=0;i<360;i++){indoorTick(1/60);if(i>120)a.push(window.__camfix.pos[1])}return a})()`));}
const iw=inside(indoorH),ir=inside(indoorH,true);console.log("indoor (cm)",(iw*100).toFixed(2),(ir*100).toFixed(2));assert(iw>.050&&iw<.057);assert(ir>.093&&ir<.101);
assert(indoorH.run('blocked=true;for(let i=0;i<120;i++)indoorTick(1/60);IN.gait.amp===0'));
indoorH.toggle();indoorH.toggle();indoorH.run("blocked=false");assert(inside(indoorH,true)<1e-8);
const real=harness(false,"off"); assert(real.run('place.real={x:100,z:200,y:12,yaw:0};place.y=12;indoorTick(1/60);Math.abs(window.__camfix.pos[0]-100)<1e-8 && Math.abs(window.__camfix.pos[1]-13.5)<1e-8 && Math.abs(window.__camfix.pos[2]-200)<1e-8'));
const idle=harness();sampleOutdoor(idle,60,true);assert(idle.run('wideSession={lift:true};updateCam(1/60);W.gait.amp===0'));
assert(idle.run('wideSession=null;W.view="tp";updateCam(1/60);W.gait.amp===0'));
assert(idle.run('W.view="fp";W.seat={h:0.5};updateCam(1/60);W.gait.amp===0'));
console.log("PASS: gait bounds, walk/run, low/off persistence, reduced motion, blocked/idle, third person, lift and seated.");
