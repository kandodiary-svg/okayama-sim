/* 広場のバスの試験（tools/tests/bus_flow_sim.mjs）が使う信号の写しを、data/scene.json から作り直す。信号を変えたら実行する:  node tools/pipeline/bus_gtfs/flowsig.mjs */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const R=process.env.REPO||path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../.."), f=path.join(R,"tools/tests/bus_flow_sig.json"), I=JSON.parse(fs.readFileSync(path.join(R,"data/scene.json"),"utf8")).isects, sig={};
I.forEach((I,g)=>{ const P=I.phs||[62,48]; let b=0; for(let p=0;p<Math.max(4,P.length);p++){ sig[g+"/"+p]={off:I.off,w:p<P.length?[b,P[p]]:[120,0]}; if(p<P.length) b+=P[p]+5; } });
fs.writeFileSync(f,JSON.stringify({...JSON.parse(fs.readFileSync(f,"utf8")),cycle:120,y:3,sig})); console.log("信号",Object.keys(sig).length);
