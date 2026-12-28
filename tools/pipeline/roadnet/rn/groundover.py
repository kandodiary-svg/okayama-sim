"""地面（調整した後）が車線より上に出る所を数える: python3 groundover.py ND REPO/data clamp.json"""
import sys,json,zlib,base64,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,RD,CL=sys.argv[1:4]; sg=json.load(open(RD+"/scene.json"))["ground"]; g=np.frombuffer(zlib.decompress(base64.b64decode(open(RD+"/geo_ground.txt").read().strip())),np.uint8); nx,nz=sg["nx"],sg["nz"]; N=nx*nz
e=(g[:N].astype(np.uint16)|(g[N:2*N].astype(np.uint16)<<8)).view(np.int16).reshape(nz,nx); H=np.cumsum(np.cumsum(e.astype(np.int64),0),1).astype(np.int16).astype(float).ravel(); c=json.load(open(CL)); b=base64.b64decode(c["patch"]); i=0; k=-1; n=0
while i<len(b):
    d=0; s=0
    while b[i]&128: d|=(b[i]&127)<<s; s+=7; i+=1
    d|=b[i]<<s; i+=1; v=b[i]|b[i+1]<<8; i+=2; k+=d; H[k]=v-65536 if v>32767 else v; n+=1
H=H.reshape(nz,nx)/100; x0=sg.get("x0"); z0=sg.get("z0"); st=sg.get("step",4); T=ln.load(ND); L=T["lanes"]; P=[];K=[];LW=[]; import os; T0=ln.load(os.environ.get('BASE','/home/claude/tl/nd_130'))
for kd in("lanes","conns"):
    for l,l0 in zip(T[kd],T0[kd]):
        if l.get("na"): continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]<1: continue
        t=np.arange(0,s[-1],1.); P.append(np.stack([np.interp(t,s,p[:,q]) for q in range(3)],1)); q0=l0["p"]; s0=np.r_[0,np.cumsum(np.hypot(*np.diff(q0[:,[0,2]],axis=0).T))]; LW.append(np.interp(t/s[-1],s0/max(s0[-1],1e-9),q0[:,1])-P[-1][:,1]); K+=[(l.get("c") or L[l["a"]]["c"]) in "tps"]*len(t)
P=np.vstack(P);K=np.array(K);LW=np.maximum(np.concatenate(LW),0); a=(P[:,0]-x0)/st;q=(P[:,2]-z0)/st; i=np.clip(np.floor(a).astype(int),0,nx-2);j=np.clip(np.floor(q).astype(int),0,nz-2);u=np.clip(a-i,0,1);w=np.clip(q-j,0,1); h=(H[j,i]*(1-u)+H[j,i+1]*u)*(1-w)+(H[j+1,i]*(1-u)+H[j+1,i+1]*u)*w; d=h-P[:,1]; print("直した点",n,"大通り 地面が 0/0.1/0.3m 超上",[int((d[K]>t).sum()) for t in(0,.1,.3)],"細い道",[int((d[~K]>t).sum()) for t in(0,.1,.3)])
if "fix" in sys.argv:   # 車線より 0.25m 以上高い地面の点（4m 格子）を、車線の 5cm 上まで下げる（画面の地面は、道の升ではさらに 35cm 下に描かれる）
    b_=np.nonzero(((d>.25)|(d>.05)&(LW>.04))&(d<3.2+LW))[0]; Q={}; cx=np.round(a[b_]).astype(int); cz=np.round(q[b_]).astype(int); M=P[b_]; LM=LW[b_]
    for ax in(-1,0,1):
        for az in(-1,0,1):
            I=np.clip(cx+ax,0,nx-1);Jz=np.clip(cz+az,0,nz-1); r=np.hypot(x0+I*st-M[:,0],z0+Jz*st-M[:,2]); hh=H[Jz,I]; ok=(r<6.5)&(hh>M[:,1]+.02)&(hh<M[:,1]+3.6+LM)
            for k_,y in zip((Jz*nx+I)[ok].tolist(),M[ok,1].tolist()): Q[k_]=min(Q.get(k_,1e9),y+.02)
    J_=json.load(open(ND+"/quay_ground.json")); D_=J_["d"]; old=dict(zip(D_[0::2],D_[1::2])); 
    for k_,y in Q.items(): old[k_]=min(old.get(k_,10**9),int(round(y*100)))
    J_["d"]=[v for k_ in sorted(old) for v in(k_,old[k_])]; json.dump(J_,open(ND+"/quay_ground.json","w"),ensure_ascii=False,separators=(",",":")); print("下げる地面の点",len(Q))
G=[]
for m in np.nonzero((d>.1)&(d<3))[0]:
    if all(np.hypot(P[m,0]-g[0],P[m,2]-g[1])>40 for g in G): G.append([round(float(P[m,0])),round(float(P[m,2])),round(float(d[m]),2),bool(K[m])])
    if len(G)>40: break
print(G)
