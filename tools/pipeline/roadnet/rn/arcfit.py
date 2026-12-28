"""（arcfit.py: trim.py と同じ決まりで、形は「直線＋円弧＋直線」で作る。短くする長さの小さい形から順に）
きつい曲がりの線のうち、両端の点が交差点に近すぎる物: つながる車線の端を交差点から離し（車線を縮め、つなぎ線をのばす。同じ端を使うほかの線は、元の車線の形のままのびる）、曲がりをゆるくする
python3 trim.py DATA SHOWN.npz part=k/n → /tmp/w/tr_k.pkl、  python3 trim.py DATA SHOWN.npz apply"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import ln,lnio,surf
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; V,M,K=surf.load(sys.argv[2]); RD=(M<=3)&(M!=1)
def rs(p,st=.5):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(3,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1),s[-1]
def kap(q):
    u=np.diff(q[:,[0,2]],axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); st=np.hypot(*u.T).mean(); w=4; return np.abs(h[w:]-h[:-w]).max()/(w*st) if len(h)>w else 0
def soften(p,dv):
    q,Lg=rs(p); 
    if len(q)<9: return None
    o=q[:,[0,2]].copy(); x=o.copy(); n=len(x); st=Lg/(n-1); best=None
    for it in range(3000):
        d2=x[:-2]-2*x[1:-1]+x[2:]; m=np.hypot(*d2.T); w=(m/max(m.max(),1e-9))**2+.05; g=np.zeros_like(x); f=d2*w[:,None]; g[:-2]+=f; g[1:-1]-=2*f; g[2:]+=f; g[:3]=0; g[-3:]=0
        x=x-.12*g/1.0; d=x-o; r=np.hypot(*d.T); k=r>dv; x[k]=o[k]+d[k]*(dv/r[k])[:,None]
    return np.c_[x[:,0],q[:,1],x[:,1]]
nb={}
def cell(a,b): return (int(a//3),int(b//3))
S=[(("c",i),c["p"],c["a"],c["b"]) for i,c in enumerate(C) if not c.get("na")]+[(("l",i),l["p"],i,i) for i,l in enumerate(L) if not l.get("na")]
for key,p,a,b in S:
    q,_=rs(p,1.)
    for x in q: nb.setdefault(cell(x[0],x[2]),[]).append((key,a,b,x[0],x[1],x[2]))
def close(q,i,c,lane=False):
    r=np.full(len(q),9.)
    for n,x in enumerate(q):
        for dx in(-1,0,1):
            for dz in(-1,0,1):
                cx=cell(x[0],x[2])
                for key,a,b,u,y,w in nb.get((cx[0]+dx,cx[1]+dz),()):
                    if lane and key[0]!='l' or key==("c",i) or a in(c["a"],c["b"]) or b in(c["a"],c["b"]) or abs(y-x[1])>2: continue
                    r[n]=min(r[n],np.hypot(u-x[0],w-x[2]))
    return r
big=lambda c:L[c["a"]]["c"] in "tps" or L[c["b"]]["c"] in "tps"
todo=[]
for i,c in enumerate(C):
    if c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na"): continue
    q,_=rs(c["p"]); k=kap(q)
    if k>1/(4.5 if big(c) else 3.): todo.append((i,k))

import pickle,glob,collections
ll=lambda p:float(np.hypot(*np.diff(p[:,[0,2]],axis=0).T).sum()); LL=[ll(l["p"]) for l in L]
def cut(p,d0,d1):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.unique(np.r_[d0,s[(s>d0+.05)&(s<d1-.05)],d1]); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
if "apply" in sys.argv:
    N={}; [N.update(pickle.load(open(f,"rb"))) for f in glob.glob("/tmp/w/tr_[0-9].pkl")]; ea=collections.defaultdict(float); eb=collections.defaultdict(float)
    for i,(da,db,q) in N.items(): c=C[i]; ea[c["a"]]=max(ea[c["a"]],da); eb[c["b"]]=max(eb[c["b"]],db)
    J=json.load(open(D+"/traffic.json")); new={}
    for i,l in enumerate(L):
        a,b=eb.get(i,0),ea.get(i,0)
        if a+b<=0: continue
        new["lanes",i]=cut(l["p"],a,LL[i]-b)
        if J["lanes"][i].get("sig") and a: J["lanes"][i]["sig"]["s"]=round(J["lanes"][i]["sig"]["s"]-a,2)
    n=0
    for i,c in enumerate(C):
        a,b=ea.get(c["a"],0),eb.get(c["b"],0)
        if a+b<=0 and i not in N: continue
        A,B=L[c["a"]]["p"],L[c["b"]]["p"]; da,db,q=N.get(i,(0,0,c["p"])); P_=[]
        if a>da+.05: P_.append(cut(A,LL[c["a"]]-a,LL[c["a"]]-da)[:-1])
        P_.append(q)
        if b>db+.05: P_.append(cut(B,db,b)[1:])
        new["conns",i]=np.vstack(P_); n+=1
    print("ゆるくした線",len(N),"縮めた車線",len({*ea,*eb}),"のばした線",n,"最大",max(ea.values()),max(eb.values())); lnio.save(D,J,new); sys.exit()
PT,NP=[int(v) for v in next((a[5:] for a in sys.argv if a.startswith("part=")),"0/1").split("/")]; todo=[]
for i,c in enumerate(C):
    if c.get("na") or c["k"]=="u" or L[c["a"]].get("na") or L[c["b"]].get("na"): continue
    q,_=rs(c["p"]); k=kap(q)
    if k>1/(4.5 if big(c) else 3.): todo.append((i,k))
todo=todo[PT::NP]; print("直す候補",len(todo),"大通り",sum(big(C[i]) for i,_ in todo)); cand=[]; stt=collections.Counter()
def room(c):   # 端を離せる長さ
    a,b=L[c["a"]],L[c["b"]]; ra=min(4.,LL[c["a"]]-10); 
    if a.get("sig"): ra=min(ra,LL[c["a"]]-a["sig"]["s"]-.25)
    rb=min(5.,LL[c["b"]]-10)
    if b.get("sig"): rb=min(rb,b["sig"]["s"]-9)
    if a.get("xi") or LL[c["a"]]<29: ra=0       # 25m より短い車線は詰めない（列が前の交差点へ延びる）
    if LL[c["b"]]<30: rb=0
    return max(0,ra),max(0,rb)
X_={x for q in T["x"] for x in q}
def endp(p,d,end):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; f=lambda t:np.array([np.interp(t,s,p[:,0]),np.interp(t,s,p[:,2])]); S=s[-1]
    if end: h=f(S-d)-f(max(0,S-d-2.5)); return f(S-d),h/(np.hypot(*h)+1e-9)
    h=f(min(S,d+2.5))-f(d); return f(d),h/(np.hypot(*h)+1e-9)
def arc(A,ha,B,hb,R):       # 直線 → 円弧 → 直線（向きの変わり目は 1.5m ならす）
    cr=ha[0]*hb[1]-ha[1]*hb[0]; an=np.arctan2(cr,ha@hb)
    if abs(cr)<.12 or abs(an)<.15: return None
    d=B-A; ta=(d[0]*hb[1]-d[1]*hb[0])/cr; tb=(ha[0]*d[1]-ha[1]*d[0])/cr; t=R*np.tan(abs(an)/2)
    if ta<t+.02 or tb<t+.02: return None
    X=A+ha*ta; p1=X-ha*t; p2=X+hb*t; n=np.array([-ha[1],ha[0]])*np.sign(an); O=p1+n*R; f=np.linspace(0,an,max(5,int(abs(an)*R/.3))); v=p1-O; ar=np.c_[O[0]+v[0]*np.cos(f)-v[1]*np.sin(f),O[1]+v[0]*np.sin(f)+v[1]*np.cos(f)]
    q=np.vstack([A,ar,B]); q=q[np.r_[True,np.hypot(*np.diff(q,axis=0).T)>.05]]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; n_=max(4,int(round(s[-1]/.5))+1); u=np.linspace(0,s[-1],n_); return np.c_[np.interp(u,s,q[:,0]),np.interp(u,s,q[:,1])]
for i,k in todo:
    c=C[i]; ra,rb=room(c); lim=4.5 if big(c) else 3.
    if c["a"] in X_ or c["b"] in X_: ra=rb=0
    q0,_=rs(c["p"]); ok=False
    for da,db in((0,0),(.35*ra,.35*rb),(ra,0),(0,rb),(.7*ra,.7*rb),(ra,rb)):
        da,db=round(da,1),round(db,1); A_,ha=endp(L[c["a"]]["p"],da,True); B_,hb=endp(L[c["b"]]["p"],db,False)
        P0=np.vstack([cut(L[c["a"]]["p"],LL[c["a"]]-da,LL[c["a"]])[:-1] if da>.05 else np.zeros((0,3)),c["p"],cut(L[c["b"]]["p"],0,db)[1:] if db>.05 else np.zeros((0,3))]); r0=rs(P0)[0]; s0=np.r_[0,np.cumsum(np.hypot(*np.diff(P0[:,[0,2]],axis=0).T))]
        for f_ in(1.06,1.2,1.4):
            x=arc(A_,ha,B_,hb,lim*f_)
            if x is None: break
            u=np.r_[0,np.cumsum(np.hypot(*np.diff(x,axis=0).T))]; q=np.c_[x[:,0],np.interp(u/u[-1]*s0[-1],s0,P0[:,1]),x[:,1]]; kn=kap(q)
            if kn<k*.93: cand.append((i,k,kn,q,r0,da,db)); ok|=kn<=1/lim
    if not ok: stt[("大通り " if big(c) else "細い道 ")+"弧が作れない"]+=1
if not cand: print(dict(stt)); pickle.dump({},open(f"/tmp/w/tr_{PT}.pkl","wb")); sys.exit()
P=[];ix=[]
def same(q0,n): t=np.linspace(0,len(q0)-1,n); return np.stack([np.interp(t,np.arange(len(q0)),q0[:,k]) for k in range(3)],1)
cand=[(i,k,kn,q,same(q0,len(q)),da,db) for i,k,kn,q,q0,da,db in cand]
for j,e in enumerate(cand):
    for w,qq in((0,e[3]),(1,e[4])):
        d=np.gradient(qq[:,[0,2]],axis=0); d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]
        for o in(-.9,0,.9): P.append(np.c_[qq[:,0]-d[:,1]*o,qq[:,1],qq[:,2]+d[:,0]*o]); ix.append(np.full(len(qq),j*2+w))
P=np.vstack(P); ix=np.concatenate(ix); cc=V.mean(1); G_=np.zeros((4000,4000),bool); gi=lambda x,z:(np.clip((x/5).astype(int)+2000,1,3998),np.clip((z/5).astype(int)+2000,1,3998)); a_,b_=gi(P[:,0],P[:,2])
for u in(-1,0,1):
    for w in(-1,0,1): G_[a_+u,b_+w]=True
kv=RD&(G_[gi(cc[:,0],cc[:,2])]|(np.ptp(V[:,:,0],axis=1)>8)|(np.ptp(V[:,:,2],axis=1)>8)); h=surf.near(V[kv],np.ones(int(kv.sum()),bool),P); off=np.bincount(ix,(np.isnan(h)|(np.abs(np.nan_to_num(h))>.5)).astype(float),minlength=2*len(cand)); new={}; why=collections.defaultdict(set)
for j,(i,k,kn,q,q0,da,db) in enumerate(cand):
    lim=1/(4.5 if big(C[i]) else 3.); ro=off[2*j]>off[2*j+1]
    a,b=close(q,i,C[i],True),close(q0,i,C[i],True); cl=(a<np.minimum(1.5,b)-.05).any() and a.min()<b.min()-.02
    if not cl: a,b=close(q,i,C[i]),close(q0,i,C[i]); cl=(a<np.minimum(1.0,b)-.05).any() and a.min()<b.min()-.02
    if ro or cl:
        if kn<=lim: why[i].add("路" if ro else "線")
        continue
    if i in new and (new[i][3]<=lim or new[i][3]<=kn): continue
    if (i in new) and da+db>0 and kn>lim: continue
    if da+db>0 and kn>lim*1.15: continue
    new[i]=(da,db,q,kn)
for i,k in todo:
    lim=1/(4.5 if big(C[i]) else 3.); b="大通り " if big(C[i]) else "細い道 "
    if i in new and new[i][3]<=lim: stt[b+"直る"]+=1
    elif "路" in why.get(i,()): stt[b+"舗装から外れる"]+=1
    elif "線" in why.get(i,()): stt[b+"となりの線に近い"]+=1
    else: stt[b+("少し直る" if i in new else "角の形")]+=1
r=lambda x:1/max(x,1e-4); print(dict(stt))
for b,t in((True,(3.7,4.5)),(False,(2.5,3.))): B=np.array([(r(k),r(new[i][3]) if i in new else r(k)) for i,k in todo if big(C[i])==b]); print("大通り" if b else "細い道",*[(x,(B<x).sum(0).tolist()) for x in t])
pickle.dump({i:v[:3] for i,v in new.items()},open(f"/tmp/w/tr_{PT}.pkl","wb"))
