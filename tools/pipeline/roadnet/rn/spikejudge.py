"""張り直しの範囲から 8m までで、前の版には無かったとがり・段・抜けが新しくできた所を 0.5m おきに探し、近いかたまりごとにまとめる
python3 spikejudge.py 前TAG 後TAG REPAVE.npz OUT.json [LIM=1.0(m2)]   OUT.json: [かたまり, とがり m2, 高いとがり m2, 抜け m2, x, z]"""
import sys,json,numpy as np; sys.path[:0]=["/tmp/w/rv/w"]; import hit,warnings; warnings.simplefilter("ignore")
A,B,RP,O=sys.argv[1:5]; r=np.load(RP); C=r["cells"].astype(int); Y=r["F"].mean(1); I=r["cid"]; D=8
kk=lambda a,b:(a+20000).astype(np.int64)*100000+b+20000
q=(C[:,0]%2==0)&(C[:,1]%2==0); C2,Y2,I2=C[q],Y[q],I[q]; K=[];YY=[];II=[];DD=[]
for dx in range(-D,D+1):
    for dz in range(-D,D+1):
        if dx*dx+dz*dz>D*D+4: continue
        K.append(kk(C2[:,0]+dx,C2[:,1]+dz)); YY.append(Y2); II.append(I2); DD.append(np.full(len(C2),dx*dx+dz*dz,np.int16))
K,YY,II,DD=map(np.concatenate,(K,YY,II,DD)); lv=np.floor(YY/3).astype(int); o=np.lexsort((DD,lv,K)); K,YY,II,lv=K[o],YY[o],II[o],lv[o]; g=np.r_[True,(np.diff(K)!=0)|(np.diff(lv)!=0)]; K,YY,II=K[g],YY[g],II[g]
# 同じ升に近い高さが 2 つあれば 1 つに
g=np.r_[True,(np.diff(K)!=0)|(np.abs(np.diff(YY))>1.5)]; K,YY,II=K[g],YY[g],II[g]
X=(K//100000-20000)[:,None]+np.array([.25,.75,.25,.75]); Z=(K%100000-20000)[:,None]+np.array([.25,.25,.75,.75]); P=np.c_[X.ravel(),Z.ravel()]; Yp=np.repeat(YY,4); Ip=np.repeat(II,4)
def top(f):
    z=np.load(f); s=hit.S.__new__(hit.S); s.v=np.ascontiguousarray(z["v"]); s.m=z["m"]; s.g=hit.L.build(s.v.ctypes.data,len(s.v),4.0); T=np.full(len(P),np.nan)
    for a in range(0,len(P),400000):
        qi,ti,y=s.q(P[a:a+400000]); qi=qi+a; ok=(s.m[ti]<=3)&(y<Yp[qi]+2.8)&(y>Yp[qi]-2); np.fmax.at(T,qi[ok],y[ok])
    return T
from concurrent.futures import ThreadPoolExecutor
a,b=top(A),top(B); h=(np.round(P[:,0]*2-.5).astype(np.int64)+40000)*200000+np.round(P[:,1]*2-.5).astype(np.int64)+40000; o=np.argsort(h,kind="stable"); hs=h[o]
def med(t):
    M=[]
    for dx in(-2,-1,0,1,2):
        for dz in(-2,-1,0,1,2):
            w=h+dx*200000+dz; i=np.minimum(np.searchsorted(hs,w),len(hs)-1); j=o[i]; ok=hs[i]==w; i2=np.minimum(i+1,len(hs)-1); j2=o[i2]; u=(hs[i2]==w)&(np.abs(Yp[j2]-Yp)<np.abs(Yp[j]-Yp)); j=np.where(u,j2,j); M.append(np.where(ok&(np.abs(Yp[j]-Yp)<2),t[j],np.nan))
    M=np.array(M,np.float32); return np.nanmedian(M,0),np.nanmax(M,0)
ma,xa=med(a); mb,xb=med(b); ra,rb=np.abs(a-ma),np.abs(b-mb); s1=(rb>.25)&~(ra>.12)&np.isfinite(a); s2=(b-mb>.3)&~(xa>b-.15); gap=np.isfinite(a)&~np.isfinite(b); good=(ra>.25)&~(rb>.12)
u=np.unique(Ip); n=u.max()+1; f=lambda q:np.bincount(Ip[q],minlength=n)*.25; S1,S2,G,Gd=f(s1),f(s2),f(gap),f(good); sc=S1+S2*2+G; ot=[]
print("新しいとがり m2",round(S1.sum()),"高いとがり",round(S2.sum(),1),"抜け",round(G.sum()),"なおった段",round(Gd.sum()))
for i in sorted(u,key=lambda i:-sc[i]):
    q=(Ip==i)&(s1|s2|gap); 
    if not q.any(): continue
    w=np.nonzero(q)[0]; j=w[np.argmax(np.where(s2[w],3,0)+np.where(gap[w],1,0)+np.nan_to_num(rb[w]))]; ot.append([int(i),float(S1[i]),float(S2[i]),float(G[i]),float(Gd[i]),*P[j].tolist()])
for t in ot[:40]: print(t)
json.dump(ot,open(O,"w"))
