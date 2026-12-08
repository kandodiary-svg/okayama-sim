// window.__SB=[x0,z0,x1,z1,st,ymax] -> {"g":[[name,y],...]} rows z, cols x (inclusive). camera must be near (chunks loaded, keepgeo=1)
(()=>{ const [x0,z0,x1,z1,st,ymax]=window.__SB; const xs=[],zs=[]; for(let x=x0;x<=x1+1e-6;x+=st) xs.push(x); for(let z=z0;z<=z1+1e-6;z+=st) zs.push(z);
 const nx=xs.length,nz=zs.length, Y=new Float64Array(nx*nz).fill(-1e9), N=new Array(nx*nz).fill('?none');
 const v=new THREE.Vector3(), A=[[0,0,0],[0,0,0],[0,0,0]];
 __scene.traverse(o=>{ if(!o.isMesh||o.visible===false||o.isInstancedMesh) return; const g=o.geometry; if(!g||!g.attributes||!g.attributes.position) return; const pa=g.attributes.position; if(!pa.array) return;
  const mt=o.material; if(mt&&mt.transparent&&mt.opacity<0.5) return;
  if(!g.boundingSphere) try{g.computeBoundingSphere();}catch(e){return;} const sp=g.boundingSphere.clone().applyMatrix4(o.matrixWorld);
  if(sp.center.x+sp.radius<x0||sp.center.x-sp.radius>x1||sp.center.z+sp.radius<z0||sp.center.z-sp.radius>z1) return;
  const nm=o.name||('p:'+(o.parent&&o.parent.name||'')); const ix=g.index?g.index.array:null, nt=ix?ix.length/3:pa.count/3, M=o.matrixWorld;
  for(let t=0;t<nt;t++){
   for(let k=0;k<3;k++){ const vi=ix?ix[t*3+k]:t*3+k; v.fromBufferAttribute(pa,vi).applyMatrix4(M); A[k][0]=v.x;A[k][1]=v.y;A[k][2]=v.z; }
   const mnx=Math.min(A[0][0],A[1][0],A[2][0]), mxx=Math.max(A[0][0],A[1][0],A[2][0]), mnz=Math.min(A[0][2],A[1][2],A[2][2]), mxz=Math.max(A[0][2],A[1][2],A[2][2]);
   if(mxx<x0||mnx>x1||mxz<z0||mnz>z1) continue;
   const ax=A[0][0],az=A[0][2],ex=A[1][0]-ax,ez=A[1][2]-az,fx=A[2][0]-ax,fz=A[2][2]-az,den=ex*fz-ez*fx; if(Math.abs(den)<1e-9) continue;
   const i0=Math.max(0,Math.ceil((mnx-x0)/st-1e-9)), i1=Math.min(nx-1,Math.floor((mxx-x0)/st+1e-9)), j0=Math.max(0,Math.ceil((mnz-z0)/st-1e-9)), j1=Math.min(nz-1,Math.floor((mxz-z0)/st+1e-9));
   for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const px=xs[i]-ax,pz=zs[j]-az; const u=(px*fz-pz*fx)/den, w=(ex*pz-ez*px)/den; if(u<-1e-6||w<-1e-6||u+w>1+1e-6) continue;
     const y=A[0][1]+u*(A[1][1]-A[0][1])+w*(A[2][1]-A[0][1]); if(y>ymax) continue; const q=j*nx+i; if(y>Y[q]){ Y[q]=y; N[q]=nm; } }
  } });
 const gg=[]; for(let q=0;q<nx*nz;q++) gg.push([N[q]==='?none'?'?':N[q], Y[q]<-1e8?-99:Math.round(Y[q]*1000)/1000]);
 return JSON.stringify({g:gg}); })()
