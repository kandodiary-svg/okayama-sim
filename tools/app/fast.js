/* v356: 距離を求める Math.hypot を、ふつうの式（√(a²+b²)）に替える。
   元の Math.hypot は、けた落ちを避ける長い手順で、呼ぶたびに小さな入れ物を作る。街の読み込みでは 4000 万回ほど呼ばれ、その片付け（2.8GB 分）も含めて数秒かかっていた。
   この街で使う数（1mm〜数百 km）では、結果は 16 けた目が違うことがあるだけ */
(function(){ const h = Math.hypot; if(h.oka) return;
  const f = function hypot(a, b, c){ switch(arguments.length){ case 2: return Math.sqrt(a * a + b * b); case 3: return Math.sqrt(a * a + b * b + c * c); default: return h.apply(Math, arguments); } };
  f.oka = 1; Math.hypot = f; })();

/* 形を組み立てる時の、長い数の並び（配列の push の代わり）。
   JS の配列に何百万個も足していくと、入れ物の作り直しと、生き残った物の写しが重なって、読み込みの間に何度も止まる（本人のパソコンの Chrome で読み込みの約 3 割）。
   数を 1 本の Float64Array に入れる。値は配列と同じ（undefined は、どちらも Float32Array にした時に NaN）。a[i] で読む時は arr() を使う */
class NumBuf {
  constructor(n = 64){ this.a = new Float64Array(n); this.length = 0; this.v = undefined; }
  grow(m){ const b = new Float64Array(Math.max(m, this.a.length * 2)); b.set(this.a); this.a = b; }
  push(){ const n = arguments.length, k = this.length; if(k + n > this.a.length) this.grow(k + n); const a = this.a; for(let i = 0; i < n; i++) a[k + i] = arguments[i]; return this.length = k + n; }
  p2(x, y){ const k = this.length; if(k + 2 > this.a.length) this.grow(k + 2); const a = this.a; a[k] = x; a[k + 1] = y; this.length = k + 2; }
  p3(x, y, z){ const k = this.length; if(k + 3 > this.a.length) this.grow(k + 3); const a = this.a; a[k] = x; a[k + 1] = y; a[k + 2] = z; this.length = k + 3; }
  v3(p, q, r){ const k = this.length; if(k + 9 > this.a.length) this.grow(k + 9); const a = this.a; a[k] = p[0]; a[k + 1] = p[1]; a[k + 2] = p[2]; a[k + 3] = q[0]; a[k + 4] = q[1]; a[k + 5] = q[2]; a[k + 6] = r[0]; a[k + 7] = r[1]; a[k + 8] = r[2]; this.length = k + 9; }
  arr(){ const v = this.v; return v !== undefined && v.length === this.length && v.buffer === this.a.buffer ? v : (this.v = this.a.subarray(0, this.length)); }
  static of(v){ const b = new NumBuf(0); b.a = Float64Array.from(v); b.length = b.a.length; return b; }
  free(){ this.a = new Float64Array(0); this.length = 0; this.v = undefined; }
}

/* 同じ場所の点に同じ番号を付ける（0 から順）。以前は "x,z" のような文字を作って見分けていて、道や屋根の形を作る時間の多くがそれだった。x, y, z は i 番目の点の値を返す（y は無くてもよい） */
function vertIds(n, x, y, z){
  let m = 1024; while(m < n * 1.5) m <<= 1; const T = new Int32Array(m).fill(-1), K = new Float64Array(n * 3), out = new Int32Array(n); let c = 0;
  for(let i = 0; i < n; i++){ const a = x(i), b = y ? y(i) : 0, d = z(i); let h = Math.imul(Math.round(a * 8), 73856093) ^ Math.imul(Math.round(b * 8), 83492791) ^ Math.imul(Math.round(d * 8), 19349663); h = (h ^ (h >>> 15)) & (m - 1);
    for(;; h = (h + 1) & (m - 1)){ const k = T[h]; if(k < 0){ T[h] = c; K[c * 3] = a; K[c * 3 + 1] = b; K[c * 3 + 2] = d; out[i] = c++; break; } if(K[k * 3] === a && K[k * 3 + 1] === b && K[k * 3 + 2] === d){ out[i] = k; break; } } }
  return out;
}
