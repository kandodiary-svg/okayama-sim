"""同じ車線から出る線どうしが、離れた後にもう一度交わる所: python3 sx.py data"""
import sys,ln,numpy as np
from collections import defaultdict
import pickle
T=pickle.load(open(sys.argv[1],"rb")) if sys.argv[1].endswith("pkl") else ln.load(sys.argv[1]); L,C=T["lanes"],T["conns"]; A=defaultdict(list); O=defaultdict(int)
def rs(p):
    p=np.asarray(p)[:,[0,2]]; d=np.hypot(*np.diff(p,axis=0).T); a=np.r_[0,np.cumsum(d)]; t=np.arange(0,a[-1]+.5,1.0); return np.c_[np.interp(t,a,p[:,0]),np.interp(t,a,p[:,1])]
for j,c in enumerate(C): A[c["a"]].append(j)
R=[]
for a,v in A.items():
    Q={j:rs(C[j]["p"]) for j in v}
    for x in range(len(v)):
        for y in range(x+1,len(v)):
            p,q=Q[v[x]],Q[v[y]]; n=min(len(p),len(q)); 
            if n<6: continue
            u=np.gradient(q,axis=0); D=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]); k=D.argmin(1); m=D[np.arange(len(p)),k]; sd=np.sign(u[k,0]*(p[:,1]-q[k,1])-u[k,1]*(p[:,0]-q[k,0]))
            w=(m>0.5)&(k<len(q)-1)&(k>0); s=sd[w]
            if len(s) and (s>0).sum()>2 and (s<0).sum()>2: i=int(np.nonzero(np.diff(sd*w))[0][-1]); R.append((round(float(m[w][:max(1,len(s)//2)].max()),1),C[v[x]]["k"],C[v[y]]["k"],a,C[v[x]]["b"],C[v[y]]["b"],p[min(i,len(p)-1)].round().tolist(),L[a]["c"]))
R.sort(reverse=True,key=lambda r:(r[7] in "tps",r[0])); print("離れてからもう一度交わる",len(R),"大通り",sum(r[7] in "tps" for r in R))
for r in R[:40]: print(r)
