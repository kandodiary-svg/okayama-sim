"""高さの違う 2 本の道が並ぶ所の、ぎざぎざの継ぎ目を切り取り、まっすぐなコンクリートの段（低い擁壁）に置きかえる: python3 seamwall.py ND SHOWN.npz TAG.npz SEAMS.json OUT.npz
SEAMS.json: [{"c":[[x,z],...], "up":[幅...], "lo":[幅...], "y":[下の最低,境,上の最高]}]。c は壁の線（進む向きの右が上の道なら side=1、左なら -1）。up・lo は線から切り取る幅（点ごと）
OUT.npz は repaveput.py ND SHOWN OUT.npz DATA sweep で入れる。roadpave.bin の升は、ここで ND に書く"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w/rv/w"]; import pave
from hit import S as Sc
ND,F_,TG,SJ,O=sys.argv[1:6]; z=np.load(F_); V=z["v"].astype(float); K=z["k"]; M=np.load(TG)["m"]; S=Sc(F_); PL=pave.load(ND); quads=[];kill=[];clip=[];rest=[];ro=[];low=[]
def clipin(p,a,n,keep):      # 多角形 p を (p-a)·n>=0（keep=1）側か、反対側だけにする。高さは直線で補間
    d=((p[:,[0,2]]-a)@n)*keep; o=[]
    for i in range(len(p)):
        j=(i+1)%len(p)
        if d[i]>=-1e-6: o.append(p[i])
        if (d[i]>1e-6 and d[j]<-1e-6) or (d[i]<-1e-6 and d[j]>1e-6): o.append(p[i]+(p[j]-p[i])*d[i]/(d[i]-d[j]))
    return np.array(o).reshape(-1,3)
def area(p): return 0. if len(p)<3 else .5*abs(sum(p[i,0]*p[(i+1)%len(p),2]-p[(i+1)%len(p),0]*p[i,2] for i in range(len(p))))
def minus(p,q):              # p から凸の四角 q（x,z）を引いた残り
    c=q.mean(0); R=[]
    for i in range(4):
        a,b=q[i],q[(i+1)%4]; e=b-a; n=np.array([-e[1],e[0]]); n=n if (c-a)@n>0 else -n; n/=np.hypot(*n); r=clipin(p,a,n,-1)
        if area(r)>.002: R.append(r)
        p=clipin(p,a,n,1)
        if area(p)<.002: return R,True if len(R)<99 else True
    return R,True
def q4(p):                   # 凸の多角形 → 四角（三角は最後の点を重ねる）
    o=[]; i=1
    while i<len(p)-1:
        if i+2<len(p): o.append(p[[0,i,i+1,i+2]]); i+=2
        else: o.append(p[[0,i,i+1,i+1]]); i+=1
    return o
for s in json.load(open(SJ)):
    c=np.array(s["c"],float); n=len(c); d=np.diff(c,axis=0); d/=np.hypot(d[:,0],d[:,1])[:,None]; t=np.vstack([d[:1],d[1:]+d[:-1],d[-1:]]); t/=np.hypot(t[:,0],t[:,1])[:,None]; nn=np.stack([-t[:,1],t[:,0]],1)*s.get("side",1); co=np.r_[1,np.sum(t[1:-1]*d[1:],1),1]; nn/=co[:,None]
    U=c+nn*np.array(s["up"],float)[:,None]; L=c-nn*np.array(s["lo"],float)[:,None]; y0,ym,y1=s["y"]
    def hs(P,dirn,lo,hi):    # 端の外側 0.1〜1m の面の高さ（舗装だけ）
        o=[]
        for p,e in zip(P,dirn):
            e=e/np.hypot(*e); f=np.linspace(.1,1.,10); Q=p+f[:,None]*e; qi,ti,y=S.q(Q); k=(M[ti]==0)&np.isin(K[ti],(0,5))&(y>lo)&(y<hi); o.append(np.median(y[k]) if k.any() else np.nan)
        o=np.array(o); i=np.arange(len(o)); g=np.isfinite(o); print("高さ",o.round(2).tolist()); return np.interp(i,i[g],o[g])
    hu=hs(U,nn,ym,y1); hl=hs(L,-nn,y0,ym)
    Q=[np.array([U[i],U[i+1],L[i+1],L[i]]) for i in range(n-1)]; cen=V.mean(1); bb=np.array([np.vstack(Q).min(0),np.vstack(Q).max(0)]); mn=V[...,[0,2]].min(1); mx=V[...,[0,2]].max(1); ca=np.nonzero((mx>bb[0]).all(1)&(mn<bb[1]).all(1)&(cen[:,1]>y0-.6)&(cen[:,1]<y1+1.2)&(np.isin(K,(0,1,5))))[0]
    pk=set()                 # roadpave の升は別に切る
    PT={}
    for li,l in enumerate(PL):
        for j,i in np.argwhere(l["m"]).tolist():
            a,b=l["x0"]+i,l["z0"]+j
            if a+1<bb[0,0] or a>bb[1,0] or b+1<bb[0,1] or b>bb[1,1]: continue
            h=l["H"][j,i]/100
            if not y0-.6<h<y1+1.2: continue
            one=dict(l,m=np.zeros_like(l["m"])); one["m"][j,i]=1; P=next(iter(pave.polys(one))); hit=False; ps=[P]
            for q in Q:
                nx=[]
                for p in ps:
                    r,_=minus(p,q); nx+=r
                ps=nx
            if abs(sum(map(area,ps))-area(P))<.004: continue
            l["m"][j,i]=0; l["cut"].pop(j*64+i,None); PT[a,b]=1
            for p in ps: quads+=q4(p)
    nk=0
    for t in ca.tolist():
        P=V[t]; A=area(P); ps=[P]
        for q in Q:
            nx=[]
            for p in ps:
                r,_=minus(p,q); nx+=r
            ps=nx
            if not ps: break
        B=sum(map(area,ps))
        if A<.0005:          # 立った面は、真ん中が帯の中なら消す
            g=cen[t][[0,2]]; ins=any(all(((q[(i+1)%4]-q[i])[0]*(g-q[i])[1]-(q[(i+1)%4]-q[i])[1]*(g-q[i])[0])*sg>0 for i in range(4)) for q in Q for sg in(1,-1))
            if ins: kill.append(t); nk+=1
            continue
        if A-B<.003: continue
        a,b=np.floor(cen[t][[0,2]]).astype(int)
        kill.append(t); nk+=1
        if B>.004:
            clip.append(t)
            for p in ps:
                for w in q4(p): rest.append(w); ro.append(t)
    CB,CW=.15,.25            # 壁の上のふち: 高さと幅
    ed=c+nn/np.hypot(nn[:,0],nn[:,1])[:,None]*CW; v3=lambda p,y:np.array([p[0],y,p[1]])
    for i in range(n-1):
        m=max(1,int(np.hypot(*(c[i+1]-c[i]))//4)); g=lambda A,f:A[i]+(A[i+1]-A[i])*f
        for k in range(m):
            f0,f1=k/m,(k+1)/m; u0,u1,l0,l1=g(hu,f0),g(hu,f1),g(hl,f0),g(hl,f1)
            for a in([v3(g(U,f0),u0),v3(g(U,f1),u1),v3(g(ed,f1),u1),v3(g(ed,f0),u0)],[v3(g(ed,f0),u0+CB),v3(g(ed,f1),u1+CB),v3(g(c,f1),u1+CB),v3(g(c,f0),u0+CB)],[v3(g(c,f0),l0),v3(g(c,f1),l1),v3(g(L,f1),l1),v3(g(L,f0),l0)]):
                a=np.array(a); nrm=np.cross(a[1]-a[0],a[2]-a[0]); quads.append(a if nrm[1]>0 else a[::-1])
            for a in([v3(g(ed,f0),u0-.05),v3(g(ed,f1),u1-.05),v3(g(ed,f1),u1+CB),v3(g(ed,f0),u0+CB)],[v3(g(c,f0),l0-.1),v3(g(c,f1),l1-.1),v3(g(c,f1),u1+CB),v3(g(c,f0),u0+CB)]): a=np.array(a); quads+=[a,a[::-1]]
    for e,sg in((0,1),(n-1,-1)):   # 端のふた
        a=np.array([v3(c[e],hl[e]-.1),v3(ed[e],hl[e]-.1),v3(ed[e],hu[e]+CB),v3(c[e],hu[e]+CB)]); quads+=[a,a[::-1]]
    low.append(dict(c=c.tolist(),U=U.tolist(),L=L.tolist(),hu=hu.tolist(),hl=hl.tolist())); print("消す",nk,"切る",len(clip),"升",len(PT),"四角",len(quads))
pave.save(ND,PL); json.dump(low,open(O.replace(".npz",".json"),"w")); Z=np.zeros
np.savez(O,quads=np.array(quads),rest=np.array(rest).reshape(-1,4,3),ro=np.array(ro,int),clip=np.array(clip,int),kill=np.unique(np.array(kill,int)),cells=np.array([[-19000,-19000]]),F=np.array([[-500.]*4]),cid=np.array([0]),pvc=Z((0,2),int),pvf=Z((0,4)),pvp=Z((0,2)))
