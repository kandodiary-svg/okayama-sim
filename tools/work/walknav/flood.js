(()=>{ // 1 つの出発点から歩ける所を全部たどる（本物の歩きと同じ条件）
const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],ST=globalThis.__ST||0.5;
const okC=new Map();
const ok=(x,z,y)=>usable(x,z,y)&&usable(x+R_BODY,z,y)&&usable(x-R_BODY,z,y)&&usable(x,z+R_BODY,y)&&usable(x,z-R_BODY,y);
globalThis.canStep=(x,z,y,nx,nz)=>{if(Station.floor(x,z,y)!==null||Station.floor(nx,nz,y)!==null){const N=5;let px=x,pz=z,py=y;for(let k=1;k<=N;k++){const qx=x+(nx-x)*k/N,qz=z+(nz-z)*k/N;const q=canStep0(px,pz,py,qx,qz,k<N);if(q!==q)return NaN;px=qx;pz=qz;py=q}return py}return canStep0(x,z,y,nx,nz)};
globalThis.canStep0=(x,z,y,nx,nz,lite)=>{const ny=deck(nx,nz,y);if(!Number.isFinite(ny)||Math.abs(ny-y)>0.6)return NaN;const down=y-ny;if(down>0.32&&!(down<=0.65&&trackDist(nx,nz)>1.9&&Station.floor(x,z,y)===null&&StopTops.at(x,z,y)!==null))return NaN;if(lite?!usable(nx,nz,y):!ok(nx,nz,y))return NaN;if(StopTops.crossRail(x,z,nx,nz,Math.min(ny,y),()=>false))return NaN;if(WCol.depth(nx,nz,ny,R_BODY)>0.004&&Station.walk(nx,nz,ny)===null)return NaN;return ny};
globalThis.Flood=class{constructor(src,lim,stop){this.o=src;this.lim=lim;this.stop=stop;this.N=[];this.K=new Map();this.done=new Uint8Array(1<<22);this.h=[];this.hit=[];this.n=0;this.add(0,0,src.y,0,-1)}
 key(i,j,y){return (i+2000)*4000*64+(j+2000)*64+Math.round((y+10)/0.9)}
 add(i,j,y,g,p){const k=this.key(i,j,y);const q=this.K.get(k);if(q!==undefined){const m=this.N[q];if(m.g<=g+1e-6||this.done[q])return;m.g=g;m.p=p;m.y=y;this.push(g,q);return}const id=this.N.length;this.N.push({i,j,y,g,p});this.K.set(k,id);this.push(g,id)}
 push(g,id){const a=this.h;a.push([g,id]);let k=a.length-1;while(k>0){const p=(k-1)>>1;if(a[p][0]<=a[k][0])break;[a[p],a[k]]=[a[k],a[p]];k=p}}
 pop(){const a=this.h,t=a[0],l=a.pop();if(a.length){a[0]=l;let k=0;for(;;){let m=k,c=2*k+1;if(c<a.length&&a[c][0]<a[m][0])m=c;c++;if(c<a.length&&a[c][0]<a[m][0])m=c;if(m===k)break;[a[m],a[k]]=[a[k],a[m]];k=m}}return t[1]}
 xz(m){return[this.o.x+m.i*ST,this.o.z+m.j*ST]}
 run(ms){const t=performance.now();while(this.h.length&&!this.end){if((this.n&15)===0&&performance.now()-t>ms)return false;const id=this.pop();if(this.done[id])continue;this.done[id]=1;this.n++;const m=this.N[id],[x,z]=this.xz(m);if(this.stop&&this.stop(x,z,m.y,m.g,id,this)){this.end=true;break}
   for(const[di,dj]of D){const nx=x+di*ST,nz=z+dj*ST;if(!this.lim(nx,nz,m.y,m.g))continue;const ny=canStep(x,z,m.y,nx,nz);if(ny!==ny)continue;let c=ST*Math.hypot(di,dj);const kd=Car.kindAt(nx,nz,ny);if(Station.floor(nx,nz,ny)===null&&kd===1)c*=1.6;if(Station.belt(nx,nz,ny))c*=6;
     // 壁ぎわを避ける（人が歩く真ん中寄り）
     if(!usable(nx+0.55,nz,ny)||!usable(nx-0.55,nz,ny)||!usable(nx,nz+0.55,ny)||!usable(nx,nz-0.55,ny))c*=1.35;this.add(m.i+di,m.j+dj,ny,m.g+c,id)}}
  return true}
 path(id){const o=[];while(id>=0){const m=this.N[id],[x,z]=this.xz(m);o.push([x,m.y,z]);id=m.p}return o.reverse()}
 near(x,z,y,R=0.8){let b=-1,bd=1e9;for(let q=0;q<this.N.length;q++){if(!this.done[q])continue;const m=this.N[q];if(Math.abs(m.y-y)>0.7)continue;const[a,c]=this.xz(m),d=Math.hypot(a-x,c-z);if(d<R&&d+m.g*1e-4<bd){bd=d+m.g*1e-4;b=q}}return b}};
globalThis.jobs=globalThis.jobs||[];
if(!globalThis.jobLoop){globalThis.jobLoop=true;const L=()=>{const j=globalThis.jobs[0];if(j){let f=true;try{f=j.run(60)}catch(e){j.err=e.stack;f=true}if(f){globalThis.jobs.shift();j.fin=true;j.cb&&j.cb(j)}}setTimeout(L,1)};L()}
const e=Station.eastEntrance();globalThis.FS=new Flood({x:e.x,y:e.y,z:e.z},(x,z,y)=>{const[u,v]=Station.uvOf(x,z);return u>-300&&u<122&&v>-150&&v<40&&!(v>30&&Math.abs(u)>45)});jobs.push(FS);
return "started"})()
