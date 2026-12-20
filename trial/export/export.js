// 今のブラウザ版（徒歩・岡山駅前）を開き、見えている形を GLB に書き出す（1 つずつ取り出してファイルに書くので、メモリをあまり使わない）
// CHROME=実行ファイル OUT=出力先 URL=ページ R=半径(m) FR=0 で画面外も
const {chromium:pw}=require('playwright-core'); const fs=require('fs'), path=require('path'), zlib=require('zlib');
const CRC=(()=>{const t=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c;}return b=>{let c=-1;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return (c^-1)>>>0;};})();
function png(w,h,rgba,alpha,flip){ const ch=alpha?4:3, row=w*ch+1, raw=Buffer.alloc(row*h); for(let y=0;y<h;y++){ const sy=flip?h-1-y:y; raw[y*row]=0; for(let x=0;x<w;x++){ const s=(sy*w+x)*4, d=y*row+1+x*ch; raw[d]=rgba[s]; raw[d+1]=rgba[s+1]; raw[d+2]=rgba[s+2]; if(alpha) raw[d+3]=rgba[s+3]; } }
 const chunk=(type,data)=>{ const l=Buffer.alloc(4); l.writeUInt32BE(data.length); const td=Buffer.concat([Buffer.from(type),data]); const c=Buffer.alloc(4); c.writeUInt32BE(CRC(td)); return Buffer.concat([l,td,c]); };
 const ih=Buffer.alloc(13); ih.writeUInt32BE(w,0); ih.writeUInt32BE(h,4); ih[8]=8; ih[9]=alpha?6:2; ih[10]=0; ih[11]=0; ih[12]=0;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:6})),chunk('IEND',Buffer.alloc(0))]); }
const OUT=process.env.OUT||'out';
if(require.main===module) (async()=>{ fs.mkdirSync(OUT,{recursive:true});
 const b=await pw.launch({executablePath:process.env.CHROME, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:{width:1440,height:825}}); p.setDefaultTimeout(3600000);
 const t0=Date.now(); await p.goto(process.env.URL||'http://localhost:8811/play.html?m=walk&lite=0&keepgeo=1');
 await p.waitForFunction(()=>window.__playReady===true,null,{polling:2000});
 console.log('ready',(Date.now()-t0)/1000); await new Promise(r=>setTimeout(r,25000));
 await p.screenshot({path:path.join(OUT,'game_view.jpg'),quality:80});
 await run(p, OUT);
 await b.close(); })().catch(e=>{ console.error('ERR',e.message); process.exit(1); });

async function run(p, OUT){
 await p.addScriptTag({content:fs.readFileSync(path.join(__dirname,'exportpage.js'),'utf8')});
 const info=await p.evaluate(([r,f])=>__prep(r,f), [Number(process.env.R||2000), process.env.FR!=='0']);
 // ゲームを止めてメモリと CPU を空ける
 await p.evaluate(()=>{ window.requestAnimationFrame=()=>0; }); await new Promise(r=>setTimeout(r,15000));
 console.log('meshes',info.n,'materials',info.mats.length,'images',info.nImg);
 const binPath=path.join(OUT,'bin.tmp'); const fd=fs.openSync(binPath,'w'); let off=0;
 const J={asset:{version:'2.0',generator:'okayama-sim trial exporter'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],materials:[],textures:[],images:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],buffers:[{byteLength:0}],extensionsUsed:[]};
 function put(buf, target){ const pad=(4-off%4)%4; if(pad){ fs.writeSync(fd,Buffer.alloc(pad)); off+=pad; } fs.writeSync(fd,buf); const bv={buffer:0,byteOffset:off,byteLength:buf.length}; if(target) bv.target=target; off+=buf.length; J.bufferViews.push(bv); return J.bufferViews.length-1; }
 for(let i=0;i<info.nImg;i++){ const im=await p.evaluate(i=>__img(i),i); const bv=put(png(im.w,im.h,Buffer.from(im.data,'base64'),im.alpha,im.flipY)); J.images.push({bufferView:bv,mimeType:'image/png'}); J.textures.push({sampler:0,source:i}); if(i%40===0) console.log('img',i,'/',info.nImg); }
 let unlit=false;
 for(const m of info.mats){ const d={pbrMetallicRoughness:{baseColorFactor:m.color.map(x=>Math.max(0,Math.min(1,x))),metallicFactor:Math.min(1,m.metal),roughnessFactor:Math.min(1,m.rough)},doubleSided:m.double};
   if(m.img>=0) d.pbrMetallicRoughness.baseColorTexture={index:m.img};
   if(m.blend) d.alphaMode='BLEND'; else if(m.alphaTest>0){ d.alphaMode='MASK'; d.alphaCutoff=m.alphaTest; }
   if(m.emissive && (m.emissive[0]+m.emissive[1]+m.emissive[2])>0) d.emissiveFactor=m.emissive.map(x=>Math.min(1,x));
   if(m.unlit){ d.extensions={KHR_materials_unlit:{}}; unlit=true; }
   J.materials.push(d); }
 if(unlit) J.extensionsUsed.push('KHR_materials_unlit');
 let tris=0, verts=0;
 for(let i=0;i<info.n;i++){ const m=await p.evaluate(i=>__mesh(i),i); if(!m) continue;
   const attrs={};
   const acc=(b64,comp,type,count,extra)=>{ const bv=put(Buffer.from(b64,'base64'),34962); J.accessors.push({bufferView:bv,componentType:comp,count,type,...extra}); return J.accessors.length-1; };
   attrs.POSITION=acc(m.pos,5126,'VEC3',m.vc,{min:m.mn,max:m.mx}); attrs.NORMAL=acc(m.nor,5126,'VEC3',m.vc);
   if(m.uv) attrs.TEXCOORD_0=acc(m.uv,5126,'VEC2',m.vc); if(m.col) attrs.COLOR_0=acc(m.col,5121,'VEC4',m.vc,{normalized:true});
   const ibv=put(Buffer.from(m.idx,'base64'),34963); J.accessors.push({bufferView:ibv,componentType:m.i32?5125:5123,count:m.ic,type:'SCALAR'});
   J.meshes.push({primitives:[{attributes:attrs,indices:J.accessors.length-1,material:m.mat,mode:4}]}); J.nodes.push({name:m.name+'_'+i,mesh:J.meshes.length-1}); J.scenes[0].nodes.push(J.nodes.length-1);
   tris+=m.ic/3; verts+=m.vc; if(i%200===0) console.log('mesh',i,'/',info.n,'MB',Math.round(off/1e6)); }
 fs.closeSync(fd); J.buffers[0].byteLength=off; if(!J.extensionsUsed.length) delete J.extensionsUsed;
 let js=Buffer.from(JSON.stringify(J)); const jp=(4-js.length%4)%4; js=Buffer.concat([js,Buffer.alloc(jp,0x20)]); const bp=(4-off%4)%4; const binLen=off+bp;
 const total=12+8+js.length+8+binLen; const out=fs.openSync(path.join(OUT,'okayama_eki.glb'),'w'); const h=Buffer.alloc(12); h.writeUInt32LE(0x46546C67,0); h.writeUInt32LE(2,4); h.writeUInt32LE(total,8); fs.writeSync(out,h);
 const ch=Buffer.alloc(8); ch.writeUInt32LE(js.length,0); ch.writeUInt32LE(0x4E4F534A,4); fs.writeSync(out,ch); fs.writeSync(out,js);
 const cb=Buffer.alloc(8); cb.writeUInt32LE(binLen,0); cb.writeUInt32LE(0x004E4942,4); fs.writeSync(out,cb);
 const rs=fs.openSync(binPath,'r'); const buf=Buffer.alloc(16*1024*1024); let n; while((n=fs.readSync(rs,buf,0,buf.length,null))>0) fs.writeSync(out,buf,0,n); fs.closeSync(rs); if(bp) fs.writeSync(out,Buffer.alloc(bp)); fs.closeSync(out); fs.unlinkSync(binPath);
 const sinfo={...info, mats:info.mats.length, tris:Math.round(tris), verts, bytes:total}; fs.writeFileSync(path.join(OUT,'scene_info.json'),JSON.stringify(sinfo,null,1));
 console.log('written',total,'tris',Math.round(tris));
}
module.exports={run};
