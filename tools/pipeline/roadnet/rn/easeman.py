"""1 つの交差点だけ、車線の高さを手で決めた高さへなだらかに寄せる（heave.py へ渡す ease の形で書く）: python3 easeman.py ND OUT.npz SPEC.json
SPEC: {"ends":{"車線番号:0 か 1（始まりか終わり）":新しい高さ,...},"R":寄せる長さ m}"""
import sys,json,collections,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,OUT,SP=sys.argv[1:4]; SP=json.load(open(SP)); R=SP.get("R",60); T=ln.load(ND); J=json.load(open(ND+"/traffic.json")); L=J["lanes"]; n0=len(L); P=[];I=[];U=[];MA=[]; rng={}; n=0
for kind,o in(("lanes",0),("conns",n0)):
    for i,l in enumerate(T[kind]):
        q=J[kind][i]; c=q.get("c") or L[q["a"]]["c"]; p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if q.get("na") or s[-1]<.3 or (kind=="conns" and (L[q["a"]].get("na") or L[q["b"]].get("na"))): continue
        t=np.linspace(0,s[-1],max(2,int(round(s[-1]))+1)); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)); rng[i+o]=(n,n+len(t)); n+=len(t); I+=[i+o]*len(t); U.append(t); MA+=[c in "tps" and q.get("k")!="u"]*len(t)
P=np.vstack(P); I=np.array(I); U=np.concatenate(U); D=np.zeros(len(P)); E={tuple(map(int,k.split(":"))):v for k,v in SP["ends"].items()}; dl={}
for (l,e),v in E.items(): a,b=rng[l]; dl[l,e]=v-P[b-1 if e else a,1]
sm=lambda x:1-(3*x**2-2*x**3)
Q=collections.deque((k,dl[k],0.) for k in dl); seen=set()
while Q:
    (l,e),d,r=Q.popleft()
    if (l,e) in seen: continue
    seen.add((l,e)); a,b=rng[l]; u=U[a:b]; w=(u[-1]-u if e else u)+r; D[a:b]+=d*np.where(w<R,sm(np.clip(w/R,0,1)),0); ln_=u[-1]
    if r+ln_<R:   # 先の車線へ続ける
        for i,c in enumerate(J["conns"]):
            if i+n0 not in rng: continue
            nx=c["b"] if not e and c["b"]!=l and c["a"]==l else c["a"] if e and c["b"]==l else None
            # 始まりの端から来た時は終わりの先へ、終わりの端からは手前の車線へ
            if nx is None: continue
            x,y=rng[i+n0]; v=U[x:y]; w2=(v if not e else v[-1]-v)+r+ln_; D[x:y]=np.where(np.abs(D[x:y])>0,D[x:y],d*np.where(w2<R,sm(np.clip(w2/R,0,1)),0)); Q.append(((nx,0 if not e else 1),d,r+ln_+v[-1]))
for i,c in enumerate(J["conns"]):
    if i+n0 in rng and ((c["a"],1) in E or (c["b"],0) in E) and str(SP.get("conns","line"))=="line":
        x,y=rng[i+n0]; ya=E.get((c["a"],1),P[x,1]); yb=E.get((c["b"],0),P[y-1,1]); v=U[x:y]/U[y-1]; D[x:y]=ya+(yb-ya)*v-P[x:y,1]
m=np.abs(D)>.02; print("動かす点",int(m.sum()),"幅",D.min().round(2),D.max().round(2)); 
for l in sorted(set(I[m])):
    a,b=rng[l]; y=P[a:b,1]+D[a:b]; g=np.abs(np.diff(y))/np.maximum(np.diff(U[a:b]),.1); print(l,"坂 %.2f → %.2f"%((np.abs(np.diff(P[a:b,1]))/np.maximum(np.diff(U[a:b]),.1)).max(),g.max()),"y %.1f..%.1f"%(y[0],y[-1]))
np.savez(OUT,P=P,D=D,I=I,U=U,K=np.array(MA))
