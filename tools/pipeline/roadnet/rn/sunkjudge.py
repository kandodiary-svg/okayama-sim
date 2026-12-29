"""張り直した所のまわり 3m で、前は地面より上に見えていた舗装が、今は地面の下になった（または 3cm 以上低くなって縁が欠けて見える）所を、かたまりごとに数える
python3 sunkjudge.py 前TAG 後TAG REPAVE 前g 後g OUT.json"""
import sys,json,numpy as np; sys.path[:0]=["/tmp/w/rv/w"]; import hit
A,B,RP,GA,GB,O=sys.argv[1:7]; r=np.load(RP); C=r["cells"].astype(int); Y=r["F"].mean(1); I=r["cid"]; K=[];YY=[];II=[]
for dx in range(-3,4):
    for dz in range(-3,4): K.append((C[:,0]+dx+20000).astype(np.int64)*100000+C[:,1]+dz+20000); YY.append(Y); II.append(I)
K,YY,II=map(np.concatenate,(K,YY,II)); o=np.lexsort((YY,K)); K,YY,II=K[o],YY[o],II[o]; g=np.r_[True,(np.diff(K)!=0)|(np.diff(YY)>1.5)]; K,YY,II=K[g],YY[g],II[g]
X=((K//100000-20000)[:,None]+np.array([.125,.375,.625,.875]*4)).ravel(); Z=((K%100000-20000)[:,None]+np.repeat([.125,.375,.625,.875],4)).ravel(); Yp=np.repeat(YY,16); Ip=np.repeat(II,16)
def top(f):
    z=np.load(f); s=hit.S.__new__(hit.S); s.v=np.ascontiguousarray(z["v"]); s.m=z["m"]; s.g=hit.L.build(s.v.ctypes.data,len(s.v),4.0); T=np.full(len(X),-99.)
    for a in range(0,len(X),400000):
        qi,ti,y=s.q(np.c_[X[a:a+400000],Z[a:a+400000]]); qi=qi+a; ok=(s.m[ti]<=3)&(y<Yp[qi]+1.5)&(y>Yp[qi]-1.5); np.maximum.at(T,qi[ok],y[ok])
    return T
def gr(f):
    j=json.load(open(f+".json")); nx,nz=j["nx"],j["nz"]; G=np.fromfile(f+".g","<i2").reshape(nz,nx)/100.; u=(X-j["x0"])/j["step"]; v=(Z-j["z0"])/j["step"]; a,b=np.clip(np.floor(v).astype(int),0,nz-2),np.clip(np.floor(u).astype(int),0,nx-2); u-=b; v-=a; g0,g1,g2,g3=G[a,b],G[a,b+1],G[a+1,b],G[a+1,b+1]; return np.where(u+v<=1,g0+(g1-g0)*u+(g2-g0)*v,g3+(g2-g3)*(1-u)+(g1-g3)*(1-v))
a,b=top(A)-gr(GA),top(B)-gr(GB); q=(a>.0)&(b<=.0)&(a<5); n=I.max()+1; s=np.bincount(Ip[q],minlength=n)/16; q2=(a<=0)&(b>0); s2=np.bincount(Ip[q2],minlength=n)/16; u=np.unique(I); print("沈んだ m2",round(s.sum()),"出た m2",round(s2.sum()))
L=[]
for i in sorted(u,key=lambda i:-s[i]):
    if s[i]<.3: break
    w=np.nonzero(q&(Ip==i))[0]; L.append([int(i),round(float(s[i]),2),round(float(s2[i]),2),round(float(np.median(X[w]))),round(float(np.median(Z[w])))])
for t in L[:36]: print(t)
json.dump(L,open(O,"w"))

# 沈んだ点のまわりの地面の節点を、路面の 5cm 下まで下げる量（cm）。45cm より大きい所は触らない
j=json.load(open(GB+".json")); nx,nz=j["nx"],j["nz"]; low=np.zeros((nz,nx)); need=-b[q]+.05; ok=need<.5; aa=np.floor((Z[q]-j["z0"])/j["step"]).astype(int)[ok]; bb=np.floor((X[q]-j["x0"])/j["step"]).astype(int)[ok]; nd=need[ok]*100
for i in(0,1):
    for l in(0,1): np.maximum.at(low,(np.clip(aa+i,0,nz-1),np.clip(bb+l,0,nx-1)),nd)
np.savez(O.replace(".json",".npz"),low=np.ceil(low).astype(int)); print("下げる節点",int((low>0).sum()),"触らない m2",round((~ok).sum()/16),np.percentile(low[low>0],[50,95]))
