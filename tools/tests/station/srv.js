// 1 回起動して、ソケットから式を受け取って動かす。node srv.js [port] [url]
const http=require("http"),fs=require("fs");const port=+process.argv[2]||7001,url=process.argv[3]||"?m=walk&dbg=1&lite=0&start=tram";
(async()=>{const t0=Date.now();const b=await require("../nogl/boot")({url,patch:s=>{
  const put=(a,b)=>{const i=s.lastIndexOf(a);if(i<0)throw Error("patch "+a.slice(0,40));s=s.slice(0,i)+b+s.slice(i)};
  put("return {life:lifeApi,","globalThis.__evW=(s)=>eval(s);\n  ");
  put("window.__scene = scene; window.__Quest","globalThis.__ev=(s)=>eval(s);\n");return s}});
 const c=b.con;let ready=false;globalThis.__h=b;let last="";globalThis.__auto=true;
 const sleep=t=>new Promise(r=>setTimeout(r,t));
 const srv=http.createServer((q,r)=>{let d="";q.on("data",x=>d+=x);q.on("end",async()=>{const out=[];const oc=globalThis.print;globalThis.print=(...a)=>out.push(a.map(x=>typeof x==="string"?x:JSON.stringify(x)).join(" "));
   try{const f=q.url==="/w"?globalThis.__evW:q.url==="/a"?globalThis.__ev:(s)=>(0,eval)(s);let v=f(d);if(v&&v.then)v=await v;if(v!==undefined)out.push(typeof v==="string"?v:JSON.stringify(v))}catch(e){out.push("ERR "+(e.stack||e).toString().slice(0,1500))}r.end(out.join("\n")+"\n")})});srv.listen(port,"127.0.0.1");
 while(true){if(globalThis.__auto||!ready)b.step(50);await sleep(ready?20:3);const cr=b.store.get("okaden.crumb"),k=cr&&JSON.parse(cr);const s=k?k.stage+" "+k.extra:"-";if(s!==last&&!ready){c.log(((Date.now()-t0)/1000).toFixed(1),s);last=s}if(!ready&&globalThis.__playReady&&globalThis.__walkServices){ready=true;globalThis.__auto=false;c.log("READY",((Date.now()-t0)/1000).toFixed(1),"MB",Math.round(process.memoryUsage().rss/1e6))}}
})();
process.on("uncaughtException",e=>console.log("UNCAUGHT",(e&&e.stack||e).toString().slice(0,800)));
