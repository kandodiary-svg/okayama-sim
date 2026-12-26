"""信号の調べ: python3 sigaudit.py データのフォルダ [元の版なら old]"""
import json,sys,numpy as np,math
from collections import Counter,defaultdict
import ln,tl
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; I=json.load(open(D+"/scene.json"))["isects"]; SG=json.load(open(D+"/signals.json")); CY=120
def wins(g,ph,ar=None):
    X=I[g]; ph_=X.get("phs")
    def w(p):
        if ph_: 
            if p>=len(ph_): return None
            a=sum(q+5 for q in ph_[:p]); return a,a+ph_[p]
        a,b=[(0,62),(67,115)][min(p,1)] if False else ((0,62) if p==0 else (67,67+48)); return a,b
    r=[w(ph)]+([w(ar)] if ar is not None else []); return [((a-X["off"])%CY,(b-a)) for a,b in [q for q in r if q]]
def green(g,ph,ar): 
    m=np.zeros(CY*2,bool)
    for a,d in wins(g,ph,ar): 
        for k in range(int(d*2)): m[int((a*2+k)%(CY*2))]=True
    return m
GR={}
def G(s): k=(s["g"],s["ph"],s.get("ar")); GR.setdefault(k,None); 
def gm(s):
    k=(s["g"],s["ph"],s.get("ar"))
    if GR.get(k) is None: GR[k]=green(*k)
    return GR[k]
def seg(a,b,c,d):
    r=(b-a); s=(d-c); den=r[0]*s[1]-r[1]*s[0]
    if abs(den)<1e-9: return False
    t=((c-a)[0]*s[1]-(c-a)[1]*s[0])/den; u=((c-a)[0]*r[1]-(c-a)[1]*r[0])/den; return 0<t<1 and 0<u<1
def cross(p,q):
    p=p[:,[0,2]][::2] if len(p)>6 else p[:,[0,2]]; q=q[:,[0,2]][::2] if len(q)>6 else q[:,[0,2]]
    if p[:,0].min()>q[:,0].max() or q[:,0].min()>p[:,0].max() or p[:,1].min()>q[:,1].max() or q[:,1].min()>p[:,1].max(): return False
    return any(seg(p[i],p[i+1],q[j],q[j+1]) for i in range(len(p)-1) for j in range(len(q)-1))
cell=defaultdict(list); S=[(i,c) for i,c in enumerate(C) if L[c["a"]].get("sig")]
for i,c in S:
    m=c["p"][len(c["p"])//2]; cell[(int(m[0]//40),int(m[2]//40))].append(i)
st=Counter(); ex=defaultdict(list); KR={"s":"直進","l":"左折","r":"右折"}
for i,c in S:
    m=c["p"][len(c["p"])//2]; k0=(int(m[0]//40),int(m[2]//40))
    for dx in(-1,0,1):
        for dz in(-1,0,1):
            for j in cell[(k0[0]+dx,k0[1]+dz)]:
                if j<=i: continue
                d=C[j]
                if d["a"]==c["a"] or abs(c["p"][:,1].mean()-d["p"][:,1].mean())>2.5: continue
                a,b=L[c["a"]]["sig"],L[d["a"]]["sig"]; o=(gm(a)&gm(b)).sum()/2
                if o<1 or not cross(c["p"],d["p"]): continue
                kk="".join(sorted(c["k"]+d["k"])); ha=c["p"][1]-c["p"][0]; hb=d["p"][1]-d["p"][0]; opp=(ha[0]*hb[0]+ha[2]*hb[2])/(np.linalg.norm(ha[[0,2]])*np.linalg.norm(hb[[0,2]])+1e-9)
                R_,O_=(c,d) if c["k"]=="r" else (d,c); hr=(R_["p"][1]-R_["p"][0])[[0,2]]; ho=(O_["p"][-1]-O_["p"][-2])[[0,2]]; opp=min(opp,opp if (hr@ho)/(np.linalg.norm(hr)*np.linalg.norm(ho)+1e-9)>-.8 else -1.0)
                nm="交わる直進どうしが同時に青" if kk=="ss" else "向かい合う右折と直進・左折（ゆずって曲がる）" if "r" in kk and opp<-0.6 else "同時に青で交わる（その他 "+"と".join(KR.get(x,x) for x in kk)+"）"
                if a["g"]!=b["g"]: nm+="・別の信号"
                st[nm]+=1; ex[nm].append((round(m[0]),round(m[2]),a["g"],a["ph"],b["g"],b["ph"],c["a"],c["b"],c["k"],d["a"],d["b"],d["k"],"同じ口" if L[c["a"]]["fr"]==L[d["a"]]["fr"] and L[c["a"]]["to"]==L[d["a"]]["to"] else "別の口"))
# 灯器
by=defaultdict(list)
for s in SG: by[(s["g"],s["ph"])].append(s)
for i,l in enumerate(L):
    s=l.get("sig")
    if not s: continue
    st["信号のある車線"]+=1; p=l["p"]; h=p[-1]-p[max(0,len(p)-3)]; h=h[[0,2]]/(np.linalg.norm(h[[0,2]])+1e-9); g=[q for q in by.get((s["g"],s["ph"]),[]) if q["dx"]*h[0]+q["dz"]*h[1]>0.7 and math.hypot(q["sx"]-p[-1][0],q["sz"]-p[-1][2])<60]
    if not g:
        n="自分の方を向いた灯器の無い車線"; st[n]+=1; ex[n].append((round(p[-1][0]),round(p[-1][2]),s["g"],s["ph"]))
        if any(q["g"]==s["g"] and q["dx"]*h[0]+q["dz"]*h[1]>0.7 for q in SG if q["g"]==s["g"]): st["うち灯器と現示が食い違う"]+=1
    if s.get("ar") is not None and not any(q.get("ar")==s["ar"] for q in g): st["右折矢印の灯が無い右折車線"]+=1
print(json.dumps(st,ensure_ascii=False,indent=0)); [print(k,len(v),v[:8]) for k,v in ex.items()]
