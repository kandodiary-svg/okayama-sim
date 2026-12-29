"""車線の下に面が無い所と、張り直しで前より面が欠けた所を、1m の升の路面でふさぐ（roadpave.bin へ足す）
python3 patchfill.py ND 前SHOWN.npz 前TAG.npz 今SHOWN.npz 今TAG.npz REPAVE.npz torn17.npz [fix]    torn17 = BW=1.7 torn.py ND 今… の結果（torn2.py も通す）"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w/rv/w"]; import ln,pave,hit
from hit import S as Sc
ND,A,AT,B,BT,RP,TN=sys.argv[1:8]; So=Sc(A); Mo=np.load(AT)["m"]; Sn=Sc(B); Mn=np.load(BT)["m"]; r=np.load(RP)
o6=(np.arange(6)+.5)/6; ux,uz=[a.ravel() for a in np.meshgrid(o6,o6)]; ANG=[(0,0),(1,0),(1,1),(0,1)]
def top(S,M,P,Y,lo,hi):
    T=np.full(len(P),np.nan); K=np.full(len(P),9,np.uint8)
    for a in range(0,len(P),400000):
        qi,ti,y=S.q(P[a:a+400000]); qi=qi+a; ok=(M[ti]<=3)&(y<Y[qi]+hi)&(y>Y[qi]+lo); qi,ti,y=qi[ok],ti[ok],y[ok]; o=np.argsort(y,kind="stable"); T[qi[o]]=y[o]; K[qi[o]]=M[ti[o]]
    return T,K
def uniqc(C,Y):
    o=np.lexsort((Y,C[:,1],C[:,0])); C,Y=C[o],Y[o]; k=np.r_[True,(np.diff(C,axis=0)!=0).any(1)|(np.diff(Y)>1.2)]; return C[k],Y[k]
# b) 車線の下の穴
z=np.load(TN); bad=np.load(TN.replace(".npz","_b.npz"))["bad"]; q=bad==1; Cb,Yb=uniqc(np.floor(z["K"][q]/2).astype(int),z["H"][q])
if len(sys.argv)>8 and sys.argv[8]!="fix":      # 車線の真ん中 ±1.2m の穴（2 つ目の torn）から 1 升以内だけ
    z2=np.load(sys.argv[8]); b2=np.load(sys.argv[8].replace(".npz","_b.npz"))["bad"]==1; e=np.floor(z2["K"][b2]/2).astype(int); h2=z2["H"][b2]; c_=lambda a:(a[:,0]+20000).astype(np.int64)*100000+a[:,1]+20000
    sd={}
    for k,v in zip(c_(e).tolist(),h2.tolist()): sd.setdefault(k,[]).append(v)
    g=np.array([any(abs(v-y)<1.2 for dx in(-1,0,1) for dz in(-1,0,1) for v in sd.get(k+dx*100000+dz,())) for k,y in zip(c_(Cb).tolist(),Yb)]); Cb,Yb=Cb[g],Yb[g]
# 車線の点（0.4m おき）
T=ln.load(ND); LP=[]
for l in T["lanes"]+T["conns"]:
    if l.get("na"): continue
    p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(np.diff(p[:,0]),np.diff(p[:,2])))]; t=np.arange(0,s[-1]+.2,.4); LP.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1))
LP=np.vstack(LP); G={}
for i,(a,b) in enumerate(np.floor(LP[:,[0,2]]/3).astype(int).tolist()): G.setdefault((a,b),[]).append(i)
def near(x,zz,y):
    L=[k for u in(-1,0,1) for v in(-1,0,1) for k in G.get((int(x//3)+u,int(zz//3)+v),())]
    if not L: return None
    q=LP[L]; return q[np.abs(q[:,1]-y)<1.5]
mb=np.zeros((len(Cb),36),bool)
for i,((a,b),y) in enumerate(zip(Cb.tolist(),Yb)):
    q=near(a+.5,b+.5,y)
    if q is None or not len(q): continue
    mb[i]=(np.hypot(a+ux[:,None]-q[:,0],b+uz[:,None]-q[:,2])<1.72).any(1)
# a) 前より欠けた所（張り直した範囲から 8m まで）
c=r["cells"].astype(int); y=r["F"].mean(1); C=np.vstack([c+[dx,dz] for dx in range(-8,9,2) for dz in range(-8,9,2)]+[c+[dx,dz] for dx in range(-7,9,2) for dz in range(-7,9,2)]+[c+[1,0],c+[0,1]]); Y=np.tile(y,len(C)//len(y)); C,Y=uniqc(C,Y)
P=np.stack([(C[:,0,None]+[.25,.75,.25,.75]).ravel(),(C[:,1,None]+[.25,.25,.75,.75]).ravel()],1); Y4=np.repeat(Y,4); to,_=top(So,Mo,P,Y4,-1.5,1.2); tn,_=top(Sn,Mn,P,Y4,-1.5,1.2); los=(np.isfinite(to)&~np.isfinite(tn)).reshape(-1,4); g=los.any(1); Ca=C[g]; Ya=np.nanmean(np.where(los[g],to.reshape(-1,4)[g],np.nan),1)
P=np.stack([(Ca[:,0,None]+ux).ravel(),(Ca[:,1,None]+uz).ravel()],1); t,_=top(So,Mo,P,np.repeat(Ya,36),-.6,.6); ma=np.isfinite(t).reshape(-1,36)
print("車線の下の穴の升",len(Cb),"欠けた升",len(Ca),"点 m2 %.0f"%(los.sum()*.25))
C=np.vstack([Cb,Ca]); Y=np.r_[Yb,Ya]; mk=np.vstack([mb,ma]); isb=np.r_[np.ones(len(Cb),bool),np.zeros(len(Ca),bool)]
# いま面がある点は塗らなくてよいが、形は前の面・車線の帯で切る
def covcut(c36):
    m=c36.mean()
    if m>=.97: return (0.,0.)
    if m<.12: return None
    P_=np.stack([ux-.5,uz-.5],1); n=P_[~c36].mean(0)-P_[c36].mean(0); l=np.hypot(*n)
    if l<.05: return (0.,0.) if m>.6 else None
    n=n/l; t=np.sort(P_@n); d=float(t[min(35,int(round(m*36)))]-1e-3); v=[d-((x-.5)*n[0]+(y-.5)*n[1]) for x,y in ANG]
    if min(v)>=0: return (0.,0.)
    if max(v)<=0: return None
    pq=[0.,0.]
    for k in range(4):
        da,db=v[k-1],v[k]
        if (da>=0)!=(db>=0): pq[0 if da<0 else 1]=(k-1)%4+da/(da-db)
    return tuple(pq)
# 隅の高さ: 今の面があればその高さ、無ければ車線の高さ（穴）か前の面の高さ（欠け）
N=np.vstack([C+a for a in ANG]); NY=np.tile(Y,4); U,ui=[],{}
o=np.lexsort((NY,N[:,1],N[:,0])); nw=np.r_[True,(np.diff(N[o],axis=0)!=0).any(1)|(np.diff(NY[o])>.5)]; gi=np.empty(len(N),int); gi[o]=np.cumsum(nw)-1; UN=N[o][nw].astype(float); UY=np.bincount(gi,NY)/np.bincount(gi)
ref=UY.copy(); hasl=np.zeros(len(UN),bool)
for i,((x,zz),yy) in enumerate(zip(UN.tolist(),UY)):
    q=near(x,zz,yy)
    if q is None or not len(q): continue
    d=np.hypot(q[:,0]-x,q[:,2]-zz)
    if d.min()<2.6: w=np.exp(-(d/1.)**2)+1e-9; ref[i]=(q[:,1]*w).sum()/w.sum(); hasl[i]=1
f=[]; 
for dx,dz in((-.03,-.03),(.03,-.03),(.03,.03),(-.03,.03)):
    P=UN+[dx,dz]; qi,ti,y=Sn.q(P); ok=(Mn[ti]==0)&(np.abs(y-ref[qi])<.22); e=np.full(len(P),np.nan); o=np.argsort(y[ok]); e[qi[ok][o]]=y[ok][o]; f.append(e)
import warnings; warnings.simplefilter("ignore"); e=np.nanmax(np.array(f),0); H=np.where(np.isfinite(e),e-.004,ref-.0); F=H[gi].reshape(4,-1).T
P_=[]; keep=[]
for i in range(len(C)):
    q=covcut(mk[i]); keep.append(q is not None and np.ptp(F[i])<.7); P_.append(q or (0.,0.))
keep=np.array(keep); P_=np.array(P_); print("ふさぐ升",int(keep.sum()),"穴",int((keep&isb).sum()),"隅の高低差",np.percentile(np.ptp(F[keep],1),[50,90,99]).round(2))
L=pave.load(ND); n=pave.add(L,C[keep],F[keep],P_[keep]); print("足した升",n)
if "fix" in sys.argv: pave.save(ND,L)
