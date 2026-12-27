"""ならした曲がりのうち、ほかの線へ前より近づいた物を元の形へ戻す: python3 closeback.py OLD DATA [fix]"""
import sys,json,numpy as np; a_=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import tl,lnio
from collections import defaultdict
A=tl.load(a_[1]); B=tl.load(a_[2]); L=B["lanes"]; C=B["conns"]
def rs(p,st=.4): s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+1e-6,st); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
ch=[i for i,(a,b) in enumerate(zip(A["conns"],C)) if not b.get("na") and (len(a["p"])!=len(b["p"]) or np.hypot(*(a["p"]-b["p"])[:,[0,2]].T).max()>.1)]
G=defaultdict(set)
for i,c in enumerate(C):
    if c.get("na"): continue
    for x,_,z in c["p"][::2]: G[int(x//25),int(z//25)].add(i)
def near(T,i,other):
    c=C[i]; p=rs(T["conns"][i]["p"]); p=p if len(p)>1 else np.vstack([p,p+[.1,0,0]]); d1=np.gradient(p[:,[0,2]],axis=0); d1/=np.maximum(np.hypot(*d1.T),1e-9)[:,None]; o={}
    for j in other:
        k=C[j]
        if j==i or k["a"]==c["a"] or k["b"]==c["b"]: continue
        q=rs(T["conns"][j]["p"]); q=q if len(q)>1 else np.vstack([q,q+[.1,0,0]]); d2=np.gradient(q[:,[0,2]],axis=0); d2/=np.maximum(np.hypot(*d2.T),1e-9)[:,None]; d=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,2]-q[None,:,2]); d[np.abs(p[:,None,1]-q[None,:,1])>2]=99
        d[(d1@d2.T)>-.3]=99; o[j]=d.min()
    return o
bad=set(); n=0
for i in ch:
    ot=set()
    for x,_,z in C[i]["p"][::4]:
        for a in(-1,0,1):
            for b in(-1,0,1): ot|=G.get((int(x//25)+a,int(z//25)+b),set())
    u,v=near(A,i,ot),near(B,i,ot)
    if any(v[j]<1.8 and v[j]<u[j]-.12 for j in v): bad.add(i)
print("ならした線",len(ch),"近づいたので戻す",len(bad),[C[i]["p"][0,[0,2]].round().tolist() for i in list(bad)[:8]])
NL={}
for i in bad:
    q=A["conns"][i]["p"].copy(); a,b=L[C[i]["a"]]["p"][-1,1]-q[0,1],L[C[i]["b"]]["p"][0,1]-q[-1,1]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,[0,2]],axis=0).T))]; w=s/max(s[-1],1e-6); q[:,1]+=a*(1-w)+b*w; NL["conns",i]=q
if len(a_)>3: lnio.save(a_[2],json.load(open(a_[2]+"/traffic.json")),NL)
