"""画面に出る形で、白線が路面の下に隠れる・浮く面積: python3 markshown.py SHOWN.npz [一覧.json]"""
import sys,json,numpy as np; z=np.load(sys.argv[1]); V=z["v"].astype(np.float64); M=z["m"]; R=V[M<=3]; A=V[M==4]; W=np.array([[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]); P=(A[:,None]*W[None,:,:,None]).sum(2).reshape(-1,3)
G=4.; x0=z0=-8300.; NX=5000; lo=np.floor((R[...,[0,2]].min(1)-[x0,z0])/G).astype(int); hi=np.floor((R[...,[0,2]].max(1)-[x0,z0])/G).astype(int); w=hi-lo+1; c=w[:,0]*w[:,1]; I=np.repeat(np.arange(len(R)),c); kk=np.arange(len(I))-np.repeat(np.cumsum(c)-c,c); cell=(lo[I,1]+kk//w[I,0])*NX+lo[I,0]+kk%w[I,0]; o=np.argsort(cell,kind="stable"); cell=cell[o]; I=I[o]
pc=np.floor((P[:,2]-z0)/G).astype(int)*NX+np.floor((P[:,0]-x0)/G).astype(int); a=np.searchsorted(cell,pc); b=np.searchsorted(cell,pc,"right"); mx=np.full(len(P),-1e9); near=np.full(len(P),1e9)
for j in range(int((b-a).max())):
    q=np.nonzero(a+j<b)[0]
    if not len(q): break
    t=R[I[a[q]+j]]; p=P[q]; A_,B_,C_=t[:,0],t[:,1],t[:,2]; d=(B_[:,2]-C_[:,2])*(A_[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(A_[:,2]-C_[:,2]); d=np.where(np.abs(d)<1e-9,1e-9,d); u=((B_[:,2]-C_[:,2])*(p[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(p[:,2]-C_[:,2]))/d; v=((C_[:,2]-A_[:,2])*(p[:,0]-C_[:,0])+(A_[:,0]-C_[:,0])*(p[:,2]-C_[:,2]))/d; s=1-u-v
    i=(u>-1e-3)&(v>-1e-3)&(s>-1e-3); h=u*A_[:,1]+v*B_[:,1]+s*C_[:,1]-p[:,1]; k=i&(np.abs(h)<2.2); mx[q[k]]=np.maximum(mx[q[k]],h[k]); n=np.where(i,h,1e9); r=np.abs(n)<np.abs(near[q]); near[q[r]]=n[r]
e=(A[:,1]-A[:,0])[:,[0,2]]; f=(A[:,2]-A[:,0])[:,[0,2]]; ar=np.repeat(np.abs(e[:,0]*f[:,1]-e[:,1]*f[:,0])/6,3)
print("白線 m2",round(ar.sum()),"3cm以上隠れる",round(ar[mx>.03].sum()),"10cm以上隠れる",round(ar[mx>.1].sum()),"10cm以上浮く",round(ar[(mx<-.10)&(mx>-1e8)].sum()),"近くに路面なし",round(ar[mx<-1e8].sum()))
if len(sys.argv)>2:
    from collections import defaultdict; D=defaultdict(lambda:[0,0,0]); 
    for k,m in((0,mx>.05),(1,(mx<-.1)&(mx>-1e8)),(2,mx<-1e8)):
        for i in np.nonzero(m)[0]: D[(int(P[i,0]//40),int(P[i,2]//40))][k]+=ar[i]
    L=sorted(((round(sum(v),1),[round(x,1) for x in v],k[0]*40+20,k[1]*40+20) for k,v in D.items()),reverse=True); json.dump(L,open(sys.argv[2],"w")); print(len(L)); [print(l) for l in L[:25]]
g=mx>-1e8; print("路面−白線 cm（面積の分布）",[(p,round(float(np.interp(p/100,np.cumsum(ar[g][np.argsort(mx[g])])/ar[g].sum(),np.sort(mx[g])))*100,1)) for p in(1,5,25,50,75,90,95,99)])
if len(sys.argv)>3:
    RM=(z['k'] if 'k' in z else M)[M<=3]; who=np.full(len(P),9)
    for j in range(int((b-a).max())):
        q=np.nonzero(a+j<b)[0]
        if not len(q): break
        ri=I[a[q]+j]; t=R[ri]; p=P[q]; A_,B_,C_=t[:,0],t[:,1],t[:,2]; d=(B_[:,2]-C_[:,2])*(A_[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(A_[:,2]-C_[:,2]); d=np.where(np.abs(d)<1e-9,1e-9,d); u=((B_[:,2]-C_[:,2])*(p[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(p[:,2]-C_[:,2]))/d; v=((C_[:,2]-A_[:,2])*(p[:,0]-C_[:,0])+(A_[:,0]-C_[:,0])*(p[:,2]-C_[:,2]))/d; s=1-u-v; i=(u>-1e-3)&(v>-1e-3)&(s>-1e-3); h=u*A_[:,1]+v*B_[:,1]+s*C_[:,1]-p[:,1]; k=i&(np.abs(h-mx[q])<1e-6); who[q[k]]=RM[ri[k]]
    L_=np.sqrt(ar*6); 
    for nm,g in(("2-5cm",(mx>.02)&(mx<=.05)),("5-10",(mx>.05)&(mx<=.1)),(">10",mx>.1)): print(nm,"上の面の種類(0車道1歩道2床版3その他5埋めた帯) m2",{int(k):round(ar[g&(who==k)].sum()) for k in np.unique(who[g])},"三角の大きさ中央",round(float(np.median(L_[g])),2))
