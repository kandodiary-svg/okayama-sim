/* v351: 距離を求める Math.hypot を、ふつうの式（√(a²+b²)）に替える。
   元の Math.hypot は、けた落ちを避ける長い手順で、呼ぶたびに小さな入れ物を作る。街の読み込みでは 4000 万回ほど呼ばれ、その片付け（2.8GB 分）も含めて数秒かかっていた。
   この街で使う数（1mm〜数百 km）では、結果は 16 けた目が違うことがあるだけ */
(function(){ const h = Math.hypot; if(h.oka) return;
  const f = function hypot(a, b, c){ switch(arguments.length){ case 2: return Math.sqrt(a * a + b * b); case 3: return Math.sqrt(a * a + b * b + c * c); default: return h.apply(Math, arguments); } };
  f.oka = 1; Math.hypot = f; })();
