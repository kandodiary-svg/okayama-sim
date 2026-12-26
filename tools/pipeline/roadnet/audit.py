"""街全体の車線と白線の点検: python3 audit.py old|<pkl> [paint raster] → 種類ごとの数と場所の一覧"""
import sys,pickle,json,ctypes,math,time
import numpy as np
from collections import Counter,defaultdict
import tl
sys.path.insert(0,"/home/claude/tl/rn")
NX,NZ=45440,36512
import os
MASK=np.memmap(os.environ.get("MASK","/home/claude/tl/mask.u8"),np.uint8,"r"); TR=np.fromfile("/home/claude/tl/tram.u8",np.uint8)
A=ctypes.CDLL("/home/claude/tl/rn/a.so"); dp=ctypes.POINTER(ctypes.c_double); ip=ctypes.POINTER(ctypes.c_int); C=lambda a:a.ctypes.data_as(dp); I=lambda a:a.ctypes.data_as(ip)
A.near_.argtypes=[ctypes.c_int]+[dp]*5+[ip,ctypes.c_double,dp,ip,dp,ip]
def bits(x,z,M=MASK):
    i=np.floor((x+4048)/.25).astype(int); j=np.floor((z+4692)/.25).astype(int); ok=(i>=0)&(j>=0)&(i<NX)&(j<NZ); r=np.zeros(len(x),np.uint8); r[ok]=M[j[ok]*NX+i[ok]]; return r
def tram(x,z):
    i=np.floor((x+4048)/.5).astype(int); j=np.floor((z+4692)/.5).astype(int); ok=(i>=0)&(j>=0)&(i<NX//2)&(j<NZ//2); r=np.zeros(len(x),bool); q=j[ok]*(NX//2)+i[ok]; r[ok]=(TR[q>>3]>>(q&7))&1; return r
def samp(L,step=2.0):
    """全部の線を step 間隔で: x,z,y,hx,hz,s,id,len"""
    X=[];Id=[];S=[];Hd=[];Ln=[]
    for i,e in enumerate(L):
        p=e["p"]; d=np.hypot(*np.diff(p[:,[0,2]],axis=0).T); s=np.r_[0,np.cumsum(d)]; T=s[-1]
        n=max(2,int(T/step)+1); q=np.linspace(0,T,n); 
        if T<1e-6: q=np.zeros(2)
        x=np.stack([np.interp(q,s,p[:,k]) for k in range(3)],1); g=np.gradient(x[:,[0,2]],axis=0); g/=np.hypot(*g.T)[:,None]+1e-9
        X.append(x);Id.append(np.full(n,i,np.int32));S.append(q);Hd.append(g);Ln.append(np.full(n,T))
    X=np.concatenate(X);Hd=np.concatenate(Hd); return dict(x=X[:,0].copy(),y=X[:,1].copy(),z=X[:,2].copy(),hx=Hd[:,0].copy(),hz=Hd[:,1].copy(),id=np.concatenate(Id),s=np.concatenate(S),L=np.concatenate(Ln))
def runs(bad,idv,minn):
    """同じ線の上で bad が minn 点以上続く所: [(始め, 終わり)]"""
    r=[]; k=np.nonzero(bad)[0]
    if len(k)==0: return r
    br=np.nonzero((np.diff(k)>1)|(idv[k[1:]]!=idv[k[:-1]]))[0]; st=np.r_[k[0],k[br+1]]; en=np.r_[k[br],k[-1]]
    return [(a,b) for a,b in zip(st,en) if b-a+1>=minn]
def audit(T,paint=None,sig=None):
    LN,CN=T["lanes"],T["conns"]; R={}; P={}
    def put(k,n,pl): R[k]=n; P[k]=pl
    big=np.array([l["c"] in("t","p","s") for l in LN]); s=samp(LN); B=big[s["id"]]; b=bits(s["x"],s["z"]); xy=lambda a:(round(float(s["x"][a]),1),round(float(s["z"][a]),1),int(s["id"][a]))
    tot=np.bincount(s["id"],minlength=len(LN))
    # 1 車道の外を走る（車体の左右 0.85m が路面でない所が 6m 以上続く）
    off=np.zeros(len(b),bool); isl=np.zeros(len(b),bool)
    for w in(-.85,.85):
        q=bits(s["x"]+s["hz"]*w,s["z"]-s["hx"]*w); off|=~(((q&2)>0)&((q&5)==0)); isl|=(q&5)>0
    for nm,m in(("大通り",B),("細い道",~B)):
        r=runs(isl&m,s["id"],3); put("歩道・中央の島に車体がかかる "+nm,len(r),[xy(a) for a,_ in r])
        r=runs(off&~isl&m,s["id"],3); put("路面の無い所を走る "+nm,len(r),[xy(a) for a,_ in r])
    # 2 軌道の帯に車体がかかる（10m 以上）
    t=np.zeros(len(b),bool)
    for w in(0,): t|=tram(s["x"]+s["hz"]*w,s["z"]-s["hx"]*w)
    r=runs(t&B,s["id"],5); put("車線が軌道にかかる（10m 以上）",len(r),[xy(a) for a,_ in r])
    # 3 対向車線・となりの車線との近さ
    n=len(b); op=np.empty(n);oi=np.empty(n,np.int32);sm=np.empty(n);si=np.empty(n,np.int32); A.near_(n,C(s["x"]),C(s["z"]),C(s["y"]),C(s["hx"]),C(s["hz"]),I(s["id"]),4.0,C(op),I(oi),C(sm),I(si))
    link=set((c["a"],c["b"]) for c in CN); lk=np.array([si[i]>=0 and ((s["id"][i],si[i]) in link or (si[i],s["id"][i]) in link) for i in range(n)])
    for nm,m,g in(("大通り",B,2.2),("細い道",~B,1.7)):
        r=runs((op<g)&m,s["id"],3); put(f"対向の車と車体が重なる（{g}m 未満） "+nm,len(r),[xy(a) for a,_ in r])
        r=runs((sm<(2.2 if m is B else 1.7))&m&~lk,s["id"],3); put("同じ向きの車線が重なる "+nm,len(r),[xy(a) for a,_ in r])
    # 4 急な曲がり・ふらつき: 速度に対して無理な曲がり（大通り、横加速度 3m/s² 超）、折れ（2m で 15° 超）
    da=np.zeros(n); h=np.arctan2(s["hz"],s["hx"]); d=(np.diff(h)+np.pi)%(2*np.pi)-np.pi; same=np.diff(s["id"])==0; da[:-1]=np.where(same,np.abs(d),0); sg=np.zeros(n); sg[:-1]=np.where(same,d,0)
    ds=np.ones(n)*2.0; ds[:-1]=np.where(same,np.maximum(np.diff(s["s"]),0.3),2.0)
    v=np.array([l.get("v") or 40 for l in LN])[s["id"]]/3.6; lat=v*v*da/ds
    r=runs((lat>3.0)&B,s["id"],1); put("大通りの急な折れ（制限速度で曲がれない）",len(r),[xy(a) for a,_ in r])
    r=runs((da>math.radians(20))&~B,s["id"],1); put("細い道の急な折れ（1 か所で 20°超）",len(r),[xy(a) for a,_ in r])
    # ふらつき: 40m の弦から左右へ振れて戻る（S 字。向きの変化の和は小さいのに、絶対値の和が 12° 超）
    cs=np.cumsum(sg); ca=np.cumsum(np.abs(sg)); w=10; k=np.arange(n-2*w); ok=(s["id"][k]==s["id"][k+2*w]); net=np.abs(cs[k+2*w]-cs[k]); ab=ca[k+2*w]-ca[k]
    z=np.zeros(n,bool); z[k]=ok&(ab>math.radians(12))&(net<ab*0.35); r=runs(z&B,s["id"],1); put("大通りの車線のふらつき（40m で左右へ 12°超）",len(r),[xy(a+w) for a,_ in r])
    # 5 つながり
    out=Counter(c["a"] for c in CN); inn=Counter(c["b"] for c in CN); ends=np.array([l["p"][-1][[0,2]] for l in LN]); st=np.array([l["p"][0][[0,2]] for l in LN])
    bb=tl_bounds(); edge=lambda p:p[0]<bb["x0"]+45 or p[0]>bb["x1"]-45 or p[1]<bb["z0"]+45 or p[1]>bb["z1"]-45
    # 行き止まり: 反対向きの車線がその場で始まり、近く（25m）にほかの車線の始まりが無いときは本当の行き止まり
    cell=defaultdict(list)
    for i,p in enumerate(st): cell[(int(p[0]//25),int(p[1]//25))].append(i)
    def dead(i):
        e=ends[i]; key=(LN[i].get("to"),LN[i].get("fr"))
        for a in(-1,0,1):
            for c in(-1,0,1):
                for j in cell.get((int(e[0]//25)+a,int(e[1]//25)+c),()):
                    if np.hypot(*(st[j]-e))<25 and (LN[j].get("fr"),LN[j].get("to"))!=key and j!=i: return False
        return True
    for nm,f in(("大通り",True),("細い道",False)):
        r=[i for i in range(len(LN)) if big[i]==f and not out[i] and not edge(ends[i]) and not dead(i)]; put("先のつながらない車線 "+nm,len(r),[(*np.round(ends[i],1).tolist(),i) for i in r])
        r=[i for i in range(len(LN)) if big[i]==f and not inn[i] and not edge(st[i])]
        # 入る線の無い車線（どの車も来ない）
        en=defaultdict(list)
        for q,p in enumerate(ends): en[(int(p[0]//25),int(p[1]//25))].append(q)
        g=[i for i in r if any(np.hypot(*(ends[j]-st[i]))<25 and j!=i and (LN[j].get("to"),LN[j].get("fr"))!=(LN[i].get("fr"),LN[i].get("to")) for a in(-1,0,1) for c in(-1,0,1) for j in en.get((int(st[i][0]//25)+a,int(st[i][1]//25)+c),()))]
        put("どこからも車が入れない車線 "+nm,len(g),[(*np.round(st[i],1).tolist(),i) for i in g])
    # 直進できない大通り: 終わりのまっすぐ先（90m 以内、向き 20° 以内、横 6m 以内）に続きの大通りがあるのに、直進の線が無い
    sc=defaultdict(list)
    H0=np.array([hd(l["p"],0) for l in LN]); H1=np.array([hd(l["p"],1) for l in LN])
    for i in np.nonzero(big)[0]: sc[(int(st[i][0]//30),int(st[i][1]//30))].append(i)
    cs_=defaultdict(set); 
    for c in CN: cs_[c["a"]].add((c["b"],c["k"]))
    bad=[]
    seen={}
    for i in np.nonzero(big)[0]:
        if edge(ends[i]): continue
        e=ends[i]; h=H1[i]; f=False
        for a in(-2,-1,0,1,2):
            for c in(-2,-1,0,1,2):
                for j in sc.get((int(e[0]//30)+a,int(e[1]//30)+c),()):
                    v_=st[j]-e; al=v_@h
                    if 2<al<60 and abs(v_[0]*h[1]-v_[1]*h[0])<4 and H0[j]@h>0.96: f=True;break
        if f: seen.setdefault((LN[i].get("fr"),LN[i].get("to")),[]).append(i)
    for key,v_ in seen.items():
        if not any(H0[bq]@H1[i]>0.8 for i in v_ for bq,_ in cs_[i]): i=v_[0]; bad.append((*np.round(ends[i],1).tolist(),int(i)))
    put("まっすぐ先に道が続くのに直進できない大通りの口",len(bad),bad)
    # 6 つなぎ線
    c=samp(CN,1.0); cb=np.array([big[k["a"]] or big[k["b"]] for k in CN]); CB=cb[c["id"]]; cxy=lambda a:(round(float(c["x"][a]),1),round(float(c["z"][a]),1),int(c["id"][a]))
    isl=np.zeros(len(CB),bool)
    for w in(-.8,.8): isl|=(bits(c["x"]+c["hz"]*w,c["z"]-c["hx"]*w)&1)>0
    pav=np.zeros(len(CB),bool)
    for w in(-.8,.8): pav|=(bits(c["x"]+c["hz"]*w,c["z"]-c["hx"]*w)&4)>0
    r=runs(isl|pav,c["id"],3); r1=[a for a,_ in r if CB[a]]; put("交差点の線が歩道・島に乗り上げる 大通り",len(r1),[cxy(a) for a in r1]); r1=[a for a,_ in r if not CB[a]]; put("交差点の線が歩道・島に乗り上げる 細い道",len(r1),[cxy(a) for a in r1])
    # つなぎ目のずれ・折れ
    g=[];k_=[]
    for i,q in enumerate(CN):
        a,b_=LN[q["a"]]["p"],LN[q["b"]]["p"]; p=q["p"]
        if np.hypot(*(p[0]-a[-1])[[0,2]])>0.3 or np.hypot(*(p[-1]-b_[0])[[0,2]])>0.3: g.append((*np.round(p[0][[0,2]],1).tolist(),i))
        elif H1[q["a"]]@hd(p,0,.8)<0.93 or hd(p,1,.8)@H0[q["b"]]<0.93: k_.append((*np.round(p[0][[0,2]],1).tolist(),i))
    put("車線と交差点の線のつなぎ目が切れている",len(g),g); put("つなぎ目で 20°超折れる",len(k_),k_)
    ch=np.arctan2(c["hz"],c["hx"]); cd=np.zeros(len(ch)); cd[:-1]=np.where(np.diff(c["id"])==0,np.abs((np.diff(ch)+np.pi)%(2*np.pi)-np.pi),0); w3=cd.copy(); w3[1:-1]=(cd[:-2]+cd[1:-1]+cd[2:])/3
    for nm,f,lim in(("大通り",True,1/4.5),("細い道",False,1/3.0)):
        r=[a for a,_ in runs((w3>lim)&(CB==f),c["id"],1)]; put(f"交差点の曲がりがきつすぎる（半径 {1/lim:.1f}m 未満） "+nm,len(r),[cxy(a) for a in r])
    # 同じ口から並んで出る線どうしの交差（k の順が入れ替わる）
    by=defaultdict(list)
    for i,q in enumerate(CN): l=LN[q["a"]]; by[(l["fr"],l["to"],q["node"])].append(i)
    x=[]
    for key,v_ in by.items():
        ks={CN[i]["a"] for i in v_}
        if len(ks)<2: continue
        for a in range(len(v_)):
            for b_ in range(a+1,len(v_)):
                i,j=v_[a],v_[b_]
                if CN[i]["a"]==CN[j]["a"] or LN[CN[i]["a"]]["k"]==LN[CN[j]["a"]]["k"]: continue
                if cross(CN[i]["p"][:,[0,2]],CN[j]["p"][:,[0,2]]): x.append((*np.round(CN[i]["p"][len(CN[i]["p"])//2][[0,2]],1).tolist(),i,j))
    put("同じ口の車線どうしが交差点の中で入れ替わる",len(x),x)
    if paint is not None:
        mid=(s["s"]>8)&(s["s"]<s["L"]-8); q=np.zeros(n,bool)
        for w in(-.35,0,.35): q|=(bits(s["x"]+s["hz"]*w,s["z"]-s["hx"]*w,paint)&16)>0
        # 横断歩道・停止線は 1〜3 点で切れる。縦の線の上を走る所は 8m 以上
        fine=samp(LN,0.5); fm=(fine["s"]>6)&(fine["s"]<fine["L"]-6); fq=np.zeros(len(fm),bool)
        for w in(-.3,0,.3): fq|=(bits(fine["x"]+fine["hz"]*w,fine["z"]-fine["hx"]*w,paint)&16)>0
        r=runs(fq&fm,fine["id"],10); FB=big[fine["id"]]; fx=lambda a:(round(float(fine["x"][a]),1),round(float(fine["z"][a]),1),int(fine["id"][a]))
        for nm,f in(("大通り",True),("細い道",False)):
            r1=[a for a,_ in r if FB[a]==f]; put("車が白線を踏んで走る（5m 以上） "+nm,len(r1),[fx(a) for a in r1])
    return R,P
def tl_bounds(): return json.load(open(tl.R+"/tools/pipeline/bounds.json"))
def hd(p,end,tt=2.5):
    q=p[:,[0,2]]
    if end: q=q[::-1]
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; t=min(tt,s[-1]); b=np.array([np.interp(t,s,q[:,0]),np.interp(t,s,q[:,1])]); v=b-q[0]
    if end: v=-v
    return v/(np.hypot(*v)+1e-9)
def cross(p,q):
    if p[:,0].max()<q[:,0].min() or q[:,0].max()<p[:,0].min() or p[:,1].max()<q[:,1].min() or q[:,1].max()<p[:,1].min(): return False
    a,b=p[:-1][:,None],p[1:][:,None]; c,d=q[:-1][None],q[1:][None]; cr=lambda u,v:u[...,0]*v[...,1]-u[...,1]*v[...,0]
    d1=cr(b-a,c-a);d2=cr(b-a,d-a);d3=cr(d-c,a-c);d4=cr(d-c,b-c); return bool(((d1*d2<-1e-9)&(d3*d4<-1e-9)).any())
if __name__=="__main__":
    t=time.time(); T=tl.load() if sys.argv[1]=="old" else pickle.load(open(sys.argv[1],"rb")); pt=np.memmap(sys.argv[2],np.uint8,"r") if len(sys.argv)>2 else None
    R,P=audit(T,pt); o="/home/claude/tl/audit_%s.json"%(sys.argv[1].split("/")[-1].split(".")[0]); json.dump(dict(R=R,P=P),open(o,"w"),ensure_ascii=False,default=lambda q:q.item())
    for k,v in R.items(): print(f"{v:7d} {k}   ",P[k][:3])
    print(round(time.time()-t))
