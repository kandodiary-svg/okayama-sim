"""段 3: 車線の並び（路面の幅から）とまっすぐな線"""
from net2 import *
import net2
ST=2.0
def lam(LC): return (LC/(2*math.pi*ST))**6
class Net:
    def nfrom(self,d): e=self.E[d>>1]; return e["n1"] if d&1 else e["n0"]
    def nto(self,d): e=self.E[d>>1]; return e["n0"] if d&1 else e["n1"]
    def dirpl(self,d): p=self.E[d>>1]["xy"]; return p[::-1] if d&1 else p
def prep():
    G=Net(); G.E,G.nxy,(G.sigN,G.mid),G.N=load(); G.scene=json.load(open(tl.DATA+"/scene.json")); G.isc=G.scene["isects"]
    G.inc,G.deg,G.cl,G.members,G.Hd=clusters(G.E,G.nxy,G.sigN,G.isc)
    G.D,G.MV,_,_,_,_,_,G.out=movements(G.E,G.nxy,G.inc,G.cl,G.members)
    G.ch,G.nx,G.pv=chains(G.E,G.D,G.MV,G.cl,G.nto,G.nfrom)
    log("net",len(G.E),"clusters",len(G.members),"chains",len(G.ch)); return G
def crosswalks():
    W,N=osmx.load(); out=[]
    for w in W:
        t=w["tags"]
        if t.get("footway")=="crossing" or (t.get("highway") in("footway","path","cycleway") and "crossing" in t):
            if t.get("crossing") in("unmarked","no","informal"): continue
            out.append(dict(xy=w["xy"],sig=t.get("crossing")=="traffic_signals",nodes=w["nodes"],id=w["id"],hw=t.get("highway")))
    return out
def segx(p,q):   # 折れ線どうしの交わり [(sp, sq, sin)]
    r=[]; sp=arc(p); sq=arc(q)
    for i in range(len(q)-1):
        a,b=q[i],q[i+1]; d=b-a; L=np.hypot(*d)
        if L<1e-6: continue
        P=p[:-1]; V=np.diff(p,axis=0); den=V[:,0]*d[1]-V[:,1]*d[0]; ok=np.abs(den)>1e-9; w=a-P
        t=np.where(ok,(w[:,0]*d[1]-w[:,1]*d[0])/np.where(ok,den,1),-1); u=np.where(ok,(w[:,0]*V[:,1]-w[:,1]*V[:,0])/np.where(ok,den,1),-1)
        for j in np.nonzero(ok&(t>=0)&(t<1.0000001)&(u>=0)&(u<1.0000001))[0]:
            vl=np.hypot(*V[j]); r.append((sp[j]+t[j]*vl,sq[i]+u[j]*L,abs(den[j])/(vl*L+1e-9)))
    return r
def trims(G):
    """区間の両端で、交差点の中とみなす長さ。車線の終わり = 停止線"""
    E=G.E; CW=crosswalks(); G.CW=CW; cell=defaultdict(list)
    for i,e in enumerate(E):
        for x,z in resample(e["xy"],10.0)[0]: cell[(int(x//30),int(z//30))].append(i)
    ecw=defaultdict(list)
    for k,c in enumerate(CW):
        near=set()
        for x,z in resample(c["xy"],10.0)[0]:
            for a in(-1,0,1):
                for b in(-1,0,1): near.update(cell.get((int(x//30)+a,int(z//30)+b),()))
        for i in near:
            for s,u,sn in segx(E[i]["xy"],c["xy"]):
                if sn>0.5: ecw[i].append((s,k,sn,u))
    G.ecw=ecw
    # 交差点の中心の方から見た、交わる道の半幅
    def cross(n,i):
        d=G.Hd[(i,n)]; m=0.0; rk=-1
        for q in G.members[G.cl[n]]:
            if q!=n and len(G.members[G.cl[n]])>1 and np.hypot(*(np.array(G.nxy[q])-G.nxy[n]))>1e9: continue
            for j in G.inc[q]:
                if j==i or q!=n: continue
                h=G.Hd[(j,q)]; c=abs(d[0]*h[1]-d[1]*h[0])
                if c>0.35: m=max(m,E[j]["hw"]/max(c,0.6)); rk=max(rk,E[j]["rank"])
        return m,rk
    G.trimE={}; G.trimS={}; G.cwE={}; G.cwS={}
    for d in G.D:
        e=E[d>>1]
        if e["int"]: continue
        L=e["L"]
        for end in(True,False):
            n=G.nto(d) if end else G.nfrom(d)
            if G.deg[n]<=1 and len(G.members[G.cl[n]])==1: (G.trimE if end else G.trimS)[d]=0.0; continue
            if n in G.mid and G.cl[n] in G.sigK:
                q=[abs((s if n==e["n0"] else L-s)) for s,k,sn,u in ecw.get(d>>1,())]; q=[x for x in q if x<14]; (G.trimE if end else G.trimS)[d]=min(L*.4,(min(q) if q else 0)+(3.8 if end else 2.4)); continue
            if G.deg[n]==2 and len(G.members[G.cl[n]])==1: (G.trimE if end else G.trimS)[d]=min(1.0,L*0.2); continue
            m,rk=cross(n,d>>1)
            if n in net2.ABS: m=max(-2.0,net2.ABS[n])
            K_ns=(G.cl[n] not in G.sigK) or e['rank']<2; base=m+(1.8 if rk>=2 else 1.0) if end else m+0.8
            base=m+(1.8 if rk>=2 else 1.0) if end else m+0.8
            if K_ns: base=m+((4.4 if end else 5.4) if L>18 else (3.2 if end else 4.0))
            best=None
            for s,k,sn,u in ecw.get(d>>1,()):
                dist = (s if (n==e["n0"]) else L-s)
                if dist<=max(m+(22 if G.cl[n] in G.sigK else 14),28 if G.cl[n] in G.sigK else 18) and dist>=m-3.5 and (best is None or dist<best[0]): best=(dist,k,sn)
            if best: t=best[0]+(2.0+(1.8 if end else 0.4))/best[2]; (G.cwE if end else G.cwS)[d]=best[1]
            else: t=base
            (G.trimE if end else G.trimS)[d]=min(t,40.0)
        a,b=G.trimS[d],G.trimE[d]; room=L-a-b
        if room<3.0: f=max(0.0,(L-min(3.0,L*0.5))/(a+b+1e-9)); G.trimS[d]=a*f; G.trimE[d]=b*f
def merges(G):
    """合流・分岐（浅い角度）: 線が 1 車線ぶん離れる所まで交差点の中とみなす"""
    E=G.E; G.mg={}; st=Counter(); rev=defaultdict(list)
    for d,L in G.MV.items():
        for o,th,p in L: rev[o].append((d,th,p))
    def sep(p,q,need):   # p の始めから q との距離が need を超えるまでの長さ
        a,s=resample(p,1.0); b,_=resample(q,1.0); m=None
        for i in range(len(a)):
            if s[i]>60: break
            if np.hypot(*(b-a[i]).T).min()>=need: m=s[i]; break
        return m
    def side(p,q,dist):   # q に対して p のどちら側か（q の向きの左 +）
        a=at(p,arc(p),min(dist,arc(p)[-1])); b,_=resample(q,1.0); t=tang(b); i=int(np.argmin(np.hypot(*(b-a).T))); return float((a-b[i])@left(t[i]))
    for o,L in rev.items():
        m=G.pv.get(o)
        if m is None or E[o>>1]["rank"]<2: continue
        for d,th,p in L:
            if d==m or abs(th)>42 or not (E[d>>1]["link"] or E[d>>1]["rank"]>=2): continue
            n=E[m>>1]["nf"] if not m&1 else E[m>>1]["nb"]; q=G.dirpl(m); pd=G.dirpl(d)[::-1]; need=n*3.1/2+1.6
            if E[m>>1]["one"]==False: need+=1.5
            x=sep(pd,q[::-1],need); sd=side(pd,q,(x or 15)); L_=E[d>>1]["L"]; x=min(x if x is not None else 20.0,L_*0.6,45.0)
            G.trimE[d]=max(x,2.0); G.mg[(d,o)]=1 if sd>0 else -1; G.trimS[o]=max(G.trimS[o],min(12.0,E[o>>1]["L"]*0.3)); st["merge"]+=1
    for d,L in G.MV.items():
        m=G.nx.get(d,(None,))[0]
        if m is None or E[d>>1]["rank"]<2: continue
        for o,th,p in L:
            if o==m or abs(th)>42 or not (E[o>>1]["link"] or E[o>>1]["rank"]>=2): continue
            n=E[m>>1]["nf"] if not m&1 else E[m>>1]["nb"]; q=G.dirpl(m); po=G.dirpl(o); need=n*3.1/2+1.6
            x=sep(po,q,need); sd=side(po,q,(x or 15)); x=min(x if x is not None else 20.0,E[o>>1]["L"]*0.6,45.0)
            G.trimS[o]=max(x,2.0); G.mg[(d,o)]=1 if sd>0 else -1; G.trimE[d]=max(G.trimE[d],min(8.0,E[d>>1]["L"]*0.3)); st["diverge"]+=1
    log("merge/diverge",dict(st))
def signals(G):
    """まとまりに信号の番号を付ける"""
    E=G.E; cen={k:np.mean([G.nxy[n] for n in v],0) for k,v in G.members.items()}
    iscT=np.array([[I["x"],I["z"]] for I in G.isc]); ks=[k for k in G.members if G.deg[k]>=3 or len(G.members[k])>1 or k in G.mid]; P=np.array([cen[k] for k in ks])
    G.sigK={}; used=defaultdict(list)
    # OSM の信号の点から近いまとまり
    sn=np.array([n["xy"] for n in G.N if n["id"] in G.sigN]); votes=Counter()
    rk={k:max((E[i]["rank"] for n in G.members[k] for i in G.inc[n]),default=0) for k in ks}
    pts=[]; own=[]
    for k in ks:
        for n in G.members[k]: pts.append(G.nxy[n]); own.append(k)
    pts=np.array(pts); 
    for q in sn:
        d=np.hypot(*(pts-q).T); j=np.argsort(d)[:12]; c=[(d[a]-(3.0 if rk[own[a]]>=2 else 0),own[a]) for a in j if d[a]<26]
        if c: votes[min(c)[1]]+=1
    inK=defaultdict(list)
    for d in G.MV:
        if G.MV[d]: inK[G.cl[G.nto(d)]].append(d)
    for k in list(votes):   # 連絡路の分かれ道・合流だけの所は信号にしない
        D=inK[k]; O={o for d in D for o,_,_ in G.MV[d]}; lk=any(E[q>>1]["link"] for q in list(O)+D)
        if lk and k not in G.mid and (len(D)<=1 or (len(O)==1 and all(abs(th)<50 for d in D for _,th,_ in G.MV[d]))): del votes[k]
    cand=[]
    for k in votes:
        P_=np.array([G.nxy[n] for n in G.members[k]]+[cen[k]]); d=np.hypot(P_[:,None,0]-iscT[None,:,0],P_[:,None,1]-iscT[None,:,1]).min(0)
        for g in np.nonzero(d<30)[0]: cand.append((float(d[g]),k,int(g)))
    taken=set(); G.newI=[]
    for d,k,g in sorted(cand,key=lambda q:q[0]):
        if k in G.sigK or g in taken: continue
        G.sigK[k]=g; taken.add(g); used[g].append(k)
    for k in sorted(votes,key=lambda k:(round(float(cen[k][0]),1),round(float(cen[k][1]),1))):
        if k not in G.sigK: G.sigK[k]=len(iscT)+len(G.newI); used[G.sigK[k]].append(k); G.newI.append(k)
    log("new isects",len(G.newI))
    G.cen=cen; G.rkK=rk
    log("signal clusters",len(G.sigK),"isects used",len(used),"of",len(G.isc),"shared",sum(len(v)>1 for v in used.values()))
    G.gK=used
def pack_parallel(G):
    P=[];Hh=[];I=[];O=[]
    for i,e in enumerate(G.E):
        if e["rank"]<2 or e["int"]: continue
        p,s=resample(e["xy"],2.0); t=tang(p); P.append(p);Hh.append(t);I.append(np.full(len(p),i));O.append(np.full(len(p),e["one"]))
    G.pp=np.concatenate(P);G.ph=np.concatenate(Hh);G.pi=np.concatenate(I); G.cell=defaultdict(list)
    for j,(a,b) in enumerate((G.pp//8).astype(int)): G.cell[(a,b)].append(j)
def neighbors(G,p,t,ei,maxd=26):
    """法線の上で並ぶほかの大きな道: [(offset(左+), 車線数の合計)]"""
    a,b=int(p[0]//8),int(p[1]//8); L=[]; r=int(maxd//8)+1; n=left(t)
    for x in range(a-r,a+r+1):
        for z in range(b-r,b+r+1): L+=G.cell.get((x,z),())
    if not L: return []
    L=np.array(L); q=G.pp[L]-p; al=q@t; o=q@n; c=G.ph[L]@t; k=(np.abs(al)<1.1)&(np.abs(o)<maxd)&(np.abs(c)>0.9)&(G.pi[L]!=ei); r={}
    for j in np.nonzero(k)[0]:
        i=int(G.pi[L[j]])
        if i not in r or abs(al[j])<r[i][1]: r[i]=(float(o[j]),abs(al[j]))
    return [(o,G.E[i]["nf"]+G.E[i]["nb"],i) for i,(o,_) in r.items()]
H.rollp.argtypes=[ctypes.c_int,dp,ctypes.c_void_p,ctypes.c_int,ctypes.c_double,ctypes.c_int,dp]
def rollp(v,ok,k,pc):
    """窓 ±k の百分位（ok の所だけ）。無い所は補間"""
    v=np.ascontiguousarray(v,np.float64); n=len(v); o=np.ascontiguousarray(ok,np.uint8); out=np.empty(n)
    if not (ok&~np.isnan(v)).any(): return None
    H.rollp(n,C(v),o.ctypes.data_as(ctypes.c_void_p),k,pc,max(2,k//3),C(out)); g=np.nonzero(~np.isnan(out))[0]
    if len(g)==0: return np.full(n,np.percentile(v[ok&~np.isnan(v)],pc))
    return np.interp(np.arange(n),g,out[g])
W0,W1=2.65,3.25
def chainline(G,c):
    """通り 1 本の下敷き: 点・距離・各区間の範囲"""
    pts=[];rng=[];S=0.0
    def add(p):
        nonlocal S
        if pts: assert np.hypot(*(pts[-1][-1]-p[0]))<0.01,(pts[-1][-1],p[0]); q=p[1:]
        else: q=p
        L=arc(p)[-1]; pts.append(p if not pts else np.vstack([pts[-1][-1:],p[1:]])); a=S; S+=L; return a,S
    for k,d in enumerate(c):
        a,b=add(G.dirpl(d)); rng.append((d,a,b))
        if k+1<len(c):
            for o in G.nx[d][1]: add(G.dirpl(o))
    raw=np.vstack([pts[0]]+[p[1:] for p in pts[1:]]); s=arc(raw); n=max(5,int(round(s[-1]/ST))+1); t=np.linspace(0,s[-1],n); return raw,s,t,rng
def ext_scan(G,c):
    """通りの下敷きの線と、点ごとの自分の道の左右の端 a（右, 中央の側）, b（左, 歩道の側）"""
    E=G.E; raw,rs,t,rng=chainline(G,c); X=at(raw,rs,t); big=max(E[d>>1]["rank"] for d in c)>=2
    base=smooth(X,np.ones(len(X)),lam(45 if big else 18)); tg=tang(base); nr=left(tg)
    sc=scan(base,nr); n=len(t); a=sc[:,0].copy(); b=sc[:,1].copy(); ok=np.zeros(n,bool); ed=np.full(n,-1); cen=np.zeros(n)
    A_=a.copy();B_=b.copy()   # 道全体の端（対向を含む）
    for d,s0,s1 in rng:
        e=E[d>>1]; k=(t>=s0-1e-6)&(t<=s1+1e-6); ed[k]=d; L=s1-s0; m0=min(G.trimS[d]+3.0,L*0.4); m1=min(G.trimE[d]+2.0,L*0.4)
        kk=(t>=s0+m0)&(t<=s1-m1)&~np.isnan(a); ok|=kk
        nme=e["nf"] if not d&1 else e["nb"]; ntot=e["nf"]+e["nb"]
        if e["rank"]>=2:
            for i in np.nonzero(kk)[0]:
                for o,m,j in neighbors(G,base[i],tg[i],d>>1):
                    if abs(o)<(ntot+m)*1.75+3.0:   # すぐ横（上下も含む）に別の大きな道がある: OSM の線（車道の真ん中）から離れすぎない
                        h_=ntot*1.6+(1.2 if E[j]["layer"]==e["layer"] and e["layer"]=="0" else 0.35); a[i]=max(a[i],-h_); b[i]=min(b[i],h_)
                        q_=ntot*1.42; a[i]=min(a[i],-q_); b[i]=max(b[i],q_)
                    if E[j]["layer"]!=e["layer"] or abs(o)<2.5: continue
                    if o<0 and o>a[i]-1.0: a[i]=max(a[i],o*ntot/(ntot+m))
                    elif o>0 and o<b[i]+1.0: b[i]=min(b[i],o*ntot/(ntot+m))
    return dict(raw=raw,rs=rs,t=t,rng=rng,base=base,tg=tg,nr=nr,a=a,b=b,ok=ok,ed=ed,big=big)
if __name__=="__main__":
    G=prep(); trims(G); signals(G); pack_parallel(G)
    big=[c for c in G.ch if max(G.E[d>>1]["rank"] for d in c)>=2]; log("big chains",len(big),"km",sum(G.E[d>>1]["L"] for c in big for d in c)/1000)
    for c in big[:0]: pass
    c=[c for c in big if 12026 in c][0]; X=ext_scan(G,c); 
    for i in range(0,len(X["t"]),6): print(round(X["t"][i]),X["base"][i].round(),X["ok"][i],X["ed"][i],G.E[X["ed"][i]>>1]["nf"] if X["ed"][i]>=0 else "-",X["a"][i].round(1),X["b"][i].round(1))
