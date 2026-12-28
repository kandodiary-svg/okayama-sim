"""交差点を共有しない大通りの線どうしが、交わらなくても車体が当たる近さ（1.8m 未満）を向かい合って通る組を、見て待つ組（traffic.json の x）へ足す: python3 xnear.py ND [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; from collections import defaultdict
D=sys.argv[1]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); L,C=T["lanes"],T["conns"]; n=len(L); big=lambda i:L[i]["c"] in "tps"; P=[];I=[]
for i,c in enumerate(C):
    if c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na") or c["k"]=="u" or not(big(c["a"]) or big(c["b"])): continue
    p=c["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
    if s[-1]<2: continue
    t=np.arange(0,s[-1],1.); q=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); g=np.gradient(q[:,[0,2]],axis=0); g/=np.hypot(*g.T)[:,None]+1e-9; P.append(np.c_[q,g,t]); I+=[i]*len(q)
P=np.vstack(P);I=np.array(I); k=(np.floor(P[:,0]/3)*100003+np.floor(P[:,2]/3)).astype(np.int64); o=np.argsort(k); k=k[o];P=P[o];I=I[o]; R={}; X0={tuple(sorted(x)) for x in J["x"]}
for a in(-1,0,1):
    for b in(-1,0,1):
        kk=k+a*100003+b; lo=np.searchsorted(k,kk); hi=np.searchsorted(k,kk,"right")
        for m in range(int((hi-lo).max())):
            q=np.nonzero(lo+m<hi)[0]; r=lo[q]+m; w=(I[q]<I[r]); q,r=q[w],r[w]; d=np.hypot(P[q,0]-P[r,0],P[q,2]-P[r,2]); w=(d<1.8)&(np.abs(P[q,1]-P[r,1])<1)&(P[q,3]*P[r,3]+P[q,4]*P[r,4]<.5)
            for i,j,e in zip(I[q[w]],I[r[w]],d[w]):
                if C[i]["node"]==C[j]["node"] or {C[i]["a"],C[i]["b"]}&{C[j]["a"],C[j]["b"]}: continue
                R[i,j]=min(R.get((i,j),9),float(e))
N=[(i+n,j+n) for i,j in R if tuple(sorted((i+n,j+n))) not in X0]; print("向かい合って近い組",len(R),"まだ無い",len(N),[(a,b,round(R[a-n,b-n],2)) for a,b in N[:12]])
if "fix" in sys.argv: J["x"]+=[[int(a),int(b)] for a,b in N]; json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
