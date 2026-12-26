import sys; D=sys.argv[1]; sys.argv=["x",D,"/dev/null"]
exec(open("/home/claude/tl/rn/wide.py").read().split("todo=[]")[0]); import json
S=[]; 
for i,l in enumerate(L):
    if l.get("na") : continue
    d=al(l["p"]); q=np.arange(0,d[-1]+.5,1.); x=np.stack([np.interp(q,d,l["p"][:,k]) for k in(0,1,2)],1); u=np.gradient(x[:,[0,2]],axis=0) if len(x)>1 else np.ones((1,2)); u/=np.hypot(*u.T)[:,None]+1e-9; S+=[(i,*a,*b) for a,b in zip(x,u)]
S=np.array(S); cl=defaultdict(list)
for k,r in enumerate(S): cl[(int(r[1]//5),int(r[3]//5))].append(k)
R={}; ends={}
lk={(c["a"],c["b"]) for c in C}
for i,l in enumerate(L):
    if l["c"] not in "tps" or l.get("na"): continue
    I=np.nonzero(S[:,0]==i)[0] if False else None
idx=defaultdict(list); [idx[int(r)].append(k) for k,r in enumerate(S[:,0])]
for i,K in idx.items():
    if L[i]["c"] not in "tps": continue
    for k in K:
        r=S[k]; c=[q for a in(-1,0,1) for b in(-1,0,1) for q in cl.get((int(r[1]//5)+a,int(r[3]//5)+b),()) if S[q,0]!=i and abs(S[q,2]-r[2])<1.5]
        if not c: continue
        m=S[c]; dt=m[:,4]*r[4]+m[:,5]*r[5]; ds=np.hypot(m[:,1]-r[1],m[:,3]-r[3])
        for nm,f,g in(("対",dt<-.5,2.2),("同",dt>.5,2.2)):
            f=f&(ds<g)
            for q in np.nonzero(f)[0]:
                j=int(m[q,0])
                if nm=="同" and ((i,j) in lk or (j,i) in lk): continue
                key=(nm,min(i,j),max(i,j)); o=R.setdefault(key,[0,9,None]); o[0]+=.5
                if ds[q]<o[1]: o[1]=float(ds[q]); o[2]=[round(float(v)) for v in(r[1],r[3])]

