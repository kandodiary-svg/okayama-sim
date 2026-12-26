"""細い道の後始末: 路面が無く建物の中を通る区間をやめる・建物や塀にかかる車線を路面の上へ引き直す"""
from net6 import *
import blk
def lens(p):
    q=resample(p,.5)[0]; r=((audit.bits(q[:,0],q[:,1])&7)!=0)|audit.tram(q[:,0],q[:,1]); b=(blk.block(q[:,0],q[:,1])|(blk.kind(q[:,0],q[:,1])==9))&~r; return q,r,b
def drop_void(G):
    D=set()
    for l in G.L:
        d=l["d"]; e=G.E[d>>1]
        if e["rank"]>1 or l["id"]<0: continue
        q,r,b=lens(l["p"])
        if b.sum()*.5>=2.5 and (~r).mean()>.5: D|={d,d^1}
    ix={}; L=[]
    for i,l in enumerate(G.L):
        if l["d"] in D: continue
        ix[i]=len(L); L.append(l)
    G.L=L; G.inL={d:[ix[i] for i in v] for d,v in G.inL.items() if d not in D}; G.outL={d:[ix[i] for i in v] for d,v in G.outL.items() if d not in D}
    G.Cn=[dict(c,a=ix[c["a"]],b=ix[c["b"]]) for c in G.Cn if c["a"] in ix and c["b"] in ix]
    for d in list(G.MV):
        if d in D: G.MV.pop(d); continue
        G.MV[d]=[m for m in G.MV[d] if m[0] not in D]
        if not G.MV[d]: G.MV.pop(d)
    for Y in G.LY.values(): Y["ids"]=[r for r in Y["ids"] if r[0] not in D]
    for d in D: G.span.pop(d,None)
    log("路面が無く建物の中を通る区間をやめた",len(D)//2,"車線",len(ix)); return D
def lf_(G,i):
    l=G.L[i]; p=l["p"]; q,r,b=lens(p); b0=b.sum()*.5; g=r|~b
    if b0<1.0 or len(q)<8: return None
    lo,hi=0,len(q); m=min(len(q)//3,24)
    if b[:m].any(): lo=int(np.nonzero(b[:m])[0].max())+2
    if b[-m:].any(): hi=len(q)-m+int(np.nonzero(b[-m:])[0].min())-1
    p2=q[lo:hi] if hi-lo>=6 else q; b1=lens(p2)[2].sum()*.5
    if b1>=1.0:
        k=keep1(dict(p=p2)); 
        if k: p2=k[0]; b1=lens(p2)[2].sum()*.5
    return (p2,b0,b1) if b1<b0-.4 else None
def lanefix(G):
    js=[i for i,l in enumerate(G.L) if l["n"]==1 and not l.get("pocket")]; n=0; S=[0,0]
    for i,r in pmap(lf_,js,G):
        if r is None: continue
        G.L[i]["p"]=r[0]; n+=1; S[0]+=r[1]; S[1]+=r[2]
    log("建物・塀にかかる車線を直した",n,"m",S); return n
def mouths(G,lim=2.38):
    """交差点の口で、向かいの直進の線（バス・トラックが通る）に近すぎる車線の端を、離れる所まで下げる"""
    byK=defaultdict(list); n=0; tot=0
    for c in G.Cn:
        if "din" in c and c["k"]=="s" and G.E[c["din"]>>1]["rank"]>=2: q=resample(c["p"],.8)[0]; byK[c["node"]].append((c["din"],c["dout"],q,tang(q)))
    for d in list(G.inL):
        if G.E[d>>1]["rank"]<2: continue
        for end in(True,False):
            K="K%d"%G.cl[G.nto(d) if end else G.nfrom(d)]; LS=G.inL[d] if end else G.outL[d]; cutm=0
            if K not in byK: continue
            for i in LS:
                p=resample(G.L[i]["p"],.4)[0]; p=p[::-1] if end else p; m=p[:45]; t=tang(m)*(-1 if end else 1); far=-1
                for di,do,q,tq in byK[K]:
                    if (end and di==d) or (not end and do==d) or lay(G.E[di>>1]["tags"])!=lay(G.E[d>>1]["tags"]): continue
                    D=np.hypot(m[:,None,0]-q[None,:,0],m[:,None,1]-q[None,:,1]); k=D.argmin(1); u=D[np.arange(len(m)),k]; ok=(u<lim)&((t*tq[k]).sum(1)<-.9)
                    if ok[:16].any(): far=max(far,int(np.nonzero(ok)[0].max()))
                if 0<=far<40: cutm=max(cutm,far*.4+.8)
            if cutm<=0: continue
            Lm=min(arc(G.L[i]["p"])[-1] for i in LS); cutm=min(cutm,Lm-7.0,14.0)
            if cutm<.6: continue
            for i in LS:
                p=resample(G.L[i]["p"],.4)[0]; k=int(round(cutm/.4)); G.L[i]["p"]=p[:-k] if end else p[k:]
            n+=1; tot+=cutm
    log("口を下げた",n,"平均 m",round(tot/max(n,1),1)); return n
def spread(G,des=3.0,lim=2.75,rounds=4):
    """上りと下りの間がせまい大通りで、外側に余裕がある所は、両方の車線を外へ寄せる"""
    from collections import defaultdict as dd_
    E=G.E; big=[d for d in G.inL if E[d>>1]["rank"]>=2]; tot=0
    for l in G.L:
        if "p_" not in l: l["p_"]=l["p"]
    for rd in range(rounds):
        X=[];T=[];I=[];Q={}
        for d in big:
            for i in dict.fromkeys(G.outL[d]+G.inL[d]):
                q=resample(G.L[i]["p"],2.0)[0]; Q[i]=q; X.append(q); T.append(tang(q)); I.append(np.full(len(q),d))
        X=np.concatenate(X);T=np.concatenate(T);I=np.concatenate(I); cell=dd_(list)
        for j,(a,b) in enumerate(np.floor(X/4).astype(int)): cell[(a,b)].append(j)
        mv=0
        for d in big:
            ls=list(dict.fromkeys(G.outL[d]+G.inL[d])); 
            # この向きの各車線の点ごとに、向かいの車線までの足りない分
            P=[];S=[]
            for i in ls:
                q=Q[i]; t=tang(q); lf=left(t)
                for k in range(len(q)):
                    c=np.floor(q[k]/4).astype(int); B=[m for a in(-1,0,1) for b in(-1,0,1) for m in cell.get((c[0]+a,c[1]+b),()) if I[m]!=d]
                    if not B: continue
                    B=np.array(B); v=X[B]-q[k]; ds=np.hypot(*v.T); ok=(T[B]@t[k]<-.9)&(ds<lim)&(np.abs(v@t[k])<1.5)
                    if not ok.any(): continue
                    m=B[ok][ds[ok].argmin()]
                    if lay(E[int(I[m])>>1]["tags"])!=lay(E[d>>1]["tags"]): continue
                    P.append(q[k]); S.append((des-ds[ok].min())*.5*(1 if (X[m]-q[k])@lf[k]<0 or ds[ok].min()<.6 else 0))
            if not P or max(S)<=0.05: continue
            P=np.array(P);S=np.array(S)
            out={}
            room=None
            for i in ls:
                p=resample(G.L[i]["p"],1.0)[0]; D=np.hypot(p[:,None,0]-P[None,:,0],p[:,None,1]-P[None,:,1]); w=np.exp(-(D/9.0)**2); near=D.min(1); sh=(w*S).max(1)*np.clip(1.6-near/12,0,1); n=len(sh); ker=np.exp(-(np.arange(-14,15)/6.0)**2); ker/=ker.sum(); sh=np.convolve(np.pad(sh,14,mode="edge"),ker,"valid"); lf=left(tang(p))
                fr=np.full(n,9.0)   # 左の端までの余裕
                for s_ in np.arange(0,4.1,.25):
                    q=p+lf*(1.15+s_); b_=audit.bits(q[:,0],q[:,1]); r=((b_&2)>0)&((b_&5)==0); fr=np.where((fr>8)&~r,s_,fr)
                out[i]=(p,sh,lf,fr)
            # 外側の車線の余裕で、全部の車線を同じだけ
            iL=max(ls,key=lambda i:G.L[i]["k"]); pL,_,_,fL=out[iL]
            for i,(p,sh,lf,fr) in out.items():
                k=np.hypot(p[:,None,0]-pL[None,:,0],p[:,None,1]-pL[None,:,1]).argmin(1); s2=np.minimum(sh,np.maximum(0,fL[k])); n=len(s2)
                ker=np.exp(-(np.arange(-10,11)/4.5)**2); ker/=ker.sum(); s2=np.minimum(np.convolve(np.pad(s2,10,mode="edge"),ker,"valid"),sh+.2)
                if s2.max()<.05: continue
                G.L[i]["p"]=p+lf*s2[:,None]; mv+=1; tot+=1
        log("spread",rd,mv)
        if mv<8: break
    # 車線の途中のつなぎの端を合わせる
    for c in G.Cn:
        a,b=G.L[c["a"]],G.L[c["b"]]; p=c["p"]; da=a["p"][-1]-p[0]; db=b["p"][0]-p[-1]
        if np.hypot(*da)+np.hypot(*db)>.02: t=np.linspace(0,1,len(p))[:,None]; c["p"]=p+da*(1-t)+db*t
    return tot
def syncLY(G):
    """車線を動かした分を、白線のもと（通りの線 G.LY）と区間の端にも写す"""
    mx=[]; far=0; ends=defaultdict(lambda:[[],[]])
    by=defaultdict(list)
    for l in G.L:
        if l["id"]>=0: by[(l["ci"],l["id"])].append(l)
    for (ci,i),ls in by.items():
        Y=G.LY[ci]["lanes"][i]; s=np.asarray(Y["s"]); P=np.asarray(Y["p"],float); O=P.copy(); D=np.zeros_like(P); W=np.zeros(len(s)); n=left(tang(P)); 
        for l in ls:
            q=resample(l["p"],.5)[0]; near=lambda e:float(s[np.hypot(*(O-e).T).argmin()])
            k=np.nonzero((s>=l["sa"]-1)&(s<=l["sb"]+1))[0]
            if len(k)<1: continue
            def proj(e):   # もとの線の上の s（区間の中だけで探す）
                a=max(0,k[0]-1); b=min(len(s),k[-1]+2); u=np.linspace(s[a],s[b-1],max(3,int((s[b-1]-s[a])/.25)+1)); z=np.stack([np.interp(u,s,O[:,0]),np.interp(u,s,O[:,1])],1); return float(u[np.hypot(*(z-e).T).argmin()])
            l["sa"],l["sb"]=proj(q[0]),proj(q[-1])
            if l["sb"]-l["sa"]<.6: m=(l["sa"]+l["sb"])/2; l["sa"],l["sb"]=m-.3,m+.3
            k=np.nonzero((s>=l["sa"])&(s<=l["sb"]))[0]
            if len(k):
                H=np.hypot(O[k][:,None,0]-q[None,:,0],O[k][:,None,1]-q[None,:,1]); f=H.min(1)<4; far+=int((~f).any()); k=k[f]; D[k]=q[H[f].argmin(1)]-O[k]; W[k]=1
            ends[l["d"]][0].append(l["sa"]); ends[l["d"]][1].append(l["sb"])
        g=W>0
        if not g.any(): continue
        L_=(D*n).sum(1); mx.append(np.abs(L_[g]).max()); idx=np.nonzero(g)[0]
        for a in np.nonzero(~g)[0]:   # 交差点の中など、車線の無い所は両どなりの間をつなぐ
            j=np.searchsorted(idx,a); lo=idx[j-1] if j>0 else None; hi=idx[j] if j<len(idx) else None
            if lo is not None and hi is not None: t=(s[a]-s[lo])/max(s[hi]-s[lo],1e-6); L_[a]=L_[lo]*(1-t)+L_[hi]*t
            else: r=lo if hi is None else hi; L_[a]=L_[r]*max(0,1-abs(s[a]-s[r])/15)
        Y["p"]=O+n*L_[:,None]
    for d,(a,b) in ends.items():
        if a: G.span[d]=(min(a),max(b))
    mx=np.array(mx); log("白線のもとに写した",len(mx),"0.3m以上動いた通りの車線",int((mx>.3).sum()),"最大",round(float(mx.max()),2),"離れすぎて写さない",far)
def bad_(p,R,x0,z0): o,b=badlen(p,R,x0,z0); return o,b
def tm_(q,st=.5,w=4):
    if len(q)<w+2: return 0.0
    h=np.unwrap(np.arctan2(*np.diff(q,axis=0).T[::-1])); return float(np.degrees(np.abs(h[w:]-h[:-w]).max())) if len(h)>w else 0.0
def herm(p0,t0,p1,t1):
    L=np.hypot(*(p1-p0)); t=np.linspace(0,1,max(4,int(L/.5)+1))[:,None]; return (2*t**3-3*t**2+1)*p0+(t**3-2*t**2+t)*L*t0+(-2*t**3+3*t**2)*p1+(t**3-t**2)*L*t1
def etan(p,end,w=2.5):
    q=p[::-1] if end else p; s=arc(q); 
    if s[-1]<.6: return None
    m=min(w,s[-1]); v=np.array([np.interp(m,s,q[:,0]),np.interp(m,s,q[:,1])])-q[0]; v/=np.hypot(*v)+1e-9; return -v if end else v
def jt_(G,j):
    c=G.Cn[j]; pa,pb=G.L[c["a"]]["p"],G.L[c["b"]]["p"]; p=np.asarray(c["p"],float); ta,tb=etan(pa,True),etan(pb,False); L0=arc(p)[-1]
    A,B=pa[-1],pb[0]
    if ta is None: ta=etan(p,False)
    if tb is None: tb=etan(p,True)
    if ta is None or tb is None: return None
    q=resample(p,.5)[0]; q=q.copy(); cut=max(np.hypot(*(q[0]-A)),np.hypot(*(q[-1]-B)))
    ang=lambda u,v:float(np.degrees(np.arccos(np.clip(u@v,-1,1))))
    if len(q)<4:
        if cut<.02: return None
        return np.vstack([A,B]),0,0,cut
    ja=lambda z:max(ang(ta,(z[1]-z[0])/(np.hypot(*(z[1]-z[0]))+1e-9)),ang(tb,(z[-1]-z[-2])/(np.hypot(*(z[-1]-z[-2]))+1e-9)))
    j0,t0=ja(q),tm_(q)
    if cut<.05 and j0<9 and t0<38: return None
    lo=np.minimum(q.min(0),np.minimum(A,B))-14; hi=np.maximum(q.max(0),np.maximum(A,B))+14; x0,z0=lo; W,H=[int(v)+1 for v in (hi-lo)*2]
    if W*H>400000: return None
    R=grids(x0,z0,W,H)
    b0=badlen(resample(p,.5)[0],R,x0,z0)[1]
    def sc(z): o,b=badlen(z,R,x0,z0); return (40.0 if b>max(b0,.5)+.3 else 0)+max(0,tm_(z)-30)*.12+max(0,ja(z)-4)*.12+3.0*b+.6*o+arc(z)[-1]*.03
    s=arc(q); t=np.linspace(0,1,len(q))[:,None]; q=q+(A-q[0])*(1-t)**2+(B-q[-1])*t**2; best=(sc(q),q); n=len(q); tq=tang(q)
    cands=[]; T_=float(arc(q)[-1])
    ks=[k for k in(4,7,10,14,20,28) if k<n-1]
    base=[q]
    # 全体をなめらかに（端の向きは車線に合わせる）
    for a in(0,)+tuple(ks):
        for b in(0,)+tuple(ks):
            if a+b>n-2: continue
            z=q
            hd_=herm(A,ta,q[a],tq[a]) if a else q[:1]; tl_=herm(q[n-1-b],tq[n-1-b],B,tb) if b else q[-1:]
            cands.append(np.vstack([hd_,q[a+1:n-1-b],tl_]))
    for f in(.8,1.0,1.25):
        D=np.hypot(*(B-A)); t=np.linspace(0,1,max(6,int(D/.5)+1))[:,None]; cands.append((2*t**3-3*t**2+1)*A+(t**3-2*t**2+t)*D*f*ta+(-2*t**3+3*t**2)*B+(t**3-t**2)*D*f*tb)
    for z in cands:
        z=resample(z,.5)[0]; v=sc(z)
        if v<best[0]: best=(v,z)
    # なめらかにする（端 1m は動かさない）
    z=best[1].copy()
    if len(z)>8:
        w=np.minimum(np.arange(len(z)),np.arange(len(z))[::-1])*.5; w=np.clip((w-.6)/1.5,0,1)[:,None]
        for it in range(1,161):
            m=z.copy(); m[1:-1]=(z[:-2]+z[2:])/2; z=z+(m-z)*w
            if it in(4,10,25,60,160):
                v=sc(z)
                if v<best[0]: best=(v,z.copy())
    return best[1],j0,ja(best[1]),cut
def joints(G,tag=""):
    """つなぎ目で車線の端と向きをそろえ、きつい曲がりを丸くする"""
    js=[j for j,c in enumerate(G.Cn) if c["k"]!="u"]; n=0; a=b=0
    for j,r in pmap(jt_,js,G):
        if r is None: continue
        G.Cn[j]["p"]=r[0]; n+=1; a+=r[1]>20; b+=r[2]>20
    log("つなぎ目をそろえた",tag,n,"20°超",a,"→",b); return n
def chk_(G,tag): 
    from chk import chk
    chk(G.L,G.Cn,lambda i:G.E[G.L[i]["d"]>>1]["rank"]>=2,tag)
def crossLL(G,both=None):
    """節点を共有しない車線どうしの交わり（同じ段）: (i,j,x,z)"""
    cell=defaultdict(list); S=[]
    for i,l in enumerate(G.L):
        p=l["p"]; 
        for k in range(len(p)-1):
            a,b=p[k],p[k+1]; j=len(S); S.append((i,a,b))
            for u in range(int(min(a[0],b[0])//10),int(max(a[0],b[0])//10)+1):
                for v in range(int(min(a[1],b[1])//10),int(max(a[1],b[1])//10)+1): cell[(u,v)].append(j)
    I=np.array([s[0] for s in S]); A=np.array([s[1] for s in S]); B=np.array([s[2] for s in S]); R={}
    for J in cell.values():
        J=np.array(J)
        if len(set(I[J].tolist()))<2: continue
        a=A[J]; r=B[J]-a; d=a[None]-a[:,None]; cr=r[:,None,0]*r[None,:,1]-r[:,None,1]*r[None,:,0]; cr=np.where(abs(cr)<1e-9,1e-9,cr); t=(d[...,0]*r[None,:,1]-d[...,1]*r[None,:,0])/cr; u=(d[...,0]*r[:,None,1]-d[...,1]*r[:,None,0])/cr
        for x,y in zip(*np.nonzero((t>=0)&(t<=1)&(u>=0)&(u<=1))):
            i,j=int(I[J[x]]),int(I[J[y]])
            if i>=j: continue
            if lay(G.E[G.L[i]["d"]>>1]["tags"])!=lay(G.E[G.L[j]["d"]>>1]["tags"]): continue
            R[(i,j)]=a[x]+r[x]*t[x,y]
    return R
def uncrossL(G):
    """並んで走る細い道どうしで、車線が隣の道へ渡っている所を、それぞれの道の中心線から引き直す"""
    R=crossLL(G); n0=len(R); todo={i for q in R for i in q if G.E[G.L[i]["d"]>>1]["rank"]<2 and G.L[i]["n"]==1 and not G.L[i].get("pocket")}; ch=0
    for i in list(todo):   # 同じ区間の向かいの車線も一緒に
        d=G.L[i]["d"]^1
        for j in G.inL.get(d,[]): todo.add(j)
    old={i:G.L[i]["p"] for i in todo}
    def build(i,o):
        l=G.L[i]; e=G.E[l["d"]>>1]; q=resample(np.asarray(e["xy"],float),.5)[0]; q=q[::-1] if l["d"]&1 else q; p=old[i]
        a=int(np.hypot(*(q-p[0]).T).argmin()); b=int(np.hypot(*(q-p[-1]).T).argmin())
        if b-a<3: return None
        z=q[a:b+1]; z=z.copy()
        for _ in range(40): z[1:-1]=(z[:-2]+2*z[1:-1]+z[2:])/4
        return resample(z+left(tang(z))*o,1.0)[0]
    for o in (1.4,1.0,.65):
        P={i:build(i,o) for i in todo}
        for i,p in P.items():
            if p is not None: G.L[i]["p"]=p
        R2=crossLL(G); bad={i for q in R2 for i in q}
        for i in list(todo):
            if P[i] is None or (i not in bad and lens(P[i])[2].sum()*.5<=lens(old[i])[2].sum()*.5+.3): ch+=P[i] is not None; todo.discard(i)
        if not todo: break
    for i in todo: G.L[i]["p"]=old[i]
    log("車線どうしの交わり",n0,"→",len(crossLL(G)),"引き直した",ch,"残した",len(todo))
def mouthsAny(G,lim=1.75,cap=(5.0,9.0)):
    """曲がる線・横切る線が、待っている車のいる車線の端にかかる所は、車線の端（停止線）を離れる所まで下げる"""
    from chl import scan
    z=lambda p:np.c_[p[:,0],np.zeros(len(p)),p[:,1]]
    L=[dict(p=z(l["p"])) for l in G.L]; C=[dict(p=z(c["p"]),a=c["a"],b=c["b"],k=c["k"]) for c in G.Cn]; R=scan(L,C,lim,.5); need={}
    la=[lay(G.E[l["d"]>>1]["tags"]) for l in G.L]; rk=[G.E[l["d"]>>1]["rank"] for l in G.L]; dd=defaultdict(list)
    for j,i,d,k,_,_ in R:
        j,i=int(j),int(i); c=G.Cn[j]
        if "din" not in c or la[i]!=la[c["a"]] or la[i]!=la[c["b"]]: continue
        dd[(i,k>0)].append(abs(k))
    for (i,s),v in dd.items():
        l=G.L[i]; cp=cap[1] if rk[i]>=2 else cap[0]; v=np.sort(v); 
        if v[0]>1.2: continue
        e=v[0]
        for q in v:       # 端から続いている分
            if q-e>1.6: break
            e=q
        if e>cp: continue
        need[(l["d"],s,l["k"] if rk[i]<2 else -1)]=max(need.get((l["d"],s,l["k"] if rk[i]<2 else -1),0),e+.5)
    n=0; tot=0
    for (d,s,_),w in need.items():
        LS=G.inL.get(d,[]) if s else G.outL.get(d,[])
        if not LS: continue
        Lm=min(arc(G.L[i]["p"])[-1] for i in LS); w=min(w,Lm-(8.0 if G.E[d>>1]["rank"]>=2 else 5.0))
        if w<.5: continue
        k=int(round(w/.4))
        for i in LS: p=resample(G.L[i]["p"],.4)[0]; G.L[i]["p"]=p[:-k] if s else p[k:]
        n+=1; tot+=w
    log("曲がる線にかかる口を下げた",n,"平均 m",round(tot/max(n,1),1),"かかっていた組",len(dd)); return n

def soft_(G,i):
    l=G.L[i]; q=resample(l["p"],.5)[0]; b0=lens(q)[2].sum()*.5; t0=tm_(q); best=(t0,None)
    if t0<28 or len(q)<10: return None
    w=np.minimum(np.arange(len(q)),np.arange(len(q))[::-1])*.5; w=np.clip((w-1.0)/2.5,0,1)[:,None]; z=q.copy()
    for it in range(1,401):
        m=z.copy(); m[1:-1]=(z[:-2]+z[2:])/2; z=z+(m-z)*w
        if it in(8,20,50,120,250,400):
            v=tm_(z)
            if v<best[0]-2 and lens(z)[2].sum()*.5<=b0+.3 and np.hypot(*(z-q).T).max()<1.6: best=(v,z.copy())
    return best[1]
def softL(G):
    """細い道の車線の角を丸くする（端は動かさない・建物には寄らない）"""
    n=0
    for i,r in pmap(soft_,[i for i,l in enumerate(G.L) if G.E[l["d"]>>1]["rank"]<2],G):
        if r is not None: G.L[i]["p"]=r; n+=1
    log("細い道の角を丸くした",n); return n
def last(G):
    """最後の並び: 車線（建物・角）→ つなぎ目 → 建物 → つなぎ目 → 高さ"""
    lanefix(G); softL(G); syncLY(G); joints(G,"a"); uncross(G); keepin(G); joints(G,"b"); uncross(G); keepin(G); joints(G,"c"); heights(G); chk_(G,"終わり")
