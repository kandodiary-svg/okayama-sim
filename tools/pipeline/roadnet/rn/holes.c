// holes SURF.bin(9f) ntri GROUND.i16 nx nz x0 z0 step LANES.bin(3f) nlane OUT : 路面・歩道に囲まれた、下の低い小さな穴を 0.25m の升で探す
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define N 3360
static float*Y;static unsigned char*F,*K;static int*st;
int main(int c,char**v){int n=atoi(v[2]);float*T=malloc(36L*n);fread(T,36,n,fopen(v[1],"rb"));int gx=atoi(v[4]),gz=atoi(v[5]);double g0=atof(v[6]),g1=atof(v[7]),gs=atof(v[8]);short*G=malloc(2L*gx*gz);fread(G,2,(long)gx*gz,fopen(v[3],"rb"));
unsigned char*Mt=malloc(n);fread(Mt,1,n,fopen(v[12],"rb"));K=malloc(N*N);int part=atoi(v[10]),np=atoi(v[11]);FILE*o=fopen(v[9],"wb");Y=malloc(4L*N*N);F=malloc(N*N);st=malloc(4L*N*N);
int M=16;int*hd=malloc(4*4096),*nx=malloc(4L*n*2);
for(int tz=-6;tz<6;tz++)for(int tx=-6;tx<10;tx++){if(((tz+6)*16+tx+6)%np!=part)continue;double X=tx*800-20,Z=tz*800-20;for(long i=0;i<(long)N*N;i++)Y[i]=-999;int any=0;
for(int i=0;i<n;i++){float*t=T+i*9;double a=fmin(t[0],fmin(t[3],t[6])),b=fmax(t[0],fmax(t[3],t[6])),e=fmin(t[2],fmin(t[5],t[8])),f=fmax(t[2],fmax(t[5],t[8]));if(b<X||a>X+840||f<Z||e>Z+840)continue;any=1;
double D=(t[3]-t[0])*(double)(t[8]-t[2])-(t[5]-t[2])*(double)(t[6]-t[0]);if(fabs(D)<1e-7)continue;int i0=(int)ceil((a-X)*4-.5),i1=(int)floor((b-X)*4-.5),j0=(int)ceil((e-Z)*4-.5),j1=(int)floor((f-Z)*4-.5);if(i0<0)i0=0;if(j0<0)j0=0;if(i1>=N)i1=N-1;if(j1>=N)j1=N-1;
for(int j=j0;j<=j1;j++)for(int q=i0;q<=i1;q++){double px=X+(q+.5)/4-t[0],pz=Z+(j+.5)/4-t[2],u=(px*(t[8]-t[2])-pz*(t[6]-t[0]))/D,w=((t[3]-t[0])*pz-(t[5]-t[2])*px)/D;if(u<-.02||w<-.02||u+w>1.02)continue;float y=t[1]+u*(t[4]-t[1])+w*(t[7]-t[1]);if(y>Y[j*N+q]){Y[j*N+q]=y;K[j*N+q]=Mt[i];}}}
if(!any)continue;memset(F,0,N*N);
for(int s=0;s<N*N;s++){if(F[s]||Y[s]>-900)continue;int h=0,k=0,big=0;st[k++]=s;F[s]=1;double xx=0,xz=0,zz=0,xy=0,zy=0,bx=0,bz=0;int kw=0;double sx=0,sz=0,mn=1e9,mx=-1e9,sy=0;int ny=0;int x0=N,x1=0,z0=N,z1=0;
while(h<k){int p=st[h++],q=p%N,j=p/N;if(q==0||j==0||q==N-1||j==N-1)big=1;sx+=q;sz+=j;if(q<x0)x0=q;if(q>x1)x1=q;if(j<z0)z0=j;if(j>z1)z1=j;int d[4]={-1,1,-N,N};for(int r=0;r<4;r++){int u=p+d[r];if((r==0&&q==0)||(r==1&&q==N-1)||u<0||u>=N*N)continue;if(Y[u]>-900){double y=Y[u];if(y<mn)mn=y;if(y>mx)mx=y;sy+=y;ny++;kw+=K[u];{double e=(u%N-s%N)/4.,f=(u/N-s/N)/4.;bx+=e;bz+=f;xx+=e*e;zz+=f*f;xz+=e*f;xy+=e*y;zy+=f*y;}continue;}if(!F[u]){F[u]=1;st[k++]=u;}}}
if(big||k<3||k>400||ny==0)continue;double cx=X+(sx/k+.5)/4,cz=Z+(sz/k+.5)/4;if(cx<X+20||cx>=X+820||cz<Z+20||cz>=Z+820)continue;
double gm=0;for(int i=0;i<k;i++){double a=(X+(st[i]%N+.5)/4-g0)/gs,b=(Z+(st[i]/N+.5)/4-g1)/gs;int i0=(int)a,j0=(int)b;double y=-99;if(i0>=0&&j0>=0&&i0<gx-1&&j0<gz-1){double u=a-i0,w=b-j0;y=((G[j0*gx+i0]*(1-u)+G[j0*gx+i0+1]*u)*(1-w)+(G[(j0+1)*gx+i0]*(1-u)+G[(j0+1)*gx+i0+1]*u)*w)/100.;}gm+=y;}gm/=k;
double A=xx-bx*bx/ny+1e-3*ny,B=xz-bx*bz/ny,C=zz-bz*bz/ny+1e-3*ny,E=xy-bx*sy/ny,H=zy-bz*sy/ny,dd=A*C-B*B,pa=dd>1e-9?(E*C-H*B)/dd:0,pb=dd>1e-9?(H*A-E*B)/dd:0,p0=sy/ny-pa*bx/ny-pb*bz/ny;p0-=pa*(s%N+.5)/4.+pb*(s/N+.5)/4.;
float r[13]={cx,cz,k/16.f,mn,mx,sy/ny,gm,kw/(float)ny,0,pa,pb,p0+pa*0,0};int kk=k;double yc=p0+pa*(sx/k+.5)/4+pb*(sz/k+.5)/4;r[11]=yc;fwrite(r,4,13,o);fwrite(&kk,4,1,o);for(int i=0;i<k;i++){float w[2]={X+(st[i]%N+.5)/4,Z+(st[i]/N+.5)/4};fwrite(w,4,2,o);}}}
return 0;}
