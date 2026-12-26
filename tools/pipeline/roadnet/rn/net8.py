"""段 8: 白線を車線そのものから描く（車線境界線・中央線・外側線・停止線・横断歩道・矢印）"""
from net7 import *
import audit
OLDP=None
def bit(p,b,M=None): return (audit.bits(p[:,0],p[:,1],M if M is not None else audit.MASK)&b)>0
def asphalt(p): q=audit.bits(p[:,0],p[:,1]); return ((q&2)>0)&((q&5)==0)
class Marks:
    def __init__(s): s.q=[]; s.kind=[]; s.yref=[]
    def quad(s,a,b,c,d,kind,y):
        s.q.append((a,b,c)); s.q.append((a,c,d)); s.kind+= [kind,kind]; s.yref+=[y,y]
    def poly(s,P,kind,y):   # 凸多角形
        for i in range(1,len(P)-1): s.q.append((P[0],P[i],P[i+1])); s.kind.append(kind); s.yref.append(y)
def strip(M,p,y,w,kind,seg=4.0):
    """折れ線 p に沿う幅 w の帯"""
    s=arc(p); L=s[-1]
    if L<0.15: return
    n=max(1,int(math.ceil(L/seg))); t=np.linspace(0,L,n+1); q=at(p,s,t); yy=np.interp(t,s,y); g=tang(q) if n>0 else None; l=left(g)*w/2
    for i in range(n): M.quad(q[i]+l[i],q[i]-l[i],q[i+1]-l[i+1],q[i+1]+l[i+1],kind,(yy[i]+yy[i+1])/2)
def dashes(M,p,y,s0,w,kind,on=5.0,off=5.0,ok=None):
    """通りの距離 s0 から始まる線を、通りを通した同じ間隔の破線で"""
    s=arc(p); L=s[-1]; per=on+off; k=math.floor(s0/per)
    while k*per-s0<L:
        a=max(0,k*per-s0); b=min(L,k*per+on-s0); k+=1
        if b-a<1.2: continue
        t=np.linspace(a,b,max(2,int((b-a)/2)+1)); q=at(p,s,t)
        if not asphalt(q).all(): continue
        strip(M,q,np.interp(t,s,y),w,kind)
def solid(M,p,y,w,kind,ok=None,minlen=2.0):
    """路面のある所だけ実線"""
    s=arc(p); n=max(2,int(s[-1]/1.0)+1); t=np.linspace(0,s[-1],n); q=at(p,s,t); yy=np.interp(t,s,y); k=asphalt(q)
    if ok is not None: k&=ok(q,t)
    if ok is not None:   # とぎれとぎれにしない: 6m までのすき間はつなぎ、12m より短い切れ端は描かない
        R=audit.runs(k,np.zeros(n,int),1); J=[]
        for a,b in R:
            if J and t[a]-t[J[-1][1]]<6 and asphalt(q[J[-1][1]:a+1]).all(): J[-1][1]=b
            else: J.append([a,b])
        k=np.zeros(n,bool)
        for a,b in J:
            if t[b]-t[a]>=min(12.0,s[-1]*.8): k[a:b+1]=True
    for a,b in audit.runs(k,np.zeros(n,int),2):
        if t[b]-t[a]>=minlen: strip(M,q[a:b+1],yy[a:b+1],w,kind)
def sidepts(p,o): return p+left(tang(p))*o
def draw_ci(G,ci):
    M=Marks(); E=G.E
    def oldline(q):   # 今までの標示に線があったか（航空写真で確かめて描かれた線の手がかり）
        r=np.zeros(len(q),bool); n=left(tang(q))
        for o in np.arange(-1.0,1.01,.25): r|=bit(q+n*o,16)
        return r.mean()
    for Y in (G.LY[ci],):
        ids=Y["ids"]; X=G.X[ci]
        for r,(d,i0,i1,s0,s1,cur) in enumerate(ids):
            e=E[d>>1]; nn=len(cur); rk=e["rank"]
            if e["link"] and rk<2: continue
            I=G.inL[d]; O=G.outL[d]; sa,sb=G.span[d]
            if sb-sa<1.0: continue
            sigd=d in G.apP
            # 次の区間まで続けて描くか（信号が無く、交わる道が細い）
            sb2=sb
            if r+1<len(ids) and not sigd:
                d2=ids[r+1][0]; K=G.cl[G.nto(d)]; oth=max([E[i]["rank"] for n in G.members[K] for i in G.inc[n] if i not in(d>>1,d2>>1) and not E[i]["int"]],default=-1)
                if K not in G.sigK and (oth<min(2,rk) or oth<0) and len(ids[r+1][5])==nn and rk>=2 and d not in G.cwE and d2 not in G.cwS and G.span[d2][0]-sb<34: sb2=G.span[d2][0]
            lane=lambda i,a,b,Y=Y:(cut(Y["lanes"][i],0,a,b,2.0),)
            def ln(i,a,b):
                l=Y["lanes"][i]; n=max(2,int(math.ceil((b-a)/2.0))+1); q=np.linspace(a,b,n); return np.stack([np.interp(q,l["s"],l["p"][:,0]),np.interp(q,l["s"],l["p"][:,1])],1),np.interp(q,l["s"],l["y"])
            A={i:(min(G.L[a]["sa"] for a in I+O if G.L[a]["id"]==i),max(G.L[a]["sb"] for a in I+O if G.L[a]["id"]==i)) for i in cur}
            width=lambda p,q:float(np.median(np.hypot(*(p-q).T)))
            wl=3.0
            for q in range(nn-1):   # となり合う車線の境
                a=max(A[cur[q]][0],A[cur[q+1]][0]); b=min(A[cur[q]][1],A[cur[q+1]][1]); full=b>=sb-0.5
                if b-a<3: continue
                b2=sb2 if full else b; p,y=ln(cur[q],a,b2); p2,_=ln(cur[q+1],a,b2); m=(p+p2)/2; wl=width(p,p2); so=min(30.0,(b-a)*.5) if sigd and full else 0
                if so:
                    sm=arc(m); c=sm[-1]-so; t=np.linspace(0,c,max(2,int(c/2)+1)); dashes(M,at(m,sm,t),np.interp(t,sm,y),a,0.15,"lane"); t=np.linspace(c,sm[-1],max(2,int(so/2)+1)); solid(M,at(m,sm,t),np.interp(t,sm,y),0.15,"lane")
                else: dashes(M,m,y,a,0.15,"lane")
            pk=[a for a in I if G.L[a].get("pocket")]
            if pk:   # 右折車線と直進車線の境
                P_=G.L[pk[0]]; p,y=ln(cur[0],P_["sa"],sb); lf=left(tang(p)); w=G.pkw[d]; solid(M,p-lf*w/2,y,0.15,"lane")
            # 左の外側線
            half=(wl if nn>1 else float(np.clip((G.loc.get(d) or {}).get("b",1.6)-(G.loc.get(d) or {}).get("a",-1.6),2.6,20)/(2 if not e["one"] else 1)*0.98))/2 if nn==1 else wl/2
            half=float(np.clip(half,1.25,1.62))
            def room(p,sg):   # 線の中心から縁石までの余り
                n=left(tang(p))*sg; r=np.zeros(len(p)); al=np.ones(len(p),bool)
                for o in np.arange(.8,2.6,.1): al&=asphalt(p+n*o); r[al]=o
                r=r[(r>0)&(r<2.4)]; return float(np.percentile(r,30)) if len(r)>3 else 9.0
            if rk>=2:
                iL=cur[-1]; a,b=A[iL]; p,y=ln(iL,a,sb2 if b>=sb-.5 else b); hl=min(half+.05,room(p,1)-.28); q=sidepts(p,hl if hl>1.12 else 99); lim=b-a
                def okL(qq,t,p=p,lim=lim):   # 縁石までの余りがある所だけ。横道の口（左が 5m 以上開いている）では切る
                    n=left(tang(qq)); r1=asphalt(qq+n*0.12); op=np.ones(len(qq),bool)
                    for o in(1.2,2.4,3.6,5.0): op&=asphalt(qq+n*o)
                    return r1&~(op&(t>lim-0.5))&~(op&False)
                solid(M,q,y,0.15,"edge",okL,4.0)
                if e["one"]:   # 中央の側の外側線
                    iR=cur[0]; a,b=A[iR]; b_=G.L[pk[0]]["sa"] if pk else (sb2 if b>=sb-.5 else b); p,y=ln(iR,a,max(a+1,b_)); hr=min(half+.05,room(p,-1)-.28); q=sidepts(p,-hr if hr>1.12 else 99); 
                    def okR(qq,t,lim=b-a):
                        n=left(tang(qq)); r1=asphalt(qq-n*0.12); op=np.ones(len(qq),bool)
                        for o in(1.2,2.4,3.6,5.0): op&=asphalt(qq-n*o)
                        return r1&~(op&(t>lim-0.5))
                    solid(M,q,y,0.15,"edge",okR,4.0)
                    if pk: q=G.L[pk[0]]; solid(M,sidepts(q["p"],-w/2+0.0),q["y"],0.15,"edge",lambda qq,t:asphalt(qq-left(tang(qq))*0.25),4.0)
            # 中央線（上りと下りの境）: 番号の小さい向きの側で 1 回だけ
            if not e["one"] and not d&1 and (d^1) in G.span:
                W=(G.loc.get(d) or {}); W=(W.get("b",2)-W.get("a",-2)); iC=cur[0]; a,b=A[iC]; p,y=ln(iC,a,sb2 if b>=sb-.5 else b)
                R=[G.L[k]["p"] for k in dict.fromkeys(G.outL[d^1]+G.inL[d^1])]; R=np.concatenate(R); RD=np.concatenate([tang(G.L[k]["p"]) if len(G.L[k]["p"])>1 else np.zeros((1,2)) for k in dict.fromkeys(G.outL[d^1]+G.inL[d^1])])
                n_=left(tang(p)); m=np.empty(len(p))
                for z in range(len(p)):
                    v=R-p[z]; al=np.abs(v@tang(p)[z]); la=-(v@n_[z]); k=(al<2.2)&(la>0.5)&(la<14); m[z]=la[k].min() if k.any() else np.nan
                g=~np.isnan(m)
                if g.sum()>=2:
                    m=np.interp(np.arange(len(m)),np.nonzero(g)[0],m[g]); sp_c=arc(p); m=(m[None,:]+0.11*np.abs(sp_c[:,None]-sp_c[None,:])).min(1); c=p-n_*(m/2)[:,None]; tot=nn+len(G.outL[d^1])
                    draw_=rk>=2 or (W>=5.5 and e["link"]) or (W>=7.0 and rk==1) or (W>=4.5 and oldline(c)>.35)
                    if draw_ and W>=4.6 and np.median(m)<9:
                        lim=b-a
                        so=(sigd and min(30.0,lim*.5)) or 0; ss=arc(c)
                        if tot>=3 or pk or any(G.L[k].get("pocket") for k in G.inL[d^1]): solid(M,c,y,0.2,"center",None,3.0)
                        elif rk>=2 and W<6.6: solid(M,c,y,0.15,"center",None,3.0)
                        else:
                            sR=(d^1) in G.apP; so2=min(30.0,lim*.5) if sR else 0; L_=ss[-1]
                            for x0,x1,kd in((0,so2,"s"),(so2,L_-so,"d"),(L_-so,L_,"s")):
                                if x1-x0<2: continue
                                t=np.linspace(x0,x1,max(2,int((x1-x0)/2)+1)); f=solid if kd=="s" else None
                                if f: solid(M,at(c,ss,t),np.interp(t,ss,y),0.15,"center")
                                else: dashes(M,at(c,ss,t),np.interp(t,ss,y),a+x0,0.15,"center")
    return M.q,M.kind,M.yref
def draw(G):
    M=Marks(); E=G.E; global OLDP
    old=((np.memmap("/home/claude/tl/mask.u8",np.uint8,"r")))
    G.stopK={}
    # 1) 通りごと: 車線境界線・外側線・中央線。小さな横道の口では切らずに続ける
    for ci,(q,k,y) in pmap(draw_ci,list(G.LY),G): M.q+=q; M.kind+=k; M.yref+=y
    log("lines",len(M.q))
    zebra(G,M); log("zebra",len(M.q)); stops(G,M); arrows(G,M); trim_lines(G,M); log("stop/arrows",len(M.q))
    return M
def zebra(G,M):
    """横断歩道: OSM の横断歩道の線に沿って、道の向きの縞。平行に重なる線は 1 本にする"""
    E=G.E; C=[]; W,N=osmx.load(); J=json.load(open(tl.DATA+"/markadd.json"))["j"]; sc=[np.array(j["c"]) for j in J]
    for c in G.CW: C.append((c["xy"],c["sig"],"way"))
    # 線の無い横断歩道の点（道の上の点だけ）
    ed=defaultdict(list)
    for i,e in enumerate(E):
        for n in e["nodes"]: ed[n].append(i)
    allp=np.concatenate([resample(c[0],1.0)[0] for c in C]); 
    for n in N:
        t=n["tags"]
        if t.get("highway")!="crossing" and "crossing" not in t: continue
        if t.get("crossing") in("unmarked","no","informal") or t.get("crossing:markings")=="no": continue
        L=ed.get(n["id"])
        if not L: continue
        e=E[L[0]]; p=np.array(n["xy"],float)
        if e["rank"]<1 and t.get("crossing") not in("zebra","marked","traffic_signals","uncontrolled"): continue
        if np.hypot(*(allp-p).T).min()<6: continue
        q,_=resample(e["xy"],1.0); g=tang(q)[int(np.argmin(np.hypot(*(q-p).T)))]; l=left(g); C.append((np.array([p-l*14,p+l*14]),t.get("crossing")=="traffic_signals","node"))
    keep=[]; bars=[]
    for xy,sig,src in C:
        if any(np.hypot(*(xy.mean(0)-c))<26 for c in sc): continue
        # 路面の上の続き（軌道の帯は渡る）
        s=arc(xy); n=max(2,int(s[-1]/0.25)+1); t=np.linspace(0,s[-1],n); q=at(xy,s,t); ok=isroad(q)
        # いちばん長い続き（0.8m までのすき間はつなぐ）。点から作った線は真ん中を含む続きだけ
        R=[[a,b] for a,b in audit.runs(ok,np.zeros(n,int),4)]; J_=[]
        for a,b in R:
            if J_ and t[a]-t[J_[-1][1]]<0.8: J_[-1][1]=b
            else: J_.append([a,b])
        if src=="node": J_=[r for r in J_ if t[r[0]]-0.5<=s[-1]/2<=t[r[1]]+0.5]
        for a,b in J_:
            L=t[b]-t[a]
            if L<2.4 or L>62: continue
            bars.append((q[a],q[b],L,sig,q[a:b+1]))
    bars.sort(key=lambda b:(-b[3],-b[2])); used=[]
    for A,B,L,sig,pl in bars:
        u=unit(B-A); mid=(A+B)/2; dup=False
        for A2,B2,u2,L2,w2 in used:
            if abs(u@u2)<0.9: continue
            m=mid-A2; x=m@u2; z=abs(m[0]*u2[1]-m[1]*u2[0])
            if -2<x<L2+2 and z<6.0: dup=True; break
        if dup: continue
        # 交わる道の幅で縞の長さ: 広い道 4m、細い道 3m
        w=4.0 if L>9 else 3.0; used.append((A,B,u,L,w)); nb=int((L-0.3)/0.9); st=(L-(nb*0.9-0.45))/2; v=np.array([u[1],-u[0]])
        # 縞は道の向き（いちばん近い車線の向き）に合わせる
        g=nearest_dir(G,mid,u); v=g if g is not None and abs(g@u)<0.5 else v
        if abs(v@u)>0.55: v=np.array([u[1],-u[0]])
        for i in range(nb):
            a=A+u*(st+i*0.9); b=a+u*0.45; P=np.array([a-v*w/2,b-v*w/2,b+v*w/2,a+v*w/2]); 
            if not isroad(P*0.92+P.mean(0)*0.08).all(): continue
            if wronglane(G,(a+b)/2,u): continue                    # 隣の口の車線にはみ出した縞は描かない
            c=(a+b)/2; M.quad(P[0],P[1],c+u*0.225,c-u*0.225,"zebra",np.nan); M.quad(c-u*0.225,c+u*0.225,P[2],P[3],"zebra",np.nan)
    G.zeb=used
_nd=None
def nearest_dir(G,p,u):
    global _nd
    if _nd is None:
        P=[];D=[]
        for l in G.L:
            q=l["p"]
            if len(q)<2: continue
            P.append(q[::2]);D.append(tang(q)[::2])
        for c in G.Cn:
            if c["k"]=="s" and len(c["p"])>1 and headE(c["p"])@headS(c["p"])>0.998: P.append(c["p"][::2]);D.append(tang(c["p"])[::2])
        _nd=(np.concatenate(P),np.concatenate(D))
    P,D=_nd; d=P-p; k=np.nonzero((np.abs(d[:,0])<9)&(np.abs(d[:,1])<9))[0]
    if len(k)==0: return None
    k=k[np.abs(D[k]@u)<0.6]
    if len(k)==0: return None
    return D[k[np.argmin(np.hypot(*d[k].T))]]
_wl=None
def wronglane(G,c,u):
    """この縞の所を走るのが、縞と直角の向き（横断歩道と平行）の車線だけなら True"""
    global _wl
    if _wl is None:
        P=np.concatenate([l["p"] for l in G.L if len(l["p"])>1]); D=np.concatenate([tang(l["p"]) for l in G.L if len(l["p"])>1]); cell=defaultdict(list)
        for i,(a,b) in enumerate((P//4).astype(int)): cell[(a,b)].append(i)
        _wl=(P,D,cell)
    P,D,cell=_wl; a,b=(c//4).astype(int); L=[i for x in(-1,0,1) for y in(-1,0,1) for i in cell.get((a+x,b+y),())]
    if not L: return False
    L=np.array(L); v=P[L]-c; al=v@u; ac=np.abs(v[:,0]*u[1]-v[:,1]*u[0]); par=np.abs(D[L]@u)>.8; 
    return bool((par&(np.abs(al)<1.2)&(ac<3.2)).any() and not (~par&(np.abs(al)<2.2)&(ac<4)).any())
def trim_lines(G,M):
    """横断歩道の上の車線境界線・中央線・外側線・矢印を消し、停止線が横断歩道に載っていれば手前へ下げる"""
    P=np.array(M.q); C_=P.mean(1); cell=defaultdict(list); drop=np.zeros(len(P),bool); K=np.array(M.kind); st=Counter()
    for i,(a,b) in enumerate((C_//16).astype(int)):
        if K[i] in("lane","edge","center","arrow","stop"): cell[(a,b)].append(i)
    for A,B,u,L,w in G.zeb:
        c=(A+B)/2; r=int((L/2+8)//16)+1; a0,b0=(c//16).astype(int); I=np.array([i for a in range(a0-r,a0+r+1) for b in range(b0-r,b0+r+1) for i in cell.get((a,b),())],int)
        if len(I)==0: continue
        v=C_[I]-A; x=v@u; z=np.abs(v[:,0]*u[1]-v[:,1]*u[0]); k=(x>-.3)&(x<L+.3)&(z<w/2+.6)
        for i in I[k]:
            if K[i]!="stop":
                e=P[i]; g=e[np.argmax(np.hypot(*(e-e[0]).T))]-e[0]; g=g/(np.hypot(*g)+1e-9)
                if K[i]=="arrow" or abs(g@u)<.75 : drop[i]=True; st[K[i]]+=1
            else: st["stop"]+=1
    # 矢印は一部だけ残さない: 同じ矢印の三角形は続き番号なので、消えた三角形の両隣も消す
    for i in np.nonzero(drop&(K=="arrow"))[0]:
        for s_ in(-1,1):
            j=i+s_
            while 0<=j<len(K) and K[j]=="arrow" and np.hypot(*(C_[j]-C_[i]))<4.5: drop[j]=True; j+=s_
    keep=~drop; M.q=[q for q,k in zip(M.q,keep) if k]; M.kind=[q for q,k in zip(M.kind,keep) if k]; M.yref=[q for q,k in zip(M.yref,keep) if k]; log("trim at zebra",dict(st))
def swept(G,sb):
    """大型車（10.5m）が曲がる時に、ほかの口で待つ車（前から 8m）に当たらない所まで、停止線を下げる（口ごとにそろえて、9m まで）"""
    N=defaultdict(set); apd={i:d for d,I in G.inL.items() if d in G.apP for i in I}
    for c in G.Cn:
        if c["a"] in apd: N[c["node"]].add(c["a"])
    def rs(p,h=1.0): p=np.asarray(p,float)[:,:2]; d=arc(p); t=np.arange(0,d[-1],h); return np.stack([np.interp(t,d,p[:,k]) for k in(0,1)],1) if len(t)>2 else p
    def rect(c,u,hl,hw): n=np.array([-u[1],u[0]]); return np.array([c+u*a*hl+n*b*hw for a,b in((1,1),(1,-1),(-1,-1),(-1,1))])
    def hit(A,B):
        for R in(A,B):
            for k in(0,1):
                e=R[k+1]-R[k]; n=np.array([-e[1],e[0]]); a=A@n; b=B@n
                if a.max()<b.min() or b.max()<a.min(): return False
        return True
    ex=defaultdict(float); rq={}
    for c in G.Cn:
        a0=c["a"]; la,lb=G.L[a0],G.L[c["b"]]
        if c["k"]=="s" or c.get("na") or la.get("na") or lb.get("na") or G.E[la["d"]>>1]["rank"]<2: continue
        p=np.vstack([rs(la["p"])[-8:],rs(c["p"]),rs(lb["p"])[:8]]); u=np.gradient(p,axis=0); u/=np.hypot(*u.T)[:,None]+1e-9; RC=None
        for a in N[c["node"]]:
            if a in rq: q,L=rq[a]
            else: q=rs(G.L[a]["p"],.5); L=arc(G.L[a]["p"][:,:2])[-1]; rq[a]=(q,L)
            if apd[a]==apd.get(a0,-1) or len(q)<24: continue
            v=sb.get(a,L)
            for e in np.arange(0,9.1,1.0):
                k=min(len(q)-1,int((v-e)*2))
                if k<17: e=0; break
                if e==0 and np.hypot(*(p-q[k]).T).min()>8: break
                w=q[k]-q[k-6]; w=w/(np.hypot(*w)+1e-9); A=rect(q[k]-w*3.9,w,4.0,1.1)
                if RC is None: RC=[(z,rect(z,t,5.3,1.25)) for z,t in zip(p[4:-4],u[4:-4])]
                if not any(np.hypot(*(z-q[k]+w*4))<10.5 and hit(R,A) for z,R in RC): break
            else: e=0      # 9m 下げても当たる時は下げない（大型車はほかの行き先を選ぶ）
            ex[apd[a]]=max(ex[apd[a]],e)
    n=0
    for d,e in ex.items():
        if e<=0: continue
        Ls=[(i,arc(G.L[i]["p"][:,:2])[-1]) for i in G.inL[d]]
        if any(sb.get(i,L)-e<9 for i,L in Ls): continue
        for i,L in Ls: sb[i]=sb.get(i,L)-e
        n+=1
    log("大型車の曲がる分だけ停止線を下げた口",n,"平均",round(float(np.mean([e for e in ex.values() if e>0] or [0])),1),"m")
def stopback(G):
    """信号で止まる位置を、横断歩道の手前にする: 車線の番号 → 車線の頭からの長さ（横断歩道にかからない車線は入れない）"""
    cell=defaultdict(list); sb={}
    for z,(A,B,u,L,w) in enumerate(G.zeb):
        for a in range(int((min(A[0],B[0])-6)//20),int((max(A[0],B[0])+6)//20)+1):
            for b in range(int((min(A[1],B[1])-6)//20),int((max(A[1],B[1])+6)//20)+1): cell[(a,b)].append(z)
    for d,I in G.inL.items():
        if not I or d not in G.apP: continue
        bk={}
        for i in I:
            p=G.L[i]["p"][:,:2]; s=arc(p); L=s[-1]; t=np.arange(max(0,L-20),L+.2,.2); q=np.stack([np.interp(t,s,p[:,k]) for k in(0,1)],1); Z={z for a,b in {tuple(v) for v in (q//20).astype(int)} for z in cell.get((a,b),())}; best=None
            for z in Z:
                A,B,u,Lz,w=G.zeb[z]; m=q-A; x=m@u; y=np.abs(m[:,0]*u[1]-m[:,1]*u[0]); k=np.nonzero((x>-.4)&(x<Lz+.4)&(y<w/2+.1))[0]
                if len(k)==0: continue
                g=q[min(k[0]+8,len(q)-1)]-q[max(0,k[0]-8)]; g=g/(np.hypot(*g)+1e-9)
                if abs(g@u)>.8: continue                                  # 道に沿った横断歩道
                s0,s1=t[k[0]],t[k[-1]]
                if s0<L-s1+6 and L-s1>8: continue                       # 1 つ手前の交差点の、出口側の横断歩道
                if s0<4: continue
                best=s0-1.0 if best is None else min(best,s0-1.0)
            if best is not None: bk[i]=L-best
        if bk:
            m=max(bk.values())
            for i in I:
                L=arc(G.L[i]["p"][:,:2])[-1]; v=bk.get(i,m)
                if L-v>2.5: sb[i]=L-v
    swept(G,sb)
    log("横断歩道の手前で止まる車線",len(sb),"うち 1.5m 以上手前へ",sum(arc(G.L[i]["p"][:,:2])[-1]-v>1.5 for i,v in sb.items())); return sb
def stops(G,M):
    """停止線: 自分の側の車線の幅だけ、車線の終わりに"""
    E=G.E; G.stopl=[]; G.sb=stopback(G)
    def cut(i):
        l=G.L[i]
        if i not in G.sb: return l["p"],l["y"]
        s=arc(l["p"][:,:2]); k=s<G.sb[i]-.05; v=G.sb[i]; f=lambda a:np.interp(v,s,a)
        return np.vstack([l["p"][k],[[f(l["p"][:,c]) for c in range(l["p"].shape[1])]]]),np.r_[np.asarray(l["y"])[k],f(l["y"])]
    for d,I in G.inL.items():
        if not I or d not in G.apP: continue
        e=E[d>>1]; pL=dict(p=cut(I[-1])[0]); pR=dict(p=cut(I[0])[0]); v=headE(pL["p"]); lf=left(v); b=pL["p"][-1]+v*0.35; y=float(np.mean([cut(a)[1][-1] for a in I]))
        # 左端・右端: 路面の続く所まで（車線の中心から 1.7m／中央側は車線の幅の半分まで）
        def ext(o,sg,mx):
            r=0
            while r<mx and asphalt((o+lf*sg*(r+0.2))[None])[0]: r+=0.1
            return r
        # 横断歩道があれば、それと平行に
        for A2,B2,u2,L2,w2 in G.zeb:
            m=(A2+B2)/2-b; 
            if abs(m@v)<9 and abs(u2@v)<0.42:
                x=(b-A2)@u2
                if -3<x<L2+3: u2=u2 if u2@lf>0 else -u2; lf=u2; break
        n_=np.array([-lf[1],lf[0]]); n_=n_ if n_@v>0 else -n_
        hw=1.5 if len(I)==1 else 1.55; xl=ext(b,1,2.4); r0=pR["p"][-1]; r0=b+lf*((r0-b)@lf)
        opp=99.0
        if not e["one"] and (d^1) in G.outL and G.outL[d^1]: opp=abs((G.L[G.outL[d^1][0]]["p"][0]-r0)@lf)/2-0.1
        xr=ext(r0,-1,min(hw,opp)); a=b+lf*(xl-0.15); c=r0-lf*(xr-0.02)
        if np.hypot(*(a-c))<1.2: a=b+lf*1.2; c=r0-lf*1.2
        mid=(a+c)/2; back=0.0
        for A2,B2,u2,L2,w2 in G.zeb:
            if np.abs(A2+B2-2*mid).max()>2*(L2+12): continue
            hit=False
            for q in(a,mid,c):
                m=q-A2; x=m@u2; z=abs(m[0]*u2[1]-m[1]*u2[0]); hit|=-.2<x<L2+.2 and z<w2/2+.5
            if hit and abs(u2@lf)>.7:
                m=mid-A2; z=(m[0]*u2[1]-m[1]*u2[0]); g=(-n_)[0]*u2[1]-(-n_)[1]*u2[0]
                if abs(g)>.3: t=((w2/2+1.0)*np.sign(g)-z)/g; back=max(back,t if 0<t<9 else 0)
        if back: a=a-n_*back; c=c-n_*back; G.backs=getattr(G,"backs",[])+[(d,back)]
        M.quad(a-n_*0.225,c-n_*0.225,c+n_*0.225,a+n_*0.225,"stop",y); G.stopl.append((d,a,c))
AR={ # 進む向き +y、左 +x の矢印の多角形（凸に分けたもの）
 "s":[[(-.08,0),(.08,0),(.08,3.2),(-.08,3.2)],[(-.32,3.2),(.32,3.2),(0,5.0)]],
 "l":[[(-.08,0),(.08,0),(.08,2.6),(-.08,2.9)],[(-.08,2.9),(.08,2.6),(.55,3.25),(.45,3.55)],[(.25,3.9),(.75,2.95),(1.15,4.1)]],
 "r":None}
AR["r"]=[[(-x,y) for x,y in P] for P in AR["l"]]
SL=[[(.0,1.0),(.0,1.35),(.5,2.35),(.58,2.05)],[(.32,2.65),(.72,1.8),(1.05,2.95)]]; SR=[[(-x,y) for x,y in P] for P in SL]
def arrows(G,M):
    """進行方向別の矢印: つなぎ線の実際の向きから"""
    kinds=defaultdict(set); G.arr=[]
    for c in G.Cn:
        if "din" in c: kinds[c["a"]].add(c["k"])
    for d in G.apP:
        e=G.E[d>>1]; I=G.inL[d]
        if e["rank"]<2 or len(I)<2: continue
        for a in I:
            l=G.L[a]; p=l["p"]; s=arc(p); L=s[-1]; k=kinds.get(a,set())
            if not k: continue
            for back in(9.0,34.0):
                if L-back-5<3: continue
                x=at(p,s,np.array([L-back-5,L-back])); o=x[0]; v=unit(x[1]-x[0]); lf=left(v); y=float(np.interp(L-back-2.5,s,l["y"]))
                shp=(AR["s"]+(SL if "l" in k else [])+(SR if "r" in k else [])) if "s" in k else (AR["l"] if "l" in k else [])+(AR["r"] if "r" in k else [])
                for P in shp: M.poly([o+lf*q[0]+v*q[1] for q in P],"arrow",y)
                G.arr.append((a,back,"".join(sorted(k))))
def finish(G,M):
    """高さを付けて (n,3,3) の三角形に。路面の三角形の 1.3cm 上"""
    P=np.array(M.q); n=len(P); X=P.reshape(-1,2); m=hy.ys(X[:,0],X[:,1]); yr=np.repeat(np.array(M.yref,float),3)
    g=~np.isnan(yr)
    if (~g).any():   # 横断歩道など: 近くの車線の高さ
        LP=np.concatenate([l["p"] for l in G.L]+[c["p"] for c in G.Cn]); LY=np.concatenate([l["y"] for l in G.L]+[c["y"] for c in G.Cn]); cell=defaultdict(list)
        for i,(a,b) in enumerate((LP//8).astype(int)): cell[(a,b)].append(i)
        cx=X.reshape(-1,3,2).mean(1)
        for t in np.nonzero(np.isnan(np.array(M.yref,float)))[0]:
            a,b=(cx[t]//8).astype(int); L=[i for u in(-1,0,1) for v in(-1,0,1) for i in cell.get((a+u,b+v),())]
            if L: L=np.array(L); yr[3*t:3*t+3]=LY[L[np.argmin(np.hypot(*(LP[L]-cx[t]).T))]]
    v,dv=hy.near_(m,np.where(np.isnan(yr),0,yr)); y=np.where((dv<1.3)&~np.isnan(yr),v,yr); low=np.nanmin(np.where(np.isnan(m),1e9,m),1); y=np.where(np.isnan(y)&(low<1e8),low,y)
    T=np.stack([X[:,0],y+0.013,X[:,1]],1).reshape(-1,3,3); ok=~np.isnan(T).any((1,2)); y=T[:,:,1]; ok&=(y.max(1)-y.min(1))<0.6
    # 上向きにそろえる
    a=T[:,1]-T[:,0]; b=T[:,2]-T[:,0]; up=a[:,2]*b[:,0]-a[:,0]*b[:,2]; T[up<0]=T[up<0][:,[0,2,1]]
    return T[ok],[k for k,o in zip(M.kind,ok) if o]
if __name__=="__main__":
    G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); phases(G); M=draw(G); T,K=finish(G,M); log("marks",len(T),Counter(K)); np.savez("/home/claude/tl/marks.npz",T=T.astype(np.float32),K=np.array(K)); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb"))
