"""橋の床版の外に浮く歩道の切れ端と、床版の車道の上に出る歩道の切れ端を消す: python3 deckwalk.py ND SHOWN.npz GDIR [fix]
画面に出る形で探し、同じ x・z の元の三角形（geo_road の paving・island）を潰す"""
import os,sys,json,zlib,base64,collections,numpy as np
sys.path[:0]=['/home/claude/tl']; D,S_,G=sys.argv[1:4]; z=np.load(S_); V=z["v"];M=z["m"];K=z["k"]; g=json.load(open(G+"/g.json")); h=np.fromfile(G+"/g.f32","f4").reshape(g["nz"],g["nx"]); B=json.load(open(D+"/bridges.json"))["b"]
u=np.nonzero((M==1)&(K==1)|(M==2)&(K==1))[0]; T=V[u].astype(float); c=T.mean(1); gy=h[((c[:,2]-g["z0"])/4).round().astype(int).clip(0,g["nz"]-1),((c[:,0]-g["x0"])/4).round().astype(int).clip(0,g["nx"]-1)]; st=np.zeros(len(u),int); ex=collections.defaultdict(list)
for bi,b in enumerate(B):
    p=np.array(b["p"]).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; wl=np.array(b["wl"])/100; wr=np.array(b["wr"])/100; sl=np.array(b.get("sl") or [0]*len(p))/100; sr=np.array(b.get("sr") or [0]*len(p))/100
    k=np.nonzero((c[:,0]>p[:,0].min()-8)&(c[:,0]<p[:,0].max()+8)&(c[:,2]>p[:,2].min()-8)&(c[:,2]<p[:,2].max()+8))[0]
    if not len(k): continue
    d=c[k][:,None,[0,2]]-p[None][:,:,[0,2]]; j=np.hypot(d[...,0],d[...,1]).argmin(1); d=d[np.arange(len(k)),j]; al=np.abs((d*t[j]).sum(1)); la=d[:,0]*-t[j,1]+d[:,1]*t[j,0]; ok=(al<2.2)&(j>0)&(j<len(p)-1)&(np.abs(c[k,1]-p[j,1])<.9)
    IL=np.where(sl[j]>0,sl[j],wl[j]); IR=np.where(sr[j]>0,sr[j],wr[j]); out=ok&((la>wl[j]-.05)&(la<wl[j]+6)|(la<-wr[j]+.05)&(la>-wr[j]-6))&(gy[k]<c[k,1]-1.5); inn=ok&(la<IL-.5)&(la>-IR+.5)
    st[k[out]]=1; st[k[inn&(st[k]==0)]]=2; 
    if out.any() or inn.any(): ex[b.get("n") or "?"].append((int(out.sum()),int(inn.sum()),c[k[np.nonzero(out|inn)[0][0]],[0,2]].round().tolist()))
import ln; T_=ln.load(D); LP=[]
for q in T_["lanes"]:
    if q.get("na"): continue
    p=q["p"]; s_=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s_[-1]+.5,.5); LP.append(np.stack([np.interp(t,s_,p[:,k]) for k in range(3)],1))
LP=np.vstack(LP); kk=(np.floor(LP[:,0]/2)*100000+np.floor(LP[:,2]/2)).astype(np.int64); od=np.argsort(kk); kk=kk[od]; LP=LP[od]
in0=(st==2)&(M[u]==1)
for i in np.nonzero(st==2)[0]:      # 車が走る所（車線の中心から 1.5m）に出ている歩道だけ。中央帯は残す
    ok=False
    if M[u[i]]==1:
        for q in np.vstack([c[i][None],T[i]]):
            for a in(-1,0,1):
                k0=(int(q[0]//2)+a)*100000+int(q[2]//2)-1; e=LP[np.searchsorted(kk,k0):np.searchsorted(kk,k0+2,"right")]
                if len(e) and ((np.hypot(e[:,0]-q[0],e[:,2]-q[2])<1.5)&(np.abs(e[:,1]-q[1])<1)).any(): ok=True; break
            if ok: break
    if not ok: st[i]=0
A=lambda q:np.abs((q[:,1,0]-q[:,0,0])*(q[:,2,2]-q[:,0,2])-(q[:,1,2]-q[:,0,2])*(q[:,2,0]-q[:,0,0]))/2
# 外に浮く物は、小さなかたまりだけ（となりの道の歩道を消さない）
par={}; key=lambda v:tuple(np.round(v[[0,2]]*10).astype(int))
def fd(a):
    while par.setdefault(a,a)!=a: par[a]=par[par[a]]; a=par[a]
    return a
near=np.nonzero(np.isin((c[:,0]//40*1000+c[:,2]//40).astype(int),np.unique((c[(st==1)|in0][:,0]//40*1000+c[(st==1)|in0][:,2]//40).astype(int))))[0]
for i in near: a=[fd(key(v)) for v in T[i]]; par[a[1]]=a[0]; par[fd(a[2])]=fd(a[0])
sz=collections.Counter(); ot=collections.Counter(); ar=A(T)
io=collections.Counter()
for i in near: r=fd(key(T[i,0])); sz[r]+=ar[i]; ot[r]+=ar[i]*(st[i]==1); io[r]+=ar[i]*in0[i]
for i in near:
    r=fd(key(T[i,0]))
    if in0[i] and sz[r]<20 and io[r]>.6*sz[r]: st[i]=2      # 床版の車道の上に、小さな歩道の切れ端だけがぽつんとある所
for i in near:
    if st[i]==1:
        r=fd(key(T[i,0]))
        if ot[r]<sz[r]*.7 or sz[r]>60: st[i]=3   # 長く続く歩道は、橋の歩道そのものなので残す
print("床版の外に浮く",int((st==1).sum()),"m2",ar[st==1].sum().round(1),"大きな歩道の一部なので残す",ar[st==3].sum().round(1),"車道の上に出る",int((st==2).sum()),"m2",ar[st==2].sum().round(1)); print(sorted(((k,v[:2]) for k,v in ex.items()),key=lambda q:-q[1][0][0])[:14])
kill=np.isin(st,(1,2)); KS={tuple(np.sort(np.round(t[:,0]*20).astype(int)).tolist()+np.sort(np.round(t[:,2]*20).astype(int)).tolist()) for t in T[kill]}; np.save(G+"/deckwalk.npy",T[kill])
if "fix" in sys.argv:
    s=json.load(open(D+"/scene.json")); F=s["files"]; by=collections.defaultdict(list); [by[q["file"]].append(q) for q in s["chunks"] if q["file"].startswith("road@") and q["layer"]=="road" and q["mat"] in("paving","island")]; n=0; cc=T[kill].mean(1)
    for f,L in by.items():
        fn=D+"/"+F[f]["file"]; X=None; ch=False
        for q in L:
            o=np.array(q["origin"]); 
            if X is None: X=bytearray(zlib.decompress(base64.b64decode(open(fn).read().strip())))
            P=np.frombuffer(X,np.int16,q["count"]*3,q["pos"]).reshape(-1,3,3).copy(); W=P*q["scale"]+o; m=np.zeros(len(P),bool); lo,hi=W.min((0,1)),W.max((0,1)); 
            if not np.any((cc[:,0]>lo[0]-1)&(cc[:,0]<hi[0]+1)&(cc[:,2]>lo[2]-1)&(cc[:,2]<hi[2]+1)): continue
            a=np.sort(np.round(W[:,:,0]*20).astype(int),1); b=np.sort(np.round(W[:,:,2]*20).astype(int),1)
            for d in(0,): m|=np.array([tuple(x.tolist()+y.tolist()) in KS for x,y in zip(a,b)])
            if m.any(): P[m,1]=P[m,0]; P[m,2]=P[m,0]; X[q["pos"]:q["pos"]+q["count"]*6]=P.astype("<i2").tobytes(); n+=int(m.sum()); ch=True
        if ch: open(fn,"w").write(base64.b64encode(zlib.compress(bytes(X),9)).decode())
    print("潰した三角形",n,"/",len(KS))
