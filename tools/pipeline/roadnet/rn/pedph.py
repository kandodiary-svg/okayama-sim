"""歩行者の青が、横断歩道を横切る直進の車の青と重なる所: 重ならない組（現示）へ付け替える: python3 pedph.py DATA [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
from collections import defaultdict
D=_a[1]; P=json.load(open(D+"/peds.json")); T=ln.load(D); la,co=T["lanes"],T["conns"]; n=len(la); I=json.load(open(D+"/scene.json"))["isects"]; mx=set(P.get("mx") or [])
def G(g,ph):
    q=I[g].get("phs") or [62,48]; m=np.zeros(240,bool)
    if ph>=len(q): return m
    a=(sum(q[k]+5 for k in range(ph))-I[g]["off"])%120; m[(np.arange(int(2*q[ph]))+int(2*a))%240]=1; return m
g=defaultdict(set); PT=[e["p"][:,[0,2]].astype(float) for e in la+co]
FD=defaultdict(list)
for j,c in enumerate(co):
    if c["k"]=="s": FD[c["b"]].append(j)
for i,p in enumerate(PT):
    if not((la[i] if i<n else la[co[i-n]["a"]]).get("sig") or i<n and any(la[co[j]["a"]].get("sig") for j in FD.get(i,()))): continue
    for k in range(len(p)-1):
        for q in (p[k],p[k+1],(p[k]+p[k+1])/2): g[(int(q[0]//10),int(q[1]//10))].add((i,k))
X=lambda a,b:a[0]*b[1]-a[1]*b[0]; bad=0; fx=0; rest=[]
for ei,e in enumerate(P["edges"]):
    if e[2]!=1 or ei in mx or e[5]<0: continue
    q=np.array(e[8],float).reshape(-1,2); hit=set(); at={}
    for a,b in zip(q[:-1],q[1:]):
        cs={(int((a+(b-a)*t)[0]//10)+dx,int((a+(b-a)*t)[1]//10)+dz) for t in np.linspace(0,1,max(2,int(np.hypot(*(b-a))//4)+2)) for dx in(-1,0,1) for dz in(-1,0,1)}
        for c in cs:
            for i,k in g.get(c,()):
                if i in hit: continue
                c0,d0=PT[i][k],PT[i][k+1]; r=b-a; s=d0-c0; den=X(r,s)
                if abs(den)>1e-9 and 0<=X(c0-a,s)/den<=1 and 0<=X(c0-a,r)/den<=1: hit.add(i); at[i]=(k,X(c0-a,r)/den)
    S={}
    for i in hit:
        if i<n:      # 止まる線がまだ先（12m より遠い）の車線: その車線へまっすぐ入ってくる車の信号で見る
            k,t=at[i]; pp=PT[i]; l_=np.r_[0,np.cumsum(np.hypot(*np.diff(pp,axis=0).T))]
            if not la[i].get("sig") or la[i]["sig"]["s"]-(l_[k]+t*(l_[k+1]-l_[k]))>12:
                for j in FD.get(i,()):
                    z=la[co[j]["a"]].get("sig")
                    if z: S[(z["g"],z["ph"])]=n+j
                continue
        s=la[i]["sig"] if i<n else la[co[i-n]["a"]]["sig"] if co[i-n]["k"]=="s" else None
        if s: S[(s["g"],s["ph"])]=i
    if not S: continue
    car=np.zeros(240,bool)
    for k in S: car|=G(*k)
    o0=(G(e[5],e[6])&car).sum()/2
    if o0<=1: continue
    bad+=1; C=[]
    for gg in {e[5]}|{k[0] for k in S}:
        for ph in range(len(I[gg].get("phs") or [1,1])): v=G(gg,ph); C.append(((v&car).sum()/2,-v.sum()/2,gg,ph))
    C=[c for c in C if -c[1]>=14] or C; c=min(C); print(ei,q.mean(0).round().tolist(),"今",(e[5],e[6]),"重なり",o0,"秒 → ",c,"横切る車",list(S))
    if c[0]<o0: e[5],e[6]=c[2],c[3]; fx+=1
    if min(c[0],o0)>1: rest.append(ei)
print("重なる横断歩道",bad,"付け替え",fx,"まだ重なる",rest)
if len(_a)>2: json.dump(P,open(D+"/peds.json","w"),ensure_ascii=False,separators=(",",":"))
