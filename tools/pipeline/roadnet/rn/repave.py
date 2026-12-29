"""路面が破れている所を、車線の高さに合わせた 1 枚のなめらかな路面で張り直す（計算と試し描き）
python3 repave.py ND SHOWN.npz TAG.npz TORN.npz OUTDIR [x0,z0,x1,z1]   環境変数 MIN(12m 升の破れ m2) GAP LW ITN EDGE UPT ONLYTRY=1
 1) torn2.py の破れた升のまわりの、車線の帯の中を 1m 升で塗り直す範囲 R とする（上下の道は高さの段で分ける）
 2) 節点の高さ F: 車線の高さに寄せつつなめらかに。R の外の路面と接する節点は外の路面の高さ。橋の床版より下げない
 3) R の中で F-2cm より上（+0.9m まで）に出る面は切り取り、外にはみ出す分だけ残す
 4) R の面は、平らな所をまとめて四角にする
OUTDIR/repave.npz: quads（新しい四角）、kill（消す三角形）、rest（切り残し）、cells・F（高さの面）。OUTDIR/after.npz: 試し描き用の形。repaveput.py が元のデータへ入れる"""
import sys,os,json,numpy as np; sys.path[:0]=["/home/claude/tl",os.path.dirname(os.path.abspath(__file__)),"/tmp/w/rv/w"]; import ln; from hit import S as Sc
from multiprocessing import Pool
ND,F_,TG,TN,OD=sys.argv[1:6]; BOX=next((tuple(map(float,a.split(","))) for a in sys.argv[6:] if "," in a),None); MIN=float(os.environ.get("MIN","20")); os.makedirs(OD,exist_ok=True)
z=np.load(TN); K0a,H0a,d0a=z["K"],z["H"],z["d"]; bada=np.load(TN.replace(".npz","_b.npz"))["bad"]
if BOX: b=K0a*.5; q=(b[:,0]>=BOX[0])&(b[:,0]<BOX[2])&(b[:,1]>=BOX[1])&(b[:,1]<BOX[3]); K0a,H0a,d0a,bada=K0a[q],H0a[q],d0a[q],bada[q]
S=Sc(F_); M=np.load(TG)["m"]; V=S.v.astype(np.float32); mn=V[:,:,[0,2]].min(1).astype(float); mx=V[:,:,[0,2]].max(1).astype(float)
T=ln.load(ND); LL=T["lanes"]+T["conns"]; SW=os.environ.get("SWEEP"); src=open(os.path.dirname(os.path.abspath(__file__))+"/repave_body.py").read(); MK="\n# 3) 切り取り 4) 四角にまとめる\n"; src=src.split("# 0) 終わり\n")[0]+src.split(MK)[1] if SW else src; BODY=compile(src,"body","exec"); OVER=np.full(256,.03 if SW else 9.); OVER[5]=.04 if SW else .02; OVER[1]=.02 if SW else -.1
HARDC=[tuple(map(float,a.split(','))) for a in os.environ.get('HARDC','').split()]
G12=K0a//24; u,inv=np.unique(np.c_[G12,np.round(H0a/3).astype(int)],axis=0,return_inverse=True); c=np.bincount(inv.ravel(),bada>0)*.25; sd=np.unique(u[c>=MIN*.8][:,:2],axis=0); left={tuple(a) for a in sd.tolist()}; CL=[]
while left:
    st=[left.pop()]; cl=[]
    while st:
        a=st.pop(); cl.append(a)
        for dx in(-2,-1,0,1,2):
            for dz in(-2,-1,0,1,2):
                e=(a[0]+dx,a[1]+dz)
                if e in left: left.remove(e); st.append(e)
    CL.append(np.array(cl))
g12=(G12[:,0]+5000).astype(np.int64)*20000+G12[:,1]+5000; og=np.argsort(g12,kind="stable"); gs=g12[og]
def LLn(C): lo=C.min(0)-6; hi=C.max(0)+6; return [l_ for l_ in LL if not l_.get('na') and l_['p'][:,0].max()>lo[0] and l_['p'][:,0].min()<hi[0] and l_['p'][:,2].max()>lo[1] and l_['p'][:,2].min()<hi[1]]
def job(i):
    import io,contextlib
    if SW:
        q=SC==i; C1,F1=SP["cells"][q],SP["F"][q]; f=io.StringIO()
        if not len(C1): return i,None,"張り直す面 0 m2"
        ns=dict(np=np,os=os,ln=ln,ND=ND,S=S,M=M,V=V,mn=mn,mx=mx,LL=LLn(C1),OVER=OVER,SWEEP=1,NOK=NOK,S0=S0,M0=M0,CUT0=SP['cut'][q],CP0=SP['cp'][q],RCall=(SP['cells'][q],SP['F'][q]),RC_=C1.astype(float),F=F1.reshape(-1),Q=np.arange(len(C1)*4).reshape(-1,4),isg=SP["gap"][q],COV0=np.unpackbits(SP["cov0"][q],axis=1)[:,:36].astype(bool),HB=bool(SP["hb"][q].any()),ang=[(0,0),(1,0),(1,1),(0,1)],key=lambda a,b:(a+20000).astype(np.int64)*100000+(b+20000))
        try:
            with contextlib.redirect_stdout(f): exec(BODY,ns)
        except Exception as e:
            import traceback; return i,None,traceback.format_exc()[-500:]
        kl=sorted(ns["kill"]+ns["clip"]); return i,dict(quads=ns["quads"],pvc=np.concatenate([ns["RCi"][ns["PV"]],np.array([[q[0][0],q[0][2]] for q in ns["APR"]],int).reshape(-1,2)]),pvf=np.concatenate([ns["ry"][ns["PV"]],np.array([[c[1] for c in q] for q in ns["APR"]],float).reshape(-1,4)]),pvp=np.concatenate([ns["PC"],np.array(ns["APC"],float).reshape(-1,2)]),rest=ns["rest"],rm=ns["rm"],ro=np.array(ns["ro_"],int),clip=np.array(sorted(ns["clip"]),int),kill=np.array(kl,int),st=np.array([[len(ns["sh"]) if "sh" in ns else 0,int(ns["hole_"].sum()),len(ns["APR"]),int(ns["iscut"].sum()),int((ns["hole_"]&ns["iscut"]).sum())]])),""
    cl=CL[i]; nb={(a+dx,b+dz) for a,b in cl.tolist() for dx in(-1,0,1) for dz in(-1,0,1)}; ks_=np.array([(a+5000)*20000+b+5000 for a,b in nb]); l=np.searchsorted(gs,ks_); r=np.searchsorted(gs,ks_,"right"); ix=np.concatenate([og[a:b] for a,b in zip(l,r)]); lo=cl.min(0)*12-30; hi=cl.max(0)*12+42
    ns=dict(np=np,os=os,ln=ln,ND=ND,OVER=OVER,SWEEP=0,HB=any(lo[0]<x_<hi[0] and lo[1]<z_<hi[1] for x_,z_ in HARDC),NOK=np.zeros(1,bool),S=S,M=M,V=V,mn=mn,mx=mx,MIN=MIN,K0=K0a[ix],H0=H0a[ix],d0=d0a[ix],bad=bada[ix],SEEDS=np.array([(a+5000)*20000+b+5000 for a,b in cl.tolist()]),LL=[l_ for l_ in LL if not l_.get("na") and l_["p"][:,0].max()>lo[0] and l_["p"][:,0].min()<hi[0] and l_["p"][:,2].max()>lo[1] and l_["p"][:,2].min()<hi[1]])
    f=io.StringIO()
    try:
        with contextlib.redirect_stdout(f): exec(BODY,ns)
    except Exception as e:
        import traceback; return i,None,traceback.format_exc()[-400:]+f.getvalue()[-200:]
    kl=sorted(ns["kill"]+ns["clip"]); return i,dict(quads=ns["quads"],rest=ns["rest"],rm=ns["rm"],ro=np.array(ns["ro_"],int),clip=np.array(sorted(ns["clip"]),int),kill=np.array(kl,int),cells=ns["RCi"],F=ns["ry"],gap=ns["isg"],df=ns["df"],cid=np.full(len(ns["RCi"]),i),cov0=np.packbits(ns["COV0"],axis=1),cp=ns["CPA"],hb=np.full(len(ns["RCi"]),ns["HB"]),cut=np.isin(np.arange(len(ns["RCi"])),list(ns["cutc"]))),""
if SW:
    S0=Sc(os.environ['OLD']); M0=S0.m
    import pave; SP=dict(np.load(SW)); NOK=np.zeros(len(V),bool); PL=pave.load(ND)
    if PL: q_=pave.tris(PL); hq=lambda c: np.round(c[:,0]*50).astype(np.int64)*10**7+np.round(c[:,2]*50).astype(np.int64); a_=np.unique(np.concatenate([hq(q_.mean(1))+d*10**7+e for d in(-1,0,1) for e in(-1,0,1)])); i5=np.nonzero(S.k==5)[0]; NOK[i5]=np.isin(hq(V[i5].mean(1).astype(float)),a_)
if SW: _,SC=np.unique(SP["cid"],return_inverse=True); CL=[np.zeros((1,2)) for _ in range(SC.max()+1)]
if __name__=="__main__" and SW:
    R=[]; nz=0
    with Pool(4) as p:
        for i,r,e in p.imap_unordered(job,range(len(CL)),4):
            if r is None: (print("失敗",e) if "0 m2" not in e else None)
            else: R.append(r)
    cat=lambda k: np.concatenate([r[k] for r in R]); kl=np.unique(cat("kill").astype(int)); print("掃き直し 消す・切る",len(kl),"元",np.unique(S.k[kl],return_counts=True),"切り残し",len(cat("rm")),"穴をふさぐ四角",sum(len(r["quads"]) for r in R),"[歩道の切れ端, ふさぐ升, 歩道との間, 端の升, うち穴]",cat("st").sum(0).tolist(),"切る 種類",np.unique(S.k[cat("clip").astype(int)],return_counts=True))
    np.savez(OD+"/repave.npz",pvc=cat("pvc"),pvf=cat("pvf"),pvp=cat("pvp"),quads=np.concatenate([r["quads"].reshape(-1,4,3) for r in R]),rest=np.concatenate([r["rest"].reshape(-1,4,3) for r in R]),rm=cat("rm"),ro=cat("ro").astype(int),clip=np.unique(cat("clip").astype(int)),kill=kl,cells=SP["cells"],F=SP["F"],gap=SP["gap"],cid=SP["cid"],cut=SP["cut"]); sys.exit()
if __name__=="__main__":
    print("かたまり",len(CL),"12m 升",sum(map(len,CL)),flush=True); SKP=set(json.load(open(os.environ["SKIP"]))) if os.environ.get("SKIP") else set(); o=sorted((i for i in range(len(CL)) if i not in SKP),key=lambda i:-len(CL[i])); R=[]; ne=0
    with Pool(4) as p:
        for i,r,e in p.imap_unordered(job,o,1):
            if r is None:
                if "張り直す面 0 m2" in e: ne+=1
                else: print("失敗",CL[i].mean(0)*12,e)
            else: R.append(r)
    print("対象の無いかたまり",ne); cat=lambda k: np.concatenate([r[k] for r in R]); quads,rest,rm=np.zeros((0,4,3)),cat("rest").reshape(-1,4,3),cat("rm"); kl=np.unique(cat("kill")); df=np.abs(cat("df"))*100
    print("張り直す面 m2",len(cat("cells")),"新しい四角",len(quads),"切り残し",len(rest),"消す・切る三角形",len(kl),"元",np.unique(S.k[kl],return_counts=True),"車線との差 cm",np.percentile(df,[50,90,99,100]).round(1))
    np.savez(OD+"/repave.npz",quads=quads,rest=rest,rm=rm,ro=cat("ro"),clip=np.unique(cat("clip")),kill=kl,killv=V[kl],killk=S.k[kl],killm=M[kl],cells=cat("cells"),F=cat("F"),gap=cat("gap"),cid=cat("cid"),cut=cat("cut"),cov0=cat("cov0"),cp=cat("cp"),hb=cat("hb"))
    t2=lambda q: np.concatenate([q[:,[0,2,1]],q[:,[0,3,2]]]); keep=np.ones(len(V),bool); keep[kl]=False
    VV=np.concatenate([V[keep],t2(quads).astype(np.float32),t2(rest).astype(np.float32)]); MM=np.concatenate([M[keep],np.zeros(len(quads)*2,np.uint8),np.r_[rm,rm].astype(np.uint8)]); KK=np.concatenate([S.k[keep],np.full(len(quads)*2+len(rest)*2,5,np.uint8)])
    # 白線は新しい面の 2cm 上へ
    C_,Fq=cat("cells"),cat("F"); kc=(C_[:,0]+20000).astype(np.int64)*100000+C_[:,1]+20000; o=np.argsort(kc,kind="stable"); ks=kc[o]; w=np.nonzero(MM==4)[0]; P=VV[w].reshape(-1,3).astype(float); c=np.floor(P[:,[0,2]]).astype(int); k=(c[:,0]+20000).astype(np.int64)*100000+c[:,1]+20000; ii=np.searchsorted(ks,k); bd=np.full(len(P),1.2); ny=P[:,1].copy(); u=P[:,[0,2]]-c
    for t in range(4):
        j=np.minimum(ii+t,len(ks)-1); a=Fq[o[j]]; f=(a[:,0]*(1-u[:,0])+a[:,1]*u[:,0])*(1-u[:,1])+(a[:,3]*(1-u[:,0])+a[:,2]*u[:,0])*u[:,1]; q=(ks[j]==k)&(np.abs(f-P[:,1])<bd); ny[q]=f[q]+.02; bd[q]=np.abs(f-P[:,1])[q]
    P[:,1]=ny; VV[w]=P.reshape(-1,3,3); np.savez(OD+"/after.npz",v=VV,m=MM,k=KK)
