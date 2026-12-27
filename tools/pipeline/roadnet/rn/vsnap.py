"""白線の角ごとに、画面の路面の高さ（＋2.6cm）へ置く。三角形ごとに平らに動かすと、坂で線が階段のように折れて見えるので、最後に必ず通す。
同じ場所の角は同じだけ動くので、線がつながったままになる: python3 vsnap.py DATA SHOWN.npz [fix [OUT.npz]]"""
import sys,subprocess,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio
D,NP_=_a[1:3]; z=np.load(NP_); V=z["v"]; M=z["m"]; K=z["k"]; R=V[(M<=3)&(K!=2)&(K!=3)&(K!=1)].astype(np.float32); S=V[M==4].astype(np.float64); del V
c=S.mean(1); P=S+(c[:,None]-S)*np.minimum(.25,.03/np.maximum(np.hypot(*(c[:,None]-S)[...,[0,2]].transpose(2,0,1)),1e-6))[...,None]; W="/tmp/w/sl"; R.tofile(W+"/vt.f32"); n=len(S)*3
np.c_[np.zeros(n),np.zeros(n),P.reshape(-1,3)].tofile(W+"/vp.f64")
C=open("/home/claude/tl/rn/slit.c").read(); i=C.index(" unsigned char*o=calloc"); C=C[:i]+""" float*o=calloc(np,8); for(long p=0;p<np;p++){ double x=P[5*p+2],y=P[5*p+3],z=P[5*p+4]; int i=(x-x0)/G,j=(z-z0)/G; o[2*p]=99; o[2*p+1]=-99; if(i<0||j<0||i>=NX||j>=NX)continue; long k=(long)j*NX+i; double b=99,t=-99;
  for(int e=st[k];e<st[k+1];e++){ float*q=T+9L*ix[e]; double d=(q[5]-q[8])*(q[0]-q[6])+(q[6]-q[3])*(q[2]-q[8]); if(fabs(d)<1e-9)continue; double u=((q[5]-q[8])*(x-q[6])+(q[6]-q[3])*(z-q[8]))/d,w=((q[8]-q[2])*(x-q[6])+(q[0]-q[6])*(z-q[8]))/d; if(u<-.002||w<-.002||u+w>1.002)continue; double h=u*q[1]+w*q[4]+(1-u-w)*q[7]-y; if(fabs(h)<fabs(b))b=h; if(h<.05&&h>t)t=h; }
  o[2*p]=b; o[2*p+1]=t; }
 FILE*f=fopen(v[3],"wb");fwrite(o,8,np,f);fclose(f); return 0; }"""
open(W+"/v.c","w").write(C); subprocess.run(["gcc","-O2","-o",W+"/v",W+"/v.c","-lm"],check=True); subprocess.run([W+"/v",W+"/vt.f32",W+"/vp.f64",W+"/vo.f32"],check=True); o=np.fromfile(W+"/vo.f32",np.float32).reshape(-1,2).astype(np.float64)
b,t=o.T; h=np.where((t>-.6),t,b); h=np.where(np.abs(h)<.6,h,0.); d=np.where(np.abs(h+.028)>.012,h+.028,0.); d[(h==0)]=0.
# 同じ場所の角に段（3cm〜1.2m）がある所だけ、路面の高さ（無ければ平均）へそろえる。段の無い所は動かさない
x3=S.reshape(-1,3); y=x3[:,1]; k=np.round(x3[:,0]*50).astype(np.int64)*4000037+np.round(x3[:,2]*50).astype(np.int64); u,iv=np.unique(k,return_inverse=True); nv=len(u); hi=np.full(nv,-1e9); lo=np.full(nv,1e9); np.maximum.at(hi,iv,y); np.minimum.at(lo,iv,y); st=hi-lo; go=(st>.02)&(st<1.2)
tg=np.where(np.abs(h)>0,y+h+.028,np.nan); ok=~np.isnan(tg); mid=np.bincount(iv,y)/np.bincount(iv); w=np.where(ok,1/(.03+np.abs(np.where(ok,tg,0)-mid[iv])),0); den=np.bincount(iv,w); Y=np.where(den>0,np.bincount(iv,w*np.where(ok,tg,0))/np.maximum(den,1e-9),mid); d=np.where(go[iv],Y[iv]-y,0.).reshape(-1,3)
print("段のある角",int(go.sum()))
print("角",n,"2cm/5cm/15cm 以上動く",[int((np.abs(d)>q).sum()) for q in(.02,.05,.15)])
if len(_a)>4: v=z["v"].copy(); I=np.nonzero(M==4)[0]; v[I,:,1]+=d.astype(np.float32); np.savez(_a[4],v=v,m=M,k=K)
if len(_a)>3:
    B=marksio.load(D); cb=B.mean(1); kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64); I=np.nonzero((np.abs(d)>.005).any(1))[0]; ks=kk(c[I]); o=np.argsort(ks); ks=ks[o]; I=I[o]; hit=np.zeros(len(B),bool); bs=np.full(len(B),9.); bi=np.full(len(B),-1)
    for a in(-.05,0,.05):
        for f in(-.05,0,.05):
            w=kk(cb+np.array([a,0,f])); p=np.searchsorted(ks,w)
            for q in range(3):
                j=np.minimum(p+q,len(ks)-1); g=ks[j]==w; r=np.hypot(c[I[j],0]-cb[:,0],c[I[j],2]-cb[:,2])+.05*np.abs(c[I[j],1]-cb[:,1]); m=g&(r<bs)&(r<.2); bs[m]=r[m]; bi[m]=I[j[m]]
    m=np.nonzero(bi>=0)[0]
    for i in m:      # 角の順番が違うことがあるので、近い角どうしで
        s=S[bi[i]]
        for q in range(3): B[i,q,1]+=d[bi[i],int(np.argmin(np.hypot(s[:,0]-B[i,q,0],s[:,2]-B[i,q,2])))]
    print("書いた三角形",len(m),"/",len(I)); marksio.save(D,B)
