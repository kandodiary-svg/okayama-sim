// 駅 1 つ分（同じ名前の部品の組）の三角形・閉じた立体・床を書き出す: __expo([鍵…])
(()=>{ const fs=process.mainModule.require("fs");
globalThis.__keys=()=>{ const m=new Map(); for(const it of EkiKit.items){ const o=it.parts[0].o, k=it.name+(it.hs?"*":"")+(it.type==="C"?"#":"")+(it.type!=="C"&&[...m.keys()].includes(it.name+(it.hs?"*":""))?"2":""); if(!m.has(k)) m.set(k,[]); m.get(k).push(it); } return m; };
globalThis.__expo=async(keys,R=95)=>{ const m=__keys(), out=[]; for(const k of keys){ const L=m.get(k); if(!L){ out.push(k+" なし"); continue; } const o=L[0].parts[0].o, y0=L[0].parts.map(p=>p.yS||0).reduce((a,b)=>Math.max(a,b),(o.rail||0)+1);
  await __settle(o.x,y0+7,o.z); for(const it of L) if(!it.mesh) EkiKit.show(it);
  const hex=[],pcs=[]; for(const it of L) for(const pt of it.parts){ let nq=[],mt=""; const K={group:()=>({position:{x:pt.o.x,z:pt.o.z}}),quad:(F,M,a,b,c,d)=>{ nq.push([a,b,c,d]); if(nq.length===6){ const W=p=>[+(pt.o.x+p[0]*pt.o.tz+p[2]*pt.o.tx).toFixed(3),+p[1].toFixed(3),+(pt.o.z-p[0]*pt.o.tx+p[2]*pt.o.tz).toFixed(3)]; hex.push({m:mt,f:nq.map(q=>q.map(W))}); nq=[]; } },sheet(){}};
    const S=EkiKit.maker(pt.o,K), hx=S.hex; const wrap=(n)=>{}; S.hex=(mm,p)=>{ mt=mm; hx(mm,p); }; const bx=S.box; S.box=(mm,...a)=>{ mt=mm; bx(mm,...a); }; const s1=S.slope; S.slope=(mm,...a)=>{ mt=mm; s1(mm,...a); }; const s2=S.slopeX; S.slopeX=(mm,...a)=>{ mt=mm; s2(mm,...a); };
    try{ pt.build(S); }catch(e){ out.push(k+" 失敗 "+e.message); } }
  for(const p of EkiKit.pieces) if(Math.hypot(p.cx-o.x,p.cz-o.z)<R-10) pcs.push({cx:p.cx,cz:p.cz,ax:p.ax,az:p.az,hl:p.hl,hw:p.hw,y0:p.y0,y1:p.y1});
  const n=__dump("A_"+k,o.x,o.z,R); fs.writeFileSync("/home/claude/w/dump/A_"+k+".eki.json",JSON.stringify({o,hex,pcs,items:L.map(it=>({t:it.type,z:it.z,open:it.open,hole:it.hole,boxes:it.boxes,parts:it.parts.map(p=>({o:p.o,yS:p.yS,yE:p.yE,len:p.len}))}))})); out.push(k+" "+n+"/"+hex.length+"/"+pcs.length); }
 return out.join(" "); };
return [...__keys().keys()].join(","); })()
