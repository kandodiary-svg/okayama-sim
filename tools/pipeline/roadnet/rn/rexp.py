"""traffic.json の x（交差点を共有しないのに交わる線の組）と bs（大型が曲がれない線）を、今の線から計算し直す: python3 rexp.py DATA [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln
from xc import xpairs,near,anti; from bsw import sweep; from collections import defaultdict
D=_a[1]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); L,C=J["lanes"],J["conns"]; n=len(L); rk=dict(t=3,p=4,s=2,u=1,r=0)
import xc; _cr=xc.cross; na=lambda k:L[k].get("na") if k<n else C[k-n].get("na") or L[C[k-n]["a"]].get("na") or L[C[k-n]["b"]].get("na")
xc.cross=lambda a,b:{q:v for q,v in _cr(a,b).items() if not na(q[0]) and not na(q[1])}
X,xna,xl,xs=xpairs(T["lanes"],T["conns"],lambda i:rk[L[i]["c"]]); print(xs)
ex=defaultdict(set); [ex[c["a"]].add(c["b"]) for c in C]; big_=lambda i:L[i]["c"] in "tps"
X+=[p for p in anti(T["lanes"],[c if big_(c["a"]) and big_(c["b"]) else dict(c,k="u") for c in T["conns"]]) if big_(p[1])]
S0={tuple(x) for x in X}; X+=[p for p in near(T["lanes"],T["conns"]) if p[1] not in ex[C[p[0]-n]["a"]] and tuple(p) not in S0 and (p[1],p[0]) not in S0]
na=lambda k:L[k].get("na") if k<n else C[k-n].get("na") or L[C[k-n]["a"]].get("na") or L[C[k-n]["b"]].get("na")
X=[[int(a),int(b)] for a,b in X if not na(a) and not na(b)]; O={tuple(sorted(x)) for x in J["x"]}; Q={tuple(sorted(x)) for x in X}; print("前",len(O),"今",len(Q),"同じ",len(O&Q)); a=[j for j in xna if not na(n+j)]; b=[i for i in xl if not na(i)]; print("高さが足りない線（新しく）",len(a),[(j,C[j]["a"],C[j]["b"]) for j in a][:20],"車線",len(b),b[:20])
rr=lambda c:L[c["a"]]["c"]=="r" or L[c["b"]]["c"]=="r"; B=set(sweep(T["lanes"],[c if not rr(c) else dict(c,k="u") for c in T["conns"]])); o={j for j,c in enumerate(C) if c.get("bs")}; print("大型が曲がれない線 前",len(o),"今",len(B),"同じ",len(o&B))
if len(_a)>2:
    J["x"]+=[q for q in X if tuple(sorted(q)) not in O]   # 前からある組は残し、新しく交わる組を足す
    for j,c in enumerate(C):
        c.pop("bs",None)
        if j in B: c["bs"]=1
    json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
