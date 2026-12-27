"""車線を少しだけ動かした時、バスの通り道（bus_net.bin・bus_routes.json・bus.json）を同じだけ動かす。
停留所と時刻表の表は作り直さない。大きく動かした時は使わない: python3 busshift.py OLD_DATA NEW_DATA REPO [fix]"""
import sys,json,zlib,os,numpy as np
_a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import tl
A=tl.load(_a[1]); B=tl.load(_a[2]); R=_a[3]+"/data/"; fix="fix" in _a
P=[];D=[]
for k in("lanes","conns"):
    for a,b in zip(A[k],B[k]):
        p,q=a["p"],b["p"]
        if len(p)==len(q) and np.abs(p-q).max()<.03: continue
        n=max(3,int(np.hypot(*np.diff(p[:,[0,2]],axis=0).T).sum()/.4)+1)
        def rs(p):
            s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,s[-1],n); return np.c_[[np.interp(t,s,p[:,c]) for c in range(3)]].T,np.gradient(np.c_[[np.interp(t,s,p[:,c]) for c in(0,2)]].T,axis=0)
        u,g=rs(p); v,_=rs(q); P.append(np.c_[u,g/np.maximum(np.hypot(*g.T),1e-9)[:,None]]); D.append(v-u)
P=np.vstack(P); D=np.vstack(D); print("動いた線の点",len(P),"横に最大",np.hypot(D[:,0],D[:,2]).max().round(2),"高さ",np.abs(D[:,1]).max().round(2))
from collections import defaultdict
G=defaultdict(list)
for i,(x,_,z,_,_) in enumerate(P): G[(int(x//2),int(z//2))].append(i)
st=[0,0.,0.,0]
def move(X):
    X=np.array(X,float)
    if len(X)<2: return X
    t=np.gradient(X[:,[0,2]],axis=0); t/=np.maximum(np.hypot(*t.T),1e-9)[:,None]; S=np.zeros_like(X)
    for i,(x,y,z) in enumerate(X):
        c=[j for a in(-1,0,1) for b in(-1,0,1) for j in G.get((int(x//2)+a,int(z//2)+b),())]
        if not c: continue
        q=P[c]; d=np.hypot(q[:,0]-x,q[:,2]-z); ok=(d<.6)&(np.abs(q[:,1]-y)<1.2)&(q[:,3]*t[i,0]+q[:,4]*t[i,1]>.9)
        if ok.any(): j=np.where(ok,d,9).argmin(); w=1 if d[j]<.3 else (0.6-d[j])/.3; S[i]=D[c[j]]*w
    m=np.abs(S).max(1)>.02
    if m.any():
        st[0]+=1; st[3]+=m.sum(); st[1]=max(st[1],np.hypot(S[:,0],S[:,2]).max()); st[2]=max(st[2],np.abs(S[:,1]).max())
        # 部品の端はなめらかにせず、場所だけで決まる量のまま（となりの部品と同じだけ動く）
        k=np.array([.25,.5,.25])
        for _ in range(2):
            for c in range(3): S[1:-1,c]=np.convolve(S[:,c],k,"same")[1:-1]
    return X+S
tt=json.load(open(R+"bus_tt.json")); b=zlib.decompress(open(R+"bus_net.bin","rb").read()); p=0
def rd():
    global p; v=0;s=1
    while 1:
        c=b[p]; p+=1; v+=(c&127)*s; s*=128
        if c<128: break
    return -((v+1)//2) if v%2 else v//2
O=[]
for _ in range(tt["net"]["n"]):
    X=np.array([[rd(),rd(),rd()] for _ in range(rd())]).cumsum(0)/100.; O.append(X[:,[0,2,1]])
assert p==len(b); W=bytearray()
def wr(v):
    v=int(v); v=-v*2-1 if v<0 else v*2
    while v>127: W.append(v%128|128); v//=128
    W.append(v)
for X in O:
    I=np.round(move(X)*100).astype(int)[:,[0,2,1]]; wr(len(I))
    for d in np.diff(I,axis=0,prepend=0).ravel(): wr(d)
print("時刻表のバスの部品",len(O),"動いた部品",st[0],"点",st[3],"横に最大",round(st[1],2),"高さ",round(st[2],2))
br=json.load(open(R+"bus_routes.json")); bj=json.load(open(R+"bus.json")); st[:]=[0,0.,0.,0]
for r in br["routes"]+[bj]: r["path"]=move(r["path"]).round(2).tolist()
print("系統",len(br["routes"])+1,"動いた系統",st[0],"点",st[3],"横に最大",round(st[1],2),"高さ",round(st[2],2))
if fix:
    open(R+"bus_net.bin","wb").write(zlib.compress(bytes(W),9)); json.dump(br,open(R+"bus_routes.json","w"),ensure_ascii=False,separators=(",",":")); json.dump(bj,open(R+"bus.json","w"),ensure_ascii=False,separators=(",",":"))
