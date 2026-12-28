"""前の版では見えていた路面・歩道が、新しい版で穴になった所を、まわりの高さに合わせた板（kq）でふさぐ: python3 refill.py ND NEW.npz OLD.npz [fix]"""
import sys,json,ctypes,subprocess,collections,numpy as np
subprocess.run(["gcc","-O3","-w","-shared","-fPIC","-o","/tmp/w/tearsee.so","/home/claude/tl/rn/tearsee.c","-lm"],check=True); C=ctypes.CDLL("/tmp/w/tearsee.so"); ip=lambda a:a.ctypes.data_as(ctypes.c_void_p)
ND,NW,OL=sys.argv[1:4]
def ld(f): z=np.load(f); return z["v"].reshape(-1,3,3),z["m"]
def top(S,P): S=np.ascontiguousarray(S,dtype="f4"); P=np.ascontiguousarray(P,dtype="f8"); r=np.zeros(len(P)); C.top(ctypes.c_long(len(S)),ip(S),ctypes.c_long(len(P)),ip(P),ip(r)); return np.where(r<-1e8,np.nan,r)
V,M=ld(NW); S=V[M<=3].copy(); del V,M
V,M=ld(OL); T=V[M<=1].astype("f8"); del V,M; T=T[(np.ptp(T[:,:,1],1)<1.2)&(np.abs(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])[:,1])>.1)]
# 前の版の面の上の 0.5m 格子（升の真ん中）。大きさごとにまとめて数える
Q=[]; lo=np.ceil(T[:,:,[0,2]].min(1)*2-.5).astype(int); hi=np.floor(T[:,:,[0,2]].max(1)*2-.5).astype(int); w=hi-lo+1
for n in np.unique(np.maximum(w,0).max(1)):
    if n<1: continue
    s=np.nonzero(np.maximum(w,0).max(1)==n)[0]
    for a in range(0,len(s),max(1,4000000//(int(n)**2))):
        t=T[s[a:a+max(1,4000000//(int(n)**2))]]; l=lo[s[a:a+max(1,4000000//(int(n)**2))]]; g=np.arange(n); X=(l[:,0,None,None]+g[None,:,None]+.5)/2; Z=(l[:,1,None,None]+g[None,None,:]+.5)/2; X,Z=np.broadcast_arrays(X,Z); A,B,D=t[:,0,:,None,None],t[:,1,:,None,None],t[:,2,:,None,None]
        d=(B[:,0]-A[:,0])*(D[:,2]-A[:,2])-(D[:,0]-A[:,0])*(B[:,2]-A[:,2]); u=((X-A[:,0])*(D[:,2]-A[:,2])-(D[:,0]-A[:,0])*(Z-A[:,2]))/d; v=((B[:,0]-A[:,0])*(Z-A[:,2])-(X-A[:,0])*(B[:,2]-A[:,2]))/d; m=(u>=0)&(v>=0)&(u+v<=1); Q.append(np.stack([X[m],(A[:,1]+u*(B[:,1]-A[:,1])+v*(D[:,1]-A[:,1]))[m],Z[m]],1))
Q=np.concatenate(Q); k=np.floor(Q[:,0]*2).astype(np.int64)*10**8+np.floor(Q[:,2]*2).astype(np.int64)*1000+np.round(Q[:,1]/2).astype(np.int64); _,u=np.unique(k,return_index=True); Q=Q[u]; r=top(S,Q); H=Q[np.isnan(r)]
for e in(1.6,-.9): H=H[np.isnan(top(S,H+np.array([0,e,0])))]   # 道ごと 3m くらいまで上げ下げした所は穴ではない
print("前の面の升",len(Q),"穴 m2",len(H)/4)
# つながりごと: 0.75m2 未満は見えないので残す。まわりの新しい面の高さとつなぐ
G=collections.defaultdict(list)
for x,y,z in H: G[int(np.floor(x*2)),int(np.floor(z*2))].append(y)
seen=set(); comps=[]
for c in G:
    if c in seen: continue
    st=[c]; seen.add(c); q=[]
    while st:
        a=st.pop(); q.append(a)
        for e in((1,0),(-1,0),(0,1),(0,-1)):
            b=(a[0]+e[0],a[1]+e[1])
            if b in G and b not in seen and abs(G[b][0]-G[a][0])<.5: seen.add(b); st.append(b)
    if len(q)>=3: comps.append(q)
print("穴のまとまり",len(comps),"m2",sum(map(len,comps))/4); N={}   # 節（0.5m）
for ci,q in enumerate(comps):
    for a in q:
        for i in(0,1):
            for j in(0,1): N.setdefault((ci,a[0]+i,a[1]+j),[]).append(G[a][0])
K=list(N); Y0=np.array([np.mean(N[k_]) for k_ in K]); P=np.array([[k_[1]/2,0,k_[2]/2] for k_ in K]); P[:,1]=Y0
bd=np.stack([top(S,P+np.array([dx,0,dz])) for dx,dz in((.3,0),(-.3,0),(0,.3),(0,-.3),(.05,.05),(-.05,-.05))],1); hs=np.isfinite(bd).any(1); by=np.nanmedian(np.where(np.isfinite(bd),bd,np.nan),axis=1); near=hs&(np.abs(by-Y0)<1.6); ix={k_:i for i,k_ in enumerate(K)}; Y=np.where(near,by-.03,np.nan); d=np.where(near,by-.03-Y0,0.)
cm={}
for i,k_ in enumerate(K):
    if near[i]: cm.setdefault(k_[0],[]).append(d[i])
d=np.array([d[i] if near[i] else (np.median(cm[k_[0]]) if k_[0] in cm else 0.) for i,k_ in enumerate(K)]); nb=np.array([[ix.get((k_[0],k_[1]+a,k_[2]+b),i) for a,b in((1,0),(-1,0),(0,1),(0,-1))] for i,k_ in enumerate(K)])
for _ in range(150): e=d[nb].mean(1); d=np.where(near,d,e)
Y=Y0+d; J=json.load(open(ND+"/roadfix.json")); kq=J["kq"]; n=0; ar=0; W=[]
for ci,q in enumerate(comps):
    if ci not in cm: continue   # まわりに面が無い（道ごと無くなった所）
    qs=set(q); used=set(); q=sorted(q)
    for a in q:
        if a in used: continue
        l=1; g=lambda i,j:Y[ix[(ci,i,j)]]
        while (a[0]+l,a[1]) in qs and (a[0]+l,a[1]) not in used and l<8:
            j=a[0]+l+1; f=lambda s:(abs(g(a[0],a[1]+s)+(g(j,a[1]+s)-g(a[0],a[1]+s))*np.arange(1,l+1)/(l+1)-np.array([g(a[0]+t,a[1]+s) for t in range(1,l+1)])).max()<.03)
            if not(f(0) and f(1)): break
            l+=1
        for t in range(l): used.add((a[0]+t,a[1]))
        c=[(a[0],a[1]),(a[0]+l,a[1]),(a[0]+l,a[1]+1),(a[0],a[1]+1)]; h=[g(*t) for t in c]
        if max(h)-min(h)>.38: continue
        x,z=a[0]/2+.1,a[1]/2+.1; tx,tz=int(np.floor(x/800)),int(np.floor(z/800)); ox,oz=tx*800+400,tz*800+400; F="road@%d_%d"%(tx,tz); p0=(round((c[0][0]/2-ox)*100),round(h[0]*1000),round((c[0][1]/2-oz)*100)); r_=list(p0)
        for (u,v),y in zip(c[1:],h[1:]): r_+=[round((u/2-ox)*100)-p0[0],round(y*1000)-p0[1],round((v/2-oz)*100)-p0[2]]
        if "fix" in sys.argv: kq.setdefault(F,[]).extend(int(t) for t in r_)
        n+=1; ar+=l/4
    W.append((len(q)/4,int(q[0][0]/2),int(q[0][1]/2)))
print("板",n,"m2",ar,sorted(W,reverse=True)[:30])
if "fix" in sys.argv: json.dump(J,open(ND+"/roadfix.json","w"),separators=(",",":"),ensure_ascii=False)
