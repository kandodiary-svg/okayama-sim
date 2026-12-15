/* 英語版（v222）: 画面の文字を、表示する時に日本語 → 英語に置き換える。
   読み込むのは英語を選んだ時だけ（index.html / play.html の最後で i18n_en.js として読む）。音声（車内放送など）は日本語のまま。
   辞書は tools/app/i18n/en.json（exact = 文字列全体の対訳、patterns = 正規表現。( ) の中身も同じ規則で訳す）。
   置き換える所: DOM の textContent / innerText / innerHTML / nodeValue / title / placeholder / aria-label / <option> と、
   画面に付いている canvas の fillText（計器・時刻表などの HUD）。画面外の canvas（3D の駅名標・看板・行先表示の絵）は日本語のまま。
   辞書に無い文字は、知っている語だけを置き換えて残りは日本語のまま出す。確認用: window.OkaI18n.missing（訳せなかった文字列） */
(function(){
  "use strict";
  var D = window.OKA_I18N_EN; if(!D) return;
  var JA = /[぀-ヿ㐀-鿿豈-﫿！-～　-〿]/;
  var JAL = /[぀-ヿ㐀-鿿豈-﫿]/;          // 仮名・漢字（記号を除く）
  var EX = new Map(); for(var k in D.exact) EX.set(k, D.exact[k]);
  var PAT = []; (D.patterns || []).forEach(function(p){ try{ PAT.push([new RegExp(p[0]), p[1]]); }catch(e){} });
  // 文中の語の置き換え（長い語から）。1 文字の語・記号だけの語は除く
  var keys = []; EX.forEach(function(v, k){ if(k.length >= 2 && JAL.test(k) && k.indexOf("\n") < 0) keys.push(k); });
  keys.sort(function(a, b){ return b.length - a.length; });
  function esc(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  var FB = keys.length ? new RegExp(keys.map(esc).join("|"), "g") : null;
  var PUNCT = [[/（/g," ("],[/）/g,")"],[/「/g,"“"],[/」/g,"”"],[/『/g,"“"],[/』/g,"”"],[/、/g,", "],[/。/g,". "],[/：/g,": "],[/！/g,"!"],[/？/g,"?"],
    [/　/g," "],[/〜|～/g,"–"],[/［/g,"["],[/］/g,"]"],[/／/g,"/"],[/＋/g,"+"],[/－/g,"-"],[/＝/g,"="],[/％/g,"%"],[/[０-９]/g,function(c){ return String.fromCharCode(c.charCodeAt(0)-0xFEE0); }]];
  var missing = new Set(), cache = new Map();
  // 辞書に無い文字: 前後が仮名・漢字でない所（空白・記号・数字・英字で区切られた語）だけ置き換える。
  // 文の途中の語だけを英語にすると「Okayamaビルの…」のような混ざった文になるので、文はそのまま日本語で残す
  var JAC = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff々〆ヶ]/;
  function fallback(b){
    var r = FB ? b.replace(FB, function(m, off, all){
      var pre = all.charAt(off - 1), post = all.charAt(off + m.length);
      if((pre && JAC.test(pre)) || (post && JAC.test(post))) return m;
      var v = EX.get(m);
      return (pre && /[A-Za-z0-9)\]]/.test(pre) ? " " : "") + v + (post && /[A-Za-z0-9(]/.test(post) ? " " : "");
    }) : b;
    if(JAL.test(r)){ if(missing.size < 3000) missing.add(b); return r; }
    for(var i = 0; i < PUNCT.length; i++) r = r.replace(PUNCT[i][0], PUNCT[i][1]);
    return r.replace(/ {2,}/g, " ").replace(/ +([,.)!?:])(?=\s|$)/g, "$1").replace(/\( /g, "(").trim();
  }
  function tr0(s, d){
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), a = m[1], b = m[2], z = m[3];
    if(!JA.test(b)) return s;
    var e = EX.get(b); if(e !== undefined) return a + e + z;
    if(d < 5){
      for(var i = 0; i < PAT.length; i++){
        var mm = PAT[i][0].exec(b);
        if(mm && mm[0] === b){
          var out = PAT[i][1].replace(/\$(\d+)/g, function(_, n){ return tr0(mm[+n] || "", d + 1); });
          return a + out + z;
        }
      }
      if(b.indexOf("\n") >= 0) return a + b.split("\n").map(function(x){ return tr0(x, d + 1); }).join("\n") + z;
      // 「東京・新大阪」のような ・ 区切りの並び: 全部訳せた時だけ " / " でつなぐ
      if(b.indexOf("・") > 0 && !/[（）「」『』()]/.test(b)){ var ps = b.split("・").map(function(x){ return tr0(x, d + 1); });
        if(!ps.some(function(x){ return JAL.test(x); })){ missing.delete(b); return a + ps.join(" / ") + z; } }
    }
    return a + fallback(b) + z;
  }
  function tr(s){
    if(typeof s !== "string" || !JA.test(s)) return s;
    var c = cache.get(s); if(c !== undefined) return c;
    var r = tr0(s, 0);
    if(cache.size > 30000) cache.clear();
    cache.set(s, r); return r;
  }
  // HTML の文字列: タグの外の文字と、title など人が読む属性だけ訳す
  var ATTR = /(\s(?:title|placeholder|aria-label|alt|data-tip)=)("([^"]*)"|'([^']*)')/g;
  function trHTML(h){
    if(typeof h !== "string" || !JA.test(h)) return h;
    var c = cache.get("\u0001" + h); if(c !== undefined) return c;
    var e = EX.get(h.trim()), r;
    if(e !== undefined) r = e;
    else r = h.replace(/<[^>]*>|[^<]+/g, function(t){
      if(t.charAt(0) === "<") return t.charAt(1) === "/" ? t : t.replace(ATTR, function(_, p, q, v1, v2){
        var v = v1 !== undefined ? v1 : v2, q0 = v1 !== undefined ? '"' : "'";
        return p + q0 + tr(v).replace(/"/g, "&quot;") + q0; });
      // 実体参照をいったん戻して訳し、HTML に戻す
      if(!JA.test(t)) return t;
      var raw = t.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
      return tr(raw).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    });
    if(cache.size > 30000) cache.clear();
    cache.set("\u0001" + h, r); return r;
  }
  function skip(el){ var n = el && el.nodeName; return n === "SCRIPT" || n === "STYLE" || (el && el.closest && el.closest("[data-noi18n]")); }

  function hook(proto, prop, fn, keep){
    var d = Object.getOwnPropertyDescriptor(proto, prop); if(!d || !d.set) return;
    Object.defineProperty(proto, prop, { configurable: true, enumerable: d.enumerable,
      // keep: 読み返すと元の日本語を返す（ゲームの「同じ文字なら書かない」比較や、文字を調べる処理がそのまま動くように）
      get: keep ? function(){ var c = d.get.call(this); return (this.__okaT !== undefined && c === this.__okaT) ? this.__okaS : c; } : d.get,
      set: function(v){ var t = fn(this, v); if(keep){ if(t !== v){ this.__okaS = v; this.__okaT = t; } else this.__okaT = undefined; } d.set.call(this, t); } });
  }
  function txt(el, v){ return (typeof v === "string" && !skip(el.nodeType === 3 ? el.parentNode : el)) ? tr(v) : v; }
  hook(Node.prototype, "textContent", txt, true);
  hook(Node.prototype, "nodeValue", txt, true);
  hook(CharacterData.prototype, "data", txt, true);
  hook(HTMLElement.prototype, "innerText", txt, true);
  hook(HTMLElement.prototype, "outerText", txt);
  hook(Element.prototype, "innerHTML", function(el, v){ return skip(el) ? v : trHTML(v); });
  hook(HTMLElement.prototype, "title", function(el, v){ return tr(v); });
  hook(Document.prototype, "title", function(doc, v){ return tr(v); }, true);   // タブの題名（一時停止中の「⏸ 一時停止中 — 」付け外しのため元の文を読み返す）
  hook(HTMLInputElement.prototype, "placeholder", function(el, v){ return tr(v); });
  hook(HTMLTextAreaElement.prototype, "placeholder", function(el, v){ return tr(v); });
  hook(HTMLOptionElement.prototype, "text", function(el, v){ return tr(v); });
  hook(HTMLOptionElement.prototype, "label", function(el, v){ return tr(v); });
  var iah = Element.prototype.insertAdjacentHTML;
  Element.prototype.insertAdjacentHTML = function(p, h){ return iah.call(this, p, trHTML(h)); };
  var sa = Element.prototype.setAttribute, TA = { title: 1, placeholder: 1, "aria-label": 1, alt: 1, "data-tip": 1 };
  Element.prototype.setAttribute = function(n, v){ return sa.call(this, n, TA[String(n).toLowerCase()] ? tr(String(v)) : v); };
  var ctn = Document.prototype.createTextNode;
  Document.prototype.createTextNode = function(s){ return ctn.call(this, tr(String(s))); };
  var Opt = window.Option;
  if(Opt){ var NO = function(t, v, a, b){ return new Opt(t === undefined ? t : tr(String(t)), v, a, b); }; NO.prototype = Opt.prototype; window.Option = NO; }
  ["alert", "confirm", "prompt"].forEach(function(f){ var o = window[f]; if(o) window[f] = function(m){ var a = [].slice.call(arguments); a[0] = tr(String(m)); return o.apply(window, a); }; });
  // 画面に付いている canvas（HUD）だけ訳す。3D の看板などの絵は画面外の canvas なので日本語のまま
  function onScreen(ctx){ var c = ctx && ctx.canvas; return c && c.isConnected === true && !c.hasAttribute("data-noi18n") && c.id !== "world"; }
  var C2 = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if(C2){ ["fillText", "strokeText", "measureText"].forEach(function(f){ var o = C2[f];
    C2[f] = function(t){ if(typeof t === "string" && JA.test(t) && onScreen(this)){ var a = [].slice.call(arguments); a[0] = tr(t); return o.apply(this, a); } return o.apply(this, arguments); }; }); }

  // すでにある HTML（メニューなど）を訳す
  function walk(root){
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), n;
    while((n = w.nextNode())){
      if(n.nodeType === 3){ if(!skip(n.parentNode) && JA.test(n.nodeValue)) n.nodeValue = n.nodeValue; }
      else for(var a in TA){ var v = n.getAttribute(a); if(v && JA.test(v)) n.setAttribute(a, v); }
    }
  }
  document.documentElement.lang = "en";
  if(JA.test(document.title)) document.title = tr(document.title);
  walk(document.documentElement);
  window.OkaI18n = { t: tr, html: trHTML, missing: missing, walk: walk };
})();
