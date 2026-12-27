/* 一人称の歩行カメラ。足の位相と実際に進んだ速さだけを使い、プレイヤーの座標・向き・当たり判定は変えない。
   標準: 歩行は上下約 5.6cm、走行は約 10cm（ピーク間）。視線の安定を優先し、角度の変化は最小限。
   弱・オフは全徒歩モードで共有し、OS の視差軽減設定を初期値に反映する。 */
const WalkGait = (() => {
  const KEY = "okaden.walkGait";
  const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  let choice = null;
  try { const v = localStorage.getItem(KEY); if(["normal","low","off"].includes(v)) choice = v; } catch(_) {}
  const mode = () => choice || (mq && mq.matches ? "off" : "normal");
  const strength = () => ({ normal:1, low:0.45, off:0 })[mode()];
  const clamp = (n, a, b) => Math.max(a, Math.min(b,n));
  const create = () => ({ amp:0, run:0, y:0, side:0, pitch:0, roll:0 });
  function reset(o){ o.amp=o.run=o.y=o.side=o.pitch=o.roll=0; return o; }
  function sample(o, phase, speed, running, dt, active=true){
    const mul=strength();
    if(!active || !mul || !Number.isFinite(phase) || !Number.isFinite(speed)) return reset(o);
    dt=clamp(dt||0,0,0.12);
    const target=clamp((speed-0.08)/1.25,0,1);
    o.amp+=(target-o.amp)*(1-Math.exp(-dt*(target>o.amp?12:19)));
    const r=running?clamp((speed-1.45)/0.65,0,1):0;
    o.run+=(r-o.run)*(1-Math.exp(-dt*9));
    if(o.amp<0.001) return reset(o);
    const a=o.amp*mul, k=o.run, step=phase*2;
    o.y=-Math.cos(step)*(0.028+0.022*k)*a;
    o.side=Math.sin(phase)*(0.014+0.008*k)*a;
    o.pitch=Math.sin(step+0.45)*(0.0022+0.0017*k)*a;
    o.roll=Math.sin(phase)*(0.002+0.0018*k)*a;
    return o;
  }
  function sync(){
    const m=mode(), en=typeof window!=="undefined" && window.OKA_LANG==="en";
    const labels=en?{normal:"Normal",low:"Low",off:"Off"}:{normal:"標準",low:"弱",off:"オフ"};
    document.querySelectorAll("[data-walk-motion]").forEach(b=>{
      b.textContent=(en?"Walking sway: ":"歩行の揺れ: ")+labels[m];
      b.title=en?"First-person walking camera motion (Normal / Low / Off)":"一人称で歩くときの視点の揺れ（標準・弱・オフ）";
    });
  }
  function cycle(){ choice=({normal:"low",low:"off",off:"normal"})[mode()]; try{localStorage.setItem(KEY,choice);}catch(_){} sync(); }
  if(typeof document!=="undefined"){
    document.addEventListener("click", e=>{ if(e.target.closest && e.target.closest("[data-walk-motion]")) cycle(); });
    if(mq && mq.addEventListener) mq.addEventListener("change",sync);
  }
  return { create, reset, sample, sync };
})();
/* ================= v253: 「岡山で生活」 段階 1（キャラ作り・家選び・家の中・セーブ） =================
   徒歩モード（play.html?m=walk&life=<保存枠 1〜3>[&fresh=1]）の上で動く。メニューの「岡山で生活」から始める。
   ・最初に名前・出身・年代・性別・見た目（data/human の 19 人＋服の色・髪の明るさ）を決め、安めの家 5 件から住む所を選ぶ
   ・家の前から始まり、玄関（F）で家の中へ。家の中は形をコードで作る（追加のデータなし）。布団で寝ると保存し、現実の時間で体力が戻る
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
  /* v262: 読み込む保存を確かめる。だめな時は理由を返し、今の枠は変えない */
  const SAVE_V = 1, num_ = (v) => typeof v === "number" && Number.isFinite(v);
  function checkLife(d){ const num = (v) => typeof v === "number" && Number.isFinite(v), int = (v) => num(v) && Math.floor(v) === v;
    if(!d || typeof d !== "object") return "中身がありません";
    if(num(d.v) && d.v > SAVE_V) return "新しい版で作られた保存です（この版では読めません）";
    if(typeof d.name !== "string" || !d.name.trim() || d.name.length > 40) return "名前がありません";
    if(!HOMES.some(h => h.id === d.home)) return "住む家がわかりません";
    for(const k of ["money", "bank"]) if(!num(d[k]) || Math.abs(d[k]) > 1e10) return (k === "money" ? "財布" : "銀行") + "の金額がおかしい";
    if(!int(d.day) || Math.abs(d.day) > 200000) return "日付がおかしい";
    if(d.d0 != null && (!int(d.d0) || d.d0 > d.day + 1)) return "始めた日がおかしい";
    if(!num(d.clock) || d.clock < 0 || d.clock > 86400 * 400) return "時刻がおかしい";
    if(d.st != null && (typeof d.st !== "object" || ["full", "en"].some(k => d.st[k] != null && !num(d.st[k])))) return "満腹・体力がおかしい";
    if(d.ic != null && (typeof d.ic !== "object" || typeof d.ic.n !== "string" || !num(d.ic.bal))) return "交通系 IC カードがおかしい";
    if(d.inv != null && !Array.isArray(d.inv)) return "持ち物がおかしい";
    if(d.log != null && !Array.isArray(d.log)) return "お金の記録がおかしい";
    if(d.work != null && (typeof d.work !== "object" || (d.work.hist != null && !Array.isArray(d.work.hist)))) return "仕事の記録がおかしい";
    if(d.pos != null && typeof d.pos !== "object") return "場所がおかしい";
    return null; }
  // 置き換える前の枠を 1 つだけ取っておく（間違えて上書きした時に戻せるように）
  function slotBackup(n){ const old = slotGet(n); if(!old) return true; try { localStorage.setItem(KEY + ".bak", JSON.stringify({ slot:n, at:Date.now(), data:old })); return true; } catch(e){ return false; } }

  /* v262: 時間の決まりの説明は、ここの文だけを使う（画面ごとに違うことを言わないため） */
  const RULE = {
    menu:"岡山に引っ越してきたところから始まります。名前と見た目を決め、安めの部屋を選んで、家の前から生活スタート。時計はいつも今の日本時間と同じに進み、ゲームを閉じている間も進みます。家の布団で寝ると保存され、寝ている間（閉じていても）体力が戻ります（7 時間でいっぱい）。コンビニ・スーパー・モールで買い物、仕事、電車・バス・タクシーでの移動ができます。車はまだ運転できません。",
    start:"家の前から始まります。玄関に近づいて F（スマホは画面の「家に入る」）で家の中へ。時計は今の日本時間と同じで、時間を早送りすることはできません。布団で寝ると保存され、寝ている間に体力が戻ります。",
    eki:"JR 岡山駅の東口を出たところから始まります（荷物は先に新居へ届いています）。右上の「岡山の初日」が、新居までの向きと距離、近くの電停を教えます。歩いても、路面電車やバスに乗っても行けます。時計は今の日本時間と同じで、早送りはできません。",
    car:"（スマホの「車」から運転して出かけられます）" };
  /* ---------- 暦（1 日目 = 2027 年 4 月 1 日。日付の計算の基準で、画面には出さない） ---------- */
  const DAY0 = Date.UTC(2027, 3, 1), WD = "日月火水木金土";
  function dateOf(day){ const d = new Date(DAY0 + day * 86400000); return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: WD[d.getUTCDay()] }; }
  function dateText(day){ const q = dateOf(day); return q.m + "月" + q.d + "日（" + q.w + "）"; }
  // v262: 生活の何日目か（始めた日 d0 が 1 日目）。保存の day は保存した時の今日。DAY0 からの日数は画面に出さない
  function dayNo(d){ if(!d) return 1; const cur = (d.day || 0) + Math.floor(Math.max(0, d.clock || 0) / 86400), d0 = Number.isFinite(d.d0) ? d.d0 : cur; return Math.max(1, cur - d0 + 1); }
  function curDay(d){ return (d.day || 0) + Math.floor(Math.max(0, d.clock || 0) / 86400); }
  function hm(t){ t = ((t % 86400) + 86400) % 86400; return pad(Math.floor(t / 3600)) + ":" + pad(Math.floor(t / 60) % 60); }
  /* v256: 時刻はいつも現実の日本の今（あつ森のように、ゲームを閉じている間も進む）。
     日の番号は 2027 年 4 月 1 日を 0 とした日本の暦の日（それより前は負の数）。ゲームの中の 1 秒は現実の 1 秒 */
  const JSTMS = 9 * 3600000;
  const realMs = () => Date.now() + JSTMS - DAY0;              // DAY0（日本の 0 時）からの経過ミリ秒
  const realDay = () => Math.floor(realMs() / 86400000);
  const realSec = () => (((realMs() % 86400000) + 86400000) % 86400000) / 1000;

  // 生活専用: 現実の暦・時計と景色の時間帯を分離する。
  const seasonName = () => { const m = dateOf(realDay()).m; return m >= 3 && m <= 5 ? "春" : m >= 6 && m <= 8 ? "夏" : m >= 9 && m <= 11 ? "秋" : "冬"; };
  function realPeriod(){ const m = dateOf(realDay()).m, h = realSec()/3600;
    const rise = [7.2,6.8,6.3,5.7,5.1,4.9,5.1,5.5,5.8,6.2,6.6,7.0][m-1], set = [17.2,17.7,18.2,18.7,19.1,19.3,19.3,18.8,18.2,17.6,17.1,16.9][m-1];
    return h < rise-0.35 || h >= set+0.35 ? "night" : h < rise+2 ? "morning" : h >= set-1.4 ? "evening" : "noon"; }
  let lightChoice = "auto", bgm = null, bgmTrack = "", bgmPending = false, bgmBlocked = false, bgmFailed = false, bgmEnabled = true;
  const BGM_KEY = "okaden.life.bgm";
  try { bgmEnabled = localStorage.getItem(BGM_KEY) !== "off"; } catch(e){}
  const lightNames = {auto:"自動（現在の時刻）", morning:"朝", noon:"昼", evening:"夕方", night:"夜"};
  function viewPeriod(){ return lightChoice === "auto" ? realPeriod() : lightChoice; }
  function outNight(){ const p = viewPeriod(); return p === "night" ? "n" : p === "evening" ? "e" : "d"; }   // 外の通りの絵: 昼・夕方・夜
  function viewHour(){ return ({morning:7.5,noon:12,evening:17.5,night:21})[viewPeriod()]; }
  function syncLight(){ const p = viewPeriod(); if(Env.st.time !== p){ Env.set(p); if(place) indoorLight(true); extNight(true); } if(place && place.g && LifeStore.streetSet) LifeStore.streetSet(place.g, outNight()); boxGlow(); }
  let boxGlowV = -1;   /* ポストは暗い時だけ少し光らせる（昼は光らせると平らに見える）。夕方も家の明かりと同じく暗い扱い */
  function boxGlow(){ if(!postBoxMat && !shrineRed) return; const v = outNight() === "d" ? 0 : 1; if(v === boxGlowV) return; boxGlowV = v; if(postBoxMat){ postBoxMat.red.emissive.setHex(v ? 0x3a0604 : 0); for(const m of [postBoxMat.wm, postBoxMat.tm, postBoxMat.lm]) m.emissive.setHex(v ? 0x4a4a4a : 0); } if(shrineRed) shrineRed.emissive.setHex(v ? 0x3a0d06 : 0); }   /* v306: 鳥居も同じく暗い時だけ */
  function bgmTick(gesture=false){
    if(gesture) bgmBlocked = false;
    const allowed = on && mode !== "setup" && !sleeping && bgmEnabled && Prefs.soundOn && !document.hidden;
    if(!allowed){ if(bgm && !bgm.paused) bgm.pause(); return; }
    if(bgmPending) return;
    const period = realPeriod(), track = period === "evening" || period === "night" ? "audio/life/evening-regional-city.mp3" : "audio/life/cozy-game-loop.mp3";
    if(track !== bgmTrack){ if(bgm){ bgm.pause(); bgm.removeAttribute("src"); bgm.load(); } bgm = null; bgmTrack = track; bgmFailed = false; }
    if(bgmBlocked || bgmFailed) return;
    if(!bgm){ bgm = new Audio(track); bgm.loop = true; bgm.preload = "none"; bgm.volume = 0.12 * VOL.k("bgm");
      const current = bgm; bgm.addEventListener("error", () => { if(bgm === current){ bgmFailed = true; console.warn("life BGM unavailable"); } }); }
    if(!bgm.paused) return;
    bgmPending = true; Promise.resolve(bgm.play()).then(() => { if(!bgmEnabled || !Prefs.soundOn || document.hidden || sleeping) bgm.pause(); }, () => { bgmBlocked = true; }).finally(() => { bgmPending = false; });
  }
  function bgmInit(){ VOL.on(() => { if(bgm) bgm.volume = 0.12 * VOL.k("bgm"); }); const retry = () => bgmTick(true); document.addEventListener("pointerdown", retry, true); document.addEventListener("keydown", retry, true);
    document.addEventListener("visibilitychange", () => bgmTick(false)); addEventListener("pagehide", () => { if(bgm) bgm.pause(); }); }
  function toggleBgm(){ bgmEnabled = !bgmEnabled; try { localStorage.setItem(BGM_KEY,bgmEnabled?"on":"off"); } catch(e){} bgmTick(true); }
  /* ---------- 家の候補（物件は架空。町の代表点 cx,cz は data/poi.json） ---------- */
  const HOMES = [
    { id:"h6", town:"昭和町", cx:-581.0, cz:95.0, kind:"木造 2 階建てアパートの 1 階（築 50 年）", lay:"1R（洋室 5 畳・小さなユニットバス）", m2:13, built:1976, rent:22000, park:"駐車場 1 台 月 5,000 円", parkFee:5000, note:"岡山駅の西口まで歩いて約 7 分。いちばん安いが、狭くて古い", room:"k1" },
    { id:"h1", town:"東古松四丁目", cx:-180.7, cz:2018.5, kind:"木造 2 階建てアパートの 2 階", lay:"1K（洋室 6 畳）", m2:20, built:1989, rent:32000, park:"駐車場 1 台 月 3,000 円", parkFee:3000, note:"古いけれど日当たりがよい角部屋", room:"k1" },
    { id:"h2", town:"清輝本町", cx:636.9, cz:1413.2, kind:"鉄筋 5 階建てマンションの 3 階", lay:"1DK（和室 6 畳）", m2:28, built:1981, rent:38000, park:"駐車場なし（近くの月極 月 6,000 円）", parkFee:6000, note:"エレベーターなし。部屋は広め", room:"wa" },
    { id:"h3", town:"野田一丁目", cx:-1309.0, cz:1351.2, kind:"軽量鉄骨 2 階建てアパートの 1 階", lay:"1K（洋室 7 畳）", m2:22, built:1997, rent:35000, park:"駐車場 1 台込み", parkFee:0, note:"大きな道に近く車が使いやすい", room:"k1" },
    { id:"h4", town:"門田屋敷三丁目", cx:1844.1, cz:1282.7, kind:"木造 2 階建てアパートの 2 階", lay:"1K（洋室 6 畳）", m2:19, built:1986, rent:31000, park:"駐車場 1 台 月 4,000 円", parkFee:4000, note:"いちばん安い。壁は薄め", room:"k1" },
    { id:"h5", town:"森下町", cx:2052.8, cz:288.1, kind:"古い平屋の長屋（1 戸）", lay:"2K（和室 6 畳・4.5 畳）", m2:30, built:1972, rent:36000, park:"家の前に 1 台", parkFee:0, note:"古いが部屋数が多い。旭川に近い", room:"wa" },
  ];
  // v269: レベルが上がると借りられる・買える物件（架空。家賃・価格はシミュレーター用の目安）。room は家の中の形（Blender で作った部屋）
  HOMES.push(
    { id:"m1", town:"大供三丁目", cx:-191.0, cz:961.5, kind:"鉄筋 10 階建てマンションの 6 階", lay:"1LDK（LDK 11 畳・洋室 6 畳）", m2:40, built:2008, rent:68000, park:"機械式駐車場 月 8,000 円", parkFee:8000, note:"市役所に近い。オートロック・宅配ボックス", lv:3, room:"man" },
    { id:"m2", town:"幸町", cx:107.6, cz:448.8, kind:"鉄筋 12 階建てマンションの 9 階", lay:"1LDK（LDK 12 畳・洋室 6 畳）", m2:42, built:2015, rent:82000, park:"駐車場 月 12,000 円", parkFee:12000, note:"岡山駅まで歩いて約 8 分。眺めがよい", lv:3, room:"man" },
    { id:"m3", town:"中山下二丁目", cx:702.6, cz:519.1, kind:"新築 14 階建てマンションの 11 階", lay:"2LDK（LDK 15 畳・洋室 6 畳 2 つ）", m2:60, built:2025, rent:125000, park:"駐車場 月 15,000 円", parkFee:15000, note:"新しい設備。表町の商店街に近い", lv:8, room:"big" },
    { id:"t1", town:"本町", cx:105.5, cz:76.1, kind:"28 階建てタワーマンションの 22 階", lay:"2LDK（LDK 18 畳）", m2:70, built:2021, rent:230000, park:"駐車場 月 20,000 円", parkFee:20000, note:"岡山駅のすぐそば。窓から町が一望できる", lv:15, room:"tower" },
    { id:"b1", town:"西古松二丁目", cx:-1090.3, cz:2076.8, kind:"中古マンション（9 階建ての 5 階）", lay:"3LDK", m2:70, built:2003, rent:0, price:18800000, kanri:18000, park:"駐車場 1 台込み", parkFee:0, note:"買う物件。大元駅・イオンに近い", lv:10, room:"big" },
    { id:"b2", town:"丸の内二丁目", cx:1396.2, cz:154.3, kind:"新築分譲マンションの 12 階", lay:"3LDK", m2:75, built:2026, rent:0, price:45800000, kanri:24000, park:"駐車場 月 15,000 円", parkFee:15000, note:"買う物件。岡山城と後楽園が見える", lv:15, room:"big" },
    { id:"b3", town:"平井六丁目", cx:1845.2, cz:3106.4, kind:"新築一戸建て（2 階建て）", lay:"4LDK", m2:105, built:2026, rent:0, price:32800000, kanri:0, park:"家の前に 2 台", parkFee:0, note:"買う物件。静かな住宅地で庭つき", lv:20, room:"big" });
  const homeOf = (id) => HOMES.find(h => h.id === id) || HOMES[0];
  /* v276: 家の建物（tools/blender/home_ext.py で作った外観）。町の中の空き地を探して建て、自分の部屋の扉の前を「家の入口」にする。
     2 階より上の部屋は、外階段（マンションは階段室の入口）の下が入口。持っていない家（m・t・b1・b2）は、今までどおり近くの建物の入口を使う */
  const EXT_VER = "335";   // v315: 家の外観（GLB と AO）を作り直した版。古い物がキャッシュに残らないように
  const HOME_EXT = { h6:{ m:"apt2", unit:101 }, h1:{ m:"apt2", unit:201 }, h3:{ m:"apt2", unit:102 }, h4:{ m:"apt2", unit:203 }, h2:{ m:"apt5", unit:302 }, h5:{ m:"nagaya", unit:2 }, b3:{ m:"house2", unit:1 } };
  const EXT = {"apt2":{"col":[[-6.4,6.4,-3.6,2.2],[-6.35,-6.15,3.2,3.4],[-2.2,-2.0,3.2,3.4],[2.0,2.2,3.2,3.4],[7.75,7.95,3.2,3.4],[6.65,7.75,-1.4,2.3],[6.48,8.12,3.73,4.4],[3.1,6.1,5.0,5.65],[0.69,0.81,8.31,8.43,1]],"doors":[{"fl":0,"x":-5.35,"y":0.4,"z":3.1,"fz":2.2,"yaw":3.14,"unit":101},{"fl":0,"x":-2.15,"y":0.4,"z":3.1,"fz":2.2,"yaw":3.14,"unit":102},{"fl":0,"x":1.05,"y":0.4,"z":3.1,"fz":2.2,"yaw":3.14,"unit":103},{"fl":0,"x":4.25,"y":0.4,"z":3.1,"fz":2.2,"yaw":3.14,"unit":104},{"fl":1,"x":-5.35,"y":2.75,"z":2.8,"fz":2.2,"yaw":3.14,"unit":201},{"fl":1,"x":-2.15,"y":2.75,"z":2.8,"fz":2.2,"yaw":3.14,"unit":202},{"fl":1,"x":1.05,"y":2.75,"z":2.8,"fz":2.2,"yaw":3.14,"unit":203},{"fl":1,"x":4.25,"y":2.75,"z":2.8,"fz":2.2,"yaw":3.14,"unit":204}],"spots":[{"k":"stair","x":7.2,"z":-2.8,"yaw":0.0}],"park":[{"x":-4.25,"z":7.3,"yaw":3.14},{"x":-1.75,"z":7.3,"yaw":3.14}],"xmin":-7.0,"xmax":8.8,"zback":-4.7,"zfront":10.0,"zfront0":4.8},"apt5":{"col":[[-7.5,7.5,-4.6,3.8],[-7.5,-7.1,4.75,5.1],[-0.2,0.2,4.75,5.1],[7.1,7.5,4.75,5.1],[7.5,10.1,1.2,4.8],[5.11,8.07,6.2,6.85],[-6.46,-6.34,9.41,9.53,1]],"doors":[{"fl":0,"x":-6.2,"y":0.2,"z":4.6,"fz":3.8,"yaw":3.14,"unit":101},{"fl":0,"x":-2.5,"y":0.2,"z":4.6,"fz":3.8,"yaw":3.14,"unit":102},{"fl":0,"x":1.3,"y":0.2,"z":4.6,"fz":3.8,"yaw":3.14,"unit":103},{"fl":0,"x":5.0,"y":0.2,"z":4.6,"fz":3.8,"yaw":3.14,"unit":104},{"fl":1,"x":-6.2,"y":2.9,"z":4.6,"fz":3.8,"yaw":3.14,"unit":201},{"fl":1,"x":-2.5,"y":2.9,"z":4.6,"fz":3.8,"yaw":3.14,"unit":202},{"fl":1,"x":1.3,"y":2.9,"z":4.6,"fz":3.8,"yaw":3.14,"unit":203},{"fl":1,"x":5.0,"y":2.9,"z":4.6,"fz":3.8,"yaw":3.14,"unit":204},{"fl":2,"x":-6.2,"y":5.8,"z":4.6,"fz":3.8,"yaw":3.14,"unit":301},{"fl":2,"x":-2.5,"y":5.8,"z":4.6,"fz":3.8,"yaw":3.14,"unit":302},{"fl":2,"x":1.3,"y":5.8,"z":4.6,"fz":3.8,"yaw":3.14,"unit":303},{"fl":2,"x":5.0,"y":5.8,"z":4.6,"fz":3.8,"yaw":3.14,"unit":304},{"fl":3,"x":-6.2,"y":8.7,"z":4.6,"fz":3.8,"yaw":3.14,"unit":401},{"fl":3,"x":-2.5,"y":8.7,"z":4.6,"fz":3.8,"yaw":3.14,"unit":402},{"fl":3,"x":1.3,"y":8.7,"z":4.6,"fz":3.8,"yaw":3.14,"unit":403},{"fl":3,"x":5.0,"y":8.7,"z":4.6,"fz":3.8,"yaw":3.14,"unit":404},{"fl":4,"x":-6.2,"y":11.6,"z":4.6,"fz":3.8,"yaw":3.14,"unit":501},{"fl":4,"x":-2.5,"y":11.6,"z":4.6,"fz":3.8,"yaw":3.14,"unit":502},{"fl":4,"x":1.3,"y":11.6,"z":4.6,"fz":3.8,"yaw":3.14,"unit":503},{"fl":4,"x":5.0,"y":11.6,"z":4.6,"fz":3.8,"yaw":3.14,"unit":504}],"spots":[{"k":"entry","x":8.8,"z":5.7,"yaw":3.14}],"park":[{"x":-3.75,"z":8.3,"yaw":3.14}],"xmin":-8.1,"xmax":10.7,"zback":-6.0,"zfront":11.1,"zfront0":6.1},"nagaya":{"col":[[-7.2,7.2,-3.1,3.1]],"doors":[{"fl":0,"x":-5.5,"y":0.35,"z":4.0,"fz":3.1,"yaw":3.14,"unit":1},{"fl":0,"x":-0.7,"y":0.35,"z":4.0,"fz":3.1,"yaw":3.14,"unit":2},{"fl":0,"x":4.1,"y":0.35,"z":4.0,"fz":3.1,"yaw":3.14,"unit":3}],"spots":[],"park":[{"x":0.0,"z":6.1,"yaw":1.57}],"xmin":-7.9,"xmax":7.9,"zback":-4.1,"zfront":8.5,"zfront0":4.3},"house2":{"col":[[-5.75,3.35,-4.4,2.9],[-2.7,-2.5,7.93,8.13],[-2.7,-2.5,4.67,4.87],[2.1,2.3,7.93,8.13],[2.1,2.3,4.67,4.87],[3.35,4.17,1.2,2.9,1],[3.62,5.18,-4.4,-3.6,1],[5.46,5.66,-4.6,4.2,1],[3.09,5.5,-4.6,-4.42,1],[-5.8,-5.3,8.25,8.75]],"doors":[{"fl":0,"x":-3.95,"y":0.45,"z":3.9,"fz":2.95,"yaw":3.14,"unit":1}],"spots":[],"park":[{"x":-1.35,"z":6.3,"yaw":3.14},{"x":0.95,"z":6.3,"yaw":3.14}],"xmin":-6.35,"xmax":6.55,"zback":-5.3,"zfront":8.9,"zfront0":4.3,"gpname":{"x":-5.55,"y":1.55,"z":8.574,"w":0.29,"h":0.097}}};
  const outYaw = (d) => d.yaw + (d.ext ? Math.PI / 2 : Math.PI);   // 家から出た時の向き（建物を建てた家は、壁ぞいに向く。後ろからの視点が建物の中に入らない）
  const L2W = (lot, lx, lz) => { const c = Math.cos(lot.th), s = Math.sin(lot.th); return { x:lot.x + lx * c + lz * s, z:lot.z - lx * s + lz * c }; };
  // 空き地: 建物・車道・線路にかからず、ほぼ平らで、正面（駐車場の側）が車道に面している所。近い順に探す（full: 駐車場ぶんも、だめなら建物だけ）
  function lotFind(h,I,ox,oz,rmax){return drainBootSteps(lotFindSteps(h,I,ox,oz,rmax));}
  function* lotFindSteps(h, I, ox, oz, rmax){ ox = ox ?? h.cx; oz = oz ?? h.cz; rmax = rmax || 240;
    const W = Walk.life, tram = (x, z) => typeof nearTramTrack === "function" && nearTramTrack(x, z);
    const okIn = (x, z, h0) => { if(!Car.inG(x, z) || Car.pedestrianSurface(x, z) === 9 || Car.kindAt(x, z) === 1 || RoadMap.m1(x, z) || tram(x, z)) return false; const y = Car.hAt(x, z); return Math.abs(y - h0) < 0.7 && W.usable(x, z, y); };
    const road = (x, z) => Car.inG(x, z) && Car.kindAt(x, z) === 1;
    const tryAt = (cx, cz, th, zf) => { const c = Math.cos(th), s = Math.sin(th);
      // 道に面していない候補は建物の衝突判定の前に除く。同じ二条件を満たす最初の候補を選ぶ。
      let n = 0, m = 0; for(let lx = I.xmin + 1; lx <= I.xmax - 1; lx += 2){ m++; for(const e of [1, 2.5, 4]){ const lz = zf + e; if(road(cx + lx * c + lz * s, cz - lx * s + lz * c)){ n++; break; } } }
      if(n<m*0.6)return false;const h0=Car.hAt(cx,cz);
      for(let lz = zf; lz >= I.zback; lz -= 1.5) for(let lx = I.xmin; lx <= I.xmax; lx += 1.5){ if(!okIn(cx + lx * c + lz * s, cz - lx * s + lz * c, h0)) return false; }
      return true; };
    for(const full of [true, false]){ const zf = full ? I.zfront : I.zfront0;
      for(let r = 0; r <= rmax; r += 4){ const n = r ? Math.max(8, Math.round(r * 0.45)) : 1;
        for(let i = 0; i < n; i++){ if((i&7)===0)yield "住まいの周辺を準備中…";const a = i / n * Math.PI * 2, cx = ox + r * Math.cos(a), cz = oz + r * Math.sin(a); if(!Car.inG(cx, cz) || Car.pedestrianSurface(cx, cz) === 9) continue;
          for(let k = 0; k < 8; k++){ const th = k / 8 * Math.PI * 2; if(tryAt(cx, cz, th, zf)){ const lot = { x:+cx.toFixed(2), z:+cz.toFixed(2), th:+th.toFixed(4), y:+Car.hAt(cx, cz).toFixed(2), full }; if(!full || lotParking(lot,I)) return lot; } } } } }
    return null; }
  // v278: 最初に選べる家（lv なし）は、近くのバス停・電停・駅のそば（歩いて数分）に建てる。町の名前は建てた所の町にする
  function extLot(h){return drainBootSteps(extLotSteps(h));}
  function* extLotSteps(h){ if(!h || !HOME_EXT[h.id]) return null; if(P && P.lotsV !== 2){ P.lots = {}; P.lotsV = 2; }
    if(h._lot !== undefined){ if(h._lot && h._lot.town) h.town = h._lot.town; return h._lot; }
    const c = P && P.lots && P.lots[h.id]; if(c){ if(c.town) h.town = c.town; try { const y = Car.G && Car.hAt(c.x, c.z); if(y === y && Math.abs(y - c.y) < 1.5) c.y = +y.toFixed(2); } catch(e){} return (h._lot = TownKit.home(c)); }   // 地面の高さが変わった版でも、建てた家が浮いたり沈んだりしないよう今の高さに合わせる
    if(!Car.G) return null;   // 道路の地図がまだ（あとでもう一度探す）
    const I = EXT[HOME_EXT[h.id].m]; let r = null;
    if(!h.lv){ const st = nearStops(h.cx, h.cz).filter(s => Number.isFinite(s.x) && s.d < 900); for(const s of st.slice(0, 3)){ r = yield* lotFindSteps(h, I, s.x, s.z, 170); if(r){ r.st = s.kind + s.name; break; } } }
    if(!r) r = yield* lotFindSteps(h, I);
    if(r){ try { const t = Loc.at(r.x, r.z); if(t && t.town) r.town = t.town; } catch(e){} if(r.town) h.town = r.town; }
    if(P && r) (P.lots = P.lots || {})[h.id] = r; return (h._lot = TownKit.home(r)); }
  function extDoor(h){return drainBootSteps(extDoorSteps(h));}
  function* extDoorSteps(h){ const X = HOME_EXT[h.id], lot = yield* extLotSteps(h); if(!lot) return null; const I = EXT[X.m], dd = I.doors.find(d => d.unit === X.unit) || I.doors[0];
    const sp = dd.fl > 0 && I.spots[0] ? I.spots[0] : { x:dd.x, z:dd.z, yaw:dd.yaw }, p = L2W(lot, sp.x, sp.z);
    const q = Walk.life.landing(p.x, p.z), y = q && Math.hypot(q.x - p.x, q.z - p.z) < 1.5 ? q.y : lot.y;
    return { x:p.x, y, z:p.z, yaw:sp.yaw + lot.th, ext:true, up:dd.fl > 0 }; }
  /* v287: 家の中を、本当の建物の高さ・向きに置く（窓の外に本物の町が見える）。建物を建てた家は自分の部屋の扉、ほかの家（マンション）は入口の上の N 階 */
  function homeReal(H0){ const X = HOME_EXT[H0.id];
    if(X){ const lot = extLot(H0); if(!lot) return null; const I = EXT[X.m], dd = I.doors.find(d => d.unit === X.unit) || I.doors[0], p = L2W(lot, dd.x, dd.z); return { x:p.x, z:p.z, y:lot.y + dd.y, yaw:dd.yaw + lot.th, fl:X.unit >= 100 ? Math.floor(X.unit / 100) : 1, ext:X.m }; }
    if(!door) return null; const m = /の\s*(\d+)\s*階/.exec(H0.kind || ""), fl = m ? +m[1] : 1; return { x:door.x, z:door.z, y:door.y + (fl - 1) * 3.0 + 0.4, yaw:door.yaw + Math.PI, fl }; }   // 道の扉の向き（外向き）の逆が建物の奥
  // v287: 窓の外の手前（1 階は専用庭とフェンス、2 階より上はバルコニーと手すり）。外の光で照らす
  const OUT_TEX = new Map();
  function outTex(k, w, h, draw, rx, ry){ let t = OUT_TEX.get(k); if(t){ return t; } const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); draw(x, w, h);
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4; if(THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; OUT_TEX.set(k, t); return t; }
  function noise(x, w, h, base, n, a){ x.fillStyle = base; x.fillRect(0, 0, w, h); for(let i = 0; i < n; i++){ const v = Math.random(); x.fillStyle = v < .5 ? `rgba(0,0,0,${a * Math.random()})` : `rgba(255,255,255,${a * Math.random()})`; const r = Math.random() * 2.2 + .4; x.fillRect(Math.random() * w, Math.random() * h, r, r); } }
  function outMat(k){ const M = (o) => new THREE.MeshLambertMaterial(o);
    if(k === "con") return M({ map:outTex("con", 256, 256, (x, w, h) => noise(x, w, h, "#a3a19b", 5000, .16)), color:0xffffff });
    if(k === "block") return M({ map:outTex("block", 256, 256, (x, w, h) => { noise(x, w, h, "#b8b3a8", 4000, .14); x.strokeStyle = "rgba(70,66,58,.55)"; x.lineWidth = 3; for(let r = 0; r <= 4; r++){ x.beginPath(); x.moveTo(0, r * 64); x.lineTo(w, r * 64); x.stroke(); for(let q = 0; q < 2; q++){ const xx = q * 128 + (r % 2) * 64; x.beginPath(); x.moveTo(xx, r * 64); x.lineTo(xx, r * 64 + 64); x.stroke(); } } }), color:0xffffff });
    if(k === "gravel") return M({ map:outTex("gravel", 256, 256, (x, w, h) => { noise(x, w, h, "#8d8981", 9000, .35); for(let i = 0; i < 900; i++){ const g = 90 + Math.random() * 90 | 0; x.fillStyle = `rgb(${g},${g - 4},${g - 10})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 1.5 + Math.random() * 2, Math.random() * 3, 0, 7); x.fill(); } }), color:0xffffff });
    if(k === "grass") return M({ map:outTex("grass", 256, 256, (x, w, h) => { noise(x, w, h, "#55703a", 3000, .2); for(let i = 0; i < 2600; i++){ const g = 70 + Math.random() * 70 | 0; x.strokeStyle = `rgba(${g * .7 | 0},${g + 30},${g * .45 | 0},.8)`; x.lineWidth = 1; const px = Math.random() * w, py = Math.random() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.random() * 4 - 2, py - 4 - Math.random() * 6); x.stroke(); } }), color:0xffffff });
    if(k === "part") return M({ map:outTex("part", 512, 512, (x, w, h) => { noise(x, w, h, "#e6e2d8", 2000, .05); x.fillStyle = "#b8322a"; x.font = "bold 22px sans-serif"; x.textAlign = "center"; x.fillText("非常の際は、ここを破って", w / 2, h * .42); x.fillText("隣戸へ避難できます。", w / 2, h * .42 + 30); x.strokeStyle = "rgba(90,86,78,.5)"; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); }), color:0xffffff });
    if(k === "alu") return M({ color:0xb9bcbf });
    if(k === "dark") return M({ color:0x3b3d40 });
    if(k === "white") return M({ color:0xe8e6e0 });
    if(k === "hedge") return M({ map:outTex("hedge", 256, 256, (x, w, h) => { noise(x, w, h, "#2f4a24", 2000, .25); for(let i = 0; i < 1500; i++){ const g = 50 + Math.random() * 70 | 0; x.fillStyle = `rgba(${g * .55 | 0},${g + 25},${g * .4 | 0},.9)`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 3 + Math.random() * 4, 2 + Math.random() * 2, Math.random() * 3, 0, 7); x.fill(); } }), color:0xffffff });
    if(k === "fan") return M({ map:outTex("fan", 256, 256, (x, w, h) => { x.fillStyle = "#dcdad3"; x.fillRect(0, 0, w, h); x.fillStyle = "#3a3b3d"; x.beginPath(); x.arc(w * .4, h / 2, h * .4, 0, 7); x.fill(); x.strokeStyle = "#cfcdc6"; x.lineWidth = 3; for(let r = 12; r < h * .4; r += 12){ x.beginPath(); x.arc(w * .4, h / 2, r, 0, 7); x.stroke(); } for(let i = 0; i < 8; i++){ x.beginPath(); x.moveTo(w * .4, h / 2); x.lineTo(w * .4 + Math.cos(i * .785) * h * .4, h / 2 + Math.sin(i * .785) * h * .4); x.stroke(); } x.fillStyle = "#8f8d87"; for(let i = 0; i < 8; i++) x.fillRect(w * .86, h * .2 + i * 20, w * .1, 8); }), color:0xffffff });
    if(k === "glass") return new THREE.MeshLambertMaterial({ color:0x9fb6c2, transparent:true, opacity:.28, depthWrite:false });
    return M({ color:0x888888 }); }
  const OUT_G = new Map();
  function outsideG(id, J, fl, tower){ const key = id + ":" + (fl > 1 ? "b" : "g") + (tower ? "t" : ""); if(OUT_G.has(key)) return OUT_G.get(key);
    const g = new THREE.Group(); g.name = "lifeOutside"; const MAT = {}; const mat = (k) => MAT[k] || (MAT[k] = outMat(k));
    const box = (w, h, d, x, y, z, k, rep) => { const geo = new THREE.BoxGeometry(w, h, d); if(rep){ const uv = geo.attributes.uv, n = geo.attributes.normal; for(let i = 0; i < uv.count; i++){ const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const sx = ax > .5 ? d : w, sy = ay > .5 ? d : h; uv.setXY(i, uv.getX(i) * sx / rep, uv.getY(i) * sy / rep); } }
      const m = new THREE.Mesh(geo, mat(k)); m.position.set(x, y, z); m.userData.out = true; g.add(m); return m; };
    const zl = J.zl, xs = Math.max(J.b[0], -J.ww - 0.9), xe = Math.min(J.b[1], J.ww + 0.9), W = xe - xs, cx = (xs + xe) / 2;
    if(fl > 1){ const D = tower ? 2.0 : 1.3, z0 = zl - 0.12, zc = z0 - D / 2;
      box(W + 0.3, 0.18, D, cx, -0.2, zc, "con", 1.2);   // 床（防水の灰色）
      box(W + 0.3, 0.05, D - 0.1, cx, -0.085, zc, "dark", 0);
      g.children[g.children.length - 1].material = new THREE.MeshLambertMaterial({ color:0x6f736f });
      box(W + 0.3, 0.06, 0.18, cx, J.H + 0.25, zc, "con", 1.2);   // 上の階の床の縁
      box(W + 0.3, 0.25, D + 0.1, cx, J.H + 0.4, zc, "con", 1.2);
      if(tower){ const gl = box(W + 0.3, 1.05, 0.03, cx, 0.45, z0 - D, "glass"); gl.renderOrder = 2; box(W + 0.3, 0.06, 0.08, cx, 1.02, z0 - D, "alu"); box(W + 0.3, 0.1, 0.08, cx, -0.06, z0 - D, "alu"); }
      else { box(W + 0.3, 0.06, 0.07, cx, 1.08, z0 - D, "alu"); box(W + 0.3, 0.04, 0.05, cx, 0.02, z0 - D, "alu"); for(let x = xs - 0.1; x <= xe + 0.1; x += 0.11) box(0.022, 1.04, 0.022, x, 0.55, z0 - D, "alu");
        box(W + 0.3, 0.22, 0.12, cx, -0.2, z0 - D, "con", 1.2); }
      for(const sx of [xs - 0.14, xe + 0.14]){ const p = box(0.04, 1.85, D - 0.05, sx, 0.9, zc, "part"); p.material = p.material.clone(); }   // 隣との仕切り板
      box(0.03, 0.03, W - 0.4, cx, 1.85, zc, "alu").rotation.y = Math.PI / 2;   // 物干し竿
      for(const sx of [xs + 0.15, xe - 0.15]){ box(0.04, 0.35, 0.04, sx, 2.05, zc, "alu"); }
      const ac = box(0.78, 0.56, 0.28, xe - 0.6, 0.2, z0 - 0.3, "fan"); ac.rotation.y = Math.PI;   // エアコンの室外機
      box(0.06, 0.08, 0.2, xe - 0.6 + 0.3, -0.04, z0 - 0.3, "dark"); box(0.06, 0.08, 0.2, xe - 0.6 - 0.3, -0.04, z0 - 0.3, "dark");
    } else { const z0 = zl - 0.12, DG = 3.4;
      box(0.9, 0.18, 0.45, -J.ww * 0.3, -0.12, z0 - 0.25, "con", 0.6);   // 沓脱ぎの段
      box(W + 1.6, 0.06, 0.6, cx, -0.32, z0 - 0.3, "con", 1.2);   // 犬走り
      const gv = box(W + 1.6, 0.05, DG - 0.6, cx, -0.34, z0 - 0.6 - (DG - 0.6) / 2, "gravel", 1.5);
      box(1.6, 0.051, 1.2, cx + 0.4, -0.335, z0 - 1.9, "grass", 1.2);
      const zw = z0 - DG; box(W + 1.8, 0.8, 0.15, cx, 0.06, zw, "block", 0.8);   // ブロック塀と目隠しのフェンス
      for(let x = cx - (W + 1.8) / 2 + 0.04; x <= cx + (W + 1.8) / 2; x += 0.13) box(0.07, 0.85, 0.03, x, 0.9, zw, "dark");
      box(W + 1.8, 0.05, 0.06, cx, 1.34, zw, "dark"); box(W + 1.8, 0.05, 0.06, cx, 0.5, zw, "dark");
      for(const sx of [cx - (W + 1.8) / 2, cx + (W + 1.8) / 2]){ box(0.15, 0.8, DG, sx, 0.06, z0 - DG / 2, "block", 0.8);
        for(let z = z0 - 0.05; z > zw; z -= 0.13) box(0.03, 0.85, 0.07, sx, 0.9, z, "dark"); box(0.06, 0.05, DG, sx, 1.34, z0 - DG / 2, "dark"); }
      // 植え込み（丸い葉の塊をいくつか重ねる）と、庭の飛び石
      const hm = mat("hedge"); for(let i = 0; i < 7; i++){ const hx = xs + 0.3 + i * (W - 0.6) / 6; for(let q = 0; q < 3; q++){ const r = 0.22 + Math.random() * 0.14, geo = new THREE.IcosahedronGeometry(r, 1), pa = geo.attributes.position;
          for(let v = 0; v < pa.count; v++){ const k = 1 + (Math.random() - 0.5) * 0.25; pa.setXYZ(v, pa.getX(v) * k, pa.getY(v) * k * 0.85, pa.getZ(v) * k); } geo.computeVertexNormals();
          const m = new THREE.Mesh(geo, hm); m.position.set(hx + (Math.random() - 0.5) * 0.3, -0.1 + r * 0.8 + q * 0.12, zw + 0.35 + (Math.random() - 0.5) * 0.2); m.userData.out = true; g.add(m); } }
      for(let i = 0; i < 4; i++) box(0.38, 0.04, 0.38, -J.ww * 0.3 + i * 0.15, -0.3, z0 - 0.75 - i * 0.55, "con", 0.5).rotation.y = i * 0.4;
      const st = (x) => { box(0.04, 1.6, 0.04, x, 0.45, z0 - 1.0, "alu"); box(0.5, 0.04, 0.04, x, -0.33, z0 - 1.0, "alu"); };   // 物干し台
      st(xs + 0.4); st(xe - 0.4); box(xe - xs - 0.7, 0.03, 0.03, cx, 1.2, z0 - 1.0, "alu");
      const ac = box(0.78, 0.56, 0.28, xe - 0.55, -0.03, z0 - 0.32, "fan"); ac.rotation.y = Math.PI;
    }
    g.traverse(o => { if(o.isMesh) o.userData.out = true; }); g.visible = false; OUT_G.set(key, g); return g; }
  let extG = null, extKey = "", extCol = []; const EXT_AO = new Map();
  function extAo(m){ if(!EXT_AO.has(m)) EXT_AO.set(m, new Promise(res => new THREE.TextureLoader().load("data/life/home_" + m + "_ao.jpg?v=" + EXT_VER, t => { t.flipY = false; t.encoding = THREE.LinearEncoding; res(t); }, undefined, () => res(null)))); return EXT_AO.get(m); }
  function extClear(){ if(extG && extG.parent) extG.parent.remove(extG); extG = null; extKey = ""; extObst = null; extObstLast = null;
    for(const b of extCol){ if(b.wc){ b.wc.y0 = b.wc.y1 = -1e9; } else if(b.car) Car.clearBlock(b.x, b.z, b.r); } extCol = []; }
  function extPlace(){ const X = home && HOME_EXT[home.id], lot = X && extLot(home); if(!X || !lot){ extClear(); return false; }
    const key = home.id + ":" + lot.x + ":" + lot.z + ":" + (P && P.name); if(extKey === key) return true; extClear(); extKey = key;
    const I = EXT[X.m], c = Math.cos(lot.th), s = Math.sin(lot.th);
    for(const q of I.col){ if(!lot.full && q[2] >= I.zfront0 - 0.05) continue;   // v315: 敷地が建物だけの時は、前の当たり（カーポートの柱・門柱）を付けない
      const p = L2W(lot, (q[0] + q[1]) / 2, (q[2] + q[3]) / 2), hl = (q[1] - q[0]) / 2, hw = (q[3] - q[2]) / 2;
      if(typeof WCol !== "undefined") extCol.push({ wc:WCol.add(p.x, p.z, c, -s, hl, hw, lot.y - 0.3, lot.y + 9, "lifehome") });
      if(q[4]) continue;   // v335: 車の来ない所の物（裏・横の庭）は歩く当たりだけ
      const thin = hl < 0.4 || hw < 0.4; if(thin && hl * hw * 4 < 0.2) continue;   // v315: 細い柱は車の升目（約 1 m）より細いので、車の当たりは付けない（駐車の位置をふさがないように）
      const pts = (h) => { if(h < 0.4) return [0]; if(!thin){ const o = []; for(let a = -h + 0.4; a <= h - 0.4; a += 1.2) o.push(a); return o; }
        const n = Math.max(1, Math.ceil(2 * h / 0.9)); return Array.from({ length:n }, (_, i) => -h + (i + 0.5) * 2 * h / n); };   // 細長い物は端から端まで等しく
      const As = pts(hl), Bs = pts(hw);
      const r = thin ? 0 : 0.6;   // v315: 郵便受け・門柱のような細長い物も、真ん中の列だけ車の当たりにする
      for(const a of As) for(const b of Bs){ const x = p.x + a * c + b * s, z = p.z - a * s + b * c; Car.addBlock(x, z, r, lot.y - 0.5, lot.y + 9); extCol.push({ car:true, x, z, r }); } }
    extObst = { lot, boxes:I.col.filter(q => q[4] && (lot.full || q[2] < I.zfront0 - 0.05)) }; extObstHook();   // v335: 升目の車の当たりを付けない物は、自分の車だけ長方形で調べる
    const g = new THREE.Group(); g.name = "lifeHomeExt"; g.position.set(lot.x, lot.y, lot.z); g.rotation.y = lot.th; scene.add(g); extG = g;
    extAo(X.m).then(ao => glb("home_" + X.m, { ao, v:EXT_VER }).then(src => { if(!src || extG !== g) return; const c = src.clone(true); extFull = !!lot.full; extGomiV = -1; c.traverse(o => { if(!lot.full && /^FRONT/.test(o.name)) o.visible = false; if(/GBN?_/.test(o.name)) o.visible = false; if(o.isMesh && o.material && LEAF_DEPTH.has(o.material)) o.customDepthMaterial = LEAF_DEPTH.get(o.material); }); g.add(c); extNight(true); }));   // v315: 駐車場ぶんの敷地が無い時は、前の小物（カーポート・門柱）を置かない
    const dd = I.doors.find(d => d.unit === X.unit) || I.doors[0];   // 表札: 自分の部屋の扉の横
    if(P && P.name){ const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.09), new THREE.MeshBasicMaterial({ map:nameTex(P.name) })); pl.position.set(dd.x + 0.6, dd.y + 1.5, dd.fz + 0.08); g.add(pl); }
    const gp = I.gpname; if(gp && lot.full && P && P.name){ const pl = new THREE.Mesh(new THREE.PlaneGeometry(gp.w, gp.h), new THREE.MeshBasicMaterial({ map:nameTex(P.name) })); pl.position.set(gp.x, gp.y, gp.z); g.add(pl); }   // v335: 一戸建ての門柱の表札
    return true; }
  let extNightV = -1, extGomiV = -1, extFull = false, extObst = null, extObstLast = null;
  // v335: 家の敷地の塀・物置・給湯器は 1 m の升目の車の当たりを付けない（歩く通り道をふさぐので）。代わりに自分の車の車体の範囲を、その箱と比べて止める
  function extObstHook(){ if(!Car.C || Car.C._lifeObst) return; const base = Car.C.obst; Car.C._lifeObst = true;
    Car.C.obst = (x, z, fx, fz, dir) => (base && base(x, z, fx, fz, dir)) || extObstHit(x, z, fx, fz, dir); }
  function extObstHit(x, z, fx, fz, dir){ const O = extObst; if(!O || !O.boxes.length || !extG) return null; const L = O.lot, C = Car.C;
    if(Math.hypot(x - L.x, z - L.z) > 40 || Math.abs((C.h ?? L.y) - L.y) > 2.5) return null;
    const cs = (Car.P && Car.P.corners) || [[2.2, 0.85], [-2.2, -0.85]]; let u0 = 1e9, u1 = -1e9, wm = 0;
    for(const [u, w] of cs){ u0 = Math.min(u0, u); u1 = Math.max(u1, u); wm = Math.max(wm, Math.abs(w)); }
    const c = Math.cos(L.th), s = Math.sin(L.th), hu = (u1 - u0) / 2, uc = (u0 + u1) / 2;
    // 車体の長方形（向き gx, gz）と箱の、重なりの深さ（分離軸）。離れていれば 0
    const pen = (px, pz, gx, gz) => { const fl = [gx * c - gz * s, gx * s + gz * c], sl = [fl[1], -fl[0]], AX = [[1, 0], [0, 1], fl, sl];   // 敷地の座標での前と横の向き
      const dx = px + gx * uc - L.x, dz = pz + gz * uc - L.z, cx = dx * c - dz * s, cz = dx * s + dz * c; let worst = 0;
      for(const q of O.boxes){ const bx = (q[0] + q[1]) / 2, bz = (q[2] + q[3]) / 2, ex = (q[1] - q[0]) / 2, ez = (q[3] - q[2]) / 2; let m = 1e9;
        for(const a of AX){ const r = hu * Math.abs(fl[0] * a[0] + fl[1] * a[1]) + wm * Math.abs(sl[0] * a[0] + sl[1] * a[1]) + ex * Math.abs(a[0]) + ez * Math.abs(a[1]);
          const o = r - Math.abs((cx - bx) * a[0] + (cz - bz) * a[1]); if(o < m) m = o; if(m <= 0) break; }
        if(m > worst) worst = m; }
      return worst; };
    // 今の位置と向き（前に通した向き）から、動いた先まで 0.1 m ごとに調べる（速くても突き抜けない）。
    // 通すのは、どこも重ならない（2 mm まで）か、今よりはっきり浅くなる動きだけ（ゆるみを積み重ねない。めり込んでいても抜ける向きには動ける）
    const ox = Number.isFinite(C.x) ? C.x : x, oz = Number.isFinite(C.z) ? C.z : z, d = Math.hypot(x - ox, z - oz);
    const last = extObstLast && Math.hypot(extObstLast.x - ox, extObstLast.z - oz) < 0.5 ? extObstLast : null;
    const p0 = pen(ox, oz, last ? last.fx : fx, last ? last.fz : fz), n = d > 3 ? 1 : Math.max(1, Math.ceil(d / 0.1));
    for(let i = 1; i <= n; i++){ const t = i / n, p = pen(ox + (x - ox) * t, oz + (z - oz) * t, fx, fz); if(p > 0.002 && p > p0 - 0.002) return "塀や物置"; }
    extObstLast = { x, z, fx, fz }; return null; }
  // v335: ごみ置き場のカラスよけネットとごみ袋は、燃えるごみの日（月・木）の朝 5:30〜9:30 だけ出す
  function extGomi(){ if(!extG) return; const t = tod(), wd = wdOf(dayIdx()), v = extFull && (wd === 1 || wd === 4) && t >= 5.5 * 3600 && t < 9.5 * 3600 ? 1 : 0; if(v === extGomiV) return; extGomiV = v;
    extG.traverse(o => { if(/GBN?_/.test(o.name)) o.visible = !!v; }); }
  function extNight(force){ if(!extG) return; const hr = viewHour(), n = hr < 5.5 || hr >= 17.5 ? 1 : 0; if(!force && n === extNightV) return; extNightV = n;
    extG.traverse(o => { const m = o.material; if(!m || !m.emissive) return; if(m.name === "win"){ m.emissive.setHex(n ? 0x6a5132 : 0x000000); } else if(m.name === "doorlamp"){ m.emissive.setHex(n ? 0xffe2a0 : 0x000000); m.emissiveIntensity = 1; } }); }

  /* v349: ナビは徒歩と同じ walknav.js（歩き・路面電車・バス・電車）。ここは生活モードの行き先・お店の営業時間・スマホの画面・車への引き渡しをつなぐ */
  let navCar = null, navOn = false, navBack = null;
  const navGuide = () => typeof WalkNav !== "undefined" ? WalkNav.guiding : null;
  const jobShop = () => { const W = P && P.work; return W && W.job && W.job.shop && Number.isFinite(W.job.shop.x) && (W.job.shop.x || W.job.shop.z) ? W.job.shop : null; };
  const homeDest = () => door ? { n:"家（" + homeOf(P.home).town + "）", x:door.x, z:door.z, k:"home", icon:"home", lab:"" } : null;
  const shopDest = (q) => ({ n:q.name, x:q.x, z:q.z, y:q.lazy ? undefined : q.y, shop:q, lab:KIND_N[q.kind] || "お店" });
  const KIND_N = { conv:"コンビニ", super:"スーパー", eat:"飲食店", drug:"ドラッグストア", clinic:"診療所", post:"郵便局" };
  const staffAt = s => { const a = Chika.D.acts.find(q => q.k === s.kind); if(!a) return null; const w = Chika.toW(a.x, a.z); return { x:w[0], y:Chika.FY, z:w[1] }; };   // 駅の地下の勤め先は、通路のスタッフ入口まで案内する
  function navPlaces(){ if(!P) return []; const L = [], h = homeDest(); if(h) L.push(h);
    const j = jobShop(); if(j){ const n = nextShift(); L.push({ n:"勤め先（" + j.name + "）", x:j.x, z:j.z, ...staffAt(j), k:"work", icon:"work", lab:n ? "次は " + dateText(n.d) + " " + hm(n.s) : "" }); }
    const iv = P.work && P.work.iv; if(iv && iv.shop && Number.isFinite(iv.shop.x) && (iv.shop.x || iv.shop.z)) L.push({ n:"面接（" + iv.shop.name + "）", x:iv.shop.x, z:iv.shop.z, ...staffAt(iv.shop), k:"iv", icon:"work", lab:dateText(iv.d) + " 10:00〜12:00" });
    const c = mode !== "drive" && carAt(); if(c) L.push({ n:"止めた車（" + (P.car.kind || "車") + "）", x:c.x, z:c.z, k:"car", lab:"" });
    (SPOTS || []).forEach(s => L.push({ n:s.name, x:s.x, z:s.z, spot:s, lab:"岡山の名所" })); (SHOPS || []).forEach(q => L.push(shopDest(q))); return L; }
  // お店の営業時間: 行き先の札と案内に出す
  function navInfo(q){ let s = q.shop, p = q.spot; if(!s && !p){ let b = 26; for(const o of SHOPS || []){ const d = Math.hypot(o.x - q.x, o.z - q.z); if(d < b && (o.name === q.n || o.name.includes(q.n) || String(q.n).includes(o.name))){ b = d; s = o; } } if(!s) p = (SPOTS || []).find(o => o.poi === q.n || o.name === q.n); }
    if(s) return { open:shopOpen(s), hours:s.kind === "clinic" ? "9:00〜12:30・15:00〜18:00（木・土は午前だけ、日曜・祝日は休み）" : shopHours(s) }; if(p && typeof p.hours === "function") return { open:spotOpen(p), hours:hoursText(p) }; return null; }
  function navHost(){ if(navOn || typeof WalkNav === "undefined") return; navOn = true;
    WalkNav.host = { places:navPlaces, info:navInfo, toast,
      mount(app){ const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); if(mode !== "in" || !place || place.kind === "home") shopPanel(false); { const m = el("life-menu"); if(m) m.hidden = true; } sp.onclick = null; sp._o = { nav:true }; sp.hidden = false; sp.replaceChildren(app); },
      unmount(){ const sp = el("life-shop"); if(sp && sp._o && sp._o.nav) sp.hidden = true; },
      at(){ if(mode !== "in") return null; const d = place && place.kind !== "home" && place.door || door; return d ? { x:d.x, y:d.y, z:d.z } : null; },
      indoor:() => mode !== "out", blocked:() => mode === "setup" || !!sleeping || locked(),
      car(d){ const a = P.car && carAt(), w = Walk.where; return !!(a && w && mode === "out" && Math.hypot(d.x - w.x, d.z - w.z) > 400); }, goCar(d){ navCarGo(d); }, arrived(d){ if(navBack && Math.hypot(d.x - navBack.x, d.z - navBack.z) < 40) navBack = null; } }; }
  // 「車で行く」: 車まで歩いて案内し、乗ったら車のナビに行き先を渡す。降りたら、残りの道を歩いて案内する
  function navCarGo(d){ const a = carAt(); if(!a) return; navCar = { n:d.n, x:d.x, z:d.z }; if(nearCar()){ toast("車に乗ると、" + d.n + " までを車のナビで案内します。", 4800); carPanel(); return; }
    toast("まず、止めてある車まで案内します。乗ったあとは、車のナビが " + d.n + " まで案内します。", 5600); WalkNav.go({ n:"止めた車", x:a.x, z:a.z, y:a.y, nr:true }, "walk", true); }
  function navGo(d){ if(!d || typeof WalkNav === "undefined") return; if(driving()){ if(typeof Nav !== "undefined"){ Nav.setTarget({ x:d.x, z:d.z, name:d.n, r:30, kind:"drop" }, "user"); navCar = { n:d.n, x:d.x, z:d.z }; toast(d.n + " を車のナビの行き先にしました。"); } return; }
    navHost(); WalkNav.open({ dest:d }); }
  function navPanel(){ if(!P) return; if(driving()){ if(typeof Nav !== "undefined" && Nav.ui && Nav.ui.openPanel) Nav.ui.openPanel(); else toast("運転中は、右上の車のナビから行き先を選べます。"); return; } navHost(); if(WalkNav.ui && WalkNav.ui.open) WalkNav.ui.hide(); else WalkNav.open(navGuide() ? { cur:true } : null); }
  // 文の中に出てくる場所（メッセージや章の目標から、そのまま行けるように）
  function placesIn(txt, from){ const L = [], t = String(txt || ""); const add = (d, n) => { if(d && !L.some(q => Math.hypot(q.d.x - d.x, q.d.z - d.z) < 5)) L.push({ d, n:n || d.n }); };
    for(const s of SPOTS || []){ const n = s.name.replace(/（.*?）/g, ""), a = [n, s.poi, n.replace(/^岡山/, "")].filter(v => v && v.length >= 3); if(a.some(v => t.includes(v))) add({ n:s.name, x:s.x, z:s.z, spot:s, lab:"岡山の名所" }, n); }
    const w = Walk.where || door, near = (k) => { let b = null, bd = 1e9; for(const q of SHOPS || []){ if(q.kind !== k) continue; const d = Math.hypot(q.x - w.x, q.z - w.z) + (shopOpen(q) ? 0 : 3000); if(d < bd){ bd = d; b = q; } } return b && shopDest(b); };
    if(/面接/.test(t) && P.work && P.work.iv) add(navPlaces().find(q => q.k === "iv"), "面接の店"); if(/職場|シフト/.test(t + (from || "")) && jobShop()) add(navPlaces().find(q => q.k === "work"), "勤め先");
    if(/スーパー/.test(t)) add(near("super"), "近くのスーパー"); if(/コンビニ/.test(t)) add(near("conv"), "近くのコンビニ"); if(/内科|診療所/.test(t)) add(near("clinic"), "近くの診療所"); if(/郵便局/.test(t)) add(near("post"), "近くの郵便局");
    if(/お届けしました|届きました|新居|布団/.test(t)) add(homeDest(), "家"); return L.slice(0, 3); }
  const goBtns = (L) => { return L.length ? '<div class="oka-go">' + L.map(q => { goL.push(q.d); return '<button type="button" data-go="' + (goL.length - 1) + '">' + esc(q.n) + "へ行く</button>"; }).join("") + "</div>" : ""; };
  let goL = [];
  // お店（近い順・営業時間・ここへ行く）
  let shopTab = "near";
  function shopsPanel(){ if(!P) return; loadShops(); goL = []; const w = mode === "in" && door ? (place && place.kind !== "home" && place.door || door) : Walk.where || door, T = [["near", "近く"], ["conv", "コンビニ"], ["super", "スーパー"], ["eat", "飲食店"], ["drug", "薬"], ["clinic", "診療所"], ["post", "郵便局"], ["spot", "名所"]];
    let L = shopTab === "spot" ? (SPOTS || []).map(s => ({ n:s.name, x:s.x, z:s.z, spot:s, lab:"岡山の名所" })) : (SHOPS || []).filter(q => shopTab === "near" || q.kind === shopTab).map(shopDest);
    L.forEach(q => { q.d = Math.hypot(q.x - w.x, q.z - w.z); q.i = null; }); L.sort((a, b) => a.d - b.d); L = L.slice(0, 40); L.forEach(q => { q.i = navInfo(q); }); if(shopTab === "near") L = L.filter(q => q.i && q.i.open).slice(0, 14); else L = L.slice(0, 20);
    const h = '<div class="ls-h"><b>お店</b><button type="button" data-x>閉じる</button></div><div class="oka-tabs">' + T.map(t => '<button type="button" data-tab="' + t[0] + '" aria-pressed="' + (t[0] === shopTab) + '">' + t[1] + "</button>").join("") + "</div>" + (shopTab === "near" ? "<small>いま開いている、近くのお店です。</small>" : "") +
      (L.length ? L.map(q => { goL.push(q); return '<div class="ls-row"><span>' + esc(q.n) + "<i>" + (q.i ? '<em class="' + (q.i.open ? "op" : "cl") + '">' + (q.i.open ? "営業中" : "時間外") + "</em> " + esc(q.i.hours) + "<br>" : "") + esc(q.lab) + "・" + (q.d < 1000 ? Math.round(q.d / 10) * 10 + " m" : (q.d / 1000).toFixed(1) + " km") + '</i></span><span><button type="button" data-go="' + (goL.length - 1) + '">行く</button></span></div>'; }).join("") : "<small>" + (SHOPS ? "見つかりませんでした。" : "読み込んでいます。少し待ってから開き直してください。") + "</small>");
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { shops:true }; sp.innerHTML = h;
    sp.onclick = (e) => { if(e.target.closest("[data-x]")){ sp.hidden = true; return; } const t = e.target.closest("[data-tab]"); if(t){ shopTab = t.dataset.tab; shopsPanel(); return; } goClick(e); }; }
  function goClick(e){ const b = e.target.closest("[data-go]"); if(!b) return false; const d = goL[+b.dataset.go]; if(d){ if(noDrive()) return true; navGo(d); } return true; }
  // ホームの「次の電車・バス」
  let depT = 0; function depsFill(force){ const e = el("lp-dep"); if(!e || typeof WalkNav === "undefined" || !WalkNav.board) return; if(!force && performance.now() - depT < 12000) return; depT = performance.now(); navHost();
    WalkNav.board(3, (L) => { const q = el("lp-dep"); if(!q) return; if(!L){ depT = performance.now() - 9000; return; } q.innerHTML = L && L.length ? L.map(s => '<div class="lp-st"><b>' + esc(s.n) + "<small>" + esc(s.kn) + "・約 " + (Math.round(s.d / 10) * 10) + ' m</small></b>' + s.L.map(v => '<div><i style="background:' + v.c + '">' + esc(v.line) + "</i><span>" + esc(v.dest) + " 行き" + (v.stand ? "・" + esc(v.stand) + "番のりば" : "") + "</span><time>" + hm(v.dep) + "</time><em>" + (v.dep - S.clock < 60 ? "まもなく" : "あと " + Math.floor((v.dep - S.clock) / 60) + " 分") + "</em></div>").join("") + "</div>").join("") : "<small>近くに、これから 1 時間以内に出る便はありません。</small>"; }); }

  /* ---------- 見た目 ---------- */
  const ORIGINS = ["東京都", "大阪府", "兵庫県", "広島県", "愛知県", "福岡県", "北海道", "香川県", "鳥取県", "海外", "そのほか"];
  const AGES = [["young", "20代"], ["", "30代"], ["middle", "40〜50代"], ["old", "60代以上"]];
  const OUTFITS = [["casual", "普段着"], ["suit", "スーツ"], ["work", "作業着"]];
  const COLORS = [["白", [1, 1, 1]], ["黒", [0.22, 0.22, 0.24]], ["紺", [0.25, 0.3, 0.45]], ["灰", [0.6, 0.62, 0.66]], ["ベージュ", [0.92, 0.84, 0.7]], ["茶", [0.5, 0.38, 0.3]], ["えんじ", [0.55, 0.22, 0.24]], ["深緑", [0.3, 0.42, 0.34]], ["水色", [0.7, 0.8, 0.92]]];
  function charList(sex, age, outfit){
    const L = (typeof HumanKit !== "undefined" && HumanKit.chars) || [];
    const ageOk = (c) => age === "" ? !c.tags.some(t => ["young", "middle", "old"].includes(t)) : c.tags.includes(age);
    let r = L.map((c, i) => ({ c, i })).filter(o => o.c.sex === sex && !o.c.walkOnly);   // v279: 歩くだけの人は自分の姿に使わない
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
  function findDoor(h){return drainBootSteps(findDoorSteps(h));}
  function* findDoorSteps(h){
    if(h._door !== undefined) return h._door;
    if(HOME_EXT[h.id]){ const d = yield* extDoorSteps(h); if(d) return (h._door = d); }   // v276: 自分の家の建物を建てる家
    const W = Walk.life; let best = null;
    const free = (qx, qz) => Car.inG(qx, qz) && Car.pedestrianSurface(qx, qz) !== 9 && W.usable(qx, qz, Car.hAt(qx, qz));
    const open = (x, z, dx, dz) => { for(const e of [1.5, 3, 4.5]){ if(!free(x - dx * e, z - dz * e)) return false; } for(const sd of [-1.6, 1.6]) if(!free(x - dx * 3 + dz * sd, z - dz * 3 - dx * sd)) return false; return true; };   // 玄関の前（道の側）に奥行き 4.5m・幅 3.2m の空き
    for(let r = 0; r <= 100 && !best; r += 4){
      const n = r ? Math.max(8, Math.round(r * 0.4)) : 1;
      for(let i = 0; i < n && !best; i++){
        if((i&7)===0)yield "玄関を準備中…";const a = i / n * Math.PI * 2, x = h.cx + r * Math.cos(a), z = h.cz + r * Math.sin(a);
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
    const out = [], tt = typeof BusTT !== "undefined" && BusTT.ready;
    if(tt) for(const q of BusTT.near(x, z, 1500)){ const s = q.s, key = "バス停" + s.name; if(out.some(o => o.key === key)) continue; out.push({ key, kind:"バス停", name:s.name, d:q.d, x:s.x, z:s.z }); }   // v348: 時刻表のバス停（走っている便だけを見ると、時刻で変わるため）
    try { for(const l of (Walk.svc || [])) for(const s of (l.stops || [])){ const e = s.entry; if(!e || !s.name || tt && l.bw) continue; const d = Math.hypot(e.x - x, e.z - z); const kind = l.kind === "tram" ? "電停" : l.kind === "bus" ? "バス停" : l.kind === "jr" ? "駅" : "";
      const key = kind + s.name; const o = out.find(q => q.key === key); if(o){ if(d < o.d){ o.d = d; o.x = e.x; o.z = e.z; } continue; } out.push({ key, kind, name:s.name, d, x:e.x, z:e.z }); } } catch(e){}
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
#life-hud .lh-n{font-weight:700;font-size:14px} #life-hud .lh-d{opacity:.9} #life-hud .lh-m{font-size:16px;font-weight:800;color:#ffd27a;margin-top:2px} #life-hud .lh-j{font-size:12px;color:#9fe0b8} #life-hud .lh-j:empty{display:none}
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
#life-toast{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:72;background:#1c2330ee;color:#fff;border-radius:12px;padding:12px 18px;font:15px system-ui,"Noto Sans JP",sans-serif;max-width:80vw;text-align:center;pointer-events:none;opacity:0;transition:opacity .4s}
#life-toast.on{opacity:1}
#life-hud .lh-s{display:grid;grid-template-columns:auto 1fr;gap:3px 7px;align-items:center;margin-top:5px;font-size:11px} #life-hud .lh-s b{display:block;height:7px;border-radius:4px;background:#ffffff22;overflow:hidden} #life-hud .lh-s i{display:block;height:100%}
#life-menu{max-height:70vh;overflow:auto}
@media (max-height:440px){html body #life-menu{top:8px;bottom:8px;max-height:calc(100% - 16px);z-index:33}}
#life-shop{position:fixed;right:14px;top:150px;z-index:32;width:min(380px,calc(100% - 28px));max-height:calc(100% - 170px);overflow:auto;background:#fbf8f2;color:#1d2230;border-radius:13px;box-shadow:0 8px 30px #0007;padding:14px 14px 10px;font:14px system-ui,"Noto Sans JP",sans-serif}
#life-shop[hidden]{display:none} #life-shop b{display:block;font-size:16px;margin-bottom:8px} #life-shop small{display:block;color:#6a6252;margin:8px 0;line-height:1.5}
#life-shop .ls-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px dashed #d8cdb8} #life-shop .ls-row i{font-style:normal;font-size:11px;color:#7a715f} #life-shop .ls-sum{font-weight:800;font-size:16px}
#life-shop button{padding:6px 10px;border:1px solid #d8cdb8;border-radius:8px;background:#fff;color:#1d2230;font:inherit;cursor:pointer;margin:2px} #life-shop button.hot{background:#c0632b;border-color:#c0632b;color:#fff;font-weight:700;width:100%;padding:10px}
#life-shop .ls-x{position:absolute;right:8px;top:6px;border:0;background:none;font-size:20px} #life-shop{position:fixed}
@media (max-width:720px){ #life-shop{top:auto;bottom:10px;right:10px;max-height:60vh} }
#life-ask{position:fixed;inset:0;z-index:70;display:grid;place-items:center;background:#0006;font:15px system-ui,"Noto Sans JP",sans-serif} #life-ask[hidden]{display:none}
#life-ask .la-box{background:#fbf8f2;color:#1d2230;border-radius:14px;padding:18px 20px;max-width:min(420px,88vw);box-shadow:0 10px 40px #0007} #life-ask p{margin:0 0 14px;line-height:1.6;white-space:pre-line}
#life-ask .la-row{display:flex;gap:8px;justify-content:flex-end} #life-ask button{padding:10px 16px;border-radius:10px;font:inherit;cursor:pointer;border:2px solid #d8cdb8;background:#fff;color:#1d2230} #life-ask .la-ok{background:#c0632b;border-color:#c0632b;color:#fff;font-weight:700}
#life-sleep,#life-work{position:fixed;inset:0;z-index:61;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(5,7,12,.72);color:#fff;font:15px system-ui,"Noto Sans JP",sans-serif;text-align:center;padding:20px} #life-sleep[hidden],#life-work[hidden]{display:none} #life-sleep button,#life-work button{padding:10px 22px;border-radius:10px;border:0;background:#c0632b;color:#fff;font:inherit;font-weight:700;cursor:pointer}
#life-fade{position:fixed;inset:0;z-index:60;background:#05070c;color:#fff;display:grid;place-items:center;font:18px system-ui,"Noto Sans JP",sans-serif;opacity:0;pointer-events:none;transition:opacity 1s}
#life-fade.on{opacity:1;pointer-events:auto}
body.life-setup #walk-ui,body.life-indoor #walk-ui{display:none!important}
body.life-setup #life-hud,body.life-setup #life-prompt{display:none}
body.life-drive #car-menu,body.life-drive #life-d1{display:none}
body.life-drive #life-hud{top:62px;left:14px;right:auto}
#life-d1{position:fixed;top:150px;right:14px;z-index:30;width:236px;background:#1c2330e0;color:#fff7ea;border:1px solid #f1c48a55;border-radius:12px;padding:8px 11px;font:12.5px system-ui,"Noto Sans JP",sans-serif;pointer-events:auto}
#life-d1[hidden]{display:none} #life-d1 .d1-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:3px} #life-d1 ol{margin:0;padding-left:18px} #life-d1 li{opacity:.6;margin:1px 0} #life-d1 li.ok{opacity:.55;text-decoration:line-through} #life-d1 li.now{opacity:1;font-weight:700;color:#ffd27a}
#life-d1 .d1-b{background:none;border:1px solid #f1c48a66;color:#fff7ea;border-radius:8px;font:12px inherit;padding:2px 7px;cursor:pointer} #life-d1 .d1-t{display:flex;gap:7px;align-items:center;margin-top:5px;font-weight:700} #life-d1 .d1-a{display:inline-block;color:#7fe0ff;font-size:15px}
#life-d1 small{display:block;color:#d9cdb6;margin-top:3px} #life-d1 .d1-f{opacity:.7}
@media (max-width:720px){ #life-d1{top:auto;bottom:300px;right:10px;width:210px} }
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
  /* v295: ボタンを何度も続けて押しても、二重に払う・出入りが重なる・確認の画面が重なることがないようにする。
     画面が暗くなっている間（移動・料理・寝ているなど）と確認の画面が出ている間は、ほかの操作を受け付けない。同じボタンは 0.22 秒あけないと受け付けない */
  let fadeOnAt = 0, lockUntil = 0, movedAt = 0;
  function locked(){ const now = performance.now(); if(sleeping) return true; if(warpJob) return true; if(fadeOnAt && now - fadeOnAt < 15000) return true; const a = el("life-ask"); if(a && !a.hidden) return true; return now < lockUntil; }
  function hold(ms){ lockUntil = Math.max(lockUntil, performance.now() + (ms || 300)); }
  { let lastB = null, lastT = 0;
    document.addEventListener("click", (e) => { if(!on) return; const t = e.target; if(!t || !t.closest) return;
      const b = t.closest("#life-shop button, #life-menu button, #li-acts button, #life-hud button, #life-prompt"); if(!b) return;
      const now = performance.now(), same = b === lastB && now - lastT < 220; lastB = b; lastT = now;
      if((locked() && (b.id !== "lh-menu" || sleeping || warpJob || fadeOnAt || (el("life-ask") && !el("life-ask").hidden))) || same){ e.stopImmediatePropagation(); e.preventDefault(); return; } setTimeout(() => hold(320), 0); }, true); }
  function ask(text, okLab, noLab, safe){ { const a0 = el("life-ask"); if(a0 && !a0.hidden) return Promise.resolve(false); } return new Promise((res) => { let e = el("life-ask"); if(!e){ e = document.createElement("div"); e.id = "life-ask"; document.body.appendChild(e); }
    e.innerHTML = '<div class="la-box" role="dialog" aria-modal="true"><p>' + esc(text) + '</p><div class="la-row"><button type="button" class="la-no">' + esc(noLab || "やめる") + '</button><button type="button" class="la-ok">' + esc(okLab || "はい") + "</button></div></div>"; e.hidden = false;
    let fin = false; const done = (v) => { if(fin) return; fin = true; e.hidden = true; e.innerHTML = ""; hold(300); res(v); };
    e.querySelector(".la-ok").addEventListener("click", () => done(true)); e.querySelector(".la-no").addEventListener("click", () => done(false)); setTimeout(() => { try { e.querySelector(safe ? ".la-no" : ".la-ok").focus(); } catch(_){} }, 30); }); }
  function fade(v, text){ let e = el("life-fade"); if(!e){ e = document.createElement("div"); e.id = "life-fade"; document.body.appendChild(e); } e.textContent = text || ""; e.classList.toggle("on", !!v); fadeOnAt = v ? performance.now() : 0; if(!v) hold(350); }

  /* ---------- メニュー（index.html）: 乗り物の列に「岡山で生活」、保存枠の一覧 ---------- */
  let sel = 1;
  function slotLine(n){ const d = slotGet(n);
    if(!d) return '<div class="ln-slot' + (sel === n ? " on" : "") + '" data-slot="' + n + '"><span><b>枠 ' + n + '：空き</b><small>新しく生活を始めます</small></span></div>';
    const h = homeOf(d.home);
    return '<div class="ln-slot' + (sel === n ? " on" : "") + '" data-slot="' + n + '"><span><b>枠 ' + n + '：' + esc(d.name) + '（' + dayNo(d) + '日目）</b><small>最後に保存 ' + dateText(curDay(d)) + ' ' + hm(d.clock) + ' ・ ' + esc(h.town) + ' ・ 所持金 ' + yen(d.money) + '</small></span><span class="ln-x"><button type="button" data-exp="' + n + '">書き出す</button><button type="button" data-del="' + n + '">消す</button></span></div>'; }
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
      d.innerHTML = '<p>' + esc(RULE.menu) + '</p><div id="life-slots"></div><div class="ln-imp"><label>保存ファイルを読み込む <input type="file" id="life-import" accept="application/json,.json"></label></div>';
      wn.after(d);
      try { sel = store().last || 1; } catch(e){}
      menuRender();
      d.addEventListener("click", (e) => {
        const ex = e.target.closest("[data-exp]"), del = e.target.closest("[data-del]"), s = e.target.closest("[data-slot]");
        if(ex){ e.stopPropagation(); exportSlot(Number(ex.dataset.exp)); return; }
        if(del){ e.stopPropagation(); const n = Number(del.dataset.del), q = slotGet(n); if(q) ask("枠 " + n + "（" + q.name + "）の生活を消しますか？ 元に戻せません。", "消す").then(ok => { if(!ok) return; if(!slotPut(n, null)){ toast("消せませんでした（ブラウザの保存に書き込めません）。"); return; } menuRender(); if(typeof applyMenu === "function") applyMenu(); toast("枠 " + n + " を消しました。"); }); return; }
        if(s){ sel = Number(s.dataset.slot); menuRender(); if(typeof applyMenu === "function") applyMenu(); }
      });
      el("life-import").addEventListener("change", async (e) => { const f = e.target.files && e.target.files[0]; if(!f) return;
        let j = null; try { j = JSON.parse(await f.text()); } catch(err){ toast("読み込めませんでした（JSON の形になっていません）。今の枠はそのままです。", 5200); e.target.value = ""; return; }
        if(!j || j.kind !== "okaden-life"){ toast("読み込めませんでした（「岡山で生活」の保存ファイルではありません）。今の枠はそのままです。", 5200); e.target.value = ""; return; }
        if(num_(j.v) && j.v > SAVE_V){ toast("読み込めませんでした（新しい版で作られた保存です）。今の枠はそのままです。", 5200); e.target.value = ""; return; }
        const why = checkLife(j.data); if(why){ toast("読み込めませんでした（" + why + "）。今の枠はそのままです。", 5200); e.target.value = ""; return; }
        const n = sel; if(slotGet(n) && !(await ask("枠 " + n + " を読み込んだ生活で置き換えますか？ 今の枠は 1 つだけ控えを取っておきます。", "置き換える"))){ e.target.value = ""; return; }
        if(!slotBackup(n)){ toast("今の枠の控えを取れなかったので、置き換えませんでした（ブラウザの保存の空きが足りないかもしれません）。", 6000); e.target.value = ""; return; }
        if(!slotPut(n, j.data)){ toast("保存できませんでした（ブラウザの保存の空きが足りないかもしれません）。今の枠はそのままです。", 6000); e.target.value = ""; return; }
        menuRender(); if(typeof applyMenu === "function") applyMenu(); toast("枠 " + n + " に読み込みました。"); e.target.value = ""; });
    }
  }
  function exportSlot(n){ const d = slotGet(n); if(!d) return; try { exportSlot_(n, d); } catch(e){ toast("書き出せませんでした（" + (e && e.message || "わからない理由") + "）。"); } }
  function exportSlot_(n, d){ const blob = new Blob([JSON.stringify({ kind:"okaden-life", v:1, data:d }, null, 1)], { type:"application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "okayama-life-" + n + "-" + dayNo(d) + "日目.json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  function menuLabel(){ const d = slotGet(sel); return d ? "枠 " + sel + "：" + d.name + "（" + dayNo(d) + "日目）" : "枠 " + sel + "：新しく始める"; }
  function startLabel(){ return slotGet(sel) ? "続きから暮らす" : "岡山での生活をはじめる"; }
  function go(){ const p = new URLSearchParams({ m:"walk", life:String(sel) }); if(!slotGet(sel)) p.set("fresh", "1"); const v = QS.get("v"); if(v) p.set("v", v);
    const j = store(); j.last = sel; storeSave(j); location.href = "play.html?" + p; }

  /* ---------- 始める（play.html） ---------- */
  function boot(){return drainBootSteps(bootSteps());}
  function* bootSteps(){
    on = true; css(); origFov = camera.fov;
    const saved = fresh ? null : slotGet(slot);
    keysInit(); bgmInit();
    if(saved){ P = saved; home = homeOf(P.home); door = yield* findDoorSteps(home); toReal();
      const away = P.saved ? Math.max(0, (Date.now() - P.saved) / 3600000) : 0;   // 閉じていた時間（時間）
      P.day = realDay(); P.clock = realSec();
      yield* Walk.steps({at:P.pos&&!P.pos.in?P.pos:door||undefined,clock:P.clock}); if(!Walk.active)return;
      syncLight(); awayProc(away);
      mode = "out";   // v258: 保存から始めた時も外にいる扱いに（以前は "" のままで、F で店や家に入れなかった）
      statInit(); workInit(); icInit(); loadShops(); applyLook(); lastDay = P.day; setTimeout(dayProc, 1500); try { Walk.life.onRide(onRide); } catch(e){} document.title = "岡山で生活 — OKADEN 岡山シミュレーター";
      hud(); placeDoorMesh(); setTimeout(warmUp, 800);
      if(P.pos && P.pos.in){ enterHome(!!P.sleep); toast((P.sleep ? (realSec() < 11 * 3600 && realSec() > 4 * 3600 ? "おはようございます。" : "よく眠れましたか。") : "おかえりなさい。") + dateText(P.day) + "、" + hm(P.clock) + "です。", 4200); if(P.sleep){ P.sleep = null; setTimeout(() => save("wake"), 2000); } }
      else toast(dateText(P.day) + " " + hm(P.clock) + "　" + P.name + "さんの生活の続きです。");
      return;
    }
    // 新しく: 最初の候補の家の前で見た目を決める
    P = { v:1, name:"", origin:ORIGINS[0], age:"young", sex:"m", outfit:"casual", char:"", color:0, hair:1, home:HOMES[0].id, money:30000, bank:250000, day:realDay(), clock:realSec(), rt:1, d0:realDay(), start0:"eki", pos:null, car:null, lotsV:2, made:Date.now(), saved:0, play:0, log:[], inv:[{ id:"water_500", n:1 }, { id:"oni_sake", n:1 }], st:{ full:70, en:90 } };
    home = HOMES[0]; door = yield* findDoorSteps(home);
    yield* Walk.steps({ at: door || undefined, clock: P.clock }); if(!Walk.active)return;syncLight();
    document.title = "岡山で生活 — OKADEN 岡山シミュレーター"; pickChar(); setup(0); setTimeout(warmUp, 800);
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
        HOMES.filter(o => !o.lv).map(o => { const dd = findDoor(o), st = dd ? nearStops(dd.x, dd.z).slice(0, 2) : [], eki = dd ? Math.hypot(dd.x, dd.z) : 0;
          return '<button type="button" class="lf-home' + (P.home === o.id ? " on" : "") + '" data-home="' + o.id + '"><span class="lf-rent">月 ' + yen(o.rent) + '</span><b>' + esc(o.town) + "</b><small>" + esc(o.kind) + "・" + esc(o.lay) + "・約" + o.m2 + "㎡・" + o.built + "年築（築" + (2027 - o.built) + "年）<br>" + esc(o.park) + "<br>" +
            (st.length ? "最寄り: " + st.map(s => esc(s.name) + (s.kind ? s.kind : "") + " 歩いて約" + walkMin(s.d) + "分").join("・") + "<br>" : "") + (dd ? "岡山駅前から直線で約 " + (eki / 1000).toFixed(1) + " km・" : "") + esc(o.note) + (dd ? "" : "<br>（玄関の場所が見つかりませんでした）") + "</small></button>"; }).join("") +
        '<p class="lf-note">物件は架空です。家賃・築年は、アットホームの岡山市北区の家賃相場（1K 平均 4.28 万円、2026 年 12 月に確認）より安い古い部屋として決めました。初期費用は払い済みとします。</p>' +
        '<div class="lf-nav"><button type="button" class="lf-back" data-goto="1">戻る</button><button type="button" class="lf-go" id="lf-next">確かめる</button></div>';
    } else {
      const o = homeOf(P.home);
      h = '<h2>これで始めます</h2><p class="lf-sub">' + esc(P.origin) + "から岡山へ。今日は引っ越しの日です。</p>" + steps +
        '<div class="lf-sum"><div><span>名前</span><b>' + esc(P.name) + '</b></div><div><span>住む家</span><b>' + esc(o.town) + "・" + esc(o.lay) + '</b></div><div><span>家賃</span><b>月 ' + yen(o.rent) + '</b></div><div><span>財布</span><b>' + yen(P.money) + '</b></div><div><span>銀行の残高</span><b>' + yen(P.bank) + '</b></div><div><span>車</span><b>' + esc(P.car ? P.car.kind + RULE.car : "まだ持っていません（Lv 4 から中古の軽が買えます）") + '</b></div><div><span>始まり</span><b>' + dateText(realDay()) + " " + hm(realSec()) + "（今の日本時間・" + seasonName() + "）" + "</b></div></div>" +
        '<label class="lf-f">始まる場所</label><div class="lf-row">' + opt("start0", "eki", "岡山駅前から新居へ") + opt("start0", "home", "新居の前から") + "</div>" +
        '<label class="lf-f">保存する枠</label><div class="lf-row">' + [1, 2, 3].map(n => '<button type="button" class="lf-opt' + (slot === n ? " on" : "") + '" data-slotsel="' + n + '">枠 ' + n + (slotGet(n) ? "（上書き）" : "") + "</button>").join("") + "</div>" +
        '<p class="lf-note">' + esc(P.start0 === "eki" ? RULE.eki : RULE.start) + '</p>' +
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
    u.querySelectorAll("[data-home]").forEach(b => b.addEventListener("click", () => { P.home = b.dataset.home; home = homeOf(P.home); door = findDoor(home); placeDoorMesh(); if(door) Walk.life.teleport(door.x, door.z, outYaw(door), door.y); setup(step); }));
    if(nx) nx.addEventListener("click", () => { nameOk(); if(step === 0 && !P.name) return;
      if(step < 3){ if(step === 1){ home = homeOf(P.home); door = findDoor(home); placeDoorMesh(); if(door) Walk.life.teleport(door.x, door.z, outYaw(door), door.y); } setup(step + 1); return; }
      if(slotGet(slot)) ask("枠 " + slot + " の生活を新しい生活で上書きしますか？ 前の生活は消えます。", "上書きして始める").then(ok => { if(ok) startLife(); }); else startLife(); });
    preview = 0;
  }
  function startLife(){
    const u = el("life-ui"); if(u) u.innerHTML = ""; document.body.classList.remove("life-setup"); mode = "out"; window.__camfix = null; restoreFov();
    home = homeOf(P.home); door = findDoor(home);
    const eki = P.start0 === "eki" ? ekiStart() : null;
    if(eki) Walk.life.teleport(eki.x, eki.z, eki.yaw, eki.y); else if(door) Walk.life.teleport(door.x, door.z, outYaw(door), door.y);
    P.d1 = { from:eki ? "eki" : "home", done:{}, hide:false };   // v263: 岡山の初日の案内（新しく始めた生活だけ）
    P.day = realDay(); Clock.jump(realSec()); syncLight(); bgmTick(true); P.d0 = P.day; P.proc = P.day; lastDay = P.day; statInit(); workInit(); P.ic = undefined; icInit(); try { Walk.life.onRide(onRide); } catch(e){} P.proc = P.day; loadShops(); hud(); placeDoorMesh(); save("start");
    const u2 = new URL(location.href); u2.searchParams.set("life", String(slot)); u2.searchParams.delete("fresh"); history.replaceState(null, "", u2);
    toast(dateText(P.day) + "。" + P.name + "さん、岡山での生活が始まりました。" + (eki ? "JR 岡山駅の東口を出たところです。右上の案内の矢印の方へ、新居まで行ってみましょう。" : "まずは後ろの家に入ってみましょう（F）。"), 6500);
    d1Render(true);
  }
  /* v263: JR 岡山駅の東口を出た所（電停の方を向く）。見つからなければ電停のまわりの広い歩道、それもなければ null（家の前から始める） */
  function ekiStart(){ try { const W = Walk.life, tram = [], jr = [];
      for(const l of (Walk.svc || [])) for(const st of (l.stops || [])){ if(!st.entry) continue; if(l.kind === "tram" && /岡山駅前/.test(st.name || "")) tram.push(st.entry); if(l.kind === "jr" && st.name === "岡山") jr.push(st.entry); }
      if(!tram.length) return null; const t = tram[0];
      // JR 岡山駅の改札（東口）から、電停の方へ 10〜40m 進んだ所（駅を出たところ）。電停の上や線路は避ける
      const ok = (x, z) => { if(!Car.inG(x, z)) return false; if(typeof nearTramTrack === "function" && nearTramTrack(x, z)) return false; const k = Car.pedestrianSurface(x, z); return k !== 9 && k !== 1 && !Chika.inBox(x, z, 2) && W.usable(x, z, Car.hAt(x, z)); };
      const g = jr.slice().sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
      if(g){ const L = Math.hypot(t.x - g.x, t.z - g.z) || 1, ux = (t.x - g.x) / L, uz = (t.z - g.z) / L;
        for(let d = 12; d <= Math.min(40, L - 12); d += 2){ const x = g.x + ux * d, z = g.z + uz * d; if(!ok(x, z)) continue; const p = W.landing(x, z); if(p && !Chika.inBox(p.x, p.z, 1)) return { x:p.x, y:p.y, z:p.z, yaw:Math.atan2(ux, uz) }; } }
      for(let r = 12; r <= 60; r += 3) for(let i = 0; i < 16; i++){ const a = i / 16 * Math.PI * 2, x = t.x + r * Math.cos(a), z = t.z + r * Math.sin(a);
        if(!ok(x, z) || !ok(x + 3, z) || !ok(x - 3, z) || !ok(x, z + 3) || !ok(x, z - 3)) continue; const p = W.landing(x, z); if(!p) continue;
        return { x:p.x, y:p.y, z:p.z, yaw:door ? Math.atan2(door.x - p.x, door.z - p.z) : 0 }; } } catch(e){} return null; }

  /* ---------- v263: 岡山の初日（強制ではない案内。寄り道してよく、隠せる） ----------
     レビュー「移住した瞬間がない」「夜スタートで閉店に詰ませない」への答え。順番に 1 つずつ、行き先の向きと距離を出す。
     買う所は、今あいている一番近いコンビニかスーパー（コンビニは 24 時間なので夜でも詰まない） */
  const D1 = [ { k:"arrive", n:"新居に着く", only:"eki" }, { k:"home", n:"家に入る" }, { k:"buy", n:"近くの店で食べ物を買う" }, { k:"eat", n:"何か食べる" }, { k:"sleep", n:"布団で寝る（保存されます）" } ];
  function d1On(){ return !!(P && P.d1 && !P.d1.end); }
  function d1List(){ return D1.filter(q => !q.only || (P.d1 && P.d1.from === q.only)); }
  function d1Next(){ return d1On() ? d1List().find(q => !P.d1.done[q.k]) : null; }
  function d1(k){ if(!d1On() || P.d1.done[k]) return; if(k === "home") P.d1.done.arrive = 1; P.d1.done[k] = 1; xpAdd(20, "岡山の初日");
    if(!d1Next()){ P.d1.end = 1; memAdd("岡山の初日", "引っ越してきた日"); toast("岡山での 1 日目、おつかれさまでした。ここからは自由に暮らしてください（案内はここまで）。", 6500); }
    d1Render(true); }
  function d1Shop(){ const w = Walk.where; if(!w || !SHOPS) return null; let b = null, bd = 1e9;
    for(const s of SHOPS){ if((s.kind !== "conv" && s.kind !== "super") || !shopOpen(s)) continue; const d = Math.hypot(s.x - w.x, s.z - w.z); if(d < bd){ bd = d; b = s; } } return b; }
  function d1Target(){ const q = d1Next(); if(!q) return null; const w = Walk.where;
    if(q.k === "arrive" || q.k === "home" || (q.k === "sleep" && mode === "out")) return door ? { x:door.x, z:door.z, n:"新居（" + homeOf(P.home).town + "）" } : null;
    if(q.k === "buy" && mode === "out"){ const s = d1Shop(); return s ? { x:s.x, z:s.z, n:s.name } : null; }
    return null; }
  let d1Key = "";
  function d1Render(force){ let e = el("life-d1");
    if(!d1On() || mode === "setup" || navGuide()){ if(e) e.hidden = true; return; }
    if(!e){ e = document.createElement("div"); e.id = "life-d1"; document.body.appendChild(e);
      e.addEventListener("click", (ev) => { if(ev.target.closest("[data-d1n]")){ const t = d1Target(); if(t) navGo(t); return; } if(ev.target.closest("[data-d1h]")){ P.d1.hide = !P.d1.hide; d1Key = ""; d1Render(true); } }); }
    e.hidden = false;
    const q = d1Next(), t = d1Target(), w = Walk.where; let dist = "", rot = 0, hint = "";
    if(t && w && mode === "out"){ const d = Math.hypot(t.x - w.x, t.z - w.z); dist = d < 1000 ? Math.round(d / 10) * 10 + " m" : (d / 1000).toFixed(1) + " km";
      rot = Math.atan2(t.x - w.x, t.z - w.z) - (Walk.life.yaw || 0);
      if(q.k === "arrive" && d > 600){ const st = nearStops(door.x, door.z).filter(o => o.kind === "電停" || o.kind === "バス停")[0]; hint = "歩いて約 " + walkMin(d) + " 分" + (st ? "。" + st.name + st.kind + "で降りると、そこから歩いて約 " + walkMin(st.d) + " 分" : ""); }
      else if(q.k === "buy"){ hint = "歩いて約 " + walkMin(d) + " 分（いま開いている店）"; } }
    else if(q && mode === "in"){ hint = q.k === "eat" ? "右上の「生活メニュー」の持ち物から食べられます" : q.k === "sleep" ? (place && place.kind === "home" ? "奥の部屋の布団で F" : "家に帰って布団で") : q.k === "buy" ? (place && place.kind !== "home" ? "棚の前で F → レジでお会計" : "外に出て、近くのコンビニへ") : ""; }
    else if(q && q.k === "eat"){ hint = "右上の「生活メニュー」の持ち物から食べられます"; }
    const key = (P.d1.hide ? 1 : 0) + "|" + (q && q.k) + "|" + (t && t.n) + "|" + dist + "|" + hint + "|" + Math.round(rot * 20);
    if(!force && key === d1Key) return; d1Key = key;
    if(P.d1.hide){ e.innerHTML = '<button type="button" data-d1h class="d1-b">岡山の初日 ›</button>'; return; }
    e.innerHTML = '<div class="d1-h"><b>岡山の初日</b><button type="button" data-d1h class="d1-b" aria-label="案内を隠す">隠す</button></div>' +
      '<ol>' + d1List().map(o => '<li class="' + (P.d1.done[o.k] ? "ok" : o === q ? "now" : "") + '">' + (P.d1.done[o.k] ? "✓ " : "") + esc(o.n) + "</li>").join("") + "</ol>" +
      (t && dist ? '<div class="d1-t"><span class="d1-a" style="transform:rotate(' + (-rot).toFixed(3) + 'rad)">▲</span><span>' + esc(t.n) + " まで " + dist + '</span></div><button type="button" data-d1n class="d1-n">ナビで行き方を見る</button>' : "") +
      (hint ? '<small>' + esc(hint) + "</small>" : "") + '<small class="d1-f">寄り道しても大丈夫です。</small>'; }

  function restoreFov(){ if(origFov && camera.fov !== origFov){ camera.fov = origFov; camera.updateProjectionMatrix(); } }

  /* ---------- 上の表示（名前・日付・お金） ---------- */
  function hud(){
    let h = el("life-hud"); if(!h){ h = document.createElement("div"); h.id = "life-hud"; document.body.appendChild(h);
      // v275: 上に時刻（発車標の文字）、名前、お金 3 つ、4 つの調子、下にスマホと生活メニュー（見た目は okaui.css）
      h.innerHTML = '<div class="lh-d" id="lh-d"></div><div class="lh-n" id="lh-n"></div><div class="lh-m" id="lh-m"></div><div class="lh-j" id="lh-j"></div><div class="lh-s" id="lh-s"></div><div class="lh-btns"><button type="button" id="lh-phone">スマホ</button><button type="button" id="lh-menu" title="生活メニュー（Shift+L）">生活メニュー <small>Shift+L</small></button></div>';
      el("lh-menu").addEventListener("click", () => lifeMenu());
      el("lh-phone").addEventListener("click", phoneKey); }
    hudTick(true); d1Render(true);
  }
  let hudKey = "";
  function hudTick(force){
    if(!P || !el("lh-n")) return;
    const day = P.day + Math.floor(S.clock / 86400), t = S.clock;
    const st = P.st || { full:0, en:0 };
    const key = day + "|" + Math.floor(t / 60) + "|" + P.money + "|" + P.bank + "|" + (P.ic ? P.ic.bal : "-") + "|" + (P.owe || 0) + "|" + mode + "|" + Math.round(st.full) + "|" + Math.round(st.en) + "|" + Math.round(st.mood ?? 70) + "|" + Math.round(st.clean ?? 80) + "|" + (P.xp || 0) + "|" + ((P.msgs || []).length);
    const key2 = key + "|" + (P.sick ? P.sick.how + P.sick.until : "-"); if(!force && key2 === hudKey) return; hudKey = key2;
    el("lh-n").innerHTML = esc(P.name) + "<small>" + (day - (P.d0 || 0) + 1) + "日目</small><em>Lv " + lvOf(P.xp || 0) + "</em>";
    { const pb = el("lh-phone"), u = unread(); if(pb) pb.innerHTML = "スマホ" + (u ? "<em>" + u + "</em>" : ""); }
    el("lh-d").innerHTML = '<span class="lh-time">' + hm(t) + '</span><span class="lh-date">' + esc(dateText(day)) + "・" + seasonName() + "</span>" + (mode === "in" && place ? '<span class="lh-where">' + esc(place.kind === "home" ? "家の中" : place.name) + "</span>" : "");
    { const c = (k, v) => "<span><small>" + esc(k) + "</small><b>" + yen(v) + "</b></span>";
      el("lh-m").innerHTML = c("財布", P.money) + c("銀行", P.bank) + (P.ic ? c(P.ic.n, P.ic.bal) : '<span><small>IC カード</small><b>なし</b></span>') + (P.owe > 0 ? '<span class="owe"><small>未払い（ATM でおろすか、IC カードにチャージすると払われます）</small><b>' + yen(P.owe) + "</b></span>" : ""); }
    { const W = P.work, J = W && W.job && jobOf(W.job.id), n = J && nextShift(); el("lh-j").textContent = n ? "次の仕事 " + (n.d === day ? "今日" : dateText(n.d).replace(/^\d+月/, "")) + " " + J.s + ":00・" + W.job.shop.name : W && W.iv ? "面接 " + dateText(W.iv.d).replace(/^\d+月/, "") + " 10:00・" + W.iv.shop.name : ""; }
    const bar = (v) => '<i style="width:' + Math.round(v) + '%;background:' + (v < 20 ? "#e0533a" : v < 45 ? "#e8b13a" : "#5cc07a") + '"></i>';
    el("lh-s").innerHTML = '<span>満腹</span><b>' + bar(st.full) + '</b><span>体力</span><b>' + bar(st.en) + '</b><span>気分</span><b>' + bar(st.mood ?? 70) + '</b><span>清潔</span><b>' + bar(st.clean ?? 80) + "</b>" + (P.sick ? '<span>体調</span><b class="ls-sick" style="grid-column:span 3;white-space:nowrap;height:auto;background:none;overflow:visible;border-radius:0;font-size:12px;font-weight:600;color:#ffb86b">かぜ（' + (P.sick.how === "rx" ? "処方薬を飲んだ" : P.sick.how === "otc" ? "かぜ薬を飲んだ" : "治るまで " + Math.max(1, P.sick.until - dayIdx()) + " 日ほど") + "）</b>" : "");
  }
  /* v288: 建物の壁ぎわ・すき間に入って動けなくなった時に、近くの開けた歩ける所へ出す。
     自分の場所が歩けない所か、まわり 8 方向（45cm 先）のうち歩けるのが 1 つ以下なら「挟まった」とみなす（1.5 秒続いたら出す）。生活メニューからも出られる */
  let stuckT = 0, stuckN = 0;
  function okAt(x, z){ const W = Walk.life; return Car.inG(x, z) && Car.pedestrianSurface(x, z) !== 9 && W.usable(x, z, Car.hAt(x, z)); }
  function boxedAt(x, z, y){ const W = Walk.life, ok = (qx, qz) => W.usable(qx, qz, y); if(!ok(x, z)) return true; let n = 0; for(let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2; if(ok(x + Math.sin(a) * 0.45, z + Math.cos(a) * 0.45)) n++; } return n <= 1; }   // 今の高さで調べる（駅・ホーム・橋の上も）
  function openSpot(x, z){ for(let r = 0.8; r <= 40; r += 0.6){ const n = Math.max(8, Math.round(r * 6)); let best = null;
      for(let i = 0; i < n; i++){ const a = i / n * Math.PI * 2, qx = x + Math.sin(a) * r, qz = z + Math.cos(a) * r; if(!okAt(qx, qz)) continue; let open = true;
        for(let k = 0; k < 8 && open; k++){ const b = k / 8 * Math.PI * 2; if(!okAt(qx + Math.sin(b) * 1.1, qz + Math.cos(b) * 1.1)) open = false; }
        if(open){ best = { x:qx, z:qz, a }; break; } }
      if(best) return best; } return null; }
  function unstick(manual){ const w = Walk.where; if(!w || mode !== "out" || driving() || Walk.life.busy) { if(manual) toast("今は使えません。"); return false; }
    const p = exitSpot({x:w.x,z:w.z,y:Walk.life.y,yaw:Walk.life.yaw},manual?40:12); if(!p){ if(manual) toast("近くに出られる道が見つかりませんでした。スマホの「緊急ワープ」で家へ帰れます。", 4200); return false; }
    resetInput(); Walk.life.teleport(p.x,p.z,Walk.life.yaw,p.y); toast(manual ? "近くの歩ける所に出ました。" : "建物のすき間に入って動けなくなっていたので、近くの歩ける所に出ました。", 3600); return true; }
  function stuckTick(dt){ stuckT += dt; if(stuckT < 0.5) return; stuckT = 0; const w = Walk.where;
    if(!w || driving() || Walk.life.busy || warpJob || locked() || Chika.waiting(w.x, w.z, Walk.life.y)){ stuckN = 0; return; }   // 地下の形を読んでいる間は、その場で待つ
    if(!Walk.life.open(w.x,w.z,Walk.life.y)){ if(++stuckN >= 3){ stuckN = 0; unstick(false); } } else stuckN = 0; }
  /* ---------- v346: 緊急ワープサービス（2026-12-25 本人の依頼: 変な所に来て帰れない・面倒な時に、お金を払って 5 秒ほどで指定した場所へ）
     スマホの「緊急ワープ」（生活メニューにも）から開く。行き先: 家（いちばん上。家・エントランス・廊下の中では出さない）・車を止めた所・勤め先・岡山駅・最近ワープした所・名前で探した所。
       ナビの WalkNav（選ぶ画面 open({pick}) と standAt を持つ版）が入っていれば、その「地図や一覧から選ぶ」も出す。
     料金: 今いる所から行き先までの直線距離 × 1.3 を道のりとみなし、岡山県の普通車タクシー運賃（2025-11 改定: 初乗り 1.1 km 700 円・以降 250 m ごと 100 円）
       の 1.5 倍を 100 円単位に。一瞬で着くので割り増し 1.5 倍。最低 1,100 円（初乗りの 1.5 倍。歩ける近さを安く飛ばない）、最高 15,000 円（町の端から端でも払える額）。
     払い方: 着いてから、財布 → IC カードの順。家へ帰る時だけは足りなくても行け、足りない分は未払い。ほかの行き先は、足りないと使えない（着く時にも確かめる）。未払いは ATM でおろした時か IC カードにチャージした時に払われる。
     取り消し（暗転の前に「やめる」か Esc）、5 秒の間に店へ入った・乗った・寝たなど状況が変わった時、着けなかった時は、お金を取らない。
     着く所: 歩道を先に探し、無ければ車道でない地面。車道・建物・水・JR と路面電車の線路・橋の上・壁ぎわのすき間・物の中は避け、まわり 1m がほぼ開けている所。家は玄関の前。
       探すのは数こまに分けて行い（1 こま 14 ms まで）、画面を止めない。着いたあと町の読み込みを待ち、物に重なっていたら近くの開いた所へずらす。
       塀に囲まれた所かどうかは確実には調べられないので、家以外へ着いた時は、3 分以内（一時停止は数えない）で着いた所から 30 m より離れていない間、
       一覧の家のすぐ下に「もう一度（同じ行き先の、前の所から 12 m 以上離れた別の立てる所へ・無料）」を出す。1 回だけ。店に入る・運転するなど外を離れたら消える。
     乗り物: 運転中は、止まっていて車道の上でなければ、車をその場に止めて置いていく（「車」アプリに場所が出る）。走っている時・車道の上では使えない。
       電車・バス・タクシーに乗っている間は使えない（降りてから）。
     中から: 店・家・モール・地下街・診療所の中からも使える（外へ出てから飛ぶ）。会計前のかご・診察の会計・料理の注文が残っている時は、済ませてから。
     仕事: 勤務中（タイムカードの画面が出ている間）は使えない。勤務が終わるか早退してから。取り消せるのは暗転が始まる 2.8 秒目まで */
  const WARP_SEC = 5;
  // 車道か（細かい 0.5 m の地図はその場で作らせない）。1 m の車道地図があればそれ、無い軽い設定では 2 m 升を 1 m 広げて見る
  const warpRoad1 = (x, z) => { try { if(typeof Plaza !== "undefined" && Plaza.isRoad && Plaza.isRoad(x, z)) return true; } catch(e){}   // 岡山駅前広場のバス・タクシー・一般車の車路（升目では地面）
    try { if(RoadMap.OFF || (typeof LITE_LV !== "undefined" && LITE_LV >= 3)){ for(const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if(Car.kindAt(x + a, z + b) === 1) return true; return false; } return RoadMap.m1(x, z); } catch(e){ return false; } };
  let warpJob = null, warpBusy = false, jrCells = null, warpFree = null;   // warpFree: 着いた所が囲まれていた時のための「もう一度（同じ行き先の別の所へ・無料）」の権利
  let jrJX = false;
  function jrNear(x, z, ground, rr){ const jxOk = typeof JX !== "undefined" && !!JX.ready; if(!jrCells || (jxOk && !jrJX)){ const L0 = (typeof JR !== "undefined" && JR.lines) || []; if(!L0.length || !Car.G) return false; const G = Car.G, X0 = G.x0 - 50, Z0 = G.z0 - 50, X1 = G.x0 + G.nx * G.step + 50, Z1 = G.z0 + G.nz * G.step + 50;
      jrCells = new Map(); jrJX = jxOk;
      const put = (ax, az, bx, bz, el) => { if(Math.max(ax, bx) < X0 || Math.min(ax, bx) > X1 || Math.max(az, bz) < Z0 || Math.min(az, bz) > Z1) return; const sg = [ax, az, bx, bz, el];
        for(let ci = Math.floor((Math.min(ax, bx) - 7) / 32); ci <= Math.floor((Math.max(ax, bx) + 7) / 32); ci++) for(let cj = Math.floor((Math.min(az, bz) - 7) / 32); cj <= Math.floor((Math.max(az, bz) + 7) / 32); cj++){ const k = ci * 65536 + cj; let a = jrCells.get(k); if(!a) jrCells.set(k, a = []); a.push(sg); } };
      try { for(const L of L0){ const p = L.p || [], n = p.length / 3; for(let i = 0; i + 1 < n; i++){ if(L.tun && L.tun[i]) continue; put(p[i * 3], p[i * 3 + 2], p[i * 3 + 3], p[i * 3 + 5], !!(L.el && (L.el[i] || L.el[i + 1]))); } }
        // 広域の線（赤穂線など）。描き始め（r0）より先だけ
        if(jxOk) for(const br of JX.BR.values()){ const P = br.P, n = br.n | 0; if(!P || !n) continue; for(let i = Math.max(0, Math.floor((br.r0 || 0) / 2)); i + 1 < n; i++){ if(br.TN && (br.TN[i] || br.TN[i + 1])) continue; put(P[i * 3], P[i * 3 + 2], P[i * 3 + 3], P[i * 3 + 5], !!(br.hs || (br.BG && (br.BG[i] || br.BG[i + 1])))); } }   // br.el は電化の印。高架は点ごとの BG
      } catch(e){ jrCells = new Map(); } }
    const a = jrCells.get(Math.floor(x / 32) * 65536 + Math.floor(z / 32)); if(!a) return false; const R2 = (rr || 6) * (rr || 6);
    for(const [ax, az, bx, bz, el] of a){ if(ground && el) continue; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), ex = ax + dx * t - x, ez = az + dz * t - z; if(ex * ex + ez * ez < R2) return true; } return false; }   // 線路の中心から 6 m（32 m の升に線分を分けて置く）。ground: 高架の線路は除く（下は地面として使える）。rr: 半径
  function wetAt(x, z){ const W = S._WL; if(!W) return false; const i = Math.round((x - W.x0) / W.step), j = Math.round((z - W.z0) / W.step); return i >= 0 && j >= 0 && i < W.nx && j < W.nz && W.A[j * W.nx + i] !== -32768 && W.A[j * W.nx + i] / 100 > Car.hAt(x, z) - 0.3; }
  const warpZ = (p) => { const fe = el("life-fade"), wv = el("life-warp"), wk = el("life-work"); if(fe) fe.style.zIndex = p ? "58" : ""; if(wv) wv.style.zIndex = p ? "59" : "61"; };
  const warpPaused = () => { const p = typeof Pause !== "undefined" && (Pause.on || Pause.held); warpZ(p); return p; };   // 止めている間は一時停止の画面を上に出す
  function warpOk(x, z, side){ if(!Car.inG(x, z)) return false; const k = Car.pedestrianSurface(x, z); if(side ? k !== 2 : (k !== 2 && k !== 0)) return false;
    try { if(warpRoad1(x, z) || Car.kindAt(x, z) === 1) return false; } catch(e){}   // 1 m の車道の地図でも車道でない
    if(typeof nearTramTrack === "function" && nearTramTrack(x, z)) return false; if(jrNear(x, z) || wetAt(x, z)) return false;
    try { if(BridgeKit.B.length && BridgeKit.at(x, z, 0.5)) return false; } catch(e){}
    return Walk.life.usable(x, z, Car.hAt(x, z)); }
  function warpFit(qx, qz, side){ if(!warpOk(qx, qz, side)) return null; const rr = side ? 0.6 : 1.0, need = side ? 6 : 7; let open = 0; for(let k = 0; k < 8; k++){ const b = k / 8 * Math.PI * 2; if(warpOk(qx + Math.sin(b) * rr, qz + Math.cos(b) * rr, false)) open++; } if(open < need) return null;   // 歩道は細いので 0.6 m 先の 6 方向
    const p = Walk.life.landing(qx, qz); if(!p || Math.hypot(p.x - qx, p.z - qz) > 1.2) return null; const h = Car.hAt(p.x, p.z);
    if(!Number.isFinite(p.y) || Math.abs(p.y - h) > 0.9 || !warpOk(p.x, p.z, false) || boxedAt(p.x, p.z, p.y)) return null;
    try { if(WCol.depth(p.x, p.z, p.y, 0.3) > 0.004) return null; } catch(e){}
    { const rd = (b) => { for(let d = 1; d <= 5; d += 1){ const qx = p.x + Math.sin(b) * d, qz = p.z + Math.cos(b) * d, kk = Car.pedestrianSurface(qx, qz); if(kk === 9) return false; let m = false; try { m = warpRoad1(qx, qz); } catch(e){} if(kk === 1 || m) return true; } return false; };
      for(let k = 0; k < 4; k++){ const b = k / 8 * Math.PI * 2; if(rd(b) && rd(b + Math.PI)) return null; } }   // 向かい合う両側が 5 m 以内で車道なら、中央分離帯か交差点の島
    return p; }
  // 探した点から着く所までの間に川・堀・JR の線路があれば使わない（向こう岸へ飛ばない）
  function warpCross(x, z, p){ const d = Math.hypot(p.x - x, p.z - z), n = Math.max(2, Math.ceil(d / 0.75)); for(let i = 1; i < n; i++){ const t = i / n, qx = x + (p.x - x) * t, qz = z + (p.z - z) * t; if(wetAt(qx, qz) || jrNear(qx, qz, true)) return true; } return false; }   // 高架の線路の下をくぐるのは「越える」に数えない
  // 探す順: 輪を内から外へ。8 m までは歩道でも地面でもよい。その先は同じ輪で歩道を先に見て、地面しか無ければ覚えておき、
  // それより 20 m 外まで歩道が無ければ、その地面にする（敷地の中の点で、遠くの歩道へ飛ばない）。大きな建物の真ん中の点なら 200 m まで。40 点ごとに yield する
  function* warpSpotSteps(x, z, out, rMin, avoid){ const R = Car.pedestrianSurface(x, z) === 9 ? 200 : 80; let g = null;
    const take = (p, r) => { out.p = { x:p.x, y:p.y, z:p.z, yaw:r > 0.5 ? Math.atan2(x - p.x, z - p.z) : (Walk.life.yaw || 0) }; };
    const okP = (p, r) => p && !(avoid && Math.hypot(p.x - avoid.x, p.z - avoid.z) < 12) && !(r > 4 && !wetAt(x, z) && !jrNear(x, z, true) && warpCross(x, z, p));   // avoid: 「もう一度」では前に着いた所から 12 m 以上離す
    for(let r = rMin || 0; r <= R; r += 0.75){ const n = r ? Math.max(8, Math.round(r * 4)) : 1;
      for(const side of (r <= 8 ? [false] : [true, false])){ if(!side && g) continue;
        for(let i = 0; i < n; i++){ if(i && i % 40 === 0) yield r; const a = i / n * Math.PI * 2, p = warpFit(x + Math.sin(a) * r, z + Math.cos(a) * r, side);
          if(!okP(p, r)) continue; if(side || r <= 8){ take(p, r); return; } g = { p, r }; break; } }
      if(g && r > g.r + 20){ take(g.p, g.r); return; } yield r; }
    if(g) take(g.p, g.r); }
  function warpSpot(x, z, rMin){ if(!Car.G || !Number.isFinite(x) || !Number.isFinite(z)) return null; const o = {}; for(const _ of warpSpotSteps(x, z, o, rMin)); return o.p || null; }   // 試験用（一度に全部）
  function warpSpotAsync(x, z, rMin, cb, avoid){ const h = { stop:false }; if(!Car.G || !Number.isFinite(x) || !Number.isFinite(z)){ cb(null); return h; } const o = {}, it = warpSpotSteps(x, z, o, rMin, avoid);
    const run = () => { if(h.stop) return; let end = false; try { const t = performance.now(); while(performance.now() - t < 14){ if(it.next().done){ end = true; break; } } } catch(e){ console.warn("warp spot", e); o.p = null; end = true; } if(end){ cb(o.p || null); return; } setTimeout(run, 16); }; run(); return h; }
  function warpHere(){ if(drv) return { x:Car.C.x, z:Car.C.z }; if(mode === "in" && place && place.door) return place.door; return Walk.where || door || null; }
  // 着いてから 3 分（一時停止の間は数えない）、着いた所から 30 m より離れていない間だけ。店に入る・運転するなど外を離れたら消える
  setInterval(() => { const F = warpFree; if(!F) return; if((typeof Pause !== "undefined" && (Pause.on || Pause.held)) || warpJob) return; const w = Walk.where; if(!w || mode !== "out" || drv || Walk.life.busy){ warpFree = null; return; }
    F.sec += 1; F.maxD = Math.max(F.maxD, Math.hypot(w.x - F.x, w.z - F.z)); if(F.sec > 180 || F.maxD > 30) warpFree = null; }, 1000);
  const redoOk = (d) => { if(d.k !== "redo") return true; const F = warpFree, w = Walk.where; return !!(F && d.src === F && w && mode === "out" && !drv && Math.hypot(w.x - F.x, w.z - F.z) <= 30); };
  function warpFare(x, z){ const w = warpHere(); const km = w ? Math.hypot(x - w.x, z - w.z) / 1000 : 0, road = km * 1.3;
    const taxi = 700 + Math.max(0, Math.ceil((road - 1.1) / 0.25)) * 100; return Math.min(15000, Math.round(taxi * 1.5 / 100) * 100); }
  const warpCan = () => P.money + (P.ic ? P.ic.bal : 0);
  function warpBlocked(){ if(mode === "setup" || !P) return "今は使えません。"; if(sleeping) return "寝ている間は使えません。";
    if(Walk.life.busy && !drv) return "電車・バス・タクシーに乗っている間は使えません。降りてから使ってください。";
    if(drv){ if(Math.abs(Car.C.v) > 1.2) return "走っている間は使えません。止まってから使ってください（車はその場に置いていきます）。";
      const K = Car.C, fx = Math.sin(K.yaw), fz = Math.cos(K.yaw); let hl = 2.2, hw = 0.85; try { const dm = carDims(carOf(P.car.id).v); hl = dm.len / 2; hw = dm.wid / 2; } catch(e){} let bad = false, high = false, rail = false, wet = false; for(const [u, w] of [[0, 0], [hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]]){ const qx = K.x + fx * u + fz * w, qz = K.z + fz * u - fx * w, k = Car.pedestrianSurface(qx, qz); let m = false; try { m = warpRoad1(qx, qz); } catch(e){} let lot = false; try { lot = !!(Plaza.isLot && Plaza.isLot(qx, qz)); } catch(e){} if(!lot && (k === 1 || k === 2 || m)) bad = true;   // 駅前の島の中の駐車枠は置いていける
        const gh = Car.hAt(qx, qz); if(Number.isFinite(K.h) && Number.isFinite(gh) && Math.abs(K.h - gh) > 1) high = true;   // 橋・高架の上
        if(jrNear(qx, qz, true, 3.5) || (typeof nearTramTrack === "function" && nearTramTrack(qx, qz))) rail = true; if(wetAt(qx, qz)) wet = true;
        try { if(BridgeKit.at(qx, qz, 0.5)) high = true; } catch(e){} }
      if(high) return "橋や高架の上には車を置いていけません。橋を降りて駐車場に止めてから使ってください。";
      if(bad) return "車道や歩道の上には車を置いていけません。駐車場に止めてから使ってください。";
      if(rail) return "線路の上やすぐそばには車を置いていけません。線路から離れた駐車場に止めてから使ってください。";
      if(wet) return "水の上には車を置いていけません。駐車場に止めてから使ってください。"; }
    if(mode === "in" && place){ if(place.kind !== "home" && basket.length) return "かごに品物があります。お会計を済ませるか棚に戻してから使ってください。";
      if(place.kind === "clinic" && clv && clv.st !== "done") return clv.st === "pay" ? "診察のお会計がまだです。払ってから使ってください。" : "受付が済んでいます。診察が終わってから使ってください。";
      if(tray && place.kind === "mall") return "注文した料理を受け取ってから使ってください。"; if(eatOrd && place.kind === "eat") return "注文した料理を食べてから使ってください。"; }
    if(P.work && P.work.on) return "勤務中は使えません。勤務が終わるか、早退してから使ってください。";
    if(warpBusy) return "行き先を調べています。少し待ってください。"; if(warpJob) return "ワープの準備中です。";
    { const a = el("life-ask"); if((fadeOnAt && performance.now() - fadeOnAt < 15000) || (a && !a.hidden)) return "移動や読み込みの途中です。少し待ってから使ってください。"; } return ""; }   // 押した直後の短い hold は見ない
  const kmText = (km) => km < 0.05 ? "50 m 未満" : km < 1 ? "約 " + Math.round(km * 100) * 10 + " m" : "約 " + km.toFixed(1) + " km";
  function warpDests(){ const L = [], w = warpHere();
    const redo = warpFree ? { k:"redo", src:warpFree, base:warpFree.d.n, n:"もう一度 " + warpFree.d.n + "（別の立てる所へ・無料）", x:warpFree.d.x, z:warpFree.d.z, rMin:warpFree.d.rMin, avoid:{ x:warpFree.x, z:warpFree.z } } : null;
    if(door && !(mode === "in" && place && /^(home|mlobby|mcorr)$/.test(place.kind))) L.push({ k:"home", n:"家（" + homeOf(P.home).town + "）", x:door.x, z:door.z, fix:{ x:door.x, y:door.y, z:door.z, yaw:outYaw(door) } });
    if(redo) L.push(redo);   // 家のすぐ下に「もう一度」
    { const C = P.car, at = C && C.at; if(at && Number.isFinite(at.x) && Number.isFinite(at.z) && !drv) L.push({ k:"car", n:"車を止めた所", x:at.x, z:at.z, rMin:3 }); }
    const J = P.work && P.work.job; if(J && J.shop && Number.isFinite(J.shop.x) && (J.shop.x || J.shop.z)) L.push({ k:"work", n:"勤め先（" + J.shop.name + "）", x:J.shop.x, z:J.shop.z });
    const e = ekiStart(); if(e) L.push({ k:"eki", n:"岡山駅（東口）", x:e.x, z:e.z });   // 駅前は物が多いので、ほかの行き先と同じように立てる所を探し、着いた後もずらす
    for(const r of (Array.isArray(P.warpRecent) ? P.warpRecent : [])) if(r && Number.isFinite(r.x) && Number.isFinite(r.z) && !L.some(q => Math.hypot(q.x - r.x, q.z - r.z) < 30)) L.push({ k:"recent", n:String(r.n || "前に行った所"), x:r.x, z:r.z });
    return L; }
  function warpPanel(found){ const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { warp:true, phone:true };
    const why = warpBlocked(), can = warpCan(), w = warpHere(), row = (d, i) => { const f = d.k === "redo" ? 0 : warpFare(d.x, d.z), home = d.k === "home", ok = !why && (can >= f || home), km = w ? Math.hypot(d.x - w.x, d.z - w.z) / 1000 : 0;
      return '<div class="ls-row"><span>' + esc(d.n) + "<i>" + kmText(km) + "・" + (f ? yen(f) : "無料（もう一度の 1 回）") + (home && can < f ? "・足りない分は後払い" : !home && can < f ? "・お金が足りません" : "") + "</i></span><span><button type=\"button\" data-wp=\"" + i + '"' + (ok ? "" : " disabled") + ">" + (home && can < f ? "後払いで帰る" : "ワープ") + "</button></span></div>"; };
    const L = warpDests(), F = found || []; sp._wl = L.concat(F);
    let h = '<div class="ls-h"><b>緊急ワープ</b><button type="button" data-x>閉じる</button></div><small>選んだ所へ 5 秒ほどで着きます。料金は着いてから財布・IC カードで払います。暗くなる前に「やめる」を押した時と、着けなかった時はかかりません。家へ帰る時だけは、お金が足りなくても後払いで帰れます。<br>いま使えるお金 ' + yen(can) + "（財布と IC カード。銀行のお金は ATM でおろせます）" + (P.owe > 0 ? "・未払い " + yen(P.owe) : "") + (drv ? "<br>車はここに止めて置いていきます。" : "") + "" + "</small>" +
      (why ? '<div class="oka-story"><strong>' + esc(why) + "</strong></div>" : "") + (L.length ? L.map(row).join("") : "<small>近くの行き先はありません。下で探してください。</small>") +
      '<b>ほかの場所</b><div class="ls-row"><span><input id="wp-q" type="search" placeholder="名前で探す（例: 後楽園）" style="width:100%;box-sizing:border-box"></span><span><button type="button" data-wq>探す</button></span></div>' +
      (typeof WalkNav !== "undefined" && WalkNav && typeof WalkNav.open === "function" && typeof WalkNav.standAt === "function" ? '<button type="button" data-wmap>地図や一覧から選ぶ</button>' : "") +
      (F.length ? F.map((d, i) => row(d, L.length + i)).join("") : found ? "<small>見つかりませんでした。別の言い方で探してください。</small>" : "");
    sp.innerHTML = h; const q = el("wp-q"); if(q){ q.value = sp._wq || ""; q.addEventListener("keydown", (e) => { e.stopPropagation(); if(e.key === "Enter" && !e.isComposing && e.keyCode !== 229) warpFind(q.value); }); q.addEventListener("keyup", (e) => e.stopPropagation()); }
    sp.onclick = (e) => { if(e.target.closest("[data-x]")){ sp.hidden = true; return; } if(e.target.closest("[data-wq]")){ warpFind(q ? q.value : ""); return; }
      if(e.target.closest("[data-wmap]")){ sp.hidden = true; try { if(typeof navHost === "function") navHost(); WalkNav.open({ pick:{ title:"緊急ワープ", note:"行き先を選んでください", cb(d){ if(d && Number.isFinite(d.x) && Car.inG(d.x, d.z)) warpGo({ k:"pick", n:d.n || "選んだ場所", x:d.x, z:d.z }); else if(d) toast("その場所へはワープできません（町の範囲の外です）。", 3600); } } }); } catch(err){ console.warn("warp pick", err); warpPanel(); } return; }
      const b = e.target.closest("[data-wp]"); if(!b || b.disabled) return; const d = sp._wl[Number(b.dataset.wp)]; if(d){ sp.hidden = true; warpGo(d); } }; }
  function warpFind(s){ s = String(s || "").trim(); if(!s) return; { const sp = el("life-shop"); if(sp) sp._wq = s; } let R = [];
    try { if(typeof Nav !== "undefined" && Nav.search) R = Nav.search(s, undefined, warpHere() || undefined) || []; } catch(e){}   // 一致の種類（mt）を付けて返す Nav を先に使う
    try { if(!R.length && typeof WalkNav !== "undefined" && WalkNav && WalkNav.search) R = (WalkNav.search(s) || []).filter(Boolean); } catch(e){}
    { const w = warpHere(); if(w) R = R.map((r, i) => ({ r, i, d: Number.isFinite(r && r.x) ? Math.hypot(r.x - w.x, r.z - w.z) : 1e9 })).sort((a, b) => ((a.r.mt || 0) - (b.r.mt || 0)) || (a.d - b.d) || (a.i - b.i)).map(o => o.r); }   // 同じ名前の店は、今いる所に近い順
    warpPanel(R.filter(r => r && Number.isFinite(r.x) && Number.isFinite(r.z) && Car.inG(r.x, r.z)).slice(0, 8).map(r => ({ k:"find", n:String(r.n || r.name || s), x:r.x, z:r.z }))); }
  function warpGo(d){ const why = warpBlocked(); if(why){ toast(why, 4200); return; } if(!redoOk(d)){ toast("「もう一度」は使えなくなりました（3 分が過ぎたか、着いた所から離れたため）。お金はかかっていません。", 4800); return; }
    const f = d.k === "redo" ? 0 : warpFare(d.x, d.z), home = d.k === "home"; if(warpCan() < f && !home){ toast("お金が足りません（" + yen(f) + "）。家へは後払いで帰れます。", 4200); return; }
    const m0 = mode, p0 = place, d0 = !!drv;
    const confirm = (spot) => { if(mode !== m0 || place !== p0 || !!drv !== d0){ toast("調べている間に状況が変わったので、ワープをやめました（お金はかかっていません）。", 4200); return; }
      { const w0 = warpBlocked(); if(w0){ toast(w0, 4200); return; } }
      const f = d.k === "redo" ? 0 : warpFare(d.x, d.z), can = warpCan(); if(can < f && !home){ toast("お金が足りません（" + yen(f) + "）。家へは後払いで帰れます。", 4200); return; }
      { const a0 = el("life-ask"); if(a0 && !a0.hidden){ toast("ほかの確認が開いています。閉じてから、もう一度ワープを選んでください。", 4200); return; } }
      if(!redoOk(d)){ toast("「もう一度」は使えなくなりました。お金はかかっていません。", 4200); return; }
      ask((d.base || d.n) + "へ緊急ワープします。料金は " + (f ? yen(f) : "無料（もう一度の 1 回）") + (can < f ? "（足りない " + yen(f - can) + " は後払い）" : "") + (drv ? "。車はここに置いていきます" : "") + "" + "。", "ワープする", "やめる").then(ok => { if(!ok) return; const w2 = warpBlocked() || (redoOk(d) ? "" : "「もう一度」は使えなくなりました。"); if(w2){ toast(w2, 4200); return; } warpCount(d, spot, f); }); };
    if(d.fix){ confirm(d.fix); return; }
    warpBusy = true; let ov = el("life-warp"); if(!ov){ ov = document.createElement("div"); ov.id = "life-warp"; ov.style.cssText = "position:fixed;left:50%;bottom:18%;transform:translateX(-50%);z-index:61;background:rgba(13,22,40,.92);color:#f4f1e8;border-radius:14px;padding:14px 18px;text-align:center;font-weight:700;min-width:260px;box-shadow:0 6px 24px rgba(0,0,0,.4)"; document.body.appendChild(ov); }
    ov.innerHTML = '<div></div><button type="button" style="font-weight:700;margin-top:8px">やめる</button>'; ov.firstChild.textContent = "「" + (d.base || d.n) + "」の近くで、立てる場所を調べています…"; ov.hidden = false;
    const hS = warpSpotAsync(d.x, d.z, d.rMin, (spot) => { warpBusy = false; ov.hidden = true; if(!spot){ toast("「" + (d.base || d.n) + "」の近くに、" + (d.k === "redo" ? "前の所から離れた別の" : "") + "立てる場所が見つかりませんでした。" + (d.k === "redo" ? "家へは後払いでも帰れます" : "別の行き先を選んでください") + "（お金はかかっていません）。", 5200); return; } confirm(spot); }, d.avoid);
    ov.querySelector("button").onclick = () => { hS.stop = true; warpBusy = false; ov.hidden = true; toast("調べるのをやめました。お金はかかっていません。", 3000); }; }
  function warpKey(e){ if(!warpJob) return; if(warpJob.landing){ if(e.key === "p" || e.key === "P" || e.key === "Pause" || e.key === "Escape" || (e.key === "Enter" && warpPaused())) return; e.preventDefault(); e.stopPropagation(); return; } if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); warpStop("やめました。お金はかかっていません。"); } }   // 移る間は、乗る・入るなどのキーを止める（一時停止の P・Esc は通す）
  // 5 秒の秒読み。2.8 秒目で暗転して（暗くなりきるまで 1 秒）移り、残りの間に着く先の読み込みを待つ（取り消せるのは暗転の前まで）
  const WARP_GO = 2.8;
  function warpCount(d, spot, f){ let ov = el("life-warp"); if(!ov){ ov = document.createElement("div"); ov.id = "life-warp"; ov.style.cssText = "position:fixed;left:50%;bottom:18%;transform:translateX(-50%);z-index:61;background:rgba(13,22,40,.92);color:#f4f1e8;border-radius:14px;padding:14px 18px;text-align:center;font-weight:700;min-width:260px;box-shadow:0 6px 24px rgba(0,0,0,.4)"; document.body.appendChild(ov); }
    ov.innerHTML = '<div data-wt></div><span data-wn style="font-size:28px"></span><div style="height:6px;background:#2a3656;border-radius:3px;margin:8px 0"><i data-wb style="display:block;height:6px;border-radius:3px;background:#f0a020;width:0"></i></div><button type="button" data-wcancel style="font-weight:700">やめる（Esc・お金はかかりません）</button>';
    const qT = ov.querySelector("[data-wt]"), qN = ov.querySelector("[data-wn]"), qB = ov.querySelector("[data-wb]"), qC = ov.querySelector("[data-wcancel]"); qT.textContent = "緊急ワープの準備中… " + (d.base || d.n) + "へ";
    const t0 = performance.now(); warpJob = { d, spot, f, t0, iv:0, mode, place, drv:!!drv, busy:!!Walk.life.busy, work:!!(P.work && P.work.on), door, home:P.home };
    const draw = () => { const left = Math.max(0, WARP_SEC - (performance.now() - t0) / 1000); qN.textContent = String(Math.ceil(left)); qB.style.width = Math.round(100 * (1 - left / WARP_SEC)) + "%"; };
    draw(); ov.hidden = false; qC.onclick = () => warpStop("やめました。お金はかかっていません。");
    addEventListener("keydown", warpKey, true);
    warpJob.iv = setInterval(() => { if(!warpJob || warpJob.landing) return; if(warpPaused()){ warpStop("一時停止したので、ワープをやめました。お金はかかっていません。"); return; } if(performance.now() - t0 >= WARP_GO * 1000){ clearInterval(warpJob.iv); warpLand(); } else draw(); }, 100); }
  function warpStop(msg){ if(warpJob && warpJob.landing) return; removeEventListener("keydown", warpKey, true); warpZ(false); if(!warpJob) return; clearInterval(warpJob.iv); warpJob = null; const ov = el("life-warp"); if(ov) ov.hidden = true; if(msg) toast(msg, 4200); }
  function warpLand(){ try { warpLand0(); } catch(e){ console.warn("warp land", e); removeEventListener("keydown", warpKey, true); const ov = el("life-warp"); if(ov) ov.hidden = true; if(warpJob && warpJob.landing) fade(false); warpJob = null; warpZ(false); toast("ワープできませんでした（お金はかかっていません）。", 4200); } }
  function warpLand0(){ const J = warpJob; if(!J) return; const ov = el("life-warp");
    const quit = (msg) => { removeEventListener("keydown", warpKey, true); warpJob = null; if(ov) ov.hidden = true; if(J.landing) fade(false); warpZ(false); toast(String(msg).replace(/。$/, "") + "（お金はかかっていません）。", 5200); };
    const changed = () => mode !== J.mode || place !== J.place || !!drv !== J.drv || !!Walk.life.busy !== J.busy || !!(P.work && P.work.on) !== J.work || door !== J.door || P.home !== J.home;
    const blockedNow = () => { warpJob = null; const w = warpBlocked(); warpJob = J; return w; };
    if(changed()){ quit("準備の間に状況が変わった（店に入った・乗った・車を降りた・仕事が始まった・終わった・引っ越した など）ので、ワープをやめました"); return; }
    { const w = blockedNow(); if(w){ quit(w); return; } }
    { const f2 = J.d.k === "redo" ? 0 : warpFare(J.d.x, J.d.z); if(f2 > J.f){ quit("確認の後に動いて料金が変わった（" + yen(J.f) + " → " + yen(f2) + "）ので、ワープをやめました。もう一度選んでください"); return; } J.f = f2; }   // 確認の画面を開いたまま走った時
    if(J.d.k !== "home" && warpCan() < J.f){ quit("お金が足りなくなったので、ワープをやめました"); return; }
    if(!redoOk(J.d)){ quit("「もう一度」は使えなくなったので、ワープをやめました"); return; }
    const parkedCar = !!drv; if(drv){ driveEnd(); if(drv){ quit("ここでは車を降りられないので、ワープをやめました。少し動いてから使ってください"); return; } J.drv = false; J.mode = mode; J.place = place; }
    J.landing = true; if(ov) ov.querySelector("[data-wcancel]").style.visibility = "hidden"; fade(true, "緊急ワープ…"); warpZ(warpPaused());
    let rest = 0, paid = false, goPaused = 0;
    const go = () => { if(warpPaused()){ goPaused += 250; setTimeout(go, 250); return; } try {
        if(mode !== J.mode || place !== J.place || Walk.life.busy || sleeping){ quit("移る直前に状況が変わったので、ワープをやめました"); return; }
        if(mode === "in" && place){ if(!(place.kind === "home" ? leaveHome(true) : leavePlace())){ quit("安全に外へ出られなかったので、ワープをやめました"); return; } }
        const s = J.spot, p = Walk.life.teleport(s.x, s.z, s.yaw, s.y), w = Walk.where;
        if(!p || !w || Math.hypot(w.x - s.x, w.z - s.z) > 2){ quit("ワープできませんでした"); return; }
        warpFree = null;   // 移ったら前の「もう一度」の権利は消す（着いた後に、行き先が決まった所でなければ新しく作る）
        { let cash = Math.min(P.money, J.f); P.money -= cash; rest = J.f - cash; let ic = 0; if(rest > 0 && P.ic){ ic = Math.min(P.ic.bal, rest); P.ic.bal -= ic; rest -= ic; }
          if(cash + ic > 0) logMoney("緊急ワープ", -(cash + ic), J.d.n + "へ" + (ic ? (cash ? "（一部 " : "（") + P.ic.n + "）" : "")); if(rest > 0) owe(rest, "緊急ワープ " + J.d.n + "へ"); paid = true; }   // 移ったらすぐ払う（途中で保存されても、ただにならない）
        if(J.d.k === "find" || J.d.k === "pick" || J.d.k === "recent"){ P.warpRecent = [{ n:J.d.n, x:+J.d.x.toFixed(1), z:+J.d.z.toFixed(1) }].concat((Array.isArray(P.warpRecent) ? P.warpRecent : []).filter(r => r && Number.isFinite(r.x) && Number.isFinite(r.z) && Math.hypot(r.x - J.d.x, r.z - J.d.z) > 30)).slice(0, 5); }
        save("warp");
      } catch(e){ console.warn("warp", e); if(!paid){ quit("ワープできませんでした"); return; } }
      const s = J.spot, t1 = performance.now(); let lx = Walk.where ? Walk.where.x : s.x, lz = Walk.where ? Walk.where.z : s.z, ly = Walk.life.y;
      const nudge = () => { try { const q = Walk.where; if(J.d.fix || mode !== "out" || drv || Walk.life.busy || sleeping || !q || Math.hypot(q.x - lx, q.z - lz) > 0.3) return;   // 着いた所から動いていない時だけ（玄関の前はずらさない）
          if(WCol.depth(q.x, q.z, Walk.life.y, 0.23) > 0.004){ let best = null; for(let r = 0.75; r <= 8 && !best; r += 0.75) for(let i = 0; i < 16 && !best; i++){ const a = i / 16 * Math.PI * 2; { const c = warpFit(q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, false); if(c && !warpCross(q.x, q.z, c) && !(J.d.avoid && Math.hypot(c.x - J.d.avoid.x, c.z - J.d.avoid.z) < 12)) best = c; } } if(best){ Walk.life.teleport(best.x, best.z, Walk.life.yaw, best.y); lx = best.x; lz = best.z; ly = best.y; } } } catch(e){ console.warn("warp nudge", e); } };
      let pausedMs = 0, lastT = performance.now();
      const settle = () => { let done = false; try { const nowT = performance.now(); if(warpPaused()) pausedMs += nowT - lastT; lastT = nowT; if(warpPaused()){ setTimeout(settle, 250); return; }
          { const q = Walk.where; if(q && mode === "out" && Math.hypot(q.x - lx, q.z - lz) > 0.2) Walk.life.teleport(lx, lz, Walk.life.yaw, ly); }   // 暗い間は歩かせない（押したままのキー）
          let ready = typeof RoadMap === "undefined" || !RoadMap.ready || RoadMap.ready(s.x, s.z); try { if(typeof Stream !== "undefined" && Stream.pending && Stream.pending(s.x, s.z) > 0) ready = false; } catch(e){}   // 道と周りの建物のタイル
          const el2 = performance.now() - J.t0;
          if((!ready || el2 - pausedMs - goPaused < WARP_SEC * 1000) && performance.now() - t1 - pausedMs < 8000){ if(ov){ const n = ov.querySelector("[data-wn]"), b = ov.querySelector("[data-wb]"); if(n) n.textContent = el2 - pausedMs - goPaused >= WARP_SEC * 1000 ? "町を読み込んでいます…" : String(Math.max(1, Math.ceil(WARP_SEC - el2 / 1000))); if(b) b.style.width = Math.min(100, Math.round(100 * el2 / (WARP_SEC * 1000))) + "%"; } setTimeout(settle, 150); return; }
          done = true;
          nudge(); hudTick(true);
          { const q = Walk.where; warpFree = q && !J.d.fix && J.d.k !== "redo" ? { d:J.d, x:q.x, z:q.z, sec:0, maxD:0 } : null; } if(!J.f) logMoney("緊急ワープ", 0, (J.d.base || J.d.n) + "へ（もう一度・無料）");
          toast((J.d.base || J.d.n) + (Math.hypot(lx - J.d.x, lz - J.d.z) > 30 ? "の近くに着きました。" : "に着きました。") + "緊急ワープ " + (J.f ? yen(J.f) : "無料（もう一度の 1 回）") + (rest > 0 ? "（うち " + yen(rest) + " は未払い。ATM でおろすか IC カードにチャージすると払われます）" : "") + "。" + (parkedCar ? (P.car && P.car.at ? "車は元の場所に止めてあります（止めた所によっては駐車料金がかかります。緊急ワープの「車を止めた所」から戻れます）。" : "車は家の駐車場に止めました。") : "") + (warpFree ? "塀などに囲まれて出られない時は、3 分以内（着いた所から 30 m の中にいて、店に入ったり乗ったりしていない間）なら、スマホの緊急ワープの「もう一度」で同じ行き先の別の所へ無料で移れます。" : ""), 7500);
          const nudgeAt = (ms) => setTimeout(() => { if(warpPaused()) return nudgeAt(1000); nudge(); }, ms); for(const ms of [1500, 3000, 5000, 8000, 12000]) nudgeAt(ms);   // 町の小物が後から置かれても、重なっていたらずらす
        } catch(e){ console.warn("warp settle", e); done = true; }
        finally { if(done){ removeEventListener("keydown", warpKey, true); warpJob = null; if(ov) ov.hidden = true; fade(false); warpZ(false); } } };
      settle(); }; setTimeout(go, 1000); }
  // 試験用: 町のでたらめな点と、名前の分かっている場所から着く所を決め、正しいかを数える（?dbg=1 で __Life._warpTest(n)、?dbg=1&warptest=n で自動）
  function warpTest(n, seed){ const G = Car.G; if(!G) return { err:"grid" }; let s = seed || 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const X0 = G.x0, Z0 = G.z0, X1 = G.x0 + G.nx * G.step, Z1 = G.z0 + G.nz * G.step; const out = { n:0, found:0, side:0, none:0, bad:0, badAt:[], maxR:0, ms:0, worstMs:0 }; const t0 = performance.now();
    const check = (p) => { const h = Car.hAt(p.x, p.z), k = Car.pedestrianSurface(p.x, p.z); if(k !== 0 && k !== 2) return "kind" + k; if(wetAt(p.x, p.z)) return "water"; if(warpRoad1(p.x, p.z)) return "road"; if(jrNear(p.x, p.z)) return "jr"; if(typeof nearTramTrack === "function" && nearTramTrack(p.x, p.z)) return "tram";
      try { if(BridgeKit.B.length && BridgeKit.at(p.x, p.z, 0.5)) return "bridge"; } catch(e){} if(Math.abs(p.y - h) > 0.9) return "height"; if(boxedAt(p.x, p.z, p.y)) return "boxed"; if(Car.blocked(p.x, p.z, p.y)) return "blocked"; if(!Walk.life.usable(p.x, p.z, p.y)) return "usable"; return ""; };
    const pts = []; for(let i = 0; i < n; i++) pts.push({ x:X0 + rnd() * (X1 - X0), z:Z0 + rnd() * (Z1 - Z0) });
    if(typeof Nav !== "undefined" && Nav.search) for(const q of ["駅", "公園", "神社", "病院", "学校", "コンビニ", "後楽園", "大学", "郵便局", "スーパー", "イオンモール", "県庁", "岡山城", "市役所"]) try { (Nav.search(q) || []).slice(0, 12).forEach(r => { if(Number.isFinite(r.x)) pts.push({ x:r.x, z:r.z, n:r.n }); }); } catch(e){}
    for(const q of pts){ out.n++; const t = performance.now(), p = warpSpot(q.x, q.z); out.worstMs = Math.max(out.worstMs, Math.round(performance.now() - t)); if(!p){ out.none++; continue; } out.found++; if(Car.pedestrianSurface(p.x, p.z) === 2) out.side++; out.maxR = Math.max(out.maxR, Math.round(Math.hypot(p.x - q.x, p.z - q.z)));
      const b = check(p); if(b){ out.bad++; if(out.badAt.length < 12) out.badAt.push([Math.round(p.x), Math.round(p.z), b, q.n || ""]); } }
    out.ms = Math.round(performance.now() - t0); return out; }
  { const m = /[?&]dbg=1/.test(location.search) && /[?&]warptest=(\d+)/.exec(location.search); if(m){ const iv = setInterval(() => { if(typeof Car === "undefined" || !Car.G || !Walk.where) return; clearInterval(iv); setTimeout(() => { let r; try { r = warpTest(Number(m[1]), 11); } catch(e){ r = { err:String(e) }; } const d = document.createElement("pre"); d.id = "warptest"; d.style.cssText = "position:fixed;left:8px;top:8px;z-index:99;background:#fff;color:#000;font:12px monospace;padding:6px;max-width:90vw;white-space:pre-wrap"; d.textContent = "WARPTEST " + JSON.stringify(r); document.body.appendChild(d); console.log("WARPTEST", JSON.stringify(r)); }, 4000); }, 1000); } }   // 試験用
  function resetInput(){ IN.keys.clear(); IN.press.clear(); Walk.life.resetInput(); const a=document.activeElement; if(a && a!==document.body && a.blur) a.blur(); try { if(document.pointerLockElement) document.exitPointerLock(); } catch(_){} }
  function lifeMenu(){
    let m = el("life-menu"); if(!m){ m = document.createElement("div"); m.id = "life-menu"; document.body.appendChild(m); }
    if(!m.hidden && m.innerHTML){ m.hidden = true; resetInput(); return; }
    resetInput();
    const sp=el("life-shop"); if(sp && !sp.hidden){ if(sp._o && sp._o.nav && typeof WalkNav !== "undefined" && WalkNav.ui) WalkNav.ui.hide(); sp.hidden=true; }
    m.hidden=true;
    const o = homeOf(P.home), dd = door ? Math.hypot(door.x - (Walk.where ? Walk.where.x : door.x), door.z - (Walk.where ? Walk.where.z : door.z)) : 0;
    m.innerHTML = '<button type="button" data-a="close" aria-label="生活メニューを閉じる">閉じる（Shift+L）</button><div class="lm-t">' + esc(P.name) + "さん（" + esc(P.origin) + "から）</div><small>家: " + esc(o.town) + "・" + esc(o.lay) + (P.own ? "・持ち家（ローン 月 " + yen(P.own.m) + "・残り " + yen(P.own.bal) + "）" : "・家賃 月 " + yen(o.rent)) + "<br>" + esc(lvLine()) + "<br>車: " + (P.car ? esc(P.car.kind || "") + (P.car.at ? "（出かけた先に止めてあります）" : "（家の駐車場）") : "持っていません") + (P.ic ? "<br>" + esc(P.ic.n) + " 残高 " + yen(P.ic.bal) + "（コンビニのレジでチャージ）" : "<br>交通系 IC カードなし（運賃は現金）") + (mode === "out" && door ? "<br>家まで直線で約 " + Math.round(dd) + " m" : "") + "</small>" +
      (mode === "out" && !driving() && !Walk.life.busy ? '<button type="button" data-a="unstick">動けない時は: 近くの歩ける所へ出る</button>' : "") +
      '<div class="lm-t">音と景色</div><button type="button" data-a="bgm" aria-pressed="' + bgmEnabled + '">BGM：' + (bgmEnabled ? "あり" : "なし") + '</button><label style="display:block;margin:8px 0">景色の明るさ <select id="life-light" style="max-width:100%">' + Object.entries(lightNames).map(([k,v]) => '<option value="' + k + '"' + (lightChoice === k ? " selected" : "") + ">" + esc(v) + "</option>").join("") + '</select></label><small>景色を変えても日時・営業時間・運行時刻は変わりません。</small>' +
      '<div class="lm-t">持ち物</div>' + (P.inv.length ? P.inv.map(v => { const it = itemOf(v.id); return it ? '<button type="button" data-eat="' + v.id + '">' + esc(it.n) + " × " + v.n + (it.kind === "food" ? "（食べる）" : it.id === "nenga_old" || ((it.id === "nenga" || it.id === "nenga_w") && !nengaOn(dayIdx())) ? "（郵便局で交換）" : it.id === "nenga" ? "（家で書く）" : it.id === "nenga_w" ? (nengaPost(dayIdx()) ? "（郵便局で出す）" : nengaPost(boxDay()) ? "（今夜、局が閉まったあとは入口の横のポストに出せる）" : "（" + mdTxt(NY.p0).replace(/ /g, "") + "から郵便局で出す）") : it.kind === "drink" || it.id === "med_cold" || it.id === "rx_cold" ? "（飲む）" : it.cat === "med" && it.id !== "med_mask" ? "（使う）" : "") + "</button>" : ""; }).join("") : "<small>なし</small>") +
      '<div class="lm-t">思い出</div><small>行った場所 ' + new Set((P.mem || []).filter(m => !/^(年賀状|お年玉くじ|クリスマス|暮らしレベル|車を買った|自分の車で走った|岡山の初日|大みそか|はじめての|お正月|お守り|おみくじ|初詣|家を買った|引っ越し)/.test(m.n) && !/^ストーリー /.test(m.x || '')).map(m => m.n)).size + ' か所<br>' + ((P.mem || []).slice(-5).reverse().map(m => esc(dateText(m.d).replace(/（.）/, "")) + " " + esc(m.n) + (m.x ? "（" + esc(m.x) + "）" : "")).join("<br>") || "まだありません。岡山後楽園・岡山城・イオンモール岡山に出かけてみましょう") + "</small>" +
      '<div class="lm-t">最近のお金の出入り</div><small>' + ((P.log || []).slice(-5).reverse().map(l => esc(dateText(l.d).replace(/（.）/, "")) + " " + hm(l.t) + " " + esc(l.w) + " " + (l.a ? yen(l.a) : "") + " " + esc(l.x)).join("<br>") || "まだありません") + "</small>" +
      '<div class="lm-t">仕事・支払い</div><small>' + jobLine() + (P.bills && P.bills.length ? "<br>払込票 " + P.bills.length + " 枚・" + yen(P.bills.reduce((a, b) => a + b.a, 0)) + "（このゲームでは、コンビニのレジか郵便局の貯金の窓口で払えます）" : "") + "<br>毎月の引き落とし（銀行から・目安）: " + (P.own ? "住宅ローン・管理費 " + yen(homeMonthly(homeOf(P.home))) : "家賃 " + yen(homeOf(P.home).rent)) + "（27 日）、電気・ガス・スマホ（26 日）、水道（2 か月ごと）、国民年金 ¥17,920 と国民健康保険（月末）</small>" + '<button type="button" data-a="work">仕事・求人を見る</button>' + '<button type="button" data-a="phone">スマホ（メッセージ・ストーリー）' + (unread() ? "・新着 " + unread() : "") + '</button>' + '<button type="button" data-a="house">住まいを探す（借りる・買う）</button><button type="button" data-a="nav">ナビ（行き先へ案内）' + (typeof WalkNav !== "undefined" && WalkNav.guiding ? "・案内中" : "") + '</button>' +
      '<button type="button" data-a="save">今すぐ保存（枠 ' + slot + "）</button>" + '<button type="button" data-a="exp">保存ファイルを書き出す</button>' +
      '<button type="button" data-a="warp">緊急ワープ（お金を払って 5 秒で帰る・行く）</button>' +
      '<button type="button" data-a="menu">保存してメニューへ戻る</button><button type="button" data-a="close">閉じる</button>';
    m.hidden = false;
    el("life-light").onchange = (e) => { lightChoice = e.target.value; syncLight(); try { e.target.blur(); } catch(_){} };   // v288: 選んだ後にキーが歩く操作に戻るように
    m.onclick = (e) => { const ea = e.target.closest("[data-eat]"); if(ea){ consume(ea.dataset.eat); m.hidden = true; lifeMenu(); return; } const a = e.target.closest("[data-a]"); if(!a) return; const k = a.dataset.a; m.hidden = true;
      if(driving() && (k === "work" || k === "house" || k === "menu")){ noDrive(); return; }
      if(k === "close"){resetInput();return;}
      if(k === "bgm"){ toggleBgm(); lifeMenu(); return; }
      if(k === "unstick"){ unstick(true); return; }
      if(k === "warp"){ warpPanel(); return; }
      { const keep = () => { const s2 = el("life-shop"); if(s2 && !s2.hidden){ s2._o = s2._o || {}; s2._o.phone = true; } }; if(k === "nav"){ navPanel(); keep(); return; } if(k === "work"){ workPanel(); keep(); return; } if(k === "house"){ housePanel(); keep(); return; } }
      if(k === "phone"){ phonePanel(); return; }
      if(k === "save"){ toast(save("manual") ? "枠 " + slot + " に保存しました。" : "保存できませんでした（ブラウザの保存領域がいっぱいか、使えません）。"); }
      else if(k === "exp"){ save("manual"); exportSlot(slot); }
      else if(k === "menu"){ if(save("menu")){ location.href = "./"; } else { toast("保存できませんでした（ブラウザの保存の空きが足りないかもしれません）。メニューには戻らず、このまま続けます。", 6500); } } };
  }

  /* ---------- 保存 ---------- */
  function save(why){
    if(!P || !P.name) return false;
    const day = P.day + Math.floor(S.clock / 86400), clock = ((S.clock % 86400) + 86400) % 86400;
    const w = Walk.where, inside = mode === "in" && place && place.kind === "home", inShop = mode === "in" && place && place.kind !== "home";
    const pos = inside ? { in:true } : inShop ? { x:place.door.x, z:place.door.z, y:place.door.y, yaw:outYaw(place.door) } : w && !Walk.life.busy ? { x:+w.x.toFixed(2), z:+w.z.toFixed(2), y:+Walk.life.y.toFixed(2), yaw:+Walk.life.yaw.toFixed(3) } : door ? { x:door.x, z:door.z, y:door.y, yaw:outYaw(door) } : null;
    const d = Object.assign({}, P, { day, clock, pos, saved:Date.now(), play:Math.round(P.play + playT) });
    delete d._door; playT = 0; P.play = d.play;
    return slotPut(slot, d);   // P.day はこの回の始まりの日のまま（S.clock は始まりからの通しの秒。運行が使うので書き換えない）
  }
  addEventListener("pagehide", () => { if(!walkBooting && on && P && P.name && mode !== "setup") save("leave"); });

  /* ---------- 玄関（自分の家の扉） ---------- */
  let doorMesh = null;
  function placeDoorMesh(){
    if(doorMesh){ doorMesh.parent && doorMesh.parent.remove(doorMesh); doorMesh = null; }
    if(door && door.ext && extPlace()) return; if(!(door && door.ext)) extClear();   // v276: 建物ごと置いた家は、扉も建物にある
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
  const IN = { gait:WalkGait.create(), phase:0, x:0, z:-5.6, yaw:Math.PI, pitch:-0.05, keys:new Set(), press:new Map(), light:true, curtain:false, boxes:3 };
  let room = null, roomY = 0, roomCol = [], roomActs = [], roomLights = [];
  function texCanvas(w, h, draw, rx, ry){ const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.encoding = THREE.sRGBEncoding; try { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch(e){} return t; }
  function noiseFill(x, w, h, base, amt, n){ x.fillStyle = base; x.fillRect(0, 0, w, h); for(let i = 0; i < n; i++){ const v = Math.random(); x.fillStyle = "rgba(" + (v < 0.5 ? "0,0,0," : "255,255,255,") + (Math.random() * amt).toFixed(3) + ")"; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
  function buildRoom(){
    if(room) return room;
    const g = new THREE.Group(); g.name = "lifeRoom"; roomCol = []; roomActs = []; roomLights = [];
    const H = 2.4, X0 = -1.35, X1 = 1.35, ZE = -0.9, ZK = -3.4, ZR = -7.0;   // 玄関 0〜−0.9、台所 −0.9〜−3.4、洋室 −3.4〜−7.0（z は奥へ負）
    // v255: 部屋に点の光を足さない（光の数が変わると街じゅうの材質の描き方を作り直すことになり、初めて入る時に長く止まった）。
    // 代わりに材質そのものを少し光らせ（自分の色で）、電気のスイッチはその光り方の強さを変える
    const M = (o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness:0.8, metalness:0, envMapIntensity:0.12 }, o)); if(!o || o.emissive === undefined){ if(m.map){ m.emissiveMap = m.map; m.emissive.setRGB(0.36, 0.34, 0.31); } else m.emissive.copy(m.color).multiplyScalar(0.36); roomLights.push(m); } return m; };   // 外の空が映り込んで白い面が青く見えたので弱める
    const floorT = texCanvas(512, 512, (x, w, h) => { for(let i = 0; i < 8; i++){ const c = 150 + Math.random() * 30; x.fillStyle = "rgb(" + (c + 30) + "," + (c - 5) + "," + (c - 50) + ")"; x.fillRect(i * 64, 0, 64, h); for(let k = 0; k < 40; k++){ x.fillStyle = "rgba(90,55,25," + (Math.random() * 0.18).toFixed(2) + ")"; x.fillRect(i * 64 + Math.random() * 64, 0, 1 + Math.random() * 2, h); } x.fillStyle = "rgba(60,35,15,.55)"; x.fillRect(i * 64, 0, 2, h); const cut = Math.random() * h; x.fillRect(i * 64, cut, 64, 2); } }, 1.2, 1.2);
    const wallT = texCanvas(256, 256, (x, w, h) => noiseFill(x, w, h, "#efebe3", 0.06, 2500), 3, 3);
    const tileT = texCanvas(256, 256, (x, w, h) => { x.fillStyle = "#8c8a86"; x.fillRect(0, 0, w, h); x.fillStyle = "#6f6d69"; for(let i = 0; i <= 4; i++){ x.fillRect(i * 64 - 1, 0, 3, h); x.fillRect(0, i * 64 - 1, w, 3); } }, 2, 1);
    const tatamiT = texCanvas(256, 512, (x, w, h) => { x.fillStyle = "#c7bd84"; x.fillRect(0, 0, w, h); for(let i = 0; i < h; i += 3){ x.fillStyle = "rgba(90,85,30," + (0.08 + Math.random() * 0.08).toFixed(2) + ")"; x.fillRect(0, i, w, 1); } x.fillStyle = "#3d4a3a"; x.fillRect(0, 0, 14, h); x.fillRect(w - 14, 0, 14, h); }, 1, 1);
    const wallM = M({ map:wallT, roughness:0.95 }), floorM = M({ map:floorT, roughness:0.55 }), ceilM = M({ color:0xf3f1ec, roughness:0.95 }), tileM = M({ map:tileT, roughness:0.7 });
    const box = (w, h, d, x, y, z, mat, col, shadow) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow !== false; m.receiveShadow = true; g.add(m); if(col){ const c = { x0:x - w / 2, x1:x + w / 2, z0:z - d / 2, z1:z + d / 2 }; roomCol.push(c); m.userData.col = c; } return m; };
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
    roomActs.push({ k:"sleep", lab:"布団で寝る（保存してから寝る）", x:X0 + 0.65, z:-5.6, r:1.5 });
    const kraft = M({ color:0xb98d5c, roughness:0.9 }); boxesG = [];
    boxesG.push(box(0.5, 0.4, 0.4, X1 - 0.4, 0.2, -4.0, kraft, true), box(0.5, 0.4, 0.4, X1 - 0.4, 0.6, -4.05, kraft, false), box(0.45, 0.35, 0.4, X1 - 0.4, 0.175, -4.5, kraft, true));
    roomActs.push({ k:"boxes", lab:"段ボールを開ける", x:X1 - 0.6, z:-4.25, r:1.2 });
    box(0.62, H - 0.05, 1.7, X1 - 0.31, (H - 0.05) / 2, -6.05, M({ color:0xe9e1d0, roughness:0.6 }), true);
    for(const z of [-5.62, -6.48]) box(0.02, 1.9, 0.02, X1 - 0.63, 1.0, z, sashM, false, false);
    roomActs.push({ k:"closet", lab:"クローゼットを開ける", x:X1 - 0.9, z:-6.05, r:1.1 });
    box(0.5, 0.05, 0.5, 0, H - 0.03, -5.2, M({ color:0xffffff, emissive:0xfff3dd, emissiveIntensity:1.2 }), false, false);
    box(0.08, 0.12, 0.02, X0 + 0.02 + 0.05, 1.2, ZK - 0.2, cab, false, false);
    roomActs.push({ k:"light", lab:"電気をつける／消す", x:X0 + 0.5, z:ZK - 0.3, r:0.9 });
    /* v263: 家電と座卓（3DAssets.dev の CC0 素材。もらった 573 点から。出所は data/life/SOURCES.md）。正面は素材の +z。
       台所: 奥に冷蔵庫（上に電子レンジ）、流し台に炊飯器、コンロにやかん。玄関側の左の壁に洗濯機。洋室: 左の壁の上にエアコン、窓ぎわに座卓 */
    putGLB(g, "fridge", X1 - 0.25, 0, -3.08, -Math.PI / 2, 0.62); roomCol.push({ x0:X1 - 0.5, x1:X1, z0:-3.3, z1:-2.86 });
    putGLB(g, "microwave", X1 - 0.25, 1.1, -3.08, -Math.PI / 2, 0.75);
    putGLB(g, "ricecook", X1 - 0.42, 0.88, -2.12, -Math.PI / 2, 0.85);
    putGLB(g, "kettle", X1 - 0.3, 0.895, -2.45, -Math.PI / 2, 0.9);
    putGLB(g, "washer", X0 + 0.37, 0, -2.85, Math.PI / 2); roomCol.push({ x0:X0, x1:X0 + 0.72, z0:-3.08, z1:-2.62 });
    putGLB(g, "aircon", X0 + 0.13, 1.95, -4.3, Math.PI / 2);
    putGLB(g, "lowtable", 0.35, 0, -6.6, 0, 0.6); roomCol.push({ x0:-0.01, x1:0.71, z0:-6.78, z1:-6.42 });
    roomActs.push({ k:"curtain", lab:"カーテンを開ける／閉める", x:0, z:ZR + 0.6, r:1.0 });
    // 灯り（天井の照明・台所の照明）。外の日の光は天井と壁でさえぎる
    room = g; curtain(false); return g;
  }
  let room_sky = null, curL = null, curR = null, boxesG = [];
  function curtain(open){ IN.curtain = open; if(!curL) return; const ZR = -7.0; curL.position.set(open ? -1.05 : -0.42, 1.35, ZR + 0.06); curR.position.set(open ? 1.05 : 0.42, 1.35, ZR + 0.06); curL.scale.x = curR.scale.x = open ? 0.35 : 1; }
  function skyColor(){ const h = viewHour(); if(h < 5 || h >= 19.5) return 0x0d1424; if(h < 6.5) return 0x8a7aa6; if(h < 16.5) return 0xa8cdea; if(h < 18) return 0xf0a36a; return 0x3c3f6a; }
  function setLights(){ const k = IN.light ? 1 : 0.12; roomLights.forEach((m) => { m.emissiveIntensity = k; }); }
  /* ---------- 中に入れる所（家・コンビニ・スーパー）。どれも入口の 40m 下に作って固定カメラで見る ---------- */
  let place = null;   // { kind:"home"|"conv"|"super", name, door:{x,y,z,yaw}, g, col:[], acts:[], b:{x0,x1,z0,z1}, y, start:{x,z,yaw} }
  /* v261: 夜は外の空の光（hemi）が暗い青になり、店や家の中まで暗い灰色に見えていた。中にいる間だけ、空の光を店の明かりの色と強さにする。
     光の数は変えない（強さと色だけなので、街のシェーダーの作り直しは起きない）。外に出たら元に戻す。
     中にいる間に時間帯が変わって Env が空の光を入れ直したら、その値を「戻す先」として覚え直す */
  const IN_SKY = { c:0xf4f1ea, g:0xb8b2a6, i:0.9 }; let skySave = null;
  function indoorLight(force){ if(typeof hemi === "undefined" || !hemi) return;
    const sky = (typeof SkyEnv !== "undefined") ? SkyEnv : null;
    if(!place){ if(skySave){ hemi.color.setHex(skySave.c); hemi.groundColor.setHex(skySave.g); hemi.intensity = skySave.i; skySave = null; } if(sky) sky.hold = false; if(typeof Post !== "undefined") Post.indoor = false; return; }
    if(typeof Post !== "undefined") Post.indoor = true;   // 夜の強いにじみを止める（白く飛ぶため）
    if(place.realView){ if(skySave){ hemi.color.setHex(skySave.c); hemi.groundColor.setHex(skySave.g); hemi.intensity = skySave.i; skySave = null; } if(sky) sky.hold = false; return; }   // v287: 窓の外は本物の町なので、空の光は外のまま
    if(sky) sky.hold = true;   // 空の映り込みは外の光のまま（中の明るい光で作り直すと白く光りすぎる）
    const ours = hemi.color.getHex() === IN_SKY.c && hemi.groundColor.getHex() === IN_SKY.g && Math.abs(hemi.intensity - IN_SKY.i) < 1e-6;
    if(ours && !force) return;
    if(!ours) skySave = { c:hemi.color.getHex(), g:hemi.groundColor.getHex(), i:hemi.intensity };
    hemi.color.setHex(IN_SKY.c); hemi.groundColor.setHex(IN_SKY.g); hemi.intensity = IN_SKY.i; }
  // v269: 勤め先（駅の中・地下街・モール）のスタッフ入口
  let staffDoorTex = null;
  function staffDoor(pl, A){   // v269: どこが入口か分かるように、壁に「関係者以外立入禁止」の扉を付ける
    if(!pl.g || pl.g.getObjectByName("staffdoor")) return;
    if(!staffDoorTex){ const c = document.createElement("canvas"); c.width = 256; c.height = 512; const q = c.getContext("2d");
      q.fillStyle = "#8f979e"; q.fillRect(0, 0, 256, 512); q.fillStyle = "#7d858c"; q.fillRect(14, 14, 228, 484); q.fillStyle = "#9aa2a9"; q.fillRect(24, 24, 208, 464);
      q.fillStyle = "#f4f1e8"; q.fillRect(38, 150, 180, 86); q.fillStyle = "#b3261e"; q.fillRect(38, 150, 180, 26);
      q.fillStyle = "#fff"; q.font = "bold 18px sans-serif"; q.textAlign = "center"; q.fillText("STAFF ONLY", 128, 170);
      q.fillStyle = "#222"; q.font = "bold 20px sans-serif"; q.fillText("関係者以外", 128, 203); q.fillText("立入禁止", 128, 228);
      q.fillStyle = "#c9cdd1"; q.fillRect(196, 262, 26, 10); q.fillStyle = "#555"; q.fillRect(30, 470, 196, 6);
      staffDoorTex = new THREE.CanvasTexture(c); staffDoorTex.encoding = THREE.sRGBEncoding; }
    const d = new THREE.Group(); d.name = "staffdoor";
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.22, 0.06), new THREE.MeshBasicMaterial({ color:0x4a4f55 })); fr.position.set(0, 1.11, -0.01); d.add(fr);
    const dp = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.1), new THREE.MeshBasicMaterial({ map:staffDoorTex })); dp.position.set(0, 1.05, 0.025); d.add(dp);
    d.position.set(A.dx, 0, A.dz); d.rotation.y = A.ry; pl.g.add(d); }
  function jobActAdd(pl){ const A = pl.kind === "mall" ? JOB_AT.mall : null; if(A && (pl.kind !== "mall" || pl.floor === 1)) staffDoor(pl, A); if(!A || (pl.kind === "mall" && pl.floor !== 1) || !P || !P.work) return; const W = P.work, iv = W.iv && W.iv.shop.kind === pl.kind, jb = W.job && W.job.shop.kind === pl.kind;
    if(!iv && !jb) return; pl.acts = pl.acts.filter(a => a.k !== "timecard"); pl.acts.push({ k:"timecard", lab:iv ? "スタッフ入口（面接を受ける）" : "スタッフ入口（タイムカードを押す）", x:A.x, z:A.z, r:1.5 }); }
  /* v287: 本当の場所に置いた部屋・エントランス・廊下の中に、町の建物や道の形がはみ出して見えないように、その箱の中だけ町を切り取る
     （three の clippingPlanes。clipIntersection で 6 面すべての内側だけを消す）。外に出たら面を遠くへ置いて何も切らない */
  const CLIP = [], CLIP_M = new Set(), _cv = new THREE.Vector3(), _cb = new THREE.Box3(), _pb = new THREE.Box3(), _cs = new THREE.Sphere();
  function clipOff(){ for(const p of CLIP) p.set(_up, 1e9); }
  function clipOn(pl){ try { const R = window.__renderer, sc = window.__scene; if(!R || !sc) return; R.localClippingEnabled = true; if(!CLIP.length) for(let i = 0; i < 6; i++) CLIP.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e9));
      const b = pl.b, m = 0.25, x0 = b.x0 - m, x1 = b.x1 + m, z0 = b.z0 - m, z1 = b.z1 + m, y0 = 0.012, y1 = pl.mz === "lobby" ? 4.6 : 3.4; pl.g.updateMatrixWorld(true); const M = pl.g.matrixWorld;
      const L = [[-1, 0, 0, x0], [1, 0, 0, -x1], [0, -1, 0, y0], [0, 1, 0, -y1], [0, 0, -1, z0], [0, 0, 1, -z1]];
      L.forEach((q, i) => CLIP[i].set(_cv.set(q[0], q[1], q[2]), q[3]).applyMatrix4(M));
      _pb.makeEmpty(); for(const x of [x0, x1]) for(const y of [y0, y1]) for(const z of [z0, z1]) _pb.expandByPoint(_cv.set(x, y, z).applyMatrix4(M));
      sc.traverse(o => { if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.name === "sky" || !o.visible) return; let q = o; while(q){ if(q === pl.g) return; q = q.parent; }
        const g = o.geometry; if(!g) return; let hit = false; if(g.boundingBox){ _cb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); hit = _cb.intersectsBox(_pb); }
        else if(g.boundingSphere){ _cs.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); hit = _cs.intersectsBox(_pb); }
        else { try { g.computeBoundingBox(); _cb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); hit = _cb.intersectsBox(_pb); } catch(e){ return; } }
        if(!hit) return; for(const mt of (Array.isArray(o.material) ? o.material : [o.material])){ if(!mt || CLIP_M.has(mt)) continue; mt.clippingPlanes = CLIP; mt.clipIntersection = true; mt.needsUpdate = true; CLIP_M.add(mt); } });
    } catch(e){ console.warn("clip", e); } }
  function enterPlace(pl, at){ resetInput(); hold(700); movedAt = performance.now();
    jobActAdd(pl);
    place = pl; const rp = pl.real; pl.realView = !!rp; pl.y = rp ? rp.y : pl.door.y - 40;   // v287: real がある家は本当の高さ（窓の外に町）。ほかは地面の 40 m 下
    pl.g.position.set(rp ? rp.x : pl.door.x, pl.y, rp ? rp.z : pl.door.z); pl.g.rotation.y = (rp ? rp.yaw : pl.door.yaw) + Math.PI; if(!pl.g.parent) scene.add(pl.g);
    if(rp && extG) extG.visible = false;   // 自分の家の外観（中から見ると窓をふさぐ）
    if(rp) clipOn(pl); else clipOff();
    const s = at || pl.start; WalkGait.reset(IN.gait); IN.phase=0; IN.x = s.x; IN.z = s.z; IN.yaw = s.yaw; IN.pitch = s.pitch ?? -0.06;
    mode = "in"; document.body.classList.add("life-indoor"); indoorUI(true); hudTick(true); indoorLight(true); d1Render(true);
  }
  /* 店員（街の人と同じ人の形。レジの後ろに立つ） */
  let staffC = null; const _sv = new THREE.Vector3(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3(1, 1, 1), _sm = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);
  const STAFF_MAX = 6;   // v260: モールのフードコートは 5 人（前は 4 人までで、5 人目で止まっていた）
  function staffTick(){
    const L = place && place.staff; if(!L || !L.length) return; if(staffC === null){ try { staffC = (typeof HumanKit !== "undefined" && HumanKit.ok) ? Peds.crowd(STAFF_MAX, { indoor:true, hq:true, capNear:STAFF_MAX, hiTex:true, plainIdle:true }) : false; } catch(e){ staffC = false; } } if(!staffC) return;
    place.g.updateMatrixWorld(true); const t = performance.now() / 1000;
    L.forEach((s, i) => { if(i >= STAFF_MAX) return; if(!s.looked){ s.looked = true; staffC.look(i, { seed:s.seed, want:{ tag:"work", sex:s.sex } }); } _sv.set(s.x, 0, s.z); _sq.setFromAxisAngle(_up, s.yaw); _sm.compose(_sv, _sq, _ss); _sm.premultiply(place.g.matrixWorld); staffC.set(i, _sm, t * 0.3 + i, 0); });
    staffC.commit(Math.min(STAFF_MAX, L.length)); }
  /* v265: 歩く人（地下街などの通路を行き来する。place.lanes: [x0, z0, x1, z1] の線の上を往復） */
  let walkC = null; const WALK_MAX = 16;
  function walkersInit(pl){ if(!pl.lanes || !pl.lanes.length) return; pl.walkers = []; let sd = 777;
    const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for(let i = 0; i < Math.min(WALK_MAX, pl.nWalk || 12); i++){ const L = pl.lanes[i % pl.lanes.length], len = Math.hypot(L[2] - L[0], L[3] - L[1]);
      pl.walkers.push({ L, len, s:r() * len, d:r() < 0.5 ? 1 : -1, v:1.05 + r() * 0.45, ph:r() * 6.28, seed:Math.floor(r() * 100000), sex:r() < 0.5 ? "m" : "f", stop:0 }); } }
  function walkersTick(dt){ const L = place && place.walkers; if(!L || !L.length) return;
    if(walkC === null){ try { walkC = (typeof HumanKit !== "undefined" && HumanKit.ok) ? Peds.crowd(WALK_MAX, { indoor:true, hq:true, capNear:WALK_MAX, plainIdle:true }) : false; } catch(e){ walkC = false; } } if(!walkC) return;
    place.g.updateMatrixWorld(true);
    L.forEach((w, i) => { if(!w.looked){ w.looked = true; walkC.look(i, { seed:w.seed, want:{ sex:w.sex } }); }
      let walk = 1; if(w.stop > 0){ w.stop -= dt; walk = 0; } else { const ds = w.v * dt; w.s += ds * w.d; if(w.s > w.len){ w.s = w.len; w.d = -1; w.stop = 1 + (w.seed % 5); } else if(w.s < 0){ w.s = 0; w.d = 1; w.stop = 1 + (w.seed % 7); }
        w.ph = (w.ph + ds * 6.2831853 / walkC.cycle(i, 1)) % 6.2831853; }
      const t = w.s / (w.len || 1), x = w.L[0] + (w.L[2] - w.L[0]) * t, z = w.L[1] + (w.L[3] - w.L[1]) * t, yaw = Math.atan2((w.L[2] - w.L[0]) * w.d, (w.L[3] - w.L[1]) * w.d);
      _sv.set(x, 0, z); _sq.setFromAxisAngle(_up, yaw); _sm.compose(_sv, _sq, _ss); _sm.premultiply(place.g.matrixWorld); walkC.set(i, _sm, w.ph, walk); });
    walkC.commit(Math.min(WALK_MAX, L.length)); }
  function exitSpot(d,max=12){
    if(!d)return null; const W=Walk.life;
    const a=d.ext ? d.yaw : d.yaw+Math.PI;
    // Check the actual walking collision envelope, not only the coarse ground grid.
    const probe=(x,z)=>{ if(!Car.inG(x,z)||Car.pedestrianSurface(x,z)===1||wetAt(x,z))return null;
      const p=W.open(x,z,Car.hAt(x,z,d.y)); return p&&Math.abs(p.y-d.y)<=2&&!warpCross(d.x,d.z,p)?p:null; };
    let p=probe(d.x,d.z); if(p)return p;
    for(let r=.4;r<=max;r+=(r<12?.4:.75)){ for(let i=0;i<16;i++){ const da=(i===0?0:Math.ceil(i/2)*(i%2?1:-1))*Math.PI/8;
        p=probe(d.x+Math.sin(a+da)*r,d.z+Math.cos(a+da)*r); if(p)return p; } }
    return null;
  }
  function leavePlace(){ const pl=place; if(!pl)return false;
    const d=pl.streetDoor || pl.door, p=exitSpot(d);
    if(!p){ toast("玄関の近くに安全に立てる場所が見つかりませんでした。少し待ってから、もう一度お試しください。",5200); return false; }
    resetInput(); const mn=el("life-menu"); if(mn)mn.hidden=true; hold(700); movedAt = performance.now();
    if(staffC) staffC.commit(0); if(walkC) walkC.commit(0);
    mode = "out"; document.body.classList.remove("life-indoor"); indoorUI(false); shopPanel(false); window.__camfix = null; restoreFov();
    if(pl && pl.g.parent) pl.g.parent.remove(pl.g); if(extG) extG.visible = true; clipOff();
    if(pl && (pl.kind === "post" || pl.kind === "clinic" || pl.kind === "eat") && LifeStore.freeG) LifeStore.freeG(pl.g);   // v296: 毎回作り直す店の中の形を片付ける（使い回しの形と人の形は残す）
    place = null; indoorLight(false);   // 空の光を外の時間帯の値に戻す
    // The entrance coordinates may be clear while the original tangential
    // view points toward a fence. Prefer a direction with a verified walking path.
    const wanted=outYaw(d), heading=p.headings.reduce((a,b)=>Math.cos(b-wanted)>Math.cos(a-wanted)?b:a,p.headings[0]);
    Walk.life.teleport(p.x,p.z,heading,p.y);
    if(pl && pl.kind !== "home" && basket.length){ basket.length = 0; toast("かごの品物は棚に戻しました（お会計の前に店を出たので）。"); }
    save("leave"); hudTick(true); d1Render(true); return true;
  }
  /* v269: マンション・広い家の中（Blender で光を焼き込んだ部屋。data/life/room_man・room_big）。窓の外は時刻に合わせた町の絵 */
  let roomBaked = null;
  function viewTex(night, hi){ const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d");
    const HZ = hi ? 170 : 512;   // hi: タワーマンションの高い階（地平線が窓の上の方。下に町が広がる）
    const gr = x.createLinearGradient(0, 0, 0, HZ); if(night){ gr.addColorStop(0, "#0b1326"); gr.addColorStop(1, "#2a3656"); } else { gr.addColorStop(0, "#8fbde6"); gr.addColorStop(1, "#e2edf3"); } x.fillStyle = gr; x.fillRect(0, 0, 1024, HZ);
    let sd = 99; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    if(hi){ x.fillStyle = night ? "#2c3247" : "#9fadb9"; for(let k = 0; k < 11; k++){ const cx = r() * 1024, w = 140 + r() * 300, h = 10 + r() * 20; x.beginPath(); x.ellipse(cx, HZ, w / 2, h, 0, Math.PI, 0); x.fill(); }   // 遠くの山なみ
      const g2 = x.createLinearGradient(0, HZ, 0, 512); if(night){ g2.addColorStop(0, "#1a2033"); g2.addColorStop(1, "#0d1019"); } else { g2.addColorStop(0, "#c3cad0"); g2.addColorStop(1, "#7f8a92"); } x.fillStyle = g2; x.fillRect(0, HZ, 1024, 512 - HZ);
      const yAt = (f) => HZ + Math.pow(f, 1.8) * (512 - HZ);
      // 川（旭川）: 町を横切る帯
      x.fillStyle = night ? "#121a2b" : "#7d97a8"; x.beginPath(); x.moveTo(0, yAt(0.42)); x.bezierCurveTo(300, yAt(0.30), 600, yAt(0.58), 1024, yAt(0.40)); x.lineTo(1024, yAt(0.40) + 22); x.bezierCurveTo(600, yAt(0.58) + 26, 300, yAt(0.30) + 18, 0, yAt(0.42) + 20); x.fill();
      for(let row = 0; row < 40; row++){ const f = row / 40, y = yAt(f), sc = 0.2 + f * 1.9;
        for(let bx = -30; bx < 1024;){ const w = (10 + r() * 26) * sc, h = (4 + r() * 7) * sc, kind = r();
          if(kind < 0.08){ x.fillStyle = night ? "#10261a" : "#6f8f5e"; x.fillRect(bx, y, w * 1.6, h); bx += w * 1.6 + 2; continue; }   // 木・公園
          x.fillStyle = night ? (kind < 0.5 ? "#232a3d" : "#1b2131") : (kind < 0.3 ? "#a3adb5" : kind < 0.55 ? "#d5d8da" : kind < 0.8 ? "#8b949b" : "#6d6660"); x.fillRect(bx, y, w, h);
          if(!night){ x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(bx, y + h * 0.7, w, h * 0.3); }
          if(kind > 0.93 && f > 0.15){ const th = (20 + r() * 60) * sc; x.fillStyle = night ? "#1e2538" : "#b9c2c9"; x.fillRect(bx, y - th, w * 0.8, th + h);   // ところどころの高いビル
            for(let wy = y - th + 3; wy < y; wy += 4 * sc) for(let wx = bx + 2; wx < bx + w * 0.8 - 2; wx += 3 * sc) if(r() < (night ? 0.4 : 0.25)){ x.fillStyle = night ? "#ffd98a" : "#8c99a5"; x.fillRect(wx, wy, Math.max(1, sc), Math.max(1, sc * 1.4)); } }
          else if(night && r() < 0.45){ x.fillStyle = r() < 0.75 ? "#ffd98a" : "#d8e6ff"; x.fillRect(bx + w * 0.3, y + h * 0.4, Math.max(1, w * 0.12), Math.max(1, h * 0.2)); }
          bx += w + (r() < 0.12 ? 9 * sc : r() * 2.5 * sc); } }
      for(let k = 0; k < 5; k++){ const y0 = yAt(0.2 + k * 0.17); x.strokeStyle = night ? "rgba(255,200,120,0.6)" : "rgba(90,95,100,0.55)"; x.lineWidth = 1 + k; x.beginPath(); x.moveTo(0, y0); x.lineTo(1024, y0 + (r() - 0.5) * 70); x.stroke(); }   // 大通り
      const t = new THREE.CanvasTexture(c); return t; }
    for(let layer = 0; layer < 2; layer++) for(let bx = -10; bx < 1024;){ const w = 36 + r() * 92, h = (layer ? 120 : 60) + r() * (layer ? 240 : 140); const y = 512 - h;
      x.fillStyle = night ? (layer ? "#141a28" : "#1d2436") : (layer ? "#a9b3bd" : "#c4ccd3"); x.fillRect(bx, y, w, h);
      for(let wy = y + 12; wy < 500; wy += 18) for(let wx = bx + 8; wx < bx + w - 8; wx += 14) if(r() < (night ? 0.35 : 0.15)){ x.fillStyle = night ? (r() < 0.7 ? "#ffd98a" : "#cfe3ff") : "#7f8c99"; x.fillRect(wx, wy, 6, 8); }
      bx += w + r() * 12; }
    const t = new THREE.CanvasTexture(c); return t; }
  function bakedRoom(id, J, src){ const g = new THREE.Group(); g.name = "lifeRoomBaked"; g.add(src.clone(true));
    const day = viewTex(false, J.hi), night = viewTex(true, J.hi), vm = new THREE.MeshBasicMaterial({ map:day, toneMapped:false });
    const vw = 2 * J.ww + 7, vh = J.wy[1] - J.wy[0] + 3.2, v = new THREE.Mesh(new THREE.PlaneGeometry(vw, vh), vm); v.position.set(0, (J.wy[0] + J.wy[1]) / 2, J.zl - 1.6); g.add(v); v.name = "viewPlane";   // 窓の外の絵は、斜めから見ても外の町が見えないよう広めに
    // 引っ越しの段ボール（3 箱）
    const bm = new THREE.MeshBasicMaterial({ color:0xa07a4e }) /* v287: 外の光に左右されない色 */, boxes = [], col = J.col.map(c => ({ x0:c[0], x1:c[1], z0:c[2], z1:c[3] }));
    (J.boxes || [[0.4, -4.6], [0.95, -4.5], [0.65, -4.65]]).forEach(([bx, bz], i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.4), bm); b.position.set(bx, i === 2 ? 0.54 : 0.18, bz); g.add(b); if(i < 2){ const cc = { x0:bx - 0.25, x1:bx + 0.25, z0:bz - 0.2, z1:bz + 0.2 }; col.push(cc); b.userData.col = cc; } boxes.push(b); });
    const acts = J.acts.slice(); acts.push({ k:"boxes", lab:"段ボールを開ける", x:J.boxact ? J.boxact[0] : 0.65, z:J.boxact ? J.boxact[1] : -4.0, r:0.9 });
    return { id, g, col, acts, J, vm, day, night, boxes, v }; }
  function enterHome(wake){
    if(!door) return; const H0 = homeOf(P.home);
    if(H0.room){ fade(true, ""); bakedLoad("room_" + H0.room).then(r => { if(place){ fade(false); return; } if(!r){ fade(false); toast("部屋を読み込めませんでした。"); return; }
        if(!roomBaked || roomBaked.id !== H0.room) roomBaked = bakedRoom(H0.room, r.J, r.src);
        const R = roomBaked, J = R.J, real = homeReal(H0); decorApply(R); R.v.visible = !real; if(R.og) R.og.visible = false; if(real){ const og = outsideG(H0.room, J, real.fl || 1, J.hi); if(og.parent !== R.g) R.g.add(og); og.visible = true; R.og = og; } boxesG = R.boxes; IN.boxes = Number.isFinite(P.boxes) ? Math.max(0, Math.min(3, P.boxes)) : 3; boxesG.forEach((b, i) => { b.visible = i < IN.boxes; if(b.userData.col) b.userData.col.off = i >= IN.boxes; });
        d1("home");
        enterPlace({ kind:"home", bakedHome:R, name:"家", door, real, g:R.g, col:R.col, acts:R.acts, b:{ x0:J.b[0], x1:J.b[1], z0:J.b[2], z1:J.b[3] }, start:{ x:J.start[0], z:J.start[1], yaw:J.start[2], pitch:-0.08 } },
          wake ? { x:J.wake[0], z:J.wake[1], yaw:J.wake[2], pitch:-0.02 } : null);
        setTimeout(() => fade(false), 200); save("enter"); }).catch(e=>{console.warn("life home",e); fade(false); toast("部屋を読み込めませんでした。もう一度お試しください。");});
      return; }
    const g = buildRoom();
    // v262: 片付けた段ボールを保存から戻す（以前は保存し直して開くと、また 3 箱あった）。消した箱の当たり判定も外す
    IN.boxes = Number.isFinite(P.boxes) ? Math.max(0, Math.min(3, P.boxes)) : 3; boxesG.forEach((b, i) => { b.visible = i < IN.boxes; if(b.userData.col) b.userData.col.off = i >= IN.boxes; });
    d1("home");
    enterPlace({ kind:"home", name:"家", door, g, col:roomCol, acts:roomActs, b:{ x0:-1.35, x1:1.35, z0:-7.0, z1:-0.25 }, start:{ x:-0.2, z:-0.55, yaw:0, pitch:-0.08 } },
      wake ? { x:-0.75, z:-4.7, yaw:-0.45, pitch:-0.02 } : null);
    if(wake) curtain(true);   // 朝は布団の上から窓の方を見る（カーテンを開ける）
    setLights(); save("enter");
  }
  const leaveHome = (street) => { const wasHome = place && place.kind === "home"; if(wasHome && !street && mansionOf(homeOf(P.home))) return homeToCorr(); const ok=leavePlace(); if(wasHome && ok) trashOut(); return ok; };
  function indoorUI(show){
    let u = el("life-in"); if(!u){ u = document.createElement("div"); u.id = "life-in"; document.body.appendChild(u);
      u.innerHTML = '<div class="li-help">W/S 前後・A/D 横・←→/マウスで見回す・F で近くの物を使う</div><div class="li-acts" id="li-acts"></div><div class="li-pad"><span></span><button type="button" data-k="w" aria-label="前へ">↑</button><span></span><button type="button" data-k="q" aria-label="左を向く">↶</button><button type="button" data-k="s" aria-label="後ろへ">↓</button><button type="button" data-k="e" aria-label="右を向く">↷</button></div>';
      u.querySelectorAll("[data-k]").forEach(b => { b.addEventListener("pointerdown", (e) => { IN.press.set(e.pointerId, b.dataset.k); try { b.setPointerCapture(e.pointerId); } catch(_){} e.preventDefault(); }); for(const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, (e) => IN.press.delete(e.pointerId)); });
      el("li-acts").addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if(b) act(b.dataset.act); });
    }
    u.hidden = !show; actsKey = "";
  }
  let actsKey = "";
  function nearAct(){ if(!place) return null; let best = null, bs = 1e9; const fx = -Math.sin(IN.yaw), fz = -Math.cos(IN.yaw);
    // 手が届く物のうち、向いている方にある物を優先（距離 − 向きの近さ）
    for(const a of place.acts){ const dx = a.x - IN.x, dz = a.z - IN.z, d = Math.hypot(dx, dz); if(d >= a.r + 0.3) continue; const dot = d > 0.05 ? (dx * fx + dz * fz) / d : 1; const sc = d - dot * 1.2; if(sc < bs){ bs = sc; best = a; } } return best; }
  function actsRender(){ const n = nearAct(); { const sp = el("life-shop"); if(sp && !sp.hidden && !n && !(sp._o && (sp._o.phone || sp._o.warp || sp._o.furn || sp._o.work || sp._o.house || sp._o.car || sp._o.nav))) shopPanel(false); }   // スマホから開く札は閉じない   // 棚・レジ・ATM から離れたら札を閉じる
    const key = (n ? n.k + (n.cat || "") : "") + IN.light + IN.curtain + IN.boxes + basket.length + (place && place.kind); if(key === actsKey) return; actsKey = key;
    const L = place && place.mz === "corr" ? [] : place && place.mz === "lobby" ? [["out", "外に出る"]] : place && place.kind === "home" ? [["sleep", "布団で寝る"], ["out", mansionOf(homeOf(P.home)) ? "廊下に出る" : "外に出る"]] : place && place.floor === 4 ? [["out", "1 階へ（エスカレーター）"]] : place && place.baked ? [["out", place.outLab]] : [["out", place && (place.kind === "post" || place.kind === "clinic") ? "外に出る" : "店を出る"]]; const box = el("li-acts"); if(!box) return;
    const bk = place && place.kind !== "home" && basket.length ? '<b>かご: ' + basket.reduce((a, q) => a + q.n, 0) + " 点 " + yen(basketTotal()) + "</b>" : "";
    box.innerHTML = bk + (n ? '<button type="button" class="hot" data-act="' + n.k + (n.cat ? ":" + n.cat : "") + '">F：' + esc(n.lab) + "</button>" : "<b>近くの物に寄ると使えます</b>") + L.filter(q => !n || q[0] !== n.k).map(q => '<button type="button" data-act="' + q[0] + '">' + q[1] + "</button>").join("") + '<button type="button" data-walk-motion></button>'; WalkGait.sync(); }
  function act(k){
    if(locked()) return; const [kk, cat] = String(k).split(":");
    if(kk === "out" && performance.now() - movedAt < 1600) return;   // 入った直後に続けて押しても、すぐ外へは出ない
    hold(250);
    if(place && place.mz) return mzAct(kk, cat);
    if(kk === "out" && place && place.kind === "clinic" && clv && clv.st !== "done"){ if(clv.st === "pay"){ toast("診察のお会計がまだです。右の「会計」で払ってから出ましょう。", 4200); return; } if(!clv.leave){ clv.leave = true; toast("まだ診察の順番を待っています。もう一度「外に出る」を押すと、受付を取り消して出ます。", 4200); return; } clv = null; }
    if(kk === "out"){ if(place && place.kind === "mall" && place.floor === 4) return mallFloor(1); if(tray && place && place.kind === "mall"){ tray = null; toast("注文した料理は受け取らずに出ました。"); } if(eatOrd && place && place.kind === "eat"){ if(!eatOrd.leave){ eatOrd.leave = true; toast("注文した " + eatOrd.m.n + " をまだ食べていません。もう一度押すと、食べずに出ます。"); return; } eatOrd = null; } return place && place.kind === "home" ? leaveHome() : leavePlace(); }
    if(kk === "timecard"){ const W = P.work, js = W && ((W.job && W.job.shop.kind === place.kind && W.job.shop) || (W.iv && W.iv.shop.kind === place.kind && W.iv.shop)); if(!js) return;
      const keep = place.shop; place.shop = js; const r = registerJob(); place.shop = keep; if(!r) toast("今日はここでの仕事・面接はありません。"); return; }
    if(place && place.baked){ const a = place.acts[Number(cat)]; if(kk === "go") return bakedGo(a); if(kk === "info"){ if(a) toast(a.msg || a.lab, 4200); return; } }
    if(place && place.kind === "view"){ if(kk === "curtain") toast("窓の外に、岡山の町が見えます。住むとこの眺めになります。", 3800); return; }
    if(place && place.kind !== "home") return shopAct(kk, cat);
    if(kk === "sleep") return sleep();
    if(kk === "light"){ IN.light = !IN.light; setLights(); actsKey = ""; return; }
    if(kk === "curtain"){ if(place && place.bakedHome){ const h = (((S.clock % 86400) + 86400) % 86400) / 3600; toast(h < 5 || h >= 19 ? "窓の外に、岡山の町の灯りが見えます。" : h < 7 ? "窓の外が明るくなってきました。" : h >= 17 ? "夕方の岡山の町が見えます。" : "窓の外に、岡山の町が見えます。"); return; } curtain(!IN.curtain); actsKey = ""; return; }
    if(kk === "water") return cookPanel();
    if(kk === "bath") return shower();
    if(kk === "closet"){ toast("空っぽのクローゼット。服はイオンモール岡山の服の店で買って、その場で着替えられます。"); return; }
    if(kk === "boxes"){ if(IN.boxes > 0){ IN.boxes--; const b = boxesG[IN.boxes]; if(b){ b.visible = false; if(b.userData.col) b.userData.col.off = true; } toast(IN.boxes ? "引っ越しの荷物を片付けました（あと " + IN.boxes + " 箱）。" : "段ボールを全部片付けました。部屋がすっきりしました。"); P.boxes = IN.boxes; actsKey = ""; } else toast("段ボールはもう片付いています。"); return; }
  }
  /* 中の歩き（当たり判定は壁・家具の箱。体の半径 0.25 m） */
  function freeAt(x, z){ const b0 = place.b; if(x < b0.x0 + 0.25 || x > b0.x1 - 0.25 || z > b0.z1 || z < b0.z0 + 0.25) return false; for(const b of place.col){ if(b.off) continue; if(x > b.x0 - 0.25 && x < b.x1 + 0.25 && z > b.z0 - 0.25 && z < b.z1 + 0.25) return false; } return true; }
  let litT = 0;
  // v287: 窓の外が本物の部屋では空の光が外のまま（夜は暗い）。部屋に置いた家具（光を焼いていない物）は、光に左右されない色にする
  function unlitRoom(g){ g.traverse(o => { if(!o.isMesh || !o.material || o.material.isMeshBasicMaterial || o.name === "viewPlane" || o.userData.out) return; const m = o.material;
      if(Array.isArray(m)) return; const b = new THREE.MeshBasicMaterial({ map:m.map || null, color:(m.color ? m.color.clone() : new THREE.Color(1, 1, 1)).multiplyScalar(0.8), transparent:m.transparent, opacity:m.opacity, side:m.side, alphaTest:m.alphaTest || 0 });
      o.material = b; }); }
  function indoorTick(dt){
    if(!place) return;
    litT += dt || 0; if(litT > 1){ litT = 0; indoorLight(false); if(place.realView) unlitRoom(place.g); }
    staffTick(); walkersTick(dt);
    mzTick(dt);
    const k = (c) => IN.keys.has(c) || [...IN.press.values()].includes(c);
    const turn = (k("arrowleft") || k("q") ? 1 : 0) - (k("arrowright") || k("e") ? 1 : 0); IN.yaw += turn * dt * 1.9;
    IN.pitch = Math.max(-1.1, Math.min(1.0, IN.pitch + ((k("arrowup") ? 1 : 0) - (k("arrowdown") ? 1 : 0)) * dt * 1.4));
    const f = (k("w") ? 1 : 0) - (k("s") ? 1 : 0), s = (k("d") ? 1 : 0) - (k("a") ? 1 : 0), sp = (k("shift") ? 2.2 : 1.25) * dt;
    // 向き yaw: 0 = 奥（−z）
    const fx = -Math.sin(IN.yaw), fz = -Math.cos(IN.yaw), rx = Math.cos(IN.yaw), rz = -Math.sin(IN.yaw);
    const dx = (fx * f + rx * s) * sp, dz = (fz * f + rz * s) * sp;
    const x0=IN.x, z0=IN.z;
    if(freeAt(IN.x + dx, IN.z)) IN.x += dx; if(freeAt(IN.x, IN.z + dz)) IN.z += dz;
    const moved=Math.hypot(IN.x-x0,IN.z-z0), speed=moved/Math.max(dt,0.001);
    if(f || s) statWalk(Math.hypot(dx, dz));
    const run=k("shift"), stride=run?0.95:0.70;
    IN.phase=(IN.phase+moved*Math.PI/stride)%(Math.PI*2);
    const bob=WalkGait.sample(IN.gait,IN.phase,speed,run,dt);
    const eye = place.kind === "home" && IN.z > -0.9 ? 1.38 : 1.5, d = place.real || place.door;   // v287: 本当の場所に置いた所は、その向きで
    const c = Math.cos(d.yaw + Math.PI), sn = Math.sin(d.yaw + Math.PI);
    const toW = (lx, ly, lz) => [d.x + lx * c + lz * sn, place.y + ly, d.z - lx * sn + lz * c];
    const bx=IN.x+rx*bob.side, bz=IN.z+rz*bob.side, by=eye+bob.y, pitch=IN.pitch+bob.pitch;
    const lx=bx+fx*Math.cos(pitch), lz=bz+fz*Math.cos(pitch), ly=by+Math.sin(pitch);
    window.__camfix = { pos:toW(bx,by,bz), look:toW(lx,ly,lz), roll:bob.roll, fov:68 };
    if(place.bakedHome){ const R = place.bakedHome, h = viewHour(), nt = h < 5.5 || h >= 18.5, m = R.vm, want = nt ? R.night : R.day; if(m.map !== want){ m.map = want; m.needsUpdate = true; } m.color.setHex(h >= 16.5 && h < 18.5 ? 0xffc89a : h >= 5.5 && h < 7 ? 0xd8c8e8 : 0xffffff); }
    else if(place.kind === "home" && room_sky){ room_sky.color.setHex(IN.curtain ? skyColor() : 0x404040); room_sky.visible = IN.curtain; }
    actsRender();
  }

  /* ---------- GLB（3DAssets.dev の CC0 素材）を読む小さな読み込み器 ----------
     data/life/*.glb。位置の量子化（KHR_mesh_quantization）・節の移動回転拡大・添字・色と金属/粗さ・webp の絵に対応。
     出所とライセンスは data/life/SOURCES.md */
  const GLB = new Map();
  /* v265: opts.baked … Blender で光と影を焼き込んだ形（地下街など）。光を受けない材質にし、2 つ目の UV に焼いた光の絵（opts.lm）を掛ける。
     この描き方は描き先が線形のまま（app.js の v94 の注）なので、絵は sRGB として読まず、そのままの値で掛け合わせる */
  const LEAF_DEPTH = new WeakMap();   // v315: 葉の材質 → 影を切り抜く深度の材質
  function glb(name, opts){
    const baked = !!(opts && opts.baked), key = name + (baked ? ":b" : "");
    if(GLB.has(key)) return GLB.get(key);
    const pr = ModelKit.file(name).then(mk => mk || own()); GLB.set(key, pr); return pr;   // v323: model.json の replace.file で差し替えられる（ModelKit）
    function own(){ return fetch("data/life/" + name + ".glb" + (opts && opts.v ? "?v=" + opts.v : "")).then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(async (buf) => {
      const dv = new DataView(buf); if(dv.getUint32(0, true) !== 0x46546c67) throw new Error("not glb");
      const jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
      const binOff = 20 + jl + 8, bin = (bv) => { const v = J.bufferViews[bv]; return { off:binOff + (v.byteOffset || 0), len:v.byteLength, stride:v.byteStride || 0 }; };
      const NC = { SCALAR:1, VEC2:2, VEC3:3, VEC4:4 }, TA = { 5120:Int8Array, 5121:Uint8Array, 5122:Int16Array, 5123:Uint16Array, 5125:Uint32Array, 5126:Float32Array }, MX = { 5120:127, 5121:255, 5122:32767, 5123:65535 };
      const acc = (i, float) => { const a = J.accessors[i], n = NC[a.type], T = TA[a.componentType], v = bin(a.bufferView), es = T.BYTES_PER_ELEMENT;
        const out = float ? new Float32Array(a.count * n) : new T(a.count * n), st = v.stride || n * es, base = v.off + (a.byteOffset || 0);
        if(!v.stride || v.stride === n * es){ const src = new T(buf.slice(base, base + a.count * n * es)); if(float){ const k = a.normalized ? 1 / MX[a.componentType] : 1; for(let q = 0; q < src.length; q++) out[q] = src[q] * k; } else out.set(src); }
        else { const k = a.normalized ? 1 / MX[a.componentType] : 1; for(let q = 0; q < a.count; q++){ const src = new T(buf.slice(base + q * st, base + q * st + n * es)); for(let e = 0; e < n; e++) out[q * n + e] = float ? src[e] * k : src[e]; } }
        return { arr:out, n }; };
      const texs = await Promise.all((J.textures || []).map(async (t) => { const src = (t.extensions && t.extensions.EXT_texture_webp) ? t.extensions.EXT_texture_webp.source : t.source; const im = J.images[src]; if(!im || im.bufferView === undefined) return null;
        const v = bin(im.bufferView), blob = new Blob([new Uint8Array(buf, v.off, v.len)], { type:im.mimeType || "image/webp" });
        const sm = (t.sampler !== undefined && J.samplers) ? J.samplers[t.sampler] : null, wrap = (w) => w === 33071 ? THREE.ClampToEdgeWrapping : w === 33648 ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;   // v315: GLB の繰り返しの指定に従う
        try { const bmp = await createImageBitmap(blob, { premultiplyAlpha:"none" }).catch(() => createImageBitmap(blob)); const tx = new THREE.Texture(bmp); tx.flipY = false; tx.encoding = baked ? THREE.LinearEncoding : THREE.sRGBEncoding; if(baked) tx.anisotropy = 4; tx.wrapS = wrap(sm && sm.wrapS); tx.wrapT = wrap(sm && sm.wrapT); tx.needsUpdate = true; return tx; } catch(e){ return null; } }));
      const mats = (J.materials || []).map(m => { const p = m.pbrMetallicRoughness || {}, c = p.baseColorFactor || [1, 1, 1, 1];
        if(baked){ const blend = m.alphaMode === "BLEND", ef = m.emissiveFactor || [0, 0, 0], glow = ef[0] + ef[1] + ef[2] > 0, tex = p.baseColorTexture && texs[p.baseColorTexture.index];
          const mt = new THREE.MeshBasicMaterial({ color:glow && !tex ? new THREE.Color(1, 1, 1) : new THREE.Color(c[0], c[1], c[2]).convertLinearToSRGB(), transparent:blend, opacity:blend ? Math.max(0.1, c[3]) : 1, depthWrite:!blend, side:m.doubleSided ? THREE.DoubleSide : THREE.FrontSide, toneMapped:false });
          if(tex) mt.map = tex;
          if(!glow && !blend && opts.lm){ mt.lightMap = opts.lm; mt.lightMapIntensity = opts.lmi || 1; }
          if(m.alphaMode === "MASK"){ mt.alphaTest = m.alphaCutoff ?? 0.5; mt.side = THREE.DoubleSide; }   // v315: 葉の切り抜き
          return mt; }
        const mt = new THREE.MeshStandardMaterial({ color:new THREE.Color(c[0], c[1], c[2]).convertLinearToSRGB(), roughness:p.roughnessFactor ?? 0.8, metalness:Math.min(0.5, p.metallicFactor ?? 0), envMapIntensity:0.25, transparent:c[3] < 0.99, opacity:c[3], side:m.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
        if(m.emissiveFactor){ mt.emissive = new THREE.Color(...m.emissiveFactor).convertLinearToSRGB(); }
        if(m.alphaMode === "MASK"){ mt.alphaTest = m.alphaCutoff ?? 0.5; mt.transparent = false; mt.side = THREE.DoubleSide; }   // v315: 葉（CC0 の鉢植え）は切り抜き
        mt.name = m.name || ""; if(opts && opts.ao){ mt.aoMap = opts.ao; mt.aoMapIntensity = 1; }   // v276: 家の外観は陰（AO）の絵を 2 つ目の UV で
        if(p.baseColorTexture && texs[p.baseColorTexture.index]) mt.map = texs[p.baseColorTexture.index];
        return mt; });
      const geos = (J.meshes || []).map(me => me.primitives.map(pr => { const g = new THREE.BufferGeometry(), A = pr.attributes;
        g.setAttribute("position", new THREE.BufferAttribute(acc(A.POSITION, true).arr, 3));
        if(A.NORMAL !== undefined) g.setAttribute("normal", new THREE.BufferAttribute(acc(A.NORMAL, true).arr, 3));
        if(A.TEXCOORD_0 !== undefined) g.setAttribute("uv", new THREE.BufferAttribute(acc(A.TEXCOORD_0, true).arr, 2));
        if(A.TEXCOORD_1 !== undefined) g.setAttribute("uv2", new THREE.BufferAttribute(acc(A.TEXCOORD_1, true).arr, 2));
        if(pr.indices !== undefined){ const ix = acc(pr.indices, false).arr; g.setIndex(new THREE.BufferAttribute(ix instanceof Uint32Array ? ix : new Uint32Array(ix), 1)); }
        if(A.NORMAL === undefined) g.computeVertexNormals();
        return { g, m:mats[pr.material] || new THREE.MeshStandardMaterial({ color:0xcccccc }) }; }));
      const root = new THREE.Group();
      const node = (i, parent) => { const n = J.nodes[i], o = new THREE.Group(); o.name = n.name || "";
        if(n.matrix) o.applyMatrix4(new THREE.Matrix4().fromArray(n.matrix));
        else { if(n.translation) o.position.fromArray(n.translation); if(n.rotation) o.quaternion.fromArray(n.rotation); if(n.scale) o.scale.fromArray(n.scale); }
        if(n.mesh !== undefined) for(const q0 of geos[n.mesh]){ let q = q0;
          if(baked && q.m.lightMap && !q.g.attributes.uv2){ const m0 = q.m; if(!m0.userData.noLm){ const c = m0.clone(); c.lightMap = null; c.color.multiplyScalar(opts.nolm || 1); m0.userData.noLm = c; } q = { g:q.g, m:m0.userData.noLm }; }   // v282: 光の絵を焼いていない形（食品売り場の品物）
          if(!baked && q.m.aoMap && !q.g.attributes.uv2){ const m0 = q.m; if(!m0.userData.noAo){ const c = m0.clone(); c.aoMap = null; m0.userData.noAo = c; } q = { g:q.g, m:m0.userData.noAo }; }   // v315: 陰の絵の UV が無い形（半透明の屋根）
          const m = new THREE.Mesh(q.g, q.m); m.castShadow = m.receiveShadow = !baked; if(q.m.transparent) m.renderOrder = 2;
          if(!baked && q.m.transparent) m.castShadow = false;   // v315: 半透明の屋根は濃い影を落とさない
          if(!baked && q.m.alphaTest > 0 && q.m.map){ if(!LEAF_DEPTH.has(q.m)) LEAF_DEPTH.set(q.m, new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, map:q.m.map, alphaTest:q.m.alphaTest })); m.customDepthMaterial = LEAF_DEPTH.get(q.m); }   // 葉の影も切り抜く
          o.add(m); }
        (n.children || []).forEach(c => node(c, o)); parent.add(o); };
      (J.scenes[J.scene || 0].nodes || []).forEach(i => node(i, root));
      return root;
    }).catch(e => { console.warn("life glb", name, e); return null; }); }
  }
  // 読めたら置く（読み終わる前に店を出ても大丈夫なように、置き先の箱へ足す）
  function putGLB(g, name, x, y, z, ry, s){ glb(name).then(src => { if(!src) return; const o = src.clone(true); o.position.set(x, y, z); o.rotation.y = ry || 0; if(s) o.scale.setScalar(s); g.add(o); }); }

  /* ---------- 品物（値段はシミュレーター用の目安。conv = コンビニ、sup = スーパー） ---------- */
  const ITEMS = [
    // id, 名前, コンビニの値段, スーパーの値段, 売り場, 満腹, 体力, 種類
    ["oni_sake", "おにぎり（鮭）", 160, 128, "bento", 18, 0, "food"], ["oni_tuna", "おにぎり（ツナマヨ）", 150, 118, "bento", 18, 0, "food"], ["oni_ume", "おにぎり（梅）", 140, 108, "bento", 16, 0, "food"],
    ["bento_kara", "から揚げ弁当", 550, 430, "bento", 55, 5, "food"], ["bento_makunouchi", "幕の内弁当", 580, 480, "bento", 55, 5, "food"], ["bento_demi", "デミカツ丼（岡山名物風）", 620, 540, "bento", 60, 6, "food"],
    ["sando_mix", "ミックスサンド", 330, 260, "bread", 25, 0, "food"], ["pan_melon", "メロンパン", 160, 120, "bread", 22, 0, "food"], ["pan_shoku", "食パン 6 枚切り", 210, 158, "bread", 60, 0, "food"],
    ["cup_shoyu", "カップ麺（しょうゆ）", 230, 158, "noodle", 35, 0, "food"], ["cup_udon", "カップうどん", 220, 148, "noodle", 30, 0, "food"],
    ["mag_town", "タウン誌（岡山のおでかけ）", 480, 0, "mag", 0, 0, "goods"], ["mag_manga", "まんが雑誌", 300, 0, "mag", 0, 0, "goods"], ["mag_news", "週刊誌", 450, 0, "mag", 0, 0, "goods"],
    ["tea_500", "お茶 500ml", 160, 98, "drink", 0, 3, "drink"], ["water_500", "水 500ml", 120, 78, "drink", 0, 2, "drink"], ["coffee_can", "缶コーヒー", 150, 98, "drink", 0, 6, "drink"], ["sports_500", "スポーツドリンク 500ml", 170, 118, "drink", 2, 5, "drink"], ["milk_1l", "牛乳 1L", 280, 228, "daily", 10, 2, "drink"],
    ["choco", "チョコレート", 150, 118, "snack", 10, 4, "food"], ["chips", "ポテトチップス", 170, 128, "snack", 14, 0, "food"], ["kibi", "きびだんご（おみやげ用）", 650, 594, "snack", 12, 0, "food"],
    ["hot_kara", "から揚げ（レジ横）", 260, 0, "hot", 22, 2, "food"], ["hot_coffee", "いれたてコーヒー S", 120, 0, "hot", 0, 8, "drink"],
    ["egg_10", "卵 10 個", 0, 278, "daily", 0, 0, "ingr"], ["tofu", "豆腐", 0, 68, "daily", 0, 0, "ingr"], ["natto", "納豆 3 パック", 0, 98, "daily", 0, 0, "ingr"],
    ["rice_5", "お米 5kg（岡山県産）", 0, 3980, "rice", 0, 0, "ingr"],
    ["cabbage", "キャベツ 1 玉", 0, 198, "veg", 0, 0, "ingr"], ["onion", "玉ねぎ 3 個", 0, 198, "veg", 0, 0, "ingr"], ["banana", "バナナ 1 房", 0, 178, "veg", 20, 2, "food"], ["momo", "白桃（季節もの）", 0, 698, "veg", 15, 3, "food"],
    ["pork", "豚こま切れ 300g", 0, 398, "meat", 0, 0, "ingr"], ["chicken", "鶏もも肉 300g", 0, 358, "meat", 0, 0, "ingr"], ["salmon", "鮭の切り身 2 切れ", 0, 398, "fish", 0, 0, "ingr"],
    ["deli_kara", "総菜のから揚げ", 0, 398, "deli", 35, 3, "food"], ["deli_salad", "ポテトサラダ", 0, 198, "deli", 15, 0, "food"],
    // v282: 食品売り場（イオンスタイル）の品物
    ["cut_pine", "カットパイン", 0, 298, "fruit", 10, 3, "food"], ["cut_momo", "カット白桃（岡山県産）", 0, 498, "fruit", 12, 4, "food"], ["mikan", "みかん 1 袋", 0, 398, "fruit", 14, 3, "food"], ["muscat", "シャインマスカット（季節もの）", 0, 1280, "fruit", 14, 4, "food"],
    ["fz_chahan", "冷凍チャーハン", 0, 298, "frozen", 40, 2, "food"], ["fz_gyoza", "冷凍ギョーザ 12 個", 0, 248, "frozen", 30, 2, "food"], ["fz_udon", "冷凍うどん 5 玉", 0, 278, "frozen", 0, 0, "ingr"], ["ice_vanilla", "アイス（バニラ）", 0, 128, "frozen", 8, 4, "food"],
    ["pasta", "パスタ 500g", 0, 178, "pantry", 0, 0, "ingr"], ["curry_roux", "カレールウ", 0, 228, "pantry", 0, 0, "ingr"], ["tuna_can", "ツナ缶 3 缶", 0, 348, "pantry", 0, 0, "ingr"], ["shoyu", "しょうゆ 1L", 0, 258, "pantry", 0, 0, "ingr"],
    ["coffee_bean", "コーヒー豆 200g", 0, 798, "coffee", 0, 0, "ingr"], ["cookie_imp", "輸入クッキー", 0, 398, "coffee", 12, 2, "food"], ["olive_oil", "オリーブオイル", 0, 598, "coffee", 0, 0, "ingr"],
    // v283: 季節の品物（SEASON の期間だけ売る）
    ["xmas_cake", "クリスマスケーキ（4 号）", 0, 2980, "deli", 30, 6, "food"], ["toshikoshi", "年越しそば（2 人前）", 0, 398, "noodle", 0, 0, "ingr"], ["mochi", "切り餅 1kg", 0, 698, "rice", 0, 0, "ingr"],
    // v296: 郵便局の品物（年賀はがき）
    ["nenga", "年賀はがき", 0, 0, "post", 0, 0, "goods"], ["nenga_w", "書いた年賀状", 0, 0, "post", 0, 0, "goods"], ["nenga_old", "残った年賀はがき", 0, 0, "post", 0, 0, "goods"],
    // v292: ドラッグストアの品物（値段は目安。一般的な呼び方で、本物の商品名ではない）
    ["med_cold", "かぜ薬（12 錠）", 0, 1280, "med", 0, 0, "goods"], ["rx_cold", "処方薬（かぜ・4 日分）", 0, 0, "med", 0, 0, "goods"], ["med_head", "頭痛薬", 0, 798, "med", 0, 0, "goods"], ["med_stomach", "胃腸薬", 0, 980, "med", 0, 0, "goods"], ["med_eye", "目薬", 0, 598, "med", 0, 0, "goods"],
    ["med_shippu", "湿布（7 枚）", 0, 698, "med", 0, 0, "goods"], ["med_band", "ばんそうこう", 0, 298, "med", 0, 0, "goods"], ["med_mask", "マスク 30 枚", 0, 498, "med", 0, 0, "goods"], ["med_drink", "栄養ドリンク", 0, 198, "med", 0, 12, "drink"], ["med_candy", "のど飴", 0, 228, "med", 4, 2, "food"],
    ["cos_lotion", "化粧水", 0, 880, "cosme", 0, 0, "goods"], ["cos_hand", "ハンドクリーム", 0, 398, "cosme", 0, 0, "goods"], ["cos_sun", "日焼け止め", 0, 780, "cosme", 0, 0, "goods"], ["cos_body", "ボディソープ（詰め替え）", 0, 398, "cosme", 0, 0, "goods"], ["cos_shampoo", "シャンプー（詰め替え）", 0, 498, "cosme", 0, 0, "goods"], ["cos_razor", "ひげそり", 0, 498, "cosme", 0, 0, "goods"],
    ["tp_12", "トイレットペーパー 12 ロール", 0, 498, "goods", 0, 0, "goods"], ["detergent", "洗濯洗剤", 0, 398, "goods", 0, 0, "goods"], ["trash_bag", "ゴミ袋 45L 10 枚", 220, 158, "goods", 0, 0, "goods"], ["toothbrush", "歯ブラシ", 198, 158, "goods", 0, 0, "goods"],
  ].map(a => ({ id:a[0], n:a[1], pc:a[2], ps:a[3], cat:a[4], fill:a[5], en:a[6], kind:a[7] }));
  const itemOf = (id) => ITEMS.find(i => i.id === id);
  /* v283: 季節の行事（今の日本の日付で）。品物は期間だけ売り、行事の日にメッセージが届く */
  const SEASON = { xmas_cake:[1220, 1225], toshikoshi:[1226, 1231], mochi:[1220, 115] };
  const mdNow = () => mdOf(P.day + Math.floor(S.clock / 86400));
  const inMd = (md, a, b) => a <= b ? md >= a && md <= b : md >= a || md <= b;
  const seasonOk = (id) => !SEASON[id] || inMd(mdNow(), SEASON[id][0], SEASON[id][1]);
  function evOnce(k){ P.ev = P.ev || {}; const y = new Date(DAY0 + (P.day + Math.floor(S.clock / 86400)) * 86400000).getUTCFullYear(); if(P.ev[k] === y) return false; P.ev[k] = y; return true; }
  function seasonEat(it){ const md = mdNow(); if(it.id === "xmas_cake" && inMd(md, 1224, 1225) && evOnce("cake")){ memAdd("クリスマス", "ケーキを食べた"); moodAdd(12); xpAdd(30, "クリスマス"); } }
  function seasonCook(r){ const md = mdNow();
    if(r.id === "toshikoshi" && md === 1231 && evOnce("soba")){ memAdd("大みそか", "年越しそばを食べた"); moodAdd(10); xpAdd(30, "年越し"); }
    if(r.id === "zoni" && inMd(md, 101, 103) && evOnce("zoni")){ memAdd("お正月", "お雑煮を作って食べた"); moodAdd(10); xpAdd(30, "お正月"); } }
  // 2 月の第 3 土曜（西大寺会陽）
  const thirdSat = (q) => q.getUTCMonth() === 1 && q.getUTCDay() === 6 && q.getUTCDate() >= 15 && q.getUTCDate() <= 21;
  function seasonDay(q){ const m = q.getUTCMonth() + 1, d = q.getUTCDate(), md = m * 100 + d, y = q.getUTCFullYear(); P.ev = P.ev || {};
    const once = (k, f, t) => { if(P.ev["m:" + k] === y) return; P.ev["m:" + k] = y; msgAdd(f, t); };
    if(md === 1224) once("xmas", "母", "メリークリスマス。ケーキくらいは食べてね。イオンの食品売り場とスーパーで、25 日までクリスマスケーキを売ってるよ。");
    if(md === 1231) once("omisoka", "母", "今年もおつかれさま。年越しそばは食べた？ 食品売り場やスーパーで売ってるよ。よいお年を。");
    if(md === 101) once("ny", "母", "あけましておめでとう。今年もよろしくね。初詣は岡山神社（岡山城の近く）がいいよ。おみくじも引いてみて。");
    if(thirdSat(q)) once("eyo", "職場の先輩", "今夜は西大寺の会陽（はだか祭り）。すごい人出になるから、見に行くなら気をつけてね。");
    if(md === 401) once("sakura", "職場の先輩", "後楽園と旭川の桜が見ごろだよ。休みの日に歩いてみたら？");
    if(md === 801) once("uraja", "職場の先輩", "今週末はおかやま桃太郎まつり。うらじゃ踊りで、駅前から町がにぎやかになるよ。"); }
  /* v283: 岡山神社。お参り（お賽銭）・おみくじ・お守り。1 月 1〜7 日の最初のお参りは初詣 */
  // v283: 神社の入口の目印（朱色の鳥居）。神社の点のそばの歩ける所に、神社の方を向けて立てる。お参りの場所もそこにする
  let shrineRed = null, shrineG = null, shrineTry = 0, postBoxG = null, postBoxTry = 0, postBoxDone = false, postBoxMat = null, postBoxErr = 0;
  // v296: 郵便局の入口の横に赤いポストを立てる（局が閉まっている時に年賀状を出せる場所）
  function postBoxMark(){ try { const L = (SHOPS || []).filter(q => q.kind === "post"); if(!L.length) return; const w = Walk.where; let add = 0, miss = 0;
      for(const q of L){ if(q._bp !== undefined) continue; if(!w || Math.hypot(q.x - w.x, q.z - w.z) > 150){ miss++; continue; } if((q._bpT = (q._bpT || 0) + 1) > 300){ q._bp = null; continue; }   /* 地面が読めないまま 20 分ほど続いたら諦める */   // 地面が読み込まれた近くの局だけ。遠い局は近づいた時にもう一度
        if(!q._lp){ const lq = Walk.life.landing(q.x, q.z); if(!lq){ miss++; continue; } q._lp = 1; const mv = Math.hypot(lq.x - q.x, lq.z - q.z); if(mv > 0.3 && mv < 8){ q.x = lq.x; q.z = lq.z; } }   // 入口の位置を先に直してから、その横に立てる
        const yw = typeof q.yaw === "number" ? q.yaw : 0, sx = Math.cos(yw), sz = -Math.sin(yw), fx = Math.sin(yw), fz = Math.cos(yw); let p = null, any = false; const dl = Walk.life.landing(q.x, q.z);
        for(const sd of [1, -1]){ for(const d of [1.1, 0.85, 0.6, 0.35]){ const p0 = { x:q.x + sx * 1.2 * sd + fx * d, z:q.z + sz * 1.2 * sd + fz * d }; const lb = Walk.life.landing(p0.x, p0.z); if(lb) any = true; if(lb && Math.hypot(lb.x - p0.x, lb.z - p0.z) < 0.6 && !(dl && Math.abs((lb.y || 0) - (dl.y || 0)) > 0.3) && !(SHOPS || []).some(o => o !== q && o.kind !== "post" && Math.hypot(o.x - lb.x, o.z - lb.z) < 2.0)){ p = lb; break; } } if(p) break; }   /* となりの店の入口のすぐ前には立てない */   // 壁ぎわ（入口の右、だめなら左）に寄せる
        if(!p){ if(any && (q._bpN = (q._bpN || 0) + 1) >= 5) q._bp = null; else miss++; continue; }   /* 地面が読み込み途中のこともあるので、5 回試してから諦める */ q._bp = { x:p.x, y:p.y, z:p.z, yw }; add++; }
      if(!miss) postBoxDone = true;   // まだ立っていない局があるうちは、近づいた時にまた試す
      if(!add) return; const B = L.filter(q => q._bp), old = postBoxG;   // 形と色は使い回すので、並べ方だけ捨てる
      if(!postBoxMat){ const red = new THREE.MeshStandardMaterial({ color:0xb3170f, roughness:0.62, metalness:0.05, emissive:0x000000 }), blk = new THREE.MeshStandardMaterial({ color:0x2a2a2a, roughness:0.6 });
      const body = new THREE.BoxGeometry(0.42, 1.0, 0.42); body.translate(0, 0.62, 0); const cap = new THREE.BoxGeometry(0.48, 0.08, 0.48); cap.translate(0, 1.16, 0); const leg = new THREE.BoxGeometry(0.34, 0.12, 0.34); leg.translate(0, 0.06, 0); const slot = new THREE.BoxGeometry(0.15, 0.05, 0.02); slot.translate(-0.09, 0.96, 0.215); const slot2 = new THREE.BoxGeometry(0.15, 0.05, 0.02); slot2.translate(0.09, 0.96, 0.215);   /* 差し入れ口は横に 2 つ（手紙・はがきと大型・速達） */ const plate = new THREE.PlaneGeometry(0.22, 0.22); plate.translate(0, 0.66, 0.222);
      const pc = document.createElement("canvas"); pc.width = pc.height = 256; { const x = pc.getContext("2d"); x.clearRect(0, 0, 256, 256); x.fillStyle = "#f7f5ef"; x.beginPath(); x.arc(128, 128, 104, 0, Math.PI * 2); x.fill(); x.fillStyle = "#b3170f"; x.font = "bold 170px 'Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("〒", 128, 140); }
      const pt = new THREE.CanvasTexture(pc); pt.anisotropy = 4; if(THREE.SRGBColorSpace) pt.colorSpace = THREE.SRGBColorSpace; else pt.encoding = THREE.sRGBEncoding; const wm = new THREE.MeshStandardMaterial({ map:pt, emissiveMap:pt, emissive:0x000000, roughness:0.6, transparent:true, alphaTest:0.5, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }); const tp = new THREE.PlaneGeometry(0.2, 0.09); tp.translate(0, 0.38, 0.212); const lp = new THREE.PlaneGeometry(0.4, 0.05); lp.translate(0, 1.02, 0.212); const tc = document.createElement("canvas"); tc.width = 256; tc.height = 128; { const x = tc.getContext("2d"); x.fillStyle = "#f2f0ea"; x.fillRect(0, 0, 256, 128); x.fillStyle = "#333"; x.font = "bold 28px 'Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif"; x.textAlign = "center"; x.fillText("取集時刻", 128, 32); x.font = "bold 23px 'Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif"; x.fillText("平日 10:00 14:00 17:00", 128, 74); x.fillText("土休日 11:00 17:00", 128, 110); } const tt = new THREE.CanvasTexture(tc); if(THREE.SRGBColorSpace) tt.colorSpace = THREE.SRGBColorSpace; else tt.encoding = THREE.sRGBEncoding; const tm = new THREE.MeshStandardMaterial({ map:tt, emissiveMap:tt, emissive:0x000000, roughness:0.7, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });   /* 取り集め時刻の白い板 */
      const lc = document.createElement("canvas"); lc.width = 512; lc.height = 64; { const x = lc.getContext("2d"); x.fillStyle = "#eeeeea"; x.fillRect(8, 4, 240, 56); x.fillRect(264, 4, 240, 56); x.fillStyle = "#222"; x.font = "bold 38px 'Noto Sans JP','Hiragino Sans','Yu Gothic',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("手紙・はがき", 128, 34); x.fillText("大型・速達", 384, 34); } const lt = new THREE.CanvasTexture(lc); if(THREE.SRGBColorSpace) lt.colorSpace = THREE.SRGBColorSpace; else lt.encoding = THREE.sRGBEncoding; const lm = new THREE.MeshStandardMaterial({ map:lt, emissiveMap:lt, emissive:0x000000, roughness:0.6, transparent:true, alphaTest:0.4, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });   /* 差し入れ口の上の文字 */
      postBoxMat = { red, blk, wm, body, cap, leg, slot, slot2, plate, tp, tm, lp, lm }; boxGlowV = -1; boxGlow(); }   // 色と〒の板は一度だけ作って使い回す
      const { red, blk, wm, body, cap, leg, slot, slot2, plate, tp, tm, lp, lm } = postBoxMat;
      const ib = new THREE.InstancedMesh(body, red, B.length), ic = new THREE.InstancedMesh(cap, red, B.length), il = new THREE.InstancedMesh(leg, blk, B.length), is = new THREE.InstancedMesh(slot, blk, B.length), ip = new THREE.InstancedMesh(plate, wm, B.length), is2 = new THREE.InstancedMesh(slot2, blk, B.length), it = new THREE.InstancedMesh(tp, tm, B.length), iL = new THREE.InstancedMesh(lp, lm, B.length), m = new THREE.Matrix4(), qn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); let n = 0;
      for(const q of B){ const p = q._bp; qn.setFromAxisAngle(up, p.yw + Math.PI); m.compose(new THREE.Vector3(p.x, p.y + 0.04, p.z), qn, one); for(const im of [ib, ic, il, is, ip, is2, it, iL]) im.setMatrixAt(n, m); n++; }
      const g = new THREE.Group(); g.name = "lifePostBox"; for(const im of [ib, ic, il, is, ip, is2, it, iL]){ im.count = n; im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; g.add(im); } scene.add(g); postBoxG = g; if(old){ scene.remove(old); old.traverse(o => { if(o.isInstancedMesh && o.dispose) o.dispose(); }); }   /* 新しい並びができてから古いのを外す */ } catch(e){ console.warn("post box", e); if(postBoxG){ try { scene.remove(postBoxG); } catch(_){} postBoxG = null; } for(const q of (SHOPS || [])) if(q.kind === "post") q._bp = undefined; postBoxDone = false; if(++postBoxErr > 5) postBoxDone = true; } }
  const atBox = (s) => !!(s && s._bp && Walk.where && Math.hypot(s._bp.x - Walk.where.x, s._bp.z - Walk.where.z) < 1.6);   // ポストのそばにいる時だけ、ポストに出せる
  function shrineMark(){ try { const s = (SPOTS || []).find(q => q.kind === "shrine"); if(!s || shrineG) return; const F = ShrineKit.front(s.x, s.z, 40, "岡山神社"); let p = null;
      if(F){ let d = 6; for(; d < 70; d += 0.5) if(Car.pedestrianSurface(F.x + F.fx * d, F.z + F.fz * d) === 1) break; d = d < 70 ? d - 2.5 : 14; p = { x: F.x + F.fx * d, z: F.z + F.fz * d }; }   // 鳥居は拝殿の正面、参道の道側の端に
      else p = shrineSpot(s.x, s.z); if(!p) return;
      const yaw = F ? Math.atan2(-F.fx, -F.fz) : Math.atan2(s.x - p.x, s.z - p.z), y = Car.hAt(p.x, p.z), g = new THREE.Group(), red = shrineRed = new THREE.MeshStandardMaterial({ color:0xc8361e, roughness:0.6, emissive:0x000000 }), blk = new THREE.MeshStandardMaterial({ color:0x1d1b1a, roughness:0.7 });
      for(const sx of [-1.35, 1.35]){ const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.3, 12), red); c.position.set(sx, 1.65, 0); g.add(c); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12), blk); b.position.set(sx, 0.15, 0); g.add(b); }
      const ka = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.22, 0.42), blk); ka.position.set(0, 3.42, 0); g.add(ka); const sh = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 0.34), red); sh.position.set(0, 3.22, 0); g.add(sh);
      const nu = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.2), red); nu.position.set(0, 2.55, 0); g.add(nu);
      const cv = document.createElement("canvas"); cv.width = 64; cv.height = 160; const q = cv.getContext("2d"); q.fillStyle = "#1d1b1a"; q.fillRect(0, 0, 64, 160); q.strokeStyle = "#d8b24a"; q.lineWidth = 4; q.strokeRect(4, 4, 56, 152); q.fillStyle = "#f2e6c4"; q.font = "bold 34px sans-serif"; q.textAlign = "center"; ["岡", "山", "神", "社"].forEach((c, i) => q.fillText(c, 32, 40 + i * 34));
      const gk = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.62), new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv) })); gk.position.set(0, 2.66, 0.14); g.add(gk);
      g.position.set(p.x, y, p.z); g.rotation.y = yaw + Math.PI; g.name = "lifeShrine"; if(F) g.scale.setScalar(1.45); if(F && typeof LmKit !== "undefined" && LmKit.no(F.x, F.z)) g.visible = false;   /* 社殿ごと作り直した神社には、本物の石の鳥居がある */ scene.add(g); shrineG = g; boxGlowV = -1; boxGlow(); if(F){ s.x = F.x + F.fx * 1.6; s.z = F.z + F.fz * 1.6; } else { s.x = p.x; s.z = p.z; } s.r = 7; } catch(e){ console.warn("shrine mark", e); } }
  const OMIKUJI = [["大吉", 16, "願い事はかなう。新しいことを始めるのによい年。"], ["吉", 34, "落ち着いて進めば、よい知らせがある。"], ["中吉", 15, "人の助けで運がひらける。"], ["小吉", 12, "小さなことを大切に。"], ["末吉", 13, "あせらず待てば、のちによくなる。"], ["凶", 10, "今は控えめに。ていねいに過ごせば運は上向く。"]];
  function shrinePanel(s){ const md = mdNow(), hatsu = inMd(md, 101, 107);
    let h = '<div class="ls-h"><b>' + esc(s.name) + "</b><button type=\"button\" data-x>閉じる</button></div><small>" + (hatsu ? "初詣の参拝の人でにぎわっています。" : "岡山城の近くの神社です。") + "お金の額はシミュレーター用の目安です。</small>";
    h += '<div class="ls-row"><span>お参りする（お賽銭）</span><span>' + [5, 10, 100, 500].map(v => '<button type="button" data-sai="' + v + '"' + (P.money < v ? " disabled" : "") + ">" + v + " 円</button>").join("") + "</span></div>";
    h += '<div class="ls-row"><span>おみくじを引く<i>200 円</i></span><span><button type="button" data-kuji="1"' + (P.money < 200 ? " disabled" : "") + ">引く</button></span></div>";
    h += '<div class="ls-row"><span>お守りを受ける<i>800 円・交通安全や健康など</i></span><span><button type="button" data-mamori="1"' + (P.money < 800 ? " disabled" : "") + ">受ける</button></span></div>";
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { shrine:true }; sp.innerHTML = h;
    sp.onclick = (e) => { const t = e.target; if(t.closest("[data-x]")){ sp.hidden = true; return; }
      const b = t.closest("[data-sai],[data-kuji],[data-mamori]"); if(!b || b.disabled) return; const day = P.day + Math.floor(S.clock / 86400); P.vis = P.vis || {};
      if(b.dataset.sai){ const v = Number(b.dataset.sai); P.money -= v; logMoney(s.name, -v, "お賽銭");
        if(hatsu && evOnce("hatsu")){ memAdd("初詣（" + s.name + "）", "お参りした"); moodAdd(20); xpAdd(60, "初詣"); chime(); toast("初詣。今年一年の無事を願いました。", 5200); }
        else if(P.vis[s.id] !== day){ P.vis[s.id] = day; moodAdd(4); xpAdd(5, "お参り"); toast("お参りしました。少し気持ちが落ち着きました。", 3800); if(!(P.mem || []).some(m => m.n === s.name)) memAdd(s.name, "はじめてお参りした"); }
        else toast("お参りしました。", 2600); }
      else if(b.dataset.kuji){ P.money -= 200; logMoney(s.name, -200, "おみくじ"); let r = Math.random() * 100, k = OMIKUJI[0]; for(const o of OMIKUJI){ if(r < o[1]){ k = o; break; } r -= o[1]; }
        moodAdd(k[0] === "凶" ? -2 : k[0] === "大吉" ? 10 : 4); if(hatsu && evOnce("kuji")) memAdd("おみくじ（" + k[0] + "）", "初詣で引いた"); chime(); toast("おみくじは「" + k[0] + "」。" + k[2] + (k[0] === "凶" ? "（境内に結んで帰りました）" : ""), 6500); }
      else { P.money -= 800; logMoney(s.name, -800, "お守り"); if(evOnce("mamori")) memAdd("お守り（" + s.name + "）", "受けた"); moodAdd(5); toast("お守りを受けました。", 3200); }
      hudTick(true); save("shrine"); sp.hidden = true; }; }
  const CATS = { bento:"弁当・おにぎり", bread:"パン・サンドイッチ", noodle:"カップ麺", drink:"飲み物", snack:"お菓子", hot:"レジ横のホットスナック・コーヒー", daily:"牛乳・卵・豆腐", rice:"お米", veg:"野菜・果物", meat:"お肉", fish:"お魚", deli:"お総菜", goods:"日用品", mag:"雑誌", fruit:"カットフルーツ・果物", frozen:"冷凍食品", pantry:"加工食品（パン・麺・お米）", coffee:"コーヒー・輸入食品", med:"お薬", cosme:"化粧品・ヘアケア" };
  // v282: 1 つの棚で何種類かの売り場の品物を見せる（食品売り場の大きな棚）
  const CATSET = { pantry:["pantry", "bread", "noodle", "rice"], deli:["deli", "bento"], fruit:["fruit"] };
  const priceOf = (it, kind) => kind === "conv" ? it.pc : it.ps;
  const basket = [];
  const basketTotal = () => basket.reduce((a, q) => a + q.p * q.n, 0);

  /* ---------- 店の一覧（コンビニ = data/shopfronts.json の店の看板、スーパー = data/poi.json） ---------- */
  let SHOPS = null, shopsP = null, shopsBad = 0, shopsSf = null, shopsPoi = null;
  const CONV_RE = /LAWSON|ローソン|7-ELEVEN|セブン|FamilyMart|ファミリーマート|ミニストップ|デイリーヤマザキ|ヤマザキショップ|ポプラ|生活彩家|CircleK|サークルK/i;
  const SUP_SKIP = /たばこ店|クリーニング|岡山正宗|^岡ビル$|リョービ・プラッツ|パサージュ/;
  function loadShops(){
    if(shopsP) return shopsP;
    // v345: 読めなかった時は、間を空けて読み直す（以前は 1 度失敗すると、店・求人・病院が無い街のままだった）
    shopsP = Promise.all([shopsSf || getJSON("data/shopfronts.json").catch(() => null), shopsPoi || getJSON("data/poi.json").catch(() => null)]).then(([sf, poi]) => {
      shopsSf = poi ? null : sf; shopsPoi = sf ? null : poi;      // 片方だけ読めた時は取っておき、足りない方だけ読み直す
      if(!sf || !poi) setTimeout(() => { shopsP = null; loadShops(); }, Math.min(60000, 5000 * ++shopsBad));
      const L = [];
      if(sf) for(const s of sf.items){ if(s.sv !== "conv" || !s.tx || !CONV_RE.test(s.tx)) continue;
        const nx = s.nx || 0, nz = s.nz || 0, dx = s.x + nx * 1.4, dz = s.z + nz * 1.4;
        if(L.some(q => q.kind === "conv" && Math.hypot(q.x - dx, q.z - dz) < 18)) continue;
        L.push({ kind:"conv", name:convName(s.tx), x:dx, z:dz, yaw:Math.atan2(-nx, -nz) }); }
      // v291: 飲食店（看板の種類が food の店）。名前で牛丼・ラーメン・うどん・カフェ・バーガー・食堂に分ける
      if(sf) for(const s of sf.items){ if(s.sv !== "food" || !s.tx) continue; const et = eatType(s.tx); if(!et) continue;
        const nx = s.nx || 0, nz = s.nz || 0, dx = s.x + nx * 1.4, dz = s.z + nz * 1.4;
        if(L.some(q => Math.abs(q.x - dx) < 7 && Math.abs(q.z - dz) < 7)) continue;
        L.push({ kind:"eat", et, name:String(s.tx).trim().slice(0, 24), x:dx, z:dz, yaw:Math.atan2(-nx, -nz) }); }
      // v292: ドラッグストア（看板の名前で見分ける。調剤だけの薬局は入れない）。同じ名前の看板が近くに何枚もあるので 1 軒にまとめる
      if(sf) for(const s of sf.items){ if(!s.tx || !DRUG_RE.test(s.tx) || /調剤/.test(s.tx)) continue;
        const nx = s.nx || 0, nz = s.nz || 0, dx = s.x + nx * 1.4, dz = s.z + nz * 1.4, nm = String(s.tx).trim().slice(0, 20);
        if(L.some(q => (q.kind === "drug" && q.name === nm && Math.hypot(q.x - dx, q.z - dz) < 45) || (Math.abs(q.x - dx) < 6 && Math.abs(q.z - dz) < 6))) continue;
        L.push({ kind:"drug", name:nm, x:dx, z:dz, yaw:Math.atan2(-nx, -nz) }); }
      // v296: 郵便局（看板の「〇〇郵便局」。分室・ゆうちょの ATM だけの看板は入れない）。同じ名前の看板が近くに 2 枚ずつあるので 1 局にまとめる
      const POPT = new Map(); if(poi){ const ci = poi.cats.indexOf("郵便局"); for(const q of poi.p) if(q[1] === ci) POPT.set(q[0], q); }
      if(sf) for(const s of sf.items){ const t = String(s.tx || "").replace(/^〒\s*/, "").trim(); if(!/郵便局$/.test(t) || t === "郵便局" || /分室/.test(t)) continue;
        const pp = POPT.get(t); if(pp && Math.hypot(pp[2] - s.x, pp[3] - s.z) > 60) continue;   // 同じ名前でずれた所にある看板（地図の点から 60 m より遠い）は入れない
        const nx = s.nx || 0, nz = s.nz || 0, dx = s.x + nx * 1.4, dz = s.z + nz * 1.4;
        if(L.some(q => (q.kind === "post" && (q.name === t ? Math.hypot(q.x - dx, q.z - dz) < 60 : Math.hypot(q.x - dx, q.z - dz) < 25 || (Math.abs(q.x - dx) < 6 && Math.abs(q.z - dz) < 6))) || Math.hypot(q.x - dx, q.z - dz) < 1.5)) continue;   /* ほかの店と同じ場所（入口が重なる）なら入れない */
        L.push({ kind:"post", name:t, x:dx, z:dz, yaw:Math.atan2(-nx, -nz) }); }
      // v294: 町の診療所（内科・医院・クリニックの看板。歯科・眼科・整形外科などの専門の科、子ども向け、大きな病院は入れない）
      if(sf) for(const s of sf.items){ const t = String(s.tx || "").trim(); if(!CLINIC_RE.test(t) || CLINIC_SKIP.test(t) || s.sv === "hair" || (/小児|こども/.test(t) && !/内科/.test(t))) continue;
        const nx = s.nx || 0, nz = s.nz || 0, dx = s.x + nx * 1.4, dz = s.z + nz * 1.4, nm = t.slice(0, 22);
        if(L.some(q => (q.kind === "clinic" && q.name === nm && Math.hypot(q.x - dx, q.z - dz) < 45) || (Math.abs(q.x - dx) < 6 && Math.abs(q.z - dz) < 6))) continue;
        L.push({ kind:"clinic", name:nm, x:dx, z:dz, yaw:Math.atan2(-nx, -nz) }); }
      SPOTS = spotsFrom(poi); chikaSpotAdd(); shrineMark();
      if(poi){ const ci = poi.cats.indexOf("スーパー"); for(const p of poi.p){ if(p[1] !== ci || SUP_SKIP.test(p[0])) continue; L.push({ kind:"super", name:p[0], cx:p[2], cz:p[3], x:p[2], z:p[3], lazy:true }); } }
      SHOPS = L; { const sp = el("life-shop"); if(sp && !sp.hidden && sp._o && sp._o.workWait) workPanel(); }   // 求人の画面を開いて待っていた時は、読めたら出す
      return L; });
    return shopsP;
  }
  function convName(t){ return /LAWSON|ローソン/i.test(t) ? "ローソン" : /7-ELEVEN|セブン/i.test(t) ? "セブン-イレブン" : /FamilyMart|ファミリーマート/i.test(t) ? "ファミリーマート" : /ポプラ/.test(t) ? "ポプラ" : /ミニストップ/.test(t) ? "ミニストップ" : /ヤマザキ/.test(t) ? "デイリーヤマザキ" : t; }
  // スーパーの入口は近づいた時に探す（町の代表点と同じ探し方）
  function supDoor(s){ if(s._d !== undefined) return s._d; const d = findDoor({ cx:s.cx, cz:s.cz }); s._d = d ? { x:d.x, y:d.y, z:d.z, yaw:d.yaw } : null; if(s._d){ s.x = d.x; s.z = d.z; } return s._d; }
  const SUP_OPEN = [9 * 3600, 21 * 3600];   // スーパーの営業時間（目安。店ごとの時間ではない）
  let nearShop = null, shopScanT = 0;
  function shopScan(){
    nearShop = null; const w = Walk.where; if(!w || !SHOPS || Walk.life.busy || Chika.below(w.x, w.z, Walk.life.y)) return;
    let best = null, bd = 1e9;
    for(const s of SHOPS){ const d0 = Math.hypot(s.x - w.x, s.z - w.z); if(d0 > 90) continue;
      if(s.kind === "super"){ const d = supDoor(s); if(!d) continue; }
      else if(!s._lp && d0 < 60){ const q = Walk.life.landing(s.x, s.z); if(q){ s._lp = 1; const m = Math.hypot(q.x - s.x, q.z - s.z); if(m > 0.3 && m < 8){ s.x = q.x; s.z = q.z; } } }   // v294: 看板の前が建物の中なら、近くの歩ける所を入口にする
      let d = Math.hypot(s.x - w.x, s.z - w.z); if(s._bp){ const db = Math.hypot(s._bp.x - w.x, s._bp.z - w.z); d = Math.min(d, db < 1.6 ? db * 0.5 : d); }   /* ポストのすぐそばなら、となりの店より郵便局を選ぶ */   // 郵便局はポストのそばでも近いと数える
      if(d < bd){ bd = d; best = s; } }
    if(best && bd < 3.2) nearShop = best;
  }
  // v290: ラ・ムー（大黒天物産）は 24 時間営業の店が多いので 24 時間にする。ほかのスーパーは目安の 9:00〜21:00
  const sup24 = (s) => /ら・む|ラ・ムー/.test(String(s.name || ""));
  /* v291: 町の飲食店。看板は本物の店でも、中・メニュー・値段・営業時間はシミュレーター用の目安 */
  const EAT_HOURS = { gyu:[0, 24], ramen:[11, 23], udon:[10.5, 21], cafe:[8, 21], burger:[7, 23], rest:[11, 22] };
  const EAT_MENU = { gyu:[["gyu_n", "牛めし（並）", 480, 45], ["gyu_o", "牛めし（大盛）", 660, 60], ["gyu_t", "焼肉定食", 790, 60], ["gyu_c", "カレー", 590, 50]],
    ramen:[["ra_s", "中華そば", 800, 50], ["ra_m", "味噌ラーメン", 900, 55], ["ra_c", "チャーシュー麺", 1100, 60], ["ra_g", "中華そば・餃子セット", 1180, 70]],
    udon:[["ud_k", "かけうどん", 390, 35], ["ud_n", "肉うどん", 690, 50], ["ud_z", "ざるそば", 600, 40], ["ud_t", "かけうどん・天ぷら 2 品", 690, 50]],
    cafe:[["cf_b", "ブレンドコーヒー", 450, 2, 6], ["cf_l", "カフェラテ", 520, 4, 6], ["cf_k", "ケーキセット", 980, 20, 14], ["cf_t", "トーストのモーニング", 500, 25, 6]],
    burger:[["bg_h", "ハンバーガー", 220, 25], ["bg_c", "チーズバーガー", 260, 28], ["bg_s", "バーガーのセット（ポテト・飲み物）", 750, 55], ["bg_p", "ポテト（M）", 330, 15]],
    rest:[["rs_h", "日替わり定食", 980, 60], ["rs_b", "ハンバーグ定食", 1180, 65], ["rs_o", "オムライス", 980, 55], ["rs_d", "デミカツ丼（岡山名物）", 1100, 65]] };
  const EAT_HOW = { gyu:"券売機で食券を買って、席で待つ", ramen:"券売機で食券を買って、席で待つ", udon:"カウンターで注文して受け取る", cafe:"レジで注文して受け取る", burger:"レジで注文して受け取る", rest:"レジで注文して、席で待つ" };
  const EAT_AFTER = { gyu:"食券をカウンターに出しました。空いている席で待ちましょう。すぐに出てきます。", ramen:"食券を渡しました。空いている席で待ちましょう。麺をゆでています。", udon:"注文しました。できたら受け取って、空いている席で食べます。", cafe:"注文しました。受け取りカウンターで渡されたら、空いている席へ。", burger:"注文しました。番号で呼ばれたら受け取って、空いている席へ。", rest:"注文しました。料理ができるまで、空いている席で待ちましょう。" };
  const CLINIC_RE = /内科|医院|クリニック|診療所|耳鼻咽喉科/, CLINIC_SKIP = /歯科|デンタル|動物|美容|整骨|接骨|鍼|眼科|皮膚科|整形|脳神経|泌尿|ウロ|ハート|心臓|循環器科クリニック$|精神|メンタル|心療|レディース|婦人|産科|形成|透析|腎|リハビリ|訪問|健康管理|検診|ペイン|乳腺|肛門|不妊|外科医院|ビル|事務|薬局|ペット|二人|スピーチ|往診|はぐくみ|ウィメンズ|レディス|放射線|まぶた|スキン|居宅|介護|事業所|モール/;
  const DRUG_RE = /ザグザグ|マツモトキヨシ|ココカラファイン|ドラッグ|ウエルシア|ツルハ|ダイレックス|スギ薬局/;
  function eatType(t){ t = String(t || ""); if(t.length < 2 || /組合|協会|事務所|本部|会社|株式|ビル|ホテル|居酒屋|酒場|酒|バー|BAR|Bar|スナック|焼肉|焼鳥|焼き鳥|寿司|鮨|事業|センター|学校|教室|バル|ダイニングバー/.test(t)) return null;
    if(/松屋|吉野家|すき家|なか卯|牛丼|牛めし/.test(t)) return "gyu"; if(/ラーメン|らーめん|拉麺|中華そば|ramen|RAMEN|麺/.test(t)) return "ramen"; if(/うどん|蕎麦|丸亀|(?<!焼き|焼)そば/.test(t)) return "udon";
    if(/カフェ|珈琲|コーヒー|喫茶|CAFE|Cafe|cafe|COFFEE|Coffee|スターバックス|STARBUCKS|ドトール|タリーズ|コメダ/.test(t)) return "cafe"; if(/マクドナルド|McDonald|MOS BURGER|モスバーガー|バーガー|BURGER|Burger|ケンタッキー|KFC/.test(t)) return "burger"; return "rest"; }
  const hhm = (v) => Math.floor(v) + ":" + (v % 1 ? "30" : "00");
  /* v296: 日本の祝日（元日・成人の日・建国記念の日・天皇誕生日・春分の日・昭和の日・憲法記念日・みどりの日・こどもの日・海の日・山の日・敬老の日・秋分の日・スポーツの日・文化の日・勤労感謝の日、振替休日・国民の休日）。
     春分・秋分は計算の目安（国立天文台の発表と 1 日ずれる年があり得る） */
  const HOL = new Map();
  function holName(d){ if(HOL.has(d)) return HOL.get(d); const q = new Date(DAY0 + d * 86400000), y = q.getUTCFullYear(), m = q.getUTCMonth() + 1, dd = q.getUTCDate(), wd = q.getUTCDay(), md = m * 100 + dd, nth = Math.floor((dd - 1) / 7) + 1;
    const eq = (b) => Math.floor(b + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
    let n = { 101:"元日", 211:"建国記念の日", 223:"天皇誕生日", 429:"昭和の日", 503:"憲法記念日", 504:"みどりの日", 505:"こどもの日", 811:"山の日", 1103:"文化の日", 1123:"勤労感謝の日" }[md] || "";
    if(!n && wd === 1){ if(m === 1 && nth === 2) n = "成人の日"; else if(m === 7 && nth === 3) n = "海の日"; else if(m === 9 && nth === 3) n = "敬老の日"; else if(m === 10 && nth === 2) n = "スポーツの日"; }
    if(!n && m === 3 && dd === eq(20.8431)) n = "春分の日"; if(!n && m === 9 && dd === eq(23.2488)) n = "秋分の日";
    HOL.set(d, n);
    if(!n && wd !== 0){ for(let k = 1; k <= 3; k++){ const pq = new Date(DAY0 + (d - k) * 86400000); if(!holBase(d - k)) break; if(pq.getUTCDay() === 0){ n = "振替休日"; break; } } }
    if(!n && wd !== 0 && holBase(d - 1) && holBase(d + 1)) n = "国民の休日";
    HOL.set(d, n); return n; }
  function holBase(d){ const q = new Date(DAY0 + d * 86400000), m = q.getUTCMonth() + 1, dd = q.getUTCDate(), wd = q.getUTCDay(), nth = Math.floor((dd - 1) / 7) + 1, y = q.getUTCFullYear(); const eq = (b) => Math.floor(b + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
    return !!({ 101:1, 211:1, 223:1, 429:1, 503:1, 504:1, 505:1, 811:1, 1103:1, 1123:1 }[m * 100 + dd] || (wd === 1 && ((m === 1 && nth === 2) || (m === 7 && nth === 3) || (m === 9 && nth === 3) || (m === 10 && nth === 2))) || (m === 9 && dd === eq(23.2488)) || (m === 3 && dd === eq(20.8431))); }
  const yearEnd = (d) => { const q = new Date(DAY0 + d * 86400000), md = (q.getUTCMonth() + 1) * 100 + q.getUTCDate(); return md >= 1229 || md <= 103; };
  // v296: 郵便局（郵便窓口の時間の目安。日本郵便の岡山の案内による）: 平日 9:00〜17:00。土日・祝日・12/31〜1/3 は休み。
  // 岡山中央郵便局は平日 19:00・土曜 17:00・日祝 12:30 まで、12/31〜1/3 は短い時間。本当はゆうゆう窓口と ATM はもっと長いが、ゲームでは局の時間にまとめる
  function postOpen(s){ return postOpenAt(s, dayIdx(), tod() / 3600); }
  function postNext(s){ const d = dayIdx(), t = tod() / 3600; for(let k = 0; k < 8; k++){ if(k === 0 && t >= 9) continue; if(postOpenAt(s, d + k, 9)) return (k === 0 ? "今日" : k === 1 ? "明日（" + mdTxt(mdOf(d + 1)) + "）" : dateText(d + k)) + " 9:00"; } return ""; }
  function postOpenAt(s, d, t){ const wd = wdOf(d), q = new Date(DAY0 + d * 86400000), md = (q.getUTCMonth() + 1) * 100 + q.getUTCDate(), big = /岡山中央郵便局/.test(s.name), east = /岡山東郵便局/.test(s.name);   /* 岡山東は平日 19 時・土曜 15 時まで（日本郵便の年末年始の案内） */
    if(md >= 1231 || md <= 103) return big && t >= 9 && t < (md === 101 ? 12.5 : 15); const off = wd === 0 || wd === 6 || holName(d); if(east) return !(wd === 0 || holName(d)) && t >= 9 && t < (wd === 6 ? 15 : 19); return big ? t >= 9 && t < (wd === 0 || holName(d) ? 12.5 : wd === 6 ? 17 : 19) : !off && t >= 9 && t < 17; }
  function postDayOff(s){ const d = dayIdx(), wd = wdOf(d), md = mdOf(d); if(/岡山中央郵便局/.test(s.name)) return false; if(/岡山東郵便局/.test(s.name)) return wd === 0 || !!holName(d) || md >= 1231 || md <= 103; return wd === 0 || wd === 6 || !!holName(d) || md >= 1231 || md <= 103; }
  const postHours = (s) => /岡山中央郵便局/.test(s.name) ? "平日 9:00〜19:00、土曜 9:00〜17:00、日曜・祝日（元日を含む）は 9:00〜12:30、12月31日・1月2日・1月3日は 9:00〜15:00。貯金の窓口は平日 9:00〜16:00（12月31日〜1月3日は休み）" : /岡山東郵便局/.test(s.name) ? "平日 9:00〜19:00、土曜 9:00〜15:00。日曜・祝日と 12月31日〜1月3日は休み。貯金の窓口は平日 9:00〜16:00" : "平日 9:00〜17:00。土日祝と 12月31日〜1月3日は休み。貯金の窓口は平日 9:00〜16:00";
  // 貯金・保険の窓口は平日 9:00〜16:00（目安。どの局も土日祝・年末年始は休み）
  function bankDayOff(){ const d = dayIdx(), wd = wdOf(d), md = mdOf(d); return wd === 0 || wd === 6 || !!holName(d) || md >= 1231 || md <= 103; }
  function bankWinOpen(){ const d = dayIdx(), t = tod() / 3600, wd = wdOf(d), md = mdOf(d); return wd !== 0 && wd !== 6 && !holName(d) && !(md >= 1231 || md <= 103) && t >= 9 && t < 16; }
  // v294: 診療所の診療時間（町の内科によくある形の目安。v296 から祝日と 12/29〜1/3 も休み）: 月火水金 9:00〜12:30・15:00〜18:00、木土は午前だけ、日曜休み
  const CL_HOURS = "午前 月〜土 9:00〜12:30、午後 月火水金 15:00〜18:00。日曜・祝日・12月29日〜1月3日は休み";
  function clinicOpen(){ const t = tod() / 3600, d = dayIdx(), wd = wdOf(d); if(wd === 0 || holName(d) || yearEnd(d)) return false; if(t >= 9 && t < 12.5) return true; return wd !== 4 && wd !== 6 && t >= 15 && t < 18; }
  const postOpenAny = () => (SHOPS || []).some(q => q.kind === "post" && postOpen(q));   // v296: 今どこかの郵便の窓口が開いているか
  const boxDay = () => dayIdx() + (tod() >= 17 * 3600 && nengaPost(dayIdx() + 1) && mdOf(dayIdx()) !== NY.s1 ? 1 : 0);   // v296: 入口の横のポストは 17 時すぎなら翌日の扱い
  function shopHours(s){ if(s.kind === "clinic") return CL_HOURS; if(s.kind === "post") return postHours(s); if(s.kind === "eat"){ const h = EAT_HOURS[s.et] || [11, 22]; return h[0] === 0 && h[1] === 24 ? "24 時間" : hhm(h[0]) + "〜" + hhm(h[1]); } return s.kind === "drug" ? "9:00〜22:00" : s.kind === "conv" || sup24(s) ? "24 時間" : "9:00〜21:00"; }
  function shopOpen(s){ if(s.kind === "clinic") return clinicOpen(); if(s.kind === "post") return postOpen(s); if(s.kind === "eat"){ const t = (((S.clock % 86400) + 86400) % 86400) / 3600, h = EAT_HOURS[s.et] || [11, 22]; return t >= h[0] && t < h[1]; }
    if(s.kind === "drug"){ const t = (((S.clock % 86400) + 86400) % 86400) / 3600; return t >= 9 && t < 22; }
    if(s.kind === "conv" || sup24(s)) return true; const t = ((S.clock % 86400) + 86400) % 86400; return t >= SUP_OPEN[0] && t < SUP_OPEN[1]; }

  function enterShop(s){ { const a0 = el("life-ask"); if(a0 && !a0.hidden) return; }
    if(!shopOpen(s) && s.kind === "post" && atBox(s) && P.inv.some(v => v.id === "nenga_w") && nengaPost(boxDay())){ const n0 = (P.inv.find(v => v.id === "nenga_w") || {}).n || 0; const bd = boxDay(); ask(s.name + (postDayOff(s) ? "は今日は" + (holName(dayIdx()) ? holName(dayIdx()) + "で" : (mdOf(dayIdx()) >= 1231 || mdOf(dayIdx()) <= 103) ? "年末年始で" : "") + "お休みです。" : (((S.clock % 86400) + 86400) % 86400 < 9 * 3600 ? "はまだ開いていません。" : "の今日の窓口は終わりました。")) + (bd > dayIdx() ? "\nこのポストの今日の取り集めは 17:00 が最後でした。\n" + mdTxt(mdOf(bd)) + "に出したのと同じ扱いになります。" : "") + "\n目安：" + nengaWhen(mdOf(bd), bd).replace("配達されますが、", "配達されますが、\n") + "。\n書いた年賀状 " + n0 + " 枚を、このポストに出しますか？\n出したあとは取り消せません。", "出す", "やめる", true).then(ok => { if(!ok) return; const b2 = boxDay(); if(!nengaPost(b2) || !P.inv.some(v => v.id === "nenga_w")){ toast("年賀状を出せる期間が終わりました。", 4000); return; } if(nearShop !== s || !atBox(s)){ toast("ポストから離れたので、出しませんでした。", 4000); return; } if(b2 !== bd || shopOpen(s)){ toast("時間が変わったので、もう一度ポストの前で選んでください。", 4000); return; } nengaSend(s.name + "の入口の横のポストに", b2 - dayIdx()); }); return; }
    if(!shopOpen(s)){ const hn = holName(dayIdx()); toast(s.kind === "clinic" ? s.name + (wdOf(dayIdx()) === 0 || hn || yearEnd(dayIdx()) ? "は今日は休診日です" + (!hn && wdOf(dayIdx()) !== 0 && yearEnd(dayIdx()) ? "（年末年始）" : "") : tod() < 9 * 3600 ? "はまだ診療時間前です" : tod() >= 18 * 3600 || (tod() >= 12.5 * 3600 && (wdOf(dayIdx()) === 4 || wdOf(dayIdx()) === 6)) ? "の今日の診療は終わりました" : "は昼休み中です") + (hn ? "（" + hn + "）" : "") + "。" + "診療時間の目安：" + CL_HOURS + "。" : s.kind === "post" ? s.name + (postDayOff(s) ? "は今日は" + (hn ? hn + "で" : (mdOf(dayIdx()) >= 1231 || mdOf(dayIdx()) <= 103) ? "年末年始で" : "") + "お休みです。" : (((S.clock % 86400) + 86400) % 86400 < 9 * 3600 ? "はまだ開いていません。" : "の今日の窓口は終わりました。")) + (postNext(s) ? "次に開くのは" + postNext(s) + " です。" : "") + "窓口の時間の目安：" + postHours(s) + "。" + (s._bp && P.inv.some(v => v.id === "nenga_w") && nengaPost(boxDay()) ? "書いた年賀状は、入口の横のポストに出せます。" : "") + (P.inv.some(v => v.id === "nenga_w") && !nengaPost(boxDay()) && nengaSale(dayIdx()) && mdOf(dayIdx()) < NY.p0 && mdOf(dayIdx()) > 200 ? "書いた年賀状は " + mdTxt(NY.p0) + "から出せます。" : "") : s.name + " は閉まっています（営業時間の目安 " + shopHours(s) + "）。", s.kind === "post" ? 8000 : 5200); return; }
    const door0 = s.kind === "conv" || s.kind === "eat" || s.kind === "drug" || s.kind === "clinic" || s.kind === "post" ? (() => { const p = Walk.life.landing(s.x, s.z); return p ? { x:p.x, y:p.y, z:p.z, yaw:s.yaw } : null; })() : supDoor(s);
    if(!door0) return;
    const pl = s.kind === "eat" ? LifeStore.buildEat(s.et, s.name, { menu:EAT_MENU[s.et], hours:shopHours(s), night:outNight() }) : s.kind === "clinic" ? LifeStore.buildClinic(s.name, { night:outNight(), flu:fluOpen(), hours:"午前 月〜土 9:00〜12:30\n午後 月火水金 15:00〜18:00\n日曜・祝日・年末年始 休診" }) : s.kind === "post" ? LifeStore.buildPost(s.name, { night:outNight(), bank:bankWinOpen(), bankOff:bankDayOff(), hours:/岡山中央郵便局/.test(s.name) ? "平日 9:00〜19:00\n土曜 9:00〜17:00\n日祝 9:00〜12:30\n12/31・1/2・1/3 9:00〜15:00\n貯金 平日 9:00〜16:00\n貯金は 12/31〜1/3 休み" : /岡山東郵便局/.test(s.name) ? "平日 9:00〜19:00\n土曜 9:00〜15:00\n日祝・12/31〜1/3 休み\n貯金 平日 9:00〜16:00" : "平日 9:00〜17:00\n土日祝・12/31〜1/3 休み\n貯金の窓口 平日 9:00〜16:00", nenga:nengaSale(dayIdx()) }) : buildShop(s.kind, s.name); pl.door = door0; pl.shop = s; basket.length = 0; eatOrd = null; clv = null;
    enterPlace(pl); chime(); toast(s.kind === "post" ? s.name + "です。" + (nengaSale(dayIdx()) ? "奥の郵便の窓口で年賀はがきを買えます" + (nengaPost(dayIdx()) ? (mdOf(dayIdx()) > NY.p1 && mdOf(dayIdx()) <= NY.s1 ? "。書いた年賀状は、ふつうのはがきとして出せます。" : "。書いた年賀状も出せます。") : "（年賀状として出せるのは " + mdTxt(NY.p0) + "から）。") : "") + (bankWinOpen() && P.bills && P.bills.length ? "貯金の窓口で、届いた払込票を払えます。" : "") + "左にゆうちょ ATM があります。" : s.kind === "clinic" ? s.name + "です。右の受付で、診察を申し込めます（マイナ保険証が使えます）。" : "いらっしゃいませ。" + s.name + "です。" + (s.kind === "eat" ? "（" + EAT_HOW[s.et] + "）" : ""), s.kind === "clinic" || s.kind === "post" ? 5200 : undefined);
  }

  /* ---------- 店の中（v254: tools/app/lifestore.js。品物を 1 つずつ形で作って並べる） ---------- */
  function buildShop(kind, name){ return LifeStore.build(kind, name, { CATS, putGLB }); }
  let shopGlass = null;
  function labelTex(t){ const c = document.createElement("canvas"); c.width = 512; c.height = 90; const x = c.getContext("2d"); x.fillStyle = "#1f5f9e"; x.fillRect(0, 0, 512, 90); x.fillStyle = "#fff"; x.font = "bold 44px 'Noto Sans JP','Hiragino Sans',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(t).replace(/・コーヒー$/, ""), 256, 47, 490); const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; return tx; }

  /* ---------- 店の中でできること ---------- */
  /* ---------- v258: 交通系 IC カードと運賃 ----------
     出身地のカードをそのまま使う（全国相互利用）。運賃は降りた時に、乗った位置から降りた位置までの線路・道の長さで数える。
     路面電車: 大人 160 円均一（2025 年 10 月 1 日から）。バス: 中心部 160 円・遠くは距離で増える（目安）。
     JR: 幹線の大人普通運賃（JR 西日本 A 表）。新幹線は自由席特急料金を足す（隣の駅は特定特急料金、100 km まで 1,730 円、それより先 2,480 円）。 */
  const CARD_OF = { "東京都":"Suica", "北海道":"Kitaca", "愛知県":"manaca", "福岡県":"nimoca" };
  function cardName(o){ return o === "海外" ? "" : (CARD_OF[o] || "ICOCA"); }
  function icInit(){ if(P.ic === undefined){ const n = cardName(P.origin); P.ic = n ? { n, bal:1000 } : null; } }
  const JR_A = [[3,150],[6,190],[10,200],[15,240],[20,330],[25,420],[30,510],[35,590],[40,680],[45,770],[50,860],[60,990],[70,1170],[80,1340],[90,1520],[100,1690],[120,1980],[140,2310],[160,2640],[180,3080],[200,3410],[220,3740],[240,4070],[260,4510],[280,4840],[300,5170],[320,5500],[340,5720],[360,6050],[380,6380],[400,6600]];
  function jrFare(km){ const k = Math.max(1, Math.ceil(km)); for(const [m, f] of JR_A) if(k <= m) return f; return 6600 + Math.ceil((k - 400) / 20) * 330; }
  function busFare(km){ return km <= 2.5 ? 160 : Math.min(1500, 160 + Math.ceil((km - 2.5) / 0.8) * 20); }   // 目安（中心部 160 円、そこから距離で増える）
  function hsExpress(km, n){ return n <= 1 ? (km < 40 ? 860 : 970) : km <= 100 ? 1730 : 2480; }
  let ride = null;
  function onRide(ev, r){ if(!on || !P || mode === "setup") return; icInit();
    if(ev === "on"){ ride = { kind:r.kind, hs:r.hs, arc:r.arc, idx:r.idx, stop:r.stop, label:r.label, dest:r.dest, n:0, last:r.stop };
      if(r.kind === "bus") toast((P.ic ? P.ic.n + " をタッチしました（降りる時に運賃を払います）" : "整理券を取りました（降りる時に現金で払います）") + "。" + (r.dest ? r.dest + "行き。" : ""), 3200);
      else if(r.kind === "jr") toast((P.ic ? P.ic.n + " で乗りました" : "切符で乗りました") + (r.hs ? "（新幹線は降りる時に自由席特急料金も払います）" : "") + "。", 3200);
      return; }
    if(ev === "taxi"){ const f = Math.round(r.fare || 0); if(f <= 0) return; let cash = Math.min(P.money, f); P.money -= cash; let rest = f - cash, ic = 0;
      if(rest > 0 && P.ic){ ic = Math.min(P.ic.bal, rest); P.ic.bal -= ic; rest -= ic; }
      const what = (r.stop ? r.stop + "まで" : "タクシー"); if(cash + ic > 0) logMoney("タクシー", -(cash + ic), what + (ic ? "（一部 " + P.ic.n + "）" : "") + (rest ? "・代金 " + yen(f) + " のうち" : ""));
      if(rest > 0){ owe(rest, "タクシー " + what); toast("タクシー代 " + yen(f) + " のうち " + yen(rest) + " が足りず、未払いです。ATM でおろすと払います。", 6000); }
      hudTick(true); save("taxi"); return; }
    if(ev !== "off" || !ride) return;
    const R = ride; ride = null; const km = Math.abs((r.arc || 0) - (R.arc || 0)) / 1000;
    if(km < 0.05 && r.stop === R.stop){ toast("乗ってすぐ降りたので、運賃はかかりませんでした。", 2600); return; }
    let fare = 0, what = "";
    if(R.kind === "tram"){ fare = 160; what = "路面電車"; }
    else if(R.kind === "bus"){ fare = busFare(km); what = "バス"; }
    else if(R.kind === "jr"){ fare = jrFare(km); what = "JR"; if(R.hs){ const n = Math.max(1, stopsBetween(R, r)); fare += hsExpress(km, n); what = "新幹線（自由席）"; } }
    else return;
    payFare(fare, what + " " + (R.stop || "") + "→" + (r.stop || ""), km); }
  function stopsBetween(a, b){ return Math.max(1, Math.abs((b.idx | 0) - (a.idx | 0))); }   // いくつ先の駅で降りたか（新幹線の隣の駅は特定特急料金）
  // v262: 請求額・払った額・足りない額を分ける。足りない分は「未払い」として残し（払ったように見せない）、次にお金が入った時に払う
  function payFare(fare, note, km){ const ic = P.ic; let fromIc = 0, cash = 0;
    if(ic){ fromIc = Math.min(ic.bal, fare); ic.bal -= fromIc; }
    const want = fare - fromIc; if(want > 0){ cash = Math.min(P.money, want); P.money -= cash; }
    const short = fare - fromIc - cash, paid = fromIc + cash, what = note + "（" + km.toFixed(1) + " km）";
    if(paid > 0) logMoney(ic && fromIc ? ic.n + (cash ? "・現金" : "") : "現金", -paid, what + (short ? "・運賃 " + yen(fare) + " のうち" : ""));
    if(short > 0){ owe(short, what); toast("運賃 " + yen(fare) + " のうち " + yen(paid) + " だけ払えました（" + (fromIc ? ic.n + " " + yen(fromIc) : "") + (fromIc && cash ? "・" : "") + (cash ? "現金 " + yen(cash) : "") + "）。足りない " + yen(short) + " は未払いです。ATM でおろすかチャージすると払います。", 6500); }
    else toast((ic && fromIc ? "ピッ " + ic.n + " " : "") + "運賃 " + yen(fare) + (cash > 0 ? (fromIc ? "（" + ic.n + " " + yen(fromIc) + "・足りない " + yen(cash) + " は現金）" : "（現金）") : "") + (ic ? "・残高 " + yen(ic.bal) : "") + "。" + (ic && ic.bal < 300 ? " コンビニのレジでチャージできます。" : ""), 4200);
    hudTick(true); save("fare"); }
  function owe(a, what){ P.owe = (P.owe || 0) + a; logMoney("未払い", 0, what + "：" + yen(a) + " が未払い"); }
  function settleOwe(){ if(!(P.owe > 0)) return; let a = P.owe, cash = Math.min(P.money, a); P.money -= cash; a -= cash; let ic = 0; if(a > 0 && P.ic){ ic = Math.min(P.ic.bal, a); P.ic.bal -= ic; a -= ic; }
    const paid = cash + ic; if(paid > 0){ P.owe = a; logMoney("未払いの支払い", -paid, "前の運賃・料金の未払い分" + (a ? "（あと " + yen(a) + "）" : "")); toast("未払いだった " + yen(paid) + " を払いました" + (a ? "（あと " + yen(a) + "）" : "") + "。", 4200); hudTick(true); } }
  function icCharge(v){ const ic = P.ic; if(!ic) return; if(P.money < v){ toast("財布のお金が足りません。"); return; } if(ic.bal + v > 20000){ toast("チャージは残高 20,000 円までです。"); return; }
    P.money -= v; ic.bal += v; logMoney(place ? place.name : "コンビニ", -v, ic.n + " にチャージ（残高 " + yen(ic.bal) + "）"); toast(ic.n + " に " + yen(v) + " チャージしました。残高 " + yen(ic.bal) + "。"); hudTick(true); setTimeout(() => { settleOwe(); save("charge"); }, 1500); }

  /* ---------- v259: 出かける場所（入場料・営業時間）、気分、思い出 ----------
     岡山後楽園: 大人 500 円、3/20〜9/30 は 7:30〜18:00・10/1〜3/19 は 8:00〜17:00（入園は閉園 15 分前まで、おかやま観光ネット）。
     岡山城（天守）: 大人 400 円、9:00〜17:30（入場は 17:00 まで）。
     イオンモール岡山: 専門店 10:00〜21:00、レストラン 11:00〜22:00（ウォーカープラス、2026 年 4 月時点）。食事・服の値段は目安。 */
  const SPOT_DEF = [
    { id:"korakuen", poi:"後楽園", name:"岡山後楽園", r:230, fee:500, kind:"garden",
      hours:(md) => md >= 320 && md <= 930 ? [7.5, 18] : [8, 17], last:0.25,
      say:"日本三名園の一つ。沢の池のまわりを歩き、唯心山に登ると庭全体が見渡せます。" },
    { id:"castle", poi:"岡山城", name:"岡山城（天守）", r:60, fee:400, kind:"castle",
      hours:() => [9, 17.5], last:0.5,
      say:"黒い外壁から「烏城」と呼ばれる城です。天守の展示を見て、最上階から後楽園と旭川を見下ろしました。" },
    { id:"aeon", poi:"イオンモール岡山", name:"イオンモール岡山", r:110, fee:0, kind:"mall",
      hours:() => [10, 22], last:0, say:"" },
    { id:"jinja", poi:"岡山神社", name:"岡山神社", r:28, fee:0, kind:"shrine", hours:() => [0, 24], last:0, say:"" } ];
  const MEALS = [ { id:"udon", n:"かけうどん・天ぷら", p:690, fill:40 }, { id:"teishoku", n:"日替わり定食", p:1080, fill:60 },
    { id:"curry", n:"カツカレー", p:1180, fill:65 }, { id:"demikatsu", n:"デミカツ丼（岡山名物）", p:1250, fill:65 }, { id:"parfait", n:"白桃パフェ", p:1380, fill:20, mood:15 }, { id:"coffee", n:"ブレンドコーヒー", p:400, fill:2, mood:5, cafe:true } ];
  const CLOTHES = [ { id:"casual", n:"普段着（シャツとパンツ）", p:6990 }, { id:"suit", n:"スーツ一式", p:29800 }, { id:"work", n:"作業着の上下", p:5980 } ];
  let SPOTS = null, nearSpot = null;
  function spotsFrom(poi){ const L = []; if(!poi) return L;
    for(const d of SPOT_DEF){ const p = poi.p.find(q => q[0] === d.poi); if(p) L.push(Object.assign({ x:p[2], z:p[3] }, d)); } return L; }
  function spotScan(){ nearSpot = null; const w = Walk.where; if(!w || !SPOTS || Walk.life.busy) return;
    nearSpot = chikaNear(); if(nearSpot || Chika.below(w.x, w.z, Walk.life.y)) return;   // v382: 駅前の地下に居る時は、地下にある物だけ
    if(!shrineG && shrineTry++ % 40 === 7) shrineMark();   // v283: 町の形が読めてから鳥居を立てる
    if(!postBoxDone && postBoxTry++ % 10 === 3) postBoxMark();   // v296: 郵便入口の横のポスト
    for(const s of SPOTS){ if(Math.hypot(s.x - w.x, s.z - w.z) < s.r){ nearSpot = s; return; } } }
  function mdOf(day){ const q = dateOf(day); return q.m * 100 + q.d; }
  function spotOpen(s){ const day = P.day + Math.floor(S.clock / 86400), t = (((S.clock % 86400) + 86400) % 86400) / 3600, h = s.hours(mdOf(day)); return t >= h[0] && t < h[1] - (s.last || 0); }
  function hoursText(s){ const h = s.hours(mdOf(P.day + Math.floor(S.clock / 86400))); const f = (v) => Math.floor(v) + ":" + String(Math.round((v % 1) * 60)).padStart(2, "0"); return f(h[0]) + "〜" + f(h[1]); }
  function memAdd(n, note, day){ P.mem = P.mem || []; P.mem.push({ d:day != null ? day : P.day + Math.floor(S.clock / 86400), t:day != null ? 9 * 3600 : Math.round(((S.clock % 86400) + 86400) % 86400), n, x:note || "" }); if(P.mem.length > 200) P.mem.splice(0, P.mem.length - 200); }
  function moodAdd(v){ statInit(); P.st.mood = Math.max(0, Math.min(100, (P.st.mood ?? 70) + v)); }
  function spotGo(s){
    if(s.kind === "mall") return enterMall(s);
    if(s.kind === "chika"){ toast("階段かエスカレーターを、そのまま歩いて下りられます。", 3600); return; }
    if(s.kind === "ckjob"){ if(!registerJob({ kind:s.at, name:s.name, x:s.x, z:s.z })) toast("今日はここでの仕事・面接はありません。"); return; }
    if(s.kind === "shrine") return shrinePanel(s);
    if(!spotOpen(s)){ toast(s.name + " は今は入れません（今日は " + hoursText(s) + "）。", 4200); return; }
    const day = P.day + Math.floor(S.clock / 86400); P.vis = P.vis || {};
    if(P.vis[s.id] === day){ toast("今日はもう " + s.name + " に入りました。またいつでも来られます。", 3600); return; }
    ask(s.name + " に入りますか？ 入場料 大人 " + yen(s.fee) + "（" + (P.ic ? P.ic.n + " か現金" : "現金") + "）。今日は " + hoursText(s) + "。", "入る", "やめる").then(ok => { if(!ok) return;
      if(P.money < s.fee && !(P.ic && P.ic.bal >= s.fee)){ toast("お金が足りません。", 3000); return; }
      if(P.money >= s.fee) P.money -= s.fee; else P.ic.bal -= s.fee;
      logMoney(s.name, -s.fee, "入場料"); P.vis[s.id] = day; const first = !(P.mem || []).some(m => m.n === s.name);
      memAdd(s.name, first ? "はじめて来た" : ""); moodAdd(first ? 30 : 18); statAdd2(-1, -4); xpAdd(first ? 60 : 15, s.name);
      chime(); toast((first ? "はじめての " + s.name + "。" : s.name + "。") + s.say + "（気分が上がりました）", 6500); hudTick(true); save("spot"); }); }
  /* v260: モールの中を歩く（lifestore.js の buildMall）。入口は今いる所。出ると同じ所に戻る */
  function mallHour(){ return (((S.clock % 86400) + 86400) % 86400) / 3600; }
  function enterMall(s){ const t = mallHour(); if(t < 10 || t >= 22){ toast(s.name + " は閉まっています（専門店 10:00〜21:00、レストラン 11:00〜22:00）。", 4200); return; }
    const w = Walk.where; if(!w || place) return; fade(true, "");
    // v265: 1 階の建物の殻（光を焼き込んだ形）を読んでから作る。読めなければ今まで通りの形
    bakedLoad("mall1f").then(r => { if(place){ fade(false); return; }
    const pl = LifeStore.buildMall(s.name, { CATS, putGLB, xmas:inMd(mdNow(), 1201, 1225), shell:r ? r.src.clone(true) : null }); pl.door = { x:w.x, y:Walk.life.y, z:w.z, yaw:Walk.life.yaw - Math.PI }; pl.shop = null; pl.spot = s;
    mallLanes(pl);
    enterPlace(pl); setTimeout(() => fade(false), 200); chime(); const first = !(P.mem || []).some(m => m.n === s.name); if(first){ memAdd(s.name, "はじめて来た"); moodAdd(8); xpAdd(50, s.name); }
    toast("ようこそ " + s.name + " へ。両側にお店、奥のエスカレーターで 4 階のフードコートへ行けます。", 4200); }); }
  /* ---------- v265: Blender で作って光を焼き込んだ場所（食品売り場・マンションの共用部。前は駅の地下街もここだったが、v382 から街の中にある） ---------- */
  const BAKED = new Map();
  const BAKED_DEF = { chika:{ name:"岡山駅地下街", say:"岡山一番街です。岡山駅前の地下に、69 の店が並んでいます。お店は見るだけです。", first:"はじめて歩いた" },
    sanste:{ name:"さんすて岡山", say:"さんすて岡山の地下 1 階です。奥に地下改札口があります。", first:"はじめて来た" },
    foodmkt:{ name:"イオンスタイル 食品売り場", say:"イオンモール岡山（試し）1 階の食品売り場です。売り場の前で F を押すと品物を選べて、右のレジで払います。", first:"はじめて来た", down:"食品売り場へ…" } };
  function bakedLoad(id){ if(BAKED.has(id)) return BAKED.get(id);
    const lm = new Promise(res => new THREE.TextureLoader().load("data/life/" + id + "_lm.jpg", t => { t.flipY = false; t.encoding = THREE.LinearEncoding; res(t); }, undefined, () => res(null)));
    const pr = Promise.all([fetch("data/life/" + id + ".json").then(r => { if(!r.ok) throw new Error(r.status); return r.json(); }), lm])
      .then(([J, lmT]) => glb(id, { baked:true, lm:lmT, lmi:Math.pow(J.lms || 2, 1 / 2.2), nolm:J.nolm || 1 }).then(src => src ? { J, src } : null))
      .catch(e => { console.warn("baked", id, e); return null; }).then(r => { if(!r) BAKED.delete(id); return r; });
    BAKED.set(id, pr); return pr; }
  function bakedPlace(id, r){ const J = r.J, D = BAKED_DEF[id] || { name:id }, g = new THREE.Group(); g.name = "lifeBaked_" + id; g.add(r.src.clone(true));
    const acts = (J.acts || [{ k:"out", lab:"地上へ出る", x:J.out[0], z:J.out[1], r:1.8 }]).map((a, i) => Object.assign({}, a, a.k === "go" || a.k === "info" ? { cat:String(i) } : {}));
    const pl = { kind:id, baked:true, name:D.name, g, col:J.col.map(c => ({ x0:c[0], x1:c[1], z0:c[2], z1:c[3] })), acts, staff:[], b:{ x0:J.b[0], x1:J.b[1], z0:J.b[2], z1:J.b[3] },
      start:{ x:J.start[0], z:J.start[1], yaw:J.start[2], pitch:-0.04 }, count:0, lanes:J.lanes || [], nWalk:J.nWalk || 14, outLab:J.outLab || (acts.find(a => a.k === "out") || {}).lab || "外に出る" };
    walkersInit(pl); return pl; }
  function bakedFirst(id){ const D = BAKED_DEF[id] || { name:id }; if(!(P.mem || []).some(m => m.n === D.name)){ memAdd(D.name, D.first || "はじめて来た"); moodAdd(5); xpAdd(40, D.name); } toast(D.say || D.name, 4200); }
  /* v287: マンションの共用部。道の扉 → エントランス（風除室・オートロック・郵便受け・宅配ボックス）→ エレベーター → 住む階の廊下 → 部屋の扉。
     形は Blender で焼いた data/life/m_lobby_s|l・m_corr_s|l。エレベーターの扉・自動ドア・階の表示・部屋番号の札はここで作って動かす。
     かごの中は乗り場の扉の奥にあり、かごに乗ったまま場所を入れかえる（降りる階の乗り場が扉の向こうに見える） */
  function mansionOf(H0){ if(!H0 || HOME_EXT[H0.id] || !/^(man|big|tower)$/.test(H0.room || "")) return null;
    const m = /の\s*(\d+)\s*階/.exec(H0.kind || ""), fl = m ? +m[1] : 5, lux = /新築|タワー/.test(H0.kind || "") || H0.room === "tower";
    return { lux, fl, top:Math.max(fl, +((/(\d+)\s*階建て/.exec(H0.kind || "") || [])[1]) || fl), unit:fl * 100 + 5, name:lux ? "グランフォルム岡山" : "ハイツ 晴れの国" }; }
  const MZ = { ev:null };
  function ledTex(){ const c = document.createElement("canvas"); c.width = 256; c.height = 96; const t = new THREE.CanvasTexture(c); if(THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; t.userData = { c, last:"" }; return t; }
  function ledDraw(t, s){ if(t.userData.last === s) return; t.userData.last = s; const c = t.userData.c, x = c.getContext("2d"); x.fillStyle = "#0b0b0c"; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = "#ff9a2e"; x.shadowColor = "#ff7a10"; x.shadowBlur = 10; x.font = "bold 64px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(s, c.width / 2, c.height / 2 + 3); t.needsUpdate = true; }
  function plateTex(n, lux){ const c = document.createElement("canvas"); c.width = 128; c.height = 64; const x = c.getContext("2d"); x.fillStyle = lux ? "#c9b48a" : "#eceae4"; x.fillRect(0, 0, 128, 64); x.strokeStyle = lux ? "#8a744c" : "#9a9890"; x.lineWidth = 4; x.strokeRect(2, 2, 124, 60);
    x.fillStyle = lux ? "#2a2218" : "#222"; x.font = "bold 36px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(n), 64, 34); const t = new THREE.CanvasTexture(c); if(THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; return t; }
  function mzParts(pl, J, M){ const g = pl.g, E = J.ev, B = (w, h, d, color, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial(Object.assign({ color }, o || {}))); g.add(m); return m; };
    pl.mz = J.corr ? "corr" : "lobby"; pl.M = M; pl.fl = J.corr ? M.fl : 1;
    // エレベーターの扉（まん中から左右に開く）。閉まっている間は当たり
    const dw = E.dw, dh = E.dh, hz = E.z + E.f * 0.035, L = B(dw / 2 + 0.01, dh, 0.03, 0xaeb2b6), R = B(dw / 2 + 0.01, dh, 0.03, 0xa9adb1);
    for(const p of [L, R]){ const e = B(0.012, dh, 0.034, 0x6f7377); e.position.set(0, 0, 0); g.remove(e); p.add(e); e.position.x = (p === L ? 1 : -1) * (dw / 4); }
    L.position.set(E.x - dw / 4, dh / 2, hz); R.position.set(E.x + dw / 4, dh / 2, hz);
    const dcol = { x0:E.x - dw / 2, x1:E.x + dw / 2, z0:Math.min(E.z, E.z + E.f * 0.12), z1:Math.max(E.z, E.z + E.f * 0.12), off:false }; pl.col.push(dcol);
    const hl = ledTex(), cl = ledTex(), pm = (t, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map:t, toneMapped:false })); g.add(m); return m; };
    const hi = pm(hl, 0.42, 0.16); hi.position.set(E.ind[0], E.ind[1], E.ind[2] + E.f * 0.01); if(E.f < 0) hi.rotation.y = Math.PI;
    const ci = pm(cl, 0.3, 0.1); ci.position.set(E.cind[0], E.cind[1], E.cind[2] - E.f * 0.01); if(E.f > 0) ci.rotation.y = Math.PI;
    pl.ev = { E, L, R, o:0, want:0, wait:0, idle:0, col:dcol, hl, cl, ride:null }; ledDraw(hl, String(pl.fl)); ledDraw(cl, String(pl.fl));
    // かごの中の「行き先の階」
    const cin = E.in; pl.acts.push({ k:"ride", lab:J.corr ? "1 階のボタンを押す" : M.fl + " 階のボタンを押す", x:cin[0], z:cin[1], r:0.75 });
    if(J.autodoor){ const A = J.autodoor, w = A.w, h = A.h, mk = () => { const p = B(w, h, 0.02, 0xc4d6de, { transparent:true, opacity:0.3, depthWrite:false }); const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.04), new THREE.MeshBasicMaterial({ color:0xb7babd })); p.add(fr); p.userData.fr = fr; return p; };
      const a = mk(), b = mk(); a.userData.fr.position.x = w / 2 - 0.025; b.userData.fr.position.x = -w / 2 + 0.025; a.position.set(-w / 2, h / 2, A.z); b.position.set(w / 2, h / 2, A.z);
      const ac = { x0:-w, x1:w, z0:A.z - 0.08, z1:A.z + 0.08, off:false }; pl.col.push(ac); pl.ad = { A, a, b, o:0, want:0, col:ac, open:0 }; }
    if(J.plates) for(const p of J.plates){ const n = M.fl * 100 + 5 + p[3] * 2, m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), new THREE.MeshBasicMaterial({ map:plateTex(n, M.lux) })); m.position.set(p[0], p[1], p[2] + 0.006); g.add(m); }
    if(J.staff) pl.staff = J.staff.map((s, i) => ({ x:s[0], z:s[1], yaw:s[2], seed:3100 + i, sex:"f" }));
    g.traverse(o => { if(o.isMesh) o.userData.out = false; }); }
  function evDing(){ try { if(typeof Prefs !== "undefined" && !Prefs.soundOn) return; audioC = audioC || new (window.AudioContext || window.webkitAudioContext)(); const t = audioC.currentTime, o = audioC.createOscillator(), g = audioC.createGain(); o.type = "sine"; o.frequency.value = 1046;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.4); o.connect(g); g.connect(VOL.out(audioC)); o.start(t); o.stop(t + 1.5); } catch(e){} }
  function mzLoad(H0, zone){ const M = mansionOf(H0); return bakedLoad("m_" + zone + (M.lux ? "_l" : "_s")).then(r => r ? { r, M } : null); }
  function mzBuild(zone, r, M){ const id = "m_" + zone + (M.lux ? "_l" : "_s"), pl = bakedPlace(id, r); pl.kind = "m" + zone; pl.name = zone === "lobby" ? M.name : M.name + " " + M.fl + " 階"; mzParts(pl, r.J, M); return pl; }
  function mzSwap(){ const pl0 = place; if(!pl0) return; if(staffC) staffC.commit(0); if(walkC) walkC.commit(0); if(pl0.g.parent) pl0.g.parent.remove(pl0.g); place = null; }
  function lobbyReal(){ return { x:door.x, z:door.z, y:door.y + 0.04, yaw:door.yaw + Math.PI }; }   // 床を道の面より少し上に（重なってちらつかないように）
  function corrReal(H0){ const rp = homeReal(H0); return rp ? { x:rp.x, z:rp.z, y:rp.y, yaw:rp.yaw } : { x:door.x, z:door.z, y:door.y + 12, yaw:door.yaw + Math.PI }; }
  // 道の扉からエントランスへ
  function enterLobby(){ const H0 = homeOf(P.home); if(place) return; fade(true, "エントランスへ…");
    mzLoad(H0, "lobby").then(x => { if(!x || place){ fade(false); if(!x) enterHome(false, true); return; } const pl = mzBuild("lobby", x.r, x.M); pl.door = door; pl.real = lobbyReal();
      enterPlace(pl); setTimeout(() => fade(false), 250);
      if(!(P.mem || []).some(m => m.n === x.M.name)){ memAdd(x.M.name, "はじめてエントランスに入った"); }
      toast(x.M.name + "のエントランスです。左の操作盤で鍵をかざすと、奥の自動ドアが開きます。", 4800); }).catch(e=>{console.warn("life lobby",e);fade(false);toast("エントランスを読み込めませんでした。");}); }
  // 部屋から廊下へ（扉の前に出て、エレベーターの方を向く）
  function homeToCorr(){ const H0 = homeOf(P.home); fade(true, "");
    mzLoad(H0, "corr").then(x => { if(!x){ fade(false); return leaveHome(true); } const pl = mzBuild("corr", x.r, x.M), rp = corrReal(H0); mzSwap(); pl.real = rp; pl.door = Object.assign({}, rp, { y:door.y }); pl.streetDoor = door;
      enterPlace(pl, { x:0, z:0.75, yaw:-Math.PI / 2, pitch:-0.04 }); setTimeout(() => fade(false), 200); trashOut(); }).catch(e=>{console.warn("life corridor",e);fade(false);toast("廊下を読み込めませんでした。");}); }
  function mzAct(kk){ const pl = place, M = pl.M, t = tod() / 3600, ev = pl.ev;
    if(kk === "out"){ if(pl.mz === "lobby"){ leavePlace(); return; } return; }
    if(kk === "lock"){ if(pl.ad.want){ toast("自動ドアは開いています。"); return; } beep(); pl.ad.want = 1; pl.ad.hold = 6; toast("ピッ。鍵をかざしました。自動ドアが開きます。", 2600); return; }
    if(kk === "mail"){ const L = ["郵便受けに、ピザ屋のチラシが 1 枚入っていました。", "電気の検針票が入っていました。今月は先月より少し多めです。", "何も入っていません。", "不動産のチラシと、新しくできた歯医者さんのお知らせが入っていました。", "岡山市からのお知らせ（ごみの分け方）が入っていました。", "何も入っていません。"];
      toast(M.unit + " 号室の郵便受け: " + L[(dayIdx() + Math.floor(t / 6)) % L.length], 4200); return; }
    if(kk === "dbox"){ toast("宅配ボックス: " + M.unit + " 号室あての荷物はありません。家具の通販の品物は、部屋まで届けてもらえます。", 4200); return; }
    if(kk === "board"){ toast("掲示板: ごみは月・木の朝 8:30 まで。消防設備の点検は 1 月 18 日。夜 10 時以降は静かに。", 4800); return; }
    if(kk === "office"){ const wd = wdOf(dayIdx()); toast(wd >= 1 && wd <= 5 && t >= 9 && t < 17 ? "管理人さん「こんにちは。何かあったら声をかけてくださいね」" : "管理事務室は閉まっています（平日 9:00〜17:00）。", 3800); return; }
    if(kk === "concierge"){ toast(t >= 9 && t < 19 ? "コンシェルジュ「おかえりなさいませ。クリーニングや荷物のお預かりも承ります」" : "コンシェルジュの受付は 9:00〜19:00 です。", 4200); return; }
    if(kk === "stairs"){ toast("非常階段です。ふだんはエレベーターを使いましょう。", 3000); return; }
    if(kk === "neighbor"){ toast("となりの部屋です。表札は出ていません。", 2600); return; }
    if(kk === "view"){ toast("外廊下から、岡山の町が見えます。ここは " + M.fl + " 階です。", 3200); return; }
    if(kk === "enter"){ fade(true, ""); mzSwap(); enterHome(false, true); return; }
    if(kk === "call"){ if(ev.ride) return; if(ev.want){ toast("エレベーターは来ています。"); return; } ev.wait = 1.6; ledDraw(ev.hl, "▼"); toast("エレベーターを呼びました。", 1600); return; }
    if(kk === "ride"){ if(ev.ride) return; ev.want = 0; ev.ride = { t:0, from:pl.fl, to:pl.mz === "lobby" ? M.fl : 1, go:false }; const zone = pl.mz === "lobby" ? "corr" : "lobby"; ev.ride.next = mzLoad(homeOf(P.home), zone); beep(); return; }
  }
  function beep(){ try { if(typeof Prefs !== "undefined" && !Prefs.soundOn) return; audioC = audioC || new (window.AudioContext || window.webkitAudioContext)(); const t = audioC.currentTime, o = audioC.createOscillator(), g = audioC.createGain(); o.type = "square"; o.frequency.value = 2000;
      g.gain.setValueAtTime(0.03, t); g.gain.setValueAtTime(0, t + 0.12); o.connect(g); g.connect(VOL.out(audioC)); o.start(t); o.stop(t + 0.15); } catch(e){} }
  // 毎こま: 扉の開け閉め・自動ドア・乗ってからの移動
  function mzTick(dt){ const pl = place; if(!pl || !pl.mz) return; const ev = pl.ev, E = ev.E;
    const inCar = Math.abs(IN.x - E.in[0]) < 0.9 && (E.f > 0 ? IN.z < E.z - 0.05 : IN.z > E.z + 0.05);
    if(ev.wait > 0){ ev.wait -= dt; if(ev.wait <= 0){ ev.want = 1; ev.idle = 0; evDing(); ledDraw(ev.hl, String(pl.fl)); } }
    if(ev.want && !ev.ride){ const near = Math.abs(IN.x - E.x) < 1.2 && Math.abs(IN.z - E.z) < 1.6; ev.idle = near ? 0 : ev.idle + dt; if(ev.idle > 7) ev.want = 0; }
    ev.o += Math.max(-dt * 1.4, Math.min(dt * 1.4, ev.want - ev.o)); const w = E.dw / 4 + ev.o * (E.dw / 2 - 0.02);
    ev.L.position.x = E.x - w; ev.R.position.x = E.x + w; ev.col.off = ev.o > 0.85;
    if(ev.ride){ const R = ev.ride; if(!inCar && !R.go){ ev.ride = null; ev.want = 1; return; }
      if(ev.o < 0.01){ R.t += dt; const n = Math.abs(R.to - R.from), T = Math.min(9, 2.4 + n * 0.3), p = Math.min(1, R.t / T), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, f = Math.round(R.from + (R.to - R.from) * e);
        ledDraw(ev.cl, (R.to > R.from ? "▲" : "▼") + f); IN.pitch += Math.sin(R.t * 40) * 0.0006;
        if(p >= 1 && !R.go){ R.go = true; const zone = pl.mz === "lobby" ? "corr" : "lobby";
          R.next.then(x => { if(!x || place !== pl){ ev.ride = null; ev.want = 1; return; } const lx = IN.x - E.in[0], lz = IN.z - E.in[1], yaw = IN.yaw, H0 = homeOf(P.home);
            mzSwap(); const np = mzBuild(zone, x.r, x.M); if(zone === "lobby"){ np.door = door; np.real = lobbyReal(); } else { const rp = corrReal(H0); np.real = rp; np.door = Object.assign({}, rp, { y:door.y }); }
            const E2 = np.ev.E; enterPlace(np, { x:E2.in[0] + lx, z:E2.in[1] + lz, yaw, pitch:IN.pitch }); np.ev.o = 0; np.ev.wait = 0.5; ledDraw(np.ev.cl, String(np.fl));
            if(zone === "corr" && !(P.mem || []).some(m => m.n === x.M.name + " " + x.M.fl + " 階")) memAdd(x.M.name + " " + x.M.fl + " 階", "エレベーターで上がった"); }); } } }
    if(pl.ad){ const A = pl.ad, z = IN.z; if(A.want && A.hold > 0) A.hold -= dt;
      const inside = z < A.A.z - 0.2, near = Math.abs(z - A.A.z) < 1.6 && Math.abs(IN.x) < 1.6; if(inside && near) { A.want = 1; A.hold = Math.max(A.hold || 0, 2); }
      if(A.want && (A.hold || 0) <= 0 && !(near && inside) && Math.abs(z - A.A.z) > 0.6) A.want = 0;
      A.o += Math.max(-dt * 1.6, Math.min(dt * 1.6, A.want - A.o)); const w = A.A.w; A.a.position.x = -w / 2 - A.o * (w - 0.05); A.b.position.x = w / 2 + A.o * (w - 0.05); A.col.off = A.o > 0.85; } }
  function enterBaked(id, s){ const w = Walk.where; if(!w || place) return; fade(true, (BAKED_DEF[id] || {}).down || "…");
    bakedLoad(id).then(r => { if(!r){ fade(false); toast("読み込めませんでした。"); return; } if(place){ fade(false); return; }
      const pl = bakedPlace(id, r); pl.door = { x:s.x, y:Walk.life.y, z:s.z, yaw:s.yaw - Math.PI }; pl.shop = null; pl.spot = s;
      enterPlace(pl); setTimeout(() => fade(false), 250); chime(); bakedFirst(id); }); }
  // 中の場所から中の場所へ（地下街 ⇔ さんすて）。出口（door）はそのまま
  function bakedGo(a){ const pl0 = place; if(!pl0 || !a || !a.to) return;
    if(a.to === "mall1") return mallBack();
    fade(true, a.say || "移動中…");
    bakedLoad(a.to).then(r => { if(!r || place !== pl0){ fade(false); if(!r) toast("読み込めませんでした。"); return; }
      const pl = bakedPlace(a.to, r); pl.door = pl0.door; pl.shop = null; pl.spot = pl0.spot; if(walkC) walkC.commit(0); if(pl0.g.parent) pl0.g.parent.remove(pl0.g);
      const at = a.at ? { x:a.at[0], z:a.at[1], yaw:a.at[2], pitch:-0.04 } : null; enterPlace(pl, at); setTimeout(() => fade(false), 250); chime(); bakedFirst(a.to); }); }
  /* v382: 駅前の地下は、街の中に本物の場所としてある（chikagai.js の Chika）。前は、にせの下り口で F を押して別の場所へ飛んでいた。
     ここでは、名所の一覧に入れる点（まん中の階段の上り口）と、地下の中で F で使える物（スタッフ入口、イオンモールへの通路の先）だけを持つ */
  function chikaSpotAdd(){ if(!SPOTS || Chika.OFF || SPOTS.some(q => q.id === "chika")) return; const s = Chika.ST.find(q => q.n === "28"); if(!s) return; const p = Chika.toW(s.x + s.dx * (s.L + 1.4), s.z + s.dz * (s.L + 1.4)), y = Car.hAt(p[0], p[1]);
    SPOTS.push({ id:"chika", poi:"", name:"岡山駅地下街", r:0, fee:0, kind:"chika", hours:() => [0, 24], last:0, say:"", x:p[0], z:p[1], y, yaw:0 }); }
  function chikaNear(){ const w = Walk.where, y = Walk.life.y; if(!w || !Chika.below(w.x, w.z, y) || y > Chika.FY + 0.5) return null; const [X, Z] = Chika.toL(w.x, w.z);
    if(P && !place){ if(!chikaNear.a){ chikaNear.a = 1; if(!visited("岡山駅地下街")) bakedFirst("chika"); } if(!chikaNear.b && Chika.inHall(X, Z)){ chikaNear.b = 1; if(!visited("さんすて岡山")) bakedFirst("sanste"); } }
    for(const a of Chika.D.acts){ if(Math.hypot(a.x - X, a.z - Z) > a.r) continue;
      if(a.k === "aeon"){ const m = (SPOTS || []).find(q => q.id === "aeon"); if(m) return m; continue; }
      const W = P && P.work, iv = W && W.iv && W.iv.shop.kind === a.k, jb = W && W.job && W.job.shop.kind === a.k; if(iv || jb) return { kind:"ckjob", at:a.k, name:JOB_AT[a.k].n, x:w.x, z:w.z, lab:iv ? "スタッフ入口（面接を受ける）" : "スタッフ入口（タイムカードを押す）" }; }
    return null; }
  // v265: モール 1 階の通路を歩く人（吹き抜けの円いベンチと柱・植木をよける線）
  function mallLanes(pl){ if(pl.floor !== 1) return; pl.lanes = [-3.8, -3.0, 3.0, 3.8].map(x => [x, -3.5, x, -86]); pl.nWalk = 14; walkersInit(pl); }
  /* v264: モールの階を移る（1 階 ⇔ 4 階）。どちらも同じ入口（door）につながっていて、1 階から外へ出る */
  let tray = null, trayBack = false;
  function mallFloor(n){ const pl0 = place; if(!pl0 || pl0.kind !== "mall" || pl0.floor === n) return;
    if(n === 1 && tray){ toast(tray.pick ? "受け取った料理を席で食べてから降りましょう。" : "注文した料理がまだです。ベルが鳴ったら受け取って、席で食べてから降りましょう。", 4200); return; }
    fade(true, n === 4 ? "エスカレーターで 4 階へ…" : "エスカレーターで 1 階へ…");
    const shP = bakedLoad(n === 1 ? "mall1f" : "mall4f");
    shP.then(r => { let pl; const sh = r ? r.src.clone(true) : null; try { pl = LifeStore.buildMall(pl0.name, { CATS, putGLB, xmas:inMd(mdNow(), 1201, 1225), shell:n === 1 ? sh : null, shell4:n === 4 ? sh : null }, n); } catch(e){ console.warn("mall floor", e); fade(false); toast("この階を作れませんでした。"); return; }
      pl.door = pl0.door; pl.shop = null; pl.spot = pl0.spot; if(staffC) staffC.commit(0); if(walkC) walkC.commit(0); if(pl0.g.parent) pl0.g.parent.remove(pl0.g); trayBack = false; mallLanes(pl);
      enterPlace(pl, pl.esc); fade(false); if(n === 4){ const first = !(P.mem || []).some(m => m.n === "4F フードコート"); if(first) memAdd("4F フードコート", "エスカレーターで上がった"); toast("4 階 フードコート 晴れの国ダイニング。カウンターで注文すると呼び出しベルを渡されます。", 5200); } }, 700); }
  /* v282: モール 1 階の奥の広間から食品売り場（イオンスタイル）へ。中は Blender で光を焼いた形（data/life/foodmkt.*） */
  function mallToMkt(){ const t = mallHour(); if(t < 8 || t >= 22){ toast("食品売り場は 8:00〜22:00 です（シミュレーターの目安）。"); return; }
    if(staffC) staffC.commit(0); bakedGo({ to:"foodmkt", say:"食品売り場へ…" }); }
  function mallBack(){ const pl0 = place; if(!pl0) return;
    if(basket.length){ toast("かごに品物が入っています。入口の右のレジでお会計をしてから戻りましょう。", 4200); return; }
    fade(true, "モールの通路へ…");
    bakedLoad("mall1f").then(r => { if(place !== pl0){ fade(false); return; } let pl; try { pl = LifeStore.buildMall((pl0.spot && pl0.spot.name) || "イオンモール岡山", { CATS, putGLB, xmas:inMd(mdNow(), 1201, 1225), shell:r ? r.src.clone(true) : null }, 1); } catch(e){ console.warn("mall back", e); fade(false); toast("モールの通路を作れませんでした。"); return; }
      pl.door = pl0.door; pl.shop = null; pl.spot = pl0.spot; if(walkC) walkC.commit(0); if(pl0.g.parent) pl0.g.parent.remove(pl0.g); mallLanes(pl); enterPlace(pl, pl.mkt); fade(false); chime(); }); }
  function mallAct(k, cat){ const t = mallHour();
    if(k === "mallmkt"){ mallToMkt(); return true; }
    if(k === "malldir"){ toast("フロアガイド（1 階）: " + (place.tenants || []).join("・") + "・奥のエスカレーターで 4 階のフードコートへ（11:00〜22:00）。2・3 階はまだ作っていません。お店の名前はシミュレーター用の架空の名前です。", 9000); return true; }
    if(k === "mallup"){ mallFloor(4); return true; }
    if(k === "mallseat"){ if(!tray || !tray.pick){ toast(tray ? "料理ができたら、カウンターで受け取ってから座りましょう。" : "空いている席です。カウンターで注文して、料理を受け取ったら座って食べられます。"); return true; }
      const m = MEALS.find(v => v.id === tray.id); tray = null; if(m){ P.st.full = Math.min(100, P.st.full + m.fill); moodAdd(m.mood || 6); d1("eat"); }
      chime(); toast((m ? m.n : "料理") + " を席で食べました。ごちそうさまでした。食器は返却口へ。", 4200); trayBack = true; hudTick(true); save("meal"); return true; }
    if(k === "malltray"){ if(trayBack){ trayBack = false; moodAdd(2); toast("食器を返却口に返しました。「ありがとうございます」"); } else toast("食器返却口です。食べ終わったトレーをここに返します。"); return true; }
    if(k === "mallcloth"){ if(t < 10 || t >= 21){ toast("服の店は 10:00〜21:00 です。"); return true; } mallPanel(place.spot, { only:"cloth" }); return true; }
    if(k === "mallfood"){ const m = MEALS.find(v => v.id === cat); if(!m) return true; const open = m.cafe ? t >= 10 && t < 21 : t >= 11 && t < 21.5;
      if(!open){ toast(m.cafe ? "カフェは 10:00〜21:00 です。" : "フードコートの注文は 11:00〜21:30 です。"); return true; }
      if(P.money < m.p){ toast("お金が足りません（" + yen(m.p) + "）。"); return true; }
      // v264: 4 階のフードコートは、注文 → 呼び出しベル → 受け取り → 席で食べる（カフェ・パフェはその場で）
      if(place.floor === 4 && !m.cafe){ if(tray && tray.id === m.id && tray.ready && !tray.pick){ tray.pick = true; toast("トレーを受け取りました。空いている席で食べましょう（席の前で F）。", 4200); return true; }
        if(tray){ toast(tray.pick ? "受け取った料理を先に席で食べましょう。" : "注文した料理を待っています（呼び出しベルが鳴ったら、" + tray.shop + "で受け取ります）。"); return true; }
        if(P.money < m.p){ toast("お金が足りません（" + yen(m.p) + "）。"); return true; }
        const shop = ((place.acts || []).find(a => a.k === "mallfood" && a.cat === m.id) || { lab:"お店" }).lab.replace(/で注文する$/, "");
        ask(m.n + "（" + yen(m.p) + "）を注文しますか？", "注文する", "やめる").then(ok => { if(!ok) return; P.money -= m.p; logMoney(place.name || "イオンモール岡山", -m.p, m.n); d1("buy");
          tray = { id:m.id, shop, t0:performance.now(), ready:false, pick:false }; chime(); toast("お会計しました。呼び出しベルを受け取りました。鳴ったら " + shop + " のカウンターで受け取ります。", 5200); hudTick(true); save("order"); });
        return true; }
      ask(m.n + "（" + yen(m.p) + "）を注文しますか？", "注文する", "やめる").then(ok => { if(!ok) return; P.money -= m.p; P.st.full = Math.min(100, P.st.full + m.fill); moodAdd(m.mood || 6);
        logMoney(place && place.name || "イオンモール岡山", -m.p, m.n); chime(); d1("buy"); d1("eat"); toast(m.n + (m.cafe ? " を飲みました。ほっとしました。" : " を食べました。ごちそうさまでした。"), 3800); hudTick(true); save("meal"); }); return true; }
    return false; }
  function mallPanel(s, o){ let p = el("life-shop"); if(!p){ shopPanel(false); p = el("life-shop"); }
    const t = (((S.clock % 86400) + 86400) % 86400) / 3600, rOpen = t >= 11 && t < 21.5, cOpen = t >= 10 && t < 21;   // v262: 棚の案内（10:00〜21:00）とそろえる
    let h = '<button type="button" class="ls-x" data-mx aria-label="閉じる">×</button><b>イオンモール岡山</b><small>レストラン 11:00〜22:00・専門店 10:00〜21:00（値段は目安）・財布 ' + yen(P.money) + "</small>";
    if(!(o && o.only === "cloth")) h += "<b>レストラン</b>" + (rOpen ? MEALS.map(m => '<div class="ls-row"><span>' + esc(m.n) + ' <i>満腹 +' + m.fill + "</i></span><span>" + yen(m.p) + ' <button type="button" data-meal="' + m.id + '"' + (P.money < m.p ? " disabled" : "") + ">食べる</button></span></div>").join("") : "<small>今は閉まっています。</small>");
    h += "<b>服</b>" + (cOpen ? CLOTHES.map(c => '<div class="ls-row"><span>' + esc(c.n) + (P.outfit === c.id ? " <i>着ている</i>" : "") + "</span><span>" + yen(c.p) + ' <button type="button" data-cloth="' + c.id + '"' + (P.money < c.p || P.outfit === c.id ? " disabled" : "") + ">買って着る</button></span></div>").join("") : "<small>今は閉まっています。</small>");
    h += '<button type="button" data-mx>出る</button>';
    p._o = { mall:true }; p.innerHTML = h; p.hidden = false;   // v275: 札の種類（前に開いたスマホの種類が残らないように）
    p.onclick = (e) => { const a = e.target.closest("[data-mx],[data-meal],[data-cloth]"); if(!a) return; e.stopPropagation();
      if(a.dataset.mx !== undefined){ p.hidden = true; p.onclick = null; return; }
      if(a.dataset.meal){ const m = MEALS.find(v => v.id === a.dataset.meal); if(!m || P.money < m.p) return; P.money -= m.p; P.st.full = Math.min(100, P.st.full + m.fill); moodAdd(m.mood || 6);
        logMoney("イオンモール岡山", -m.p, m.n); if(!(P.mem || []).some(v => v.n === "イオンモール岡山")) memAdd("イオンモール岡山", "はじめて来た"); toast(m.n + " を食べました。ごちそうさまでした。", 3800); hudTick(true); save("meal"); mallPanel(s, o); return; }
      if(a.dataset.cloth){ const c = CLOTHES.find(v => v.id === a.dataset.cloth); if(!c || P.money < c.p) return; P.money -= c.p; P.outfit = c.id; moodAdd(10);
        logMoney("イオンモール岡山", -c.p, c.n); pickChar(); toast(c.n + " を買って着替えました。", 3800); hudTick(true); save("cloth"); mallPanel(s, o); } }; }

  /* ---------- 暮らしレベル・ストーリー・住まい探し（v269） ----------
     レベル: 暮らしの中の行い（はじめての場所・仕事・支払い・寝る など）で経験値がたまり、上がると借りられる部屋・仕事が増える。
     ストーリー: 章ごとの目標を順にこなす（強制ではない）。章が進むと、スマホに家族・大家さん・職場の人からメッセージが届く。
     住まい: 生活メニューの「住まいを探す」から、マンションを借りる・家を買う（住宅ローン）。物件・金額はシミュレーター用の目安で架空。 */
  const LV_MAX = 40, lvNeed = (n) => Math.round(70 * Math.pow(n - 1, 1.55));   // n レベルになるのに要る経験値の合計
  const LV_UNLOCK = { 2:"ストーリーの 2 章", 3:"マンション（1LDK）を借りられる", 5:"正社員・契約社員の求人", 8:"新しいマンション（2LDK）を借りられる", 10:"中古マンションを買える（住宅ローン）", 15:"タワーマンションを借りる・新築マンションを買える", 20:"一戸建てを買える" };
  function lvOf(xp){ let n = 1; while(n < LV_MAX && xp >= lvNeed(n + 1)) n++; return n; }
  function xpAdd(v, why){ if(!P || !(v > 0)) return; const a = lvOf(P.xp || 0); P.xp = Math.min(1e7, (P.xp || 0) + Math.round(v)); const b = lvOf(P.xp);
    if(b > a){ chime(); const u = []; for(let n = a + 1; n <= b; n++) if(LV_UNLOCK[n]) u.push(LV_UNLOCK[n]); memAdd("暮らしレベル " + b, why || ""); toast("暮らしレベルが " + b + " に上がりました！" + (u.length ? " できるようになったこと: " + u.join("・") + "。" : ""), 6500); msgAdd("岡山の暮らし", "レベル " + b + " になりました。" + (u.length ? u.join("・") + "。" : "")); }
    hudTick(true); }
  function lvLine(){ const xp = P.xp || 0, n = lvOf(xp); if(n >= LV_MAX) return "Lv " + n + "（最高）"; const a = lvNeed(n), b = lvNeed(n + 1); return "Lv " + n + "（次まで " + (b - xp) + "）"; }
  // スマホのメッセージ（家族・大家さん・職場の人）
  function msgAdd(from, txt){ P.msgs = P.msgs || []; P.msgs.push({ d:dayIdx(), t:Math.round(tod()), f:from, x:txt, n:1 }); if(P.msgs.length > 80) P.msgs.splice(0, P.msgs.length - 80); }
  const visited = (n) => (P.mem || []).some(m => m.n === n);
  const STORY = [
    { id:"s1", t:"1 章 岡山の初日", g:"案内に沿って新居に着き、買い物・食事をして、布団で寝る", ok:() => !!(P.d1 && P.d1.end), xp:120,
      start:["母", "岡山に着いた？ 落ち着いたら連絡してね。体に気をつけて。"], end:["大家さん", "引っ越しおつかれさまでした。ごみは月・木が燃えるごみの日です。"] },
    { id:"s2", t:"2 章 仕事を見つける", g:"生活メニューの「仕事」から求人に応募して、面接に受かる", ok:() => !!(P.work && P.work.job), xp:150,
      start:["母", "仕事は見つかりそう？ 無理しないでね。"], end:["職場の先輩", "これからよろしく！ 最初はみんな慣れないから、わからないことは聞いてね。"] },
    { id:"s3", t:"3 章 はじめての給料", g:"シフトに入って働き、翌月 25 日の給料日を待つ", ok:() => (P.log || []).some(l => l.w === "給料"), xp:200,
      start:["職場の先輩", "シフトは 30 分前から入れるよ。遅刻は 1 時間までね。"], end:["母", "はじめてのお給料、おめでとう。少しは自分のために使ってね。"] },
    { id:"sk", t:"4 章 自炊をはじめる", g:"スーパーで材料を買い、家の台所で料理して食べる", ok:() => (P.cooked || []).length >= 1, xp:150,
      start:["母", "外食ばかりだと続かないよ。お米と卵があれば、卵かけごはんからでも。"], end:["母", "自分で作ったごはんはおいしいでしょ。体に気をつけてね。"] },
    { id:"s4", t:"5 章 岡山を知る", g:"岡山後楽園・岡山城・イオンモール岡山・岡山駅の地下街・さんすて岡山のうち 3 か所へ行く", ok:() => ["岡山後楽園", "岡山城（天守）", "イオンモール岡山", "岡山駅地下街", "さんすて岡山"].filter(visited).length >= 3, xp:220,
      start:["職場の先輩", "休みの日は後楽園に行ってみたら？ 岡山城から旭川ごしに見ると、きれいだよ。"], end:["母", "写真見たよ。いい所だね。今度遊びに行こうかな。"] },
    { id:"s5", t:"6 章 引っ越しの資金", g:"財布と銀行を合わせて 50 万円ためる（家賃や電気代の引き落としに気をつけて）", ok:() => (P.money + P.bank) >= 500000, xp:250,
      start:["大家さん", "来月から更新の書類を送ります。住み続けるなら、そのままで大丈夫ですよ。"], end:["不動産屋", "お部屋探しのご相談、いつでもどうぞ。生活メニューの「住まいを探す」から物件を見られます。"] },
    { id:"s6", t:"7 章 マンションへ", g:"レベル 3 になったら、マンションを借りて引っ越す", ok:() => { const h = homeOf(P.home); return !!h.lv; }, xp:300,
      start:["不動産屋", "駅に近い 1LDK のマンションが空きました。内見だけでもいかがですか。"], end:["母", "新しい部屋、広くていいね！ 段ボールは早めに片付けなさいよ。"] },
    { id:"sf", t:"8 章 部屋を自分らしく", g:"スマホの「家具の通販」で家具を買い、部屋に 3 つ置く", ok:() => placedN() >= 3, xp:250,
      start:["母", "新しい部屋はどう？ 好きな物を置くと、きっと落ち着くよ。"], end:["母", "写真見たよ。すっかり自分の部屋だね。"] },
    { id:"s7", t:"9 章 正社員になる", g:"レベル 5 になったら、正社員・契約社員の求人に応募して受かる", ok:() => { const J = P.work && P.work.job && jobOf(P.work.job.id); return !!(J && J.full); }, xp:350,
      start:["職場の先輩", "さんすてとかイオンで正社員の募集が出てたよ。挑戦してみたら？"], end:["母", "正社員になったんだね。本当におめでとう。"] },
    { id:"sc", t:"10 章 マイカー", g:"車を持って出かける（Lv 4 からスマホの「車」で中古の軽が買えます。車のそばで F）", ok:() => !!(P.car && P.car.km > 0.3), xp:300,
      start:["職場の先輩", "車があると、休みの日に遠くのスーパーや後楽園にも行きやすいよ。駐車場代と保険は忘れずにね。"], end:["母", "車を買ったんだね。安全運転でね。"] },
    { id:"s8", t:"11 章 岡山に家を持つ", g:"レベル 10 になったら、住宅ローンを組んで家を買う", ok:() => !!P.own, xp:600,
      start:["不動産屋", "正社員なら住宅ローンの審査も通りやすいですよ。頭金は物件の 1 割からです。"], end:["母", "家を買うなんて、立派になったね。岡山が自分の町になったね。"] },
    { id:"sm", t:"12 章 食品売り場で自炊", g:"イオンモール岡山 1 階の奥の食品売り場で材料を買い、ポークカレーかツナとキャベツのパスタを作って食べる", ok:() => (P.cooked || []).some(c => c === "curry" || c === "tuna_pasta"), xp:300,
      start:["職場の先輩", "イオンモールの 1 階の奥、エスカレーターの広間の右に大きな食品売り場があるよ。カレールウもパスタもそろってる。"], end:["母", "カレー作ったの？ 多めに作って冷凍しておくと楽だよ。"] },
    { id:"s9", t:"13 章 岡山の暮らしの達人", g:"レベル 20 になる。そのあとも、思い出を増やしながら自由に暮らす", ok:() => lvOf(P.xp || 0) >= 20, xp:800,
      start:["岡山の暮らし", "ここからは自由に。行った場所は思い出に、毎日の暮らしはレベルになって残ります。"], end:["岡山の暮らし", "岡山の暮らしの達人になりました。これからも、好きな町で好きなように。"] } ];
  function storyInit(){ if(!P.story){ P.story = { i:0, done:[] }; const s = STORY[0]; msgAdd(s.start[0], s.start[1]); }
    // v270: 章を足しても続きから進むように、まだ終えていない最初の章を今の章にする
    const k = STORY.findIndex(s => !P.story.done.includes(s.id)); P.story.i = k < 0 ? STORY.length : k; }
  let storyT = 0;
  let storyFixed = null;
  function storyTick(dt){ if(!P) return; if(!P.story || storyFixed !== P) { storyInit(); storyFixed = P; } storyT += dt || 0; if(storyT < 2) return; storyT = 0;
    delivTick();
    const s = STORY[P.story.i]; if(!s || !s.ok()) return;
    P.story.done.push(s.id); P.story.i++; msgAdd(s.end[0], s.end[1]); memAdd(s.t.replace(/^\d+ 章 /, ""), "ストーリー " + s.t.split(" ")[0] + " を終えた"); chime();
    const n = STORY[P.story.i]; if(n) msgAdd(n.start[0], n.start[1]);
    toast("「" + s.t + "」を終えました。" + (n ? "次は「" + n.t + "」: " + n.g + "。" : "ストーリーはここまでです。"), 7000); xpAdd(s.xp, s.t); save("story"); }
  // 住まい（借りる・買う）。初期費用: 敷金 1・礼金 1・仲介手数料 1.1・前家賃 1 か月と引っ越し代。買う: 頭金 1 割と諸費用 7%、残りを 35 年・年 0.9% のローン
  const MOVE_FEE = 50000, LOAN_R = 0.009, LOAN_N = 35 * 12;
  const loanMonthly = (p) => { const r = LOAN_R / 12; return Math.round(p * r / (1 - Math.pow(1 + r, -LOAN_N))); };
  function homeMonthly(h){ return h.price ? loanMonthly(h.price * 0.9) + (h.kanri || 0) : h.rent; }
  function moveCost(h){ return h.price ? Math.round(h.price * 0.1 + h.price * 0.07) + MOVE_FEE : Math.round(h.rent * 4.1) + MOVE_FEE; }
  function sellBack(){ if(!P.own) return 0; return Math.max(0, Math.round(P.own.price * 0.85 - P.own.bal)); }
  function housePanel(){ const lv = lvOf(P.xp || 0), cur = homeOf(P.home), J = P.work && P.work.job && jobOf(P.work.job.id);
    let h = '<div class="ls-h"><b>住まいを探す</b><button type="button" data-x>閉じる</button></div><small>物件は架空で、金額はシミュレーター用の目安です。借りる時は 敷金・礼金・仲介手数料・前家賃（家賃の約 4.1 か月分）と引っ越し代 ' + yen(MOVE_FEE) + '、買う時は 頭金 1 割と諸費用 7% がいります（銀行から払います）。いまの家: ' + esc(cur.town) + "・" + esc(cur.lay) + (P.own ? "（持ち家・ローン残り " + yen(P.own.bal) + "）" : "") + "</small>";
    HOMES.filter(o => o.lv).forEach((o, i) => { const lock = lv < o.lv, needJob = o.price && !(J && J.full), c = moveCost(o), here = o.id === P.home;
      h += '<div class="ls-row"><span>' + (o.price ? "【買う】" : "【借りる】") + esc(o.town) + "<i>" + esc(o.kind) + "・" + esc(o.lay) + "・" + o.m2 + " m²・" + o.built + " 年<br>" + esc(o.note) + "<br>" +
        (o.price ? "価格 " + yen(o.price) + "・毎月 " + yen(homeMonthly(o)) + "（ローン＋管理費）" : "家賃 月 " + yen(o.rent) + "（管理費込み）") + "・はじめに " + yen(c) + "</i></span><span>" +
        (here ? "<b>住んでいます</b>" : (o.room ? '<button type="button" data-view="' + o.id + '">内見</button>' : "") + (lock ? "<b>Lv " + o.lv + " から</b>" : needJob ? "<b>正社員のみ</b>" : '<button type="button" data-see="' + o.id + '">見に行く</button><button type="button" data-move="' + o.id + '">' + (o.price ? "買う" : "借りる") + "</button>")) + "</span></div>"; });
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { house:true }; sp.innerHTML = h;
    sp.onclick = (e) => { const t = e.target; if(t.closest("[data-x]")){ sp.hidden = true; return; }
      const se = t.closest("[data-see]"); if(se){ if(mode !== "out" || drv || Walk.life.busy || warpJob || warpBusy){ toast("物件を見に行くのは、外を歩いている時にしてください。", 3600); return; } const o = homeOf(se.dataset.see), dd = findDoor(o); sp.hidden = true; if(!dd){ toast("その物件の場所が見つかりませんでした。"); return; } fade(true, o.town + " へ見に行きます…"); setTimeout(() => { Walk.life.teleport(dd.x, dd.z, dd.yaw + Math.PI, dd.y); fade(false); toast(o.town + " の物件の前です。" + o.note + "。", 5200); }, 900); return; }
      const vw = t.closest("[data-view]"); if(vw){ sp.hidden = true; viewHome(homeOf(vw.dataset.view)); return; }
      const mv = t.closest("[data-move]"); if(mv) moveTo(homeOf(mv.dataset.move)); }; }
  // v269: 内見（その場で部屋の中を見られる。出ると元の場所に戻る。レベルが足りない物件も見るだけはできる）
  const viewRooms = {};
  function viewHome(o){ if(mode === "in"){ toast("外にいる時に内見できます。"); return; } const w = Walk.where; if(!w){ return; }
    const back = { x:w.x, z:w.z, y:Walk.life.y, yaw:Walk.life.yaw + Math.PI };
    fade(true, o.town + " の部屋を内見します…"); bakedLoad("room_" + o.room).then(r => { if(place || !r){ fade(false); if(!r) toast("部屋を読み込めませんでした。"); return; }
      const R = viewRooms[o.room] || (viewRooms[o.room] = bakedRoom(o.room, r.J, r.src)), J = R.J; R.boxes.forEach(b => { b.visible = false; if(b.userData.col) b.userData.col.off = true; });
      const acts = [{ k:"out", lab:"内見を終える", x:J.acts[0].x, z:J.acts[0].z, r:J.acts[0].r }].concat(J.acts.filter(a => a.k === "curtain"),
        [{ k:"info", lab:"この部屋のこと", msg:o.town + "・" + o.kind + "・" + o.lay + "・" + o.m2 + " m²。" + o.note + "。" + (o.price ? "価格 " + yen(o.price) : "家賃 月 " + yen(o.rent)) + "（借りる・買うは生活メニューの「住まい」から）", x:(J.b[0] + J.b[1]) / 2 * 0.3, z:(J.zl + (J.walls ? J.walls[2][3] : -3.2)) / 2, r:1.6 }]);
      enterPlace({ kind:"view", baked:true, outLab:"内見を終える", bakedHome:R, name:o.town + " の内見", door:back, g:R.g, col:R.col, acts, staff:[], b:{ x0:J.b[0], x1:J.b[1], z0:J.b[2], z1:J.b[3] }, start:{ x:J.start[0], z:J.start[1], yaw:J.start[2], pitch:-0.08 } });
      setTimeout(() => fade(false), 200); toast("内見中です。終わる時は玄関の「内見を終える」へ。", 4200); }); }
  function moveTo(o){ if(mode === "in"){ toast("外にいる時に手続きしてください。"); return; } const c = moveCost(o), back = sellBack();
    const text = (o.price ? o.town + " の" + o.lay + "を " + yen(o.price) + " で買いますか？ 頭金と諸費用・引っ越し代 " + yen(c) + " を銀行から払い、残り " + yen(o.price * 0.9) + " を 35 年のローン（毎月 " + yen(loanMonthly(o.price * 0.9)) + "）にします。"
      : o.town + " の" + o.lay + "を借りますか？ はじめに " + yen(c) + " を銀行から払い、家賃は月 " + yen(o.rent) + " です。") + (P.own ? " いまの持ち家は売ります（手元に残るのは約 " + yen(back) + "）。" : "");
    ask(text, o.price ? "買う" : "借りる", "やめる").then(ok => { if(!ok) return; const have = P.bank + back;
      if(have < c){ toast("銀行のお金が " + yen(c - have) + " 足りません。", 5200); return; }
      P.bank += back; if(P.own) logMoney("持ち家の売却", back, "銀行へ"); P.own = null; P.bank -= c; logMoney(o.town + " へ引っ越し", -c, o.price ? "頭金・諸費用" : "初期費用");
      if(o.price) P.own = { id:o.id, price:o.price, bal:Math.round(o.price * 0.9), m:loanMonthly(o.price * 0.9) };
      P.home = o.id; home = o; door = findDoor(o); room = null; roomBaked = null; P.boxes = 3; placeDoorMesh(); el("life-shop").hidden = true;
      fade(true, "引っ越し中…"); setTimeout(() => { if(door) Walk.life.teleport(door.x, door.z, outYaw(door), door.y); fade(false); }, 1200);
      memAdd(o.price ? "家を買った" : "引っ越し", o.town + "・" + o.lay); msgAdd(o.price ? "不動産屋" : "大家さん", o.price ? "ご購入ありがとうございました。鍵をお渡しします。住宅ローンは毎月 27 日に引き落とされます。" : "ようこそ。ごみ出しの日は玄関の掲示板にあります。困ったことがあれば連絡してください。");
      xpAdd(o.price ? 400 : 150, o.price ? "家を買った" : "引っ越し"); save("move"); hudTick(true); }); }
  /* ---------- v270: 家具・インテリア（ネット通販で買い、次の日に届く。家の決まった場所に置く） ----------
     形は 3DAssets.dev の CC0 素材（data/life/furn、出所は SOURCES.md）。値段はシミュレーター用の目安。置ける場所は部屋ごとに data/life/room_*.json の decor（床と壁）。
     置いた家具が 3 つ以上あると、家で寝て起きた時に気分が少し上がる。 */
  const FURN = [
    { id:"plant", n:"観葉植物（大）", p:4980, t:"floor", w:0.65, d:0.6 }, { id:"pouffe", n:"丸いスツール", p:3980, t:"floor", w:0.69, d:0.69 },
    { id:"beanbag", n:"ビーズクッション", p:7980, t:"floor", w:0.8, d:0.88 }, { id:"lamp_drum", n:"フロアランプ", p:6980, t:"floor", w:0.38, d:0.38 },
    { id:"lamp_arc", n:"アーチ型のフロアランプ", p:12800, t:"floor", w:0.35, d:0.87 }, { id:"plantshelf", n:"植物の棚", p:9800, t:"floor", w:0.79, d:0.32 },
    { id:"bookcase", n:"本棚（5 段）", p:14800, t:"floor", w:0.92, d:0.31 }, { id:"aquarium", n:"水槽（金魚つき）", p:12800, t:"floor", w:0.7, d:0.4 },
    { id:"guitar", n:"アコースティックギター", p:39800, t:"floor", w:0.5, d:0.4 }, { id:"rocking", n:"木のロッキングチェア", p:19800, t:"floor", w:0.57, d:0.76 },
    { id:"armchair", n:"一人がけソファ", p:29800, t:"floor", w:0.95, d:0.92, big:true }, { id:"telescope", n:"天体望遠鏡", p:29800, t:"floor", w:0.73, d:0.97, big:true },
    { id:"piano", n:"電子キーボード", p:45800, t:"floor", w:1.12, d:0.37, big:true }, { id:"desk", n:"パソコンデスク", p:24800, t:"floor", w:1.4, d:0.65, big:true },
    { id:"wallart", n:"壁の絵（2 枚組）", p:3980, t:"wall", w:0.98, d:0.07 }, { id:"wallshelf", n:"壁の飾り棚", p:2980, t:"wall", w:1.0, d:0.25 } ];
  const furnOf = (id) => FURN.find(f => f.id === id);
  function furnInit(){ P.furn = Array.isArray(P.furn) ? P.furn.filter(f => f && furnOf(f.id)) : []; P.deliv = Array.isArray(P.deliv) ? P.deliv : []; }
  // 届いた荷物（届く日の 10 時を過ぎたら）
  function delivTick(){ furnInit(); if(!P.deliv.length) return; const d = dayIdx(), t = tod(); const got = P.deliv.filter(o => d > o.d || (d === o.d && t >= 10 * 3600)); if(!got.length) return;
    P.deliv = P.deliv.filter(o => !got.includes(o)); got.forEach(o => P.furn.push({ id:o.id, s:null })); const names = got.map(o => furnOf(o.id).n).join("・");
    msgAdd("宅配便", names + " をお届けしました。家に入ると、空いている場所に置けます。"); toast(names + " が届きました。家に置けます。", 5200);
    if(place && place.kind === "home" && place.bakedHome) decorApply(place.bakedHome); save("deliv"); }
  // 部屋に置く: 空いている場所へ順に。床と壁は別。狭い部屋（1K・和室）には大きい家具は置けない
  function decorFit(R){ furnInit(); const S = (R.J.decor || []), small = R.id === "k1" || R.id === "wa", used = new Set();
    P.furn.forEach(f => { if(f.s != null && f.r === R.id && S[f.s] && !used.has(f.s)) used.add(f.s); else f.s = null; });
    P.furn.forEach(f => { if(f.s != null && f.r === R.id) return; if(f.off) return; const it = furnOf(f.id); if(it.big && small) return;
      const k = S.findIndex((q, i) => q.t === it.t && !used.has(i)); if(k >= 0){ f.s = k; f.r = R.id; used.add(k); } }); }
  function decorApply(R){ if(!R) return; decorFit(R); const old = R.g.getObjectByName("decor"); if(old) R.g.remove(old);
    const g = new THREE.Group(); g.name = "decor"; R.g.add(g); for(let i = R.col.length - 1; i >= 0; i--) if(R.col[i].decor) R.col.splice(i, 1);
    const S = R.J.decor || [];
    P.furn.forEach(f => { if(f.s == null || f.r !== R.id || f.off) return; const q = S[f.s], it = furnOf(f.id); if(!q) return;
      putGLB(g, "furn/" + it.id, q.x, q.t === "wall" ? q.y - 0.35 : 0, q.z, q.ry);
      if(q.t === "floor"){ const sw = Math.abs(Math.sin(q.ry)) > 0.7, hx = (sw ? it.d : it.w) / 2, hz = (sw ? it.w : it.d) / 2; R.col.push({ x0:q.x - hx, x1:q.x + hx, z0:q.z - hz, z1:q.z + hz, decor:true }); } }); }
  const placedN = () => (P.furn || []).filter(f => f.s != null && !f.off && f.r === (homeOf(P.home).room)).length;
  function furnPanel(){ furnInit(); const here = place && place.kind === "home" && place.bakedHome, R = here ? place.bakedHome : null, small = R && (R.id === "k1" || R.id === "wa");
    let h = '<div class="ls-h"><b>家具・インテリア</b><button type="button" data-x>閉じる</button></div><small>ネット通販です。代金は銀行から払い、次の日の 10 時すぎに家へ届きます。置ける場所は部屋の広さで決まります（1K・和室には大きい家具は置けません）。値段はシミュレーター用の目安です。</small>';
    if(P.furn.length){ h += "<b>持っている家具</b>"; P.furn.forEach((f, i) => { const it = furnOf(f.id), on = f.s != null && !f.off && R && f.r === R.id;
        h += '<div class="ls-row"><span>' + esc(it.n) + "<i>" + (on ? "部屋に置いています" : f.off ? "しまっています" : it.big && small ? "この部屋には大きすぎます" : here ? "置く場所が空いていません" : "家の中で置き場所を変えられます") + "</i></span><span>" +
          (here ? (on ? '<button type="button" data-fmv="' + i + '">場所を変える</button><button type="button" data-foff="' + i + '">しまう</button>' : f.off ? '<button type="button" data-fon="' + i + '">置く</button>' : "") : "") + "</span></div>"; }); }
    if(P.deliv.length) h += "<small>配達待ち: " + P.deliv.map(o => esc(furnOf(o.id).n) + "（" + esc(dateText(o.d).replace(/（.）/, "")) + "）").join("・") + "</small>";
    h += "<b>買える物</b>"; FURN.forEach(it => { h += '<div class="ls-row"><span>' + esc(it.n) + "<i>" + (it.t === "wall" ? "壁に掛ける" : it.big ? "床に置く・大きめ" : "床に置く") + "</i></span><span>" + yen(it.p) + ' <button type="button" data-fbuy="' + it.id + '">買う</button></span></div>'; });
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { furn:true }; sp.innerHTML = h;
    sp.onclick = (e) => { const t = e.target; if(t.closest("[data-x]")){ sp.hidden = true; return; }
      const b = t.closest("[data-fbuy]"); if(b){ const it = furnOf(b.dataset.fbuy); if(P.bank < it.p){ toast("銀行のお金が " + yen(it.p - P.bank) + " 足りません。", 4200); return; }
        ask(it.n + " を " + yen(it.p) + " で買いますか？ 銀行から払い、明日の 10 時すぎに届きます。", "買う", "やめる").then(ok => { if(!ok) return; P.bank -= it.p; logMoney("ネット通販", -it.p, it.n); P.deliv.push({ id:it.id, d:dayIdx() + 1 });
          xpAdd(10, "買い物"); save("furn"); toast(it.n + " を注文しました。明日の 10 時すぎに届きます。", 4200); furnPanel(); }); return; }
      const mv = t.closest("[data-fmv]"); if(mv && R){ const f = P.furn[+mv.dataset.fmv], it = furnOf(f.id), S = R.J.decor || [], used = new Set(P.furn.filter(o => o !== f && o.s != null && o.r === R.id && !o.off).map(o => o.s));
        for(let k = 1; k <= S.length; k++){ const n = (f.s + k) % S.length; if(S[n].t === it.t && !used.has(n)){ f.s = n; break; } } decorApply(R); save("furn"); furnPanel(); return; }
      const off = t.closest("[data-foff]"); if(off && R){ const f = P.furn[+off.dataset.foff]; f.off = true; f.s = null; decorApply(R); save("furn"); furnPanel(); return; }
      const on = t.closest("[data-fon]"); if(on && R){ const f = P.furn[+on.dataset.fon]; f.off = false; f.s = null; decorApply(R); if(f.s == null) toast("空いている場所がありません。ほかの家具をしまってください。"); save("furn"); furnPanel(); return; } }; }
  /* ---------- v270: 自分の車（買う・止める・出かける） ----------
     スマホの「車」から買う（銀行から。諸費用は車の値段の約 8%）。家の駐車場代（物件の月額）と任意保険は毎月 27 日、自動車税は 5 月 31 日、
     ガソリン代はカード払いとして走った分をまとめて 27 日に銀行から。車の近くで F を押すと、行き先を選んで出かけられる（道のりと時間は直線の 1.35 倍・平均 22 km/h の目安。
     着くまでの時間は時計を進める）。止めた場所にコインパーキングの料金（1 時間 200 円・1 日 1,200 円まで）がかかる所は、出る時に財布か IC で払う。金額はすべてシミュレーター用の目安。 */
  const CARS = [
    { id:"kei_used", n:"中古の軽自動車（2018 年式）", v:"kei2", p:480000, lv:4, eff:18, tax:10800, ins:5500 },
    { id:"kei_new", n:"新車の軽自動車（背の高い型）", v:"kei", p:1650000, lv:5, eff:20, tax:10800, ins:6000 },
    { id:"compact", n:"コンパクトカー（ハイブリッド）", v:"compact", p:2150000, lv:8, eff:28, tax:30500, ins:7000 },
    { id:"minivan", n:"ミニバン（7 人乗り）", v:"minivan", p:3300000, lv:12, eff:13, tax:36000, ins:8000 },
    { id:"suv", n:"SUV", v:"suv", p:3900000, lv:15, eff:14, tax:36000, ins:8500 } ];
  const CAR_COL = [["白", "#e8eaec"], ["銀", "#c9ccd0"], ["黒", "#1c1d20"], ["赤", "#8a1d1d"], ["紺", "#1f3f78"], ["若草", "#7a9a5a"]];
  const GAS = 175;   // ガソリン 1L の目安（円）
  /* v283: ガソリンの残り（L）。町のガソリンスタンド（data/shopfronts.json の看板の位置）で給油する。v283 より前は走った分を月末にカードでまとめて払っていた */
  const TANK = { kei_used:27, kei_new:27, compact:36, minivan:52, suv:55 }, GAS_L = 172;   // タンクの大きさ（L）・セルフのレギュラー 1L の目安（円）
  function fuelOf(C){ const T = TANK[C.id] || 40; if(!(C.fuel >= 0)) C.fuel = T; return { L:C.fuel, T }; }
  let GSS = null, gsP = null;
  const GS_RE = /^(ENEOS|エネオス|出光|apollostation|コスモ石油|昭和シェル|シェル石油|キグナス|JA-SS)/;
  function gsLoad(){ if(gsP) return gsP; gsP = fetch("data/shopfronts.json").then(r => r.json()).then(d => { const L = [];
      for(const it of (d && d.items) || []){ if(!GS_RE.test(it.tx || "")) continue; if(L.some(q => Math.hypot(q.x - it.x, q.z - it.z) < 45)) continue; L.push({ x:it.x, z:it.z, n:it.tx === "apollostation" ? "出光（apollostation）" : it.tx }); }
      GSS = L; return L; }).catch(() => { gsP = null; return []; }); return gsP; }   /* v345: 失敗したら、次に要る時に読み直す */
  const nearGS = (x, z, r) => (GSS || []).find(q => Math.hypot(q.x - x, q.z - z) < (r || 30));
  function gsNearest(x, z){ let b = null, bd = 1e9; for(const q of GSS || []){ const d = Math.hypot(q.x - x, q.z - z); if(d < bd){ bd = d; b = q; } } return b ? Object.assign({ d:bd }, b) : null; }
  function gsPanel(gs){ const C = P.car, f = fuelOf(C), room = Math.max(0, f.T - f.L);
    const opts = [["満タン", room], ["10 L", Math.min(10, room)], ["20 L", Math.min(20, room)]].filter(o => o[1] >= 0.5);
    let h = '<div class="ls-h"><b>' + esc(gs.n) + "（セルフ）</b><button type=\"button\" data-x>閉じる</button></div><small>レギュラー 1 L " + yen(GAS_L) + "（目安）・ガソリンの残り " + f.L.toFixed(1) + " / " + f.T + " L</small>";
    if(!opts.length) h += "<small>タンクはもう満タンです。</small>";
    opts.forEach(o => { const a = Math.round(o[1] * GAS_L); h += '<div class="ls-row"><span>' + o[0] + "<i>" + o[1].toFixed(1) + " L・" + yen(a) + "</i></span><span><button type=\"button\" data-gs=\"" + o[1].toFixed(2) + "\" data-gp=\"cash\"" + (P.money < a ? " disabled" : "") + ">現金</button><button type=\"button\" data-gs=\"" + o[1].toFixed(2) + "\" data-gp=\"card\"" + (P.bank < a ? " disabled" : "") + ">カード</button></span></div>"; });
    h += '<div class="ls-row"><span>車を降りる</span><span><button type="button" data-gout="1">降りる</button></span></div>';
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { gs:true }; sp.innerHTML = h;
    sp.onclick = (e) => { const t = e.target; if(t.closest("[data-x]")){ sp.hidden = true; return; } if(t.closest("[data-gout]")){ sp.hidden = true; driveEnd(); return; }
      const b = t.closest("[data-gs]"); if(!b || b.disabled) return; const L = Number(b.dataset.gs), a = Math.round(L * GAS_L);
      if(b.dataset.gp === "cash"){ if(P.money < a) return; P.money -= a; } else { if(P.bank < a) return; P.bank -= a; }
      C.fuel = Math.min(f.T, fuelOf(C).L + L); drvOut = false; logMoney(gs.n, -a, "ガソリン " + L.toFixed(1) + " L（" + (b.dataset.gp === "cash" ? "現金" : "カード") + "）");
      Clock.skipTo(S.clock + 300); chime(); sp.hidden = true; hudTick(true); save("gas"); toast(L.toFixed(1) + " L 入れました（" + yen(a) + "）。ガソリンの残り " + C.fuel.toFixed(1) + " / " + f.T + " L。", 4800); }; }
  let drvOut = false, drvLow = false;
  // 運転中の F: ガソリンスタンドで止まっていれば給油、それ以外は車を降りる
  function driveF(){ if(locked()) return; hold(500); const K = Car.C; if(drv && Math.abs(K.v) < 1.2){ const g = nearGS(K.x, K.z); if(g) return gsPanel(g); } driveEnd(); }
  const carOf = (id) => CARS.find(c => c.id === id);
  let carG = null, carKey = "";
  function shrineSpot(x, z, avoid){ return shrineSpot1(x, z, avoid, true) || shrineSpot1(x, z, avoid, false); }   // まず車道の外、無ければ前と同じ探し方
  function shrineSpot1(x, z, avoid, offRoad){ const W = Walk.life; const ok = (qx, qz) => Car.inG(qx, qz) && Car.pedestrianSurface(qx, qz) !== 9 && (!offRoad || (Car.kindAt(qx, qz) !== 1 && !RoadMap.m1(qx, qz))) && W.usable(qx, qz, Car.hAt(qx, qz)) && !(typeof nearTramTrack === "function" && nearTramTrack(qx, qz));
    let best = null;
    for(let r = 3; r <= 24 && !best; r += 1.5) for(let a = 0; a < 16; a++){ const an = a / 16 * Math.PI * 2, cx = x + Math.sin(an) * r, cz = z + Math.cos(an) * r; if(avoid && Math.hypot(cx - avoid.x, cz - avoid.z) < 2.6) continue;
      for(const yaw of [an + Math.PI / 2, an]){ const fx = Math.sin(yaw), fz = Math.cos(yaw), L = 2.4, Wd = 1.0;
        if([[0, 0], [L, Wd], [L, -Wd], [-L, Wd], [-L, -Wd], [L, 0], [-L, 0]].every(([f, sd]) => ok(cx + fx * f + fz * sd, cz + fz * f - fx * sd))){ best = { x:cx, z:cz, yaw }; break; } }
      if(best) break; }
    return best; }
  // 駐車枠から車道まで、車体（SUV も含む）を実際に掃引して通れることを確認。
  // 既存の道路・地形・衝突判定を変更しない。道路沿いの空地でも閉じた庭は駐車枠にしない。
  const PARK_VER = 3, PARK_L = 2.65, PARK_W = 1.10, PARK_R = 5.5;
  const parkRoad = (x,z) => Car.inG(x,z) && Car.kindAt(x,z) === 1;
  // extPlace の車用1m衝突格子も事前に同じ方法で予測する。候補地にはまだ家がないため。
  const PARK_RASTER = new WeakMap();
  function parkRaster(lot,I){
    if(!lot||!I||!Car.G)return null;let set=PARK_RASTER.get(lot);if(set)return set;set=new Set();PARK_RASTER.set(lot,set);
    const G=Car.G,c=Math.cos(lot.th),s=Math.sin(lot.th);
    for(const q of I.col){if(!lot.full&&q[2]>=I.zfront0-.05||q[4])continue;
      const hl=(q[1]-q[0])/2,hw=(q[3]-q[2])/2,thin=hl<.4||hw<.4;if(thin&&hl*hw*4<.2)continue;
      const p=L2W(lot,(q[0]+q[1])/2,(q[2]+q[3])/2);
      const pts=h=>{if(h<.4)return[0];if(!thin){let a=[];for(let x=-h+.4;x<=h-.4;x+=1.2)a.push(x);return a;}const n=Math.max(1,Math.ceil(2*h/.9));return Array.from({length:n},(_,i)=>-h+(i+.5)*2*h/n);};
      const r=thin?0:.6;
      for(const a of pts(hl))for(const b of pts(hw))for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){
        const i=Math.floor((p.x+a*c+b*s+dx-G.x0)/G.bstep),j=Math.floor((p.z-a*s+b*c+dz-G.z0)/G.bstep);
        if(i>=0&&j>=0&&i<G.bnx&&j<G.bnz)set.add(j*G.bnx+i);
      }
    }return set;
  }
  function parkPose(x,z,yaw,lot,I,off=false){
    if(!Car.inG(x,z)) return false;
    const y=Car.hAt(x,z), f=Math.sin(yaw), g=Math.cos(yaw),G=Car.G,raster=parkRaster(lot,I);
    if(!Number.isFinite(y)) return false;
    // 実車の外周と内部、路面高。車道の上は走ってよいが駐車枠は車道・歩道に置かない。
    for(let a=-PARK_L;a<=PARK_L+0.01;a+=PARK_L/3) for(let b=-PARK_W;b<=PARK_W+0.01;b+=PARK_W/2){
      const px=x+f*a+g*b,pz=z+g*a-f*b,py=Car.hAt(px,pz),k=Car.kindAt(px,pz);
      if(raster&&raster.has(Math.floor((pz-G.z0)/G.bstep)*G.bnx+Math.floor((px-G.x0)/G.bstep)))return false;
      if(!Car.inG(px,pz)||!Number.isFinite(py)||Math.abs(py-y)>.55||k===9||Car.blocked(px,pz,py)||
         (off&&(k!==0||RoadMap.m1(px,pz)))||(typeof nearTramTrack==="function"&&nearTramTrack(px,pz))) return false;
    }
    if(lot&&I){
      const c=Math.cos(lot.th),s=Math.sin(lot.th),dx=x-lot.x,dz=z-lot.z,cx=dx*c-dz*s,cz=dx*s+dz*c;
      const fx=f*c-g*s,fz=f*s+g*c;
      for(const q of I.col){if(!lot.full&&q[2]>=I.zfront0-.05)continue;
        const ex=(q[1]-q[0])/2+.23,ez=(q[3]-q[2])/2+.23,ax=cx-(q[0]+q[1])/2,az=cz-(q[2]+q[3])/2;
        if(Math.abs(ax)<ex+PARK_L*Math.abs(fx)+PARK_W*Math.abs(fz)&&Math.abs(az)<ez+PARK_L*Math.abs(fz)+PARK_W*Math.abs(fx)&&
           Math.abs(ax*fx+az*fz)<PARK_L+ex*Math.abs(fx)+ez*Math.abs(fz)&&Math.abs(ax*fz-az*fx)<PARK_W+ex*Math.abs(fz)+ez*Math.abs(fx))return false;
      }
    }
    return true;
  }
  // 実際の車の後輪軸を中心に直進・旋回する低速の出庫経路。最後は車道に沿って最低5m走れる。
  // 一方に出られれば、同じ経路を逆に辿って入庫できる。
  function parkExit(sp,lot,I){
    // 車道から離れた候補は高価な車体検査をせず除外。
    let nr=false;
    for(let r=2;r<=16&&!nr;r+=2)for(let a=0;a<8;a++){const th=a*Math.PI/4;if(parkRoad(sp.x+Math.sin(th)*r,sp.z+Math.cos(th)*r)){nr=true;break;}}
    if(!nr||!parkPose(sp.x,sp.z,sp.yaw,lot,I,true))return null;
    const rear=1.45, ds=.5, check=(p,q)=>Math.abs(Car.hAt(p.x,p.z)-Car.hAt(q.x,q.z))<=.18&&parkPose(q.x,q.z,q.yaw,lot,I,false);
    const step=(p,dir,k)=>{const yaw=p.yaw+dir*ds*k,rx=p.x-Math.sin(p.yaw)*rear+Math.sin(p.yaw)*dir*ds,rz=p.z-Math.cos(p.yaw)*rear+Math.cos(p.yaw)*dir*ds;return {x:rx+Math.sin(yaw)*rear,z:rz+Math.cos(yaw)*rear,yaw};};
    function roadRun(p,dir){let q=p,path=[];for(let i=0;i<10;i++){const n=step(q,dir,0);if(!parkRoad(n.x,n.z)||!check(q,n))return null;path.push(n);q=n;}return path;}
    for(const dir of [1,-1]){let p=sp,path=[];
      for(let j=0;j<30;j++){
        if(j>0&&parkRoad(p.x,p.z)){const run=roadRun(p,dir);if(run)return {dir,path:path.concat(run)};}
        // 道路にごく近い所で90度以内の切り返し不要の旋回を試す。
        if(j>=2&&j%2===0&&[0,1,2,3].some(n=>parkRoad(p.x+Math.sin(p.yaw)*dir*n,p.z+Math.cos(p.yaw)*dir*n))){
          for(const k of [-1/PARK_R,1/PARK_R]){let q=p,arc=[];for(let a=0;a<18;a++){const n=step(q,dir,k);if(!check(q,n))break;arc.push(n);q=n;if(a>=4&&parkRoad(q.x,q.z)){const run=roadRun(q,dir);if(run)return {dir,path:path.concat(arc,run)};}}}
        }
        const n=step(p,dir,0);if(!check(p,n))break;path.push(n);p=n;
      }
    }
    return null;
  }
  function lotParking(lot,I){
    if(!lot.full)return null;
    for(const q of I.park)for(const side of [0,.25,-.25]){const p=L2W(lot,q.x+Math.cos(q.yaw)*side,q.z-Math.sin(q.yaw)*side);
      // 駐車場の外へ向ける。長手方向は元のモデルと同じまま、前後だけを入れ替える。
      for(const yaw of [q.yaw+lot.th+Math.PI,q.yaw+lot.th]){
        const sp={x:+p.x.toFixed(2),z:+p.z.toFixed(2),yaw,ext:1};if(parkExit(sp,lot,I))return sp;
      }
    }return null;
  }
  // 付属駐車場が使えない家では、玄関から歩行可能な地面をたどれる枠だけを選ぶ。
  function parkWalkReach(door,max,lot,I){
    if(!door)return ()=>true;
    const W=Walk.life, y0=Car.hAt(door.x,door.z), cells=new Set(),Q=[],lim=Math.ceil(max+8),stride=2*lim+1;
    const ix=(a,b)=>(a+lim)*stride+b+lim;
    const walk=(a,b)=>{const x=door.x+a,z=door.z+b,y=Car.hAt(x,z);if(!Car.inG(x,z)||!W.usable(x,z,y)||!Number.isFinite(y))return false;
      if(lot&&I){const c=Math.cos(lot.th),s=Math.sin(lot.th),u=(x-lot.x)*c-(z-lot.z)*s,v=(x-lot.x)*s+(z-lot.z)*c;
        if(I.col.some(q=>(lot.full||q[2]<I.zfront0-.05)&&u>q[0]-.2&&u<q[1]+.2&&v>q[2]-.2&&v<q[3]+.2))return false;}
      return true;};
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(walk(a,b)&&Math.abs(Car.hAt(door.x+a,door.z+b)-y0)<.8){cells.add(ix(a,b));Q.push([a,b]);}
    for(let n=0;n<Q.length;n++){const [a,b]=Q[n],y=Car.hAt(door.x+a,door.z+b);for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=a+u,z=b+v,k=ix(x,z);if(Math.abs(x)>lim||Math.abs(z)>lim||cells.has(k)||Math.abs(Car.hAt(door.x+x,door.z+z)-y)>.7||!walk(x,z))continue;cells.add(k);Q.push([x,z]);}}
    return sp=>[-1,1].some(side=>{const a=Math.round(sp.x+Math.cos(sp.yaw)*side*2-door.x),b=Math.round(sp.z-Math.sin(sp.yaw)*side*2-door.z);return cells.has(ix(a,b));});
  }
  // 建物に附属する枠が使えない場合は、道路と連続した近隣の空地駐車枠を確保。
  function carSpot(x,z,avoid,max=65,lot=extObst?.lot,I=lot&&P&&EXT[HOME_EXT[P.home]?.m]){
    const reachable=parkWalkReach(avoid,max,lot,I);
    for(let r=4;r<=max;r+=2)for(let a=0;a<24;a++){
      const an=a/24*Math.PI*2,cx=x+Math.sin(an)*r,cz=z+Math.cos(an)*r;
      if(avoid&&Math.hypot(cx-avoid.x,cz-avoid.z)<3.4)continue;
      if(Car.kindAt(cx,cz)!==0||RoadMap.m1(cx,cz))continue;
      for(let k=0;k<8;k++){const yaw=k*Math.PI/4,sp={x:cx,z:cz,yaw};if(reachable(sp)&&parkExit(sp,lot,I))return sp;}
    }return null;
  }
  // v270 より前の保存: 最初から持っている中古の軽（kind と fuel だけ）を、運転できる形にする
  function carNorm(){ const C = P && P.car; if(C && !C.id){ P.car = { id:"kei_used", col:"#e8eaec", kind:C.kind || "軽自動車（中古・白）", start:true, d:P.d0 ?? P.day, km:0, gas:0, at:null, paid:0 }; } }
  let homeParkMemo = null;
  function carHomeSpot(){ if(!door||!P?.car||!Car.G)return null;
    const C=P.car, X=HOME_EXT[P.home], h=homeOf(P.home),lot=X&&door.ext&&extLot(h), I=X&&EXT[X.m], key=P.home+":"+door.x+":"+door.z;
    if(homeParkMemo&&homeParkMemo.key===key&&homeParkMemo.car===C)return homeParkMemo.sp;
    // 旧保存の駐車位置を無条件で信じない。既存の建物は移動しない。
    let sp=lot&&lotParking(lot,I);
    if(!sp&&C.home?.h===P.home&&parkWalkReach(door,85,lot,I)(C.home)&&parkExit(C.home,lot,I))sp=C.home;
    if(!sp)sp=carSpot(door.x,door.z,door,85,lot,I);
    if(sp){sp={x:sp.x,z:sp.z,yaw:sp.yaw,ext:sp.ext||0,h:P.home,parkV:PARK_VER};C.home=sp;}else delete C.home;
    homeParkMemo={key,car:C,sp};return sp;
  }
  function carMesh(){ carNorm(); const C = P && P.car; if(!C){ if(carG) carG.visible = false; return; } const it = carOf(C.id), at = C.at || carHomeSpot(); if(!it || !at){ if(carG) carG.visible = false; return; }
    const key = C.id + C.col; if(!carG || carKey !== key){ if(carG && carG.parent) carG.parent.remove(carG); if(carG && carG.userData.off) carG.userData.off(); try { const hi = Veh.hi(it.v, { color:new THREE.Color(C.col) }), u = hi.userData, g = new THREE.Group(); g.add(u.body); for(const w of u.wheels || []) if(w.steer) g.add(w.steer); g.name = "lifeMyCar"; g.userData.off = u.dispose; scene.add(g); carG = g; carKey = key; } catch(e){ carG = null; return; } }
    carG.position.set(at.x, Car.hAt(at.x, at.z), at.z); carG.rotation.y = at.yaw; carG.visible = mode !== "in" && !at.hide; }
  const carAt = () => { carNorm(); return P && P.car ? (P.car.at || carHomeSpot()) : null; };
  function nearCar(){ const w = Walk.where, a = carAt(); return !!(w && a && !Walk.life.busy && Math.hypot(w.x - a.x, w.z - a.z) < 3.6 && !Chika.below(w.x, w.z, Walk.life.y)); }
  function carDests(){ const w = Walk.where, L = []; if(!w) return L; if(door) L.push({ n:"家（" + homeOf(P.home).town + "）", x:door.x, z:door.z, home:true });
    const J = P.work && P.work.job; if(J && J.shop && Number.isFinite(J.shop.x) && (J.shop.x || J.shop.z)) L.push({ n:"勤め先（" + J.shop.name + "）", x:J.shop.x, z:J.shop.z, pay:J.shop.kind !== "mall" });
    (SPOTS || []).forEach(s => L.push({ n:s.name, x:s.x, z:s.z, pay:s.kind !== "mall" }));
    for(const k of ["super", "conv"]) (SHOPS || []).filter(q => q.kind === k).map(q => ({ q, d:Math.hypot(q.x - w.x, q.z - w.z) })).sort((a, b) => a.d - b.d).slice(0, 2).forEach(({ q }) => L.push({ n:q.name, x:q.x, z:q.z }));
    L.forEach(d => { d.km = Math.hypot(d.x - w.x, d.z - w.z) * 1.35 / 1000; d.min = Math.max(3, Math.round(d.km / 22 * 60) + 3); }); return L.filter(d => d.km > 0.15); }
  function carBack(){ const C = P.car, it = C && carOf(C.id); if(!it) return 0; return Math.round(it.p * ((C.d != null && dayIdx() - C.d < 30 && !C.start) ? 0.7 : C.id === "kei_used" ? 0.35 : 0.55)); }
  // 着いた所: 行き先の建物の近くで、人が立てる地面（建物の真ん中の点しか分からない所は、まわりを広く探す）
  function arrivePt(x, z){ const L = Walk.life.landing; if(!L) return null; let p = L(x, z); if(p) return p;
    for(let r = 8; r <= 60; r += 4) for(let a = 0; a < 16; a++){ const an = a / 16 * Math.PI * 2; p = L(x + Math.sin(an) * r, z + Math.cos(an) * r); if(p && Car.pedestrianSurface(p.x, p.z) !== 9) return p; } return null; }
  function carPark(){ const C = P.car; if(!C || !C.paid) return 0; const h = Math.max(0, (S.clock - C.paid) / 3600), fee = Math.min(1200 * Math.ceil(Math.max(1, h) / 24), Math.ceil(Math.max(0.01, h)) * 200); return fee; }
  function payPark(fee){ if(!(fee > 0)) return true; let cash = Math.min(P.money, fee); P.money -= cash; let rest = fee - cash; if(rest > 0 && P.ic && P.ic.bal >= rest){ P.ic.bal -= rest; rest = 0; }
    if(rest > 0){ P.money += cash; toast("駐車料金 " + yen(fee) + " が払えません。ATM でおろしてください。", 5200); return false; } logMoney("コインパーキング", -fee, "駐車料金"); return true; }
  function carGo(d){ const C = P.car, it = carOf(C.id), fee = carPark();
    const target=d.home?carHomeSpot():carSpot(d.x,d.z,null,85); if(!target){toast("道路につながる駐車場所が見つかりませんでした。行き先を変更してください。");return;} const L = Math.max(0.0001, d.km), liters = L / it.eff;
    if(fuelOf(C).L < liters){ toast("ガソリンが足りません（残り " + fuelOf(C).L.toFixed(1) + " L・必要 約 " + liters.toFixed(1) + " L）。自分で運転して、近くのガソリンスタンドで給油してください。", 6000); return; }
    if(!payPark(fee))return;
    el("life-shop").hidden = true; C.fuel = fuelOf(C).L - liters; C.km = (C.km || 0) + L;   // v283: ガソリンを使う（代金は給油の時）
    fade(true, d.n + " へ運転中…（約 " + d.min + " 分・" + L.toFixed(1) + " km）"); if(carG) carG.visible = false;
    setTimeout(() => { if(!d.home && !arrivePt(d.x, d.z)){ fade(false); C.fuel += liters; C.km -= L; carMesh(); toast(d.n + " のまわりに車を止められる所が見つかりませんでした。ほかの行き先を選んでください。", 5200); return; }
      Clock.skipTo(S.clock + d.min * 60); let at = null;
      if(d.home){ C.at = null; C.paid = 0; at = carHomeSpot(); Walk.life.teleport(door.x, door.z, outYaw(door), door.y); }
      else { const p = arrivePt(d.x, d.z), ax = p ? p.x : d.x, az = p ? p.z : d.z, sp = target; C.at = sp; C.paid = d.pay ? S.clock : 0; at = C.at;
        const landing=arrivePt(sp.x+Math.cos(sp.yaw)*2,sp.z-Math.sin(sp.yaw)*2)||p;if(landing) Walk.life.teleport(landing.x,landing.z,Math.atan2(d.x-landing.x,d.z-landing.z),landing.y); }
      statAdd2(-1, -Math.min(10, d.min / 6)); xpAdd(Math.min(20, 4 + Math.round(L * 2)), "運転"); carMesh(); fade(false);
      toast(d.n + " に着きました（約 " + d.min + " 分）。" + (d.home ? "家の駐車場に止めました。" : d.pay ? "近くのコインパーキングに止めました（1 時間 200 円の目安）。" : "お店の駐車場に止めました。"), 5600); hudTick(true); save("car"); }, 1300); }
  /* v273: 自分の車に乗って、道路を実際に走る（「車で自由に走る」と同じ運転の仕組み。車体は自分の車、大きさと軸距は実際の車に合わせる）
     止めた所: 家の駐車場のそば → 家の駐車場、お店のそば → お店の駐車場、道路の上 → 路上（注意だけ）、それ以外 → コインパーキング（次に乗る時に払う） */
  let drv = null;
  function carDims(v){ const sp = (Veh.SPEC || {})[v] || {}, wh = sp.wheels || {}, zf = Number.isFinite(wh.zf) ? wh.zf : 1.3, zr = Number.isFinite(wh.zr) ? wh.zr : -1.3, kei = !!sp.kei;
    return { len:sp.L || 4.4, wid:sp.W || 1.75, L:zf - zr, rear:-zr, vmax:(kei ? 125 : 165) / 3.6, drive:kei ? 2.7 : v === "minivan" ? 3.0 : 3.4 }; }
  const driving = () => mode === "drive";
  function noDrive(){ if(!driving()) return false; toast("運転中はできません。止まってから F で車を降りてください。", 4200); return true; }
  function driveStart(){
    carNorm(); const C = P.car, it = C && carOf(C.id), at = carAt(); if(!it || mode !== "out" || drv) return; if(!at){toast("道路につながる駐車場が見つかりません。車の位置を確認できませんでした。");return;}
    if(typeof Car.lifeProfile !== "function" || typeof Walk.life.drive !== "function"){ toast("この版では運転できません。"); return; }
    if(fuelOf(C).L < 0.3){ roadService(); return; }
    if(!payPark(carPark())) return;
    gsLoad(); drvOut = false; drvLow = fuelOf(C).L < fuelOf(C).T * 0.12;
    let ext = null; try { ext = Veh.hi(it.v, { color:new THREE.Color(C.col) }); ext.userData.hiU = ext.userData; } catch(e){ toast("車を用意できませんでした。"); return; }
    el("life-shop") && (el("life-shop").hidden = true); { const m = el("life-menu"); if(m) m.hidden = true; } { const pp = el("life-prompt"); if(pp){ pp.hidden = true; pp._lab = ""; } }
    Car.C.odo = 0; Car.lifeProfile(carDims(it.v)); Car.setProfile("life", ext); Car.C.onDriverView = null; Car.start();
    const K = Car.C; K.x = at.x; K.z = at.z; K.yaw = at.yaw; K.h = Car.hAt(at.x, at.z); K.v = 0; K.gear = "D"; K.wheel = 0;
    drv = { x:at.x, z:at.z, km:0, L:0, t0:S.clock, n:it.n.replace(/（.*）/, "") }; if(carG) carG.visible = false;
    C.paid = 0; S.mode = "car"; Walk.life.drive(true); mode = "drive"; document.body.classList.add("life-drive");
    const ui = document.getElementById("carui"); if(ui) ui.classList.add("on"); const lb = document.getElementById("car-mode-lbl"); if(lb) lb.textContent = drv.n + "で走る";
    { const g = navGuide(), d = navCar || (g && g.dest.n !== "止めた車" ? g.dest : null); if(g) WalkNav.stop(); navCar = d ? { n:d.n, x:d.x, z:d.z } : null; if(d && typeof Nav !== "undefined") Nav.setTarget({ x:d.x, z:d.z, name:d.n, r:30, kind:"drop" }, "user"); }
    toast("運転を始めました。W か ↑ でアクセル、S か ↓ でブレーキ（止まって押し続けるとバック）、← → でハンドル、V で運転席の視点。止まってから F で降ります。", 8000); hudTick(true); }
  function driveTick(dt){ const K = Car.C; if(!drv || !K.active) return;
    const d = Math.hypot(K.x - drv.x, K.z - drv.z); if(d < 40) drv.km += d / 1000; drv.x = K.x; drv.z = K.z;   // 「道路に戻る」で動いた分は数えない
    { const C = P.car, it = carOf(C.id), f = fuelOf(C); if(d < 40 && it){ C.fuel = Math.max(0, f.L - d / 1000 / it.eff); drv.L += d / 1000 / it.eff; } K.fuel = fuelOf(C).L / f.T;   // v338: 車内の燃料計
        // v283: ガソリンを使う
      if(C.fuel <= 0){ K.v *= Math.pow(0.35, dt || 0.016); if(!drvOut){ drvOut = true; toast("ガス欠です。車が止まります。止まったら F で降り、スマホの「車」からロードサービスを呼べます。", 7000); } }
      else if(C.fuel < f.T * 0.12 && !drvLow){ drvLow = true; const g = gsNearest(K.x, K.z); toast("ガソリンが残り少なくなりました（" + C.fuel.toFixed(1) + " L）。" + (g ? "近くのガソリンスタンド: " + g.n + "（約 " + Math.round(g.d) + " m）。止まって F で給油できます。" : ""), 6500); } }
    if(carG && carG.visible) carG.visible = false;
    const p = el("life-prompt"); if(p){ const g = Math.abs(K.v) < 1.2 && nearGS(K.x, K.z), lab = g ? "給油する（" + g.n + "）・降りる" : Math.abs(K.v) < 1.2 ? "車を降りる" : "止まってから F で降りる"; if(p._lab !== lab){ p._lab = lab; p.innerHTML = "<kbd>F</kbd>" + esc(lab); } if(p.hidden) p.hidden = false; } }
  function nearStore(x, z){ return (SHOPS || []).some(q => Math.hypot(q.x - x, q.z - z) < 60) || (SPOTS || []).some(q => q.kind === "mall" && Math.hypot(q.x - x, q.z - z) < 140); }
  function driveEnd(){ const K = Car.C; if(!drv) return;
    if(Math.abs(K.v) > 1.2){ toast("止まってから降りてください（S か ↓ でブレーキ）。", 3600); return; }
    const C = P.car, it = carOf(C.id), x = K.x, z = K.z, yaw = K.yaw, off = carDims(it.v).wid / 2 + 0.75, rx = -Math.cos(yaw), rz = Math.sin(yaw);   // 右ハンドル: 運転席は右側
    let pt = null; for(const sd of [1, -1]){ const q = Walk.life.landing(x + rx * off * sd, z + rz * off * sd); if(q && Math.hypot(q.x - x, q.z - z) < off + 3){ pt = q; break; } }
    if(!pt) pt = arrivePt(x, z);
    if(!pt){ toast("ここでは車から降りられません。少し動いてから、もう一度 F を押してください。", 4800); return; }
    const hs = carHomeSpot(), home = !!(hs && Math.hypot(x - hs.x, z - hs.z) < 3.0 && !parkRoad(x,z)), road = Car.inG(x, z) && Car.kindAt(x, z, K.h) === 1, shop = !home && !road && nearStore(x, z);
    let msg;
    if(home){ C.at = null; C.paid = 0; msg = "家の駐車場に止めました。"; }
    else { C.at = { x, z, yaw }; C.paid = road || shop ? 0 : S.clock; msg = road ? "道路の上に止めました。長く止めると駐車違反になります。家の駐車場か、お店・コインパーキングに止めましょう。" : shop ? "お店の駐車場に止めました。" : "コインパーキングに止めました（1 時間 200 円の目安。次に乗る時に払います）。"; }
    const km = drv.km, min = Math.max(1, Math.round((S.clock - drv.t0) / 60)), usedL = drv.L || 0; C.km = (C.km || 0) + km;   // v283: ガソリン代は給油の時に払う
    if(typeof Nav !== "undefined" && Nav.active) Nav.clear("user");
    Car.stop(); Car.C.fuel = undefined; const used = Car.rig(); Car.setProfile("sedan"); if(used && used.dispose) used.dispose(); Car.C.onDriverView = null; { const ui = document.getElementById("carui"); if(ui) ui.classList.remove("on"); }
    S.mode = "walk"; Walk.life.drive(false); Walk.life.teleport(pt.x, pt.z, yaw, pt.y);   // 車と同じ向きに立つ（後ろからの視点が車の中に入らない）
    mode = "out"; document.body.classList.remove("life-drive"); drv = null; if(navCar){ const d = navCar, L = Math.hypot(d.x - pt.x, d.z - pt.z); navCar = null; if(L > 14 && L < 1500){ navBack = d; setTimeout(() => { if(mode === "out" && !navGuide()) WalkNav.go(d, "walk"); }, 900); } } { const p = el("life-prompt"); if(p){ p.hidden = true; p._lab = ""; } }
    if(km > 0.05){ statAdd2(-1, -Math.min(8, min / 8)); xpAdd(Math.min(30, 3 + Math.round(km * 3)), "運転"); if(!(P.mem || []).some(m => m.n === "自分の車で走った")) memAdd("自分の車で走った", km.toFixed(1) + " km"); }
    carMesh(); hudTick(true); save("car"); toast(msg + "（" + km.toFixed(1) + " km・約 " + min + " 分・ガソリン " + usedL.toFixed(1) + " L 使用・残り " + fuelOf(C).L.toFixed(1) + " L）", 6000); }
  // v283: ガス欠の時のロードサービス（10 L 運んでもらう。作業料とガソリン代はシミュレーター用の目安）
  function roadService(){ const C = P.car, a = 8800 + 10 * GAS_L * 1.2;
    ask("ガソリンがありません。ロードサービスを呼んで 10 L 入れてもらいますか？ " + yen(Math.round(a)) + "（作業料・ガソリン代の目安、カード払い）。来るまで約 1 時間かかります。", "呼ぶ", "やめる").then(ok => { if(!ok) return;
      if(P.bank < a){ toast("銀行のお金が足りません。", 4000); return; } P.bank -= Math.round(a); logMoney("ロードサービス", -Math.round(a), "ガソリン 10 L"); C.fuel = fuelOf(C).L + 10; drvOut = false;
      Clock.skipTo(S.clock + 3600); hudTick(true); save("gas"); toast("ロードサービスが来て、ガソリンを 10 L 入れてくれました。近くのガソリンスタンドで給油しましょう。", 6000); }); }
  function carPanel(){ if(noDrive()) return; carNorm(); const lv = lvOf(P.xp || 0), C = P.car, it = C && carOf(C.id), near = mode !== "in" && nearCar();
    let h = '<div class="ls-h"><b>車</b><button type="button" data-x>閉じる</button></div>';
    if(C){ h += '<small>' + esc(it.n) + "（" + esc((CAR_COL.find(c => c[1] === C.col) || ["", ""])[0]) + "）・走った距離 " + (C.km || 0).toFixed(1) + " km・ガソリン " + fuelOf(C).L.toFixed(1) + " / " + fuelOf(C).T + " L（約 " + Math.round(fuelOf(C).L * it.eff) + " km 走れます。給油は町のガソリンスタンドで）" + (C.gas ? "・前の月までのガソリン代 " + yen(C.gas) + "（27 日に引き落とし）" : "") + "<br>毎月: 駐車場 " + yen(homeOf(P.home).parkFee || 0) + "・任意保険 " + yen(it.ins) + "。自動車税 " + yen(it.tax) + "（毎年 5 月 31 日）</small>";
      if(near){ h += '<div class="ls-row"><span>自分で運転する<i>道路を実際に走ります。止めた所に車が残ります（お店・家の駐車場は無料、それ以外は 1 時間 200 円の目安）</i></span><span><button type="button" data-cdrive="1">乗る</button></span></div><b>行き先を選んで向かう（運転を早送り）</b>'; carDests().forEach((d, i) => { h += '<div class="ls-row"><span>' + esc(d.n) + "<i>約 " + d.km.toFixed(1) + " km・" + d.min + " 分・ガソリン代 約 " + yen(Math.round(d.km / it.eff * GAS)) + (d.pay ? "・駐車場 1 時間 200 円の目安" : "") + "</i></span><span><button type=\"button\" data-cgo=\"" + i + "\">行く</button></span></div>"; }); }
      else h += "<small>出かける時は、車のそばで F を押すか、ここを開いてください。" + (C.at ? "車は出かけた先に止めてあります。" : "車は家の駐車場にあります。") + "</small>";
      if(fuelOf(C).L < 0.3) h += '<div class="ls-row"><span>ロードサービスを呼ぶ<i>ガス欠の時、ガソリンを 10 L 運んでもらえます</i></span><span><button type="button" data-crs="1">呼ぶ</button></span></div>';
      h += '<div class="ls-row"><span>車を売る<i>今の車は約 ' + yen(carBack()) + " で引き取ってもらえます</i></span><span><button type=\"button\" data-csell=\"1\">売る</button></span></div><b>買いかえる</b><small>今の車を下取りに出して、差額を銀行から払います。</small>"; }
    else h += "<small>車を持つと、行き先を選んで運転して出かけられます。銀行から払い、諸費用（約 8%）がかかります。毎月の駐車場代・保険、毎年の自動車税もかかります。値段はシミュレーター用の目安です。</small>";
    {
      CARS.forEach(c => { const lock = lv < c.lv; h += '<div class="ls-row"><span>' + esc(c.n) + "<i>" + yen(c.p) + "＋諸費用 " + yen(Math.round(c.p * 0.08)) + "・燃費 " + c.eff + " km/L・保険 月 " + yen(c.ins) + "・税 年 " + yen(c.tax) + "</i></span><span>" + (lock ? "<b>Lv " + c.lv + " から</b>" : CAR_COL.map(k => '<button type="button" data-cbuy="' + c.id + '" data-col="' + k[1] + '">' + k[0] + "</button>").join("")) + "</span></div>"; }); }
    if(C&&!near){const a=carAt();if(a)h+='<button type="button" data-cwalk="1">車の駐車場所まで徒歩で案内</button>';} const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { car:true }; sp.innerHTML = h;
    sp.onclick = (e) => { const t = e.target; if(t.closest("[data-x]")){ sp.hidden = true; return; }
      if(t.closest("[data-cwalk]")){const a=carAt();if(a){sp.hidden=true;navGo({n:"車の駐車場所",x:a.x,z:a.z,k:"car"});}return;} if(t.closest("[data-crs]")){ sp.hidden = true; roadService(); return; }
      const b = t.closest("[data-cbuy]"); if(b){ const c = carOf(b.dataset.cbuy), tot = Math.round(c.p * 1.08), cn = (CAR_COL.find(k => k[1] === b.dataset.col) || [""])[0], back = C ? carBack() : 0;
        if(mode === "in"){ toast("外にいる時に手続きしてください。"); return; } if(P.bank + back < tot){ toast("銀行のお金が " + yen(tot - back - P.bank) + " 足りません。", 4200); return; }
        ask(c.n + "（" + cn + "）を " + yen(tot) + "（諸費用込み）で買いますか？ " + (C ? "今の車の下取り " + yen(back) + " を引いた " + yen(tot - back) + " を" : "") + "銀行から払い、家の駐車場に届きます。駐車場代は月 " + yen(homeOf(P.home).parkFee || 0) + " です。", "買う", "やめる").then(ok => { if(!ok) return;
          if(C){ if(C.gas) (P.bills = P.bills || []).push({ n:"ガソリン代（カード）", a:C.gas, d:dayIdx() }); P.bank += back; logMoney("車の下取り", back, C.kind || ""); }
          P.bank -= tot; logMoney("車の購入", -tot, c.n); P.car = { id:c.id, col:b.dataset.col, kind:c.n.replace(/（.*）/, "") + "（" + cn + "）", d:dayIdx(), km:0, gas:0, at:null, paid:0 }; carMesh(); memAdd("車を買った", c.n); msgAdd("車のお店", "ご購入ありがとうございました。家の駐車場にお届けしました。安全運転でお出かけください。"); xpAdd(250, "車を買った"); save("car"); carPanel(); }); return; }
      if(t.closest("[data-cdrive]")){ driveStart(); return; }
      const g = t.closest("[data-cgo]"); if(g){ const d = carDests()[+g.dataset.cgo]; if(d) carGo(d); return; }
      if(t.closest("[data-csell]")){ const back = carBack();
        ask(it.n + " を " + yen(back) + " で売りますか？ 今月のガソリン代 " + yen(C.gas || 0) + " は引き落としのまま残ります。", "売る", "やめる").then(ok => { if(!ok) return; if(C.gas) (P.bills = P.bills || []).push({ n:"ガソリン代（カード）", a:C.gas, d:dayIdx() });
          P.bank += back; logMoney("車の売却", back, it.n); P.car = null; carMesh(); save("car"); carPanel(); }); } }; }
  // スマホを開く・閉じる（T キーと右上のボタン）
  function phoneKey(){ const sp = el("life-shop"); if(sp && !sp.hidden && sp.classList.contains("oka-phone")){ if(sp._o && sp._o.nav && typeof WalkNav !== "undefined" && WalkNav.ui) WalkNav.ui.hide(); sp.hidden = true; return; } const m = el("life-menu"); if(m) m.hidden = true; phonePanel(); try { document.exitPointerLock && document.exitPointerLock(); } catch(e){} }
  // スマホ（メッセージとストーリー）
  function phonePanel(){ storyInit(); const s = STORY[P.story.i], L = (P.msgs || []).slice(-12).reverse(), nw = new Set(L.filter(m => m.n)); (P.msgs || []).forEach(m => { m.n = 0; });
    // v275: スマホのホーム画面（アプリの並び・いまの章と暮らしレベル・メッセージ）。見た目は okaui.css の .oka-phone
    const xp = P.xp || 0, lv = lvOf(xp), pct = lv >= LV_MAX ? 100 : Math.round(100 * (xp - lvNeed(lv)) / Math.max(1, lvNeed(lv + 1) - lvNeed(lv)));
    const app = (k, ic, bg, lab) => '<button type="button" data-app="' + k + '"><i style="background:' + bg + '">' + ic + "</i>" + lab + "</button>";
    goL = []; const NP = navPlaces(), g = navGuide(), qk = [[NP.find(q => q.k === "home"), "家へ帰る"], [NP.find(q => q.k === "iv"), "面接へ"], [NP.find(q => q.k === "work"), "仕事へ"], [{ n:"岡山駅", x:-74, z:-17, station:"岡山" }, "岡山駅へ"]].filter(q => q[0]);
    let h = '<div class="ls-h"><b>ホーム</b><button type="button" data-x>閉じる</button></div>' + (driving() ? "" : (g ? '<button type="button" class="lp-now" data-app="nav"><b>' + esc(g.dest.n) + " へ案内中</b><small>" + hm(g.arr) + " ごろ着く見込み・押すと行き方を見られます</small></button>" : '<button type="button" class="lp-q" data-app="nav">行き先を探す</button>') +
      '<div class="oka-go">' + qk.map(q => { goL.push(q[0]); return '<button type="button" data-go="' + (goL.length - 1) + '">' + q[1] + "</button>"; }).join("") + "</div>") +
      '<div class="oka-apps">' + app("menu", "👜", "#e0663a", "持ち物・お金") + app("warp", "⚡", "#c8344a", "緊急ワープ") + app("work", "💼", "#2f7fd8", "仕事") + app("house", "🏠", "#2fa36b", "住まい") + app("furn", "🛋", "#b0743a", "家具の通販") + app("car", "🚗", "#5a6474", "車") + app("nav", "🧭", "#1f8fd6", "ナビ") + app("shops", "🏪", "#c9487a", "お店") + app("save", "💾", "#7a59c9", "保存") + "</div>" +
      '<div class="oka-story"><small>' + esc(lvLine()) + "・ストーリー " + P.story.done.length + " / " + STORY.length + " 章</small>" +
      (s ? "<strong>" + esc(s.t) + "</strong><small>" + esc(s.g) + "</small>" + goBtns(placesIn(s.g)) : "<strong>ストーリーはすべて終わりました</strong><small>ここからは自由に暮らしてください。</small>") + '<div class="oka-lv"><i style="width:' + pct + '%"></i></div></div>' +
      (driving() ? "" : '<b>次の電車・バス</b><div id="lp-dep"><small>調べています。</small></div>') + "<b>メッセージ</b>" + (L.length ? L.map(m => '<div class="oka-msg' + (nw.has(m) ? " new" : "") + '"><i>' + esc(String(m.f || "?").slice(0, 1)) + "</i><div><b>" + esc(m.f) + "<small>" + esc(dateText(m.d).replace(/（.）/, "")) + " " + hm(m.t) + "</small></b><p>" + esc(m.x) + "</p>" + goBtns(placesIn(m.x, m.f)) + "</div></div>").join("") : "<small>まだありません</small>");
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { phone:true }; sp.innerHTML = h;
    depsFill(true); sp.onclick = (e) => { if(e.target.closest("[data-x]")) sp.hidden = true; if(goClick(e)) return; const a = e.target.closest("[data-app]"); if(!a) return; const k = a.dataset.app;
      if(k === "warp") warpPanel(); else if(k === "furn") furnPanel(); else if(k === "nav") navPanel(); else if(k === "shops") shopsPanel(); else if(k === "car") carPanel(); else if(k === "work") workPanel(); else if(k === "house") housePanel();
      else if(k === "menu"){ sp.hidden = true; const m = el("life-menu"); if(m) m.hidden = true; lifeMenu(); }
      else if(k === "save") toast(save("manual") ? "枠 " + slot + " に保存しました。" : "保存できませんでした（ブラウザの保存領域がいっぱいか、使えません）。");
      { const s2 = el("life-shop"); if(s2 && !s2.hidden && k !== "menu" && k !== "save"){ s2._o = s2._o || {}; s2._o.phone = true; } } }; hudTick(true); }   // スマホから開いた札は、店の中でも閉じない
  const unread = () => (P.msgs || []).filter(m => m.n).length;
  /* ---------- 仕事・給料・家賃・公共料金（v255） ----------
     求人は家の近くの実在の位置のコンビニ・スーパー。応募すると翌日 10:00〜12:00 にその店で面接、受かると次の日からシフト。
     シフトの時刻にその店へ行き、レジで「タイムカードを押す」と終わりの時刻まで時間が進む（Clock.skipTo）。
     時給は岡山県の最低賃金 1,104 円（2026 年 10 月から、岡山労働局の答申）より少し上の目安。給料は月末締め・翌月 25 日に銀行へ。
     家賃は毎月 27 日に翌月分を、電気・ガス・スマホは 26 日、水道は 2 か月ごとに、国民年金（令和 8 年度 17,920 円）と国民健康保険（目安）は月末に、銀行から引き落とし。
     残高が足りない時は払込票になり、コンビニのレジか郵便局の貯金の窓口で現金で払える。金額はすべてシミュレーター用の目安。 */
  const JOBS = [
    { id:"conv_day", n:"コンビニ店員（昼）", kind:"conv", wage:1120, s:9, e:14, days:[1, 2, 4, 5] },
    { id:"conv_eve", n:"コンビニ店員（夕方）", kind:"conv", wage:1150, s:17, e:22, days:[1, 3, 5, 6] },
    { id:"sup_am", n:"スーパーの品出し（朝）", kind:"super", wage:1110, s:8, e:13, days:[1, 2, 3, 5] },
    { id:"sup_reg", n:"スーパーのレジ", kind:"super", wage:1130, s:13, e:18, days:[0, 2, 4, 6] },
    // v269: レベル 5 からの正社員・契約社員（勤め先は駅の中・地下街・モール。スタッフ入口でタイムカードを押す）。時給に直した目安
    { id:"sanste_staff", n:"さんすて岡山 おみやげ売り場（正社員）", kind:"sanste", wage:1480, s:9, e:18, days:[1, 2, 3, 4, 5], full:true, lv:5 },
    { id:"mall_staff", n:"イオンモール 専門店の販売（正社員）", kind:"mall", wage:1420, s:10, e:19, days:[0, 2, 3, 5, 6], full:true, lv:5 },
    { id:"chika_cafe", n:"地下街のカフェ（契約社員）", kind:"chika", wage:1260, s:7, e:15, days:[1, 2, 4, 5, 6], full:true, lv:5 } ];
  // 中のスタッフ入口（x,z は立つ場所、dx,dz,ry は壁の扉）
  const JOB_AT = { sanste:{ n:"さんすて岡山" }, chika:{ n:"岡山駅地下街" }, mall:{ x:-15.0, z:-94.0, dx:-15.98, dz:-94.0, ry:Math.PI / 2, n:"イオンモール岡山" } };
  const jobOf = (id) => JOBS.find(j => j.id === id);
  const dayIdx = () => P.day + Math.floor(S.clock / 86400), tod = () => ((S.clock % 86400) + 86400) % 86400;
  const wdOf = (day) => new Date(DAY0 + day * 86400000).getUTCDay();
  const ymOf = (day) => { const d = new Date(DAY0 + day * 86400000); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };
  const sameShop = (a, b) => a && b && a.kind === b.kind && (!!JOB_AT[a.kind] || Math.hypot(a.x - b.x, a.z - b.z) < 6);
  function workInit(){ P.log = P.log || []; P.work = P.work || { job:null, iv:null, on:null, miss:0, late:0, earn:{}, hist:[] }; P.bills = P.bills || []; if(P.proc == null) P.proc = P.day; }
  function offers(){ if(!SHOPS || !door) return [];
    const near = (kind) => SHOPS.filter(q => q.kind === kind).map(q => ({ q, d:Math.hypot(q.x - door.x, q.z - door.z) })).sort((a, b) => a.d - b.d).slice(0, 3);
    const L = []; for(const j of JOBS){ const c = near(j.kind); c.forEach((o, i) => { if(i === (j.id.length + P.day) % Math.max(1, c.length) || i === 0) L.push({ j, shop:{ kind:o.q.kind, name:o.q.name, x:o.q.x, z:o.q.z }, d:o.d }); }); }
    return L.filter((o, i, a) => a.findIndex(q => q.j.id === o.j.id && sameShop(q.shop, o.shop)) === i).slice(0, 8); }
  const daysText = (L) => L.map(i => WD[i]).join("・");
  function shiftText(J){ return daysText(J.days) + " " + J.s + ":00〜" + J.e + ":00"; }
  function nextShift(){ const W = P.work, J = W.job && jobOf(W.job.id); if(!J) return null; const d0 = dayIdx();
    for(let k = 0; k < 8; k++){ const d = d0 + k; if(d < W.job.from || !J.days.includes(wdOf(d))) continue; if(W.hist.some(h => h.d === d)) continue; if(k === 0 && tod() > J.s * 3600 + 3600) continue; return { d, s:J.s * 3600, e:J.e * 3600 }; } return null; }
  function jobLine(){ workInit(); const W = P.work, J = W.job && jobOf(W.job.id); if(J){ const n = nextShift(); return esc(J.n) + "（" + esc(W.job.shop.name) + "）・次は " + (n ? dateText(n.d) + " " + J.s + ":00" : "なし"); } if(W.iv) return "面接: " + dateText(W.iv.d) + " 10:00〜12:00・" + esc(W.iv.shop.name); return "仕事はまだありません"; }
  function workPanel(){
    workInit(); const W = P.work, J = W.job && jobOf(W.job.id), jobWait = !J && !W.iv && !(SHOPS && SHOPS.length); let h = '<button type="button" class="ls-x" data-x aria-label="閉じる">×</button>';
    if(J){ const n = nextShift(); h += "<b>仕事</b><small>" + esc(J.n) + "・" + esc(W.job.shop.name) + "<br>時給 " + yen(J.wage) + "・" + shiftText(J) + "<br>次のシフト: " + (n ? dateText(n.d) + " " + J.s + ":00" : "なし") + "<br>今月の分 " + yen(W.earn[ymOf(dayIdx())] || 0) + "（月末締め・翌月 25 日に銀行へ）<br>欠勤 " + W.miss + " 回・遅刻 " + W.late + " 回（欠勤 3 回でやめさせられます）</small>" + (jobShop() ? '<button type="button" data-wgo="work">職場への行き方</button>' : "") + '<button type="button" data-quit="1">仕事をやめる</button>'; }
    else if(W.iv){ h += "<b>面接の予定</b><small>" + esc(W.iv.n) + "<br>" + esc(W.iv.shop.name) + "・" + dateText(W.iv.d) + " 10:00〜12:00<br>時間内に" + (JOB_AT[W.iv.shop.kind] ? "スタッフ入口" : "その店") + "へ行き、" + (JOB_AT[W.iv.shop.kind] ? "" : "レジで") + "「面接を受ける」を選んでください。</small>" + (navPlaces().some(q => q.k === "iv") ? '<button type="button" data-wgo="iv">店への行き方</button>' : "") + '<button type="button" data-ivx="1">面接を取り消す</button>'; }
    else { const L = offers(); h += "<b>求人（家の近く）</b><small>時給は岡山県の最低賃金 1,104 円より少し上の目安です。応募すると、次の日にその店で面接があります。</small>" +
      (L.length ? L.map((o, i) => '<div class="ls-row"><span>' + esc(o.j.n) + "<i>" + esc(o.shop.name) + "・家から約 " + (Math.round(o.d / 100) / 10) + " km・" + shiftText(o.j) + "</i></span><span>" + yen(o.j.wage) + ' <button type="button" data-apply="' + i + '">応募</button></span></div>').join("") : jobWait ? "<small>求人を読み込み中です。読めたら、ここに出ます。</small>" : "<small>家の近くには、いま求人がありません。</small>");
      const lv = lvOf(P.xp || 0); h += "<b>正社員・契約社員の求人（レベル 5 から）</b><small>勤め先は駅の中・地下街・モールです。面接とタイムカードは、その場所のスタッフ入口で。時給は月給を時間で割った目安です。</small>" +
        JOBS.filter(j => j.full).map(j => '<div class="ls-row"><span>' + esc(j.n) + "<i>" + esc(JOB_AT[j.kind].n) + "・" + shiftText(j) + "</i></span><span>" + yen(j.wage) + " " + (lv >= j.lv ? '<button type="button" data-fapply="' + j.id + '">応募</button>' : "<b>Lv " + j.lv + " から</b>") + "</span></div>").join(""); }
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { work:true, workWait:jobWait }; sp.innerHTML = h;
    sp.onclick = (e) => { const t = e.target;
      if(t.closest("[data-x]")){ sp.hidden = true; return; }
      const wg = t.closest("[data-wgo]"); if(wg){ if(!noDrive()) navGo(navPlaces().find(q => q.k === wg.dataset.wgo)); return; }
      const ap = t.closest("[data-apply]"); if(ap){ const o = offers()[Number(ap.dataset.apply)]; if(!o) return; W.iv = { id:o.j.id, n:o.j.n, shop:o.shop, d:dayIdx() + 1 }; save("job"); hudTick(true); toast(o.shop.name + " に応募しました。" + dateText(W.iv.d) + " 10:00〜12:00 に店で面接です。"); workPanel(); return; }
      const fa = t.closest("[data-fapply]"); if(fa){ const j = jobOf(fa.dataset.fapply); if(!j) return; const sp0 = (SPOTS || []).find(q => q.id === (j.kind === "mall" ? "aeon" : "chika"));
        W.iv = { id:j.id, n:j.n, shop:{ kind:j.kind, name:JOB_AT[j.kind].n, x:sp0 ? sp0.x : 0, z:sp0 ? sp0.z : 0 }, d:dayIdx() + 1 }; save("job"); hudTick(true);
        toast(JOB_AT[j.kind].n + " の求人に応募しました。" + dateText(W.iv.d) + " 10:00〜12:00 に、" + (j.kind === "mall" ? "中" : "地下の通路") + "のスタッフ入口で面接です。", 6000); workPanel(); return; }
      if(t.closest("[data-ivx]")){ W.iv = null; save("job"); workPanel(); return; }
      if(t.closest("[data-quit]")){ ask("仕事をやめますか？ 今月の分の給料は、翌月 25 日に振り込まれます。", "やめる", "続ける").then(ok => { if(ok){ W.job = null; save("job"); toast("仕事をやめました。"); workPanel(); } }); return; } };
  }
  // レジで: 面接・タイムカード
  function registerJob(at){ workInit(); const W = P.work, here = at || place && place.shop, d = dayIdx(), t = tod();
    if(W.on){ toast("勤務中です（" + hm(W.on.to) + " まで）。"); return true; }
    if(W.iv && sameShop(W.iv.shop, here)){ if(d === W.iv.d && t >= 10 * 3600 && t <= 12 * 3600){ ask("面接を受けますか？", "受ける", "やめておく").then(ok => { if(!ok) return; fade(true, "面接中…"); setTimeout(() => { const J = jobOf(W.iv.id); W.job = { id:J.id, shop:W.iv.shop, from:d + 1 }; W.iv = null; W.miss = 0; /* v262: 欠勤はその仕事ごとに数える */ statAdd2(-3, -6); save("job"); fade(false); toast("採用です。" + dateText(d + 1) + " から、" + shiftText(J) + " の勤務です。", 5200); hudTick(true); }, 900); }); return true; }
      if(!basket.length && (d < W.iv.d || (d === W.iv.d && t < 10 * 3600))){ toast("面接は " + dateText(W.iv.d) + " 10:00〜12:00 です。"); return true; } }
    const J = W.job && jobOf(W.job.id); if(!J || !sameShop(W.job.shop, here)) return false;
    const info = (m) => { if(basket.length) return false; toast(m); return true; };   // かごに品物がある時は、ふつうのお会計を先に
    if(d < W.job.from || !J.days.includes(wdOf(d))) return info("今日はシフトの日ではありません（" + shiftText(J) + "）。");
    if(W.hist.some(h => h.d === d)) return info("今日の仕事はもう終わっています。");
    const s0 = J.s * 3600, e0 = J.e * 3600;
    if(t < s0 - 1800) return info("シフトは " + J.s + ":00 からです。30 分前から入れます。");
    if(t > s0 + 3600) return info("1 時間以上の遅刻なので、今日は入れません（欠勤になります）。");
    if(basket.length){ toast("仕事の前に、かごの品物のお会計をすませてください。"); return false; }
    const late = t > s0 + 300, from = Math.max(t, s0), hrs = Math.max(0, (e0 - from) / 3600);
    ask((late ? "遅刻です（" + hm(t) + "）。" : "") + "タイムカードを押して働きますか？ " + J.e + ":00 まで（" + hrs.toFixed(1) + " 時間・" + yen(Math.floor(hrs * J.wage)) + "）。現実の時間で働くので、押したあとはゲームを閉じても大丈夫です。", "働く", "まだ").then(ok => { if(!ok) return;
      W.on = { d, from, to:e0, wage:J.wage, late, at:Date.now() }; if(late) W.late++; save("work"); workUI(true); toast("タイムカードを押しました。" + J.e + ":00 まで勤務です。", 4200); });
    return true; }
  // 勤務中: 終わりの時刻（現実）を過ぎたら給料をためる。早退もできる
  function workUI(on2){ let e = el("life-work"); if(!e){ e = document.createElement("div"); e.id = "life-work"; e.innerHTML = '<p id="lw-t"></p><button type="button" id="lw-x">早退する</button>'; document.body.appendChild(e);
      el("lw-x").addEventListener("click", () => ask("早退しますか？ ここまでの分の給料になります。", "早退する", "続ける").then(ok => { if(ok) workEnd(true); })); } e.hidden = !on2; }
  function workNow(){ const W = P.work, o = W && W.on; if(!o) return null; return (realDay() - o.d) * 86400 + realSec(); }   // 勤務の日の 0 時からの秒
  function workTick(){ const W = P.work, o = W && W.on; if(!o) return; const t = workNow(); workUI(true); const lt = el("lw-t");
    if(lt) lt.textContent = "勤務中（" + hm(o.from) + "〜" + hm(o.to) + "）・あと " + Math.max(0, Math.ceil((o.to - t) / 60)) + " 分・閉じても続きます";
    if(t >= o.to) workEnd(false); }
  function workEnd(early){ const W = P.work, o = W.on; if(!o) return; const t = Math.min(workNow(), o.to), hrs = Math.max(0, (t - o.from) / 3600), pay = Math.floor(hrs * o.wage), ym = ymOf(o.d);
    W.earn[ym] = (W.earn[ym] || 0) + pay; W.hist.push({ d:o.d, h:Math.round(hrs * 10) / 10, p:pay, late:o.late, early:!!early }); if(W.hist.length > 120) W.hist.splice(0, W.hist.length - 120);
    statAdd2(-hrs * 5, -hrs * 9); W.on = null; workUI(false); xpAdd(20 + hrs * 8, "仕事"); save("work"); toast((early ? "早退しました。" : "おつかれさまでした。") + hrs.toFixed(1) + " 時間・" + yen(pay) + "（月末締め・翌月 25 日に銀行へ）", 5200); hudTick(true); }
  function statAdd2(full, en){ statInit(); P.st.full = Math.max(0, Math.min(100, P.st.full + full)); P.st.en = Math.max(0, Math.min(100, P.st.en + en)); }
  // 日が変わったら、過ぎた日の分をまとめて: 欠勤・給料日・引き落とし
  function charge(name, amt, d){ if(P.bank >= amt){ P.bank -= amt; P.log = P.log || []; P.log.push({ d, t:9 * 3600, w:name, a:-amt, x:"引き落とし" }); return true; } P.bills.push({ n:name, a:amt, d }); toast(name + " " + yen(amt) + " を引き落とせませんでした。払込票が届きました（このゲームでは、コンビニのレジか郵便局の貯金の窓口で払えます）。", 5200); return false; }
  function dayProc(){ workInit(); carNorm(); const W = P.work, today = dayIdx(); let msg = [];
    try { seasonDay(new Date(DAY0 + today * 86400000)); } catch(e){ console.warn("season", e); }   // v283: 季節の行事のメッセージ（同じ年に 1 回）
    if(W.on){ const wt = workNow(); if(wt != null && wt >= W.on.to) workEnd(false); }   // v262: 閉じている間に終わったシフトを、先に給料にしてから日付を進める（以前は先に欠勤にされた）
    for(let d = P.proc + 1; d <= today; d++){ const q = new Date(DAY0 + d * 86400000), dd = q.getUTCDate(), m = q.getUTCMonth() + 1, last = new Date(DAY0 + (d + 1) * 86400000).getUTCDate() === 1;
      // 前の日のシフトに行かなかった
      const J = W.job && jobOf(W.job.id), pd = d - 1; if(J && pd >= W.job.from && J.days.includes(wdOf(pd)) && !W.hist.some(h => h.d === pd) && !(W.on && W.on.d === pd)){ W.miss++; W.hist.push({ d:pd, h:0, p:0, miss:true }); msg.push(dateText(pd) + " のシフトを欠勤しました（" + W.miss + " 回目）"); if(W.miss >= 3){ W.job = null; msg.push("欠勤が 3 回になり、仕事をやめさせられました"); } }
      if(W.iv && d > W.iv.d){ msg.push(W.iv.shop.name + " の面接に行かなかったので、応募は取り消されました"); W.iv = null; }
      if(dd === 25){ const prev = (m === 1 ? (q.getUTCFullYear() - 1) * 100 + 12 : q.getUTCFullYear() * 100 + m - 1), a = W.earn[prev] || 0; if(a > 0){ P.bank += a; delete W.earn[prev]; P.log.push({ d, t:9 * 3600, w:"給料", a, x:"振り込み" }); msg.push("給料日です。" + yen(a) + " が銀行に入りました"); } }
      if(dd === 26){ const e = [4, 5, 10, 11].includes(m) ? 3200 : [7, 8, 1, 2].includes(m) ? 5600 : 4300; charge("電気代", e, d); charge("ガス代", [12, 1, 2, 3].includes(m) ? 4200 : 2800, d); charge("スマホ代", 2480, d); if(m % 2 === 0) charge("水道代（2 か月分）", 3900, d); }
      if(dd === 27){ const H0 = homeOf(P.home); if(P.own){ const o = P.own, r = LOAN_R / 12; if(o.bal > 0){ const m2 = Math.min(o.m, Math.round(o.bal * (1 + r))); if(charge("住宅ローン", m2, d)) o.bal = Math.max(0, Math.round(o.bal * (1 + r) - m2)); } if(H0.kanri) charge("管理費・修繕積立金", H0.kanri, d); } else charge("家賃（翌月分）", H0.rent, d);
        if(P.car){ const ci = carOf(P.car.id); if(H0.parkFee) charge("駐車場代", H0.parkFee, d); if(ci) charge("自動車保険", ci.ins, d); if(P.car.gas > 0){ charge("ガソリン代（カード）", P.car.gas, d); P.car.gas = 0; } } }
      if(P.car && m === 5 && dd === 31){ const ci = carOf(P.car.id); if(ci) charge("自動車税", ci.tax, d); }
      { const so = stockDay(); if(so && d === today) msg.push(so); }
      { const sk = sickDay(d, m, d === today); if(sk) msg.push(sk); }   // v294: かぜ
      try { const ny = nengaDay(d, m, dd); if(ny) msg.push(ny); } catch(e){ console.warn("nenga", e); }   // v296: 年賀状
      if(last){ charge("国民年金", 17920, d); charge("国民健康保険（目安）", 2700, d); } }
    if(today > P.proc){ xpAdd(Math.min(5, today - P.proc) * 15, "岡山で暮らした日"); P.proc = today; if(msg.length) { const tx = dateText(today) + " になりました。" + msg.join("。") + "。"; toast(tx, Math.min(16000, Math.max(7000, tx.length * 90))); } save("day"); } return msg.length; }
  function payBills(){ const B0 = P.bills.slice(), tot = B0.reduce((a, b) => a + b.a, 0); if(!tot) return false; if(P.money < tot){ toast("払込票 " + yen(tot) + " に財布のお金が足りません。ATM でおろしてください。"); return true; }
    ask("払込票 " + P.bills.length + " 枚（" + P.bills.map(b => b.n).join("・") + "）合計 " + yen(tot) + " を現金で払いますか？", "払う", "あとで").then(ok => { if(!ok) return; if(place && place.kind === "post" && !bankWinOpen()){ toast("貯金の窓口の受付時間が終わりました。", 4000); return; } const B = B0.filter(b => P.bills.includes(b)), t2 = B.reduce((a, b) => a + b.a, 0); if(!t2){ toast("払込票はもうありません。"); return; } if(P.money < t2){ toast("払込票 " + yen(t2) + " に財布のお金が足りません。ATM でおろしてください。"); return; } P.money -= t2; xpAdd(10, "払込票"); B.forEach(b => logMoney(place ? place.name : "コンビニ", -b.a, b.n + "（払込票）")); P.bills = P.bills.filter(b => !B.includes(b)); save("bill"); toast("払込票を払いました。"); hudTick(true); }); return true; }

  let eatOrd = null;
  function eatPanel(){ let p = el("life-shop"); if(!p){ shopPanel(false); p = el("life-shop"); } const pl = place, L = EAT_MENU[pl.et] || [];
    const can = (q) => !eatOrd && (P.money >= q[2] || (P.ic && P.ic.bal >= q[2]));
    let h = '<button type="button" class="ls-x" data-ex aria-label="閉じる">×</button><b>' + esc(pl.name) + "</b><small>" + esc(EAT_HOW[pl.et] || "") + "・値段は目安・財布 " + yen(P.money) + (P.ic ? "・" + esc(P.ic.n) + " " + yen(P.ic.bal) : "") + "</small>";
    h += L.map(q => '<div class="ls-row"><span>' + esc(q[1]) + " <i>満腹 +" + q[3] + "</i></span><span>" + yen(q[2]) + ' <button type="button" data-eat="' + q[0] + '"' + (can(q) ? "" : " disabled") + ">" + (pl.et === "gyu" || pl.et === "ramen" ? "食券を買う" : "注文する") + "</button></span></div>").join("");
    if(eatOrd) h += "<small>注文した " + esc(eatOrd.m.n) + " を待っています。</small>";
    h += '<button type="button" data-ex>閉じる</button>'; p._o = { eat:true }; p.innerHTML = h; p.hidden = false;
    p.onclick = (e) => { const a = e.target.closest("[data-ex],[data-eat]"); if(!a) return; e.stopPropagation(); if(a.dataset.ex !== undefined){ p.hidden = true; p.onclick = null; return; }
      const q = L.find(v => v[0] === a.dataset.eat); if(!q || eatOrd || place !== pl) return; let how = "";
      if(P.money >= q[2]) P.money -= q[2]; else if(P.ic && P.ic.bal >= q[2]){ P.ic.bal -= q[2]; how = "（" + P.ic.n + "）"; } else { toast("お金が足りません（" + yen(q[2]) + "）。"); return; }
      logMoney(pl.name, -q[2], q[1] + how); d1("buy");
      const self = pl.et === "cafe" || pl.et === "burger" || pl.et === "udon";
      eatOrd = { m:{ id:q[0], n:q[1], p:q[2], fill:q[3], mood:q[4], cafe:pl.et === "cafe" && q[3] < 10 }, t0:performance.now(), wait:self ? 7000 : 13000, ready:false, self };
      if(!(P.mem || []).some(v => v.n === pl.name)) memAdd(pl.name, "はじめて食べに来た");
      p.hidden = true; p.onclick = null; chime(); toast(EAT_AFTER[pl.et] || "注文しました。", 4800); hudTick(true); save("order"); }; }
  function eatAct(k){
    if(k === "eatorder") return eatPanel();
    if(k === "eatseat"){ if(!eatOrd){ toast(place.et === "gyu" || place.et === "ramen" ? "先に入口の券売機で食券を買いましょう。" : "先に注文しましょう。"); return; }
      if(!eatOrd.ready){ toast(eatOrd.self ? "できあがるのを待っています。呼ばれたら受け取って席へ。" : "料理ができるまで、席で待ちましょう。もう少しです。"); return; }
      const m = eatOrd.m; eatOrd = null; P.st.full = Math.min(100, P.st.full + m.fill); moodAdd(m.mood || 6); d1("eat"); xpAdd(5, "外食");
      chime(); toast(m.n + (m.cafe ? " をいただきました。ほっとしました。" : " を食べました。ごちそうさまでした。"), 4200); hudTick(true); save("meal"); }
  }
  /* ---------- v294: かぜと町の診療所・調剤薬局 ----------
     冬（11〜3 月）は 1 日 6%、ほかの月は 1.5% の目安で、かぜをひくことがある（清潔・体力が低いと上がる。マスクを持っている・予防接種で下がる）。
     ひくと 4 日ほどで自然に治る。市販のかぜ薬で 2 日、診療所の処方薬で次の日に治る。かぜの間は体力が減りやすく、気分も下がる。
     診療所: 受付（マイナ保険証）→ 待合で待つ → 診察室 → 会計（3 割負担の目安。初診 1,240 円・再診 640 円。現金）→ 処方せん（4 日のうちに）
     → ドラッグストアの奥の調剤薬局で処方薬（目安 620 円）。インフルエンザの予防接種は 10/15〜1/31 に受けられる（自費・目安 3,800 円）。 */
  function sickDay(d, m, isToday){
    if(P.sick && d >= P.sick.until){ const how = P.sick.how; P.sick = null; P.sickLast = d; xpAdd(5, "かぜが治った"); return "かぜが治りました" + (how === "rx" ? "（処方薬が効きました）" : how === "otc" ? "（かぜ薬が効きました）" : "") + "。体力も戻りやすくなります"; }
    if(P.sick || !isToday || d < (P.d0 ?? d) + 3 || (P.sickLast != null && d - P.sickLast < 10)) return "";
    const st = P.st || {}, winter = m >= 11 || m <= 3; let pr = winter ? 0.06 : 0.015;
    if((st.clean ?? 80) < 30) pr += 0.04; if((st.en ?? 90) < 25) pr += 0.04;
    if((P.inv || []).some(v => v.id === "med_mask" && v.n > 0)) pr *= 0.7; if(P.flu && P.flu === fluSeason(d)) pr *= 0.5;
    if(Math.random() >= pr) return "";
    P.sick = { d, until:d + 4, how:"" }; msgAdd("母", "声がかすれてるけど、かぜ？ 無理しないでね。ひどくなる前に、近くの内科で診てもらったら？ 保険証（マイナ保険証）を忘れずに。");
    return "のどが痛くて、少し熱っぽい。かぜをひいたようです（体力が減りやすく、気分も下がります。休む・ドラッグストアのかぜ薬・近くの内科で早く治ります）"; }
  const fluSeason = (d) => { const q = new Date(DAY0 + d * 86400000), y = q.getUTCFullYear(), m = q.getUTCMonth() + 1; return m >= 7 ? y : y - 1; };
  function fluOpen(){ const q = new Date(DAY0 + dayIdx() * 86400000), md = (q.getUTCMonth() + 1) * 100 + q.getUTCDate(); return md >= 1015 || md <= 131; }
  function medUse(id, e, it){
    const use = () => { e.n--; if(e.n <= 0) P.inv.splice(P.inv.indexOf(e), 1); hudTick(true); save("med"); }, today = dayIdx();
    if(id === "med_cold" || id === "rx_cold"){ if(!P.sick){ toast(it.n + " は、かぜをひいた時に飲みます。今は元気なので、取っておきましょう。", 4200); return; }
      if(P.sick.how === "rx" || (P.sick.how === "otc" && id === "med_cold")){ toast("もう薬を飲んでいます。用法・用量を守って、あとはゆっくり休みましょう。", 4200); return; }
      use(); if(id === "rx_cold"){ P.sick.how = "rx"; P.sick.until = Math.min(P.sick.until, today + 1); moodAdd(4); toast("処方薬を飲みました（1 日 3 回・食後）。明日には楽になりそうです。", 4800); }
      else { P.sick.how = "otc"; P.sick.until = Math.min(P.sick.until, today + 2); moodAdd(2); toast("かぜ薬を飲みました（1 回 3 錠・1 日 3 回）。2 日ほどで治りそうです。よくならない時は内科へ。", 5200); } return; }
    if(id === "med_mask"){ toast("マスクを持ち物に入れておくと、出かける時に使って、かぜをひきにくくなります（持っているだけで効きます）。", 5200); return; }
    if(id === "med_head" || id === "med_stomach"){ use(); moodAdd(4); toast(it.n + " を飲みました。少し楽になりました。"); return; }
    if(id === "med_shippu"){ use(); P.st.en = Math.min(100, P.st.en + 3); moodAdd(2); toast("湿布をはりました。足の疲れが少し楽になりました。"); return; }
    if(id === "med_eye"){ use(); moodAdd(2); toast("目薬をさしました。すっきりしました。"); return; }
    toast(it.n + " は、必要な時に使います。持ち物に入れておきましょう。"); }
  /* v296: 郵便局の窓口と年賀状（日付・値段は目安。日本郵便の 2027 年用の発表に合わせる: 販売 11/2〜1/15、年賀状の受付 12/20〜、元日に届く目安は 12/27 まで）。
     年賀はがきは 1 枚 85 円。家で書いて、窓口で出す（12/20〜1/7）。12/27 までに出すと 1/1 に届き、出した相手からも 1/1 に届く。12/28 はできるだけ 1/1（返事は少し遅れる）。
     12/29 からは 1/3 か、それより後の配達の日（土日祝・1/2 を除く。1/3 は配る）に届き、返事はその 2 日あと（配達の日）。母からは毎年届く。
     余った年賀はがきと出さなかった年賀状は、年賀状の時期のあと、郵便局の窓口でいつでも交換できる（1 枚 6 円の手数料）。1/16 に「残った年賀はがき」にまとめる。
     お年玉くじの発表は 1 月中旬〜下旬（1/25 として扱う。目安）。 */
  const NENGA_P = 85, NENGA_FEE = 6;
  const NY = { s0:1102, s1:115, p0:1220, p1:107, d1:1227, best:1228, kuji:125 };   // 年ごとに変わる日付（今は 2027 年用の発表に合わせた値をどの年にも使う）
  const nyYear = (d) => { const q = new Date(DAY0 + d * 86400000), m = q.getUTCMonth() + 1; return m >= 10 ? q.getUTCFullYear() + 1 : q.getUTCFullYear(); };   // その冬の「新しい年」
  const dayAt = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - DAY0) / 86400000);
  const mdTxt = (md) => Math.floor(md / 100) + "月" + (md % 100) + "日";
  const nengaSale = (d) => { const md = mdOf(d); return md >= NY.s0 || md <= NY.s1; }, nengaPost = (d) => { const md = mdOf(d); return md >= NY.p0 || md <= NY.s1; };   // 1/8〜1/15 はふつうのはがきとして届く
  const nengaOn = (d) => nengaSale(d) || nengaPost(d);   // 年賀はがきを書いたり出したりできる時期（11/2〜1/15）
  function delivDay(d){ for(let k = 0; k < 14; k++, d++){ const wd = wdOf(d), md = mdOf(d); if(md === 103 || (wd !== 0 && wd !== 6 && !holName(d) && md !== 102)) return d; } return d; }   // 配達のある日（土日祝・1/2 を除く。1/3 は年賀状を配る）
  function nyc(d){ const yr = nyYear(d); if(!P.nyc || P.nyc.y !== yr) P.nyc = { y:yr, sent:[], got:[], kuji:false, w:[], xp:false }; P.nyc.w = P.nyc.w || []; return P.nyc; }
  function nengaPool(){ const L = ["母"]; if(!P.own) L.push("大家さん"); if(P.work && P.work.job) L.push("職場の先輩", "職場の店長"); L.push("地元の友だち", "学生時代の友だち", "近所の人", "親せきのおじさん", "親せきのおばさん", "いとこ", "幼なじみ", "部活の先輩", "部活の後輩", "高校の先生", "昔のバイト仲間", "習い事の仲間", "中学の友だち", "高校の友だち", "大学のゼミ仲間", "前の職場の同僚", "ご近所の田中さん", "ご近所の山本さん", "おじいちゃん", "おばあちゃん", "兄の家族", "姉の家族", "趣味の仲間", "町内会の会長さん"); return L; }
  // 交換できる枚数: 使わなかった年賀はがきと、受付が終わったあとに残った分
  const nengaEx = (d) => (P.inv || []).filter(v => v.id === "nenga_old" || (!nengaOn(d) && (v.id === "nenga" || v.id === "nenga_w"))).reduce((a, v) => a + v.n, 0);
  const nyBest = (md) => md === NY.best;   // 締め切りの翌日（12月28日）に出した分だけ、できるだけ元日に届く。29日からは 1月3日以降
  const nengaWhen = (md, today) => md >= NY.p0 && md <= NY.d1 ? "1月1日に届きます" : nyBest(md) ? "1月1日に届くよう配達されますが、1月3日ごろになることもあります" : (md > NY.p1 && md <= NY.s1 ? "ふつうのはがきとして" : "") + dateText(delivDay(Math.max(today + 2, dayAt(nyc(today).y, 1, 3)))) + "ごろ届きます";
  function postPanel(){ const pl = place, today = dayIdx(), md = mdOf(today), sale = nengaSale(today), canSend = nengaPost(today), w = (P.inv.find(v => v.id === "nenga_w") || {}).n || 0, open = !pl.shop || postOpen(pl.shop), ex = nengaEx(today);
    if(!open){ const p0 = el("life-shop"); if(p0){ p0.hidden = true; p0.onclick = null; } toast("郵便の窓口の受付は終わりました。窓口の時間の目安：" + postHours(pl.shop) + "。", 6000); return; }
    let p = el("life-shop"); if(!p){ shopPanel(false); p = el("life-shop"); }
    const can = (c) => P.money >= c || (P.ic && P.ic.bal >= c);
    const row = (lab, note, btn, attr, ok) => '<div class="ls-row"><span>' + lab + "<i>" + note + "</i></span><span><button type=\"button\" " + attr + (ok ? "" : " disabled") + ">" + btn + "</button></span></div>";
    const saleTxt = mdTxt(NY.s0) + "から1月" + (NY.s1 % 100) + "日まで";
    p.innerHTML = '<button type="button" class="ls-x" data-ex aria-label="閉じる">×</button><b>' + esc(pl.name) + " 郵便の窓口</b>" + (!sale && !canSend && !ex && !w ? "<small>今は年賀はがきの時期ではありません。年賀はがきは " + saleTxt + "売ります。</small>" : "") + "<small>値段と期間は目安。払い方は現金か交通系 IC カード（財布 " + yen(P.money) + (P.ic ? "、" + esc(P.ic.n) + " " + yen(P.ic.bal) : "") + "）</small>"
      + row("年賀はがき 1 枚", sale ? yen(NENGA_P) + "（販売は " + saleTxt + "）" : saleTxt + "売ります", "買う", 'data-po="n1"', sale && can(NENGA_P))
      + row("年賀はがき 5 枚", sale ? yen(NENGA_P * 5) : saleTxt + "売ります", "買う", 'data-po="n5"', sale && can(NENGA_P * 5))
      + row("書いた年賀状を出す", w && canSend ? w + " 枚。今日出すと、" + nengaWhen(md, today) : canSend ? (nyc(today).sent.length && P.inv.some(v => v.id === "nenga") ? "今シーズンは " + nyc(today).sent.length + " 枚出しました。家で書くと、もっと出せます" : (nyc(today).sent.length ? "今シーズンは " + nyc(today).sent.length + " 枚出しました。" : "") + (P.inv.some(v => v.id === "nenga") ? "家で年賀はがきを書くと出せます" : ((nyc(today).sent.length ? "もっと" : "") + "出すには、年賀はがきを買って家で書きます"))) : (nengaSale(today) ? "年賀状は " + mdTxt(NY.p0) + "から出せます" : "書いた年賀状は " + mdTxt(NY.p0) + "〜1月" + (NY.s1 % 100) + "日に出せます"), "出す", 'data-po="send"', w > 0 && canSend)
      + (ex ? row("残った年賀はがきを交換する", ex + " 枚。1 枚 " + NENGA_FEE + " 円の手数料で、" + NENGA_P + " 円分の切手と交換します（このゲームでは切手の代わりに、差し引き 1 枚 " + (NENGA_P - NENGA_FEE) + " 円を財布に戻します）", "交換", 'data-po="ex"', true) : "")
      + '<button type="button" data-ex>閉じる</button>';
    p._o = { post:true }; p.hidden = false;
    p.onclick = (e) => { const a = e.target.closest("[data-ex],[data-po]"); if(!a) return; e.stopPropagation(); if(a.dataset.ex !== undefined || place !== pl){ p.hidden = true; p.onclick = null; return; }
      const k = a.dataset.po, today = dayIdx(), md = mdOf(today);
      if(pl.shop && !postOpen(pl.shop)){ p.hidden = true; p.onclick = null; toast("郵便の窓口は受付時間外です。窓口の時間の目安：" + postHours(pl.shop) + "。", 6000); return; }
      if(k === "n1" || k === "n5"){ if(!nengaSale(today)) return postPanel(); if(performance.now() - (p._buyT || 0) < 700) return; p._buyT = performance.now(); const n = k === "n1" ? 1 : 5, c = NENGA_P * n, have = P.inv.filter(v => v.id === "nenga" || v.id === "nenga_w").reduce((x, v) => x + v.n, 0) + nyc(today).sent.length;
        if(have + n > 50){ toast("このゲームでは、年賀はがきは 1 シーズン 50 枚までです（今シーズンの分 " + have + " 枚）。", 4200); return; } let how = ""; if(P.money >= c) P.money -= c; else if(P.ic && P.ic.bal >= c){ P.ic.bal -= c; how = "（" + P.ic.n + "）"; } else return;
        logMoney(pl.name, -c, "年賀はがき " + n + " 枚" + how); const e2 = P.inv.find(v => v.id === "nenga"); if(e2) e2.n += n; else P.inv.push({ id:"nenga", n });
        chime(); toast("年賀はがきを " + n + " 枚買いました。家で書いて（生活メニューの持ち物）、" + (nengaPost(today) ? "" : mdTxt(NY.p0) + "から") + "郵便局の窓口で出すか、局が閉まっている時は入口の横のポストに入れましょう。" + (mdOf(today) > NY.p1 && mdOf(today) <= NY.s1 ? "今からはふつうのはがきとして届き、返事は寒中見舞いになります。" : ""), 5200); hudTick(true); save("post"); return postPanel(); }
      if(k === "ex"){ const c0 = nengaEx(today); if(!c0) return postPanel(); ask("年賀はがき " + c0 + " 枚を、手数料 " + yen(c0 * NENGA_FEE) + " で切手と交換しますか？\n交換したあとは取り消せません。", "交換", "やめる", true).then(ok => { if(!(ok && place && place.kind === "post")) return; if(dayIdx() !== today || (place.shop && !shopOpen(place.shop))){ toast("窓口の受付時間が終わりました。", 4600); return; } const c = nengaEx(today); if(!c) return postPanel(); const back = c * (NENGA_P - NENGA_FEE); const pst = nengaOn(today); P.inv = P.inv.filter(v => !(v.id === "nenga_old" || (!pst && (v.id === "nenga" || v.id === "nenga_w")))); P.money += back;
        logMoney(pl.name, back, "年賀はがき " + c + " 枚の交換（手数料 " + c * NENGA_FEE + " 円）"); chime(); toast("年賀はがき " + c + " 枚を、手数料 " + yen(c * NENGA_FEE) + " で " + yen(c * NENGA_P) + " 分の切手と交換しました（このゲームでは切手の代わりに、差し引き " + yen(back) + " を財布に戻しました）。", 5200); hudTick(true); save("post"); return postPanel(); }); return; }
      if(k === "send"){ const n0 = (P.inv.find(v => v.id === "nenga_w") || {}).n || 0; const d0 = dayIdx(); ask("書いた年賀状 " + n0 + " 枚を、この窓口で出しますか？\n目安：" + nengaWhen(md, today).replace("配達されますが、", "配達されますが、\n") + "。\n出したあとは取り消せません。", "出す", "やめる", true).then(ok => { if(ok && place && place.kind === "post"){ if(dayIdx() !== d0 || (place.shop && !shopOpen(place.shop))) toast("窓口の受付時間が終わりました。" + (place.shop && place.shop._bp && nengaPost(boxDay()) ? "入口の横のポストに出せます。" : ""), 4600); else nengaSend(""); } const sp = el("life-shop"); if(place && place.kind === "post" && sp && !sp.hidden && (ok !== true || shopOpen(place.shop))) postPanel(); }); return; } }; }
  // 書いた年賀状を出す（窓口か、入口の横のポスト）
  function nengaSend(where, sh){ const today = dayIdx() + (sh || 0), md = mdOf(today), e2 = P.inv.find(v => v.id === "nenga_w"); if(!e2 || !nengaPost(today)) return false; const N = nyc(today), n = e2.n;
    const ok1 = md >= NY.p0 && md <= NY.d1, soso = nyBest(md), lateN = 1, late = !ok1 && !soso, arr = late ? delivDay(Math.max(today + 2, dayAt(N.y, 1, 3))) : dayAt(N.y, 1, 1);
    for(let i = 0; i < n; i++) N.sent.push(soso ? { to:(e2.to && e2.to[i]) || "知り合い " + (i + 1), arr:(((i + today) % 4) + 4) % 4 >= 4 - lateN ? dayAt(nyc(today).y, 1, 3) : arr, r:1 }   /* 4 枚に 1 枚ほど 1月3日になる（どの 1 枚かは日で変わる） */ : { to:(e2.to && e2.to[i]) || "知り合い " + (i + 1), arr });
    P.inv.splice(P.inv.indexOf(e2), 1); chime(); if(!N.xp){ N.xp = true; xpAdd(10, "年賀状"); }
    toast(where + "年賀状を " + n + " 枚出しました。" + (late ? (md > NY.p1 && md <= NY.s1 ? "ふつうのはがきとして" : "") + dateText(arr) + "ごろ届きます（目安）。" : soso ? "1月1日に届くよう配達されますが、1月3日ごろになることもあります。相手からの返事は1月3日以降になります（目安）。" : "1月1日に届きます（目安）。"), 5200); hudTick(true); save("post"); return true; }
  function nengaUse(id, e, it){ const today = dayIdx(), md = mdOf(today), pst = nengaPost(today);
    if(id === "nenga_old" || !nengaOn(today)){ toast((id === "nenga_old" ? "残った年賀はがき（使わなかったはがきと、出さなかった年賀状）です。" : "このゲームでは、年賀はがきを出せるのは1月" + (NY.s1 % 100) + "日までです（実際は、あとからでもふつうのはがきとして使えます）。") + "郵便局の窓口で交換できます（1 枚 " + NENGA_FEE + " 円の手数料）。", 5200); return; }
    if(id === "nenga_w"){ toast(pst ? "書いた年賀状は、郵便局の窓口で出すか、郵便局の入口の横のポストに入れられます。このゲームでは、ポストは局が閉まっている時に使えます。" + (postOpenAny() || (tod() < 9 * 3600 && (SHOPS || []).some(q => q.kind === "post" && !postDayOff(q))) ? (!(SHOPS || []).some(q => q.kind === "post" && !/岡山中央郵便局/.test(q.name) && (postOpen(q) || (tod() < 9 * 3600 && !postDayOff(q)))) ? (tod() < 9 * 3600 ? "今日開くのは岡山中央郵便局の窓口だけです。" : "今開いているのは岡山中央郵便局の窓口だけです。") : "") + "目安：今日窓口で出すと、" + nengaWhen(md, today) + (boxDay() > today ? "。今、入口の横のポストに出すと、翌日の扱いで、" + nengaWhen(mdOf(boxDay()), boxDay()) : !postOpenAny() ? "。窓口が開く前に入口の横のポストに出しても、今日の扱いです" : "") : "今は窓口が開いていません。目安：今、入口の横のポストに出すと、" + (boxDay() > today ? "翌日の扱いで、" + nengaWhen(mdOf(boxDay()), boxDay()) : nengaWhen(md, today))) + "。" : (nengaPost(boxDay()) ? "今夜、入口の横のポストに出すと、" + mdTxt(NY.p0) + "の扱いになります。" : "書いた年賀状は、" + mdTxt(NY.p0) + "から郵便局で出せます。") + mdTxt(NY.d1) + "までに出すと、1月1日に届きます（目安）。", 10000); return; }
    if(!(place && place.kind === "home")){ toast("年賀はがきは、家で書きましょう。", 3600); return; }
    const N = nyc(today), pool = nengaPool(), w = P.inv.find(v => v.id === "nenga_w"), used = N.w.slice(), n = e.n, to = [];
    const us = new Set(used); let k = 1;
    for(let i = 0; i < n; i++){ const nx = pool.find(q => !us.has(q)); if(nx){ to.push(nx); used.push(nx); us.add(nx); } else { while(us.has("知り合い " + k)) k++; const nm = "知り合い " + k; to.push(nm); used.push(nm); us.add(nm); } }
    fade(true, "年賀状を書いています…（" + n + " 枚）"); setTimeout(() => { const i0 = P.inv.indexOf(e); if(i0 < 0 || !(place && place.kind === "home")){ fade(false); return; } P.inv.splice(i0, 1);
      if(w && P.inv.includes(w)){ w.n += n; w.to = (w.to || []).concat(to); } else P.inv.push({ id:"nenga_w", n, to }); N.w = used; fade(false); if(N.w.length === n) moodAdd(3);
      toast(n + " 枚書きました（" + nameList(to) + "あて）。" + (pst ? "郵便局の窓口で出すか、局が閉まっている時は入口の横のポストに入れましょう。" : "年賀状は " + mdTxt(NY.p0) + "から郵便局の窓口で出せます。"), 5600); hudTick(true); save("nenga"); const m = el("life-menu"); if(m && !m.hidden){ m.hidden = true; lifeMenu(); } }, 1400); }
  const nameList = (L) => L.length > 6 ? L.slice(0, 5).join("・") + " ほか " + (L.length - 5) + " 人" : L.join("・");
  function nengaDay(d, m, dd){ const md = m * 100 + dd, yr = nyYear(d), out = [], at = d === dayIdx() ? "" : (m + "月" + dd + "日に");
    if(md === 101 && !(P.ev && P.ev["ny:" + yr])){ P.ev = P.ev || {}; P.ev["ny:" + yr] = 1; const N = nyc(d), got = ["母"];
      for(const s of N.sent) if(!s.r && s.arr <= d && !got.includes(s.to)) got.push(s.to);
      N.got = got.slice(); moodAdd(Math.min(12, 3 * got.length)); out.push(at + "年賀状が " + got.length + " 通届きました（" + nameList(got) + "）"); if(got.length >= 2 || N.sent.length){ P.ev["nymem:" + yr] = 1; memAdd("年賀状", "岡山で年賀状をやりとりした", d); } }
    const N = P.nyc;
    if(N && N.y === yr && md > 101 && md <= 131){ const late = [], kl = [], d7 = dayAt(yr, 1, NY.p1 % 100); let kn = 0; for(const s of N.sent){ if(N.got.includes(s.to)) continue; if(delivDay(s.arr + 2) <= d){ late.push(s.to); if(s.arr > d7){ kn++; kl.push(s.to); } } }
      if(late.length){ N.got.push(...late); N.kan = (N.kan || 0) + kn; moodAdd(Math.min(8, 2 * late.length)); const nl = late.filter(x => !kl.includes(x)); if(nl.length) out.push(at + "年賀状が届きました（" + nameList(nl) + "）"); if(kl.length) out.push(at + "年賀状の返事として、寒中見舞いが届きました（" + nameList(kl) + "）"); P.ev = P.ev || {}; if((N.got.length >= 2 || N.sent.length) && !P.ev["nymem:" + yr]){ P.ev["nymem:" + yr] = 1; memAdd("年賀状", "岡山で年賀状をやりとりした", d); } } }
    if(md === NY.p1 + 1){ const c = (P.inv || []).filter(v => v.id === "nenga" || v.id === "nenga_w").reduce((a, v) => a + v.n, 0); if(c && !(at && dayIdx() > dayAt(yr, 1, NY.s1 % 100))) out.push("年賀状の時期は" + mdTxt(NY.p1) + "で終わりました。このゲームでは、" + ((P.inv || []).some(v => v.id === "nenga") ? ((P.inv || []).some(v => v.id === "nenga_w") ? "書いた年賀状と残った年賀はがきは" : "残った年賀はがきは") : "書いた年賀状は") + "1月" + (NY.s1 % 100) + "日まで、ふつうのはがきとして出せます" + ((P.inv || []).some(v => v.id === "nenga") ? "（はがきは家で書いてから）" : "") + "。1月" + (NY.s1 % 100 + 1) + "日からは、郵便局の窓口で 1 枚 " + NENGA_FEE + " 円の手数料で切手と交換できます。実際の年賀はがきは、あとからでもふつうのはがきとして使えます"); }
    if(md === NY.s1 + 1){ const left = (P.inv || []).filter(v => v.id === "nenga" || v.id === "nenga_w"); if(left.length){ const c = left.reduce((a, v) => a + v.n, 0); P.inv = P.inv.filter(v => !left.includes(v)); const o = P.inv.find(v => v.id === "nenga_old"); if(o) o.n += c; else P.inv.push({ id:"nenga_old", n:c }); out.push((at ? at.replace(/に$/, "、") : "") + (left.some(v => v.id === "nenga") && left.some(v => v.id === "nenga_w") ? "残っていた年賀はがきと書いた年賀状 " : left[0].id === "nenga_w" ? "出さなかった年賀状 " : "残っていた年賀はがき ") + c + " 枚を、持ち物の「残った年賀はがき」にまとめました。郵便局の窓口で切手と交換できます"); } }
    if(md === NY.kuji && N && N.y === yr && !N.kuji && (N.sent || []).length && N.got.length - (N.kan || 0) > 0){ N.kuji = true; const n = N.got.length - (N.kan || 0), wins = Array.from({ length:Math.max(0, n) }).filter((_, i) => ((yr * 7919 + i * 104729 + [...(P.name || "")].reduce((a, ch) => a + ch.charCodeAt(0), 0) * 131) % 100) < 3).length, hit = wins > 0;
      out.push(at + "お年玉付年賀はがきの当せん番号が発表されました。届いた年賀状の番号を調べました。" + (hit ? wins + " 通が 3 等（お年玉切手シート）に当たりました" : (n === 1 ? "届いた 1 通は、残念ながら外れでした" : "届いた " + n + " 通は、残念ながらどれも外れでした"))); if(hit){ moodAdd(8); memAdd("お年玉くじ", "切手シートが当たった", d); out.push("当たった切手シートは、実際は郵便局の窓口で引き換えます（このゲームでは省いています）"); } }
    return out.join("。"); }
  let clv = null;   // 診療所での今回の受診（受付 → wait → called → pay → done）
  function clinicAct(k){
    const pl = place, first = !(P.clinics && P.clinics[pl.name]);
    if(k === "cl_recv"){
      if(clv && clv.st === "done"){ toast("「お大事にどうぞ」"); return; }
      if(clv){ toast(clv.st === "pay" ? "診察は終わりました。右の奥の「会計」へどうぞ。" : clv.st === "called" ? "呼ばれています。奥の左の診察室 1 へどうぞ。" : clv.sat ? "順番を待っています。もうすぐ呼ばれます。" : "受付は済んでいます。待合のいすに座ってお待ちください。"); return; }
      const can = fluOpen() && P.flu !== fluSeason(dayIdx());
      let p = el("life-shop"); if(!p){ shopPanel(false); p = el("life-shop"); }
      p.innerHTML = '<button type="button" class="ls-x" data-ex aria-label="閉じる">×</button><b>' + esc(pl.name) + " 受付</b><small>マイナ保険証（3 割負担）・お会計は現金・金額は目安・財布 " + yen(P.money) + "</small>"
        + '<div class="ls-row"><span>かぜの症状で診てもらう<i>熱・のど・せき。' + (first ? "初診の目安 1,240 円" : "再診の目安 640 円") + "</i></span><span><button type=\"button\" data-cl=\"cold\">申し込む</button></span></div>"
        + '<div class="ls-row"><span>インフルエンザの予防接種<i>' + (can ? "自費の目安 3,800 円。インフルエンザにかかりにくくなります（このゲームでは、冬のかぜをひきにくくなります）" : fluOpen() ? "この冬はもう受けました" : "10月15日から1月31日まで") + "</i></span><span><button type=\"button\" data-cl=\"flu\"" + (can ? "" : " disabled") + ">申し込む</button></span></div>"
        + '<button type="button" data-ex>閉じる</button>';
      p._o = { clinic:true }; p.hidden = false;
      p.onclick = (e) => { const a = e.target.closest("[data-ex],[data-cl]"); if(!a) return; e.stopPropagation(); p.hidden = true; p.onclick = null; if(a.dataset.ex !== undefined || place !== pl) return;
        clv = { st:"wait", kind:a.dataset.cl, sat:false, t0:0, need:9000 + Math.random() * 7000 }; chime();
        toast(first ? "マイナ保険証を読み取り機にかざしました。はじめてなので、問診票を書きました。待合のいすに座ってお待ちください。" : "マイナ保険証を読み取り機にかざしました。待合のいすに座ってお待ちください。", 5600); actsKey = ""; };
      return; }
    if(k === "cl_wait"){ if(!clv){ toast("先に右の受付で申し込みましょう。"); return; } if(clv.st !== "wait"){ toast(clv.st === "called" ? "呼ばれています。奥の左の診察室 1 へどうぞ。" : "診察は終わりました。"); return; }
      if(!clv.sat){ clv.sat = true; clv.t0 = performance.now(); toast("待合のいすに座りました。テレビを見ながら、順番を待ちます…", 4200); } else toast("順番を待っています…"); return; }
    if(k === "cl_exam"){ if(!clv || clv.st !== "called"){ toast(clv ? "まだ呼ばれていません。待合のいすで待ちましょう。" : "診察は、右の受付で申し込んでからです。"); return; }
      fade(true, "診察室 1"); setTimeout(() => { fade(false); if(!clv) return; clv.st = "pay";
        if(clv.kind === "flu"){ clv.fee = 3800; toast("「チクッとしますよ… はい、終わりです。今日は激しい運動とお酒はひかえてください。」予防接種が終わりました。会計へどうぞ。", 6200); }
        else if(P.sick){ clv.fee = first ? 1240 : 640; clv.rx = true; P.sick.seen = true; toast("「のどが赤いですね。かぜでしょう。4 日分のお薬を出しておきます。水分をとって、今日はゆっくり休んでください。」会計へどうぞ。", 6800); }
        else { clv.fee = first ? 1240 : 640; toast("「今のところ大きな問題はなさそうです。手洗い・うがいで予防しましょう。」会計へどうぞ。", 5600); } actsKey = ""; }, 1300); return; }
    if(k === "cl_pay"){ if(!clv || clv.st !== "pay"){ toast(clv && clv.st === "done" ? "お会計は済んでいます。お大事にどうぞ。" : "お会計は、診察のあとです。"); return; }
      if(P.money < clv.fee){ toast("お会計 " + yen(clv.fee) + " に財布のお金が足りません（この診療所は現金だけ）。近くのコンビニの ATM でおろしてから、また来てください。", 6000); return; }
      P.money -= clv.fee; logMoney(pl.name, -clv.fee, clv.kind === "flu" ? "予防接種" : (first ? "初診" : "再診") + "（3 割負担）"); P.clinics = P.clinics || {}; P.clinics[pl.name] = 1;
      if(clv.kind === "flu") P.flu = fluSeason(dayIdx());
      if(clv.rx){ P.rx = { d:dayIdx(), until:dayIdx() + 3, from:pl.name }; }
      if(!(P.mem || []).some(v => v.x === "岡山ではじめて病院にかかった")) memAdd(pl.name, "岡山ではじめて病院にかかった");
      xpAdd(8, "診療所"); clv.st = "done"; chime();
      toast("お会計 " + yen(clv.fee) + " を払いました。" + (clv.rx ? "処方せんをもらいました。4 日のうちに、調剤薬局のあるドラッグストア（店の奥の左の受付）でお薬を受け取りましょう。" : "お大事にどうぞ。"), 6800); hudTick(true); save("clinic"); return; }
  }
  function rxCounter(){
    const today = dayIdx();
    if(!P.rx){ toast("調剤薬局の受付です。内科などで処方せんをもらったら、ここでお薬を出してもらえます。市販のお薬は左の壁の棚にあります。", 5600); return; }
    if(today > P.rx.until){ P.rx = null; toast("処方せんの期限（もらった日をふくめて 4 日）が過ぎていました。もう一度、診療所で診てもらいましょう。", 5600); save("rx"); return; }
    const fee = 620; ask(P.rx.from + " の処方せんを出して、かぜのお薬（4 日分）を受け取りますか？ 薬代の目安 " + yen(fee) + "（3 割負担）。", "受け取る", "あとで").then(ok => { if(!ok || !P.rx) return; let how = "";
      if(P.money >= fee) P.money -= fee; else if(P.ic && P.ic.bal >= fee){ P.ic.bal -= fee; how = "（" + P.ic.n + "）"; } else { toast("お金が足りません（" + yen(fee) + "）。"); return; }
      logMoney(place ? place.name : "調剤薬局", -fee, "処方薬" + how); const e = P.inv.find(v => v.id === "rx_cold"); if(e) e.n++; else P.inv.push({ id:"rx_cold", n:1 }); P.rx = null; chime();
      toast("お薬を受け取りました。「1 日 3 回、食後に飲んでください。お薬手帳にも記録しておきますね。」持ち物から飲めます。", 6200); hudTick(true); save("rx"); }); }
  function shopAct(k, cat){
    if(place && place.kind === "mall"){ mallAct(k, cat); return; }
    if(place && place.kind === "eat"){ eatAct(k); return; }
    if(place && place.kind === "clinic"){ clinicAct(k); return; }
    if(place && place.kind === "post"){ if(k === "atm"){ if(place.shop && !shopOpen(place.shop)){ toast("ATM は時間外です（このゲームでは、局が開いている間だけ使えます）。", 4600); return; } return shopPanel(true, { atm:true }); } if(k === "po_bill"){ if(!bankWinOpen()){ const hn = holName(dayIdx()); toast("貯金の窓口は平日 9:00〜16:00 です（目安。祝日と 12月31日〜1月3日は休み）。" + (hn ? "今日は" + hn + "です。" : ""), 4600); return; } if(!payBills()) toast("払込票はありません。電気代などが銀行から引き落とせなかった時に、払込票が届きます。"); return; } if(k === "po_win") return postPanel(); if(k === "po_rack"){ toast("切手・はがき・レターパックの見本の棚です。このゲームの郵便局で買えるのは、" + mdTxt(NY.s0) + "から1月" + (NY.s1 % 100) + "日まで窓口で売る年賀はがきだけです" + (nengaSale(dayIdx()) ? "。" : "（今は売っていません）。"), 4600); return; } if(k === "po_stand"){ toast(nengaSale(dayIdx()) ? "年賀はがきの見本です。奥の郵便の窓口で買えます。" : "年賀はがきは " + mdTxt(NY.s0) + "から売り出します。"); return; } return; }
    if(k === "shelf" && cat === "rx") return rxCounter();
    if(k === "shelf" && cat === "copy"){ toast("マルチコピー機（白黒 1 枚 10 円の目安）。住民票などの書類は、役所の手続きの段階で使えるようにします。"); return; }
    if(k === "shelf") return shopPanel(true, { cat });
    if(k === "register"){ if(registerJob()) return; if(place && place.kind === "conv" && P.bills && P.bills.length && !basket.length){ payBills(); return; }
      if(place && place.kind === "conv" && !basket.length && P.ic) return shopPanel(true, { ic:true }); return checkout(); }
    if(k === "atm") return shopPanel(true, { atm:true });
  }
  function shopPanel(show, o){
    let p = el("life-shop"); if(!p){ p = document.createElement("div"); p.id = "life-shop"; document.body.appendChild(p);
      p.addEventListener("click", (e) => { const a = e.target.closest("[data-buy],[data-rm],[data-x],[data-atm],[data-pay],[data-ic]"); if(!a) return;
        if(a.dataset.ic){ icCharge(Number(a.dataset.ic)); shopPanel(true, p._o); return; }
        if(a.dataset.x !== undefined) return shopPanel(false);
        if(a.dataset.buy){ const it = itemOf(a.dataset.buy), pr = priceOf(it, place.kind), q = basket.find(b => b.id === it.id); if(q && q.n >= 20){ toast("1 回のお会計で同じ品物は 20 個までにしています。"); return; } if(q) q.n++; else basket.push({ id:it.id, n:1, p:pr }); actsKey = ""; shopPanel(true, p._o); return; }
        if(a.dataset.rm){ const i = basket.findIndex(b => b.id === a.dataset.rm); if(i >= 0){ basket[i].n--; if(basket[i].n <= 0) basket.splice(i, 1); } actsKey = ""; shopPanel(true, p._o); return; }
        if(a.dataset.atm){ withdraw(Number(a.dataset.atm)); shopPanel(true, p._o); return; }
        if(a.dataset.pay){ pay(); return; } }); }
    p.hidden = !show; if(!show) return; p._o = o || {};
    const kind = place ? place.kind : "conv";
    let h = '<button type="button" class="ls-x" data-x aria-label="閉じる">×</button>';
    if(o && o.ic && P.ic){ h += "<b>" + esc(P.ic.n) + " のチャージ</b><small>残高 " + yen(P.ic.bal) + "・財布 " + yen(P.money) + "<br>現金でチャージします（残高 20,000 円まで）。品物を買う時は、先に棚で選んでください。</small>" +
        [1000, 2000, 3000, 5000, 10000].map(v => '<button type="button" data-ic="' + v + '"' + (P.money < v || P.ic.bal + v > 20000 ? " disabled" : "") + ">" + yen(v) + " チャージ</button>").join("") + '<button type="button" data-x>閉じる</button>'; }
    else if(o && o.atm){ const t = ((S.clock % 86400) + 86400) % 86400, fee = atmFee(t);
      h += "<b>ATM</b><small>銀行の残高 " + yen(P.bank) + "・財布 " + yen(P.money) + "<br>手数料 " + (fee ? yen(fee) : "なし") + (place && place.kind === "post" ? "（このゲームでは、郵便局の ATM は無料）" : "（曜日・時間帯で変わります。このゲームでは、店の ATM はどれも同じ手数料です）") + "</small>" + [5000, 10000, 20000, 30000].map(v => '<button type="button" data-atm="' + v + '"' + (P.bank < v + fee ? " disabled" : "") + ">" + yen(v) + " おろす</button>").join(""); }
    else if(o && o.pay){ const tot = basketTotal();
      h += "<b>お会計</b>" + basket.map(q => '<div class="ls-row"><span>' + esc(itemOf(q.id).n) + " × " + q.n + "</span><span>" + yen(q.p * q.n) + "</span></div>").join("") + '<div class="ls-row ls-sum"><span>合計（税込）</span><span>' + yen(tot) + "</span></div><small>財布 " + yen(P.money) + "</small>" +
        (P.money >= tot ? '<button type="button" class="hot" data-pay="1">現金で払う</button>' : "<small>お金が足りません。" + (kind === "conv" ? "店の ATM でおろせます。" : "近くのコンビニの ATM でおろせます。") + "</small>") + '<button type="button" data-x>やめる</button>'; }
    else { const want = (place && place.kind === "foodmkt" && CATSET[o && o.cat]) || [o && o.cat], list = ITEMS.filter(it => want.includes(it.cat) && priceOf(it, kind) > 0 && seasonOk(it.id));
      h += "<b>" + esc(CATS[o && o.cat] || "") + "</b>" + (list.length ? list.map(it => { const q = basket.find(b => b.id === it.id);
        return '<div class="ls-row"><span>' + esc(it.n) + (it.fill ? ' <i>満腹 +' + it.fill + "</i>" : "") + "</span><span>" + yen(priceOf(it, kind)) + (q ? ' <button type="button" data-rm="' + it.id + '">−</button> ' + q.n : "") + ' <button type="button" data-buy="' + it.id + '">かごへ</button></span></div>'; }).join("") : "<small>この店にはありません。</small>") +
        '<small>かご: ' + basket.reduce((a, q) => a + q.n, 0) + " 点 " + yen(basketTotal()) + "（レジで払います）・値段はシミュレーター用の目安</small>"; }
    p.innerHTML = h;
  }
  function atmFee(t){ if(place && place.kind === "post") return 0; const d = dayIdx(), wd = wdOf(d), md0 = mdOf(d); return wd !== 0 && wd !== 6 && !holName(d) && !(md0 >= 1231 || md0 <= 103) && t >= 8.75 * 3600 && t < 18 * 3600 ? 0 : 110; }   // 平日昼は無料・夜と土日祝・年末年始は 110 円（よくある形の目安）
  function withdraw(v){ if(place && place.kind === "post" && place.shop && !shopOpen(place.shop)){ toast("ATM は時間外です（このゲームでは、局が開いている間だけ使えます）。", 4600); return; } const t = ((S.clock % 86400) + 86400) % 86400, fee = atmFee(t); if(P.bank < v + fee){ toast("残高が足りません。"); return; } P.bank -= v + fee; P.money += v; logMoney("ATM", -fee, "おろす " + yen(v)); toast(yen(v) + " おろしました" + (fee ? "（手数料 " + yen(fee) + "。このゲームでは、店の ATM はどれも同じ手数料です）" : "") + "。"); hudTick(true); setTimeout(settleOwe, 1500); }
  function checkout(){ if(!basket.length){ toast("かごが空です。棚の前で F を押すと品物を選べます。"); return; } shopPanel(true, { pay:true }); }
  function pay(){ if(!basket.length) return; const tot = basketTotal(); if(P.money < tot) return; P.money -= tot; xpAdd(4, "買い物");
    if(basket.some(q => { const it = itemOf(q.id); return it && (it.kind === "food" || it.kind === "drink"); })) d1("buy");
    for(const q of basket){ const it = itemOf(q.id), e = P.inv.find(v => v.id === q.id); if(e) e.n += q.n; else P.inv.push({ id:q.id, n:q.n }); }
    logMoney(place ? place.name : "買い物", -tot, basket.map(q => itemOf(q.id).n + "×" + q.n).join("・"));
    basket.length = 0; shopPanel(false); actsKey = ""; hudTick(true); chime(); toast("ありがとうございました。" + yen(tot) + " 払いました。買った物は「生活メニュー」の持ち物にあります。"); save("buy"); }
  function logMoney(where, amt, what){ P.log = P.log || []; P.log.push({ d:P.day + Math.floor(S.clock / 86400), t:Math.round(((S.clock % 86400) + 86400) % 86400), w:where, a:amt, x:what }); if(P.log.length > 60) P.log.splice(0, P.log.length - 60); }
  let audioC = null;
  function chime(){ try { if(typeof Prefs !== "undefined" && !Prefs.soundOn) return; audioC = audioC || new (window.AudioContext || window.webkitAudioContext)(); const t = audioC.currentTime;
    [[784, 0], [659, 0.32]].forEach(([f, d]) => { const o = audioC.createOscillator(), g = audioC.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.08, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.9); o.connect(g).connect(VOL.out(audioC)); o.start(t + d); o.stop(t + d + 1); }); } catch(e){} }

  /* ---------- 空腹・体力（0〜100）。起きている間に減り、食べる・飲む・寝ると戻る ---------- */
  function statInit(){ P.inv = P.inv || []; P.st = P.st || { full:70, en:90 }; if(P.st.mood == null) P.st.mood = 70; if(P.st.clean == null) P.st.clean = 80; P.stock = P.stock || { tp:5, det:10, bag:10 }; P.wst = P.wst || 0; }
  let stWarn = { full:false, en:false, mood:false };
  function statTick(dt){
    const st = P.st, g = dt / 3600;   // シミュレーターの 1 時間で
    st.full = Math.max(0, st.full - 6 * g);   // 満腹 → 約 16 時間でなくなる
    st.en = Math.max(0, st.en - 4.5 * g);     // 体力 → 起きて 20 時間ほどで尽きる
    st.mood = Math.max(0, (st.mood ?? 70) - 1.2 * g);   // v259: 気分 → 出かけたり、おいしい物を食べると上がる
    if(P.sick){ st.en = Math.max(0, st.en - 2.8 * g); st.mood = Math.max(0, (st.mood ?? 70) - 0.9 * g); }   // v294: かぜの間は疲れやすく、気分も下がる
    st.clean = Math.max(0, (st.clean ?? 80) - 2.5 * g);   // v272: 清潔 → 約 40 時間でなくなる。家のお風呂（シャワー）で戻る
    if(st.clean < 25){ st.mood = Math.max(0, st.mood - 0.8 * g); if(!stWarn.clean){ stWarn.clean = true; toast("しばらくお風呂に入っていません。家でシャワーを浴びましょう（気分が下がっています）。", 4800); } } else if(st.clean > 35) stWarn.clean = false;
    if(st.mood < 20 && !stWarn.mood){ stWarn.mood = true; toast("気分が沈んでいます。後楽園やイオンモールに出かけてみませんか。", 4500); } else if(st.mood > 30) stWarn.mood = false;
    if(st.full < 20 && !stWarn.full){ stWarn.full = true; toast("おなかがすいてきました。何か食べましょう（持ち物から食べられます）。", 4500); } else if(st.full > 30) stWarn.full = false;
    if(st.en < 15 && !stWarn.en){ stWarn.en = true; toast("とても疲れています。家に帰って寝ましょう。", 4500); } else if(st.en > 25) stWarn.en = false;
  }
  function statWalk(m){ P.st.en = Math.max(0, P.st.en - m * 0.004); }   // 歩いた分（1 km で 4）
  function statAdd(id){ if(id === "water"){ P.st.en = Math.min(100, P.st.en + 1); return; } const it = itemOf(id); if(!it) return; P.st.full = Math.min(100, P.st.full + it.fill); P.st.en = Math.min(100, P.st.en + it.en); }
  /* ---------- v272: 家の台所で料理・お風呂・日用品 ----------
     材料は買った袋から 1 人分ずつ使う（卵 10 個 → 10 回、お米 5kg → 33 回など）。料理は時計を進める（20〜35 分）。
     日用品は家で使うとしまわれ、日ごとに減る（トイレットペーパー 12 ロール → 12 日・洗剤 → 30 日・ゴミ袋 10 枚 → 35 日）。切れると毎日気分が下がる。 */
  const PORT = { egg_10:10, tofu:2, natto:3, rice_5:33, cabbage:4, onion:3, pork:2, chicken:2, salmon:2, pasta:5, curry_roux:8, tuna_can:3, shoyu:40, fz_udon:5, olive_oil:30, toshikoshi:2, mochi:10 };
  const RECIPES = [
    { id:"tkg", n:"卵かけごはん", need:{ rice_5:1, egg_10:1 }, min:10, fill:35, mood:3 },
    { id:"natto", n:"納豆ごはん", need:{ rice_5:1, natto:1 }, min:10, fill:35, mood:2 },
    { id:"medama", n:"目玉焼き", need:{ egg_10:2 }, min:10, fill:20, mood:2 },
    { id:"yudofu", n:"湯豆腐", need:{ tofu:1 }, min:15, fill:20, mood:3 },
    { id:"yasai", n:"豚肉と野菜の炒め物とごはん", need:{ rice_5:1, pork:1, cabbage:1 }, min:25, fill:70, mood:8 },
    { id:"oyako", n:"親子丼", need:{ rice_5:1, chicken:1, egg_10:1, onion:1 }, min:30, fill:75, mood:10 },
    { id:"sake", n:"鮭の塩焼きと湯豆腐の定食", need:{ rice_5:1, salmon:1, tofu:1 }, min:30, fill:70, mood:10 },
    { id:"buta_don", n:"豚丼", need:{ rice_5:1, pork:1, onion:1 }, min:25, fill:70, mood:7 },
    // v282: 食品売り場の品物で作れる料理
    { id:"curry", n:"ポークカレー", need:{ rice_5:1, curry_roux:1, pork:1, onion:1 }, min:40, fill:80, mood:12 },
    { id:"tuna_pasta", n:"ツナとキャベツのパスタ", need:{ pasta:1, tuna_can:1, cabbage:1, olive_oil:1 }, min:20, fill:65, mood:8 },
    { id:"kake_udon", n:"かけうどん", need:{ fz_udon:1, shoyu:1 }, min:10, fill:45, mood:4 },
    { id:"toshikoshi", n:"年越しそば", need:{ toshikoshi:1 }, min:15, fill:45, mood:6 },
    { id:"zoni", n:"お雑煮（すまし汁・鶏肉）", need:{ mochi:1, chicken:1 }, min:20, fill:50, mood:8 } ];
  // 1 人分ずつの残り: P.pantry[id] は開けた袋の残り。袋（P.inv）の数と合わせて数える
  function pantryHave(id){ P.pantry = P.pantry || {}; const e = P.inv.find(v => v.id === id); return (P.pantry[id] || 0) + (e ? e.n * (PORT[id] || 1) : 0); }
  function pantryUse(id, k){ P.pantry = P.pantry || {}; for(let i = 0; i < k; i++){ if(!(P.pantry[id] > 0)){ const e = P.inv.find(v => v.id === id); if(!e) return; e.n--; if(e.n <= 0) P.inv.splice(P.inv.indexOf(e), 1); P.pantry[id] = PORT[id] || 1; } P.pantry[id]--; } }
  function cookPanel(){ statInit(); const ok = (r) => Object.entries(r.need).every(([id, k]) => pantryHave(id) >= k);
    let h = '<div class="ls-h"><b>台所</b><button type="button" data-x>閉じる</button></div><small>材料はスーパーで買えます（買った袋から 1 人分ずつ使います）。外食より安く、おなかも気分も満たされます。</small>';
    h += '<div class="ls-row"><span>水を飲む<i>体力が少し戻る</i></span><span><button type="button" data-cook="water">飲む</button></span></div><b>料理</b>';
    RECIPES.forEach(r => { const can = ok(r); h += '<div class="ls-row"><span>' + esc(r.n) + "<i>" + Object.entries(r.need).map(([id, k]) => esc(itemOf(id).n.replace(/ [0-9].*| 1 .*|（.*）/g, "")) + " " + k + "（" + pantryHave(id) + "）").join("・") + "・約 " + r.min + " 分</i></span><span>" + (can ? '<button type="button" data-cook="' + r.id + '">作る</button>' : "<b>材料が足りない</b>") + "</span></div>"; });
    const sp = el("life-shop") || (shopPanel(true, {}), el("life-shop")); shopPanel(false); sp.hidden = false; sp._o = { cook:true }; sp.innerHTML = h;
    sp.onclick = (e) => { const t = e.target; if(t.closest("[data-x]")){ sp.hidden = true; return; } const b = t.closest("[data-cook]"); if(!b) return;
      if(b.dataset.cook === "water"){ statAdd("water"); toast("蛇口の水を飲みました。"); hudTick(true); return; }
      const r = RECIPES.find(q => q.id === b.dataset.cook); if(!r || !ok(r)) return; if(P.st.full > 90){ toast("おなかがいっぱいです。"); return; }
      sp.hidden = true; Object.entries(r.need).forEach(([id, k]) => pantryUse(id, k)); P.trash = (P.trash || 0) + 0.15; fade(true, r.n + " を作っています…（約 " + r.min + " 分）");
      setTimeout(() => { Clock.skipTo(S.clock + r.min * 60); P.st.full = Math.min(100, P.st.full + r.fill); moodAdd(r.mood); statAdd2(0, -1); const first = !(P.cooked || []).includes(r.id); P.cooked = (P.cooked || []).concat(first ? [r.id] : []);
        if(first){ memAdd("はじめての" + r.n, "家で作った"); xpAdd(30, "料理"); } else xpAdd(8, "料理"); seasonCook(r); d1("eat"); fade(false); toast(r.n + " を作って食べました。" + (first ? "はじめて作りました。" : ""), 4800); hudTick(true); save("cook"); }, 1100); }; }
  function shower(){ fade(true, "シャワーを浴びています…（約 15 分）"); setTimeout(() => { Clock.skipTo(S.clock + 15 * 60); statInit(); P.st.clean = 100; moodAdd(P.stock && P.stock.det > 0 ? 4 : 2); statAdd2(0, 2); fade(false);
      toast("さっぱりしました。" + (P.stock && P.stock.det > 0 ? "" : "洗濯洗剤がないので、服は洗えていません（スーパーで買えます）。"), 4800); hudTick(true); save("bath"); }, 900); }
  const STOCK = { tp_12:["tp", 12, "トイレットペーパー"], detergent:["det", 30, "洗濯洗剤"], trash_bag:["bag", 35, "ゴミ袋"] };
  function stockPut(id){ const it = itemOf(id), e = P.inv.find(v => v.id === id); if(!e) return; e.n--; if(e.n <= 0) P.inv.splice(P.inv.indexOf(e), 1); P.stock = P.stock || {};
    if(id === "toothbrush"){ moodAdd(2); toast("歯ブラシを新しくしました。すっきり。"); hudTick(true); save("stock"); return; }
    const q = STOCK[id]; if(q){ P.stock[q[0]] = (P.stock[q[0]] || 0) + q[1]; toast(it.n + " をしまいました（あと約 " + P.stock[q[0]] + " 日分）。"); } save("stock"); }
  // 1 日ごと: 日用品を使う。切れていると気分が下がり、知らせる
  function stockDay(){ P.stock = P.stock || { tp:5, det:10, bag:10 }; const out = []; P.trash = (P.trash || 0) + 0.3;
    if(P.trash >= 3){ moodAdd(-2); out.push("家にごみがたまっています（燃えるごみは月・木の朝 8:30 まで）"); }
    for(const [, [k, , n]] of Object.entries(STOCK)){ if(P.stock[k] > 0) P.stock[k]--; else out.push(n); }
    const gone = out.filter(n => !/ごみ/.test(n)); if(gone.length) moodAdd(-3 * gone.length);
    return out.length ? out.map(n => /ごみ/.test(n) ? n : n + " が切れています（スーパーで買えます）").join("。") : null; }
  // 月・木の朝 6:00〜8:30 に家を出ると、ごみを出す（ゴミ袋があれば）
  function trashOut(){ const t = tod(), wd = wdOf(dayIdx()); if(!(P.trash > 0.4) || !(wd === 1 || wd === 4) || t < 6 * 3600 || t > 8.5 * 3600) return;
    if(!(P.stock && P.stock.bag > 0)){ toast("今日は燃えるごみの日ですが、ゴミ袋がありません（スーパーやコンビニで買えます）。", 4800); return; }
    P.trash = 0; moodAdd(1); xpAdd(5, "ごみ出し"); toast("燃えるごみを、ごみ置き場に出しました。", 3800); }
  function consume(id){ const e = P.inv.find(v => v.id === id), it = itemOf(id); if(!e || !it) return;
    if(it.kind === "ingr"){ toast(it.n + " は料理の材料です。家の台所で「料理する」と使えます。", 4200); return; }
    if(it.cat === "mag"){ e.n--; if(e.n <= 0) P.inv.splice(P.inv.indexOf(e), 1); moodAdd(6); toast(it.n + " を読みました。気分が上がりました。"); hudTick(true); return; }
    if(it.cat === "med" && it.kind === "goods") return medUse(id, e, it);
    if(it.cat === "post") return nengaUse(id, e, it);
    if(it.kind === "goods"){ if(!(place && place.kind === "home")){ toast(it.n + " は家で使う物です。家の中で使うと、しまえます。", 4200); return; } stockPut(id); return; }
    if(it.fill && P.st.full > 95){ toast("おなかがいっぱいです。"); return; }
    seasonEat(it);
    e.n--; if(e.n <= 0) P.inv.splice(P.inv.indexOf(e), 1); statAdd(id); hudTick(true); toast(it.n + (it.kind === "drink" ? " を飲みました。" : " を食べました。")); if(it.kind === "food") d1("eat"); }

  // 寝る: 時間は飛ばさない。布団で寝ている間（ゲームを閉じていても）体力が戻る（7 時間でいっぱい）。保存してから寝る
  let sleeping = false;
  function sleep(){ ask("布団で寝ますか？ 寝ている間に体力が戻ります（7 時間でいっぱい）。保存してから寝るので、そのままゲームを閉じても大丈夫です。", "寝る", "まだ").then(ok => { if(!ok) return;
    d1("sleep"); sleeping = true; P.sleep = { at:Date.now() }; save("sleep"); fade(true, "おやすみなさい…"); sleepUI(true); }); }
  function sleepUI(on2){ let e = el("life-sleep"); if(!e){ e = document.createElement("div"); e.id = "life-sleep"; e.innerHTML = '<p id="ls-t"></p><button type="button" id="ls-up">起きる</button>'; document.body.appendChild(e); el("ls-up").addEventListener("click", wake); } e.hidden = !on2; }
  function wake(){ if(!sleeping) return; sleeping = false; P.sleep = null; sleepUI(false); fade(false); const nf = placedN(), mb = nf >= 3 ? Math.min(12, nf * 2) : 0; if(mb) moodAdd(mb); save("wake"); toast("起きました。" + hm(S.clock) + "です。体力 " + Math.round(P.st.en) + "。" + (mb ? "お気に入りの家具に囲まれて、気分が上がりました。" : "")); hudTick(true); }
  function sleepTick(dt){ if(!sleeping) return; P.st.en = Math.min(100, P.st.en + dt * (P.sick ? 70 : 100) / (7 * 3600)); P.st.full = Math.max(0, P.st.full - dt * 1.5 / 3600); const t = el("ls-t"); if(t) t.textContent = "おやすみ中（" + hm(S.clock) + "）・体力 " + Math.round(P.st.en) + "・閉じても続きます"; }
  // 閉じていた間: 寝ていたら体力を戻す。仕事中なら終わった分の給料。お腹は閉じている間は減らない
  function awayProc(h){ statInit(); workInit();
    if(P.sleep && P.sleep.at){ P.st.en = Math.min(100, P.st.en + h * 100 / 7); P.st.full = Math.max(0, P.st.full - h * 1.5); }
    if(P.work.on) setTimeout(workTick, 1600); }
  // 古い保存（時刻が架空の 2027 年 4 月から進むもの）を、今の日付に合わせて移す
  function toReal(){ if(P.rt) return; const t = realDay(), dd = t - (P.day || 0); const sh = (v) => (typeof v === "number" ? v + dd : v);
    P.d0 = sh(0); P.proc = t; (P.log || []).forEach(l => l.d = sh(l.d)); (P.bills || []).forEach(b => b.d = sh(b.d));
    if(P.work){ (P.work.hist || []).forEach(x => x.d = sh(x.d)); if(P.work.iv) P.work.iv.d = sh(P.work.iv.d); if(P.work.job) P.work.job.from = sh(P.work.job.from); const tot = Object.values(P.work.earn || {}).reduce((a, v) => a + v, 0); P.work.earn = {}; if(tot) P.work.earn[ymOf(t)] = tot; }
    P.wake = false; P.rt = 1; }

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
  // 店の描き方を先に作る（準備の画面・始めてすぐの数コマで。止まるならこの間に止まる）
  let warmG = null, warmN = 0;
  function warmUp(){ if(warmG) return; try { warmG = LifeStore.warm(); scene.add(warmG); warmN = 0; } catch(e){ warmG = null; } }
  function warmTick(){ if(!warmG) return; if(warmN === -1) return; const d = new THREE.Vector3(); camera.getWorldDirection(d); warmG.position.copy(camera.position).addScaledVector(d, 0.5); warmG.quaternion.copy(camera.quaternion);
    if(++warmN > 6){ scene.remove(warmG); warmN = -1; } }
  let syncT = 0, workTickT = 0, d1T = 0;
  function realSync(dt){ syncT += dt; if(syncT < 1) return; syncT = 0; if(!P) return;
    const want = (realDay() - P.day) * 86400 + realSec(); if(Math.abs(want - S.clock) > 1.5) Clock.jump(want); syncLight(); bgmTick(); }   // 止めていた・裏にしていた分を現実に合わせる
  function tick(dt){
    if(!on) return;
    warmTick(); realSync(dt); if(!navOn && mode !== "setup") navHost(); depsFill(false);
    if(sleeping){ sleepTick(dt); hudTick(false); return; }
    if(P && P.work && P.work.on){ workTickT = (workTickT || 0) + dt; if(workTickT > 1){ workTickT = 0; workTick(); } }
    if(mode === "setup"){ setupTick(dt); return; }
    playT += dt; if(!(P.work && P.work.on)) statTick(dt); hudTick(false); storyTick(dt);
    if(clv && clv.st === "wait" && clv.sat && performance.now() - clv.t0 > clv.need){ clv.st = "called"; chime(); setTimeout(chime, 400); toast(P.name + " さん、診察室 1 へお入りください（奥の左の扉）。", 5200); }
    if(eatOrd && !eatOrd.ready && performance.now() - eatOrd.t0 > eatOrd.wait){ eatOrd.ready = true; chime(); toast("お待たせしました。" + eatOrd.m.n + " です。" + (eatOrd.self ? "受け取りました。空いている席で食べましょう（席の前で F）。" : "席の前で F で食べられます。"), 5200); }
    if(tray && !tray.ready && performance.now() - tray.t0 > 18000){ tray.ready = true; chime(); setTimeout(chime, 350); toast("ピピピッ。呼び出しベルが鳴りました。" + tray.shop + " のカウンターで受け取りましょう（F）。", 5600); }
    if(mode === "in"){ indoorTick(dt); const pp = el("life-prompt"); if(pp && !pp.hidden) pp.hidden = true; if(carG && carG.visible) carG.visible = false; if(extG && extG.visible) extG.visible = false; }
    else if(mode === "drive"){ driveTick(dt); }
    else {
      const w = Walk.where, p = el("life-prompt") || (() => { const e = document.createElement("div"); e.id = "life-prompt"; e.hidden = true; e.addEventListener("click", () => promptGo()); document.body.appendChild(e); return e; })();
      shopScanT += dt; if(shopScanT > 0.4){ shopScanT = 0; shopScan(); spotScan(); carMesh(); extNight(false); extGomi(); }
      stuckTick(dt);
      if(extG && !extG.visible) extG.visible = true;
      if(d1On()){ d1T += dt; if(d1T > 0.2){ d1T = 0; if(w && door && P.d1.from === "eki" && !P.d1.done.arrive && Math.hypot(w.x - door.x, w.z - door.z) < 12) d1("arrive"); d1Render(false); } }
      const nearHome = !!(w && door && !Walk.life.busy && Math.hypot(w.x - door.x, w.z - door.z) < 2.4);
      const lab = nearHome ? "家に入る" : nearShop ? (nearShop.kind === "post" && !shopOpen(nearShop) && atBox(nearShop) && P.inv.some(v => v.id === "nenga_w") && nengaPost(boxDay()) ? "入口の横のポストに年賀状を出す（" + nearShop.name + "）" : (shopOpen(nearShop) ? nearShop.name + "に入る" : nearShop.name + (nearShop.kind === "clinic" ? "（休診中）" : nearShop.kind === "post" ? (postDayOff(nearShop) ? "（今日は休み）" : "（時間外）") + (nearShop._bp && P.inv.some(v => v.id === "nenga_w") && nengaPost(boxDay()) ? "：年賀状は横のポストへ" : "") : "（閉店中）"))) : nearSpot ? nearSpot.kind === "ckjob" ? nearSpot.lab : nearSpot.name + (nearSpot.kind === "chika" ? "へ下りる" : nearSpot.kind === "shrine" ? "でお参りする" : nearSpot.kind === "mall" ? "に入る" : "に入る（" + yen(nearSpot.fee) + "）") : nearCar() ? "車に乗って出かける" : "";
      if(p._lab !== lab){ p._lab = lab; p.innerHTML = "<kbd>F</kbd>" + esc(lab); }
      if(p.hidden === !!lab) p.hidden = !lab;
      autoT += dt; if(autoT > 120){ autoT = 0; save("auto"); }
    }
    const day = P.day + Math.floor(S.clock / 86400); if(day !== lastDay){ lastDay = day; if(!(day > (P.proc ?? day) && dayProc())) toast(dateText(day) + " になりました。"); }
  }

  function promptGo(){ if(driving()){ driveF(); return; } if(locked() || performance.now() - movedAt < 1600) return; hold(500); const w = Walk.where; if(w && door && Math.hypot(w.x - door.x, w.z - door.z) < 2.4){ if(mansionOf(homeOf(P.home))) enterLobby(); else enterHome(false); } else if(nearShop) enterShop(nearShop); else if(nearSpot) spotGo(nearSpot); else if(nearCar()) carPanel(); }

  /* ---------- キー（家の中・準備の間は徒歩のキーを止める） ---------- */
  function keysInit(){
    addEventListener("keydown", (e) => {
      if(!on) return; const t = e.target && e.target.tagName; if(["INPUT", "SELECT", "TEXTAREA"].includes(t)) return;
      const k = e.key.toLowerCase();
      if(mode === "setup"){ if(!["p", "escape"].includes(k)) e.stopImmediatePropagation(); return; }
      if(k==="l" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !sleeping && !warpJob && !fadeOnAt && !(el("life-ask") && !el("life-ask").hidden)){ e.stopImmediatePropagation(); e.preventDefault(); if(!e.repeat) lifeMenu(); return; }
      if(k==="escape" && el("life-menu") && !el("life-menu").hidden){ e.stopImmediatePropagation(); e.preventDefault(); el("life-menu").hidden=true; resetInput(); return; }
      if(mode === "in"){
        if(k === "p" || k === "escape") return;
        e.stopImmediatePropagation(); e.preventDefault();
        if(k === "f" || k === "c" || k === "enter"){ if(!e.repeat){ const n = nearAct(); if(n) act(n.k + (n.cat ? ":" + n.cat : "")); } return; }   // v262: 画面のボタンと同じく、種類（cat）も渡す（以前はキーだとフードコートや棚で何も起きなかった）
        IN.keys.add(k); return;
      }
      if(mode === "drive"){ if(k === "f" && !e.repeat){ e.stopImmediatePropagation(); e.preventDefault(); driveF(); } return; }
      if(mode === "out"){
        if(k === "g"){ e.stopImmediatePropagation(); toast("見た目は「岡山で生活」を始める時に決めたものです。"); return; }
        if(k === "f" && !e.repeat){ const p = el("life-prompt"); if(p && !p.hidden){ e.stopImmediatePropagation(); e.preventDefault(); promptGo(); } }
        if(k === "n" && !e.repeat){ e.stopImmediatePropagation(); e.preventDefault(); navPanel(); }
        if(k === "t" && !e.repeat){ e.stopImmediatePropagation(); e.preventDefault(); phoneKey(); }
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
  // v349: ナビに出す運賃の見込み（onRide と同じ決まり）
  const fareFor = (kind, km, hs, n) => kind === "bus" ? busFare(km) : jrFare(km) + (hs ? hsExpress(km, n) : 0);
  return { fareFor, get wanted(){ return wanted; }, get on(){ return on; }, get mode(){ return mode; }, realSec, realPeriod, seasonName, boot, steps:bootSteps, bootClock:()=>realSync(1.1), tick, go, menuLabel, startLabel, save, HOMES, _P:() => P, _warpTest:(n, sd) => warpTest(n || 400, sd), _warpSpot:(x, z) => warpSpot(x, z), _spots:() => SPOTS, _xp:(v) => xpAdd(v, "試し"), _house:() => housePanel(), _phone:() => phonePanel(), _work:() => workPanel(), _home:() => enterHome(false), _lv:() => lvOf(P.xp || 0), _spotGo:(id) => { const s = (SPOTS || []).find(v => v.id === id); if(s) spotGo(s); }, _ride:(ev, r) => onRide(ev, r), _door:() => door, _shops:() => SHOPS, _tp:(x, z, yaw) => Walk.life.teleport(x, z, yaw), _near:() => nearShop, _skip:(t) => Clock.skipTo(t), _clock:() => S.clock, _dayProc:() => dayProc(), _surf:(x, z) => Car.inG(x, z) ? Car.pedestrianSurface(x, z) : -1, _where:() => Walk.where && { x:Walk.where.x, z:Walk.where.z, yaw:Walk.life.yaw }, _eki:() => ekiStart(), _stops:(re) => { const o = []; for(const l of (Walk.svc || [])) for(const st of (l.stops || [])) if(st.entry && new RegExp(re).test(st.name || "")) o.push({ k:l.kind, n:st.name, x:st.entry.x, z:st.entry.z, y:st.entry.y }); return o; }, _usable:(x, z) => Walk.life.usable(x, z, Car.hAt(x, z)), _land:(x, z) => Walk.life.landing(x, z), _d1:() => d1Target(), _pl:() => place, _in:() => place && { kind:place.kind, x:IN.x, z:IN.z, yaw:IN.yaw, acts:place.acts.map(a => ({k:a.k, cat:a.cat, lab:a.lab, x:a.x, z:a.z, r:a.r})), near:nearAct()?.lab, set:(x, z, yaw) => { IN.x = x; IN.z = z; if(yaw != null) IN.yaw = yaw; actsKey = ""; }, act } };   // _ で始まるのは試験用
})();
