"""歩道の三角形どうしが、同じ位置で上下に裂けている所を数える: python3 tear.py DUMP.npz…"""
import sys,numpy as np
for f in sys.argv[1:]:
    z=np.load(f); T=z["v"][z["m"]==1].reshape(-1,3,3); T=T[(np.ptp(T[:,:,1],1)<1)&(np.abs(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])[:,1])>.1)]; E=[]
    for a,b in((0,1),(1,2),(2,0)):   # 辺ごと（真ん中と高さ）
        E.append(np.c_[(T[:,a]+T[:,b])/2,np.hypot(*(T[:,a]-T[:,b])[:,[0,2]].T)])
    E=np.concatenate(E); k=np.round(E[:,0]*50).astype(np.int64)*10**7+np.round(E[:,2]*50).astype(np.int64); o=np.lexsort((E[:,1],k)); E=E[o];k=k[o]
    d=E[1:,1]-E[:-1,1]; m=(k[1:]==k[:-1])&(d>.2)&(d<1.6)&(np.abs(E[1:,3]-E[:-1,3])<.05); L=E[1:,3][m]; P=E[1:][m]
    c,i=np.unique(np.round(P[:,[0,2]]/20),axis=0,return_inverse=True); w=np.bincount(i.ravel(),L); q=np.argsort(-w)[:22]
    print(f,"裂け m",round(L.sum()),"場所",len(c),[((c[j]*20).astype(int).tolist(),round(w[j],1)) for j in q])
