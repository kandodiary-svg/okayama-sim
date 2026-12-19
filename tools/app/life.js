/* ================= v253: 「岡山で生活」 段階 1（キャラ作り・家選び・家の中・セーブ） =================
   徒歩モード（play.html?m=walk&life=<保存枠 1〜3>[&fresh=1]）の上で動く。メニューの「岡山で生活」から始める。
   ・最初に名前・出身・年代・性別・見た目（data/human の 19 人＋服の色・髪の明るさ）を決め、安めの家 5 件から住む所を選ぶ
   ・家の前から始まり、玄関（F）で家の中へ。家の中は形をコードで作る（追加のデータなし）。布団で寝ると翌朝 7:00 になって保存
   ・保存はブラウザ（localStorage「okaden.life.v1」）の 3 枠。自動保存（2 分ごと・家の出入り・寝る・ページを閉じる時）、ファイルへの書き出し・読み込み
   物件は架空。家賃・築年はアットホームの岡山市北区の相場（1K 平均 4.28 万円、2026 年 12 月に確認）より安い古い部屋として決めた値。
   町の位置は data/poi.json（町丁の代表点、OpenStreetMap）。玄関は代表点の近くで、歩ける所の隣に建物がある所を探して置く */
const Life = (() => {
  const PAGE_ = window.OKA_PAGE || "all";
  const QS = new URLSearchParams(location.search);
  const KEY = "okaden.life.v1";
  const slotQ = Number(QS.get("life"));
  const wanted = PAGE_ === "play" && QS.get("m") === "walk" && slotQ >= 1 && slotQ <= 3;
  const fresh = QS.get("fresh") === "1";
  const el = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const yen = (n) => "¥" + Math.round(n).toLocaleString("ja-JP");
  const pad = (n) => String(n).padStart(2, "0");

  /* ---------- 保存 ---------- */
  function store(){ try { const j = JSON.parse(localStorage.getItem(KEY) || "null"); if(j && Array.isArray(j.slots)) return j; } catch(e){} return { v:1, slots:[null, null, null], last:1 }; }
  function storeSave(j){ try { localStorage.setItem(KEY, JSON.stringify(j)); return true; } catch(e){ console.warn("life save", e); return false; } }
  function slotGet(n){ return store().slots[n - 1] || null; }
  function slotPut(n, d){ const j = store(); j.slots[n - 1] = d; j.last = n; return storeSave(j); }

  /* ---------- 暦（1 日目 = 2027 年 4 月 1 日） ---------- */
  const DAY0 = Date.UTC(2027, 3, 1), WD = "日月火水木金土";
  function dateOf(day){ const d = new Date(DAY0 + day * 86400000); return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: WD[d.getUTCDay()] }; }
  function dateText(day){ const q = dateOf(day); return q.m + "月" + q.d + "日（" + q.w + "）"; }
  function hm(t){ t = ((t % 86400) + 86400) % 86400; return pad(Math.floor(t / 3600)) + ":" + pad(Math.floor(t / 60) % 60); }

  /* ---------- 家の候補（物件は架空。町の代表点 cx,cz は data/poi.json） ---------- */
  const HOMES = [
    { id:"h1", town:"東古松四丁目", cx:-180.7, cz:2018.5, kind:"木造 2 階建てアパートの 2 階", lay:"1K（洋室 6 畳）", m2:20, built:1989, rent:32000, park:"駐車場 1 台 月 3,000 円", parkFee:3000, note:"古いけれど日当たりがよい角部屋" },
    { id:"h2", town:"清輝本町", cx:636.9, cz:1413.2, kind:"鉄筋 5 階建てマンションの 3 階", lay:"1DK（和室 6 畳）", m2:28, built:1981, rent:38000, park:"駐車場なし（近くの月極 月 6,000 円）", parkFee:6000, note:"エレベーターなし。部屋は広め" },
    { id:"h3", town:"野田一丁目", cx:-1309.0, cz:1351.2, kind:"軽量鉄骨 2 階建てアパートの 1 階", lay:"1K（洋室 7 畳）", m2:22, built:1997, rent:35000, park:"駐車場 1 台込み", parkFee:0, note:"大きな道に近く車が使いやすい" },
    { id:"h4", town:"門田屋敷三丁目", cx:1844.1, cz:1282.7, kind:"木造 2 階建てアパートの 2 階", lay:"1K（洋室 6 畳）", m2:19, built:1986, rent:31000, park:"駐車場 1 台 月 4,000 円", parkFee:4000, note:"いちばん安い。壁は薄め" },
    { id:"h5", town:"森下町", cx:2052.8, cz:288.1, kind:"古い平屋の長屋（1 戸）", lay:"2K（和室 6 畳・4.5 畳）", m2:30, built:1972, rent:36000, park:"家の前に 1 台", parkFee:0, note:"古いが部屋数が多い。旭川に近い" },
  ];
  const homeOf = (id) => HOMES.find(h => h.id === id) || HOMES[0];

  /* ---------- 見た目 ---------- */
  const ORIGINS = ["東京都", "大阪府", "兵庫県", "広島県", "愛知県", "福岡県", "北海道", "香川県", "鳥取県", "海外", "そのほか"];
  const AGES = [["young", "20代"], ["", "30代"], ["middle", "40〜50代"], ["old", "60代以上"]];
  const OUTFITS = [["casual", "普段着"], ["suit", "スーツ"], ["work", "作業着"]];
  const COLORS = [["白", [1, 1, 1]], ["黒", [0.22, 0.22, 0.24]], ["紺", [0.25, 0.3, 0.45]], ["灰", [0.6, 0.62, 0.66]], ["ベージュ", [0.92, 0.84, 0.7]], ["茶", [0.5, 0.38, 0.3]], ["えんじ", [0.55, 0.22, 0.24]], ["深緑", [0.3, 0.42, 0.34]], ["水色", [0.7, 0.8, 0.92]]];
  function charList(sex, age, outfit){
    const L = (typeof HumanKit !== "undefined" && HumanKit.chars) || [];
    const ageOk = (c) => age === "" ? !c.tags.some(t => ["young", "middle", "old"].includes(t)) : c.tags.includes(age);
    let r = L.map((c, i) => ({ c, i })).filter(o => o.c.sex === sex);
    const a = r.filter(o => ageOk(o.c)), b = a.filter(o => o.c.tags.includes(outfit));
    return (b.length ? b : a.length ? a : r).map(o => o.i);
  }
  function lookOf(P){ const L = (typeof HumanKit !== "undefined" && HumanKit.chars) || [];
    let ci = L.findIndex(c => c.name === P.char); if(ci < 0) ci = 0;
    const col = (COLORS[P.color] || COLORS[0])[1], tintable = L[ci] && L[ci].tintable;
    return { ci, seed:3, tint:[tintable ? col[0] : 1, tintable ? col[1] : 1, tintable ? col[2] : 1, P.hair ?? 1], ext:"#1c1c1e", outdoor:true }; }

  /* ---------- 状態 ---------- */
  let on = false, mode = "", slot = slotQ || 1, P = null, home = null, door = null, autoT = 0, playT = 0, origFov = null, preview = 0, setupStep = 0, lastDay = -1;
  const root = { ui:null, hud:null, prompt:null, room:null, fade:null };

  /* ---------- 玄関の場所: 町の代表点の近くで、歩ける所の隣（1.2〜3.5m）に建物がある所 ---------- */
  function findDoor(h){
    if(h._door !== undefined) return h._door;
    const W = Walk.life; let best = null;
    const free = (qx, qz) => Car.inG(qx, qz) && Car.pedestrianSurface(qx, qz) !== 9 && W.usable(qx, qz, Car.hAt(qx, qz));
    const open = (x, z, dx, dz) => { for(const e of [1.5, 3, 4.5]){ if(!free(x - dx * e, z - dz * e)) return false; } for(const sd of [-1.6, 1.6]) if(!free(x - dx * 3 + dz * sd, z - dz * 3 - dx * sd)) return false; return true; };   // 玄関の前（道の側）に奥行き 4.5m・幅 3.2m の空き
    for(let r = 0; r <= 100 && !best; r += 4){
      const n = r ? Math.max(8, Math.round(r * 0.4)) : 1;
      for(let i = 0; i < n && !best; i++){
        const a = i / n * Math.PI * 2, x = h.cx + r * Math.cos(a), z = h.cz + r * Math.sin(a);
        if(!Car.inG(x, z)) continue;
        const k = Car.pedestrianSurface(x, z); if(k === 9 || k === 1) continue;
        const y = Car.hAt(x, z); if(!W.usable(x, z, y)) continue;
        for(let j = 0; j < 12 && !best; j++){
          const b = j / 12 * Math.PI * 2, dx = Math.sin(b), dz = Math.cos(b);
          if(!open(x, z, dx, dz)) continue;
          for(let d = 1.2; d <= 3.5; d += 0.4){
            if(Car.pedestrianSurface(x + dx * d, z + dz * d) !== 9) continue;
            // 壁の手前の歩ける所に立つ（壁から 1m）
            let sx = x, sz = z; for(let e = d - 0.2; e > 0.4; e -= 0.2){ const qx = x + dx * (e - 1.0), qz = z + dz * (e - 1.0); if(W.usable(qx, qz, Car.hAt(qx, qz))){ sx = qx; sz = qz; break; } }
            const p = W.landing(sx, sz); if(!p) break;
            best = { x:p.x, y:p.y, z:p.z, yaw:b, wx:x + dx * d, wz:z + dz * d }; break;
          }
        }
      }
    }
    h._door = best; return best;
  }

  /* ---------- 近くの電停・バス停・駅（運行データから） ---------- */
  function nearStops(x, z){
    const out = [];
    try { for(const l of (Walk.svc || [])) for(const s of (l.stops || [])){ const e = s.entry; if(!e || !s.name) continue; const d = Math.hypot(e.x - x, e.z - z); const kind = l.kind === "tram" ? "電停" : l.kind === "bus" ? "バス停" : l.kind === "jr" ? "駅" : "";
      const key = kind + s.name; const o = out.find(q => q.key === key); if(o){ o.d = Math.min(o.d, d); continue; } out.push({ key, kind, name:s.name, d }); } } catch(e){}
    out.sort((a, b) => a.d - b.d); return out;
  }
  function walkMin(d){ return Math.max(1, Math.round(d * 1.3 / 80)); }   // 道のりは直線の 1.3 倍・分速 80m

  /* ---------- 画面の部品 ---------- */
  const CSS = `
#life-ui{position:fixed;inset:0;z-index:40;pointer-events:none;font-family:system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;color:#1d2230}
#life-ui .lf-card{pointer-events:auto;position:absolute;left:18px;top:18px;bottom:18px;width:min(430px,calc(100% - 36px));overflow:auto;background:#fbf8f2f5;border:1px solid #d9cfbd;border-radius:16px;box-shadow:0 10px 40px #0005;padding:18px 20px}
#life-ui h2{margin:0 0 4px;font-size:20px} #life-ui .lf-sub{margin:0 0 14px;color:#6a6252;font-size:13px}
#life-ui .lf-steps{display:flex;gap:6px;margin:0 0 14px} #life-ui .lf-steps i{flex:1;height:5px;border-radius:3px;background:#e2d8c6} #life-ui .lf-steps i.on{background:#c0632b}
#life-ui label.lf-f{display:block;margin:10px 0 4px;font-weight:700;font-size:13px;color:#4b4535}
#life-ui input[type=text],#life-ui select{color:#1d2230;width:100%;box-sizing:border-box;padding:9px 11px;border:2px solid #d8cdb8;border-radius:10px;font:inherit;font-size:15px;background:#fff}
#life-ui .lf-row{display:flex;flex-wrap:wrap;gap:6px} #life-ui .lf-opt{pointer-events:auto;padding:8px 12px;border:2px solid #d8cdb8;border-radius:10px;background:#fff;font:inherit;font-size:14px;cursor:pointer;color:#1d2230}
#life-ui .lf-opt.on{border-color:#c0632b;background:#fff1e6;font-weight:700}
#life-ui .lf-sw{width:30px;height:30px;padding:0;border-radius:50%} #life-ui .lf-sw.on{outline:3px solid #c0632b;outline-offset:2px}
#life-ui .lf-nav{display:flex;gap:8px;margin-top:18px;position:sticky;bottom:-18px;background:#fbf8f2;padding:10px 0 4px}
#life-ui .lf-go{flex:1;padding:12px;border:0;border-radius:11px;background:#c0632b;color:#fff;font:inherit;font-weight:700;font-size:16px;cursor:pointer}
#life-ui .lf-go:disabled{opacity:.5;cursor:default} #life-ui .lf-back{color:#1d2230;padding:12px 16px;border:2px solid #d8cdb8;border-radius:11px;background:#fff;font:inherit;cursor:pointer}
#life-ui .lf-home{pointer-events:auto;font-weight:400;display:block;width:100%;text-align:left;margin:0 0 8px;padding:11px 13px;border:2px solid #d8cdb8;border-radius:12px;background:#fff;font:inherit;cursor:pointer;color:#1d2230}
#life-ui .lf-home.on{border-color:#c0632b;background:#fff1e6} #life-ui .lf-home b{font-size:15px} #life-ui .lf-home .lf-rent{float:right;font-weight:800;color:#a8471a}
#life-ui .lf-home small{display:block;color:#5c5545;margin-top:3px;line-height:1.45}
#life-ui .lf-note{font-size:12px;color:#7a715f;line-height:1.5;margin-top:10px}
#life-ui .lf-sum div{display:flex;justify-content:space-between;border-bottom:1px dashed #d8cdb8;padding:7px 0;font-size:14px} #life-ui .lf-sum b{font-weight:700}
#life-hud{position:fixed;top:14px;right:14px;z-index:30;pointer-events:auto;background:#1c2330e8;color:#fff7ea;border:1px solid #f1c48a66;border-radius:13px;padding:9px 12px;font:13px system-ui,"Noto Sans JP",sans-serif;min-width:178px}
#life-hud .lh-n{font-weight:700;font-size:14px} #life-hud .lh-d{opacity:.9} #life-hud .lh-m{font-size:16px;font-weight:800;color:#ffd27a;margin-top:2px}
#life-hud button{margin-top:6px;margin-right:4px;background:#3b4659;color:#fff;border:1px solid #ffffff44;border-radius:8px;padding:6px 9px;font:inherit;cursor:pointer}
#life-menu{position:fixed;top:118px;right:14px;z-index:31;width:250px;background:#fbf8f2;color:#1d2230;border-radius:13px;box-shadow:0 8px 30px #0006;padding:12px;font:14px system-ui,"Noto Sans JP",sans-serif}
#life-menu[hidden]{display:none} #life-menu button{display:block;width:100%;text-align:left;margin:4px 0;padding:9px 11px;border:1px solid #d8cdb8;border-radius:9px;background:#fff;font:inherit;cursor:pointer} #life-menu .lm-t{font-weight:700;margin-bottom:4px}
#life-prompt{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:30;pointer-events:auto;background:#1c2330ee;color:#fff;border:1px solid #f1c48a88;border-radius:12px;padding:10px 16px;font:15px system-ui,"Noto Sans JP",sans-serif;cursor:pointer;white-space:nowrap}
#life-prompt[hidden]{display:none} #life-prompt kbd{background:#f1c48a;color:#222;border-radius:5px;padding:1px 7px;margin-right:7px;font-weight:700}
#life-in{position:fixed;inset:0;z-index:29;pointer-events:none;font:14px system-ui,"Noto Sans JP",sans-serif}
#life-in[hidden]{display:none}
#life-in .li-acts{position:absolute;left:14px;bottom:14px;display:flex;flex-direction:column;gap:6px;pointer-events:auto;max-width:280px}
#life-in .li-acts b{color:#fff;text-shadow:0 1px 3px #000}
#life-in .li-acts button{background:#1c2330e8;color:#fff;border:1px solid #f1c48a88;border-radius:10px;padding:10px 13px;font:inherit;text-align:left;cursor:pointer}
#life-in .li-acts button.hot{background:#c0632b}
#life-in .li-pad{position:absolute;right:14px;bottom:14px;display:grid;grid-template-columns:repeat(3,52px);gap:6px;pointer-events:auto}
#life-in .li-pad button{height:52px;border-radius:12px;border:1px solid #ffffff55;background:#1c2330cc;color:#fff;font-size:20px;touch-action:none}
#life-in .li-help{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:#1c2330cc;color:#fff;border-radius:10px;padding:6px 12px;font-size:12px}
#life-toast{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:45;background:#1c2330ee;color:#fff;border-radius:12px;padding:12px 18px;font:15px system-ui,"Noto Sans JP",sans-serif;max-width:80vw;text-align:center;pointer-events:none;opacity:0;transition:opacity .4s}
#life-toast.on{opacity:1}
#life-ask{position:fixed;inset:0;z-index:55;display:grid;place-items:center;background:#0006;font:15px system-ui,"Noto Sans JP",sans-serif} #life-ask[hidden]{display:none}
#life-ask .la-box{background:#fbf8f2;color:#1d2230;border-radius:14px;padding:18px 20px;max-width:min(420px,88vw);box-shadow:0 10px 40px #0007} #life-ask p{margin:0 0 14px;line-height:1.6}
#life-ask .la-row{display:flex;gap:8px;justify-content:flex-end} #life-ask button{padding:10px 16px;border-radius:10px;font:inherit;cursor:pointer;border:2px solid #d8cdb8;background:#fff;color:#1d2230} #life-ask .la-ok{background:#c0632b;border-color:#c0632b;color:#fff;font-weight:700}
#life-fade{position:fixed;inset:0;z-index:60;background:#05070c;color:#fff;display:grid;place-items:center;font:18px system-ui,"Noto Sans JP",sans-serif;opacity:0;pointer-events:none;transition:opacity 1s}
#life-fade.on{opacity:1;pointer-events:auto}
body.life-setup #walk-ui,body.life-indoor #walk-ui{display:none!important}
body.life-setup #life-hud,body.life-setup #life-prompt{display:none}
@media (max-width:720px){ #life-ui .lf-card{top:auto;bottom:10px;left:10px;width:calc(100% - 20px);max-height:58vh} #life-hud{top:auto;bottom:178px;right:10px;min-width:0} #life-menu{top:auto;bottom:240px;right:10px} }
/* メニュー（index.html） */
#life-note .ln-slot{display:flex;align-items:center;gap:10px;margin:8px 0;padding:10px 12px;border:2px solid var(--rule,#d3d9e1);border-radius:12px;background:#fff;cursor:pointer}
#life-note .ln-slot.on{border-color:#c0632b;background:#fff4ec}
#life-note .ln-slot b{display:block} #life-note .ln-slot small{color:#556173} #life-note .ln-slot .ln-x{margin-left:auto;display:flex;gap:6px}
#life-note .ln-slot .ln-x button{padding:5px 9px;border:1px solid #d3d9e1;border-radius:8px;background:#fff;font:inherit;font-size:12px;cursor:pointer}
#life-note .ln-imp{margin-top:6px;font-size:13px}
.mode-opt[data-mode="life"] .mi{ --lc:#c0632b; } #menu[data-mode="life"]{ --lc:#c0632b; }
`;
  function css(){ if(el("life-css")) return; const s = document.createElement("style"); s.id = "life-css"; s.textContent = CSS; document.head.appendChild(s); }
  let toastT = null;
  function toast(t, ms){ let e = el("life-toast"); if(!e){ e = document.createElement("div"); e.id = "life-toast"; document.body.appendChild(e); } e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), ms || 3200); }
  function ask(text, okLab, noLab){ return new Promise((res) => { let e = el("life-ask"); if(!e){ e = document.createElement("div"); e.id = "life-ask"; document.body.appendChild(e); }
    e.innerHTML = '<div class="la-box" role="dialog" aria-modal="true"><p>' + esc(text) + '</p><div class="la-row"><button type="button" class="la-no">' + esc(noLab || "やめる") + '</button><button type="button" class="la-ok">' + esc(okLab || "はい") + "</button></div></div>"; e.hidden = false;
    const done = (v) => { e.hidden = true; e.innerHTML = ""; res(v); };
    e.querySelector(".la-ok").addEventListener("click", () => done(true)); e.querySelector(".la-no").addEventListener("click", () => done(false)); setTimeout(() => { try { e.querySelector(".la-ok").focus(); } catch(_){} }, 30); }); }
  function fade(v, text){ let e = el("life-fade"); if(!e){ e = document.createElement("div"); e.id = "life-fade"; document.body.appendChild(e); } e.textContent = text || ""; e.classList.toggle("on", !!v); }

  /* ---------- メニュー（index.html）: 乗り物の列に「岡山で生活」、保存枠の一覧 ---------- */
  let sel = 1;
  function slotLine(n){ const d = slotGet(n);
    if(!d) return '<div class="ln-slot' + (sel === n ? " on" : "") + '" data-slot="' + n + '"><span><b>枠 ' + n + '：空き</b><small>新しく生活を始めます</small></span></div>';
    const h = homeOf(d.home);
    return '<div class="ln-slot' + (sel === n ? " on" : "") + '" data-slot="' + n + '"><span><b>枠 ' + n + '：' + esc(d.name) + '（' + (d.day + 1) + '日目）</b><small>' + dateText(d.day) + ' ' + hm(d.clock) + ' ・ ' + esc(h.town) + ' ・ 所持金 ' + yen(d.money) + '</small></span><span class="ln-x"><button type="button" data-exp="' + n + '">書き出す</button><button type="button" data-del="' + n + '">消す</button></span></div>'; }
  function menuRender(){ const box = el("life-slots"); if(!box) return; box.innerHTML = [1, 2, 3].map(slotLine).join(""); }
  function menuInit(){
    css();
    const walkBtn = document.querySelector('.mode-opt[data-mode="walk"]');
    if(walkBtn && !document.querySelector('.mode-opt[data-mode="life"]')){
      const b = document.createElement("button"); b.type = "button"; b.className = "mode-opt"; b.dataset.mode = "life";
      b.innerHTML = '<i class="mi"><svg class="ic"><use href="#ic-life"/></svg></i><span class="mt"><b>岡山で生活</b><small>移住して暮らす・家・お金・セーブ</small></span>';
      walkBtn.after(b);
      const sym = document.querySelector("svg symbol#ic-walk");
      if(sym && !document.getElementById("ic-life")){ const s = document.createElementNS("http://www.w3.org/2000/svg", "symbol"); s.id = "ic-life"; s.setAttribute("viewBox", "0 0 24 24");
        s.innerHTML = '<path d="M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-5.5h4V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'; sym.parentNode.appendChild(s); }
    }
    const wn = el("walk-note");
    if(wn && !el("life-note")){
      const d = document.createElement("div"); d.id = "life-note"; d.style.display = "none";
      d.innerHTML = '<p>岡山に引っ越してきたところから始まります。名前と見た目を決め、安めの部屋を選んで、家の前から生活スタート。電車・バス・タクシーで移動でき、家で寝ると次の朝になって保存されます。買い物・仕事・お金・車は、これから順に増えます。</p><div id="life-slots"></div><div class="ln-imp"><label>保存ファイルを読み込む <input type="file" id="life-import" accept="application/json,.json"></label></div>';
      wn.after(d);
      try { sel = store().last || 1; } catch(e){}
      menuRender();
      d.addEventListener("click", (e) => {
        const ex = e.target.closest("[data-exp]"), del = e.target.closest("[data-del]"), s = e.target.closest("[data-slot]");
        if(ex){ e.stopPropagation(); exportSlot(Number(ex.dataset.exp)); return; }
        if(del){ e.stopPropagation(); const n = Number(del.dataset.del), q = slotGet(n); if(q) ask("枠 " + n + "（" + q.name + "）の生活を消しますか？ 元に戻せません。", "消す").then(ok => { if(!ok) return; slotPut(n, null); menuRender(); if(typeof applyMenu === "function") applyMenu(); }); return; }
        if(s){ sel = Number(s.dataset.slot); menuRender(); if(typeof applyMenu === "function") applyMenu(); }
      });
      el("life-import").addEventListener("change", async (e) => { const f = e.target.files && e.target.files[0]; if(!f) return;
        try { const j = JSON.parse(await f.text()); if(!j || j.kind !== "okaden-life" || !j.data || !j.data.name) throw new Error("形式");
          const n = sel; if(slotGet(n) && !(await ask("枠 " + n + " を読み込んだ生活で置き換えますか？", "置き換える"))){ e.target.value = ""; return; }
          slotPut(n, j.data); menuRender(); if(typeof applyMenu === "function") applyMenu(); toast("枠 " + n + " に読み込みました。");
        } catch(err){ toast("読み込めませんでした（「岡山で生活」の保存ファイルではないようです）。"); } e.target.value = ""; });
    }
  }
  function exportSlot(n){ const d = slotGet(n); if(!d) return; const blob = new Blob([JSON.stringify({ kind:"okaden-life", v:1, data:d }, null, 1)], { type:"application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "okayama-life-" + n + "-" + (d.day + 1) + "日目.json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  function menuLabel(){ const d = slotGet(sel); return d ? "枠 " + sel + "：" + d.name + "（" + (d.day + 1) + "日目）" : "枠 " + sel + "：新しく始める"; }
  function startLabel(){ return slotGet(sel) ? "続きから暮らす" : "岡山での生活をはじめる"; }
  function go(){ const p = new URLSearchParams({ m:"walk", life:String(sel) }); if(!slotGet(sel)) p.set("fresh", "1"); const v = QS.get("v"); if(v) p.set("v", v);
    const j = store(); j.last = sel; storeSave(j); location.href = "play.html?" + p; }

  /* ---------- 始める（play.html） ---------- */
  function boot(){
    on = true; css(); origFov = camera.fov;
    const saved = fresh ? null : slotGet(slot);
    keysInit();
    if(saved){ P = saved; home = homeOf(P.home); door = findDoor(home);
      try { Walk.start({ at: P.pos && !P.pos.in ? P.pos : door || undefined, clock: P.clock }); } catch(e){ console.error(e); Walk.start(); }
      applyLook(); lastDay = P.day; document.title = "岡山で生活 — OKADEN 岡山シミュレーター";
      hud(); placeDoorMesh();
      if(P.pos && P.pos.in){ enterHome(true); toast(P.wake ? "おはようございます。" + dateText(P.day) + "、" + hm(P.clock) + "です。" : "家の中から続けます。", 4200); P.wake = false; }
      else toast(dateText(P.day) + " " + hm(P.clock) + "　" + P.name + "さんの生活の続きです。");
      return;
    }
    // 新しく: 最初の候補の家の前で見た目を決める
    P = { v:1, name:"", origin:ORIGINS[0], age:"young", sex:"m", outfit:"casual", char:"", color:0, hair:1, home:HOMES[0].id, money:30000, bank:250000, day:0, clock:9 * 3600, pos:null, car:{ kind:"軽自動車（中古・白）", fuel:0.6 }, made:Date.now(), saved:0, play:0, log:[] };
    home = HOMES[0]; door = findDoor(home);
    Walk.start({ at: door || undefined, clock: P.clock });
    document.title = "岡山で生活 — OKADEN 岡山シミュレーター"; pickChar(); setup(0);
  }

  /* ---------- 設定の画面（4 段） ---------- */
  function pickChar(){ if(!hkOk()) return; const L = charList(P.sex, P.age, P.outfit); const cur = (typeof HumanKit !== "undefined" ? HumanKit.chars : []).findIndex(c => c.name === P.char);
    if(!L.includes(cur) && L.length){ P.char = HumanKit.chars[L[0]].name; } applyLook(); }
  const hkOk = () => typeof HumanKit !== "undefined" && HumanKit.ok && HumanKit.chars.length > 0;
  function applyLook(){ if(!hkOk()) return; try { Walk.life.setLook(lookOf(P)); } catch(e){} }
  function setup(step){
    setupStep = step; mode = "setup"; document.body.classList.add("life-setup");
    let u = el("life-ui"); if(!u){ u = document.createElement("div"); u.id = "life-ui"; document.body.appendChild(u); }
    const steps = '<div class="lf-steps">' + [0, 1, 2, 3].map(i => '<i class="' + (i <= step ? "on" : "") + '"></i>').join("") + "</div>";
    const opt = (k, v, lab) => '<button type="button" class="lf-opt' + (P[k] === v ? " on" : "") + '" data-k="' + k + '" data-v="' + esc(v) + '">' + esc(lab) + "</button>";
    let h = "";
    if(step === 0){
      h = '<h2>岡山へようこそ</h2><p class="lf-sub">引っ越してきたばかりのあなたについて教えてください。</p>' + steps +
        '<label class="lf-f" for="lf-name">名前（12 文字まで）</label><input type="text" id="lf-name" maxlength="12" autocomplete="off" value="' + esc(P.name) + '" placeholder="例: 岡山 太郎">' +
        '<label class="lf-f" for="lf-origin">どこから来た？</label><select id="lf-origin">' + ORIGINS.map(o => "<option" + (o === P.origin ? " selected" : "") + ">" + o + "</option>").join("") + "</select>" +
        '<label class="lf-f">年代</label><div class="lf-row">' + AGES.map(a => opt("age", a[0], a[1])).join("") + "</div>" +
        '<label class="lf-f">性別</label><div class="lf-row">' + opt("sex", "m", "男性") + opt("sex", "f", "女性") + "</div>" +
        '<div class="lf-nav"><button type="button" class="lf-go" id="lf-next">見た目を決める</button></div>';
    } else if(step === 1){
      const L = hkOk() ? charList(P.sex, P.age, P.outfit) : [], cur = hkOk() ? HumanKit.chars.findIndex(c => c.name === P.char) : -1, k = Math.max(0, L.indexOf(cur)), ch = hkOk() ? HumanKit.chars[cur] : null;
      h = '<h2>見た目</h2><p class="lf-sub">右の画面で確かめながら選べます。</p>' + steps +
        '<label class="lf-f">服装</label><div class="lf-row">' + OUTFITS.map(o => opt("outfit", o[0], o[1])).join("") + "</div>" +
        '<label class="lf-f">顔・体つき（' + (k + 1) + " / " + L.length + '）</label><div class="lf-row"><button type="button" class="lf-opt" id="lf-prev">‹ 前</button><button type="button" class="lf-opt" id="lf-nxt">次 ›</button></div>' +
        '<label class="lf-f">服の色' + (ch && ch.tintable ? "" : "（この人の服は色を変えられません）") + '</label><div class="lf-row">' + COLORS.map((c, i) => '<button type="button" class="lf-opt lf-sw' + (P.color === i ? " on" : "") + '" data-col="' + i + '" title="' + c[0] + '" aria-label="' + c[0] + '" style="background:rgb(' + c[1].map(v => Math.round(Math.min(1, v) * 230)).join(",") + ')"' + (ch && ch.tintable ? "" : " disabled") + "></button>").join("") + "</div>" +
        '<label class="lf-f" for="lf-hair">髪の明るさ</label><input type="range" id="lf-hair" min="0.6" max="1.6" step="0.05" value="' + (P.hair ?? 1) + '" style="width:100%">' +
        '<div class="lf-nav"><button type="button" class="lf-back" data-goto="0">戻る</button><button type="button" class="lf-go" id="lf-next">住む家を選ぶ</button></div>';
    } else if(step === 2){
      h = '<h2>住む家を選ぶ</h2><p class="lf-sub">最初はお金があまりないので、安めの古い部屋から選びます。押すとその家の前へ移ります。</p>' + steps +
        HOMES.map(o => { const dd = findDoor(o), st = dd ? nearStops(dd.x, dd.z).slice(0, 2) : [], eki = dd ? Math.hypot(dd.x, dd.z) : 0;
          return '<button type="button" class="lf-home' + (P.home === o.id ? " on" : "") + '" data-home="' + o.id + '"><span class="lf-rent">月 ' + yen(o.rent) + '</span><b>' + esc(o.town) + "</b><small>" + esc(o.kind) + "・" + esc(o.lay) + "・約" + o.m2 + "㎡・" + o.built + "年築（築" + (2027 - o.built) + "年）<br>" + esc(o.park) + "<br>" +
            (st.length ? "最寄り: " + st.map(s => esc(s.name) + (s.kind ? s.kind : "") + " 歩いて約" + walkMin(s.d) + "分").join("・") + "<br>" : "") + (dd ? "岡山駅前から直線で約 " + (eki / 1000).toFixed(1) + " km・" : "") + esc(o.note) + (dd ? "" : "<br>（玄関の場所が見つかりませんでした）") + "</small></button>"; }).join("") +
        '<p class="lf-note">物件は架空です。家賃・築年は、アットホームの岡山市北区の家賃相場（1K 平均 4.28 万円、2026 年 12 月に確認）より安い古い部屋として決めました。初期費用は払い済みとします。</p>' +
        '<div class="lf-nav"><button type="button" class="lf-back" data-goto="1">戻る</button><button type="button" class="lf-go" id="lf-next">確かめる</button></div>';
    } else {
      const o = homeOf(P.home);
      h = '<h2>これで始めます</h2><p class="lf-sub">' + esc(P.origin) + "から岡山へ。今日は引っ越しの日です。</p>" + steps +
        '<div class="lf-sum"><div><span>名前</span><b>' + esc(P.name) + '</b></div><div><span>住む家</span><b>' + esc(o.town) + "・" + esc(o.lay) + '</b></div><div><span>家賃</span><b>月 ' + yen(o.rent) + '</b></div><div><span>財布</span><b>' + yen(P.money) + '</b></div><div><span>銀行の残高</span><b>' + yen(P.bank) + '</b></div><div><span>車</span><b>' + esc(P.car.kind) + '</b></div><div><span>始まり</span><b>' + dateText(0) + " " + hm(P.clock) + "</b></div></div>" +
        '<label class="lf-f">保存する枠</label><div class="lf-row">' + [1, 2, 3].map(n => '<button type="button" class="lf-opt' + (slot === n ? " on" : "") + '" data-slotsel="' + n + '">枠 ' + n + (slotGet(n) ? "（上書き）" : "") + "</button>").join("") + "</div>" +
        '<p class="lf-note">家の前から始まります。玄関に近づいて F（スマホは画面の「家に入る」）で家の中へ。家の中の布団で寝ると次の朝 7:00 になり、自動で保存されます。</p>' +
        '<div class="lf-nav"><button type="button" class="lf-back" data-goto="2">戻る</button><button type="button" class="lf-go" id="lf-next">岡山での生活をはじめる</button></div>';
    }
    u.innerHTML = '<div class="lf-card" role="dialog" aria-label="岡山で生活の準備">' + h + "</div>";
    const nx = el("lf-next");
    const nameOk = () => { const v = (el("lf-name") || {}).value; if(v !== undefined) P.name = v.trim(); if(nx && step === 0) nx.disabled = !P.name; };
    if(step === 0){ nameOk(); el("lf-name").addEventListener("input", nameOk); el("lf-origin").addEventListener("change", (e) => { P.origin = e.target.value; }); setTimeout(() => { try { el("lf-name").focus(); } catch(e){} }, 50); }
    u.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => { nameOk(); P[b.dataset.k] = b.dataset.v; pickChar(); setup(step); }));
    u.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => setup(Number(b.dataset.goto))));
    u.querySelectorAll("[data-col]").forEach(b => b.addEventListener("click", () => { P.color = Number(b.dataset.col); applyLook(); setup(step); }));
    u.querySelectorAll("[data-slotsel]").forEach(b => b.addEventListener("click", () => { slot = Number(b.dataset.slotsel); setup(step); }));
    if(step === 1){
      const cyc = (d) => { if(!hkOk()) return; const L = charList(P.sex, P.age, P.outfit), cur = HumanKit.chars.findIndex(c => c.name === P.char); let k = L.indexOf(cur); k = (k + d + L.length) % L.length; P.char = HumanKit.chars[L[k]].name; applyLook(); setup(step); };
      el("lf-prev").addEventListener("click", () => cyc(-1)); el("lf-nxt").addEventListener("click", () => cyc(1));
      el("lf-hair").addEventListener("input", (e) => { P.hair = Number(e.target.value); applyLook(); });
    }
    u.querySelectorAll("[data-home]").forEach(b => b.addEventListener("click", () => { P.home = b.dataset.home; home = homeOf(P.home); door = findDoor(home); if(door) Walk.life.teleport(door.x, door.z, door.yaw + Math.PI, door.y); setup(step); }));
    if(nx) nx.addEventListener("click", () => { nameOk(); if(step === 0 && !P.name) return;
      if(step < 3){ if(step === 1){ home = homeOf(P.home); door = findDoor(home); if(door) Walk.life.teleport(door.x, door.z, door.yaw + Math.PI, door.y); } setup(step + 1); return; }
      if(slotGet(slot)) ask("枠 " + slot + " の生活を新しい生活で上書きしますか？ 前の生活は消えます。", "上書きして始める").then(ok => { if(ok) startLife(); }); else startLife(); });
    preview = 0;
  }
  function startLife(){
    const u = el("life-ui"); if(u) u.innerHTML = ""; document.body.classList.remove("life-setup"); mode = "out"; window.__camfix = null; restoreFov();
    home = homeOf(P.home); door = findDoor(home);
    if(door) Walk.life.teleport(door.x, door.z, door.yaw + Math.PI, door.y);
    lastDay = P.day; hud(); placeDoorMesh(); save("start");
    const u2 = new URL(location.href); u2.searchParams.set("life", String(slot)); u2.searchParams.delete("fresh"); history.replaceState(null, "", u2);
    toast(dateText(P.day) + "。" + P.name + "さん、岡山での生活が始まりました。まずは後ろの家に入ってみましょう（F）。", 6000);
  }
  function restoreFov(){ if(origFov && camera.fov !== origFov){ camera.fov = origFov; camera.updateProjectionMatrix(); } }

  /* ---------- 上の表示（名前・日付・お金） ---------- */
  function hud(){
    let h = el("life-hud"); if(!h){ h = document.createElement("div"); h.id = "life-hud"; document.body.appendChild(h);
      h.innerHTML = '<div class="lh-n" id="lh-n"></div><div class="lh-d" id="lh-d"></div><div class="lh-m" id="lh-m"></div><button type="button" id="lh-menu">生活メニュー</button>';
      el("lh-menu").addEventListener("click", () => lifeMenu()); }
    hudTick(true);
  }
  let hudKey = "";
  function hudTick(force){
    if(!P || !el("lh-n")) return;
    const day = P.day + Math.floor(S.clock / 86400), t = S.clock;
    const key = day + "|" + Math.floor(t / 60) + "|" + P.money + "|" + P.bank + "|" + mode;
    if(!force && key === hudKey) return; hudKey = key;
    el("lh-n").textContent = P.name + "（" + (day + 1) + "日目）";
    el("lh-d").textContent = dateText(day) + " " + hm(t) + (mode === "in" ? "・家の中" : "");
    el("lh-m").textContent = "財布 " + yen(P.money) + "　銀行 " + yen(P.bank);
  }
  function lifeMenu(){
    let m = el("life-menu"); if(!m){ m = document.createElement("div"); m.id = "life-menu"; document.body.appendChild(m); }
    if(!m.hidden && m.innerHTML){ m.hidden = true; return; }
    const o = homeOf(P.home), dd = door ? Math.hypot(door.x - (Walk.where ? Walk.where.x : door.x), door.z - (Walk.where ? Walk.where.z : door.z)) : 0;
    m.innerHTML = '<div class="lm-t">' + esc(P.name) + "さん（" + esc(P.origin) + "から）</div><small>家: " + esc(o.town) + "・" + esc(o.lay) + "・家賃 月 " + yen(o.rent) + "<br>車: " + esc(P.car.kind) + "（家の駐車場）" + (mode === "out" && door ? "<br>家まで直線で約 " + Math.round(dd) + " m" : "") + "</small>" +
      '<button type="button" data-a="save">今すぐ保存（枠 ' + slot + "）</button>" + '<button type="button" data-a="exp">保存ファイルを書き出す</button>' +
      (mode === "out" && door && !Walk.life.busy ? '<button type="button" data-a="home">家の前へ戻る（試し版の近道）</button>' : "") +
      '<button type="button" data-a="menu">保存してメニューへ戻る</button><button type="button" data-a="close">閉じる</button>';
    m.hidden = false;
    m.onclick = (e) => { const a = e.target.closest("[data-a]"); if(!a) return; const k = a.dataset.a; m.hidden = true;
      if(k === "save"){ toast(save("manual") ? "枠 " + slot + " に保存しました。" : "保存できませんでした（ブラウザの保存領域がいっぱいか、使えません）。"); }
      else if(k === "exp"){ save("manual"); exportSlot(slot); }
      else if(k === "home" && door){ fade(true, "家へ帰ります…"); setTimeout(() => { Walk.life.teleport(door.x, door.z, door.yaw + Math.PI, door.y); fade(false); }, 900); }
      else if(k === "menu"){ save("menu"); location.href = "./"; } };
  }

  /* ---------- 保存 ---------- */
  function save(why){
    if(!P || !P.name) return false;
    const day = P.day + Math.floor(S.clock / 86400), clock = ((S.clock % 86400) + 86400) % 86400;
    const w = Walk.where, inside = mode === "in";
    const pos = inside ? { in:true } : w && !Walk.life.busy ? { x:+w.x.toFixed(2), z:+w.z.toFixed(2), y:+Walk.life.y.toFixed(2), yaw:+Walk.life.yaw.toFixed(3) } : door ? { x:door.x, z:door.z, y:door.y, yaw:door.yaw + Math.PI } : null;
    const d = Object.assign({}, P, { day, clock, pos, saved:Date.now(), play:Math.round(P.play + playT) });
    delete d._door; playT = 0; P.play = d.play;
    return slotPut(slot, d);   // P.day はこの回の始まりの日のまま（S.clock は始まりからの通しの秒。運行が使うので書き換えない）
  }
  addEventListener("pagehide", () => { if(on && P && P.name && mode !== "setup") save("leave"); });

  /* ---------- 玄関（自分の家の扉） ---------- */
  let doorMesh = null;
  function placeDoorMesh(){
    if(doorMesh){ doorMesh.parent && doorMesh.parent.remove(doorMesh); doorMesh = null; }
    if(!door) return;
    const g = new THREE.Group(), dx = Math.sin(door.yaw), dz = Math.cos(door.yaw);
    // 壁の面: 立っている所から向いた方へ最初に建物になる所
    let d = 0.4; while(d < 4 && Car.pedestrianSurface(door.x + dx * d, door.z + dz * d) !== 9) d += 0.1;
    const wood = new THREE.MeshStandardMaterial({ color:0x6b4a32, roughness:0.7 }), frame = new THREE.MeshStandardMaterial({ color:0x9aa0a6, roughness:0.5, metalness:0.4 });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.02, 0.06), wood); leaf.position.set(0, 1.01, 0); g.add(leaf);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.12, 0.04), frame); fr.position.set(0, 1.06, 0.025); g.add(fr);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), frame); knob.position.set(0.33, 1.0, -0.06); g.add(knob);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), new THREE.MeshBasicMaterial({ map:nameTex(P.name) })); plate.position.set(0, 1.62, -0.035); plate.rotation.y = Math.PI; g.add(plate);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), new THREE.MeshStandardMaterial({ color:0xfff2c8, emissive:0xffe2a0, emissiveIntensity:0.8 })); lamp.position.set(-0.62, 2.0, -0.05); g.add(lamp);
    g.position.set(door.x + dx * (d - 0.04), door.y, door.z + dz * (d - 0.04)); g.rotation.y = door.yaw; g.name = "lifeDoor";
    scene.add(g); doorMesh = g;
  }
  function nameTex(t){ const c = document.createElement("canvas"); c.width = 256; c.height = 86; const x = c.getContext("2d"); x.fillStyle = "#f4efe4"; x.fillRect(0, 0, 256, 86); x.strokeStyle = "#8a7c62"; x.lineWidth = 6; x.strokeRect(3, 3, 250, 80);
    x.fillStyle = "#2a241b"; x.font = "bold 44px 'Noto Serif JP','Hiragino Mincho ProN',serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(t || "").slice(0, 6), 128, 46);
    const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx; }

  /* ---------- 家の中（1K の部屋。形はコードで作る） ---------- */
  const IN = { x:0, z:-5.6, yaw:Math.PI, pitch:-0.05, keys:new Set(), press:new Map(), light:true, curtain:false, boxes:3 };
  let room = null, roomY = 0, roomCol = [], roomActs = [], roomLights = [];
  function texCanvas(w, h, draw, rx, ry){ const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.encoding = THREE.sRGBEncoding; try { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch(e){} return t; }
  function noiseFill(x, w, h, base, amt, n){ x.fillStyle = base; x.fillRect(0, 0, w, h); for(let i = 0; i < n; i++){ const v = Math.random(); x.fillStyle = "rgba(" + (v < 0.5 ? "0,0,0," : "255,255,255,") + (Math.random() * amt).toFixed(3) + ")"; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
  function buildRoom(){
    if(room) return room;
    const g = new THREE.Group(); g.name = "lifeRoom"; roomCol = []; roomActs = []; roomLights = [];
    const H = 2.4, X0 = -1.35, X1 = 1.35, ZE = -0.9, ZK = -3.4, ZR = -7.0;   // 玄関 0〜−0.9、台所 −0.9〜−3.4、洋室 −3.4〜−7.0（z は奥へ負）
    const M = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness:0.8, metalness:0, envMapIntensity:0.12 }, o));   // 外の空が映り込んで白い面が青く見えたので弱める
    const floorT = texCanvas(512, 512, (x, w, h) => { for(let i = 0; i < 8; i++){ const c = 150 + Math.random() * 30; x.fillStyle = "rgb(" + (c + 30) + "," + (c - 5) + "," + (c - 50) + ")"; x.fillRect(i * 64, 0, 64, h); for(let k = 0; k < 40; k++){ x.fillStyle = "rgba(90,55,25," + (Math.random() * 0.18).toFixed(2) + ")"; x.fillRect(i * 64 + Math.random() * 64, 0, 1 + Math.random() * 2, h); } x.fillStyle = "rgba(60,35,15,.55)"; x.fillRect(i * 64, 0, 2, h); const cut = Math.random() * h; x.fillRect(i * 64, cut, 64, 2); } }, 1.2, 1.2);
    const wallT = texCanvas(256, 256, (x, w, h) => noiseFill(x, w, h, "#efebe3", 0.06, 2500), 3, 3);
    const tileT = texCanvas(256, 256, (x, w, h) => { x.fillStyle = "#8c8a86"; x.fillRect(0, 0, w, h); x.fillStyle = "#6f6d69"; for(let i = 0; i <= 4; i++){ x.fillRect(i * 64 - 1, 0, 3, h); x.fillRect(0, i * 64 - 1, w, 3); } }, 2, 1);
    const tatamiT = texCanvas(256, 512, (x, w, h) => { x.fillStyle = "#c7bd84"; x.fillRect(0, 0, w, h); for(let i = 0; i < h; i += 3){ x.fillStyle = "rgba(90,85,30," + (0.08 + Math.random() * 0.08).toFixed(2) + ")"; x.fillRect(0, i, w, 1); } x.fillStyle = "#3d4a3a"; x.fillRect(0, 0, 14, h); x.fillRect(w - 14, 0, 14, h); }, 1, 1);
    const wallM = M({ map:wallT, roughness:0.95 }), floorM = M({ map:floorT, roughness:0.55 }), ceilM = M({ color:0xf3f1ec, roughness:0.95 }), tileM = M({ map:tileT, roughness:0.7 });
    const box = (w, h, d, x, y, z, mat, col, shadow) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow !== false; m.receiveShadow = true; g.add(m); if(col) roomCol.push({ x0:x - w / 2, x1:x + w / 2, z0:z - d / 2, z1:z + d / 2 }); return m; };
    // 床・天井・外壁（厚さ 0.2）
    box(X1 - X0, 0.1, ZE - ZR, 0, -0.05, (ZE + ZR) / 2, floorM, false);
    box(X1 - X0, 0.1, -ZE, 0, -0.17, ZE / 2, tileM, false);
    box(X1 - X0 + 0.4, 0.2, -ZR + 0.4, 0, H + 0.1, ZR / 2, ceilM, false);
    box(0.2, H + 0.4, -ZR + 0.4, X0 - 0.1, H / 2, ZR / 2, wallM, true); box(0.2, H + 0.4, -ZR + 0.4, X1 + 0.1, H / 2, ZR / 2, wallM, true);
    box(X1 - X0, H + 0.4, 0.2, 0, H / 2, 0.1, wallM, true);
    // 奥の壁と窓（腰窓 幅 1.6 m）
    box(X1 - X0, 0.85, 0.2, 0, 0.425, ZR - 0.1, wallM, true); box(X1 - X0, 0.45, 0.2, 0, H - 0.225, ZR - 0.1, wallM, true);
    box(0.55, 1.1, 0.2, X0 + 0.275, 1.4, ZR - 0.1, wallM, true); box(0.55, 1.1, 0.2, X1 - 0.275, 1.4, ZR - 0.1, wallM, true);
    const sashM = M({ color:0xb9bfc4, metalness:0.15, roughness:0.45 });
    box(1.6, 0.04, 0.12, 0, 0.87, ZR - 0.06, sashM); box(1.6, 0.04, 0.12, 0, 1.93, ZR - 0.06, sashM); box(0.04, 1.08, 0.12, 0, 1.4, ZR - 0.06, sashM);
    const skyM = new THREE.MeshBasicMaterial({ color:0x9cc4e6 }); const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.08), skyM); sky.position.set(0, 1.4, ZR - 0.17); g.add(sky); room_sky = skyM;
    const curT = texCanvas(128, 256, (x, w, h) => { x.fillStyle = "#c9d3c4"; x.fillRect(0, 0, w, h); for(let i = 0; i < w; i += 8){ x.fillStyle = "rgba(0,0,0," + (0.05 + 0.07 * Math.abs(Math.sin(i / 8))).toFixed(2) + ")"; x.fillRect(i, 0, 4, h); } });
    const curM = M({ map:curT, roughness:1, side:THREE.DoubleSide }); curL = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), curM); curR = curL.clone(); g.add(curL, curR);
    box(2.0, 0.03, 0.03, 0, 2.1, ZR + 0.08, sashM, false, false);
    // 台所と洋室の間の壁（扉の開口 0.8 m）
    box(0.95, H, 0.12, X0 + 0.475, H / 2, ZK, wallM, true); box(0.95, H, 0.12, X1 - 0.475, H / 2, ZK, wallM, true); box(0.8, 0.4, 0.12, 0, H - 0.2, ZK, wallM, false);
    // 洋室の扉（開いたまま）
    const doorM = M({ color:0xd8c7a8, roughness:0.6 }); const dl = box(0.04, 2.0, 0.78, -0.4 - 0.02 + 0.02, 1.0, ZK - 0.42, doorM, false); dl.position.x = -0.38;
    // 玄関: 上がりかまち・靴箱・扉
    box(X1 - X0, 0.12, 0.06, 0, -0.06, ZE, M({ color:0x5a3e28, roughness:0.5 }), false);
    box(0.4, 1.0, 0.8, X1 - 0.2, 0.5, -0.45, M({ color:0xe4dccc, roughness:0.6 }), true);
    const fd = box(0.9, 2.05, 0.05, -0.2, 0.9, 0.0, M({ color:0x6b4a32, roughness:0.7 }), false); roomActs.push({ k:"out", lab:"外に出る", x:-0.2, z:-0.25, r:1.3 });
    box(0.05, 0.05, 0.1, 0.17, 0.95, -0.05, sashM, false, false);
    // 台所（流し台 1.2 m・コンロ 1 口・吊り戸棚）
    const cab = M({ color:0xf0ece4, roughness:0.6 }), steel = M({ color:0xb8bcc0, metalness:0.25, roughness:0.35 });
    box(0.6, 0.85, 1.5, X1 - 0.3, 0.425, -2.0, cab, true); box(0.62, 0.03, 1.52, X1 - 0.3, 0.865, -2.0, steel);
    box(0.4, 0.02, 0.45, X1 - 0.32, 0.87, -1.7, M({ color:0x8a8e92, metalness:0.2, roughness:0.4 }), false, false);
    box(0.06, 0.25, 0.04, X1 - 0.05, 1.0, -1.7, steel, false, false);
    const ih = box(0.36, 0.02, 0.36, X1 - 0.3, 0.885, -2.45, M({ color:0x15161a, roughness:0.2 }), false, false); ih.receiveShadow = true;
    box(0.35, 0.6, 1.5, X1 - 0.175, 1.95, -2.0, cab, false);
    roomActs.push({ k:"water", lab:"水を飲む", x:X1 - 0.7, z:-1.7, r:1.0 });
    // ユニットバスの扉（左の壁）
    box(0.04, 1.9, 0.7, X0 + 0.02, 0.95, -1.9, M({ color:0xf4f4f2, roughness:0.4 }), false); box(0.05, 0.12, 0.03, X0 + 0.05, 1.0, -1.65, steel, false, false);
    roomActs.push({ k:"bath", lab:"ユニットバス（シャワー）", x:X0 + 0.6, z:-1.9, r:1.0 });
    // 洋室: 布団・段ボール・押し入れ（クローゼット）・天井の照明
    const futon = box(1.0, 0.1, 2.0, X0 + 0.65, 0.05, -5.6, M({ color:0xf2f2ee, roughness:0.9 }), true); futon.castShadow = false;
    box(0.96, 0.08, 1.4, X0 + 0.65, 0.13, -5.85, M({ color:0x7d93b8, roughness:0.95 }), false);
    box(0.5, 0.12, 0.32, X0 + 0.65, 0.16, -4.78, M({ color:0xffffff, roughness:0.9 }), false);
    roomActs.push({ k:"sleep", lab:"布団で寝る（翌朝 7:00 まで・保存）", x:X0 + 0.65, z:-5.6, r:1.5 });
    const kraft = M({ color:0xb98d5c, roughness:0.9 }); boxesG = [];
    boxesG.push(box(0.5, 0.4, 0.4, X1 - 0.4, 0.2, -4.0, kraft, true), box(0.5, 0.4, 0.4, X1 - 0.4, 0.6, -4.05, kraft, false), box(0.45, 0.35, 0.4, X1 - 0.4, 0.175, -4.5, kraft, true));
    roomActs.push({ k:"boxes", lab:"段ボールを開ける", x:X1 - 0.6, z:-4.25, r:1.2 });
    box(0.62, H - 0.05, 1.7, X1 - 0.31, (H - 0.05) / 2, -6.05, M({ color:0xe9e1d0, roughness:0.6 }), true);
    for(const z of [-5.62, -6.48]) box(0.02, 1.9, 0.02, X1 - 0.63, 1.0, z, sashM, false, false);
    roomActs.push({ k:"closet", lab:"クローゼットを開ける", x:X1 - 0.9, z:-6.05, r:1.1 });
    box(0.5, 0.05, 0.5, 0, H - 0.03, -5.2, M({ color:0xffffff, emissive:0xfff3dd, emissiveIntensity:1.2 }), false, false);
    box(0.08, 0.12, 0.02, X0 + 0.02 + 0.05, 1.2, ZK - 0.2, cab, false, false);
    roomActs.push({ k:"light", lab:"電気をつける／消す", x:X0 + 0.5, z:ZK - 0.3, r:0.9 });
    roomActs.push({ k:"curtain", lab:"カーテンを開ける／閉める", x:0, z:ZR + 0.6, r:1.0 });
    // 灯り（天井の照明・台所の照明）。外の日の光は天井と壁でさえぎる
    const L1 = new THREE.PointLight(0xfff1dc, 0.95, 7.5, 2); L1.position.set(0, H - 0.25, -5.2); g.add(L1);
    const L2 = new THREE.PointLight(0xfff6ea, 0.6, 5, 2); L2.position.set(0, H - 0.2, -2.0); g.add(L2);
    const L3 = new THREE.PointLight(0xffefd2, 0.35, 3, 2); L3.position.set(0, H - 0.2, -0.45); g.add(L3);
    roomLights = [L1, L2, L3];
    room = g; curtain(false); return g;
  }
  let room_sky = null, curL = null, curR = null, boxesG = [];
  function curtain(open){ IN.curtain = open; if(!curL) return; const ZR = -7.0; curL.position.set(open ? -1.05 : -0.42, 1.35, ZR + 0.06); curR.position.set(open ? 1.05 : 0.42, 1.35, ZR + 0.06); curL.scale.x = curR.scale.x = open ? 0.35 : 1; }
  function skyColor(){ const h = (((S.clock % 86400) + 86400) % 86400) / 3600; if(h < 5 || h >= 19.5) return 0x0d1424; if(h < 6.5) return 0x8a7aa6; if(h < 16.5) return 0xa8cdea; if(h < 18) return 0xf0a36a; return 0x3c3f6a; }
  function setLights(){ const k = IN.light ? 1 : 0.04; const base = [0.95, 0.5, 0.3]; roomLights.forEach((l, i) => { l.intensity = base[i] * k; }); }
  function enterHome(wake){
    if(!door) return; const g = buildRoom();
    roomY = door.y - 40;   // 家の中は玄関の下に置いて描く（外からは見えない）
    g.position.set(door.x, roomY, door.z); g.rotation.y = door.yaw + Math.PI; if(!g.parent) scene.add(g);
    if(wake){ IN.x = -0.75; IN.z = -4.7; IN.yaw = -0.45; IN.pitch = -0.02; curtain(true); }   // 朝は布団の上から窓の方を見る（カーテンを開ける）
    else { IN.x = -0.2; IN.z = -0.55; IN.yaw = 0; IN.pitch = -0.08; }
    mode = "in"; document.body.classList.add("life-indoor"); setLights(); indoorUI(true); hudTick(true); save("enter");
  }
  function leaveHome(){
    mode = "out"; document.body.classList.remove("life-indoor"); indoorUI(false); window.__camfix = null; restoreFov();
    if(room && room.parent) room.parent.remove(room);
    if(door) Walk.life.teleport(door.x, door.z, door.yaw + Math.PI, door.y);
    save("leave-home"); hudTick(true);
  }
  function indoorUI(show){
    let u = el("life-in"); if(!u){ u = document.createElement("div"); u.id = "life-in"; document.body.appendChild(u);
      u.innerHTML = '<div class="li-help">W/S 前後・A/D 横・←→/マウスで見回す・F で近くの物を使う</div><div class="li-acts" id="li-acts"></div><div class="li-pad"><span></span><button type="button" data-k="w" aria-label="前へ">↑</button><span></span><button type="button" data-k="q" aria-label="左を向く">↶</button><button type="button" data-k="s" aria-label="後ろへ">↓</button><button type="button" data-k="e" aria-label="右を向く">↷</button></div>';
      u.querySelectorAll("[data-k]").forEach(b => { b.addEventListener("pointerdown", (e) => { IN.press.set(e.pointerId, b.dataset.k); try { b.setPointerCapture(e.pointerId); } catch(_){} e.preventDefault(); }); for(const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, (e) => IN.press.delete(e.pointerId)); });
      el("li-acts").addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if(b) act(b.dataset.act); });
    }
    u.hidden = !show; actsKey = "";
  }
  let actsKey = "";
  function nearAct(){ let best = null, bd = 9; for(const a of roomActs){ const d = Math.hypot(a.x - IN.x, a.z - IN.z); if(d < a.r + 0.3 && d < bd){ bd = d; best = a; } } return best; }
  function actsRender(){ const n = nearAct(), key = (n ? n.k : "") + IN.light + IN.curtain + IN.boxes; if(key === actsKey) return; actsKey = key;
    const L = [["sleep", "布団で寝る"], ["out", "外に出る"]]; const box = el("li-acts"); if(!box) return;
    box.innerHTML = (n ? '<button type="button" class="hot" data-act="' + n.k + '">F：' + esc(n.lab) + "</button>" : "<b>近くの物に寄ると使えます</b>") + L.filter(q => !n || q[0] !== n.k).map(q => '<button type="button" data-act="' + q[0] + '">' + q[1] + "</button>").join(""); }
  function act(k){
    if(k === "out") return leaveHome();
    if(k === "sleep") return sleep();
    if(k === "light"){ IN.light = !IN.light; setLights(); actsKey = ""; return; }
    if(k === "curtain"){ curtain(!IN.curtain); actsKey = ""; return; }
    if(k === "water"){ toast("蛇口の水を飲みました。冷蔵庫も食べ物もまだありません（買い物は次の段階で作ります）。"); return; }
    if(k === "bath"){ toast("ユニットバス。シャワーやお風呂は、次の段階で体力・身だしなみと一緒に作ります。"); return; }
    if(k === "closet"){ toast("空っぽのクローゼット。服は、買い物ができるようになったら増やせます。"); return; }
    if(k === "boxes"){ if(IN.boxes > 0){ IN.boxes--; const b = boxesG[IN.boxes]; if(b) b.visible = false; toast(IN.boxes ? "引っ越しの荷物を片付けました（あと " + IN.boxes + " 箱）。" : "段ボールを全部片付けました。部屋がすっきりしました。"); P.boxes = IN.boxes; actsKey = ""; } else toast("段ボールはもう片付いています。"); return; }
  }
  function sleep(){
    const now = ((S.clock % 86400) + 86400) % 86400, h = now / 3600;
    const add = h < 7 ? 0 : 1;   // 0 時〜7 時に寝たらその日の 7:00、それ以降なら次の日の 7:00
    ask((add ? "翌朝" : "今朝") + " 7:00 まで寝ますか？ 保存してから、朝の岡山を読み込み直します（少し時間がかかります）。", "寝る").then(ok => { if(ok) sleepNow(add); });
  }
  function sleepNow(add){
    const day = P.day + Math.floor(S.clock / 86400) + add;
    P.day = day; P.clock = 7 * 3600; P.wake = true;
    const d = Object.assign({}, P, { pos:{ in:true }, saved:Date.now(), play:Math.round(P.play + playT) }); slotPut(slot, d); on = false;
    fade(true, "おやすみなさい…　" + dateText(day) + " 7:00 へ");
    setTimeout(() => { const u = new URL(location.href); u.searchParams.set("life", String(slot)); u.searchParams.delete("fresh"); location.href = u.toString(); }, 1600);
  }
  /* 家の中の歩き（当たり判定は壁・家具の箱。体の半径 0.25 m） */
  function freeAt(x, z){ if(x < -1.35 + 0.25 || x > 1.35 - 0.25 || z > -0.25 || z < -7.0 + 0.25) return false; for(const b of roomCol){ if(x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) return false; } return true; }
  function indoorTick(dt){
    const k = (c) => IN.keys.has(c) || [...IN.press.values()].includes(c);
    const turn = (k("arrowleft") || k("q") ? 1 : 0) - (k("arrowright") || k("e") ? 1 : 0); IN.yaw += turn * dt * 1.9;
    IN.pitch = Math.max(-1.1, Math.min(1.0, IN.pitch + ((k("arrowup") ? 1 : 0) - (k("arrowdown") ? 1 : 0)) * dt * 1.4));
    const f = (k("w") ? 1 : 0) - (k("s") ? 1 : 0), s = (k("d") ? 1 : 0) - (k("a") ? 1 : 0), sp = 1.25 * dt;
    // 向き yaw: 0 = 奥（−z）
    const fx = -Math.sin(IN.yaw), fz = -Math.cos(IN.yaw), rx = Math.cos(IN.yaw), rz = -Math.sin(IN.yaw);
    const dx = (fx * f + rx * s) * sp, dz = (fz * f + rz * s) * sp;
    if(freeAt(IN.x + dx, IN.z)) IN.x += dx; if(freeAt(IN.x, IN.z + dz)) IN.z += dz;
    const eye = IN.z > -0.9 ? 1.38 : 1.5;
    const c = Math.cos(door.yaw + Math.PI), sn = Math.sin(door.yaw + Math.PI);
    const toW = (lx, ly, lz) => [door.x + lx * c + lz * sn, roomY + ly, door.z - lx * sn + lz * c];
    const lx = IN.x + fx * Math.cos(IN.pitch), lz = IN.z + fz * Math.cos(IN.pitch), ly = eye + Math.sin(IN.pitch);
    window.__camfix = { pos:toW(IN.x, eye, IN.z), look:toW(lx, ly, lz), fov:68 };
    if(room_sky){ room_sky.color.setHex(IN.curtain ? skyColor() : 0x404040); room_sky.visible = IN.curtain; }
    actsRender();
  }

  /* ---------- 準備の画面のカメラ（自分の姿を前から） ---------- */
  function setupTick(dt){
    const w = Walk.where; if(!w) return; preview += dt;
    const y = Walk.life.y, yaw = Walk.life.yaw;
    if(setupStep === 2 && door){   // 家を選ぶ: 玄関の前の空き（4.5m 確かめてある）から建物を見上げる
      const dx = Math.sin(door.yaw), dz = Math.cos(door.yaw), sx = Math.cos(door.yaw) * 1.2 * Math.sin(preview * 0.3), sz = -Math.sin(door.yaw) * 1.2 * Math.sin(preview * 0.3);
      window.__camfix = { pos:[door.x - dx * 4.2 + sx, y + 2.3, door.z - dz * 4.2 + sz], look:[door.x + dx * 1.5, y + 3.2, door.z + dz * 1.5], fov:66 };
    } else {
      const a = yaw + 0.5 * Math.sin(preview * 0.35), r = 2.9, mobile = innerWidth < 720;
      const side = mobile ? 0 : -0.75;   // 左の設定の板を避けて、姿を右寄りに
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      window.__camfix = { pos:[w.x + Math.sin(a) * r + rx * side, y + 1.45, w.z + Math.cos(a) * r + rz * side], look:[w.x + rx * side, y + (mobile ? 0.6 : 1.0), w.z + rz * side], fov:40 };
    }
  }

  /* ---------- 毎コマ ---------- */
  function tick(dt){
    if(!on) return;
    if(mode === "setup"){ setupTick(dt); return; }
    playT += dt; hudTick(false);
    if(mode === "in"){ indoorTick(dt); const pp = el("life-prompt"); if(pp && !pp.hidden) pp.hidden = true; }
    else {
      const w = Walk.where, p = el("life-prompt") || (() => { const e = document.createElement("div"); e.id = "life-prompt"; e.hidden = true; e.innerHTML = "<kbd>F</kbd>家に入る"; e.addEventListener("click", () => enterHome(false)); document.body.appendChild(e); return e; })();
      const near = !!(w && door && !Walk.life.busy && Math.hypot(w.x - door.x, w.z - door.z) < 2.4);
      if(p.hidden === near) p.hidden = !near;
      autoT += dt; if(autoT > 120){ autoT = 0; save("auto"); }
    }
    const day = P.day + Math.floor(S.clock / 86400); if(day !== lastDay){ lastDay = day; toast(dateText(day) + " になりました。"); }
  }

  /* ---------- キー（家の中・準備の間は徒歩のキーを止める） ---------- */
  function keysInit(){
    addEventListener("keydown", (e) => {
      if(!on) return; const t = e.target && e.target.tagName; if(["INPUT", "SELECT", "TEXTAREA"].includes(t)) return;
      const k = e.key.toLowerCase();
      if(mode === "setup"){ if(!["p", "escape"].includes(k)) e.stopImmediatePropagation(); return; }
      if(mode === "in"){
        if(k === "p" || k === "escape") return;
        e.stopImmediatePropagation(); e.preventDefault();
        if(k === "f" || k === "c" || k === "enter"){ if(!e.repeat){ const n = nearAct(); if(n) act(n.k); } return; }
        IN.keys.add(k); return;
      }
      if(mode === "out"){
        if(k === "g"){ e.stopImmediatePropagation(); toast("見た目は「岡山で生活」を始める時に決めたものです。"); return; }
        if(k === "f" && !e.repeat){ const p = el("life-prompt"); if(p && !p.hidden){ e.stopImmediatePropagation(); e.preventDefault(); enterHome(false); } }
      }
    }, true);
    addEventListener("keyup", (e) => { IN.keys.delete(e.key.toLowerCase()); }, true);
    addEventListener("blur", () => { IN.keys.clear(); IN.press.clear(); });
    const cv = renderer.domElement; let drag = null;
    cv.addEventListener("pointerdown", (e) => { if(mode === "in") drag = { id:e.pointerId, x:e.clientX, y:e.clientY }; });
    cv.addEventListener("pointermove", (e) => { if(mode !== "in") return;
      if(document.pointerLockElement === cv){ IN.yaw -= e.movementX * 0.0042; IN.pitch = Math.max(-1.1, Math.min(1.0, IN.pitch - e.movementY * 0.0038)); return; }
      if(!drag || drag.id !== e.pointerId) return; IN.yaw -= (e.clientX - drag.x) * 0.0045; IN.pitch = Math.max(-1.1, Math.min(1.0, IN.pitch - (e.clientY - drag.y) * 0.004)); drag.x = e.clientX; drag.y = e.clientY; });
    for(const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, () => { drag = null; });
  }

  if(PAGE_ === "menu") try { menuInit(); } catch(e){ console.warn("life menu", e); }
  return { get wanted(){ return wanted; }, get on(){ return on; }, get mode(){ return mode; }, boot, tick, go, menuLabel, startLabel, save, HOMES, _P:() => P, _door:() => door };
})();
