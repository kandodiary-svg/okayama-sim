"""路面の中に見える、縁の壁・床版・橋の薄茶色の縦の面: python3 wallaudit.py ND SHOWN.npz [出力.npy]  （/tmp/w/walls.f32 と walls_bk.f32 は dump が書く）"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
z=np.load(sys.argv[2]); V=z["v"]; M=z["m"]; K=z["k"]
e=np.fromfile("/tmp/w/walls.f32",np.float32).reshape(-1,3,3); b=np.fromfile("/tmp/w/walls_bk.f32",np.float32).reshape(-1,10)
import os; co=np.fromfile("/tmp/w/walls_c.u8",np.uint8) if os.path.exists("/tmp/w/walls_c.u8") else np.zeros(len(e),np.uint8); co=np.r_[co,np.zeros(len(b),np.uint8)]
T=np.concatenate([e,b[:,:9].reshape(-1,3,3)]).astype(np.float64); k=np.r_[np.full(len(e),1),b[:,9].astype(int)]
N3=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); f=np.abs(N3[:,1])<.3*np.maximum(np.linalg.norm(N3,axis=1),1e-9); T,k,co=T[f],k[f],co[f]
E=np.stack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]],1); lh=np.hypot(E[:,:,1,0]-E[:,:,0,0],E[:,:,1,2]-E[:,:,0,2]); y=E[:,:,:,1].mean(2)+np.where(lh<.05,-99,0); j=y.argmax(1); r=np.arange(len(T)); A=E[r,j,0]; B=E[r,j,1]; L=lh[r,j]; top=T[:,:,1].max(1); ok=(L>.05)&(np.minimum(A[:,1],B[:,1])>T[:,:,1].min(1)+.02)
A,B,L,k,co=A[ok],B[ok],L[ok],k[ok],co[ok]; mid=(A+B)/2; n=np.c_[-(B-A)[:,2],np.zeros(len(A)),(B-A)[:,0]]/L[:,None]
src=open("/home/claude/tl/rn/markshown.py").read().split("e=(A[:,1]-A[:,0])")[0]; src=src[src.index("G=4.;"):]
def near(mask,P): g=dict(R=V[mask].astype(np.float64),P=P,np=np); exec(src,g); q=g["near"]; return np.where(np.abs(q)<1e8,q,np.nan),np.where(g["mx"]>-1e8,g["mx"],np.nan)
P=np.r_[mid+n*.25,mid-n*.25]; SD=(M==1)|(M==2)|((M==3)&(np.arange(len(M))<0)); AS=M==0; h,mx=near((M<=3)&~SD,P); N=len(mid); ha,_=near(AS,P); h=np.where(np.r_[k,k]==1,ha,h); h=h.reshape(2,N); hi=np.fmax(*h); lo=np.fmin(*h)
D=ln.load("/home/claude/tl/"+sys.argv[1]); c=set()
for q in D["lanes"]+D["conns"]:
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+.5,.5); x,yy,w=[np.interp(t,s,p[:,i]) for i in(0,1,2)]
    for dx in(-1,0,1):
        for dz in(-1,0,1): c.update(zip((np.floor(x)+dx).astype(int).tolist(),(np.floor(w)+dz).astype(int).tolist(),np.floor(yy/1.5).astype(int).tolist()))
inl=np.array([any((int(np.floor(m[0])),int(np.floor(m[2])),int(np.floor(m[1]/1.5))+d) in c for d in(-1,0,1)) for m in mid])
hs,_=near(SD,P); hs=hs.reshape(2,-1); sw=(hs>h+.01)&(hs<.3)|(np.isnan(h)&~np.isnan(hs)); both=~np.isnan(h).any(0)&~sw.any(0); vis=inl&both&(hi<.12)&(hi>-.15)&(lo<-.02)&(lo>-1.2)
print("舗装の色にした壁",int(co.sum()),"そのうち車線の中の段",int((vis&(co>0)).sum()),"残りの段",int((vis&(co==0)&(k==1)).sum()),round(L[vis&(co==0)&(k==1)].sum()),"m"); hh=np.maximum(0,-lo); print("段の高さ、残り",np.percentile(hh[vis&(co==0)&(k==1)],[10,50,90]).round(2))
for kk,nm in((1,"縁の壁"),(2,"床版"),(3,"橋")):
    s=k==kk; print(nm,"縦の面",int(s.sum()),"車線の中",int((s&inl).sum()),"両側が路面で段が見える",int((s&vis).sum()),"長さm",round(L[s&vis].sum()),"段 cm 25/50/75%",np.percentile(-lo[s&vis]*100,[25,50,75]).round() if (s&vis).any() else "")
    s=inl&(k==kk)&~both&(hi<.12)&(hi>-.12); print("   片側に路面なし",int(s.sum()),round(L[s].sum()),"m")
if len(sys.argv)>3: np.savez(sys.argv[3],mid=mid[vis],L=L[vis],k=k[vis],co=co[vis],lo=lo[vis],hi=hi[vis],A=A[vis],B=B[vis],n=n[vis])
