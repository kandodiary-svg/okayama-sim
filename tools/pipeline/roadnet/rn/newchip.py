"""決めた四角の中で、前の版には無かった高さに浮く舗装・歩道・白線の切れ端を、元の形から消す: python3 newchip.py ND SHOWN.npz 前のSHOWN.npz x0,z0,x1,z1 [fix]"""
import sys,json,zlib,base64,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w/rv/w"]; import ln,marksio
from hit import S as Sc
ND,F,O=sys.argv[1:4]; x0,z0,x1,z1=map(float,sys.argv[4].split(",")); fix="fix" in sys.argv; s=Sc(F); so=Sc(O); c=s.v.mean(1).astype(float); T=ln.load(ND); P=[]
for l in T["lanes"]+T["conns"]:
    p=l["p"]
    if l.get("na") or not((p[:,0]>x0-60)&(p[:,0]<x1+60)&(p[:,2]>z0-60)&(p[:,2]<z1+60)).any(): continue
    a=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; q=np.arange(0,a[-1],1.); P.append(np.stack([np.interp(q,a,p[:,k]) for k in range(3)],1))
P=np.vstack(P); n=np.nonzero((c[:,0]>x0)&(c[:,0]<x1)&(c[:,2]>z0)&(c[:,2]<z1)&((s.m<2)&(s.k<2)|(s.m==4)))[0]; d=np.hypot(c[n][:,None,0]-P[None,:,0],c[n][:,None,2]-P[None,:,2]); h=c[n][:,None,1]-P[None,:,1]; j=np.where(np.abs(h)<4,d,99).argmin(1); r=np.arange(len(n)); lat=d[r,j]; up=np.where(d<8,h,99); up=up[r,np.abs(up).argmin(1)]
qi,ti,y=so.q(c[n][:,[0,2]]); near=np.zeros(len(n),bool); near[qi[np.abs(y-c[n][qi,1])<.5]]=True
b=(lat<8)&(up>.45)&(up<6)&~near; k=n[b]; print("前に無い高さの切れ端",len(k),"種類",np.bincount(s.m[k],minlength=5),"高さ",np.round(np.percentile(up[b],[0,50,100]),2) if len(k) else "")
def drop(C,K): return np.isin(np.round(C[:,0]*20).astype(np.int64)*10**7+np.round(C[:,2]*20).astype(np.int64),[(int(round(p[0]*20))+u)*10**7+int(round(p[2]*20))+w for p in K for u in(-1,0,1) for w in(-1,0,1)])
Kr=c[k[s.m[k]<2]]; Km=c[k[s.m[k]==4]]; A=marksio.load(ND); m=drop(A.mean(1),Km) if len(Km) else np.zeros(len(A),bool); print("白線",int(m.sum()))
J=json.load(open(ND+"/scene.json")); nn=0
if fix and m.any(): marksio.save(ND,A[~m]); J=json.load(open(ND+"/scene.json"))
B={}
for ch in J["chunks"]:
    if ch["layer"]!="road" or ch["mat"] not in("asphalt","paving") or "pos" not in ch or not ch["file"].startswith("road@"): continue
    f=ch["file"]; o=np.array(ch["origin"]); w=32767*ch["scale"]
    if o[0]+w<x0 or o[0]-w>x1 or o[2]+w<z0 or o[2]-w>z1: continue
    if f not in B: B[f]=[bytearray(zlib.decompress(base64.b64decode(open(ND+"/"+J["files"][f]["file"]).read().strip()))),0]
    q=np.frombuffer(B[f][0],np.int16,ch["count"]*3,ch["pos"]).reshape(-1,3,3); g=drop(q.mean(1)*ch["scale"]+o,Kr); nn+=int(g.sum())
    if fix and g.any(): q[g,1]=q[g,0]; q[g,2]=q[g,0]; B[f][1]=1
print("元の形から消す",nn)
if fix:
    for f,(b_,g) in B.items():
        if g: open(ND+"/"+J["files"][f]["file"],"w").write(base64.b64encode(zlib.compress(bytes(b_),9)).decode())
    K=np.zeros(len(s.v),bool); K[k]=True; np.savez(sys.argv[-1],v=s.v[~K],m=s.m[~K],k=s.k[~K])
