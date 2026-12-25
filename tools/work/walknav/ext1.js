(()=>{const los=(a,b)=>{const L=Math.hypot(b[0]-a[0],b[2]-a[2]);const n=Math.max(1,Math.ceil(L/0.35));let x=a[0],z=a[2],y=a[1];for(let k=1;k<=n;k++){const nx=a[0]+(b[0]-a[0])*k/n,nz=a[2]+(b[2]-a[2])*k/n;const c=canStep(x,z,y,nx,nz);if(c!==c)return false;
   // 壁から離す
   if(!usable(nx+0.35,nz,c)||!usable(nx-0.35,nz,c)||!usable(nx,nz+0.35,c)||!usable(nx,nz-0.35,c)){if(L>1.2)return false}
   x=nx;z=nz;y=c}return Math.abs(y-b[1])<0.5};
globalThis.pull=(P)=>{const o=[P[0]];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+60);for(;j>i+1;j--){if(Math.abs(P[j][1]-P[i][1])>0.3){ // 坂は、端から端まで一直線の時だけ
     const mid=P[(i+j)>>1];const L=Math.hypot(P[j][0]-P[i][0],P[j][2]-P[i][2]);const t=Math.hypot(mid[0]-P[i][0],mid[2]-P[i][2])/(L||1);if(Math.abs(P[i][1]+(P[j][1]-P[i][1])*t-mid[1])>0.35)continue}
     if(los(P[i],P[j]))break}o.push(P[j]);i=j}return o};
globalThis.los=los;
const T={};const uvy=(u,v,y)=>{const[x,z]=Station.xzOf(u,v);return[x,y,z]};
for(const sp of JW.spots.filter(s=>s.name==="岡山")){if(T[sp.face])continue;const hs=/^[EW]/.test(sp.face);const[u0,v0]=Station.uvOf(sp.entry.x,sp.entry.z);let u=hs?-34:-25;
  // その u でのホームの縁の側（列車の側 1.4m 内）
  const ft=Station.faceTrack(sp.face);const side=Math.sign(v0-ft.v(u0));let v=ft.v(u)+side*(hs?3.2:2.95);T[sp.face]=uvy(u,v,sp.entry.y)}
const out={};for(const f in T){const t=T[f];let id=FS.near(t[0],t[2],t[1],0.9);if(id<0){out[f]="none "+t.map(v=>v.toFixed(1));continue}const P=FS.path(id).concat([t]);const q=pull(P);let L=0;for(let k=1;k<q.length;k++)L+=Math.hypot(q[k][0]-q[k-1][0],q[k][2]-q[k-1][2]);out[f]={n:q.length,L:Math.round(L),p:q.map(a=>a.map(v=>+v.toFixed(2)))}}
globalThis.OUT1=out;return Object.entries(out).map(([k,v])=>k+" "+(v.n?v.n+" pts "+v.L+"m "+v.p.map(a=>Station.uvOf(a[0],a[2]).map(q=>q.toFixed(1))+"/"+a[1].toFixed(1)).join(" "):v)).join("\n")})()
