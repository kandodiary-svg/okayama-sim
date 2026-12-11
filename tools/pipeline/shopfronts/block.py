# 看板・壁の前（表通り側）を他の建物の壁がふさいでいるかを調べる（export した建物の面で光線を飛ばす）
import os, sys, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from load import load
from collections import defaultdict
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
T,ids=load()
n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); l=np.linalg.norm(n,axis=1)+1e-9; ny=n[:,1]/l
sel=(abs(ny)<0.3)&(ids>0)&(l>1e-4); V=T[sel]; VN=(n[sel]/l[sel,None])
G=defaultdict(list); mn=V.min(1); mx=V.max(1)
for i in range(len(V)):
    for gx in range(int(mn[i,0]//8),int(mx[i,0]//8)+1):
        for gz in range(int(mn[i,2]//8),int(mx[i,2]//8)+1): G[(gx,gz)].append(i)
rs=(ny>0.5)&(ids>0); polys=[];ys=[]
for t in T[rs]:
    p=Polygon([(t[0,0],t[0,2]),(t[1,0],t[1,2]),(t[2,0],t[2,2])])
    if p.area>0.02: polys.append(p); ys.append(float(t[:,1].min()))
ST=STRtree(polys)
def ray(O,D,L):
    cand=set()
    for s in np.linspace(0,L,8):
        p=O+D*s; cand.update(G.get((int(p[0]//8),int(p[2]//8)),[]))
    best=None
    for i in cand:
        a,b,c=V[i]; e1=b-a; e2=c-a; h=np.cross(D,e2); det=e1@h
        if abs(det)<1e-9: continue
        f=1/det; s=O-a; u=f*(s@h)
        if u<0 or u>1: continue
        q=np.cross(s,e1); v=f*(D@q)
        if v<0 or u+v>1: continue
        t=f*(e2@q)
        if 0<t<L and (best is None or t<best[0]): best=(t,i)
    return best
def under_roof(x,z,y):
    q=Point(x,z); return any(polys[j].contains(q) and ys[j]>y+0.3 for j in ST.query(q))
def blocked(x,z,y,D):
    hs=[ray(np.array([x,y+dy,z])+D*0.25,D,6.0) for dy in (-0.6,0,0.4)]
    hs=[h for h in hs if h]
    if len(hs)<2: return None
    t,i=min(hs)
    if t<0.8 or under_roof(x+D[0]*(0.25+t/2),z+D[2]*(0.25+t/2),y): return t,i
    return None
