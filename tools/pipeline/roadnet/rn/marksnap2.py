"""画面に出る形で路面の下に隠れた（または浮いた）白線を、見える路面の差だけ上げ下げする: python3 marksnap2.py DATA(geo) LANES SHOWN.npz [fix]
路面がすぐ近く（±12cm）ならそのまま差を足す。大きくずれた物（〜2.2m）は、その路面に車線が乗っている所だけ"""
import sys,numpy as np; _a=sys.argv; src=open("/home/claude/tl/rn/markshown.py").read().split('e=(A[:,1]-A[:,0])')[0]; sys.argv=["x",_a[3]]
src=src.replace("R=V[M<=3];","KK=z['k']; R=V[(M<=3)&(KK!=3)&(KK!=2)];"); exec(src)   # 橋の床版は除く
SM=A; top=np.where(mx>-1e8,mx,np.nan).reshape(-1,3); nr=near.reshape(-1,3); sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio,ln
D=np.where(top>.012,top,np.where(nr<-.05,nr,0)); D=np.where(np.isnan(D),0,D); D=np.where(np.abs(D)>2.2,0,D); d=np.median(D,1); sp=np.ptp(D,axis=1); act=(np.abs(d)>.012)&(sp<.25)
B=marksio.load(_a[1]); cs=SM.mean(1); cb=B.mean(1); key=lambda c:(np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64)); ks=key(cs[act]); o=np.argsort(ks); ks=ks[o]; ia=np.nonzero(act)[0][o]; best=np.full(len(B),-1); bd=np.full(len(B),9.)
for dx in(-1,0,1):
    for dz in(-1,0,1):
        kb=key(cb+np.array([dx*.05,0,dz*.05])); p=np.searchsorted(ks,kb)
        for q in range(4):
            j=np.minimum(p+q,len(ks)-1); ok=ks[j]==kb; e=np.hypot(cs[ia[j],0]-cb[:,0],cs[ia[j],2]-cb[:,2])+.05*np.abs(cs[ia[j],1]-cb[:,1]); u=ok&(e<bd)&(e<.12+.05*2.5); best[u]=ia[j[u]]; bd[u]=e[u]
T=ln.load(_a[2]); L=T["lanes"]; PL=[]
for q in L+[c for c in T["conns"] if not L[c["a"]].get("na") and not L[c["b"]].get("na")]:
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,s[-1],max(2,int(s[-1]/2)+1)); PL.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1))
PL=np.vstack(PL); lk=np.floor(PL[:,0]/4).astype(np.int64)*100003+np.floor(PL[:,2]/4).astype(np.int64); lo_=np.argsort(lk); lk=lk[lo_]; PL=PL[lo_]
def lane_ok(c,y):
    m=[]
    for a in(-1,0,1):
        for b in(-1,0,1):
            k=(int(c[0]//4)+a)*100003+int(c[2]//4)+b; i,j=np.searchsorted(lk,k),np.searchsorted(lk,k,"right"); m.append(PL[i:j])
    m=np.vstack(m); return len(m) and (np.abs(m[:,1]-y)<.45).any()
n1=n2=n3=0; u=np.nonzero(best>=0)[0]; mv=np.zeros(len(B))
for i in u:
    b=best[i]; v=d[b]
    if abs(v)>.12:
        big=abs(v)>.45
        if big and not lane_ok(cs[b],cs[b,1]+v): n3+=1; continue
        n2+=1
    else: n1+=1
    mv[i]=v+.026
print("白線",len(B),"小さく直す",n1,"大きく直す",n2,"残す",n3)
if len(_a)>4: B[...,1]+=mv[:,None]; marksio.save(_a[1],B)
