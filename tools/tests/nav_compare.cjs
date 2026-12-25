/* 車のナビの前と後を、たくさんの出発地・行き先で比べる（画面なし）。
   使い方: node tools/tests/nav_compare.cjs [組の数=300] [分割 i/n] [--json 出力] [--old 直す前の app.js]
   比べる相手（最短）: 同じ道の地図で、一方通行を守った時の最も短い距離（曲がる手間も細い道も考えない）。
   直す前: app.js の車線網の探し方（--old。既定は git の 9d0f967 = v325 の app.js） */
const { load, ROOT } = require("./nav_lib.cjs"), fs = require("fs"), cp = require("child_process"), path = require("path"), os = require("os");
const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
if(args[0] === "--sum"){ let all = []; for(const f of args.slice(1)) all = all.concat(JSON.parse(fs.readFileSync(f, "utf8"))); summary(all); process.exit(0); }
const NP = +(args[0] && !args[0].startsWith("--") ? args[0] : 300), part = (args.find((a) => /^\d+\/\d+$/.test(a)) || "0/1").split("/").map(Number);
let oldF = opt("--old"); if(!oldF){ oldF = path.join(os.tmpdir(), "nav_old_app.js"); if(!fs.existsSync(oldF)) fs.writeFileSync(oldF, cp.execSync("git show 9d0f967:tools/app/app.js", { cwd: ROOT, maxBuffer: 1e8 })); }
const O = load({ app: oldF, road: false }), A = load(), N = A.NavRoad, X = N.X;
N.MODES.pure = { k: [1, 1, 1, 1, 1, 1], nar: 1, tn: 0, dist: 0 }; N.weights(); { const w = X.W.pure; for(let i = 0; i < X.M; i++) w[i] = X.len[i] / (60 / 3.6 * 0.88); }
let seed = 20261225; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const P = O.poi.p, FAM = ["岡山駅", "岡山城", "後楽園", "岡山県庁", "岡山市役所", "イオンモール岡山", "北長瀬駅", "大元駅", "法界院駅", "東岡山駅", "岡山大学病院", "岡山大学 津島", "池田動物園", "備前西市駅", "西川原駅", "高島駅"];
const pl = (n) => { const q = P.filter((p) => p[0].startsWith(n)).sort((a, b) => a[0].length - b[0].length)[0]; return q && { n: q[0], x: q[2], z: q[3] }; };
const EKI = { n: "岡山駅東口", x: -52, z: 60 }, pairs = [];
for(const f of FAM.slice(1)){ const q = pl(f); if(!q) continue; pairs.push([EKI, q, 1]); pairs.push([q, EKI, 1]); }
while(pairs.length < NP + 30){ const a = P[Math.floor(rnd() * P.length)], b = P[Math.floor(rnd() * P.length)], d = Math.hypot(a[2] - b[2], a[3] - b[3]); if(d < 500 || d > 9000) continue; pairs.push([{ n: a[0], x: a[2], z: a[3] }, { n: b[0], x: b[2], z: b[3] }, 0]); }
const rows = [], oseg = O.Traffic.segs;
pairs.forEach(([a, b, fam], pi) => { if(pi % part[1] !== part[0]) return;
  // 出発は近い道の上に置き、その道の両方の向きで試す（道の向きの合う車線の上）
  const q0 = O.Traffic.locate(a.x, a.z, null, 300, 1, O.Nav.graph().okS)[0]; if(!q0) return; const P0 = oseg[q0.i].P, k = Math.min(P0.n - 2, Math.max(0, P0.C.findIndex((c) => c > q0.s) - 1)), yaw0 = Math.atan2(P0.P[k * 3 + 3] - P0.P[k * 3], P0.P[k * 3 + 5] - P0.P[k * 3 + 2]);
  for(const back of [0, 1]){ const yaw = yaw0 + back * Math.PI, sx = q0.x, sz = q0.z, r = { a: a.n, b: b.n, fam, back, sl: Math.hypot(b.x - sx, b.z - sz) };
    const R0 = O.Nav.plan(sx, sz, yaw, b.x, b.z); if(R0){ let nar = 0; for(const m of R0.marks){ const g = oseg[m.id]; if(g.lane && (g.imp || 1) < 1.4) nar += m.d1 - m.d0; } r.o = { L: R0.total + (R0.legEL || 0), T: R0.time, nar, turns: R0.man.length - 1, end: R0.legEL || 0 }; }
    const ST = N.starts(sx, sz, yaw, 0), GL = N.goals(b.x, b.z), S0 = N.solve(ST, GL, "pure"); if(S0) r.s = N.lenOf(S0) + S0.goal.d;
    for(const m of ["std", "short", "wide"]){ const R1 = A.Nav.plan(sx, sz, yaw, b.x, b.z, { mode: m }); if(!R1 || !R1.path) continue; let nar = 0; for(const q of R1.marks) if(X.cls[q.i] <= 1) nar += q.d1 - q.d0;
      r[m] = { L: R1.total + (R1.legEL || 0), T: R1.time, nar, turns: R1.man.length - 1, ut: R1.sol.start.uturn ? 1 : 0 }; }
    if(r.short && r.short.L < r.s) r.s = r.short.L;      // 最短 = 2 つの探し方の短い方
    rows.push(r); } });
if(opt("--json")) fs.writeFileSync(opt("--json"), JSON.stringify(rows));
module.exports = rows; if(require.main === module && part[1] === 1) summary(rows);
function summary(rows){ const med = (f, R, p) => { const a = R.map(f).filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) * p)] : NaN; }, avg = (f, R) => { const a = R.map(f).filter(Number.isFinite); return a.reduce((x, y) => x + y, 0) / a.length; };
  for(const [t, R] of [["全部", rows], ["よくある行き先", rows.filter((r) => r.fam)], ["逆向きで出発", rows.filter((r) => r.back)]]){ console.log("== " + t + " " + R.length + " 通り");
    for(const m of ["o", "std", "short", "wide"]){ const Q = R.filter((r) => r[m] && r.s); console.log(({ o: "直す前", std: "おすすめ", short: "距離優先", wide: "広い道優先" })[m].padEnd(6, "　"), "失敗", R.filter((r) => !r[m]).length, "最短の何倍: 平均", avg((r) => r[m].L / Math.max(300, r.s), Q).toFixed(3), "中央", med((r) => r[m].L / Math.max(300, r.s), Q, .5).toFixed(3), "95%", med((r) => r[m].L / Math.max(300, r.s), Q, .95).toFixed(2), "最大", med((r) => r[m].L / Math.max(300, r.s), Q, 1).toFixed(2), "| 余分 m 平均", Math.round(avg((r) => r[m].L - r.s, Q)), "| 細い道 m", Math.round(avg((r) => r[m].nar, Q)), "| 曲がる回数", avg((r) => r[m].turns, Q).toFixed(1), "| km", (avg((r) => r[m].L, Q) / 1000).toFixed(2), "| 秒", Math.round(avg((r) => r[m].T, Q)), "| 折り返し出発", Q.filter((r) => r[m].ut).length, "| 1.3倍超", Q.filter((r) => r[m].L > 1.3 * r.s && r[m].L > r.s + 200).length); } } }
