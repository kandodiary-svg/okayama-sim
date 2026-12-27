"""きつい曲がりの引き直し（切りつめと円弧で足りない所）。車体が路面に収まり、ほかの車線に近づかない範囲で、外へふくらんでから曲がる線を数値で探す: python3 wide2.py DATA OUT part n"""
import sys; A_=sys.argv; D_,O_,PT,NP=A_[1],A_[2],int(A_[3]),int(A_[4]); sys.argv=["x",D_,"/dev/null"]
exec(open("/home/claude/tl/rn/wide.py").read().split("for i,r0 in todo:")[0]); import pickle,time
H=112  # 28m 四方の升の半分
def edt(bad):
    n=bad.shape[0]; g=np.where(bad,0.,1e4); r=np.arange(n); K=((r[:,None]-r[None])**2).astype(np.float32); a=np.min(g[:,:,None].astype(np.float32).transpose(1,0,2)[:,:,0][:,None,:]+K[None],axis=2).T; return np.sqrt(np.min(a[:,None,:]+K[None],axis=2))*.25
def sdf(cx,cz):
    i0,j0=int((cx+4048)/.25)-H,int((cz+4692)/.25)-H; M=np.array(MASK.reshape(NZ,NX)[j0:j0+2*H,i0:i0+2*H]); g=((M&2)>0)&((M&5)==0); b=edt(g); g=~(edt(b>=.45)<.45) if (b>=.45).any() else g|True; s=edt(~g)-edt(g); return s,i0,j0
def samp_(S,i0,j0,x):
    u=np.clip((x[:,0]+4048)/.25-i0-.5,0,2*H-2.01); v=np.clip((x[:,1]+4692)/.25-j0-.5,0,2*H-2.01); i=u.astype(int); j=v.astype(int); f=u-i; g=v-j; a,b,c,d=S[j,i],S[j,i+1],S[j+1,i],S[j+1,i+1]
    return a*(1-f)*(1-g)+b*f*(1-g)+c*(1-f)*g+d*f*g,np.stack([(b-a)*(1-g)+(d-c)*g,(c-a)*(1-f)+(d-b)*f],1)*4
def near(x,ex):
    c=x.mean(0); R=[]
    for u in range(-5,6):
        for v in range(-5,6): R+=[r[1:3] for r in cell.get((int(c[0]//6)+u,int(c[1]//6)+v),()) if r[0] not in ex]
    return np.array(R).reshape(-1,2)
def rsm(x,st=.6):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(x,axis=0).T))]; n=max(8,int(round(d[-1]/st))+1); q=np.linspace(0,d[-1],n); return np.stack([np.interp(q,d,x[:,0]),np.interp(q,d,x[:,1])],1),d[-1]/(n-1)
def solve(W,Dw,lo,hi,Rw,ex,it=500):
    P=cut(W,lo,hi); x,h=rsm(P[:,[0,2]]); S,i0,j0=sdf(*x[len(x)//2]); N=near(x,ex)
    d0=np.full(len(x),9.)
    x0=x.copy(); t0=(x[1]-x[0])/h; t1=(x[-1]-x[-2])/h
    for k in range(it):
        if k%8==0 and k: x,h=rsm(x)
        n=len(x); u=np.gradient(x,axis=0); u/=np.hypot(*u.T)[:,None]+1e-9; m=np.zeros_like(x)
        # 曲がりの上限
        dd=np.zeros_like(x); dd[1:-1]=x[2:]-2*x[1:-1]+x[:-2]; a=np.hypot(*dd.T); lim=h*h/Rw; e=np.maximum(0,a-lim); v=dd/(a[:,None]+1e-9)*e[:,None]*.2; m+=v; m[:-1]-=v[1:]*.5; m[1:]-=v[:-1]*.5
        d4=np.zeros_like(x); d4[1:-1]=dd[2:]-2*dd[1:-1]+dd[:-2]; m-=d4*.05; m+=dd*.02
        # 路面
        for f,s in((0,1.0),(0,-1.0),(2.1,.85),(2.1,-.85),(-1.6,.85),(-1.6,-.85)):
            z=x+u*f+np.stack([u[:,1],-u[:,0]],1)*s; q,g=samp_(S,i0,j0,z); pen=np.clip(.12-q,0,.5); g/=np.hypot(*g.T)[:,None]+1e-6; m+=g*(pen*.35)[:,None]
        if len(N):
            w=x[:,None]-N[None]; r=np.hypot(w[...,0],w[...,1]); j=r.argmin(1); r=r[np.arange(n),j]; w=w[np.arange(n),j]/(r[:,None]+1e-6); m+=w*(np.clip(2.1-r,0,.6)*.25)[:,None]
        m[:2]=0; m[-2:]=0; c=np.hypot(*m.T); m*=np.minimum(1,.25/(c+1e-9))[:,None]; x=x+m
        x[1]=x[0]+t0*h; x[-2]=x[-1]-t1*h
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(x,axis=0).T))]; y=np.interp(d/d[-1],al(P)/al(P)[-1],P[:,1]); return np.stack([x[:,0],y,x[:,1]],1)
def ends(a,k):   # 切ってよい長さ
    l=L[a]; n=LD[a][-1]
    if k: return max(0,min(10.,n-l["sig"]["s"]-.3 if l.get("sig") else 10.,n-2))
    return max(0,min(10.,l["sig"]["s"]-5 if l.get("sig") else 10.,n-2))
if __name__=="__main__":
    r1,fail=pickle.load(open("/tmp/w/res.pkl","rb")); L0=lambda c:4.5 if big(c) else 3.0
    J_=[i for i,_ in fail]+[i for i in r1 if r1[i][5]<L0(C[i])]; J_=J_[PT::NP]; out={}; t=time.time()
    for i in J_:
        c=C[i]; a,b=c["a"],c["b"]; pa,pb=L[a]["p"],L[b]["p"]; W=np.vstack([pa,c["p"][1:],pb[1:]]); Dw=al(W); s0=LD[a][-1]; s1=s0+al(c["p"])[-1]; r0=crv(c["p"]); ma,mb=ends(a,1),ends(b,0); bst=None
        for f in(.35,1.):
            ta,tb=ma*f,mb*f; lo,hi=s0-ta,s1+tb
            if hi-lo<4: continue
            w0=cut(W,max(0,lo-3),min(Dw[-1],hi+3)); o0=offs(w0,.85); k0=clash(w0,(a,b)); q=solve(W,Dw,lo,hi,5.4 if big(c) else 4.4,(a,b)); w1=np.vstack([cut(W,max(0,lo-3),lo)[:-1],q,cut(W,hi,min(Dw[-1],hi+3))[1:]]) if lo>.1 and hi<Dw[-1]-.1 else q
            r=crv(w1); o1=offs(w1,.85); k1=clash(w1,(a,b)); s=(min(r,L0(c)+.3)-2*max(0,o1-o0)-1*max(0,k1-k0))
            if bst is None or s>bst[0]+.02: bst=(s,r,o0,o1,k0,k1,ta,tb,q,r0)
            if r>=L0(c)+.05 and o1<=o0 and k1<=k0: break
        if bst: out[i]=bst
    pickle.dump(out,open(O_,"wb")); g=[i for i,o in out.items() if o[1]>=L0(C[i]) and o[3]<=o[2]+.5 and o[5]<=o[4]+1]; print(len(J_),"直せる",len(g),"半径は届く",sum(o[1]>=L0(C[i]) for i,o in out.items()),round(time.time()-t))
