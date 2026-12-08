// window.__TQ=[x0,z0,x1,z1,namefilter]
(()=>{ const [x0,z0,x1,z1,nf]=window.__TQ; const out=[]; const v=new THREE.Vector3();
 __scene.traverse(o=>{ if(!o.isMesh) return; const nm=o.name||('p:'+(o.parent&&o.parent.name||'')); if(nf && nm!==nf) return; const g=o.geometry; const pa=g&&g.attributes&&g.attributes.position; if(!pa||!pa.array) return;
  const ix=g.index?g.index.array:null, nt=ix?ix.length/3:pa.count/3; const P=[];
  for(let t=0;t<nt;t++){ let cx=0,cy=0,cz=0; const V=[]; for(let k=0;k<3;k++){ const vi=ix?ix[t*3+k]:t*3+k; v.fromBufferAttribute(pa,vi).applyMatrix4(o.matrixWorld); V.push([+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]); cx+=v.x/3;cy+=v.y/3;cz+=v.z/3; }
    if(cx<x0||cx>x1||cz<z0||cz>z1) continue; out.push(nm+' '+(o.userData&&JSON.stringify(o.userData).slice(0,60))+' '+JSON.stringify(V)); if(out.length>40) break; } });
 return out.join('\n'); })()
