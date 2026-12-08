// window.__DP={ends, d0,d1,m} ; profile T(d) = smoothed lateral median of Car.hAt; output [lvl,i,j,cm,old,k]
(()=>{ const C=window.__DP, BK=__BK, GD=__GD, out=[]; const seen=new Set(); const stat=[];
 for(const [k,side] of C.ends){ const b=BK.B[k]; const i0=side==='end'?b.n-1:0; let tx=b.TX[i0],tz=b.TZ[i0]; if(side==='start'){tx=-tx;tz=-tz;}
  const nx=-tz,nz=tx, X0=b.X[i0],Z0=b.Z[i0],Y0=b.Y[i0];
  const wl=side==='end'?b.WL[i0]:b.WR[i0], wr=side==='end'?b.WR[i0]:b.WL[i0];
  // profile samples every 0.5 m
  const DS=[], TR=[]; let prev=Y0;
  for(let d=0; d<=C.d1+4; d+=0.5){ const v=[]; for(let l=-wr+1; l<=wl-1; l+=0.5){ const h=__Car.hAt(X0+tx*d+nx*l, Z0+tz*d+nz*l, prev); if(h===h && Math.abs(h-prev)<1.2) v.push(h); }
    v.sort((a,b)=>a-b); const m=v.length?v[v.length>>1]:NaN; DS.push(d); TR.push(m); if(m===m) prev=m; }
  // fill NaN, smooth (window 3 m), pin d=0 to Y0
  for(let q=0;q<TR.length;q++) if(!(TR[q]===TR[q])) TR[q]=q?TR[q-1]:Y0;
  const SM=TR.map((_,q)=>{ let s=0,n=0; for(let r=Math.max(0,q-3);r<=Math.min(TR.length-1,q+3);r++){s+=TR[r];n++;} return s/n; });
  const off=SM[0]-Y0; for(let q=0;q<SM.length;q++){ const w=Math.max(0,1-DS[q]/4); SM[q]-=off*w; }
  const T=d=>{ if(d<=0) return Y0; const q=Math.min(SM.length-1,d/0.5); const a=Math.floor(q), f=q-a; return a+1<SM.length? SM[a]*(1-f)+SM[a+1]*f : SM[SM.length-1]; };
  let bad=0; for(let q=0;q<SM.length;q++){ if(DS[q]>C.d1) break; if(Math.abs(SM[q]-Y0)>1.2) bad=1; if(q && Math.abs(SM[q]-SM[q-1])>0.1) bad=2; }
  if(bad){ stat.push(k+side[0]+': SKIP'+bad); continue; }
  let nch=0, mx=0; const R=C.d1+Math.max(wl,wr)+C.m+4;
  GD.L.forEach((L,li)=>{ const ia=Math.max(0,Math.floor((X0-R-L.x0)/L.st)), ib=Math.min(L.nx-1,Math.ceil((X0+R-L.x0)/L.st)), ja=Math.max(0,Math.floor((Z0-R-L.z0)/L.st)), jb=Math.min(L.nz-1,Math.ceil((Z0+R-L.z0)/L.st));
   if(ia>ib||ja>jb) return;
   for(let j=ja;j<=jb;j++) for(let i=ia;i<=ib;i++){ const x=L.x0+i*L.st, z=L.z0+j*L.st, dx=x-X0, dz=z-Z0, d=dx*tx+dz*tz, l=dx*nx+dz*nz;
     if(d<C.d0||d>C.d1||l>wl+C.m||l<-wr-C.m) continue;
     const kk=j*L.nx+i, valid=(L.V[kk>>3]&(128>>(kk&7)))!==0, old=valid?L.H[kk]/100:NaN;
     let t=T(d); if(valid && Math.abs(old-t)>1.0) continue; if(valid && d>C.d1-4){ const u=(d-(C.d1-4))/4, w=u*u*(3-2*u); t=t+(old-t)*w; }
     if(!valid){ let other=false; GD.L.forEach((L2,l2)=>{ if(l2===li) return; const D=GD.atL(L2,x,z); if(D===D && Math.abs(D-t)<1.5) other=true; }); if(other||li!==0) continue; }
     if(valid && Math.abs(old-t)<0.03) continue;
     const key=li+':'+i+':'+j; if(seen.has(key)) continue; seen.add(key);
     out.push([li,i,j,Math.round(t*100),valid?Math.round(old*100):null,k]); nch++; if(valid) mx=Math.max(mx,Math.abs(old-t)); } });
  stat.push(k+side[0]+':'+nch+'/'+mx.toFixed(2)+' T'+[0,2,4,6,8,12,16].map(d=>(T(d)-Y0).toFixed(2)).join(',')); }
 window.__DPOUT=out; return JSON.stringify({stat:stat.join('\n'),n:out.length}); })()
