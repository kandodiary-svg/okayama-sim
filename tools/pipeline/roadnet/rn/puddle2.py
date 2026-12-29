"""puddlefill.py の 2 回目に使う: 見える水（pud2.py の結果 pud3.npz）の かたまりを 14m 以内でまとめ、見える面積の合計が小さい組と、60m2 未満の切れ端を選ぶ"""
import numpy as np,ctypes
z=np.load('/tmp/w/pud3.npz'); r,c,inv,cnt,cut=[z[k] for k in('r','c','inv','cnt','cut')]; n=len(cnt)
S=2; H,W=2282*4//S,2840*4//S; B=np.zeros((H,W),bool); B[r//S,c//S]=True; D=B.copy(); k=int(14/2/S)
for _ in range(k): 
    E=D.copy(); E[1:]|=D[:-1]; E[:-1]|=D[1:]; E[:,1:]|=D[:,:-1]; E[:,:-1]|=D[:,1:]; D=E
lb=ctypes.CDLL('/tmp/w/cc8.so'); L=np.zeros((H,W),np.int32); lb.cc8(D.astype(np.uint8).ctypes.data_as(ctypes.c_void_p),L.ctypes.data_as(ctypes.c_void_p),H,W)
g=L[r//S,c//S]; A=np.bincount(g); gc=np.zeros(n,int); gc[inv]=g; tot=A[gc]
gcut=np.zeros(A.size,bool); np.logical_or.at(gcut,gc,cut)
for LIM in(200,300,400): m=(tot<LIM)&gcut[gc]; print(LIM,'組',len(np.unique(gc[m])),'かたまり',int(m.sum()),'面積',int(cnt[m].sum()))
mn=np.full((A.size,2),10**9); mx=np.full((A.size,2),-1); 
for q_,a_ in((0,r),(1,c)): np.minimum.at(mn[:,q_],g,a_); np.maximum.at(mx[:,q_],g,a_)
ext=np.hypot(*(mx-mn+1).T)[gc]; m=((tot<300)&(ext<40)&gcut[gc])|((cnt<60)&cut)
cx=np.bincount(inv,c)/cnt-4048+.5; cz=np.bincount(inv,r)/cnt-4692+.5
print('埋める',int(m.sum()),int(cnt[m].sum()),'残る',int((~m).sum()),[(a,int((~m&(cnt>=a)&(cnt<b)).sum())) for a,b in((1,5),(5,30),(30,60),(60,120),(120,300),(300,1000),(1000,1e9))])
np.savez('/tmp/w/sec.npz',r=r,c=c,inv=inv,cnt=np.where(m,1,10**6),cut=np.ones(n,bool)); np.savez('/tmp/w/secm.npz',m=m,cx=cx,cz=cz,cnt=cnt)
