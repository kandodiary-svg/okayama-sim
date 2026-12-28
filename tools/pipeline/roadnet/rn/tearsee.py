"""路面・歩道の裂けのうち、上から見える物: python3 tearsee.py DUMP.npz [OUT.json]"""
import sys,json,ctypes,subprocess,numpy as np
H="/home/claude/tl/rn/tearsee"; subprocess.run(["gcc","-O3","-w","-shared","-fPIC","-o","/tmp/w/tearsee.so",H+".c","-lm"],check=True); C=ctypes.CDLL("/tmp/w/tearsee.so"); ip=lambda a:a.ctypes.data_as(ctypes.c_void_p)
f=sys.argv[1]; z=np.load(f); V=z["v"].reshape(-1,3,3); M=z["m"]; S=np.ascontiguousarray(V[M<=3],dtype="f4"); R=[]
for mt,nm in((0,"路面"),(1,"歩道")):
    T=V[M==mt]; T=T[(np.ptp(T[:,:,1],1)<1)&(np.abs(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])[:,1])>.06)].astype("f8"); E=[]
    for a,b in((0,1),(1,2),(2,0)): E.append(np.c_[(T[:,a]+T[:,b])/2,T[:,b]-T[:,a]])
    E=np.concatenate(E); k=np.round(E[:,0]*50).astype(np.int64)*10**7+np.round(E[:,2]*50).astype(np.int64); o=np.lexsort((E[:,1],k)); E=E[o];k=k[o]; L=np.hypot(E[:,3],E[:,5])
    d=E[1:,1]-E[:-1,1]; m=(k[1:]==k[:-1])&(d>.15)&(d<1.6)&(np.abs(L[1:]-L[:-1])<.05)&(L[1:]>.3); G=E[1:][m]; l=L[1:][m]; _,u=np.unique(k[1:][m],return_index=True); G=G[u]; l=l[u]
    n=np.c_[G[:,5],-G[:,3]]/l[:,None]*.1; q=np.concatenate([np.c_[G[:,0]+s*n[:,0],G[:,1],G[:,2]+s*n[:,1]] for s in(1,-1)]); q=np.ascontiguousarray(q); r=np.zeros(len(q)); C.top(ctypes.c_long(len(S)),ip(S),ctypes.c_long(len(q)),ip(q),ip(r)); a,b=r[:len(G)],r[len(G):]
    j=np.abs(a-b); s=(j>.15)&(a>-1e8)&(b>-1e8); c,i=np.unique(np.round(G[s][:,[0,2]]/20),axis=0,return_inverse=True); w=np.bincount(i.ravel(),l[s]); o=np.argsort(-w)
    print(nm,"裂け m",round(l.sum()),"見える裂け m",round(l[s].sum()),"場所",len(c),"3m 以上の場所",int((w>3).sum()),[((c[t]*20).astype(int).tolist(),round(float(w[t]),1)) for t in o[:14]]); R+=[[nm]+np.round(g,2).tolist()+[round(float(x),2),round(float(y),2)] for g,x,y in zip(G[s][:,:3],l[s],j[s])]
if len(sys.argv)>2: json.dump(R,open(sys.argv[2],"w"))
