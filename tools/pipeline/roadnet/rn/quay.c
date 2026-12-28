#include <stdio.h>
#include <stdlib.h>
#include <math.h>
// quay TRI.f32 NT G.f32 nx nz x0 z0 st OUT : 地面から 1.3m 以内の舗装が覆う 1m 升 → 1、それより上の舗装（橋など） → 2
int main(int c,char**v){int nt=atoi(v[2]),nx=atoi(v[4]),nz=atoi(v[5]);double x0=atof(v[6]),z0=atof(v[7]),st=atof(v[8]);int W=nx*4,H=nz*4;unsigned char*O=calloc((size_t)W*H,1);float*g=malloc(4L*nx*nz);FILE*f=fopen(v[3],"rb");fread(g,4,(size_t)nx*nz,f);fclose(f);float*T=malloc(36L*nt);f=fopen(v[1],"rb");fread(T,36,nt,f);fclose(f);
 for(int t=0;t<nt;t++){float*p=T+t*9L;double ax=p[0]-x0,az=p[2]-z0,bx=p[3]-x0,bz=p[5]-z0,cx=p[6]-x0,cz=p[8]-z0,D=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(fabs(D)<1e-7)continue;int i0=floor(fmin(ax,fmin(bx,cx))-.5),i1=ceil(fmax(ax,fmax(bx,cx))),j0=floor(fmin(az,fmin(bz,cz))-.5),j1=ceil(fmax(az,fmax(bz,cz)));if(i0<0)i0=0;if(j0<0)j0=0;if(i1>=W)i1=W-1;if(j1>=H)j1=H-1;
  for(int j=j0;j<=j1;j++)for(int i=i0;i<=i1;i++){double x=i+.5,z=j+.5,A=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/D,B=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/D;if(A<-.05||B<-.05||A+B>1.05)continue;double y=A*p[1]+B*p[4]+(1-A-B)*p[7];int a=x/4,b=z/4;if(a>=nx-1||b>=nz-1)continue;double tx=x/4-a,tz=z/4-b,h00=g[b*nx+a],h10=g[b*nx+a+1],h01=g[(b+1)*nx+a],h11=g[(b+1)*nx+a+1],h=tx+tz<=1?h00+(h10-h00)*tx+(h01-h00)*tz:h11+(h01-h11)*(1-tx)+(h10-h11)*(1-tz),hm=fmax(fmax(h00,h10),fmax(h01,h11));
    unsigned char*o=O+(size_t)j*W+i;if(y<hm+1.3)*o|=1;else *o|=2;}}
 f=fopen(v[9],"wb");fwrite(O,1,(size_t)W*H,f);fclose(f);return 0;}
