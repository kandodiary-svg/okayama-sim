"""停止線が横断歩道の縞に重なる車線を探し、縞の 1m 手前まで下げる: python3 zebstop.py DATA stop.json（後で stopmove.py を動かす）"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np,marksio; from collections import defaultdict
D=_a[1]; J=json.load(open(D+"/traffic.json")); T=ln.load(D); L=T["lanes"]; A=marksio.load(D); al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
E=np.roll(A,-1,1)-A; el=np.hypot(E[...,0],E[...,2]); k=el.argmax(1); r=np.arange(len(A)); ML=el[r,k]; wd=np.abs(E[:,0,0]*E[:,1,2]-E[:,0,2]*E[:,1,0])/np.maximum(ML,1e-6); dr=E[r,k][:,[0,2]]/np.maximum(ML,1e-6)[:,None]; ce=A.mean(1); cell=defaultdict(list)
Z=(wd>.3)&(wd<.62)&(ML>1.5)&(ML<6.5)
for i in np.nonzero(Z)[0]: cell[(int(ce[i,0]//10),int(ce[i,2]//10))].append(i)
mv=[]; hits=[]
for i,l in enumerate(L):
    s=l.get("sig")
    if not s or l.get("na"): continue
    p=l["p"]; d=al(p); f=lambda u:np.array([np.interp(u,d,p[:,k]) for k in range(3)]); u=s["s"]; best=None
    for t in np.arange(0,14,.25):
        q=f(u-t); 
        if u-t<3: best=None; break
        v=(q-f(max(0,u-t-1.5)))[[0,2]]; v/=np.hypot(*v)+1e-9; n=np.array([-v[1],v[0]]); C=[j for a in(-1,0,1) for b in(-1,0,1) for j in cell.get((int(q[0]//10)+a,int(q[2]//10)+b),()) if abs(ce[j,1]-q[1])<2 and abs(dr[j]@v)>.55]
        if C:
            V=A[C][:,:,[0,2]]-q[[0,2]]; S=V@v; W=V@n; hit=(S.max(1)>-.2)&(S.min(1)<(.75 if t==0 else 1.4))&(W.max(1)>-1.2)&(W.min(1)<1.2)
            if hit.any(): best=t+.25; continue
        break
    if best: hits.append((i,l["c"],round(best,1),np.round(f(u)[[0,2]]).tolist())); w=f(u-best); mv.append([i,round(best,2),*f(u)[[0,2]].round(2).tolist(),*w[[0,2]].round(2).tolist()]); J["lanes"][i]["sig"]["s"]=round(u-best,2)
print("縞に重なる停止線",len(hits),hits[:40])
if len(_a)>2: json.dump(json.load(open(_a[2]))+mv,open(_a[2],"w")); json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
