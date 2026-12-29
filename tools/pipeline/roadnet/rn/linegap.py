"""前の線に沿って 25cm おきに見て、新しい線がとぎれた所を数え、前の三角形で戻す（高さも見る）: python3 linegap.py 前のND ND [fix] [KEEP=x0,z0,x1,z1 …]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio, markwidth as mw
O,D=sys.argv[1:3]; A=marksio.load(O); B=marksio.load(D); KP=[tuple(map(float,a[5:].split(","))) for a in sys.argv if a.startswith("KEEP=")]; H=1.2
def sh(T,ph): U=T.copy(); U[:,:,0]+=20000*(np.floor(T[:,:,1].mean(1)/H+ph)+3)[:,None]; return U
L,j,d,w=mw.prep(A); ky=lambda T:np.round(T.mean(1)*100).astype(np.int64)@np.array([1,10**7,10**14//7]); same=np.isin(ky(A),ky(B)); t=np.nonzero((w>.04)&(L.max(1)>.3)&~same)[0]; print('変わった三角形',len(t))   # 同じ三角形が残っていれば見ない
X_=np.unique((np.floor(A[t].mean(1)[:,0]/16).astype(np.int64)+10000)*100000+np.floor(A[t].mean(1)[:,2]/16).astype(np.int64)+50000); nr=lambda T:np.any([np.isin((np.floor(T.mean(1)[:,0]/16).astype(np.int64)+a+10000)*100000+np.floor(T.mean(1)[:,2]/16).astype(np.int64)+b+50000,X_) for a in(-1,0,1) for b in(-1,0,1)],0); Bn=B[nr(B)]; An=A[nr(A)]; l=L[t,j[t]]; n=np.maximum(1,np.ceil(l/.4).astype(int)); I=np.repeat(np.arange(len(t)),n); f=(np.arange(len(I))-np.repeat(np.cumsum(n)-n,n)+.5)/n[I]
gap=np.ones(len(I),bool); own=np.zeros(len(I),bool)
for ph in(0,.5):
    p=sh(A,ph); q=sh(Bn,ph); pn=sh(An,ph); e=p[t,j[t]][:,[0,2]]; c=p[t].mean(1)[:,[0,2]]; x=e[I]+d[t][I]*(l[I]*f)[:,None]
    # 三角形の中へ寄せる: 長い辺から、向かいの角へ向けて、その場所の幅の半分だけ
    W,C,_,_=mw.profile(q,x,d[t][I]); Wo,_,_,_=mw.profile(pn,x,d[t][I]); own|=Wo>.1; gap&=~((W>.05)&(np.maximum(np.abs(C)-W/2,0)<.22))
gap&=own   # もとが細い切れ端だった所は戻さない
bad=np.bincount(I,gap*l[I]/n[I],len(t)); r=t[bad>.35]; c=A[r].mean(1)
for a in KP: m=(c[:,0]>a[0])&(c[:,2]>a[1])&(c[:,0]<a[2])&(c[:,2]<a[3]); r=r[~m]; c=c[~m]
G={}
for p,b in zip(c,np.bincount(I,gap*l[I]/n[I],len(t))[np.searchsorted(t,r)]): k=(round(p[0]/40)*40,round(p[2]/40)*40); G[k]=G.get(k,0)+b/2
print("とぎれた所の三角形",len(r),"長さ m",round(sum(G.values())),[(k,round(float(v),1)) for k,v in sorted(G.items(),key=lambda q:-q[1])[:20]])
if "fix" in sys.argv: marksio.save(D,np.concatenate([B,A[r]]))
