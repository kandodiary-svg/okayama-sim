const I = "({r:window.__last,v:Car.C.v})";
const life = (v, col, view) => `(()=>{ const e=Veh.hi("${v}",{color:new THREE.Color("${col}")}); e.userData.hiU=e.userData; const sp=Veh.SPEC["${v}"]; Car.lifeProfile({len:sp.L,wid:sp.W,L:sp.wheels.zf-sp.wheels.zr,rear:-sp.wheels.zr}); const C=Car.C,k=[C.x,C.z,C.yaw,C.h]; Car.setProfile("life",e); [C.x,C.z,C.yaw,C.h]=k; C.fuel=0.6; Car.setView("${view}"); return 1; })()`;
const nav = 'Nav.setTarget({x:660,z:-60,name:"岡山城",r:30,kind:"drop"},"user"); Car.setView("driver"); 1';
const truck = '(()=>{ const C=Car.C,k=[C.x,C.z,C.yaw,C.h]; TRUCK=makeTruck(); Car.setProfile("truck",TRUCK); [C.x,C.z,C.yaw,C.h]=k; Car.setView("driver"); return 1; })()';
const taxi = 'Taxi.begin({id:"car_taxishift",shift:true,name:"タクシー営業"}); Car.setView("driver"); 1';
const ride = '(()=>{const T=Taxi.T; const q=T.stands[0]; T.ride={n:2,from:"岡山駅",dest:{name:"岡山城",x:660,z:-60,y:Car.C.h,r:20,routeM:2400,eta:400},dist:2300,slowT:60,sat:5,events:[],t0:T.t,fee:300,night:false,routeM:2400,eta:400,said:{},lastDing:-99,talkT:99,talkN:0}; T.st="ride"; Car.setTaxi("賃走","#c22"); Car.setView("driver"); return 1;})()';
const three = '(()=>{const c=Car.C; Car.setView("chase"); const o=Car.updateCam; Car.updateCam=function(d){o.call(Car,d); const f=[Math.sin(c.yaw),Math.cos(c.yaw)], r=[-Math.cos(c.yaw),Math.sin(c.yaw)]; camera.position.set(c.x+f[0]*3.1+r[0]*2.3,c.h+1.75,c.z+f[1]*3.1+r[1]*2.3); camera.lookAt(c.x+r[0]*0.2,c.h+0.95,c.z);}; return 1;})()';
module.exports = { q: "m=car&dbg=1&mute=1&lite=0", shots: [
  { do: '(()=>{Quest.end(); try{Nav.clear("user");Nav.clear("auto");}catch(e){} Car.start(); S.clock=10*3600; return [Car.C.x,Car.C.z];})()', wait: 6000 },
  { id: "taxi_d", do: taxi, wait: 9000, info: I }, { id: "taxi_ride", do: ride, wait: 7000, info: I }, { id: "taxi_n", do: 'S.clock = 23 * 3600; 1', wait: 9000, info: I }, { do: 'S.clock = 10 * 3600; 1', wait: 3000 }, { id: "taxi_back", do: 'window.__k=new KeyboardEvent("keydown",{key:"z"}); document.dispatchEvent(window.__k); window.dispatchEvent(window.__k); 1', wait: 6000, info: I }, { id: "taxi_x", do: three, wait: 6000, info: I },
] };
