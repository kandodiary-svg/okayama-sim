'use strict';
// 読み込みの計測。公開の部品だけで動く。使い方: node tools/perf/load.js <play.html?m=walk> <名前>
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),{chromium}=require('playwright-core');
const root=process.cwd(),T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.txt':'text/plain'};
const [,,url,name]=process.argv;const req=[];
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);const f=path.join(root,p);fs.stat(f,(e,s)=>{if(e||!s.isFile()){r.writeHead(404);return r.end();}req.push([p,s.size]);r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Content-Length':s.size,'Cache-Control':'max-age=600'});fs.createReadStream(f).pipe(r);});}).listen(8806);
const say=(t,s)=>console.log(`::notice title=${t}::${s.replace(/%/g,'%25').replace(/\n/g,'%0A')}`);
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--js-flags=--max-old-space-size=6000']});
 const pg=await b.newPage({viewport:{width:1280,height:720}});
 await pg.addInitScript(()=>{window.__T=[];const n=()=>performance.now();let last='';setInterval(()=>{const c=document.querySelector('.pl-txt'),t=c?c.textContent:'(none)';if(t!==last){last=t;window.__T.push([Math.round(n()),t]);}},50);if(window.SpeechSynthesis)SpeechSynthesis.prototype.speak=()=>{};});
 const c=await pg.context().newCDPSession(pg);await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:1000});await c.send('Profiler.start');
 const logs=[];pg.on('console',m=>{if(/launch|ms|precalc/.test(m.text()))logs.push(m.text().slice(0,160));});
 const t0=Date.now();await pg.goto('http://localhost:8806/'+url,{waitUntil:'commit'});
 await pg.waitForFunction(()=>window.__playReady===true,null,{timeout:900000,polling:500});const ready=(Date.now()-t0)/1000;
 const {profile:p}=await c.send('Profiler.stop');const nreq=req.length,mb=req.reduce((a,x)=>a+x[1],0)/1e6;
 const mem=await pg.evaluate(()=>[performance.memory.usedJSHeapSize/1e6|0,window.__T]);
 const N=new Map(p.nodes.map(x=>[x.id,x]));for(const x of p.nodes)for(const k of x.children||[])N.get(k).p=x;
 const S=new Map(),I=new Map(),key=x=>x.callFrame.functionName+':'+x.callFrame.url.split('/').pop().split('?')[0].slice(0,12)+':'+(x.callFrame.lineNumber+1);let tot=0;
 p.samples.forEach((id,i)=>{const d=(p.timeDeltas[i]||0)/1000;let x=N.get(id);tot+=d;S.set(key(x),(S.get(key(x))||0)+d);const seen=new Set();for(;x;x=x.p){const k=key(x);if(!seen.has(k)){seen.add(k);I.set(k,(I.get(k)||0)+d);}}});
 const top=(M,n)=>[...M].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(v/1000).toFixed(2)+'s '+k).join('\n');
 const ex=new Map();for(const [f,s] of req){const k=f.replace(/@.*|\/[^/]*$/,'');const y=ex.get(k)||[0,0];y[0]++;y[1]+=s/1e6;ex.set(k,y);}
 say(name+' stages',`ready ${ready.toFixed(1)}s heap ${mem[0]}MB req ${nreq} ${mb.toFixed(0)}MB\n`+mem[1].map(x=>(x[0]/1000).toFixed(1)+' '+x[1]).join('\n')+'\n'+logs.slice(0,30).join('\n'));
 say(name+' files',[...ex].sort((a,b)=>b[1][1]-a[1][1]).slice(0,40).map(([k,v])=>v[1].toFixed(1)+'MB x'+v[0]+' '+k).join('\n'));
 say(name+' self',top(S,60));say(name+' incl',top(I,130));
 await b.close();srv.close();process.exit(0);
})().catch(e=>{say(name+' ERROR',String(e.stack||e).slice(0,1500));process.exit(1);});
