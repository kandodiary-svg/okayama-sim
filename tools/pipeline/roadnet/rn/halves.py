"""白線の四角を作る 2 枚の三角形の高さが、画面で食い違う（2 本に見える）所を、車線の高さに近い方へそろえる: python3 halves.py DATA SHOWN.npz [fix]"""
import sys,numpy as np; _a=sys.argv[:]; D,NP_=_a[1:3]; src=open("/home/claude/tl/rn/floatfix.py").read().split("z=np.load(NP_)")[0]; sys.argv=["x",D,""]; exec(src)
NP_=_a[2]; z=np.load(NP_); S=z["v"][z["m"]==4].astype(np.float64); n=len(S); K=np.round(S[:,:,0]*50).astype(np.int64)*4000037+np.round(S[:,:,2]*50).astype(np.int64)
ek=np.concatenate([np.minimum(K[:,i],K[:,j])*7919+np.maximum(K[:,i],K[:,j]) for i,j in((0,1),(1,2),(2,0))]); ey=np.concatenate([np.where(K[:,i]<K[:,j],S[:,i,1],S[:,j,1]) for i,j in((0,1),(1,2),(2,0))]); el=np.concatenate([np.hypot(S[:,i,0]-S[:,j,0],S[:,i,2]-S[:,j,2]) for i,j in((0,1),(1,2),(2,0))]); t=np.tile(np.arange(n),3)
o=np.lexsort((ey,ek)); a,b=o[:-1],o[1:]; m=(ek[a]==ek[b])&(el[a]>.8); dy=ey[b]-ey[a]; q=m&(dy>.04)&(dy<4); print("四角の対",int(m.sum()),"高さが食い違う",np.histogram(dy[q],bins=[.04,.1,.3,1,4])[0])
A,B=t[a[q]],t[b[q]]; c=S.mean(1); la=np.abs(lane(c[A])); lb=np.abs(lane(c[B])); la=np.where(np.isnan(la),0,la); lb=np.where(np.isnan(lb),0,lb); mv={}
for x,y,d,p,r in zip(A,B,dy[q],la,lb):
    if x in mv or y in mv: continue
    if p<=r: mv[int(y)]=-d
    else: mv[int(x)]=d
R=marksio.load(D); cb=R.mean(1); kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64); I=np.array(list(mv)); V=np.array([mv[i] for i in I]); ks=kk(c[I]); o=np.argsort(ks); ks=ks[o]; I=I[o]; V=V[o]; hit=np.zeros(len(R),bool)
for e in(-.05,0,.05):
    for f in(-.05,0,.05):
        w=kk(cb+np.array([e,0,f])); p=np.minimum(np.searchsorted(ks,w),len(ks)-1); g=(ks[p]==w)&~hit; g&=np.hypot(c[I[p],0]-cb[:,0],c[I[p],2]-cb[:,2])<.04; R[g,:,1]+=V[p][g][:,None]; hit|=g
print("直す",len(mv),"見つけた",int(hit.sum()))
if len(_a)>3: marksio.save(D,R)
