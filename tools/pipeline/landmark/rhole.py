# 屋根の抜け: 0.5 m の升目ごとに、壁に囲まれた一番上の高さに屋根があるかを見る
import json,sys,math,numpy as np
S=json.load(open(sys.argv[1])); ids=set(sys.argv[2:]); out=[]
for s in S:
    sh=s.get('sh')
    if not sh or (ids and s['id'] not in ids): continue
    w=np.array(sh['w'],float).reshape(-1,6)/100
    x0,z0,x1,z1=min(w[:,0].min(),w[:,2].min()),min(w[:,1].min(),w[:,3].min()),max(w[:,0].max(),w[:,2].max()),max(w[:,1].max(),w[:,3].max())
    d=0.3; X,Z=np.meshgrid(np.arange(x0+d/2,x1,d),np.arange(z0+d/2,z1,d))
    ys=sorted(set(np.round(np.r_[w[:,4],w[:,5]],1))); top=np.full(X.shape,-9.)
    for a,b in zip(ys,ys[1:]):
        if b-a<0.3: continue
        y=(a+b)/2; n=np.zeros(X.shape,int); c=np.zeros(X.shape[0],int)
        for q in w[(w[:,4]<y)&(w[:,5]>y)]:
            if q[1]==q[3]: continue
            up=(q[1]<=Z)&(Z<q[3]); dn=(q[3]<=Z)&(Z<q[1]); xi=q[0]+(Z-q[1])/(q[3]-q[1])*(q[2]-q[0]); n+=(up&(X<xi)).astype(int)-(dn&(X<xi)).astype(int); c+=up[:,0].astype(int)-dn[:,0].astype(int)
        n[c!=0]=0; top[n!=0]=b
    cov=np.full(X.shape,-9.)
    def tri(P,H):
        (ax,az),(bx,bz),(cx,cz)=P; D=(bx-ax)*(cz-az)-(cx-ax)*(bz-az)
        if abs(D)<1e-6: return
        i0,i1=max(0,int((min(ax,bx,cx)-x0)/d)-1),int((max(ax,bx,cx)-x0)/d)+2; j0,j1=max(0,int((min(az,bz,cz)-z0)/d)-1),int((max(az,bz,cz)-z0)/d)+2
        x=X[j0:j1,i0:i1]; z=Z[j0:j1,i0:i1]
        if not x.size: return
        u=((x-ax)*(cz-az)-(cx-ax)*(z-az))/D; v=((bx-ax)*(z-az)-(x-ax)*(bz-az))/D; m=(u>-.03)&(v>-.03)&(u+v<1.03); h=H[0]+u*(H[1]-H[0])+v*(H[2]-H[0]); c=cov[j0:j1,i0:i1]; c[m]=np.maximum(c[m],h[m])
    for r in sh['r']:
        p=np.array(r[1],float).reshape(-1,2)/100; I=r[2]
        for k in range(0,len(I),3): tri([p[I[k]],p[I[k+1]],p[I[k+2]]],[r[0]/100]*3)
    sl=sh.get('s')
    if sl:
        t=np.array(sl,float).reshape(-1,3,3)/100
        for q in t: tri([q[0,[0,2]],q[1,[0,2]],q[2,[0,2]]],q[:,1])
    h=(top>2.5)&(cov<top-1.0)&(cov<0)
    # 縁の 1 升は数えない
    e=h.copy(); e[1:]&=h[:-1]; e[:-1]&=h[1:]; e[:,1:]&=h[:,:-1]; e[:,:-1]&=h[:,1:]
    if e.sum()*d*d>1.5:
        j,i=np.nonzero(e); out.append((round(e.sum()*d*d,1),s['id'],s.get('n') or '','x %.1f..%.1f z %.1f..%.1f 高さ %.1f 屋根 %.1f'%(X[0,i.min()],X[0,i.max()],Z[j.min(),0],Z[j.max(),0],np.median(top[e]),np.median(cov[e]))))
out.sort(reverse=True)
for o in out: print(*o)
print(len(out))
