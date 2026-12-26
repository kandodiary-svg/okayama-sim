/* Windows 版のページの最初に読む部品。ゲーム本体より先に動く。
   ① パソコンの中のセーブ（saves/save.json）と localStorage をそろえ、変わるたびに写す
   ② 設定画面（F10・歯車のボタン）と、速さの計測（F9）
   ゲーム本体の側は何も知らない（ブラウザ版では読まれない）。 */
"use strict";
(() => {
  const D = window.okaDesktop; if (!D || !D.boot || window.top !== window) return;
  const B = D.boot, LS = window.localStorage, REV = "okaden.desktop.rev";
  if (B.rawData) window.OKA_RAW_DATA = true;   // 街のデータは、ほどいた形で収録してある（scripts/raw.js）
  const SAVE_RE = /^(okaden[.\w-]*|oka[._][\w.-]+|oka[A-Z]\w*|okfl_\w+|fs\.[\w.]+)$/, SKIP = new Set(["okaden.crumb", REV]);
  const mine = (k) => SAVE_RE.test(k) && !SKIP.has(k);
  const collect = () => { const out = {}; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (mine(k)) out[k] = LS.getItem(k); } return out; };

  /* ---- ① セーブ ---- */
  const setItem = Storage.prototype.setItem, removeItem = Storage.prototype.removeItem, clear = Storage.prototype.clear;
  {
    const s = B.save, local = parseInt(LS.getItem(REV) || "0", 10) || 0;
    /* ファイルの方が新しい（控えから戻した・ほかのパソコンから持ってきた・ブラウザ側の記憶が消えた）時は、ファイルの内容で始める */
    if (s && Object.keys(s.data).length && (s.replace || s.rev > local)) {
      for (const k of Object.keys(collect())) removeItem.call(LS, k);
      for (const k in s.data) setItem.call(LS, k, s.data[k]);
      setItem.call(LS, REV, String(s.rev)); D.save.applied();
    } else if (s && s.replace) D.save.applied();
  }
  let dirty = false, timer = 0, busy = false, lastRev = 0;
  const mark = () => { dirty = true; if (!timer) timer = setTimeout(flush, 1500); };
  async function flush() {
    timer = 0; if (!dirty || busy) return; dirty = false; busy = true;
    try { const rev = await D.save.put(collect()); if (rev) { lastRev = rev; setItem.call(LS, REV, String(rev)); } } catch (e) { console.error("save to file", e.message); dirty = true; }
    busy = false; if (dirty && !timer) timer = setTimeout(flush, 5000);
  }
  Storage.prototype.setItem = function (k, v) { setItem.call(this, k, v); if (this === LS && mine(String(k))) mark(); };
  Storage.prototype.removeItem = function (k) { removeItem.call(this, k); if (this === LS && mine(String(k))) mark(); };
  Storage.prototype.clear = function () { clear.call(this); if (this === LS) mark(); };
  /* ページを閉じる時は、返事を待ってから閉じる（ゲーム本体の自動保存より後に動くよう、いちばん最後に登録し直す） */
  const last = () => { const rev = D.save.putNow(collect()); if (rev) setItem.call(LS, REV, String(rev)); dirty = false; };
  addEventListener("load", () => setTimeout(() => { addEventListener("pagehide", last); }, 0));
  addEventListener("pagehide", (e) => { if (document.readyState !== "complete") last(e); });
  mark();

  /* ---- 初めて開いた時の画質 ---- */
  if (!LS.getItem("okaden.gfx") && !new URLSearchParams(location.search).get("gfx")) {
    let id = "std";
    try {
      const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" }), x = gl && gl.getExtension("WEBGL_debug_renderer_info");
      const name = gl ? String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "";
      window.okaGpuName = name.replace(/^ANGLE \(([^,]*), (.*?)(?: \(0x[0-9A-Fa-f]+\))?(?: Direct3D.*)?(?:, [^,]*)?\)$/, "$2");
      if (/RTX|Radeon RX [6-9]\d{3}|Arc\(TM\) [AB][57]/i.test(name)) id = "max";
      else if (/GTX 1[06]|Radeon RX|Arc\(TM\) [AB]3|Radeon\(TM\) (8[89]0M|780M)/i.test(name)) id = "high";
      else if (/Basic Render|SwiftShader|llvmpipe|HD Graphics|UHD Graphics/i.test(name)) id = "low";
      if (gl) { const l = gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext(); }
    } catch (e) { /* 分からない時は標準 */ }
    LS.setItem("okaden.gfx", id); if (id === "low" && LS.getItem("okaden.litelv") === null) LS.setItem("okaden.litelv", "2");
  }

  /* ---- ② 画面 ---- */
  const el = (tag, props, ...kids) => { const e = document.createElement(tag); if (props) for (const k in props) { if (k === "class") e.className = props[k]; else if (k.startsWith("on")) e.addEventListener(k.slice(2), props[k]); else if (k in e && k !== "list") e[k] = props[k]; else e.setAttribute(k, props[k]); } for (const c of kids.flat()) if (c != null) e.append(c); return e; };
  const row = (label, ...kids) => el("div", { class: "r" }, el("label", { textContent: label }), ...kids);
  const when = (t) => new Date(t).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  let root = null, tab = "gfx", msg = null, tick = 0;
  const gfx = () => window.__GFX;
  const say = (t) => { if (msg) msg.textContent = t || ""; };
  const TABS = { gfx: "画面・画質", sound: "音量", save: "セーブデータ", perf: "速さの計測", model: "3D モデル", app: "このアプリ" };

  function choose(list, cur, pick) { return list.map(([v, t]) => el("button", { class: "b" + (v === cur ? " on" : ""), type: "button", textContent: t, onclick: () => pick(v) })); }

  const VIEW = {
    async gfx(s) {
      const w = await D.win.get(), g = gfx(), id = g ? g.id : LS.getItem("okaden.gfx") || "std";
      const sizes = el("select", { onchange: (e) => { const v = e.target.value; if (v) D.win.set({ size: v.split("x").map(Number) }).then(() => setTimeout(show, 400)); } },
        el("option", { value: "", textContent: `今の大きさ（${Math.round(w.width * w.scale)}×${Math.round(w.height * w.scale)}）` }), w.sizes.map(([a, b]) => el("option", { value: `${a}x${b}`, textContent: `${a}×${b}` })));
      const setG = (v) => { if (g) g.set(v); else { LS.setItem("okaden.gfx", v); LS.setItem("okaden.litelv", v === "low" ? "2" : "0"); } show(); say(v === "low" || id === "low" ? "見える距離や建物の数は、次に街を開く時から変わります。" : ""); };
      const cur = g ? g.scale : parseFloat(LS.getItem("okaden.gfxscale") || "0") || 0;
      const setS = (v) => { if (g) g.setScale(v); else if (v) LS.setItem("okaden.gfxscale", String(v)); else LS.removeItem("okaden.gfxscale"); show(); };
      s.append(el("h3", { textContent: "表示" }), row("画面", ...choose([[true, "全画面"], [false, "ウィンドウ"]], w.fullscreen, (v) => D.win.set({ fullscreen: v }).then(() => setTimeout(show, 500)))), row("大きさ", sizes), el("p", { textContent: "F11（または Alt + Enter）で、いつでも全画面とウィンドウを切り替えられます。" }),
        el("h3", { textContent: "画質" }), row("段階", ...choose([["low", "低"], ["std", "標準"], ["high", "高"], ["max", "最高"]], id, setG)),
        el("p", { textContent: "標準・高は、重い時に街を描く細かさを自動で下げて動きを保ちます。最高は、1 秒 30 コマに届かない間だけ 75% まで下げます。低は、影や仕上げに加えて見える距離・建物・車の数も減らします。" }),
        row("描く細かさ", ...choose([[0, "段階に合わせる"], [0.5, "50%"], [0.67, "67%"], [0.75, "75%"], [1, "100%"]], cur, setS)), el("p", { textContent: "画面の画素数に対する割合です。小さいほど軽くなり、文字や計器の大きさは変わりません。" }));
    },
    sound(s) {
      const V = window.__VOL, get = () => (V ? V.get() : Object.assign({ main: 100, voice: 100, bgm: 100 }, JSON.parse(LS.getItem("okaden.vol") || "{}")));
      const v = get(); s.append(el("h3", { textContent: "音量" }));
      for (const [k, t] of [["main", "全体"], ["voice", "放送・声"], ["bgm", "BGM"]]) {
        const out = el("output", { textContent: v[k] + "%" });
        s.append(row(t, el("input", { type: "range", min: 0, max: 100, step: 5, value: v[k], "aria-label": t, oninput: (e) => { const n = +e.target.value; out.textContent = n + "%"; if (V) V.set(k, n); else { const c = get(); c[k] = n; LS.setItem("okaden.vol", JSON.stringify(c)); } } }), out));
      }
      s.append(el("p", { textContent: "効果音の強さ・揺れの強さは、ゲームのメニューの設定にもあります。" }));
    },
    async save(s) {
      const list = await D.save.backups(), KIND = { auto: "自動", version: "更新の前", manual: "手動", restore: "戻す前" };
      const run = async (f, ok) => { try { const r = await f(); if (r) say(typeof ok === "function" ? ok(r) : ok); show(true); } catch (e) { say("できませんでした: " + String(e.message).replace(/^.*Error: /, "")); } };
      s.append(el("h3", { textContent: "保存" }), el("p", { textContent: "生活モードの進み具合・設定・運転の記録などは、変わるたびにこのパソコンの中へ保存されます。アプリを更新・再インストールしても消えません。" }),
        el("div", { class: "r" }, el("button", { class: "b", type: "button", textContent: "今の状態の控えを作る", onclick: () => run(async () => { dirty = true; await flush(); return D.save.backup(); }, "控えを作りました。") }), el("button", { class: "b", type: "button", textContent: "書き出す…", onclick: () => run(async () => { dirty = true; await flush(); return D.save.exportFile(); }, (n) => `${n} に書き出しました。`) }),
          el("button", { class: "b", type: "button", textContent: "読み込む…", onclick: () => { if (confirm("選んだファイルの内容に置き換えます。今の状態は控えに残ります。続けますか？")) run(() => D.save.importFile(), "読み込みました。"); } }), el("button", { class: "b", type: "button", textContent: "フォルダーを開く", onclick: () => D.openFolder("saves") })),
        el("h3", { textContent: "控え（新しい順）" }));
      if (!list.length) s.append(el("p", { textContent: "まだ控えはありません。遊んでいる間に自動で作られます。" }));
      else s.append(el("table", null, list.slice(0, 25).map((b) => el("tr", null, el("td", { textContent: when(b.time) }), el("td", { textContent: KIND[b.kind] || b.kind }), el("td", { textContent: Math.max(1, Math.round(b.size / 1024)) + " KB" }), el("td", null, el("button", { class: "b", type: "button", textContent: "この状態に戻す", onclick: () => { if (confirm(`${when(b.time)} の状態に戻します。今の状態は控えに残ります。続けますか？`)) run(() => D.save.restore(b.name), "戻しました。"); } }))))));
    },
    perf(s) {
      const box = el("table"); s.append(el("h3", { textContent: "今の状態" }), box, el("div", { class: "r" }, el("button", { class: "b" + (PERF.on ? " on" : ""), type: "button", textContent: PERF.on ? "画面の隅の表示を消す" : "画面の隅に表示する（F9）", onclick: () => { PERF.show(!PERF.on); show(); } }), el("button", { class: "b" + (PERF.rec ? " on" : ""), type: "button", textContent: PERF.rec ? "記録を止める" : "ファイルに記録する", onclick: () => { PERF.record(!PERF.rec); show(); } }), el("button", { class: "b", type: "button", textContent: "記録のフォルダーを開く", onclick: () => D.openFolder("logs") })),
        el("p", { textContent: "GPU の時間は、街・影・ミラー・仕上げを描くのにかかった時間の合計です。1 コマの時間に近いほど GPU が、描画の CPU 時間が長いほど CPU が、いっぱいまで使われています。" }));
      const upd = async () => { if (!root.classList.contains("on") || tab !== "perf") return; const r = await PERF.sample(); box.replaceChildren(...r.map(([a, b]) => el("tr", null, el("td", { textContent: a }), el("td", { textContent: b })))); setTimeout(upd, 1000); }; upd();
    },
    async model(s) {
      const K = window.__ModelKit, list = K ? K.list() : (await D.models()).map((m) => ({ id: m.id, name: (m.def && m.def.name) || m.id, state: m.error ? "読めません: " + m.error : "街を開くと読み込みます" }));
      s.append(el("h3", { textContent: "自分で作った 3D モデル" }), el("p", { textContent: "Blender などで書き出した GLB・glTF を、街の好きな場所に置けます。建物・車両・駅・店・家具の差し替えもできます。フォルダーの中の「はじめにお読みください」に書き方があります。" }),
        el("div", { class: "r" }, el("button", { class: "b", type: "button", textContent: "モデルのフォルダーを開く", onclick: () => D.openFolder("models") }), K ? el("button", { class: "b", type: "button", textContent: "読み直す", onclick: async () => { say("読み直しています…"); await K.reload(await D.models()); show(); say("読み直しました。"); } }) : null));
      if (list.length) s.append(el("table", null, list.map((m) => el("tr", null, el("td", { textContent: m.name || m.id }), el("td", { textContent: m.state || "" }))))); else s.append(el("p", { textContent: "まだ置かれていません。" }));
    },
    async app(s) {
      const u = await D.update.state(), w = await D.win.get();
      const T = { idle: "まだ確認していません。", checking: "確認しています…", latest: "これが最新の版です。", available: `新しい版 ${u.version} があります。`, downloading: `受け取っています… ${u.percent}%`, ready: `版 ${u.version} の準備ができました。`, error: u.message, unsupported: "この動かし方では、更新の確認は使えません。" };
      s.append(el("h3", { textContent: "版" }), el("p", { textContent: `岡山シミュレーター Windows 版 ${B.version}（${B.arch}${B.portable ? "・ポータブル版" : ""}）` }), el("p", { textContent: T[u.phase] || "" }), el("div", { class: "r" },
        ["idle", "latest", "error"].includes(u.phase) && u.supported ? el("button", { class: "b", type: "button", textContent: "新しい版を確認する", onclick: () => D.update.check().then(show) }) : null,
        u.phase === "available" && !B.portable ? el("button", { class: "b on", type: "button", textContent: "受け取る（約 1GB）", onclick: () => D.update.download().then(show) }) : null,
        u.phase === "available" && B.portable ? el("a", { class: "b", href: "https://github.com/kandodiary-svg/okayama-sim/releases/latest", target: "_blank", rel: "noreferrer", textContent: "ダウンロードのページを開く" }) : null,
        u.phase === "ready" ? el("button", { class: "b on", type: "button", textContent: "終了して入れ替える", onclick: () => { last(); D.update.install(); } }) : null),
      el("label", { class: "r" }, el("input", { type: "checkbox", checked: w.updateCheck, onchange: (e) => D.win.set({ updateCheck: e.target.checked }) }), "起動した時に、新しい版があるか確認する"),
      el("h3", { textContent: "インターネット" }), el("p", { textContent: "ゲームに必要なデータはすべてこのパソコンの中にあり、つながっていなくても遊べます。つながっている時だけ、収録範囲の外を走る時の道路と建物の輪郭（国土地理院）と、新しい版の確認に使います。" }),
      el("h3", { textContent: "出典とライセンス" }), el("div", { class: "r" }, el("button", { class: "b", type: "button", textContent: "出典・ライセンスを見る", onclick: () => { s.replaceChildren(el("iframe", { src: new URL("/desktop/licenses.html", location.origin === "null" ? "okasim://game" : location.origin).href, title: "出典とライセンス", style: "width:100%;height:100%;border:0;background:#fff;border-radius:8px" })); } })),
      el("h3", { textContent: "終了" }), el("div", { class: "r" }, el("button", { class: "b", type: "button", textContent: "ゲームを終了する", onclick: () => D.win.quit() })));
    },
  };

  function build() {
    if (root) return; msg = el("span", { class: "msg", role: "status" });
    root = el("div", { id: "oka-dt", role: "dialog", "aria-modal": "true", "aria-label": "Windows 版の設定", onclick: (e) => { if (e.target === root) close(); } });
    const nav = el("nav", { role: "tablist" }, Object.keys(TABS).map((k) => el("button", { type: "button", role: "tab", textContent: TABS[k], "data-k": k, onclick: () => { tab = k; say(""); show(); } })));
    root.append(el("div", { class: "w" }, el("header", null, el("h2", { textContent: "設定" }), msg, el("button", { class: "b", type: "button", textContent: "閉じる（Esc）", onclick: () => close() })), nav, el("section", { class: "on", tabIndex: 0 })));
    /* 設定を開いている間のキーは、ゲームに渡さない */
    root.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); if (e.key === "Tab") { const f = [...root.querySelectorAll("button:not(:disabled),select,input,a[href]")]; if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } });
    document.body.append(root);
  }
  async function show(keep) {
    const id = ++tick, s = el("section", { class: "on", tabIndex: 0 }), m = msg.textContent;
    root.querySelectorAll("nav button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.k === tab)));
    try { await VIEW[tab](s); } catch (e) { s.append(el("p", { textContent: "表示できませんでした: " + e.message })); }
    if (id !== tick) return; root.querySelector("section").replaceWith(s); if (keep) say(m);
  }
  function open(t) { build(); if (t) tab = t; root.classList.add("on"); if (document.pointerLockElement) document.exitPointerLock(); try { window.__Pause && window.__Pause.hold("desktop", true); } catch (e) { /* 読み込み中 */ } show().then(() => { const b = root.querySelector("nav button[aria-selected=true]"); if (b) b.focus(); }); }
  function close() { if (!root) return; root.classList.remove("on"); say(""); try { window.__Pause && window.__Pause.hold("desktop", false); } catch (e) { /* 読み込み中 */ } }
  const isOpen = () => !!root && root.classList.contains("on");
  D.update.onChange((u) => { if (isOpen() && tab === "app") show(); if (u.phase === "available" && window.OKA_PAGE === "menu") toast(`新しい版 ${u.version} があります。`, "見る", () => open("app")); });

  let toastEl = null;
  function toast(text, label, act) {
    if (toastEl) toastEl.remove(); toastEl = el("div", { id: "oka-toast", class: "on", role: "status" }, el("span", { textContent: text }), el("button", { type: "button", textContent: label, onclick: () => { toastEl.remove(); act(); } }), el("button", { type: "button", class: "x", textContent: "閉じる", onclick: () => toastEl.remove() }));
    document.body.append(toastEl);
  }

  /* ---- 計測 ---- */
  const PERF = (() => {
    let on = false, rec = false, box = null, raf = 0, lastT = 0, buf = [], cpu = [], gpu = [], cpuNow = 0, qs = [], hooked = false, ext = null, t0 = 0, draws = 0, tris = 0, active = false, count = 0, low = 0;
    const med = (a, q) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * q)] : 0);
    function hook() {
      const R = window.__renderer; if (hooked || !R) return; hooked = true; const gl = R.getContext(), render = R.render; ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      R.render = function () {
        if (!active) return render.apply(this, arguments);
        const t = performance.now(); let q = null;
        if (ext && qs.length < 60 && !gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
        try { return render.apply(this, arguments); } finally { if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push([count, q]); } cpuNow += performance.now() - t; draws += R.info.render.calls; tris += R.info.render.triangles; }
      };
    }
    let sums = new Map();
    function frame(t) {
      raf = requestAnimationFrame(frame); hook(); count++; if (lastT) { buf.push(t - lastT); if (buf.length > 120) buf.shift(); cpu.push(cpuNow); if (cpu.length > 120) cpu.shift(); } lastT = t; cpuNow = 0; last2 = { draws, tris }; draws = tris = 0;
      const R = window.__renderer; if (!R || !ext) return; const gl = R.getContext();
      while (qs.length && gl.getQueryParameter(qs[0][1], gl.QUERY_RESULT_AVAILABLE)) { const [n, q] = qs.shift(); sums.set(n, (sums.get(n) || 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
      for (const n of [...sums.keys()]) if (!qs.length || n < qs[0][0]) { if (n < count - 1) { gpu.push(sums.get(n)); sums.delete(n); if (gpu.length > 120) gpu.shift(); } }
    }
    let last2 = { draws: 0, tris: 0 };
    const start = () => { if (active) return; active = true; lastT = 0; buf = []; cpu = []; gpu = []; raf = requestAnimationFrame(frame); };
    const stop = () => { if (on || rec || (isOpen() && tab === "perf")) return; active = false; cancelAnimationFrame(raf); };
    async function read() {
      start(); const m = await D.perf(), g = gfx(), R = window.__renderer, c = R && R.domElement, f = med(buf, 0.5);
      return { fps: f ? 1000 / (buf.reduce((a, b) => a + b, 0) / buf.length) : 0, p50: f, p95: med(buf, 0.95), cpuMs: med(cpu, 0.5), gpuMs: med(gpu, 0.5), m, g, w: c ? c.width : 0, h: c ? c.height : 0, draws: last2.draws, tris: last2.tris };
    }
    async function sample() {
      const r = await read(), n1 = (v) => v.toFixed(1), of = (t) => r.m.processes.filter((p) => p.type === t).reduce((a, p) => [a[0] + p.cpu, a[1] + p.mb], [0, 0]), tabP = of("Tab"), gp = of("GPU"); setTimeout(stop, 1500);
      return [["なめらかさ", `${n1(r.fps)} fps`], ["1 コマの時間", `${n1(r.p50)} ms（重い時 ${n1(r.p95)} ms）`], ["描画の CPU 時間", `${n1(r.cpuMs)} ms`], ["GPU の時間", r.gpuMs ? `${n1(r.gpuMs)} ms` : "計測できません"], ["CPU の使用率", `${n1(r.m.cpu)}%（ゲーム ${n1(tabP[0])}%・描画係 ${n1(gp[0])}%、${r.m.cores} コア）`],
        ["メモリ", `${(r.m.mb / 1024).toFixed(1)} GB（ゲーム ${(tabP[1] / 1024).toFixed(1)}・描画係 ${(gp[1] / 1024).toFixed(1)}）／ 空き ${(r.m.freeMb / 1024).toFixed(1)} GB`], ["描く命令・三角形", `${r.draws.toLocaleString()} 回・${(r.tris / 1e6).toFixed(2)} 百万`], ["描く細かさ", `${r.w}×${r.h}${r.g && r.g.k < 1 ? `（街 ${Math.round(r.g.k * 100)}%）` : ""}`], ["画質", r.g ? r.g.p.name : "—"], ["GPU", window.okaGpuName || ""]];
    }
    async function loop() {
      if (!on && !rec) return; const r = await read();
      if (on) { if (!box) document.body.append(box = el("div", { id: "oka-perf" })); box.classList.add("on");
        box.textContent = `${r.fps.toFixed(1)} fps  ${r.p50.toFixed(1)} / ${r.p95.toFixed(1)} ms\nCPU ${r.cpuMs.toFixed(1)} ms  GPU ${r.gpuMs ? r.gpuMs.toFixed(1) + " ms" : "—"}\n使用 CPU ${r.m.cpu.toFixed(0)}%  メモリ ${(r.m.mb / 1024).toFixed(1)} GB\n${r.draws} 回  ${(r.tris / 1e6).toFixed(2)} 百万三角形\n${r.g ? r.g.p.name : ""} ${r.w}×${r.h}${r.g && r.g.k < 1 ? " ×" + r.g.k.toFixed(2) : ""}`; }
      if (rec) { if (!t0) t0 = performance.now(); D.perfLog([Math.round((performance.now() - t0) / 1000), +r.fps.toFixed(1), +r.p50.toFixed(1), +r.p95.toFixed(1), +r.cpuMs.toFixed(1), +r.gpuMs.toFixed(1), r.m.cpu, r.m.mb, r.draws, r.tris, r.g ? r.g.id : "", `${r.w}x${r.h}`, (window.__S && window.__S.mode) || ""]); }
      setTimeout(loop, 1000);
    }
    /* 重いままの時に 1 度だけ、画質を下げる案内を出す（勝手には変えない） */
    function watch() { if (!window.__playReady || document.hidden || isOpen()) { low = 0; return; } const g = gfx(); if (!g || g.id === "low") return; let n = 0, p = performance.now(), hid = 0; const a = p; const f = () => { const q = performance.now(); if (q - p > 700) hid++; p = q; if (hid > 1) { low = 0; return; } /* ほかの窓に隠れている間は、1 秒に 1 コマに落とされる。重いのとは違う */ if (++n < 40) requestAnimationFrame(f); else { const ms = (q - a) / 40; low = ms > 55 ? low + 1 : 0; if (low === 3 && !sessionStorage.getItem("okaHint")) { sessionStorage.setItem("okaHint", "1"); const to = g.ORD[g.ORD.indexOf(g.id) - 1]; toast(`動きが重いようです（1 秒に約 ${Math.round(1000 / ms)} コマ）。画質を「${g.T[to].name}」にすると軽くなります。`, `「${g.T[to].name}」にする`, () => g.set(to)); } } }; requestAnimationFrame(f); }
    setInterval(watch, 12000);
    return { get on() { return on; }, get rec() { return rec; }, show(v) { on = v; if (box) box.classList.toggle("on", on); if (on) loop(); else setTimeout(stop, 1500); }, record(v) { if (v === rec) return; rec = v; t0 = 0; if (rec) { if (!on) loop(); } else D.perfLog(null); }, sample, read };
  })();

  addEventListener("keydown", (e) => {
    if (e.key === "F10") { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) (isOpen() ? close() : open()); } else if (e.key === "F9") { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) PERF.show(!PERF.on); } else if (isOpen() && !root.contains(document.activeElement)) { if (e.key === "Escape") close(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener("DOMContentLoaded", () => {
    if (window.OKA_PAGE === "menu") {
      document.body.append(el("button", { id: "oka-gear", type: "button", textContent: "設定・終了（F10）", onclick: () => open() }));
      if (B.save && B.save.recovered) toast("前のセーブデータが読めなかったため、控えから戻しました。", "くわしく", () => open("save"));
    }
    for (const t of document.querySelectorAll(".topright")) t.insertBefore(el("button", { type: "button", class: "iconbtn", title: "Windows 版の設定（F10）", "aria-label": "設定", textContent: "⚙", onclick: (e) => { e.stopPropagation(); open(); } }), t.querySelector(".homebtn"));
  });
  window.__desktop = { open, close, PERF, flush: () => { dirty = true; return flush(); }, version: B.version, userModels: B.models };
})();
