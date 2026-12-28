#include <stdlib.h>
#include <math.h>
// 点 (x,z) で、y0-2.5〜y0+1.6 の間のいちばん高い面: top(N 三角形, T, M 点, P(x,y0,z), 出力)
void top(long n,float*t,long m,double*p,double*o){ int S=9000; int*h=malloc(4L*S*S),*x_=malloc(4*m); for(long i=0;i<(long)S*S;i++) h[i]=-1; for(long i=0;i<m;i++){ int a=(p[i*3]+9000)/2,b=(p[i*3+2]+9000)/2; long q=(long)b*S+a; x_[i]=h[q]; h[q]=i; o[i]=-1e9; }
 for(long i=0;i<n;i++){ float*a=t+i*9; double x0=fmin(a[0],fmin(a[3],a[6])),x1=fmax(a[0],fmax(a[3],a[6])),z0=fmin(a[2],fmin(a[5],a[8])),z1=fmax(a[2],fmax(a[5],a[8])),d=(a[3]-a[0])*(double)(a[8]-a[2])-(a[6]-a[0])*(double)(a[5]-a[2]); if(fabs(d)<1e-7) continue;
  for(int B=(z0+9000)/2;B<=(int)((z1+9000)/2);B++) for(int A=(x0+9000)/2;A<=(int)((x1+9000)/2);A++) for(int j=h[(long)B*S+A];j>=0;j=x_[j]){ double x=p[j*3],z=p[j*3+2],u=((x-a[0])*(double)(a[8]-a[2])-(a[6]-a[0])*(double)(z-a[2]))/d,w=((a[3]-a[0])*(double)(z-a[2])-(x-a[0])*(double)(a[5]-a[2]))/d; if(u<-1e-4||w<-1e-4||u+w>1.0001) continue; double y=a[1]+u*(a[4]-a[1])+w*(a[7]-a[1]); if(y>p[j*3+1]-2.5&&y<p[j*3+1]+1.6&&y>o[j]) o[j]=y; } } free(h); free(x_); }
