/* Run from repository root: node tools/tests/jr_west_network.test.cjs */
const fs=require("node:fs"), assert=require("node:assert/strict"),vm=require("node:vm"),path=require("node:path");
const root=process.argv[2]||".", p=path.join(root,"data/jr_west");
const modSource=fs.readFileSync(process.argv[3]||path.join(root,"tools/app/app.js"),"utf8").split("const JRWest = (() => {")[1].split("/* ---------------- v35:")[0];
const fake={Group:class{},MeshLambertMaterial:class{}};
const I=JSON.parse(fs.readFileSync(path.join(p,"index.json")));
const c={THREE:fake,scene:{add(){}},dataIn:()=>false,Car:{},VEHICLES:{jr_u227_2:{vmax:120,len:40}},getJSON:async n=>JSON.parse(fs.readFileSync(path.join(p,n.split("/").at(-1))))};
vm.createContext(c);
vm.runInContext("globalThis.j=(()=>{"+modSource.replace(/return \{addMenu,clearSelection,addParams,selection,prepare,mount,tick,reset,defaultVehicle\};/,"return {graph,path,routeTrack,getIndex};"),c);
(async()=>{
 let combos=0;
 await c.j.getIndex();
 assert.equal(I.lines.length,49);
 for(const L of I.lines){
  const g=await c.j.graph(String(L.id)), groups=new Map();let sample=0;
  assert(g.p.length>=10);
  for(const [name,ns] of g.stations){assert(ns.every(n=>g.adj[n].length>0),L.name+" "+name);}
  for(const [a,gs] of L.stations) for(const q of gs){
   if(!groups.has(q))groups.set(q,a);else if(a!==groups.get(q)){
    for(const [f,t] of [[a,groups.get(q)],[groups.get(q),a]]){
     const v=c.j.path(g,{a:f,b:t});assert(v?.length>=2,L.name+" "+f+" "+t);
     for(let k=1;k<v.length;k++)assert(g.adj[v[k-1]].some(([n])=>n===v[k]));
     if(sample++<6){
     const run=c.j.routeTrack(g,v,f,t,"jr_u227_2",false);assert(run,L.name+" "+f+" "+t);
     assert.equal(run.stops[0].name,f);assert.equal(run.stops.at(-1).name,t);assert(run.stops.every((s,i)=>!i||s.arc>run.stops[i-1].arc));}
     combos++;
    }
   }
  }
  if(L.source==="山陽線")for(const b of ["広島","神戸","下関"]){
   const a="岡山",v=c.j.path(g,{a,b}),r=c.j.routeTrack(g,v,a,b,"jr_u227_2",false);
   assert(r.stops.length>=25);console.log(a,b,r.stops.length,Math.round(r.physical.at(-1)/1000)+"km");
  }
  if(L.source==="大阪環状線"){
   for(const rev of [false,true]){
    const a="大阪",gpath=c.j.path(g,{a,b:"福島",loop:true},rev);assert(gpath?.length>20);
    const r=c.j.routeTrack(g,gpath,a,a,"jr_u227_2",rev);assert.equal(r?.stops.length,20,r?.stops.map(x=>x.name).join(" "));
   }
  }
 }
 assert(combos>2200);
 console.log(I.lines.length+" named lines, "+combos+" routed station checks");
})().catch(e=>{console.error(e);process.exitCode=1;});
