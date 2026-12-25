const I = "({k:Car.rig()&&Car.rig().kit&&Car.rig().kit.name,r:window.__last,fps:window.__fps||0,v:Car.C.v})";
const life = (v, col, view) => `(()=>{ const e=Veh.hi("${v}",{color:new THREE.Color("${col}")}); e.userData.hiU=e.userData; const sp=Veh.SPEC["${v}"]; Car.lifeProfile({len:sp.L,wid:sp.W,L:sp.wheels.zf-sp.wheels.zr,rear:-sp.wheels.zr}); const C=Car.C,k=[C.x,C.z,C.yaw,C.h]; Car.setProfile("life",e); [C.x,C.z,C.yaw,C.h]=k; C.fuel=0.6; Car.setView("${view}"); return 1; })()`;
module.exports = { q: "m=car&dbg=1&mute=1&lite=0", shots: [
  { id: "sedan_d", do: 'Car.setView("driver"); S.clock=10*3600; 1', wait: 9000, info: I }, { id: "sedan_x", do: 'Car.setView("chase"); 1', wait: 6000, info: I },
  { id: "sedan_nav", do: 'Nav.setTarget({x:Car.C.x+900,z:Car.C.z+300,name:"岡山城",r:30,kind:"drop"},"user"); Car.setView("driver"); 1', wait: 9000, info: I },
  { id: "taxi_d", do: 'Nav.clear("user"); Taxi.begin({id:"car_taxishift",shift:true,name:"タクシー営業"}); Car.setView("driver"); 1', wait: 9000, info: I },
  { id: "taxi_ride", do: '(()=>{const T=Taxi.T; T.ride={n:2,from:"岡山駅",dest:{name:"岡山城",x:Car.C.x+900,z:Car.C.z+300,y:Car.C.h,r:20,routeM:2400,eta:400},dist:2300,slowT:60,sat:5,events:[],t0:T.t,fee:300,night:false,routeM:2400,eta:400,said:{},lastDing:-99,talkT:99,talkN:0}; T.st="ride"; Car.setTaxi("賃走","#c22"); Car.setView("driver"); return 1;})()', wait: 7000, info: I },
  { id: "taxi_x", do: 'Car.setView("chase"); 1', wait: 6000, info: I },
  { do: 'Taxi.T.ride=null; Taxi.endShift&&Taxi.stop&&Taxi.stop(); 1', wait: 500 },
] };
