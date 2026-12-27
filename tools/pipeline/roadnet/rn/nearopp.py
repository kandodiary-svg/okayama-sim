"""交差点の中で、すれ違う行きと帰りの線（交わらない組）が近すぎる所を数える: python3 nearopp.py DATA [幅 m=2.1] [list]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln
from collections import defaultdict
def rs(p,st=.6):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(3,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); q=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); u=np.gradient(q[:,[0,2]],axis=0); return q,u/(np.hypot(*u.T)[:,None]+1e-9)
def find(D,W=2.1):
    T=ln.load(D); L,C=T["lanes"],T["conns"]; N=defaultdict(list); R=[]
    for i,c in enumerate(C):
        if c.get("na") or c["k"]=="u" or L[c["a"]].get("na") or L[c["b"]].get("na"): continue
        N[c["node"]].append(i)
    Q={}
    for nd,I in N.items():
        for i in I: Q[i]=rs(C[i]["p"])
        for x in range(len(I)):
            for y in range(x+1,len(I)):
                i,j=I[x],I[y]; a,b=C[i],C[j]
                if a["a"]==b["a"] or a["b"]==b["b"]: continue
                if not (L[a["a"]]["fr"]==L[b["b"]]["to"] and L[a["b"]]["to"]==L[b["a"]]["fr"]): continue   # 同じ 2 本の道の間の、行きと帰り
                (p,u),(q,v)=Q[i],Q[j]; d=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,2]-q[None,:,2]); h=np.abs(p[:,None,1]-q[None,:,1])<1.5; d=np.where(h,d,99); m=d.min()
                if m>=W: continue
                k=np.unravel_index(d.argmin(),d.shape); 
                if u[k[0]]@v[k[1]]>-.5: continue
                g=(p[:,[0,2]]-q[d.argmin(1)][:,[0,2]]); s=np.sign(g[:,0]*u[:,1]-g[:,1]*u[:,0])[d.min(1)<4]
                X=len(set(s[s!=0]))>1
                bg=any(L[e]["c"] in "tps" for e in(a["a"],a["b"])) and any(L[e]["c"] in "tps" for e in(b["a"],b["b"]))
                R.append((i,j,round(float(m),2),bg,a["k"]+b["k"],round(float(p[k[0],0])),round(float(p[k[0],2])),X))
    return R
if __name__=="__main__":
    W=float(sys.argv[2]) if len(sys.argv)>2 else 2.1; R=find(sys.argv[1],W); print(sys.argv[1],"大通り",sum(r[3] for r in R),"細い道",sum(not r[3] for r in R),"（うち交わる",sum(r[3] and r[7] for r in R),sum(not r[3] and r[7] for r in R),"） 1.7m未満",sum(r[2]<1.7 and r[3] for r in R),sum(r[2]<1.7 and not r[3] for r in R))
    if "list" in sys.argv: [print(r) for r in sorted([r for r in R if r[3]],key=lambda r:r[2])[:20]]
