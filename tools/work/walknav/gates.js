(()=>{const G=WN._.G,o={};const r=p=>p.map(q=>q.map(v=>+v.toFixed(2)));const of=id=>{const L=[];for(let i=G.base;i<G.E.length;i++)if(G.E[i].k===2&&G.E[i].a===id)L.push(r(G.geom[i].pts));return L};
o["岡山"]=of(G.east);let n=0;const seen={};for(const [st,L] of G.gate){if(st==="岡山")continue;L.forEach((id,q)=>{(seen[st]=seen[st]||[]).push(of(id))})}
return JSON.stringify([o["岡山"],seen])})()
