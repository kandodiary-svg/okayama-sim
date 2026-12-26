"""交差点を共有しないのに、ほぼ同じ高さで交わる線を探す。xpairs(L,C) → (お互いに見て待つ組 [[i,j]], AI の車を通さない線の番号, 数)
   L・C は p（x,y,z の点）を持つ辞書の並び。番号は 車線、続けて 交差点の中の線"""
import numpy as np
from collections import defaultdict,Counter
def cross(L,C):
    n=len(L); cell=defaultdict(list); S=[]; EE=L+C
    for i,e in enumerate(EE):
        p=np.asarray(e["p"],float)
        for a,b in zip(p[:-1],p[1:]):
            j=len(S); S.append((i,a,b))
            for u in range(int(min(a[0],b[0])//12),int(max(a[0],b[0])//12)+1):
                for v in range(int(min(a[2],b[2])//12),int(max(a[2],b[2])//12)+1): cell[(u,v)].append(j)
    I=np.array([s[0] for s in S]); A=np.array([s[1] for s in S]); B=np.array([s[2] for s in S]); R={}
    node=lambda i:C[i-n]["node"] if i>=n else None
    for J in cell.values():
        J=np.array(J); w=I[J]
        if len(J)<2 or len(set(w.tolist()))<2: continue
        a=A[J][:,[0,2]]; r=B[J][:,[0,2]]-a; d=a[None]-a[:,None]; cr=r[:,None,0]*r[None,:,1]-r[:,None,1]*r[None,:,0]; cr=np.where(abs(cr)<1e-9,1e-9,cr); t=(d[...,0]*r[None,:,1]-d[...,1]*r[None,:,0])/cr; u=(d[...,0]*r[:,None,1]-d[...,1]*r[:,None,0])/cr
        for x,y in zip(*np.nonzero((t>=0)&(t<=1)&(u>=0)&(u<=1)&(w[:,None]<w[None,:]))):
            i,j=int(w[x]),int(w[y])
            if (i,j) in R: continue
            if j<n:
                if {L[i]["fr"],L[i]["to"]}=={L[j]["fr"],L[j]["to"]}: continue
                c=None
            else: c=C[j-n]
            if c is not None and (i>=n and C[i-n]["node"]==c["node"] or i<n and i in(c["a"],c["b"])): continue
            p=A[J[x]]+(B[J[x]]-A[J[x]])*t[x,y]; q=A[J[y]]+(B[J[y]]-A[J[y]])*u[x,y]; dy=p[1]-q[1]
            if abs(dy)<2.0: R[(i,j)]=(float(dy),float(p[0]),float(p[2]))
    return R
def xpairs(L,C,rank):
    n=len(L); R=cross(L,C)
    ly=lambda i:L[i].get("ly",0) if i<n else (L[C[i-n]["a"]].get("ly",0),L[C[i-n]["b"]].get("ly",0)); rk=lambda i:rank(i) if i<n else max(rank(C[i-n]["a"]),rank(C[i-n]["b"]))
    X=[]; na=set(); lna=set(); st=Counter()
    for (i,j),(dy,x,z) in R.items():
        if i>=n and set((C[i-n]["a"],C[i-n]["b"]))&set((C[j-n]["a"],C[j-n]["b"])): continue
        if j<n:       # 車線どうし（節点の無い所で交わる）。細い方に AI の車を通さない
            if min(rk(i),rk(j))>=3: st["大通りどうし"]+=1; continue
            lna.add(j if rk(j)<=rk(i) else i); st["車線どうし"]+=1; continue
        ls=lambda i:{ly(i)} if i<n else set(ly(i))
        if abs(dy)>=1.1 or abs(dy)>=.5 and ls(i)!=ls(j) or not ls(i)&ls(j):      # 上と下の道。間が足りない所は、下（細い方）の線に AI の車を通さない
            m=i if i>=n and rk(i)<rk(j) else j if rk(j)<=rk(i) else i
            X.append([i,j])
            if m>=n: na.add(m-n); st["通さない"]+=1
            else: st["車線なので残す"]+=1
        else: X.append([i,j]); st["見て待つ"]+=1
    # 通さない線しか出口の無い細い車線には、手前からも入らせない（行き止まりに車がたまらないように）
    out=defaultdict(list); 
    for k,c in enumerate(C): out[c["a"]].append((k,c["b"]))
    # 先が無い広い道（途中で終わる道）へは入らせない（道の真ん中で折り返さないように）。街の端で切れている道は、そのまま
    E=np.array([np.asarray(l["p"])[-1][[0,2]] for l in L]); lo,hi=E.min(0)+150,E.max(0)-150; dead={i for i in range(n) if rank(i)>=2 and not out[i] and (E[i]>lo).all() and (E[i]<hi).all()}
    for _ in range(40):
        add={i for i in range(n) if i not in dead and out[i] and all(b in dead for k,b in out[i])}
        if not add: break
        dead|=add
    st["先の無い広い道"]+=len(dead); lna|=dead
    ban=set(lna)|{i for i in range(n) if L[i].get("na")}; N=set(lna)
    for _ in range(40):
        add={i for i in range(n) if i not in ban and (rank(i)<3 or L[i].get("lk")) and out[i] and all(k in na or b in N for k,b in out[i]) and any(k in na or b in N for k,b in out[i])}
        if not add: break
        ban|=add; N|=add; st["手前から入らせない"]+=len(add)
    lna|=N
    return X,na,lna,dict(st)
def anti(L,C): return near(L,C,1.8,-1)
def near(L,C,W=1.95,sg=1):
    from multiprocessing import get_context; global _N; _N=(L,C,W,sg)
    with get_context("fork").Pool(4) as p: R=p.map(_near1,range(16),1)
    return sorted(sum(R,[]))
def _near1(w): L,C,W,sg=_N; return near_(L,C,W,w,16,sg)
def near_(L,C,W=1.95,w_=0,m_=1,sg=1):
    """交差点の線が、入口でも出口でもない車線の中を同じ向きに通る所（車線の終わりがずれている合流など）→ [[線の番号, 車線]]"""
    n=len(L); cell=defaultdict(list); rows=[]
    for i,l in enumerate(L):
        p=np.asarray(l["p"],float); d=np.hypot(*np.diff(p[:,[0,2]],axis=0).T); s=np.r_[0,np.cumsum(d)]; q=np.arange(0,s[-1],1.0); r=np.stack([np.interp(q,s,p[:,k]) for k in range(3)],-1); u=np.gradient(r[:,[0,2]],axis=0) if len(r)>1 else np.zeros((len(r),2)); u/=np.hypot(*u.T)[:,None]+1e-9
        rows.append((np.full(len(r),i),r,u))
    I=np.concatenate([r[0] for r in rows]); P=np.concatenate([r[1] for r in rows]); U=np.concatenate([r[2] for r in rows]); K=(np.floor(P[:,0]/4).astype(int)*100003+np.floor(P[:,2]/4).astype(int)); o=np.argsort(K); K=K[o]; I,P,U=I[o],P[o],U[o]
    out=[]
    for k,c in enumerate(C):
        if c["k"]=="u" or k%m_!=w_: continue
        p=np.asarray(c["p"],float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]<1.5: continue
        r=np.stack([np.interp(np.arange(0,s[-1],1.0),s,p[:,q]) for q in range(3)],-1); u=np.gradient(r[:,[0,2]],axis=0); u/=np.hypot(*u.T)[:,None]+1e-9
        cnt=Counter()
        for a in range(len(r)):
            x,z=int(np.floor(r[a,0]/4)),int(np.floor(r[a,2]/4)); seen=set()
            for dx in(-1,0,1):
                for dz in(-1,0,1):
                    key=(x+dx)*100003+z+dz; lo,hi=np.searchsorted(K,key),np.searchsorted(K,key,"right")
                    if lo==hi: continue
                    m=(np.hypot(P[lo:hi,0]-r[a,0],P[lo:hi,2]-r[a,2])<W)&(abs(P[lo:hi,1]-r[a,1])<1.1)&((U[lo:hi]*u[a]).sum(1)*sg>.85)
                    seen|=set(I[lo:hi][m].tolist())
            for i in seen-{c["a"],c["b"]}: cnt[i]+=1
        out+=[[n+k,i] for i,v in cnt.items() if v>=3]
    return out
