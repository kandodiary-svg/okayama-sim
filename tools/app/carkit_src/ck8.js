  /* ================= 絵 =================
     どれもここで描いた物。運賃の表は、遊びの中で実際に使う運賃（app が FARE に入れる）から書く */
  let FARE = { base: 700, baseM: 1100, step: 100, stepM: 250, night: 1.2 };
  const yen = (n) => Math.round(n).toLocaleString("ja-JP") + "円";
  function drawAtlas(g) {
    g.fillStyle = "#888"; g.fillRect(0, 0, AW, AH); const at = (k, f) => { const [x, y, w, h] = AT[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, bg = (w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
    at("lcd:ac", (w, h) => { bg(w, h, "#07090b"); txt(g, "24.0", 62, 34, 40, "#cfe6ef"); txt(g, "°C", 118, 26, 20, "#cfe6ef"); txt(g, "AUTO", 170, 18, 17, "#8fd0a0"); txt(g, "A/C", 172, 46, 17, "#e0b060"); g.fillStyle = "#9fc4d4"; for (let i = 0; i < 6; i++) g.fillRect(208 + i * 7, 48 - i * 5, 5, 6 + i * 5); });
    at("haz", (w, h) => { bg(w, h, "#1c1e20"); g.strokeStyle = "#d8402e"; g.lineJoin = "round"; for (const [s, l] of [[1, 5], [0.55, 4]]) { g.lineWidth = l; g.beginPath(); const c = h * 0.60; g.moveTo(w / 2, c - 24 * s); g.lineTo(w / 2 + 25 * s, c + 16 * s); g.lineTo(w / 2 - 25 * s, c + 16 * s); g.closePath(); g.stroke(); } });
    at("prnd", (w, h) => { bg(w, h, "#101214"); ["P", "R", "N", "D", "B"].forEach((t, i) => txt(g, t, w / 2, h * (i + 0.5) / 5 + 2, 36, i === 3 ? "#ffb35a" : "#e2e5e2")); });
    // 車検の印の裏（車内側）: 満了の年月。点検の丸い印
    at("shaken", (w, h) => { bg(w, h, "#e9eef0"); g.fillStyle = "#3f78b8"; g.fillRect(0, 0, w, 24); txt(g, "自動車検査証の", w / 2, 13, 13, "#fff"); txt(g, "有効期間の満了する日", w / 2, 37, 11, "#26323c"); txt(g, "令和 10 年", w / 2, 60, 19, "#1d2730"); txt(g, "6 月 14 日", w / 2, 88, 21, "#1d2730"); });
    at("tenken", (w, h) => { bg(w, h, "#dfe6ea"); g.fillStyle = "#e9edf0"; g.beginPath(); g.arc(w / 2, h / 2, 56, 0, 7); g.fill(); g.strokeStyle = "#5f7f98"; g.lineWidth = 4; g.stroke(); txt(g, "次の点検", w / 2, 40, 16, "#26323c"); txt(g, "10 年 6 月", w / 2, 66, 18, "#1d2730"); });
    at("radio", (w, h) => { bg(w, h, "#131517"); g.fillStyle = "#0a0b0c"; g.fillRect(52, 6, 150, 7); g.fillStyle = "#1d3a2a"; rrect(g, 52, 20, 150, 38, 4); g.fill(); txt(g, "FM  76.8", 127, 40, 25, "#9be8b0"); for (let i = 0; i < 6; i++) { g.fillStyle = "#33383c"; rrect(g, 50 + i * 26, 64, 23, 14, 3); g.fill(); txt(g, String(i + 1), 61 + i * 26, 72, 11, "#dfe3e0"); } for (let i = 0; i < 3; i++) { g.fillStyle = "#33383c"; rrect(g, 6, 10 + i * 24, 38, 19, 3); g.fill(); txt(g, ["電源", "選局", "CD"][i], 25, 20 + i * 24, 12, "#dfe3e0"); } g.fillStyle = "#2a2e31"; g.beginPath(); g.arc(300, h / 2, 30, 0, 7); g.fill(); g.fillStyle = "#33383c"; rrect(g, 212, 12, 46, 24, 3); g.fill(); rrect(g, 212, 46, 46, 24, 3); g.fill(); txt(g, "∧", 235, 25, 15, "#dfe3e0"); txt(g, "∨", 235, 59, 15, "#dfe3e0"); });
    at("etc", (w, h) => { bg(w, h, "#17191b"); txt(g, "ETC", 40, 21, 24, "#cfd4d6"); g.fillStyle = "#0c0d0e"; g.fillRect(76, 16, 76, 8); });
    // 乗務員証: 顔は輪郭だけの絵、名前は架空
    at("idcard", (w, h) => { bg(w, h, "#f3f1e8"); g.fillStyle = "#2e5a94"; g.fillRect(0, 0, w, 34); txt(g, "乗務員証", w / 2, 18, 22, "#fff"); g.fillStyle = "#c9d4dc"; g.fillRect(12, 46, 74, 92); g.fillStyle = "#3a3f45"; g.beginPath(); g.arc(49, 82, 19, 0, 7); g.fill(); g.beginPath(); g.ellipse(49, 140, 33, 30, 0, Math.PI, 0); g.fill(); g.fillStyle = "#e2c3a4"; g.beginPath(); g.arc(49, 87, 15, 0, 7); g.fill(); txt(g, "氏名", 100, 60, 14, "#5a636b", "left"); txt(g, "桃山 晴夫", 100, 84, 25, "#1c2329", "left"); txt(g, "登録 第 1207 号", 100, 116, 15, "#2a3238", "left"); txt(g, "安全運転でお送りします", w / 2, 160, 16, "#2e5a94"); });
    at("notice", (w, h) => { bg(w, h, "#fbfaf4"); g.fillStyle = "#1f7a5a"; g.fillRect(0, 0, w, 30); txt(g, "お客さまへ", w / 2, 16, 19, "#fff"); ["後ろの席もシートベルトを", "お締めください", "車内は禁煙です", "お忘れ物にご注意ください"].forEach((t, i) => { if (i !== 1) { g.fillStyle = "#1f7a5a"; g.beginPath(); g.arc(16, 50 + i * 24, 4, 0, 7); g.fill(); } txt(g, t, 28, 51 + i * 24, 15.5, "#23292e", "left", "bold", 200); }); g.strokeStyle = "#b8342a"; g.lineWidth = 5; g.beginPath(); g.arc(204, 146, 15, 0, 7); g.stroke(); g.fillStyle = "#444"; g.fillRect(192, 143, 22, 6); g.beginPath(); g.moveTo(194, 136); g.lineTo(214, 156); g.stroke(); });
    at("pay", (w, h) => { bg(w, h, "#101b2a"); g.fillStyle = "#1c6ea8"; g.fillRect(0, 0, w, 40); txt(g, "お支払い", w / 2, 21, 24, "#fff"); ["交通系 IC", "クレジットカード", "スマホ決済", "現金"].forEach((t, i) => { g.fillStyle = ["#2f8a55", "#3a5f9c", "#a8503a", "#6b6f73"][i]; rrect(g, 12, 54 + i * 42, w - 24, 34, 6); g.fill(); txt(g, t, w / 2, 72 + i * 42, 18, "#fff"); }); txt(g, "カードをかざしてください", w / 2, 238, 13.5, "#bcd2e4"); });
    at("tablet", (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#1c3b63"); q.addColorStop(1, "#0f2038"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = "#f0a53a"; g.beginPath(); g.arc(304, 74, 30, 0, 7); g.fill(); g.fillStyle = "#23405f"; for (const [x, y, ww, hh] of [[210, 120, 34, 74], [250, 96, 26, 98], [282, 130, 42, 64], [330, 110, 28, 84]]) g.fillRect(x, y, ww, hh); g.fillStyle = "#2c6a4c"; g.fillRect(0, 194, w, 46); txt(g, "ようこそ 岡山へ", 24, 46, 30, "#fff", "left"); txt(g, "シートベルトを", 24, 96, 21, "#ffd98a", "left"); txt(g, "お締めください", 24, 124, 21, "#ffd98a", "left"); txt(g, "運賃は前のメーターに出ます", 24, 218, 18, "#fff", "left"); });
    at("fuel", (w, h) => { bg(w, h, "#0b0c0d"); g.fillStyle = "#e6e8e4"; g.fillRect(16, 14, 20, 32); g.fillStyle = "#0b0c0d"; g.fillRect(20, 18, 12, 9); g.fillStyle = "#e6e8e4"; g.fillRect(12, 46, 28, 4); });
    at("tacho", (w, h) => { bg(w, h, "#15181a"); g.fillStyle = "#b9d6a8"; g.fillRect(10, 8, 96, 26); txt(g, "運行 記録中", 58, 22, 15, "#1c2a1a", "center", "bold", 90); for (let i = 0; i < 3; i++) { g.fillStyle = i === 2 ? "#c0392b" : "#50585c"; rrect(g, 114 + i * 21, 10, 17, 22, 3); g.fill(); } });
    at("clip", (w, h) => { bg(w, h, "#b9b7ae"); txt(g, "配送伝票", w / 2, 20, 21, "#20262b"); g.strokeStyle = "#4a5055"; g.lineWidth = 1.5; for (let i = 0; i < 8; i++) { g.strokeRect(10, 38 + i * 24, 26, 24); g.strokeRect(36, 38 + i * 24, 96, 24); g.strokeRect(132, 38 + i * 24, 38, 24); txt(g, String(i + 1), 23, 51 + i * 24, 13, "#20262b"); g.fillStyle = "#777b7d"; g.fillRect(42, 47 + i * 24, 40 + (i * 37) % 44, 5); if (i < 3) txt(g, "済", 151, 51 + i * 24, 15, "#b03a2e"); } });
    at("seat", (w, h) => { bg(w, h, "#f2c81a"); txt(g, "シートベルト着用", w / 2, 32, 26, "#1b1d20", "center", "bold", 220); txt(g, "ドアは運転手が開けます", w / 2, 66, 18, "#1b1d20", "center", "bold", 220); });
    at("farelist", (w, h) => { bg(w, h, "#fbfaf4"); g.fillStyle = "#8a2f2a"; g.fillRect(0, 0, w, 26); txt(g, "運賃のご案内", w / 2, 14, 17, "#fff"); const F = FARE; txt(g, "初乗り " + (F.baseM / 1000).toFixed(1) + "km まで", 12, 42, 14, "#23292e", "left"); txt(g, yen(F.base), w - 12, 42, 16, "#23292e", "right"); txt(g, "その後 " + F.stepM + "m ごと", 12, 64, 14, "#23292e", "left"); txt(g, yen(F.step), w - 12, 64, 16, "#23292e", "right"); txt(g, "深夜・早朝（22〜5時）" + Math.round((F.night - 1) * 10) + "割増", 12, 88, 13.5, "#8a2f2a", "left"); });
  }
  const cvs = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  let atlasT = null, grainT = null, atlasC = null;
  // 画面に出る明るさは「色 × 光」。暗い所がつぶれないよう、絵は描いた色のまま使う
  function atlas() { if (!atlasT) { atlasC = cvs(AW, AH); drawAtlas(atlasC.getContext("2d")); atlasT = new THREE.CanvasTexture(atlasC); atlasT.encoding = THREE.LinearEncoding; atlasT.anisotropy = 4; } return atlasT; }
  // 質感の絵: 赤 = 革・樹脂のしぼ、緑 = 織り目、青 = 起毛（カーペット・天井）
  function grain() { if (grainT) return grainT; const n = 256, c = cvs(n, n), g = c.getContext("2d"), im = g.createImageData ? g.createImageData(n, n) : null; if (!im) return grainT = new THREE.Texture(); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, m = 22, P = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) P.push([(i + 0.15 + rnd() * 0.7) / m, (j + 0.15 + rnd() * 0.7) / m]);
    const N = new Float32Array(n * n); for (let i = 0; i < n * n; i++) N[i] = rnd();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, ci = Math.floor(u * m), cj = Math.floor(v * m); let a = 9, b = 9; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = P[((cj + dj + m) % m) * m + (ci + di + m) % m]; let dx = Math.abs(q[0] - u), dy = Math.abs(q[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy) * m; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const e = ss(0.02, 0.34, b - a), wx = (x >> 2) + (y >> 2), th = 0.5 + 0.5 * Math.cos((x % 4 - 1.5) * 1.3) * ((wx & 1) ? 1 : 0.45), k = (y * n + x), av = (N[k] + N[(k + 1) % (n * n)] + N[(k + n) % (n * n)] + N[(k + n + 1) % (n * n)]) / 4; im.data[k * 4] = 255 * e; im.data[k * 4 + 1] = 255 * clamp(th * 0.75 + N[k] * 0.25, 0, 1); im.data[k * 4 + 2] = 255 * clamp(0.5 + (av - 0.5) * 2.4, 0, 1); im.data[k * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); grainT = new THREE.CanvasTexture(c); grainT.wrapS = grainT.wrapT = THREE.RepeatWrapping; grainT.encoding = THREE.LinearEncoding; grainT.anisotropy = 4; return grainT; }

  /* ================= 材質 =================
     1 台ぶんの全部の部品を 1 つの材質で描く。光は、窓から見える空と地面（点ごとに計算ずみ）、窓から差す日光（窓の形と建物の影）、夜の計器の明かり、室内灯 */
  const GL_OPEN = `
uniform vec4 uE0, uE1, uE2, uE3, uE4, uE5; uniform vec3 uEw;   // uE0: bx by tx ty / uE1: ry z0 y0 zr1 / uE2: z1 y1 zr2 rear / uE3..5: 横の窓
float cgOpen(vec3 p, vec3 d, float s){
  float t = 1e9; int k = 0; float tu = (uE0.x - uE0.z) / (uE0.w - uE0.y), nx = d.x > 0.0 ? 1.0 : -1.0, q, q0;
  q0 = nx * d.x + tu * d.y; if(q0 > 1e-4){ q = (uE0.x + tu * uE0.y - (nx * p.x + tu * p.y)) / q0; if(q < t){ t = q; k = 1; } }
  if(d.y > 1e-4){ q = (uE1.x - p.y) / d.y; if(q < t){ t = q; k = 2; } }
  vec2 n = vec2(uE1.y - uE1.w, uE1.x - uE1.z); q0 = dot(n, d.yz); if(q0 > 1e-5){ q = dot(n, vec2(uE1.z, uE1.y) - p.yz) / q0; if(q < t){ t = q; k = 3; } }
  n = vec2(uE2.z - uE2.x, uE2.y - uE1.x); q0 = dot(n, d.yz); if(q0 > 1e-5){ q = dot(n, vec2(uE2.y, uE2.x) - p.yz) / q0; if(q < t){ t = q; k = 4; } }
  if(k == 0 || k == 2) return 0.0;
  vec3 h = p + d * t; float e = 0.02 + s * 0.12;
  if(k == 1){ float f = (h.y - uE0.y - uEw.x * h.z) / (uE0.w - uE0.y), r = 0.0; float a = smoothstep(0.05 - e, 0.05 + e, f) * (1.0 - smoothstep(0.96 - e, 0.96 + e, f));
    for(int i = 0; i < 3; i++){ vec4 w = i == 0 ? uE3 : i == 1 ? uE4 : uE5; r = max(r, smoothstep(-e, e, h.z - mix(w.x, w.y, f)) * smoothstep(-e, e, mix(w.z, w.w, f) - h.z)); } return a * r; }
  if(k == 3) return smoothstep(-e, e, h.y - uE1.z - 0.02) * smoothstep(-e, e, uE1.x - 0.035 - h.y) * smoothstep(-e, e, uE0.x * 0.93 - abs(h.x));
  return uE2.w * smoothstep(-e, e, h.y - uE2.y - 0.03) * smoothstep(-e, e, uE1.x - 0.035 - h.y) * smoothstep(-e, e, uE0.x * 0.80 - abs(h.x)); }`;
  function material(E, shared) {
    const m = new THREE.MeshPhongMaterial({ color: 0xffffff }), U = { uToCar: { value: new THREE.Matrix4() } }; for (const k in shared) U[k] = shared[k]; m.userData.U = U; m.userData.noPBR = true; m.name = "carInterior"; m.defines = { NO_SNOW: "" }; if (m.extensions) m.extensions.derivatives = true;
    m.onBeforeCompile = (sh) => { for (const k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aC; attribute vec2 aT; attribute vec4 aL; varying vec4 cC; varying vec2 cT; varying vec3 cL; varying vec3 cP; varying vec3 cN; uniform mat4 uToCar;").replace("#include <begin_vertex>", "#include <begin_vertex>\n cC = vec4(aC.rgb / 255.0, aC.a); cT = aT; cL = aL.xyz; cP = (uToCar * vec4(position, 1.0)).xyz; cN = mat3(uToCar) * normal;");
      let f = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec4 cC; varying vec2 cT; varying vec3 cL; varying vec3 cP; varying vec3 cN;
uniform sampler2D uGr; uniform sampler2D uAt; uniform vec3 uEye; uniform vec3 uSun; uniform vec4 uNt; uniform vec4 uDome; uniform float uShBias; uniform float uAge; uniform float uGain;
${GL_OPEN}`);
      for (const k of ["lights_phong_fragment", "lights_fragment_begin", "lights_fragment_maps", "lights_fragment_end", "aomap_fragment", "envmap_fragment", "specularmap_fragment", "normal_fragment_maps", "emissivemap_fragment"]) f = f.replace("#include <" + k + ">", "");
      f = f.replace("vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;", "vec3 outgoingLight = vec3(0.0);")
        .replace("gl_FragColor = vec4( outgoingLight, diffuseColor.a );", `{
  float k = floor(cC.a + 0.5); vec3 N = normalize(cN), N0 = N, V = uEye - cP; float dist = length(V); V /= max(dist, 1e-4); vec3 c = cC.rgb; float emi = 0.0;
  vec3 A = abs(N); vec2 uv = A.y > A.x && A.y > A.z ? cP.xz : A.x > A.z ? cP.zy : cP.xy; float near = 1.0 - smoothstep(0.9, 2.4, dist);
  // 質感ごとの細かい模様・つや（gl: 正面からの映り込み、ro: ぼけ）
  float gl = 0.045, ro = 0.75, sf = 0.8;
  if(k < 0.5){ vec2 q = uv * 13.0; float h = texture2D(uGr, q).r; c *= mix(1.0, 0.86 + 0.20 * h, near); if(near > 0.01){ vec2 dh = vec2(texture2D(uGr, q + vec2(0.006, 0.0)).r - h, texture2D(uGr, q + vec2(0.0, 0.006)).r - h) * near * 0.35; N = normalize(N + (A.y > A.x && A.y > A.z ? vec3(-dh.x, 0.0, -dh.y) : A.x > A.z ? vec3(0.0, -dh.y, -dh.x) : vec3(-dh.x, -dh.y, 0.0))); } }
  else if(k < 1.5){ float w = texture2D(uGr, uv * 7.0).g, b = texture2D(uGr, uv * 1.7).b; float lt = 1.0 - 0.8 * smoothstep(0.35, 0.62, dot(c, vec3(0.3333))); c *= mix(1.0, 0.62 + 0.62 * w, max(near, 0.35) * lt) * (1.0 + (0.10 * b - 0.05) * lt); gl = 0.0; float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0); c *= 1.0 + 0.5 * rim; }
  else if(k < 2.5){ vec2 q = uv * 14.0; float h = texture2D(uGr, q).r; c *= mix(1.0, 0.92 + 0.10 * h, near); if(near > 0.01){ vec2 dh = vec2(texture2D(uGr, q + vec2(0.006, 0.0)).r - h, texture2D(uGr, q + vec2(0.0, 0.006)).r - h) * near * 0.22; N = normalize(N + (A.y > A.x && A.y > A.z ? vec3(-dh.x, 0.0, -dh.y) : A.x > A.z ? vec3(0.0, -dh.y, -dh.x) : vec3(-dh.x, -dh.y, 0.0))); } gl = 0.055; ro = 0.45; sf = 1.0; }
  else if(k < 3.5){ gl = 0.72; ro = 0.10; sf = 0.35; }
  else if(k < 4.5){ gl = 0.07; ro = 0.0; sf = 0.05; }
  else if(k < 5.5){ float b = texture2D(uGr, uv * 5.0).b, b2 = texture2D(uGr, uv * 0.9).b; c *= (0.55 + 0.9 * b) * (0.85 + 0.3 * b2); gl = 0.0; }
  else if(k < 6.5){ float b = texture2D(uGr, uv * 9.0).b; c *= mix(1.0, 0.90 + 0.20 * b, near); gl = 0.0; }
  else if(k < 7.5){ gl = 0.035; ro = 0.7; }
  else if(k < 8.5){ emi = uNt.x; gl = 0.02; }
  else if(k < 9.5){ float b = texture2D(uGr, vec2(cP.x * 0.35 + cP.z * 0.30, (cP.y + cP.z * 0.7) * 5.0)).b, b2 = texture2D(uGr, vec2(cP.x * 0.12 + cP.z * 0.11, (cP.y + cP.z * 0.7) * 1.6)).b; c *= 0.35 + 0.75 * b + 0.55 * b2; gl = 0.06; ro = 0.05; sf = 0.15; }
  else if(k < 10.5){ vec2 q = fract(uv * 170.0) - 0.5; c *= mix(1.0, dot(q, q) < 0.09 ? 0.35 : 1.35, near); }
  else if(k < 11.5){ gl = 0.05; ro = 0.35; sf = 0.5; }
  else { c = texture2D(uAt, cT).rgb * 0.62; gl = 0.03; ro = 0.3; emi = uNt.y * 0.35; }
  if(uAge > 0.0 && k != 4.0){ float d = texture2D(uGr, uv * 0.55 + 0.3).b, e = texture2D(uGr, uv * 2.1).b; float st = smoothstep(0.42, 0.85, d * 0.45 + e * 0.25 + 0.15 * texture2D(uGr, uv * 0.13).b + 0.10); c = mix(c, c * vec3(0.84, 0.81, 0.74), st * uAge * (k == 1.0 || k == 5.0 || k == 6.0 ? 0.36 : 0.25)); if(k < 0.5) c = mix(c, vec3(dot(c, vec3(0.333))) * 1.10 + 0.015, 0.35 * uAge * smoothstep(0.3, 1.0, N0.y)); }
  vec3 sky = vec3(0.6), grd = vec3(0.25), sun = vec3(0.0);
  #if NUM_HEMI_LIGHTS > 0
    sky = hemisphereLights[0].skyColor; grd = hemisphereLights[0].groundColor;
  #endif
  float o1 = cL.x * cL.x, o2 = cL.y * cL.y; vec3 mid = 0.5 * (sky + grd);
  vec3 amb = sky * o1 * 2.8 + grd * o2 * 2.7 + mid * (cL.z * 0.80 + 0.03);
  #if NUM_DIR_LIGHTS > 0
    sun = directionalLights[0].color; float sh = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      if(receiveShadow) sh = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, uShBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);   // 自分の車体の屋根は影に数えない（uShBias: 4.5m ぶん太陽の側へ）
    #endif
    float sg = cgOpen(cP, uSun, 0.0) * smoothstep(0.004, 0.035, o1 + o2) * sh; amb += sun * sh * (0.05 + 0.10 * cL.z) * max(uSun.y, 0.0);   // 差し込んだ日光の照り返し
    amb += sun * (max(dot(N, uSun), 0.0) * sg * 0.92);
  #endif
  amb = amb * uGain + mid * (uGain - 1.0) * 0.22;   // ゲームの画面の仕上げは暗い所が沈むので、そのぶん持ち上げる
  // 夜: 計器と画面の明かり、室内灯
  { vec3 d = uDome.xyz - cP; float l = length(d); amb += vec3(1.0, 0.93, 0.78) * uDome.w * (0.35 + 0.65 * max(dot(N, d / l), 0.0)) / (0.55 + l * l) * (0.25 + 0.75 * cL.z + o1); }
  { vec3 d = vec3(uNt.zw, 0.0) ; vec3 q = vec3(d.x, d.y, uEw.y) - cP; float l = length(q); amb += vec3(0.55, 0.72, 1.0) * uNt.x * 0.045 * max(dot(N, q / l), 0.0) / (0.10 + l * l); }
  vec3 o = c * amb + c * emi;
  if(gl > 0.0){ vec3 r = reflect(-V, N), r0 = reflect(-V, N0); float ndv = clamp(dot(N, V), 0.0, 1.0), fr = gl + (1.0 - gl) * pow(1.0 - ndv, 5.0) * (k == 4.0 || k == 3.0 || k == 9.0 ? 1.0 : 0.40); float op = cgOpen(cP + N0 * 0.01, normalize(mix(r, r0, 0.6)), sf);
    vec3 en = mix(mid * 0.16, mix(grd * 0.9, sky * 1.15, smoothstep(-0.08, 0.10, r.y)), op * (0.35 + 0.65 * smoothstep(0.0, 0.05, o1 + o2)));
    #if NUM_DIR_LIGHTS > 0
      en += sun * sg * pow(max(dot(r, uSun), 0.0), mix(180.0, 14.0, clamp(ro + 0.05, 0.0, 1.0))) * mix(6.0, 0.7, ro);
    #endif
    if(k == 3.0) o = (en + mid * 0.10) * c * 0.95 + c * amb * 0.18; else o += en * fr * (1.0 - ro * 0.7); }
  outgoingLight = o; }
  gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
      sh.fragmentShader = f; };
    m.customProgramCacheKey = () => "carInterior"; return m;
  }
