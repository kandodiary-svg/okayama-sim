'use strict';
// 読み込みの計測。公開の部品だけで動く。使い方: node tools/perf/load.js <play.html?m=walk> <名前>
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),{chromium}=require('playwright-core');
const root=process.env.ROOT||process.cwd(),T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.txt':'text/plain'};
const [,,url,name]=process.argv;const req=[];
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);const f=path.join(root,p);fs.stat(f,(e,s)=>{if(e||!s.isFile()){r.writeHead(404);return r.end();}req.push([p,s.size]);r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Content-Length':s.size,'Cache-Control':'max-age=600'});fs.createReadStream(f).pipe(r);});}).listen(8806);
const {execSync}=require('child_process');const peak={};let last={};
const mem1=()=>{const t={};for(const l of execSync('ps -eo rss,args',{maxBuffer:1e8}).toString().split('\n')){const m=/^\s*(\d+) .*chrome.*--type=([\w-]+)/.exec(l);if(m)t[m[2]]=(t[m[2]]||0)+m[1]/1024;}for(const k in t)peak[k]=Math.max(peak[k]||0,t[k]|0);last=t;return Object.entries(t).filter(x=>x[1]>90).map(([k,v])=>k+' '+(v|0)).join(', ');};
const say=(t,s)=>console.log(`::notice title=${t}::${s.replace(/%/g,'%25').replace(/\n/g,'%0A')}`);
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--js-flags=--max-old-space-size=6000']});
 const pg=await b.newPage({viewport:{width:1280,height:720}});
 await pg.addInitScript(()=>{window.__T=[];const n=()=>performance.now();let last='';setInterval(()=>{const c=document.querySelector('.pl-txt'),t=c?c.textContent:'(none)';if(t!==last){last=t;window.__T.push([Math.round(n()),t]);}},50);if(window.SpeechSynthesis)SpeechSynthesis.prototype.speak=()=>{};});
 const c=await pg.context().newCDPSession(pg);await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:1000});await c.send('Profiler.start');
 const logs=[],errs=[];pg.on('pageerror',e=>errs.push('E '+e.message.slice(0,200)));pg.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.text().slice(0,160));});pg.on('console',m=>{if(/launch|ms|precalc|sky/.test(m.text()))logs.push(m.text().slice(0,160));});
 setInterval(mem1,1500);const t0=Date.now();await pg.goto('http://localhost:8806/'+url,{waitUntil:'commit'});
 await pg.waitForFunction(()=>window.__playReady===true,null,{timeout:900000,polling:500});const ready=(Date.now()-t0)/1000;
 const {profile:p}=await c.send('Profiler.stop');const nreq=req.length,mb=req.reduce((a,x)=>a+x[1],0)/1e6;
 const mem=await pg.evaluate(()=>[performance.memory.usedJSHeapSize/1e6|0,window.__T]);
 const N=new Map(p.nodes.map(x=>[x.id,x]));for(const x of p.nodes)for(const k of x.children||[])N.get(k).p=x;
 const S=new Map(),I=new Map(),key=x=>x.callFrame.functionName+':'+x.callFrame.url.split('/').pop().split('?')[0].slice(0,12)+':'+(x.callFrame.lineNumber+1);let tot=0;
 p.samples.forEach((id,i)=>{const d=(p.timeDeltas[i]||0)/1000;let x=N.get(id);tot+=d;S.set(key(x),(S.get(key(x))||0)+d);const seen=new Set();for(;x;x=x.p){const k=key(x);if(!seen.has(k)){seen.add(k);I.set(k,(I.get(k)||0)+d);}}});
 const top=(M,n)=>[...M].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(v/1000).toFixed(2)+'s '+k).join('\n');
 const ex=new Map();for(const [f,s] of req){const k=f.replace(/@.*|\/[^/]*$/,'');const y=ex.get(k)||[0,0];y[0]++;y[1]+=s/1e6;ex.set(k,y);}
 say(name+' stages',`ready ${ready.toFixed(1)}s heap ${mem[0]}MB req ${nreq} ${mb.toFixed(0)}MB\n`+mem[1].map(x=>(x[0]/1000).toFixed(1)+' '+x[1]).join('\n')+'\n'+logs.slice(0,30).join('\n'));
 0&&say(name+' files',[...ex].sort((a,b)=>b[1][1]-a[1][1]).slice(0,40).map(([k,v])=>v[1].toFixed(1)+'MB x'+v[0]+' '+k).join('\n'));
 
 await pg.waitForTimeout(150000);say(name+' passes',await pg.evaluate(async()=>{const R=window.__renderer,I=R.info,o=R.render,P={};const B={},BP=THREE.Object3D.prototype,ob=BP.onBeforeRender;const nm=x=>x.name||(x.userData&&(x.userData.kind||x.userData.k))||x.type;BP.onBeforeRender=function(r,sc,cam){let a=[],x=this;for(;x&&x.parent;x=x.parent)a.push(nm(x));a.reverse();const m=this.material;const k=sc.id+' '+a.slice(0,3).join('>')+' ['+(m&&(m.name||m.type.replace('Mesh','')))+(this.isInstancedMesh?' inst':'')+(this.castShadow?' cs':'')+'] ';const b=B[k]||(B[k]=[0,0]);b[0]++;b[1]+=this.geometry.attributes.position?this.geometry.attributes.position.count:0;};const cnt=(sc)=>{let all=0,vis=0,mesh=0,inst=0,auto=0;const w=(x,v)=>{all++;if(x.matrixAutoUpdate)auto++;v=v&&x.visible;if(v){vis++;if(x.isMesh){mesh++;if(x.isInstancedMesh)inst++;}}for(const c of x.children)w(c,v);};w(sc,true);return {all,vis,mesh,inst,auto};};
R.render=function(sc,cam){const c0=I.render.calls;I.autoReset=false;I.reset();const t=performance.now();o.call(this,sc,cam);const d=performance.now()-t;const k=(sc.name||sc.type)+'#'+sc.id+' cam'+cam.id+' '+(R.getRenderTarget()?R.getRenderTarget().width+'x'+R.getRenderTarget().height:'screen');const p=P[k]||(P[k]={n:0,ms:0,calls:0,tris:0,sc});p.n++;p.ms+=d;p.calls+=I.render.calls;p.tris+=I.render.triangles;};
await new Promise(r=>setTimeout(r,60000));delete R.render;if(R.render!==o)R.render=o;I.autoReset=true;BP.onBeforeRender=ob;let nf=0;for(const k in P)nf=Math.max(nf,P[k].n);const out=[];const seen={};for(const k in P){const p=P[k];if(p.sc.id in seen);else seen[p.sc.id]=cnt(p.sc);out.push(k+' n'+p.n+' ms'+(p.ms/p.n).toFixed(1)+' calls'+(p.calls/p.n|0)+' tris'+(p.tris/p.n|0)+' '+JSON.stringify(seen[p.sc.id]));}
const sc=Object.values(P).sort((a,b)=>b.calls-a.calls)[0].sc;const g=sc.children.map(c=>{const z=cnt(c);return [z.mesh,z.all,c.name||c.type,c.children[0]&&(c.children[0].name||c.children[0].type)];}).sort((a,b)=>b[1]-a[1]).slice(0,25).map(x=>x.join('/'));return out.join('\n')+'\nDRAWN per frame\n'+Object.entries(B).sort((a,b)=>b[1][0]-a[1][0]).slice(0,60).map(([k,v])=>(v[0]/nf).toFixed(1)+' v'+(v[1]/v[0]|0)+' '+k).join('\n')+'\nTOP '+g.join(' ; ');}));say(name+' errors',errs.slice(0,10).join(' | ')||'none');
 await b.close();srv.close();process.exit(0);
})().catch(e=>{say(name+' ERROR',String(e.stack||e).slice(0,1500));process.exit(1);});
