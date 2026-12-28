"""板（roadfix.json の kq）のめくれた縁を直す: python3 platefix.py ND SHOWN.npz OUT_ND [fix]
1) 歩道の上に重なる板、路面の上に浮いて、まわりとつながっていない板のかたまりを外す  2) 残った板の、外が 3〜30cm 低い縁に、なだらかに下りる板を足す"""
import numpy as np,subprocess,sys,os,json,re,collections
D,f,o=sys.argv[1:4]; sys.path[:0]=["/tmp/w","/home/claude/tl","/home/claude/tl/rn"]; import surf; P2="/tmp/w/pf/plate2"
z=np.load(f); V=z['v'];M=z['m'];K=z['k']
def load(D):
    J=json.load(open(D+"/roadfix.json"))["kq"]; Q=[];ID=[]
    for t,v in J.items():
        a=np.array(v,float).reshape(-1,12); ix,iz=map(int,re.search(r"@(-?\d+)_(-?\d+)",t).groups()); c=np.array([ix*800+400,0,iz*800+400.]); q=a.reshape(-1,4,3).copy(); q[:,1:]+=q[:,:1]; q*=[.01,.001,.01]; Q.append(q+c); ID+=[(t,k) for k in range(len(a))]
    return np.vstack(Q),ID
def tri(Q): return np.vstack([Q[:,[0,1,2]],Q[:,[0,2,3]]])
def ownmask(Q):
    C0=np.round(V.mean(1).astype(float)*50).astype(int); h=np.array([1,1000003,1000033*77]); cen=np.round(tri(Q).mean(1)*50).astype(int)@h; own=np.zeros(len(V),bool)
    for a in(-1,0,1):
        for b in(-1,0,1):
            for c in(-1,0,1): own|=np.isin((C0+[a,b,c])@h,cen)
    return own&(K==5)&(M==0)
def probe(T,m,S):
    cs=2.;ck=np.unique((np.floor(S[:,0]/cs)*100003+np.floor(S[:,2]/cs)).astype(int));lo=np.floor(T[:,:,[0,2]].min(1)/cs).astype(int);hi=np.floor(T[:,:,[0,2]].max(1)/cs).astype(int);big=(hi-lo).max(1);keep=big>3
    for a in range(4):
        for b in range(4): q=np.minimum(lo+[a,b],hi);keep|=np.isin(q[:,0]*100003+q[:,1],ck)
    T=T[keep].astype(float);m=m[keep].astype('u1'); w=f"/tmp/w/pf/p{os.getpid()}"; open(w+'i','wb').write(T.tobytes()+m.tobytes()+S.astype(float).tobytes()); subprocess.run([P2,str(len(T)),str(len(S)),w+'i',w+'o'],check=True)
    O=np.nan_to_num(np.fromfile(w+'o','f4').reshape(-1,5,2),nan=-9); os.remove(w+'i'); os.remove(w+'o'); return O[...,0],O[...,1]
def edges(Q):
    E=[]; N=[]
    for a,b in((0,1),(1,2),(2,3),(3,0)):
        p,q=Q[:,a],Q[:,b]; v=q-p; n=np.stack([-v[:,2],0*v[:,0],v[:,0]],1); L=np.hypot(n[:,0],n[:,2]); n/=L[:,None]+1e-9; n*=np.sign((n*((p+q)/2-Q.mean(1))).sum(1))[:,None]; N.append(np.c_[n,L]); E.append(np.stack([p*(1-t)+q*t+n*.05 for t in(.17,.5,.83)],1))
    return np.stack(E,1),np.stack(N,1)          # (n,4,3,3),(n,4,4)
def lips(Q,B,bm):
    E,N=edges(Q); S=E.reshape(-1,3)+[0,.035,0]; T=np.vstack([B,tri(Q)]); up,dn=probe(T,np.r_[np.zeros(len(B)),np.zeros(2*len(Q))],S); d=(dn[:,0]+.035).reshape(-1,4,3); up=up[:,0].reshape(-1,4,3)>0; L=N[...,3]
    lip=(d<-.03)&(d>-.3)&~up; return E,N,d,lip,up
rep=lambda n,N,d,lip:print(n,"めくれた縁 m",round(float((N[...,3:]/3*lip).sum())),"8cm 超",round(float((N[...,3:]/3*(lip&(d<-.08))).sum())))
Q,ID=load(D); own=ownmask(Q); ok=~own&(M!=4); B=V[ok].astype(float); bm=M[ok].copy(); bk=K[ok]
E,N,d,lip,up=lips(Q,B,bm); rep("前 板%d"%len(Q),N,d,lip)
g=(np.arange(5)+.5)/5; W=np.array([[(1-a)*(1-b),a*(1-b),a*b,(1-a)*b] for a in g for b in g]); S=np.einsum("wk,qkc->qwc",W,Q); hi,lo=probe(B,np.where((bm==0)&(bk==5),2,bm),S.reshape(-1,3)); hi=hi.reshape(len(Q),-1,5); lo=lo.reshape(len(Q),-1,5)
d1=Q[:,2]-Q[:,0]; d2=Q[:,3]-Q[:,1]; A=.5*np.abs(d1[:,0]*d2[:,2]-d1[:,2]*d2[:,0]); upp=(hi[...,0]>.001)
fr=((lo[...,0]<=-.03)&(lo[...,0]>-.3)&~upp); fs=((lo[...,1]<-.03)&(lo[...,1]>-.3)&~(hi[...,1]>0)&~upp); fw=0*A
print("路面の上に浮く面積",(fr.mean(1)*A).sum().round(1),"歩道の上",(fs.mean(1)*A).sum().round(1))
rm=fs.mean(1)>.2
# つながった板のかたまり
par=np.arange(len(Q))
def fd(i):
    while par[i]!=i: par[i]=par[par[i]]; i=par[i]
    return i
hs=collections.defaultdict(list)
for i,q in enumerate(Q):
    for k in range(4): hs[tuple(np.round(q[k]*[4,2,4]).astype(int))].append(i)
for (a,b,c),v in hs.items():
    for u in v[1:]: par[fd(u)]=fd(v[0])
    for e in((1,0,0),(0,0,1),(1,0,1),(1,0,-1),(0,1,0),(1,1,0),(0,1,1),(1,-1,0),(0,1,-1)):
        w=hs.get((a+e[0],b+e[1],c+e[2]))
        if w and np.abs(Q[w[0]].mean(0)-Q[v[0]].mean(0)).max()<3: par[fd(w[0])]=fd(v[0])
cp=np.array([fd(i) for i in range(len(Q))]); _,cp=np.unique(cp,return_inverse=True)
# 縁が本物の路面と 3cm 以内でつながる長さ（同じかたまりの板どうしは数えない）
Tb=np.zeros(len(B)); up2,dn2=probe(B,Tb,E.reshape(-1,3)+[0,.035,0]); jn=(dn2[:,0]>-.065).reshape(-1,4,3)|(up2[:,0]>0).reshape(-1,4,3)&(up2[:,0]<.3).reshape(-1,4,3)
bc=lambda x:np.bincount(cp,x); L3=N[...,3:]/3; J=bc((L3*jn).sum((1,2))); LP=bc((L3*lip).sum((1,2))); FA=bc(fr.mean(1)*A); AA=bc(A)
isl=(FA/AA>.5)&(J<LP*.35); print("かたまり",len(AA),"うち、つながらずに浮く",isl.sum(),"板",isl[cp].sum(),"面積",A[isl[cp]].sum().round(1),"歩道に乗る板",rm.sum()); rm|=isl[cp]
Q2=Q[~rm]; ID2=[q for q,r in zip(ID,rm) if not r]; E,N,d,lip,up=lips(Q2,B,bm); rep("外した後 板%d"%len(Q2),N,d,lip)
le=lip.sum(2)>=2; le&=N[...,3]>.06; key=lambda p:tuple(np.round(p*50).astype(int)); vn=collections.defaultdict(list)
for i,k in zip(*np.nonzero(le)): vn[key(Q2[i,k])].append(N[i,k,:3]); vn[key(Q2[i,(k+1)%4])].append(N[i,k,:3])
new=[]
for i,k in zip(*np.nonzero(le)):
    h=-np.median(d[i,k][lip[i,k]]); w=float(np.clip(3*h,.12,.6)); p,q=Q2[i,k],Q2[i,(k+1)%4]; r=[]
    for x in(p,q): n=np.mean(vn[key(x)],0); c=n@N[i,k,:3]; n=N[i,k,:3] if c<.3 else n/c/max(1,np.linalg.norm(n/c)/1.6); r.append(x+n*w-[0,h+.012,0])
    new.append([p-[0,.002,0],q-[0,.002,0],r[1],r[0]])
new=np.array(new); 
if len(new):   # 下りた先の高さを、その場の面に合わせる（縁の高さの 3cm 上から下へ、0.6m まで）
    S=new[:,2:].copy(); S[:,0,1]=new[:,1,1]+.03; S[:,1,1]=new[:,0,1]+.03; _,dn=probe(np.vstack([B,tri(Q2)]),np.zeros(len(B)+2*len(Q2)),S.reshape(-1,3)); dn=dn[:,0].reshape(-1,2)
    y=S[:,:,1]+dn-.012; k=dn>-.6; new[:,2:,1]=np.where(k,y,np.where(k[:,::-1],y[:,::-1],new[:,2:,1]))
    fl=np.cross(new[:,1]-new[:,0],new[:,2]-new[:,0])[:,1]; 
sg=np.sign(np.cross(Q[:,1]-Q[:,0],Q[:,2]-Q[:,0])[:,1]); print("元の板の向き",(sg>0).sum(),(sg<0).sum()); s0=1 if (sg>0).sum()>(sg<0).sum() else -1
new[np.sign(fl)!=s0]=new[np.sign(fl)!=s0][:,[1,0,3,2]]; E3,N3,d3,l3,_=lips(np.vstack([Q2,new]),B,bm); print("足した下り板",len(new),"面積",round(float((N[...,3][le]).sum()*.2),1)); rep("後",N3,d3,l3)
if "fix" in sys.argv:
    R=json.load(open(D+"/roadfix.json")); KQ=R["kq"]; dl=collections.defaultdict(set); [dl[t].add(k) for (t,k),r in zip(ID,rm) if r]
    for t,s in dl.items(): v=np.array(KQ[t]).reshape(-1,12); KQ[t]=v[[i for i in range(len(v)) if i not in s]].ravel().tolist()
    pre=re.sub(r"@.*","",next(iter(KQ))); suf=re.sub(r".*@-?\d+_-?\d+","",next(iter(KQ)))
    for q in new:
        c=q.mean(0); ix,iz=int(c[0]//800),int(c[2]//800); t=f"{pre}@{ix}_{iz}{suf}"; q=(q-[ix*800+400,0,iz*800+400])*[100,1000,100]; q=np.round(q).astype(int); q[1:]-=q[0]; KQ.setdefault(t,[]).extend(q.ravel().tolist())
    os.makedirs(o,exist_ok=True); json.dump(R,open(o+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("書いた",sum(len(v) for v in KQ.values())//12)
