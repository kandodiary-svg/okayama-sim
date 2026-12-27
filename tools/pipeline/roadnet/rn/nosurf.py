"""車線の下に、描いた路面が無い（または 0.35m 超ずれる）所を並べる: python3 nosurf.py DATA NPZ [出力.json]"""
import sys,json,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln
D,NP_=_a[1:3]; T=ln.load(D); L,C=T["lanes"],T["conns"]; P=[];O=[]
for i,q in enumerate(L+C):
    if q.get("na") or i>=len(L) and (L[q["a"]].get("na") or L[q["b"]].get("na")): continue
    p=q["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,d[-1],max(2,int(d[-1]/2)+1)); P.append(np.stack([np.interp(t,d,p[:,k]) for k in range(3)],1)); O.append(np.stack([np.full(len(t),i),t],1))
P=np.vstack(P);O=np.vstack(O); z=np.load(NP_); R=z["v"][z["m"]<=3].astype(np.float64); print("点",len(P),"三角",len(R))
G=4.; x0,z0=-8300.,-8300.; NX=5000
lo=np.floor((R[...,[0,2]].min(1)-[x0,z0])/G).astype(int); hi=np.floor((R[...,[0,2]].max(1)-[x0,z0])/G).astype(int)
w=(hi-lo+1); n=w[:,0]*w[:,1]; I=np.repeat(np.arange(len(R)),n); k=np.arange(len(I))-np.repeat(np.cumsum(n)-n,n); cell=(lo[I,1]+k//w[I,0])*NX+lo[I,0]+k%w[I,0]; o=np.argsort(cell,kind="stable"); cell=cell[o]; I=I[o]
pc=np.floor((P[:,2]-z0)/G).astype(int)*NX+np.floor((P[:,0]-x0)/G).astype(int); a=np.searchsorted(cell,pc); b=np.searchsorted(cell,pc,"right"); near=np.full(len(P),99.)
for j in range(int((b-a).max())):
    q=np.nonzero(a+j<b)[0]
    if not len(q): break
    t=R[I[a[q]+j]]; p=P[q]; A,B_,C_=t[:,0],t[:,1],t[:,2]; d=(B_[:,2]-C_[:,2])*(A[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(A[:,2]-C_[:,2]); d=np.where(np.abs(d)<1e-9,1e-9,d); u=((B_[:,2]-C_[:,2])*(p[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(p[:,2]-C_[:,2]))/d; v=((C_[:,2]-A[:,2])*(p[:,0]-C_[:,0])+(A[:,0]-C_[:,0])*(p[:,2]-C_[:,2]))/d; s=1-u-v
    i=(u>-.01)&(v>-.01)&(s>-.01); h=np.where(i,u*A[:,1]+v*B_[:,1]+s*C_[:,1]-p[:,1],99.); r=np.abs(h)<np.abs(near[q]); near[q[r]]=h[r]
cl=[q.get("c") if q.get("c") else L[q["a"]]["c"] for q in L+C]; main=np.array([cl[int(i)] in "tps" for i in O[:,0]]); no=np.abs(near)>2; off=(np.abs(near)>.35)&~no
print("路面なし m: 大通り",2*int((no&main).sum()),"細い道",2*int((no&~main).sum())," 0.35〜2mずれ: 大通り",2*int((off&main).sum()),"細い道",2*int((off&~main).sum()))
if len(_a)>3: q=no|off; json.dump([[*P[i].round(2).tolist(),round(float(near[i]),2),int(O[i,0]),round(float(O[i,1]),1),int(main[i])] for i in np.nonzero(q)[0]],open(_a[3],"w"))
