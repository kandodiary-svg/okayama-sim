"""橋の床版が、となりを走る低い道の車線の上へ張り出す所で、床版の幅をつめる: python3 decktrim.py ND [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND=sys.argv[1]; T=ln.load(ND); L=T["lanes"]; P=[]
for kd in("lanes","conns"):
    for l in T[kd]:
        if l.get("na"): continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]<.5: continue
        t=np.arange(0,s[-1],1.); P.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1))
P=np.vstack(P); B=json.load(open(ND+"/bridges.json")); tot=0; R=[]; SK=[]; NO=0
for bi,b in enumerate(B["b"]):
    p=np.array(b["p"]).reshape(-1,3); n=len(p); g=np.gradient(p[:,[0,2]],axis=0); g/=np.hypot(*g.T)[:,None]+1e-9; w=max(max(b["wl"]),max(b["wr"]))/100
    q=P[(P[:,0]>p[:,0].min()-w-3)&(P[:,0]<p[:,0].max()+w+3)&(P[:,2]>p[:,2].min()-w-3)&(P[:,2]<p[:,2].max()+w+3)]
    if not len(q): continue
    lim=np.full((n,2),99.); own=np.zeros((n,2)); OW=np.zeros((n,2))
    for i in range(n):
        d=q-p[i]; al=d[:,0]*g[i,0]+d[:,2]*g[i,1]; m=np.abs(al)<1.6; e=q[m]; la=d[m,0]*-g[i,1]*-1*-1+d[m,2]*g[i,0]   # 左が正: d = dx*(-tz)+dz*tx
        dy=e[:,1]-p[i,1]; o=np.abs(dy)<.3
        for sd,sg in((0,1),(1,-1)):
            x=la*sg; low=np.sort(x[(dy<-.3)&(dy>-2.6)&(x>0)]); a=x[o&(x>0)]; OW[i,sd]=max([v+1.8 for v in x[(np.abs(dy)<.3)&(x>0)] if v<b["wl" if sd==0 else "wr"][i]/100]+[0])
            for c in low:   # いちばん内側の低い車線。それより内側に、この橋の車線がある所まで
                w=a[a<c-.8]; ow=w.max()+1.8 if len(w) else 0; al_=a[np.abs(a-c)<.8]
                if len(al_): continue
                lim[i,sd]=max(c-1.6,ow,.5); break
    lim=np.minimum(lim,np.minimum(np.vstack([lim[1:],lim[-1:]])+.6,np.vstack([lim[:1],lim[:-1]])+.6)); lim=np.maximum(lim,np.maximum(OW,np.maximum(np.vstack([OW[1:],OW[-1:]]),np.vstack([OW[:1],OW[:-1]])))); lim[lim>90]=99
    for sd,k in((0,"wl"),(1,"wr")):
        W=np.array(b[k],float)/100; c=lim[:,sd]<W-.15
        if not c.any(): continue
        nw=np.minimum(W,lim[:,sd]); R.append((bi,b["n"],k,int(c.sum()),round(float((W-nw).max()),1),p[c.argmax(),[0,2]].round().tolist())); tot+=int(c.sum())
        if "fix" in sys.argv:
            b[k]=[int(round(v*100)) for v in nw];
            O_=b.get("ol" if sd==0 else "or") or [0]*n      # つめた縁が、同じ高さの車線を横切る所には、縁石と柵を立てない
            for i in range(n):
                if not c[max(0,i-1):i+2].any(): continue
                d=q-p[i]; al=d[:,0]*g[i,0]+d[:,2]*g[i,1]; m=(np.abs(al)<4)&(np.abs(d[:,1])<.9); x=(-d[m,0]*g[i,1]+d[m,2]*g[i,0])*(1 if sd==0 else -1)
                if ((x>nw[i]-1.7)&(x<nw[i]+1.7)).any(): O_[i]=1; NO+=1
            b["ol" if sd==0 else "or"]=O_
            s_=b.get("sl" if sd==0 else "sr")
            if s_: 
                for i in np.nonzero(c)[0]: s_[i]=0
        if "fix" in sys.argv:   # 床版の縁の下から、低い道の車線の横まで、低い道の高さの板を敷く（地面までの穴が見えていた）
            nw_=nw; ss=[]
            for i in range(n-1):
                if not(c[i] or c[i+1]): continue
                m=max(1,int(np.ceil(np.hypot(*(p[i+1]-p[i])[[0,2]])/2.)))
                for u in range(m+(1 if i==n-2 or not(i+2<n and (c[i+1] or c[i+2])) else 0)):
                    f=u/m; a=p[i]*(1-f)+p[i+1]*f; t=g[i]*(1-f)+g[i+1]*f; t/=np.hypot(*t); w_=nw_[i]*(1-f)+nw_[i+1]*f; sg=1 if sd==0 else -1; d=q-a; al=d[:,0]*t[0]+d[:,2]*t[1]; x=sg*(-d[:,0]*t[1]+d[:,2]*t[0]); h=(np.abs(al)<1.6)&(d[:,1]<-.3)&(d[:,1]>-2.6)&(x>w_-.8)&(x<w_+8)
                    if not h.any(): ss.append(None); continue
                    k_=np.nonzero(h)[0][x[h].argmin()]; x1=x[k_]-1.25; yy=float(q[k_,1])-.04
                    if x1<w_-.35: ss.append(None); continue
                    N_=np.array([-t[1],0,t[0]])*sg; A_=a+N_*(w_-.5); C_=a+N_*x1; A_[1]=C_[1]=yy; ss.append((A_,C_))
            for a,b2 in zip(ss[:-1],ss[1:]):
                if a and b2 and np.hypot(*(a[0]-b2[0])[[0,2]])<4: SK.append((a[0],b2[0],b2[1],a[1]) if sd==0 else (a[1],b2[1],b2[0],a[0]))
print("縁石を立てない点",NO); print("つめる所",tot,"橋",len(R)); [print(r) for r in sorted(R,key=lambda r:-r[3])[:40]]
if "fix" in sys.argv: json.dump(B,open(ND+"/bridges.json","w"),ensure_ascii=False,separators=(",",":"))

if "fix" in sys.argv and SK:
    F=json.load(open(ND+"/roadfix.json")); S=json.load(open(ND+"/scene.json")); tiles={f[5:] for f in S["files"] if f.startswith("road@")}; k=0
    for w in SK:
        t="%d_%d"%(w[0][0]//800,w[0][2]//800)
        if t not in tiles: continue
        ox,oz=int(w[0][0]//800)*800+400,int(w[0][2]//800)*800+400; e=[(int(round((x-ox)*100)),int(round(y*1000)),int(round((z-oz)*100))) for x,y,z in w]; F["kq"].setdefault("road@"+t,[]).extend(list(e[0])+[v-u for s in e[1:] for v,u in zip(s,e[0])]); k+=1
    json.dump(F,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("縁の下の板",k)
