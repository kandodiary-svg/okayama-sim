'use strict';
/* 生活モードの BGM 2 曲（昼 = 朝と昼、夕 = 夕方と夜）。Windows 版だけで使う。
   ブラウザ版の 2 曲と、テンポ・キー・音のこもり具合・楽器の雰囲気をそろえてあるが、和音の並び・旋律・伴奏はここで作ったオリジナルで、録音の切り貼りもしていない。
   すべて計算で作る（作るたびに同じ波形になる）。終わりを越えた響きは頭に足すので、つなぎ目なく繰り返す */
const RATE = 22050;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const TAU = 2 * Math.PI;

/* 和音 = [低音, 上の音…]。1 つで 1 小節（4 拍）。旋律 = [小節の中の拍, 音, 長さ(拍)] を小節ごとに */
const DAY = { bpm: 75, swing: 0.08, cut: 2300, bright: 1.25, hiss: 0.012, drums: 1, pad: 0.05, comp: 0.115, lead: 0.3, bass: 0.44, decay: 1.4,
  A: [[43, 59, 62, 66, 69], [47, 57, 62, 66, 69], [48, 59, 64, 67, 71], [50, 57, 60, 64, 67], [40, 59, 62, 67, 71], [45, 60, 64, 67, 71], [48, 60, 64, 67, 74], [50, 60, 64, 66, 69]],
  B: [[48, 59, 64, 67, 74], [47, 57, 62, 66, 74], [45, 60, 64, 67, 72], [43, 59, 62, 66, 71], [48, 60, 64, 67, 71], [50, 60, 62, 66, 69], [40, 59, 62, 66, 71], [50, 57, 60, 64, 67]],
  a: [[[0.5, 71, 1], [1.5, 74, 1], [2.5, 69, 1.5]], [[1, 74, 0.5], [1.5, 71, 0.5], [2, 69, 2]], [[0, 71, 1.5], [1.5, 67, 0.5], [2, 64, 1], [3, 67, 1]], [[0.5, 69, 3]], [[0, 74, 1], [1, 76, 0.5], [1.5, 74, 1], [2.5, 71, 1.5]], [[1, 72, 1], [2, 71, 0.5], [2.5, 67, 1.5]], [[0, 67, 1], [1, 69, 1], [2, 71, 1], [3, 74, 1]], [[0, 72, 0.5], [0.5, 69, 3]]],
  z: [[[0.5, 71, 1], [1.5, 74, 1], [2.5, 78, 1.5]], [[0.5, 76, 1], [1.5, 74, 0.5], [2, 69, 2]], [[0, 71, 1.5], [1.5, 74, 0.5], [2, 76, 2]], [[0, 74, 1], [1, 72, 1], [2, 69, 2]], [[0.5, 71, 0.5], [1, 74, 1.5], [2.5, 71, 1.5]], [[0, 72, 1], [1, 71, 1], [2, 67, 2]], [[0.5, 64, 1], [1.5, 67, 0.5], [2, 71, 2]], [[0, 69, 1], [1, 66, 1], [2, 67, 2]]],
  b: [[[0, 79, 2], [2, 76, 1], [3, 74, 1]], [[0, 78, 1.5], [1.5, 74, 2.5]], [[0, 76, 2], [2, 72, 1], [3, 71, 1]], [[0, 74, 3]], [[0.5, 71, 0.5], [1, 72, 1], [2, 76, 2]], [[0, 74, 1], [1, 72, 1], [2, 69, 2]], [[0, 71, 1], [1, 74, 1], [2, 78, 2]], [[0, 76, 1.5], [1.5, 72, 0.5], [2, 69, 2]]],
  form: [['A', null], ['A', 'a'], ['B', 'b'], ['A', 'z']] };
const EVE = { bpm: 60.5, swing: 0, cut: 2000, bright: 1.1, hiss: 0.006, drums: 0.45, pad: 0.1, comp: 0.12, lead: 0.26, bass: 0.32, decay: 0.95,
  A: [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 57, 60, 65, 69], [36, 55, 59, 64, 67], [45, 55, 60, 64, 71], [38, 53, 57, 60, 64], [43, 53, 57, 60, 64], [36, 55, 60, 62, 67]],
  B: [[45, 55, 60, 64, 67], [43, 55, 59, 62, 69], [41, 57, 60, 64, 72], [36, 55, 60, 64, 71], [38, 57, 60, 65, 72], [40, 55, 59, 64, 71], [41, 57, 60, 65, 69], [43, 53, 57, 62, 67]],
  a: [[[1, 72, 2], [3, 71, 1]], [[0, 67, 3]], [[0.5, 65, 1.5], [2, 69, 2]], [[0, 67, 1], [1, 64, 3]], [[1, 72, 1], [2, 74, 2]], [[0, 69, 2.5], [2.5, 65, 1.5]], [[0, 64, 1], [1, 65, 1], [2, 69, 2]], [[0, 67, 4]]],
  z: [[[1, 72, 1], [2, 76, 2]], [[0, 74, 1], [1, 71, 3]], [[0, 72, 2], [2, 69, 2]], [[0.5, 71, 1.5], [2, 67, 2]], [[0, 64, 1], [1, 67, 1], [2, 72, 2]], [[0, 69, 1.5], [1.5, 72, 2.5]], [[0, 71, 2], [2, 69, 2]], [[0, 67, 1], [1, 64, 3]]],
  b: [[[0, 76, 3], [3, 74, 1]], [[0, 71, 2], [2, 74, 2]], [[0, 72, 1.5], [1.5, 69, 2.5]], [[1, 67, 1], [2, 71, 2]], [[0, 77, 2], [2, 76, 1], [3, 74, 1]], [[0, 76, 1], [1, 71, 3]], [[0, 69, 2], [2, 72, 2]], [[0, 74, 4]]],
  form: [['A', null], ['A', 'a'], ['B', 'b'], ['A', 'z']] };

function song(S) {
  const beat = 60 / S.bpm, total = Math.round(RATE * beat * 4 * 32), L = new Float64Array(total), R = new Float64Array(total);
  let seed = 20261225; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const put = (at, sec, pan, fn) => { const a = Math.round((at + total / RATE) * RATE), n = Math.round(sec * RATE), l = Math.cos((pan + 1) * Math.PI / 4) * 1.41, r = Math.sin((pan + 1) * Math.PI / 4) * 1.41; for (let i = 0; i < n; i++) { const v = fn(i / RATE); L[(a + i) % total] += v * l; R[(a + i) % total] += v * r; } };
  /* 電気ピアノ: 打った直後だけ倍音が多く、丸く減る。高い音ほど早く減る */
  const ep = (at, m, len, vol, pan) => { const f = hz(m), d = S.decay * (0.7 + (m - 48) / 60), hold = len * beat, atk = S.drums === 1 ? 0.006 : 0.018, det = 1 + (rnd() - 0.5) * 0.0012;
    put(at + rnd() * 0.012, hold + 0.7, pan, (t) => { const w = TAU * f * det * t; return vol * Math.min(1, t / atk) * Math.exp(-t * d) * Math.min(1, Math.max(0, (hold + 0.7 - t) / 0.6)) * (1 + 0.06 * Math.sin(TAU * 4.6 * t)) * (Math.sin(w + S.bright * (0.35 + 0.65 * Math.exp(-t * 3)) * Math.sin(w)) + 0.22 * S.bright * Math.exp(-t * 4) * Math.sin(3 * w) + 0.05 * Math.exp(-t * 9) * Math.sin(7 * w)); }); };
  const pad = (at, m, vol, pan) => { const f = hz(m), hold = 4 * beat; put(at, hold + 1.2, pan, (t) => vol * Math.min(1, t / 0.9) * Math.min(1, Math.max(0, (hold + 1.2 - t) / 1.4)) * (Math.sin(TAU * f * 0.9985 * t) + Math.sin(TAU * f * 1.0015 * t) + 0.3 * Math.sin(TAU * 2 * f * t))); };
  const bass = (at, m, len, vol) => { const f = hz(m), hold = len * beat; put(at, hold + 0.15, 0, (t) => { const w = TAU * f * t; return vol * Math.min(1, t / 0.015) * Math.exp(-t * 0.9) * Math.min(1, Math.max(0, (hold + 0.15 - t) / 0.12)) * (Math.sin(w) + 0.35 * Math.sin(2 * w) + 0.08 * Math.sin(3 * w)); }); };
  const kick = (at, vol) => put(at, 0.32, 0, (t) => vol * Math.exp(-t * 13) * Math.sin(TAU * (48 * t + 3.2 * (1 - Math.exp(-t * 28)))));
  const brush = (at, vol, sec, pan) => { let y = 0, z = 0; put(at, sec, pan, (t) => { const n = rnd() * 2 - 1; y += 0.45 * (n - y); z += 0.12 * (y - z); return vol * Math.min(1, t / 0.004) * Math.exp((-t * 5) / sec) * (y - z); }); };

  S.form.forEach(([sec, tune], part) => { for (let b = 0; b < 8; b++) {
    const bar = (part * 8 + b) * 4 * beat, [low, ...up] = S[sec][b], sw = S.swing * beat, off = (q) => bar + q * beat + (q % 1 ? sw : 0);
    up.forEach((m, i) => pad(bar, m - (m > 66 ? 12 : 0), S.pad * 0.5, i % 2 ? 0.8 : -0.8));
    if (S.drums === 1) {   /* 昼: 和音を軽く刻む */
      for (const [q, len, v] of b % 2 ? [[0, 1.4, 1], [1.5, 1, 0.7], [3, 0.9, 0.75]] : [[0, 1.8, 1], [2.5, 1.4, 0.8]]) up.forEach((m, i) => ep(off(q) + i * 0.011, m, len, S.comp * v, -0.5 + i * 0.3));
      bass(off(0), low, 1.4, S.bass); bass(off(1.5), low, 0.45, S.bass * 0.6); bass(off(2), low + (b % 2 ? 7 : 12), 1.2, S.bass * 0.75); if (b % 4 === 3) bass(off(3.5), low + 5, 0.45, S.bass * 0.55);
    } else {   /* 夕: 和音をゆっくり分けて弾く */
      const run = b % 2 ? [0, 2, 3, 1, 2, 0, 3, 1] : [0, 1, 2, 3, 2, 1, 3, 2]; run.forEach((k, i) => { if (part || i % 2 === 0) ep(off(i / 2), up[k], i % 2 ? 1 : 1.6, S.comp * (i ? 0.7 : 1), i % 2 ? 0.35 : -0.35); });
      bass(off(0), low, 2.4, S.bass); bass(off(2.5), low + 7, 1.4, S.bass * 0.55);
    }
    if (part || b >= 4) {
      kick(off(0), 0.34 * S.drums); kick(off(b % 2 ? 2.5 : 2), 0.24 * S.drums); brush(off(1), 0.5 * S.drums, 0.22, 0.1); brush(off(3), 0.55 * S.drums, 0.24, 0.1);
      for (let i = 0; i < 8; i++) brush(off(i / 2), (i % 2 ? 0.17 : 0.1) * S.drums * (0.85 + rnd() * 0.3), 0.06, -0.3);
    }
    if (tune) for (const [q, m, len] of S[tune][b]) ep(off(q), m, len, S.lead, 0.12);
  } });

  for (let i = 0; i < total; i++) { L[i] += S.hiss * (rnd() - 0.5); R[i] += S.hiss * (rnd() - 0.5); }   // ごく小さなテープの音
  /* 古い録音のような、高い音の少ないこもった音にする（2 段の低域フィルター。頭と終わりがつながるように 2 周かける） */
  const k = 1 - Math.exp((-TAU * S.cut) / RATE); for (const X of [L, R]) for (let n = 0; n < 2; n++) { let y = 0; for (let i = total - 4000; i < total; i++) y += k * (X[i] - y); for (let i = 0; i < total; i++) { y += k * (X[i] - y); X[i] = y; } }
  return [L, R];
}

function wav(S) {
  const [L, R] = song(S), n = L.length; let sum = 0; for (let i = 0; i < n; i++) sum += ((L[i] + R[i]) / 2) ** 2;
  const g = 10 ** (-18.1 / 20) / Math.sqrt(sum / n), soft = (v) => Math.tanh(v * g * 1.05) / 1.05, bytes = n * 4, data = Buffer.alloc(44 + bytes);   // 大きさは元の 2 曲と同じ（平均 −18.1dB）
  data.write('RIFF', 0); data.writeUInt32LE(36 + bytes, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(bytes, 40);
  for (let i = 0; i < n; i++) { data.writeInt16LE(Math.round(soft(L[i]) * 32767), 44 + i * 4); data.writeInt16LE(Math.round(soft(R[i]) * 32767), 46 + i * 4); }
  return data;
}

module.exports = { day: () => wav(DAY), evening: () => wav(EVE) };
