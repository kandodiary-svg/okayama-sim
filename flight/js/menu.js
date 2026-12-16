/* フライトの開始メニュー（v226）。
   画面: 左に遊び方（4つ）、右に発着案内板・人気の路線・日本地図と地方ごとの空港ボタン・時間と天気、下に出発ボタン。
   選んだ内容は以前の選択欄（#scnList・#oFrom・#oDest・#oHour …、画面には出さない）に書き込むので、
   スタート（ui.js の #bStart）と滑走路の選択肢づくり（ui.js の syncRoute）はこれまでと同じ処理が動く。
   前回の選択は localStorage "fs.menu" に覚える。 */
(function(root){
"use strict";
const $=id=>document.getElementById(id);
const IATA={RJOB:"OKJ",RJTT:"HND",RJAA:"NRT",RJCC:"CTS",RJOO:"ITM",RJBB:"KIX",RJGG:"NGO",RJFF:"FUK",ROAH:"OKA",RJSS:"SDJ",RJOA:"HIJ",RJFK:"KOJ",RJFT:"KMJ",RJFU:"NGS",RJFM:"KMI",RJOM:"MYJ",RJOT:"TAK",RJSN:"KIJ",RJNK:"KMQ",RJBE:"UKB",RJCH:"HKD",RJFO:"OIT",ROIG:"ISG",RJSA:"AOJ",RJSK:"AXT",RJEC:"AKJ",RJFR:"KKJ",RJOK:"KCZ"};
const REGIONS=[["北海道・東北",["RJCC","RJCH","RJEC","RJSA","RJSK","RJSS"]],["関東・中部・北陸",["RJTT","RJAA","RJGG","RJSN","RJNK"]],["関西・中国・四国",["RJOB","RJOO","RJBB","RJBE","RJOA","RJOT","RJOM","RJOK"]],["九州・沖縄",["RJFF","RJFR","RJFO","RJFU","RJFT","RJFM","RJFK","ROAH","ROIG"]]];
const FEATURED=[["RJOB","RJTT"],["RJTT","RJCC"],["RJTT","RJFF"],["RJTT","ROAH"],["RJTT","RJOO"],["RJOB","RJCC"],["RJCC","RJCH"],["ROAH","ROIG"]];
const SCN={gate:"ゲートから出発",rwy:"滑走路から離陸",cruise:"巡航中から着陸",app:"着陸だけ"};
const HOURS=[["7","朝","7:00"],["14","昼","14:00"],["17.6","夕方","17:35"],["19.4","日没後","19:25"],["21","夜","21:00"]];
const CLOUDS=[["clear","快晴"],["fair","晴れ"],["cloudy","曇り"],["rain","雨"],["fog","霧"]];
const WINDS=[["calm","無風"],["light","弱い向かい風"],["cross","横風"],["strong","強い風"]];
const FUELS=[["std","標準"],["full","たっぷり"]];
const COND_NOTE={rain:"視程 約5km・低い雲",fog:"視程 約1km",cross:"約14kt",strong:"約22kt",full:"約12トン",std:"経路＋予備"};

function initMenu(game){
  const aps=game.ap.ap; if(!$("fmMain")) return;
  const has=k=>!!aps[k];
  const short=k=>(aps[k]&&(aps[k].meta.short||aps[k].info.short))||k;
  const code=k=>IATA[k]||k;
  const ref=k=>aps[k].meta.ref;     // [lat, lon]
  const st={scn:"gate",from:"RJOB",to:"RJTT",end:"to",hour:"14",cloud:"fair",wind:"light",fuel:"std"};
  try{ const sv=JSON.parse(localStorage.getItem("fs.menu")||"null"); if(sv) for(const k in st) if(sv[k]!=null) st[k]=String(sv[k]); }catch(e){}
  if(!has(st.from)) st.from="RJOB"; if(!has(st.to)) st.to="RJTT"; if(!SCN[st.scn]) st.scn="gate";
  const save=()=>{ try{ localStorage.setItem("fs.menu",JSON.stringify(st)); }catch(e){} };

  // ---- 距離と所要時間（目安） ----
  const distKm=(a,b)=>{ const [la1,lo1]=ref(a), [la2,lo2]=ref(b), R=6371, r=Math.PI/180;
    const h=Math.sin((la2-la1)*r/2)**2+Math.cos(la1*r)*Math.cos(la2*r)*Math.sin((lo2-lo1)*r/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
  const fmtDur=min=>{ min=Math.round(min/5)*5; const h=Math.floor(min/60), m=min%60; return (h?h+"時間":"")+(m||!h?m+"分":""); };
  const tripMin=km=>km/700*60+25;

  // ---- 日本地図 ----
  const M=root.JPMAP, NS="http://www.w3.org/2000/svg";
  const proj=k=>{ const [lat,lon]=ref(k), I=M.inset;
    if(lat<28.0&&lon<131) return [I.x+(lon-I.lon0)*M.k*M.cs*I.s, I.y+(I.lat1-lat)*M.k*I.s, true];
    return [(lon-M.main.lon0)*M.k*M.cs, (M.main.lat1-lat)*M.k, false]; };
  const projMain=k=>{ const [lat,lon]=ref(k); return [(lon-M.main.lon0)*M.k*M.cs, (M.main.lat1-lat)*M.k]; };
  let svg=null; const dots={};
  if(M){
    const I=M.inset;
    let h="<svg viewBox='0 0 "+M.w+" "+M.h+"' role='group' aria-label='日本地図（空港を選べます）'>";
    h+="<defs><clipPath id='fmClipMain'><path d='M0 0H"+M.w+"V"+M.h+"H0Z M"+(I.x-4)+" "+(I.y-4)+"V"+(I.y+I.h+4)+"H"+(I.x+I.w+4)+"V"+(I.y-4)+"Z' clip-rule='evenodd'/></clipPath></defs>";
    h+="<rect class='ibox' x='"+I.x+"' y='"+I.y+"' width='"+I.w+"' height='"+I.h+"' rx='6'/>";
    h+="<text class='ilab' x='"+(I.x+6)+"' y='"+(I.y+13)+"'>沖縄・先島</text>";
    h+="<path class='land' d='"+M.land+"'/><g id='fmRt'></g><g id='fmDots'></g></svg>";
    $("fmMap").innerHTML=h; svg=$("fmMap").firstChild;
    const g=$("fmDots");
    for(const k of Object.keys(aps)){ const p=proj(k); const a=document.createElementNS(NS,"g"); a.setAttribute("class","fm-ap"); a.setAttribute("tabindex","0"); a.setAttribute("role","button");
      a.setAttribute("aria-label",short(k)+"（"+aps[k].meta.name+"）"); a.dataset.ap=k;
      const right=p[0]<M.w*0.72; a.innerHTML="<title>"+aps[k].meta.name+"（"+code(k)+"）</title><circle cx='"+p[0].toFixed(1)+"' cy='"+p[1].toFixed(1)+"' r='4.6'/><text x='"+(p[0]+(right?9:-9)).toFixed(1)+"' y='"+(p[1]+4).toFixed(1)+"' text-anchor='"+(right?"start":"end")+"'>"+short(k)+"</text>";
      a.addEventListener("click",()=>pickAp(k)); a.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); pickAp(k); } });
      g.appendChild(a); dots[k]=a; }
  }
  function drawRoute(){
    if(!svg) return; const g=$("fmRt"); g.innerHTML=""; if(st.scn==="app"||st.from===st.to) return;
    const a=proj(st.from), b=proj(st.to); let h="";
    const curve=(p,q,clip)=>{ const mx=(p[0]+q[0])/2, my=(p[1]+q[1])/2, dx=q[0]-p[0], dy=q[1]-p[1], L=Math.hypot(dx,dy)||1, bend=Math.min(40,L*0.16);
      return "<path class='rt'"+(clip?" clip-path='url(#fmClipMain)'":"")+" d='M"+p[0].toFixed(1)+" "+p[1].toFixed(1)+" Q"+(mx+dy/L*bend).toFixed(1)+" "+(my-dx/L*bend).toFixed(1)+" "+q[0].toFixed(1)+" "+q[1].toFixed(1)+"'/>"; };
    if(a[2]===b[2]) h=curve(a,b,false);
    else { // 本土と沖縄: 本土側は地図の外（南西）へ向かう線、小窓の中は空港の印だけ
      h=curve(a[2]?projMain(st.from):a, b[2]?projMain(st.to):b, true); }
    g.innerHTML=h; }

  // ---- 地方ごとの空港ボタン ----
  let rh="";
  for(const [name,list] of REGIONS){ const l=list.filter(has); if(!l.length) continue;
    rh+="<div class='fm-reg'><span>"+name+"</span><div class='fm-chips'>"+l.map(k=>"<button class='fm-chip' data-ap='"+k+"' title='"+aps[k].meta.name+"'>"+short(k)+"</button>").join("")+"</div></div>"; }
  const extra=Object.keys(aps).filter(k=>!REGIONS.some(r=>r[1].includes(k)));
  if(extra.length) rh+="<div class='fm-reg'><span>そのほか</span><div class='fm-chips'>"+extra.map(k=>"<button class='fm-chip' data-ap='"+k+"'>"+short(k)+"</button>").join("")+"</div></div>";
  $("fmRegions").innerHTML=rh;
  $("fmRegions").addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-ap]"); if(b) pickAp(b.dataset.ap); });

  // ---- 人気の路線 ----
  const feats=FEATURED.filter(p=>has(p[0])&&has(p[1]));
  $("fmRoutes").innerHTML=feats.map((p,i)=>"<button class='fm-chip fm-route' data-i='"+i+"' title='"+code(p[0])+" → "+code(p[1])+" ・ 約"+Math.round(distKm(p[0],p[1]))+" km'>"+short(p[0])+"<i>→</i>"+short(p[1])+"</button>").join("");
  $("fmRoutes").addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest(".fm-route"); if(!b) return; const p=feats[+b.dataset.i]; st.from=p[0]; st.to=p[1]; st.end="to"; apply(true); });

  // ---- 時間と天気 ----
  const row=(lab,key,opts)=>"<div class='fm-cg'><span>"+lab+"</span><div class='fm-chips' data-key='"+key+"'>"+opts.map(o=>"<button class='fm-chip' data-v='"+o[0]+"'"+(COND_NOTE[o[0]]?" title='"+COND_NOTE[o[0]]+"'":"")+">"+o[1]+(o[2]?" "+o[2]:"")+"</button>").join("")+"</div></div>";
  $("fmConds").innerHTML="<div class='fm-step'><i>3</i>時間と天気</div>"+row("時刻","hour",HOURS)+row("天気","cloud",CLOUDS)+row("風","wind",WINDS)+row("燃料","fuel",FUELS);
  $("fmConds").addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-v]"); if(!b) return; st[b.parentNode.dataset.key]=b.dataset.v; apply(true); });

  // ---- 遊び方・出発/到着の切り替え ----
  $("fmModes").addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-scn]"); if(!b) return; st.scn=b.dataset.scn; if(st.scn==="app") st.end="to"; apply(true); });
  $("fmEnds").addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-end]"); if(b){ st.end=b.dataset.end; apply(false); } });
  $("fmSwap").addEventListener("click",()=>{ const t=st.from; st.from=st.to; st.to=t; apply(true); });
  function pickAp(k){
    if(st.scn==="app") st.end="to";
    if(st.end==="from"){ st.from=k; if(st.to===k){ st.to=k==="RJTT"?"RJOB":"RJTT"; } st.end="to"; }
    else { st.to=k; if(st.from===k&&st.scn!=="app"){ st.from=k==="RJOB"?"RJTT":"RJOB"; } }
    apply(true); }

  // ---- 画面と以前の選択欄に反映 ----
  const setSel=(id,v)=>{ const el=$(id); if(el&&el.value!==v){ el.value=v; if(el.onchange) el.onchange(); } };
  let lastBoard="";
  function apply(changed){
    const noFrom=st.scn==="app";
    // 以前の選択欄
    const r=document.querySelector("input[name=scn][value='"+st.scn+"']"); if(r&&!r.checked){ r.checked=true; if(r.onchange) r.onchange(); }
    setSel("oFrom",st.from); setSel("oDest",st.to); $("oPreset").value="";
    setSel("oHour",st.hour); setSel("oCloud",st.cloud); setSel("oWind",st.wind); setSel("oFuel",st.fuel);
    // 遊び方
    document.querySelectorAll("#fmModes [data-scn]").forEach(b=>{ const on=b.dataset.scn===st.scn; b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); });
    // 出発・到着
    $("fmEnds").classList.toggle("nofrom",noFrom);
    $("fmFromName").innerHTML=short(st.from)+"<span>"+code(st.from)+"</span>"; $("fmToName").innerHTML=short(st.to)+"<span>"+code(st.to)+"</span>";
    document.querySelectorAll("#fmEnds .fm-end").forEach(b=>b.classList.toggle("on",!noFrom&&b.dataset.end===st.end));
    $("fmHint").textContent=noFrom?"着陸する空港を選んでください。":(st.end==="from"?"出発する空港を選んでください（地図の点か、下の地方ボタン）。":"到着する空港を選んでください。出発を変えるときは「出発」を押してから選びます。");
    document.querySelectorAll("#fmRegions [data-ap]").forEach(b=>{ const k=b.dataset.ap; b.classList.toggle("from",!noFrom&&k===st.from); b.classList.toggle("to",k===st.to); });
    for(const k in dots){ dots[k].classList.toggle("from",!noFrom&&k===st.from); dots[k].classList.toggle("to",k===st.to); }
    drawRoute();
    document.querySelectorAll("#fmRoutes .fm-route").forEach(b=>{ const p=feats[+b.dataset.i]; b.classList.toggle("on",!noFrom&&p[0]===st.from&&p[1]===st.to); });
    $("rowFromRwy").style.display=(st.scn==="gate"||st.scn==="rwy")?"":"none";
    // 時間と天気
    document.querySelectorAll("#fmConds [data-key]").forEach(g=>{ const v=st[g.dataset.key]; g.querySelectorAll("[data-v]").forEach(b=>{ const on=b.dataset.v===v; b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); }); });
    // 発着案内板
    const km=Math.round(distKm(st.from,st.to));
    const l1=noFrom?"<i>着陸</i>"+code(st.to):code(st.from)+"<i>→</i>"+code(st.to);
    let l2="<span class='bd-tag'>"+SCN[st.scn]+"</span><span>"+(noFrom?short(st.to)+"空港":short(st.from)+" → "+short(st.to))+"</span>";
    if(!noFrom&&st.from!==st.to) l2+="<span>"+km+" km"+(st.scn==="gate"||st.scn==="rwy"?"・約"+fmtDur(tripMin(km)-(st.scn==="rwy"?10:0))+"（目安）":"")+"</span>";
    else if(!noFrom) l2+="<span>同じ空港に戻る</span>";
    const hr=HOURS.find(h=>h[0]===st.hour)||HOURS[1], cl=CLOUDS.find(c=>c[0]===st.cloud)||CLOUDS[1], wd=WINDS.find(w=>w[0]===st.wind)||WINDS[1];
    const board=l1+"|"+l2+"|"+hr[2]+"|"+cl[1]+wd[1];
    $("bdL1").innerHTML=l1; $("bdL2").innerHTML=l2; $("bdClock").textContent=hr[2]; $("bdWx").textContent=cl[1]+" ・ "+wd[1];
    if(changed&&board!==lastBoard){ const bd=$("fmBoard"); bd.classList.remove("flip"); void bd.offsetWidth; bd.classList.add("flip"); }
    lastBoard=board;
    $("fmGoTxt").innerHTML=(noFrom?short(st.to)+"に着陸する":short(st.from)+" → "+short(st.to)+" で出発")+" <small>"+SCN[st.scn]+"</small>";
    save();
  }
  apply(false);
  // メニューが出ているとき、どのボタンにも合っていなければ Enter で出発
  addEventListener("keydown",e=>{ if(e.key!=="Enter"||$("menu").style.display!=="flex") return; const a=document.activeElement; if(a&&a!==document.body&&$("menu").contains(a)) return; e.preventDefault(); $("bStart").click(); });
  return {state:st,apply};
}
root.initFlightMenu=initMenu;
})(typeof window!=="undefined"?window:globalThis);
