"""ribbon.py が引き直した時に消えてしまった線を、前の三角形で戻す: python3 ribback.py 前のND ND [fix]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio, markwidth as mw
O,D=sys.argv[1:3]; A=marksio.load(O); B=marksio.load(D); t,X,U=mw.pts(A); n=len(t); Wa,_,_,_=mw.profile(A,X,U); W,C,S,_=mw.profile(B,X,U); off=np.where(W>0,np.maximum(np.abs(C)-W/2,0),9); gone=(off>.10)&(Wa>.06); g=gone[:n].astype(int)+gone[n:2*n]+gone[2*n:]; L,j,d,w=mw.prep(A); l=L[t].max(1)
R=t[g>=2]; print("見えなくなった線の三角形",len(R),"長さ m",round(float(l[g>=2].sum()/2)))
# つながって 0.8m 以上ある物だけ戻す（切れ端は戻さない）
P=A[R].mean(1)[:,[0,2]]; k=np.round(P/1.5).astype(int); u,inv=np.unique(k,axis=0,return_inverse=True); s=np.bincount(inv.ravel(),weights=L[R].max(1)*np.maximum(w[R],0)); ok=(s[inv.ravel()]>.10); R=R[ok]; print("戻す",len(R)); print([np.round(p).tolist() for p in A[R].mean(1)[::max(1,len(R)//12),::2]])
if len(sys.argv)>3: marksio.save(D,np.concatenate([B,A[R]]))
