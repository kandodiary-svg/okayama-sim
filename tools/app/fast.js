/* v351: 距離を求める Math.hypot を、ふつうの式（√(a²+b²)）に替える。
   元の Math.hypot は、けた落ちを避ける長い手順で、呼ぶたびに小さな入れ物を作る。街の読み込みでは 4000 万回ほど呼ばれ、その片付け（2.8GB 分）も含めて数秒かかっていた。
   この街で使う数（1mm〜数百 km）では、結果は 16 けた目が違うことがあるだけ */
(function(){ const h = Math.hypot; if(h.oka) return;
  const f = function hypot(a, b, c){ switch(arguments.length){ case 2: return Math.sqrt(a * a + b * b); case 3: return Math.sqrt(a * a + b * b + c * c); default: return h.apply(Math, arguments); } };
  f.oka = 1; Math.hypot = f; })();

/* 同じ場所の点に同じ番号を付ける（0 から順）。以前は "x,z" のような文字を作って見分けていて、道や屋根の形を作る時間の多くがそれだった。x, y, z は i 番目の点の値を返す（y は無くてもよい） */
function vertIds(n, x, y, z){
  let m = 1024; while(m < n * 1.5) m <<= 1; const T = new Int32Array(m).fill(-1), K = new Float64Array(n * 3), out = new Int32Array(n); let c = 0;
  for(let i = 0; i < n; i++){ const a = x(i), b = y ? y(i) : 0, d = z(i); let h = Math.imul(Math.round(a * 8), 73856093) ^ Math.imul(Math.round(b * 8), 83492791) ^ Math.imul(Math.round(d * 8), 19349663); h = (h ^ (h >>> 15)) & (m - 1);
    for(;; h = (h + 1) & (m - 1)){ const k = T[h]; if(k < 0){ T[h] = c; K[c * 3] = a; K[c * 3 + 1] = b; K[c * 3 + 2] = d; out[i] = c++; break; } if(K[k * 3] === a && K[k * 3 + 1] === b && K[k * 3 + 2] === d){ out[i] = k; break; } } }
  return out;
}
