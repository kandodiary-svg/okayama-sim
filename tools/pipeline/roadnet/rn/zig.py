"""小さくぎざぎざに折れる交差点の線（左右交互に 10°超の折れが 2 か所以上）を、両端と位置を保ったままなめらかにする: python3 zig.py DATA [fix]"""
import sys,os,json,numpy as np; sys.path[:0]=["/home/claude/tl",os.path.dirname(os.path.abspath(__file__))]; import ln; from lnio import save
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]
def zz(p,th=10):
    x=p[:,[0,2]]; s=np.hypot(*np.diff(x,axis=0).T); x=x[np.r_[True,s>.02]]
    if len(x)<4: return 0,0
    a=np.unwrap(np.arctan2(*np.diff(x,axis=0).T[::-1])); d=np.degrees(np.diff(a)); b=(np.abs(d[:-1])>th)&(np.abs(d[1:])>th)&(d[:-1]*d[1:]<0); return int(b.sum()),float(np.abs(d).max())
def lap(p,k,h=.6):
    q=p[:,[0,2]]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; n=max(5,int(np.ceil(d[-1]/h))+1); u=np.linspace(0,d[-1],n); q=np.c_[np.interp(u,d,q[:,0]),np.interp(u,d,q[:,1])]; y=np.interp(u,d,p[:,1])
    for _ in range(k): m=q.copy(); m[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4; q=m
    return np.c_[q[:,0],y,q[:,1]]
def run(ND_L,ND_C):
    new={}
    for i,c in enumerate(C):
        z,m=zz(c["p"])
        if z<1 or (z<2 and m<18): continue
        for k in(4,8,14,22,35):
            q=lap(c["p"],k)
            if zz(q,6)[0]==0: break
        new[("conns",i)]=q; dv=max(np.min(np.hypot(c["p"][:,0]-x,c["p"][:,2]-zv)) for x,_,zv in q); new[("conns",i)]=q; DV.append((round(dv,2),i,k,zz(q)[0]))
    return new
DV=[]; N=run(L,C); print("ぎざぎざ 2+",sum(zz(c["p"])[0]>=2 for c in C),"直す",len(N),"残る",sum(d[3]>0 for d in DV),"動いた最大",sorted(DV)[-6:])
print("車線",sum(zz(l["p"])[0]>=1 for l in L if not l.get("na")))
if len(sys.argv)>2: save(D,json.load(open(D+"/traffic.json")),N)
