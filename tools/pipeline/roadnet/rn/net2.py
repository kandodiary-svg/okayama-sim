"""段 2: 交差点のまとまり・動き（どの入口からどの出口へ）・通り（まっすぐ続く道）"""
from net1 import *
def nlan(e):
    """(前向き, 後ろ向き) の基本の車線数"""
    t=e["tags"]; L=lanesnum(t,"lanes"); f=lanesnum(t,"lanes:forward"); b=lanesnum(t,"lanes:backward"); r=e["rank"]
    if e["one"]: return (L or f or (1 if e["link"] or r<4 else 2)),0
    if f or b:
        L=L or (f or 1)+(b or 1); f=f or max(1,L-(b or 1)); b=b or max(1,L-f); return f,b
    if L is None or L<=3: return 1,1
    return L//2,L//2
def load(): return pickle.load(open("/home/claude/tl/n1.pkl","rb"))
def wrap(a): return (a+180)%360-180
def clusters(E,nxy,sigN,isc):
    for e in E:
        nf,nb=nlan(e); e["nf"],e["nb"]=nf,nb; est=(nf+nb)*3.2/2+1.0; e["hw"]=float(np.clip(min(e["w"]/2,est+1.5),1.5,14))
        if e["rank"]<=1: e["hw"]=min(e["hw"],4.0)
    inc=defaultdict(list)
    for i,e in enumerate(E): inc[e["n0"]].append(i); inc[e["n1"]].append(i)
    deg={n:len(v) for n,v in inc.items()}
    def hd(i,n):   # 節点 n から出る向き
        e=E[i]; p=e["xy"] if e["n0"]==n else e["xy"][::-1]; s=arc(p); q=at(p,s,min(12.0,s[-1])); d=q-p[0]; return d/(np.hypot(*d)+1e-9)
    H_={}
    for n,v in inc.items():
        for i in v: H_[(i,n)]=hd(i,n)
    def cross(n,i):
        d=H_[(i,n)]; m=0.0
        for j in inc[n]:
            if j!=i: c=abs(d[0]*H_[(j,n)][1]-d[1]*H_[(j,n)][0]); m=max(m,E[j]["hw"]*c)
        return m
    iscT=np.array([[I["x"],I["z"]] for I in isc])
    par={n:n for n in inc}
    def find(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    cand=[]
    for i,e in enumerate(E):
        a,b=e["n0"],e["n1"]
        if a==b or deg[a]<3 or deg[b]<3 or e["L"]>60: continue
        room=e["L"]-cross(a,i)-cross(b,i); S=9.0 if e["rank"]<2 else 7.5
        if e["rank"]>=2:
            mid=(np.array(nxy[a])+nxy[b])/2; ds=np.hypot(*(iscT-mid).T).min()
            if ds<20: S=14.0
            da=np.hypot(*(iscT-np.array(nxy[a])).T); db=np.hypot(*(iscT-np.array(nxy[b])).T)
            if (np.minimum(da,99)+np.minimum(db,99)).min()<50 and ((da<27)&(db<27)).any(): S=24.0
        else:   # 中央の軌道・分離帯をまたぐ短い道（両端とも大きな道の上）: 1 つの交差点にする
            ba=max([E[j]["rank"] for j in inc[a] if j!=i],default=0); bb=max([E[j]["rank"] for j in inc[b] if j!=i],default=0)
            if ba>=2 and bb>=2 and e["L"]<34:
                da=np.hypot(*(iscT-np.array(nxy[a])).T).min(); db=np.hypot(*(iscT-np.array(nxy[b])).T).min(); S=18.0 if da<27 and db<27 else 12.0
        if room<S: cand.append((e["L"],i,S))
    cand.sort(); members={n:[n] for n in inc}
    for L,i,S in cand:
        e=E[i]; a,b=find(e["n0"]),find(e["n1"])
        if a==b: continue
        P=np.array([nxy[n] for n in members[a]+members[b]]); 
        if np.hypot(*(P.max(0)-P.min(0)))>(62 if e["rank"]>=2 else 46 if S>10 else 30): continue
        par[b]=a; members[a]+=members.pop(b)
    # 前の回の計算で「間の車線に車が収まらない」と分かった所（force.json）を、1 つの交差点にまとめる
    fp="/home/claude/tl/force.json"
    if os.path.exists(fp):
        fs={tuple(q) for q in json.load(open(fp))}; k=0
        for i,e in sorted(enumerate(E),key=lambda q:q[1]["L"]):
            if (str(e["n0"]),str(e["n1"])) not in fs or e["L"]>40: continue
            a,b=find(e["n0"]),find(e["n1"])
            if a==b: continue
            P=np.array([nxy[n] for n in members[a]+members[b]])
            if np.hypot(*(P.max(0)-P.min(0)))>(62 if e["L"]<=26 else 52): continue   # 離れた交差点どうしは、まとめない
            par[b]=a; members[a]+=members.pop(b); k+=1
        log("forced unions",k,"of",len(fs))
    # 交差点のすぐ先（車線の端より手前）にある、ただの継ぎ目（2 本だけの節点）は、交差点の中に入れる
    global ABS; ABS={}; sset=set(map(str,sigN))
    for _ in range(3):
        for i,e in enumerate(E):
            for a,b in((e["n0"],e["n1"]),(e["n1"],e["n0"])):
                if a==b or find(a)==find(b) or deg[b]!=2 or str(b) in sset or len(members[find(b)])>1: continue
                if deg[a]>=3: need=cross(a,i)
                elif a in ABS: need=ABS[a]
                else: continue
                if e["L"]-need>(8.0 if e["rank"]<2 else 7.0): continue
                P=np.array([nxy[n] for n in members[find(a)]+[b]])
                if np.hypot(*(P.max(0)-P.min(0)))>66: continue
                ABS[b]=need-e["L"]; k=find(a); members[k]+=members.pop(find(b)); par[b]=k; break
    # 口の手前で 2 本以上に分かれて同じまとまりへ入る所（左折の広がりなど）は、まとまりの中とみなす
    for _ in range(2):
        for n in list(inc):
            if deg[n]!=3 or len(members.get(find(n),[]))>1 and False: continue
            K=Counter()
            for i in inc[n]:
                e=E[i]; o=e["n1"] if e["n0"]==n else e["n0"]; k=find(o)
                if k!=find(n) and e["L"]<26: K[k]+=1
            for k,c in K.items():
                if c>=2 and len(members[find(n)])<=2 and (len(members[k])>1 or deg[k]>=3):
                    a,b=k,find(n)
                    if a==b: continue
                    P=np.array([nxy[q] for q in members[a]+members[b]])
                    if np.hypot(*(P.max(0)-P.min(0)))>72: continue
                    par[b]=a; members[a]+=members.pop(b); break
    cl={n:find(n) for n in inc}
    for i,e in enumerate(E): e["int"]= cl[e["n0"]]==cl[e["n1"]] and e["L"]<70 and (e["n0"]!=e["n1"])
    return inc,deg,cl,members,H_
def movements(E,nxy,inc,cl,members):
    """まとまりごとに: 入る向きつき区間（2e / 2e+1）→ 出る向きつき区間 と、中を通る道"""
    out=defaultdict(list); 
    def nfrom(d): e=E[d>>1]; return e["n1"] if d&1 else e["n0"]
    def nto(d): e=E[d>>1]; return e["n0"] if d&1 else e["n1"]
    D=[]
    for i,e in enumerate(E):
        D.append(2*i)
        if not e["one"]: D.append(2*i+1)
    Dset=set(D)
    for d in D: out[nfrom(d)].append(d)
    def dirpl(d): p=E[d>>1]["xy"]; return p[::-1] if d&1 else p
    def endh(d):  # 出口側の向き（終わりから 4〜22m）
        p=dirpl(d); s=arc(p); L=s[-1]; a=at(p,s,max(0,L-22)); b=at(p,s,max(L-3,L*0.7)); v=b-a; return math.degrees(math.atan2(v[1],v[0]))
    def beginh(d):
        p=dirpl(d); s=arc(p); L=s[-1]; a=at(p,s,min(3,L*0.3)); b=at(p,s,min(22,L)); v=b-a; return math.degrees(math.atan2(v[1],v[0]))
    MV=defaultdict(list)  # din -> [(dout, th, [中の区間])]
    for d in D:
        if E[d>>1]["int"]: continue
        n=nto(d); K=cl[n]; hi=endh(d); best={}
        st=[(n,[],0.0,{n})]
        while st:
            u,path,L,seen=st.pop()
            for o in out[u]:
                if (o>>1)==(d>>1): continue
                e=E[o>>1]
                if e["int"] and cl[e["n0"]]==K:
                    v=nto(o)
                    if v in seen or L+e["L"]>90 or len(path)>8: continue
                    st.append((v,path+[o],L+e["L"],seen|{v})); continue
                th=wrap(beginh(o)-hi)   # 正 = 右（z が南なので時計回り）
                if o not in best or L<best[o][1]: best[o]=(th,L,path)
        for o,(th,L,path) in best.items():
            # 中の道の曲がりの合計も見る（まっすぐ戻る対向車線への折り返しを除く）
            if abs(th)>140: continue
            MV[d].append((o,th,path))
    return D,MV,nfrom,nto,dirpl,endh,beginh,out
def chains(E,D,MV,cl,nto,nfrom):
    """まっすぐ続く向きつき区間の組（nx[d] = (次の d, 中の道)）"""
    C_=[]
    dirpl_=lambda d:(E[d>>1]["xy"][::-1] if d&1 else E[d>>1]["xy"])
    for d,L in MV.items():
        for o,th,path in L:
            a,b=E[d>>1],E[o>>1]; sc=abs(th)
            lim=40 if a["rank"]>=2 or b["rank"]>=2 else 50
            if len(L)==1 and not path: lim=75
            if sc>lim: continue
            if path or a["rank"]>=1:   # 交差点をはさんで横へ大きくずれる道は、1 本の通りとしてならさない（交差点の中の線で移る）
                pa=dirpl_(d); pb=dirpl_(o); sa=arc(pa); u=at(pa,sa,sa[-1])-at(pa,sa,max(0,sa[-1]-20)); u=u/(np.hypot(*u)+1e-9); w=pb[0]-pa[-1]; sb=arc(pb); w2=at(pb,sb,min(12.0,sb[-1]))-pa[-1]
                lat=abs(w[0]*u[1]-w[1]*u[0]); 
                if path and lat>4.0 and sc<25 and lat>0.08*(w@u): continue
            sc+=8*abs(a["rank"]-b["rank"])+(6 if a["tags"].get("name")!=b["tags"].get("name") else 0)+(10 if a["link"]!=b["link"] else 0)+(4 if a["one"]!=b["one"] else 0)
            C_.append((sc,d,o,path))
    C_.sort(key=lambda q:(q[0],q[1])); nx={}; pv={}
    for sc,d,o,path in C_:
        if d in nx or o in pv: continue
        nx[d]=(o,path); pv[o]=d
    ch=[]; done=set()
    for d in D:
        if E[d>>1]["int"] or d in pv: continue
        c=[d]; done.add(d)
        while c[-1] in nx and nx[c[-1]][0] not in done: o=nx[c[-1]][0]; c.append(o); done.add(o)
        ch.append(c)
    for d in D:   # 輪
        if E[d>>1]["int"] or d in done: continue
        c=[d]; done.add(d)
        while c[-1] in nx and nx[c[-1]][0] not in done: o=nx[c[-1]][0]; c.append(o); done.add(o)
        ch.append(c)
    return ch,nx,pv
if __name__=="__main__":
    E,nxy,sigN,N=load(); isc=json.load(open(tl.DATA+"/scene.json"))["isects"]
    inc,deg,cl,members,Hd=clusters(E,nxy,sigN,isc); log("clusters",len(members),"multi",sum(len(v)>1 for v in members.values()),"int edges",sum(e["int"] for e in E))
    D,MV,nfrom,nto,dirpl,endh,beginh,out=movements(E,nxy,inc,cl,members); log("dir edges",len(D),"moves",sum(len(v) for v in MV.values()))
    ch,nx,pv=chains(E,D,MV,cl,nto,nfrom); log("chains",len(ch))
    # 柳川を確かめる
    for q in ([601.6,-14.5],[300,-30]):
        ds=[d for d in D if not E[d>>1]["int"] and np.hypot(*(np.array(nxy[nto(d)])-q)).min()<40 and E[d>>1]["rank"]>=2]
        for d in ds: print(d,E[d>>1]["tags"].get("name"),E[d>>1]["L"].round(),E[d>>1]["nf"],np.round(nxy[nto(d)]),"cl",cl[nto(d)],[(o,round(th),E[o>>1]["tags"].get("name"),len(p)) for o,th,p in MV[d]],"next",nx.get(d,(None,))[0])
    big=sorted(members.items(),key=lambda q:-len(q[1]))[:10]; print([(len(v),np.round(np.mean([nxy[n] for n in v],0)).tolist()) for k,v in big])
