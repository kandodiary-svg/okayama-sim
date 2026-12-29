exec(open('/tmp/w/pud2.py').read().split('print("最も')[0])
import sys; sys.path[:0]=["/tmp/w/rv/w"]; from hit import S as Sc
a,b=np.nonzero(k); o=np.arange(4)+.5; ox,oz=np.meshgrid(o,o); X=(x0+4*b[:,None]+ox.ravel()).ravel(); Z=(z0+4*a[:,None]+oz.ravel()).ravel()
A=np.repeat(a,16); B=np.repeat(b,16); u=np.tile(ox.ravel()/4,len(a)); v=np.tile(oz.ravel()/4,len(a)); g0,g1,g2,g3=G[A,B],G[A,B+1],G[A+1,B],G[A+1,B+1]
h=np.where(u+v<=1,g0+(g1-g0)*u+(g2-g0)*v,g3+(g2-g3)*(1-u)+(g1-g3)*(1-v)); w=y[A,B]; q=h<w-.005; X,Z,w,h=X[q],Z[q],w[q],h[q]; print("水が地面より上の点(1m升)",len(X))
s=Sc("/tmp/me/v11.npz"); cov=np.zeros(len(X),bool)
for i in range(0,len(X),400000):
    P=np.c_[X[i:i+400000],Z[i:i+400000]]; qi,ti,yy=s.q(P); t=(s.m[ti]<=3)&(yy>w[i+qi]); cov[i+qi[t]]=True
print("舗装・橋の下",int(cov.sum())); Xc,Zc=X[cov],Z[cov]; X,Z,w,h=X[~cov],Z[~cov],w[~cov],h[~cov]
W1,H1=nx*4,nz*4; I=np.zeros((H1,W1),bool); I[(Z-z0).astype(int),(X-x0).astype(int)]=True
import ctypes,subprocess
open("/tmp/w/cc8.c","w").write("""#include <stdlib.h>
void cc8(const unsigned char*I,int*L,int H,int W){int*st=malloc(sizeof(int)*(size_t)H*W);int n=0;for(long p=0;p<(long)H*W;p++){if(!I[p]||L[p])continue;n++;int t=0;st[t++]=p;L[p]=n;while(t){int q=st[--t];int r=q/W,c=q%W;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){int rr=r+a,cc=c+b;if(rr<0||cc<0||rr>=H||cc>=W)continue;long e=(long)rr*W+cc;if(I[e]&&!L[e]){L[e]=n;st[t++]=e;}}}}free(st);}""")
subprocess.check_call(["gcc","-O2","-shared","-fPIC","-o","/tmp/w/cc8.so","/tmp/w/cc8.c"]); lb=ctypes.CDLL("/tmp/w/cc8.so")
Lb=np.zeros((H1,W1),np.int32); lb.cc8(I.astype(np.uint8).ctypes.data_as(ctypes.c_void_p),Lb.ctypes.data_as(ctypes.c_void_p),H1,W1); r,c_=np.nonzero(I); lab=Lb[r,c_]
C=np.zeros((H1,W1),bool); C[(Zc-z0).astype(int),(Xc-x0).astype(int)]=True; D_=C.copy()
for _ in range(3): D_[1:]|=D_[:-1].copy(); D_[:-1]|=D_[1:].copy(); D_[:,1:]|=D_[:,:-1].copy(); D_[:,:-1]|=D_[:,1:].copy()
u_,inv,cnt=np.unique(lab,return_inverse=True,return_counts=True); print("見える水のかたまり",len(cnt),[(a_,int(((cnt>=a_)&(cnt<b_)).sum()),int(cnt[(cnt>=a_)&(cnt<b_)].sum())) for a_,b_ in((1,5),(5,15),(15,30),(30,60),(60,120),(120,300),(300,1000),(1000,1e9))])
cut=np.bincount(inv,D_[r,c_])>0; print("60m2 未満のうち舗装に切られていない物",int((~cut&(cnt<60)).sum()),int(cnt[~cut&(cnt<60)].sum()))
np.savez("/tmp/w/pud3.npz",cut=cut,r=r,c=c_,inv=inv,cnt=cnt)
cx=np.bincount(inv,c_)/cnt+x0+.5; cz=np.bincount(inv,r)/cnt+z0+.5; q=np.hypot(cx-1700,cz-2800)<70; print([(round(p),round(e),int(n_)) for p,e,n_ in zip(cx[q],cz[q],cnt[q])])
