"""(-1700,-4060) の五差路: 20837→38513 の左折を内側、23460→13664・38512 側の右折を外側へ引き直す（向かい合ったまま動けなくなる所）: python3 fix503.py DATA"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np; from lnio import *; from crvx import crv
D=_a[1]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); C=T["conns"]; w=lambda x,y:np.array([-1700+(x-550)/16.18,-4062+(y-550)/16.18]); new={}
def spl(p,q,W):
    h0=p[1]-p[0]; h1=q[-1]-q[-2]; X=[p[0]]+[np.r_[a[0],0,a[1]] for a in W]+[q[-1]]; X=np.array(X); d=np.r_[0,np.cumsum(np.hypot(*np.diff(X[:,[0,2]],axis=0).T))]; u=np.arange(0,d[-1],.5); Z=np.stack([np.interp(u,d,X[:,k]) for k in(0,2)],1); Z=np.vstack([Z,q[-1][[0,2]]]); L0=[Z[0].copy(),Z[-1].copy()]; g0=h0[[0,2]]/np.hypot(*h0[[0,2]]); g1=h1[[0,2]]/np.hypot(*h1[[0,2]])
    for _ in range(60): Z[1:-1]=Z[1:-1]*.5+(Z[:-2]+Z[2:])*.25; Z[1]=L0[0]+g0*.5; Z[2]=L0[0]+g0*1.; Z[-2]=L0[1]-g1*.5; Z[-3]=L0[1]-g1*1.
    s=np.linspace(0,1,len(Z)); return np.stack([Z[:,0],p[0,1]+(q[-1,1]-p[0,1])*s,Z[:,1]],1)
f=lambda a,b:next(i for i,c in enumerate(C) if c["a"]==a and c["b"]==b)
i,j=f(20837,38513),f(23460,13664)
new[("conns",i)]=spl(C[i]["p"],C[i]["p"],[w(572,690),w(590,628),w(583,560),w(553,508),w(500,465),w(440,438)])
new[("conns",j)]=spl(C[j]["p"],C[j]["p"],[w(530,415),w(605,465),w(648,540),w(652,610),w(625,680),w(578,745)])
for k in new: print(k,"半径",round(float(crv(new[k])),1),"元",round(float(crv(C[k[1]]["p"])),1))
save(D,J,new)
