"""前の版より大きくふくらむようになった線を、前の版の形へ戻す: python3 revsw.py DATA OLD"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np; from lnio import *; from crvx import crv
D,O=_a[1:3]; T=ln.load(D); T0=ln.load(O); J=json.load(open(D+"/traffic.json")); L,C=T["lanes"],T["conns"]; L0,C0=T0["lanes"],T0["conns"]
def sw(p):
    q=p[:,[0,2]]; a=q[1]-q[0]; b=q[-1]-q[-2]; a=a/(np.hypot(*a)+1e-9); b=b/(np.hypot(*b)+1e-9); x=np.degrees(np.arctan2(a[0]*b[1]-a[1]*b[0],a@b)); s=np.sign(x)
    return x,max(float((((q-q[0])@np.array([-a[1],a[0]]))*-s).max()),float((((q-q[-1])@np.array([-b[1],b[0]]))*-s).max()))
new={}; R=[]
for i,c in enumerate(C0):
    d=C[i]
    if c["k"] not in "lr" or d.get("na") or len(c["p"])==len(d["p"]) and np.abs(c["p"]-d["p"]).max()<.05: continue
    x,u=sw(d["p"]); 
    if not 40<abs(x)<165 or u<1.0: continue
    x0,u0=sw(c["p"]); r0,r1=crv(c["p"]),crv(d["p"])
    if u0>u-.9 or r0<2.6 and r0<r1-.8 and u<4: continue
    p=c["p"]; a=d["p"][0]; b=d["p"][-1]; g=max(np.hypot(*(a-p[0])[[0,2]]),0); h=np.hypot(*(b-p[-1])[[0,2]]); pa=L0[c["a"]]["p"]; pb=L0[c["b"]]["p"]   # 切った車線の分を足す
    def tail(P,q):   # P の終わりの q から先
        s=al(P); k=np.hypot(P[:,0]-q[0],P[:,2]-q[2]); t=np.arange(0,s[-1],.25); Z=np.stack([np.interp(t,s,P[:,m]) for m in range(3)],1); j=np.hypot(Z[:,0]-q[0],Z[:,2]-q[2]).argmin(); return Z[j:]
    if g>.1: p=np.vstack([a[None],tail(pa,a)[1:-1],p]) 
    if h>.1: p=np.vstack([p,tail(pb[::-1],b)[1:-1][::-1],b[None]])
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; p=p[np.r_[True,np.diff(s)>.02]]
    if np.abs(p[0]-a).max()>.3 or np.abs(p[-1]-b).max()>.3: print("合わない",i); continue
    p[0],p[-1]=a,b; R.append((i,round(u,1),round(sw(p)[1],1),round(float(r1),1),round(float(crv(p)),1))); new[("conns",i)]=p
print(len(R),R[:60]); save(D,J,new)
