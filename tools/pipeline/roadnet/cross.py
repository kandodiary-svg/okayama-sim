"""節点を共有しないのに、同じ高さで交わる線（車線・交差点の中の線）を数える: python3 cross.py データ"""
import sys,ln,numpy as np
from collections import defaultdict,Counter
T=ln.load(sys.argv[1]); L,C=T["lanes"],T["conns"]; n=len(L); cell=defaultdict(list); SEG=[]
for i,e in enumerate(L+C):
    p=e["p"]
    for k in range(len(p)-1):
        a,b=p[k],p[k+1]; j=len(SEG); SEG.append((i,a,b))
        for u in range(int(min(a[0],b[0])//12),int(max(a[0],b[0])//12)+1):
            for v in range(int(min(a[2],b[2])//12),int(max(a[2],b[2])//12)+1): cell[(u,v)].append(j)
I=np.array([s[0] for s in SEG]); A=np.array([s[1] for s in SEG]); B=np.array([s[2] for s in SEG]); P=set(); R=[]
def nodes(i):
    if i<n: return {L[i]["fr"],L[i]["to"]}
    c=C[i-n]; return {c["node"]}
adj=defaultdict(set)
for i,c in enumerate(C): adj[n+i]|={c["a"],c["b"]}
for J in cell.values():
    J=np.array(J)
    if len(J)<2: continue
    a=A[J][:,[0,2]]; r=B[J][:,[0,2]]-a
    d=a[None]-a[:,None]; cr=r[:,None,0]*r[None,:,1]-r[:,None,1]*r[None,:,0]; cr=np.where(abs(cr)<1e-9,1e-9,cr)
    t=(d[...,0]*r[None,:,1]-d[...,1]*r[None,:,0])/cr; u=(d[...,0]*r[:,None,1]-d[...,1]*r[:,None,0])/cr
    for x,y in zip(*np.nonzero((t>0)&(t<1)&(u>0)&(u<1))):
        i,j=int(I[J[x]]),int(I[J[y]])
        if i>=j or (i,j) in P: continue
        if i>=n and j>=n and C[i-n]["node"]==C[j-n]["node"]: continue
        if j>=n and i in adj[j]: continue
        p=A[J[x]]+(B[J[x]]-A[J[x]])*t[x,y]; q=A[J[y]]+(B[J[y]]-A[J[y]])*u[x,y]
        if abs(p[1]-q[1])>2.2: continue
        sn=abs(cr[x,y])/(np.hypot(*r[x])*np.hypot(*r[y])+1e-9); P.add((i,j)); R.append((p[0],p[2],p[1],q[1],i,j,sn))
big=lambda i:(L[i] if i<n else L[C[i-n]["a"]])["c"] in "tps"
g=defaultdict(list)
for r in R: g[(round(r[0]/40),round(r[1]/40))].append(r)
print("交わる組",len(R),"場所",len(g)); st=Counter()
for k,v in g.items(): st[(sum(big(r[4]) for r in v)>0,sum(big(r[5]) for r in v)>0,"横切る" if max(r[6] for r in v)>.5 else "斜め")]+=1
print(st)
B_=[(len(v),round(v[0][0]),round(v[0][1]),round(v[0][2],1),round(v[0][3],1),v[0][4],v[0][5],round(max(r[6] for r in v),2)) for v in g.values() if any(big(r[4]) and big(r[5]) for r in v)]
print(len(B_)); [print(*b) for b in sorted(B_,reverse=True)[:45]]
json_=__import__("json"); json_.dump([[float(v) for v in r] for r in R],open("/tmp/cross_%s.json"%sys.argv[1].strip("/").split("/")[-1].split(".")[0],"w"))
