// v90: 駅の当たり判定の検査（徒歩）。play.html?m=walk&dbg=1 のページで window.__wev(この中身) として評価する。
// 使い方（ページの中）: __wev(src); __audit(name, x0, z0, x1, z1, sx, sz, sy, step) → 結果 {stats, cells}
//  - 歩ける所: (sx,sz,sy) から、徒歩の 1 歩の決まり（usable・deck・stepDownOk・StopTops.crossRail）で広げる（向きは 8 方向、step m おき）
//  - 見える物: 範囲にかかる「見えている」メッシュの三角形を集め、1m 格子に入れて光線と当てる
//  - 調べること（印）:
//     W = 歩けるのに、腰・胸の高さに見える物がある（すり抜け）
//     I = 歩けないのに、その先に同じ高さの床が見えて、間に何も見えない（透明な壁）
//     H = 歩けるのに、足元（±0.3m）に床が見えない（宙に浮く・穴の上）
(function(){
  const THREE_ = THREE;
  function collect(x0,z0,x1,z1,skip){
    const tris=[]; const v=new THREE_.Vector3(), m4=new THREE_.Matrix4(), mi=new THREE_.Matrix4();
    const skipSet=new Set(); for(const l of services){ skipSet.add(l.model); }
    for(const T of JR.trains) skipSet.add(T.g);
    const isSkipped=(o)=>{ for(let p=o;p;p=p.parent){ if(skipSet.has(p)) return true; if(p.name==="stParked") return false; } return false; };
    scene.updateMatrixWorld(true); try{ GeoMem.restore(); }catch(e){}
    scene.traverse(o=>{
      if(!o.isMesh || !o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.position.array || (o.geometry.index && !o.geometry.index.array)) return;
      for(let p=o;p;p=p.parent) if(!p.visible) return;
      if(isSkipped(o)) return;
      if(skip && skip(o)) return;
      const mats=Array.isArray(o.material)?o.material:[o.material];
      if(mats.every(mm=>!mm || mm.visible===false || (mm.transparent && mm.opacity<0.3) || mm.blending===THREE_.AdditiveBlending || mm.colorWrite===false)) return;
      const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); if(!g.boundingSphere) return;
      const a=g.attributes.position, idx=g.index, n=idx?idx.count:a.count;
      const inst=o.isInstancedMesh?o.count:1;
      for(let k=0;k<inst;k++){
        m4.copy(o.matrixWorld); if(o.isInstancedMesh){ o.getMatrixAt(k,mi); m4.multiply(mi); }
        const c=g.boundingSphere.center.clone().applyMatrix4(m4), r=g.boundingSphere.radius*m4.getMaxScaleOnAxis();
        if(!(r>0) || c.x+r<x0 || c.x-r>x1 || c.z+r<z0 || c.z-r>z1) continue;
        const P=new Float32Array(a.count*3); for(let i=0;i<a.count;i++){ v.fromBufferAttribute(a,i).applyMatrix4(m4); P[i*3]=v.x; P[i*3+1]=v.y; P[i*3+2]=v.z; }
        for(let t=0;t+2<n;t+=3){ const i0=idx?idx.getX(t):t, i1=idx?idx.getX(t+1):t+1, i2=idx?idx.getX(t+2):t+2;
          const ax=P[i0*3],ay=P[i0*3+1],az=P[i0*3+2],bx=P[i1*3],by=P[i1*3+1],bz=P[i1*3+2],cx=P[i2*3],cy=P[i2*3+1],cz=P[i2*3+2];
          if(Math.max(ax,bx,cx)<x0||Math.min(ax,bx,cx)>x1||Math.max(az,bz,cz)<z0||Math.min(az,bz,cz)>z1) continue;
          if((ax===bx&&ay===by&&az===bz)||(ax===cx&&ay===cy&&az===cz)) continue;   // 潰した三角形
          tris.push([ax,ay,az,bx,by,bz,cx,cy,cz,o.name||o.parent?.name||"?"]); } }
    });
    const grid=new Map(), key=(i,j)=>i*100003+j;
    tris.forEach((t,ti)=>{ const i0=Math.floor(Math.min(t[0],t[3],t[6])), i1=Math.floor(Math.max(t[0],t[3],t[6])), j0=Math.floor(Math.min(t[2],t[5],t[8])), j1=Math.floor(Math.max(t[2],t[5],t[8]));
      if((i1-i0+1)*(j1-j0+1)>60000) return;
      for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++){ const k=key(i,j); let l=grid.get(k); if(!l) grid.set(k,l=[]); l.push(ti); } });
    return {tris,grid,key};
  }
  // 光線と三角形（Möller–Trumbore）。dir は単位でなくてよい。0..1 の範囲で当たる t
  function rayTri(o,d,t){ const e1x=t[3]-t[0],e1y=t[4]-t[1],e1z=t[5]-t[2],e2x=t[6]-t[0],e2y=t[7]-t[1],e2z=t[8]-t[2];
    const px=d[1]*e2z-d[2]*e2y, py=d[2]*e2x-d[0]*e2z, pz=d[0]*e2y-d[1]*e2x, det=e1x*px+e1y*py+e1z*pz; if(Math.abs(det)<1e-9) return -1;
    const inv=1/det, sx=o[0]-t[0], sy=o[1]-t[1], sz=o[2]-t[2], u=(sx*px+sy*py+sz*pz)*inv; if(u<0||u>1) return -1;
    const qx=sy*e1z-sz*e1y, qy=sz*e1x-sx*e1z, qz=sx*e1y-sy*e1x, vv=(d[0]*qx+d[1]*qy+d[2]*qz)*inv; if(vv<0||u+vv>1) return -1;
    const tt=(e2x*qx+e2y*qy+e2z*qz)*inv; return tt; }
  function hitSeg(S,o,d,maxT){ // 線分 o→o+d、最初に当たる t（0..maxT）と名前
    const seen=new Set(); let best=null;
    const n=Math.ceil(Math.max(Math.abs(d[0]),Math.abs(d[2]))*maxT)+1;
    for(let s=0;s<=n;s++){ const x=o[0]+d[0]*maxT*s/n, z=o[2]+d[2]*maxT*s/n; const l=S.grid.get(S.key(Math.floor(x),Math.floor(z))); if(!l) continue;
      for(const ti of l){ if(seen.has(ti)) continue; seen.add(ti); const tt=rayTri(o,d,S.tris[ti]); if(tt>=0 && tt<=maxT && (!best||tt<best.t)) best={t:tt,n:S.tris[ti][9]}; } }
    return best; }
  function floorAt(S,x,z,y){ // y+0.6 から下へ 1.4m: 一番上の面の高さ
    const l=S.grid.get(S.key(Math.floor(x),Math.floor(z))); if(!l) return null; let best=null;
    for(const ti of l){ const tt=rayTri([x,y+0.6,z],[0,-1,0],S.tris[ti]); if(tt>=0 && tt<=1.4){ const h=y+0.6-tt; if(best===null||h>best.h) best={h,n:S.tris[ti][9]}; } }
    return best; }
  window.__audit=(name,x0,z0,x1,z1,sx,sz,sy,step,maxCells)=>{
    step=step||0.25; maxCells=maxCells||120000;
    const S=collect(x0-2,z0-2,x1+2,z1+2);
    const sav={x:W.x,y:W.y,z:W.z,car:W.car};
    W.car=null;
    const canStep=(ax,az,ay,bx,bz)=>{ W.x=ax; W.z=az; W.y=ay;
      if(!usable(bx,bz,ay)) return null;
      for(const [a,b] of [[R_BODY,0],[-R_BODY,0],[0,R_BODY],[0,-R_BODY]]) if(!usable(bx+a,bz+b,ay)) return null;
      const y=deck(bx,bz,ay);
      if(!Number.isFinite(y)||Math.abs(y-ay)>0.65||!stepDownOk(bx,bz,y)||StopTops.crossRail(ax,az,bx,bz,Math.min(y,ay),railPass)) return null;
      if(typeof solidHit==="function" && solidHit(bx,bz,y,ax,az,ay)) return null;
      return y; };
    const nx=Math.round((x1-x0)/step), nz=Math.round((z1-z0)/step);
    const seen=new Map(), q=[]; const ck=(i,j,y)=>i+","+j+","+Math.round(y*2);
    const i0=Math.round((sx-x0)/step), j0=Math.round((sz-z0)/step); const y0=deck(x0+i0*step,z0+j0*step,sy);
    q.push([i0,j0,y0]); seen.set(ck(i0,j0,y0),{i:i0,j:j0,y:y0});
    const marks=[]; const D8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    let qi=0;
    while(qi<q.length && seen.size<maxCells){
      const [i,j,y]=q[qi++]; const ax=x0+i*step, az=z0+j*step;
      for(const [di,dj] of D8){ const bi=i+di, bj=j+dj; if(bi<0||bj<0||bi>nx||bj>nz) continue;
        const bx=x0+bi*step, bz=z0+bj*step; const yb=canStep(ax,az,y,bx,bz);
        if(yb!==null){ const k=ck(bi,bj,yb); if(!seen.has(k)){ seen.set(k,{i:bi,j:bj,y:yb}); q.push([bi,bj,yb]); }
          if(di*dj===0){ // すり抜け: 腰 0.5・胸 1.2・頭 1.7 の高さで、体の幅ぶん先まで
            const dl=Math.hypot(di,dj)*step, ux=di/Math.hypot(di,dj), uz=dj/Math.hypot(di,dj);
            for(const hh of [0.45,1.2,1.7]){ const h=hitSeg(S,[ax,y+hh,az],[ux,(yb-y)/dl*0,uz],dl+R_BODY); if(h){ marks.push(["W",bx,bz,yb,h.n,hh]); break; } } }
        } else if(di*dj===0){ // 透明な壁: 先に同じ高さの床が見え、間に何も無い
          const f=floorAt(S,bx,bz,y); if(f && Math.abs(f.h-y)<0.3){ const ux=di, uz=dj; let blockedVis=false;
            for(const hh of [0.3,0.9,1.5]){ if(hitSeg(S,[ax,y+hh,az],[ux,0,uz],step+R_BODY+0.05)){ blockedVis=true; break; } }
            if(!blockedVis){ // 線路の上に下りない、などのわざと止める所は別に印
              let why="?"; W.x=ax; W.z=az; W.y=y; if(!usable(bx,bz,y)) why="usable"; else { const yd=deck(bx,bz,y); if(!stepDownOk(bx,bz,yd)) why="stepdown"; else if(StopTops.crossRail(ax,az,bx,bz,Math.min(yd,y),railPass)) why="rail"; else why="probe"; }
              marks.push(["I",bx,bz,y,f.n,why]); } } }
      }
    }
    // 宙に浮く: 歩ける所の足元に床が見えない
    for(const c of seen.values()){ const x=x0+c.i*step, z=z0+c.j*step; const f=floorAt(S,x,z,c.y); if(!f || Math.abs(f.h-c.y)>0.3) marks.push(["H",x,z,c.y,f?f.n+"@"+(f.h-c.y).toFixed(2):"none"]); }
    Object.assign(W,sav);
    if(window.__auditKeep){ const k=window.__auditKeep; for(let i=marks.length-1;i>=0;i--){ const m=marks[i]; if(!k(m[1],m[2],m[3])) marks.splice(i,1); } }
    const cells=[...seen.values()].map(c=>[+(x0+c.i*step).toFixed(2),+(z0+c.j*step).toFixed(2),+c.y.toFixed(2)]);
    const cnt={W:0,I:0,H:0}; for(const m of marks) cnt[m[0]]++;
    return {name,tris:S.tris.length,cells:cells.length,cnt,marks,cellList:cells};
  };
  return "audit ready";
})()
