"""新しく車線の上に出た面（newover.py）の頂点を、寄せの表（conform.bin）に段を足して車線の高さへ戻す: python3 shard.py ND NO.json S0.npz [fix]
割った三角形の途中の頂点が、寄せの範囲（段の 1.5m 上まで）から外れて、元の地図の高さのまま残る物"""
import sys,json,zlib,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,rawroad
ND,NO,S0=sys.argv[1:4]; R=rawroad.load(ND); C=rawroad.Cf(ND+"/conform.bin"); T=ln.load(ND); G=json.load(open(NO)); z=np.load(S0); V0=z["v"].reshape(-1,3,3); V0=V0[z["m"]<=3]; c0=V0.mean(1); L=[]
for q in T["lanes"]+T["conns"]:
    if q.get("na"): continue
    a=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(a[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+.5,1.); L.append(np.stack([np.interp(t,s,a[:,k]) for k in range(3)],1))
L=np.vstack(L); add={}; n=0; cr=R.mean(1); ex=np.ptp(R[...,[0,2]],1).max(1)
for g in G:
    if g[4]==3: continue
    x,zz=g[:2]; r=18; l=L[(np.abs(L[:,0]-x)<r)&(np.abs(L[:,2]-zz)<r)]; v=np.unique(R[(np.abs(cr[:,0]-x)<r+ex/2)&(np.abs(cr[:,2]-zz)<r+ex/2)].reshape(-1,3).round(3),axis=0); v=v[np.hypot(v[:,0]-x,v[:,2]-zz)<r-4]
    m0=(np.abs(c0[:,0]-x)<40)&(np.abs(c0[:,2]-zz)<40); B=rawroad.Lv(V0[m0]); k=0
    for p in v:
        d=np.hypot(l[:,0]-p[0],l[:,2]-p[2]); j=d<4
        if not j.any(): continue
        y=C.adj(*p); e=y-l[j,1]; i=np.argmin(np.abs(e)+d[j]*.05); 
        if not .4<e[i]<3.7: continue
        h=B.at(float(p[0]),float(p[2]))
        if len(g)<7 and len(h) and np.abs(h-y).min()<.35: continue      # 前からある面（一覧の 7 つ目に印がある所は、前からある物も直す）
        add.setdefault((int(np.floor(p[2]))+16384)*32768+int(np.floor(p[0]))+16384,[]).append((float(p[1]),float(l[j,1][i]-p[1]))); k+=1
    n+=k; print(round(x),round(zz),"上",round(g[2],2),"直す頂点",k)
print("頂点",n,"升",len(add))
if "fix" in sys.argv:
    E=np.repeat(np.arange(len(C.K)),np.diff(C.O)); KK=[C.K[E].astype(np.int64)];LV=[C.LV];DD=[C.DL];WW=[C.W]
    for a,o in add.items():
        u=[]
        for y,d in sorted(set((round(y,2),round(d,2)) for y,d in o)):
            if not u or y-u[-1][0]>.12: u.append((y,d))
        KK.append(np.full(len(u),a)); LV.append(np.array([t[0] for t in u])); DD.append(np.array([t[1] for t in u])); WW.append(np.ones(len(u)))
    KK,LV,DD,WW=map(np.concatenate,(KK,LV,DD,WW)); od=np.argsort(KK,kind="stable"); KK,LV,DD,WW=KK[od],LV[od],DD[od],WW[od]; Kf,cf=np.unique(KK,return_counts=True); assert cf.max()<256
    o=np.array([len(Kf),len(KK)],"<i4").tobytes()+Kf.astype("<i4").tobytes()+np.round(LV*100).astype("<i2").tobytes()+np.round(DD*100).astype("<i2").tobytes()+cf.astype("u1").tobytes()+np.round(WW*100).astype("u1").tobytes(); open(ND+"/conform.bin","wb").write(zlib.compress(o,9))
