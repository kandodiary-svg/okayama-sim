"""川や水路に面した道の縁で、4m 升の地面がのこぎりの歯のように水の上へ出る所を直す。縁の内側（舗装の下）の地面の点を川底まで下げ、
路面の縁から下りる壁（EdgeWall）が、まっすぐな護岸に見えるようにする: python3 quay.py SHOWN.npz GDIR OUT.json
GDIR: 試験台で書き出した g.json・g.f32（描く地面の高さ）・gH.i16・gRD.u8・gW.u8・gwl.i16（水面）"""
import sys,os,json,subprocess,numpy as np
S,G,OUT=sys.argv[1:4]; H_=os.path.dirname(os.path.abspath(__file__)); g=json.load(open(G+"/g.json")); nx,nz=g["nx"],g["nz"]; h=np.fromfile(G+"/g.f32","f4").reshape(nz,nx); wl=np.fromfile(G+"/gwl.i16","<i2").reshape(nz,nx); RD=np.fromfile(G+"/gRD.u8","u1").reshape(nz,nx); WW=np.fromfile(G+"/gW.u8","u1").reshape(nz,nx)
z=np.load(S); V=z["v"]; k=z["m"]<=3; V[k].astype("f4").tofile(G+"/t.bin"); subprocess.run(["gcc","-O3","-w","-o",G+"/quay",H_+"/quay.c","-lm"],check=True); subprocess.run([G+"/quay",G+"/t.bin",str(int(k.sum())),G+"/g.f32",str(nx),str(nz),str(g["x0"]),str(g["z0"]),str(g["st"]),G+"/cov.u8"],check=True)
C=np.fromfile(G+"/cov.u8","u1").reshape(nz*4,nx*4); cov=(C&1)>0; hi=(C&2)>0
def dil(a,n=1,diag=False):
    for _ in range(n):
        b=a.copy(); b[1:]|=a[:-1]; b[:-1]|=a[1:]; b[:,1:]|=a[:,:-1]; b[:,:-1]|=a[:,1:]
        if diag: b[1:,1:]|=a[:-1,:-1]; b[:-1,:-1]|=a[1:,1:]; b[1:,:-1]|=a[:-1,1:]; b[:-1,1:]|=a[1:,:-1]
        a=b
    return a
w=wl>-32768; wy=np.where(w,wl/100.,np.nan); low=w&(h<wy-.1)          # 水面より低い地面の点
def nb(a,f,fill):   # 8 近傍での f
    r=np.full(a.shape,fill,float)
    for i in(-1,0,1):
        for j in(-1,0,1):
            s=np.full(a.shape,np.nan); s[max(0,i):nz+min(0,i),max(0,j):nx+min(0,j)]=a[max(0,-i):nz+min(0,-i),max(0,-j):nx+min(0,-j)]; r=f(r,s)
    return r
bed=nb(np.where(low,h,np.nan),np.fmin,np.nan); wlv=nb(np.where(low,wy,np.nan),np.fmin,np.nan)
cand=np.isfinite(bed)&(h>wlv+.8)&~low; print("水ぎわの高い点",cand.sum())
# 1m 升: 水の側（低い点から、舗装の無い升を 8m までつながる所）
sea=np.zeros_like(cov); jj,ii=np.nonzero(low); 
for a in(-1,0):
    for b in(-1,0): sea[np.clip(jj*4+a,0,nz*4-1),np.clip(ii*4+b,0,nx*4-1)]=1
sea&=~cov; free=~cov
for _ in range(8): sea=dil(sea)&free
land=free&~sea; near_cov=dil(cov,3); jj,ii=np.nonzero(cand&(np.arange(nz)[:,None]>2)&(np.arange(nz)[:,None]<nz-3)&(np.arange(nx)>2)&(np.arange(nx)<nx-3)); sel=[]
wt=np.array([[max(0,1-max(abs(x),abs(y),abs(x+y))/4) for x in np.arange(-3.5,4)] for y in np.arange(-3.5,4)])   # この点が効く重み（三角の割り方）
for j,i in zip(jj,ii):
    s=(slice(j*4-4,j*4+4),slice(i*4-4,i*4+4)); L=land[s]; c=cov[s]
    if not c.any() or hi[s].any() or not sea[s].any(): continue          # 舗装の縁が近くに無い・橋の下・水の側が無い
    if (L*wt).max()>.12: continue                                       # 陸の側の見える地面を動かさない
    ctr=cov[j*4-1:j*4+1,i*4-1:i*4+1].any()
    if not ctr and not near_cov[j*4,i*4]: continue
    sel.append((j,i))
sel=np.array(sel); print("下げる点",len(sel),"舗装の下",int(cov[sel[:,0]*4,sel[:,1]*4].sum()))
y=bed[sel[:,0],sel[:,1]]; off=np.where(RD[sel[:,0],sel[:,1]]>0,.35,.12)+np.where(WW[sel[:,0],sel[:,1]]>0,.25,0); val=np.round((y+off)*100).astype(int); order=np.argsort(sel[:,0]*nx+sel[:,1])
json.dump({"note":"川に面した道の縁で、地面の点を川底まで下げる（rn/quay.py。gen_ground_clamp.cjs が ground_clamp_v1.json へ入れる）。[升の番号, 高さ cm] の並び","n":len(sel),"d":[int(q) for o in order for q in (sel[o,0]*nx+sel[o,1],val[o])]},open(OUT,"w"),ensure_ascii=False,separators=(",",":"))
np.save(G+"/sel.npy",sel); k=(np.abs(sel[:,1]*4+g["x0"]-1035)<30)&(np.abs(sel[:,0]*4+g["z0"]-2360)<50); print("旭川沿い",k.sum(),"／その辺の候補",int((cand[(2310-int(g["z0"]))//4:(2410-int(g["z0"]))//4,(1005-int(g["x0"]))//4:(1065-int(g["x0"]))//4]).sum()))
