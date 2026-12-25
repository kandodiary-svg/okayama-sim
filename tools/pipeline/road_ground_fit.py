"""描く地面を道の縁の高さに合わせる（「道路が周りの地面より一段高い」の直し）。numpy と gcc だけで動く。
地面の格子（geo_ground.txt、4m）は標高 −0.12m で描き、道の縁では路面より中央値 0.30m 低かった（縁の 99.7% が 5cm 超）。EdgeWall がその段にコンクリート色の壁を立て、
どの道も一段高い台に見えていた。路面の内側の地面を描かないようにした（app の RoadMap）ので、地面を縁の 2cm 下まで上げられる。
  1. 路面: PLATEAU の道路の三角形（clear.json で消すものを除く）を 0.5m 升に塗る。高さは実際に描く三角形（road_drape.cjs）、無ければ road_dem.bin の面・走行格子、歩道は +0.15m。地面と ±1.2m 以内の物だけ（高架は除く）
  2. 節点: 道の縁の近くは縁の高さ −0.02m。縁から 12m でなめらかに元の高さへ（段が 0.6m を超える盛土は縁から 3m 平ら＋1:3 の法）。9m 四方が全部道の節点は −0.30m のまま
     近くの低い道（4m 以内）の上へは出さない。水面・線路の 4m 以内は動かさない
  3. 路面を 4cm 超突き抜ける所は、道の中の節点を下げる
     建物の足元の節点は 0.45m まで（盛土の道の脇の家を埋めない）
  4. 走行格子（geo_drive.txt）は、道・歩道でない升だけ、描く地面より低くならないように上げる（前から道の高さに合わせてあった升は、そのままで合う）
  5. data/road1m.bin: 車道の 1m 升のビット（app の RoadMap.m1。読み込んでいない区画でも、道の縁を 0.5m の細かさで見る）
  6. data/trees.json: 車道の中に幹がある街路樹を縁の外 0.35m へ（1.8m より深い物は消す）
使い方: python3 tools/pipeline/road_ground_fit.py --check（段を測るだけ、約 45 秒）
        python3 tools/pipeline/road_ground_fit.py ; node tools/work/gen_ground_clamp.cjs ; bash tools/work/mkx.sh
注意: 今の data の地面から測る。やり直す時は、geo_ground.txt・geo_drive.txt・scene.json・trees.json をこの直しの前（009772b）の版に戻してから流す"""
import json, zlib, base64, os, sys, struct, ctypes, subprocess, tempfile
import numpy as np
D = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../data"))
C = r"""
#include <math.h>
// 三角形を格子に（中心サンプル + 保守的でない）。h: 高さ(最大), m: 種類ビット
void rast(const double*T,int n,double x0,double z0,double st,int nx,int nz,unsigned char bit,unsigned char*M,float*H){
 for(int t=0;t<n;t++){const double*p=T+t*9;double ax=(p[0]-x0)/st-.5,az=(p[2]-z0)/st-.5,bx=(p[3]-x0)/st-.5,bz=(p[5]-z0)/st-.5,cx=(p[6]-x0)/st-.5,cz=(p[8]-z0)/st-.5;
 double d=(bx-ax)*(cz-az)-(cx-ax)*(bz-az); if(fabs(d)<1e-9)continue;
 int i0=ceil(fmin(ax,fmin(bx,cx))),i1=floor(fmax(ax,fmax(bx,cx))),j0=ceil(fmin(az,fmin(bz,cz))),j1=floor(fmax(az,fmax(bz,cz)));
 if(i0<0)i0=0;if(j0<0)j0=0;if(i1>=nx)i1=nx-1;if(j1>=nz)j1=nz-1;
 for(int j=j0;j<=j1;j++)for(int i=i0;i<=i1;i++){double u=((i-ax)*(cz-az)-(cx-ax)*(j-az))/d,v=((bx-ax)*(j-az)-(i-ax)*(bz-az))/d;
  if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue; int k=j*nx+i; M[k]|=bit; if(H){float h=p[1]+u*(p[4]-p[1])+v*(p[7]-p[1]); if(!(H[k]>h))H[k]=h;}}}}
// 一番近い真の升への (dx,dz)（8SSED）。M!=0 が元
void near8(const unsigned char*M,int nx,int nz,short*DX,short*DZ){
 #define ID(i,j) ((long)(j)*nx+(i))
 for(long k=0;k<(long)nx*nz;k++){if(M[k])DX[k]=DZ[k]=0;else DX[k]=DZ[k]=9999;}
 #define T(i,j,a,b) {if((i)+(a)>=0&&(i)+(a)<nx&&(j)+(b)>=0&&(j)+(b)<nz){long q=ID((i)+(a),(j)+(b)),k=ID(i,j);if(DX[q]!=9999){int x=DX[q]+(a),z=DZ[q]+(b);if((long)x*x+(long)z*z<(long)DX[k]*DX[k]+(long)DZ[k]*DZ[k]){DX[k]=x;DZ[k]=z;}}}}
 for(int j=0;j<nz;j++){for(int i=0;i<nx;i++){T(i,j,-1,0)T(i,j,0,-1)T(i,j,-1,-1)T(i,j,1,-1)}for(int i=nx-1;i>=0;i--)T(i,j,1,0)}
 for(int j=nz-1;j>=0;j--){for(int i=nx-1;i>=0;i--){T(i,j,1,0)T(i,j,0,1)T(i,j,1,1)T(i,j,-1,1)}for(int i=0;i<nx;i++)T(i,j,-1,0)}}
"""
_t = tempfile.mkdtemp(); open(_t + "/r.c", "w").write(C); subprocess.check_call(["gcc", "-O3", "-shared", "-fPIC", "-o", _t + "/r.so", _t + "/r.c", "-lm"])
L = ctypes.CDLL(_t + "/r.so"); N8 = L; P = ctypes.c_void_p; dbl = ctypes.c_double
sc=json.load(open(D+'/scene.json'))
def buf(f): return zlib.decompress(base64.b64decode(open(os.path.join(D,sc['files'][f]['file'])).read().strip()))
def grad(b,nx,nz):
    n=nx*nz; lo=np.frombuffer(b[:n],np.uint8).astype(np.uint16); hi=np.frombuffer(b[n:2*n],np.uint8).astype(np.uint16)
    E=(lo|(hi<<8)).view(np.int16).astype(np.int64).reshape(nz,nx)
    return np.cumsum(np.cumsum(E,0),1).astype(np.int16)
def rast(T,x0,z0,st,nx,nz,bit,M,H=None):
    T=np.ascontiguousarray(T,np.float64).reshape(-1,9)
    L.rast(T.ctypes.data_as(P),len(T),dbl(x0),dbl(z0),dbl(st),nx,nz,ctypes.c_ubyte(bit),M.ctypes.data_as(P),H.ctypes.data_as(P) if H is not None else None)
g=sc['ground']; d=sc['drive']; gb=buf('ground'); gn=g['nx']*g['nz']
H=grad(gb,g['nx'],g['nz']).astype(np.int64)
lay={i:np.frombuffer(gb,np.uint8,gn,i*gn).reshape(g['nz'],g['nx']) for i in (2,3,4)}
W,RD,MK=lay[2],lay[3],lay[4]
def pred(Hc,dnx,dnz):
    nz_,nx_=Hc.shape; H_=np.asarray(Hc,np.int64)
    fi=2*np.arange(dnx)+1; i0=np.minimum(fi>>2,nx_-2); a=np.minimum(fi-4*i0,4); fj=2*np.arange(dnz)+1; j0=np.minimum(fj>>2,nz_-2); b=np.minimum(fj-4*j0,4)
    J=j0[:,None];I=i0[None];A=a[None];B=b[:,None]
    return ((H_[J,I]*(4-A)+H_[J,I+1]*A)*(4-B)+(H_[J+1,I]*(4-A)+H_[J+1,I+1]*A)*B+8)//16-12
db=buf('drive'); _n=d['nx']*d['nz']; DE=(np.frombuffer(db[:_n],np.uint8).astype(np.uint16)|(np.frombuffer(db[_n:2*_n],np.uint8).astype(np.uint16)<<8)).view(np.int16).astype(np.int64).reshape(d['nz'],d['nx']); DH=DE+pred(H,d['nx'],d['nz'])
def drape():
    raw=zlib.decompress(open(D+'/road_dem.bin','rb').read()); nl=struct.unpack('<i',raw[:4])[0]; o=4; L=[]
    for _ in range(nl):
        x0,z0,nx,nz,st=struct.unpack('<5i',raw[o:o+20]); o+=20; n=nx*nz
        dd=np.frombuffer(raw,'<i2',n,o).reshape(nz,nx).astype(np.int32); o+=2*n
        V=np.unpackbits(np.frombuffer(raw,'u1',(n+7)//8,o))[:n].reshape(nz,nx).astype(bool); o+=(n+7)//8
        L.append((x0,z0,nx,nz,st,(np.cumsum(dd,1)/100).astype(np.float32),V))
    return L
K=np.frombuffer(db,np.uint8,d['nx']*d['nz'],2*d['nx']*d['nz']).reshape(d['nz'],d['nx'])
CL=json.load(open(D+'/clear.json'))['chunks']
st=.5; X0,Z0=d['x0'],d['z0']; NX=int(d['nx']*2/st); NZ=int(d['nz']*2/st); M=np.zeros((NZ,NX),np.uint8)
bits={'asphalt':1,'color':2,'paving':4,'island':8}
import collections; by=collections.defaultdict(list)
for c in sc['chunks']:
    if c['layer']=='road': by[c['file']].append(c)
for f,cs in by.items():
    bb=buf(f)
    for c in cs:
        q=np.frombuffer(bb,np.int16,c['count']*3,c['pos']).reshape(-1,3,3)[:c['count']//3].astype(float)*c['scale']+np.array(c['origin'])
        kl=CL.get(c['file']+':'+str(c['pos']))
        if kl: m=np.ones(len(q),bool); m[[k for k in kl if k<len(q)]]=False; q=q[m]
        rast(q,X0,Z0,st,NX,NZ,bits.get(c['mat'],16),M)
import time; t0=time.time()
def lg(*a): print('%.0fs'%(time.time()-t0),*a,flush=True)
GNX,GNZ,ST=g['nx'],g['nz'],4
X0,Z0=g['x0'],g['z0']; NX1,NZ1=d['bnx'],d['bnz']      # 1m 升
asp=(M&1).reshape(NZ1,2,NX1,2).max((1,3))>0; any1=(M>0).reshape(NZ1,2,NX1,2).max((1,3)); pav=any1&~asp
ANY=any1
off=.12+np.where(W>0,.25,0); GS=(H/100-off).astype(np.float32)
def bil(A,x,z,x0,z0,st):
    fx=(x-x0)/st; fz=(z-z0)/st; i=np.clip(np.floor(fx).astype(np.int32),0,A.shape[1]-2); j=np.clip(np.floor(fz).astype(np.int32),0,A.shape[0]-2); tx=np.clip(fx-i,0,1); tz=np.clip(fz-j,0,1)
    return (A[j,i]*(1-tx)+A[j,i+1]*tx)*(1-tz)+(A[j+1,i]*(1-tx)+A[j+1,i+1]*tx)*tz
# 描く路面の高さ（GroundDrape を通した三角形。road_drape.cjs）を 0.5m 升に塗り、1m 升の平均にする
subprocess.check_call(['node',os.path.join(D,'../tools/pipeline/road_drape.cjs'),_t+'/d.f32']); DT=np.fromfile(_t+'/d.f32','<f4').reshape(-1,9); RHH=np.full((NZ,NX),np.nan,np.float32)
rast(DT,X0,Z0,.5,NX,NZ,1,np.zeros((NZ,NX),np.uint8),RHH); del DT; q4=RHH.reshape(NZ1,2,NX1,2); hc=np.isfinite(q4).sum((1,3)); RH1=np.where(hc>0,np.nansum(np.where(np.isfinite(q4),q4,0),(1,3))/np.maximum(hc,1),np.nan).astype(np.float32); del RHH,q4; lg('drape')
jz,ix=np.nonzero(ANY); x=ix+X0+.5; z=jz+Z0+.5
gs=bil(GS,x,z,X0,Z0,4); want=gs+.31; best=np.full(len(x),np.nan); bd=np.full(len(x),9e9)
for (x0,z0,nx,nz,st,HH,V) in drape():
    i=np.floor((x-x0)/st).astype(np.int32); j=np.floor((z-z0)/st).astype(np.int32); ok=(i>=0)&(j>=0)&(i<nx-1)&(j<nz-1); i=np.where(ok,i,0); j=np.where(ok,j,0)
    ok&=V[j,i]&V[j,i+1]&V[j+1,i]&V[j+1,i+1]; D_=np.where(ok,bil(HH,x,z,x0,z0,st),np.nan); m=ok&(np.abs(D_-want)<bd); best[m]=D_[m]; bd[m]=np.abs(D_-want)[m]
nd=~np.isfinite(best); NDM=np.zeros((NZ1,NX1),bool); NDM[jz[nd],ix[nd]]=True; ki=np.clip(((x-d['x0'])//2).astype(int),0,d['nx']-1); kj=np.clip(((z-d['z0'])//2).astype(int),0,d['nz']-1)
dh=DH[kj,ki]/100; fb=nd&(K[kj,ki]==1)&(np.abs(dh-want)<1.5); best[fb]=dh[fb]
best+=np.where(pav[jz,ix],.15,0)
rh=RH1[jz,ix]; m=np.isfinite(rh)&~(np.isfinite(best)&(np.abs(rh-best)>1.2)); best[m]=rh[m]
grade=np.isfinite(best)&(np.abs(best-want)<1.2)
lg('road cells',len(x),'noDEM',nd.mean().round(3),'at grade',grade.mean().round(4),'diff pct',np.percentile((best-gs)[grade],[1,5,25,50,75,95,99]).round(3))
S=np.full((NZ1,NX1),np.nan,np.float32); S[jz[grade],ix[grade]]=best[grade]
def near(m):
    m=np.ascontiguousarray(m,np.uint8); a=np.empty(m.shape,np.int16); b=np.empty(m.shape,np.int16); N8.near8(m.ctypes.data_as(P),m.shape[1],m.shape[0],a.ctypes.data_as(P),b.ctypes.data_as(P)); return a,b
val=np.isfinite(S); dx,dz=near(val); lg('near')
# 高さの無い道の升: 4m 以内の升の高さ（地面からの差が 1.2m 以内の時だけ）
jj,ii=np.nonzero(ANY&~val); a=dx[jj,ii].astype(int); b=dz[jj,ii].astype(int); o=np.hypot(a,b)<=5; jj,ii,a,b=jj[o],ii[o],a[o],b[o]
h=S[jj+b,ii+a]; gg=bil(GS,ii+X0+.5,jj+Z0+.5,X0,Z0,4); ok=np.abs(h-gg-.31)<1.2; S[jj[ok],ii[ok]]=h[ok]; lg('filled',ok.sum(),'left',int((ANY&~np.isfinite(S)).sum()))
val=np.isfinite(S); dx,dz=near(val)
# 効き目: 縁のすぐ外（道でない升で道の升に隣り合う）での 路面 − 地面
def report(G_,nm):
    m=np.zeros_like(val); m[1:-1,1:-1]=val[1:-1,1:-1]&~(ANY[:-2,1:-1]&ANY[2:,1:-1]&ANY[1:-1,:-2]&ANY[1:-1,2:]); jj,ii=np.nonzero(m); v=S[jj,ii]-bil(G_,ii+X0+.5,jj+Z0+.5,X0,Z0,4)
    print(nm,'edge cells',len(v),'pct',np.percentile(v,[1,5,25,50,75,95,99]).round(3),'>5cm %.3f >10cm %.3f >20cm %.3f  < -3cm %.3f < -10cm %.3f'%tuple([(v>.05).mean(),(v>.1).mean(),(v>.2).mean(),(v<-.03).mean(),(v<-.1).mean()]))
if '--check' in sys.argv: report(GS,'now'); sys.exit()   # 今の data の、道の縁の段だけを測る（書き換えない）
# 線路（track 層・trackbed）の 3m 以内
TR=np.zeros((NZ1,NX1),np.uint8); bufs={}
for c in sc['chunks']:
    if c['layer']=='track':
        if c['file'] not in bufs: bufs[c['file']]=buf(c['file'])
        q=np.frombuffer(bufs[c['file']],np.int16,c['count']*3,c['pos']).reshape(-1,3,3).astype(float)*c['scale']+np.array(c['origin']); rast(q,X0,Z0,1.,NX1,NZ1,1,TR)
jr=json.load(open(D+'/jr.json'))
lg('track cells',int(TR.sum()), list(jr.keys())[:12])
RP=np.vstack([p[:-1]+(p[1:]-p[:-1])*(t/3) for l in jr['lines'] for p in [np.array(l['p'],float).reshape(-1,3)] for t in range(3)])[:,[0,2]]; i=np.floor(RP[:,0]-X0).astype(int); j=np.floor(RP[:,1]-Z0).astype(int); k=(i>=0)&(j>=0)&(i<NX1)&(j<NZ1); TR[j[k],i[k]]=1; lg('rail pts',len(RP),int(k.sum()))
tx,tz=near(TR); 
# 節点
gj,gi=np.mgrid[0:GNZ,0:GNX]; cj=np.clip(gj*4,1,NZ1-1); ci=np.clip(gi*4,1,NX1-1)
def dist(ax,az): return np.min([np.hypot(ax[cj-p,ci-q]+(.5 if q==0 else -.5),az[cj-p,ci-q]+(.5 if p==0 else -.5)) for p in(0,1) for q in(0,1)],0)
Dn=dist(dx,dz).astype(np.float32); Dt=dist(tx,tz).astype(np.float32)
# 縁の高さ: 節点の周り 4 升それぞれの最寄りの道の升から、いちばん近い物
bj=np.zeros(Dn.shape,int); bi=np.zeros(Dn.shape,int); bb=np.full(Dn.shape,1e9)
for p in(0,1):
    for q in(0,1):
        a=dx[cj-p,ci-q].astype(int); b=dz[cj-p,ci-q].astype(int); dd=np.hypot(a+(.5 if q==0 else -.5),b+(.5 if p==0 else -.5)); m=dd<bb; bb[m]=dd[m]; bj[m]=np.clip((cj-p+b)[m],0,NZ1-1); bi[m]=np.clip((ci-q+a)[m],0,NX1-1)
EH=S[bj,bi]
# 節点の高さは道の升 1 つでなく、周り 1.5m の道の升の平均（傾きは残る）で少しならす
s=np.zeros(Dn.shape); n=np.zeros(Dn.shape)
for p in(-1,0,1):
    for q in(-1,0,1):
        v=S[np.clip(bj+p,0,NZ1-1),np.clip(bi+q,0,NX1-1)]; o=np.isfinite(v)&(np.abs(v-EH)<.12); s[o]+=v[o]; n[o]+=1
EH=np.where(n>0,s/np.maximum(n,1),EH)
# 全部道の中（9m 四方）か
cs=np.cumsum(np.cumsum(np.pad(val.astype(np.int32),((1,0),(1,0))),0),1)
def box(r): 
    j0=np.clip(gj*4-r,0,NZ1); j1=np.clip(gj*4+r,0,NZ1); i0=np.clip(gi*4-r,0,NX1); i1=np.clip(gi*4+r,0,NX1); return (cs[j1,i1]-cs[j0,i1]-cs[j1,i0]+cs[j0,i0])/np.maximum(1,(j1-j0)*(i1-i0))
FULL=box(5)>.995
GAP=.02; diff=EH-GAP-GS
R=12.; w=np.clip(1-(Dn-1)/(R-1),0,1); w=w*w*(3-2*w)
near_=np.isfinite(EH)&(Dn<=R)
NEW=GS.copy()
up_=near_&(diff>0); NEW=np.where(up_,np.maximum(GS+np.minimum(diff,.6)*w, np.where(diff<3,EH-GAP-.34*np.maximum(0,Dn-3),-1e9)),NEW)
dn_=near_&(diff<0)&(diff>-1.0); NEW=np.where(dn_,np.minimum(GS,EH-GAP+.25*Dn),NEW)
# 低い別の道の上へ出ない: 節点から 4m 以内の道の升 S −GAP + 0.25*距離 を超えない
cap=np.full(NEW.shape,1e9,np.float32)
# 道の三角形が無い車道・歩道の升（走る高さだけがある）も、地面が上に出ない相手に入れる
SC=S.copy(); kz_,kx_=np.nonzero(((K==1)|(K==2)));
for a_ in(0,1):
    for b_ in(0,1):
        jq=kz_*2+a_; iq=kx_*2+b_; o=~np.isfinite(SC[jq,iq])&(np.abs(DH[kz_,kx_]/100-bil(GS,iq+.5+X0,jq+.5+Z0,X0,Z0,4)-.3)<1.2); SC[jq[o],iq[o]]=DH[kz_[o],kx_[o]]/100
for p in range(-4,5):
    for q in range(-4,5):
        r=np.hypot(p+.5,q+.5)
        if r>4.3: continue
        v=SC[np.clip(cj+p,0,NZ1-1),np.clip(ci+q,0,NX1-1)]; v=np.where(np.isfinite(v),v-GAP+.25*r,1e9); cap=np.minimum(cap,v)
NEW=np.where(near_,np.maximum(np.minimum(NEW,cap),np.minimum(NEW,GS)),NEW)
inner=FULL&near_; NEW=np.where(inner,np.minimum(GS,EH-.30),NEW)      # 道の内側の節点は深いまま
# 建物の足元（節点の 4m 以内に建物の升）は 0.45m まで。盛土の道の脇の家を 1〜2m 埋めない（残りの段は擁壁 = EdgeWall のまま）
b9=np.pad((K==9).astype(np.int32),((1,0),(1,0))).cumsum(0).cumsum(1); a0=np.clip(gj*2-2,0,d['nz']); a1=np.clip(gj*2+2,0,d['nz']); c0=np.clip(gi*2-2,0,d['nx']); c1=np.clip(gi*2+2,0,d['nx'])
BL=(b9[a1,c1]-b9[a0,c1]-b9[a1,c0]+b9[a0,c0])>0; lg('building nodes',int(BL.sum()),'capped',int((BL&(NEW>GS+.45)).sum())); NEW=np.where(BL,np.minimum(NEW,GS+.45),NEW)
# 岸の節点（W でないが水位より低い所）は水位より上へ出さない（細い水路の水面が減っていた）
WL=np.frombuffer(gb,np.uint8,2*gn,5*gn).copy().view('<i2').reshape(g['nz'],g['nx']); bank=(W==0)&(WL!=-32768)&(GS<WL/100); lg('bank',int(bank.sum())); NEW=np.where(bank,np.minimum(NEW,np.maximum(GS,WL/100-.03)),NEW)
keep=(W>0)|((Dt<4)&(Dn>.6))|((Dt<2.5)); NEW=np.where(keep,GS,NEW)
ch=np.abs(NEW-GS)>.004
lg('nodes changed',int(ch.sum()),'inner',int(inner.sum()),'up pct',np.percentile((NEW-GS)[ch],[1,5,25,50,75,95,99]).round(3))

report(GS,'before'); report(NEW.astype(np.float32),'after'); lg('done')

NEW=NEW.astype(np.float32); in1=val.copy()
for a in(-1,0,1):
    for b in(-1,0,1): in1&=np.roll(np.roll(ANY,a,0),b,1)
jj,ii=np.nonzero(in1); sv=S[jj,ii]; xx=ii+X0+.5; zz=jj+Z0+.5
for it in range(3):
    p=bil(NEW,xx,zz,X0,Z0,4)-sv; m=p>.04; print('poke>4cm',m.mean().round(4),'>10',(p>.1).mean().round(4))
    dn=np.zeros(NEW.size,np.float32)
    for a in(0,1):
        for b in(0,1): np.maximum.at(dn,np.minimum(jj[m]//4+a,GNZ-1)*GNX+np.minimum(ii[m]//4+b,GNX-1),np.minimum(p[m]+.02,.3))
    dn=dn.reshape(NEW.shape); dn[(Dn>.8)|keep]=0; NEW=np.maximum(NEW-dn,np.minimum(GS,NEW))
# 道の縁の升で 8cm 超かぶる所は、縁から 2.2m までの節点も下げる（高さの違う道が隣り合う所）
xe=x; ze=z; se=S[jz,ix]; oe=np.isfinite(se); xe,ze,se=xe[oe],ze[oe],se[oe]; je,ie=jz[oe],ix[oe]
for it in range(3):
    p=bil(NEW.astype(np.float32),xe,ze,X0,Z0,4)-se; m=(p>.08)&(p<1.2); print('rim poke>8cm',m.mean().round(5))
    dn=np.zeros(NEW.size,np.float32)
    for a in(0,1):
        for b in(0,1): np.maximum.at(dn,np.minimum(je[m]//4+a,GNZ-1)*GNX+np.minimum(ie[m]//4+b,GNX-1),np.minimum(p[m]-.03,.4))
    dn=dn.reshape(NEW.shape); dn[(Dn>2.2)|keep]=0; NEW=np.maximum(NEW-dn,np.minimum(GS,NEW))
report(NEW,'final')
NEW=NEW.astype(np.float64); off=.12+np.where(W>0,.25,0); GS0=H/100-off
H1=np.where(np.abs(NEW-GS0)>.006,np.round((NEW+off)*100),H).astype(np.int64); print('changed',int((H1!=H).sum()),(H1-H).min(),(H1-H).max())
def enc(A):
    A=A.astype(np.int32); E=A.copy(); E[:,1:]-=A[:,:-1]; E[1:,:]-=A[:-1,:]; E[1:,1:]+=A[:-1,:-1]; assert np.abs(E).max()<32768
    u=E.astype(np.int16).view(np.uint16); return (u&255).astype(np.uint8).tobytes()+(u>>8).astype(np.uint8).tobytes()
out=enc(H1)+gb[2*gn:]; assert (grad(out,g['nx'],g['nz'])==H1).all()
# 道の三角形が少しでもかかる 2m 升は動かさない（GroundDrape が面の無い所で走行格子の高さを路面に使う。描く路面の形を変えない）
# 走行格子を路面に使うのは、路面の高さの面（road_dem）が無い所だけ。そこから 3 升（6m）より離れた縁の升は、描く地面より 4cm 超低ければ上げる（靴が地面に埋まっていた）
OV=(M>0).reshape(d['nz'],4,d['nx'],4).any((1,3)); OR=OV.copy()   # 周り 2 升も、描く地面が 15cm 以上高い所のほかは動かさない（升の間の補間で路面へ伝わる）
NF=NDM.reshape(d['nz'],2,d['nx'],2).any((1,3))
for _ in range(3):
    p_=np.pad(NF,1); NF=p_[1:-1,1:-1]|p_[:-2,1:-1]|p_[2:,1:-1]|p_[1:-1,:-2]|p_[1:-1,2:]|p_[:-2,:-2]|p_[2:,2:]|p_[:-2,2:]|p_[2:,:-2]
for _ in range(2):
    p_=np.pad(OR,1); OR=p_[1:-1,1:-1]|p_[:-2,1:-1]|p_[2:,1:-1]|p_[1:-1,:-2]|p_[1:-1,2:]|p_[:-2,:-2]|p_[2:,2:]|p_[:-2,2:]|p_[2:,:-2]
P0=pred(H,d['nx'],d['nz']); P1=pred(H1,d['nx'],d['nz']); HD=np.where((K==1)|(K==2),DH,np.where(OV|(OR&(P1-DH<15)),DH,np.where(P1>P0,np.maximum(DH,P1),DH+(P1-P0)))); m_=(K!=1)&(K!=2)&(OV|OR)&~NF&(P1-HD>4)&(P1-HD<60); print('rim cells raised',int(m_.sum())); HD=np.where(m_,P1,HD); E=HD-P1; assert np.abs(E).max()<32768
u=E.astype(np.int16).view(np.uint16).ravel(); raw=bytearray(db); n=d['nx']*d['nz']; raw[:n]=(u&255).astype(np.uint8).tobytes(); raw[n:2*n]=(u>>8).astype(np.uint8).tobytes()
for k,b in (('ground',out),('drive',bytes(raw))):
    fn=os.path.join(D,sc['files'][k]['file']); s=base64.b64encode(zlib.compress(b,9)); open(fn,'wb').write(s); sc['files'][k]['size']=len(s); print(fn,len(s))
s=open(D+'/scene.json').read(); ascii_=s.isascii()
json.dump(sc,open(D+'/scene.json','w'),ensure_ascii=ascii_)

# 5. 車道の 1m 升
A1=((M&1).reshape(NZ1,2,NX1,2).sum((1,3))>=2); b=np.array([NX1,NZ1,int(X0),int(Z0)],'<i4').tobytes()+np.packbits(A1,axis=1).tobytes()
open(D+'/road1m.bin','wb').write(zlib.compress(b,9)); print('road1m',os.path.getsize(D+'/road1m.bin'))
# 6. 街路樹
st=.5; T=json.load(open(D+'/trees.json')); nm=nr=0; r=24
for k,Lt in T['tiles'].items():
    keep_=[]
    for q in Lt:
        a=int((q[0]/10-X0)/st); c_=int((q[1]/10-Z0)/st)
        if a<r or c_<r or a>=NX-r-1 or c_>=NZ-r-1 or not M[c_,a]&1: keep_.append(q); continue
        J,I=np.nonzero((M[c_-r:c_+r+1,a-r:a+r+1]&1)==0); dd=np.hypot(J-r,I-r)*st
        if not len(dd) or dd.min()>1.8: nr+=1; continue
        u=dd.argmin(); s=(dd[u]+.35)/max(dd[u],.01); q=list(q); q[0]=round(q[0]+(I[u]-r)*st*s*10); q[1]=round(q[1]+(J[u]-r)*st*s*10); nm+=1; keep_.append(q)
    T['tiles'][k]=keep_
json.dump(T,open(D+'/trees.json','w'),separators=(',',':'),ensure_ascii=False); print('trees moved',nm,'removed',nr)
