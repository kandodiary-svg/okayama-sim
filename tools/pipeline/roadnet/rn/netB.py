"""路面電車の信号の表 (routes.json の signals) を新しい交差点から作り直す: netB.py データ 出力 [routes.json]
電車の線路を横切る車の流れを交差点ごとに集め、横切る流れが青にならない現示を選ぶ"""
import sys,json,math,numpy as np
sys.path.insert(0,"/home/claude/tl"); import ln
from collections import defaultdict
D,O=sys.argv[1:3]; RJ=sys.argv[3] if len(sys.argv)>3 else "/home/claude/old_wt/data/routes.json"
T=ln.load(D); L,C=T["lanes"],T["conns"]; R=json.load(open(RJ)); SG=json.load(open(D+"/signals.json")); IS=json.load(open(D+"/scene.json"))["isects"]
def crossings(tr,A,P):
    """線路の折れ線 tr(M,2) と線 P の交点の弧長と角度"""
    lo=P.min(0)-1; hi=P.max(0)+1; ok=np.nonzero((np.minimum(tr[:-1,0],tr[1:,0])<hi[0])&(np.maximum(tr[:-1,0],tr[1:,0])>lo[0])&(np.minimum(tr[:-1,1],tr[1:,1])<hi[1])&(np.maximum(tr[:-1,1],tr[1:,1])>lo[1]))[0]
    r=[]
    for i in ok:
        a=tr[i]; e=tr[i+1]-a; f=P[1:]-P[:-1]; w=P[:-1]-a; den=e[0]*f[:,1]-e[1]*f[:,0]; den=np.where(abs(den)<1e-9,1e-9,den)
        t=(w[:,0]*f[:,1]-w[:,1]*f[:,0])/den; u=(w[:,0]*e[1]-w[:,1]*e[0])/den; k=np.nonzero((t>=0)&(t<1)&(u>=0)&(u<1))[0]
        for q in k: r.append((A[i]+t[q]*np.hypot(*e),abs(den[q])/(np.hypot(*e)*np.hypot(*f[q])+1e-9)))
    return r
log=[]
for key in("higashi","higashi_r","seiki","seiki_r"):
    r=R[key]; T3=np.array(r["track"],float)[:, :3]; tr=T3[:,[0,2]]; A=np.r_[0,np.cumsum(np.hypot(*(np.diff(tr,axis=0)).T))]
    lo=tr.min(0)-30; hi=tr.max(0)+30; X=defaultdict(list)
    for c in C:
        s=L[c["a"]].get("sig")
        if not s: continue
        p=c["p"][:,[0,2]]
        if (p.max(0)<lo).any() or (p.min(0)>hi).any(): continue
        for a,sn in crossings(tr,A,p):
            if sn>0.17: X[s["g"]].append((a,sn,c["k"],s["ph"],s.get("ar"),c))
    ap=defaultdict(list)
    for q in SG:
        d=(tr[:,0]-q["sx"])**2+(tr[:,1]-q["sz"])**2; i=int(min(d.argmin(),len(tr)-2)); e=tr[i+1]-tr[i]; e/=np.hypot(*e)+1e-9; w=np.array([q["sx"],q["sz"]])-tr[i]; lat=abs(w[0]*e[1]-w[1]*e[0]); n=math.hypot(q["dx"],q["dz"])
        if d[i]<400 and lat<16 and (q["dx"]*e[0]+q["dz"]*e[1])/n>0.8: ap[q["g"]].append((A[i]+w@e,q["ph"],lat,q.get("ar")))
    out=[]
    for g in sorted(set(X)|set(ap),key=lambda g:min([a[0] for a in X.get(g,[])]+[a[0] for a in ap.get(g,[])])):
        x=X.get(g,[]); a=ap.get(g,[]); ph=IS[g].get("phs"); n=len(ph) if ph else 2
        if not x and not a: continue
        # 電車が2回通る交差点は無い（行きと帰りは別の表）
        W={"s":10,"l":3,"r":3}; cost=[sum(W.get(c[2],5) for c in x if c[3]==p or c[4]==p) for p in range(n)]; real=[p for p in range(n) if not ph or ph[p]>=10]
        lam={q[1] for q in a}; cs=[sum(10 for c in x if c[2]=="s" and (c[3]==p or c[4]==p)) for p in range(n)]; order=sorted(real or range(n),key=lambda p:(cs[p],p not in lam,cost[p],-(ph[p] if ph else 0))); p=order[0]
        
        if cs[p]>=10 and ph:                                     # 直進とぶつかる現示しか無い: 短い現示（右折矢印）を延ばして電車も通す
            b=min(range(n),key=lambda q:(cs[q],cost[q],-ph[q]))
            if cs[b]<10:
                p=b; need=14-ph[b]
                if need>0:
                    m=sorted([q for q in range(n) if q!=b],key=lambda q:-ph[q])[:2]
                    for q in m: ph[q]-=need/2
                    ph[b]=14; ph[:]=[int(round(v)) for v in ph]; ph[m[0]]+=120-5*n-sum(ph)
        if cs[p]>=10 and ph and len(ph)<4 and min(cs)>=10:       # どの現示でも直進の車とぶつかる: 電車だけの現示を足す（車はすべて赤）
            need=19; 
            for _ in range(need): ph[max(range(len(ph)),key=lambda q:ph[q])]-=1
            ph.append(14); p=len(ph)-1; n=len(ph); cs.append(0); cost.append(0); print("電車だけの現示",g,ph)
        first=min([c[0] for c in x],default=None); st=[q[0] for q in a if q[1]==p] or [q[0] for q in a]
        stop=min(st) if st else first-7
        if first is not None and (stop>first-3.5 or stop<first-45): stop=first-7
        cen=np.median([c[0] for c in x]) if x else stop+11
        fl="" if cost[p]==0 else "のこり %d"%cost[p]
        log.append((key,round(stop,1),g,p,len(x),cost,sorted(lam),ph,fl)); 
        if not x: continue   # 線路を横切る車が無い: 電車は止まらない
        out.append({"stop":round(max(stop,1),1),"center":round(float(cen),1),"g":g,"ph":p,"judge":round(max(stop,1),1),"x":round(max(c[0] for c in x),1)})
    r["_new"]=out
for q in log: print(*q)
import os
sc=json.load(open(D+"/scene.json")); sc["isects"]=IS; json.dump(sc,open(O+"/scene.json","w"),ensure_ascii=False,separators=(",",":"))
for k in("higashi","higashi_r","seiki","seiki_r"): R[k]["signals"]=R[k].pop("_new")
json.dump(R,open(O+"/routes.json","w",encoding="utf8"),ensure_ascii=False,separators=(",",":"))
