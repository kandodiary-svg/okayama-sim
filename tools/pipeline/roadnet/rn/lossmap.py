"""張り直しの前と後で、R のまわり 6m の中の、面が無くなった所・歩道が舗装に変わった所を数える: python3 lossmap.py 前TAG.npz 後TAG.npz REPAVE.npz OUT.json"""
import sys,json,numpy as np; sys.path[:0]=["/tmp/w/rv/w"]; from hit import S as Sc
class S2(Sc): pass
A,B,RP,O=sys.argv[1:5]; r=np.load(RP); C=r["cells"]; Y=r["F"].mean(1); D={}
for dx in range(-6,7,2):
    for dz in range(-6,7,2):
        k=(C[:,0]+dx+20000).astype(np.int64)*100000+C[:,1]+dz+20000
        for q,y in ((k,Y),): D.setdefault("k",[]).append(q); D.setdefault("y",[]).append(y)
k=np.concatenate(D["k"]); y=np.concatenate(D["y"]); lv=np.round(y/2.5).astype(np.int64); u,i=np.unique(np.c_[k,lv],axis=0,return_index=True); k=k[i]; y=y[i]; X=np.repeat(k//100000-20000,4)+np.tile([.25,.75,.25,.75],len(k)); Z=np.repeat(k%100000-20000,4)+np.tile([.25,.25,.75,.75],len(k)); y=np.repeat(y,4)
def top(f):
    z=np.load(f); s=Sc.__new__(Sc); import hit; s.v=np.ascontiguousarray(z["v"]); s.m=z["m"]; s.g=hit.L.build(s.v.ctypes.data,len(s.v),4.0); P=np.c_[X,Z]; T=np.full(len(P),-99.); m=np.full(len(P),9,np.uint8)
    for a in range(0,len(P),500000):
        qi,ti,yy=s.q(P[a:a+500000]); qi=qi+a; ok=(s.m[ti]<=3)&(yy<y[qi]+1.2)&(yy>y[qi]-1.5); qi,ti,yy=qi[ok],ti[ok],yy[ok]; o=np.argsort(yy,kind="stable"); T[qi[o]]=yy[o]; m[qi[o]]=s.m[ti[o]]
    return T,m
from concurrent.futures import ThreadPoolExecutor
a,b=top(A),top(B); los=(a[1]<9)&(b[1]==9); gain=(a[1]==9)&(b[1]<9); w=(a[1]==1)&(b[1]==0); hx=np.c_[np.floor(X/12),np.floor(Z/12)].astype(int); u,inv=np.unique(hx,axis=0,return_inverse=True); inv=inv.ravel(); c=[np.bincount(inv,q)*.25 for q in(los,w,gain)]
print("無くなった面 %.0f m2 歩道→舗装 %.0f m2 増えた面 %.0f m2 見た広さ %.0f"%(los.sum()*.25,w.sum()*.25,gain.sum()*.25,len(X)*.25)); o=np.argsort(-(c[0]+c[1])); L=[[int(u[i][0]*12+6),int(u[i][1]*12+6)]+[round(float(q[i]),1) for q in c] for i in o if c[0][i]+c[1][i]>=1]; print(len(L),L[:24]); json.dump(L,open(O,"w"))
