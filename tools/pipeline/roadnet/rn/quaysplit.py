"""となりの道・河川敷の道を川と間違えた護岸の線を外す: python3 quaysplit.py ND(寄せる前の道) SHOWN(公開中).npz QUAY_IN.json QUAY_OUT.json
外側 5〜8m に路面が続く所、外側 1.5〜4m に続いた路面がある所（並んだ細い道・歩道）、斜面の中に車線がある所を外し、前後 4m も外す"""
import sys,json,collections,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,S,QI,QO=sys.argv[1:5]; Q=json.load(open(QI)); T=ln.load(ND)
z=np.load(S); V=z["v"].reshape(-1,3,3); M=z["m"]; K=z["k"]; k=(M<=3); V=V[k]
A=[np.array(l).reshape(-1,6)/100 for l in Q["l"]]; allp=np.vstack(A)
C=.5; near=set(); 
for x,zz in allp[:,[0,2]]: near.add((int(x//16),int(zz//16)))
near={(a+i,b+j) for a,b in near for i in(-1,0,1) for j in(-1,0,1)}; H=np.array(sorted(a*100000+b for a,b in near))
c=V.mean(1); m=np.isin((np.floor(c[:,0]/16)*100000+np.floor(c[:,2]/16)).astype(np.int64),H); V=V[m]; print("三角",len(V))
G=collections.defaultdict(list)
for t in V:
    x0,x1=t[:,0].min(),t[:,0].max(); z0,z1=t[:,2].min(),t[:,2].max(); a,b,c_=t[0,[0,2]],t[1,[0,2]],t[2,[0,2]]; d=(b[0]-a[0])*(c_[1]-a[1])-(b[1]-a[1])*(c_[0]-a[0])
    if abs(d)<1e-6: continue
    for i in range(int(np.ceil(x0/C-1e-6)),int(np.floor(x1/C+1e-6))+1):
        for j in range(int(np.ceil(z0/C-1e-6)),int(np.floor(z1/C+1e-6))+1):
            p=(i*C,j*C); u=((p[0]-a[0])*(c_[1]-a[1])-(p[1]-a[1])*(c_[0]-a[0]))/d; v=((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/d
            if u>=-1e-3 and v>=-1e-3 and u+v<=1.001: G[(i,j)].append(t[0,1]+u*(t[1,1]-t[0,1])+v*(t[2,1]-t[0,1]))
def rs(p,st=.5):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,s[-1],max(2,int(s[-1]/st)+1)); return np.stack([np.interp(t,s,p[:,q]) for q in range(3)],1)
LN=collections.defaultdict(list)
for e in T["lanes"]+T["conns"]:
    P=rs(e["p"]); d=np.gradient(P[:,[0,2]],axis=0); d/=np.hypot(*d.T)[:,None]+1e-9
    for s in(-1,0,1):
        for a,b,y in zip(P[:,0]-d[:,1]*s,P[:,2]+d[:,0]*s,P[:,1]):
            if (int(a//16),int(b//16)) in near: LN[(round(a/C),round(b/C))].append(y)
out=[]; why=collections.Counter(); L0=0; L1=0
for a in A:
    L=np.r_[0,np.cumsum(np.hypot(*np.diff(a[:,[0,2]],axis=0).T))]; L0+=L[-1]; n=max(2,int(L[-1])+1); t=np.linspace(0,L[-1],n); q=np.stack([np.interp(t,L,a[:,i]) for i in range(6)],1)
    off=np.arange(.75,8.1,.5); cv=np.zeros((n,len(off)),bool); la=np.zeros(n,bool)
    for i in range(n):
        for j,o in enumerate(off):
            key=(round((q[i,0]+q[i,3]*o)/C),round((q[i,2]+q[i,4]*o)/C)); cv[i,j]=any(-4.5<y-q[i,1]<1.3 for y in G.get(key,()))
            if o<6 and any(-4.5<y-q[i,1]<1.3 for y in LN.get(key,())): la[i]=1
    far=cv[:,(off>4.6)].mean(1)>.25; mid=cv[:,(off>1.4)&(off<4.2)].any(1); w=np.ones(13)/13; mm=np.convolve(np.pad(mid.astype(float),6,"edge"),w,"valid"); par=mid&(mm>.6)
    bad=la|far|par; why["車線"]+=int(la.sum()); why["外に道"]+=int((far&~la).sum()); why["並ぶ道"]+=int((par&~far&~la).sum())
    bad=np.convolve(np.pad(bad.astype(float),4,"edge"),np.ones(9),"valid")>0
    bt=np.interp(L,t,bad.astype(float))>0; s=None
    for i in range(len(a)+1):
        ok=i<len(a) and not bt[i]
        if ok and s is None: s=i
        if not ok and s is not None:
            if L[i-1]-L[s]>=8: out.append([int(v) for v in np.round(a[s:i]*100).ravel()]); L1+=L[i-1]-L[s]
            s=None
print("線 km",round(L0/1000,2),"→",round(L1/1000,2),"本",len(A),"→",len(out),"外した理由 m",dict(why))
P=Q["p"]   # 街全体の途切れた歩道をつなぐ板は、線と関係ないのでそのまま
json.dump({"note":Q["note"],"l":out,"p":P},open(QO,"w"),separators=(",",":"),ensure_ascii=False)
if len(sys.argv)>5:     # 下げる地面の点も、残った線の近くだけにする: quaysplit.py ... quay_ground.json
    g=json.load(open(sys.argv[5])); nx,x0,z0=[float(v) for v in sys.argv[6].split(",")]; D=np.vstack([np.stack([np.interp(np.arange(0,1,.25),[0,1],[u,v]) for u,v in zip(a,b)],1) for l in out for q in [np.array(l).reshape(-1,6)/100] for a,b in zip(q[:-1],q[1:])]); D=D[:,[0,2]]+D[:,[3,4]]*2.5
    I=np.array(g["d"]).reshape(-1,2); x=I[:,0]%nx*4+x0; zz=I[:,0]//nx*4+z0; keep=[np.hypot(D[:,0]-a,D[:,1]-b).min()<7.5 for a,b in zip(x,zz)]; print("地面の点",len(I),"→",sum(keep)); g["d"]=I[keep].ravel().tolist(); json.dump(g,open(QO.replace("quay.json","quay_ground.json"),"w"),separators=(",",":"),ensure_ascii=False)
