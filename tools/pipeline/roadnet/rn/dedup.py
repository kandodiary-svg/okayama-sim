"""同じ場所に重なって描かれた白線の三角形を 1 枚にする（高さが車線に近い方を残す）: python3 dedup.py DATA [fix]"""
import sys,numpy as np; _a=sys.argv[:]; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio,ln
from collections import defaultdict
D=_a[1]; src=open("/home/claude/tl/rn/floatfix.py").read().split("z=np.load(NP_)")[0]; sys.argv=["x",D,""]; exec(src)
B=marksio.load(D); c=B.mean(1); g=defaultdict(list)
for i,(x,z) in enumerate(np.round(c[:,[0,2]]/.25).astype(int)): g[(x,z)].append(i)
dl=np.abs(lane(c)); dl=np.where(np.isnan(dl),5,dl); kill=np.zeros(len(B),bool); n=[0,0]
for (x,z),I in g.items():
    N=[j for a in(0,1) for b in(-1,0,1) if (a,b)>(0,0) for j in g.get((x+a,z+b),())]
    if len(I)<2 and not N: continue
    for q,i in enumerate(I):
        for j in I[q+1:]+N:
            if kill[i] or kill[j] or abs(c[i,0]-c[j,0])>.12 or abs(c[i,2]-c[j,2])>.12 or abs(c[i,1]-c[j,1])>2.5: continue
            if np.hypot(B[i][:,None,0]-B[j][None,:,0],B[i][:,None,2]-B[j][None,:,2]).min(1).max()<.2 and np.hypot(B[j][:,None,0]-B[i][None,:,0],B[j][:,None,2]-B[i][None,:,2]).min(1).max()<.2: kill[i if dl[i]>dl[j] else j]=True; n[int(abs(c[i,1]-c[j,1])>.03)]+=1
print("白線の三角",len(B),"消す",int(kill.sum()),"同じ高さ",n[0],"高さが違う",n[1])
if len(_a)>2: marksio.save(D,B[~kill])
