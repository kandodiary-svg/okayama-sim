"""高さを動かした後、床版の下のすき間が前よりせまくなった所（床版の厚み 2m で、下の車線と 3.9m に足りない・レールと 5m に足りない）だけ、床版を薄くする印（th）を足す: python3 deckthin2.py 前のND ND jr.json [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; from collections import defaultdict
def hs(D,rail):
    J=json.load(open(D+"/bridges.json")); T=ln.load(D); L=T["lanes"]; g=defaultdict(list)
    X=[l["p"] for l in json.load(open(rail))["lines"]] if rail else None
    if rail: X=[np.array(p,float).reshape(-1,3) for p in X]
    else: X=[q["p"] for k in("lanes","conns") for q in T[k] if not q.get("na") and not(k=="conns" and (L[q["a"]].get("na") or L[q["b"]].get("na")))]
    for p in X:
        s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),1.)
        for r in np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1): g[(int(r[0]//8),int(r[2]//8))].append(r)
    out=[]
    for b in J["b"]:
        p=np.array(b["p"],float).reshape(-1,3); h=np.full(len(p),99.); out.append(h)
        if b["kind"]=="ramp" or len(p)<2: continue
        t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9
        for i in range(len(p)):
            w0,w1=b["wl"][i]/100,b["wr"][i]/100; R=int(max(w0,w1)//8)+1; cx,cz=int(p[i,0]//8),int(p[i,2]//8); Q=[q for a in range(-R,R+1) for c in range(-R,R+1) for q in g.get((cx+a,cz+c),())]
            if not Q: continue
            Q=np.array(Q); v=Q[:,[0,2]]-p[i,[0,2]]; al=np.abs(v@t[i]); la=v[:,0]*t[i,1]-v[:,1]*t[i,0]; d=p[i,1]-Q[:,1]; m=(al<2.6)&(la>-w0-1)&(la<w1+1)&(d>1.2)
            if m.any(): h[i]=d[m].min()
    return J,out
A,D,RJ=sys.argv[1:4]; _,a=hs(A,None); J,b=hs(D,None); _,ar=hs(A,RJ); _,br=hs(D,RJ); n=0
for k,q in enumerate(J["b"]):
    m=((b[k]<a[k]-.12)&(b[k]<5.9))|((br[k]<ar[k]-.05)&(br[k]<7)); th=q.get("th") or [0]*len(m); m&=np.array(th)==0
    if m.any(): m=m|np.r_[m[1:],False]|np.r_[False,m[:-1]]; q["th"]=[int(u or v) for u,v in zip(th,m)]; n+=int(m.sum()); print(k,q["n"],int(m.sum()),np.array(q["p"]).reshape(-1,3)[m.argmax(),[0,2]].round().tolist())
print("足した印",n)
if "fix" in sys.argv: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
