#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
/* crack tris.bin(n x 10 float: 9 + kind) corr.bin(m x 3 float x,z,y) out */
typedef struct {float v[9]; float k;} T; static T*t; static long n; 
#define C 4.0f
static float X0=-14000,Z0=-14000; static int NX=7000,NZ=7000; static unsigned *hs; static unsigned *it;
static int cov(float x,float z,float y,long self,float dy,float*best){ int i=(x-X0)/C,j=(z-Z0)/C; if(i<0||j<0||i>=NX||j>=NZ) return 1; long c=(long)j*NX+i; int r=0; float b=1e9;
 for(unsigned q=hs[c];q<hs[c+1];q++){ long s=it[q]; if(s==self) continue; float*a=t[s].v; float d=(a[5]-a[8])*(a[0]-a[6])+(a[6]-a[3])*(a[2]-a[8]); if(fabsf(d)<1e-7) continue; float A=((a[5]-a[8])*(x-a[6])+(a[6]-a[3])*(z-a[8]))/d,B=((a[8]-a[2])*(x-a[6])+(a[0]-a[6])*(z-a[8]))/d; float g=1-A-B; if(A<-1e-4||B<-1e-4||g<-1e-4) continue; float h=A*a[1]+B*a[4]+g*a[7]; float e=h-y; if(fabsf(e)<fabsf(b)) b=e; if(fabsf(e)<dy){ r=1; } }
 *best=b; return r; }
int main(int c,char**v){ FILE*f=fopen(v[1],"rb"); fseek(f,0,2); n=ftell(f)/40; rewind(f); t=malloc(n*40); fread(t,40,n,f); fclose(f);
 long NC=(long)NX*NZ; hs=calloc(NC+2,4); 
 for(int pass=0;pass<2;pass++){ for(long s=0;s<n;s++){ float*a=t[s].v; float x0=fminf(a[0],fminf(a[3],a[6])),x1=fmaxf(a[0],fmaxf(a[3],a[6])),z0=fminf(a[2],fminf(a[5],a[8])),z1=fmaxf(a[2],fmaxf(a[5],a[8])); int i0=(x0-X0)/C,i1=(x1-X0)/C,j0=(z0-Z0)/C,j1=(z1-Z0)/C; if(i0<0||j0<0||i1>=NX||j1>=NZ) continue; for(int j=j0;j<=j1;j++)for(int i=i0;i<=i1;i++){ long q=(long)j*NX+i; if(!pass) hs[q+2]++; else it[hs[q+1]++]=s; } }
  if(!pass){ for(long q=0;q<NC;q++) hs[q+2]+=hs[q+1]; it=malloc(4L*(hs[NC+1]+1)); } }
 /* corridor: 1m cells hash -> y */
 f=fopen(v[2],"rb"); fseek(f,0,2); long m=ftell(f)/12; rewind(f); float*q=malloc(m*12); fread(q,12,m,f); fclose(f); int W=28000; short*Y=malloc(2L*W*W); for(long i=0;i<(long)W*W;i++) Y[i]=-32000; for(long i=0;i<m;i++){ int a=q[3*i]-X0,b=q[3*i+1]-Z0; if(a<0||b<0||a>=W||b>=W) continue; Y[(long)b*W+a]=(short)lrintf(q[3*i+2]*20); }
 f=fopen(v[3],"wb"); float eps=atof(v[4]); long nc=0; double tot=0;
 for(long s=0;s<n;s++){ if(t[s].k!=0&&t[s].k!=5) continue; float*a=t[s].v; float ar=(a[3]-a[0])*(a[8]-a[2])-(a[6]-a[0])*(a[5]-a[2]); if(fabsf(ar)<1e-4) continue; float cx=(a[0]+a[3]+a[6])/3,cz=(a[2]+a[5]+a[8])/3;
  for(int e=0;e<3;e++){ float*p=a+3*e,*r=a+3*((e+1)%3); float dx=r[0]-p[0],dz=r[2]-p[2],L=hypotf(dx,dz); if(L<.05) continue; float nx=dz/L,nz=-dx/L; if((cx-p[0])*nx+(cz-p[2])*nz>0){nx=-nx;nz=-nz;}
   int K=(int)(L/.5)+1; int run=0; for(int k=0;k<K;k++){ float u=(k+.5)/K,x=p[0]+dx*u,z=p[2]+dz*u,y=p[1]+(r[1]-p[1])*u; int aa=x-X0,bb=z-Z0; if(aa<0||bb<0||aa>=W||bb>=W) continue; float yy=Y[(long)bb*W+aa]/20.f; if(yy<-900||fabsf(yy-y)>.8) continue; float b1,b2; if(cov(x+nx*eps,z+nz*eps,y,s,.6,&b1)) continue;
     /* 向こう側（1m 以内）にまた路面があれば すき間、無ければ 道の端 */ float w=-1; for(float o=.04;o<=1.0;o+=(o<.3?.04:.1)) if(cov(x+nx*o,z+nz*o,y,s,.6,&b2)){ w=o; break; } if(w<0) continue; float o[12]={x,y,z,nx,nz,w,L/K,0,y+b2,dx/L,(r[1]-p[1])/L,dz/L}; *(int*)(o+7)=(int)(s*3+e); fwrite(o,4,12,f); nc++; tot+=L/K; } } }
 printf("すき間の点 %ld 長さ %.0f m\n",nc,tot); }
