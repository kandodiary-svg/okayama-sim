#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float f;int i;}N;
static void up(N*h,int k){N x=h[k];while(k>0){int p=(k-1)/2;if(h[p].f<=x.f)break;h[k]=h[p];k=p;}h[k]=x;}
static void dn(N*h,int n,int k){N x=h[k];for(;;){int c=2*k+1;if(c>=n)break;if(c+1<n&&h[c+1].f<h[c].f)c++;if(h[c].f>=x.f)break;h[k]=h[c];k=c;}h[k]=x;}
int route(const float*c,int W,int H,int s,int t,int*out,int mx){int n=W*H,cap=n*9+16,m=0;float*d=malloc(n*4);int*p=malloc(n*4);char*dn_=calloc(n,1);N*h=malloc(cap*sizeof(N));for(int i=0;i<n;i++)d[i]=1e18f;d[s]=0;p[s]=-1;h[m].f=0;h[m++].i=s;int ok=0;
 while(m){N q=h[0];h[0]=h[--m];if(m)dn(h,m,0);int i=q.i;if(dn_[i])continue;dn_[i]=1;if(i==t){ok=1;break;}int x=i%W,y=i/W;
  for(int a=-2;a<=2;a++)for(int b=-2;b<=2;b++){if((!a&&!b)||(abs(a)==2&&b%2==0)||(abs(b)==2&&a%2==0))continue;int u=x+a,v=y+b;if(u<0||v<0||u>=W||v>=H)continue;int j=v*W+u;if(dn_[j])continue;float l=sqrtf(a*a+b*b),e=d[i]+l*(c[i]+c[j])*.5f;if(e<d[j]&&m<cap){d[j]=e;p[j]=i;h[m].f=e;h[m].i=j;up(h,m++);}}}
 int k=0;if(ok)for(int i=t;i>=0&&k<mx;i=p[i])out[k++]=i;free(d);free(p);free(dn_);free(h);return k;}
