"""車線の下で、路面と路面の間が細く空いている所（0.2〜15m）を探し、帯を足す: python3 slit.py DATA NPZ [fix]"""
import sys,os,json,subprocess,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln
D,NP_=_a[1:3]; W=os.environ.get("SLIT_TMP","/tmp/w/sl"); H=os.path.dirname(os.path.abspath(__file__)); T=ln.load(D); L,C=T["lanes"],T["conns"]; n=len(L); O=[]; Q=[]
for i,q in enumerate(L+C):
    if q.get("na") or i>=n and (L[q["a"]].get("na") or L[q["b"]].get("na")): continue
    p=q["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,d[-1]+.1,.2); O.append(np.stack([np.full(len(t),i),t]+[np.interp(t,d,p[:,k]) for k in range(3)],1))
O=np.vstack(O); O.tofile(W+"/p.f64"); z=np.load(NP_); V=[z["v"][z["m"]<=3].astype(np.float32)]; del z
if os.environ.get("RF"):   # roadfix の帯も、もうある路面として見る
    F=json.load(open(D+"/roadfix.json")); hw=F.get("hw") or 1.6
    for f,A in F["files"].items():
        if f.startswith("road@"):
            for a in A:
                q=np.array(a,float).reshape(-1,3)
                if len(q)<2: continue
                t=np.gradient(q[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; l=np.c_[q[:,0]-t[:,1]*hw,q[:,1],q[:,2]+t[:,0]*hw]; r=np.c_[q[:,0]+t[:,1]*hw,q[:,1],q[:,2]-t[:,0]*hw]; V+=[np.stack([l[:-1],r[:-1],r[1:]],1).astype(np.float32),np.stack([l[:-1],r[1:],l[1:]],1).astype(np.float32)]
np.concatenate(V).tofile(W+"/t.f32"); del V
subprocess.run(["gcc","-O2","-o",W+"/slit",H+"/slit.c","-lm"],check=True); subprocess.run([W+"/slit",W+"/t.f32",W+"/p.f64",W+"/o.u8"],check=True); o=np.fromfile(W+"/o.u8",np.uint8)
m=o>0; b=np.r_[True,(m[1:]!=m[:-1])|(O[1:,0]!=O[:-1,0])]; s=np.nonzero(b)[0]; e=np.r_[s[1:],len(m)]; R=[(a,c) for a,c in zip(s,e) if m[a]]; ln_=np.array([(c-a)*.2 for a,c in R]); big=np.array([(L[int(O[a,0])] if O[a,0]<n else L[C[int(O[a,0])-n]["a"]])["c"] in "tps" for a,_ in R])
up=np.array([(o[a:c]==2).mean()>.5 for a,c in R])
for nm,k in(("大通り",big),("細い道",~big)): print(nm,"空いている所",int(k.sum()),"合わせて m",round(ln_[k].sum()),"うち近くに別の高さの路面",int((k&up).sum()),"長さの分布",np.percentile(ln_[k],[25,50,75,95]).round(1).tolist() if k.any() else "")
if len(_a)>3 and _a[3]=="fix":
    F=json.load(open(D+"/roadfix.json")); seen=set(); nn=0
    for (a,c),l,u in zip(R,ln_,up):
        if u or l>15: continue
        i=int(O[a,0]); q=(L+C)[i]["p"] if False else (L[i] if i<n else C[i-n])["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,[0,2]],axis=0).T))]; s0=max(0,O[a,1]-.6); s1=min(d[-1],O[c-1,1]+.6); t=np.linspace(s0,s1,max(2,int(np.ceil((s1-s0)/2))+1)); P=np.stack([np.interp(t,d,q[:,k]) for k in range(3)],1); k={(int(round(x/1.2)),int(round(zz/1.2))) for x,_,zz in O[a:c,2:5]}
        if len(k&seen)>.6*len(k): continue
        seen|=k; r=[]
        for x,y,zz in P: r+=[round(float(x),2),round(float(y)-.02,2),round(float(zz),2)]
        F["files"].setdefault(f"road@{int(np.floor(P[0,0]/800)) if False else int(P[0,0]//800)}_{int(P[0,2]//800)}",[]).append(r); nn+=1
    print("足した帯",nn); json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
json.dump([[int(O[a,0]),round(float(l),1),bool(u),*O[(a+c)//2,2:5].round(1).tolist()] for (a,c),l,u in zip(R,ln_,up)],open(W+"/r.json","w"))
