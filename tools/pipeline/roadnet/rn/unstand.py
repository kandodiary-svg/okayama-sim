"""前の版では見えていなかったのに、割った後に残って車線の上や横に立つ・浮く舗装と歩道の切れ端を、元の形から消す: python3 unstand.py ND NEW.npz OLD.npz [fix]
（元は 1 枚の急な板で、ゲームが丸ごと捨てていた物。細かく割ると 1 枚ごとの高さの差が小さくなり、捨てられずに残った (2426,939)）"""
import sys,json,zlib,base64,ctypes,subprocess,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,NW,OL=sys.argv[1:4]; fix="fix" in sys.argv; subprocess.run(["gcc","-O3","-w","-shared","-fPIC","-o","/tmp/w/tearsee.so","/home/claude/tl/rn/tearsee.c","-lm"],check=True); C=ctypes.CDLL("/tmp/w/tearsee.so"); ip=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def ld(f): z=np.load(f); return z["v"].reshape(-1,3,3),z["m"]
P=[]
for kd in("lanes","conns"):
    for l in ln.load(ND)[kd]:
        if l.get("na"): continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]>.3: t=np.arange(0,s[-1]+.4,.8); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1))
P=np.vstack(P); ky=lambda x,z:(np.floor(x/3).astype(np.int64)+4000)*10000+np.floor(z/3).astype(np.int64)+4000; k=ky(P[:,0],P[:,2]); o=np.argsort(k,kind="stable"); k=k[o]; P=P[o]
V,M=ld(NW); T=V[M<=1].astype("f8"); K=M[M<=1]; del V,M; c=T.mean(1); nx=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); L=np.linalg.norm(nx,axis=1); s=L>1e-3; T,K,c,nx,L=T[s],K[s],c[s],nx[s],L[s]; fl=np.abs(nx[:,1])/L; dy=np.ptp(T[:,:,1],1)
# 車線との高さの差（横 2.4m 以内、上下 3m 以内のいちばん近い点）
q=ky(c[:,0],c[:,2]); near=np.zeros(len(c),bool); uk=np.unique(k); up_=np.full(len(c),-9.); bd=np.full(len(c),9.)
for i in(-1,0,1):
    for j in(-1,0,1):
        kk=q+i*10000+j; lo=np.searchsorted(k,kk); hi=np.searchsorted(k,kk,"right")
        for r in range(int((hi-lo).max())):
            m=np.nonzero(lo+r<hi)[0]; e=lo[m]+r; d=np.hypot(P[e,0]-c[m,0],P[e,2]-c[m,2]); h=c[m,1]-P[e,1]; g=(d<2.4)&(np.abs(h)<3)&(np.abs(h)<np.abs(up_[m])); bd[m[g]]=d[g]; up_[m[g]]=h[g]
import os
TH=float(os.environ.get("TH",".35"))   # 車線のすぐ上（1.4m 以内）はこの高さから
cand=((up_>.35)&(bd<2.4))|((up_>TH)&(bd<1.4))|((fl<.9)&(dy>.22)&(L>.02)&~((np.abs(up_)<.3)&(bd<1.6)))
if os.environ.get("ONLY"): cand[:]=False   # REG・REGA の円の中だけ
for r in os.environ.get("REG","").split():   # x,z,r: この円の中の歩道は、前の版に無い物を全部
    x_,z_,r_=map(float,r.split(",")); cand|=(K==1)&(np.hypot(c[:,0]-x_,c[:,2]-z_)<r_)
for r in os.environ.get("REGA","").split():   # x,z,r,y: この円の中の、y より上の物（空に浮く切れ端）
    x_,z_,r_,y_,Y_=(list(map(float,r.split(",")))+[999.])[:5]; cand|=(np.hypot(c[:,0]-x_,c[:,2]-z_)<r_)&(c[:,1]>y_)&(c[:,1]<Y_)
T,K,c,fl,dy,up_,bd=T[cand],K[cand],c[cand],fl[cand],dy[cand],up_[cand],bd[cand]; print("候補",len(T))
V,M=ld(OL); S=np.ascontiguousarray(V[M<=3],dtype="f4"); del V,M
def top(P): P=np.ascontiguousarray(P); r=np.zeros(len(P)); C.top(ctypes.c_long(len(S)),ip(S),ctypes.c_long(len(P)),ip(P),ip(r)); return r
a=top(c+np.array([0,-1.2,0]))   # y-3.7〜y+0.4 のいちばん高い面
new=np.abs(a-c[:,1])>(.15 if TH<.35 else .3); a2=top(c+np.array([0,-.1,0])); new&=~((np.abs(a2-c[:,1])<.9)&(fl>.96)&(up_>.5)); T,K,c,fl,dy,up_,bd=[x[new] for x in(T,K,c,fl,dy,up_,bd)]; ar=np.abs(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])[:,1])/2; print("前の版に無い物",len(T),"m2",round(ar.sum(),1),"舗装",int((K==0).sum()),"歩道",int((K==1).sum()))
g=np.round(c[:,[0,2]]/15).astype(int)*15; u,i=np.unique(g,axis=0,return_inverse=True); w=np.bincount(i.ravel(),ar); o=np.argsort(-w)[:26]; print([(u[j].tolist(),round(float(w[j]),1)) for j in o])
sg=lambda t:np.sort(np.round(t[:,:,0]*20).astype(np.int64)*10**7+np.round(t[:,:,2]*20).astype(np.int64),axis=1)
D={}
for t,kk in zip(sg(T),K):
    D.setdefault((int(kk),int(t.sum())//40),1)
Kx=np.unique(np.round(c[:,0]*20).astype(np.int64)*10**7+np.round(c[:,2]*20).astype(np.int64))
if os.environ.get("OUTN"):   # 消した後の見え方（書き出しを待たずに次の道具へ渡す）
    z=np.load(NW); v=z["v"]; m=z["m"]; w=v.reshape(-1,3,3).mean(1).astype("f8"); r=(np.round(w[:,0]*20).astype(np.int64),np.round(w[:,2]*20).astype(np.int64)); h=np.zeros(len(w),bool)
    for i in(-1,0,1):
        for j in(-1,0,1): h|=np.isin((r[0]+i)*10**7+r[1]+j,Kx)
    h&=m<=1; np.savez(os.environ["OUTN"],v=v[~h],m=m[~h]); print("絵から消した",int(h.sum())); del z,v,m,w
J=json.load(open(ND+"/scene.json")); B={}; n=0; A_=0
for ch in J["chunks"]:
    if ch["layer"]!="road" or ch["mat"] not in("asphalt","paving") or "pos" not in ch: continue
    f=ch["file"]
    if f not in B: B[f]=[bytearray(zlib.decompress(base64.b64decode(open(ND+"/"+J["files"][f]["file"]).read().strip()))),0]
    q=np.frombuffer(B[f][0],np.int16,ch["count"]*3,ch["pos"]).reshape(-1,3,3); w=q.mean(1)*ch["scale"]+np.array(ch["origin"]); r=np.round(w[:,0]*20).astype(np.int64),np.round(w[:,2]*20).astype(np.int64); h=np.zeros(len(q),bool)
    for i in(-1,0,1):
        for j in(-1,0,1): h|=np.isin((r[0]+i)*10**7+r[1]+j,Kx)
    if h.any():
        n+=int(h.sum())
        if fix: q[h,1]=q[h,0]; q[h,2]=q[h,0]; B[f][1]=1
print("元の形から消した",n)
if fix:
    import os
    for f,(b,ch_) in B.items():
        if ch_: open(ND+"/"+J["files"][f]["file"],"w").write(base64.b64encode(zlib.compress(bytes(b),9)).decode())
