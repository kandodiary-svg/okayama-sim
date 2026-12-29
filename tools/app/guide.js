/* v441: 操作の説明（どのモードも同じ形）
   ・カード: そのモードで初めて遊ぶ時に 1 回だけ、始まった直後に出す（読む間は止まっている）。閉じたら次からは出ない。右上の「?」でいつでも開ける。
     1 = やることの順番（大きなキー、タッチの画面では画面のボタンの名前）、2 = ほかの操作の一覧
   ・運転しながらの案内（路線バスの標準モードだけ）: 上の細い札に「いま押すキー」を 1 つずつ出す。初めての時に出し、停留所に 2 回停まれたら自動で終わる。× で消せる。
     上級者モードは前からある案内（BusX の bx-guide）を使う
   書いてあるキーは、実際の入力の処理（Car の keydown、Bus.doorKey、powerUp/brakeUp、Heli、Walk、Life）と合わせること。変えたらここも直す。
   試験用: ?guide=1 必ず出す / ?guide=0 出さない。?dbg=1 と自動操作のブラウザでは自動では出さない */
const Guide = (() => {
  const KEY = "oka_guide", Q = new URLSearchParams(location.search), q = Q.get("guide");
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch(e){}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch(e){} };
  const touch = () => document.body.classList.contains("touchui");
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const auto = q === "1" || (q !== "0" && !Q.has("dbg") && !navigator.webdriver && !mem.all);
  /* ---- 中身: st = 順番（t やること, k [[キー, 押し方]], b 画面のボタン, d 説明）、more = [キー, 何をするか]、tm = タッチの時の「ほか」 ---- */
  const common = () => [["P", "一時停止"], ...(Life.on || (Clock.inSession() && Clock.serviceLocked) ? [] : [["N", "時間帯を変える"], ["M", "天気を変える"]]), ["J", "スタンプ帳"]];   // 時刻表どおりの運転中と生活モードでは、時間帯と天気は変えられない
  const bus = () => ({ kind: "bus", ti: "路線バスの運転", go: "運転を始める",
    st: [
      { t: "扉を閉める", k: [["F", "押す"]], b: "「扉を閉める」", d: "お客様が乗り終わったら。" + (Dia.on ? "まだ早い時は、左上に「あと 〇 秒で発車OK」と出ます。" : "") },
      { t: "アクセルで発車する", k: [["↑", "押している間 加速"]], b: "「アクセル」を押す", d: "離すとゆっくり遅くなります。赤信号では止まります。" },
      { t: "ハンドルを切る", k: [["←", ""], ["→", "押している間"]], b: "左下のハンドルを回す", d: "道路の青い帯の上を走ります。" },
      { t: "ブレーキで停留所に止める", k: [["↓", "押している間 減速"]], b: "「ブレーキ」を押す", d: "道路の黄色い「バス」の枠に入ります。左上の「停車位置」のバーで、印が緑に入ったら止まります。" },
      { t: "扉を開ける", k: [["F", "押す"]], b: "「扉を開ける」", d: "乗り降りが終わったら、1 に戻ります。" + (Dia.on ? "遅れは 2 分まで、早い発車は 30 秒まで減点なしです。" : "") } ],
    more: [["Space", "急ブレーキ"], ["↓ 長押し", "止まってから 1 秒で後退（いったん離して ↓ で下がる、↑ で前進に戻る）"], ["V", "視点を変える（運転席・外から）"], ["Q / E / Z", "左・右・後ろを見る（運転席）"], ["H", "警笛"], ["C", "定速走行（＋ / − で調整）"], ["T", "動けない時に道路へ戻る"], ["I", "時刻表"], ["F2", "画面の案内を隠す・出す（運転席）"], ...common()],
    tm: ["ハンドルの真ん中をタップ: 警笛", "D / R: 前進と後退の切り替え（止まってから）", "画面を横にドラッグ: まわりを見る（運転席）", "⟲: 視点を変える", (Mobile.phone() ? "「⋯」→" : "") + "「道路に戻る」: 動けない時"],
    coach: true });
  const busX = () => ({ kind: "busx", ti: "路線バスの運転（上級者モード）", go: "運転を始める",
    st: [
      { t: "ベルト、キー、エンジン", k: [["U", "ベルト"], ["O", "キー ON"], ["O", "長押しで始動"]], b: "「操作ボタン」の中のベルト・キー（長押しで始動）", d: "空気圧（扉やブレーキを動かす力）が上がるまで待ちます。" },
      { t: "扉を開けて乗せ、閉める", k: [["G", "中扉（乗る人）"], ["F", "前扉（降りる人）"]], b: "中扉・前扉", d: "乗り降りが終わったら閉めます。" },
      { t: "ギアを入れて発車する", k: [["Shift", "クラッチ 押したまま"], ["2", "2 速"], ["．", "右の合図（ピリオド）"], ["B", "駐車ブレーキ（P）を解除"]], b: "クラッチ・2・右 ▶・P ブレーキ", d: "↑ を少し踏みながら Shift を離すと、つながって動き出します。", td: "「アクセル」を少し踏みながらクラッチを離すと、つながって動き出します。" },
      { t: "変速しながら走る", k: [["Shift", "押したまま"], ["1〜6", "ギア"]], b: "クラッチとギアの数字", d: "1,800 回転くらいで上のギアへ。止まる前に Shift を踏みます。", td: "1,800 回転くらいで上のギアへ。止まる前にクラッチを踏みます。" },
      { t: "停留所に止める", k: [["，", "左の合図（カンマ）"], ["↓", "ブレーキ"], ["Shift + 0", "ギアを N（切る）"]], b: "◀ 左・ブレーキ・クラッチ・N", d: "左上の「停車位置」のバーで、印が緑に入ったら止まります。止まったら 2 に戻ります。" } ],
    note: (touch() ? "次に押すボタン" : "次に押すキー") + "は、画面の下の案内が 1 つずつ出します。むずかしい時は、左上の「標準モードにする」で自動変速に替えられます。",
    more: [["X", "排気ブレーキ（下り坂などで使う弱いブレーキ）"], ["L", "ニーリング（車体を下げる）"], ["/", "ハザード"], ["R", "後退（クラッチを踏んで）"], ["V", "視点を変える"], ["H", "警笛"], ["T", "動けない時に道路へ戻る"], ["I", "時刻表"], ...common()],
    tm: ["「操作ボタン」を開くと、全部のボタンが出ます", "ハンドルの真ん中をタップ: 警笛"] });
  const rail = () => { const jr = !!VEH().jr, one = !!VEH().oneH, stop = jr ? "駅" : "電停";
    return { kind: jr ? "jr" : "tram", ti: jr ? "JR・新幹線の運転" : "路面電車の運転", go: "運転を始める",
      st: [
        { t: "ドアを閉める", k: [["D", "押す"]], b: "「ドア」", d: "お客様が乗り終わり、発車の時刻になったら。" },
        one ? { t: "進む", k: [["W", "1 段ずつ"]], b: "「力行」を 1 段ずつ", d: "ブレーキが残っている時は、先にゆるみます。" }
            : { t: "ブレーキをゆるめて、進む", k: [["↑", "ブレーキをゆるめる 1 段ずつ"], ["W", "マスコンを進める 1 段ずつ"]], b: "「力行」を 1 段ずつ", d: "↑ を何回か押してブレーキを 0 にしてから、マスコン（進む力のハンドル）を進めます。", td: "「力行」は進む力です。ブレーキが残っている時は、先にゆるみます。" },
        one ? { t: "力を切って、惰性で走る", k: [["C", "切る"]], b: "「惰行」", d: "制限速度と信号を見ながら走ります。" }
            : { t: "力を切って、惰性で走る", k: [["S", "マスコンを戻す 1 段ずつ"], ["C", "一度に全部戻す"]], b: "「惰行」", d: "制限速度と信号を見ながら走ります。" },
        { t: stop + "に止める", k: [["↓", "ブレーキ 1 段ずつ"]], b: "「制動」を 1 段ずつ", d: (jr ? "高速からは長い距離が要ります（新幹線の 300km/h からは約 4.5km）。「ブレーキ目安」より速い時は早めに。" : "") + "左上の「停止位置」のバーで、印が緑に入ったら止まります。" },
        { t: "ドアを開ける", k: [["D", "押す"]], b: "「ドア」", d: "乗り降りが終わったら、1 に戻ります。" } ],
      more: [["Space", "非常ブレーキ"], ["H", "警笛"], ["V", "視点を変える（運転台・外から）"], ["Q / E / Z", "左・右・後ろを見る（運転台）"], ["ドラッグ", "運転台のマスコンとブレーキのハンドルも動かせる"], ["I", "時刻表"], ["F2", "画面の案内を隠す・出す（運転台）"], ...common()],
      tm: ["「非常」: 非常ブレーキ、「警笛」: 警笛", "◀左 / 右▶: 押している間、横を見る（運転台）", "画面のハンドルを指でドラッグしても動かせます"] }; };
  const car = () => { const bike = !!(Car.P && Car.P.bike);
    return { kind: bike ? "bike" : "car", ti: bike ? "バイクの運転" : "車・トラックの運転", go: "運転を始める",
      st: [
        { t: "アクセルで走る", k: [["↑", "押している間 加速"]], b: "「アクセル」を押す", d: "" },
        bike ? { t: "車体を傾けて曲がる", k: [["←", ""], ["→", "長押しほど深く"]], b: "左下のハンドルを回す", d: "速い時は浅く、早めに減速してから曲がります。" }
             : { t: "ハンドルを切る", k: [["←", ""], ["→", "押している間"]], b: "左下のハンドルを回す", d: "角を曲がる前に、30 km/h くらいまで落とします。" },
        { t: "ブレーキで止まる", k: [["↓", "押している間 減速"]], b: "「ブレーキ」を押す", d: "" },
        { t: "後ろへ下がる", k: [["↓", "止まってから長押し"]], b: "止まってから「R」", d: "↑ で前進に戻ります。", td: "「アクセル」で下がり、「D」で前進に戻ります。" },
        { t: "行き先を探す（ナビ）", k: [["G", "押す"]], b: "「ナビ」", d: "名前で探すか、地図で選ぶと、曲がる所を案内します。" } ],
      more: [["Space", bike ? "急ブレーキ（傾いたままだと転倒）" : "急ブレーキ"], ["R", "前進と後退の切り替え"], ["V", "視点を変える"], ["Q / E / Z", "左・右・後ろを見る（運転席）"], ["H", "警笛"], ...(bike ? [] : [["C", "定速走行（＋ / − で調整）"]]), ["T", "動けない時に道路へ戻る"], ...(Taxi.on ? [["Y", "お客さんを乗せる（タクシー営業）"]] : []), ...(Life.on && Life.mode === "drive" ? [["F", "車を降りる（止まってから）"]] : []), ...common()],
      tm: ["ハンドルの真ん中をタップ: 警笛", "画面を横にドラッグ: まわりを見る（運転席）", "⟲: 視点を変える", (Mobile.phone() ? "「⋯」→" : "") + "「道路に戻る」: 動けない時"] }; };
  const heli = () => ({ kind: "heli", ti: "ヘリコプターの操縦", go: "飛び始める",
    st: [
      { t: "上がる・下がる", k: [["Space", "上がる"], ["F", "下がる"]], b: "右の「上昇」「下降」", d: "" },
      { t: "前へ進む", k: [["W", "前"], ["S", "後ろ"]], b: "左の ▲ ▼", d: "" },
      { t: "向きを変える", k: [["A", "左"], ["D", "右"]], b: "左の ⟲ ⟳", d: "" },
      { t: "着陸する", k: [["F", "ゆっくり下げる"]], b: "「下降」", d: "広い所や屋上に、速さを落として降ります。" } ],
    more: [["Shift", "速く飛ぶ"], ["Q / E", "横へ動く"], ["O", "自動で街を一周"], ["V", "視点を変える（後ろ・操縦席・真下）"], ["ドラッグ", "見る向き、ホイールで距離"], ...common()],
    tm: ["「速く」を押している間は速く飛びます", "「自動周回」: 街を一周します" + (Mobile.phone() ? "（「⋯」の中）" : ""), "画面をドラッグ: 見る向き"] });
  const walk = () => { const life = Life.on;
    return { kind: life ? "life" : "walk", ti: life ? "「岡山で生活」の操作" : "徒歩の操作", go: "歩き始める",
      st: [
        { t: "歩く", k: [["W", "前"], ["S", "後ろ"], ["A", "左"], ["D", "右"]], b: "左下のスティック", d: "Shift を押している間は走ります。", td: "いっぱいに倒すと早足、「走る」を押すと走ります。" },
        { t: "見回す", k: [["←", ""], ["→", "向きを変える"]], b: "画面をドラッグ", d: "画面をクリックすると、マウスで見回せます（Esc で解除）。", td: "指を横に動かすと、向きが変わります。" },
        life ? { t: "入る・話す・使う", k: [["F", "「F：〇〇」が出たら押す"]], b: "下に出る札をタップ", d: "家、お店、車、名所の前で使います。" }
             : { t: "電車やバスに乗る", k: [["F", "乗る・座る・降りる"]], b: "右下に出るボタン", d: "扉が開いたら中へ歩き、席の近くで押します。" },
        life ? { t: "スマホを開く", k: [["T", "押す"]], b: "右上の「スマホ」", d: "地図、家さがし、仕事、買い物はここから。" }
             : { t: "行き方を探す（ナビ）", k: [["L", "押す"]], b: "「ナビ」", d: "歩き、バス、電車の乗りつぎを案内します。" } ],
      more: [["H", "タクシーを呼ぶ"], ["B", "降車ボタン（バス）"], ...(life ? [["N", "ナビ"], ["Shift + L", "生活のメニュー"]] : [["G", "自分の姿を変える"]]), ["R", "道路の矢印を出す・消す（案内中）"], ["V", "視点を変える"], ["I", "時刻表"], ["K", "時刻表を調べる"], ["J", "スタンプ帳"], ...(life ? [] : [["N", "時間帯を変える"]]), ["M", "音を出す・消す"], ["P", "一時停止"]],
      tm: ["「走る」: 走ると歩くの切り替え", "「視点」: 視点を変える", "「タクシーを呼ぶ」: 近くの道に呼ぶ", "2 本指でつまむ: 視点の距離"] }; };
  function now(){
    if(PAGE === "menu") return null;
    if(Walk.active){ if(Walk.drive || (Life.on && Life.mode === "drive")) return car(); return walk(); }
    if(S.mode === "bus") return Bus.active ? (BusX.on ? busX() : bus()) : null;
    if(S.mode === "car") return Car.C.active ? car() : null;
    if(S.mode === "heli") return heli();
    if(S.mode === "tram" && S.running) return rail();
    return null;
  }
  // ゲームパッドをつないでいる時だけ、パッドの操作も出す（Pad.poll と合わせること）
  const PADS = { bus: ["左スティック: ハンドル", "RT: アクセル", "LT: ブレーキ", "A: 扉", "X: 警笛", "Y: 視点", "Back: 前進と後退", "Start: 道路に戻る"], tram: ["RB / LB: マスコンを進める・戻す", "RT / LT: ブレーキを強める・弱める", "A: ドア", "B: 非常ブレーキ", "X: 警笛", "Y: 視点"],
    heli: ["左スティック: 前後と向き", "RT / LT: 上がる・下がる", "右スティック: 横へ・上下", "RB: 速く", "Y: 視点", "X: 自動周回"], walk: ["左スティック: 歩く", "右スティック: 見回す", "RT: 走る", "A: 乗る・座る", "Y: 視点", "X: タクシーを呼ぶ", "B: 降車ボタン"] };
  const pads = (k) => !Pad.connected ? null : k === "jr" ? PADS.tram : k === "life" ? PADS.walk : k === "car" || k === "bike" ? PADS.bus.filter(t => !t.startsWith("A:")) : PADS[k] || null;
  /* ---- カード ---- */
  let G = null, back = null;
  const kbd = (k) => k.map(([c, w]) => '<span class="gk">' + (c ? "<kbd>" + esc(c) + "</kbd>" : "") + (w ? "<small>" + esc(w) + "</small>" : "") + "</span>").join("");
  function draw(){
    const tu = touch(), first = !mem[G.kind];
    $("guide-t").textContent = G.ti;
    $("guide-b").innerHTML = '<ol class="g-st">' + G.st.map((s, i) => '<li><b class="g-n">' + (i + 1) + '</b><div class="g-k' + (!tu && s.k.length === 4 && s.k.every(x => x[1].length < 4) ? " g4" : "") + '">' + (tu ? '<span class="gk gb">' + esc(s.b) + "</span>" : kbd(s.k)) + '</div><div class="g-d"><strong>' + esc(s.t) + "</strong>" + ((tu && s.td) || s.d ? "<small>" + esc(tu && s.td || s.d) + "</small>" : "") + "</div></li>").join("") + "</ol>" +
      (G.note ? '<p class="g-note">' + esc(G.note) + "</p>" : "") +
      '<details class="g-more"' + (first ? "" : " open") + "><summary>ほかの操作</summary>" + (tu ? "<ul>" + G.tm.map(t => "<li>" + esc(t) + "</li>").join("") + "</ul>" : '<div class="g-list">' + G.more.map(([k, w]) => "<div><kbd>" + esc(k) + "</kbd><span>" + esc(w) + "</span></div>").join("") + "</div>") + (pads(G.kind) ? "<p>ゲームパッド</p><ul>" + pads(G.kind).map(t => "<li>" + esc(t) + "</li>").join("") + "</ul>" : "") + "</details>";
    $("guide-foot").textContent = G.kind === "walk" || G.kind === "life" ? "あとから見る時は、上の「?」" : tu && Mobile.phone() ? "あとから見る時は、右上の「⋯」→「?」" : "あとから見る時は、右上の「?」";
    $("guide-go").textContent = first ? G.go : "閉じる";
    const c = $("guide-c"); c.hidden = !G.coach; if(G.coach) $("guide-cc").checked = first ? true : coachOn;
  }
  const isOpen = () => $("guide-ov").classList.contains("on");
  function open(from){
    const g = now(); if(!g || isOpen()) return false; G = g; back = from || null; draw(); $("guide-ov").classList.add("on"); $("guide-card").scrollTop = 0;
    if(document.pointerLockElement) try { document.exitPointerLock(); } catch(e){}
    Pause.hold("guide", true); setTimeout(() => { try { $("guide-go").focus({ preventScroll: true }); } catch(e){} }, 0); return true; }
  function close(){
    if(!isOpen()) return; $("guide-ov").classList.remove("on"); if(G.coach) setCoach($("guide-cc").checked); mem[G.kind] = 1; save(); Pause.hold("guide", false);
    if(back && back.blur) back.blur(); back = null; try { document.activeElement && document.activeElement.blur(); } catch(e){} }
  /* ---- 運転しながらの案内（標準のバス） ---- */
  let coachOn = false, stops = 0, wasOpen = null, endT = 0, last = "", kind = "", kindT = 0;
  function setCoach(v){ coachOn = !!v; stops = 0; wasOpen = null; endT = 0; last = ""; mem.coach = coachOn ? 1 : 0; const el = $("coach"); if(!coachOn) el.hidden = true; }
  const BTN = { D: "「D」", R: "「R」", F: "「扉」", "↑": "「アクセル」", "↓": "「ブレーキ」", "← →": "左のハンドル", get T(){ return Mobile.phone() ? "「⋯」→「道路に戻る」" : "「道路に戻る」"; } };
  const hold = { red: false, br: "", stop: -1, stuck: 0 };
  function step(){
    const st = Bus.st, C = Car.C, D = Bus.data, bd = Bus.bd, v = Math.abs(C.v), i = st.stopI, s = D.stops[i], end = D.stops.length - 1;
    if(endT) return { t: "これで一通りです。あとは同じことのくり返しです", k: [] };
    if(st.doors){ hold.stop = -1; hold.stuck = 0;
      if(st.atStop === end) return null;
      if(st.atStop >= 0 && st.dwell < st.dwellNeed) return { t: "お客様の乗り降りを待つ", k: [] };
      const rem = Dia.on && bd.sc && st.atStop >= 0 && bd.sc[st.atStop] ? bd.sc[st.atStop].dep - Bus.BDC.EARLY - bd.clk : 0;
      return rem > 0.5 ? { t: "発車できる時刻まで待つ（あと " + fmtRem(rem) + "）", k: [] } : { t: "扉を閉める", k: [["F", "押す"]] }; }
    if(!s) return null;
    if(Dia.on && bd.hold != null && bd.sc && bd.sc[bd.hold] && v < 0.3){ const w = bd.sc[bd.hold].dep - Bus.BDC.EARLY - bd.clk; if(w > 0.5) return { t: "扉は閉まりました。発車できる時刻まで待つ（あと " + fmtRem(w) + "）", k: [] }; }
    const ds = s.arc - (st.s + 4.6), need = st.req || (st.waiting[i] || 0) > 0 || (st.alight[i] || 0) > 0 || i === end, z = Bus.zone();
    const lamp = $("bus-siglamp").classList, sd = parseFloat($("bus-sigd").textContent), isRed = lamp.contains("red") && !(need && ds > -1 && ds + 3 < sd);
    const isY = lamp.contains("yellow") && !(need && ds > -1 && ds + 3 < sd);   // 黄信号は、ふつうのブレーキで止まれる時だけ止まる
    hold.red = (isRed && (hold.red ? sd < 60 : sd < 15 + v * 0.5 + v * v / 5)) || (isY && sd < 60 && (hold.red || sd > 2 + v * 0.8 + v * v / 6));
    const over = need && (z ? z.past > 0 : ds < 0 && ds > -40);
    if(C.gear === "R"){ const tu = touch();   // 後ろへ下がっている時: キーは ↓ が後退・↑ が止まる（画面のペダルは前進の時と同じ）
      if(z && z.ok && need && v > 0.05) return { t: "緑に入りました。ここで止まる", k: [[tu ? "↓" : "↑", "押す"]] };
      if(z && z.ok && need) return { t: "扉を開ける", k: [["F", "押す"]] };
      if(over) return { t: "後ろへ下がり、緑に入ったら止まる", k: [[tu ? "↑" : "↓", v > 0.3 ? "押している間 下がる" : "いったん離して、押し直す"]] };
      if(hold.red && v < 0.3) return { t: "赤信号。青になるまで待つ", k: [] };
      return tu ? { t: v > 0.3 ? "後ろに下がっています。止めてから「D」" : "前へ進むには", k: [["D", ""]] } : { t: v > 0.3 ? "後ろに下がっています。止まるには" : "前へ進むには", k: [["↑", "押す"]] }; }
    if(st.off) return { t: "青い帯の道へ戻る", k: [["← →", "ハンドル"]] };
    if(z && z.ok && need) return v < 0.05 ? { t: "扉を開ける", k: [["F", "押す"]] } : { t: "緑に入りました。ここで止まる", k: [["↓", "押す"]] };
    if(over) return { t: "行き過ぎました。止まってから、後ろへ下がる", k: touch() ? [["R", ""], ["↑", ""]] : [["↓", "止まってから長押し"]] };
    if(need && z && z.alongOk && !z.ok && v < 0.6 && ds < 4) return { t: "枠から横にずれています。寄せて止め直す（左上に残りの距離）", k: [["← →", "ハンドル"], ["↑", "少し押す"]] };
    // 赤信号と停留所の手前は、一度出したら状況が変わるまで続ける（毎回数え直すと、進む・止まるが細かく入れ替わって読めない）
    if(hold.red) return { t: v < 0.05 ? "赤信号。青になるまで待つ" : isRed ? "赤信号で止まる" : "黄信号。次の赤に備えて止まる", k: v < 0.05 ? [] : [["↓", "押す"]] };
    if(hold.stop !== i && !(need && ds < 25 + v * v / 4)) hold.stop = -1; else if(need) hold.stop = i;
    if(need && hold.stop === i && ds > -3 && ds < 150){
      const vt = Math.sqrt(2.6 * Math.max(0.2, ds)), b = hold.br; hold.br = b === "↓" ? (v > vt * 0.7 ? b : "") : b === "↑" ? (v < vt * 0.6 && ds > 2 ? b : "") : v > vt ? "↓" : v < vt * 0.35 && ds > 2 ? "↑" : "";
      if(v < 0.3 && ds > 0.3 && hold.br !== "↓") hold.br = "↑";   // 手前で止まってしまった
      return { t: "停留所に止める。左上のバーの緑に合わせる（あと " + Math.max(0, Math.round(ds)) + " m）", k: hold.br === "↓" ? [["↓", "ゆっくり減速"]] : hold.br === "↑" ? [["↑", "少し押す"]] : [["", "そのまま進む"]] }; }
    hold.br = "";
    if(v > 0.5 || C.thr < 0.3) hold.stuck = 0; else if(!hold.stuck) hold.stuck = performance.now();
    if(hold.stuck && performance.now() - hold.stuck > 4000) return { t: "動けない時は、近くの道路へ戻れます", k: [["T", "押す"]] };
    if(v < 0.5) return { t: "発車する", k: [["↑", "押している間 加速"]] };
    return { t: "青い帯の上を走る", k: [["← →", "ハンドル"], ["↑", "アクセル"]] };
  }
  function coachTick(){
    const el = $("coach"); if(!coachOn || S.mode !== "bus" || !Bus.active || BusX.on || Bus.st.done){ el.hidden = true; return; }
    const st = Bus.st, op = !!st.doors && st.atStop >= 0; if(wasOpen !== null && wasOpen && !op && st.stopI > 1){ if(++stops >= 2 && !endT) endT = performance.now(); } wasOpen = op;
    if(endT && performance.now() - endT > 9000){ setCoach(false); save(); return; }
    const g = step(); el.hidden = !g; if(!g) return; const tu = touch(), k = g.t + JSON.stringify(g.k) + tu; if(k === last) return;
    // 指示が 1 秒たたないうちに次々替わると読めない: 急ぐもの（ブレーキ・扉・後退）のほかは、少し待ってから替える
    const kd = g.t.replace(/[\d分秒]+/g, "") + JSON.stringify(g.k), t = performance.now(); if(kd !== kind){ if(t - kindT < 1000 && Math.abs(Car.C.v) > 0.3 && !g.k.some(q => q[0] === "↓") && !st.doors) return; kind = kd; kindT = t; }
    last = k;
    $("coach-b").innerHTML = "<b>" + esc(g.t) + "</b>" + (g.k.length ? '<span class="g-k">' + (tu ? g.k.map(([c, w]) => c ? '<span class="gk gb">' + esc(BTN[c] || c) + "</span>" : kbd([[c, w]])).join("") : kbd(g.k)) + "</span>" : "");
  }
  /* ---- 停車位置のバー（左上の板の中）: 札の並びを、板の高さに合わせて下げる ---- */
  function busLayout(){ const bu = $("busui"), bp = bu && bu.querySelector(".bpanel"); if(!bp || !bu.classList.contains("on")) return;
    const b = Math.round(bp.getBoundingClientRect().bottom - bu.getBoundingClientRect().top + 6) + "px"; if(bu.style.getPropertyValue("--bp-b") !== b) bu.style.setProperty("--bp-b", b);
    const bk = bu.querySelector(".brack"), k = Math.round(bk.getBoundingClientRect().bottom - bu.getBoundingClientRect().top + 8) + "px"; if(document.documentElement.style.getPropertyValue("--bk-b") !== k) document.documentElement.style.setProperty("--bk-b", k); }
  let wait = 0; const shown = new Set();   // 保存ができないブラウザでも、開くのは 1 回だけ
  function tick(){
    busLayout(); coachTick();
    if(!auto || !window.__playReady || isOpen() || Pause.on || Pause.held){ wait = 0; return; }
    const g = now(); if(!g || shown.has(g.kind) || (mem[g.kind] && q !== "1")){ wait = 0; return; }
    if(Life.on && (document.body.classList.contains("life-setup") || document.body.classList.contains("oka-sheet") || (Life.mode !== "out" && Life.mode !== "drive"))){ wait = 0; return; }   // 生活: 名前や部屋を決めた後、外へ出てから
    if(document.querySelector(".overlay.on,#finish-overlay.on")){ wait = 0; return; }
    if(++wait >= 4){ wait = 0; shown.add(g.kind); if(q === "1") mem[g.kind] = 0; open(null); }
  }
  function init(){
    if(!$("guide-ov")) return; if(mem.coach) coachOn = true;
    document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-guide]"); if(b) open(b); });
    $("guide-go").addEventListener("click", close); $("guide-x").addEventListener("click", close);
    $("coach-x").addEventListener("click", () => { setCoach(false); save(); });
    $("guide-ov").addEventListener("click", (e) => { if(e.target === $("guide-ov")) close(); });
    // 開いている間は運転のキーを受け取らない（F で扉が開いたり、↑ が押しっぱなしになったりしないように）
    addEventListener("keydown", (e) => { if(!isOpen() || ["F5", "F11", "F12"].includes(e.key) || e.ctrlKey || e.metaKey) return;
      if(e.key === "Escape"){ e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      e.stopImmediatePropagation(); const a = document.activeElement, ov = $("guide-ov");
      if(e.key === "Tab"){ const L = [...ov.querySelectorAll("button,summary,input")].filter(x => x.offsetParent !== null), n = L.indexOf(a); if(L.length && (n < 0 || (e.shiftKey ? n === 0 : n === L.length - 1))){ e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } return; }
      if(["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(e.key)){ e.preventDefault(); $("guide-card").scrollBy(0, (e.key.startsWith("Page") ? 300 : 60) * (e.key.endsWith("Up") ? -1 : 1)); return; }
      if(e.repeat || !(ov.contains(a) && (e.key === "Enter" || e.key === " "))) e.preventDefault(); }, true);   // 押しっぱなしの Space などで、読む前に閉じない
    setInterval(tick, 250);
  }
  return { init, open, close, now, step, setCoach, tick, get isOpen(){ return isOpen(); }, get coach(){ return coachOn; }, get mem(){ return mem; } };
})();
