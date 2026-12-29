# 0) 共通
HK=False      # HB は高さのならし方だけに使う（面・歩道の扱いは、どこでも同じ）
o6=(np.arange(6)+.5)/6; u6,w6=[a_.ravel() for a_ in np.meshgrid(o6,o6)]
triA=lambda c:np.abs(np.cross(V[c][:,1]-V[c][:,0],V[c][:,2]-V[c][:,0])[:,1])/2
def bigwalk(lo,hi,AREA=15.):
    """つながった広さが AREA 以上の歩道の三角形（番号の集まり）"""
    import ctypes; lb=ctypes.CDLL("/tmp/w/cc8.so"); lo=np.floor(lo).astype(int)-14; sz=(np.ceil(hi).astype(int)+14-lo)*2; c1=np.nonzero((S.k==1)&(mx[:,0]>lo[0])&(mn[:,0]<lo[0]+sz[0]/2)&(mx[:,1]>lo[1])&(mn[:,1]<lo[1]+sz[1]/2))[0]
    if not len(c1): return c1
    a,b=np.meshgrid(np.arange(13),np.arange(13)); q=a+b<=12; w=np.stack([a[q],b[q],12-a[q]-b[q]],1)/12; P=np.einsum("ij,njk->nik",w,V[c1][:,:,[0,2]].astype(float)); G_=np.floor((P-lo)*2).astype(int); G_[...,0]=np.clip(G_[...,0],0,sz[0]-1); G_[...,1]=np.clip(G_[...,1],0,sz[1]-1); I_=np.zeros((sz[1],sz[0]),np.uint8); I_[G_[...,1],G_[...,0]]=1; I_=np.ascontiguousarray(I_); Lb=np.zeros(I_.shape,np.int32); lb.cc8(I_.ctypes.data_as(ctypes.c_void_p),Lb.ctypes.data_as(ctypes.c_void_p),int(I_.shape[0]),int(I_.shape[1])); l1=Lb[G_[...,1],G_[...,0]].max(1); la=np.maximum(np.bincount(Lb.ravel())*.25,np.bincount(l1,triA(c1),Lb.max()+1)); return c1[la[l1]>=AREA]
LPc=[]
for l_ in LL:
    p=l_["p"]; d_=np.r_[0,np.cumsum(np.hypot(np.diff(p[:,0]),np.diff(p[:,2])))]; t_=np.arange(0,d_[-1]+.4,.5); LPc.append(np.stack([np.interp(t_,d_,p[:,k]) for k in range(3)],1))
LPc=np.vstack(LPc); LCg={}
for i,(a,b) in enumerate(zip(np.floor(LPc[:,0]/3).astype(int).tolist(),np.floor(LPc[:,2]/3).astype(int).tolist())): LCg.setdefault((a,b),[]).append(i)
def latd(x,z_,y):
    L_=[k for u_ in(-1,0,1) for v_ in(-1,0,1) for k in LCg.get((int(x//3)+u_,int(z_//3)+v_),())]
    if not L_: return 9.
    q_=LPc[L_]; q_=q_[np.abs(q_[:,1]-y)<1.2]; return float(np.hypot(q_[:,0]-x,q_[:,2]-z_).min()) if len(q_) else 9.
# 0) 終わり
# repave.py が、破れのかたまりごとに exec で読む本体。1) 範囲 2) 高さ
# 1m 升（高さの段ごと）
K=K0//2; o=np.lexsort((H0,K[:,1],K[:,0])); K,H,d,bd=K[o],H0[o],d0[o],bad[o]; nw=np.r_[True,(np.diff(K,axis=0)!=0).any(1)|(np.diff(H)>1.2)]; g=np.cumsum(nw)-1; cnt=np.bincount(g); C=K[nw]; Y=np.bincount(g,H)/cnt; B=np.bincount(g,bd>0); full=cnt>=3
n=len(C); key=lambda a,b:(a+20000).astype(np.int64)*100000+(b+20000); kc=key(C[:,0],C[:,1]); so=np.argsort(kc,kind="stable"); ks=kc[so]
def nbr(dx,dz,Yq=None,tol=.8,idx=None):
    """升 → となりの升の番号（高さが近い段。無ければ -1）"""
    k=key(C[:,0]+dx,C[:,1]+dz); best=np.full(n,-1); bh=np.full(n,tol); i=np.searchsorted(ks,k)
    for t in range(4):
        j=np.minimum(i+t,n-1); r=so[j]; ok=(ks[j]==k)&(np.abs(Y[r]-Y)<bh); best[ok]=r[ok]; bh[ok]=np.abs(Y[r]-Y)[ok]
    return best
N8={(a,b):nbr(a,b) for a in(-1,0,1) for b in(-1,0,1) if a or b}
# 破れの多い 12m 升 → 升に印、3m 広げる
G=np.c_[C//12,np.round(Y/3).astype(int)]; u,inv=np.unique(G,axis=0,return_inverse=True); s=np.bincount(inv.ravel(),B)*.25; seed=(B>0)&(s[inv.ravel()]>=MIN)&np.isin((C[:,0]//12+5000)*20000+C[:,1]//12+5000,SEEDS); R=seed.copy()
for it in range(3):
    t=R.copy()
    for v in N8.values(): q=v>=0; t[q]|=R[v[q]]
    R=t
# 小さな飛び地・切れ込みをなめらかに（まわり 8 升のうち 5 升以上が R なら入れる）
for it in range(3):
    c=sum(np.where(v>=0,R[v],False).astype(int) for v in N8.values()); R|=c>=5
print("張り直す面",int(R.sum()),"m2"); ids=np.nonzero(R)[0]
if len(ids) and not HK:
    BW_=np.zeros(len(V),bool); BW_[bigwalk(C[ids].min(0),C[ids].max(0)+1)]=1; P=np.stack([(C[ids][:,0,None]+u6).ravel(),(C[ids][:,1,None]+w6).ravel()],1); qi,ti,y=S.q(P); ok=BW_[ti]&(y-Y[ids][qi//36]>-.05)&(y-Y[ids][qi//36]<.5); c_=np.zeros(len(P)); c_[qi[ok]]=1; f_=c_.reshape(-1,36).mean(1)>=.4
    dr=[i for i,g_ in zip(ids.tolist(),f_) if g_ and latd(C[i,0]+.5,C[i,1]+.5,Y[i])>1.0]; R[dr]=False; ids=np.nonzero(R)[0]
GAP=int(os.environ.get("GAP","3")); HARD=os.environ.get("HARD")=="1"; W0=float(os.environ.get("LW","0.12")); ITN=int(os.environ.get("ITN","160"))
CR=np.c_[C[ids],Y[ids]]
def closegap(CR):
    k=key(CR[:,0].astype(int),CR[:,1].astype(int)); D={}
    for a,b,y in zip(CR[:,0].astype(int),CR[:,1].astype(int),CR[:,2]): D.setdefault((a,b),[]).append(y)
    allc={}
    for a,b,y in zip(C[:,0],C[:,1],Y): allc.setdefault((int(a),int(b)),[]).append(y)
    new={}
    for (a,b),ys in D.items():
        for y in ys:
            for dx,dz in((1,0),(0,1),(1,1),(1,-1)):
                for g_ in range(2,GAP+2):
                    e=(a+dx*g_,b+dz*g_)
                    if e in D:
                        y2=min(D[e],key=lambda t:abs(t-y))
                        if abs(y2-y)<1.6:
                            for t in range(1,g_):
                                c_=(a+dx*t,b+dz*t); yy=y+(y2-y)*t/g_
                                if min((abs(v-yy) for v in allc.get(c_,[])),default=9)<1.2: continue
                                new.setdefault(c_,[]).append(yy)
                        break
    return np.array([[a,b,np.mean(v)] for (a,b),v in new.items()]).reshape(-1,3)
if HB: GAP=8
NG=closegap(CR) if GAP else np.zeros((0,3)); 
if len(NG) and not HK:      # 中央分離帯・歩道がちゃんとある所は埋めない
    o_=(np.arange(3)+.5)/3; ux,uz=[a_.ravel() for a_ in np.meshgrid(o_,o_)]; P=np.stack([(NG[:,0,None]+ux).ravel(),(NG[:,1,None]+uz).ravel()],1); qi,ti,y=S.q(P); ok=np.isin(S.k[ti],(1,2))&(np.abs(y-NG[qi//9,2]-.15)<.35); c_=np.zeros(len(P)); c_[qi[ok]]=1; NG=NG[c_.reshape(-1,9).mean(1)<.4]

# 節点: 升 (i,j) の 4 つの角。段は升のつながりで決める（同じ角でも高さが 0.8m 離れれば別の節点）
ang=[(0,0),(1,0),(1,1),(0,1)]; RC_=np.vstack([CR,NG]); isg=np.r_[np.zeros(len(CR),bool),np.ones(len(NG),bool)]; print('すき間の升',len(NG));  A=np.vstack([np.c_[RC_[:,0]+a,RC_[:,1]+b,RC_[:,2]] for a,b in ang]); o=np.lexsort((A[:,2],A[:,1],A[:,0])); A1=A[o]; nw=np.r_[True,(np.diff(A1[:,:2],axis=0)!=0).any(1)|(np.diff(A1[:,2])>.8)]; g=np.cumsum(nw)-1; nid=np.empty(len(A),int); nid[o]=g; m=g[-1]+1; NX=A1[nw][:,:2]; T0=np.bincount(g,A1[:,2])/np.bincount(g); Q=nid.reshape(4,-1).T
lw=np.zeros(m); np.add.at(lw,Q[~isg].ravel(),1); LWT=(.03 if HB else W0)*np.minimum(lw,1); ITN=400 if HB else ITN
# 外の路面と接する節点: R でない側の 0.35m 先の面の高さ
inR=np.zeros(m,int); np.add.at(inR,Q.ravel(),1); fixd=np.zeros(m,bool); fy=T0.copy(); bn=np.nonzero(inR<4)[0]; acc=np.zeros(m); ac=np.zeros(m)
keyR=set((int(a)*4000000+int(b)*100+int(round(y/3))) for a,b,y in zip(RC_[:,0]+20000,RC_[:,1]+20000,RC_[:,2]+300))
for dx,dz in((.35,.35),(-.35,.35),(.35,-.35),(-.35,-.35)):
    P=NX[bn]+[dx,dz]; qi,ti,y=S.q(P); e=y-T0[bn][qi]; ok=(M[ti]==0)&(np.abs(e)<.3)
    ci=np.floor(P).astype(int); 
    out=np.array([not any((int(a)+20000)*4000000+(int(b)+20000)*100+int(round((h+300)/3))+t in keyR for t in(-1,0,1)) for (a,b),h in zip(ci,T0[bn])])
    ok&=out[qi]; tp=np.full(len(bn),-9e9); np.maximum.at(tp,qi[ok],y[ok]); g_=tp>-1e8; acc[bn[g_]]+=tp[g_]; ac[bn[g_]]+=1
fixd=ac>0; fy[fixd]=acc[fixd]/ac[fixd]; print("節点",m,"外の路面と合わせる",int(fixd.sum()))
LB=np.full(m,-9e9); Pn=NX.astype(float)
for dx,dz in((.02,.02),(.5,0),(-.5,0),(0,.5),(0,-.5)):
    qi,ti,y=S.q(Pn+[dx,dz]); e=y-T0[qi]; ok=np.isin(S.k[ti],(2,3))&(np.abs(e)<.6)&(S.up[ti]>.8); np.maximum.at(LB,qi[ok],y[ok]+.012)
fixd&=~(LB>fy); 
# なめらかに: 車線の高さへの重み .15、となりとの差（2 階）を抑える
kk={}; EA=np.vstack([np.c_[Q[:,a],Q[:,b]] for a,b in((0,1),(1,2),(2,3),(3,0))]); EA=np.unique(np.sort(EA,1),axis=0); deg=np.bincount(EA.ravel(),minlength=m).astype(float)
F=np.where(fixd,fy,T0); 
def avg(v): r=np.zeros(m); np.add.at(r,EA[:,0],v[EA[:,1]]); np.add.at(r,EA[:,1],v[EA[:,0]]); return r/np.maximum(deg,1)
def avg(v): return (np.bincount(EA[:,0],v[EA[:,1]],m)+np.bincount(EA[:,1],v[EA[:,0]],m))/np.maximum(deg,1)
for it in range(ITN): F=np.where(fixd,fy,np.maximum((avg(F)+T0*LWT)/(1+LWT),LB))
df=F-T0; sl=np.abs(F[EA[:,0]]-F[EA[:,1]]); print("車線の高さとの差 cm",np.percentile(np.abs(df)*100,[50,90,99,100]).round(1),"節点間の坂 %",np.percentile(sl*100,[50,90,99,100]).round(1))

P=np.stack([(RC_[:,0,None]+u6).ravel(),(RC_[:,1,None]+w6).ravel()],1); f=((F[Q][:,0,None]*(1-u6)+F[Q][:,1,None]*u6)*(1-w6)+(F[Q][:,3,None]*(1-u6)+F[Q][:,2,None]*u6)*w6).ravel(); qi,ti,y=S.q(P); ok=(M[ti]<=3)&(np.abs(y-f[qi])<.8); COV0=np.zeros(len(P),bool); COV0[qi[ok]]=1; COV0=COV0.reshape(-1,36)
if HB:      # 荒れた交差点: まわり 8 升が全部 R の升は、前に面が無くてもふさぐ
    ks_=set(zip(RC_[:,0].astype(int).tolist(),RC_[:,1].astype(int).tolist())); in_=np.array([all((a+u,b+v) in ks_ for u in(-1,0,1) for v in(-1,0,1)) for a,b in RC_[:,:2].astype(int).tolist()]); COV0[in_]=1; COV0[(COV0.mean(1)>.5)]=1
# 3) 切り取り 4) 四角にまとめる
# repave.py の続き（exec で読む）: 3) 切り取り 4) 四角にまとめる
RCi=RC_[:,:2].astype(int); ry=F[Q]; cen=ry.mean(1)
rk=key(RCi[:,0],RCi[:,1]); ro=np.argsort(rk,kind="stable"); rks=rk[ro]
def field(P,y0,tol=1.0):
    """点 (x,z) の、y0 に近い段の F（R の外は nan）"""
    c=np.floor(P).astype(int); k=key(c[:,0],c[:,1]); i=np.searchsorted(rks,k); best=np.full(len(P),np.nan); bd=np.full(len(P),tol); u=P-c
    for t in range(4):
        j=np.minimum(i+t,len(rks)-1); r=ro[j]; ok=rks[j]==k; a=ry[r]; f=(a[:,0]*(1-u[:,0])+a[:,1]*u[:,0])*(1-u[:,1])+(a[:,3]*(1-u[:,0])+a[:,2]*u[:,0])*u[:,1]; g_=ok&(np.abs(f-y0)<bd); best[g_]=f[g_]; bd[g_]=np.abs(f-y0)[g_]
    return best
b0=RCi.min(0); b1=RCi.max(0)+1; idx={}
for i,(a,b) in enumerate(RCi.tolist()): idx.setdefault((a,b),[]).append(i)
# となりに面の無い端の升: 近い車線の真ん中から EDGE m の線で切る（ぎざぎざの縁にしない）
EDGE=float(os.environ.get("EDGE","1.95")); LP=[]
for l_ in LL:
    p=l_["p"]
    if l_.get("na") or not((p[:,0].max()>b0[0]-5)&(p[:,0].min()<b1[0]+5)&(p[:,2].max()>b0[1]-5)&(p[:,2].min()<b1[1]+5)): continue
    d_=np.r_[0,np.cumsum(np.hypot(np.diff(p[:,0]),np.diff(p[:,2])))]
    if d_[-1]<.5: continue
    t_=np.arange(0,d_[-1],.5); q_=np.stack([np.interp(t_,d_,p[:,k]) for k in range(3)],1); g1=np.gradient(q_[:,0]) if len(q_)>1 else np.ones(1); g2=np.gradient(q_[:,2]) if len(q_)>1 else np.zeros(1); hh=np.hypot(g1,g2)+1e-9; LP.append(np.c_[q_,g1/hh,g2/hh])
LP=np.vstack(LP) if LP else np.zeros((0,5)); LG={}
for i,(a,b) in enumerate(zip(np.floor(LP[:,0]/4).astype(int).tolist(),np.floor(LP[:,2]/4).astype(int).tolist())): LG.setdefault((a,b),[]).append(i)
ecell={}; 
for i,(a,b) in enumerate(RCi.tolist()):
    if isg[i]: continue
    fr=[(dx,dz) for dx,dz in((1,0),(-1,0),(0,1),(0,-1)) if not any(abs(cen[j]-cen[i])<1 for j in idx.get((a+dx,b+dz),()))]
    if fr: ecell[i]=fr
ei=np.array(sorted(ecell),int); ex_=RCi[ei]+.5; pr=[];pi=[]
for n_,i in enumerate(ei):
    for dx,dz in ecell[i]: pr.append([RCi[i][0]+.5+dx*.75,RCi[i][1]+.5+dz*.75]); pi.append(n_)
pr=np.array(pr).reshape(-1,2); pi=np.array(pi,int); has=np.zeros(len(pr),bool)
if len(pr):
    qi,ti,y=S.q(pr); ok=(M[ti]==0)&(np.abs(y-cen[ei[pi[qi]]])<.6); has[qi[ok]]=True
void=np.zeros(len(ei),bool); void[pi[~has]]=True; cutc={}; cutf={}; cutp={}
def cutcell_(i,sd,o_):
    a,b=RCi[i]; f_=lambda x_,z_: EDGE-sd*((x_-o_[0])*-o_[4]+(z_-o_[2])*o_[3]); P4=[np.array([a+u_,ry[i][k],b+v_]) for k,(u_,v_) in enumerate(ang)]; v4=[f_(p[0],p[2]) for p in P4]
    if min(v4)>=0: return
    O_=[]; pq=[0.,0.]
    for k in range(4):
        A_,B_,da,db=P4[k-1],P4[k],v4[k-1],v4[k]
        if (da>=0)!=(db>=0): O_.append(A_+(B_-A_)*da/(da-db)); pq[0 if da<0 else 1]=(k-1)%4+da/(da-db)
        if db>=0: O_.append(B_)
    cutc[i]=O_; cutf[i]=(sd,o_); cutp[i]=pq
if SWEEP:
    cutc={}; cutf={}; cutp={}
    for i in np.nonzero(CUT0)[0].tolist(): cutcell_(i,CP0[i,0],CP0[i,1:])
else:
  for n_,i in enumerate(ei.tolist()):
    if not void[n_]: continue
    a,b=RCi[i]; L_=[k for u_ in(-1,0,1) for v_ in(-1,0,1) for k in LG.get((a//4+u_,b//4+v_),())]
    if not L_: continue
    q_=LP[L_]; d_=np.hypot(q_[:,0]-a-.5,q_[:,2]-b-.5)+np.abs(q_[:,1]-cen[i])*2; o_=q_[d_.argmin()]; cutcell_(i,float(np.sign((a+.5-o_[0])*-o_[4]+(b+.5-o_[2])*o_[3]) or 1),o_)
CPA=np.zeros((len(RCi),6))
for i,(sd,o_) in cutf.items(): CPA[i]=np.r_[sd,o_]
print("端を斜めに切る升",len(cutc))
b0=RCi.min(0); b1=RCi.max(0)+1
cand=np.nonzero((M<=3)&~np.isin(S.k,(2,3))&(~NOK if len(NOK)>1 else True)&(mx[:,0]>b0[0])&(mn[:,0]<b1[0])&(mx[:,1]>b0[1])&(mn[:,1]<b1[1]))[0]
occ=np.zeros((b1[0]-b0[0]+2,b1[1]-b0[1]+2),np.int32); occ[RCi[:,0]-b0[0]+1,RCi[:,1]-b0[1]+1]=1; ig=np.pad(occ.cumsum(0).cumsum(1),((1,0),(1,0)))
l=np.clip(np.floor(mn[cand]).astype(int)-b0+1,0,np.array(occ.shape)); h_=np.clip(np.floor(mx[cand]).astype(int)-b0+2,0,np.array(occ.shape)); cand=cand[(ig[h_[:,0],h_[:,1]]-ig[l[:,0],h_[:,1]]-ig[h_[:,0],l[:,1]]+ig[l[:,0],l[:,1]])>0]
UPT=float(os.environ.get("UPT","0.9"))
# 三角形の中の点（大きさに合わせて 6〜45 点/辺）
kill=[];clip=[]; ex=np.ptp(V[cand][...,[0,2]],1).max(1); steep=S.up[cand]<.35
for lo,hi,nn in((0,1.5,4),(1.5,4,8),(4,10,20),(10,30,50),(30,1e9,110)):
    c_=cand[(ex>=lo)&(ex<hi)]
    if not len(c_): continue
    a,b=np.meshgrid(np.arange(nn+1),np.arange(nn+1)); q=a+b<=nn; w=np.stack([a[q],b[q],nn-a[q]-b[q]],1)/nn; w=w*.98+.02/3
    for i in range(0,len(c_),max(1,int(2e6/len(w)))):
        cc=c_[i:i+max(1,int(2e6/len(w)))]; P=np.einsum("ij,njk->nik",w,V[cc]).reshape(-1,3); f=field(P[:,[0,2]],P[:,1],UPT); ins=np.isfinite(f).reshape(len(cc),-1); ab=((P[:,1]>f+np.repeat(OVER[S.k[cc]],len(w)))&np.isfinite(f)).reshape(len(cc),-1); al=ins.mean(1); hit_=ab.any(1)
        kill+=cc[hit_&(al>.97)].tolist(); clip+=cc[hit_&(al<=.97)].tolist()
if not HK:
    bw=set(bigwalk(b0,b1).tolist()); ok1=lambda t: S.k[t]!=1 or t not in bw or latd(*V[t].mean(0)[[0,2]].astype(float),float(V[t].mean(0)[1]))<1.2; kill=[t for t in kill if ok1(t)]; clip=[t for t in clip if ok1(t)]
print("消す三角形",len(kill),"切る三角形",len(clip),"種類",np.bincount(M[kill],minlength=4),np.bincount(M[clip],minlength=4),"元",np.unique(S.k[kill+clip],return_counts=True))
def cliprow(p,ax,v,ge):
    o=[]
    for i in range(len(p)):
        a,b=p[i-1],p[i]; da=(a[ax]-v)*(1 if ge else -1); db=(b[ax]-v)*(1 if ge else -1)
        if (da>=0)!=(db>=0): t=da/(da-db); o.append(a+(b-a)*t)
        if db>=0: o.append(b)
    return o
if SWEEP:      # R のそばに残った、歩道の小さな切れ端（つながった広さが SHARD m2 未満）は消す
    import ctypes; lb=ctypes.CDLL("/tmp/w/cc8.so"); SHARD=float(os.environ.get("SHARD","4")); lo_=b0-8; sz_=(b1-b0+16)*2; I_=np.zeros((sz_[1],sz_[0]),np.uint8); ks1=set(kill); c1=np.nonzero((S.k==1)&(mx[:,0]>lo_[0]+2)&(mn[:,0]<b1[0]+6)&(mx[:,1]>lo_[1]+2)&(mn[:,1]<b1[1]+6))[0]; c1=np.array([t for t in c1.tolist() if t not in ks1],int)
    if len(c1):
        a,b=np.meshgrid(np.arange(13),np.arange(13)); q=a+b<=12; w=np.stack([a[q],b[q],12-a[q]-b[q]],1)/12; P=np.einsum("ij,njk->nik",w,V[c1][:,:,[0,2]].astype(float)); G_=np.floor((P-lo_)*2).astype(int); G_[...,0]=np.clip(G_[...,0],0,sz_[0]-1); G_[...,1]=np.clip(G_[...,1],0,sz_[1]-1); I_[G_[...,1],G_[...,0]]=1; Lb=np.zeros(I_.shape,np.int32); I_=np.ascontiguousarray(I_); lb.cc8(I_.ctypes.data_as(ctypes.c_void_p),Lb.ctypes.data_as(ctypes.c_void_p),int(I_.shape[0]),int(I_.shape[1])); la=np.bincount(Lb.ravel())*.25
        Rm=np.zeros(I_.shape,bool)
        for a_ in(0,1):
            for b_ in(0,1): Rm[(RCi[:,1]-lo_[1])*2+a_,(RCi[:,0]-lo_[0])*2+b_]=1
        for _ in range(3): Rm[1:]|=Rm[:-1].copy(); Rm[:-1]|=Rm[1:].copy(); Rm[:,1:]|=Rm[:,:-1].copy(); Rm[:,:-1]|=Rm[:,1:].copy()
        nr=np.zeros(len(la),bool); nr[np.unique(Lb[Rm])]=True; l1=Lb[G_[...,1],G_[...,0]].max(1); la=np.maximum(la,np.bincount(l1,triA(c1),len(la))); sh=c1[(la[l1]<SHARD)&nr[l1]]; kill+=sh.tolist(); ss=set(sh.tolist()); clip=[t for t in clip if t not in ss]; kill=sorted(set(kill)); print("歩道の小さな切れ端",len(sh))
cutcell={}
for i in cutf: cutcell.setdefault((int(RCi[i][0]),int(RCi[i][1])),[]).append(i)
def touches(t):
    l_=np.floor(mn[t]).astype(int); h_=np.floor(mx[t]).astype(int); return any((a,b) in cutcell for a in range(l_[0],h_[0]+1) for b in range(l_[1],h_[1]+1))
mv_=[t for t in kill if touches(t)]; clip+=mv_; mv_=set(mv_); kill=[t for t in kill if t not in mv_]; print("切り口にかかる",len(mv_))
def clipf(pl,f):
    o=[]
    for k in range(len(pl)):
        A_,B_=pl[k-1],pl[k]; da,db=f(A_),f(B_)
        if (da>=0)!=(db>=0): o.append(A_+(B_-A_)*da/(da-db))
        if db>=0: o.append(B_)
    return o
occd={}
for i,(a,b) in enumerate(RCi.tolist()): occd.setdefault((a,b),[]).append(cen[i])
rest=[];rm=[];ro_=[]
for t in clip:
    T3=[V[t][i] for i in range(3)]; zs=[p[2] for p in T3]; pend=[]
    for r in range(int(np.floor(min(zs))),int(np.floor(max(zs)))+1):
        pl=cliprow(cliprow(T3,2,r,True),2,r+1,False)
        if len(pl)<3: continue
        xs=[p[0] for p in pl]; ym=np.mean([p[1] for p in pl]); a0,a1=int(np.floor(min(xs))),int(np.floor(max(xs)))
        inn=[min((abs(v-ym) for v in occd.get((a,r),[])),default=9)<UPT for a in range(a0,a1+1)]; j=0
        while j<len(inn):
            if inn[j]: j+=1; continue
            e=j
            while e<len(inn) and not inn[e]: e+=1
            pend.append((r,a0+j if j else -1e9,a0+e if e<len(inn) else 1e9)); j=e
    # 同じ x の範囲が続く行はまとめる
    used=[False]*len(pend); ext=[]
    for a in range(int(np.floor(mn[t][0])),int(np.floor(mx[t][0]))+1):
        for b in range(int(np.floor(mn[t][1])),int(np.floor(mx[t][1]))+1):
            for i in cutcell.get((a,b),()):
                sd,o_=cutf[i]; pl=cliprow(cliprow(cliprow(cliprow(T3,2,b,True),2,b+1,False) or [],0,a,True) or [],0,a+1,False)
                if len(pl)>2: pl=clipf(pl,lambda p:sd*((p[0]-o_[0])*-o_[4]+(p[2]-o_[2])*o_[3])-EDGE)
                if len(pl)>2 and abs(np.mean([p[1] for p in pl])-cen[i])<UPT: ext.append(pl)
    for i,(r,xa,xb) in enumerate(pend):
        if used[i]: continue
        e=r
        for j in range(i+1,len(pend)):
            if not used[j] and pend[j][0]==e+1 and pend[j][1:]==(xa,xb): used[j]=True; e+=1
        pl=cliprow(cliprow(T3,2,r,True),2,e+1,False)
        if xa>-1e8 and len(pl)>2: pl=cliprow(pl,0,xa,True)
        if xb<1e8 and len(pl)>2: pl=cliprow(pl,0,xb,False)
        if len(pl)>2: ext.append(pl)
    for pl in ext:
        ar=0
        for j in range(1,len(pl)-1): u_,v_=pl[j]-pl[0],pl[j+1]-pl[0]; ar+=abs(u_[0]*v_[2]-u_[2]*v_[0])/2
        if ar<(.3 if S.k[t]==1 else .02): continue
        for j in range(1,len(pl)-1,2):
            q=[pl[0],pl[j],pl[j+1],pl[j+2] if j+2<len(pl) else pl[j+1]]; rest.append(q); rm.append(M[t]); ro_.append(t)
rest=np.array(rest).reshape(-1,4,3); rm=np.array(rm,int); print("切り残しの四角",len(rest))
# 4) 行ごとに、平らにつながる升をまとめ、同じ形の行もまとめる
done=np.zeros(len(RCi),bool); quads=[];
if SWEEP:      # 今の路面が F の -5cm〜+4cm にそろっている升は、ふさがなくてよい（4×4 点で見る）
    NS=6; o_=(np.arange(NS)+.5)/NS; ux,uz=[a_.ravel() for a_ in np.meshgrid(o_,o_)]; P=np.stack([(RCi[:,0,None]+ux).ravel(),(RCi[:,1,None]+uz).ravel()],1); f=((ry[:,0,None]*(1-ux)+ry[:,1,None]*ux)*(1-uz)+(ry[:,3,None]*(1-ux)+ry[:,2,None]*ux)*uz).ravel(); gone=np.zeros(len(V),bool); gone[kill+clip]=True
    qi,ti,y=S.q(P); ok=(M[ti]==0)&~gone[ti]&(y-f[qi]>-.05)&(y-f[qi]<.045); c_=np.zeros(len(P),bool); c_[qi[ok]]=True; iscut0=np.isin(np.arange(len(RCi)),list(cutf)); pc=np.zeros(len(P),bool)
    for i_,(sd,o_l) in cutf.items(): j_=slice(i_*NS*NS,(i_+1)*NS*NS); pc[j_]=(1.72-sd*((P[j_,0]-o_l[0])*-o_l[4]+(P[j_,1]-o_l[2])*o_l[3]))<0      # 帯の外は見ない
    ful=(c_|~COV0.ravel()).reshape(-1,NS*NS).mean(1)>=1-(1.01+4*iscut0)/(NS*NS); hole_=~ful; print("ふさぐ升",int(hole_.sum()),"/",len(done))
qI=[]; TOL=.012; od=np.lexsort((RCi[:,0],RCi[:,1]))
iscut=np.isin(np.arange(len(RCi)),list(cutc)); quads=np.zeros((0,4,3))
def covcut(c36):      # 前に面があった点（6×6）を直線で分け、その線が升のふちを横切る 2 か所を返す。ほぼ全部なら (0,0)、ほぼ無ければ None
    m_=c36.mean()
    if m_>=.97: return (0.,0.)
    if m_<.12: return None
    P_=np.stack([ux-.5,uz-.5],1); n=P_[~c36].mean(0)-P_[c36].mean(0); l_=np.hypot(*n)
    if l_<.05: return (0.,0.) if m_>.6 else None
    n=n/l_; t_=np.sort(P_@n); d=float(t_[min(35,int(round(m_*36)))]-1e-3); v4=[d-((x_-.5)*n[0]+(z_-.5)*n[1]) for x_,z_ in ang]
    if min(v4)>=0: return (0.,0.)
    if max(v4)<=0: return None
    pq=[0.,0.]
    for k in range(4):
        da,db=v4[k-1],v4[k]
        if (da>=0)!=(db>=0): pq[0 if da<0 else 1]=(k-1)%4+da/(da-db)
    return tuple(pq)
if not SWEEP: hole_=np.zeros(len(RCi),bool)
elif not HK:
    for i in np.nonzero(hole_)[0].tolist():
        if COV0[i].mean()<.97:
            q=covcut(COV0[i])
            if q is None: hole_[i]=False
            else: cutp[i]=q
PV=np.nonzero(hole_)[0]; PC=np.array([cutp.get(i,(0.,0.)) for i in PV.tolist()]).reshape(-1,2)
APR=[]; APC=[]
if SWEEP:      # R の外 2 升までで、歩道や路面と R の間が抜けている升は、面の 4cm 下に板を敷く
    ring={}; cur=[(int(a),int(b),float(cen[i])) for i,(a,b) in enumerate(RCi)]
    for _ in range(2):
        nx_=[]
        for a,b,y_ in cur:
            for dx,dz in((1,0),(-1,0),(0,1),(0,-1)):
                e=(a+dx,b+dz)
                if e in ring or any(abs(cen[j]-y_)<1.2 for j in idx.get(e,())): continue
                ring[e]=y_; nx_.append((e[0],e[1],y_))
        cur=nx_
    if ring:
        E_=np.array(list(ring)); Ye=np.array(list(ring.values())); P=np.stack([(E_[:,0,None]+ux).ravel(),(E_[:,1,None]+uz).ravel()],1); qi,ti,y=S.q(P); ok=(M[ti]<=3)&~gone[ti]&(np.abs(y-np.repeat(Ye,NS*NS)[qi])<.6); c_=np.zeros(len(P),np.uint8); c_[qi[ok]]=1; w1=np.zeros(len(P),bool); w1[qi[ok&(M[ti]==1)]]=True; fr=c_.reshape(-1,NS*NS).mean(1); f1=w1.reshape(-1,NS*NS).mean(1)
        qi,ti,y=S0.q(P); ok=(M0[ti]<=3)&(np.abs(y-np.repeat(Ye,NS*NS)[qi])<.6); c0=np.zeros(len(P),bool); c0[qi[ok]]=True; c0=c0.reshape(-1,NS*NS); ls_=(c0&~(c_.reshape(-1,NS*NS)>0)).sum(1); g_=(ls_>=3)
        nk_=np.concatenate([RCi+a for a in ang]); ny_=ry.T.reshape(-1); D_={}
        for (a,b),v in zip(nk_.tolist(),ny_.tolist()): D_.setdefault((a,b),[]).append(v)
        for (a,b),y_,c36 in zip(E_[g_].tolist(),Ye[g_].tolist(),c0[g_]):
            q=[]; pq_=covcut(c36)
            if pq_ is None: continue
            for u_,v_ in ang:
                c=[v for v in D_.get((a+u_,b+v_),()) if abs(v-y_)<.8]; q.append([a+u_,(min(c,key=lambda v:abs(v-y_)) if c else y_)-.04,b+v_])
            APR.append(q); APC.append(pq_)
        print("歩道との間に敷く升",len(APR))
# 継ぎ目の細いすき間をなくす: 四角を外へ 1.5cm 広げる
c_=rest.mean(1,keepdims=True); v_=rest-c_; l_=np.hypot(v_[...,0],v_[...,2])[...,None]+1e-6; rest=rest+v_*np.minimum(.02/l_,.05)
print("新しい四角",len(quads),"升",len(RCi))
