"""段 7: 信号の現示（どの入口がいつ青か）、右折矢印、秒数、交差点どうしのずれ"""
from net6 import *
import audit
CYC=120;YAR=5
def crossxy(p,q): return audit.cross(p,q)
def phases(G):
    E=G.E; byK=defaultdict(list)
    for c in G.Cn:
        if c["node"][0]=="K" and "din" in c: byK[int(c["node"][1:])].append(c)
    G.iscs=[dict(q) for q in G.isc]; G.apP={}; st=Counter(); G.bad=[]
    for k in G.newI:
        p=G.cen[k]; G.iscs.append(dict(x=round(float(p[0]),1),z=round(float(p[1]),1),off=0,main=[1.0,0.0]))
    for l in G.L: l["sig"]=None
    # 間の車線に車が 1 台も収まらない隣どうしの信号は、1 つの制御器で動かす（間の車線には灯器を置かず、まとめて通り抜けさせる）
    root={K:K for K in G.sigK}; mem={K:[K] for K in G.sigK}; stub=set()
    def fd(k):
        while root[k]!=k: k=root[k]
        return k
    cand=[]
    for d in G.inL:
        a,b=G.cl[G.nfrom(d)],G.cl[G.nto(d)]
        if a==b or a not in root or b not in root or not byK.get(a) or not byK.get(b): continue
        r_=min(float(arc(G.L[x]["p"])[-1]) for x in G.inL[d])
        if r_<11.0 and set(G.inL[d])&set(G.outL.get(d,[])): cand.append((r_,d,a,b))
    for r_,d,a,b in sorted(cand):
        x,y=fd(a),fd(b)
        if x!=y:
            if len(mem[x])+len(mem[y])>4: continue
            if max(E[i]["rank"] for n in G.members[y] for i in G.inc[n])>max(E[i]["rank"] for n in G.members[x] for i in G.inc[n]): x,y=y,x
            root[y]=x; mem[x]+=mem.pop(y)
        stub.add(d)
    G.stub=stub; st["まとめた信号"]=sum(len(v)-1 for v in mem.values())
    byA=defaultdict(list)
    for c in G.Cn:
        if c["node"][0]=="K" and "din" in c: byA[c["a"]].append(c)
    def through(c,dep=0):   # 間の車線へ出る線は、その先の交差点を抜ける所まで続けて考える
        if c["dout"] not in stub or dep>3 or not byA.get(c["b"]): return [c]
        return [dict(c,p=np.vstack([c["p"],G.L[c["b"]]["p"],q["p"]]),b=q["b"],dout=q["dout"]) for n in byA[c["b"]] for q in through(n,dep+1)]
    for K,g in G.sigK.items():
        if fd(K)!=K: G.iscs[g].pop("phs",None); st["merged"]+=1; continue
        C_=[q for k_ in mem[K] for c in byK.get(k_,[]) if c["din"] not in stub for q in through(c)]; D=sorted({c["din"] for c in C_}); I=G.iscs[g]
        if not D: st["empty"]+=1; I.pop("phs",None); continue
        # 自転車道のような入口（まとまりの中に短い車線しか無い）も含めて、すべての入口に灯器を付ける
        hd_={}
        for d in D: v=headE(G.L[G.inL[d][0]]["p"]); hd_[d]=v
        P=defaultdict(lambda:defaultdict(list))
        for c in C_: P[c["din"]][c["k"]].append(c)
        def prim(d,o):
            s=P[d]["s"]+P[d]["l"]; opp=hd_[d]@hd_[o]<-0.6
            return s if opp else s+P[d]["r"]                       # 向かい合う入口の右折だけは、ゆずって曲がる
        cf=set()
        for i,a in enumerate(D):
            for b in D[i+1:]:
                same=hd_[a]@hd_[b]>0.9 and False
                A,B_=prim(a,b),prim(b,a); hit=False
                for x in A:
                    for y in B_:
                        if x["b"]==y["b"]:
                            if hd_[a]@hd_[b]<-0.5 and "s" not in (x["k"],y["k"]): continue
                            hit=True; break
                        if crossxy(x["p"],y["p"]): hit=True; break
                    if hit: break
                if hit: cf|={(a,b),(b,a)}
        main=np.array(I["main"],float); w=lambda d:(E[d>>1]["rank"],G.L[G.inL[d][0]]["n"])
        order=sorted(D,key=lambda d:(-w(d)[0],-w(d)[1],d)); grp=[]
        for d in order:
            # 向かい合う入口のいる組を優先
            c=[(min(hd_[d]@hd_[o] for o in q),i) for i,q in enumerate(grp) if not any((d,o) in cf for o in q)]
            if c: grp[min(c)[1]].append(d)
            else: grp.append([d])
        mid=G.deg[K]==2 and len(G.members[K])==1 and len(mem[K])==1
        # 最初の組 = いちばん大きい道。電車の道（main）に平行な組を優先
        al=lambda q:max(abs(hd_[d]@main) for d in q)
        grp.sort(key=lambda q:(-max(w(d)[0] for d in q),-al(q)))
        if len(grp)>=2 and max(w(d)[0] for d in grp[0])==max(w(d)[0] for d in grp[1]) and al(grp[1])>al(grp[0])+.2: grp[0],grp[1]=grp[1],grp[0]
        # 秒数
        phs=[];wt=[];mn=[];arrow={}
        cw=lambda q:max((2*E[d>>1]["hw"] for r in grp if r is not q for d in r),default=8)
        for i,q in enumerate(grp):
            ph=len(phs); phs.append(0); W_=max({5:1.0,4:.95,3:.8,2:.6,1:.35,0:.3}[E[d>>1]["rank"]]/max(1,min(G.L[G.inL[d][0]]["n"],3))**.35 for d in q); wt.append(W_); mn.append(min(40,max(20,cw(q)/1.15+10)))
            for d in q: G.apP[d]=(g,ph)
            ar=[]
            for d in q:
                if any(hd_[d]@hd_[o]<-0.7 and P[o]["s"] for o in q if o!=d):
                    R=[a for a in G.inL[d] if {c["k"] for c in P[d]["r"]+P[d]["s"]+P[d]["l"] if c["a"]==a}=={"r"}]
                    if R: ar.append((d,R))
            if ar: arrow[ph]=(len(phs),ar); phs.append(-1); wt.append(0); mn.append(0)
        if len(grp)==1:
            phs.append(0); wt.append(0.28 if mid else 0.3); mn.append(24)   # 歩行者だけの青
        n=len(phs); arT=8 if n<=5 else 6; free=CYC-YAR*n-sum(arT for x in phs if x<0)
        base=[i for i,x in enumerate(phs) if x>=0]; T={i:mn[i] for i in base}; s_=sum(T.values())
        if s_>free: T={i:v*free/s_ for i,v in T.items()}
        else:
            ex=free-s_; tw=sum(wt[i] for i in base)
            tgt={i:free*wt[i]/tw for i in base}; need={i:max(0,tgt[i]-T[i]) for i in base}; q=sum(need.values()) or 1
            for i in base: T[i]+=ex*need[i]/q if sum(need.values()) else ex/len(base)
        out=[arT if x<0 else int(round(T[i])) for i,x in enumerate(phs)]; out[max(base,key=lambda i:out[i])]+=CYC-YAR*n-sum(out)
        assert sum(out)+YAR*n==CYC and min(out)>0,(K,out)
        I["phs"]=out; st["phases %d%s"%(len(grp),"+arrow" if arrow else "")]+=1; I["main"]=[round(float(x),3) for x in hd_[max(grp[0],key=lambda d:w(d))]]
        if min(out[i] for i in base)<17: G.bad.append((K,g,out))
        for i,q in enumerate(grp):
            for d in q:
                g_,ph=G.apP[d]; A={a for (dd,R) in arrow.get(ph,(0,[]))[1] if dd==d for a in R}
                for a in G.inL[d]:
                    G.L[a]["sig"]=dict(g=g,ph=ph); 
                    if a in A: G.L[a]["sig"]["ar"]=arrow[ph][0]
    G.sigG={K:G.sigK[fd(K)] for K in G.sigK}; G.cph=defaultdict(set)   # つなぎ線 → 青になる現示
    def feed(c,ph,dep=0):
        G.cph[id(c)].add(ph)
        if c["dout"] in stub and dep<4:
            for n in byA.get(c["b"],[]): feed(n,ph,dep+1)
    for c in G.Cn:
        if "din" in c and c["din"] in G.apP and c["node"][0]=="K": feed(c,G.apP[c["din"]][1])
    log("signals",dict(st),"short green",G.bad[:5])
def offsets(G):
    """幹線で青が続くように、交差点ごとのずれを決める（下流に着く時刻と青の重なりが大きくなるように順に選ぶ）"""
    L=[]; E=G.E
    for c in G.ch:
        prev=None
        for d in c:
            if prev: prev[2]+=E[d>>1]["L"]; prev[3]=min(prev[3],vof(E[d>>1]))
            K=G.cl[G.nto(d)]
            if d in G.apP:
                if prev and prev[2]<900: L.append((prev[0],prev[1],*G.apP[d],prev[2],prev[3],E[d>>1]["rank"]))
                prev=[*G.apP[d],0.0,60]
    n=len(G.iscs); off=np.array([I["off"] for I in G.iscs],float); W=[I.get("phs",[62,48]) for I in G.iscs]
    st=lambda g,p:sum(W[g][:p])+YAR*p; t=np.arange(0,1,.1); inc=defaultdict(list)
    for q in L: inc[q[0]].append(q); inc[q[2]].append(q)
    def cost(q,o1,o2):   # q=(g1,p1,g2,p2,dist,v,rank): 上流の青に出た車列が下流で待つ平均の秒
        g1,p1,g2,p2,D,v,r=q; G1=W[g1][p1]; tt=D/(v/3.6*0.88)+3; dep=(st(g1,p1)-o1)[...,None]+2+t*max(4,G1*0.55); a=(dep+tt+np.asarray(o2)[...,None]-st(g2,p2))%CYC; w=np.where(a<W[g2][p2]-2,0,CYC-a); return w.mean(-1)*{5:3,4:3,3:2,2:1.2,1:.4,0:.3}[r]*np.exp(-D/900)
    tot=lambda:sum(float(cost(q,off[q[0]],off[q[2]])) for q in L); c0=tot(); cand=np.arange(0,CYC,2.0); rnd=np.random.RandomState(3); best=(c0,off.copy())
    for rs in range(4):
        if rs: off[:]=best[1]; k=rnd.rand(n)<0.3; off[k]=rnd.randint(0,60,k.sum())*2.0
        for it in range(14):
            ch=0
            for g in rnd.permutation(list(inc)):
                s=np.zeros(len(cand))
                for q in inc[g]:
                    if q[0]==q[2]: continue
                    s+=cost(q,cand,np.full(len(cand),off[q[2]])) if q[0]==g else cost(q,np.full(len(cand),off[q[0]]),cand)
                j=int(s.argmin())
                if cand[j]!=off[g] and s[j]<s[int(off[g]//2)%60]-1e-9: off[g]=cand[j]; ch+=1
            if not ch: break
        c=tot()
        if c<best[0]: best=(c,off.copy())
    off=best[1]
    for I,o in zip(G.iscs,off): I["off"]=int(o)
    log("offsets: links",len(L),"mean wait before",round(c0/sum({5:3,4:3,3:2,2:1.2,1:.4,0:.3}[q[6]]*math.exp(-q[4]/900) for q in L),1),"after",round(best[0]/sum({5:3,4:3,3:2,2:1.2,1:.4,0:.3}[q[6]]*math.exp(-q[4]/900) for q in L),1))
def lamps(G):
    """灯器の置き場所のもと（data/signals.json）: 進入路ごとに 1 基（向こう側の左端）"""
    out=[]; E=G.E
    for d,(g,ph) in sorted(G.apP.items(),key=lambda q:(q[1][0],q[1][1],q[0])):
        I=G.inL[d]; A=[G.L[a] for a in I]; e=np.mean([l["p"][-1] for l in A],0); v=headE(A[-1]["p"]); lf=left(v); K=G.cl[G.nto(d)]; e0=A[-1]["p"][-1]
        far=None
        for c in G.Cn:
            if c.get("din")==d and c["k"]=="s":
                b=G.L[c["b"]]["p"][0]; u=(b-e)@v; far=u if far is None else max(far,u)
        if far is None: far=2*max(8.0,(np.array(G.cen[K])-e)@v)
        far=float(np.clip(far-3.0,6.0,55.0)); hw=len(I)*3.0/2; f=e0+v*far+lf*2.0
        o=dict(g=g,ph=ph,fx=round(float(f[0]),2),fz=round(float(f[1]),2),dx=round(float(v[0]),4),dz=round(float(v[1]),4),sx=round(float(e[0]),2),sz=round(float(e[1]),2),n_in=len(I),hw=round(hw,2),y=round(float(np.mean([l["y"][-1] for l in A])),2))
        ar=[l["sig"]["ar"] for l in A if l["sig"] and "ar" in l["sig"]]
        if ar: o["ar"]=ar[0]
        out.append(o)
    return out
if __name__=="__main__":
    f="/home/claude/tl/g6.pkl"
    if len(sys.argv)>1: G=pickle.load(open(f,"rb"))
    else:
        G=run(); finish_geo(G)
        pickle.dump(G,open(f,"wb"),4); log("g6 saved")
    phases(G); offsets(G); print(len(lamps(G)))
