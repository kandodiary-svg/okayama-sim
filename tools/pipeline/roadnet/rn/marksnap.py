"""白線を路面の上にのせ直す: 路面の下に隠れる所・浮く所は、2m ごとに分けて、いちばん上の路面の 1.3cm 上へ: python3 marksnap.py DATA NPZ（NPZ は dec.py）[fix]"""
import sys; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import numpy as np,marksio
D=_a[1]; z=np.load(_a[2]); v,m=z["v"],z["m"]; R=v[(m<=3)|(m==5)|(m==9)|(m==8)]; g=2.0; x0,z0=R[...,0].min(),R[...,2].min(); nx=int((R[...,0].max()-x0)/g)+2
b=[((R[...,k].min(1)-o)//g).astype(int) for k,o in((0,x0),(2,z0))]; e=[((R[...,k].max(1)-o)//g).astype(int) for k,o in((0,x0),(2,z0))]
nn=(e[0]-b[0]+1)*(e[1]-b[1]+1); cnt=nn; T=np.repeat(np.arange(len(R)),cnt); off=np.arange(cnt.sum())-np.repeat(np.cumsum(cnt)-cnt,cnt); wx=(e[0]-b[0]+1)[T]; key=(b[1][T]+off//wx)*nx+b[0][T]+off%wx; o=np.argsort(key,kind="stable"); key=key[o]; T=T[o].astype(np.int32)
def surf(P,up=1.2):
    """点ごとに: 上にかぶさる路面のいちばん高い所（1.2m まで。無ければ -1e9）と、いちばん近い路面との差"""
    pk=((P[:,2]-z0)//g).astype(int)*nx+((P[:,0]-x0)//g).astype(int); u_,inv=np.unique(pk,return_inverse=True); lo=np.searchsorted(key,u_)[inv]; hi=np.searchsorted(key,u_,"right")[inv]; mx=np.full(len(P),-1e9); near=np.full(len(P),99.)
    for k in range(int((hi-lo).max())):
        q=np.nonzero(lo+k<hi)[0]
        if not len(q): break
        t=R[T[lo[q]+k]]; p=P[q]; a,b_,c=t[:,0],t[:,1],t[:,2]; d=(b_[:,2]-c[:,2])*(a[:,0]-c[:,0])+(c[:,0]-b_[:,0])*(a[:,2]-c[:,2]); d=np.where(np.abs(d)<1e-9,1e-9,d); u=((b_[:,2]-c[:,2])*(p[:,0]-c[:,0])+(c[:,0]-b_[:,0])*(p[:,2]-c[:,2]))/d; w=((c[:,2]-a[:,2])*(p[:,0]-c[:,0])+(a[:,0]-c[:,0])*(p[:,2]-c[:,2]))/d; s=1-u-w; i=(u>-1e-4)&(w>-1e-4)&(s>-1e-4); h=u*a[:,1]+w*b_[:,1]+s*c[:,1]-p[:,1]
        j=i&(h<up)&(h>-up); mx[q[j]]=np.maximum(mx[q[j]],h[j]); n=np.where(i,h,99); r=np.abs(n)<np.abs(near[q]); near[q[r]]=n[r]
    return mx,near
A=marksio.load(D); W=np.array([[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]); 
def look(A): P=(A[:,None]*W[None,:,:,None]).sum(2).reshape(-1,3); mx,nr=surf(P); mx=mx.reshape(-1,3); return (mx>.03).any(1),((mx<-.06)&(mx>-1e8)).any(1),mx
def rep(A,mx,w):
    a=(A[:,1]-A[:,0])[:,[0,2]]; b=(A[:,2]-A[:,0])[:,[0,2]]; ar=np.abs(a[:,0]*b[:,1]-a[:,1]*b[:,0])/2; print(w,"面積 m2: 3cm以上隠れる",round((ar*(mx>.03).mean(1)).sum()),"8cm",round((ar*(mx>.08).mean(1)).sum()),"6cm以上浮く",round((ar*((mx<-.06)&(mx>-1e8)).mean(1)).sum()),"路面なし",round((ar*(mx<-1e8).mean(1)).sum()))
hid,flt,mx=look(A); rep(A,mx,"前")
if len(_a)>3:
    bad=hid|flt; Q=[]
    for t in A[bad]:
        st=[t]
        while st:
            t=st.pop(); l=np.hypot(*(t-np.roll(t,-1,0))[:,[0,2]].T); k=int(l.argmax())
            if l[k]<2.0: Q.append(t); continue
            a,b_,c=t[k],t[(k+1)%3],t[(k+2)%3]; n=(a+b_)/2; st+=[np.stack([a,n,c]),np.stack([n,b_,c])]
    Q=np.array(Q); P=Q.reshape(-1,3).copy(); 
    # 頂点は少し内側で調べる
    I=(Q*.9+Q.mean(1,keepdims=True)*.1).reshape(-1,3); h,_=surf(I); ok=h>-1e8; P[ok,1]+=h[ok]+.013; Q=P.reshape(-1,3,3); y=Q[...,1]; Q=Q[(y.max(1)-y.min(1))<.9]
    A=np.concatenate([A[~bad],Q]); hid,flt,mx=look(A); rep(A,mx,"後"); print("直した後 隠れる",hid.sum(),"浮く",flt.sum(),"足した三角形",len(Q)-bad.sum()); marksio.save(D,A)
