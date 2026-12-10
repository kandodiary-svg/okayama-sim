import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import sys, json, pickle, re, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pois import load as loadp, xy
from shapely.geometry import Point, LineString, Polygon
from shapely.strtree import STRtree
F=pickle.load(open(os.path.join(SFD,'facades.pkl'),'rb'))
F=[f for f in F if f['cov']>=1.5]
FL=[LineString([f['p0'],f['p1']]) for f in F]; FT=STRtree(FL)
# roads
R=[]; RI=[]
for w in json.load(open(os.path.join(SFD,'roads.json')))['elements']:
    hw=w['tags'].get('highway')
    if hw in('steps','corridor','elevator','proposed','construction','platform','bus_stop'): continue
    if w['tags'].get('tunnel') or w['tags'].get('layer','0').startswith('-'): continue
    if w['tags'].get('bridge') and hw in('footway',): continue
    pts=[((p['lon']-133.91968)*91545,(34.66551-p['lat'])*110540) for p in w['geometry']]
    if len(pts)>1: R.append(LineString(pts)); RI.append(hw)
RT=STRtree(R)
# facade front clearance + street
for i,f in enumerate(F):
    p0=np.array(f['p0']); p1=np.array(f['p1']); n=np.array(f['n']); m=(p0+p1)/2; L=np.linalg.norm(p1-p0)
    f['len']=L
    # clearance: ray from m+0.2n outwards 40m; nearest other facade hit
    ray=LineString([m+n*0.2, m+n*40]); clr=40
    for k in FT.query(ray):
        if k==i: continue
        g=ray.intersection(FL[k])
        if not g.is_empty:
            d=Point(*(m+n*0.2)).distance(g); clr=min(clr,d+0.2)
    f['clr']=clr
    # street: nearest road whose nearest point is in front (dot>0) within clearance+3 and 30
    best=None
    for k in RT.query(Point(*m).buffer(32)):
        q=R[k].interpolate(R[k].project(Point(*m))); v=np.array([q.x,q.y])-m; d=np.linalg.norm(v)
        if d>32: continue
        if d>0.1 and v@n/d<0.5: continue
        if d>clr+4: continue
        if best is None or d<best[0]: best=(d,RI[k])
    f['road']=best
pickle.dump(F,open(os.path.join(SFD,'facades2.pkl'),'wb'))
st=[f for f in F if f['road'] and f['clr']>2.2]
print('facades',len(F),'street-facing',len(st))
