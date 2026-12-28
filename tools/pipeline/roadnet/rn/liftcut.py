"""持ち上げた道の下敷きの板（lift.json の decks）が、前は橋の床に隠れていて、今は低い道の車線の上へ見える所で、板の幅をつめる: python3 liftcut.py ND S0.npz S1.npz [fix]（islandcut.py と同じ見つけ方）"""
import sys,os,json,numpy as np; H="/home/claude/tl/rn/islandcut.py"; src=open(H).read(); a_=sys.argv; sys.argv=[a_[0]]+a_[1:4]; exec(src[:src.index("FO=[tuple")]); sys.argv=a_; C=t[u].mean(1)
J=json.load(open(ND+"/lift.json")); n=0; W=[]
for q in J["decks"]:
    p=np.array(q["p"],float).reshape(-1,3); w=q.get("w") or [q["hw"]]*len(p); lo,hi=p.min(0)-3,p.max(0)+3; e=C[((C>lo)&(C<hi)).all(1)]
    if not len(e): continue
    ch=False
    for i in range(len(p)):
        d=np.hypot(e[:,0]-p[i,0],e[:,2]-p[i,2]); m=(d<w[i]+.9)&(np.abs(e[:,1]-p[i,1])<.7)
        if not m.any(): continue
        k=g(np.array([p[i,0]+a*3 for a in(-1,0,1) for b in(-1,0,1)]),np.array([p[i,2]+b*3 for a in(-1,0,1) for b in(-1,0,1)])); r=np.concatenate([P[np.searchsorted(pk,v):np.searchsorted(pk,v,"right")] for v in np.unique(k)]); dy=p[i,1]-r[:,1]; dd=np.hypot(r[:,0]-p[i,0],r[:,2]-p[i,2]); own=((np.abs(dy)<.2)&(dd<1.2)).any(); l=(dy>.22)&(dy<2.6)&(dd<w[i]+1.4)
        if own or not l.any(): 
            if not own and m.any(): nw=.05
            else: continue
        else: nw=max(.05,float(dd[l].min())-1.4)
        if nw<w[i]-.05: w[i]=round(nw,2); n+=1; ch=True; W.append((round(p[i,0]),round(p[i,2])))
    if ch: q["w"]=w
print("つめた板の点",n,W[::max(1,len(W)//16)])
if "fix" in sys.argv: json.dump(J,open(ND+"/lift.json","w"),ensure_ascii=False,separators=(",",":"))
