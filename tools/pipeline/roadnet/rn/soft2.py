"""soft.py の 2 回目: 横へ 2.4m まで動かし、交差点の中のほかの流れの線へは、車体から求めた交わる所（wz）が見張るので、対向の車線だけ 1.5m を守る。直せない理由も数える: python3 soft2.py DATA SHOWN.npz [part=k/n]
路面から外れる・ほかの流れの線に 1.5m より近づく（今より）なら、ならす量を減らし、だめなら変えない"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import ln,lnio,surf
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; V,M,K=surf.load(sys.argv[2]); RD=(M<=3)&(M!=1)
def rs(p,st=.5):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(3,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1),s[-1]
def kap(q):
    u=np.diff(q[:,[0,2]],axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); st=np.hypot(*u.T).mean(); w=4; return np.abs(h[w:]-h[:-w]).max()/(w*st) if len(h)>w else 0
def soften(p,dv):
    q,Lg=rs(p); 
    if len(q)<9: return None
    o=q[:,[0,2]].copy(); x=o.copy(); n=len(x); st=Lg/(n-1); best=None
    for it in range(3000):
        d2=x[:-2]-2*x[1:-1]+x[2:]; m=np.hypot(*d2.T); w=(m/max(m.max(),1e-9))**2+.05; g=np.zeros_like(x); f=d2*w[:,None]; g[:-2]+=f; g[1:-1]-=2*f; g[2:]+=f; g[:3]=0; g[-3:]=0
        x=x-.12*g/1.0; d=x-o; r=np.hypot(*d.T); k=r>dv; x[k]=o[k]+d[k]*(dv/r[k])[:,None]
    return np.c_[x[:,0],q[:,1],x[:,1]]
nb={}
def cell(a,b): return (int(a//3),int(b//3))
S=[(("c",i),c["p"],c["a"],c["b"]) for i,c in enumerate(C) if not c.get("na")]+[(("l",i),l["p"],i,i) for i,l in enumerate(L) if not l.get("na")]
for key,p,a,b in S:
    q,_=rs(p,1.)
    for x in q: nb.setdefault(cell(x[0],x[2]),[]).append((key,a,b,x[0],x[1],x[2]))
def close(q,i,c,lane=False):
    r=np.full(len(q),9.)
    for n,x in enumerate(q):
        for dx in(-1,0,1):
            for dz in(-1,0,1):
                cx=cell(x[0],x[2])
                for key,a,b,u,y,w in nb.get((cx[0]+dx,cx[1]+dz),()):
                    if lane and key[0]!='l' or key==("c",i) or a in(c["a"],c["b"]) or b in(c["a"],c["b"]) or abs(y-x[1])>2: continue
                    r[n]=min(r[n],np.hypot(u-x[0],w-x[2]))
    return r
big=lambda c:L[c["a"]]["c"] in "tps" or L[c["b"]]["c"] in "tps"
todo=[]
for i,c in enumerate(C):
    if c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na"): continue
    q,_=rs(c["p"]); k=kap(q)
    if k>1/(4.5 if big(c) else 3.): todo.append((i,k))
PT,NP=[int(v) for v in next((a[5:] for a in sys.argv if a.startswith("part=")),"0/1").split("/")]; todo=todo[PT::NP]
print("直す候補",len(todo),"大通り",sum(big(C[i]) for i,_ in todo)); cand=[]
for i,k in todo:
    c=C[i]; q0,_=rs(c["p"])
    for dv in(2.4,1.9,1.4,1.,.7,.4,.2):
        q=soften(c["p"],dv)
        if q is None: break
        kn=kap(q)
        if kn<k*.92: cand.append((i,k,kn,q,q0))
P=[];ix=[]
for j,(i,k,kn,q,q0) in enumerate(cand):
    for qq in(q,q0):
        d=np.gradient(qq[:,[0,2]],axis=0); d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]
        for o in(-.9,0,.9): P.append(np.c_[qq[:,0]-d[:,1]*o,qq[:,1],qq[:,2]+d[:,0]*o]); ix.append(np.full(len(qq),j*2+(qq is q0)))
P=np.vstack(P); ix=np.concatenate(ix); h=surf.near(V,RD,P); off=np.bincount(ix,(np.isnan(h)|(np.abs(np.nan_to_num(h))>.5)).astype(float),minlength=2*len(cand))
new={}; free={}; why={}
for j,(i,k,kn,q,q0) in enumerate(cand):
    free[i]=min(free.get(i,9),kn); lim=1/(4.5 if big(C[i]) else 3.)
    if i in new and new[i][1]<=kn: continue
    ro=off[2*j]>off[2*j+1]; a,b=close(q,i,C[i],True),close(q0,i,C[i],True); cl=(a<np.minimum(1.5,b)-.05).any() and a.min()<b.min()-.02
    if not cl:
        a,b=close(q,i,C[i]),close(q0,i,C[i]); cl=(a<np.minimum(1.0,b)-.05).any() and a.min()<b.min()-.02
    if ro or cl:
        if kn<=lim: why.setdefault(i,set()).add("路" if ro else "線")
        continue
    new[i]=(q,kn,k)
import collections; cnt=collections.Counter()
for i,k in todo:
    lim=1/(4.5 if big(C[i]) else 3.); kn=new[i][1] if i in new else k
    if kn<=lim: cnt[big(C[i]),"直る"]+=1; continue
    cnt[big(C[i]),"線の両端の位置と向き" if free.get(i,9)>lim else "舗装から外れる" if "路" in why.get(i,()) else "対向やとなりの線に近い"]+=1
print({("大通り " if k[0] else "細い道 ")+k[1]:v for k,v in cnt.items()})
r=lambda x:1/max(x,1e-4); B=[(r(k),r(new[i][1]) if i in new else r(k)) for i,k in todo if big(C[i])]; B=np.array(B); print("大通り 3.7m未満",(B<3.7).sum(0),"4.5m未満",(B<4.5).sum(0),"直した線",len(new))
S_=np.array([(r(k),r(new[i][1]) if i in new else r(k)) for i,k in todo if not big(C[i])]); print("細い道 2.5m未満",(S_<2.5).sum(0),"3m未満",(S_<3).sum(0))
import pickle; pickle.dump({i:v[0] for i,v in new.items()},open(f"/tmp/w/s2_{PT}.pkl","wb"))
