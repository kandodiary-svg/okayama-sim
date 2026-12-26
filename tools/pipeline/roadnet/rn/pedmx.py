"""大通りの車線の中を、横断歩道でないのに横切る・たどる歩行者の道を数え、peds.json の mx に書く: python3 rn/pedmx.py DATA"""
import sys,json; sys.path[:0]=["/home/claude/tl"]
import ln,numpy as np
from collections import defaultdict,Counter
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; P=json.load(open(D+"/peds.json")); E=P["edges"]
g=defaultdict(list); low={}
def cut(p):
    q=p[:,[0,2]]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; n=max(2,int(d[-1]/.8)+1); u=np.linspace(0,d[-1],n); return zip(np.interp(u,d,q[:,0]),np.interp(u,d,p[:,1]),np.interp(u,d,q[:,1]))
def add(p,big):
    for x,y,z in cut(p):
        k=(int(x//6),int(z//6)); low[k]=min(low.get(k,1e9),y)
        if big: g[int(x//3),int(z//3)].append((x,y,z))
for l in L: add(l["p"],l["c"] in "tps")
for c in C: add(c["p"],L[c["a"]]["c"] in "tps" and L[c["b"]]["c"] in "tps")
def lo(x,z): k=(int(x//6),int(z//6)); return min(low.get((k[0]+a,k[1]+b),1e9) for a in(-2,-1,0,1,2) for b in(-2,-1,0,1,2))
def near(x,z):
    for a in(-1,0,1):
        for b in(-1,0,1):
            for u in g.get((int(x//3)+a,int(z//3)+b),[]):
                if (u[0]-x)**2+(u[2]-z)**2<1.96 and u[1]-lo(x,z)<3: return True
    return False
mx=[]
for i,e in enumerate(E):
    if e[2]==1: continue
    q=np.array(e[8]).reshape(-1,2); d=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; n=max(2,int(d[-1])+1); u=np.linspace(0,d[-1],n)
    m=sum(near(x,z) for x,z in zip(np.interp(u,d,q[:,0]),np.interp(u,d,q[:,1])))
    if m*d[-1]/(n-1)>=2.2: mx.append(i)
P["mx"]=mx; json.dump(P,open(D+"/peds.json","w"),ensure_ascii=False,separators=(",",":")); print("mx",len(mx),Counter(E[i][2] for i in mx),"残る歩道の辺",len(E)-len(mx))
