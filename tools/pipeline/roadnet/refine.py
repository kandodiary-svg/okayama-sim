"""点検の数から、道そのものが曲がっている所・本当の行き止まりを除く: python3 refine.py audit_x.json"""
import json,sys,numpy as np,osmx
LIM=60 if "all" in sys.argv else 6
from collections import defaultdict,Counter
W,N=osmx.load(); W=[w for w in W if w["tags"].get("highway") and w["tags"]["highway"] not in("footway","path","steps","cycleway","corridor","platform","construction","proposed","elevator","bridleway")]
cell=defaultdict(list); S=[]; adj=defaultdict(list); XY={}
for w in W:
    for a,b,p,q in zip(w["nodes"],w["nodes"][1:],w["xy"],w["xy"][1:]):
        if a==b: continue
        j=len(S); S.append((a,b,p,q)); adj[a].append(b); adj[b].append(a); XY[a]=np.array(p); XY[b]=np.array(q)
        for u in range(int(min(p[0],q[0])//20),int(max(p[0],q[0])//20)+1):
            for v in range(int(min(p[1],q[1])//20),int(max(p[1],q[1])//20)+1): cell[(u,v)].append(j)
END=np.array([XY[n] for n in adj if len(set(adj[n]))==1])
def walk(n,prev,D):
    """n から先へ D m（いちばんまっすぐな枝）"""
    P=[XY[prev],XY[n]]; 
    while D>0:
        h=P[-1]-P[-2]; h=h/(np.hypot(*h)+1e-9); c=[m for m in set(adj[n]) if m!=prev]
        if not c: break
        m=max(c,key=lambda m:(XY[m]-XY[n])@h/(np.hypot(*(XY[m]-XY[n]))+1e-9)); D-=np.hypot(*(XY[m]-XY[n])); prev,n=n,m; P.append(XY[m])
    return P[1:]
def turn(p,R=22):
    """いちばん近い道の、前後 R m の向きの変化の合計（度）と、最大の折れ"""
    b=None
    for u in(-1,0,1):
        for v in(-1,0,1):
            for j in cell.get((int(p[0]//20)+u,int(p[1]//20)+v),()):
                a,c,x,y=S[j]; x=np.array(x);y=np.array(y); e=y-x; t=np.clip((p-x)@e/(e@e+1e-9),0,1); d=np.hypot(*(p-x-e*t))
                if b is None or d<b[0]: b=(d,a,c)
    if b is None or b[0]>14: return 0,99
    P=walk(b[1],b[2],R)[::-1]+walk(b[2],b[1],R); P=np.array(P); L=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; q=np.linspace(0,L[-1],max(3,int(L[-1]/4)+1)); P=np.stack([np.interp(q,L,P[:,0]),np.interp(q,L,P[:,1])],1); d=np.diff(P,axis=0); a=np.arctan2(d[:,1],d[:,0]); s=np.abs((np.diff(a)+np.pi)%(2*np.pi)-np.pi); return float(np.degrees(s.sum())),b[0]
J=json.load(open(sys.argv[1])); R,P=J["R"],J["P"]
for k in R:
    v=P[k]; ex=0; left=[]
    for q in v if any(x in k for x in("急な折れ","ふらつき","先のつながらない","入れない")) else []:
        p=np.array(q[:2])
        if "折れ" in k or "ふらつき" in k: ok=turn(p)[0]>(12 if "ふらつき" in k else 14 if "大通り" in k else 18)
        else: ok=np.hypot(*(END-p).T).min()<16
        ex+=ok
        if not ok: left.append(q)
    if v and (ex or left): print(f"{R[k]:6d} → {len(left):5d}  {k}",left[:LIM])
