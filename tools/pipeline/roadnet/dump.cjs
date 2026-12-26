// road / mark の三角形を (x,y,z) Float32 と材質で書き出す（clear.json 適用後。高さは GroundDrape 後）
const fs=require('fs'),zlib=require('zlib'),R='/home/claude/okayama-sim/',D=f=>R+'data/'+f;
const s=fs.readFileSync(R+'tools/app/app.js','utf8'); const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<=i)throw Error(a);return s.slice(i,j)};
const sc=JSON.parse(fs.readFileSync(D('scene.json'))),bridges=JSON.parse(fs.readFileSync(D('bridges.json'))),clr=JSON.parse(fs.readFileSync(D('clear.json'))).chunks,jrj=JSON.parse(fs.readFileSync(D('jr.json'))),tunnels=JSON.parse(fs.readFileSync(D('tunnels_v.json')));
const ab=(f,b64=true)=>{const b=zlib.inflateSync(b64?Buffer.from(fs.readFileSync(D(f),'utf8').trim(),'base64'):fs.readFileSync(D(f)));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}; const packed=f=>ab(f,!f.endsWith('.bin'));
const mats={}; const nm=[]; const id=m=>{ if(!(m in mats)){mats[m]=nm.length;nm.push(m);} return mats[m]; };
const V=[],M=[],C=[]; let n=0;
for(const [fk,fl] of Object.entries(sc.files)){ if(!fk.startsWith('road@'))continue; const buf=packed(fl.file);
 for(const c of sc.chunks){ if(c.file!==fk||(c.layer!=='road'&&c.layer!=='mark'))continue; const q=new Int16Array(buf,c.pos,c.count*3).slice(); for(const k of clr[fk+':'+c.pos]||[]){const b=k*9;if(b+8<q.length)for(let i=3;i<9;i++)q[b+i]=q[b+i%3];}
  const col=c.col!==undefined?new Uint8Array(buf,c.col,c.count*4):null; const a=new Float32Array(c.count*3), m=new Uint8Array(c.count/3), cc=new Uint8Array(c.count);
  for(let i=0;i<a.length;i+=3){a[i]=c.origin[0]+q[i]*c.scale;a[i+1]=c.origin[1]+q[i+1]*c.scale;a[i+2]=c.origin[2]+q[i+2]*c.scale;}
  for(let t=0;t<c.count/3;t++){ m[t]=id(c.layer+'/'+c.mat); if(col){cc[t*3]=col[t*12];cc[t*3+1]=col[t*12+1];cc[t*3+2]=col[t*12+2];} }
  V.push(Buffer.from(a.buffer)); M.push(Buffer.from(m.buffer)); C.push(Buffer.from(cc.buffer)); n+=c.count/3; } }
fs.writeFileSync('tri.f32',Buffer.concat(V)); fs.writeFileSync('tri.mat',Buffer.concat(M)); fs.writeFileSync('tri.col',Buffer.concat(C)); fs.writeFileSync('tri.json',JSON.stringify(nm)); console.log(n,nm);
