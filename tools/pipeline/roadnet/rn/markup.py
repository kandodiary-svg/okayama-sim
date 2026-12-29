"""路面の下へ浅く（13cm まで）隠れた白線を、隠れた深さだけ持ち上げる（元の高さに足すので、読み込みの時の寄せはそのまま効く）: python3 markup.py ND SHOWN.npz [fix]"""
import sys,os,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
os.chdir("/tmp/w/rv/w"); sys.path.insert(0,"/tmp/w/rv/w"); from hit import S as Sc
D,F=sys.argv[1:3]; D=D if D[0]=="/" else "/home/claude/tl/"+D; s=Sc(F); M=np.where(s.m==4)[0]; V=s.v[M].astype(float); W=np.array([[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[.75,.25,0],[.25,.75,0],[0,.75,.25],[0,.25,.75],[.75,0,.25],[.25,0,.75],[1/3]*3]); W=W*.94+.02
P=np.einsum("ij,njk->nik",W,V).reshape(-1,3); top=np.full(len(P),-9.)
for a in range(0,len(P),1000000):
    q=P[a:a+1000000]; qi,ti,y=s.q(q[:,[0,2]]); dy=y-q[qi,1]; g=(s.m[ti]!=4)&(s.up[ti]>.3)&(dy<.25)&(dy>-.3); np.maximum.at(top,qi[g]+a,dy[g])
LIM=float(os.environ.get("LIM",".13")); RG=os.environ.get("RG"); c_=V.mean(1); reg=np.ones(len(M),bool) if not RG else (lambda r:(c_[:,0]>r[0])&(c_[:,2]>r[1])&(c_[:,0]<r[2])&(c_[:,2]<r[3]))(list(map(float,RG.split(","))))   # RG=x0,z0,x1,z1 LIM=0.3: 決めた四角の中だけ、深い所まで
dp=top.reshape(-1,len(W)).max(1); hid=reg&(dp>.002)&(dp<LIM); up=np.where(hid,np.minimum(dp+.012,LIM-.01 if LIM<.14 else LIM),0.); print("白線",len(M),"浅く隠れた三角形",int(hid.sum()))
B=marksio.load(D).astype(np.float64); kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64); c=V.mean(1); cb=B.mean(1); ks=kk(c); o=np.argsort(ks); ks=ks[o]; bi=np.full(len(B),-1); bs=np.full(len(B),9.)
for a in(-.05,0,.05):
    for f in(-.05,0,.05):
        w=kk(cb+np.array([a,0,f])); p=np.searchsorted(ks,w)
        for q in range(4): j=np.minimum(p+q,len(ks)-1); g=ks[j]==w; r=np.hypot(c[o[j],0]-cb[:,0],c[o[j],2]-cb[:,2])+.05*np.abs(c[o[j],1]-cb[:,1]); m=g&(r<bs)&(r<.2); bs[m]=r[m]; bi[m]=o[j[m]]
u=np.where(bi>=0,up[np.maximum(bi,0)],0); x=B.reshape(-1,3); k=np.round(x[:,0]*50).astype(np.int64)*4000037+np.round(x[:,2]*50).astype(np.int64); _,iv=np.unique(k,return_inverse=True); hi=np.zeros(iv.max()+1); lo=np.full(iv.max()+1,1e9); np.maximum.at(hi,iv,np.repeat(u,3)); r=hi[iv]; r[np.repeat(u,3)<=0]=np.where(True,r,0)[np.repeat(u,3)<=0]
B[...,1]+=r.reshape(-1,3); print("持ち上げる角",int((r>0).sum()),"中央",round(float(np.median(r[r>0])),3))
if "fix" in sys.argv: marksio.save(D,B)
