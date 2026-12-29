"""細くなる・2 本に割れる・ずれて重なる白線（幅 15cm の線）を、きれいな帯に引き直す: python3 ribbon.py DATA [fix]
おかしな点から線に沿って両側へたどり、きれいな所まで行って、その間の真ん中の線をなめらかにし、同じ幅の四角で置きかえる"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio, markwidth as mw
D=sys.argv[1]; B=marksio.load(D); FIX="fix" in sys.argv; ST=.25; NS=int(next((a[3:] for a in sys.argv if a[:3]=="NS="),60))
t,X,U=mw.pts(B); L,j,d,w=mw.prep(B); thin=(w<.21)&(np.sort(L,1)[:,0]<.26); 
def arrows():
    q=np.round(B[:,:,[0,2]].reshape(-1,2)/.03).astype(np.int64); k=q[:,0]*4000037+q[:,1]; u,inv=np.unique(k,return_inverse=True); inv=inv.reshape(-1,3); lab=np.arange(len(u))
    for _ in range(400):
        m=lab[inv].min(1); n2=lab.copy(); [np.minimum.at(n2,inv[:,a],m) for a in range(3)]; n2=n2[n2]
        if (n2==lab).all(): break
        lab=n2
    c=lab[inv[:,0]]; wide=np.zeros(len(u),bool); wide[c[(w>.33)]]=True; x0=np.full((len(u),2),9e9); x1=-x0; P=B[:,:,[0,2]]
    for a in range(3): np.minimum.at(x0,c,P[:,a]); np.maximum.at(x1,c,P[:,a])
    e=np.hypot(*(x1-x0).T); return wide[c]&(e[c]<9)
arw=arrows(); thin&=~arw; print("矢印などの三角形",int(arw.sum()))
if FIX or 1:   # 髪の毛のような切れ端を消す
    t3,X3,U3=mw.pts(B); W3,_,_,_=mw.profile(B,X3,U3); q=len(t3); sl=(np.maximum(np.maximum(W3[:q],W3[q:2*q]),W3[2*q:])<.045); L_,j_,d_,w_=mw.prep(B); tiny=(w_<.03)&(L_.max(1)>.3)&~arw; W4,_,_,_=mw.profile(B,B[tiny].mean(1)[:,[0,2]],d_[tiny]); Kp=np.ones(len(B),bool); Kp[t3[sl]]=False; Kp[np.nonzero(tiny)[0][W4<.045]]=False; Kp|=arw; print("消す切れ端",int((~Kp).sum())); B=B[Kp]; thin=thin[Kp]; arw=arw[Kp]; t,X,U=mw.pts(B); L,j,d,w=mw.prep(B)
ka=~np.tile(arw[t],3); X=X[ka]; U=U[ka]
Bt=B[thin]; It=np.nonzero(thin)[0]
def cutall(X,U):
    I,a,b,T=mw.cut(Bt,X,U,.45); n=len(X); W=np.zeros(n); C=np.zeros(n); S=np.zeros(n,bool); Y=np.full(n,np.nan); X_=np.zeros(n); st=np.searchsorted(I,np.arange(n+1)); y=Bt[T].mean(1)[:,1]; tw=w[It[T]]
    for x in range(n):
        s,e=st[x],st[x+1]
        if s==e: continue
        m=[]
        for q in range(s,e):
            if m and a[q]<=m[-1][1]+.008: m[-1][1]=max(m[-1][1],b[q]); m[-1][2].append(q)
            else: m.append([a[q],b[q],[q]])
        k=min(range(len(m)),key=lambda q:max(m[q][0],-m[q][1],0)); 
        if max(m[k][0],-m[k][1],0)>.12: continue
        W[x]=m[k][1]-m[k][0]; C[x]=(m[k][0]+m[k][1])/2; qs=m[k][2]; Y[x]=y[max(qs,key=lambda q:b[q]-a[q])]; X_[x]=max(tw[q] for q in qs)
        for q in range(len(m)):
            if q!=k and max(m[q][0]-m[k][1],m[k][0]-m[q][1])<.1 and min(m[q][1]-m[q][0],W[x])<.11: S[x]=True; C[x]=(min(m[q][0],m[k][0])+max(m[q][1],m[k][1]))/2 if max(m[q][1]-m[q][0],m[k][1]-m[k][0])<.125 else C[x]
    return W,C,S,Y,X_
W,C,S,Y,X_=cutall(X,U); good=lambda W,S,X_:(W>.125)&(W<X_+.02)&~S; bad=((W<.115)&(W>0))|((W>X_+.03)&(W<.34))|S; Xb,Ub=X[bad],U[bad]; k=np.round(Xb/1.2).astype(np.int64); _,f=np.unique(k,axis=0,return_index=True); X0,U0=Xb[f],Ub[f]; n=len(X0); print("おかしな点",int(bad.sum()),"たどる所",n)
W0,C0,S0,Y0,_=cutall(X0,U0); N0=np.stack([-U0[:,1],U0[:,0]],1); X0=X0+N0*C0[:,None]; tr=[[],[]]
for sd,sg in((0,1),(1,-1)):
    p=X0.copy(); u=U0*sg; run=np.zeros(n,int); act=np.ones(n,bool); hist=[p.copy()]
    for s in range(NS):
        I=np.nonzero(act)[0]
        if not len(I): break
        q=p[I]+u[I]*ST; W,C,S,Y,X_=cutall(q,u[I]); miss=W==0; nn=np.stack([-u[I][:,1],u[I][:,0]],1); q=q+nn*C[:,None]; g=good(W,S,X_); run[I]=np.where(g,run[I]+1,0); tr[sd].append((I[~miss],q[~miss],W[~miss],S[~miss],Y[~miss],g[~miss]))
        act[I[miss]]=False; J=I[~miss]; v=q[~miss]-p[J]; v/=np.hypot(*v.T)[:,None]+1e-9; nu=u[J]*.75+v*.25; nu/=np.hypot(*nu.T)[:,None]; tv=np.abs((nu*u[J]).sum(1))>.9; u[J[tv]]=nu[tv]; p[J]=q[~miss]; act[J[run[J]>=6]]=False
    tr[sd].append(act.copy())
paths=[[ (X0[i],W0[i],S0[i],Y0[i],False) ] for i in range(n)]
left=[[] for _ in range(n)]; right=[[] for _ in range(n)]
for sd,lst in((0,right),(1,left)):
    for I,q,W,S,Y,g in tr[sd][:-1]:
        for a in range(len(I)): lst[I[a]].append((q[a],W[a],S[a],Y[a],g[a]))
import json; done={}; new=[]; places=[]; kill=set(); long_=0; skip=0; bent=0
from collections import defaultdict
cen=Bt.mean(1)[:,[0,2]]; G=1.; cell=defaultdict(list)
for i,(a,b) in enumerate(np.floor(cen/G).astype(int).tolist()): cell[a,b].append(i)
used=set()
for i in range(n):
    if tr[0][-1][i] or tr[1][-1][i]: long_+=1
    P=left[i][::-1]+paths[i]+right[i]
    if len(P)<3: skip+=1; continue
    key=tuple(np.round(X0[i]/.8).astype(int)); c=np.array([p[0] for p in P]); g=np.array([p[4] for p in P]); y=np.array([p[3] for p in P])
    if any((key[0]+a,key[1]+b) in used for a in(-1,0,1) for b in(-1,0,1)): continue
    # なめらかにする
    m=len(P); wt=np.where(g,1.,.12); A=np.zeros((m,m)); A[np.arange(m),np.arange(m)]=wt; DD=np.diff(np.eye(m),2,axis=0) if m>2 else np.zeros((0,m)); A+=300*DD.T@DD; s=np.linalg.solve(A,c*wt[:,None])
    if np.abs(s-c).max()>.13 or (g.any() and np.abs(s-c)[g].max()>.07): bent+=1; continue
    ig=np.nonzero(~g)[0]; lo,hi=max(0,ig.min()-2),min(m-1,ig.max()+2)
    # 消す三角形: lo〜hi の範囲で線のすぐ近く
    ks=set()
    for q in range(lo,hi+1):
        a,b=np.floor(s[q]/G).astype(int)
        for x in(-1,0,1):
            for z in(-1,0,1): ks.update(cell.get((a+x,b+z),()))
    ks=np.array(sorted(ks)); 
    if not len(ks): continue
    dd=np.hypot(cen[ks][:,None,0]-s[None,:,0],cen[ks][:,None,1]-s[None,:,1]); n_=dd.argmin(1); near=dd.min(1)<.24; ks=ks[near]; n_=n_[near]
    ta=np.gradient(s,axis=0); ta/=np.hypot(*ta.T)[:,None]+1e-9; par=np.abs((d[It[ks]]*ta[n_]).sum(1))>.94; ks=ks[par]; n_=n_[par]
    arc=np.r_[0,np.cumsum(np.hypot(*np.diff(s,axis=0).T))]; V=Bt[ks][:,:,[0,2]]; dv=np.hypot(V[:,:,None,0]-s[None,None,:,0],V[:,:,None,1]-s[None,None,:,1]); nv=dv.argmin(2); av=arc[nv]+((V-s[nv])*ta[nv]).sum(2); a0,a1=av.min(1),av.max(1); hitm=(a1>arc[lo]+.02)&(a0<arc[hi]-.02)
    if not hitm.any(): continue
    e0,e1=min(arc[lo],a0[hitm].min()),max(arc[hi],a1[hitm].max())
    if e0<arc[0]-.45 or e1>arc[-1]+.45:   # たどった範囲より長い三角形: その分、まっすぐのばす
        if e0<arc[0]-6 or e1>arc[-1]+6: skip+=1; continue
    ss,yy,aa=s,y,arc
    if e0<arc[0]: ss=np.vstack([s[0]-ta[min(2,m-1)]*(arc[0]-e0),ss]); yy=np.r_[y[0],yy]; aa=np.r_[e0,aa]
    if e1>arc[-1]: ss=np.vstack([ss,s[-1]+ta[max(m-3,0)]*(e1-arc[-1])]); yy=np.r_[yy,y[-1]]; aa=np.r_[aa,e1]
    ok=~np.isnan(yy); T_=np.linspace(e0,e1,max(2,int(np.ceil((e1-e0)/1.0))+1)); q=np.stack([np.interp(T_,aa,ss[:,k_]) for k_ in(0,1)],1); yq=np.interp(T_,aa[ok],yy[ok]); tn=np.gradient(q,axis=0); tn/=np.hypot(*tn.T)[:,None]+1e-9; hw=float(np.clip(np.median([p[1] for p in P if p[4]]) if g.any() else .15,.14,.22))/2; nn=np.stack([-tn[:,1],tn[:,0]],1)*hw; l=np.c_[q[:,0]-nn[:,0],yq,q[:,1]-nn[:,1]]; r=np.c_[q[:,0]+nn[:,0],yq,q[:,1]+nn[:,1]]
    if any(int(x) in kill for x in ks[hitm]): 
        for q_ in range(lo,hi+1): used.add(tuple(np.round(s[q_]/.8).astype(int)))
        continue
    kill|=set(ks[hitm].tolist()); [used.add(tuple(np.round(s[q_]/.8).astype(int))) for q_ in range(lo,hi+1)]
    places.append((ks[hitm],[z for a in range(len(q)-1) for z in([l[a],r[a],l[a+1]],[r[a],r[a+1],l[a+1]])],s[lo:hi+1]))
N=np.array([z for p in places for z in p[1]]); pid=np.array([i for i,p in enumerate(places) for _ in p[1]]); fl=np.cross(N[:,1]-N[:,0],N[:,2]-N[:,0])[:,1]<0; N[fl]=N[fl][:,[0,2,1]]
print("たどりきれない",long_,"曲がりすぎで飛ばす",bent,"ほか",skip,"直す所",len(places))
def badpts(A,ar):
    t,X,U=mw.pts(A); W,_,S,MX=mw.profile(A,X,U); b=((W<.11)|((W>MX+.03)&(W<.34))|S)&~np.tile(ar[t],3); return X[b]
def count(Xb):
    G=1.; k=np.floor(Xb/G).astype(np.int64); K=np.sort(k[:,0]*100003+k[:,1]); out=[]
    for p in places:
        c=np.unique(np.floor(p[2]/G).astype(np.int64),axis=0); c=np.unique(np.concatenate([c+np.array([a,b]) for a in(-1,0,1) for b in(-1,0,1)]),axis=0); q=c[:,0]*100003+c[:,1]; out.append(int((np.searchsorted(K,q,"right")-np.searchsorted(K,q)).sum()))
    return np.array(out)
def build(use):
    K=np.ones(len(B),bool)
    for i in np.nonzero(use)[0]: K[It[places[i][0]]]=False
    g=use[pid]; return np.concatenate([B[K],N[g]]),np.r_[arw[K],np.zeros(int(g.sum()),bool)]
use=np.ones(len(places),bool); old=count(badpts(B,arw))
for it in range(3):
    A,ar=build(use); nw=count(badpts(A,ar)); w_=use&(nw>=old)&(old>0)|use&(nw>old); print("見直し",it,"良くならない所",int(w_.sum()))
    if not w_.any(): break
    use&=~w_
A,ar=build(use); print("直した所",int(use.sum()),"おかしな点",len(badpts(B,arw)),"→",len(badpts(A,ar)))
if FIX: marksio.save(D,A)
