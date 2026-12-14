/* Run from repository root with the site served locally: node tools/tests/shinkansen_extension_test.js.
   Launch from the real menu, then run route geometry and station checks in Chromium.
   FULL=1 also drives each trip using the in-game controls and physics with accelerated time. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.BASE||'http://127.0.0.1:8816/';
const expected={
  hw:['岡山','新倉敷','福山','新尾道','三原','東広島','広島'],
  he:['岡山','相生','姫路','西明石','新神戸'],
};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
  const errors=[];
  const run=async(key)=>{
    const page=await browser.newPage({viewport:{width:1040,height:640},ignoreHTTPSErrors:true});
    page.on('pageerror',e=>{errors.push(e.message); console.error('pageerror',e.message);});
    page.on('console', m=>{if(/^(JX |JR |JW |jr |outer |Uncaught)/.test(m.text())) console.log(m.text().slice(0,400));});
    page.on('response',r=>{if(r.status()>=400 && /jr_shinkansen|okaden\.js|three\.min/.test(r.url())) console.error(r.status(),r.url());});
    if(process.env.LITE) await page.addInitScript(value=>localStorage.setItem('okaden.litelv',value),process.env.LITE);
    if(process.env.NO_RENDER==='1') await page.route('**/vendor/three.r128.min.js',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text())+
        '\nTHREE.WebGLRenderer=class extends THREE.WebGLRenderer{constructor(...args){super(...args);this.render=()=>{};}};'});
    });
    try{
      await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});
      await page.locator('.mode-opt[data-mode="jr"]').click({timeout:45000});
      const route=page.locator(`#jr-routes .route-opt[data-key="in|jr_corridor_${key}_out"]`);
      await route.click({timeout:45000});
      await page.locator('#start').click({timeout:45000});
      await page.waitForFunction(()=>window.__playReady&&__S?.route?.corridor,undefined,{timeout:180000});
      await page.evaluate(()=>{ if(!__Outer.ready) __Outer.tick({x:0,z:0},true); });
      await page.waitForFunction(()=>window.__Outer?.ready,undefined,{timeout:60000});
      async function inspect(inward){
        const d=await page.evaluate((key)=>{
          const s=__S, {track}=s.route;
          let min=Infinity,max=0,maxGrade=0;
          for(let i=1;i<track.length;i++){
            const a=track[i-1],b=track[i],g=Math.hypot(a[0]-b[0],a[2]-b[2]);
            min=Math.min(g,min);max=Math.max(max,g);
            if(g>1) maxGrade=Math.max(maxGrade,Math.abs(a[1]-b[1])/g);
          }
          const tiles=new Set(__Outer.man.tiles.map(t=>t.i+','+t.j));
          const br=__JX.BR.get(key); let missing=0;
          for(let j=Math.ceil(br.join/1000)*1000;j<=br.L0;j+=1000){
            const p=__JX.at(br,j); if(!tiles.has(Math.floor(p.x/2000)+','+Math.floor(p.z/2000)))missing++;
          }
          return {from:s.route.corridor.from,to:s.route.corridor.to,names:s.stops.map(q=>q.name),
            distance:s.stops.at(-1).arc-s.stops[0].arc,min,max,maxGrade,missing,idx:s.stopIndex};
        },key);
        console.log(key,inward?'in':'out','loaded',JSON.stringify(d), 'errors',errors);
        assert.deepEqual(d.names,inward?expected[key].slice().reverse():expected[key]);
        assert(d.distance>(key==='he'?115000:135000));
        assert(d.min>0 && d.max<13);
        assert(d.missing===0);
      }
      await inspect(false);
      async function drive(){
        const r=await page.evaluate(()=>{
          const S=__S, log=[]; let peak=0, close=0, last=-1;
          // Drive through the real physics. Only the clock is accelerated; no
          // position writes, nor changes to the train's brakes or speed limits.
          for(let i=0;i<150000&&S.running;i++){
            const dt=.10, ds=S.cum[S.stopIndex]-S.pos, stop=S.stops[S.stopIndex];
            if(S.doorOpen){
              if(S._openedAt>=0 && S._openedAt!==last){
                last=S._openedAt; log.push([S.stops[last].name,Math.round(ds*10)/10]);
              }
              if(last===S.stops.length-1) break;
              if(++close%35===0) __doorAction();
              __tick(dt);
              continue;
            }
            close=0;
            const v=S.speed/3.6, dst=Math.max(.06,ds-1.0);
            const lim=Math.max(0,Math.min(__limitAt(S.pos),S.atcAllow||999)-8)/3.6;
            const goal=Math.min(lim,Math.sqrt(2*.39*dst));
            let n= v>goal+.9?-5:v>goal+.35?-2:v<goal-3?13:v<goal-.65?5:v<goal-.17?2:0;
            if(v<.11&&ds>2&&v<goal) n=3;
            if(ds<2.8&&ds>-3.45&&S.speed<.37){
              __setNotch(-3); __doorAction();
            } else if(n!==S.notch) __setNotch(n);
            peak=Math.max(peak,S.speed);
            __tick(dt);
            if(ds < -4 && (S.stopIndex===last+1 || S.speed<.12)) break;
          }
          return {peak,last,log,stop:S.stops[S.stopIndex]?.name,remaining:S.cum[S.stopIndex]-S.pos,speed:S.speed,subtitle:document.getElementById('subtitle').textContent};
        });
        console.log(key,'drive',JSON.stringify(r));
        assert.equal(r.log.length,expected[key].length-1);
      }
      if(process.env.FULL==='1') await drive();
      else {
        // Isolated station check only: place the train at the terminal, invoke
        // the real arrival and turnback controls, and inspect the return route.
        const a=await page.evaluate(()=>{
          const S=__S; S.stopIndex=S.stops.length-1; S.pos=S.cum[S.stopIndex];
          S.speed=0; S.acc=0; S.doorOpen=false; __setNotch(-3); __doorAction();
          return S.doorOpen;
        });
        assert(a);
      }
      await page.locator('#turnback').click({timeout:12000});
      await page.waitForFunction(()=>__S.route.corridor.inward,undefined,{timeout:18000});
      await inspect(true);
      if(process.env.FULL==='1') await drive();
      assert.equal(errors.length,0);
    } finally{await page.close();}
  };
  try{
    for(const key of process.env.KEY?[process.env.KEY]:['hw','he']) await run(key);
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
