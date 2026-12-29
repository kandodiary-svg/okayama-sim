"""決めた円の中で、車線より 0.4〜6m 上に浮く舗装・歩道の切れ端と、車線の中心 1.3m 以内にかかる歩道の切れ端を、元の形から消す: python3 airchip.py ND SHOWN.npz x,z,r[ x,z,r…] [fix]"""
import sys,json,zlib,base64,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,NW=sys.argv[1:3]; RG=[tuple(map(float,a.split(","))) for a in sys.argv[3:] if a.count(",")==2]; fix="fix" in sys.argv; T=ln.load(ND); z=np.load(NW); V=z["v"].reshape(-1,3,3); M=z["m"]; Z=z["k"] if "k" in z.files else M; c=V.mean(1); Kx=[]
for x,zz,r in RG:
    P=[]
    for l in T["lanes"]+T["conns"]:
        if l.get("na"): continue
        p=l["p"]
        if not (np.hypot(p[:,0]-x,p[:,2]-zz)<r+60).any(): continue
        s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; q=np.arange(0,s[-1],.8); P.append(np.stack([np.interp(q,s,p[:,k]) for k in range(3)],1))
    P=np.vstack(P); P=P[np.hypot(P[:,0]-x,P[:,2]-zz)<r+4]; n=np.nonzero((np.hypot(c[:,0]-x,c[:,2]-zz)<r)&(M<2)&(Z<2))[0]; d=np.hypot(c[n][:,None,0]-P[None,:,0],c[n][:,None,2]-P[None,:,2]); h=c[n][:,None,1]-P[None,:,1]
    v=np.where(d<2.6,np.abs(h),99); j=v.argmin(1); v=np.where((d<2.6).any(1),h[np.arange(len(n)),j],-9); pv=(M[n]==1)&((d<1.3)&(np.abs(h)<.4)).any(1); b=((v>.4)&(v<6))|pv; Kx+=c[n[b]].tolist(); print((x,zz,r),"浮く切れ端",int((b&~pv).sum()),"車線の上の歩道",int(pv.sum()))
Kx=np.array(Kx); Q=np.unique(np.round(Kx[:,0]*20).astype(np.int64)*10**7+np.round(Kx[:,2]*20).astype(np.int64)); J=json.load(open(ND+"/scene.json")); B={}; n=0; ar=0
for ch in J["chunks"]:
    if ch["layer"]!="road" or ch["mat"] not in("asphalt","paving") or "pos" not in ch or not ch["file"].startswith("road@"): continue
    f=ch["file"]; o=np.array(ch["origin"]); R=32767*ch["scale"]
    if not ((np.abs(Kx[:,0]-o[0])<R+1)&(np.abs(Kx[:,2]-o[2])<R+1)).any(): continue
    if f not in B: B[f]=[bytearray(zlib.decompress(base64.b64decode(open(ND+"/"+J["files"][f]["file"]).read().strip()))),0]
    q=np.frombuffer(B[f][0],np.int16,ch["count"]*3,ch["pos"]).reshape(-1,3,3); w=q.mean(1)*ch["scale"]+o; r=np.round(w[:,0]*20).astype(np.int64),np.round(w[:,2]*20).astype(np.int64); h=np.zeros(len(q),bool)
    for i in(-1,0,1):
        for j in(-1,0,1): h|=np.isin((r[0]+i)*10**7+r[1]+j,Q)
    if h.any():
        t=q[h]*ch["scale"]; ar+=np.abs(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])[:,1]).sum()/2; n+=int(h.sum())
        if fix: q[h,1]=q[h,0]; q[h,2]=q[h,0]; B[f][1]=1
print("元の形から消す",n,"m2",round(float(ar),1))
if fix:
    for f,(b,g) in B.items():
        if g: open(ND+"/"+J["files"][f]["file"],"w").write(base64.b64encode(zlib.compress(bytes(b),9)).decode())
