"""段 5: 車線を区間ごとに切り、交差点の中のつなぎ線を作る → lanes / conns"""
from net4 import *
import audit
def cut(l,ts,sa,sb,step=2.0):
    """車線の線 l を通りの距離 sa..sb で切る"""
    n=max(2,int(math.ceil((sb-sa)/step))+1); q=np.linspace(sa,sb,n); return np.stack([np.interp(q,l["s"],l["p"][:,0]),np.interp(q,l["s"],l["p"][:,1])],1)
def unit(v): return v/(np.hypot(*v)+1e-12)
def headE(p): 
    s=arc(p); a=at(p,s,max(0,s[-1]-2.5)); return unit(p[-1]-a) if s[-1]>1e-6 else np.array([1.,0.])
def headS(p):
    s=arc(p); b=at(p,s,min(2.5,s[-1])); return unit(b-p[0]) if s[-1]>1e-6 else np.array([1.,0.])
def bez(P0,P1,P2,P3,step=1.0):
    L=np.hypot(*(P1-P0))+np.hypot(*(P2-P1))+np.hypot(*(P3-P2)); n=max(4,int(L/step)+1); t=np.linspace(0,1,n)[:,None]; f=1-t
    return f**3*P0+3*f*f*t*P1+3*f*t*t*P2+t**3*P3
def minR(p):
    if len(p)<3: return 1e9
    d=np.diff(p,axis=0); L=np.hypot(*d.T); k=L>1e-4; d=d[k];L=L[k]
    if len(d)<2: return 1e9
    a=np.arctan2(d[:,1],d[:,0]); da=np.abs((np.diff(a)+np.pi)%(2*np.pi)-np.pi); r=(L[1:]+L[:-1])/2/np.maximum(da,1e-6); return float(r.min())
def offroad(p,hw=0.85):
    q,_=resample(p,1.0); t=tang(q); n=left(t); m=np.zeros(len(q))
    for w in(-hw,hw): m+=~isroad(q+n*w)
    return float(m.mean())
def turnpath(A,da,B,db,kind):
    """入口の車線の終わり A（向き da）から出口の車線の始め B（向き db）へ。直線 → 円弧 → 直線"""
    ch=B-A; D=np.hypot(*ch); cr=da[0]*db[1]-da[1]*db[0]; dt=float(np.clip(da@db,-1,1)); th=math.atan2(abs(cr),dt)
    if D<0.05: return np.array([A,B+db*0.05])
    if th<math.radians(12) or abs(cr)<1e-3:
        h=D*0.4; return bez(A,A+da*h,B-db*h,B)
    dA=(ch[0]*db[1]-ch[1]*db[0])/cr; dB=(da[0]*ch[1]-da[1]*ch[0])/cr   # A+da*dA = B-db*dB
    if dA>0.8 and dB>0.8 and th<math.radians(150):
        X=A+da*dA; tn=math.tan(th/2); tm=min(dA,dB); best=None
        for R in sorted({tm/tn,min(tm/tn,25.0),min(tm/tn,16.0),min(tm/tn,11.0),min(tm/tn,8.0),min(tm/tn,6.0)},reverse=True):
            t=R*tn; h=4/3*math.tan(th/4)*R; P0=X-da*t; P3=X+db*t; mid=bez(P0,P0+da*h,P3-db*h,P3)
            p=np.vstack([resample(np.array([A,P0]),2.0)[0][:-1] if dA-t>0.3 else np.zeros((0,2)),mid,resample(np.array([P3,B]),2.0)[0][1:] if dB-t>0.3 else np.zeros((0,2))])
            if np.hypot(*(p[0]-A))>1e-6: p[0]=A
            if np.hypot(*(p[-1]-B))>1e-6: p[-1]=B
            o=offroad(p); sc=o*10+ (0.9 if R<7.5 else 0)+ (0.0 if R>11 else 0.15)
            if best is None or sc<best[0]-0.02: best=(sc,p)
            if o==0 and R>=11: break
        return best[1]
    best=None
    for f in(0.35,0.5,0.7,0.9):
        p=bez(A,A+da*D*f,B-db*D*f,B); sc=offroad(p)*4+8/max(1.0,minR(p))
        if best is None or sc<best[0]: best=(sc,p)
    return best[1]
def lanes_of(G):
    """G.L: 車線（線・区間・番号・節点）。G.inL[d] = 区間 d の終わりの車線（k=0 右から）, G.outL[d] = 始まりの車線"""
    G.L=[]; G.Cn=[]; G.inL={}; G.outL={}; G.idL={}; G.span={}
    for ci,Y in G.LY.items():
        R_=Y["ids"]; sp_=[(q[3]+G.trimS[q[0]],q[4]-G.trimE[q[0]]) for q in R_]
        for r_,(d,i0,i1,s0,s1,cur) in enumerate(R_):
            e=G.E[d>>1]; sa=s0+G.trimS[d]; sb=s1-G.trimE[d]; nn=len(cur); key=(str(G.nfrom(d)),str(G.nto(d))); ky=(e['k0'],e['k1']) if not d&1 else (e['k1'],e['k0']); pk=G.pkpos.get(d); ins=[];outs=[]
            G.span[d]=(sa,sb)
            if sb-sa<0.6: m=(sa+sb)/2; sa,sb=m-0.3,m+0.3
            if pk and pk["sp"]-sa<8: pk=None
            def mk(p,k,n,fr,to,**kw):
                G.L.append(dict(p=p,d=d,k=k,n=n,fr=fr,to=to,key=ky,ci=ci,**kw)); return len(G.L)-1
            LS=sb-sa; pc=R_[r_-1][5] if r_ else None; nc=R_[r_+1][5] if r_+1<len(R_) else None; SA,SB=sa,sb
            for q,i in enumerate(cur):
                l=Y["lanes"][i]; sa,sb=SA,SB
                if e["rank"]>=2 and nn>1:
                    if pc is not None and i not in pc and any(x in pc for x in cur): g=SA-sp_[r_-1][1]; sa=SA+min(max(0.0,26-g),LS*(.45 if nc is not None and i not in nc else .6))
                    if nc is not None and i not in nc and any(x in nc for x in cur): g=sp_[r_+1][0]-SB; sb=SB-min(max(0.0,26-g),LS*(.45 if pc is not None and i not in pc else .6)) if g<14 else SB
                if pk and q==0 and pk["sp"]-sa<8: sa=min(sa,SA+14) if sa>SA else sa; pk["sp"]=max(pk["sp"],sa+2) if sa>SA else pk["sp"]      # 途中から増える車線に右折車線が付く所: 先に 14m で増やし、そのすぐ先で分ける
                if pk and q==0:
                    sp=pk["sp"]; nd="x%d"%d; tl_=16.0 if e["rank"]>=4 else 14.0
                    A=mk(cut(l,0,sa,sp),0,nn,key[0],nd,id=i,sa=sa,sb=sp); T_=mk(cut(l,0,sp+2,sb),1,nn+1,nd,key[1],id=i,sa=sp+2,sb=sb,after=1)
                    G.Cn.append(dict(a=A,b=T_,p=cut(l,0,sp,sp+2,1.0),k="s",node=nd,chain=1))
                    base=cut(l,0,min(sp+tl_,sb-4),sb); tg=tang(base); w=G.pkw[d]; pp=base-left(tg)*w
                    P_=mk(pp,0,nn+1,nd,key[1],id=-1,sa=min(sp+tl_,sb-4),sb=sb,pocket=1)
                    G.Cn.append(dict(a=A,b=P_,p=bez(G.L[A]["p"][-1],G.L[A]["p"][-1]+headE(G.L[A]["p"])*tl_*.45,pp[0]-headS(pp)*tl_*.45,pp[0]),k="s",node=nd,split=1))
                    outs.append(A); ins=[P_,T_]
                else:
                    A=mk(cut(l,0,sa,sb),q+(1 if pk else 0),nn+(1 if pk else 0),key[0],key[1],id=i,sa=sa,sb=sb); outs.append(A); ins.append(A)
            G.inL[d]=ins; G.outL[d]=outs
def assign(G,d):
    """交差点の入口 d の車線を、動きに割り当てる: [(入口の車線, 出口の車線, kind, 出口区間)]"""
    mv=G.MV.get(d,[]); I=G.inL[d]; n=len(I)
    if not mv: return []
    nx=G.nx.get(d,(None,))[0]; S=None
    for o,th,p in mv:
        if o==nx: S=o
    if S is None:
        c=[(abs(th),o) for o,th,p in mv if abs(th)<35]
        if c: S=min(c)[1]
    thS=next((th for o,th,p in mv if o==S),0.0)
    isL=lambda o,th: G.mg[(d,o)]>0 if (d,o) in G.mg and G.nx.get(d,(None,))[0] is not None else (th<thS and (S is not None or th<=0))
    Ls=sorted([(th,o) for o,th,p in mv if o!=S and isL(o,th)]); Rs=sorted([(th,o) for o,th,p in mv if o!=S and not isL(o,th)])
    e=G.E[d>>1]; out=[]; pock=G.L[I[0]].get("pocket"); no=lambda o:len(G.outL.get(o,[]))
    use={q:set() for q in range(n)}   # q = k（0 右）
    if n==1: use[0]={"L","S","R"}
    else:
        if Ls: use[n-1].add("L")
        if Rs: use[0].add("R")
        if S is not None:
            ss=list(range(n)); m=max(1,no(S))
            if pock: ss.remove(0)
            K=G.cl[G.nto(d)]; big=max([G.E[o>>1]["rank"] for _,o in Rs],default=-1)
            if len(ss)>m and Rs and 0 in ss and len(ss)>1: ss.remove(0)
            if len(ss)>m and Ls and (n-1) in ss and len(ss)>1: ss.remove(n-1)
            if 0 in ss and Rs and n>=3 and K in G.sigK and big>=2 and len(ss)>1: ss.remove(0)
            for q in ss: use[q].add("S")
        else:
            for q in range(n):
                if not use[q]:
                    if Ls and Rs: use[q].add("L" if no(Ls[-1][1])>=no(Rs[0][1]) else "R")
                    else: use[q].add("L" if Ls else "R")
    for q in range(n):
        if not use[q]: use[q].add("S" if S is not None else "L" if Ls else "R")
    # 直進
    if S is not None:
        ss=[q for q in range(n) if "S" in use[q]]; O=G.outL[S]; m=len(O)
        ids={G.L[o]["id"]:j for j,o in enumerate(O)}; got={}
        if S==nx:
            for q in ss:
                j=ids.get(G.L[I[q]]["id"])
                if j is not None: got[q]=j
        rest=[q for q in ss if q not in got]
        if rest and (d,S) in G.mg and S!=nx:   # 合流: 左から来れば左端、右からなら右端の車線へ
            for x,q in enumerate(sorted(rest,reverse=G.mg[(d,S)]>0)): got[q]=max(0,min(m-1,m-1-x if G.mg[(d,S)]>0 else x))
            rest=[]
        if rest:
            pa=np.array([G.L[I[q]]["p"][-1] for q in ss]); da=headE(G.L[I[ss[0]]]["p"]); po=np.array([G.L[o]["p"][0] for o in O]); lf=left(da)
            la=(pa-pa[0])@lf; lo=(po-pa[0])@lf; best=None
            for sh in range(-(len(ss)-1),m):
                pr=[(x,min(m-1,max(0,x+sh))) for x in range(len(ss))]; co=np.mean([abs(la[x]-lo[y]) for x,y in pr])+0.8*(len(pr)-len(set(y for _,y in pr)))
                if best is None or co<best[0]: best=(co,pr)
            for x,y in best[1]:
                if ss[x] not in got: got[ss[x]]=y
        qo=sorted(got); jo=sorted(got.values())                    # 左右の順が入れ替わらないように並べ直す
        if [got[q] for q in qo]!=jo: got=dict(zip(qo,jo))
        for q,j in got.items(): out.append((I[q],O[j],"s",S,1 if S==nx and G.L[I[q]]["id"]==G.L[O[j]]["id"] and not G.L[I[q]].get("pocket") else 0))
        # 入る車が無い出口の車線は、いちばん近い直進の車線からも入れる（出口で車線が増える所）
        fed={(m-1 if sd>0 else 0) for (a_,b_),sd in G.mg.items() if b_==S and a_!=d} if S==nx else set()
        for j in range(m if S==nx else 0):
            if j in fed: continue
            if j not in got.values() and got:
                q=min(got,key=lambda q:abs(got[q]-j))
                if abs(got[q]-j)==1: out.append((I[q],O[j],"s",S,0))
    for typ,Z in(("L",Ls),("R",Rs)):
        for th,o in Z:
            O=G.outL.get(o,[]); qs=[q for q in range(n) if typ in use[q]]
            if not O or not qs: continue
            qs=sorted(qs,reverse=(typ=="L"))
            for x,q in enumerate(qs):
                j=(len(O)-1-x) if typ=="L" else x
                if 0<=j<len(O): out.append((I[q],O[j],"l" if typ=="L" else "r",o,0))
    # 出口の無い車線
    have={a for a,*_ in out}
    for q in range(n):
        if I[q] not in have and mv:
            o=S if S is not None else mv[0][0]; O=G.outL[o]; out.append((I[q],O[min(q,len(O)-1)],"s" if o==S else "l",o,0))
    return out
def via(G,d,o,A,da,B,db):
    """まとめた交差点の中の道（OSM の線）をたどって A から B へ"""
    import heapq
    n0,n1=G.nto(d),G.nfrom(o); K=G.cl[n0]; mem=set(G.members[K])
    if n0==n1: return None
    H=[(0.0,n0,None)]; pr={}
    while H:
        w,n,b=heapq.heappop(H)
        if n in pr: continue
        pr[n]=b
        if n==n1: break
        for i in G.inc[n]:
            e=G.E[i]; m=e["n1"] if e["n0"]==n else e["n0"]
            if m not in mem or m in pr: continue
            bk=e["one"] and e["n0"]!=n
            heapq.heappush(H,(w+e["L"]*(1.6 if bk else 1.0),m,(n,i)))
    if n1 not in pr: return None
    seq=[]; n=n1
    while pr[n] is not None:
        q,i=pr[n]; e=G.E[i]; x=np.asarray(e["xy"],float); x=x if e["n0"]==q else x[::-1]
        if not e["one"] and len(x)>1: x=x+left(tang(x))*1.5
        seq.append(x); n=q
    m=np.concatenate(seq[::-1]); k=(np.hypot(*(m-A).T)>5)&(np.hypot(*(m-B).T)>5)&((m-A)@da>-1)&((B-m)@db>-1); m=m[k]
    if len(m)==0: return None
    P=np.vstack([A[None],(A+da*1.5)[None],m,(B-db*1.5)[None],B[None]]); P=P[np.r_[True,np.hypot(*np.diff(P,axis=0).T)>0.4]]; P[-1]=B
    P=resample(P,3.0)[0]
    for _ in range(4):   # 角を丸める（端の向きは保つ）
        q=P.copy(); q[2:-2]=(P[1:-3]+2*P[2:-2]+P[3:-1])/4 if len(P)>4 else P[2:-2]; P=q
    r=[P[0]]
    for a,b in zip(P[:-1],P[1:]): r+=[a*.75+b*.25,a*.25+b*.75]
    r.append(P[-1]); r=resample(np.array(r),1.0)[0]; S=arc(r); L=S[-1]; f=lambda u:np.clip(u,0,1)**2*(3-2*np.clip(u,0,1)); z=min(6.0,L*.3)   # 端は車線の向きのまま
    w=f(S/z)[:,None]; r=(A+da*S[:,None])*(1-w)+r*w; w=f((L-S)/z)[:,None]; r=(B-db*(L-S)[:,None])*(1-w)+r*w; return r
def conn_i(G,d):
    def mk(a,b,k,o,ch):
        la,lb=G.L[a],G.L[b]
        ch=ch and not la.get("mv") and not lb.get("mv")
        if ch and la["ci"]==lb["ci"] and lb["sa"]>la["sb"]: p=cut(G.LY[la["ci"]]["lanes"][la["id"]],0,la["sb"],lb["sa"],1.0)
        else: p=turnpath(la["p"][-1],headE(la["p"]),lb["p"][0],headS(lb["p"]),k)
        f=0 if ch and la["ci"]==lb["ci"] else offroad(p)*max(1.0,arc(p)[-1])
        if f>4.0 and len(G.members[G.cl[G.nto(d)]])>1:          # 大きくまとめた交差点: 路面の無い所を横切るなら、中の道に沿って曲がる
            q=via(G,d,o,la["p"][-1],headE(la["p"]),lb["p"][0],headS(lb["p"]))
            if q is not None and minR(q)>2.2 and offroad(q)*arc(q)[-1]+2.0<f: alt[(a,b)]=p; p=q
        return p
    alt={}
    AS=assign(G,d); r=[dict(a=a,b=b,p=mk(a,b,k,o,ch),k=k,node=None,din=d,dout=o,ch=ch) for a,b,k,o,ch in AS]
    for _ in range(3):
        hit=False
        for i,x in enumerate(r):
            for y in r[:i]:
                if x["a"]==y["a"] or x["b"]==y["b"] or not audit.cross(x["p"],y["p"]): continue
                P1,P2=mk(y["a"],x["b"],x["k"],x["dout"],0),mk(x["a"],y["b"],y["k"],y["dout"],0)
                if audit.cross(P1,P2) or any(q["a"]==y["a"] and q["b"]==x["b"] or q["a"]==x["a"] and q["b"]==y["b"] for q in r): continue
                x["a"],y["a"]=y["a"],x["a"]; x["p"],y["p"]=P1,P2; hit=True
        if not hit: break
    for x in r:                       # 中の道に沿った曲がりが、同じ口の隣の車線の線を横切るなら、もとの曲がりにする
        q=alt.get((x["a"],x["b"]))
        if q is not None and x["p"] is not q and any(y is not x and y["a"]!=x["a"] and y["b"]!=x["b"] and audit.cross(x["p"],y["p"]) and not audit.cross(q,y["p"]) for y in r): x["p"]=q
    # 同じ口の 2 本の車線が、曲がる向きの違うまま同じ出口の車線へ入る所は、もう片方だけにする
    for x in list(r):
        if x["k"]!="s" and sum(q["a"]==x["a"] for q in r)>1 and any(y is not x and y["b"]==x["b"] and y["a"]!=x["a"] for y in r): r.remove(x)
    for x in r: x.pop("ch")
    return r
def conns(G):
    ds=[d for d in G.inL if G.MV.get(d)]
    for d,r in pmap(conn_i,ds,G):
        for c in r: c["node"]="K%d"%G.cl[G.nto(d)] ; G.Cn.append(c)
def slips(G):
    """左折の連絡路がある交差点では、交差点の中の同じ左折（右折）をやめる"""
    cid={d:i for i,c in enumerate(G.ch) for d in c}; n=0; byo=defaultdict(list)
    for (d,o),sd in G.mg.items(): byo[o].append((d,sd))
    link={}
    for (d,o),sd in G.mg.items():
        if not G.E[o>>1]["link"] or G.nx.get(d,(None,))[0]==o: continue   # d から o へ分かれる
        c=o; path=[o]
        while G.nx.get(c) and len(path)<8 and G.E[G.nx[c][0]>>1]["link"]: c=G.nx[c][0]; path.append(c)
        for t,th,p in G.MV.get(c,[]):
            if (c,t) in G.mg: link[(cid[d],cid[t])]=(d,t,sd)
    for d in list(G.MV):
        L=G.MV[d]; k=[]
        for o,th,p in L:
            q=link.get((cid[d],cid.get(o)))
            if q and len(L)>1 and G.nx.get(d,(None,))[0]!=o and (th<-40)==(q[2]>0) and abs(th)>40 and np.hypot(*(G.nxy[G.nto(d)]-np.array(G.nxy[G.nto(q[0])])))<140 and np.hypot(*(G.nxy[G.nfrom(o)]-np.array(G.nxy[G.nfrom(q[1])])))<140: n+=1; continue
            k.append((o,th,p))
        G.MV[d]=k
    log("turns replaced by slip roads",n)
def run4():
    G=prep(); signals(G); trims(G); merges(G); slips(G); pack_parallel(G); widths(G); log("widths"); fixn(G); heads(G); G.pkpos={}; G.LY={}; G.pocket={}; G.lr={}
    bg=[ci for ci in range(len(G.ch)) if G.X[ci]["big"]]
    for ci,(y,p,l) in pmap(layout_i,bg,G): G.lr.update(l)
    pockets(G)
    for ci,(y,p,l) in pmap(layout_i,range(len(G.ch)),G): G.LY[ci]=y; G.pkpos.update(p)
    log("layout"); G.pkw={d:q["w"] for d,q in G.pkpos.items()}
    return G
def detour(G):
    """左折の連絡路の出口から、いま避けてきた交差点へ戻る曲がり（する人のいない大回り）をやめる"""
    n=0; ex=[]
    outd=defaultdict(list)
    for d in G.MV:
        if not G.E[d>>1]["int"]: outd[G.cl[G.nfrom(d)]].append(d)
    for d in list(G.MV):
        L=G.MV[d]
        if len(L)<2 or G.E[d>>1]["L"]>160 or not (G.E[d>>1]["rank"]>=2 or G.E[d>>1]["link"]): continue
        K0=G.cl[G.nfrom(d)]; keep=[]
        for o,th,p in L:
            K2=G.cl[G.nto(o)]; hit=False
            if abs(th)>40 and K2 in G.sigK and K2!=K0 and G.E[o>>1]["L"]<70:
                st=[(q,G.E[q>>1]["L"],0) for q in outd[K0] if q>>1!=d>>1]
                while st and not hit:
                    q,l,k=st.pop()
                    if l>170 or q>>1==o>>1: continue
                    k_=G.cl[G.nto(q)]
                    if k_==K2 or k_ in G.sigK and k_!=K0 and np.hypot(*(np.asarray(G.cen[k_])[:2]-np.asarray(G.cen[K2])[:2]))<45: hit=True; break
                    if k<2: st+=[(t,l+G.E[t>>1]["L"],k+1) for t,h,_ in G.MV.get(q,[]) if abs(h)<35]
            if not hit and abs(th)>25 and K2 in G.sigK and K2!=K0 and G.E[o>>1]["L"]<90 and any(G.cl[G.nto(o2)]==K2 and abs(t2)<abs(th)-15 and G.E[o2>>1]["L"]<90 for o2,t2,_ in L if o2!=o): hit=True; l=0   # まっすぐ行けば着く同じ交差点へ、わき道に折れてから入る
            if hit and l<=G.E[d>>1]["L"]+G.E[o>>1]["L"]: n+=1; ex.append((d,o,round(th),G.cen[K2])); continue
            keep.append((o,th,p))
        if keep: G.MV[d]=keep
    log("detour turns dropped",n); G.det=ex
def run():
    f="/home/claude/tl/g4.pkl"; import glob
    src=max(os.path.getmtime(x) for x in ["net1.py","net2.py","net3.py","net4.py","h.so","../n1.pkl"])
    if os.path.exists(f) and os.path.getmtime(f)>src: G=pickle.load(open(f,"rb")); log("cached g4")
    else: G=run4(); pickle.dump(G,open(f,"wb"),4)
    detour(G); lanes_of(G); log("lanes",len(G.L)); conns(G); log("conns",len(G.Cn)); return G
def vof(e):
    m=lanesnum(e["tags"],"maxspeed") if e["tags"].get("maxspeed") else None
    if m and 10<=m<=80: return m
    return {5:50,4:50,3:40,2:40,1:30,0:30}[e["rank"]] if not e["link"] else 30
def as_T0(G):
    CL={5:"t",4:"p",3:"s",2:"t",1:"u",0:"r"}
    L=[dict(p=np.insert(l["p"],1,0,1),c=CL[G.E[l["d"]>>1]["rank"]],k=l["k"],n=l["n"],fr=l["fr"],to=l["to"],v=vof(G.E[l["d"]>>1]),sig=None) for l in G.L]
    return dict(lanes=L,conns=[dict(p=np.insert(c["p"],1,0,1),k=c["k"],a=c["a"],b=c["b"],node=c["node"]) for c in G.Cn])
as_T=as_T0
if __name__=="__main__":
    G=run(); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); log("saved")
