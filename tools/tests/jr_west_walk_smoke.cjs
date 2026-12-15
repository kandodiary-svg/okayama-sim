const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"]});
 try{
  const pg=await br.newPage({viewport:{width:480,height:850}});let errors=[];
  pg.on("pageerror",e=>{errors.push(e.message);console.error("PAGE",e.stack)});
  pg.on("console",m=>{if(m.type()==="error"&& !m.text().includes("404"))console.log(m.text().slice(0,300));});
  const base=process.env.BASE||"http://127.0.0.1:8874/";
  if(process.env.NO_RENDER) await pg.route("**/vendor/three.r128.min.js",async r=>{const res=await r.fetch();await r.fulfill({response:res,body:(await res.text())+"\nTHREE.WebGLRenderer=class extends THREE.WebGLRenderer{constructor(...a){super(...a);this.render=()=>{};}};"});});
  await pg.route("**/play.html?*",r=>{const u=new URL(r.request().url());if(u.searchParams.has("dbg"))return r.continue();u.searchParams.set("dbg","1");u.searchParams.set("lite","4");return r.fulfill({status:302,headers:{location:u.href}});});
  await pg.goto(base,{waitUntil:"domcontentloaded"});await pg.locator('.mode-opt[data-mode="walk"]').click();await pg.locator("#walk-start").selectOption("wide");
  await pg.locator('#west-walk-line option').first().waitFor({state:"attached"});
  assert.equal(await pg.locator("#west-walk-line option").count(),50);
  const sh=process.env.HS==="1", east=process.env.EAST==="1";
  const st=process.env.STOCK;
  const from=process.env.FROM||(st==="323"?"大阪":st==="kizashi"?"長府":sh?"新尾道":east?"神戸":"兵庫"), to=process.env.TO||(st==="323"?"福島":st==="kizashi"?"新下関":sh?"三原":east?"兵庫":"和田岬");
  await pg.locator("#west-walk-line").selectOption({label:st==="323"?"大阪環状線":sh?"山陽新幹線":"山陽本線"});
  await pg.locator("#west-walk-from").selectOption(from);await pg.locator("#west-walk-to").selectOption(to);
  await pg.locator("#start").click();await pg.waitForURL(/play\.html/);
  await pg.waitForFunction(()=>window.__playReady||window.__wwbootFailed,null,{timeout:50000});
  await pg.waitForFunction(()=>window.__wwTest?.state().doors>.75,null,{timeout:15000});
  const read=()=>pg.evaluate(()=>__wwTest.state());
  const s=await read(); console.log("origin",s);if(st){const label=await pg.evaluate(()=>__walkServices[0].label);assert(label.includes(st==="323"?"323系":"Kizashi"),label); console.log("stock confirmed",label);}
  assert.equal(s.from,from);assert.equal(s.to,to);assert(s.open>0);
  if(process.env.LIFT){
    const station=await pg.evaluate(()=>__wwTest.station());assert(station.lift);assert(station.steps>10);console.log("station topology",station);
    const a=await pg.evaluate(()=>__wwTest.walkToLift());assert(a.callable,JSON.stringify(a));console.log("hall to lift",a);
    await pg.locator("#walk-gate").click();await pg.waitForFunction(()=>__wwTest.liftrunning,null,{timeout:5000});
    await pg.waitForFunction(()=>!__wwTest.liftrunning,null,{timeout:12000});
    assert(Math.abs((await read()).y-station.levels[0])<.05);console.log("lift reaches correct platform floor");
  }
  const int=await pg.evaluate(()=>__wwTest.interior()); console.log("interior",int);
  if(st==="kizashi"){assert.deepEqual(int.rows,[4,4]);assert(int.bilingual);}
  if(st==="323"){assert.deepEqual(int.rows,[0,0]);assert(int.sideSeats>10);assert(int.bilingual);}
  if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT});
  const walk=await pg.evaluate(()=>__wwTest.walkToDoor());assert(walk?.walked,JSON.stringify(walk));
  console.log("walked",walk);
  await pg.keyboard.press("f");assert((await read()).aboard);
  const travel=await pg.evaluate(()=>__wwTest.rideToStation());console.log("ride",travel);
  assert.equal(travel.at,to);assert(travel.open>0);
  await pg.keyboard.press("f");assert(!(await read()).aboard);
  const returned=await pg.evaluate(()=>__wwTest.reverse());console.log("return",returned);assert.equal(returned.to,from);
  await pg.waitForFunction(()=>__wwTest.state().doors>.75,null,{timeout:15000});
  const returnWalk=await pg.evaluate(()=>__wwTest.walkToDoor());assert(returnWalk.walked,JSON.stringify(returnWalk));
  await pg.keyboard.press("f");assert((await read()).aboard);console.log("return boarding verified");
  assert.deepEqual(errors,[]);
 }finally{await br.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
