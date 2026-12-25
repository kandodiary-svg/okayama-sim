// 長いホームの端から、階段の近くの点までの道すじを先に作る（data/walknav.json の pe = [[のりばのキー, 点の列]…]）。__half = 0 / 1、40 秒ごとに区切って何度も呼ぶ
(()=>{const N=__WalkNav,U=N._,A=__evW("navApi");const onF=(x,z,y)=>{if(A.onPlatform(x,z,y))return true;const v=A.Station.floor(x,z,y);return v!==null&&Math.abs(v-y)<0.9};
let sd=5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const st=globalThis.__pe||(globalThis.__pe={i:0,o:[],bad:[],k:[...U.G.plat.keys()]});
const K7=[];for(let i=U.G.base;i<U.G.E.length;i++)if(U.G.E[i].k===7)K7.push(U.G.geom[i].pts);const dl=(P,x,z,y)=>{let b=1e9;for(let k=1;k<P.length;k++){if(Math.abs(P[k][1]-y)>0.9)continue;const a=P[k-1],q=P[k],dx=q[0]-a[0],dz=q[2]-a[2],l=dx*dx+dz*dz||1e-6,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/l));b=Math.min(b,Math.hypot(a[0]+dx*t-x,a[2]+dz*t-z))}return b};
const t0=performance.now();for(;st.i<st.k.length&&performance.now()-t0<38000;st.i++){if(st.i%2!==(globalThis.__half||0))continue;const key=st.k[st.i],v=U.G.plat.get(key),s=U.G.node.get(v);const C=[];
 for(let k=0;k<9000;k++){const r=Math.sqrt(rnd())*300,a=rnd()*6.283,x=s[0]+Math.cos(a)*r,z=s[2]+Math.sin(a)*r;if(!onF(x,z,s[1])||!A.usable(x,z,s[1]))continue;const y=A.deck(x,z,s[1]);if(Math.abs(y-s[1])<0.8)C.push([x,y,z])}
 for(let n=0;n<14;n++){let b=null,bd=26;for(const c of C){if(c.x)continue;let d=1e9;for(const P of K7){d=Math.min(d,dl(P,c[0],c[2],c[1]));if(d<=bd)break}if(d>bd){bd=d;b=c}}if(!b)break;b.x=1;
  const r=drive(N.legPathSteps({at:{x:b[0],y:b[1],z:b[2]}},{snaps:[{v,cost:0,pts:[s]}]}),30000).v;const q=r&&r.pts[0];if(!r||Math.hypot(q[0]-b[0],q[2]-b[2])>1||r.pts.some(p=>Math.abs(p[1]-s[1])>1.2)){st.bad.push(key+" "+b.slice(0,3).map(v=>v.toFixed(0))+(r?" 上り下り":" なし"));continue}
  K7.push(r.pts);st.o.push([key,r.pts.map(p=>p.map(v=>+v.toFixed(2)))])}}
return st.i+"/"+st.k.length+" "+st.o.length+"本 "+st.o.map(q=>q[0]+":"+q[1].length).join(" ").slice(0,900)+"\nだめ "+st.bad.length+" "+st.bad.slice(0,12).join(" / ")})()
