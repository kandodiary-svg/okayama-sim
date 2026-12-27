"""白線を車線に合わせて引き直す所（地下道で車線を壁から離した所、つなぎ直した立体交差、地図の端までの橋）: python3 relines.py DATA NPZ"""
import sys; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np,marksio; from collections import defaultdict
D=_a[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; A=marksio.load(D); al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def ch(*ids):   # 車線の並び → つなぎ線も入れた 1 本の線
    P=[L[ids[0]]["p"]]
    for a,b in zip(ids,ids[1:]): P+=[next(c["p"] for c in C if c["a"]==a and c["b"]==b)[1:],L[b]["p"][1:]]
    p=np.vstack(P); d=al(p); u=np.arange(0,d[-1],.5); return np.stack([np.interp(u,d,p[:,k]) for k in range(3)],1)
def nrm(p): t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; return t,np.stack([-t[:,1],t[:,0]],1)
def mid(a,b): d=np.hypot(a[:,None,0]-b[None,:,0],a[:,None,2]-b[None,:,2]); j=d.argmin(1); m=d[np.arange(len(a)),j]; p=(a+b[j])/2; return p[(m>1.8)&(m<6)&(j>0)&(j<len(b)-1)]
def side(a,o): _,n=nrm(a); p=a.copy(); p[:,0]+=n[:,0]*o; p[:,2]+=n[:,1]*o; return p
E_=np.roll(A,-1,1)-A; l=np.hypot(E_[...,0],E_[...,2]); k=l.argmax(1); r=np.arange(len(A)); ml=l[r,k]; wd=np.abs(E_[:,0,0]*E_[:,1,2]-E_[:,0,2]*E_[:,1,0])/np.maximum(ml,1e-6); dr=E_[r,k][:,[0,2]]/np.maximum(ml,1e-6)[:,None]; ce=A.mean(1); line=(wd<.3)&(ml>.4); drop=np.zeros(len(A),bool); add=[]
def wipe(p,w=2.3,lo=None):
    t,_=nrm(p); q=np.nonzero(line&(ce[:,0]>p[:,0].min()-3)&(ce[:,0]<p[:,0].max()+3)&(ce[:,2]>p[:,2].min()-3)&(ce[:,2]<p[:,2].max()+3))[0]
    for i in range(0,len(q),2000):
        s=q[i:i+2000]; d=np.hypot(ce[s,None,0]-p[None,:,0],ce[s,None,2]-p[None,:,2]); j=d.argmin(1); drop[s[(d.min(1)<w)&(np.abs(ce[s,1]-p[j,1])<1.)&(np.abs((dr[s]*t[j]).sum(1))>.9)&(j>1)&(j<len(p)-2)]]=True
def paint(p,w=.15,dash=None):
    if len(p)<4: return
    _,n=nrm(p); d=al(p); st=4   # 2m ごとの板
    for i in range(0,len(p)-st,st):
        if dash and (d[i]%(dash[0]+dash[1]))>=dash[0]: continue
        if d[i+st]-d[i]>3: continue
        a,b=p[i],p[i+st]; na,nb=n[i]*w/2,n[i+st]*w/2; q=[np.array([a[0]-na[0],a[1]+.013,a[2]-na[1]]),np.array([a[0]+na[0],a[1]+.013,a[2]+na[1]]),np.array([b[0]+nb[0],b[1]+.013,b[2]+nb[1]]),np.array([b[0]-nb[0],b[1]+.013,b[2]-nb[1]])]
        for t in((q[0],q[1],q[2]),(q[0],q[2],q[3])): u=t[1]-t[0]; v=t[2]-t[0]; add.append(np.stack(t if u[2]*v[0]-u[0]*v[2]>0 else (t[0],t[2],t[1])))
def road(up,dn,wp=True):   # up, dn: それぞれ右端（中央側）から左端の順の線
    if wp: [wipe(p) for p in up+dn]
    paint(mid(up[0],dn[0]),.2)
    for g in(up,dn):
        for a,b in zip(g,g[1:]): paint(mid(a,b),.15,(5,5))
        paint(side(g[-1],-1.65),.15)
road([ch(15990),ch(15991)],[ch(23874),ch(23875)]); road([ch(9011),ch(9012),ch(9013)],[ch(42438),ch(42439),ch(42440)])
CO=lambda a,b:(lambda p:(lambda d:np.stack([np.interp(np.arange(0,d[-1],.5),d,p[:,k]) for k in range(3)],1))(al(p)))(next(c["p"] for c in C if c["a"]==a and c["b"]==b))
road([CO(12784,30619),CO(12783,30618)][::-1],[CO(44285,32121),CO(44286,32122)],False)
W=lambda p:p[p[:,0]<-3792]; road([W(ch(20726)),W(ch(20725))] if abs(ch(20726)[-1,2]-ch(44603)[0,2])<abs(ch(20725)[-1,2]-ch(44603)[0,2]) else [W(ch(20725)),W(ch(20726))],[W(ch(44603)),W(ch(44604))] if abs(ch(44603)[0,2]-ch(20725)[-1,2])<abs(ch(44604)[0,2]-ch(20725)[-1,2]) else [W(ch(44604)),W(ch(44603))])
print("消した",int(drop.sum()),"描いた",len(add)); marksio.save(D,np.concatenate([A[~drop],np.array(add)]))
