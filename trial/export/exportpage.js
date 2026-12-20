// ページの中: 見えている形を集めて、1 つずつ取り出せるようにする（GLB は Node 側で組み立てる。メモリを節約するため）
window.__prep = function(radius, frustumOnly){
  const T=THREE, cam=__camera, c=cam.position.clone(); const sph=new T.Sphere(); __scene.updateMatrixWorld(true); cam.updateMatrixWorld();
  const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  const list=[]; __scene.traverseVisible(o=>{ if(!o.isMesh||o.isSkinnedMesh||!o.geometry||!o.geometry.attributes.position) return; const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); sph.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if(sph.center.distanceTo(c)-sph.radius>radius) return; if(frustumOnly && o.frustumCulled!==false && !fr.intersectsSphere(sph)) return; list.push(o); });
  const mats=[], matIdx=new Map(), imgs=[], imgIdx=new Map();
  const texOK=t=>{ if(!t||!t.image||t.isCompressedTexture||t.isCubeTexture) return false; const im=t.image; if(typeof HTMLImageElement!=='undefined'&&im instanceof HTMLImageElement) return im.complete&&im.naturalWidth>0; if(im instanceof HTMLCanvasElement||(typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap)) return im.width>0; if(t.isDataTexture) return (im.data instanceof Uint8Array||im.data instanceof Uint8ClampedArray)&&(t.format===T.RGBAFormat||t.format===T.RGBFormat); return false; };
  function img(t){ if(imgIdx.has(t.image)) return imgIdx.get(t.image); const i=imgs.length; imgs.push({tex:t, png:t.format===T.RGBAFormat}); imgIdx.set(t.image,i); return i; }
  function mat(m){ if(Array.isArray(m)) m=m[0]; if(matIdx.has(m)) return matIdx.get(m); const i=mats.length; const col=m.color||new T.Color(1,1,1);
    const d={ color:[col.r,col.g,col.b,m.opacity??1], unlit:!!m.isMeshBasicMaterial, rough:m.roughness??0.85, metal:m.metalness??0, blend:!!m.transparent, alphaTest:m.alphaTest||0, double:m.side===T.DoubleSide, emissive:m.emissive?[m.emissive.r,m.emissive.g,m.emissive.b]:null, img: texOK(m.map)?img(m.map):-1, rep: m.map&&texOK(m.map)?[m.map.repeat.x,m.map.repeat.y,m.map.offset.x,m.map.offset.y]:null };
    mats.push(d); matIdx.set(m,i); return i; }
  const recs=list.map(o=>({o, mat:mat(o.material)}));
  window.__EXP={recs, mats, imgs};
  const sun=[]; __scene.traverse(o=>{ if(o.isDirectionalLight){ const d=o.position.clone().sub(o.target.position).normalize(); sun.push({dir:[d.x,d.y,d.z], color:o.color.getHex(), i:o.intensity}); } });
  const hemi=[]; __scene.traverse(o=>{ if(o.isHemisphereLight) hemi.push({sky:o.color.getHex(),ground:o.groundColor.getHex(),i:o.intensity}); });
  return { n:recs.length, mats:mats.map(m=>{ const {...x}=m; return x; }), nImg:imgs.length, cam:{pos:[c.x,c.y,c.z],quat:cam.quaternion.toArray(),fov:cam.fov,near:cam.near,far:cam.far}, sun, hemi,
    fog:__scene.fog?{color:__scene.fog.color.getHex(),near:__scene.fog.near,far:__scene.fog.far}:null, bg:__scene.background&&__scene.background.isColor?__scene.background.getHex():null };
};
function b64(u8){ let s=''; for(let j=0;j<u8.length;j+=0x8000) s+=String.fromCharCode.apply(null,u8.subarray(j,j+0x8000)); return btoa(s); }
// 形 i を世界座標の配列にして返す（インスタンスは 1 つにまとめる）
window.__mesh = function(i){
  const T=THREE, {o, mat}=window.__EXP.recs[i]; const g=o.geometry; const tmp=new T.Matrix4(), nm=new T.Matrix3();
  const P=g.attributes.position, N=g.attributes.normal, U=g.attributes.uv, C=g.attributes.color, I=g.index;
  if(!P.array&&!P.data || (I&&!I.array) ) return null; const okU=U&&U.itemSize===2&&(U.array||U.data), okC=C&&(C.itemSize===3||C.itemSize===4)&&(C.array||C.data); const Nn=N&&(N.array||N.data)?N:null;
  const vc=P.count, inst=o.isInstancedMesh?o.count:1; if(!inst) return null;
  const pos=new Float32Array(vc*inst*3), nor=new Float32Array(vc*inst*3), uv=okU?new Float32Array(vc*inst*2):null, col=okC?new Uint8Array(vc*inst*4):null;
  const icount=I?I.count:vc; const idx=(vc*inst>65535)?new Uint32Array(icount*inst):new Uint16Array(icount*inst);
  const v=new T.Vector3(), n=new T.Vector3(); const rp=window.__EXP.mats[mat].rep||[1,1,0,0]; const mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
  for(let k=0;k<inst;k++){ if(o.isInstancedMesh){ o.getMatrixAt(k,tmp); tmp.premultiply(o.matrixWorld); } else tmp.copy(o.matrixWorld); nm.getNormalMatrix(tmp); const vb=k*vc;
    for(let j=0;j<vc;j++){ v.fromBufferAttribute(P,j).applyMatrix4(tmp); const q=(vb+j)*3; pos[q]=v.x; pos[q+1]=v.y; pos[q+2]=v.z; if(v.x<mn[0])mn[0]=v.x; if(v.y<mn[1])mn[1]=v.y; if(v.z<mn[2])mn[2]=v.z; if(v.x>mx[0])mx[0]=v.x; if(v.y>mx[1])mx[1]=v.y; if(v.z>mx[2])mx[2]=v.z;
      if(Nn){ n.fromBufferAttribute(Nn,j).applyMatrix3(nm).normalize(); } else n.set(0,1,0); nor[q]=n.x; nor[q+1]=n.y; nor[q+2]=n.z;
      if(uv){ uv[(vb+j)*2]=U.getX(j)*rp[0]+rp[2]; uv[(vb+j)*2+1]=U.getY(j)*rp[1]+rp[3]; }
      if(col){ const w=(vb+j)*4; col[w]=Math.max(0,Math.min(255,C.getX(j)*255)); col[w+1]=Math.max(0,Math.min(255,C.getY(j)*255)); col[w+2]=Math.max(0,Math.min(255,C.getZ(j)*255)); col[w+3]=C.itemSize===4?Math.max(0,Math.min(255,C.getW(j)*255)):255; } }
    const ib=k*icount; if(I){ for(let j=0;j<icount;j++) idx[ib+j]=I.getX(j)+vb; } else { for(let j=0;j<icount;j++) idx[ib+j]=j+vb; } }
  const det=tmp.determinant(); if(det<0){ for(let j=0;j<idx.length;j+=3){ const t=idx[j+1]; idx[j+1]=idx[j+2]; idx[j+2]=t; } }
  return { name:(o.name||(o.parent&&o.parent.name)||'m'), mat, vc:vc*inst, ic:idx.length, i32:idx instanceof Uint32Array, mn, mx, pos:b64(new Uint8Array(pos.buffer)), nor:b64(new Uint8Array(nor.buffer)), uv:uv?b64(new Uint8Array(uv.buffer)):null, col:col?b64(col):null, idx:b64(new Uint8Array(idx.buffer)) };
};
window.__img = function(i){ const {tex,png}=window.__EXP.imgs[i]; const im=tex.image; let W=im.width||im.naturalWidth, H=im.height||im.naturalHeight; const k=Math.min(1,2048/Math.max(W,H)); const w=Math.max(1,Math.round(W*k)), h=Math.max(1,Math.round(H*k));
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const ctx=cv.getContext('2d');
  if(tex.isDataTexture){ let d=im.data; if(tex.format===THREE.RGBFormat){ const e=new Uint8ClampedArray(W*H*4); for(let a=0,b=0;a<e.length;a+=4,b+=3){ e[a]=d[b];e[a+1]=d[b+1];e[a+2]=d[b+2];e[a+3]=255; } d=e; } const c2=document.createElement('canvas'); c2.width=W; c2.height=H; c2.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer,d.byteOffset,W*H*4),W,H),0,0); ctx.drawImage(c2,0,0,w,h); }
  else ctx.drawImage(im,0,0,w,h);
  const px=ctx.getImageData(0,0,w,h).data; return { w, h, alpha:png, flipY:!!tex.flipY, data:b64(new Uint8Array(px.buffer)) }; };
