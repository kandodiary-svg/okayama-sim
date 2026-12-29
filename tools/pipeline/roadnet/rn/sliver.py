"""水を消した所の縁に残る、細い水の筋を消す: 升 1 つずつ、地面より上に出る水の広さを 0.25m で数え、つながった広さが小さい物の水面を消す: python3 sliver.py REPO/data G.json(格子) G.g NPZ [LIM=12] [fix]"""
import sys,json,zlib,base64,numpy as np,ctypes
R,GJ,GG,NPZ=sys.argv[1:5]; LIM=float(next((a[4:] for a in sys.argv if a.startswith("LIM=")),12)); sys.path[:0]=["/tmp/w/rv/w"]; from hit import S as Sc
j=json.load(open(GJ)); nx,nz,x0,z0=j["nx"],j["nz"],j["x0"],j["z0"]; N=nx*nz; G=np.fromfile(GG,"<i2").reshape(nz,nx)/100.
raw=bytearray(zlib.decompress(base64.b64decode(open(R+"/geo_ground.txt").read().strip()))); WL=np.frombuffer(bytes(raw[N*5:N*7]),np.int16).reshape(nz,nx).copy()
W0=WL[:-1,:-1]; y=W0/100.; c=np.stack([G[:-1,:-1],G[:-1,1:],G[1:,:-1],G[1:,1:]]); a,b=np.nonzero((W0!=-32768)&(c.min(0)<y)); full=(c.max(0)<y)[a,b]
K=16; o=(np.arange(K)+.5)/K; u,v=[q.ravel() for q in np.meshgrid(o,o)]; g0,g1,g2,g3=[c[q][a,b][:,None] for q in range(4)]; w=y[a,b][:,None]
fr=np.zeros((len(a),K*K),bool)
for i in range(0,len(a),50000):
    s=slice(i,i+50000); h=np.where(u+v<=1,g0[s]+(g1[s]-g0[s])*u+(g2[s]-g0[s])*v,g3[s]+(g2[s]-g3[s])*(1-u)+(g1[s]-g3[s])*(1-v)); fr[s]=h<w[s]
part=~fr.all(1); H=nz*K; W=nx*K
ar=fr.sum(1)/K/K*16                                    # 升ごとの見える水の広さ m2
L=np.zeros((nz,nx),np.int32); I=np.zeros((nz,nx),np.uint8); I[a,b]=ar>0; lb=ctypes.CDLL("/tmp/w/cc8.so"); lb.cc8(I.ctypes.data_as(ctypes.c_void_p),L.ctypes.data_as(ctypes.c_void_p),nz,nx)
A=np.bincount(L[a,b],ar); t=A[L[a,b]]; k=t<LIM
# 大きい水に付いた升でも、見える分が升の 1 割未満で、まわり 4 升のうち見える分が 5 割を超える升が無い物は筋
F=np.zeros((nz,nx)); F[a,b]=ar/16; nb=np.zeros_like(F); nb[1:]=np.maximum(nb[1:],F[:-1]); nb[:-1]=np.maximum(nb[:-1],F[1:]); nb[:,1:]=np.maximum(nb[:,1:],F[:,:-1]); nb[:,:-1]=np.maximum(nb[:,:-1],F[:,1:]); k|=(ar<1.6)&(nb[a,b]<.5)
dep=(y-c.min(0))[a,b]; print("水の筋の升",int(k.sum()),"広さ m2",round(float(ar[k].sum())),"深さ",np.percentile(dep[k],[50,90,99,100]).round(2)); q=k&(dep<1.2)
if "fix" in sys.argv:
    WL[a[q],b[q]]=-32768; raw[N*5:N*7]=WL.tobytes(); open(R+"/geo_ground.txt","w").write(base64.b64encode(zlib.compress(bytes(raw),9)).decode()); print("消した",int(q.sum()))
