// Run from repository root: node tools/tests/mw_city_cut_test.cjs
// Shader injection and runtime-uniform regression. Geometry/mask coverage is tested separately.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('tools/app/app.js','utf8');
const source=app.slice(app.indexOf('const CityTun = (() => {'),app.indexOf('/* v43: 山の地形'));
function fixture(active,under){
  const MWCUT={tex:null,b:{x:0,y:0,z:0,w:0}}, ctx={NEED:{mw:active},MWCUT,THREE:{Vector4:class{set(){}}},fetch:async()=>({ok:false}),location:{search:''},Chika:{U:{},HEAD:'',GLSL:()=>''},RoadMap:{U:{},mat:()=>{}},RT_U:{},RT_HEAD:'',RT_GLSL:()=>''};
  vm.createContext(ctx);vm.runInContext(source+';globalThis.CT=CityTun;',ctx);
  const mat={userData:{},onBeforeCompile:s=>{s.uniforms.old={value:1};},customProgramCacheKey:()=>'prior'},sh={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};
  ctx.CT.patch(mat,under);mat.onBeforeCompile(sh);
  assert.equal(sh.uniforms.old.value,1);
  assert.equal(sh.vertexShader.match(/varying vec3 vCTW;/g).length,1);
  assert.equal(sh.fragmentShader.includes('uniform sampler2D uMWCut;'),active);
  assert.equal(!!sh.uniforms.uMWCut,active);
  if(active){
    assert.equal(sh.uniforms.uMWCut.value,null);
    const texture={name:'populated-mask'};MWCUT.tex=texture;
    assert.equal(sh.uniforms.uMWCut.value,texture,"late mask replacement must be live");
    assert.equal(sh.uniforms.uMWCutB.value,MWCUT.b,"box changes in-place");
    const f=sh.fragmentShader;
    assert.match(f,/uMWCutB\.z > 0\.0/);assert.match(f,/cu\.x > 0\.0 && cu\.y > 0\.0 && cu\.x < 1\.0 && cu\.y < 1\.0/);
    assert.match(f,/t\.b > 0\.5/);assert.match(f,/vCTW\.y > h \+ 0\.25 && vCTW\.y < h \+ 14\.0/);
    assert.ok(mat.customProgramCacheKey().includes('mwcut398'));
  }else assert.ok(!mat.customProgramCacheKey().includes('mwcut398'));
  // An underlay still does not inherit the unrelated RoadMap discard.
  assert.equal(sh.fragmentShader.includes('texture2D(uRMt, ru)'),!under);
}
for(const active of [false,true])for(const under of [false,true])fixture(active,under);
console.log('mw_city_cut_test ok: active/inactive ground and underlay programs, live texture/box, positive height bounds, existing RoadMap behavior');
