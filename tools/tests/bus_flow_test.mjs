// 広場のバスが重ならず、詰まったままにならず、時刻表の便が全部出るか（1 日のうち 8 か所を 7 分ずつ）
process.argv[2]="-"; process.argv[7]="2026-12-25"; const {one}=await import("./bus_flow_sim.mjs"); let bad=0, ran=0;
for(const [m,k] of [[423,9],[480,1],[503,11],[560,7],[740,6],[860,4],[1050,3],[1150,2]].filter((q,i)=>!process.env.PART||process.env.PART.split(",").includes(String(i)))){   // PART=0,1 で、一部だけを走らせる（分けて同時に走らせる時）
  ran++; const r=one(m*60+7,k,7), jam=r.S2.filter(s=>+s.split(":")[1].split("@")[0]>300), never=r.miss.filter(s=>!s.includes("@"));
  const ok=!r.H2.length&&!jam.length&&!never.length&&r.ok+r.late.length>0; if(!ok) bad++; console.log(ok?"ok":"NG",Math.floor(m/60)+":"+String(m%60).padStart(2,"0"),"発車",r.ok+r.late.length,"遅れ",r.late.join(" "),"重なり",r.H2.join(" "),"詰まり",jam.join(" "),"出ない",never.join(" ")); }
if(!ran) bad++; console.log(bad?"bus_flow_test NG":"bus_flow_test ok"); process.exit(bad?1:0);
