"""段 4: 車線の線を作り、区間ごとに切って、交差点の中のつなぎ線を作る"""
from net3 import *
import multiprocessing as mp
_G=None
def _call(a): f,I=a; return [(i,f(_G,i)) for i in I]
def pmap(f,items,G,n=4):
    """fork で 4 つに分けて計算"""
    global _G; _G=G; I=list(items); ch=[(f,I[k::64]) for k in range(64)]
    with mp.get_context("fork").Pool(n) as P: return [q for r in P.imap_unordered(_call,ch) for q in r]
def ext_scan_i(G,ci): return ext_scan(G,G.ch[ci])
def layout_i(G,ci): G.pkpos={}; r=layout(G,ci); return r,G.pkpos,G.lrs
def ndir(e,d): return e["nf"] if not d&1 else e["nb"]
def widths(G):
    """通りごとに端を読み、区間ごとの自分の道の幅（中央値）を持つ"""
    G.X={}; G.loc={}
    for ci,X in pmap(ext_scan_i,range(len(G.ch)),G): G.X[ci]=X
    for ci,c in enumerate(G.ch):
        X=G.X[ci]
        for d,s0,s1 in X["rng"]:
            k=X["ok"]&(X["ed"]==d); L=s1-s0
            if not k.any(): G.loc[d]=None; continue
            t=X["t"]; a,b=X["a"],X["b"]; e1=s1-G.trimE[d]
            kn=k&(t>e1-32)
            G.loc[d]=dict(a=float(np.percentile(a[k],60)),b=float(np.percentile(b[k],40)),ae=float(np.percentile(a[kn],60)) if kn.any() else None,be=float(np.percentile(b[kn],40)) if kn.any() else None,n=int(k.sum()))
def fixn(G):
    """幅に入らない車線数を減らす。通りの中で 1 区間だけ違う数もならす"""
    st=Counter()
    for i,e in enumerate(G.E):
        if e["int"] or e["rank"]<2: continue
        l=G.loc.get(2*i)
        if not l: continue
        W=l["b"]-l["a"]; tot=e["nf"]+e["nb"]
        while tot*2.55>W+0.3 and tot>(1 if e["one"] else 2) and e["L"]>25:
            if e["one"]: e["nf"]-=1
            elif e["nf"]>=e["nb"]: e["nf"]-=1
            else: e["nb"]-=1
            tot-=1; st["cut"]+=1
    log("lane count reduced",dict(st))
def heads(G):
    G.endhd={}; G.Kin=defaultdict(list)
    for d in G.D:
        if G.E[d>>1]["int"]: continue
        p=G.dirpl(d); s=arc(p); L=s[-1]; v=at(p,s,max(L-3,L*.7))-at(p,s,max(0,L-22)); G.endhd[d]=math.degrees(math.atan2(v[1],v[0])); G.Kin[G.cl[G.nto(d)]].append(d)
def pockets(G):
    """信号のある交差点の手前の右折車線。車線を横へ振らずに（振っても 1.2m まで）入る幅がある所だけ"""
    G.pocket={}; G.shift={}; st=Counter(); lr=G.lr
    for d in G.D:
        e=G.E[d>>1]
        if e["int"] or e["rank"]<2 or e["link"]: continue
        K=G.cl[G.nto(d)]
        if K not in G.sigK: continue
        mv=G.MV.get(d,[]); R=[o for o,th,p in mv if th>40]; S=[o for o,th,p in mv if abs(th)<=40]
        if not R: continue
        hi=G.endhd[d]; opp=[q for q in G.Kin[K] if q!=d and abs(wrap(G.endhd[q]-hi))>135 and any(abs(th)<=45 for _,th,_ in G.MV.get(q,[]))]
        if not opp: st["no opposing"]+=1; continue
        n=ndir(e,d); so=max([ndir(G.E[o>>1],o) for o in S],default=0)
        if S and n>so and n>=2: st["has"]+=1; continue
        if not S: st["T"]+=1; continue
        L=e["L"]-G.trimE[d]-G.trimS[d]
        if L<30: st["short"]+=1; continue
        q=lr.get(d); l=G.loc.get(d)
        if not q or not l or l["ae"] is None: st["noloc"]+=1; continue
        P0,Pn,w=q["e"]; kr=l["be"]-(Pn+w/2)-0.25; need=2.65
        if e["one"]: av=(P0-w/2)-l["ae"]-0.1; rk=0.0; sh=max(0.0,need-av); shr=0.0
        else:
            r=lr.get(d^1); P0r,Pnr,wr=r["s"]; av=(P0-w/2)+(P0r-wr/2); lk=-l["ae"]-(Pnr+wr/2)-0.25; tot=max(0.0,need-av); sh=min(max(kr,0),tot/2); shr=min(max(lk,0),tot-sh); sh=min(max(kr,0),tot-shr)
            if sh+shr<tot-0.02: st["narrow"]+=1; continue
        if sh>1.25 or shr>1.25 or (e["one"] and sh>kr+0.02): st["narrow"]+=1; continue
        Lp=min(45.0 if e["rank"]>=4 else 35.0,L*0.6); T=min(30.0,max(L*0.35,10)); wp=min(3.25,max(av+sh+shr,need))
        G.pocket[d]=dict(L=Lp,taper=T,sh=sh,shr=shr,w=(wp+w)/2); st["ok"]+=1; st["ok, no shift"]+=sh<0.05 and shr<0.05
    log("right-turn pockets",dict(st))
def sstep(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def layout(G,ci):
    """通り ci の車線の線: [{id, i0, i1(点の範囲), p}] と、点ごと・区間ごとの車線 id の並び（k=0 が中央の側）"""
    c=G.ch[ci]; X=G.X[ci]; E=G.E; t=X["t"]; n=len(t); ok=X["ok"]; big=X["big"]
    win=10 if big else 7; P=np.full((n,9),np.nan); N=np.zeros(n,int); WD=np.full(n,3.0)
    a=rollp(X["a"],ok,win,60); b=rollp(X["b"],ok,win,40)
    if a is None: a=np.full(n,-3.0); b=np.full(n,3.0)
    if big:   # 端の線のなめらかさ（どちらの端を頼りにするか）
        # いつもの幅より急に広い所（広場・駐車場の口・道の合流）の端は当てにせず、前後からまっすぐ通す
        tw=np.zeros(n)
        for d,s0,s1 in X["rng"]:
            e=E[d>>1]; k=(t>=s0-1e-6)&(t<=s1+1e-6); tw[k]=(ndir(e,d)+(0 if e["one"] else ndir(e,d^1)))*2.9
        g_=np.nonzero(tw>0)[0]
        if len(g_): tw=tw[g_[np.clip(np.searchsorted(g_,np.arange(n)),0,len(g_)-1)]]
        ex=(b-a)-tw; nm=rollp(np.where(ok,ex,np.nan),ok&~np.isnan(ex),90,35); nm=np.minimum(np.where(np.isnan(nm),0,nm),7.0); dv=np.maximum(0,ex-np.maximum(nm,0.0)-0.9); trust=np.where(ok,1/(1+(dv/0.6)**2),1.0); trust=np.maximum(trust,0.02)
        gd=ok&(trust>.6)&(b-a<tw+9); ea,eb=rollp(X["a"],ok,20,55),rollp(X["b"],ok,20,45)
        if gd.sum()>6:   # 当てにしない所の端は、前後の当てになる端の値（なめらかにつなぐ）に置きかえる
            ga,gb=rollp(X["a"],gd,20,55),rollp(X["b"],gd,20,45); u=np.where(ok,trust,0.0); u=np.where(gd,1.0,np.minimum(u,.5)); ea=ea*u+ga*(1-u); eb=eb*u+gb*(1-u); w=np.where(gd,1.0,0.05); trust=np.where(gd|~ok,trust,np.minimum(trust,.1))
        else: ea,eb=np.full(n,-tw.mean()/2-.4),np.full(n,tw.mean()/2+.4); w=np.ones(n); trust=np.full(n,.05)
        q=smooth(np.stack([ea,eb],1),w,0.0,lam(1)*4e3); al,bl=q[:,0],q[:,1]
        va=np.abs(np.diff(al)).sum(); vb=np.abs(np.diff(bl)).sum()
    runs=[]; NN={}
    for d,s0,s1 in X["rng"]:
        e=E[d>>1]; k=np.nonzero((t>=s0-1e-6)&(t<=s1+1e-6))[0]
        if len(k)==0: k=np.array([int(np.argmin(np.abs(t-(s0+s1)/2)))])
        nn=ndir(e,d) if (e["one"] or e["rank"]>1 or e["link"]) else 1; N[k]=nn; runs.append((d,k[0],k[-1],s0,s1)); NN[d]=nn
    if big:
        # 余り: 車線の束のほかに残る幅（長い窓の低い方）。中央の側に取っておき、右折車線の所で車線が横へ振れないようにする
        tot=np.zeros(n); opp=np.zeros(n); two=np.zeros(n,bool)
        for d,i0,i1,s0,s1 in runs:
            e=E[d>>1]; K=slice(i0,i1+1); N_=NN[d]; m=0 if e["one"] else ndir(e,d^1); tot[K]=N_+m; opp[K]=m; two[K]=not e["one"]
        gi=np.nonzero(tot>0)[0]; near=gi[np.clip(np.searchsorted(gi,np.arange(n)),0,len(gi)-1)]; tot=tot[near]; opp=opp[near]; two=two[near]
        W=b-a; Wl=rollp(np.where(ok,W,np.nan),ok,45,22); w_=np.clip((Wl-0.4)/tot,2.35,W1); w_=smooth(w_[:,None],np.ones(n),0.0,2e4)[:,0]; WD=w_
        room=np.maximum(0,Wl-tot*w_-0.6); room=smooth(np.minimum(room,3.0)[:,None],np.ones(n),0.0,2e4)[:,0]
    for d,i0,i1,s0,s1 in runs:
        e=E[d>>1]; k=np.arange(i0,i1+1); nn=NN[d]; r=e["rank"]
        if r<=1 and not e["link"] or not big:
            W=b[k]-a[k]; mid=np.clip((a[k]+b[k])/2,-3,3)*np.clip((16-W)/5,0,1); mid=smooth(mid[:,None],np.ones(len(mid)),lam(40))[:,0]
            of=np.clip(np.minimum(W/4,W/2-1.0),0.12,1.6); sk=t[k]; u0,u1=s0+G.trimS[d]+9,s1-G.trimE[d]-9
            if u1-u0>12:   # 交差点の口では端の読みがくずれるので、手前の位置のまま入る
                i_=np.nonzero((sk>=u0)&(sk<=u1))[0]
                if len(i_)>3:
                    m_=float(np.median(of[i_])); a_,b_=i_[0],i_[-1]
                    for z,lo,hi in((a_,0,a_),(b_,b_+1,len(sk))):
                        of[lo:hi]=np.maximum(of[z],m_*.9); mid[lo:hi]=mid[z]
                    of=smooth(of[:,None],np.ones(len(of)),lam(12))[:,0]
            if e["one"]:
                for q in range(nn): P[k,q]=mid+(q-(nn-1)/2)*np.clip(W/nn,2.4,3.0)
            else: P[k,0]=mid+of   # すれ違えない細い道は、道の真ん中へ寄せる
            continue
        w=w_[k]; rm=room[k]
        if e["one"]:
            left_=np.median(b[k]-a[k]-nn*w)
            if nn==1 and left_<4.0: st_=(a[k]+b[k])/2-w/2 if big else 0; st_=(al[k]+bl[k])/2-w/2
            elif va<=vb*1.15: st_=al[k]+0.3+rm*(0.5+0.5*np.clip((rm-0.8)/0.8,0,1))
            else: st_=bl[k]-0.3-nn*w-np.minimum(rm/2,0.55)
            for q in range(nn): P[k,q]=st_+w*(q+0.5)
        else:
            m=ndir(e,d^1); c0=(al[k]+bl[k])/2+ (m-nn)*w/2; g=rm/2*np.clip((rm-0.8)/0.8,0,1)   # c0: 上りと下りの境（道の真ん中から車線数の差だけずらす）
            for q in range(nn): P[k,q]=c0+g+w*(q+0.5)
        # 右折車線のための小さな寄せ
        pk=G.pocket.get(d); rv=G.pocket.get(d^1) if not e["one"] else None; s=t[k]
        if pk:
            e1=s1-G.trimE[d]; sp=e1-pk["L"]; be=sstep((s-(sp-pk["taper"]))/pk["taper"]); P[k,:nn]+=(pk["sh"]*be)[:,None]; G.pkpos[d]=dict(ci=ci,sp=sp,e1=e1,w=pk["w"])
        if rv:
            e0=s0+G.trimE[d^1]; sp=e0+rv["L"]; be=sstep(((sp+rv["taper"])-s)/rv["taper"]); P[k,:nn]+=(rv["shr"]*be)[:,None]
    PR={}
    for d,i0,i1,s0,s1 in runs:
        x=P[i0:i1+1,:NN[d]].copy()
        for q in range(x.shape[1]):
            g=~np.isnan(x[:,q]); x[:,q]=np.interp(np.arange(len(x)),np.nonzero(g)[0],x[g,q]) if g.any() else (0.0 if q==0 else x[:,q-1]+2.8)
        PR[d]=x
    G.lrs={}
    if big and not G.pocket:
        for d,i0,i1,s0,s1 in runs:
            if E[d>>1]["rank"]<2 or E[d>>1]["link"]: continue
            nn=NN[d]; ke=np.nonzero((t>=max(s0,s1-G.trimE[d]-30))&(t<=s1-G.trimE[d]+2))[0]; ks=np.nonzero((t>=s0+G.trimS[d]-2)&(t<=min(s1,s0+G.trimS[d]+30)))[0]
            f=lambda q:(float(np.median(P[q,0])),float(np.median(P[q,nn-1])),float(np.median(WD[q])))
            if len(ke) and len(ks): G.lrs[d]=dict(e=f(ke),s=f(ks))
    # 区間の並び → 車線の id
    ids=[]; nid=0; prev=None; lanes={}
    for r,(d,i0,i1,s0,s1) in enumerate(runs):
        nn=NN[d]
        if prev is None: cur=list(range(nid,nid+nn)); nid+=nn
        else:
            pd,pi0,pi1,pcur=prev; m=len(pcur); best=None
            pa=np.median(PR[pd][-9:],0); qa=np.median(PR[d][:9],0)
            for sh in range(-(m-1),nn):   # 新しい k = 古い k + sh
                pr=[(q,q+sh) for q in range(m) if 0<=q+sh<nn]
                if len(pr)<min(m,nn): continue
                co=np.mean([abs(pa[x]-qa[y]) for x,y in pr])
                if best is None or co<best[0]-1e-6: best=(co,sh,pr)
            cur=[-1]*nn
            for x,y in best[2]: cur[y]=pcur[x]
            for y in range(nn):
                if cur[y]<0: cur[y]=nid; nid+=1
        prev=(d,i0,i1,cur); ids.append((d,i0,i1,s0,s1,cur))
        for q,i in enumerate(cur): lanes.setdefault(i,[]).append((i0,i1,q,r))
    LC=(130 if big else 48); out={}; TL=np.full((n,9),-99.0); TH=np.full((n,9),99.0)
    if big:   # 車線が動いてよい範囲（路面の中・自分の側の中）
        ar=rollp(X["a"],ok,4,75); br=rollp(X["b"],ok,4,25)
        for d,i0,i1,s0,s1 in runs:
            e=E[d>>1]; k=np.arange(i0,i1+1); nn=NN[d]; w=WD[k]; m=0 if e["one"] else ndir(e,d^1); tr=trust[k]; ctr=(ar[k]+br[k])/2*tr+(al[k]+bl[k])/2*(1-tr)
            for q in range(nn):
                l_=ar[k]+0.15+w*(m+q+0.5); h_=br[k]-0.15-w*(nn-q-0.5); l_=l_ if e["one"] else np.maximum(l_,ctr+(m-nn)*w/2+1.2+w*q); c_=(l_+h_)/2 if e["one"] else np.maximum((l_+h_)/2,ctr+(m-nn)*w/2+1.17+w*q); b_=l_>h_; TL[k,q]=np.where(b_,c_,l_); TH[k,q]=np.where(b_,c_,h_)
    else:
        ar=rollp(X["a"],ok,2,70); br=rollp(X["b"],ok,2,30)
        if ar is not None:
            for d,i0,i1,s0,s1 in runs:
                e=E[d>>1]; k=np.arange(i0,i1+1); nn=NN[d]
                for q in range(nn):
                    if e["one"]: l_=ar[k]+1.0+2.4*q; h_=br[k]-1.0-2.4*(nn-1-q)
                    else: l_=np.minimum(P[k,0],(ar[k]+br[k])/2+0.8); h_=np.maximum(br[k]-1.0,l_)
                    c_=(l_+h_)/2; b_=l_>h_; TL[k,q]=np.where(b_,c_,l_)-0.05; TH[k,q]=np.where(b_,c_,h_)+0.05
    for i,rs in lanes.items():
        # 途切れなく続く区間の範囲（間の交差点の中は前後から補う）
        i0,i1=rs[0][0],rs[-1][1]; m=i1-i0+1; off=np.full(m,np.nan); lo=np.full(m,-99.0); hi=np.full(m,99.0)
        for a0,a1,q,r in rs: off[a0-i0:a1-i0+1]=P[a0:a1+1,q]; lo[a0-i0:a1-i0+1]=TL[a0:a1+1,q]; hi[a0-i0:a1-i0+1]=TH[a0:a1+1,q]
        g=np.nonzero(~np.isnan(off))[0]; off=np.interp(np.arange(m),g,off[g]); K=slice(i0,i1+1)
        T=X["base"][K]+X["nr"][K]*off[:,None]; w=np.where(X["ok"][K],trust[K] if big else 1.0,0.03 if big else 0.08)
        # 端の点: 路面の端がちゃんと読めた所だけ強く留める。交差点の中で終わる車線は、手前の向きのまま伸ばす
        okk_=X["ok"][K]
        for e_ in(0,-1):
            if okk_[e_] or okk_.sum()<4: w[e_]=max(w[e_],.5)
            else:
                z=np.nonzero(okk_)[0]; z=np.arange(0,z[0]) if e_==0 else np.arange(z[-1]+1,m); w[z]=0.002
        S=T.copy(); ww=w.copy()
        if True:
            okk=X["ok"][K]; B0=X["base"][K]; nr=X["nr"][K]; T2=T.copy(); nd=np.zeros(m)
            for a0,a1,q,r in rs:   # 右折車線のための寄せは守る
                for dd in (runs[r][0],runs[r][0]^1):
                    pq=G.pocket.get(dd)
                    if pq and (pq["sh"] if dd==runs[r][0] else pq["shr"])>0.05: ww[a0-i0:a1-i0+1]=np.maximum(ww[a0-i0:a1-i0+1],3.0)
            for it in range(14):
                S=smooth(T2,ww,lam(LC)); o=((S-B0)*nr).sum(1); v=np.where(o<lo,lo-o,np.where(o>hi,hi-o,0.0)); bad=(np.abs(v)>0.08)&okk
                if not bad.any(): break
                T2=np.where(bad[:,None],B0+nr*np.clip(o+v,lo,hi)[:,None],T2); ww=np.where(bad,np.minimum(ww*2.5+0.5,400),ww)
        out[i]=dict(i0=i0,i1=i1,p=S,s=t[K],T=T,w=w)
    # ここで終わる（始まる）車線の、路面の端が読めない口の所は、となりの続く車線と並べる
    if big:
        okA=X["ok"]
        for i,l in out.items():
            m=len(l["p"]); K=np.arange(l["i0"],l["i1"]+1); kk=np.nonzero(okA[K])[0]
            if len(kk)<4: continue
            for tail in(True,False):
                run=lanes[i][-1 if tail else 0][3]; cur=ids[run][5]
                js=[j for j in cur if j!=i and ((out[j]["i1"]>l["i1"]) if tail else (out[j]["i0"]<l["i0"]))]
                if not js: continue
                q=cur.index(i); j=min(js,key=lambda j:abs(cur.index(j)-q)); o=out[j]
                z=np.arange(kk[-1]+1,m) if tail else np.arange(0,kk[0]); e_=kk[-1] if tail else kk[0]
                if len(z)==0: continue
                g=K[z]-o["i0"]; ge=K[e_]-o["i0"]
                if ge<0 or ge>=len(o["p"]) or g.min()<0 or g.max()>=len(o["p"]): continue
                n_=left(tang(o["p"])); dl=(l["p"][e_]-o["p"][ge]); de=float(dl@n_[ge]); w0=2.75*abs(cur.index(j)-q); sg=1.0 if q>cur.index(j) else -1.0; de=sg*max(abs(de) if de*sg>0 else 0,w0) if abs(de)<w0 or de*sg<0 else de
                de=sg*min(abs(de),3.6*abs(cur.index(j)-q)); f=np.clip(np.abs(z-e_)/8.0,0,1)[:,None]; tgt=o["p"][g]+n_[g]*de; l["p"][z]=l["p"][z]*(1-f)+tgt*f
    if big:   # 端を当てにしない所で、となりの車線と近づきすぎた短い方の車線を離す
        for r_ in range(2):
            SH={i:np.zeros(len(l["p"])) for i,l in out.items()}
            for d,i0,i1,s0,s1,cur in ids:
                k=np.arange(i0,i1+1); O=[((out[i]["p"][k-out[i]["i0"]]-X["base"][k])*X["nr"][k]).sum(1) for i in cur]; ln=[out[i]["i1"]-out[i]["i0"] for i in cur]; a_=int(np.argmax(ln))
                for q in range(a_+1,len(cur)): f=np.maximum(0,O[q-1]+2.75-O[q]); O[q]=O[q]+f; SH[cur[q]][k-out[cur[q]]["i0"]]=f
                for q in range(a_-1,-1,-1): f=np.minimum(0,O[q+1]-2.75-O[q]); O[q]=O[q]+f; SH[cur[q]][k-out[cur[q]]["i0"]]=f
            if max(np.abs(v).max() for v in SH.values())<.15: break
            for i,v in SH.items():
                if np.abs(v).max()<.15: continue
                l=out[i]; m=len(v); u=np.where(np.abs(v)>.02,1.0,.25); 
                K=slice(l["i0"],l["i1"]+1); v=smooth(v[:,None],u,lam(40))[:,0] if m>=5 else v; l["p"]=l["p"]+X["nr"][K]*v[:,None]
    return dict(ids=ids,lanes=out)
def not_div(G,d): return False
