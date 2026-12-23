// Run from repository root. Rendering and vehicle construction are mocked; source route selection and lifecycle are executed.
const fs=require("fs"),vm=require("vm"),assert=require("assert/strict"),THREE=require('../../vendor/three.r128.min.js');
const src=fs.readFileSync('tools/app/app.js','utf8'),R=JSON.parse(fs.readFileSync('data/routes.json','utf8')),base=JSON.parse(fs.readFileSync('data/bus.json','utf8')),B=[{...base,key:'ryobi_saidaiji'},...JSON.parse(fs.readFileSync('data/bus_routes.json','utf8')).routes];
function cut(a,b){let i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,[a,b]);return src.slice(i,j)}
for(const lite of [0,1,2,3,4]){
 const ctx=vm.createContext({THREE,R:structuredClone(R),B:structuredClone(B),LITE_LV:lite,console,performance});
 vm.runInContext(`
 const W={clock:0,x:0,z:0}, S={routes:R,clock:43200,mode:"walk",running:false},Walk={active:true}, camera={position:new THREE.Vector3(0,3,0)},scene=new THREE.Scene(),LITE=LITE_LV>0,LITE_VIEW=LITE_LV===4?500:700;
 const services=[],PathPool={take:n=>new Float64Array(n)},Car={hAt:(x,z,y)=>y,C:{active:false}},JR={MODELS:{},makePlayer:()=>new THREE.Group(),clearPlayerOverlap(){}},VEHICLES={},VEH=()=>({len:18}),LIVERIES_7000=[{}];
 const makeVehicle=(k,d)=>{const g=new THREE.Group();g.userData={single:true,a:g,len:12.5};return g};
 let built=0, seats=0,trackCells=null;
 const makeRyobiBus=(...a)=>{built++;const g=new THREE.Group();g.userData={len:10.5,doors:[]};return g};
 const furnishBus=g=>({obj:g,doors:[],places:[],seats:[]}),furnishSingle=furnishBus,seatPeople=l=>{if(!l.cars.length)throw Error("empty seats");seats++};
 const trimBusCab=()=>{},setBusDoors=()=>{},placeOn=()=>{},drawWestLCD=()=>{}, stopPoint=(line,s)=>({x:0,y:0,z:0}),busBoardPoint=stopPoint;
 const bound=(x,a,b)=>Math.max(a,Math.min(b,x)), ServiceTimes={trips:()=>[]}; const Bus={data:B[0],routes:B,prep:b=>{smoothBusPath(b);return b}};
 const jwInit=()=>{},addYosanLocals=()=>{},tramParkOff=()=>{},watchJXBoards=()=>{};
 `+cut('function mkPath(track){','function roadTurnPath(')+cut('function smoothBusPath(D){','/* 車体の配置（連接車・単車とも）')+cut('const Obs = (()=>{','/* ---------- 自動車（AI） ---------- */')+cut('  function busWheelPose(path,s){','  // 中扉の車体寸法')+cut('  const DWELL={tram:20','  // 坂出でマリンライナー')+cut('  function buildServices(){','  /* ================= v92: JR は時刻表どおり')+
 `
 Trams.init(R);buildServices();globalThis.L=services;globalThis.built=()=>built;globalThis.seats=()=>seats;globalThis.place_=place;globalThis.W_=W;globalThis.camera_=camera;
 `,ctx);
 const buses=ctx.L.filter(l=>l.kind==='bus'),unique=new Set(buses.map(l=>l.src.data.key));assert.equal(unique.size,16);
 const initial=ctx.built(), pending=buses.filter(l=>l.model.userData.walkBusPending);
 if(lite>=3){assert(pending.length>0);assert(initial<buses.length);const l=pending[0],pos=l.travel;ctx.W_.x=l.pose.x;ctx.W_.z=l.pose.z;ctx.camera_.position.set(l.pose.x,3,l.pose.z);ctx.place_(l);assert(!l.model.userData.walkBusPending);assert.equal(l.travel,pos);assert.equal(l.cars.length,1);assert.equal(ctx.built(),initial+1);ctx.place_(l);assert.equal(ctx.built(),initial+1);ctx.W_.x+=5000;ctx.camera_.position.x+=5000;ctx.place_(l);assert(l.busDetached);assert.equal(l.model.parent,null);ctx.W_.x-=5000;ctx.camera_.position.x-=5000;ctx.place_(l);assert(!l.busDetached);assert(l.model.parent);assert.equal(ctx.built(),initial+1);}
 console.log({lite,directions:unique.size,vehicles:buses.length,initialModels:initial,pending:pending.length,seatCalls:ctx.seats()});
}
