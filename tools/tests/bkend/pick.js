// window.__PK=[[px,py],...] in 1100x700
(()=>{ const cam=__camera, RC=new THREE.Raycaster(), S=__scene, out=[];
 for(const [px,py] of window.__PK){ RC.setFromCamera(new THREE.Vector2(px/1100*2-1, -(py/700*2-1)), cam); RC.far=200; const hs=[];
  S.traverse(o=>{ if(!o.isMesh||o.visible===false||o.isInstancedMesh) return; const g=o.geometry; if(!g||!g.attributes||!g.attributes.position||!g.attributes.position.array) return; try{o.raycast(RC,hs);}catch(e){} });
  hs.sort((a,b)=>a.distance-b.distance);
  out.push(px+','+py+': '+hs.slice(0,4).map(h=>(h.object.name||('p:'+(h.object.parent&&h.object.parent.name)))+'/'+(h.object.material&&h.object.material.name||'')+'@'+h.point.x.toFixed(1)+','+h.point.y.toFixed(2)+','+h.point.z.toFixed(1)+(h.face?' n'+h.face.normal.y.toFixed(2):'')).join(' ; ')); }
 return out.join('\n'); })()
