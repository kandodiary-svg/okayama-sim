"""marksnap2.py のあと、画面でかえって隠れた・浮いた白線の三角形だけを、直す前の高さへ戻す: python3 marksback.py BEFORE DATA SHOWN_AFTER.npz [fix]"""
import sys,numpy as np; a_=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
O=marksio.load(a_[1]).astype(np.float64); B=marksio.load(a_[2]).astype(np.float64); z=np.load(a_[3]); V=z["v"]; M=z["m"]
ky=lambda T:(np.round(T.mean(1)[:,[0,2]]*20).astype(np.int64)@np.array([1,10**7])).tolist(); kr=[a+b*10**7 for a in(-1,0,1) for b in(-1,0,1)]
A=V[M==4].astype(np.float64); P=np.concatenate([A.mean(1)]+[A.mean(1)*.4+A[:,i]*.6 for i in range(3)]); src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
g=dict(R=V[M<=3].astype(np.float64),P=P,np=np); exec(src,g); h=g["mx"].reshape(4,-1); bad=((h>.08)|((h<-.12)&(h>-1e8))).sum(0)>=2
S=set()
for k in np.array(ky(A))[bad].tolist(): S.update(k+r for r in kr)
from collections import defaultdict; D=defaultdict(list)
for i,k in enumerate(ky(O)): D[k].append(i)
n=0
for i,k in enumerate(ky(B)):
    if k not in S: continue
    c=[j for r in kr for j in D.get(k+r,()) if abs(O[j][:,[0,2]].mean(0)-B[i][:,[0,2]].mean(0)).max()<.06 and .015<abs(O[j][:,1].mean()-B[i][:,1].mean())<1.5]
    if len(c)!=1: continue
    o=O[c[0]]; p=min(((0,1,2),(1,2,0),(2,0,1),(0,2,1),(2,1,0),(1,0,2)),key=lambda q:abs(o[list(q)][:,[0,2]]-B[i][:,[0,2]]).sum()); B[i,:,1]=o[list(p)][:,1]; n+=1
print("隠れた・浮いた",int(bad.sum()),"戻した",n)
if len(a_)>4: marksio.save(a_[2],B)
