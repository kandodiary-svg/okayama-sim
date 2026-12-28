// GPU の時間を、描く先ごとに測る。GP.start(); 数秒後に GP.rep()。GP.ab([...]) は、名前ごとに消して全体の GPU 時間を比べる
window.GP=(()=>{const gl=__jev('renderer').getContext(),X=gl.getExtension('EXT_disjoint_timer_query_webgl2'),E=X&&X.TIME_ELAPSED_EXT;let on=0,cur=null,key='',pend=[],fr=[],F=null,mode='pass';const FM=new WeakMap();let id=1,fb=0;
const P=WebGL2RenderingContext.prototype;const ob=P.bindFramebuffer,ov=P.viewport;let sw=0;
const end=()=>{if(cur){gl.endQuery(E);pend.push(cur);cur=null}},beg=k=>{cur={q:gl.createQuery(),k,F};gl.beginQuery(E,cur.q)};
const poll=()=>{while(pend.length&&gl.getQueryParameter(pend[0].q,gl.QUERY_RESULT_AVAILABLE)){const p=pend.shift(),v=gl.getQueryParameter(p.q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(p.q);const o=p.F;o.t+=v;o.k[p.k]=(o.k[p.k]||0)+v}};
P.bindFramebuffer=function(t,f){ob.call(this,t,f);if(t===36008)return;let n=0;if(f){n=FM.get(f);if(!n)FM.set(f,n=id++)}if(n!==fb){fb=n;sw=1}};
P.viewport=function(x,y,w,h){ov.call(this,x,y,w,h);if(on&&mode==='pass'&&sw){sw=0;end();beg(fb+':'+w+'x'+h)}};
let last=0;const tick=()=>{if(!on)return;const t=performance.now();end();poll();F={t:0,k:{},dt:t-last,at:t};last=t;fr.push(F);beg('0');requestAnimationFrame(tick)};
const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1]||0};
const start=m=>{mode=m||'pass';fr=[];if(!on){on=1;last=performance.now();requestAnimationFrame(tick)}};
const rep=()=>{const A=fr.slice(3,-4),ks={};for(const f of A)for(const k in f.k)(ks[k]=ks[k]||[]).push(f.k[k]);return 'n '+A.length+' dt '+med(A.map(f=>f.dt)).toFixed(1)+' gpu '+med(A.map(f=>f.t)).toFixed(1)+' '+Object.entries(ks).map(([k,v])=>[k,v.reduce((a,b)=>a+b,0)/A.length,v.length]).sort((a,b)=>b[1]-a[1]).slice(0,14).map(e=>e[0]+' '+e[1].toFixed(1)+(e[2]<A.length?'('+e[2]+')':'')).join(', ')};
const wait=n=>new Promise(r=>{let c=0;const q=()=>{if(++c>=n)r();else requestAnimationFrame(q)};requestAnimationFrame(q)});
const groups=()=>{const S=__jev('scene'),W=__jev('world'),M=new Map();const add=(k,o)=>{let a=M.get(k);if(!a)M.set(k,a=[]);o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine||m.isSprite)a.push(m)})};for(const o of S.children)if(o!==W&&o.name!=='world')add('S:'+(o.name||o.type),o);for(const o of W.children)add('W:'+(o.name||o.type),o);return M};
const ab=async(names,n)=>{start('all');n=n||14;const M=groups(),out=[];const base=async()=>{fr=[];await wait(n+8);return [med(fr.slice(3,-4).map(f=>f.t)),med(fr.slice(3,-4).map(f=>f.dt))]};let b=await base();for(const k of names){const L=M.get(k)||[];const sv=L.map(o=>o.layers.mask);L.forEach(o=>o.layers.mask=0);const r=await base();L.forEach((o,i)=>o.layers.mask=sv[i]);const b2=await base();const m=[(b[0]+b2[0])/2,(b[1]+b2[1])/2];out.push([k,m[0]-r[0],m[1]-r[1],L.length]);b=b2}on=0;window.__AB=out;return out};
return {start,rep,stop:()=>{on=0;end()},ab,groups,get fr(){return fr}}})();
