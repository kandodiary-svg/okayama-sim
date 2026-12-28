"""川に面した道の縁に、なめらかな護岸の斜面を作る（4m 升の地面が、のこぎりの歯のように水の上へ出て見えていた）: python3 quayline.py ND SHOWN.npz GDIR OUT.json
車線の左 1〜14m を 2m おきに調べ、続いた舗装の外の縁と高さを取り、外 6m 先が水面より低い所を線につなぐ"""
import sys,os,json,numpy as np; H_=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=["/home/claude/tl",H_]; import ln
D,S_,G,OUT=sys.argv[1:5]; g=json.load(open(G+"/g.json")); nx,nz=g["nx"],g["nz"]; h=np.fromfile(G+"/g.f32","f4").reshape(nz,nx); wl=np.fromfile(G+"/gwl.i16","<i2").reshape(nz,nx); w=wl>-32768; wy=np.where(w,wl/100.,np.nan); low=w&(h<wy-.1)
src=open(H_+"/platefix.py").read(); exec("import subprocess,os\nP2='/tmp/w/pf/plate2'\ndef probe"+src.split("def probe")[1].split("def edges")[0])
def gat(x,z,A=h):
    fx=(x-g["x0"])/4;fz=(z-g["z0"])/4;i=np.clip(np.floor(fx).astype(int),0,nx-2);j=np.clip(np.floor(fz).astype(int),0,nz-2);tx=fx-i;tz=fz-j;a,b,c,d=A[j,i],A[j,i+1],A[j+1,i],A[j+1,i+1]; return np.where(tx+tz<=1,a+(b-a)*tx+(c-a)*tz,d+(c-d)*(1-tx)+(b-d)*(1-tz))
nr=low.copy()
for _ in range(5): q=nr.copy(); q[1:]|=nr[:-1]; q[:-1]|=nr[1:]; q[:,1:]|=nr[:,:-1]; q[:,:-1]|=nr[:,1:]; nr=q
z=np.load(S_); V=z["v"];M=z["m"]; T=ln.load(D)["lanes"]; off=np.arange(1,14.01,.5); ST=[];LN=[]
for i,q in enumerate(T):
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
    if s[-1]<6: continue
    t=np.linspace(0,s[-1],int(s[-1]//2)+2); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); jj=((a[:,2]-g["z0"])/4).round().astype(int).clip(0,nz-1); ii=((a[:,0]-g["x0"])/4).round().astype(int).clip(0,nx-1)
    if not nr[jj,ii].any(): continue
    v=np.gradient(a[:,[0,2]],axis=0); v/=np.hypot(*v.T)[:,None]+1e-9; nl=np.c_[v[:,1],-v[:,0]]; ST.append(np.c_[a,nl]); LN+=[(i,k) for k in range(len(a))]          # 左 = (tz,-tx)
ST=np.vstack(ST); LN=np.array(LN)
_o=np.arange(5,27,2.); _x=ST[:,None,0]+ST[:,None,3]*_o; _z=ST[:,None,2]+ST[:,None,4]*_o; _l=low[((_z-g["z0"])/4).round().astype(int).clip(0,nz-1),((_x-g["x0"])/4).round().astype(int).clip(0,nx-1)]; _k=(_l[:,:-3]&_l[:,1:-2]&_l[:,2:-1]&_l[:,3:]).any(1); ST=ST[_k]; LN=LN[_k];   # 先に、幅 8m 以上の水が左にある所だけ
print("調べる所",len(ST)); P=np.stack([ST[:,None,0]+ST[:,None,3]*off,np.broadcast_to(ST[:,None,1]+.6,(len(ST),len(off))),ST[:,None,2]+ST[:,None,4]*off],2)
hi,lo=probe(V.astype(float),np.where(M==1,1,np.where(M==4,4,0)),P.reshape(-1,3)); y=lo[:,:2].max(1).reshape(len(ST),-1)+.6; walk=(lo[:,1].reshape(len(ST),-1)+.6>-1); on=y>-1.2
R=np.full((len(ST),4),np.nan)       # 縁の横の位置, 高さ, -, 水の高さ
E=np.full(len(ST),-1); gp=np.zeros(len(ST),int)
for k in range(len(off)): u=on[:,k]&(gp<=2); E[u]=k; gp=np.where(on[:,k]&(gp<=2),0,gp+1)
d=off[E]+.25; o=np.array([4,6,8,10,12.]); x_=ST[:,None,0]+ST[:,None,3]*(d[:,None]+o); z_=ST[:,None,2]+ST[:,None,4]*(d[:,None]+o); gh=gat(x_,z_); ii=((x_-g["x0"])/4).round().astype(int).clip(0,nx-1); jj=((z_-g["z0"])/4).round().astype(int).clip(0,nz-1); wv=wy[jj,ii]; top=ST[:,1]+y[np.arange(len(ST)),E]; wm=np.where(np.isfinite(wv[:,1:]).all(1),wv.min(1),np.nan); wm=np.where(np.isfinite(wm),wm,wv[:,1:].min(1))
u=(E>=0)&np.isfinite(wv[:,1:]).all(1)&(gh[:,1:]<wv[:,1:]).all(1)&(top-wm>1.2)&(top-wm<8); R[u]=np.c_[d,top,0*d,wm][u]
ok=np.isfinite(R[:,0]); print("川に面した所",ok.sum(),"≒",ok.sum()*2,"m"); L=[]; 
br=json.load(open(D+"/bridges.json"))["b"]
i=0
while i<len(ST):
    if not ok[i]: i+=1; continue
    j=i; last=i
    while j+1<len(ST) and LN[j+1,0]==LN[i,0] and LN[j+1,1]-LN[last,1]<=5 and LN[j+1,1]-LN[j,1]<=5:
        j+=1
        if ok[j]: last=j
    a=slice(i,last+1); i=last+1; n=a.stop-a.start
    if n<4: continue
    x=np.arange(n); k=ok[a]; d=np.interp(x,x[k],R[a,0][k]); yy=np.interp(x,x[k],R[a,1][k]); wv=np.interp(x,x[k],R[a,3][k])
    pad=lambda q,m:np.pad(q,m,mode="edge"); md=lambda q,m:np.median(np.lib.stride_tricks.sliding_window_view(pad(q,m),2*m+1),axis=1); av=lambda q,m:np.convolve(pad(q,m),np.ones(2*m+1)/(2*m+1),"valid")
    d=av(md(d,4),1); st=ST[a]; e=np.c_[st[:,0]+st[:,3]*d,np.minimum(av(md(yy,3),1),1e9),st[:,2]+st[:,4]*d]; nl=np.c_[av(st[:,3],2),av(st[:,4],2)]; nl/=np.hypot(*nl.T)[:,None]; L.append((e,nl,wv))
# となりの線とつなぐ・同じ所の重なりを除く
seen={}; Q=[]
for e,nl,wv in sorted(L,key=lambda q:-len(q[0])):
    k=np.array([not any((int(x//3)+u,int(zz//3)+v) in seen for u in(-1,0,1) for v in(-1,0,1)) for x,_,zz in e]); 
    for m in np.nonzero(k)[0]: pass
    i=0
    while i<len(e):
        if not k[i]: i+=1; continue
        j=i
        while j+1<len(e) and k[j+1]: j+=1
        a=slice(max(0,i-1),min(len(e),j+2)); i=j+1
        if a.stop-a.start>=4: Q.append((e[a],nl[a],wv[a]))
    for x,_,zz in e: seen[(int(x//3),int(zz//3))]=1
# 橋の床版の下へは入れない
def inbr(p):
    for b in br:
        q=b.get("_P"); 
        if q is None: q=b["_P"]=np.array(b["p"]).reshape(-1,3)
        if not(q[:,0].min()-15<p[0]<q[:,0].max()+15 and q[:,2].min()-15<p[2]<q[:,2].max()+15): continue
        d=np.hypot(q[:,0]-p[0],q[:,2]-p[2]); j=int(d.argmin())
        if d[j]<max(b["wl"][j],b["wr"][j])/100+1.5: return True
    return False
out=[]; tot=0
for e,nl,wv in Q:
    k=np.array([not inbr(p) for p in e]); i=0
    while i<len(e):
        if not k[i]: i+=1; continue
        j=i
        while j+1<len(e) and k[j+1]: j+=1
        if j-i>=3: out.append((e[i:j+1],nl[i:j+1],wv[i:j+1])); tot+=np.hypot(*np.diff(e[i:j+1][:,[0,2]],axis=0).T).sum()
        i=j+1
# 交差点などで切れた線をつなぐ: 終わりと次の始まりが 30m 以内・向きが近い・間の外側が水
def tryjoin(A_,B_):
    e,nl,w1=A_; f,ml,w2=B_; p,q=e[-1],f[0]; d=q-p; l=np.hypot(d[0],d[2])
    if not .3<l<30 or abs(d[1])>.06*l+.4: return None
    u=np.array([d[0],d[2]])/l; t1=(e[-1]-e[max(0,len(e)-3)])[[0,2]]; t2=(f[min(2,len(f)-1)]-f[0])[[0,2]]; t1/=np.hypot(*t1)+1e-9; t2/=np.hypot(*t2)+1e-9
    if min(u@t1,u@t2)<.75 or nl[-1]@ml[0]<.8: return None
    n=max(1,int(round(l/2))); t=np.linspace(0,1,n+1)[1:-1][:,None]; m=p+d*t; mn=nl[-1]*(1-t)+ml[0]*t
    if len(m):
        mn/=np.hypot(*mn.T)[:,None]; x_=m[:,0,None]+mn[:,0,None]*np.array([6,8,10.]); z_=m[:,2,None]+mn[:,1,None]*np.array([6,8,10.]); jj=((z_-g["z0"])/4).round().astype(int).clip(0,nz-1); ii=((x_-g["x0"])/4).round().astype(int).clip(0,nx-1)
        if low[jj,ii].mean()<.7 or any(inbr(r) for r in m): return None
    return np.vstack([e,m,f]),np.vstack([nl,mn,ml]),np.r_[w1,np.full(len(m),w1[-1]),w2]
ch=True; nj=0
while ch:
    ch=False
    for i in range(len(out)):
        best=None
        for j in range(len(out)):
            if i==j or np.hypot(*(out[j][0][0]-out[i][0][-1])[[0,2]])>30: continue
            r=tryjoin(out[i],out[j]); l=np.hypot(*(out[j][0][0]-out[i][0][-1])[[0,2]])
            if r is not None and (best is None or l<best[0]): best=(l,j,r)
        if best: out[i]=best[2]; del out[best[1]]; nj+=1; ch=True; break
tot=sum(np.hypot(*np.diff(e[:,[0,2]],axis=0).T).sum() for e,_,_ in out); print("つないだ",nj)
print("護岸の線",len(out),"長さ km",round(tot/1000,1))
json.dump({"note":"川に面した道の縁の護岸の斜面（rn/quayline.py）。l: [x,y,z,外向き x,外向き z,水面] の並び（cm、向きは 1/100）","l":[np.c_[np.round(e*100),np.round(nl*100),np.round(w_*100)].astype(int).ravel().tolist() for e,nl,w_ in out]},open(OUT,"w"),ensure_ascii=False,separators=(",",":"))
