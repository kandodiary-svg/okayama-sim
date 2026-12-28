#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
// hyb IN OUT : 曲がる半径の下限を守って、通ってよい升だけを通る道を探す（hybrid A*）。IN: 問題の数 → 各: W H(升) / cell / R / 始めの点 na (x z h) / 終わりの線 nb (x z h) / 升の費用 f32 W*H (負 = 通れない)
typedef struct{float x,z,h,g,f;int par;signed char st;}S;static S*N;static int nn,cap;static int*Hp;static int hn;
static int up(int i){while(i>0){int p=(i-1)/2;if(N[Hp[p]].f<=N[Hp[i]].f)break;int t=Hp[p];Hp[p]=Hp[i];Hp[i]=t;i=p;}return i;}
static void push(int v){Hp[hn]=v;up(hn++);}static int pop(){int r=Hp[0];Hp[0]=Hp[--hn];int i=0;for(;;){int l=2*i+1,m=i;if(l<hn&&N[Hp[l]].f<N[Hp[m]].f)m=l;if(l+1<hn&&N[Hp[l+1]].f<N[Hp[m]].f)m=l+1;if(m==i)break;int t=Hp[m];Hp[m]=Hp[i];Hp[i]=t;i=m;}return r;}
int main(int c,char**v){FILE*f=fopen(v[1],"rb"),*o=fopen(v[2],"wb");int np;fread(&np,4,1,f);cap=3000000;N=malloc(sizeof(S)*cap);Hp=malloc(4L*cap);const int NH=96;float TW=getenv("TW")?atof(getenv("TW")):3;const float ks[7]={0,.35,-.35,.7,-.7,1,-1};
 for(int p=0;p<np;p++){int W,H,na,nb;float cell,R;fread(&W,4,1,f);fread(&H,4,1,f);fread(&cell,4,1,f);fread(&R,4,1,f);fread(&na,4,1,f);float*A=malloc(12L*na);fread(A,12,na,f);fread(&nb,4,1,f);float*B=malloc(12L*nb);fread(B,12,nb,f);float*C=malloc(4L*W*H);fread(C,4,(size_t)W*H,f);
  size_t K=(size_t)W*H*NH;unsigned char*seen=calloc(K,1);nn=hn=0;float gx=B[0],gz=B[1];int goal=-1,gi=-1;
  for(int i=0;i<na;i++){S s={A[i*3],A[i*3+1],A[i*3+2],0.12f*(na-1-i)*0.5f,0,-1,0};s.f=s.g+hypotf(gx-s.x,gz-s.z);N[nn]=s;push(nn++);}
  const float st=.4;
  while(hn&&nn<cap-8){int u=pop();S s=N[u];int a=s.x/cell,b=s.z/cell;if(a<0||b<0||a>=W||b>=H)continue;int hh=((int)floorf(s.h/(2*M_PI)*NH+.5)%NH+NH)%NH;size_t k=((size_t)b*W+a)*NH+hh;if(seen[k])continue;seen[k]=1;
    for(int j=0;j<nb;j++){float dx=s.x-B[j*3],dz=s.z-B[j*3+1],ch=cosf(B[j*3+2]),sh=sinf(B[j*3+2]);float al=dx*ch+dz*sh,la=-dx*sh+dz*ch;if(fabsf(al)<.3&&fabsf(la)<.13&&fabsf(remainderf(s.h-B[j*3+2],2*M_PI))<.07){goal=u;gi=j;break;}}
    if(goal>=0)break;
    for(int q=0;q<7;q++){float kk=ks[q]/R,h=s.h+kk*st*.5f,x=s.x+cosf(h)*st,z=s.z+sinf(h)*st;int a2=x/cell,b2=z/cell;if(a2<0||b2<0||a2>=W||b2>=H)continue;float cc=C[b2*W+a2];if(cc<0)continue;S t={x,z,s.h+kk*st,s.g+st*(1+cc+.06f*ks[q]*ks[q])+TW*fabsf(ks[q])/R*st+.05f*fabsf(ks[q]-ks[(int)s.st]),0,u,(signed char)q};float mh=1e9;t.f=t.g+hypotf(gx-x,gz-z)*.98f;(void)mh;N[nn]=t;push(nn++);if(nn>=cap-8)break;}}
  int L=0;if(goal>=0)for(int u=goal;u>=0;u=N[u].par)L++;fwrite(&L,4,1,o);fwrite(&gi,4,1,o);float*P=malloc(8L*(L+1));int m=L;for(int u=goal;u>=0&&L;u=N[u].par){m--;P[m*2]=N[u].x;P[m*2+1]=N[u].z;}fwrite(P,8,L,o);free(P);free(A);free(B);free(C);free(seen);}
 fclose(o);return 0;}
