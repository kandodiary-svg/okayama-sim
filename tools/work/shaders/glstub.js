// 本物の three.js の描画の JavaScript 側だけを測るための、何もしない WebGL2
module.exports=function(){
const T={float:5126,vec2:35664,vec3:35665,vec4:35666,int:5124,ivec2:35667,ivec3:35668,ivec4:35669,bool:35670,mat2:35674,mat3:35675,mat4:35676,sampler2D:35678,samplerCube:35680,sampler2DShadow:35682,sampler3D:35679,sampler2DArray:36289,usampler2D:36306,isampler2D:36298};
const pre=src=>{const D={GL_ES:1,__VERSION__:300,WEBGL2:1};const st=[];const out=[];const on=()=>st.every(x=>x.a);src=src.replace(/\/\*[\s\S]*?\*\//g,"").replace(/\\\n/g," ");
 const ev=e=>{e=e.replace(/\/\/.*/,"").replace(/defined\s*\(?\s*(\w+)\s*\)?/g,(m,k)=>k in D?"1":"0");for(let i=0;i<4;i++)e=e.replace(/\b[A-Za-z_]\w*\b/g,k=>k in D?(D[k]===""?"1":"("+D[k]+")"):"0");try{return !!eval(e)}catch(x){return false}};
 for(const l0 of src.split("\n")){const l=l0.trim();let m;if(m=/^#\s*(ifdef|ifndef|if)\b(.*)/.exec(l)){const p=on();const v=!p?false:m[1]==="ifdef"?m[2].trim().split(/\s/)[0] in D:m[1]==="ifndef"?!(m[2].trim().split(/\s/)[0] in D):ev(m[2]);st.push({a:v,d:v})}
 else if(m=/^#\s*elif\b(.*)/.exec(l)){const s=st[st.length-1];s.a=false;if(!s.d&&on.call&&st.slice(0,-1).every(x=>x.a)&&ev(m[1])){s.a=s.d=true}}else if(/^#\s*else/.test(l)){const s=st[st.length-1];s.a=!s.d;s.d=true}else if(/^#\s*endif/.test(l))st.pop();
 else if(!on())continue;else if(m=/^#\s*define\s+(\w+)(\([^)]*\))?\s*(.*)/.exec(l)){if(!m[2])D[m[1]]=m[3].replace(/\/\/.*/,"").trim();out.push(m[2]?m[3]:"")}else if(l[0]!=="#")out.push(l.replace(/\/\/.*/,""))}
 return [out.join("\n"),D]};
const parse=(srcs)=>{const U=[],A=[];const seen=new Set();srcs.forEach((src,q)=>{const [s,D]=pre(src);const num=x=>{x=x.trim();for(let i=0;i<4&&!/^\d+$/.test(x);i++)x=String(D[x]??x);try{return +eval(x.replace(/\b[A-Za-z_]\w*\b/g,k=>D[k]||0))}catch(e){return 1}};
 const S={};for(const m of s.matchAll(/struct\s+(\w+)\s*\{([^}]*)\}/g))S[m[1]]=[...m[2].matchAll(/(\w+)\s+(\w+)\s*;/g)].map(x=>[x[1],x[2]]);
 const cnt=n=>(s.match(new RegExp("\\b"+n+"\\b","g"))||[]).length;
 for(const m of s.matchAll(/uniform\s+(?:lowp\s+|mediump\s+|highp\s+)?(\w+)\s+(\w+)\s*(?:\[\s*([^\]]+)\s*\])?\s*;/g)){const [,ty,n,ar]=m;if(cnt(n)<2||seen.has(n))continue;seen.add(n);const k=ar?num(ar):0;if(S[ty]){for(let i=0;i<(ar?k:1);i++)for(const [t2,f] of S[ty])U.push({name:n+(ar?"["+i+"]":"")+"."+f,type:T[t2],size:1})}else if(!ar||k>0)U.push({name:n+(ar?"[0]":""),type:T[ty],size:ar?k:1})}
 if(q===0)for(const m of s.matchAll(/(?:^|\n)\s*(?:in|attribute)\s+(\w+)\s+(\w+)\s*;/g))if(cnt(m[2])>1)A.push({name:m[2],type:T[m[1]],size:1})});return {U,A}};
const stat={draws:0,calls:{}};let id=1;const obj=()=>({id:id++});
const base={canvas:{width:2520,height:1443},getContextAttributes:()=>({alpha:true,depth:true,stencil:true,antialias:false,premultipliedAlpha:true}),isContextLost:()=>false,getExtension:n=>n==="WEBGL_multi_draw"?{multiDrawArraysWEBGL(){stat.draws++},multiDrawElementsWEBGL(){stat.draws++}}:/float|aniso|parallel|s3tc|timer/.test(n)?{COMPLETION_STATUS_KHR:37297}:null,
 getParameter(p){return p===7938?"WebGL 2.0":p===35724?"WebGL GLSL ES 3.00":p===3088||p===2978?[0,0,800,600]:p===3379?16384:p===34930?16:p===35661?32:16384},getShaderPrecisionFormat:()=>({precision:23,rangeMin:127,rangeMax:127}),
 createShader:t=>({t}),shaderSource(s,x){s.src=x},compileShader(){},getShaderParameter:()=>true,getShaderInfoLog:()=>"",getProgramInfoLog:()=>"",createProgram:()=>({s:[]}),attachShader(p,s){p.s.push(s)},linkProgram(p){p.i=parse(p.s.map(s=>s.src))},
 getProgramParameter:(p,k)=>k===35718?p.i.U.length:k===35721?p.i.A.length:true,getActiveUniform:(p,i)=>p.i.U[i],getActiveAttrib:(p,i)=>p.i.A[i],getUniformLocation:(p,n)=>({n}),getAttribLocation:(p,n)=>p.i.A.findIndex(a=>a.name===n),checkFramebufferStatus:()=>36053,getError:()=>0,
 createBuffer:obj,createTexture:obj,createVertexArray:obj,createFramebuffer:obj,createRenderbuffer:obj,fenceSync:obj};
for(const k of ["drawArrays","drawElements","drawArraysInstanced","drawElementsInstanced"])base[k]=()=>{stat.draws++};
const C={};try{}catch(e){}
return {stat,gl:new Proxy(base,{get:(o,k)=>{if(k in o)return o[k];if(typeof k!=="string")return undefined;if(/^[A-Z][A-Z_0-9]+$/.test(k))return o[k]=require("./glc")[k]??0;const f=()=>null;o[k]=f;return f},set:(o,k,v)=>{o[k]=v;return true}})}};
