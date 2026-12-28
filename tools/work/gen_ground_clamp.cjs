const fs=require('fs'),zlib=require('zlib'),crypto=require('crypto'),assert=require('assert/strict'),path=require('path');
// node tools/work/gen_ground_clamp.cjs ; then bash tools/work/mkx.sh
// Recalculate only from the current checkout. A mismatch in the game always falls back to the original computation.
process.chdir(path.resolve(__dirname,'../..'));
require('vm').runInThisContext(fs.readFileSync('tools/app/fast.js','utf8'));   // ゲームと同じ計算（Math.hypot）で
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j)};
const sc=JSON.parse(fs.readFileSync('data/scene.json')),jrj=JSON.parse(fs.readFileSync('data/jr.json')),bridges=JSON.parse(fs.readFileSync('data/bridges.json')),tunnels=JSON.parse(fs.readFileSync('data/tunnels_v.json'));
function ab(f,b64=true){const b=zlib.inflateSync(b64?Buffer.from(fs.readFileSync(f,'utf8').trim(),'base64'):fs.readFileSync(f));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
const packed=f=>ab('data/'+f,!f.endsWith('.bin'));const gb=packed(sc.files.ground.file),db=packed(sc.files.drive.file),road=packed('road_dem.bin');
const lanecut=JSON.parse(fs.readFileSync('data/lanecut.json'));   // v367: 車線の上にかぶる橋の升を外したあとの地面で計算する（ゲームと同じ順）
const ramps=fs.existsSync('data/ramps.json')?JSON.parse(fs.readFileSync('data/ramps.json')):null;
const s=fs.readFileSync('tools/app/app.js','utf8'),src=cut(s,'const GroundDrape = {','const BridgeKit = {')+cut(s,'const BridgeKit = {','window.__BK =');
const helper=cut(s,'const GroundPrep = {','async function loadAll(){');const hash=b=>crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
(async()=>{
const quay=fs.existsSync('data/quay_ground.json')?JSON.parse(fs.readFileSync('data/quay_ground.json')):null;
const f=new Function('quay','lanecut','sc','jrj','bridges','ramps','tunnels','gb','db','road','crypto','console',`return(async()=>{const location={search:''};let G;const Car={get G(){return G}},CityTun={T:tunnels};const bound=(x,a,b)=>Math.max(a,Math.min(b,x));const fetchPacked=async()=>road;function drainBootSteps(it){let q;do{q=it.next()}while(!q.done);return q.value;}
${cut(s,'function gradDecode(buf, nx, nz){','/* v30: 電線の線分')}${cut(s,'  function setGrid(meta, buf) {','  // v32: 升目 k の高さ')}
${cut(s,'  function laneCut(d, lv) {','\n')}
if(sc.ground.enc==="grad2")gradDecode(gb,sc.ground.nx,sc.ground.nz);if(sc.drive.enc==="grad2")gradDecode(db,sc.drive.nx,sc.drive.nz);if(sc.drive.enc==="gres")gresDecode(db,sc.drive.nx,sc.drive.nz,new Int16Array(gb,0,sc.ground.nx*sc.ground.nz),sc.ground.nx,sc.ground.nz);setGrid(sc.drive,db);laneCut(lanecut.d,lanecut);
${src}${helper}
await GroundDrape.load();BridgeKit.init(bridges);if(ramps)BridgeKit.addRamps(ramps);
const before=gb.slice(0);let t=performance.now();const fingerprint=await GroundPrep.fingerprint(sc.ground,gb,jrj),fpMS=performance.now()-t;
t=performance.now();BridgeKit.clampGround(sc.ground,gb,jrj);let ms=performance.now()-t;
const H0=new Int16Array(before,0,sc.ground.nx*sc.ground.nz),H1=new Int16Array(gb,0,H0.length),patch=[];
if(quay)for(let i=0;i+1<quay.d.length;i+=2)if(H1[quay.d[i]]>quay.d[i+1])H1[quay.d[i]]=quay.d[i+1];   // v417: 護岸の斜面から突き出る地面の点を下げる（rn/quay.py）
for(let k=0;k<H0.length;k++)if(H0[k]!==H1[k])patch.push([k,H1[k]]);
const stats=Object.fromEntries(["gcut","tcut","graise","uraise","ulow","ufill","ucap","ctcut","despike"].map(k=>[k,BridgeKit[k]]));
return {fingerprint,fpMS,ms,stats,bb:BridgeKit.bb||null,patch,before,after:gb,drive:db};})()`);
const r=await f(quay,lanecut,sc,jrj,bridges,ramps,tunnels,gb,db,road,crypto.webcrypto,console);assert(r.fingerprint);
const bytes=[];let prev=-1;for(const [k,v] of r.patch){let d=k-prev;while(d>=128){bytes.push((d&127)|128);d>>>=7;}bytes.push(d,v&255,(v>>8)&255);prev=k;}const p=Buffer.from(bytes);
const file=JSON.stringify({v:2,fingerprint:r.fingerprint,count:r.patch.length,patch:p.toString('base64'),stats:r.stats,bb:r.bb});
fs.writeFileSync('data/ground_clamp_v1.json',file);
const updated=s.replace(/file:"data\/ground_clamp_v1\.json", fileSHA:"[a-f0-9]{64}"/, 'file:"data/ground_clamp_v1.json", fileSHA:"'+hash(file)+'"');if(updated===s&&!s.includes('fileSHA:"'+hash(file)+'"'))throw Error('GroundPrep.fileSHA not found');fs.writeFileSync('tools/app/app.js',updated);
const out={count:r.patch.length,bytes:Buffer.byteLength(file),gzipBytes:zlib.gzipSync(file).length,sha:hash(file),fingerprint:r.fingerprint,fpMS:r.fpMS,clampMS:r.ms,groundBeforeSHA:hash(r.before),groundAfterSHA:hash(r.after),driveSHA:hash(r.drive),stats:r.stats};console.log(out);
})().catch(e=>{console.error(e);process.exitCode=1});
