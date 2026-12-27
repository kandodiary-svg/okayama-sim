"""白線の高さを、元の路面の同じ段に合わせる（ゲームは路面と白線を同じだけ持ち上げるので、持ち上げた後の高さで置くと二重に上がる）:
python3 marklift.py DATA RAW.npz SHOWN.npz [fix]   RAW: 元の路面 SHOWN: 画面に出る路面。白線の置きたい高さ（今の y）に近い SHOWN の段を選び、下から数えて同じ番目の RAW の段へ置く"""
import sys,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl/rn"]; import marksio
A=marksio.load(_a[1]); X=A.reshape(-1,3); G=4.; x0=z0=-8300.; NX=5000
def hits(NP,flt):
    z=np.load(NP); k=flt(z); R=z["v"][k].astype(np.float64); lo=np.floor((R[...,[0,2]].min(1)-[x0,z0])/G).astype(int); hi=np.floor((R[...,[0,2]].max(1)-[x0,z0])/G).astype(int); w=hi-lo+1; c=w[:,0]*w[:,1]; I=np.repeat(np.arange(len(R)),c); kk=np.arange(len(I))-np.repeat(np.cumsum(c)-c,c); cell=(lo[I,1]+kk//w[I,0])*NX+lo[I,0]+kk%w[I,0]; o=np.argsort(cell,kind="stable"); cell=cell[o]; I=I[o]
    C=(A.mean(1,keepdims=True)*.04+A*.96).reshape(-1,3); pc=np.floor((C[:,2]-z0)/G).astype(int)*NX+np.floor((C[:,0]-x0)/G).astype(int); a=np.searchsorted(cell,pc); b=np.searchsorted(cell,pc,"right"); P=[];H=[]
    for j in range(int((b-a).max())):
        q=np.nonzero(a+j<b)[0]
        if not len(q): break
        t=R[I[a[q]+j]]; p=C[q]; A_,B_,C_=t[:,0],t[:,1],t[:,2]; d=(B_[:,2]-C_[:,2])*(A_[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(A_[:,2]-C_[:,2]); d=np.where(np.abs(d)<1e-9,1e-9,d); u=((B_[:,2]-C_[:,2])*(p[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(p[:,2]-C_[:,2]))/d; v=((C_[:,2]-A_[:,2])*(p[:,0]-C_[:,0])+(A_[:,0]-C_[:,0])*(p[:,2]-C_[:,2]))/d; s=1-u-v; i=(u>-.002)&(v>-.002)&(s>-.002); P.append(q[i]); H.append((u*A_[:,1]+v*B_[:,1]+s*C_[:,1])[i])
    P=np.concatenate(P);H=np.concatenate(H); o=np.lexsort((H,P)); P,H=P[o],H[o]; keep=np.r_[True,(P[1:]!=P[:-1])|(H[1:]-H[:-1]>.6)]; keep2=np.r_[keep[1:],True]; return P[keep2],H[keep2]   # 0.6m 以内は 1 つの段（上の面）
rp,rh=hits(_a[2],lambda z:(z["m"]==0)|(z["m"]==3)); sp,sh=hits(_a[3],lambda z:np.isin(z["k"],[0])|((z["k"]==3)&False))
N=len(X); ra=np.searchsorted(rp,np.arange(N+1)); sa=np.searchsorted(sp,np.arange(N+1)); nr=np.diff(ra); ns=np.diff(sa); new=X[:,1].copy(); st=dict(same=0,moved=0,count=0,far=0)
ks=np.repeat(np.arange(N),ns); d=np.abs(sh-X[ks,1]); best=np.full(N,1e9); np.minimum.at(best,ks,d); idx=np.full(N,-1); h=np.nonzero(d==best[ks])[0]; idx[ks[h]]=h-sa[ks[h]]
lift=np.zeros(N); ok=(nr==ns)&(nr>0)&(idx>=0)&(best<1.5); j=np.nonzero(ok)[0]; r=rh[ra[j]+idx[j]]; s_=sh[sa[j]+idx[j]]; lift[j]=s_-r; mv=np.abs(lift)>.12; tgt=np.full(N,np.nan); tgt[j]=r+.013
T=mv.reshape(-1,3).any(1)&~np.isnan(tgt.reshape(-1,3)).any(1); Y=tgt.reshape(-1,3); print("三角形",len(A),"段の数が合わない頂点",int(((nr!=ns)&(best<1e8)).sum()),"持ち上がる所の白線",int(T.sum()),"y の動き",np.percentile((X[:,1].reshape(-1,3)-Y)[T],[1,25,50,75,99]).round(2) if T.any() else "")
if len(_a)>4:
    A[T,:,1]=Y[T]; y=A[...,1]; bad=(y.max(1)-y.min(1))>.9; print("段をまたぐので消す",int((bad&T).sum())); A=A[~(bad&T)]; marksio.save(_a[1],A)
