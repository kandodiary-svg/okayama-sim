// WallDetail の壁を自動で選び、道の上から撮る。SPECS='[{"near":[x,z],"kind":"apt","eh":1.7,"minL":10,"minH":10,"skip":0}]'
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p = await b.newPage({viewport:{width:Number(process.env.W||1280),height:Number(process.env.H||720)}}); p.setDefaultTimeout(900000);
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto((process.env.URL||'http://localhost:8805/play.html?m=heli')+(process.env.Q||''));
  await p.waitForFunction(() => window.__Heli && window.__Car, null, {timeout:900000});
  await p.waitForTimeout(3000);
  await p.evaluate('__S.look="crisp"'); if (process.env.PRE) await p.evaluate(process.env.PRE);
  const tick = async (n, x, z) => { for (let k=0;k<n;k++){ if (k>8 && x!==undefined && await p.evaluate(([x,z])=>__Stream.pending(x,z),[x,z])===0) break; await p.evaluate(()=>{ const H=__Heli.H; const s={x:H.x,y:H.y,z:H.z}; __Heli.tick(0.05); Object.assign(H,s,{vF:0,vS:0,vY:0}); }); await p.waitForTimeout(250); } };
  const specs = JSON.parse(process.env.SPECS); const prefix = process.env.PREFIX || '/tmp/b/p'; let i = 0;
  for (const sp of specs) {
    const [nx,nz] = sp.near;
    await p.evaluate(([x,z])=>{ const H=__Heli.H; Object.assign(H,{x,z,y:60,vF:0,vS:0,vY:0}); const g=__Car.hAt(x,z); window.__camfix={pos:[x,g+3,z],look:[x+10,g+3,z]}; }, [nx,nz]);
    await tick(40, nx, nz); await tick(6);
    const r = await p.evaluate((sp)=>{
      const WD=__WallDetail, L=[]; for(const ws of WD.cells.values()) for(const w of ws){ if(sp.kind && w.kind!==sp.kind) continue; if(sp.nzMin!==undefined && w.nz<sp.nzMin) continue; if(sp.nzMax!==undefined && w.nz>sp.nzMax) continue; if(w.len<(sp.minL||8) || w.y1-w.y0<(sp.minH||8)) continue; if(sp.hb && !(w.y1-w.base>=1.45*w.fh && w.nz>0.35 && w.len>=0.5*w.maxLen)) continue; const mx=(w.ax+w.bx)/2, mz=(w.az+w.bz)/2; const d=Math.hypot(mx-sp.near[0],mz-sp.near[1]); if(d>150) continue;
        // 道の上の撮影点（外へ 12〜35m、横にずらす）
        for(const dd of [16,20,24,28,13,32]) for(const off of [sp.off===undefined?0.35:sp.off,0.15,0.5,0]){ const sx=w.ax+(w.bx-w.ax)*0.5+(w.bx-w.ax)*off*0.6+w.nx*dd, sz=w.az+(w.bz-w.az)*0.5+(w.bz-w.az)*off*0.6+w.nz*dd; if((sp.any || __Car.kindAt(sx,sz)===1) && WD.clear(w, dd, 0.5+off*0.6)){ L.push([d,w,sx,sz]); break; } if(L.length&&L[L.length-1][1]===w) break; }
      }
      L.sort((a,b)=>a[0]-b[0]); const e=L[sp.skip||0]; if(!e) return null; const [d,w,sx,sz]=e; const g=__Car.hAt(sx,sz);
      const lx=(w.ax+w.bx)/2, lz=(w.az+w.bz)/2, lookY = g + (sp.eh||1.7) + (Math.min(w.y1, g+30)-g)*0.35;
      window.__camfix={pos:[sx,g+(sp.eh||1.7),sz],look:[lx,lookY,lz]}; const H=__Heli.H; Object.assign(H,{x:lx,z:lz}); return [sx,sz,lx,lz,w.kind,w.len,w.y1-w.y0,L.length].map(v=>typeof v==='number'?+v.toFixed(1):v);
    }, sp);
    console.log('pick', JSON.stringify(r));
    if(!r){ i++; continue; }
    await tick(40, r[2], r[3]); await tick(Number(process.env.MINW||8));
    await p.evaluate(()=>{ let s=document.getElementById('__hideui'); if(!s){ s=document.createElement('style'); s.id='__hideui'; s.textContent='body > *:not(canvas){visibility:hidden !important}'; document.head.appendChild(s);} const cs=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height); cs.slice(1).forEach(c=>c.style.setProperty('visibility','hidden','important')); });
    if(process.env.EVAL) console.log(await p.evaluate(process.env.EVAL));
    await p.screenshot({path:`${prefix}${i}.png`}); console.log('shot', i); i++;
  }
  await b.close();
})();
