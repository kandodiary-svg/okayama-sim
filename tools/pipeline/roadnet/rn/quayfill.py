"""護岸の上の縁と道の間で、歩道が短く切れている穴を数え、板でふさぐ: python3 quayfill.py ND SHOWN.npz [fix]"""
import sys,os,json,numpy as np; H_="/home/claude/tl/rn"; sys.path[:0]=["/home/claude/tl",H_]
ND,SH=sys.argv[1:3]; src=open(H_+"/platefix.py").read(); exec("import subprocess,os\nP2='/tmp/w/pf/plate2'\ndef probe"+src.split("def probe")[1].split("def edges")[0]); z=np.load(SH); V=z["v"];M=z["m"]; near=M<=3; V=V[near].astype(float); M=np.where(M[near]==1,1,0)
Q=json.load(open(ND+"/quay.json")); st=.5; off=np.arange(.1,6.01,.2); A=[];n=[]
for l in Q["l"]:
    a=np.array(l,float).reshape(-1,6)/100.; a[:,3:5]=a[:,3:5]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(a[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1],st); A.append(np.stack([np.interp(t,s,a[:,k]) for k in range(6)],1)); n.append(len(t))
A=np.vstack(A); g=np.hypot(A[:,3],A[:,4])[:,None]; A[:,3:5]/=g; o=np.array(Q["p"],dtype=object); 
# 前に足した板も路面として数える
T=[]
for p in Q["p"]:
    b=np.array(p,float).reshape(-1,5)/100.
    for c,d in zip(b[:-1],b[1:]): 
        q=[(c[0],c[4],c[1]),(c[2],c[4],c[3]),(d[2],d[4],d[3]),(d[0],d[4],d[1])]; T+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
T=np.array(T); V=np.concatenate([V,T]); M=np.r_[M,np.ones(len(T),M.dtype)]
P=np.stack([A[:,None,0]-A[:,None,3]*off,np.broadcast_to(A[:,None,1]+.6,(len(A),len(off))),A[:,None,2]-A[:,None,4]*off],2); hi,lo=probe(V,M,P.reshape(-1,3)); lo=lo.reshape(len(A),len(off),5); h=np.maximum(lo[...,0],lo[...,1])+.6; S=h>-.7
first=np.where(S.any(1),S.argmax(1),99); print("断面",len(A),"縁から道までの間 0.3m以下",int((first<=1).sum()),"0.5-6m",int(((first>1)&(first<99)).sum()),"無し",int((first==99).sum()))
k=0; out=[]; rest=[]
for li,m in enumerate(n):
    f=first[k:k+m]; a=0
    while a<m:
        if f[a]<=1: a+=1; continue
        b=a
        while b+1<m and f[b+1]>1: b+=1
        L=(b-a+1)*st; mid=k+(a+b)//2; ends=(a>0)+(b<m-1); w=f[a:b+1]; rec=(round(A[mid,0]),round(A[mid,2]),L,ends,round(float(off[np.minimum(np.median(w[w<99]) if (w<99).any() else 29,29).astype(int)]),1),int((w==99).sum())); (out if L<=30 and ends==2 and (w<99).mean()>.8 else rest).append((rec,k+a,k+b)); a=b+1
    k+=m
print("短い穴",len(out),"m",sum(r[0][2] for r in out),"残り",len(rest),"m",sum(r[0][2] for r in rest)); print([r[0] for r in out][:40]); print("旭川沿い",[r[0] for r in out+rest if 960<r[0][0]<1100 and 2200<r[0][1]<2480]); print([r[0] for r in sorted(rest,key=lambda r:-r[0][2])[:14]])
if "fix" in sys.argv:
    for r,a,b in out:
        a=max(a-1,0); b=min(b+1,len(A)-1); H=[]; pts=[]
        for u in range(a,b+1):
            d=first[u] if first[u]<99 else 29; d=off[max(int(d),1)]+.25; H.append(h[u,min(int(first[u]),29)] if first[u]<99 else np.nan)
        H=np.array(H); ok=np.isfinite(H); ya,yb=h[a,first[a]] if first[a]<99 else 0,h[b,first[b]] if first[b]<99 else 0
        for j,u in enumerate(range(a,b+1)):
            t=j/max(b-a,1); d=off[max(int(first[u]) if first[u]<99 else 29,1)]+.25; y=A[u,1]+ya*(1-t)+yb*t; pts+=[A[u,0]-A[u,3]*d,A[u,2]-A[u,4]*d,A[u,0],A[u,2],y]
        Q["p"].append([int(round(v*100)) for v in pts])
    json.dump(Q,open(ND+"/quay.json","w"),ensure_ascii=False,separators=(",",":")); print("足した",len(out))
