"""車線を動かした後に、車道の上に立つ小物（電柱・標識・柵・架線柱）と木を調べ、clear.json・trees.json へ足す: python3 roadobj.py ND FRN.bin REPO/data [fix]
FRN.bin は、画面なしの試験台で Clear をかけた後の frn・cat の三角形（9 個の座標、層、チャンクの番号）。tools/pipeline/road_clear.py と同じ決まり（車線の中心から 1.2m、車の高さ）"""
import sys,json,numpy as np,collections; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln
D,F,R=sys.argv[1:4]; T=ln.load(D); P=[]; IS=[]
for kk in("lanes","conns"):
    for i,q in enumerate(T[kk]):
        if q.get("na"): continue
        if kk=="conns" and (T["lanes"][q["a"]].get("na") or T["lanes"][q["b"]].get("na")): continue
        p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+.4,.4); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)); IS.append(np.full(len(t),i if kk=="lanes" else -1-i))
P=np.vstack(P); IS=np.concatenate(IS); C=2.; key=lambda x,z:(np.floor(x/C).astype(np.int64)+20000)*100000+np.floor(z/C).astype(np.int64)+20000
K=key(P[:,0],P[:,2]); o=np.argsort(K,kind="stable"); K=K[o]; P=P[o]; IS=IS[o]
def near(X,y0,y1):        # 各点: 高さの合う車線の中心までの水平の近さ
    best=np.full(len(X),9.); bi=np.zeros(len(X),int)
    for a in(-1,0,1):
        for b in(-1,0,1):
            k=key(X[:,0]+a*C,X[:,2]+b*C); l=np.searchsorted(K,k,"left"); r=np.searchsorted(K,k,"right"); n=r-l; m=int(n.max()) if len(n) else 0
            act=np.nonzero(n>0)[0]
            for j in range(m):
                act=act[n[act]>j]; q=l[act]+j; dy=X[act,1]-P[q,1]; d=np.hypot(X[act,0]-P[q,0],X[act,2]-P[q,2]); d=np.where((dy>y0[act])&(dy<y1[act]),d,9.); u=d<best[act]; best[act[u]]=d[u]; bi[act[u]]=q[u]
    return best,bi
S=json.load(open(R+"/scene.json")); CH=S["chunks"]; A=np.fromfile(F,"f4").reshape(-1,11); V=A[:,:9].reshape(-1,3).astype(float); ci=A[:,10].astype(int); d,b=near(V,np.full(len(V),.25),np.full(len(V),3.)); core=(d<1.2).reshape(-1,3).any(1)
# 橋の床版の上（縁石の 0.35m 内側）は、車線の中心から 2.0m まで
c_=A[:,:9].reshape(-1,3,3).mean(1).astype(float); dk=np.zeros(len(A),bool)
for b_ in json.load(open(D+"/bridges.json"))["b"]:
    p=np.array(b_["p"]).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; w_=[np.where(np.array(b_.get(s_) or [0]*len(p))>0,np.array(b_.get(s_) or [0]*len(p)),np.array(b_[q_]))/100-.35 for s_,q_ in(("sl","wl"),("sr","wr"))]
    k=np.nonzero((c_[:,0]>p[:,0].min()-2)&(c_[:,0]<p[:,0].max()+2)&(c_[:,2]>p[:,2].min()-2)&(c_[:,2]<p[:,2].max()+2))[0]
    if len(k): e=c_[k][:,None,[0,2]]-p[None][:,:,[0,2]]; j=np.hypot(e[...,0],e[...,1]).argmin(1); e=e[np.arange(len(k)),j]; la=e[:,0]*-t[j,1]+e[:,1]*t[j,0]; dk[k]|=(np.abs((e*t[j]).sum(1))<2)&(la<w_[0][j])&(la>-w_[1][j])&(np.abs(c_[k,1]-p[j,1]-1.5)<2)
core|=dk&(d<2.0).reshape(-1,3).any(1); print("橋の上の小物の三角",int((dk&(d<2.0).reshape(-1,3).any(1)).sum())); d2,_=near(V,np.full(len(V),-.5),np.full(len(V),3.5)); band=(d2<1.7).reshape(-1,3).any(1)
clear=json.load(open(R+"/clear.json")); st=collections.Counter(); log=[]
for c in np.unique(ci[core]):
    ch=CH[c]; 
    if ch.get("mat")=="signs": continue
    I=np.nonzero(ci==c)[0]; W=A[I,:9].reshape(-1,3); n=len(I); _,inv=np.unique(np.round(W*200).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); par=np.arange(n)
    def fd(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    first={}
    for v,k in enumerate(inv):
        if k in first: ra,rb=fd(v//3),fd(first[k]); par[ra]=rb
        else: first[k]=v//3
    root=np.array([fd(t) for t in range(n)]); kill=np.zeros(n,bool); deg=(np.ptp(W.reshape(-1,3,3),axis=1).max(1)<1e-4)
    for r in np.unique(root[core[I]]):
        m=root==r; p=W.reshape(-1,3,3)[m].reshape(-1,3); ex=max(np.ptp(p[:,0]),np.ptp(p[:,2])); kill|=m if ex<6 else m&band[I]; st[ch["layer"]+(":物" if ex<6 else ":一部")]+=1; log.append((ch["layer"],ch.get("mat"),round(float(p[:,0].mean()),1),round(float(p[:,2].mean()),1),round(float(ex),1),round(float(np.ptp(p[:,1])),1)))
    kill&=~deg
    if kill.any(): k=f"{ch['file']}:{ch['pos']}"; clear["chunks"][k]=sorted(set(clear["chunks"].get(k,[]))|set(np.nonzero(kill)[0].tolist()))
print("車道の上の小物",dict(st)); print(log[:12])
J=json.load(open(R+"/trees.json")); X=[];ID=[]
g=json.load(open("/home/claude/tl/ground.json")) if False else None
for tk,l in J["tiles"].items():
    for i,t in enumerate(l): X.append((t[0]/10,t[2]/100 if t[2]>-99999 else np.nan,t[1]/10,t[3]/10 if t[3]>0 else(2. if t[7]==2 else 7. if t[7]==1 else 3.))); ID.append((tk,i))
X=np.array(X); nn=np.isnan(X[:,1]); Y=np.c_[X[:,0],np.where(nn,0,X[:,1]),X[:,2]]; lo=np.where(nn,-999,-X[:,3]-.3); hi=np.where(nn,999,2.5)
d,b=near(Y,lo,hi)
for r in(.8,1.0,1.2,1.5,1.8,2.1): print("木 幹が車線の中心から",r,"m 以内",int((d<r).sum()),"（高さの記録なし",int(((d<r)&nn).sum()),"）")
k=np.nonzero(d<1.5)[0]; print([(X[i,[0,2]].tolist(),round(d[i],2),int(IS[b[i]])) for i in k[:12]]); np.savez("/tmp/w/pf/trees.npz",X=X,d=d,li=IS[b])
if "fix" in sys.argv:
    json.dump(clear,open(R+"/clear.json","w"),ensure_ascii=False,separators=(",",":")); rm={ID[i] for i in np.nonzero(d<1.5)[0]}
    for tk in J["tiles"]: J["tiles"][tk]=[t for i,t in enumerate(J["tiles"][tk]) if (tk,i) not in rm]
    json.dump(J,open(R+"/trees.json","w"),ensure_ascii=False,separators=(",",":")); print("消した木",len(rm))
