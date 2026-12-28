// 三角形の、1m 格子の節での高さを全部書き出す: fitgrow N TRI(f4 9*N) KEYS(i8, 並べた物) NK OUT
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef long long L;
int main(int c,char**v){ L n=atoll(v[1]),nk=atoll(v[4]); float*t=malloc(n*36); FILE*f=fopen(v[2],"rb"); fread(t,36,n,f); fclose(f); L*k=malloc(nk*8); f=fopen(v[3],"rb"); fread(k,8,nk,f); fclose(f); f=fopen(v[5],"wb");
 // 升ごとの早見表
 static unsigned char B[13000L*12200/8+8]; for(L i=0;i<nk;i++) B[k[i]>>3]|=1<<(k[i]&7);
 for(L i=0;i<n;i++){ float*a=t+i*9; double x0=fmin(a[0],fmin(a[3],a[6])),x1=fmax(a[0],fmax(a[3],a[6])),z0=fmin(a[2],fmin(a[5],a[8])),z1=fmax(a[2],fmax(a[5],a[8])); double d=(a[3]-a[0])*(double)(a[8]-a[2])-(a[6]-a[0])*(double)(a[5]-a[2]); if(fabs(d)<1e-7) continue;
  for(int z=ceil(z0-1e-4);z<=z1+1e-4;z++) for(int x=ceil(x0-1e-4);x<=x1+1e-4;x++){ L q=(L)(z+6000)*13000+x+5000; if(q<0||q>=13000L*12200||!(B[q>>3]>>(q&7)&1)) continue; double u=((x-a[0])*(double)(a[8]-a[2])-(a[6]-a[0])*(double)(z-a[2]))/d,w=((a[3]-a[0])*(double)(z-a[2])-(x-a[0])*(double)(a[5]-a[2]))/d; if(u<-1e-3||w<-1e-3||u+w>1.001) continue;
   double r[2]={(double)q,a[1]+u*(a[4]-a[1])+w*(a[7]-a[1])}; fwrite(r,8,2,f); } } }
// つながりの番号（辺 e 本: a[],b[]）と、なだらかにする計算
static int root(int*p,int i){ while(p[i]!=i){ p[i]=p[p[i]]; i=p[i]; } return i; }
void uf(int n,long e,int*a,int*b,int*p){ for(int i=0;i<n;i++) p[i]=i; for(long i=0;i<e;i++){ int x=root(p,a[i]),y=root(p,b[i]); if(x<y) p[y]=x; else p[x]=y; } for(int i=0;i<n;i++) p[i]=root(p,i); }
void relax(int m,int*I,int*N,double*d,int it){ while(it--) for(int j=0;j<m;j++){ double s=0; int c=0; for(int q=0;q<4;q++){ int t=N[j*4+q]; if(t>=0){ s+=d[t]; c++; } } if(c) d[I[j]]=s/c; } }
