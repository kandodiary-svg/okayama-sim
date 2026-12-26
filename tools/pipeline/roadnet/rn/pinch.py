"""両方向とも AI の車が通る細い道で、向かいの線との間が 1.75m に満たない所が 3m 以上ある物: 片方の向きを通さない（正面で向き合って動けなくなる・触れるため）: python3 pinch.py DATA [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=_a[1]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); L,C=J["lanes"],J["conns"]; G=T["lanes"]
def rs(p): d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; k=max(2,int(d[-1])+1); u=np.linspace(0,d[-1],k); return np.c_[np.interp(u,d,p[:,0]),np.interp(u,d,p[:,2])]
by=defaultdict(list); out=defaultdict(list); inn=defaultdict(list)
for i,l in enumerate(L): by[(l["fr"],l["to"])].append(i)
for j,c in enumerate(C):
    if not c.get("na"): out[c["a"]].append(c["b"]); inn[c["b"]].append(c["a"])
R=[]; seen=set()
for (a,b),v in by.items():
    if a==b or (b,a) not in by or (b,a) in seen: continue
    seen.add((a,b))
    for i in v:
        for j in by[(b,a)]:
            if L[i].get("na") or L[j].get("na") or max(L[i]["n"],L[j]["n"])>1 or L[i]["c"] in "tps" or L[j]["c"] in "tps": continue
            p,q=rs(G[i]["p"]),rs(G[j]["p"]); d=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]).min(1); m=int((d<1.75).sum())
            if m>2: R.append((m,i,j,p[len(p)//2].round().tolist()))
R.sort(key=lambda r:-r[0]); live=lambda i:not L[i].get("na")
def cost(i):     # i を通さない時に、行き先・来る車が無くなる車線の数
    bad=0
    for f in set(inn[i]):
        if live(f) and not any(live(b) and b!=i for b in out[f]): bad+=10 if L[f]["c"] in "tps" else 3
    for t in set(out[i]):
        if live(t) and not any(live(f) and f!=i for f in inn[t]): bad+=1
    return bad
n=sk=0; rest=[]
for m,i,j,q in R:
    if not live(i) or not live(j): continue
    a,b=cost(i),cost(j); k,c=(i,a) if a<=b else (j,b)
    if c>=3: sk+=1; rest.append((m,i,j,q,a,b)); continue
    L[k]["na"]=1; n+=1
print("せまい所のある両方向の道",len(R),"片方を止めた",n,"どちらも止められない",sk,rest[:6])
if len(_a)>2: json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
