"""歩道や島の上に半分以上乗っている白線の三角形を消す: python3 offwalk.py DATA SHOWN.npz [fix]"""
import sys,numpy as np; a_=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
D,N=a_[1:3]; B=marksio.load(D); A=B.astype(np.float64); z=np.load(N); V=z["v"]; M=z["m"]; K=z["k"]; o={}
S=[A.mean(1)]+[A.mean(1)*.4+A[:,i]*.6 for i in range(3)]; P=np.concatenate(S); src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
for nm,m in(("road",(M==0)),("walk",(M==1)|(M==2)&(K==1))): g=dict(R=V[m].astype(np.float64),P=P,np=np); exec(src,g); o[nm]=g["mx"].reshape(4,-1)
on=(o["walk"]>-1e8)&(np.abs(o["walk"])<.45)&(o["walk"]>o["road"]+.05); k=on.sum(0)>=2; ar=np.abs(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0])[:,1])/2; print("白線",len(B),"消す",int(k.sum()),"m2",round(float(ar[k].sum()),1))
if len(a_)>3: marksio.save(D,B[~k])
