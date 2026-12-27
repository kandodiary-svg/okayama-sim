"""中央線・外側線の無い大通りへ白線を足す（路面の形は、画面に出る形から見る）: python3 cenline.py DATA SHOWN.npz [fix]
中央線: 向かい合う車線の真ん中。間が 3.3m 未満は実線、ほかは 5m の破線、停止線の手前 20m は実線。外側線: 左右どちらにも白線が無い車線の左だけ"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import ln,marksio,surf
D=sys.argv[1]; T=ln.load(D); L=T["lanes"]; V,M,K=surf.load(sys.argv[2]); mk=V[M==4].astype(np.float64)
W=np.array([[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3]*3]); Q=(mk[:,None]*W[None,:,:,None]).sum(2).reshape(-1,3); S=set(zip((Q[:,0]//.4).astype(int).tolist(),(Q[:,2]//.4).astype(int).tolist(),(Q[:,1]//2).astype(int).tolist()))
has=lambda x,z,y:any((int(x//.4),int(z//.4),int(y//2)+e) in S for e in(-1,0,1))
def smp(p,st):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+1e-6,st); f=lambda u:np.stack([np.interp(u,s,p[:,k]) for k in range(3)],1); a=f(t); v=f(np.minimum(t+1,s[-1]))-f(np.maximum(t-1,0)); v[:,1]=0; v/=np.maximum(np.hypot(v[:,0],v[:,2]),1e-6)[:,None]; return t,a,v
main=[i for i,q in enumerate(L) if q.get("c") in("t","p","s") and not q.get("na") and np.hypot(*np.diff(q["p"][:,[0,2]],axis=0).T).sum()>12]
R={i:smp(L[i]["p"],1.) for i in main}; G={}
for i in main:
    for n,(a,v) in enumerate(zip(R[i][1],R[i][2])): G.setdefault((int(a[0]//6),int(a[2]//6)),[]).append((i,a,v))
cen=[];edg=[]
for i in main:
    t,a,v=R[i]; N=np.c_[v[:,2],0*t,-v[:,0]]; # 右 = 進む向きの右（x 東 z 南: 左 = (tz,-tx)）
    left=N; m=np.full(len(t),np.nan); hc=np.zeros(len(t),bool); hl=np.zeros(len(t),bool); hr=np.zeros(len(t),bool)
    for n in range(len(t)):
        x,z=int(a[n,0]//6),int(a[n,2]//6); b=99
        for dx in(-1,0,1):
            for dz in(-1,0,1):
                for j,q,w in G.get((x+dx,z+dz),()):
                    if j==i or abs(q[1]-a[n,1])>.8: continue
                    d=q-a[n]; al=d@v[n]; la=-(d@left[n])
                    if abs(al)<1.2 and .8<la<b: b=la; o=v[n]@w
        if b<6.5 and o<-.9: m[n]=b
        for u in np.arange(1.,2.6,.2):
            p=a[n]+left[n]*u; hl[n]|=has(p[0],p[2],p[1]); p=a[n]-left[n]*u; hr[n]|=has(p[0],p[2],p[1])
        if m[n]==m[n]:
            for u in np.arange(-2.,2.01,.2): p=a[n]-left[n]*(m[n]/2+u); hc[n]|=has(p[0],p[2],p[1])
    f=lambda b,k:np.convolve(b,np.ones(2*k+1),"full")[k:k+len(b)]>0
    ok=~np.isnan(m)&~f(hc,7)
    if ok.any() and np.nanmedian(m[ok])>=2.3: cen.append((i,t,a,v,left,m,ok))
    none=~f(hl,7)&~f(hr,7)
    if none.any(): edg.append((i,t,a,v,left,none))
def runs(k,mn):
    r=[];s=None
    for n,x in enumerate(list(k)+[False]):
        if x and s is None: s=n
        if not x and s is not None:
            if n-s>=mn: r.append((s,n-1))
            s=None
    return r
SG=[]
for i,t,a,v,l,m,ok in cen:
    for s,e in runs(ok,8):
        w=np.median(m[s:e+1]); c=a[s:e+1]-l[s:e+1]*(np.convolve(np.pad(m[s:e+1],4,mode="edge"),np.ones(9)/9,"valid")/2)[:,None]
        # 向かいの車線からも同じ線が出るので、番号の若い方だけ
        k=np.ones(len(c),bool)
        SG.append((i,"c",c,t[s:e+1],w,t[-1]))
done=set(); q=[]
for i,k,c,t,w,Lg in SG:
    new=np.array([not any((int(p[0]//1.5)+dx,int(p[2]//1.5)+dz) in done for dx in(-1,0,1) for dz in(-1,0,1)) for p in c]); done.update((int(p[0]//1.5),int(p[2]//1.5)) for p in c[new])
    for s,e in runs(new,6):
        solid=(t[s:e+1]>Lg-20)|(w<3.3); on=solid|((t[s:e+1]%10)<5); 
        for n in range(s,e):
            if on[n-s]: q.append((c[n],c[n+1],.15))
nc=len(q); chk=[]
for i,t,a,v,l,none in edg:
    p=a+l*1.6
    for s,e in runs(none,8):
        for n in range(s,e): chk.append((p[n],p[n+1],a[n]+l[n]*1.95))
if chk:
    X=np.array([c[2] for c in chk]); h=surf.near(V,(M==0),X); good=np.abs(np.nan_to_num(h,nan=9))<.25; hb=surf.near(V,(K==3)&(M==3),X); good|=np.abs(np.nan_to_num(hb,nan=9)+.06)<.05; hs=surf.near(V,(M==1),X); good&=~(np.abs(np.nan_to_num(hs,nan=9))<.4)
    q+= [(c[0],c[1],.15) for c,g in zip(chk,good) if g]
q=[z for z in q if np.hypot(*(z[1]-z[0])[[0,2]])>.3]; A=np.array([z[0] for z in q]); B=np.array([z[1] for z in q]); w=np.array([z[2] for z in q])/2
ha=surf.near(V,(M==0)|(K==3)|(K==2),(A+B)/2); good=np.abs(np.nan_to_num(ha,nan=9))<.6; isc=np.arange(len(q))<nc
print("中央線 m",int((good&isc).sum()),"外側線 m",int((good&~isc).sum()),"路面が無く引かない",int((~good).sum()))
A,B,w,ha=A[good],B[good],w[good],ha[good]; d=B-A; n=np.c_[-d[:,2],0*w,d[:,0]]/np.hypot(d[:,0],d[:,2])[:,None]*w[:,None]; up=np.c_[0*w,ha+.02,0*w]
a1,a2,b1,b2=A+n+up,A-n+up,B+n+up,B-n+up; TR=np.concatenate([np.stack([a1,b1,a2],1),np.stack([a2,b1,b2],1)])
cr=np.cross(TR[:,1]-TR[:,0],TR[:,2]-TR[:,0])[:,1]; TR[cr<0]=TR[cr<0][:,::-1]
np.save("/tmp/w/cenline.npy",TR)
if "fix" in sys.argv: marksio.save(D,np.concatenate([marksio.load(D),TR]))
