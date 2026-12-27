"""足した線のうち、わき道の口・交差点の通り道を横切る物と、短い車線（15m 以下）だけの所の線を消す。向かいの線へ近づいた曲がりを場所で指定して戻す: python3 mouthfix.py OLD DATA x,z ... [fix]"""
import sys,json,numpy as np; a_=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import tl,lnio,marksio
s_=open("/home/claude/tl/rn/cenfix.py").read(); exec(s_[s_.index("N10=10**6"):s_.index("oi=match")].replace("def match","def match"))
O=marksio.load(a_[1]).astype(np.float64); B=marksio.load(a_[2]).astype(np.float64); A=tl.load(a_[1]); T=tl.load(a_[2]); L,C=T["lanes"],T["conns"]
I=np.nonzero(match(O,B)<0)[0]; t=B[I]; E=np.stack([t[:,1]-t[:,0],t[:,2]-t[:,1],t[:,0]-t[:,2]],1)[:,:,[0,2]]; ln_=np.hypot(E[:,:,0],E[:,:,1]); d=E[np.arange(len(I)),ln_.argmax(1)]/ln_.max(1)[:,None]; c=t.mean(1)
from collections import defaultdict; G=defaultdict(list); arc=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
for k,Z in((0,L),(1,C)):
    for l in Z:
        if l.get("na"): continue
        p=l["p"]; s=arc(p)
        if k==0 and s[-1]>15: continue
        u=np.arange(0,s[-1]+.01,.4); q=np.stack([np.interp(u,s,p[:,j]) for j in range(3)],1)
        if len(q)<2: continue
        g=np.gradient(q[:,[0,2]],axis=0); g/=np.maximum(np.hypot(*g.T),1e-9)[:,None]
        for a,b in zip(q,g): G[int(a[0]//2),int(a[2]//2)].append((k,a,b))
kill=np.zeros(len(I),bool)
for n in range(len(I)):
    x=c[n]
    for a in(-1,0,1):
        for b in(-1,0,1):
            for k,p,g in G.get((int(x[0]//2)+a,int(x[2]//2)+b),()):
                if abs(p[1]-x[1])>1.5: continue
                r=np.hypot(p[0]-x[0],p[2]-x[2]); co=abs(g@d[n])
                if k==1 and r<.7 and co<.87 or k==1 and r<.5 or k==0 and r<1.9: kill[n]=True
print("足した線",len(I),"消す",kill.sum(),"m",round(ln_.max(1)[kill].sum()/2))
pts=[tuple(map(float,q.split(","))) for q in a_[3:] if "," in q]; NL={}
for i,(u,v) in enumerate(zip(A["conns"],C)):
    if len(u["p"])==len(v["p"]) and np.hypot(*(u["p"]-v["p"])[:,[0,2]].T).max()<.1: continue
    q=v["p"]
    if any(np.hypot(q[:,0]-x,q[:,2]-z).min()<9 for x,z in pts):
        q=u["p"].copy(); a,b=L[v["a"]]["p"][-1,1]-q[0,1],L[v["b"]]["p"][0,1]-q[-1,1]; w=arc(q); w=w/max(w[-1],1e-6); q[:,1]+=a*(1-w)+b*w; NL["conns",i]=q
print("戻す曲がり",len(NL))
if "fix" in a_: k=np.ones(len(B),bool); k[I[kill]]=False; marksio.save(a_[2],B[k]); lnio.save(a_[2],json.load(open(a_[2]+"/traffic.json")),NL)
