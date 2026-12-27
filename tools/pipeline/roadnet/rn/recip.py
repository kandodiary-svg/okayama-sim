"""交差点の中で、同じ道どうしを行き来する 2 本の線（a→b と b→a）が交わる所を、お互いの右に相手が見えるように離す: python3 recip.py DATA"""
import sys; A__=sys.argv[:]; sys.argv=["x",A__[1],"/dev/null","0","1"]
exec(open("/home/claude/tl/rn/dub.py").read().split('if __name__=="__main__":')[0].split('"""',2)[2]); sys.path.insert(0,"/home/claude/tl/rn"); from lnio import save
N=defaultdict(list); hd=lambda a,b:(lambda v:v/(np.hypot(*v)+1e-9))(b-a)
for i,c in enumerate(C):
    if not NA(c) and len(c["p"])>3: N[c["node"]].append(i)
def cross(p,q):
    a=p[:-1][:,None]; r=np.diff(p,axis=0)[:,None]; b=q[:-1][None]; s=np.diff(q,axis=0)[None]; d=b-a; cr=r[...,0]*s[...,1]-r[...,1]*s[...,0]; cr=np.where(abs(cr)<1e-9,1e-9,cr); t=(d[...,0]*s[...,1]-d[...,1]*s[...,0])/cr; u=(d[...,0]*r[...,1]-d[...,1]*r[...,0])/cr; return int(((t>=0)&(t<1)&(u>=0)&(u<1)).sum())
def recips(P):
    R=[]
    for J in N.values():
        if len(J)<2 or len(J)>90: continue
        for x,i in enumerate(J):
            for j in J[x+1:]:
                if C[i]["a"]==C[j]["a"] or C[i]["b"]==C[j]["b"]: continue
                p,q=P(i),P(j)
                if np.hypot(*(p[0]-q[-1]))>16 or np.hypot(*(p[-1]-q[0]))>16 or hd(p[0],p[1])@hd(q[-2],q[-1])>-.8 or hd(p[-2],p[-1])@hd(q[0],q[1])>-.8: continue
                m=cross(p,q)
                if m: R.append((i,j,m))
    return R
new={}; G=lambda i:new.get(i,C[i]["p"]); P2=lambda i:G(i)[:,[0,2]]
def rs1(p,st=.5): d=al(p); q=np.linspace(0,d[-1],max(6,int(d[-1]/st)+1)); return np.stack([np.interp(q,d,p[:,k]) for k in range(3)],1)
def rt(x): t=np.gradient(x,axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; return np.stack([-t[:,1],t[:,0]],1)
def solve(i,j,want):
    TT=[(hd(L[C[k]['a']]['p'][-2][[0,2]],L[C[k]['a']]['p'][-1][[0,2]]),hd(L[C[k]['b']]['p'][0][[0,2]],L[C[k]['b']]['p'][1][[0,2]])) for k in(i,j)]
    p,q=rs1(G(i)),rs1(G(j)); X=[p[:,[0,2]].copy(),q[:,[0,2]].copy()]; Y=[p[:,1],q[:,1]]; X0=[x.copy() for x in X]; W=[]
    for x in X: d=np.r_[0,np.cumsum(np.hypot(*np.diff(x,axis=0).T))]; W.append(np.clip(np.minimum(d,d[-1]-d)/3.5,0,1)**1.5)
    for it in range(120):
        mv=[]
        for k in(0,1):
            x,o=X[k],X[1-k]; n=rt(x); D=o[None]-x[:,None]; d=np.hypot(D[...,0],D[...,1]); m=d.argmin(1); r=np.arange(len(x)); s=(D[r,m]*n).sum(1); dm=d[r,m]; sg=np.where(s>=0,dm,-dm)   # 相手は右にいるべき
            e=np.clip(want-sg,0,1.2)*W[k]*(dm<6); mv.append(-n*e[:,None]*.18)
        for k in(0,1):
            x=X[k]+mv[k]; 
            for _ in range(5): x[1:-1]=x[1:-1]*.6+(x[:-2]+x[2:])*.2
            g=~good(*(x-rt(x)*.95).T); x[1:-1]-=0; x+= (rt(x)*(g*.10*(W[k]>0))[:,None])   # 道の外へ出ない
            x[0],x[-1]=X0[k][0],X0[k][-1]; f=(1-W[k])[:,None]; X[k]=x*(1-f*.5)+X0[k]*f*.5; h=TT[k]; Z=X[k]; q=np.hypot(*(Z[1]-Z[0])); q=min(q,.6); Z[1]=Z[0]+h[0]*q; Z[2]=Z[0]+h[0]*2*q; Z[-2]=Z[-1]-h[1]*q; Z[-3]=Z[-1]-h[1]*2*q
    return [np.stack([x[:,0],y,x[:,1]],1) for x,y in zip(X,Y)]
R=recips(P2); B=lambda i,j:big(C[i]) and big(C[j]); print("前",len(R),"大通り",sum(B(i,j) for i,j,_ in R)); st=Counter(); t0=time.time()
RX=float(os.environ.get('RX',0)); OX=float(os.environ.get('OX',.5)); R=[r for r in R if r[2]>=int(os.environ.get('MINX',1))]; WW=json.loads(os.environ.get('WW','[[2.9,2.3],[2.2,1.8]]'))
R.sort(key=lambda r:(-B(r[0],r[1]),-r[2]))
for i,j,m in R:
    if time.time()-t0>float(os.environ.get("TL",420)): st["時間切れ"]+=1; continue
    if not cross(P2(i),P2(j)): st["もう直った"]+=1; continue
    ok=False
    for want in WW[0 if B(i,j) else 1]:
        a,b=solve(i,j,want); lim=lambda k:min(crv(G(k)),3.7 if big(C[k]) else 2.8)-.15-RX
        if cross(a[:,[0,2]],b[:,[0,2]]) or crv(a)<lim(i) or crv(b)<lim(j) or offs(a,.9)>offs(G(i),.9)+OX or offs(b,.9)>offs(G(j),.9)+OX: continue
        ok=True; break
    if ok: new[i],new[j]=a,b; st["直した"]+=1
    else: st["直せない"]+=1
print(dict(st)); R2=recips(P2); print("後",len(R2),"大通り",sum(B(i,j) for i,j,_ in R2),"残り",[(P2(i)[len(P2(i))//2].round().tolist(),i,j) for i,j,_ in R2 if B(i,j)][:40]); save(A__[1],J,{("conns",i):p for i,p in new.items()})
