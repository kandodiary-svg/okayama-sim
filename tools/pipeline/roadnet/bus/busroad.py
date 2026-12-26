"""時刻表バスの通り道のうち、描かれた路面の無い所（病院・ホテルなどの敷地の中の道）に、路面の帯（data/roadfix.json）を足す。
python3 busroad.py REPO   先に node bus/legs.mjs REPO /tmp/legs.json"""
import sys,json,numpy as np; from collections import defaultdict
sys.path[:0]=["/home/claude/tl/rn","/home/claude/tl"]; import fin7
R=sys.argv[1]; NX,NZ=45440,36512; M=np.memmap("/home/claude/tl/mask2.u8",np.uint8,"r"); hk=fin7.grid(); J=json.load(open(R+"/data/roadfix.json")); HALL=[(-75,20,125),(-235,-150,95),(800,412,75)]   # 別に作った床のある所: 岡山駅の東口・西口、天満屋
seen=set(); out=[]; tot=0
for q in json.load(open("/tmp/legs.json")):
    P=np.array(q["P"]); x,z=P[:,0],P[:,2]; s=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(z)))]; u=np.arange(0,s[-1],1.); X=np.interp(u,s,x);Z=np.interp(u,s,z); i=((X+4048)/.25).astype(int); j=((Z+4692)/.25).astype(int); ok=(i>2)&(j>2)&(i<NX-2)&(j<NZ-2)
    for a,b,r in HALL: ok&=np.hypot(X-a,Z-b)>r
    bad=np.zeros(len(u),bool); bad[ok]=M[j[ok]*NX+i[ok]]==0
    new=np.array([b and (int(a//2),int(c//2)) not in seen for a,c,b in zip(X,Z,bad)],bool)
    k=np.nonzero(new)[0]
    if not len(k): continue
    for g in np.split(k,np.nonzero(np.diff(k)>4)[0]+1):
        a,b=max(0,g[0]-3),min(len(u)-1,g[-1]+3)
        if g[-1]-g[0]<2: continue
        h,_=hk(X[a:b+1],Z[a:b+1]); n=len(h); h=np.array([np.median(h[max(0,t-3):t+4]) for t in range(n)]); out.append(np.c_[X[a:b+1],h+.03,Z[a:b+1]]); tot+=n
        for t in range(a,b+1):
            for dx in(-1,0,1):
                for dz in(-1,0,1): seen.add((int(X[t]//2)+dx,int(Z[t]//2)+dz))
T=defaultdict(list)
for p in out:
    c=[tuple(v) for v in np.floor(p[:,[0,2]]/800).astype(int)]; a=0
    for t in range(1,len(p)+1):
        if t==len(p) or c[t]!=c[a]:
            q=p[a:min(t+1,len(p))]
            if len(q)>1: T["road@%d_%d"%c[a]].append([round(float(v),2) for v in q.ravel()])
            a=t
for k,v in T.items():
    if k in J["files"]: J["files"][k]+=v
    else: print("帯の入れ物が無い",k,len(v))
json.dump(J,open(R+"/data/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("バスの通る所に足した路面",len(out),"本",tot,"m"); print(sorted([(len(p),[int(v) for v in p[0][[0,2]]]) for p in out],reverse=True)[:14])
