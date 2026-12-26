"""向かい合う右折どうしが交差点の真ん中で交わらないよう、早めに曲がり始めて互いの内側を通る形に引き直す: python3 rturn.py DATA [fix]   （unmerge の後）"""
import sys; _a=sys.argv; sys.argv=[_a[0],_a[1]]; src=open("/home/claude/tl/rn/zig.py").read().split("def zz(")[0]; exec(src); fix=len(_a)>2
from collections import defaultdict
import json
L=J["lanes"]; C=J["conns"]; nl=len(L); P=[np.cumsum(A[e["o"]:e["o"]+e["m"]],0).astype(float)*scl for e in L+C]; M=np.memmap("/home/claude/tl/mask2.u8",np.uint8,"r"); NX=45440
def rs(p,h=.5):
    p=p[:,[0,2]] if p.shape[1]==3 else p; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; s=np.arange(0,d[-1]+h/2,h); return np.stack([np.interp(s,d,p[:,k]) for k in(0,1)],1)
def off(q): m=M[((q[:,1]+4692)/.25).astype(int)*NX+((q[:,0]+4048)/.25).astype(int)]; return int((((m&2)==0)|((m&5)>0)).sum())
def offw(q):   # 車体の幅（±0.95m）で見て、歩道・島・路面の外にかかる点の数
    t=np.gradient(q,axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; n=np.c_[-t[:,1],t[:,0]]*.95; return off(q[4:-4])+off((q+n)[4:-4])+off((q-n)[4:-4])
def rad(q):
    u=np.diff(q,axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); w=6
    return .5*w/max(1e-3,np.abs(h[w:]-h[:-w]).max()) if len(h)>w else 99
N=defaultdict(list); ST=defaultdict(list)
for i,c in enumerate(C):
    if L[c["a"]]["sig"] if "sig" in L[c["a"]] else None: ST[c["node"]].append(c["a"])
    if c["k"]=="r" and not c.get("na") and not c.get("w") and not L[c["a"]].get("na"): N[c["node"]].append(i)
dist=lambda p,q:float(np.hypot(p[:,None,0]-q[None,:,0],p[:,None,1]-q[None,:,1]).min())
W={}; pr=defaultdict(list); Q={}
for K,v in N.items():
    for x in range(len(v)):
        for y in range(x):
            i,j=v[x],v[y]; a,b=C[i]["a"],C[j]["a"]
            for k in(i,j):
                if k not in Q: Q[k]=rs(P[nl+k])
            p,q=Q[i],Q[j]
            if len(p)<12 or len(q)<12: continue
            sa,sb=L[a].get("sig"),L[b].get("sig")
            if (sa is None)!=(sb is None) or sa and (sa["g"],sa["ph"])!=(sb["g"],sb["ph"]): continue
            u,w=p[4]-p[0],q[4]-q[0]
            if u@w>-.7*np.hypot(*u)*np.hypot(*w): continue
            pr[i].append(j); pr[j].append(i); W[(i,j)]=dist(p,q)
c0=np.array(list(W.values())); import time; T0=time.time(); print("向かい合う右折",len(W),"交わる",int((c0<.5).sum()),"2.3m 未満",int((c0<2.3).sum()))
ONLY=json.load(open(_a[3])) if len(_a)>3 else None     # 3 つ目の引数: 歩道・島にかかる線だけを、かからない形に引き直す
act={k for (i,j),d in W.items() if d<2.6 for k in(i,j)} if ONLY is None else {k for q in W for k in q if k in ONLY}
def cands(i):
    p=Q[i]; s,e=p[0],p[-1]; t0=p[2]-p[0]; t1=p[-1]-p[-3]; t0/=np.hypot(*t0); t1/=np.hypot(*t1); d=np.hypot(*(e-s)); u=np.linspace(0,1,31)[:,None]; K=C[i]["node"]; stp=[]
    for a in set(ST[K]):
        if a==C[i]["a"]: continue
        r=rs(P[a],1.0); sg=L[a]["sig"]["s"]; k=int(sg); r=r[max(0,k-9):k+1]
        if len(r) and np.hypot(*(P[a][-1][[0,2]]-P[C[i]["a"]][-1][[0,2]]))>5: stp.append(r)
    m0=[dist(p,r) for r in stp]; o0=off(p); r0=rad(p); w0=offw(p); WO=5.0 if ONLY else .6; X=[(WO*w0,p)]
    for h0 in(.55,.4,.3,.2,.12):
        for h1 in(.55,.4,.3,.2,.12):
            q=(1-u)**3*s+3*(1-u)**2*u*(s+t0*d*h0)+3*(1-u)*u*u*(e-t1*d*h1)+u**3*e; q=rs(q); r=rad(q)
            if r<min(6.0,r0*(.7 if ONLY else .95)): continue
            pen=.15*float(np.abs(np.array([np.hypot(*(q-z).T).min() for z in p[::4]])).max())+.4*abs(h0-.4)+.4*abs(h1-.4)+max(0,8-r)*.3+3.0*max(0,off(q)-o0)+WO*offw(q)+4*sum(max(0,min(2.1,m)-dist(q,rr)) for m,rr in zip(m0,stp)); X.append((pen,q))
    return X
CD={i:cands(i) for i in act}; cur={i:0 for i in act}
print("案",round(time.time()-T0),"秒",flush=True)
DM={}      # 組ごとの、案どうしの距離の表
def cs(i): return [x[1][::2] for x in CD[i]] if i in CD else [Q[i][::2]]
for (i,j) in W:
    if i not in CD and j not in CD: continue
    X,Y=cs(i),cs(j); na=max(map(len,X)); nb=max(map(len,Y)); XA=np.stack([np.vstack([q,np.repeat(q[-1:],na-len(q),0)]) for q in X]); YA=np.stack([np.vstack([q,np.repeat(q[-1:],nb-len(q),0)]) for q in Y])
    D2=((XA[:,None,:,None,:]-YA[None,:,None,:,:])**2).sum(-1).min((2,3))**.5; DM[(i,j)]=D2; DM[(j,i)]=D2.T
pe={i:np.array([x[0] for x in CD[i]]) for i in CD}; pn=lambda D_:12*np.maximum(0,2.8-D_); ix=lambda j:cur.get(j,0)
for it in range(8):
    ch=0
    for i in act:
        c=pe[i]+sum(pn(DM[(i,j)][:,ix(j)]) for j in pr[i]); k=int(np.argmin(c))
        if c[k]<c[cur[i]]-1e-6: cur[i]=k; ch+=1
    for (i,j) in W:          # 2 本いっしょに変える
        if i in CD and j in CD:
            t=pe[i][:,None]+pe[j][None,:]+pn(DM[(i,j)])+sum((pn(DM[(i,o)][:,ix(o)])[:,None] for o in pr[i] if o!=j),0)+sum((pn(DM[(j,o)][:,ix(o)])[None,:] for o in pr[j] if o!=i),0); k=np.unravel_index(int(np.argmin(t)),t.shape)
            if t[k]<t[cur[i],cur[j]]-1e-6: cur[i],cur[j]=int(k[0]),int(k[1]); ch+=1
    if not ch: break
G2=lambda i:CD[i][cur[i]][1] if i in CD else Q[i]
c1=np.array([dist(G2(i),G2(j)) for i,j in W]); mv=[i for i in act if cur[i]]; print("引き直し",len(mv),"交わる",int((c1<.5).sum()),"2.3m 未満",int((c1<2.3).sum()))
rest=[(round(float(d),1),i,j,Q[i][len(Q[i])//2].round().astype(int).tolist(),L[C[i]["a"]]["c"],"ar" in (L[C[i]["a"]].get("sig") or {})) for (i,j),d in zip(W,c1) if d<2.0]; rest.sort(); rk=[r for r in rest if r[4] in "tps" and L[C[r[1]]["a"]].get("sig")]; print("残り",len(rest),"大通りの信号",len(rk),"矢印つき",sum(r[5] for r in rk),[r for r in rk if r[5]][:20],rk[:25])
if fix and mv:
    add=[]
    for i in mv:
        q=CD[i][cur[i]][1][::2] if len(CD[i][cur[i]][1])>40 else CD[i][cur[i]][1]; q=np.vstack([q,P[nl+i][-1][[0,2]]]) if np.hypot(*(q[-1]-P[nl+i][-1][[0,2]]))>.05 else q; o=P[nl+i]; so=np.r_[0,np.cumsum(np.hypot(*np.diff(o[:,[0,2]],axis=0).T))]; sq=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]
        r=np.c_[q[:,0],np.interp(sq/sq[-1]*so[-1],so,o[:,1]),q[:,1]]; r[0]=o[0]; r[-1]=o[-1]; w=np.round(r/scl).astype(np.int64); C[i]["o"]=len(A)+sum(map(len,add)); C[i]["m"]=len(w); add.append(np.vstack([w[:1],np.diff(w,axis=0)]))
    A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A.astype(np.int64)%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)]); open(F,"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":")); print("書いた")
