// 全部の駅のホームのいろいろな所から、道すじが今いる所から始まるか（__half = 0 / 1、40 秒で区切る）
(()=>{const N=__WalkNav,U=N._,A=__evW("navApi"),o=[];const onF=(x,z,y)=>{if(A.onPlatform(x,z,y))return true;const v=A.Station.floor(x,z,y);return v!==null&&Math.abs(v-y)<0.9};
let sd=77;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const st=globalThis.__pl||(globalThis.__pl={i:0,n:0,bad:[],mx:0});
if(!st.L){st.L=U.SP.filter(s=>(s.kind==="jr"||s.kind==="hs")&&!s.ext&&!s.me);st.D=drive(N.planSteps({name:"a",x:300,z:40},{name:"b",x:809,z:409},{trips:[]}),60000).v.to.snaps}
const t0=performance.now();for(;st.i<st.L.length&&performance.now()-t0<40000;st.i++){if(st.i%2!==(globalThis.__half||0))continue;const s=st.L[st.i];let c=0;
 for(let k=0;k<4000&&c<6;k++){const r=30+rnd()*190,a=rnd()*6.283,x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r;if(!onF(x,z,s.y)||!A.usable(x,z,s.y))continue;const y=A.deck(x,z,s.y);if(Math.abs(y-s.y)>0.8)continue;c++;st.n++;const d=drive(N.legPathSteps({at:{x,y,z}},{snaps:st.D}),30000);st.mx=Math.max(st.mx,d.mx||0);const p=d.v,q=p&&p.pts[0];if(!q||Math.hypot(q[0]-x,q[2]-z)>1.5||Math.abs(q[1]-y)>0.6)st.bad.push(s.key+" "+[x,y,z].map(v=>v.toFixed(0))+(q?" 始まり "+Math.hypot(q[0]-x,q[2]-z).toFixed(0)+"m 高さ"+q[1].toFixed(1):" 道なし"))}}
return "のりば "+st.i+"/"+st.L.length+" 点 "+st.n+" だめ "+st.bad.length+" 最長1コマ "+st.mx+"ms\n"+st.bad.slice(0,14).join("\n")})()
