/* v275 OKADEN UI の配置係（見た目は okaui.css）
   ・岡山で生活: body に oka-life を付け、右上の板の下端を測って、案内・札・スマホをその下に並べる（--oka-rtop）
   ・細い画面では上の札（徒歩の操作列）の下端を --oka-top に
   ・#life-shop の中身が替わったら、種類（life.js の _o）でスマホ（アプリ）とその場の札を分け、スマホは上に時刻の帯、中を .oka-scr で包む
   ・life.js の作りには手を入れず、id で外から見る（別の作業が機能を足しても見た目がそろうように） */
(function(){
  "use strict";
  const PHONE = ["phone", "furn", "car", "house", "work", "nav", "shops", "warp"];   // v276: ナビの行き先選びもスマホのアプリ
  const qs = new URLSearchParams(location.search);
  const isLife = qs.has("life");
  const $ = (i) => document.getElementById(i);
  const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0;   // 固定位置の要素は offsetParent が null なので使わない
  let shopObs = null, lastTop = "", lastR = "", lastP = "";
  function kindOf(sp){ const o = sp._o || {}; return Object.keys(o).find(k => o[k]) || "shop"; }
  function decorate(sp){
    const k = kindOf(sp), phone = PHONE.includes(k);
    if(sp.dataset.kind !== k) sp.dataset.kind = k;
    sp.classList.toggle("oka-phone", phone);
    if(!phone) return;
    const first = sp.firstElementChild;
    if(first && first.classList.contains("oka-sb") && sp.children[1] && sp.children[1].classList.contains("oka-scr") && sp.children.length === 2) return;
    const scr = document.createElement("div"); scr.className = "oka-scr";
    const kids = [...sp.childNodes].filter(n => !(n.classList && (n.classList.contains("oka-sb") || n.classList.contains("oka-scr"))));
    const old = sp.querySelector(":scope > .oka-scr"); if(old) old.remove();
    kids.forEach(n => scr.appendChild(n));
    let sb = sp.querySelector(":scope > .oka-sb"); if(!sb){ sb = document.createElement("div"); sb.className = "oka-sb"; sb.innerHTML = "<b></b><span>5G ▮▮▮▮</span>"; }
    sp.prepend(sb); sp.appendChild(scr); clock(sp);
    // アプリの画面には「‹ ホーム」（スマホのホーム画面へ戻る）
    if(k !== "phone" && window.__Life && window.__Life._phone){ const bk = document.createElement("button"); bk.type = "button"; bk.className = "oka-home"; bk.textContent = "‹ ホーム";
      bk.addEventListener("click", (e) => { e.stopPropagation(); try { window.__Life._phone(); } catch(_){} }); scr.prepend(bk); }
  }
  function clock(sp){ const sb = sp && sp.querySelector(":scope > .oka-sb > b"); if(!sb) return; const t = document.querySelector("#life-hud .lh-time"); const v = t ? t.textContent : ""; if(sb.textContent !== v) sb.textContent = v; }
  function watchShop(){ const sp = $("life-shop"); if(!sp || shopObs) return;
    shopObs = new MutationObserver(() => { shopObs.disconnect(); try { decorate(sp); } finally { shopObs.observe(sp, { childList:true }); } });
    shopObs.observe(sp, { childList:true }); decorate(sp); }
  function layout(){
    const b = document.body; if(!b) return;
    const mob = innerWidth <= 720;
    let top = 16;
    if(mob){ const hd = document.querySelector("#walk-ui header"); if(vis(hd)) top = Math.round(hd.getBoundingClientRect().bottom + 8); }
    const hud = $("life-hud");
    let rtop = top;
    if(vis(hud) && !b.classList.contains("life-setup")) rtop = Math.round(hud.getBoundingClientRect().bottom + 10);
    const T = top + "px", R = rtop + "px";
    if(T !== lastTop){ lastTop = T; document.documentElement.style.setProperty("--oka-top", T); }
    if(R !== lastR){ lastR = R; document.documentElement.style.setProperty("--oka-rtop", R); }
    // 「F：〇〇」の札は、下の徒歩の板と横に重なる時はその上に
    { const wp = $("walk-panel"); let pb = 120; if(vis(wp)){ const r = wp.getBoundingClientRect(), cx = innerWidth / 2; if(r.right > cx - 140 && r.left < cx + 140) pb = Math.max(pb, Math.round(innerHeight - r.top + 12)); }
      const P = pb + "px"; if(P !== lastP){ lastP = P; document.documentElement.style.setProperty("--oka-pbot", P); } }
    const sp = $("life-shop"), mn = $("life-menu");
    if(sp && !shopObs) watchShop();
    const spOn = vis(sp), mnOn = vis(mn);
    b.classList.toggle("oka-sheet", spOn || mnOn);
    b.classList.toggle("oka-phone-open", spOn && sp.classList.contains("oka-phone"));
    if(spOn) clock(sp);
    // 細い画面: 札やスマホを開いている間は、右上の板を時刻とお金だけに
    b.classList.toggle("oka-hud-min", mob && (spOn || mnOn));
  }
  function start(){
    if(isLife) document.body.classList.add("oka-life");
    layout(); setInterval(layout, 200); addEventListener("resize", layout);
  }
  if(document.body) start(); else addEventListener("DOMContentLoaded", start);
})();
