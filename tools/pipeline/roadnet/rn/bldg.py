"""建物の角を通る線（車線・交差点の線）を、近くの線の形をまとめて保ったまま、建物の外へ寄せる: python3 bldg.py DATA [fix]
建物は走行格子の 1m の印。線の上の点を、建物の外へ押す向きへ少しずつ動かし、動きを近くの点でならす（同じ所を通る線は同じだけ動くので、つなぎ目は切れない）"""
import sys,os; _a=sys.argv; fix=len(_a)>2
import json,base64,zlib,numpy as np
sys.path[:0]=["/home/claude/tl"]; import ln
D=os.path.abspath(_a[1]); R=os.environ.get("REPO","/home/claude/okayama-sim")
G=json.load(open(R+"/data/scene.json"))["drive"]; b=zlib.decompress(base64.b64decode(open(R+"/data/geo_drive.txt").read())); n=G["nx"]*G["nz"]
BB=np.unpackbits(np.frombuffer(b[3*n:3*n+G["brow"]*G["bnz"]],np.uint8).reshape(G["bnz"],G["brow"]),axis=1).astype(bool); X0,Z0=G["x0"],G["z0"]
def inb(x,z): return BB[np.clip((z-Z0).astype(int),0,BB.shape[0]-1),np.clip((x-X0).astype(int),0,BB.shape[1]-1)]
T=ln.load(D); L,C=T["lanes"],T["conns"]; nl=len(L); E=L+C
def samp(p,st=.5):
    l=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; m=max(2,int(np.ceil(l[-1]/st))+1); s=np.linspace(0,l[-1],m); return np.stack([np.interp(s,l,p[:,k]) for k in range(3)],1)
Q=[samp(e["p"]) for e in E]; N=np.array([len(q) for q in Q]); O=np.r_[0,np.cumsum(N)]; ID=np.repeat(np.arange(len(E)),N); Q=np.concatenate(Q); hit=inb(Q[:,0],Q[:,2]); cnt=np.bincount(ID[hit],minlength=len(E))*.5
DL=BB.copy()
for _ in range(2):
    d=DL.copy(); d[1:]|=DL[:-1]; d[:-1]|=DL[1:]; e=d.copy(); d[:,1:]|=e[:,:-1]; d[:,:-1]|=e[:,1:]; DL=d
SK=set(json.loads(os.environ.get("SKIP","[]")))
big=lambda c:c in "tps"
MN=np.array([big(l["c"]) for l in L]+[big(L[c["a"]]["c"]) and big(L[c["b"]]["c"]) for c in C])   # 大通りは動かさない
seed=[i for i in np.nonzero(cnt>=1)[0] if i not in SK and not MN[i]]; S=Q[hit&np.isin(ID,seed)]; print("建物にかかる線 1m 以上",len(seed),"2m 以上",int((cnt>=2).sum()),"4m 以上",int((cnt>=4).sum()))
# 動かす範囲: かかっている点から 30m
cell=lambda q,s:np.floor(q[:,0]/s).astype(np.int64)*100003+np.floor(q[:,2]/s).astype(np.int64)
ks=np.unique(np.concatenate([cell(S+np.array([dx,0,dz]),30.) for dx in(-30,0,30) for dz in(-30,0,30)])); idx=np.nonzero(np.isin(cell(Q,30.),ks))[0]
q0=Q[idx][:,[0,2]]; y0=Q[idx][:,1]; ends=np.zeros(len(Q),bool); U=np.zeros_like(q0)
# まとまりに分ける（60m の升のつながり）
import collections
c60=[tuple(v) for v in np.floor(q0/30).astype(int)]; by=collections.defaultdict(list)
for i,v in enumerate(c60): by[v].append(i)
seen=set(); CL=[]
for v in by:
    if v in seen: continue
    st=[v]; seen.add(v); g=[]
    while st:
        u=st.pop(); g+=by[u]
        for dx in(-1,0,1):
            for dz in(-1,0,1):
                w=(u[0]+dx,u[1]+dz)
                if w in by and w not in seen: seen.add(w); st.append(w)
    CL.append(np.array(g))
print("まとまり",len(CL),"最大",max(map(len,CL)))
rr=np.arange(-5,6); OX,OZ=[a.ravel() for a in np.meshgrid(rr,rr)]; o_=np.argsort(OX**2+OZ**2)
OX,OZ=OX[o_],OZ[o_]
def push(p,mar):
    k=DL[np.clip((p[:,1]-Z0).astype(int),0,BB.shape[0]-1),np.clip((p[:,0]-X0).astype(int),0,BB.shape[1]-1)]; r=np.zeros_like(p)
    if k.any(): r[k]=push0(p[k],mar)
    return r
def push0(p,mar):
    """点が建物の升の端から mar より近ければ、離れる向きの量"""
    ix=np.floor(p[:,0]-X0).astype(int); iz=np.floor(p[:,1]-Z0).astype(int); out=np.zeros_like(p); H=BB[np.clip(iz[:,None]+OZ,0,BB.shape[0]-1),np.clip(ix[:,None]+OX,0,BB.shape[1]-1)]
    inside=H[:,0]
    # 中: 一番近い空き升の、近い縁へ
    cx=X0+ix[:,None]+OX; cz=Z0+iz[:,None]+OZ; nx=np.clip(p[:,:1],cx,cx+1); nz=np.clip(p[:,1:],cz,cz+1); d=np.hypot(nx-p[:,:1],nz-p[:,1:])
    a=np.where(H,99,d); k=a.argmin(1); r=np.arange(len(p)); v=np.stack([nx[r,k]-p[:,0],nz[r,k]-p[:,1]],1); l=a[r,k]; m=inside&(l<90); u=v/(l[:,None]+1e-6); out[m]=(v+u*mar)[m]
    b=np.where(H,d,99); k=b.argmin(1); v=np.stack([p[:,0]-nx[r,k],p[:,1]-nz[r,k]],1); l=b[r,k]; m=~inside&(l<mar)&(l>1e-6); out[m]=(v/(l[:,None]+1e-9)*(mar-l)[:,None])[m]
    return out
SIG=float(os.environ.get("SIG","4.0")); MAR=float(os.environ.get("MAR","1.0")); left=0
def job(g):
    # 半径 12m のならしの重み（まばらな行列を、点を間引いて作る）
    p=q0[g]; y=y0[g]; key=np.round(p*2)/2; uq,inv=np.unique(np.c_[key,np.round(y/2.5)],axis=0,return_inverse=True); inv=inv.ravel(); m=len(uq); c=np.bincount(inv); pu=np.stack([np.bincount(inv,p[:,k])/c for k in(0,1)],1); yu=np.bincount(inv,y)/c
    # 建物から 40m 以内の代表点だけ
    W=[];I=[];J=[]
    o=np.argsort(pu[:,0]); xs=pu[o,0]; 
    for a in range(0,m,400):
        s=o[a:a+400]; lo=np.searchsorted(xs,pu[s,0].min()-3*SIG); hi=np.searchsorted(xs,pu[s,0].max()+3*SIG); t=o[lo:hi]; d2=((pu[s][:,None]-pu[t][None])**2).sum(-1); ok=(d2<(2.6*SIG)**2)&(np.abs(yu[s][:,None]-yu[t][None])<2.5); i,j=np.nonzero(ok); I.append(s[i]);J.append(t[j]);W.append(np.exp(-d2[i,j]/(2*SIG**2)))
    I=np.concatenate(I);J=np.concatenate(J);W=np.concatenate(W); un=np.zeros((m,2)); fr=np.bincount(inv,MN[ID[idx[g]]],m)>0; fr2=np.zeros(m,bool); fr2[I[fr[J]&(W>.75)]]=1; fr|=fr2; sw=np.bincount(I,W,m)
    for it in range(int(os.environ.get("IT","80"))):
        f=push(pu+un,MAR); on=np.hypot(*f.T)>.02
        if not on.any(): break
        # 押されている点だけの平均を、端へ向けて薄める
        wp=np.bincount(I,W*on[J],m); s=np.stack([np.bincount(I,W*f[J,k],m) for k in(0,1)],1); un+=.6*s/np.maximum(np.maximum(wp,.25*sw),1e-6)[:,None]*np.minimum(1,wp/(.25*sw+1e-9))[:,None]**.5
        if it%3==2: un=np.stack([np.bincount(I,W*un[J,k],m)/sw for k in(0,1)],1)*.5+un*.5
        un[fr]=0
    # 戻す: 元の点での動き = 近い代表点の重みつき平均
    return un[inv]
from multiprocessing import Pool
GL=[g for g in CL if hit[idx[g]].any()]
with Pool(4) as pl:
    for g,r in zip(GL,pl.imap(job,GL,2)): U[g]=r
UU=np.zeros((len(Q),2)); UU[idx]=U; P2=Q.copy(); P2[:,[0,2]]+=UU; h2=inb(P2[:,0],P2[:,2]); c2=np.bincount(ID[h2],minlength=len(E))*.5; mv=np.hypot(*UU.T); mm=np.zeros(len(E)); np.maximum.at(mm,ID,mv)
print("後 1m 以上",int((c2>=1).sum()),"2m 以上",int((c2>=2).sum()),"4m 以上",int((c2>=4).sum()),"動いた線（0.1m 以上）",int((mm>.1).sum()),"大通り",sum(1 for i in np.nonzero(mm>.1)[0] if i<nl and L[i]["c"] in "tps"),"最大",mm.max().round(2))
def trn(P):   # 折れ
    r=[]
    for i in np.nonzero(mm>.1)[0]:
        q=P[O[i]:O[i+1]][:,[0,2]]; u=np.diff(q,axis=0); l=np.hypot(*u.T); u=u[l>.05]; 
        if len(u)<5: r.append(0); continue
        h=np.unwrap(np.arctan2(u[:,1],u[:,0])); r.append(np.degrees(np.abs(h[4:]-h[:-4]).max()))
    return np.array(r)
a,b_=trn(Q),trn(P2); print("2m あたりの向きの変わり: 前 平均",a.mean().round(1),"後",b_.mean().round(1),"30°超",int((a>30).sum()),int((b_>30).sum()),"60°超",int((a>60).sum()),int((b_>60).sum()))
for i in np.argsort(-c2)[:14]:
    if c2[i]>=2: print("残り",i,"線" if i<nl else "交",L[i]["c"] if i<nl else C[i-nl]["k"],cnt[i],"→",c2[i],Q[(O[i]+O[i+1])//2].round().tolist())
if fix:
    F=D+"/traffic.json"; J=json.load(open(F)); 
    for e in E: pass
    raw=zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())); bt=np.frombuffer(raw,np.uint8); M=J["pts"]["n"]; A=np.zeros((M,3),np.int64)
    for c in range(3):
        o=c*4*M; A[:,c]=(bt[o:o+M].astype(np.uint32)|(bt[o+M:o+2*M].astype(np.uint32)<<8)|(bt[o+2*M:o+3*M].astype(np.uint32)<<16)|(bt[o+3*M:o+4*M].astype(np.uint32)<<24)).view(np.int32)
    add=[]; pos=M; EE=J["lanes"]+J["conns"]; ch=0
    for i in np.nonzero(mm>.03)[0]:
        q=P2[O[i]:O[i+1]]; k=np.r_[True,np.zeros(len(q)-2,bool),True]; k[::3]=True; q=q[k]; r=np.round(q*100).astype(np.int64)
        s_=EE[i].get("sig") if i<nl else None
        if s_: 
            l0=np.hypot(*np.diff(Q[O[i]:O[i+1]][:,[0,2]],axis=0).T).sum(); l1=np.hypot(*np.diff(q[:,[0,2]],axis=0).T).sum(); s_["s"]=round(s_["s"]*l1/l0,2)
        EE[i]["o"]=pos; EE[i]["m"]=len(r); add.append(np.vstack([r[:1],np.diff(r,axis=0)])); pos+=len(r); ch+=1
    A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)]); open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(F,"w"),ensure_ascii=False,separators=(",",":")); print("書いた",ch)
