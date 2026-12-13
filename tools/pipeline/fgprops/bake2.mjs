// v152: freegame3d (CC0) の街の小物（信号機・歩行者用信号・止まれの標識・郵便ポスト・自転車・駐輪ラック）をアプリ用に焼く。
//   node bake2.mjs <GLB のフォルダ> <出力先 data/fgp>
//   出力: street.json（部品: name / tex / 頂点の位置）・street.bin・st_<名前>.jpg（色 × AO。_s は半分の大きさ = スマホ用）
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
const [,, SRC, OUT] = process.argv;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);
const docs = {}; const doc = async f => docs[f] || (docs[f] = await io.read(SRC + '/' + f + '.glb'));

function gather(d, pred){
  const out = {};
  for(const n of d.getRoot().listNodes()){
    const me = n.getMesh(); if(!me || !pred(n.getName())) continue;
    const M = n.getWorldMatrix();
    for(const p of me.listPrimitives()){
      const mat = p.getMaterial().getName();
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), I = p.getIndices();
      const g = out[mat] || (out[mat] = { pos: [], nrm: [], uv: [], idx: [] });
      const base = g.pos.length / 3, e = [0,0,0], u = [0,0];
      for(let i = 0; i < P.getCount(); i++){
        P.getElement(i, e); const x = e[0], y = e[1], z = e[2];
        g.pos.push(M[0]*x + M[4]*y + M[8]*z + M[12], M[1]*x + M[5]*y + M[9]*z + M[13], M[2]*x + M[6]*y + M[10]*z + M[14]);
        N.getElement(i, e); let a = M[0]*e[0] + M[4]*e[1] + M[8]*e[2], b = M[1]*e[0] + M[5]*e[1] + M[9]*e[2], c = M[2]*e[0] + M[6]*e[1] + M[10]*e[2]; const l = Math.hypot(a, b, c) || 1;
        g.nrm.push(a / l, b / l, c / l);
        U.getElement(i, u); g.uv.push(u[0], u[1]);
      }
      for(let i = 0; i < I.getCount(); i++) g.idx.push(base + I.getScalar(i));
    }
  }
  return out;
}
function weld(g){
  const map = new Map(), o = { pos: [], nrm: [], uv: [], idx: [] }, rm = [];
  for(let i = 0; i < g.pos.length / 3; i++){
    const k = [g.pos[3*i], g.pos[3*i+1], g.pos[3*i+2]].map(v => Math.round(v * 2000)).join() + '|' + [g.nrm[3*i], g.nrm[3*i+1], g.nrm[3*i+2]].map(v => Math.round(v * 50)).join() + '|' + [g.uv[2*i], g.uv[2*i+1]].map(v => Math.round(v * 8192)).join();
    let j = map.get(k); if(j === undefined){ j = o.pos.length / 3; map.set(k, j); o.pos.push(g.pos[3*i], g.pos[3*i+1], g.pos[3*i+2]); o.nrm.push(g.nrm[3*i], g.nrm[3*i+1], g.nrm[3*i+2]); o.uv.push(g.uv[2*i], g.uv[2*i+1]); }
    rm[i] = j;
  }
  for(let t = 0; t < g.idx.length; t += 3){ const a = rm[g.idx[t]], b = rm[g.idx[t+1]], c = rm[g.idx[t+2]]; if(a !== b && b !== c && a !== c) o.idx.push(a, b, c); }
  return o;
}
function simplify(g, ratio, err){
  const P = new Float32Array(g.pos), I = new Uint32Array(g.idx), A = new Float32Array(g.uv.length / 2 * 5);
  for(let i = 0; i < g.uv.length / 2; i++){ A[5*i] = g.uv[2*i]; A[5*i+1] = g.uv[2*i+1]; A[5*i+2] = g.nrm[3*i] * 0.5; A[5*i+3] = g.nrm[3*i+1] * 0.5; A[5*i+4] = g.nrm[3*i+2] * 0.5; }
  const [J] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, 5, [1, 1, 0.5, 0.5, 0.5], null, Math.floor(I.length * ratio / 3) * 3, err, []);
  return { ...g, idx: Array.from(J) };
}
function sloppy(g, ratio, err){ const P = new Float32Array(g.pos), I = new Uint32Array(g.idx); const [J] = MeshoptSimplifier.simplifySloppy(I, P, 3, null, Math.floor(I.length * ratio / 3) * 3, err); return { ...g, idx: Array.from(J) }; }
function compact(g){ const used = new Map(), o = { pos: [], nrm: [], uv: [], idx: [] };
  for(const i of g.idx){ let j = used.get(i); if(j === undefined){ j = o.pos.length / 3; used.set(i, j); o.pos.push(g.pos[3*i], g.pos[3*i+1], g.pos[3*i+2]); o.nrm.push(g.nrm[3*i], g.nrm[3*i+1], g.nrm[3*i+2]); o.uv.push(g.uv[2*i], g.uv[2*i+1]); } o.idx.push(j); }
  return o; }
const parts = [], chunks = []; let off = 0; const texDone = new Map();
function put(name, tex, g){
  g = compact(g); const n = g.pos.length / 3; if(!n) return; if(n > 65535) throw new Error(name + ' too many verts ' + n);
  const P = Buffer.from(new Float32Array(g.pos).buffer);
  const N = new Int8Array(n * 4); for(let i = 0; i < n; i++){ N[4*i] = Math.round(g.nrm[3*i] * 127); N[4*i+1] = Math.round(g.nrm[3*i+1] * 127); N[4*i+2] = Math.round(g.nrm[3*i+2] * 127); }
  const U = new Uint16Array(n * 2); for(let i = 0; i < n * 2; i++) U[i] = Math.round(Math.min(1, Math.max(0, g.uv[i])) * 65535);
  const I = new Uint16Array(g.idx.length); I.set(g.idx);
  const rec = { name, tex, n, ni: g.idx.length };
  for(const [k, b] of [['pos', P], ['nrm', Buffer.from(N.buffer)], ['uv', Buffer.from(U.buffer)], ['idx', Buffer.from(I.buffer)]]){ rec[k] = off; chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if(pad){ chunks.push(Buffer.alloc(pad)); off += pad; } }
  parts.push(rec); console.log(name.padEnd(18), tex.padEnd(10), 'verts', n, 'tris', g.idx.length / 3);
}
async function tex(d, matName, name, maxSide){
  if(texDone.has(matName)) return texDone.get(matName);
  const m = d.getRoot().listMaterials().find(m => m.getName() === matName);
  const bt = m.getBaseColorTexture(), [w0, h0] = bt.getSize(), k = Math.min(1, maxSide / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
  const base = await sharp(Buffer.from(bt.getImage())).resize(w, h, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const ot = m.getOcclusionTexture();
  if(ot){ const ao = await sharp(Buffer.from(ot.getImage())).resize(w, h, { fit: 'fill' }).extractChannel(0).raw().toBuffer();
    for(let i = 0; i < w * h; i++){ const a = 0.45 + 0.55 * ao[i] / 255; for(let c = 0; c < 3; c++) base[3*i+c] = Math.round(base[3*i+c] * a); } }
  await sharp(base, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 85, mozjpeg: true }).toFile(OUT + '/st_' + name + '.jpg');
  await sharp(base, { raw: { width: w, height: h, channels: 3 } }).resize(Math.round(w / 2), Math.round(h / 2)).jpeg({ quality: 85, mozjpeg: true }).toFile(OUT + '/st_' + name + '_s.jpg');
  texDone.set(matName, name); return name;
}
// 1 つの組: GLB・部品の選び方・ずらし・材質ごとの絵の名前 → 部品 <name>_<絵>（細かい形）と <name>_<絵>_lo（軽い形）
async function group(name, file, pred, shift, texNames, o = {}){
  const d = await doc(file), G = gather(d, pred);
  for(const mat of Object.keys(G)){
    const tn = texNames[mat]; if(!tn){ console.log('  (skip material', mat + ')'); continue; }
    const t = await tex(d, mat, tn, o.tex || 1024);
    const g = G[mat]; for(let i = 0; i < g.pos.length; i += 3){ g.pos[i] += shift[0]; g.pos[i+1] += shift[1]; g.pos[i+2] += shift[2]; }
    let w = weld(g); if(o.hi) w = simplify(w, o.hi, o.hiErr || 0.004);
    put(name + '_' + t, t, w);
    if(o.lo) put(name + '_' + t + '_lo', t, o.sloppy ? sloppy(w, o.lo, o.loErr || 0.03) : simplify(w, o.lo, o.loErr || 0.03));
  }
}
fs.mkdirSync(OUT, { recursive: true });
const SIG = 'tokyo-vehicle-signal-kit', VS = { MAT_VSig_VP: 'sigp', MAT_VSig_VH: 'sigh' };
await group('sigpole', SIG, s => /^VP_/.test(s) || s === 'VA_RootSleeve' || s === 'VA_TieBand', [0, 0, 0], VS, { lo: 0.25 });
await group('sigarm', SIG, s => /^VA_/.test(s) && s !== 'VA_RootSleeve' && s !== 'VA_TieBand', [0, 0, 0], VS, { lo: 0.3 });
await group('sighead', SIG, s => /^VH_/.test(s) && !/Lens/.test(s), [-3.3, 0, 0], VS, { lo: 0.3 });
const PED = 'japan-pedestrian-signal-kit';
await group('ped', PED, s => /^PP/.test(s) && !/Figure|AnchorNut/.test(s), [3.0, 0, 0], { MAT_PedSignal_PP: 'ped' }, { lo: 0.3 });
await group('pedstop', PED, s => s === 'PPH_FigureStop', [3.0, 0, 0], { MAT_PedSignal_PP_Emissive: 'ped', MAT_PedSignal_PP: 'ped' });
await group('pedwalk', PED, s => s === 'PPH_FigureWalk', [3.0, 0, 0], { MAT_PedSignal_PP_Emissive: 'ped', MAT_PedSignal_PP: 'ped' });
await group('post', 'town-street-post-box-kit', s => /^PBS_/.test(s), [0, 0, 0], { 'MAT_PostBox_square-two-slot': 'post' });
const SGN = 'japan-road-sign-kit';
await group('stoppole', SGN, s => /^Sign(Pole|Foot|Band_|Bolt_)/.test(s), [3.6, 0, 0], { MAT_RoadSign_Post: 'signpost' }, { tex: 512, hi: 0.2 });
await group('stop', SGN, s => /^Sign(Board1|Face1|Rail1_)/.test(s), [0.9, 0, 0], { MAT_RoadSign_Triangle: 'stop', MAT_RoadSign_Post: 'signpost' }, { tex: 1024 });
const BK = 'town-parked-bicycle-kit';
for(const [v, mat, sh] of [['B', 'MAT_Bike_base', [0, 0, 0]], ['K', 'MAT_Bike_child-seat', [-0.9, 0, 2.3]], ['R', 'MAT_Bike_rear-basket', [-1.8, 0, 4.6]], ['P', 'MAT_Bike_in-rack', [-2.95, 0, 6.37]]])
  await group('bike' + v, BK, s => s.startsWith('MC' + v + '_') && !/Ferrules|CableClips|BrakePads|FenderBrackets/.test(s), sh, { [mat]: 'bike' + v }, { hi: 0.4, lo: 0.07, sloppy: true, loErr: 0.05 });
await group('rack', 'japan-bicycle-parking-rack-kit', s => /^Rack/.test(s) && !/Anchor/.test(s), [0, 0, 0], { MAT_BicycleRack_Rack: 'rack' }, { tex: 512, hi: 0.2 });
fs.writeFileSync(OUT + '/street.bin', Buffer.concat(chunks));
fs.writeFileSync(OUT + '/street.json', JSON.stringify({ license: 'CC0-1.0 (3d.freegameui.net)', src: [SIG, PED, 'town-street-post-box-kit', SGN, BK, 'japan-bicycle-parking-rack-kit'].map(s => 'model/' + s), parts }));
console.log('bin', off);
