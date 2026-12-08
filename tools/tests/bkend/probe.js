// window.__PR=[[k,'start'|'end'],...]; returns lines "k side d: v,v,v..." (top - BK Y), lateral 1 m across width
(async()=>{ const out=[]; const RC=new THREE.Raycaster(); const S=__scene; const BK=__BK;
 const DS=[-3,-1.5,-0.5,0.5,1.5,3,5,7,9,12,15];
 for(const [k,side] of window.__PR){ const b=BK.B[k]; const n=b.n; const i=side==='end'?n-1:0;
  let tx=b.TX[i], tz=b.TZ[i]; if(side==='start'){tx=-tx;tz=-tz;}   // outward
  const nx=-tz, nz=tx; // left of outward
  const x0=b.X[i], z0=b.Z[i], y0=b.Y[i];
  const H=__Heli.H; Object.assign(H,{x:x0,z:z0,y:60,vF:0,vS:0,vY:0}); window.__camfix={pos:[x0-tx*25,y0+25,z0-tz*25],look:[x0,y0,z0]};
  let pend=0; for(let q=0;q<60;q++){ const s={x:H.x,y:H.y,z:H.z}; __Heli.tick(0.05); Object.assign(H,s,{vF:0,vS:0,vY:0}); await new Promise(r=>setTimeout(r,250)); pend=__Stream.pending(x0,z0); if(q>3 && pend===0) break; }
  await new Promise(r=>setTimeout(r,300));
  const t1=performance.now();
  const wl=b.WL[i], wr=b.WR[i];
  const lo= side==='end'? -wr : -wl, hi= side==='end'? wl : wr;
  // probe points
  const P=[]; for(const d of DS){ for(let l=Math.ceil(lo+0.5); l<=hi-0.5; l+=1){ const x=x0+tx*d+nx*l, z=z0+tz*d+nz*l; let yref=y0; if(d<0){ const a=BK.at(x,z,0.5,y0,3); if(a) yref=a[0]; } P.push({d,x,z,yref,best:null}); } }
  let bx0=1e9,bx1=-1e9,bz0=1e9,bz1=-1e9; for(const q of P){bx0=Math.min(bx0,q.x);bx1=Math.max(bx1,q.x);bz0=Math.min(bz0,q.z);bz1=Math.max(bz1,q.z);}
  const v=new THREE.Vector3(), A=[[0,0,0],[0,0,0],[0,0,0]];
  S.traverse(o=>{ if(!o.isMesh||o.visible===false) return; const g=o.geometry; if(!g||!g.attributes||!g.attributes.position) return; const pa=g.attributes.position; if(!pa.array) return;
    const mt=o.material; if(mt&&mt.transparent&&mt.opacity<0.5) return; if(o.isInstancedMesh) return;
    if(!g.boundingSphere) try{g.computeBoundingSphere();}catch(e){return;} const sp=g.boundingSphere.clone().applyMatrix4(o.matrixWorld);
    if(sp.center.x+sp.radius<bx0||sp.center.x-sp.radius>bx1||sp.center.z+sp.radius<bz0||sp.center.z-sp.radius>bz1) return;
    const ix=g.index?g.index.array:null, nt=ix?ix.length/3:pa.count/3, M=o.matrixWorld;
    const id=M.elements[0]===1&&M.elements[5]===1&&M.elements[10]===1&&M.elements[1]===0&&M.elements[2]===0&&M.elements[4]===0&&M.elements[6]===0&&M.elements[8]===0&&M.elements[9]===0;
    const tx_=M.elements[12],ty_=M.elements[13],tz_=M.elements[14];
    for(let t=0;t<nt;t++){
      for(let k=0;k<3;k++){ const vi=ix?ix[t*3+k]:t*3+k; if(id){A[k][0]=pa.getX(vi)+tx_;A[k][1]=pa.getY(vi)+ty_;A[k][2]=pa.getZ(vi)+tz_;} else { v.fromBufferAttribute(pa,vi).applyMatrix4(M); A[k][0]=v.x;A[k][1]=v.y;A[k][2]=v.z; } }
      const mnx=Math.min(A[0][0],A[1][0],A[2][0]), mxx=Math.max(A[0][0],A[1][0],A[2][0]), mnz=Math.min(A[0][2],A[1][2],A[2][2]), mxz=Math.max(A[0][2],A[1][2],A[2][2]);
      if(mxx<bx0||mnx>bx1||mxz<bz0||mnz>bz1) continue;
      const ax=A[0][0],az=A[0][2],ex=A[1][0]-ax,ez=A[1][2]-az,fx=A[2][0]-ax,fz=A[2][2]-az,den=ex*fz-ez*fx; if(Math.abs(den)<1e-9) continue;
      for(const q of P){ if(q.x<mnx||q.x>mxx||q.z<mnz||q.z>mxz) continue; const px=q.x-ax,pz=q.z-az; const u=(px*fz-pz*fx)/den, w=(ex*pz-ez*px)/den; if(u<-1e-6||w<-1e-6||u+w>1+1e-6) continue;
        const y=A[0][1]+u*(A[1][1]-A[0][1])+w*(A[2][1]-A[0][1]); const dy=y-q.yref; if(dy>1.0||dy<-2.5) continue; if(q.best===null||dy>q.best){ q.best=dy; q.nm=o.name||(o.parent&&('p:'+o.parent.name))||''; } }
    } });
  const rows=[]; for(const d of DS){ rows.push(d+':'+P.filter(q=>q.d===d).map(q=>q.best===null?'x':q.best.toFixed(2)).join(',')); }
  if(window.__PRN) out.push('names '+DS.map(d=>d+':'+P.filter(q=>q.d===d).map(q=>q.nm||'-').join(',')).join(' | '));
  out.push('t'+Math.round((performance.now()-t1)/1000));
  out.push(k+' '+side+' p'+pend+' y'+y0.toFixed(2)+' | '+rows.join(' | '));
 }
 return out.join('\n'); })()
