// v430: 路面電車を運転する時、前の電車が止まったままにならないかの試験（画面なし。信号の秒数は tram_ahead_sig.json、車の足止めは乱数）
// 使い方: node tools/tests/tram_ahead_test.js [何便ごとに試すか = 16] [0 平日 | 1 休日] [1 = 時刻を待たずに走る]   約 40 秒
// 自分の電車が、信号のほかの理由で 130 秒より長く止められたら不合格。止められた所と相手を表示する
const fs=require('fs'),path=require('path');
const [,,EVERY='16',DAY='0',FREE='1']=process.argv;process.chdir(path.join(__dirname,'../..'));
const THREE=require(path.resolve('vendor/three.r128.min.js'));
const src=fs.readFileSync('tools/app/app.js','utf8'),R=JSON.parse(fs.readFileSync('data/routes.json','utf8'));
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw Error('cut '+a);return src.slice(i,j)};
const timetable=JSON.parse(fs.readFileSync("data/driving_times.json","utf8")).tram;
const ctx={};let seed=1;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
const SIG=JSON.parse(fs.readFileSync(path.join('tools/tests/tram_ahead_sig.json'),'utf8'));for(const k in SIG.sig)R[k].signals=SIG.sig[k];
const phase=(g,ph,t)=>{const I=SIG.isects[g];if(!I)return 0;const P=I.phs||[62,48];let b=0;for(let k=0;k<ph&&k<P.length;k++)b+=P[k]+5;const u=((t+I.off)%120+120)%120-b,w=P[ph]||0;return u<0?2:u<w?0:u<w+3?1:2;};ctx.phase=phase;
new Function("__phase","THREE","timetable","globalThis","performance","BusTT","Math",`
const S={mode:"tram",running:true,clock:43200}, Walk={active:false}, camera={position:new THREE.Vector3(0,10,0)};
const ServiceTimes={trips:(kind,key)=>typeof TramDuty!=="undefined"?TramDuty.today()[key].map(t=>t.row):timetable[key]};
const LIVERIES_7000=[{}], scene={add(){},remove(){}}, JR={MODELS:{},clearPlayerOverlap(){}},VEHICLES={momo2:{len:18},momo:{len:18},t3005:{len:12},t3007:{len:12}}, VEH=()=>VEHICLES.momo;
const makeVehicle=k=>({userData:{len:VEHICLES[k]?.len||12.5},traverse(){}}), makeTram7000=()=>new THREE.Group();
const Car={C:{active:false}},placeOn=()=>{},phaseState=__phase,batchVeh=()=>{},ModelKit={host(){}};
const PathPool={take:n=>new Float64Array(n)};
`+cut('function mkPath(track){','function roadTurnPath(')+cut('function pathIdx(p, s){','/* 車体の配置（連接車・単車とも）')+cut('const Obs = (()=>{','/* ---------- 自動車（AI） ---------- */')+
'\n globalThis.D=typeof TramDuty!=="undefined"?TramDuty:null;globalThis.pt=pathPt;globalThis.mk=mkPath;globalThis.T=Trams;globalThis.G=RailGuard;globalThis.S_=S;globalThis.Obs_=Obs;globalThis.rp=railPlayer;globalThis.srp=syncRailPlayer;globalThis.cam=camera;')
(phase,THREE,timetable,ctx,{now:()=>ctx.S_?.clock*1000||0},{ready:true,day:()=>({kind:DAY==='1'?"休日":"平日"})},Object.assign(Object.create(Math),{random:rnd}));
const T=ctx.T,S=ctx.S_;T.init(R);const {D,pt,mk}=ctx;const CAR={kind:'car'};
const plan=D?D.plan(DAY==='1'):Object.fromEntries(Object.entries(timetable).map(([k,v])=>[k,v.map(row=>({row,d:row[0][1],a:row.at(-1)[0]}))]));
const lim=(L,s)=>{const P=L.P;let lo=0,hi=P.n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(P.C[m]<=s)lo=m;else hi=m;}return L.speed[Math.min(L.speed.length-1,lo)]||30};
function run(key,tr,opt={}){
  const r=D?D.route(R,key,tr):R[key],P=mk(r.track);const LEN=18,len=LEN;
  S.key=key;S.route=r;S.P=P;S.total=P.len;S.stops=r.stops;S.cum=r.stops.map(s=>s.arc);S.pos=S.cum[0];S.speed=0;S.stopIndex=1;S.blockIv=T.intervals(P);seed=(opt.seed||1)*7919+(tr.d|0);const toff=rnd()*120;S.t=0;const jam=new Map();
  S.clock=tr.d-60;S.playerTrip={key,dep:tr.d};S.tramDuty=tr;
  ctx.cam.position.copy(pt(P,S.pos));
  T.populate(key,S.pos,'momo');
  const L={P,speed:r.speed};let v=0,dwell=(opt.free?8:60)+(opt.late||0),i=1,still=0,worst=0,why=null;const st=new Map();const bad=[];let done=null;
  let lastb=null;const redNear=()=>{const p=pt(P,S.pos);return T.list.some(t=>{if(t.retire!=null||t.v>.3||t.hold!=null||t.dwell>0)return false;const g=t.leg.signals[t.sigI];return g&&g.g!=null&&g.stop-t.pos<2.5&&g.stop-t.pos>-.6&&phase(g.g,g.ph,S.t)===2&&pt(t.leg.P,t.pos).distanceTo(p)<150})};const DT=.25,end=tr.a+1800+(opt.late||0);
  while(S.clock<end){
    S.clock+=DT;S.t=S.clock-tr.d+toff+1000;ctx.Obs_.clear();T.registerAll();
    if(opt.jam!==0)for(const t of T.list){if(t.retire!=null)continue;let j=jam.get(t);if(j){if(S.clock>j.e)jam.delete(t);else ctx.Obs_.add(j.x,j.z,.9,CAR,j.y);}
      else if(t.v>4&&rnd()<DT/(opt.jam||60)){const p=pt(t.leg.P,t.pos+14+t.v*2.5);jam.set(t,{x:p.x,y:p.y,z:p.z,e:S.clock+4+rnd()*20});}}
    if(S.running)for(let s=S.pos-1.3;s>S.pos-len;s-=2.6){const p=pt(P,s);ctx.Obs_.add(p.x,p.z,1.25,T.PLAYER,p.y);}
    // player
    if(S.running){
      let gap=1e9,b=null;const old=S.pos;
      if(dwell>0){dwell-=DT;v=0;}
      else{
        const d=S.stops[i].arc-S.pos;gap=d+.2;b='stop';
        for(const q of S.blockIv)if(S.pos-len<q.s1+1&&!T.blockFree(q.b,T.PLAYER)){const g=Math.max(0,q.s0-4-S.pos);if(g<gap){gap=g;b=['block',q.b,T.blocks[q.b].owner];}}
        for(const g of r.signals){if(g.stop<S.pos-.5)continue;const d=g.stop-S.pos;if(d>90)break;const st=phase(g.g,g.ph,S.t);if((st===2||st===1&&d>v*v/2)&&d<gap){gap=Math.max(0,d);b=['sig'];}}
        const g2=ctx.G.approach(ctx.rp(),80,2);if(g2-3<gap){gap=Math.max(0,g2-3);b=['rail'];}
        const ob=T.gapAhead(P,S.pos,60,T.PLAYER,1.15);if(ob&&ob.d-3<gap){gap=Math.max(0,ob.d-3);b=['tram',ob.o];}
        const vt=Math.min(lim(L,S.pos)*(opt.f||.9)/3.6,Math.sqrt(2*.9*Math.max(0,gap)));
        v=Math.max(0,v+(vt>v?Math.min(.7*DT,vt-v):Math.max(-1.6*DT,vt-v)));
        let ds=ctx.G.advance(ctx.rp(),Math.min(v*DT,Math.max(0,gap)));
        for(const q of S.blockIv)if(old-len<q.s1+1&&!T.blockFree(q.b,T.PLAYER))ds=Math.min(ds,Math.max(0,q.s0-4-old));
        S.pos=Math.min(S.total-.8,old+ds);S.speed=v*3.6;
        if(S.pos>=S.total-.9||S.stops[i].arc-S.pos<(i===S.stops.length-1?1.3:.6)&&v<.8){
          if(i===S.stops.length-1){done=S.clock;S.running=false;}
          else{dwell=opt.free?12:Math.max(12,(tr.row[i]?tr.row[i][1]:0)-S.clock);i++;S.stopIndex=i;v=0;}
        }
      }
      if(S.running)for(const q of S.blockIv){const B=T.blocks[q.b],near=S.pos>q.s0-(q.lead||10)&&S.pos-len<q.s1+1;
        if(near&&B.owner===null&&T.blockFree(q.b,T.PLAYER))B.owner=T.PLAYER;if(!near&&B.owner===T.PLAYER&&!S.blockIv.some(r=>r.b===q.b&&S.pos>r.s0-30&&S.pos-len<r.s1+1))B.owner=null;}
      else if(!opt.keep)for(const B of T.blocks)if(B.owner===T.PLAYER)B.owner=null;
      ctx.srp();ctx.cam.position.copy(pt(P,S.pos));
      if(dwell<=0&&S.pos-old<.01){if(b&&b[0]==='sig')still=0;else if(!redNear())still+=DT;if(still>worst){worst=still;why={at:Math.round(S.pos),i,b:b&&b[0],o:b&&b.at(-1)};}}else{if(false){const o=lastb&&lastb.at(-1);module.exports.onwait({t:Math.round(S.clock-tr.d),still:Math.round(still),at:Math.round(old),by:lastb&&lastb[0],o:o&&o.leg?o.leg.key+(o.leg.yard?'/y':'')+' '+Math.round(o.pos)+' '+(o.leg.stops[o.stopI]?.name||'').slice(0,5)+(o.hold?' hold':'')+' dw'+Math.round(o.dwell):typeof o==='object'?(o&&o.kind):o});}still=0;}lastb=b||lastb;
    }
    T.update(DT,S.t);
    for(const t of T.list){const q=st.get(t);if(!q||q.p!==t.pos||q.L!==t.leg)st.set(t,{p:t.pos,L:t.leg,t0:S.clock,m:0});
      else if(t.retire==null){const w=S.clock-q.t0;const legit=t.hold!=null||(t.dwell>0&&t.trip&&!t.leg.stops[t.stopI]?.turn&&t.dwell>1.5);if(!legit){q.m+=DT;
        if(q.m>240&&!q.r){q.r=1;bad.push({t:S.clock-tr.d,k:t.kind,leg:t.leg.key,pos:Math.round(t.pos),stop:t.leg.stops[t.stopI]?.name,dwell:+t.dwell.toFixed(1),next:t.trip?.next?(t.trip.next.mine?'mine':t.trip.next.t?'taken':'free'):'none',claim:!!t.claim,wd:!!t.withdraw,by:t.blockedBy?.kind,bl:t.iv.filter(z=>T.blocks[z.b].owner&&T.blocks[z.b].owner!==t).map(z=>Math.round(z.s0)+':'+T.blocks[z.b].owner.kind).join()});}}}
    }
  }
  S.running=true;
  const o=why&&why.o&&typeof why.o==='object'?{k:why.o.kind,leg:why.o.leg?.key,pos:Math.round(why.o.pos),stop:why.o.leg?.stops[why.o.stopI]?.name,next:why.o.trip?.next?.mine?'mine':'',hold:why.o.hold,dwell:why.o.dwell}:why?.o;
  return {key,d:tr.d,done:done?Math.round(done-tr.a):null,worst:Math.round(worst),why:why&&{...why,o},bad,_:0,n:T.list.filter(t=>t.retire==null).length};
}
const hm=t=>`${t/3600|0}:${String(t%3600/60|0).padStart(2,'0')}`;let n=0,ng=0,longest=0;
for(const key of ["higashi","seiki","higashi_r","seiki_r"])plan[key].forEach((t,i)=>{if(i%EVERY)return;n++;
  const r=run(key,t,{free:FREE==='1',seed:n});longest=Math.max(longest,r.worst);
  if(r.done==null||r.worst>130||r.bad.length){ng++;console.log("不合格",key,hm(t.d),"最長",r.worst,"秒",JSON.stringify(r.why),JSON.stringify(r.bad[0]||""));}});
console.log(n+" 便、信号のほかで止められた最長 "+longest+" 秒、不合格 "+ng);process.exit(ng?1:0);
