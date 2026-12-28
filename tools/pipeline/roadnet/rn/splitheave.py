"""高さを動かした所の大きな路面の三角形を、動かした後の面から 5cm 以上はなれる辺で割る（splitroad.py へ渡す辺を作る）: python3 splitheave.py ND EASE.npz OUT.json"""
import sys,json,zlib,base64,subprocess,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]
D,EZ,OUT=sys.argv[1:4]; W="/tmp/w/heave"; z=np.load(EZ); P,DD=z["P"],z["D"].copy(); DD[np.abs(DD)<.015]=0; mv=np.abs(DD)>.04
g=lambda x,zz,c:np.floor(x/c).astype(np.int64)*100003+np.floor(zz/c).astype(np.int64)
HK=np.unique(np.concatenate([g(P[mv,0]+a*8,P[mv,2]+b*8,8) for a in(-1,0,1) for b in(-1,0,1)])); H16=np.unique(np.concatenate([g(P[mv,0]+a*16,P[mv,2]+b*16,16) for a in(-2,-1,0,1,2) for b in(-2,-1,0,1,2)])); k=np.isin(g(P[:,0],P[:,2],16),H16); np.c_[P[k],DD[k]].astype("<f4").tofile(W+"/sp.bin"); NP=int(k.sum())
# 車線の新しい高さ（中心から 2.2m 以内）を引く表
LP=np.c_[P[k][:,0],P[k][:,2],P[k][:,1],P[k][:,1]+DD[k]]; lk=g(LP[:,0],LP[:,1],2.2); o=np.argsort(lk,kind="stable"); lk=lk[o]; LP=LP[o]
def target(Q):   # Q: x,y,z → 動かした後の高さ
    Q.astype("<f4").tofile(W+"/sq.bin"); subprocess.run([W+"/d",str(NP),str(len(Q)),W+"/sp.bin",W+"/sq.bin",W+"/sr.bin"],check=True); t=Q[:,1]+np.fromfile(W+"/sr.bin","<f4"); bd=np.full(len(Q),2.2)
    for a in(-1,0,1):
        for b in(-1,0,1):
            q=g(Q[:,0]+a*2.2,Q[:,2]+b*2.2,2.2); lo=np.searchsorted(lk,q);hi=np.searchsorted(lk,q,"right")
            for j in range(int((hi-lo).max())):
                m=np.nonzero(lo+j<hi)[0]; l=LP[lo[m]+j]; d=np.hypot(l[:,0]-Q[m,0],l[:,1]-Q[m,2]); r=(d<bd[m])&(np.abs(l[:,2]-Q[m,1])<1.3); bd[m[r]]=d[r]; t[m[r]]=l[r,3]
    return t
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
hit=np.isin(g(S[:,0],S[:,2],8),HK); ok=np.bincount(i,hit,len(A))>0; m=ok[i]; S,i,t=S[m],i[m],t[m]; T=target(S); a0=np.zeros(len(A));a1=np.zeros(len(A)); a0[i[t==0]]=T[t==0]; a1[i[t==1]]=T[t==1]
dev=np.abs(T-(a0[i]*(1-t)+a1[i]*t)); mx=np.zeros(len(A)); np.maximum.at(mx,i,dev); bad=mx>.05; e=np.round(A[bad][:,[0,2,3,5]]*100).astype(int)
print("長い辺",len(A),"動く所にかかる",int(ok.sum()),"割る",int(bad.sum()),"ずれ 0.3m 超",int((mx>.3).sum())); json.dump({"e":e.ravel().tolist()},open(OUT,"w"))
