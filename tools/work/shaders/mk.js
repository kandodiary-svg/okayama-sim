// 初めて開いた時のために、始まりの画面で使うシェーダーの一覧（data/shaders/<モード>.bin）を書き出す。app.js の ShaderBank が読む。
// 描き方（材質・光・影・three の手直し）を変えたら作り直す。古いままでも、中身が違う分が使われず、始まりが少し遅くなるだけ（見た目は変わらない）。
// 使い方（置き場の一番上で、mkx.sh の後に）: PMUV=1 node --stack-size=4000 --max-old-space-size=4500 tools/work/shaders/mk.js "?m=walk&start=st&lite=0&mute=1" data/shaders/walk.bin
process.env.PMUV="1";
const fs=require("fs"),{Session}=require("inspector");const say=x=>fs.writeSync(1,x+"\n");(async()=>{const b=await require("./boot")({url:process.argv[2],quiet:true,patch:s=>{const k="window.__scene = scene; window.__Quest",i=s.lastIndexOf(k);return s.slice(0,i)+"globalThis.__ev=(s)=>eval(s);\n"+s.slice(i)}});
const t0=Date.now();while(!globalThis.__playReady&&Date.now()-t0<150000){b.step(50);await new Promise(r=>setTimeout(r,3))} for(let i=0;i<300;i++){b.step(60);await new Promise(r=>setTimeout(r,1))}
const {gl,stat}=require("./glstub")();globalThis.WebGL2RenderingContext=class{static [Symbol.hasInstance](){return true}};
const cv={addEventListener(){},removeEventListener(){},width:2520,height:1443,style:{},getContext:()=>gl};const R=new globalThis.__RealR({canvas:cv,context:gl});const r0=__ev("renderer");for(const k of ["outputEncoding","toneMapping","toneMappingExposure","physicallyCorrectLights","sortObjects","localClippingEnabled","clippingPlanes"])if(r0[k]!==undefined)R[k]=r0[k];R.setSize(1440,825,false);R.shadowMap.enabled=true;R.shadowMap.type=2;R.debug.checkShaderErrors=false;
const VC=__ev("VehCull");VC.tick(performance.now()+1e5);say("vehcull "+VC.list.size+" of "+__scene.children.filter(o=>o.userData&&o.userData.len>0).length+" no "+__scene.children.filter(o=>o.okaGBno).length);
{const cp=__ev("camera");let miss=0,n=0;const sp=new THREE.Sphere();__scene.updateMatrixWorld();for(const o of VC.list.keys())o.traverse(c=>{if(c.isMesh&&!c.isInstancedMesh&&c.geometry.boundingSphere){n++;sp.copy(c.geometry.boundingSphere).applyMatrix4(c.matrixWorld);if(sp.center.distanceTo(o.okaGB.center)+sp.radius>o.okaGB.radius+.01)miss++}});say("parts "+n+" outside sphere "+miss)}
__ev('Env').prepHead();const cam=__ev("camera"),S=__scene,FC=__ev("FarCull");const fr=(sh)=>{R.shadowMap.autoUpdate=!!sh;FC.st.on=false;R.render(S,cam)};
const tw=Date.now();fr(1);fr(1);say("first "+(Date.now()-tw)+"ms draws "+stat.draws+" prog "+R.info.programs.length);for(let i=0;i<10;i++){fr(i&1)}

// 街の物（300m 以内。向きは問わない）と、描いた物のシェーダーを全部作らせて、中身を書き出す（app.js の ShaderBank と同じ形）
const cp=cam.position,sp=new THREE.Sphere(),tv=S.traverse;S.updateMatrixWorld();S.traverse=function(cb){S.traverseVisible(o=>{if(!o.layers.test(cam.layers))return;if((o.isMesh||o.isLine||o.isPoints)&&o.frustumCulled&&o.geometry){if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);if(sp.center.distanceTo(cp)>sp.radius+300)return}cb(o)})};
try{R.compile(S,cam)}finally{delete S.traverse}
const L=[],LI=new Map(),T=[],TI=new Map(),P=[],PS=new Set();const text=s=>{let k=TI.get(s);if(k!==undefined)return k;const a=[];for(const l of s.split(/(?<=\n)/)){let q=LI.get(l);if(q===undefined){LI.set(l,q=L.length);L.push(l)}a.push(q)}k=T.length;T.push(a);TI.set(s,k);return k};
for(const p of R.info.programs){const v=p.vertexShader&&p.vertexShader.src,f=p.fragmentShader&&p.fragmentShader.src;if(!v||!f)continue;const a=text(v),b=text(f),i=p.okaI||"",k=i+"|"+a+"|"+b;if(PS.has(k))continue;PS.add(k);P.push([i,a,b])}
const z=require("zlib").gzipSync(JSON.stringify({v:1,h:"file",L,T,P}),{level:9});fs.writeFileSync(process.argv[3],z);say("bank "+P.length+" bytes "+z.length);process.exit()})().catch(e=>{say(e.stack);process.exit(1)});
