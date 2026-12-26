#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <sys/mman.h>
#include <fcntl.h>
#include <unistd.h>
// rast tri.f32 tri.mat out.u8 : 0.25m 升、材質 k の bit (1<<k) を立てる（画素の中心が三角形の中）
#define X0 -4048.0
#define Z0 -4692.0
#define R 0.25
#define NX 45440
#define NZ 36512
int main(int c,char**v){ FILE*f=fopen(v[1],"rb"),*g=fopen(v[2],"rb"); fseek(g,0,SEEK_END); long n=ftell(g); rewind(g); float*t=malloc(n*36); unsigned char*m=malloc(n); if(fread(t,36,n,f)!=n||fread(m,1,n,g)!=n) return 1;
 int fd=open(v[3],O_RDWR|O_CREAT|O_TRUNC,0644); if(ftruncate(fd,(long)NX*NZ)) return 2; unsigned char*G=mmap(0,(long)NX*NZ,PROT_READ|PROT_WRITE,MAP_SHARED,fd,0);
 for(long i=0;i<n;i++){ float*p=t+i*9; double x[3],z[3]; for(int k=0;k<3;k++){x[k]=(p[k*3]-X0)/R-0.5;z[k]=(p[k*3+2]-Z0)/R-0.5;} unsigned char b=1<<m[i];
  double z0=fmin(z[0],fmin(z[1],z[2])),z1=fmax(z[0],fmax(z[1],z[2])); int a=(int)ceil(z0),e=(int)floor(z1); if(a<0)a=0; if(e>=NZ)e=NZ-1;
  for(int j=a;j<=e;j++){ double lo=1e18,hi=-1e18; for(int k=0;k<3;k++){int q=(k+1)%3; double za=z[k],zb=z[q]; if((za<j&&zb<j)||(za>j&&zb>j)||za==zb){ if(za==j&&zb==j){lo=fmin(lo,fmin(x[k],x[q]));hi=fmax(hi,fmax(x[k],x[q]));} continue;} double u=x[k]+(x[q]-x[k])*(j-za)/(zb-za); if(u<lo)lo=u; if(u>hi)hi=u;}
   if(lo>hi) continue; int i0=(int)ceil(lo-1e-6),i1=(int)floor(hi+1e-6); if(i0<0)i0=0; if(i1>=NX)i1=NX-1; unsigned char*r=G+(long)j*NX; for(int q=i0;q<=i1;q++) r[q]|=b; } }
 munmap(G,(long)NX*NZ); return 0; }
