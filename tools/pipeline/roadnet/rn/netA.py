"""段 A: 車が通る帯に張り出した歩道・島の形を切り取り（切り口に縁石を立てる）、路面の無い所を舗装の帯で埋める。
python3 netA.py OUT  （net9.py の書き出しの後に。書き直す物: geo_road, scene.json, clear.json は変えない, roadfix.json, lanecut.json）"""
from net9 import *
import audit
HW=1.25
def load_file(out,F,f): 
    p=out+"/"+F[f]["file"]; p=p if os.path.exists(p) else D_+"/"+F[f]["file"]; return bytearray(zlib.decompress(base64.b64decode(open(p).read())))
def paths(G): return [(l["p"],l["y"],G.E[l["d"]>>1]["rank"]>=2,l) for l in G.L]+[(c["p"],c["y"],G.E[G.L[c["a"]]["d"]>>1]["rank"]>=2,c) for c in G.Cn]
def runs_(k,ext,n):
    i=np.nonzero(k)[0]
    if len(i)==0: return []
    b=np.nonzero(np.diff(i)>4)[0]; a=np.r_[i[0],i[b+1]]; e=np.r_[i[b],i[-1]]; return [(max(0,x-ext),min(n-1,y+ext)) for x,y in zip(a,e)]
def simp(p,tol=0.06,mx=8):
    """点を間引く（0.5m おきの点の番号）"""
    n=len(p); r=[0]; i=0
    while i<n-1:
        j=min(n-1,i+mx)
        while j>i+1:
            a,b=p[i],p[j]; d=b-a; L=np.hypot(*d)+1e-9; q=p[i+1:j]-a
            if np.abs(q[:,0]*d[1]-q[:,1]*d[0]).max()/L<tol: break
            j-=1
        r.append(j); i=j
    return r
def clip(poly,a,n):   # n·(p−a) >= 0 の側
    out=[]; m=len(poly)
    for i in range(m):
        p,q=poly[i],poly[(i+1)%m]; dp=(p[0]-a[0])*n[0]+(p[2]-a[1])*n[1]; dq=(q[0]-a[0])*n[0]+(q[2]-a[1])*n[1]
        if dp>=0: out.append(p)
        if (dp>0)!=(dq>0) and dp!=dq and (dp>=0)!=(dq>=0): t=dp/(dp-dq); out.append(p+(q-p)*t)
    return out
def area(P):
    s=0.0
    for i in range(1,len(P)-1): a=P[i]-P[0]; b=P[i+1]-P[0]; s+=abs(a[0]*b[2]-a[2]*b[0])/2
    return s
def area3(P):
    s=0.0
    for i in range(1,len(P)-1): s+=float(np.linalg.norm(np.cross(P[i]-P[0],P[i+1]-P[0])))/2
    return s
def newmask(Qc,FL):
    """調べ用の升: 切り取った歩道を車道に、埋めた帯を車道に"""
    import shutil
    f="/home/claude/tl/mask2.u8"; shutil.copyfile("/home/claude/tl/mask.u8",f); M=np.memmap(f,np.uint8,"r+",shape=(audit.NZ,audit.NX))
    def fill(P,cut):
        lo=P.min(0);hi=P.max(0); i0,i1=int((lo[0]+4048)*4),int((hi[0]+4048)*4)+1; j0,j1=int((lo[1]+4692)*4),int((hi[1]+4692)*4)+1
        if i0<0 or j0<0 or i1>=audit.NX or j1>=audit.NZ: return
        x=(np.arange(i0,i1+1)+.5)/4-4048; z=(np.arange(j0,j1+1)+.5)/4-4692; X,Z=np.meshgrid(x,z); k=np.ones(X.shape,bool); c=P.mean(0)
        for a in range(4):
            p,q=P[a],P[(a+1)%4]; e=q-p; s_=1 if e[0]*(c[1]-p[1])-e[1]*(c[0]-p[0])>=0 else -1; k&=s_*(e[0]*(Z-p[1])-e[1]*(X-p[0]))>=-0.05*np.hypot(*e)
        W=M[j0:j1+1,i0:i1+1]; W[k]=(W[k]&(0xFA if cut else 0xFF))|2
    for P in Qc: fill(P,True)
    for L in FL.values():
        for r in L:
            p=np.array(r).reshape(-1,3)[:,[0,2]]
            if len(p)<2: continue
            n=left(tang(p))*1.55
            for a in range(len(p)-1): fill(np.array([p[a]+n[a],p[a+1]+n[a+1],p[a+1]-n[a+1],p[a]-n[a]]),False)
    M.flush(); log("mask2")
def holes(G):
    """交差点の中に残る、路面と路面にはさまれたすき間（上下線の間の穴など）を 3.2m 幅の帯で埋める"""
    f="/home/claude/tl/mask2.u8"; M=np.memmap(f,np.uint8,"r+",shape=(audit.NZ,audit.NX)); by=defaultdict(list); FL=defaultdict(list); n=0; ar=0.0
    for c in G.Cn:
        if "din" in c and G.E[c["din"]>>1]["rank"]>=2: by[c["node"]].append(c)
    H=.5
    for K,L in by.items():
        if len({c["din"]>>1 for c in L}|{c["dout"]>>1 for c in L})<3: continue
        P=np.concatenate([c["p"] for c in L]); Y=np.concatenate([c["y"] for c in L])
        if Y.max()-Y.min()>3.0: continue
        lo=P.min(0)-1; hi=P.max(0)+1
        if (hi-lo).max()>130 or (hi-lo).min()<6: continue
        nx,nz=((hi-lo)/H).astype(int)+1; X,Z=np.meshgrid(lo[0]+(np.arange(nx)+.5)*H,lo[1]+(np.arange(nz)+.5)*H); ix=((X+4048)*4).astype(int); iz=((Z+4692)*4).astype(int)
        if ix.min()<0 or iz.min()<0 or ix.max()>=audit.NX or iz.max()>=audit.NZ: continue
        B=np.asarray(M[iz,ix]); rd=(B&2)>0; em=B==0
        ti,tj=((X+4048)/.5).astype(int),((Z+4692)/.5).astype(int); tb=tj.astype(np.int64)*(audit.NX//2)+ti; em&=((audit.TR[tb>>3]>>(tb&7))&1)==0   # 線路の敷石の所は触らない
        if not em.any(): continue
        # 凸包の中
        q=P[np.lexsort((P[:,1],P[:,0]))]; cr=lambda o,a,b:(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); hl=[]
        for S in(q,q[::-1]):
            h=[]
            for p in S:
                while len(h)>1 and cr(h[-2],h[-1],p)<=0: h.pop()
                h.append(p)
            hl+=h[:-1]
        ins=np.ones(X.shape,bool)
        for a,b in zip(hl,hl[1:]+hl[:1]): ins&=((b[0]-a[0])*(Z-a[1])-(b[1]-a[1])*(X-a[0]))>=-.3*np.hypot(*(b-a))
        bt=np.zeros(X.shape,bool); R_=9   # 4.5m
        pad=np.pad(rd,R_)
        for du,dv in((1,0),(0,1),(1,1),(1,-1)):
            s1=np.zeros(X.shape,bool); s2=np.zeros(X.shape,bool)
            for t in range(1,(R_ if du*dv==0 else 6)+1): s1|=pad[R_+dv*t:R_+dv*t+X.shape[0],R_+du*t:R_+du*t+X.shape[1]]; s2|=pad[R_-dv*t:R_-dv*t+X.shape[0],R_-du*t:R_-du*t+X.shape[1]]
            bt|=s1&s2
        h=em&ins&bt
        # かたまりごと
        lab=np.zeros(X.shape,int); k=0
        for v0,u0 in zip(*np.nonzero(h)):
            if lab[v0,u0]: continue
            k+=1; st=[(v0,u0)]; lab[v0,u0]=k; C_=[]
            while st:
                v,u=st.pop(); C_.append((v,u))
                for a,b in((v+1,u),(v-1,u),(v,u+1),(v,u-1)):
                    if 0<=a<X.shape[0] and 0<=b<X.shape[1] and h[a,b] and not lab[a,b]: lab[a,b]=k; st.append((a,b))
            if len(C_)*H*H<1.5: continue
            C_=np.array(C_); W=np.stack([X[C_[:,0],C_[:,1]],Z[C_[:,0],C_[:,1]]],1); m=W.mean(0); u_,s_,vt=np.linalg.svd(W-m,full_matrices=False) if len(W)>3 else (0,0,np.eye(2)); e=vt[0]; f_=np.array([-e[1],e[0]]); a=(W-m)@e; b=(W-m)@f_; n+=1; ar+=len(C_)*H*H
            rows=max(1,int(np.ceil((b.max()-b.min()+.5)/2.9)))
            for r in range(rows):
                bc=(b.min()+b.max())/2+(r-(rows-1)/2)*2.9; g=np.sort(a[np.abs(b-bc)<=1.7])
                if not len(g): continue
                for w in np.split(g,np.nonzero(np.diff(g)>2.0)[0]+1):
                    t0,t1=w[0]-.6,w[-1]+.6; nn=max(2,int((t1-t0)/6)+2); pts=m+e*np.linspace(t0,t1,nn)[:,None]+f_*bc; y=[float(Y[np.argmin(np.hypot(*(P-p).T))]) for p in pts]; o=[]
                    for p,yy in zip(pts,y): o+=[round(float(p[0]),1),round(yy-.02,2),round(float(p[1]),1)]
                    FL[f"road@{int(m[0]//800)}_{int(m[1]//800)}"].append(o)
            M[iz[C_[:,0],C_[:,1]],ix[C_[:,0],C_[:,1]]]|=2
            for dx in(0,1):
                for dz in(0,1): M[np.minimum(iz[C_[:,0],C_[:,1]]+dz,audit.NZ-1),np.minimum(ix[C_[:,0],C_[:,1]]+dx,audit.NX-1)]|=2
    M.flush(); log("holes",n,"m2",round(ar),"strips",sum(map(len,FL.values()))); return FL
def main(out):
    G=pickle.load(open("/home/claude/tl/g9.pkl","rb")); sc=json.load(open(out+"/scene.json")); F=sc["files"]; CH=sc["chunks"]; Q=[]; FL=defaultdict(list); km=0.0; seen=set()
    PT=[]; own=[]
    all_=paths(G)
    for i,(p,y,big,o) in enumerate(all_):
        if len(p)<2: continue
        s=arc(p)
        if s[-1]<0.6: continue
        q,t=resample(p,0.5); PT.append((q,np.interp(t,s,y),left(tang(q)))); own.append(i)
    X=np.concatenate([a for a,_,_ in PT]); N=np.concatenate([c for _,_,c in PT]); W=[-1.2,-.9,-.45,0,.45,.9,1.2]
    B=np.stack([audit.bits(X[:,0]+N[:,0]*w,X[:,1]+N[:,1]*w) for w in W],1); pv=((B&5)>0).any(1); bg=np.concatenate([np.full(len(q),all_[i][2]) for (q,_,_),i in zip(PT,own)]); ms=((B[:,1:6]&7)==0).any(1); a=0
    # 欠け: 同じ所を二重に埋めない（1m 升）
    for q,y,n in PT:
        m=len(q); k=slice(a,a+m); a+=m
        for i0,i1 in runs_(pv[k],1,m):
            z=simp(q[i0:i1+1]); 
            for u,v in zip(z,z[1:]): Q.append((q[i0+u],q[i0+v],n[i0+u],n[i0+v],(y[i0+u]+y[i0+v])/2))
        for i0,i1 in runs_(ms[k],2,m):
            if i1-i0<9: continue                                       # 2.5m に満たない欠けは、車体が隠すので足さない
            c={(int(x//1.0),int(zz//1.0)) for x,zz in q[i0:i1+1]}
            if len(c-seen)<0.35*len(c): continue
            seen|=c; z=simp(q[i0:i1+1],0.15,40); r=[]
            for u in z: r+=[round(float(q[i0+u][0]),1),round(float(y[i0+u]),2),round(float(q[i0+u][1]),1)]
            km+=(i1-i0)*.5/1000; mid=q[(i0+i1)//2]; FL[f"road@{int(mid[0]//800)}_{int(mid[1]//800)}"].append(r)
    log("cut quads",len(Q),"fill km",round(km,1),"runs",sum(map(len,FL.values())))
    # 四角 → 半平面 4 つ
    quads=[]; cell=defaultdict(list)
    for p,q,n0,n1,y in Q:
        P=[p+n0*HW,q+n1*HW,q-n1*HW,p-n0*HW]; c=sum(P)/4; pl=[]
        for i in range(4):
            a,b=P[i],P[(i+1)%4]; e=b-a; L=np.hypot(*e)
            if L<1e-6: continue
            m=np.array([-e[1],e[0]])/L; m=m if (c-a)@m>0 else -m; pl.append((a,m,i in(0,2)))
        i=len(quads); quads.append((np.array(P),pl,y,c)); lo=np.min(P,0); hi=np.max(P,0)
        for u in range(int(lo[0]//8),int(hi[0]//8)+1):
            for v in range(int(lo[1]//8),int(hi[1]//8)+1): cell[(u,v)].append(i)
    def near(lo,hi):
        r=set()
        for u in range(int(lo[0]//8),int(hi[0]//8)+1):
            for v in range(int(lo[1]//8),int(hi[1]//8)+1): r.update(cell.get((u,v),()))
        return r
    if len(quads): qlo=np.array([q[0].min(0) for q in quads]); qhi=np.array([q[0].max(0) for q in quads])
    files={c["file"] for c in CH if c["layer"]=="road" and c["mat"] in("paving","island")}; st=Counter(); new=[]
    for f in sorted(files):
        buf=load_file(out,F,f); ch=False; add=[]
        for c in [c for c in CH if c["file"]==f and c["layer"]=="road" and c["mat"] in("paving","island","color")]:
            w=np.frombuffer(bytes(buf),np.int16,c["count"]*3,c["pos"]).reshape(-1,3); T=(w*c["scale"]+c["origin"]).reshape(-1,3,3); lo=T.min(1)[:,[0,2]]; hi=T.max(1)[:,[0,2]]; pieces=[]; kill=[]
            for t in range(len(T)):
                if hi[t,0]-lo[t,0]+hi[t,1]-lo[t,1]<1e-6: continue
                cand=[i for i in near(lo[t],hi[t]) if (qlo[i]<=hi[t]).all() and (qhi[i]>=lo[t]).all() and abs(quads[i][2]-T[t,:,1].mean())<1.6]
                if not cand: continue
                rem=[list(T[t])]; hit=False
                for i in cand:
                    nx=[]
                    for poly in rem:
                        inn=poly; outs=[]
                        for a,m,sd in quads[i][1]:
                            o=clip(inn,a,-m); 
                            if len(o)>=3: outs.append(o)
                            inn=clip(inn,a,m)
                            if len(inn)<3: break
                        if len(inn)>=3 and area3(inn)>2e-4: hit=True; nx+=[o for o in outs if area3(o)>2e-4]
                        else: nx.append(poly)
                    rem=nx
                if hit: kill.append(t); pieces+=rem; st[c["mat"]]+=1
            if kill:
                ch=True; W_=np.frombuffer(bytes(buf),np.int16,c["count"]*3,c["pos"]).copy()
                for t in kill: W_[9*t+3:9*t+6]=W_[9*t:9*t+3]; W_[9*t+6:9*t+9]=W_[9*t:9*t+3]
                buf[c["pos"]:c["pos"]+len(W_)*2]=W_.tobytes(); tr=[np.array([P[0],P[i],P[i+1]]) for P in pieces for i in range(1,len(P)-1)]
                if tr: add.append((c["mat"],np.array(tr),np.frombuffer(bytes(buf),np.uint8,c["count"]*4,c["col"]).reshape(-1,4).mean(0).round().astype(np.uint8)))
        # 切り口の縁石
        if ch:
            pav=[]
            for m,t,_ in add:
                if m in("paving","island"): pav.append(t)
            pav=np.concatenate(pav) if pav else np.zeros((0,3,3)); cu=[]
            for t in pav:
                for i in range(3):
                    p,q=t[i],t[(i+1)%3]; L=np.hypot(p[0]-q[0],p[2]-q[2])
                    if L<0.05: continue
                    mid=(p+q)/2; o3=t[(i+2)%3]; e=q-p; nn=np.array([-e[2],e[0]])/L
                    if (o3[0]-p[0])*nn[0]+(o3[2]-p[2])*nn[1]>0: nn=-nn   # 切り口の外（車の側）へ
                    # この辺が、どれかの四角の左右の辺の上にあるか・外側がどれかの四角の中か
                    pt=mid[[0,2]]+nn*0.04; on=False
                    for j in near(pt,pt):
                        if abs(quads[j][2]-mid[1])<1.6 and all((pt-a)@m>0 for a,m,_ in quads[j][1]): on=True; break
                    if not on: continue
                    a_,b_=p.copy(),q.copy(); a2=a_-[0,.17,0]; b2=b_-[0,.17,0]; tri=[np.array([a_,b_,b2]),np.array([a_,b2,a2])]; g=np.cross(b_-a_,b2-a_)
                    if g[0]*nn[0]+g[2]*nn[1]<0: tri=[x[[0,2,1]] for x in tri]
                    cu+=tri
            if cu: add.append(("color",np.array(cu),np.array([186,183,176,255],np.uint8))); st["curb"]+=len(cu)
        if not ch: continue
        for mat,T,col in add:
            t=T.reshape(-1,3); org=np.round((t.max(0)+t.min(0))/2,3); sl=float(np.abs(t-org).max()/32760); q=np.round((t-org)/sl).astype(np.int16)
            while len(buf)%4: buf.append(0)
            pos=len(buf); buf+=q.tobytes()
            while len(buf)%4: buf.append(0)
            cp=len(buf); buf+=np.tile(col,len(t)).tobytes(); np_=len(buf); n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
            if mat!="color": n[n[:,1]<0]*=-1
            nb=np.zeros((len(t),4),np.int8); nb[:,:3]=np.repeat(np.round(n*127),3,0); buf+=nb.tobytes(); new.append(dict(layer="road",mat=mat,file=f,count=len(t),origin=[float(x) for x in org],scale=sl,pos=pos,col=cp,nrm=np_)); st["tris "+mat]+=len(T)
        z=base64.b64encode(zlib.compress(bytes(buf),9)); open(out+"/"+F[f]["file"],"wb").write(z); F[f]=dict(F[f],raw=len(buf),size=len(z))
    # 新しいチャンクは同じファイルの路面の並びの後ろへ
    sc["chunks"]=CH+new; json.dump(sc,open(out+"/scene.json","w"),ensure_ascii=False,separators=(",",":")); log("cut",dict(st))
    newmask([q[0] for q in quads],FL)
    for f,L in holes(G).items(): FL[f].extend(L)
    J=json.load(open(D_+"/roadfix.json")); n0=sum(map(len,J["files"].values()))
    for f,L in FL.items(): J["files"].setdefault(f,[]).extend(L)
    J["note"]=J["note"][:200]+" / v337: files に、新しい車線（tools/pipeline/roadnet）の下で路面の無い所の帯を足した"; json.dump(J,open(out+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); log("roadfix strips",n0,"→",sum(map(len,J["files"].values())),os.path.getsize(out+"/roadfix.json"))
    # 走行格子（2m 升）: 切り取った歩道の升を車道に
    dr=sc["drive"]; cs=set()
    for P,pl,y,c in quads:
        lo,hi=P.min(0),P.max(0)
        for i in range(int((lo[0]-dr["x0"])/2)-1,int((hi[0]-dr["x0"])/2)+2):
            for j in range(int((lo[1]-dr["z0"])/2)-1,int((hi[1]-dr["z0"])/2)+2):
                pt=np.array([dr["x0"]+i*2+1,dr["z0"]+j*2+1])
                if all((pt-a)@m>-0.35 for a,m,_ in pl): cs.add(j*dr["nx"]+i)
    cs=sorted(cs); d=[cs[0]]+[b-a for a,b in zip(cs,cs[1:])] if cs else []; json.dump(dict(note="v337: 車が通る帯に張り出していた歩道の升（走行格子の番号の差分）。車道として扱う",d=d),open(out+"/lanecut.json","w"),ensure_ascii=False,separators=(",",":")); log("grid cells",len(cs))
if __name__=="__main__": main(sys.argv[1])
