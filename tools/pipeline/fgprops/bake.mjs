// freegame3d (CC0) の GLB を、アプリ用の小さな形（data/fgp/）に焼く: 部品をまとめ、AO を色に掛け、テクスチャを縮めて JPEG に
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
const [,, SRC_V, SRC_P, OUT] = process.argv;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);

function gather(doc, pred){   // 世界座標の三角形の並び（位置・法線・UV）を部品の材質ごとに
  const out = {};
  for(const n of doc.getRoot().listNodes()){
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
function merge(list){ const g = { pos: [], nrm: [], uv: [], idx: [], fl: [] }; for(const s of list){ const b = g.pos.length / 3; g.pos.push(...s.pos); g.nrm.push(...s.nrm); g.uv.push(...s.uv); for(let i = 0; i < s.pos.length / 3; i++) g.fl.push(s.ad ? 1 : (s.fl ? s.fl[i] : 0)); for(const i of s.idx) g.idx.push(b + i); } return g; }
function xform(g, f){ for(let i = 0; i < g.pos.length; i += 3){ const r = f(g.pos[i], g.pos[i+1], g.pos[i+2]); g.pos[i] = r[0]; g.pos[i+1] = r[1]; g.pos[i+2] = r[2]; } return g; }
function weld(g){   // 同じ頂点（位置・法線・UV）をまとめる
  const map = new Map(), o = { pos: [], nrm: [], uv: [], idx: [], fl: [] }, rm = [];
  for(let i = 0; i < g.pos.length / 3; i++){
    const k = [g.pos[3*i], g.pos[3*i+1], g.pos[3*i+2]].map(v => Math.round(v * 2000)).join() + '|' + [g.nrm[3*i], g.nrm[3*i+1], g.nrm[3*i+2]].map(v => Math.round(v * 50)).join() + '|' + [g.uv[2*i], g.uv[2*i+1]].map(v => Math.round(v * 8192)).join() + '|' + (g.fl ? g.fl[i] : 0);
    let j = map.get(k); if(j === undefined){ j = o.pos.length / 3; map.set(k, j); o.pos.push(g.pos[3*i], g.pos[3*i+1], g.pos[3*i+2]); o.nrm.push(g.nrm[3*i], g.nrm[3*i+1], g.nrm[3*i+2]); o.uv.push(g.uv[2*i], g.uv[2*i+1]); o.fl.push(g.fl ? g.fl[i] : 0); }
    rm[i] = j;
  }
  o.idx = g.idx.map(i => rm[i]).filter((_, t, a) => true);
  // 潰れた三角形を除く
  const I = []; for(let t = 0; t < o.idx.length; t += 3){ const a = o.idx[t], b = o.idx[t+1], c = o.idx[t+2]; if(a !== b && b !== c && a !== c) I.push(a, b, c); } o.idx = I;
  return o;
}
function simplify(g, ratio, err){   // 位置と UV を保って三角形を減らす
  const P = new Float32Array(g.pos), I = new Uint32Array(g.idx), A = new Float32Array(g.uv.length / 2 * 5);
  for(let i = 0; i < g.uv.length / 2; i++){ A[5*i] = g.uv[2*i]; A[5*i+1] = g.uv[2*i+1]; A[5*i+2] = g.nrm[3*i] * 0.5; A[5*i+3] = g.nrm[3*i+1] * 0.5; A[5*i+4] = g.nrm[3*i+2] * 0.5; }
  const target = Math.floor(I.length * ratio / 3) * 3;
  const [J] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, 5, [1, 1, 0.5, 0.5, 0.5], null, target, err, []);
  return { ...g, idx: Array.from(J) };
}
function sloppy(g, ratio, err){ const P = new Float32Array(g.pos), I = new Uint32Array(g.idx); const [J] = MeshoptSimplifier.simplifySloppy(I, P, 3, null, Math.floor(I.length * ratio / 3) * 3, err); return { ...g, idx: Array.from(J) }; }
function compact(g){ const used = new Map(), o = { pos: [], nrm: [], uv: [], idx: [], fl: [] };
  for(const i of g.idx){ let j = used.get(i); if(j === undefined){ j = o.pos.length / 3; used.set(i, j); o.pos.push(g.pos[3*i], g.pos[3*i+1], g.pos[3*i+2]); o.nrm.push(g.nrm[3*i], g.nrm[3*i+1], g.nrm[3*i+2]); o.uv.push(g.uv[2*i], g.uv[2*i+1]); o.fl.push(g.fl ? g.fl[i] : 0); } o.idx.push(j); }
  return o; }
const tris = g => g.idx.length / 3;

// ---- バイナリ: 位置 f32 / 法線 i8x4 / UV u16（0..1）/ 索引 u16 ----
const parts = [], chunks = []; let off = 0;
function put(name, g){
  g = compact(g); const n = g.pos.length / 3;
  if(n > 65535) throw new Error(name + ' too many verts');
  const P = Buffer.from(new Float32Array(g.pos).buffer);
  const N = new Int8Array(n * 4); for(let i = 0; i < n; i++){ N[4*i] = Math.round(g.nrm[3*i] * 127); N[4*i+1] = Math.round(g.nrm[3*i+1] * 127); N[4*i+2] = Math.round(g.nrm[3*i+2] * 127); N[4*i+3] = g.fl[i] ? 127 : 0; }
  const U = new Uint16Array(n * 2); for(let i = 0; i < n * 2; i++) U[i] = Math.round(Math.min(1, Math.max(0, g.uv[i])) * 65535);
  const I = new Uint16Array(g.idx.length); I.set(g.idx);
  const rec = { name, n, ni: g.idx.length };
  for(const [k, b] of [['pos', P], ['nrm', Buffer.from(N.buffer)], ['uv', Buffer.from(U.buffer)], ['idx', Buffer.from(I.buffer)]]){ rec[k] = off; chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if(pad){ chunks.push(Buffer.alloc(pad)); off += pad; } }
  parts.push(rec); console.log(name, 'verts', n, 'tris', g.idx.length / 3);
}

// ===== 自動販売機: 白（VMW）の形を基に、3 色の絵は 1 枚の 2048 の中の 4 区画（白・赤・青・広告）=====
const dv = await io.read(SRC_V);
const DISP = /^VMW_(DisplayChamber|Shelves)$/;
const W = gather(dv, s => s.startsWith('VMW_') && !DISP.test(s) && !/_(Glass|Anchors|Feet|PocketFlap)$/.test(s));
const WD = gather(dv, s => DISP.test(s));
const cx = -1.25, cz = 0.0;   // 白の機械の中心（x -1.77..-0.73）。前面は +z
const body = W['MAT_VM_vending-machine-white'], lit = merge([W['MAT_VM_vending-machine-white_Lit'], WD['MAT_VM_vending-machine-white']]), ad = W['MAT_VM_Artwork_beverage-ad'];
ad.ad = true;
const quad = (g, qx, qy) => { for(let i = 0; i < g.uv.length; i += 2){ g.uv[i] = g.uv[i] * 0.5 + qx * 0.5; g.uv[i+1] = g.uv[i+1] * 0.5 + qy * 0.5; } return g; };
const ctr = g => xform(g, (x, y, z) => [x - cx, y, z - cz]);
// 区画: 白 (0,0) / 赤 (1,0) / 青 (0,1) / 広告 (1,1)。色違いは 1 体ごとの UV のずらし（アプリ側）で選ぶ。広告の面は全色共通
quad(body, 0, 0); quad(lit, 0, 0); quad(ad, 1, 1);
// 広告の面は「ずらし」を受けないよう印を付ける: UV を 0.5 以上の区画に置くので、アプリでは u>=0.5&&v>=0.5 をずらさない
const vBody = weld(ctr(merge([body, ad]))), vLit = weld(ctr(merge([lit])));
put('vend_hi', vBody); put('vend_lit_hi', vLit);
const WL = gather(dv, s => /^VMW_(Body|TopCap|DoorPanel|DoorFrame|Valance|AdPanel|OperatingPanel|PocketCavity|Base|KickVent)$/.test(s));
const lb = quad(WL['MAT_VM_vending-machine-white'], 0, 0), la = quad(WL['MAT_VM_Artwork_beverage-ad'], 1, 1); la.ad = true;
put('vend_lo', simplify(weld(ctr(merge([lb, la]))), 0.5, 0.01)); put('vend_lit_lo', vLit);

// ===== 電柱 =====
const dp = await io.read(SRC_P);
const PG = gather(dp, s => !/Bolt/.test(s))['MAT_UtilityPole_Pole'];
const pole = weld(PG);
put('pole_hi', pole);
{ // 遠くの電柱: 8 角の柱（少し細る）と腕金 2 本だけ。色はコンクリートの面の平均の UV 1 点
  const M = gather(dp, s => s === 'UtilityPole_Main')['MAT_UtilityPole_Pole']; let su = 0, sv = 0; for(let i = 0; i < M.uv.length; i += 2){ su += M.uv[i]; sv += M.uv[i+1]; } const U0 = [su / (M.uv.length / 2), sv / (M.uv.length / 2)];
  const A = gather(dp, s => s === 'UtilityPole_Arm1')['MAT_UtilityPole_Pole']; let au = 0, av = 0; for(let i = 0; i < A.uv.length; i += 2){ au += A.uv[i]; av += A.uv[i+1]; } const U1 = [au / (A.uv.length / 2), av / (A.uv.length / 2)];
  const g = { pos: [], nrm: [], uv: [], idx: [] }, K = 8;
  const vtx = (x, y, z, nx, ny, nz, uv) => { g.pos.push(x, y, z); g.nrm.push(nx, ny, nz); g.uv.push(uv[0], uv[1]); return g.pos.length / 3 - 1; };
  for(let k = 0; k < K; k++){ const a0 = 2 * Math.PI * k / K, a1 = 2 * Math.PI * (k + 1) / K, am = (a0 + a1) / 2;
    const p = [vtx(0.2 * Math.cos(a0), 0, 0.2 * Math.sin(a0), Math.cos(am), 0, Math.sin(am), U0), vtx(0.2 * Math.cos(a1), 0, 0.2 * Math.sin(a1), Math.cos(am), 0, Math.sin(am), U0),
               vtx(0.14 * Math.cos(a1), 10, 0.14 * Math.sin(a1), Math.cos(am), 0, Math.sin(am), U0), vtx(0.14 * Math.cos(a0), 10, 0.14 * Math.sin(a0), Math.cos(am), 0, Math.sin(am), U0)];
    g.idx.push(p[0], p[2], p[1], p[0], p[3], p[2]); }
  for(const y of [7.58, 8.75]) for(const [nx, ny, nz, quadP] of [[0, 1, 0, [[-1.25, y + 0.08, -0.09], [1.25, y + 0.08, -0.09], [1.25, y + 0.08, 0.09], [-1.25, y + 0.08, 0.09]]], [0, 0, 1, [[-1.25, y - 0.08, 0.09], [1.25, y - 0.08, 0.09], [1.25, y + 0.08, 0.09], [-1.25, y + 0.08, 0.09]]], [0, 0, -1, [[1.25, y - 0.08, -0.09], [-1.25, y - 0.08, -0.09], [-1.25, y + 0.08, -0.09], [1.25, y + 0.08, -0.09]]]]){
    const p = quadP.map(q => vtx(q[0], q[1], q[2], nx, ny, nz, U1)); g.idx.push(p[0], p[2], p[1], p[0], p[3], p[2]); }
  put('pole_lo', g); }

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(OUT + '/props.bin', Buffer.concat(chunks));

// ===== テクスチャ: 色 × AO（ORM の R）→ 縮めて JPEG =====
async function texOf(doc, matName){ const m = doc.getRoot().listMaterials().find(m => m.getName() === matName); return { base: Buffer.from(m.getBaseColorTexture().getImage()), orm: m.getOcclusionTexture() ? Buffer.from(m.getOcclusionTexture().getImage()) : null }; }
async function baked(t, size){
  const base = await sharp(t.base).resize(size, size, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  if(!t.orm) return base;
  const ao = await sharp(t.orm).resize(size, size, { fit: 'fill' }).extractChannel(0).raw().toBuffer();
  for(let i = 0; i < size * size; i++){ const a = 0.35 + 0.65 * ao[i] / 255; for(let c = 0; c < 3; c++) base[3*i+c] = Math.round(base[3*i+c] * a); }
  return base;
}
const S = 1024, atlas = Buffer.alloc(S * 2 * S * 2 * 3);
const blit = (src, qx, qy) => { for(let y = 0; y < S; y++) src.copy(atlas, ((y + (1 - qy) * S) * 2 * S + qx * S) * 3, y * S * 3, (y + 1) * S * 3); };
// glTF の UV の v は画像の上から。区画 qy=0 は画像の上半分
const blitTop = (src, qx, qy) => { for(let y = 0; y < S; y++) src.copy(atlas, ((y + qy * S) * 2 * S + qx * S) * 3, y * S * 3, (y + 1) * S * 3); };
blitTop(await baked(await texOf(dv, 'MAT_VM_vending-machine-white'), S), 0, 0);
blitTop(await baked(await texOf(dv, 'MAT_VM_vending-machine-red'), S), 1, 0);
blitTop(await baked(await texOf(dv, 'MAT_VM_vending-machine-blue'), S), 0, 1);
blitTop(await sharp((await texOf(dv, 'MAT_VM_Artwork_beverage-ad')).base).resize(S, S, { fit: 'fill' }).removeAlpha().raw().toBuffer(), 1, 1);
await sharp(atlas, { raw: { width: 2 * S, height: 2 * S, channels: 3 } }).jpeg({ quality: 84, mozjpeg: true }).toFile(OUT + '/vend.jpg');
await sharp(atlas, { raw: { width: 2 * S, height: 2 * S, channels: 3 } }).resize(S, S).jpeg({ quality: 84, mozjpeg: true }).toFile(OUT + '/vend_s.jpg');
const pt = await baked(await texOf(dp, 'MAT_UtilityPole_Pole'), 1024);
await sharp(pt, { raw: { width: 1024, height: 1024, channels: 3 } }).jpeg({ quality: 84, mozjpeg: true }).toFile(OUT + '/pole.jpg');
await sharp(pt, { raw: { width: 1024, height: 1024, channels: 3 } }).resize(512, 512).jpeg({ quality: 84, mozjpeg: true }).toFile(OUT + '/pole_s.jpg');
fs.writeFileSync(OUT + '/props.json', JSON.stringify({ src: { vend: 'model/town-vending-machine', pole: 'model/japan-town-utility-pole-kit-astra-v001' }, license: 'CC0-1.0 (3d.freegameui.net)', parts }, null, 0));
console.log('bin', off);
