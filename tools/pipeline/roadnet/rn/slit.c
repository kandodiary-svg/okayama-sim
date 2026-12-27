/* 車線の線の上を 0.2m ごとに見て、その高さ（±0.5m）に描いた路面が無い区間を出す。入力: tri.f32（9 個ずつ）, pts.f64（id,s,x,y,z）。出力: pts と同じ数の 0/1 */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
static void*rd(const char*f,long*n){FILE*p=fopen(f,"rb");fseek(p,0,2);*n=ftell(p);rewind(p);void*b=malloc(*n);if(fread(b,1,*n,p)!=*n)exit(1);fclose(p);return b;}
#define G 2.0
#define NX 8400
int main(int c,char**v){ long a,b; float*T=rd(v[1],&a); double*P=rd(v[2],&b); long nt=a/36,np=b/40; double x0=-8400,z0=-8400; int*st=calloc((long)NX*NX+1,4); int*ix=0; long tot=0;
 for(int pass=0;pass<2;pass++){ for(long t=0;t<nt;t++){ float*q=T+9*t; double lx=fmin(q[0],fmin(q[3],q[6])),hx=fmax(q[0],fmax(q[3],q[6])),lz=fmin(q[2],fmin(q[5],q[8])),hz=fmax(q[2],fmax(q[5],q[8]));
   int i0=(lx-x0-.05)/G,i1=(hx-x0+.05)/G,j0=(lz-z0-.05)/G,j1=(hz-z0+.05)/G; if(i0<0||j0<0||i1>=NX||j1>=NX||i1-i0>200||j1-j0>200)continue;
   for(int j=j0;j<=j1;j++)for(int i=i0;i<=i1;i++){ long k=(long)j*NX+i; if(!pass)st[k+1]++; else ix[st[k]++]=t; } }
  if(!pass){ for(long k=0;k<(long)NX*NX;k++) st[k+1]+=st[k]; tot=st[(long)NX*NX]; ix=malloc(tot*4L); } else { for(long k=(long)NX*NX;k>0;k--) st[k]=st[k-1]; st[0]=0; } }
 unsigned char*o=calloc(np,1); for(long p=0;p<np;p++){ double x=P[5*p+2],y=P[5*p+3],z=P[5*p+4]; int i=(x-x0)/G,j=(z-z0)/G; if(i<0||j<0||i>=NX||j>=NX)continue; long k=(long)j*NX+i; double best=99;
  for(int e=st[k];e<st[k+1];e++){ float*q=T+9L*ix[e]; double d=(q[5]-q[8])*(q[0]-q[6])+(q[6]-q[3])*(q[2]-q[8]); if(fabs(d)<1e-9)continue; double u=((q[5]-q[8])*(x-q[6])+(q[6]-q[3])*(z-q[8]))/d,w=((q[8]-q[2])*(x-q[6])+(q[0]-q[6])*(z-q[8]))/d; if(u<-.004||w<-.004||u+w>1.004)continue; double h=u*q[1]+w*q[4]+(1-u-w)*q[7]-y; if(fabs(h)<fabs(best))best=h; if(fabs(best)<.5)break; }
  o[p]=fabs(best)<.5?0:fabs(best)<3?2:1; }
 FILE*f=fopen(v[3],"wb");fwrite(o,1,np,f);fclose(f); return 0; }
