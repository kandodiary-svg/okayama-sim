"""きつい曲がりの引き直し: 決めた半径の円弧 2 つと直線（外へふくらむ、行き過ぎて戻る）で、路面に収まる線を探す: python3 dub.py DATA OUT part n"""
import sys; A_=sys.argv; D_,O_,PT,NP=A_[1],A_[2],int(A_[3]),int(A_[4]); sys.argv=["x",D_,"/dev/null"]
exec(open("/home/claude/tl/rn/wide2.py").read().split("if __name__")[0].split("import sys; A_=sys.argv")[1].split("\n",1)[1])
def arc(p,t,s,R,f):  # p から向き t、s=+1 左（数学の向き）へ f ラジアン
    n=max(2,int(R*f/.6)+1); a=np.linspace(0,f,n); return np.stack([p[0]+s*R*(np.sin(t+s*a)-np.sin(t)),p[1]-s*R*(np.cos(t+s*a)-np.cos(t))],1),t+s*f
def csc(P,t0,Q,t1,R):
    o=[]
    for s1 in(1,-1):
        c1=P+s1*R*np.array([-np.sin(t0),np.cos(t0)])
        for s2 in(1,-1):
            c2=Q+s2*R*np.array([-np.sin(t1),np.cos(t1)]); v=c2-c1; D=np.hypot(*v); 
            if D<1e-6: continue
            b=np.arctan2(v[1],v[0])
            if s1==s2: t=b
            else:
                if D<2*R: continue
                t=b+s1*np.arcsin(2*R/D)
            f1=(s1*(t-t0))%(2*np.pi); f2=(s2*(t1-t))%(2*np.pi); f1=0 if f1>2*np.pi-.02 else f1; f2=0 if f2>2*np.pi-.02 else f2
            if f1>3.6 or f2>3.6 or f1+f2>4.4: continue
            a,_=arc(P,t0,s1,R,f1); S=a[-1]; b2,_=arc(Q,t1+np.pi,-s2,R,f2); b2=b2[::-1]; q=np.vstack([a,b2]); d=np.hypot(*np.diff(q,axis=0).T); q=q[np.r_[True,d>.04]]; o.append((np.hypot(*np.diff(q,axis=0).T).sum(),q))
    return sorted(o,key=lambda z:z[0])
def hside(p,d,s,k):
    a,b=(max(0,s-.8),s) if k<0 else (s,min(d[-1],s+.8))
    if b-a<.2: a,b=(0,.8) if k<0 else (d[-1]-.8,d[-1])
    v=(at(p,d,b)-at(p,d,a))[[0,2]]; return v/(np.hypot(*v)+1e-9)
def kink(W,Dw,lo,hi):
    q=np.arange(max(0,lo-2),min(Dw[-1],hi+2),1.); x=np.stack([np.interp(q,Dw,W[:,0]),np.interp(q,Dw,W[:,2])],1); u=np.diff(x,axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); c=np.r_[0,np.abs(np.diff(h)),0]; w=c.copy(); w[1:-1]=(c[:-2]+c[1:-1]+c[2:])/3; k=int(w.argmax()); return q[k],1/max(w[k],1e-4)
def fix(W,Dw,s0,s1,ma,mb,ex,Rs,lim,sb=0):
    """W の [s0-ma, s1+mb] の中のきつい所を順に引き直す → (悪さ, W, 手前を切る, 先を切る)"""
    ta=tb=0.; tot=0.; back=0.
    for it in range(5):
        k,r=kink(W,Dw,s0-ta,s1+tb)
        if r>=lim: break
        A0=max(s0-ma-sb,k-13,0); B0=min(s1+mb,k+13,Dw[-1]); los=np.arange(max(A0,k-13),min(k-.4,B0),.8); his=np.arange(max(k+.4,A0),B0+.01,.8); los=np.r_[A0,los[1:]] if len(los) else np.array([A0]); his=np.r_[his,B0]
        w0=cut(W,max(0,A0-3),min(Dw[-1],B0+3)); o0=offs(w0,.9); k0=clash(w0,ex); bst=None
        for R in Rs:
            for lo in los[::-1]:
                A=at(W,Dw,lo)[[0,2]]; h=hside(W,Dw,lo,-1); ca=max(0,s0-ta-lo)+(4 if lo<s0-ma-.01 else 0)
                for hi in his:
                    B=at(W,Dw,hi)[[0,2]]; g=hside(W,Dw,hi,1); cb=max(0,hi-s1-tb); base=ca+cb+.05*(hi-lo)
                    if bst and bst[0]==0 and base>=bst[1]: continue
                    for ln_,q in csc(A,np.arctan2(h[1],h[0]),B,np.arctan2(g[1],g[0]),R)[:3]:
                        if ln_>hi-lo+7: break
                        cost=base+max(0,ln_-(hi-lo))*1.5
                        if bst and bst[0]==0 and cost>=bst[1]: continue
                        d=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; ya,yb=at(W,Dw,lo)[1],at(W,Dw,hi)[1]; q3=np.stack([q[:,0],ya+(yb-ya)*d/d[-1],q[:,1]],1); z0,z1=max(0,A0-3),min(Dw[-1],B0+3)
                        w1=np.vstack([cut(W,z0,lo)[:-1],q3]) if lo>z0+.2 else q3; w1=np.vstack([w1[:-1],cut(W,hi,z1)]) if hi<z1-.2 else w1
                        bad=max(0,offs(w1,.9)-o0)
                        if bst and bad>bst[0]: continue
                        bad+=max(0,clash(w1,ex)-k0)
                        if bst is None or bad<bst[0] or bad==bst[0] and cost<bst[1]: bst=(bad,cost,lo,hi,q3)
            if bst and bst[0]==0: break
        if bst is None: return max(tot,.01),W,Dw,ta,tb,r
        bad,_,lo,hi,q3=bst; tot+=bad; P0=at(W,Dw,s0)  # 前後をつなぎ直す
        W2=np.vstack([cut(W,0,lo)[:-1] if lo>.1 else np.zeros((0,3)),q3,cut(W,hi,Dw[-1])[1:] if hi<Dw[-1]-.1 else np.zeros((0,3))]); D2=al(W2); grow=D2[-1]-Dw[-1]; ta=max(ta,s0-lo); tb=max(tb,hi-s1); s1+=grow; W,Dw=W2,D2
    return tot,W,Dw,ta,tb,kink(W,Dw,s0-ta,s1+tb)[1]
if __name__=="__main__":
    L0=(lambda c:float(os.environ["LIM"])) if os.environ.get("LIM") else (lambda c:4.5 if big(c) else 3.0); J_=[i for i,_ in todo][PT::NP]; SB=float(os.environ.get("SB",0)); RS=json.loads(os.environ.get('RS','[[4.7,3.5],[4.95]]')); PREV=os.environ.get("PREV"); out={}; t_=time.time()
    if PREV:
        pv={}; [pv.update(pickle.load(open(f,"rb"))) for f in PREV.split(",")]; J_=sorted(i for i in pv if pv[i][0]>0 or pv[i][5]<L0(C[i]))[PT::NP]
    for i in J_:
        if time.time()-t_>float(os.environ.get("TL",112)): print("時間切れ",i,J_.index(i),len(J_)); break
        c=C[i]; a,b=c["a"],c["b"]; pa,pb=L[a]["p"],L[b]["p"]; W=np.vstack([pa,c["p"][1:],pb[1:]]); Dw=al(W); s0=LD[a][-1]; s1=s0+al(c["p"])[-1]
        bad,W2,D2,ta,tb,r=fix(W,Dw,s0,s1,ends(a,1),ends(b,0),(a,b),RS[big(c)],L0(c)+.12,SB if L[a].get("sig") else 0)
        out[i]=(bad,0,ta,tb,cut(W2,s0-ta,D2[-1]-(Dw[-1]-s1)+tb if tb>0 else D2[-1]-(Dw[-1]-s1)),r,kink(W,Dw,s0,s1)[1] if os.environ.get('KINK') else crv(c["p"]))
    pickle.dump(out,open(O_,"wb")); ok=lambda i,o:o[0]==0 and o[5]>=L0(C[i]); print(len(J_),"きれい",sum(ok(i,o) for i,o in out.items()),"1m以内",sum(not ok(i,o) and o[0]<=1 for i,o in out.items()),"大通りで",sum(ok(i,o) and big(C[i]) for i,o in out.items()),round(time.time()-t_))
