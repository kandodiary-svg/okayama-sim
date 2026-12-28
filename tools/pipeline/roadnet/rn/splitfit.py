"""fit.py が足した面にかかる大きな路面の三角形を、面から 5cm 以上はなれる辺で割る（splitroad.py へ渡す）: python3 splitfit.py ND - OUT.json"""
import sys,json,zlib,base64,subprocess,numpy as np
D,EZ,OUT=sys.argv[1:4]; R=np.fromfile("/tmp/w/fit/o","<f4").reshape(-1,5); kk=(R[:,1].astype(np.int64)+6000)*13000+R[:,0].astype(np.int64)+5000; hk=np.unique(kk[R[:,4]>.08]); hk=np.unique(np.concatenate([hk+a+b*13000 for a in(-2,-1,0,1,2) for b in(-2,-1,0,1,2)])); q=np.isin(kk,hk); R=R[q]; kk=kk[q]; o=np.argsort(kk,kind="stable"); kk=kk[o]; NY=R[o,2]
g=lambda x,zz,c:np.floor(x/c).astype(np.int64)*100003+np.floor(zz/c).astype(np.int64); HK=np.unique(g(R[:,0].astype(float),R[:,1].astype(float),8))
def node(k,y):
    lo=np.searchsorted(kk,k);hi=np.searchsorted(kk,k,"right"); b=np.full(len(k),np.nan); bd=np.full(len(k),1.65)
    for j in range(int((hi-lo).max()) if len(k) else 0): m=np.nonzero(lo+j<hi)[0]; e=np.abs(NY[lo[m]+j]-y[m]); r=e<bd[m]; bd[m[r]]=e[r]; b[m[r]]=NY[lo[m[r]]+j]
    return b
def target(Q):
    x,y,zz=Q[:,0],Q[:,1],Q[:,2]; a=np.floor(x).astype(np.int64);b=np.floor(zz).astype(np.int64); tx=x-a;tz=zz-b; k=(b+6000)*13000+a+5000; p,q_,r,s_=node(k,y),node(k+1,y),node(k+13000,y),node(k+13001,y); t=(p*(1-tx)+q_*tx)*(1-tz)+(r*(1-tx)+s_*tx)*tz; mx=np.maximum(np.maximum(p,q_),np.maximum(r,s_))-np.minimum(np.minimum(p,q_),np.minimum(r,s_)); t[mx>.6]=np.nan; return t
s=json.load(open(D+"/scene.json")); F=s["files"]; E={}; seen=set(); cache={}; A=[]
for c in s["chunks"]:
    if not c["file"].startswith("road@") or c["layer"]!="road" or c["mat"] not in("asphalt","color","paving"): continue
    f=c["file"]
    if f not in cache: cache.clear(); cache[f]=zlib.decompress(base64.b64decode(open(D+"/"+F[f]["file"]).read().strip()))
    v=np.frombuffer(cache[f],np.int16,c["count"]*3,c["pos"]).reshape(-1,3,3)*c["scale"]+np.array(c["origin"])
    for a,b in((0,1),(1,2),(2,0)): A.append(np.concatenate([v[:,a],v[:,b]],1))
A=np.vstack(A); L=np.hypot(A[:,0]-A[:,3],A[:,2]-A[:,5]); A=A[L>2.2]; L=L[L>2.2]
sw=np.lexsort((np.round(A[:,2]+A[:,5],2),np.round(A[:,0]+A[:,3],2))); A=A[sw];L=L[sw]; q=np.r_[True,(np.abs(np.diff(A[:,0]+A[:,3]))+np.abs(np.diff(A[:,2]+A[:,5]))+np.abs(np.diff(A[:,1]+A[:,4])))>.02]; A=A[q];L=L[q]
nT=np.minimum(np.ceil(L/2).astype(int),110); i=np.repeat(np.arange(len(A)),nT+1); j=np.concatenate([np.arange(n+1) for n in nT]); t=j/nT[i]; S=A[i,:3]*(1-t[:,None])+A[i,3:]*t[:,None]
hit=np.isin(g(S[:,0],S[:,2],8),HK); ok=np.bincount(i,hit,len(A))>0; m=ok[i]; S,i,t=S[m],i[m],t[m]; T=target(S); fin=np.isfinite(T); Y0=S[:,1]; T2=np.where(fin,T,Y0);  a0=np.zeros(len(A));a1=np.zeros(len(A)); a0[i[t==0]]=T2[t==0]; a1[i[t==1]]=T2[t==1]
dev=np.where(fin,1,0)*np.abs(T2-(a0[i]*(1-t)+a1[i]*t)); mx=np.zeros(len(A)); np.maximum.at(mx,i,dev); bad=mx>.05; e=np.round(A[bad][:,[0,2,3,5]]*100).astype(int)
print("長い辺",len(A),"動く所にかかる",int(ok.sum()),"割る",int(bad.sum()),"ずれ 0.3m 超",int((mx>.3).sum())); json.dump({"e":e.ravel().tolist()},open(OUT,"w"))
