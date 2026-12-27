"""車が通る線が橋の縁（地覆・欄干）の上を通る所: 外に同じ高さの路面が 3.5m 以上続く所は縁を作らず（bridges.json の ol / or）、ほかは橋の幅（wl / wr）を「車線の中心 + 1.4m」まで広げて縁を外へ移す。外側のすぐ下や横に別の車線がある所は広げない: python3 bridgeopen.py DATA SHOWN.npz [fix]"""
import sys,json,collections,numpy as np; A=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,rawroad
D=A[1]; J=json.load(open(D+"/bridges.json")); T=ln.load(D); z=np.load(A[2]); RL=rawroad.Lv(z["v"][(z["m"]==0)|(z["m"]==1)|((z["m"]==2)&(z["k"]==1))]); g=collections.defaultdict(list)
for qi,q in enumerate(T["lanes"]+T["conns"]):
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),.5); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
    for r in a: g[(int(r[0]//4),int(r[2]//4))].append((r[0],r[1],r[2]))
n=wd=no=0; ex=[]
for k,b in enumerate(J["b"]):
    p=np.array(b["p"],float).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; N=len(p)
    for key,wk,sg,rk in(("ol","wl",-1,"rl"),("or","wr",1,"rr")):
        if not b[rk]: continue
        w=np.array(b[wk],float)/100; o=list(b.get(key) or [0]*N); hit=[]; LA=[]
        for i in range(N):      # この点の横にある車線: (外向きの横の距離, 高さの差)
            e=w[i]*sg; x=p[i,0]+t[i,1]*e; zz=p[i,2]-t[i,0]*e; S=[]
            for da in(-1,0,1):
                for db in(-1,0,1):
                    for q in g.get((int(x//4)+da,int(zz//4)+db),()):
                        vx,vz=q[0]-p[i,0],q[2]-p[i,2]
                        if abs(vx*t[i,0]+vz*t[i,1])<1.05: S.append(((vx*t[i,1]-vz*t[i,0])*sg,q[1]-p[i,1]))
            LA.append(np.array(S) if S else np.zeros((0,2)))
            if o[i] or not S: continue
            s=LA[-1]; m=(np.abs(s[:,1])<.9)&(np.abs(s[:,0]-(w[i]-.17))<.55)
            if m.any(): hit.append((i,float(s[m,0].max())))
        if not hit: continue
        add=np.zeros(N); op=0; rs=[]
        for i,s in hit:
            run=9.
            for f in(-.7,0,.7):
                r=0.
                for d in np.arange(.1,3.8,.25):
                    e=(w[i]+d)*sg; h=RL.at(p[i,0]+t[i,1]*e+t[i,0]*f,p[i,2]-t[i,0]*e+t[i,1]*f)
                    if len(h) and (np.abs(h-p[i,1])<.6).any(): r=d
                    elif d-r>.45: break
                run=min(run,r)
            if run>3.4:
                op+=1; n+=1
                for u in(-1,0,1):
                    if 0<=i+u<N: o[i+u]=1
            else: rs.append((i,min(2.,s+1.4-w[i])))
        while rs:
            m=1
            while m<len(rs) and rs[m][0]-rs[m-1][0]<=12: m+=1
            q,rs=rs[:m],rs[m:]; v=max(r for _,r in q); I=np.arange(N); d=np.maximum(0,np.maximum(q[0][0]-I,I-q[-1][0])); c=np.maximum(0,v-.16*d); lim=9.
            for i in np.nonzero(c>0)[0]:      # 外のすぐ下（0.3〜5m 低い）や同じ高さの横に、別の車線がある所
                s=LA[i]
                if len(s):
                    y=(s[:,1]<-.3)&(s[:,1]>-5.2)&(s[:,0]>w[i]-1.); y|=(np.abs(s[:,1])<=.9)&(s[:,0]>w[i]+.45)
                    if y.any(): c[i]=min(c[i],max(0.,float(s[y,0].min())-1.25-w[i]))
            for i in range(1,N): c[i]=min(c[i],c[i-1]+.16)      # 縁の向きの変わり方は 1m に 8cm まで
            for i in range(N-2,-1,-1): c[i]=min(c[i],c[i+1]+.16)
            h=sum(c[i]>.25 for i,_ in q); no+=len(q)-h
            if not h: continue
            wd+=h; add=np.maximum(add,c)
        if op:      # 1〜3 点だけ残る欄干の切れ端もやめる
            i=0
            while i<N:
                if o[i]: i+=1; continue
                j=i
                while j<N and not o[j]: j+=1
                if i>0 and j<N and j-i<=3: o[i:j]=[1]*(j-i)
                i=j
            b[key]=o
        if add.any(): b[wk]=[int(round(x)) for x in (w+add)*100]
        ex.append((k,b["n"],key,"開く",op,"広げる",int((add>0).sum()),round(float(add.max()),2)))
print("縁の上を車線が通る点: 開く",n,"広げる",wd,"そのまま",no); [print(e) for e in ex]
if len(A)>3: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
