"""大通りの車線に沿って、見える路面が 2m 進む間に 35cm 以上変わる所（段）と、15% を超える坂を数える: python3 steps.py ND SHOWN.npz OUT.json"""
import sys,json,collections,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
D,S,O=sys.argv[1:4]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); L=J["lanes"]; P=[];I=[];U=[]
for kind,off in(("lanes",0),("conns",len(L))):
    for i,l in enumerate(T[kind]):
        q=J[kind][i]; c=q.get("c") or L[q["a"]]["c"]
        if c not in "tps" or q.get("na") or q.get("k")=="u": continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]<1: continue
        t=np.arange(0,s[-1]+.01,1.); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)); I+=[i+off]*len(t); U.append(t)
P=np.vstack(P);I=np.array(I);U=np.concatenate(U); print("点",len(P))
z=np.load(S); V=z["v"].reshape(-1,3,3); V=V[z["m"]<=3]; G=4.; k=lambda x,y:np.floor(x/G).astype(np.int64)*200003+np.floor(y/G).astype(np.int64); H=set(np.unique(k(P[:,0],P[:,2])).tolist()); c=V.mean(1); ext=np.maximum(np.ptp(V[:,:,0],axis=1),np.ptp(V[:,:,2],axis=1))
import subprocess,os
W="/tmp/w/steps"; os.makedirs(W,exist_ok=True)
src=r'''
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int a,char**v){int n=atoi(v[1]),m=atoi(v[2]);float*T=malloc(36L*n),*P=malloc(12L*m);fread(T,36,n,fopen(v[3],"rb"));fread(P,12,m,fopen(v[4],"rb"));
int NX=6600;int*h=malloc(4L*NX*NX);for(long i=0;i<(long)NX*NX;i++)h[i]=-1;int*nx=malloc(4L*m);
for(int i=0;i<m;i++){int x=(int)floor(P[i*3]/2)+2500,z=(int)floor(P[i*3+2]/2)+3000;if(x<0||z<0||x>=NX||z>=NX){nx[i]=-1;continue;}nx[i]=h[(long)z*NX+x];h[(long)z*NX+x]=i;}
float*B=malloc(4L*m);for(int i=0;i<m;i++)B[i]=99;
for(int i=0;i<n;i++){float*t=T+i*9;float x0=fmin(t[0],fmin(t[3],t[6])),x1=fmax(t[0],fmax(t[3],t[6])),z0=fmin(t[2],fmin(t[5],t[8])),z1=fmax(t[2],fmax(t[5],t[8]));double D=(t[3]-t[0])*(double)(t[8]-t[2])-(t[5]-t[2])*(double)(t[6]-t[0]);if(fabs(D)<1e-6)continue;
int a0=(int)floor(x0/2)+2500,a1=(int)floor(x1/2)+2500,b0=(int)floor(z0/2)+3000,b1=(int)floor(z1/2)+3000;if(a0<0)a0=0;if(b0<0)b0=0;if(a1>=NX)a1=NX-1;if(b1>=NX)b1=NX-1;
for(int b=b0;b<=b1;b++)for(int q=a0;q<=a1;q++)for(int j=h[(long)b*NX+q];j>=0;j=nx[j]){double px=P[j*3]-t[0],pz=P[j*3+2]-t[2];double u=(px*(t[8]-t[2])-pz*(t[6]-t[0]))/D,w=((t[3]-t[0])*pz-(t[5]-t[2])*px)/D;if(u<-1e-3||w<-1e-3||u+w>1.001)continue;double y=t[1]+u*(t[4]-t[1])+w*(t[7]-t[1])-P[j*3+1];if(fabs(y)<fabs(B[j]))B[j]=y;}}
fwrite(B,4,m,fopen(v[5],"wb"));}'''
open(W+"/s.c","w").write(src); subprocess.run(["gcc","-O3","-w","-o",W+"/s",W+"/s.c","-lm"],check=True); V.astype("f4").tofile(W+"/t.bin"); P.astype("f4").tofile(W+"/p.bin"); subprocess.run([W+"/s",str(len(V)),str(len(P)),W+"/t.bin",W+"/p.bin",W+"/o.bin"],check=True)
d=np.fromfile(W+"/o.bin","f4"); y=P[:,1]+np.where(np.abs(d)<1.2,d,np.nan); same=I[2:]==I[:-2]; st=np.where(same,np.abs(y[2:]-y[:-2]),0); ls=np.where(same,np.abs(P[2:,1]-P[:-2,1]),0)
print("路面の無い点",int(np.isnan(y).sum()),"路面と車線のずれ 0.3m 超",int((np.abs(d)>.3).sum()))
def clu(m,v):
    G=[]
    for j in np.nonzero(m)[0][np.argsort(-v[m])]:
        x,zz=P[j+1,0],P[j+1,2]
        for g in G:
            if np.hypot(g[0]-x,g[1]-zz)<30: g[3]+=1; g[4].add(int(I[j])); break
        else: G.append([float(x),float(zz),float(v[j]),1,{int(I[j])}])
    return G
st=np.nan_to_num(st); a=clu(st>.35,st); b=clu(ls>.3,ls); print("見える段 0.35m/2m 超: 場所",len(a),"0.6m 超",sum(g[2]>.6 for g in a),"1m 超",sum(g[2]>1 for g in a)); print("車線の坂 15% 超: 場所",len(b))
for g in a[:30]: print([round(g[0]),round(g[1])],round(g[2],2),g[3],sorted(g[4])[:4])
json.dump([[g[0],g[1],g[2],g[3],sorted(g[4])] for g in a],open(O,"w"))
