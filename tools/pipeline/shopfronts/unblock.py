# gen.py の後に実行: 看板の前（表通り側）に建物の壁があって隠れる看板を、その壁の外側へ出す。
# 平行でない壁に隠れるもの（角に食い込んでいる等）は外す。SFW/shopfronts.json を上書き。
import os, sys, json, numpy as np
SFD=os.environ.get('SFW','/tmp/sf')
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
P=os.path.join(SFD,'shopfronts.json'); J=json.load(open(P)); out=[]; mv=0; dr=[]
for it in J['items']:
    D=np.array([it['nx'],0,it['nz']]); D/=np.linalg.norm(D); ok=True; x0,z0=it['x'],it['z']
    for k in range(3):
        b=blocked(it['x'],it['z'],it['y'],D)
        if not b: break
        t,i=b
        if abs(VN[i]@D)<0.95: ok=False; break
        it['x']=round(it['x']+D[0]*(0.25+t+0.06),2); it['z']=round(it['z']+D[2]*(0.25+t+0.06),2)
    else:
        ok=blocked(it['x'],it['z'],it['y'],D) is None
    dist=float(np.hypot(it['x']-x0,it['z']-z0))
    if dist>6.5: ok=False
    if ok:
        if dist>0: mv+=1; print('  move',round(dist,1),it['k'],it.get('tx') or it.get('e',[{}])[0].get('tx'),x0,z0)
        out.append(it)
    else: dr.append((it['k'],it.get('tx') or it.get('e',[{}])[0].get('tx'),it['x'],it['z']))
J['items']=out; json.dump(J,open(P,'w'),ensure_ascii=False,separators=(',',':'))
print('moved',mv,'dropped',len(dr)); [print(' ',d) for d in dr]
