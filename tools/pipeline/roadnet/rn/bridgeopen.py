"""車が通る線が橋の縁（地覆・欄干）の上を通る所: 外に同じ高さの路面が 3.5m 以上続く所は縁を作らず（bridges.json の ol / or）、ほかは橋の幅（wl / wr）を「車線の中心 + 1.4m」まで広げて縁を外へ移す。外側のすぐ下や横に別の車線がある所は広げない: python3 bridgeopen.py DATA SHOWN.npz [fix]"""
import sys,json,collections,numpy as np; A=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,rawroad
D=A[1]; J=json.load(open(D+"/bridges.json")); T=ln.load(D); z=np.load(A[2]); RL=rawroad.Lv(z["v"][(z["m"]==0)|(z["m"]==1)|((z["m"]==2)&(z["k"]==1))]); g=collections.defaultdict(list)
for qi,q in enumerate(T["lanes"]+T["conns"]):
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),.5); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
    d_=np.gradient(a[:,[0,2]],axis=0) if len(a)>1 else np.zeros((len(a),2)); d_/=np.hypot(*d_.T)[:,None]+1e-9
    for r,e_ in zip(a,d_): g[(int(r[0]//4),int(r[2]//4))].append((r[0],r[1],r[2],e_[0],e_[1]))
n=wd=no=0; LEFT=[]; ex=[]
for k,b in enumerate(J["b"]):
    p=np.array(b["p"],float).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; N=len(p)
    for key,wk,sg,rk in(("ol","wl",-1,"rl"),("or","wr",1,"rr")):
        if not b[rk]: continue
        w=np.array(b[wk],float)/100; o=list(b.get(key) or [0]*N); hit=[]; LA=[]; o0=list(o)
        for i in range(N):      # この点の横にある車線: (外向きの横の距離, 高さの差)
            e=w[i]*sg; x=p[i,0]+t[i,1]*e; zz=p[i,2]-t[i,0]*e; S=[]
            for da in(-1,0,1):
                for db in(-1,0,1):
                    for q in g.get((int(x//4)+da,int(zz//4)+db),()):
                        vx,vz=q[0]-p[i,0],q[2]-p[i,2]
                        if abs(vx*t[i,0]+vz*t[i,1])<1.05: S.append(((vx*t[i,1]-vz*t[i,0])*sg,q[1]-p[i,1],abs(q[3]*t[i,1]-q[4]*t[i,0])))
            LA.append(np.array(S) if S else np.zeros((0,3)))
            if o[i] or not S: continue
            s=LA[-1]; m=(np.abs(s[:,1])<.9)&(s[:,0]-(w[i]-.17)<.55)&(s[:,0]-(w[i]-.17)>-1.05)
            if m.any(): hit.append((i,float(s[m,0].max()),bool((s[m,2]>.5).any())))
        if not hit: continue
        add=np.zeros(N); op=0; rs=[]
        for i,s,tr in hit:
            run=9.
            for f in(-.7,0,.7):
                r=0.
                for d in np.arange(.1,3.8,.25):
                    e=(w[i]+d)*sg; h=RL.at(p[i,0]+t[i,1]*e+t[i,0]*f,p[i,2]-t[i,0]*e+t[i,1]*f)
                    if len(h) and (np.abs(h-p[i,1])<.6).any(): r=d
                    elif d-r>.45: break
                run=min(run,r)
            if run>3.4 or tr:   # 縁を横切る線（枝道の出入り）がある所も開く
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
            h=0
            for i,r_ in q:
                if c[i]>=r_-.05 : h+=1; continue      # 車体（半幅 0.95m）が縁石に当たらない所まで広がった
                sv=w[i]+r_-1.4 if r_<2 else 9.
                S_=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; nr=min([S_[i],S_[-1]-S_[i]]+[abs(S_[i]-S_[u]) for u in range(N) if o0[u]])
                if sv+.95>w[i]+c[i]-.4:
                    if nr<6 or sv+.95-(w[i]+c[i]-.4)>.6: op+=1; o[max(0,i-1):i+2]=[1]*len(o[max(0,i-1):i+2])   # 広げられない所のうち、橋の端や、もう縁の無い所のすぐ横は、縁を作らない
                    else: no+=1; LEFT.append((k,b["n"],key,p[i,[0,2]].round().tolist(),round(sv+.95-(w[i]+c[i]-.4),2)))
                elif c[i]>.05: h+=1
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
print(len(LEFT),LEFT[:60]); print("縁の上を車線が通る点: 開く",n,"広げる",wd,"そのまま",no); [print(e) for e in ex]
if len(A)>3: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
