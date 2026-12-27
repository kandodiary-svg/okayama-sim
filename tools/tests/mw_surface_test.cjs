// Run from repository root: node tools/tests/mw_surface_test.cjs
// Tests real packed height/road/IC data and actual MW code without rendering or changing the live site.
const fs=require('fs'),vm=require('vm'),zlib=require('zlib');
const meta=JSON.parse(fs.readFileSync('data/scene.json'));
const ab=x=>x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength);
const read=f=>ab(zlib.inflateSync(Buffer.from(fs.readFileSync('data/geo_'+f+'.txt','utf8'),'base64')));
const app=fs.readFileSync(process.argv[2]||'tools/app/app.js','utf8');
eval(app.slice(app.indexOf('function gradDecode('),app.indexOf('/* v30: 電線の線分')));
const gm=meta.ground, G=meta.drive, gbuf=gradDecode(read('ground'),gm.nx,gm.nz), GH=new Int16Array(gbuf,0,gm.nx*gm.nz);
let b=gresDecode(read('drive'),G.nx,G.nz,GH,gm.nx,gm.nz), n=G.nx*G.nz;G.H=new Int16Array(b,0,n);G.K=new Uint8Array(b,2*n,n);G.B=new Uint8Array(b,3*n,G.brow*G.bnz);let o=n*3+G.brow*G.bnz,c=G.up; G.UM=new Map(); const ui=new Int32Array(b.slice(o,o+4*c)); G.UH=new Int16Array(b.slice(o+4*c,o+6*c));G.UK=new Uint8Array(b.slice(o+6*c,o+7*c));for(let i=0;i<c;i++)G.UM.set(ui[i],i);
const inG=(x,z)=>x>=G.x0&&z>=G.z0&&x<G.x0+G.nx*2&&z<G.z0+G.nz*2,
hk=(k, yr)=>{let h=G.H[k],u=G.UM.get(k);return u!==undefined&&Math.abs(yr*100-G.UH[u])<Math.abs(yr*100-h)?G.UH[u]:h;},
gridH=(x,z,yr)=>{if(!inG(x,z))return NaN;let fx=(x-G.x0)/2-.5,fz=(z-G.z0)/2-.5,i=Math.max(0,Math.min(G.nx-2,Math.floor(fx))),j=Math.max(0,Math.min(G.nz-2,Math.floor(fz)));let tx=Math.max(0,Math.min(1,fx-i)),tz=Math.max(0,Math.min(1,fz-j)),k=j*G.nx+i;return ((hk(k,yr)*(1-tx)+hk(k+1,yr)*tx)*(1-tz)+(hk(k+G.nx,yr)*(1-tx)+hk(k+G.nx+1,yr)*tx)*tz)/100;};
const om=JSON.parse(fs.readFileSync('data/outer.json')), A=new Int16Array(ab(fs.readFileSync('data/outer_h.bin'))), idx=new Map(om.tiles.map(t=>[t.kind==='FF'?'F'+t.i+'_'+t.j:'W'+t.i+'_'+t.j,t]));
const h=(x,z)=>{if(inG(x,z)){ let fx=(x-gm.x0)/gm.step,fz=(z-gm.z0)/gm.step,i=Math.max(0,Math.min(gm.nx-2,Math.floor(fx))),j=Math.max(0,Math.min(gm.nz-2,Math.floor(fz))),tx=fx-i,tz=fz-j,k=j*gm.nx+i;return ((GH[k]*(1-tx)+GH[k+1]*tx)*(1-tz)+(GH[k+gm.nx]*(1-tx)+GH[k+gm.nx+1]*tx)*tz)/100;}let F=om.far, C=om.cell,t=x>=F[0]&&x<F[2]&&z>=F[1]&&z<F[3]?idx.get('F'+Math.floor((x-F[0])/C)+'_'+Math.floor((z-F[1])/C)):idx.get('W'+Math.floor(x/C)+'_'+Math.floor(z/C));if(!t)return NaN;let N=t.nh,n=N-1,fx=(x-t.x0)/t.s*n,fz=(z-t.z0)/t.s*n,i=Math.max(0,Math.min(n-1,Math.floor(fx))),j=Math.max(0,Math.min(n-1,Math.floor(fz))),tx=fx-i,tz=fz-j,k=t.k+j*N+i;return ((A[k]*(1-tx)+A[k+1]*tx)*(1-tz)+(A[k+N]*(1-tx)+A[k+N+1]*tx)*tz)/10};
function inPoly(poly,x,z){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let a=poly[i],b=poly[j];if(((a[1]>z)!=(b[1]>z))&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
const ctx={console,performance,Math,setTimeout,Car:{G,inG,gridH},Outer:{h,ready:true},GroundSurf:{H:true,at:h},Heli:{farH:()=>NaN}, JR:{ready:true,lines:[]},JX:{ready:true,BR:new Map()}, LITE_LV:0,PMODE:'car', getJSON:async p=>JSON.parse(fs.readFileSync(p)),withRetry:async p=>p(),fetchOK:async p=>({arrayBuffer:async()=>ab(fs.readFileSync(p))}), THREE:{BoxGeometry:class{translate(){}},DataTexture:class{constructor(a,w,h){this.image={data:a,width:w,height:h}}}},MWMASK:{b:{set(){}}},MATS:{}, scene:{remove(){}},inPoly, MWMASK_KINDS:new Set(), mwMaskPatch(){}};
let code=app.slice(app.indexOf('const MW = (() => {'),app.indexOf('/* ---------------- 山陽道の交通（v37）'));
code=code.replace('return { init, tick, info,','return { _test:{cityFit,gradeSep,trimTunnels,mergeBlend,buildIndex,conEnds,findFreeEnds}, init, tick, info,');
vm.createContext(ctx); vm.runInContext(code+'\nglobalThis.MW=MW;',ctx);
(async()=>{
 const assert=require('node:assert/strict');await ctx.MW.init(); const MW=ctx.MW, cs=MW.chains;MW._test.trimTunnels();
 assert.equal(cs.reduce((sum,c)=>sum+c.n,0),MW.man.total);
 assert.equal(cs.length,MW.man.chains.length);
 let max=0,over10=0;for(const c of cs)for(let i=1;i<c.n;i++){const d=Math.abs(c.Y[i]-c.Y[i-1])/Math.max(.05,Math.hypot(c.X[i]-c.X[i-1],c.Z[i]-c.Z[i-1]));max=Math.max(max,d);if(d>.1)over10++;}
 assert.equal(over10,0,"No 10%+ grade introduced by city/lot profile merges");
 const ends=[11,41,43].map(id=>{const c=cs[id],e=id===43?0:c.n-1, y=c.Y[e], g=gridH(c.X[e],c.Z[e],y);assert.ok(Math.abs(y-g)<1.0,"Okayama IC return approaches must meet local road within 1m");return {id,y,grid:g,delta:y-g};});
 // Explicit bridge-marked main roads must be ABOVE their crossing ramps at Okayama IC.
 const clearance=[];
 for(const [a,i,b,j] of [[0,11824,14,35],[0,11825,11,104],[89,12252,11,106],[89,12253,14,33]]){
   const U=cs[a],L=cs[b],x=U.X[i],z=U.Z[i],rx=U.X[i+1]-x,rz=U.Z[i+1]-z,bx=L.X[j],bz=L.Z[j],sx=L.X[j+1]-bx,sz=L.Z[j+1]-bz,den=rx*sz-rz*sx;
   const t=((bx-x)*sz-(bz-z)*sx)/den,u=((bx-x)*rz-(bz-z)*rx)/den;
   assert.ok(t>=0&&t<=1&&u>=0&&u<=1,"fixed crossing ids still intersect");
   const d=U.Y[i]+(U.Y[i+1]-U.Y[i])*t-L.Y[j]-(L.Y[j+1]-L.Y[j])*u;
   assert.ok(d>=6.2,"main bridge keeps grade-separated clearance");clearance.push({a,i,b,j,d,upper:U.Y[i]+(U.Y[i+1]-U.Y[i])*t,lower:L.Y[j]+(L.Y[j+1]-L.Y[j])*u});
 }
 const osmRows=JSON.parse("["+app.slice(app.indexOf("const layers = new Map([")+"const layers = new Map([".length,app.indexOf("].map(r=>[r[0]")).trim().replace(/,\s*$/,"")+"]");
 let layerMin=Infinity;for(const [a,i,b,j,sign,x0,z0,w1,w2] of osmRows){
   const U=cs[a],L=cs[b],x=U.X[i],z=U.Z[i],rx=U.X[i+1]-x,rz=U.Z[i+1]-z,bx=L.X[j],bz=L.Z[j],sx=L.X[j+1]-bx,sz=L.Z[j+1]-bz,den=rx*sz-rz*sx,t=((bx-x)*sz-(bz-z)*sx)/den,u=((bx-x)*rz-(bz-z)*rx)/den;
   assert.ok(Math.hypot(x+rx*t-x0,z+rz*t-z0)<.6,"OSM layer map still aligns");
   const d=sign*(U.Y[i]+(U.Y[i+1]-U.Y[i])*t-L.Y[j]-(L.Y[j+1]-L.Y[j])*u);
   layerMin=Math.min(layerMin,d); assert.ok(d>=6.2,"OSM layer order "+w1+" / "+w2+" clearance "+d);
 }
 const joinMain=cs[0],joinRamp=cs[14],dy=Math.abs(joinMain.Y[11827]-joinRamp.Y[102]);assert.ok(dy<.15,"same OSM node at main ramp merge must match");
 const oka=MW.tolls.filter(t=>t.name==="岡山IC");assert.equal(oka.length,1,"paired Okayama IC directions share one roof");
 let laneProbe=0,blocked=0,missing=0;for(const t of MW.tolls)for(const lane of t.lanes)for(let v=-t.depth;v<=t.depth;v+=.5)for(const d of [-1.3,0,1.3]){const u=lane.u+d,x=t.x+t.rx*u+t.tx*v,z=t.z+t.rz*u+t.tz*v,r=MW.tollHit(x,z,lane.y);laneProbe++;if(!r)missing++;else if(r.blocked)blocked++;}
 assert.equal(blocked,0,"Toll columns/booths do not occupy test vehicle envelope");assert.equal(missing,0,"Toll passages have a drivable surface");
 const tile='bldg_plain@-4_-5',bldbuf=read(tile);let cut=[];
 for(const c of meta.chunks.filter(c=>c.file===tile&&c.layer==='bldg')){
    const q=Int16Array.from(new Int16Array(bldbuf,c.pos,c.count*3)); const r=MW.tollCutChunk(c,q);if(r)cut.push([c.pos,r]);
 }
 assert.deepEqual(cut,[[36128,8],[169972,2]],"Only the measured canopy is removed, not adjacent management office");
 console.log(JSON.stringify({chains:cs.length,points:MW.man.total,maxGrade:max,over10,ends,clearance,osmCrossings:osmRows.length,layerMin,tollPlazas:MW.tolls.length,lanes:MW.tolls.reduce((n,t)=>n+t.lanes.length,0),laneProbe,blocked,missing,cut},null,2));
 console.log("mw_surface_test ok (geometry/profile fixture; JR and bridge kit omitted)");
})().catch(e=>{console.error(e);process.exit(1)});
