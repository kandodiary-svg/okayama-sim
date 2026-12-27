/* ================= v382: 岡山駅の地下（岡山一番街と、さんすて岡山 北館 地下 1 階） =================
   前は電停のそばに絵の「下り口」が 1 つあり、そこで別の場所へ飛んでいた（岡山で生活だけ）。
   今は街の座標のまま地面の約 5.5m 下に本物の間取りの地下があり、駅前広場の 18 か所の階段・エスカレーターと 2 か所のエレベーターから、歩いて下りられる。
   ・間取りと形: tools/blender/ichibangai/（plan.py = 公式のフロア図を見て寸法を書き直した間取り、gen.py = 形、bake.py = Blender で光を焼く）→ data/chika/
   ・top.bin（階段と地上の屋根。駅の近くで読む）と mall.bin（地下。徒歩で駅前に来た時だけ読む）
   ・歩く計算は Station.floor / walk / ceil / belt に合流する（app.js の Station の戻り値）。ここは「地下か階段の上に居る時だけ」答え、ほかは null
   ・地面の穴: CityTun.patch の描かない範囲に階段の口を足す（U、GLSL）
   座標: 局所 (X 東向き, Z 南向き)。局所の X 軸 = 世界の (VX, VZ)、Z 軸 = 世界の (−UX, −UZ)。高さは地下の床からの h */
const Chika = (() => {
  const OFF = typeof location !== "undefined" && /[?&]chika=0/.test(location.search);
  const D = /*GEN*/{"T":[-251.65,-1.4,107.05],"V":[0.8686,0.4955],"HC":2.8,"bb":[15.46,-249.14,178.38,-57.9],"ov":[91.73,-144.06,8.23,8.62],"hall":[[22.83,-196.69],[22.83,-241.86],[45.61,-241.86],[45.61,-230.89],[43.61,-230.89],[43.61,-196.69]],"st":[{"n":"37e","x":42.395,"z":-79.184,"dx":0.0,"dz":-1.0,"w":5.0,"L":11.844,"RO":5.2,"rise":5.641,"r1":7.02,"so":[-2.5,-0.3],"esc":[{"o":0.53,"hw":0.5,"dir":1,"r0":1.4,"r1":11.177,"Le":11.727},{"o":1.87,"hw":0.5,"dir":-1,"r0":1.4,"r1":11.177,"Le":11.727}],"to":"岡山駅 南側"},{"n":"39","x":44.806,"z":-134.064,"dx":0.0,"dz":1.0,"w":3.0,"L":11.83,"RO":5.2,"rise":5.634,"r1":7.02,"so":[-1.5,1.5],"esc":[],"to":"岡山駅 東口"},{"n":"40e","x":44.006,"z":-141.316,"dx":0.0,"dz":-1.0,"w":5.0,"L":11.812,"RO":5.2,"rise":5.624,"r1":7.0,"so":[0.3,2.5],"esc":[{"o":-0.53,"hw":0.5,"dir":1,"r0":1.4,"r1":11.147,"Le":11.697},{"o":-1.87,"hw":0.5,"dir":-1,"r0":1.4,"r1":11.147,"Le":11.697}],"to":"岡山駅 東口"},{"n":"43","x":41.356,"z":-208.152,"dx":0.0,"dz":1.0,"w":2.8,"L":11.671,"RO":5.2,"rise":5.549,"r1":6.91,"so":[-1.4,1.4],"esc":[],"to":"岡山駅 東口"},{"n":"28","x":65.856,"z":-134.162,"dx":0.0,"dz":1.0,"w":2.4,"L":11.566,"RO":5.2,"rise":5.494,"r1":6.84,"so":[-1.2,1.2],"esc":[],"to":"東口広場"},{"n":"29","x":78.753,"z":-134.162,"dx":0.0,"dz":1.0,"w":2.4,"L":10.961,"RO":4.86,"rise":5.173,"r1":6.44,"so":[-1.2,1.2],"esc":[],"to":"バスのりば"},{"n":"30","x":65.856,"z":-141.904,"dx":0.0,"dz":-1.0,"w":2.4,"L":11.521,"RO":5.2,"rise":5.47,"r1":6.81,"so":[-1.2,1.2],"esc":[],"to":"東口広場"},{"n":"50","x":78.753,"z":-141.904,"dx":0.0,"dz":-1.0,"w":2.4,"L":11.177,"RO":5.07,"rise":5.288,"r1":6.58,"so":[-1.2,1.2],"esc":[],"to":"バスのりば"},{"n":"33","x":79.282,"z":-106.82,"dx":0.0,"dz":1.0,"w":3.0,"L":10.969,"RO":4.86,"rise":5.177,"r1":6.45,"so":[-1.5,1.5],"esc":[],"to":"バスのりば"},{"n":"45","x":79.282,"z":-171.892,"dx":0.0,"dz":1.0,"w":2.4,"L":10.926,"RO":4.82,"rise":5.155,"r1":6.42,"so":[-1.2,1.2],"esc":[],"to":"バスのりば・電車のりば"},{"n":"4","x":90.944,"z":-69.384,"dx":0.0,"dz":1.0,"w":3.0,"L":9.483,"RO":4.58,"rise":5.026,"r1":9.483,"so":[-1.5,1.5],"esc":[],"to":"バスのりば・ホテル方面"},{"n":"18","x":116.659,"z":-134.162,"dx":0.0,"dz":1.0,"w":2.3,"L":9.726,"RO":3.62,"rise":4.519,"r1":5.63,"so":[-1.15,1.15],"esc":[],"to":"バスのりば（東側）"},{"n":"64","x":101.704,"z":-204.82,"dx":-0.43463,"dz":-0.90061,"w":2.4,"L":9.49,"RO":3.38,"rise":4.394,"r1":5.47,"so":[-1.2,1.2],"esc":[],"to":"市役所筋・電車のりば"},{"n":"65","x":92.061,"z":-224.812,"dx":-0.43463,"dz":-0.90061,"w":2.4,"L":9.528,"RO":3.42,"rise":4.414,"r1":5.5,"so":[-1.2,1.2],"esc":[],"to":"市役所筋・タクシーのりば"},{"n":"68","x":65.856,"z":-221.676,"dx":0.0,"dz":-1.0,"w":2.6,"L":11.018,"RO":4.91,"rise":5.204,"r1":6.48,"so":[-1.3,1.3],"esc":[],"to":"タクシーのりば"},{"n":"N1e","x":43.12,"z":-232.652,"dx":0.0,"dz":-1.0,"w":5.0,"L":11.718,"RO":5.2,"rise":5.575,"r1":6.94,"so":[-2.5,-0.3],"esc":[{"o":0.53,"hw":0.5,"dir":1,"r0":1.4,"r1":11.061,"Le":11.611},{"o":1.87,"hw":0.5,"dir":-1,"r0":1.4,"r1":11.061,"Le":11.611}],"to":"さんすて岡山 北館 1 階"},{"n":"En","x":140.097,"z":-229.987,"dx":0.86861,"dz":-0.4955,"w":2.4,"L":9.313,"RO":3.21,"rise":4.3,"r1":5.35,"so":[-1.2,1.2],"esc":[],"to":"桃太郎大通り 北側"},{"n":"Es","x":161.156,"z":-193.071,"dx":0.86861,"dz":-0.4955,"w":2.4,"L":9.043,"RO":2.94,"rise":4.157,"r1":5.18,"so":[-1.2,1.2],"esc":[],"to":"桃太郎大通り 南側"}],"ev":[{"n":"evN","x":47.334,"z":-170.912,"dx":1,"dz":0,"rise":5.15,"to":"岡山駅 東口"},{"n":"evS","x":85.26,"z":-66.64,"dx":1,"dz":0,"rise":5.118,"to":"バスのりば"}],"acts":[{"k":"chika","x":109.13,"z":-106.19,"r":1.5},{"k":"sanste","x":31.11,"z":-201.65,"r":1.5},{"k":"aeon","x":176.01,"z":-73.7,"r":2.6}]}/*END*/;   // gen.py が書く: 階段とエレベーターの表（木や街灯を置く前から要るので、ここに持つ）
  const VER = "368", DIR = "data/chika/", hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const [TX, FY, TZ] = D.T, [VX, VZ] = D.V, UX = VZ, UZ = -VX, HC = D.HC, SLP = 0.53, ESL = 0.577;
  const toL = (x, z) => { const a = x - TX, b = z - TZ; return [a * VX + b * VZ, -(a * UX + b * UZ)]; };
  const toW = (X, Z) => [TX + X * VX - Z * UX, TZ + X * VZ - Z * UZ];
  const ST = OFF ? [] : D.st, EV = OFF ? [] : D.ev.map(e => Object.assign({ y: 0, want: 0, v: 0, door: [0, 0], t: 0 }, e));
  const rs = (s, X, Z) => { const a = X - s.x, b = Z - s.z; return [a * s.dx + b * s.dz, -a * s.dz + b * s.dx]; };
  let G = null, META = null, top = null, mall = null, root = null, topP = null, mallP = null;
  // ---------- 高さ ----------
  const prof = (s, r) => r <= 0 ? 0 : r <= s.r1 ? r * SLP : r <= s.r1 + 1.2 ? s.r1 * SLP : Math.min(s.rise, (r - 1.2) * SLP);
  const eprof = (s, r) => clamp((r - 1.4) * ESL, 0, s.rise);
  /* 階段の帯の中の (r, o) → { h: 床, ok: 通れる, belt: 動く向き } */
  function lane(s, r, o){
    const w = s.w / 2; if(!s.esc.length) return { h: prof(s, r), ok: Math.abs(o) < w - 0.02 };
    if(o > s.so[0] && o < s.so[1]) return { h: prof(s, r), ok: true };
    for(const e of s.esc) if(Math.abs(o - e.o) < 0.56){ const m = r > 0.5 && r < e.Le - 0.45; return { h: eprof(s, r), ok: true, belt: m ? e.dir : 0 }; }
    // 手すりの板の上。エスカレーターの手前と奥の、板の無い所は通れる
    const le = s.esc[0].Le; return { h: eprof(s, r), ok: Math.abs(o) < w - 0.02 && (r < 0.3 || r > le - 0.3) };
  }
  const slabY = s => s.rise - 0.42;
  function stairHit(X, Z, h, pad){   // 階段に乗っているか。戻り値 [階段, r, o, lane]
    for(const s of ST){ const [r, o] = rs(s, X, Z); if(r < -0.15 || r > s.L + 0.12 || Math.abs(o) > s.w / 2 + (pad || 0)) continue; const l = lane(s, r, o); if(Math.abs(l.h - h) < 0.75) return [s, r, o, l]; }
    return null; }
  // ---------- 当たりの升 ----------
  let grid = null, gi = null;
  function cell(X, Z){ if(!grid) return 0; const i = Math.floor((X - gi.x0) / gi.cs), j = Math.floor((Z - gi.z0) / gi.cs); return i < 0 || j < 0 || i >= gi.w || j >= gi.h ? 0 : grid[j * gi.w + i]; }   // 0 = 外・壁、1 = 歩ける、2 = 台や棚（上は空いている）
  const BB = D.bb;   // 地下の範囲（局所 x0, z0, x1, z1）
  const inBB = (X, Z) => X > BB[0] && X < BB[2] && Z > BB[1] && Z < BB[3];
  function evAt(X, Z){ for(const e of EV){ const [r, o] = rs(e, X, Z); if(Math.abs(o) < 1.13 && r > -1.13 && r < 1.13) return [e, r, o]; } return null; }
  function floor(x, z, y){
    if(OFF || y === undefined || y > FY + 7.2) return null; const [X, Z] = toL(x, z), h = y - FY; if(!inBB(X, Z)) return null;
    const s = stairHit(X, Z, h, 0.25); if(s) return FY + s[3].h;
    if(!grid && h < 1.9 && Math.abs(h) < 0.75) return FY;   // 地下で続きから始めて、まだ形を読んでいる間は、その場で待つ
    const e = evAt(X, Z); if(e){ const [E, r, o] = e; if(Math.abs(o) < 0.98 && r > -0.98 && r < 1.13 && Math.abs(h - E.y) < 0.75) return FY + E.y; }
    if(Math.abs(h) < 0.75 && cell(X, Z) === 1) return FY;
    return null; }
  function walk(x, z, y){
    if(OFF || y === undefined || y > FY + 8.5) return null; const [X, Z] = toL(x, z), h = y - FY; if(!inBB(X, Z)) return null;
    for(const s of ST){ const [r, o] = rs(s, X, Z), w = s.w / 2; if(r < -0.15 || r > s.L + 0.12 || Math.abs(o) > w + 0.24) continue;
      if(!top && r > s.RO - 0.24 && h > s.rise - 1.3) return false;   // 階段の形をまだ読んでいない（読めなかった）時は、口に入れない
      const l = lane(s, r, o); if(Math.abs(o) <= w && Math.abs(l.h - h) < 0.75) return l.ok;
      if(r > s.RO - 0.24 && h > s.rise - 1.3) return false;   // 地上の囲い（腰壁）と、開いた口
      if(h > l.h - 0.75 && h < s.rise - 0.9) return false; }   // 階段の横の壁
    const e = evAt(X, Z); if(e){ const [E, r, o] = e, dn = h < 1.9 ? 0 : 1; if(Math.abs(h - (dn ? E.rise : 0)) < 1.2 || Math.abs(h - E.y) < 0.8){
      const inCab = Math.abs(o) < 0.80 && r > -0.80 && r < 0.84, still = Math.abs(E.y - (dn ? E.rise : 0)) < 0.02;
      if(inCab) return Math.abs(h - E.y) < 0.75; return Math.abs(o) < 0.52 && r > 0 && still && E.door[dn] > 0.75; } }
    if(h < 1.9) return cell(X, Z) === 1;
    return null; }
  function ceil(x, z, y){
    if(OFF || y === undefined || y > FY + 7.2) return null; const [X, Z] = toL(x, z), h = y - FY; if(!inBB(X, Z)) return null;
    const s = stairHit(X, Z, h, 0); if(s){ const r = s[1]; return FY + (r < 1 ? HC : r < s[0].RO ? slabY(s[0]) : s[0].rise + 2.7); }
    if(h < 1.9 && cell(X, Z)) return FY + hcAt(X, Z);
    const e = evAt(X, Z); if(e && Math.abs(h - e[0].y) < 0.75) return FY + e[0].y + 2.25;
    return null; }
  const OV = D.ov, HL = D.hall; const inPoly = (P, x, z) => { let c = false; for(let i = 0, j = P.length - 1; i < P.length; j = i++){ const a = P[i], b = P[j]; if(((a[1] > z) !== (b[1] > z)) && (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; };
  const hcAt = (X, Z) => { const q = ((X - OV[0]) / OV[2]) ** 2 + ((Z - OV[1]) / OV[3]) ** 2; return q < 0.7 ? HC + 0.6 : inPoly(HL, X, Z) ? HC + 0.5 : HC; };
  function belt(x, z, y){ if(OFF || y === undefined) return null; const [X, Z] = toL(x, z); if(!inBB(X, Z)) return null; const s = stairHit(X, Z, y - FY, 0); if(!s || !s[3].belt) return null; const k = s[3].belt * 0.5, S0 = s[0]; return [(S0.dx * VX - S0.dz * UX) * k, (S0.dx * VZ - S0.dz * UZ) * k]; }
  const stairAt = (x, z, y) => { if(OFF || y === undefined) return false; const [X, Z] = toL(x, z); return inBB(X, Z) && !!stairHit(X, Z, y - FY, 0); };
  // 地下（階段の途中までを含む）に居るか
  const below = (x, z, y) => { if(OFF || !(y < FY + 4.9)) return false; const [X, Z] = toL(x, z); return inBB(X, Z) && floor(x, z, y) !== null; };
  // 木・街灯・ベンチなどを置かない所（階段の口のまわりと、上り口の前）
  const RECT = ST.map(s => [s, s.RO - 1.0, s.L + 3.0, s.w / 2 + 1.0]);
  // 入口の囲いとエレベーターの中か（街を歩く人が、道の線から横へずれて囲いに入らないように。m は人の幅の余裕）
  // v405: 人・車・ナビから 1 コマに何千回も呼ばれるので、途中の並びを作らない（答えは前と同じ）
  function inBox(x, z, m){ if(OFF || x < -190 || x > 12 || z < -110 || z > 120) return false; const p = x - TX, q = z - TZ, X = p * VX + q * VZ, Z = -(p * UX + q * UZ);
    for(let i = 0; i < ST.length; i++){ const s = ST[i], a = X - s.x, b = Z - s.z, r = a * s.dx + b * s.dz, o = -a * s.dz + b * s.dx; if(r > s.RO - 0.2 - m && r < s.L + 0.15 + m && Math.abs(o) < s.w / 2 + 0.2 + m) return true; }
    for(let i = 0; i < EV.length; i++){ const e = EV[i], a = X - e.x, b = Z - e.z, r = a * e.dx + b * e.dz, o = -a * e.dz + b * e.dx; if(Math.abs(o) < 1.15 + m && r > -1.15 - m && r < 1.15 + m) return true; } return false; }
  function keepOut(x, z){ if(OFF || x < -190 || x > 12 || z < -110 || z > 120) return false; const [X, Z] = toL(x, z); for(const [s, a, b, w] of RECT){ const [r, o] = rs(s, X, Z); if(r > a && r < b && Math.abs(o) < w) return true; } for(const e of EV){ const [r, o] = rs(e, X, Z); if(Math.abs(o) < 1.9 && r > -1.9 && r < 3.6) return true; } return false; }
  // ---------- 地面の穴 ----------
  const N = 20, U = { uCkA: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uCkB: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uCkN: { value: 0 } };
  const HEAD = `uniform vec4 uCkA[${N}]; uniform vec4 uCkB[${N}]; uniform float uCkN;\n`;
  const GLSL = v => `if(uCkN > 0.5 && ${v}.x > -190.0 && ${v}.x < 8.0 && ${v}.z > -100.0 && ${v}.z < 115.0 && ${v}.y > 1.0 && ${v}.y < 5.4){ for(int i = 0; i < ${N}; i++){ if(float(i) >= uCkN) break; vec2 q = ${v}.xz - uCkA[i].xy; float r = dot(q, uCkA[i].zw); if(r > uCkB[i].x && r < uCkB[i].y && abs(q.y * uCkA[i].z - q.x * uCkA[i].w) < uCkB[i].z) discard; } }`;
  // 上のほかに、階段の口にかぶさる物（歩道の板、路面の縁の壁）の材質に付ける。?m= の種類によらず同じ
  function cut(m){ if(!m || m.userData.ckCut) return m; m.userData.ckCut = 1; const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
    m.customProgramCacheKey = () => (pk ? pk() : "") + "|ckc";
    m.onBeforeCompile = (sh, r) => { if(prev) prev(sh, r); for(const k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = "varying vec3 vCkC;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vCkC = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = "varying vec3 vCkC;\n" + HEAD + sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n " + GLSL("vCkC")); };
    m.needsUpdate = true; return m; }
  { let i = 0; const put = (s, a, b, w) => { const [wx, wz] = toW(s.x, s.z), dx = s.dx * VX - s.dz * UX, dz = s.dx * VZ - s.dz * UZ; U.uCkA.value[i].set(wx, wz, dx, dz); U.uCkB.value[i].set(a, b, w, 0); i++; };
    for(const s of ST) put(s, s.RO - 0.1, s.L - 0.02, s.w / 2 + 0.1); for(const e of EV) put(e, -1.0, 1.0, 1.0); }
  const NH = ST.length + EV.length;
  // ---------- 読み込み ----------
  const LVf = () => window.__LITE_LV || 0;   // 軽さ（スマホなど）。app.js が決めた後に見る
  async function inflate(name){ const r = await fetch(DIR + name + ".bin?v=" + VER); if(!r.ok) throw new Error(name + " " + r.status); return new Response(new Blob([new Uint8Array(await r.arrayBuffer())]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer(); }
  const tl = () => tl.o || (tl.o = new THREE.TextureLoader());
  const img = (n, rep, mip) => new Promise(res => tl().load(DIR + n + ".jpg?v=" + VER, t => { t.encoding = THREE.LinearEncoding; if(rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if(mip === false){ t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); res(t); }, undefined, () => res(null)));
  const LU = { uSkyL: { value: new THREE.Color(1, 1, 1) } };
  /* 焼いた光の絵: R = 地下の照明、G = 空の光（階段の口から入る分。外の明るさを掛ける）。どちらも (値 / LMS) の 1/2.2 乗 */
  // 面の端で光の絵の外側を拾って白い点が並ばないように、画素の中の「面に入っている所」で読む
  let sgnM = null;   // 地上の入口の看板（夜は中の明かりで光る）
  const VLM = "#if __VERSION__ >= 300\n centroid varying vec2 vLm;\n#else\n varying vec2 vLm;\n#endif\n";
  function baked(map, lm, o){
    const m = new THREE.MeshBasicMaterial(Object.assign({ color: new THREE.Color(1.275, 1.275, 1.275), vertexColors: true, fog: false, toneMapped: false }, map ? { map } : {}, o || {})); if(!lm) return m;
    m.onBeforeCompile = sh => { sh.uniforms.uLm = { value: lm }; sh.uniforms.uSkyL = LU.uSkyL; sh.uniforms.uLmK = { value: META.lms };
      sh.vertexShader = "attribute vec2 aLm;\n" + VLM + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vLm = aLm;");
      sh.fragmentShader = "uniform sampler2D uLm; uniform vec3 uSkyL; uniform vec2 uLmK;\n" + VLM + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 e = pow(texture2D(uLm, vLm).rg, vec2(2.2)) * uLmK; vec3 L = vec3(1.0, 0.97, 0.92) * e.x + uSkyL * e.y; L = L / (1.0 + max(max(L.r, L.g), L.b) * 0.18); diffuseColor.rgb *= pow(L, vec3(0.4545)); }`); };
    m.customProgramCacheKey = () => "chikaLm"; return m; }
  function geoOf(buf, base, g, x){
    const n = g.n; let o = base + g.o; const al = v => (v + 3) & ~3; const q = new Uint16Array(buf, o, n * 3); o = al(o + n * 6); const uv = new Float32Array(buf, o, n * 2); o += n * 8;
    let a2; if(x){ a2 = new Int8Array(buf, o, n * 3); o = al(o + n * 3); } else { a2 = new Uint16Array(buf, o, n * 2); o = al(o + n * 4); } const c = new Uint8Array(buf, o, n * 3); o = al(o + n * 3);
    const ix = g.w === 4 ? new Uint32Array(buf, o, g.i) : new Uint16Array(buf, o, g.i), P = new Float32Array(n * 3); for(let i = 0; i < n; i++) for(let k = 0; k < 3; k++) P[i * 3 + k] = g.p0[k] + q[i * 3 + k] * g.ps;
    const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(P, 3)); b.setAttribute("uv", new THREE.BufferAttribute(uv.slice(), 2)); b.setAttribute("color", new THREE.BufferAttribute(c.slice(), 3, true));
    if(x) b.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(a2), 3, true)); else b.setAttribute("aLm", new THREE.BufferAttribute(a2.slice(), 2, true)); b.setIndex(new THREE.BufferAttribute(ix.slice(), 1)); b.computeBoundingSphere(); return b; }
  function rootG(){ if(!root){ root = new THREE.Group(); root.name = "chika"; root.position.set(TX, FY, TZ); root.rotation.y = Math.atan2(-VZ, VX); scene.add(root); } return root; }
  const add = (g, geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = "chika_" + name; m.matrixAutoUpdate = true; m.userData.noDrape = true; g.add(m); return m; };
  let signT = null, signM = null, glassM = null;
  function meta(){ return meta.p || (meta.p = fetch(DIR + "chika.json?v=" + VER).then(r => { if(!r.ok) throw new Error("chika.json " + r.status); return r.json(); }).then(j => { META = j; signT = signTex(j); signM = new THREE.MeshBasicMaterial({ map: signT, fog: false, toneMapped: false }); glassM = new THREE.MeshBasicMaterial({ color: 0xcfe0e4, transparent: true, opacity: 0.16, depthWrite: false, fog: false, side: THREE.DoubleSide }); return j; }).catch(e => { meta.p = null; throw e; })); }   // 失敗した時は、次にもう一度取りに行く
  const glowM = () => glowM.m || (glowM.m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.275, 1.275, 1.275), vertexColors: true, fog: false, toneMapped: false }));
  function loadTop(){ if(topP) return topP; topP = Promise.all([meta(), inflate("top"), img("lmA", false, false), img("tile", true)]).then(([J, buf, lm, tile]) => {
      const g = new THREE.Group(); g.name = "chikaTop"; const inn = new THREE.Group(); inn.name = "chikaStairs"; g.add(inn); const bcol = baked(null, lm), btile = baked(tile, lm), out = new THREE.MeshLambertMaterial({ color: new THREE.Color(1.275, 1.275, 1.275), vertexColors: true });
      const sgl = sgnM = new THREE.MeshLambertMaterial({ map: signT, emissive: 0xffffff, emissiveMap: signT, emissiveIntensity: 0.35 }), xgl = new THREE.MeshLambertMaterial({ color: 0xc4d6dc, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
      for(const q of J.top){ const x = q.z === "X", geo = geoOf(buf, 0, q, x), m = x ? (q.m === "sign" ? sgl : q.m === "glass" ? xgl : out) : q.m === "glow" ? glowM() : q.m === "sign" ? signM : q.m === "tile" ? btile : bcol; const o = add(x ? g : inn, geo, m, q.z + "_" + q.m); if(x && q.m === "col"){ o.castShadow = o.receiveShadow = true; } }
      // 地下をまだ読んでいない時・運転などの時に、階段の下の口から何も無い所が見えないようにふさぐ
      const cap = []; for(const s of ST){ const w = s.w / 2, p = (o, h) => [s.x + s.dx * -0.02 - s.dz * o, h, s.z + s.dz * -0.02 + s.dx * o], a = p(-w, 0), b = p(w, 0), c = p(w, HC), d = p(-w, HC); for(const t of [a, b, c, a, c, d]) cap.push(...t); }
      const cg = new THREE.BufferGeometry(); cg.setAttribute("position", new THREE.Float32BufferAttribute(cap, 3)); capM = add(g, cg, new THREE.MeshBasicMaterial({ color: 0xb9b5ab, side: THREE.DoubleSide, fog: false }), "cap");
      escBuild(inn, bcol); evBuild(g); top = g; rootG().add(g); g.visible = true; root.updateMatrixWorld(true); return g; }).catch(e => { console.warn("chika top", e); topP = null; topFail = performance.now(); }); return topP; }
  let capM = null, topFail = -1e9, mallFail = -1e9, mallN = 0;
  function loadMall(){ if(mallP) return mallP; mallP = Promise.all([meta(), inflate("mall"), img("lmB", false, false), ...["floor", "plaza", "ceil", "slat", "wall", "wood", "goods"].map(n => img(n, n !== "plaza" && n !== "goods"))]).then(([J, buf, lm, ...T]) => {
      const K = {}; ["floor", "plaza", "ceil", "slat", "wall", "wood", "goods"].forEach((n, i) => { K[n] = baked(T[i], lm); }); K.col = baked(null, lm);
      const g = new THREE.Group(); g.name = "chikaMall"; for(const q of J.mall) add(g, geoOf(buf, 0, q, false), q.m === "glow" ? glowM() : q.m === "sign" ? signM : q.m === "glass" ? glassM : K[q.m], q.m); 
      { const R = J.grid, a = new Uint8Array(buf, R.o, R.n), out = new Uint8Array(R.w * R.h); let p = 0, i = 0; while(i < R.n){ let v = 0, k = 0, b; const c = a[i++]; do { b = a[i++]; v |= (b & 127) << k; k += 7; } while(b & 128); out.fill(c, p, p + v); p += v; } grid = out; gi = R; }
      blobs(g); mall = g; rootG().add(g); g.visible = false; root.updateMatrixWorld(true); return g; }).catch(e => { console.warn("chika mall", e); mallP = null; mallFail = performance.now(); mallN++; }); return mallP; }
  // ---------- 看板の絵（ふつうの字。ロゴの写しはしない） ----------
  function signTex(J){
    const [AW, AH] = J.atlas, LV = LVf(), K = LV >= 3 ? 0.375 : LV >= 1 ? 0.5 : renderer.capabilities.maxTextureSize >= 8192 ? 1 : 0.5, cv = document.createElement("canvas"); cv.width = Math.round(AW * K); cv.height = Math.round(AH * K); const c = cv.getContext("2d"); if(!c) return new THREE.CanvasTexture(cv); c.scale(K, K);
    const JP = "'Hiragino Sans','Noto Sans JP','Noto Sans CJK JP','Yu Gothic','Meiryo',sans-serif", MIN = "'Hiragino Mincho ProN','Noto Serif JP','Noto Serif CJK JP','Yu Mincho',serif";
    const FN = [["600", "Georgia,'Times New Roman',serif"], ["400", "'Helvetica Neue',Arial,sans-serif"], ["700", "'Helvetica Neue',Arial,sans-serif"], ["500", "'Century Gothic','Avenir Next','Trebuchet MS',sans-serif"], ["400", "Georgia,'Times New Roman',serif"], ["700", JP], ["600", MIN]];
    const fit = (t, x, y, w, wt, px, fam) => { let p = px; c.font = wt + " " + p + "px " + fam; const m = c.measureText(t).width || 1; if(m > w){ p = p * w / m; c.font = wt + " " + p.toFixed(1) + "px " + fam; } c.fillText(t, x, y); return Math.min(m, w); };
    const PO = [["冬の岡山", "いちごと白桃のスイーツ", "#8c2f39", "#f7e6dc"], ["晴れの国おかやま", "地下でつながる 69 の店", "#1d5a8c", "#e6f0f6"], ["WINTER SALE", "12.26 START", "#16181c", "#f3f1ec"], ["路面電車で行こう", "岡山駅前から 東山・清輝橋へ", "#7a1f1c", "#f6efdd"], ["岡山デニム", "倉敷・児島の手しごと", "#22324f", "#e9e6de"], ["後楽園の冬", "朝の庭を歩く", "#2f5140", "#eef0e4"], ["あったかい一杯", "駅の地下でひと休み", "#4a2f1f", "#f3e6d2"], ["春をさがしに", "新しい服と、新しい靴", "#b3677a", "#faeef0"]];
    for(const s of J.signs){ const [x, y, w, h] = s.r; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.textBaseline = "middle";
      if(s.k === "poster"){ const i = +s.t % 8, [a, b, bg, fg] = PO[i]; c.fillStyle = fg; c.fillRect(x, y, w, h); c.fillStyle = bg; c.fillRect(x, y, w, h * 0.62); let sd = i * 97 + 13; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
          c.globalAlpha = 0.5; for(let k = 0; k < 16; k++){ c.fillStyle = `hsl(${(i * 47 + k * 11) % 360},${45 + r() * 30}%,${55 + r() * 25}%)`; c.beginPath(); const px = x + r() * w, py = y + h * (0.08 + r() * 0.46), q = w * (0.05 + r() * 0.16); if(i % 3 === 0) c.arc(px, py, q, 0, 7); else if(i % 3 === 1) c.ellipse(px, py, q * 1.5, q * 0.45, r() * 3, 0, 7); else { c.moveTo(px, py - q); c.lineTo(px + q, py + q * 0.8); c.lineTo(px - q, py + q * 0.8); } c.fill(); } c.globalAlpha = 1;
          c.textAlign = "center"; c.fillStyle = "#fff"; fit(a, x + w / 2, y + h * 0.5, w * 0.86, "700", w * 0.17, i % 2 ? MIN : JP); c.fillStyle = bg; fit(b, x + w / 2, y + h * 0.73, w * 0.86, "600", w * 0.085, JP); fit("岡山一番街", x + w / 2, y + h * 0.9, w * 0.5, "700", w * 0.07, JP); }
      else { c.fillStyle = s.bg; c.fillRect(x, y, w, h); c.fillStyle = s.fg;
        if(s.k === "shop"){ c.textAlign = "center"; const [wt, fam] = FN[s.f]; fit(s.t, x + w / 2, y + h * 0.53, w * 0.92, wt, h * (s.f >= 5 ? 0.66 : 0.74), fam); }
        else if(s.k === "num"){ c.textAlign = "center"; fit(s.t, x + w / 2, y + h * 0.54, w * 0.8, "700", h * 0.8, "Arial,sans-serif"); }
        else { let px = x + h * 0.28; if(s.ic) px = icon(c, s.ic, x + h * 0.16, y + h * 0.12, h * 0.76, s.fg, s.bg) + h * 0.16; if(s.ar) arrow(c, x + w - h * 0.62, y + h / 2, h * 0.62, s.ar, s.fg); const mw = x + w - px - (s.ar ? h * 1.05 : h * 0.2); c.textAlign = "left"; c.fillStyle = s.fg;
          if(s.s){ fit(s.t, px, y + h * 0.37, mw, "700", h * 0.46, JP); c.globalAlpha = 0.85; fit(s.s, px, y + h * 0.81, mw, "500", h * 0.2, "Arial," + JP); c.globalAlpha = 1; } else fit(s.t, px, y + h * 0.53, mw, "700", h * 0.6, JP); } }
      c.restore(); }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.LinearEncoding; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; }
  function arrow(c, x, y, s, k, fg){ c.save(); c.translate(x, y); c.rotate({ U: -Math.PI / 2, D: Math.PI / 2, L: Math.PI, R: 0 }[k] || 0); c.fillStyle = fg; c.beginPath(); c.moveTo(s * 0.5, 0); c.lineTo(s * 0.02, -s * 0.46); c.lineTo(s * 0.02, -s * 0.16); c.lineTo(-s * 0.5, -s * 0.16); c.lineTo(-s * 0.5, s * 0.16); c.lineTo(s * 0.02, s * 0.16); c.lineTo(s * 0.02, s * 0.46); c.closePath(); c.fill(); c.restore(); }
  function icon(c, k, x, y, s, fg, bg){ c.save(); c.translate(x, y); c.fillStyle = fg; c.strokeStyle = fg; c.lineWidth = s * 0.07; const P = (cx, skirt) => { c.beginPath(); c.arc(cx, s * 0.16, s * 0.1, 0, 7); c.fill(); c.beginPath(); if(skirt){ c.moveTo(cx - s * 0.06, s * 0.29); c.lineTo(cx + s * 0.06, s * 0.29); c.lineTo(cx + s * 0.2, s * 0.66); c.lineTo(cx - s * 0.2, s * 0.66); } else c.rect(cx - s * 0.13, s * 0.29, s * 0.26, s * 0.36); c.fill(); c.fillRect(cx - s * 0.1, s * 0.64, s * 0.08, s * 0.3); c.fillRect(cx + s * 0.02, s * 0.64, s * 0.08, s * 0.3); };
    if(k === "wcm") P(s * 0.45, false); else if(k === "wcf") P(s * 0.45, true);
    else if(k === "train"){ c.beginPath(); c.rect(s * 0.14, s * 0.08, s * 0.68, s * 0.64); c.fill(); c.fillStyle = bg; c.fillRect(s * 0.23, s * 0.2, s * 0.5, s * 0.22); c.beginPath(); c.arc(s * 0.3, s * 0.57, s * 0.055, 0, 7); c.arc(s * 0.66, s * 0.57, s * 0.055, 0, 7); c.fill(); c.fillStyle = fg; c.fillRect(s * 0.06, s * 0.84, s * 0.84, s * 0.07); }
    else if(k === "bus"){ c.fillRect(s * 0.12, s * 0.12, s * 0.72, s * 0.64); c.fillStyle = bg; c.fillRect(s * 0.2, s * 0.24, s * 0.56, s * 0.24); c.fillStyle = fg; c.fillRect(s * 0.18, s * 0.76, s * 0.14, s * 0.12); c.fillRect(s * 0.64, s * 0.76, s * 0.14, s * 0.12); }
    else if(k === "ticket"){ c.strokeRect(s * 0.08, s * 0.26, s * 0.8, s * 0.46); c.fillRect(s * 0.24, s * 0.44, s * 0.48, s * 0.1); }
    else if(k === "ev"){ c.strokeRect(s * 0.14, s * 0.06, s * 0.66, s * 0.86); arrow(c, s * 0.34, s * 0.48, s * 0.42, "U", fg); arrow(c, s * 0.6, s * 0.48, s * 0.42, "D", fg); }
    else if(k === "exit"){ c.strokeRect(s * 0.4, s * 0.08, s * 0.44, s * 0.82); c.beginPath(); c.arc(s * 0.3, s * 0.2, s * 0.09, 0, 7); c.fill(); c.beginPath(); c.moveTo(s * 0.28, s * 0.32); c.lineTo(s * 0.2, s * 0.56); c.lineTo(s * 0.06, s * 0.86); c.moveTo(s * 0.2, s * 0.56); c.lineTo(s * 0.38, s * 0.86); c.moveTo(s * 0.26, s * 0.38); c.lineTo(s * 0.46, s * 0.5); c.stroke(); }
    c.restore(); return x + s * 0.92; }
  // ---------- エスカレーター ----------
  let escM = null; const EL = [];
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _y = new THREE.Vector3(0, 1, 0);
  function escBuild(g, mat){ let n = 0; for(const s of ST) for(const e of s.esc){ const len = e.r1 - 1.4 + 2.0; EL.push({ s, e, n: Math.ceil(len / 0.4), q: new THREE.Quaternion().setFromAxisAngle(_y, Math.atan2(s.dx, s.dz)) }); n += Math.ceil(len / 0.4); }
    const b = new THREE.BoxGeometry(1.0, 0.34, 0.4), col = new Float32Array(24 * 3), N3 = b.attributes.normal.array, P3 = b.attributes.position.array; for(let i = 0; i < 24; i++){ if(P3[i * 3 + 1] < 0) P3[i * 3 + 1] = P3[i * 3 + 2] > 0 ? 0.0 : -0.10;   /* 裏は、段の下の斜めの板より上に収める（隣の店の壁の上から見えていた） */ const t = N3[i * 3 + 1] > 0.5, v = t ? 0.30 : 0.2; col[i * 3] = v; col[i * 3 + 1] = v * 1.02; col[i * 3 + 2] = v * 1.05; } b.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); if(x){ x.fillStyle = "#c4c8cc"; x.fillRect(0, 0, 64, 64); x.fillStyle = "#6d7276"; for(let i = 2; i < 64; i += 4) x.fillRect(i, 0, 2, 64); x.fillStyle = "#ffe14a"; x.fillRect(0, 0, 64, 5); x.fillRect(0, 0, 3, 64); x.fillRect(61, 0, 3, 64); } const t = new THREE.CanvasTexture(c); t.encoding = THREE.LinearEncoding;
    escM = new THREE.InstancedMesh(b, new THREE.MeshBasicMaterial({ map: t, vertexColors: true, color: new THREE.Color(2.4, 2.4, 2.4), fog: false, toneMapped: false }), n); escM.name = "chika_escSteps"; escM.frustumCulled = false; g.add(escM); escAnim(0); }
  function escAnim(t){ if(!escM) return; let k = 0; for(const E of EL){ const { s, e, n } = E, off = ((e.dir * 0.5 * t) % 0.4 + 0.4) % 0.4; for(let i = 0; i < n; i++){ const r = 0.6 + i * 0.4 + off, h0 = eprof(s, r), top = clamp(h0, 0, s.rise) - (r < 0.95 || r > e.r1 + 0.1 ? 0.45 : 0);   /* 両端では櫛の板の下へもぐる */ _p.set(s.x + s.dx * r - s.dz * e.o, top - 0.175, s.z + s.dz * r + s.dx * e.o); _m.compose(_p, E.q, _s); escM.setMatrixAt(k++, _m); } } escM.instanceMatrix.needsUpdate = true; }
  // ---------- エレベーター ----------
  function evBuild(g){ const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false })), LM = c => new THREE.MeshLambertMaterial({ color: c });
    for(const e of EV){ e.g = new THREE.Group(); e.g.position.set(e.x, 0, e.z); e.g.rotation.y = Math.atan2(e.dx, e.dz); g.add(e.g); const cab = e.cab = new THREE.Group(); e.g.add(cab); const P = (m, x, y, z) => { m.position.set(x, y, z); cab.add(m); };
      P(box(1.84, 0.06, 1.84, 0x77736b), 0, -0.02, 0); P(box(1.84, 0.05, 1.84, 0xe9e7e1), 0, 2.3, 0); P(box(1.2, 0.02, 1.2, 0xfffaf0), 0, 2.27, 0); P(box(1.84, 2.3, 0.05, 0xc3c0b8), 0, 1.15, -0.9); P(box(0.05, 2.3, 1.84, 0xb3b1aa), -0.9, 1.15, 0); P(box(0.05, 2.3, 1.84, 0xb3b1aa), 0.9, 1.15, 0); for(const q of [-0.72, 0.72]) P(box(0.36, 2.3, 0.05, 0xc3c0b8), q, 1.15, 0.89); P(box(0.03, 0.05, 1.5, 0x8d8f92), 0.85, 0.9, 0); P(box(0.03, 0.05, 1.5, 0x8d8f92), -0.85, 0.9, 0); P(box(0.02, 0.5, 0.2, 0x33363a), 0.86, 1.2, 0.6);
      e.dr = [0, 1].map(k => [-1, 1].map(q => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.12, 0.04), k ? LM(0xaeb4b8) : new THREE.MeshBasicMaterial({ color: 0x9ea3a7, fog: false, toneMapped: false })); m.position.set(q * 0.28, (k ? e.rise : 0) + 1.06, k ? 1.04 : 0.98); e.g.add(m); { const v = new THREE.Mesh(new THREE.BoxGeometry(0.012, 2.12, 0.046), new THREE.MeshBasicMaterial({ color: 0x3a3d40, fog: false, toneMapped: false })); v.position.x = -q * 0.275; m.add(v); } return m; })); } }
  const player = { x: 0, y: 0, z: 0, on: false };
  function evTick(dt){ if(!player.on) return; const [X, Z] = toL(player.x, player.z), h = player.y - FY;
    for(const e of EV){ const [r, o] = rs(e, X, Z), near = Math.abs(o) < 1.6 && r > -1.2 && r < 3.4, lv = h > e.rise / 2 ? 1 : 0, inC = Math.abs(o) < 0.85 && Math.abs(r) < 0.9 && Math.abs(h - e.y) < 0.6, at = k => Math.abs(e.y - k * e.rise) < 0.01;
      if(!near && at(e.want) && e.door[0] + e.door[1] < 0.01) { e.t = 0; continue; }
      if(inC){ if(!e.inC){ e.inC = 1; e.t = 0; } e.t += dt; if(e.t > 1.6 && !e.moved && Math.abs(r) < 0.75){ e.want = at(1) ? 0 : 1; e.moved = 1; } } else { e.inC = 0; if(!near || Math.abs(r) > 1.3) e.moved = 0; if(near && Math.abs(h - lv * e.rise) < 1) e.want = lv; }
      const go = !at(e.want), k = go ? -1 : e.want; for(const q of [0, 1]){ const w = q === k && (near || inC) ? 1 : 0; e.door[q] = clamp(e.door[q] + Math.sign(w - e.door[q]) * dt * 1.2, Math.min(w, e.door[q]), Math.max(w, e.door[q])); }
      if(go && e.door[0] + e.door[1] < 0.01){ const y0 = e.y, tg = e.want * e.rise; e.v = Math.min(1.1, e.v + dt * 0.9, Math.sqrt(2 * 0.7 * Math.abs(tg - e.y)) + 0.05); e.y += clamp(tg - e.y, -e.v * dt, e.v * dt); if(inC) e.carry = e.y - y0; } else { e.v = 0; e.carry = 0; }
      if(e.cab){ e.cab.position.y = e.y; for(const q of [0, 1]) e.dr[q].forEach((m, i) => { m.position.x = (i ? 1 : -1) * (0.28 + e.door[q] * 0.52); }); } } }
  // ---------- 歩く人と、足もとの影 ----------
  let crowdC = null, bl = null; let NW = 0; const WK = [];
  function blobs(g){ const LV = LVf(); NW = LV >= 3 ? 8 : LV >= 1 ? 14 : 26; const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); if(x){ const q = x.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, "rgba(0,0,0,.42)"); q.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }
    const p = new THREE.PlaneGeometry(0.85, 0.85); p.rotateX(-Math.PI / 2); bl = new THREE.InstancedMesh(p, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false }), NW + 1); bl.frustumCulled = false; bl.count = 0; bl.renderOrder = 1; g.add(bl); }
  function crowdInit(){ if(crowdC !== null || typeof Peds === "undefined" || typeof HumanKit === "undefined" || !HumanKit.ok) return; try { crowdC = Peds.crowd(NW, { indoor: true, plainIdle: true }); } catch(e){ console.warn("chika crowd", e); crowdC = false; } let sd = 4242; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; const L = META.lanes;
    for(let i = 0; i < NW; i++){ const l = L[i % L.length], len = hyp(l[2] - l[0], l[3] - l[1]); WK.push({ l, len, s: r() * len, d: 1, v: 1.0 + r() * 0.45, ph: r() * 6, stop: 0, seed: Math.floor(r() * 1e5), o: (r() - 0.5) * 1.1 }); } }
  const _w = new THREE.Vector3();
  function crowdTick(dt){ if(crowdC === null) crowdInit(); const [PX, PZ] = toL(player.x, player.z); let n = 0; const put = (X, Z) => { if(!bl) return; _p.set(X, 0.03, Z); _m.compose(_p, _q.identity(), _s); bl.setMatrixAt(n++, _m); }; if(player.on && Math.abs(player.y - FY) < 0.4) put(PX, PZ);
    if(crowdC){ let k = 0; for(const w of WK){ if(!w.looked){ w.looked = 1; crowdC.look(k, { seed: w.seed }); } const dx = (w.l[2] - w.l[0]) / w.len, dz = (w.l[3] - w.l[1]) / w.len; let t = w.s, X = w.l[0] + dx * t - dz * w.o, Z = w.l[1] + dz * t + dx * w.o, go = 1;
        { const ax = PX - X, az = PZ - Z, f = (ax * dx + az * dz) * w.d, side = Math.abs(-ax * dz + az * dx); if(f > 0 && f < 1.3 && side < 0.6 && player.on && player.y < FY + 1) go = 0; } if(w.stop > 0){ w.stop -= dt; go = 0; }
        if(go){ const ds = w.v * dt, nt = w.s + ds * w.d, NX = w.l[0] + dx * nt - dz * w.o, NZ = w.l[1] + dz * nt + dx * w.o; if(nt > w.len || nt < 0 || cell(NX + dx * w.d * 0.5, NZ + dz * w.d * 0.5) !== 1){ w.d = -w.d; w.stop = 0.6 + (w.seed % 4); go = 0; } else { w.s = nt; X = NX; Z = NZ; w.ph = (w.ph + ds * 6.2831853 / crowdC.cycle(k, 1)) % 6.2831853; } }
        const [x, z] = toW(X, Z), yaw = Math.atan2((dx * VX - dz * UX) * w.d, (dx * VZ - dz * UZ) * w.d); _w.set(x, FY, z); _q.setFromAxisAngle(_y, yaw); _m.compose(_w, _q, _s); crowdC.set(k, _m, w.ph, go); put(X, Z); k++; } crowdC.commit(k); }
    if(bl){ bl.count = n; bl.instanceMatrix.needsUpdate = true; } }
  // ---------- 毎こま ----------
  function solid(x, z, y){ if(OFF || x < -200 || x > 10 || z < -120 || z > 125 || y > FY + 9) return false; const [X, Z] = toL(x, z); for(const s of ST){ const [r, o] = rs(s, X, Z); if(r > s.RO - 0.25 && r < s.L + 0.1 && Math.abs(o) < s.w / 2 + 0.25) return true; } for(const e of EV){ const [r, o] = rs(e, X, Z); if(Math.abs(o) < 1.15 && Math.abs(r) < 1.15) return true; } return false; }
  let tipT = -1e9, act = 0, skyT = 0, deep = false, near = false, under = false, quiet = 0;
  function tick(dt, cam, P){   // P: 歩いている人の位置（徒歩・生活で、外に居る時だけ）
    if(OFF) return; const walkM = typeof PMODE !== "undefined" && PMODE === "walk", c = cam.position, d = hyp(clamp(c.x, -185, 0) - c.x, clamp(c.z, -100, 110) - c.z), now = performance.now(); near = d < 420 && c.y < 260;
    player.on = !!P; if(P){ player.x = P.x; player.y = P.y; player.z = P.z; }
    if(near && !topP && now - topFail > 20000 && (typeof S === "undefined" || window.__playReady || DRAW.gate === false || d < 200)) loadTop();
    if(typeof Car !== "undefined") Car.hard = P ? null : solid;   // 車を運転している間（生活モードの自分の車も）は、囲いとエレベーターに当たるようにする。歩く時は walk が細かく見る
    if(walkM && d < 25 && !mallP && now - mallFail > 20000) loadMall();
    if(P && !grid && mallN > 1 && P.y < FY + 1 && below(P.x, P.z, P.y) && Walk.life && Walk.life.teleport){ mallN = 0; const s = ST.find(q => q.n === "28"), p = toW(s.x + s.dx * (s.L + 1.4), s.z + s.dz * (s.L + 1.4)); Walk.life.teleport(p[0], p[1], undefined, FY + s.rise); }   // 地下の形をどうしても読めない時は、地上へ戻す
    if(P && !grid && walkM && (topP || topFail > 0) && now - tipT > 6000 && P.y < FY + 1.2 && P.x > -200 && P.x < 10 && P.z > -120 && P.z < 125 && Walk.nav && Walk.nav.toast){ tipT = now; Walk.nav.toast("駅の地下を読み込んでいます。少し待ってください"); }
    U.uCkN.value = top && near ? NH : 0; if(root) root.visible = near; if(!top) return;
    const pp = P || c, dn = P ? below(P.x, P.z, P.y) : false; let mouth = 99; { const [X, Z] = toL(pp.x, pp.z); for(const s of ST){ const [r, o] = rs(s, X, Z); mouth = Math.min(mouth, hyp(Math.max(0, r - s.L, -r), Math.max(0, Math.abs(o) - s.w / 2))); } for(const e of EV) mouth = Math.min(mouth, hyp(X - e.x, Z - e.z) - 1.5); }
    if(mall){ const v = walkM && (dn || mouth < 10 || c.y < FY + 3.4 && d < 5); mall.visible = v; capM.visible = !v; if(v){ crowdTick(dt); act = 1; } else if(act){ act = 0; if(crowdC) crowdC.commit(0); } }
    if(dn || mouth < 60 || !walkM && d < 60) escAnim(now / 1000); evTick(dt);
    deep = !!(mall && mall.visible && P && dn && isDeep(c)); { const [X, Z] = toL(c.x, c.z); under = !!(mall && mall.visible && P && dn && c.y < FY + 3.2 && cell(X, Z)); } low = !!(walkM && P && (dn || stairAt(P.x, P.z, P.y)));
    { const w = dn ? clamp((FY + 4.4 - pp.y) / 3.6, 0, 1) : 0; if(Math.abs(w - quiet) > 0.02 || (w !== quiet && (w === 0 || w === 1))){ quiet = w; if(typeof Snd !== "undefined" && Snd.under) Snd.under(w); } }   // 下りるほど、街の音が遠くなる

    if((skyT -= dt) < 0 && typeof hemi !== "undefined"){ skyT = 0.5; if(!light.save){ const k = hemi.intensity * 1.05 + sun.intensity * 0.35; if(sgnM) sgnM.emissiveIntensity = 0.35 + 0.5 * clamp(1 - k / 0.8, 0, 1); LU.uSkyL.value.copy(hemi.color).lerp(new THREE.Color(1, 1, 1), 0.35).multiplyScalar(Math.pow(Math.max(0.01, k), 1.6)); } } }
  /* カメラが地下の奥に居て、階段の口から外が見えない時（その間は街を描かない）。
     カメラから口へまっすぐ引いた線が、下の天井の端（r=1）と口の手前の端（r=RO）の下をくぐり、段の上を通って外へ出られるなら「見える」 */
  const waiting = (x, z, y) => !OFF && !grid && y < FY + 1 && below(x, z, y);   // 地下に居るのに、まだ地下の形が読めていない（その場で待つ間）
  const PRF = ST.map(s => { const a = []; for(let r = 0; r <= s.L; r += 0.5) a.push(Math.min(prof(s, r), s.esc.length ? eprof(s, r) : 99)); return a; });
  function seesOut(s, k, r, o, h){ if(r > s.L || r < -14) return false; const w = s.w / 2; if(Math.abs(o) > w + 0.3 + Math.max(0, -r) * (w * 2 / s.RO)) return false; if(r > 0.9) return true;
    const hi = Math.min((HC - h) / (1 - r), (slabY(s) - h) / (s.RO - r)) + 0.03; let lo = -9; const P = PRF[k]; for(let i = Math.max(0, Math.ceil(r / 0.5) + 1); i < P.length; i++) lo = Math.max(lo, (P[i] - h) / (i * 0.5 - r)); return lo < hi; }
  function isDeep(c){ if(c.y > FY + 3.3) return false; const [X, Z] = toL(c.x, c.z), h = c.y - FY; if(!cell(X, Z)) return false; for(let k = 0; k < ST.length; k++){ const [r, o] = rs(ST[k], X, Z); if(seesOut(ST[k], k, r, o, h)) return false; } for(const e of EV){ const [r, o] = rs(e, X, Z); if(Math.abs(o) < 1.2 && Math.abs(r) < 1.4) return false; } return true; }
  /* 描く直前と直後（Post.render を囲む）。地下の奥では、地下と人のほかは描かない。人には地下の明かりを当てる */
  const hid = [], light = { save: null };
  let inP = null;
  /* 道の白線などは、路面とのちらつきを防ぐために手前へずらして描いている（polygonOffset の傾きの分）。階段の途中や地下からは路面を真横から見るので、
     ずれがとても大きくなり、壁の手前に白い点が並んで見えた。地下と階段に居る間だけ、傾きの分を止める */
  let low = false, poL = [], poT = -1e9; const poS = [];
  function poOff(){ const now = performance.now(); if(now - poT > 1500){ poT = now; const S0 = new Set(); scene.traverseVisible(o => { const m = o.material; if(!m) return; if(Array.isArray(m)){ for(const q of m) if(q && q.polygonOffset && q.polygonOffsetFactor < 0) S0.add(q); } else if(m.polygonOffset && m.polygonOffsetFactor < 0) S0.add(m); }); poL = [...S0]; }
    for(const m of poL){ poS.push(m, m.polygonOffsetFactor); m.polygonOffsetFactor = 0; } }
  function pre(){ if(low && !deep) poOff(); if(under && inP === null && typeof Post !== "undefined"){ inP = !!Post.indoor; Post.indoor = true; } if(under && !deep) for(const o of scene.children) if(o.visible && !o.frustumCulled && (o.isLineSegments || o.name === "snowflakes")){ o.visible = false; hid.push(o); }   // 雨と雪は地下に降らない   // 夜の街の強いにじみを、明るい地下にかけない
    if(!deep || !root) return; const L = scene.children; for(let i = 0; i < L.length; i++){ const o = L[i]; if(!o.visible || o === root || o.userData.deepOk || o.isLight || o.userData.hk || o.isCamera) continue; o.visible = false; hid.push(o); }
    if(!light.save && typeof hemi !== "undefined"){ light.save = [hemi.intensity, hemi.color.getHex(), hemi.groundColor.getHex(), sun.intensity]; hemi.intensity = 0.92; hemi.color.setHex(0xfff6ea); hemi.groundColor.setHex(0x9a948a); sun.intensity = 0.12; } }
  function post(){ for(let i = 0; i < poS.length; i += 2) poS[i].polygonOffsetFactor = poS[i + 1]; poS.length = 0; if(inP !== null){ Post.indoor = inP; inP = null; } for(const o of hid) o.visible = true; hid.length = 0; if(light.save){ const s = light.save; hemi.intensity = s[0]; hemi.color.setHex(s[1]); hemi.groundColor.setHex(s[2]); sun.intensity = s[3]; light.save = null; } }
  function draw(f){ pre(); try { f(); } finally { post(); } }   // 描画が途中で止まっても、隠した物と光を必ず戻す
  // ---------- 後ろから見る視点: 地下と階段で、壁・天井・段にめり込まない所まで寄せる ----------
  /* 出口の看板は口のすぐ手前の 2.37m に下がっている。その前後では、看板の下をくぐる高さまでカメラを下げる。店先の帯（2.36m）と、棚（約 2.05m）も同じ */
  const byFront = (X, Z) => { if(!META || !META.fr) return false; for(const f of META.fr){ const dx = f[2] - f[0], dz = f[3] - f[1], l2 = dx * dx + dz * dz, t = clamp(((X - f[0]) * dx + (Z - f[1]) * dz) / l2, 0, 1), a = X - f[0] - dx * t, b = Z - f[1] - dz * t; if(a * a + b * b < 0.16) return true; } return false; };
  const mouthHi = (r, o, s) => r > -1.4 && r < 0.6 && Math.abs(o) < s.w / 2 + 0.3;
  function air(X, Z, h, own, via){   // その所の [床, 天井]。居られない所は null。own = いま居る階段、via = 口から入ろうとしている階段（下の店から天井を抜けて段の上へ出ないように、ほかの階段の中は使わない）
    for(const s of ST){ const [r, o] = rs(s, X, Z); if(Math.abs(o) > s.w / 2 - 0.12 || r < -0.35) continue; if(r < 0){ if(h < HC + 0.9) return [0, 2.2]; continue; } if(r <= s.L){ const l = lane(s, r, o), hi = r < 0.6 ? 2.2 : r < 1 ? 2.2 + (r - 0.6) * 1.5 : r < s.RO ? Math.min(slabY(s), HC + (r - 1) * 2) : Math.min(s.rise + 2.2, slabY(s) + (r - s.RO) * 2); let lo = l.h; if(s.esc.length && r > 0.6) for(const e of s.esc){ const q = Math.abs(Math.abs(o - e.o) - 0.62); if(q < 0.24) lo = Math.max(lo, eprof(s, r) + 0.8); } if(own === s || via === s && h > l.h - 1.2 && h < Math.max(hi, HC) + 0.9) return [lo, hi]; } else if(own === s && r < s.L + 5) return [s.rise, 99]; }
    if(own){ const [r, o] = rs(own, X, Z); if(r > 0 && r < own.L && Math.abs(o) < own.w / 2 + 0.6) return null; }   // 階段の途中で見上げても、段の真下の店へは入らない
    if(h < HC + 1.2 && cell(X, Z)){ let hi = hcAt(X, Z); if(META && META.lo) for(const q of META.lo) if(X > q[0] - 0.3 && X < q[2] + 0.3 && Z > q[1] - 0.3 && Z < q[3] + 0.3) hi = Math.min(hi, q[4]); for(const s of ST){ const [r, o] = rs(s, X, Z); if(mouthHi(r, o, s)) hi = 2.2; } if(hi > 2.36 && byFront(X, Z)) hi = 2.36; return [cell(X, Z) === 2 ? 1.85 : 0, hi]; }
    return null; }
  const inCab = (x, z, y) => { if(OFF) return false; const e = evAt(...toL(x, z)); return !!e && Math.abs(e[1]) < 0.86 && Math.abs(e[2]) < 0.86 && Math.abs(y - FY - e[0].y) < 0.8; };
  function cam(fx, fy, fz, px, py, pz){ if(OFF || !grid && !top || !below(fx, fz, fy) && !stairAt(fx, fz, fy) && !inCab(fx, fz, fy)) return null; const [X0, Z0] = toL(fx, fz), [X1, Z1] = toL(px, pz), h0 = fy - FY, H0 = h0 + 1.5, H1 = py - FY, hit = stairHit(X0, Z0, h0, 0), own = hit && hit[0]; let X = X0, Z = Z0, H = H0, cu = own; const n = 16;
    const mouth = (a, b) => { for(const s of ST){ const [r, o] = rs(s, a, b); if(r > -1.2 && r < 0.5 && Math.abs(o) < s.w / 2 + 0.1) return s; } return null; };
    /* 上る時: 下の口の低い天井をくぐってまで後ろに付くと、足もとしか映らない。上るにつれて、視点も口を通って階段の中へ入って来る */
    let rMin = own && h0 > 0.4 ? Math.min(1.25, -2.8 + (h0 - 0.4) * 3.4) : -1e9;
    if(own && hit[1] > own.RO){ const u = clamp((h0 + 2.15 - slabY(own)) / 0.9, 0, 1), rp = hit[1]; if(u > 0) rMin = Math.max(rMin, Math.min(rp - 1.4, rp - 3.5 + (own.RO + 3.7 - rp) * u)); }   // 垂れ壁に自分の頭が隠れる前に、口の手前へ寄る
    for(let i = 1; i <= n; i++){ const t = i / n, x = X0 + (X1 - X0) * t, z = Z0 + (Z1 - Z0) * t; let h = H0 + (H1 - H0) * t; if(rMin > -9){ const r = rs(own, x, z)[0]; if(r < rMin && r < hit[1]) break; } const via = cu || mouth(X, Z), a = air(x, z, h, cu, via); if(!a) break; const m = 0.16; let ok = true; for(const [p, q] of [[m, 0], [-m, 0], [0, m], [0, -m]]) if(!air(x + p, z + q, h, cu, via)){ ok = false; break; } if(!ok) break; h = Math.max(Math.min(Math.max(h, a[0] + 0.45), a[1] - 0.2), 0.3); X = x; Z = z; H = h; if(via){ const [r, o] = rs(via, x, z); cu = r > 0 && r < via.L + 5 && Math.abs(o) < via.w / 2 ? via : r < 0 ? null : cu; } }
    if(X === X0 && Z === Z0) H = Math.min(H0 + 0.1, H1 > H0 ? H0 + 0.1 : H0); const w = toW(X, Z); return [w[0], FY + H, w[1]]; }
  /* 階段を出てすぐは、後ろの視点が囲いの屋根の上へ抜けて自分が隠れないよう、屋根の下に置く。離れるにつれて上がる */
  function roof(fx, fz, fy, px, pz){ if(OFF || fx < -190 || fx > 12 || fz < -110 || fz > 120 || Math.abs(fy - FY - 4.6) > 2) return null; const [X, Z] = toL(fx, fz); for(const s of ST){ const [r, o] = rs(s, X, Z); if(r < s.L - 0.2 || r > s.L + 5 || Math.abs(o) > s.w / 2 + 0.8) continue; const [A, B] = toL(px, pz), [q, v] = rs(s, A, B); if(q > s.RO - 0.6 && q < s.L + 1.2 && Math.abs(v) < s.w / 2 + 0.5) return FY + s.rise + 2.0 + Math.max(0, q - s.L + 0.3) * 1.2; } return null; }
  /* 地下から地上へ出る道（徒歩のナビ用）。いまの場所から、歩いて行ける階段ごとに { pts:[[x,y,z]…], len, n } 。地下の外なら null、まだ読めていなければ [] */
  /* to = [x, z] なら、地下の中のその場所までの道だけ */
  function* routes(x, z, y, to){ if(OFF || !Number.isFinite(y)) return null; let [X, Z] = toL(x, z); const h0 = y - FY; if(!inBB(X, Z)) return null; if(Math.abs(h0) < 0.75 && !cell(X, Z)){ const e = evAt(X, Z); if(e){ X = e[0].x + e[0].dx * 1.7; Z = e[0].z + e[0].dz * 1.7; } }   // エレベーターの中からは、扉の前へ出てから
    const hit = stairHit(X, Z, h0, 0.25), out = [];
    const mid = s => (s.so[0] + s.so[1]) / 2, P = (s, r) => { const o = mid(s), w = toW(s.x + s.dx * r - s.dz * o, s.z + s.dz * r + s.dx * o); return [w[0], FY + prof(s, clamp(r, 0, s.L)), w[1]]; };
    const up = (s, r0) => { const a = []; for(let r = r0; r < s.L; r += 0.6) a.push(P(s, r)); a.push(P(s, s.L + (s.n === "4" ? 0.7 : 1.25))); return a; }, len = p => { let l = 0; for(let i = 1; i < p.length; i++) l += hyp(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]); return l; };
    if(hit && to){ const s = hit[0], r0 = Math.min(hit[1], s.L), a = []; for(let r = r0 - 0.6; r > 0; r -= 0.6) a.push(P(s, r)); a.push(P(s, -0.6)); const b = a[a.length - 1]; b[1] = FY; const R = yield* routes(b[0], b[2], FY, to); if(!R || !R.length) return R; const pts = [[x, y, z], ...a.slice(0, -1), ...R[0].pts]; return [{ pts, len: len(pts), n: "" }]; }   // 階段の途中からは、下りて行く
    if(hit){ const p = [[x, y, z], ...up(hit[0], Math.max(0, hit[1]))]; return [{ pts: p, len: len(p), n: hit[0].n }]; }
    if(Math.abs(h0) > 0.75) return null; if(!mallP) loadMall(); if(!grid) return []; if(!cell(X, Z)) return null;
    const st = 0.3, w = Math.ceil((BB[2] - BB[0]) / st), hh = Math.ceil((BB[3] - BB[1]) / st), cx = i => BB[0] + (i % w + 0.5) * st, cz = i => BB[1] + (Math.floor(i / w) + 0.5) * st, id = (X, Z) => Math.floor((X - BB[0]) / st) + w * Math.floor((Z - BB[1]) / st);
    // 歩く人の体（世界の東西南北に 4 点、ななめに 4 点）が、棚や柱に触れない所。Walk の歩きと同じ向きで見る
    const B8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]].map(([a, b]) => [a * VX + b * VZ, -(a * UX + b * UZ)]), free = (X, Z, m) => { if(cell(X, Z) !== 1) return false; for(const [a, b] of B8) if(cell(X + a * m, Z + b * m) !== 1 || cell(X + a * m * 0.6, Z + b * m * 0.6) !== 1) return false; return true; }, ok = new Uint8Array(w * hh); for(let i = 0; i < ok.length; i++){ const a = cx(i), b = cz(i); ok[i] = free(a, b, 0.25) && !EV.some(e => { const [r, o] = rs(e, a, b); return Math.abs(o) < 1.3 && Math.abs(r) < 1.45; }) ? free(a, b, 0.75) ? 2 : free(a, b, 0.34) ? 1 : 3 : 0;   // 3 = 狭い戸口（ほかに道が無い時だけ通る）
      if((i & 16383) === 0) yield; }
    const clr = (X, Z, x, z) => { const n = Math.ceil(hyp(x - X, z - Z) / 0.06); for(let k = 1; k < n; k++){ const a = X + (x - X) * k / n, b = Z + (z - Z) * k / n; if(cell(a, b) !== 1) return false; if(k > 3) for(const [p, q] of B8) if(cell(a + p * 0.2, b + q * 0.2) !== 1) return false; } return true; };
    const snap = (X, Z) => { const L = []; for(let r = -8; r <= 8; r++) for(let q = -8; q <= 8; q++){ const i = id(X + r * st, Z + q * st); if(ok[i]) L.push([hyp(cx(i) - X, cz(i) - Z), i]); } L.sort((a, b) => a[0] - b[0]); for(const [, i] of L) if(clr(X, Z, cx(i), cz(i))) return i; return L.length ? L[0][1] : -1; };   // 棚の向こう側ではなく、まっすぐ行ける所
    const s0 = snap(X, Z); if(s0 < 0) return []; const D0 = new Float32Array(w * hh).fill(1e9), pr = new Int32Array(w * hh).fill(-1), BK = [[s0]]; D0[s0] = 0; const NB = [[1, 1], [-1, 1], [w, 1], [-w, 1], [w + 1, 1.414], [w - 1, 1.414], [1 - w, 1.414], [-w - 1, 1.414]]; let n = 0;
    for(let b = 0; b < BK.length; b++){ const L = BK[b]; if(!L) continue; for(const i of L){ if(Math.floor(D0[i] / 0.3) < b) continue; if((++n & 4095) === 0) yield; for(const [d, l] of NB){ const j = i + d; if(!ok[j]) continue; if(ok[j] !== 2 && ok[i] !== 2 && !free((cx(i) + cx(j)) / 2, (cz(i) + cz(j)) / 2, ok[i] === 3 || ok[j] === 3 ? 0.25 : 0.32)) continue; const c = D0[i] + l * st * (ok[j] === 2 ? 1 : ok[j] === 1 ? 1.6 : 6); if(c < D0[j] - 1e-4){ D0[j] = c; pr[j] = i; const k = Math.floor(c / 0.3); (BK[k] || (BK[k] = [])).push(j); } } } }
    const see = (a, b) => { const d = hyp(b[0] - a[0], b[1] - a[1]), m = Math.ceil(d / 0.15); for(let k = 1; k < m; k++) if(!free(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m, 0.38)) return false; return true; };
    const GO = to ? [[null, ...toL(to[0], to[1])]] : ST.map(s => { const o = mid(s); return [s, s.x - s.dx * 0.6 - s.dz * o, s.z - s.dz * 0.6 + s.dx * o]; });
    for(const [s, gx, gz] of GO){ const e = snap(gx, gz); if(e < 0 || D0[e] > 1e8) continue; const Q = []; for(let i = e; i >= 0; i = pr[i]) Q.push([cx(i), cz(i)]); Q.reverse(); const T = [Q[0]]; for(let i = 1, a = 0; i < Q.length; i++) if(i === Q.length - 1 || i - a > 60 || !see(Q[a], Q[i + 1])){ T.push(Q[i]); a = i; } yield;
      const p = [[x, y, z], ...T.map(q => { const v = toW(q[0], q[1]); return [v[0], FY, v[1]]; }), ...(s ? up(s, 0) : [[to[0], FY, to[1]]])]; out.push({ pts: p, len: len(p), n: s ? s.n : "" }); }
    return out.sort((a, b) => a.len - b.len); }
  // 徒歩のナビで選べる行き先
  const PLACES = OFF ? [] : [["岡山一番街（岡山駅の地下街）", OV[0], OV[1], "地下街", "おかやまいちばんがい いちばんがい ちかがい ちか"], ["さんすて岡山 地下改札口の前", ...(() => { let a = 0, b = 0; for(const q of HL){ a += q[0]; b += q[1]; } return [a / HL.length, b / HL.length]; })(), "駅ビルの地下", "さんすておかやま さんすて ちかかいさつ ちか かいさつ"]].map(([n, X, Z, lab, yo]) => { const w = toW(X, Z); return { n, x: w[0], y: FY, z: w[1], c: 7, lab, yo }; });
  // 場所の名前（地下のどの店の前か）
  function shopNear(x, z, y, R){ if(!META || !below(x, z, y)) return null; const [X, Z] = toL(x, z); let b = null, bd = R || 3; for(const s of META.shops) for(const f of s.f){ const d = hyp(f[0] - X, f[1] - Z); if(d < bd){ bd = d; b = s; } } return b; }
  const inHall = (X, Z) => inPoly(HL, X, Z);
  /* 街を歩く人の線（[x,z,x,z,…]）が、階段の囲いやエレベーターを通る所を、まわりを回る線に直す。端が囲いの中なら null（その線は使わない） */
  const BOX = [...ST.map(s => [s, s.RO - 0.95, s.L + 0.9, s.w / 2 + 0.95]), ...EV.map(e => [e, -1.7, 2.3, 1.75])];
  function bend(P){ if(OFF) return P; const n = P.length / 2; let on = false; for(let i = 0; i < n && !on; i++) on = P[i * 2] > -200 && P[i * 2] < 10 && P[i * 2 + 1] > -120 && P[i * 2 + 1] < 125; if(!on) return P;
    let Q = []; for(let i = 0; i < n; i++){ const x = P[i * 2], z = P[i * 2 + 1]; if(i){ const a = Q[Q.length - 1], L = hyp(x - a[0], z - a[1]), k = Math.ceil(L / 0.4); for(let j = 1; j < k; j++) Q.push([a[0] + (x - a[0]) * j / k, a[1] + (z - a[1]) * j / k, 1]); } Q.push([x, z]); }
    let ch = false; for(const [s, r0, r1, w] of BOX){ const R = Q.map(q => { const [X, Z] = toL(q[0], q[1]); return rs(s, X, Z); }), ins = R.map(([r, o]) => r > r0 && r < r1 && Math.abs(o) < w); if(!ins.some(Boolean)) continue; if(ins[0] || ins[ins.length - 1]) return null; ch = true;
      const C = [[r0, -w], [r1, -w], [r1, w], [r0, w]], W = [r1 - r0, 2 * w], T = 2 * (W[0] + W[1]);   // まわりの長さで表す
      const par = ([r, o]) => { const d = [Math.abs(o + w), Math.abs(r - r1), Math.abs(o - w), Math.abs(r - r0)], k = d.indexOf(Math.min(...d)); r = clamp(r, r0, r1); o = clamp(o, -w, w); return k === 0 ? r - r0 : k === 1 ? W[0] + o + w : k === 2 ? W[0] + W[1] + r1 - r : 2 * W[0] + W[1] + w - o; }, cp = [0, W[0], W[0] + W[1], 2 * W[0] + W[1]];
      const N = []; for(let i = 0; i < Q.length; i++){ if(!ins[i]){ N.push(Q[i]); continue; } let j = i; while(ins[j]) j++; const a = par(R[i]), b = par(R[j - 1]), f = ((b - a) % T + T) % T, dir = f <= T / 2 ? 1 : -1, len = dir > 0 ? f : T - f, V = cp.map((c, k) => [(((c - a) * dir) % T + T) % T, k]).filter(v => v[0] < len).sort((x, y) => x[0] - y[0]); for(const [, k] of V){ const [r, o] = C[k]; N.push(toW(s.x + s.dx * r - s.dz * o, s.z + s.dz * r + s.dx * o)); } i = j - 1; }
      Q = N; }
    if(!ch) return P; const O = []; Q.forEach((q, i) => { if(i && i < Q.length - 1 && q[2]){ const a = O.slice(-2), b = Q[i + 1]; if(Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) < 0.02) return; } O.push(q[0], q[1]); }); return O; }
  /* 街の建物の形のうち、広場の屋根の細い柱（30cm）が口の中や上り口の真ん前に立つ所だけ消す（小さい三角を柱ごとに集めて、まん中の位置で決める） */
  const CLR = [...ST.map(s => [s, s.RO - 0.55, s.L + 2.2, s.w / 2 + 0.5]), ...EV.map(e => [e, -1.4, 2.6, 1.4])];
  function trim(c, q){ const o = c.origin, sc = c.scale; if(OFF || Math.abs(o[0] + 90) > 700 || Math.abs(o[2]) > 700) return; const G = []; const N = c.count / 3;
    for(let t = 0; t < N; t++){ let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for(let k = 0; k < 3; k++){ const x = o[0] + q[t * 9 + k * 3] * sc, z = o[2] + q[t * 9 + k * 3 + 2] * sc; if(x < x0) x0 = x; if(x > x1) x1 = x; if(z < z0) z0 = z; if(z > z1) z1 = z; } if(x0 < -190 || x1 > 0 || z0 < -115 || z1 > 115 || x1 - x0 > 0.42 || z1 - z0 > 0.42) continue;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; let g = G.find(g => Math.abs((g.x0 + g.x1) / 2 - cx) < 0.32 && Math.abs((g.z0 + g.z1) / 2 - cz) < 0.32); if(!g){ const [X, Z] = toL(cx, cz); if(!CLR.some(([s, a, b, w]) => { const [r, p] = rs(s, X, Z); return r > a - 0.5 && r < b + 0.5 && Math.abs(p) < w + 0.5; })) continue; G.push(g = { x0, x1, z0, z1, t: [] }); } g.x0 = Math.min(g.x0, x0); g.x1 = Math.max(g.x1, x1); g.z0 = Math.min(g.z0, z0); g.z1 = Math.max(g.z1, z1); g.t.push(t); }
    for(const g of G){ if(g.x1 - g.x0 > 0.6 || g.z1 - g.z0 > 0.6) continue; const [X, Z] = toL((g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2); if(CLR.some(([s, a, b, w]) => { const [r, p] = rs(s, X, Z); return r > a && r < b && Math.abs(p) < w; })) for(const t of g.t) for(let k = 3; k < 9; k++) q[t * 9 + k] = q[t * 9 + k - 3]; } }
  // 本当は地下にある店（岡山一番街の店）の看板が、近くの地上の建物に付いていた物。地下に本物の場所ができたので、地上には出さない
  const DUP = new Set(["o97133dce-df7f", "o0d813c1e-ec20", "ob2eaa522-c8a2"]), dup = it => !OFF && DUP.has(it.id);
  return { dup, OFF, D, U, inHall, routes, PLACES, solid, bend, trim, HEAD, GLSL, cut, waiting, inBox, floor, walk, ceil, belt, stairAt, below, inCab, keepOut, tick, pre, post, draw, roof, cam, toL, toW, shopNear, loadTop, loadMall, FY, get deep(){ return deep; }, get ready(){ return !!mall; }, get meta(){ return META; }, get ST(){ return ST; }, get EV(){ return EV; }, prof, get grid(){ return grid && { grid, gi }; }, get mall(){ return mall; }, get root(){ return root; } };
})();
