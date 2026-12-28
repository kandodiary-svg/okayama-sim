"""橋の歩道の縁石（bridges.json の sl / sr）が、車の走る帯（車線の中心から 1.25m）にかかる所を外へ寄せる。寄せて歩道が 0.7m より細くなる所は歩道をやめる: python3 deckkerb.py ND [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; from collections import defaultdict
D=sys.argv[1]; T=ln.load(D); J=json.load(open(D+"/bridges.json")); g=defaultdict(list); n=m=0; ex=[]
for q in T["lanes"]+T["conns"]:
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,max(s[-1],.6),.5)
    a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); d=np.gradient(a[:,[0,2]],axis=0); d/=np.hypot(*d.T)[:,None]+1e-9
    for r in np.c_[a,d]: g[(int(r[0]//8),int(r[2]//8))].append(r)
for k,b in enumerate(J["b"]):
    p=np.array(b["p"],float).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; N=len(p)
    for key,wk,sg in(("sl","wl",-1),("sr","wr",1)):
        S=np.array(b.get(key) or [0]*N,float)/100; W=np.array(b[wk],float)/100
        if not (S>0).any(): continue
        need=np.zeros(N)
        for i in range(N):
            if S[i]<=0: continue
            R=int(W[i]//8)+1; cx,cz=int(p[i,0]//8),int(p[i,2]//8); Q=[q for a in range(-R,R+1) for c in range(-R,R+1) for q in g.get((cx+a,cz+c),())]
            if not Q: continue
            Q=np.array(Q); v=Q[:,[0,2]]-p[i,[0,2]]; al=np.abs(v@t[i]); la=(v[:,0]*t[i,1]-v[:,1]*t[i,0])*sg; ok=(al<1.3)&(np.abs(Q[:,1]-p[i,1])<.9)&(la>0)&(la<W[i]-.2)&(np.abs(Q[:,3:]@t[i])>.93)&(la+1.25-S[i]<1.6)
            if ok.any(): need[i]=la[ok].max()+1.25
        up=np.where(S>0,np.maximum(0,need-S),0); 
        if up.max()<.03: continue
        for i in range(1,N): up[i]=max(up[i],up[i-1]-.12)
        for i in range(N-2,-1,-1): up[i]=max(up[i],up[i+1]-.12)
        S2=np.where(S>0,S+up,0); off=(S2>0)&(up>.03)&(W-S2<.4+.4); m+=int(off.sum()); n+=int((up>.03).sum()); S2[off]=0; ex.append((k,b["n"],key,round(float(up.max()),2),int(off.sum()))); b[key]=[int(round(x*100)) for x in S2]
print("縁石を外へ寄せた点",n,"歩道をやめた点",m); print(ex)
if "fix" in sys.argv: json.dump(J,open(D+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))
