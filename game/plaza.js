// 駅前に停めてあるバスの文字、ブレーキ中の街のバスの文字、雨・夜・雪
const C = require("./car.js"), go = C.shots;
const near = (t, f, l, h, tf, th, fov) => `(()=>{ const V=__V; let im=null; scene.traverse(m=>{ if(m.name==="plaza_veh_${t}") im=m; }); if(!im) return "none"; const M=new THREE.Matrix4(),e; `.replace(",e;", ";") + `im.getMatrixAt(0,M); const p=new THREE.Vector3().setFromMatrixPosition(M), d=new THREE.Vector3(0,0,1).transformDirection(M); V.look({x:p.x,y:p.y,z:p.z,dx:d.x,dz:d.z},${f},${l},${h},${tf},${th},${fov}); return [p.x,p.y,p.z,im.count]; })()`;
const brake = (pt, rl, view) => `(()=>{ const V=__V; const c=V.c; c.m.pt=${pt}; c.m.rl=${rl}; V.look(c,${view}); return [c.m.pt,c.m.rl,c.type.name]; })()`;
const turnA = go.find((s) => s.id === "bus_turn_a");
module.exports = { q: C.q, w: 1200, h: 675, shots: [ go[0],
  { do: `(()=>{const V=__V; let im=null; scene.traverse(m=>{ if(/^plaza_veh_bus/.test(m.name)) im=m; }); if(!im) return "none"; const M=new THREE.Matrix4(); im.getMatrixAt(0,M); const p=new THREE.Vector3().setFromMatrixPosition(M); V.near(p.x+18,p.z+18); V.cam=[p.x+10,p.y+6,p.z+10,p.x,p.y+1,p.z]; return [p.x,p.y,p.z]; })()`, wait: 40000 },
  { id: "park_a", do: near("bus", 11, 7, 2.6, 2, 1.7, 48), wait: 9000 }, { id: "park_b", do: near("busOk", 11, 7, 2.6, 2, 1.7, 48), wait: 9000 },
  go[1], { ...turnA, id: null, wait: 2000 },
  { id: "tilt_front", do: brake(-0.0163, 0.02, "11,3,2.2,3,1.9,40"), wait: 7000 }, { id: "tilt_rear", do: brake(0.0126, -0.02, "-11,3,2.2,-3,1.9,40"), wait: 7000 },
  { do: `(()=>{ Env.set("night",true); return [Env.st.time,Env.st.rain]; })()`, wait: 15000 }, { id: "night_rain", do: brake(0, 0, "9.5,-9,2.4,0.5,1.2,44"), wait: 9000 },
  { do: `(()=>{ Env.set("noon",false,2); return [Env.st.time,Env.st.snow]; })()`, wait: 25000 }, { id: "snow", do: brake(0, 0, "9.5,-9,2.4,0.5,1.2,44"), wait: 9000 } ] };
