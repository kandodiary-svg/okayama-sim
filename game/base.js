const I = "({r:window.__last})";
module.exports = { live: 1, q: "m=car&dbg=1&mute=1&lite=0", shots: [
  { id: "b_sedan_d", do: 'Car.setView("driver"); S.clock=10*3600; 1', wait: 9000, info: I }, { id: "b_sedan_x", do: 'Car.setView("chase"); 1', wait: 6000, info: I },
  { id: "b_truck_d", do: '(()=>{ const C=Car.C,k=[C.x,C.z,C.yaw,C.h]; TRUCK=makeTruck(); Car.setProfile("truck",TRUCK); [C.x,C.z,C.yaw,C.h]=k; Car.setView("driver"); return 1; })()', wait: 7000, info: I }, { id: "b_truck_x", do: 'Car.setView("chase"); 1', wait: 5000, info: I },
] };
