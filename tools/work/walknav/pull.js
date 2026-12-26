(()=>{const los=(a,b)=>{const L=Math.hypot(b[0]-a[0],b[2]-a[2]);const n=Math.max(1,Math.ceil(L/0.35));let x=a[0],z=a[2],y=a[1];for(let k=1;k<=n;k++){const nx=a[0]+(b[0]-a[0])*k/n,nz=a[2]+(b[2]-a[2])*k/n;const c=canStep(x,z,y,nx,nz);if(c!==c)return false;if(Station.belt(nx,nz,c))return false;
   // 壁から離す
   if(!usable(nx+0.35,nz,c)||!usable(nx-0.35,nz,c)||!usable(nx,nz+0.35,c)||!usable(nx,nz-0.35,c)){if(L>1.2)return false}
   x=nx;z=nz;y=c}return Math.abs(y-b[1])<0.5};
globalThis.pull=(P)=>{const o=[P[0]];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+60);for(;j>i+1;j--){if(Math.abs(P[j][1]-P[i][1])>0.3){ // 坂は、端から端まで一直線の時だけ
     const mid=P[(i+j)>>1];const L=Math.hypot(P[j][0]-P[i][0],P[j][2]-P[i][2]);const t=Math.hypot(mid[0]-P[i][0],mid[2]-P[i][2])/(L||1);if(Math.abs(P[i][1]+(P[j][1]-P[i][1])*t-mid[1])>0.35)continue}
     if(los(P[i],P[j]))break}o.push(P[j]);i=j}return o};
globalThis.los=los;
return 1})()