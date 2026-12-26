"""直進もする車線の右折の矢印（a2）・右折だけの車線の矢印（ar）に合わせて、同じ向きの灯器（signals.json）に矢印の灯を付ける: python3 arhead.py DATA [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=_a[1]; L=ln.load(D)["lanes"]; J=json.load(open(D+"/signals.json")); H=J["approaches"] if isinstance(J,dict) else J; by=defaultdict(list); I=json.load(open(D+"/scene.json"))["isects"]
for h in H: by[h["g"]].append(h)
n=0; bad=[]; no=[]
for i,l in enumerate(L):
    s=l.get("sig"); ar=s and s.get("ar",s.get("a2"))
    if ar is None or l.get("na"): continue
    p=l["p"][:,[0,2]]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; f=lambda q:np.array([np.interp(q,d,p[:,0]),np.interp(q,d,p[:,1])]); a=f(s["s"]); u=a-f(max(0,s["s"]-4)); u/=np.hypot(*u)+1e-9
    k=[h for h in by[s["g"]] if h["ph"]==s["ph"] and h["dx"]*u[0]+h["dz"]*u[1]>.8 and np.hypot(h["fx"]-a[0],h["fz"]-a[1])<90]
    if not k: no.append((i,s["g"])); continue
    if any(h.get("ar")==ar for h in k): continue
    if all(h.get("ar") is not None for h in k): bad.append((i,s,[h["ar"] for h in k])); continue
    for h in k:
        if h.get("ar") is None: h["ar"]=ar
    n+=1
print("矢印の灯を付けた車線",n,"灯器が無い",len(no),no[:5],"別の現示の矢印",bad[:5])
if len(_a)>2: json.dump(J,open(D+"/signals.json","w"),ensure_ascii=False,separators=(",",":"))
