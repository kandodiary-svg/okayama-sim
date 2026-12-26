"""大型バスが曲がる時、車体がほかの車線の先頭で待つ車に当たる線を探す。sweep(L,C) → {線の番号: [当たる車線…]}"""
import numpy as np
from collections import defaultdict
def cat(ps):
    P=np.concatenate([np.asarray(p,float) for p in ps]); d=np.hypot(*np.diff(P[:,[0,2]],axis=0).T); k=np.r_[True,d>1e-3]; P=P[k]; return P,np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,[0,2]],axis=0).T))]
def at(P,S,s): return np.stack([np.interp(s,S,P[:,i]) for i in range(3)],-1)
def rect(c,u,l,w):
    v=np.stack([-u[...,1],u[...,0]],-1); return c,u,v,l/2,w/2
def hit(a,b):
    (c,u,v,l,w),(d,p,q,m,n)=a,b; D=d-c; ok=np.ones(D.shape[0],bool)
    for ax in (u,v,np.broadcast_to(p,D.shape),np.broadcast_to(q,D.shape)):
        r=l*abs((u*ax).sum(-1))+w*abs((v*ax).sum(-1))+m*abs((p*ax).sum(-1))+n*abs((q*ax).sum(-1)); ok&=abs((D*ax).sum(-1))<r
    return ok
def sweep(L,C,W=2.49,LEN=10.5):
    by=defaultdict(list)
    for i,l in enumerate(L): by[l["to"]].append(i)
    out={}
    for k,c in enumerate(C):
        if c["k"]=="u": continue
        T=[j for j in by[c["node"]] if j!=c["a"]] if c["node"] in by else None
        if T is None: T=[j for j in by[L[c["a"]]["to"]] if j!=c["a"]]
        if not T: continue
        P,S=cat([L[c["a"]]["p"],c["p"],L[c["b"]]["p"]]); s0=cat([L[c["a"]]["p"]])[1][-1]; s1=s0+cat([c["p"]])[1][-1]
        s=np.arange(s0,s1+LEN,.7); f=at(P,S,np.minimum(s+LEN*.3,S[-1])); r=at(P,S,np.maximum(s-LEN*.3,0)); m=(f+r)/2; u=(f-r)[:,[0,2]]; u/=np.hypot(*u.T)[:,None]+1e-9
        A=rect(m[:,[0,2]],u,LEN,W); h=[]
        for j in T:
            p=np.asarray(L[j]["p"],float); e=p[-1]
            if np.min(np.hypot(*(m[:,[0,2]]-e[[0,2]]).T))>9 or abs(e[1]-m[:,1]).min()>2: continue
            Q,q=cat([p]); g=at(Q,q,np.array([max(q[-1]-5.1,0),max(q[-1]-.8,.1)])); v=(g[1]-g[0])[[0,2]]; v=v/(np.hypot(*v)+1e-9); mid=g[1][[0,2]]-v*2.15
            if hit(A,rect(mid[None],v[None],4.3,1.72)).any(): h.append(j)
        if h: out[k]=h
    return out
if __name__=="__main__":
    import sys,json; from collections import Counter
    sys.path[:0]=["/home/claude/tl"]; import ln
    T=ln.load(sys.argv[1]); L,C=T["lanes"],T["conns"]; R=sweep(L,C)
    rk=lambda k:L[C[k]["a"]]["c"]+L[C[k]["b"]]["c"]
    print(len(R),"/",len(C),Counter(C[k]["k"] for k in R),Counter(rk(k) for k in R).most_common(14)); B=[k for k in R if set(rk(k))<=set("tps")]; print("大通り",len(B),Counter(C[k]["k"] for k in B)); 
    json.dump({k:v for k,v in R.items()},open("/tmp/bsw.json","w")); print([(k,C[k]["k"],[round(float(q)) for q in np.asarray(C[k]["p"])[0][[0,2]]]) for k in B][:30])
