"""動かしたバスの道を調べる: 新しい車線からの横のずれと、急な折れ: buschk.py ND DATA"""
import sys,json,zlib,numpy as np; sys.path[:0]=["/home/claude/tl"]; import tl
from collections import defaultdict
T=tl.load(sys.argv[1]); R=sys.argv[2]+"/"
def rs(p,st=.5):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(3,int(s[-1]/st)+2); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,c]) for c in range(3)],1)
Q=np.vstack([rs(e["p"]) for e in T["lanes"]+T["conns"]]); G=defaultdict(list)
for i,(x,z) in enumerate(zip((Q[:,0]//2).astype(int),(Q[:,2]//2).astype(int))): G[(x,z)].append(i)
tt=json.load(open(R+"bus_tt.json")); b=zlib.decompress(open(R+"bus_net.bin","rb").read()); p=0
def rd():
    global p; v=0;s=1
    while 1:
        c=b[p]; p+=1; v+=(c&127)*s; s*=128
        if c<128: break
    return -((v+1)//2) if v%2 else v//2
D=[];K=[]
for k in range(tt["net"]["n"]):
    X=np.array([[rd(),rd(),rd()] for _ in range(rd())]).cumsum(0)/100.; X=X[:,[0,2,1]]
    if len(X)<2: continue
    F=rs(X)
    for x,y,z in F[::4]:
        c=[j for a in(-1,0,1) for e in(-1,0,1) for j in G.get((int(x//2)+a,int(z//2)+e),()) if abs(Q[j,1]-y)<1.5]; D.append(np.hypot(Q[c,0]-x,Q[c,2]-z).min() if c else 9)
    F=rs(X,1.); d=np.diff(F[:,[0,2]],axis=0); h=np.unwrap(np.arctan2(d[:,1],d[:,0])); 
    if len(h)>2: a=np.abs(h[2:]-h[:-2])/2; K+=[(round(float(1/max(q,1e-6)),2),F[i+1,[0,2]].round(0).tolist(),k) for i,q in enumerate(a) if q>1/3.5]
D=np.array(D); print("車線から 0.3/0.8/2m 以上",[(D>v).mean().round(4) for v in(.3,.8,2)],"半径3.5m未満",len(K)); print(sorted(K,key=lambda x:x[0])[:12])
