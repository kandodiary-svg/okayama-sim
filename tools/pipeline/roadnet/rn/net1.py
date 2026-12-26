"""段 1: OSM の道の網 → 区間（edge）・交差点のまとまり（cluster）・通り（chain）・路面の幅"""
import sys,os,math,json,ctypes,pickle,time
import numpy as np
from collections import defaultdict,Counter
sys.path.insert(0,"/home/claude/tl"); sys.path.insert(0,"/home/claude/tl/rn")
import osmx,tl
T0=time.time()
def log(*a): print(f"[{time.time()-T0:6.1f}]",*a,flush=True)
H=ctypes.CDLL("/home/claude/tl/rn/h.so"); dp=ctypes.POINTER(ctypes.c_double)
MASK=np.memmap("/home/claude/tl/mask.u8",np.uint8,"r"); H.setmask(MASK.ctypes.data_as(ctypes.c_void_p))
def _tram():
    f="/home/claude/tl/tram.u8"
    if not os.path.exists(f):
        r=json.load(open(tl.DATA+"/routes.json")); g=np.zeros(22720*18256,bool); P=[]
        for k in("higashi","seiki","higashi_r","seiki_r"): P.append(np.array(r[k]["track"])[:,[0,2]])
        for k,v in r["turn"].items():
            for q in("pull","back"):
                if v.get(q): P.append(np.array(v[q])[:,[0,2]])
        for p in P:
            s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; t=np.arange(0,s[-1],0.4); x=np.interp(t,s,p[:,0]); z=np.interp(t,s,p[:,1])
            for a in np.arange(-2.4,2.41,0.4):
                for b in np.arange(-2.4,2.41,0.4):
                    if a*a+b*b>5.9: continue
                    i=((x+a+4048)//0.5).astype(int); j=((z+b+4692)//0.5).astype(int); g[j*22720+i]=True
        np.packbits(g,bitorder="little").tofile(f)
    return np.fromfile(f,np.uint8)
TRAMM=_tram(); H.settram(TRAMM.ctypes.data_as(ctypes.c_void_p))
H.scan.argtypes=[ctypes.c_int,dp,dp,ctypes.c_double,ctypes.c_double,ctypes.c_double,dp]
H.smooth.argtypes=[ctypes.c_int,dp,ctypes.c_double,ctypes.c_double,ctypes.c_int,dp]
H.isroads.argtypes=[ctypes.c_int,dp,dp,ctypes.c_void_p]
C=lambda a:a.ctypes.data_as(dp)
def scan(p,nr,maxd=26.0,gap=0.6,snap=4.0):
    p=np.ascontiguousarray(p,np.float64); nr=np.ascontiguousarray(nr,np.float64); o=np.empty((len(p),2)); H.scan(len(p),C(p),C(nr),maxd,gap,snap,C(o)); return o
def isroad(p):
    p=np.asarray(p,np.float64); x=np.ascontiguousarray(p[:,0]); z=np.ascontiguousarray(p[:,1]); o=np.empty(len(p),np.uint8); H.isroads(len(p),C(x),C(z),o.ctypes.data_as(ctypes.c_void_p)); return o.astype(bool)
def smooth(t,w,l3,l2=0.0):
    """t: (n,m) を列ごとになめらかに"""
    n,m=t.shape
    if n<5: return t.copy()
    b=np.ascontiguousarray(t.T.copy(),np.float64); w=np.ascontiguousarray(w,np.float64); r=H.smooth(n,C(w),l3,l2,m,C(b)); assert r==0,(r,n); return b.reshape(m,n).T
def arc(p): return np.r_[0.0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
def resample(p,step):
    s=arc(p); n=max(2,int(math.ceil(s[-1]/step))+1); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,0]),np.interp(t,s,p[:,1])],1),t
def at(p,s,t): return np.stack([np.interp(t,s,p[:,0]),np.interp(t,s,p[:,1])],-1)
def tang(p):
    g=np.gradient(p,axis=0); return g/(np.linalg.norm(g,axis=1)[:,None]+1e-12)
left=lambda t: np.stack([t[...,1],-t[...,0]],-1)   # x 東 z 南: 進む向きの左
RANK={"trunk":5,"primary":4,"secondary":3,"tertiary":2,"unclassified":1,"residential":0}
B=json.load(open(tl.R+"/tools/pipeline/bounds.json"))
def build():
    W,N=osmx.load(); OLD=tl.load(); oldkey=Counter((l["fr"],l["to"]) for l in OLD["lanes"])
    ways=[]; st=Counter()
    for w in W:
        t=w["tags"]; h=t.get("highway",""); c=h.replace("_link","")
        if c not in RANK or t.get("area")=="yes" or t.get("access") in("no","private"): continue
        if any(t.get(k) in("no","private") for k in("motor_vehicle","vehicle","motorcar")): st["motor no"]+=1; continue
        busonly = t.get("psv")=="designated" or t.get("bus")=="designated"
        if busonly: st["bus only"]+=1
        ways.append(dict(w,rank=RANK[c],link=h.endswith("_link"),bus=busonly))
    cnt=Counter(q for w in ways for q in w["nodes"]); nxy={q:p for w in ways for q,p in zip(w["nodes"],w["xy"])}
    sigN={n["id"] for n in N if n["tags"].get("highway")=="traffic_signals" or n["tags"].get("crossing")=="traffic_signals"}
    # 交差点でない所の信号（押しボタンの横断歩道など）で区間を切る
    deg=Counter()
    for w in ways:
        for j,q in enumerate(w["nodes"]): deg[q]+=1 if j in(0,len(w["nodes"])-1) else 2
    jn=np.array([nxy[q] for q in deg if deg[q]>=3]); mid=set()
    for w in ways:
        if w["rank"]<1 or w["link"]: continue
        for q in w["nodes"][1:-1] if len(w["nodes"])>2 else []:
            if q in sigN and deg[q]==2 and np.hypot(*(jn-np.array(nxy[q])).T).min()>24: mid.add(q)
    log("mid-block signals",len(mid)); E=[]
    for w in ways:
        ns=w["nodes"]; xy=w["xy"]; t=w["tags"]; ow=t.get("oneway"); rb=t.get("junction") in("roundabout","circular")
        if ow=="-1": ns=ns[::-1]; xy=xy[::-1]
        one=ow in("yes","true","1","-1") or rb
        cut0=[0]+[i for i in range(1,len(ns)-1) if cnt[ns[i]]>=2]+[len(ns)-1]; cut=sorted(set(cut0)|{i for i in range(1,len(ns)-1) if ns[i] in mid})
        for a,b in zip(cut,cut[1:]):
            ka,kb=max(q for q in cut0 if q<=a),min(q for q in cut0 if q>=b)
            p=xy[a:b+1]
            if not all(B["x0"]+5<x<B["x1"]-5 and B["z0"]+5<z<B["z1"]-5 for x,z in p): continue
            L=arc(p)[-1]
            if L<0.3: continue
            k=(str(ns[ka]),str(ns[kb])); had=oldkey[k]+oldkey[k[::-1]]
            if t.get("tunnel") not in(None,"no","building_passage") and not had: st["tunnel"]+=1; continue
            E.append(dict(n0=ns[a],n1=ns[b],k0=k[0],k1=k[1],xy=p,L=L,rank=w["rank"],link=w["link"],one=one,tags=t,nodes=ns[a:b+1],bus=w["bus"],had=had,way=w["id"],bridge=t.get("bridge") not in(None,"no"),layer=t.get("layer","0")))
    log("edges",len(E),dict(st)); return E,nxy,(sigN,mid),N,W,OLD
def halfw(E):
    """区間ごとの車道の幅（全体）と、OSM の線からの左右の端（中央値）"""
    for e in E:
        p,s=resample(e["xy"],2.0); tg=tang(p); nr=left(tg); L=s[-1]; m=min(8.0,L*0.3); k=(s>=m)&(s<=L-m)
        if not k.any(): k[len(k)//2]=True
        o=scan(p[k],nr[k]); ok=~np.isnan(o[:,0]); e["on"]=float(ok.mean())
        if ok.any(): r,l=np.percentile(o[ok,0],60),np.percentile(o[ok,1],40)
        else: r,l=-2.0,2.0
        e["r"],e["l"]=float(r),float(l); e["w"]=float(max(2.0,l-r))
def lanesnum(t,k):
    try: return max(1,int(float(str(t.get(k,"")).split(";")[0])))
    except Exception: return None
if __name__=="__main__":
    E,nxy,sigN,N,W,OLD=build(); halfw(E); log("width")
    for r in range(6):
        w=[e["w"] for e in E if e["rank"]==r]; print(r,len(w),np.round(np.percentile(w,[5,25,50,75,95]),1), "on<.7:",sum(e["on"]<.7 for e in E if e["rank"]==r),"no old",sum(not e["had"] for e in E if e["rank"]==r), "on<.7&no old",sum(e["on"]<.7 and not e["had"] for e in E if e["rank"]==r))
    pickle.dump((E,nxy,sigN,N),open("/home/claude/tl/n1.pkl","wb"))
