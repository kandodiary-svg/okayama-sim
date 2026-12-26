"""pinch.py でどちらの向きも止められなかった所: 行き先・来る車が無くなる手前と先の細い道までまとめて、少なく済む向きを通さない: python3 pinch2.py DATA [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=_a[1]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); L,C=J["lanes"],J["conns"]; G=T["lanes"]
def rs(p): d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; k=max(2,int(d[-1])+1); u=np.linspace(0,d[-1],k); return np.c_[np.interp(u,d,p[:,0]),np.interp(u,d,p[:,2])]
by=defaultdict(list); out=defaultdict(set)
for i,l in enumerate(L): by[(l["fr"],l["to"])].append(i)
for c in C:
    if not c.get("na"): out[c["a"]].add(c["b"])
inn=defaultdict(set)
for a,b in out.items():
    for q in b: inn[q].add(a)
def cas(i):
    cut={i}; q=[i]
    while q:
        k=q.pop()
        for a in inn[k]:
            if a in cut or L[a].get("na"): continue
            if all(b in cut or L[b].get("na") for b in out[a]):
                if L[a]["c"] in "tps": return None
                cut.add(a); q.append(a)
    return cut
n=0; rest=[]
for (a,b),v in list(by.items()):
    if a>=b or (b,a) not in by: continue
    for i in v:
        for j in by[(b,a)]:
            if L[i].get("na") or L[j].get("na") or max(L[i]["n"],L[j]["n"])>1 or L[i]["c"] in "tps" or L[j]["c"] in "tps": continue
            p,q=rs(G[i]["p"]),rs(G[j]["p"]); d=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]).min(1)
            if int((d<1.75).sum())<=2: continue
            S=[s for s in(cas(i),cas(j)) if s is not None and len(s)<=25]
            if not S: rest.append((i,j,p[len(p)//2].round().tolist())); continue
            s=min(S,key=len); n+=1; print(i,j,p[len(p)//2].round().tolist(),"通さない",sorted(s))
            for k in s: L[k]["na"]=1
print("まとめて止めた所",n,"残り",rest)
if len(_a)>2: json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
