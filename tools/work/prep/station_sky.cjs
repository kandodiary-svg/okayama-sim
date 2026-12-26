/* v351: 岡山駅の陰り（stakit.js の aSky）を先に計算して data/station_sky.bin に書く。
     bash tools/work/prep/run.sh   … 組み立て → 計算 → 確かめ（約 2 分・メモリ 4GB）
   本物の okaden.js を画面なしで動かし（boot.js）、駅を作り終えた時の値を 255 段に丸めて書き出す。
   岡山駅の形や屋根を変えた時は、もう一度流す。流し忘れても、合わない分はゲームの中で今まで通り計算するので、見た目は壊れない（読み込みが数秒長くなるだけ）。
     --check: 今のファイルが全部使われるか（計算し直しが 0 か）だけを確かめる */
const fs=require("fs"),path=require("path"),zlib=require("zlib"),R=path.resolve(__dirname,"../../.."),OUT=path.join(R,"data/station_sky.bin"),check=process.argv.includes("--check");
process.env.REPO=R; process.env.SITE=process.env.SITE||R; const D=[];
globalThis.__dump=j=>{ const v=Buffer.alloc(j.n); for(let i=0;i<j.n;i++) v[i]=Math.round(j.SK[i]*255); D.push([j.key,v]); };
(async()=>{ const b=await require("./boot")({url:"?m=walk&dbg=1&lite=0&start=tram",quiet:true,patch:s=>{ const k="window.__scene = scene; window.__Quest", i=s.lastIndexOf(k); if(i<0) throw Error("差し込む所が無い");
    return s.slice(0,i)+(check?"":"StaKit.skyLog.dump=globalThis.__dump;")+"globalThis.__skyLog=StaKit.skyLog;\n"+s.slice(i); }});
  const t0=Date.now(); while(!globalThis.__playReady && Date.now()-t0<240000){ b.step(50); await new Promise(r=>setTimeout(r,5)); }
  const say=t=>fs.writeSync(1,t+"\n"); if(!globalThis.__playReady){ say("始まらなかった"); process.exit(1); }
  if(check){ const L=globalThis.__skyLog; say("station_sky: 使えた "+L.hit+"、計算し直し "+L.miss); process.exit(L.miss||!L.hit?1:0); }
  const ix={}, P=[]; let o=0; for(const [k,v] of D){ if(k in ix) continue; ix[k]=o; o+=v.length; P.push(v); }
  const h=Buffer.from(JSON.stringify(ix)), n=Buffer.alloc(4); n.writeUInt32LE(h.length); const z=zlib.deflateSync(Buffer.concat([n,h,...P]),{level:9}); fs.writeFileSync(OUT,z); say("station_sky: "+D.length+" 個、"+o+" 点、"+z.length+" バイト"); process.exit(0);
})();
