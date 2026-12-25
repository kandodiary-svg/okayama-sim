const I = "({k:Car.rig()&&Car.rig().kit&&Car.rig().kit.name,r:window.__last,fps:window.__fps||0,v:Car.C.v})";
const life = (v, col, view) => `(()=>{ const e=Veh.hi("${v}",{color:new THREE.Color("${col}")}); e.userData.hiU=e.userData; const sp=Veh.SPEC["${v}"]; Car.lifeProfile({len:sp.L,wid:sp.W,L:sp.wheels.zf-sp.wheels.zr,rear:-sp.wheels.zr}); const C=Car.C,k=[C.x,C.z,C.yaw,C.h]; Car.setProfile("life",e); [C.x,C.z,C.yaw,C.h]=k; C.fuel=0.6; Car.setView("${view}"); return 1; })()`;
module.exports = { q: "m=car&dbg=1&mute=1&lite=0", shots: [
  { do: 'S.clock=10*3600; 1', wait: 1000 },
  ...["minivan|#e8eaec", "suv|#8a1d1d"].flatMap((q) => { const [v, c] = q.split("|"); return [{ id: v + "_d", do: life(v, c, "driver"), wait: 7000, info: I }, { id: v + "_x", do: 'Car.setView("chase"); 1', wait: 5000, info: I }]; }),
  { id: "truck_d", do: '(()=>{ const C=Car.C,k=[C.x,C.z,C.yaw,C.h]; TRUCK=makeTruck(); Car.setProfile("truck",TRUCK); [C.x,C.z,C.yaw,C.h]=k; Car.setView("driver"); return 1; })()', wait: 7000, info: I }, { id: "truck_x", do: 'Car.setView("chase"); 1', wait: 5000, info: I },
] };
