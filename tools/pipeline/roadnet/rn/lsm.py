"""大通りの車線に残った折れ・ふらつきを、前後の直進の線もつないでならす: python3 lsm.py DATA 番号,番号… [横に動いてよい m]"""
import sys; A_=sys.argv; D_=A_[1]; IDS=[int(q) for q in A_[2].split(",")]; MX=float(A_[3]) if len(A_)>3 else .9
sys.argv=["x",D_,"/dev/null","0","1"]; exec(open("/home/claude/tl/rn/wide2.py").read().split("if __name__")[0]); sys.path.insert(0,"/home/claude/tl/rn"); from lnio import save
inn=defaultdict(list); out=defaultdict(list)
for j,c in enumerate(C):
    if not NA(c): out[c["a"]].append(j); inn[c["b"]].append(j)
new={}; LP=lambda i:new.get(("lanes",i),L[i]["p"]); CP=lambda j:new.get(("conns",j),C[j]["p"]); sm=lambda t:t*t*(3-2*t)
def lat(p,v):
    d=al(p); q=np.linspace(0,d[-1],max(3,int(d[-1]/2)+1)); x=np.stack([np.interp(q,d,p[:,0]),np.interp(q,d,p[:,2])],1); g=np.gradient(x,axis=0); s=np.diff(np.unwrap(np.arctan2(g[:,1],g[:,0]))); b=0
    for k in range(0,max(1,len(s)-19)): w=s[k:k+20]; a=np.abs(w).sum(); b=max(b,np.degrees(a) if abs(w.sum())<.35*a else 0)
    return (v/3.6)**2*np.abs(s).max()/(q[1]-q[0]),b
for i in IDS:
    ch=[("lanes",i)]
    s=[j for j in out[i] if C[j]["k"]=="s"]; 
    if len(s)==1 and len([1 for j in inn[C[s[0]]["b"]] if C[j]["k"]=="s"])==1: ch+=[("conns",s[0]),("lanes",C[s[0]]["b"])]
    s=[j for j in inn[i] if C[j]["k"]=="s"]
    if len(s)==1 and len([1 for j in out[C[s[0]]["a"]] if C[j]["k"]=="s"])==1: ch=[("lanes",C[s[0]]["a"]),("conns",s[0])]+ch
    P=[LP(q) if g=="lanes" else CP(q) for g,q in ch]; W=np.vstack([P[0]]+[p[1:] for p in P[1:]]); Dw=al(W); J_=np.cumsum([0]+[al(p)[-1] for p in P]); v=max(40,L[i].get("v") or 40); a0=lat(W,v); me=J_[[k for k,(g,q) in enumerate(ch) if (g,q)==("lanes",i)][0]]
    lo,hi=max(0,me-25),min(Dw[-1],me+LD[i][-1]+25); q=W.copy(); ex={x for g,x in ch if g=="lanes"}
    # 長い車線は 60m ずつ
    bst=None
    for Rw in(1e1,1e2,1e3,1e4,1e5,1e6):   # 曲がり具合の変わり方だけをならす（円弧は縮まない）
        w=cut(W,lo,hi); x0,h=rsm(w[:,[0,2]],1.5); n_=len(x0); D3=np.zeros((n_-3,n_)); [D3.__setitem__((slice(None),slice(None)),D3+np.eye(n_-3,n_,k)*z) for k,z in((0,-1),(1,3),(2,-3),(3,1))]; ww=np.ones(n_); ww[[0,1,-1,-2]]=1e8; x=np.linalg.solve(np.diag(ww)+Rw*D3.T@D3,ww[:,None]*x0)
        if np.hypot(*(x-x0).T).max()>MX: break
        d=np.r_[0,np.cumsum(np.hypot(*np.diff(x,axis=0).T))]; y=np.interp(d/d[-1],al(w)/al(w)[-1],w[:,1]); n=np.stack([x[:,0],y,x[:,1]],1); W2=np.vstack([cut(W,0,lo)[:-1] if lo>.1 else np.zeros((0,3)),n,cut(W,hi,Dw[-1])[1:] if hi<Dw[-1]-.1 else np.zeros((0,3))]); a1=lat(W2,v); of=(offs(w,.95),offs(n,.95)); cl=(clash(w,ex),clash(n,ex)); sc=max(0,a1[0]-2.6)*4+max(0,a1[1]-10)+max(0,of[1]-of[0])*3+max(0,cl[1]-cl[0])*3
        if bst is None or sc<bst[0]-.01: bst=(sc,W2,a1,of,cl,float(np.hypot(*(x-x0).T).max()),Rw)
    if bst is None: print(i,'動きが大きい'); continue
    sc,W2,a1,of,cl,dm,Rw=bst; ok=sc<max(0,a0[0]-2.6)*4+max(0,a0[1]-10)-.5
    print(i,L[i]["c"],"横G %.1f→%.1f ふらつき %.0f→%.0f 路外 %.1f→%.1f 近 %d→%d 動き %.2f λ%.0e"%(a0[0],a1[0],a0[1],a1[1],*of,*cl,dm,Rw),"○" if ok else "×")
    if not ok: continue
    # 切り分け: 元のつなぎ目にいちばん近い所
    D2=al(W2); u=np.arange(0,D2[-1],.1); X=np.stack([np.interp(u,D2,W2[:,0]),np.interp(u,D2,W2[:,2])],1); cu=[0]
    for jn in J_[1:-1]: z=at(W,Dw,jn)[[0,2]]; k=np.hypot(*(X-z).T); k[u<=cu[-1]+.3]=9e9; cu.append(float(u[k.argmin()]))
    cu.append(D2[-1])
    for (g,x),a,b in zip(ch,cu,cu[1:]):
        n=cut(W2,a,b)
        if g=="lanes":
            old=LP(x)
            for j,c in enumerate(C):
                for e,m,s in((c["a"],-1,0),(c["b"],0,-1)):
                    if e!=x or ("conns",j) in ch: continue
                    dd=n[m]-old[m]
                    if np.hypot(dd[0],dd[2])<.02: continue
                    q=CP(j).copy(); d=al(q); f=(1-d/d[-1]) if s==0 else d/d[-1]; new[("conns",j)]=q+dd[None]*sm(f)[:,None]
            s=J["lanes"][x].get("sig")
            if s: s["s"]=round(min(s["s"]*(b-a)/al(old)[-1],b-a-.3),2)
        new[(g,x)]=n
save(D_,J,new); print("書いた",len(new))
