"""曲がれないほど急な曲がり（大通り 3.7m 未満、細い道 2.5m 未満）を、ほかの行き先・来る車線がある時だけ、まわりの車が通らない曲がりにする（ナビは今まで通り）: python3 turnoff.py DATA [fix]"""
import sys,json,numpy as np,collections; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln
def rs(p,st=.5):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(3,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def rad(p):
    q=rs(p); u=np.diff(q[:,[0,2]],axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); st=np.hypot(*u.T).mean(); w=4
    return 99 if len(h)<=w else (w*st)/max(np.abs(h[w:]-h[:-w]).max(),1e-6)
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; J=json.load(open(D+"/traffic.json")); O=collections.defaultdict(set); I=collections.defaultdict(set); bad=[]
for i,c in enumerate(C):
    if c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na"): continue
    O[c["a"]].add(i); I[c["b"]].add(i)
    if c["k"]=="u": continue
    r=rad(c["p"]); m=L[c["a"]]["c"] in "tps" or L[c["b"]]["c"] in "tps"
    if r<(3.7 if m else 2.5): bad.append((r,m,i))
bad.sort(); off=[]; keep=[]
for r,m,i in bad:
    c=C[i]
    if len(O[c["a"]])>1 and len(I[c["b"]])>1: O[c["a"]].discard(i); I[c["b"]].discard(i); off.append((r,m,i))
    else: keep.append((r,m,i,len(O[c["a"]]),len(I[c["b"]])))
# 行き止まりができていないか（強くつながる部分の大きさ）
def scc(cut):
    n=len(L); g=[[] for _ in range(n)]; h=[[] for _ in range(n)]
    for i,c in enumerate(C):
        if c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na") or i in cut: continue
        g[c["a"]].append(c["b"]); h[c["b"]].append(c["a"])
    seen=[0]*n; o=[]
    for s in range(n):
        if seen[s]: continue
        seen[s]=1; st=[(s,iter(g[s]))]
        while st:
            v,it=st[-1]
            for w in it:
                if not seen[w]: seen[w]=1; st.append((w,iter(g[w]))); break
            else: o.append(v); st.pop()
    comp=[-1]*n; k=0
    for s in o[::-1]:
        if comp[s]>=0: continue
        q=[s]; comp[s]=k
        while q:
            v=q.pop()
            for w in h[v]:
                if comp[w]<0: comp[w]=k; q.append(w)
        k+=1
    z=collections.Counter(comp).most_common(1)[0]; return z[1],{i for i in range(n) if comp[i]==z[0]}
a,A=scc(set()); b,Bs=scc({x[2] for x in off}); print("急な曲がり",len(bad),"止める",len(off),"大通り",sum(x[1] for x in off),"残る",len(keep),"大通り",sum(x[1] for x in keep),"いちばん大きいつながり",a,"→",b)
lost=A-Bs; back=[x for x in off if C[x[2]]["a"] in lost or C[x[2]]["b"] in lost]; print("つながりから外れる車線",len(lost),"戻す",len(back)); off=[x for x in off if x not in back]; print("戻した後",scc({x[2] for x in off})[0])
print([(round(x[0],1),x[2],L[C[x[2]]["a"]]["c"]+L[C[x[2]]["b"]]["c"],x[3],x[4],np.round(C[x[2]]["p"][len(C[x[2]]["p"])//2][[0,2]]).tolist()) for x in keep if x[1]])
if len(sys.argv)>2:
    for r,m,i in off: J["conns"][i]["na"]=1
    json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
