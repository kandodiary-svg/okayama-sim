"""dub.py の答えを当てる: 車線の端を切り、つなぎ線へ足す: python3 wapply.py DATA 答え,答え [止まる線の一覧.json]"""
import sys,json,pickle; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np; from lnio import *
from collections import defaultdict
D=_a[1]; J=json.load(open(D+"/traffic.json")); T=ln.load(D); L,C=T["lanes"],T["conns"]; F={}
for f in _a[2].split(","): F.update(pickle.load(open(f,"rb")))
F={i:v for i,v in F.items() if v[0]==0 and v[5]>v[6]+.15}
Ln=[al(l["p"])[-1] for l in L]; A=defaultdict(dict); B=defaultdict(dict)
for i,v in F.items():
    if v[2]>.02: A[C[i]["a"]][i]=v[2]
    if v[3]>.02: B[C[i]["b"]][i]=v[3]
drop=set()
for l in set(A)|set(B):
    while max(A[l].values(),default=0)+max(B[l].values(),default=0)>Ln[l]-1.5:
        a=max(A[l],key=A[l].get,default=None); b=max(B[l],key=B[l].get,default=None); k=a if b is None or a is not None and A[l][a]>=B[l][b] else b; (A if k==a else B)[l].pop(k); drop.add(k)
for k in drop: F.pop(k,None); A[C[k]["a"]].pop(k,None); B[C[k]["b"]].pop(k,None)
ca={l:max(v.values()) for l,v in A.items() if v}; cb={l:max(v.values()) for l,v in B.items() if v}
def at(p,d,s): return np.array([np.interp(s,d,p[:,k]) for k in range(3)])
def cut(p,a,b): d=al(p); k=(d>a+.05)&(d<b-.05); return np.vstack([at(p,d,a),p[k],at(p,d,b)])
new={}; mv=[]
for l in set(ca)|set(cb):
    p=L[l]["p"]; n=Ln[l]; a,b=ca.get(l,0),cb.get(l,0); new[("lanes",l)]=cut(p,b,n-a); s=J["lanes"][l].get("sig")
    if s:
        o=s["s"]; s["s"]=round(o-b,2); m=n-a-b
        if s["s"]>m-.3: q=at(p,al(p),o); s["s"]=round(m-.35,2); w=at(p,al(p),s["s"]+b); mv.append([l,round(o-b-s["s"],2),*q[[0,2]].round(2).tolist(),*w[[0,2]].round(2).tolist()])
for j,c in enumerate(C):
    a,b=c["a"],c["b"]; xa,xb=ca.get(a,0),cb.get(b,0); f=F.get(j)
    if not f and not xa and not xb: continue
    q=f[4] if f else c["p"]; ta,tb=(max(0,f[2]),max(0,f[3])) if f else (0,0); n=Ln[a]
    if xa>ta+.03: q=np.vstack([cut(L[a]["p"],n-xa,n-ta)[:-1],q])
    if xb>tb+.03: q=np.vstack([q,cut(L[b]["p"],tb,xb)[1:]])
    d=al(q); k=np.r_[True,np.diff(d)>.03]; new[("conns",j)]=q[k]
save(D,J,new); print("直した線",len(F),"取り合いで見送り",len(drop),"切った車線",len(set(ca)|set(cb)),"停止線を下げる",len(mv)); 
if len(_a)>3:
    import os; o=json.load(open(_a[3])) if os.path.exists(_a[3]) else []; json.dump(o+mv,open(_a[3],"w"))
