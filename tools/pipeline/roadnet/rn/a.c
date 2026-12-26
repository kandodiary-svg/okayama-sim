// 車線どうしの近さを調べる
#include <math.h>
#include <stdlib.h>
// 点 i から見て、横に並ぶ（前後 < al）点までの横の距離の最小: 向きが逆 → op, 同じ → sm（自分の車線と、つながる車線は除く: id と nb[2*id..] は呼ぶ側で除く）
void near_(int n,const double*x,const double*z,const double*y,const double*hx,const double*hz,const int*id,double maxd,double*op,int*opi,double*sm,int*smi){
 double x0=1e9,z0=1e9,x1=-1e9,z1=-1e9; for(int i=0;i<n;i++){ x0=fmin(x0,x[i]);z0=fmin(z0,z[i]);x1=fmax(x1,x[i]);z1=fmax(z1,z[i]); }
 double c=4; int W=(int)((x1-x0)/c)+3,Hh=(int)((z1-z0)/c)+3; int*h=malloc(sizeof(int)*(size_t)W*Hh),*nx=malloc(sizeof(int)*n); for(long i=0;i<(long)W*Hh;i++)h[i]=-1;
 for(int i=0;i<n;i++){ long k=(long)((z[i]-z0)/c+1)*W+(long)((x[i]-x0)/c+1); nx[i]=h[k];h[k]=i; }
 for(int i=0;i<n;i++){ op[i]=sm[i]=99;opi[i]=smi[i]=-1; int a=(int)((x[i]-x0)/c+1),b=(int)((z[i]-z0)/c+1);
  for(int p=a-1;p<=a+1;p++)for(int q=b-1;q<=b+1;q++){ if(p<0||q<0||p>=W||q>=Hh)continue; for(int j=h[(long)q*W+p];j>=0;j=nx[j]){ if(id[j]==id[i]||fabs(y[j]-y[i])>2.5)continue; double dx=x[j]-x[i],dz=z[j]-z[i]; double al=dx*hx[i]+dz*hz[i]; if(fabs(al)>1.05)continue; double la=fabs(dx*hz[i]-dz*hx[i]); if(la>maxd)continue; double co=hx[i]*hx[j]+hz[i]*hz[j]; if(co<-0.8){ if(la<op[i]){op[i]=la;opi[i]=id[j];} } else if(co>0.8){ if(la<sm[i]){sm[i]=la;smi[i]=id[j];} } } } }
 free(h);free(nx); }
