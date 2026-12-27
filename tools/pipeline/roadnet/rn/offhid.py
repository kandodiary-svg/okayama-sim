"""cenline.py が足した白線のうち、島や別の路面の下に隠れている三角形を消す: python3 offhid.py BASE(足す前) DATA SHOWN.npz [fix]"""
import sys,numpy as np; a_=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
O=marksio.load(a_[1]); B=marksio.load(a_[2]); z=np.load(a_[3]); V=z["v"]; M=z["m"]; A=B.astype(np.float64)
ky=lambda T:np.round(T.mean(1)[:,[0,2]]*20).astype(np.int64)@np.array([1,10**7]); old=set(ky(O).tolist()); k0=ky(B); new=np.array([not any(k+a+b*10**7 in old for a in(-1,0,1) for b in(-1,0,1)) for k in k0.tolist()])
I=np.nonzero(new)[0]; A=A[I]; S=[A.mean(1)]+[A.mean(1)*.4+A[:,i]*.6 for i in range(3)]; src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
g=dict(R=V[M<=3].astype(np.float64),P=np.concatenate(S),np=np); exec(src,g); h=g["mx"].reshape(4,-1); d=(h>.04).sum(0)>=3
e,f=A[:,1]-A[:,0],A[:,2]-A[:,0]; ar=abs(e[:,0]*f[:,2]-e[:,2]*f[:,0])/2; k=np.zeros(len(B),bool); k[I[d]]=True
print("足した線の三角",len(I),"m2",round(ar.sum()),"隠れている",int(d.sum()),"m2",round(ar[d].sum(),1))
if len(a_)>4: marksio.save(a_[2],B[~k])
