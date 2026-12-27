"""小さな交差点が続く所の短い車線（8m 未満・信号なし）を、前後のつなぎ線と 1 本にまとめる: python3 joinshort.py DATA 番号の一覧.json"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np; from lnio import *
from collections import defaultdict
D=_a[1]; XS=json.load(open(_a[2])); J=json.load(open(D+"/traffic.json")); T=ln.load(D); L=J["lanes"]; C=J["conns"]; P=[c["p"] for c in T["conns"]]; PL=[l["p"] for l in T["lanes"]]; new={}; rep={}; sg=set(J["sig_nodes"]); XP=defaultdict(set)
for a,b in J["x"]: XP[a].add(b); XP[b].add(a)
def find(n):
    while n in rep: n=rep[n]
    return n
I=defaultdict(set); O=defaultdict(set)
for j,c in enumerate(C): I[c["b"]].add(j); O[c["a"]].add(j)
hd=lambda p,e:(lambda v:v/(np.hypot(*v)+1e-9))((p[-1]-p[max(0,len(p)-3)] if e else p[min(2,len(p)-1)]-p[0])[[0,2]])
ok=lambda j:not C[j].get("na") and not L[C[j]["a"]].get("na") and not L[C[j]["b"]].get("na")
n0=len(C); done=skip=uturn=0
for X in XS:
    A=[j for j in I[X] if ok(j)]; B=[j for j in O[X] if ok(j)]
    if L[X].get("na") or L[X].get("sig") or not A or not B: skip+=1; continue
    ns={find(C[j]["node"]) for j in A+B}
    if len([n for n in ns if n in sg])>1: skip+=1; continue
    N=next((n for n in ns if n in sg),sorted(ns)[0])
    for n in ns:
        if n!=N: rep[n]=N
    made=0
    for i in A:
        for o in B:
            a,b=C[i],C[o]
            if L[a["a"]]["fr"]==L[b["b"]]["to"] and hd(PL[a["a"]],1)@hd(PL[b["b"]],0)<-.8: uturn+=1; continue
            p=np.vstack([P[i],PL[X][1:],P[o][1:]]); d=al(p); k=np.r_[True,np.diff(d)>.05]; p,d=p[k],d[k]; u=np.linspace(0,d[-1],max(4,int(d[-1]/.8)+1)); q=np.stack([np.interp(u,d,p[:,c]) for c in range(3)],1)
            for _ in range(8): q[1:-1]=q[1:-1]*.5+(q[:-2]+q[2:])*.25
            h,g=hd(PL[a["a"]],1),hd(PL[b["b"]],0); cr=h[0]*g[1]-h[1]*g[0]; k="s" if h@g>.86 else ("r" if cr>0 else "l")
            e={"a":a["a"],"b":b["b"],"k":k,"v":min(a["v"],b["v"]),"node":N}
            for f in("mg","bs","ly"):
                if a.get(f) or b.get(f): e[f]=a.get(f) or b.get(f)
            m=len(C); C.append(e); P.append(q); new[("conns",m)]=q; I[e["b"]].add(m); O[e["a"]].add(m); made+=1
            for t in XP[i]|XP[o]: XP[m].add(t); XP[t].add(m); J["x"].append([m,t])
    if not made: skip+=1; continue
    L[X]["na"]=1; done+=1
    for j in A+B: C[j]["na"]=1
for c in C: c["node"]=find(c["node"])

save(D,J,{**new}); print("まとめた",done,"見送り",skip,"新しい線",len(C)-n0,"折り返しは作らない",uturn)
