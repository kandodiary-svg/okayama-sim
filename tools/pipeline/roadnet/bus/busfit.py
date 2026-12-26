"""バス運転の線（data/bus.json, data/bus_routes.json）を新しい車線の上に引き直す。
python3 busfit.py ROADDATA BUSDATA OUT   ROADDATA: 新しい traffic.json のあるフォルダ / BUSDATA: 元の bus*.json のフォルダ"""
import sys,json,os,subprocess,math,numpy as np
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")); import ln
D,B,O=sys.argv[1:4]; T=ln.load(D); L,C=T["lanes"],T["conns"]; W="/tmp/busfit"; os.makedirs(W,exist_ok=True)
# 細い 1 方向の道・本線でない所も含めて、そのまま渡す
json.dump(dict(lanes=[[l["c"],l["v"],l["n"],l["k"],l["fr"],l["to"],l["sig"],np.round(l["p"],2).ravel().tolist()] for l in L],conns=[[c["a"],c["b"],c["k"],np.round(c["p"],2).ravel().tolist()] for c in C]),open(W+"/lanes.json","w"))
b1=json.load(open(B+"/bus.json")); b2=json.load(open(B+"/bus_routes.json")); RR=[b1]+b2["routes"]
def tidy(N):
    """通り道の仕上げ: 1m おきにそろえ、急な横とび（車線の移りおくれ）は手前 35m でゆっくり移り、角は丸める"""
    k=np.r_[True,np.hypot(np.diff(N[:,0]),np.diff(N[:,2]))>.02]; N=N[k]; S=arcs(N); u=np.linspace(0,S[-1],int(S[-1])+1); P=np.stack([np.interp(u,S,N[:,q]) for q in range(3)],1); n=len(P)
    for _ in range(12):                       # 折り返し（行き過ぎて戻る所。25m まで）: 行きと帰りが 2.6m より近い間を切り取る
        n=len(P); a=P[4:-4]-P[:-8]; b=P[8:]-P[4:-4]; co=(a[:,0]*b[:,0]+a[:,2]*b[:,2])/(np.hypot(a[:,0],a[:,2])*np.hypot(b[:,0],b[:,2])+1e-9); i=int(np.argmin(co))+4
        if co[i-4]>-.5: break
        best=None
        for ka in range(1,26):
            for kb in range(max(1,ka-6),ka+7):
                if i-ka<1 or i+kb>n-2: continue
                if math.hypot(P[i-ka,0]-P[i+kb,0],P[i-ka,2]-P[i+kb,2])<2.6: best=(ka,kb)
        if best is None: break
        ka,kb=best; print("  折り返しを切った",[round(float(v),1) for v in P[i,[0,2]]],best); P=np.vstack([P[:i-ka+1],P[i+kb:]]); S=arcs(P); u=np.linspace(0,S[-1],int(S[-1])+1); P=np.stack([np.interp(u,S,P[:,q]) for q in range(3)],1)
    n=len(P)
    for _ in range(40):                       # 横とび
        hit=False
        for i in range(12,n-14):
            a=P[i-4]-P[i-9]; b=P[i+12]-P[i+7]; ha=a[[0,2]]/(np.hypot(a[0],a[2])+1e-9); hb=b[[0,2]]/(np.hypot(b[0],b[2])+1e-9)
            if ha@hb<.93: continue
            d=P[i+7]-P[i-4]; al=d[[0,2]]@ha; la=d[0]*ha[1]-d[2]*ha[0]
            if abs(la)<1.6 or abs(la)>8 or al>9.2: continue
            j=max(1,i-42); m=i-3-j
            if m<12: continue
            t=np.arange(m+1)/m; w=t*t*(3-2*t); g=np.gradient(P[j:i-2,[0,2]],axis=0); g/=np.hypot(*g.T)[:,None]+1e-9; Q=P[j:i-2].copy(); Q[:,0]+=g[:,1]*w*la; Q[:,2]-=g[:,0]*w*la; P=np.vstack([P[:j],Q,P[i+7:]]); S=arcs(P); u=np.linspace(0,S[-1],int(S[-1])+1); P=np.stack([np.interp(u,S,P[:,q]) for q in range(3)],1); n=len(P); hit=True; break
        if not hit: break
    for _ in range(60):                       # 角（5m の間に 40° を超える所）
        a=P[3:-3]-P[:-6]; b=P[6:]-P[3:-3]; an=np.degrees(np.abs((np.arctan2(a[:,2],a[:,0])-np.arctan2(b[:,2],b[:,0])+np.pi)%(2*np.pi)-np.pi)); bad=np.zeros(n,bool); bad[3:-3]=an>26
        if not bad.any(): break
        m=np.convolve(bad,np.ones(13),"same")>0; m[:2]=m[-2:]=False; q=P.copy(); q[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4; P[m]=q[m]
    return P

def arcs(P): return np.r_[0,np.cumsum(np.hypot(np.diff(P[:,0]),np.diff(P[:,2])))]
def at(P,S,s): return np.stack([np.interp(s,S,P[:,k]) for k in range(3)],-1)
pat=[]
for i,r in enumerate(RR):
    P=np.array(r["path"],float); S=arcs(P); q=at(P,S,np.arange(0,S[-1]+3,6.0)); pat.append(dict(op="x",ids=[f"r{i}a",f"r{i}b"],names=["a","b"],xz=[q[0][[0,2]].tolist(),q[-1][[0,2]].tolist()],pre=[],cut=[0,0],pts=q[:,[0,2]].round(2).tolist(),trips=[]))
json.dump(pat,open(W+"/pat.json","w")); m=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"match.mjs")).read(); open(W+"/match.mjs","w").write(m)
r=subprocess.run(["node",W+"/match.mjs",W],capture_output=True,text=True); print(r.stdout[-300:],r.stderr[-800:]); M=json.load(open(W+"/match.json")); SY=json.load(open(W+"/syn.json"))
CP=[c["p"] for c in C]
for a,b,_,p in SY: q=np.array(p).reshape(-1,3); q[:,1]=np.linspace(L[a]["p"][-1][1],L[b]["p"][0][1],len(q)); CP.append(q)
st={}
for i,(r,ml) in enumerate(zip(RR,M)):
    P0=np.array(r["path"],float); S0=arcs(P0); parts=ml[0]["parts"] if ml else []; seg=[]; prev=None
    # 部品 → 点の列（車線変更は 30m かけて移る）
    for t in parts:
        if t[0]=="F": seg.append(["F",np.array(t[1],float) if len(t[1]) else None,None,None,None]); continue
        p=L[t[1]]["p"] if t[0]=="L" else CP[t[1]]; S=arcs(p); a,b=(t[2],t[3]) if t[0]=="L" else (0,S[-1]); seg.append([t[0],p,max(0,a),min(S[-1],b),t[1]])
    out=[]; sig=[]; olds=0.0
    def add(q):
        for x in q:
            if not out or math.hypot(out[-1][0]-x[0],out[-1][2]-x[2])>0.05: out.append(np.array(x,float))
    k=0; nF=0.0
    for k,g in enumerate(seg):
        if g[0]=="F":   # 車線の無い所: 元の線のその部分をそのまま
            pr=seg[k-1] if k else None; nx=seg[k+1] if k+1<len(seg) else None
            s0=0.0 if pr is None else None; 
            def proj(x,z,lo): D_=np.hypot(P0[:,0]-x,P0[:,2]-z)+np.where(S0<lo-5,1e3,0); return S0[int(np.argmin(D_))]
            sa=0.0 if k==0 else proj(out[-1][0],out[-1][2],olds); 
            if nx is None: sb=S0[-1]
            else: e=at(nx[1],arcs(nx[1]),np.array([nx[2]]))[0]; sb=proj(e[0],e[2],sa)
            if sb-sa>1: q=at(P0,S0,np.arange(sa+(4 if k else 0),sb-(4 if nx is not None else 0)+.01,2.0)); add(q); nF+=sb-sa; olds=sb
            continue
        _,p,a,b,idx=g; S=arcs(p); nx=seg[k+1] if k+1<len(seg) else None; pv=seg[k-1] if k else None
        if pv is not None and pv[0]=="L" and g[0]=="L":   # となりの車線へ
            A=np.array(out[-1]); 
            # いま居る点を p の上へ下ろし、そこから長さ Lc 先でつなぐ
            j=int(np.argmin(np.hypot(p[:,0]-A[0],p[:,2]-A[2]))); s_=S[j]; dn=math.hypot(p[j,0]-A[0],p[j,2]-A[2]); Lc=min(34.0,max(12.0,dn*9)); s1=min(S[-1]-0.5,s_+Lc); s1=max(s1,s_+4)
            # 元の車線の上を続けたとして、少しずつ移る
            po=pv[1]; So=arcs(po); jo=So[int(np.argmin(np.hypot(po[:,0]-A[0],po[:,2]-A[2])))]
            f=np.linspace(0,1,12)[1:]; w=f*f*f*(10-15*f+6*f*f); qa=at(po,So,np.minimum(So[-1],jo+f*(s1-s_))); qb=at(p,S,s_+f*(s1-s_)); add(qa*(1-w)[:,None]+qb*w[:,None]); a=max(a if b>s1 else s1,s1)
            if nx is not None and nx[0]=="C": b=S[-1]
            if b<=a: 
                g[3]=s1
                if L[idx]["sig"] and nx is not None and nx[0]=="C": sig.append((idx,))
                continue
        if nx is not None and nx[0]=="C": b=S[-1]
        if pv is not None and pv[0]=="C": a=0.0
        s=np.r_[a,S[(S>a+.3)&(S<b-.3)],b]; add(at(p,S,s))
        if g[0]=="L" and L[idx]["sig"] and L[idx]["sig"]["s"]<=b+0.6 and L[idx]["sig"]["s"]>=a-1: sig.append((idx,))
    N=tidy(np.array(out)); SN=arcs(N)
    if len(N)<10: print("だめ",r.get("key","bus")); continue
    # 停留所: 元の線の上の位置を、新しい線へ順に下ろす
    lo=0.0; mv=[]
    for q in r["stops"]:
        o=at(P0,S0,np.array([q["arc"]]))[0]; sN=np.arange(lo,SN[-1]+.5,0.5); X=at(N,SN,sN); d=np.hypot(X[:,0]-o[0],X[:,2]-o[2])+np.maximum(0,sN-lo-1500)*.01; j=int(np.argmin(d)); q["arc"]=round(float(min(sN[j],SN[-1])),1); lo=sN[j]; mv.append(float(d[j]))
    ns=[]; lo=0.0
    for (idx,) in sig:
        l=L[idx]; e=at(l["p"],arcs(l["p"]),np.array([l["sig"]["s"]]))[0]; k_=SN>=lo; d=np.where(k_,np.hypot(N[:,0]-e[0],N[:,2]-e[2]),1e9); j=int(np.argmin(d)); 
        a_=max(0,j-1); s_=float(SN[j]); 
        sN=np.arange(max(lo,s_-15),min(SN[-1],s_+15),0.25); X=at(N,SN,sN); s_=float(sN[int(np.argmin(np.hypot(X[:,0]-e[0],X[:,2]-e[2])))]); 
        if ns and s_-ns[-1]["s"]<6: continue
        q=dict(s=round(s_,1),g=l["sig"]["g"],ph=l["sig"]["ph"])
        if "ar" in l["sig"] : q["ar"]=l["sig"]["ar"]
        else:                                  # 停止線の手前で右折車線へ移っている時は、その車線の矢印
            e0,e1,e2=at(N,SN,np.array([s_-8,s_,min(s_+35,SN[-1])])); u,v=e1-e0,e2-e1
            if u[0]*v[2]-u[2]*v[0]>.3*math.hypot(u[0],u[2])*math.hypot(v[0],v[2]):
                for m in L:
                    if m["sig"] and m["sig"]["g"]==q["g"] and "ar" in m["sig"] and np.hypot(m["p"][-1][0]-e1[0],m["p"][-1][2]-e1[2])<1.6: q["ar"]=m["sig"]["ar"]
        ns.append(q); lo=s_+1
    dv=np.array([np.hypot(P0[:,0]-x[0],P0[:,2]-x[2]).min() for x in at(N,SN,np.arange(0,SN[-1],10.0))]); h=np.arctan2(np.diff(N[:,2]),np.diff(N[:,0])); dh=np.abs((np.diff(h)+np.pi)%(2*np.pi)-np.pi)
    print(r.get("key","bus"),"長さ",round(S0[-1]),"→",round(SN[-1]),"車線の外",round(nF),"元の線から 最大",round(float(dv.max()),1),"停留所のずれ",round(max(mv),1),"信号",len(r["signals"]),"→",len(ns),"折れ>30°",int((dh>.52).sum()),"逆順",sum(b["arc"]<=a["arc"] for a,b in zip(r["stops"],r["stops"][1:])))
    r["path"]=[[round(float(v),2) for v in x] for x in N]; r["signals"]=ns
    if "synth" in r: r["synth"]=[]
json.dump(b1,open(O+"/bus.json","w"),ensure_ascii=False,separators=(",",":")); json.dump(b2,open(O+"/bus_routes.json","w"),ensure_ascii=False,separators=(",",":"))
