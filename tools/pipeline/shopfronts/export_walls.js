(async()=>{ const E=window.__EXP||{hx:760,hz:300,X0:-200,X1:1750,Z0:-450,Z1:1000}; const H=__Heli.H; Object.assign(H,{x:E.hx,z:E.hz,y:60,vF:0,vS:0,vY:0});
 for(let q=0;q<120;q++){ const s={x:H.x,y:H.y,z:H.z}; __Heli.tick(0.05); Object.assign(H,s,{vF:0,vS:0,vY:0}); await new Promise(r=>setTimeout(r,250)); if(q>8 && __Stream.pending(E.hx,E.hz)===0) break; }
 const {X0,X1,Z0,Z1}=E; const arr=[]; let mi=0; const v=new THREE.Vector3(); const ids=[];
 __world.traverse(o=>{ if(!o.isMesh||!(o.name==='bldg'||o.name==='arcade')) return; const f=(o.userData.file||o.parent.userData.file||''); if(!(f.startsWith('bldg')||f.startsWith('arcade'))) return; o.updateMatrixWorld(); const p=o.geometry.attributes.position; const M=o.matrixWorld; mi++;
  for(let i=0;i+2<p.count;i+=3){ const P=[]; let cx=0,cz=0; for(let k=0;k<3;k++){ v.fromBufferAttribute(p,i+k).applyMatrix4(M); P.push(v.x,v.y,v.z); cx+=v.x; cz+=v.z; } cx/=3; cz/=3; if(cx<X0||cx>X1||cz<Z0||cz>Z1) continue;
   for(const q of P) arr.push(Math.round(q*10)); ids.push(mi*(f.startsWith('arcade')?-1:1)); } });
 const a=new Int16Array(arr); let s=''; const u=new Uint8Array(a.buffer); for(let i=0;i<u.length;i+=32768) s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
 const b=new Int32Array(ids); let s2=''; const u2=new Uint8Array(b.buffer); for(let i=0;i<u2.length;i+=32768) s2+=String.fromCharCode.apply(null,u2.subarray(i,i+32768));
 return btoa(s)+'|'+btoa(s2); })()
