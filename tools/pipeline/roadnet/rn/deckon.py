"""大通りの車線の上 3cm〜60cm に、舗装でない面（中央帯・床版の側面・歩道）が見える所を数える: python3 deckon.py ND NPZ"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
from collections import defaultdict
KS=tuple(map(int,sys.argv[3].split(","))) if len(sys.argv)>3 else (1,2,3); ND,F=sys.argv[1:3]; T=ln.load("/home/claude/tl/"+ND); z=np.load(F); V=z["v"]; M=z["m"]
P=[];I=[]
for i,l in enumerate(T["lanes"]+T["conns"]):
    c=l.get("c") or (T["lanes"][l["a"]]["c"] if "a" in l else "u")
    if l.get("na") or c not in "tps": continue
    p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; q=np.arange(.5,s[-1],1.)
    if not len(q): continue
    a=np.stack([np.interp(q,s,p[:,k]) for k in range(3)],1); P.append(a); I.append(np.full(len(a),i))
P=np.concatenate(P); I=np.concatenate(I); print("点",len(P))
C=2.; lo=V.min(1); hi=V.max(1); m=np.nonzero(np.isin(M,(0,1,2,3)))[0]
G=defaultdict(list); K=np.floor(P[:,[0,2]]/C).astype(int); ks=set(map(tuple,K.tolist()))
i0=np.floor(lo[m][:,[0,2]]/C).astype(int); i1=np.floor(hi[m][:,[0,2]]/C).astype(int)
for t,a,b in zip(m.tolist(),i0.tolist(),i1.tolist()):
    if (b[0]-a[0]+1)*(b[1]-a[1]+1)>4000: continue
    for x in range(a[0],b[0]+1):
        for y in range(a[1],b[1]+1):
            if (x,y) in ks: G[x,y].append(t)
G={k:np.array(v) for k,v in G.items()}; hit=[]; od=np.lexsort((K[:,1],K[:,0])); Ko=K[od]; cut=np.r_[0,np.nonzero((np.diff(Ko,axis=0)!=0).any(1))[0]+1,len(od)]
for a,b in zip(cut[:-1],cut[1:]):
    t=G.get(tuple(Ko[a].tolist())); 
    if t is None: continue
    q=P[od[a:b]]; A,B,D=V[t,0],V[t,1],V[t,2]; e1=B-A;e2=D-A; dt=e1[:,0]*e2[:,2]-e2[:,0]*e1[:,2]; ok=np.abs(dt)>1e-6; A,e1,e2,dt,tt=A[ok],e1[ok],e2[ok],dt[ok],t[ok]
    dx=q[:,None,0]-A[None,:,0]; dz=q[:,None,2]-A[None,:,2]; u=(dx*e2[:,2]-e2[:,0]*dz)/dt; v=(e1[:,0]*dz-dx*e1[:,2])/dt; ins=(u>=0)&(v>=0)&(u+v<=1); y=np.where(ins,A[:,1]+u*e1[:,1]+v*e2[:,1],-1e9); y=np.where(y>q[:,None,1]+1.2,-1e9,y); j=y.argmax(1); h=y[np.arange(len(q)),j]
    for n in range(len(q)):
        if h[n]>-1e8 and M[tt[j[n]]] in KS and h[n]-q[n,1]>-.25: hit.append((*q[n],h[n]-q[n,1],int(M[tt[j[n]]]),int(I[od[a+n]])))
H=np.array(hit); print("いちばん上が舗装でない点",len(H),"種類",{k:int((H[:,4]==k).sum()) for k in(1,2,3)})
g=[]
for r in hit:
    for c in g:
        if np.hypot(c[0]-r[0],c[1]-r[2])<25: c[2]+=1; break
    else: g.append([r[0],r[2],1,r[4],r[5]])
g.sort(key=lambda c:-c[2]); print("場所",len(g)); print([(round(a),round(b),n,k,i) for a,b,n,k,i in g[:40]])
import json; json.dump([[float(q) for q in r] for r in hit],open("/tmp/w/deckon.json","w"))
