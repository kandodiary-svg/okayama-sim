/* 車のナビ（app.js の Nav）を、画面なしで node から動かすための読み出し。
   app.js の本物のソースを切り出して使うので、アプリと同じ車線網・同じ経路探索になる。
   使い方: const { load } = require("./nav_lib.cjs"); const A = load();  A.Traffic / A.Nav / A.POI
           load({ app: "別の app.js" }) で別の版（直す前など）を読める */
const fs = require("fs"), path = require("path"), zlib = require("zlib"), vm = require("vm");
const ROOT = path.join(__dirname, "..", "..");
function readPts(tj, dir){
  const b = zlib.inflateSync(Buffer.from(fs.readFileSync(path.join(dir, tj.pts.file), "utf8").trim(), "base64")), N = tj.pts.n, A = new Float64Array(N * 3);
  for(let c = 0; c < 3; c++){ const o = c * 4 * N; for(let i = 0; i < N; i++) A[i * 3 + c] = b[o + i] | (b[o + N + i] << 8) | (b[o + 2 * N + i] << 16) | (b[o + 3 * N + i] << 24); }
  for(const L of [tj.lanes, tj.conns]) for(const e of L) for(let k = e.o + 1; k < e.o + e.m; k++) for(let q = 0; q < 3; q++) A[k * 3 + q] += A[k * 3 - 3 + q];
  for(let i = 0; i < A.length; i++) A[i] /= 100;
  tj.PTS = A; return tj;
}
/* 名前から始まる 1 つの宣言（{ … } の対応で終わりを探す。文字列・注釈・正規表現の中の括弧は、行頭の閉じで見る） */
function slice(src, start, endRe){
  const i = src.indexOf(start); if(i < 0) throw new Error("見つからない: " + start);
  const m = src.slice(i).match(endRe); if(!m) throw new Error("終わりが見つからない: " + start);
  return src.slice(i, i + m.index + m[0].length);
}
function load(opt){
  opt = opt || {}; const app = opt.app || path.join(ROOT, "tools/app/app.js"), dir = opt.data || path.join(ROOT, "data"), src = fs.readFileSync(app, "utf8");
  const parts = [
    slice(src, "const PathPool = ", /\}\)\(\);\n/), slice(src, "function mkPath(", /\n\}\n/), slice(src, "function roadTurnPath(", /\n\}\n/),
    slice(src, "function pathIdx(", /\nfunction pathTan[^\n]*\n/), slice(src, "const AvenueFix = ", /\n\}\)\(\);\n/),
    slice(src, "function raiseLimits(", /\n\}\n/), slice(src, "function trafficPts(", /\n\}\n/),
    slice(src, "const Traffic = (()", /\n\}\)\(\);\n/).replace("buildMeshes(); ready=true;", "ready=true;"),
    src.includes("const Nav = (() =>") ? slice(src, "const Nav = (() =>", /\n\}\)\(\);\n/) : fs.readFileSync(path.join(path.dirname(app), "carnav.js"), "utf8").replace(/^const Nav = /m, "var Nav = ") ];
  const THREE = {}; class V3 { constructor(x, y, z){ this.x = x || 0; this.y = y || 0; this.z = z || 0; } set(x, y, z){ this.x = x; this.y = y; this.z = z; return this; } copy(v){ return this.set(v.x, v.y, v.z); } length(){ return Math.hypot(this.x, this.y, this.z); } normalize(){ const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; } dot(v){ return this.x * v.x + this.y * v.y + this.z * v.z; } }
  THREE.Vector3 = V3; for(const k of ["Matrix4", "Euler", "Quaternion", "Color"]) THREE[k] = class {};
  const box = { THREE, console: { log(){}, warn(){}, error: console.error }, performance, Math, S: { routes: null, t: 0, mode: "car" }, Car: { C: { x: 0, z: 0, yaw: 0, v: 0, active: true }, G: null }, Prefs: {}, Walk: {}, Trams: { list: [] }, matchMedia: () => ({ matches: false }), addEventListener(){}, URLSearchParams, location: { search: "" }, innerWidth: 1400, innerHeight: 800, setTimeout, clearTimeout,
    getJSON: (f) => Promise.resolve(JSON.parse(fs.readFileSync(path.join(dir, String(f).replace(/^data\//, "").replace(/\?.*$/, "")), "utf8"))) };
  box.window = box; box.document = { getElementById: () => null, querySelector: () => null, createElement: () => ({ getContext: () => ({}) }), body: { classList: { add(){}, remove(){}, toggle(){} } } };
  vm.createContext(box);
  const pre = "const $=(id)=>document.getElementById(id);\n";
  vm.runInContext(pre + parts.map((p) => /^(const|let) (Traffic|Nav) /.test(p) ? p.replace(/^const/, "var") : p).join("\n") + "\nvar raiseLimits_=raiseLimits;", box, { filename: "app-slices.js" });
  const tj = readPts(JSON.parse(fs.readFileSync(path.join(dir, "traffic.json"), "utf8")), dir);
  box.raiseLimits_(tj); box.Traffic.init(tj);
  if(opt.road !== false){ box.Traffic_ = box.Traffic; const f = opt.road || path.join(ROOT, "tools/app/navroad.js");
    vm.runInContext(fs.readFileSync(f, "utf8").replace(/^const NavRoad/m, "var NavRoad"), box, { filename: "navroad.js" });
    box.S.scene = { isects: JSON.parse(fs.readFileSync(path.join(dir, "scene.json"), "utf8")).isects };
    box.navJ = 0; box.NavRoad.decode(JSON.parse(zlib.inflateSync(fs.readFileSync(path.join(dir, "navroad.bin"))))); }
  const poi = JSON.parse(fs.readFileSync(path.join(dir, "poi.json"), "utf8")); if(box.Nav.usePOI) box.Nav.usePOI(poi);
  return { box, tj, Traffic: box.Traffic, Nav: box.Nav, NavRoad: box.NavRoad, poi, src };
}
module.exports = { load, slice, ROOT };
