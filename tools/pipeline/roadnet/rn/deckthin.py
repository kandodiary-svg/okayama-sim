"""橋の床版のすぐ下（0.9〜3.3m）を車線が通る所に、床版を薄くする印（bridges.json の th）を付ける: python3 deckthin.py ND [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; from collections import defaultdict
D=sys.argv[1]; T=ln.load(D); J=json.load(open(D+"/bridges.json")); g=defaultdict(list); tot=0
for q in T["lanes"]+T["conns"]:
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),1.)
    for r in np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1): g[(int(r[0]//8),int(r[2]//8))].append(r)
HM=5.0   # 床版の厚み 2m: 下の車線とのすき間が 3m に足りない所
gr=defaultdict(list)
if len(sys.argv)>2 and sys.argv[2].endswith(".json"):      # 線路（jr.json）の上は、レールとのすき間 5m に足りない所
    for l in json.load(open(sys.argv[2]))["lines"]:
        p=np.array(l["p"],float).reshape(-1,3); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),1.)
        for r in np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1): gr[(int(r[0]//8),int(r[2]//8))].append(r)
for k,b in enumerate(J["b"]):
    if b["kind"]=="ramp": continue
    p=np.array(b["p"],float).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; th=[0]*len(p)
    for i in range(len(p)):
        w0,w1=b["wl"][i]/100,b["wr"][i]/100; R=int(max(w0,w1)//8)+1; cx,cz=int(p[i,0]//8),int(p[i,2]//8); Z=[(q,HM) for a in range(-R,R+1) for c in range(-R,R+1) for q in g.get((cx+a,cz+c),())]+[(q,7.) for a in range(-R,R+1) for c in range(-R,R+1) for q in gr.get((cx+a,cz+c),())]
        if not Z: continue
        Q=np.array([q for q,_ in Z]); hm=np.array([m for _,m in Z]); v=Q[:,[0,2]]-p[i,[0,2]]; al=np.abs(v@t[i]); la=v[:,0]*t[i,1]-v[:,1]*t[i,0]; h=p[i,1]-Q[:,1]; th[i]=int(((al<2.6)&(la>-w0-1)&(la<w1+1)&(h>.9)&(h<hm)).any())
    b.pop("th",None)
    if any(th): b["th"]=th; tot+=sum(th); print(k,b["n"],b["kind"],sum(th),"/",len(p),p[th.index(1),[0,2]].round().tolist())
print("薄くする点",tot)
if "fix" in sys.argv: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
