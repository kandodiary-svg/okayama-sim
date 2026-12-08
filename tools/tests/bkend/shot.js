// window.__SH=[k,side,back,up,side_off,fname]
(async()=>{ const [k,side,back,up,so,fn]=window.__SH; const b=__BK.B[k]; const i=side==='end'?b.n-1:0; let tx=b.TX[i],tz=b.TZ[i]; if(side==='start'){tx=-tx;tz=-tz;}
 const x0=b.X[i],z0=b.Z[i],y0=b.Y[i]; const nx=-tz,nz=tx;
 const H=__Heli.H; Object.assign(H,{x:x0,z:z0,y:60,vF:0,vS:0,vY:0});
 window.__camfix={pos:[x0+tx*back+nx*so,y0+up,z0+tz*back+nz*so],look:[x0,y0,z0]};
 for(let q=0;q<60;q++){ const s={x:H.x,y:H.y,z:H.z}; __Heli.tick(0.05); Object.assign(H,s,{vF:0,vS:0,vY:0}); await new Promise(r=>setTimeout(r,250)); if(q>3 && __Stream.pending(x0,z0)===0) break; }
 return [x0,y0,z0].map(v=>v.toFixed(1)).join(','); })()
//wait:1500
