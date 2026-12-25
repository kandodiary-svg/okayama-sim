'use strict';
/* 新幹線の「まもなく到着」の前に鳴らす短いチャイム。音の並びも音色もここで作ったオリジナル（実在の車内チャイムの旋律・録音は使っていない） */
const RATE = 32000;
const NOTES = [['G4', 0], ['D5', 0.34], ['B4', 0.68], ['E5', 1.02], ['D5', 1.5], ['A5', 1.84], ['G5', 2.3]];
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (n) => 440 * 2 ** ((SEMI[n[0]] + 12 * (Number(n[1]) + 1) - 69) / 12);

function wav() {
  const total = Math.round(RATE * 5), out = new Float64Array(total);
  for (const [n, at] of NOTES) {
    const f = hz(n), a = Math.round(at * RATE);
    for (let i = 0; a + i < total; i++) {
      const t = i / RATE, e = Math.min(1, t / 0.004) * Math.exp(-t * 1.9);
      out[a + i] += e * (Math.sin(2 * Math.PI * f * t + 1.1 * Math.exp(-t * 5) * Math.sin(2 * Math.PI * f * 3 * t)) + 0.22 * Math.exp(-t * 3) * Math.sin(2 * Math.PI * f * 2.001 * t));
    }
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0), data = Buffer.alloc(44 + total * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + total * 2, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22); data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(total * 2, 40);
  for (let i = 0; i < total; i++) data.writeInt16LE(Math.round((out[i] / peak) * 0.7 * Math.min(1, (total - i) / (RATE * 0.3)) * 32767), 44 + i * 2);
  return data;
}

module.exports = { wav };
