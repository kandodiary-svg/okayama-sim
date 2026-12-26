// node ras.js dump out.png "ex,ey,ez,lx,ly,lz" [fov] : 三角形を z バッファで描く（裏面カリングは材質どおり）
const fs=require("fs"),zlib=require("zlib");
function load(n){const d="/home/claude/w/dump/"+n;const rb=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};return {P:new Float32Array(rb(d+".pos")),C:new Uint8Array(rb(d+".col")),M:new Uint16Array(rb(d+".mid")),J:JSON.parse(fs.readFileSync(d+".json"))};}
function png(W,H,RGB){const crcT=png.t||(png.t=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c}return t})());const crc=b=>{let c=~0;for(const x of b)c=crcT[(c^x)&255]^(c>>>8);return(~c)>>>0};
 const ch=(t,d)=>{const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length,0);b.write(t,4,"latin1");d.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,8+d.length)),8+d.length);return b};const h=Buffer.alloc(13);h.writeUInt32BE(W,0);h.writeUInt32BE(H,4);h[8]=8;h[9]=2;const raw=Buffer.alloc((W*3+1)*H);for(let y=0;y<H;y++)Buffer.from(RGB.buffer,y*W*3,W*3).copy(raw,y*(W*3+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch("IHDR",h),ch("IDAT",zlib.deflateSync(raw,{level:4})),ch("IEND",Buffer.alloc(0))]);}
function render(D,cam,fov=70,W=900,H=560,opt={}){const [ex,ey,ez,lx,ly,lz]=cam;let fx=lx-ex,fy=ly-ey,fz=lz-ez;const fl=Math.hypot(fx,fy,fz);fx/=fl;fy/=fl;fz/=fl;let rx=-fz,rz=fx;const rl=Math.hypot(rx,rz)||1;rx/=rl;rz/=rl;const ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy;
 const F=H/2/Math.tan(fov*Math.PI/360),Z=new Float32Array(W*H).fill(1e9),RGB=new Uint8Array(W*H*3),ID=opt.ids?new Int32Array(W*H).fill(-1):null,BK=opt.back?new Uint8Array(W*H):null;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(y*W+x)*3,k=y/H;RGB[o]=120+90*k;RGB[o+1]=170+50*k;RGB[o+2]=235;}
 const {P,C,M,J}=D,near=0.08,trs=[];
 const HL=opt.hole;const one=(t,pass)=>{const nm=J.names[M[t]],ter=HL&&/^(world\/)?(outer_|G\/ground|westTerrain)/.test(nm.p);const i=t*9;const v=[];for(let d=0;d<3;d++){const x=P[i+d*3]-ex,y=P[i+d*3+1]-ey,z=P[i+d*3+2]-ez;v.push(x*rx+z*rz,x*ux+y*uy+z*uz,x*fx+y*fy+z*fz);}
  if(v[2]<near&&v[5]<near&&v[8]<near)return;
  const ax=P[i+3]-P[i],ay=P[i+4]-P[i+1],az=P[i+5]-P[i+2],bx=P[i+6]-P[i],by=P[i+7]-P[i+1],bz=P[i+8]-P[i+2];let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const nl=Math.hypot(nx,ny,nz);if(nl<1e-9)return;nx/=nl;ny/=nl;nz/=nl;
  const facing=nx*(ex-P[i])+ny*(ey-P[i+1])+nz*(ez-P[i+2]);const front=facing>0;if(nm.side===0&&!front)return;if(nm.side===1&&front)return;if(!front){nx=-nx;ny=-ny;nz=-nz;}
  const L=0.55+0.25*ny+0.2*Math.max(0,nx*0.5+nz*0.3+ny*0.6);const r=C[t*3]*L,g=C[t*3+1]*L,b=C[t*3+2]*L;
  let q=[];for(let a=0;a<3;a++){const c=(a+1)%3,z0=v[a*3+2],z1=v[c*3+2];if(z0>=near)q.push(v[a*3],v[a*3+1],z0);if((z0>=near)!==(z1>=near)){const s=(near-z0)/(z1-z0);q.push(v[a*3]+(v[c*3]-v[a*3])*s,v[a*3+1]+(v[c*3+1]-v[a*3+1])*s,near);}}
  const n=q.length/3,X=[],Y=[],I=[];for(let a=0;a<n;a++){I.push(1/q[a*3+2]);X.push(W/2+q[a*3]*F/q[a*3+2]);Y.push(H/2-q[a*3+1]*F/q[a*3+2]);}
  for(let k=1;k+1<n;k++){const x0=X[0],y0=Y[0],x1=X[k],y1=Y[k],x2=X[k+1],y2=Y[k+1],A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(A)<1e-6)continue;const mx=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),Mx=Math.min(W-1,Math.floor(Math.max(x0,x1,x2)-.5)),my=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),My=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)-.5)),ia=1/A;
   for(let y=my;y<=My;y++)for(let x=mx;x<=Mx;x++){const px=x+.5,py=y+.5,w1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))*ia,w2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))*ia,w0=1-w1-w2;if(w0<-1e-6||w1<-1e-6||w2<-1e-6)continue;const d=1/(w0*I[0]+w1*I[k]+w2*I[k+1]),o=y*W+x;if(d>=Z[o]&&!(BK&&BK[o]&&front&&d<Z[o]*1.0002+1e-4))continue;if(BK&&!front&&!BK[o]&&d>Z[o]*0.9998-1e-4)continue;if(HL&&ter){const cxx=(px-W/2)/F*d,cyy=(H/2-py)/F*d,wx=ex+cxx*rx+cyy*ux+d*fx,wz=ez+cxx*rz+cyy*uz+d*fz,wy=ey+cyy*uy+d*fy;if(HL(wx,wy,wz))continue;}
    if(pass){const al=Math.max(.15,Math.min(.9,nm.op));RGB[o*3]=RGB[o*3]*(1-al)+r*al;RGB[o*3+1]=RGB[o*3+1]*(1-al)+g*al;RGB[o*3+2]=RGB[o*3+2]*(1-al)+b*al;continue;}
    if(nm.at&&nm.map&&/fence|jrstn/.test(nm.p)&&((x+y)&3))continue;
    Z[o]=d;if(ID)ID[o]=t;if(BK)BK[o]=front?0:1;const f=Math.min(1,Math.max(0,(d-150)/900));RGB[o*3]=Math.min(255,r+(200-r)*f);RGB[o*3+1]=Math.min(255,g+(212-g)*f);RGB[o*3+2]=Math.min(255,b+(222-b)*f);}}};
 for(let t=0;t<M.length;t++){if(J.names[M[t]].tr)trs.push(t);else one(t,0);}for(const t of trs)one(t,1);
 return {W,H,RGB,Z,ID,BK};}
function sheet(list,cols,file){const w=list[0].W,h=list[0].H,rows=Math.ceil(list.length/cols),W=w*cols,H=h*rows,R=new Uint8Array(W*H*3);list.forEach((s,k)=>{const ox=(k%cols)*w,oy=Math.floor(k/cols)*h;for(let y=0;y<h;y++)R.set(s.RGB.subarray(y*w*3,(y+1)*w*3),((oy+y)*W+ox)*3);});fs.writeFileSync(file,png(W,H,R));}
module.exports={load,render,png,sheet};
if(require.main===module){const [,,n,out,...cams]=process.argv;const D=load(n);sheet(cams.map(c=>render(D,c.split(",").map(Number),70)),Math.min(2,cams.length),out);}
