// 三角形の高さを点で引く: 升に入れておき、点を含む三角形の高さを最大 8 つ返す
#include <math.h>
#include <stdlib.h>
#define X0 -4048.0
#define Z0 -4692.0
#define CS 8.0
#define W 1430
#define HH 1150
static long*st;static int*it;static const float*T;
void build(long n,const float*t,const unsigned char*m){ T=t; st=calloc((size_t)W*HH+2,8); for(int ps=0;ps<2;ps++){ for(long i=0;i<n;i++){ if(m[i]==4)continue; const float*p=t+9*i; float x0=fminf(p[0],fminf(p[3],p[6])),x1=fmaxf(p[0],fmaxf(p[3],p[6])),z0=fminf(p[2],fminf(p[5],p[8])),z1=fmaxf(p[2],fmaxf(p[5],p[8])); int a=(x0-X0)/CS,b=(x1-X0)/CS,c=(z0-Z0)/CS,d=(z1-Z0)/CS; if(a<0)a=0;if(c<0)c=0;if(b>=W)b=W-1;if(d>=HH)d=HH-1; for(int k=c;k<=d;k++)for(int j=a;j<=b;j++){ long q=(long)k*W+j; if(!ps)st[q+2]++; else it[st[q+1]++]=i; } }
  if(!ps){ for(long q=1;q<=(long)W*HH+1;q++) st[q]+=st[q-1]; it=malloc(sizeof(int)*(st[(long)W*HH+1]+1)); } } }
void q(int n,const double*x,const double*z,double*o){ for(int i=0;i<n;i++){ int m=0; for(int k=0;k<8;k++)o[8*i+k]=NAN; int a=(x[i]-X0)/CS,b=(z[i]-Z0)/CS; if(a<0||b<0||a>=W||b>=HH)continue; long c=(long)b*W+a; for(long j=st[c];j<st[c+1]&&m<8;j++){ const float*p=T+9L*it[j]; double d=(double)(p[5]-p[8])*(p[0]-p[6])+(double)(p[6]-p[3])*(p[2]-p[8]); if(fabs(d)<1e-9)continue; double u=((p[5]-p[8])*(x[i]-p[6])+(p[6]-p[3])*(z[i]-p[8]))/d,v=((p[8]-p[2])*(x[i]-p[6])+(p[0]-p[6])*(z[i]-p[8]))/d,w=1-u-v; if(u<-1e-3||v<-1e-3||w<-1e-3)continue; double y=u*p[1]+v*p[4]+w*p[7]; int dup=0; for(int k=0;k<m;k++) if(fabs(o[8*i+k]-y)<0.03)dup=1; if(!dup)o[8*i+m++]=y; } } }
// 古い車線の点から高さの手がかり: 同じ道（key）の点を優先、無ければ向きの近い点。半径 r の中で最も近い点の y。無ければ NAN
void refy(long n,const float*p,const int*key,const float*h,long m,const double*x,const double*z,const int*k,const double*hx,const double*hz,double r,double*out,double*ox,double*oz){
 double c=8; int*hd=malloc(sizeof(int)*(size_t)W*HH),*nx=malloc(sizeof(int)*n); for(long i=0;i<(long)W*HH;i++)hd[i]=-1;
 for(long i=0;i<n;i++){ long a=(p[3*i]-X0)/c,b=(p[3*i+2]-Z0)/c; if(a<0||b<0||a>=W||b>=HH){nx[i]=-1;continue;} nx[i]=hd[b*W+a]; hd[b*W+a]=i; }
 int R=(int)(r/c)+1; for(long i=0;i<m;i++){ double bk=1e18,ba=1e18; float yk=NAN,ya=NAN; int jk=-1,ja=-1; long a=(x[i]-X0)/c,b=(z[i]-Z0)/c; for(long u=a-R;u<=a+R;u++)for(long v=b-R;v<=b+R;v++){ if(u<0||v<0||u>=W||v>=HH)continue; for(int j=hd[v*W+u];j>=0;j=nx[j]){ double dx=p[3*j]-x[i],dz=p[3*j+2]-z[i],d=dx*dx+dz*dz; if(d>r*r)continue; if(key[j]==k[i]){ if(d<bk){bk=d;yk=p[3*j+1];jk=j;} } if(d<ba&&fabs(h[2*j]*hx[i]+h[2*j+1]*hz[i])>0.8){ba=d;ya=p[3*j+1];ja=j;} } } out[i]=bk<1e17?yk:ya; { int q=bk<1e17?jk:ja; ox[i]=q>=0?p[3*q]:NAN; oz[i]=q>=0?p[3*q+2]:NAN; } } free(hd);free(nx); }
