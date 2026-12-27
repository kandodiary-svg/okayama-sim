/* 形を簡単にする関数。本体は tools/app/farshape.js にある（画面の中と、前もって作る道具とで、同じ物を使う） */
"use strict"; const s = require("fs").readFileSync(require("path").join(__dirname, "../../app/farshape.js"), "utf8"), i = s.indexOf("/*SIMP*/"), j = s.indexOf("/*/SIMP*/");
const f = new Function(s.slice(i, j) + ";return [simplify, simplifyChunks]")(); module.exports = { simplify: f[0], simplifyChunks: f[1] };
