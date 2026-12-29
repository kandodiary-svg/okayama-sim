"""roadhole.py で見つけた大通りの穴へ、車線の高さの板（roadfix.json の kq）を敷く: python3 holefill.py ND HOLES.json [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,HF=sys.argv[1:3]; H=json.load(open(HF)); T=ln.load(ND); R=json.load(open(ND+"/roadfix.json")); S=json.load(open(ND+"/scene.json")); tiles={f[5:] for f in S["files"] if f.startswith("road@")}
def rs(p): s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; u=np.linspace(0,s[-1],max(2,int(s[-1]/1.)+1)); return np.stack([np.interp(u,s,p[:,k]) for k in range(3)],1)
L=T["lanes"]; P=np.concatenate([rs(l["p"]) for l in L if not l.get("na")]+[rs(c["p"]) for c in T["conns"] if not c.get("na")]); q=4; n=0; low=0; steep=0
for h in H:
    x,z,a,cells,x0,z0=h; C={(i,j) for i,j in cells}; C|={(i+e,j+f) for i,j in list(C) for e in(-1,0,1) for f in(-1,0,1)}; near=P[(np.abs(P[:,0]-x)<14)&(np.abs(P[:,2]-z)<14)]
    if not len(near): continue
    d=np.hypot(near[:,0]-x,near[:,2]-z); y0=near[d.argmin(),1]; under=near[(d<3)&(near[:,1]<y0-.5)&(near[:,1]>y0-4)]
    if len(under): low+=1; continue
    N=near[np.abs(near[:,1]-y0)<1.3]
    def ht(px,pz):
        dd=np.hypot(N[:,0]-px,N[:,2]-pz); o=np.argsort(dd)[:6]; w=1/(dd[o]+.2)**2; return float((N[o,1]*w).sum()/w.sum())
    rows={}; [rows.setdefault(j,[]).append(i) for i,j in C]; runs={}
    for j in sorted(rows):
        r=sorted(rows[j]); s=r[0]; p=r[0]
        for i in r[1:]+[10**9]:
            if i!=p+1: runs.setdefault((s,p),[]).append(j); s=i
            p=i
    B=[]
    for (s,e),js in runs.items():
        js.sort(); a0=js[0]; pj=js[0]
        for j in js[1:]+[10**9]:
            if j!=pj+1 or j-a0>=8: B.append((s,e+1,a0,pj+1)); a0=j
            pj=j
    for i0,i1,j0,j1 in B:
        m=max(1,int(np.ceil((i1-i0)/8)))
        for k in range(m):
            u0=i0+(i1-i0)*k/m; u1=i0+(i1-i0)*(k+1)/m; X=[(x0+u/q,z0+v/q) for u,v in((u0,j0),(u1,j0),(u1,j1),(u0,j1))]; w=[(a_,ht(a_,b_)-.025,b_) for a_,b_ in X]; t="%d_%d"%(w[0][0]//800,w[0][2]//800)
            if t not in tiles: continue
            ox,oz=int(t.split("_")[0])*800+400,int(t.split("_")[1])*800+400; e=[(int(round((a_-ox)*100)),int(round(y*1000)),int(round((b_-oz)*100))) for a_,y,b_ in w]
            # 順番: 上向き（lanepatch と同じ回り）
            e=[e[0],e[3],e[2],e[1]] if True else e; R["kq"].setdefault("road@"+t,[]).extend(list(e[0])+[v-u for s_ in e[1:] for v,u in zip(s_,e[0])]); n+=1
print("穴",len(H),"下に車線があるので敷かない",low,"敷く板",n)
if "fix" in sys.argv: json.dump(R,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
