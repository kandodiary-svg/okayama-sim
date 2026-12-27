"""geo_road の生の路面（持ち上げ・車線への寄せの前）の三角形と、Conform の寄せの計算"""
import json,zlib,base64,numpy as np
def load(D):
    s=json.load(open(D+"/scene.json")); B={}; T=[]
    for c in s["chunks"]:
        if c["layer"]!="road" or c["mat"] not in("asphalt","color","paving") or "pos" not in c: continue
        f=c["file"]
        if f not in B: B[f]=zlib.decompress(base64.b64decode(open(D+"/"+s["files"][f]["file"]).read().strip()))
        T.append((np.frombuffer(B[f],np.int16,c["count"]*3,c["pos"]).reshape(-1,3,3)*c["scale"]+np.array(c["origin"])).astype(np.float32))
    return np.concatenate(T)
class Lv:   # 点ごとの路面の高さの一覧
    def __init__(s,R,G=4.):
        s.R=R; s.G=G; lo=np.floor(R[...,[0,2]].min(1)/G).astype(int)+4000; hi=np.floor(R[...,[0,2]].max(1)/G).astype(int)+4000; w=hi-lo+1; c=w[:,0]*w[:,1]; I=np.repeat(np.arange(len(R)),c); kk=np.arange(len(I))-np.repeat(np.cumsum(c)-c,c); cell=(lo[I,1]+kk//w[I,0])*8000+lo[I,0]+kk%w[I,0]; o=np.argsort(cell,kind="stable"); s.c=cell[o]; s.I=I[o]
    def at(s,x,z):
        k=(int(np.floor(z/s.G))+4000)*8000+int(np.floor(x/s.G))+4000; i=s.I[np.searchsorted(s.c,k):np.searchsorted(s.c,k,"right")]; r=s.R[i].astype(float)
        if not len(r): return np.array([])
        d=(r[:,1,2]-r[:,2,2])*(r[:,0,0]-r[:,2,0])+(r[:,2,0]-r[:,1,0])*(r[:,0,2]-r[:,2,2]); d[np.abs(d)<1e-7]=np.nan
        a=((r[:,1,2]-r[:,2,2])*(x-r[:,2,0])+(r[:,2,0]-r[:,1,0])*(z-r[:,2,2]))/d; b=((r[:,2,2]-r[:,0,2])*(x-r[:,2,0])+(r[:,0,0]-r[:,2,0])*(z-r[:,2,2]))/d; q=(a>=-1e-3)&(b>=-1e-3)&(a+b<=1.001)
        return np.unique(np.round((a*r[:,0,1]+b*r[:,1,1]+(1-a-b)*r[:,2,1])[q],3))
class Cf:
    def __init__(s,p="/home/claude/okayama-sim/data/conform.bin"):
        b=zlib.decompressobj(); r=open(p,"rb").read()
        try: b=zlib.decompress(r)
        except zlib.error: b=zlib.decompress(r,-15)
        n,m=np.frombuffer(b,"<i4",2); o=8; s.K=np.frombuffer(b,"<i4",n,o); o+=4*n; s.LV=np.frombuffer(b,"<i2",m,o)/100; o+=2*m; s.DL=np.frombuffer(b,"<i2",m,o)/100; o+=2*m; C=np.frombuffer(b,"u1",n,o); o+=n; s.W=np.frombuffer(b,"u1",m,o)/100; s.O=np.r_[0,np.cumsum(C.astype(np.int64))]
    def at(s,x,z):
        k=(int(np.floor(z))+16384)*32768+int(np.floor(x))+16384; i=np.searchsorted(s.K,k); return [(float(s.LV[e]),float(s.DL[e]),float(s.W[e])) for e in range(s.O[i],s.O[i+1])] if i<len(s.K) and s.K[i]==k else []
    def adj(s,x,y,z):
        b=None; bd=1e9
        for lv,dl,w in s.at(x,z):
            if y<lv-3.2 or y>lv+1.5: continue
            if abs(y-lv)<bd: bd=abs(y-lv); b=(lv,dl,w)
        if b is None: return y
        lv,dl,w=b; f=min(1,max(0,(abs(y-lv)-.15)/.2)); return y+w*((1-f)*dl+f*(lv+dl-y))
