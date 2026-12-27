"""路面の欠けた所で、下の面へ落ちた車線の一部（前後は隣の車線と同じ高さなのに、途中だけ 0.2m 以上低い）を隣の高さへ戻し、その下に舗装の板（roadfix.json の kq）を敷く
python3 unsink.py DATA SHOWN.npz [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import ln,lnio,surf
D=sys.argv[1]; T=ln.load(D); L=T["lanes"]; G={}; R={}
for i,l in enumerate(L):
    if l.get("na"): continue
    p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+.01,1.); f=lambda u:np.stack([np.interp(u,s,p[:,k]) for k in range(3)],1); a=f(t); v=f(t+.5)-f(t-.5); v[:,1]=0; v/=np.maximum(np.hypot(v[:,0],v[:,2]),1e-6)[:,None]; R[i]=(t,a,v,s)
def build():
    G.clear()
    for i,(t,a,v,s) in R.items():
        for n,(q,w) in enumerate(zip(a,v)): G.setdefault((int(q[0]//4),int(q[2]//4)),[]).append((i,n,w))
build()
V,M,K=surf.load(sys.argv[2]); quads=[]; new={}; tot=0; seen=[]
near_={i:set() for i in R}; act=set(R)
for rnd in range(4):
    ch=0; nx=set()
    for i,(t,a,v,s) in R.items():
        if i not in act: continue
        d=np.full(len(t),np.nan)
        for n in range(len(t)):
            c=(int(a[n,0]//4),int(a[n,2]//4)); b=None
            for dx in(-1,0,1):
                for dz in(-1,0,1):
                    for j,m,w in G.get((c[0]+dx,c[1]+dz),()):
                        if j==i or v[n]@w<.95: continue
                        near_[j].add(i); q=R[j][1][m]; e=q-a[n]
                        if abs(e@v[n])<.6 and 1.8<abs(e[0]*v[n][2]-e[2]*v[n][0])<4. and abs(e[1])<1.8 and (b is None or e[1]>b): b=e[1]
            if b is not None: d[n]=b
        lo=d>.2; n=0
        while n<len(t):
            if not lo[n]: n+=1; continue
            e=n
            while e+1<len(t) and (lo[e+1] or (e+2<len(t) and lo[e+2])): e+=1
            pre=d[max(0,n-8):n]; post=d[e+1:e+9]; okp=len(pre)>0 and np.nanmin(np.abs(pre),initial=9)<.15; okq=len(post)>0 and np.nanmin(np.abs(post),initial=9)<.15; edge=(n<=1 or e>=len(t)-2)
            if e-n<60 and ((okp and okq) or (edge and (okp or okq) and e-n<30)):
                n0,e0=max(0,n-4),min(len(t)-1,e+4); dd=np.interp(np.arange(n0,e0+1),np.nonzero(~np.isnan(d))[0],d[~np.isnan(d)]); dd=np.maximum(dd,0); w=np.ones(len(dd)); 
                k=np.arange(n0,e0+1); w=np.clip(np.minimum((k-n0+1)/4,(e0-k+1)/4),0,1); w[(k>=n)&(k<=e)]=1
                a[n0:e0+1,1]+=dd*w; ch+=1; nx|=near_[i]|{i}; seen.append((i,round(float(d[n:e+1][~np.isnan(d[n:e+1])].max()),2),e-n+1,np.round(a[(n+e)//2]).tolist())); new[i]=1
            n=e+1
    print("回",rnd,"戻した区間",ch)
    if not ch: break
    act=nx
print(len(new),"本",[x for x in seen][:24])
np.save("/tmp/w/unsink_ids.npy",np.array(list(new)))
F=json.load(open(D+"/roadfix.json")); KP=F.setdefault("kq",{}); nq=0; NL={}; O=np.linspace(-1.7,1.7,5); X=[]
for i in new: t,a,v,_=R[i]; lft=np.c_[v[:,2],0*t,-v[:,0]]; X.append(np.concatenate([a+lft*o for o in O]))
HX=surf.near(V,(M<=3)&(M!=1),np.vstack(X)); ox=0
for i in new:
    t,a,v,s=R[i]; p=L[i]["p"]; q=p.copy(); y=np.interp(s,t,a[:,1]); m=np.abs(y-p[:,1])>.02; q[m,1]=y[m]
    # 点の少ない線は 1m ごとに
    if len(p)<len(t)*.6: q=np.c_[a[:,0],a[:,1],a[:,2]]
    q[0]=p[0] if abs(q[0,1]-p[0,1])<.02 else np.r_[p[0,0],q[0,1],p[0,2]]; q[-1]=np.r_[p[-1,0],q[-1,1],p[-1,2]]; NL["lanes",i]=q
    lft=np.c_[v[:,2],0*t,-v[:,0]]; h=HX[ox:ox+5*len(t)].reshape(5,len(t)).T; ox+=5*len(t); bad=np.isnan(h)|(h<-.12)
    for n in range(len(t)-1):
        for c in range(4):
            if bad[n,c]|bad[n,c+1]|bad[n+1,c]|bad[n+1,c+1]:
                Q=np.stack([a[n]+lft[n]*O[c],a[n+1]+lft[n+1]*O[c],a[n+1]+lft[n+1]*O[c+1],a[n]+lft[n]*O[c+1]]); Q[:,1]-=.03
                fx,fz=int(Q[0,0]//800),int(Q[0,2]//800); f=f"road@{fx}_{fz}"
                if f not in F["trib"] and f not in F["files"]: continue
                I=np.c_[np.round((Q[:,0]-fx*800-400)*100),np.round(Q[:,1]*1000),np.round((Q[:,2]-fz*800-400)*100)].astype(int); I[1:]-=I[0]; KP.setdefault(f,[]).extend(I.ravel().tolist()); nq+=1
print("敷いた板",nq)
if "fix" in sys.argv: J=json.load(open(D+"/traffic.json")); lnio.save(D,J,NL); json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
