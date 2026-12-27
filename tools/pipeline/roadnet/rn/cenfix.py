"""cenline.py が足した線のうち、余計な物を消し、画面から消えた前の線の高さを戻す: python3 cenfix.py OLD DATA SHOWN_OLD.npz SHOWN.npz [fix]
消す物: 両わきに前からの線がある中央の細い帯のまん中、車線（短い右折車線も）の中心から 1m 以内、路面から 25cm より高く浮く・隠れる、2.5m より短い切れ端"""
import sys,numpy as np; a_=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import marksio,tl,surf
from collections import defaultdict
O=marksio.load(a_[1]).astype(np.float64); B=marksio.load(a_[2]).astype(np.float64); T=tl.load(a_[2]); N10=10**6
def match(A,B,tol=.03,ydiff=2.):
    """B の三角形ごとに、xz が同じ A の三角形の番号（無ければ -1）"""
    a=A.mean(1); b=B.mean(1); k=lambda m,p=0,q=0:(np.floor(m[:,0]*10).astype(np.int64)+p)*N10+np.floor(m[:,2]*10).astype(np.int64)+q; o=np.argsort(k(a),kind="stable"); ka=k(a)[o]; out=np.full(len(B),-1); best=np.full(len(B),9.); sa=np.sort(A[:,:,[0,2]],1); sb=np.sort(B[:,:,[0,2]],1)
    for p in(-1,0,1):
        for q in(-1,0,1):
            kb=k(b,p,q); lo=np.searchsorted(ka,kb); hi=np.searchsorted(ka,kb,"right"); n=0
            while True:
                r=np.nonzero(lo+n<hi)[0]
                if not len(r): break
                i=o[lo[r]+n]; d=np.abs(sa[i]-sb[r]).max((1,2)); dy=np.abs(a[i,1]-b[r,1]); s=d+dy*.01; ok=(d<tol)&(dy<ydiff)&(s<best[r]); out[r[ok]]=i[ok]; best[r[ok]]=s[ok]; n+=1
    return out
oi=match(O,B); isold=oi>=0; I=np.nonzero(~isold)[0]; print("前からの線",isold.sum(),"足した線",len(I))
def pts(A,st=.12):      # 三角形の中を細かい点に
    e=np.stack([np.hypot(*(A[:,a]-A[:,b])[:,[0,2]].T) for a,b in((0,1),(1,2),(2,0))],1).max(1); n=np.maximum(2,np.ceil(e/st)).astype(int); R=[]
    for m in np.unique(n):
        q=A[n==m]; 
        for u in np.linspace(0,1,m+1):
            for v in(.25,.75):  R+= [q[:,0]*(1-u)+u*(q[:,1]*(1-v)+q[:,2]*v),q[:,1]*(1-u)+u*(q[:,2]*(1-v)+q[:,0]*v)]
    return np.concatenate(R)
cell=lambda P,g:(np.floor(P[:,0]/g).astype(np.int64)*N10+np.floor(P[:,2]/g).astype(np.int64))*50+np.floor(P[:,1]/2).astype(np.int64)
box=np.zeros(len(O),bool); c1=set((np.floor(B[I].mean(1)[:,[0,2]]/8).astype(np.int64)@np.array([N10,1])).tolist()); ck=np.floor(O.mean(1)[:,[0,2]]/8).astype(np.int64)
near=np.zeros(len(O),bool)
for p in(-1,0,1):
    for q in(-1,0,1): near|=np.isin((ck+[p,q])@np.array([N10,1]),np.array(list(c1)))
SO=np.unique(cell(pts(O[near]),.2)); LS=[]
for l in T["lanes"]:
    p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; u=np.arange(0,s[-1]+.01,.25); LS.append(np.stack([np.interp(u,s,p[:,k]) for k in range(3)],1))
SL=np.unique(cell(np.concatenate(LS),.25))
def isn(k,S): i=np.minimum(np.searchsorted(S,k),len(S)-1); return S[i]==k
def has(S,P,g): return isn(cell(P,g),S)|isn(cell(P+[0,1,0],g),S)|isn(cell(P-[0,1,0],g),S)
t=B[I]; E=np.stack([t[:,1]-t[:,0],t[:,2]-t[:,1],t[:,0]-t[:,2]],1)[:,:,[0,2]]; ln_=np.hypot(E[:,:,0],E[:,:,1]); w=ln_.argmax(1); L=ln_.max(1); d=E[np.arange(len(I)),w]/np.maximum(L,1e-9)[:,None]; c=t.mean(1); side=np.zeros((2,len(I)),bool); clos=np.zeros(len(I),bool)
for sg in(0,1):
    for off in np.arange(.3,2.3,.1):
        x=c.copy(); k=(1,-1)[sg]*off; x[:,0]+=d[:,1]*k; x[:,2]-=d[:,0]*k; r=has(SO,x,.2); side[sg]|=r
        if off<.95: clos|=r
lane=np.zeros(len(I),bool)
for a in np.arange(-1,1.01,.25):
    for b in np.arange(-1,1.01,.25):
        if a*a+b*b<=1: lane|=has(SL,c+[a,0,b],.25)
W=np.array([[1/3]*3,[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]); src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
def top(f):
    V,M,K=surf.load(f); S=V[M==4].astype(np.float64); P=(S[:,None]*W[None,:,:,None]).sum(2).reshape(-1,3); g=dict(R=V[M<=3].astype(np.float64),P=P,np=np); exec(src,g); return S,g["mx"].reshape(-1,4)
S,h=top(a_[4]); si=match(S,B,.05,6.); hs=np.where(si[:,None]>=0,h[si],-99.); kill=np.zeros(len(I),int); b3=(si[I]<0)|((hs[I]<-.25).sum(1)>=2)|((hs[I]>.05).sum(1)>=3); kill[b3]=3; kill[lane]=2; kill[(side[0]&side[1])|clos]=1
R=np.nonzero(kill==0)[0]; par={j:j for j in R}
def fd(x):
    while par[x]!=x: par[x]=par[par[x]]; x=par[x]
    return x
H=defaultdict(list)
for j in R:
    for v in t[j]: H[int(round(v[0]*5)),int(round(v[2]*5))].append((j,v[0],v[2]))
for (a,b),q in list(H.items()):
    for da,db in((0,0),(1,0),(0,1),(1,1),(1,-1)):
        for j,x,z in q:
            for k,x2,z2 in H.get((a+da,b+db),()):
                if j!=k and abs(x-x2)+abs(z-z2)<.2: par[fd(j)]=fd(k)
Q=defaultdict(list)
for j in R: Q[fd(j)].append(j)
fr=[q for q in Q.values() if np.hypot(*np.ptp(t[q].reshape(-1,3)[:,[0,2]],axis=0))<2.5]
for q in fr: kill[q]=4
print("消す 帯のまん中 m",round(L[kill==1].sum()/2),"車線のまん中",round(L[kill==2].sum()/2),"浮く・隠れる",round(L[kill==3].sum()/2),"切れ端",round(L[kill==4].sum()/2),"残る m",round(L[kill==0].sum()/2))
So,ho=top(a_[3]); vis=(ho<.04).sum(1)>=3; j=np.nonzero(isold)[0]; o=O[oi[j]]; ch=np.abs(np.sort(o[:,:,1],1)-np.sort(B[j][:,:,1],1)).max(1)>.012; bad=(si[j]<0)|((hs[j]>.04).sum(1)>=2); w2=j[ch&bad]; mm=match(So[vis],B[w2],.05,6.); w2=w2[mm>=0]; B[w2]=O[oi[w2]]; print("高さを戻した前の線",len(w2),"うち画面に無かった",(si[w2]<0).sum())
k=np.ones(len(B),bool); k[I[kill>0]]=False
if len(a_)>5: marksio.save(a_[2],B[k])
