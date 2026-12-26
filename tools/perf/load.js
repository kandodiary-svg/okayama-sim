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
 
 await pg.setViewportSize({width:640,height:360});await pg.evaluate(()=>window.__GFX&&__GFX.setScale&&__GFX.setScale(0.25));await pg.waitForTimeout(90000);say(name+' frames',JSON.stringify(await pg.evaluate(()=>new Promise(r=>{let n=0;const t0=performance.now(),t=()=>{n++;if(performance.now()-t0>40000)r([n,performance.now()-t0,document.hidden,document.hasFocus()]);else requestAnimationFrame(t);};requestAnimationFrame(t);}))));say(name+' passes',await pg.evaluate(async()=>{const sc=window.__scene,R=window.__renderer,I=R.info,o=R.render,P={};let auto=0;for(let i=0;i<900;i++)window.__Batch.tick();R.render=function(s,c){I.autoReset=false;I.reset();const a=s.autoUpdate;o.call(this,s,c);if(s!==sc)return;const k=(R.getRenderTarget()||{height:0}).height===240?'mirror':'city';const p=P[k]||(P[k]={n:0,min:1e9,calls:0,tris:0,skipMat:0});p.n++;p.calls+=I.render.calls;p.min=Math.min(p.min,I.render.calls);p.tris+=I.render.triangles;};await new Promise(r=>setTimeout(r,100000));R.render=o;I.autoReset=true;const TT={};{const cam=window.__camera||null;const w=(x,g)=>{if(!x.visible)return;if(x.isMesh&&!x.okaHide){const G=x.geometry,t=(G.index?G.index.count:G.attributes.position?G.attributes.position.count:0)/3*(x.isInstancedMesh?x.count:1);const k=g+':'+(x.name||'')+(x.isInstancedMesh?' inst':'')+(x.castShadow?' cs':'');const q=TT[k]||(TT[k]=[0,0,0]);q[0]+=t;q[1]++;q[2]=Math.max(q[2],t);}for(const y of x.children)w(y,x===sc?(y.name||y.type):g);};w(sc,'');}P.big={n:1,calls:0,tris:0,list:Object.entries(TT).sort((a,b)=>b[1][0]-a[1][0]).slice(0,25).map(([k,v])=>k+' '+(v[0]/1e3|0)+'k/'+v[1]+' max'+(v[2]/1e3|0)+'k')};for(const k in P){P[k].calls=P[k].calls/P[k].n|0;P[k].tris=P[k].tris/P[k].n|0;}return JSON.stringify(P)+' '+JSON.stringify(window.__Batch.info())+' again '+(typeof DRAW!=='undefined');}));say(name+' errors',errs.slice(0,10).join(' | ')||'none');
 await b.close();srv.close();process.exit(0);
})().catch(e=>{say(name+' ERROR',String(e.stack||e).slice(0,1500));process.exit(1);});
