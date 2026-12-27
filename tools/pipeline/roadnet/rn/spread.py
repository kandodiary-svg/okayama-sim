"""同じ 2 本の道の間の、行きと帰りの線（交差点の中）を離す: 左側通行なので、相手が自分の右 2.5m 以上に来るよう、それぞれ自分の左へ寄せる。両端は動かさない。
舗装から外れる・対向の車線へ近づく・曲がりがきつくなる物は、量を減らし、だめなら変えない: python3 spread.py DATA SHOWN.npz [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import ln,lnio,surf
from collections import defaultdict
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; V,M,K=surf.load(sys.argv[2]); RD=(M<=3)&(M!=1); NEED=2.45
def rs(p,st=.5):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(5,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def rt(q): u=np.gradient(q[:,[0,2]],axis=0); u/=np.hypot(*u.T)[:,None]+1e-9; return np.c_[-u[:,1],u[:,0]],u   # 進む向きの右
def kap(q):
    u=np.diff(q[:,[0,2]],axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); st=np.hypot(*u.T).mean(); w=4; return np.abs(h[w:]-h[:-w]).max()/(w*st) if len(h)>w else 0
N=defaultdict(list)
for i,c in enumerate(C):
    if not c.get("na") and c["k"]!="u" and not L[c["a"]].get("na") and not L[c["b"]].get("na"): N[c["node"]].append(i)
PR=[(i,j) for I in N.values() for x,i in enumerate(I) for j in I[x+1:] if L[C[i]["a"]]["fr"]==L[C[j]["b"]]["to"] and L[C[i]["b"]]["to"]==L[C[j]["a"]]["fr"]]
Q0={i:rs(C[i]["p"]) for p in PR for i in p}; Q=dict(Q0); big={i:any(L[e]["c"] in "tps" for e in(C[i]["a"],C[i]["b"])) for i in Q0}
def off(p,q):   # p の各点から見た、すれ違う相手の右への離れ
    r,u=rt(p); _,v=rt(q); d=p[:,None,[0,2]]-q[None,:,[0,2]]; g=np.hypot(d[...,0],d[...,1]); g=np.where(np.abs(p[:,None,1]-q[None,:,1])<1.5,g,99); k=g.argmin(1); m=g.min(1); w=-(d[np.arange(len(p)),k]*r).sum(1); an=(u*v[k]).sum(1); return np.where((m<4)&(an<-.3),w,9.),m
def score(Q): 
    b=[]; 
    for i,j in PR: w,m=off(Q[i],Q[j]); b.append(w.min())
    return np.array(b)
b0=score(Q); BG=np.array([big[i] and big[j] for i,j in PR]); rep=lambda b:dict(大通り=[int((b[BG]<x).sum()) for x in(0.35,1.7,2.1)],細い道=[int((b[~BG]<x).sum()) for x in(0.35,1.7,2.1)]); print("行きと帰りの組",len(PR),"右への離れ <0.35 <1.7 <2.1m",rep(b0))
X=defaultdict(list)
for i,j in PR: X[i].append(j); X[j].append(i)
LN=defaultdict(list)
for i,l in enumerate(L):
    if l.get("na"): continue
    q=rs(l["p"],1.); _,u=rt(q)
    for a,b in zip(q,u): LN[int(a[0]//4),int(a[2]//4)].append((i,a[0],a[1],a[2],b[0],b[1]))
def lane(q,c):   # 対向の車線までの近さ
    _,u=rt(q); r=np.full(len(q),9.)
    for n in range(0,len(q),2):
        x=q[n]
        for a in(-1,0,1):
            for b in(-1,0,1):
                for i,px,py,pz,ux,uz in LN.get((int(x[0]//4)+a,int(x[2]//4)+b),()):
                    if i in(c["a"],c["b"]) or abs(py-x[1])>1.5 or ux*u[n,0]+uz*u[n,1]>-.5: continue
                    r[n]=min(r[n],np.hypot(px-x[0],pz-x[2]))
    return r
cx=V.mean(1); G=np.zeros((4400,4400),bool); gi=lambda x,z:(np.clip((x/5).astype(int)+2200,1,4398),np.clip((z/5).astype(int)+2200,1,4398)); P=np.vstack(list(Q0.values())); a_,b_=gi(P[:,0],P[:,2])
for u in(-1,0,1):
    for w in(-1,0,1): G[a_+u,b_+w]=True
kv=RD&(G[gi(cx[:,0],cx[:,2])]|(np.ptp(V[:,:,0],axis=1)>8)|(np.ptp(V[:,:,2],axis=1)>8)); V=V[kv]; one=np.ones(len(V),bool); mv=0
def outs(S):
    P=[];ix=[]
    for k,q in enumerate(S):
        r,_=rt(q)
        for o in(-.95,0,.95): P.append(np.c_[q[:,0]+r[:,0]*o,q[:,1],q[:,2]+r[:,1]*o]); ix.append(np.full(len(q),k))
    P=np.vstack(P); h=surf.near(V,one,P); return np.bincount(np.concatenate(ix),(np.isnan(h)|(np.abs(np.nan_to_num(h))>.5)).astype(float),minlength=len(S))
base=None
for rnd in range(3):
    cand=[]
    for i,J in X.items():
        p=Q[i]; e=np.zeros(len(p))
        for j in J: w,_=off(p,Q[j]); e=np.maximum(e,np.where(w<NEED,NEED-w,0))
        if e.max()<.06: continue
        e=np.clip(e*.55,0,.9); n=len(p); s=np.arange(n)*np.hypot(*np.diff(p[:,[0,2]],axis=0).T).mean(); m=9; ee=np.convolve(np.pad(np.maximum.reduce([np.roll(np.pad(e,3),k)[3:-3] for k in range(-3,4)]),m//2,mode="edge"),np.hanning(m+2)[1:-1]/np.hanning(m+2)[1:-1].sum(),"valid")
        w=np.clip(np.minimum(s,s[-1]-s)/min(4.,s[-1]/2.2),0,1); w=w*w*(3-2*w); r,_=rt(p)
        for f in(1.,.6,.3): cand.append((i,f,np.c_[p[:,0]-r[:,0]*ee*w*f,p[:,1],p[:,2]-r[:,1]*ee*w*f]))
    if not cand: break
    ids=sorted({c[0] for c in cand}); o=outs([c[2] for c in cand]+[Q0[i] for i in ids]); o0=dict(zip(ids,o[len(cand):])); got=set(); nq={}
    for (i,f,q),v in zip(cand,o):
        if i in got: continue
        if v>o0[i]: continue
        k0,k1=kap(Q0[i]),kap(q); lim=1/(4.6 if big[i] else 3.1)
        if k1>max(lim,k0*1.02): continue
        a,b=lane(q,C[i]),lane(Q0[i],C[i])
        if (a<np.minimum(1.9,b)-.05).any(): continue
        nq[i]=q; got.add(i)
    for i,q in nq.items(): Q[i]=q
    b1=score(Q); print("回",rnd+1,"動かした線",len(nq),rep(b1))
wr=(b1<b0-.05); print("かえって近づいた組",int(wr.sum()))
if "fix" in sys.argv:
    new={("conns",i):q for i,q in Q.items() if np.abs(q-Q0[i]).max()>.03}; print("書いた線",len(new),"横に最大",round(max(float(np.hypot(*(q-Q0[k[1]])[:,[0,2]].T).max()) for k,q in new.items()),2)); lnio.save(D,json.load(open(D+"/traffic.json")),new)
