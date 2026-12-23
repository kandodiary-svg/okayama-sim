// Run from repository root. Tests actual door selection with synthetic station platform and real Three.js transforms.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),THREE=require('../../vendor/three.r128.min.js');
const src=fs.readFileSync('tools/app/app.js','utf8');
const start=src.indexOf('  function sideToward(line,p){'),end=src.indexOf('  function inDoor(c,lx,lz,margin)',start);
assert(start>=0&&end>start);const ctx=vm.createContext({THREE,console});
vm.runInContext(`
const _v=new THREE.Vector3(),_w=new THREE.Vector3(),R_BODY=.23,wideSession=null,Station={floor:()=>null},WCol={depth:()=>0};
let side=1,bad=false;
function platformAt(x,z,name,y,ext){return !bad&&name==="テスト駅"&&x*side>1.5?{y:1}:null}
const usable=()=>true;
`+src.slice(start,end)+`
function fixture(entry){
 const model=new THREE.Group(),line={kind:"jr",model,stops:[{name:"テスト駅",entry}],index:0,doors:1,cars:[]};
 for(const flip of [false,true]){let obj=new THREE.Group();obj.rotation.y=flip?Math.PI:0;obj.position.z=flip?-20:0;model.add(obj);line.cars.push({obj,line,inv:new THREE.Matrix4(),hw:1.4,floor:()=>1,doors:[{side:1,z:0},{side:-1,z:0}]});}
 setOpenSides(line,entry);return {line,opens:line.cars.map(c=>c.doors.filter(d=>doorOpen(c,d)>.7).map(d=>d.side))};
}
globalThis.test=fixture;globalThis.setSide=x=>side=x;globalThis.setBad=x=>bad=x;
`,ctx);
let x=ctx.test(null);assert.deepEqual(JSON.parse(JSON.stringify(x.opens)),[[1],[-1]]);assert(x.line.stops[0].entry);
ctx.setSide(-1);x=ctx.test({x:4,y:1,z:0});assert.deepEqual(JSON.parse(JSON.stringify(x.opens)),[[-1],[1]]);assert(x.line.stops[0].entry.x<0);
ctx.setBad(true);x=ctx.test(null);assert.deepEqual(JSON.parse(JSON.stringify(x.opens)),[[],[]]);assert.equal(x.line.stops[0].entry,null);
console.log("JR: missing entry, wrong-side entry, reversed car, no platform: PASS");
