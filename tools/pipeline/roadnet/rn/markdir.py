"""縦の白線（幅 8〜32cm）で、すぐ横の車線と向きが合わない所と、四角の片方の三角形だけが残った所を数える: python3 markdir.py DATA [一覧.json]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio,ln
D=sys.argv[1]; B=marksio.load(D); n=len(B); r=np.arange(n); E=B[:,(1,2,0)][:,:,[0,2]]-B[:,:,[0,2]]; L=np.hypot(E[...,0],E[...,1]); o=np.argsort(L,1); w=np.abs(E[:,0,0]*E[:,1,1]-E[:,0,1]*E[:,1,0])/np.maximum(L.max(1),1e-9)
K=np.round(B[:,:,0]*50).astype(np.int64)*4000037+np.round(B[:,:,2]*50).astype(np.int64)
# 対角線（いちばん長い辺）の相手がいるか: 辺の真ん中の点を 6cm の升で探す
j=o[:,2]; md=(B[r,j]+B[r,(j+1)%3])/2; ar=np.where(E[:,0,0]*E[:,1,1]-E[:,0,1]*E[:,1,0]>0,1,-1); thin=(w>.05)&(w<.33)&(L.max(1)>.5)&(L.min(1)<.4)
cen=B.mean(1); G=.5; ce=lambda p:np.floor(p[:,0]/G).astype(np.int64)*4000037+np.floor(p[:,2]/G).astype(np.int64)
I=np.nonzero(thin)[0]; k=ce(md[I]); s=np.argsort(k,kind="stable"); ks=k[s]; has=np.zeros(len(I),bool)
for a in(-1,0,1):
    for b in(-1,0,1):
        t=k+a*4000037+b; i=np.searchsorted(ks,t); e=np.searchsorted(ks,t,"right")
        for q in range(int((e-i).max())):
            x=np.nonzero((i+q<e))[0]; y=s[i[x]+q]; g=(x!=y); x,y=x[g],y[g]; dd=np.hypot(md[I[x],0]-md[I[y],0],md[I[x],2]-md[I[y],2]); has[x[(dd<.06)&(np.abs(L[I[x]].max(1)-L[I[y]].max(1))<.08)&(np.hypot(*(cen[I[x]]-cen[I[y]])[:,[0,2]].T)>.01)]]=True
lone=I[~has]
T=ln.load(D); P=[];U=[];C=[]
for a in T["lanes"]:
    if a.get("na"): continue
    p=a["p"][:,[0,2]]; d=np.hypot(*np.diff(p,axis=0).T); s_=np.r_[0,np.cumsum(d)]; m=max(2,int(s_[-1]/1.5)+1); t=np.linspace(0,s_[-1],m); q=np.stack([np.interp(t,s_,p[:,k_]) for k_ in(0,1)],1); u=np.gradient(q,axis=0); u/=np.hypot(*u.T)[:,None]+1e-9; P.append(q);U.append(u);C.append(np.full(m,a["c"] in "tps"))
P,U,C=map(np.concatenate,(P,U,C)); G2=3.; kc=np.floor(P[:,0]/G2).astype(np.int64)*100003+np.floor(P[:,1]/G2).astype(np.int64); so=np.argsort(kc); ks=kc[so]
def near(X):
    bd=np.full(len(X),9e9); bi=np.zeros(len(X),int); kx=np.floor(X[:,0]/G2).astype(np.int64)*100003+np.floor(X[:,1]/G2).astype(np.int64)
    for a in(-1,0,1):
        for b in(-1,0,1):
            t=kx+a*100003+b; i=np.searchsorted(ks,t); e=np.searchsorted(ks,t,"right")
            for q in range(int((e-i).max()) if len(X) else 0):
                x=np.nonzero(i+q<e)[0]; y=so[i[x]+q]; d=np.hypot(*(X[x]-P[y]).T); g=d<bd[x]; bd[x[g]]=d[g]; bi[x[g]]=y[g]
    return bd,bi
e2=o[:,1]; dirn=E[r,e2]/np.maximum(L[r,e2],1e-9)[:,None]; ln_=I[L[I,e2[I]]>.8]; bd,bi=near(cen[ln_][:,[0,2]]); ang=np.degrees(np.arccos(np.clip(np.abs((dirn[ln_]*U[bi]).sum(1)),0,1))); ok=(bd<3.2)&(bd>.9); lon=ok&(ang<25)
for nm,m in(("大通り",C[bi]),("細い道",~C[bi])): q=lon&m; print(nm,"縦の線の三角形",int(q.sum()),"向きのずれ >3°,>5°,>8°,>12°",[int((q&(ang>t)).sum()) for t in(3,5,8,12)],"長さ m",[round(float(L[ln_[q&(ang>t)],e2[ln_[q&(ang>t)]]].sum()/2)) for t in(3,5,8,12)])
b2,i2=near(cen[lone][:,[0,2]]); print("片方だけの三角形",len(lone),"大通り",int((C[i2]&(b2<5)).sum()))
if len(sys.argv)>2: json.dump(dict(lone=lone.tolist(),turn=[[round(float(cen[t,0]),1),round(float(cen[t,2]),1),round(float(a_),1)] for t,a_ in zip(ln_[lon&C[bi]&(ang>5)],ang[lon&C[bi]&(ang>5)])]),open(sys.argv[2],"w"))
arw=set(); q=np.round(B[:,:,[0,2]].reshape(-1,2)/.03).astype(np.int64); kk=q[:,0]*4000037+q[:,1]; uq,inv=np.unique(kk,return_inverse=True); inv=inv.reshape(-1,3); lab=np.arange(len(uq))
for _ in range(400):
    m_=lab[inv].min(1); n2=lab.copy(); [np.minimum.at(n2,inv[:,a],m_) for a in range(3)]; n2=n2[n2]
    if (n2==lab).all(): break
    lab=n2
cc=lab[inv[:,0]]; wd=np.zeros(len(uq),bool); wd[cc[w>.33]]=True; isarrow=wd[cc]
on=(bd<.6)&(ang<30)&~isarrow[ln_]; X=cen[ln_[on]]; print("車線の真ん中を走る縦の線: 三角形",int(on.sum()),"大通り",int((on&C[bi]).sum()),"長さ m",round(float(L[ln_[on],e2[ln_[on]]].sum()/2)),"大通り",round(float(L[ln_[on&C[bi]],e2[ln_[on&C[bi]]]].sum()/2)),"場所(10m)",len({(int(a//10),int(b//10)) for a,_,b in X[C[bi[on]]]}))
if len(sys.argv)>2: J=json.load(open(sys.argv[2])); J["on"]=[[round(float(x[0]),1),round(float(x[2]),1),round(float(a),1),bool(c)] for x,a,c in zip(X,ang[on],C[bi[on]])]; json.dump(J,open(sys.argv[2],"w"))
hd=cen[w>.33][:,[0,2]]; Gh=4.; kh=lambda p:np.floor(p[:,0]/Gh).astype(np.int64)*100003+np.floor(p[:,1]/Gh).astype(np.int64); Hs=np.unique(np.concatenate([kh(hd+np.array([a*Gh,b*Gh])) for a in(-1,0,1) for b in(-1,0,1)])); far=~np.isin(kh(X[:,[0,2]]),Hs); mg=C[bi[on]]&far
print("矢印を除くと: 大通り",int(mg.sum()),"長さ m",round(float(L[ln_[on],e2[ln_[on]]][mg].sum()/2)),"場所",len({(int(a//15),int(b//15)) for a,_,b in X[mg]}))
if len(sys.argv)>2: J=json.load(open(sys.argv[2])); J["on"]=[[round(float(x[0]),1),round(float(x[2]),1),round(float(a),1),True] for x,a in zip(X[mg],ang[on][mg])]; json.dump(J,open(sys.argv[2],"w"))
