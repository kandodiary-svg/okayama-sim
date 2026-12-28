"""road_dem.bin の 1m の面のうち、今の路面が車線と合っている点を 0.3m 以上 上下へ引っぱる升を外す: python3 fitveto.py ND LANEFACE.npz（fit.py に渡したのと同じ）"""
import sys,zlib,numpy as np
ND,LF=sys.argv[1:3]; q=np.load(LF); P,B=q['P'],q['B']; P=P[(np.abs(B[:,0])<.15)&(B[:,1]<.15)]; F=ND+'/road_dem.bin'; b=zlib.decompress(open(F,'rb').read()); n=int(np.frombuffer(b[:4],'<i4')[0]); o=4; T={}; L=[]
for l in range(n):
    h=[int(v) for v in np.frombuffer(b[o:o+20],'<i4')]; m=h[2]*h[3]; e=o+20+2*m+(m+7)//8; a=o+20
    L.append([b[o:e],h,None,None])
    if h[4]==1: L[-1][2]=np.frombuffer(b[a:a+2*m],'<i2').reshape(h[3],h[2]).astype(int).cumsum(1)/100; L[-1][3]=np.unpackbits(np.frombuffer(b[a+2*m:e],'u1'))[:m].reshape(h[3],h[2]).copy(); T.setdefault((h[0]//64,h[1]//64),[]).append(l)
    o=e
tk=np.floor(P[:,0]/64).astype(int)*4096+np.floor(P[:,2]/64).astype(int); od=np.argsort(tk,kind='stable'); tk=tk[od]; tot=0
for (a,c),ls in T.items():
    k=a*4096+c; e=od[np.searchsorted(tk,k):np.searchsorted(tk,k,'right')]
    if not len(e): continue
    fx=P[e,0]-a*64; fz=P[e,2]-c*64; i=np.minimum(fx.astype(int),63); j=np.minimum(fz.astype(int),63); tx=fx-i; tz=fz-j; J=np.stack([j,j,j+1,j+1]); I=np.stack([i,i+1,i,i+1])
    for it in range(30):
        bd=np.full(len(e),9.); bl=np.zeros(len(e),int)
        for l in ls:
            H,V=L[l][2:]; Q=H[J,I]; ok=(V[J,I]>0).all(0)&(np.ptp(Q,0)<=.605); D=(Q[0]*(1-tx)+Q[1]*tx)*(1-tz)+(Q[2]*(1-tx)+Q[3]*tx)*tz-P[e,1]; r=ok&(np.abs(D)<np.abs(bd)); bd[r]=D[r]; bl[r]=l
        w=np.nonzero((np.abs(bd)>.3)&(np.abs(bd)<1.75))[0]
        if not len(w): break
        for l in ls:
            u=w[bl[w]==l]
            if not len(u): continue
            H,V=L[l][2:]; z=np.abs(H[J[:,u],I[:,u]]-P[e[u],1]).argmax(0); V[J[z,u],I[z,u]]=0; tot+=len(u)
out=[b[:4]]
for raw,h,H,V in L: out.append(raw if V is None else raw[:20+2*h[2]*h[3]]+np.packbits(V.ravel()).tobytes())
open(F,'wb').write(zlib.compress(b''.join(out),9)); print('外した升の角',tot)
