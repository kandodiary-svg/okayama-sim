"""(1) 本線（t/p/s）の車線の上に、細い道の線が重なっている所: 逆向きに 15m 以上、または同じ向きに 12m 以上重なる物には AI の車を通さない（na）。行き先が無くなる細い道も同じ: python3 onmain.py DATA [fix]
(2) 節点の無い所で、本線の車線と同じ高さで交わる細い道も同じ。交差点の中の線どうしなら、お互いに見て待つ組（x）に入れる"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np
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
    if op>=15 or sm>=12: cut.add(i)
from xc import cross
n=len(L); X={tuple(sorted(a)) for a in T["x"]}; cc=set(); newx=[]; mj=lambda i:(L[i]["c"] if i<n else L[C[i-n]["a"]]["c"]) in "tps"
def nai(i): return bool(L[i].get("na")) or i in cut if i<n else bool(C[i-n].get("na") or any(L[q].get("na") or q in cut for q in(C[i-n]["a"],C[i-n]["b"])))
for (i,j),(dy,x,z) in cross(L,C).items():
    if abs(dy)>1.6 or nai(i) or nai(j) or tuple(sorted((i,j))) in X or i>=n and j>=n and C[i-n]["node"]==C[j-n]["node"]: continue
    A=set((i,) if i<n else (C[i-n]["a"],C[i-n]["b"])); B=set((j,) if j<n else (C[j-n]["a"],C[j-n]["b"]))
    if A&B or i<n and j<n and mj(i)==mj(j): continue
    if (i<n or j<n) and mj(i)!=mj(j):
        k=j if mj(i) else i
        if k<n: cut.add(k)
        else: cc.add(k-n)
    else: newx.append([i,j])
print("本線と交わる細い道",len(cut),"通さない線",len(cc),"見て待つ組に足す",newx)
n0=len(cut); out=defaultdict(set)
for j,c in enumerate(C):
    if not c.get("na") and j not in cc: out[c["a"]].add(c["b"])
inn=defaultdict(set); [inn[b].add(a) for a,q in out.items() for b in q]
keep={i for i in cut if L[i]["c"] not in "tps" for b in out[i] if L[b]["c"] in "tps" and not L[b].get("na") and all(q in cut or L[q].get("na") for q in inn[b])}; cut-=keep; print("本線のただ一つの入り口なので開けておく",sorted(keep))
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
    for j in cc: J["conns"][j]["na"]=1
    J["x"]+=newx
    json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
