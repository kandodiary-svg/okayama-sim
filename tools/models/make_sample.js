'use strict';
/* 見本のモデル（案内所の小屋）を作る: node tools/models/make_sample.js
   Blender が無くても、GLB の決まり（単位 m・上 +Y・正面 +Z・COL_・FLOOR_・PBR・動き・夜の明かり）を一通り確かめられるようにするための物。
   Blender で同じ物を作る時の手順は docs/MODELS.md。外の素材は使っていない */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = path.join(__dirname, '..', '..', 'data', 'models', 'sample-kiosk');
const chunks = []; let size = 0; const J = { asset: { version: '2.0', generator: 'okayama-sim make_sample' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], textures: [], images: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], animations: [] };
const view = (buf, target) => { const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; } J.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf); size += buf.length; return J.bufferViews.length - 1; };
const acc = (arr, type, extra) => { const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type]; J.accessors.push({ bufferView: view(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), extra && extra.target), componentType: arr instanceof Float32Array ? 5126 : 5123, count: arr.length / n, type, ...(extra && extra.minmax ? minmax(arr, n) : {}) }); return J.accessors.length - 1; };
const minmax = (a, n) => { const min = Array(n).fill(Infinity), max = Array(n).fill(-Infinity); a.forEach((v, i) => { min[i % n] = Math.min(min[i % n], v); max[i % n] = Math.max(max[i % n], v); }); return { min, max }; };

/* 絵（PNG）を式から作る */
function png(w, h, f) { const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f(x / w, y / h).forEach((v, i) => { raw[y * (w * 3 + 1) + 1 + x * 3 + i] = Math.max(0, Math.min(255, Math.round(v))); });
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }, chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', H), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); }
const texture = (buf) => { J.images.push({ bufferView: view(buf), mimeType: 'image/png' }); J.textures.push({ sampler: 0, source: J.images.length - 1 }); return J.textures.length - 1; };
const board = (x) => { const u = (x * 8) % 1; return u < 0.03 || u > 0.97 ? 0 : 1; };
const wood = texture(png(128, 128, (x, y) => { const g = 12 * Math.sin(y * 40 + 6 * Math.sin(x * 50)) + 8 * Math.sin(x * 400 + y * 9), k = board(x) ? 1 : 0.45; return [(158 + g) * k, (104 + g * 0.8) * k, (62 + g * 0.6) * k]; }));
const bump = texture(png(128, 128, (x) => { const u = (x * 8) % 1; return [u < 0.04 ? 70 : u > 0.96 ? 186 : 128, 128, 245]; }));

const mat = (name, color, rough, metal, more) => { const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); J.materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [...color.map(lin), 1], roughnessFactor: rough, metallicFactor: metal }, ...more }); return J.materials.length - 1; };
const M = { wood: mat('Wood', [1, 1, 1], 0.75, 0), roof: mat('RoofMetal', [0.23, 0.3, 0.33], 0.35, 0.85), stone: mat('Stone', [0.68, 0.67, 0.64], 0.9, 0), glass: mat('Glass', [0.55, 0.72, 0.78], 0.08, 0, { alphaMode: 'BLEND' }), light: mat('NightLamp', [1, 0.86, 0.6], 0.5, 0, { emissiveFactor: [1, 0.72, 0.36] }), sign: mat('Sign', [0.78, 0.25, 0.18], 0.45, 0.1), post: mat('Post', [0.86, 0.87, 0.88], 0.25, 0.9), col: mat('Collider', [1, 0, 1], 1, 0) };
J.materials[M.wood].pbrMetallicRoughness.baseColorTexture = { index: wood }; J.materials[M.wood].normalTexture = { index: bump }; J.materials[M.glass].pbrMetallicRoughness.baseColorFactor[3] = 0.35;

function box(name, w, h, d, x, y, z, m, more) {
  const P = [], N = [], T = [], I = []; for (const [n, u, v, a, b, c] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0], w, h, d], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], w, h, d], [[1, 0, 0], [0, 0, -1], [0, 1, 0], d, h, w], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], d, h, w], [[0, 1, 0], [1, 0, 0], [0, 0, -1], w, d, h], [[0, -1, 0], [1, 0, 0], [0, 0, 1], w, d, h]]) {
    const i = P.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let k = 0; k < 3; k++) P.push((n[k] * c + u[k] * s * a + v[k] * t * b) / 2); N.push(...n); T.push(((s + 1) / 2) * a, ((1 - t) / 2) * b); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  J.meshes.push({ name, primitives: [{ attributes: { POSITION: acc(new Float32Array(P), 'VEC3', { minmax: true, target: 34962 }), NORMAL: acc(new Float32Array(N), 'VEC3', { target: 34962 }), TEXCOORD_0: acc(new Float32Array(T), 'VEC2', { target: 34962 }) }, indices: acc(new Uint16Array(I), 'SCALAR', { target: 34963 }), material: m }] });
  J.nodes.push({ name, mesh: J.meshes.length - 1, translation: [x, y, z], ...more }); return J.nodes.length - 1; }
const top = J.scenes[0].nodes;
/* 幅 4 m・奥行 3 m・高さ 3.2 m。正面（受付の窓と段）は +Z */
top.push(box('Base', 4.4, 0.2, 3.4, 0, 0.1, 0, M.stone), box('Step', 2, 0.1, 0.8, 0, 0.05, 2.1, M.stone), box('Back', 4, 2.5, 0.12, 0, 1.45, -1.44, M.wood), box('Left', 0.12, 2.5, 3, -1.94, 1.45, 0, M.wood), box('Right', 0.12, 2.5, 3, 1.94, 1.45, 0, M.wood), box('FrontLow', 4, 0.9, 0.12, 0, 0.65, 1.44, M.wood), box('FrontTop', 4, 0.4, 0.12, 0, 2.5, 1.44, M.wood), box('Window', 3.8, 1.2, 0.03, 0, 1.7, 1.44, M.glass), box('Counter', 3.9, 0.06, 0.5, 0, 1.12, 1.6, M.stone), box('Roof', 4.8, 0.16, 4, 0, 2.8, 0.1, M.roof), box('Lamp', 3.2, 0.05, 0.2, 0, 2.66, 0.6, M.light), box('Post', 0.12, 1.1, 0.12, 0, 3.4, 0, M.post));
const spin = box('SpinSign', 1.1, 0.7, 0.14, 0, 4.3, 0, M.sign); top.push(spin);
top.push(box('COL_house', 4.4, 3, 3.4, 0, 1.5, 0, M.col), box('FLOOR_step', 2, 0.1, 0.8, 0, 0.05, 2.1, M.col));
const times = acc(new Float32Array([0, 1, 2, 3, 4]), 'SCALAR', { minmax: true }), rot = acc(new Float32Array([0, 1, 2, 3, 4].flatMap((k) => [0, Math.sin((k * Math.PI) / 4), 0, Math.cos((k * Math.PI) / 4)])), 'VEC4');
J.animations.push({ name: 'Spin', samplers: [{ input: times, output: rot, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: spin, path: 'rotation' } }] });

const bin = Buffer.concat([...chunks, Buffer.alloc((4 - (size % 4)) % 4)]); J.buffers = [{ byteLength: bin.length }];
let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(20); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + bin.length, 8); head.writeUInt32LE(js.length, 12); head.write('JSON', 16); const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.write('BIN\0', 4);
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'kiosk.glb'), Buffer.concat([head, js, bh, bin])); console.log('kiosk.glb', 28 + js.length + bin.length, 'bytes');
