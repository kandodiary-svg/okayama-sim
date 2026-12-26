/* 同じ材質を、ふつうの物と並べた物（InstancedMesh）の両方で使い、並べた方のシェーダーの出来上がりを待った後でも、
   ふつうの物を描いて止まらないか（v385 で直した。待つ間に光の変数が外れ、「reading 'direction'」で画面が固まっていた）。
     node tools/tests/three_async_lights_test.js [three のファイル] */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const file = process.argv[2] || path.join(__dirname, "..", "..", "vendor", "three.r128.oka.js");
let hold = false; const U = [["directionalLights[0].direction", 35665], ["directionalLights[0].color", 35665], ["modelViewMatrix", 35676]];
const C = { VERSION: 7938, SHADING_LANGUAGE_VERSION: 35724, ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721, FRAMEBUFFER_COMPLETE: 36053 };
const fn = {
  getParameter: (k) => k === 7938 ? "WebGL 2.0" : k === 35724 ? "WebGL GLSL ES 3.00" : k === 3088 || k === 2978 ? new Int32Array([0, 0, 64, 64]) : 4096,
  getExtension: (n) => n === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: 37297 } : null,
  getContextAttributes: () => ({ alpha: false, antialias: false }), isContextLost: () => false, getSupportedExtensions: () => [],
  getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }), getShaderInfoLog: () => "", getProgramInfoLog: () => "", getError: () => 0,
  getProgramParameter: (p, k) => k === 37297 ? !hold : k === 35718 ? U.length : k === 35721 ? 0 : true, getShaderParameter: () => true,
  getActiveUniform: (p, i) => ({ name: U[i][0], type: U[i][1], size: 1 }), getUniformLocation: (p, n) => ({ n }), getAttribLocation: () => -1, checkFramebufferStatus: () => 36053 };
class WebGL2RenderingContext {}
const gl = new Proxy(new WebGL2RenderingContext(), { get: (t, k) => k in t ? t[k] : k in fn ? fn[k] : k in C ? C[k] : typeof k === "string" && /^[A-Z0-9_]+$/.test(k) ? 1 : typeof k === "string" ? (/^create/.test(k) ? () => ({}) : () => {}) : undefined });
const canvas = { width: 64, height: 64, style: {}, addEventListener(){}, removeEventListener(){}, getContext: () => gl };
const box = { console, WebGL2RenderingContext, document: { createElementNS: () => canvas, createElement: () => canvas }, performance }; box.self = box.window = box; vm.createContext(box); vm.runInContext(fs.readFileSync(file, "utf8"), box); const THREE = box.THREE;
const r = new THREE.WebGLRenderer({ canvas, context: gl }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(60, 1, 0.1, 100); c.position.z = 5; s.add(new THREE.DirectionalLight(0xffffff, 1));
const m = new THREE.MeshLambertMaterial(), g = new THREE.BoxGeometry(); s.add(new THREE.Mesh(g, m)); r.asyncPrograms = true; r.asyncAll = true;
const draw = (n) => { try { r.render(s, c); } catch (e) { console.error("だめ: " + n + ": " + e.message); process.exit(1); } };
draw("はじめ"); draw("2 コマ目"); s.add(new THREE.InstancedMesh(g, m, 1)); hold = true; draw("並べた物を待つ"); draw("待つ間"); hold = false; draw("出来た後"); r.asyncAll = false; draw("遊び始めた後"); console.log("three async lights ok");
