"""前の版と上から見て同じ三角形の白線は、高さの数字も前の版のとおりに戻す（書き直しのたびの数 mm の下がりと、持ち上げを消す）。13cm より大きく違う物はそのまま: python3 markorig.py 前のND ND [fix] [KEEP=x0,z0,x1,z1 …]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
O,D=sys.argv[1:3]; KP=[tuple(map(float,a[5:].split(","))) for a in sys.argv if a.startswith("KEEP=")]; P=marksio.load(O).astype(float); A=marksio.load(D).astype(float)
kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64); ar=lambda T:np.abs((T[:,1,0]-T[:,0,0])*(T[:,2,2]-T[:,0,2])-(T[:,1,2]-T[:,0,2])*(T[:,2,0]-T[:,0,0]))/2
cx,cy=A.mean(1),P.mean(1); k=kk(cy); o=np.argsort(k,kind="stable"); k=k[o]; ax,ay=ar(A),ar(P); b=np.full(len(A),-1); s=np.full(len(A),1e9)
for u in(-.05,0,.05):
    for w in(-.05,0,.05):
        q=kk(cx+np.array([u,0,w])); p=np.searchsorted(k,q)
        for r in range(6): j=np.minimum(p+r,len(k)-1); t=o[j]; h=np.abs(cx[:,1]-cy[t,1]); g=(k[j]==q)&(np.hypot(cx[:,0]-cy[t,0],cx[:,2]-cy[t,2])<.03)&(np.abs(ax-ay[t])<.02+.05*ax)&(h<.13)&(h<s); s[g]=h[g]; b[g]=t[g]
g=b>=0
for q in KP: g&=~((cx[:,0]>q[0])&(cx[:,2]>q[1])&(cx[:,0]<q[2])&(cx[:,2]<q[3]))
I=np.nonzero(g)[0]; p=P[b[I]]; Y=np.stack([p[np.arange(len(I)),np.hypot(p[:,:,0]-A[I,v,0][:,None],p[:,:,2]-A[I,v,2][:,None]).argmin(1),1] for v in range(3)],1); d=Y-A[I,:,1]; print("同じ三角形",len(I),"/",len(A),"動かす高さ",np.round(np.percentile(d,[0,1,50,99,100]),3),"5mm 超",int((np.abs(d).max(1)>.005).sum()))
if "fix" in sys.argv: A[I,:,1]=Y; marksio.save(D,A)
