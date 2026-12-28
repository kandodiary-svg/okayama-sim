#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int a,char**v){int n=atoi(v[1]),m=atoi(v[2]);float*T=malloc(36L*n),*P=malloc(12L*m);fread(T,36,n,fopen(v[3],"rb"));fread(P,12,m,fopen(v[4],"rb"));
int NX=6600;int*h=malloc(4L*NX*NX);for(long i=0;i<(long)NX*NX;i++)h[i]=-1;int*nx=malloc(4L*m);
for(int i=0;i<m;i++){int x=(int)floor(P[i*3]/2)+2500,z=(int)floor(P[i*3+2]/2)+3000;if(x<0||z<0||x>=NX||z>=NX){nx[i]=-1;continue;}nx[i]=h[(long)z*NX+x];h[(long)z*NX+x]=i;}
float*B=malloc(8L*m);int*I=malloc(4L*m);for(int i=0;i<m;i++){B[i*2]=99;B[i*2+1]=0;I[i]=-1;}
for(int i=0;i<n;i++){float*t=T+i*9;float x0=fmin(t[0],fmin(t[3],t[6])),x1=fmax(t[0],fmax(t[3],t[6])),z0=fmin(t[2],fmin(t[5],t[8])),z1=fmax(t[2],fmax(t[5],t[8]));double D=(t[3]-t[0])*(double)(t[8]-t[2])-(t[5]-t[2])*(double)(t[6]-t[0]);if(fabs(D)<1e-6)continue;
int a0=(int)floor(x0/2)+2500,a1=(int)floor(x1/2)+2500,b0=(int)floor(z0/2)+3000,b1=(int)floor(z1/2)+3000;if(a0<0)a0=0;if(b0<0)b0=0;if(a1>=NX)a1=NX-1;if(b1>=NX)b1=NX-1;
for(int b=b0;b<=b1;b++)for(int q=a0;q<=a1;q++)for(int j=h[(long)b*NX+q];j>=0;j=nx[j]){double px=P[j*3]-t[0],pz=P[j*3+2]-t[2];double u=(px*(t[8]-t[2])-pz*(t[6]-t[0]))/D,w=((t[3]-t[0])*pz-(t[5]-t[2])*px)/D;if(u<-1e-3||w<-1e-3||u+w>1.001)continue;double y=t[1]+u*(t[4]-t[1])+w*(t[7]-t[1])-P[j*3+1];if(fabs(y)<fabs(B[j*2]))B[j*2]=y;if(y>B[j*2+1]&&y<1.7){B[j*2+1]=y;I[j]=i;}}}
FILE*o=fopen(v[5],"wb");fwrite(B,8,m,o);fwrite(I,4,m,o);}
