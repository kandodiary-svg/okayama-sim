"""絵の停止線を越えて止まる車線の停止位置を、絵の線の手前へ戻す: python3 stopfix.py DATA NPZ [fix]   （NPZ は dec.py が作る、描いている三角形）"""
import sys,json,os; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=_a[1]; z=np.load(_a[2]); m=z["m"]; v=z["v"][m==4]; e=np.stack([v[:,1]-v[:,0],v[:,2]-v[:,1],v[:,0]-v[:,2]],1)[:,:,[0,2]]; l=np.hypot(e[...,0],e[...,1]); i=l.argmax(1); a=np.arange(len(v)); L_=l[a,i]; w=np.abs(e[:,0,0]*e[:,1,1]-e[:,0,1]*e[:,1,0])/np.maximum(L_,1e-6)
k=(L_>1.2)&(w>.25)&(w<.62); v=v[k]; d=(e[a,i]/np.maximum(L_,1e-6)[:,None])[k]; A=v[np.arange(len(v)),i[k]]; L_=L_[k]; ct=v.mean(1); mid=(A[:,[0,2]]+d*L_[:,None]/2)+0; off=((ct[:,[0,2]]-A[:,[0,2]])*np.c_[-d[:,1],d[:,0]]).sum(1); mid+=np.c_[-d[:,1],d[:,0]]*(off*1.5)[:,None]      # 帯の真ん中
H=defaultdict(list)
for q in range(len(v)): H[(int(mid[q,0]//10),int(mid[q,1]//10))].append(q)
MISS=[]; T=ln.load(D); J=json.load(open(D+"/traffic.json")); R=[]; none=0
for li,x in enumerate(T["lanes"]):
    s=x.get("sig")
    if not s: continue
    p=x["p"][:,[0,2]]; w_=p[-1]-p[max(0,len(p)-3)]; p=np.vstack([p,p[-1]+w_/(np.hypot(*w_)+1e-9)*4]); sl=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; u=np.arange(max(0,s["s"]-24),min(sl[-1],s["s"]+4)+.01,.1); P=np.c_[np.interp(u,sl,p[:,0]),np.interp(u,sl,p[:,1])]; y=float(np.interp(s["s"],sl,np.r_[x["p"][:,1],x["p"][-1,1]])); best=None
    c={(int(q[0]//10)+a_,int(q[1]//10)+b_) for q in P[::20] for a_ in(-1,0,1) for b_ in(-1,0,1)}
    if len(P)<2: continue
    t=np.gradient(P,axis=0); t/=np.hypot(*t.T)[:,None]+1e-9
    for g in c:
        for q in H.get(g,()):
            if abs(ct[q,1]-y)>1.5: continue
            r=P-mid[q]; f=np.abs(r@d[q]); h=np.abs(r@np.array([-d[q,1],d[q,0]])); ok=(f<L_[q]/2+.1)
            if not ok.any(): continue
            n=int(np.where(ok,h,99).argmin())
            if h[n]<.12 and abs(t[n]@d[q])<.8 and (best is None or abs(u[n]-s["s"])<abs(best-s["s"])): best=u[n]
    if best is None: none+=1; MISS.append((li,x["c"],np.round(P[-1]).tolist())); continue
    R.append((s["s"]-best,li,x["c"],x["n"],x["k"],s["g"],np.round([np.interp(s["s"],sl,p[:,0]),np.interp(s["s"],sl,p[:,1])]).astype(int).tolist(),best))
R.sort(reverse=True); g=np.array([r[0] for r in R]); print("線が見つかった",len(R),"見つからない",none,"線を 0.3m 以上越えて止まる",int((g>.3).sum()),"1m",int((g>1).sum()),"線の 2.5m 以上手前",int((g<-2.5).sum()))
for r in R[:26]: print("  ",round(r[0],2),*r[1:7])
if len(_a)>3:
    n=0
    for r in R:
        if r[0]>.25: J["lanes"][r[1]]["sig"]["s"]=round(max(.3,r[7]-.35),2); n+=1
    json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":")); print("直した",n)
