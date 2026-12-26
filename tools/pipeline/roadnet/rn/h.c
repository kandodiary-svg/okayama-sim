// 道の作り直しの下請け（ctypes から呼ぶ）
#include <math.h>
#include <stdlib.h>
#include <string.h>
#define X0 -4048.0
#define Z0 -4692.0
#define RS 0.25
#define NX 45440L
#define NZ 36512L
static const unsigned char*G;
void setmask(const unsigned char*g){G=g;}
static const unsigned char*TM; void settram(const unsigned char*g){TM=g;}
static inline int road(double x,double z){ long i=(long)floor((x-X0)/RS),j=(long)floor((z-Z0)/RS); if(i<0||j<0||i>=NX||j>=NZ) return 0; unsigned char b=G[j*NX+i]; return (b&2)&&!(b&5); }   // 1 island 2 asphalt 4 paving
static inline int cell(double x,double z){ long i=(long)floor((x-X0)/RS),j=(long)floor((z-Z0)/RS); if(i<0||j<0||i>=NX||j>=NZ) return 0; return G[j*NX+i]&5; }
int isroad(double x,double z){return road(x,z);}
// 0.5m 升の軌道の帯（交差点の中を車が横切れる所）も通れるとみなす
static inline int road2(double x,double z){ if(road(x,z)) return 1; long i=(long)floor((x-X0)/0.5),j=(long)floor((z-Z0)/0.5); if(!TM||i<0||j<0||i>=NX/2||j>=NZ/2) return 0; if(!((TM[(j*(NX/2)+i)>>3]>>((j*(NX/2)+i)&7))&1)) return 0; long a=(long)floor((x-X0)/RS),b=(long)floor((z-Z0)/RS); return !(G[b*NX+a]&5); }
void isroads(int n,const double*x,const double*z,unsigned char*o){ for(int i=0;i<n;i++) o[i]=road2(x[i],z[i]); }
// 点ごとに法線の向き（左 +）へ車道の端を探す。out[2i]=右の端（≤）, out[2i+1]=左の端。車道が無ければ NaN。gap: またいでよいすき間
void scan(int n,const double*p,const double*nr,double maxd,double gap,double snap,double*out){
 for(int i=0;i<n;i++){ double x=p[2*i],z=p[2*i+1],a=nr[2*i],b=nr[2*i+1]; double c0=1e9; if(road(x,z)) c0=0; else for(double d=RS;d<=snap;d+=RS){ if(road(x+a*d,z+b*d)){c0=d;break;} if(road(x-a*d,z-b*d)){c0=-d;break;} }
  if(c0>1e8){ out[2*i]=out[2*i+1]=NAN; continue; }
  double L=c0,Rr=c0; for(double d=c0+0.125;d<=maxd;d+=0.125){ if(road(x+a*d,z+b*d)) L=d; else if(d-L>(cell(x+a*d,z+b*d)?gap:2*gap)) break; }
  for(double d=c0-0.125;d>=-maxd;d-=0.125){ if(road(x+a*d,z+b*d)) Rr=d; else if(Rr-d>(cell(x+a*d,z+b*d)?gap:2*gap)) break; }
  out[2*i]=Rr; out[2*i+1]=L; } }
// 帯行列（対称正定値、半帯幅 k）の解。a[(k+1)*n]: a[i*(k+1)+q] = A[i][i-q]。rhs m 本
int band(int n,int k,double*a,int m,double*b){ int w=k+1;
 for(int i=0;i<n;i++){ for(int q=(i<k?i:k);q>=0;q--){ int j=i-q; double s=a[i*w+q]; for(int t=q+1;t<=k&&i-t>=0;t++){ if(t-q<=k) s-=a[i*w+t]*a[j*w+(t-q)]; } if(q==0){ if(s<=0) return i+1; a[i*w]=sqrt(s);} else a[i*w+q]=s/a[j*w]; } }
 for(int r=0;r<m;r++){ double*x=b+(long)r*n; for(int i=0;i<n;i++){ double s=x[i]; for(int q=1;q<=k&&i-q>=0;q++) s-=a[i*w+q]*x[i-q]; x[i]=s/a[i*w]; } for(int i=n-1;i>=0;i--){ double s=x[i]; for(int q=1;q<=k&&i+q<n;q++) s-=a[(i+q)*w+q]*x[i+q]; x[i]=s/a[i*w]; } }
 return 0; }
// なめらか化: min Σ w|x-t|² + l3 Σ|Δ³x|² + l2 Σ|Δ²x|²
int smooth(int n,const double*w,double l3,double l2,int m,double*t){ int k=3; double*a=calloc((size_t)n*(k+1),8); if(n<5){free(a);return 0;}
 for(int i=0;i<n;i++) a[i*4]=w[i]+1e-9; static const double c3[4]={-1,3,-3,1},c2[3]={1,-2,1};
 for(int s=0;s+3<n;s++) for(int p=0;p<4;p++) for(int q=0;q<=p;q++) a[(s+p)*4+(p-q)]+=l3*c3[p]*c3[q];
 for(int s=0;s+2<n;s++) for(int p=0;p<3;p++) for(int q=0;q<=p;q++) a[(s+p)*4+(p-q)]+=l2*c2[p]*c2[q];
 for(int r=0;r<m;r++) for(int i=0;i<n;i++) t[(long)r*n+i]*=w[i]; int e=band(n,k,a,m,t); free(a); return e; }
static int cmpd(const void*a,const void*b){ double x=*(double*)a,y=*(double*)b; return x<y?-1:x>y; }
// 窓 ±k の百分位（ok の点だけ）。足りない所は NaN
void rollp(int n,const double*v,const unsigned char*ok,int k,double pc,int need,double*out){ double*b=malloc(sizeof(double)*(2*k+2)); for(int i=0;i<n;i++){ int m=0; for(int j=i-k<0?0:i-k;j<=i+k&&j<n;j++) if(ok[j]&&!isnan(v[j])) b[m++]=v[j]; if(m<need){out[i]=NAN;continue;} qsort(b,m,8,cmpd); double f=(m-1)*pc/100.0; int a=(int)f; out[i]=a+1<m?b[a]+(b[a+1]-b[a])*(f-a):b[a]; } free(b); }
