// Run from repository root. Raw drive grid and source boarding logic; WCol/bridges/station interiors are mocked. This is not a full gameplay test.
const fs=require("fs"),vm=require("vm"),zlib=require("zlib"),assert=require("assert/strict"),THREE=require('../../vendor/three.r128.min.js');
const src=fs.readFileSync('tools/app/app.js','utf8'),R=JSON.parse(fs.readFileSync('data/routes.json','utf8')),base=JSON.parse(fs.readFileSync('data/bus.json','utf8')),B=[{...base,key:'ryobi_saidaiji'},...JSON.parse(fs.readFileSync('data/bus_routes.json','utf8')).routes],sc=JSON.parse(fs.readFileSync('data/scene.json','utf8')),sig=JSON.parse(fs.readFileSync('data/signals.json','utf8'));
const ab=f=>{const b=zlib.inflateSync(Buffer.from(fs.readFileSync(f,'utf8').trim(),'base64'));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
const gb=ab('data/geo_ground.txt'),db=ab('data/geo_drive.txt'),cut=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,[a,b]);return src.slice(i,j)};
// The station signal plates use a canvas. Only their world positions matter here.
const document={createElement(tag){assert.equal(tag,"canvas");return {getContext(kind){assert.equal(kind,"2d");return {fillRect(){},fillText(){}}}}}};
const ctx=vm.createContext({document,THREE,console,R,B,sc,sig,gb,db,location:{search:""}});
{const f=fs.readFileSync('tools/app/fast.js','utf8'),i=f.indexOf('class NumTab {'),j=f.indexOf('\n}',i)+2;assert(i>=0&&j>i);vm.runInContext(f.slice(i,j),ctx);}   // 升の表（Map の代わり）
vm.runInContext(fs.readFileSync('tools/app/bustt.js','utf8'),ctx);   // BusPlaza（駅前広場ののりば）
vm.runInContext(`
const PathPool={take:n=>new Float64Array(n)},S={scene:sc}, C={h:3},BridgeKit={B:[],hit:()=>false},Traffic={ready:false},FgStreet={ok:false},GroundDrape={F:new Map(),fitAt:()=>NaN},world={add(){}},buildSignalLamps=()=>{},lampOff=new THREE.Color(0);
let G;const bound=(x,a,b)=>Math.max(a,Math.min(b,x)); 
`+cut('function gradDecode(buf, nx, nz){','/* v30: 電線の線分')+cut('function mkPath(track){','function roadTurnPath(')+cut('function smoothBusPath(D){','/* 車体の配置（連接車・単車とも）')+cut('  function setGrid(meta, buf) {','  // ---- 車体 ----')+cut('  function pedestrianSurface(x,z){','  const car = new THREE.Group();')+
`
const Car={hAt,inG,blocked,pedestrianSurface,kindAt,deck:hAt};
function deck(x,z,h){return busCurbAt(x,z,h)??hAt(x,z,h)}
function usable(x,z,y){return busCurbAt(x,z,y)!==null||inG(x,z)&&pedestrianSurface(x,z)!==9&&!blocked(x,z,y)}
const Bus={data:{}},WCol={depth:()=>0}, R_BODY=.23, AEROSTAR_DOORS=[{z:4.60},{z:-.12}];
`+cut('  function busCurbAt(x,z,y){','  function deck(x,z,y){')+cut('  function landing(x,z){','  /* ================= 内装を作る道具')+cut('function buildSignals(list, routes){','function buildSignalLamps(')+
`
const StopTops={at:()=>null},Station={},platformAt=()=>null;
gradDecode(gb,sc.ground.nx,sc.ground.nz);gresDecode(db,sc.drive.nx,sc.drive.nz,new Int16Array(gb,0,sc.ground.nx*sc.ground.nz),sc.ground.nx,sc.ground.nz);setGrid(sc.drive,db);
buildSignals(sig,R);fixTramSignals(R);
let results=[];
for(const b of B){smoothBusPath(b);const p=mkPath(b.path),l={kind:"bus",path:p,signals:b.signals||[]};
 for(let i=0;i<b.stops.length;i++){const s=b.stops[i],orig=s.arc;const e=busBoardPoint(l,s,i?b.stops[i-1].arc+8:Math.max(0,s.arc-8),i<b.stops.length-1?b.stops[i+1].arc-8:s.arc+4); const q=pathPt(p,s.arc),t=pathTan(p,s.arc);const side=e?(e.x-q.x)*t.z-(e.z-q.z)*t.x:NaN;
 const bp=busWheelPose(p,s.arc), {x:cx,y:cy,z:cz,fx,fz}=bp;
 const doorZ=-.12;const xp=cx+fz*1.645+fx*doorZ,zp=cz-fx*1.645+fz*doorZ,yp=deck(xp,zp,cy+.36);
 results.push({kind:"bus",key:b.key,stop:s.name,entry:!!e,entrySide:side,doorToGround:Math.abs(cy+.36-yp),doorUsable:usable(xp,zp,yp),shift:s.arc-orig,poleGap:e?Math.hypot(e.x-xp,e.z-zp):null});
 }}
for(const k of ["higashi","higashi_r","seiki","seiki_r"]){const r=R[k],p=mkPath(r.track),l={kind:"tram",path:p};for(const s of r.stops){const e=stopPoint(l,s);results.push({kind:"tram",key:k,stop:s.name,entry:!!e});}}
globalThis.results=results;globalThis.corrected=R; 
`,ctx);
const all=ctx.results,b=all.filter(x=>x.kind==="bus"),t=all.filter(x=>x.kind==="tram");
assert.equal(b.length,134);assert.equal(t.length,38);
assert.equal(b.filter(x=>!x.entry||!x.doorUsable||x.doorToGround>.5).length,0);
assert.equal(t.filter(x=>!x.entry).length,0);
console.log({busStops:b.length,tramEntries:t.length,maxBusShift:Math.max(...b.map(x=>Math.abs(x.shift)))});
