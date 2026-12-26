"""大通りの上りと下りの車線の間がせまい所: python3 opw.py data"""
import sys,ln,numpy as np,pickle
from collections import defaultdict
T=pickle.load(open(sys.argv[1],"rb")) if sys.argv[1].endswith("pkl") else ln.load(sys.argv[1]); L=T["lanes"]; n=len(L); S=L+T["conns"]
cell=defaultdict(list); X=[];D=[];I=[]
for i,l in enumerate(S):
    c=l["c"] if i<n else max((L[l["a"]]["c"],L[l["b"]]["c"]),key="rustpq".find)
    if c not in "tps" or i>=n and l["k"]!="s": continue
    p=np.asarray(l["p"]); xz=p[:,[0,2]]; d=np.hypot(*np.diff(xz,axis=0).T); a=np.r_[0,np.cumsum(d)]; t=np.arange(0,a[-1],2.0); q=np.c_[np.interp(t,a,xz[:,0]),np.interp(t,a,xz[:,1]),np.interp(t,a,p[:,1])]
    if len(q)<2: continue
    u=np.gradient(q[:,:2],axis=0); u/=np.hypot(*u.T)[:,None]+1e-9; X.append(q);D.append(u);I.append(np.full(len(q),i))
X=np.concatenate(X);D=np.concatenate(D);I=np.concatenate(I); K=np.floor(X[:,:2]/3).astype(int)
for j,k in enumerate(map(tuple,K)): cell[k].append(j)
H=defaultdict(list)
for j in range(len(X)):
    B=[m for a in(-1,0,1) for b in(-1,0,1) for m in cell.get((K[j,0]+a,K[j,1]+b),()) if I[m]!=I[j]]
    if not B: continue
    B=np.array(B); d=np.hypot(*(X[B,:2]-X[j,:2]).T); ok=(D[B]@D[j]<-.95)&(np.abs(X[B,2]-X[j,2])<2)
    if ok.any(): m=d[ok].min(); H[I[j]].append((m,j))
for lim in(2.0,2.2,2.4,2.6,2.8):
    a=[i for i,v in H.items() if i<n and sum(m<lim for m,_ in v)>=3]; b=[i for i,v in H.items() if i>=n and sum(m<lim for m,_ in v)>=3]; print("間",lim,"m 未満が 6m 以上: 車線",len(a),"交差点の直進",len(b),end=" | ")
LS=float(sys.argv[2]) if len(sys.argv)>2 else 2.45
print(); R=sorted(((sum(m<LS for m,_ in v)*2,int(i),"車線" if i<n else "直進",round(min(v)[0],2),X[min(v)[1]][:2].round().tolist()) for i,v in H.items()),reverse=True)[:40]
for r in R: print(r)
