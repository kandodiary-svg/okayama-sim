"""街の端の手前で切れていた大通りの車線を、道の絵の端まで延ばす（国道2号の西、国道2号の東、国道250号、岡山赤穂線）: python3 ext2.py DATA NPZ"""
import re
S=open("/home/claude/tl/rn/opengap.py").read().split('"""',2)[2].split('N="4656736324"')[0]; exec(S)
import marksio
W_,_=osmx.load(); XMAX,ZMAX=7306.5,4430.5
def way(ref,a,b): return next(np.array(w["xy"],float) for w in W_ if w["tags"].get("ref")==ref and np.hypot(*(np.array(w["xy"][0])-a))<4 and np.hypot(*(np.array(w["xy"][-1])-b))<4)
def line(w): d=np.r_[0,np.cumsum(np.hypot(*np.diff(w,axis=0).T))]; u=np.arange(0,d[-1],2.); x=np.stack([np.interp(u,d,w[:,k]) for k in(0,1)],1); [x.__setitem__(slice(1,-1),x[1:-1]*.5+(x[:-2]+x[2:])*.25) for _ in range(40)]; return x
def nrm(x): t=np.gradient(x,axis=0); t/=np.hypot(*t.T)[:,None]; return np.stack([-t[:,1],t[:,0]],1)   # 進む向きの右
inb=lambda x:x[(x[:,0]<XMAX)&(x[:,1]<ZMAX)]
def hy(x,y0,rev=False):
    global Vw,_w
    _w=np.nonzero((B0<=x[:,0].max()+2)&(B1>=x[:,0].min()-2)&(B2<=x[:,1].max()+2)&(B3>=x[:,1].min()-2))[0]; Vw=V_[_w]; r=range(len(x)-1,-1,-1) if rev else range(len(x)); y=np.zeros(len(x)); h=y0
    for q in r: h=surf1(x[q,0],h,x[q,1]); y[q]=h
    for _ in range(10): y[1:-1]=y[1:-1]*.5+(y[:-2]+y[2:])*.25
    return np.stack([x[:,0],y,x[:,1]],1)
def ext(i,w,end,off=None):
    """車線 i を、進む向きの中心線 w に沿って延ばす"""
    p=LP(i); x=line(w); n=nrm(x); e=p[-1 if end else 0][[0,2]]; k=int(np.hypot(*(x-e).T).argmin()); o0=(e-x[k])@n[k]; s=np.abs(np.arange(len(x))-k)*2.; o=o0+(off or 0)*np.clip(s/45,0,1); o=np.broadcast_to(o,len(x)); x=x+n*o[:,None]; x=x[k+2:] if end else x[:max(0,k-1)]; x=inb(x); X=hy(x,p[-1 if end else 0,1],not end)
    Z=np.vstack([p,X]) if end else np.vstack([X,p]); new[("lanes",i)]=Z; s=JL[i].get("sig")
    if s and not end: s["s"]=round(s["s"]+al(Z)[-1]-al(p)[-1],2)
    JL[i].pop("na",None); print("延ばす",i,round(al(p)[-1]),"→",round(al(Z)[-1]),"端",X[-1 if end else 0].round(1).tolist(),"路外",offs(Z,.9)); return Z
def add(w,off,a,b,y0,rev,like,k,fr,to):
    """中心線 w の右 off の所に新しい車線。a, b: 始めと終わりを切る長さ"""
    x=line(w); x=x+nrm(x)*off; d=np.r_[0,np.cumsum(np.hypot(*np.diff(x,axis=0).T))]; x=x[(d>=a)&(d<=d[-1]-b)]; x=inb(x); X=hy(x,y0,rev); i=len(JL); e=dict(JL[like]); e.update(n=3,k=k,fr=fr,to=to,sig=None); e.pop("lk",None); e.pop("na",None); JL.append(e); L.append(dict(e,p=X)); LD.append(al(X)); new[("lanes",i)]=X; print("新しい車線",i,round(al(X)[-1]),X[[0,-1]].round(1).tolist(),"路外",offs(X,.9)); return i
n0=len(JL)
# 国道250号、岡山赤穂線、国道2号の東（1 本の道の両側、または片側ずつ）
w=way("250",(7104,-2183),(7566,-2508)); ext(17045,w,1,.55); ext(48910,w[::-1],0)
w=way("96",(6245,-3521),(8241,-6023)); ext(33144,w,1); ext(34697,w[::-1],0); 
w=way("2",(7286,2722),(7692,2733)); [ext(i,w,1) for i in(12104,12105)]
w=way("2",(7692,2742),(7286,2731)); E2=[i for i,l in enumerate(L) if l["c"]=="t" and abs(l["p"][0,0]-7286)<4 and 2715<l["p"][0,2]<2745]; print(E2); [ext(i,w,0) for i in E2]
# 国道2号の西: 3 車線ずつ
w=way("2",(-3411,4381),(-5687,5114)); W=[add(w,3.1*(1-k)*1.0,30,0,3.0,False,45906,k,"xw1","xw0") for k in range(3)]   # k=0 が左? → 右 off
w2=way("2",(-5690,5101),(-3421,4373)); 
x=line(w2); E=[]
for k in range(3): E.append(add(w2,1.0+3.1*(1-k),0,30,2.9,True,12021,k,"xe0","xe1"))
print("W",W,"E",E); json.dump([W,E],open("/tmp/w/ext2.json","w"))
for i in W+E: print(i,L[i]["p"][[0,-1]].round(1).tolist())
WR,WM,WL=W; ER,EM,EL=E
[trim(i,a=2) for i in(12889,12890)]
link(12889,WR,"s","xw1",w=1); link(12890,WM,"s","xw1",w=1); j=link(45906,WM,"s","xw1"); JC[j]["mg"]=1; link(45907,WL,"s","xw1",w=1)
link(ER,12021,"s","xe1",w=1); link(EM,12022,"s","xe1",w=1); link(EL,22062,"l","xe1",w=1); JC[-1]["k"]="s"
d=len(JL)-n0; J["x"]=[[i+d if i>=n0 else i for i in x] for x in J["x"]]
for a,b in((22800,47600),(12032,38741),(38052,28842),(48612,45573),(28851,39101),(23527,44221),(12077,26572),(10139,4786),(35146,37106),(45899,12886)):   # ほぼまっすぐなのに、曲がる線とされていた所
    for c in JC:
        if c["a"]==a and c["b"]==b: c["k"]="s"
save(GD,J,new); print("車線",n0,"→",len(JL),"線",len(new))
