"""白線のつなぎ目のおかしな所を数える: 続く 2 つの線の四角が、折れる（8 度超）・横にずれる（5cm 超）・重なって 2 重になる所。くさび形の切れ端も数える
python3 markjoint.py DATA [一覧.json]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio,ln
def quads(B):
    E=B[:,(1,2,0)][:,:,[0,2]]-B[:,:,[0,2]]; L=np.hypot(E[...,0],E[...,1]); r=np.arange(len(B)); o=np.argsort(L,1); j=o[:,2]; k=o[:,1]; w=2*np.abs(E[r,j,0]*E[r,k,1]-E[r,j,1]*E[r,k,0])/2/np.maximum(L[r,j],1e-9)
    # 対角線を共有する 2 枚 = 1 つの四角
    a=B[r,j]; b=B[r,(j+1)%3]; q=np.round(np.concatenate([np.minimum(a,b)[:,[0,2]],np.maximum(a,b)[:,[0,2]]],1)*50).astype(np.int64); key=((q[:,0]*73856093)^(q[:,1]*19349663)^(q[:,2]*83492791)^(q[:,3]*49979687)); u,inv,ct=np.unique(key,return_inverse=True,return_counts=True)
    return L,w,j,k,E,inv,ct
def segs(B):
    L,w,j,k,E,inv,ct=quads(B); r=np.arange(len(B)); lone=ct[inv]==1; o=np.argsort(inv,kind="stable"); s=inv[o]; f=np.nonzero(np.r_[True,s[1:]!=s[:-1]])[0]; f=f[ct[s[f]]>=2]; t0,t1=o[f],o[f+1]
    c=(B[t0,j[t0]]+B[t0,(j[t0]+1)%3])/2; e=E[t0,k[t0]]; l=np.hypot(e[:,0],e[:,1]); sh=np.sort(L[t0],1)[:,0]; d=e/np.maximum(l,1e-9)[:,None]; return c,d,l,sh,t0,t1,np.nonzero(lone)[0],L
if __name__=="__main__":
    D=sys.argv[1]; B=marksio.load(D); c,d,l,sh,t0,t1,lone,L=segs(B); ok=(sh>.08)&(sh<.32)&(l>.35)&(l>sh*1.8); c,d,l,t0=c[ok],d[ok],l[ok],t0[ok]
    P=np.concatenate([c[:,[0,2]]-d*l[:,None]/2,c[:,[0,2]]+d*l[:,None]/2]); dr=np.concatenate([-d,d]); y=np.r_[c[:,1],c[:,1]]; sid=np.r_[np.arange(len(c)),np.arange(len(c))]   # dr = 線から外へ向かう向き
    G=1.0; ce=(np.floor(P[:,0]/G).astype(np.int64)+9000)*40000+np.floor(P[:,1]/G).astype(np.int64)+9000; o=np.argsort(ce,kind="stable"); cs=ce[o]; K=[]
    for a in(-1,0,1):
        for b in(-1,0,1):
            t=ce+a*40000+b; i=np.searchsorted(cs,t); e=np.searchsorted(cs,t,"right")
            for s in range(int((e-i).max())):
                x=np.nonzero(i+s<e)[0]; z=o[i[x]+s]; g=(x<z)&(sid[x]!=sid[z])&(np.abs(y[x]-y[z])<.6); K.append(np.stack([x[g],z[g]],1))
    K=np.concatenate(K); x,z=K.T; v=P[z]-P[x]; al=(v*dr[x]).sum(1); la=np.abs(v[:,0]*dr[x,1]-v[:,1]*dr[x,0]); co=-(dr[x]*dr[z]).sum(1); ang=np.degrees(np.arccos(np.clip(co,-1,1)))
    near=(np.abs(al)<.9)&(la<.45)&(ang<50); kink=near&(np.abs(al)<.3)&(la<.2)&(ang>8); off=near&(ang<=20)&(la>.05); over=near&(ang<=20)&(al<-.12)
    T=ln.load(D); A=T["lanes"]; M=np.concatenate([p["p"][:,[0,2]] for p in A if p["c"] in "tps" and not p.get("na")]); g2=lambda p:np.unique((np.floor(p[:,0]/6).astype(np.int64)+2000)*10000+np.floor(p[:,1]/6).astype(np.int64)+2000); S=set(g2(M).tolist()); S|={s_+a*10000+b for s_ in S for a in(-1,0,1) for b in(-1,0,1)}
    big=np.array([k_ in S for k_ in ((np.floor(P[:,0]/6).astype(np.int64)+2000)*10000+np.floor(P[:,1]/6).astype(np.int64)+2000).tolist()]); m=big[x]
    print(D,"線の四角",len(c),"（続く組",int(near.sum()),"）片側だけの三角形",len(lone)); R={}
    for n,q in(("折れ",kink),("横ずれ",off),("重なり",over)): print(n,"大通り",int((q&m).sum()),"細い道",int((q&~m).sum()),"大きさ",np.percentile((ang if n=="折れ" else la if n=="横ずれ" else -al)[q&m],[25,50,75,95]).round(2) if (q&m).any() else ""); R[n]=[[round(float(P[a,0]),1),round(float(P[a,1]),1),round(float(ang[i]),1),round(float(la[i]),2),round(float(al[i]),2)] for i,a in zip(np.nonzero(q&m)[0],x[q&m])]
    if len(sys.argv)>2: json.dump(R,open(sys.argv[2],"w"))
