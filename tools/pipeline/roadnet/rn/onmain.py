"""本線（t/p/s）の車線の上に、細い道の線が重なっている所: 逆向きに 15m 以上重なる物には AI の車を通さない（na）。行き先が無くなる細い道も同じ: python3 onmain.py DATA [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=_a[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; cell=defaultdict(list)
def rs(p): d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; k=max(2,int(d[-1])+1); u=np.linspace(0,d[-1],k); q=np.stack([np.interp(u,d,p[:,j]) for j in range(3)],1); g=np.gradient(q[:,[0,2]],axis=0); return q,g/(np.hypot(*g.T)[:,None]+1e-9)
R=[rs(l["p"]) for l in L]
for i,l in enumerate(L):
    if l["c"] in "tps" and not l.get("na"):
        for a,b in zip(*R[i]): cell[int(a[0]//4),int(a[2]//4)].append((a,b))
cut=set()
for i,l in enumerate(L):
    if l["c"] in "tps" or l.get("na"): continue
    op=sm=0; n=len(R[i][0])
    for a,b in zip(*R[i]):
        m=[(np.hypot(p[0]-a[0],p[2]-a[2]),float(b@w)) for dx in(-1,0,1) for dz in(-1,0,1) for p,w in cell.get((int(a[0]//4)+dx,int(a[2]//4)+dz),()) if abs(p[1]-a[1])<2.4]
        m=[q for q in m if q[0]<2.2 and abs(q[1])>.9]
        if m: op+=min(m)[1]<0; sm+=min(m)[1]>0
    if op>=15: cut.add(i)
n0=len(cut); out=defaultdict(set)
for c in C:
    if not c.get("na"): out[c["a"]].add(c["b"])
dead=lambda i:i in cut or L[i].get("na")
while True:
    add={a for a,b in out.items() if not dead(a) and L[a]["c"] not in "tps" and all(dead(q) for q in b) and b&cut}
    if not add: break
    cut|=add
bad=[a for a,b in out.items() if not dead(a) and all(dead(q) for q in b) and b&cut]
print("本線に重なる細い道",n0,"行き先が無くなる道も入れて",len(cut),"行き先の無い本線",bad,sorted(cut))
if len(_a)>2:
    J=json.load(open(D+"/traffic.json"))
    for i in cut: J["lanes"][i]["na"]=1
    json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
