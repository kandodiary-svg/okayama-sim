"""1m の面の縁を 5m 外へのばし、縁の外の道や歩道と段差なくつなぐ: python3 fitgrow.py ND SHOWN.npz(1m の面が無い絵) LANEFACE.npz(その絵)
（面の縁で高さが急に変わり、縁をまたぐ三角形ごとに動かしていたので、歩道と路面が三角形の形に裂けていた (-876,-3356)。
  足す節は、面が無い時に描かれる高さ + 縁の動きを少しずつ減らした値。車線と合っている所とレールのそばは動かさない）"""
import sys,os,subprocess,zlib,json,base64,numpy as np; H_=os.path.dirname(os.path.abspath(__file__)); ND,SH,LF=sys.argv[1:4]; W="/tmp/w/fit"; R=5; F=ND+"/road_dem.bin"
K=lambda x,z:(np.asarray(z).astype(np.int64)+6000)*13000+np.asarray(x).astype(np.int64)+5000
b=zlib.decompress(open(F,"rb").read()); n=int(np.frombuffer(b[:4],"<i4")[0]); o=4; keep=[]; A=[]
for l in range(n):
    h=[int(v) for v in np.frombuffer(b[o:o+20],"<i4")]; m=h[2]*h[3]; e=o+20+2*m+(m+7)//8; raw=b[o:e]; o=e
    if h[4]!=1: keep.append(raw); continue
    H=np.frombuffer(raw[20:20+2*m],"<i2").reshape(h[3],h[2]).astype(int).cumsum(1); V=np.unpackbits(np.frombuffer(raw[20+2*m:],"u1"))[:m].reshape(h[3],h[2])>0; j,i=np.nonzero(V); A.append(np.stack([K(i+h[0],j+h[1]),H[j,i]],1))
A=np.unique(np.concatenate(A),axis=0); k,y=A[:,0],A[:,1]/100.; o=np.lexsort((y,k)); k,y=k[o],y[o]; d=np.r_[True,(k[1:]!=k[:-1])|(y[1:]-y[:-1]>.05)]; k,y=k[d],y[d]; print("今の節",len(k))
# 車線が合わない所（0.18m 以上ちがう・隠れている）から 4.5m より離れた節は外す（車線と関わりの無い所まで動かして、路面が裂けていた）
_q=np.load(LF); _p,_b=_q["P"],_q["B"]; _m=(np.abs(_b[:,0])>.18)|(_b[:,1]>.18); _X=[_p[_m]]
for f in sys.argv[4:]: _q=np.load(f); _X.append(_q["P"][(np.abs(_q["B"][:,0])>.18)|(_q["B"][:,1]>.18)])   # 試しの絵でまだ合わない点も
_p=np.concatenate(_X); _m=np.ones(len(_p),bool); _u=np.unique(np.stack([np.round(_p[_m,0]*2),np.round(_p[_m,2]*2),np.round(_p[_m,1]*2)],1),axis=0)/2.; bm=np.zeros(13000*12200,bool); bm[k]=1; _s=[]
for a in range(-4,6):
    for c in range(-4,6): fx,fz=np.floor(_u[:,0])+a,np.floor(_u[:,1])+c; g=np.hypot(fx-_u[:,0],fz-_u[:,1])<4.5; kk=K(fx[g],fz[g]); u=bm[kk]; _s.append(np.unique(kk[u]*4096+np.round(_u[g,2][u]).astype(np.int64)+200))
_s=np.unique(np.concatenate(_s)); g=np.zeros(len(k),bool)
for e in(-2,-1,0,1,2): g|=np.isin(k*4096+np.round(y).astype(np.int64)+200+e,_s)
print("車線と関わりの無い節を外した",int((~g).sum())); k,y=k[g],y[g]; del bm
# CUT: 面を足して穴や裂けができ、車線の直りが小さい所（fitback.py）は、前の版の形へ戻す
if os.environ.get("CUT"):
    X_=k%13000-5000; Z_=k//13000-6000; o_=np.argsort(X_,kind="stable"); xs=X_[o_]; g=np.ones(len(k),bool); nc=0
    sys.path[:0]=["/home/claude/tl"]; import ln; A_,B_=ln.load(os.environ.get("OLD","/home/claude/tl/nd_130")),ln.load(ND); mvd=set()   # 高さを動かした車線のそばは戻さない（路面だけ元の高さに残って、壁ができた (2900,1608)）
    for kd in("lanes","conns"):
        for l,m in zip(A_[kd],B_[kd]):
            p,q=l["p"],m["p"]
            f=np.linspace(0,1,max(3,len(p)*3)); u=lambda r:np.r_[0,np.cumsum(np.hypot(*np.diff(r[:,[0,2]],axis=0).T))]; up,uq=u(p),u(q)
            if up[-1]<.3 or uq[-1]<.3: continue
            f=np.linspace(0,1,max(2,int(uq[-1]/2)+1)); g_=np.abs(np.interp(f*up[-1],up,p[:,1])-np.interp(f*uq[-1],uq,q[:,1]))>.2
            for x_,z_ in zip(np.interp(f*uq[-1],uq,q[:,0])[g_],np.interp(f*uq[-1],uq,q[:,2])[g_]): mvd.add((int(x_//8),int(z_//8)))
    CUTL=[r for r in json.load(open(os.environ["CUT"])) if not any((int(r[0]//8)+i,int(r[1]//8)+j) in mvd for i in(-1,0,1) for j in(-1,0,1))]; print("動かした車線のそばなので戻さない所",len(json.load(open(os.environ["CUT"])))-len(CUTL))
    CUTL+=[[*map(float,r.split(',')),99,0,0,0] for r in os.environ.get('CUTX','').split()]   # x,z,y: 必ず戻す所
    for x,zz,yy,w,b_a,b_m,n_ in CUTL:
        if not(b_a<.5 or (b_m<.35 and (b_a<.8 or w>=1.5 or n_<w*4))): continue
        i=o_[np.searchsorted(xs,x-7):np.searchsorted(xs,x+7,"right")]; i=i[(np.hypot(X_[i]-x,Z_[i]-zz)<7)&(np.abs(y[i]-yy)<2.2)]; g[i]=0; nc+=1
    print("前の形へ戻す所",nc,"節",int((~g).sum())); k,y=k[g],y[g]
def pairs(k,y,ds,t=.4):
    E=[]
    for d in ds:
        lo=np.searchsorted(k,k+d); hi=np.searchsorted(k,k+d,"right")
        for j in range(int((hi-lo).max())): a=np.nonzero(lo+j<hi)[0]; q=lo[a]+j; s=np.abs(y[a]-y[q])<t; E.append(np.stack([a[s],q[s]]))
    return np.concatenate(E,1)
import ctypes; subprocess.run(["gcc","-O3","-w","-shared","-fPIC","-o",W+"/g.so",H_+"/fitgrow.c","-lm"],check=True); CL=ctypes.CDLL(W+"/g.so"); ip=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def comp(k,y,t=.4):
    E=pairs(k,y,(1,13000,13001,12999),t); a,b=E[0].astype(np.int32),E[1].astype(np.int32); r=np.zeros(len(k),np.int32); CL.uf(len(k),ctypes.c_long(len(a)),ip(a),ip(b),ip(r)); return r
# 面が無い時に描かれる高さ（節ごと）
D8=[1,-1,13000,-13000,13001,-13001,12999,-12999]; ks=np.unique(k); near=ks
for _ in range(R+1): near=np.unique(np.concatenate([near]+[near+d for d in D8]))
z=np.load(SH); m=z["m"]<=2; v=z["v"][m].reshape(-1,3,3).copy(); v[z["m"][m]>0,:,1]-=.15; v.astype("<f4").tofile(W+"/gt"); near.tofile(W+"/gk"); nt=len(v); del v,z
subprocess.run(["gcc","-O3","-w","-o",W+"/g",H_+"/fitgrow.c","-lm"],check=True); subprocess.run([W+"/g",str(nt),W+"/gt",W+"/gk",str(len(near)),W+"/go"],check=True)
q=np.fromfile(W+"/go","<f8").reshape(-1,2); bk=q[:,0].astype(np.int64); by=q[:,1]; o=np.lexsort((by,bk)); bk,by=bk[o],by[o]; print("絵の高さ",len(bk))
def base(k,y,t=1.7):
    lo=np.searchsorted(bk,k); hi=np.searchsorted(bk,k,"right"); r=np.full(len(k),np.nan); e=np.full(len(k),t)
    for j in range(int(min((hi-lo).max(),40))): a=np.nonzero(lo+j<hi)[0]; g=by[lo[a]+j]; s=np.abs(g-y[a]); u=s<e[a]; r[a[u]]=g[u]; e[a[u]]=s[u]
    return r
B=base(k,y); hv0=B==B; dl=np.where(hv0,y-B,0.); BB=np.where(hv0,B,y); ring=np.zeros(len(k),np.int8)
def taken(Kk,Ky,kk,yy,t):   # すでに近い高さに節があるか
    lo=np.searchsorted(Kk,kk); hi=np.searchsorted(Kk,kk,"right"); r=np.zeros(len(kk),bool)
    for j in range(int((hi-lo).max()) if len(kk) else 0): a=np.nonzero(lo+j<hi)[0]; r[a]|=np.abs(Ky[lo[a]+j]-yy[a])<t
    return r
fk,fb=k,BB; Y0=y
for r in range(1,R+1):
    kk=np.concatenate([fk+d for d in D8]); bb=np.tile(fb,8); o=np.lexsort((bb,kk)); kk,bb=kk[o],bb[o]; s=np.r_[0,np.nonzero((np.diff(kk)!=0)|(np.diff(bb)>.6))[0]+1]; bb=np.add.reduceat(bb,s)/np.diff(np.r_[s,len(kk)]); kk=kk[s]
    g=base(kk,bb,1.2); g=np.where(g==g,g,bb); o=np.lexsort((g,kk)); kk,g=kk[o],g[o]; m=np.r_[True,(np.diff(kk)!=0)|(np.diff(g)>.6)]; kk,g=kk[m],g[m]
    m=~taken(k,BB,kk,g,2.5)&~taken(k,Y0,kk,g,2.5); fk,fb=kk[m],g[m]; k=np.r_[k,fk]; BB=np.r_[BB,fb]; Y0=np.r_[Y0,fb]; dl=np.r_[dl,np.zeros(len(fk))]; ring=np.r_[ring,np.full(len(fk),r,np.int8)]; o=np.lexsort((BB,k)); k,BB,Y0,dl,ring=k[o],BB[o],Y0[o],dl[o],ring[o]
d0=dl; print("足す候補",int((ring>0).sum()))
hold=(ring==0)|(ring==R)
# 車線と合っている所（1.45m 以内の節）とレールのそばは、足す節では動かさない
q=np.load(LF); P,b_=q["P"],q["B"]; g_=(np.abs(b_[:,0])<.15)&(b_[:,1]<.15)
if len(sys.argv)>4: q2=np.load(sys.argv[4]); g_&=(np.abs(q2["B"][:,0])<.18)&(q2["B"][:,1]<.18) if len(q2["B"])==len(b_) else True
g=P[g_]; bm=np.zeros(13000*12200,bool); kr=np.unique(k[ring>0]); bm[kr]=1
for d in(-1,13000,-13000,-13001): bm[kr+d]=1
fx,fz=np.floor(g[:,0]).astype(np.int64),np.floor(g[:,2]).astype(np.int64); m=bm[K(fx,fz)]; g,fx,fz=g[m],fx[m],fz[m]; hs=[]
for a in(-1,0,1,2):
    for c in(-1,0,1,2): s=np.hypot(fx+a-g[:,0],fz+c-g[:,2])<1.45; kk=K(fx[s]+a,fz[s]+c); u=bm[kk]; hs.append(np.unique(kk[u]*4096+np.round(g[s,1][u]*4).astype(np.int64)+200))
hs=np.unique(np.concatenate(hs)); hs=np.unique(np.concatenate([hs-1,hs,hs+1])); hold|=np.isin(k*4096+np.round(BB*4).astype(np.int64)+200,hs); del bm
s_=json.load(open(ND+"/scene.json")); f_=s_["files"]["track"]["file"]; r_=open("/home/claude/rl10/data/"+f_,"rb").read(); r_=zlib.decompress(r_ if f_.endswith(".bin") else base64.b64decode(r_)); T=[]
for c in s_["chunks"]:
    if c["file"]=="track" and c["layer"]=="track": T.append((np.frombuffer(r_,np.int16,c["count"]*3,c["pos"]).reshape(-1,3)*c["scale"]+np.array(c["origin"]))[:,[0,2]])
T=np.concatenate(T); T=T[np.unique(np.round(T).astype(int)@np.array([1,100000]),return_index=True)[1]]; tk=np.unique(K(np.round(T[:,0]),np.round(T[:,1])))
for _ in range(2): tk=np.unique(np.concatenate([tk]+[tk+d for d in D8[:4]]))
hold|=np.isin(k,tk)&(ring>0); d=d0.copy(); d[(ring>0)]=0
I=np.nonzero(~hold)[0].astype(np.int32); N=[]
for e in(1,-1,13000,-13000):
    lo=np.searchsorted(k,k[I]+e); hi=np.searchsorted(k,k[I]+e,"right"); b=np.full(len(I),-1,np.int32); f=np.full(len(I),.6)
    for j in range(int((hi-lo).max())): a=np.nonzero(lo+j<hi)[0]; q=lo[a]+j; g=np.abs(BB[q]-BB[I[a]]); m=g<f[a]; b[a[m]]=q[m]; f[a[m]]=g[m]
    N.append(b)
N=np.ascontiguousarray(np.stack(N,1)); d=np.ascontiguousarray(d,dtype="f8"); print("なだらかにする節",len(I)); CL.relax(len(I),ip(I),ip(N),ip(d),200)
Y=np.where(ring==0,Y0,BB+d)
if os.environ.get('STEEP'):
    # 1m で 0.3m より急な所: まわり 4 節の、車線から 1.45m より離れた節を、なだらかな坂にする（元の面の節も動かす）
    sys.path[:0]=["/home/claude/tl"]; import ln
    Lp=[]
    for kd in("lanes","conns"):
        for l in ln.load(ND)[kd]:
            if l.get("na"): continue
            p_=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p_[:,[0,2]],axis=0).T))]
            if s[-1]>.3: t_=np.arange(0,s[-1],.6); Lp.append(np.stack([np.interp(t_,s,p_[:,c]) for c in range(3)],1))
    Lp=np.vstack(Lp)
    def nb(I,Y,t):
        N=[]
        for e in(1,-1,13000,-13000):
            lo=np.searchsorted(k,k[I]+e); hi=np.searchsorted(k,k[I]+e,"right"); b=np.full(len(I),-1,np.int32); f=np.full(len(I),t)
            for j in range(int((hi-lo).max())): a=np.nonzero(lo+j<hi)[0]; q=lo[a]+j; g=np.abs(Y[q]-Y[I[a]]); m=g<f[a]; b[a[m]]=q[m]; f[a[m]]=g[m]
            N.append(b)
        return np.ascontiguousarray(np.stack(N,1))
    fx,fz=np.floor(Lp[:,0]).astype(np.int64),np.floor(Lp[:,2]).astype(np.int64); near_=[]
    for a in(-1,0,1,2):
        for c in(-1,0,1,2): s=np.hypot(fx+a-Lp[:,0],fz+c-Lp[:,2])<1.45; near_.append(np.stack([K(fx[s]+a,fz[s]+c),np.round(Lp[s,1]*100).astype(np.int64)],1))
    near_=np.unique(np.concatenate(near_),axis=0); lk=near_[:,0]; ly=near_[:,1]/100.; lo=np.searchsorted(lk,k); hi=np.searchsorted(lk,k,"right"); onl=np.zeros(len(k),bool)
    for j in range(int((hi-lo).max())): a=np.nonzero(lo+j<hi)[0]; onl[a]|=np.abs(ly[lo[a]+j]-Y[a])<.45
    Al=np.arange(len(k),dtype=np.int32)
    for it in range(3):
        N=nb(Al,Y,1.9); g=np.where(N>=0,np.abs(Y[N]-Y[:,None]),0).max(1); st_=g>.3
        if it==0: n0_=int((g>.6).sum())
        fr=st_.copy()
        for _ in range(4): q=N[fr]; fr2=fr.copy(); fr2[q[q>=0]]=True; fr=fr2
        fr&=~onl&~(np.isin(k,tk)); I=np.nonzero(fr)[0].astype(np.int32); Nn=N[I]; Y=np.ascontiguousarray(Y,dtype="f8"); CL.relax(len(I),ip(I),ip(np.ascontiguousarray(Nn)),ip(Y),80); Y[I]=np.clip(Y[I],BB[I]-1.5,BB[I]+1.5)
    N=nb(Al,Y,1.9); print("0.6m/m より急な節",n0_,"→",int((np.where(N>=0,np.abs(Y[N]-Y[:,None]),0).max(1)>.6).sum()),"動かした節",len(I)); d=np.where(ring>0,Y-BB,0)
# 3cm 以上動く節のまわり 1 節だけ残す
mv=(ring>0)&(np.abs(d)>.03); a=np.unique(np.concatenate([k[mv]+e for e in [0]+D8])); ks_=(ring==0)|np.isin(k,a); k,Y,ring=k[ks_],Y[ks_],ring[ks_]; print("足した節",int((ring>0).sum()),"いちばん動く",round(float(np.abs(d).max()),2)); o=np.lexsort((Y,k)); k,Y,ring=k[o],Y[o],ring[o]; C=comp(k,Y,1.2)
# 書き出し（64m のタイル、となりの端の節も）
X=k%13000-5000; Z=k//13000-6000; tx,tz=X//64,Z//64; nodes=[]
for ax,az,s in((0,0,np.ones(len(k),bool)),(1,0,X%64==0),(0,1,Z%64==0),(1,1,(X%64==0)&(Z%64==0))): nodes.append(np.stack([(tz[s]-az)*4096+tx[s]-ax+2048,np.nonzero(s)[0]],1))
nodes=np.concatenate(nodes); nodes=nodes[np.lexsort((ring[nodes[:,1]],nodes[:,0]))]; st=np.r_[0,np.nonzero(np.diff(nodes[:,0]))[0]+1,len(nodes)]; new=[]
for a,e in zip(st[:-1],st[1:]):
    i=nodes[a:e,1]; t=int(nodes[a,0]); x0=(t%4096-2048)*64; z0=t//4096*64; u,iv,cn=np.unique(C[i],return_inverse=True,return_counts=True); lay=[]
    Q_=[i[iv==c_] for c_ in np.argsort(-cn)]
    while Q_:
        j=Q_.pop(0); q=(Z[j]-z0)*65+X[j]-x0; _,f=np.unique(q,return_index=True)
        if len(f)<len(j): g_=np.ones(len(j),bool); g_[f]=0; Q_.append(j[g_])   # 上下に重なる節は次の層へ
        j=j[f];q=q[f]
        if len(j)<4: continue
        for l in lay:   # 1 節あけて入る層へ
            g=np.pad(l[0],1); 
            if not (g[1:-1,1:-1].ravel()[q]|g[:-2,1:-1].ravel()[q]|g[2:,1:-1].ravel()[q]|g[1:-1,:-2].ravel()[q]|g[1:-1,2:].ravel()[q]).any(): l[0].ravel()[q]=True; l[1].ravel()[q]=np.round(Y[j]*100); break
        else: V=np.zeros((65,65),bool); H=np.zeros((65,65),int); V.ravel()[q]=True; H.ravel()[q]=np.round(Y[j]*100); lay.append([V,H])
    for V,H in lay:
        ii=np.where(V,np.arange(65),-1); ii=np.maximum.accumulate(ii,1); H=np.where(ii>=0,np.take_along_axis(H,np.maximum(ii,0),1),0); D=H.copy(); D[:,1:]=np.diff(H,axis=1)
        if np.abs(D).max()>32000: continue
        new.append(np.array([x0,z0,65,65,1],"<i4").tobytes()+D.astype("<i2").tobytes()+np.packbits(V.ravel()).tobytes())
open(F,"wb").write(zlib.compress(np.array([len(keep)+len(new)],"<i4").tobytes()+b"".join(keep)+b"".join(new),9)); print("層",n-len(keep),"→",len(new),"大きさ",os.path.getsize(F))
