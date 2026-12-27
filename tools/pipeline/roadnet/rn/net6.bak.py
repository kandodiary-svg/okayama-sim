"""段 6: 高さ（路面の三角形から）"""
from net5 import *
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
                    if min(fe,fs)<34: continue
                if j not in RS: q=L[j]["p"][:,[0,2]]; RS[j]=resample(q if len(q)>1 else np.vstack([q,q]),1.0)[0]
                u=RS[j]; p=np.array([s["x"][a],s["z"][a]]); k=int(np.argmin(np.hypot(*(u-p).T))); n=np.array([s["hz"][a],-s["hx"][a]]); o_=float((u[k]-p)@n)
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
                    lim=1.75 if tw else 2.1 if e["rank"]>=2 else 1.8
                    if (q.max(0)+2.5<p.min(0)).any() or (q.min(0)-2.5>p.max(0)).any(): continue
                    k=np.nonzero(np.min(np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]),1)<lim)[0]
                    if len(k)==0: continue
                    if l.get("pocket") and tw and end: drop.add(d); continue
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
    heights(G)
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
