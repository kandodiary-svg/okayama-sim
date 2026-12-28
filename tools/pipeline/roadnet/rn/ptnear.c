// 点ごとに、種類 0..3 の面のうち高さが一番近い面との差（面−点）: ptnear nT nP nC in out   in: f64 T[nT][9], u1 c[nT], f64 P[nP][3]
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define H 4194304
static unsigned hs(int a,int b){return ((unsigned)a*73856093u^(unsigned)b*19349663u)&(H-1);}
int main(int n,char**v){long nT=atol(v[1]),nP=atol(v[2]);int nC=atoi(v[3]);FILE*f=fopen(v[4],"rb");double*T=malloc(nT*72),*P=malloc(nP*24);unsigned char*c=malloc(nT);
 if(fread(T,72,nT,f)!=nT||fread(c,1,nT,f)!=nT||fread(P,24,nP,f)!=nP)return 1;fclose(f);
 int*hd=malloc(H*4),*nx=malloc(nP*4);memset(hd,255,H*4);const double G=2.;for(long i=0;i<nP;i++){unsigned h=hs(floor(P[i*3]/G),floor(P[i*3+2]/G));nx[i]=hd[h];hd[h]=i;}
 float*O=malloc(nP*nC*4);for(long i=0;i<nP*nC;i++)O[i]=99;
 for(long k=0;k<nT;k++){double*t=T+k*9;double x0=fmin(t[0],fmin(t[3],t[6])),x1=fmax(t[0],fmax(t[3],t[6])),z0=fmin(t[2],fmin(t[5],t[8])),z1=fmax(t[2],fmax(t[5],t[8]));
  double d=(t[5]-t[8])*(t[0]-t[6])+(t[6]-t[3])*(t[2]-t[8]);if(fabs(d)<1e-9)continue;
  for(int a=floor(x0/G);a<=floor(x1/G);a++)for(int b=floor(z0/G);b<=floor(z1/G);b++)for(int i=hd[hs(a,b)];i>=0;i=nx[i]){double*p=P+i*3;if(floor(p[0]/G)!=a||floor(p[2]/G)!=b)continue;
   double u=((t[5]-t[8])*(p[0]-t[6])+(t[6]-t[3])*(p[2]-t[8]))/d,w=((t[8]-t[2])*(p[0]-t[6])+(t[0]-t[6])*(p[2]-t[8]))/d;if(u<-1e-6||w<-1e-6||u+w>1.000001)continue;
   float h=u*t[1]+w*t[4]+(1-u-w)*t[7]-p[1];float*o=O+(long)i*nC+c[k];if(fabsf(h)<fabsf(*o)||fabsf(h)<.6&&h>*o)*o=h;}}
 f=fopen(v[5],"wb");fwrite(O,4,nP*nC,f);fclose(f);return 0;}
