// window.__SX=[x,z,dx,up,dz]
(async()=>{ const [x0,z0,dx,up,dz]=window.__SX; let y0=__Car.hAt(x0,z0,10); if(!(y0===y0)) y0=10; const H=__Heli.H; Object.assign(H,{x:x0,z:z0,y:60,vF:0,vS:0,vY:0});
 window.__camfix={pos:[x0+dx,y0+up,z0+dz],look:[x0,y0,z0]};
 for(let q=0;q<60;q++){ const s={x:H.x,y:H.y,z:H.z}; __Heli.tick(0.05); Object.assign(H,s,{vF:0,vS:0,vY:0}); await new Promise(r=>setTimeout(r,250)); if(q>3 && __Stream.pending(x0,z0)===0) break; }
 return y0.toFixed(2); })()
//wait:1500
