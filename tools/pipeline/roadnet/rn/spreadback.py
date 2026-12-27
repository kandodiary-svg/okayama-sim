"""行きと帰りを離した線（spread.py）のうち、直進がふくらんだ物・口が 5m 以上離れた相手しかいない物・3m 未満の物を戻す: python3 spreadback.py 離す前のND ND [fix]
直進のふくらみ（端と端を結ぶ線からの離れ）の増えは 0.25m まで"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio
from collections import defaultdict
O,D=sys.argv[1:3]; A=ln.load(O); B=ln.load(D); L,C=B["lanes"],B["conns"]; al=lnio.al
def rs(p,n): s=al(p); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def bul(q): u=(q[-1]-q[0])[[0,2]]; u/=np.hypot(*u)+1e-9; d=q[:,[0,2]]-q[0,[0,2]]; return np.abs(d[:,0]*u[1]-d[:,1]*u[0]).max()
N=defaultdict(list); [N[c["node"]].append(i) for i,c in enumerate(C) if not c.get("na") and c["k"]!="u"]; hy=lambda a,b:np.hypot(a[0]-b[0],a[2]-b[2])
new={}; st=defaultdict(int)
for i,(a,b) in enumerate(zip(A["conns"],C)):
    p,q=a["p"],b["p"]; n=max(5,int(al(q)[-1]/.5)+2); u,v=rs(p,n),rs(q,n); d=np.abs(u-v)[:,[0,2]].max()
    if d<.03: continue
    st["離した線"]+=1; f=1.
    J=[j for j in N[b["node"]] if j!=i and L[C[j]["b"]]["to"]==L[b["a"]]["fr"] and L[C[j]["a"]]["fr"]==L[b["b"]]["to"] and hy(C[j]["p"][-1],p[0])<5 and hy(C[j]["p"][0],p[-1])<5]
    if not J: f=0; st["近い相手がいない"]+=1
    elif al(p)[-1]<3: f=0; st["3m 未満"]+=1
    elif b["k"]=="s":
        x=bul(v)-bul(u)
        if x>.25: f=.25/x; st["直進のふくらみを小さく"]+=1
    if f<1:
        w=np.linspace(0,1,n)[:,None]; e0=q[0]-p[0]; e1=q[-1]-p[-1]; z=u+e0*(1-w)+e1*w; new["conns",i]=z+(v-z)*f
print(dict(st),"変える",len(new))
if "fix" in sys.argv: lnio.save(D,json.load(open(D+"/traffic.json")),new)
