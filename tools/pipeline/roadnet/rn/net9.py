"""段 9: ゲームのデータ（data/）へ書き出す。 使い方: python3 net9.py 出力先の data"""
from net8 import *
import zlib,base64,shutil
D_=tl.DATA
def simp(p,y,tol=0.02,maxl=6.0):
    """形を変えずに点を減らす（横 2cm・縦 2cm まで、点の間は 6m まで）"""
    n=len(p); keep=[0]; q=np.c_[p,y]; i=0
    while i<n-1:
        j=i+1; best=j
        while j<n:
            v=q[j]-q[i]; L=np.hypot(v[0],v[1])
            if L>maxl and j>i+1: break
            if j>i+1:
                w=q[i+1:j]-q[i]; t=np.clip((w[:,:2]@v[:2])/(L*L+1e-12),0,1)[:,None]; e=w-t*v
                if (np.hypot(e[:,0],e[:,1])>tol).any() or (np.abs(e[:,2])>tol).any(): break
            best=j; j+=1
        i=best; keep.append(i)
    return keep
def _sl(G,i): l=(G.L+G.Cn)[i] if False else (G.L[i] if i<len(G.L) else G.Cn[i-len(G.L)]); k=simp(l["p"],l["y"]); return np.c_[l["p"][k][:,0],l["y"][k],l["p"][k][:,1]]
def noai(G):
    """すれ違えない細い道（幅 4.3m 未満の両方向の道）では、AI の車は通りごとに片方の向きだけ走らせる（正面で向き合って止まらないように）"""
    cid={}; 
    for i,c in enumerate(G.ch):
        for d in c: cid[d]=i
    # 行き先がその道しか無い車線（右折車線など）がある時は、そこへ入れる向きを残す
    to=defaultdict(set)
    for c in G.Cn:
        if "dout" in c and "din" in c: to[c["a"]].add(c["dout"])
    nd={cid.get(next(iter(v)),0) for a,v in to.items() if len(v)==1 and G.E[G.L[a]["d"]>>1]["rank"]>=2}
    bad=set(); km=[0,0]
    for d in G.inL:
        e=G.E[d>>1]
        if e["one"] or e["rank"]>1 or (d^1) not in G.inL: continue
        l=G.loc.get(d); W=(l["b"]-l["a"]) if l else e["w"]
        A=np.concatenate([G.L[a]["p"] for a in G.inL[d]]); B=np.concatenate([G.L[a]["p"] for a in G.inL[d^1]]); m=np.median(np.min(np.hypot(A[:,None,0]-B[None,:,0],A[:,None,1]-B[None,:,1]),1))
        km[0]+=e["L"]/2
        if m<2.15:
            km[1]+=e["L"]/2
            if (cid.get(d,0) not in nd,cid.get(d,0),d)>(cid.get(d^1,0) not in nd,cid.get(d^1,0),d^1): bad.add(d)
    # 出口が無くなる所は、そこへ入るのもやめる
    succ={d:[o for o,_,_ in G.MV.get(d,[])] for d in G.inL}; al={d for d in G.inL if d not in bad}
    while True:
        r=[d for d in al if succ[d] and not any(o in al for o in succ[d])]
        if not r: break
        al-=set(r)
    log("narrow two-way km",round(km[1]/1000),"of",round(km[0]/1000),"AI off dir-edges",len(G.inL)-len(al),"of",len(G.inL)); return al
def layer(t):
    try: return int(float((t.get("layer") or ("1" if t.get("bridge") not in(None,"no") else "-1" if t.get("tunnel") not in(None,"no") else "0")).split(";")[0]))
    except ValueError: return 0
def traffic(G,out):
    old=json.load(open(D_+"/traffic.json")); names=list(old["names"]); ix={n:i for i,n in enumerate(names)}; al=noai(G); CL={5:"t",4:"p",3:"s",2:"t",1:"u",0:"r"}
    oc={}   # 以前の種別の付け方に合わせる: 国道・主要地方道 = p、市道・県道の細い方 = t
    for l in old["lanes"]: oc[(l["fr"],l["to"])]=l["c"]
    L=[];Cn=[]; parts=dict(pmap(_sl,range(len(G.L)+len(G.Cn)),G)); P=[]; o=0
    for i,l in enumerate(G.L):
        e=G.E[l["d"]>>1]; q=parts[i]; c=CL[e["rank"]]; c=oc.get(l["key"],oc.get(l["key"][::-1],c)); nm=e["tags"].get("name",""); ref=e["tags"].get("ref","")
        nmi=-1
        if e["rank"]>=2 and nm:
            if nm not in ix: ix[nm]=len(names); names.append(nm)
            nmi=ix[nm]
        s=float(np.hypot(*np.diff(q[:,[0,2]],axis=0).T).sum()); sig=None
        if l["sig"]: sig=dict(g=l["sig"]["g"],ph=l["sig"]["ph"],s=round(max(0.3,min(s-0.35,getattr(G,"sb",{}).get(i,1e9))),2)); 
        if l["sig"] and "ar" in l["sig"]: sig["ar"]=l["sig"]["ar"]
        r=dict(c=c,v=vof(e),n=l["n"],k=l["k"],to=l["key"][1],fr=l["key"][0],nm=nmi,sig=sig,o=o,m=len(q))
        if (l["fr"],l["to"])!=l["key"]: r["f2"],r["t2"]=l["fr"],l["to"]
        if l["d"] not in al: r["na"]=1
        ly=layer(e["tags"])
        if ly: r["ly"]=ly
        if e["link"]: r["lk"]=1
        if l.get("pocket"): r["pk"]=1
        L.append(r); P.append(q); o+=len(q)
    for j,c in enumerate(G.Cn):
        q=parts[len(G.L)+j]; a,b=G.L[c["a"]],G.L[c["b"]]; R=minR(q[:,[0,2]]) if len(q)>2 else 1e9; v=max(12,min(vof(G.E[a["d"]>>1]),vof(G.E[b["d"]>>1]),60)); r=dict(a=c["a"],b=c["b"],k=c["k"],v=v,node=c["node"],o=o,m=len(q))
        if c.get("chain") or c.get("split") : r["w"]=1   # 車線の途中のつなぎ（交差点ではない）
        if ("din","dout")[0] in c and (c["din"],c["dout"]) in G.mg: r["mg"]=1
        Cn.append(r); P.append(q); o+=len(q)
    A=np.round(np.concatenate(P)*100).astype(np.int64); st=np.zeros(len(A),bool); st[np.r_[0,np.cumsum([len(q) for q in P])[:-1]]]=True; Dl=A.copy(); Dl[1:]-=A[:-1]; Dl[st]=A[st]; u=Dl.astype(np.int32).view(np.uint32)
    raw=b"".join(((u[:,c]>>s)&255).astype(np.uint8).tobytes() for c in range(3) for s in(0,8,16,24)); open(out+"/traffic_pts.txt","wb").write(base64.b64encode(zlib.compress(raw,9)))
    from xc import xpairs
    TL=[dict(l,p=P[i]) for i,l in enumerate(L)]; X,xna,xl,xs=xpairs(TL,[dict(c,p=P[len(L)+j]) for j,c in enumerate(Cn)],lambda i:G.E[G.L[i]["d"]>>1]["rank"]); log("交差点を共有しない交わり",xs)
    for i in xl: L[i]["na"]=1
    for j in xna: Cn[j]["na"]=1   # app.js は、ほかに行ける線がある時だけ避ける
    for d,v in G.inL.items():   # 向かいの車線との間がせまい道。大型の車は曲がって入らない
        w=G.inL.get(d^1) if d in G.inL else None
        if not w or d&1: continue
        a=G.L[min(v,key=lambda i:G.L[i]["k"])]["p"]; b=resample(G.L[min(w,key=lambda i:G.L[i]["k"])]["p"],1.0)[0]; q=resample(a,3.0)[0]; m=np.hypot(q[:,None,0]-b[None,:,0],q[:,None,1]-b[None,:,1]).min(1)
        if np.sort(m)[len(m)//5]<2.7:
            for i in v+w: L[i]["nw"]=1
    J=dict(gen=2,lanes=L,conns=Cn,sig_nodes=sorted({str(n) for k in G.sigK for n in G.members[k]}),names=names,x=X,pts=dict(file="traffic_pts.txt",n=len(A),enc="d4")); json.dump(J,open(out+"/traffic.json","w"),ensure_ascii=False,separators=(",",":")); log("traffic",len(L),len(Cn),"pts",len(A)); return J
def wn_(I,ph):
    a=sum(I["phs"][:ph])+5*ph-I["off"]; w=np.zeros(120,bool); w[np.arange(int(a),int(a+I["phs"][ph]))%120]=True; return w
def peds(G,out):
    BAD=G.badped=[]; J=json.load(open(D_+"/peds.json")); E=J["edges"]; N=J["nodes"]; st=Counter(); cc=defaultdict(list); byK=defaultdict(list)
    for c in G.Cn:
        if "din" in c: byK[c["node"]].append(c)
    for K,L in byK.items():
        for c in L:
            for a,b in {(int(x//12),int(z//12)) for x,z in resample(c["p"],3.0)[0]}: cc[(a,b)].append((K,c))
    lc=defaultdict(list)
    for l in G.L:
        d=l["d"]; r,sr=resample(l["p"],3.0)
        for K,io,z in(("K%d"%G.cl[G.nto(d)],"din",sr>sr[-1]-28),("K%d"%G.cl[G.nfrom(d)],"dout",sr<28)):
            if int(K[1:]) not in G.sigK or z.sum()<2: continue
            for x in {(int(x//12),int(y//12)) for x,y in r[z]}: lc[x].append((K,d,r[z],io))
    NR={}
    for e in E:
        if e[2]!=1: continue
        q=np.array(e[8]).reshape(-1,2) if len(e)>8 and e[8] else np.array([N[e[0]],N[e[1]]]); m=q.mean(0); near={}; strong=set()
        for a in(-1,0,1):
            for b in(-1,0,1):
                for K,c in cc.get((int(m[0]//12)+a,int(m[1]//12)+b),()):
                    if K in near and crossxy(q,c["p"]) is False: continue
                    if crossxy(q,c["p"]):
                        near.setdefault(K,[]).append(c); r,sr=resample(c["p"],1.0); f=resample(q,1.0)[0]; j=int(np.hypot(r[:,None,0]-f[None,:,0],r[:,None,1]-f[None,:,1]).min(1).argmin()); t0=r[min(2,len(r)-1)]-r[0]; t1=r[min(j+1,len(r)-1)]-r[max(0,j-1)]
                        if sr[j]<16 and sr[j]<.6*sr[-1] and t0@t1>.8*np.hypot(*t0)*np.hypot(*t1): strong.add(id(c))      # 出てすぐ、まだまっすぐ走る所
        for a in(-1,0,1):      # 交差点を出た所・入る手前の車線の上を渡る横断歩道は、その車線を通る流れで見る
            for b in(-1,0,1):
                for K,d,p,io in lc.get((int(m[0]//12)+a,int(m[1]//12)+b),()):
                    if crossxy(q,p):
                        E2=[c for c in byK.get(K,()) if c[io]==d]; near.setdefault(K,[]).extend(E2)
                        if io=="din": strong.update(id(c) for c in E2)      # 停止線のすぐ前の横断歩道: 曲がる車も、まっすぐ渡りきる
        NR[id(e)]=(near,strong,q)
    # 1 本の横断歩道が途中で分かれている所（半分ずつ別の辺）は、全体で同じ現示にする
    cz=[e for e in E if e[2]==1]; at_=defaultdict(list); up={id(e):e for e in cz}; par={id(e):id(e) for e in cz}
    def fd_(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for e in cz: at_[e[0]].append(e); at_[e[1]].append(e)
    for L in at_.values():
        for i,a in enumerate(L):
            for b in L[:i]:
                u=NR[id(a)][2]; v=NR[id(b)][2]; u=u[-1]-u[0]; v=v[-1]-v[0]
                if abs(u@v)>.9*np.hypot(*u)*np.hypot(*v): par[fd_(id(a))]=fd_(id(b))
    grp=defaultdict(list)
    for e in cz: grp[fd_(id(e))].append(e)
    for e in cz:
        near,strong,q=NR[id(e)]; mem=grp[fd_(id(e))]
        if len(mem)>1 and sum(np.hypot(*(NR[id(o)][2][-1]-NR[id(o)][2][0])) for o in mem)<34:
            nn={}; 
            for o in mem:
                strong=strong|NR[id(o)][1]
                for K,L in NR[id(o)][0].items(): nn.setdefault(K,[]).extend(L)
            near=nn
        sk=[K for K in near if int(K[1:]) in G.sigK]
        if not sk: st["no signal" if e[5]<0 else "signal→none"]+=1; e[5]=-1; e[6]=0; continue
        K=max(sk,key=lambda k:len(near[k])); g=G.sigG[int(K[1:])]; I=G.iscs[g]; ar={G.L[a]["sig"]["ar"] for d in G.apP if G.apP[d][0]==g for a in G.inL[d] if G.L[a]["sig"] and "ar" in G.L[a]["sig"]}
        sc=[]; s0_=[]
        for ph,sec in enumerate(I["phs"]):
            if ph in ar: continue
            S=sum(1 for c in near[K] if ph in (G.cph if id(c) in strong else G.cps).get(id(c),())); T_=sum(1 for c in near[K] if ph in G.cph.get(id(c),())); S0=sum(1 for c in near[K] if ph in G.cps.get(id(c),())); s0_.append(S0)
            for K2 in sk:      # となりの制御器の車とも、同じ時に青にしない
                if G.sigG[int(K2[1:])]==g: continue
                I2=G.iscs[G.sigG[int(K2[1:])]]
                for c in near[K2]:
                    for p2 in (G.cph if id(c) in strong else G.cps).get(id(c),()):
                        if (wn_(I,ph)&wn_(I2,p2)).sum()>=8: S+=1
            sc.append((S>0,-sec if not S else S,T_,ph))
        b=min(sc); st["conflict" if b[0] else "ok"]+=1; min(s0_)>0 and BAD.append((g,q)); e[5]=g; e[6]=b[3]
        if b[0]: e[5]=-1; e[6]=0      # どの青でも、まっすぐ来る車と重なる: 歩行者は車の切れ目で渡る
    json.dump(J,open(out+"/peds.json","w"),ensure_ascii=False,separators=(",",":")); log("peds",dict(st))
def marks(G,out,T):
    """白線のチャンクを入れ替える。路面・歩道などのほかのチャンクの位置は変えない"""
    sc=G.scene; CH=sc["chunks"]; F=sc["files"]; clr=json.load(open(D_+"/clear.json")); mk=[c for c in CH if c["layer"]=="mark"]
    # 新しい車線・交差点・横断歩道から離れた所の今までの標示は残す
    P=np.concatenate([l["p"] for l in G.L]+[c["p"] for c in G.Cn]); W=1450; near=np.zeros((W*8,1200*8),bool)   # 1m 升… 8m で膨らませる
    gi=((P[:,0]+4100)).astype(int); gj=((P[:,1]+4750)).astype(int); near[gi,gj]=True
    zs=[]
    for A,B,u,L,w in G.zeb: t=np.arange(0,L+.5,.5)[:,None]; zs.append(A+u*t)
    zs=np.concatenate(zs); near[(zs[:,0]+4100).astype(int),(zs[:,1]+4750).astype(int)]=True
    def dil(M,r):
        c=np.cumsum(np.pad(M.astype(np.int32),((r+1,r),(0,0))),0); M=(c[2*r+1:]-c[:-2*r-1])>0; c=np.cumsum(np.pad(M.astype(np.int32),((0,0),(r+1,r))),1); return (c[:,2*r+1:]-c[:,:-2*r-1])>0
    near=dil(near,8); keep=[]
    byF=defaultdict(list)
    for c in CH: byF[c["file"]].append(c)
    bufs={}
    for f in {c["file"] for c in mk}: bufs[f]=bytearray(zlib.decompress(base64.b64decode(open(D_+"/"+F[f]["file"]).read())))
    for c in mk:
        q=np.frombuffer(bytes(bufs[c["file"]]),np.int16,c["count"]*3,c["pos"]).reshape(-1,3).astype(float)*c["scale"]+c["origin"]; t=q.reshape(-1,3,3); k=np.ones(len(t),bool)
        for i in clr["chunks"].get(f"{c['file']}:{c['pos']}",[]):
            if i<len(k): k[i]=False
        m=t.mean(1); far=~near[np.clip((m[:,0]+4100).astype(int),0,near.shape[0]-1),np.clip((m[:,2]+4750).astype(int),0,near.shape[1]-1)]; ar=np.abs((t[:,1,0]-t[:,0,0])*(t[:,2,2]-t[:,0,2])-(t[:,1,2]-t[:,0,2])*(t[:,2,0]-t[:,0,0]))/2; ln=np.hypot(t[:,:,0].max(1)-t[:,:,0].min(1),t[:,:,2].max(1)-t[:,:,2].min(1)); k&=far&(ar>1e-3)&(ln<14); keep.append(t[k])
        for a in ("pos","col","nrm"):
            if a in c: n=c["count"]*(6 if a=="pos" else 4); bufs[c["file"]][c[a]:c[a]+n]=bytes(n)
        clr["chunks"].pop(f"{c['file']}:{c['pos']}",None)
    keep=np.concatenate(keep); A=np.concatenate([T,keep]).astype(np.float64); log("old marks kept",len(keep),"new",len(T)); np.save("/home/claude/tl/kept.npy",keep.astype(np.float32))
    CH=[c for c in CH if c["layer"]!="mark"]; new=0; m=A.mean(1); tx=np.floor(m[:,0]/800).astype(int); tz=np.floor(m[:,2]/800).astype(int); cx=np.floor(m[:,0]/400).astype(int); cz=np.floor(m[:,2]/400).astype(int); lost=0
    holes={}
    for f,b in bufs.items():   # 空いた所（今までの白線のあった所）
        used=sorted((c[a],c[a]+c["count"]*{"pos":6,"col":4,"nrm":4,"uvi":4,"uv":4,"tid":1}.get(a,4)) for c in byF[f] if c["layer"]!="mark" for a in c if a in("pos","col","nrm","uvi","uv","tid","sh")); holes[f]=max(e for _,e in used) if used else 0
        bufs[f]=b[:(max(holes[f],0)+3)//4*4] if not any(q for q in b[holes[f]:]) else b
    order=np.lexsort((m[:,2],m[:,0],cz,cx)); keys=np.stack([cx,cz],1)[order]; br=np.nonzero((np.diff(keys,axis=0)!=0).any(1))[0]+1
    for idx in np.split(order,br):
        f=f"road@{tx[idx[0]]}_{tz[idx[0]]}"
        if f not in F: lost+=len(idx); continue
        if f not in bufs: bufs[f]=bytearray(zlib.decompress(base64.b64decode(open(D_+"/"+F[f]["file"]).read())))
        t=A[idx].reshape(-1,3); org=np.round((t.max(0)+t.min(0))/2,3); sl=float(np.abs(t-org).max()/32760); q=np.round((t-org)/sl).astype(np.int16); b=bufs[f]
        while len(b)%4: b.append(0)
        pos=len(b); b+=q.tobytes()
        while len(b)%4: b.append(0)
        col=len(b); b+=np.tile(np.array([234,234,229,255],np.uint8),len(t)).tobytes(); nrm=len(b); b+=np.tile(np.array([0,127,0,0],np.uint8),len(t)).tobytes()
        CH.append(dict(layer="mark",mat="paint",file=f,count=len(t),origin=[float(x) for x in org],scale=sl,pos=pos,col=col,nrm=nrm)); new+=1
    for f,b in bufs.items():
        z=base64.b64encode(zlib.compress(bytes(b),9)); open(out+"/"+F[f]["file"],"wb").write(z); F[f]=dict(F[f],raw=len(b),size=len(z))
    sc["chunks"]=CH; json.dump(clr,open(out+"/clear.json","w"),ensure_ascii=False,separators=(",",":")); log("mark chunks",len(mk),"→",new,"lost tris",lost,"files",len(bufs))
def stray(G,T,K):
    """横断歩道の上に残った線と、交差点の中の短い車線（14m 未満・信号の先）のわきに残った線を除く"""
    c=T.mean(1)[:,[0,2]]; cell=defaultdict(list); keep=np.ones(len(T),bool); ln=np.isin(K,["edge","center","lane"]); st=Counter()
    for i in np.nonzero(ln|(K=="arrow"))[0]: cell[tuple((c[i]//16).astype(int))].append(i)
    def near_(q,r): a0,b0=((q-r)//16).astype(int); a1,b1=((q+r)//16).astype(int); return np.array([i for a in range(a0,a1+1) for b in range(b0,b1+1) for i in cell.get((a,b),())],int)
    for A,B,u,L,w in G.zeb:
        I=near_((A+B)/2,L/2+3); 
        if len(I)==0: continue
        v=c[I]-A; x=v@u; z=np.abs(v[:,0]*u[1]-v[:,1]*u[0]); k=I[(x>0)&(x<L)&(z<w/2-.1)]; st["横断歩道の上"]+=int(keep[k].sum()); keep[k]=False
    G.stopl_={i for i,l in enumerate(G.L) if l.get("sig")}; IN=defaultdict(list); OUT=defaultdict(list)
    for q in G.Cn: IN[q["b"]].append(q); OUT[q["a"]].append(q)
    n=0
    for i,s_ in (G.sb.items() if hasattr(G.sb,"items") else []):      # 停止線より先に残った車線のわきの線
        p,_=resample(G.L[i]["p"],.5); s=arc(p); q=p[s>s_+.4]
        if len(q)<4: continue
        I=near_(q.mean(0),len(q)*.25+3)
        if len(I)==0: continue
        D=np.hypot(c[I][:,None,0]-p[None,:,0],c[I][:,None,1]-p[None,:,1]); j=D.argmin(1); k=I[(D.min(1)<2.0)&(s[j]>s_+.6)&(j<len(p)-1)&np.isin(K[I],["edge","center","lane"])]; st["停止線の先"]+=int(keep[k].sum()); keep[k]=False
    for i,l in enumerate(G.L):
        if G.E[l["d"]>>1]["rank"]<2 or not IN[i] or not OUT[i]: continue
        s=arc(l["p"]); 
        if s[-1]>14 or i in G.stopl_: continue
        if not any(q["a"] in G.stopl_ and arc(q["p"])[-1]<40 for q in IN[i]): continue
        p=resample(l["p"],.5)[0]; I=near_(p.mean(0),s[-1]/2+3)
        if len(I)==0: continue
        d=np.hypot(c[I][:,None,0]-p[None,:,0],c[I][:,None,1]-p[None,:,1]).min(1); t=tang(p)[len(p)//2]; e=T[I][:,:,[0,2]]; g=e[:,1]-e[:,0]; g2=e[:,2]-e[:,0]; g=np.where((np.hypot(*g.T)>np.hypot(*g2.T))[:,None],g,g2); par=np.abs(g@t)>.9*np.hypot(*g.T)
        k=I[(d<2.0)&par&np.isin(K[I],["edge","center","lane"])]; st["短い車線のわき"]+=int(keep[k].sum()); n+=1; keep[k]=False
    log("残った線を除いた",dict(st),"短い車線",n); return keep
def main(out):
    G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); G.scene=json.load(open(D_+"/scene.json")); G.isc=G.scene["isects"]
    f_="/home/claude/tl/flow.json"; dm=json.load(open(f_)) if os.path.exists(f_) else []
    if len(dm)==len(G.L): G.dem=dm; log("青の長さは車線ごとの車の量から")
    phases(G); peds(G,"/tmp"); G.scr={g for i,(g,q) in enumerate(G.badped) for h,p in G.badped[:i] if g==h and np.hypot(*(q.mean(0)-p.mean(0)))<15 and abs((q[-1]-q[0])@(p[-1]-p[0]))<.9*np.hypot(*(q[-1]-q[0]))*np.hypot(*(p[-1]-p[0]))}; log("スクランブル",G.scr); phases(G); offsets(G)
    f="/home/claude/tl/m8.pkl"
    if os.path.exists(f) and os.path.getmtime(f)>max(os.path.getmtime("/home/claude/tl/g6.pkl"),os.path.getmtime("net8.py")): T,G.zeb,G.arr,G.stopl,G.sb=pickle.load(open(f,"rb"))
    else: M=draw(G); T,_=finish(G,M); np.save("/home/claude/tl/m8k.npy",np.array(_)); pickle.dump((T,G.zeb,G.arr,G.stopl,G.sb),open(f,"wb"))
    from cmark import cmark
    K_=np.load("/home/claude/tl/m8k.npy"); T_=as_T(G); g_,st_=cmark(T,K_,T_["lanes"],T_["conns"]); st_.pop("skewP"); log("通り道の下・斜めの線を消した",st_); T=np.asarray(T)[g_]; T=T[stray(G,T,K_[g_])]
    traffic(G,out); peds(G,out); json.dump(lamps(G),open(out+"/signals.json","w"),separators=(",",":")); marks(G,out,T); G.scene["isects"]=G.iscs; json.dump(G.scene,open(out+"/scene.json","w"),ensure_ascii=False,separators=(",",":")); pickle.dump(G,open("/home/claude/tl/g9.pkl","wb"),4); log("done")
if __name__=="__main__": os.makedirs(sys.argv[1],exist_ok=True); main(sys.argv[1])
