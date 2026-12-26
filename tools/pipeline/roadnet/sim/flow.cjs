/* 車線ごとの交通の量を、車の行き先の選び方と同じ重みで見積もる: node flow.cjs app.js data out.json */
const fs=require("fs"); const [,,app,dir,out]=process.argv; 
let src=fs.readFileSync(__dirname+"/sim.cjs","utf8"); const cut=src.indexOf("const Tr=box.Traffic"); 
process.argv=[process.argv[0],"sim",app,dir,"0,0","7.5","1","1"]; const M=module.constructor; const m=new M(__dirname+"/x.cjs",module); m.paths=module.paths; m.filename=__dirname+"/x.cjs";
m._compile(src.slice(0,cut)+"\nmodule.exports=box;",__dirname+"/x.cjs"); const S=m.exports.Traffic.segs, n=S.length;
const R=1.89; const P=new Array(n);
for(const g of S){ if(!g.lane||!g.next.length){ P[g.i]=g.next.length?[[g.next[0],1]]:[]; continue; }
 let nx=g.next.filter(i=>!Number.isFinite(S[i].P.radius)||S[i].P.radius>=R); if(!nx.length) nx=g.next.slice();
 const nt=nx.filter(j=>!S[j].trap); if(nt.length) nx=nt; const good=nx.filter(j=>S[j].reach>=250); if(good.length) nx=good; const ai=nx.filter(j=>{const q=S[j].lane?S[j]:S[S[j].next[0]]; return !(q&&q.na);}); if(ai.length) nx=ai;
 let tot=0; const w=nx.map(j=>{ const g_=S[j],k=g_.kind,ex=S[g_.next[0]]; let x=g_.w?(ex&&ex.pk?0.9:4):k==="s"?4:k==="r"?(nx.length>1&&g.sig&&g.sig.ar===undefined?0.45:1.2):1.2; const nn=S[j].lane?S[j]:ex; if(nn&&nn.lane){const a=g.imp||1,b=nn.imp||1; x*=b<a?Math.pow(b/a,2.2):Math.min(2.5,Math.pow(b/a,0.7));} tot+=x; return x; });
 P[g.i]=nx.map((j,i)=>[j,w[i]/tot]); }
const s0=S.map(g=>g.lane&&g.P.len>=20&&g.reach>=250&&!g.trap?g.sw*Math.min(1,g.P.len/90):0); let f=s0.slice();
const dec=S.map(g=>Math.exp(-g.P.len/700));
for(let it=0;it<60;it++){ const h=s0.slice(); for(let i=0;i<n;i++){ const v=f[i]*dec[i]; if(v>1e-4) for(const [j,p] of P[i]) h[j]+=v*p; } f=h; }
const L=S.filter(g=>g.lane); fs.writeFileSync(out,JSON.stringify(L.map(g=>+(f[g.i]).toFixed(3))));
console.log("lanes",L.length,"max",f.reduce((a,b)=>a>b?a:b,0)); if(process.env.G){ for(const G of process.env.G.split(",")) for(const g of L) if(g.sig&&g.sig.g===+G) console.log(G,g.i,JSON.stringify(g.sig),f[g.i].toFixed(1),g.next.map(j=>S[j].kind).join("")); }
