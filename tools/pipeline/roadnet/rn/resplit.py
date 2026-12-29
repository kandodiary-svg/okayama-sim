"""信号ごとに、車線の交通の量（sim/flow.cjs）に対して青が短すぎる現示へ、余っている現示から秒を移す。周期・ずれの合計は変えない: python3 resplit.py DATA FLOW.json [fix]"""
import sys,json,collections,numpy as np
D,F=sys.argv[1:3]; s=json.load(open(D+"/scene.json")); J=json.load(open(D+"/traffic.json")); f=json.load(open(F)); IS=s["isects"]; q=collections.defaultdict(lambda:collections.defaultdict(float)); nl=collections.defaultdict(set)
K=collections.defaultdict(set); [K[c["a"]].add(c["k"]) for c in J["conns"] if not c.get("na")]; LN=collections.defaultdict(list)
for l,x in enumerate(J["lanes"]):
    g=x.get("sig")
    if g and not x.get("na"): e=[v for v in(g.get("ar"),g.get("a2")) if v is not None]; LN[g["g"]].append((f[l]*(1.5 if K[l]=={"r"} and not e else 1),[g["ph"]]+e))
def sat(g,n):
    r={}
    for v,ps in LN[g]:
        x=v*120/max(sum(max(n[p]-3,0) for p in ps if p<len(n)),2)
        for p in ps:
            if p<len(n) and x>r.get(p,(0,))[0]: r[p]=(x,ps)
    return {p:v[0] for p,v in r.items()}
ch=[]; X0=[]; X1=[]
for g,I in enumerate(IS):
    P=I.get("phs") or [62,48]; x=sat(g,P)
    if len(x)<2: continue
    n=list(P); X0.append(max(x.values()))
    while True:
        x=sat(g,n); hi=max(x,key=x.get); c=[p for p in x if p!=hi and n[p]-1>=max(25,P[p]*.65)]
        if not c: break
        lo=min(c,key=x.get); m=list(n); m[lo]-=1; m[hi]+=1; y=sat(g,m)
        if x[hi]<x[lo]*1.35 or x[hi]<9 or max(y.values())>=x[hi]: break
        n=m
    X1.append(max(sat(g,n).values()))
    if n!=list(P): ch.append((g,P,n,{p:round(v,1) for p,v in sat(g,P).items()},{p:round(v,1) for p,v in sat(g,n).items()}))
print("信号",len(X0),"いちばんきつい現示の混み",np.percentile(X0,[50,75,90,97,100]).round(1),"→",np.percentile(X1,[50,75,90,97,100]).round(1),"変える",len(ch)); [print(c) for c in ch if c[0] in(91,189,471,18,139)]; print(ch[:8])
if len(sys.argv)>3:
    for g,P,n,_ in ch: IS[g]["phs"]=n
    json.dump(s,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":"))
