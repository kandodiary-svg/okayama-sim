/* v356: 距離を求める Math.hypot を、ふつうの式（√(a²+b²)）に替える。
   元の Math.hypot は、けた落ちを避ける長い手順で、呼ぶたびに小さな入れ物を作る。街の読み込みでは 4000 万回ほど呼ばれ、その片付け（2.8GB 分）も含めて数秒かかっていた。
   この街で使う数（1mm〜数百 km）では、結果は 16 けた目が違うことがあるだけ */
(function(){ const h = Math.hypot; if(h.oka) return;
  const f = function hypot(a, b, c){ switch(arguments.length){ case 2: return Math.sqrt(a * a + b * b); case 3: return Math.sqrt(a * a + b * b + c * c); default: return h.apply(Math, arguments); } };
  f.oka = 1; Math.hypot = f; })();

/* 形を組み立てる時の、長い数の並び（配列の push の代わり）。
   JS の配列に何百万個も足していくと、入れ物の作り直しと、生き残った物の写しが重なって、読み込みの間に何度も止まる（本人のパソコンの Chrome で読み込みの約 3 割）。
   数を 1 本の Float64Array に入れる。値は配列と同じ（undefined は、どちらも Float32Array にした時に NaN）。a[i] で読む時は arr() を使う */
/* v405: 計算の途中だけ使う大きな並びの、使い回しの置き場。走りながら街を作り足す間、毎秒約 24MB の並びを作っては捨てていて、ブラウザがその片付けのために約 10 秒に 1 回、0.3〜0.7 秒止まっていた。
   借りた並びの中身は前のまま（使う側が必ず埋める）。返すのは、もうだれも見ていない並びだけ。1 種類の長さにつき 6 本、1 本 8MB まで */
const Scratch = { P: new Map(),
  take(C, n){ let m = 1024; while(m < n) m *= 2; const L = this.P.get(C.name + m); return L && L.length ? L.pop() : new C(m); },
  give(a){ if(a.byteLength > 8388608) return; const k = a.constructor.name + a.length, L = this.P.get(k); if(!L) this.P.set(k, [a]); else if(L.length < 6 && !L.includes(a)) L.push(a); } };

/* v411: 数 → 番号（0 以上）の表。升の番号ごとに小さな物や並びを Map に入れると、30 万升で約 90MB になり、ブラウザがメモリーを片付けるたびに全部たどるので、画面が長く止まる。
   ここでは数の並び 2 本だけで持つ。無い時は -1。消した所は印（-2）を残す */
class NumTab {
  constructor(n = 1024){ let m = 16; while(m < n * 1.6) m *= 2; this.m = m; this.k = new Float64Array(m); this.v = new Int32Array(m).fill(-1); this.n = 0; this.size = 0; }
  static h(k){ let h = Math.imul(k | 0, 0x9E3779B1) ^ Math.imul(Math.floor(k / 4294967296), 0x85EBCA6B); h ^= h >>> 15; return h ^ (h >>> 7); }
  get(k){ const m = this.m - 1, K = this.k, V = this.v; for(let h = NumTab.h(k) & m; ; h = (h + 1) & m){ const v = V[h]; if(v === -1) return -1; if(v !== -2 && K[h] === k) return v; } }
  set(k, v){ if(this.n * 1.6 > this.m) this.re(); const m = this.m - 1, K = this.k, V = this.v; for(let h = NumTab.h(k) & m; ; h = (h + 1) & m){ const o = V[h]; if(o === -1){ K[h] = k; V[h] = v; this.n++; this.size++; return; } if(o !== -2 && K[h] === k){ V[h] = v; return; } } }
  delete(k){ const m = this.m - 1, K = this.k, V = this.v; for(let h = NumTab.h(k) & m; ; h = (h + 1) & m){ const v = V[h]; if(v === -1) return false; if(v !== -2 && K[h] === k){ V[h] = -2; this.size--; return true; } } }
  re(){ const K = this.k, V = this.v, t = new NumTab(Math.max(16, this.size * 2)); for(let i = 0; i < V.length; i++) if(V[i] >= 0) t.set(K[i], V[i]); this.m = t.m; this.k = t.k; this.v = t.v; this.n = t.n; }
}

class NumBuf {
  constructor(n = 64){ this.a = new Float64Array(n); this.length = 0; this.v = undefined; }
  /* 大きな入れ物は使い回す（新しい入れ物は、初めて書く時に OS が場所を用意するので、Windows の Chrome では 1MB で約 0.8 ミリ秒かかる）。
     使い回すのは読み込みの間だけ。arr() で渡した並びは、その後に push か free をした時点で中身が変わりうるので、写してから手放す */
  grow(m){ let n = 64; while(n < m || n < this.a.length * 2) n *= 2; const b = NumBuf.take(n), o = this.a; b.set(o); this.a = b; NumBuf.give(o); }
  static take(n){ const L = n >= 8192 && NumBuf.pool.get(n); return L && L.length ? L.pop() : new Float64Array(n); }
  static give(a){ if(a.length < 8192 || a.length & (a.length - 1) || a.byteLength !== a.buffer.byteLength) return; const on = typeof window !== "undefined" && window.__playReady; if(on && a.length > 524288) return;   // v405: 始まった後も使い回す（1 本 4MB まで、同じ長さは 2 本まで）
    const L = NumBuf.pool.get(a.length); if(!L) NumBuf.pool.set(a.length, [a]); else if(L.length < (on ? 2 : 4)) L.push(a); }
  push(){ const n = arguments.length, k = this.length; if(k + n > this.a.length) this.grow(k + n); const a = this.a; for(let i = 0; i < n; i++) a[k + i] = arguments[i]; return this.length = k + n; }
  p2(x, y){ const k = this.length; if(k + 2 > this.a.length) this.grow(k + 2); const a = this.a; a[k] = x; a[k + 1] = y; this.length = k + 2; }
  p3(x, y, z){ const k = this.length; if(k + 3 > this.a.length) this.grow(k + 3); const a = this.a; a[k] = x; a[k + 1] = y; a[k + 2] = z; this.length = k + 3; }
  v3(p, q, r){ const k = this.length; if(k + 9 > this.a.length) this.grow(k + 9); const a = this.a; a[k] = p[0]; a[k + 1] = p[1]; a[k + 2] = p[2]; a[k + 3] = q[0]; a[k + 4] = q[1]; a[k + 5] = q[2]; a[k + 6] = r[0]; a[k + 7] = r[1]; a[k + 8] = r[2]; this.length = k + 9; }
  arr(){ const v = this.v; return v !== undefined && v.length === this.length && v.buffer === this.a.buffer ? v : (this.v = this.a.subarray(0, this.length)); }
  static of(v){ const b = new NumBuf(0); b.a = Float64Array.from(v); b.length = b.a.length; return b; }
  free(){ NumBuf.give(this.a); this.a = new Float64Array(0); this.length = 0; this.v = undefined; }
}
NumBuf.pool = new Map();   // 長さ → 空いている入れ物。始まったら捨てる（playLaunch）

/* 同じ場所の点に同じ番号を付ける（0 から順）。以前は "x,z" のような文字を作って見分けていて、道や屋根の形を作る時間の多くがそれだった。x, y, z は i 番目の点の値を返す（y は無くてもよい） */
function vertIds(n, x, y, z){
  let m = 1024; while(m < n * 1.5) m <<= 1; const T = Scratch.take(Int32Array, m).fill(-1), K = Scratch.take(Float64Array, n * 3), out = new Int32Array(n); let c = 0;
  for(let i = 0; i < n; i++){ const a = x(i), b = y ? y(i) : 0, d = z(i); let h = Math.imul(Math.round(a * 8), 73856093) ^ Math.imul(Math.round(b * 8), 83492791) ^ Math.imul(Math.round(d * 8), 19349663); h = (h ^ (h >>> 15)) & (m - 1);
    for(;; h = (h + 1) & (m - 1)){ const k = T[h]; if(k < 0){ T[h] = c; K[c * 3] = a; K[c * 3 + 1] = b; K[c * 3 + 2] = d; out[i] = c++; break; } if(K[k * 3] === a && K[k * 3 + 1] === b && K[k * 3 + 2] === d){ out[i] = k; break; } } }
  Scratch.give(T); Scratch.give(K); return out;
}
/* 音の設定の呼び直しを省く。毎コマ、同じ目標・同じ速さで setTargetAtTime を呼び直していた（岡山駅前で 1 コマの約 3%）。
   近づいていく曲線は、同じ目標へ同じ速さなら、途中で呼び直しても値は変わらない。間に別の予定・値の書き込みがあった時は、必ず呼ぶ */
(() => { const A = typeof window !== "undefined" && window.AudioParam && AudioParam.prototype, S = A && A.setTargetAtTime, D = A && Object.getOwnPropertyDescriptor(A, "value"); if(!S || !D || !D.set) return;
  A.setTargetAtTime = function(v, t, c){ if(this.okaV === v && this.okaC === c && t >= this.okaS) return this; const r = S.call(this, v, t, c); this.okaV = v; this.okaC = c; this.okaS = t; return r; };
  for(const k of ["setValueAtTime", "linearRampToValueAtTime", "exponentialRampToValueAtTime", "setValueCurveAtTime", "cancelScheduledValues", "cancelAndHoldAtTime"]){ const f = A[k]; if(f) A[k] = function(...a){ this.okaV = undefined; return f.apply(this, a); }; }
  Object.defineProperty(A, "value", { get: D.get, set(v){ this.okaV = undefined; D.set.call(this, v); }, configurable: true, enumerable: D.enumerable }); })();
