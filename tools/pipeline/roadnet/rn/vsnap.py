"""白線の角ごとに、画面の路面の高さ（＋2.6cm）へ置く。三角形ごとに平らに動かすと、坂で線が階段のように折れて見えるので、最後に必ず通す。
同じ場所の角は同じだけ動くので、線がつながったままになる: python3 vsnap.py DATA SHOWN.npz [fix [OUT.npz]]"""
import sys,subprocess,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import marksio,os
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
# 線の幅の両はし（短い辺の 2 つの角）は同じ高さにする。片方だけ動かすと、細い三角形がねじれ、読み込む時に消される
T3=iv.reshape(-1,3); X=S[...,[0,2]]; el=np.stack([np.hypot(*(X[:,i]-X[:,j]).T) for i,j in((0,1),(1,2),(2,0))],1); sh=el.argmin(1); q=np.nonzero((el.max(1)>1.2)&(el.min(1)<.62))[0]; PA=np.array(((0,1),(1,2),(2,0))); e0=T3[q,PA[sh[q],0]]; e1=T3[q,PA[sh[q],1]]
gr=np.arange(nv)
for _ in range(12):
    m=np.minimum(gr[e0],gr[e1]); g2=gr.copy(); np.minimum.at(g2,e0,m); np.minimum.at(g2,e1,m)
    if (g2==gr).all(): break
    gr=g2
_,gr=np.unique(gr,return_inverse=True); ng=gr.max()+1; giv=gr[iv]; gg=np.zeros(ng,bool); np.logical_or.at(gg,gr,go)
tg=np.where(np.abs(h)>0,y+h+.028,np.nan); ok=~np.isnan(tg); mid=np.bincount(giv,y,ng)/np.maximum(np.bincount(giv,minlength=ng),1); w=np.where(ok,1/(.03+np.abs(np.where(ok,tg,0)-mid[giv])),0); den=np.bincount(giv,w,ng); Y=np.where(den>0,np.bincount(giv,w*np.where(ok,tg,0),ng)/np.maximum(den,1e-9),mid)
B=marksio.load(D).astype(np.float64); cb=B.mean(1); kk=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64); I=np.arange(len(S)); ks=kk(c); o=np.argsort(ks); ks=ks[o]; I=I[o]; bs=np.full(len(B),9.); bi=np.full(len(B),-1)
for a in(-.05,0,.05):
    for f in(-.05,0,.05):
        w=kk(cb+np.array([a,0,f])); p=np.searchsorted(ks,w)
        for q in range(4):
            j=np.minimum(p+q,len(ks)-1); g=ks[j]==w; r=np.hypot(c[I[j],0]-cb[:,0],c[I[j],2]-cb[:,2])+.05*np.abs(c[I[j],1]-cb[:,1]); m=g&(r<bs)&(r<.2); bs[m]=r[m]; bi[m]=I[j[m]]
m_=np.nonzero(bi>=0)[0]; near_=np.stack([np.hypot(S[bi[m_]][...,0]-B[m_][:,q,0][:,None],S[bi[m_]][...,2]-B[m_][:,q,2][:,None]).argmin(1) for q in range(3)],1)
def risk(A): # 読み込む時に消される形（GroundDrape.shard: 高低差 15cm 以上で 18 度を超える。MarkFix）に近い物
    a=A[:,1]-A[:,0]; b=A[:,2]-A[:,0]; N=np.cross(a,b); L=np.linalg.norm(N,axis=1); dy_=np.ptp(A[...,1],axis=1); lg=np.maximum.reduce([np.hypot(*(A[:,i]-A[:,j])[:,[0,2]].T) for i,j in((0,1),(1,2),(2,0))]); return (dy_>.12)&(np.abs(N[:,1])<=.96*np.maximum(L,1e-12))|(dy_>.26+.13*lg)
r0=risk(S); rb=risk(B)
for it in range(12):
    d=np.where(gg[giv],Y[giv]-y,0.).reshape(-1,3); N=S.copy(); N[...,1]+=d; bad=risk(N)&~r0; C_=B.copy(); C_[m_,:,1]+=np.take_along_axis(d[bi[m_]],near_,1); bb=risk(C_)&~rb; w=np.zeros(len(S),bool); w[bi[np.nonzero(bb&(bi>=0))[0]]]=True; bad|=w
    if it==0 and os.environ.get("SKIP"):      # 書き出し直して消えていた白線（中心の点の一覧）のまわりは動かさない
        for q_ in np.load(os.environ["SKIP"]): bad|=(np.hypot(c[:,0]-q_[0],c[:,2]-q_[2])<3.2)&(np.abs(c[:,1]-q_[1])<3)
    # 白線が前より沈む・浮く角も戻す
    if it==0: hh=np.where(np.abs(h)>0,h+.028,0).reshape(-1,3); bad|=((np.abs(hh-d)>np.abs(hh)+.06)).any(1)
    print("戻す",int(bad.sum()),end=" "); 
    if not bad.any(): break
    G_=np.unique(giv.reshape(-1,3)[bad]); 
    if not gg[G_].any(): break
    gg[G_]=False
print("段のある角",int(go.sum()),"直した",int((go&gg[gr]).sum())); print("動く 2/5/15cm 以上",[int((np.abs(d)>q).sum()) for q in(.02,.05,.15)])
if len(_a)>4: v=z["v"].copy(); I=np.nonzero(M==4)[0]; v[I,:,1]+=d.astype(np.float32); np.savez(_a[4],v=v,m=M,k=K)
if len(_a)>3: print("書いた三角形",len(m_),"/",len(S)); marksio.save(D,C_)
