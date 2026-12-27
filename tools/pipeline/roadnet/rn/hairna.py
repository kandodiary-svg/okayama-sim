"""街の車には曲がれない折り返し（きつすぎる線）を、街の車だけ通さない: python3 hairna.py DATA 半径大 半径細"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln; from crvx import crv; from collections import defaultdict
D=_a[1]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); L,C=T["lanes"],T["conns"]; na=lambda c:c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na"); O=defaultdict(set); I=defaultdict(set)
for i,c in enumerate(C):
    if not na(c): O[c["a"]].add(i); I[c["b"]].add(i)
n=0
for i,c in enumerate(C):
    if na(c): continue
    g=L[c["a"]]["c"] in "tps" or L[c["b"]]["c"] in "tps"; r=crv(c["p"])
    if r<(float(_a[2]) if g else float(_a[3])):
        a,b=c["a"],c["b"]
        if len(O[a])>1 and len(I[b])>1: J["conns"][i]["na"]=1; O[a].discard(i); I[b].discard(i); n+=1; print("通さない",i,a,b,round(r,1),c["p"][len(c["p"])//2][[0,2]].round().tolist())
        else: print("ほかに道が無い",i,a,b,L[a]["c"]+L[b]["c"],round(r,1),c["p"][len(c["p"])//2][[0,2]].round().tolist(),len(O[a]),len(I[b]))
print(n); json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
