// 徒歩で電車・バス・車に挟まって動けなくならないか（tools/app/walkfree.js を、小さな作り物の世界で確かめる）
// 使い方: node tools/tests/walk_pinned_test.js
const fs=require("fs"),path=require("path"),assert=require("assert"),vm=require("vm");
const src=fs.readFileSync(path.join(__dirname,"../app/walkfree.js"),"utf8"), WalkFree=vm.runInThisContext("("+src.slice(src.indexOf("function WalkFree"))+")");
const app=fs.readFileSync(path.join(__dirname,"../app/app.js"),"utf8"), i=app.indexOf("const Obs = (()=>{"), Obs=vm.runInThisContext(app.slice(i,app.indexOf("})();",i)+5).replace("const Obs = ","")); 
const R=0.23, said=[];
// 世界: 原点のまわり。wall(x,z) が true の所は壁。乗り物は z 軸に平行な箱
function world(wall){
  const W={x:0,y:0,z:0,lx:0,lz:0,vx:0,vz:0,car:null,seat:null,onStep:false,want:false}, services=[], own={ped:true}; let F;
  const usable=(x,z)=>!wall(x,z), toLocal=(c,x,y,z)=>({x:x-c.cx,y,z:z-c.cz}), inDoor=(c,lx,lz,m)=>c.doors.find(d=>Math.sign(lx)===d.side&&Math.abs(lz-d.z)<d.w/2-m)||null, doorOpen=(c)=>c.line.doors;
  const vehicleAt=(x,z)=>{ if(F.st.noVeh) return null; for(const l of F.lines()) for(const c of l.cars){ const p=toLocal(c,x,0,z); if(Math.abs(p.x)<=c.hw+0.18&&p.z<=F.zHi(c)&&p.z>=-F.zLo(c)) return {block:true}; } return null; };
  const ground=(x,z)=>{ if(!usable(x,z)) return NaN; for(const [a,b] of [[R,0],[-R,0],[0,R],[0,-R]]) if(!usable(x+a,z+b)&&(a*(x-W.x)+b*(z-W.z)>1e-7||usable(W.x+a,W.z+b))) return NaN; return 0; };
  const outStep=(x,z)=>{ const v=vehicleAt(x,z); if(v&&!F.easing(x,z)) return -1; const y=ground(x,z); if(y!==y||!F.st.noVeh&&F.obsStops(x,z,y)) return -1; const m=Math.hypot(x-W.x,z-W.z); W.x=x; W.z=z; W.y=y; return m; };
  const stand=(x,z)=>usable(x,z)&&[[R,0],[-R,0],[0,R],[0,-R]].every(([a,b])=>usable(x+a,z+b))?0:null;
  F=WalkFree({W,services,own,R_BODY:R,R_IN:0.18,Obs,toLocal,inDoor,doorOpen,trainDist:(l,x,z)=>Math.hypot(l.cars[0].cx-x,l.cars[0].cz-z),toast:t=>said.push(t),vehicleAt,ground,deck:()=>0,outStep,stepInside:()=>false,stand,wide:()=>false,indoor:()=>false,onRoad:()=>false,onRail:()=>false});
  const body=(cx,cz,len=10.5,hw=1.245)=>{ const l={doors:0,v:0,model:{visible:true,userData:{}},cars:[]}, c={line:l,hw,wx:hw-0.08,len,gangMin:false,gangMax:false,gangExt:0,doors:[],blocks:[],floor:()=>0.36,cx,cz,obj:{matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,cx,0,cz,1]}}}; l.cars.push(c); services.push(l); return l; };
  const walk=(a,s)=>{ W.want=true; for(let t=0;t<s;t+=0.05){ F.before(0.05); const dx=Math.sin(a)*0.07, dz=Math.cos(a)*0.07; if(outStep(W.x+dx,W.z+dz)<0) if(outStep(W.x+dx,W.z)<0) outStep(W.x,W.z+dz); F.after(0.05); } W.want=false; };
  const wait=s=>{ for(let t=0;t<s;t+=0.05){ F.before(0.05); F.after(0.05); } };
  return {W,F,services,own,body,walk,wait,outStep};
}
const none=()=>false; Obs.clear();
{ // 横からかぶさったバス: 立っているだけで車体の外へよける
  const w=world(none); w.body(-1.0,0); assert(w.F.bodyDepth(0,0,0)>0.3); w.wait(1); assert(w.F.bodyDepth(w.W.x,w.W.z,0)===0,"bus side"); assert(Math.hypot(w.W.x,w.W.z)<0.6); assert(w.F.st.stat.out===0); }
{ // 重なったままでも、外へは歩け、中へは歩けない
  const w=world(none); w.body(-1.0,0); assert(w.outStep(0.07,0)>0,"away"); w.W.x=w.W.z=0; assert(w.outStep(-0.07,0)===-1,"into"); }
{ // 壁とバスの間（すき間 0.1m、両端も壁）: 近くの空いた所へ出す。壁は越えない
  const w=world((x,z)=>x>0.3||x>-1.5&&Math.abs(z)>4&&Math.abs(z)<4.5&&x>-0.2); w.body(-1.0,0,7); w.wait(4); assert(w.F.bodyDepth(w.W.x,w.W.z,0)<=0.03,"squeezed"); assert(w.W.x<0.3); assert(w.F.canLeave(),"can leave"); }
{ // 壁に向かって歩き続けるだけ・立っているだけでは何も起きない
  const w=world(x=>x>0.6); w.walk(Math.PI/2,8); assert(w.F.st.stat.out===0,"wall"); assert(w.W.x<=0.6-R+1e-6); w.wait(10); assert(w.F.st.stat.out===0,"idle"); }
{ // 車に囲まれた: 歩こうとした時だけ外へ
  const w=world(none), car={type:{l:4,w:1.7},v:0,dx:0,dz:1}; Obs.clear(); for(let i=0;i<14;i++) Obs.add(Math.sin(i/14*6.283)*2.1,Math.cos(i/14*6.283)*2.1,1.0,car,0); w.wait(5); assert(w.F.st.stat.out===0,"ring idle"); w.walk(1,4); assert(w.F.st.stat.out===1,"ring"); assert(Math.hypot(w.W.x,w.W.z)>2.5); Obs.clear(); }
{ // 近づく列車の前の、車のための見えない印（danger）では止まらない。止まっている車には入れない
  const w=world(none); Obs.clear(); Obs.add(0,0,3,{danger:true},0); assert(w.outStep(0.07,0)>0,"danger"); Obs.clear(); Obs.add(1.2,0,1,{type:{},v:0},0); w.W.x=w.W.z=0; assert(w.outStep(0.07,0)===-1,"car"); Obs.clear(); }
console.log("walk_pinned_test: PASS");
