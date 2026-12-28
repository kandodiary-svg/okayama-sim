/* three.js r128（vendor/three.r128.min.js、MIT License）に、重さの原因だった所だけ手を入れた版を作る。
     node tools/work/mkthree.js            → vendor/three.r128.oka.js を書く
     node tools/work/mkthree.js --check    → 今あるファイルが元と手直しから作った物と同じかを確かめる（自動テスト用）
   どの手直しも、元の文字列が「ちょうど 1 か所」見つからなければ止まる（元のファイルが変わった時に、気付かず壊れた物を作らないため）。
   描く絵は変えない。変えるのは、同じ仕事を何度もやり直していた所と、出来上がりを待って画面を止めていた所だけ。 */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const V = path.join(__dirname, "..", "..", "vendor"), SRC = path.join(V, "three.r128.min.js"), OUT = path.join(V, "three.r128.oka.js");
const SRC_SHA256 = "9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2";

const PATCHES = [
  /* 1. InstancedMesh は、描くたびに頂点の並び（最大 10 回ほどの GL 呼び出し）を毎回つなぎ直していた。
        つなぐ先の置き場所（instanceMatrix・instanceColor の GPU の入れ物）が変わった時だけにする */
  ["instanced attributes",
    "!0===r.isInstancedMesh&&(_=!0),null!==x&&n.update(x,34963)",
    "if(!0===r.isInstancedMesh){const t=n.get(r.instanceMatrix),e=r.instanceColor?n.get(r.instanceColor):void 0,i=t?t.buffer:null,s=e?e.buffer:null;(c.okaM!==i||c.okaC!==s)&&(c.okaM=i,c.okaC=s,_=!0)}null!==x&&n.update(x,34963)"],

  /* 2. シェーダーは作り始めた直後に「出来たか」を尋ねており、出来上がるまで画面も読み込みも止まっていた。
        renderer.asyncPrograms が真の間は、裏（GPU の側の別の処理）で作らせ、出来た物から使う */
  /* v399: 裏で作らせる物は、頼む数を絞って順番に頼む（renderer.okaLinks、下の okaLinkQ）。何十個も一度に頼むと、Windows では作る仕事がパソコンの全部の CPU を使い切り、
     そのたびに 1〜2 秒、読み込みもほかの窓も止まっていた（読み込み全体で約 10 秒） */
  ["program check", "const M=b+w+u,S=Pr(a,35633,b+_+h),T=Pr(a,35632,M);if(a.attachShader(x,S),a.attachShader(x,T),void 0!==n.index0AttributeName?a.bindAttribLocation(x,0,n.index0AttributeName):!0===n.morphTargets&&a.bindAttribLocation(x,0,\"position\"),a.linkProgram(x),t.debug.checkShaderErrors){",
    "const M=b+w+u,okV=b+_+h,okI=void 0!==n.index0AttributeName?n.index0AttributeName:!0===n.morphTargets?\"position\":\"\",okP=t.okaLinks?t.okaLinks.take(okV,M,okI):null;null!==okP&&(a.deleteProgram(x),x=okP);const S=null===okP?Pr(a,35633,okV):null,T=null===okP?Pr(a,35632,M):null;" +
    "if(null===okP&&(a.attachShader(x,S),a.attachShader(x,T),okI&&a.bindAttribLocation(x,0,okI),t.asyncPrograms&&t.okaLinks?t.okaLinks.add(x):a.linkProgram(x)),null===okP&&t.debug.checkShaderErrors&&!t.asyncPrograms){"],
  ["program handle", "x=a.createProgram();let _,w,b=n.glslVersion", "x0=0;let x=a.createProgram(),_,w,b=n.glslVersion"],
  /* v399: 同じ計算で数だけが違う材質が、数ごとに別のシェーダーになっていた。透け抜きのしきい値（alphaTest）は、数を uniform で渡して 1 つにまとめる */
  ["alpha test uniform", "n.alphaTest?\"#define ALPHATEST \"+n.alphaTest+(n.alphaTest%1?\"\":\".0\"):\"\",", "okaSnw(t,n)?\"#define OKA_SNOW\":\"\",n.alphaTest?\"uniform float okaAT;\\n#define ALPHATEST okaAT\":\"\","],
  ["alpha test key", "for(let t=0;t<g.length;t++)n.push(e[g[t]]);n.push(t.outputEncoding),n.push(t.gammaFactor)}", "for(let t=0;t<g.length;t++)n.push(\"alphaTest\"===g[t]?!!e.alphaTest:e[g[t]]);n.push(t.outputEncoding),n.push(t.gammaFactor),okaSnw(t,e)&&n.push(\"okaSnow\")}"],
  ["alpha test value", "g&&(y.setValue(pt,\"toneMappingExposure\",f.toneMappingExposure),", "g&&(n.alphaTest&&y.setValue(pt,\"okaAT\",n.alphaTest),y.setValue(pt,\"toneMappingExposure\",f.toneMappingExposure),"],
  /* v399: 積もった雪の計算（app.js の Snow）は、雪の時だけシェーダーに入れる（renderer.okaSnow）。晴れの日も全部の材質に入っていて、1 つ作る時間の 8 割ほどを占めていた。
     切り替わったら、材質ごとに次に描く時に選び直す */
  ["snow pick", "let u=!1;n.version===c.__version?", "let u=void 0!==c.currentProgram&&c.okaSn!==f.okaSnow;n.version===c.__version?"],
  ["snow mark", "function Pt(t,e,n){!0!==e.isScene&&(e=k);const i=Z.get(t),", "function Pt(t,e,n){!0!==e.isScene&&(e=k);const i=Z.get(t);i.okaSn=f.okaSnow;const "],
  ["program ready",
    "return a.deleteShader(S),a.deleteShader(T),this.getUniforms=function(){",
    "const r0=t;this.okaI=okI;return a.deleteShader(S),a.deleteShader(T),this.okaWait=!0===t.asyncPrograms&&null!==a.getExtension(\"KHR_parallel_shader_compile\"),this.okaFrame=-1," +
    "this.isReady=function(t){if(!this.okaWait)return!0;if(this.okaFrame===t)return!1;this.okaFrame=t;if(1===x.okaQ&&!r0.okaLinks.first(x)||!a.getProgramParameter(x,37297))return!1;this.okaWait=!1;" +
    "if(!1===a.getProgramParameter(x,35714))console.error(\"THREE.WebGLProgram: shader error (async): \"+n.shaderName,a.getProgramInfoLog(x));return!0}," +
    "this.getUniforms=function(){"],
  ["program uniforms", "return void 0===E&&(E=new Cr(a,x)),E}", "return void 0===E&&(1===x.okaQ&&r0.okaLinks.now(x),E=new Cr(a,x)),E}"],
  ["program attributes", "this.getAttributes=function(){return void 0===A&&(A=function(t,e){", "this.getAttributes=function(){return void 0===A&&(1===x.okaQ&&r0.okaLinks.now(x),A=function(t,e){"],
  ["program destroy", "i.releaseStatesOfProgram(this),a.deleteProgram(x),this.program=void 0}", "i.releaseStatesOfProgram(this),x.okaQ=1===x.okaQ?3:x.okaQ,x.okaDead=!0,a.deleteProgram(x),this.program=void 0}"],
  ["renderer flags", "this.debug={checkShaderErrors:!0},", "this.debug={checkShaderErrors:!0},this.asyncPrograms=!1,this.asyncAll=!1,this.asyncSkipped=0,this.okaLinks=null,this.okaSnow=!1,"],
  /* 初めて使う材質だけ待たずに飛ばす（次のコマで見直す）。既に描けている材質が光の数などで別のシェーダーに替わる時は、消えて見えないよう今まで通りその場で作る（読み込み画面が覆っている間 = asyncAll は、それも待たない） */
  /* v385: 待つ間に戻る時は、光の版（lightsStateVersion）も忘れさせる。同じ材質を、並べた物（Instanced）とふつうの物の両方で使っていると、
     待っていた方の新しい変数の入れ物（uniforms）に差し替わった後で、前のシェーダーが「何も変わっていない」とみなされ、光がつながらないまま描いて止まっていた（夜・軽い設定の徒歩で、始まった直後に画面が固まる） */
  ["program pending",
    "h=et.acquireProgram(o,l),c.set(l,h),i.uniforms=o.uniforms;const u=i.uniforms;",
    "h=et.acquireProgram(o,l),c.set(l,h),i.uniforms=o.uniforms;if(!0===f.asyncPrograms&&(void 0===i.currentProgram||!0===f.asyncAll)&&!h.isReady(Y.render.frame))return i.okaPend=h,i.__version=-1,i.lightsStateVersion=-1,null;i.okaPend=void 0;const u=i.uniforms;"],
  ["setProgram pending",
    "function It(t,e,n,i){!0!==e.isScene&&(e=k),J.resetTextureUnits();",
    "function It(t,e,n,i){if(!0===f.asyncPrograms){const t=Z.get(n).okaPend;if(void 0!==t&&!t.isReady(Y.render.frame))return f.asyncSkipped++,null}!0!==e.isScene&&(e=k),J.resetTextureUnits();"],
  ["setProgram result", "!0===u&&(p=Pt(n,e,i));let m=!1", "!0===u&&(p=Pt(n,e,i));if(null===p)return f.asyncSkipped++,null;let m=!1"],
  ["draw skip", "o=It(t,e,i,r);q.setMaterial(i,a);", "o=It(t,e,i,r);if(null===o)return;q.setMaterial(i,a);"],
  ["immediate skip", "const i=It(n,e,r,t);q.setMaterial(r),", "const i=It(n,e,r,t);if(null===i)return;q.setMaterial(r),"],

  /* 2b. GPU に送った形の、JavaScript 側の写しを手放せるようにする（app.js の MemTrim）。送った先と版を覚えておき、手放した形は、
         片付け（dispose）の後にもう一度使われても描けるよう、GPU の入れ物をすぐには消さない（使われなくなれば、ブラウザがごみ集めの時に消す） */
  /* 絵を GPU に送った時に知らせる（app.js の TexPack が、写真を圧縮形式に直す）。直した後の絵が送り直される時は、入れ物から作り直す */
  /* v405: 絵を送る時、裏で開いておいた絵（app.js の TexUp が t.okaUp に置く）があれば、それを送る。無ければ今まで通り（その場で開いてから送るので、大きな絵は 0.1〜1.7 秒止まる） */
  ["texture upload", "else n.texImage2D(3553,0,v,d,f,c),e.__maxMipLevel=0;z(i,h)", "else n.texImage2D(3553,0,v,d,f,void 0!==i.okaUp?i.okaUp.take(i,c):c),e.__maxMipLevel=0;z(i,h)"],
  ["texture hook", "z(i,h)&&F(a,i,c.width,c.height),e.__version=i.version,i.onUpdate&&i.onUpdate(i)}function J(", "z(i,h)&&F(a,i,c.width,c.height),e.__version=i.version,n.okaTex&&n.okaTex(i,e),i.onUpdate&&i.onUpdate(i)}function J("],
  ["texture remake", "Y(e,i),n.activeTexture(33984+r),n.bindTexture(a,e.__webglTexture),t.pixelStorei(37440,i.flipY)", "Y(e,i),!0===e.okaPack&&(t.deleteTexture(e.__webglTexture),e.__webglTexture=t.createTexture(),e.okaPack=!1,e.__currentAnisotropy=0),n.activeTexture(33984+r),n.bindTexture(a,e.__webglTexture),t.pixelStorei(37440,i.flipY)"],
  ["buffer handle", "t.bufferData(i,r,s),e.onUploadCallback();let o=5126;", "t.bufferData(i,r,s),e.okaBuf=a,e.okaVer=e.version,e.okaAt=performance.now(),e.onUploadCallback();let o=5126;"],
  ["buffer handle update", "}(s.buffer,e,r),s.version=e.version)", "}(s.buffer,e,r),e.okaVer=s.version=e.version,e.okaAt=performance.now())"],
  /* 17. もう送ってある頂点の並びは、番号の表（WeakMap）を引かずに「送り直しなし」と分かる（1 コマに数千回。okaI = どの表に入れたか） */
  ["buffer quick", "e.isInterleavedBufferAttribute&&(e=e.data);const s=i.get(e);void 0===s?", "e.isInterleavedBufferAttribute&&(e=e.data);if(e.okaI===i&&e.okaVer===e.version&&e.okaBuf)return;e.okaI=i;const s=i.get(e);void 0===s?"],
  ["buffer handle remove", "const n=i.get(e);n&&(t.deleteBuffer(n.buffer),i.delete(e))}", "const n=i.get(e);n&&!0!==e.okaTrim&&(t.deleteBuffer(n.buffer),i.delete(e),e.okaBuf=null)}"],

  /* 3. 1 万個ほどの動かない物の行列を毎コマ計算し直していた。位置・向き・大きさ・親が前と同じなら、前の結果をそのまま使う */
  ["matrix cache",
    "updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)",
    "updateMatrixWorld(t){if(this.matrixAutoUpdate){const t=this.position,e=this.quaternion,n=this.scale,i=this.matrix.elements,r=this.okaT;" +
    "void 0!==r&&r[0]===t.x&&r[1]===t.y&&r[2]===t.z&&r[3]===e._x&&r[4]===e._y&&r[5]===e._z&&r[6]===e._w&&r[7]===n.x&&r[8]===n.y&&r[9]===n.z&&this.okaP===this.parent&&i[12]===t.x&&i[13]===t.y&&i[14]===t.z||" +
    "(this.updateMatrix(),this.okaP=this.parent,void 0===r?this.okaT=[t.x,t.y,t.z,e._x,e._y,e._z,e._w,n.x,n.y,n.z]:(r[0]=t.x,r[1]=t.y,r[2]=t.z,r[3]=e._x,r[4]=e._y,r[5]=e._z,r[6]=e._w,r[7]=n.x,r[8]=n.y,r[9]=n.z))}(this.matrixWorldNeedsUpdate||t)"],
  /* 16. 位置を 1 つ尋ねるだけの updateWorldMatrix（getWorldPosition なども使う）が、親をたどる全部の物に「位置が変わった」の印を付け、次に描く時、街全体の 5,000 個ほどの位置が計算し直しになっていた。本当に変わった時だけ印を付ける */
  ["matrix cache world", "n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),", "n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&okaLocal(this),"],
  /* 4. 車両などの小さな部品は、描く時だけ材質ごとに 1 つへまとめた形（app.js の Batch）で描く。元の部品は場面に置いたまま（ゲームの処理はそのまま触れる）、描く対象からだけ外す */
  /* 19. まとめた車両（app.js の Batch）の中で、描く物が残っていない枝はたどらない（okaBV = 描く物が残っている子だけの一覧） */
  ["one child only", "const r=t.children;for(let t=0,s=r.length;t<s;t++)At(r[t],e,n,i)}", "const r=t.okaOnly||t.okaView||t.okaBV||t.children;for(let t=0,s=r.length;t<s;t++)At(r[t],e,n,i)}"],
  ["one child only shadow", "const l=n.children;for(let t=0,e=l.length;t<e;t++)M(l[t],r,s,a,o)}", "const l=n.okaOnly||n.okaSD||n.okaView||n.okaBV||n.children;for(let t=0,e=l.length;t<e;t++)M(l[t],r,s,a,o)}"],
  /* 18. 動かない物の影を取っておいて使い回す（app.js の ShCache。okaRun が偽を返せば、今まで通り全部描く。okaSD = 動く物だけの一覧） */
  ["shadow cache", "i=u.getFrustum(),M(n,o,u.camera,c,this.type)", "i=u.getFrustum(),void 0!==u.okaRun&&u.okaRun(n,t=>M(t,o,u.camera,c,this.type))||M(n,o,u.camera,c,this.type)"],
  ["hidden part", "function At(t,e,n,i){if(!1===t.visible)return;if(t.layers.test(e.layers))if(t.isGroup)", "function At(t,e,n,i){if(!1===t.visible)return;if(!0!==t.okaHide&&!0!==t.okaShadowOnly&&!okaNone(t)&&t.layers.test(e.layers))if(t.isGroup)"],
  ["hidden part shadow", "function M(n,r,s,a,o){if(!1===n.visible)return;if(n.layers.test(r.layers)&&", "function M(n,r,s,a,o){if(!1===n.visible)return;if(!0!==n.okaHide&&!okaNone(n)&&n.layers.test(r.layers)&&"],
  /* 5. 配列の値（影の行列・窓の一覧・灯火など）は、同じ値でも材質が替わるたびに GPU へ送り直していた（1 コマに数千回）。1 つの値と同じように、変わった時だけ送る */
  ["array cache 1f","function or(t,e){t.uniform1fv(this.addr,e)}","function okaSame(t,e){const n=t.okaA,i=e.length;if(void 0!==n&&n.length===i){let t=0;for(;t<i&&n[t]===e[t];)t++;if(t===i)return!0;for(;t<i;t++)n[t]=e[t];return!1}return t.okaA=Float32Array.from(e),!1}function or(t,e){okaSame(this,e)||t.uniform1fv(this.addr,e)}" +
    /* 1 つも置いていない物は、描く支度（材質の切り替え）もしない。はじめの 240 回だけは、シェーダーを作っておくため今までどおり通す */
    "function okaLocal(o){const t=o.position,e=o.quaternion,n=o.scale,i=o.matrix.elements,r=o.okaT;void 0!==r&&r[0]===t.x&&r[1]===t.y&&r[2]===t.z&&r[3]===e._x&&r[4]===e._y&&r[5]===e._z&&r[6]===e._w&&r[7]===n.x&&r[8]===n.y&&r[9]===n.z&&o.okaP===o.parent&&i[12]===t.x&&i[13]===t.y&&i[14]===t.z||(o.updateMatrix(),o.okaP=o.parent,void 0===r?o.okaT=[t.x,t.y,t.z,e._x,e._y,e._z,e._w,n.x,n.y,n.z]:(r[0]=t.x,r[1]=t.y,r[2]=t.z,r[3]=e._x,r[4]=e._y,r[5]=e._z,r[6]=e._w,r[7]=n.x,r[8]=n.y,r[9]=n.z))}" +
    "function okaMn(t,e){if(\"depth\"===e.shaderID||\"distanceRGBA\"===e.shaderID||!0===e.isRawShaderMaterial||e.glslVersion===it)return t;let n=0;const i=t.replace(/\\bvoid\\s+main\\s*\\(\\s*(?:void)?\\s*\\)/g,()=>(n++,\"void okaMain()\"));return 1!==n?(console.warn(\"okaHdr: main\",n,e.shaderName),t):i+\"\\nuniform float okaHdr;\\nvoid main(){okaMain();gl_FragColor.rgb*=okaHdr;}\\n\"}function okaSnw(t,e){return!0===t.okaSnow&&!0===e.fog&&!!e.useFog&&!e.isRawShaderMaterial&&!(e.defines&&\"NO_SNOW\"in e.defines)}" +
    "function okaNone(t){return 0===t.count&&!0===t.isInstancedMesh&&(t.okaZ=(t.okaZ||0)+1)>240}"],
  ["array cache 2f","function lr(t,e){const n=Oi(e,this.size,2);t.uniform2fv(this.addr,n)}","function lr(t,e){const n=Oi(e,this.size,2);okaSame(this,n)||t.uniform2fv(this.addr,n)}"],
  ["array cache 3f","function cr(t,e){const n=Oi(e,this.size,3);t.uniform3fv(this.addr,n)}","function cr(t,e){const n=Oi(e,this.size,3);okaSame(this,n)||t.uniform3fv(this.addr,n)}"],
  ["array cache 4f","function hr(t,e){const n=Oi(e,this.size,4);t.uniform4fv(this.addr,n)}","function hr(t,e){const n=Oi(e,this.size,4);okaSame(this,n)||t.uniform4fv(this.addr,n)}"],
  ["array cache m9","function dr(t,e){const n=Oi(e,this.size,9);t.uniformMatrix3fv(this.addr,!1,n)}","function dr(t,e){const n=Oi(e,this.size,9);okaSame(this,n)||t.uniformMatrix3fv(this.addr,!1,n)}"],
  ["array cache m16","function pr(t,e){const n=Oi(e,this.size,16);t.uniformMatrix4fv(this.addr,!1,n)}","function pr(t,e){const n=Oi(e,this.size,16);okaSame(this,n)||t.uniformMatrix4fv(this.addr,!1,n)}"],
  /* 6. まとめて置いた物（InstancedMesh: 木・枕木・小物）は、範囲の球（okaBound）が分かっていれば、画面・影・ミラーの範囲の外なら描かない（元は 1 個ぶんの球しか見ないので使えず、いつも全部描いていた） */
  ["instance bound", "intersectsObject(t){const e=t.geometry;return null===e.boundingSphere&&e.computeBoundingSphere(),ri.copy(e.boundingSphere).applyMatrix4(t.matrixWorld),this.intersectsSphere(ri)}",
    /* 11. 画面に入っていても、2〜3 画素にしかならない小さな物と、霧で背景と同じ色になる遠さの物は描かない（決まりは app.js の FarCull。街・ミラーを描く間だけ on） */
    "intersectsObject(t){let e=t.okaBound;if(void 0===e){const n=t.geometry;null===n.boundingSphere&&n.computeBoundingSphere(),e=ri.copy(n.boundingSphere).applyMatrix4(t.matrixWorld)}const n=this.constructor.okaC;return this.intersectsSphere(e)&&!(void 0!==n&&n.on&&n.test(t,e))}"],
  /* 7. まとめて動かす物（人・車）は、置ける数（1 種類 240〜870）の分の入れ物を、使うのが数個でも、毎コマ丸ごと GPU へ送り直していた（岡山駅前で 1 コマに 420 回・4.1MB、使うのは 1% ほど）。
        今使っている数の分だけ送る。okaUp = 送ってある数（無ければ全部）。送り直しの合図なしで数だけ増えた時は、足りない分を足して送る。
        ゲームが送る範囲を自分で決めている物は、その通りに送る（一部しか送っていない物だけは、全部送り直す） */
  ["instance upload",
    "return{update:function(t){const a=i.render.frame,o=t.geometry,l=e.get(t,o);return r.get(l)!==a&&(e.update(l),r.set(l,a)),t.isInstancedMesh&&(!1===t.hasEventListener(\"dispose\",s)&&t.addEventListener(\"dispose\",s),n.update(t.instanceMatrix,34962),null!==t.instanceColor&&n.update(t.instanceColor,34962)),l}",
    "function okaU(t,e){const i=t.isInterleavedBufferAttribute?void 0:n.get(t);if(void 0===i)return t.okaUp=void 0,void n.update(t,34962);const r=t.okaUp,s=Math.min(t.count,Math.ceil(e/(t.meshPerAttribute||1))),a=t.updateRange;" +
    "if(i.version<t.version){if(-1!==a.count)return void 0!==r&&(a.count=-1),t.okaUp=void 0,void n.update(t,34962);if(s>=t.count)return t.okaUp=void 0,void n.update(t,34962);if(t.okaUp=s,0===s)return void(i.version=t.okaVer=t.version);a.offset=0,a.count=s*t.itemSize,n.update(t,34962)}" +
    "else void 0!==r&&s>r&&(t.version++,a.offset=r*t.itemSize,a.count=(s-r)*t.itemSize,n.update(t,34962),a.offset=0,t.okaUp=s>=t.count?void 0:s)}" +
    "return{update:function(t){const a=i.render.frame,o=t.geometry,l=e.get(t,o);if(t.isInstancedMesh){const e=l.attributes;for(const n in e)e[n].isInstancedBufferAttribute&&okaU(e[n],t.count)}return r.get(l)!==a&&(e.update(l),r.set(l,a)),t.isInstancedMesh&&(!1===t.hasEventListener(\"dispose\",s)&&t.addEventListener(\"dispose\",s),okaU(t.instanceMatrix,t.count),null!==t.instanceColor&&okaU(t.instanceColor,t.count)),l}"],
  /* 8. 何度も書き換える物（人・車・列車の位置など）は、GPU が前のコマでまだ使っている入れ物に上書きしようとして、使い終わるまで待たされていた
        （Windows の ANGLE で実測: 岡山駅前の徒歩、標準画質で 1 コマ約 110ms のうち約 50ms が待ち）。上書きせずに、新しい入れ物で渡す。
        v405: 使う分だけ送ると決めてある物（okaUp・okaFit）は、入れ物も使う分（2 の累乗に切り上げ）だけにする。1 コマに約 3.5MB を送り直していた
        一度しか送らない物・大きな物（2MB 超）・添字の並びは、今までどおり */
  ["buffer no wait", "t.bindBuffer(r,e),-1===a.count?t.bufferSubData(r,0,s)", "t.bindBuffer(r,e),34962===r&&i.version>2&&s.byteLength<=2097152?(n&&a.count>0&&0===a.offset&&(!0===i.okaFit||void 0!==i.okaUp)?t.bufferData(r,s,35048,0,Math.min(s.length,1<<32-Math.clz32(a.count-1))):t.bufferData(r,s,35048),a.count=-1):-1===a.count?t.bufferSubData(r,0,s)"],
  /* 15. 動かない物が何百個も入った入れ物は、app.js の StatCull が毎コマ選んだ分（okaView: 画面・影に入る物、okaUM: 位置を計算し直す物）だけを見る。選んだ後に物が足された・消えた時（数 okaUN か最後の物 okaUL が違う）は、全部を計算する。okaFar = 画面の外の遠い電車・バス（VehCull） */
  /* 9. okaStop の付いた物は、中の部品の位置を計算しない（描く距離の外にいる列車。app.js の trainDetail） */
  ["matrix stop", "t=!0);const e=this.children;for(let n=0,i=e.length;n<i;n++)e[n].updateMatrixWorld(t)}", "t=!0);if(!0===this.okaStop||!0===this.okaFar)return;const e=!t&&void 0!==this.okaUM&&this.okaUN===this.children.length&&this.okaUL===this.children[this.okaUN-1]?this.okaUM:!t&&this.okaBV||this.children;for(let n=0,i=e.length;n<i;n++)e[n].updateMatrixWorld(t)}"],
  /* 10. 読み込みの間に、シェーダーをまとめて裏で作らせる所（app.js の ShaderWarm → renderer.compile）で、1 つ作るたびに値の一覧（uniform）を尋ね、出来上がるまで待っていた
         （このため裏で作る意味がなく、Windows の Chrome で実測 37 秒止まっていた）。一覧は、初めて描く時に作る（three.js r15x と同じ直し方） */
  ["lazy uniforms", "const p=h.getUniforms(),m=Cr.seqWithValue(p.seq,u);return i.currentProgram=h,i.uniformsList=m,h}", "return i.currentProgram=h,i.uniformsList=null,h}"],
  ["lazy uniforms use", "const y=p.getUniforms(),x=c.uniforms;", "const y=p.getUniforms(),x=c.uniforms;null===c.uniformsList&&(c.uniformsList=Cr.seqWithValue(y.seq,x));"],
  /* 12. 大きな形は、画面・影・ミラーに入る範囲の三角形だけを描く（app.js の TriCull。形を数百枚ずつの続きに分け、入る続きだけを 1 つの命令で描く）。
         入らない人・車の影も描かない（okaShN = 前から何個までが影の範囲か） */
  ["shadow frustum", "this._frustum=new ai,", "this._frustum=new ai,this._frustum.okaSh=!0,"],
  ["range test", "return this.intersectsSphere(e)&&!(void 0!==n&&n.on&&n.test(t,e))}", "return this.intersectsSphere(e)&&!(void 0!==n&&n.on&&n.test(t,e))&&(void 0===t.okaR||t.okaR.cull(this,t,n))}"],
  ["range pass", "this.renderBufferDirect=function(t,e,n,i,r,s){null===e&&(e=k);", "this.renderBufferDirect=function(t,e,n,i,r,s){const okaS=null===e;null===e&&(e=k);"],
  ["instance count shadow", "if(r.isInstancedMesh)d.renderInstances(y,_,r.count);", "if(r.isInstancedMesh)d.renderInstances(y,_,okaS?void 0!==r.okaShN?Math.min(r.okaShN,r.count):r.count:void 0!==r.okaMainN&&!0===t.okaMain?Math.min(r.okaMainN,r.count):r.count);"],   // okaMainN = 画面に入る物の数（InstNear。影とミラーは全部描く）
  /* v411: 影だけの三角形の並び（人の影は、同じ頂点で三角形の少ない並びを使う） */
  ["shadow index range", "m=n.drawRange.start*u,f=n.drawRange.count*u,", "okaG=okaS&&void 0!==n.okaSh?n.okaSh:n.drawRange,m=okaG.start*u,f=okaG.count*u,"],
  /* v411: 遠い物の簡単な形（app.js の FarShape）: 同じ頂点で、三角形の少ない並び（okaLoIx）を使う。形を片付ける時に、その並びも片付ける */
  ["far index", "let l=n.index;", "let l=!0===r.okaLoOn?r.okaLoIx:n.index;"],
  ["far index dispose", "null!==o.index&&e.remove(o.index);", "null!==o.index&&e.remove(o.index);if(void 0!==o.okaLoAll)for(const t of o.okaLoAll)e.remove(t);"],
  /* v418: 物・形・値の持つ名前の並びをそろえる。後から付ける印（oka…）が物ごとにばらばらで、場面をたどる計算が、物ごとに名前を探し直していた（並びは物で 88 通り、値で 21 通りあった） */
  ["one layout object", "this.renderOrder=0,this.animations=[],this.userData={}}onBeforeRender(){}", "this.renderOrder=0,this.animations=[],this.userData={},this._listeners=this.okaT=this.okaP=this.okaHide=this.okaShadowOnly=this.okaOnly=this.okaView=this.okaBV=this.okaSD=this.okaGB=this.okaZ=this.okaR=this.okaPk=this.okaFog=this.okaBound=this.okaLoOn=this.okaLoIx=this.okaLoD=this.okaShN=this.okaBatchV=this.okaCap=this.okaMainN=this.okaFar=this.okaStop=this.okaTc=void 0}onBeforeRender(){}"],
  ["one layout geometry", "this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){", "this.drawRange={start:0,count:1/0},this.userData={},this._listeners=this.okaRegen=this.okaLoAll=this.okaSh=this.okaUvXZ=this.okaBox=this.okaFrom=this.parameters=this._maxInstanceCount=void 0}getIndex(){"],
  ["one layout attribute", "this.normalized=!0===n,this.usage=et,this.updateRange={offset:0,count:-1},this.version=0,this.onUploadCallback=function(){}}", "this.normalized=!0===n,this.usage=et,this.updateRange={offset:0,count:-1},this.version=0,this.onUploadCallback=okaNop,this.okaI=this.okaBuf=this.okaVer=this.okaAt=this.okaUp=this.okaHold=this.okaKeep=this.okaTrim=this.okaArr=this.okaOne=this.okaOnce=void 0}"],
  ["one layout interleaved", "this.version=0,this.uuid=ct(),this.onUploadCallback=function(){}}", "this.version=0,this.uuid=ct(),this.onUploadCallback=okaNop,this.okaI=this.okaBuf=this.okaVer=this.okaAt=this.okaUp=this.okaHold=this.okaKeep=this.okaTrim=this.okaArr=this.okaOne=this.okaOnce=void 0}"],
  ["shared nop", "const nn=new Lt,rn=new vt;class sn{", "const nn=new Lt,rn=new vt,okaNop=function(){};class sn{"],
  /* v418: まとめて描く形（meshpack.js）の、1 本に色と印が並んだ値を、間をあけて読む */
  ["gl attribute stride", ":m(i),t.bindBuffer(34962,l),v(i,r,c,e,0,0)}else if(\"instanceMatrix\"===e)", ":m(i),t.bindBuffer(34962,l),v(i,r,c,e,s.okaSt||0,s.okaOf||0)}else if(\"instanceMatrix\"===e)"],
  ["range draw", "d.renderInstances(y,_,t)}else d.render(y,_)}}", "d.renderInstances(y,_,t)}else{const t=void 0!==r.okaR&&null===s&&1===u?r.okaR.get(okaS,n,y,_):null;null===t?d.render(y,_):(d.okaMulti(t),void 0!==t.L&&this.okaLo(t.L,l))}}}"],
  /* v411: 遠い区画の簡単な形（TriCull の V.L）を、同じ頂点・別の並びで続けて描く */
  ["range far", "this.renderBufferDirect=function(t,e,n,i,r,s){", "this.okaLo=function(t,e){let n=K.get(t.x);void 0===n&&(K.update(t.x,34963),n=K.get(t.x)),pt.bindBuffer(34963,n.buffer),ht.setMode(4),ht.setIndex(n),ht.okaMulti(t),null!==e&&pt.bindBuffer(34963,K.get(e).buffer)},this.okaLoFree=function(t){K.remove(t)},this.okaAttr=function(t){return K.get(t)},this.renderBufferDirect=function(t,e,n,i,r,s){"],
  ["range arrays", "this.render=function(e,i){t.drawArrays(s,e,i),n.update(i,s,1)},", "this.render=function(e,i){t.drawArrays(s,e,i),n.update(i,s,1)},this.okaMulti=function(i){const r=i.n>2&&e.has(\"WEBGL_multi_draw\")?e.get(\"WEBGL_multi_draw\"):null;if(null!==r)r.multiDrawArraysWEBGL(s,i.s,0,i.c,0,i.n);else for(let e=0;e<i.n;e++)t.drawArrays(s,i.s[e],i.c[e]);n.update(i.t,s,1)},"],
  ["range elements", "this.render=function(e,i){t.drawElements(s,i,a,e*o),n.update(i,s,1)},", "this.render=function(e,i){t.drawElements(s,i,a,e*o),n.update(i,s,1)},this.okaMulti=function(i){const r=i.n>2&&e.has(\"WEBGL_multi_draw\")?e.get(\"WEBGL_multi_draw\"):null;if(null!==r){for(let t=0;t<i.n;t++)i.o[t]=i.s[t]*o;r.multiDrawElementsWEBGL(s,i.c,0,a,i.o,0,i.n)}else for(let e=0;e<i.n;e++)t.drawElements(s,i.c[e],a,i.s[e]*o);n.update(i.t,s,1)},"],
  /* 13. 描く命令の支度の無駄: 影の絵などの一覧（1 つの材質に 1〜2 個）を材質が替わるたびに送り直し、同じ絵が付いている差し込み口も毎回選び直していた。変わった時だけにする */
  ["sampler list cache", "function br(t,e,n){const i=e.length,r=Ui(n,i);t.uniform1iv(this.addr,r);", "function br(t,e,n){const i=e.length,r=Ui(n,i);okaSame(this,r)||t.uniform1iv(this.addr,r);"],
  ["bind if changed", "activeTexture:W,bindTexture:function(e,n){", "activeTexture:W,okaBind:function(e,n,r){const i=P[e];void 0!==i&&i.type===n&&i.texture===r||(W(e),this.bindTexture(n,r))},bindTexture:function(e,n){"],
  ["bind if changed 2d", "n.activeTexture(33984+e),n.bindTexture(3553,r.__webglTexture)}function W(e,r){", "n.okaBind(33984+e,3553,r.__webglTexture)}function W(e,r){"],
  /* 14. 電車・バスは、全体を囲む球（okaGB。app.js の VehCull が毎コマ動かす）が画面・影・ミラーの範囲の外なら、中の数十〜数百の部品を 1 つずつ調べない */
  ["group bound", "function At(t,e,n,i){if(!1===t.visible)return;", "function At(t,e,n,i){if(!1===t.visible||void 0!==t.okaGB&&!F.intersectsSphere(t.okaGB))return;"],
  ["group bound shadow", "function M(n,r,s,a,o){if(!1===n.visible)return;", "function M(n,r,s,a,o){if(!1===n.visible||void 0!==n.okaGB&&!i.intersectsSphere(n.okaGB))return;"],
  /* 66. 描いた絵を置く入れ物（RenderTarget）に okaHdr = k を付けると、そこへ描く色を k 倍して入れる。1 を超える明るさを、
         1 画素 8 バイトの RGBA16F ではなく 4 バイトの RGB10_A2 に入れるため（本人のパソコンで絵 1 枚 51ms → 33ms）。
         読む側（app.js の Post）で 1/k 倍に戻す。掛け算の合成（MultiplyBlending）は、下の色がもう k 倍なので掛けない。深さの絵（影）には足さない。
         okaHdr の無い入れ物と画面へは 1 倍 = 今までと同じ色 */
  ["hdr type", "function ms(t,e,n){const i=n.isWebGL2;return{convert:function(t){let n;", "function ms(t,e,n){const i=n.isWebGL2;return{convert:function(t){let n;if(33640===t)return 33640;"],
  ["hdr clear colour", "return{setMask:function(n){i===n||e||(t.colorMask(n,n,n,n),i=n)}", "return{okaC:r,setMask:function(n){i===n||e||(t.colorMask(n,n,n,n),i=n)}"],
  ["hdr clear", "(void 0===n||n)&&(i|=1024),pt.clear(i)}", "(void 0===n||n)&&(i|=1024);if(null!==_&&_.okaHdr&&16384&i){const t=_.okaHdr,e=q.buffers.color.okaC;pt.clearColor(e.x*t,e.y*t,e.z*t,e.w),pt.clear(i),pt.clearColor(e.x,e.y,e.z,e.w)}else pt.clear(i)}"],
  ["hdr main", "const M=b+w+u,okV=", "const M=b+w+okaMn(u,n),okV="],
  ["hdr uniform", "if(q.useProgram(p.program)&&(m=!0,g=!0,v=!0),n.id!==w", "q.useProgram(p.program)&&(m=!0,g=!0,v=!0);{const t=4!==n.blending&&null!==_&&_.okaHdr||1;p.okaK!==t&&(p.okaK=t,y.setValue(pt,\"okaHdr\",t))}if(n.id!==w"],
  ["hdr program", "this.okaFrame=-1,", "this.okaFrame=-1,this.okaK=0,"],
];

/* シェーダーを裏で作らせる順番待ち。同時に頼むのは max 個まで。x.okaQ: 1 = まだ頼んでいない、0 = 頼んだ、3 = 待っている間に捨てられた。
   add = 頼む、pre = 材質より先に中身だけで作っておく、take = 同じ中身で先に作った物があれば渡す、first = 今描くのに要るので先頭へ（もう頼んであれば真）、now = 待てない所から使う物をその場で頼む */
const LINKQ = `function(gl,max){const q=[],o={max,q,run:[],n:0,tm:0,t:0,ms:[],hit:0,mis:0,p:new Map,
add(x){x.okaQ=1;q.push(x);o.n++;o.pump(!0);o.arm()},
arm(){o.tm||!q.length&&!o.run.length||(o.tm=setTimeout(()=>{o.tm=0;o.pump(!0);o.arm()},8))},
go(x){x.okaQ=0;x.okaT=performance.now();gl.linkProgram(x)},
pump(f){const t=performance.now();if(!q.length&&!o.run.length||!f&&t-o.t<4)return;o.t=t;let r=o.run.filter(x=>!0!==x.okaDead&&!gl.getProgramParameter(x,37297)||(o.ms.push(Math.round(t-x.okaT)),!1));while(r.length<o.max&&q.length){const x=q.shift();if(1!==x.okaQ)continue;o.go(x);r.push(x)}o.run=r},
first(x){const i=q.indexOf(x);i>0&&(q.splice(i,1),q.unshift(x));o.pump();return 1!==x.okaQ},
pre(v,f,i,keep){const k=i+"\\0"+v+"\\0"+f;if(o.p.has(k))return o.p.get(k);const x=gl.createProgram();for(const[t,s]of[[35633,v],[35632,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(x,h);gl.deleteShader(h)}i&&gl.bindAttribLocation(x,0,i);x.okaK=!!keep;o.p.set(k,x);o.add(x);return x},
take(v,f,i){if(!o.p.size)return null;const k=i+"\\0"+v+"\\0"+f,x=o.p.get(k);if(!x){if(!o.hit&&++o.mis>12)for(const[z,y]of o.p)1!==y.okaQ||y.okaK||(y.okaQ=3,y.okaDead=!0,gl.deleteProgram(y),o.p.delete(z));return null}o.hit++;o.p.delete(k);return x},
drop(){let n=0;for(const[k,x]of o.p){if(x.okaK)continue;1===x.okaQ&&(x.okaQ=3);x.okaDead=!0;gl.deleteProgram(x);o.p.delete(k);n++}return n},
ready(x){o.pump();return 1!==x.okaQ&&!!gl.getProgramParameter(x,37297)},
now(x){const i=q.indexOf(x);i>=0&&q.splice(i,1);1===x.okaQ&&o.go(x)}};return o}`;

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
function build() {
  let s = fs.readFileSync(SRC, "utf8");
  if (sha(s) !== SRC_SHA256) throw new Error("vendor/three.r128.min.js が想定した r128 の配布物と違います");
  for (const [name, from, to] of PATCHES) {
    const n = s.split(from).length - 1;
    if (n !== 1) throw new Error(`手直し「${name}」の場所が ${n} か所見つかりました（1 か所のはず）`);
    s = s.replace(from, () => to);
  }
  return "/* three.js r128 (MIT License, Copyright 2010-2021 Three.js Authors) + okayama-sim patches. Generated by tools/work/mkthree.js. Do not edit. */\n" + s + "\ntypeof THREE!==\"undefined\"&&(THREE.okaPatch=3,THREE.okaLinkQ=" + LINKQ + ");\n";
}
module.exports = { build, PATCHES };
if (require.main === module) {
  const out = build();
  if (process.argv.includes("--check")) { if (fs.readFileSync(OUT, "utf8") !== out) { console.error("vendor/three.r128.oka.js が古いです。node tools/work/mkthree.js で作り直してください"); process.exit(1); } console.log("three.r128.oka.js ok"); }
  else { fs.writeFileSync(OUT, out); console.log("wrote", OUT, sha(out).slice(0, 12), PATCHES.length + " patches"); }
}
