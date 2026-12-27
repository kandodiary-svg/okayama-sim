"""大通りが途中で切れている所をつなぐ: 巌井野田線 (-1815,-243)、岡山赤穂線の立体交差 (3597,-1965)、山陽本線の下 (2410,-1795)、岡山西バイパスの下 (-3120,4108)、
川入巌井線の橋（地図の端まで）、(6643,700) の高架下: python3 opengap.py DATA NPZ（yfix.py の後の dec.py）"""
import sys; GD=sys.argv[1]; NP_=sys.argv[2]; sys.argv=["x",GD,"/dev/null","0","1"]
exec(open("/home/claude/tl/rn/dub.py").read().split("\nif __name__")[0]); sys.path.insert(0,"/home/claude/tl/rn"); from lnio import save; import osmx
z_=np.load(NP_); V_=z_["v"][z_["m"]<=2].astype(float)
B0,B1,B2,B3=V_[...,0].min(1),V_[...,0].max(1),V_[...,2].min(1),V_[...,2].max(1)
def surf(P):
    """元の高さにいちばん近い路面の高さ"""
    o=[]; q=np.nonzero((B0<=P[:,0].max())&(B1>=P[:,0].min())&(B2<=P[:,2].max())&(B3>=P[:,2].min()))[0]; v0,b0,b1,b2,b3=V_[q],B0[q],B1[q],B2[q],B3[q]
    for x,y,z in P:
        T_=v0[(b0<=x)&(b1>=x)&(b2<=z)&(b3>=z)]; h=[]
        for a,b,c in T_:
            d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2])
            if abs(d)<1e-6: continue
            u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d; w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d
            if u>=0 and w>=0 and u+w<=1: h.append(u*a[1]+w*b[1]+(1-u-w)*c[1])
        h=[q for q in h if abs(q-y)<1.3]; o.append(min(h,key=lambda q:abs(q-y)) if h else np.nan)
    o=np.array(o); k=~np.isnan(o); i=np.arange(len(o)); o=np.interp(i,i[k],o[k]) if k.any() else P[:,1].copy(); o[0],o[-1]=P[0,1],P[-1,1]
    for _ in range(6): o[1:-1]=o[1:-1]*.5+(o[:-2]+o[2:])*.25
    return o
_w=np.nonzero((B0<=-3780)&(B2<900)&(B3>650))[0]; Vw=V_[_w]
def surf1(x,y,z):
    T_=Vw[(B0[_w]<=x)&(B1[_w]>=x)&(B2[_w]<=z)&(B3[_w]>=z)]; h=[]
    for a,b,c in T_:
        d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2])
        if abs(d)<1e-6: continue
        u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d; w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d
        if u>=0 and w>=0 and u+w<=1: h.append(u*a[1]+w*b[1]+(1-u-w)*c[1])
    h=[q for q in h if abs(q-y)<1.]; return min(h,key=lambda q:abs(q-y)) if h else y
new={}; LP=lambda i:new.get(("lanes",i),L[i]["p"]); JC=J["conns"]; JL=J["lanes"]
def trim(i,a=0,b=0): p=LP(i); new[("lanes",i)]=cut(p,b,al(p)[-1]-a)
def link(a,b,k,node,v=None,w=None,old=None,nw=0):
    p,q=LP(a),LP(b); h=hside(p,al(p),al(p)[-1],-1); g=hside(q,al(q),0,1); P,Q=p[-1][[0,2]],q[0][[0,2]]
    for R in(400,200,100,60,40,25,18,12,9,7,6,5.2,4.9):
        c=[x for x in csc(P,np.arctan2(h[1],h[0]),Q,np.arctan2(g[1],g[0]),R) if x[0]<np.hypot(*(Q-P))*1.6]
        if c: break
    n,_=rsm(c[0][1],1.); d=np.r_[0,np.cumsum(np.hypot(*np.diff(n,axis=0).T))]; X=np.stack([n[:,0],p[-1,1]+(q[0,1]-p[-1,1])*d/d[-1],n[:,1]],1); X[:,1]=surf(X); X[0]=p[-1]; X[-1]=q[0]
    e={"a":a,"b":b,"k":k,"v":v or min(L[a]["v"],L[b]["v"]),"node":node}
    if w: e["w"]=1
    if old is None: JC.append(e); C.append(dict(e,p=X)); j=len(JC)-1
    else: j=old; JC[j].update(e); JC[j].pop("na",None)
    new[("conns",j)]=X; print("つなぐ",a,b,k,"R",R,"長さ",round(float(d[-1])),"高さ",X[[0,len(X)//2,-1],1].round(1).tolist(),"路外",offs(X,.9)); return j
def opn(i,dep=0):
    if JL[i].pop("na",None): print("  開ける",i)
    for j,c in enumerate(C):
        if c["b"]==i and dep<4 and JL[c["a"]].get("na") and JL[c["a"]]["c"] in "tps" and all(b==i or JL[b].get("na") for b in [q["b"] for q in C if q["a"]==c["a"]]): opn(c["a"],dep+1)
N="4656736324"
trim(21098,a=6); trim(20212,b=6); trim(6711,b=6.5); trim(8316,a=6); fi=lambda a,b:next(j for j,c in enumerate(C) if c["a"]==a and c["b"]==b)
link(8316,29641,"s",N); link(9581,6711,"s",N); link(21098,29641,"r",N); link(21098,6711,"l",N,old=fi(21098,6711)); link(8316,20212,"r",N,old=fi(8316,20212)); link(9581,20212,"l",N); opn(9581)
link(12783,30618,"s","xg1",w=1); link(12784,30619,"s","xg1",w=1); link(44285,32121,"s","xg2",w=1); link(44286,32122,"s","xg2",w=1); [opn(i) for i in(12783,12784,44285,44286)]
link(27354,35880,"s","xg3",w=1); link(23269,2935,"s","xg4",w=1); opn(27354); opn(23269)
link(21400,46363,"s","xg5",w=1); link(46363,14092,"s","1479182700"); link(33352,45657,"s","1479182700"); link(45657,32627,"s","xg6",w=1); [opn(i) for i in(46363,45657,21400)]
for j in(37208,5775): JC[j].pop("na",None); p=C[j]["p"].copy(); p[:,1]=np.linspace(p[0,1],p[-1,1],len(p)); new[("conns",j)]=p
for i in(34650,46583):   # 高架の下: 平らにした路面へ
    p=LP(i).copy(); y=p[:,1]; p[:,1]=surf(np.c_[p[:,0],np.minimum(y,2.2),p[:,2]]); p[0,1]=min(p[0,1],1.9) if i==34650 else p[0,1]; p[-1,1]=min(p[-1,1],1.95) if i==46583 else p[-1,1]; new[("lanes",i)]=p
for j,c in enumerate(C):  # つなぎ目の高さ
    for e,m,s in((c["a"],-1,0),(c["b"],0,-1)):
        if e in(34650,46583):
            q=new.get(("conns",j),c["p"]).copy(); dy=LP(e)[m,1]-q[s,1]
            if abs(dy)>.02: d=al(q); f=(1-d/d[-1]) if s==0 else d/d[-1]; q[:,1]+=dy*f; new[("conns",j)]=q
# 川入巌井線の橋: 地図の端まで
W_,_=osmx.load()
def way(a,b): return next(np.array(w["xy"],float) for w in W_ if w["tags"].get("name")=="川入巌井線" and w["tags"].get("bridge") and np.hypot(*(np.array(w["xy"][0])-a))<4 and np.hypot(*(np.array(w["xy"][-1])-b))<4)
def ext(i,w,end):   # w: 進む向きの道の中心線
    p=LP(i); d=np.r_[0,np.cumsum(np.hypot(*np.diff(w,axis=0).T))]; u=np.arange(0,d[-1],2.); x=np.stack([np.interp(u,d,w[:,k]) for k in(0,1)],1)
    for _ in range(40): x[1:-1]=x[1:-1]*.5+(x[:-2]+x[2:])*.25
    t=np.gradient(x,axis=0); t/=np.hypot(*t.T)[:,None]; n=np.stack([-t[:,1],t[:,0]],1); e=p[-1 if end else 0][[0,2]]; k=int(np.hypot(*(x-e).T).argmin()); o=(e-x[k])@n[k]; x=x+n*o; x=x[(x[:,0]>-4042)&((x[:,0]<e[0]-3))]; y=np.full(len(x),p[-1 if end else 0,1])
    X=np.stack([x[:,0],y,x[:,1]],1); r=range(len(X)) if end else range(len(X)-1,-1,-1); yy=p[-1 if end else 0,1]
    for q in r: h=surf1(X[q,0],yy,X[q,2]); yy=h; X[q,1]=yy
    Y=X[:,1]
    for _ in range(10): Y[1:-1]=Y[1:-1]*.5+(Y[:-2]+Y[2:])*.25
    Z=np.vstack([p,X]) if end else np.vstack([X,p]); new[("lanes",i)]=Z; s=JL[i].get("sig")
    if s and not end: s["s"]=round(s["s"]+al(Z)[-1]-al(p)[-1],2)
    print("延ばす",i,round(al(p)[-1]),"→",round(al(Z)[-1]),"高さ",X[[0,-1],1].round(1).tolist(),"路外",offs(Z,.9))
w1=way((-3790,734),(-4058,831)); w2=way((-4058,821),(-3789,726)); ext(20725,w1,1); ext(20726,w1,1); ext(44603,w2,0); ext(44604,w2,0); opn(20725); opn(20726)
save(GD,J,new); print("線",len(new))
