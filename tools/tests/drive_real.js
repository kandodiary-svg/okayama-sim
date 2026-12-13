// v152: DriveR（ブレーキの遅れ・停止衝動・滑走・ATS-P）の試験。JR モードで車両だけ在来線に替えて、線路の上で挙動を測る
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({executablePath:'/opt/pw-browsers/chromium', args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p = await b.newPage({viewport:{width:900,height:600}}); p.setDefaultTimeout(1800000);
  p.on('pageerror', e => console.log('ERR', e.message, (e.stack||'').split('\n').slice(1,4).join('|')));
  await p.goto((process.env.BASE||'http://localhost:8806/')+'play.html?m=jr'+(process.env.Q||''));
  await p.waitForFunction(() => window.__playReady === true, null, {timeout:1800000});
  await p.waitForTimeout(2000);
  const res = await p.evaluate(() => {
    const S=__S, D=__DriveR, out={}; __JR.aheadGap=()=>null; __Trams.gapAhead=()=>null; const sub=()=>document.getElementById('subtitle').textContent.slice(0,40);
    const step=(n,f)=>{ for(let i=0;i<n;i++){ if(f) f(i); __sim(0.05); __tick(0.05); } };
    const prep=(veh, v)=>{ __setVehicle(veh); if(S.doorOpen) __doorAction(); step(200); S.doorOpen=false; S.emergency=false; S.mc=0; S.bv=0; __applyHandles(); D.reset(); S.pos=S.cum[0]+1500; S.speed=v; S.acc=0; S.score=1000; document.getElementById('subtitle').textContent=''; };
    // 1: B4 を一気に → 効き始め・90% まで・そのまま停止（衝動）
    prep('jr_u227_3', 60); __setNotch(-4); let t10=null,t90=null,t=0; const p0=S.pos;
    step(2000,()=>{ t+=0.05; if(t10===null && S.acc<-0.32) t10=t; if(t90===null && S.acc<-2.9) t90=t; if(S.speed===0 && out.a1===undefined) out.a1={t10,t90,stopT:+t.toFixed(1),dist:Math.round(S.pos-p0),score:Math.round(S.score),sub:sub(),last:+(D.st.lastStop||0).toFixed(2)}; });
    // 2: 段階緩め（8km/h から B1）→ 滑らか
    prep('jr_u227_3', 60); __setNotch(-4); step(2000,()=>{ if(S.speed<9 && S.speed>0 && S.notch<-1) __setNotch(-1); }); out.a2={score:Math.round(S.score),sub:sub(),last:+(D.st.lastStop||0).toFixed(2)};
    // 3: 115系は低速で効きが増す
    prep('jr_y115_4', 100); __setNotch(-3); step(60); const hi=S.acc; step(4000,()=>{ if(S.speed<12 && S.speed>10) out.a3lo=+S.acc.toFixed(2); }); out.a3={hi:+hi.toFixed(2),lo:out.a3lo,last:+(D.st.lastStop||0).toFixed(2)};
    // 4: 雨の滑走・空転
    __Env.set(undefined,true); prep('jr_u227_3', 80); __setNotch(-5); step(80); out.a4={acc:+S.acc.toFixed(2),slide:D.st.slide,sub:sub()};
    prep('jr_u227_3', 0); __setNotch(4); step(80); out.a4b={acc:+S.acc.toFixed(2),spin:D.st.spin,sub:sub()}; __Env.set(undefined,false);
    // 5: ATS-P（制限 +7 で作動 → 自動ブレーキ → 解除）
    prep('jr_u227_3', 0); const sl=S.speedLim; S.speedLim=Array.from(sl,(x,i)=>S.arc[i]>S.pos+900?45:80); const lim=__limitAt(S.pos); S.speed=lim+8; __setNotch(0); step(3); out.a5={lim,ats:D.st.ats,allow:Math.round(D.st.allow),sub:sub()}; let rel=null; step(1200,(i)=>{ if(rel===null && !D.st.ats) rel=[i*0.05,Math.round(S.speed)]; }); out.a5.rel=rel; prep('jr_u227_3', 0); S.speed=80; __setNotch(0); let trig=null; step(1500,(i)=>{ if(!trig && D.st.near) trig=['near',Math.round(S.arc[0]),Math.round(S.pos),Math.round(S.speed),Math.round(D.st.allow)]; if(D.st.ats && !out.a5c) out.a5c=[Math.round(S.speed),Math.round(D.st.allow),__limitAt(S.pos)]; if(__limitAt(S.pos)===45 && !out.a5d) out.a5d=Math.round(S.speed); }); out.a5b=trig; S.speedLim=sl;
    // 6: 新幹線 B4 停止
    prep('jr_n700', 120); __setNotch(-4); step(6000); out.a6={score:Math.round(S.score),last:+(D.st.lastStop||0).toFixed(2),sub:sub()};
    return out;
  });
  console.log(JSON.stringify(res,null,1));
  await b.close();
})();
