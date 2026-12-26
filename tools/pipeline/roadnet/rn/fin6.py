"""仕上げ 6: 同じ口の 2 本の車線が、交差点の中の短い車線で 1 本に集まり、先の 2 車線へ分かれ直す所を、はじめから 1 本ずつ別の車線へつなぐ   g6.pkl → g6.pkl・t5.pkl"""
from fin5 import *
def waist(G):
    out=defaultdict(list); sibs=defaultdict(list); grp=defaultdict(list)
    for j,c in enumerate(G.Cn): out[c["a"]].append(j)
    for i,l in enumerate(G.L):
        sibs[l["d"]].append(i)
    for v in sibs.values(): v.sort(key=lambda i:G.L[i]["k"])
    ln=[arc(l["p"])[-1] for l in G.L]; rk=lambda i:G.E[G.L[i]["d"]>>1]["rank"]
    def paths(a):
        r=[]
        for j in out[a]:
            b=G.Cn[j]["b"]
            if ln[b]<16 and out[b]:
                for j2 in out[b]: r.append(([j,b,j2],G.Cn[j2]["b"]))
            r.append(([j],b))
        return r
    rm,add,n=set(),[],[]; done=set(); both=[]
    for d,I in sibs.items():
        if len(I)<2 or rk(I[0])<2: continue
        PT={i:paths(i) for i in I}
        for x in range(len(I)-1):
            i0,i1=I[x],I[x+1]                 # i0 が右、i1 が左
            for q0,b0 in PT[i0]:
                for q1,b1 in PT[i1]:
                    if b0!=b1 or len(q0)==1 and len(q1)==1 or (i0,i1) in done: continue
                    S=sibs[G.L[b0]["d"]]
                    if len(S)<2: continue
                    k=S.index(b0); mv=None
                    if k>0: mv=(i0,q0,S[k-1])
                    elif len(q1)==3: mv=(i1,q1,S[k+1])
                    if mv is None: continue
                    a,q,t=mv
                    if len(q)==3 and G.L[q[1]]["n"]>1: continue        # 間が 2 車線以上の本物の区間なら、そのまま
                    if any(p[1]==t for p in PT[a]) and len(q)==3 and False: continue
                    ps=[G.Cn[q[0]]["p"]]+([G.L[q[1]]["p"],G.Cn[q[2]]["p"]] if len(q)==3 else []); p=resample(np.vstack(ps),.5)[0]; s=arc(p); T=G.L[t]["p"]; v=T[0]-p[-1]; g=s/s[-1]; g=g*g*(3-2*g); p2=p+v*g[:,None]
                    # なめらかに: 端の向きを合わせたエルミート線の方が短くまがりが小さければそちら
                    A=G.L[a]["p"]; ta=-dir_(A[::-1],3.0); tb=dir_(T,3.0); L=np.hypot(*(T[0]-A[-1]))
                    if ta@tb>.5: u=np.linspace(0,1,max(6,int(L/.5)))[:,None]; h=(2*u**3-3*u**2+1)*A[-1]+(u**3-2*u**2+u)*ta*L+(-2*u**3+3*u**2)*T[0]+(u**3-u**2)*tb*L; p2=h if off_(h)<=off_(p2)+1 else p2
                    c0=G.Cn[q[0]]; kd=c0["k"] if len(q)==1 else (G.Cn[q[2]]["k"] if c0["k"]=="s" else c0["k"]); c={**c0,"b":t,"k":kd,"p":p2}
                    add.append(c); done.add((i0,i1)); both+=[(i0,i1,q0,q1,b0,t if a==i0 else b0,t if a==i1 else b0)] if len(q0)==3 and len(q1)==3 and q0[1]==q1[1] else []; n.append(([round(float(z)) for z in T[0]],a,q,t,kd))
                    # 短い車線を通る元の線: その先が全部この道だけなら外す
                    if len(q)==1 or all(G.L[G.Cn[z]["b"]]["d"]==G.L[b0]["d"] for z in out[q[1]]): rm.add(q[0])
    # 両方が同じ短い車線を通っていた所は、2 本を並んだ線にする
    def kind_(p): h=lambda v:math.atan2(v[1],v[0]); q=resample(p,.5)[0]; e=min(6,len(q)-1); d=(h(q[-1]-q[-1-e])-h(q[e]-q[0])+math.pi)%(2*math.pi)-math.pi; return "r" if d>.7 else "l" if d<-.7 else "s"
    for (i0,i1,q0,q1,b,t0,t1) in both:
        W_=G.L[q0[1]]["p"]; A0,A1,T0,T1=G.L[i0]["p"],G.L[i1]["p"],G.L[t0]["p"],G.L[t1]["p"]; M=np.vstack([(A0[-1]+A1[-1])[None]/2,W_[len(W_)//4:max(len(W_)//4+1,3*len(W_)//4)],(T0[0]+T1[0])[None]/2]); M=resample(M,.5)[0]
        ta=-dir_(A0[::-1],3.0); tb=dir_(T0,3.0); L=np.hypot(*(M[-1]-M[0]))
        H=None
        if ta@tb>.5: u=np.linspace(0,1,max(6,int(L/.5)))[:,None]; H=(2*u**3-3*u**2+1)*M[0]+(u**3-2*u**2+u)*ta*L+(-2*u**3+3*u**2)*M[-1]+(u**3-u**2)*tb*L
        if H is not None and off_(H)<=off_(M)+1: M=H
        else:
            w=np.minimum(np.arange(len(M)),np.arange(len(M))[::-1])*.5; w=np.clip(w/3,0,1)[:,None]; X=np.vstack([M[0]-ta*np.arange(6,0,-1)[:,None]*.5,M,M[-1]+tb*np.arange(1,7)[:,None]*.5])
            for _ in range(60): X[4:-4]=(X[3:-5]+X[5:-3])/2
            M=X[6:-6]; M=np.vstack([(A0[-1]+A1[-1])/2,M[1:-1],(T0[0]+T1[0])/2])
        n_=left(tang(M)); g=arc(M); g=g/g[-1]; g=g*g*(3-2*g)
        for i,t,q in((i0,t0,q0),(i1,t1,q1)):
            A,T=G.L[i]["p"][-1],G.L[t]["p"][0]; o0=(A-M[0])@n_[0]; o1=(T-M[-1])@n_[-1]; p=M+n_*(o0*(1-g)+o1*g)[:,None]; p[0],p[-1]=A,T
            for c in [c for c in add if c["a"]==i and c["b"]==t]: add.remove(c)
            add.append({**G.Cn[q[0]],"b":t,"p":p}); 
            if all(G.L[G.Cn[z]["b"]]["d"]==G.L[b]["d"] for z in out[q[1]]): rm.add(q[0])
    for c in add: c["k"]=kind_(c["p"])
    G.Cn=[c for j,c in enumerate(G.Cn) if j not in rm]+add; log("1 本に集まる所を分けた",len(add),"外した線",len(rm)); [print("  ",x) for x in n]
def herm_(A,B,ta,tb,k,k2=None):
    L=np.hypot(*(B-A)); u=np.linspace(0,1,max(8,int(L*1.2/.5)))[:,None]; return (2*u**3-3*u**2+1)*A+(u**3-2*u**2+u)*ta*L*k+(-2*u**3+3*u**2)*B+(u**3-u**2)*tb*L*(k2 or k)
def minr_(p): q=resample(p,1.0)[0]; t=tang(q); h=np.unwrap(np.arctan2(t[:,1],t[:,0])); d=np.abs(np.diff(h)); d=np.convolve(d,np.ones(3)/3,"same") if len(d)>3 else d; return 1/max(1e-3,d.max()) if len(d) else 99
def crossn(p,q,w=.7):
    """p と q が交わる（線分どうしが交差する）数。1.9m より近い長さも返す"""
    a,b=resample(p,.7)[0],resample(q,.7)[0]; r=np.diff(a,axis=0); s=np.diff(b,axis=0); d=b[None,:-1]-a[:-1,None]; X=lambda u,v:u[...,0]*v[...,1]-u[...,1]*v[...,0]; den=X(r[:,None],s[None]); den=np.where(np.abs(den)<1e-9,1e-9,den); t=X(d,s[None])/den; u=X(d,r[:,None])/den; k=(t>=0)&(t<1)&(u>=0)&(u<1)
    D=np.hypot(a[:,None,0]-b[None,:,0],a[:,None,1]-b[None,:,1]).min(1); return int(k.sum()),float((D<1.9).sum())*.7
def uncr(G):
    """同じ口のとなり合う車線の線どうしが交差点の中で交わる所を、なめらかな線に引き直して交わらないようにする"""
    ap=defaultdict(list); out=defaultdict(list); n=0; bad=[]
    for i,l in enumerate(G.L): ap[l["d"]].append(i)
    for j,c in enumerate(G.Cn):
        if c["k"]!="u": out[c["a"]].append(j)
    for d,I in ap.items():
        if len(I)<2: continue
        I.sort(key=lambda i:G.L[i]["k"])
        for x in range(len(I)):
            for y in range(x+1,len(I)):
                for j0 in out[I[x]]:
                    for j1 in out[I[y]]:
                        c0,c1=G.Cn[j0],G.Cn[j1]
                        if np.hypot(*(c0["p"][0]-c1["p"][0]))>14 or c0["b"]==c1["b"]: continue
                        x0,w0=crossn(c0["p"],c1["p"])
                        if not x0 and w0<4 or np.hypot(*(c0["p"][0]-c1["p"][0]))<2.2: continue
                        C=[]
                        for c in(c0,c1):
                            A,B=G.L[c["a"]]["p"],G.L[c["b"]]["p"]; ta=-dir_(A[::-1],3.0); tb=dir_(B,3.0); C.append([c["p"]]+[herm_(A[-1],B[0],ta,tb,k,k2) for k,k2 in((1,1),(.6,.6),(1.4,1.4),(.5,1.3),(1.3,.5),(1.9,1.0),(1.0,1.9))])
                        S=[[off_(p)*1.5+max(0,off_(p)-off_(L[0])-.5)*12+max(0,5-minr_(p))*6+(0 if q else 0) for q,p in enumerate(L)] for L in C]; best=None
                        for a,p in enumerate(C[0]):
                            for b,q in enumerate(C[1]):
                                X,w=crossn(p,q); v=X*100+w*1.0+S[0][a]+S[1][b]+(a>0)*2+(b>0)*2
                                if best is None or v<best[0]: best=(v,a,b,X)
                        if best[3]<x0 or best[1]+best[2]>0 and best[0]<x0*100+w0+S[0][0]+S[1][0]-3: c0["p"],c1["p"]=C[0][best[1]].copy(),C[1][best[2]].copy(); n+=1
                        if best[3] or crossn(c0["p"],c1["p"])[1]>4: bad.append([round(float(z)) for z in c0["p"][0]])
    log("同じ口で交わる線を引き直した",n,"残り",len(bad),bad[:12])
if __name__=="__main__":
    G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); waist(G); uncr(G)
    if len(sys.argv)<2: endfix(G); joints(G,"w"); heights(G); chk_(G,"おわり"); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); log("saved6")
