#include <math.h>
#include <stdlib.h>
/* 線ごとに、候補の高さから、坂が急にならない並びを選ぶ。C[n*K] 候補（NaN=無し）, U[n*K] 重さ, S[n] 道のり, off[L+1] */
void vit(long L,const long*off,int K,const double*C,const double*U,const double*S,double g,double wj,double wd,double*out,double*cost){
  for(long l=0;l<L;l++){ long a=off[l],n=off[l+1]-a; if(n<=0) continue; double*D=malloc(sizeof(double)*n*K); int*B=malloc(sizeof(int)*n*K);
    for(int k=0;k<K;k++){ D[k]=isnan(C[a*K+k])?1e18:U[a*K+k]; B[k]=-1; }
    for(long i=1;i<n;i++){ double ds=S[a+i]-S[a+i-1]; if(ds<0.05) ds=0.05; for(int k=0;k<K;k++){ double y=C[(a+i)*K+k]; double b=1e18; int bj=-1; if(!isnan(y)) for(int j=0;j<K;j++){ double d0=D[(i-1)*K+j]; if(d0>=1e17) continue; double dy=fabs(y-C[(a+i-1)*K+j]), e=dy-g*ds; double c=d0+dy*wd+(e>0?e*wj:0); if(c<b){ b=c; bj=j; } } D[i*K+k]=b>=1e17?1e18:b+U[(a+i)*K+k]*ds; B[i*K+k]=bj; } }
    int k=0; for(int j=1;j<K;j++) if(D[(n-1)*K+j]<D[(n-1)*K+k]) k=j; cost[l]=D[(n-1)*K+k];
    for(long i=n-1;i>=0;i--){ out[a+i]=C[(a+i)*K+k]; if(i) { k=B[i*K+k]; if(k<0) k=0; } }
    free(D); free(B); } }
/* 坂の上限 g を、線とつなぎ目の全体で守る: 上からの包み（min y+g*道のり）と下からの包みの真ん中。lines: 点の並び off、na/nb: 線の両端が属する節（同じ節は同じ高さ） */
void lip(long L,const long*off,const long*na,const long*nb,long nn,const double*S,const double*y,double g,double*out){
  long N=off[L]; double*W=malloc(sizeof(double)*N),*nd=malloc(sizeof(double)*nn);
  for(long i=0;i<N;i++) out[i]=0;
  for(int sg=1;sg>=-1;sg-=2){ for(long i=0;i<N;i++) W[i]=sg*y[i]; for(long i=0;i<nn;i++) nd[i]=1e18;
    for(int it=0;it<400;it++){ long ch=0;
      for(long l=0;l<L;l++){ long a=off[l],b=off[l+1]-1; if(b<a) continue; if(nd[na[l]]<W[a]-1e-6){ W[a]=nd[na[l]]; ch++; } if(nd[nb[l]]<W[b]-1e-6){ W[b]=nd[nb[l]]; ch++; }
        if(it==0||ch){ for(long i=a+1;i<=b;i++){ double v=W[i-1]+g*(S[i]-S[i-1]); if(v<W[i]) W[i]=v; } for(long i=b-1;i>=a;i--){ double v=W[i+1]+g*(S[i+1]-S[i]); if(v<W[i]) W[i]=v; } }
        if(W[a]<nd[na[l]]-1e-6){ nd[na[l]]=W[a]; ch++; } if(W[b]<nd[nb[l]]-1e-6){ nd[nb[l]]=W[b]; ch++; } }
      if(!ch) break; }
    for(long i=0;i<N;i++) out[i]+=sg*W[i]*.5; }
  free(W); free(nd); }
