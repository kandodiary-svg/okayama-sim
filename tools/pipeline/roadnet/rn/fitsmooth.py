"""1m の面の中で、となりの角と 0.45m 以上ちがう急な所を、車線のそばの角を動かさずになだらかにする: python3 fitsmooth.py ND
（高さの違う道が並ぶ所で、面の升が 0.6m を超えて使われず、ぎざぎざの崖になっていた (1331,530)）"""
import sys,zlib,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND=sys.argv[1]; F=ND+"/road_dem.bin"; b=zlib.decompress(open(F,"rb").read()); n=int(np.frombuffer(b[:4],"<i4")[0]); o=4; T=ln.load(ND); P=[]
for kd in("lanes","conns"):
    for l in T[kd]:
        if l.get("na"): continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]>.3: q=np.arange(0,s[-1],.7); P.append(np.stack([np.interp(q,s,p[:,k]) for k in range(3)],1))
P=np.vstack(P); g=lambda x,z:np.floor(x/64).astype(np.int64)*4096+np.floor(z/64).astype(np.int64); k=g(P[:,0],P[:,2]); od=np.argsort(k,kind="stable"); P=P[od]; k=k[od]; out=[b[:4]]; c0=c1=nt=0
def D(a): m=np.zeros_like(a); m|=a; m[1:]|=a[:-1]; m[:-1]|=a[1:]; r=m.copy(); r[:,1:]|=m[:,:-1]; r[:,:-1]|=m[:,1:]; return r
for l in range(n):
    h=[int(v) for v in np.frombuffer(b[o:o+20],"<i4")]; m=h[2]*h[3]; e=o+20+2*m+(m+7)//8; raw=b[o:e]; o=e
    if h[4]!=1: out.append(raw); continue
    H=np.frombuffer(raw[20:20+2*m],"<i2").reshape(h[3],h[2]).astype(int).cumsum(1)/100.; V=np.unpackbits(np.frombuffer(raw[20+2*m:],"u1"))[:m].reshape(h[3],h[2])>0; full=V[:-1,:-1]&V[1:,:-1]&V[:-1,1:]&V[1:,1:]
    pt=np.maximum(np.maximum(H[:-1,:-1],H[1:,:-1]),np.maximum(H[:-1,1:],H[1:,1:]))-np.minimum(np.minimum(H[:-1,:-1],H[1:,:-1]),np.minimum(H[:-1,1:],H[1:,1:])); st=full&(pt>.5)
    if not st.any(): out.append(raw); continue
    c0+=int((full&(pt>.6)).sum()); fr=np.zeros_like(V); fr[:-1,:-1]|=st; fr[1:,:-1]|=st; fr[:-1,1:]|=st; fr[1:,1:]|=st
    for _ in range(3): fr=D(fr)
    fr&=V; fr[0]=fr[-1]=False; fr[:,0]=fr[:,-1]=False; hold=np.zeros_like(V); a=np.searchsorted(k,(h[0]//64)*4096+h[1]//64); z=np.searchsorted(k,(h[0]//64)*4096+h[1]//64,"right"); q=P[a:z]
    for dx in(-1,0,1,2):
        for dz in(-1,0,1,2):
            i=np.floor(q[:,0]).astype(int)+dx-h[0]; j=np.floor(q[:,2]).astype(int)+dz-h[1]; u=(i>=0)&(j>=0)&(i<h[2])&(j<h[3])&(np.hypot(i+h[0]-q[:,0],j+h[1]-q[:,2])<1.45); w=np.nonzero(u)[0]; w=w[np.abs(H[j[w],i[w]]-q[w,1])<.45]; hold[j[w],i[w]]=True
    fr&=~hold; X=H.copy(); Vp=np.pad(V,1); w=[Vp[:-2,1:-1],Vp[2:,1:-1],Vp[1:-1,:-2],Vp[1:-1,2:]]; cn=sum(t.astype(float) for t in w); ok=fr&(cn>=2)
    for _ in range(80): Q=np.pad(X,1); A=(Q[:-2,1:-1]*w[0]+Q[2:,1:-1]*w[1]+Q[1:-1,:-2]*w[2]+Q[1:-1,2:]*w[3])/np.maximum(cn,1); X[ok]=A[ok]
    pt=np.maximum(np.maximum(X[:-1,:-1],X[1:,:-1]),np.maximum(X[:-1,1:],X[1:,1:]))-np.minimum(np.minimum(X[:-1,:-1],X[1:,:-1]),np.minimum(X[:-1,1:],X[1:,1:])); c1+=int((full&(pt>.6)).sum()); nt+=1
    Hi=np.round(X*100).astype(int); d=Hi.copy(); d[:,1:]=np.diff(Hi,axis=1); out.append(raw[:20]+d.astype("<i2").tobytes()+raw[20+2*m:])
open(F,"wb").write(zlib.compress(b"".join(out),9)); print("層",nt,"使えない急な升",c0,"→",c1)
