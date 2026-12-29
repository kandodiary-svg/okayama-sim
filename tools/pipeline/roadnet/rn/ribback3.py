"""高さも見て、引き直しで消えた線を前の三角形で戻し、前に無かった高さの線を消す（上下に道が重なる所。ribback.py は上から見た形しか見ない）: python3 ribback3.py 前のND ND [fix] [KEEP=x0,z0,x1,z1 …]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio, markwidth as mw
O,D=sys.argv[1:3]; A=marksio.load(O); B=marksio.load(D); KP=[tuple(map(float,a[5:].split(","))) for a in sys.argv if a.startswith("KEEP=")]; H=float(__import__("os").environ.get("LH","2.4"))
def sh(T,ph): U=T.copy(); U[:,:,0]+=20000*(np.floor(T[:,:,1].mean(1)/H+ph)+3)[:,None]; return U
def lost(P,Q):
    """P の三角形のうち、Q に（同じ高さの）線が無い物"""
    r=None
    for ph in(0,.5):
        p=sh(P,ph); q=sh(Q,ph); L,j,d,w=mw.prep(p); t=np.nonzero((w>.03)&(L.max(1)>.2))[0]; n=len(t); c=p[t].mean(1)[:,[0,2]]; e=p[t,j[t]][:,[0,2]]; l=L[t,j[t]]; X=[];U=[]
        for f in(.2,.5,.8): x=e+d[t]*(l*f)[:,None]; X.append(x+(c-x)*.3); U.append(d[t])
        X=np.concatenate(X);U=np.concatenate(U); W,C,_,_=mw.profile(q,X,U); off=np.where(W>0,np.maximum(np.abs(C)-W/2,0),9)>.12; g=(off[:n].astype(int)+off[n:2*n]+off[2*n:])>=2; k=np.zeros(len(P),bool); k[t]=g; r=k if r is None else r&k
    return r
def big(T,b):
    R=np.nonzero(b)[0]
    if not len(R): return R
    P=T[R].mean(1); k=np.c_[np.round(P[:,[0,2]]/1.5),np.round(P[:,1]/2)].astype(int); u,inv=np.unique(k,axis=0,return_inverse=True); ar=np.abs(np.cross(T[R][:,1]-T[R][:,0],T[R][:,2]-T[R][:,0])[:,1])/2; s=np.bincount(inv.ravel(),weights=ar); return R[s[inv.ravel()]>.06]
ar=lambda T:float((np.abs(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])[:,1])/2).sum())
def show(T):
    G={}
    for p in T.mean(1): k=(round(p[0]/25)*25,round(p[2]/25)*25); G[k]=G.get(k,0)+1
    return sorted(G.items(),key=lambda q:-q[1])[:14]
r=big(A,lost(A,B)); c=A[r].mean(1)
for a in KP: m=(c[:,0]>a[0])&(c[:,2]>a[1])&(c[:,0]<a[2])&(c[:,2]<a[3]); r=r[~m]; c=c[~m]
print("消えた線を戻す",len(r),"m2",round(ar(A[r]),1),show(A[r]))
x=big(B,lost(B,A)); c=B[x].mean(1)
for a in KP: m=(c[:,0]>a[0])&(c[:,2]>a[1])&(c[:,0]<a[2])&(c[:,2]<a[3]); x=x[~m]; c=c[~m]
print("前に無かった線",len(x),"m2",round(ar(B[x]),1),show(B[x]))
if "fix" in sys.argv: k=np.ones(len(B),bool); k[x]=False; marksio.save(D,np.concatenate([B[k],A[r]]))
