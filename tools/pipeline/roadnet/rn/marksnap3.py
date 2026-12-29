"""引き直した白線（前の版に同じ三角形が無い物）のうち、路面から 25〜80cm 離れていて、前の版ではそこに線が見えていた物を、路面の高さへ合わせる（app.js の applyMark は路面から 40cm を超えると消す）: python3 marksnap3.py 前のND ND 前のSHOWN SHOWN [fix] [KEEP=…]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w/rv/w"]; import marksio
from hit import S as Sc
O,D,FA,FB=sys.argv[1:5]; KP=[tuple(map(float,a[5:].split(","))) for a in sys.argv if a.startswith("KEEP=")]; P=marksio.load(O).astype(float); A=marksio.load(D).astype(float); kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64)
c=A.mean(1); k0=np.unique(np.concatenate([kk(P.mean(1)+np.array([u,0,w])) for u in(-.05,0,.05) for w in(-.05,0,.05)])); new=~np.isin(kk(c),k0)
for q in KP: new&=~((c[:,0]>q[0])&(c[:,2]>q[1])&(c[:,0]<q[2])&(c[:,2]<q[3]))
I=np.nonzero(new)[0]; s=Sc(FB); so=Sc(FA)
def surf(X):
    i,j,y=s.q(X[:,[0,2]]); m=(s.m[j]!=4)&(s.up[j]>.5); i,y=i[m],y[m]; e=X[i,1]-y; d=np.full(len(X),9.); o=np.argsort(-np.abs(e),kind="stable"); d[i[o]]=e[o]; return d
d=surf(c[I]); I=I[(np.abs(d)>.25)&(np.abs(d)<.8)]; v=np.stack([surf(A[I,k]) for k in range(3)],1); ok=(np.abs(v)<1.).all(1); I=I[ok]; v=v[ok]; Y=A[I,:,1]-v
i,j,y=so.q(c[I][:,[0,2]]); y0=Y.mean(1); g=(so.m[j]==4)&(np.abs(y-y0[i])<.25); see=np.zeros(len(I),bool); see[i[g]]=True; I,Y=I[see],Y[see]+.013; t=A[I]; print("引き直した三角形",int(new.sum()),"路面へ合わせる",len(I),"m2",round(float((np.abs(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])[:,1])/2).sum()),1))
if "fix" in sys.argv: A[I,:,1]=Y; marksio.save(D,A)
