"""画面に出る路面が車線の下に無い区間（settle.py の一覧）へ帯を足す: python3 gapfill2.py DATA NPZ 区間.json
すぐ上（0.35〜3.5m）に路面がある所は、帯を足しても埋もれるので足さず、一覧に出す"""
import sys,json,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln
D,NP_,MJ=_a[1:4]; T=ln.load(D); Q=T["lanes"]+T["conns"]; nl=len(T["lanes"]); F=json.load(open(D+"/roadfix.json")); M=json.load(open(MJ))
z=np.load(NP_); k=z["m"]<=3; V=z["v"][k]; lo=V[...,[0,2]].min(1); hi=V[...,[0,2]].max(1)
G=8; from collections import defaultdict; seen=set(); n=0; m=0.; bur=[]; want=defaultdict(list)
R=[]
for i,a,b,na in M:
    if na or b-a+1<2: continue
    p=Q[i]["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,d[-1],max(2,int(round(d[-1]))+1)); q=np.stack([np.interp(t,d,p[:,c]) for c in range(3)],1); R.append((i,q[max(0,a-1):b+2],q[a:b+1]))
cells={(int(np.floor(x/G)),int(np.floor(zz/G))) for _,_,q in R for x,_,zz in q}; key=lambda X:np.floor(X/G).astype(int)
A,B=key(lo),key(hi); sel=np.zeros(len(V),bool); cs=np.array(sorted(cells)); code=lambda a,b:(a+5000)*100000+b+5000; cc=set(code(cs[:,0],cs[:,1]).tolist()); arr=np.array(sorted(cc))
idx=defaultdict(list)
for du in range(0,3):
    for dv in range(0,3):
        ok=(A[:,0]+du<=B[:,0])&(A[:,1]+dv<=B[:,1]); c=code(A[:,0]+du,A[:,1]+dv); h=np.nonzero(ok&np.isin(c,arr))[0]
        for t_ in h: idx[int(c[t_])].append(int(t_))
def above(x,y,zz):
    b=99.
    for t in idx.get(code(int(np.floor(x/G)),int(np.floor(zz/G))),[]):
        if lo[t,0]>x or hi[t,0]<x or lo[t,1]>zz or hi[t,1]<zz: continue
        a,b_,c=V[t].astype(float); d=(b_[2]-c[2])*(a[0]-c[0])+(c[0]-b_[0])*(a[2]-c[2])
        if abs(d)<1e-9: continue
        u=((b_[2]-c[2])*(x-c[0])+(c[0]-b_[0])*(zz-c[2]))/d; w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(zz-c[2]))/d
        if u>=-.01 and w>=-.01 and u+w<=1.01:
            h=u*a[1]+w*b_[1]+(1-u-w)*c[1]-y
            if h>.3: b=min(b,h)
    return b
for i,q,core in R:
    ab=np.array([above(*p) for p in core[::2]]); c={(int(x),int(zz)) for x,_,zz in core}
    if len(c-seen)<.35*len(c): continue
    if (ab<2.2).mean()>.4: bur.append((i,len(core),core[len(core)//2].round(1).tolist(),round(float(np.median(ab[ab<3.5])),1))); continue
    seen|=c; r=[]
    ix=sorted(set(range(0,len(q),2))|{len(q)-1})
    for u in ix: r+=[round(float(q[u][0]),2),round(float(q[u][1])-.02,2),round(float(q[u][2]),2)]
    mid=q[len(q)//2]; F["files"].setdefault(f"road@{int(mid[0]//800)}_{int(mid[2]//800)}",[]).append(r); n+=1; m+=len(core)
print("足した帯",n,"m",m,"上の路面に埋もれる区間",len(bur),"m",sum(b[1] for b in bur)); json.dump(bur,open("/tmp/w/buried.json","w"))
for b in sorted(bur,key=lambda b:-b[1])[:20]: print(b, Q[b[0]].get("c"))
json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
