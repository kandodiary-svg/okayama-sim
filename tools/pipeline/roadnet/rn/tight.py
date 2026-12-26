"""きつい曲がり（真ん中の半径 5.5m 未満、または大型車の車体がとなりの流れに大きくかかる）しか出口の無い車線へ、大型車を入れない: python3 tight.py DATA"""
import sys,json; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; J=json.load(open(D+"/traffic.json")); O=defaultdict(list)
def rad(p):
    p=p[:,[0,2]]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    if d[-1]<4: return 99
    s=np.arange(0,d[-1],.5); q=np.stack([np.interp(s,d,p[:,k]) for k in(0,1)],1); u=np.diff(q,axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); w=8
    return .5*w/max(1e-3,np.abs(h[w:]-h[:-w]).max()) if len(h)>w else 99
for i,c in enumerate(C):
    if not c.get("na"): O[c["a"]].append((c["b"],rad(c["p"])<5.5))
bad={i for i,l in enumerate(L) if l.get("nw")}; n0=len(bad); new=set()
for it in range(12):          # 出口が全部きつい・大型車の入れない車線なら、その手前も入れない
    ch=0
    for i in O:
        if i in bad or i in new: continue
        if all(t or b in bad or b in new for b,t in O[i]): new.add(i); ch+=1
    if not ch: break
for i in new: J["lanes"][i]["nw"]=1
km=sum(float(np.hypot(*np.diff(L[i]["p"][:,[0,2]],axis=0).T).sum()) for i in new if L[i]["c"] in "tps")/1000
print("大型車を入れない車線",n0,"→",n0+len(new),"うち大通り",sum(L[i]["c"] in "tps" for i in new),round(km,1),"km", 19130 in new, 19131 in new); json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
