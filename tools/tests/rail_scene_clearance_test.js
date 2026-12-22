const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const THREE=require('../../vendor/three.r128.min.js');
const src=fs.readFileSync('tools/app/app.js','utf8'),a=src.indexOf('const RailEnv = (() => {'),b=src.indexOf('/* v100:',a);
const scene=new THREE.Scene(), world=new THREE.Group();scene.add(world);
const JR={lines:[],trains:[]},S={routes:{}};
const C={THREE,scene,world,JR,S,JX:{ready:false},location:{search:''},window:{__playReady:true},performance,console,GeoMem:{ensure(){}},liteDropOne(){}};
vm.createContext(C);
vm.runInContext(src.slice(a,b)+'\nglobalThis.R=RailEnv;',C);
const R=C.R;
function line(pts,hs=false,el=false){return {key:hs?'shinkansen':'sanyo',hs,ti:0,n:pts.length,p:pts.flat(),el:pts.map(()=>el?1:0)}}
JR.lines=[line([[0,10,0],[1.4,10,0],[2.8,10,0],[12,10,0]],true,true),line([[0,0,30],[12,0,30]])];
R.set();
assert(R.post(1,3.2,0,10.1,.15,true),'pole pierces elevated deck outside vehicle envelope');
assert(!R.post(1,3.2,0,9.5,.15,true),'pole wholly below deck top should not disappear');
assert(!R.post(1,3.2,0,10.1,.15,false),'rail-specific support outside clearance remains');
assert(!R.post(1,4.2,0,10.1,.15,true),'pole outside deck stays');
assert(R.triWide(1.18,10.6,0,1.21,10.7,0,1.23,10.6,.02)>=0,'gap between old samples');
assert(R.triWide(11.9,10.6,0,11.95,10.7,0,12,10.6,.02)>=0,'endpoint');
assert(R.triWide(4,10.4,1.6,4,11.1,1.6,5,10.4,1.6)>=0,'low wall is not platform floor');
assert(R.triWide(4,11.05,1.6,5,11.05,1.6,4,11.05,2)<0,'level platform outside running envelope');
function box(x,y,z,dx,dy,dz){const m=new THREE.Mesh(new THREE.BoxGeometry(dx,dy,dz));m.position.set(x,y,z);m.name='edgewall';world.add(m);return m}
const wall=box(5,10.75,1.65,3,1.0,.06);
R.now(wall);
const I=wall.geometry.index;assert(Array.from(I.array).every((v,i,A)=>i%3===0||v===A[i-i%3]),'remove entire local wall, not just triangles');
const pole=box(5,5.1,3.2,.1,10.2,.1);pole.name='frn';
R.now(pole);assert(Array.from(pole.geometry.index.array).every((v,i,A)=>i%3===0||v===A[i-i%3]),'fallback pole disappears as whole');
const safe=box(5,5.1,8,.1,10.2,.1);safe.name='frn';R.now(safe);assert(safe.geometry.index.array.some((v,i,A)=>i%3!==0&&v!==A[i-i%3]));
const g=new THREE.BoxGeometry(.3,2,.3), inst1=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial(),1), inst2=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial(),1);
for(const m of [inst1,inst2]){m.userData.rstatic=true;m.setMatrixAt(0,new THREE.Matrix4().makeTranslation(5,11.2,0));world.add(m);R.now(m);const mat=new THREE.Matrix4();m.getMatrixAt(0,mat);assert.equal(mat.elements[0],0,'each instanced mesh processed despite shared geometry');}
const wires=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([5,11,0,5,11,4, 5,20,0,5,20,4],3)),new THREE.LineBasicMaterial());wires.name='pwires';world.add(wires);R.now(wires);assert.deepEqual(Array.from(wires.geometry.attributes.position.array),[5,11,0,5,11,0,5,20,0,5,20,4]);
console.log('PASS: elevated slab, clear below, lateral clearance, endpoints, low wall, complete objects, shared instances, wires.');
// Actual raw route coordinates: independent probes at fractional distances.
const j=JSON.parse(fs.readFileSync('data/jr.json')),rt=JSON.parse(fs.readFileSync('data/routes.json'));S.routes=rt;JR.lines=j.lines.map(l=>({...l,n:l.p.length/3,hs:l.key==='shinkansen'}));R.set();
let checked=0,miss=0;
for(const L of JR.lines) for(let i=0;i<L.n-1;i+=29){if(L.tun&&(L.tun[i]||L.tun[i+1]))continue;const a=L.p.slice(i*3,i*3+3),b=L.p.slice(i*3+3,i*3+6);if(Math.hypot(b[0]-a[0],b[2]-a[2])<.01)continue;for(const f of [.1,.35,.65,.9]){const x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f+1,z=a[2]+(b[2]-a[2])*f;checked++;if(R.triWide(x,y,z,x+.01,y+.01,z,x,y,z+.01)<0)miss++;}}
assert.equal(miss,0);console.log('PASS: actual JR track probes',checked,'across',JR.lines.length,'raw track arrays (tunnels excluded; not a scenery census)');
