// v93: bus_routes_v93.py の出力（window.__BUSXZ）に、高さ（Car.hAt）と信号（車線の停止線）を入れて data/bus_routes.json の中身にする。
// テスト用ブラウザ（徒歩モード）で実行
(()=>{
const D=window.__BUSXZ, segs=__Traffic.segs;
const mk=(tr)=>{ const n=tr.length, P=new Float32Array(n*3), C=new Float32Array(n); for(let i=0;i<n;i++){ P[i*3]=tr[i][0]; P[i*3+1]=tr[i][1]; P[i*3+2]=tr[i][2]; if(i) C[i]=C[i-1]+Math.hypot(tr[i][0]-tr[i-1][0],tr[i][2]-tr[i-1][2]); } return {P,C,n,len:C[n-1]}; };
// 信号の停止線: 信号のある車線の始まりから sig.s の点と向き（v224: 以前は「終わり − sig.s」で 20〜200m ずれていた）
const SL=[]; for(const g of segs){ if(!g.lane||!g.sig) continue; const s=Math.min(g.P.len,Math.max(0,g.sig.s)), p=__pathPt(g.P,s), t=__pathTan(g.P,s); SL.push({x:p.x,z:p.z,tx:t.x,tz:t.z,g:g.sig.g,ph:g.sig.ph}); }
const GS=30, grid=new Map(); for(const q of SL){ const k=Math.floor(q.x/GS)+","+Math.floor(q.z/GS); if(!grid.has(k)) grid.set(k,[]); grid.get(k).push(q); }
const out={note:"v95 路線バス（tools/pipeline/bus_routes_v95.py → tools/work/bus/fill_y.js）。道路・停留所の標柱: OpenStreetMap (ODbL)。停車順は各社の主な系統を参考に簡略化",routes:[]};
const log=[];
for(const r of D.routes){
  // v95: 橋の上は 1 つ前の高さを手がかりに（手がかり無しだと橋の下の地面を拾い、川の上で 7m 沈む所があった）
  let yp=null; const path=r.path.map(([x,z])=>{ const y=yp===null?__Car.hAt(x,z):__Car.hAt(x,z,yp); yp=y; return [x,+y.toFixed(2),z]; });
  const P=mk(path), sig=[]; let lastS=-99;
  for(let s=2;s<P.len-2;s+=1){ const p=__pathPt(P,s), t=__pathTan(P,s); const k0=Math.floor(p.x/GS), k1=Math.floor(p.z/GS);
    for(let i=k0-1;i<=k0+1;i++) for(let j=k1-1;j<=k1+1;j++) for(const q of grid.get(i+","+j)||[]){ if(q.tx*t.x+q.tz*t.z<0.85) continue; const dx=q.x-p.x, dz=q.z-p.z, along=dx*t.x+dz*t.z, lat=Math.abs(dx*t.z-dz*t.x); if(Math.abs(along)<0.6 && lat<6 && s-lastS>15){ sig.push({s:+s.toFixed(1),g:q.g,ph:q.ph}); lastS=s; } } }
  out.routes.push({...r,path,signals:sig});
  log.push(r.key+" pts "+path.length+" signals "+sig.length);
}
window.__busOut=JSON.stringify(out);
return log.join("\n")+"\nbytes "+window.__busOut.length;
})()
