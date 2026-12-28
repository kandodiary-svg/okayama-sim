"""roadfix.json の kq・keep（画面の高さそのままの板）を、fit.py の面の 2cm 下へ合わせる: python3 fitkq.py ND"""
import sys,json,numpy as np; ND=sys.argv[1]; src=open("/home/claude/tl/rn/splitfit.py").read(); sys.argv=["x",ND,"-","-"]; exec(src[:src.index("s=json.load(open(D+")].split('"""',2)[2])
R_=json.load(open(ND+"/roadfix.json")); n=0; c=0
for f,a in R_["kq"].items():
    m=f.split("@")[1].split("_"); ox,oz=int(m[0])*800+400,int(m[1])*800+400; A=np.array(a,np.int64).reshape(-1,4,3); A[:,1:]+=A[:,:1]; Q=np.stack([A[...,0].ravel()/100+ox,A[...,1].ravel()/1000,A[...,2].ravel()/100+oz],1); t=target(Q)-.02; e=np.isfinite(t)&(np.abs(t-Q[:,1])>.03); e=(e.reshape(-1,4).any(1)[:,None]&np.isfinite(t).reshape(-1,4)).ravel()
    if e.any(): y=A[...,1].ravel(); y[e]=np.round(t[e]*1000); A[...,1]=y.reshape(-1,4); n+=int(e.reshape(-1,4).any(1).sum()); A[:,1:]-=A[:,:1]; R_["kq"][f]=A.ravel().tolist()
for f,a in R_["keep"].items():
    Q=np.array(a,float).reshape(-1,3); t=target(Q)-.02; e=np.isfinite(t)&(np.abs(t-Q[:,1])>.03)
    if e.any(): Q[e,1]=t[e]; c+=int(e.sum()); R_["keep"][f]=[round(float(v),3) for v in Q.ravel()]
json.dump(R_,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("動かした板",n,"埋め物の点",c)
