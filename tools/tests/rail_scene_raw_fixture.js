const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),zlib=require('zlib'),THREE=require('../../vendor/three.r128.min.js');
const src=fs.readFileSync(process.argv[2]||'tools/app/app.js','utf8'),a=src.indexOf('const RailEnv = (() => {'),b=src.indexOf('/* v100:',a);
const scene=new THREE.Scene(),world=new THREE.Group();scene.add(world);
const JR={lines:JSON.parse(fs.readFileSync('data/jr.json')).lines.map(l=>({...l,n:l.p.length/3,hs:l.key==='shinkansen'})),trains:[]};
const C={THREE,scene,world,JR,S:{routes:JSON.parse(fs.readFileSync('data/routes.json'))},JX:{ready:false},location:{search:''},performance,console,window:{}};vm.createContext(C);vm.runInContext(src.slice(a,b)+'\nglobalThis.R=RailEnv;',C);const R=C.R;R.set();
const sc=JSON.parse(fs.readFileSync('data/scene.json')), files=new Map(), stats={};
function hits(c,q){
 let hit=0, checked=0;const p=(i)=>[0,1,2].map(k=>c.origin[k]+q[i+k]*c.scale);
 for(let i=0;i<q.length;i+=9){const a=p(i),b=p(i+3),d=p(i+6);if(a.every((v,k)=>v===b[k])||a.every((v,k)=>v===d[k])||b.every((v,k)=>v===d[k]))continue;checked++;
  if(R.triWide(...a,...b,...d)>=0)hit++;
 }return [hit,checked];
}
for(const c of sc.chunks){if(!c.file.endsWith('@-1_-1')&&!c.file.endsWith('@-1_0')&&!c.file.endsWith('@0_-1')&&!c.file.endsWith('@0_0'))continue;
 if(!['frn','brail','skirt','cutface','bldg'].includes(c.layer))continue;
 const key=c.file;if(!files.has(key)){const f=sc.files[key].file;const b=zlib.inflateSync(Buffer.from(fs.readFileSync('data/'+f,'utf8').trim(),'base64'));files.set(key,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
 const q=new Int16Array(files.get(key),c.pos,c.count*3).slice(),st=stats[c.layer]??={chunks:0,tri:0,before:0,after:0};const [n,k]=hits(c,q);R.cutQ(c,q);const [m]=hits(c,q);st.chunks++;st.tri+=k;st.before+=n;st.after+=m;
}
console.log(JSON.stringify(stats,null,2));
assert(Object.values(stats).length === 5, 'expected all five scenery categories');
assert.equal(Object.values(stats).reduce((sum,s)=>sum+s.after,0),0,'clearance intersections remain');
