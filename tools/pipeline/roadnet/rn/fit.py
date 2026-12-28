"""車線の下の路面が車線の高さと合わない所に、1m 格子のなめらかな面（road_dem.bin の刻み 1m の層）を足す: python3 fit.py ND LANEFACE.npz SHOWN.npz [EXTRA_BAD.npy]"""
import sys,os,subprocess,zlib,numpy as np; H_=os.path.dirname(os.path.abspath(__file__)); ND,LF,SH=sys.argv[1:4]; W="/tmp/w/fit"; os.makedirs(W,exist_ok=True)
q=np.load(LF); P,B,I_=q["P"],q["B"],q["I"]
# つなぎ目の高さが合わない線（3m で 1.2m 以上変わる。車が通らない曲がり）は使わない
d_=np.where(I_[3:]==I_[:-3],np.abs(P[3:,1]-P[:-3,1]),0)*(np.hypot(P[3:,0]-P[:-3,0],P[3:,2]-P[:-3,2])<4); ng=np.unique(I_[3:][d_>1.2]); ok_=~np.isin(I_,ng); P,B=P[ok_],B[ok_]; print("使わない線",len(ng),ng[:12].tolist())
near=(np.abs(B[:,0])>.2)&(np.abs(B[:,0])<1.65); cov=B[:,1]>.2; bad=near|cov; z=np.load(SH); v=z["v"][z["m"]<=2].reshape(-1,3,3).copy(); v[z["m"][z["m"]<=2]>0,:,1]-=.15   # 歩道・島は、面の上へ 0.15m 足して描かれる
g=lambda x,y,c:np.floor(x/c).astype(np.int64)*200003+np.floor(y/c).astype(np.int64); bk=np.unique(np.concatenate([g(P[bad,0]+a*12,P[bad,2]+b*12,12) for a in(-1,0,1) for b in(-1,0,1)])); m=np.isin(g(P[:,0],P[:,2],12),np.unique(np.concatenate([g(P[bad,0]+a*12,P[bad,2]+b*12,12) for a in(-2,-1,0,1,2) for b in(-2,-1,0,1,2)]))); L=np.c_[P[m],bad[m],np.where(np.abs(B[m,0])<9,B[m,0],99)].astype("<f4"); L.tofile(W+"/p")
I=np.unique(np.round(L[:,[0,2]]).astype(np.int64)@np.array([1,100000])+5000); c=np.stack([(I%100000)-5000,I//100000],1); D=[(a,b) for a in range(-6,7) for b in range(-6,7) if a*a+b*b<=40]; ks=np.unique(np.concatenate([(c[:,1]+b)*100000+c[:,0]+a+5000 for a,b in D])); N=np.stack([ks%100000-5000,ks//100000],1); N=N[np.isin(g(N[:,0].astype(float),N[:,1].astype(float),12),bk)]; k=(N[:,1]+6000)*13000+N[:,0]+5000; N=N[np.argsort(k)]; N.astype("<i4").tofile(W+"/n")
cc=v.mean(1); ex=np.maximum(np.ptp(v[:,:,0],1),np.ptp(v[:,:,2],1)); s=np.isin(g(cc[:,0],cc[:,2],12),bk)|(ex>8); v[s].astype("<f4").tofile(W+"/t")
subprocess.run(["gcc","-O3","-w","-o",W+"/f",H_+"/fit.c","-lm"],check=True); subprocess.run([W+"/f",str(int(s.sum())),W+"/t",str(len(L)),W+"/p",str(len(N)),W+"/n",W+"/o"],check=True)
R=np.fromfile(W+"/o","<f4").reshape(-1,5)
kk=(R[:,1].astype(np.int64)+6000)*13000+R[:,0].astype(np.int64)+5000; hk=np.unique(kk[R[:,4]>.08]); hk=np.unique(np.concatenate([hk+a+b*13000 for a in(-2,-1,0,1,2) for b in(-2,-1,0,1,2)])); n1=len(R); R=R[np.isin(kk,hk)]; print("動く所のまわりだけ",n1,"→",len(R)); X=R[:,0].astype(int);Z=R[:,1].astype(int);Y=R[:,2]; print("悪い点",int(bad.sum()),"節",len(N),"段",len(R))
# 路面電車のレールから 2.5m 以内には面を置かない（交差する道に合わせた面が、レールの上へふくらんでいた）
import json,base64; _s=json.load(open(ND+"/scene.json" if ND[0]=="/" else ND+"/scene.json")); _f=_s["files"]["track"]["file"]; _p="/home/claude/rl10/data/"+_f; _r=open(_p,"rb").read(); _r=zlib.decompress(_r if _f.endswith(".bin") else base64.b64decode(_r)); _q=np.concatenate([np.frombuffer(_r,"<i2",c["count"]*3,c["pos"]).reshape(-1,3,3)*c["scale"]+np.array(c["origin"]) for c in _s["chunks"] if c["layer"]=="track" and c["mat"]=="rail"]); _e=np.concatenate([_q[:,a]*(1-t)+_q[:,b]*t for a,b in((0,1),(1,2),(2,0)) for t in np.linspace(0,1,24)]); _e=np.unique(np.round(_e[:,[0,2]]*2).astype(np.int64),axis=0)/2.; _k=set(); _kk=(np.floor(_e[:,1]).astype(np.int64)+6000)*13000+np.floor(_e[:,0]).astype(np.int64)+5000; _kk=np.unique(np.concatenate([_kk+a+b*13000 for a in range(-2,4) for b in range(-2,4) if (a-.5)**2+(b-.5)**2<=7])); _m=np.isin((Z.astype(np.int64)+6000)*13000+X+5000,_kk); print("レールの近くで外す節",int(_m.sum()),"レールの点",len(_e)); X,Z,Y=X[~_m],Z[~_m],Y[~_m]
# VETO: 今の路面が車線と合っている所を、となりの低い（高い）道の面へ引っぱる節は外す
vq=np.load(sys.argv[4]) if len(sys.argv)>4 else q; vb=vq["B"]; gd=vq["P"][(np.abs(vb[:,0])<.15)&(vb[:,1]<.15)]; ky=np.unique((Z+6000).astype(np.int64)*13000+X+5000); gd=gd[np.isin((np.floor(gd[:,2]).astype(np.int64)+6000)*13000+np.floor(gd[:,0]).astype(np.int64)+5000,ky)]; tot=0
for it in range(12):
    ky=(Z+6000).astype(np.int64)*13000+X+5000; o_=np.lexsort((Y,ky)); ks_=ky[o_]; ys_=Y[o_]; drop=np.zeros(len(Y),bool); fx=np.floor(gd[:,0]).astype(np.int64); fz=np.floor(gd[:,2]).astype(np.int64); full=np.ones(len(gd),bool); LH=[]
    for a in(0,1):
        for b in(0,1):
            q=(fz+b+6000)*13000+fx+a+5000; lo=np.searchsorted(ks_,q); hi=np.searchsorted(ks_,q,"right"); ok=np.zeros(len(q),bool); LH.append((lo,hi))
            for j in range(int((hi-lo).max())):
                m=np.nonzero(lo+j<hi)[0]; ok[m]|=np.abs(ys_[lo[m]+j]-gd[m,1])<.36
            full&=ok
    # 4 隅がそろった「合う面」が無い点では、1.75m 以内の合わない面を外す
    for lo,hi in LH:
        for j in range(int((hi-lo).max())):
            m=np.nonzero((lo+j<hi)&~full)[0]; e=np.abs(ys_[lo[m]+j]-gd[m,1]); m=m[(e>.36)&(e<1.75)]; drop[o_[lo[m]+j]]=True
    n_=int(drop.sum()); tot+=n_
    if not n_: break
    X,Z,Y=X[~drop],Z[~drop],Y[~drop]
print("合っている所を引っぱる節（外した）",tot)
# つながり（となりとの差 0.4m 未満）ごとに番号
key=(Z+6000).astype(np.int64)*13000+X+5000; o=np.lexsort((Y,key)); key,X,Z,Y=key[o],X[o],Z[o],Y[o]; par=np.arange(len(key))
E=[]
for d in(1,13000,13001,12999):
    lo=np.searchsorted(key,key+d);hi=np.searchsorted(key,key+d,"right")
    for j in range(int((hi-lo).max())): a=np.nonzero(lo+j<hi)[0]; b=lo[a]+j; t=np.abs(Y[a]-Y[b])<.4; E.append(np.stack([a[t],b[t]]))
E=np.concatenate(E,1); lab=np.arange(len(key))
for _ in range(400):
    n=lab.copy(); np.minimum.at(n,E[0],lab[E[1]]); np.minimum.at(n,E[1],lab[E[0]]); n=n[n]
    if (n==lab).all(): break
    lab=n
tk=(Z//64)*1000+X//64; out=[]; od=np.lexsort((key,tk)); st=np.r_[0,np.nonzero(np.diff(tk[od]))[0]+1,len(od)]; nv=0
for a,b in zip(st[:-1],st[1:]):
    i=od[a:b]; x0,z0=X[i[0]]//64*64,Z[i[0]]//64*64; lay=[]
    u,iv,cn=np.unique(lab[i],return_inverse=True,return_counts=True)
    for c_ in np.argsort(-cn):
        j=i[iv==c_]; ks_=key[j]
        if len(np.unique(ks_))<len(ks_): _,f=np.unique(ks_,return_index=True); j=j[f]; ks_=key[j]
        for s_ in lay:
            if not s_[0]&set(ks_.tolist()): s_[0]|=set(ks_.tolist()); s_[1].append(j); break
        else: lay.append([set(ks_.tolist()),[j]])
    for s_ in lay: out.append((x0,z0,np.concatenate(s_[1])))
b=bytearray(zlib.decompress(open(ND+"/road_dem.bin","rb").read())); n0=int(np.frombuffer(bytes(b[:4]),"<i4")[0]); o=4; keep=[]
for l in range(n0):
    h=np.frombuffer(bytes(b[o:o+20]),"<i4"); n=int(h[2])*int(h[3]); e=o+20+2*n+(n+7)//8
    if h[4]!=1: keep.append(bytes(b[o:e]))
    o=e
GR={(t[0],t[1]):[] for t in out}
full={}
for x0,z0,j in out:   # 升は 65×65（となりのタイルの端の節も入れる）
    GR[(x0,z0)].append(j)
by={}
for i in range(0): pass
KY=key; new=[]
for (x0,z0),ls in GR.items():
    for j in ls:
        V=np.zeros((65,65),bool); F=np.zeros((65,65),int); V[Z[j]-z0,X[j]-x0]=1; F[Z[j]-z0,X[j]-x0]=np.round(Y[j]*100)
        # 端の 1 列: 同じつながりの節
        ls_=set(np.unique(lab[j]).tolist())
        for (cz,cx) in [(64,t) for t in range(65)]+[(t,64) for t in range(64)]:
            k_=(z0+cz+6000)*13000+x0+cx+5000; p=np.searchsorted(KY,k_)
            while p<len(KY) and KY[p]==k_:
                if int(lab[p]) in ls_: V[cz,cx]=1; F[cz,cx]=round(float(Y[p])*100); break
                p+=1
        for r in range(65):
            w=np.nonzero(V[r])[0]
            if len(w): f=np.maximum.accumulate(np.where(V[r],np.arange(65),-1)); f[f<0]=w[0]; F[r]=F[r][f]
        new.append(np.array([x0,z0,65,65,1],"<i4").tobytes()+np.diff(F,axis=1,prepend=0).astype("<i2").tobytes()+np.packbits(V.ravel()).tobytes())
raw=np.array([len(keep)+len(new)],"<i4").tobytes()+b"".join(keep)+b"".join(new); c_=zlib.compress(raw,9); open(ND+"/road_dem.bin","wb").write(c_); print("層",len(keep),"+",len(new),"大きさ MB",round(len(c_)/1e6,2)); np.save(W+"/bad.npy",P[bad])
