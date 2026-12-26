"""向かい合う線どうし（車線・つなぎ線）が車幅ぶん重なる所。python3 opp.py DATA"""
import sys,numpy as np,ln
from collections import defaultdict
import pickle
T=pickle.load(open(sys.argv[1],"rb")) if sys.argv[1].endswith("pkl") else ln.load(sys.argv[1]); L=T["lanes"]; C=T["conns"]; n=len(L); S=L+C
BIG="tpsh"  # trunk primary secondary tertiary(h?)
P=[];D=[];I=[]
for i,s in enumerate(S):
    p=s["p"][:,[0,2]]; a=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    if a[-1]<0.6: continue
    u=np.arange(0.25,a[-1],0.5); q=np.c_[np.interp(u,a,p[:,0]),np.interp(u,a,p[:,1])]; t=np.gradient(q,axis=0) if len(q)>1 else (p[-1:]-p[:1]); t/=np.hypot(*t.T)[:,None]+1e-9
    P.append(q);D.append(t);I.append(np.full(len(q),i))
P=np.concatenate(P);D=np.concatenate(D);I=np.concatenate(I); g=defaultdict(list)
Y=np.array([S[i].get("ly",0) if i<n else L[S[i]["a"]].get("ly",0) for i in range(len(S))])
key=np.floor(P/2.2).astype(int)
for j,k in enumerate(map(tuple,key)): g[k].append(j)
R=defaultdict(list)
def cl(i): return S[i]["c"] if i<n else max((L[S[i]["a"]]["c"],L[S[i]["b"]]["c"]),key=lambda c:"rusptm".find(c) if c in "rusptm" else -1)
W={i:cl(i) for i in range(len(S))}
print(sorted(set(W.values())))
small=set("ru")
for k,A in g.items():
    B=[j for a in(-1,0,1) for b in(-1,0,1) for j in g.get((k[0]+a,k[1]+b),())]
    B=np.array(B)
    for j in A:
        i=I[j]
        if W[i] in small: continue
        m=B[(I[B]>i)]
        if not len(m): continue
        d=P[m]-P[j]; ok=(np.hypot(*d.T)<2.05)&((D[m]*D[j]).sum(1)<-0.9)
        for q in m[ok]:
            if W[I[q]] in small or Y[I[q]]!=Y[i]: continue
            R[(i,I[q])].append(j)
def na(i): return bool(S[i].get("na")) if i<n else bool(L[S[i]["a"]].get("na") or L[S[i]["b"]].get("na"))
out=[]
for (a,b),js in R.items():
    js=sorted(set(js)); 
    if len(js)<5 or na(a) or na(b): continue
    same=a>=n and b>=n and S[a]["node"]==S[b]["node"]
    out.append((len(js)/2,"LC"[int(a>=n)]+"LC"[int(b>=n)],same,a,b,P[js[len(js)//2]].round(0).tolist(),(S[a].get("k","") if a>=n else ""),(S[b].get("k","") if b>=n else "")))
out.sort(reverse=True); from collections import Counter
print(len(out),Counter((o[1],o[2],o[6],o[7]) for o in out))
seen=[]
for o in out:
    if any(abs(o[5][0]-q[0])+abs(o[5][1]-q[1])<25 for q in seen): continue
    seen.append(o[5]); print(o)
print("場所",len(seen))
