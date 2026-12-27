/* 画面に出る形（持ち上げ・車線へ合わせ・橋・ならしの後）の路面と白線を、三角形で書き出す: __dump(出力の頭) */
(()=>{ const fs=__req("fs"); globalThis.__dumpSt={i:0,n:0,err:[],done:false}; const st=globalThis.__dumpSt;
 globalThis.__dump=async(out,only)=>{ const S0=S.scene; const by={}; for(const c of S0.chunks) if(c.layer==="road"||c.layer==="mark") (by[c.file]=by[c.file]||[]).push(c);
  const fd=fs.openSync(out,"w"), T0=THREE; let L=Object.keys(by).filter(f=>/^road@/.test(f)); if(only) L=L.filter(f=>only.includes(f)); st.n=L.length;
  const wr=(q,o,sc,n,k)=>{ const a=new Float32Array(n/3*10|0); let m=0; for(let t=0;t<n;t+=3){ for(let j=0;j<9;j++) a[m++]=q[t*3+j]*sc+o[j%3]; a[m++]=k; } fs.writeSync(fd,Buffer.from(a.buffer,0,m*4)); };
  const wa=world.add; let col=[]; world.add=function(...o){ col.push(...o); return this; };
  try{ for(const f of L){ st.i++; try{ const buf=await fetchPacked(S0.files[f].file), bufs={[f]:buf}, cut={}; col=[];
    for(const c of by[f]){ const n0=col.length; for(const _ of chunkGen(c,by[f],bufs,null,null,cut)); for(const m of col.slice(n0)) if(m.isMesh&&m.name===c.layer&&m.position){ const q=m.geometry.attributes.position; wr(q.array,[m.position.x,m.position.y,m.position.z],m.scale.x,q.count,c.layer==="mark"?10:({asphalt:0,paving:1,island:2,color:3})[c.mat]??4); } }
    col=[]; EdgeWall.flush(f); RoadFix.build(f,null,null); for(const m of col) if(m.isMesh&&m.name==="road"){ const q=m.geometry.attributes.position; wr(q.array,[0,0,0],1,q.count,5); }
    RoadMap.drop(f); }catch(e){ st.err.push(f+" "+String(e&&e.stack||e).slice(0,300)); } await new Promise(r=>setTimeout(r,0)); } } finally { world.add=wa; fs.closeSync(fd); st.done=true; } }; return 1; })()
