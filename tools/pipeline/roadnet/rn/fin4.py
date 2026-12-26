"""仕上げ 4: ①細い道・片側 1 車線の道で、車線が自分の道の路面から出ている所を、路面の中へ寄せる（水路をはさんで並ぶ 2 本の道など）
②路面電車の線路に寄りすぎた車線を、線路から離す ③交差点の真ん中に残る短い区間をやめる  python3 fin4.py → g6.pkl・t5.pkl"""
from clean import *
M0=np.memmap("/home/claude/tl/mask0.u8",np.uint8,"r")     # 市の路面の形だけ（すき間を埋めた帯は入れない）
def road_(x,z): b=audit.bits(x,z,M0); return ((b&2)>0)&((b&5)==0)
def gauss(v,s):
    r=int(3*s)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum(); return np.convolve(np.pad(v,r,mode="edge"),k,"valid")
def shift_(G,d):
    """区間 d の上り下り（1 車線ずつ）を、路面の帯の中へ。返り値 [(車線, 新しい点)]"""
    I=[*G.outL.get(d,[]),*G.outL.get(d^1,[])]
    if not I or any(G.L[i]["n"]!=1 for i in I) or len(I)>2: return None
    P=[resample(G.L[i]["p"],1.0)[0] for i in I]; bad=0
    for p in P:
        t=left(tang(p)); o=np.zeros(len(p),bool)
        for w in(-.7,0,.7): o|=~road_(p[:,0]+t[:,0]*w,p[:,1]+t[:,1]*w)
        bad=max(bad,int(o[2:-2].sum()))
    big=G.E[d>>1]['rank']>=2; sg=10.0 if big else 4.0
    if bad<(12 if big else 6): return None
    a=P[0]; n=left(tang(a))
    if len(P)==2:
        b=P[1][::-1]; j=np.hypot(a[:,None,0]-b[None,:,0],a[:,None,1]-b[None,:,1]).argmin(1); of=((b[j]-a)*n).sum(1)       # 向かいの車線の横の位置（左がプラス、ふつうはマイナス）
        if np.median(of)>0 or np.abs(of).max()>9: return None
    else: of=np.full(len(a),0.0)
    mid=of/2; w=np.arange(-9,9.01,.25); X=a[:,None]+n[:,None]*(w[None,:,None]+mid[:,None,None]); R=road_(X[...,0].ravel(),X[...,1].ravel()).reshape(len(a),-1)
    lo=np.full(len(a),np.nan); hi=lo.copy(); pc=None
    for s in range(len(a)):
        r=R[s]; e=np.diff(np.r_[0,r.astype(int),0]); A=np.nonzero(e==1)[0]; B=np.nonzero(e==-1)[0]-1; J=[]
        for x,y in zip(A,B):
            if J and x-J[-1][1]<=3: J[-1][1]=y
            else: J.append([x,y])
        J=[(w[x]-.12,w[y]+.12) for x,y in J if w[y]-w[x]>=2.2]
        if not J: continue
        c=lambda v:max(0,v[0],-v[1])+.05*abs(sum(v)/2)
        lo[s],hi[s]=min(J,key=c)
    ok=np.isfinite(lo)&(np.maximum(lo,-hi)<3.6)
    if ok.mean()<.5: return None
    k=np.arange(len(a)); lo=np.interp(k,k[ok],lo[ok]); hi=np.interp(k,k[ok],hi[ok])
    md=lambda v:np.median(np.lib.stride_tricks.sliding_window_view(np.pad(v,5,mode="edge"),11),1); lo,hi=md(lo),md(hi)
    wd=hi-lo; m=np.minimum(1.05,wd*.28); sep=np.minimum(-of,np.maximum(wd-2*m,2.75 if big else 0)); a_=lo+m+sep/2; b_=hi-m-sep/2; c=np.where(a_>b_,(lo+hi)/2,np.clip(0,a_,b_)); da=(c+sep/2)-(-mid); db=(c-sep/2)-(mid)       # a は左(+)側
    da,db=gauss(da,sg),gauss(db,sg); out=[(I[0],a+n*da[:,None])]
    if len(P)==2: out.append((I[1],None,a+n*(of+db)[:,None]))
    r=[(out[0][0],resample(out[0][1],1.0)[0])]
    if len(P)==2:
        q=P[1][::-1]; j=np.hypot(q[:,None,0]-a[None,:,0],q[:,None,1]-a[None,:,1]).argmin(1); r.append((I[1],resample((q+n[j]*db[j][:,None])[::-1],1.0)[0]))
    off=lambda p:int((~road_(p[:,0],p[:,1])).sum())
    if sum(off(p) for _,p in r)>=sum(off(p) for p in P)-2: return None
    return r,sum(off(p) for p in P),sum(off(p) for _,p in r)
def onroad(G):
    D=[d for d in range(0,2*len(G.E),2) if G.outL.get(d) or G.outL.get(d+1)]; n=0; A=B=0
    for d,r in pmap(shift_,D,G):
        if r is None: continue
        for i,p in r[0]: G.L[i]["p"]=p
        n+=1; A+=r[1]; B+=r[2]
    log("自分の道の路面へ寄せた区間",n,"路面の外 m",A,"→",B)
def drop(G,D):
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
    return ix
def lane_at(G,x,z,h,r=3.0):
    """(x,z) の近くを、向き h（x,z）へ進む車線"""
    b=None
    for i,l in enumerate(G.L):
        p=l["p"]
        if p[:,0].min()>x+9 or p[:,0].max()<x-9 or p[:,1].min()>z+9 or p[:,1].max()<z-9: continue
        q=resample(p,1.0)[0]; k=int(np.hypot(q[:,0]-x,q[:,1]-z).argmin()); d=float(np.hypot(*(q[k]-[x,z]))); t=tang(q)[k]
        if d<r and t@np.array(h)>.8 and (b is None or d<b[0]): b=(d,i)
    return None if b is None else b[1]
def middle(G):
    """国道53号 (606,-634): 右側の車線の行き先が、交差点の真ん中の 3m の区間だけになっていた。となりの車線と並んで直進・右折へ"""
    a0=lane_at(G,663,-634.2,(-1,0),1.6); a1=lane_at(G,663,-631.2,(-1,0),1.6); b0=lane_at(G,631,-632.4,(-1,0),1.4); b1=lane_at(G,631,-629.7,(-1,0),1.4); D_={G.L[c["b"]]["d"] for c in G.Cn if c["a"]==a0}; st=[i for i,l in enumerate(G.L) if l["d"] in D_]
    print("車線",a0,a1,b0,b1,"やめる",st)
    if None in(a0,a1,b0,b1) or len(st)!=1 or arc(G.L[st[0]]["p"])[-1]>6: return
    G.Cn=[c for c in G.Cn if not (c["a"]==a1 and c["b"]==b0)]; t=next(c for c in G.Cn if c["a"]==a1 and c["b"]==b1)
    pa,pb=G.L[a0]["p"],G.L[b0]["p"]; G.Cn.append(dict(t,a=a0,b=b0,p=herm(pa[-1],etan(pa,True),pb[0],etan(pb,False)),y=np.interp(np.linspace(0,1,2),[0,1],[G.L[a0]["y"][-1],G.L[b0]["y"][0]])))
    D={G.L[st[0]]["d"]}; D|={d^1 for d in D if not G.outL.get(d^1)}; drop(G,D); log("交差点の真ん中の区間をやめた",D)
BOX=[(455,650,-40,12)]      # 柳川の西: 線路に寄りすぎている所
def twins(G):
    """同じ交差点へ並んで入る 2 本の道（本線と側道など）。右の道からの左折と、左の道からの右折は、となりの列の前を横切るので、もう一方に同じ曲がりがあればやめる"""
    AP=[]; byA=defaultdict(list)
    for j,c in enumerate(G.Cn): byA[c["a"]].append(j)
    for d,I in G.inL.items():
        if I and G.E[d>>1]["rank"]>=1:
            nd={G.Cn[j]["node"] for i in I for j in byA[i]}
            if nd: p=G.L[I[-1]]["p"]; AP.append((d,I,p[-1],etan(p,True),nd,G.L[I[0]]["p"][-1]))
    cell=defaultdict(list); D=set(); n=0
    for k,a in enumerate(AP): cell[tuple((a[2]//30).astype(int))].append(k)
    for a in AP:
        if a[3] is None: continue
        x,z=(a[2]//30).astype(int)
        for b in [AP[k] for u in(-1,0,1) for v in(-1,0,1) for k in cell.get((x+u,z+v),())]:   # a が左、b が右
            if b[0]==a[0] or b[0]==a[0]^1 or b[3] is None or not (a[4]&b[4]) or a[3]@b[3]<.97 or lay(G.E[a[0]>>1]["tags"])!=lay(G.E[b[0]>>1]["tags"]): continue
            o=b[2]-a[5]; la=a[3][0]*o[1]-a[3][1]*o[0]; al=abs(a[3]@o)
            if not (1.5<la<8 and al<14): continue
            Ka=defaultdict(list); Kb=defaultdict(list)
            for i in a[1]:
                for j in byA[i]: Ka[G.Cn[j]["k"]].append(j)
            for i in b[1]:
                for j in byA[i]: Kb[G.Cn[j]["k"]].append(j)
            for S_,T_ in((Kb["l"],Ka["l"]),(Ka["r"],Kb["r"])):
                if not S_ or not T_: continue
                I_={G.Cn[j]["a"] for j in S_}
                if any(all(j in S_ for j in byA[i]) for i in I_): continue      # それしか行き先の無い車線がある
                D|=set(S_); n+=1
    G.Cn=[c for j,c in enumerate(G.Cn) if j not in D]; log("となりの道の列を横切る曲がりをやめた",n,"線",len(D))
def offtrack(G,need=2.2,des=16.0):
    """同じ向きの線路の中心から need m 未満の車線を離す。となりの車線も少しずつ寄せる（縁石までの間があるだけ）"""
    J=json.load(open(tl.DATA+"/routes.json")); TR=[]
    for k in("higashi","higashi_r","seiki","seiki_r"):
        p=np.array(J[k]["track"],float)[:,[0,2]]
        for bx in BOX:
            m=(p[:,0]>bx[0]-20)&(p[:,0]<bx[1]+20)&(p[:,1]>bx[2]-20)&(p[:,1]<bx[3]+20); ix=np.nonzero(m)[0]
            for g in np.split(ix,np.nonzero(np.diff(ix)>1)[0]+1):
                if len(g)>30: q=resample(p[g],.5)[0]; TR.append((q,tang(q),left(tang(q))))
    el=[("L",i,l) for i,l in enumerate(G.L)]+[("C",j,c) for j,c in enumerate(G.Cn)]; W=[]
    for kd,i,o in el:
        p=o["p"]
        for bx in BOX:
            if ((p[:,0]>bx[0])&(p[:,0]<bx[1])&(p[:,1]>bx[2])&(p[:,1]<bx[3])).any(): W.append((kd,i,resample(p,1.0)[0]))
    ch=0; ox={(kd,i):q.copy() for kd,i,q in W}
    for q,t,n in TR:
        def rel(p):
            h=tang(p); D=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]); k=D.argmin(1); d=((p-q[k])*n[k]).sum(1); c=(h*t[k]).sum(1); return k,d,c,np.abs(((p-q[k])*t[k]).sum(1))
        a=np.zeros(len(q))
        for kd,i,p in W:
            k,d,c,al=rel(p); m=(c>.965)&(d>.2)&(d<need)&(al<.6)
            if m.sum()>=4: np.maximum.at(a,k[m],need-d[m])
        if a.max()<.1: continue
        s=np.arange(len(q))*.5; a=(a[None,:]-np.abs(s[:,None]-s[None,:])/des).max(1); a=gauss(np.maximum(a,0),8.0); print("線路から離す 最大",round(float(a.max()),2),"m",round(float((a>.05).sum()*.5)))
        for w in range(len(W)):
            kd,i,p=W[w]; k,d,c,al=rel(p); f=a[k]*(1-.45*np.clip((d-need)/8.5,0,1))*np.clip((c-.6)/.3,0,1)*((d>-.5)&(d<13)&(al<.6)); 
            if f.max()>.03: W[w]=(kd,i,p+n[k]*f[:,None]); ch+=1
    for kd,i,p in W:
        if np.hypot(*(p-ox[(kd,i)]).T).max()>.03:
            if kd=="L": G.L[i]["p"]=p
            else: G.Cn[i]["p"]=p
    log("線路から離した線",ch)
def dual(G):
    """2 本の右折（左折）車線が、2 車線ある道の同じ 1 本へ入る所は、右の車線は右へ、左の車線は左へ分ける"""
    m=defaultdict(list); n=0
    for j,c in enumerate(G.Cn):
        if c["k"] in "lr" and "dout" in c: m[(G.L[c["a"]]["d"],c["b"],c["k"])].append(j)
    for (d,b,k),J in m.items():
        if len(J)!=2: continue
        J.sort(key=lambda j:G.L[G.Cn[j]["a"]]["k"]); O=G.outL.get(G.L[b]["d"],[]); A=[G.Cn[j]["a"] for j in J]
        if len(O)<2 or A[0]==A[1] or b not in O: continue
        q=O.index(b); t=(b,O[q+1]) if q+1<len(O) else (O[q-1],b)
        if any(c["a"]==a and c["b"]==x for a,x in zip(A,t) for c in G.Cn if c["a"]==a and c["b"]!=b): continue
        for j,x in zip(J,t):
            if G.Cn[j]["b"]!=x:
                p=G.Cn[j]["p"]; w=np.clip(arc(p)/arc(p)[-1],0,1)[:,None]; G.Cn[j]["p"]=p+(G.L[x]["p"][0]-p[-1])*w**2; G.Cn[j]["b"]=x; n+=1
    log("2 本の曲がる車線の行き先を分けた",n)
def intr(G,lim=1.8):
    """停止線で待つ車の列の中（車線の終わりから 2m より手前）を通る、交差点の線 → {線: {車線: いちばん奥 m}}"""
    from chl import scan
    z=lambda p:np.c_[p[:,0],np.zeros(len(p)),p[:,1]]; L=[dict(p=z(l["p"])) for l in G.L]; C=[dict(p=z(c["p"]),a=c["a"],b=c["b"],k=c["k"]) for c in G.Cn]; R=scan(L,C,lim,.5); la=[lay(G.E[l["d"]>>1]["tags"]) for l in G.L]; D=defaultdict(dict)
    for r in R:
        j,i=int(r[0]),int(r[1]); c=G.Cn[j]
        if la[i]!=la[c["a"]] or la[i]!=la[c["b"]] or G.E[G.L[i]["d"]>>1]["rank"]<2 or r[3]<2 or r[3]>14 or G.L[i]["d"]==G.L[c["a"]]["d"]: continue
        D[j][i]=max(D[j].get(i,0),float(r[3]))
    return D
def clearwait(G):
    """待つ車の列の中を通る線を、列の前（停止線の先）を回る道筋に引き直す"""
    D=intr(G); n=0
    for j,I in D.items():
        c=G.Cn[j]; p=c["p"]; W_=[resample(G.L[i]["p"],.5)[0][:-3][-40:] for i in I]; O=np.concatenate(W_); lo=np.minimum(p.min(0),O.min(0))-8; hi=np.maximum(p.max(0),O.max(0))+8; x0,z0=lo; W,H=[int(v)+1 for v in (hi-lo)*2]
        if W*H>400000: continue
        R=grids(x0,z0,W,H); X,Z=np.meshgrid(x0+(np.arange(W)+.5)*.5,z0+(np.arange(H)+.5)*.5); near_=np.full(X.shape,99.)
        for o in O: near_=np.minimum(near_,np.hypot(X-o[0],Z-o[1]))
        block=near_<2.1; cost=np.where(R[0],1.2,np.where(R[1],60.0,9.0)); cost=np.where(block,40.0,cost).astype(np.float32); q=resample(p,.5)[0]; t=tang(q); a=min(3.0,arc(p)[-1]/5); s_=q[0]+t[0]*a; e_=q[-1]-t[-1]*a
        ix=lambda v:int(np.clip((v[1]-z0)*2,0,H-1))*W+int(np.clip((v[0]-x0)*2,0,W-1)); out=(ctypes.c_int*20000)(); k=RT.route(np.ascontiguousarray(cost).ctypes.data_as(ctypes.POINTER(ctypes.c_float)),W,H,ix(s_),ix(e_),out,20000)
        if k<2: continue
        g=np.array(out[:k])[::-1]; g=np.c_[(g%W+.5)*.5+x0,(g//W+.5)*.5+z0]; g=resample(np.vstack([q[0],s_,g[1:-1],e_,q[-1]]),.5)[0]
        hit=lambda v:float((np.hypot(v[:,None,0]-O[None,:,0],v[:,None,1]-O[None,:,1]).min(1)<1.85).sum())*.5
        def sc(v): v=resample(v,.5)[0]; o,b=badlen(v,R,x0,z0); return hit(v)*6+o+b*4+bend(v)*5+arc(v)[-1]*.05
        w=np.minimum(np.arange(len(g)),np.arange(len(g))[::-1])*.5; w=np.clip((w-.4)/2.0,0,1)[:,None]; best=(sc(p),None); v=g.copy()
        for it in range(1,1201):
            m=v.copy(); m[1:-1]=(v[:-2]+v[2:])/2; v=v+(m-v)*w
            if it in(20,50,110,220,400,700,1200) and sc(v)<best[0]: best=(sc(v),v.copy())
        print("  列の中の線",j,c["k"],{i:round(e,1) for i,e in I.items()},[round(float(x)) for x in p[len(p)//2]],round(hit(resample(p,.5)[0]),1),"→",None if best[1] is None else round(hit(best[1]),1))
        if best[1] is not None: G.Cn[j]["p"]=best[1]; n+=1
    log("待つ列の中を通る線を引き直した",n,"/",len(D))
def endfix(G,js=None):
    """線の両端を車線の端にぴったり合わせる（ずれは 6m で消す）"""
    for c in G.Cn:
        p=c["p"]; A=G.L[c["a"]]["p"][-1]; B=G.L[c["b"]]["p"][0]; da,db=A-p[0],B-p[-1]
        if max(np.hypot(*da),np.hypot(*db))<.02: continue
        q=resample(p,.5)[0]; s=arc(q); L=s[-1]; r=min(8.0,max(L*.5,.5)); f=lambda x:np.clip(1-x/r,0,1)[:,None]; g=lambda t:t*t*(3-2*t); c["p"]=q+(A-q[0])*g(f(s))+(B-q[-1])*g(f(L-s))
if __name__=="__main__":
    G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); chk_(G,"はじめ"); middle(G); log('a'); twins(G); offtrack(G); log('b'); onroad(G); dual(G); endfix(G); syncLY(G); joints(G,"a"); uncross(G); keepin(G); joints(G,"b"); uncross(G); keepin(G); joints(G,"c"); clearwait(G); heights(G); chk_(G,"終わり")
    pickle.dump(G,open("/home/claude/tl/g7.pkl","wb"),4); pickle.dump(as_T(G),open("/home/claude/tl/t7.pkl","wb")); log("saved4")
