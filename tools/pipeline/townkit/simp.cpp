// 三角形を減らす（辺を頂点へ縮める。絵の継ぎ目・縁を保つ）。 g++ -O2 -o simp simp.cpp
//   simp <入力> <出力> <残す三角形の数> <許す誤差 m>   入力: int32 nv, nt; f32 pos[3nv], nrm[3nv], uv[2nv]; u32 idx[3nt]。出力: u32 nt, idx（頂点はそのまま）
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <queue>
#include <map>
#include <unordered_map>
#include <array>
#include <algorithm>
using namespace std; typedef double D; typedef array<D,3> V;
static V sub(V a,V b){return {a[0]-b[0],a[1]-b[1],a[2]-b[2]};} static V cr(V a,V b){return {a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]};} static D dt(V a,V b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];} static D ln(V a){return sqrt(dt(a,a));}
struct Q{D a[10]={0};D w=0; void add(V n,D d,D k){D v[4]={n[0],n[1],n[2],d};int c=0;for(int i=0;i<4;i++)for(int j=i;j<4;j++)a[c++]+=k*v[i]*v[j];w+=k;} void add(const Q&q){for(int i=0;i<10;i++)a[i]+=q.a[i];w+=q.w;}
  D ev(V p)const{D x=p[0],y=p[1],z=p[2];return a[0]*x*x+2*a[1]*x*y+2*a[2]*x*z+2*a[3]*x+a[4]*y*y+2*a[5]*y*z+2*a[6]*y+a[7]*z*z+2*a[8]*z+a[9];}};
int main(int c,char**v){ FILE*f=fopen(v[1],"rb"); int nv,nt; if(!f||fread(&nv,4,1,f)!=1||fread(&nt,4,1,f)!=1)return 1; vector<float>P(3*nv),N(3*nv),U(2*nv);vector<unsigned>I(3*nt);
  size_t r=fread(P.data(),4,3*nv,f)+fread(N.data(),4,3*nv,f)+fread(U.data(),4,2*nv,f)+fread(I.data(),4,3*nt,f); (void)r; fclose(f); int tgt=atoi(v[3]); D emax=atof(v[4]);
  vector<int>pid(nv); vector<V> X; { map<array<long,3>,int> M; for(int i=0;i<nv;i++){ array<long,3>k={lround(P[3*i]*1e4),lround(P[3*i+1]*1e4),lround(P[3*i+2]*1e4)}; auto it=M.find(k); if(it==M.end()){ it=M.emplace(k,(int)X.size()).first; X.push_back({P[3*i],P[3*i+1],P[3*i+2]}); } pid[i]=it->second; } }
  int np=X.size(); vector<Q> q(np); vector<vector<int>> T(np); vector<char> live(nt,1); int nl=0;
  auto tn=[&](int t){return cr(sub(X[pid[I[3*t+1]]],X[pid[I[3*t]]]),sub(X[pid[I[3*t+2]]],X[pid[I[3*t]]]));};
  map<pair<unsigned,unsigned>,int> E;   // 頂点（絵の座標ごと）の辺。1 回だけ = 縁か継ぎ目
  for(int t=0;t<nt;t++){ int a=pid[I[3*t]],b=pid[I[3*t+1]],d=pid[I[3*t+2]]; V n=tn(t); D A=ln(n); if(a==b||b==d||a==d||A<1e-12){live[t]=0;continue;} nl++; V m={n[0]/A,n[1]/A,n[2]/A}; D dd=-dt(m,X[a]); for(int k:{a,b,d}){q[k].add(m,dd,A/2+1e-6);T[k].push_back(t);} for(int k=0;k<3;k++){unsigned x=I[3*t+k],y=I[3*t+(k+1)%3];if(x>y)swap(x,y);E[{x,y}]++;} }
  for(int t=0;t<nt;t++)if(live[t]){ V n=tn(t); D A=ln(n); for(int k=0;k<3;k++){unsigned x=I[3*t+k],y=I[3*t+(k+1)%3],x0=x,y0=y;if(x>y)swap(x,y);if(E[{x,y}]==1){ V e=sub(X[pid[y0]],X[pid[x0]]); V m=cr(e,n); D L=ln(m); if(L<1e-15)continue; m={m[0]/L,m[1]/L,m[2]/L}; D w=dt(e,e)*2; D dd=-dt(m,X[pid[x0]]); q[pid[x0]].add(m,dd,w); q[pid[y0]].add(m,dd,w);} } }
  vector<int> ver(np,0); struct C{D c;int a,b,va,vb;bool operator<(const C&o)const{return c>o.c;}}; priority_queue<C> H;
  auto cost=[&](int a,int b){ Q s=q[a]; D e=max(0.0,s.ev(X[b]))/max(s.w,1e-9); V d=sub(X[a],X[b]); return e+1e-9*dt(d,d); };
  auto push=[&](int a){ vector<int> nb; for(int t:T[a])if(live[t])for(int k=0;k<3;k++){int p=pid[I[3*t+k]];if(p!=a)nb.push_back(p);} sort(nb.begin(),nb.end());nb.erase(unique(nb.begin(),nb.end()),nb.end()); for(int b:nb){H.push({cost(a,b),a,b,ver[a],ver[b]});H.push({cost(b,a),b,a,ver[b],ver[a]});} };
  for(int a=0;a<np;a++)push(a);
  auto uvA=[&](unsigned a,unsigned b,unsigned d){return (U[2*b]-U[2*a])*(D)(U[2*d+1]-U[2*a+1])-(U[2*b+1]-U[2*a+1])*(D)(U[2*d]-U[2*a]);};
  while(nl>tgt&&!H.empty()){ C h=H.top();H.pop(); int a=h.a,b=h.b; if(ver[a]!=h.va||ver[b]!=h.vb||T[a].empty())continue; if(sqrt(h.c)>emax)break;
    map<unsigned,unsigned> M; bool ok=true; for(int t:T[a])if(live[t]){unsigned wa=0,wb=0;bool hb=false;for(int k=0;k<3;k++){if(pid[I[3*t+k]]==a)wa=I[3*t+k];if(pid[I[3*t+k]]==b){wb=I[3*t+k];hb=true;}} if(hb&&!M.count(wa))M[wa]=wb;}
    for(int t:T[a])if(live[t]){unsigned id[3];int ka=-1;bool hb=false;for(int k=0;k<3;k++){id[k]=I[3*t+k];if(pid[id[k]]==a)ka=k;if(pid[id[k]]==b)hb=true;} auto it=M.find(id[ka]); if(it==M.end()){ok=false;break;} if(hb)continue;
      V n0=tn(t); D u0=uvA(id[0],id[1],id[2]); id[ka]=it->second; V n1=cr(sub(X[pid[id[1]]],X[pid[id[0]]]),sub(X[pid[id[2]]],X[pid[id[0]]])); D u1=uvA(id[0],id[1],id[2]); D l0=ln(n0),l1=ln(n1); if(l1<1e-10||dt(n0,n1)<0.5*l0*l1||u0*u1<0){ok=false;break;}
      const float*na=&N[3*it->first],*nb=&N[3*it->second]; if(na[0]*nb[0]+na[1]*nb[1]+na[2]*nb[2]<0.2){ok=false;break;} }
    if(!ok)continue;
    for(int t:T[a])if(live[t]){bool hb=false;for(int k=0;k<3;k++)if(pid[I[3*t+k]]==b)hb=true; if(hb){live[t]=0;nl--;continue;} for(int k=0;k<3;k++)if(pid[I[3*t+k]]==a)I[3*t+k]=M[I[3*t+k]]; T[b].push_back(t);} 
    T[a].clear(); q[b].add(q[a]); ver[a]++; ver[b]++; vector<int> L; for(int t:T[b])if(live[t])L.push_back(t); sort(L.begin(),L.end()); L.erase(unique(L.begin(),L.end()),L.end()); T[b]=L; push(b); }
  f=fopen(v[2],"wb"); unsigned n=nl; fwrite(&n,4,1,f); for(int t=0;t<nt;t++)if(live[t])fwrite(&I[3*t],4,3,f); fclose(f); return 0; }
