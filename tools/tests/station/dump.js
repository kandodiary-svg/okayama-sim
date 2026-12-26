// アプリの中(/a)で評価: __dump(name,cx,cz,R,camy) → 周り R m の三角形を書き出す
(()=>{ const fs=process.mainModule?process.mainModule.require("fs"):require("fs");
globalThis.__settle=async(x,y,z)=>{ camera.position.set(x,y,z); camera.updateMatrixWorld(); await Stream.update(x,z,true,220);
  for(let i=0;i<26;i++){ camera.position.set(x,y,z); try{Stream.tick()}catch(e){}; try{JX.tick(camera.position)}catch(e){}; try{ StaKit.tick(camera.position) }catch(e){} for(const f of [()=>HiStream.tick(),()=>ShopFronts.tick(),()=>WallDetail.tick(),()=>RoofLazy.tick(),()=>FgProps.tick(camera.position),()=>FgStreet.tick(camera.position),()=>Outer.tick(camera.position),()=>RailEnv.tick(),()=>TownKit.tick&&TownKit.tick(camera.position)]) try{ f(); }catch(e){}
    await new Promise(r=>setTimeout(r,60)); await new Promise(r=>setTimeout(r,0)); } };
globalThis.__dump=(name,cx,cz,R,skip)=>{ scene.updateMatrixWorld(true); const P=[],C=[],M=[],names=[],N=[]; const v=new THREE.Vector3(),mm=new THREE.Matrix4(),b=new THREE.Sphere(),im=new THREE.Matrix4(); let nm=0;
  const vis=o=>{ for(let q=o;q;q=q.parent) if(!q.visible) return false; return true; };
  scene.traverse(o=>{ if(!o.isMesh||!vis(o)) return; const g=o.geometry; if(!g||!g.attributes.position) return; const pa=g.attributes.position; if(!pa.array&&!pa.data) return;
    const mats=Array.isArray(o.material)?o.material:[o.material]; let path=[];for(let q=o;q&&q!==scene;q=q.parent) path.unshift(q.name||q.type[0]); path=path.join("/");
    if(/sky|cloud|star|sun|moon|rain|snow/i.test(path)) return; if(skip&&skip.test(path)) return;
    if(!g.boundingSphere) { try{g.computeBoundingSphere()}catch(e){return} } 
    const idx=g.index?g.index.array:null, n0=idx?idx.length:pa.count, dr=g.drawRange, cnt=Math.min(n0,dr.start+(dr.count===Infinity?n0:dr.count));
    const ca=g.attributes.color, inst=o.isInstancedMesh?o.count:1;
    const ids=mats.map(m=>{ names.push({p:path,side:m.side,tr:!!m.transparent,op:m.opacity,at:m.alphaTest||0,vc:!!m.vertexColors,map:!!m.map,type:m.type,name:m.name,ud:m.userData&&m.userData.k||0,vis:m.visible}); return nm++; });
    const groups=g.groups&&g.groups.length&&mats.length>1?g.groups:[{start:0,count:cnt,materialIndex:0}];
    for(let ii=0;ii<inst;ii++){ mm.copy(o.matrixWorld); if(o.isInstancedMesh){ o.getMatrixAt(ii,im); mm.multiply(im); }
      if(g.boundingSphere){ b.copy(g.boundingSphere).applyMatrix4(mm); if(Math.hypot(b.center.x-cx,b.center.z-cz)>R+b.radius) continue; }
      const e=mm.elements, X=[0,0,0],Y=[0,0,0],Z=[0,0,0], flip=mm.determinant()<0;
      for(const gr of groups){ const m=mats[gr.materialIndex]||mats[0]; if(!m||m.visible===false) continue; const id=ids[gr.materialIndex]??ids[0]; const col=m.color||{r:.7,g:.7,b:.7};
        for(let t=gr.start;t+2<Math.min(cnt,gr.start+gr.count);t+=3){ let k0;
          for(let d=0;d<3;d++){ const k=idx?idx[t+d]:t+d; if(d===0)k0=k; const x=pa.getX(k),y=pa.getY(k),z=pa.getZ(k); X[d]=e[0]*x+e[4]*y+e[8]*z+e[12];Y[d]=e[1]*x+e[5]*y+e[9]*z+e[13];Z[d]=e[2]*x+e[6]*y+e[10]*z+e[14]; }
          if(Math.max(X[0],X[1],X[2])<cx-R||Math.min(X[0],X[1],X[2])>cx+R||Math.max(Z[0],Z[1],Z[2])<cz-R||Math.min(Z[0],Z[1],Z[2])>cz+R) continue;
          if(X[0]===X[1]&&Y[0]===Y[1]&&Z[0]===Z[1]) continue; if(!(X[0]===X[0])) continue;
          const o1=flip?2:1,o2=flip?1:2; P.push(X[0],Y[0],Z[0],X[o1],Y[o1],Z[o1],X[o2],Y[o2],Z[o2]); let r=col.r,gg=col.g,bb=col.b; if(ca&&m.vertexColors){ r*=ca.getX(k0);gg*=ca.getY(k0);bb*=ca.getZ(k0); }
          C.push(Math.min(255,r*255),Math.min(255,gg*255),Math.min(255,bb*255)); M.push(id); } } } });
  fs.writeFileSync("/home/claude/w/dump/"+name+".pos",Buffer.from(Float32Array.from(P).buffer)); fs.writeFileSync("/home/claude/w/dump/"+name+".col",Buffer.from(Uint8Array.from(C).buffer)); fs.writeFileSync("/home/claude/w/dump/"+name+".mid",Buffer.from(Uint16Array.from(M).buffer)); fs.writeFileSync("/home/claude/w/dump/"+name+".json",JSON.stringify({cx,cz,R,names}));
  return M.length; };
return "ok"; })()
