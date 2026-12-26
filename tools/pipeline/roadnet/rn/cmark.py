"""描いた線の後始末: 車の通り道の真下を走る線・車線と向きの合わない線を消す"""
import numpy as np
from collections import defaultdict
def cmark(Z,K,L,C,lim=.62):
    """Z: 三角形 (n,3,3), K: 種類。返り値: 残す印, 数"""
    P=[];D=[];W=[]
    def add(p,w):
        p=np.asarray(p,float); p=p[:,[0,2]] if p.shape[1]==3 else p; d=np.hypot(*np.diff(p,axis=0).T); k=np.r_[True,d>.01]; p=p[k]
        if len(p)<2: return
        a=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; t=np.arange(0,a[-1]+.5,.75); t[-1]=min(t[-1],a[-1]); t=np.clip(t,0,a[-1]); q=np.c_[np.interp(t,a,p[:,0]),np.interp(t,a,p[:,1])]
        if len(q)<2: return
        u=np.gradient(q,axis=0); u/=np.hypot(*u.T)[:,None]+1e-9; P.append(q);D.append(u);W.append(np.full(len(q),w))
    for l in L: add(l["p"],0 if l["c"] in "tps" else 2)
    for c in C:
        if c["k"]=="s" and L[c["a"]]["c"] in "tps" and L[c["b"]]["c"] in "tps": add(c["p"],1)
    P=np.concatenate(P);D=np.concatenate(D);W=np.concatenate(W); S=2.5; ky=lambda q:(np.floor(q[:,0]/S).astype(np.int64)+50000)*200000+np.floor(q[:,1]/S).astype(np.int64)+50000
    k=ky(P);o=np.argsort(k);k=k[o]; A=np.asarray(Z,float).reshape(-1,3,3)[:,:,[0,2]]; e=A[:,[1,2,0]]-A; ln=np.hypot(e[:,:,0],e[:,:,1]); m=ln.argmax(1); r=np.arange(len(A)); c=A[r,m]+e[r,m]/2; dr=e[r,m]/(ln[r,m][:,None]+1e-9); I=np.nonzero(np.isin(K,["lane","center","edge"])&(ln[r,m]>.8))[0]
    ys=np.asarray(Z,float).reshape(-1,3,3)[:,:,1].mean(1); best=np.full(len(A),9.0); par=np.zeros(len(A)); near=np.full(len(A),9.0); pn=np.ones(len(A))
    for a in(-1,0,1):
        for b in(-1,0,1):
            kk=ky(c[I]+np.array([a*S,b*S])); x=np.searchsorted(k,kk,"left"); y=np.searchsorted(k,kk,"right"); n=y-x; i=np.repeat(I,n)
            if not len(i): continue
            j=o[np.repeat(x,n)+np.arange(n.sum())-np.repeat(np.cumsum(n)-n,n)]; v=P[j]-c[i]; d=np.hypot(*v.T); q=np.abs((D[j]*dr[i]).sum(1)); 
            g=(q>.9)&(W[j]<2); np.minimum.at(best,i[g],d[g])
            u=np.lexsort((d,i)); i2=i[u]; f=np.r_[True,i2[1:]!=i2[:-1]]; ii=i2[f]; dd=d[u][f]; qq=q[u][f]; z=dd<near[ii]; near[ii[z]]=dd[z]; pn[ii[z]]=qq[z]
    under=best<lim; skew=(near<1.3)&(pn<.966)      # 15 度より斜めに、車線の近くを横切る線
    return ~(under|skew),dict(under=int(under.sum()),skew=int(skew.sum()),skewP=c[skew&~under])
if __name__=="__main__":
    import pickle
    T=pickle.load(open("/home/claude/tl/t5.pkl","rb")); Z=pickle.load(open("/home/claude/tl/m8.pkl","rb"))[0]; K=np.load("/home/claude/tl/m8k.npy"); g,s=cmark(Z,K,T["lanes"],T["conns"]); q=s.pop("skewP"); print(s,(~g).sum(),len(g)); from collections import Counter
    print(Counter((int(a//40)*40,int(b//40)*40) for a,b in q).most_common(14))
