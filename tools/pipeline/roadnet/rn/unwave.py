"""作り直した曲がり（公開中と違う線）の細かい波を、横に 0.3m までの範囲でならす: python3 unwave.py 公開中のND ND fix（端の点と向きは変えない。きつくしない）"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio
O,D=sys.argv[1:3]; A=ln.load(O); B=ln.load(D); al=lnio.al; MX=float(next((a[3:] for a in sys.argv if a.startswith("mx=")),".3"))
def rs(p,st=.5): s=al(p); n=max(3,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def kap(q):
    u=np.diff(q[:,[0,2]],axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); st=np.hypot(*u.T).mean(); w=4; return np.abs(h[w:]-h[:-w]).max()/(w*st) if len(h)>w else 0
def wig(q): u=np.diff(q[:,[0,2]],axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); return np.degrees(np.abs(np.diff(h)).sum()-abs(h[-1]-h[0]))
new={}; w0=[];w1=[]
for i,(a,b) in enumerate(zip(A["conns"],B["conns"])):
    if b.get("na") or b["k"]=="u" or al(b["p"])[-1]<3 or (a["p"].shape==b["p"].shape and np.allclose(a["p"],b["p"],atol=.02)): continue
    q=rs(b["p"]); n=len(q); 
    if n<7: continue
    k0=kap(q); L=B["lanes"]; big=L[b["a"]]["c"] in "tps" or L[b["b"]]["c"] in "tps"; lim=max(k0*1.005,1/(4.95 if big else 3.25)); w=wig(q)
    # 端の向き: 車線の終わりと始まりの向きの点を外に 2 点ずつ足して、動かさない
    pa,pb=L[b["a"]]["p"],L[b["b"]]["p"]; sa,sb=al(pa),al(pb); f=lambda p,s,t:np.array([np.interp(t,s,p[:,0]),np.interp(t,s,p[:,2])]); st=al(q)[-1]/(n-1); ex0=[f(pa,sa,max(0,sa[-1]-st*j)) for j in(2,1)]; ex1=[f(pb,sb,min(sb[-1],st*j)) for j in(1,2)]
    x0=np.vstack([ex0,q[:,[0,2]],ex1]); m=len(x0); D2=np.zeros((m-2,m)); r=np.arange(m-2); D2[r,r]=1; D2[r,r+1]=-2; D2[r,r+2]=1; D3=np.diff(D2,axis=0); Wt=np.ones(m); Wt[:3]=1e6; Wt[-3:]=1e6; best=None
    for lam in(3000,1000,300,100,30,10,3):
        x=np.linalg.solve(np.diag(Wt)+lam*D3.T@D3,Wt[:,None]*x0); d=np.hypot(*(x-x0).T).max(); z=q.copy(); z[:,[0,2]]=x[2:-2]; z[0]=q[0]; z[-1]=q[-1]
        if d<=MX and kap(z)<=lim and wig(z)<=w+.5: best=z; break
    w0.append(w); w1.append(wig(best) if best is not None else w)
    if best is not None: new["conns",i]=best
print("変わった線",len(w0),"ならした",len(new),"むだな曲がり 10°超 前",int((np.array(w0)>10).sum()),"後",int((np.array(w1)>10).sum()),"25°超",int((np.array(w0)>25).sum()),int((np.array(w1)>25).sum()))
if "fix" in sys.argv: lnio.save(D,json.load(open(D+"/traffic.json")),new)
