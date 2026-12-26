"""fin7: 車線・交差点の中の線の高さを、画面の路面（路面の三角形 + data/conform.bin）・走行格子・橋の床版・今までの車線の高さから、坂が急にならないように選び直す。
橋の端の高さが取り付け道路まで延びて、車が路面から数 m 浮く・沈む所を無くす。 python3 fin7.py [--dry] （g6.pkl を書き換える）"""
import sys,json,zlib,base64,pickle,ctypes,numpy as np; from collections import defaultdict
sys.path[:0]=["/home/claude/tl/rn","/home/claude/tl"]; import tl,hy
DN="/home/claude/old_wt/data"
_V=ctypes.CDLL("/home/claude/tl/rn/vit.so"); dp=lambda a:a.ctypes.data_as(ctypes.c_void_p)
class Conf:
    def __init__(s):
        b=open(DN+"/conform.bin","rb").read()
        try: b=zlib.decompress(b,47)
        except zlib.error: pass
        n,m=np.frombuffer(b[:8],"<i4"); o=8; s.K=np.frombuffer(b[o:o+4*n],"<i4"); o+=4*n; s.LV=np.frombuffer(b[o:o+2*m],"<i2")/100; o+=2*m; s.DL=np.frombuffer(b[o:o+2*m],"<i2")/100; o+=2*m; C=np.frombuffer(b[o:o+n],np.uint8); o+=n; s.W=np.frombuffer(b[o:o+m],np.uint8)/100; s.O=np.r_[0,np.cumsum(C.astype(np.int64))].astype(np.int64)
    def adj(s,x,y,z):
        k=((np.floor(z)+16384)*32768+np.floor(x)+16384).astype(np.int64); i=np.clip(np.searchsorted(s.K,k),0,len(s.K)-1); hit=s.K[i]==k; out=y.copy(); bd=np.full(len(x),1e9); B=np.full(len(x),-1)
        for r in range(3):
            e=s.O[i]+r; ok=hit&(e<s.O[i+1]); e=np.minimum(e,len(s.LV)-1); lv=s.LV[e]; ok&=~((y<lv-3.2)|(y>lv+1.5)); d=np.abs(y-lv); ok&=d<bd; bd=np.where(ok,d,bd); B=np.where(ok,e,B)
        g=B>=0; lv,dl,w=s.LV[B],s.DL[B],s.W[B]; f=np.clip((np.abs(y-lv)-.15)/.2,0,1); return np.where(g,y+w*((1-f)*dl+f*(lv+dl-y)),y)
def grid():
    sc=json.load(open(DN+'/scene.json')); s=sc['drive'];sg=sc['ground']; rd=lambda f: np.frombuffer(zlib.decompress(base64.b64decode(open(DN+'/'+f).read().strip())),np.uint8)
    g=rd('geo_ground.txt'); N=sg['nx']*sg['nz']; e=(g[:N].astype(np.uint16)|(g[N:2*N].astype(np.uint16)<<8)).view(np.int16).reshape(sg['nz'],sg['nx']); gH=np.cumsum(np.cumsum(e.astype(np.int64),0),1).astype(np.int16).astype(np.int64)
    raw=rd('geo_drive.txt'); n=s['nx']*s['nz']; dl=(raw[:n].astype(np.uint16)|(raw[n:2*n].astype(np.uint16)<<8)).view(np.int16).reshape(s['nz'],s['nx']).astype(np.int64)
    f=2*np.arange(s['nx'])+1; i0=np.minimum(f>>2,sg['nx']-2); a=np.minimum(f-4*i0,4); f=2*np.arange(s['nz'])+1; j0=np.minimum(f>>2,sg['nz']-2); b=np.minimum(f-4*j0,4)[:,None]
    P=(gH[j0][:,i0]*(4-a)+gH[j0][:,i0+1]*a)*(4-b)+(gH[j0+1][:,i0]*(4-a)+gH[j0+1][:,i0+1]*a)*b; H=(dl+np.floor_divide(P+8,16)-12)/100.; K=raw[2*n:3*n].reshape(s['nz'],s['nx'])
    def hk(x,z): i=np.clip(((x-s['x0'])/s['step']).astype(int),0,s['nx']-1); j=np.clip(((z-s['z0'])/s['step']).astype(int),0,s['nz']-1); return H[j,i],K[j,i]
    return hk
def tang(p):
    g=np.gradient(p,axis=0) if len(p)>1 else np.ones((1,2)); return g/(np.hypot(*g.T)[:,None]+1e-9)
class Src:
    def __init__(s):
        s.C=Conf(); s.g=grid(); O=tl.load(); Q=np.concatenate([l["p"] for l in O["lanes"]+O["conns"]]); T=np.concatenate([tang(l["p"][:,[0,2]]) for l in O["lanes"]+O["conns"]])
        # 1m おきに
        o=[];t=[]
        for l in O["lanes"]+O["conns"]:
            p=l["p"]; S=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; q=np.linspace(0,S[-1],max(2,int(S[-1])+1)); P=np.stack([np.interp(q,S,p[:,c]) for c in range(3)],1); o.append(P); t.append(tang(P[:,[0,2]]))
        s.O=np.concatenate(o); s.T=np.concatenate(t); h,k=s.g(s.O[:,0],s.O[:,2]); s.Og=np.abs(s.O[:,1]-h)<.35
        c=(np.floor(s.O[:,0]/3)+4000).astype(np.int64)*10000+(np.floor(s.O[:,2]/3)+4000).astype(np.int64); s.o=np.argsort(c,kind="stable"); s.c=c[s.o]
        BK=json.load(open(DN+"/bridges.json"))["b"]; P=[]
        for q in BK:
            p=np.array(q["p"],float).reshape(-1,3); P.append(np.c_[p,tang(p[:,[0,2]]),np.array(q["wl"])/100,np.array(q["wr"])/100])
        s.B=np.concatenate(P); b=(np.floor(s.B[:,0]/6)+3000).astype(np.int64)*10000+(np.floor(s.B[:,2]/6)+3000).astype(np.int64); s.bo=np.argsort(b,kind="stable"); s.bc=b[s.bo]
    def old(s,x,z,tx,tz,r=2.6):
        """同じ向き・横 r 以内の、今までの車線の高さ（低い段と高い段の 2 つまで）"""
        lo=np.full(len(x),np.nan);hi=lo.copy(); dl=np.full(len(x),9.);dh=dl.copy()
        for u in(-1,0,1):
            for v in(-1,0,1):
                k=(np.floor(x/3)+4000+u).astype(np.int64)*10000+(np.floor(z/3)+4000+v).astype(np.int64); a=np.searchsorted(s.c,k); e=np.searchsorted(s.c,k,"right")
                for t in range(int((e-a).max(initial=0))):
                    m=np.nonzero(a+t<e)[0]
                    if not len(m): break
                    j=s.o[a[m]+t]; d=np.hypot(s.O[j,0]-x[m],s.O[j,2]-z[m]); ok=(d<r)&(np.abs(s.T[j,0]*tx[m]+s.T[j,1]*tz[m])>.8); m=m[ok]; j=j[ok]; d=d[ok]; y=s.O[j,1]
                    # 段ごとに一番近い物
                    new=np.isnan(lo[m]); lo[m[new]]=y[new]; dl[m[new]]=d[new]; same=~new&(np.abs(y-lo[m])<1.5); b=same&(d<dl[m]); lo[m[b]]=y[b]; dl[m[b]]=d[b]; oth=~new&~same&(d<dh[m]); hi[m[oth]]=y[oth]; dh[m[oth]]=d[oth]
        return lo,hi
    def deck(s,x,z,tx,tz):
        out=np.full(len(x),np.nan); D=np.full(len(x),9.)
        for u in(-1,0,1):
            for v in(-1,0,1):
                k=(np.floor(x/6)+3000+u).astype(np.int64)*10000+(np.floor(z/6)+3000+v).astype(np.int64); a=np.searchsorted(s.bc,k); e=np.searchsorted(s.bc,k,"right")
                for t in range(int((e-a).max(initial=0))):
                    m=np.nonzero(a+t<e)[0]
                    if not len(m): break
                    j=s.bo[a[m]+t]; B=s.B[j]; vx,vz=x[m]-B[:,0],z[m]-B[:,2]; al=np.abs(vx*B[:,3]+vz*B[:,4]); de=vx*B[:,4]-vz*B[:,3]; ok=(al<1.6)&(de<B[:,5]+.5)&(de>-B[:,6]-.5)&(np.abs(B[:,3]*tx[m]+B[:,4]*tz[m])>.8)&(al<D[m]); out[m[ok]]=B[ok,1]; D[m[ok]]=al[ok]
        return out
    def cands(s,p,t,cur):
        x,z=p[:,0],p[:,1]; M=hy.ys(x,z)[:,:6]; n=len(x)
        for c in range(M.shape[1]):
            g=~np.isnan(M[:,c]); M[g,c]=s.C.adj(x[g],M[g,c],z[g])
        h,k=s.g(x,z); lo,hi=s.old(x,z,t[:,0],t[:,1]); dk=s.deck(x,z,t[:,0],t[:,1]); C=np.c_[M,h,lo,hi,dk,cur]; nM=M.shape[1]
        U=np.full(C.shape,.25); near=lambda y:np.nanmin(np.abs(np.c_[C[:,:nM],np.full(n,1e6)]-y[:,None]),1)
        U[:,nM]=np.where((k==1)|(k==2)|(k==3),.3,.9); 
        for c,b in((nM+1,0.),(nM+2,0.),(nM+3,.1)): U[:,c]=b+np.where(np.fmin(near(C[:,c]),np.abs(C[:,c]-h))<.35,0,.35)
        U[:,nM+4]=.12+np.where(np.fmin(near(cur),np.abs(cur-h))<.35,0,1.3)
        # 路面の三角形がある所なのに、その高さに三角形が無い候補（走行格子や今までの車線だけが低い所を指す、坂の下など）は使いにくく
        hm=~np.isnan(C[:,:nM]).all(1)
        for c in range(nM,C.shape[1]): U[:,c]+=np.where(hm&~(near(C[:,c])<.45),1.0,0)
        # 今までの車線がある所で、その高さから離れた面は使いにくく
        dO=np.fmin(np.abs(C-lo[:,None]),np.abs(C-hi[:,None])); U+=np.where(np.isnan(dO),0,np.clip(dO-.3,0,1)*.5); U+=np.minimum(np.abs(C-cur[:,None]),6)*.02; sup=np.fmin(near(cur),np.where((k==1)|(k==2)|(k==3),np.abs(cur-h),9.))<.3; U+=np.where(sup[:,None],np.clip(np.abs(C-cur[:,None])-.4,0,.5)*1.2,0)   # 今の高さに路面がある所は、理由なく段を変えない
        return C,U,h,k
def tun(G,d):
    t=G.E[d>>1]['tags']; return t.get('tunnel') not in(None,'no') or str(t.get('layer','0')).startswith('-')
def pack(P):
    off=np.r_[0,np.cumsum([len(p) for p in P])].astype(np.int64); p=np.concatenate(P).astype(float); t=np.concatenate([tang(q) for q in P]); S=np.concatenate([np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))] if len(q)>1 else np.zeros(1) for q in P]); return off,p,t,S
def run(off,C,U,S,g):
    C=np.ascontiguousarray(C);U=np.ascontiguousarray(U); out=np.empty(len(S)); cost=np.empty(len(off)-1); _V.vit(ctypes.c_long(len(off)-1),dp(off),C.shape[1],dp(C),dp(U),dp(S),ctypes.c_double(g),ctypes.c_double(6.),ctypes.c_double(.6),dp(out),dp(cost)); return out,cost
def even(off,S,out,lim=4.):
    """前後 4m の重みつき平均（端はそのまま）"""
    R=[]
    for i in range(len(off)-1):
        a,b=off[i],off[i+1]; s=S[a:b]; v=out[a:b].copy()
        if b-a>=4: D=np.abs(s[:,None]-s[None]); w=np.clip(1-D/np.minimum(lim,np.minimum(s,s[-1]-s)+.01)[:,None],0,1); v=(w@v)/w.sum(1)
        R.append(v)
    return R
def chains(G):
    """車線と、まっすぐ続く線をひと続きにした列（(線の番号, 車線か) の並び）。どの車線も 1 回だけ入る"""
    nx={};pv={}
    for r,ks in enumerate((("s",),("l","r"))):   # 先に直進、残りは曲がる線
        C=sorted((j for j,c in enumerate(G.Cn) if c["k"] in ks),key=lambda j:np.hypot(*(G.Cn[j]["p"][0]-G.Cn[j]["p"][-1])))
        for j in C:
            a,b=G.Cn[j]["a"],G.Cn[j]["b"]
            if a not in nx and b not in pv and a!=b: nx[a]=j; pv[b]=j
    out=[];seen=set()
    for st in [i for i in range(len(G.L)) if i not in pv]+[i for i in range(len(G.L)) if i in pv]:
        if st in seen: continue
        ch=[];l=st
        while l not in seen:
            seen.add(l); ch.append((l,True)); j=nx.get(l)
            if j is None or G.Cn[j]["b"] in seen: break
            ch.append((j,False)); l=G.Cn[j]["b"]
        out.append(ch)
    return out
if __name__=="__main__":
    G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); L=G.L; X=[l["p"] for l in L]; Y=[np.asarray(l["y"],float) for l in L]; CX=[c["p"] for c in G.Cn]; CY=[np.asarray(c["y"],float) for c in G.Cn]
    A=pack(X); B=pack(CX); f="/tmp/f7c.npz"
    if "--use" in sys.argv: z=np.load(f); CA,UA,CB,UB=z["CA"],z["UA"],z["CB"],z["UB"]
    else:
        import warnings; warnings.simplefilter("ignore"); src=Src(); CA,UA,_,_=src.cands(A[1],A[2],np.concatenate(Y)); CB,UB,_,_=src.cands(B[1],B[2],np.concatenate(CY)); tn=[tun(G,l['d']) for l in L]; ka=np.repeat(tn,np.diff(A[0])); kb=np.repeat([tn[c['a']] and tn[c['b']] for c in G.Cn],np.diff(B[0])); UA[ka]+=1.5; UA[ka,-1]=0; UB[kb]+=1.5; UB[kb,-1]=0; print('トンネル・下の段の車線',int(sum(tn))); np.savez(f,CA=CA,UA=UA,CB=CB,UB=UB)
        if "--c" in sys.argv: print("cands",CA.shape,CB.shape); sys.exit()
    # 地図（OSM）で橋・高架の道は、描かれた面のうち上の段に乗せる
    bt=lambda d:G.E[d>>1]["tags"].get("bridge") not in(None,"no"); bl=np.array([bt(l["d"]) for l in L]); 
    for C_,U_,k_,P_ in((CA,UA,np.repeat(bl,np.diff(A[0])),A),(CB,UB,np.repeat([bl[c["a"]] and bl[c["b"]] for c in G.Cn],np.diff(B[0])),B)):
        import warnings; warnings.simplefilter("ignore"); top=np.nanmax(C_[:,:7],1)
        for i in np.unique(np.searchsorted(P_[0],np.nonzero(k_)[0],"right")-1):      # 面の抜けた短い所（26m まで）は、前後の高さで渡す
            a,b=P_[0][i],P_[0][i+1]; t=np.nan_to_num(top[a:b],nan=-50.); s_=P_[3][a:b]; D_=np.abs(s_[:,None]-s_[None]); w=min(13.,s_[-1]/2+.1); mx=np.where(D_<=w,t[None],-99).max(1); mn=np.where(D_<=w,mx[None],99).min(1)
            f=(mn>t+.8)&(mn>-40); top[a:b]=np.where(f,mn,top[a:b]); C_[a:b,-1]=np.where(f,mn,C_[a:b,-1]); U_[a:b,-1]=np.where(f,.25,U_[a:b,-1])
        lo_=C_<top[:,None]-1.2; hi_=np.abs(C_-top[:,None])<.5; U_+=np.where(k_[:,None]&lo_,1.0,0); U_[:]=np.where(k_[:,None]&hi_,np.minimum(U_,.3),U_)
    print("橋・高架の車線",int(bl.sum()))
    H=chains(G); I=[];off=[0];S=[]; own=[]
    for ch in H:
        s0=0
        for i,isl in ch:
            o,_,_,s_=(A if isl else B); a,b=o[i],o[i+1]; I.append(np.arange(a,b)+(0 if isl else len(CA))); S.append(s_[a:b]+s0); s0=S[-1][-1]+.05; own.append((i,isl,b-a))
        off.append(off[-1]+sum((A if q else B)[0][i+1]-(A if q else B)[0][i] for i,q in ch))
    I=np.concatenate(I); S=np.concatenate(S); CC=np.r_[CA,CB][I]; UU=np.r_[UA,UB][I]; off=np.array(off,np.int64); print("列",len(H),"長い",max(len(h) for h in H))
    # 車線の端: ほかの線でつながる相手の端と、坂で届かない高さを選ばないよう、相手の今の高さを見て何度か解き直す
    ps=np.zeros(len(L),np.int64);pe=ps.copy(); a=0
    for i,isl,n in own:
        if isl: ps[i],pe[i]=a,a+n-1
        a+=n
    ca=np.array([c["a"] for c in G.Cn]);cb=np.array([c["b"] for c in G.Cn]); D=np.array([B[3][B[0][k+1]-1] for k in range(len(G.Cn))]); ie,is_=pe[ca],ps[cb]; K=CC.shape[1]
    # 同じ区間でとなり合う車線（と、すぐわきの反対向き）は同じ段: 点ごとに、となりの一番近い点
    from collections import defaultdict as dd; Gd=dd(list); me_=[];ot_=[];wt_=[]
    for i,l in enumerate(L): Gd[l["d"]].append(i)
    def link(i,j,mx,w):
        p,q=X[i],X[j]; D2=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]); 
        # 点の間隔が広い所は、となりの線分への近さで見る
        k=D2.argmin(1); m=D2[np.arange(len(p)),k]; ok=m<mx+4; t=tang(p); v=q[k]-p; lat=np.abs(v[:,0]*t[:,1]-v[:,1]*t[:,0]); lon=np.abs((v*t).sum(1)); ok&=(lat<mx)&(lon<10); g=np.nonzero(ok)[0]; me_.append(ps[i]+g); ot_.append(ps[j]+k[g]); wt_.append(np.full(len(g),w))
    for d,v in Gd.items():
        v.sort(key=lambda i:L[i]["k"])
        for a_,b_ in zip(v,v[1:]): link(a_,b_,4.6,1.); link(b_,a_,4.6,1.)
        if d&1 and Gd.get(d^1): o=min(Gd[d^1],key=lambda i:L[i]["k"]); link(v[0],o,4.3,.5); link(o,v[0],4.3,.5)
    me_=np.concatenate(me_);ot_=np.concatenate(ot_);wt_=np.concatenate(wt_); print("となりと比べる点",len(me_))
    rn_=np.random.RandomState(1); cid=np.repeat(np.arange(len(off)-1),np.diff(off)); old_=None
    for it in range(16):
        V=UU.copy()
        if it:
            pen=np.clip(np.abs(CC[me_]-out[ot_][:,None])-.25,0,1.5)*(wt_*min(1.6,.25*it))[:,None]; np.add.at(V,me_,np.nan_to_num(pen,nan=0.))
            for me,ot in((ie,is_),(is_,ie)):
                w=(.5 if it<3 else 1.)*3.; pen=np.clip(np.abs(CC[me]-out[ot][:,None])-.12*D[:,None]-.1,0,3)*w; pen=np.nan_to_num(pen,nan=0.); np.add.at(V,me,pen)
        out,cost=run(off,CC,V,S,.10)
        if it>1 and it<15: hm=rn_.rand(len(off)-1)<.5; out=np.where(hm[cid],out,old_)
        old_=out.copy(); st=np.abs(out[ie]-out[is_])-.16*D; print("  回",it,"届かないつなぎ",int((st>.3).sum()),"となりと 0.6m 超ちがう点",int((np.abs(out[me_]-out[ot_])>.6).sum()))
    N=[out[ps[i]:pe[i]+1].copy() for i in range(len(L))]
    E=even(np.array(off,np.int64),S,out) if False else None
    N=even(A[0],A[3],np.concatenate(N))
    e0=np.array([N[c["a"]][-1] for c in G.Cn]); e1=np.array([N[c["b"]][0] for c in G.Cn]); a,b=B[0][:-1],B[0][1:]-1; CB[a]=np.nan; CB[b]=np.nan; CB[a,0]=e0; CB[b,0]=e1; UB[a]=0; UB[b]=0
    M,_=run(B[0],CB,UB,B[3],.12); M=even(B[0],B[3],M)
    # 坂の上限 32% を、車線とつなぎの全体で守る（段の違う面がつながっている所は、上下をならして渡す）
    cut=np.abs(np.array([N[c["a"]][-1]-N[c["b"]][0] for c in G.Cn]))>.3*D+.3; outn=np.bincount(ca,minlength=len(L)); keep_=np.bincount(ca[~cut],minlength=len(L)); innn=np.bincount(cb,minlength=len(L)); keepi=np.bincount(cb[~cut],minlength=len(L))
    print("段がつながらないので AI の車を通さないつなぎ",int(cut.sum()),"出口が無くなる車線",int(((outn>0)&(keep_==0)).sum()),"入口が無くなる車線",int(((innn>0)&(keepi==0)).sum()))
    n0=len(L); oo=np.r_[A[0],A[0][-1]+B[0][1:]].astype(np.int64); nc=len(ca); fr=2*n0+np.arange(nc); na_=np.r_[np.arange(n0)*2,np.where(cut,fr,ca*2+1)].astype(np.int64); nb_=np.r_[np.arange(n0)*2+1,np.where(cut,fr+nc,cb*2)].astype(np.int64); y=np.concatenate(N+M); SS=np.r_[A[3],B[3]]; q=np.empty(len(y))
    _V.lip(ctypes.c_long(len(oo)-1),dp(oo),dp(na_),dp(nb_),ctypes.c_long(2*n0+2*nc),dp(SS),dp(y),ctypes.c_double(.32),dp(q)); print("坂をならした点",int((np.abs(q-y)>.05).sum()),"最大",round(float(np.abs(q-y).max()),1)); N=[q[oo[i]:oo[i+1]].copy() for i in range(n0)]; M=[q[oo[i]:oo[i+1]].copy() for i in range(n0,len(oo)-1)]
    def rep(nm,A,B,X_): print(nm,"0.5m 超動かした m",round(sum(float(np.hypot(*np.diff(p,axis=0).T)[np.abs(a[1:]-b[1:])>.5].sum()) for p,a,b in zip(X_,A,B) if len(p)>1)))
    rep("車線",Y,N,X); rep("交差点",CY,M,CX)
    for nm,X_,Z,Z0 in(("車線",X,N,Y),("交差点",CX,M,CY)):
        for w,Q in(("前",Z0),("後",Z)):
            st=[]
            for i,(p,y) in enumerate(zip(X_,Q)):
                if len(p)<2: continue
                ds=np.maximum(np.hypot(*np.diff(p,axis=0).T),.05); q=np.abs(np.diff(y))/ds; k=np.argmax(q*(np.abs(np.diff(y))>.15))
                if q[k]>.16 and abs(y[k+1]-y[k])>.15: st.append((round(float(q[k]),2),i,[round(float(v)) for v in p[k]]))
            st.sort(reverse=True); print(nm,w,"16% 超の坂",len(st),"50% 超",sum(a[0]>.5 for a in st),st[:14])
    pickle.dump((N,M),open("/tmp/f7.pkl","wb")); np.save("/tmp/f7cut.npy",cut)
    if "--dry" not in sys.argv:
        for l,y in zip(L,N): l["y"]=y
        for c,y,q in zip(G.Cn,M,cut):
            c["y"]=y; c.pop("lvcut",None)
            if q: c["lvcut"]=1
        pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); print("saved7")
