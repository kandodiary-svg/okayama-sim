"""まだ細い・とがる・欠ける白線を 1 本ずつたどり、両側のきれいな所（または線の端）まで、幅 15cm の帯に置きかえる: python3 strandfix.py DATA [fix]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio, markwidth as mw
D=sys.argv[1]; B=marksio.load(D); t,X,U=mw.pts(B); W,C,Sx,MX=mw.profile(B,X,U); bad=(W<.11)|((W>MX+.03)&(W<.34))|Sx; L,j,d_,w_=mw.prep(B)
G=1.; P2=B[:,:,[0,2]]; lo=np.floor(P2.min(1)/G).astype(int); hi=np.floor(P2.max(1)/G).astype(int); g={}
A_=np.argsort(-L.max(1))
for i in np.nonzero(((hi-lo)<40).all(1))[0].tolist():
    for a in range(lo[i,0],hi[i,0]+1):
        for b in range(lo[i,1],hi[i,1]+1): g.setdefault((a,b),[]).append(i)
def cut(p,u,H=.45):
    n=np.array([-u[1],u[0]]); a,b=int(np.floor(p[0]/G)),int(np.floor(p[1]/G)); s=set()
    for i in(-1,0,1):
        for k in(-1,0,1): s.update(g.get((a+i,b+k),()))
    if not s: return []
    s=np.fromiter(s,int); q=P2[s]-p; e=q@u; v=q@n; q2=[1,2,0]; c=(e>0)!=(e[:,q2]>0); f=e/np.where(c,e-e[:,q2],1); y=v+(v[:,q2]-v)*f; v0=np.where(c,y,9e9).min(1); v1=np.where(c,y,-9e9).max(1); k=np.nonzero((v1>v0+1e-4)&(v0<H)&(v1>-H))[0]; o=k[np.argsort(v0[k])]; m=[]
    for i in o:
        if m and v0[i]<=m[-1][1]+.02:
            if v1[i]-v0[i]>m[-1][3]: m[-1][2]=s[i]; m[-1][3]=v1[i]-v0[i]
            m[-1][1]=max(m[-1][1],v1[i])
        else: m.append([v0[i],v1[i],s[i],v1[i]-v0[i]])
    return m
def trace(p,u,ST=.15):
    """きれいな所か端まで進む → 点の並び, 終わり方（1 きれい 0 端 -1 別の図形）"""
    o=[]; ok=0; miss=0; n0=0
    while n0<90:
        n0+=1; p1=p+u*ST; m=cut(p1,u); m=[q for q in m if max(q[0],-q[1],0)<.09]
        if not m:
            miss+=1; p=p1
            if miss>1: return o,0
            continue
        miss=0; q=min(m,key=lambda q:abs(q[0]+q[1])); w=q[1]-q[0]; n=np.array([-u[1],u[0]])
        if w>.36: return o,-1
        if .125<w<.19:
            s=(q[0]+q[1])/2; ok+=1; i=q[2]; du=d_[i]*(1 if d_[i]@u>0 else -1)
            if du@u>.97 and L[i].max()>.6: u=u*.5+du*.5; u/=np.hypot(*u)
        else: ok=0; s=min(0,q[1]+.0-.0-(-.075)) if q[0]<-.075 and q[1]<.075 else max(0,q[0]-(-.075)) if q[0]>-.075 and q[1]>.075 else 0; s=(max(-.09,q[0]+.075) if q[0]<-.075 else min(.09,q[1]-.075) if q[1]>.075 else 0)
        p=p1+n*np.clip(s,-.03,.03); o.append((p[0],p[1],q[2],w))
        if ok>=4: return o[:-1],1
    return o,-1
NR={}; new=[]; dele=np.zeros(len(B),bool); done={}; st=np.zeros(6,int)
def iny(p,i):
    a,b,c=B[i]; M=np.array([[b[0]-a[0],c[0]-a[0]],[b[2]-a[2],c[2]-a[2]]]); dt=np.linalg.det(M)
    if abs(dt)<1e-6: return float(B[i][:,1].mean())
    e=np.linalg.solve(M,[p[0]-a[0],p[1]-a[2]]); return float(np.clip(a[1]+e[0]*(b[1]-a[1])+e[1]*(c[1]-a[1]),B[i][:,1].min(),B[i][:,1].max()))
def dp(Q,tol):
    a,b=Q[0],Q[-1]; e=b-a; l=np.hypot(*e)
    if len(Q)<3 or l<1e-6: return [0,len(Q)-1]
    h=np.abs((Q[:,0]-a[0])*e[1]-(Q[:,1]-a[1])*e[0])/l; k=int(h.argmax())
    if h[k]<=tol: return [0,len(Q)-1]
    x=dp(Q[:k+1],tol); y=dp(Q[k:],tol); return x+[k+v for v in y[1:]]
ix=np.nonzero(bad)[0]; ix=ix[np.argsort(-L[t[ix%len(t)]].max(1))]; skip=0
for x in ix.tolist():
    p0=X[x]; u=U[x]
    if dele[t[x%len(t)]]: skip+=1; continue
    z_=NR.get((int(p0[0]//2),int(p0[1]//2)),())
    if any(((p0-a_)@e_>-.05) and ((p0-a_)@e_<l_n+.05) and abs((p0[0]-a_[0])*e_[1]-(p0[1]-a_[1])*e_[0])<.09 for a_,e_,l_n in z_): skip+=1; continue
    a,ea=trace(p0-u*.0,u); b,eb=trace(p0,-u); m=cut(p0,u); m=[q for q in m if max(q[0],-q[1],0)<.09]
    if not m: st[0]+=1; continue
    q=min(m,key=lambda q:abs(q[0]+q[1])); O=b[::-1]+[(p0[0],p0[1],q[2],q[1]-q[0])]+a; Q=np.array([[v[0],v[1]] for v in O])
    if len(O)<3: st[1]+=1; continue
    if len(Q)>6: Z=np.pad(Q,((3,3),(0,0)),mode='edge'); Z=sum(Z[i:i+len(Q)] for i in range(7))/7; Q=np.vstack([Q[:1],Z[1:-1],Q[-1:]])
    if ea==0 and eb==0:      # 両方とも端: まわりの線の向きの 1 本
        ii=dp(Q,.07)
    else:
        k=len(b); cl=np.array([.125<v[3]<.19 for v in O]); f=np.nonzero(cl)[0]
        if ea==1 and eb==1: ii=dp(Q,.05)
        else: ii=dp(Q,.06)
    ln_=np.hypot(*(np.diff(Q[ii],axis=0).T)).sum()
    if ln_<.5: st[2]+=1; continue
    R=Q[ii].copy(); y=[iny(Q[i],O[i][2]) for i in ii]
    # 端は線の端まで届かせる
    e0=(R[0]-R[1])/np.hypot(*(R[0]-R[1])); e1=(R[-1]-R[-2])/np.hypot(*(R[-1]-R[-2]))
    if eb==0: R[0]=R[0]+e0*.1
    if ea==0: R[-1]=R[-1]+e1*.1
    dr=np.diff(R,axis=0); dr/=np.hypot(dr[:,0],dr[:,1])[:,None]
    if len(dr)>1 and (np.sum(dr[1:]*dr[:-1],1)<.8).any(): st[3]+=1; continue
    N=np.vstack([dr[:1],(dr[1:]+dr[:-1]),dr[-1:]]); N/=np.hypot(N[:,0],N[:,1])[:,None]; N=np.stack([-N[:,1],N[:,0]],1)*.075; l_,r_=R+N,R-N
    # 置きかえる物: 帯の中に収まる三角形
    s=set()
    for v in Q[::3]:
        for i in(-1,0,1):
            for k in(-1,0,1): s.update(g.get((int(np.floor(v[0]/G))+i,int(np.floor(v[1]/G))+k),()))
    s=np.array([i for i in s if not dele[i]],int); V=P2[s].reshape(-1,2); h=np.full(len(V),9.)
    for a_,b_ in zip(R[:-1],R[1:]):
        e=b_-a_; l=np.hypot(*e); f=np.clip(((V-a_)@e)/l**2,-.08/l,1+.08/l); h=np.minimum(h,np.hypot(*(V-a_-f[:,None]*e).T))
    q=s[(h.reshape(-1,3)<.125).all(1)&(w_[s]<.2)]; dele[q]=True
    for i in range(len(R)-1):
        c=[(l_[i],y[i]),(r_[i],y[i]),(r_[i+1],y[i+1]),(l_[i+1],y[i+1])]; c=[np.array([v[0],h_,v[1]]) for v,h_ in c]; new+= [[c[0],c[1],c[2]],[c[0],c[2],c[3]]]
    st[5]+=1
    for a_,b_ in zip(R[:-1],R[1:]):
        l=np.hypot(*(b_-a_)); e=(b_-a_)/l
        for k in {(int(v[0]//2)+i,int(v[1]//2)+j2) for v in (a_+f*(b_-a_) for f in np.linspace(0,1,int(l)+2)) for i in(-1,0,1) for j2 in(-1,0,1)}: NR.setdefault(k,[]).append((a_,e,l))
B2=np.concatenate([B[~dele],np.array(new)]) if new else B; print("直した線",st[5],"見送り",st[:5].tolist(),"消した三角形",int(dele.sum()),"足した三角形",len(new))
if "fix" in sys.argv: marksio.save(D,B2)
