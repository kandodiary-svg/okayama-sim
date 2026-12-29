"""repave.py の結果を、元のデータへ入れる: python3 repaveput.py ND SHOWN.npz REPAVE.npz REPO/data
 ・路面・歩道（geo_road）: 消す三角形を縮め、切り残しを同じ塊の後ろへ足す（clear.json・bridges.json の番号も合わせる）
 ・穴埋め（roadfix.json の kq・files・keep、roadfix_tri.bin）: 消し、切り残しと新しい四角を kq に足す
 ・車線・走行格子・白線の高さを、新しい面に合わせる"""
import sys,json,zlib,base64,numpy as np; from collections import defaultdict
sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,rawroad,marksio
ND,F_,RP,RD=sys.argv[1:5]; sys.path[:0]=[RD+"/../tools/pipeline"]; import rfpack
z=np.load(F_); V=z["v"]; K=z["k"]; r=np.load(RP); kill=r["kill"]; clip=set(r["clip"].tolist()); restby=defaultdict(list)
for q,t in zip(r["rest"],r["ro"].tolist()): restby[t].append(q)
C_,Fq=r["cells"],r["F"]; kc=(C_[:,0]+20000).astype(np.int64)*100000+C_[:,1]+20000; so=np.argsort(kc,kind="stable"); ks=kc[so]
def field(P,tol=1.2,grow=0.):
    """(x,y,z) → 新しい面の高さ（無ければ nan）"""
    P=np.asarray(P,float); best=np.full(len(P),np.nan); bd=np.full(len(P),tol)
    for gx,gz in ([(0,0)] if not grow else [(0,0),(grow,0),(-grow,0),(0,grow),(0,-grow)]):
        todo=np.isnan(best) if (gx or gz) else np.ones(len(P),bool); Q=P[:,[0,2]]+[gx,gz]; c=np.floor(Q).astype(int); k=(c[:,0]+20000).astype(np.int64)*100000+c[:,1]+20000; i=np.searchsorted(ks,k); u=Q-c; b2=np.full(len(P),np.nan); d2=np.full(len(P),tol)
        for t in range(4):
            j=np.minimum(i+t,len(ks)-1); a=Fq[so[j]]; f=(a[:,0]*(1-u[:,0])+a[:,1]*u[:,0])*(1-u[:,1])+(a[:,3]*(1-u[:,0])+a[:,2]*u[:,0])*u[:,1]; q=(ks[j]==k)&(np.abs(f-P[:,1])<d2)&todo; b2[q]=f[q]; d2[q]=np.abs(f-P[:,1])[q]
        q=np.isfinite(b2)&np.isnan(best); best[q]=b2[q]
    return best
hk=lambda x,y: np.round(x*20).astype(np.int64)*10**7+np.round(y*20).astype(np.int64)
rep={}
# ---- 穴埋め
J=rfpack.load(ND); add=defaultdict(list); fk=lambda q: "road@%d_%d"%(int(np.floor(q[:,0].mean()/800)),int(np.floor(q[:,2].mean()/800)))
SR=[];SI=[]
for f,Q in J["kq"].items():
    a,b=map(int,f[5:].split("_")); q=np.array(Q,float).reshape(-1,4,3); q[:,1:]+=q[:,:1]; q=q/[100,1000,100]+[a*800+400,0,b*800+400]; J["kq"][f]=(np.array(Q).reshape(-1,12),q)
    for t in((0,1,2),(0,2,3)): SR.append(q[:,t]); SI+=[("kq",f,i,t[1]) for i in range(len(q))]
for nm in("tri","keep"):
    for f,Q in (J.get(nm) or {}).items():
        q=np.array(Q,float).reshape(-1,3,3); SR.append(q); SI+=[(nm,f,i,0) for i in range(len(q))]
HW=J.get("hw",1.6); 
for f,L in J["files"].items():
    if f=="lcband": continue
    for n_,a in enumerate(L):
        a=np.array(a,float).reshape(-1,3); m=len(a)
        if m<2: continue
        i0=np.maximum(np.arange(m)-1,0); i1=np.minimum(np.arange(m)+1,m-1); t=a[i1]-a[i0]; l=np.hypot(t[:,0],t[:,2]); l[l==0]=1; tx,tz=t[:,0]/l,t[:,2]/l; le=np.c_[a[:,0]-tz*HW,a[:,1],a[:,2]+tx*HW]; ri=np.c_[a[:,0]+tz*HW,a[:,1],a[:,2]-tx*HW]
        SR.append(np.stack([le[:-1],ri[:-1],ri[1:]],1)); SI+=[("files",f,(n_,i),1) for i in range(m-1)]; SR.append(np.stack([le[:-1],ri[1:],le[1:]],1)); SI+=[("files",f,(n_,i),2) for i in range(m-1)]
SR=np.concatenate(SR); sc=SR.mean(1); h=hk(sc[:,0],sc[:,2]); o=np.argsort(h,kind="stable"); hs=h[o]
k5=kill[K[kill]==5]; c5=V[k5].mean(1).astype(float); hit={}; un=[]
for t,c in zip(k5.tolist(),c5):
    b=None
    for dx in(-1,0,1):
        for dz in(-1,0,1):
            k=int(round(c[0]*20))*10**7+int(round(c[2]*20))+dx*10**7+dz; i=np.searchsorted(hs,k)
            while i<len(hs) and hs[i]==k:
                s=o[i]; d=abs(sc[s,1]-c[1])+np.hypot(sc[s,0]-c[0],sc[s,2]-c[2])
                if s not in hit and d<.9 and (b is None or d<b[0]): b=(d,s)
                i+=1
    if b is None: un.append(t)
    else: hit[b[1]]=t
rep["穴埋め 消す"]=len(hit); rep["見つからない穴埋め"]=len(un)
dead=defaultdict(set)
for s in hit: nm,f,i,w=SI[s]; dead[nm,f].add((i,w))
for (nm,f),S in dead.items():
    if nm=="kq":
        raw,q=J["kq"][f]; ix={i for i,_ in S}; keep=np.ones(len(raw),bool); keep[list(ix)]=False
        for i in ix:
            for w,t in((1,(0,1,2,2)),(2,(0,2,3,3))):
                if (i,w) not in S: add[f].append(q[i][list(t)])
        J["kq"][f]=(raw[keep],q[keep])
    elif nm in("tri","keep"):
        q=np.array(J[nm][f],float).reshape(-1,3,3); keep=np.ones(len(q),bool); keep[[i for i,_ in S]]=False; J[nm][f]=np.round(q[keep],3).reshape(-1).tolist()
    else:
        L=J["files"][f]; seg=defaultdict(set)
        for (n_,i),w in S: seg[n_].add(i)
        new=[]
        for n_,a in enumerate(L):
            if n_ not in seg: new.append(a); continue
            p=np.array(a,float).reshape(-1,3); st=0
            for i in sorted(seg[n_])+[len(p)-1]:
                if i-st>=1: new.append(np.round(p[st:i+1],3).reshape(-1).tolist())
                st=i+1
        L[:]=new
# files の帯で、片方だけ消えた三角形は、残りを四角で戻す
half=[(s,SI[s]) for s in hit if SI[s][0]=="files"]; hs_=set(hit)
idx={v:k for k,v in enumerate(SI) if v[0]=="files"}
for s,(nm,f,i,w) in half:
    s2=idx[(nm,f,i,3-w)]
    if s2 not in hs_: q=SR[s2]; add[fk(q)].append(q[[0,1,2,2]])
for t in k5.tolist():
    if t in clip and t not in set(un):
        for q in restby.get(t,()): add[fk(np.array(q))].append(np.array(q))
for q in r["quads"]: add[fk(q)].append(q)
na=0
for f in set(J["kq"])|set(add):
    raw=J["kq"][f][0] if f in J["kq"] else np.zeros((0,12),int); L=add.get(f,[])
    if L:
        a,b=map(int,f[5:].split("_")); q=np.array(L,float).reshape(-1,4,3)-[a*800+400,0,b*800+400]; q=np.round(q*[100,1000,100]).astype(int); q[:,1:]-=q[:,:1]; raw=np.concatenate([raw,q.reshape(-1,12)]); na+=len(q)
    J["kq"][f]=raw.reshape(-1).tolist()
rep["足す四角"]=na; rep["四角の合計"]=sum(len(v)//12 for v in J["kq"].values())
# ---- 元の路面・歩道
s=json.load(open(ND+"/scene.json")); FL=s["files"]; cl=json.load(open(ND+"/clear.json")); br=json.load(open(ND+"/bridges.json")); W=dict(pos=6,col=4,nrm=4,uvi=4,uv=4); by=defaultdict(list)
for c in s["chunks"]:
    if c["file"].startswith("road@"): by[c["file"]].append(c)
B={f:zlib.decompress(base64.b64decode(open(ND+"/"+FL[f]["file"]).read().strip())) for f in by}
kk=kill[K[kill]<=1]; cv=V[kk].astype(float); cc=cv.mean(1); Cf=rawroad.Cf(ND+"/conform.bin"); CH=[];OT=[];OI=[];OR=[]
bl=cc.min(0)-60; bh=cc.max(0)+60
for f,L in by.items():
    for c in L:
        if c["layer"]!="road" or c["mat"] not in("asphalt","color","paving"): continue
        p=np.frombuffer(B[f],np.int16,c["count"]*3,c["pos"]).reshape(-1,3,3)*c["scale"]+np.array(c["origin"]); d=set(cl["chunks"].get(f+":"+str(c["pos"]),())); n=len(p); al=np.ones(n,bool); al[[i for i in d if i<n]]=False; i=np.nonzero(al)[0]; CH.append((f,c)); OT.append(np.full(len(i),len(CH)-1)); OI.append(i); OR.append(p[i])
OT=np.concatenate(OT); OI=np.concatenate(OI); OR=np.concatenate(OR); om=np.array([1 if c["mat"]=="paving" else 0 for _,c in CH])[OT]; oc=OR.mean(1); h=hk(oc[:,0],oc[:,2]); o=np.argsort(h,kind="stable"); hs=h[o]; use={}; rest0=defaultdict(list); un0=[]
def adj(p): return Cf.adj(float(p[0]),float(p[1]),float(p[2]))
for t,c in zip(kk.tolist(),cc):
    b=None
    for dx in(-1,0,1):
        for dz in(-1,0,1):
            k=int(round(c[0]*20))*10**7+int(round(c[2]*20))+dx*10**7+dz; i=np.searchsorted(hs,k)
            while i<len(hs) and hs[i]==k:
                q=o[i]
                if om[q]==K[t] and q not in use:
                    d=abs(adj(oc[q])-c[1])
                    if b is None or d<b[0]: b=(d,q)
                i+=1
    if b is None or b[0]>1.5: un0.append(t)
    else: use[b[1]]=t
rep["元の三角形 1対1"]=len(use); rep["分かれていた切れ端"]=len(un0)
# 分かれていた切れ端: 入っている元の三角形を探し、消えない切れ端だけ残す
G=4.; lo=np.floor(OR[...,[0,2]].min(1)/G).astype(int); hi=np.floor(OR[...,[0,2]].max(1)/G).astype(int); un0=np.array(un0,int); pieces=defaultdict(dict); 
if len(un0):
    uc=V[un0].astype(float); cell=defaultdict(list)
    need={(a,b) for x,_,y in uc.mean(1) for a,b in [(int(np.floor(x/G)),int(np.floor(y/G)))]}; ar=(hi-lo+1).prod(1)
    nc_=np.array([(a+20000)*100000+b+20000 for a,b in need]); cd=lambda a,b:(a+20000).astype(np.int64)*100000+b+20000; cn=(ar>4)|np.isin(cd(lo[:,0],lo[:,1]),nc_)|np.isin(cd(hi[:,0],lo[:,1]),nc_)|np.isin(cd(lo[:,0],hi[:,1]),nc_)|np.isin(cd(hi[:,0],hi[:,1]),nc_)
    for q in np.nonzero(cn)[0]:
        if ar[q]>400: continue
        for a in range(lo[q,0],hi[q,0]+1):
            for b in range(lo[q,1],hi[q,1]+1):
                if (a,b) in need: cell[a,b].append(q)
    def inside(q,P,e=.03):
        A,B_,C=OR[q][:,[0,2]]; d=(B_[1]-C[1])*(A[0]-C[0])+(C[0]-B_[0])*(A[1]-C[1])
        if abs(d)<1e-6: return False
        a=((B_[1]-C[1])*(P[:,0]-C[0])+(C[0]-B_[0])*(P[:,1]-C[1]))/d; b=((C[1]-A[1])*(P[:,0]-C[0])+(A[0]-C[0])*(P[:,1]-C[1]))/d; return bool(((a>-e)&(b>-e)&(a+b<1+e)).all())
    lost=0; ks_=set(kill.tolist()); D01=np.nonzero(K<=1)[0]; dc=V[D01].mean(1); 
    for t,p in zip(un0.tolist(),uc):
        c=p.mean(0); b=None
        for q in cell.get((int(np.floor(c[0]/G)),int(np.floor(c[2]/G))),()):
            if om[q]!=K[t] or q in use or not inside(q,p[:,[0,2]]): continue
            d=abs(adj([c[0],c[1]*0+np.interp(0,[0],[OR[q][:,1].mean()]),c[2]])-c[1])
            if b is None or d<b[0]: b=(d,q)
        if b is None or b[0]>2: lost+=1
        else: pieces[b[1]][t]=1
    rep["入る元が無い切れ端"]=lost
    for q in pieces:
        w=(dc[:,0]>=OR[q][:,0].min())&(dc[:,0]<=OR[q][:,0].max())&(dc[:,2]>=OR[q][:,2].min())&(dc[:,2]<=OR[q][:,2].max())&(K[D01]==om[q])
        for t in D01[w].tolist():
            if t in ks_ : continue
            if inside(q,V[t][:,[0,2]].astype(float)) and abs(adj([V[t][:,0].mean(),OR[q][:,1].mean(),V[t][:,2].mean()])-V[t][:,1].mean())<1: rest0[q].append(V[t][[0,1,2,2]].astype(float))
        for t in pieces[q]:
            if t in clip: rest0[q]+=[np.array(a) for a in restby.get(t,())]
for q,t in use.items():
    if t in clip: rest0[q]+=[np.array(a) for a in restby.get(t,())]
allq=sorted(set(use)|set(pieces)); per=defaultdict(list)
for q in allq: per[int(OT[q])].append(q)
NEW={}
for ci,qs in per.items():
    f,c=CH[ci]; P=np.frombuffer(B[f],np.int16,c["count"]*3,c["pos"]).reshape(-1,3,3).copy(); col=np.frombuffer(B[f],np.uint8,c["count"]*4,c["col"]).reshape(-1,3,4) if "col" in c else None; nrm=np.frombuffer(B[f],np.uint8,c["count"]*4,c["nrm"]).reshape(-1,3,4) if "nrm" in c else None; ad=[];src=[]; O=np.array(c["origin"])
    for q in qs:
        i=int(OI[q]); P[i,1]=P[i,0]; P[i,2]=P[i,0]; A,B_,C=OR[q]; n=np.cross(B_-A,C-A)
        if abs(n[1])<1e-6: continue
        for g in rest0.get(q,()):
            for t in((0,1,2),(0,2,3)):
                w=g[list(t)].copy()
                if abs((w[1,0]-w[0,0])*(w[2,2]-w[0,2])-(w[1,2]-w[0,2])*(w[2,0]-w[0,0]))<.004: continue
                w[:,1]=A[1]-(n[0]*(w[:,0]-A[0])+n[2]*(w[:,2]-A[2]))/n[1]; u=np.cross(w[1]-w[0],w[2]-w[0])[1]
                if u*n[1]<0: w=w[[0,2,1]]
                ad.append(np.clip(np.round((w-O)/c["scale"]),-32767,32767)); src.append(i)
    if ad: P=np.concatenate([P,np.array(ad,np.int16)])
    NEW[f+":"+str(c["pos"])]=(P.astype(np.int16),None if col is None else np.concatenate([col,col[src]]) if src else col,None if nrm is None else np.concatenate([nrm,nrm[src]]) if src else nrm)
rep["元から消す"]=len(allq); rep["切り残しで足す"]=sum(len(v[0]) for v in NEW.values())-sum(CH[ci][1]["count"]//3 for ci in per)
RM={}
for f,L in by.items():
    if not any(f+":"+str(c["pos"]) in NEW for c in L): continue
    o_=B[f]; b=bytearray()
    for c in L:
        k=f+":"+str(c["pos"]); nw=NEW.get(k) if c["layer"]=="road" else None; at={}
        for a in [a for a in("pos","col","nrm","uvi","uv") if a in c]:
            d=bytes(o_[c[a]:c[a]+c["count"]*W[a]]) if nw is None else dict(pos=nw[0],col=nw[1],nrm=nw[2])[a].tobytes()
            while len(b)%4: b.append(0)
            at[a]=len(b); b+=d
        if nw is not None: c["count"]=len(nw[0])*3
        RM[k]=f+":"+str(at["pos"]); c.update(at)
    zz=base64.b64encode(zlib.compress(bytes(b),9)); open(ND+"/"+FL[f]["file"],"wb").write(zz); FL[f]=dict(FL[f],raw=len(b),size=len(zz))
cl["chunks"]={RM.get(k,k):v for k,v in cl["chunks"].items()}; br["xcut"]={RM.get(k,k):v for k,v in br.get("xcut",{}).items()}
D=lambda p,j: json.dump(j,open(p,"w"),ensure_ascii=False,separators=(",",":"))
D(ND+"/scene.json",s); D(ND+"/clear.json",cl); D(ND+"/bridges.json",br); rfpack.save(ND,J)
if len(sys.argv)>5 and sys.argv[5]=="sweep":
    import pave; PL=pave.load(ND); rep["ふさぐ升"]=pave.add(PL,r["pvc"],r["pvf"],r["pvp"]); pave.save(ND,PL); print(json.dumps(rep,ensure_ascii=False)); sys.exit()
# ---- なめらかな面（road_dem.bin の 1m の層）: 今ある層の近い節は F に、R の節は新しい層にも入れる
Nx=np.concatenate([C_+a for a in((0,0),(1,0),(1,1),(0,1))]); Ny=Fq.T.reshape(-1); Nc=np.tile(r["cid"],4); hn=(Nx[:,0]+20000).astype(np.int64)*10**8+(Nx[:,1]+20000).astype(np.int64)*2000+np.round(Ny*2).astype(np.int64)+100; o=np.lexsort((Ny,Nx[:,1],Nx[:,0])); nw=np.r_[True,(np.diff(Nx[o],axis=0)!=0).any(1)|(np.diff(Ny[o])>.5)]; g=np.cumsum(nw)-1; U=Nx[o][nw]; Uy=np.bincount(g,Ny[o])/np.bincount(g); Uc=Nc[o][nw]
b=zlib.decompress(open(ND+"/road_dem.bin","rb").read()); n0=int(np.frombuffer(b[:4],"<i4")[0]); o=4; keep=[]; one=defaultdict(list)
for l in range(n0):
    h=np.frombuffer(b[o:o+20],"<i4"); n=int(h[2])*int(h[3]); e=o+20+2*n+(n+7)//8
    if h[4]!=1: keep.append(b[o:e])
    else: H=np.cumsum(np.frombuffer(b[o+20:o+20+2*n],"<i2").reshape(65,65).astype(int),1); Vv=np.unpackbits(np.frombuffer(b[o+20+2*n:e],np.uint8))[:n].reshape(65,65).astype(bool); one[int(h[0]),int(h[1])].append([H.copy(),Vv.copy()])
    o=e
bt=defaultdict(list)
for i,(x,zz) in enumerate(U.tolist()):
    tx=[x//64*64]+([x//64*64-64] if x%64==0 else []); tz=[zz//64*64]+([zz//64*64-64] if zz%64==0 else [])
    for a in tx:
        for c in tz: bt[a,c].append(i)
n1=n2=0
for (a,c),I in bt.items():
    I=np.array(I); X_=U[I,0]-a; Z_=U[I,1]-c; Yc=np.round(Uy[I]*100).astype(int)
    for H,Vv in one[a,c]: q=Vv[Z_,X_]&(np.abs(H[Z_,X_]-Yc)<120); H[Z_[q],X_[q]]=Yc[q]; n1+=int(q.sum())
    # かたまり・段ごとに新しい層
    lay=[]
    for k in np.argsort(Uc[I],kind="stable"):
        for H,Vv,cs in lay:
            if not Vv[Z_[k],X_[k]] and all(abs(H[max(0,Z_[k]-1):Z_[k]+2,max(0,X_[k]-1):X_[k]+2][Vv[max(0,Z_[k]-1):Z_[k]+2,max(0,X_[k]-1):X_[k]+2]]-Yc[k])<90): H[Z_[k],X_[k]]=Yc[k]; Vv[Z_[k],X_[k]]=1; break
        else: H=np.zeros((65,65),int); Vv=np.zeros((65,65),bool); H[Z_[k],X_[k]]=Yc[k]; Vv[Z_[k],X_[k]]=1; lay.append((H,Vv,0))
    one[a,c]+=[[H,Vv] for H,Vv,_ in lay]; n2+=len(lay)
out=[]
for (a,c),L_ in one.items():
    for H,Vv in L_:
        F=H.copy()
        for q in range(65):
            w=np.nonzero(Vv[q])[0]
            if len(w): f=np.maximum.accumulate(np.where(Vv[q],np.arange(65),-1)); f[f<0]=w[0]; F[q]=F[q][f]
            else: F[q]=0
        out.append(np.array([a,c,65,65,1],"<i4").tobytes()+np.diff(F,axis=1,prepend=0).astype("<i2").tobytes()+np.packbits(Vv.ravel()).tobytes())
c_=zlib.compress(np.array([len(keep)+len(out)],"<i4").tobytes()+b"".join(keep)+b"".join(out),9); open(ND+"/road_dem.bin","wb").write(c_); rep["面 直した節"]=n1; rep["面 足した層"]=n2; rep["面 MB"]=round(len(c_)/1e6,2)
# ---- 車線の高さ
T=json.load(open(ND+"/traffic.json")); L=ln.load(ND); mv=0; A=[]
for l in L["lanes"]+L["conns"]:
    p=l["p"].copy()
    if not l.get("na") or True:
        f=field(p); q=np.isfinite(f); mv+=int((np.abs(f[q]-p[q,1])>.005).sum()); p[q,1]=f[q]
    A.append(p)
# 高さの折れが前より急になった線と、つなぎ目が食い違った線は、元の高さへ戻す
EE=L["lanes"]+L["conns"]; nl=len(L["lanes"]); chg=np.array([np.abs(p[:,1]-l["p"][:,1]).max()>.02 for l,p in zip(EE,A)]); bk=0
def kink(p): h=np.abs(np.diff(p[:,1])); return h/np.maximum(np.hypot(np.diff(p[:,0]),np.diff(p[:,2])),.25),h
for i in np.nonzero(chg)[0]:
    if len(A[i])<2: continue
    (ga,_),(gb,hb)=kink(EE[i]["p"]),kink(A[i])
    if ((gb>.2)&(gb>ga+.08)&(hb>.1)).any(): A[i]=EE[i]["p"].copy(); chg[i]=False; bk+=1
for _ in range(6):
    n_=0
    for c,x in enumerate(L["conns"]):
        for o,(e,k0,k1) in ((x["a"],(nl+c,-1,0)),(x["b"],(nl+c,0,-1))):
            d1=abs(A[o][k0,1]-A[e][k1,1]); d0=abs(EE[o]["p"][k0,1]-EE[e]["p"][k1,1])
            if d1>d0+.06:
                for i in(o,e):
                    if chg[i]: A[i]=EE[i]["p"].copy(); chg[i]=False; n_+=1
    bk+=n_
    if not n_: break
rep["元の高さへ戻した線"]=bk; A=[np.round(p*100).astype(np.int64) for p in A]
N=T["pts"]["n"]; X=np.zeros((N,3),np.int64)
for l,p in zip(T["lanes"]+T["conns"],A): X[l["o"]:l["o"]+l["m"]]=np.diff(p,axis=0,prepend=np.zeros((1,3),np.int64))
v=X.astype(np.int32).T.view(np.uint32) if False else np.ascontiguousarray(X.T.astype(np.int32)).view(np.uint32); raw=np.stack([np.stack([(v[c]>>(8*k)&255).astype(np.uint8) for k in range(4)]) for c in range(3)])
old=zlib.decompress(base64.b64decode(open(ND+"/traffic_pts.txt").read())); assert len(old)==raw.size; open(ND+"/traffic_pts.txt","w").write(base64.b64encode(zlib.compress(raw.tobytes(),9)).decode()); rep["車線の点"]=mv
# ---- 走行格子
from drv import Drv
g=Drv(RD,ND); q=g.q; nx=q["nx"]; c=np.unique(np.concatenate([(np.floor((C_[:,1]+b-q["z0"])/2).astype(int)+d)*nx+np.floor((C_[:,0]+a-q["x0"])/2).astype(int)+e for a in(0,.99) for b in(0,.99) for d in(-1,0,1) for e in(-1,0,1)])); X=q["x0"]+(c%nx+.5)*2; Z=q["z0"]+(c//nx+.5)*2; H=g.H.reshape(-1); U=g.U.reshape(-1)
LC=json.load(open(ND+"/lanecut.json")); dec=lambda l: dict(zip(np.cumsum(l[0::2]).tolist(),l[1::2])); dh=dec(LC["dh"]); uh=dec(LC["uh"]); n1=n2=0
for arr,dd,nm in((H,dh,0),(U,uh,1)):
    y=arr[c]; q_=np.isfinite(y); f=np.full(len(c),np.nan); f[q_]=field(np.c_[X[q_],y[q_],Z[q_]],2.2 if nm==0 else 1.2,1.1); ok=np.isfinite(f)&(np.abs(f-y)>.008)
    for k,d in zip(c[ok].tolist(),(f-y)[ok]): dd[k]=dd.get(k,0)+int(round(d*100)); n1+=nm==0; n2+=nm==1
enc=lambda d:[int(t) for a,b in zip(np.r_[0,sorted(d)[:-1]],sorted(d)) for t in(b-a,d[b])]
LC["dh"]=enc(dh); LC["uh"]=enc(uh); D(ND+"/lanecut.json",LC); rep["走行格子 下"]=n1; rep["走行格子 上"]=n2
# ---- 白線
A=marksio.load(ND); P=A.reshape(-1,3).astype(float); f=field(P,1.5); q=np.isfinite(f); P[q,1]=f[q]+.01; marksio.save(ND,P.reshape(-1,3,3)); rep["白線の点"]=int(q.sum())
print(json.dumps(rep,ensure_ascii=False))
