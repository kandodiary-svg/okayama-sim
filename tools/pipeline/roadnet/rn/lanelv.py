"""運転する車が乗る地面（走行格子）の高さを、車線の下だけ車線の高さに合わせる表（lanecut.json の lo, up）を作る: python3 lanelv.py DATA NPZ REPO_DATA
高架の下で上の道の高さしか無い升、橋の上なのに下の高さしか無い升を直す。描いてある路面が車線の高さにある所だけ（見えない所は触らない）
  lo: [升の番号の差分, 高さ cm]…  下の段（無い上の段は、元の高さが 2.5m 以上高い時だけ残す）
  up: 同じ形  上の段"""
import sys,json,zlib,base64,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln
from collections import defaultdict
D,NP_,RD=_a[1:4]; s=json.load(open(RD+"/scene.json")); sg=s["ground"]; s=s["drive"]; nx,nz=s["nx"],s["nz"]; n=nx*nz
rd=lambda f: np.frombuffer(zlib.decompress(base64.b64decode(open(RD+"/"+f).read().strip())),np.uint8)
g=rd("geo_ground.txt"); N=sg["nx"]*sg["nz"]; e=(g[:N].astype(np.uint16)|(g[N:2*N].astype(np.uint16)<<8)).view(np.int16).reshape(sg["nz"],sg["nx"]); gH=np.cumsum(np.cumsum(e.astype(np.int64),0),1).astype(np.int16).astype(np.int64)
raw=rd("geo_drive.txt"); dl=(raw[:n].astype(np.uint16)|(raw[n:2*n].astype(np.uint16)<<8)).view(np.int16).reshape(nz,nx).astype(np.int64)
f=2*np.arange(nx)+1; i0=np.minimum(f>>2,sg["nx"]-2); a=np.minimum(f-4*i0,4); f=2*np.arange(nz)+1; j0=np.minimum(f>>2,sg["nz"]-2); b=np.minimum(f-4*j0,4)[:,None]
P=(gH[j0][:,i0]*(4-a)+gH[j0][:,i0+1]*a)*(4-b)+(gH[j0+1][:,i0]*(4-a)+gH[j0+1][:,i0+1]*a)*b; H=((dl+np.floor_divide(P+8,16)-12)/100.).reshape(-1)
o=n*3+s["brow"]*s["bnz"]; U=np.frombuffer(raw[o:o+s["up"]*4].tobytes(),"<i4"); UH=np.frombuffer(raw[o+4*s["up"]:o+6*s["up"]].tobytes(),"<i2")/100.; UP=dict(zip(U.tolist(),UH.tolist()))
T=ln.load(D); L,C=T["lanes"],T["conns"]; S=[]
for q in list(L)+[c for c in C if not c.get("na") and not L[c["a"]].get("na") and not L[c["b"]].get("na")]:
    if q.get("na"): continue
    p=q["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,d[-1],max(2,int(d[-1])+1)); S.append(np.stack([np.interp(t,d,p[:,k]) for k in range(3)],1))
S=np.vstack(S); print("点",len(S))
UA=np.full(n,np.nan); UA[U]=UH
fx=(S[:,0]-s["x0"])/2-.5; fz=(S[:,2]-s["z0"])/2-.5; I0=np.clip(np.floor(fx).astype(int),0,nx-2); J0=np.clip(np.floor(fz).astype(int),0,nz-2); tx=np.clip(fx-I0,0,1); tz=np.clip(fz-J0,0,1); hh=0
for di,dj,w in((0,0,(1-tx)*(1-tz)),(1,0,tx*(1-tz)),(0,1,(1-tx)*tz),(1,1,tx*tz)):
    k=(J0+dj)*nx+I0+di; h=H[k]; u=UA[k]; yr=S[:,1]+1; h=np.where(~np.isnan(u)&(np.abs(yr-u)<np.abs(yr-h)),u,h); hh=hh+w*h
BAD=np.abs(hh-S[:,1])>.4; print("0.4m 超ずれる点",int(BAD.sum()))
# 升ごと: 車線の点（中心から 2.1m 以内）の高さ
E=defaultdict(list); i=((S[:,0]-s["x0"])/2-.5); j=((S[:,2]-s["z0"])/2-.5)
for di in(0,1):
    for dj in(0,1):
        a_=np.floor(i).astype(int)+di; b_=np.floor(j).astype(int)+dj; ok=(a_>=0)&(b_>=0)&(a_<nx)&(b_<nz); k=b_*nx+a_; h=H[np.clip(k,0,n-1)]; u=np.array([UP.get(int(q),np.nan) for q in k]) if False else None
        for m in np.nonzero(ok&BAD&(np.abs(h-S[:,1])>.3))[0]: E[int(k[m])].append(m)
near=defaultdict(list)   # 今の高さに合っている車線がある升
for di in(0,1):
    for dj in(0,1):
        a_=np.floor(i).astype(int)+di; b_=np.floor(j).astype(int)+dj; k=np.clip(b_*nx+a_,0,n-1); m=np.abs(H[k]-S[:,1])<=.3
        for q in np.unique(k[m]): near[int(q)]=1
z=np.load(NP_); V=z["v"][z["m"]<=3].astype(np.float32); bx0,bx1,bz0,bz1=V[...,0].min(1),V[...,0].max(1),V[...,2].min(1),V[...,2].max(1); gc=defaultdict(list); want={(int(k%nx)//8+a,int(k//nx)//8+b) for k in E for a in(-1,0,1) for b in(-1,0,1)}
for c0 in range(0,1):
    ia=((bx0-s["x0"])/16).astype(int); ib=((bx1-s["x0"])/16).astype(int); ja=((bz0-s["z0"])/16).astype(int); jb=((bz1-s["z0"])/16).astype(int)
    for q in range(len(V)):
        for u in range(ia[q],ib[q]+1):
            for w in range(ja[q],jb[q]+1):
                if (u,w) in want: gc[(u,w)].append(q)
def surf(x,y,zz):
    b=9
    for a,b_,c in V[gc.get((int((x-s["x0"])/16),int((zz-s["z0"])/16)),[])] if gc.get((int((x-s["x0"])/16),int((zz-s["z0"])/16))) else []:
        d=(b_[2]-c[2])*(a[0]-c[0])+(c[0]-b_[0])*(a[2]-c[2])
        if abs(d)<1e-6: continue
        u=((b_[2]-c[2])*(x-c[0])+(c[0]-b_[0])*(zz-c[2]))/d; w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(zz-c[2]))/d
        if u>=-.02 and w>=-.02 and u+w<=1.02: h=u*a[1]+w*b_[1]+(1-u-w)*c[1]; b=min(b,abs(h-y))
    return b
FAIL=[]; lo,up={},{}; st=defaultdict(int)
for k,M in E.items():
    ys=S[M,1]; u=UP.get(k); bad=[m for m in M if u is None or abs(u-S[m,1])>.3]
    if not bad: continue
    y=float(np.median(S[bad,1])); 
    if np.abs(S[bad,1]-y).max()>.8: st["高さがばらばら"]+=1; y=float(S[bad[0],1])
    m=bad[np.argmin(np.abs(S[bad,1]-y))]
    if abs(H[k]-y)<=.5 and (u is None or True) and abs(H[k]-y)<=.3: continue
    if surf(S[m,0],S[m,1],S[m,2])>.35: st["描いた路面と合わない"]+=1; FAIL.append(S[m].tolist()+[H[k],surf(*S[m])]); continue
    h=H[k]
    if u is None:
        if y<h:
            lo[k]=y; st["下を足す"]+=1
            if h-y>2.5 or near.get(k): up[k]=h; st["元の高さを上へ"]+=1
        else:
            if y-h>2.5 or near.get(k): up[k]=y; st["上を足す"]+=1
            else: lo[k]=y; st["高さを上げる"]+=1
    elif y<(h+u)/2: lo[k]=y; st["下を直す"]+=1
    else: up[k]=y; st["上を直す"]+=1
enc=lambda d:(lambda K:[v for a,b in zip([0]+K[:-1],K) for v in(b-a,int(round(d[b]*100)))])(sorted(d))
print(dict(st),"下",len(lo),"上",len(up)); J=json.load(open(RD+"/lanecut.json")); J.update(lo=enc(lo),up=enc(up)); json.dump(J,open(RD+"/lanecut.json","w"),ensure_ascii=False,separators=(",",":"))
json.dump(FAIL,open("/tmp/w/lvfail.json","w"))
