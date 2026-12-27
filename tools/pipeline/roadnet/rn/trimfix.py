"""端を詰めた車線につながる線を、詰める前の道すじの上へ戻す: python3 trimfix.py 公開中のND 離した後のND ND [fix]
端が 0.6m 以上動いた線だけ。離した後の形がそのまま使えて、波打たず（むだな曲がり +30° まで）、ほかの線へ新しく近づかないならその形。だめなら 公開中の車線の端 + 公開中の線 + 公開中の車線の頭"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio; from trackpath import track
from collections import defaultdict
O,S_,D=sys.argv[1:4]; A=ln.load(O); S=ln.load(S_); B=ln.load(D); L,C=B["lanes"],B["conns"]; LA=A["lanes"]; al=lnio.al; hy=lambda a,b:float(np.hypot(a[0]-b[0],a[2]-b[2]))
def rs(p,n): s=al(p); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def wig(p):
    n=max(4,int(round(al(p)[-1]))+1); q=rs(p,n)[:,[0,2]]; d=np.diff(q,axis=0); a=np.unwrap(np.arctan2(d[:,1],d[:,0])); return np.degrees(np.abs(np.diff(a)).sum()-abs(a[-1]-a[0]))
new={}; st=defaultdict(int); N=defaultdict(list); [N[c["node"]].append(i) for i,c in enumerate(C)]
def dist(p,q):
    a=rs(p,max(4,int(al(p)[-1]/.4)+2)); b=rs(q,max(4,int(al(q)[-1]/.4)+2)); d=np.hypot(a[:,None,0]-b[None,:,0],a[:,None,2]-b[None,:,2]); d[np.abs(a[:,None,1]-b[None,:,1])>2.5]=99; return d.min()
cand=[]
for i,(a,b) in enumerate(zip(A["conns"],C)):
    p,q=a["p"],b["p"]; e0,e1=q[0],q[-1]
    if hy(p[0],e0)<.6 and hy(p[-1],e1)<.6: continue
    st["端が動いた線"]+=1; z=track(LA[b["a"]]["p"],p,LA[b["b"]]["p"],e0,e1)
    c=S["conns"][i]["p"]; ok=hy(c[0],e0)<.35 and hy(c[-1],e1)<.35
    if ok:
        t=np.linspace(0,1,len(c))[:,None]; c=c+(e0-c[0])*(1-t)+(e1-c[-1])*t; ok=wig(c)<=wig(z)+30
    cand.append((i,z,c if ok else None))
Z={i:z for i,z,_ in cand}
for i,z,c in cand:
    if c is not None:
        for j in N[C[i]["node"]]:
            if j==i or C[j]["a"]==C[i]["a"] or C[j]["b"]==C[i]["b"]: continue
            o=Z.get(j,C[j]["p"])
            if dist(c,o)<1.3 and dist(z,o)>=2: c=None; st["新しく近づくので元の道すじ"]+=1; break
    st["離した後の形" if c is not None else "元の道すじ"]+=1; new["conns",i]=z if c is None else c
print(dict(st),"変える",len(new))
if "fix" in sys.argv: J=json.load(open(D+"/traffic.json")); J.pop("wz",None); lnio.save(D,J,new)
