"""車線の帯（幅 3.4m と、車線の間 3m までのすき間）で、路面が破れている所を 0.5m の点で数える:
 穴 = 車線の高さから -12cm〜+35cm に面が無い / 段 = いちばん上の面が車線の高さから 7cm より離れている / かけら = いちばん上が歩道・擁壁など（舗装でない）
python3 torn.py ND SHOWN.npz TAG.npz OUT.npz [CLS=tps] [x0,z0,x1,z1]"""
import sys,os,numpy as np; sys.path[:0]=["/home/claude/tl","/tmp/w/rv/w"]; import ln; from hit import S as Sc
from multiprocessing import Pool
ND,F,TG,OUT=sys.argv[1:5]; CLS=os.environ.get("CLS","tps"); BOX=next((tuple(map(float,a.split(","))) for a in sys.argv[5:] if "," in a),None)
BW=float(os.environ.get("BW","1.7")); T=ln.load(ND); L,C=T["lanes"],T["conns"]; ST=.5
def cl(i,l): return l["c"] if "c" in l else L[l["a"]]["c"]
def cells():
    """0.5m 升 → 高さ（近い車線の重み付き平均）。上下に重なる道は高さの段ごとに別（段=車線の組ごとの高さ 2.5m 刻みでなく、近い点どうしの差 1.2m で分ける）"""
    K=[];Y=[];W=[]
    for i,l in enumerate(L+C):
        if l.get("na") or cl(i,l) not in CLS: continue
        p=l["p"]
        if BOX and not((p[:,0].max()>BOX[0]-5)&(p[:,0].min()<BOX[2]+5)&(p[:,2].max()>BOX[1]-5)&(p[:,2].min()<BOX[3]+5)): continue
        d=np.hypot(np.diff(p[:,0]),np.diff(p[:,2])); s=np.r_[0,np.cumsum(d)]
        if s[-1]<.5: continue
        n=int(s[-1]/.4)+2; t=np.linspace(0,s[-1],n); q=np.c_[[np.interp(t,s,p[:,k]) for k in range(3)]].T; dx=np.gradient(q[:,0]); dz=np.gradient(q[:,2]); h=np.hypot(dx,dz)+1e-9; nx_,nz_=-dz/h,dx/h
        for o in np.arange(-BW,BW+.01,.4):
            K.append(np.c_[np.floor((q[:,0]+nx_*o)/ST),np.floor((q[:,2]+nz_*o)/ST)].astype(np.int64)); Y.append(q[:,1]); W.append(np.full(n,1/(.2+abs(o))))
    K=np.vstack(K); Y=np.concatenate(Y); W=np.concatenate(W); lv=np.floor(Y/1.5).astype(np.int64)
    # 同じ升の中で、高さの順に並べ、1.2m より空いたら別の段
    o=np.lexsort((Y,K[:,1],K[:,0])); K,Y,W=K[o],Y[o],W[o]; nw=np.r_[True,(np.diff(K,axis=0)!=0).any(1)|(np.diff(Y)>1.2)]; g=np.cumsum(nw)-1; w=np.bincount(g,W); return K[nw],np.bincount(g,W*Y)/w
def job(a):
    P,H=a; qi,ti,y=s.q((P+.5)*ST); m=M[ti]; d=y-H[qi]; n=len(P); ok=(m<=3)&(d>-.12)&(d<.35); st=np.zeros(n,np.uint8)
    top=np.full(n,-9.); np.maximum.at(top,qi[ok],d[ok]); hole=top<-1; st[hole]=1
    lo=np.full(n,-9.); q=(m<=3)&(d>-2)&(d<=-.12); np.maximum.at(lo,qi[q],d[q])
    st[~hole&(np.abs(top)>.07)]=2; t=ok&(np.abs(d-top[qi])<1e-4)&(m!=0); x=np.zeros(n,bool); x[qi[t]]=True; t2=ok&(np.abs(d-top[qi])<.006)&(m==0); x[qi[t2]]=False; st[x]=3
    return st,np.where(hole,lo,top)
if __name__=="__main__":
    K,H=cells(); 
    if BOX: b=((K+.5)*ST); q=(b[:,0]>BOX[0])&(b[:,0]<BOX[2])&(b[:,1]>BOX[1])&(b[:,1]<BOX[3]); K,H=K[q],H[q]
    o=np.lexsort((K[:,0]//40,K[:,1]//40)); K,H=K[o],H[o]; s=Sc(F); M=np.load(TG)["m"]; N=300000
    J=[(K[i:i+N],H[i:i+N]) for i in range(0,len(K),N)]
    with Pool(3) as p: R=p.map(job,J,1)
    st=np.concatenate([r[0] for r in R]); d=np.concatenate([r[1] for r in R]); print("升",len(K),"穴 %d 段 %d かけら %d"%tuple((st==k).sum() for k in(1,2,3)),"m2",(np.bincount(st,minlength=4)*.25).round().tolist()); np.savez(OUT,K=K,H=H,st=st,d=d)
    B=(K//24); u,inv=np.unique(B,axis=0,return_inverse=True); c=np.bincount(inv.ravel(),st>0)*.25; o=np.argsort(-c); print("12m 升で悪い面積 >=3m2",int((c>=3).sum()),">=8",int((c>=8).sum()),">=20",int((c>=20).sum())); print([(int(u[i][0]*12+6),int(u[i][1]*12+6),round(float(c[i]),1)) for i in o[:40]])
