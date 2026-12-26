// 本物の okaden.js を node で動かす（描画は無し）。使い方: const g=await require('./boot')({url:'?m=walk&dbg=1'})
globalThis.require=require;const fs=require("fs"),path=require("path"),vm=require("vm"),{make,El,Ev,ET}=require("./dom");
const SI=setInterval;const REPO=process.env.REPO||path.join(__dirname,"..","..","..");
module.exports=async function boot(o={}){
 const site=o.site||process.env.SITE||REPO,url=o.url||"?m=walk&dbg=1&lite=0&start=tram";
 let html=fs.readFileSync(site+"/play.html","utf8");const scripts=[];html=html.replace(/<script>([\s\S]*?)<\/script>/g,(a,b)=>{scripts.push(b);return""}).replace(/<script[^>]*><\/script>/g,"");html=html.replace(/<style[\s\S]*?<\/style>/g,"");
 const doc=make(html),g={},win=new ET();const store=new Map(Object.entries(o.store||{}));
 for(const k of ["addEventListener","removeEventListener","dispatchEvent"])g[k]=win[k].bind(win);
 const ls=m=>({getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear(),get length(){return m.size},key:i=>[...m.keys()][i]??null});
 const raf=[];let T=0;const miss=new Set();
 const file=u=>{u=String(u).replace(/^https?:\/\/[^/]+\//,"").replace(/[?#].*$/,"").replace(/^\.?\//,"");return path.join(REPO,decodeURIComponent(u))};
 const log=o.quiet?()=>{}:console.log;
 Object.assign(g,{document:doc,localStorage:ls(store),sessionStorage:ls(new Map()),_store:store,
  location:{search:url,href:"http://x/play.html"+url,pathname:"/play.html",hash:"",origin:"http://x",host:"x",protocol:"http:",hostname:"x",replace(u){log("LOC.replace",u)},assign(u){log("LOC.assign",u)},reload(){log("LOC.reload")}},
  navigator:{userAgent:"node",language:"ja",languages:["ja"],maxTouchPoints:0,hardwareConcurrency:4,platform:"x",getGamepads:()=>[],clipboard:{writeText:async()=>{}},userActivation:{hasBeenActive:false},vibrate(){},storage:{estimate:async()=>({})}},
  history:{replaceState(){},pushState(){},state:null},screen:{width:1440,height:900,orientation:{type:"landscape-primary",addEventListener(){}}},innerWidth:1280,innerHeight:720,devicePixelRatio:1,
  requestAnimationFrame:f=>{raf.push(f);return raf.length},cancelAnimationFrame(){},requestIdleCallback:f=>setTimeout(()=>f({timeRemaining:()=>50,didTimeout:false}),0),cancelIdleCallback:clearTimeout,
  matchMedia:q=>({matches:false,media:q,addEventListener(){},removeEventListener(){},addListener(){}}),getComputedStyle:e=>new Proxy({},{get:(o,k)=>k==="getPropertyValue"?()=>"":""}),
  console:{log:(...a)=>log("·",...a.map(x=>typeof x==="string"?x.slice(0,200):x)),warn:(...a)=>log("W",...a.map(x=>x&&x.stack?x.stack.slice(0,500):x)),error:(...a)=>log("E",...a.map(x=>x&&x.stack?x.stack.slice(0,900):x)),info(){},debug(){},group(){},groupEnd(){},time(){},timeEnd(){}},
  setTimeout,clearTimeout,setInterval:(f,t)=>{const h=SI(f,t);h.unref&&h.unref();return h},clearInterval,queueMicrotask,structuredClone,performance,TextDecoder,TextEncoder,URL,URLSearchParams,Blob,Response,ReadableStream,DecompressionStream,CompressionStream,AbortController,AbortSignal,atob,btoa,crypto:globalThis.crypto,MessageChannel:class{constructor(){const a=new ET(),b=new ET();a.postMessage=d=>setImmediate(()=>b.dispatchEvent(new Ev("message",{data:d})));b.postMessage=d=>setImmediate(()=>a.dispatchEvent(new Ev("message",{data:d})));a.start=b.start=a.close=b.close=()=>{};this.port1=a;this.port2=b}},WebAssembly,Event:Ev,CustomEvent:Ev,KeyboardEvent:Ev,PointerEvent:Ev,MouseEvent:Ev,HTMLElement:El,Element:El,HTMLCanvasElement:class{},HTMLImageElement:class{},HTMLVideoElement:class{},ImageBitmap:class{},ImageData:class{constructor(a,b,c){if(typeof a==="number"){this.width=a;this.height=b;this.data=new Uint8ClampedArray(a*b*4)}else{this.data=a;this.width=b;this.height=c||a.length/4/b}}},
  MutationObserver:class{observe(){}disconnect(){}takeRecords(){return[]}},ResizeObserver:class{observe(){}disconnect(){}unobserve(){}},Image:class extends El{constructor(){super("img");this.width=this.naturalWidth=4;this.height=this.naturalHeight=4;this.complete=false}set src(v){this._s=v;setImmediate(()=>{this.complete=true;this.dispatchEvent(new Ev("load",{target:this}))})}get src(){return this._s||""}decode(){return Promise.resolve()}},
  createImageBitmap:async()=>({width:4,height:4,close(){}}),alert(){},confirm:()=>true,prompt:()=>null,scrollTo(){},open(){},focus(){},postMessage(){},isSecureContext:true,
  fetch:async(u,opt)=>{const f=file(u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){miss.add(u);return new Response("",{status:404})}return new Response(fs.readFileSync(f),{status:200,headers:{"content-type":/json$/.test(f)?"application/json":"application/octet-stream"}})},
  XMLHttpRequest:class{},Option:function(t,v){const e=new El('option');e.textContent=t??'';e.value=v??t;e._a.value=String(v??t);return e}});
 for(const n of ["Object","Array","Math","JSON","Date","Map","Set","WeakMap","WeakSet","Promise","Number","String","Boolean","RegExp","Error","TypeError","RangeError","Symbol","Proxy","Reflect","Float32Array","Float64Array","Int8Array","Uint8Array","Uint8ClampedArray","Int16Array","Uint16Array","Int32Array","Uint32Array","ArrayBuffer","DataView","BigInt","BigInt64Array","BigUint64Array","isNaN","isFinite","parseInt","parseFloat","Intl","Function","eval","Atomics","SharedArrayBuffer","WeakRef","FinalizationRegistry","encodeURIComponent","decodeURIComponent","escape","unescape"]) g[n]=globalThis[n];
 const G=globalThis;g.window=g.self=g.top=g.parent=G; doc.defaultView=G;doc.currentScript={getAttribute:()=>"okaden.js?v=0123456789"};doc.location=g.location;
 // sloppy: 1 つの関数の中で with を使わず、名前は全部 globalThis へ置く（vm の別世界より速い）
 const desc={};for(const k of Object.keys(g)){try{Object.defineProperty(G,k,{value:g[k],writable:true,configurable:true,enumerable:true})}catch(e){desc[k]=e.message}}
 const run=(c,f)=>vm.runInThisContext(c,{filename:f});
 const con=globalThis.__con||(globalThis.__con=require("console").Console?new (require("console").Console)(process.stdout,process.stderr):console);
 const mod=globalThis.module,ex=globalThis.exports;
 run("(function(exports,module,define){"+fs.readFileSync(REPO+"/vendor/"+(process.env.T3||"three.r128.oka.js"),"utf8")+"\n})(undefined,undefined,undefined)","three.js");G.THREE=Object.assign({},G.THREE);
 const THREE=globalThis.THREE;
 globalThis.__RealR=THREE.WebGLRenderer;
 THREE.WebGLRenderer=class{constructor(p){this.domElement=p&&p.canvas||new El("canvas");const gl=new Proxy({},{get:(o,k)=>k in o?o[k]:k==="getExtension"?()=>null:k==="isContextLost"?()=>false:k==="getParameter"?()=>4096:typeof k==="string"&&/^[A-Z_0-9]+$/.test(k)?1:()=>null,set:(o,k,v)=>{o[k]=v;return true}});this.getContext=()=>gl;this.capabilities={isWebGL2:true,getMaxAnisotropy:()=>1,maxTextures:16,maxTextureSize:4096,precision:"highp",logarithmicDepthBuffer:false,maxSamples:4};this.extensions={has:()=>false,get:()=>null};this.info={render:{calls:0,triangles:0},memory:{},programs:[]};this.shadowMap={};this.properties={get:()=>({})};this.state={reset(){},buffers:{}};this.xr={}}setPixelRatio(){}getPixelRatio(){return 1}setSize(){}getSize(v){return v.set(1280,720)}getDrawingBufferSize(v){return v.set(1280,720)}setRenderTarget(){}getRenderTarget(){return null}render(sc,cam){this.__r&&this.__r(sc,cam)}clear(){}compile(){}setClearColor(){}getClearColor(c){return c}getClearAlpha(){return 1}setClearAlpha(){}setViewport(){}setScissor(){}setScissorTest(){}readRenderTargetPixels(){}initTexture(){}dispose(){}getViewport(v){return v}clearDepth(){}copyFramebufferToTexture(){}};
 const pmT=()=>{const t=new THREE.Texture();if(process.env.PMUV){t.mapping=THREE.CubeUVReflectionMapping;t.encoding=THREE.RGBEEncoding}return t};THREE.PMREMGenerator=class{constructor(){}fromScene(){return{texture:pmT(),dispose(){}}}fromEquirectangular(){return{texture:new THREE.Texture(),dispose(){}}}fromCubemap(){return{texture:new THREE.Texture(),dispose(){}}}compileEquirectangularShader(){}dispose(){}};
 for(const s of scripts){try{run(s,"inline.js")}catch(e){con.log("inline",e.message)}}
 process.on("unhandledRejection",e=>con.log("UNHANDLED",e&&e.stack?e.stack.slice(0,900):e));
 const src=(o.patch||(x=>x))(fs.readFileSync(site+"/okaden.js","utf8"));
 run(src,"okaden.js");
 const step=(ms=50)=>{T+=ms;const L=raf.splice(0);for(const f of L)f(T);return L.length};
 return{win:G,step,raf,miss,con,El,Ev,store};
};
