"""車線より高く浮いた帯（roadfix）を外し、浮いた白線を車線の高さへ下ろす: python3 floatfix.py DATA SHOWN.npz [fix]
白線は、画面に出る高さが、3.5m 以内のどの車線の高さとも 0.9m より違う物。元の高さに、その差だけ足す（読み込む時の持ち上げはそのまま）"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,marksio
from collections import defaultdict,Counter
D,NP_=sys.argv[1:3]; T=ln.load(D); P=[]
for g in("lanes","conns"):
    for e in T[g]:
        p=e["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(2,int(d[-1]/1.5)+1); u=np.linspace(0,d[-1],n); P.append(np.stack([np.interp(u,d,p[:,k]) for k in(0,1,2)],1))
P=np.vstack(P); G=3.5; key=lambda x,z:(np.floor(x/G).astype(np.int64)+5000)*20000+np.floor(z/G).astype(np.int64)+5000; k=key(P[:,0],P[:,2]); o=np.argsort(k,kind="stable"); k=k[o]; P=P[o]
def lane(C):   # いちばん高さの近い車線との差（車線 − 点）。無ければ nan
    b=np.full(len(C),np.nan); nn=np.full(len(C),np.nan); nd=np.full(len(C),1e9)
    for a in(-1,0,1):
        for c in(-1,0,1):
            q=key(C[:,0]+a*G,C[:,2]+c*G); i=np.searchsorted(k,q); j=np.searchsorted(k,q,"right")
            for s in range(int((j-i).max())):
                m=np.nonzero(i+s<j)[0]; p=P[i[m]+s]; h=np.hypot(p[:,0]-C[m,0],p[:,2]-C[m,2]); g=h<G; m=m[g]; dy=p[g,1]-C[m,1]; h=h[g]
                w=np.isnan(b[m])|(np.abs(dy)<np.abs(b[m])); b[m[w]]=dy[w]
    return b
z=np.load(NP_); S=z["v"][z["m"]==4].astype(np.float64); c=S.mean(1); b=lane(c); fl=np.abs(b)>.9; print("白線の三角形",len(S),"車線と合わない",int(fl.sum()),"m2",round(float((np.abs((S[:,1,0]-S[:,0,0])*(S[:,2,2]-S[:,0,2])-(S[:,1,2]-S[:,0,2])*(S[:,2,0]-S[:,0,0]))/2)[fl].sum())),"上に",int((b<-.9).sum()),"下に",int((b>.9).sum()))
C=Counter(zip((c[fl,0]//60).astype(int),(c[fl,2]//60).astype(int))); print([(i*60+30,j*60+30,n) for (i,j),n in C.most_common(20)])
import subprocess,os; W="/tmp/w/sl"; z0=np.load(os.environ["BASE"]); z0["v"][z0["m"]<=3].astype(np.float32).tofile(W+"/m0.f32"); del z0   # BASE: 帯を足す前の、画面に出る路面
def road(p): np.c_[np.zeros((len(p),2)),p].tofile(W+"/f.f64"); subprocess.run([W+"/slit",W+"/m0.f32",W+"/f.f64",W+"/f.u8"],check=True); return np.fromfile(W+"/f.u8",np.uint8)==0
U=np.nonzero(b<-.9)[0]; q=c[U].copy(); q[:,1]+=b[U]; ok=~road(c[U])&road(q); b[U[~ok]]=0; print("印の高さに道が無く、車線の高さに道がある",int(ok.sum()))
B=marksio.load(D); cb=B.mean(1); kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64); I=np.nonzero(b<-.9)[0]; ks=kk(c[I]); o=np.argsort(ks); ks=ks[o]; I=I[o]; add=np.zeros(len(B)); hit=np.zeros(len(B),bool)
for a in(-.05,0,.05):
    for e in(-.05,0,.05):
        q=kk(cb+np.array([a,0,e])); p=np.minimum(np.searchsorted(ks,q),len(ks)-1); g=(ks[p]==q)&~hit; d=np.hypot(c[I[p],0]-cb[:,0],c[I[p],2]-cb[:,2]); g&=(d<.09)&(np.abs(c[I[p],1]-cb[:,1])<4); add[g]=b[I[p]][g]; hit|=g
print("元の白線で見つかった",int(hit.sum()))
J=json.load(open(D+"/roadfix.json")); A=json.load(open("/home/claude/tl/nd_48/roadfix.json"))["files"]; rm=0; m=0.
for f,L in J["files"].items():
    if not f.startswith("road@"): continue
    old={json.dumps(a) for a in A.get(f,[])}; ce=np.array([np.array(a,float).reshape(-1,3).mean(0) for a in L]) if L else np.zeros((0,3))
    if not len(ce): continue
    y=lane(ce); r_=road(ce); keep=[]
    for a,dy,on in zip(L,y,r_):
        if json.dumps(a) in old or on or not dy<-.9: keep.append(a)
        else: rm+=1
    J["files"][f]=keep
print("外す帯",rm)
if len(sys.argv)>3: B[hit,:,1]+=add[hit][:,None]; marksio.save(D,B); json.dump(J,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
