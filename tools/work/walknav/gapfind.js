// 歩道のデータが途切れている所を探して、升目の上で道を作る。st={i,m,phase}
(()=>{const G=WN._.G,U=WN._,st=globalThis.__gp,T=performance.now();
if(!st.cells){const C=new Map(),S=160;const ok=new Uint8Array(G.n);for(let i=0;i<G.base;i++)if(!G.ban[i]){ok[G.E[i].a]=1;ok[G.E[i].b]=1}
 for(let v=0;v<G.NODE.length;v++){if(!ok[v]||G.ADJ[v].length<2)continue;const n=G.NODE[v];if(!n||n.length!==2)continue;const a=Math.floor(n[0]/S),b=Math.floor(n[1]/S),k=a*1000+b;const d=Math.hypot(n[0]-(a+.5)*S,n[1]-(b+.5)*S);const c=C.get(k);if(!c||d<c.d)C.set(k,{v,d,a,b})}st.C=C;st.cells=[...C.keys()];st.cand=[]}
while(st.phase===0&&st.i<st.cells.length&&performance.now()-T<40000){const c=st.C.get(st.cells[st.i++]);const D=drive(U.spreadSteps([{v:c.v,cost:0,pts:[]}],1500),3000).v.D;const n=G.NODE[c.v];for(const[a,b]of[[1,0],[0,1],[1,1],[1,-1],[2,0],[0,2]]){const q=st.C.get((c.a+a)*1000+c.b+b);if(!q)continue;const m=G.NODE[q.v],s=Math.hypot(m[0]-n[0],m[1]-n[1]),d=D[q.v]*1.28;if(!(d<s*2+260))st.cand.push([c.v,q.v,Math.round(s),Math.round(Math.min(d,9999))])}}
return st.i+"/"+st.cells.length+" cand "+st.cand.length+" "+(performance.now()-T|0)+"ms"})()
