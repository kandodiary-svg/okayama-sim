/* 車のナビに、選んだ道のとおりに走る車を乗せて試す（画面なし）: node tools/tests/nav_drive_test.cjs i/n（4 つ並べて 1 分ほど）
   re = 道のとおりに走っているのに「新しいルート」と言った回数、af = 着いた後に案内が続いた回数、noend = 着いたと言わなかった回数 */
const { load } = require("./nav_lib.cjs");const A=load(),N=A.Nav,R=A.NavRoad,X=R.X,box=A.box;
const els={};const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(k==="createImageData"?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):()=>({width:10})),set:(t,k,v)=>{t[k]=v;return true;}});
function El(id){return{id,textContent:"",innerHTML:"",style:{setProperty(){},},dataset:{},className:"",value:"",width:500,height:500,clientWidth:250,firstChild:null,_c:new Set(),get classList(){const c=this._c;return{add:(...a)=>a.forEach(x=>c.add(x)),remove:(...a)=>a.forEach(x=>c.delete(x)),toggle:(x,f)=>{f===undefined?(c.has(x)?c.delete(x):c.add(x)):f?c.add(x):c.delete(x);},contains:x=>c.has(x)};},addEventListener(){},appendChild(){},insertBefore(){},setAttribute(){},querySelectorAll:()=>[],querySelector:()=>null,getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:10,height:10,bottom:10}),focus(){},blur(){},closest:()=>null};}
box.document.getElementById=(i)=>els[i]=els[i]||El(i);box.document.createElement=(t)=>El(t);box.document.head=El("head");box.document.body=El("body");box.document.querySelectorAll=()=>[];box.document.documentElement=El("html");
const noop=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:noop,apply:()=>noop,construct:()=>noop,set:()=>true});
for(const k of ["BufferGeometry","Float32BufferAttribute","MeshBasicMaterial","InstancedMesh","Mesh","Group","CylinderGeometry","RingGeometry","PlaneGeometry"])box.THREE[k]=noop;box.THREE.Matrix4=undefined;
box.vm=0;box.scene=noop;box.Snd={blip(){}};box.canvasTex=()=>noop;box.Loc={last:{road:""},at:()=>null};box.Car.hAt=()=>0;
box.Nav.Arrows&&0;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function run(from,yaw,to,opt={}){const S=box.S,C=box.Car.C;S.t+=100;C.x=from[0];C.z=from[1];C.yaw=yaw;C.v=0;N.OPT.line=false;N.clear();const log=[];const sp=N.Voice.say;
 const say0=N.Voice.say;N.st.said="";N.setTarget({x:to[0],z:to[1],name:opt.name||"目的地"},"user");let last="",lastAct="",d=null,L=null,Sx=null,prevR=null;let t0=S.t,odo=0;
 const eta0={};
 for(let it=0;it<20000;it++){const dt=0.1;S.t+=dt;N.tick(dt+1e-6);const r=N.route;if(r&&!eta0.t)eta0.t=N.remTime(),eta0.L=r.total;
  if(N.st.said!==last){last=N.st.said;log.push([Math.round(S.t-t0)+"s",Math.round(odo)+"m","🔊"+last]);}
  const act=(els["navb-dist"]||{}).textContent,a2=(els["navb-act"]||{}).textContent+"|"+(els["navb-road"]||{}).textContent;if(a2!==lastAct&&!opt.quiet){lastAct=a2;log.push([Math.round(S.t-t0)+"s",Math.round(odo)+"m","  ["+act+"] "+a2+" lanes:"+(N.st.R&&N.st.R.man[N.st.mi]&&N.st.R.man[N.st.mi].lanes?N.st.R.man[N.st.mi].lanes.map(q=>q.d+(q.ok?"*":"")).join(","):"-")]);}
  if(!N.target){log.push(["END",Math.round(S.t-t0)+"s"]);break;}
  if(!r)continue;
  if(!L){// follow original path edges geometry (true road), left offset
   L=[];r.path.forEach((i)=>{let g=X.geo[i>>1];if(i&1)g=g.slice().reverse();const off=(X.fl[i]&1)?Math.min(2.5,X.wid[i]/4):0;for(let q=0;q<g.length;q++){const p0=g[Math.max(0,q-1)],p1=g[Math.min(g.length-1,q+1)],l=Math.hypot(p1[0]-p0[0],p1[1]-p0[1])||1;L.push([g[q][0]+(p1[1]-p0[1])/l*off,g[q][1]-(p1[0]-p0[0])/l*off]);}});if(opt.line){L=[];for(let q=0;q<r.total;q+=2)L.push(r.ptAt(q));}
   Sx=[0];for(let k=1;k<L.length;k++)Sx.push(Sx[k-1]+Math.hypot(L[k][0]-L[k-1][0],L[k][1]-L[k-1][1]));d=opt.line?0:r.sol.start.s;}
  const v=opt.v||11;d+=v*dt;odo+=v*dt;const pt=(q)=>{let k=1;while(k<Sx.length-1&&Sx[k]<q)k++;const l=Sx[k]-Sx[k-1]||1,u=Math.max(0,Math.min(1,(q-Sx[k-1])/l));return[L[k-1][0]+(L[k][0]-L[k-1][0])*u,L[k-1][1]+(L[k][1]-L[k-1][1])*u];};
  let p=pt(d),q=pt(d+3),o=pt(d-1);if(opt.miss&&odo>opt.miss){// go straight
    p=[C.x+Math.sin(C.yaw)*v*dt,C.z+Math.cos(C.yaw)*v*dt];q=[p[0]+Math.sin(C.yaw),p[1]+Math.cos(C.yaw)];o=[C.x,C.z];if(odo>opt.miss+300)break;}
  C.x=p[0];C.z=p[1];C.yaw=Math.atan2(q[0]-o[0],q[1]-o[1]);C.v=v;if(d>Sx[Sx.length-1]+30&&!opt.miss){log.push(["past end",N.st.state]);C.v=0;d=Sx[Sx.length-1];if(it>19000)break;opt._e=(opt._e||0)+1;if(opt._e>80)break;}
 }
 return{log,eta0,plans:N.st.nPlan};}
const P=A.poi.p;const [i,n]=(process.argv[2]||"0/1").split("/").map(Number);let seed=4242;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};let c=0,re=0,af=0,noend=0,near2=0;const ex=[];const t0=Date.now();
for(let t=0;t<400&&Date.now()-t0<50000;t++){const a=P[Math.floor(rnd()*P.length)],b=P[Math.floor(rnd()*P.length)],y=rnd()*6.28;if(t%n!==i)continue;const d=Math.hypot(a[2]-b[2],a[3]-b[3]);if(d<500||d>5000)continue;const r=run([a[2],a[3]],y,[b[2],b[3]],{quiet:true,name:b[0]});c++;const V=r.log.filter(l=>/🔊/.test(l[2]||""));const k=V.findIndex(l=>/着きました/.test(l[2]));if(k>=0&&k<V.length-1){af++;ex.push(["after",a[0],b[0],V[k+1].join(" ")])}const q=V.find(l=>/新しいルート|探し直し/.test(l[2]));if(q){re++;ex.push(["re",a[0],b[0],q.join(" ")])}if(k<0){noend++;ex.push(["noend",a[0],b[0]])}}
console.log(JSON.stringify({c,re,af,noend}));ex.slice(0,7).forEach(x=>console.log(x.join(" | ")));
