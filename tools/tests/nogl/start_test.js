// 起動してすぐの始まり方の試験（v345）。画面なしで、本物の play.html・okaden.js・data を動かす（描画・音・画像は無し）。
//   node tools/tests/nogl/start_test.js            全部（1 つ約 60〜90 秒・メモリ約 2.6GB。OKA_JOBS=3 で 3 つずつ同時に）
//   node tools/tests/nogl/start_test.js taxi poi   名前を選んで
// 見落としの理由（v336〜v338）: 前の試験（tools/tests/taxi_test.js）は「先にタクシー営業を始めておく」前提で、起動が済んで道の地図が読めた後から始めていた。
// 起動の直後に 1 回だけ始める、本人と同じ始め方を試していなかった。ここでは必ず「メニューで選んで play.html を開いた」所から始める
const { spawn } = require("child_process");
const taxi = "Taxi.T.on", ship = "Quest.on&&Quest.Q.def.id", bad = { "poi.json": { fail: 999 } };
const T = {
  taxi:   { why: "普通の回線: 読み込み画面が終わった時には、もう始まっている", at: [[0, taxi, true], [3, "Quest.waiting", ""]] },
  road:   { why: "道の地図（navroad.bin）の返事が来ない: 待たずに始まり、案内も車線のつながりで出る。届いたら探し直す", net: { "navroad.bin": { rel: 15 } },
            at: [[9, taxi, true], [10, "for(let i=0;i<220;i++)Nav.tick(0.05);[Nav.st.state,Nav.st.tmp,!!Nav.route]", ["guide", true, true]], [22, "for(let i=0;i<20;i++)Nav.tick(0.05);[NavRoad.ready,Nav.st.tmp,!!Nav.route.path]", [true, false, true]]] },
  roadng: { why: "道の地図が読めない: 待たずに始まる", net: { "navroad.bin": { fail: 999 } }, at: [[9, taxi, true]] },
  poi:    { why: "地点（poi.json）が遅れて届く: 届いたら自動で始まる", net: { "poi.json": { rel: 4 } }, at: [[1, "[Taxi.T.on,Quest.waiting]", [false, "car_taxishift"]], [7, "[Taxi.T.on,document.getElementById('qwait').className]", [true, "qwait"]]] },
  quit:   { why: "地点が読めない: 自動で読み直し続け、「やめる」を押した後は、読めても始まらない", net: bad,
            at: [[2, "[Nav.poiFails>0,document.getElementById('qwait').matches?['on','bad'].every(c=>document.getElementById('qwait').className.split(' ').includes(c)):0]", [true, true]], [3, "document.getElementById('qw-no').click();Quest.waiting", ""], [4, "Nav.usePOI({p:[],taxi:[],cats:[]});1", 1], [7, "[Taxi.T.on,Nav.src,S.mode]", [false, "", "car"]]] },
  modesw: { why: "待っている間に別の乗り物へ替えたら、始まらない", net: { "poi.json": { rel: 4 } }, at: [[2, "S.mode='bus';1", 1], [3, "S.mode='car';Quest.waiting", ""], [7, "[!!Nav.POI,Taxi.T.on]", [true, false]]] },
  pause:  { why: "一時停止の間は始めず、再開したら始まる", net: { "poi.json": { rel: 3 } }, at: [[1, "Pause.set(true);Pause.on", true], [6, "const r=[Taxi.T.on,Quest.waiting];Pause.set(false);r", [false, "car_taxishift"]], [8, taxi, true]] },
  lanes:  { why: "車線が読めない: 始められない理由と「読み込み直す」を出す", net: { "traffic.json": { fail: 999 } }, at: [[2, "[Taxi.T.on,document.getElementById('qwait').className,document.getElementById('qw-go').textContent]", [false, "qwait bad stop on", "読み込み直す"]]] },
  again:  { why: "営業を終えて「もう一度営業する」", at: [[1, "Taxi.endShift();[Taxi.T.on,Taxi.pending]", [false, true]], [2, "document.getElementById('qf-retry').click();[Taxi.T.on,Quest.waiting]", [true, ""]]] },
  ride:   { why: "乗せる → 降ろす → 依頼 → 迎え → 取り消し（taxi_test.js）", at: [[1, "TAXI_TEST", true]] },
  truck:  { why: "配達先の一覧（missions.json）が遅い: 届いてから、毎回ちがう配達先で始まる", cveh: "truck", car: "truck_parcel", net: { "missions.json": { rel: 3 } }, at: [[1, "[Quest.on,Quest.waiting]", [false, "truck_parcel"]], [6, "[" + ship + ",!!Quest.Q.gen]", ["truck_parcel", true]]] },
  carry:  { why: "タクシー送迎", car: "car_taxi", at: [[1, "[" + ship + ",!!Quest.Q.gen]", ["car_taxi", true]]] },
  bike:   { why: "バイク便", cveh: "bike", car: "bike_courier", at: [[1, "[" + ship + ",!!Quest.Q.gen]", ["bike_courier", true]]] },
  check:  { why: "街角チェックポイント", car: "car_check", at: [[1, "[" + ship + ",!!Quest.Q.gen]", ["car_check", true]]] },
  free:   { why: "自由に走る: 何も始まらず、待つ板も出ない", play: "free", at: [[2, "[Taxi.T.on,Quest.on,Quest.waiting,S.mode]", [false, false, "", "car"]]] },
  heli:   { why: "宅配ヘリ: 配達先の一覧が届かなければ、決まったコースで始まる", m: "heli", net: { "missions.json": { hang: true } }, at: [[1, "Quest.waiting", "heli_parcel"], [11, "[" + ship + ",!!Quest.Q.gen]", ["heli_parcel", false]]] },
  bus:    { why: "路線バス: 経路が読めない時は、自動で読み込み直す", m: "bus", net: { "bus.json": { fail: 999 } }, at: [[0.5, "document.getElementById('boot-err').hidden", false]] },
  life:   { why: "岡山で生活: 店の一覧が読めない時も読み直し、開いて待っていた求人の画面に出る", m: "walk", q: "&life=1", net: { "data/shopfronts.json": { ngFor: 5 }, "poi.json": { ngFor: 5 } },
            at: [[2, "Life._work();document.getElementById('life-shop').textContent.includes('求人を読み込み中です。読めたら')", true], [40, "[Life._shops().length>50,/応募/.test(document.getElementById('life-shop').textContent)]", [true, true]]] },
};
if(process.argv[2] === "--one") one(process.argv[3]); else all();

async function all(){
  const want = process.argv.slice(2), L = Object.keys(T).filter(k => !want.length || want.includes(k)), jobs = +process.env.OKA_JOBS || 2; let ng = 0;
  const run = k => new Promise(ok => { const c = spawn(process.execPath, ["--stack-size=4000", "--max-old-space-size=6500", __filename, "--one", k], { stdio: ["ignore", "pipe", "pipe"] }); let o = ""; c.stdout.on("data", d => o += d); c.stderr.on("data", d => o += d); const tm = setTimeout(() => c.kill(), 300000);
    c.on("close", code => { clearTimeout(tm); if(code) ng++; console.log((code ? "✗ " : "✓ ") + k + "  " + T[k].why + (process.env.OKA_LOG || code ? "\n" + ((L) => L.filter((s, i) => /^  (ok|NG) |^FATAL|街が開いた/.test(s) || (process.env.OKA_LOG && i > L.length - 40)))(o.split("\n").filter(Boolean)).map(s => "    " + s.slice(0, 260)).join("\n") : "")); ok(); }); });
  await Promise.all(Array.from({ length: jobs }, async () => { while(L.length) await run(L.shift()); })); console.log(ng ? ng + " 件が不合格" : "すべて合格"); process.exit(ng ? 1 : 0);
}
async function one(k){
  const o = T[k], m = o.m || "car", net = o.net || {}, cnt = {}, out = s => process.stdout.write(s + "\n"), t0 = Date.now(); let ready = 0, ng = 0;
  const fail = e => { out("FATAL " + (e && e.stack || e)); process.exit(2); }; process.on("uncaughtException", fail);
  const p = o.play || "mission", set = { mode: m, play: { car: p, heli: p, tram: "free", bus: "free" }, cveh: o.cveh || "sedan", qsel: { car: o.car || "car_taxishift", heli: "heli_parcel" }, sound: false };
  const day = Math.floor((Date.now() - Date.UTC(2027, 3, 1)) / 86400000), life = { v: 1, slots: [{ v: 1, name: "試験", from: "岡山", age: "20s", sex: "m", home: "@HOME", money: 50000, bank: 200000, day, d0: day, clock: 43200, start0: "home" }, null, null], last: 1 };
  const b = await require("./boot")({ url: "?m=" + m + "&dbg=1&mute=1" + (o.q || ""), quiet: !process.env.OKA_LOG, store: { "okaden.v1": JSON.stringify({ set, rec: {}, misc: {} }), "okaden.life.v1": JSON.stringify(life).replace("@HOME", require("fs").readFileSync(require("path").join(__dirname, "../../app/life.js"), "utf8").match(/const HOMES = \[\s*\{ *id: *"([^"]+)"/)[1]) },
    patch: s => { const f0 = globalThis.fetch; globalThis.fetch = async (u, op) => { const q = Object.keys(net).find(q => String(u).includes(q)); if(q){ const n = net[q], i = cnt[q] = (cnt[q] || 0) + 1;
          if(n.hang) return new Promise(() => {}); if(n.rel !== undefined) while(!ready || Date.now() - ready < n.rel * 1000) await new Promise(r => setTimeout(r, 50));
          if(n.ngFor && (!ready || Date.now() - ready < n.ngFor * 1000)) throw new TypeError("Failed to fetch");
          if(i <= (n.fail || 0)) return new Response("x", { status: 503 }); } return f0(u, op); };
      const a = "window.__scene = scene; window.__Quest", i = s.lastIndexOf(a); if(i < 0) throw Error("okaden.js の形が変わった: " + a); return s.slice(0, i) + "globalThis.__ev=(s)=>eval(s);\n" + s.slice(i); } });
  const todo = o.at.slice();
  for(;;){
    b.step(50); await new Promise(r => setTimeout(r, ready ? 15 : 3)); if(!ready && window.__playReady){ ready = Date.now(); out("街が開いた " + ((ready - t0) / 1000).toFixed(0) + " 秒"); }
    if(ready){ const t = (Date.now() - ready) / 1000; while(todo.length && todo[0][0] <= t){ const [at, src, hope] = todo.shift(); let r; try { r = src === "TAXI_TEST" ? (r => { const q = JSON.parse(r); if(!q.ok) out(r); return q.ok; })((0, eval)(require("fs").readFileSync(require("path").join(__dirname, "../taxi_test.js"), "utf8"))) : globalThis.__ev(src); } catch(e){ r = "ERR " + e.stack; }
        const ok = JSON.stringify(r) === JSON.stringify(hope); if(!ok) ng++; out((ok ? "  ok " : "  NG ") + t.toFixed(1) + " 秒 " + src.slice(0, 90) + " → " + JSON.stringify(r) + (ok ? "" : "（正しくは " + JSON.stringify(hope) + "）")); }
      if(!todo.length) process.exit(ng ? 1 : 0); }
  }
}
