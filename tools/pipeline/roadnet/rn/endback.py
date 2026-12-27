"""信号の無い角で、待つ車の車体（車線の終わりの 4.5m）が、ほかの口から来る車の線をふさぐ所: 車線の終わりを手前へ下げ、切った分を交差点の線の頭へ付ける。番号は変えない: python3 endback.py DATA [fix]"""
import sys,os,json,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl",os.path.dirname(os.path.abspath(__file__))]; import ln; from lnio import save
from collections import defaultdict
T=ln.load(_a[1]); L,C=T["lanes"],T["conns"]; n=len(L); al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def smp(p,h=.5): d=al(p); u=np.linspace(0,d[-1],max(2,int(d[-1]/h)+1)); return np.stack([np.interp(u,d,p[:,k]) for k in(0,1,2)],1)
ok=lambda c:not c.get("na") and not L[c["a"]].get("na") and not L[c["b"]].get("na")
N=defaultdict(list); out=defaultdict(list); inn=defaultdict(list)
for i,c in enumerate(C):
    if ok(c): out[c["a"]].append(i); N[c["node"]].append(i)
allout=defaultdict(list)
for i,c in enumerate(C): allout[c["a"]].append(i)
new={}; st=defaultdict(int); LIM=float(os.environ.get("LIM",1.7)); rep=[]
for i,l in enumerate(L):
    if l.get("na") or not out[i] or l.get("sig"): continue
    nd=C[out[i][0]]["node"]; own=set(out[i]); PP=[]
    for j in N[nd]:
        c=C[j]
        if j in own or c["a"]==i or c["b"]==i or (L[c["a"]]["fr"]==l["fr"] and L[c["a"]]["to"]==l["to"]): continue
        PP.append(smp(c["p"]))
    if not PP: continue
    P=np.vstack(PP); p=l["p"]; d=al(p); ln_=d[-1]; u=np.arange(max(0,ln_-22),ln_+.01,.5); q=np.stack([np.interp(u,d,p[:,k]) for k in(0,1,2)],1); D=np.hypot(q[:,None,0]-P[None,:,0],q[:,None,2]-P[None,:,2]); D[np.abs(q[:,None,1]-P[None,:,1])>2]=9; m=D.min(1)<LIM
    if m[u>ln_-4.6].sum()*.5<1: continue
    # 手前から見て、初めてかかる点の 0.6m 手前
    e=None
    for s in np.arange(ln_-.5,max(6,ln_-18),-.5):
        if not m[(u>s-4.6)&(u<=s+.3)].any(): e=s-.3; break
    if e is None: st["下げられない"]+=1; rep.append(("×",i,l["c"],round(float(ln_)),*q[-1][[0,2]].round().tolist())); continue
    k=np.searchsorted(d,e); cut=np.array([np.interp(e,d,p[:,z]) for z in(0,1,2)]); head=np.vstack([p[:k],cut]); tail=np.vstack([cut,p[k:]]); 
    if np.hypot(*(tail[1]-tail[0])[[0,2]])<.05: tail=np.delete(tail,1,0)
    new[("lanes",i)]=head; st["下げた"]+=1; rep.append((round(float(ln_-e),1),i,l["c"],round(float(ln_)),*cut[[0,2]].round().tolist()))
    for j in allout[i]: cp=C[j]["p"]; new[("conns",j)]=np.vstack([tail,cp[1:]])
print(dict(st)); [print(*r) for r in rep[:80]] if len(_a)<4 else None
if len(_a)>3 if False else len(_a)>2: save(_a[1],json.load(open(_a[1]+"/traffic.json")),new)
