"""白線の点検: 横断歩道に載る停止線・線・矢印、路面の無い所の白線、重なった停止線。python3 markaudit.py m8.pkl → 数"""
import pickle,sys,numpy as np,os
from collections import Counter,defaultdict
sys.path.insert(0,"/home/claude/tl"); import audit
Z=np.asarray(pickle.load(open("/home/claude/tl/m8.pkl","rb"))[0]); K=np.load("/home/claude/tl/m8k.npy"); C=Z.mean(1)[:,[0,2]]
S=.25; key=lambda p:np.floor(p/S).astype(np.int64)@np.array([1<<20,1])
def pts(T,n=3):
    r=[]
    for a in np.linspace(.12,.88,n):
        for b in np.linspace(.12,.88,n):
            if a+b<.95: r.append(T[:,0]*(1-a-b)+T[:,1]*a+T[:,2]*b)
    return np.concatenate(r)[:,[0,2]],np.tile(np.arange(len(T)),len(r))
zp,_=pts(Z[K=="zebra"],5); zs=np.unique(key(zp)); out={}; P={}
for k in("stop","arrow","lane","center","edge"):
    I=np.nonzero(K==k)[0]; p,i=pts(Z[I],5); h=np.isin(key(p),zs); f=np.bincount(i,h,len(I))/np.maximum(1,np.bincount(i,minlength=len(I))); b=f>.12
    cl={(round(x/8),round(z/8)) for x,z in C[I[b]]}; out[k+" が横断歩道に載る所"]=len(cl); P[k]=[tuple(C[I[j]].round(0)) for j in np.nonzero(b)[0][:4]]
q=audit.bits(C[:,0],C[:,1]); 
for k in("stop","arrow","zebra","lane","center","edge"):
    I=K==k; b=I&(((q&2)==0)|((q&5)>0)); out[k+" 路面の外"]=int(b.sum()); P["x"+k]=[tuple(c.round(0)) for c in C[b][:3]]
for k,v in out.items(): print(v,k)
print(P); print(Counter(K.tolist()))
