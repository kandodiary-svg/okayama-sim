"""寄せの表（conform.bin、1m の升）の升の境目ちょうどに乗る頂点が、丸めで段の無いとなりの升に入り、元の高さのまま残るのを防ぐ: 段の無い側の升へ同じ段を足す: python3 confedge.py ND [fix]"""
import sys,zlib,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import rawroad; ND=sys.argv[1]; R=rawroad.load(ND).reshape(-1,3).astype(float); C=rawroad.Cf(ND+"/conform.bin")
fx=np.abs(R[:,0]-np.round(R[:,0]))<.03; fz=np.abs(R[:,2]-np.round(R[:,2]))<.03; V=R[fx|fz]; V=np.unique(np.round(V,2),axis=0); print("境目の頂点",len(V)); _b=next((q[5:] for q in sys.argv if q.startswith("BASE=")),None)
if _b:   # もとからあった頂点は触らない（細かく割って新しくできた頂点だけ）。もとの頂点へ段を足すと、大きな三角形が折れて消えた (1066,1035)
    _r=np.round(rawroad.load(_b).reshape(-1,3).astype(float)[:,[0,2]]*50).astype(np.int64); _k=np.unique(_r[:,0]*10**7+_r[:,1]); _v=np.round(V[:,[0,2]]*50).astype(np.int64); _m=np.zeros(len(V),bool)
    for i in(-1,0,1):
        for j in(-1,0,1): _m|=np.isin((_v[:,0]+i)*10**7+_v[:,1]+j,_k)
    V=V[~_m]; print("割ってできた頂点",len(V))
add={}; n=0
key=lambda x,z:(z+16384)*32768+x+16384
def lv(k,y):
    i=np.searchsorted(C.K,k); i=np.minimum(i,len(C.K)-1); ok=C.K[i]==k; a=np.where(ok,C.O[i],0); b=np.where(ok,C.O[i+1],0); bd=np.full(len(k),9e9); be=np.full(len(k),-1)
    for q in range(int((b-a).max())):
        m=np.nonzero(a+q<b)[0]; e=a[m]+q; l=C.LV[e]; d=np.abs(y[m]-l); g=(y[m]>=l-3.2)&(y[m]<=l+1.5)&(d<bd[m]); bd[m[g]]=d[g]; be[m[g]]=e[g]
    r=np.full(len(k),np.nan); m=be>=0; e=be[m]; l,dl,w=C.LV[e],C.DL[e],C.W[e]; f=np.clip((np.abs(y[m]-l)-.15)/.2,0,1); r[m]=y[m]+w*((1-f)*dl+f*(l+dl-y[m])); return r
x,y,z=V.T; rx,rz=np.round(x).astype(np.int64),np.round(z).astype(np.int64); ex=np.abs(x-rx)<.03; ez=np.abs(z-rz)<.03; X=[np.where(ex,rx-1,np.floor(x).astype(np.int64)),np.where(ex,rx,np.floor(x).astype(np.int64))]; Z=[np.where(ez,rz-1,np.floor(z).astype(np.int64)),np.where(ez,rz,np.floor(z).astype(np.int64))]
k=np.stack([key(X[a],Z[b]) for a in(0,1) for b in(0,1)]); h=np.stack([lv(q,y) for q in k]); d=np.where(np.isnan(h),0,h-y); m=d[np.abs(d).argmax(0),np.arange(len(y))]; hit=np.isnan(h)&(np.abs(m)>=.25)&(np.abs(m)<=(1. if _b else 99))
for q in range(4):
    for i in np.nonzero(hit[q])[0]: add.setdefault(int(k[q,i]),set()).add((round(float(y[i]),2),round(float(m[i]),2)))
n=int(hit.sum())
print("段の無い升",len(add),"頂点",n)
if "fix" in sys.argv:
    E=np.repeat(np.arange(len(C.K)),np.diff(C.O)); KK=[C.K[E].astype(np.int64)];LV=[C.LV];DD=[C.DL];WW=[C.W]
    for a,o in add.items():
        u=[]
        for y,d in sorted(set((round(y,2),round(d,2)) for y,d in o)):
            if not u or y-u[-1][0]>.12: u.append((y,d))
        KK.append(np.full(len(u),a)); LV.append(np.array([t[0] for t in u])); DD.append(np.array([t[1] for t in u])); WW.append(np.ones(len(u)))
    KK,LV,DD,WW=map(np.concatenate,(KK,LV,DD,WW)); od=np.argsort(KK,kind="stable"); KK,LV,DD,WW=KK[od],LV[od],DD[od],WW[od]; Kf,cf=np.unique(KK,return_counts=True); assert cf.max()<256
    o=np.array([len(Kf),len(KK)],"<i4").tobytes()+Kf.astype("<i4").tobytes()+np.round(LV*100).astype("<i2").tobytes()+np.round(DD*100).astype("<i2").tobytes()+cf.astype("u1").tobytes()+np.round(WW*100).astype("u1").tobytes(); open(ND+"/conform.bin","wb").write(zlib.compress(o,9))
