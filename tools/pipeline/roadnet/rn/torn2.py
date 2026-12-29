"""torn.py の結果から、目に見える破れだけを数える: となりの 0.5m 升と 6cm より大きくずれる所（段の縁）、面が 40cm 以内に無い穴、舗装でないかけら。
python3 torn2.py OUT.npz [LIST.json]"""
import sys,json,numpy as np
z=np.load(sys.argv[1]); K,H,st,d=z["K"],z["H"],z["st"],z["d"]; n=len(K)
h=np.where(d>-5,H+d,np.nan); deep=(d<-.4); bad=np.zeros(n,np.uint8); bad[deep]=1
key=(K[:,0]+20000)*100000+(K[:,1]+20000); o=np.argsort(key,kind="stable"); ks=key[o]
def nb(dx,dz):
    q=key+dx*100000+dz; i=np.searchsorted(ks,q); i=np.minimum(i,n-1); r=np.where(ks[i]==q,o[i],-1); j=np.minimum(i+1,n-1); r2=np.where(ks[j]==q,o[j],-1); a=np.abs(H[r]-H); b=np.abs(H[r2]-H); return np.where((r2>=0)&(b<a),r2,r)
J=np.zeros(n,bool)
for dx,dz in((1,0),(0,1)):
    r=nb(dx,dz); ok=(r>=0)&(np.abs(H[r]-H)<.6)&~deep&~deep[r]; e=ok&(np.abs(d[r]-d)>.06)&(np.abs(d[r]+H[r]-d-H)>.08); J|=e; J[r[e]]=True
bad[J&(bad==0)]=2; bad[(st==3)&(bad==0)]=3
print("穴 %.0f m2  段の縁 %.0f m2  かけら %.0f m2  全体 %.0f m2"%tuple([(bad==k).sum()*.25 for k in(1,2,3)]+[n*.25]))
B=K//24; u,inv=np.unique(B,axis=0,return_inverse=True); inv=inv.ravel(); c=np.stack([np.bincount(inv,bad==k)*.25 for k in(1,2,3)],1); s=c.sum(1); o=np.argsort(-s); print("12m 升 >=2m2",int((s>=2).sum()),">=5",int((s>=5).sum()),">=10",int((s>=10).sum()),">=20",int((s>=20).sum()))
print([(int(u[i][0]*12+6),int(u[i][1]*12+6),*c[i].round(1).tolist()) for i in o[:36]])
np.savez(sys.argv[1].replace(".npz","_b.npz"),bad=bad)
if len(sys.argv)>2: json.dump([[int(u[i][0]*12+6),int(u[i][1]*12+6),*c[i].round(2).tolist()] for i in o if s[i]>=2],open(sys.argv[2],"w"))
