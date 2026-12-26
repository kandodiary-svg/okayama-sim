"""電車の信号の現示を選び直す: 電車が交差点を渡る間に、まっすぐ・左へ進む車の青、右折の矢印の青、線路を渡る人の青が重ならない現示へ。
丸い青で対向を待って曲がる右折は重なってよい（電車を待つ）。柳川では、曲がる清輝橋線とまっすぐの東山線を別の現示のままにする: python3 tramph.py DATA(routes/traffic/scene/peds のある所) [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=_a[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; n=len(L); I=json.load(open(D+"/scene.json"))["isects"]; RF=D+"/routes.json"; raw=open(RF,encoding="utf-8").read(); R=json.loads(raw); PJ=json.load(open(D+"/peds.json")); mx=set(PJ.get("mx") or [])
le=lambda p:float(np.hypot(*np.diff(p[:,[0,2]],axis=0).T).sum())
def rs(p,st=.5):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; k=max(2,int(d[-1]/st)+1); u=np.linspace(0,d[-1],k); return np.stack([np.interp(u,d,p[:,c]) for c in range(3)],1)
inn=defaultdict(list)
for j,c in enumerate(C):
    if not(c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na")): inn[c["b"]].append(j)
def srcs(e):   # その線へ来る信号と、信号を出た後の曲がり方
    out=set(); st=[(e,0,"s")]; seen=set()
    while st:
        e,d,k=st.pop()
        if (e,k) in seen or d>4: continue
        seen.add((e,k))
        if e<n: st+=[(n+j,d,k) for j in inn[e]]
        else:
            c=C[e-n]; a=c["a"]; s=L[a].get("sig"); k2=c["k"] if c["k"]!="s" else k
            if s: out.add((s["g"],s["ph"],s.get("ar",s.get("a2")),a,c["k"],k2))
            elif le(L[a]["p"])<30: st.append((a,d+1,k2))
    return out
E=[(i,l["p"]) for i,l in enumerate(L) if not l.get("na") and le(l["p"])<60]+[(n+j,c["p"]) for j,c in enumerate(C) if not(c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na"))]
bb=np.array([[p[:,0].min(),p[:,0].max(),p[:,2].min(),p[:,2].max()] for _,p in E]); ch=0; left=[]
PE=defaultdict(list)
if len(I[198]["phs"])==2 and abs(I[198]["x"]-1005)<8:   # 西大寺町の角: 電車だけが進む時間を作る（人・車の青は 42 秒と 45 秒）
    I[198]["phs"]=[42,45,18]
    if len(_a)>2: S0=json.load(open(D+"/scene.json")); S0["isects"][198]["phs"]=[42,45,18]; json.dump(S0,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":"))
for i,e in enumerate(PJ["edges"]):
    if e[2]==1 and e[5]>=0 and i not in mx:
        w=np.array(e[8],float).reshape(-1,2); l=np.r_[0,np.cumsum(np.hypot(*np.diff(w,axis=0).T))]; u=np.linspace(0,l[-1],40); PE[e[5]].append((e[6],np.stack([np.interp(u,l,w[:,j]) for j in(0,1)],1)))
for key in("higashi","higashi_r","seiki","seiki_r"):
    r=R[key]; P=np.array(r["track"],float); a=np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,[0,2]],axis=0).T))]; S=r["signals"]
    for k,s in enumerate(S):
        e=min(s["stop"]+75,S[k+1]["stop"] if k+1<len(S) else 1e9); q=np.stack([np.interp(np.arange(s["stop"],e,.5),a,P[:,c]) for c in range(3)],1); g=s["g"]; phs=I[g].get("phs") or [62,48]; bad=defaultdict(set)
        for x in np.nonzero((bb[:,1]>q[:,0].min()-2)&(bb[:,0]<q[:,0].max()+2)&(bb[:,3]>q[:,2].min()-2)&(bb[:,2]<q[:,2].max()+2))[0]:
            i,p=E[x]; w=rs(p); d=np.hypot(w[:,None,0]-q[None,:,0],w[:,None,2]-q[None,:,2])
            if d.min()>.6: continue
            u,v=np.unravel_index(d.argmin(),d.shape)
            if abs(w[u,1]-q[v,1])>3: continue
            t1=w[min(u+2,len(w)-1)]-w[max(u-2,0)]; t2=q[min(v+2,len(q)-1)]-q[max(v-2,0)]
            if abs(t1[0]*t2[0]+t1[2]*t2[2])/(np.hypot(t1[0],t1[2])*np.hypot(t2[0],t2[2])+1e-9)>.985: continue
            for zg,zp,za,ln_,kk,k2 in srcs(i):
                if zg!=g: continue
                if k2!="r": bad[zp].add((ln_,kk))
                if za is not None and k2=="r": bad[za].add((ln_,"矢"))
        for zp,w in PE[g]:
            if np.hypot(w[:,None,0]-q[None,:,0],w[:,None,1]-q[None,:,2]).min()<.6: bad[zp].add("人")
        if s["ph"] not in bad or g==223: continue   # 岡山駅前の出口（223）は、着く電車と出る電車を分けたままにする
        oth={R[o]["signals"][m]["ph"] for o in("higashi","higashi_r","seiki","seiki_r") for m in range(len(R[o]["signals"])) if R[o]["signals"][m]["g"]==g and (o[:3]!=key[:3])} if g==0 else set()
        ok=[p for p in range(len(phs)) if p not in bad and phs[p]>=9 and p not in oth]
        print(key,k,"g",g,"いま",s["ph"],phs,"重なる",sorted(map(str,bad[s["ph"]])),"空いている現示",ok)
        if ok: s["ph"]=max(ok,key=lambda p:phs[p]); ch+=1; print("    →",s["ph"],phs[s["ph"]],"秒")
        else: left.append((key,k,g))
print("変えた",ch,"残り",left)
if len(_a)>2: open(RF,"w",encoding="utf-8").write(json.dumps(R,ensure_ascii=False,separators=(",",":"))+("\n" if raw.endswith("\n") else ""))
