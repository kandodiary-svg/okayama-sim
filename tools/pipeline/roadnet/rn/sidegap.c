/* 車線の左右へ 10cm ずつ進み、車道の舗装が切れてから次の面（歩道・車道）が出るまでの、下が低い穴を書き出す
   sidegap TRI.bin(9f 形+1f 種類) SAMPLES.bin(x z y nx nz f4) GROUND.i16 nx nz x0 z0 step OUT */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float v[9],k;}T; static T*t; static int nt,*hd,*nx_,*id,ne; static int NX,NZ; static double X0,Z0; static short*G; static int gx,gz; static double g0x,g0z,gs;
#define C 1.0
static int hit(double x,double z,double y,double tol,double*h,int*k){ int i=(x-X0)/C,j=(z-Z0)/C; double b=1e9; if(i<0||j<0||i>=NX||j>=NZ) return 0; for(int e=hd[j*NX+i];e>=0;e=nx_[e]){ float*v=t[id[e]].v; double ax=v[0]-x,az=v[2]-z,bx=v[3]-x,bz=v[5]-z,cx=v[6]-x,cz=v[8]-z; double u=bx*cz-cx*bz,w=cx*az-ax*cz,q=ax*bz-bx*az,s=u+w+q; if(fabs(s)<1e-7) continue; u/=s;w/=s;q/=s; if(u<-1e-3||w<-1e-3||q<-1e-3) continue; double hh=u*v[1]+w*v[4]+q*v[7],d=fabs(hh-y); if(d<tol&&d<b){ b=d; *h=hh; *k=(int)t[id[e]].k; } } return b<1e8; }
static double gr(double x,double z){ double a=(x-g0x)/gs,b=(z-g0z)/gs; int i=floor(a),j=floor(b); if(i<0||j<0||i>=gx-1||j>=gz-1) return -99; a-=i;b-=j; return ((G[j*gx+i]*(1-a)+G[j*gx+i+1]*a)*(1-b)+(G[(j+1)*gx+i]*(1-a)+G[(j+1)*gx+i+1]*a)*b)/100; }
int main(int c,char**A){ FILE*f=fopen(A[1],"rb"); fseek(f,0,2); nt=ftell(f)/sizeof(T); rewind(f); t=malloc(nt*sizeof(T)); fread(t,sizeof(T),nt,f); fclose(f); double x1=-1e9,z1=-1e9; X0=Z0=1e9; for(int i=0;i<nt;i++)for(int k=0;k<3;k++){ double x=t[i].v[k*3],z=t[i].v[k*3+2]; if(x<X0)X0=x; if(x>x1)x1=x; if(z<Z0)Z0=z; if(z>z1)z1=z; } NX=(x1-X0)/C+2; NZ=(z1-Z0)/C+2; hd=malloc((size_t)NX*NZ*4); memset(hd,255,(size_t)NX*NZ*4); size_t cap=nt*6L; nx_=malloc(cap*4); id=malloc(cap*4);
 for(int i=0;i<nt;i++){ float*v=t[i].v; int a=(fminf(v[0],fminf(v[3],v[6]))-X0)/C,b=(fmaxf(v[0],fmaxf(v[3],v[6]))-X0)/C,p=(fminf(v[2],fminf(v[5],v[8]))-Z0)/C,q=(fmaxf(v[2],fmaxf(v[5],v[8]))-Z0)/C; for(int j=p;j<=q;j++)for(int k=a;k<=b;k++){ if(ne>=cap){ cap*=2; nx_=realloc(nx_,cap*4); id=realloc(id,cap*4); } id[ne]=i; nx_[ne]=hd[j*NX+k]; hd[j*NX+k]=ne++; } }
 f=fopen(A[3],"rb"); gx=atoi(A[4]);gz=atoi(A[5]);g0x=atof(A[6]);g0z=atof(A[7]);gs=atof(A[8]); G=malloc((size_t)gx*gz*2); fread(G,2,(size_t)gx*gz,f); fclose(f);
 f=fopen(A[2],"rb"); fseek(f,0,2); int ns=ftell(f)/20; rewind(f); float*S=malloc(ns*20L); fread(S,20,ns,f); fclose(f); f=fopen(A[9],"wb"); long no=0;
 for(int i=0;i<ns;i++){ float*s=S+i*5; double y=s[2],h; int k; if(!hit(s[0],s[1],y,.6,&h,&k)) continue; y=h; double last=0,yl=h; int st=0; double dmax=0;
  for(double d=.1;d<11;d+=.1){ double x=s[0]+s[3]*d,z=s[1]+s[4]*d; if(hit(x,z,y,st?.55:.22,&h,&k)){ if(!st){ if(k==1) break; yl=y=h; last=d; continue; }
      float o[8]={i,last,yl,d,h,k,dmax,0}; if(d-last>.15) { fwrite(o,4,8,f); no++; if(k==1) break; } st=0; dmax=0; if(k==1) break; y=yl=h; last=d; }
    else { st=1; if(d-last>4.05) break; double g=y-gr(x,z); if(g>dmax) dmax=g; } } }
 fclose(f); printf("samples %d gaps %ld\n",ns,no); }
