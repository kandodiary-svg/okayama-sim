// 画面に描く路面（PLATEAU の道路の三角形を app の GroundDrape で置き直した物）を、そのまま Float32（x,y,z）で書き出す。road_ground_fit.py が縁の高さに使う
// 使い方: node tools/pipeline/road_drape.cjs 出力.f32
const fs=require('fs'),zlib=require('zlib'),path=require('path'),R=path.resolve(__dirname,'../..')+'/',D=f=>R+'data/'+f;
const s=fs.readFileSync(R+'tools/app/app.js','utf8'); const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return s.slice(i,j)};
const sc=JSON.parse(fs.readFileSync(D('scene.json'))),bridges=JSON.parse(fs.readFileSync(D('bridges.json'))),clr=JSON.parse(fs.readFileSync(D('clear.json'))).chunks,jrj=JSON.parse(fs.readFileSync(D('jr.json'))),tunnels=JSON.parse(fs.readFileSync(D('tunnels_v.json')));
const ab=(f,b64=true)=>{const b=zlib.inflateSync(b64?Buffer.from(fs.readFileSync(D(f),'utf8').trim(),'base64'):fs.readFileSync(D(f)));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}; const packed=f=>ab(f,!f.endsWith('.bin'));
const gb=packed(sc.files.ground.file),db=packed(sc.files.drive.file),road=packed('road_dem.bin');
(async()=>{const f=new Function('sc','jrj','bridges','tunnels','gb','db','road','console',`return(async()=>{const location={search:''};let G;const S={scene:sc};const C={h:0};const CityTun={T:tunnels};const bound=(x,a,b)=>Math.max(a,Math.min(b,x));const fetchPacked=async()=>road;function hbAt(){return 0}
${cut('function drainBootSteps(','\n')}
${cut('function gradDecode(buf, nx, nz){','/* v30: 電線の線分')}${cut('  function setGrid(meta, buf) {','  // v32: 升目 k の高さ')}
gradDecode(gb,sc.ground.nx,sc.ground.nz);gresDecode(db,sc.drive.nx,sc.drive.nz,new Int16Array(gb,0,sc.ground.nx*sc.ground.nz),sc.ground.nx,sc.ground.nz);
${cut('  function hk(k, yref) {','  // v41.8: addBlock で足した壁を外す')}
const Car={get G(){return G},hAt,kindAt,inG};setGrid(sc.drive,db);
${cut('const GroundDrape = {','const BridgeKit = {')}${cut('const BridgeKit = {','window.__BK =')}
await GroundDrape.load();BridgeKit.init(bridges);return {GroundDrape,BridgeKit,Car};})()`);
const A=await f(sc,jrj,bridges,tunnels,gb,db,road,console); const out=[],idx=[]; let tot=0;
for(const [fk,fl] of Object.entries(sc.files)){ if(!fk.startsWith('road@'))continue; const buf=packed(fl.file);
 for(const c of sc.chunks){ if(c.file!==fk||c.layer!=='road'||c.mat==='color')continue; const q=new Int16Array(buf,c.pos,c.count*3).slice(); for(const k of clr[fk+':'+c.pos]||[]){const b=k*9;if(b+8<q.length)for(let i=3;i<9;i++)q[b+i]=q[b+i%3];}
  const r=A.GroundDrape.apply(c,q); const a=new Float32Array(c.count*3); for(let i=0;i<a.length;i+=3){a[i]=c.origin[0]+r[i]*c.scale;a[i+1]=c.origin[1]+r[i+1]*c.scale;a[i+2]=c.origin[2]+r[i+2]*c.scale;} idx.push([c.mat,c.count]); out.push(Buffer.from(a.buffer)); tot+=c.count; } }
fs.writeFileSync(process.argv[2],Buffer.concat(out)); fs.writeFileSync(process.argv[2]+'.json',JSON.stringify(idx)); console.log('drape',tot);
})().catch(e=>{console.error(e);process.exit(1)});
