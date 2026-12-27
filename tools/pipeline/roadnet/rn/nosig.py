"""信号のある交差点へ、信号の付いていない車線が入る所を数える（手前の短い車線の信号をたどれる物は除く）: python3 nosig.py DATA"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
from collections import defaultdict,Counter
T=ln.load(sys.argv[1]); L,C=T["lanes"],T["conns"]; I=json.load(open(sys.argv[1]+"/scene.json"))["isects"]; ll=[float(np.hypot(*np.diff(l["p"][:,[0,2]],axis=0).T).sum()) for l in L]; pv=defaultdict(list); nx=defaultdict(list); N=defaultdict(list)
for i,c in enumerate(C):
    if c.get("na") or c["k"]=="u": continue
    pv[c["b"]].append(i); nx[c["a"]].append(i); N[c["node"]].append(i)
def esig(a):
    l=L[a]
    if l.get("sig"): return l["sig"]["g"],l["sig"]["ph"]
    if ll[a]<25 and pv[a]:
        F=[L[C[i]["a"]].get("sig") for i in pv[a]]
        if all(f and (f["g"],f["ph"])==((F[0] or {}).get("g"),(F[0] or {}).get("ph")) for f in F): return F[0]["g"],F[0]["ph"]
R=[]
for nd,K in N.items():
    A=sorted({C[i]["a"] for i in K}); sg=[a for a in A if L[a].get("sig")]
    if not sg or len({L[a]["fr"] for a in A})<2: continue
    for a in A:
        if L[a].get("na") or esig(a): continue
        up=[(C[i]["a"],round(ll[C[i]["a"]]),(L[C[i]["a"]].get("sig") or {}).get("g"),(L[C[i]["a"]].get("sig") or {}).get("ph")) for i in pv[a]]
        R.append((a,L[a]["c"],round(ll[a],1),nd,L[a]["p"][-1][[0,2]].round(0).tolist(),"交差点の信号",sorted({(L[s]["sig"]["g"],L[s]["sig"]["ph"]) for s in sg}),"手前",up[:4]))
print("信号の交差点に、信号の無い車線が入る",len(R),Counter(r[1] for r in R)); [print(r) for r in sorted(R,key=lambda r:"tpsur".index(r[1]))[:45]]
# 交わる流れの現示を調べ、その間だけ赤になる信号（pm: 青になる現示の並び）を付ける: python3 nosig.py DATA fix
import math
def rs(p,st=.8):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(3,int(round(s[-1]/st))+1); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
Q={}
def cross(i,j):
    for k in(i,j):
        if k not in Q: Q[k]=rs(C[k]["p"])
    p,q=Q[i],Q[j]; d=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,2]-q[None,:,2]); d=np.where(np.abs(p[:,None,1]-q[None,:,1])<2,d,99); return d.min()<1.9
sel=[]; st=Counter()
for r in R:
    a=r[0]; g0=sorted({s[0] for s in r[6]}); 
    if len(g0)!=1: st["制御器が2つ"]+=1; continue
    g=g0[0]; P=I[g].get("phs") or [62,48]; bad=set(); hit=0
    for i in N[r[3]]:
        if C[i]["a"]!=a: continue
        for j in N[r[3]]:
            b=C[j]["a"]; e=esig(b)
            if b==a or not e or L[b]["fr"]==L[a]["fr"] or not cross(i,j): continue
            if C[j]["b"]==C[i]["b"] and C[j]["k"]=="l": continue     # 左折の合流は譲り合いで足りる
            bad.add(e[1]); hit+=1
    ok=[p for p in range(len(P)) if p not in bad]
    if not bad: st["交わる流れ無し"]+=1; continue
    up={e[1] for e in(esig(C[i]["a"]) for i in pv[a]) if e and e[0]==g}
    # 同じ現示で青になる対向の右折など（上流と同じ現示）は、赤にしない
    b2=bad-up
    if not b2: st["同じ現示の流れとだけ交わる"]+=1; continue
    ok=[p for p in range(len(P)) if p not in b2]
    if not ok: st["青が残らない"]+=1; continue
    # 交差点の中の車線（手前 3 本までに同じ制御器の信号がある）だけ。わき道から入る車線は、今まで通り譲り合いで入る
    F={a}; inner=False
    for _ in range(3):
        F={C[i]["a"] for b in F for i in pv[b]}; inner|=any((L[b].get("sig") or {}).get("g")==g for b in F)
    if not inner: st["わき道（譲って入る）"]+=1; continue
    if sum(P[p] for p in ok)<30: st["青が短い"]+=1; continue
    sel.append((a,g,ok,sorted(b2),r[1],round(ll[a],1),r[4],sum(P[p] for p in ok))); st["付ける"]+=1
print(dict(st)); [print(s) for s in sel]
if "fix" in sys.argv:
    J=json.load(open(sys.argv[1]+"/traffic.json"))
    for a,g,ok,b2,c,l,xy,_ in sel: J["lanes"][a]["isg"]=dict(g=g,ph=ok[0],s=round(max(.1,ll[a]-.35),2),pm=ok)
    json.dump(J,open(sys.argv[1]+"/traffic.json","w"),ensure_ascii=False,separators=(",",":")); print("書いた",len(sel))
