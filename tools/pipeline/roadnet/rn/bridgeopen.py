"""車が通る線が橋の縁（地覆・欄干）の上を通る所: 外に同じ高さの路面が 3.5m 以上続く所は縁を作らず（bridges.json の ol / or）、すぐ路面が終わる所は橋の幅（wl / wr）を路面の端まで広げて、縁を外へ移す: python3 bridgeopen.py DATA SHOWN.npz [fix]"""
import sys,json,collections,numpy as np; A=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln
D=A[1]; J=json.load(open(D+"/bridges.json")); T=ln.load(D); z=np.load(A[2]); sys.path[:0]=["/home/claude/tl/rn"]; import rawroad; RL=rawroad.Lv(z["v"][(z["m"]==0)|(z["m"]==1)|((z["m"]==2)&(z["k"]==1))]); g=collections.defaultdict(list)
for q in T["lanes"]+T["conns"]:
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),.5); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
    for r in a: g[(int(r[0]//2),int(r[2]//2))].append(r)
n=wd=no=0; ex=[]
for k,b in enumerate(J["b"]):
    p=np.array(b["p"],float).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; c0=n
    for key,w,sg,r in(("ol",b["wl"],-1,"rl"),("or",b["wr"],1,"rr")):
        if not b[r]: continue
        o=list(b.get(key) or [0]*len(p)); hit=[]
        for i in range(len(p)):
            if o[i]: continue
            m=False
            for f in(-1,0,1):
                e=(w[i]/100-.17)*sg; x=p[i,0]+t[i,1]*e+t[i,0]*f; z=p[i,2]-t[i,0]*e+t[i,1]*f
                for da in(-1,0,1):
                    for db in(-1,0,1):
                        for q in g.get((int(x//2)+da,int(z//2)+db),()):
                            if np.hypot(q[0]-x,q[2]-z)<.55 and abs(q[1]-p[i,1])<.9: m=True
            if m: hit.append(i)
        if not hit: continue
        W=np.array(w,float); add=np.zeros(len(p)); op=0; rs=[]
        for i in hit:
            run=9.
            for f in(-.7,0,.7):
                r=0.
                for d in np.arange(.1,3.8,.25):
                    e=(w[i]/100+d)*sg; h=RL.at(p[i,0]+t[i,1]*e+t[i,0]*f,p[i,2]-t[i,0]*e+t[i,1]*f)
                    if len(h) and (np.abs(h-p[i,1])<.6).any(): r=d
                    elif d-r>.45: break
                run=min(run,r)
            if run>3.4:
                op+=1; n+=1
                for u in(-1,0,1):
                    if 0<=i+u<len(o): o[i+u]=1
            elif run>=.4: wd+=1; rs.append((i,run))
            else: no+=1
        # 続いた所（間が 24m まで）は同じ幅だけ広げる（点ごとに変えると、縁がでこぼこになる）。両端は 1m に 8cm ずつ細める
        while rs:
            m=1
            while m<len(rs) and rs[m][0]-rs[m-1][0]<=12: m+=1
            q,rs=rs[:m],rs[m:]; v=np.percentile([r for _,r in q],70)-.05; I=np.arange(len(p)); d=np.maximum(0,np.maximum(q[0][0]-I,I-q[-1][0])); add=np.maximum(add,np.maximum(0,v*100-16*d))
        if op: b[key]=o
        if add.any(): b["w"+("l" if sg<0 else "r")]=[int(round(v)) for v in W+add]
        ex.append((k,b["n"],key,"開く",op,"広げる",int((add>0).sum()),round(add.max()/100,2)))
print("縁の上を車線が通る点: 開く",n,"広げる",wd,"そのまま",no); [print(e) for e in ex]
if len(A)>3: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
