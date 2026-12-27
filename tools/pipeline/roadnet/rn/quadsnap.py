"""白線の四角（三角形 2 枚）を 1 組として、見える路面の高さへそろえる。2 枚の高さが違って 2 本に見える所は、路面に合う方へ合わせる: python3 quadsnap.py DATA LANES SHOWN.npz [fix]"""
import sys,numpy as np; _a=sys.argv[:]; s=open("/home/claude/tl/rn/marksnap2.py").read(); h,t=s.split("n1=n2=n3=0;")
h=h.replace("B=marksio.load","act[:]=True; B=marksio.load",1); sys.argv=_a; exec(h)
S=SM.astype(np.float64); n=len(S); K=np.round(S[:,:,0]*50).astype(np.int64)*4000037+np.round(S[:,:,2]*50).astype(np.int64); P=((0,1),(1,2),(2,0))
ek=np.concatenate([np.minimum(K[:,i],K[:,j])*7919+np.maximum(K[:,i],K[:,j]) for i,j in P]); ey=np.concatenate([np.where(K[:,i]<K[:,j],S[:,i,1],S[:,j,1]) for i,j in P]); el=np.concatenate([np.hypot(S[:,i,0]-S[:,j,0],S[:,i,2]-S[:,j,2]) for i,j in P]); ti=np.tile(np.arange(n),3)
o=np.lexsort((ey,ek)); a,b=o[:-1],o[1:]; mxl=el.reshape(3,-1).max(0); m=(ek[a]==ek[b])&(el[a]>.8)&(el[a]>=mxl[ti[a]]-.01)&(el[b]>=mxl[ti[b]]-.01)&(ey[b]-ey[a]<4); pa=np.full(n,-1); dy=np.zeros(n)
A,Q,Y=ti[a[m]],ti[b[m]],(ey[b]-ey[a])[m]
for x,y,e in zip(A,Q,Y):
    if x!=y and pa[x]<0 and pa[y]<0: pa[x]=y; pa[y]=x; dy[x]=e; dy[y]=-e
mv=np.zeros(n); c=S.mean(1); two=big=skip=one=0
def lim(i,v):
    global big,skip
    if abs(v)>.45 and not lane_ok(c[i],c[i,1]+v): skip+=1; return 0.
    if abs(v)>.12: big+=1
    return v
for i in np.nonzero((np.abs(d)>.012)|(np.abs(dy)>.02))[0]:
    j=pa[i]
    if j<0:
        if sp[i]<.25 and abs(d[i])>.012: mv[i]=lim(i,d[i]+.026); one+=1
        continue
    if j<i and (abs(d[j])>.012 or abs(dy[j])>.02): continue
    if sp[i]>.4 and sp[j]>.4: continue
    # 高さを合わせた後の、それぞれのずれ。路面に合う方（ずれの小さい方）を基準にする
    p,q=(i,j) if (abs(d[i]),i)<=(abs(d[j]),j) else (j,i); r=d[p]
    base=lim(p,r+.026) if abs(r)>.012 else 0.; w=max(d[p]-base,d[q]-base-dy[q]); base+=w+.012 if .012<w<=.07 else 0.   # 片方が少し沈む時は、両方を上げる
    mv[p]=base; mv[q]=base+dy[q]
    two+=1
print("組",int((pa>=0).sum()//2),"組で直す",two,"1枚",one,"大きく",big,"残す",skip)
u=best>=0; M=np.zeros(len(B)); M[u]=mv[best[u]]; print("動かす",int((np.abs(M)>.003).sum()),"動かしたい",int((np.abs(mv)>.003).sum()))
if len(_a)>5: zz=dict(np.load(_a[3])); vv=zz["v"].copy(); I=np.nonzero(zz["m"]==4)[0]; vv[I,:,1]+=mv[:len(I)][:,None]; zz["v"]=vv; np.savez(_a[5],**zz)
if len(_a)>4: B[...,1]+=M[:,None]; marksio.save(_a[1],B)
