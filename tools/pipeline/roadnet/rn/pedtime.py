"""歩行者の青が、横断歩道を 1.2m/s で渡りきるには短い信号: いちばん長い現示から秒数を移す（長い現示の始まりの時刻は変えない）: python3 pedtime.py DATA [fix] [除く組,…]"""
import sys,json,math; import numpy as np; from collections import defaultdict
_a=sys.argv; D=_a[1]; P=json.load(open(D+"/peds.json")); S=json.load(open(D+"/scene.json")); I=S["isects"]; mx=set(P.get("mx") or []); skip={int(x) for x in _a[3].split(",") if x} if len(_a)>3 else set()
need=defaultdict(lambda:defaultdict(float))
for ei,e in enumerate(P["edges"]):
    if e[2]!=1 or ei in mx or e[5]<0: continue
    q=np.array(e[8],float).reshape(-1,2); l=float(np.hypot(*np.diff(q,axis=0).T).sum()); need[e[5]][e[6]]=max(need[e[5]][e[6]],l/1.2+1.4)
n=0; rest=[]; done=[]
for g,v in need.items():
    ph=I[g].get("phs")
    if ph is None: ph=[62,48]
    if g in skip or g in(0,): continue
    ph=list(ph); o=list(ph); m=max(range(len(ph)),key=lambda k:ph[k])
    for p,s in sorted(v.items(),key=lambda r:-r[1]):
        if p>=len(ph): continue
        d=math.ceil(s)-ph[p]
        while d>0:
            c=[(ph[k]-max(math.ceil(v.get(k,0)),min(45,int(ph[k]*.8)) if k==m else 20),k) for k in range(len(ph)) if k!=p and ph[k]>=20]; c=max(c) if c else (0,-1)
            if c[0]<=0: break
            t=min(d,c[0]); ph[c[1]]-=t; ph[p]+=t; d-=t
        if d>0: rest.append((g,p,d,o))
    if ph!=o:
        I[g]["off"]=I[g]["off"]+sum(ph[:m])-sum(o[:m]); I[g]["phs"]=ph; n+=1; done.append(g)
print("青を配り直した交差点",n,"まだ足りない",rest); print(",".join(map(str,done)))
if len(_a)>2 and _a[2]=="fix": json.dump(S,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":"))
