// three.r128.oka.js: 同じ材質を、ふつうの物と並べた物で使い、出来上がりを待つ間があっても、描いて止まらないか
const pp = require("puppeteer-core"), fs = require("fs"); fs.mkdirSync("out", { recursive: true });
(async () => { const b = await pp.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }); const out = {};
  for (const f of ["old", "new"]) { const p = await b.newPage(); await p.setContent("<canvas width=64 height=64></canvas>"); await p.evaluate(fs.readFileSync("game/three_" + f + ".js", "utf8") + ";window.THREE=window.THREE||THREE");
    out[f] = await p.evaluate(() => { const R = []; let hold = 0; const cv = document.querySelector("canvas"), gl = cv.getContext("webgl2"), ge = gl.getExtension.bind(gl), gp = gl.getProgramParameter.bind(gl);
      gl.getExtension = (n) => n === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: 37297 } : ge(n); gl.getProgramParameter = (p, k) => k === 37297 ? hold <= 0 : gp(p, k);
      const r = new THREE.WebGLRenderer({ canvas: cv, context: gl }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(60, 1, .1, 100); c.position.z = 5; s.add(new THREE.DirectionalLight(0xffffff, 1), new THREE.HemisphereLight()); const m = new THREE.MeshLambertMaterial({ color: 0xff0000 }), g = new THREE.BoxGeometry(); const A = new THREE.Mesh(g, m); s.add(A);
      r.asyncPrograms = true; r.asyncAll = true; const px = () => { const a = new Uint8Array(4); gl.readPixels(32, 32, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); return a[0]; };
      const draw = (n) => { try { r.render(s, c); R.push(n + " ok 赤" + px()); } catch (e) { R.push(n + " 止まった: " + e.message); } };
      draw("ふつうの物"); draw("ふつうの物2"); const B = new THREE.InstancedMesh(g, m, 1); B.setMatrixAt(0, new THREE.Matrix4().makeTranslation(1.6, 0, 0)); s.add(B); hold = 1; draw("並べた物を足す（待つ）"); draw("待つ2"); hold = 0; draw("出来た"); r.asyncAll = false; draw("出来た2"); return R; }); await p.close(); }
  console.log(JSON.stringify(out, null, 1)); fs.writeFileSync("out/log_three.txt", JSON.stringify(out, null, 1)); await b.close(); })();
