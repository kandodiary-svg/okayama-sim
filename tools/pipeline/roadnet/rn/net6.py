"""段 6: 高さ（路面の三角形から）"""
from net5 import *
import audit
import hy,audit
def heights(G,cn=True):
    """通りの車線の線ごとに高さを付ける。手がかり = 今までの車線の高さ（段の違う道を分ける）、値 = 路面の三角形"""
    ek={(e["k0"],e["k1"]):i for i,e in enumerate(G.E)}; OLD=tl.load()
    I=[];X=[];K=[];Hd=[]
    for ci,Y in G.LY.items():
        ed=np.full(len(G.X[ci]["t"]),-1)
        for d,i0,i1,s0,s1,cur in Y["ids"]: ed[i0:i1+1]=ek[(G.E[d>>1]['k0'],G.E[d>>1]['k1'])]
        for i,l in Y["lanes"].items(): I.append((ci,i,len(l["p"]))); X.append(l["p"]); K.append(ed[l["i0"]:l["i1"]+1]); Hd.append(tang(l["p"]) if len(l["p"])>1 else np.zeros((1,2)))
    X=np.concatenate(X);K=np.concatenate(K);Hd=np.concatenate(Hd); r,rx,rz=hy.refs(OLD,ek,X[:,0],X[:,1],K,Hd[:,0],Hd[:,1]); r=hy.follow(r,rx,rz,X[:,0],X[:,1]); log("ref y; none",np.isnan(r).mean())
    M=hy.ys(X[:,0],X[:,1]); a=0; st=Counter()
    for ci,i,n in I:
        k=slice(a,a+n); a+=n; q=r[k].copy(); m=M[k]; g=~np.isnan(q)
        if not g.any():
            # 手がかりの無い道: 路面の三角形のうち、いちばん低い面
            low=np.nanmin(np.where(np.isnan(m),1e9,m),1); g2=low<1e8; st["no ref lane"]+=1
            if not g2.any(): st["NO HEIGHT"]+=1; G.LY[ci]["lanes"][i]["y"]=np.zeros(n); continue
            q=np.interp(np.arange(n),np.nonzero(g2)[0],low[g2])
        else: q=np.interp(np.arange(n),np.nonzero(g)[0],q[g])
        y=q
        # 1 点だけ飛ぶ所を抑えて、ごく軽くならす
        if n>=5:
            pad=np.r_[y[0],y[0],y,y[-1],y[-1]]; md=np.median(np.stack([pad[t:t+n] for t in range(5)]),0); y=np.where(np.abs(y-md)>0.12,md,y); y=smooth(y[:,None],np.ones(n),0.3,0.3)[:,0]
        G.LY[ci]["lanes"][i]["y"]=y
    log("heights",dict(st)); (decks(G,I,X,Hd,M) if cn else None)
    for l in G.L:
        n=len(l["p"])
        if l["id"]>=0: L_=G.LY[l["ci"]]["lanes"][l["id"]]; l["y"]=np.interp(np.linspace(l["sa"],l["sb"],n),L_["s"],L_["y"])
    # 右折車線: となりの直進車線の高さを手がかりに
    pk=[(l,G.inL[l["d"]][1]) for l in G.L if l["id"]<0]
    todo=[(l,np.interp(np.linspace(l["sa"],l["sb"],len(l["p"])),np.linspace(G.L[o]["sa"],G.L[o]["sb"],len(G.L[o]["p"])),G.L[o]["y"])) for l,o in pk]
    def fit(items):
        X=np.concatenate([a["p"] for a,_ in items]); q=np.concatenate([b for _,b in items]); r0,rx,rz=hy.refs(OLD,{},X[:,0],X[:,1],np.full(len(q),-9),np.zeros(len(q)),np.zeros(len(q)),6.0) if False else (None,)*3; m=hy.ys(X[:,0],X[:,1]); y=q.copy(); a=0; r=np.arange(len(q)); v0,dv=hy.near_(m,q); k=dv<0.25; y[k]=v0[k]
        for l,b in items:
            n=len(b); v=y[a:a+n].copy(); a+=n
            if n>=5: pad=np.r_[v[0],v[0],v,v[-1],v[-1]]; md=np.median(np.stack([pad[t:t+n] for t in range(5)]),0); v=np.where(np.abs(v-md)>0.1,md,v); v=smooth(v[:,None],np.ones(n),0.3,0.3)[:,0]
            l["y"]=v
    if todo: fit(todo)
    if not cn: return
    C_=[]
    for c in G.Cn:
        a,b=G.L[c["a"]],G.L[c["b"]]; s=arc(c["p"]); C_.append((c,a["y"][-1]+(b["y"][0]-a["y"][-1])*s/max(s[-1],1e-6)))
    fit(C_)
    for c,_ in C_:   # 両端は車線の高さに合わせる
        a,b=G.L[c["a"]]["y"][-1],G.L[c["b"]]["y"][0]; s=arc(c["p"]); f=s/max(s[-1],1e-6); y=c["y"]; c["y"]=y+(a-y[0])*np.clip(1-s/4,0,1)*(1 if s[-1]>8 else 0)+(b-y[-1])*np.clip(1-(s[-1]-s)/4,0,1)*(1 if s[-1]>8 else 0) if s[-1]>8 else y+(a-y[0])*(1-f)+(b-y[-1])*f
    log("conn heights")
def lay(t):
    try: return int(float((t.get("layer") or ("1" if t.get("bridge") not in(None,"no") else "-1" if t.get("tunnel") not in(None,"no") else "0")).split(";")[0]))
    except ValueError: return 0
def decks(G,I,X,Hd,M):
    """橋・高架（data/bridges.json の床版）: 上の道は床版の縦断の高さ、下をくぐる道は地面の高さに置く"""
    BK=json.load(open(tl.DATA+"/bridges.json"))["b"]; way={}; P=[];B=[]
    for b,q in enumerate(BK):
        p=np.array(q["p"],float).reshape(-1,3); t=tang(p[:,[0,2]]); n=len(p)
        for w in q["ids"]: way.setdefault(w,set()).add(b)
        P.append(np.c_[p,t,np.array(q["wl"])/100,np.array(q["wr"])/100,np.array(q["g"] or [np.nan]*n,float)/100]); B.append(np.full(n,b))
    P=np.concatenate(P);B=np.concatenate(B); cell=defaultdict(list)
    for j,(x,z) in enumerate((P[:,[0,2]]//24).astype(int)): cell[(x,z)].append(j)
    st=Counter(); a=0; top={}
    for b,q in enumerate(BK): top[b]=max([lay(e["tags"]) for e in G.E if e["way"] in q["ids"]] or [1]) if len(q["ids"])<40 else 1
    for ci,i,n in I:
        k=slice(a,a+n); a+=n; p=X[k]; c=np.unique((p//24).astype(int),axis=0); J=[j for x,z in c for u in(-1,0,1) for v in(-1,0,1) for j in cell.get((x+u,z+v),())]
        if not J: continue
        J=np.array(sorted(set(J))); l=G.LY[ci]["lanes"][i]; y=l["y"]; new=np.full(n,np.nan); h=Hd[k]; m=M[k]
        eds=np.empty(n,object)
        for d,i0,i1,s0,s1,cur in G.LY[ci]["ids"]: eds[max(0,i0-l["i0"]):max(0,i1+1-l["i0"])]=d>>1
        for r in range(n):
            e=G.E[eds[r]] if eds[r] is not None else None
            if e is None: continue
            v=p[r]-P[J][:,[0,2]]; al=np.abs((v*P[J][:,3:5]).sum(1)); dl=v[:,0]*P[J][:,4]-v[:,1]*P[J][:,3]; ok=(al<1.3)&(dl<P[J][:,5]+.8)&(dl>-P[J][:,6]-.8)
            if not ok.any(): continue
            q=J[ok]; on=[j for j in q if B[j] in way.get(e["way"],())]
            if on: j=min(on,key=lambda j:np.hypot(*(p[r]-P[j,[0,2]]))); new[r]=P[j,1]; continue
            L_=lay(e["tags"])
            for j in q:
                g=P[j,7]; cr=abs(h[r,0]*P[j,4]-h[r,1]*P[j,3])
                if L_<top[B[j]] and L_<=0 and e["tags"].get("bridge") in(None,"no") and cr>.25 and P[j,1]-g>.8:
                    lv=m[r][~np.isnan(m[r])]; lv=lv[lv<P[j,1]-.8]; new[r]=(lv[np.argmin(np.abs(lv-g))] if len(lv) and np.abs(lv-g).min()<1.2 else g) if L_==0 else min(y[r],g); break
        g=~np.isnan(new)
        if not g.any() or np.abs(new[g]-y[g]).max()<.35: continue
        st["直した線"]+=1; y2=np.where(g,new,y); R=audit.runs(g,np.zeros(n,int),1)
        for A_,B_ in R:   # 端から外へ、路面の高さをたどって元の高さにつなぐ
            for st_,sg in((A_-1,-1),(B_+1,1)):
                v=y2[A_ if sg<0 else B_]; r=st_; c=0
                while 0<=r<n and not g[r] and c<70:
                    lv=m[r][~np.isnan(m[r])]; w=lv[np.argmin(np.abs(lv-v))] if len(lv) else np.nan; w=w if abs(w-v)<.55 else v
                    if c>3 and abs(y[r]-w)<.2: break
                    if np.isnan(w): w=v
                    v=w; y2[r]=w; r+=sg; c+=1
                else:
                    if 0<=r<n and not g[r]:   # 40 点先でも合わない: なだらかに戻す
                        for u in range(20):
                            q=r-sg*u
                            if 0<=q<n and not g[q]: y2[q]=y2[q]+(y[r]-y2[q])*(1-u/20)
        if n>=5: y2=smooth(y2[:,None],np.ones(n),3.0,3.0)[:,0]
        l["y"]=y2
    log("decks",dict(st))
def near(L):
    import audit
    s=audit.samp(L); n=len(s["x"]); op=np.empty(n);oi=np.empty(n,np.int32);sm=np.empty(n);si=np.empty(n,np.int32); C_=audit.C;I_=audit.I
    audit.A.near_(n,C_(s["x"]),C_(s["z"]),C_(s["y"]),C_(s["hx"]),C_(s["hz"]),I_(s["id"]),3.0,C_(op),I_(oi),C_(sm),I_(si)); return s,op,oi,sm,si
def repel(G,it=6):
    """別の道（並んで走る側道・上下で分かれた道）と近すぎる車線を、少しずつ離す"""
    E=G.E; big=np.array([E[l["d"]>>1]["rank"]>=2 for l in G.L])
    for r in range(it):
        L=[dict(p=np.insert(l["p"],1,l["y"],1)) for l in G.L]; s,op,oi,sm,si=near(L); D={}; cnt=0; PQ=defaultdict(list); RS={}
        for dist,idx,lim,des in((op,oi,2.7,2.9),(sm,si,2.6,2.8)):
            for a in np.nonzero((dist<lim)&big[s["id"]])[0]:
                i,j=int(s["id"][a]),int(idx[a]); li,lj=G.L[i],G.L[j]; d,o=li["d"],lj["d"]
                if li["id"]<0: continue
                if (d>>1)==(o>>1) and (dist is op or li["id"]==lj["id"]): continue
                if li["ci"]==lj["ci"] and li["id"]==lj["id"]: continue
                sh={G.cl[G.nto(d)],G.cl[G.nfrom(d)]}&{G.cl[G.nto(o)],G.cl[G.nfrom(o)]}
                if sh and d>>1!=o>>1:
                    fe=s["L"][a]-s["s"][a] if G.cl[G.nto(d)] in sh else 1e9; fs=s["s"][a] if G.cl[G.nfrom(d)] in sh else 1e9
                    mouth=min(fe,fs)<34
                else: mouth=False
                if j not in RS: q=L[j]["p"][:,[0,2]]; q=resample(q if len(q)>1 else np.vstack([q,q]),1.0)[0]; RS[j]=(q,tang(q))
                u,tu=RS[j]; p=np.array([s["x"][a],s["z"][a]]); k=int(np.argmin(np.hypot(*(u-p).T)))
                if mouth and not (dist is op and tu[k]@np.array([s["hx"][a],s["hz"][a]])<-.985): continue      # 交差点の口では、同じ道の上りと下りだけを離す
                n=np.array([s["hz"][a],-s["hx"][a]]); o_=float((u[k]-p)@n)
                PQ[(li["ci"],li["id"],lj["ci"],lj["id"] if lj["id"]>=0 else -j)].append((a,i,o_,des,E[o>>1]["rank"]))
        for (ci,i_,*_),v in PQ.items():
            o=np.array([q[2] for q in v]); m=np.median(o)
            if abs(m)<0.25 or (np.sign(m)*o<-0.9).mean()>0.12: continue     # 交わる線どうしは触らない
            sg=np.sign(m)
            for a,i,o_,des,rj in v:
                c_=sg*o_
                if c_>=des: continue
                li=G.L[i]; t=li["sa"]+(li["sb"]-li["sa"])*s["s"][a]/max(s["L"][a],1e-6); D.setdefault((ci,i_),[]).append((t,-sg*(des-c_)*(1.0 if rj<2 else 0.6))); cnt+=1
        log("repel",r,cnt,len(D))
        if cnt<30: break
        for (ci,i),v in D.items():
            l=G.LY[ci]["lanes"][i]; m=len(l["p"]); 
            if m<5: continue
            T=np.zeros(m); w=np.full(m,0.004); N_=np.zeros(m); 
            for t,dp in v: k=int(np.argmin(np.abs(l["s"]-t))); T[k]+=dp; N_[k]+=1
            k=N_>0; T[k]/=N_[k]; w[k]=1.0; x=smooth(T[:,None],w,lam(60),0.0)[:,0]; x=np.clip(x,min(0,T.min()),max(0,T.max())); l["p"]=l["p"]+left(tang(l["p"]))*x[:,None]
        lanes_of(G)
        for l in G.L:
            if l["id"]>=0: L_=G.LY[l["ci"]]["lanes"][l["id"]]; l["y"]=np.interp(np.linspace(l["sa"],l["sb"],len(l["p"])),L_["s"],L_["y"])
            else: l["y"]=np.zeros(len(l["p"]))
        for l in G.L:
            if l["id"]<0: o=G.L[G.inL[l["d"]][1]]; l["y"]=np.interp(np.linspace(0,1,len(l["p"])),np.linspace(0,1,len(o["y"])),o["y"])
    conns(G); heights(G,False)
def widen(G):
    """交差点の中の曲がりがきつすぎる所は、車線の端を少し手前に下げて、曲がる場所を広くする（信号の停止線は動かさない）"""
    E=G.E; W={}; m=0
    for c in G.Cn:
        if "din" not in c or c["k"]=="s": continue
        d,o=c["din"],c["dout"]; lim=5.0 if max(E[d>>1]["rank"],E[o>>1]["rank"])>=2 else 3.8; R=minR(resample(c["p"],1.0)[0]) if len(c["p"])>2 else 99
        if R>=lim: continue
        a,b=G.L[c["a"]],G.L[c["b"]]; A,B=a["p"][-1],b["p"][0]; da,db=headE(a["p"]),headS(b["p"]); cr=da[0]*db[1]-da[1]*db[0]; ch=B-A
        if abs(cr)<0.3: continue
        dA=(ch[0]*db[1]-ch[1]*db[0])/cr; dB=(da[0]*ch[1]-da[1]*ch[0])/cr; th=math.atan2(abs(cr),float(da@db)); need=min(8.0,(lim+0.4)*math.tan(th/2))
        fix=G.cl[G.nto(d)] in G.sigK and E[d>>1]["rank"]>=1
        if dA<need and not fix: W[(d,True)]=max(W.get((d,True),0),min(need-dA,4.5))
        if dB<need: W[(o,False)]=max(W.get((o,False),0),min(need-dB,4.5))
    for (d,end),x in W.items():
        T=G.trimE if end else G.trimS; o_=G.trimS if end else G.trimE; Ln=E[d>>1]["L"]; lim=max(T[d],min(40.0,Ln-o_[d]-5.0)); t=min(T[d]+x,lim)
        if t>T[d]+0.2: T[d]=t; m+=1
    log("widened ends",m); return m
def clear_ends(G):
    """車線の端（停止線・交差点を出た所）が、同じ交差点のほかの線の通り道にかかっていれば、かからない所まで下げる。
    右折車線が対向の通り道にかかる所は、右折車線をやめる"""
    E=G.E; byK=defaultdict(list)
    for j,c in enumerate(G.Cn):
        if "din" not in c: continue
        q,_=resample(c["p"],0.8); yy=np.interp(np.linspace(0,1,len(q)),np.linspace(0,1,len(c["y"])),c["y"]) if "y" in c else None; byK[c["node"]].append((j,q,c["din"],c["dout"],c["a"],c["b"]))
    want={}; drop=set(); near_=defaultdict(set); FL=[]   # 別の交差点の線でも、向かって来る・横切る線が車線の端にかかれば同じに扱う
    for K,L in byK.items():
        for q in L:
            j=len(FL); FL.append((K,)+q+(tang(q[1]),))
            for x,z in {(int(x//16),int(z//16)) for x,z in q[1]}: near_[(x,z)].add(j)
    wide={}
    def wide_(d):   # 両方向の車がすれ違える道か
        if d>>1 not in wide:
            A=[G.L[a]["p"] for a in G.inL.get(d,[])]; B=[G.L[a]["p"] for a in G.inL.get(d^1,[])]
            if not A or not B: wide[d>>1]=False
            else: A=np.concatenate(A); B=np.concatenate(B); wide[d>>1]=bool(np.median(np.min(np.hypot(A[:,None,0]-B[None,:,0],A[:,None,1]-B[None,:,1]),1))>=2.15)
        return wide[d>>1]
    for d in list(G.inL):
        e=E[d>>1]
        for end in(True,False):
            n=G.nto(d) if end else G.nfrom(d); K="K%d"%G.cl[n]; LS=G.inL[d] if end else G.outL[d]
            if K not in byK: continue
            for i in LS:
                l=G.L[i]; p,s=resample(l["p"],0.8); L=s[-1]
                if end: p=p[::-1]
                m=min(len(p),int(30/0.8)); p=p[:m]; far=-1; oth=[]
                if e["rank"]>=2:
                    h=-tang(p) if end else tang(p); js={j for x,z in {(int(x//16),int(z//16)) for x,z in p[:14]} for u in(-1,0,1) for v in(-1,0,1) for j in near_.get((x+u,z+v),())}
                    for f in js:
                        K2,j,q,di,do,a,b,tq=FL[f]
                        if K2==K or i in(a,b) or di==d or do==d or lay(G.E[di>>1]["tags"])!=lay(e["tags"]): continue
                        D=np.hypot(p[:14,None,0]-q[None,:,0],p[:14,None,1]-q[None,:,1]); u,v=np.unravel_index(D.argmin(),D.shape)
                        if D[u,v]<2.1 and h[u]@tq[v]<.3: oth.append((j,q,di,do,a,b))
                for j,q,di,do,a,b in byK[K]+oth:
                    if (end and (di==d or a==i)) or (not end and (do==d or b==i)): continue
                    tw=(end and do==(d^1)) or (not end and di==(d^1))
                    if tw and (e["rank"]<2 or e["link"]) and not l.get("pocket") and not wide_(d): continue
                    lim=(2.15 if e["rank"]>=2 else 1.75) if tw else 2.35 if e["rank"]>=2 else 1.8
                    if (q.max(0)+2.5<p.min(0)).any() or (q.min(0)-2.5>p.max(0)).any(): continue
                    dm=np.min(np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]),1); k=np.nonzero(dm<lim)[0]
                    if len(k)==0: continue
                    if l.get("pocket") and tw and end and dm.min()<1.75: drop.add(d); continue
                    # 端から続いてかかっている長さ（途中で 4m 離れたら、そこまで）
                    f=k[0]
                    if f*0.8>7: continue
                    for x in k[1:]:
                        if (x-f)*0.8>4: break
                        f=x
                    far=max(far,f*0.8)
                if far>=0: want[(d,end)]=max(want.get((d,end),0),far+(1.4 if end else 1.0))
    for d in list(G.pkpos):   # 右折車線と対向の車線の間
        if d in G.inL and (d^1) in G.inL and G.L[G.inL[d][0]].get("pocket"):
            a=G.L[G.inL[d][0]]["p"]; b=np.concatenate([resample(G.L[x]["p"],1.0)[0] for x in set(G.inL[d^1]+G.outL[d^1])])
            if np.median(np.min(np.hypot(a[:,None,0]-b[None,:,0],a[:,None,1]-b[None,:,1]),1))<2.2: drop.add(d)
    m=0
    for d in drop:
        if d in G.pkpos: G.pkpos.pop(d); m+=1
    k=0
    for (d,end),x in want.items():
        T=G.trimE if end else G.trimS; o_=G.trimS if end else G.trimE; Ln=E[d>>1]["L"]; t=min(T[d]+x,max(T[d],min(46.0,Ln-o_[d]-3.5)))
        if t>T[d]+0.25: T[d]=t; k+=1
        if x>t-T[d]+0.5 and Ln-o_[d]-T[d]<7.5 and Ln<34 and (e_:=E[d>>1])["rank"]>=1: G.force.add((str(e_["n0"]),str(e_["n1"])))
    log("cleared ends",k,"pockets dropped",m); return k+m
def stubs(G):
    """交差点と交差点の間の短い車線（9m 未満）は、前後の線をなめらかに結んだ線の上へ移す（元の位置のままだと、まっすぐ進む線が横へふくらむ）"""
    IN=defaultdict(list); OUT=defaultdict(list); n=0
    for c in G.Cn: IN[c["b"]].append(c); OUT[c["a"]].append(c)
    for d,I in G.inL.items():
        if E_(G,d)["rank"]<2 or set(I)!=set(G.outL[d]) or any(G.L[i]["id"]<0 for i in I): continue
        L=arc(G.L[I[0]]["p"])[-1]
        if L>9: continue
        sh=[]; hd=[]
        for i in I:
            l=G.L[i]; a=[c for c in IN[i] if c["k"]=="s"]; b=[c for c in OUT[i] if c["k"]=="s"]
            if not a or not b: continue
            a=min(a,key=lambda c:arc(c["p"])[-1]); b=min(b,key=lambda c:arc(c["p"])[-1]); A,B=a["p"][0],b["p"][-1]; da,db=headE(G.L[a["a"]]["p"]),headS(G.L[b["b"]]["p"])
            if da@db<.8: continue
            D=np.hypot(*(B-A)); q=bez(A,A+da*D*.35,B-db*D*.35,B,.5); m=l["p"].mean(0); k=int(np.argmin(np.hypot(*(q-m).T))); t=tang(q)[k]; sh.append(float((q[k]-m)@left(t[None])[0])); hd.append(t)
        if not sh: continue
        s=float(np.median(sh)); t=unit(np.mean(hd,0))
        if abs(s)<.2 or abs(s)>4.5: continue
        for i in I:
            l=G.L[i]; m=l["p"].mean(0)+left(t[None])[0]*s; h=arc(l["p"])[-1]/2; l["p"]=m+t*np.linspace(-h,h,len(l["p"]))[:,None]; l["mv"]=1
        n+=1
    log("stub lanes moved",n); return n
def E_(G,d): return G.E[d>>1]
def relax_k(G,js):
    """1 つの交差点の中: 向かい合って通る線どうし・並んで進む線どうしが車幅ぶん重なる所を、少しずつ横へ離す（端は動かさない）"""
    C=[G.Cn[j] for j in js]; P=[resample(c["p"],1.0)[0] for c in C]; P0=[p.copy() for p in P]; n=len(C)
    pr=[(i,j) for i in range(n) for j in range(i) if C[i]["a"]!=C[j]["a"] and C[i]["b"]!=C[j]["b"]]
    ch=set(); bx=[(p.min(0),p.max(0)) for p in P]; T=[tang(p) for p in P]; keep=[]
    for i,j in pr:
        if len(P[i])<4 or len(P[j])<4 or (bx[i][1]+4<bx[j][0]).any() or (bx[j][1]+4<bx[i][0]).any(): continue
        a,b=P[i][::2],P[j][::2]; D=np.hypot(a[:,None,0]-b[None,:,0],a[:,None,1]-b[None,:,1])<4.2
        if D.any() and (np.abs(T[i][::2]@T[j][::2].T)[D]>.75).any(): keep.append((i,j))
    pr=keep
    for it in range(10):
        T=[tang(p) for p in P]; S=[np.zeros(len(p)) for p in P]; hit=False
        for i,j in pr:
            for x,y in((i,j),(j,i)):
                if C[x]["k"]=="s": continue      # まっすぐ進む線は動かさない。曲がる線の方をよける
                fx=1.0 if C[y]["k"]=="s" else .5
                D=np.hypot(P[x][:,None,0]-P[y][None,:,0],P[x][:,None,1]-P[y][None,:,1]); v=D.argmin(1); m=D[np.arange(len(v)),v]; dt=(T[x]*T[y][v]).sum(1); o=((P[y][v]-P[x])*left(T[x])).sum(1)
                k=(m<2.75)&(dt<-.82)
                if k.any():
                    if C[x]["k"]=="r" and C[y]["k"]=="r": g=k&(o>-1.2)&(o<2.7); w=o-2.7
                    else: g=k&(o<1.0)&(o>-2.7); w=2.7+o
                    if g.any(): S[x][g]+=fx*w[g]; hit=True
                k=(m<2.6)&(dt>.92)&(np.abs(o)>.5)
                if k.any() and C[x]["din"]==C[y]["din"] and C[x]["dout"]==C[y]["dout"]: S[x][k]-=fx*np.sign(o[k])*(2.6-np.abs(o[k])); hit=True
        if not hit: break
        for x in range(n):
            if not S[x].any(): continue
            m=len(P[x]); u=np.arange(m); z=np.minimum(1,np.minimum(u,u[::-1])/4.0); s=S[x]
            for _ in range(3): s=np.convolve(np.pad(s,2,mode="edge"),np.ones(5)/5,"valid")
            q=P[x]+left(T[x])*(np.clip(s,-.7,.7)*z)[:,None]
            q=resample(q,1.0)[0]; P[x]=q; ch.add(x)
    r=[]; P1=[np.asarray(c["p"]) for c in C]
    for x in ch:
        p0=P0[x]; m=len(p0); u=np.linspace(0,1,m); uq=arc(P[x])/arc(P[x])[-1]; dv=np.stack([np.interp(u,uq,P[x][:,i]) for i in(0,1)],1)-p0
        nr=left(tang(p0)); o=(dv*nr).sum(1)
        for _ in range(4): o=np.convolve(np.pad(o,2,mode="edge"),np.ones(5)/5,"valid")
        z_=np.clip(np.minimum(np.arange(m),np.arange(m)[::-1])/min(9.0,max(2.0,m/3)),0,1); o*=z_*z_*(3-2*z_); R0=minR(p0); F0=offroad(p0)*m
        c_=np.asarray(C[x]["p"]); a_=arc(c_); g_=arc(p0); u_=np.unique(np.r_[a_,g_]); u_=u_[np.r_[True,np.diff(u_)>.15]]; u_[-1]=a_[-1]; B_=at(c_,a_,u_); N_=left(tang(B_)); O_=np.interp(u_,g_*a_[-1]/g_[-1],o)
        for f in(1.0,.7,.4):
            q=B_+N_*(O_*f)[:,None]
            if minR(q)>=min(5.0,R0*.8) and offroad(q)*m<=F0+1.5 and not any(audit.cross(q,P1[y]) and not audit.cross(c_,P1[y]) for y in range(n) if y!=x and C[y]["din"]==C[x]["din"]): P1[x]=q; r.append((js[x],q)); break
    return r
def relax(G):
    by=defaultdict(list)
    for j,c in enumerate(G.Cn):
        if "din" in c: by[c["node"]].append(j)
    K=[v for v in by.values() if 2<=len(v)<=160 and any(G.E[G.Cn[j]["din"]>>1]["rank"]>=2 for j in v)]; m=0
    for v,r in pmap(relax_t,[tuple(v) for v in K],G):
        for j,q in r: G.Cn[j]["p"]=q; m+=1
    log("relaxed conns",m,"of",sum(map(len,K)))
def relax_t(G,v): return relax_k(G,v)
def uncross(G):
    """同じ車線から分かれた線どうしが、離れた後にもう一度交わる所は、交わる所まで元の線（直進、無ければ短い方）を一緒にたどらせる"""
    A=defaultdict(list); n=0; bad=0
    for j,c in enumerate(G.Cn):
        if "din" in c: A[c["a"]].append(j)
    def cross_(p,q):   # q を元の線として、離れた後に p が q を横切る最後の所 (p の番号, q の番号)
        u=tang(q); D=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]); k=D.argmin(1); m=D[np.arange(len(p)),k]; sd=np.sign(u[k,0]*(p[:,1]-q[k,1])-u[k,1]*(p[:,0]-q[k,0]))
        ok=(k>0)&(k<len(q)-1); far=ok&(m>.35); last=None; cur=0
        for i in np.nonzero(far)[0]:
            if cur and sd[i]!=cur: last=i
            cur=sd[i]
        if last is None: return None
        i0=last
        while i0>1 and m[i0]>m[i0-1]: i0-=1
        return i0,int(k[i0])
    for a,v in A.items():
        if len(v)<2: continue
        v.sort(key=lambda j:(G.Cn[j]["k"]!="s",float(arc(G.Cn[j]["p"])[-1])))
        P={j:resample(G.Cn[j]["p"],0.5)[0] for j in v}
        for x in range(1,len(v)):
            j=v[x]
            for i in v[:x]:
                r=cross_(P[j],P[i])
                if not r: continue
                ip,iq=r; p,q=P[j],P[i]
                for w in (16,12,8,5):   # 8m … 2.5m 前後をなめらかにつなぐ
                    s0=max(0,iq-w); e0=min(len(p)-1,ip+w)
                    p0,p1=q[s0],p[e0]; t0=tang(q)[s0]; t1=tang(p)[e0]; L=np.hypot(*(p1-p0))
                    if L<.5: continue
                    t=np.linspace(0,1,max(4,int(L/.5)))[:,None]; h=(2*t**3-3*t**2+1)*p0+(t**3-2*t**2+t)*L*t0+(-2*t**3+3*t**2)*p1+(t**3-t**2)*L*t1
                    z=np.vstack([q[:s0],h,p[e0+1:]]); z=resample(z,.5)[0]
                    if not cross_(z,q): break
                P[j]=z; n+=1
        for j in v[1:]:
            if len(P[j])!=len(resample(G.Cn[j]["p"],0.5)[0]) or np.abs(P[j]-resample(G.Cn[j]["p"],0.5)[0]).max()>.01: G.Cn[j]["p"]=P[j]
    log("uncrossed",n); return n
RT=ctypes.CDLL("/home/claude/tl/rn/rt.so")
def grids(x0,z0,W,H):
    """0.5m の升: 車道（敷石の線路も）か、建物・塀か"""
    import blk
    X,Z=np.meshgrid(x0+(np.arange(W)+.5)*.5,z0+(np.arange(H)+.5)*.5); X=X.ravel();Z=Z.ravel(); r=((audit.bits(X,Z)&7)!=0)|audit.tram(X,Z); b=(blk.block(X,Z)|(blk.kind(X,Z)==9))&~r; return r.reshape(H,W),b.reshape(H,W)
def badlen(p,R,x0,z0):
    q=resample(p,.5)[0]; i=np.clip(((q[:,0]-x0)*2).astype(int),0,R[0].shape[1]-1); j=np.clip(((q[:,1]-z0)*2).astype(int),0,R[0].shape[0]-1); r=R[0][j,i]; b=R[1][j,i]; return float((~r).sum())*.5,float(b.sum())*.5
def bend(p):
    q=resample(p,1.0)[0]
    if len(q)<4: return 0.0
    u=np.diff(q,axis=0); h=np.arctan2(u[:,1],u[:,0]); d=np.abs((np.diff(h)+np.pi)%(2*np.pi)-np.pi); return float(np.maximum(0,d-.2).sum()+10*np.maximum(0,d-.42).sum())
def keep1(c):
    p=c["p"]; lo=p.min(0)-14; hi=p.max(0)+14; x0,z0=lo; W,H=[int(v)+1 for v in (hi-lo)*2]
    if W*H>400000: return None
    R=grids(x0,z0,W,H); o0,b0=badlen(p,R,x0,z0)
    if b0<1.0 and o0<3.0: return None
    r=R[0]; clr=np.zeros(r.shape,int); e=r.copy()
    for k in range(4):   # 端からの距離（0.5m ごと、2m まで）
        e2=e.copy(); e2[1:]&=e[:-1]; e2[:-1]&=e[1:]; e2[:,1:]&=e[:,:-1]; e2[:,:-1]&=e[:,1:]; clr+=e2; e=e2
    cost=np.where(r,1+np.array([3.0,1.6,.8,.3,0])[clr],np.where(R[1],60.0,9.0)).astype(np.float32)
    q=resample(p,.5)[0]; t=tang(q); a=min(3.0,(arc(p)[-1])/5); s_=q[0]+t[0]*a; e_=q[-1]-t[-1]*a
    ix=lambda v:int(np.clip((v[1]-z0)*2,0,H-1))*W+int(np.clip((v[0]-x0)*2,0,W-1)); out=(ctypes.c_int*20000)()
    k=RT.route(np.ascontiguousarray(cost).ctypes.data_as(ctypes.POINTER(ctypes.c_float)),W,H,ix(s_),ix(e_),out,20000)
    if k<2: return None
    g=np.array(out[:k])[::-1]; g=np.c_[(g%W+.5)*.5+x0,(g//W+.5)*.5+z0]; g=np.vstack([q[0],s_,g[1:-1],e_,q[-1]]); g=resample(g,.5)[0]
    sc=lambda z:(lambda o,b:o*1.0+b*4.0+bend(z)*6.0+arc(z)[-1]*.05)(*badlen(z,R,x0,z0)); best=(sc(p)-1.0,None); w=np.minimum(np.arange(len(g)),np.arange(len(g))[::-1])*.5; w=np.clip((w-.4)/2.0,0,1)[:,None]; z=g.copy()
    for it in range(1,1201):
        m=z.copy(); m[1:-1]=(z[:-2]+z[2:])/2; z=z+(m-z)*w
        if it in(20,50,110,220,400,700,1200):
            v=sc(z)
            if v<best[0]: best=(v,z.copy())
    if best[1] is None: return None
    o1,b1=badlen(best[1],R,x0,z0); return best[1],o0,b0,o1,b1
def keep_k(G,j): return keep1(G.Cn[j])
def keepin(G):
    """交差点の中の線が、建物・塀や道の無い所を横切る所は、路面の上を通る道筋に引き直す"""
    js=[j for j,c in enumerate(G.Cn) if "din" in c and len(c["p"])>3 and arc(c["p"])[-1]>6]; n=0; S=np.zeros(4)
    for j,r in pmap(keep_k,js,G):
        if r: G.Cn[j]["p"]=r[0]; n+=1; S+=np.array(r[1:],float)
    log("路面の上に引き直した線",n,"路面なし m",S.round().tolist()); return n
def finish_geo(G):
    G.force=set(); r=finish_geo_(G); E=G.E
    for d in G.inL:
        e=E[d>>1]; r_=e["L"]-G.trimE[d]-G.trimS[d]; a,b=G.cl[e["n0"]],G.cl[e["n1"]]
        if e["rank"]<2 or a==b: continue
        if G.deg[e["n0"]]<3 and G.deg[e["n1"]]<3 and len(G.members[a])==1 and len(G.members[b])==1: continue
        if (r_<(18.0 if e["L"]<34 else 9.5) and e["L"]<40 and a in G.sigK and b in G.sigK) or (r_<5.0 and len(G.MV.get(d,[]))>1) or (r_<7.5 and (a in G.sigK or b in G.sigK) and e["L"]<30): G.force.add((str(e["n0"]),str(e["n1"])))
    fp="/home/claude/tl/force.json"; old={tuple(q) for q in json.load(open(fp))} if os.path.exists(fp) else set(); json.dump(sorted(old|G.force),open(fp,"w")); log("force",len(old),"+",len(G.force-old)); return r
def finish_geo_(G):
    heights(G,False); repel(G)
    for it in range(3):
        w=widen(G) if it<2 else 0; w+=clear_ends(G)
        if not (separate(G) or w): break
        lanes_of(G); conns(G); heights(G,False)
    if stubs(G):
        ys=[c for c in G.Cn if "din" not in c]; G.Cn=ys; conns(G); heights(G,False)
    relax(G); relax(G); heights(G)
def separate(G):
    """交差点・合流の口で重なる車線は、離れる所まで短くする（そこから先は交差点の中の線にする）"""
    L=[dict(p=np.insert(l["p"],1,l["y"],1)) for l in G.L]; s,op,oi,sm,si=near(L); E=G.E; want={}
    big=lambda d:E[d>>1]["rank"]
    def key(d,end):   # 大きいほど残す
        main=(d in G.nx) if end else (d in G.pv); return (E[d>>1]["rank"],not E[d>>1]["link"],main,ndir(E[d>>1],d),-d)
    for dist,idx,lim in((op,oi,2.0),(sm,si,2.1)):
        for a in np.nonzero(dist<lim)[0]:
            i,j=int(s["id"][a]),int(idx[a]); d,o=G.L[i]["d"],G.L[j]["d"]
            if big(d)<2 or big(o)<2 and dist is op or (d>>1)==(o>>1): continue
            for end in(True,False):
                n=G.nto(d) if end else G.nfrom(d); K=G.cl[n]; far=(s["L"][a]-s["s"][a]) if end else s["s"][a]
                if far>42 or K not in (G.cl[G.nto(o)],G.cl[G.nfrom(o)]): continue
                oend=G.cl[G.nto(o)]==K
                if key(d,end)>key(o,oend): continue
                q=(d,end); want[q]=max(want.get(q,0),far+2.0)
    m=0
    for (d,end),x in want.items():
        T=G.trimE if end else G.trimS; o_=G.trimS if end else G.trimE; Ln=E[d>>1]["L"]; lim=max(0,min(48.0,Ln-o_[d]-3.0,Ln*0.75)); t=min(T[d]+x,lim)
        if t>T[d]+0.5: T[d]=t; m+=1
    log("separated ends",m); return m
def as_T(G):
    T=as_T0(G)
    for l,q in zip(T["lanes"],G.L): l["p"][:,1]=q["y"]
    for l,q in zip(T["conns"],G.Cn): l["p"][:,1]=q["y"]
    return T
if __name__=="__main__":
    G=run(); finish_geo(G)
    pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); log("saved")
