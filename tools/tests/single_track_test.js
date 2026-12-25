'use strict';
/* v339: 単線の閉そく（app.js の jb*）の計算の試験。両方向から列車を走らせ、単線で鉢合わせず、全部が抜けることを確かめる */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../app/app.js'),'utf8'), a=src.indexOf('  const JB={'), b=src.indexOf('  function jwReset('); assert.ok(a>0&&b>a);
const ctx=vm.createContext({services:[],console}); vm.runInContext(src.slice(a,b)+';globalThis.T={jbGap,jbVacant,jbHold};',ctx);
const {jbGap,jbVacant}=ctx.T, S=ctx.services;
/* 1 本の線路 0〜9000m に、単線が 3 つ。行き違いの線路は 250m と 1500m。向き 1 は 0→9000、向き 0 は 9000→0 */
const BL=[[2000,3500],[3750,4200],[5700,6800]], L=9000;
const fwd={jb:BL.map(([s0,s1],b)=>({b,dir:1,s0,s1,term:false}))}, back={jb:BL.map(([s0,s1],b)=>({b,dir:0,s0:L-s1,s1:L-s0,term:false})).reverse()};
const mk=(path,travel,len)=>({path,travel,len,v:0,done:false,jwFree:false,model:{userData:{len}}});
const EXIT={exit:true,arc:L}, body=o=>o.path===fwd?[o.travel-o.len,o.travel]:[L-o.travel,L-o.travel+o.len];
let worst=0;
for(let seed=1;seed<=60;seed++){
  let r=seed*7919; const rnd=()=>(r=(r*1103515245+12345)&0x7fffffff)/0x7fffffff; S.length=0;
  const plan=[]; for(let i=0;i<14;i++) plan.push({t:rnd()*900,p:i%2?fwd:back,len:[40,85,145][Math.floor(rnd()*3)]}); plan.sort((x,y)=>x.t-y.t);
  let t=0, out=0;
  for(;out<14&&t<9000;t++){
    for(const q of plan) if(!q.on && q.t<=t && jbVacant(q.p,q.len+2,q.len) && !S.some(o=>!o.done&&o.path===q.p&&o.travel-o.len<q.len+40)){ q.on=true; S.push(mk(q.p,q.len+2,q.len)); }
    for(const o of S){ if(o.done) continue; let g=jbGap(o,EXIT);
      for(const p of S) if(p!==o&&!p.done&&p.path===o.path&&p.travel>o.travel) g=Math.min(g,Math.max(0,p.travel-p.len-30-o.travel));
      o.v=Math.min(25,o.v+1,Math.sqrt(2*Math.max(0,g))); o.travel+=Math.min(o.v,Math.max(0,g)); if(o.travel>L-1){ o.done=true; out++; } }
    for(const [s0,s1] of BL){ const inn=d=>S.filter(o=>!o.done&&o.path===d&&body(o)[1]>s0&&body(o)[0]<s1).length; assert.ok(!(inn(fwd)&&inn(back)),`seed ${seed}: 単線で鉢合わせ`); }
  }
  assert.equal(out,14,`seed ${seed}: ${14-out} 本が抜けられない`); worst=Math.max(worst,t);
}
/* 向かいの列車がいる単線の中には、途中から出さない */
S.length=0; S.push(mk(fwd,2600,85)); assert.equal(jbVacant(back,L-3000,85),false); assert.equal(jbVacant(back,L-5000,85),true);
console.log('single_track_test OK（一番長くかかった組 '+worst+' 秒）');
