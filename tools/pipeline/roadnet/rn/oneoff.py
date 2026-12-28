"""高さがおかしい線を、番号と高さの折れ線で直し、板を敷く: python3 oneoff.py ND JSON fix  JSON=[{"i":線の番号,"y":[[割合0〜1,高さ],...]}]（間はまっすぐつなぐ。端は今のまま）"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln; from lnio import save
ND,A=sys.argv[1:3]; J=json.load(open(ND+"/traffic.json")); T=ln.load(ND); n0=len(J["lanes"]); O={}; R=json.load(open(ND+"/roadfix.json")); k=0
for q in json.load(open(A)):
    kd,j=("lanes",q["i"]) if q["i"]<n0 else ("conns",q["i"]-n0); p=T[kd][j]["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1],1.5); t=np.r_[t,s[-1]] if s[-1]-t[-1]>.3 else np.r_[t[:-1],s[-1]]
    r=np.stack([np.interp(t,s,p[:,c]) for c in range(3)],1); y=[[0,p[0,1]]]+q["y"]+[[1,p[-1,1]]]; o=r[:,1].copy(); r[:,1]=np.interp(t/s[-1],[a for a,_ in y],[b for _,b in y]); O[(kd,j)]=r; print(q["i"],o.round(1).tolist(),r[:,1].round(1).tolist())
    v=np.gradient(r[:,[0,2]],axis=0); v/=np.hypot(*v.T)[:,None]
    for a in range(len(r)-1):
        if max(abs(o[a]-r[a,1]),abs(o[a+1]-r[a+1,1]))<.1: continue
        w=[]
        for b,g in((a,-1),(a+1,-1),(a+1,1),(a,1)): w.append((r[b,0]-v[b,1]*1.65*g,r[b,1]-.02,r[b,2]+v[b,0]*1.65*g))
        tx,tz=int(r[a,0]//800),int(r[a,2]//800); ox,oz=tx*800+400,tz*800+400; e=[(int(round((x-ox)*100)),int(round(yy*1000)),int(round((z-oz)*100))) for x,yy,z in w]; R["kq"].setdefault("road@%d_%d"%(tx,tz),[]).extend(list(e[0])+[b-c for f in e[1:] for b,c in zip(f,e[0])]); k+=1
print("板",k)
if "fix" in sys.argv: save(ND,J,O); json.dump(R,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
