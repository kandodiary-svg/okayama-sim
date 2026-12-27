"""歩道や島の上に半分以上乗っている白線の三角形を消す: python3 offwalk.py DATA SHOWN.npz [fix]"""
import sys,numpy as np; a_=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
D,N=a_[1:3]; B=marksio.load(D); A=B.astype(np.float64); z=np.load(N); V=z["v"]; M=z["m"].copy(); K=z["k"]; o={}
e=np.stack([V[:,1]-V[:,0],V[:,2]-V[:,1],V[:,0]-V[:,2]],1); ar_=np.abs(np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0])[:,1])/2; thin=(2*ar_/(np.linalg.norm(e,axis=2).max(1)+1e-9)<.03); M[thin&(M!=0)]=9      # つぶれた細長い三角形は歩道と数えない
S=[A.mean(1)]+[A.mean(1)*.4+A[:,i]*.6 for i in range(3)]; P=np.concatenate(S); src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
for nm,m in(("road",(M==0)),("walk",(M==1)|(M==2)&(K==1))): g=dict(R=V[m].astype(np.float64),P=P,np=np); exec(src,g); o[nm]=g["mx"].reshape(4,-1)
on=(o["walk"]>-1e8)&(np.abs(o["walk"])<.45)&(o["walk"]>o["road"]+.05); c=on.sum(0); k=c>=3; H={}
for i,t in enumerate(np.round(B[...,[0,2]]*50).astype(np.int64)):      # 辺を共にする相手（四角の片割れ）が車道の上なら、両方残す
    v=[tuple(q) for q in t]
    for a,b in((0,1),(1,2),(2,0)): H.setdefault(tuple(sorted((v[a],v[b]))),[]).append(i)
bad=[i for L in H.values() if len(L)==2 for i,j in(L,L[::-1]) if k[i] and c[j]<2]; k[bad]=False; ar=np.abs(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0])[:,1])/2; print("白線",len(B),"消す",int(k.sum()),"m2",round(float(ar[k].sum()),1))
if len(a_)>3: marksio.save(D,B[~k])
