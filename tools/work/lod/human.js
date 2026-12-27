/* 街の人の、遠くと影で使う簡単な形を作る: node tools/work/lod/human.js  → data/human/far.bin と humans.json の far・mid・sh0・sh1
   頂点は今ある形（lods）の物をそのまま使い、三角形の並びだけを持つ。何度実行しても同じ結果になる。
     far = 50m より遠く（約 420 個）、mid = 細かい人（gp1〜gp10）の 25〜50m（約 1,600 個）、sh0・sh1 = 近い形・中くらいの形で描く人の影（約 600 個） */
const fs = require("fs"), path = require("path"), { simplify } = require("./simp"); const D = path.join(__dirname, "../../../data/human/"), J = JSON.parse(fs.readFileSync(D + "humans.json"));
const FAR = { f2: 800 }, parts = []; let off = 0;
for(const c of J.chars){ const b = fs.readFileSync(D + "h_" + c.name + ".bin"), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  const make = (L, target) => { const pos = new Float32Array(ab, L.pos, L.v * 3), idx = L.i32 ? new Uint32Array(ab, L.idx, L.i) : new Uint16Array(ab, L.idx, L.i), U = new Uint16Array(ab, L.uv, L.v * 2), N = new Int8Array(ab, L.nrm, L.v * 4); if(L.v > 65535) throw new Error("big");
    const r = simplify(pos, idx, { target, uv: Float32Array.from(U, x => x / 65535), tag: Int8Array.from({ length: L.v }, (_, i) => N[i * 4 + 3]), uvMax: 0.06 }), a = Uint16Array.from(r.idx), o = { o: off, i: a.length }; parts.push(Buffer.from(a.buffer)); off += a.byteLength; return o; };
  const L0 = c.lods[0], L1 = c.lods[c.lods.length - 1]; delete c.mid; c.far = make(L1, FAR[c.name] || 420); if(L1.i / 3 > 2000) c.mid = make(L1, 1600); c.sh0 = make(L0, 600); c.sh1 = make(L1, 600);
  if(process.argv[2]) console.log(c.name, c.lods.map(l => l.i / 3).join("→"), "mid", c.mid ? c.mid.i / 3 : "-", "far", c.far.i / 3, "影", c.sh0.i / 3, c.sh1.i / 3); }
fs.writeFileSync(D + "far.bin", Buffer.concat(parts)); fs.writeFileSync(D + "humans.json", JSON.stringify(J)); console.log("far.bin", off, "bytes", J.chars.length, "chars");
