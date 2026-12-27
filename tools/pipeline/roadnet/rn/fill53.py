"""国道53号の橋の上り口（x -18..24, z -632..-602）で、路面と歩道の間のすき間を板（kq）でふさぐ: python3 fill53.py DATA SHOWN.npz [fix]"""
import sys,json; sys.path[:0]=['/tmp/w']; import surf,numpy as np
D=sys.argv[1]; V,M,K=surf.load(sys.argv[2]); s=(np.abs(V[:,:,0]-3).min(1)<40)&(np.abs(V[:,:,2]+617).min(1)<30); V,M,K=V[s],M[s],K[s]
zs=np.arange(-634,-600,.05); xs=np.arange(-18,24.1,.5); ed=[]
for x in xs:
    y0=np.interp(x,[-32,0,46],[4.2,4.7,6.8]); P=np.c_[np.full(len(zs),x),np.full(len(zs),y0),zs]; r=surf.near(V,(M==0)|((M==2)&(K!=1))|(M==3),P); w=surf.near(V,(M==1)|((M==2)&(K==1)),P); r=np.where(abs(r)<1.,r+y0,np.nan); f=~np.isnan(r)|(abs(np.nan_to_num(w,nan=9))<1.2)
    g=[]; n=0
    while n<len(zs):
        if f[n]: n+=1; continue
        e=n
        while e+1<len(zs) and not f[e+1]: e+=1
        if n>0 and e<len(zs)-1 and .05<zs[e]-zs[n]+.1<1.8:
            a=r[max(0,n-6):n]; b=r[e+1:e+7]; ya=np.nanmean(a) if (~np.isnan(a)).any() else np.nan; yb=np.nanmean(b) if (~np.isnan(b)).any() else np.nan; ya=yb if np.isnan(ya) else ya; yb=ya if np.isnan(yb) else yb
            if not np.isnan(ya): g.append((zs[n]-.08,ya,zs[e]+.08,yb))
        n=e+1
    ed.append(g)
F=json.load(open(D+"/roadfix.json")); KP=F["kq"]; nq=0; ar=0
for i in range(len(xs)-1):
    for a in ed[i]:
        c=[b for b in ed[i+1] if b[0]<a[2]+.3 and b[2]>a[0]-.3]
        if not c: continue
        b=c[0]; Q=np.array([[xs[i]-.03,a[1],a[0]],[xs[i+1]+.03,b[1],b[0]],[xs[i+1]+.03,b[3],b[2]],[xs[i]-.03,a[3],a[2]]]); Q[:,1]-=.02
        for sg in(1,):
            fx,fz=int(Q[0,0]//800),int(Q[0,2]//800); f=f"road@{fx}_{fz}"; I=np.c_[np.round((Q[:,0]-fx*800-400)*100),np.round(Q[:,1]*1000),np.round((Q[:,2]-fz*800-400)*100)].astype(int); I[1:]-=I[0]
            assert f in F["trib"] or f in F["files"]; KP.setdefault(f,[]).extend(I.ravel().tolist()); nq+=1; ar+=.5*(a[2]-a[0]+b[2]-b[0])/2
print("板",nq,"m2",round(ar,1),[len(g) for g in ed][::8])
if "fix" in sys.argv: json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
