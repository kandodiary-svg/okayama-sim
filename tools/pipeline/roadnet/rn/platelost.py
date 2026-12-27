"""前に見えていた白線（lost.py の lostP.npy）の上にかぶさった新しい板（kq）を外す: python3 platelost.py OLD DATA [fix]"""
import sys,json,numpy as np; O,D=sys.argv[1:3]; P=np.load("/tmp/w/lostP.npy"); from collections import defaultdict; G=defaultdict(list)
for p in P: G[int(p[0]//2),int(p[2]//2)].append(p)
F=json.load(open(D+"/roadfix.json")); F0=json.load(open(O+"/roadfix.json"))["kq"]; n=0
for f,a in F["kq"].items():
    fx,fz=map(int,f[5:].split("_")); a=np.array(a).reshape(-1,12); keep=[]
    for j,r in enumerate(a):
        q=r.reshape(4,3).astype(float).copy(); q[1:]+=q[0]; q=np.c_[q[:,0]/100+fx*800+400,q[:,1]/1000,q[:,2]/100+fz*800+400]; hit=False
        if j>=len(F0.get(f,[]))//12:
            lo=q.min(0)-.05; hi=q.max(0)+.05; e=np.roll(q,-1,0)-q
            for x in range(int(lo[0]//2),int(hi[0]//2)+1):
                for z in range(int(lo[2]//2),int(hi[2]//2)+1):
                    for p in G.get((x,z),()):
                        if lo[0]<p[0]<hi[0] and lo[2]<p[2]<hi[2] and lo[1]-1<p[1]<hi[1]+.1:
                            c=e[:,0]*(p[2]-q[:,2])-e[:,2]*(p[0]-q[:,0])
                            if (c>-.05).all() or (c<.05).all(): hit=True
        n+=hit; keep.append(not hit)
    F["kq"][f]=[int(x) for x in a[np.array(keep,bool)].ravel()] if len(a) else []
print("外す板",n)
if "fix" in sys.argv: json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
