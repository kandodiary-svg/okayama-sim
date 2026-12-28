// fit: 節（1m 格子の角）ごとに、車線の段（高さ）と、まわりの路面からなだらかにつなぐ高さを求める
// fit nt tris npt lanes(x,y,z,bad:float4) nn nodes(int x,z sorted by key) out
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define NX 13000
#define KEY(x,z) (((long)((z)+6000))*NX+((x)+5000))
int main(int c,char**v){int nt=atoi(v[1]),np=atoi(v[3]),nn=atoi(v[5]);float*T=malloc(36L*nt),*P=malloc(20L*np);int*N=malloc(8L*nn);fread(T,36,nt,fopen(v[2],"rb"));fread(P,20,np,fopen(v[4],"rb"));fread(N,8,nn,fopen(v[6],"rb"));
unsigned char*bm=calloc((long)NX*NX/8+1,1);long*K=malloc(8L*nn);for(int i=0;i<nn;i++){K[i]=KEY(N[i*2],N[i*2+1]);bm[K[i]>>3]|=1<<(K[i]&7);}
#define MS 10
float*S=malloc(4L*MS*nn);unsigned char*ns=calloc(nn,1);
for(int i=0;i<nt;i++){float*t=T+i*9;int x0=(int)ceil(fmin(t[0],fmin(t[3],t[6]))-.01),x1=(int)floor(fmax(t[0],fmax(t[3],t[6]))+.01),z0=(int)ceil(fmin(t[2],fmin(t[5],t[8]))-.01),z1=(int)floor(fmax(t[2],fmax(t[5],t[8]))+.01);if(x1<x0||z1<z0)continue;double D=(t[3]-t[0])*(double)(t[8]-t[2])-(t[5]-t[2])*(double)(t[6]-t[0]);if(fabs(D)<1e-6)continue;if(x0<-4999)x0=-4999;if(z0<-5999)z0=-5999;if(x1>7999)x1=7999;if(z1>5999)z1=5999;
for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++){long k=KEY(x,z);if(!(bm[k>>3]>>(k&7)&1))continue;double px=x-t[0],pz=z-t[2],u=(px*(t[8]-t[2])-pz*(t[6]-t[0]))/D,w=((t[3]-t[0])*pz-(t[5]-t[2])*px)/D;if(u<-.01||w<-.01||u+w>1.01)continue;float y=t[1]+u*(t[4]-t[1])+w*(t[7]-t[1]);int a=0,b=nn-1;while(a<b){int m=(a+b)/2;if(K[m]<k)a=m+1;else b=m;}if(ns[a]<MS)S[(long)a*MS+ns[a]++]=y;}}
int H=2200;int*h=malloc(4L*H*H),*nx=malloc(4L*np);for(int i=0;i<H*H;i++)h[i]=-1;for(int i=0;i<np;i++){int x=(int)floor(P[i*5]/6)+834,z=(int)floor(P[i*5+2]/6)+1000;nx[i]=h[z*H+x];h[z*H+x]=i;}
FILE*o=fopen(v[7],"wb");
for(int i=0;i<nn;i++){float X=N[i*2],Z=N[i*2+1];static float ly[4000],ld[4000],lx[4000],lz[4000],lb[4000],l0[4000];int n=0;double bd=99;int cx=(int)floor(X/6)+834,cz=(int)floor(Z/6)+1000;
for(int b=-2;b<=2;b++)for(int a=-2;a<=2;a++)for(int q=h[(cz+b)*H+cx+a];q>=0;q=nx[q]){double d=hypot(P[q*5]-X,P[q*5+2]-Z);if(P[q*5+3]>0&&d<bd)bd=d;if(d<6&&n<4000){lx[n]=P[q*5];lz[n]=P[q*5+2];ly[n]=P[q*5+1];lb[n]=P[q*5+3];l0[n]=P[q*5+4];ld[n++]=d;}}
if(!n||bd>9)continue;
char used[4000]={0};
for(;;){int m=-1;for(int q=0;q<n;q++)if(!used[q]&&(m<0||ld[q]<ld[m]))m=q;if(m<0)break;   // いちばん近い車線の段から
double y0=ly[m],dm=ld[m],A[3][4]={{0}},bg=99,dw=0,ds=0;for(int q=0;q<n;q++)if(!used[q]&&fabs(ly[q]-y0)<.35+.3*hypot(lx[q]-lx[m],lz[q]-lz[m])){used[q]=1;if(lb[q]>0&&ld[q]<bg)bg=ld[q];if(fabs(l0[q])<1.65){double w2=1/pow(.3+ld[q],3);dw+=w2;ds-=w2*l0[q];}double w=1/pow(.3+ld[q],3),f[3]={1,lx[q]-X,lz[q]-Z};for(int i2=0;i2<3;i2++){for(int j2=0;j2<3;j2++)A[i2][j2]+=w*f[i2]*f[j2];A[i2][3]+=w*f[i2]*(ly[q]-y0);}}
double W0=A[0][0];A[1][1]+=.12*W0;A[2][2]+=.12*W0;for(int p=0;p<3;p++)for(int r=0;r<3;r++)if(r!=p){double k2=A[r][p]/A[p][p];for(int j2=p;j2<4;j2++)A[r][j2]-=k2*A[p][j2];}double hl=y0+A[0][3]/A[0][0];if(hl>y0+1)hl=y0+1;if(hl<y0-1)hl=y0-1;
double ys=1e9;for(int q=0;q<ns[i];q++)if(fabs(S[(long)i*MS+q]-hl)<fabs(ys-hl))ys=S[(long)i*MS+q];int hs=fabs(ys-hl)<1.65;
double t=(dm-2.4)/3.6;t=t<0?0:t>1?1:t;t=t*t*(3-2*t);double u=(bd-4)/5;u=u<0?0:u>1?1:u;u=u*u*(3-2*u);double y;
double wd=hs?5*fabs(hl-ys):0;wd=wd<2.5?2.5:wd>4.5?4.5:wd;double be=(bg-1.5)/wd;be=be<0?0:be>1?1:be;be=1-be*be*(3-2*be);double dl=dw>0?ds/dw:0;
if(dm<=2.4&&!hs){if(be<=0)continue;y=hl;}else if(!hs)continue;else{double ya=hl*(1-t)+ys*t,yb=ys+dl*(1-t);y=be*ya+(1-be)*yb;y=y*(1-u)+ys*u;}
float r[5]={X,Z,y,dm,hs?fabs(y-ys):9};fwrite(r,4,5,o);}}
return 0;}
