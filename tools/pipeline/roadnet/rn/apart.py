"""重なって走る車線の組を離す: 端で重なる短い所はつなぎ線の側へ移し（交差点の中の線として、順番に通る）、長く並ぶ所は細い方を外へ寄せる: python3 apart.py DATA"""
import sys; GD=sys.argv[1]; sys.argv=["x",GD]
exec(open("/tmp/w/opp.py").read().split("P=[(k,v)")[0] if False else open("/home/claude/tl/rn/oppair.py").read()); sys.path.insert(0,"/home/claude/tl/rn"); from lnio import save
import json; new={}; LP=lambda i:new.get(("lanes",i),L[i]["p"]); CP=lambda j:new.get(("conns",j),C[j]["p"]); JL=J["lanes"]
rank=dict(t=3,p=3,s=2,u=1,r=0); sm=lambda t:t*t*(3-2*t)
def dists(i,j):
    a,b=LP(i),LP(j); da=al(a); q=np.arange(0,da[-1]+.01,.5); X=np.stack([np.interp(q,da,a[:,0]),np.interp(q,da,a[:,2])],1); db=al(b); r=np.arange(0,db[-1]+.01,.5); Y=np.stack([np.interp(r,db,b[:,0]),np.interp(r,db,b[:,2])],1); d=np.hypot(X[:,None,0]-Y[None,:,0],X[:,None,1]-Y[None,:,1]); return q,X,Y[d.argmin(1)],d.min(1)
def trim(i,s,e):
    p=LP(i); n=al(p)[-1]; 
    for j,c in enumerate(C):
        if e>0 and c["a"]==i: new[("conns",j)]=np.vstack([cut(p,n-e,n)[:-1],CP(j)])
        if s>0 and c["b"]==i: new[("conns",j)]=np.vstack([CP(j),cut(p,0,s)[1:]])
    new[("lanes",i)]=cut(p,s,n-e); g=JL[i].get("sig")
    if g: g["s"]=round(min(g["s"]-s,n-e-s-.3),2)
def shift(i,q,off):
    p=LP(i); d=al(p); u=np.arange(0,d[-1]+1,2.); u[-1]=d[-1]; x=np.stack([np.interp(u,d,p[:,k]) for k in range(3)],1); t=np.gradient(x[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; o=np.interp(u,q,off); 
    for _ in range(12): o[1:-1]=np.maximum(o[1:-1]*.5+(o[:-2]+o[2:])*.25,0) if off.max()>0 else np.minimum(o[1:-1]*.5+(o[:-2]+o[2:])*.25,0)
    x[:,0]+=-t[:,1]*o; x[:,2]+=t[:,0]*o; old=p
    for j,c in enumerate(C):
        for e,m,s in((c["a"],-1,0),(c["b"],0,-1)):
            if e!=i: continue
            dd=x[m]-old[m]
            if np.hypot(dd[0],dd[2])<.02: continue
            g=CP(j).copy(); h=al(g); f=(1-h/h[-1]) if s==0 else h/h[-1]; new[("conns",j)]=g+dd[None]*sm(f)[:,None]
    new[("lanes",i)]=x
for k,v in sorted(R.items(),key=lambda t:-t[1][0]):
    if v[0]<3 : continue
    a,b=k[1:]; cand=sorted((a,b),key=lambda i:(rank[L[i]["c"]],al(LP(i))[-1])); done=False
    for i,j in(cand,cand[::-1]):
        q,X,Y,d=dists(i,j); m=np.nonzero(d<2.2)[0]
        if not len(m): done=True; break
        n=q[-1]; s0,s1=q[m[0]],q[m[-1]]
        if (s0<3 or n-s1<3) and s1-s0<24:
            s,e=(s1+.8,0) if s0<3 and not(n-s1<3 and s1>n/2) else (0,n-s0+.8)
            if n-s-e<3: continue
            if e and L[i].get("sig"): continue
            trim(i,s,e); print("端を移す",i,L[i]["c"],"相手",j,k[0],round(s,1),round(e,1)); done=True; break
        if rank[L[i]["c"]]<=rank[L[j]["c"]]:
            t=np.gradient(X,axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; side=np.sign(((X-Y)*np.stack([-t[:,1],t[:,0]],1)).sum(1)[m].mean()); off=np.clip(2.4-d,0,1.5)*side; sv=dict(new); o0=offs(LP(i),.9); c0=clash(LP(i),(i,j)); shift(i,q,off); o1=offs(LP(i),.9); c1=clash(LP(i),(i,j))
            if o1<=o0+(30 if L[i]["c"]=="u" else 2) and c1<=c0+2: print("寄せる",i,L[i]["c"],"相手",j,k[0],"最大",round(float(np.abs(off).max()),1),"路外",o0,o1); done=True; break
            new.clear(); new.update(sv)
    if not done: print("残る",k,v,L[a]["c"]+L[b]["c"])
save(GD,J,new)
