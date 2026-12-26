"""つなぎ線と、同じ向きのとなりの車線の重なり: python3 cvl.py data"""
import sys,ln,numpy as np
from collections import defaultdict
T=ln.load(sys.argv[1]); L,C=T["lanes"],T["conns"]
def rs(p,s=1.0):
    p=np.asarray(p,float)[:,:3]; d=np.hypot(*np.diff(p[:,[0,2]],axis=0).T); a=np.r_[0,np.cumsum(d)]; n=max(2,int(a[-1]/s)+1); t=np.linspace(0,a[-1],n); return np.stack([np.interp(t,a,p[:,k]) for k in range(3)],1),t
cell=defaultdict(list); PL=[]
for i,l in enumerate(L):
    if l.get("na"): PL.append(None); continue
    q,t=rs(l["p"]); u=np.gradient(q[:,[0,2]],axis=0); u/=np.maximum(np.hypot(*u.T),1e-6)[:,None]; PL.append((q,u,t))
    for k,(x,z) in enumerate(q[:,[0,2]]): cell[(int(x//4),int(z//4))].append((i,k))
R=[]
for j,c in enumerate(C):
    q,t=rs(c["p"]); u=np.gradient(q[:,[0,2]],axis=0); u/=np.maximum(np.hypot(*u.T),1e-6)[:,None]; hit=defaultdict(int); at={}
    for k in range(len(q)):
        x,z=q[k,0],q[k,2]; seen=set()
        for a in(-1,0,1):
            for b in(-1,0,1):
                for i,m in cell.get((int(x//4)+a,int(z//4)+b),()):
                    if i in seen or i in(c["a"],c["b"]): continue
                    Q,U,_=PL[i]
                    if np.hypot(Q[m,0]-x,Q[m,2]-z)<1.75 and abs(Q[m,1]-q[k,1])<2 and U[m]@u[k]>.9: seen.add(i); hit[i]+=1; at[i]=(round(float(x)),round(float(z)))
    for i,n in hit.items():
        if n>=3: R.append((n,j,c["k"],c["a"],c["b"],i,L[i]["c"],at[i],c["node"][:1],[C[h]["b"] for h in range(0)]))
R.sort(reverse=True); print("つなぎ線が同じ向きの車線に重なる",len(R),"大通り",sum(r[6] in "tps" for r in R)); 
for r in R[:25]: print(r)
