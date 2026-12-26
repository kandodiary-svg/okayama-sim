"""まだ建物の中を 2m 以上通る細い道の線は、AI の車を通さない（na）: python3 nabld.py DATA"""
import sys,json; sys.path[:0]=["/home/claude/tl/rn"]; from bl import *
D=sys.argv[1]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); L,C=J["lanes"],J["conns"]
hl=[i for i,l in enumerate(T["lanes"]) if l["c"] not in "tps" and (lambda q:B(q[:,0],q[:,1]).sum())(samp(l["p"]))>=4]; hc=[i for i,c in enumerate(T["conns"]) if not(L[c["a"]]["c"] in "tps" and L[c["b"]]["c"] in "tps") and (lambda q:B(q[:,0],q[:,1]).sum())(samp(c["p"]))>=5]
out={}
for j,c in enumerate(C): out.setdefault(c["a"],[]).append(j)
live=lambda i:[j for j in out.get(i,[]) if not C[j].get("na") and not L[C[j]["b"]].get("na")]
had={i for i in range(len(L)) if live(i)}; nl=nc=0
for i in hl:
    if not L[i].get("na"): L[i]["na"]=1; nl+=1
for j in hc:
    if not C[j].get("na"): C[j]["na"]=1; nc+=1
bn=0; big=[]
while True:      # 行き先が無くなった細い道も入れない
    k=[i for i in had if not L[i].get("na") and not live(i)]
    k2=[i for i in k if L[i]["c"] not in "tps"]
    if not k2: break
    for i in k2: L[i]["na"]=1; bn+=1
print("車線",len(hl),"新しく通さない",nl,"交差点の線",len(hc),"新しく",nc,"行き先が無くなって",bn,"大通りで行き先なし",[(i,L[i]["c"]) for i in k if L[i]["c"] in "tps"])
json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
