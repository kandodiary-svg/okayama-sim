"""となりの車線（同じ向き、4m 以内）より 0.25m 以上低い・高い車線（路面の欠けた所で下の面に落ちた線）: python3 sunk.py DATA [out.npy]"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; from collections import Counter
T=ln.load(sys.argv[1]); L=T["lanes"]; G={}; R={}
for i,l in enumerate(L):
    if l.get("na"): continue
    p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+.1,1.); f=lambda u:np.stack([np.interp(u,s,p[:,k]) for k in range(3)],1); a=f(t); v=f(t+.5)-f(t-.5); v[:,1]=0; v/=np.maximum(np.hypot(v[:,0],v[:,2]),1e-6)[:,None]; R[i]=(t,a,v)
    for n,(q,w) in enumerate(zip(a,v)): G.setdefault((int(q[0]//4),int(q[2]//4)),[]).append((i,q,w))
O=[]
for i,(t,a,v) in R.items():
    for n in range(len(t)):
        c=(int(a[n,0]//4),int(a[n,2]//4)); b=None
        for dx in(-1,0,1):
            for dz in(-1,0,1):
                for j,q,w in G.get((c[0]+dx,c[1]+dz),()):
                    if j==i or v[n]@w<.95: continue
                    d=q-a[n]
                    if abs(d@v[n])<.6 and 1.8<abs(d[0]*v[n][2]-d[2]*v[n][0])<4. and abs(d[1])<1.6 and (b is None or d[1]>b[0]): b=(d[1],j)
        if b and b[0]>.25: O.append((i,n,*a[n],b[0],b[1],L[i]["c"] in "tps"))
O=np.array(O); print("低い点",len(O),"本",len(set(O[:,0])),"大通り",int(O[:,7].sum()),"段 50/90%",np.percentile(O[:,5],[50,90]).round(2)); print(Counter((int(x//50)*50+25,int(z//50)*50+25) for x,z in O[:,[2,4]]).most_common(25))
if len(sys.argv)>2: np.save(sys.argv[2],O)
