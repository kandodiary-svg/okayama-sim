// node rail_guard_test.js [tools/app/app.js] [data/routes.json]
const assert=require('node:assert/strict'), fs=require('fs'), vm=require('vm');
const source=fs.readFileSync(process.argv[2]||'tools/app/app.js','utf8');
const begin=source.indexOf('const RailGuard=(()=>{'),end=source.indexOf('function railPlayer()',begin);
assert(begin>=0&&end>begin);
const context={Math,Map,Set,WeakMap,performance,console};
vm.createContext(context);
vm.runInContext(source.slice(begin,end)+'\n globalThis.G=RailGuard;',context);
const G=context.G;
function path(points){
  const s=[0];for(let i=1;i<points.length;i++)s.push(s[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][2]-points[i-1][2]));
  return {points,s,len:s.at(-1)};
}
function pt(p,s,o){
  let a=0,b=p.s.length-1;if(s<=0)b=1;else if(s>=p.len)a=b-1;else{while(b-a>1){const m=(a+b)>>1;if(p.s[m]<=s)a=m;else b=m;}}
  const t=(s-p.s[a])/(p.s[b]-p.s[a]||1),P=p.points[a],Q=p.points[b];return o.set(P[0]+(Q[0]-P[0])*t,P[1]+(Q[1]-P[1])*t,P[2]+(Q[2]-P[2])*t);
}
const line=path([[0,0,0],[20000,0,0]]), parallel=path([[0,0,4],[20000,0,4]]),cross=path([[1000,0,-1000],[1000,0,1000]]),over=path([[1000,6,-1000],[1000,6,1000]]);
const rec=(owner,p,front,len,half=1.48,dir=1,group='test')=>G.record(owner,group,p,front,len,half,dir,pt);
function put(r){assert(G.vacant(r),'invalid spawn');G.put(r);return r}
function move(r,ds){const n=G.advance(r,ds);r={...r,front:r.front+r.dir*n};assert(G.vacant(r),'overlap after moving');G.put(r);return [r,n];}
function clear(){G.sync('test',[]);G.sync('other',[]);}
for(const [label,len,half] of [['tram',18,1.25],['commuter',100,1.48],['shinkansen',410,1.69]]){
 let a=put(rec({},line,800,len,half)), b=put(rec({},line,1800,len,half));
 // even a single oversized physics step cannot tunnel through an already occupied train.
 let d;[a,d]=move(a,1500);assert(d<1000-len);assert(d>0);
 assert(!G.vacant(rec({},line,b.front+len/2,len,half)),label+' overlapping departure');
 assert(G.vacant(rec({},parallel,b.front,len,half)),label+' parallel track must be usable');
 clear();
 a=put(rec({},line,800,len,half)); b=put(rec({},line,2000,len,half,-1));[a,d]=move(a,1800);assert(d<1200);[b,d]=move(b,1500);assert(d<1200);
 clear();
 console.log(label,'rear-end / head-on / spawning / parallel PASS');
}
let a=put(rec({},line,1050,100)),b=put(rec({},cross,800,100));let d;[b,d]=move(b,500);assert(d<200);const c=put(rec({},over,800,100));assert.equal(move(c,500)[1],500);clear();console.log('junction crossing blocked; grade separation allowed');
// Train moving through curve with unrelated route IDs (not only identical path objects).
const curve=path([[0,0,0],[10,0,0],[20,0,8],[40,0,20],[100,0,20]]), branch=path([[20,0,-50],[20,0,8],[40,0,20],[100,0,20]]);
a=put(rec({},curve,45,18,1.25));b=put(rec({},branch,30,18,1.25));assert(move(b,80)[1]<80);clear();
// Current rather than previous-frame occupancy: two trains' movement in sequence.
a=put(rec({},line,1000,100));b=put(rec({},cross,600,100));
[a,d]=move(a,200);[b,d]=move(b,500);assert(d>250);clear();
console.log('curves, merging paths and live updates PASS');
const routeFile=process.argv[3]||'data/routes.json';
if(fs.existsSync(routeFile)){
 const D=JSON.parse(fs.readFileSync(routeFile)), keys=['higashi','seiki','higashi_r','seiki_r'], paths=keys.map(k=>path(D[k].track));
 let tries=0, accepted=0,rejected=0,steps=0;
 for(let trial=0;trial<24;trial++){
  const active=[];
  for(let i=0;i<4;i++)for(let k=0;k<5;k++){
   const p=paths[i],s=(k+trial/24)*Math.max(1,p.len-40)/5+20;
   const r=rec({},p,s,18,1.25);tries++;
   if(G.vacant(r)){G.put(r);active.push(r);accepted++;}else rejected++;
  }
  for(let k=0;k<60;k++)for(let i=0;i<active.length;i++){
   const r=active[i],ds=Math.min(25,Math.max(0,r.path.len-r.front));
   if(ds<=0)continue;
   active[i]=move(r,ds)[0];steps++;
  }
  clear();
 }
 assert(rejected>0,'expected real shared-track spawn conflicts');
 console.log('岡電実経路', {tries,accepted,rejected,steps});
}
console.log('ALL PASS');
const jf=process.argv[4]||'data/jr.json';
if(fs.existsSync(jf)){
 const data=JSON.parse(fs.readFileSync(jf));
 for(const L of data.lines){
   const points=[];for(let i=0;i<L.p.length;i+=3)points.push(L.p.slice(i,i+3));
   const p=path(points),len=L.key==='shinkansen'?410:100,half=L.key==='shinkansen'?1.69:1.48;
   const center=p.s[Math.max(0,Math.min(points.length-1,Math.floor(L.stop/2)))]||p.len/2;
   for(let k=0;k<10;k++){
     const m=Math.max(1500,Math.min(p.len-1500,center+(k-5)*200));
     let a=put(rec({},p,m-600,len,half)),b=put(rec({},p,m+600,len,half));
     const rs=move(a,1700);assert(rs[1]<1200-len);clear();
     a=put(rec({},p,m-500,len,half));b=put(rec({},p,m+500,len,half,-1));
     assert(move(a,2000)[1]<1000);assert(move(b,2000)[1]<1000);clear();
   }
   console.log('実JR経路',L.key,L.ti,'20 cases PASS');
 }
}
