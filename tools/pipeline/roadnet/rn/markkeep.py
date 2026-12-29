"""画面に出る形で、前の版では見えていた線が、今は見えない（消えた・路面の下）か、今の線だけが浮く所を探し、そのまわりを前の線に戻す
python3 markkeep.py 前のND ND 前のSHOWN.npz SHOWN.npz [fix 見込み.npz] [KEEP=x0,z0,x1,z1 …]（KEEP の中は戻さない。数だけ出す）"""
import sys,os,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w/rv/w"]; import marksio, markwidth as mw
from hit import S as Sc
O,D,FA,FB=sys.argv[1:5]; KP=[tuple(map(float,a[5:].split(","))) for a in sys.argv if a.startswith("KEEP=")]; fix="fix" in sys.argv; R=2.0
sa,sb=Sc(FA),Sc(FB); inK=lambda P:np.any([(P[:,0]>k[0])&(P[:,2]>k[1])&(P[:,0]<k[2])&(P[:,2]<k[3]) for k in KP]+[np.zeros(len(P),bool)],0)
def samp(T,st=.4):
    L,j,d,w=mw.prep(T); r=np.arange(len(T)); l=L[r,j]; n=np.maximum(1,np.ceil(l/st).astype(int)); I=np.repeat(r,n); f=(np.arange(len(I))-np.repeat(np.cumsum(n)-n,n)+.5)/n[I]
    a=T[r,j]; b=T[r,(j+1)%3]; c=T[r,(j+2)%3]
    # 長い辺を f で割った点から、向かいの角へ少し入った点（三角形の中）
    E=T[:,(1,2,0)]-T; ll=np.hypot(E[...,0],E[...,2]); j2=ll.argmax(1); a=T[r,j2]; b=T[r,(j2+1)%3]; c=T[r,(j2+2)%3]; p=a[I]+(b-a)[I]*f[:,None]; g=np.minimum(f,1-f)*2; return p+(c[I]-p)*(.25*g)[:,None],I,l/n
def stat(s,P,mark=False):
    """0 見える 1 路面の下 2 浮く。mark=True: その場所・その高さの線があって、見えるか"""
    qi,ti,y=s.q(P[:,[0,2]]); m4=s.m[ti]==4; dy=y-P[qi,1]
    if mark:
        g=m4&(np.abs(dy)<.7); my=np.full(len(P),-1e9); np.maximum.at(my,qi[g],y[g]); base=my
    else: base=P[:,1].copy()
    e=y-base[qi]; sf=~m4&(s.up[ti]>.3); hid=np.zeros(len(P),bool); hid[qi[sf&(e>.02)&(e<1.)]]=True; fl=np.full(len(P),-9.); g=sf&(e<=.02)&(e>-3); np.maximum.at(fl,qi[g],e[g]); r=np.where(hid,1,np.where(fl<-.15,2,0)); 
    if mark: r[base<-1e8]=3
    return r
A=sa.v[sa.m==4].astype(float); B=sb.v[sb.m==4].astype(float); PA,IA,wA=samp(A); ok=stat(sa,PA)==0; PA,IA=PA[ok],IA[ok]; mis=np.ones(len(PA),bool); idx=np.arange(len(PA)); print("前の見える点",len(PA))
rng=[(0,0)]+[(r*np.cos(t),r*np.sin(t)) for r in(.1,.2) for t in np.arange(6)*np.pi/3]
for a,b in rng:
    if not len(idx): break
    Q=PA[idx].copy(); Q[:,0]+=a; Q[:,2]+=b; s=stat(sb,Q,True); mis[idx[s==0]]=False; idx=idx[s!=0]
PB,IB,wB=samp(B); st=stat(sb,PB); f2=np.nonzero(st==2)[0]; s2=np.ones(len(f2),bool)   # 浮く点: 前の同じ所にも浮く線があれば数えない
for a,b in rng[:7]:
    Q=PB[f2].copy(); Q[:,0]+=a; Q[:,2]+=b; s2&=stat(sa,Q,True)!=2
FL=PB[f2[s2]]; MS=PA[mis]; c_=np.zeros(len(MS),int)
for t in np.arange(8)*np.pi/4: Q=MS.copy(); Q[:,0]+=.055*np.cos(t); Q[:,2]+=.055*np.sin(t); c_+=stat(sa,Q,True)!=3
print("細い切れ端なので数えない m",round((c_<6).sum()*.2)); MS=MS[c_>=6]
kM,kF=inK(MS),inK(FL)
def show(P,l=.4):
    G={}
    for p in P: k=(round(p[0]/30)*30,round(p[2]/30)*30); G[k]=G.get(k,0)+1
    return len(G),[(k,round(v*l/2,1)) for k,v in sorted(G.items(),key=lambda q:-q[1])[:16]]
print("見えなくなった m",round((~kM).sum()*.2),"KEEP の中",round(kM.sum()*.2),show(MS[~kM])); print("新しく浮く m",round((~kF).sum()*.2),"KEEP の中",round(kF.sum()*.2),show(FL[~kF])); np.savez("/tmp/w/mk.npz",ms=MS,fl=FL)
if fix:
    X=np.concatenate([MS[~kM],FL[~kF]]); G=2.; H={}
    for i,p in enumerate(X): H.setdefault((int(p[0]//G),int(p[2]//G)),[]).append(p)
    H={k:np.array(v) for k,v in H.items()}
    def near(T,dyl):
        P,I,_=samp(T); out=np.zeros(len(T),bool); K=np.floor(P[:,[0,2]]/G).astype(int); c=np.isin((K[:,0]+9000)*100000+K[:,1]+9000,np.unique([(a+u+9000)*100000+b+w+9000 for a,b in H for u in(-1,0,1) for w in(-1,0,1)])); 
        for i in np.nonzero(c)[0]:
            if out[I[i]]: continue
            for u in(-1,0,1):
                for w in(-1,0,1):
                    h=H.get((K[i,0]+u,K[i,1]+w))
                    if h is not None and ((np.hypot(h[:,0]-P[i,0],h[:,2]-P[i,2])<R)&(np.abs(h[:,1]-P[i,1])<dyl)).any(): out[I[i]]=True
        return out
    key=lambda T:np.sort(np.round(T[:,:,0]*50).astype(np.int64)*10**8+np.round(T[:,:,2]*50).astype(np.int64),1)@np.array([1,3,7])+np.round(T[:,:,1].sum(1)*40).astype(np.int64)*(10**13+37); 
    a,b=marksio.load(O).astype(float),marksio.load(D).astype(float); ka,kb=key(a),key(b); na=near(a,1.8); nb=near(b,1.8); rm=nb&~np.isin(kb,ka[na]); ad=na&~np.isin(ka,kb[~rm]); print("外す",int(rm.sum()),"戻す",int(ad.sum())); marksio.save(D,np.concatenate([b[~rm],a[ad]]))
    # 見込みの絵: 書き出しを待たずに、もう一度数える
    kA,kB=key(A),key(B); nA,nB=near(A,1.8),near(B,1.8); r2=nB&~np.isin(kB,kA[nA]); d2=nA&~np.isin(kA,kB[~r2]); nm=sb.m!=4; F=sys.argv[sys.argv.index("fix")+1]; v=np.concatenate([sb.v[nm],B[~r2],A[d2]]).astype("f4"); m=np.r_[sb.m[nm],np.full(int((~r2).sum()+d2.sum()),4,np.uint8)].astype(np.uint8); np.savez(F,v=v,m=m,k=np.where(m==4,10,m).astype(np.uint8)); print("絵: 外す",int(r2.sum()),"戻す",int(d2.sum()))
