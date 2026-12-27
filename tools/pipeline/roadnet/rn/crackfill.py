"""車線の幅の中の、路面の細いすき間（下の地面が暗い筋に見える所）を、画面に出る形から探して、すき間の形の小さな板でふさぐ（roadfix.json の kq = 画面の高さそのままの四角。区画の真ん中から x・z は cm、y は mm、2〜4 点目は 1 点目との差）: python3 crackfill.py DATA SHOWN.npz GROUND.f32|- [fix]
GROUND = 地面の高さの格子（試験台の BridgeKit.G を .json と .i16 に書き出した物）"""
import sys,os,json,subprocess,collections,numpy as np; A=sys.argv; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H+"/..",H]; import ln
D,N,G=A[1:4]; W="/tmp/w/ck"; T=ln.load(D); P=[]; Q=[]; L=T["lanes"]
for q in L+T["conns"]:
    if q.get("na"): continue
    c=2 if (q["c"] if "a" not in q else L[q["a"]]["c"]) in "tps" else 1
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),.5); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.stack([np.interp(t+.3,s,p[:,k])-np.interp(t-.3,s,p[:,k]) for k in(0,2)],1); v/=np.hypot(*v.T)[:,None]+1e-9
    for o in np.arange(-1.5,1.51,.6): Q.append(np.c_[a[:,0]-v[:,1]*o,a[:,2]+v[:,0]*o,a[:,1],np.full(len(a),c)].astype('f4'))
Q=np.vstack(Q); Q=Q[np.argsort(Q[:,3],kind="stable")]; Q[:,:3].astype("f4").tofile(W+"/corr.bin"); z=np.load(N); V=z["v"]; K=z["k"]; M=z["m"]; u=(M<=3)&(K!=3); R=V[u].astype("f4"); np.c_[R.reshape(-1,9),K[u]].astype("f4").tofile(W+"/t.bin")
NU=len(V); del Q,P,z; subprocess.run(["gcc","-O3","-w","-o",W+"/crack",H+"/crack.c","-lm"],check=True); print(subprocess.run([W+"/crack",W+"/t.bin",W+"/corr.bin",W+"/o.bin","0.015"],capture_output=True,text=True).stdout.strip())
o=np.fromfile(W+"/o.bin","f4").reshape(-1,12); e=o[:,7].copy().view(np.int32); k=(o[:,5]<=(1.0 if "add" in A else .5)); o=o[k]; e=e[k]
J=json.load(open(G+".json")); Hh=np.fromfile(G+".i16","<i2").reshape(J["nz"],J["nx"])/100; fx=(o[:,0]-J["x0"])/J["step"]; fz=(o[:,2]-J["z0"])/J["step"]; i=np.clip(fx.astype(int),0,J["nx"]-2); j=np.clip(fz.astype(int),0,J["nz"]-2); tx=fx-i; tz=fz-j; g=(Hh[j,i]*(1-tx)+Hh[j,i+1]*tx)*(1-tz)+(Hh[j+1,i]*(1-tx)+Hh[j+1,i+1]*tx)*tz; d=o[:,1]-g; k=d>.1; print("深い点",int(k.sum()),"長さ m",round(float(o[k,6].sum())))
o=o[k]; e=e[k]
# 向かい合う縁の片方だけ残す
hg=collections.defaultdict(list); keep=np.ones(len(o),bool)
for i,r in enumerate(o):
    x,z_=r[0]+r[3]*r[5],r[2]+r[4]*r[5]; a,b=int(x//.6),int(z_//.6); dup=False
    for da in(-1,0,1):
        for db in(-1,0,1):
            for j in hg.get((a+da,b+db),()):
                q=o[j]
                if q[3]*r[3]+q[4]*r[4]<-.8 and np.hypot(q[0]-x,q[2]-z_)<.3 and abs(q[1]-r[1])<.4: dup=True
    if dup: keep[i]=False
    else: hg[(int(r[0]//.6),int(r[2]//.6))].append(i)
o=o[keep]; e=e[keep]; print("片側だけ",len(o),"長さ m",round(float(o[:,6].sum())))
import rawroad; RL=rawroad.Lv(R); F=json.load(open(D+"/roadfix.json")); KP=F.setdefault("kq",{}); KP=KP if "add" in A else F.update(kq={}) or F["kq"]; n=sk=0; run=[]
def flush():
    global run
    r=np.array(run); run=[]
    if len(r): put(r)
def put(r):
    """段があって足せない時は半分ずつに分けて、段に合う細かい板にする（add のとき）"""
    if one(r) or "add" not in A: return
    global sk
    if len(r)>1: sk-=1; put(r[:len(r)//2]); put(r[len(r)//2:])
def one(r):
    global n,sk
    a,b=r[0],r[-1]; h=a[6]/2+.03; dx,dy,dz=a[9:12]; w=max(r[:,5])+.05; p0=a[:3]-np.array([dx,dy,dz])*h; p1=b[:3]+np.array([dx,dy,dz])*h; nn=np.array([a[3],0,a[4]]); f0=p0+nn*w; f1=p1+nn*w; f0[1]=a[8]-dy*h; f1[1]=b[8]+dy*h; p0=p0-nn*.03; p1=p1-nn*.03; q=np.stack([p0,p1,f1,f0]); q[:,1]-=.012
    up=0; fl=0
    for s in(.05,.25,.5,.75,.95):
        for t in(.04,.3,.7,.96):
            x=(q[0]*(1-s)+q[1]*s)*(1-t)+(q[3]*(1-s)+q[2]*s)*t; H_=RL.at(x[0],x[2]); fl+=len(H_)>0 and not (np.abs(H_-x[1])<.12).any() and ((H_<x[1])&(H_>x[1]-1.2)).any(); H_=H_[np.abs(H_-x[1])<.5] if len(H_) else H_
            if len(H_): up=max(up,x[1]-float(H_.max())+.008)
    if up>(.2 if "add" in A and len(r)==1 else .12) or fl>4: sk+=1; return False      # 段の上に張り出す板は足さない
    q[:,1]-=up; f=f"road@{int(a[0]//800)}_{int(a[2]//800)}"
    if f not in F["trib"] and f not in F["files"]: sk+=1; return True
    ox,oz=int(a[0]//800)*800+400,int(a[2]//800)*800+400; I=np.c_[np.round((q[:,0]-ox)*100),np.round(q[:,1]*1000),np.round((q[:,2]-oz)*100)].astype(int); I[1:]-=I[0]; KP.setdefault(f,[]).extend(I.ravel().tolist()); n+=1; return True
le=None
for r,q in zip(o,e):
    if run and (q!=le or np.hypot(r[0]-run[-1][0],r[2]-run[-1][2])>r[6]*1.5): flush()
    run.append(r); le=q
flush(); print("ふさぐ板",n,"段があって足さない",sk)
if len(A)>4: json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
