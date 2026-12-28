"""同じ線が 0.45m 以内に 2 本並ぶ白線（長さが同じ、平行、縦のずれ 1.2m 以内）を 1 本にする: python3 dupmark.py DATA MOVED_FROM [fix]
MOVED_FROM: 高さを動かす前のデータ（動かした方を消す）。同じ高さ（1m 以内）の物だけ"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
D,O=sys.argv[1:3]; B=marksio.load(D); A=marksio.load(O); mv=np.abs(A.mean(1)[:,1]-B.mean(1)[:,1])>.9 if len(A)==len(B) else np.zeros(len(B),bool)
E=np.stack([B[:,(1,2,0)][:,:,[0,2]]-B[:,:,[0,2]]],0)[0]; L=np.hypot(E[...,0],E[...,1]); j=L.argmax(1); r=np.arange(len(B)); dg=L[r,j]; Q=(B[r,j]+B[r,(j+1)%3])/2   # 四角の対角線の真ん中 = 四角の中心
srt=np.sort(L,1); w=srt[:,0]; ln=srt[:,1]; ok=(ln>1.4)&(w>.05)&(w<.35); s2=np.argsort(L,1)[:,1]; d=E[r,s2]/np.maximum(L[r,s2],1e-9)[:,None]; d*=np.where((d[:,0]<0)|((d[:,0]==0)&(d[:,1]<0)),-1,1)[:,None]
I=np.nonzero(ok)[0]; k=np.round(Q[I]*20).astype(np.int64); u,inv=np.unique(k[:,0]*4000003**2%(1<<61)+k[:,1]*4000003+k[:,2],return_inverse=True); first=np.full(len(u),-1); first[inv[::-1]]=I[::-1]
q=Q[first]; dd=d[first]; l=ln[first]; m=np.zeros(len(u),bool); np.logical_or.at(m,inv,mv[I])
G=1.3; ce=(np.floor(q[:,0]/G).astype(np.int64)+9000)*40000+np.floor(q[:,2]/G).astype(np.int64)+9000; o=np.argsort(ce,kind="stable"); cs=ce[o]; P=[]
for a in(-1,0,1):
    for b in(-1,0,1):
        t=ce+a*40000+b; i=np.searchsorted(cs,t); e=np.searchsorted(cs,t,"right")
        for s in range(int((e-i).max())):
            x=np.nonzero(i+s<e)[0]; y=o[i[x]+s]; g=x<y; x,y=x[g],y[g]; v=q[y][:,[0,2]]-q[x][:,[0,2]]; al=np.abs((v*dd[x]).sum(1)); la=np.abs(v[:,0]*dd[x][:,1]-v[:,1]*dd[x][:,0]); co=np.abs((dd[x]*dd[y]).sum(1)); g=(al<1.2)&(la<.45)&(co>.985)&(np.abs(l[x]-l[y])<.25)&(np.abs(q[x,1]-q[y,1])<1)&(al<l[x]*.45)&(la>.07); P+=list(zip(x[g].tolist(),y[g].tolist(),la[g].tolist(),al[g].tolist()))
print("線の四角",len(u),"重なる組",len(P),"動かした物を含む",sum(m[x] or m[y] for x,y,_,_ in P)); kill=set(); sv=lambda x,y:sum((np.hypot(B[first[x],i,0]-B[first[y],:,0],B[first[x],i,2]-B[first[y],:,2])<.02).any() for i in range(3)); P=[p for p in P if (m[p[0]] or m[p[1]]) and sv(p[0],p[1])<2]; print("縦横のずれ",np.histogram([p[2] for p in P],bins=[.07,.12,.17,.22,.3,.45])[0],np.histogram([p[3] for p in P],bins=[0,.05,.2,.5,.8,1.2])[0]); print([(q[x].round(1).tolist(),q[y].round(1).tolist(),bool(m[x]),bool(m[y])) for x,y,_,_ in P[:14]])
for x,y,_,_ in P:
    if x in kill or y in kill: continue
    kill.add(x if m[x] and not m[y] else y)
from collections import Counter; C=Counter((int(q[i,0]//60)*60+30,int(q[i,2]//60)*60+30) for i in kill); print("消す四角",len(kill),[(k_,n) for k_,n in C.most_common(12)])
if len(sys.argv)>3:
    z=np.zeros(len(u),bool); z[list(kill)]=True; rm=np.zeros(len(B),bool); rm[I]=z[inv]; marksio.save(D,B[~rm]); print("消した三角",int(rm.sum()))
