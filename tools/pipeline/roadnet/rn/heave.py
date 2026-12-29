"""ease.py が解いた高さの動きを、画面と走行のすべての高さの元へ入れる: python3 heave.py ND EASE.npz SHOWN.npz REPO/data
車線（traffic.json）、寄せの表（conform.bin）、なめらかな面（road_dem.bin）、走行格子（lanecut.json の dh・uh）、橋（bridges.json の p）、床版（lift.json）、埋め物（roadfix.json・roadfix_tri.bin）"""
import sys,json,zlib,base64,subprocess,os,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,rawroad
ND,EZ,SH,RD=sys.argv[1:5]; W="/tmp/w/heave"; os.makedirs(W,exist_ok=True); z=np.load(EZ); P,D,I,U=z["P"],z["D"].copy(),z["I"],z["U"]; D[np.abs(D)<.015]=0
open(W+"/d.c","w").write(r"""
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int c,char**v){int n=atoi(v[1]),m=atoi(v[2]);float*P=malloc(16L*n),*Q=malloc(12L*m),*R=calloc(m,4);fread(P,16,n,fopen(v[3],"rb"));fread(Q,12,m,fopen(v[4],"rb"));
const int N=1400;int*h=malloc(4L*N*N),*nx=malloc(4L*n);for(int i=0;i<N*N;i++)h[i]=-1;for(int i=0;i<n;i++){int a=((int)floor(P[i*4]/13)+N/2),b=((int)floor(P[i*4+2]/13)+N/2);if(a<0||b<0||a>=N||b>=N){continue;}nx[i]=h[b*N+a];h[b*N+a]=i;}
for(int q=0;q<m;q++){float x=Q[q*3],y=Q[q*3+1],z=Q[q*3+2];int a=(int)floor(x/13)+N/2,b=(int)floor(z/13)+N/2;double sw=0,s=0,dm=99;for(int j=b-1;j<=b+1;j++)for(int i=a-1;i<=a+1;i++){if(i<0||j<0||i>=N||j>=N)continue;for(int k=h[j*N+i];k>=0;k=nx[k]){double d=hypot(P[k*4]-x,P[k*4+2]-z),e=y-P[k*4+1];if(d>12||fabs(e)>1.7)continue;double w=exp(-e*e/.25)+1e-5;double dd=d+(w<1e-3?6:0);w/=pow(.5+d,3);sw+=w;s+=w*P[k*4+3];if(d<dm)dm=d;}}
if(sw>0){double f=dm<7?1:dm>12?0:(12-dm)/5;f=f*f*(3-2*f);R[q]=s/sw*f;}}
fwrite(R,4,m,fopen(v[5],"wb"));}"""); subprocess.run(["gcc","-O3","-w","-o",W+"/d",W+"/d.c","-lm"],check=True)
mv=np.abs(D)>0; g=lambda x,zz:np.floor(x/16).astype(np.int64)*100003+np.floor(zz/16).astype(np.int64)
HK=np.unique(np.concatenate([g(P[mv,0]+a*16,P[mv,2]+b*16) for a in(-1,0,1) for b in(-1,0,1)])); k=np.isin(g(P[:,0],P[:,2]),HK); np.c_[P[k],D[k]].astype("<f4").tofile(W+"/p.bin"); NP=int(k.sum())
def dl(X,Y,Z):
    X,Y,Z=(np.asarray(a,float).ravel() for a in(X,Y,Z)); o=np.zeros(len(X)); q=np.nonzero(np.isin(g(X,Z),HK))[0]
    if len(q):
        np.stack([X[q],Y[q],Z[q]],1).astype("<f4").tofile(W+"/q.bin"); subprocess.run([W+"/d",str(NP),str(len(q)),W+"/p.bin",W+"/q.bin",W+"/r.bin"],check=True); o[q]=np.fromfile(W+"/r.bin","<f4")
    if HOLD is not None and o.any():      # 上の橋だけを動かす所: 下の道（HOLD_ の線）の路面は動かさない
        m=np.nonzero((o!=0)&(np.hypot(X-HOLD[:,0].mean(),Z-HOLD[:,2].mean())<60))[0]
        for i in m:
            d=np.hypot(HOLD[:,0]-X[i],HOLD[:,2]-Z[i]); k=int(d.argmin())
            if d[k]<8 and Y[i]<HOLD[k,1]+.45: o[i]*=float(np.clip((d[k]-5)/3,0,1))
    o[np.abs(o)<.01]=0; return o
HOLD=None; HOLD_=[int(v) for v in os.environ.get('HOLD','').split(',') if v]
if HOLD_:
    _t=ln.load(ND); _a=_t['lanes']+_t['conns']; HOLD=np.vstack([_a[i]['p'] for i in HOLD_])
rep={}
def sh3(a):   # [x,y,z,...] の一覧
    v=np.array(a,float).reshape(-1,3); d=dl(v[:,0],v[:,1],v[:,2]); 
    if not d.any(): return a,0
    v[:,1]+=d; return [round(float(t),3) if t%1 else int(t) for t in v.ravel()],int((d!=0).sum())
# 1 車線: 点ごとに、ease の道のりから
J=json.load(open(ND+"/traffic.json")); T=ln.load(ND); n0=len(J["lanes"]); st=np.r_[0,np.nonzero(np.diff(I))[0]+1,len(I)]; nl=0; NEW={}
for a,b in zip(st[:-1],st[1:]):
    if not D[a:b].any(): continue
    i=int(I[a]); NEW[i]=(U[a:b]/max(U[b-1],1e-9),D[a:b])
OUTL={}
for i,(u,d) in NEW.items():
    kind,j=("lanes",i) if i<n0 else ("conns",i-n0); p=T[kind][j]["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
    # 点の間が粗い所は 4m ごとに足す
    t=[0.]
    for a,b in zip(s[:-1],s[1:]):
        m=max(1,int(np.ceil((b-a)/4))); t+=[a+(b-a)*q/m for q in range(1,m+1)]
    t=np.array(t); q=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); q[:,1]+=np.interp(t/max(s[-1],1e-9),u,d); OUTL[(kind,j)]=q; nl+=1
# ease に入れなかった線（使わない車線）は、まわりの動きから。最後に、曲がりの両端を車線の端にそろえる
OLD={}
for kind in("lanes","conns"):
    for j,q in enumerate(J[kind]):
        i=j+(n0 if kind=="conns" else 0)
        if i in NEW: continue
        OLD[(kind,j)]=T[kind][j]["p"]
K_=[k for k in OLD if k[0]=="lanes" and J["lanes"][k[1]].get("na")]+[k for k in OLD if k[0]=="conns" and (J["conns"][k[1]].get("na") or J["lanes"][J["conns"][k[1]]["a"]].get("na") or J["lanes"][J["conns"][k[1]]["b"]].get("na"))]
A_=np.vstack([OLD[k] for k in K_]); d=dl(A_[:,0],A_[:,1],A_[:,2]); o=0
for k in K_:
    m=len(OLD[k])
    if d[o:o+m].any(): q=OLD[k].copy(); q[:,1]+=d[o:o+m]; OUTL[k]=q
    o+=m
gp=lambda k:OUTL.get(k,T[k[0]][k[1]]["p"]); nj=0
for j,c in enumerate(J["conns"]):
    p=gp(("conns",j)); e0=gp(("lanes",c["a"]))[-1,1]-p[0,1]; e1=gp(("lanes",c["b"]))[0,1]-p[-1,1]
    if max(abs(e0),abs(e1))<.011: continue
    if ("conns",j) not in OUTL and ("lanes",c["a"]) not in OUTL and ("lanes",c["b"]) not in OUTL: continue
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; f=s/max(s[-1],1e-9); p=p.copy(); p[:,1]+=e0*(1-f)+e1*f; OUTL[("conns",j)]=p; nj+=1
rep["線"]=nl; rep["端をそろえた曲がり"]=nj
from lnio import save; save(ND,J,OUTL)
# 2 橋
B=json.load(open(ND+"/bridges.json")); nb=[]
for i,b in enumerate(B["b"]):
    b["p"],k=sh3(b["p"]); 
    if k: nb.append((i,b["n"],k))
json.dump(B,open(ND+"/bridges.json","w"),ensure_ascii=False,separators=(",",":")); rep["橋"]=nb
# 3 床版・埋め物
L=json.load(open(ND+"/lift.json")); k=0
for q in L["decks"]+L["under"]: q["p"],c=sh3(q["p"]); k+=c
json.dump(L,open(ND+"/lift.json","w"),ensure_ascii=False,separators=(",",":")); rep["床版の点"]=k
R=json.load(open(ND+"/roadfix.json")); k=0
for key in("files","stop"):
    for f,l in R[key].items():
        for i,a in enumerate(l): l[i],c=sh3(a); k+=c
for f,a in R["keep"].items(): R["keep"][f],c=sh3(a); k+=c
rep["帯の点"]=k; k=0
for f,a in R["kq"].items():
    m=f.split("@")[1].split("_"); ox,oz=int(m[0])*800+400,int(m[1])*800+400; v=np.array(a,np.int64).reshape(-1,4,3); A=v.copy(); A[:,1:]+=A[:,:1]; X=A[...,0]/100+ox;Y=A[...,1]/1000;Z=A[...,2]/100+oz; d=dl(X,Y,Z).reshape(X.shape)
    if d.any(): A[...,1]+=np.round(d*1000).astype(np.int64); A[:,1:]-=A[:,:1]; R["kq"][f]=A.ravel().tolist(); k+=int((d!=0).any(1).sum())
rep["板"]=k; json.dump(R,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
rf=RD+"/roadfix_tri.bin"
if os.path.exists(rf):
    raw=open(rf,"rb").read(); 
    try: b=zlib.decompress(raw); cz=1
    except zlib.error: b=raw; cz=0
    t=np.frombuffer(b,"<i2").copy(); k=0
    for f,(off,n) in R["trib"].items():
        m=f.split("@")[1].split("_"); a=t[off//2:off//2+n*3].reshape(-1,3); d=dl(a[:,0]*.025+int(m[0])*800+400,a[:,1]/100,a[:,2]*.025+int(m[1])*800+400); a[:,1]+=np.round(d*100).astype("<i2"); k+=int((d!=0).sum())
    rep["穴の三角の点"]=k; o=t.tobytes(); open(ND+"/roadfix_tri.bin","wb").write(zlib.compress(o,9) if cz else o)
# 護岸の上の縁と、歩道をつなぐ板
if os.path.exists(ND+"/quay.json"):
    Q=json.load(open(ND+"/quay.json")); k=0
    for l in Q["l"]:
        a=np.array(l,float).reshape(-1,6); d=dl(a[:,0]/100-a[:,3]/100*.4,a[:,1]/100,a[:,2]/100-a[:,4]/100*.4)
        if d.any(): a[:,1]+=np.round(d*100); l[:]=[int(round(v)) for v in a.ravel()]; k+=int((d!=0).sum())
    for l in Q["p"]:
        a=np.array(l,float).reshape(-1,5); d=dl((a[:,0]+a[:,2])/200,a[:,4]/100,(a[:,1]+a[:,3])/200)
        if d.any(): a[:,4]+=np.round(d*100); l[:]=[int(round(v)) for v in a.ravel()]; k+=int((d!=0).sum())
    json.dump(Q,open(ND+"/quay.json","w"),ensure_ascii=False,separators=(",",":")); rep["護岸の点"]=k
# 4 なめらかな面
b=bytearray(zlib.decompress(open(RD+"/road_dem.bin","rb").read())); nl_=np.frombuffer(bytes(b[:4]),"<i4")[0]; o=4; k=0
for l in range(nl_):
    x0,z0,nx,nz,stp=np.frombuffer(bytes(b[o:o+20]),"<i4"); o+=20; n=int(nx)*int(nz); H=np.frombuffer(bytes(b[o:o+2*n]),"<i2").reshape(nz,nx).astype(np.int64).cumsum(1); V=np.unpackbits(np.frombuffer(bytes(b[o+2*n:o+2*n+(n+7)//8]),"u1"))[:n].reshape(nz,nx)>0
    j,i=np.nonzero(V); d=dl(x0+i*stp,H[j,i]/100,z0+j*stp); H=H.copy(); H[j,i]+=np.round(d*100).astype(int); k+=int((d!=0).sum()); b[o:o+2*n]=np.diff(H,axis=1,prepend=0).astype("<i2").tobytes(); o+=2*n+(n+7)//8
open(ND+"/road_dem.bin","wb").write(zlib.compress(bytes(b),9)); rep["面の点"]=k
# 5 寄せの表: 今ある段を動かし、無い所は画面の路面から段を足す
C=rawroad.Cf(RD+"/conform.bin"); E=np.repeat(np.arange(len(C.K)),np.diff(C.O)); X=C.K[E]%32768-16384+.5; Z=C.K[E]//32768-16384+.5; cur=C.LV+C.DL; d=dl(X,cur,Z); DL=C.DL+d; Wt=np.where(d!=0,1.,C.W); DL=np.where((d!=0),C.DL*C.W+d,C.DL); rep["寄せの段"]=int((d!=0).sum())
S=np.load(SH); v=S["v"].reshape(-1,3,3); q=(S["m"]<=3)&(S["k"]!=3); v=v[q]; c=v.mean(1); v=v[np.isin(g(c[:,0],c[:,2]),HK)]; pts=[]
ex=np.maximum(np.ptp(v[:,:,0],1),np.ptp(v[:,:,2],1))
for r in(1,2,4,8,16,32,64):
    s=(ex>(r/2 if r>1 else -1))&(ex<=r) if r<64 else ex>32; w=v[s]; m=min(r*2,48)
    if not len(w): continue
    a,bb=np.meshgrid((np.arange(m)+.5)/m,(np.arange(m)+.5)/m); a,bb=a.ravel(),bb.ravel(); t=a+bb<=1; a,bb=a[t],bb[t]; pts.append((w[:,None,0]*(1-a-bb)[None,:,None]+w[:,None,1]*a[None,:,None]+w[:,None,2]*bb[None,:,None]).reshape(-1,3))
Q=np.vstack(pts).astype(np.float32); ck=(np.floor(Q[:,2]).astype(np.int64)+16384)*32768+np.floor(Q[:,0]).astype(np.int64)+16384; yl=np.round(Q[:,1]/.4).astype(np.int64); u,iv=np.unique(ck*4096+yl+1000,return_inverse=True); cn=np.bincount(iv); ym=np.bincount(iv,Q[:,1])/cn; uk=u//4096; ux=uk%32768-16384+.5; uz=uk//32768-16384+.5; dd=dl(ux,ym,uz)
cells={}
for a,b_,c_ in zip(uk.tolist(),ym.tolist(),dd.tolist()): cells.setdefault(a,[]).append((b_,c_))
old={}
for e in np.nonzero(np.isin(C.K[E],uk))[0]: old.setdefault(int(C.K[E[e]]),[]).append(e)
add={}; na=0
for a,l in cells.items():
    if not any(c_ for _,c_ in l): continue
    h=[(cur[e],C.LV[e]) for e in old.get(a,[])]; o=[]
    for b_,c_ in sorted(l,key=lambda t:-abs(t[1])):
        if any(abs(b_-t)<.6 or abs(b_-t2)<.6 for t,t2 in h): continue
        h.append((b_,b_)); o.append((b_,c_)); na+=1
    if o: add[a]=o
rep["足した段"]=na; KS=sorted(set(C.K.tolist())|set(add)); full={}
Ks=np.array(KS,np.int64); cnt=np.zeros(len(Ks),np.int64); pos=np.searchsorted(Ks,C.K); cnt[pos]=np.diff(C.O); base=np.repeat(Ks,cnt); LV=[C.LV];DD=[DL];WW=[Wt];KK=[C.K[E].astype(np.int64)]
for a,o in add.items(): KK.append(np.full(len(o),a)); LV.append(np.array([t[0] for t in o])); DD.append(np.array([t[1] for t in o])); WW.append(np.ones(len(o)))
KK=np.concatenate(KK);LV=np.concatenate(LV);DD=np.concatenate(DD);WW=np.concatenate(WW); od=np.argsort(KK,kind="stable"); KK,LV,DD,WW=KK[od],LV[od],DD[od],WW[od]; Kf,cf=np.unique(KK,return_counts=True); assert cf.max()<256
o=np.array([len(Kf),len(KK)],"<i4").tobytes()+Kf.astype("<i4").tobytes()+np.round(LV*100).astype("<i2").tobytes()+np.round(DD*100).astype("<i2").tobytes()+cf.astype("u1").tobytes()+np.round(WW*100).astype("u1").tobytes(); open(ND+"/conform.bin","wb").write(zlib.compress(o,9))
# 6 走行格子
s=json.load(open(RD+"/scene.json")); sg=s["ground"]; s=s["drive"]; nx,nz=s["nx"],s["nz"]; n=nx*nz; rd=lambda f: np.frombuffer(zlib.decompress(base64.b64decode(open(RD+"/"+f).read().strip())),np.uint8)
gg=rd("geo_ground.txt"); N=sg["nx"]*sg["nz"]; e=(gg[:N].astype(np.uint16)|(gg[N:2*N].astype(np.uint16)<<8)).view(np.int16).reshape(sg["nz"],sg["nx"]); gH=np.cumsum(np.cumsum(e.astype(np.int64),0),1).astype(np.int16).astype(np.int64)
raw=rd("geo_drive.txt"); de=(raw[:n].astype(np.uint16)|(raw[n:2*n].astype(np.uint16)<<8)).view(np.int16).reshape(nz,nx).astype(np.int64); f=2*np.arange(nx)+1; i0=np.minimum(f>>2,sg["nx"]-2); a=np.minimum(f-4*i0,4); f=2*np.arange(nz)+1; j0=np.minimum(f>>2,sg["nz"]-2); b=np.minimum(f-4*j0,4)[:,None]
G_=(gH[j0][:,i0]*(4-a)+gH[j0][:,i0+1]*a)*(4-b)+(gH[j0+1][:,i0]*(4-a)+gH[j0+1][:,i0+1]*a)*b; H=((de+np.floor_divide(G_+8,16)-12)/100.).reshape(-1).copy(); KI=raw[2*n:3*n]
o=n*3+s["brow"]*s["bnz"]; UI=np.frombuffer(raw[o:o+s["up"]*4].tobytes(),"<i4"); UH=np.frombuffer(raw[o+4*s["up"]:o+6*s["up"]].tobytes(),"<i2")/100.; UP=dict(zip(UI.tolist(),UH.tolist())); LC=json.load(open(ND+"/lanecut.json")); OD=LC.pop("dh",[]); OU=LC.pop("uh",[])   # 前に動かした分は残し、足す
def dec(l): return zip(np.cumsum(l[0::2]).tolist(),l[1::2])
for k,h in dec(LC["lo"]): H[k]=h/100
for k,h in dec(LC["up"]): UP[k]=h/100
OD=dict(dec(OD)); OU=dict(dec(OU))
for k,h in OD.items(): H[k]+=h/100
for k,h in OU.items():
    if k in UP: UP[k]+=h/100
kk=np.arange(n); X=s["x0"]+(kk%nx+.5)*2; Z=s["z0"]+(kk//nx+.5)*2; m=np.nonzero((KI==1)|(KI==2)|np.isin(kk,[k for k,_ in dec(LC["lo"])]))[0]; d=dl(X[m],H[m],Z[m]); enc=lambda K,V:[int(t) for a,b,c in zip(np.r_[0,K[:-1]],K,V) for t in(b-a,c)]
q=np.nonzero(np.abs(d)>.01)[0]; mg=lambda O,K,V:(lambda R:(np.array(sorted(R),np.int64),np.array([R[k] for k in sorted(R)],np.int64)))({**O,**{int(k):O.get(int(k),0)+int(v) for k,v in zip(K,V)}}); LC["dh"]=enc(*mg(OD,m[q],np.round(d[q]*100).astype(int))); uk=np.array(sorted(UP)); uv=np.array([UP[k] for k in uk]); d=dl(X[uk],uv,Z[uk]); r=np.nonzero(np.abs(d)>.01)[0]; LC["uh"]=enc(*mg(OU,uk[r],np.round(d[r]*100).astype(int))); json.dump(LC,open(ND+"/lanecut.json","w"),ensure_ascii=False,separators=(",",":")); rep["走行格子"]=(len(q),len(r)); print("道の升の種類",np.bincount(KI)[:12])
print(json.dumps(rep,ensure_ascii=False))
