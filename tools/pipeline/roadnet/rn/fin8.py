"""fin8: (1) 横断歩道のすぐ手前から始まる短い車線を、手前へ延ばす（停止線が車線の始まりより前に描かれ、車が横断歩道の上で止まる所）。
(2) 長い交差点の中で、向かい合う直進の線が寄りすぎた所を離す。 g6.pkl を書き換える。この後に fin7.py（高さ）"""
from fin6 import *
def ext(G,zeb):
    cell=defaultdict(list)
    for z,(A,B,u,L,w) in enumerate(zeb):
        for a in range(int((min(A[0],B[0])-6)//20),int((max(A[0],B[0])+6)//20)+1):
            for b in range(int((min(A[1],B[1])-6)//20),int((max(A[1],B[1])+6)//20)+1): cell[(a,b)].append(z)
    inc=defaultdict(list); n=0; rest=[]
    for j,c in enumerate(G.Cn): inc[c["b"]].append(j)
    for d,I in G.inL.items():
        if not I or G.cl[G.nto(d)] not in G.sigK: continue
        for i in I:
            l=G.L[i]; p=l["p"][:,:2]; L0=arc(p)[-1]; J=[j for j in inc[i] if G.Cn[j]["k"]=="s"]
            if not J: continue
            v0=dir_(p,3.0); J.sort(key=lambda j:abs(cr2(unit(G.Cn[j]["p"][-1]-G.Cn[j]["p"][0]),v0))); j=J[0]; q=G.Cn[j]["p"]; Lq=arc(q)[-1]
            T=min(18.,Lq); sq=arc(q); t=np.arange(Lq-T,Lq,.2); tail=np.stack([np.interp(t,sq,q[:,k]) for k in(0,1)],1); r,sr=resample(p,.2); r=np.vstack([tail,r]); s=np.r_[t-Lq,sr]; best=None
            for z in {z for a,b in {tuple(x) for x in (r//20).astype(int)} for z in cell.get((a,b),())}:
                A,B,u,Lz,w=zeb[z]; m=r-A; x=m@u; y=np.abs(m[:,0]*u[1]-m[:,1]*u[0]); k=np.nonzero((x>-.4)&(x<Lz+.4)&(y<w/2+.1))[0]
                if not len(k): continue
                g=r[min(k[0]+8,len(r)-1)]-r[max(0,k[0]-8)]; g=g/(np.hypot(*g)+1e-9)
                if abs(g@u)>.8 or L0-s[k[-1]]>8: continue
                if s[k[-1]]<.5: continue      # 車線より前で終わる横断歩道は、1 つ手前の口の物
                best=s[k[0]] if best is None else min(best,s[k[0]])
            if best is None or best>=4: continue
            E=6.0-best
            if Lq<E+6: rest.append((i,round(float(best),1),round(float(Lq),1),[round(float(x)) for x in p[0]])); continue
            c=G.Cn[j]; cut=Lq-E; k=sq<cut-.05; e=np.array([[np.interp(cut,sq,q[:,a]) for a in(0,1)]]); ye=np.interp(cut,sq,c["y"]); k2=sq>cut+.05
            l["p"]=np.vstack([e,q[k2][:-1],l["p"]]); l["y"]=np.r_[ye,np.asarray(c["y"])[k2][:-1],l["y"]]; c["p"]=np.vstack([q[k],e]); c["y"]=np.r_[np.asarray(c["y"])[k],ye]; n+=1
            for o in inc[i]:
                if o==j: continue
                h=G.Cn[o]; A_=G.L[h["a"]]["p"]; P=herm_(A_[-1],l["p"][0],-dir_(A_[::-1],3.0),dir_(l["p"],3.0),1,1); h["y"]=np.linspace(h["y"][0],l["y"][0],len(P)); h["p"]=P
    log("手前へ延ばした短い車線",n,"延ばせない",len(rest),rest[:12])
def cr2(a,b): return a[0]*b[1]-a[1]*b[0]
def opp_(G,want=2.9):
    """向かい合う直進の線どうし（大きい道）を want m まで離す"""
    big=lambda i:G.E[G.L[i]["d"]>>1]["rank"]>=2; C=[j for j,c in enumerate(G.Cn) if c["k"]=="s" and big(c["a"]) and big(c["b"]) and arc(c["p"])[-1]>12]; tot=0
    for it in range(4):
        R={j:resample(G.Cn[j]["p"],1.0)[0] for j in C}; T={j:tang(R[j]) for j in C}; cell=defaultdict(set)
        for j in C:
            for x in {tuple(v) for v in (R[j]//15).astype(int)}: cell[x].add(j)
        pr={(a,b) for S in cell.values() for a in S for b in S if a<b and G.Cn[a]["a"]!=G.Cn[b]["a"]}; mv=defaultdict(list); n=0
        for a,b in pr:
            p,q=R[a],R[b]; D=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]); k=D.argmin(1); d=D[np.arange(len(p)),k]; op=(T[a]*T[b][k]).sum(1)<-.9
            z=op&(d<want-.15)
            if z.sum()<5 or abs(float(np.interp(0,[0],[0])))>1: continue
            for me,ot,Tm in((a,b,T[a]),(b,a,T[b])):
                P,Q=R[me],R[ot]; D2=np.hypot(P[:,None,0]-Q[None,:,0],P[:,None,1]-Q[None,:,1]); k2=D2.argmin(1); lf=left(Tm); of=((Q[k2]-P)*lf).sum(1); ok=((Tm*T[ot][k2]).sum(1)<-.9)&(D2[np.arange(len(P)),k2]<want+1); nd=np.where(ok,np.maximum(0,want+of),0); mv[me].append(np.minimum(nd,2.5)*.55)   # of<0: 相手は右側
            n+=1
        if not n: break
        for j,V in mv.items():
            P=R[j]; w=np.max(V,0); w=np.lib.stride_tricks.sliding_window_view(np.pad(w,4,mode="edge"),9).max(1); w=gauss(w,4); s=arc(P); w=w*np.clip(s/7,0,1)*np.clip((s[-1]-s)/7,0,1); N=P+left(tang(P))*w[:,None]
            if off_(N)>off_(P)+.6 or minr_(N)<min(9,minr_(P)-1): 
                N=P+left(tang(P))*(w*.4)[:,None]
                if off_(N)>off_(P)+.6 or minr_(N)<min(9,minr_(P)-1): continue
            c=G.Cn[j]; y=np.interp(np.linspace(0,1,len(N)),np.linspace(0,1,len(c["y"])),c["y"]); N[0]=c["p"][0]; N[-1]=c["p"][-1]; c["p"]=N; c["y"]=y; tot+=1
        log("向かい合う直進",it,"組",n,"動かした線",len(mv))
if __name__=="__main__":
    G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); zeb=pickle.load(open("/home/claude/tl/m8.pkl","rb"))[1]; ext(G,zeb); opp_(G); chk_(G,"おわり")
    if "--dry" not in sys.argv: pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); pickle.dump(G,open("/home/claude/tl/g6.pkl","wb"),4); log("saved8")
