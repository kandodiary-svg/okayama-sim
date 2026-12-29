"""前の版と同じ三角形なのに、画面に出る高さだけが変わった白線を、前の高さへ合わせる: python3 marklevel.py ND SHOWN.npz 前のSHOWN.npz [fix] [KEEP=x0,z0,x1,z1 …]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
ND,F,O=sys.argv[1:4]; KP=[tuple(map(float,a[5:].split(","))) for a in sys.argv if a.startswith("KEEP=")]
def mk(f): z=np.load(f); return z["v"].reshape(-1,3,3)[z["m"]==4].astype(float)
N,P=mk(F),mk(O); A=marksio.load(ND).astype(float)
kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64)
ar=lambda T:np.abs((T[:,1,0]-T[:,0,0])*(T[:,2,2]-T[:,0,2])-(T[:,1,2]-T[:,0,2])*(T[:,2,0]-T[:,0,0]))/2
def match(X,Y,dy):
    """X の三角形ごとに、上から見て同じ Y の三角形（高さは dy 以内でいちばん近い物）"""
    cx,cy=X.mean(1),Y.mean(1); k=kk(cy); o=np.argsort(k,kind="stable"); k=k[o]; ax,ay=ar(X),ar(Y); b=np.full(len(X),-1); s=np.full(len(X),1e9)
    for u in(-.05,0,.05):
        for w in(-.05,0,.05):
            q=kk(cx+np.array([u,0,w])); p=np.searchsorted(k,q)
            for r in range(6): j=np.minimum(p+r,len(k)-1); t=o[j]; h=np.abs(cx[:,1]-cy[t,1]); g=(k[j]==q)&(np.hypot(cx[:,0]-cy[t,0],cx[:,2]-cy[t,2])<.04)&(np.abs(ax-ay[t])<.02+.05*ax)&(h<dy)&(h<s); s[g]=h[g]; b[g]=t[g]
    return b
i=match(A,N,4.); h=i>=0; j=np.full(len(A),-1); j[h]=match(N[i[h]],P,3.); h&=j>=0; I=np.nonzero(h)[0]; D=np.zeros((len(I),3))
for v in range(3):
    x=A[I,v]; n=N[i[I]]; p=P[j[I]]; a=np.hypot(n[:,:,0]-x[:,None,0],n[:,:,2]-x[:,None,2]).argmin(1); b=np.hypot(p[:,:,0]-x[:,None,0],p[:,:,2]-x[:,None,2]).argmin(1); r=np.arange(len(I)); D[:,v]=p[r,b,1]-n[r,a,1]
c=A[I].mean(1); g=(np.abs(D).max(1)>.1)|(D.min(1)>.008)   # 0.8cm: 書き直すたびに少しずつ下がる分も戻す（前より低い物だけ）
for q in KP: g&=~((c[:,0]>q[0])&(c[:,2]>q[1])&(c[:,0]<q[2])&(c[:,2]<q[3]))
G={}
for p,d,l in zip(c[g],D[g].mean(1),ar(A[I[g]])): k=(round(p[0]/20)*20,round(p[2]/20)*20); e=G.setdefault(k,[0,0]); e[0]+=l; e[1]+=d*l
print("同じ三角形",len(I),"/",len(A),"高さが 10cm 超ちがう",int(g.sum()),"m2",round(ar(A[I[g]]).sum(),1),[(k,round(v[0],2),round(v[1]/max(v[0],1e-9),2)) for k,v in sorted(G.items(),key=lambda t:-t[1][0])[:24]])
if "fix" in sys.argv:
    A[I[g],:,1]+=D[g]; marksio.save(ND,A); u=[a[4:] for a in sys.argv if a.startswith("OUT=")]
    if u: z=np.load(F); v=z["v"].reshape(-1,3,3).copy(); M=np.nonzero(z["m"]==4)[0]; v[M[i[I[g]]],:,1]+=D[g].mean(1)[:,None].astype("f4"); np.savez(u[0],v=v,m=z["m"],k=z["k"])
