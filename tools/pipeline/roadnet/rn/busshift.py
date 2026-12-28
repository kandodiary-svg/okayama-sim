"""車線を少しだけ動かした時、バスの通り道（bus_net.bin・bus_routes.json・bus.json）を同じだけ動かす。
停留所と時刻表の表は作り直さない。大きく動かした時は使わない: python3 busshift.py OLD_DATA NEW_DATA REPO [fix]"""
import sys,json,zlib,os,numpy as np
_a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import tl
A=tl.load(_a[1]); B=tl.load(_a[2]); R=_a[3]+"/data/"; fix="fix" in _a
# v414: 車線の端を詰めたり伸ばしたりした時に、道なりにずれないよう、「前の線のどこを走っていたか」を順に当てはめ、
# 新しい線（同じ車線か、その前後のつなぎ）の一番近い所へ寄せる。停留所へ寄る所（線から 0.3〜2m）は、離れるほど動かさない
def rs(p,st=.4):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(3,int(s[-1]/st)+2); t=np.linspace(0,s[-1],n); q=np.stack([np.interp(t,s,p[:,c]) for c in range(3)],1)
    g=np.gradient(q[:,[0,2]],axis=0); return q,g/np.maximum(np.hypot(*g.T),1e-9)[:,None]
nL=len(A["lanes"]); EA=A["lanes"]+A["conns"]; EB=B["lanes"]+B["conns"]; from collections import defaultdict
same=[len(a["p"])==len(b["p"]) and np.abs(a["p"]-b["p"]).max()<.03 for a,b in zip(EA,EB)]
pv=defaultdict(list); nx=defaultdict(list)
for c,x in enumerate(A["conns"]): pv[x["b"]].append(nL+c); nx[x["a"]].append(nL+c)
P=[];I=[]
for k,e in enumerate(EA): q,g=rs(e["p"]); P.append(np.c_[q,g]); I+=[k]*len(q)
P=np.vstack(P); I=np.array(I); cnt=np.bincount(I); print("動いた線",len(same)-sum(same))
G=defaultdict(list)
for i,(x,z) in enumerate(zip((P[:,0]//2).astype(int),(P[:,2]//2).astype(int))): G[(x,z)].append(i)
NB={}
def new(k):
    if k not in NB: NB[k]=rs(EB[k]["p"],.1)[0]
    return NB[k]
st=[0,0.,0.,0]; BIG=[]
# v422: 車線から離れて戻る所の載せ直し先（busdetour.py の表）: 前の道の点 x,y,z,向き → 新しい点
DT=np.zeros((0,9)); DG=defaultdict(list)
if "--detour" in _a:
    DT=np.load(_a[_a.index("--detour")+1])["T"]
    for i,q in enumerate(DT): DG[(int(q[0]//2),int(q[2]//2))].append(i)
def det(x,y,z,g):
    c=[i for a in(-1,0,1) for b in(-1,0,1) for i in DG.get((int(x//2)+a,int(z//2)+b),())]
    if not c: return None
    q=DT[c]; d=np.hypot(q[:,0]-x,q[:,2]-z); m=(d<.8)&(np.abs(q[:,1]-y)<1)&(q[:,3]*g[0]+q[:,4]*g[1]>.9)
    if not m.any(): return None
    q=q[m]; w=1/(d[m]+.02)**2; return ((q[:,5:8]-q[:,:3])*w[:,None]).sum(0)/w.sum()
def move(X,E0=None,E1=None):
    global ENDS
    X=np.array(X,float); ENDS=(np.zeros(3),np.zeros(3))
    if len(X)<2: return X
    F,tg=rs(X,.5); near=[]; hit=defaultdict(set)
    for f,(x,y,z) in enumerate(F):
        c=np.array([j for a in(-1,0,1) for b in(-1,0,1) for j in G.get((int(x//2)+a,int(z//2)+b),())],int)
        if len(c):
            q=P[c]; d=np.hypot(q[:,0]-x,q[:,2]-z); ok=(d<2)&(np.abs(q[:,1]-y)<1.2)&(q[:,3]*tg[f,0]+q[:,4]*tg[f,1]>.8); c=c[ok]; d=d[ok]
            for j in c[d<.6]: hit[I[j]].add(j)
            near.append((c,d))
        else: near.append((c,np.zeros(0)))
    on={k for k,v in hit.items() if len(v)>=.75*cnt[k]}       # 端から端まで通った線
    S=np.zeros_like(F); W=np.zeros(len(F))
    for f,(c,d) in enumerate(near):
        if not len(c): continue
        e=I[c]; dd=d+np.array([0 if k in on else .5 for k in e]); b=dd.argmin(); k=e[b]
        T=[k]+([q for q in pv[k]+nx[k] if q in on] if k<nL else [A["conns"][k-nL]["a"],A["conns"][k-nL]["b"]])
        if all(same[q] for q in T): W[f]=1; continue
        N=np.vstack([new(q) for q in T]); p0=P[c[b],:3]; n=N[np.hypot(N[:,0]-p0[0],N[:,2]-p0[2]).argmin()]; v=n-p0
        if np.hypot(v[0],v[2])>4: continue
        w=np.clip((2-d[b])/1.7,0,1); S[f]=v*w; W[f]=1
    if len(DT):
        for f,(x,y,z) in enumerate(F):
            v=det(x,y,z,tg[f])
            if v is not None: S[f]=v
    ENDS=(S[0].copy(),S[-1].copy()); s_=np.r_[0,np.cumsum(np.hypot(*np.diff(F[:,[0,2]],axis=0).T))]
    for Q,x,j in((E0,s_,0),(E1,s_[-1]-s_,-1)):                   # v416: となりの部品と端を合わせる。ずれの 3 倍（4m 以上）の長さでなじませる
        if Q is not None and np.abs(Q-S[j]).max()>.02: df=Q-S[j]; r=max(4,3*float(np.hypot(df[0],df[2]))); S=S+df*np.clip(1-x/r,0,1)[:,None]
    global U0,U1; U0=U1=np.array([0.,1e9])
    if not (np.abs(S).max(1)>.02).any(): return X
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(F[:,[0,2]],axis=0).T))]; k=np.hanning(9); k/=k.sum()
    for c in range(3):                                          # 2m ほどでならす（端はそのまま。となりの部品とつながる）
        q=np.r_[np.full(4,S[0,c]),S[:,c],np.full(4,S[-1,c])]; m=np.convolve(q,k,"valid"); e=np.minimum(np.minimum(s,s[-1]-s)/2,1); S[:,c]=S[:,c]*(1-e)+m*e
    sx=np.r_[0,np.cumsum(np.hypot(*np.diff(X[:,[0,2]],axis=0).T))]; Y=X.copy()
    U=np.unique(np.r_[sx,s[np.abs(S).max(1)>.02][::4]].round(3)) if len(X)>2 else sx   # 点の間でも動くので、点を足す
    Y=np.stack([np.interp(U,sx,X[:,c])+np.interp(U,s,S[:,c]) for c in range(3)],1)
    st[0]+=1; st[3]+=int((np.abs(S).max(1)>.02).sum()); m=np.hypot(S[:,0],S[:,2]); st[1]=max(st[1],m.max()); BIG.append((round(float(m.max()),2),F[m.argmax(),[0,2]].round(0).tolist())); st[2]=max(st[2],np.abs(S[:,1]).max()); U0=U; U1=np.r_[0,np.cumsum(np.hypot(*np.diff(Y[:,[0,2]],axis=0).T))]; return Y
arc=lambda a:float(np.interp(a,U0,U1)) if a<=U0[-1] else a-U0[-1]+U1[-1]     # 前の道のり → 新しい道のり（直前に move した線の）
at=lambda X,a:X.shape and np.array([np.interp(a,np.r_[0,np.cumsum(np.hypot(*np.diff(X[:,[0,2]],axis=0).T))],X[:,c]) for c in(0,2)])
SG=defaultdict(list)                                                            # 停止線が道なりに動いた量
for a,b in zip(A["lanes"],B["lanes"]):
    if a.get("sig") and b.get("sig"): p,q=[tl.at(e["p"],e["sig"]["s"]) if hasattr(tl,"at") else at(e["p"],e["sig"]["s"]) for e in(a,b)]; SG[a["sig"]["g"]].append((np.array(p),np.array(q)))
def sgarc(X,Y,a,g):
    n=arc(a); c=SG.get(g)
    if not c: return n
    o=at(X,a); b=min(c,key=lambda e:np.hypot(*(e[0]-o)))
    if np.hypot(*(b[0]-o))>2.5: return n
    t=at(Y,n+.5)-at(Y,n-.5); t/=max(np.hypot(*t),1e-9); d=float((b[1]-b[0])@t); e=arc(a); return e+d if abs(d)>.15 and abs(d)<9 else e
tt=json.load(open(R+"bus_tt.json")); b=zlib.decompress(open(R+"bus_net.bin","rb").read()); p=0
def rd():
    global p; v=0;s=1
    while 1:
        c=b[p]; p+=1; v+=(c&127)*s; s*=128
        if c<128: break
    return -((v+1)//2) if v%2 else v//2
O=[]
for _ in range(tt["net"]["n"]):
    X=np.array([[rd(),rd(),rd()] for _ in range(rd())]).cumsum(0)/100.; O.append(X[:,[0,2,1]])
assert p==len(b); W=bytearray()
def wr(v):
    v=int(v); v=-v*2-1 if v<0 else v*2
    while v>127: W.append(v%128|128); v//=128
    W.append(v)
M={}; g9=[0,0.]
# v416: 前の版で端がぴったり合っていた部品どうしは、いちばん小さい動きにそろえる（別々に寄せると、つなぎ目が 4m まで開いた）
E_=[]
for X in O: move(X); E_.append(ENDS)
st[:]=[0,0.,0.,0]; BIG.clear(); JN=defaultdict(list)
for k,X in enumerate(O):
    if len(X):
        for j in(0,1): JN[tuple(np.round(X[-j]*10).astype(int))].append((k,j))
FX={}; nj=0
def nb(c): return [q for a in(-1,0,1) for b_ in(-1,0,1) for d in(-1,0,1) for q in JN.get((c[0]+a,c[1]+b_,c[2]+d),())]
for c,v in JN.items():
    for k,j in v:
        w=[q for q in nb(c) if np.abs(O[q[0]][-q[1]]-O[k][-j]).max()<.05]; m=min((E_[a][b_] for a,b_ in w),key=lambda e:(round(float(np.hypot(e[0],e[2])),3),tuple(e))); FX[k,j]=m; nj+=np.abs(m-E_[k][j]).max()>.05
print("となりに合わせた端",nj)
for k,X in enumerate(O):
    Y_=move(X,FX.get((k,0)),FX.get((k,1))); M[k]=(U0,U1); J_=np.round(Y_*100).astype(int)[:,[0,2,1]]; wr(len(J_))
    for d in np.diff(J_,axis=0,prepend=0).ravel(): wr(d)
    q=tt["net"]["sig"][k]
    if q: n=round(sgarc(X,Y_,q[2],q[0]),1); g9[0]+=abs(n-q[2])>.05; g9[1]=max(g9[1],abs(n-q[2])); q[2]=n
lg=0
for l in tt["legs"]:
    for e in l:
        for c in(1,2):
            if e[c]>0:
                U0,U1=M[e[0]]; n=int(round(arc(e[c]/100)*100)); lg+=n!=e[c]; e[c]=n
print("信号の道のりを直した部品",g9,"区間の端",lg)
print("時刻表のバスの部品",len(O),"動いた部品",st[0],"点",st[3],"横に最大",round(st[1],2),"高さ",round(st[2],2))
br=json.load(open(R+"bus_routes.json")); bj=json.load(open(R+"bus.json")); st[:]=[0,0.,0.,0]
for r in br["routes"]+[bj]:
    X=np.array(r["path"],float); Y=move(X); r["path"]=Y.round(2).tolist()
    for q in r["stops"]: q["arc"]=round(arc(q["arc"]),2)
    for q in r["signals"]: q["s"]=round(sgarc(X,Y,q["s"],q["g"]),2)
ej=json.load(open(R+"bus_exit.json")); ne=0
for r in ej["paths"].values():
    X=np.array(r["p"],float); Y=move(X)
    if len(Y)!=len(X) or np.abs(Y-X).max()>.005:
        ne+=1; sx=np.r_[0,np.cumsum(np.hypot(*np.diff(X[:,[0,2]],axis=0).T))]; r["v"]=[r["v"][int(i)] for i in np.clip(np.searchsorted(sx,U0-1e-3,side="left"),0,len(sx)-1)]; r["p"]=Y.round(3).tolist()
        for q in r["sig"]: q[0]=round(sgarc(X,Y,q[0],q[1]),2)
print("回送の道",len(ej["paths"]),"動いた",ne)
print("大きく動いた所",sorted(BIG)[::-1][:25]); print("系統",len(br["routes"])+1,"動いた系統",st[0],"点",st[3],"横に最大",round(st[1],2),"高さ",round(st[2],2))
if fix:
    json.dump(tt,open(R+"bus_tt.json","w"),ensure_ascii=False,separators=(",",":")); json.dump(ej,open(R+"bus_exit.json","w"),ensure_ascii=False,separators=(",",":"))
    open(R+"bus_net.bin","wb").write(zlib.compress(bytes(W),9)); json.dump(br,open(R+"bus_routes.json","w"),ensure_ascii=False,separators=(",",":")); json.dump(bj,open(R+"bus.json","w"),ensure_ascii=False,separators=(",",":"))
