"""荒れた短い区間の車線に、車線の高さの 1 枚続きの板（kq）を敷き、その上に出る切れ端を元の形から消す: python3 lanelay.py ND SHOWN.npz LANE x,z x,z [幅の半分] [fix]"""
import sys,json,zlib,base64,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,SH,li=sys.argv[1],sys.argv[2],int(sys.argv[3]); a=np.array([float(v) for v in sys.argv[4].split(",")]); b=np.array([float(v) for v in sys.argv[5].split(",")]); hw=float(sys.argv[6]) if len(sys.argv)>6 and sys.argv[6]!="fix" else 1.75; fix="fix" in sys.argv
import os; UD=float(os.environ.get("UNDER","0"))   # UNDER=0.05: 板を 5cm 下へ敷くだけ（上の物は消さない。車線の間のすき間をふさぐ）
T=ln.load(ND); p=(T["lanes"]+T["conns"])[li]["p"]; u=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,u[-1]+.01,.25); q=np.stack([np.interp(t,u,p[:,k]) for k in range(3)],1)
ia,ib=[int(np.argmin(np.hypot(q[:,0]-e[0],q[:,2]-e[1]))) for e in(a,b)]; ia,ib=min(ia,ib),max(ia,ib); print("区間 m",(ib-ia)/4); q=q[ia:ib+1]; g=np.gradient(q[:,[0,2]],axis=0); g/=np.hypot(*g.T)[:,None]; nx=np.c_[g[:,1],-g[:,0]]
J=json.load(open(ND+"/roadfix.json")); n=0
for i in range(0,len(q)-1,8):
    j=min(i+8,len(q)-1); c=[(q[i,0]-nx[i,0]*hw,q[i,1],q[i,2]-nx[i,1]*hw),(q[j,0]-nx[j,0]*hw,q[j,1],q[j,2]-nx[j,1]*hw),(q[j,0]+nx[j,0]*hw,q[j,1],q[j,2]+nx[j,1]*hw),(q[i,0]+nx[i,0]*hw,q[i,1],q[i,2]+nx[i,1]*hw)]
    tx,tz=int(q[i,0]//800),int(q[i,2]//800); e=[(int(round((x-tx*800-400)*100)),int(round((y-.005-UD)*1000)),int(round((z-tz*800-400)*100))) for x,y,z in c]
    if fix: J["kq"].setdefault("road@%d_%d"%(tx,tz),[]).extend(list(e[0])+[v-w for s in e[1:] for v,w in zip(s,e[0])])
    n+=1
print("板",n)
if UD:
    if fix: json.dump(J,open(ND+"/roadfix.json","w"),separators=(",",":"),ensure_ascii=False)
    sys.exit()
z=np.load(SH); V=z["v"].reshape(-1,3,3); M=z["m"]; c=V.mean(1).astype("f8"); s=(M<=1)&(np.abs(c[:,0]-q[:,0].mean())<60)&(np.abs(c[:,2]-q[:,2].mean())<60); V=V[s];c=c[s]
S=np.concatenate([c[:,None],V.astype("f8")],1); d=np.hypot(S[:,:,None,0]-q[None,None,:,0],S[:,:,None,2]-q[None,None,:,2]); k=d.argmin(2); lat=d.min(2); up=S[:,:,1]-q[k,1]; ar=np.abs(np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0])[:,1])/2
h=(lat[:,0]<hw)&(np.abs(up)<1.4).all(1)&(up.max(1)>-.01)&((lat[:,1:].max(1)<hw+.9)|(up.max(1)>.06)); print("消す",int(h.sum()),"m2",round(float(ar[h].sum()),1)); w=c[h]; K=set(zip(np.round(w[:,0]*20).astype(int).tolist(),np.round(w[:,2]*20).astype(int).tolist())); K={(x+i,y+j) for x,y in K for i in(-1,0,1) for j in(-1,0,1)}; Kx=np.array([x*10**7+y for x,y in K])
if fix:
    json.dump(J,open(ND+"/roadfix.json","w"),separators=(",",":"),ensure_ascii=False); s=json.load(open(ND+"/scene.json")); F="road@%d_%d"
    B={}; m=0
    for ch in s["chunks"]:
        if ch["layer"]!="road" or ch["mat"] not in("asphalt","paving") or "pos" not in ch or abs(ch["origin"][0]-q[0,0])>900 or abs(ch["origin"][2]-q[0,2])>900: continue
        f=ch["file"]
        if f not in B: B[f]=[bytearray(zlib.decompress(base64.b64decode(open(ND+"/"+s["files"][f]["file"]).read().strip()))),0]
        r=np.frombuffer(B[f][0],np.int16,ch["count"]*3,ch["pos"]).reshape(-1,3,3); x=r.mean(1)*ch["scale"]+np.array(ch["origin"]); g=np.isin(np.round(x[:,0]*20).astype(np.int64)*10**7+np.round(x[:,2]*20).astype(np.int64),Kx)
        if g.any(): r[g,1]=r[g,0]; r[g,2]=r[g,0]; B[f][1]=1; m+=int(g.sum())
    for f,(b_,c_) in B.items():
        if c_: open(ND+"/"+s["files"][f]["file"],"w").write(base64.b64encode(zlib.compress(bytes(b_),9)).decode())
    print("元の形から消した",m)
