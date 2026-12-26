"""描かれた線と車線のずれ: 車の中心線の真下（0.75m 以内）を平行に走る線の長さ。python3 mvl.py  (m8.pkl, m8k.npy, t5.pkl)"""
import pickle,numpy as np,sys
from collections import defaultdict,Counter
Z=np.asarray(pickle.load(open("/home/claude/tl/m8.pkl","rb"))[0]); K=np.load("/home/claude/tl/m8k.npy"); T=pickle.load(open("/home/claude/tl/t5.pkl","rb")); L=T["lanes"]
print(Counter(K.tolist()))
cell=defaultdict(list);P=[];D=[];I=[]
for i,l in enumerate(L):
    if l["c"] not in "tps": continue
    p=np.asarray(l["p"])[:,[0,2]]; d=np.hypot(*np.diff(p,axis=0).T); a=np.r_[0,np.cumsum(d)]; 
    if a[-1]<4: continue
    t=np.arange(1.5,a[-1]-1.5,1.0); q=np.c_[np.interp(t,a,p[:,0]),np.interp(t,a,p[:,1])]
    if len(q)<2: continue
    u=np.gradient(q,axis=0); u/=np.hypot(*u.T)[:,None]+1e-9; P.append(q);D.append(u);I.append(np.full(len(q),i))
P=np.concatenate(P);D=np.concatenate(D);I=np.concatenate(I)
C=Z.reshape(-1,3,3)[:,:,[0,2]]; c=C.mean(1); e=C[:,[1,2,0]]-C; ln=np.hypot(e[:,:,0],e[:,:,1]); m=ln.argmax(1); r=np.arange(len(C)); dr=e[r,m]/(ln[r,m][:,None]+1e-9); LN=ln[r,m]
G=defaultdict(list)
for j,(a,b) in enumerate(np.floor(c/3).astype(int)): G[(a,b)].append(j)
kinds=[k for k in set(K.tolist()) if k in ("lane","center","edge") or str(k) in ("lane","center","edge")]; 
ok=np.isin(K,["lane","center","edge"]) if K.dtype.kind in "US" else np.isin(K,[0,1,2])
R=[]
for j in range(len(P)):
    a,b=np.floor(P[j]/3).astype(int); B=[k for x in(-1,0,1) for y in(-1,0,1) for k in G.get((a+x,b+y),()) if ok[k]]
    if not B: continue
    B=np.array(B); v=c[B]-P[j]; al=np.abs(v@D[j]); la=np.abs(v[:,0]*D[j,1]-v[:,1]*D[j,0]); h=(al<LN[B]/2+.5)&(la<.75)&(np.abs((dr[B]*D[j]).sum(1))>.95)
    if h.any(): R.append((I[j],P[j]))
A=defaultdict(list)
for i,p in R: A[i].append(p)
print("車線の真下に線がある m",len(R),"車線",len(A),"10m以上",sum(len(v)>=10 for v in A.values()))
for i,v in sorted(A.items(),key=lambda q:-len(q[1]))[:25]: print(len(v),i,L[i]["k"],L[i]["n"],np.mean(v,0).round().tolist())
