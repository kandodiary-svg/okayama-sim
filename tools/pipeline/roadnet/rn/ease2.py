"""段と急な坂をならす: 車線の高さを、勾配の上限の中で、動かす量が小さくなるように解き直す。
python3 ease.py ND OUT.npz [main上限 .08] [細い道の上限 .16]
OUT: P(点 x,y,z) D(動かす量) I(車線の番号。conns は後ろ) U(道のり) K(車道の種類)"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,OUT=sys.argv[1:3]; SM=float(sys.argv[3]) if len(sys.argv)>3 else .08; SN=float(sys.argv[4]) if len(sys.argv)>4 else .16
T=ln.load(ND); J=json.load(open(ND+"/traffic.json")); L=J["lanes"]; P=[];I=[];U=[];MA=[];n0=len(L); off=0
for kind,o in(("lanes",0),("conns",n0)):
    for i,l in enumerate(T[kind]):
        q=J[kind][i]; c=q.get("c") or L[q["a"]]["c"]
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if q.get("na") or s[-1]<.3 or (kind=="conns" and (L[q["a"]].get("na") or L[q["b"]].get("na"))): continue
        t=np.linspace(0,s[-1],max(2,int(round(s[-1]))+1)); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)); I+=[i+o]*len(t); U.append(t); MA+=[c in "tps" and q.get("k")!="u"]*len(t)
P=np.vstack(P);I=np.array(I);U=np.concatenate(U);MA=np.array(MA); N=len(P)
# 近い点（1.2m 升で高さの差が小さい物）を 1 つの節へ
C=1.25; ix=np.floor(P[:,0]/C).astype(np.int64);iz=np.floor(P[:,2]/C).astype(np.int64); o=np.lexsort((P[:,1],iz,ix)); br=np.r_[True,(np.diff(ix[o])!=0)|(np.diff(iz[o])!=0)|(np.diff(P[o,1])>.45)]
nd=np.empty(N,np.int64); nd[o]=np.cumsum(br)-1; M=nd.max()+1; cnt=np.bincount(nd,minlength=M).astype(float)
def avg(v): return np.bincount(nd,v,M)/cnt
nx,ny,nz=avg(P[:,0]),avg(P[:,1]),avg(P[:,2]); nm=np.bincount(nd,MA.astype(float),M)>0
# 道に沿うつながり: 2 点先まで
E=[];
for st in(1,3):
    a=np.arange(N-st); k=I[a]==I[a+st]; a=a[k]; e=np.stack([nd[a],nd[a+st]],1); d=U[a+st]-U[a]; k=(e[:,0]!=e[:,1]); E.append(np.c_[e[k],d[k]])
E=np.vstack(E); m=np.where(nm[E[:,0].astype(int)]&nm[E[:,1].astype(int)],SM,SN)
# 横のつながり: 4m までの、高さの近い点
from collections import defaultdict
G=4.; g=np.floor(nx/G).astype(np.int64)*100003+np.floor(nz/G).astype(np.int64); oo=np.argsort(g,kind="stable"); gs=g[oo]; La=[]
for dx,dz in((0,0),(1,0),(0,1),(1,1),(1,-1)):
    k=g+dx*100003+dz; lo=np.searchsorted(gs,k);hi=np.searchsorted(gs,k,"right")
    for j in range(int((hi-lo).max())):
        a=np.nonzero(lo+j<hi)[0]; b=oo[lo[a]+j]; q=(a<b)if(dx,dz)==(0,0) else np.ones(len(a),bool); a,b=a[q],b[q]; d=np.hypot(nx[a]-nx[b],nz[a]-nz[b]); q=(d<4)&(np.abs(ny[a]-ny[b])<.7)&(d>.3); La.append(np.c_[a[q],b[q],d[q]])
La=np.vstack(La); print("点",N,"節",M,"道沿い",len(E),"横",len(La))
# 元の坂が長く続く所（山の道）は、その坂の 1.15 倍まで許す
w=24; al=np.zeros(M)      # 24m の平均の坂。短い段だけをならし、山の道の長い坂は残す
a=np.arange(N-w); k=I[a]==I[a+w]; a=a[k]; sl=np.abs(P[a+w,1]-P[a,1])/w
for f in range(0,w+1,3): np.maximum.at(al,nd[a+f],sl)
e0=E[:,0].astype(int);e1=E[:,1].astype(int); lim=np.maximum(m,1.1*np.minimum(al[e0],al[e1])+.03); lim=np.minimum(lim,.32); H=lim*E[:,2]
l0=La[:,0].astype(int);l1=La[:,1].astype(int); hl=np.maximum(.10*La[:,2],.12); 
print("上限を超えるつながり",int((np.abs(ny[e0]-ny[e1])>H+.02).sum()),"大通り",int(((np.abs(ny[e0]-ny[e1])>H+.02)&(m==SM)).sum()))
A=np.r_[e0,l0];B=np.r_[e1,l1];HH=np.r_[H,np.maximum(hl,0)]; act0=np.abs(ny[A]-ny[B])>HH+.01
# 横は、元から差がある所はその差まで許す（道沿いが直れば十分）
_ln=np.bincount(nd,(I<n0).astype(float),M)>0; _d=np.abs(ny[l0]-ny[l1]); HH[len(e0):]=np.maximum(HH[len(e0):],np.where(_ln[l0]&_ln[l1],np.minimum(_d,.3),_d)); act0=np.abs(ny[A]-ny[B])>HH+.01
# 大通りの悪い所の 25m 以内だけを直す。ほかの細い道・山の道は今の高さのまま
bad=(np.abs(ny[e0]-ny[e1])>H+.02)&nm[e0]&nm[e1]&(np.abs(ny[e0]-ny[e1])>.06); SX=nx[e0[bad]];SZ=nz[e0[bad]]
gk=lambda x,z,g:np.floor(x/g).astype(np.int64)*100003+np.floor(z/g).astype(np.int64)
def near(g):
    k=np.unique(np.concatenate([gk(SX+a*g,SZ+b*g,g) for a in(-1,0,1) for b in(-1,0,1)])); return np.isin(gk(nx,nz,g),k)
N25=near(25.); rel=~(N25[A]&N25[B]); HH[rel]=np.maximum(HH[rel],np.abs(ny[A]-ny[B])[rel]); act0=np.abs(ny[A]-ny[B])>HH+.01
print("直す対象の つながり",int(act0.sum()),"大通りの悪い点",int(bad.sum()))
pin=np.zeros(M,bool)
if len(sys.argv)>5 and sys.argv[5]: pin=np.load(sys.argv[5]) 
y=ny.copy(); cl=np.zeros((0,3))
if len(sys.argv)>6:   # まとめて決める高さ: [{"lanes":[..],"line":[[x,z,y],..],"r":4}]
    for t in json.load(open(sys.argv[6])):
        ln_=np.array(t["line"],float); s_=np.r_[0,np.cumsum(np.hypot(*np.diff(ln_[:,[0,1]],axis=0).T))]; q=np.nonzero(np.isin(I,t["lanes"]))[0]; best=np.full(len(q),9e9); hh=np.zeros(len(q)); en=np.zeros(len(q),bool)
        for k_ in range(len(ln_)-1):
            a_,b_=ln_[k_],ln_[k_+1]; v_=b_[:2]-a_[:2]; f=((P[q][:,[0,2]]-a_[:2])@v_)/(v_@v_); g_=np.clip(f,0,1); d_=np.hypot(P[q,0]-a_[0]-g_*v_[0],P[q,2]-a_[1]-g_*v_[1]); c_=d_<best; best[c_]=d_[c_]; hh[c_]=(a_[2]+g_*(b_[2]-a_[2]))[c_]; en[c_]=((k_==0)&(f<0)|(k_==len(ln_)-2)&(f>1))[c_]
        k_=(best<t.get("r",16))&~en; tn=nd[q[k_]]; y[tn]=hh[k_]; pin[tn]=True; print("決めた高さ",int(k_.sum()),"最大の動き",round(float(np.abs(hh[k_]-P[q[k_],1]).max(initial=0)),2))
    act0=act0|((np.abs(y[A]-y[B])>HH+.01)&(pin[A]|pin[B]))
# 上の道と下の道のすき間: 1.5m 以内・高さの差 2.2〜6m の組は、min(元, 4.6) より せまくしない
g=np.floor(nx/1.5).astype(np.int64)*100003+np.floor(nz/1.5).astype(np.int64); oo=np.argsort(g,kind="stable"); gs=g[oo]; X_=[]
for dx in(-1,0,1):
    for dz in(-1,0,1):
        k=g+dx*100003+dz; lo=np.searchsorted(gs,k);hi=np.searchsorted(gs,k,"right")
        for j in range(int((hi-lo).max())):
            a=np.nonzero(lo+j<hi)[0]; b=oo[lo[a]+j]; e=ny[a]-ny[b]; q=(e>2.2)&(e<6)&(np.hypot(nx[a]-nx[b],nz[a]-nz[b])<1.6); X_.append(np.c_[a[q],b[q],np.minimum(e[q],4.6)])
cl=np.vstack(X_); print("上下の組",len(cl))
free=(~pin).astype(float)
S=np.zeros(M,bool); S[A[act0]]=S[B[act0]]=True
for _ in range(80):
    t=S[e0]|S[e1]; S[e0[t]]=True; S[e1[t]]=True
cl=cl[S[cl[:,0].astype(int)]|S[cl[:,1].astype(int)]]
k=S[A]|S[B]; A,B,HH=A[k],B[k],HH[k]; S0=S.copy(); S[A]=S[B]=True; S[cl[:,0].astype(int)]=S[cl[:,1].astype(int)]=True; pin|=S&~S0; print("計算する節",int(S.sum()),"つながり",len(A),flush=True)
mb=np.full(M,1.); np.minimum.at(mb,nd[(I<n0)&~MA],.5); np.minimum.at(mb,nd[(I<n0)&MA],.12)
# 自分には悪い所の無い大通り（12m 以内）は、ほとんど動かさない
_st=np.array([q.get("k")=="s" for q in J["conns"]]); _mn=MA&((I<n0)|_st[np.maximum(I-n0,0)]); np.minimum.at(mb,nd[_mn],.12); _a=np.arange(N-3); _k=(I[_a]==I[_a+3])&_mn[_a]&(np.abs(P[_a+3,1]-P[_a,1])>np.maximum(SM,1.1*np.minimum(al[nd[_a]],al[nd[_a+3]])+.03)*np.maximum(U[_a+3]-U[_a],.1)+.02); _yy=lambda y:np.floor(y/2).astype(np.int64)*10**11; _b=np.unique(np.concatenate([gk(P[_a[_k],0]+a*6,P[_a[_k],2]+b*6,6)+_yy(P[_a[_k],1]+c*2) for a in(-1,0,1) for b in(-1,0,1) for c in(-1,0,1)])); _q=np.zeros(M,bool); _q[nd[_mn]]=True; _q&=~np.isin(gk(nx,nz,6)+_yy(ny),_b); mb[_q]=np.minimum(mb[_q],.004); print("ほとんど動かさない節",int(_q.sum()),"大通りの悪い点",int(_k.sum()))
_u=np.unique(cl[:,0].astype(int)); mb[_u]=np.minimum(mb[_u],.12)
import subprocess,os,tempfile
W=tempfile.mkdtemp(); open(W+"/g.c","w").write(r"""
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int c,char**v){int n=atoi(v[1]),m=atoi(v[2]),r=atoi(v[5]);FILE*f=fopen(v[3],"rb");int*a=malloc(4L*m),*b=malloc(4L*m);float*h=malloc(4L*m);double*y=malloc(8L*n);unsigned char*p=malloc(n);
fread(a,4,m,f);fread(b,4,m,f);fread(h,4,m,f);fread(y,8,n,f);fread(p,1,n,f);int*u=malloc(4L*r+4),*w_=malloc(4L*r+4);float*hh=malloc(4L*r+4);fread(u,4,r,f);fread(w_,4,r,f);fread(hh,4,r,f);float*mb=malloc(4L*n);fread(mb,4,n,f);
for(int it=0;it<5000;it++){double mx=0;int k=0;for(int q=0;q<m;q++){int i=(it&1)?m-1-q:q;double d=y[a[i]]-y[b[i]],e=fabs(d)-h[i];if(e<=0)continue;int fa=!p[a[i]],fb=!p[b[i]];if(!fa&&!fb)continue;if(e>mx)mx=e;if(e>.02)k++;if(d<0)e=-e;double ma=fa*mb[a[i]],mc=fb*mb[b[i]],w=1.0/(ma+mc);y[a[i]]-=e*w*ma;y[b[i]]+=e*w*mc;}
for(int q=0;q<r;q++){double e=hh[q]-(y[u[q]]-y[w_[q]]);if(e<=0)continue;int fa=!p[u[q]],fb=!p[w_[q]];if(!fa&&!fb)continue;if(e>mx)mx=e;double ma=fa*mb[u[q]],mc=fb*mb[w_[q]],w=1.0/(ma+mc);y[u[q]]+=e*w*ma;y[w_[q]]-=e*w*mc;}
if(it%500==0){printf("%d %.3f %d\n",it,mx,k);fflush(stdout);}if(mx<.015)break;}
fwrite(y,8,n,fopen(v[4],"wb"));}
"""); subprocess.run(["gcc","-O3","-w","-o",W+"/g",W+"/g.c","-lm"],check=True)
rem=np.full(M,-1); sid=np.nonzero(S)[0]; rem[sid]=np.arange(len(sid))
with open(W+"/i.bin","wb") as f:
    f.write(rem[A].astype("<i4").tobytes()); f.write(rem[B].astype("<i4").tobytes()); f.write(HH.astype("<f4").tobytes()); f.write(y[sid].astype("<f8").tobytes()); f.write(pin[sid].astype("u1").tobytes()); f.write(rem[cl[:,0].astype(int)].astype("<i4").tobytes()); f.write(rem[cl[:,1].astype(int)].astype("<i4").tobytes()); f.write(cl[:,2].astype("<f4").tobytes()); f.write(mb[sid].astype("<f4").tobytes())
subprocess.run([W+"/g",str(len(sid)),str(len(A)),W+"/i.bin",W+"/o.bin",str(len(cl))],check=True); y[sid]=np.fromfile(W+"/o.bin","<f8")
# 動いた所の細かいがたつきを、道に沿ってならす
k=(E[:,2]<2)&S0[e0]&S0[e1]; a,b=e0[k],e1[k]; mv=np.zeros(M,bool)
for _ in range(25):
    mv=(np.abs(y-ny)>.03)&S0&~pin; q=mv[a]|mv[b]; u,v=a[q],b[q]; sm=np.bincount(u,y[v],M)+np.bincount(v,y[u],M); c=np.bincount(u,minlength=M)+np.bincount(v,minlength=M); g=mv&(c>1); y[g]=.5*y[g]+.5*sm[g]/c[g]
dn=y-ny; D=dn[nd]; print("2cm 以上動く点",int((np.abs(D)>.02).sum()),"20cm",int((np.abs(D)>.2).sum()),"50cm",int((np.abs(D)>.5).sum()),"1m",int((np.abs(D)>1).sum()),"最大",round(float(D.max()),2),round(float(D.min()),2))
e=cl[:,2]-(y[cl[:,0].astype(int)]-y[cl[:,1].astype(int)]); print("すき間が 5cm/20cm より せまくなった組",int((e>.05).sum()),int((e>.2).sum()),"最大",round(float(e.max()),2))
np.savez(OUT,P=P,D=D,I=I,U=U,K=MA)
