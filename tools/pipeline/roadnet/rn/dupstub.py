"""2 つの交差点を結ぶ道が並んで 2 本ある時、格下のごく短い方（12m 未満の細い道）へは AI の車を入れない（ぐるりと戻る線になるため）: python3 dupstub.py DATA"""
import sys,json; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; J=json.load(open(D+"/traffic.json")); I=defaultdict(set);O=defaultdict(set); rk=dict(t=0,p=0,s=1,r=3,u=3)
for c in C: O[c["a"]].add(c["node"]); I[c["b"]].add(c["node"])
G=defaultdict(list); le=lambda i:float(np.hypot(*np.diff(L[i]["p"][:,[0,2]],axis=0).T).sum()); off=set()
for i in range(len(L)):
    for a in I[i]:
        for b in O[i]: G[(a,b)].append(i); G[(b,a)].append(i)
for v in G.values():
    for i in v:
        if le(i)<12 and rk[L[i]["c"]]==3 and any(rk[L[j]["c"]]<2 and le(j)<40 for j in v): off.add(i)
# 本線（t/p/s）のただ一つの入り口は閉じない（城下の西向き）
sole=lambda i:any(C[c]["a"]==i and L[C[c]["b"]]["c"] in "tps" and all(C[k]["a"] in off or C[k].get("na") for k in range(len(C)) if C[k]["b"]==C[c]["b"]) for c in range(len(C)))
off={i for i in off if not sole(i)}
n=0
for i in off:
    src=[c for c in range(len(C)) if C[c]["b"]==i]
    if all(any(C[k]["a"]==C[c]["a"] and k!=c and C[k]["b"] not in off and not C[k].get("na") for k in range(len(C))) for c in src if L[C[c]["a"]]["c"]!="u"):
        for c in src: J["conns"][c]["na"]=1; n+=1
        J["lanes"][i]["na"]=1; print("入れない短い道",i,L[i]["p"][0][[0,2]].round().tolist())
json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":")); print("つなぎ",n)
