/* 大きな路面の三角形で、なめらかな面から離れる辺（割ると良い辺）を書き出す: __edge(出力) */
(()=>{ const fs=__req("fs"); globalThis.__dumpSt={i:0,n:0,err:[],done:false,t:0,e:0}; const st=globalThis.__dumpSt;
 const CELL=new Set(), ck=(x,z)=>Math.floor(x/4)*10000+Math.floor(z/4); for(const g of Traffic.segs){ if(!g||g.na) continue; const P=g.P; for(let s=0;s<=P.len+1;s+=3){ const p=pathPt(P,Math.min(s,P.len)); for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) CELL.add(ck(p.x+a*2.5,p.z+b*2.5)); } }
 globalThis.__edge=async(out)=>{ const S0=S.scene, by={}; for(const c of S0.chunks) if(c.layer==="road"&&/^(asphalt|color)$/.test(c.mat)) (by[c.file]=by[c.file]||[]).push(c); const L=Object.keys(by).filter(f=>/^road@/.test(f)); st.n=L.length; const res={};
  const wa=world.add; let col=[]; world.add=function(...o){ col.push(...o); return this; };
  try{ for(const f of L){ st.i++; try{ const buf=await fetchPacked(S0.files[f].file), bufs={[f]:buf}, cut={};
    for(const c of by[f]){ const raw=Int16Array.from(new Int16Array(buf,c.pos,c.count*3)); col=[]; for(const _ of chunkGen(c,by[f],bufs,null,null,cut)); const m=col.find(m=>m.isMesh&&m.name==="road"); if(!m) continue;
      const q=m.geometry.attributes.position.array,o=[m.position.x,m.position.y,m.position.z],sc=m.scale.x, R=[]; 
      const N=m.geometry.attributes.position.count; for(let t=0;t<N;t+=3){ const X=[],Y=[],Z=[]; let mx=0; for(let j=0;j<3;j++){ X.push(o[0]+q[(t+j)*3]*sc);Y.push(o[1]+q[(t+j)*3+1]*sc);Z.push(o[2]+q[(t+j)*3+2]*sc); } const len=[0,1,2].map(j=>Math.hypot(X[j]-X[(j+1)%3],Z[j]-Z[(j+1)%3])); if(Math.max(...len)<2.6) continue; const ar=Math.abs((X[1]-X[0])*(Z[2]-Z[0])-(X[2]-X[0])*(Z[1]-Z[0])); if(ar<0.3) continue;
        let on=false; const n=Math.max(2,Math.ceil(Math.max(...len)/3)); for(let a=0;a<=n&&!on;a++) for(let b=0;a+b<=n;b++){ const u=a/n,v=b/n,w=1-u-v; if(CELL.has(ck(u*X[0]+v*X[1]+w*X[2],u*Z[0]+v*Z[1]+w*Z[2]))){ on=true; break; } } if(!on) continue;
        st.t++; let bits=0,worst=0; const err=(x,y,z)=>{ const h=GroundDrape.at(x,z,y); if(!(h===h)||Math.abs(h-y)>0.6) return 0; return y-h; };
        const bad=e=>e>0.02||e<-0.05; for(let j=0;j<3;j++){ if(len[j]<2.6) continue; const k=(j+1)%3; for(const r of [.5,.25,.75]) if(bad(err(X[j]+(X[k]-X[j])*r,Y[j]+(Y[k]-Y[j])*r,Z[j]+(Z[k]-Z[j])*r))){ bits|=1<<j; break; } }
        if(!bits&&ar>12){ const x=(X[0]+X[1]+X[2])/3,y=(Y[0]+Y[1]+Y[2])/3,z=(Z[0]+Z[1]+Z[2])/3; if(bad(err(x,y,z))){ bits=1<<len.indexOf(Math.max(...len)); } }
        if(bits){ for(let j=0;j<3;j++) if(bits>>j&1){ const k=(j+1)%3; R.push(Math.round(X[j]*100),Math.round(Z[j]*100),Math.round(X[k]*100),Math.round(Z[k]*100)); } st.e++; } }
      if(R.length) res[f+":"+c.pos]=R; }
    RoadMap.drop(f); }catch(e){ st.err.push(f+" "+String(e&&e.stack||e).slice(0,300)); } await new Promise(r=>setTimeout(r,0)); } } finally { world.add=wa; fs.writeFileSync(out,JSON.stringify(res)); st.done=true; } }; return CELL.size; })()
