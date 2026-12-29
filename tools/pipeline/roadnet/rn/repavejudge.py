"""張り直しのかたまりごとに、良くなった量（破れ m2 の減り）と、悪くなった量（消えた白線 m、欠けた面・歩道・草の帯が舗装に変わった m2）をくらべ、やめるかたまりの番号を出す
python3 repavejudge.py 前TAG.npz 後TAG.npz REPAVE.npz 前torn.npz 後torn.npz OUT.json [KEEPC=x,z …]"""
import sys,json,numpy as np; sys.path[:0]=["/tmp/w/rv/w"]; import hit
from concurrent.futures import ThreadPoolExecutor
A,B,RP,TA,TB,O=sys.argv[1:7]; r=np.load(RP); C=r["cells"].astype(int); Y=r["F"].mean(1); I=r["cid"]
k=[];y=[];c=[]
for dx in range(-3,4):
    for dz in range(-3,4): k.append((C[:,0]+dx+20000).astype(np.int64)*100000+C[:,1]+dz+20000); y.append(Y); c.append(np.c_[I,np.full(len(C),abs(dx)+abs(dz))])
k=np.concatenate(k);y=np.concatenate(y);c=np.vstack(c); o=np.lexsort((c[:,1],np.round(y/2.5),k)); k,y,c=k[o],y[o],c[o]; l=np.round(y/2.5); q=np.r_[True,(np.diff(k)!=0)|(np.diff(l)!=0)]; k,y,c=k[q],y[q],c[q,0]
o_=np.arange(4)*.25+.125; ox,oz=[a.ravel() for a in np.meshgrid(o_,o_)]; X=((k//100000-20000)[:,None]+ox).ravel(); Z=((k%100000-20000)[:,None]+oz).ravel(); Yp=np.repeat(y,16); cid=np.repeat(c,16)
def top(f):
    z=np.load(f); s=hit.S.__new__(hit.S); s.v=np.ascontiguousarray(z["v"]); s.m=z["m"]; s.g=hit.L.build(s.v.ctypes.data,len(s.v),4.0); T=np.full(len(X),9,np.uint8); W=np.zeros(len(X),bool); h=np.full(len(X),np.nan)
    for a in range(0,len(X),400000):
        P=np.c_[X[a:a+400000],Z[a:a+400000]]; qi,ti,yy=s.q(P); qi=qi+a; ok=(yy<Yp[qi]+1.2)&(yy>Yp[qi]-1.5); qi,ti,yy=qi[ok],ti[ok],yy[ok]; m=s.m[ti]; o=np.argsort(yy,kind="stable"); o1=o[m[o]<=3]; T[qi[o1]]=m[o1]; h[qi[o1]]=yy[o1]; o2=o[m[o]==4]; w=np.full(len(X),-99.); w[qi[o2]]=yy[o2]; W|=(w>np.nan_to_num(h,nan=-98)-.002)&(w>-90)
    return T,W
a,b=top(A),top(B); n=int(I.max())+1; bc=lambda q:np.bincount(cid[q],minlength=n)/16.
ml=(bc(a[1])-bc(b[1]))/.15; ls=bc((a[0]<9)&(b[0]==9)); wk=bc((a[0]==1)&(b[0]==0)); gr=bc(((a[0]==3)|(a[0]==2))&(b[0]==0))
# 破れの減り
kc=dict(zip(k.tolist(),c.tolist()))
def tear(f):
    z=np.load(f); q=np.load(f.replace(".npz","_b.npz"))["bad"]>0; K=np.floor(z["K"][q]/2).astype(int); kk=(K[:,0]+20000).astype(np.int64)*100000+K[:,1]+20000; j=np.searchsorted(k,kk); j=np.minimum(j,len(k)-1); g=k[j]==kk; return np.bincount(c[j[g]],minlength=n)*.25
ta,tb=tear(TA),tear(TB); gain=ta-tb; cost=ls*1.5+wk*.8+gr*.8+np.maximum(ml,0)*.6; rv=(cost>1.5)&(cost>gain*.5); cx=np.array([C[I==i].mean(0) if (I==i).any() else (0,0) for i in range(n)])
for a_ in sys.argv[7:]:
    if a_.startswith("KEEPC="): x,z=map(float,a_[6:].split(",")); rv&=np.hypot(cx[:,0]-x,cx[:,1]-z)>60
u=np.unique(I); print("かたまり",len(u),"やめる",int(rv[u].sum()),"破れ 前 %.0f 後 %.0f"%(ta.sum(),tb.sum()),"残すかたまりの減り %.0f"%gain[u][~rv[u]].sum(),"白線の減り m %.0f"%ml.sum(),"残す %.0f"%ml[u][~rv[u]].sum(),"欠け",round(ls.sum()),round(ls[u][~rv[u]].sum()),"歩道",round(wk.sum()),round(wk[u][~rv[u]].sum()),"帯",round(gr.sum()),round(gr[u][~rv[u]].sum()))
for i in sorted(u,key=lambda i:-cost[i])[:30]: print(int(i),cx[i].round().tolist(),"やめる" if rv[i] else "残す","減り %.0f 白線 %.0f 欠け %.1f 歩道 %.1f 帯 %.1f"%(gain[i],ml[i],ls[i],wk[i],gr[i]))
json.dump([int(i) for i in u if rv[i]],open(O,"w"))
