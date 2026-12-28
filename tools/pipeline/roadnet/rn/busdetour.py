"""バスの道が、車線の上から一度離れてまた車線へ戻る所を、車線のつながりに沿った道へ載せ直すための表を作る: python3 busdetour.py 前のND 今のND legs.json bus_stops.json OUT.npz
legs.json は区間ごとの道の点（asm.cjs）。停留所の近く（停車位置から 22m）と、大型が曲がれない線（bs）しか無い所は、そのまま"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; from collections import defaultdict,Counter,deque
A,B=ln.load(sys.argv[1]),ln.load(sys.argv[2]); H=json.load(open(sys.argv[3])); ST=np.array([q[:2] for s in json.load(open(sys.argv[4]))["stops"] for q in s[6]])
nL=len(A["lanes"]); EA=A["lanes"]+A["conns"]; EB=B["lanes"]+B["conns"]
def rs(p,st):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(2,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); q=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); g=np.gradient(q[:,[0,2]],axis=0); return q,g/np.maximum(np.hypot(*g.T),1e-9)[:,None],t
nx=defaultdict(list)
for c,x in enumerate(A["conns"]):
    if not x.get("na") and not x.get("bs"): nx[x["a"]].append(nL+c)
nxt=lambda e: nx[e] if e<nL else [A["conns"][e-nL]["b"]]
P=[];I=[]
for k,e in enumerate(EA):
    if e.get("na") or len(e["p"])<2: continue
    q,g,t=rs(e["p"],.5); P.append(np.c_[q,g,t]); I+=[k]*len(q)
P=np.vstack(P);I=np.array(I); K=lambda x,z:(np.floor(x/3).astype(int)+5000)*20000+np.floor(z/3).astype(int)+5000; key=K(P[:,0],P[:,2]); o=np.argsort(key); key,P,I=key[o],P[o],I[o]
def near(x,g,r):
    kx,kz=int(x[0]//3)+5000,int(x[2]//3)+5000; c=np.concatenate([np.arange(np.searchsorted(key,(kx+a)*20000+kz-1),np.searchsorted(key,(kx+a)*20000+kz+1,"right")) for a in(-1,0,1)])
    if not len(c): return []
    q=P[c]; d=np.hypot(q[:,0]-x[0],q[:,2]-x[2]); m=(d<r)&(np.abs(q[:,1]-x[1])<1.5)&(q[:,3]*g[0]+q[:,4]*g[1]>.85); D={}
    for i,dd in zip(c[m],d[m]):
        if I[i] not in D or D[I[i]][0]>dd: D[I[i]]=(dd,P[i,5])
    return sorted((v[0],k,v[1]) for k,v in D.items())
T={}; C=Counter(); ex=[]; seen=set()
for li,h in enumerate(H):
    F,G,s=rs(np.array(h),1.); d=np.array([ (near(F[i],G[i],2.9) or [(9.,0,0)])[0][0] for i in range(len(F))]); j=0; bad=d>.5
    while j<len(F):
        if not bad[j]: j+=1; continue
        k=j
        while k<len(F) and bad[k:k+3].any(): k+=1
        a,b=j-2,k+1; j=k+1
        if a<0 or b>=len(F): C["端"]+=1; continue
        if b-a>90: C["長い（車線の無い道）"]+=1; continue
        q=tuple(F[(a+b)//2,[0,2]].round(0)); 
        if q in seen: continue
        seen.add(q); C["全部"]+=1
        if np.hypot(ST[:,None,0]-F[a:b+1,0],ST[:,None,1]-F[a:b+1,2]).min()<22: C["停留所の近く"]+=1; continue
        # もう少し前と後ろから、線の上に乗っている所を取る
        a2=max(0,a-3); b2=min(len(F)-1,b+3); S0=near(F[a2],G[a2],.6); S1={e:(dd,t) for dd,e,t in near(F[b2],G[b2],.6)}; best=None
        for dd,e,t in S0:
            Q=deque([[e]]); n=0
            while Q and n<4000:
                r=Q.popleft(); n+=1
                if r[-1] in S1 and (len(r)>1 or S1[r[-1]][1]>t):
                    X=[EB[u]["p"] for u in r]; Y=np.vstack([X[0]]+[x[1:] for x in X[1:]]); q_,g_,_=rs(Y,.25)
                    i0=np.hypot(q_[:,0]-F[a2,0],q_[:,2]-F[a2,2]).argmin(); i1=i0+np.hypot(q_[i0:,0]-F[b2,0],q_[i0:,2]-F[b2,2]).argmin(); w=q_[i0:i1+1]
                    if len(w)<4: continue
                    L=(len(w)-1)*.25; L0=s[b2]-s[a2]
                    u=np.linspace(0,len(w)-1,b2-a2+1); W=np.stack([np.interp(u,np.arange(len(w)),w[:,c]) for c in range(3)],1); m=float(np.hypot(*(W-F[a2:b2+1])[:,[0,2]].T).max())
                    if .55*L0<L<1.6*L0 and m<6 and np.abs((W-F[a2:b2+1])[:,1]).max()<1.2 and (best is None or m<best[0]): best=(m,W,r)
                    continue
                if len(r)<8: Q.extend(r+[v] for v in nxt(r[-1]) if not EA[v].get("na"))
        if best is None: C["つながる車線が無い"]+=1; ex.append((F[(a+b)//2,[0,2]].round().tolist(),round(float(d[a:b].max()),1))); continue
        # 急に折れる線には載せない
        W=best[1]; g=np.diff(W[:,[0,2]],axis=0); an=np.abs(np.diff(np.unwrap(np.arctan2(g[:,1],g[:,0])))).max() if len(g)>1 else 0; g0=np.diff(F[a2:b2+1][:,[0,2]],axis=0); an0=np.abs(np.diff(np.unwrap(np.arctan2(g0[:,1],g0[:,0])))).max() if len(g0)>1 else 0
        if an>max(.2,an0*1.1): C["曲がりがきつい"]+=1; continue
        C["載せ直す"]+=1
        for f in range(a2,b2+1): T.setdefault((*F[f].round(2),*G[f].round(2)),(*W[f-a2],li))
print(dict(C)); print("つながる車線が無い所",sorted(ex,key=lambda e:-e[1])[:30])
X=np.array([list(k)+list(v) for k,v in T.items()]); np.savez(sys.argv[5],T=X); print("点",len(X))
